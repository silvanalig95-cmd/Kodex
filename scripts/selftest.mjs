// Starts the Kodex server on a spare port and checks it from end to end, including one
// short real request to Claude. Exit code 0 means every check passed.
//
// Usage:  node scripts/selftest.mjs [path to kodex-server.mjs]      (or: npm run selftest)

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverFile = process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "server", "kodex-server.mjs");
const port = 5700 + Math.floor(Math.random() * 200);
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, [serverFile], { env: { ...process.env, PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"] });
let log = "";
child.stdout.on("data", (d) => { log += d; });
child.stderr.on("data", (d) => { log += d; });

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}${detail ? "  –  " + detail : ""}`);
};

try {
  let health = null;
  for (let i = 0; i < 50 && !health; i++) {
    await new Promise((r) => setTimeout(r, 200));
    health = await fetch(base + "/api/health").then((r) => r.json()).catch(() => null);
  }
  check("server starts", !!health, health ? `Node ${process.version} on ${process.platform}` : log.trim());
  if (health) {
    check("Claude Code is found", health.ok, health.cli || "not found");
    const page = await fetch(base + "/");
    check("page is served", page.status === 200 && (await page.text()).includes("Kodex"));
    const library = await fetch(base + "/api/worlds").then((r) => r.json()).catch(() => null);
    check("saved worlds can be read", Array.isArray(library?.worlds), health.saves || "");
    const foreign = await fetch(base + "/api/health", { headers: { origin: "https://example.com" } });
    check("pages from elsewhere are refused", foreign.status === 403, String(foreign.status));
    const outside = await Promise.all(["/..%2Fpackage.json", "/..%5Cpackage.json"].map((p) => fetch(base + p).then((r) => r.status)));
    check("files outside web/ stay private", outside.every((s) => s === 403 || s === 404), outside.join(", "));
    if (health.ok) {
      const res = await fetch(base + "/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ system: "Antworte mit genau einem kurzen deutschen Satz.", prompt: "Sag Hallo.", model: "haiku" }),
      });
      const events = (await res.text()).trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
      const last = events.at(-1) || {};
      const text = events.filter((e) => e.t === "delta").map((e) => e.text).join("");
      if (last.t === "done") check("Claude answers", text.length > 0, `${JSON.stringify(text)} via ${last.viaApiKey === false ? "account sign-in" : "API key"}, ${last.totalMs} ms`);
      else check("Claude answers", false, `${last.code || res.status}: ${last.message || last.error || "no answer"}`);
    }
  }
} catch (err) {
  check("self-test runs", false, String(err?.message || err));
} finally {
  child.kill();
}
process.exit(results.every(Boolean) ? 0 : 1);
