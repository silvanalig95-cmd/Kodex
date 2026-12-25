// A game in a world: the figure, the clock, and the books.
//
// The narrator never changes the world directly. It reports what follows from a step as
// a list of small changes ("ops"); this module checks each one, applies it, and writes
// down what changed and why. What the program knows are only shapes: an entry, a fact, a
// value, a state, a rule. What they hold is the world's business, and new ones can be
// added at any time. Three things no op can do: change a fact that is fixed, undo
// something that has happened, or reach past the bounds a value has.

import { hasIcon } from "../web/js/icons.js";
import { mapRefs } from "../web/js/refs.js";
import { FORMS, TIE_SORTS } from "../web/js/vocab.js";
import { DAY, dayTime, minutesOf, spanWords } from "../web/js/zeit.js";
import { addParts, addTie, addWork, advanceWorks, companions, findPart, findTie, findWork, partsLine, setPart, isWorldRef, lapsedTies, setWhere, settleUnit, stepWork, tieLine, tiePlain, tieStory, workLine, worldHolder } from "./fabric.mjs";
import { abilityLine, addEntry, addEvent, addKind, addRule, addTrait, findEntry, formOf, int, list, normalizeFacts, SEGMENTS, settleBases, settleClock, shapeAbility, shapeExtras, shownName, slug, str, tally, uniqueId, unitSpan, wishList } from "./world.mjs";

export const KNOWLEDGE = ["little", "some", "much"];
/** How hard the world is on the figure. The player chooses at the start of a game. */
export const DIFFICULTY = ["hard", "fair", "gentle"];

// ---- Starting a game ---------------------------------------------------------------------

/**
 * Puts a figure into the world. Until now "known" meant what everyone in the world knows;
 * from here on it means what this figure knows, and the common knowledge is kept beside it.
 */
/**
 * Questions for shaping a figure, as the narrator wrote them for one world and role. Only
 * what the program can check is kept: values that exist, and changes of a modest size.
 */
export function takeSheet(world, raw) {
  const numeric = (id) => (world.traits || []).find((t) => t.id === slug(id) && t.form !== "merkmal");
  const questions = [];
  for (const q of list(raw?.questions).slice(0, 5)) {
    const id = uniqueId(questions, slug(q?.id) || `frage-${questions.length + 1}`);
    const prompt = str(q?.prompt, 240);
    if (!prompt) continue;
    if (q.kind === "choose") {
      const options = list(q.options).slice(0, 5).map((o, i) => ({
        id: slug(o?.id) || `o${i + 1}`,
        label: str(o?.label, 120),
        note: str(o?.note, 240),
        effects: list(o?.effects).map((e) => (numeric(e?.trait) && Number.isFinite(Number(e?.by)) ? { trait: slug(e.trait), by: int(e.by, -3, 3, 0) } : null)).filter((e) => e && e.by).slice(0, 4),
      })).filter((o) => o.label);
      if (options.length >= 2) questions.push({ id, kind: "choose", prompt, options });
    } else if (q.kind === "points") {
      const traits = [...new Set(list(q.traits).map((t) => numeric(t)?.id).filter(Boolean))].slice(0, 10);
      if (traits.length >= 2) questions.push({ id, kind: "points", prompt, budget: int(q.budget, 1, 10, 3), max: int(q.max, 1, 5, 2), traits: traits.map((t) => ({ id: t, name: numeric(t).name, text: numeric(t).text })) });
    } else if (q.kind === "text") {
      questions.push({ id, kind: "text", prompt, hint: str(q.hint, 160) });
    }
  }
  return { intro: str(raw?.intro, 400), questions };
}

/** Applies what the player answered. Every question may be left open. Returns the answers in words. */
function applySheet(world, figure, sheet, answers = {}) {
  const said = [];
  const add = (id, by) => {
    const t = world.traits.find((x) => x.id === id);
    const now = figure.values[id] ?? t.start ?? t.min;
    figure.values[id] = Math.min(t.max, Math.max(t.min, now + by));
    return `${t.name} ${by > 0 ? "+" : "−"}${Math.abs(by)}`;
  };
  for (const q of sheet?.questions || []) {
    const a = answers?.[q.id];
    if (a == null || a === "") continue;
    if (q.kind === "choose") {
      const option = q.options.find((o) => o.id === a);
      if (!option) continue;
      const changed = option.effects.map((e) => add(e.trait, e.by));
      said.push(`${q.prompt} → ${option.label}${option.note ? ` (${option.note})` : ""}${changed.length ? ` [eingetragen: ${changed.join(", ")}]` : ""}`);
    } else if (q.kind === "points" && typeof a === "object") {
      let left = q.budget;
      const changed = [];
      for (const t of q.traits) {
        const n = Math.min(int(a[t.id], 0, q.max, 0), left);
        if (n > 0) { left -= n; changed.push(add(t.id, n)); }
      }
      if (changed.length) said.push(`${q.prompt} → ${changed.join(", ")} [eingetragen]`);
    } else if (q.kind === "text" && str(a, 300)) {
      said.push(`${q.prompt} → „${str(a, 300)}“`);
    }
  }
  return said;
}

export function startGame(world, { role, text, name, knowledge, difficulty, answers, wishes } = {}) {
  knowledge = KNOWLEDGE.includes(knowledge) ? knowledge : "little";
  difficulty = DIFFICULTY.includes(difficulty) ? difficulty : "hard";
  // The world goes on after a figure's story has ended: what it changed stays changed,
  // the clock runs on, and what became of it is kept for those who come after.
  const before = world.game?.over ? world.game : null;
  if (before) {
    const was = world.entries.find((e) => e.id === before.figure);
    (world.annals ||= []).push({ figure: before.figure, name: was?.name || "", from: before.started, until: before.over.unit, turns: before.turn, kind: before.over.kind, end: before.over.text, cause: before.over.review?.cause || "", tally: tally(world), chronicle: before.chronicle.map((c) => c.text) });
  }
  const chosen = world.roles.find((r) => r.id === role) || null;

  for (const e of world.entries) {
    e.common ??= e.known;
    for (const f of e.facts) f.common ??= f.known;
    if (e.figure) e.figure = false; // an earlier figure stays in the world as who it was
  }
  for (const ev of world.events) ev.common ??= ev.known;
  for (const t of world.threads) t.common ??= t.known;
  for (const r of world.rules) r.common ??= r.known;

  // What the figure knows of all that at the start.
  const knows = (entry) => {
    if (!entry.common) return false;
    if (knowledge === "much") return true;
    if (knowledge === "little") return false;
    return ["place", "group", "thing", "lore"].includes(formOf(world, entry));
  };
  for (const e of world.entries) {
    e.known = knows(e);
    e.seenAs = null;
    e.summaryKnown = false;
    for (const f of e.facts) f.known = e.known && !!f.common;
  }
  // The fabric: a profile and a wording are known as far as everyone knows them; where someone is
  // only to those at home here.
  for (const e of world.entries) {
    for (const p of e.props || []) { p.common ??= p.known !== false; p.known = e.known && p.common; }
    if (e.body) { e.bodyCommon ??= !!e.bodyKnown; e.bodyKnown = e.known && e.bodyCommon; }
    if (e.at) e.atKnown = e.known && knowledge === "much";
  }
  // Who is at home here knows what everyone knows of how things hang together; a stranger finds it out.
  for (const t of world.ties || []) { t.common ??= !!t.known; t.known = knowledge !== "little" && t.common; }
  for (const w of world.works || []) {
    if (before && w.by === before.figure && !w.done) w.dropped = true; // what an earlier figure had under way ended with it
    w.common ??= w.known;
    w.known = knowledge !== "little" && !!w.common && !w.by;
  }
  for (const ev of world.events) ev.known = knowledge !== "little" && !!ev.common;
  for (const t of world.threads) t.known = knowledge !== "little" && !!t.common;
  // The rules of the game itself are known to whoever plays; the customs of the world are not.
  for (const r of world.rules) r.known = r.general || (knowledge !== "little" && !!r.common);

  const kind = world.premise.kinds.find((k) => k.form === "person") || addKind(world, { name: "Figur", plural: "Figuren", form: "person" });
  const figure = {
    id: uniqueId(world.entries, slug(name) || "spielfigur"),
    aliases: [],
    kind: kind.id,
    name: str(name, 60) || chosen?.name || "Du",
    summary: "",
    icon: null,
    known: true,
    common: false,
    figure: true,
    unnamed: !str(name, 60),
    facts: [],
    stage: "play",
    values: Object.fromEntries((world.traits || []).filter((t) => t.start != null).map((t) => [t.id, t.start])),
  };
  world.entries.push(figure);
  // Answers count only for the sheet that was written for this very role.
  const sheet = world.draft && world.draft.role === (chosen?.id || null) ? world.draft.sheet : null;
  const build = applySheet(world, figure, sheet, answers);
  world.draft = null;

  const place = chosen?.place && findEntry(world, chosen.place) ? chosen.place : null;
  world.game = {
    n: (world.game?.n || 0) + 1,
    figure: figure.id,
    role: chosen?.id || null,
    brief: str(text, 1200),
    build, // what the player decided about the figure beforehand, in words
    wishes: wishList(wishes, 16), // what else they wished for it: age, looks, a fear, a thing it carries
    knowledge,
    difficulty,
    place,
    started: before ? before.clock.unit : 1,
    startedAt: before ? before.clock.at || 0 : 0,
    clock: before ? { unit: before.clock.unit, at: before.clock.at || 0 } : { unit: 1, at: 0 },
    turn: 0,
    lull: { turn: 0 }, // the turn in which the world last moved by itself or by a longer stretch
    seq: 0,
    scene: { n: 1, unit: before ? before.clock.unit : 1, from: 0 },
    base: null, // the world as it was last written out for the narrator, and where the log stood then
    story: [], // everything shown to the player, in order
    options: [],
    ask: null,
    chronicle: [],
    visited: place ? [place] : [],
    log: [], // every change, with its cause
    over: null,
    signs: [], // what the figure could have read a mortal danger from; never shown while the game runs
    risks: [], // what it dared although the table said its life or everything was at stake
    usage: { steps: 0, ms: 0, listPriceUsd: 0 },
  };
  if (place) findEntry(world, place).known = true;
  return world.game;
}

