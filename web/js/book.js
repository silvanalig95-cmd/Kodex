// A world as the pages read it: the same shape for the player's view and for the full
// view behind the curtain, with the questions the windows ask of it.

import { readGame } from "./game.js";
import { parseRefs, plainText } from "./refs.js";
import { entrySign, signFor } from "./symbole.js";
import { FORM_ICON, TIE_SORTS } from "./vocab.js";

const list = (value) => (Array.isArray(value) ? value : []);

/** The design's six colours, by the form of a kind. A theme sets them; a world never does. */
export const FORM_CLASS = { person: "p", place: "o", group: "f", thing: "g", being: "w", lore: "e", event: "e", text: "g", folk: "f", craft: "e" };

export const LEVELS = ["Randvermerk", "Abschnitt", "Kapitel"];

/** Something an entry can do: active or passive, with what it costs and how often it works. */
function readAbility(x) {
  const uses = x?.uses && Number(x.uses.max) > 0 ? { max: Number(x.uses.max), left: x.uses.left == null ? null : Math.max(0, Number(x.uses.left) || 0), per: x.uses.per || "" } : null;
  const cost = x?.cost && x.cost.trait ? { trait: x.cost.trait, name: x.cost.name || x.cost.trait, amount: Number(x.cost.amount) || 0 } : null;
  return { id: x.id, name: x.name || x.id || "", text: x.text || "", mode: x.mode === "passive" ? "passive" : "active", when: x.when || "", cost, price: x.price || "", uses, rule: x.rule || null, since: x.since ?? null, source: x.source || "", who: x.who || "", craft: x.craft || null, icon: x.icon || null, needs: list(x.needs).map((n) => String(n)).filter(Boolean), known: x.known !== false };
}

function readEntry(raw, world) {
  const traits = list(world.traits);
  const hidden = list(raw.hidden);
  // The full view carries values as { trait id: value }; the player's view as a list.
  const values = Array.isArray(raw.values)
    ? raw.values
    : Object.entries(raw.values || {}).map(([id, value]) => {
        const t = traits.find((x) => x.id === id);
        const b = raw.bounds?.[id];
        const f = list(raw.flows).find((x) => x.trait === id);
        return t ? { trait: id, name: t.name, form: t.form, value, min: b?.min ?? t.min, max: b?.max ?? t.max, sealed: hidden.includes(id), core: !!t.core, ...(f ? { flow: { by: f.by, every: f.every } } : {}) } : null;
      }).filter(Boolean);
  const facts = list(raw.facts).map((f) => ({ id: f.id, text: f.text || "", status: f.status === "open" ? "open" : "fixed", source: f.source || null, known: f.known !== false, holds: f.holds || "" }));
  return {
    id: raw.id,
    kind: raw.kind || null,
    name: raw.name || raw.id,
    summary: raw.summary || "",
    icon: raw.icon || null,
    unwritten: !!raw.unwritten,
    figure: !!raw.figure,
    known: raw.known !== false,
    facts,
    sealedFacts: Number(raw.sealedFacts) || facts.filter((f) => !f.known).length,
    values,
    props: list(raw.props).map((p) => ({ name: p.name || "", text: p.text || "", known: p.known !== false })),
    sealedProps: Number(raw.sealedProps) || 0,
    // Where a place lies and how large it is; where anything else is, as far as that is known.
    in: raw.in || null,
    size: raw.size || null,
    at: raw.at || null,
    atKnown: raw.atKnown !== false,
    when: raw.when || "",
    ago: typeof raw.ago === "number" ? raw.ago : null,
    happened: typeof raw.happened === "number" ? raw.happened : null,
    body: raw.body || "",
    hasBody: raw.hasBody === true || !!raw.body,
    bodyKnown: raw.bodyKnown !== false,
    count: typeof raw.count === "number" ? raw.count : null,
    worn: !!raw.worn,
    states: list(raw.states).map((x) => ({ id: x.id, name: x.name || "", text: x.text || "", effect: x.effect || "", until: x.until || "",
      tone: ["harm", "help", "mark"].includes(x.tone) ? x.tone : "mark", grade: Math.min(3, Math.max(1, Math.round(Number(x.grade)) || 1)), since: x.since ?? null, icon: x.icon || null })),
    abilities: list(raw.abilities).map(readAbility),
    open: list(raw.open).map(String).filter(Boolean),
    holder: raw.holder || null,
    history: list(raw.history).map((x) => ({ unit: x.unit ?? null, text: x.text || "", known: x.known !== false })),
  };
}

