// Rolls and draws as the table works with them: what the narrator asked for is brought into
// shape once (`takeRolls`) and carried out when the player says so (`rollAll`).
//
// A question rolls once. A match (see match.mjs) rolls round after round, so its rolls may
// name numbers that are only known when they fall: a counter, a fixed number of the match,
// the total of an earlier roll. Those are kept as names and looked up at that moment.

import { figureOf, valueOf } from "./game.mjs";
import { parseDice } from "./table.mjs";
import { findEntry, int, list, slug, str } from "./world.mjs";

/** The endings a figure does not choose. */
export const FINAL = ["death", "loss"];
/** What the story can end in if this goes wrong: said at the table before the figure dares it. */
export const finalOf = (raw) => (FINAL.includes(raw) ? raw : null);

/** A whole number, or null for anything that is none. */
export const whole = (raw) => (raw != null && raw !== "" && typeof raw !== "boolean" && Number.isFinite(Number(raw)) ? Math.round(Number(raw)) : null);

/**
 * A number, or a name a match knows, with a minus in front if it is to be taken away:
 * `{ value }`, `{ ref, neg }`, or null. Without `names` only numbers count.
 */
export function numberOrName(raw, names = null) {
  const n = whole(raw);
  if (n != null) return { value: int(n, -100000, 100000, 0) };
  if (typeof raw !== "string" || !names) return null;
  const neg = /^\s*[-−–]/.test(raw);
  const ref = slug(raw.replace(/^\s*[-−–+]\s*/, ""));
  return ref && names.has(ref) ? { ref, neg } : null;
}

/** A number named by the narrator, or read from the books. In a match it may be a name, looked up when rolled. */
export function amount(world, raw, warnings, names = null) {
  if (raw?.trait) {
    const trait = world.traits.find((t) => t.id === slug(raw.trait)) || world.traits.find((t) => slug(t.name) === slug(raw.trait));
    // A rule's match is checked when the world is written, before anyone plays: then there is no figure yet.
    const unplayed = !world.game && !raw.of;
    const entry = raw.of ? findEntry(world, raw.of) : unplayed ? null : figureOf(world);
    if (trait && trait.form !== "merkmal" && unplayed) return { label: str(raw.label, 40) || trait.name, value: 0, trait: trait.id };
    if (!trait || trait.form === "merkmal" || !entry) { warnings.push(`Der Wert „${raw.trait}“${raw.of ? ` von „${raw.of}“` : ""} war nicht zu finden und zählt nicht mit.`); return null; }
    const read = { label: str(raw.label, 40) || trait.name, value: valueOf(world, entry, trait), trait: trait.id };
    // In a match the value is read anew each round: it may have changed in the round before.
    return names && !entry.figure ? { ...read, of: entry.id } : read;
  }
  const n = numberOrName(raw?.value, names);
  if (!n) return null;
  if (n.ref) return { label: str(raw.label, 40) || "Zuschlag", value: 0, ref: n.ref, neg: n.neg };
  return { label: str(raw.label, 40) || "Zuschlag", value: int(n.value, -1000, 1000, 0) };
}

const SCORES = ["sum", "high", "set"];

/**
 * The rolls of a question, of one of its choices, or of a round of a match. Each may have a
 * goal of its own and may depend on an earlier one, so that a whole round is rolled at once.
 *
 * `match`: `{ names, ids, deck, problems }` when the rolls belong to a match. Then a roll may
 * also be measured against another roll, have a goal that rises round by round, stay hidden
 * until the player has chosen, or be drawn from the match's deck; its condition may be
 * anything a match can test.
 */
