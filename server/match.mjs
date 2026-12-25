// A match: a procedure of several rounds that the program plays out by itself.
//
// The narrator (or a rule of the world) says once how a round goes: what is dealt before the
// player chooses, what the player can do, what the other side does in return, what follows
// from it, and when it is over. From then on every round is played at once, without a request
// to the narrator. The narrator comes back when the match ends, or earlier at a point it named.
//
// A match only ever moves numbers: its own counters and the values in the books. It never
// tells, never ends a story and never kills. Whatever a number means is the narrator's to say.

import { applyOps, boundsOf, figureOf, valueOf } from "./game.mjs";
import { finalOf, numberOrName, rollAll, takeCond, takeRolls, whole } from "./rolls.mjs";
import { findEntry, int, list, slug, str } from "./world.mjs";

/** A match that has not ended by then goes back to the narrator. */
export const MAX_ROUNDS = 12;
/** Names every match knows: the round, the number the player named, and what was chosen. */
const RESERVED = ["runde", "zahl", "wahl"];
const TRACK_SHOWS = ["leiste", "uhr", "zahl"];
const SUITS = ["Herz", "Karo", "Pik", "Kreuz"];
const RANKS = [["Ass", 14], ["König", 13], ["Dame", 12], ["Bube", 11], ["10", 10], ["9", 9], ["8", 8], ["7", 7], ["6", 6], ["5", 5], ["4", 4], ["3", 3], ["2", 2]];

const clamp = (n, min, max) => Math.min(max ?? 100000, Math.max(min ?? -100000, Math.round(n)));
const quote = (raw) => str(typeof raw === "string" ? raw : JSON.stringify(raw ?? ""), 60);

// ---- Taking a match in -------------------------------------------------------------------

/** The cards of a deck: named one by one, or a common pack of 32, 36 or 52. */
function takeDeck(raw, problems) {
  if (!raw || typeof raw !== "object") return null;
  const cards = [];
  const pack = whole(raw.standard);
  if (pack) {
    const suits = list(raw.suits).map((s) => str(s, 20)).filter(Boolean).slice(0, 6);
    const ranks = RANKS.slice(0, pack >= 52 ? 13 : pack >= 36 ? 9 : 8);
    for (const suit of suits.length >= 2 ? suits : SUITS) for (const [rank, value] of ranks) cards.push({ name: `${suit} ${rank}`, rank, value });
  }
  for (const c of list(raw.cards).slice(0, 60)) {
    const name = str(typeof c === "string" ? c : c?.name, 40);
    if (!name) continue;
    const count = int(c?.count, 1, 12, 1);
    for (let i = 0; i < count && cards.length < 120; i++) cards.push({ name, value: whole(c?.value) ?? 0 });
  }
  if (cards.length < 2) { problems.push('"deck" braucht mindestens zwei Karten: "cards":[{"name":"…","value":3,"count":4}] oder "standard":32.'); return null; }
  return { cards, pile: [], reshuffle: raw.reshuffle === "never" ? "never" : "round" };
}

/** A condition, checked against what the match knows. Returns it, or null with the reason noted. */
function condOf(raw, ctx, where) {
  const cond = takeCond(raw);
  if (!cond) { ctx.problems.push(`${where}: Die Bedingung ${quote(raw)} ist nicht lesbar. Schreibe etwa "hieb", "!hieb", "er=parade", "gebot>=grenze" oder "luft<2".`); return null; }
  const known = (name) => ctx.names.has(name) || ctx.optionIds.has(name) || name === "wahl";
  const check = (c) => {
    if (c.all) return c.all.forEach(check);
    if (!known(c.on)) ctx.problems.push(`${where}: Die Bedingung ${quote(raw)} nennt „${c.on}“, das die Partie nicht kennt.`);
    if (c.cmp && c.to != null && c.on !== "wahl" && !ctx.drawIds.has(c.on) && !known(c.to)) ctx.problems.push(`${where}: Die Bedingung ${quote(raw)} vergleicht mit „${c.to}“, das die Partie nicht kennt.`);
  };
  check(cond);
  return cond;
}

/** A change by a number or to a number, each a number or a name. */
function changeOf(f, ctx, where) {
  const to = f.to != null ? numberOrName(f.to, ctx.names) : null;
  const by = f.by != null ? numberOrName(f.by, ctx.names) : null;
  if (!to && !by) { ctx.problems.push(`${where}: "by" (oder "to") muss eine Zahl sein oder ein Name, den die Partie kennt; ${quote(f.by ?? f.to)} ist keines von beiden.`); return null; }
  return to ? { to } : { by };
}

