// What a world is, as data, and the rules for taking in what the world builder writes.
//
// The program knows only a few shapes (entry, fact, event, thread, role) and takes
// whatever fits them. A world brings its own vocabulary: its kinds of entries, its
// values, its calendar. Anything unexpected is repaired or kept in the nearest shape,
// never thrown away because the program did not foresee it.
//
// Every statement has two sides: whether it is true (always, once written) and whether
// it is known at the start. The player's view contains the known side only.

import { randomBytes } from "node:crypto";
import { hasIcon } from "../web/js/icons.js";
import { mapRefs, parseRefs } from "../web/js/refs.js";
import { FORMS, FORM_ICON, PIGMENTS, STAGES } from "../web/js/vocab.js";

const UMLAUTS = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

/** A name as an id: lowercase letters, digits and hyphens. */
export function slug(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => UMLAUTS[c])
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

const str = (value, max = 2000) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const int = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const list = (value) => (Array.isArray(value) ? value : []);

/** What the world builder got wrong, in words it can act on when asked again. */
export class ShapeError extends Error {}

// ---- A new, empty world ----------------------------------------------------------------

export function newWorld({ text = "", ingredients = [] } = {}) {
  const now = new Date();
  return {
    format: 1,
    id: `w-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex")}`,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    language: "de",
    status: "writing", // writing, ready or failed
    error: null,
    seed: {
      text: str(text, 2000),
      ingredients: list(ingredients).slice(0, 5).map((i) => ({ category: str(i?.category, 40), text: str(i?.text, 200) })).filter((i) => i.text),
    },
    stages: Object.fromEntries(STAGES.map((s) => [s.id, { state: "pending" }])),
    premise: null,
    truth: null,
    threads: [],
    entries: [],
    events: [],
    roles: [],
  };
}

// ---- Premise ---------------------------------------------------------------------------

export function normalizePremise(raw) {
  if (!raw || typeof raw !== "object") throw new ShapeError("Die Antwort ist kein JSON-Objekt.");
  const title = str(raw.title, 80);
  if (!title) throw new ShapeError('"title" fehlt.');
  const kinds = [];
  const freePigments = Object.keys(PIGMENTS);
  for (const k of list(raw.kinds).slice(0, 8)) {
    const name = str(k?.name, 40);
    const id = slug(k?.id || name);
    if (!name || !id || kinds.some((x) => x.id === id)) continue;
    const form = FORMS[k.form] ? k.form : "lore";
    let pigment = freePigments.includes(k.pigment) ? k.pigment : freePigments[0] || "umbra";
    if (freePigments.includes(pigment)) freePigments.splice(freePigments.indexOf(pigment), 1);
    kinds.push({ id, name, plural: str(k.plural, 40) || name, form, icon: hasIcon(k.icon) ? k.icon : FORM_ICON[form], pigment, text: str(k.text, 300), count: int(k.count, 1, 14, 5) });
  }
  if (kinds.length < 3) throw new ShapeError('"kinds" braucht mindestens drei Arten mit "id", "name" und "form".');
  const total = kinds.reduce((n, k) => n + k.count, 0);
  if (total > 44) for (const k of kinds) k.count = Math.max(1, Math.round((k.count * 44) / total));

  const stats = [];
  for (const s of list(raw.stats).slice(0, 6)) {
    const name = str(s?.name, 40);
    const id = slug(s?.id || name);
    if (!name || !id || stats.some((x) => x.id === id)) continue;
    const min = int(s.min, -1000, 1000, 0);
    const max = Math.max(min + 1, int(s.max, -1000, 100000, 10));
    stats.push({ id, name, text: str(s.text, 300), min, max, start: int(s.start, min, max, max) });
  }

  return {
    title,
    tagline: str(raw.tagline, 240),
    pitch: str(raw.pitch, 1600),
    tone: str(raw.tone, 800),
    naming: str(raw.naming, 800),
    scale: { space: str(raw.scale?.space, 240), time: str(raw.scale?.time, 240) },
    time: {
      unit: str(raw.time?.unit, 30) || "Tag",
      unitPlural: str(raw.time?.unitPlural, 30) || str(raw.time?.unit, 30) || "Tage",
      horizon: int(raw.time?.horizon, 3, 60, 12),
      start: str(raw.time?.start, 240),
    },
    pressure: { name: str(raw.pressure?.name, 60), text: str(raw.pressure?.text, 500) },
    kinds,
    stats,
  };
}

