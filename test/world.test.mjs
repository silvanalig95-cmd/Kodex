// Writes a small world with a stand-in for Claude and checks what the server does with it:
// what the player may see, what stays sealed, how links and ids are settled, and how an
// interrupted world continues. No request leaves this computer.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createApp } from "../server/app.mjs";
import { AskError } from "../server/claude.mjs";
import { drawIngredients } from "../server/ingredients.mjs";
import { createStore } from "../server/store.mjs";
import { slug } from "../server/world.mjs";
import { createLineReader, scanObjects } from "../server/worldgen.mjs";

// Everything hidden in the stand-in's world carries this word, so one search shows a leak.
const SECRET = "GEHEIM";

const PREMISE = {
  title: "Probewelt",
  tagline: "Ein Hafen, zwei Häuser, ein Brief.",
  pitch: "Eine kleine Welt für die Prüfung.",
  tone: "Knapp.",
  naming: "Norddeutsch.",
  scale: { space: "ein Hafen", time: "drei Tage" },
  time: { unit: "Tag", unitPlural: "Tage", horizon: 3, start: "Montagmorgen" },
  pressure: { name: "Die Flut", text: "Sie steigt." },
};

const TRUTH = {
  backstory: `${SECRET}: Anna hat den Brief versteckt.`,
  secrets: [
    { id: "brief", text: `${SECRET} Der Brief liegt im Keller.`, clues: [`${SECRET} Kellerschlüssel fehlt.`, `${SECRET} Staubspur.`] },
    { id: "schuld", text: `${SECRET} Anna hat Schulden.`, clues: [`${SECRET} Mahnung.`] },
    { id: "haus", text: `${SECRET} Das rote Haus gehört dem Lotsen.`, clues: [`${SECRET} Grundbuch.`] },
  ],
  threads: [
    { id: "flut", title: "Die Flut", question: "Hält der Deich?", stakes: "Der Hafen.", known: true, ends: ["ja", "nein", "halb"] },
    { id: "brief", title: `${SECRET} Der Brief`, question: `${SECRET}?`, stakes: `${SECRET}.`, known: false, ends: ["a", "b", "c"] },
  ],
};

// The id of the red house gives its secret away; the server must not pass it on.
const GROUND = [
  { type: "entry", id: "haus-des-lotsen-geheim", kind: "orte", name: "Das rote Haus", summary: "Ein Haus am Kai, bewohnt von [[anna-vogt|Anna Vogt]].", known: true, facts: [
    { text: "Es steht am Kai neben [[der-alte-brunnen|dem alten Brunnen]].", status: "fixed", known: true },
    { text: `${SECRET} Im Keller liegt [[der-brief|ein Brief]].`, status: "open", known: false },
    { text: "Vom Dach sieht man [[keller|etwas]].", status: "fixed", known: true },
  ] },
  { type: "entry", id: "keller", kind: "orte", name: `${SECRET} Keller`, summary: `${SECRET} Ein Keller.`, known: false, facts: [{ text: `${SECRET} Feucht.`, status: "fixed", known: true }] },
  { type: "entry", id: "der-brief", kind: "dinge", name: `${SECRET} Brief`, summary: `${SECRET} Ein Brief.`, known: false, facts: [] },
  // A kind of its own, declared in the line before its first entry.
  { type: "kind", id: "briefe", name: "Brief", plural: "Briefe", form: "thing", text: "Was geschrieben und verschickt wurde." },
  { type: "entry", id: "die-mahnung", kind: "briefe", name: "Die Mahnung", summary: "Ein Brief vom Amt.", known: true, facts: [{ text: "Sie hängt am Brett.", status: "fixed", known: true }] },
];
const PEOPLE = [
  { type: "entry", id: "anna-vogt", kind: "personen", name: "Anna Vogt", summary: "Die Hafenmeisterin.", known: true, facts: [
    { text: "Sie wohnt im [[haus-des-lotsen-geheim|roten Haus]].", status: "open", known: true },
    { text: `${SECRET} Sie hat Schulden.`, status: "fixed", known: false },
  ] },
];
const CALENDAR = [
  { type: "event", id: "flut", when: 2, title: "Die Flut kommt", text: "Das Wasser steigt am [[haus-des-lotsen-geheim|roten Haus]].", status: "scheduled", known: true },
  { type: "event", id: "fund", when: 1, title: `${SECRET} Fund`, text: `${SECRET} Jemand findet [[der-brief|den Brief]].`, status: "open", known: false },
  { type: "role", id: "gast", name: "Ein Gast", text: "Du kommst im [[haus-des-lotsen-geheim|roten Haus]] unter.", place: "haus-des-lotsen-geheim" },
];
const RULES = {
  traits: [
    { id: "mut", name: "Mut", form: "stufe", min: 0, max: 5, start: 2, who: "alle", text: "Wie viel jemand wagt." },
    { id: "ruf", name: "Ruf", form: "vorrat", min: 0, max: 10, start: 4, core: true, who: "die Spielfigur", text: "Was man von dir hält." },
    { id: "art", name: "Art", form: "merkmal", who: "Wesen", text: "Wovon ein Wesen ist." },
  ],
  rules: [
    { id: "wagnis", name: "Wagnis", general: true, known: true, when: "Wenn etwas ungewiss ist.", uses: ["mut"], how: "2W6 + Mut gegen 8.", outcomes: ["Es gelingt.", "Es misslingt und kostet etwas."] },
    { id: "nachtruf", name: "Nachtruf", known: false, when: "Nachts am Brunnen.", uses: [], how: "GEHEIM: Wer ruft, zieht eine von drei Antworten.", outcomes: ["Der Brunnen antwortet."] },
  ],
};
const lines = (items) => items.map((i) => JSON.stringify(i)).join("\n");