/** What a counter or a value of the books is: `{ kind, id, of }`, or null with the reason noted. */
function subjectOf(world, f, ctx, where) {
  if (f.track != null) {
    const id = slug(f.track);
    if (ctx.tracks.some((t) => t.id === id)) return { kind: "track", id };
    ctx.problems.push(`${where}: Die Partie hat keinen Zähler „${quote(f.track)}“.`);
    return null;
  }
  const trait = world.traits.find((t) => t.id === slug(f.trait)) || world.traits.find((t) => slug(t.name) === slug(f.trait));
  if (!trait || trait.form === "merkmal") { ctx.problems.push(`${where}: Es gibt keinen Zahlenwert „${quote(f.trait)}“.`); return null; }
  const entry = f.of ? findEntry(world, f.of) : null;
  if (f.of && !entry) { ctx.problems.push(`${where}: Es gibt keinen Eintrag „${quote(f.of)}“.`); return null; }
  return { kind: "trait", id: trait.id, ...(entry && !entry.figure ? { of: entry.id } : {}) };
}

/** What follows in a round: counters and values change, a sentence is said, the match ends. */
function takeEffects(world, raw, ctx, where) {
  const out = [];
  for (const f of list(raw).slice(0, 12)) {
    if (!f || typeof f !== "object") continue;
    const head = {};
    if (f.if != null && f.if !== "") {
      head.cond = condOf(f.if, ctx, where);
      if (!head.cond) continue;
    }
    if (str(f.say, 240)) head.say = str(f.say, 240);
    if (f.track != null || f.trait != null) {
      const subject = subjectOf(world, f, ctx, where);
      const change = subject && changeOf(f, ctx, where);
      if (change) out.push({ ...head, ...subject, ...change });
    } else if (f.end != null && f.end !== "") {
      ctx.ends.add(slugOr(f.end));
      out.push({ ...head, kind: "end", id: slugOr(f.end), ...(f.pause === true ? { pause: true } : {}) });
    } else if (head.say) out.push({ ...head, kind: "say" });
    else ctx.problems.push(`${where}: Eine Folge braucht "track", "trait", "end" oder "say".`);
  }
  return out;
}

const slugOr = (raw) => slug(raw) || "ende";

/** What choosing something costs, before anything is rolled. */
function takeCosts(world, raw, ctx, where) {
  const out = [];
  for (const p of list(raw && !Array.isArray(raw) ? [raw] : raw).slice(0, 4)) {
    if (!p || typeof p !== "object") continue;
    const subject = subjectOf(world, p, ctx, where);
    if (!subject) continue;
    const amount = numberOrName(p.amount ?? p.by, ctx.names);
    if (!amount) { ctx.problems.push(`${where}: "pay" braucht "amount" als Zahl oder als Namen, den die Partie kennt.`); continue; }
    // Written as a loss ("by": -2) it still means: this much is paid.
    out.push({ ...subject, amount: amount.value != null ? { value: Math.abs(amount.value) } : { ref: amount.ref, neg: false } });
  }
  return out;
}

/**
 * Brings a match into the shape the table plays. `raw` is what the narrator asked for; a rule
 * may hold the match already, and then `raw` only says what differs this time.
 * Returns `{ match, problems, warnings }`; `match` is null if it cannot be played as written.
 */
