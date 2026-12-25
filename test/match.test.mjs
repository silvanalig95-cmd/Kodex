// A match: a procedure the program plays out by itself, round by round, without asking the
// narrator in between. Checked here: that nothing unplayable is started, that the rounds
// stand, that what is hidden stays hidden, that the books are kept, and that the narrator
// is asked exactly when a match begins, halts and ends. Also: leaving a question at the table.

import assert from "node:assert/strict";
import { test } from "node:test";
import { startGame } from "../server/game.mjs";
import { dealRound, dropBadMatches, MAX_ROUNDS, playRound, takeMatch } from "../server/match.mjs";
import { createTable } from "../server/table.mjs";
import { createPlay } from "../server/turn.mjs";
import { addEntry, addRole, newWorld, normalizePremise, normalizeRules, normalizeTruth, playerView, settleLinks } from "../server/world.mjs";

function makeWorld() {
  const world = newWorld({ text: "Probe" });
  world.premise = normalizePremise({
    title: "Probewelt", tagline: "Eine Welt zum Prüfen.", pitch: "Ein Hafen.", tone: "Knapp.", naming: "Schlicht.",
    scale: { space: "ein Hafen", time: "drei Tage" }, time: { unit: "Tag", unitPlural: "Tage", horizon: 3, start: "am Morgen" },
    pressure: { name: "Die Flut", text: "Sie kommt." },
    kinds: [{ id: "orte", name: "Ort", plural: "Orte", form: "place" }, { id: "leute", name: "Person", plural: "Leute", form: "person" }],
  });
  const { truth, threads } = normalizeTruth({ backstory: "Der Turm ist hohl.", secrets: [1, 2, 3].map((n) => ({ text: `Geheimnis ${n}`, clues: ["eine Spur"] })), threads: [{ id: "flut", title: "Die Flut", question: "Wer hält sie auf?", stakes: "Der Hafen.", known: true, ends: ["Sie kommt."] }] });
  world.truth = truth;
  world.threads = threads;
  addEntry(world, { id: "hafen", kind: "orte", name: "Hafen", summary: "Ein kleiner Hafen.", known: true, facts: [] }, "ground");
  addRole(world, { id: "gast", name: "Ein Gast", text: "Du kommst im [[hafen|Hafen]] an.", place: "hafen" });
  normalizeRules(world, {
    traits: [
      { id: "kraft", name: "Kraft", form: "stufe", min: 0, max: 5, start: 2, who: "alle", text: "Wie stark jemand ist." },
      { id: "leben", name: "Lebenspunkte", form: "vorrat", min: 0, max: 10, start: 6, who: "alle", text: "Bei 0 ist Schluss." },
      { id: "geld", name: "Geld", form: "vorrat", min: 0, max: 99, start: 5, who: "alle", text: "Münzen." },
    ],
    rules: [
      { id: "wagnis", name: "Wagnis", general: true, known: true, when: "Wenn etwas ungewiss ist.", uses: ["kraft"], how: "W6 + Kraft gegen 5.", outcomes: ["Es gelingt.", "Es misslingt."] },
      { id: "schleuse", name: "Die Schleuse", known: true, when: "An der Schleuse.", uses: ["kraft"], how: "Drei Erfolge vor drei Fehlschlägen.", outcomes: ["Offen.", "Verklemmt."], look: "leiste", match: SCHLEUSE },
      { id: "unfug", name: "Unfug", known: true, when: "Nie.", uses: [], how: "Nichts.", outcomes: ["Nichts."], match: { label: "Unfug", options: [{ label: "A" }] } },
    ],
  });
  settleLinks(world);
  for (const s of Object.values(world.stages)) s.state = "done";
  world.status = "ready";
  return world;
}

const SCHLEUSE = {
  label: "Die Schleuse öffnen",
  tracks: [{ id: "erfolge", name: "Erfolge", max: 3 }, { id: "fehler", name: "Fehlschläge", max: 3 }],
  options: [{ id: "rad", label: "Am Rad drehen", rolls: [{ id: "wurf", label: "Kraft", dice: "1d6", add: [{ trait: "kraft" }], target: "schwere" }] }, { id: "lassen", label: "Es lassen", end: "gelassen" }],
  set: { schwere: 5 },
  after: [{ if: "wurf", track: "erfolge", by: 1, say: "Ein Riegel gibt nach." }, { if: "!wurf", track: "fehler", by: 1, say: "Das Rad schlägt zurück." }],
  ends: [{ if: "erfolge>=3", outcome: "offen" }, { if: "fehler>=3", outcome: "verklemmt" }],
  outcomes: [{ id: "offen", label: "Die Schleuse ist offen" }, { id: "verklemmt", label: "Die Schleuse hat sich verklemmt" }, { id: "gelassen", label: "Du lässt die Schleuse" }],
};

