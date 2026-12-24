#!/usr/bin/env node
// Kodex local server.
//
// Serves the pages in web/ on this computer only and lets them ask Claude through the
// Claude Code command line, which is signed in with your own Claude account. No API key
// is used: an ANTHROPIC_API_KEY in the environment is deliberately not passed on, so a
// request can never be billed to an API account by accident.
//
// Start:  node server/kodex-server.mjs      (or: npm start; add --open to open the browser)
// Options (environment variables):
//   PORT           port to listen on (default 5633)
//   KODEX_MODEL    default model: sonnet, opus or haiku (default sonnet)
//   KODEX_EFFORT   default effort: low, medium or high (default low)
//   KODEX_CLAUDE   full path to the claude program, if it is not found by itself

import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "web");
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 5633;
const MODELS = ["sonnet", "opus", "haiku"];
const EFFORTS = ["low", "medium", "high"];
const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const MODEL = pick(process.env.KODEX_MODEL, MODELS, "sonnet");
const EFFORT = pick(process.env.KODEX_EFFORT, EFFORTS, "low");
const MAX_BODY = 4 * 1024 * 1024;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

// ---- Finding Claude Code -------------------------------------------------------------

/** Windows installs from npm are .cmd files, which only run through a shell. */
const needsShell = (cmd) => process.platform === "win32" && /\.(cmd|bat)$/i.test(cmd);
const quoted = (s) => `"${s}"`;

function findClaude() {
  const exe = process.platform === "win32" ? "claude.exe" : "claude";
  const candidates = [process.env.KODEX_CLAUDE, "claude", path.join(os.homedir(), ".local", "bin", exe)];
  if (process.platform === "win32") {
    // A window opened before the install does not know the new search path yet, so the
    // folder winget installs into is tried directly as well.
    const local = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    candidates.push(path.join(local, "Microsoft", "WinGet", "Packages", "Anthropic.ClaudeCode_Microsoft.Winget.Source_8wekyb3d8bbwe", exe), "claude.cmd");
  }
  for (const cmd of candidates.filter(Boolean)) {
    const shell = needsShell(cmd);
    const run = spawnSync(shell ? quoted(cmd) : cmd, ["--version"], { encoding: "utf8", shell, windowsHide: true, timeout: 20000 });
    if (run.status === 0) return { cmd, shell, version: run.stdout.trim() };
  }
  return null;
}

let cli = findClaude();

// ---- Asking Claude -------------------------------------------------------------------

/**
 * Runs one request through `claude -p` and reports text as it is written.
 * `send` receives plain objects: {t:"delta",text} while writing, then {t:"done",...} or
 * {t:"error",message}. Returns a function that stops the request.
 */
function ask({ system, prompt, model, effort }, send) {
  let child = null;
  let stopped = false;
  let finished = false;
  const finish = (event) => {
    if (finished) return;
    finished = true;
    send(event);
  };

  (async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "kodex-"));
    try {
      // The system prompt travels in a file and the request on standard input, so no
      // story text ever has to survive command-line quoting.
      const systemFile = path.join(dir, "system.txt");
      await writeFile(systemFile, system);
      const empty = cli.shell ? '""' : "";
      const args = [
        "-p", "--model", model, "--effort", effort,
        "--tools", empty, // no tools: the narrator only writes
        "--system-prompt-file", cli.shell ? quoted(systemFile) : systemFile,
        "--strict-mcp-config", "--setting-sources", empty, "--no-session-persistence",
        "--output-format", "stream-json", "--include-partial-messages", "--verbose",
      ];
      const env = { ...process.env };
      for (const key of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL"]) delete env[key];

      const started = Date.now();
      const info = { model: null, viaApiKey: null, limits: null, firstTextMs: null };
      let streamed = "";
      let stderr = "";
      let result = null;

      await new Promise((resolve) => {
        child = spawn(cli.shell ? quoted(cli.cmd) : cli.cmd, args, { cwd: dir, env, shell: cli.shell, windowsHide: true });
        if (stopped) child.kill();
        child.on("error", (err) => { stderr += String(err.message || err); resolve(); });
        child.on("close", resolve);
        child.stderr.on("data", (chunk) => { stderr = (stderr + chunk).slice(-4000); });
        child.stdin.on("error", () => {});
        child.stdin.end(prompt);

        let buffer = "";
        child.stdout.setEncoding("utf8");
        child.stdout.on("data", (chunk) => {
          buffer += chunk;
          let nl;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line.startsWith("{")) continue;
            let msg;
            try { msg = JSON.parse(line); } catch { continue; }
            if (msg.type === "system" && msg.subtype === "init") {
              info.model = msg.model || null;
              info.viaApiKey = msg.apiKeySource ? msg.apiKeySource !== "none" : null;
            } else if (msg.type === "stream_event" && msg.event?.delta?.type === "text_delta") {
              const text = msg.event.delta.text || "";
              if (!text) continue;
              if (info.firstTextMs === null) info.firstTextMs = Date.now() - started;
              streamed += text;
              if (!finished) send({ t: "delta", text });
            } else if (msg.type === "rate_limit_event") {
              const windows = msg.rate_limit_info?.unifiedWindows || {};
              info.limits = {
                status: msg.rate_limit_info?.status ?? null,
                fiveHour: windows.five_hour?.utilization ?? null,
                fiveHourResetsAt: windows.five_hour?.resetsAt ?? null,
                week: windows.seven_day?.utilization ?? null,
                weekResetsAt: windows.seven_day?.resetsAt ?? null,
              };
            } else if (msg.type === "result") {
              result = msg;
            }
          }
        });
      });

      if (stopped) return finish({ t: "error", code: "stopped", message: "Stopped." });
      if (!result || result.is_error) {
        const said = typeof result?.result === "string" ? result.result : "";
        const message = said || stderr.trim() || "Claude Code ended without an answer.";
        const code = /log ?in|credential|authenticat|api key/i.test(message) ? "login" : /limit/i.test(message) ? "limit" : "failed";
        return finish({ t: "error", code, message: message.slice(0, 600), limits: info.limits });
      }
      // Without partial messages (older CLI) the text only arrives with the result.
      if (!streamed && typeof result.result === "string") send({ t: "delta", text: result.result });
      finish({
        t: "done",
        model: info.model,
        viaApiKey: info.viaApiKey,
        limits: info.limits,
        firstTextMs: info.firstTextMs,
        totalMs: Date.now() - started,
        tokens: {
          input: (result.usage?.input_tokens || 0) + (result.usage?.cache_creation_input_tokens || 0) + (result.usage?.cache_read_input_tokens || 0),
          cached: result.usage?.cache_read_input_tokens || 0,
          output: result.usage?.output_tokens || 0,
        },
        listPriceUsd: typeof result.total_cost_usd === "number" ? result.total_cost_usd : null,
      });
    } catch (err) {
      finish({ t: "error", code: "failed", message: String(err?.message || err) });
    } finally {
      rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  })();

  return () => { stopped = true; child?.kill(); };
}