export function takeMatch(world, raw, rule = null) {
  const problems = [];
  const warnings = [];
  const base = rule?.match && typeof rule.match === "object" ? rule.match : {};
  const pick = (key) => (list(raw?.[key]).length ? raw[key] : base[key]);

  const tracks = [];
  for (const t of list(pick("tracks")).slice(0, 6)) {
    const name = str(t?.name, 40);
    const id = slug(t?.id || name);
    if (!id || !name) { problems.push('"tracks": Jeder Zähler braucht "id" und "name".'); continue; }
    if (RESERVED.includes(id) || tracks.some((x) => x.id === id)) { problems.push(`"tracks": Die Kennung „${id}“ ist vergeben.`); continue; }
    const min = int(t.min, -1000, 100000, 0);
    const max = whole(t.max) != null ? Math.max(min + 1, int(t.max, -1000, 100000, min + 1)) : null;
    tracks.push({ id, name, value: clamp(whole(t.start) ?? min, min, max), min, max, by: t.by === "world" ? "world" : "figure", show: TRACK_SHOWS.includes(t.show) ? t.show : null, ...(t.hidden === true ? { hidden: true } : {}) });
  }

  // Fixed numbers of this match. A name that is a counter sets where the counter starts.
  const set = {};
  const given = { ...(base.set && typeof base.set === "object" ? base.set : {}), ...(raw?.set && typeof raw.set === "object" ? raw.set : {}) };
  for (const [key, v] of Object.entries(given).slice(0, 16)) {
    const id = slug(key);
    const value = whole(v && typeof v === "object" ? v.value : v);
    if (!id || value == null) { problems.push(`"set": „${quote(key)}“ braucht eine Zahl.`); continue; }
    const track = tracks.find((t) => t.id === id);
    if (track) { track.value = clamp(value, track.min, track.max); continue; }
    if (RESERVED.includes(id)) continue;
    set[id] = { value, label: str(v?.label, 60) || str(key, 60), ...(v?.hidden === true ? { hidden: true } : {}) };
  }

  const deck = takeDeck(raw?.deck ?? base.deck, problems);

  // Every name a number can be asked by. Rolls are named before they are read, so that a
  // consequence may speak of a roll of another choice.
  const rawOptions = list(pick("options")).slice(0, 6);
  const rawRolls = [...list(pick("deal")), ...list(pick("reply")), ...rawOptions.flatMap((o) => list(o?.rolls))];
  const rollIds = new Set(rawRolls.map((r) => slug(r?.id)).filter(Boolean));
  const names = new Set(["runde", "zahl", ...world.traits.filter((t) => t.form !== "merkmal").map((t) => t.id), ...Object.keys(set), ...tracks.map((t) => t.id)]);
  for (const id of rollIds) {
    if (RESERVED.includes(id) || tracks.some((t) => t.id === id) || set[id]) problems.push(`Die Kennung „${id}“ steht für einen Wurf und zugleich für etwas anderes in der Partie. Benenne eines um.`);
    names.add(id);
  }
  const drawIds = new Set(rawRolls.filter((r) => Array.isArray(r?.draw) || r?.cards != null || r?.deck === true).map((r) => slug(r?.id)).filter(Boolean));
  const optionIds = new Set(rawOptions.map((o, i) => slug(o?.id) || `o${i + 1}`));
  const ctx = { names, optionIds, drawIds, tracks, problems, ends: new Set() };
  const rollsOf = (list_, ids) => takeRolls(world, list_, warnings, {}, { names, deck: !!deck, ids, problems }).map((r) => {
    if (r.cond) r.cond = condOf(condWords(r.cond), ctx, `Wurf „${r.label}“`) && r.cond;
    for (const id of r.against || []) if (!rollIds.has(id)) problems.push(`Der Wurf „${r.label}“ misst sich an „${id}“, das kein Wurf dieser Partie ist.`);
    return r;
  });

  const deal = rollsOf(pick("deal"), new Set());
  const dealIds = new Set(deal.map((r) => r.id));
  const options = [];
  for (const [i, o] of rawOptions.entries()) {
    const label = str(o?.label, 120);
    if (!label) { problems.push('"options": Jede Möglichkeit braucht ein "label".'); continue; }
    const where = `Möglichkeit „${label}“`;
    const ask = o.ask && typeof o.ask === "object" ? o.ask : null;
    const number = ask && { label: str(ask.label, 120) || "Wie viel?", min: numberOrName(ask.min ?? 1, names) || { value: 1 }, max: numberOrName(ask.max ?? 100, names) || { value: 100 } };
    const cond = o.when != null && o.when !== "" ? condOf(o.when, ctx, where) : null;
    options.push({
      id: slug(o.id) || `o${i + 1}`,
      label,
      note: str(o.note, 200),
      final: finalOf(o.final),
      pay: takeCosts(world, o.pay, ctx, where),
      rolls: rollsOf(o.rolls, new Set(dealIds)),
      then: takeEffects(world, o.then, ctx, where),
      ...(number ? { number } : {}),
      ...(cond ? { cond } : {}),
      ...(o.once === true ? { once: true } : {}),
      ...(o.end != null && o.end !== "" ? { end: slugOr(o.end) } : {}),
    });
    if (o.end != null && o.end !== "") ctx.ends.add(slugOr(o.end));
  }
  if (!options.length) problems.push('Eine Partie braucht "options": was die Spielerin in einer Runde tun kann.');
  const reply = rollsOf(pick("reply"), new Set([...dealIds, ...options.flatMap((o) => o.rolls.map((r) => r.id))]));
  const after = takeEffects(world, pick("after"), ctx, '"after"');

  const ends = [];
  for (const e of list(pick("ends")).slice(0, 8)) {
    const cond = e?.if != null ? condOf(e.if, ctx, '"ends"') : null;
    if (!cond) { if (e?.if == null) problems.push('"ends": Jedes Ende braucht "if" und "outcome".'); continue; }
    ctx.ends.add(slugOr(e.outcome));
    ends.push({ cond, outcome: slugOr(e.outcome), ...(e.pause === true ? { pause: true } : {}) });
  }
  if (!ctx.ends.size) problems.push('Die Partie hat kein Ende: Nenne "ends" (etwa {"if":"erfolge>=3","outcome":"geschafft"}) oder gib einer Möglichkeit "end".');

  // Every ending has a name the player reads. One that was only used and never named gets its keyword.
  const outcomes = list(pick("outcomes")).slice(0, 10).map((o) => ({ id: slug(o?.id || o?.label), label: str(o?.label, 120) })).filter((o) => o.id && o.label);
  for (const id of ctx.ends) if (!outcomes.some((o) => o.id === id)) outcomes.push({ id, label: id.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) });

  if (problems.length) return { match: null, problems, warnings };
  const label = str(raw?.label, 120) || str(base.label, 120) || rule?.name || "Partie";
  const match = {
    kind: "match",
    show: "match",
    label,
    prompt: str(raw?.prompt ?? base.prompt, 240) || "Was tust du in dieser Runde?",
    stakes: str(raw?.stakes ?? base.stakes, 240),
    price: str(raw?.price ?? base.price, 240),
    final: finalOf(raw?.final ?? base.final),
    must: (raw?.must ?? base.must) === true,
    tracks,
    set,
    deck,
    deal,
    options,
    reply,
    after,
    ends,
    outcomes,
    rollIds: [...rollIds],
    round: 0,
    dealt: [],
  };
  return { match, problems, warnings };
}

