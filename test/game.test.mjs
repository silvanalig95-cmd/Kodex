// Playing a game, with a stand-in narrator that answers from a script. What is checked
// here is the program's side: that the books are kept, that nothing sealed reaches the
// player, that dice stand, and that the world does not bend to what the player writes.

import assert from "node:assert/strict";
import { test } from "node:test";
import { createStepReader } from "../server/narrate.mjs";
import { createTable, parseDice } from "../server/table.mjs";
import { aheadDue, applyOps } from "../server/game.mjs";
import { createPlay } from "../server/turn.mjs";
import { premisePrompt } from "../server/prompts.mjs";
import { addEntry, addEvent, addRole, newWorld, normalizePremise, normalizeRules, normalizeTruth, nowMinutes, playerView, setStyle, settleLinks } from "../server/world.mjs";

const SECRET = "GEHEIM";

function makeWorld() {
  const world = newWorld({ text: "Probe" });
  world.premise = normalizePremise({
    title: "Probewelt",
    tagline: "Eine Welt zum Prüfen.",
    pitch: "Ein Hafen, ein Turm, eine Flut.",
    tone: "Knapp.",
    naming: "Schlicht.",
    scale: { space: "ein Hafen", time: "drei Tage" },
    time: { unit: "Tag", unitPlural: "Tage", horizon: 3, start: "am Morgen" },
    pressure: { name: "Die Flut", text: "Sie kommt." },
    kinds: [
      { id: "orte", name: "Ort", plural: "Orte", form: "place" },
      { id: "leute", name: "Person", plural: "Leute", form: "person" },
      { id: "dinge", name: "Ding", plural: "Dinge", form: "thing" },
    ],
    stats: [{ id: "atem", name: "Atem", text: "Bei 0 ist Schluss.", min: 0, max: 6, start: 4 }],
  });
  const { truth, threads } = normalizeTruth({
    backstory: `${SECRET} Der Turm ist hohl.`,
    secrets: [1, 2, 3].map((n) => ({ text: `${SECRET} Geheimnis ${n}`, clues: ["eine Spur"] })),
    threads: [{ id: "flut", title: "Die Flut", question: "Wer hält sie auf?", stakes: "Der Hafen.", known: true, ends: ["Sie kommt."] }],
  });
  world.truth = truth;
  world.threads = threads;
  addEntry(world, { id: "hafen", kind: "orte", name: "Hafen", summary: "Ein kleiner Hafen.", known: true, facts: [{ text: "Hier liegt [[anna-vogt|Annas]] Boot.", status: "fixed", known: true }, { text: `${SECRET} Unter dem Kai liegt Gold.`, status: "fixed", known: false }] }, "ground");
  addEntry(world, { id: "turm", kind: "orte", name: "Turm", summary: "Ein alter Turm.", known: true, facts: [{ text: "Die Tür klemmt.", status: "open", known: true }] }, "ground");
  addEntry(world, { id: "anna-vogt", kind: "leute", name: "Anna Vogt", summary: "Die Hafenmeisterin.", known: true, facts: [{ text: "Sie führt das Hafenbuch.", status: "fixed", known: true }, { text: `${SECRET} Sie hat Schulden.`, status: "fixed", known: false }] }, "people");
  addEntry(world, { id: "brief", kind: "dinge", name: "Der Brief", summary: `${SECRET} Ein Brief.`, known: false, facts: [] }, "ground");
  addEvent(world, { id: "markt", when: 1, title: "Markttag", text: "Im [[hafen|Hafen]] ist Markt.", status: "scheduled", known: true });
  addEvent(world, { id: "flut", when: 2, title: "Die Flut kommt", text: "Das Wasser steigt.", status: "scheduled", known: true });
  addEvent(world, { id: "fund", when: 2, title: `${SECRET} Fund`, text: `${SECRET} Jemand findet [[brief|den Brief]].`, status: "open", known: false });
  addRole(world, { id: "gast", name: "Ein Gast", text: "Du kommst im [[hafen|Hafen]] an.", place: "hafen" });
  normalizeRules(world, {
    traits: [{ id: "mut", name: "Mut", form: "stufe", min: 0, max: 5, start: 2, who: "alle", text: "Wie viel jemand wagt." }],
    rules: [
      { id: "wagnis", name: "Wagnis", general: true, known: true, when: "Wenn etwas ungewiss ist.", uses: ["mut"], how: "2W6 + Mut gegen 8.", outcomes: ["Es gelingt.", "Es misslingt."] },
      { id: "nachtruf", name: "Nachtruf", known: false, when: "Nachts.", uses: [], how: `${SECRET} Wer ruft, zieht eine Antwort.`, outcomes: ["Der Brunnen antwortet."] },
      { id: "marktrecht", name: "Marktrecht", known: true, when: "Am Markt.", uses: [], how: "Wer feilscht, vergleicht Mut gegen 3.", outcomes: ["Der Preis fällt."] },
    ],
  });
  settleLinks(world);
  for (const s of Object.values(world.stages)) s.state = "done";
  world.status = "ready";
  return world;
}

const OPENING = `@ruling {"kind":"plain"}
@text
Du steigst am [[hafen|Kai]] aus dem Boot. [[anna-vogt|Eine Frau mit einem Buch]] sieht auf.
@effects
{"op":"fact","entry":"figur","text":"Du bist seit heute hier."}
{"op":"value","trait":"mut","to":3}
{"op":"entry","name":"Seesack","kind":"dinge","summary":"Dein Seesack."}
{"op":"hold","entry":"seesack","holder":"figur"}
{"op":"move","to":"hafen"}
{"op":"time","segments":0}
@options ["Die Frau ansprechen","Zum Turm gehen"]`;

/** A table whose dice are known, and a narrator that answers from a list. */
function setup({ dice = [], knowledge } = {}) {
  const world = makeWorld();
  const script = [];
  const prompts = [];
  const claude = {
    version: () => "fake",
    async ask({ system, prompt }, onText = () => {}) {
      prompts.push({ system, prompt });
      const text = script.shift();
      if (text == null) throw new Error("the narrator was asked more often than the test expected: " + prompt.slice(-200));
      if (text instanceof Error) throw text;
      for (let i = 0; i < text.length; i += 23) onText(text.slice(i, i + 23));
      return { text, totalMs: 1, listPriceUsd: 0 };
    },
  };
  let saves = 0;
  const lacked = [];
  const play = createPlay({ claude, save: async () => { saves++; }, table: createTable((n) => (dice.length ? dice.shift() : 0) % n), note: async (item) => { lacked.push(item); } });
  const events = [];
  const emit = (e) => events.push(e);
  const begin = async () => { script.push(OPENING); await play.begin(world, { role: "gast", name: "Mara", knowledge }, emit); };
  return { world, script, prompts, play, events, emit, begin, saves: () => saves, lacked };
}

const viewText = (world) => JSON.stringify(playerView(world));

test("dice are read in the usual spellings", () => {
  assert.deepEqual(parseDice("2d6"), { count: 2, sides: 6, text: "2d6" });
  assert.equal(parseDice("W20").text, "1d20");
  assert.equal(parseDice("3w6").text, "3d6");
  assert.equal(parseDice("zwei Würfel"), null);
  const table = createTable((n) => n - 1);
  assert.deepEqual(table.roll("2d20", "low").faces, [20, 20]);
  assert.equal(table.roll("2d6").sum, 12);
});

test("an answer is read while it arrives, and the narration is passed on in pieces", () => {
  let heard = "";
  const reader = createStepReader((piece) => { heard += piece; });
  const text = `@ruling {"kind":"rule","rule":"wagnis"}\n@text\nDu greifst zu.\n@ ist kein Zeichen.\n@effects\n{"op":"time","segments":1}\nkaputt{\n@ask {"kind":"roll","rolls":[{"dice":"2d6"}]}\n@options ["Weiter"]`;
  for (let i = 0; i < text.length; i += 5) reader.feed(text.slice(i, i + 5));
  const reply = reader.end();
  assert.equal(reply.ruling.rule, "wagnis");
  assert.equal(reply.text, "Du greifst zu.\n@ ist kein Zeichen.");
  assert.equal(heard.trim(), reply.text);
  assert.deepEqual(reply.effects, [{ op: "time", segments: 1 }]);
  assert.equal(reply.ask.kind, "roll");
  assert.deepEqual(reply.options, ["Weiter"]);
  assert.equal(reply.broken.length, 1);
  // An answer without any marks is all narration.
  const plain = createStepReader();
  plain.feed("Nur Text.");
  assert.equal(plain.end().text, "Nur Text.");
});

