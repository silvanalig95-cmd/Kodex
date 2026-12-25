// The dice of the game table: how they look, how they fall, and how a roll is told.
//
// The server decides every result. What arrives here is a roll that has already happened
// (`faces`, `total`, `outcome`), and this module only shows it: thrown in from the side while
// it arrives (`live`), lying still when an old roll is drawn again, and without any motion for
// whoever asked for none. Nothing of a result is shown before its dice lie still.
//
// Everything is drawn here, in the colours of the theme (see css/wuerfel.css). No library.

import { h, s } from "./dom.js";

/** Whoever asked for no motion gets none: the end of a roll at once. */
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- Words -------------------------------------------------------------------------------

/** "2d6" -> { count: 2, sides: 6 }. The German "2W6" and "d%" are read too. */
export function parseDice(text) {
  const m = /(\d*)\s*[dw]\s*(\d+|%)/i.exec(text || "");
  if (!m) return null;
  return { count: Math.max(1, Number(m[1]) || 1), sides: m[2] === "%" ? 100 : Number(m[2]) };
}

/** Dice as players here write them: "2W6". */
export function diceName(text) {
  const d = parseDice(text);
  return d ? `${d.count > 1 ? d.count : ""}W${d.sides}` : text || "";
}

export const KEEP = { high: "der höhere zählt", low: "der tiefere zählt" };
export const OTHER = "Gegenseite";

export const hasGoal = (x) => x.target != null && x.target !== "";
/** "gegen 13", or "höchstens 13" where the sum has to stay under. */
export const goalWords = (x) => (x.mode === "under" ? `höchstens ${x.target}` : `gegen ${x.target}`);
/** In a round every roll has its own goal; in the simple case the item carries the one goal for all. */
export const ownGoals = (item) => !(hasGoal(item) || item.outcome) && item.rolls.some((r) => hasGoal(r) || r.outcome || r.skipped);
/** Marks a roll the other side makes. In words, because colour alone must not say it. */
export const who = (roll) => roll.by === "world" && h("span", { class: "roll-who" }, OTHER);
/** The name of a roll, with whose it is above it, so the dice of a round stand in one column. */
export const nameOf = (roll) => h("span", { class: "roll-label" }, who(roll), roll.label || diceName(roll.dice) || "Wurf");
/** Several rolls share one width for their names. */
export const nameWidth = (rolls) => (rolls.length > 1 ? `--roll-label:${Math.min(16, Math.max(rolls.some((r) => r.by === "world") ? 12 : 4, ...rolls.map((r) => String(r.label || "").length)))}ch` : null);

/** What a roll hangs on, in words: "nur wenn «Dein Hieb» sein Ziel erreicht". Empty if it always happens. */
export function whenWords(roll, rolls) {
  if (!roll.when) return "";
  const on = rolls.find((r) => r.id != null && r.id === roll.when.on);
  return `nur wenn ${on?.label ? `«${on.label}»` : "der Wurf davor"} sein Ziel ${roll.when.met ? "erreicht" : "verfehlt"}`;
}

/** Dice or a stack with what is added, before anything fell: "W20 + 11 Mark". */
export const planned = (roll, ctx) => [roll.from ? `${roll.count} aus ${roll.from} ziehen` : diceName(roll.dice), roll.add.map((a) => [` ${signed(a.value)}`, a.label && [" ", told(ctx, "add", a.label, a)]])];
/**
 * A word that may explain itself: `ctx.tip(kind, text, data)` returns the word, marked or plain.
 * Kinds: "rule" (data: the item or ask with its `rule`), "add" (data: the addend), "word" (data: a key).
 */