export const figureOf = (world) => world.entries.find((e) => e.id === world.game.figure);

/** Adds something to the story the player reads. */
export function tell(world, item) {
  const g = world.game;
  const full = { n: ++g.seq, scene: g.scene.n, ...item };
  g.story.push(full);
  return full;
}

// ---- Knowing -----------------------------------------------------------------------------

const tokens = (text) => slug(text).split("-").filter(Boolean);

/** Whether words used for an entry give away its name ("der Lotsenturms" names "Lotsenturm"). */
function namesIt(entry, words) {
  const name = tokens(entry.name);
  const said = tokens(words);
  if (slug(words).includes(slug(entry.name))) return true;
  return name.some((t) => t.length >= 4 && said.some((w) => w.startsWith(t) || (w.length >= 5 && t.includes(w))));
}

const PRONOUN = /^(er|sie|es|ihn|ihm|ihr|ihnen|ihrer|sein|seine|seinem|seinen|seiner|der|die|das|den|dem|dieser|diese|dieses|diesen|diesem|jener|jene|man|jemand|jemanden|jemandem|einer|eine|einen|einem)$/i;

/** The figure comes to know of an entry. Returns a note for the player if that is news. */
function know(world, entry, { as, named } = {}) {
  const notes = [];
  // Whoever is met where the figure stands is known to be there.
  if (entry.at && entry.at === world.game.place) entry.atKnown = true;
  if (!entry.known) {
    entry.known = true;
    entry.metAt = world.game.clock.unit;
    const mayBeNameless = ["person", "being"].includes(formOf(world, entry)) && !entry.figure;
    if (as && !named && mayBeNameless && !namesIt(entry, as)) {
      // A pronoun is no description: then the kind of entry has to do until there is a name.
      const kind = world.premise.kinds.find((k) => k.id === entry.kind);
      entry.seenAs = PRONOUN.test(as.trim()) ? `${kind?.name || "Jemand"} (noch ohne Namen)` : str(as, 60).replace(/^\p{Ll}/u, (c) => c.toUpperCase());
    }
    const form = formOf(world, entry);
    notes.push({ kind: form === "place" ? "place" : form === "thing" ? "thing" : "entry", entry: entry.id, text: `Neu im Kodex: ${shownName(entry)}` });
    record(world, `Die Spielfigur kennt jetzt ${entry.name}${entry.seenAs ? ` (als „${entry.seenAs}“, den Namen noch nicht)` : ""}.`);
  } else if (entry.seenAs && (named || (as && namesIt(entry, as)))) {
    notes.push({ kind: "entry", entry: entry.id, text: `${entry.seenAs} heisst ${entry.name}` });
    record(world, `Die Spielfigur kennt jetzt den Namen von ${entry.name}.`);
    entry.seenAs = null;
  }
  return notes;
}

/**
 * Takes a text from the narrator: links to entries that exist stay links (and the figure
 * now knows of them), anything else becomes plain words.
 */
export function takeText(world, text, notes = []) {
  return mapRefs(str(text, 6000), (part) => {
    const target = findEntry(world, part.ref, part.text);
    if (!target) return part.text;
    notes.push(...know(world, target, { as: part.text }));
    return { ref: target.id, text: part.text };
  });
}

/** Links in a text that is stored but perhaps not shown yet: settled, without revealing anything. */
const linkText = (world, text, max = 900) =>
  mapRefs(str(text, max), (part) => {
    const target = findEntry(world, part.ref, part.text);
    return target ? { ref: target.id, text: part.text } : part.text;
  });

// ---- The clock and the calendar ----------------------------------------------------------

/** Events whose time has come and that have not happened yet. */
export const dueEvents = (world) => world.events.filter((e) => !e.done && e.when <= world.game.clock.unit);

function finishEvent(world, event, { text, known, auto } = {}) {
  const g = world.game;
  event.done = { unit: g.clock.unit, turn: g.turn, auto: !!auto };
  moved(world);
  if (text) event.outcome = linkText(world, text);
  if (known) event.known = true;
  record(world, `Kalender: „${event.title}“ ist geschehen${auto ? " (ohne die Spielfigur)" : ""}.${event.outcome ? " " + event.outcome : ""}`, { known: event.known });
}

/** One step may let at most this many units of the world's time pass. */
const MAX_UNITS = 12;
/** A step that takes at least this share of a unit counts as the world having moved. */
const MOVED = 1 / 48;

/**
 * How much time a step took, in minutes: what the narrator names in ordinary spans
 * (`minutes`, `hours`, `days`, `weeks`, `months`, `years`). Without one, none passes.
 */
export function spanOf(world, op) {
  const unit = unitSpan(world).minutes;
  const { op: _, now, unitLasts, segments, ...rest } = op || {};
  let m = minutesOf(rest);
  // Older steps counted in sixths of a unit.
  const sixths = Number(segments);
  if (Number.isFinite(sixths) && sixths > 0) m += (sixths / SEGMENTS) * unit;
  return Math.min(MAX_UNITS * unit, Math.max(0, Math.round(m)));
}

/** The world did something by itself, or a longer stretch passed: the figure is no longer lingering. */
function moved(world) {
  world.game.lull = { turn: world.game.turn };
}

/**
 * Where inside its first unit a story begins: a day does not start when the story does. The
 * narrator says it with the first step ("into"); for a unit of one day the hour is otherwise
 * read from the words for the moment. Only the first story of a world, before any time passed.
 */
function anchor(world, op) {
  const g = world.game;
  settleClock(world);
  if (g.anchored || g.turn > 0 || (world.annals || []).length || g.clock.unit !== 1 || g.clock.at !== 0) return;
  const { minutes: unit, known } = unitSpan(world);
  let at = Math.round(minutesOf(op.into));
  if (!(at > 0) && known && unit === DAY) at = Math.max(0, dayTime(`${op.now || ""} ${op.now ? "" : world.premise.time.start || ""}`));
  if (!(at > 0) || at >= unit) return;
  g.anchored = true;
  g.clock.at = at;
  g.startedAt = at;
  // Setting the hour is no time that passed: what moves by itself counts from here.
  for (const w of world.works || []) if (w.every) w.last = (w.last || 0) + at;
  for (const t of world.ties || []) if (t.until != null) t.until += at;
  for (const e of world.entries) for (const f of e.flows || []) f.last = (f.last || 0) + at;
}

function passTime(world, minutes, notes, now) {
  const g = world.game;
  settleClock(world);
  const unit = unitSpan(world).minutes;
  // The moment in the world's words comes with the time; words from before a long stretch no longer fit.
  const label = str(now, 40);
  if (label) g.clock.now = label;
  else if (minutes >= unit / 24) delete g.clock.now;
  if (minutes <= 0) return;
  if (minutes >= unit * MOVED) moved(world);
  g.clock.at += minutes;
  const first = g.clock.unit;
  while (g.clock.at >= unit) {
    g.clock.at -= unit;
    // What was due and has not happened happens now: the world does not wait.
    for (const event of dueEvents(world)) finishEvent(world, event, { auto: true });
    g.clock.unit += 1;
    g.rolled = true; // the turn loop looks at this to bring the calendar in
  }
  if (g.clock.unit !== first) notes.push({ kind: "time", entry: null, text: `${world.premise.time.unit} ${g.clock.unit} beginnt.` });
  for (const m of advanceWorks(world, worldMinutes(world))) {
    const w = m.work;
    record(world, m.full
      ? `${w.kind === "threat" ? "Die Bedrohung" : "Das Vorhaben"} „${w.name}“ ist voll (${w.of} von ${w.of}), von selbst mit der Zeit.${w.ends ? ` ${w.ends}` : ""} Erzähle, was daraus wird.`
      : `„${w.name}“ ist von selbst vorgerückt: ${w.at} von ${w.of}${m.parts?.length ? ` (${m.parts.map((p) => p.name).join(", ")})` : ""}.`);
    if (w.known) notes.push(workNote(w, m.full, m.parts?.at(-1)));
  }
  advanceFlows(world, worldMinutes(world), notes);
  for (const t of lapsedTies(world, worldMinutes(world))) {
    const a = findEntry(world, t.a), b = findEntry(world, t.b);
    record(world, `Eine Frist ist abgelaufen: ${tieLine(world, t)}. Erzähle, was daraus wird, sobald es in der Geschichte zählt.`);
    if (t.known && a?.known && b?.known) notes.push({ kind: "tie", entry: (a.figure ? b : a).id, tie: t.id, text: `Frist abgelaufen: ${tiePlain(t, shownName(a), shownName(b))}` });
  }
}