const OPENING = `@ruling {"kind":"plain"}\n@text\nDu steigst am [[hafen|Kai]] aus dem Boot.\n@effects\n{"op":"move","to":"hafen"}\n{"op":"time","minutes":0}\n@options ["Weiter"]`;
const tells = (text, ask) => `@ruling {"kind":"plain"}\n@text\n${text}\n@effects\n{"op":"time","minutes":1}${ask ? `\n@ask ${JSON.stringify(ask)}` : ""}`;

/** A table whose dice are known (each number is the face minus one), and a narrator that answers from a list. */
async function setup({ dice = [] } = {}) {
  const world = makeWorld();
  const script = [];
  const prompts = [];
  const claude = {
    version: () => "fake",
    async ask({ system, prompt }, onText = () => {}) {
      prompts.push({ system, prompt });
      const text = script.shift();
      if (text == null) throw new Error("the narrator was asked more often than the test expected: " + prompt.slice(-300));
      onText(text);
      return { text, totalMs: 1, listPriceUsd: 0 };
    },
  };
  const lacked = [];
  const play = createPlay({ claude, save: async () => {}, table: createTable((n) => (dice.length ? dice.shift() : 0) % n), note: async (item) => { lacked.push(item); } });
  const events = [];
  const emit = (e) => events.push(e);
  script.push(OPENING);
  await play.begin(world, { role: "gast", name: "Mara" }, emit);
  const say = (text, ask) => script.push(tells(text, ask));
  const act = (text) => play.act(world, text, emit);
  const pick = (option, more = {}) => play.answer(world, { id: world.game.ask.id, option, ...more }, emit);
  const view = () => playerView(world).game.ask;
  const valueOf = (trait) => playerView(world).entries.find((e) => e.figure).values.find((v) => v.trait === trait).value;
  return { world, script, prompts, play, events, emit, say, act, pick, view, valueOf, lacked };
}

const fixed = (faces) => createTable((n) => (faces.length ? faces.shift() : 0) % n);
function bare() {
  const world = makeWorld();
  startGame(world, { role: "gast", name: "Mara" });
  return world;
}

test("a match that cannot be played is not started, and says why", () => {
  const world = bare();
  const broken = takeMatch(world, { label: "Kaputt", tracks: [{ name: "X" }], options: [{ label: "A", rolls: [{ dice: "1d6", target: "gibtsnicht" }], then: [{ if: "nix>3", track: "y", by: 1 }, { trait: "unfug", by: 1 }] }] });
  assert.equal(broken.match, null);
  const why = broken.problems.join(" ");
  assert.match(why, /gibtsnicht/);
  assert.match(why, /„nix“/);
  assert.match(why, /keinen Zähler „y“/);
  assert.match(why, /keinen Zahlenwert „unfug“/);
  assert.match(why, /kein Ende/);
  assert.equal(takeMatch(world, { label: "Leer", options: [] }).match, null);
  assert.ok(takeMatch(world, SCHLEUSE).match, "the same form, written properly, is taken");
});

test("a world keeps the matches of its rules only if they can be played", () => {
  const world = makeWorld();
  const dropped = dropBadMatches(world);
  assert.deepEqual(dropped.map((d) => d.name), ["unfug"]);
  assert.equal(world.rules.find((r) => r.id === "unfug").match, undefined);
  assert.ok(world.rules.find((r) => r.id === "schleuse").match);
  assert.deepEqual(dropBadMatches(world), [], "what was checked once is not checked again");
});

