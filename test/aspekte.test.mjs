// What a world can hold beyond entries and ties: debts with deadlines, offers with prices,
// what holds at a place, traces at an open question, what an ability needs, and values
// that are used up as time passes. Each has its place at something that already exists.

import assert from "node:assert/strict";
import { test } from "node:test";
import { applyOps, figureOf, startGame } from "../server/game.mjs";
import { addTie, normsAt, settleFabric } from "../server/fabric.mjs";
import { renderWorld, stepPrompt } from "../server/narrate.mjs";

const turnPrompt = (world, text) => stepPrompt(world, `Die Spielerin schreibt:\n„${text}“`);
import { addEntry, addRole, findEntry, newWorld, normalizePremise, normalizeRules, normalizeTruth, playerView, settleLinks } from "../server/world.mjs";

function makeWorld() {
  const world = newWorld({ text: "Probe" });
  world.premise = normalizePremise({
    title: "Probewelt", tagline: "Zum Prüfen.", pitch: "Ein Tal, ein Dorf, ein Haus.", tone: "Knapp.", naming: "Schlicht.",
    scale: { space: "ein Tal", time: "drei Tage" },
    time: { unit: "Tag", unitPlural: "Tage", horizon: 5, start: "am Morgen", lasts: "1 Tag" },
    pressure: { name: "Der Winter", text: "Er kommt." },
  });
  const { truth, threads } = normalizeTruth({ backstory: "Vorgeschichte.", secrets: [1, 2, 3].map((n) => ({ text: `Geheimnis ${n}`, clues: ["Spur"] })), threads: [{ id: "winter", title: "Der Winter", question: "Hält das Dorf durch?", stakes: "Alle.", known: true, ends: ["ja", "nein"] }] });
  world.truth = truth;
  world.threads = threads;
  addEntry(world, { id: "tal", kind: "orte", name: "Tal", summary: "Ein enges Tal.", known: true, size: "gegend", facts: [{ text: "Wer Holz schlägt, zahlt dem Rat den Zehnten.", holds: "Gesetz" }, { text: "Das Tal ist eng." }] }, "ground");
  addEntry(world, { id: "dorf", kind: "orte", name: "Dorf", summary: "Ein Dorf.", known: true, in: "tal", size: "ort", facts: [{ text: "Nach dem Läuten trägt niemand ein offenes Licht.", holds: "Verbot" }, { text: "Fremde schlafen nicht im Dorf.", holds: true, known: false }] }, "ground");
  addEntry(world, { id: "haus", kind: "orte", name: "Haus", summary: "Ein Haus.", known: true, in: "dorf", size: "gebaeude", facts: [] }, "ground");
  addEntry(world, { id: "mara", kind: "personen", name: "Mara", summary: "Die Wirtin.", known: true, at: "haus", facts: [] }, "people");
  addEntry(world, { id: "jon", kind: "personen", name: "Jon", summary: "Ein Säumer.", known: true, at: "haus", facts: [] }, "people");
  addEntry(world, { id: "lampe", kind: "dinge", name: "Lampe", summary: "Eine Öllampe.", known: true, facts: [] }, "ground");
  addTie(world, { a: "jon", b: "mara", sort: "due", word: "schuldet", amount: 30, trait: "Geld", within: "2 Tage", text: "für den Winter" }, "people");
  addTie(world, { a: "mara", b: "lampe", sort: "offer", amount: 4, trait: "geld", stock: 2 }, "people");
  addRole(world, { id: "gast", name: "Ein Gast", text: "Du kommst im Dorf an.", place: "haus" });
  normalizeRules(world, {
    traits: [{ id: "geld", name: "Geld", form: "vorrat", min: 0, max: 100, start: 10, text: "Münzen." }, { id: "oel", name: "Öl", form: "vorrat", min: 0, max: 6, start: 6, text: "Öl in der Lampe." }],
    rules: [{ id: "probe", name: "Probe", when: "immer", how: "W20", outcomes: ["geht", "geht nicht"], general: true }],
    abilities: [{ id: "feuerwort", name: "Feuerwort", text: "Entzündet, was brennen kann.", mode: "active", needs: ["ein trockener Docht", "Rang: Gesellin", ""], known: true }],
  });
  settleLinks(world);
  settleFabric(world);
  world.status = "ready";
  return world;
}

