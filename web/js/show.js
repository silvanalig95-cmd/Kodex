// How mechanics are shown. A registry of presentations, keyed by the `show` field of what
// the table sends (dice, draw, choice, number, compare) and by a rule's own `look` keyword.
// A value without a presentation of its own is never a reason to leave something out: it
// falls back to the plain line, and the page notes the wish once (see `wish` in game.js).

import { h, s } from "./dom.js";
import { wish } from "./game.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- Dice ------------------------------------------------------------------------------
// The dice, how they fall and how a roll is told are in wuerfel.js. Here they are fitted in.

import { KEEP, OTHER, addend, arrive, createClock, die, diceName, diceRoll, diceTable as fallenDice, goalWords, hasGoal, nameOf, nameWidth, ownGoals, parseDice, planned, signed, told, verdict, who, whenWords } from "./wuerfel.js";

export { parseDice, diceName, die };

/** What a table item rolled, as dice. A roll without dice in such a round is said in words. */
const diceTable = (item, ctx) => fallenDice(item, ctx, (roll, own) => rollWords(roll, own, false));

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
const kit = { diceRoll, diceAsk, plainRollAsk, rollWords, told, nameOf, nameWidth, still, parseDice, verdict, createClock, arrive };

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