test("a stranger starts with an almost empty Kodex and learns by playing", async () => {
  const t = await setup();
  await t.begin();
  const view = playerView(t.world);
  assert.equal(view.game.knowledge, "little");
  assert.deepEqual(view.entries.map((e) => e.name).sort(), ["Eine Frau mit einem Buch", "Hafen", "Mara", "Seesack"]);
  const anna = view.entries.find((e) => e.id === "anna-vogt");
  assert.equal(anna.summary, "", "who she is stays hidden until the figure learns her name");
  assert.equal(anna.facts.length, 0);
  assert.equal(view.entries.find((e) => e.id === "hafen").facts.length, 0, "common knowledge is not the stranger's knowledge");
  assert.deepEqual(view.events, []);
  assert.deepEqual(view.threads, []);
  assert.deepEqual(view.rules.map((r) => r.id), ["wagnis"], "only the game's basic rule is known at the start");
  const figure = view.entries.find((e) => e.figure);
  assert.deepEqual(figure.values.map((v) => [v.trait, v.value]), [["atem", 4], ["mut", 3]]);
  assert.equal(view.entries.find((e) => e.id === "seesack").holder, figure.id);
  assert.equal(view.game.place, "hafen");
  assert.deepEqual(view.game.options, ["Die Frau ansprechen", "Zum Turm gehen"]);
  assert.ok(view.game.items.some((i) => i.t === "tell" && i.text.includes("[[hafen|Kai]]")));
  assert.ok(!viewText(t.world).includes(SECRET), "nothing sealed reaches the player");

  // She gives her name, and tells something that was already written.
  t.script.push(`@ruling {"kind":"plain"}\n@text\n„[[anna-vogt|Anna Vogt]]“, sagt sie.\n@effects\n{"op":"time","segments":1}\n{"op":"reveal","entry":"anna-vogt","facts":["f1"],"how":"heard","from":"anna-vogt"}\n{"op":"reveal","entry":"anna-vogt","facts":["f9"]}`);
  await t.play.act(t.world, "Ich frage die Frau nach ihrem Namen.", t.emit);
  const after = playerView(t.world).entries.find((e) => e.id === "anna-vogt");
  assert.equal(after.name, "Anna Vogt");
  assert.equal(after.summary, "Die Hafenmeisterin.");
  assert.deepEqual(after.facts.map((f) => [f.id, f.source.how, f.source.from]), [["f1", "heard", "anna-vogt"]]);
  assert.equal(after.sealedFacts, 1);
  assert.equal(t.world.game.clock.at, 7 * 60 + 240, "the story began in the morning; a step still written in segments counts as a sixth of the day");
  assert.match(t.world.game.refused.join(" "), /keine Tatsache f9/, "what the program refused is told to the narrator");
  t.script.push(`@ruling {"kind":"plain"}\n@text\nNichts.\n@effects\n{"op":"time","segments":0}`);
  await t.play.act(t.world, "Ich warte.", t.emit);
  assert.match(t.prompts.at(-1).prompt, /Vom Programm abgelehnt[\s\S]*keine Tatsache f9/);
  assert.ok(!viewText(t.world).includes(SECRET));
});

test("someone who lives there knows what everyone knows", async () => {
  const t = await setup({ knowledge: "much" });
  await t.begin();
  const view = playerView(t.world);
  assert.ok(view.entries.some((e) => e.id === "turm"));
  assert.equal(view.entries.find((e) => e.id === "anna-vogt").facts.length, 1);
  assert.deepEqual(view.events.map((e) => e.id), ["markt", "flut"]);
  assert.deepEqual(view.rules.map((r) => r.id).sort(), ["marktrecht", "wagnis"]);
  assert.ok(!view.entries.some((e) => e.id === "brief"));
  assert.ok(!viewText(t.world).includes(SECRET));

  const some = await setup({ knowledge: "some" });
  await some.begin();
  const names = playerView(some.world).entries.map((e) => e.id);
  assert.ok(names.includes("turm") && !names.includes("brief"));
});

test("the narrator can say no, and then nothing changes", async () => {
  const t = await setup();
  await t.begin();
  const before = JSON.stringify([t.world.game.clock, t.world.entries]);
  t.script.push(`@ruling {"kind":"not-yours"}\n@text\nOb es einen Geheimgang gibt, liegt nicht bei dir. Du kannst die Wand absuchen.\n@effects\n{"op":"value","trait":"mut","to":5}\n{"op":"time","segments":3}`);
  await t.play.act(t.world, "Ich finde einen Geheimgang in den Turm.", t.emit);
  assert.equal(JSON.stringify([t.world.game.clock, t.world.entries]), before);
  const last = playerView(t.world).game.items.at(-1);
  assert.equal(last.t, "no");
  assert.equal(last.kind, "not-yours");
});

test("a roll is asked for, rolled once by the program, and stands", async () => {
  const t = await setup({ dice: [2, 4] }); // 3 and 5
  await t.begin();
  t.script.push(`@ruling {"kind":"rule","rule":"wagnis"}\n@text\nDie Tür klemmt. Du setzt die Schulter an.\n@effects\n{"op":"time","segments":1}\n@ask {"kind":"roll","rule":"wagnis","label":"Die Tür aufdrücken","stakes":"Du bist drin.","price":"Atem","optional":true,"rolls":[{"label":"Du","dice":"2W6","add":[{"label":"Mut","trait":"mut"},{"label":"Unbekannt","trait":"gibtsnicht"}]}],"target":8}`);
  await t.play.act(t.world, "Ich drücke die Turmtür auf.", t.emit);
  const ask = playerView(t.world).game.ask;
  assert.equal(ask.kind, "roll");
  assert.equal(ask.show, "dice");
  assert.deepEqual(ask.rolls[0].add.map((a) => [a.label, a.value]), [["Mut", 3]], "the program reads the value from the books");
  assert.equal(ask.optional, true);
  assert.ok(!("hidden" in ask) && !("warnings" in ask));
  assert.equal(ask.free, true, "a roll the figure may leave says so");

  t.script.push(`@ruling {"kind":"rule","rule":"wagnis"}\n@text\nDie Tür gibt nach.\n@effects\n{"op":"settle","entry":"turm","fact":"f1","text":"Die Tür steht offen."}\n{"op":"settle","entry":"hafen","fact":"f1","text":"Hier liegt kein Boot."}\n{"op":"value","trait":"atem","by":-9,"why":"die Tür"}\n{"op":"time","segments":0}`);
  await t.play.answer(t.world, { id: ask.id, go: true }, t.emit);
  const table = t.world.game.story.find((i) => i.t === "table");
  assert.deepEqual(table.rolls[0].faces, [3, 5]);
  assert.equal(table.rolls[0].total, 11);
  assert.equal(table.outcome, "erreicht");
  assert.match(t.prompts.at(-1).prompt, /Ergebnis am Spieltisch[\s\S]*2d6 \[3, 5\][\s\S]*= 11 gegen 8[\s\S]*gibtsnicht/);
  assert.equal(t.world.game.ask, null);
  await assert.rejects(() => t.play.answer(t.world, { id: ask.id, go: true }, t.emit), { code: "no-ask" }, "nobody rolls twice");

  const turm = t.world.entries.find((e) => e.id === "turm");
  assert.equal(turm.facts[0].text, "Die Tür steht offen.");
  assert.equal(turm.facts[0].status, "fixed");
  assert.match(t.world.entries.find((e) => e.id === "hafen").facts[0].text, /Boot/, "a fixed fact cannot be rewritten");
  assert.match(t.world.game.refused.join(" "), /steht fest/);
  const figure = playerView(t.world).entries.find((e) => e.figure);
  assert.equal(figure.values.find((v) => v.trait === "atem").value, 0, "a value stops at its bound");
  assert.ok(figure.history.some((h) => /Atem 4 → 0 \[Untergrenze erreicht\] \(die Tür\)/.test(h.text)));
});

