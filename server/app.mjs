// What the local server answers: the pages in web/, and the game's own endpoints.
//
//   GET    /api/health                  is Claude Code there, where are the saves
//   POST   /api/ask                     one free request (the connection test page)
//   GET    /api/ingredients             cards drawn at random for a new world
//   GET    /api/worlds                  the library
//   POST   /api/draft                   write a commission for a new world from a few words, to read
//                                       and change before any world is written
//   POST   /api/worlds                  start writing a new world
//   GET    /api/worlds/:id              a world, as the player may see it: before a game only its cover,
//                                       then what the figure knows (?view=common: what everyone in the
//                                       world knows, ?view=full: all of it)
//   GET    /api/worlds/:id/events       news while a world is being written (server-sent events)
//   POST   /api/worlds/:id/resume       continue a world that was interrupted
//   POST   /api/worlds/:id/stop         stop writing; what is finished stays
//   POST   /api/worlds/:id/upgrade      bring a world written for an earlier level of the framework up to
//                                       the newest: the builder adds what is missing, nothing written changes
//   DELETE /api/worlds/:id              move a world to the trash folder
//   GET    /api/worlds/:id/desk         what the interface keeps with a world (map, windows)
//   PUT    /api/worlds/:id/desk         replace it
//   POST   /api/worlds/:id/game/sheet   questions for shaping the figure, written for this world and role
//   POST   /api/worlds/:id/game         start a game: a figure and the first scene
//   POST   /api/worlds/:id/game/act     the figure does something; with "travel": a journey to that place
//   POST   /api/worlds/:id/game/answer  answer the table: roll, step back, choose, bid
//   POST   /api/worlds/:id/game/continue  take up a step that was interrupted
//   GET    /api/wishes                  the book of what was missing: in the page and in the frame
//   POST   /api/wishes                  note one
//
// The four game endpoints answer line by line (one JSON object per line) while the turn
// runs, and end with the world as the player now sees it.

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { STAGES } from "../web/js/vocab.js";
import { EFFORTS, MODELS } from "./claude.mjs";
import { drawIngredients } from "./ingredients.mjs";
import { randomBytes } from "node:crypto";
import { aheadDue } from "./game.mjs";
import { createPlay, PLAYERS } from "./turn.mjs";
import { fullView, newWorld, playerView, setLead, setStyle, slug, str, summaryOf } from "./world.mjs";
import { cleanDraft, DRAFTER, draftPrompt } from "./prompts.mjs";
import { summaryWords, upgradeWorld as bringUpToDate } from "./upgrade.mjs";
import { addUp, resetStage, upgradeWorld, WRITERS, writeWorld } from "./worldgen.mjs";

const MAX_BODY = 4 * 1024 * 1024;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2" };
const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) { reject(new Error("too large")); req.destroy(); } else chunks.push(chunk);
    });
    req.on("end", () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}); } catch (err) { reject(err); } });
    req.on("error", reject);
  });
}

/**
 * `claude` is the line to Claude (`ask`, `version`), `store` keeps the worlds, `webDir`
 * holds the pages. `port` is the port the server listens on, for telling its own pages
 * from foreign ones.
 */
