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
import { KODEX_THEMEN } from "../web/js/themen.js";
import { FORMS, FORM_ICON, PIGMENTS, PLACE_SIZES, STAGES } from "../web/js/vocab.js";
import { DAY, guessUnit, minutesOf, shareWords, spanWords } from "../web/js/zeit.js";
import { usageView } from "./usage.mjs";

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

export const str = (value, max = 2000) => (typeof value === "string" ? value.trim().slice(0, max) : "");
export const int = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
export const list = (value) => (Array.isArray(value) ? value : []);

/** Older saves and procedures count a unit of the world's time in this many segments. */
export const SEGMENTS = 6;

/**
 * How long one unit of the world's time lasts, in minutes: what the world says, else a guess from
 * the unit's name. `known` is false when neither tells; a day stands in until the narrator says.
 */
export function unitSpan(world) {
  const t = world.premise?.time || {};
  const known = Math.round(Number(t.minutes) > 0 ? Number(t.minutes) : minutesOf(t.segment) * SEGMENTS || guessUnit(t.unit));
  return { minutes: known || DAY, known: known > 0 };
}

/** A clock from before time was counted in minutes is carried over, once. */
export function settleClock(world) {
  const c = world.game?.clock;
  if (!c || typeof c.at === "number") return;
  c.at = Math.round((((Number(c.segment) || 0) + (Number(c.part) || 0)) / SEGMENTS) * unitSpan(world).minutes);
  delete c.segment;
  delete c.part;
}

/** Minutes since the first unit of this world began: the moment deadlines and what moves by itself are counted from. */
export function nowMinutes(world) {
  const g = world.game;
  if (!g?.clock) return 0;
  settleClock(world);
  return Math.max(0, (g.clock.unit - 1) * unitSpan(world).minutes + (g.clock.at || 0));
}

/** How much time has passed since this story began, in minutes. */
export function elapsed(world) {
  const g = world.game;
  if (!g?.clock) return 0;
  settleClock(world);
  return Math.max(0, (g.clock.unit - (g.started || 1)) * unitSpan(world).minutes + g.clock.at - (g.startedAt || 0));
}

/** What the world builder got wrong, in words it can act on when asked again. */
export class ShapeError extends Error {}

// ---- A new, empty world ----------------------------------------------------------------

/**
 * How much of the framework a world was written for. A world of a lower level still plays;
 * `server/upgrade.mjs` brings it up to this one.
 *   1  entries, facts, values, rules, abilities, calendar, threads
 *   2  ties between entries, where places lie and others are, profiles, wordings, the
 *      timeline, quantities, works under way, conditions of the world
 */
export const LEVEL = 2;

/** How strongly the story leads, from an open world to a storyline. Empty: the world decides. */
export const LEADS = ["offen", "eher-offen", "ausgewogen", "eher-gefuehrt", "gefuehrt"];
/** What a wish is about. The stages of the builder read the groups that concern them. */
export const WISH_GROUPS = ["welt", "geschichte", "spiel", "figur"];

/** Labelled wishes as the player set them: a label, a value, and what they are about. */
export const wishList = (raw, max) => list(raw).slice(0, max)
  .map((x) => ({ label: str(x?.label, 60), value: str(x?.value, 300), ...(WISH_GROUPS.includes(x?.group) ? { group: x.group } : {}) }))
  .filter((x) => x.label && x.value);

export function newWorld({ text = "", idea = "", ingredients = [], play = "free", lead = "", settings = [], style = "" } = {}) {
  const now = new Date();
  return {
    format: 1,
    level: LEVEL,
    id: `w-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex")}`,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    language: "de",
    status: "writing", // writing, ready or failed
    error: null,
    seed: {
      play: play === "classic" ? "classic" : "free", // classic: a familiar rule base; free: the world decides
      lead: LEADS.includes(lead) ? lead : "",
      // The commission: the player's own words, or a draft they had written from them and edited.
      text: str(text, 6000),
      // The few words a draft was written from, kept beside it.
      idea: str(idea, 2000),
      // How the player wants this world told ("trocken und lakonisch", "wie ein Schauerroman"). Optional.
      style: str(style, 300),
      // Whatever the player fixed beforehand, as labelled wishes ("Grösse": "ein einziges Haus"). All optional.
      settings: wishList(settings, 40),
      ingredients: list(ingredients).slice(0, 5).map((i) => ({ category: str(i?.category, 40), text: str(i?.text, 200) })).filter((i) => i.text),
    },
    stages: Object.fromEntries(STAGES.map((s) => [s.id, { state: "pending" }])),
    premise: null,
    truth: null,
    threads: [],
    entries: [],
    events: [],
    roles: [],
    traits: [],
    rules: [],
    ties: [],
    works: [],
    conditions: [],
  };
}

// ---- Premise ---------------------------------------------------------------------------

/**
 * The kinds every Kodex has, in plain words. A world adds a kind of its own only where its
 * story has something that fits none of these; a kind nothing was written for is not shown.
 */