export const told = (ctx, kind, text, data) => ctx?.tip?.(kind, text, data) ?? text;
/** What is added to a roll, as a small chip: "+ 2 Stärke". */
export const addend = (ctx, a) => h("span", { class: "roll-add roll-mod" }, a.label ? [`${signed(a.value)} `, told(ctx, "add", a.label, a)] : signed(a.value));
export const signed = (n) => (n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`);

// ---- The dice ----------------------------------------------------------------------------

const MID = 24; // dice are drawn for this game on a 48 by 48 grid
const RING = 3.4; // how far outside a die the ring of a marked face runs

const polar = (r, deg, cx = MID, cy = MID) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
/** `n` corners on a circle, clockwise, the first one at the top. */
const ring = (n, r, turn = -90) => Array.from({ length: n }, (_, i) => polar(r, turn + (i * 360) / n));
const path = (points) => `M${points.map(([x, y]) => `${+x.toFixed(1)} ${+y.toFixed(1)}`).join("L")}z`;
/** A square with round corners from `a` to `b`. */
const square = (a, b, r) => `M${a + r} ${a}H${b - r}A${r} ${r} 0 0 1 ${b} ${a + r}V${b - r}A${r} ${r} 0 0 1 ${b - r} ${b}H${a + r}A${r} ${r} 0 0 1 ${a} ${b - r}V${a + r}A${r} ${r} 0 0 1 ${a + r} ${a}z`;

/** An outline (corners clockwise) moved outward by `gap` on every side. */
function grown(points, gap) {
  const n = points.length;
  const out = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); return [dy / len, -dx / len]; };
  return points.map((p, i) => {
    const before = out(points[(i + n - 1) % n], p);
    const after = out(p, points[(i + 1) % n]);
    const k = gap / (1 + before[0] * after[0] + before[1] * after[1]);
    return [p[0] + (before[0] + after[0]) * k, p[1] + (before[1] + after[1]) * k];
  });
}

/**
 * One die: its outline, the ring around it for a marked face, its side faces with how much
 * shade lies on each (the face that carries the number has none), and where the number sits.
 */
const solid = (outline, facets, y) => ({ body: path(outline), mark: path(grown(outline, RING)), facets: facets.map(([shade, ...points]) => ({ shade, d: path(points) })), y });

/** The shapes, by number of sides. Light falls from the upper left. */
const DIE = (() => {
  const hex = ring(6, 22), tri = ring(3, 14.5);
  const dec = ring(10, 21.5), pen = ring(5, 13.5);
  const oct = ring(8, 21.5, -67.5), eye = ring(8, 14.2, -67.5);
  const kite = [[24, 2.5], [44, 22], [24, 45.5], [4, 22]];
  const [top, right, bottom, left] = kite;
  const gem = [[24, 2.5], [44.5, 27], [24, 45.5], [3.5, 27]];
  const cube = { body: square(6, 42, 5), mark: square(6 - RING, 42 + RING, 5 + RING), y: 24.5, facets: [
    [0.05, [7.4, 7.4], [40.6, 7.4], [36.5, 11.5], [11.5, 11.5]], [0.14, [7.4, 7.4], [11.5, 11.5], [11.5, 36.5], [7.4, 40.6]],
    [0.27, [40.6, 7.4], [40.6, 40.6], [36.5, 36.5], [36.5, 11.5]], [0.36, [7.4, 40.6], [11.5, 36.5], [36.5, 36.5], [40.6, 40.6]],
  ].map(([shade, ...points]) => ({ shade, d: path(points) })) };
  return {
    4: solid([[24, 4], [44.5, 41.5], [3.5, 41.5]], [[0.09, [24, 4], [24, 21.5], [3.5, 41.5]], [0.27, [24, 4], [44.5, 41.5], [24, 21.5]]], 33.8),
    6: cube,
    8: solid(gem, [[0.2, gem[3], [24, 27], gem[2]], [0.35, [24, 27], gem[1], gem[2]]], 19.4),
    10: solid(kite, [[0.07, top, [13, 24.5], left], [0.17, top, right, [35, 24.5]], [0.25, left, [13, 24.5], [24, 31.5], bottom], [0.36, [35, 24.5], right, bottom, [24, 31.5]]], 19.6),
    12: solid(dec, pen.map((p, i) => [[0.14, 0.28, 0.36, 0.22, 0.06][i], p, dec[2 * i], dec[2 * i + 1], dec[(2 * i + 2) % 10], pen[(i + 1) % 5]]), 24.5),
    20: solid(hex, [
      [0.05, tri[2], hex[5], tri[0]], [0.13, tri[0], hex[1], tri[1]], [0.27, tri[1], hex[3], tri[2]],
      [0.1, tri[0], hex[5], hex[0]], [0.2, tri[0], hex[0], hex[1]], [0.3, tri[1], hex[1], hex[2]],
      [0.37, tri[1], hex[2], hex[3]], [0.3, tri[2], hex[3], hex[4]], [0.17, tri[2], hex[4], hex[5]]], 25),
    100: solid(kite, [[0.07, top, [24, 10.5], [11.8, 22.3], left], [0.17, top, right, [36.2, 22.3], [24, 10.5]], [0.36, right, bottom, [24, 37], [36.2, 22.3]], [0.25, left, [11.8, 22.3], [24, 37], bottom]], 23.4),
    other: solid(oct, oct.map((p, i) => [+(0.2 - 0.15 * Math.cos(((i * 45 + 90) * Math.PI) / 180)).toFixed(2), p, oct[(i + 1) % 8], eye[(i + 1) % 8], eye[i]]), 24.5),
  };
})();

/** The small star on a die that shows its highest face, and the rays that greet it. */
const STAR = path(Array.from({ length: 10 }, (_, i) => polar(i % 2 ? 2.7 : 6.4, -90 + i * 36, 41, 7)));
const RAYS = Array.from({ length: 8 }, (_, i) => [polar(29.5, 22.5 + i * 45), polar(35.5, 22.5 + i * 45)]).map(([a, b]) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`).join("");

