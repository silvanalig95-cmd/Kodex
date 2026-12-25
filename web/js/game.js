// Everything that talks to the game endpoints, and the one place that reads the shapes
// they answer with. If the server's contract moves, this is the file to adjust.
//
//   POST /api/worlds/:id/game           { role, text, name, knowledge, difficulty, answers }   start a game
//   POST /api/worlds/:id/game/sheet     { role, text, knowledge }         questions for shaping the figure (plain JSON)
//   POST /api/worlds/:id/game/act       { text }                          the player acts
//   POST /api/worlds/:id/game/answer    { id, go | back | option | number }
//   POST /api/worlds/:id/game/continue  {}                                take up an interrupted step
//   POST /api/wishes                    { kind, name, world, rule }       a presentation that is missing
//
// The game endpoints answer with one JSON object per line while the turn runs:
//   { t: "item", item }   { t: "delta", text }   { t: "ask", ask }   { t: "busy", text }
//   { t: "redo" }         the narration streamed so far in this step is withdrawn
//   { t: "state", world } { t: "error", code, message }

const gamePath = (worldId, rest = "") => `/api/worlds/${encodeURIComponent(worldId)}/game${rest}`;

/** How much the figure knows when a game begins. The first one is the default. */
export const KNOWLEDGE = [
  { id: "little", label: "Fremd", text: "Du weisst fast nichts und lernst alles im Spiel." },
  { id: "some", label: "Ortskundig", text: "Du kennst Orte, Gruppen und Bräuche, aber nicht die Leute." },
  { id: "much", label: "Heimisch", text: "Du weisst, was hier jeder weiss." },
];

/** How hard the world is on the figure. The first one is the default. */
export const DIFFICULTY = [
  { id: "hard", label: "Hart", text: "Fehler kosten, die Figur kann sterben." },
  { id: "fair", label: "Ausgewogen", text: "Fehler kosten, aber selten alles." },
  { id: "gentle", label: "Erzählerisch", text: "Die Geschichte geht vor, Fehler bremsen nur." },
];

/**
 * Sends a request and hands every line of the answer to `on`:
 * `on.item(item)`, `on.delta(text)`, `on.redo()`, `on.ask(ask)`, `on.busy(text)`,
 * `on.state(world)`, `on.error({ code, message })`.
 * Resolves when the turn is over, whatever happened.
 */
async function turn(path, body, on = {}) {
  const fail = (code, message, status) => on.error?.({ code, message, status });
  let res;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    return fail("offline", "");
  }
  if (!res.ok || !/ndjson/.test(res.headers.get("content-type") || "")) {
    const data = await res.json().catch(() => ({}));
    const missing = res.status === 405 || (res.status === 404 && data.error === "unknown endpoint");
    return fail(data.code || (missing ? "not-built" : "failed"), missing ? "" : data.error || data.message || res.statusText, res.status);
  }
  const take = (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    if (msg.t === "item" && msg.item) on.item?.(readItem(msg.item));
    else if (msg.t === "delta") on.delta?.(String(msg.text ?? ""));
    else if (msg.t === "redo") on.redo?.();
    else if (msg.t === "ask") on.ask?.(readAsk(msg.ask));
    else if (msg.t === "busy") on.busy?.(String(msg.text ?? ""));
    else if (msg.t === "state" && msg.world) on.state?.(msg.world);
    else if (msg.t === "error") fail(msg.code || "failed", msg.message || "");
  };
  try {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      lines.forEach(take);
      if (done) break;
    }
    take(buffer);
  } catch {
    fail("offline", "");
  }
}

export const startGame = (worldId, { role = null, text = "", name = "", knowledge = "little", difficulty = "hard", answers, wishes }, on) => turn(gamePath(worldId), { role, text, name, knowledge, difficulty, ...(answers ? { answers } : {}), ...(wishes?.length ? { wishes } : {}) }, on);

/**
 * Asks for the questions that shape a figure before its game. One request, ten to twenty seconds.
 * Resolves to the sheet, or rejects with `{ code, message }`.
 */
