// Bringing a world of an earlier level up to the newest: nothing that was written or played
// is lost or changed, what is added follows what the figure knows, and a broken answer
// leaves the world as it was.

import assert from "node:assert/strict";
import { test } from "node:test";
import { applyOps, startGame } from "../server/game.mjs";
import { levelOf, settleShape, summaryWords, takeUpgradeLine, upgradePrompt, upgradeWorld } from "../server/upgrade.mjs";
import { addEntry, addRole, LEVEL, newWorld, normalizePremise, normalizeRules, normalizeTruth, playerView, settleLinks, summaryOf } from "../server/world.mjs";
import { upgradeWorld as settle } from "../server/worldgen.mjs";

const SECRET = "GEHEIM";

/** A world as an earlier version wrote it: no level, no ties, no places inside places, only the five old kinds. */
function oldWorld({ played = true } = {}) {
  const world = newWorld({ text: "Probe" });
  world.premise = normalizePremise({
    title: "Alte Welt", tagline: "Vor dem Gefüge geschrieben.", pitch: "Ein Zug, ein Dorf.", tone: "Knapp.", naming: "Schlicht.",
    scale: { space: "eine Strecke", time: "drei Tage" },
    time: { unit: "Tag", unitPlural: "Tage", horizon: 3, start: "am Morgen", lasts: "1 Tag" },
    pressure: { name: "Der Winter", text: "Er kommt." },
  });
  const { truth, threads } = normalizeTruth({ backstory: `${SECRET} Vorgeschichte.`, secrets: [1, 2, 3].map((n) => ({ text: `${SECRET} ${n}`, clues: ["Spur"] })), threads: [{ id: "halt", title: "Der Halt", question: "Hält der Zug?", stakes: "Die Toten.", known: true }] });
  world.truth = truth;
  world.threads = threads;
  addEntry(world, { id: "dorf", kind: "orte", name: "Dorf", summary: "Ein Dorf an der Strecke.", known: true, facts: [] }, "ground");
  addEntry(world, { id: "zug", kind: "orte", name: "Zug", summary: "Der letzte Zug steht im Dorf.", known: true, facts: [] }, "ground");
  addEntry(world, { id: "abteil", kind: "orte", name: "Abteil", summary: "Das Dienstabteil im Zug.", known: true, facts: [] }, "ground");
  addEntry(world, { id: "rat", kind: "gruppen", name: "Rat", summary: "Der Dorfrat.", known: true, facts: [] }, "people");
  addEntry(world, { id: "wanda", kind: "personen", name: "Wanda", summary: "Die Zugführerin.", known: true, facts: [{ text: "Sie führt den [[zug|Zug]].", status: "fixed", known: true }, { text: `${SECRET} Sie war damals dabei.`, status: "fixed", known: false }] }, "people");
  addEntry(world, { id: "emil", kind: "personen", name: "Emil", summary: "Der Schreiber.", known: false, facts: [] }, "people");
  addRole(world, { id: "gast", name: "Ein Gast", text: "Du steigst zu.", place: "zug" });
  normalizeRules(world, { traits: [{ id: "mut", name: "Mut", form: "stufe", min: 0, max: 5, start: 2, who: "alle", text: "Wie viel jemand wagt." }], rules: [{ id: "wagnis", name: "Wagnis", general: true, known: true, when: "Wenn etwas ungewiss ist.", uses: ["mut"], how: "Würfle.", outcomes: [{ name: "Gelingt", text: "Es gelingt." }, { name: "Misslingt", text: "Es misslingt." }] }] });
  settleLinks(world);
  for (const s of Object.values(world.stages)) s.state = "done";
  world.status = "ready";
  if (played) {
    startGame(world, { role: "gast", name: "Lea", knowledge: "little" });
    applyOps(world, [{ op: "reveal", entry: "wanda", name: true }, { op: "reveal", entry: "abteil" }, { op: "fact", entry: "wanda", text: "Sie hat Lea einen Platz zugewiesen.", how: "seen" }]);
  }
  // Back to the shape of the earlier level.
  delete world.level; delete world.ties; delete world.works; delete world.conditions;
  world.premise.kinds = world.premise.kinds.filter((k) => !["ereignisse", "schriften", "voelker", "lehren"].includes(k.id));
  for (const t of world.traits) { delete t.group; delete t.base; }
  return world;
}

