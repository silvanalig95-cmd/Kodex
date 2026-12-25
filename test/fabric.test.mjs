// The fabric of a world: ties between entries, where places lie and others are, what is
// under way and what holds everywhere. Checked here is that the books are kept and that
// the player's page gets only what the figure knows.

import assert from "node:assert/strict";
import { test } from "node:test";
import { applyOps, figureOf, startGame } from "../server/game.mjs";
import { addTie, addWork, advanceWorks, companions, liesIn, settleFabric, tieWords, trail } from "../server/fabric.mjs";
import { renderWorld } from "../server/narrate.mjs";
import { addEntry, addRole, countInDays, LEVEL, newWorld, normalizePremise, normalizeRules, normalizeTruth, playerView, settleLinks } from "../server/world.mjs";

const SECRET = "GEHEIM";

function makeWorld() {
  const world = newWorld({ text: "Probe" });
  world.premise = normalizePremise({
    title: "Probewelt", tagline: "Zum Prüfen.", pitch: "Ein Tal, ein Dorf, ein Haus.", tone: "Knapp.", naming: "Schlicht.",
    scale: { space: "ein Tal", time: "drei Tage" },
    time: { unit: "Tag", unitPlural: "Tage", horizon: 3, start: "am Morgen", lasts: "1 Tag" },
    pressure: { name: "Der Winter", text: "Er kommt." },
  });
  const { truth, threads } = normalizeTruth({ backstory: `${SECRET} Vorgeschichte.`, secrets: [1, 2, 3].map((n) => ({ text: `${SECRET} ${n}`, clues: ["Spur"] })), threads: [{ id: "winter", title: "Der Winter", question: "Wer bleibt?", stakes: "Das Dorf.", known: true, ends: ["Er kommt."] }] });
  world.truth = truth;
  world.threads = threads;
  addEntry(world, { id: "tal", kind: "orte", name: "Tal", summary: "Ein enges Tal.", known: true, size: "gegend", facts: [] }, "ground");
  addEntry(world, { id: "dorf", kind: "orte", name: "Dorf", summary: "Ein Dorf.", known: true, in: "tal", size: "ort", facts: [], props: [{ name: "Einwohner", text: "rund 200" }, { name: "Schuld", text: `${SECRET} beim Kloster`, known: false }] }, "ground");
  addEntry(world, { id: "haus", kind: "orte", name: "Haus", summary: "Ein Haus.", known: true, in: "dorf", size: "gebaeude", facts: [] }, "ground");
  addEntry(world, { id: "kammer", kind: "orte", name: "Kammer", summary: "Eine Kammer.", known: true, in: "haus", size: "raum", facts: [] }, "ground");
  addEntry(world, { id: "pass", kind: "orte", name: "Pass", summary: "Ein Pass.", known: true, in: "tal", facts: [] }, "ground");
  addEntry(world, { id: "rat", kind: "gruppen", name: "Rat", summary: "Der Dorfrat.", known: true, facts: [] }, "ground");
  addEntry(world, { id: "mara", kind: "personen", name: "Mara", summary: "Die Wirtin.", known: true, at: "haus", facts: [] }, "people");
  addEntry(world, { id: "jon", kind: "personen", name: "Jon", summary: "Ein Säumer.", known: true, at: "pass", facts: [] }, "people");
  addEntry(world, { id: "brief", kind: "schriften", name: "Brief", summary: "Ein Brief.", known: true, body: `An den Rat. ${SECRET} Der Pass ist verkauft.`, bodyKnown: false, facts: [] }, "ground");
  addEntry(world, { id: "pfeile", kind: "dinge", name: "Pfeile", summary: "Ein Bündel Pfeile.", known: true, count: 12, facts: [] }, "ground");
  addEntry(world, { id: "lawine", kind: "ereignisse", name: "Lawine", summary: "Sie nahm das alte Dorf.", known: true, when: "vor dreissig Wintern", ago: "30 Jahre", facts: [] }, "ground");
  addTie(world, { a: "mara", b: "rat", sort: "member", role: "Sprecherin" }, "people");
  addTie(world, { a: "mara", b: "jon", sort: "kin", word: "Schwester von", back: "Bruder von", known: false }, "people");
  addTie(world, { a: "dorf", b: "pass", sort: "way", lasts: "3 Stunden", text: "steil" }, "ground");
  addTie(world, { a: "jon", b: "rat", sort: "stance", level: -2, text: `${SECRET} wegen des Passes`, known: false }, "people");
  addRole(world, { id: "gast", name: "Ein Gast", text: "Du kommst im Dorf an.", place: "kammer" });
  normalizeRules(world, { traits: [{ id: "mut", name: "Mut", form: "stufe", min: 0, max: 5, start: 2, who: "alle", text: "Wie viel jemand wagt." }], rules: [{ id: "wagnis", name: "Wagnis", general: true, known: true, when: "Wenn etwas ungewiss ist.", uses: ["mut"], how: "2W6 + Mut gegen 8.", outcomes: ["Es gelingt.", "Es misslingt."] }] });
  settleLinks(world);
  settleFabric(world);
  for (const s of Object.values(world.stages)) s.state = "done";
  world.status = "ready";
  return world;
}

