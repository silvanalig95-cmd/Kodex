// A world as the pages read it: the same shape for the player's view and for the full
// view behind the curtain, with the questions the windows ask of it.

import { readGame } from "./game.js";
import { parseRefs, plainText } from "./refs.js";

const list = (value) => (Array.isArray(value) ? value : []);

/** The design's six colours, by the form of a kind. A theme sets them; a world never does. */
export const FORM_CLASS = { person: "p", place: "o", group: "f", thing: "g", being: "w", lore: "e" };

export const LEVELS = ["Randvermerk", "Abschnitt", "Kapitel"];

/** Something an entry can do: active or passive, with what it costs and how often it works. */
function readAbility(x) {
  const uses = x?.uses && Number(x.uses.max) > 0 ? { max: Number(x.uses.max), left: x.uses.left == null ? null : Math.max(0, Number(x.uses.left) || 0), per: x.uses.per || "" } : null;
  const cost = x?.cost && x.cost.trait ? { trait: x.cost.trait, name: x.cost.name || x.cost.trait, amount: Number(x.cost.amount) || 0 } : null;
  return { id: x.id, name: x.name || x.id || "", text: x.text || "", mode: x.mode === "passive" ? "passive" : "active", when: x.when || "", cost, price: x.price || "", uses, rule: x.rule || null, since: x.since ?? null, source: x.source || "", who: x.who || "" };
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
        return t ? { trait: id, name: t.name, form: t.form, value, min: b?.min ?? t.min, max: b?.max ?? t.max, sealed: hidden.includes(id), core: !!t.core } : null;
      }).filter(Boolean);
  const facts = list(raw.facts).map((f) => ({ id: f.id, text: f.text || "", status: f.status === "open" ? "open" : "fixed", source: f.source || null, known: f.known !== false }));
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
    props: list(raw.props).map((p) => ({ name: p.name || "", text: p.text || "" })),
    states: list(raw.states).map((x) => ({ id: x.id, name: x.name || "", text: x.text || "", effect: x.effect || "", until: x.until || "",
      tone: ["harm", "help", "mark"].includes(x.tone) ? x.tone : "mark", grade: Math.min(3, Math.max(1, Math.round(Number(x.grade)) || 1)), since: x.since ?? null })),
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
    threads: list(world.threads).map((t) => ({ ...t, known: t.known !== false })),
    roles: list(world.roles),
    annals: list(world.annals),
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
export const iconOf = (book, e) => e.icon || kindOf(book, e)?.icon || "secret-book";
export const kindName = (book, e) => (e.unwritten ? "Erwähnt" : kindOf(book, e)?.name || "Eintrag");

/**
 * Whether the pages may say how much is written or still sealed. By default they do not, so a
 * player meets the world knowing nothing about its size; behind the curtain everything shows anyway.
 */
export const counted = (book) => book.full === true || book.preview === "alles";

/** What is known of an entry, and how much there is: for "4 von 9 bekannt". */
export const knownCount = (e) => e.facts.filter((f) => f.known).length;
export const totalCount = (e) => e.facts.filter((f) => f.known).length + e.sealedFacts;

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

const weight = (e) => e.facts.length + e.values.length + e.props.length + e.states.length + e.abilities.length + e.history.length + (e.unwritten ? 0 : 1);

/**
 * Compares the world before and after a turn: `{ entries: [ids that are new or grew], menus: { kodex: 2, ... } }`.
 * The menus count what a player would want to look at.
 */
export function newsBetween(before, after) {
  const entries = [];
  const menus = {};
  const count = (menu) => { menus[menu] = (menus[menu] || 0) + 1; };
  for (const e of after.entries) {
    const old = before.byId.get(e.id);
    if (old && weight(old) >= weight(e) && old.holder === e.holder) continue;
    entries.push(e.id);
    count("kodex");
    const form = formOf(after, e);
    if (form === "person") count("personen");
    if (form === "place") count("orte");
    if (after.figure && e.holder === after.figure.id && old?.holder !== e.holder) count("gepaeck");
  }
  const openThreads = (b) => b.threads.filter((t) => t.known).length + b.entries.reduce((n, e) => n + e.open.length, 0);
  if (openThreads(after) > openThreads(before)) count("aufgaben");
  const happened = (b) => (b.game?.chronicle.length || 0) + b.events.filter((ev) => ev.known).length;
  if (happened(after) > happened(before)) count("chronik");
  return { entries, menus };
}