/** A stand-in for Claude that answers each stage from the lists above. */
function fakeClaude() {
  const asked = [];
  const state = { failPremiseOnce: false, holdAt: null };
  async function ask({ prompt, signal }, onText = () => {}) {
    const stage = /# Aufgabe: (.+)/.exec(prompt)?.[1].trim();
    asked.push(stage + (prompt.includes("konnte nicht übernommen werden") ? " (nochmal)" : ""));
    await new Promise((r) => setTimeout(r, 15));
    if (state.holdAt === stage) {
      if (!signal.aborted) await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
      throw new AskError("stopped", "Stopped.");
    }
    let text;
    if (stage === "die Prämisse") text = state.failPremiseOnce ? ((state.failPremiseOnce = false), "Gern! Hier ist {kaputt") : "```json\n" + JSON.stringify(PREMISE, null, 2) + "\n```";
    else if (stage === "die Geschichte") text = JSON.stringify(TRUTH);
    else if (stage === "Schauplätze und Dinge") text = lines(GROUND);
    else if (stage === "Leute und Gruppen") text = lines(PEOPLE) + "\n{nicht json}\n";
    else if (stage === "Kalender und Einstiege") text = lines(CALENDAR);
    else if (stage === "die Spielweise") text = JSON.stringify(RULES);
    else throw new Error("unexpected prompt: " + prompt.slice(0, 80));
    for (let i = 0; i < text.length; i += 37) onText(text.slice(i, i + 37)); // in pieces, as it arrives in real life
    return { text, model: "fake", viaApiKey: false, limits: null, firstTextMs: 1, totalMs: 2, tokens: { input: 1, cached: 0, output: 1 }, listPriceUsd: 0 };
  }
  return { ask, version: () => "fake 1.0", asked, state };
}

let dir, server, base, claude, store;

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "kodex-test-"));
  claude = fakeClaude();
  store = createStore(dir);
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