const play = () => { const world = makeWorld(); startGame(world, { role: "gast", name: "Lea", knowledge: "much" }); return world; };
const run = (world, ...ops) => applyOps(world, ops);
const tieOf = (view, sort) => view.ties.find((t) => t.sort === sort);

test("a debt is counted in one of the world's values and its deadline comes nearer by itself", () => {
  const world = play();
  let debt = tieOf(playerView(world), "due");
  assert.equal(debt.amount, 30);
  assert.equal(debt.unit, "Geld");
  assert.equal(debt.trait, "geld");
  assert.equal(debt.left, 2 * 1440);
  run(world, { op: "time", minutes: 1440 });
  debt = tieOf(playerView(world), "due");
  assert.equal(debt.left, 1440);
  assert.match(turnPrompt(world, "Ich warte."), /Fristen zwischen anderen:[\s\S]*schuldet Mara \(30 Geld\)[\s\S]*Frist: noch 1 Tag/);
});

test("a deadline that passes is told once, to the narrator and to the player", () => {
  const world = play();
  const { notes } = run(world, { op: "time", minutes: 4320 });
  assert.ok(notes.some((n) => n.kind === "tie" && /Frist abgelaufen/.test(n.text)), "the player is told");
  assert.ok(world.game.log.some((l) => /Eine Frist ist abgelaufen: Jon schuldet Mara/.test(l.text)), "the narrator reads it in the log");
  const again = run(world, { op: "time", minutes: 1440 });
  assert.ok(!again.notes.some((n) => /Frist abgelaufen/.test(n.text)), "only once");
  assert.ok(tieOf(playerView(world), "due").left < 0, "the page shows it as past");
});

test("the figure's own debt is made in play, paid down by its id, and ends", () => {
  const world = play();
  run(world, { op: "tie", a: "figur", b: "mara", sort: "due", word: "schuldet", amount: 12, trait: "geld", within: "1 Tag", text: "für das Bett" });
  const mine = world.ties.find((t) => t.sort === "due" && t.a === figureOf(world).id);
  assert.equal(mine.amount, 12);
  run(world, { op: "tie", tie: mine.id, amount: 5 });
  assert.equal(mine.amount, 5, "the same debt, smaller");
  assert.equal(world.ties.filter((t) => t.sort === "due" && !t.ended).length, 2, "no second debt was made");
  run(world, { op: "tie", a: "figur", b: "mara", sort: "due", word: "hat versprochen", text: "den Brief zu bringen" });
  assert.equal(world.ties.filter((t) => t.sort === "due" && !t.ended && t.a === figureOf(world).id).length, 2, "a promise is a debt of its own");
  run(world, { op: "tie-end", tie: mine.id, why: "bezahlt" });
  assert.ok(mine.ended);
});

test("a unit that is no value of the world stays as the word it was written with", () => {
  const world = play();
  run(world, { op: "tie", a: "figur", b: "jon", sort: "due", word: "schuldet", amount: 3, trait: "Fässer Öl" });
  const t = world.ties.find((x) => x.sort === "due" && x.b === "jon");
  assert.equal(t.unit, "Fässer Öl");
  assert.equal(t.trait, undefined);
  assert.match(turnPrompt(world, "Ich warte."), /schuldet Jon \(3 Fässer Öl\)/);
});