test("the program plays the rounds itself and asks the narrator only at the end", async () => {
  const t = await setup({ dice: [3, 0, 5, 4] }); // W6: 4, 1, 6, 5 → with Kraft 2: 6, 3, 8, 7 against 5
  t.say("Das Rad ist schwer.", { kind: "match", rule: "schleuse", stakes: "Der Weg hinaus.", set: { schwere: 5 } });
  await t.act("Ich gehe zur Schleuse.");
  const asked = t.prompts.length;
  let ask = t.view();
  assert.equal(ask.kind, "match");
  assert.equal(ask.label, "Die Schleuse öffnen");
  assert.equal(ask.round, 1);
  assert.equal(ask.look, "leiste", "a match shows in the look of its rule");
  assert.deepEqual(ask.tracks.map((x) => [x.name, x.value, x.max]), [["Erfolge", 0, 3], ["Fehlschläge", 0, 3]]);
  assert.deepEqual(ask.options.map((o) => o.label), ["Am Rad drehen", "Es lassen"]);
  assert.equal(ask.options[0].rolls[0].target, 5, "a goal given by name is shown as its number");
  assert.deepEqual(ask.options[0].rolls[0].add.map((a) => [a.label, a.value]), [["Kraft", 2]]);

  await t.pick("rad");
  await t.pick("rad");
  await t.pick("rad");
  assert.equal(t.prompts.length, asked, "three rounds, and the narrator was not asked once");
  ask = t.view();
  assert.equal(ask.round, 4);
  assert.deepEqual(ask.tracks.map((x) => x.value), [2, 1]);
  const rounds = t.world.game.story.filter((i) => i.t === "table" && i.show === "match");
  assert.deepEqual(rounds.map((r) => [r.round, r.rolls[0].total, r.rolls[0].outcome, r.lines[0]]), [[1, 6, "erreicht", "Ein Riegel gibt nach."], [2, 3, "nicht erreicht", "Das Rad schlägt zurück."], [3, 8, "erreicht", "Ein Riegel gibt nach."]]);
  assert.deepEqual(rounds[1].changes.map((c) => [c.name, c.from, c.to]), [["Fehlschläge", 0, 1]]);

  t.say("Die Schleuse schwingt auf.");
  await t.pick("rad");
  assert.equal(t.prompts.length, asked + 1, "at the end the narrator is asked once");
  assert.equal(t.world.game.ask, null);
  assert.match(t.prompts.at(-1).prompt, /Die Partie «Die Schleuse öffnen» ist nach Runde 4 zu Ende\. Ausgang: Die Schleuse ist offen\./);
  assert.match(t.prompts.at(-1).prompt, /Erfolge 3\/3; Fehlschläge 1\/3/);
  assert.match(t.prompts.at(-1).prompt, /Runde 2: gewählt: Am Rad drehen; Kraft: 1d6 \[1\] \+ Kraft 2 = 3 gegen 5 → nicht erreicht/, "the narrator reads every round");
  const last = t.world.game.story.filter((i) => i.show === "match").at(-1);
  assert.equal(last.outcome, "Die Schleuse ist offen");
  assert.equal(last.ended, true);
  await assert.rejects(() => t.play.answer(t.world, { id: ask.id, option: "rad" }, t.emit), { code: "no-ask" }, "nobody plays a round twice");
});

test("a round stands: what it costs and what it does to the figure is booked at once", async () => {
  const t = await setup({ dice: [0, 2, 5, 3] }); // W6 1 (miss), reply W6 3; W6 6 (hit), reply W6 4
  t.say("Er hebt die Fäuste.", {
    kind: "match", label: "Faustkampf", must: true,
    tracks: [{ id: "er", name: "Seine Kraft", start: 3, by: "world" }],
    options: [{ id: "schlag", label: "Zuschlagen", pay: [{ trait: "geld", amount: 1 }], rolls: [{ id: "hieb", label: "Dein Schlag", dice: "1d6", add: [{ trait: "kraft" }], target: 6 }], then: [{ if: "hieb", track: "er", by: -2 }] }],
    reply: [{ id: "wunde", label: "Sein Schlag", by: "world", dice: "1d6" }],
    after: [{ if: "!hieb", trait: "leben", by: "-wunde", say: "Er trifft dich." }],
    ends: [{ if: "er<=0", outcome: "sieg" }],
  });
  await t.act("Ich stelle mich ihm.");
  assert.equal(t.view().free, false);
  await assert.rejects(() => t.act("Ich gehe weg."), { code: "asked" }, "a match that must be played cannot be left");
  await assert.rejects(() => t.pick("gibtsnicht"), { code: "bad-answer" });

  await t.pick("schlag");
  assert.equal(t.valueOf("leben"), 3, "6 − 3");
  assert.equal(t.valueOf("geld"), 4, "the price of the option is paid");
  const round = t.world.game.story.filter((i) => i.show === "match").at(-1);
  assert.deepEqual(round.changes.map((c) => [c.name, c.from, c.to]), [["Geld", 5, 4], ["Lebenspunkte", 6, 3]]);
  assert.deepEqual(round.rolls.map((r) => [r.label, r.by, r.total]), [["Dein Schlag", "figure", 3], ["Sein Schlag", "world", 3]]);
  assert.ok(playerView(t.world).entries.find((e) => e.figure).history.some((h) => /Lebenspunkte 6 → 3 \(Faustkampf\)/.test(h.text)), "the figure's history names the match");

  await t.pick("schlag");
  assert.equal(t.view().tracks[0].value, 1);
  assert.equal(t.valueOf("leben"), 3, "a hit: the other side's blow does nothing");
});

