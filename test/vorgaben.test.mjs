// What a player may fix before a world and before a figure: the commission written out from a
// few words, how strongly the story leads, and wishes in groups. All of it is optional, and
// what was wished reaches every stage of the builder and the narrator.

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createApp } from "../server/app.mjs";
import { startGame } from "../server/game.mjs";
import { openingTask, renderWorld, sheetPrompt, stepPrompt } from "../server/narrate.mjs";
import { calendarPrompt, cleanDraft, draftPrompt, groundPrompt, peoplePrompt, premisePrompt, rulesPrompt, truthPrompt } from "../server/prompts.mjs";
import { createStore } from "../server/store.mjs";
import { usageView } from "../server/usage.mjs";
import { addEntry, addRole, fullView, leadOf, LEADS, newWorld, normalizePremise, normalizeRules, normalizeTruth, playerView, setLead, settleLinks } from "../server/world.mjs";

const PREMISE = {
  title: "Probewelt", tagline: "Zum Prüfen.", pitch: "Ein Tal, ein Dorf, ein Haus.", tone: "Knapp.", naming: "Schlicht.",
  scale: { space: "ein Tal", time: "drei Tage" },
  time: { unit: "Tag", unitPlural: "Tage", horizon: 5, start: "am Morgen", lasts: "1 Tag" },
  pressure: { name: "Der Winter", text: "Er kommt." },
};

function makeWorld(seed = {}, premise = {}) {
  const world = newWorld({ text: "Probe", ...seed });
  world.premise = normalizePremise({ ...PREMISE, ...premise });
  const { truth, threads } = normalizeTruth({ backstory: "Vorgeschichte.", secrets: [1, 2, 3].map((n) => ({ text: `Geheimnis ${n}`, clues: ["Spur"] })), threads: [{ id: "winter", title: "Der Winter", question: "Kommt er?", known: true }] });
  world.truth = truth;
  world.threads = threads;
  addEntry(world, { id: "haus", kind: "orte", name: "Haus", summary: "Ein Haus.", known: true, size: "gebaeude", facts: [] }, "ground");
  addRole(world, { id: "gast", name: "Ein Gast", text: "Du kommst im Dorf an.", place: "haus" });
  normalizeRules(world, { traits: [{ id: "geld", name: "Geld", form: "vorrat", min: 0, max: 100, start: 10, text: "Münzen." }], rules: [{ id: "probe", name: "Probe", when: "immer", how: "W20", outcomes: ["geht", "geht nicht"], general: true }] });
  settleLinks(world);
  world.status = "ready";
  return world;
}

test("a new world keeps the lead, the few words behind a draft and wishes in groups", () => {
  const { seed } = newWorld({
    text: "x".repeat(7000), idea: "Etwas am Meer", lead: "eher-offen",
    settings: [{ label: "Grösse", value: "ein Dorf", group: "welt" }, { label: "Würfel", value: "selten", group: "spiel" }, { label: "Eigenes", value: "ja", group: "erfunden" }, { label: "", value: "leer" }],
  });
  assert.equal(seed.text.length, 6000, "a commission may be long, within a bound");
  assert.equal(seed.idea, "Etwas am Meer");
  assert.equal(seed.lead, "eher-offen");
  assert.deepEqual(seed.settings, [{ label: "Grösse", value: "ein Dorf", group: "welt" }, { label: "Würfel", value: "selten", group: "spiel" }, { label: "Eigenes", value: "ja" }]);
  assert.equal(newWorld({ lead: "irgendwie" }).seed.lead, "", "an unknown lead is left open");
  assert.equal(newWorld({ settings: Array.from({ length: 60 }, (_, i) => ({ label: `L${i}`, value: "v" })) }).seed.settings.length, 40);
});