test("an offer stands with the trader and with the thing, and the narrator sees what is on offer here", () => {
  const world = play();
  const offer = tieOf(playerView(world), "offer");
  assert.deepEqual([offer.a, offer.b, offer.amount, offer.unit, offer.stock], ["mara", "lampe", 4, "Geld", 2]);
  assert.match(turnPrompt(world, "Ich sehe mich um."), /Angebote hier:[\s\S]*mara bietet lampe an, für 4 Geld noch 2 da/);
  run(world, { op: "tie", tie: world.ties.find((t) => t.sort === "offer").id, stock: 0, price: "ein Fass Öl" });
  const now = tieOf(playerView(world), "offer");
  assert.equal(now.stock, 0);
  assert.equal(now.price, "ein Fass Öl");
});

test("what holds at a place holds in everything that lies in it, and the figure sees only what it knows", () => {
  const world = play();
  const haus = findEntry(world, "haus");
  const norms = normsAt(world, haus);
  assert.deepEqual(norms.map((n) => [n.entry.id, n.fact.holds]), [["dorf", "Verbot"], ["dorf", "gilt"], ["tal", "Gesetz"]]);
  const prompt = turnPrompt(world, "Ich sehe mich um.");
  assert.match(prompt, /Hier gilt[\s\S]*dorf: Verbot: Nach dem Läuten[\s\S]*Fremde schlafen nicht im Dorf\. \[der Figur unbekannt\][\s\S]*tal: Gesetz: Wer Holz schlägt/);
  const view = playerView(world);
  const dorf = view.entries.find((e) => e.id === "dorf");
  assert.deepEqual(dorf.facts.map((f) => f.holds), ["Verbot"], "the sealed rule stays out");
  assert.match(renderWorld(world), /\[gilt hier: Verbot\] Nach dem Läuten/);
  run(world, { op: "fact", entry: "haus", text: "Im Haus wird nicht gewürfelt.", holds: "Hausregel" });
  assert.equal(normsAt(world, haus)[0].fact.holds, "Hausregel");
  assert.equal(playerView(world).entries.find((e) => e.id === "haus").facts.at(-1).holds, "Hausregel");
});

test("a trace stands with its open question, and one the figure missed stays out", () => {
  const world = play();
  const { notes } = run(world, { op: "clue", thread: "winter", text: "Im Speicher fehlt ein Drittel des Korns." }, { op: "clue", thread: "Der Winter", text: "Der Rat weiss es.", known: false });
  assert.ok(notes.some((n) => n.kind === "thread" && /Neue Spur/.test(n.text)));
  const t = playerView(world).threads.find((x) => x.id === "winter");
  assert.deepEqual(t.clues.map((c) => c.text), ["Im Speicher fehlt ein Drittel des Korns."]);
  assert.match(renderWorld(world), /Spuren bisher: Im Speicher fehlt ein Drittel des Korns\. \| Der Rat weiss es\. \[der Figur unbekannt\]/);
  assert.equal(run(world, { op: "clue", thread: "gibtsnicht", text: "x" }).refused.length, 1);
});

test("an ability says what it needs, for the narrator and on the page", () => {
  const world = play();
  assert.deepEqual(world.abilities[0].needs, ["ein trockener Docht", "Rang: Gesellin"]);
  assert.match(renderWorld(world), /Braucht: ein trockener Docht; Rang: Gesellin\./);
  run(world, { op: "ability", ability: "feuerwort" });
  const mine = playerView(world).entries.find((e) => e.figure).abilities[0];
  assert.deepEqual(mine.needs, ["ein trockener Docht", "Rang: Gesellin"]);
  run(world, { op: "ability", name: "Knoten", text: "Hält.", needs: ["ein Seil"] });
  assert.deepEqual(figureOf(world).abilities.find((a) => a.name === "Knoten").needs, ["ein Seil"]);
});