export function createApp({ claude, store, webDir, port, model = "sonnet", effort = "low", writers = WRITERS, players = PLAYERS, table, ahead = false }) {
  const origins = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
  /** Only this computer's own browser pages may use the server (and with it, your plan). */
  const fromThisComputer = (req) =>
    origins.some((o) => o.endsWith("//" + req.headers.host)) &&
    (!req.headers.origin || origins.includes(req.headers.origin)) &&
    ["same-origin", "none", undefined].includes(req.headers["sec-fetch-site"]);

  // ---- Writing worlds in the background ------------------------------------------------
  // One job per world, and one job at a time: writing a world takes minutes and draws on
  // the plan, so it must not start twice or pile up unnoticed.

  const jobs = new Map(); // world id -> { events, listeners, controller, done }
  const running = () => [...jobs.entries()].find(([, job]) => !job.done)?.[0] || null;

  function startJob(world) {
    const job = { events: [], listeners: new Set(), controller: new AbortController(), done: false };
    jobs.set(world.id, job);
    const emit = (event) => {
      if (event.t !== "tick") job.events.push(event); // a late page needs no old signs of life
      for (const listener of job.listeners) listener(event);
    };
    (async () => {
      try {
        world.status = "writing";
        world.error = null;
        await store.save(world);
        emit({ t: "snapshot", world: playerView(world) });
        const others = (await store.list()).filter((w) => w.id !== world.id && w.premise).slice(0, 12).map(summaryOf);
        await writeWorld(world, { ask: claude.ask, save: store.save, emit, others, writers, signal: job.controller.signal });
      } catch (err) {
        const stopped = err?.code === "stopped";
        for (const { id } of STAGES) if (world.stages[id].state !== "done") resetStage(world, id);
        world.status = stopped ? "paused" : "failed";
        world.error = stopped ? null : { code: err?.code || "failed", message: String(err?.message || err).slice(0, 600) };
        await store.save(world).catch(() => {});
        emit(stopped ? { t: "stopped" } : { t: "failed", ...world.error });
      } finally {
        job.done = true;
        for (const listener of job.listeners) listener(null);
        setTimeout(() => { if (jobs.get(world.id) === job) jobs.delete(world.id); }, 60_000).unref();
      }
    })();
    return job;
  }

  /** A world's state as the page needs it: a world still marked as writing with no job behind it was interrupted. */
  const stateOf = (world) => (world.status === "writing" && running() !== world.id ? "paused" : world.status);

  function streamEvents(req, res, world) {
    res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" });
    const write = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);
    const job = jobs.get(world.id);
    if (!job || job.done) {
      write({ t: "snapshot", world: { ...playerView(world), status: stateOf(world) } });
      write({ t: "idle" });
      return res.end();
    }
    for (const event of job.events) write(event);
    const listener = (event) => (event ? write(event) : res.end());
    job.listeners.add(listener);
    const alive = setInterval(() => res.write(": still here\n\n"), 15_000);
    res.on("close", () => { clearInterval(alive); job.listeners.delete(listener); });
  }

  // ---- Playing --------------------------------------------------------------------------
  // One turn at a time per world. A turn runs to its end even if the page goes away: what
  // the figure did stands, and the page finds it when it comes back.

  const shutdown = new AbortController();
  const play = createPlay({ claude, save: store.save, players, table, signal: shutdown.signal, note: (item) => store.wish(item) });
  const playing = new Set();

  // ---- Writing ahead ---------------------------------------------------------------------
  // Between turns, in the background: what lies just beyond what the figure knows is written
  // and sealed. The request runs beside the game; its answer is taken into the world only
  // while no turn is under way, and a turn waits the moment that takes.

  const writingAhead = new Set(); // worlds for which a request is under way
  const settling = new Map(); // world id -> promise, while an answer is being taken in

  function considerAhead(world) {
    if (!ahead || writingAhead.has(world.id) || !aheadDue(world) || world.game.ask) return;
    writingAhead.add(world.id);
    play
      .ahead(world)
      .catch((err) => ({ mark: { figure: world.game.figure, turn: world.game.turn, scene: world.game.scene.n, place: world.game.place }, items: [], failed: String(err?.message || err) }))
      .then((result) => settleAhead(world.id, result))
      .catch(() => {})
      .finally(() => writingAhead.delete(world.id));
  }

  function settleAhead(id, result) {
    const work = (async () => {
      while (playing.has(id)) await new Promise((resolve) => setTimeout(resolve, 150));
      playing.add(id);
      try {
        const world = await store.load(id);
        if (world) await play.settleAhead(world, result);
      } finally {
        playing.delete(id);
      }
    })();
    settling.set(id, work);
    return work.finally(() => { if (settling.get(id) === work) settling.delete(id); });
  }

  /** Runs one request of the player against the world as it is saved now. */
  async function turn(req, res, id, run) {
    const input = await body(req, res);
    if (!input) return;
    if (!claude.version()) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
    await settling.get(id)?.catch(() => {});
    if (playing.has(id) || running() === id) return json(res, 409, { error: "This world is busy.", code: "busy" });
    playing.add(id);
    const world = await store.load(id).catch(() => null);
    if (!world) { playing.delete(id); return json(res, 404, { error: "no such world" }); }
    upgradeWorld(world);
    res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" });
    let open = true;
    res.on("close", () => { open = false; });
    const emit = (event) => { if (open) res.write(JSON.stringify(event) + "\n"); };
    try {
      await run(world, input, emit);
    } catch (err) {
      emit({ t: "error", code: err?.code || "failed", message: String(err?.message || err).slice(0, 600), limits: err?.limits });
    } finally {
      playing.delete(id);
      emit({ t: "state", world: { ...playerView(world), status: stateOf(world) } });
      if (open) res.end();
      considerAhead(world);
    }
  }

  // ---- Pages ---------------------------------------------------------------------------

  async function serveFile(res, pathname) {
    let rel;
    try { rel = decodeURIComponent(pathname); } catch { return json(res, 400, { error: "bad path" }); }
    const file = path.join(webDir, rel.endsWith("/") ? rel + "index.html" : rel);
    if (file !== webDir && !file.startsWith(webDir + path.sep)) return json(res, 403, { error: "forbidden" });
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return json(res, 404, { error: "not found" });
    res.writeHead(200, { "content-type": (TYPES[path.extname(file).toLowerCase()] || "application/octet-stream") + "; charset=utf-8", "cache-control": "no-store" });
    createReadStream(file).pipe(res);
  }

  // ---- Requests ------------------------------------------------------------------------

  async function body(req, res) {
    if (!/^application\/json\b/i.test(req.headers["content-type"] || "")) { json(res, 415, { error: "json only" }); return null; }
    try { return await readJson(req); } catch { json(res, 400, { error: "bad request" }); return null; }
  }

  /** What the drafts of a page cost so far, until the world they were written for exists. */
  const drafts = new Map();

  /**
   * Writes the commission for a new world from what the player typed and set. Nothing is
   * saved: the page shows the text, the player changes it and sends it back with the world.
   */
  async function draft(req, res) {
    const input = await body(req, res);
    if (!input) return;
    if (!claude.version()) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
    const { seed } = newWorld({ text: input.text, ingredients: input.ingredients, play: input.play, lead: input.lead, settings: input.settings, style: input.style });
    const controller = new AbortController();
    let done = false;
    res.on("close", () => { if (!done) controller.abort(); });
    try {
      const writer = { ...WRITERS.draft, ...writers.draft };
      const r = await claude.ask({ system: DRAFTER, prompt: draftPrompt({ seed, previous: str(input.previous, 6000), note: str(input.note, 600) }), ...writer, signal: controller.signal });
      done = true;
      const text = cleanDraft(r.text);
      if (!text) return json(res, 502, { error: "Es kam kein brauchbarer Entwurf zurück.", code: "empty" });
      // One tally per page, so that a second and third draft add to the first.
      const id = drafts.has(input.draft) ? input.draft : randomBytes(6).toString("hex");
      const tally = addUp(drafts.get(id) || {}, r);
      drafts.delete(id);
      drafts.set(id, tally);
      while (drafts.size > 24) drafts.delete(drafts.keys().next().value);
      return json(res, 200, { draft: id, text, ms: r.totalMs || 0, tokens: r.tokens, limits: r.limits || null });
    } catch (err) {
      done = true;
      if (res.writableEnded || res.destroyed) return;
      return json(res, err?.code === "limit" ? 429 : 502, { error: String(err?.message || err).slice(0, 600), code: err?.code || "failed", limits: err?.limits });
    }
  }

  async function ask(req, res) {
    const input = await body(req, res);
    if (!input) return;
    if (!claude.version()) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
    const prompt = typeof input.prompt === "string" ? input.prompt : "";
    if (!prompt.trim()) return json(res, 400, { error: "prompt missing" });
    res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" });
    const controller = new AbortController();
    let ended = false;
    const end = (event) => { if (!ended) { ended = true; res.end(JSON.stringify(event) + "\n"); } };
    res.on("close", () => { if (!ended) { ended = true; controller.abort(); } });
    try {
      const { text, ...figures } = await claude.ask(
        {
          prompt,
          system: typeof input.system === "string" && input.system.trim() ? input.system : "You are a helpful narrator.",
          model: pick(input.model, MODELS, model),
          effort: pick(input.effort, EFFORTS, effort),
          signal: controller.signal,
        },
        (piece) => { if (!ended) res.write(JSON.stringify({ t: "delta", text: piece }) + "\n"); },
      );
      end({ t: "done", ...figures });
    } catch (err) {
      end({ t: "error", code: err?.code || "failed", message: String(err?.message || err), limits: err?.limits });
    }
  }

  async function worlds(req, res, parts, url) {
    const [id, action, sub] = parts;
    if (!id) {
      if (req.method === "GET") {
        const all = await store.list();
        return json(res, 200, { worlds: all.map((w) => ({ ...summaryOf(upgradeWorld(w)), status: stateOf(w) })), writing: running() });
      }
      if (req.method === "POST") {
        const input = await body(req, res);
        if (!input) return;
        if (!claude.version()) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
        if (running()) return json(res, 409, { error: "Another world is being written.", code: "busy", id: running() });
        const world = newWorld({ text: input.text, idea: input.idea, ingredients: input.ingredients, play: input.play, lead: input.lead, settings: input.settings, style: input.style });
        // What the drafts for this world cost counts towards writing it.
        if (drafts.has(input.draft)) { const { limits, ...figures } = drafts.get(input.draft); world.drafted = figures; drafts.delete(input.draft); }
        await store.save(world);
        startJob(world);
        return json(res, 201, { id: world.id });
      }
      return json(res, 405, { error: "method not allowed" });
    }

    const world = await store.load(id);
    if (!world) return json(res, 404, { error: "no such world" });
    upgradeWorld(world);

    if (!action && req.method === "GET") {
      const wanted = url.searchParams.get("view");
      const view = wanted === "full" ? fullView(world) : playerView(world, { common: wanted === "common" });
      return json(res, 200, { ...view, status: stateOf(world) });
    }
    if (!action && req.method === "DELETE") {
      jobs.get(id)?.controller.abort();
      return json(res, 200, { ok: await store.trash(id) });
    }
    if (action === "desk" && req.method === "GET") return json(res, 200, await store.loadDesk(id));
    if (action === "desk" && req.method === "PUT") {
      const desk = await body(req, res);
      if (!desk) return;
      if (typeof desk !== "object" || Array.isArray(desk) || JSON.stringify(desk).length > 256 * 1024) return json(res, 400, { error: "a JSON object of at most 256 KB" });
      await store.saveDesk(id, desk);
      return json(res, 200, { ok: true });
    }
    if (action === "lead" && req.method === "PUT") {
      const input = await body(req, res);
      if (!input) return;
      if (playing.has(world.id) || running() === world.id) return json(res, 409, { error: "This world is busy.", code: "busy" });
      playing.add(world.id);
      try {
        const fresh = upgradeWorld(await store.load(id));
        const lead = setLead(fresh, input.lead);
        await store.save(fresh);
        return json(res, 200, { ok: true, lead });
      } finally {
        playing.delete(world.id);
      }
    }
    if (action === "style" && req.method === "PUT") {
      const input = await body(req, res);
      if (!input) return;
      if (playing.has(world.id) || running() === world.id) return json(res, 409, { error: "This world is busy.", code: "busy" });
      // Under the same lock as a turn, so that a turn never saves over it.
      playing.add(world.id);
      try {
        const fresh = upgradeWorld(await store.load(id));
        const style = setStyle(fresh, input.style);
        await store.save(fresh);
        return json(res, 200, { ok: true, style });
      } finally {
        playing.delete(world.id);
      }
    }
    if (action === "game" && sub === "sheet" && req.method === "POST") {
      const input = await body(req, res);
      if (!input) return;
      if (!claude.version()) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
      if (playing.has(world.id) || running() === world.id) return json(res, 409, { error: "This world is busy.", code: "busy" });
      playing.add(world.id);
      try {
        return json(res, 200, { sheet: await play.sheet(world, input) });
      } catch (err) {
        return json(res, err?.code && err.code !== "failed" ? 409 : 502, { error: String(err?.message || err).slice(0, 600), code: err?.code || "failed", limits: err?.limits });
      } finally {
        playing.delete(world.id);
      }
    }
    if (action === "game" && req.method === "POST") {
      if (!sub) return turn(req, res, id, (w, input, emit) => play.begin(w, input, emit));
      if (sub === "act") return turn(req, res, id, (w, input, emit) => play.act(w, input.text, emit, { travel: typeof input.travel === "string" ? input.travel : null }));
      if (sub === "answer") return turn(req, res, id, (w, input, emit) => play.answer(w, input, emit));
      if (sub === "continue") return turn(req, res, id, (w, input, emit) => play.resume(w, emit));
    }
    if (action === "events" && req.method === "GET") return streamEvents(req, res, world);
    if (action === "stop" && req.method === "POST") {
      jobs.get(id)?.controller.abort();
      return json(res, 200, { ok: true });
    }
    if (action === "upgrade" && req.method === "POST") {
      if (!claude.version()) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
      await settling.get(id)?.catch(() => {});
      if (playing.has(id) || running() === id) return json(res, 409, { error: "This world is busy.", code: "busy" });
      // Under the same lock as a turn: nothing plays while the world is being added to.
      playing.add(id);
      try {
        const fresh = upgradeWorld(await store.load(id));
        const result = await bringUpToDate(fresh, { ask: claude.ask, save: store.save, backup: store.backup, writer: writers.people });
        return json(res, 200, { ok: true, ...result, words: summaryWords(result.added), world: { ...playerView(fresh), status: stateOf(fresh) } });
      } catch (err) {
        return json(res, err?.code && !["failed", "shape"].includes(err.code) ? 409 : 502, { error: String(err?.message || err).slice(0, 600), code: err?.code || "failed", limits: err?.limits });
      } finally {
        playing.delete(id);
      }
    }
    if (action === "resume" && req.method === "POST") {
      if (world.status === "ready") return json(res, 200, { ok: true });
      if (running() === id) return json(res, 200, { ok: true });
      if (running()) return json(res, 409, { error: "Another world is being written.", code: "busy", id: running() });
      if (!claude.version()) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
      startJob(world);
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: "unknown endpoint" });
  }

  async function handle(req, res) {
    if (!fromThisComputer(req)) return json(res, 403, { error: "This server only answers pages opened on this computer." });
    const url = new URL(req.url, origins[0]);
    const parts = url.pathname.split("/").filter(Boolean);

    if (parts[0] === "api") {
      const [, name, ...rest] = parts;
      if (name === "health" && req.method === "GET") {
        return json(res, 200, { ok: !!claude.version(), cli: claude.version(), model, effort, models: MODELS, efforts: EFFORTS, saves: store.dir, writers });
      }
      if (name === "ask" && req.method === "POST") return ask(req, res);
      if (name === "draft" && req.method === "POST") return draft(req, res);
      if (name === "ingredients" && req.method === "GET") {
        const count = Math.min(5, Math.max(1, Number(url.searchParams.get("count")) || 3));
        const without = (url.searchParams.get("without") || "").split("|").filter(Boolean);
        return json(res, 200, { ingredients: drawIngredients(count, without) });
      }
      if (name === "wishes" && req.method === "GET") return json(res, 200, { wishes: await store.wishes() });
      if (name === "wishes" && req.method === "POST") {
        const input = await body(req, res);
        if (!input) return;
        const wish = { kind: input.kind === "look" ? "look" : "show", name: slug(input.name), world: slug(input.world), rule: slug(input.rule) };
        if (!wish.name) return json(res, 400, { error: "name missing" });
        await store.wish(wish);
        return json(res, 200, { ok: true });
      }
      if (name === "worlds") return worlds(req, res, rest, url);
      return json(res, 404, { error: "unknown endpoint" });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "method not allowed" });
    return serveFile(res, url.pathname);
  }

  return {
    handle: (req, res) => handle(req, res).catch((err) => { if (!res.headersSent) json(res, 500, { error: String(err?.message || err) }); else res.end(); }),
    /** Stops whatever is being written, e.g. when the server shuts down. */
    stop: () => { shutdown.abort(); for (const job of jobs.values()) job.controller.abort(); },
  };
}
