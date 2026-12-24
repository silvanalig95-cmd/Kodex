#!/usr/bin/env node
// Kodex local server.
//
// Serves the game on this computer only and lets it ask Claude through the Claude Code
// command line, which is signed in with your own Claude account. No API key is used.
//
// Start:  node server/kodex-server.mjs      (or: npm start; add --open to open the browser)
// Options (environment variables):
//   PORT           port to listen on (default 5633)
//   KODEX_SAVES    folder for saved worlds (default: saves/ next to this program)
//   KODEX_WORLD_MODEL  one model for every stage of writing a world: sonnet, opus or haiku
//                  (default: opus decides what the world is, sonnet fills it in)
//   KODEX_PLAY_MODEL   the narrator's model while playing: sonnet (default), opus or haiku
//   KODEX_PLAY_EFFORT  how long the narrator thinks per turn: low (default), medium or high
//   KODEX_AHEAD        "off" stops the narrator from writing ahead of the figure between turns
//   KODEX_MODEL    default model of the connection test: sonnet, opus or haiku (default sonnet)
//   KODEX_EFFORT   default effort of the connection test: low, medium or high (default low)
//   KODEX_CLAUDE   full path to the claude program, if it is not found by itself

import http from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.mjs";
import { PLAYERS } from "./turn.mjs";
import { createClaude, EFFORTS, MODELS } from "./claude.mjs";
import { createStore } from "./store.mjs";
import { WRITERS } from "./worldgen.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 5633;
const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

const claude = createClaude();
const store = createStore(path.resolve(process.env.KODEX_SAVES || path.join(ROOT, "saves")));
const worldModel = pick(process.env.KODEX_WORLD_MODEL, MODELS, null);
const writers = worldModel ? Object.fromEntries(Object.entries(WRITERS).map(([stage, w]) => [stage, { ...w, model: worldModel }])) : WRITERS;
const playModel = pick(process.env.KODEX_PLAY_MODEL, MODELS, null);
const playEffort = pick(process.env.KODEX_PLAY_EFFORT, EFFORTS, null);
const players = {
  ...PLAYERS,
  step: { model: playModel || PLAYERS.step.model, effort: playEffort || PLAYERS.step.effort },
  opening: { ...PLAYERS.opening, model: playModel || PLAYERS.opening.model },
  // The same model as the steps, so that the world text it already holds is reused.
  ahead: { ...PLAYERS.ahead, model: playModel || PLAYERS.ahead.model },
};
const app = createApp({
  writers,
  players,
  ahead: process.env.KODEX_AHEAD !== "off",
  claude,
  store,
  webDir: path.join(ROOT, "web"),
  port: PORT,
  model: pick(process.env.KODEX_MODEL, MODELS, "sonnet"),
  effort: pick(process.env.KODEX_EFFORT, EFFORTS, "low"),
});

const server = http.createServer(app.handle);

server.on("error", (err) => {
  console.error(err.code === "EADDRINUSE" ? `Port ${PORT} ist schon belegt. Läuft Kodex bereits? Sonst mit einem anderen Port starten, z. B. PORT=5634.` : err.message);
  process.exit(1);
});

/** Opens the page in the default browser. If that fails, you open it yourself. */
function openBrowser(url) {
  const [cmd, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: true }).on("error", () => {}).unref();
}

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { app.stop(); process.exit(0); });

server.listen(PORT, HOST, () => {
  if (process.argv.includes("--open")) openBrowser(`http://localhost:${PORT}`);
  console.log(`\n  Kodex läuft:   http://localhost:${PORT}\n`);
  console.log(claude.version() ? `  Erzähler:      ${claude.version()}, über dein Claude-Konto` : "  Erzähler:      Claude Code wurde nicht gefunden. Installiere es und melde dich mit `claude` an.");
  console.log(`  Spielstände:   ${store.dir}`);
  console.log("  Beenden:       Strg+C\n");
});