test("a value that is used up sinks with the time, stops at its bound, and the narrator is told", () => {
  const world = play();
  run(world, { op: "hold", entry: "lampe", holder: "figur" }, { op: "value", entry: "lampe", trait: "oel", to: 3, known: true }, { op: "flow", entry: "lampe", trait: "oel", by: -1, every: "2 Stunden", why: "sie brennt" });
  assert.match(turnPrompt(world, "Ich warte."), /Ändert sich von selbst mit der Zeit[\s\S]*lampe: Öl -1 je 2 Stunden, steht bei 3/);
  const shown = () => playerView(world).entries.find((e) => e.id === "lampe").values.find((v) => v.trait === "oel");
  assert.deepEqual(shown().flow, { by: -1, every: 120 });
  let out = run(world, { op: "time", minutes: 60 });
  assert.equal(shown().value, 3, "not yet");
  out = run(world, { op: "time", minutes: 180 });
  assert.equal(shown().value, 1, "two steps in four hours");
  assert.ok(out.notes.some((n) => n.kind === "value" && /Öl 3 → 1/.test(n.text)));
  out = run(world, { op: "time", minutes: 1440 });
  assert.equal(shown().value, 0);
  assert.ok(world.game.log.some((l) => /Öl 1 → 0, von selbst mit der Zeit \[Untergrenze erreicht/.test(l.text)));
  run(world, { op: "value", entry: "lampe", trait: "oel", to: 6 }, { op: "flow", entry: "lampe", trait: "oel", by: 0 });
  run(world, { op: "time", minutes: 1440 });
  assert.equal(shown().value, 6, "ended: nothing is used up any more");
  assert.equal(shown().flow, undefined);
});

test("the figure's own value can flow too, and a flow needs its pace", () => {
  const world = play();
  assert.equal(run(world, { op: "flow", trait: "geld", by: -1 }).refused.length, 1, "without a pace it is refused");
  run(world, { op: "flow", trait: "geld", by: -2, every: "1 Tag" });
  run(world, { op: "time", minutes: 2880 });
  assert.equal(figureOf(world).values.geld, 6);
});

test("the builder can give a place a value of its own that is used up as time passes", () => {
  const world = makeWorld();
  const rules = {
    traits: [
      { id: "geld", name: "Geld", form: "vorrat", min: 0, max: 100, start: 10, text: "Münzen." },
      { id: "holz", name: "Brennholz", form: "vorrat", min: 0, max: 40, start: 12, of: "haus", known: true, flow: { by: -2, every: "1 Tag", why: "der Ofen" }, text: "Holz im Schopf." },
      { id: "unruhe", name: "Unruhe", form: "leiste", min: 0, max: 10, start: 3, of: "dorf", text: "Wie nah das Dorf am Aufruhr ist." },
    ],
    rules: [{ id: "probe", name: "Probe", when: "immer", how: "W20", outcomes: ["geht", "geht nicht"], general: true }],
  };
  normalizeRules(world, rules);
  normalizeRules(world, rules); // written a second time, as after a failed attempt: nothing doubles
  settleLinks(world); settleFabric(world);
  assert.deepEqual(findEntry(world, "haus").values, { holz: 12 });
  assert.equal(findEntry(world, "haus").flows.length, 1);
  assert.equal(world.traits.find((t) => t.id === "holz").start, null, "the figure does not carry it");
  startGame(world, { role: "gast", name: "Lea", knowledge: "much" });
  assert.equal(figureOf(world).values.holz, undefined);
  const house = () => playerView(world).entries.find((e) => e.id === "haus").values.find((v) => v.trait === "holz");
  assert.equal(house().value, 12);
  assert.ok(!house().sealed, "anyone there can see it");
  assert.deepEqual(house().flow, { by: -2, every: 1440 });
  assert.ok(!(playerView(world).entries.find((e) => e.id === "dorf").values || []).some((v) => v.trait === "unruhe"), "what is not said to be known does not reach the page");
  assert.equal(findEntry(world, "dorf").values.unruhe, 3, "but the world keeps it");
  run(world, { op: "time", minutes: 2 * 1440 });
  assert.equal(house().value, 8, "two days of the stove");
  assert.match(turnPrompt(world, "Ich sehe nach dem Holz."), /haus: Brennholz -2 je 1 Tag, steht bei 8/, "the narrator is told what uses itself up");
});