export const BASE_KINDS = [
  { id: "orte", name: "Ort", plural: "Orte", form: "place", pigment: "malachit", text: "Wo man sein kann." },
  { id: "personen", name: "Person", plural: "Personen", form: "person", pigment: "lapis", text: "Mit wem man sprechen kann." },
  { id: "gruppen", name: "Gruppe", plural: "Gruppen", form: "group", pigment: "purpur", text: "Familien, Betriebe, Ämter, Bünde: wem man angehören oder begegnen kann." },
  { id: "dinge", name: "Ding", plural: "Dinge", form: "thing", pigment: "ocker", text: "Was man besitzen, benutzen oder verlieren kann." },
  { id: "wesen", name: "Wesen", plural: "Wesen", form: "being", pigment: "zinnober", text: "Was handelt, aber keine Person ist: Tiere, Erscheinungen, Maschinen." },
  { id: "wissen", name: "Wissen", plural: "Wissen", form: "lore", pigment: "indigo", text: "Bräuche, Gesetze, Gerüchte, Geschichten und Techniken, die man kennen kann." },
  { id: "ereignisse", name: "Ereignis", plural: "Ereignisse", form: "event", pigment: "mennige", text: "Was geschehen ist und woran man sich erinnert: Kriege, Gründungen, Unglücke, Feste." },
  { id: "schriften", name: "Schrift", plural: "Schriften", form: "text", pigment: "umbra", text: "Was man im Wortlaut lesen oder hören kann: Briefe, Bücher, Inschriften, Lieder, Verträge." },
  { id: "voelker", name: "Volk", plural: "Völker", form: "folk", pigment: "krapp", text: "Völker, Arten und Stände: wozu jemand von Herkunft gehört." },
  { id: "lehren", name: "Lehre", plural: "Lehren", form: "craft", pigment: "auripigment", text: "Was man lernen und ausüben kann: Magie, Technik, Kampfkunst, Wissenschaft." },
];

/** Adds the plain kinds a world written for an earlier level does not have yet. */
export function settleKinds(world) {
  const kinds = world.premise?.kinds;
  if (!kinds) return;
  for (const k of BASE_KINDS) {
    if (kinds.some((x) => x.id === k.id)) continue;
    // A kind of the world's own may already go by that name; then the world's stays.
    if (kinds.some((x) => slug(x.name) === slug(k.name) || slug(x.plural) === slug(k.plural))) continue;
    kinds.push({ ...k, icon: FORM_ICON[k.form], count: 0 });
  }
}