/**
 * Lets what is used up or grows by itself catch up with the time: air in a tank, oil in a
 * lamp, hunger. A value that reaches its bound stays there, and the narrator is told.
 */
function advanceFlows(world, now, notes) {
  const figure = world.game.figure;
  for (const entry of world.entries) {
    for (const f of entry.flows || []) {
      const steps = Math.floor((now - (f.last || 0)) / f.every);
      if (steps <= 0) continue;
      f.last = (f.last || 0) + steps * f.every;
      const trait = world.traits.find((t) => t.id === f.trait);
      if (!trait || trait.form === "merkmal") continue;
      const old = valueOf(world, entry, trait);
      const { min, max } = boundsOf(entry, trait);
      const next = Math.min(max, Math.max(min, old + steps * f.by));
      if (next === old) continue;
      (entry.values ||= {})[trait.id] = next;
      const visible = !!entry.figure || entry.holder === figure || (entry.shown || []).includes(trait.id);
      const limit = next === min ? " [Untergrenze erreicht: Erzähle, was daraus wird.]" : next === max ? " [Obergrenze erreicht: Erzähle, was daraus wird.]" : "";
      record(world, `${entry.name}: ${trait.name} ${old} → ${next}, von selbst mit der Zeit${limit}`, { entry, known: visible });
      if (visible && entry.known) notes.push({ kind: "value", entry: entry.id, trait: trait.id, from: old, to: next, text: `${trait.name} ${old} → ${next}` });
    }
  }
}

/** Minutes since the first unit of this world began: a time that outlasts a figure. */
export function worldMinutes(world) {
  const g = world.game;
  if (!g?.clock) return 0;
  settleClock(world);
  return Math.max(0, (g.clock.unit - 1) * unitSpan(world).minutes + (g.clock.at || 0));
}

/** What the player reads when a piece of work moved; with a named part, which one. */
const partWords = (w, part) => (part.done ? (w.kind === "threat" ? "eingetreten" : "erledigt") : "wieder offen");
const workNote = (w, full, part = null) => ({ kind: "work", entry: null, work: w.id, text: full ? (w.kind === "threat" ? `Es ist so weit: ${w.name}` : `Abgeschlossen: ${w.name}`) : part ? `${w.name}: ${part.name} ${partWords(w, part)} (${w.at} von ${w.of})` : `${w.name}: ${w.at} von ${w.of}` });

// ---- Written ahead -----------------------------------------------------------------------

/** Whether it is time to write ahead of the figure: at the start, in a new scene, at a new place, or after a long stretch. */
export function aheadDue(world) {
  const g = world.game;
  if (!g || g.over) return false;
  const last = g.ahead;
  if (!last) return true;
  if (g.scene.n !== last.scene) return true;
  if (g.place !== last.place && g.turn - last.turn >= 2) return true;
  return g.turn - last.turn >= 8;
}

/**
 * Takes in what was written ahead of the figure: entries, and at most one calendar event,
 * that hold from now on and that the figure does not know. Nothing of it is shown; the
 * narrator finds it in the list of changes. `describe` renders an entry for that list.
 * Returns how many pieces were taken.
 */
export function takeAhead(world, items, describe = (entry) => entry.name) {
  const g = world.game;
  let taken = 0;
  let events = 0;
  let entries = 0;
  for (const raw of list(items)) {
    if (raw?.type === "event") {
      if (events) continue;
      const event = addEvent(world, { ...raw, id: null, when: int(raw.when, g.clock.unit + 1, 999, g.clock.unit + 1), text: linkText(world, raw.text), known: false });
      if (!event) continue;
      event.common = raw.known === true;
      event.origin = "ahead";
      record(world, `Vorausgeschrieben im Kalender, ${world.premise.time.unit} ${event.when} (${event.status === "open" ? "kann die Spielfigur noch wenden" : "geschieht so oder so"}; ${event.common ? "man weiss davon" : "versiegelt"}; id ${event.id}): ${event.title}. ${event.text}`);
      events += 1;
      taken += 1;
      continue;
    }
    if (raw?.type !== "entry" || entries >= 4) continue;
    const name = str(raw.name, 100);
    if (!name) continue;
    const common = raw.known === true;
    const stub = world.entries.find((e) => e.unwritten && [slug(name), slug(raw.id)].includes(e.id));
    let entry;
    if (stub) {
      // Mentioned before, written now. Whether the figure knows of it stays as it was.
      Object.assign(stub, { kind: addKind(world, { name: str(raw.kind, 40) }).id, name, summary: linkText(world, raw.summary, 400), facts: normalizeFacts(raw.facts, true), unwritten: false, stage: "ahead" });
      entry = stub;
    } else {
      entry = addEntry(world, { ...raw, kind: addKind(world, { name: str(raw.kind, 40) }).id, summary: linkText(world, raw.summary, 400), known: true }, "ahead");
      if (!entry) continue; // there already: what is written holds
      entry.known = false;
    }
    entry.common = common;
    list(raw.facts).slice(0, 12).filter((f) => str(typeof f === "string" ? f : f?.text, 700)).forEach((f, i) => { if (entry.facts[i]) entry.facts[i].common = common && f?.known !== false; });
    for (const f of entry.facts) { f.text = linkText(world, f.text, 700); f.origin = "ahead"; f.common = !!f.common; f.known = false; f.source = null; }
    record(world, `Vorausgeschrieben (gilt ab jetzt; die Spielfigur weiss nichts davon):\n${describe(entry)}`);
    entries += 1;
    taken += 1;
  }
  return taken;
}

// ---- The books ---------------------------------------------------------------------------

/** Writes a change into the log, and into an entry's own history if it concerns one. */
function record(world, text, { entry, known = true } = {}) {
  const g = world.game;
  g.log.push({ turn: g.turn, unit: g.clock.unit, text });
  if (entry) (entry.history ||= []).push({ unit: g.clock.unit, turn: g.turn, text, known });
}

/** What the player is told about a tie the figure knows of; null while it does not know both ends. */
function tieNote(world, tie) {
  const a = findEntry(world, tie.a), b = findEntry(world, tie.b);
  if (!a?.known || !b?.known) return null;
  return { kind: "tie", entry: (a.figure ? b : a).id, tie: tie.id, text: tiePlain(tie, shownName(a), shownName(b)) };
}

/** Settles where an entry made in play lies or is, and when it happened. */
function settlePlace(world, entry, op, known) {
  const g = world.game;
  const form = formOf(world, entry);
  for (const key of ["in", "at"]) {
    if (!entry[key]) continue;
    const target = findEntry(world, entry[key]);
    if (target && target !== entry && formOf(world, target) === "place") entry[key] = target.id; else delete entry[key];
  }
  if (form !== "place" && entry.in) { entry.at ||= entry.in; delete entry.in; }
  if (form === "place" && entry.at) { entry.in ||= entry.at; delete entry.at; }
  // Whoever or whatever the figure comes upon is where the figure stands, unless it only hears of it.
  const seen = !["heard", "guessed"].includes(op.how);
  if (!entry.at && known && seen && g.place && ["person", "being"].includes(form)) entry.at = g.place;
  if (entry.at) entry.atKnown = known;
  if (form === "event" && entry.ago == null && !entry.when) entry.happened = worldMinutes(world);
  for (const p of entry.props || []) { p.text = linkText(world, p.text, 240); p.common = false; p.known = known && p.known !== false; }
  if (entry.body) { entry.body = linkText(world, entry.body, 6000); entry.bodyCommon = false; entry.bodyKnown = known && op.bodyKnown !== false; }
}

class Refused extends Error {}
const refuse = (why) => { throw new Refused(why); };

const entryOf = (world, ref, fallbackToFigure = false) => {
  if (ref == null || ref === "") return fallbackToFigure ? figureOf(world) : refuse('"entry" fehlt.');
  if (["figur", "figure", "spielfigur", "du"].includes(slug(ref))) return figureOf(world);
  return findEntry(world, ref) || refuse(`Es gibt keinen Eintrag „${ref}“. Lege ihn erst mit "entry" an.`);
};
const traitOf = (world, ref) =>
  (world.traits || []).find((t) => t.id === slug(ref)) || (world.traits || []).find((t) => slug(t.name) === slug(ref)) || refuse(`Es gibt keinen Wert „${ref}“. Lege ihn erst mit "trait" an.`);
const ruleOf = (world, ref) => world.rules.find((r) => r.id === slug(ref)) || world.rules.find((r) => slug(r.name) === slug(ref)) || refuse(`Es gibt keine Regel „${ref}“.`);
export const boundsOf = (entry, trait) => ({ min: entry.bounds?.[trait.id]?.min ?? trait.min, max: entry.bounds?.[trait.id]?.max ?? trait.max });
const because = (op) => (str(op.why, 240) ? ` (${str(op.why, 240)})` : "");
const sourceOf = (world, op) => ({ how: ["seen", "heard", "guessed"].includes(op.how) ? op.how : "seen", from: op.from ? findEntry(world, op.from)?.id || null : null, unit: world.game.clock.unit });

