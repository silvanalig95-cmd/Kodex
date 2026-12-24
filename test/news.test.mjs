// What is new since a register was last looked at is marked inside the register, never counted
// on the menu. These are the two pure steps behind it: what a turn brought, and what a look clears.

import assert from "node:assert/strict";
import { test } from "node:test";
import { newsBetween, noNews, readBook, seenIn } from "../web/js/book.js";

const world = (over = {}) => ({
  id: "w",
  premise: { title: "Probe", kinds: [{ id: "personen", name: "Personen", form: "person" }, { id: "orte", name: "Orte", form: "place" }, { id: "dinge", name: "Dinge", form: "thing" }] },
  entries: [
    { id: "vera", kind: "personen", name: "Vera", figure: true, facts: [] },
    { id: "hof", kind: "orte", name: "Hof", facts: [{ id: "f1", text: "Ein Hof." }] },
  ],
  threads: [{ id: "t1", title: "Wer war am Hof?", known: false }],
  // The player's view carries only the events the figure knows of.
  events: [],
  game: { figure: "vera", chronicle: [{ unit: 1, text: "Ankunft." }] },
  ...over,
});

test("a turn's news names entries, threads, events and chronicle lines", () => {
  const before = readBook(world());
  const after = readBook(world({
    entries: [
      { id: "vera", kind: "personen", name: "Vera", figure: true, facts: [] },
      { id: "hof", kind: "orte", name: "Hof", facts: [{ id: "f1", text: "Ein Hof." }, { id: "f2", text: "Er gehört Klara." }] },
      { id: "klara", kind: "personen", name: "Klara", facts: [] },
      { id: "seil", kind: "dinge", name: "Seil", facts: [], holder: "vera" },
    ],
    threads: [{ id: "t1", title: "Wer war am Hof?", known: true }],
    events: [{ id: "e1", when: 3, title: "Markt", text: "" }],
    game: { figure: "vera", chronicle: [{ unit: 1, text: "Ankunft." }, { unit: 1, text: "Klara getroffen." }] },
  }));
  const news = newsBetween(before, after);
  assert.deepEqual(news.entries.sort(), ["hof", "klara", "seil"], "an entry that grew counts as much as a new one");
  assert.deepEqual(news.threads, ["t1"]);
  assert.deepEqual(news.events, ["e1"]);
  assert.equal(news.lines, 1);
  assert.equal(news.menus, undefined, "nothing is counted for the menu");

  const same = newsBetween(after, after);
  assert.deepEqual(same, { entries: [], threads: [], events: [], lines: 0 });

  // A look at one register clears what that register shows, and nothing else.
  const open = () => ({ ...noNews(), entries: ["hof", "klara", "seil"], threads: ["t1"], events: ["e1"], lines: 1 });
  assert.deepEqual(seenIn("personen", open(), after).entries, ["hof", "seil"]);
  assert.deepEqual(seenIn("orte", open(), after).entries, ["klara", "seil"]);
  assert.deepEqual(seenIn("gepaeck", open(), after).entries, ["hof", "klara"]);
  assert.deepEqual(seenIn("kodex", open(), after).entries, []);
  assert.deepEqual(seenIn("kodex", open(), after).threads, ["t1"], "the Kodex does not clear the tasks");
  assert.deepEqual(seenIn("aufgaben", open(), after).threads, []);
  const chron = seenIn("chronik", open(), after);
  assert.deepEqual([chron.events, chron.lines, chron.entries.length], [[], 0, 3]);
});
