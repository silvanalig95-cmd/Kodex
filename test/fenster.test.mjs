// The window layout never overlaps, never loses a window and fills the surface.
// Ported from design/prototyp/test-fenster.js: random sequences of opening, closing, moving
// and resizing, checked after every step.

import assert from "node:assert/strict";
import { test } from "node:test";
import { KodexFenster as F } from "../web/js/fenster.js";

const SIZES_W = [800, 960, 1290, 1536, 1850, 2500];
const SIZES_H = [560, 720, 900, 1300];
const IDS = ["karte", "kodex", "personen", "orte", "gepaeck", "aufgaben", "chronik", "ansicht", "welt", "eintrag:a", "eintrag:b", "eintrag:c"];

/** A small repeatable random source, so a failure can be reproduced. */
function randomSource(seed) {
  let s = seed;
  const next = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  return { next, pick: (list) => list[Math.floor(next() * list.length)] };
}

function check(layout, W, H, what) {
  const fitted = F.einpassen(layout, W, H);
  const { felder } = F.rechtecke(fitted, W, H);
  const rects = Object.entries(felder);
  const ids = F.alle(fitted).map((f) => f.id);
  const where = `${what} at ${W}x${H}: ${JSON.stringify(fitted)}`;
  assert.equal(new Set(ids).size, ids.length, `a window appears twice, ${where}`);
  assert.ok(ids.includes("geschichte"), `the story window is gone, ${where}`);
  let area = 0;
  rects.forEach(([id, q], i) => {
    assert.ok(q.b > 0 && q.h > 0 && q.x >= -0.5 && q.y >= -0.5 && q.x + q.b <= W + 0.5 && q.y + q.h <= H + 0.5, `${id} lies outside, ${where}`);
    if (W >= 760) assert.ok(q.b >= 279 && q.h >= 160, `${id} is too small, ${where}`);
    area += q.b * q.h;
    for (const [other, p] of rects.slice(i + 1)) {
      const overlap = q.x < p.x + p.b - 0.5 && p.x < q.x + q.b - 0.5 && q.y < p.y + p.h - 0.5 && p.y < q.y + q.h - 0.5;
      assert.ok(!overlap, `${id} overlaps ${other}, ${where}`);
    }
  });
  assert.ok(area >= W * H * 0.93, `gaps: only ${(area / W / H).toFixed(2)} of the surface is used, ${where}`);
}

test("windows never overlap, never vanish and fill the surface", () => {
  const { next, pick } = randomSource(7);
  let checked = 0;
  for (let run = 0; run < 400; run++) {
    let W = pick(SIZES_W), H = pick(SIZES_H), a = F.neu();
    for (let i = 0; i < 40; i++) {
      a = W >= 760 ? F.einpassen(a, W, H) : a;
      const ids = F.alle(a).map((f) => f.id);
      const z = next();
      let what = "pin";
      if (z < 0.4) {
        what = "open";
        const id = pick(IDS);
        a = F.oeffnen(a, id, W, H, { neben: next() < 0.4, spiel: next() < 0.2 }).a;
        assert.ok(F.wo(a, id), `${id} was not opened`);
      } else if (z < 0.5) {
        what = "close";
        a = F.schliessen(a, pick(ids));
      } else if (z < 0.75) {
        what = "move";
        const moved = F.verschieben(a, pick(ids), pick(ids), pick(["links", "rechts", "oben", "unten", "mitte"]), W, H);
        if (moved) {
          assert.equal(F.alle(moved).length, ids.length, "a window was lost while moving");
          a = moved;
        }
      } else if (z < 0.9) {
        what = "resize a divider";
        const dividers = F.rechtecke(a, W, H).teiler;
        if (dividers.length) a = F.ziehen(a, pick(dividers), (next() - 0.5) * 900, W, H);
      } else if (z < 0.95) {
        a = F.setze(a, pick(ids), { fest: true });
      } else {
        what = "resize the surface";
        W = pick(SIZES_W);
        H = pick(SIZES_H);
      }
      check(a, W, H, what);
      checked++;
    }
  }
  assert.equal(checked, 16000);
});

test("the story window cannot be closed, and a new entry replaces the last unpinned one", () => {
  let a = F.neu();
  assert.deepEqual(F.schliessen(a, "geschichte"), a);
  a = F.oeffnen(a, "eintrag:a", 1600, 900).a;
  a = F.oeffnen(a, "eintrag:b", 1600, 900).a;
  assert.deepEqual(F.alle(a).map((f) => f.id), ["geschichte", "eintrag:b"]);
  a = F.setze(a, "eintrag:b", { fest: true });
  a = F.oeffnen(a, "eintrag:c", 1600, 900).a;
  assert.deepEqual(F.alle(a).map((f) => f.id).sort(), ["eintrag:b", "eintrag:c", "geschichte"]);
  a = F.oeffnen(a, "eintrag:a", 1600, 900, { neben: true }).a;
  assert.equal(F.alle(a).length, 4);
});

test("below 760 pixels there is one column, above it two to five", () => {
  assert.equal(F.maxSpalten(390), 1);
  assert.equal(F.maxSpalten(759), 1);
  assert.equal(F.maxSpalten(760), 2);
  assert.equal(F.maxSpalten(1440), 3);
  assert.equal(F.maxSpalten(4000), 5);
});