const ANSWER = [
  { type: "place", id: "dorf", size: "ort" },
  { type: "place", id: "zug", in: "dorf", size: "gebaeude" },
  { type: "place", id: "abteil", in: "zug", size: "raum" },
  { type: "place", id: "dorf", in: "abteil" }, // a circle: refused
  { type: "where", id: "wanda", at: "abteil", known: true },
  { type: "where", id: "emil", at: "abteil", known: true },
  { type: "props", id: "wanda", props: [{ name: "Beruf", text: "Zugführerin", known: true }, { name: "Schuld", text: `${SECRET} am Unglück`, known: false }] },
  { type: "tie", sort: "rule", a: "wanda", b: "zug", word: "führt", back: "wird geführt von", known: true, common: true },
  { type: "tie", sort: "member", a: "wanda", b: "rat", role: "Beisitzerin", known: false, common: true },
  { type: "tie", sort: "stance", a: "wanda", b: "emil", level: -2, text: `${SECRET} er weiss es`, known: false, common: false },
  { type: "tie", sort: "kin", a: "wanda", b: "niemand", word: "Tante von" }, // an end nobody wrote: dropped
  { type: "entry", kind: "ereignisse", id: "unglueck", name: "Das Unglück", summary: "Ein Wagen stürzte ab.", when: "vor neun Jahren", ago: "9 Jahre", known: false, facts: [{ text: `${SECRET} [[wanda|Wanda]] sass im Zug.`, status: "fixed", known: false }] },
  { type: "trait", id: "mut", group: "Eigenschaften", base: null },
].map((line) => JSON.stringify(line)).join("\n");

const asker = (text) => { const calls = []; const ask = async (req, onPiece) => { calls.push(req); onPiece?.(text); return { text, model: "probe", tokens: { input: 100, cached: 0, output: 50 }, listPriceUsd: 0 }; }; ask.calls = calls; return ask; };
const saver = () => { const saved = []; const save = async (w) => { saved.push(structuredClone(w)); }; save.saved = saved; return save; };

test("an old world plays on untouched: loading gives it only the empty places for what is new", () => {
  const world = oldWorld();
  const before = JSON.stringify(world.entries);
  settle(world);
  assert.equal(levelOf(world), 1);
  assert.deepEqual([world.ties, world.works, world.conditions], [[], [], []]);
  for (const id of ["ereignisse", "schriften", "voelker", "lehren"]) assert.ok(world.premise.kinds.some((k) => k.id === id), id);
  assert.equal(JSON.stringify(world.entries), before, "no entry is touched");
  assert.equal(summaryOf(world).upgradable, true);
  assert.equal(playerView(world).upgradable, true);
  // The new consequences work in it at once.
  const r = applyOps(world, [{ op: "tie", a: "wanda", b: "figur", sort: "stance", level: 1 }, { op: "move", entry: "abteil", to: "zug", size: "raum" }]);
  assert.deepEqual(r.refused, []);
});

test("the upgrade adds what the world lacked and changes nothing that was written or played", async () => {
  const world = settle(oldWorld());
  const turn = world.game.turn, log = world.game.log.length;
  const facts = JSON.stringify(world.entries.map((e) => [e.id, e.name, e.summary, e.known, e.facts]));
  const ask = asker(ANSWER), save = saver();
  const backups = [];
  const result = await upgradeWorld(world, { ask, save, backup: async (w, name) => backups.push([w.id, name]) });
  assert.deepEqual(backups, [[world.id, "stand-1"]], "the earlier state is kept before anything changes");
  assert.equal(result.from, 1);
  assert.equal(result.to, LEVEL);
  assert.equal(world.level, LEVEL);
  assert.deepEqual(result.added, { places: 3, where: 2, props: 1, ties: 3, entries: 1, traits: 1 });
  assert.equal(summaryWords(result.added), "3 Orte eingeordnet, 2 Aufenthalte, 1 Steckbrief, 3 Verbindungen, 1 Eintrag zur Vorgeschichte, 1 Wert mit Überschrift");
  // What was written and played stands as it was.
  const old = world.entries.filter((e) => e.id !== "das-unglueck");
  assert.equal(JSON.stringify(old.map((e) => [e.id, e.name, e.summary, e.known, e.facts])), facts);
  assert.equal(world.game.turn, turn);
  assert.equal(world.game.log.length, log + 1, "the narrator is told once that the book was brought up to date");
  assert.equal(world.game.base, null, "and reads the world anew");
  // The fabric is there.
  const e = (id) => world.entries.find((x) => x.id === id);
  assert.equal(e("abteil").in, "zug");
  assert.equal(e("zug").in, "dorf");
  assert.equal(e("dorf").in ?? null, null, "a circle is not made");
  assert.equal(e("wanda").at, "abteil");
  assert.equal(world.traits.find((t) => t.id === "mut").group, "Eigenschaften");
  assert.equal(save.saved.length, 1);
  assert.equal(summaryOf(world).upgradable, false);
});