const play = (knowledge = "much") => { const world = makeWorld(); startGame(world, { role: "gast", name: "Lea", knowledge }); return world; };
const run = (world, ...ops) => applyOps(world, ops);

test("a new world is of the newest level and has the plain kinds for events, texts, peoples and teachings", () => {
  const world = makeWorld();
  assert.equal(world.level, LEVEL);
  for (const id of ["ereignisse", "schriften", "voelker", "lehren"]) assert.ok(world.premise.kinds.some((k) => k.id === id), id);
});

test("places lie in places, and a circle cannot be made", () => {
  const world = play();
  const kammer = world.entries.find((e) => e.id === "kammer");
  assert.deepEqual(trail(world, kammer).map((e) => e.id), ["haus", "dorf", "tal"]);
  assert.ok(liesIn(world, kammer, world.entries.find((e) => e.id === "tal")));
  run(world, { op: "move", entry: "tal", to: "kammer" });
  assert.equal(world.entries.find((e) => e.id === "tal").in, undefined, "the valley does not lie in its own chamber");
  const view = playerView(world);
  assert.equal(view.entries.find((e) => e.id === "kammer").in, "haus");
  assert.equal(view.entries.find((e) => e.id === "kammer").size, "raum");
});

test("the narrator reads where everything lies and who is here", () => {
  const world = play();
  run(world, { op: "move", to: "haus" });
  const text = renderWorld(world);
  assert.match(text, /Lage: Raum, liegt in haus > dorf > tal/);
  assert.match(text, /mara gehört zu rat \(Sprecherin\)/);
  assert.match(text, /Wortlaut \[der Figur unbekannt\]/);
});

test("ties show once the figure knows of them, and what is sealed stays out of the page", () => {
  const world = play("much");
  let view = playerView(world);
  assert.ok(view.ties.some((t) => t.sort === "member" && t.a === "mara"), "what everyone knows shows");
  assert.ok(view.ties.some((t) => t.sort === "way"), "a way everyone knows shows");
  assert.ok(!view.ties.some((t) => t.sort === "kin"), "a tie nobody talks about stays hidden");
  assert.ok(!JSON.stringify(view).includes(SECRET), "nothing sealed reaches the page");
  const kin = world.ties.find((t) => t.sort === "kin");
  const { notes } = run(world, { op: "reveal", tie: kin.id });
  assert.ok(notes.some((n) => n.kind === "tie"));
  view = playerView(world);
  assert.ok(view.ties.some((t) => t.sort === "kin"));
});

test("a stranger sees no ties until she learns of them; a way she has walked she knows", () => {
  const world = play("little");
  assert.equal(playerView(world).ties.length, 0);
  run(world, { op: "reveal", entry: "mara", name: true }, { op: "reveal", entry: "rat", name: true });
  assert.equal(playerView(world).ties.length, 0, "knowing both by name is not knowing how they hang together");
  run(world, { op: "move", to: "dorf" }, { op: "move", to: "pass" });
  assert.deepEqual(playerView(world).ties.map((t) => t.sort), ["way"]);
});

test("a stance between two is kept once and changed, not doubled", () => {
  const world = play();
  run(world, { op: "tie", a: "mara", b: "figur", sort: "stance", level: 1 });
  run(world, { op: "tie", a: "mara", b: "figur", sort: "stance", level: -2, why: "Lea hat gelogen" });
  const own = world.ties.filter((t) => t.sort === "stance" && t.a === "mara" && t.b === figureOf(world).id);
  assert.equal(own.length, 1);
  assert.equal(own[0].level, -2);
  assert.match(tieWords(own[0], "mara", "Lea"), /Stufe -2/);
});