/**
 * A die and what is needed to move it. The highest face and the one are marked on the die
 * itself, by shape: a ring and a star for the highest, a dashed ring for the one.
 */
function makeDie(sides, face) {
  const known = Boolean(DIE[sides]);
  const shape = known ? DIE[sides] : DIE.other;
  const mark = face != null && sides >= 4 ? (face === sides ? "top" : face === 1 ? "one" : "") : "";
  const number = s("text", { x: MID, y: shape.y, "text-anchor": "middle" });
  const svg = s("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" },
    s("path", { class: "die-body", d: shape.body }),
    shape.facets.map((f) => s("path", { class: "die-facet", d: f.d, "fill-opacity": f.shade })),
    number);
  const el = h("span", { class: `die d${known ? sides : "x"}`, role: "img" }, svg);
  const ring = mark && s("path", { class: "die-mark", d: shape.mark });
  const star = mark === "top" && s("path", { class: "die-star", d: STAR });
  const show = (value) => {
    const text = String(value);
    number.textContent = text;
    el.classList.toggle("small", text.length === 2);
    el.classList.toggle("tiny", text.length > 2);
  };
  /** The die as it lies (`true`), or on its way: then nothing on it or about it says how it will lie. */
  const settle = (lies) => {
    el.setAttribute("aria-label", lies && face != null ? `W${sides}: ${face}` : `W${sides}`);
    if (!mark) return;
    el.classList.toggle(mark, lies);
    if (lies) { svg.prepend(ring); if (star) svg.append(star); } else { ring.remove(); if (star) star.remove(); }
  };
  show(face ?? "?");
  settle(true);
  return { el, svg, sides, face, mark, show, settle };
}

/** A die showing `face`, or a question mark before it fell. With `rolling` it tumbles first and lands on the face. */
export function die(sides, face, { rolling = false, delay = 0 } = {}) {
  const d = makeDie(sides, face);
  if (rolling && face != null && !still()) {
    const clock = createClock();
    throwDie(clock, d, delay);
    clock.watch(d.el);
  }
  return d.el;
}

// ---- Motion ------------------------------------------------------------------------------

/** How long things take, in milliseconds. One roll is told in under a second and a half. */
const TIME = {
  tumble: 600, // a die from the edge of the table to where it lies
  stagger: 90, // between the dice of one roll, as long as all of them land within `spread`
  spread: 360,
  keep: 60, // after the last die: the dice that do not count step back
  total: 70, // after the last die: the sum begins to count
  base: 150, // counting up to what the dice show
  chip: 130, // from one addend to the next
  count: 110, // counting one addend in
  goal: 60, // after the sum: what it was rolled against
  stamp: 100, // after the goal: how it went
  pause: 120, // after the last die: the next roll may begin
  skipped: 260, // a roll that did not happen takes this long to say so
  rest: 700, // after the last step: everything has played out, the page is as if nothing had moved
};