export function readBook(world) {
  const premise = world.premise || null;
  const kinds = new Map(list(premise?.kinds).map((k) => [k.id, k]));
  const entries = list(world.entries).map((e) => readEntry(e, world));
  const byId = new Map(entries.map((e, i) => [e.id, Object.assign(e, { index: i })]));
  const book = {
    id: world.id,
    full: world.view === "full",
    status: world.status,
    world,
    premise,
    kinds,
    entries,
    byId,
    traits: list(world.traits),
    rules: list(world.rules).map((r) => ({ ...r, known: r.known !== false, outcomes: list(r.outcomes) })),
    events: list(world.events).map((e) => ({ ...e, known: world.view === "full" ? e.known === true : true })),
    threads: list(world.threads).map((t) => ({ ...t, known: t.known !== false, clues: list(t.clues).map((c) => ({ id: c.id, text: c.text || "", known: c.known !== false })) })),
    roles: list(world.roles),
    annals: list(world.annals),
    // How entries hang together. Behind the curtain all of it shows, marked where the figure does not know.
    ties: list(world.ties).filter((t) => !t.ended && byId.has(t.a) && byId.has(t.b)).map((t) => ({ id: t.id, a: t.a, b: t.b, sort: TIE_SORTS[t.sort] ? t.sort : "other", word: t.word || "", back: t.back || "", role: t.role || "", text: t.text || "", level: typeof t.level === "number" ? t.level : null, minutes: Number(t.minutes) || 0, along: t.along !== false, known: t.known !== false,
      // A debt or an offer: how much, in what, and how long a deadline still runs (negative: it is past).
      amount: typeof t.amount === "number" ? t.amount : null, unit: t.unit || "", trait: t.trait || null, price: t.price || "", stock: typeof t.stock === "number" ? t.stock : null,
      left: typeof t.left === "number" ? t.left : typeof t.until === "number" && typeof world.now === "number" ? t.until - world.now : null })),
    works: list(world.works).filter((w) => !w.dropped).map((w) => ({ id: w.id, name: w.name || "", text: w.text || "", kind: w.kind === "threat" ? "threat" : "work", at: Number(w.at) || 0, of: Math.max(1, Number(w.of) || 1), by: w.by || null, about: w.about || null, done: !!w.done, moves: !!(w.moves || w.every), known: w.known !== false, parts: list(w.parts).map((p) => ({ id: p.id, name: p.name || "", done: !!p.done })).filter((p) => p.name) })),
    conditions: list(world.conditions).map((x) => ({ id: x.id, name: x.name || "", text: x.text || "", effect: x.effect || "", until: x.until || "", tone: ["harm", "help", "mark"].includes(x.tone) ? x.tone : "mark", grade: Math.min(3, Math.max(1, Math.round(Number(x.grade)) || 1)), since: x.since ?? null, icon: x.icon || null })),
    abilities: list(world.abilities).map(readAbility),
    written: world.written && typeof world.written === "object" ? world.written : null,
    sealed: world.sealed || {},
    truth: world.truth || null,
    game: readGame(world),
  };
  book.figure = (book.game?.figure && byId.get(book.game.figure)) || entries.find((e) => e.figure) || null;
  return book;
}

// ---- Questions about entries -------------------------------------------------------------

export const kindOf = (book, e) => (e?.kind ? book.kinds.get(e.kind) || null : null);
export const formOf = (book, e) => kindOf(book, e)?.form || null;
export const formClass = (book, e) => FORM_CLASS[formOf(book, e)] || "u";
const signs = new Map();
const kept = (key, find) => { if (!signs.has(key)) signs.set(key, find() || null); return signs.get(key); };
/**
 * The symbol of an entry: the one its world chose, else one that fits what it is called, else that
 * of its kind. It is read from what the page shows, so a name the figure does not know gives nothing away.
 */
