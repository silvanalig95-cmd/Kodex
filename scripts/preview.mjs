// Kodex without Claude: the real server and pages with a stand-in narrator, for looking at
// the pages and trying the table without spending anything. Nothing it tells is real.
//
//   node scripts/preview.mjs [--port 5640] [--saves <folder>] [--replay <world.json>] [--pace 20]
//
// Saved worlds are read from and written to the folder given (default: saves-vorschau/ next
// to this program's parent, which git ignores). A new world is "written" by reading back the
// world given with --replay, or else the first finished world in the folder.

import http from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../server/app.mjs";
import { createStore } from "../server/store.mjs";
import { createStandin } from "./standin.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const port = Number(arg("port", 5640));
const store = createStore(path.resolve(arg("saves", path.join(ROOT, "saves-vorschau"))));

let replay = null;
if (arg("replay")) replay = JSON.parse(readFileSync(path.resolve(arg("replay")), "utf8"));
else {
  for (const row of await store.list()) {
    const world = await store.load(row.id);
    if (world?.status === "ready" && world.rules?.length) { replay = world; break; }
  }
}

const app = createApp({ claude: createStandin({ replay, pace: Number(arg("pace", 20)) }), store, webDir: path.join(ROOT, "web"), port, ahead: true });
http.createServer(app.handle).listen(port, "127.0.0.1", () => {
  console.log(`\n  Kodex-Vorschau: http://localhost:${port}\n  Ersatz-Erzähler, keine Anfragen an Claude.\n  Spielstände: ${store.dir}\n  Neue Welten: ${replay ? `werden aus „${replay.premise?.title}“ nachgespielt` : "nicht möglich (keine fertige Welt zum Nachspielen)"}\n`);
});
