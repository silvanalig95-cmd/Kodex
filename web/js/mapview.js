// The map window. The land comes from the generator (karte.js): the same seed and the same
// places always give the same map. Kept with a world are only the seed, the kind of land
// and each point's coordinates, so that later places never move earlier ones.
//
// A point stands for a place and everything that lies in it: the rooms of a house, the houses
// of a village. Their names stand under the point's. A region that holds places is written
// across them. The ways the book records are drawn between the points, with how long they take.
//
// A place is an entry whose kind has the form "place". What the map shows of it:
//   visited  the figure has been there: filled mark, roads lead to it
//   known    written and known, but not visited: outlined mark, the land around it is drawn
//   rumour   mentioned, but not written yet: dashed mark in the empty sheet
//   sealed   only behind the curtain: dashed, never saved

import { entriesOfForm, iconOf } from "./book.js";
import { h, s } from "./dom.js";
import { kodexKarte, kodexSchichten, kodexStufen } from "./karte.js";
import { saveSettings, settings } from "./settings.js";
import { around, isRegion, pointOf } from "./wege.js";
import { spanWords } from "./zeit.js";

const SIZE = [1240, 860];
const MARKS = {
  hafen: "M0-8A8 8 0 1 0 .1-8zM0-2.5A2.5 2.5 0 1 1-.1-2.5z",
  stadt: "M-11 8V-3L-7-7-3-3V-12H4V-1H11V8z",
  gipfel: "M-11 8L-2-9 3-1 6-5 12 8z",
  ruine: "M-10 8V-8L-6-4-3-7V2H2V-3L6-6 10-2V8z",
  insel: "M-9 6Q0-10 9 6z",
};

export const LANDSCAPES = [["kueste", "Küste"], ["archipel", "Inseln"], ["gebirge", "Gebirge"], ["krater", "Krater"]];

/** The kind of land that suits a world, guessed from its own words. The player can change it. */
export function guessLandscape(premise) {
  const words = `${premise?.title || ""} ${premise?.tagline || ""} ${premise?.scale?.space || ""} ${premise?.pitch || ""}`.toLowerCase();
  const hits = (re) => (words.match(re) || []).length;
  const scores = {
    krater: hits(/komet|asteroid|mond|krater|planet|raumstation|orbit|vakuum|stollen|kuppel/g),
    gebirge: hits(/berg|gebirg|hochtal|\btal\b|pass\b|gipfel|hang\b|schlucht|alp/g),
    archipel: hits(/archipel|inseln|atoll|eiland|schären/g),
    kueste: hits(/küste|hafen|meer|ufer|bucht|strand|\bsee\b|fluss|watt/g),
  };
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : "kueste";
}

const TYPE_BY_ICON = {
  hafen: ["harbor-dock", "lighthouse", "cargo-ship", "galleon", "sailboat", "anchor", "waves", "stone-bridge", "well"],
  gipfel: ["mountains", "volcano", "mountain-cave", "watchtower", "stone-tower", "radio-tower", "satellite", "obelisk", "windmill", "ringed-planet"],
  ruine: ["castle-ruins", "ancient-ruins", "ship-wreck", "graveyard", "dead-wood", "spooky-house", "tombstone", "mine-wagon"],
  insel: ["island"],
};
/** Which of the generator's five kinds of place an entry is, read from its icon. */
export const placeType = (iconName) => Object.keys(TYPE_BY_ICON).find((type) => TYPE_BY_ICON[type].includes(iconName)) || "stadt";