export function takeRolls(world, raw, warnings, shared = {}, match = null) {
  const rolls = [];
  const taken = match?.ids || new Set();
  for (const r of list(raw).slice(0, 8)) {
    const label = str(r?.label, 60) || "Wurf";
    let id = slug(r?.id) || `w${taken.size + rolls.length + 1}`;
    if (rolls.some((x) => x.id === id) || taken.has(id)) id = `${id}-${taken.size + rolls.length + 1}`;
    const by = r?.by === "world" ? "world" : "figure";
    let when = null;
    const extra = {};
    if (match) {
      if (r?.when != null && r.when !== "") {
        extra.cond = takeCond(r.when);
        if (!extra.cond) match.problems.push(`Die Bedingung „${str(String(r.when), 60)}“ am Wurf „${label}“ ist nicht lesbar.`);
      }
      if (r?.hidden === true) extra.hidden = true;
      const against = list(typeof r?.against === "string" ? [r.against] : r?.against).map((x) => slug(x)).filter(Boolean).slice(0, 6);
      if (against.length) { extra.against = against; extra.ties = r.ties === "win" ? "win" : "lose"; }
    } else if (r?.when != null && r.when !== "") {
      // "when": only if an earlier roll met its goal ("hieb") or missed it ("!hieb").
      const not = String(r.when).trim().startsWith("!");
      const on = slug(String(r.when).replace(/^\s*!/, ""));
      if (rolls.some((x) => x.id === on && x.target != null)) when = { on, met: !not };
      else warnings.push(`Die Bedingung „${r.when}“ am Wurf „${label}“ verweist auf keinen früheren Wurf mit Ziel; er wird in jedem Fall geworfen.`);
    }
    if (match && (r?.cards != null || r?.deck === true)) {
      if (!match.deck) { match.problems.push(`Der Wurf „${label}“ zieht Karten, aber die Partie hat keinen Stapel ("deck").`); continue; }
      rolls.push({ id, label, by, when, deck: true, count: int(r.cards ?? r.count, 1, 12, 1), score: SCORES.includes(r.score) ? r.score : "sum", ...extra, ...goalOf(r, match) });
      continue;
    }
    if (Array.isArray(r?.draw)) {
      const from = r.draw.map((x) => str(String(x), 120)).filter(Boolean).slice(0, 40);
      if (from.length >= 2) rolls.push({ id, label, by, when, draw: from, count: int(r.count, 1, from.length, 1), ...extra });
      continue;
    }
    const dice = parseDice(r?.dice);
    if (!dice) { if (match) match.problems.push(`Der Wurf „${label}“ nennt weder Würfel ("dice") noch etwas zum Ziehen ("draw", "cards").`); continue; }
    const add = list(r?.add).slice(0, 6).map((a) => amount(world, a, warnings, match?.names)).filter(Boolean);
    const keep = ["high", "low"].includes(r.keep) ? r.keep : null;
    if (match) {
      rolls.push({ id, label, by, when, dice: dice.text, keep, add, ...goalOf(r, match), mode: r?.mode === "under" ? "under" : "meet", ...extra });
      continue;
    }
    // A goal named for the whole question belongs to its first roll.
    const own = whole(r?.target) ?? (rolls.some((x) => x.dice) ? null : whole(shared.target));
    rolls.push({ id, label, by, when, dice: dice.text, keep, add, target: own, mode: (r?.mode || (whole(r?.target) == null ? shared.mode : null)) === "under" ? "under" : "meet" });
  }
  return rolls;
}

/** A goal in a match: a number or a name, and by how much it rises with every further round. */
function goalOf(r, match) {
  if (r?.target == null || r.target === "") return { target: null };
  const t = numberOrName(r.target, match.names);
  if (!t) { match.problems.push(`Das Ziel „${str(String(r.target), 40)}“ am Wurf „${str(r?.label, 60) || "Wurf"}“ ist weder eine Zahl noch ein Name, den die Partie kennt.`); return { target: null }; }
  return { target: t.value ?? null, ...(t.ref ? { targetRef: t.ref } : {}), ...(whole(r?.rise) ? { rise: int(r.rise, -20, 20, 0) } : {}) };
}

// ---- Conditions (matches only) -----------------------------------------------------------

/**
 * A condition as a match writes it: "hieb" (that roll met its goal, or that choice was made),
 * "!hieb" (it missed, or was not chosen), "er=parade", "er!=parade" (what was drawn or chosen),
 * "gebot>=grenze", "luft<2" (numbers: a counter, a fixed number, a value of the figure, a roll's total).
 * Several in a list must all hold. Returns null for nothing or something unreadable.
 */
export function takeCond(raw) {
  if (Array.isArray(raw)) {
    const all = raw.map(takeCond);
    if (!all.length || all.some((c) => !c)) return null;
    return all.length > 1 ? { all: all.slice(0, 4) } : all[0];
  }
  if (typeof raw !== "string") return null;
  const m = /^\s*(!)?\s*([\p{L}\p{N}_ -]+?)\s*(?:(!=|>=|<=|=|>|<)\s*(.+?))?\s*$/u.exec(raw);
  if (!m) return null;
  const on = slug(m[2]);
  if (!on) return null;
  if (!m[3]) return { on, met: !m[1] };
  if (m[1]) return null;
  const n = whole(m[4]);
  return { on, cmp: m[3], ...(n != null ? { value: n } : { to: slug(m[4]) }) };
}

