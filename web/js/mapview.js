// The map window. The land comes from the generator (karte.js): the same seed and the same
// places always give the same map. Kept with a world are only the seed, the kind of land
// and each place's coordinates, so that later places never move earlier ones.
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
    const kept = new Map(map.orte.map((o) => [o.id, o]));
    const unplaced = (list) => [...map.orte, ...list.map((e) => ({ id: e.id, name: e.name, typ: placeType(iconOf(book, e)) }))].map((o) => ({ ...o, status: "geruecht" }));
    const fresh = all.filter((e) => e.known && !kept.has(e.id));
    if (fresh.length) {
      // The generator finds a spot for each new place; whoever has coordinates keeps them.
      for (const o of kodexKarte({ ...base, orte: unplaced(fresh) }).orte) {
        if (kept.has(o.id)) continue;
        const spot = { id: o.id, name: o.name, typ: o.typ, x: o.x, y: o.y };
        map.orte.push(spot);
        kept.set(o.id, spot);
      }
      ctx.saveMap();
    }
    const sealed = all.filter((e) => !e.known);
    const passing = new Map(); // places seen only behind the curtain get a spot for this look, and it is not kept
    if (sealed.length) for (const o of kodexKarte({ ...base, orte: unplaced(sealed) }).orte) if (!kept.has(o.id)) passing.set(o.id, o);
    const visited = book.game?.visited || [];
    const list = all.map((e) => {
      const spot = kept.get(e.id) || passing.get(e.id);
      if (!spot) return null;
      const status = !e.known ? "sealed" : visited.includes(e.id) ? "visited" : e.unwritten ? "rumour" : "known";
      return { id: e.id, name: e.name, typ: spot.typ, x: spot.x, y: spot.y, status, order: visited.indexOf(e.id) };
    }).filter(Boolean);
    return { base, list };
  }

  function data() {
    const { base, list } = places();
    const key = JSON.stringify([base.seed, base.art, list.map((o) => [o.id, o.status, o.order])]);
    if (cache.key !== key) {
      const as = (status) => (o) => ({ id: o.id, name: o.name, typ: o.typ, x: o.x, y: o.y, status });
      const visited = list.filter((o) => o.status === "visited").sort((a, b) => a.order - b.order);
      const shown = list.filter((o) => o.status === "visited" || o.status === "known");
      const hidden = list.filter((o) => o.status === "rumour" || o.status === "sealed");
      // Land is drawn around everything known; roads only join the places the figure has been to.
      cache.land = kodexKarte({ ...base, orte: [...shown.map(as("besucht")), ...hidden.map(as("geruecht"))] });
      cache.roads = visited.length > 1 ? kodexKarte({ ...base, orte: [...visited.map(as("besucht")), ...list.filter((o) => o.status !== "visited").map(as("geruecht"))] }).pfade : null;
      if (cache.terrain !== `${base.seed}|${base.art}`) { cache.terrain = `${base.seed}|${base.art}`; cache.layers = kodexSchichten(cache.land, kodexStufen(cache.land)); }
      cache.key = key;
      cache.list = list;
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
    for (const g of svg.querySelectorAll(".ortz")) g.setAttribute("transform", `translate(${g.dataset.xy}) scale(${scale})`);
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
    const { land, roads, layers, list } = data();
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
    const here = book.game?.place;
    for (const o of list) {
      kids.push(s("g", { class: `ortz ${STATUS_CLASS[o.status]}`, "data-e": o.id, "data-peek": o.id, "data-xy": `${o.x} ${o.y}`, transform: `translate(${o.x} ${o.y})`, tabindex: "0", role: "button", "aria-label": `${o.name}, ${o.id === here ? "du bist hier" : STATUS_WORDS[o.status]}` },
        pulse === o.id && s("circle", { class: "puls", r: 10 }),
        o.id === here && s("circle", { class: "here", r: 17 }),
        s("circle", { r: 24, fill: "transparent" }),
        s("path", { d: MARKS[o.typ] || MARKS.stadt, "stroke-width": 2, "stroke-linejoin": "round" }),
        s("text", { x: 17, y: 7, "font-size": 19, "stroke-width": 5, "paint-order": "stroke", "stroke-linejoin": "round" }, o.name)));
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
    paint(id);
    setTimeout(() => whole(true, id), 260);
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