/**
 * Takes away every stored match that cannot be played as written, so that the narrator is
 * never pointed at one. Returns what was dropped, for the book of what was missing.
 */
export function dropBadMatches(world) {
  const dropped = [];
  for (const rule of world.rules || []) {
    if (!rule.match || rule.matchChecked) continue;
    const { match, problems } = takeMatch(world, {}, rule);
    if (match) { rule.matchChecked = true; continue; }
    dropped.push({ kind: "match", name: rule.id, text: `${problems.join(" ")} ${JSON.stringify(rule.match).slice(0, 400)}` });
    delete rule.match;
  }
  return dropped;
}

/** A condition written out again, the way `takeCond` reads it. */
function condWords(cond) {
  if (cond.all) return cond.all.map(condWords);
  if (!cond.cmp) return `${cond.met ? "" : "!"}${cond.on}`;
  return `${cond.on}${cond.cmp}${cond.value ?? cond.to}`;
}

// ---- Playing -----------------------------------------------------------------------------

/**
 * What the names of a match stand for at this moment. `round` holds what has fallen in the
 * round so far: `{ rolls, chosen, number }`.
 */
function envOf(world, table, m, round) {
  const figure = figureOf(world);
  const traitValue = (id, of) => {
    const trait = world.traits.find((t) => t.id === id);
    const entry = of ? world.entries.find((e) => e.id === of) : figure;
    return trait && entry ? Number(valueOf(world, entry, trait)) || 0 : 0;
  };
  const number = (name, rolls = round.rolls) => {
    if (name === "runde") return m.round;
    if (name === "zahl") return round.number ?? 0;
    const roll = rolls.findLast((r) => r.id === name);
    if (roll) return roll.skipped ? 0 : roll.total ?? 0;
    const track = m.tracks.find((t) => t.id === name);
    if (track) return track.value;
    if (m.set[name]) return m.set[name].value;
    return traitValue(name, null);
  };
  const isName = (name) => RESERVED.includes(name) || m.rollIds.includes(name) || m.tracks.some((t) => t.id === name) || !!m.set[name] || world.traits.some((t) => t.id === name);
  /** A roll of this match that did not fall this round decides nothing. */
  const absent = (name, rolls) => m.rollIds.includes(name) && !rolls.some((r) => r.id === name && !r.skipped);
  const test = (cond, rolls = round.rolls) => {
    if (cond.all) return cond.all.every((c) => test(c, rolls));
    const roll = rolls.findLast((r) => r.id === cond.on);
    if (cond.cmp) {
      // Words are compared with what was drawn or chosen; everything else is a number.
      if (cond.to != null && (cond.on === "wahl" || (roll?.drawn && !isName(cond.to)))) {
        const left = cond.on === "wahl" ? [round.chosen].filter(Boolean) : roll.skipped ? [] : roll.drawn.map((x) => slug(x));
        if (!left.length) return false;
        return cond.cmp === "=" ? left.includes(cond.to) : cond.cmp === "!=" ? !left.includes(cond.to) : false;
      }
      if (absent(cond.on, rolls) || (cond.to != null && absent(cond.to, rolls))) return false;
      const a = number(cond.on, rolls);
      const b = cond.value ?? number(cond.to, rolls);
      return cond.cmp === "=" ? a === b : cond.cmp === "!=" ? a !== b : cond.cmp === ">" ? a > b : cond.cmp === "<" ? a < b : cond.cmp === ">=" ? a >= b : a <= b;
    }
    if (roll) return roll.skipped || roll.met == null ? false : roll.met === cond.met;
    if (m.rollIds.includes(cond.on)) return false;
    if (m.options.some((o) => o.id === cond.on)) return (round.chosen === cond.on) === cond.met;
    return (number(cond.on, rolls) > 0) === cond.met;
  };
  const deck = m.deck && {
    size: m.deck.cards.length,
    draw(count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        if (!m.deck.pile.length) {
          if (m.deck.reshuffle === "never") break; // what was drawn stays out: the deck is spent
          shuffle(table, m);
        }
        out.push(m.deck.cards[m.deck.pile.pop()]);
      }
      return out;
    },
  };
  return { round: m.round, done: round.rolls, number, test, trait: (a) => traitValue(a.trait, a.of), traitValue, deck, valueOf: (x) => (x.ref ? (x.neg ? -1 : 1) * number(x.ref) : x.value) };
}