test("a supply that runs out ends the match and hands it to the narrator; the program ends no story", async () => {
  const t = await setup({ dice: [5] });
  t.say("Es wird ernst.", {
    kind: "match", label: "Im Gas",
    options: [{ id: "weiter", label: "Weiter", rolls: [{ id: "gas", label: "Das Gas", by: "world", dice: "1d6" }], then: [{ trait: "leben", by: "-gas" }] }, { id: "raus", label: "Hinaus", end: "draussen" }],
  });
  await t.act("Ich gehe hinein.");
  t.say("Du brichst zusammen.");
  await t.pick("weiter");
  assert.equal(t.valueOf("leben"), 0);
  assert.equal(t.world.game.ask, null);
  assert.equal(t.world.game.over, null, "whether this is the end is the narrator's to tell");
  assert.match(t.prompts.at(-1).prompt, /Lebenspunkte ist auf 0/);
});

test("what is hidden stays hidden until the match is over", async () => {
  const t = await setup();
  t.say("«Wer bietet?»", {
    kind: "match", label: "Versteigerung", set: { grenze: { value: 9, hidden: true, label: "Grenze der Gegenseite" } },
    tracks: [{ id: "gebot", name: "Höchstes Gebot", start: 4 }, { id: "geduld", name: "Geduld", start: 7, hidden: true }],
    deal: [{ id: "blick", label: "Ihr Blatt", by: "world", draw: ["GEHEIMKARTE", "GEHEIMKARTE"], hidden: true }],
    options: [{ id: "bieten", label: "Überbieten", then: [{ track: "gebot", by: 1 }, { if: "gebot>=grenze", end: "zuschlag" }, { track: "gebot", by: 1 }] }, { id: "aus", label: "Aussteigen", end: "ausgestiegen" }],
  });
  await t.act("Ich biete mit.");
  const seen = () => JSON.stringify([playerView(t.world), t.events]);
  assert.doesNotMatch(seen(), /GEHEIMKARTE|Geduld|grenze|"value":9/i);
  assert.deepEqual(t.view().dealt.map((d) => [d.label, d.hidden, d.count]), [["Ihr Blatt", true, 1]]);
  await t.pick("bieten");
  await t.pick("bieten");
  assert.doesNotMatch(JSON.stringify(t.view()), /Geduld|grenze/i);
  assert.match(JSON.stringify(t.world.game.story.at(-1)), /GEHEIMKARTE/, "once the choice is made, what was dealt face down lies open");
  t.say("Der Hammer fällt.");
  await t.pick("bieten");
  const last = t.world.game.story.filter((i) => i.show === "match").at(-1);
  assert.equal(last.outcome, "Zuschlag", "an outcome nobody described is named after its id");
  assert.deepEqual(last.revealed, [{ label: "Grenze der Gegenseite", value: 9 }, { label: "Geduld", value: 7 }]);
  assert.match(t.prompts.at(-1).prompt, /Verdeckt war: Grenze der Gegenseite 9/);
});

test("the program keeps the deck: no card twice in a round, and a deck that is not shuffled again runs out", () => {
  const world = bare();
  const cards = { label: "Karten", deck: { cards: [{ name: "Ass", value: 11 }, { name: "König", value: 4 }, { name: "Dame", value: 3 }, { name: "Bube", value: 2 }] }, deal: [{ id: "ich", label: "Dein Blatt", cards: 2 }, { id: "er", label: "Sein Blatt", by: "world", cards: 2, hidden: true }],
    options: [{ id: "mit", label: "Mitgehen", then: [{ if: "ich>er", say: "Dein Blatt ist besser." }] }, { id: "aus", label: "Aufstehen", end: "aus" }] };
  const { match } = takeMatch(world, cards);
  match.id = "q1";
  const table = fixed([]);
  assert.ok(dealRound(world, table, match));
  const { item } = playRound(world, table, match, { option: "mit" });
  const drawn = item.rolls.flatMap((r) => r.drawn);
  assert.equal(new Set(drawn).size, 4, "four cards, four different ones");
  assert.equal(item.rolls[0].total + item.rolls[1].total, 20);
  assert.ok(dealRound(world, table, match), "the deck is shuffled again for the next round");

  const once = takeMatch(world, { ...cards, deck: { ...cards.deck, reshuffle: "never" } }).match;
  once.id = "q2";
  assert.ok(dealRound(world, table, once));
  assert.equal(playRound(world, table, once, { option: "mit" }).end, null);
  assert.equal(dealRound(world, table, once), false, "with no cards left there is no further round");
  assert.equal(once.stuck, "Der Stapel ist aufgebraucht");

  const skat = takeMatch(world, { ...cards, deck: { standard: 32 } }).match;
  skat.id = "q3";
  dealRound(world, table, skat);
  assert.match(skat.view.dealt[0].drawn.join(" "), /^(Kreuz|Pik|Herz|Karo) /);
});

