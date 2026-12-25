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
const OTHER = "Gegenseite";

const hasGoal = (x) => x.target != null && x.target !== "";
/** "gegen 13", or "höchstens 13" where the sum has to stay under. */
const goalWords = (x) => (x.mode === "under" ? `höchstens ${x.target}` : `gegen ${x.target}`);
/** In a round every roll has its own goal; in the simple case the item carries the one goal for all. */
const ownGoals = (item) => !(hasGoal(item) || item.outcome) && item.rolls.some((r) => hasGoal(r) || r.outcome || r.skipped);
/** Marks a roll the other side makes. In words, because colour alone must not say it. */
const who = (roll) => roll.by === "world" && h("span", { class: "roll-who" }, OTHER);
/** The name of a roll, with whose it is above it, so the dice of a round stand in one column. */
const nameOf = (roll) => h("span", { class: "roll-label" }, who(roll), roll.label || diceName(roll.dice) || "Wurf");
/** Several rolls share one width for their names. */
const nameWidth = (rolls) => (rolls.length > 1 ? `--roll-label:${Math.min(16, Math.max(rolls.some((r) => r.by === "world") ? 12 : 4, ...rolls.map((r) => String(r.label || "").length)))}ch` : null);

/** What a roll hangs on, in words: "nur wenn «Dein Hieb» sein Ziel erreicht". Empty if it always happens. */
function whenWords(roll, rolls) {
  if (!roll.when) return "";
  const on = rolls.find((r) => r.id != null && r.id === roll.when.on);
  return `nur wenn ${on?.label ? `«${on.label}»` : "der Wurf davor"} sein Ziel ${roll.when.met ? "erreicht" : "verfehlt"}`;
}

/** Dice or a stack with what is added, before anything fell: "W20 + 11 Mark". */
const planned = (roll, ctx) => [roll.from ? `${roll.count} aus ${roll.from} ziehen` : diceName(roll.dice), roll.add.map((a) => [` ${signed(a.value)}`, a.label && [" ", told(ctx, "add", a.label, a)]])];
/**
 * A word that may explain itself: `ctx.tip(kind, text, data)` returns the word, marked or plain.
 * Kinds: "rule" (data: the item or ask with its `rule`), "add" (data: the addend), "word" (data: a key).
 */