export function normalizePremise(raw) {
  if (!raw || typeof raw !== "object") throw new ShapeError("Die Antwort ist kein JSON-Objekt.");
  const title = str(raw.title, 80);
  if (!title) throw new ShapeError('"title" fehlt.');
  const kinds = BASE_KINDS.map((k) => ({ ...k, icon: FORM_ICON[k.form], count: 0 }));
  const freePigments = Object.keys(PIGMENTS).filter((p) => !kinds.some((k) => k.pigment === p));
  // A premise is no longer asked for kinds of its own; one that names some keeps them beside the plain ones.
  for (const k of list(raw.kinds).slice(0, 8)) {
    const name = str(k?.name, 40);
    const id = slug(k?.id || name);
    if (!name || !id || kinds.some((x) => x.id === id)) continue;
    const form = FORMS[k.form] ? k.form : "lore";
    const pigment = freePigments.includes(k.pigment) ? k.pigment : freePigments[0] || "umbra";
    if (freePigments.includes(pigment)) freePigments.splice(freePigments.indexOf(pigment), 1);
    kinds.push({ id, name, plural: str(k.plural, 40) || name, form, icon: hasIcon(k.icon) ? k.icon : FORM_ICON[form], pigment, text: str(k.text, 300), count: 0, added: true });
  }

  const stats = [];
  for (const s of list(raw.stats).slice(0, 6)) {
    const name = str(s?.name, 40);
    const id = slug(s?.id || name);
    if (!name || !id || stats.some((x) => x.id === id)) continue;
    const min = int(s.min, -1000, 1000, 0);
    const max = Math.max(min + 1, int(s.max, -1000, 100000, 10));
    stats.push({ id, name, text: str(s.text, 600), min, max, start: int(s.start, min, max, max) });
  }

  return {
    title,
    theme: KODEX_THEMEN.some((t) => t.id === raw.theme) ? raw.theme : null, // the look the world suggests; the player may choose another
    tagline: str(raw.tagline, 240),
    // What a newcomer sees before the first turn: place and mood, nobody and nothing by name.
    glimpse: str(raw.glimpse, 400),
    pitch: str(raw.pitch, 1600),
    tone: str(raw.tone, 800),
    // What the player ruled out for this story, if anything. The narrator keeps to it.
    avoid: str(raw.avoid, 400),
    naming: str(raw.naming, 800),
    scale: { space: str(raw.scale?.space, 240), time: str(raw.scale?.time, 240) },
    time: {
      unit: str(raw.time?.unit, 30) || "Tag",
      unitPlural: str(raw.time?.unitPlural, 30) || str(raw.time?.unit, 30) || "Tage",
      horizon: int(raw.time?.horizon, 3, 60, 12),
      // How long one unit lasts, in minutes; zero when the world did not say.
      minutes: Math.round(minutesOf(raw.time?.lasts) || minutesOf(raw.time?.segment) * SEGMENTS || 0),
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
  const backstory = str(raw.backstory, 7000);
  if (!backstory) throw new ShapeError('"backstory" fehlt.');
  const secrets = [];
  for (const s of list(raw.secrets).slice(0, 12)) {
    const text = str(s?.text, 600);
    if (!text) continue;
    secrets.push({ id: uniqueId(secrets, slug(s.id) || `geheimnis-${secrets.length + 1}`), text, clues: list(s.clues).map((c) => str(c, 400)).filter(Boolean).slice(0, 5) });
  }
  if (secrets.length < 3) throw new ShapeError('"secrets" braucht mindestens drei Geheimnisse mit "text" und "clues".');
  const threads = [];
  for (const t of list(raw.threads).slice(0, 8)) {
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

export function uniqueId(items, id) {
  if (!items.some((x) => x.id === id)) return id;
  for (let n = 2; ; n++) if (!items.some((x) => x.id === `${id}-${n}`)) return `${id}-${n}`;
}

// ---- How a world is played ---------------------------------------------------------------
// Values ("traits") and procedures ("rules") are the world's own, like its kinds of
// entries. The program knows four forms of value and treats a rule as written text that
// the narrator has to follow; dice and bookkeeping stay with the program.

export const TRAIT_FORMS = ["stufe", "vorrat", "leiste", "merkmal"];

/** Adds a value to the world's vocabulary. Returns it, or the one that already has that id. */
/** A skill may name the value it builds on by id or by name; one that names nothing this world has loses the pointer. */
export function settleBases(world) {
  for (const t of world.traits || []) {
    if (!t.base) continue;
    const found = world.traits.find((x) => x !== t && (x.id === t.base || slug(x.name) === t.base));
    if (found) t.base = found.id; else delete t.base;
  }
}

export function addTrait(world, raw, origin = "play") {
  const name = str(raw?.name, 60);
  const id = slug(raw?.id || name);
  if (!name || !id) return null;
  world.traits ||= [];
  const existing = world.traits.find((t) => t.id === id || slug(t.name) === slug(name));
  if (existing) return existing;
  const form = TRAIT_FORMS.includes(raw.form) ? raw.form : "stufe";
  const min = form === "merkmal" ? null : int(raw.min, -1000, 100000, 0);
  const max = form === "merkmal" ? null : Math.max(min + 1, int(raw.max, -1000, 100000, form === "stufe" ? 5 : 10));
  const start = form === "merkmal" || raw.start == null ? null : int(raw.start, min, max, min);
  // Where the value stands on a figure's sheet: a short heading, and for a skill the value it is rolled with.
  const group = str(raw.group, 40);
  const base = raw.base ? slug(raw.base) : "";
  const trait = { id, name, form, min, max, start, who: str(raw.who, 200), text: str(raw.text, 600), origin, ...(raw.core === true ? { core: true } : {}), ...(group ? { group } : {}), ...(base && base !== id ? { base } : {}), ...(hasIcon(raw.icon) ? { icon: raw.icon } : {}) };
  world.traits.push(trait);
  return trait;
}

/**
 * A value that belongs to a place, a vehicle, a thing or a group stands at that entry and not on
 * the figure's sheet: the coal of a ship, the grain of a camp. It may use itself up as time passes.
 */
function placeValue(world, trait, raw) {
  const holder = raw?.of ? findEntry(world, raw.of) : null;
  if (!trait || !holder || trait.form === "merkmal" || trait.origin !== "rules") return;
  const start = trait.start ?? trait.min;
  trait.start = null;
  holder.values = { ...(holder.values || {}), [trait.id]: start };
  holder.valuesFrom = "rules";
  if (raw.known === true) { holder.shown = [...new Set([...(holder.shown || []), trait.id])]; holder.shownFrom = "rules"; }
  const by = int(raw.flow?.by, -1000, 1000, 0);
  const every = Math.round(minutesOf(raw.flow?.every));
  if (by && every > 0) { holder.flows = [...(holder.flows || []), { trait: trait.id, by, every, last: 0, why: str(raw.flow.why, 160) }]; holder.flowsFrom = "rules"; }
}

/** Adds a rule. Returns it, or null if it cannot be used or its id is taken. */
export function addRule(world, raw, origin = "play") {
  const name = str(raw?.name, 80);
  const how = str(raw?.how, 2400);
  const id = slug(raw?.id || name);
  if (!name || !how || !id) return null;
  world.rules ||= [];
  if (world.rules.some((r) => r.id === id)) return null;
  const rule = {
    id,
    name,
    general: raw.general === true,
    known: raw.known !== false,
    status: "active", // active, suspended or retired
    when: str(raw.when, 500),
    how,
    outcomes: list(raw.outcomes).map((o) => str(o, 500)).filter(Boolean).slice(0, 8),
    uses: list(raw.uses).map((u) => slug(u)).filter(Boolean).slice(0, 12),
    look: slug(raw.look) || null, // a keyword for how the page may show it
    // How the program plays it out round by round, if it is a procedure of rounds. Kept as written and checked when it is used.
    ...(raw.match && typeof raw.match === "object" && !Array.isArray(raw.match) && JSON.stringify(raw.match).length <= 8000 ? { match: raw.match } : {}),
    origin,
    history: [],
  };
  world.rules.push(rule);
  return rule;
}

/** Takes in the way a world is played, as written by the world builder. */
/**
 * Something a figure can do and others cannot: a spell, a knack, an implant, a gift. The
 * program knows its shape only: what it is called, what it does in words, whether it is used
 * or simply works, what it costs and how often it can be used. What it is, the world says.
 */
export function shapeAbility(world, raw, taken = []) {
  const name = str(raw?.name, 60);
  if (!name) return null;
  const find = (items, ref) => (ref ? (items || []).find((x) => x.id === slug(ref) || slug(x.name) === slug(ref)) : null);
  const trait = find(world.traits, raw.cost?.trait);
  const max = raw.uses?.max != null ? int(raw.uses.max, 1, 99, 1) : null;
  return {
    id: uniqueId(taken, slug(raw.id || name)),
    name,
    text: str(raw.text, 400),
    mode: raw.mode === "passive" ? "passive" : "active", // active: it is used; passive: it works by itself
    when: str(raw.when, 120),
    cost: trait && trait.form !== "merkmal" ? { trait: trait.id, amount: int(raw.cost.amount, 1, 9999, 1) } : null,
    price: str(raw.price, 160), // a cost that is no number: time, a risk, a material
    uses: max ? { max, left: int(raw.uses.left, 0, max, max), per: str(raw.uses.per, 80) } : null,
    rule: find(world.rules, raw.rule)?.id || null,
    // What it takes to use it at all: a material, a tool, a rank, a place, another ability.
    ...(list(raw.needs).map((n) => str(n, 100)).filter(Boolean).length ? { needs: list(raw.needs).map((n) => str(n, 100)).filter(Boolean).slice(0, 6) } : {}),
    // The teaching it belongs to (an entry), and a symbol of its own, where the world gave one.
    ...(raw.craft ? { craft: slug(raw.craft) } : {}),
    ...(hasIcon(raw.icon) ? { icon: raw.icon } : {}),
  };
}

/** An ability in one line, for the narrator and the record. */
export function abilityLine(world, a) {
  const trait = a.cost && (world.traits || []).find((t) => t.id === a.cost.trait);
  return [
    `${a.name} (${a.mode === "passive" ? "passiv" : "aktiv"}${a.when ? `, ${a.when}` : ""}).`,
    a.text,
    trait ? `Kostet ${a.cost.amount} ${trait.name}.` : "",
    a.price ? `Preis: ${a.price}.` : "",
    a.uses ? `Einsätze: ${a.uses.left} von ${a.uses.max}${a.uses.per ? `, ${a.uses.per}` : ""}.` : "",
    a.rule ? `Verfahren: ${a.rule}.` : "",
    a.needs?.length ? `Braucht: ${a.needs.join("; ")}.` : "",
    a.craft ? `Lehre: ${a.craft}.` : "",
  ].filter(Boolean).join(" ");
}

/** Adds an ability to what exists in this world. Returns it, or the one that already has that name. */
export function addAbility(world, raw, origin = "play") {
  world.abilities ||= [];
  const existing = world.abilities.find((a) => a.id === slug(raw?.id || raw?.name || "") || slug(a.name) === slug(raw?.name || ""));
  if (existing) return existing;
  const shaped = shapeAbility(world, raw, world.abilities);
  if (!shaped) return null;
  const ability = { ...shaped, who: str(raw.who, 200), known: raw.known !== false, origin };
  world.abilities.push(ability);
  return ability;
}

export function normalizeRules(world, raw) {
  if (!raw || typeof raw !== "object") throw new ShapeError("Die Antwort ist kein JSON-Objekt.");
  world.traits = [];
  world.rules = [];
  // The values the premise gave the figure stay, as supplies the figure starts with.
  for (const s of world.premise.stats) addTrait(world, { ...s, form: "vorrat", who: "die Spielfigur" }, "premise");
  // Values that entries carried from an earlier attempt at this stage go with it.
  for (const e of world.entries || []) for (const key of ["values", "flows", "shown"]) if (e[`${key}From`] === "rules") { delete e[key]; delete e[`${key}From`]; }
  for (const t of list(raw.traits).slice(0, 40)) placeValue(world, addTrait(world, t, "rules"), t);
  settleBases(world);
  for (const r of list(raw.rules || raw.procedures).slice(0, 10)) addRule(world, r, "rules");
  if (!world.rules.length) throw new ShapeError('"rules" braucht mindestens ein Verfahren mit "name" und "how".');
  if (!world.rules.some((r) => r.known)) world.rules[0].known = true;
  // What can be learned or had in this world, if anything. A world without is as right.
  world.abilities = [];
  for (const a of list(raw.abilities).slice(0, 12)) addAbility(world, a, "rules");
  return { traits: world.traits.length, rules: world.rules.length, abilities: world.abilities.length };
}

// ---- Entries, events, roles ------------------------------------------------------------

const findKind = (world, value) => {
  const key = slug(value);
  return world.premise.kinds.find((k) => k.id === key) || world.premise.kinds.find((k) => slug(k.name) === key || slug(k.plural) === key) || null;
};

/** Adds a kind of entries to the world, or returns the one that already goes by that name. */
export function addKind(world, raw) {
  const kinds = world.premise.kinds;
  const name = str(raw?.name, 40) || "Sonstiges";
  const found = findKind(world, raw?.id || name) || findKind(world, name);
  if (found) return found;
  const used = new Set(kinds.map((k) => k.pigment));
  const form = FORMS[raw?.form] ? raw.form : "lore";
  const kind = {
    id: uniqueId(kinds, slug(raw?.id || name) || "sonstiges"),
    name,
    plural: str(raw?.plural, 40) || name,
    form,
    icon: hasIcon(raw?.icon) ? raw.icon : FORM_ICON[form],
    pigment: Object.keys(PIGMENTS).find((p) => !used.has(p)) || "umbra",
    text: str(raw?.text, 300),
    count: 0,
    added: true, // not planned in the premise, introduced later
  };
  kinds.push(kind);
  return kind;
}

/** The kind an entry names, by id or by its name. An unknown kind is added to the world. */
const kindFor = (world, value) => findKind(world, value) || addKind(world, { name: str(value, 40) });

/** The form (person, place, ...) of an entry, or null for one nobody has written yet. */
export const formOf = (world, entry) => world.premise.kinds.find((k) => k.id === entry.kind)?.form || null;

export function normalizeFacts(rawFacts, entryKnown) {
  const facts = [];
  for (const f of list(rawFacts).slice(0, 12)) {
    const text = str(typeof f === "string" ? f : f?.text, 700);
    if (!text) continue;
    const holds = f?.holds === true ? "gilt" : str(f?.holds, 24);
    facts.push({ id: `f${facts.length + 1}`, text, status: f?.status === "open" ? "open" : "fixed", known: entryKnown && f?.known !== false, ...(holds ? { holds } : {}) });
  }
  return facts;
}

/** An entry's profile: short named particulars, each known or still to be found out. */
export function normalizeProps(raw, entryKnown = true) {
  const props = [];
  for (const p of list(raw).slice(0, 12)) {
    const name = str(p?.name, 40), text = str(p?.text, 240);
    if (!name || !text || props.some((x) => slug(x.name) === slug(name))) continue;
    props.push({ name, text, known: entryKnown && p?.known !== false });
  }
  return props;
}

const SIZES = PLACE_SIZES.map(([id]) => id);

/**
 * What an entry carries beyond its facts, depending on what it is: a profile, where it lies
 * or is, when it happened, its wording, how many there are. Ids are kept as written and
 * settled once everything is written.
 */
export function shapeExtras(entry, raw, known = true) {
  const props = normalizeProps(raw.props, known);
  if (props.length) entry.props = props;
  if (raw.in) entry.in = slug(raw.in);
  if (raw.at) entry.at = slug(raw.at);
  if (SIZES.includes(raw.size)) entry.size = raw.size;
  if (str(raw.when, 80)) entry.when = str(raw.when, 80);
  const ago = Math.round(minutesOf(raw.ago));
  if (ago > 0) entry.ago = ago;
  if (str(raw.body, 6000)) { entry.body = str(raw.body, 6000); entry.bodyKnown = known && raw.bodyKnown !== false; }
  if (raw.count != null && Number.isFinite(Number(raw.count))) entry.count = int(raw.count, 0, 1000000, 1);
  return entry;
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
  shapeExtras(entry, raw, known);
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
  // "knows" says how much someone in this role would know of the world; the start screen takes it as its suggestion.
  const role = { id: uniqueId(world.roles, slug(raw.id || name) || `einstieg-${world.roles.length + 1}`), name, hint: str(raw.hint, 200), text: str(raw.text, 900), place: slug(raw.place) || null, knows: ["little", "some", "much"].includes(raw.knows) ? raw.knows : null };
  world.roles.push(role);
  return role;
}

// ---- Links -----------------------------------------------------------------------------

export function findEntry(world, ref, shown) {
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

/** A new world counts its calendar in days, whatever the builder called the unit. Worlds written before keep theirs. */
export function countInDays(premise) {
  premise.time = { ...premise.time, unit: "Tag", unitPlural: "Tage", minutes: DAY };
  return premise;
}

/** The cover of a world, not its blueprint: what drives it and how it is told stays with the narrator. */
export const coverOf = (premise) => premise && (({ pressure, tone, naming, stats, ...cover }) => cover)(premise);

/** The clock as the page shows it: where the story stands, in the world's words and in ordinary spans. */
function clockView(world) {
  const g = world.game;
  settleClock(world);
  const span = unitSpan(world);
  const share = Math.min(1, g.clock.at / span.minutes);
  return {
    unit: g.clock.unit,
    // A calendar that counts in weeks or moons leaves open which day it is: the label says it.
    label: `${world.premise.time.unit || "Tag"} ${g.clock.unit}${span.known && span.minutes >= 2 * DAY ? `, Tag ${Math.floor(g.clock.at / DAY) + 1}` : ""}`,
    now: g.clock.now || "",
    share,
    shareWords: shareWords(share),
    lasts: span.known ? spanWords(span.minutes) : "",
    since: spanWords(elapsed(world)),
    horizon: world.premise.time.horizon,
  };
}

/** How the player wants the world told: what they set last, else what they asked for at the start. */
export const styleOf = (world) => (typeof world.style === "string" ? world.style : world.seed?.style || "");

/** How strongly the narrator leads: as chosen during the game, else as the world was commissioned. */
export const leadOf = (world) => (typeof world.lead === "string" ? world.lead : world.seed?.lead || "");

/** Changes how strongly the narrator leads from now on. The story as it is written stays. */
export function setLead(world, lead) {
  world.lead = LEADS.includes(lead) ? lead : "";
  return world.lead;
}

/** Changes the narrator's style from now on. What is written stays as it is written. */
export function setStyle(world, text) {
  world.style = str(text, 300);
  return world.style;
}

/** How much of the world is still sealed: written and true, but not yet known. */
export function sealedCounts(world) {
  return {
    entries: world.entries.filter((e) => !e.known).length,
    facts: world.entries.filter((e) => e.known).reduce((n, e) => n + e.facts.filter((f) => !f.known).length, 0),
    events: world.events.filter((e) => !e.known).length,
    threads: world.threads.filter((t) => !t.known).length,
    secrets: world.truth?.secrets.length || 0,
    rules: (world.rules || []).filter((r) => !r.known).length,
    abilities: (world.abilities || []).filter((a) => !a.known).length,
  };
}

/** How much is written at all, known or not: numbers only, for watching a world being written. */
export function writtenCounts(world) {
  const kinds = {};
  for (const e of world.entries) if (!e.unwritten && !e.figure && e.kind) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  // The names go along, for a page that shows these numbers: the player's view itself lists only the kinds the figure has met.
  const kindList = (world.premise?.kinds || []).map((k) => ({ id: k.id, name: k.name, plural: k.plural, icon: k.icon, pigment: k.pigment }));
  return { kinds, kindList, entries: Object.values(kinds).reduce((a, n) => a + n, 0), events: world.events.length, threads: world.threads.length, rules: (world.rules || []).length, traits: (world.traits || []).length, abilities: (world.abilities || []).length };
}

const stagesView = (world) => Object.fromEntries(Object.entries(world.stages).map(([id, s]) => [id, { state: s.state, ms: s.ms ?? null }]));

/** The look back at an ending: what it came from, what announced it, what was dared, what was left lying. */
function reviewView(review, open, unit) {
  if (!review) return null;
  return {
    cause: open(review.cause || ""),
    signs: (review.signs || []).map((x) => ({ text: open(x.text), when: `${unit} ${x.unit}` })),
    risks: (review.risks || []).map((r) => ({ label: r.label, price: r.price, when: `${unit} ${r.unit}` })),
    missed: (review.missed || []).map(open),
    unsigned: review.unsigned === true,
  };
}

/** The game in progress, as the page shows it. */
function gameView(world, open) {
  const g = world.game;
  if (!g) return null;
  const { unit } = world.premise.time;
  return {
    figure: g.figure,
    knowledge: g.knowledge,
    place: g.place,
    clock: clockView(world),
    turn: g.turn,
    scene: g.scene.n,
    items: g.story.slice(-80).map((item) => (item.text ? { ...item, text: open(item.text) } : item)),
    options: g.options,
    ask: g.ask ? askView(g.ask) : null,
    chronicle: g.chronicle.map((c) => ({ scene: c.scene, unit: c.unit, text: open(c.text) })),
    visited: g.visited,
    owed: !!g.todo, // a step of the narrator is still outstanding (after an error or a restart)
    difficulty: g.difficulty,
    over: g.over ? { kind: g.over.kind, text: open(g.over.text), tally: tally(world), review: reviewView(g.over.review, open, unit) } : null,
  };
}

/** What a figure made of its time in the world: how long it lasted and how much it found out. */
export function tally(world) {
  const g = world.game;
  const written = world.entries.filter((e) => !e.unwritten && !e.figure);
  const facts = written.flatMap((e) => e.facts);
  return {
    units: g.clock.unit - (g.started || 1) + 1,
    turns: g.turn,
    scenes: g.scene.n,
    places: g.visited.length,
    entries: { known: written.filter((e) => e.known).length, of: written.length },
    facts: { known: facts.filter((f) => f.known).length, of: facts.length },
    threads: { closed: world.threads.filter((t) => t.closed).length, known: world.threads.filter((t) => t.known).length, of: world.threads.length },
  };
}

/** What the page may know of a question the table has put: never what is still hidden. */
export function askView(ask) {
  // A match holds what is hidden from the player; what may be seen of it is kept beside it.
  if (ask.kind === "match") return ask.view;
  const { hidden, warnings, action, auto, ...shown } = ask;
  return shown;
}

/** The name an entry goes by for the player: its own, or what the figure calls it so far. */
export const shownName = (entry) => entry.seenAs || entry.name;

/** The world as the player may see it: only what is known. */
/** An ability as the page shows it. */
function abilityView(world, a) {
  const trait = a.cost && (world.traits || []).find((t) => t.id === a.cost.trait);
  return { id: a.id, name: a.name, text: a.text, mode: a.mode, when: a.when, cost: trait ? { trait: trait.id, name: trait.name, amount: a.cost.amount } : null, price: a.price, uses: a.uses ? { ...a.uses } : null, rule: a.rule, craft: a.craft || null, icon: a.icon || null, needs: a.needs || [] };
}

export function playerView(world, { common = false } = {}) {
  // Before a game there is no figure, and so nobody who knows anything yet: the Kodex is
  // empty. What everyone in this world knows can be asked for on its own (common).
  const blank = !world.game && !common;
  const knownIds = new Set(blank ? [] : world.entries.filter((e) => e.known).map((e) => e.id));
  // Whom the figure knows only by a description is never named: where a text calls such an entry by its
  // true name, the description stands instead.
  const unnamed = new Map(blank ? [] : world.entries.filter((e) => e.known && e.seenAs).map((e) => [e.id, e]));
  const open = (text) => mapRefs(text, (part) => {
    if (!knownIds.has(part.ref)) return part.text;
    const e = unnamed.get(part.ref);
    return e && part.text.trim().toLowerCase() === e.name.toLowerCase() ? { ...part, text: e.seenAs } : part;
  });
  const figureId = world.game?.figure;
  const shownValues = (e) => (e.figure || (figureId && e.holder === figureId) ? Object.keys(e.values || {}) : e.shown || []);
  const usedTraits = new Set(world.entries.filter((e) => knownIds.has(e.id)).flatMap(shownValues));
  return {
    view: "player",
    id: world.id,
    status: world.status,
    error: world.error,
    createdAt: world.createdAt,
    // A world written for an earlier level of the framework can be brought up to the newest.
    level: Number(world.level) || 1,
    upgradable: upgradable(world),
    seed: world.seed,
    style: styleOf(world),
    lead: leadOf(world),
    stages: stagesView(world),
    // The cover, not the blueprint: what drives this world and how it is told stays with the narrator.
    // Only the kinds the figure has met: which kinds a world holds already says something about it.
    premise: world.premise && { ...coverOf(world.premise), kinds: world.premise.kinds.filter((k) => world.entries.some((e) => e.kind === k.id && knownIds.has(e.id))) },
    entries: world.entries
      .filter((e) => knownIds.has(e.id))
      .map((e) => ({
        id: e.id,
        kind: e.kind,
        name: shownName(e),
        // What everyone says about it shows as soon as the figure knows it by name.
        summary: !e.seenAs && (e.common !== false || e.summaryKnown) ? open(e.summary) : "",
        icon: e.icon,
        unwritten: !!e.unwritten,
        figure: !!e.figure,
        facts: e.facts.filter((f) => f.known).map((f) => ({ id: f.id, text: open(f.text), status: f.status, holds: f.holds || "", source: f.source && knownIds.has(f.source.from) ? f.source : f.source ? { ...f.source, from: null } : null })),
        sealedFacts: e.facts.filter((f) => !f.known).length,
        values: shownValues(e)
          .map((id) => {
            const t = (world.traits || []).find((x) => x.id === id);
            const b = e.bounds?.[id];
            const f = (e.flows || []).find((x) => x.trait === id);
            return t && e.values?.[id] != null ? { trait: id, name: t.name, form: t.form, value: e.values[id], min: b?.min ?? t.min, max: b?.max ?? t.max, core: t.core === true || t.origin === "premise", ...(f ? { flow: { by: f.by, every: f.every } } : {}) } : null;
          })
          .filter(Boolean),
        props: (e.props || []).filter((p) => p.known !== false).map((p) => ({ name: p.name, text: open(p.text) })),
        sealedProps: (e.props || []).filter((p) => p.known === false).length,
        // Where it lies or is, as far as the figure knows both ends.
        in: e.in && knownIds.has(e.in) ? e.in : null,
        size: e.size || null,
        at: e.at && e.atKnown && knownIds.has(e.at) ? e.at : null,
        when: e.when || "",
        ago: e.ago ?? null,
        happened: e.happened ?? null,
        // A wording shows once the figure has read or heard it; until then the page only says that there is one.
        body: e.body && e.bodyKnown ? open(e.body) : "",
        hasBody: !!e.body,
        count: e.count ?? null,
        worn: !!e.worn,
        // What it can do: all of it for the figure, of others only what the figure has learned of.
        abilities: (e.abilities || []).filter((a) => e.figure || a.known).map((a) => ({ ...abilityView(world, a), since: a.since ?? null, source: a.source || "" })),
        states: (e.states || []).map((x) => ({ id: x.id, name: x.name, text: open(x.text), effect: x.effect || "", until: x.until || "", tone: x.tone || "mark", grade: x.grade || 1, since: x.since, icon: x.icon || null })),
        open: e.open || [],
        holder: e.holder && knownIds.has(e.holder) ? e.holder : null,
        history: (e.history || []).filter((h) => h.known).map((h) => ({ unit: h.unit, text: open(h.text) })),
      })),
    traits: (world.traits || []).filter((t) => !blank && (!world.game || usedTraits.has(t.id))).map(({ id, name, form, min, max, text, who, origin, core, group, base, icon }) => ({ id, name, form, min, max, text, who: who || "", core: core === true || origin === "premise", group: group || "", base: base || "", icon: icon || null })),
    rules: (world.rules || []).filter((r) => r.known && (!blank || r.general)).map((r) => ({ id: r.id, name: r.name, general: r.general, when: r.when, uses: r.uses || [], how: r.how, outcomes: r.outcomes, status: r.status, look: r.look || null })),
    // What can be learned or had in this world, as far as the figure knows of it.
    abilities: (world.abilities || []).filter((a) => a.known && !blank).map((a) => ({ ...abilityView(world, a), uses: a.uses ? { max: a.uses.max, per: a.uses.per } : null, who: a.who || "" })),
    // How entries hang together, as far as the figure knows of it and of both ends.
    ties: (world.ties || []).filter((t) => {
      if (t.ended || blank) return false;
      const a = world.entries.find((e) => e.id === t.a), b = world.entries.find((e) => e.id === t.b);
      return !!a && !!b && t.known && knownIds.has(a.id) && knownIds.has(b.id);
    }).map((t) => ({ id: t.id, a: t.a, b: t.b, sort: t.sort, word: t.word || "", back: t.back || "", role: t.role || "", text: open(t.text || ""), level: t.level ?? null, minutes: t.minutes || 0, along: t.along !== false,
      // A debt or an offer: how much, in what, and how long a deadline still runs (negative: it is past).
      amount: t.amount ?? null, unit: t.unit || "", trait: t.trait || null, price: t.price || "", stock: t.stock ?? null, left: t.until != null ? t.until - nowMinutes(world) : null })),
    works: (world.works || []).filter((w) => w.known && !w.dropped && !blank).map((w) => ({ id: w.id, name: w.name, text: open(w.text || ""), kind: w.kind, at: w.at, of: w.of, by: w.by && knownIds.has(w.by) ? w.by : null, about: w.about && knownIds.has(w.about) ? w.about : null, done: !!w.done, moves: !!w.every, ...(w.parts?.length ? { parts: w.parts.map((p) => ({ id: p.id, name: p.name, done: !!p.done })) } : {}) })),
    conditions: blank ? [] : (world.conditions || []).map((x) => ({ id: x.id, name: x.name, text: open(x.text), effect: x.effect || "", until: x.until || "", tone: x.tone || "mark", grade: x.grade || 1, since: x.since })),
    events: world.events.filter((e) => e.known && !blank).map((e) => ({ id: e.id, when: e.when, title: e.title, text: open(e.text), status: e.status, done: e.done ? { unit: e.done.unit } : null })),
    threads: world.threads.filter((t) => t.known && !blank).map((t) => ({ id: t.id, title: t.title, question: t.question, stakes: t.stakes, closed: t.closed || null, clues: (t.clues || []).filter((c) => c.known).map((c) => ({ id: c.id, text: open(c.text), unit: c.unit })) })),
    roles: world.roles.map((r) => ({ ...r, text: open(r.text), place: knownIds.has(r.place) ? r.place : null })),
    sealed: sealedCounts(world),
    written: writtenCounts(world),
    game: gameView(world, open),
    usage: usageView(world),
    upgrades: upgradesView(world),
    // Earlier figures in this world and what became of them.
    annals: (world.annals || []).map((a) => ({ name: a.name, from: a.from, until: a.until, kind: a.kind, end: open(a.end), tally: a.tally })),
  };
}

/** The whole world, for looking behind the curtain. */
export function fullView(world) {
  // A kind nothing was written for is not part of this world.
  const premise = world.premise && { ...world.premise, kinds: world.premise.kinds.filter((k) => world.entries.some((e) => e.kind === k.id)) };
  return { ...world, premise, view: "full", style: styleOf(world), lead: leadOf(world), now: nowMinutes(world), sealed: sealedCounts(world), usage: usageView(world), upgradable: upgradable(world), upgrades: upgradesView(world) };
}

/** One line for the library. */
/** Whether the builder could add to this world what the framework has learnt since it was written. */
export const upgradable = (world) => world.status === "ready" && (Number(world.level) || 1) < LEVEL;

/** What earlier upgrades added, for the page: when, and how much of what. */
const upgradesView = (world) => (world.upgrades || []).map((u) => ({ from: u.from, to: u.to, at: u.at, added: u.added || {} }));

export function summaryOf(world) {
  return {
    id: world.id,
    status: world.status,
    error: world.error,
    createdAt: world.createdAt,
    upgradable: upgradable(world),
    title: world.premise?.title || null,
    tagline: world.premise?.tagline || null,
    glimpse: world.premise?.glimpse || null,
    scale: world.premise?.scale || null,
    pressure: world.premise?.pressure?.name || null,
    // The shelf shows of a world only what its player has seen: the kinds and entries the figure has met.
    sigils: (world.premise?.kinds || []).filter((k) => world.game && world.entries.some((e) => e.kind === k.id && e.known)).map((k) => ({ icon: k.icon, pigment: k.pigment })),
    ingredients: world.seed.ingredients.map((i) => i.text),
    known: world.game ? world.entries.filter((e) => e.known && !e.unwritten).length : 0,
    theme: world.premise?.theme || null,
    play: world.seed.play || "free",
    // Runs in this world: how many figures there were, and whether one is under way.
    runs: (world.annals || []).length + (world.game ? 1 : 0),
    playing: world.game && !world.game.over ? { figure: world.entries.find((e) => e.id === world.game.figure)?.name || "", unit: world.game.clock.unit, turns: world.game.turn } : null,
    longest: Math.max(0, ...(world.annals || []).map((a) => a.tally?.units || 0), world.game?.over ? world.game.clock.unit - (world.game.started || 1) + 1 : 0),
    sealed: Object.values(sealedCounts(world)).reduce((a, b) => a + b, 0) - (world.truth?.secrets.length || 0),
  };
}