test("a tie of an unknown sort is refused, and a way needs two places", () => {
  const world = play();
  assert.equal(run(world, { op: "tie", a: "mara", b: "jon", sort: "liebe" }).refused.length, 1);
  assert.equal(run(world, { op: "tie", a: "mara", b: "pass", sort: "way" }).refused.length, 1);
});

test("who joins the figure travels along, and who stays behind does not", () => {
  const world = play();
  run(world, { op: "move", to: "haus" }, { op: "tie", a: "mara", b: "figur", sort: "company", role: "Führerin" });
  assert.deepEqual(companions(world).map((c) => c.id), ["mara"]);
  run(world, { op: "move", to: "pass" });
  assert.equal(world.entries.find((e) => e.id === "mara").at, "pass");
  run(world, { op: "tie", a: "mara", b: "figur", sort: "company", along: false });
  run(world, { op: "move", to: "dorf" });
  assert.equal(world.entries.find((e) => e.id === "mara").at, "pass", "she stayed behind");
  assert.equal(world.ties.filter((t) => t.sort === "company").length, 1);
  run(world, { op: "tie-end", a: "mara", b: "figur", sort: "company", why: "Streit" });
  assert.equal(companions(world).length, 0);
  assert.equal(playerView(world).ties.filter((t) => t.sort === "company").length, 0);
});

test("others move, and the figure only knows where they are when it could see it", () => {
  const world = play("some");
  run(world, { op: "reveal", entry: "jon", name: true }, { op: "move", to: "haus" });
  run(world, { op: "move", entry: "jon", to: "dorf", known: false });
  assert.equal(world.entries.find((e) => e.id === "jon").at, "dorf");
  assert.equal(playerView(world).entries.find((e) => e.id === "jon").at, null);
  run(world, { op: "move", entry: "jon", to: "haus" });
  assert.equal(playerView(world).entries.find((e) => e.id === "jon").at, "haus");
});

test("a wording stays sealed until it is read", () => {
  const world = play();
  let entry = playerView(world).entries.find((e) => e.id === "brief");
  assert.equal(entry.body, "");
  assert.equal(entry.hasBody, true);
  run(world, { op: "reveal", entry: "brief", body: true });
  entry = playerView(world).entries.find((e) => e.id === "brief");
  assert.match(entry.body, /An den Rat/);
});

test("a profile line the figure does not know stays out, and is counted", () => {
  const world = play();
  const dorf = playerView(world).entries.find((e) => e.id === "dorf");
  assert.deepEqual(dorf.props.map((p) => p.name), ["Einwohner"]);
  assert.equal(dorf.sealedProps, 1);
  run(world, { op: "reveal", entry: "dorf", props: ["Schuld"] });
  assert.equal(playerView(world).entries.find((e) => e.id === "dorf").props.length, 2);
});

test("things are counted, worn, and lie where they are put down", () => {
  const world = play();
  run(world, { op: "move", to: "haus" }, { op: "hold", entry: "pfeile", holder: "figur", worn: true });
  let pfeile = playerView(world).entries.find((e) => e.id === "pfeile");
  assert.equal(pfeile.count, 12);
  assert.equal(pfeile.worn, true);
  run(world, { op: "count", entry: "pfeile", by: -3, why: "verschossen" });
  assert.equal(world.entries.find((e) => e.id === "pfeile").count, 9);
  run(world, { op: "hold", entry: "pfeile", holder: null });
  pfeile = world.entries.find((e) => e.id === "pfeile");
  assert.equal(pfeile.at, "haus");
  assert.equal(pfeile.worn, false);
});

test("a work takes steps and ends when it is full", () => {
  const world = play();
  let r = run(world, { op: "work", name: "Den Stall abstützen", of: 3, ends: "Der Stall hält den Winter." });
  assert.equal(r.refused.length, 0);
  const id = world.works[0].id;
  run(world, { op: "work", work: id, step: 2 });
  assert.equal(playerView(world).works[0].at, 2);
  r = run(world, { op: "work", work: id, step: 5 });
  assert.equal(world.works[0].at, 3);
  assert.equal(world.works[0].done, true);
  assert.ok(r.notes.some((n) => /Abgeschlossen/.test(n.text)));
  assert.equal(run(world, { op: "work", work: id, step: 1 }).refused.length, 1, "what is over cannot move on");
});