export async function loadSheet(worldId, { role = null, text = "", knowledge = "little", wishes = [] }) {
  let res;
  try {
    res = await fetch(gamePath(worldId, "/sheet"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ role, text, knowledge, ...(wishes.length ? { wishes } : {}) }) });
  } catch {
    throw Object.assign(new Error("offline"), { code: "offline" });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { code: data.code || (res.status === 404 || res.status === 405 ? "not-built" : undefined) });
  return readSheet(data.sheet);
}
export const act = (worldId, text, on, more = {}) => turn(gamePath(worldId, "/act"), { text, ...more }, on);
/** Takes up a step of the narrator that an error or a restart left outstanding (`game.owed`). */
export const continueGame = (worldId, on) => turn(gamePath(worldId, "/continue"), {}, on);
/** `reply` is `{ go: true }`, `{ back: true }`, `{ option }` or `{ number }`. */
export const answer = (worldId, askId, reply, on) => turn(gamePath(worldId, "/answer"), { id: askId, ...reply }, on);

// ---- Shapes ----------------------------------------------------------------------------

const list = (value) => (Array.isArray(value) ? value : []);
const text = (value) => (typeof value === "string" ? value : value == null ? "" : String(value));

const ITEM_TYPES = new Set(["act", "tell", "no", "table", "note"]);

/** What a question or an option can cost: the figure's life, or everything. */
const readFinal = (value) => (value === "death" || value === "loss" ? value : null);
const number = (value) => (value != null && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null);

/**
 * One roll: which dice, the faces that came up, what is added, and the total. In a round of
 * several rolls each has its own goal, may be the other side's (`by`), may hang on an earlier
 * one (`when`), and may not have happened at all (`skipped`).
 */
function readRoll(raw) {
  const faces = list(raw?.faces).map(Number).filter(Number.isFinite);
  const add = list(raw?.add).map((a) => ({ label: text(a?.label), value: Number(a?.value) || 0 }));
  const total = Number.isFinite(Number(raw?.total)) && raw?.total != null ? Number(raw.total) : faces.length ? faces.reduce((n, f) => n + f, 0) + add.reduce((n, a) => n + a.value, 0) : null;
  // Dice, or a draw from a stack: `drawn` once it happened, before that only how many of how many.
  const stack = list(raw?.draw).length || (Number(raw?.from) > 0 ? Number(raw.from) : 0);
  const when = raw?.when && typeof raw.when === "object" && raw.when.on != null ? { on: text(raw.when.on), met: raw.when.met !== false } : null;
  return { id: raw?.id != null ? text(raw.id) : null, label: text(raw?.label), dice: text(raw?.dice), faces, add, total, keep: ["high", "low"].includes(raw?.keep) ? raw.keep : null,
    drawn: list(raw?.drawn).map(text).filter(Boolean), from: stack, count: Number(raw?.count) > 0 ? Number(raw.count) : stack ? 1 : 0,
    by: raw?.by === "world" ? "world" : "figure", when, target: number(raw?.target), mode: raw?.mode === "under" ? "under" : "meet",
    skipped: raw?.skipped === true, met: typeof raw?.met === "boolean" ? raw.met : null, outcome: text(raw?.outcome),
    // In a match: measured against another roll, lying face down until the choice is made, a goal that rises round by round.
    beat: number(raw?.beat), hidden: raw?.hidden === true, rise: Number(raw?.rise) || 0,
    // What a hand of cards is called where equal cards beat a sum ("Paar 10").
    reads: text(raw?.reads) };
}

/** A counter of a question or of a round: how something stands that is decided at the table. */
function readTrack(raw) {
  const value = Number(raw?.value);
  if (!text(raw?.name) || !Number.isFinite(value)) return null;
  const min = Number.isFinite(Number(raw.min)) && raw.min != null ? Number(raw.min) : 0;
  const max = Number.isFinite(Number(raw.max)) && raw.max != null && Number(raw.max) > min ? Number(raw.max) : null;
  return { id: text(raw.id), name: text(raw.name), value, min, max, by: raw.by === "world" ? "world" : "figure", show: ["leiste", "uhr", "strecke", "zahl"].includes(raw.show) ? raw.show : "" };
}
const readTracks = (raw) => list(raw).map(readTrack).filter(Boolean);

/** The questions before a game. They differ from world to world: whatever kind is known is kept. */
export function readSheet(raw) {
  const questions = list(raw?.questions).map((q) => {
    const base = { id: text(q?.id), kind: q?.kind, prompt: text(q?.prompt) };
    if (q?.kind === "choose") {
      return { ...base, options: list(q.options).filter((o) => o?.id).map((o) => ({ id: text(o.id), label: text(o.label) || text(o.id), note: text(o.note),
        effects: list(o.effects).filter((e) => e?.trait && Number(e.by)).map((e) => ({ trait: text(e.trait), by: Number(e.by) })) })) };
    }
    if (q?.kind === "points") {
      const budget = Math.max(0, Math.round(Number(q.budget)) || 0);
      return { ...base, budget, max: Math.max(1, Math.round(Number(q.max)) || budget), traits: list(q.traits).filter((t) => t?.id).map((t) => ({ id: text(t.id), name: text(t.name) || text(t.id), text: text(t.text) })) };
    }
    if (q?.kind === "text") return { ...base, hint: text(q.hint) };
    return null;
  }).filter((q) => q && q.id);
  return { intro: text(raw?.intro), questions };
}

