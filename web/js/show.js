// How mechanics are shown. A registry of presentations, keyed by the `show` field of what
// the table sends (dice, draw, choice, number, compare) and by a rule's own `look` keyword.
// A value without a presentation of its own is never a reason to leave something out: it
// falls back to the plain line, and the page notes the wish once (see `wish` in game.js).

import { h, s } from "./dom.js";
import { wish } from "./game.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- Dice ------------------------------------------------------------------------------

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

const ring = (n, r, turn = -90) => Array.from({ length: n }, (_, i) => {
  const a = ((turn + (i * 360) / n) * Math.PI) / 180;
  return `${(24 + r * Math.cos(a)).toFixed(1)} ${(24 + r * Math.sin(a)).toFixed(1)}`;
});
const closed = (points) => `M${points.join("L")}z`;

/** One outline per die size, drawn for this game on a 48 by 48 grid: body, facets, height of the number. */
const DIE = {
  4: { body: "M24 4.5L45 41.5H3z", facets: "M24 4.5V20M3 41.5L24 20 45 41.5", y: 36 },
  6: { body: "M11 6h26a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5z", facets: "", y: 30.5 },
  8: { body: "M24 3L43 24 24 45 5 24z", facets: "M5 24L24 12 43 24M24 3V12", y: 32 },
  10: { body: "M24 3L43 20 24 45 5 20z", facets: "M5 20L24 27 43 20M24 27V45", y: 22 },
  12: { body: closed(ring(10, 21.5)), facets: `${closed(ring(5, 12.5))}${ring(5, 12.5).map((p, i) => `M${p}L${ring(10, 21.5)[i * 2]}`).join("")}`, y: 29.5 },
  20: { body: closed(ring(6, 22)), facets: `${closed(ring(3, 13))}${ring(3, 13).map((p, i) => `M${p}L${ring(6, 22)[i * 2]}`).join("")}M${ring(3, 13)[0]}L${ring(6, 22)[1]}M${ring(3, 13)[0]}L${ring(6, 22)[5]}M${ring(3, 13)[1]}L${ring(6, 22)[1]}M${ring(3, 13)[1]}L${ring(6, 22)[3]}M${ring(3, 13)[2]}L${ring(6, 22)[3]}M${ring(3, 13)[2]}L${ring(6, 22)[5]}`, y: 29 },
  100: { body: "M24 3L43 20 24 45 5 20z", facets: "M24 8L38 20.5 24 39 10 20.5z", y: 28.5 },
  other: { body: "M24 4a20 20 0 1 0 .1 0z", facets: "", y: 30.5 },
};

/** A die showing `face`. With `rolling` it tumbles first and lands on the face. */
export function die(sides, face, { rolling = false, delay = 0 } = {}) {
  const shape = DIE[sides] || DIE.other;
  const number = s("text", { x: 24, y: shape.y, "text-anchor": "middle" }, face == null ? "?" : String(face));
  const small = String(face ?? "").length > 2 ? "tiny" : String(face ?? "").length > 1 ? "small" : "";
  const el = h("span", { class: `die d${DIE[sides] ? sides : "x"} ${small}`, role: "img", "aria-label": face == null ? `W${sides}` : `W${sides}: ${face}` },
    s("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" }, s("path", { class: "die-body", d: shape.body }), shape.facets && s("path", { class: "die-facets", d: shape.facets }), number));
  if (rolling && face != null && !still()) {
    el.classList.add("rolling");
    el.style.animationDelay = `${delay}ms`;
    const flicker = setInterval(() => { number.textContent = String(1 + Math.floor(Math.random() * sides)); }, 70);
    setTimeout(() => {
      clearInterval(flicker);
      number.textContent = String(face);
      el.classList.remove("rolling");
      el.classList.add("landed");
    }, 780 + delay);
  }
  return el;
}

const KEEP = { high: "der höhere zählt", low: "der tiefere zählt" };
/**
 * A word that may explain itself: `ctx.tip(kind, text, data)` returns the word, marked or plain.
 * Kinds: "rule" (data: the item or ask with its `rule`), "add" (data: the addend), "word" (data: a key).
 */
