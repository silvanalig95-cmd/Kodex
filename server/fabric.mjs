// The fabric of a world: how its entries hang together. Ties between two entries, where a
// place lies and where everything else is, what is under way, and what holds for the world
// as a whole. The world decides what all this means; the program only keeps it, shows it
// and lets a few things follow from it (companions travel along, threats advance with time).

import { PLACE_SIZES, STANCE_WORDS, TIE_SORTS } from "../web/js/vocab.js";
import { minutesOf, spanWords } from "../web/js/zeit.js";
import { findEntry, formOf, int, list, slug, str, uniqueId } from "./world.mjs";

// ---- Ties ------------------------------------------------------------------------------

/** Sorts in which a pair counts once, whichever way round it is told. */
const UNORDERED = new Set(["kin", "way"]);
/** Sorts of which a pair may have several, told apart by their wording: two debts are two ties. */
const WORDED = new Set(["other", "due"]);
const SIZES = PLACE_SIZES.map(([id]) => id);

const sameTie = (t, a, b, sort, word) =>
  t.sort === sort && !t.ended &&
  ((t.a === a && t.b === b) || (UNORDERED.has(sort) && t.a === b && t.b === a)) &&
  (!WORDED.has(sort) || slug(t.word) === slug(word));

/**
 * Adds a tie between two entries, or changes the one that is there: a pair has one tie of
 * each sort (of the free sort, one per wording). The ends are kept as written; `settleFabric`
 * turns them into entry ids once everything is written. Returns the tie, or null.
 */
export function addTie(world, raw, origin = "play", { now = 0 } = {}) {
  const a = slug(raw?.a ?? raw?.from), b = slug(raw?.b ?? raw?.to);
  if (!a || !b || a === b) return null;
  const sort = TIE_SORTS[raw.sort] ? raw.sort : "other";
  const word = str(raw.word, 60);
  world.ties ||= [];
  const named = raw.tie ? world.ties.find((t) => t.id === String(raw.tie).trim().toLowerCase() && !t.ended && t.sort === sort) : null;
  const old = named || world.ties.find((t) => sameTie(t, a, b, sort, word));
  const turned = old && old.a !== a;
  // Written with the world, a tie is common knowledge unless it says otherwise; in play the narrator says who knows.
  const tie = old || { id: `t${(world.tieCount = (world.tieCount || 0) + 1)}`, sort, origin, common: origin !== "play" && raw.known !== false, known: origin !== "play" && raw.known !== false };
  Object.assign(tie, { a, b });
  tie.word = word || (turned ? "" : old?.word) || "";
  tie.back = str(raw.back, 60) || (turned ? "" : old?.back) || "";
  tie.role = raw.role !== undefined ? str(raw.role, 80) : old?.role || "";
  tie.text = raw.text !== undefined ? str(raw.text, 300) : old?.text || "";
  if (sort === "stance") tie.level = int(raw.level, -3, 3, old?.level ?? 0);
  if (sort === "way") tie.minutes = Math.round(minutesOf(raw.lasts)) || old?.minutes || 0;
  if (sort === "company") tie.along = raw.along === undefined ? old?.along ?? true : raw.along !== false;
  if (sort === "due" || sort === "offer") {
    // How much, and in which of the world's values. The value's name is looked up once all is written.
    if (raw.amount !== undefined) { if (raw.amount == null) delete tie.amount; else tie.amount = int(raw.amount, 0, 10000000, 0); }
    if (raw.trait !== undefined) { const unit = str(raw.trait, 30); if (unit) Object.assign(tie, { trait: slug(unit), unit }); else { delete tie.trait; delete tie.unit; } }
  }
  if (sort === "offer") {
    if (raw.price !== undefined) tie.price = str(raw.price, 80);
    if (raw.stock !== undefined) { if (raw.stock == null) delete tie.stock; else tie.stock = int(raw.stock, 0, 9999, 0); }
  }
  if (sort === "due" && raw.within !== undefined) {
    // A deadline is kept as a moment on the world's clock, so that it comes nearer by itself.
    const span = Math.round(minutesOf(raw.within));
    if (span > 0) { tie.until = now + span; delete tie.lapsed; } else delete tie.until;
  }
  if (!old) world.ties.push(tie);
  return tie;
}

export const findTie = (world, ref) => (world.ties || []).find((t) => t.id === String(ref || "").trim().toLowerCase()) || null;

/** The ties an entry has part in, ended ones left out. */
export const tiesOf = (world, id) => (world.ties || []).filter((t) => !t.ended && (t.a === id || t.b === id));

