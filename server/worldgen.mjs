// Writing a world, stage by stage. Each stage asks the world builder for one part, takes
// in what comes back while it is still being written, and saves the world before the next
// stage starts. A world that was interrupted continues at the stage it had reached.

import { plainText } from "../web/js/refs.js";
import { STAGES } from "../web/js/vocab.js";
import { calendarPrompt, groundPrompt, peoplePrompt, premisePrompt, repairPrompt, rulesPrompt, SYSTEM, truthPrompt } from "./prompts.mjs";
import { addTie, settleFabric } from "./fabric.mjs";
import { dropBadMatches } from "./match.mjs";
import { addEntry, addEvent, addKind, addRole, countInDays, coverOf, normalizePremise, normalizeRules, normalizeTruth, pendingRefs, sealedCounts, settleKinds, settleLinks, ShapeError } from "./world.mjs";

/** Which model writes which stage. The first two decide what the world is; the rest fill it in. */
export const WRITERS = {
  // The commission a player may have written from a few words, before any world exists.
  draft: { model: "opus", effort: "low" },
  premise: { model: "opus", effort: "medium" },
  truth: { model: "opus", effort: "medium" },
  ground: { model: "sonnet", effort: "low" },
  people: { model: "sonnet", effort: "low" },
  calendar: { model: "sonnet", effort: "low" },
  rules: { model: "opus", effort: "medium" },
};

// ---- Reading what comes back -----------------------------------------------------------

/** Calls `onObject` for every complete JSON object in a text, whatever stands between them. */
export function scanObjects(text, onObject, onBroken = () => {}) {
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
    } else if (c === '"' && depth > 0) {
      inString = true;
    } else if (c === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (c === "}" && depth > 0 && --depth === 0) {
      const raw = text.slice(start, i + 1);
      try { onObject(JSON.parse(raw)); } catch { onBroken(raw); }
    }
  }
}

/** The one JSON object a text holds. */
export function parseObject(text) {
  const from = text.indexOf("{");
  const to = text.lastIndexOf("}");
  if (from < 0 || to <= from) throw new ShapeError("Die Antwort enthält kein JSON-Objekt.");
  try {
    return JSON.parse(text.slice(from, to + 1));
  } catch (err) {
    throw new ShapeError(`Das JSON ist nicht gültig (${err.message}).`);
  }
}

/**
 * Reads objects written one per line while the text is still arriving. Lines that are not
 * a complete object on their own are kept and searched once the text has ended, so an
 * answer spread over several lines is still understood.
 */
export function createLineReader(onObject) {
  let buffer = "";
  const rest = [];
  const take = (line) => {
    const t = line.trim().replace(/,$/, "");
    if (!t) return;
    if (t.startsWith("{") && t.endsWith("}")) {
      try { return onObject(JSON.parse(t)); } catch { /* searched again at the end */ }
    }
    rest.push(line);
  };
  return {
    feed(chunk) {
      buffer += chunk;
      let nl;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        take(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
      }
    },
    end() {
      take(buffer);
      buffer = "";
      let broken = 0;
      scanObjects(rest.join("\n"), onObject, () => broken++);
      return { broken };
    },
  };
}

// ---- Asking ----------------------------------------------------------------------------

export function addUp(total, r) {
  total.requests = (total.requests || 0) + 1;
  total.model = r.model;
  total.inputTokens = (total.inputTokens || 0) + r.tokens.input;
  total.cachedTokens = (total.cachedTokens || 0) + r.tokens.cached;
  total.outputTokens = (total.outputTokens || 0) + r.tokens.output;
  total.listPriceUsd = (total.listPriceUsd || 0) + (r.listPriceUsd || 0);
  total.limits = r.limits;
  return total;
}

/** Sends a sign of life to the page roughly every 600 characters written. */
function ticker(ctx, stage) {
  let chars = 0;
  let last = 0;
  return (piece) => {
    chars += piece.length;
    if (chars - last >= 600) {
      last = chars;
      ctx.emit({ t: "tick", stage, chars });
    }
  };
}