/** How many cards a list of rolls takes from the match's deck. */
const cardsOf = (rolls) => rolls.reduce((n, r) => n + (r.deck ? r.count || 1 : 0), 0);

function shuffle(table, m) {
  m.deck.pile = table.draw(m.deck.cards.map((_, i) => i), m.deck.cards.length);
}

/** Why a choice is closed right now: `{ gone }` if it is not on offer at all, `{ off }` with the reason, or null. */
function closed(world, table, m, option) {
  const env = envOf(world, table, m, { rolls: m.dealt, chosen: null, number: null });
  if (option.cond && !env.test(option.cond)) return { gone: true };
  if (option.used) return { off: "schon getan" };
  if (m.deck?.reshuffle === "never" && cardsOf([...option.rolls, ...(option.end ? [] : m.reply)]) > m.deck.pile.length) return { off: "Der Stapel reicht nicht mehr" };
  for (const p of option.pay) {
    // A price the player names themselves must at least allow the smallest number.
    const need = p.amount.ref === "zahl" ? env.valueOf(option.number?.min || { value: 1 }) : env.valueOf(p.amount);
    const have = p.kind === "track" ? m.tracks.find((t) => t.id === p.id) : null;
    const room = have ? have.value - have.min : roomOf(world, p);
    if (need > room) return { off: `Dafür fehlt: ${nameOf(world, m, p)}` };
  }
  return null;
}

function roomOf(world, p) {
  const trait = world.traits.find((t) => t.id === p.id);
  const entry = p.of ? world.entries.find((e) => e.id === p.of) : figureOf(world);
  if (!trait || !entry) return 0;
  return Number(valueOf(world, entry, trait)) - boundsOf(entry, trait).min;
}

function nameOf(world, m, x) {
  if (x.kind === "track") return m.tracks.find((t) => t.id === x.id)?.name || x.id;
  const trait = world.traits.find((t) => t.id === x.id);
  const entry = x.of ? world.entries.find((e) => e.id === x.of) : null;
  return `${trait?.name || x.id}${entry ? ` (${entry.name})` : ""}`;
}