export function iconOf(book, e) {
  const kind = kindOf(book, e);
  if (e.icon && e.icon !== FORM_ICON[kind?.form]) return e.icon;
  return (kind && kept(`${kind.form}|${e.name}|${e.summary || ""}`, () => entrySign(kind.form, e.name, e.summary || ""))) || e.icon || kind?.icon || "secret-book";
}
/** The sign of a value, a state or an ability: its own, else one that fits its name; null where none does. */
/**
 * A value as a short text: with its upper bound where that bound says something. A grade has
 * none to show, and a bound of a thousand or more only means "open at the top" (money, debts).
 */
export const amountOf = (v) => (typeof v.value !== "number" || v.form === "stufe" || v.max == null || v.max >= 1000 ? String(v.value) : `${v.value}/${v.max}`);
export const signOf = (x) => x?.icon || (x?.name ? kept(`|${x.name}|${x.text || ""}`, () => signFor(x.name, x.text || "")) : null);
export const kindName = (book, e) => (e.unwritten ? "Erwähnt" : kindOf(book, e)?.name || "Eintrag");

/**
 * Whether the pages may say how much is written or still sealed. By default they do not, so a
 * player meets the world knowing nothing about its size; behind the curtain everything shows anyway.
 */
export const counted = (book) => book.full === true || book.preview === "alles";

/** What is known of an entry, and how much there is: for "4 von 9 bekannt". */
export const knownCount = (e) => e.facts.filter((f) => f.known).length;
export const totalCount = (e) => e.facts.filter((f) => f.known).length + e.sealedFacts;

// ---- The fabric: how entries hang together ---------------------------------------------------

/** The ties an entry has part in. */
export const tiesOf = (book, id) => book.ties.filter((t) => t.a === id || t.b === id);

/** The larger places a place lies in, from the nearest outwards. */
export function trailOf(book, e) {
  const chain = [];
  const seen = new Set([e.id]);
  for (let x = e; x?.in; ) {
    const outer = book.byId.get(x.in);
    if (!outer || seen.has(outer.id)) break;
    seen.add(outer.id);
    chain.push(outer);
    x = outer;
  }
  return chain;
}

/** The places that lie directly in a place. */
export const insideOf = (book, e) => book.entries.filter((x) => x.in === e.id);

/** Who and what is at a place, as far as the figure knows; behind the curtain, all of it. */
export const presentAt = (book, e) => book.entries.filter((x) => x.at === e.id && (book.full || x.atKnown) && x.id !== book.figure?.id);

/** Those who belong to the figure's company, with their ties. */
export const companyOf = (book) => (book.figure ? book.ties.filter((t) => t.sort === "company" && t.b === book.figure.id).map((t) => ({ tie: t, entry: book.byId.get(t.a) })).filter((x) => x.entry) : []);

/** The abilities that belong to a teaching: what the world has written and what the figure knows others can do. */
export function abilitiesOfCraft(book, e) {
  const seen = new Set();
  const out = [];
  for (const a of [...book.abilities, ...book.entries.flatMap((x) => x.abilities)]) {
    if (a.craft !== e.id || seen.has(a.id)) continue;
    seen.add(a.id);
    out.push(a);
  }
  return out;
}

/** What happened before the story began, oldest first: entries that say how long ago they were. */
export const pastOf = (book) => book.entries.filter((e) => e.ago != null && (e.known || book.full)).sort((a, b) => b.ago - a.ago);

/** The parts an entry has grown, with how much each holds. */
export function partsOf(e) {
  return [
    ["Werte", e.values.length + e.props.length],
    ["Zustand", e.states.length],
    ["Können", e.abilities.length],
    ["Bekannt", knownCount(e)],
    ["Offene Fragen", e.open.length],
    ["Verlauf", e.history.length],
  ].filter(([, n]) => n > 0);
}