/** Asks for one JSON object and takes it in with `normalize`. Asks once more if it does not fit. */
async function askObject(ctx, stage, prompt, normalize) {
  const meta = {};
  let request = prompt;
  for (let attempt = 1; ; attempt++) {
    const r = await ctx.ask({ system: SYSTEM, prompt: request, ...ctx.writers[stage], signal: ctx.signal }, ticker(ctx, stage));
    addUp(meta, r);
    try {
      return { value: normalize(parseObject(r.text)), meta };
    } catch (err) {
      if (!(err instanceof ShapeError) || attempt >= 2) throw err;
      request = repairPrompt(prompt, r.text, err.message);
    }
  }
}

/** Asks for objects one per line and hands each to `take` as it arrives. Asks once more if none could be used. */
async function askLines(ctx, stage, prompt, take, reset) {
  const meta = {};
  let request = prompt;
  for (let attempt = 1; ; attempt++) {
    let accepted = 0;
    const reader = createLineReader((obj) => { if (take(obj)) accepted++; });
    const tick = ticker(ctx, stage);
    const r = await ctx.ask({ system: SYSTEM, prompt: request, ...ctx.writers[stage], signal: ctx.signal }, (piece) => { tick(piece); reader.feed(piece); });
    const { broken } = reader.end();
    addUp(meta, r);
    meta.accepted = accepted;
    meta.broken = (meta.broken || 0) + broken;
    if (accepted > 0) return meta;
    if (attempt >= 2) throw new ShapeError("Der Weltenbauer hat keine verwertbare Zeile geschrieben.");
    reset();
    request = repairPrompt(prompt, r.text, "Keine Zeile war ein gültiger Eintrag im verlangten Format.");
  }
}

// ---- What the page is told while a world is written --------------------------------------
// Only what the player may know: a sealed entry is reported as sealed and nothing more.

const entryNews = (e) =>
  e.known
    ? { t: "entry", known: true, kind: e.kind }
    : { t: "entry", known: false };
const eventNews = (e) => ({ t: "event", known: !!e.known });
const threadNews = (th) => ({ t: "thread", known: !!th.known });

// ---- The stages ------------------------------------------------------------------------

const GROUND_FORMS = ["place", "thing", "being", "lore", "event", "text", "craft"];

const RUN = {
  async premise(world, ctx) {
    const { value, meta } = await askObject(ctx, "premise", premisePrompt({ seed: world.seed, others: ctx.others }), (raw) => countInDays(normalizePremise(raw)));
    world.premise = value;
    ctx.emit({ t: "premise", premise: coverOf(value) }); // the page gets the cover, never the blueprint
    return meta;
  },

  async truth(world, ctx) {
    const { value, meta } = await askObject(ctx, "truth", truthPrompt(world), normalizeTruth);
    world.truth = value.truth;
    world.threads = value.threads;
    ctx.emit({ t: "truth", secrets: value.truth.secrets.length });
    for (const th of value.threads) ctx.emit(threadNews(th));
    return meta;
  },

  async ground(world, ctx) {
    const kinds = world.premise.kinds.filter((k) => GROUND_FORMS.includes(k.form));
    if (!kinds.length) return { skipped: true };
    return askLines(ctx, "ground", groundPrompt(world, kinds), entryTaker(world, ctx, "ground"), () => resetStage(world, "ground"));
  },

  async people(world, ctx) {
    const kinds = world.premise.kinds.filter((k) => !GROUND_FORMS.includes(k.form));
    if (!kinds.length) return { skipped: true };
    return askLines(ctx, "people", peoplePrompt(world, kinds, pendingRefs(world)), entryTaker(world, ctx, "people"), () => resetStage(world, "people"));
  },

  async calendar(world, ctx) {
    const take = (obj) => {
      if (obj?.type === "role" || (obj?.type !== "event" && obj?.place && obj?.when == null)) {
        const role = addRole(world, obj);
        if (role) ctx.emit({ t: "role", name: role.name });
        return !!role;
      }
      const event = addEvent(world, obj);
      if (event) ctx.emit(eventNews(event));
      return !!event;
    };
    return askLines(ctx, "calendar", calendarPrompt(world), take, () => resetStage(world, "calendar"));
  },
};