/**
 * When what happens in one roll, counted from the moment its round began. Without a page:
 * `start` is when this roll begins, `gap` hurries the next one along in a long round.
 */
export function planRoll(roll, { start = 0, own = false, gap = null } = {}) {
  const parsed = parseDice(roll.dice);
  if (roll.skipped || !parsed) return { start, throws: [], landed: start, adds: [], sum: start, done: start, next: start + Math.min(gap ?? TIME.skipped, TIME.skipped) };
  const count = roll.faces.length; // dice without a face are only shown, they do not fall
  const stagger = count > 1 ? Math.min(TIME.stagger, TIME.spread / (count - 1)) : 0;
  const throws = roll.faces.map((_, i) => start + Math.round(i * stagger));
  const landed = count ? throws[count - 1] + TIME.tumble : start;
  const plan = { start, throws, landed, keep: landed + TIME.keep, total: null, adds: [], sum: landed, goal: null, stamp: null };
  let t = landed + TIME.total;
  if (roll.total != null && (roll.add.length > 0 || (count || parsed.count) > 1)) { plan.total = t; t += TIME.base; plan.sum = t; }
  // Many addends hurry: together they take no longer than three of them would.
  const chip = Math.min(TIME.chip, Math.round((3 * TIME.chip) / Math.max(1, roll.add.length)));
  roll.add.forEach((_, i) => { plan.adds.push(t + 10 + i * chip); });
  if (plan.adds.length) plan.sum = plan.adds[plan.adds.length - 1] + Math.min(TIME.count, chip);
  t = plan.sum;
  if (own && hasGoal(roll)) { plan.goal = t + TIME.goal; t = plan.goal; }
  if (own && roll.outcome) { plan.stamp = t + (plan.goal ? TIME.stamp : TIME.goal); t = plan.stamp; }
  return { ...plan, done: t, next: gap != null ? start + gap : landed + TIME.pause };
}

/** The same for a whole round: each roll after the one before, then what stands under all of them. */
export function planTable(item) {
  const own = ownGoals(item);
  const falling = item.rolls.filter((r) => !r.skipped && parseDice(r.dice)).length;
  // A long round does not wait for each roll to come to rest.
  const gap = falling > 4 ? Math.max(240, Math.round(2400 / (falling - 1))) : null;
  let at = 0;
  let last = 0;
  const rolls = item.rolls.map((roll) => { const plan = planRoll(roll, { start: at, own, gap }); last = Math.max(last, plan.done); at = plan.next; return plan; });
  const goal = hasGoal(item) ? last + TIME.goal + 10 : null;
  const stamp = item.outcome ? (goal ?? last) + TIME.stamp : null;
  return { own, gap, rolls, goal, stamp, done: stamp ?? goal ?? last };
}

/**
 * One clock for everything that moves in a roll area. Steps happen at their time, motion is
 * drawn frame by frame, and a click on the area or any key jumps to the end. When all of it
 * has played out, nothing of it is left on the page: the area is as if it had been drawn still.
 */