test("the figure may step back from a roll that is still open", async () => {
  const t = await setup();
  await t.begin();
  t.script.push(`@ruling {"kind":"rule","rule":"wagnis"}\n@text\nDer Sprung ist weit.\n@effects\n{"op":"time","segments":0}\n@ask {"kind":"roll","label":"Springen","optional":true,"rolls":[{"label":"Du","dice":"2d6"}],"target":9}`);
  await t.play.act(t.world, "Ich springe aufs andere Boot.", t.emit);
  t.script.push(`@ruling {"kind":"plain"}\n@text\nDu bleibst stehen.\n@effects\n{"op":"time","segments":0}`);
  await t.play.answer(t.world, { id: t.world.game.ask.id, back: true }, t.emit);
  assert.ok(!t.world.game.story.some((i) => i.t === "table"), "no dice were rolled");
  assert.match(t.prompts.at(-1).prompt, /tritt zurück/);
});

test("the world rolls by itself, choices and bids go back to the narrator", async () => {
  const t = await setup({ dice: [5, 0] });
  await t.begin();
  t.script.push(
    `@ruling {"kind":"rule","rule":"wagnis"}\n@text\nDer Wind dreht.\n@effects\n{"op":"time","segments":0}\n@ask {"kind":"roll","by":"world","label":"Der Wind","rolls":[{"label":"Wind","dice":"1d6"},{"label":"Wetter","draw":["Regen","Nebel","Sonne"],"count":1}]}`,
    `@ruling {"kind":"plain"}\n@text\nEs regnet.\n@effects\n{"op":"time","segments":0}\n@ask {"kind":"compare","label":"Mut gegen 3","left":{"label":"Mut","trait":"mut"},"right":{"label":"Schwelle","value":3}}`,
    `@ruling {"kind":"plain"}\n@text\nDu bleibst.\n@effects\n{"op":"time","segments":0}\n@ask {"kind":"choose","prompt":"Wohin?","options":[{"id":"a","label":"Unter das Dach"},{"id":"b","label":"Ins Boot","note":"nass"}]}`,
  );
  await t.play.act(t.world, "Ich sehe zum Himmel.", t.emit);
  const tables = t.world.game.story.filter((i) => i.t === "table");
  assert.deepEqual(tables.map((i) => i.show), ["dice", "compare"]);
  assert.deepEqual(tables[0].rolls[0].faces, [6]);
  assert.deepEqual(tables[0].rolls[1].drawn, ["Regen"]);
  assert.equal(tables[1].outcome, "erreicht");
  assert.equal(t.world.game.ask.kind, "choose");
  await assert.rejects(() => t.play.answer(t.world, { id: t.world.game.ask.id, option: "z" }, t.emit), { code: "bad-answer" });
  t.script.push(`@ruling {"kind":"plain"}\n@text\nDu stehst trocken.\n@effects\n{"op":"time","segments":0}\n@ask {"kind":"number","prompt":"Wie viel bietest du?","min":0,"max":4,"hidden":{"label":"Gegengebot","value":2}}`);
  await t.play.answer(t.world, { id: t.world.game.ask.id, option: "a" }, t.emit);
  assert.match(t.prompts.at(-1).prompt, /gewählt: Unter das Dach/);
  assert.ok(!JSON.stringify(playerView(t.world).game.ask).includes("Gegengebot"), "a hidden number stays hidden until the bid is made");
  t.script.push(`@ruling {"kind":"plain"}\n@text\nAbgemacht.\n@effects\n{"op":"time","segments":0}`);
  await t.play.answer(t.world, { id: t.world.game.ask.id, number: 3 }, t.emit);
  assert.match(t.prompts.at(-1).prompt, /geboten: 3; Gegengebot: 2/);
});

test("values, states, rules and kinds can appear, change and fall away during play", async () => {
  const t = await setup();
  await t.begin();
  t.script.push(`@ruling {"kind":"plain"}\n@text\nDu flickst das Netz.\n@effects
{"op":"value","trait":"handgriff","to":2}
{"op":"trait","name":"Handgriff","form":"stufe","min":0,"max":5,"text":"Wie gut jemand flickt."}
{"op":"value","trait":"handgriff","to":2,"why":"gelernt"}
{"op":"state","name":"Wunde Hände","text":"Aufgerissen.","effect":"Nachteil beim Klettern","until":"ein Tag Ruhe"}
{"op":"kind","name":"Amt","plural":"Ämter","form":"group","text":"Behörden."}
{"op":"entry","name":"Hafenamt","kind":"Amt","summary":"Das Amt am Kai.","facts":[{"text":"Es schliesst mittags."}]}
{"op":"rule","name":"Netzflicken","when":"Wenn ein Netz reisst.","how":"Handgriff gegen 2.","outcomes":["Es hält."],"look":"Werkbank"}
{"op":"rule-status","rule":"marktrecht","status":"suspended","why":"die Flut"}
{"op":"bounds","trait":"atem","max":3,"why":"die Flut"}
{"op":"prop","entry":"seesack","name":"Gewicht","text":"schwer"}
{"op":"question","entry":"hafenamt","text":"Wer leitet es?"}
{"op":"thread","title":"Das Netz","question":"Hält es?","stakes":"Der Fang."}
{"op":"event","title":"Amtstag","when":3,"text":"Das Amt öffnet.","known":true}
{"op":"time","segments":2}`);
  await t.play.act(t.world, "Ich flicke das Netz.", t.emit);
  const view = playerView(t.world);
  const figure = view.entries.find((e) => e.figure);
  assert.equal(figure.values.find((v) => v.trait === "handgriff").value, 2);
  assert.deepEqual(figure.states.map((s) => s.name), ["Wunde Hände"]);
  const atem = figure.values.find((v) => v.trait === "atem");
  assert.deepEqual([atem.value, atem.max], [3, 3], "a narrower bound pulls the value down with it");
  const amt = view.entries.find((e) => e.id === "hafenamt");
  assert.equal(view.premise.kinds.find((k) => k.id === amt.kind).form, "group");
  assert.deepEqual(amt.open, ["Wer leitet es?"]);
  assert.equal(view.rules.find((r) => r.id === "netzflicken").look, "werkbank");
  assert.ok(!view.rules.some((r) => r.id === "marktrecht"), "a stranger never learned of that rule");
  assert.equal(t.world.rules.find((r) => r.id === "marktrecht").status, "suspended");
  assert.equal(view.entries.find((e) => e.id === "seesack").props[0].text, "schwer");
  assert.ok(view.threads.some((x) => x.title === "Das Netz"));
  assert.ok(view.events.some((x) => x.title === "Amtstag"));
  assert.match(t.world.game.refused.join(" "), /keinen Wert „handgriff“/, "a value must exist before it is given");
  const notes = view.game.items.filter((i) => i.t === "note").map((i) => i.text);
  assert.ok(notes.includes("Neuer Wert: Handgriff") && notes.includes("Neue Regel: Netzflicken") && notes.includes("Neu im Kodex: Hafenamt"));
});