test("after the upgrade the player sees only what the figure already knew", async () => {
  const world = settle(oldWorld());
  await upgradeWorld(world, { ask: asker(ANSWER), save: saver() });
  const view = playerView(world);
  assert.doesNotMatch(JSON.stringify(view), new RegExp(SECRET), "nothing sealed reaches the page");
  assert.deepEqual(view.ties.map((t) => t.sort), ["rule"], "of three ties, the one the figure knows");
  const wanda = view.entries.find((x) => x.id === "wanda");
  assert.deepEqual(wanda.props.map((p) => p.name), ["Beruf"]);
  assert.equal(wanda.sealedProps, 1);
  assert.equal(wanda.at, "abteil");
  assert.ok(!view.entries.some((x) => x.id === "emil" || x.id === "das-unglueck"), "who and what the figure has not met stays out");
  // The world itself holds all of it, for the narrator and for a later figure.
  assert.equal(world.ties.length, 3);
  assert.equal(world.ties.find((t) => t.sort === "member").common, true);
  assert.equal(world.ties.find((t) => t.sort === "stance").common, false);
  assert.equal(world.entries.find((x) => x.id === "emil").atKnown, false);
});

test("a second upgrade adds nothing twice", async () => {
  const world = settle(oldWorld());
  await upgradeWorld(world, { ask: asker(ANSWER), save: saver() });
  const ask = asker(ANSWER);
  const again = await upgradeWorld(world, { ask, save: saver() });
  assert.equal(ask.calls.length, 0, "a world of the newest level is not sent again");
  assert.deepEqual(again.added, {});
  // And line by line: what is there is not doubled or overwritten.
  const ties = world.ties.length;
  for (const line of ANSWER.split("\n")) assert.equal(takeUpgradeLine(world, JSON.parse(line)), null, line);
  assert.equal(world.ties.length, ties);
});

test("an answer without a usable line leaves the world exactly as it was", async () => {
  const world = settle(oldWorld());
  const before = JSON.stringify(world);
  const ask = asker("Hier ist, was ich gefunden habe: nichts.");
  await assert.rejects(upgradeWorld(world, { ask, save: saver() }), /keine verwertbare Zeile/);
  assert.equal(ask.calls.length, 2, "it is asked once more, then given up");
  assert.equal(JSON.stringify(world), before);
  assert.equal(levelOf(world), 1, "and can be tried again");
});

test("a world that is not played yet takes what everyone knows as known", async () => {
  const world = settle(oldWorld({ played: false }));
  await upgradeWorld(world, { ask: asker(ANSWER), save: saver() });
  const tie = (sort) => world.ties.find((t) => t.sort === sort);
  assert.equal(tie("member").known, true, "common knowledge");
  assert.equal(tie("stance").known, false, "hidden");
  startGame(world, { role: "gast", name: "Lea", knowledge: "little" });
  assert.equal(tie("member").known, false, "a stranger starts without it");
  assert.equal(tie("member").common, true);
});

test("the builder is given the world as it stands, with what was played, and no room to invent", () => {
  const world = settle(oldWorld());
  const prompt = upgradePrompt(world);
  assert.match(prompt, /Sie hat Lea einen Platz zugewiesen/, "what was played is in it");
  assert.match(prompt, /Du erfindest dabei nichts Neues/);
  assert.match(prompt, /mut \(Mut\)/, "values without a heading are named");
  assert.match(prompt, /"type":"place"/);
});

test("a world still being written is not upgraded", async () => {
  const world = settle(oldWorld());
  world.status = "paused";
  await assert.rejects(upgradeWorld(world, { ask: asker(ANSWER), save: saver() }), /noch nicht fertig/);
});