/** An item of the story. Unknown types are kept as narration, so nothing is ever dropped. */
export function readItem(raw) {
  const t = ITEM_TYPES.has(raw?.t) ? raw.t : "tell";
  const item = { n: raw?.n ?? null, t, text: text(raw?.text) };
  if (t === "no") item.kind = raw.kind === "not-yours" ? "not-yours" : "impossible";
  if (t === "table") Object.assign(item, { label: text(raw.label), rolls: list(raw.rolls).map(readRoll), target: raw.target ?? null, mode: raw.mode === "under" ? "under" : "meet", outcome: text(raw.outcome), choice: text(raw.choice), number: Number.isFinite(raw.number) ? raw.number : null,
    revealed: raw.revealed && Number.isFinite(Number(raw.revealed.value)) ? { label: text(raw.revealed.label) || "Verdeckt", value: Number(raw.revealed.value) } : null, by: raw.by === "world" ? "world" : "figure", show: text(raw.show) || "", look: text(raw.look), rule: text(raw.rule) || null,
    tracks: readTracks(raw.tracks) });
  // A round of a match: what it said, what it moved, and how the match ended if it did.
  if (t === "table" && raw.show === "match") Object.assign(item, { round: Number(raw.round) || 1, lines: list(raw.lines).map(text).filter(Boolean), ended: raw.ended === true,
    changes: list(raw.changes).map((c) => ({ name: text(c?.name), from: Number(c?.from), to: Number(c?.to), trait: c?.trait ? text(c.trait) : null })).filter((c) => c.name && Number.isFinite(c.from) && Number.isFinite(c.to)),
    revealed: list(raw.revealed).map((x) => ({ label: text(x?.label), value: Number(x?.value) })).filter((x) => x.label && Number.isFinite(x.value)) });
  if (t === "note") Object.assign(item, { kind: text(raw.kind) || "entry", entry: text(raw.entry) || null, rule: text(raw.rule) || null, trait: text(raw.trait) || null, ability: text(raw.ability) || null, now: text(raw.now) });
  return item;
}

/** Something the table needs from the player before it goes on. */
export function readAsk(raw) {
  if (!raw || typeof raw !== "object" || raw.id == null) return null;
  const kind = ["roll", "choose", "number", "match"].includes(raw.kind) ? raw.kind : "choose";
  const ask = { id: raw.id, kind, show: text(raw.show) || { roll: "dice", choose: "choice", number: "number", match: "match" }[kind], look: text(raw.look), rule: text(raw.rule) || null,
    // Whether the figure may leave the question and do something else, and how things stand that are decided here.
    free: typeof raw.free === "boolean" ? raw.free : kind === "roll" ? raw.optional === true : true, tracks: readTracks(raw.tracks) };
  if (kind === "match") Object.assign(ask, { label: text(raw.label), prompt: text(raw.prompt), stakes: text(raw.stakes), price: text(raw.price), final: readFinal(raw.final), round: Number(raw.round) || 1, dealt: list(raw.dealt).map(readRoll), reply: list(raw.reply).map(readRoll),
    options: list(raw.options).map((o) => ({ id: o?.id, label: text(o?.label), note: text(o?.note), final: readFinal(o?.final), off: text(o?.off), ends: text(o?.ends), rolls: list(o?.rolls).map(readRoll),
      pay: list(o?.pay).map((x) => ({ name: text(x?.name), amount: x?.amount == null ? null : Number(x.amount) })).filter((x) => x.name),
      number: o?.number && Number.isFinite(Number(o.number.min)) && Number(o.number.max) >= Number(o.number.min) ? { label: text(o.number.label) || "Wie viel?", min: Number(o.number.min), max: Number(o.number.max) } : null })).filter((o) => o.id != null && o.label) });
  if (kind === "roll") Object.assign(ask, { label: text(raw.label), stakes: text(raw.stakes), price: text(raw.price), optional: raw.optional === true, rolls: list(raw.rolls).map(readRoll), target: raw.target ?? null, mode: raw.mode === "under" ? "under" : "meet", final: readFinal(raw.final) });
  if (kind === "choose") Object.assign(ask, { label: text(raw.label), prompt: text(raw.prompt), options: list(raw.options).map((o) => ({ id: o?.id, label: text(o?.label), note: text(o?.note), final: readFinal(o?.final), rolls: list(o?.rolls).map(readRoll) })).filter((o) => o.id != null && o.label) });
  if (kind === "number") Object.assign(ask, { prompt: text(raw.prompt), min: Number.isFinite(Number(raw.min)) ? Number(raw.min) : 0, max: Number.isFinite(Number(raw.max)) ? Number(raw.max) : 100 });
  return ask;
}