test("time follows what happens, not that something was done", async () => {
  const t = await setup();
  await t.begin();
  const step = (effects) => `@ruling {"kind":"plain"}\n@text\nEs geschieht.\n@effects\n${effects}`;
  const clock = () => ({ ...t.world.game.clock });
  const spans = () => playerView(t.world).game.items.filter((i) => i.t === "note" && i.kind === "span");
  // The world says its story begins «am Morgen»: the first day is seven hours old.
  assert.deepEqual(clock(), { unit: 1, at: 420 });

  // A glance, and a step that names no time at all: nothing passes, and nothing is said about time.
  t.script.push(step(`{"op":"time","minutes":0,"now":"früher Morgen"}`), step(`{"op":"fact","entry":"figur","text":"Du hast dich umgesehen."}`));
  await t.play.act(t.world, "Ich sehe mich um.", t.emit);
  await t.play.act(t.world, "Ich denke nach.", t.emit);
  assert.deepEqual(clock(), { unit: 1, at: 420, now: "früher Morgen" }, "an input alone moves no clock");
  assert.equal(spans().length, 0);

  // Each answer says how long it took, in ordinary spans; the program adds them up.
  t.script.push(step(`{"op":"time","minutes":3}`), step(`{"op":"time","minutes":40}`), step(`{"op":"time","hours":2,"minutes":30,"now":"später Vormittag"}`));
  await t.play.act(t.world, "Ich frage Anna etwas.", t.emit);
  assert.deepEqual(clock(), { unit: 1, at: 423, now: "früher Morgen" }, "a few minutes leave the moment's name alone");
  await t.play.act(t.world, "Ich durchsuche den Turm.", t.emit);
  await t.play.act(t.world, "Ich wandere um die Bucht.", t.emit);
  assert.deepEqual(clock(), { unit: 1, at: 613, now: "später Vormittag" });
  assert.deepEqual(spans().map((n) => [n.text, n.now]), [["Vergangen: 3 Minuten", "früher Morgen"], ["Vergangen: 40 Minuten", "früher Morgen"], ["Vergangen: 2 Stunden 30 Minuten", "später Vormittag"]]);
  const view = playerView(t.world).game.clock;
  assert.deepEqual([view.label, view.now, view.since, view.lasts], ["Tag 1", "später Vormittag", "3 Stunden 13 Minuten", "1 Tag"]);
  assert.ok(!("at" in view) && !("segment" in view));

  // A long stretch without new words for the moment drops the old ones; nonsense passes no time.
  t.script.push(step(`{"op":"time","hours":5}`), step(`{"op":"time","hours":"viel"}\n{"op":"time","minutes":-30}\n{"op":"time"}`));
  await t.play.act(t.world, "Ich warte am Kai.", t.emit);
  assert.deepEqual(clock(), { unit: 1, at: 913 });
  await t.play.act(t.world, "Ich warte.", t.emit);
  assert.deepEqual(clock(), { unit: 1, at: 913 });

  // Several days at once: the calendar comes in, and one note says which day it is.
  t.script.push(step(`{"op":"time","days":2,"now":"gegen Mittag"}`), step(`{"op":"time","minutes":0,"now":"Mittag"}`));
  await t.play.act(t.world, "Ich liege zwei Tage krank.", t.emit);
  assert.deepEqual(clock(), { unit: 3, at: 913, now: "Mittag" });
  const days = playerView(t.world).game.items.filter((i) => i.t === "note" && i.kind === "time").map((i) => i.text);
  assert.deepEqual(days, ["Tag 3 beginnt."]);
  assert.equal(spans().at(-1).text, "Vergangen: 2 Tage");
  assert.match(t.prompts.at(-1).system, /nie daran, dass gehandelt wurde/, "the narrator is told how to measure");
  assert.match(t.prompts.at(-1).prompt, /Zeit: Tag 3 von etwa 3; jetzt: „gegen Mittag“\. Die Zeiteinheit „Tag“ dauert 1 Tag; von der laufenden sind 15 Stunden vorbei, Tag 4 beginnt in 9 Stunden\. Seit Beginn dieser Geschichte: 2 Tage 8 Stunden\./, "and where the story stands");
  assert.match(t.prompts[1].prompt, /jetzt: \(noch nicht benannt/, "at first the moment has no name yet");
});

test("the world moves by itself when the figure lingers", async () => {
  const t = await setup();
  await t.begin();
  const step = (effects) => `@ruling {"kind":"plain"}\n@text\nEs geschieht.\n@effects\n${effects}`;
  const told = () => /Die Figur verweilt seit \d+ Schritten/.test(t.prompts.at(-1).prompt);
  // Four short steps are room to look around.
  for (let i = 0; i < 4; i++) { t.script.push(step(`{"op":"time","minutes":2}`)); await t.play.act(t.world, "Ich frage nach.", t.emit); assert.ok(!told(), `step ${i + 1}`); }
  // With the fifth the narrator is told to let the world act, but not with every step after it.
  t.script.push(step(`{"op":"time","minutes":2}`));
  await t.play.act(t.world, "Ich frage weiter.", t.emit);
  assert.ok(told(), "after five quiet steps the narrator is told");
  t.script.push(step(`{"op":"time","minutes":2}`));
  await t.play.act(t.world, "Ich frage noch einmal.", t.emit);
  assert.ok(!told(), "the reminder does not come with every step");
  // A longer stretch counts as the world having moved: the count starts again.
  t.script.push(step(`{"op":"time","hours":1}`), step(`{"op":"time","minutes":1}`), step(`{"op":"time","minutes":1}`));
  await t.play.act(t.world, "Ich gehe zum Turm.", t.emit);
  await t.play.act(t.world, "Ich sehe mich um.", t.emit);
  await t.play.act(t.world, "Ich sehe genauer hin.", t.emit);
  assert.ok(!told());
});

test("a world that does not say how long its unit lasts learns it once, and an older clock is carried over", async () => {
  const t = await setup();
  t.world.premise.time.unit = "Markt";
  await t.begin();
  const step = (effects) => `@ruling {"kind":"plain"}\n@text\nEs geschieht.\n@effects\n${effects}`;
  t.script.push(step(`{"op":"time","minutes":10}`));
  await t.play.act(t.world, "Ich sehe mich um.", t.emit);
  assert.match(t.prompts.at(-1).prompt, /Wie lange „Markt“ dauert, steht noch nicht fest/);
  t.script.push(step(`{"op":"time","unitLasts":{"days":7},"hours":1}`), step(`{"op":"time","unitLasts":{"days":2},"days":3}`));
  await t.play.act(t.world, "Ich gehe los.", t.emit);
  assert.equal(t.world.premise.time.minutes, 7 * 24 * 60);
  await t.play.act(t.world, "Ich reise weiter.", t.emit);
  assert.equal(t.world.premise.time.minutes, 7 * 24 * 60, "only once");
  assert.deepEqual({ ...t.world.game.clock }, { unit: 1, at: 70 + 3 * 24 * 60 });
  assert.match(t.prompts.at(-1).prompt, /Die Zeiteinheit „Markt“ dauert 7 Tage/);
  // A clock from before: the fourth of six segments, 40 % gone, becomes its share of the unit.
  t.world.game.clock = { unit: 2, segment: 3, part: 0.4 };
  assert.equal(playerView(t.world).game.clock.label, "Markt 2, Tag 4", "inside a unit longer than a day, the day is said too");
  assert.deepEqual({ ...t.world.game.clock }, { unit: 2, at: Math.round((3.4 / 6) * 7 * 24 * 60) });
  // A step still written in segments counts as sixths of the unit.
  t.script.push(step(`{"op":"time","segments":1}`));
  await t.play.act(t.world, "Ich warte.", t.emit);
  assert.equal(t.world.game.clock.at, Math.round((3.4 / 6) * 7 * 24 * 60) + (7 * 24 * 60) / 6);
});

test("a story begins somewhere inside its first unit, and a night's sleep brings the next day", async () => {
  const opening = (time) => OPENING.replace(/\{"op":"time"[^}]*\}/, time);
  assert.notEqual(opening("X"), OPENING, "the opening names a time");

  // The narrator says the hour with the first step.
  let t = await setup();
  t.script.push(opening(`{"op":"time","minutes":0,"now":"später Nachmittag","into":{"hours":16}}`));
  await t.play.begin(t.world, { role: "gast", name: "Mara", knowledge: "little" }, t.emit);
  assert.deepEqual({ ...t.world.game.clock }, { unit: 1, at: 16 * 60, now: "später Nachmittag" });
  assert.equal(playerView(t.world).game.clock.since, "keine Zeit");
  assert.match(t.prompts.at(-1).prompt, /"into":\{"hours":6\}/, "the opening asks for it");
  const step = (effects) => `@ruling {"kind":"plain"}\n@text\nEs geschieht.\n@effects\n${effects}`;
  t.script.push(step(`{"op":"time","hours":14,"now":"früher Morgen","into":{"hours":2}}`), step(`{"op":"time","minutes":0}`));
  await t.play.act(t.world, "Ich schlafe bis zum Morgen.", t.emit);
  assert.match(t.prompts.at(-2).prompt, /Tag 2 beginnt in 8 Stunden/, "the narrator is told when the next day begins");
  assert.deepEqual({ ...t.world.game.clock }, { unit: 2, at: 6 * 60, now: "früher Morgen" }, "the night brought day 2; a later \"into\" changes nothing");
  assert.equal(playerView(t.world).game.clock.since, "14 Stunden");

  // Without an hour, the words for the moment place a day's start; other words leave it at the beginning.
  t = await setup();
  t.script.push(opening(`{"op":"time","minutes":0,"now":"gegen Mittag"}`));
  await t.play.begin(t.world, { role: "gast", name: "Mara", knowledge: "little" }, t.emit);
  assert.equal(t.world.game.clock.at, 12 * 60);
  t = await setup();
  t.world.premise.time.start = "";
  t.script.push(opening(`{"op":"time","minutes":0,"now":"im dritten Jahr des Friedens"}`));
  await t.play.begin(t.world, { role: "gast", name: "Mara", knowledge: "little" }, t.emit);
  assert.equal(t.world.game.clock.at, 0);
});