test("a number named with an option counts in the round", async () => {
  const t = await setup();
  t.say("«Dein Einsatz?»", {
    kind: "match", label: "Wette",
    options: [{ id: "setzen", label: "Setzen", ask: { label: "Wie viel?", min: 1, max: 4 }, pay: [{ trait: "geld", amount: "zahl" }], then: [{ trait: "geld", by: "zahl" }, { trait: "geld", by: "zahl" }, { end: "gewonnen" }] }, { id: "nein", label: "Nichts setzen", end: "nichts" }],
  });
  await t.act("Ich wette.");
  assert.deepEqual(t.view().options[0].number, { label: "Wie viel?", min: 1, max: 4 });
  await assert.rejects(() => t.pick("setzen", { number: 9 }), { code: "bad-answer" });
  await assert.rejects(() => t.pick("setzen"), { code: "bad-answer" });
  t.say("Du streichst ein.");
  await t.pick("setzen", { number: 3 });
  assert.equal(t.valueOf("geld"), 8, "5 − 3 + 3 + 3");
});

test("an option the figure cannot pay for is shown, but cannot be chosen", async () => {
  const t = await setup();
  t.say("«Zehn Münzen.»", { kind: "match", label: "Am Tor", options: [{ id: "zahlen", label: "Zahlen", pay: [{ trait: "geld", amount: 10 }], end: "drin" }, { id: "gehen", label: "Gehen", end: "weg" }, { id: "spaeter", label: "Später", when: "runde>=2", end: "weg" }] });
  await t.act("Ich will hinein.");
  const [pay, ...rest] = t.view().options;
  assert.match(pay.off, /Geld/);
  assert.deepEqual(rest.map((o) => o.id), ["gehen"], "what is not possible yet is not on the table yet");
  await assert.rejects(() => t.pick("zahlen"), { code: "bad-answer" });
  assert.equal(t.valueOf("geld"), 5);
});

test("a match can halt for the narrator and go on where it stood", async () => {
  const t = await setup({ dice: [5, 5] });
  t.say("Es beginnt.", { kind: "match", label: "Ringen", tracks: [{ id: "punkte", name: "Punkte", max: 4 }], options: [{ id: "druck", label: "Druck machen", then: [{ track: "punkte", by: 2 }] }], ends: [{ if: "punkte>=4", outcome: "gewonnen" }, { if: "punkte>=2", outcome: "halbzeit", pause: true }] });
  await t.act("Ich ringe.");
  t.say("Er keucht: «Hör auf.»", { again: true });
  await t.pick("druck");
  assert.match(t.prompts.at(-1).prompt, /Die Partie «Ringen» hält nach Runde 1 an: Halbzeit\./);
  const ask = t.view();
  assert.equal(ask.kind, "match");
  assert.equal(ask.round, 2, "the match goes on with its next round");
  assert.equal(ask.tracks[0].value, 2, "and with its counters as they stood");
  t.say("Er liegt.");
  await t.pick("druck");
  assert.equal(t.world.game.story.filter((i) => i.show === "match").at(-1).outcome, "Gewonnen");

  // Halted and not taken up again: the match is over, and nothing brings it back later.
  const u = await setup();
  u.say("Es beginnt.", { kind: "match", label: "Ringen", options: [{ id: "druck", label: "Druck machen", then: [{ end: "pause", pause: true }] }] });
  await u.act("Ich ringe.");
  u.say("Ihr lasst voneinander ab.");
  await u.pick("druck");
  assert.equal(u.world.game.ask, null);
  u.say("Nichts.", { again: true });
  u.say("Nichts.");
  await u.act("Ich warte.");
  assert.equal(u.world.game.ask, null, "there is nothing left to continue");
});