/** How a tie reads from one of its ends: "gehört zu Zunft der Lotsen (Schreiberin)". `name` names the other end. */
export function tieWords(tie, from, name) {
  const sort = TIE_SORTS[tie.sort] || TIE_SORTS.other;
  const forth = tie.a === from;
  const verb = forth ? tie.word || sort.word : tie.back || (UNORDERED.has(tie.sort) ? tie.word || sort.back : sort.back || `(${tie.word || sort.word})`);
  const extra = [tie.role, amountWords(tie), tie.sort === "stance" ? `Stufe ${tie.level > 0 ? "+" : ""}${tie.level}` : "", tie.sort === "way" && tie.minutes ? spanWords(tie.minutes) : "", tie.sort === "company" && tie.along === false ? "gerade nicht dabei" : ""].filter(Boolean).join(", ");
  return `${verb} ${name}${extra ? ` (${extra})` : ""}`;
}

/**
 * One line about a tie for the pages of the two entries it joins. Names stand as links, so that the player's
 * view can show each as the figure knows it; a stance stands as a word.
 */
export function tieStory(world, tie) {
  const a = findEntry(world, tie.a), b = findEntry(world, tie.b);
  const ref = (e, id) => (e ? `[[${e.id}|${e.name}]]` : id);
  return `${tiePlain(tie, ref(a, tie.a), ref(b, tie.b))}${tie.text ? ` (${tie.text})` : ""}`;
}

/**
 * A tie for the player in a form that reads right whatever the two are called, with or without an
 * article: "Haltung: Gustav Pichler → Mara: abgeneigt", "Weg: Dorf – Pass: 3 Stunden".
 */
export function tiePlain(tie, aName, bName) {
  const sort = TIE_SORTS[tie.sort] || TIE_SORTS.other;
  const detail = [tie.sort === "stance" ? STANCE_WORDS[tie.level] : "", tie.word, tie.role, amountWords(tie), tie.sort === "way" && tie.minutes ? spanWords(tie.minutes) : "", tie.sort === "company" && tie.along === false ? "gerade nicht dabei" : ""].filter(Boolean).join(", ");
  return `${sort.label}: ${aName} ${UNORDERED.has(tie.sort) ? "–" : "→"} ${bName}${detail ? `: ${detail}` : ""}`;
}

/** How much a debt or an offer is about: "30 Geld", "für drei Silber, noch 2 da". Empty for other ties. */
export function amountWords(tie) {
  const sum = tie.amount != null ? `${tie.amount}${tie.unit ? ` ${tie.unit}` : ""}` : "";
  if (tie.sort === "offer") return [tie.price || (sum && `für ${sum}`), tie.price && sum ? `(${sum})` : "", tie.stock != null ? (tie.stock > 0 ? `noch ${tie.stock} da` : "ausverkauft") : ""].filter(Boolean).join(" ");
  return tie.sort === "due" ? sum : "";
}

/**
 * What a debt or a price is counted in: one of the world's values, if the writer named one
 * (then the program can compare it with what someone has), else the word as it was written.
 */
export function settleUnit(world, tie) {
  if (!tie.trait) return tie;
  const trait = (world.traits || []).find((x) => x.form !== "merkmal" && (x.id === tie.trait || slug(x.name) === tie.trait));
  if (trait) Object.assign(tie, { trait: trait.id, unit: trait.name }); else delete tie.trait;
  return tie;
}

/** How long a deadline still runs, or since when it is past, at the moment `now`. Empty without a deadline. */
export function deadlineWords(tie, now) {
  if (tie.until == null || now == null) return "";
  const left = tie.until - now;
  return left > 0 ? `Frist: noch ${spanWords(left)}` : left === 0 ? "Frist: jetzt" : `Frist abgelaufen seit ${spanWords(-left)}`;
}

/** One line about a tie for the log and for the narrator. With `now`, a deadline is said as the time left. */
export function tieLine(world, tie, now = null) {
  const a = findEntry(world, tie.a), b = findEntry(world, tie.b);
  const deadline = deadlineWords(tie, now);
  return `${a?.name || tie.a} ${tieWords(tie, tie.a, b?.name || tie.b)}${tie.text ? `: ${tie.text}` : ""}${deadline ? ` [${deadline}]` : ""}`;
}

/** Debts and promises whose deadline has just passed. Each is told once. */
export function lapsedTies(world, now) {
  const out = [];
  for (const t of world.ties || []) {
    if (t.ended || t.sort !== "due" || t.until == null || t.lapsed || t.until > now) continue;
    t.lapsed = true;
    out.push(t);
  }
  return out;
}

/** What holds at a place: its own laws, customs and bans, and those of the places it lies in, the nearest first. */
export function normsAt(world, place) {
  if (!place) return [];
  return [place, ...trail(world, place)].flatMap((e) => (e.facts || []).filter((f) => f.holds).map((fact) => ({ entry: e, fact })));
}

/** Whether the figure may see a tie: it knows of it and of both its ends. */
export function tieShown(world, tie) {
  if (tie.ended || !tie.known) return false;
  return !!findEntry(world, tie.a)?.known && !!findEntry(world, tie.b)?.known;
}