/**
 * Begins the next round: what is dealt before the player chooses is rolled and drawn now.
 * Returns false if no choice is left open, and then the match is over.
 */
export function dealRound(world, table, m) {
  m.round += 1;
  m.stuck = null;
  if (m.deck && (m.deck.reshuffle === "round" || m.round === 1)) shuffle(table, m);
  // A deck that is not shuffled again can run out: then there is no further round.
  if (m.deck && m.deck.pile.length < cardsOf(m.deal)) {
    m.stuck = "Der Stapel ist aufgebraucht";
    m.dealt = [];
    return false;
  }
  const round = { rolls: [], chosen: null, number: null };
  m.dealt = rollAll(table, m.deal, envOf(world, table, m, round));
  m.view = viewOf(world, table, m);
  return m.view.options.some((o) => !o.off);
}

/** Thrown at an answer the round cannot take. */
export class MatchError extends Error {}

/**
 * Plays one round with what the player chose. Returns the round as a line of the story and,
 * if the match is over or halts, how: `{ item, end }` with `end` as `{ outcome, pause, own }`.
 */
export function playRound(world, table, m, reply) {
  const option = m.options.find((o) => o.id === reply?.option);
  if (!option) throw new MatchError("Diese Möglichkeit gibt es nicht.");
  const shut = closed(world, table, m, option);
  if (shut) throw new MatchError(shut.off ? `Das geht gerade nicht: ${shut.off}.` : "Diese Möglichkeit gibt es gerade nicht.");
  const round = { rolls: [...m.dealt], chosen: option.id, number: null };
  const env = () => envOf(world, table, m, round);
  if (option.number) {
    const min = env().valueOf(option.number.min);
    const max = Math.max(min, env().valueOf(option.number.max));
    const n = whole(reply.number);
    if (n == null || n < min || n > max) throw new MatchError(`Eine Zahl von ${min} bis ${max}.`);
    round.number = n;
  }

  const before = new Map(m.tracks.map((t) => [t.id, t.value]));
  const moved = []; // values of the books, in the order they first changed
  const lines = [];
  let end = null;

  const change = (x, to, by) => {
    if (x.kind === "track") {
      const t = m.tracks.find((y) => y.id === x.id);
      t.value = clamp(to ?? t.value + by, t.min, t.max);
      return;
    }
    const trait = world.traits.find((t) => t.id === x.id);
    const entry = x.of ? world.entries.find((e) => e.id === x.of) : figureOf(world);
    if (!trait || !entry) return;
    const old = valueOf(world, entry, trait);
    applyOps(world, [{ op: "value", entry: entry.id, trait: trait.id, ...(to != null ? { to } : { by }), why: m.label }]);
    const now = valueOf(world, entry, trait);
    const seen = moved.find((c) => c.id === trait.id && c.of === (x.of || null));
    if (seen) seen.to = now;
    else moved.push({ id: trait.id, of: x.of || null, name: nameOf(world, m, x), from: old, to: now, min: boundsOf(entry, trait).min, form: trait.form, own: !!entry.figure });
  };
  const run = (effects) => {
    for (const f of effects) {
      if (end) return;
      if (f.cond && !env().test(f.cond)) continue;
      if (f.say) lines.push(f.say);
      if (f.kind === "end") end = { id: f.id, pause: f.pause === true };
      else if (f.kind !== "say") change(f, f.to ? env().valueOf(f.to) : null, f.by ? env().valueOf(f.by) : 0);
    }
  };

  for (const p of option.pay) change(p, null, -env().valueOf(p.amount));
  round.rolls.push(...rollAll(table, option.rolls, env()));
  run(option.then);
  if (!end && option.end) end = { id: option.end };
  if (!end) {
    round.rolls.push(...rollAll(table, m.reply, env()));
    run(m.after);
  }
  if (option.once) option.used = true;

  if (!end) {
    const due = m.ends.find((e) => !e.fired && env().test(e.cond));
    if (due) {
      end = { id: due.outcome, pause: due.pause === true };
      if (due.pause) due.fired = true;
    }
  }
  // A supply of the figure that is used up is never played past: what it means is the narrator's to say.
  if (!end) {
    const spent = moved.find((c) => c.own && c.form === "vorrat" && c.to <= c.min && c.to < c.from);
    if (spent) end = { own: { id: "aufgebraucht", label: `${spent.name} ist auf ${spent.to}` } };
  }
  if (!end && m.round >= MAX_ROUNDS) end = { own: { id: "offen", label: "Es zieht sich hin" } };

  const changes = [
    ...m.tracks.filter((t) => !t.hidden && before.get(t.id) !== t.value).map((t) => ({ name: t.name, from: before.get(t.id), to: t.value, ...(t.by === "world" ? { by: "world" } : {}) })),
    ...moved.filter((c) => c.from !== c.to).map((c) => ({ name: c.name, from: c.from, to: c.to, trait: c.id, ...(c.of ? { of: c.of } : {}) })),
  ];
  const item = {
    t: "table",
    show: "match",
    rule: m.rule || null,
    look: m.look || null,
    label: m.label,
    by: "figure",
    round: m.round,
    choice: option.label,
    option: option.id,
    ...(round.number != null ? { number: round.number } : {}),
    rolls: round.rolls.map(({ hidden, ...r }) => r),
    target: null,
    outcome: "",
    lines,
    changes,
    tracks: m.tracks.filter((t) => !t.hidden).map(({ id, name, value, min, max, by, show }) => ({ id, name, value, min, max, by, show })),
  };
  if (!end) return { item, end: null };
  const done = closeItem(m, item, end.own || m.outcomes.find((o) => o.id === end.id) || { id: end.id, label: end.id }, end.pause === true);
  return { item, end: { ...done, own: !!end.own } };
}