const told = (ctx, kind, text, data) => ctx?.tip?.(kind, text, data) ?? text;
const addend = (ctx, a) => h("span", { class: "roll-add" }, a.label ? [`${signed(a.value)} `, told(ctx, "add", a.label, a)] : signed(a.value));
const signed = (n) => (n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`);

/**
 * The dice of one roll, what is added, and the total; with `own` also its goal and how it went.
 * `done` is when its result stands, `next` when the roll after it may begin.
 */
function diceRoll(roll, { live, start = 0, ctx, own = false }) {
  const moving = live && !still();
  const parsed = parseDice(roll.dice);
  const label = nameOf(roll);
  const later = (el) => { if (moving && start) { el.classList.add("waiting"); setTimeout(() => el.classList.remove("waiting"), start); } return el; };
  // A roll whose condition was not met did not happen: its name stays, without dice.
  if (roll.skipped) return { el: h("div", { class: "roll skipped" }, label, later(h("span", { class: "roll-sum" }, "entfällt"))), done: start, next: start + (moving ? 260 : 0) };
  if (!parsed) return { el: h("div", { class: "roll" }, who(roll), later(h("span", { class: "roll-sum" }, rollWords(roll, own, false)))), done: start, next: start + (moving ? 260 : 0) };
  const faces = roll.faces.length ? roll.faces : Array.from({ length: parsed?.count || 0 }, () => null);
  const dice = faces.map((face, i) => die(parsed?.sides || 0, face, { rolling: live, delay: start + i * 110 }));
  // With "the higher one counts" only one die stays in play: the others step back.
  const kept = roll.keep && roll.faces.length > 1 ? roll.faces.indexOf(roll.keep === "high" ? Math.max(...roll.faces) : Math.min(...roll.faces)) : -1;
  if (kept >= 0) dice.forEach((el, i) => { if (i !== kept) el.classList.add("dropped"); });
  const after = moving ? start + faces.length * 110 + 820 : 0;
  const tail = h("span", { class: "roll-sum" },
    kept >= 0 && h("span", { class: "roll-add" }, told(ctx, "word", KEEP[roll.keep], roll.keep)),
    roll.add.map((a) => addend(ctx, a)),
    roll.total != null && (roll.add.length > 0 || faces.length > 1) && h("b", { class: "roll-total" }, `= ${roll.total}`),
    own && hasGoal(roll) && h("span", { class: "roll-add" }, told(ctx, "word", goalWords(roll), "target")),
    own && roll.outcome && h("b", { class: "roll-out" }, roll.outcome));
  if (after) { tail.classList.add("waiting"); setTimeout(() => tail.classList.remove("waiting"), after); }
  return { el: h("div", { class: "roll" }, label, h("span", { class: "dice" }, dice), tail), done: after, next: moving ? start + 520 : 0 };
}

function diceTable(item, ctx) {
  const { live } = ctx;
  if (!item.rolls.some((roll) => parseDice(roll.dice))) return null;
  // Several rolls fall one after the other, each beginning before the last has come to rest.
  const own = ownGoals(item);
  let at = 0;
  let last = 0;
  const rolls = item.rolls.map((roll) => { const r = diceRoll(roll, { live, start: at, ctx, own }); last = Math.max(last, r.done); at = r.next; return r.el; });
  const end = verdict(item, ctx);
  if (end && last) { end.classList.add("waiting"); setTimeout(() => end.classList.remove("waiting"), last + 180); }
  return h("div", { class: `check dice-check ${live && !still() ? "rolled" : ""}`, style: nameWidth(item.rolls) },
    item.label && h("div", { class: "check-label" }, told(ctx, "rule", item.label, item)),
    item.choice && h("div", { class: "check-choice" }, "Gewählt: ", h("b", {}, item.choice)),
    rolls, end);
}

/** What was rolled against, and how it went. */
function verdict(item, ctx) {
  const hasTarget = item.target != null && item.target !== "";
  if (!hasTarget && !item.outcome) return null;
  return h("div", { class: "check-end" }, hasTarget && told(ctx, "word", goalWords(item), "target"), hasTarget && item.outcome && ", ", item.outcome && h("b", {}, item.outcome));
}

// ---- The plain line ----------------------------------------------------------------------

function rollWords(roll, own = false, named = true) {
  const name = named ? `${roll.label || ""}${roll.by === "world" ? `${roll.label ? " (" : ""}${OTHER}${roll.label ? ")" : ""}` : ""}` : roll.label;
  const lead = name ? `${name}: ` : "";
  const goal = `${own && hasGoal(roll) ? ` ${goalWords(roll)}` : ""}${own && roll.outcome ? `, ${roll.outcome}` : ""}`;
  if (roll.skipped) return `${lead || "Wurf: "}entfällt`;
  if (roll.drawn.length) return `${lead}${roll.drawn.join(", ")}${roll.from ? ` (aus ${roll.from})` : ""}${goal}`;
  const parts = [];
  if (roll.dice) parts.push(roll.faces.length ? `${diceName(roll.dice)} (${roll.faces.join(", ")})` : diceName(roll.dice));
  for (const a of roll.add) parts.push(`${signed(a.value)}${a.label ? ` ${a.label}` : ""}`);
  const sum = parts.join(" ");
  const total = roll.total != null && (roll.add.length || roll.faces.length !== 1) ? `${sum ? `${sum} = ` : ""}${roll.total}` : roll.faces.length === 1 && !roll.add.length ? `${diceName(roll.dice)}: ${roll.faces[0]}` : sum;
  return `${lead}${total}${goal}`;
}

/** The design's "Probe" line: "Kraft 15 gegen 13, gelungen". Works for anything the table sends. */
function plainTable(item, ctx) {
  const own = ownGoals(item);
  const rolls = item.rolls.map((roll) => rollWords(roll, own)).filter(Boolean);
  const hasTarget = item.target != null && item.target !== "";
  // A choice that set something rolling is said first; a plain choice is the result itself.
  const chose = item.choice && rolls.length ? `Gewählt: ${item.choice}.` : "";
  const words = [item.label && (rolls.length ? `${item.label}.` : item.label), chose, rolls.join("; "), hasTarget && goalWords(item)].filter(Boolean).join(" ");
  const result = [!chose && item.choice, item.number != null && String(item.number), item.outcome].filter(Boolean).join(", ");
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
  // Each roll says its own goal; a question in the older shape has one goal for all, said below.
  const own = ask.rolls.some(hasGoal);
  return h("div", { class: "ask-rolls", style: nameWidth(ask.rolls) }, ask.rolls.map((roll) => {
    const parsed = parseDice(roll.dice);
    const cond = whenWords(roll, ask.rolls);
    return h("div", { class: "roll" },
      nameOf(roll),
      h("span", { class: "dice" }, Array.from({ length: Math.min(parsed?.count || 0, 12) }, () => die(parsed?.sides || 0, null))),
      h("span", { class: "roll-sum" }, roll.label && parsed && h("span", { class: "roll-add" }, diceName(roll.dice)), !parsed && roll.from > 0 && h("span", { class: "roll-add" }, `${roll.count} aus ${roll.from} ziehen`),
        roll.keep && h("span", { class: "roll-add" }, told(ctx, "word", KEEP[roll.keep], roll.keep)), roll.add.map((a) => addend(ctx, a)),
        hasGoal(roll) && h("b", { class: "roll-goal" }, told(ctx, "word", goalWords(roll), "target")),
        cond && h("span", { class: "roll-add roll-when" }, cond)));
  }), !own && hasGoal(ask) && h("p", { class: "ask-target" }, told(ctx, "word", goalWords(ask), "target")));
}

/** What choosing an option sets rolling, in a few plain lines: who, which dice, against what, and on what it hangs. */
export function showOptionRolls(rolls, ctx = {}) {
  if (!rolls?.length) return null;
  return h("ul", { class: "option-rolls" }, rolls.map((roll) => {
    const cond = whenWords(roll, rolls);
    return h("li", {}, who(roll), roll.by === "world" && " ", h("b", {}, roll.label || "Wurf"), " ", planned(roll, ctx), hasGoal(roll) && `, ${goalWords(roll)}`, cond && `, ${cond}`);
  }));
}

function plainRollAsk(ask) {
  const own = ask.rolls.some(hasGoal);
  const words = ask.rolls.map((roll) => {
    const cond = whenWords(roll, ask.rolls);
    const plan = [roll.from ? `${roll.count} aus ${roll.from} ziehen` : diceName(roll.dice), ...roll.add.map((a) => `${signed(a.value)}${a.label ? ` ${a.label}` : ""}`)].filter(Boolean).join(" ");
    return `${roll.label ? `${roll.label}${roll.by === "world" ? ` (${OTHER})` : ""}: ` : roll.by === "world" ? `${OTHER}: ` : ""}${plan}${hasGoal(roll) ? ` ${goalWords(roll)}` : ""}${cond ? `, ${cond}` : ""}`;
  }).filter(Boolean).join("; ");
  return h("p", { class: "ask-target" }, words, words && !own && hasGoal(ask) ? " " : "", !own && hasGoal(ask) && goalWords(ask));
}

// ---- The registry --------------------------------------------------------------------------

import { lookAsk, lookFor, lookTable, matchBoard, matchTable, tracksEl } from "./tisch.js";

/** What tisch.js needs of the dice and the plain lines, so it never has to know how they are drawn. */
const kit = { diceRoll, diceAsk, plainRollAsk, rollWords, told, nameOf, nameWidth, still, parseDice, verdict };

/** Presentations for something that was rolled, drawn or compared: `(item, { live }) -> element or null`. */
const TABLES = { dice: diceTable, draw: (item, ctx) => lookTable("karten", item, ctx, kit), choice: choiceTable, number: choiceTable, match: (item, ctx) => matchTable(item, ctx, kit) };
/** Presentations for a roll the table asks for, the part between the question and the buttons. */
const ROLL_ASKS = { dice: diceAsk };
/** Ways of asking the page can show; choices, numbers and matches have their form in the story window. */
const ASK_SHOWS = new Set(["dice", "draw", "choice", "number", "match"]);
/** Whether a rule's keyword asks for a presentation the page does not have. The looks themselves are in tisch.js. */
export const lacksLook = (look) => Boolean(look) && !lookFor(look);

const wordOf = (thing, ctx) => thing.look || (thing.rule && ctx.rules?.find((r) => r.id === thing.rule)?.look) || "";
/** The look a question or a result is shown in: its own, or its rule's. "" is the plain table. */
const lookOf = (thing, ctx) => { const look = lookFor(wordOf(thing, ctx)); return look === "wuerfel" ? "" : look; };
const withLook = (ctx) => ({ ...ctx, lookOf: (thing) => wordOf(thing, ctx) });

/** Shows a `table` item. `live` is true only while the roll arrives, never when old items are drawn again. */
export function showTable(item, ctx = {}) {
  const word = wordOf(item, ctx);
  if (lacksLook(word)) wish("look", word, ctx.worldId, item.rule);
  if (item.show && !TABLES[item.show]) wish("show", item.show, ctx.worldId, item.rule);
  const look = lookOf(item, ctx);
  if (item.show === "match") return matchTable(item, withLook(ctx), kit);
  return (look && lookTable(look, item, ctx, kit)) || TABLES[item.show]?.(item, ctx) || plainTable(item, ctx);
}

/** Notes what is missing for an ask. Call it for every ask, whatever its kind. */
export function noteAsk(ask, ctx = {}) {
  const word = wordOf(ask, ctx);
  if (lacksLook(word)) wish("look", word, ctx.worldId, ask.rule);
  if (ask.show && !ASK_SHOWS.has(ask.show)) wish("show", ask.show, ctx.worldId, ask.rule);
}

/** The middle of an ask of kind "roll": what is about to be rolled. */
export function showRollAsk(ask, ctx = {}) {
  const look = lookOf(ask, ctx);
  return (look && lookAsk(look, ask, ctx, kit)) || [tracksEl(ask.tracks), ROLL_ASKS[ask.show]?.(ask, ctx) || plainRollAsk(ask)];
}

/** The counters a question brings along, for a choice or a number: how something stands that is decided here. */
export const showGauges = (ask, ctx = {}) => tracksEl(ask.tracks, { look: lookOf(ask, ctx) });

/** What lies on the table of an open match before the choice: its counters and what was dealt this round. */
export const showMatchBoard = (ask, ctx = {}) => matchBoard(ask, withLook(ctx), kit);

/** Every rule of a world that names a look the page cannot draw yet goes on the wish list. */
export function noteRules(rules, worldId) {
  for (const rule of rules || []) if (lacksLook(rule.look)) wish("look", rule.look, worldId, rule.id);
}