const n1 = (v) => Math.round(v * 10) / 10;
/** A line through points, rounded at each of them. */
function curve(p) {
  if (p.length < 3) return `M${p.map((q) => `${n1(q[0])} ${n1(q[1])}`).join("L")}`;
  let d = `M${n1(p[0][0])} ${n1(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const end = i === p.length - 2 ? p[i + 1] : [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
    d += `Q${n1(p[i][0])} ${n1(p[i][1])} ${n1(end[0])} ${n1(end[1])}`;
  }
  return d;
}

/**
 * A way over the land between two spots, found as the generator finds its roads: around steep
 * ground, and over water only where nothing else leads there. Returns the line on land, the
 * line over water and the point halfway.
 */
function trace(feld, A, B) {
  const { z, W, H, c } = feld;
  const cell = (o) => Math.max(0, Math.min(H - 1, Math.round(o.y / c))) * W + Math.max(0, Math.min(W - 1, Math.round(o.x / c)));
  const cost = new Float64Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), i0 = cell(A), i1 = cell(B), buckets = [[i0]];
  cost[i0] = 0;
  search: for (let k = 0; k < buckets.length; k++) for (const i of buckets[k] || []) {
    if (i === i1) break search;
    if (Math.floor(cost[i] * 4) < k) continue;
    const x = i % W, y = (i / W) | 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
      const X = x + a, Y = y + b;
      if ((!a && !b) || X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const j = Y * W + X, next = cost[i] + Math.hypot(a, b) * (1 + Math.abs(z[j] - z[i]) * 45 + (z[j] < 0 ? 3 : 0));
      if (next < cost[j] - 1e-6) { cost[j] = next; from[j] = i; (buckets[Math.floor(next * 4)] ||= []).push(j); }
    }
  }
  let line = [];
  for (let i = i1; i >= 0; i = from[i]) { line.push([(i % W) * c, ((i / W) | 0) * c, z[i] < 0]); if (i === i0) break; }
  line.reverse();
  if (line.length < 2) line = [[A.x, A.y, false], [B.x, B.y, false]];
  line[0] = [A.x, A.y, line[0][2]];
  line[line.length - 1] = [B.x, B.y, line[line.length - 1][2]];
  const runs = [];
  for (const q of line) {
    const last = runs[runs.length - 1];
    if (last && last.water === q[2]) last.p.push(q);
    else runs.push({ water: q[2], p: last ? [last.p[last.p.length - 1], q] : [q] });
  }
  const thin = (p) => p.filter((q, i) => i % 3 === 0 || i === p.length - 1);
  const draw = (water) => runs.filter((r) => r.water === water && r.p.length > 1).map((r) => curve(thin(r.p))).join("");
  let total = 0;
  const lengths = line.slice(1).map((q, i) => (total += Math.hypot(q[0] - line[i][0], q[1] - line[i][1])));
  const mid = line[lengths.findIndex((l) => l >= total / 2) + 1] || line[0];
  return { land: draw(false), water: draw(true), mid: [mid[0], mid[1]] };
}

const STATUS_CLASS = { visited: "da", known: "known", rumour: "nie", sealed: "nie sealed" };
const STATUS_WORDS = { visited: "besucht", known: "bekannt, noch nicht besucht", rumour: "Gerücht, noch nicht ausgeschrieben", sealed: "versiegelt" };

/**
 * `ctx`: `book()` the world, `map()` the kept map data `{ seed, art, orte }` (changed in place),
 * `saveMap()` to keep it.
 */
export function createMapView(ctx) {
  let svg = null;
  let empty = null;
  let styleButton = null;
  let sight = null; // { x, y, w }: the middle of what is seen, and how wide it is
  let follows = true; // the map follows the window's size until the player pans or zooms
  let target;
  let flight;
  let observer = null;
  const cache = {};
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function places() {
    const book = ctx.book(), map = ctx.map();
    const base = { seed: map.seed, art: map.art, breite: SIZE[0], hoehe: SIZE[1], zelle: 10, sicht: 172 };
    // What somebody carries is not a spot on the map, whatever kind it was given.
    const all = entriesOfForm(book, "place").filter((e) => !e.holder);
    // Where each place stands: a room at its building, a building at its village. A region that
    // holds places has no mark of its own: its name is written across what lies in it.
    const lie = new Map(all.map((e) => [e.id, { id: e.id, name: e.name, in: e.in || null, size: e.size || null }]));
    const regions = all.filter((e) => isRegion(lie, e.id));
    const wide = new Set(regions.map((e) => e.id));
    const groups = new Map(); // the place a point stands for -> all places at that point, itself first
    for (const e of all) {
      if (wide.has(e.id)) continue;
      const point = pointOf(lie, e.id);
      if (!groups.has(point)) groups.set(point, []);
      groups.get(point)[e.id === point ? "unshift" : "push"](e);
    }
    const kept = new Map(map.orte.map((o) => [o.id, o]));
    let changed = false;
    // A point without a spot takes over the spot of a place that stands at it: nothing jumps
    // when a room turns out to lie in a house that the map did not know of.
    for (const [point, members] of groups) {
      if (kept.has(point)) continue;
      const from = members.map((e) => kept.get(e.id)).find(Boolean);
      if (!from) continue;
      const spot = { id: point, name: members[0].name, typ: placeType(iconOf(book, members[0])), x: from.x, y: from.y };
      map.orte[map.orte.indexOf(from)] = spot;
      kept.delete(from.id);
      kept.set(point, spot);
      changed = true;
    }
    const unplaced = (list) => [...map.orte, ...list.map((e) => ({ id: e.id, name: e.name, typ: placeType(iconOf(book, e)) }))].map((o) => ({ ...o, status: "geruecht" }));
    const fresh = [...groups].filter(([point, members]) => !kept.has(point) && members.some((e) => e.known)).map(([, members]) => members[0]);
    if (fresh.length) {
      // The generator finds a spot for each new point; whoever has coordinates keeps them.
      for (const o of kodexKarte({ ...base, orte: unplaced(fresh) }).orte) {
        if (kept.has(o.id) || !groups.has(o.id)) continue;
        const spot = { id: o.id, name: o.name, typ: o.typ, x: o.x, y: o.y };
        map.orte.push(spot);
        kept.set(o.id, spot);
      }
    }
    if (changed || fresh.length) ctx.saveMap();
    const sealed = [...groups].filter(([point]) => !kept.has(point)).map(([, members]) => members[0]);
    const passing = new Map(); // points seen only behind the curtain get a spot for this look, and it is not kept
    if (sealed.length) for (const o of kodexKarte({ ...base, orte: unplaced(sealed) }).orte) if (!kept.has(o.id)) passing.set(o.id, o);
    const visited = book.game?.visited || [], here = book.game?.place || null;
    const list = [...groups].map(([point, members]) => {
      const spot = kept.get(point) || passing.get(point);
      if (!spot) return null;
      const seen = members.filter((e) => e.known);
      const orders = members.map((e) => visited.indexOf(e.id)).filter((i) => i >= 0);
      const status = !seen.length ? "sealed" : orders.length ? "visited" : seen.every((e) => e.unwritten) ? "rumour" : "known";
      const parts = members.slice(1).map((e) => ({ id: e.id, name: e.name, known: !!e.known, here: e.id === here })).sort((x, y) => y.here - x.here);
      return { id: point, name: members[0].name, typ: spot.typ, x: spot.x, y: spot.y, status, order: orders.length ? Math.min(...orders) : -1, parts, here: members.some((e) => e.id === here) };
    }).filter(Boolean);
    // A region's name stands above the points that lie in it; one that holds another stands higher.
    const areas = [];
    for (const e of regions.map((r) => ({ r, inside: list.filter((o) => around(lie, o.id).includes(r.id)) })).filter((x) => x.inside.length).sort((x, y) => x.inside.length - y.inside.length)) {
      const x = e.inside.reduce((n, o) => n + o.x, 0) / e.inside.length;
      let y = Math.min(...e.inside.map((o) => o.y)) - 58;
      while (areas.some((q) => Math.abs(q.x - x) < 240 && Math.abs(q.y - y) < 30)) y -= 34;
      areas.push({ id: e.r.id, name: e.r.name, x, y, known: !!e.r.known, here: e.r.id === here });
    }
    return { base, list, areas, lie };
  }

  function data() {
    const { base, list, areas, lie } = places();
    const book = ctx.book();
    const spots = new Map(list.map((o) => [o.id, o]));
    const at = (id) => spots.get(lie.has(id) ? pointOf(lie, id) : id);
    cache.point = (id) => at(id)?.id ?? id;
    // The ways the book records, each between the points its two ends stand at.
    const ways = [];
    for (const t of book.ties) {
      if (t.sort !== "way") continue;
      const a = at(t.a), b = at(t.b);
      if (!a || !b || a === b) continue;
      const pair = [a.id, b.id].sort().join("|");
      const known = t.known !== false && a.status !== "sealed" && b.status !== "sealed";
      const old = ways.find((w) => w.pair === pair);
      if (old) { old.minutes ||= t.minutes || 0; old.known ||= known; continue; }
      ways.push({ pair, a, b, minutes: t.minutes || 0, known, walked: a.status === "visited" && b.status === "visited" });
    }
    const key = JSON.stringify([base.seed, base.art, list.map((o) => [o.id, o.status, o.order, o.here, o.parts.map((x) => [x.id, x.known, x.here])]), areas.map((r) => [r.id, r.known, r.here]), ways.map((w) => [w.pair, w.minutes, w.known, w.walked])]);
    if (cache.key !== key) {
      const as = (status) => (o) => ({ id: o.id, name: o.name, typ: o.typ, x: o.x, y: o.y, status });
      const visited = list.filter((o) => o.status === "visited").sort((a, b) => a.order - b.order);
      const shown = list.filter((o) => o.status === "visited" || o.status === "known");
      const hidden = list.filter((o) => o.status === "rumour" || o.status === "sealed");
      // Land is drawn around everything known.
      cache.land = kodexKarte({ ...base, orte: [...shown.map(as("besucht")), ...hidden.map(as("geruecht"))] });
      cache.ways = ways.map((w) => ({ ...w, ...trace(cache.land.feld, w.a, w.b) }));
      // Where the book records no way at all, the roads are a guess: each place the figure has been to, joined to the nearest earlier one.
      cache.roads = !ways.length && visited.length > 1 ? kodexKarte({ ...base, orte: [...visited.map(as("besucht")), ...list.filter((o) => o.status !== "visited").map(as("geruecht"))] }).pfade : null;
      if (cache.terrain !== `${base.seed}|${base.art}`) { cache.terrain = `${base.seed}|${base.art}`; cache.layers = kodexSchichten(cache.land, kodexStufen(cache.land)); }
      cache.key = key;
      cache.list = list;
      cache.areas = areas;
    }
    return cache;
  }

  /** The rectangle that holds what matters: visited places, else known ones, else everything. */
  function frame(withId) {
    const { list } = data();
    const pick = (test) => list.filter((o) => test(o) || o.id === withId);
    let chosen = pick((o) => o.status === "visited");
    if (chosen.length < 2) chosen = pick((o) => o.status === "visited" || o.status === "known");
    if (!chosen.length) chosen = list;
    if (!chosen.length) return [SIZE[0] * 0.25, SIZE[1] * 0.25, SIZE[0] * 0.75, SIZE[1] * 0.75];
    const xs = chosen.map((o) => o.x), ys = chosen.map((o) => o.y);
    // A name stands to the right of its mark and needs room of its own.
    const right = Math.max(...chosen.map((o) => o.x + 70 + o.name.length * 19));
    return [Math.min(...xs) - 130, Math.min(...ys) - 130, Math.max(Math.max(...xs) + 130, right), Math.max(...ys) + 130];
  }

  function look() {
    if (!svg || !sight || !svg.clientWidth) return;
    // The view stays with the map: never further out than the whole map, never past its edges.
    // Where the window is slimmer than the map, the map sits in the middle of what is left over.
    const shape = svg.clientHeight / svg.clientWidth;
    sight.w = Math.min(sight.w, Math.max(SIZE[0], SIZE[1] / shape));
    const height = sight.w * shape;
    const within = (at, seen, all) => (seen >= all ? all / 2 : Math.min(all - seen / 2, Math.max(seen / 2, at)));
    sight.x = within(sight.x, sight.w, SIZE[0]);
    sight.y = within(sight.y, height, SIZE[1]);
    const scale = Math.max(0.7, Math.min(1.9, sight.w / svg.clientWidth));
    for (const g of svg.querySelectorAll(".ortz,.kz")) g.setAttribute("transform", `translate(${g.dataset.xy}) scale(${scale})`);
    svg.setAttribute("viewBox", `${sight.x - sight.w / 2} ${sight.y - height / 2} ${sight.w} ${height}`);
  }

  function fly(x, y, w, smooth = true) {
    cancelAnimationFrame(flight);
    if (!smooth || !sight || still()) { sight = { x, y, w }; look(); return; }
    const from = { ...sight }, t0 = performance.now();
    const step = (t) => {
      const f = Math.min(1, Math.max(0, (t - t0) / 650)), q = f * f * (3 - 2 * f);
      sight = { x: from.x + (x - from.x) * q, y: from.y + (y - from.y) * q, w: from.w + (w - from.w) * q };
      look();
      if (f < 1) flight = requestAnimationFrame(step);
    };
    flight = requestAnimationFrame(step);
  }

  function whole(smooth = true, withId) {
    follows = true;
    target = withId;
    const [a, b, c, d] = frame(withId);
    const height = svg ? Math.max(120, svg.clientHeight - 60) : 1;
    const ratio = svg && svg.clientHeight ? svg.clientWidth / height : 1;
    const w = Math.max(c - a, (d - b) * ratio);
    fly((a + c) / 2, (b + d) / 2 + (svg && svg.clientWidth ? (30 * w) / svg.clientWidth : 0), w, smooth);
  }

  function zoom(factor) {
    if (!sight) return;
    follows = false;
    cancelAnimationFrame(flight);
    sight.w = Math.max(260, Math.min(2200, sight.w * factor));
    look();
  }

  function paint(pulse) {
    if (!svg) return;
    const book = ctx.book();
    const { land, roads, ways, layers, list, areas } = data();
    const p = land.pfade, relief = settings.mapStyle === "relief";
    const sheet = { x: -3000, y: -3000, width: 8000, height: 8000 };
    const path = (d, colour, width, more = {}) => (d ? s("path", { d, fill: "none", stroke: `var(--${colour})`, "stroke-width": width, ...more }) : null);
    const fog = p.nebel.replace(/^M[^z]*z/, "M-3000 -3000H5000V5000H-3000z");
    const kids = relief
      ? [s("rect", { ...sheet, fill: "var(--t1)" }), ...layers.flatMap((l, i) => (l.d ? [s("path", { d: l.d, transform: "translate(4 7)", class: "map-shadow" }), s("path", { d: l.d, class: `s${i}` })] : [])), path(p.fluss, "t4", 3), path(p.wald, "wald", 1.4)]
      : [s("rect", { ...sheet, fill: "var(--blatt)" }), path(p.hoehe, "hl", 0.8), path(p.hoeheDick, "hl", 1.7), s("path", { d: p.wasser, fill: "var(--wf)", "fill-rule": "evenodd", stroke: "var(--wl)", "stroke-width": 2 }), path(p.tiefe, "wl", 0.7), path(p.fluss, "wl", 2.2), path(p.wald, "wald", 1.4)];
    if (roads) kids.push(path(roads.weg, "halo", 6, { opacity: ".6" }), path(roads.weg, "weg", 3.2), path(roads.faehre, "weg", 2.6, { "stroke-dasharray": "8 7" }));
    if (fog) {
      if (relief) kids.push(s("path", { d: fog, transform: "translate(8 12)", class: "map-shadow", "fill-rule": "evenodd" }), s("path", { d: fog, transform: "translate(4 6)", fill: "var(--kante)", "fill-rule": "evenodd" }));
      kids.push(s("path", { d: fog, fill: "var(--blatt)", "fill-rule": "evenodd", stroke: "var(--kante)", "stroke-width": 1.2, "stroke-dasharray": relief ? null : "3 5" }));
    }
    // The ways the book records lie above the fog: a way one has heard of leads into land nobody has seen.
    for (const w of ways) {
      const sort = !w.known ? "zu" : w.walked ? "begangen" : "gehoert";
      kids.push(s("g", { class: `kweg ${sort}` },
        sort === "begangen" && path(w.land, "halo", 6, { opacity: ".6" }),
        path(w.land, "weg", sort === "begangen" ? 3.2 : 2.6, sort === "begangen" ? {} : { "stroke-dasharray": "1 7", "stroke-linecap": "round" }),
        path(w.water, "weg", 2.6, { "stroke-dasharray": sort === "begangen" ? "8 7" : "1 7", "stroke-linecap": "round" })));
      if (w.minutes) kids.push(s("g", { class: `kz ${sort}`, "data-xy": `${n1(w.mid[0])} ${n1(w.mid[1])}`, transform: `translate(${n1(w.mid[0])} ${n1(w.mid[1])})` },
        s("text", { class: "wegzeit", "text-anchor": "middle", y: 5, "font-size": 14, "stroke-width": 5, "paint-order": "stroke", "stroke-linejoin": "round" }, spanWords(w.minutes))));
    }
    const small = { "font-size": 13, "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round" };
    for (const r of areas) {
      kids.push(s("g", { class: `ortz gegend${r.known ? "" : " zu"}${r.here ? " hier" : ""}`, "data-e": r.id, "data-peek": r.id, "data-xy": `${n1(r.x)} ${n1(r.y)}`, transform: `translate(${n1(r.x)} ${n1(r.y)})`, tabindex: "0", role: "button", "aria-label": `${r.name}, Gegend${r.here ? ", du bist hier" : ""}` },
        s("text", { "text-anchor": "middle", "font-size": 17, "stroke-width": 5, "paint-order": "stroke", "stroke-linejoin": "round" }, r.name)));
    }
    for (const o of list) {
      const rows = o.parts.slice(0, 4);
      kids.push(s("g", { class: `ortz ${STATUS_CLASS[o.status]}`, "data-e": o.id, "data-peek": o.id, "data-xy": `${o.x} ${o.y}`, transform: `translate(${o.x} ${o.y})`, tabindex: "0", role: "button", "aria-label": `${o.name}, ${o.here ? "du bist hier" : STATUS_WORDS[o.status]}${o.parts.length ? `; darin: ${o.parts.map((x) => x.name).join(", ")}` : ""}` },
        pulse === o.id && s("circle", { class: "puls", r: 10 }),
        o.here && s("circle", { class: "here", r: 17 }),
        s("circle", { r: 24, fill: "transparent" }),
        s("path", { d: MARKS[o.typ] || MARKS.stadt, "stroke-width": 2, "stroke-linejoin": "round" }),
        s("text", { x: 17, y: 7, "font-size": 19, "stroke-width": 5, "paint-order": "stroke", "stroke-linejoin": "round" }, o.name),
        // What lies at this point, one under the other; where the figure is stands first.
        ...rows.map((x, i) => s("text", { class: `teil${x.here ? " hier" : ""}${x.known ? "" : " zu"}`, x: 19, y: 25 + i * 16, ...small, "data-e": x.id, "data-peek": x.id }, `${x.here ? "● " : "· "}${x.name}`)),
        o.parts.length > rows.length && s("text", { class: "teil", x: 19, y: 25 + rows.length * 16, ...small }, `· und ${o.parts.length - rows.length} weitere`)));
    }
    svg.replaceChildren(...kids.filter(Boolean));
    svg.setAttribute("aria-label", `Karte von ${book.premise?.title || "dieser Welt"}`);
    if (empty) empty.hidden = list.length > 0;
    if (styleButton) styleButton.textContent = relief ? "Linien" : "Relief";
    look();
  }

  function wire() {
    const fingers = new Map();
    let apart = 0, moved = 0;
    svg.addEventListener("pointerdown", (e) => { fingers.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; });
    svg.addEventListener("pointermove", (e) => {
      const last = fingers.get(e.pointerId);
      if (!last || !sight) return;
      const m = sight.w / svg.clientWidth;
      if (fingers.size === 2) {
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
        const [a, b] = [...fingers.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (apart) zoom(apart / q);
        apart = q;
        moved = 9;
        return;
      }
      moved += Math.abs(e.clientX - last[0]) + Math.abs(e.clientY - last[1]);
      if (moved <= 5) return; // a click that trembles is still a click
      follows = false;
      cancelAnimationFrame(flight);
      sight.x -= (e.clientX - last[0]) * m;
      sight.y -= (e.clientY - last[1]) * m;
      if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      look();
    });
    const lift = (e) => { fingers.delete(e.pointerId); apart = 0; };
    svg.addEventListener("pointerup", lift);
    svg.addEventListener("pointercancel", lift);
    svg.addEventListener("pointerleave", lift);
    svg.addEventListener("click", (e) => { if (moved > 5) e.stopPropagation(); }, true);
    svg.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : 0.89); }, { passive: false });
  }

  /** What fills the map window. */
  function content() {
    svg = s("svg", { class: "k", role: "group" });
    empty = h("p", { class: "map-empty", hidden: true }, "Noch ist kein Ort bekannt. Die Karte füllt sich, sobald du von Orten erfährst.");
    styleButton = h("button", { type: "button", class: "knopf", onclick: () => { settings.mapStyle = settings.mapStyle === "relief" ? "linien" : "relief"; saveSettings(); paint(); } });
    const tools = h("div", { class: "kwerk" }, styleButton,
      h("button", { type: "button", class: "knopf", onclick: () => whole() }, "Ganze Karte"),
      h("button", { type: "button", class: "knopf", "aria-label": "Verkleinern", onclick: () => zoom(1.33) }, "−"),
      h("button", { type: "button", class: "knopf", "aria-label": "Vergrössern", onclick: () => zoom(0.75) }, "+"));
    wire();
    return {
      nodes: [h("div", { class: "inhalt" }, svg, empty, tools)],
      ready() {
        paint();
        observer = new ResizeObserver(() => { if (!sight || follows) whole(false, target); else look(); });
        observer.observe(svg);
      },
      update: () => paint(),
      leave() { observer?.disconnect(); observer = null; cancelAnimationFrame(flight); svg = null; },
    };
  }

  /** Brings a place into view and marks it for a moment. */
  function showPlace(id) {
    const point = data().point(id); // a room is shown at its house
    paint(point);
    setTimeout(() => whole(true, point), 260);
  }

  /** A new kind of land: every place is set again. */
  function redraw() {
    cache.key = null;
    cache.terrain = null;
    sight = null;
    follows = true;
    target = undefined;
    if (svg) { paint(); whole(false); }
  }

  return { content, showPlace, redraw };
}