/** Writes onto the last round how the match ended, and what had been kept from the player. */
export function closeItem(m, item, outcome, pause = false) {
  item.outcome = outcome.label;
  item.ended = !pause;
  if (!pause) {
    const revealed = [...Object.values(m.set).filter((s) => s.hidden).map((s) => ({ label: s.label, value: s.value })), ...m.tracks.filter((t) => t.hidden).map((t) => ({ label: t.name, value: t.value }))];
    if (revealed.length) item.revealed = revealed;
  }
  return { outcome, pause };
}

// ---- What the page sees --------------------------------------------------------------------

/** A roll that will be made, as the page may show it beforehand. */
function plannedRoll(world, table, m, spec, all) {
  const env = envOf(world, table, m, { rolls: m.dealt, chosen: null, number: null });
  const secret = (ref) => m.set[ref]?.hidden || m.tracks.find((t) => t.id === ref)?.hidden;
  // Only the plain case is put into words: "only if that roll meets its goal".
  const on = spec.cond && !spec.cond.cmp && !spec.cond.all && all.find((r) => r.id === spec.cond.on);
  const target = spec.targetRef ? (secret(spec.targetRef) ? null : env.number(spec.targetRef)) : spec.target;
  return {
    id: spec.id,
    label: spec.label,
    by: spec.by,
    ...(spec.dice ? { dice: spec.dice, keep: spec.keep, add: spec.add.filter((a) => !(a.ref && secret(a.ref))).map((a) => ({ label: a.label, value: a.ref ? (a.neg ? -1 : 1) * env.number(a.ref) : a.trait ? env.trait(a) : a.value })) } : { add: [] }),
    ...(spec.draw ? { from: spec.draw.length, count: spec.count } : {}),
    ...(spec.deck ? { from: m.deck.cards.length, count: spec.count, cards: true } : {}),
    target: target == null ? null : target + (spec.rise ? spec.rise * (m.round - 1) : 0),
    mode: spec.mode || "meet",
    when: on ? { on: on.id, met: spec.cond.met } : null,
    ...(spec.rise ? { rise: spec.rise } : {}),
    ...(spec.against ? { against: spec.against.map((id) => all.find((r) => r.id === id)?.label || id) } : {}),
    ...(spec.hidden ? { hidden: true } : {}),
  };
}