test("the calendar does not wait", async () => {
  const t = await setup();
  await t.begin();
  // Half a day passes; then a whole one. The new day brings the calendar in by itself.
  t.script.push(
    `@ruling {"kind":"plain"}\n@text\nDu schläfst lange.\n@effects\n{"op":"event","id":"flut","done":true}\n{"op":"time","segments":7}`,
    `@ruling {"kind":"plain"}\n@text\nAm Morgen steht das Wasser im [[hafen|Hafen]].\n@effects\n{"op":"event","id":"flut","done":true,"text":"Der Kai ist überspült.","known":true}\n{"op":"time","segments":0}\n@options ["Aufs Dach steigen"]`,
  );
  await t.play.act(t.world, "Ich lege mich schlafen.", t.emit);
  const g = t.world.game;
  assert.deepEqual(g.clock, { unit: 2, at: 11 * 60 }, "from seven in the morning, 28 hours on");
  const markt = t.world.events.find((e) => e.id === "markt");
  assert.equal(markt.done.auto, true, "what was due and unattended has happened anyway");
  assert.equal(t.world.events.find((e) => e.id === "flut").done.unit, 2);
  assert.match(t.world.game.story.map((i) => i.text || "").join(" "), /Tag 2 beginnt/);
  assert.match(t.prompts.at(-1).prompt, /Tag 2 beginnt[\s\S]*Zwischenstück/);
  assert.match(t.prompts.at(-1).prompt, /Fällig im Kalender[\s\S]*flut[\s\S]*fund/);
  assert.match(t.prompts.at(-1).prompt, /Vom Programm abgelehnt[\s\S]*erst in Tag 2 an der Reihe/, "nothing happens before its time");
  assert.ok(playerView(t.world).events.find((e) => e.id === "flut"), "the flood was noticed");
  assert.ok(!viewText(t.world).includes(SECRET), "what happens unseen stays unseen");

  // Nobody deals with the find; when day 3 begins it has happened without the figure.
  // A new day always opens with an interlude, also when the calendar holds nothing for it.
  t.script.push(
    `@ruling {"kind":"plain"}\n@text\nDu wartest.\n@effects\n{"op":"time","segments":6}`,
    `@ruling {"kind":"plain"}\n@text\nDer dritte Tag beginnt grau.\n@effects\n{"op":"time","segments":0}`,
  );
  await t.play.act(t.world, "Ich warte einen Tag.", t.emit);
  assert.equal(t.world.events.find((e) => e.id === "fund").done.auto, true);
  assert.match(t.prompts.at(-1).prompt, /Tag 3 beginnt[\s\S]*nichts vorgeschrieben/);
});

test("a rule the world lacks is written when it is needed, and scenes close", async () => {
  const t = await setup();
  await t.begin();
  t.script.push(
    `@ruling {"kind":"invent","need":"Ein Wettstreit zwischen zwei Möwen."}`,
    JSON.stringify({ traits: [{ id: "biss", name: "Biss", form: "stufe", min: 0, max: 5, start: null, who: "Möwen", text: "Wie frech." }], rule: { id: "moewenstreit", name: "Möwenstreit", when: "Wenn zwei Möwen streiten.", uses: ["biss"], how: "1W6 + Biss gegeneinander.", outcomes: ["Eine fliegt davon."], look: "duell" } }),
    `@ruling {"kind":"rule","rule":"moewenstreit"}\n@text\nDie Möwen gehen aufeinander los.\n@effects\n{"op":"time","segments":1}\n{"op":"scene-end","summary":"Mara sah am [[hafen|Hafen]] zwei Möwen streiten."}`,
  );
  await t.play.act(t.world, "Ich hetze meine Möwe auf die andere.", t.emit);
  assert.match(t.prompts[t.prompts.length - 2].prompt, /ein neues Verfahren mitten im Spiel[\s\S]*Wettstreit zwischen zwei Möwen/);
  const view = playerView(t.world);
  assert.equal(view.rules.find((r) => r.id === "moewenstreit").look, "duell");
  assert.ok(t.world.traits.some((x) => x.id === "biss"));
  assert.match(t.prompts.at(-1).prompt, /Neue Regel moewenstreit · Möwenstreit/);
  assert.equal(view.game.scene, 2);
  assert.equal(view.game.chronicle.length, 1);
  assert.equal(t.prompts.at(-1).system, t.prompts[0].system, "the world text is reused word for word, scene after scene");
  assert.match(t.prompts.at(-1).prompt, /Seither geändert[\s\S]*Die Spielfigur kennt jetzt Anna Vogt/, "and everything that changed since travels along");
  // Only when the list of changes has grown long is the world written out anew.
  for (let i = 0; i < 400; i++) t.world.game.log.push({ turn: 1, unit: 1, text: `Füllzeile ${i}: ${"x".repeat(60)}` });
  t.script.push(`@ruling {"kind":"plain"}\n@text\nStille.\n@effects\n{"op":"time","segments":0}`);
  await t.play.act(t.world, "Ich warte.", t.emit);
  assert.notEqual(t.prompts.at(-1).system, t.prompts[0].system);
  assert.ok(!/Füllzeile/.test(t.prompts.at(-1).prompt));
  assert.ok(t.events.some((e) => e.t === "busy"));
});

test("a step that fails is owed and can be taken up again; a story can end", async () => {
  const t = await setup();
  await t.begin();
  t.script.push(new Error("line down"));
  await assert.rejects(() => t.play.act(t.world, "Ich gehe zum Turm.", t.emit), /line down/);
  assert.equal(playerView(t.world).game.owed, true);
  assert.equal(t.world.game.story.at(-1).t, "act", "what the figure did stands");
  await assert.rejects(() => t.play.act(t.world, "Doch lieber ans Wasser.", t.emit), { code: "owed" });
  t.script.push(`@ruling {"kind":"plain"}\n@text\nDu steigst zum [[turm|Turm]] hinauf und gehst fort.\n@effects\n{"op":"move","to":"turm"}\n{"op":"time","segments":1}\n{"op":"end","text":"Mara verlässt den Hafen."}`);
  await t.play.resume(t.world, t.emit);
  const view = playerView(t.world);
  assert.equal(view.game.owed, false);
  assert.deepEqual(view.game.visited, ["hafen", "turm"]);
  assert.equal(view.game.over.text, "Mara verlässt den Hafen.");
  await assert.rejects(() => t.play.act(t.world, "Ich kehre um.", t.emit), { code: "over" });
  // The world goes on: a new figure may start, and knows nothing of what the first one learned.
  t.script.push(OPENING);
  await t.play.begin(t.world, { role: "gast", name: "Jon" }, t.emit);
  const again = playerView(t.world);
  assert.equal(again.entries.filter((e) => e.figure).length, 1);
  assert.ok(!again.entries.some((e) => e.id === "turm"));
  assert.ok(t.saves() > 5);
});