export function createClock() {
  const todo = []; // { at, to, run(progress, quick) }: a step at a time, or a motion from `at` to `to`
  const after = []; // what to take away once everything lies still
  let root = null;
  let origin = null;
  let frame = 0;
  let over = false;
  let seen = false;
  let misses = 0;
  let end = 0;
  const due = (x) => x.to ?? x.at;

  function close() {
    over = true;
    cancelAnimationFrame(frame);
    document.removeEventListener("keydown", key, true);
    root.removeEventListener("click", finish);
    root.classList.remove("falling");
    for (const undo of after.splice(0)) undo();
  }
  /** Straight to the end: everything that has not happened yet happens now, without show. */
  function finish() {
    if (over) return;
    over = true;
    for (const x of todo.filter((y) => !y.done).sort((a, b) => due(a) - due(b))) { x.done = true; x.run(1, true); }
    close();
  }
  const key = (ev) => { if (!["Shift", "Control", "Alt", "Meta", "Tab"].includes(ev.key)) finish(); };
  function tick(now) {
    if (over) return;
    // Taken off the page while it ran: it will not be watched, so it ends. Not on the page yet: wait a little.
    if (!root.isConnected) { if (seen || ++misses > 20) finish(); else frame = requestAnimationFrame(tick); return; }
    seen = true;
    origin ??= now;
    const t = now - origin;
    for (const x of todo) {
      if (x.done || t < x.at) continue;
      const progress = x.to == null ? 1 : Math.min(1, (t - x.at) / (x.to - x.at));
      x.done = progress >= 1;
      x.run(progress, false);
    }
    if (t >= end + TIME.rest) close();
    else frame = requestAnimationFrame(tick);
  }
  return {
    get root() { return root; },
    /** `run(quick)` once, `ms` after the beginning. `quick` says the player skipped ahead. */
    at(ms, run) { todo.push({ at: ms, to: null, run: (_, quick) => run(quick) }); end = Math.max(end, ms); },
    /** `run(progress, quick)` on every frame between `from` and `to`, the last time with 1. */
    move(from, to, run) { todo.push({ at: from, to, run }); end = Math.max(end, to); },
    /** A class that plays something and is taken away again when all is over. */
    flash(el, name) { el.classList.add(name); after.push(() => el.classList.remove(name)); },
    /** A node that is only there for the show. */
    temp(node) { after.push(() => node.remove()); return node; },
    /** Starts the clock for what `el` holds. */
    watch(el) {
      root = el;
      todo.sort((a, b) => a.at - b.at);
      el.classList.add("falling");
      el.addEventListener("click", finish);
      document.addEventListener("keydown", key, true);
      frame = requestAnimationFrame(tick);
    },
  };
}

/** How high a die is above the table on its way, 1 to 0: it comes in flying and hops three times. */
function hop(p) {
  if (p < 0.24) return 1 - (p / 0.24) ** 2;
  for (const [from, to, height] of [[0.24, 0.5, 0.5], [0.5, 0.7, 0.22], [0.7, 0.84, 0.08]]) {
    if (p < to) { const q = (p - from) / (to - from); return height * 4 * q * (1 - q); }
  }
  return 0;
}

/**
 * Throws a die in from the right edge of the roll area to where it lies: it slows down as if
 * the table held it back, turns less and less, and shows other faces on the way. Only when it
 * lies still does it show the face that was rolled, and only then is that face marked.
 */
function throwDie(clock, d, at, { index = 0, counts = true } = {}) {
  const { el, svg, sides, face, mark } = d;
  const spin = 520 + ((index * 137) % 220);
  const drift = (index % 2 ? -1 : 1) * (4 + ((index * 5) % 6));
  let far = 240;
  let shown = face;
  const other = () => {
    if (sides < 3) return shown === 1 ? Math.max(1, sides) : 1;
    let n;
    do n = 1 + Math.floor(Math.random() * sides); while (n === face || n === shown);
    shown = n;
    return n;
  };
  el.classList.add("unseen");
  d.settle(false);
  d.show(other());
  clock.at(at, (quick) => {
    if (quick) return;
    const table = clock.root.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    if (own.width) far = Math.max(80, table.right - own.left + 10);
    el.classList.remove("unseen");
    el.classList.add("rolling");
  });
  clock.move(at, at + TIME.tumble, (p, quick) => {
    // Asked for first, because Chromium otherwise leaves an empty attribute behind.
    if (quick || p >= 1) { if (el.getAttribute("style") != null) el.removeAttribute("style"); return; }
    const rest = (1 - p) ** 2;
    const lift = hop(p);
    // The last bit of the way it rocks once and lies still.
    const rock = p > 0.84 ? 5 * Math.sin(((p - 0.84) / 0.16) * 2 * Math.PI) * (1 - p) / 0.16 : 0;
    el.style.transform = `translate(${(far * rest).toFixed(1)}px,${(drift * rest - 3 * lift).toFixed(1)}px) rotate(${(spin * (1 - p) ** 2.3 + rock).toFixed(1)}deg) scale(${(1 + 0.2 * lift).toFixed(3)})`;
    el.style.opacity = p < 0.08 ? (p / 0.08).toFixed(2) : "";
  });
  for (let t = 55, wait = 66; t < TIME.tumble - 70; t += wait, wait *= 1.2) clock.at(at + Math.round(t), (quick) => { if (!quick) d.show(other()); });
  clock.at(at + TIME.tumble, (quick) => {
    d.show(face);
    d.settle(true);
    el.classList.remove("unseen", "rolling");
    if (quick) return;
    svg.prepend(clock.temp(s("circle", { class: "die-thud", cx: MID, cy: MID, r: 20 })));
    // The highest face of a die that counts is greeted.
    if (mark === "top" && counts) { svg.append(clock.temp(s("path", { class: "die-rays", d: RAYS }))); clock.flash(el, "flourish"); }
    else clock.flash(el, "landed");
  });
}

