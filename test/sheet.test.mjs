// A figure's sheet: the world says under which heading a value stands and what a skill builds on;
// the page decides from form and range how each value is drawn.

import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesPrompt } from "../server/prompts.mjs";
import { addTrait, newWorld, normalizePremise, normalizeRules, normalizeTruth, playerView, settleBases } from "../server/world.mjs";
import { lookOf } from "../web/js/sheet.js";

const RULE = { id: "probe", name: "Probe", general: true, known: true, when: "Wenn etwas ungewiss ist.", uses: [], how: "1W20 gegen 12.", outcomes: ["Es gelingt.", "Es misslingt."] };

function world() {
  const w = newWorld({ text: "" });
  w.premise = normalizePremise({
    title: "Die Probe", tagline: "Eine Welt zum Prüfen.", pitch: "Ein Hafen.", tone: "Knapp.", naming: "Schlicht.",
    scale: { space: "ein Hafen", time: "drei Tage" }, time: { unit: "Tag", unitPlural: "Tage", horizon: 3, start: "am Morgen" },
    pressure: { name: "Die Flut", text: "Sie kommt." },
    kinds: [{ id: "orte", name: "Ort", plural: "Orte", form: "place" }, { id: "leute", name: "Person", plural: "Leute", form: "person" }, { id: "dinge", name: "Ding", plural: "Dinge", form: "thing" }],
  });
  w.truth = normalizeTruth({ backstory: "Der Turm ist hohl.", secrets: [1, 2, 3].map((n) => ({ text: `Geheimnis ${n}`, clues: ["eine Spur"] })), threads: [{ id: "flut", title: "Die Flut", question: "Wer hält sie auf?", stakes: "Der Hafen.", known: true, ends: ["Sie kommt."] }] }).truth;
  return w;
}

test("a value keeps its heading and a skill the value it builds on", () => {
  const w = world();
  normalizeRules(w, {
    traits: [
      { id: "lebenspunkte", name: "Lebenspunkte", form: "vorrat", min: 0, max: 12, start: 12, core: true, group: "Kernwerte", text: "Was ein Körper aushält." },
      { id: "staerke", name: "Stärke", form: "stufe", min: -2, max: 5, start: 1, group: "Eigenschaften", text: "Körperkraft." },
      { id: "athletik", name: "Athletik", form: "stufe", min: 0, max: 5, start: 0, group: "Fertigkeiten", base: "Stärke", text: "Klettern und Laufen." },
      { id: "heilkunde", name: "Heilkunde", form: "stufe", min: 0, max: 5, start: 0, group: "Fertigkeiten", base: "weisheit", text: "Wunden versorgen." },
      { id: "spur", name: "Spurenlesen", form: "stufe", min: 0, max: 5, start: 0, group: "Fertigkeiten", base: "spur", text: "Spuren finden." },
      { id: "ruf", name: "Ruf", form: "stufe", min: -3, max: 3, start: 0, text: "Was man von jemandem hält." },
    ],
    rules: [RULE],
  });
  const by = Object.fromEntries(w.traits.map((t) => [t.id, t]));
  assert.equal(by.lebenspunkte.group, "Kernwerte");
  assert.equal(by.athletik.base, "staerke", "a base given by name is settled to the id");
  assert.equal(by.heilkunde.base, undefined, "a base this world does not have is dropped");
  assert.equal(by.spur.base, undefined, "a value does not build on itself");
  assert.equal(by.ruf.group, undefined, "a heading is never made up");

  // A value that arises in play can name its heading and base the same way.
  addTrait(w, { name: "Schwimmen", form: "stufe", min: 0, max: 5, group: "Fertigkeiten", base: "staerke", text: "Sich über Wasser halten." }, "play");
  settleBases(w);
  assert.deepEqual([w.traits.at(-1).group, w.traits.at(-1).base], ["Fertigkeiten", "staerke"]);

  const seen = Object.fromEntries(playerView(w, { common: true }).traits.map((t) => [t.id, t]));
  assert.deepEqual([seen.athletik.group, seen.athletik.base], ["Fertigkeiten", "staerke"]);
  assert.deepEqual([seen.ruf.group, seen.ruf.base], ["", ""]);

  assert.match(rulesPrompt(w), /## Der Bogen einer Figur[\s\S]*"group"[\s\S]*"base"/, "the builder is asked for both");
});

test("how a value is drawn follows from its form, its range and what builds on it", () => {
  const bases = new Set(["staerke"]);
  const look = (v, trait = {}) => lookOf({ trait: "x", form: "stufe", min: 0, max: 5, value: 1, ...v }, trait, bases);
  assert.equal(look({ form: "vorrat", max: 12, value: 7 }), "bar", "a supply small enough to count");
  assert.equal(look({ form: "vorrat", max: 500, value: 5 }), "number", "money is a number, not five hundred segments");
  assert.equal(look({ form: "leiste", max: 10, value: 3 }), "bar");
  assert.equal(look({ trait: "staerke", min: -2 }), "tile", "what others build on");
  assert.equal(look({}, { base: "staerke" }), "row", "a skill");
  assert.equal(look({ min: -3, max: 3, value: 0 }), "scale", "a grade around zero");
  assert.equal(look({ max: 4, value: 2 }), "row", "a grade from zero up");
  assert.equal(look({ min: 8, max: 18, value: 11 }), "number", "a plain grade that does not start at zero");
  assert.equal(look({ form: "merkmal", value: "Lotse" }), "text");
});