test("the lead tells the premise, the truth and the calendar how the story is to be built", () => {
  const open = makeWorld({ lead: "offen" });
  assert.match(premisePrompt({ seed: open.seed, others: [] }), /## Führung\n[\s\S]*Offene Welt\. Es gibt keine Hauptgeschichte/);
  assert.match(truthPrompt(open), /## Führung\n[\s\S]*fünf bis acht Fragen von ähnlichem Gewicht/);
  assert.match(calendarPrompt(open), /## Führung\n[\s\S]*Die Einstiege geben der Figur einen Platz in der Welt, keinen Auftrag/);
  const led = makeWorld({ lead: "gefuehrt" });
  assert.match(truthPrompt(led), /drei bis fünf Etappen der Handlung/);
  assert.match(calendarPrompt(led), /Jeder Einstieg beginnt mitten in der ersten Etappe/);
  const none = makeWorld();
  for (const prompt of [premisePrompt({ seed: none.seed, others: [] }), truthPrompt(none), calendarPrompt(none)]) assert.ok(!prompt.includes("## Führung"), "left open, nothing is said");
});

test("an open world may have more open questions than a led one", () => {
  const { threads } = normalizeTruth({ backstory: "V.", secrets: [1, 2, 3].map((n) => ({ text: `G${n}`, clues: ["Spur"] })), threads: Array.from({ length: 10 }, (_, i) => ({ id: `f${i}`, title: `Faden ${i}`, question: "Was?" })) });
  assert.equal(threads.length, 8);
});

test("what the player wished reaches every stage that it concerns, and only that", () => {
  const world = makeWorld({ text: "Eine Küste, eher still.", settings: [
    { label: "Schauplatz", value: "Küste", group: "welt" }, { label: "Schwerpunkt", value: "Rätsel", group: "geschichte" },
    { label: "Würfel", value: "selten", group: "spiel" }, { label: "Ausgangslage", value: "mit Schulden", group: "figur" }, { label: "Eigenes", value: "Nebel" },
  ] });
  const block = (prompt) => /## Was die Spielerin vorab gewünscht hat\n([\s\S]*?)\n\n/.exec(prompt)?.[1] || "";
  const kinds = world.premise.kinds;
  const truth = block(truthPrompt(world));
  assert.match(truth, /Eine Küste, eher still\./);
  assert.match(truth, /- Schauplatz: Küste/);
  assert.match(truth, /- Schwerpunkt: Rätsel/);
  assert.match(truth, /- Eigenes: Nebel/, "a wish without a group concerns every stage");
  assert.ok(!truth.includes("Würfel") && !truth.includes("Ausgangslage"));
  const ground = block(groundPrompt(world, kinds));
  assert.ok(ground.includes("- Schauplatz: Küste") && !ground.includes("Schwerpunkt"));
  assert.ok(block(peoplePrompt(world, kinds, [])).includes("- Schwerpunkt: Rätsel"));
  const calendar = block(calendarPrompt(world));
  assert.ok(calendar.includes("- Ausgangslage: mit Schulden") && !calendar.includes("Schauplatz"));
  const rules = block(rulesPrompt(world));
  assert.ok(rules.includes("- Würfel: selten") && rules.includes("- Ausgangslage: mit Schulden") && !rules.includes("Schwerpunkt"));
  const bare = newWorld({});
  bare.premise = world.premise;
  assert.ok(!truthPrompt(bare).includes("vorab gewünscht"), "nothing wished, nothing said");
});

test("the task for a draft carries what was typed and set, and asks for no secrets and no borrowed names", () => {
  const { seed } = newWorld({ text: "Etwas wie Der Dunkle Turm.", play: "classic", lead: "eher-gefuehrt", style: "trocken", settings: [{ label: "Grösse", value: "ein ganzes Land", group: "welt" }], ingredients: [{ category: "Ort", text: "ein Bahnhof" }] });
  const prompt = draftPrompt({ seed });
  assert.match(prompt, /^# Aufgabe: der Auftrag für eine neue Welt/);
  assert.match(prompt, /## Was die Spielerin geschrieben hat\nEtwas wie Der Dunkle Turm\./);
  assert.match(prompt, /- Grösse: ein ganzes Land/);
  assert.match(prompt, /- Regelbasis: vertraut/);
  assert.match(prompt, /- Führung: Eher geführte Geschichte/);
  assert.match(prompt, /- Erzählstil: trocken/);
  assert.match(prompt, /- Ort: ein Bahnhof/);
  assert.match(prompt, /Keine Geheimnisse\./);
  assert.match(prompt, /Übernimm daraus keine Namen, Figuren, Orte, eigenen Begriffe und keine Handlung/);
  assert.ok(!prompt.includes("## Dein bisheriger Auftrag"));
  const again = draftPrompt({ seed, previous: "Welt: Ein Tal.", note: "mehr Reise" });
  assert.match(again, /## Dein bisheriger Auftrag\nWelt: Ein Tal\.\n\n## Was die Spielerin daran anders haben will\nmehr Reise/);
  assert.equal(cleanDraft("```\n## Welt: x\n\n\n\n**Stimmung:** y\n```"), "Welt: x\n\nStimmung: y");
});

test("the narrator leads as the player chose, and the choice can change during a game", () => {
  const world = makeWorld({ lead: "offen" });
  startGame(world, { role: "gast", name: "Lea" });
  const turn = () => stepPrompt(world, "Die Spielerin schreibt:\n„Ich sehe mich um.“");
  assert.equal(leadOf(world), "offen");
  assert.match(turn(), /Führung, von der Spielerin gewählt: offene Welt\. Es gibt keine Hauptgeschichte/);
  assert.equal(setLead(world, "gefuehrt"), "gefuehrt");
  assert.match(turn(), /Führung, von der Spielerin gewählt: geführte Geschichte\./);
  assert.equal(world.seed.lead, "offen", "what the world was commissioned with stays on record");
  assert.equal(playerView(world).lead, "gefuehrt");
  assert.equal(fullView(world).lead, "gefuehrt");
  assert.equal(setLead(world, "unsinn"), "");
  assert.ok(!turn().includes("Führung, von der Spielerin gewählt"), "left open: the narrator leads as the world is written");
  assert.equal(LEADS.length, 5);
});

test("what the player ruled out stands in the narrator's world text", () => {
  const world = makeWorld({}, { avoid: "Keine Spinnen." });
  assert.match(renderWorld(world), /Kommt in dieser Geschichte nicht vor, auf Wunsch der Spielerin: Keine Spinnen\./);
  assert.ok(!renderWorld(makeWorld()).includes("Kommt in dieser Geschichte nicht vor"));
});

test("wishes for the figure are kept with the game and reach the questions and the opening", () => {
  const world = makeWorld();
  const wishes = [{ label: "Furcht", value: "Wasser" }, { label: "Besitz", value: "ein Brief" }, { label: "", value: "leer" }];
  const role = world.roles.find((r) => r.id === "gast");
  assert.match(sheetPrompt(world, role, { text: "", knowledge: "little", wishes: wishes.slice(0, 2) }), /Das hat sie über ihre Figur schon festgelegt\.[\s\S]*- Furcht: Wasser\n- Besitz: ein Brief/);
  assert.ok(!sheetPrompt(world, role, { text: "", knowledge: "little" }).includes("schon festgelegt"));
  const g = startGame(world, { role: "gast", name: "Lea", wishes });
  assert.deepEqual(g.wishes, [{ label: "Furcht", value: "Wasser" }, { label: "Besitz", value: "ein Brief" }]);
  const opening = openingTask(world, role);
  assert.match(opening, /Das wünscht sich die Spielerin ausserdem für ihre Figur\.[\s\S]*- Furcht: Wasser\n- Besitz: ein Brief/);
  assert.match(opening, /je Wunsch der Spielerin zur Figur eine Tatsache/);
  const plain = makeWorld();
  startGame(plain, { role: "gast", name: "Lea" });
  assert.ok(!openingTask(plain, plain.roles[0]).includes("wünscht sich die Spielerin ausserdem"));
});

// ---- Over the wire ---------------------------------------------------------------------------

let dir, server, base, store, asked;

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "kodex-vorgaben-"));
  store = createStore(dir);
  asked = [];
  // Writes drafts and nothing else: a world asked of it fails at its first stage.
  const claude = {
    version: () => "fake 1.0",
    async ask({ system, prompt, model, effort }) {
      asked.push({ system, prompt, model, effort });
      if (!prompt.startsWith("# Aufgabe: der Auftrag für eine neue Welt")) throw Object.assign(new Error("not in this test"), { code: "failed" });
      return { text: `Welt: Entwurf ${asked.length}.\n\nStimmung: still.`, model: "fake", limits: null, totalMs: 7, tokens: { input: 900, cached: 0, output: 300 }, listPriceUsd: 0.01 };
    },
  };
  server = http.createServer((req, res) => app.handle(req, res));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  base = `http://127.0.0.1:${port}`;
  const app = createApp({ claude, store, webDir: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "web"), port });
});

after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

const send = (url, body = {}, method = "POST") => fetch(base + url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("a draft is written without a world, and what it cost counts towards the world built from it", async () => {
  const first = await (await send("/api/draft", { text: "Etwas am Meer", lead: "offen", settings: [{ label: "Grösse", value: "ein Dorf", group: "welt" }] })).json();
  assert.match(first.text, /^Welt: Entwurf 1\./);
  assert.ok(first.draft);
  assert.equal(asked[0].model, "opus");
  assert.match(asked[0].system, /Auftrag an den Weltenbauer/);
  assert.match(asked[0].prompt, /Etwas am Meer[\s\S]*- Grösse: ein Dorf[\s\S]*- Führung: Offene Welt/);
  assert.equal((await store.list()).length, 0, "no world yet");

  const second = await (await send("/api/draft", { text: "Etwas am Meer", previous: first.text, note: "mehr Reise", draft: first.draft })).json();
  assert.equal(second.draft, first.draft, "one tally for the drafts of one page");
  assert.match(asked[1].prompt, /## Dein bisheriger Auftrag\nWelt: Entwurf 1\.[\s\S]*mehr Reise/);

  const { id } = await (await send("/api/worlds", { text: second.text, idea: "Etwas am Meer", draft: second.draft, lead: "offen" })).json();
  let world;
  for (let i = 0; i < 100; i += 1) {
    world = await store.load(id);
    if (world.status === "failed") break;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.equal(world.status, "failed", "the stand-in writes no world");
  assert.equal(world.seed.text, second.text);
  assert.equal(world.seed.idea, "Etwas am Meer");
  assert.equal(world.drafted.requests, 2);
  assert.equal(world.drafted.inputTokens, 1800);
  const built = usageView(world).built;
  assert.ok(built.requests >= 2 && built.input >= 1800, "the drafts count as part of writing the world");

  const other = await (await send("/api/worlds", { text: "ohne Entwurf", draft: second.draft })).json();
  if (other.id) assert.equal((await store.load(other.id)).drafted, undefined, "a tally is spent once");
});

test("the lead of a world can be changed over the wire", async () => {
  const world = makeWorld({ lead: "offen" });
  await store.save(world);
  const answer = await (await send(`/api/worlds/${world.id}/lead`, { lead: "eher-gefuehrt" }, "PUT")).json();
  assert.deepEqual(answer, { ok: true, lead: "eher-gefuehrt" });
  assert.equal((await store.load(world.id)).lead, "eher-gefuehrt");
  assert.equal((await (await fetch(`${base}/api/worlds/${world.id}`)).json()).lead, "eher-gefuehrt");
  assert.deepEqual(await (await send(`/api/worlds/${world.id}/lead`, { lead: "quatsch" }, "PUT")).json(), { ok: true, lead: "" });
});
