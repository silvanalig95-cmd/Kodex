// Asking Claude through the Claude Code command line.
//
// Claude Code is signed in with your own Claude account, so requests run on your plan.
// No API key is used: an ANTHROPIC_API_KEY in the environment is deliberately not passed
// on, so a request can never be billed to an API account by accident.

import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const MODELS = ["sonnet", "opus", "haiku"];
export const EFFORTS = ["low", "medium", "high"];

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

/** An error from a request, with a short code the interface can explain. */
export class AskError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    Object.assign(this, extra);
  }
}

/**
 * The narrator's line to Claude. `ask(request, onText)` resolves with the whole text and
 * some figures about the request, or rejects with an AskError. `request.signal` stops it.
 */
export function createClaude() {
  let cli = findClaude();
  const find = () => (cli ||= findClaude());

  async function ask({ system, prompt, model = "sonnet", effort = "low", signal }, onText = () => {}) {
    if (!find()) throw new AskError("no-cli", "Claude Code was not found on this computer.");
    if (signal?.aborted) throw new AskError("stopped", "Stopped.");
    const dir = await mkdtemp(path.join(os.tmpdir(), "kodex-"));
    let child = null;
    const stop = () => child?.kill();
    signal?.addEventListener("abort", stop);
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
      let text = "";
      let stderr = "";
      let result = null;

      await new Promise((resolve) => {
        child = spawn(cli.shell ? quoted(cli.cmd) : cli.cmd, args, { cwd: dir, env, shell: cli.shell, windowsHide: true });
        if (signal?.aborted) child.kill();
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
              const piece = msg.event.delta.text || "";
              if (!piece) continue;
              if (info.firstTextMs === null) info.firstTextMs = Date.now() - started;
              text += piece;
              onText(piece);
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

      if (signal?.aborted) throw new AskError("stopped", "Stopped.");
      if (!result || result.is_error) {
        const said = typeof result?.result === "string" ? result.result : "";
        const message = said || stderr.trim() || "Claude Code ended without an answer.";
        const code = /log ?in|credential|authenticat|api key/i.test(message) ? "login" : /limit/i.test(message) ? "limit" : "failed";
        throw new AskError(code, message.slice(0, 600), { limits: info.limits });
      }
      // Without partial messages (older CLI) the text only arrives with the result.
      if (!text && typeof result.result === "string") {
        text = result.result;
        onText(text);
      }
      return {
        text,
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
      };
    } finally {
      signal?.removeEventListener("abort", stop);
      rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }

  return { ask, version: () => find()?.version || null };
}
