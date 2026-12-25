// Where places stand on the map, the ways between them, and a journey chosen from the map.

import test from "node:test";
import assert from "node:assert/strict";

import { findRoute, isRegion, partsAt, pointOf, routeWords } from "../web/js/wege.js";

const places = new Map([
  ["tal", { in: null, size: "gegend" }],
  ["kaltofen", { in: "tal", size: "ort" }],
  ["losstube", { in: "kaltofen", size: "gebaeude" }],
  ["kammer", { in: "losstube", size: "raum" }],
  ["halber-schuh", { in: "tal", size: "ort" }],
  ["drei-loeffel", { in: "tal", size: "ort" }],
  ["schornstein", { in: "tal", size: "gebaeude" }],
  ["brunnen", { in: null, size: null }],
  ["hochmoor", { in: "tal", size: "gegend" }],
].map(([id, e]) => [id, { id, name: id, ...e }]));

test("a room stands at its village, and what lies directly in a region stands for itself", () => {
  assert.equal(pointOf(places, "kammer"), "kaltofen");
  assert.equal(pointOf(places, "losstube"), "kaltofen");
  assert.equal(pointOf(places, "kaltofen"), "kaltofen");
  assert.equal(pointOf(places, "schornstein"), "schornstein");
  assert.equal(pointOf(places, "brunnen"), "brunnen", "a place nobody placed stands for itself");
  assert.deepEqual(partsAt(places, "kaltofen"), ["losstube", "kammer"]);
  assert.equal(isRegion(places, "tal"), true, "a region that holds places is written across them");
  assert.equal(isRegion(places, "hochmoor"), false, "a region that holds nothing is a spot one can stand at");
  assert.equal(pointOf(places, "hochmoor"), "hochmoor");
  // A circle in the data ends the search instead of hanging it.
  const circle = new Map([["a", { id: "a", in: "b", size: "raum" }], ["b", { id: "b", in: "a", size: "raum" }]]);
  assert.ok(["a", "b"].includes(pointOf(circle, "a")));
});

test("a journey follows the recorded ways and adds up how long they take", () => {
  const ways = [
    { a: "losstube", b: "halber-schuh", minutes: 180, text: "über den Hang" }, // recorded at a house: it serves the village
    { a: "halber-schuh", b: "drei-loeffel", minutes: 240 },
    { a: "kaltofen", b: "drei-loeffel", minutes: 0 }, // nobody said how long: taken only where nothing else leads there
  ];
  assert.equal(findRoute(places, ways, "kammer", "losstube").near, true);
  assert.equal(findRoute(places, ways, "kammer", "tal").near, true, "the valley one stands in is no journey");
  const route = findRoute(places, ways, "kammer", "drei-loeffel");
  assert.deepEqual(route.legs.map((l) => [l.a, l.b, l.minutes]), [["kaltofen", "halber-schuh", 180], ["halber-schuh", "drei-loeffel", 240]]);
  assert.equal(route.minutes, 420);
  assert.equal(route.open, 0);
  assert.equal(routeWords(places, route), "7 Stunden, über halber-schuh");
  const direct = findRoute(places, [ways[2]], "kaltofen", "drei-loeffel");
  assert.equal(direct.open, 1);
  assert.equal(routeWords(places, direct), "Dauer nicht verzeichnet");
  assert.equal(findRoute(places, ways, "kaltofen", "schornstein").legs, null, "no recorded way leads there");
  assert.equal(routeWords(places, findRoute(places, ways, "kaltofen", "schornstein")), "kein Weg bekannt");
  assert.equal(findRoute(places, ways, "kaltofen", "nirgends"), null);
});