/** Keeps `el` out of sight until `at`, then lets it in. */
export function arrive(clock, el, at, how = "seen") {
  if (!el) return;
  el.classList.add("unseen");
  clock.at(at, (quick) => { el.classList.remove("unseen"); if (!quick) clock.flash(el, how); });
}

/** The sum counts up: first to what the dice show, then each addend as it joins. The room it needs is kept from the start. */
function countUp(clock, el, roll, plan) {
  const final = `= ${roll.total}`;
  const now = h("span", { class: "now", "aria-hidden": "true" }, "= 0");
  const run = (from, a, b, ms) => clock.move(from, from + ms, (p) => { now.textContent = `= ${Math.round(a + (b - a) * p)}`; });
  let value = roll.total - roll.add.reduce((n, a) => n + a.value, 0);
  el.replaceChildren(h("span", { class: "sizer" }, final), now);
  el.classList.add("counting", "unseen");
  clock.at(plan.total, () => el.classList.remove("unseen"));
  run(plan.total, 0, value, TIME.base);
  roll.add.forEach((a, i) => { run(plan.adds[i], value, value + a.value, Math.min(TIME.count, (plan.adds[i + 1] ?? plan.sum) - plan.adds[i])); value += a.value; });
  clock.at(plan.sum, (quick) => {
    el.classList.remove("counting", "unseen");
    el.replaceChildren(final);
    if (!quick) clock.flash(el, "summed");
  });
}

// ---- A roll and a round --------------------------------------------------------------------

/** How it went, set like a stamp. Where it is known whether the goal was reached, the stamp is filled or hollow. */
const stamp = (text, met = null) => h("b", { class: `roll-out${met === true ? " met" : met === false ? " missed" : ""}` }, text);

/**
 * The dice of one roll, what is added, and the total; with `own` also its goal and how it went.
 * `done` is when its result stands, `next` when the roll after it may begin.
 *
 * `live` is true only while the roll arrives. `start` is when it begins, in milliseconds after
 * its round did. A round passes its `clock` so that all its rolls run on one; a roll on its own
 * brings its own. `gap` hurries the next roll along. `words(roll, own)` says a roll without dice.
 */