// ---- Where things are --------------------------------------------------------------------

/** The places a place lies in, from the nearest outwards. A circle ends the chain. */
export function trail(world, entry) {
  const chain = [];
  const seen = new Set([entry.id]);
  for (let e = entry; e?.in; ) {
    const outer = findEntry(world, e.in);
    if (!outer || seen.has(outer.id)) break;
    seen.add(outer.id);
    chain.push(outer);
    e = outer;
  }
  return chain;
}

/** Whether `inner` lies in `outer`, directly or by way of other places. */
export const liesIn = (world, inner, outer) => trail(world, inner).some((e) => e.id === outer.id);

/**
 * Says where an entry is. A place lies in a larger place (`in`); everything else is at a
 * place, or with someone who is (`at`). Returns what changed in words, or "" if nothing did.
 */
export function setWhere(world, entry, target, { size } = {}) {
  const isPlace = formOf(world, entry) === "place";
  if (isPlace && SIZES.includes(size)) entry.size = size;
  if (!target) {
    const had = isPlace ? entry.in : entry.at;
    if (!had) return "";
    delete entry[isPlace ? "in" : "at"];
    return isPlace ? `${entry.name} liegt in keinem anderen Ort mehr.` : `Wo ${entry.name} ist, weiss niemand mehr.`;
  }
  if (isPlace) {
    if (target.id === entry.id || liesIn(world, target, entry)) return "";
    if (entry.in === target.id) return "";
    entry.in = target.id;
    return `${entry.name} liegt in ${target.name}.`;
  }
  if (entry.at === target.id) return "";
  entry.at = target.id;
  return `${entry.name} ist jetzt hier: ${target.name}.`;
}

/** Who and what is at a place, as far as the world's books say: `[{ entry, known }]`. */
export function presentAt(world, placeId) {
  const figure = world.game?.figure;
  return world.entries.filter((e) => e.at === placeId && e.id !== figure).map((e) => ({ entry: e, known: !!(e.known && e.atKnown) }));
}

/** Those who travel with the figure right now. */
export function companions(world) {
  const figure = world.game?.figure;
  if (!figure) return [];
  return tiesOf(world, figure).filter((t) => t.sort === "company" && t.b === figure && t.along !== false).map((t) => findEntry(world, t.a)).filter(Boolean);
}

/**
 * Turns the ids the writers used into the entries' own, once all entries are written.
 * A tie or a place whose other end nobody wrote is dropped; a circle of places is cut.
 */
export function settleFabric(world) {
  world.ties = list(world.ties).filter((t) => {
    const a = findEntry(world, t.a), b = findEntry(world, t.b);
    if (!a || !b || a === b || a.unwritten || b.unwritten) return false;
    t.a = a.id;
    t.b = b.id;
    return true;
  });
  for (const e of world.entries) {
    for (const key of ["in", "at"]) {
      if (!e[key]) continue;
      const target = findEntry(world, e[key]);
      if (target && target !== e && formOf(world, target) === "place") e[key] = target.id; else delete e[key];
    }
    if (e.in && formOf(world, e) !== "place") { e.at ||= e.in; delete e.in; }
    if (e.craft) { const c = findEntry(world, e.craft); if (c) e.craft = c.id; else delete e.craft; }
  }
  for (const e of world.entries) {
    if (!e.in) continue;
    const seen = new Set([e.id]);
    for (let x = e; x?.in; x = findEntry(world, x.in)) {
      if (seen.has(x.in)) { delete x.in; break; }
      seen.add(x.in);
    }
  }
  for (const t of world.ties) settleUnit(world, t);
  for (const a of world.abilities || []) {
    if (!a.craft) continue;
    const c = findEntry(world, a.craft);
    if (c) a.craft = c.id; else delete a.craft;
  }
  return world;
}

// ---- What is under way -------------------------------------------------------------------

/** How a piece of work is shown: something the figure or others pursue, or something that closes in. */
export const WORK_KINDS = ["work", "threat"];

/** How many named parts a piece of work can have. */
export const MAX_PARTS = 12;

/**
 * Gives a piece of work named parts: what has to be done one by one, each open or done.
 * A part comes as a name or as `{ name, done }`. With parts, how far the work is follows from them.
 * Returns the parts that were added.
 */
export function addParts(work, raw) {
  work.parts ||= [];
  const added = [];
  for (const x of list(raw)) {
    if (work.parts.length >= MAX_PARTS) break;
    const name = str(typeof x === "string" ? x : x?.name, 80);
    if (!name || work.parts.some((p) => slug(p.name) === slug(name))) continue;
    const part = { id: uniqueId(work.parts, slug(name) || `teil-${work.parts.length + 1}`), name, done: x?.done === true };
    work.parts.push(part);
    added.push(part);
  }
  if (!work.parts.length) delete work.parts;
  countParts(work);
  return added;
}

