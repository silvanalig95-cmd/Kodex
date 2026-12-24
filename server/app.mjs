// What the local server answers: the pages in web/, and the game's own endpoints.
//
//   GET    /api/health                  is Claude Code there, where are the saves
//   POST   /api/ask                     one free request (the connection test page)
//   GET    /api/ingredients             cards drawn at random for a new world
//   GET    /api/worlds                  the library
//   POST   /api/worlds                  start writing a new world
//   GET    /api/worlds/:id              a world, as the player may see it (?view=full: all of it)
//   GET    /api/worlds/:id/events       news while a world is being written (server-sent events)
//   POST   /api/worlds/:id/resume       continue a world that was interrupted
//   POST   /api/worlds/:id/stop         stop writing; what is finished stays
//   DELETE /api/worlds/:id              move a world to the trash folder

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { STAGES } from "../web/js/vocab.js";
import { EFFORTS, MODELS } from "./claude.mjs";
import { drawIngredients } from "./ingredients.mjs";
import { fullView, newWorld, playerView, summaryOf } from "./world.mjs";
import { resetStage, WRITERS, writeWorld } from "./worldgen.mjs";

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
export function createApp({ claude, store, webDir, port, model = "sonnet", effort = "low", writers = WRITERS }) {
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
    const [id, action] = parts;
    if (!id) {
      if (req.method === "GET") {
        const all = await store.list();
        return json(res, 200, { worlds: all.map((w) => ({ ...summaryOf(w), status: stateOf(w) })), writing: running() });
      }
      if (req.method === "POST") {
        const input = await body(req, res);
        if (!input) return;
        if (!claude.version()) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
        if (running()) return json(res, 409, { error: "Another world is being written.", code: "busy", id: running() });
        const world = newWorld({ text: input.text, ingredients: input.ingredients });
        await store.save(world);
        startJob(world);
        return json(res, 201, { id: world.id });
      }
      return json(res, 405, { error: "method not allowed" });
    }

    const world = await store.load(id);
    if (!world) return json(res, 404, { error: "no such world" });

    if (!action && req.method === "GET") {
      const view = url.searchParams.get("view") === "full" ? fullView(world) : playerView(world);
      return json(res, 200, { ...view, status: stateOf(world) });
    }
    if (!action && req.method === "DELETE") {
      jobs.get(id)?.controller.abort();
      return json(res, 200, { ok: await store.trash(id) });
    }
    if (action === "events" && req.method === "GET") return streamEvents(req, res, world);
    if (action === "stop" && req.method === "POST") {
      jobs.get(id)?.controller.abort();
      return json(res, 200, { ok: true });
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
      if (name === "ingredients" && req.method === "GET") {
        const count = Math.min(5, Math.max(1, Number(url.searchParams.get("count")) || 3));
        const without = (url.searchParams.get("without") || "").split("|").filter(Boolean);
        return json(res, 200, { ingredients: drawIngredients(count, without) });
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
    stop: () => { for (const job of jobs.values()) job.controller.abort(); },
  };
}