// ---- HTTP ----------------------------------------------------------------------------

const origins = [`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`];
/** Only this computer's own browser pages may use the server (and with it, your plan). */
const fromThisComputer = (req) =>
  origins.some((o) => o.endsWith("//" + req.headers.host)) && (!req.headers.origin || origins.includes(req.headers.origin));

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
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); } catch (err) { reject(err); } });
    req.on("error", reject);
  });
}

async function serveFile(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch { return json(res, 400, { error: "bad path" }); }
  const file = path.join(WEB, rel.endsWith("/") ? rel + "index.html" : rel);
  if (file !== WEB && !file.startsWith(WEB + path.sep)) return json(res, 403, { error: "forbidden" });
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return json(res, 404, { error: "not found" });
  res.writeHead(200, { "content-type": (TYPES[path.extname(file).toLowerCase()] || "application/octet-stream") + "; charset=utf-8", "cache-control": "no-store" });
  createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  if (!fromThisComputer(req)) return json(res, 403, { error: "This server only answers pages opened on this computer." });
  const { pathname } = new URL(req.url, origins[0]);

  if (pathname === "/api/health" && req.method === "GET") {
    cli ||= findClaude();
    return json(res, 200, { ok: !!cli, cli: cli?.version || null, model: MODEL, effort: EFFORT, models: MODELS, efforts: EFFORTS });
  }

  if (pathname === "/api/ask" && req.method === "POST") {
    if (!/^application\/json\b/i.test(req.headers["content-type"] || "")) return json(res, 415, { error: "json only" });
    cli ||= findClaude();
    if (!cli) return json(res, 503, { error: "Claude Code was not found on this computer.", code: "no-cli" });
    let body;
    try { body = await readJson(req); } catch { return json(res, 400, { error: "bad request" }); }
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    if (!prompt.trim()) return json(res, 400, { error: "prompt missing" });
    const request = {
      prompt,
      system: typeof body.system === "string" && body.system.trim() ? body.system : "You are a helpful narrator.",
      model: pick(body.model, MODELS, MODEL),
      effort: pick(body.effort, EFFORTS, EFFORT),
    };
    res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" });
    let ended = false;
    const stop = ask(request, (event) => {
      if (ended) return;
      res.write(JSON.stringify(event) + "\n");
      if (event.t !== "delta") { ended = true; res.end(); }
    });
    res.on("close", () => { if (!ended) { ended = true; stop(); } });
    return;
  }

  if (pathname.startsWith("/api/")) return json(res, 404, { error: "unknown endpoint" });
  if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "method not allowed" });
  return serveFile(req, res, pathname);
});

server.on("error", (err) => {
  console.error(err.code === "EADDRINUSE" ? `Port ${PORT} is already in use. Start with another one, e.g. PORT=5634.` : err.message);
  process.exit(1);
});

/** Opens the page in the default browser. If that fails, you open it yourself. */
function openBrowser(url) {
  const [cmd, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: true }).on("error", () => {}).unref();
}

server.listen(PORT, HOST, () => {
  if (process.argv.includes("--open")) openBrowser(`http://localhost:${PORT}`);
  console.log(`\n  Kodex läuft:  http://localhost:${PORT}\n`);
  console.log(cli ? `  Erzähler:     ${cli.version}, Modell ${MODEL}, über dein Claude-Konto` : "  Erzähler:     Claude Code wurde nicht gefunden. Installiere es und melde dich mit `claude` an.");
  console.log("  Beenden:      Strg+C\n");
});