test("no match goes on for ever", () => {
  const world = bare();
  const { match } = takeMatch(world, { label: "Endlos", options: [{ id: "a", label: "Weiter" }, { id: "b", label: "Schluss", end: "schluss" }] });
  match.id = "q1";
  const table = fixed([]);
  let end = null;
  let rounds = 0;
  while (!end && rounds < 50) { dealRound(world, table, match); end = playRound(world, table, match, { option: "a" }).end; rounds++; }
  assert.equal(rounds, MAX_ROUNDS);
  assert.equal(end.own, true);
});

test("a question the figure is free to leave is left by doing something else", async () => {
  const t = await setup();
  t.say("Zwei Wege.", { kind: "choose", prompt: "Welchen Weg?", options: [{ id: "links", label: "Links" }, { id: "rechts", label: "Rechts" }] });
  await t.act("Ich gehe los.");
  assert.equal(t.view().free, true);

  // Something small in between: the narrator puts the same question again.
  t.say("Links riecht es nach Rauch.", { again: true });
  await t.act("Ich schnuppere erst.");
  assert.match(t.prompts.at(-1).prompt, /Welchen Weg\?[\s\S]*"again":true/);
  assert.equal(t.view().prompt, "Welchen Weg?");
  assert.deepEqual(t.view().options.map((o) => o.id), ["links", "rechts"]);

  // Refused: nothing happened, the question is open as before.
  t.script.push(`@ruling {"kind":"no"}\n@text\nFliegen kannst du nicht.\n@effects`);
  await t.act("Ich fliege davon.");
  assert.equal(t.view().prompt, "Welchen Weg?");

  // Really something else: the question is off the table.
  t.say("Du kehrst um.");
  await t.act("Ich gehe zurück zum Boot.");
  assert.equal(t.world.game.ask, null);

  // A question that must be answered cannot be left.
  t.say("Der Boden bricht.", { kind: "choose", must: true, prompt: "Wohin springst du?", options: [{ id: "a", label: "Zum Kai" }, { id: "b", label: "Ins Wasser" }] });
  await t.act("Ich gehe weiter.");
  assert.equal(t.view().free, false);
  await assert.rejects(() => t.act("Ich bleibe stehen."), { code: "asked" });
});

test("a question that cannot be put is asked for once more, with the reasons", async () => {
  const t = await setup();
  t.say("Es beginnt.", { kind: "match", label: "Kaputt", options: [{ label: "A" }] });
  t.say("", { kind: "match", label: "Heil", options: [{ id: "a", label: "A", end: "aus" }, { id: "b", label: "B", end: "aus" }] });
  await t.act("Ich spiele.");
  assert.match(t.prompts.at(-1).prompt, /kein Ende/, "the narrator reads what was wrong");
  assert.equal(t.view().label, "Heil");
  assert.ok(t.events.some((e) => e.t === "busy"));
  assert.equal(t.world.game.story.filter((i) => i.t === "tell").length, 2, "nothing is told twice");

  // Twice unusable: the scene goes on without the question, and the book of what was missing notes it.
  const u = await setup();
  u.say("Es beginnt.", { kind: "match", label: "Kaputt", options: [{ label: "A" }] });
  u.say("", { kind: "match", label: "Kaputt", options: [{ label: "A" }] });
  await u.act("Ich spiele.");
  assert.equal(u.world.game.ask, null);
  assert.ok(u.lacked.some((l) => l.kind === "ask"));
});

test("counters shown with an ordinary question are read from the books", async () => {
  const t = await setup();
  t.say("Die Kerze brennt.", { kind: "choose", prompt: "Was nun?", look: "kerze", tracks: [{ name: "Kerze", value: 2, max: 6, show: "uhr" }, { trait: "leben" }, { trait: "gibtsnicht" }], options: [{ id: "a", label: "Lesen" }, { id: "b", label: "Gehen" }] });
  await t.act("Ich sehe mich um.");
  const ask = t.view();
  assert.deepEqual(ask.tracks.map((x) => [x.name, x.value, x.max, x.show || null]), [["Kerze", 2, 6, "uhr"], ["Lebenspunkte", 6, 10, null]]);
  assert.equal(ask.look, "kerze");
  t.say("Du liest.");
  await t.pick("a");
  assert.deepEqual(t.world.game.story.find((i) => i.t === "table").tracks.map((x) => x.name), ["Kerze", "Lebenspunkte"]);
});