/**
 * Rolls and draws what a question, a choice or a round names, in order; what hangs on an
 * earlier roll waits for it. `env` (matches only) knows the round and what the names stand for:
 * `{ round, done, number(name, rolls), test(cond, rolls), trait(add), deck: { draw(n), size } }`,
 * where `done` are the rolls of the round that fell before these.
 */
export function rollAll(table, specs, env = null) {
  const out = [];
  const met = {};
  const sofar = () => [...(env?.done || []), ...out];
  for (const spec of specs) {
    const head = { id: spec.id, label: spec.label, by: spec.by || "figure" };
    const waits = env ? spec.cond && !env.test(spec.cond, sofar()) : spec.when && met[spec.when.on] !== spec.when.met;
    if (waits) { out.push({ ...head, skipped: true }); continue; }
    if (spec.hidden) head.hidden = true;
    let done;
    if (spec.deck) {
      const cards = env.deck.draw(spec.count);
      done = { ...head, drawn: cards.map((c) => c.name), from: env.deck.size, values: cards.map((c) => c.value), total: scoreOf(cards, spec.score), ...(handWords(cards, spec.score) ? { reads: handWords(cards, spec.score) } : {}) };
    } else if (spec.draw) {
      done = { ...head, drawn: table.draw(spec.draw, spec.count), from: spec.draw.length };
    } else {
      const rolled = table.roll(spec.dice, spec.keep);
      const add = spec.add.map((a) => ({ label: a.label, value: a.ref ? (a.neg ? -1 : 1) * env.number(a.ref, sofar()) : a.trait && env ? env.trait(a) : a.value }));
      done = { ...head, dice: rolled.dice, sides: rolled.sides, faces: rolled.faces, keep: rolled.keep, add, total: rolled.sum + add.reduce((n, a) => n + a.value, 0) };
    }
    const target = spec.targetRef ? env.number(spec.targetRef, sofar()) : spec.target;
    if (target != null && done.total != null) {
      done.target = target + (spec.rise && env ? spec.rise * (env.round - 1) : 0);
      done.met = spec.mode === "under" ? done.total <= done.target : done.total >= done.target;
    } else if (spec.against && done.total != null) {
      // Measured against other rolls of the round: it has to beat every one of them that was made.
      const others = sofar().filter((r) => spec.against.includes(r.id) && r.total != null && !r.skipped);
      if (others.length) {
        done.beat = Math.max(...others.map((r) => r.total));
        done.met = spec.ties === "win" ? done.total >= done.beat : done.total > done.beat;
      }
    }
    if (done.met != null) {
      done.outcome = done.met ? "erreicht" : "nicht erreicht";
      met[spec.id] = done.met;
    }
    out.push(done);
  }
  return out;
}

/** What a hand of cards counts: the sum, the highest card, or sets (two or more of a kind beat any sum). */
function scoreOf(cards, score) {
  if (!cards.length) return 0;
  const values = cards.map((c) => c.value);
  if (score === "high") return Math.max(...values);
  const sum = values.reduce((a, b) => a + b, 0);
  if (score !== "set") return sum;
  const groups = new Map();
  for (const c of cards) groups.set(c.rank || c.name, [...(groups.get(c.rank || c.name) || []), c.value]);
  const best = [...groups.values()].filter((g) => g.length > 1).sort((a, b) => b.length - a.length || b[0] - a[0])[0];
  return best ? 100 * best.length + best[0] : sum;
}

/** What a hand is called where equal cards beat any sum: "Paar 10", "Drilling Dame". Empty where the sum counts. */
function handWords(cards, score) {
  if (score !== "set") return "";
  const groups = new Map();
  for (const c of cards) groups.set(c.rank || c.name, [...(groups.get(c.rank || c.name) || []), c.value]);
  const best = [...groups.entries()].filter(([, g]) => g.length > 1).sort((a, b) => b[1].length - a[1].length || b[1][0] - a[1][0])[0];
  if (!best) return "";
  const n = best[1].length;
  return `${n === 2 ? "Paar" : n === 3 ? "Drilling" : n === 4 ? "Vierling" : `${n} gleiche`} ${best[0]}`;
}