const told = (ctx, kind, text, data) => ctx?.tip?.(kind, text, data) ?? text;
const addend = (ctx, a) => h("span", { class: "roll-add" }, a.label ? [`${signed(a.value)} `, told(ctx, "add", a.label, a)] : signed(a.value));
const signed = (n) => (n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`);

/** The dice of one roll, what is added, and the total. */
function diceRoll(roll, { live, start = 0, ctx }) {
  const parsed = parseDice(roll.dice);
  const faces = roll.faces.length ? roll.faces : Array.from({ length: parsed?.count || 0 }, () => null);
  const dice = faces.map((face, i) => die(parsed?.sides || 0, face, { rolling: live, delay: start + i * 110 }));
  // With "the higher one counts" only one die stays in play: the others step back.
  const kept = roll.keep && roll.faces.length > 1 ? roll.faces.indexOf(roll.keep === "high" ? Math.max(...roll.faces) : Math.min(...roll.faces)) : -1;
  if (kept >= 0) dice.forEach((el, i) => { if (i !== kept) el.classList.add("dropped"); });
  const after = live && !still() ? start + faces.length * 110 + 820 : 0;
  const tail = h("span", { class: "roll-sum" },
    kept >= 0 && h("span", { class: "roll-add" }, told(ctx, "word", KEEP[roll.keep], roll.keep)),
    roll.add.map((a) => addend(ctx, a)),
    roll.total != null && (roll.add.length > 0 || faces.length > 1) && h("b", { class: "roll-total" }, `= ${roll.total}`));
  if (after) { tail.classList.add("waiting"); setTimeout(() => tail.classList.remove("waiting"), after); }
  return {
    el: h("div", { class: "roll" }, (roll.label || parsed) && h("span", { class: "roll-label" }, roll.label || diceName(roll.dice)), h("span", { class: "dice" }, dice), tail),
    done: after,
  };
}

function diceTable(item, ctx) {
  const { live } = ctx;
  if (!item.rolls.some((roll) => parseDice(roll.dice))) return null;
  let at = 0;
  const rolls = item.rolls.map((roll) => { const r = diceRoll(roll, { live, start: at, ctx }); at = r.done || at; return r.el; });
  const end = verdict(item, ctx);
  if (end && at) { end.classList.add("waiting"); setTimeout(() => end.classList.remove("waiting"), at + 180); }
  return h("div", { class: `check dice-check ${live && !still() ? "rolled" : ""}` }, item.label && h("div", { class: "check-label" }, told(ctx, "rule", item.label, item)), rolls, end);
}

/** What was rolled against, and how it went. */
function verdict(item, ctx) {
  const hasTarget = item.target != null && item.target !== "";
  if (!hasTarget && !item.outcome) return null;
  return h("div", { class: "check-end" }, hasTarget && told(ctx, "word", `gegen ${item.target}`, "target"), hasTarget && item.outcome && ", ", item.outcome && h("b", {}, item.outcome));
}

// ---- The plain line ----------------------------------------------------------------------

function rollWords(roll) {
  if (roll.drawn.length) return `${roll.label ? `${roll.label}: ` : ""}${roll.drawn.join(", ")}${roll.from ? ` (aus ${roll.from})` : ""}`;
  const parts = [];
  if (roll.dice) parts.push(roll.faces.length ? `${diceName(roll.dice)} (${roll.faces.join(", ")})` : diceName(roll.dice));
  for (const a of roll.add) parts.push(`${signed(a.value)}${a.label ? ` ${a.label}` : ""}`);
  const sum = parts.join(" ");
  const total = roll.total != null && (roll.add.length || roll.faces.length !== 1) ? `${sum ? `${sum} = ` : ""}${roll.total}` : roll.faces.length === 1 && !roll.add.length ? `${diceName(roll.dice)}: ${roll.faces[0]}` : sum;
  return `${roll.label ? `${roll.label}: ` : ""}${total}`;
}

/** The design's "Probe" line: "Kraft 15 gegen 13, gelungen". Works for anything the table sends. */
function plainTable(item, ctx) {
  const rolls = item.rolls.map(rollWords).filter(Boolean);
  const hasTarget = item.target != null && item.target !== "";
  const words = [item.label && (rolls.length ? `${item.label}.` : item.label), rolls.join("; "), hasTarget && `gegen ${item.target}`].filter(Boolean).join(" ");
  const result = [item.choice, item.number != null && String(item.number), item.outcome].filter(Boolean).join(", ");
  const revealed = item.revealed && ` ${item.revealed.label}: ${item.revealed.value}.`;
  const said = item.label && words.startsWith(item.label) ? [told(ctx, "rule", item.label, item), words.slice(item.label.length)] : words;
  return h("div", { class: "check" }, h("span", {}, said, words && result ? (/[.?!:]$/.test(words) ? " " : ": ") : "", result && h("b", {}, result), revealed && [result && ".", revealed]));
}

/** A decision the table asked for and got: the question, and what was chosen. */
const choiceTable = (item, ctx) => (item.choice || item.number != null || item.outcome ? plainTable(item, ctx) : null);

// ---- Asks --------------------------------------------------------------------------------

/** What will be rolled, as dice that have not fallen yet. */
function diceAsk(ask, ctx) {
  if (!ask.rolls.some((roll) => parseDice(roll.dice))) return null;
  return h("div", { class: "ask-rolls" }, ask.rolls.map((roll) => {
    const parsed = parseDice(roll.dice);
    return h("div", { class: "roll" },
      h("span", { class: "roll-label" }, roll.label || diceName(roll.dice)),
      h("span", { class: "dice" }, Array.from({ length: Math.min(parsed?.count || 0, 12) }, () => die(parsed?.sides || 0, null))),
      h("span", { class: "roll-sum" }, roll.label && parsed && h("span", { class: "roll-add" }, diceName(roll.dice)), roll.keep && h("span", { class: "roll-add" }, told(ctx, "word", KEEP[roll.keep], roll.keep)), roll.add.map((a) => addend(ctx, a))));
  }), ask.target != null && ask.target !== "" && h("p", { class: "ask-target" }, told(ctx, "word", `gegen ${ask.target}`, "target")));
}

function plainRollAsk(ask) {
  const words = ask.rolls.map((roll) => `${roll.label ? `${roll.label}: ` : ""}${[roll.from ? `${roll.count} aus ${roll.from} ziehen` : diceName(roll.dice), ...roll.add.map((a) => `${signed(a.value)}${a.label ? ` ${a.label}` : ""}`)].filter(Boolean).join(" ")}`).filter(Boolean).join("; ");
  const hasTarget = ask.target != null && ask.target !== "";
  return h("p", { class: "ask-target" }, words, words && hasTarget ? " " : "", hasTarget && `gegen ${ask.target}`);
}

// ---- The registry --------------------------------------------------------------------------

/** Presentations for something that was rolled, drawn or compared: `(item, { live }) -> element or null`. */
const TABLES = { dice: diceTable, choice: choiceTable, number: choiceTable };
/** Presentations for a roll the table asks for, the part between the question and the buttons. */
const ROLL_ASKS = { dice: diceAsk };
/** Ways of asking the page can show; choices and numbers have their standard form in the story window. */
const ASK_SHOWS = new Set(["dice", "choice", "number"]);
/** Presentations a rule brings under its own keyword: `{ table, ask }`. None yet, so every keyword becomes a wish. */
const LOOKS = {};

const lookOf = (thing, ctx) => thing.look || (thing.rule && ctx.rules?.find((r) => r.id === thing.rule)?.look) || "";

/** Shows a `table` item. `live` is true only while the roll arrives, never when old items are drawn again. */
export function showTable(item, ctx = {}) {
  const look = lookOf(item, ctx);
  if (look && !LOOKS[look]) wish("look", look, ctx.worldId, item.rule);
  if (item.show && !TABLES[item.show]) wish("show", item.show, ctx.worldId, item.rule);
  const present = LOOKS[look]?.table || TABLES[item.show];
  return present?.(item, ctx) || plainTable(item, ctx);
}

/** Notes what is missing for an ask. Call it for every ask, whatever its kind. */
export function noteAsk(ask, ctx = {}) {
  const look = lookOf(ask, ctx);
  if (look && !LOOKS[look]) wish("look", look, ctx.worldId, ask.rule);
  if (ask.show && !ASK_SHOWS.has(ask.show)) wish("show", ask.show, ctx.worldId, ask.rule);
}

/** The middle of an ask of kind "roll": what is about to be rolled. */
export function showRollAsk(ask, ctx = {}) {
  const present = LOOKS[lookOf(ask, ctx)]?.ask || ROLL_ASKS[ask.show];
  return present?.(ask, ctx) || plainRollAsk(ask);
}

/** Every rule of a world that names a look the page cannot draw yet goes on the wish list. */
export function noteRules(rules, worldId) {
  for (const rule of rules || []) if (rule.look && !LOOKS[rule.look]) wish("look", rule.look, worldId, rule.id);
}