// ---- Truth -----------------------------------------------------------------------------

export function normalizeTruth(raw) {
  if (!raw || typeof raw !== "object") throw new ShapeError("Die Antwort ist kein JSON-Objekt.");
  const backstory = str(raw.backstory, 4000);
  if (!backstory) throw new ShapeError('"backstory" fehlt.');
  const secrets = [];
  for (const s of list(raw.secrets).slice(0, 12)) {
    const text = str(s?.text, 600);
    if (!text) continue;
    secrets.push({ id: uniqueId(secrets, slug(s.id) || `geheimnis-${secrets.length + 1}`), text, clues: list(s.clues).map((c) => str(c, 400)).filter(Boolean).slice(0, 5) });
  }
  if (secrets.length < 3) throw new ShapeError('"secrets" braucht mindestens drei Geheimnisse mit "text" und "clues".');
  const threads = [];
  for (const t of list(raw.threads).slice(0, 6)) {
    const title = str(t?.title, 100);
    if (!title) continue;
    threads.push({
      id: uniqueId(threads, slug(t.id || title) || `faden-${threads.length + 1}`),
      title,
      question: str(t.question, 400),
      stakes: str(t.stakes, 500),
      known: t.known !== false,
      ends: list(t.ends).map((e) => str(e, 400)).filter(Boolean).slice(0, 5),
    });
  }
  if (!threads.length) throw new ShapeError('"threads" braucht mindestens einen Faden mit "title", "question", "stakes" und "ends".');
  return { truth: { backstory, secrets }, threads };
}

function uniqueId(items, id) {
  if (!items.some((x) => x.id === id)) return id;
  for (let n = 2; ; n++) if (!items.some((x) => x.id === `${id}-${n}`)) return `${id}-${n}`;
}

// ---- Entries, events, roles ------------------------------------------------------------

/** The kind an entry names, by id or by its name. An unknown kind is added to the world. */
function kindFor(world, value) {
  const kinds = world.premise.kinds;
  const key = slug(value);
  const found = kinds.find((k) => k.id === key) || kinds.find((k) => slug(k.name) === key || slug(k.plural) === key);
  if (found) return found;
  const used = new Set(kinds.map((k) => k.pigment));
  const kind = {
    id: uniqueId(kinds, key || "sonstiges"),
    name: str(value, 40) || "Sonstiges",
    plural: str(value, 40) || "Sonstiges",
    form: "lore",
    icon: FORM_ICON.lore,
    pigment: Object.keys(PIGMENTS).find((p) => !used.has(p)) || "umbra",
    text: "",
    count: 0,
    added: true, // not planned in the premise, introduced while writing
  };
  kinds.push(kind);
  return kind;
}

function normalizeFacts(rawFacts, entryKnown) {
  const facts = [];
  for (const f of list(rawFacts).slice(0, 12)) {
    const text = str(typeof f === "string" ? f : f?.text, 700);
    if (!text) continue;
    facts.push({ id: `f${facts.length + 1}`, text, status: f?.status === "open" ? "open" : "fixed", known: entryKnown && f?.known !== false });
  }
  return facts;
}

/**
 * Takes an entry as written. Returns it in the world's shape, or null if it cannot be used.
 * The id is made from the entry's name, not taken from the writer: an id is visible to
 * the player, and a writer who knows the truth may put it into the id. The id the writer
 * used stays as an alias, so that links written with it still find the entry.
 */