export function diceRoll(roll, { live = false, start = 0, ctx, own = false, clock = null, gap = null, words = null } = {}) {
  const moving = Boolean(live) && !still();
  const c = moving ? clock || createClock() : null;
  const plan = planRoll(roll, { start, own, gap });
  const made = (el) => { if (c && !clock) c.watch(el); return { el, done: moving ? plan.done : 0, next: moving ? plan.next : 0 }; };
  const parsed = parseDice(roll.dice);
  // A roll whose condition was not met did not happen: its name stays, without dice.
  if (roll.skipped || !parsed) {
    const plain = words ? words(roll, own) : [roll.label, roll.drawn?.join(", ") || (roll.total != null ? String(roll.total) : "")].filter(Boolean).join(": ");
    const said = h("span", { class: "roll-sum" }, roll.skipped ? "entfällt" : plain);
    if (c) arrive(c, said, start);
    return made(roll.skipped ? h("div", { class: "roll skipped" }, nameOf(roll), said) : h("div", { class: "roll" }, who(roll), said));
  }
  const faces = roll.faces.length ? roll.faces : Array.from({ length: parsed.count }, () => null);
  const dice = faces.map((face) => makeDie(parsed.sides, face));
  // With "the higher one counts" only one die stays in play: the others step back.
  const kept = roll.keep && roll.faces.length > 1 ? roll.faces.indexOf(roll.keep === "high" ? Math.max(...roll.faces) : Math.min(...roll.faces)) : -1;
  const stepBack = () => dice.forEach((d, i) => { if (kept >= 0 && i !== kept) d.el.classList.add("dropped"); });
  const rule = kept >= 0 && h("span", { class: "roll-add" }, told(ctx, "word", KEEP[roll.keep], roll.keep));
  const adds = roll.add.map((a) => addend(ctx, a));
  const total = roll.total != null && (roll.add.length > 0 || faces.length > 1) && h("b", { class: "roll-total" }, `= ${roll.total}`);
  const goal = own && hasGoal(roll) && h("span", { class: "roll-add" }, told(ctx, "word", goalWords(roll), "target"));
  const out = own && roll.outcome && stamp(roll.outcome, roll.met);
  const el = h("div", { class: `roll${roll.by === "world" ? " theirs" : ""}` }, nameOf(roll), h("span", { class: "dice" }, dice.map((d) => d.el)), h("span", { class: "roll-sum" }, rule, adds, total, goal, out));
  if (!c) { stepBack(); return made(el); }
  dice.forEach((d, i) => { if (d.face != null) throwDie(c, d, plan.throws[i], { index: i, counts: kept < 0 || i === kept }); });
  if (kept >= 0) { c.at(plan.keep, stepBack); arrive(c, rule, plan.keep); }
  if (total) countUp(c, total, roll, plan);
  adds.forEach((chip, i) => arrive(c, chip, plan.adds[i], "joined"));
  arrive(c, goal, plan.goal);
  arrive(c, out, plan.stamp, "stamped");
  return made(el);
}

/** What was rolled against, and how it went, under all the rolls. */
export function verdict(item, ctx) {
  if (!hasGoal(item) && !item.outcome) return null;
  const goal = hasGoal(item) && h("span", { class: "check-goal" }, told(ctx, "word", goalWords(item), "target"));
  // One roll against one goal: whether it was reached is known from that roll.
  const aimed = item.rolls.filter((r) => typeof r.met === "boolean");
  const out = item.outcome && stamp(item.outcome, hasGoal(item) && aimed.length === 1 ? aimed[0].met : null);
  return { el: h("div", { class: "check-end" }, goal, goal && out && h("span", { class: "sr" }, ", "), out), goal, out };
}

/**
 * Everything a table item rolled, as dice. Several rolls fall one after the other.
 * `ctx.live` is true only while the item arrives. `words(roll, own)` says a roll without dice.
 */
export function diceTable(item, ctx = {}, words = null) {
  if (!item.rolls.some((roll) => parseDice(roll.dice))) return null;
  const live = Boolean(ctx.live) && !still();
  const clock = live ? createClock() : null;
  const plan = planTable(item);
  let at = 0;
  const rolls = item.rolls.map((roll) => { const r = diceRoll(roll, { live, start: at, ctx, own: plan.own, clock, gap: plan.gap, words }); at = r.next; return r.el; });
  const end = verdict(item, ctx);
  if (end && clock) { arrive(clock, end.goal, plan.goal); arrive(clock, end.out, plan.stamp, "stamped"); }
  const el = h("div", { class: "check dice-check", style: nameWidth(item.rolls) },
    item.label && h("div", { class: "check-label" }, told(ctx, "rule", item.label, item)),
    item.choice && h("div", { class: "check-choice" }, "Gewählt: ", h("b", {}, item.choice)),
    rolls, end?.el);
  // Until the round is told, what the tale says under it stays out of sight (see wuerfel.css).
  if (clock) { clock.flash(el, "open"); clock.at(plan.done + TIME.pause, () => el.classList.remove("open")); }
  clock?.watch(el);
  return el;
}
