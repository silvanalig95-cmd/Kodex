// Spans of time: how the narrator's words become minutes, and minutes become words.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, dayTime, guessUnit, HOUR, minutesOf, MONTH, shareWords, spanAtLeast, spanWords, WEEK, YEAR } from "../web/js/zeit.js";

test("a span is read from numbers, from named parts and from words", () => {
  assert.equal(minutesOf(15), 15);
  assert.equal(minutesOf({ minutes: 20 }), 20);
  assert.equal(minutesOf({ days: 2, hours: 6 }), 2 * DAY + 6 * HOUR);
  assert.equal(minutesOf({ weeks: 1, Tage: 1 }), WEEK + DAY);
  assert.equal(minutesOf({ amount: 4, of: "Wochen" }), 4 * WEEK);
  assert.equal(minutesOf({ amount: 1, of: "Tage" }), DAY);
  assert.equal(minutesOf("vier Stunden"), 4 * HOUR);
  for (const nothing of [null, undefined, "", "viel", {}, { hours: "viel" }, { minutes: -5 }, -3, NaN]) assert.equal(minutesOf(nothing), 0, JSON.stringify(nothing));
});

test("a span is said the way one would say it", () => {
  const said = [[0, "keine Zeit"], [1, "1 Minute"], [20, "20 Minuten"], [60, "1 Stunde"], [90, "1 Stunde 30 Minuten"], [8 * HOUR + 47, "8 Stunden"],
    [DAY, "1 Tag"], [DAY + 8 * HOUR, "1 Tag 8 Stunden"], [3 * DAY, "3 Tage"], [2 * WEEK, "2 Wochen"], [20 * DAY, "20 Tage"], [5 * MONTH, "5 Monate"], [2 * YEAR, "2 Jahre"]];
  for (const [minutes, words] of said) assert.equal(spanWords(minutes), words);
});

test("«begins in …» never promises too little", () => {
  for (const m of [1, 59, 5 * HOUR + 1, 8 * HOUR + 47, 23 * HOUR + 30, 2 * DAY + 5 * HOUR + 20, 5 * DAY + 3 * HOUR, 20 * DAY + 1, 70 * DAY, 3 * YEAR + 1]) {
    const up = spanAtLeast(m);
    assert.ok(up >= m, `${m}`);
    assert.equal(spanWords(up), spanWords(spanAtLeast(up)), `${m}: what is said is what is meant`);
  }
  assert.equal(spanWords(spanAtLeast(8 * HOUR + 47)), "9 Stunden");
  assert.equal(spanWords(spanAtLeast(23 * HOUR + 30)), "1 Tag");
  assert.equal(spanWords(spanAtLeast(3 * HOUR + 13)), "3 Stunden 13 Minuten");
});

test("a calendar unit's length is guessed from an ordinary name only", () => {
  assert.equal(guessUnit("Tag"), DAY);
  assert.equal(guessUnit("Woche"), WEEK);
  assert.equal(guessUnit("Mond"), MONTH);
  assert.equal(guessUnit("Jahr"), YEAR);
  assert.equal(guessUnit("Jahrzehnt"), 10 * YEAR);
  assert.equal(guessUnit("Schicht"), 8 * HOUR);
  assert.equal(guessUnit("Stunde"), HOUR);
  assert.equal(guessUnit("Markt"), 0);
  assert.equal(guessUnit("Umlauf"), 0);
});

test("the words for a moment place it in the day, or say nothing", () => {
  const at = [["früher Morgen", 6], ["am Morgen", 7], ["Montagmorgen", 7], ["später Vormittag", 10], ["gegen Mittag", 12], ["später Nachmittag", 15], ["Abenddämmerung", 19], ["tief in der Nacht", 23], ["Mitternacht", 0], ["kurz nach 9 Uhr", 9], ["14:30 Uhr", 14.5]];
  for (const [words, hour] of at) assert.equal(dayTime(words), hour * HOUR, words);
  for (const words of ["", "im dritten Jahr des Friedens", "Herbst 1823", "dritter Tag der Überfahrt"]) assert.equal(dayTime(words), -1, words);
});

test("how far a unit has gone is said in a few words", () => {
  assert.equal(shareWords(0), "hat eben begonnen");
  assert.equal(shareWords(0.97), "fast vorbei");
  assert.equal(new Set([0, 0.2, 0.4, 0.6, 0.8, 0.97].map(shareWords)).size >= 4, true);
});