export function addEntry(world, raw, stage) {
  const name = str(raw?.name, 100);
  const base = slug(name);
  if (!base) return null;
  if (world.entries.some((e) => e.id === base)) return null; // written twice: the first one holds
  const known = raw.known !== false;
  const written = slug(raw.id);
  const entry = {
    id: base,
    aliases: written && written !== base ? [written] : [],
    kind: kindFor(world, raw.kind).id,
    name,
    summary: str(raw.summary, 400),
    icon: hasIcon(raw.icon) ? raw.icon : null,
    known,
    facts: normalizeFacts(raw.facts, known),
    stage,
  };
  world.entries.push(entry);
  return entry;
}

export function addEvent(world, raw) {
  const title = str(raw?.title, 120);
  if (!title) return null;
  const event = {
    id: uniqueId(world.events, slug(raw.id || title) || `ereignis-${world.events.length + 1}`),
    when: int(raw.when, 1, 999, 1),
    title,
    text: str(raw.text, 900),
    status: raw.status === "open" ? "open" : "scheduled",
    known: raw.known === true,
  };
  world.events.push(event);
  world.events.sort((a, b) => a.when - b.when);
  return event;
}

export function addRole(world, raw) {
  const name = str(raw?.name, 100);
  if (!name) return null;
  const role = { id: uniqueId(world.roles, slug(raw.id || name) || `einstieg-${world.roles.length + 1}`), name, text: str(raw.text, 900), place: slug(raw.place) || null };
  world.roles.push(role);
  return role;
}

// ---- Links -----------------------------------------------------------------------------

function findEntry(world, ref, shown) {
  const key = slug(ref);
  const by = (test) => world.entries.find(test);
  return (
    by((e) => e.id === key) ||
    by((e) => e.aliases?.includes(key)) ||
    (shown && by((e) => e.id === slug(shown))) ||
    null
  );
}

/** The ids the writer has used so far, for telling the next stage what exists. */
export const writtenId = (entry) => entry.aliases?.[0] || entry.id;

/** Every text of the world that may hold links, with whether its content is known. */
function* texts(world) {
  for (const entry of world.entries) {
    yield { owner: entry, known: entry.known, get: () => entry.summary, set: (v) => { entry.summary = v; } };
    for (const fact of entry.facts) yield { owner: entry, known: entry.known && fact.known, get: () => fact.text, set: (v) => { fact.text = v; } };
  }
  for (const event of world.events) yield { known: event.known, get: () => event.text, set: (v) => { event.text = v; } };
  for (const role of world.roles) yield { known: true, get: () => role.text, set: (v) => { role.text = v; } };
}

