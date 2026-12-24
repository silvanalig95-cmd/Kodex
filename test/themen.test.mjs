// Every theme is complete and readable. Ported from design/prototyp/test-themen.js:
// each theme in the list has a block in themen.css with every variable the first theme has,
// and the pairs of text and ground that the pages use meet their contrast.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { KODEX_THEMEN } from "../web/js/themen.js";

const css = readFileSync(new URL("../web/css/themen.css", import.meta.url), "utf8");

const luminance = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const blocks = {};
for (const m of css.matchAll(/^\.thema-(\w+) \{([^}]+)\}/gm)) blocks[m[1]] = Object.fromEntries([...m[2].matchAll(/--(\w+): ([^;]+);/g)].map((q) => [q[1], q[2]]));

const TYPES = ["person", "ort", "fraktion", "gegenstand", "wesen", "ereignis"];
const PAIRS = [
  ["text", "blatt", 7], ["text", "blatt2", 7], ["leise", "blatt", 4.5], ["leise", "blatt2", 4.5], ["knopft", "knopf", 4.5],
  ["aktfg", "aktbg", 7], ["aktok", "aktbg", 4.5], ["da", "halo", 7], ["leistet", "leiste", 4.5], ["leistea", "leiste", 3],
  ...TYPES.flatMap((t) => [[t, "blatt", 4.5], [t, "blatt2", 4.5]]),
];

test("there are twelve themes and Folio comes first", () => {
  assert.equal(KODEX_THEMEN.length, 12);
  assert.equal(KODEX_THEMEN[0].id, "folio");
  assert.equal(new Set(KODEX_THEMEN.map((t) => t.id)).size, 12);
});

test("every theme has every variable", () => {
  const expected = Object.keys(blocks.folio);
  assert.ok(expected.length > 40);
  for (const { id } of KODEX_THEMEN) {
    assert.ok(blocks[id], `${id} is missing in themen.css`);
    const missing = expected.filter((name) => !(name in blocks[id]));
    assert.deepEqual(missing, [], `${id} lacks variables`);
  }
});

test("every theme is readable", () => {
  const problems = [];
  for (const { id } of KODEX_THEMEN) {
    for (const [fg, bg, needed] of PAIRS) {
      const got = contrast(blocks[id][fg], blocks[id][bg]);
      if (got < needed) problems.push(`${id}: ${fg} on ${bg} is only ${got.toFixed(2)}, needs ${needed}`);
    }
  }
  assert.deepEqual(problems, []);
});

test("every theme names its fonts and a place to load them from", () => {
  for (const t of KODEX_THEMEN) {
    assert.match(t.schriften, /^https:\/\/fonts\.googleapis\.com\/css2\?/, t.id);
    assert.ok(t.name && t.gruppe && t.farben.length === 6, t.id);
  }
});