/** The match as the player sees it before choosing. Nothing hidden is in it. */
function viewOf(world, table, m) {
  const env = envOf(world, table, m, { rolls: m.dealt, chosen: null, number: null });
  const options = [];
  for (const o of m.options) {
    const shut = closed(world, table, m, o);
    if (shut?.gone) continue;
    const all = [...m.deal, ...o.rolls];
    options.push({
      id: o.id,
      label: o.label,
      note: o.note,
      final: o.final,
      off: shut?.off || null,
      pay: o.pay.map((p) => ({ name: nameOf(world, m, p), amount: p.amount.ref === "zahl" ? null : env.valueOf(p.amount) })),
      rolls: o.rolls.map((r) => plannedRoll(world, table, m, r, all)),
      ...(o.number ? { number: { label: o.number.label, min: env.valueOf(o.number.min), max: Math.max(env.valueOf(o.number.min), env.valueOf(o.number.max)) } } : {}),
      ...(o.end ? { ends: m.outcomes.find((x) => x.id === o.end)?.label || o.end } : {}),
    });
  }
  return {
    id: m.id,
    kind: "match",
    show: "match",
    rule: m.rule || null,
    look: m.look || null,
    label: m.label,
    prompt: m.prompt,
    stakes: m.stakes,
    price: m.price,
    final: m.final,
    free: !m.must,
    round: m.round,
    tracks: m.tracks.filter((t) => !t.hidden).map(({ id, name, value, min, max, by, show }) => ({ id, name, value, min, max, by, show })),
    // What lies on the table before the choice. A hidden roll shows that it is there, not what it is.
    dealt: m.dealt.map((r) => (r.hidden ? { id: r.id, label: r.label, by: r.by, hidden: true, count: r.drawn?.length || r.faces?.length || 1 } : r)),
    // What is rolled after every choice that does not end the match, whatever was chosen.
    reply: m.reply.map((r) => plannedRoll(world, table, m, r, [...m.deal, ...m.options.flatMap((o) => o.rolls), ...m.reply])),
    options,
  };
}

/** What the page gets of an open match. */
export const matchView = (m) => m.view;

// ---- Words for the narrator --------------------------------------------------------------

const stateWords = (m) => m.tracks.map((t) => `${t.name} ${t.value}${t.max != null ? `/${t.max}` : ""}${t.hidden ? " (verdeckt)" : ""}`).join("; ");

/** Where a match stands, in a line. */
export function matchWords(m) {
  return `«${m.label}», Runde ${m.round}${m.tracks.length ? `. Stand: ${stateWords(m)}` : ""}`;
}

/** Sent to the narrator when a match is over or halts: how it went is in the scene, this says how it stands. */
export function matchTask(m, end, hint = "") {
  const secret = Object.values(m.set).filter((s) => s.hidden).map((s) => `${s.label} ${s.value}`);
  const state = [m.tracks.length ? `Stand am Ende: ${stateWords(m)}.` : "", secret.length ? `Verdeckt war: ${secret.join("; ")}.` : ""].filter(Boolean).join(" ");
  if (end.pause) {
    return `Die Partie «${m.label}» hält nach Runde ${m.round} an: ${end.outcome.label}.\n${state}\n${hint}Die Runden stehen oben in der Szene; was sie an Werten geändert haben, ist verbucht. Erzähle, was an dieser Stelle geschieht, und melde nur, was darüber hinaus folgt. Geht die Partie danach weiter, stelle @ask {"again":true}; sonst ist sie zu Ende.`;
  }
  const why = end.own ? `Das Programm hat sie angehalten: ${end.outcome.label}. Was das bedeutet, entscheidest du nach der Regel und der Lage.` : `Ausgang: ${end.outcome.label}.`;
  return `Die Partie «${m.label}» ist nach Runde ${m.round} zu Ende. ${why}\n${state}\n${hint}Die Runden stehen oben in der Szene; was sie an Werten geändert haben, ist verbucht: Melde das nicht noch einmal. Erzähle in einem Zug, wie es ausging (den Verlauf darfst du raffen), und melde alle übrigen Folgen: was der Ausgang in der Welt ändert, was Zähler der Gegenseite für deren Einträge bedeuten, wie viel Zeit vergangen ist.`;
}

/** A rule's stored match in one line, so the narrator can start it without writing it out. */
export function storedMatchLine(rule) {
  const m = rule.match;
  if (!m || typeof m !== "object") return "";
  const set = Object.entries(m.set && typeof m.set === "object" ? m.set : {}).map(([k, v]) => `${k} (${v && typeof v === "object" ? v.value : v})`);
  const tracks = list(m.tracks).map((t) => `${slug(t?.id || t?.name)}${t?.start != null ? ` (${t.start})` : ""}`).filter(Boolean);
  const options = list(m.options).map((o) => str(o?.label, 40)).filter(Boolean);
  return `Partie hinterlegt: @ask {"kind":"match","rule":"${rule.id}","label":"…"} spielt sie aus. Züge: ${options.join(", ")}.${set.length || tracks.length ? ` Mit "set" stellst du ein: ${[...set, ...tracks].join(", ")}.` : ""}`;
}