export const findPart = (work, ref) => (work.parts || []).find((p) => p.id === slug(ref)) || (work.parts || []).find((p) => slug(p.name) === slug(ref)) || null;

/** With named parts the work stands where its parts stand. */
function countParts(work) {
  if (!work.parts?.length) return;
  work.of = work.parts.length;
  work.at = work.parts.filter((p) => p.done).length;
}

/** Marks one part as done or open again, or takes it away. Returns `{ work, full }`. */
export function setPart(world, work, part, { done = true, drop = false } = {}) {
  if (work.done || work.dropped) return { work, full: false };
  if (drop) work.parts = work.parts.filter((p) => p !== part);
  else part.done = done;
  countParts(work);
  const full = work.at >= work.of;
  if (full) work.done = true;
  return { work, full };
}

/** Starts something that takes steps: building, travelling, healing, a siege, a rising flood. */
export function addWork(world, raw, { now = 0 } = {}) {
  const name = str(raw?.name, 80);
  if (!name) return null;
  world.works ||= [];
  const every = Math.round(minutesOf(raw.every));
  const work = {
    id: uniqueId(world.works, slug(raw.id || name) || `vorhaben-${world.works.length + 1}`),
    name,
    text: str(raw.text, 400),
    kind: raw.kind === "threat" ? "threat" : "work",
    at: 0,
    of: int(raw.of, 2, 24, 4),
    // Whose it is and what it is about, both entries, both optional.
    by: raw.by ? slug(raw.by) : null,
    about: raw.about ? slug(raw.about) : null,
    ends: str(raw.ends, 300), // what happens when it is full
    known: raw.known !== false,
    // One that moves by itself takes a step every so often, whether or not anyone is looking.
    ...(every > 0 ? { every, last: now } : {}),
  };
  work.at = int(raw.at, 0, work.of, 0);
  if (list(raw.parts).length) addParts(work, raw.parts);
  world.works.push(work);
  return work;
}

export const findWork = (world, ref) => (world.works || []).find((w) => w.id === slug(ref)) || (world.works || []).find((w) => slug(w.name) === slug(ref)) || null;

/**
 * Moves a piece of work on (or back). Returns `{ work, full, parts }`.
 * One with named parts moves by its parts, in their order: the next open one is done, or the last done one is open again.
 */
export function stepWork(world, work, by) {
  if (work.done || work.dropped) return { work, full: false, parts: [] };
  const parts = [];
  if (work.parts?.length) {
    for (let n = Math.abs(by); n > 0; n--) {
      const part = by > 0 ? work.parts.find((p) => !p.done) : work.parts.findLast((p) => p.done);
      if (!part) break;
      part.done = by > 0;
      parts.push(part);
    }
    countParts(work);
  } else work.at = Math.max(0, Math.min(work.of, work.at + by));
  const full = work.at >= work.of;
  if (full) work.done = true;
  return { work, full, parts };
}

/** Lets what moves by itself catch up with the time. Returns those that moved: `[{ work, steps, full }]`. */
export function advanceWorks(world, now) {
  const moved = [];
  for (const work of world.works || []) {
    if (!work.every || work.done || work.dropped) continue;
    const steps = Math.floor((now - (work.last || 0)) / work.every);
    if (steps <= 0) continue;
    work.last = (work.last || 0) + steps * work.every;
    const before = work.at;
    const { full, parts } = stepWork(world, work, steps);
    if (work.at !== before) moved.push({ work, steps: work.at - before, full, parts });
  }
  return moved;
}

/** The parts of a piece of work in one line: `[x]` done, `[ ]` open. */
export const partsLine = (w) => (w.parts || []).map((p) => `[${p.done ? "x" : " "}] ${p.name}`).join("; ");

export const workLine = (world, w) => `${w.name}: ${w.at} von ${w.of}${w.done ? " (voll)" : ""}${w.every ? `, rückt von selbst vor, alle ${spanWords(w.every)}` : ""}${w.parts?.length ? `. Teile: ${partsLine(w)}` : ""}${w.text ? `. ${w.text}` : ""}${w.ends ? ` Wenn voll: ${w.ends}` : ""}`;

// ---- What holds for the world as a whole ---------------------------------------------------

/** The names by which an op may mean the world itself instead of an entry. */
export const isWorldRef = (ref) => ["welt", "world", "die-welt"].includes(slug(ref));

/** Something that carries states like an entry does, standing for the world as a whole. */
export function worldHolder(world) {
  world.conditions ||= [];
  return {
    id: "welt",
    name: "Die Welt",
    known: true,
    whole: true,
    get states() { return world.conditions; },
    set states(value) { world.conditions = value; },
  };
}