const count = (value) => (Number.isFinite(Number(value)) && value != null ? Number(value) : null);
const share = (raw) => (raw && typeof raw === "object" ? { known: count(raw.known) ?? 0, of: count(raw.of) ?? 0, closed: count(raw.closed) } : null);

/** The look back at an ending: what it came from, what had announced it, what was dared and what was left lying. Null if it says nothing. */
function readReview(raw, kind) {
  if (!raw || typeof raw !== "object") return null;
  const review = {
    cause: text(raw.cause),
    signs: list(raw.signs).map((x) => ({ text: text(x?.text), when: text(x?.when) })).filter((x) => x.text),
    risks: list(raw.risks).map((x) => ({ label: text(x?.label), price: text(x?.price), when: text(x?.when) })).filter((x) => x.label || x.price),
    missed: list(raw.missed).map(text).filter(Boolean),
    unsigned: raw.unsigned === true && (kind === "death" || kind === "loss"),
  };
  return review.cause || review.signs.length || review.risks.length || review.missed.length || review.unsigned ? review : null;
}

/** How a story ended, and what the figure made of its time. */
function readOver(raw) {
  if (!raw || typeof raw !== "object") return null;
  const t = raw.tally && typeof raw.tally === "object" ? raw.tally : null;
  const kind = ["death", "loss", "leave", "done"].includes(raw.kind) ? raw.kind : "done";
  return {
    kind,
    review: readReview(raw.review, kind),
    text: text(raw.text),
    tally: t && { units: count(t.units), turns: count(t.turns), scenes: count(t.scenes), places: count(t.places), entries: share(t.entries), facts: share(t.facts), threads: share(t.threads) },
  };
}

/**
 * The game inside a world as the page uses it, or null while nobody plays.
 * Behind the curtain the world carries the game as it is saved (`story` instead of `items`,
 * a clock without its label); both are read here.
 */
export function readGame(world) {
  const g = world?.game;
  if (!g || typeof g !== "object") return null;
  const c = g.clock && typeof g.clock === "object" ? g.clock : null;
  const unitName = world.premise?.time?.unit || "";
  const clock = c ? { unit: Number(c.unit) || 1, label: text(c.label) || `${unitName} ${Number(c.unit) || 1}`.trim(), now: text(c.now), share: Math.min(1, Math.max(0, Number(c.share) || 0)), shareWords: text(c.shareWords), lasts: text(c.lasts), since: text(c.since), horizon: Number(c.horizon) || 0 } : null;
  return {
    figure: text(g.figure) || null,
    place: text(g.place) || null,
    clock,
    turn: Number(g.turn) || 0,
    scene: count(g.scene && typeof g.scene === "object" ? g.scene.n : g.scene),
    items: list(g.items || g.story).map(readItem),
    options: list(g.options).map(text).filter(Boolean).slice(0, 3),
    ask: readAsk(g.ask),
    chronicle: list(g.chronicle).map((c) => ({ scene: c?.scene ?? null, unit: c?.unit ?? null, text: text(c?.text) })),
    visited: list(g.visited).map(text),
    knowledge: text(g.knowledge) || null,
    difficulty: text(g.difficulty) || null,
    owed: g.owed === true || (g.owed == null && !!g.todo),
    over: readOver(g.over),
  };
}

// ---- Wishes ----------------------------------------------------------------------------

const wished = new Set();

/** Notes once per page load that a way of showing something is missing. Failures do not matter. */
export function wish(kind, name, worldId, rule = null) {
  const key = `${kind}:${name}`;
  if (!name || wished.has(key)) return;
  wished.add(key);
  fetch("/api/wishes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, name, world: worldId, rule }) }).catch(() => {});
}