test("a work with named parts shows each part as open or done", () => {
  const world = play();
  let r = run(world, { op: "work", name: "Die Flucht vorbereiten", parts: ["Vier volle Wasserschläuche", { name: "Brot für den Weg", done: true }, "Ein Weg durch das obere Tor"], text: "Was es braucht." });
  assert.equal(r.refused.length, 0);
  const id = world.works[0].id;
  assert.deepEqual(playerView(world).works[0].parts.map((p) => [p.name, p.done]), [["Vier volle Wasserschläuche", false], ["Brot für den Weg", true], ["Ein Weg durch das obere Tor", false]]);
  assert.equal(playerView(world).works[0].at, 1, "how far it is follows from its parts");
  assert.equal(playerView(world).works[0].of, 3);
  assert.match(renderWorld(world), /Teile: \[ \] Vier volle Wasserschläuche; \[x\] Brot für den Weg; \[ \] Ein Weg durch das obere Tor/, "the narrator reads the parts");

  r = run(world, { op: "work", work: id, part: "Vier volle Wasserschläuche", why: "am Brunnen gefüllt" });
  assert.equal(world.works[0].at, 2);
  assert.ok(r.notes.some((n) => n.text === "Die Flucht vorbereiten: Vier volle Wasserschläuche erledigt (2 von 3)"), "the player reads which part");
  assert.equal(run(world, { op: "work", work: id, step: 1 }).refused.length, 1, "a work with parts moves by its parts only");
  assert.equal(world.works[0].at, 2);
  assert.equal(run(world, { op: "work", work: id, part: "Ein Seil" }).refused.length, 1, "a part it does not have");

  r = run(world, { op: "work", work: id, part: "brot-fuer-den-weg", done: false });
  assert.equal(world.works[0].at, 1);
  assert.ok(r.notes.some((n) => /Brot für den Weg wieder offen \(1 von 3\)/.test(n.text)));

  run(world, { op: "work", work: id, parts: ["Ein Seil"] });
  assert.equal(world.works[0].of, 4, "parts can come later");
  run(world, { op: "work", work: id, part: "Ein Seil", drop: true });
  assert.equal(world.works[0].of, 3, "and fall away");
  assert.equal(world.works[0].dropped, undefined, "dropping a part does not drop the work");

  run(world, { op: "work", work: id, part: "Brot für den Weg" });
  r = run(world, { op: "work", work: id, part: "Ein Weg durch das obere Tor" });
  assert.equal(world.works[0].done, true);
  assert.ok(r.notes.some((n) => /Abgeschlossen/.test(n.text)));
});

test("a work under way can be given parts later, with what is already done", () => {
  const world = play();
  run(world, { op: "work", name: "Die Flucht vorbereiten", of: 3 });
  const id = world.works[0].id;
  run(world, { op: "work", work: id, step: 1 });
  assert.equal(run(world, { op: "work", work: id, parts: ["Wasser", "Brot", "Tor"] }).refused.length, 1, "it stands at 1: which part is done has to be said");
  const r = run(world, { op: "work", work: id, parts: ["Wasser", { name: "Brot", done: true }, "Tor"] });
  assert.equal(r.refused.length, 0);
  assert.deepEqual([world.works[0].at, world.works[0].of], [1, 3]);
  assert.deepEqual(playerView(world).works[0].parts.map((p) => p.done), [false, true, false]);
});

test("a threat with named stages that moves by itself reaches them in order", () => {
  const world = play();
  run(world, { op: "work", name: "Das Wasser steigt", kind: "threat", every: "2 Stunden", parts: ["Wasser im Keller", "Wasser an der Treppe", "Wasser in der Stube"] });
  const r = run(world, { op: "time", minutes: 250 });
  assert.deepEqual(world.works[0].parts.map((p) => p.done), [true, true, false]);
  assert.ok(r.notes.some((n) => n.text === "Das Wasser steigt: Wasser an der Treppe eingetreten (2 von 3)"));
});

test("a calendar in weeks says which day it is, and a new world counts in days", () => {
  const world = play();
  assert.equal(playerView(world).game.clock.label, "Tag 1", "a day is a day");
  world.premise.time = { ...world.premise.time, unit: "Woche", unitPlural: "Wochen", minutes: 7 * 1440 };
  run(world, { op: "time", days: 2, hours: 3 });
  assert.equal(playerView(world).game.clock.label, "Woche 1, Tag 3");
  const premise = countInDays(normalizePremise({ title: "X", time: { unit: "Mond", unitPlural: "Monde", horizon: 9, lasts: { amount: 4, of: "Wochen" }, start: "im Herbst" } }));
  assert.deepEqual([premise.time.unit, premise.time.unitPlural, premise.time.minutes, premise.time.horizon, premise.time.start], ["Tag", "Tage", 1440, 9, "im Herbst"]);
});