RUN.rules = async (world, ctx) => {
  const { value, meta } = await askObject(ctx, "rules", rulesPrompt(world), (raw) => normalizeRules(world, raw));
  // A match that cannot be played as written is taken away; the procedure itself stays and is run by the narrator.
  for (const bad of dropBadMatches(world)) console.warn(`Partie der Regel „${bad.name}“ verworfen: ${bad.text.slice(0, 600)}`);
  ctx.emit({ t: "rules", traits: value.traits, known: world.rules.filter((r) => r.known).map((r) => r.name), sealed: world.rules.filter((r) => !r.known).length });
  return meta;
};

function entryTaker(world, ctx, stage) {
  return (obj) => {
    // A kind of its own, for something this story has and the plain kinds do not hold.
    if (obj?.type === "kind") {
      const known = world.premise.kinds.length;
      const kind = addKind(world, obj);
      if (kind?.added && !kind.stage) kind.stage = stage;
      if (world.premise.kinds.length > known) ctx.emit({ t: "premise", premise: coverOf(world.premise) });
      return false;
    }
    // How entries hang together: kept as written and settled when the world is done.
    if (obj?.type === "tie") {
      addTie(world, obj, stage);
      return false;
    }
    const entry = addEntry(world, obj, stage);
    if (entry) ctx.emit(entryNews(entry));
    return !!entry;
  };
}

/** Takes back whatever an unfinished stage had already put into the world. */
export function resetStage(world, stage) {
  if (stage === "premise") world.premise = null;
  if (stage === "truth") { world.truth = null; world.threads = []; }
  if (stage === "ground" || stage === "people") {
    world.entries = world.entries.filter((e) => e.stage !== stage);
    world.ties = (world.ties || []).filter((t) => t.origin !== stage);
    if (world.premise) world.premise.kinds = world.premise.kinds.filter((k) => k.stage !== stage || world.entries.some((e) => e.kind === k.id));
  }
  if (stage === "calendar") { world.events = []; world.roles = []; }
  if (stage === "rules") { world.traits = []; world.rules = []; world.abilities = []; }
  world.stages[stage] = { state: "pending" };
}

/**
 * Writes every stage of `world` that is not done yet. `ctx` brings `ask` (the line to
 * Claude), `save`, `emit` (news for the page), `others` (earlier worlds to differ from)
 * and optionally `signal` and `writers`.
 */
/** Brings a world saved by an earlier version up to date: stages added since are still to be written. */
export function upgradeWorld(world) {
  let missing = false;
  for (const { id } of STAGES) {
    if (!world.stages[id]) { world.stages[id] = { state: "pending" }; missing = true; }
  }
  world.traits ||= [];
  world.rules ||= [];
  world.abilities ||= [];
  world.ties ||= [];
  world.works ||= [];
  world.conditions ||= [];
  // A world written before a kind existed gets it now; it stays empty until something is written for it.
  if (world.premise) settleKinds(world);
  world.seed.play ||= "free";
  if (missing && world.status === "ready") world.status = "paused";
  return world;
}

export async function writeWorld(world, ctx) {
  ctx = { writers: WRITERS, others: [], emit: () => {}, ...ctx };
  ctx.writers = { ...WRITERS, ...ctx.writers };
  upgradeWorld(world);
  for (const { id } of STAGES) {
    if (world.stages[id].state === "done") continue;
    resetStage(world, id);
    world.stages[id] = { state: "writing" };
    ctx.emit({ t: "stage", stage: id, state: "start" });
    const started = Date.now();
    const meta = await RUN[id](world, ctx);
    world.stages[id] = { state: "done", ms: Date.now() - started, ...meta };
    await ctx.save(world);
    ctx.emit({ t: "stage", stage: id, state: "done", ms: world.stages[id].ms });
  }
  settleLinks(world);
  settleFabric(world);
  world.status = "ready";
  world.error = null;
  await ctx.save(world);
  ctx.emit({ t: "done", id: world.id, sealed: sealedCounts(world) });
  return world;
}