test("what lies ahead is written in the background, sealed, and holds when the figure gets there", async () => {
  const t = setup();
  await t.begin();
  assert.equal(aheadDue(t.world), true, "right after the opening there is something to write ahead");

  // The request changes nothing by itself and travels in the same frame as a step.
  t.script.push(
    [
      "Hier ist, was dahinter liegt:",
      `{"type":"entry","name":"Die Salzgasse","kind":"orte","summary":"Eine enge Gasse hinter dem [[hafen|Hafen]].","known":true,"facts":[{"text":"Hier wird nachts verladen.","status":"fixed","known":false},{"text":"Die Laternen brennen nicht.","status":"open","known":true}]}`,
      `{"type":"entry","name":"Hafen","kind":"orte","summary":"Ein anderer Hafen.","facts":[]}`,
      `{"type":"entry","name":"Der Lotse","kind":"leute","summary":"${SECRET} Er kennt die Untiefen.","known":false,"facts":[{"text":"${SECRET} Er schuldet Anna Geld.","status":"fixed","known":false}]},`,
      `{"type":"event","when":1,"title":"Ein Schiff läuft ein","text":"Niemand erwartet es.","status":"scheduled","known":false}`,
      `{"type":"event","when":3,"title":"Noch eines","text":"Zu viel.","status":"scheduled"}`,
      "kaputt {",
    ].join("\n"),
  );
  const before = JSON.stringify(t.world.entries);
  const result = await t.play.ahead(t.world);
  assert.equal(JSON.stringify(t.world.entries), before, "asking changes nothing");
  assert.match(t.prompts.at(-1).prompt, /# Aufgabe: vorausschreiben/);
  assert.equal(t.prompts.at(-1).system, t.prompts.at(-2).system, "the world text is the one the steps use");
  assert.equal(result.items.length, 5);

  // A turn may pass while the answer is on its way; it is then taken into the world as it is.
  t.script.push(`@ruling {"kind":"plain"}\n@text\nDu wartest.\n@effects\n{"op":"time","segments":1}`);
  await t.play.act(t.world, "Ich warte.", t.emit);
  const taken = await t.play.settleAhead(t.world, result);
  assert.equal(taken, 3, "two new entries and one event; what exists already holds, and one event is enough");

  const gasse = t.world.entries.find((e) => e.id === "die-salzgasse");
  assert.equal(gasse.known, false);
  assert.equal(gasse.common, true);
  assert.deepEqual(gasse.facts.map((f) => [f.known, f.common]), [[false, false], [false, true]]);
  assert.equal(t.world.entries.find((e) => e.id === "hafen").summary, "Ein kleiner Hafen.");
  const ship = t.world.events.find((e) => e.title === "Ein Schiff läuft ein");
  assert.equal(ship.when, 2, "what is written ahead lies in the future");
  assert.equal(ship.known, false);
  assert.ok(!t.world.events.some((e) => e.title === "Noch eines"));

  // The player sees nothing of it, the narrator finds it among the changes.
  assert.ok(!viewText(t.world).includes(SECRET));
  assert.ok(!viewText(t.world).includes("Salzgasse"));
  assert.equal(aheadDue(t.world), false, "not again in the same scene and place");
  t.script.push(`@ruling {"kind":"plain"}\n@text\nHinter den Schuppen öffnet sich [[die-salzgasse|eine enge Gasse]].\n@effects\n{"op":"move","to":"die-salzgasse"}\n{"op":"time","segments":1}`);
  await t.play.act(t.world, "Ich gehe hinter die Schuppen.", t.emit);
  assert.match(t.prompts.at(-1).prompt, /Vorausgeschrieben[^\n]*\n### die-salzgasse · Die Salzgasse/);
  assert.match(t.prompts.at(-1).prompt, /Hier wird nachts verladen\./);
  assert.equal(gasse.known, true);
  assert.equal(t.world.game.place, "die-salzgasse");
  assert.ok(viewText(t.world).includes("Die Salzgasse"), "the figure has found it");
  assert.ok(!viewText(t.world).includes("Hier wird nachts verladen."), "what is sealed stays sealed until the narration reveals it");

  // A new place, a few turns on: time to write ahead again. A game that has moved on to another figure takes nothing.
  t.script.push(`@ruling {"kind":"plain"}\n@text\nNichts regt sich.\n@effects\n{"op":"time","segments":0}`);
  await t.play.act(t.world, "Ich sehe mich um.", t.emit);
  assert.equal(aheadDue(t.world), true);
  assert.equal(await t.play.settleAhead(t.world, { mark: { ...result.mark, figure: "jemand-anderes" }, items: [{ type: "entry", name: "Zu spät", kind: "orte" }] }), 0);
  assert.ok(!t.world.entries.some((e) => e.id === "zu-spaet"));
});

test("the player's style reaches the premise writer and the narrator, and can change later", async () => {
  const seeded = newWorld({ text: "", style: "  trocken und lakonisch, wie ein Polizeibericht  " });
  assert.equal(seeded.seed.style, "trocken und lakonisch, wie ein Polizeibericht");
  const asked = premisePrompt({ seed: seeded.seed, others: [] });
  assert.match(asked, /## Erzählstil[\s\S]*trocken und lakonisch[\s\S]*übernimm nichts daraus/);
  assert.ok(!premisePrompt({ seed: newWorld({}).seed, others: [] }).includes("## Erzählstil"), "no wish, no section");

  const t = await setup();
  await t.begin();
  assert.equal(playerView(t.world).style, "");
  assert.ok(!t.prompts.at(-1).prompt.includes("Erzählstil"), "without a wish the narrator follows the world's tone alone");
  assert.equal(setStyle(t.world, "altertümlich, mit langen Sätzen"), "altertümlich, mit langen Sätzen");
  assert.equal(playerView(t.world).style, "altertümlich, mit langen Sätzen");
  t.script.push(`@ruling {"kind":"plain"}\n@text\nNichts.\n@effects\n{"op":"time","segments":0}`);
  await t.play.act(t.world, "Ich sehe mich um.", t.emit);
  assert.match(t.prompts.at(-1).prompt, /Erzählstil, von der Spielerin gewählt[\s\S]*altertümlich, mit langen Sätzen/);
  assert.ok(!t.prompts.at(-1).system.includes("altertümlich"), "the style travels with the step, so the kept world text stays as it is");
});

test("abilities are learned, cost what they say, run out, come back and can be lost", async () => {
  const t = await setup();
  await t.begin();
  const step = async (effects) => { t.script.push(`@ruling {"kind":"plain"}\n@text\nGut.\n@effects\n${effects.map((e) => JSON.stringify(e)).join("\n")}`); await t.play.act(t.world, "Weiter.", t.emit); };
  const mine = () => playerView(t.world).entries.find((e) => e.figure);

  await step([
    { op: "ability", name: "Langer Atem", mode: "active", when: "unter Wasser", text: "Du tauchst, ohne zu würfeln.", cost: { trait: "atem", amount: 3 }, uses: { max: 1, per: "je Rast" } },
    { op: "ability", name: "Seebeine", mode: "passive", text: "Auf Planken rutschst du nie aus." },
    { op: "ability", entry: "anna-vogt", name: "Pfeifen im Wind", text: "Sie ruft die Fähre.", mode: "active" },
  ]);
  assert.deepEqual(mine().abilities.map((a) => [a.id, a.mode, a.cost?.name ?? null, a.uses?.left ?? null]), [["langer-atem", "active", "Atem", 1], ["seebeine", "passive", null, null]]);
  assert.equal((playerView(t.world).entries.find((e) => e.id === "anna-vogt")?.abilities || []).length, 0, "what another can do stays hidden until the figure learns of it");
  assert.match(t.prompts.at(-1).system + t.prompts.at(-1).prompt, /Können dieser Welt/);

  await step([{ op: "use", ability: "langer-atem" }]);
  assert.equal(mine().values.find((v) => v.trait === "atem").value, 1, "the program takes the cost");
  assert.equal(mine().abilities[0].uses.left, 0);
  assert.ok(playerView(t.world).game.items.some((i) => i.t === "note" && /Eingesetzt: Langer Atem/.test(i.text)));

  await step([{ op: "use", ability: "langer-atem" }, { op: "use", ability: "seebeine" }]);
  assert.match(t.world.game.refused.join(" | "), /Langer Atem ist verbraucht[\s\S]*Seebeine wirkt von selbst/);
  assert.equal(mine().values.find((v) => v.trait === "atem").value, 1, "a use that cannot be costs nothing");

  await step([{ op: "ability", ability: "langer-atem", uses: { left: 1 } }, { op: "use", ability: "langer-atem" }]);
  assert.match(t.world.game.refused.join(" | "), /kostet 3 Atem/, "enough uses, but not enough breath");
  assert.equal(mine().abilities[0].uses.left, 1);
  assert.equal(mine().abilities[0].text, "Du tauchst, ohne zu würfeln.", "changing one thing leaves the rest");
  assert.ok(playerView(t.world).game.items.some((i) => i.t === "note" && i.text === "Langer Atem: 1 von 1"), "uses that come back are said as that");

  await step([{ op: "ability-end", ability: "seebeine", why: "zu lange an Land" }, { op: "ability", entry: "anna-vogt", ability: "pfeifen-im-wind", known: true }]);
  assert.deepEqual(mine().abilities.map((a) => a.id), ["langer-atem"]);
  assert.deepEqual(playerView(t.world).entries.find((e) => e.id === "anna-vogt").abilities.map((a) => a.name), ["Pfeifen im Wind"]);

  // Someone else uses what only they can: the ability is found at its owner, even where the narrator does not name them.
  const before = t.world.game.refused.length;
  await step([{ op: "use", ability: "pfeifen-im-wind" }]);
  assert.equal(t.world.game.refused.length, before, "nothing is refused");
  assert.ok(playerView(t.world).game.items.some((i) => i.t === "note" && /Eingesetzt: Pfeifen im Wind/.test(i.text)));
  assert.match(t.prompts.at(-1).prompt, /Können langer-atem: Langer Atem \(aktiv, unter Wasser\)\. Du tauchst[\s\S]*Kostet 3 Atem\. Einsätze: 1 von 1, je Rast\./);
});

test("what the world has written about an ability holds when someone learns it", async () => {
  const t = await setup();
  const { addAbility } = await import("../server/world.mjs");
  addAbility(t.world, { name: "Flutlesen", mode: "passive", text: "Du weisst eine Stunde vorher, wann das Wasser kommt.", who: "wer am Kai aufgewachsen ist", known: false }, "rules");
  await t.begin();
  assert.deepEqual(playerView(t.world).abilities, [], "an ability nobody has told the figure of is sealed");
  t.script.push(`@ruling {"kind":"plain"}\n@text\nGut.\n@effects\n${JSON.stringify({ op: "ability", ability: "flutlesen", text: "Du beherrschst das Meer.", mode: "active" })}`);
  await t.play.act(t.world, "Weiter.", t.emit);
  const got = playerView(t.world).entries.find((e) => e.figure).abilities[0];
  assert.deepEqual([got.name, got.mode, got.text], ["Flutlesen", "passive", "Du weisst eine Stunde vorher, wann das Wasser kommt."]);
  assert.equal(playerView(t.world).abilities.length, 1, "learning it reveals that it exists");
});

test("what the narrator reaches for and the frame lacks is written into a book", async () => {
  const t = await setup();
  await t.begin();
  t.script.push(`@ruling {"kind":"plain"}\n@text\nGut.\n@effects\n${JSON.stringify({ op: "follow", entry: "anna-vogt", terms: "gegen Kost" })}\n${JSON.stringify({ op: "value", trait: "gibt-es-nicht", by: 1 })}\n${JSON.stringify({ op: "time", segments: 0 })}`);
  await t.play.act(t.world, "Weiter.", t.emit);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(t.lacked.map((l) => [l.kind, l.name]), [["op", "follow"], ["refused", "value"]]);
  assert.match(t.lacked[0].text, /gegen Kost/, "with what it tried, so the frame can be extended");
  assert.equal(t.lacked[0].world, t.world.id);
});

test("a condition given again replaces the one that is there", async () => {
  const t = await setup();
  await t.begin();
  const give = async (effect) => { t.script.push(`@ruling {"kind":"plain"}\n@text\nGut.\n@effects\n${JSON.stringify({ op: "state", name: "Gesammelt", text: "Ruhig.", effect, tone: "help" })}`); await t.play.act(t.world, "Weiter.", t.emit); };
  await give("Vorteil beim nächsten Wagnis");
  await give("Vorteil bei den nächsten zwei Wagnissen");
  const states = playerView(t.world).entries.find((e) => e.figure).states;
  assert.deepEqual(states.map((s) => [s.id, s.effect]), [["gesammelt", "Vorteil bei den nächsten zwei Wagnissen"]]);
});

const step = (parts) => [`@ruling ${JSON.stringify(parts.ruling || { kind: "plain" })}`, "@text", parts.text, "@effects", ...(parts.effects || []).map((e) => JSON.stringify(e)), ...(parts.ask ? [`@ask ${JSON.stringify(parts.ask)}`] : []), ...(parts.options ? [`@options ${JSON.stringify(parts.options)}`] : [])].join("\n");

test("an ending that nothing announced goes back once and is not shown; after a sign it stands", async () => {
  const t = await setup();
  await t.begin();
  const death = { op: "end", kind: "death", text: "Mara kommt nicht wieder herauf." };
  t.script.push(step({ ruling: { kind: "plain", end: "death" }, text: "Der Steg bricht, und das Wasser ist sofort über dir.", effects: [death] }));
  t.script.push(step({ text: "Der Steg bricht. Du hängst am Pfahl, die Hand aufgerissen, und unter dir zieht es.", effects: [{ op: "state", name: "Aufgerissene Hand", text: "Sie blutet.", tone: "harm", grade: 2 }, { op: "sign", text: "Der Steg ist morsch und das Wasser darunter zieht.", about: "hafen", threat: "death" }, { op: "time", segments: 1 }] }));
  await t.play.act(t.world, "Ich gehe auf den Steg hinaus.", t.emit);
  assert.equal(t.world.game.over, null, "the figure lives");
  assert.ok(t.events.some((e) => e.t === "redo"));
  assert.doesNotMatch(t.events.filter((e) => e.t === "delta").map((e) => e.text).join(""), /Steg bricht, und/, "the ending that was sent back never reached the page");
  assert.ok(!t.world.game.story.some((i) => /Wasser ist sofort/.test(i.text || "")));
  assert.match(t.prompts.at(-1).prompt, /zurückgehalten[\s\S]*Schaden, Verlust oder Notlage/);
  assert.equal(t.world.game.signs.length, 1);
  assert.ok(!viewText(t.world).includes("morsch und das Wasser"), "a sign is not shown as one while the game runs");
  assert.ok(!t.world.game.story.some((i) => i.t === "note" && /morsch/.test(i.text)));

  // The same turn's sign does not cover an ending; one from an earlier turn does, once it is named.
  t.script.push(step({ ruling: { kind: "plain", end: "death" }, text: "Du gehst trotzdem weiter hinaus. Der Rest des Stegs gibt nach.", effects: [{ ...death, cause: "Der Steg trug nicht mehr.", signs: ["s1", "s9"], missed: ["Du wusstest, dass [[anna-vogt|die Hafenmeisterin]] den Steg kennt, und hast sie nicht gefragt.", "[[brief|Der Brief]] hätte es gesagt."] }] }));
  await t.play.act(t.world, "Ich gehe weiter hinaus.", t.emit);
  assert.match(t.prompts.at(-1).prompt, /Vorzeichen bisher[\s\S]*s1 \(Zug 1, zu hafen, Leben\): Der Steg ist morsch/);
  const over = playerView(t.world).game.over;
  assert.equal(over.kind, "death");
  assert.equal(over.review.cause, "Der Steg trug nicht mehr.");
  assert.deepEqual(over.review.signs, [{ text: "Der Steg ist morsch und das Wasser darunter zieht.", when: "Tag 1" }]);
  assert.equal(over.review.unsigned, false);
  assert.match(over.review.missed[0], /\[\[anna-vogt\|die Hafenmeisterin\]\]/);
  assert.equal(over.review.missed[1], "Der Brief hätte es gesagt.", "what the figure never met is not linked");
  assert.ok(!t.lacked.some((l) => l.kind === "end"));
});

test("a death the narrator stays with stands, and the look back says nothing announced it", async () => {
  const t = await setup();
  await t.begin();
  const reply = step({ text: "Der Blitz schlägt in den Mast.", effects: [{ op: "end", kind: "death", text: "Es ist sofort vorbei.", cause: "Ein Blitz." }] });
  t.script.push(reply, reply);
  await t.play.act(t.world, "Ich warte am Kai.", t.emit);
  const over = playerView(t.world).game.over;
  assert.equal(over.kind, "death");
  assert.equal(over.review.unsigned, true);
  assert.deepEqual(over.review.signs, []);
  assert.ok(t.events.some((e) => e.t === "redo"));
  assert.deepEqual(t.lacked.filter((l) => l.kind === "end").map((l) => l.name), ["ohne-vorzeichen"]);
  // An ending the figure chooses needs no warning.
  const u = await setup();
  await u.begin();
  u.script.push(step({ text: "Du nimmst den Seesack.", effects: [{ op: "end", kind: "leave", text: "Du gehst." }] }));
  await u.play.act(u.world, "Ich reise ab.", u.emit);
  assert.equal(playerView(u.world).game.over.review.unsigned, false);
  assert.ok(!u.events.some((e) => e.t === "redo"));
});

test("a mortal risk is said at the table, and who takes it has been warned", async () => {
  const jump = { kind: "roll", rule: "wagnis", label: "Der Sprung", stakes: "Du bist drüben.", price: "Du fällst.", final: "death", optional: true, rolls: [{ label: "Du", dice: "2d6" }], target: 9 };
  const t = await setup({ dice: [0, 0] });
  await t.begin();
  t.script.push(step({ ruling: { kind: "rule", rule: "wagnis" }, text: "Der Spalt ist breit.", effects: [{ op: "time", segments: 0 }], ask: jump }));
  await t.play.act(t.world, "Ich springe über den Spalt.", t.emit);
  const ask = playerView(t.world).game.ask;
  assert.equal(ask.final, "death");
  t.script.push(step({ ruling: { kind: "rule", rule: "wagnis", end: "death" }, text: "Du erreichst die Kante nicht.", effects: [{ op: "end", kind: "death", text: "Der Spalt behält dich.", cause: "Der Sprung war zu weit." }] }));
  await t.play.answer(t.world, { id: ask.id, go: true }, t.emit);
  const over = playerView(t.world).game.over;
  assert.equal(over.kind, "death");
  assert.equal(over.review.unsigned, false);
  assert.deepEqual(over.review.risks, [{ label: "Der Sprung", price: "Du fällst.", when: "Tag 1" }]);
  assert.ok(!t.events.some((e) => e.t === "redo"));
  assert.match(t.events.filter((e) => e.t === "delta").map((e) => e.text).join(""), /Kante/, "a covered ending is told as it comes");

  // Stepping back takes no risk.
  const u = await setup();
  await u.begin();
  u.script.push(step({ ruling: { kind: "rule", rule: "wagnis" }, text: "Der Spalt ist breit.", effects: [{ op: "time", segments: 0 }], ask: jump }));
  await u.play.act(u.world, "Ich springe über den Spalt.", u.emit);
  u.script.push(step({ text: "Du trittst zurück.", effects: [{ op: "time", segments: 0 }] }));
  await u.play.answer(u.world, { id: playerView(u.world).game.ask.id, back: true }, u.emit);
  assert.deepEqual(u.world.game.risks, []);
});

test("a whole round is rolled in one question, and a choice can roll at once", async () => {
  const rolls = [
    { id: "hieb", label: "Dein Hieb", dice: "1d20", add: [{ label: "Mut", trait: "mut" }], target: 13 },
    { label: "Dein Schaden", dice: "1d8", when: "hieb" },
    { id: "gegen", label: "Sein Hieb", by: "world", dice: "1d20", add: [{ label: "Übung", value: 4 }], target: 14 },
    { label: "Sein Schaden", by: "world", dice: "1d6", when: "gegen" },
    { label: "Sein Stolpern", by: "world", dice: "1d4", when: "!gegen" },
    { label: "Ohne Ziel", dice: "1d4", when: "gibtsnicht" },
  ];
  const round = { kind: "choose", rule: "wagnis", label: "Handgemenge", prompt: "Was tust du?", options: [{ id: "hieb", label: "Zuschlagen", note: "Es geht an dich.", final: "death", rolls }, { id: "weichen", label: "Zurückweichen" }] };
  // Hieb 12 + 3 = 15 (reached), damage 5, his blow 3 + 4 = 7 (missed), no damage, stumble 2, the last 1.
  const t = await setup({ dice: [11, 4, 2, 1, 0] });
  await t.begin();
  t.script.push(step({ ruling: { kind: "rule", rule: "wagnis" }, text: "Er hebt die Fäuste.", effects: [{ op: "time", segments: 0 }], ask: round }));
  await t.play.act(t.world, "Ich greife ihn an.", t.emit);
  const ask = playerView(t.world).game.ask;
  assert.equal(ask.options[0].final, "death");
  assert.deepEqual(ask.options[0].rolls.map((r) => [r.id, r.by, r.target ?? null, r.when ? `${r.when.met ? "" : "!"}${r.when.on}` : null]), [["hieb", "figure", 13, null], ["w2", "figure", null, "hieb"], ["gegen", "world", 14, null], ["w4", "world", null, "gegen"], ["w5", "world", null, "!gegen"], ["w6", "figure", null, null]]);
  assert.equal(ask.options[1].rolls, undefined);

  // One answer of the narrator tells the round and puts the next one.
  t.script.push(step({ ruling: { kind: "rule", rule: "wagnis" }, text: "Dein Hieb sitzt. Seiner geht vorbei.", effects: [{ op: "time", segments: 0 }], ask: round }));
  const before = t.prompts.length;
  await t.play.answer(t.world, { id: ask.id, option: "hieb" }, t.emit);
  assert.equal(t.prompts.length - before, 1, "one request for the whole round");
  const item = t.world.game.story.findLast((i) => i.t === "table");
  assert.equal(item.choice, "Zuschlagen");
  assert.equal(item.show, "dice");
  assert.deepEqual(item.rolls.map((r) => (r.skipped ? "–" : r.total)), [15, 5, 7, "–", 2, 1]);
  assert.deepEqual(item.rolls.map((r) => r.outcome || null), ["erreicht", null, "nicht erreicht", null, null, null]);
  assert.equal(item.outcome, "", "rolls with goals of their own have no outcome of the whole");
  assert.match(t.prompts.at(-1).prompt, /Handgemenge: gewählt: Zuschlagen; Dein Hieb: 1d20 \[12\] \+ Mut 3 = 15 gegen 13 → erreicht; Dein Schaden: 1d8 \[5\] = 5; Sein Hieb \(Gegenseite\): 1d20 \[3\] \+ Übung 4 = 7 gegen 14 → nicht erreicht; Sein Schaden \(Gegenseite\): entfällt; Sein Stolpern \(Gegenseite\): 1d4 \[2\] = 2/);
  assert.match(t.prompts.at(-1).prompt, /verweist auf keinen früheren Wurf mit Ziel/);
  assert.equal(t.world.game.risks.length, 1, "choosing the mortal way is a risk taken");
  assert.equal(playerView(t.world).game.ask.kind, "choose", "the next round is already on the table");

  // The other way rolls nothing and risks nothing.
  t.script.push(step({ text: "Du gibst Raum.", effects: [{ op: "time", segments: 1 }] }));
  await t.play.answer(t.world, { id: playerView(t.world).game.ask.id, option: "weichen" }, t.emit);
  const last = t.world.game.story.findLast((i) => i.t === "table");
  assert.deepEqual(last.rolls, []);
  assert.equal(last.show, "choice");
  assert.equal(t.world.game.risks.length, 1);
});

test("a journey chosen on the map: the program names the way and its time, the narrator tells it in one turn", async () => {
  const { world, script, prompts, play, emit, begin } = setup();
  await begin();
  const way = world.ties.length;
  // A stranger does not know of the tower yet: no journey leads to a place the figure has not heard of.
  await assert.rejects(() => play.act(world, "", emit, { travel: "turm" }), /kennt deine Figur nicht/);
  world.entries.find((e) => e.id === "turm").known = true;
  assert.equal(applyOps(world, [{ op: "tie", a: "hafen", b: "turm", sort: "way", lasts: "2 Stunden", text: "über den Damm" }]).refused.length, 0);
  assert.equal(world.ties.length, way + 1);
  const before = nowMinutes(world);
  script.push(`@ruling {"kind":"plain"}
@text
Der Damm ist nass, und der Wind kommt von der Seite. Am Ende steht der [[turm|Turm]].
@effects
{"op":"time","minutes":120,"now":"Mittag"}
{"op":"move","to":"turm"}
@options ["An die Tür klopfen"]`);
  await play.act(world, "", emit, { travel: "turm" });
  const task = prompts.at(-1).prompt;
  assert.match(task, /Ich reise nach Turm\./, "without words of the player, the program says what the figure does");
  assert.match(task, /Das ist eine Reise, von der Karte aus gewählt: von hafen nach turm\./);
  assert.match(task, /hafen – turm \(2 Stunden\): über den Damm/);
  assert.match(task, /"op":"time","minutes":120/);
  assert.equal(world.game.place, "turm");
  assert.equal(nowMinutes(world) - before, 120);
  // Back again: the same way, known now. A place the figure does not know of is no destination.
  await assert.rejects(() => play.act(world, "", emit, { travel: "brief" }), /kennt deine Figur nicht/);
  await assert.rejects(() => play.act(world, "", emit, { travel: "turm" }), /schon dort/);
});