/**
 * How far an entry has grown: 0 a note in the margin, 1 a section, 2 a chapter.
 * The data has no chapters of its own, so an entry counts as a chapter once it has grown
 * at least three parts and holds at least three known facts.
 */
export function levelOf(e) {
  const known = knownCount(e) + e.values.length + e.props.length;
  if (partsOf(e).length >= 3 && knownCount(e) >= 3) return 2;
  return known >= 3 ? 1 : 0;
}

/** Why an ability cannot be used right now, in a word or two; "" if it can. Its uses are spent, or its holder lacks the supply it costs. */
export function spent(e, a) {
  if (a.uses && a.uses.left != null && a.uses.left <= 0) return "verbraucht";
  if (!a.cost || !e) return "";
  const have = e.values.find((v) => v.trait === a.cost.trait);
  return have && typeof have.value === "number" && have.value < a.cost.amount ? `zu wenig ${a.cost.name}` : "";
}

export const entriesOfForm = (book, form) => book.entries.filter((e) => formOf(book, e) === form);

/** What the figure carries: things whose holder is the figure. */
export const packOf = (book) => (book.figure ? book.entries.filter((e) => e.holder === book.figure.id && e.id !== book.figure.id) : []);

/** The ids a text links to, resolved against the book. Both `[[id|x]]` and `[[ort:id|x]]` count. */
export const refId = (ref) => (ref.startsWith("ort:") ? ref.slice(4) : ref);
export const linkedEntries = (book, text) => [...new Set(parseRefs(text).filter((p) => p.ref).map((p) => refId(p.ref)))].map((id) => book.byId.get(id)).filter(Boolean);

export const searchText = (e) => `${e.name} ${plainText(e.summary)}`.toLowerCase().replace(/ß/g, "ss");

// ---- What changed between two states of a world --------------------------------------------

const weight = (e) => e.facts.length + e.values.length + e.props.length + e.states.length + e.abilities.length + e.history.length + (e.body ? 1 : 0) + (e.unwritten ? 0 : 1);

/**
 * Compares the world before and after a turn: `{ entries: [ids that are new or grew], threads: [ids], events: [ids],
 * lines: how many lines the chronicle gained }`. The registers mark these; nothing is counted on the menu.
 */
export function newsBetween(before, after) {
  const entries = [];
  const tied = (book, id) => book.ties.filter((t) => t.a === id || t.b === id).length;
  for (const e of after.entries) {
    // The player's own figure changes with nearly every step and shows it in the status line.
    if (e.id === after.game?.figure) continue;
    const old = before.byId.get(e.id);
    if (old && weight(old) >= weight(e) && old.holder === e.holder && old.at === e.at && old.in === e.in && tied(before, e.id) >= tied(after, e.id)) continue;
    entries.push(e.id);
  }
  // A thread or an event is news when the figure knows of it now and did not before.
  const fresh = (now, then) => { const had = new Set(then.filter((x) => x.known).map((x) => x.id)); return now.filter((x) => x.known && !had.has(x.id)).map((x) => x.id); };
  const lines = Math.max(0, (after.game?.chronicle.length || 0) - (before.game?.chronicle.length || 0));
  return { entries, threads: fresh(after.threads, before.threads), events: fresh(after.events, before.events), lines };
}

/** The registers of a world's desk, and which of the news each of them shows. */
export const REGISTERS = ["kodex", "personen", "orte", "gepaeck", "aufgaben", "chronik"];
export const noNews = () => ({ entries: [], threads: [], events: [], lines: 0 });
/** What a register showed marked as new is no longer new once it has been looked at. */
export function seenIn(register, news, book) {
  const drop = (keep) => { news.entries = news.entries.filter((id) => { const e = book.byId.get(id); return e && keep(e); }); };
  if (register === "kodex") news.entries = [];
  else if (register === "personen") drop((e) => formOf(book, e) !== "person");
  else if (register === "orte") drop((e) => formOf(book, e) !== "place");
  else if (register === "gepaeck") drop((e) => !book.figure || e.holder !== book.figure.id);
  else if (register === "aufgaben") news.threads = [];
  else if (register === "chronik") { news.events = []; news.lines = 0; }
  return news;
}