/** A readable name for an id, spelled as the texts that mention it spell its words. */
function nameFromId(id, mentions) {
  const words = new Map(mentions.flatMap((m) => m.split(/[^\p{L}\p{N}]+/u)).filter(Boolean).map((word) => [slug(word), word]));
  return id.split("-").map((token) => words.get(token) || token).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

/**
 * Entries that texts link to but nobody has written yet: `[{ id, name, known, mentions }]`.
 * `mentions` are the words the texts use for them; `name` is only a stand-in made from the id.
 */
export function pendingRefs(world) {
  const pending = new Map();
  for (const t of texts(world)) {
    for (const part of parseRefs(t.get())) {
      if (!part.ref || findEntry(world, part.ref, part.text)) continue;
      const id = slug(part.ref);
      if (!id) continue;
      const item = pending.get(id) || { id, known: false, mentions: [] };
      item.known ||= t.known;
      if (part.text !== part.ref && !item.mentions.includes(part.text)) item.mentions.push(part.text);
      pending.set(id, item);
    }
  }
  return [...pending.values()].map((item) => ({ ...item, name: nameFromId(item.id, item.mentions) }));
}

/**
 * Settles all links once the writing is done. A link to an entry nobody wrote becomes a
 * stub: an entry that is mentioned but still unwritten, to be written when play gets near.
 */
export function settleLinks(world) {
  for (const stub of pendingRefs(world)) {
    world.entries.push({ id: stub.id, aliases: [], kind: null, name: stub.name, summary: "", icon: null, known: stub.known, unwritten: true, facts: [], stage: "stub" });
  }
  for (const t of texts(world)) {
    t.set(
      mapRefs(t.get(), (part) => {
        const target = findEntry(world, part.ref, part.text);
        if (!target || target === t.owner) return part.text;
        return { ref: target.id, text: part.text };
      }),
    );
  }
  for (const role of world.roles) role.place = role.place ? findEntry(world, role.place)?.id || null : null;
}

// ---- Views -----------------------------------------------------------------------------

/** How much of the world is still sealed: written and true, but not yet known. */
export function sealedCounts(world) {
  return {
    entries: world.entries.filter((e) => !e.known).length,
    facts: world.entries.filter((e) => e.known).reduce((n, e) => n + e.facts.filter((f) => !f.known).length, 0),
    events: world.events.filter((e) => !e.known).length,
    threads: world.threads.filter((t) => !t.known).length,
    secrets: world.truth?.secrets.length || 0,
  };
}

const stagesView = (world) => Object.fromEntries(Object.entries(world.stages).map(([id, s]) => [id, { state: s.state, ms: s.ms ?? null }]));

/** The world as the player may see it: only what is known at the start. */
export function playerView(world) {
  const knownIds = new Set(world.entries.filter((e) => e.known).map((e) => e.id));
  const open = (text) => mapRefs(text, (part) => (knownIds.has(part.ref) ? part : part.text));
  return {
    view: "player",
    id: world.id,
    status: world.status,
    error: world.error,
    createdAt: world.createdAt,
    seed: world.seed,
    stages: stagesView(world),
    premise: world.premise,
    entries: world.entries
      .filter((e) => e.known)
      .map((e) => ({
        id: e.id,
        kind: e.kind,
        name: e.name,
        summary: open(e.summary),
        icon: e.icon,
        unwritten: !!e.unwritten,
        facts: e.facts.filter((f) => f.known).map((f) => ({ id: f.id, text: open(f.text), status: f.status })),
        sealedFacts: e.facts.filter((f) => !f.known).length,
      })),
    events: world.events.filter((e) => e.known).map((e) => ({ id: e.id, when: e.when, title: e.title, text: open(e.text), status: e.status })),
    threads: world.threads.filter((t) => t.known).map((t) => ({ id: t.id, title: t.title, question: t.question, stakes: t.stakes })),
    roles: world.roles.map((r) => ({ ...r, text: open(r.text), place: knownIds.has(r.place) ? r.place : null })),
    sealed: sealedCounts(world),
  };
}

/** The whole world, for looking behind the curtain. */
export function fullView(world) {
  return { ...world, view: "full", sealed: sealedCounts(world) };
}

/** One line for the library. */
export function summaryOf(world) {
  return {
    id: world.id,
    status: world.status,
    error: world.error,
    createdAt: world.createdAt,
    title: world.premise?.title || null,
    tagline: world.premise?.tagline || null,
    scale: world.premise?.scale || null,
    pressure: world.premise?.pressure?.name || null,
    sigils: (world.premise?.kinds || []).map((k) => ({ icon: k.icon, pigment: k.pigment })),
    kindNames: (world.premise?.kinds || []).map((k) => k.plural),
    statNames: (world.premise?.stats || []).map((s) => s.name),
    ingredients: world.seed.ingredients.map((i) => i.text),
    known: world.entries.filter((e) => e.known && !e.unwritten).length,
    sealed: Object.values(sealedCounts(world)).reduce((a, b) => a + b, 0) - (world.truth?.secrets.length || 0),
  };
}