const get = (url) => fetch(base + url).then((r) => r.json());
const post = (url, body = {}) => fetch(base + url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** Reads a world's news until the server closes the stream. */
async function news(id) {
  const res = await fetch(`${base}/api/worlds/${id}/events`);
  const text = await res.text();
  return text.split("\n\n").filter((b) => b.startsWith("data: ")).map((b) => JSON.parse(b.slice(6)));
}

test("a world is written, and the player sees only what is known", async () => {
  claude.state.failPremiseOnce = true;
  const created = await post("/api/worlds", { text: "Ein Hafen", ingredients: [{ category: "Ding", text: "ein Brief" }] });
  assert.equal(created.status, 201);
  const { id } = await created.json();

  const busy = await post("/api/worlds", {});
  assert.equal(busy.status, 409, "only one world is written at a time");

  const events = await news(id);
  assert.equal(events[0].t, "snapshot");
  assert.equal(events.at(-1).t, "done");
  assert.deepEqual(events.filter((e) => e.t === "stage" && e.state === "done").map((e) => e.stage), ["premise", "truth", "ground", "people", "calendar", "rules"]);
  assert.ok(!JSON.stringify(events).includes(SECRET), "nothing sealed is told while the world is written");
  assert.equal(events.filter((e) => e.t === "entry" && !e.known).length, 2, "sealed entries are announced as sealed");
  const told = events.find((e) => e.t === "premise").premise;
  assert.ok(told.title && !("pressure" in told) && !("tone" in told) && !("stats" in told), "while it is written, the page gets the cover and not the blueprint");
  assert.deepEqual(claude.asked.slice(0, 2), ["die Prämisse", "die Prämisse (nochmal)"], "an unusable answer is asked for again");

  const cover = await get(`/api/worlds/${id}`);
  assert.equal(cover.status, "ready");
  assert.deepEqual([cover.entries, cover.events, cover.threads, cover.traits], [[], [], [], []], "before a game the Kodex is empty");
  assert.ok(cover.roles.length && !/\[\[/.test(JSON.stringify(cover.roles)), "the ways in are told in plain words");
  assert.ok(!("pressure" in cover.premise) && !("tone" in cover.premise), "the blueprint stays with the narrator");
  assert.ok(!JSON.stringify(cover).toUpperCase().includes(SECRET));

  const world = await get(`/api/worlds/${id}?view=common`);
  assert.equal(world.status, "ready");
  assert.ok(!JSON.stringify(world).toUpperCase().includes(SECRET), "the player's view holds nothing sealed, not even in an id");
  assert.deepEqual(world.entries.map((e) => e.id).sort(), ["anna-vogt", "das-rote-haus", "der-alte-brunnen", "die-mahnung"]);

  const house = world.entries.find((e) => e.id === "das-rote-haus");
  assert.equal(house.summary, "Ein Haus am Kai, bewohnt von [[anna-vogt|Anna Vogt]].");
  assert.equal(house.facts.length, 2);
  assert.equal(house.sealedFacts, 1);
  assert.equal(house.facts[1].text, "Vom Dach sieht man etwas.", "a link to a sealed entry is shown as plain words");
  assert.equal(world.entries.find((e) => e.id === "anna-vogt").facts[0].text, "Sie wohnt im [[das-rote-haus|roten Haus]].", "links follow the entry to its new id");
  const well = world.entries.find((e) => e.id === "der-alte-brunnen");
  assert.ok(well.unwritten, "a link nobody answered becomes an unwritten entry");
  assert.equal(well.name, "Der Alte Brunnen");

  assert.deepEqual(world.events.map((e) => e.title), ["Die Flut kommt"]);
  assert.deepEqual(world.threads.map((t) => t.title), ["Die Flut"]);
  assert.equal(world.roles[0].place, "das-rote-haus");
  assert.deepEqual(world.sealed, { entries: 2, facts: 2, events: 1, threads: 1, secrets: 3, rules: 1, abilities: 0 });
  assert.deepEqual(world.rules.map((r) => r.id), ["wagnis"], "only the known rule is shown");
  assert.ok(world.traits.some((t) => t.id === "mut" && t.form === "stufe"), "the world's own values are listed");
  assert.ok(world.traits.find((t) => t.id === "ruf").core && !world.traits.find((t) => t.id === "mut").core, "the rules say which values the figure keeps in view");
  assert.deepEqual(world.premise.kinds.map((k) => k.plural), ["Orte", "Personen", "Briefe"], "every Kodex has plain kinds, a story may add one, and the player sees only the kinds they have met");
  const letters = world.premise.kinds.find((k) => k.id === "briefe");
  assert.equal(letters.icon, "locked-chest", "a kind of its own takes the icon of its form");
  assert.equal(new Set(world.premise.kinds.map((k) => k.pigment)).size, world.premise.kinds.length, "two kinds never share a colour");

  const full = await get(`/api/worlds/${id}?view=full`);
  assert.equal(full.truth.secrets.length, 3);
  assert.equal(full.entries.length, 6);
  assert.deepEqual(full.premise.kinds.map((k) => k.plural), ["Orte", "Personen", "Dinge", "Briefe"], "a kind nothing was written for is not kept on show");

  const library = await get("/api/worlds");
  assert.equal(library.worlds[0].title, "Probewelt");
  assert.equal(library.writing, null);
});

test("a stopped world keeps what is finished and continues from there", async () => {
  claude.asked.length = 0;
  claude.state.holdAt = "Schauplätze und Dinge";
  const { id } = await (await post("/api/worlds", {})).json();
  while (!claude.asked.includes("Schauplätze und Dinge")) await new Promise((r) => setTimeout(r, 10));
  await post(`/api/worlds/${id}/stop`);
  const events = await news(id);
  assert.ok(["stopped", "idle"].includes(events.at(-1).t));

  let world = await get(`/api/worlds/${id}`);
  assert.equal(world.status, "paused");
  assert.equal(world.stages.truth.state, "done");
  assert.equal(world.stages.ground.state, "pending");
  assert.equal(world.premise.title, "Probewelt");

  claude.state.holdAt = null;
  claude.asked.length = 0;
  assert.equal((await post(`/api/worlds/${id}/resume`)).status, 200);
  assert.equal((await news(id)).at(-1).t, "done");
  assert.deepEqual(claude.asked, ["Schauplätze und Dinge", "Leute und Gruppen", "Kalender und Einstiege", "die Spielweise"], "finished stages are not written again");
  world = await get(`/api/worlds/${id}`);
  assert.equal(world.status, "ready");

  const removed = await fetch(`${base}/api/worlds/${id}`, { method: "DELETE" });
  assert.equal((await removed.json()).ok, true);
  assert.equal((await fetch(`${base}/api/worlds/${id}`)).status, 404);
  assert.equal((await readdir(path.join(dir, ".papierkorb"))).length, 1, "a removed world goes to the trash folder");
  assert.ok(!existsSync(path.join(dir, id)));
});

test("a failed request leaves a world that can be continued", async () => {
  const original = claude.ask;
  claude.ask = async () => { throw new AskError("limit", "usage limit reached"); };
  const { id } = await (await post("/api/worlds", {})).json();
  const events = await news(id);
  claude.ask = original;
  const last = events.at(-1);
  assert.ok(last.t === "failed" || last.t === "idle");
  const world = await get(`/api/worlds/${id}`);
  assert.equal(world.status, "failed");
  assert.equal(world.error.code, "limit");
});

test("only this computer's own pages are answered", async () => {
  assert.equal((await fetch(base + "/api/worlds", { headers: { origin: "https://example.com" } })).status, 403);
  assert.equal((await fetch(base + "/api/worlds", { headers: { "sec-fetch-site": "cross-site" } })).status, 403);
  assert.equal((await fetch(base + "/api/worlds", { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" })).status, 415);
  assert.ok([403, 404].includes((await fetch(base + "/..%2Fpackage.json")).status), "files outside web/ stay private");
  assert.equal((await fetch(base + "/api/worlds/..%2F..%2Fetc")).status, 404);
});

test("ingredients come from different categories", async () => {
  const drawn = drawIngredients(3);
  assert.equal(new Set(drawn.map((d) => d.category)).size, 3);
  const { ingredients } = await get("/api/ingredients?count=1&without=" + encodeURIComponent(drawn.map((d) => d.category).join("|")));
  assert.equal(ingredients.length, 1);
  assert.ok(!drawn.some((d) => d.category === ingredients[0].category));
});

test("objects are found in whatever the writer wraps around them", () => {
  const found = [];
  scanObjects('Hier: {"a":"} {"} und ```{"b":{"c":2}}``` {kaputt}', (o) => found.push(o));
  assert.deepEqual(found, [{ a: "} {" }, { b: { c: 2 } }]);

  const read = [];
  const reader = createLineReader((o) => read.push(o));
  for (const piece of ['{"n":1}\n{"n"', ':2}\n[\n  {"n":\n', '3},\n{"n":4},\n]']) reader.feed(piece);
  reader.end();
  assert.deepEqual(read.map((o) => o.n).sort(), [1, 2, 3, 4]);
});

test("names become ids", () => {
  assert.equal(slug("Das Übergroße Faß, § 9!"), "das-uebergrosse-fass-9");
  assert.equal(slug("Café Señor"), "cafe-senor");
});