/** The value an entry has, or what it would start with. */
export function valueOf(world, entry, trait) {
  const v = entry.values?.[trait.id];
  if (v != null) return v;
  return trait.form === "merkmal" ? null : trait.start ?? trait.min ?? 0;
}

const OPS = {
  time(world, op, notes) {
    // A world that never said how long its unit lasts learns it from the narrator, once.
    const lasts = Math.round(minutesOf(op.unitLasts));
    if (lasts > 0 && !unitSpan(world).known) world.premise.time.minutes = lasts;
    anchor(world, op);
    passTime(world, spanOf(world, op), notes, op.now);
  },

  move(world, op, notes) {
    const g = world.game;
    // Someone or something else is somewhere else now, or a place is said to lie in a larger one.
    const other = op.entry != null && op.entry !== "" ? entryOf(world, op.entry) : null;
    if (other && !other.figure) {
      const target = op.to == null || op.to === "" ? null : entryOf(world, op.to);
      if (target && formOf(world, target) !== "place") refuse(`„${target.name}“ ist kein Ort. Bei wem ein Ding ist, sagt "hold".`);
      const isPlace = formOf(world, other) === "place";
      const said = setWhere(world, other, target, { size: op.size });
      if (!isPlace) other.atKnown = op.known === false ? false : other.known && (op.known === true || !target || target.id === g.place);
      if (said) record(world, said, { entry: other, known: other.known && (isPlace || other.atKnown) });
      return;
    }
    const place = entryOf(world, op.to);
    notes.push(...know(world, place, { named: true }));
    if (g.place !== place.id) record(world, `Die Spielfigur ist jetzt hier: ${place.name}.`);
    // A way that has been walked is known.
    for (const t of world.ties || []) if (t.sort === "way" && !t.ended && !t.known && [t.a, t.b].includes(g.place) && [t.a, t.b].includes(place.id)) t.known = true;
    g.place = place.id;
    if (!g.visited.includes(place.id)) g.visited.push(place.id);
    // Who travels with the figure comes along.
    for (const c of companions(world)) { c.at = place.id; c.atKnown = true; }
  },

  /** The figure learns something that was already true. */
  reveal(world, op, notes) {
    if (op.thread) {
      const t = world.threads.find((x) => x.id === slug(op.thread)) || refuse(`Es gibt keinen Faden „${op.thread}“.`);
      if (!t.known) { t.known = true; notes.push({ kind: "thread", entry: null, text: `Neue Frage: ${t.title}` }); record(world, `Die Spielfigur kennt jetzt den Faden „${t.title}“.`); }
      return;
    }
    if (op.event) {
      const e = world.events.find((x) => x.id === slug(op.event)) || refuse(`Es gibt kein Ereignis „${op.event}“.`);
      if (!e.known) { e.known = true; notes.push({ kind: "event", entry: null, text: `Im Kalender: ${e.title}` }); record(world, `Die Spielfigur weiss jetzt von „${e.title}“.`); }
      return;
    }
    if (op.rule) {
      const r = ruleOf(world, op.rule);
      if (!r.known) { r.known = true; notes.push({ kind: "rule", entry: null, rule: r.id, text: `Neue Regel: ${r.name}` }); record(world, `Die Spielfigur kennt jetzt die Regel „${r.name}“.`); }
      return;
    }
    if (op.tie) {
      const t = findTie(world, op.tie) || refuse(`Es gibt keine Verbindung „${op.tie}“.`);
      if (!t.known) { t.known = true; record(world, `Die Spielfigur weiss jetzt: ${tieLine(world, t)}.`); const n = tieNote(world, t); if (n) notes.push(n); }
      return;
    }
    if (op.work) {
      const w = findWork(world, op.work) || refuse(`Es gibt kein Vorhaben „${op.work}“.`);
      if (!w.known) { w.known = true; record(world, `Die Spielfigur weiss jetzt von „${w.name}“.`); notes.push({ kind: "work", entry: null, work: w.id, text: `${w.kind === "threat" ? "Es spitzt sich zu" : "Vorhaben"}: ${w.name}` }); }
      return;
    }
    const entry = entryOf(world, op.entry);
    notes.push(...know(world, entry, { as: op.as, named: op.name === true }));
    if (op.summary === true) entry.summaryKnown = true;
    if (op.body === true && entry.body && !entry.bodyKnown) {
      entry.bodyKnown = true;
      record(world, `Die Spielfigur kennt jetzt den Wortlaut von ${entry.name}.`, { entry });
      notes.push({ kind: "entry", entry: entry.id, text: `Wortlaut: ${shownName(entry)}` });
    }
    if (op.where === true && entry.at) entry.atKnown = true;
    if (op.props) for (const p of entry.props || []) if (op.props === "all" || list(op.props).some((n) => slug(n) === slug(p.name))) p.known = true;
    const wanted = op.facts === "all" ? entry.facts.map((f) => f.id) : list(op.facts).map(String);
    const missing = wanted.filter((id) => !entry.facts.some((f) => f.id === id));
    for (const fact of entry.facts) {
      if (!wanted.includes(fact.id) || fact.known) continue;
      fact.known = true;
      fact.source = sourceOf(world, op);
      record(world, `Die Spielfigur weiss jetzt über ${entry.name}: ${fact.text}`, { entry, known: true });
    }
    if (missing.length) refuse(`${entry.name} hat keine Tatsache ${missing.join(", ")}. Der Rest ist eingetragen.`);
  },

  /** Something new becomes true (it must not contradict what is written). */
  fact(world, op, notes) {
    const entry = entryOf(world, op.entry);
    const text = linkText(world, op.text, 700);
    if (!text) refuse('"text" fehlt.');
    const known = op.known !== false;
    const fact = { id: uniqueId(entry.facts, `f${entry.facts.length + 1}`), text, status: op.status === "open" ? "open" : "fixed", known, common: op.common === true, origin: "play", source: known ? sourceOf(world, op) : null };
    // A law, a custom, a ban: it holds here and in every place that lies in this one.
    const holds = op.holds === true ? "gilt" : str(op.holds, 24);
    if (holds) fact.holds = holds;
    entry.facts.push(fact);
    if (known) notes.push(...know(world, entry, {}));
    record(world, `Neu über ${entry.name}: ${text}${known ? "" : " (versiegelt)"}`, { entry, known });
  },

  /** An open fact is decided. A fixed one stays as it is. */
  settle(world, op) {
    const entry = entryOf(world, op.entry);
    const fact = entry.facts.find((f) => f.id === String(op.fact)) || refuse(`${entry.name} hat keine Tatsache ${op.fact}.`);
    if (fact.status !== "open") refuse(`Die Tatsache ${fact.id} von ${entry.name} steht fest und kann nicht geändert werden.`);
    const text = linkText(world, op.text, 700) || fact.text;
    record(world, `Entschieden über ${entry.name}: ${text} (vorher offen: ${fact.text})`, { entry, known: fact.known });
    fact.was = fact.text;
    fact.text = text;
    fact.status = "fixed";
  },

  entry(world, op, notes) {
    const name = str(op.name, 100);
    if (!name) refuse('"name" fehlt.');
    const known = op.known !== false;
    const stub = world.entries.find((e) => e.unwritten && e.id === slug(name));
    let entry;
    if (stub) {
      Object.assign(stub, { kind: addKind(world, { name: str(op.kind, 40) }).id, name, summary: linkText(world, op.summary, 400), facts: normalizeFacts(op.facts, true), unwritten: false, stage: "play" });
      entry = stub;
    } else {
      entry = addEntry(world, { ...op, summary: linkText(world, op.summary, 400), known: true }, "play") || refuse(`Den Eintrag „${name}“ gibt es schon (${slug(name)}).`);
      entry.common = false;
      entry.known = false;
    }
    if (stub) shapeExtras(stub, op, true);
    settlePlace(world, entry, op, known);
    for (const f of entry.facts) { f.text = linkText(world, f.text, 700); f.origin = "play"; f.common = false; f.source = f.known && known ? sourceOf(world, op) : null; f.known = f.known && known; }
    record(world, `Neuer Eintrag: ${name} (${entry.kind})${known ? "" : " (versiegelt)"}.`, { entry, known });
    if (known) { notes.push(...know(world, entry, { as: op.as, named: !op.as })); entry.summaryKnown = true; }
  },

  /** A name is learned, or something made in play is given one. */
  name(world, op, notes) {
    const entry = entryOf(world, op.entry, true);
    const name = str(op.name, 100);
    if (entry.stage === "play" && name && name !== entry.name) {
      record(world, `${entry.name} heisst jetzt ${name}.`, { entry });
      entry.name = name;
      entry.unnamed = false;
    }
    notes.push(...know(world, entry, { named: true }));
  },

  kind(world, op) {
    if (!str(op.name, 40)) refuse('"name" fehlt.');
    if (op.form && !FORMS[op.form]) refuse(`Die Form „${op.form}“ gibt es nicht. Möglich: ${Object.keys(FORMS).join(", ")}.`);
    const before = world.premise.kinds.length;
    const kind = addKind(world, op);
    if (world.premise.kinds.length > before) record(world, `Neue Art von Einträgen: ${kind.plural} (${kind.form}).`);
  },

  trait(world, op, notes) {
    const before = (world.traits || []).length;
    const trait = addTrait(world, op, "play") || refuse('"name" fehlt.');
    settleBases(world);
    if (world.traits.length > before) {
      record(world, `Neuer Wert: ${trait.name} (${trait.form}${trait.form === "merkmal" ? "" : `, ${trait.min} bis ${trait.max}`}). ${trait.text}`);
      notes.push({ kind: "value", entry: null, text: `Neuer Wert: ${trait.name}` });
    }
  },

  value(world, op, notes) {
    const entry = entryOf(world, op.entry, true);
    const trait = traitOf(world, op.trait);
    entry.values ||= {};
    const old = valueOf(world, entry, trait);
    let next;
    if (trait.form === "merkmal") {
      next = str(op.to, 80) || refuse('Ein Merkmal braucht "to" als Wort.');
    } else {
      const { min, max } = boundsOf(entry, trait);
      const wanted = op.to != null ? Number(op.to) : old + Number(op.by);
      if (!Number.isFinite(wanted)) refuse('"to" oder "by" muss eine Zahl sein.');
      next = Math.min(max, Math.max(min, Math.round(wanted)));
    }
    const first = entry.values[trait.id] == null;
    entry.values[trait.id] = next;
    const visible = entry.figure || op.known === true || entry.holder === world.game.figure;
    if (op.known === true && !entry.figure) entry.shown = [...new Set([...(entry.shown || []), trait.id])];
    if (first && next === old && !op.why) return; // a value is merely noted for the first time
    const limit = trait.form === "merkmal" ? "" : next === boundsOf(entry, trait).min ? " [Untergrenze erreicht]" : next === boundsOf(entry, trait).max ? " [Obergrenze erreicht]" : "";
    const text = `${entry.name}: ${trait.name} ${first ? "" : `${old} → `}${next}${limit}${because(op)}`;
    record(world, text, { entry, known: visible });
    if (visible && entry.known) notes.push({ kind: "value", entry: entry.id, trait: trait.id, from: first ? null : old, to: next, text: `${trait.name} ${first ? "" : `${old} → `}${next}` });
  },

  /** The room a value has changes: for one entry, or for the whole world. */
  bounds(world, op, notes) {
    const trait = traitOf(world, op.trait);
    if (trait.form === "merkmal") refuse("Ein Merkmal hat keine Grenzen.");
    const clampAll = (entries) => {
      for (const e of entries) {
        if (e.values?.[trait.id] == null) continue;
        const { min, max } = boundsOf(e, trait);
        const v = Math.min(max, Math.max(min, e.values[trait.id]));
        if (v !== e.values[trait.id]) { record(world, `${e.name}: ${trait.name} ${e.values[trait.id]} → ${v} (neue Grenze)`, { entry: e, known: !!e.figure }); e.values[trait.id] = v; }
      }
    };
    if (op.entry) {
      const entry = entryOf(world, op.entry);
      const now = boundsOf(entry, trait);
      const min = op.min != null ? int(op.min, -1000, 100000, now.min) : now.min;
      const max = Math.max(min, op.max != null ? int(op.max, -1000, 100000, now.max) : now.max);
      (entry.bounds ||= {})[trait.id] = { min, max };
      record(world, `${entry.name}: ${trait.name} reicht jetzt von ${min} bis ${max}${because(op)}.`, { entry, known: !!entry.figure });
      if (entry.figure) notes.push({ kind: "value", entry: entry.id, trait: trait.id, text: `${trait.name} reicht jetzt von ${min} bis ${max}` });
      clampAll([entry]);
    } else {
      const min = op.min != null ? int(op.min, -1000, 100000, trait.min) : trait.min;
      const max = Math.max(min, op.max != null ? int(op.max, -1000, 100000, trait.max) : trait.max);
      (trait.history ||= []).push({ unit: world.game.clock.unit, min: trait.min, max: trait.max, why: str(op.why, 240) });
      Object.assign(trait, { min, max });
      record(world, `${trait.name} reicht jetzt für alle von ${min} bis ${max}${because(op)}.`);
      notes.push({ kind: "value", entry: null, trait: trait.id, text: `${trait.name} reicht jetzt von ${min} bis ${max}` });
      clampAll(world.entries);
    }
  },

  /** A free, labelled property of an entry ("Gewicht": "11 Pfund"). An empty text removes it. */
  prop(world, op) {
    const entry = entryOf(world, op.entry, true);
    const name = str(op.name, 40) || refuse('"name" fehlt.');
    const text = linkText(world, op.text, 240);
    entry.props = (entry.props || []).filter((p) => slug(p.name) !== slug(name));
    const known = op.known !== false;
    if (text) entry.props.push({ name, text, known, common: false });
    record(world, text ? `${entry.name}: ${name}: ${text}${known ? "" : " (der Figur unbekannt)"}` : `${entry.name}: ${name} entfällt.`, { entry, known: entry.known && known });
  },

  /** A condition takes hold of someone or something: a wound, a curse, a favour, a debt. */
  state(world, op, notes) {
    const entry = isWorldRef(op.entry) ? worldHolder(world) : entryOf(world, op.entry, true);
    const name = str(op.name, 60) || refuse('"name" fehlt.');
    entry.states ||= [];
    // The same condition given again replaces the one that is there: nobody is "Gesammelt" twice.
    const had = entry.states.find((x) => slug(x.name) === slug(name));
    if (had) entry.states = entry.states.filter((x) => x !== had);
    const state = {
      id: had?.id || uniqueId(entry.states, slug(name)),
      name,
      text: linkText(world, op.text, 400),
      effect: str(op.effect, 300),
      until: str(op.until, 200),
      // How it is shown: whether it harms, helps or merely marks, and how heavy it is (1 to 3).
      tone: ["harm", "help", "mark"].includes(op.tone) ? op.tone : "mark",
      grade: int(op.grade, 1, 3, 1),
      since: had?.since ?? world.game.clock.unit,
      ...(hasIcon(op.icon) ? { icon: op.icon } : {}),
    };
    entry.states = [...entry.states, state];
    if (entry.whole) {
      record(world, `Für die ganze Welt gilt jetzt: ${name}. ${state.text}${state.effect ? ` Wirkung: ${state.effect}.` : ""}${state.until ? ` Bis: ${state.until}.` : ""}`);
      notes.push({ kind: "condition", entry: null, text: `Es gilt: ${name}` });
      return;
    }
    record(world, `${entry.name} hat jetzt: ${name}. ${state.text}${state.effect ? ` Wirkung: ${state.effect}.` : ""}${state.until ? ` Bis: ${state.until}.` : ""}`, { entry, known: entry.known });
    if (entry.known) notes.push({ kind: "state", entry: entry.id, text: `${entry.figure ? "" : shownName(entry) + ": "}${name}` });
  },

  "state-end"(world, op, notes) {
    const entry = isWorldRef(op.entry) ? worldHolder(world) : entryOf(world, op.entry, true);
    const state = (entry.states || []).find((s) => s.id === slug(op.state) || slug(s.name) === slug(op.state)) || refuse(`${entry.name} hat keinen Zustand „${op.state}“.`);
    entry.states = entry.states.filter((s) => s !== state);
    if (entry.whole) {
      record(world, `Für die Welt gilt nicht mehr: ${state.name}${because(op)}.`);
      notes.push({ kind: "condition", entry: null, text: `Vorbei: ${state.name}` });
      return;
    }
    record(world, `${entry.name}: ${state.name} ist vorbei${because(op)}.`, { entry, known: entry.known });
    if (entry.known) notes.push({ kind: "state", entry: entry.id, text: `${state.name} ist vorbei` });
  },

  /** A figure learns or gets something it can do, or what it can do changes. */
  ability(world, op, notes) {
    const entry = entryOf(world, op.entry, true);
    entry.abilities ||= [];
    const ref = slug(op.ability || op.id || op.name || "");
    const same = (a) => a.id === ref || slug(a.name) === ref;
    const have = entry.abilities.find(same);
    const written = (world.abilities || []).find(same);
    // What the world has written about an ability holds; the narrator fills in only what is missing.
    // An ability the figure already has is changed by what the narrator names, and by nothing else.
    const given = Object.fromEntries(["name", "text", "mode", "when", "cost", "price", "rule", "craft", "icon", "needs"].filter((k) => op[k] != null).map((k) => [k, op[k]]));
    const uses = op.uses || have?.uses || written?.uses ? { ...(written?.uses || {}), ...(have?.uses || {}), ...(op.uses || {}) } : null;
    const raw = have ? { ...have, ...given, uses } : written ? { ...given, ...written, uses: written.uses ? { ...written.uses, left: op.uses?.left } : uses } : { ...given, uses };
    const shaped = shapeAbility(world, { ...raw, id: have?.id || written?.id || op.id }, entry.abilities.filter((a) => a !== have)) || refuse('"name" fehlt.');
    if (shaped.craft) { const craft = findEntry(world, shaped.craft); if (craft) shaped.craft = craft.id; else delete shaped.craft; }
    const known = entry.figure || op.known === true || !!have?.known;
    const ability = { ...shaped, known, since: have?.since ?? world.game.clock.unit, source: str(op.why, 160) || have?.source || "" };
    if (have) entry.abilities[entry.abilities.indexOf(have)] = ability;
    else entry.abilities.push(ability);
    if (written && known) written.known = true; // whoever learns of it knows that it exists
    record(world, `${entry.name} ${have ? "kann jetzt so" : "kann jetzt"}: ${abilityLine(world, ability)}${because(op)}`, { entry, known: known && entry.known });
    // Uses that come back are said as that; anything else that changes is a changed ability.
    const alike = (a, b) => JSON.stringify({ ...a, uses: a.uses && { ...a.uses, left: 0 }, known: 0, since: 0, source: 0 }) === JSON.stringify({ ...b, uses: b.uses && { ...b.uses, left: 0 }, known: 0, since: 0, source: 0 });
    const refilled = have && ability.uses && alike(have, ability);
    const what = refilled ? `${ability.name}: ${ability.uses.left} von ${ability.uses.max}` : `${have ? "Können verändert" : "Neues Können"}: ${ability.name}`;
    if (known && entry.known && !(refilled && have.uses.left === ability.uses.left)) notes.push({ kind: "ability", entry: entry.id, ability: ability.id, text: `${entry.figure ? "" : shownName(entry) + ": "}${what}` });
  },

  "ability-end"(world, op, notes) {
    const entry = entryOf(world, op.entry, true);
    const ref = slug(op.ability || op.name || "");
    const ability = (entry.abilities || []).find((a) => a.id === ref || slug(a.name) === ref) || refuse(`${entry.name} hat kein Können „${op.ability || op.name}“.`);
    entry.abilities = entry.abilities.filter((a) => a !== ability);
    record(world, `${entry.name} kann nicht mehr: ${ability.name}${because(op)}.`, { entry, known: ability.known && entry.known });
    if (ability.known && entry.known) notes.push({ kind: "ability", entry: entry.id, ability: ability.id, text: `${entry.figure ? "" : shownName(entry) + ": "}Können verloren: ${ability.name}` });
  },

  /** An ability is used. The program takes what it costs and counts the use, or says that it cannot be. */
  use(world, op, notes) {
    const ref = slug(op.ability || op.name || "");
    const own = (e) => (e.abilities || []).find((a) => a.id === ref || slug(a.name) === ref);
    let entry = entryOf(world, op.entry, true);
    // Named without its owner: where the figure does not have it and exactly one other does, that one is meant.
    if (!op.entry && !own(entry)) {
      const owners = world.entries.filter((e) => own(e));
      if (owners.length === 1) entry = owners[0];
    }
    const ability = own(entry) || refuse(`${entry.name} hat kein Können „${op.ability || op.name}“.`);
    if (ability.mode === "passive") refuse(`${ability.name} wirkt von selbst und wird nicht eingesetzt.`);
    if (ability.uses && ability.uses.left < 1) refuse(`${ability.name} ist verbraucht${ability.uses.per ? ` (${ability.uses.per})` : ""}.`);
    if (ability.cost) {
      const trait = traitOf(world, ability.cost.trait);
      const has = valueOf(world, entry, trait);
      if (has - ability.cost.amount < boundsOf(entry, trait).min) refuse(`${ability.name} kostet ${ability.cost.amount} ${trait.name}, ${entry.name} hat ${has}.`);
    }
    if (ability.uses) ability.uses.left -= 1;
    record(world, `${entry.name} setzt ein: ${ability.name}${ability.uses ? ` (noch ${ability.uses.left} von ${ability.uses.max})` : ""}.`, { entry, known: entry.known && (entry.figure || ability.known) });
    if (entry.known && (entry.figure || ability.known)) notes.push({ kind: "ability", entry: entry.id, ability: ability.id, text: `${entry.figure ? "" : shownName(entry) + ": "}Eingesetzt: ${ability.name}${ability.uses ? `, noch ${ability.uses.left} von ${ability.uses.max}` : ""}` });
    if (ability.cost) OPS.value(world, { entry: entry.id, trait: ability.cost.trait, by: -ability.cost.amount, why: ability.name }, notes);
  },

  /** A thing changes hands. */
  hold(world, op, notes) {
    const thing = entryOf(world, op.entry);
    const holder = op.holder == null || op.holder === "" ? null : entryOf(world, op.holder);
    if (holder === thing) refuse("Ein Ding kann sich nicht selbst halten.");
    const before = thing.holder ? findEntry(world, thing.holder) : null;
    thing.holder = holder?.id || null;
    if (op.count != null && Number.isFinite(Number(op.count))) thing.count = int(op.count, 0, 1000000, 1);
    thing.worn = !!holder && (op.worn === true || (op.worn == null && !!thing.worn && before === holder));
    // What someone holds is where they are; what is put down lies where the figure stands, unless the narrator says where.
    if (holder) { delete thing.at; delete thing.atKnown; }
    else {
      const where = op.at ? entryOf(world, op.at) : world.game.place ? findEntry(world, world.game.place) : null;
      if (where && formOf(world, where) === "place") { thing.at = where.id; thing.atKnown = thing.known; }
    }
    const mine = holder?.figure;
    if (mine) notes.push(...know(world, thing, { named: true }));
    record(world, `${thing.name} ist jetzt ${holder ? `bei ${holder.name}` : "bei niemandem"}${before ? ` (vorher bei ${before.name})` : ""}${because(op)}.`, { entry: thing, known: thing.known });
    if (mine) notes.push({ kind: "thing", entry: thing.id, text: `${thing.worn ? "Angelegt" : "Im Gepäck"}: ${thing.name}${thing.count > 1 ? ` (${thing.count})` : ""}` });
    else if (before?.figure) notes.push({ kind: "thing", entry: thing.id, text: `Nicht mehr im Gepäck: ${thing.name}` });
  },

  /** An open question the figure has about an entry; "answered" takes it away. */
  question(world, op) {
    const entry = entryOf(world, op.entry, true);
    const text = str(op.text, 240) || refuse('"text" fehlt.');
    entry.open = (entry.open || []).filter((q) => slug(q) !== slug(text));
    if (op.answered !== true) entry.open.push(text);
  },

  rule(world, op, notes) {
    const rule = addRule(world, op, "play") || refuse(`Eine Regel braucht "name" und "how", und „${str(op.name, 80)}“ darf es noch nicht geben.`);
    rule.common = false;
    record(world, `Neue Regel ${rule.id} · ${rule.name}. Wann: ${rule.when} Ablauf: ${rule.how} Ausgänge: ${rule.outcomes.join(" | ")}`);
    if (rule.known) notes.push({ kind: "rule", entry: null, rule: rule.id, text: `Neue Regel: ${rule.name}` });
  },

  "rule-status"(world, op, notes) {
    const rule = ruleOf(world, op.rule);
    const status = ["active", "suspended", "retired"].includes(op.status) ? op.status : refuse('"status" ist active, suspended oder retired.');
    if (rule.status === status) return;
    rule.history.push({ unit: world.game.clock.unit, status: rule.status, why: str(op.why, 300) });
    rule.status = status;
    const word = { active: "gilt wieder", suspended: "ist ausser Kraft", retired: "gilt nicht mehr" }[status];
    record(world, `Die Regel „${rule.name}“ ${word}${because(op)}.`);
    if (rule.known) notes.push({ kind: "rule", entry: null, rule: rule.id, text: `${rule.name} ${word}` });
  },

  "rule-edit"(world, op, notes) {
    const rule = ruleOf(world, op.rule);
    rule.history.push({ unit: world.game.clock.unit, when: rule.when, how: rule.how, outcomes: rule.outcomes, why: str(op.why, 300) });
    if (str(op.when, 500)) rule.when = str(op.when, 500);
    if (str(op.how, 2400)) rule.how = str(op.how, 2400);
    if (list(op.outcomes).length) rule.outcomes = list(op.outcomes).map((o) => str(o, 500)).filter(Boolean).slice(0, 8);
    record(world, `Die Regel „${rule.name}“ hat sich geändert${because(op)}. Ablauf jetzt: ${rule.how}`);
    if (rule.known) notes.push({ kind: "rule", entry: null, rule: rule.id, text: `${rule.name} hat sich geändert` });
  },

  thread(world, op, notes) {
    if (op.id) {
      const t = world.threads.find((x) => x.id === slug(op.id)) || refuse(`Es gibt keinen Faden „${op.id}“.`);
      if (op.known === true && !t.known) { t.known = true; notes.push({ kind: "thread", entry: null, text: `Neue Frage: ${t.title}` }); }
      if (str(op.closed, 500) && !t.closed) {
        t.closed = { unit: world.game.clock.unit, text: linkText(world, op.closed, 500) };
        record(world, `Der Faden „${t.title}“ ist zu Ende: ${t.closed.text}`);
        if (t.known) notes.push({ kind: "thread", entry: null, text: `Abgeschlossen: ${t.title}` });
      }
      return;
    }
    const title = str(op.title, 100) || refuse('"title" oder "id" fehlt.');
    const t = { id: uniqueId(world.threads, slug(title)), title, question: str(op.question, 400), stakes: str(op.stakes, 500), known: op.known !== false, common: false, ends: [], origin: "play" };
    world.threads.push(t);
    record(world, `Neuer Faden: ${title}. ${t.question}`);
    if (t.known) notes.push({ kind: "thread", entry: null, text: `Neue Frage: ${title}` });
  },

  /** Something that bears on an open question: a trace, a piece of evidence, a statement. It stands with the question. */
  clue(world, op, notes) {
    const t = world.threads.find((x) => x.id === slug(op.thread ?? op.id)) || world.threads.find((x) => slug(x.title) === slug(op.thread ?? op.id)) || refuse(`Es gibt keinen Faden „${op.thread ?? op.id ?? ""}“.`);
    const text = linkText(world, op.text, 300) || refuse('"text" fehlt.');
    t.clues ||= [];
    if (t.clues.length >= 24) refuse("An dieser Frage hängen schon 24 Spuren.");
    const known = op.known !== false;
    t.clues.push({ id: `s${t.clues.length + 1}`, text, known, unit: world.game.clock.unit });
    record(world, `Spur zu „${t.title}“: ${text}${known ? "" : " (der Figur unbekannt)"}`);
    if (known && t.known) notes.push({ kind: "thread", entry: null, thread: t.id, text: `Neue Spur: ${t.title}` });
  },

  /** A value is used up or grows by itself as time passes; the program counts along. `by` 0 or `end` stops it. */
  flow(world, op, notes) {
    const entry = entryOf(world, op.entry, true);
    const trait = traitOf(world, op.trait);
    if (trait.form === "merkmal") refuse("Ein Merkmal steigt und sinkt nicht von selbst.");
    const had = (entry.flows || []).find((f) => f.trait === trait.id);
    entry.flows = (entry.flows || []).filter((f) => f !== had);
    const by = int(op.by, -1000, 1000, 0);
    const visible = !!entry.figure || op.known === true || entry.holder === world.game.figure || (entry.shown || []).includes(trait.id);
    if (op.end === true || by === 0) {
      if (!entry.flows.length) delete entry.flows;
      if (!had) return;
      record(world, `${entry.name}: ${trait.name} ändert sich nicht mehr von selbst${because(op)}.`, { entry, known: visible });
      return;
    }
    const every = Math.round(minutesOf(op.every));
    if (!(every > 0)) refuse('"every" fehlt: in welchen Abständen, etwa "1 Stunde".');
    (entry.values ||= {})[trait.id] ??= valueOf(world, entry, trait);
    if (op.known === true && !entry.figure) entry.shown = [...new Set([...(entry.shown || []), trait.id])];
    entry.flows.push({ trait: trait.id, by, every, last: worldMinutes(world), why: str(op.why, 160) });
    const words = `${trait.name} ${by < 0 ? "sinkt" : "steigt"} von selbst um ${Math.abs(by)} je ${spanWords(every)}`;
    record(world, `${entry.name}: ${words}${because(op)}.`, { entry, known: visible });
    if (visible && entry.known) notes.push({ kind: "value", entry: entry.id, trait: trait.id, text: words });
  },

  event(world, op, notes) {
    if (op.id) {
      const e = world.events.find((x) => x.id === slug(op.id)) || refuse(`Es gibt kein Ereignis „${op.id}“.`);
      if (op.known === true && !e.known) { e.known = true; notes.push({ kind: "event", entry: null, text: `Im Kalender: ${e.title}` }); }
      if (op.done === true && !e.done) {
        if (e.when > world.game.clock.unit) refuse(`„${e.title}“ ist erst in ${world.premise.time.unit} ${e.when} an der Reihe.`);
        finishEvent(world, e, { text: op.text, known: op.known === true });
      }
      return;
    }
    const when = int(op.when, world.game.clock.unit, 999, world.game.clock.unit + 1);
    const e = addEvent(world, { ...op, when, text: linkText(world, op.text) }) || refuse('"title" oder "id" fehlt.');
    e.common = false;
    e.origin = "play";
    record(world, `Neu im Kalender, ${world.premise.time.unit} ${when}: ${e.title}. ${e.text}`);
    if (e.known) notes.push({ kind: "event", entry: null, text: `Im Kalender: ${e.title}` });
  },

  /** How many of a thing there are. */
  count(world, op, notes) {
    const thing = entryOf(world, op.entry);
    const before = thing.count ?? 1;
    const next = op.to != null ? int(op.to, 0, 1000000, before) : Math.max(0, before + int(op.by, -1000000, 1000000, 0));
    if (next === before) return;
    thing.count = next;
    record(world, `${thing.name}: jetzt ${next} (vorher ${before})${because(op)}.`, { entry: thing, known: thing.known });
    if (thing.known && findEntry(world, thing.holder || "")?.figure) notes.push({ kind: "thing", entry: thing.id, text: next === 0 ? `Aufgebraucht: ${thing.name}` : `${thing.name}: ${next}` });
  },

  /** The wording of something that can be read or heard. */
  body(world, op, notes) {
    const entry = entryOf(world, op.entry);
    const text = linkText(world, op.text, 6000) || refuse('"text" fehlt.');
    entry.body = text;
    entry.bodyKnown = entry.known && op.known !== false;
    record(world, `${entry.name} hat jetzt diesen Wortlaut: ${text.slice(0, 400)}${text.length > 400 ? " …" : ""}`, { entry, known: entry.bodyKnown });
    if (entry.bodyKnown) notes.push({ kind: "entry", entry: entry.id, text: `Wortlaut: ${shownName(entry)}` });
  },

  /** Two entries hang together, or the way they do changes. */
  tie(world, op, notes) {
    if (op.sort && !TIE_SORTS[op.sort]) refuse(`Die Sorte „${op.sort}“ gibt es nicht. Möglich: ${Object.keys(TIE_SORTS).join(", ")}.`);
    // With "tie" a tie that exists is changed: a debt is paid down, a price rises, a deadline moves.
    const named = op.tie ? findTie(world, op.tie) : null;
    if (op.tie && (!named || named.ended)) refuse("Diese Verbindung gibt es nicht (mehr).");
    if (named) op = { ...op, sort: named.sort, a: named.a, b: named.b, word: op.word ?? named.word };
    const a = entryOf(world, op.a ?? op.from, true), b = entryOf(world, op.b ?? op.to, true);
    if (a === b) refuse("Eine Verbindung braucht zwei verschiedene Einträge.");
    if (op.sort === "way" && (formOf(world, a) !== "place" || formOf(world, b) !== "place")) refuse("Ein Weg verbindet zwei Orte.");
    const count = (world.ties || []).length;
    const tie = settleUnit(world, addTie(world, { ...op, a: a.id, b: b.id, text: op.text === undefined ? undefined : linkText(world, op.text, 300) }, "play", { now: worldMinutes(world) }));
    if (op.known !== false) tie.known = true;
    const fresh = world.ties.length > count ? "Neue Verbindung" : "Verbindung geändert";
    record(world, `${fresh}: ${tieLine(world, tie, worldMinutes(world))}${because(op)}.`);
    // On the pages of both ends the names stand as links: the player reads each as the figure knows it.
    for (const e of [a, b]) (e.history ||= []).push({ unit: world.game.clock.unit, turn: world.game.turn, text: `${fresh === "Neue Verbindung" ? "Neu" : "Geändert"}: ${tieStory(world, tie)}${because(op)}.`, known: tie.known && a.known && b.known });
    // A companion who is along is where the figure is.
    if (tie.sort === "company" && b.figure && tie.along !== false && world.game.place) { a.at = world.game.place; a.atKnown = true; }
    const note = tie.known ? tieNote(world, tie) : null;
    if (note) notes.push(note);
  },

  "tie-end"(world, op, notes) {
    let tie = op.tie ? findTie(world, op.tie) : null;
    if (!tie && (op.a ?? op.from) != null) {
      const a = entryOf(world, op.a ?? op.from, true), b = entryOf(world, op.b ?? op.to, true);
      tie = (world.ties || []).find((t) => !t.ended && (!op.sort || t.sort === op.sort) && ((t.a === a.id && t.b === b.id) || (t.a === b.id && t.b === a.id)));
    }
    if (!tie || tie.ended) refuse("Diese Verbindung gibt es nicht (mehr).");
    const a = findEntry(world, tie.a), b = findEntry(world, tie.b);
    const line = `Verbindung zu Ende: ${tieLine(world, tie)}${because(op)}.`;
    const story = `Zu Ende: ${tieStory(world, tie)}${because(op)}.`;
    tie.ended = { unit: world.game.clock.unit, why: str(op.why, 240) };
    for (const e of [a, b]) if (e) (e.history ||= []).push({ unit: world.game.clock.unit, turn: world.game.turn, text: story, known: tie.known && !!a?.known && !!b?.known });
    world.game.log.push({ turn: world.game.turn, unit: world.game.clock.unit, text: line });
    if (tie.known && a?.known && b?.known) notes.push({ kind: "tie", entry: (a.figure ? b : a).id, text: `Zu Ende: ${tiePlain(tie, shownName(a), shownName(b))}` });
  },

  /** Something that takes steps is begun, moves on, or is given up. */
  work(world, op, notes) {
    const ref = op.work ?? op.id;
    if (ref != null && ref !== "") {
      const w = findWork(world, ref) || refuse(`Es gibt kein Vorhaben „${ref}“. Neu: {"op":"work","name":"…","of":6}.`);
      if (op.known === true && !w.known) { w.known = true; notes.push({ kind: "work", entry: null, work: w.id, text: `${w.kind === "threat" ? "Es spitzt sich zu" : "Vorhaben"}: ${w.name}` }); }
      if (op.drop === true && (op.part == null || op.part === "")) {
        if (w.dropped) return;
        w.dropped = true;
        record(world, `„${w.name}“ ist aufgegeben oder abgewendet${because(op)}.`);
        if (w.known) notes.push({ kind: "work", entry: null, work: w.id, text: `${w.kind === "threat" ? "Abgewendet" : "Aufgegeben"}: ${w.name}` });
        return;
      }
      if (w.done || w.dropped) refuse(`„${w.name}“ ist schon zu Ende.`);
      // Named parts: what has to be done one by one. They come with the work, or are given to it later.
      if (list(op.parts).length) {
        const had = !!w.parts?.length, stood = w.at;
        const given = list(op.parts).filter((x) => (typeof x === "string" ? x : x?.name));
        if (!had && stood > 0 && !given.some((x) => x?.done === true)) refuse(`„${w.name}“ steht bei ${stood} von ${w.of}. Sag bei jedem Teil, ob er schon erledigt ist: "parts":[{"name":"…","done":true},{"name":"…"}].`);
        const added = addParts(w, given);
        if (!added.length) refuse(`„${w.name}“ hat diese Teile schon oder ist voll davon: ${partsLine(w)}.`);
        const full = w.at >= w.of;
        if (full) w.done = true;
        record(world, `„${w.name}“ ${had ? "hat neue Teile" : "ist jetzt in Teile gegliedert"}: ${partsLine(w)}${because(op)}.${full ? ` Es ist voll.${w.ends ? ` ${w.ends}` : ""}` : ""}`);
        if (w.known) notes.push(workNote(w, full));
        if (op.part == null || op.part === "" || full) return;
      }
      if (op.part != null && op.part !== "") {
        if (!w.parts?.length) refuse(`„${w.name}“ hat keine benannten Teile. Schritt: {"op":"work","work":"${w.id}","step":1}; Teile geben: "parts":["…","…"].`);
        const part = findPart(w, op.part) || refuse(`„${w.name}“ hat keinen Teil „${op.part}“. Teile: ${partsLine(w)}.`);
        const drop = op.drop === true, done = op.done !== false;
        if (drop && w.parts.length < 2) refuse(`„${part.name}“ ist der letzte Teil von „${w.name}“. Gib das Vorhaben auf: {"op":"work","work":"${w.id}","drop":true}.`);
        if (!drop && part.done === done) return;
        const { full } = setPart(world, w, part, { done, drop });
        record(world, `„${w.name}“: ${part.name} ${drop ? "fällt weg" : partWords(w, part)}, ${w.at} von ${w.of}${because(op)}.${full ? ` Es ist voll.${w.ends ? ` ${w.ends}` : ""}` : ""}`);
        if (w.known) notes.push(drop && !full ? workNote(w, false) : workNote(w, full, part));
        return;
      }
      const by = op.to != null ? int(op.to, 0, w.of, w.at) - w.at : int(op.step, -24, 24, 0);
      if (!by) return;
      if (w.parts?.length) refuse(`„${w.name}“ hat benannte Teile. Sag, welcher erledigt ist: {"op":"work","work":"${w.id}","part":"…"}. Teile: ${partsLine(w)}.`);
      const { full } = stepWork(world, w, by);
      record(world, `„${w.name}“: ${w.at} von ${w.of}${because(op)}.${full ? ` Es ist voll.${w.ends ? ` ${w.ends}` : ""}` : ""}`);
      if (w.known) notes.push(workNote(w, full));
      return;
    }
    const owner = op.owner != null && op.owner !== "" ? entryOf(world, op.owner, true) : null;
    const about = op.about ? entryOf(world, op.about) : null;
    const w = addWork(world, { ...op, id: null, text: linkText(world, op.text, 400), by: owner?.id, about: about?.id }, { now: worldMinutes(world) }) || refuse('"name" fehlt.');
    record(world, `${w.kind === "threat" ? "Neue Bedrohung" : "Neues Vorhaben"}: ${workLine(world, w)}`);
    if (w.known) notes.push({ kind: "work", entry: null, work: w.id, text: `${w.kind === "threat" ? "Es spitzt sich zu" : "Vorhaben"}: ${w.name}` });
  },

  "scene-end"(world, op, notes) {
    const g = world.game;
    const text = linkText(world, op.summary, 900) || refuse('"summary" fehlt.');
    g.chronicle.push({ scene: g.scene.n, unit: g.clock.unit, turn: g.turn, text });
    moved(world);
    g.scene = { n: g.scene.n + 1, unit: g.clock.unit, from: g.seq };
    notes.push({ kind: "scene", entry: null, text: "Die Szene endet." });
  },

  // A sign of a danger that can cost the figure its life or everything. It is in the telling;
  // here it is only kept, so that an ending can be held against it. The player is not told
  // that it was one: which of the things they notice matter is theirs to find out.
  sign(world, op) {
    const g = world.game;
    const text = linkText(world, op.text, 240);
    if (!text) throw new Refused("ein Vorzeichen braucht einen Satz dazu, woran die Gefahr zu erkennen war.");
    const signs = (g.signs ||= []);
    if (signs.some((x) => x.text === text)) return;
    const about = op.about ? findEntry(world, op.about) : null;
    signs.push({ id: `s${(g.signCount = (g.signCount || 0) + 1)}`, text, about: about?.id || null, threat: op.threat === "loss" ? "loss" : "death", turn: g.turn, unit: g.clock.unit, scene: g.scene.n });
    if (signs.length > 60) signs.shift();
  },
  end(world, op) {
    const g = world.game;
    const kind = ["death", "loss", "leave", "done"].includes(op.kind) ? op.kind : "done";
    const cover = endCover(world, { ...op, kind });
    const lines = (items, max) => list(items).map((t) => linkText(world, typeof t === "string" ? t : "", 240)).filter(Boolean).slice(0, max);
    g.over = {
      kind,
      text: linkText(world, op.text, 1200),
      turn: g.turn,
      unit: g.clock.unit,
      // What the ending is made of, for the look back: only what the figure could know.
      review: {
        cause: linkText(world, op.cause, 300),
        signs: cover.signs.map(({ text, unit, turn }) => ({ text, unit, turn })),
        risks: cover.risks.map(({ label, price, unit, turn }) => ({ label, price, unit, turn })),
        missed: lines(op.missed, 4),
        unsigned: cover.needed && !cover.covered,
      },
    };
    record(world, `Die Geschichte von ${figureOf(world).name} endet hier.${g.over.review.cause ? ` ${g.over.review.cause}` : ""}`);
  },
};