test("a threat that moves by itself advances with the time, seen or not", () => {
  const world = play();
  run(world, { op: "work", name: "Das Wasser steigt", kind: "threat", of: 4, every: "2 Stunden", known: false, ends: "Der Keller läuft voll." });
  assert.equal(playerView(world).works.length, 0, "the figure does not know of it");
  run(world, { op: "time", minutes: 300 });
  assert.equal(world.works[0].at, 2);
  run(world, { op: "time", minutes: 600 });
  assert.equal(world.works[0].at, 4);
  assert.ok(world.works[0].done);
  assert.ok(world.game.log.some((l) => /ist voll/.test(l.text)), "the narrator is told");
});

test("works that move by themselves are counted from where they start", () => {
  const world = { works: [] };
  const w = addWork(world, { name: "Belagerung", of: 6, every: "1 Tag" }, { now: 1000 });
  assert.deepEqual(advanceWorks(world, 1000 + 1440 * 2 + 10).map((m) => m.steps), [2]);
  assert.equal(w.at, 2);
  assert.deepEqual(advanceWorks(world, 1000 + 1440 * 2 + 20), []);
});

test("a condition of the whole world is kept, shown and ended", () => {
  const world = play();
  const r = run(world, { op: "state", entry: "welt", name: "Schneesturm", text: "Es schneit waagrecht.", effect: "Wege dauern doppelt so lang", tone: "harm" });
  assert.equal(r.refused.length, 0);
  assert.equal(playerView(world).conditions[0].name, "Schneesturm");
  run(world, { op: "state-end", entry: "welt", state: "schneesturm" });
  assert.equal(playerView(world).conditions.length, 0);
});

test("an entry made in play takes its place, its profile and its time", () => {
  const world = play();
  run(world, { op: "move", to: "haus" });
  run(world, { op: "entry", name: "Keller", kind: "orte", summary: "Ein feuchter Keller.", in: "haus", size: "raum", known: true });
  run(world, { op: "entry", name: "Alte Vrena", kind: "personen", summary: "Eine Magd.", known: true, props: [{ name: "Alter", text: "um die siebzig" }] });
  run(world, { op: "entry", name: "Der Brand", kind: "ereignisse", summary: "Die Scheune brennt.", known: true });
  const view = playerView(world);
  assert.equal(view.entries.find((e) => e.id === "keller").in, "haus");
  const vrena = view.entries.find((e) => e.id === "alte-vrena");
  assert.equal(vrena.at, "haus", "who is met is where the figure stands");
  assert.equal(vrena.props[0].text, "um die siebzig");
  assert.ok(view.entries.find((e) => e.id === "der-brand").happened != null);
});

test("past events carry how long ago they were", () => {
  const world = play();
  const lawine = playerView(world).entries.find((e) => e.id === "lawine");
  assert.equal(lawine.when, "vor dreissig Wintern");
  assert.ok(lawine.ago > 60 * 24 * 365 * 29);
});

test("a tie whose other end nobody wrote is dropped when the world is settled", () => {
  const world = makeWorld();
  addTie(world, { a: "mara", b: "niemand", sort: "kin" });
  settleFabric(world);
  assert.ok(!world.ties.some((t) => t.b === "niemand"));
});

test("who the figure knows only by sight is not named by a tie, on either page", () => {
  const world = play("little");
  const jon = world.entries.find((e) => e.id === "jon");
  run(world, { op: "reveal", entry: "jon", as: "ein Säumer mit zwei Maultieren" });
  assert.ok(jon.known && jon.seenAs, "the figure knows him by sight only");
  run(world, { op: "tie", a: "jon", b: "figur", sort: "company", role: "Führer" }, { op: "tie", a: "jon", b: "figur", sort: "stance", level: 2 });
  const view = playerView(world);
  const figure = view.entries.find((e) => e.figure);
  const lines = [...figure.history, ...view.entries.find((e) => e.id === "jon").history].map((h) => h.text).join("\n");
  assert.match(lines, /Säumer mit zwei Maultieren/);
  assert.doesNotMatch(lines, /\bJon\b/, "his name stays out of what the player reads");
  assert.match(lines, /freundlich/, "a stance stands as a word");
  assert.doesNotMatch(lines, /Stufe/);
  assert.doesNotMatch(JSON.stringify(view), /\bJon\b/);
});