export const OP_NAMES = Object.keys(OPS);

/**
 * Applies what the narrator reports. Returns the notes for the player and what was
 * refused, in words the narrator can act on.
 */
/**
 * Whether an ending that the figure did not choose was to be seen coming: by a sign it met
 * on an earlier turn and the narrator now names, or by a risk the table called mortal and
 * the player took all the same. The program cannot judge the story; it can only ask that
 * the warning was given before the blow.
 */
export function endCover(world, op) {
  const g = world.game;
  const needed = op?.kind === "death" || op?.kind === "loss";
  const earlier = (g.signs || []).filter((x) => x.turn < g.turn);
  const named = new Set(list(op?.signs).map((id) => String(id)));
  const signs = earlier.filter((x) => named.has(x.id));
  const risks = (g.risks || []).filter((r) => r.scene === g.scene.n || g.turn - r.turn <= 2);
  return { needed, covered: !needed || signs.length > 0 || risks.length > 0, signs, risks, possible: earlier.length > 0 || risks.length > 0 };
}

/** Keeps that the figure dared something the table had called mortal. */
export function takeRisk(world, { label, price, final }) {
  const g = world.game;
  (g.risks ||= []).push({ label: str(label, 120), price: str(price, 240), final, turn: g.turn, unit: g.clock.unit, scene: g.scene.n });
  if (g.risks.length > 40) g.risks.shift();
}

export function applyOps(world, ops) {
  const notes = [];
  const refused = [];
  const lacking = []; // what the narrator reached for and the frame did not have or would not take
  let applied = 0;
  for (const op of list(ops).slice(0, 40)) {
    const run = OPS[op?.op];
    if (!run) {
      refused.push(`${JSON.stringify(op).slice(0, 120)}: unbekannte Folge.`);
      lacking.push({ kind: "op", name: str(op?.op, 40) || "ohne-namen", text: JSON.stringify(op).slice(0, 300) });
      continue;
    }
    try {
      run(world, op, notes);
      applied++;
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      refused.push(`${op.op}: ${err.message}`);
      lacking.push({ kind: "refused", name: op.op, text: `${err.message} ${JSON.stringify(op).slice(0, 200)}` });
    }
  }
  return { notes, refused, applied, lacking };
}
