// A figure's sheet: an entry's values under the headings their world gave them, each drawn in the
// way that suits what it measures. The world says only where a value belongs (`group`) and what a
// skill builds on (`base`); how it looks follows from its form and its range. A world whose values
// carry no heading keeps the plain list.

import { signOf } from "./book.js";
import { glyph, h } from "./dom.js";
import { traitTip } from "./explain.js";
import { rich } from "./links.js";
import { term } from "./peek.js";

/** The heading of what counts first. Each section says which heading it is (`data-teil`), for a page that shows it apart. */
export const CORE = "kernwerte";
/** The headings every sheet knows, in the order a sheet shows them. A world's own come after. */
const USUAL = [CORE, "eigenschaften", "fertigkeiten", "ansehen"];
/** What stands beside the name instead of in a section of its own. */
const HEAD = "fortschritt";
const REST = "Weitere Werte";

const keyOf = (name) => String(name || "").trim().toLowerCase();
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
const shown = (v, low) => (low < 0 ? signed(v.value) : String(v.value));
/** What sinks or rises by itself says so with a small arrow beside its number. */
export const flowMark = (v) => (v.flow ? h("span", { class: "fluss", role: "img", "aria-label": v.flow.by < 0 ? "sinkt von selbst" : "steigt von selbst" }, v.flow.by < 0 ? "↓" : "↑") : null);
/** Which sections stand unfolded, by entry and heading. Kept while the page is open. */
const unfolded = new Set();

/** Tiles stand in even rows: three or four abreast in a narrow window, up to six in a wide one. */
function perRow(n) {
  const narrow = n <= 3 ? n : n === 4 ? 2 : Math.min(4, Math.ceil(n / 2));
  const wide = n <= 6 ? n : Math.ceil(n / Math.ceil(n / 6));
  return `--schmal:${narrow};--breit:${wide}`;
}

/** The first sentence of an explanation: what a value is, in one line under its number. */
function firstSentence(text) {
  const all = String(text || "").trim();
  // Up to the first full stop that ends a sentence, or the first semicolon; not after "z. B." or "1.".
  const m = /^.*?(?:[.!?](?=\s+[A-ZÄÖÜ0-9„«"(]|\s*$)(?<!\b[A-Za-zÄÖÜäöü]\.)(?<!\d\.)|(?=;))/s.exec(all);
  return m && m[0] ? (/[.!?]$/.test(m[0]) ? m[0] : m[0] + ".") : all;
}

/**
 * How one value is drawn:
 * `bar` a supply or a track small enough to count, `number` one too large for that or a plain grade,
 * `tile` a value others build on, `scale` a grade around zero, `row` a grade from zero up, `text` a word.
 */
export function lookOf(v, trait, bases) {
  if (typeof v.value !== "number" || v.form === "merkmal") return "text";
  const low = v.min ?? 0;
  const span = v.max == null ? Infinity : v.max - low;
  if (v.form === "vorrat" || v.form === "leiste") return span <= 24 ? "bar" : "number";
  if (trait?.base) return "row";
  if (bases.has(v.trait)) return "tile";
  if (low < 0 && span <= 12) return "scale";
  if (low === 0 && span <= 10) return "row";
  return "number";
}

/**
 * The sheet of an entry, or null when its world gave its values no headings.
 * Returns `{ head, sections }`: what stands beside the name, and the sections below it.
 */
export function sheetOf(book, e) {
  const traits = new Map(book.traits.map((t, i) => [t.id, { ...t, index: i }]));
  if (!e.values.some((v) => traits.get(v.trait)?.group)) return null;
  const bases = new Set(book.traits.map((t) => t.base).filter(Boolean));
  const items = e.values
    .map((v) => { const trait = traits.get(v.trait) || null; return { v, trait, look: lookOf(v, trait, bases), group: trait?.group || REST }; })
    .sort((a, b) => (a.trait?.index ?? 1e6) - (b.trait?.index ?? 1e6));
  // Values of one kind look alike: beside a value others build on, its plain neighbours are tiles too.
  const tiled = new Set(items.filter((item) => item.look === "tile").map((item) => keyOf(item.group)));
  for (const item of items) if (tiled.has(keyOf(item.group)) && item.v.form === "stufe" && !item.trait?.base && typeof item.v.value === "number") item.look = "tile";
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item.group);
    if (!groups.has(key)) groups.set(key, { key, name: item.group, items: [] });
    groups.get(key).items.push(item);
  }
  const order = (g) => (USUAL.includes(g.key) ? USUAL.indexOf(g.key) : g.key === keyOf(REST) ? 1e6 : USUAL.length);
  const sections = [...groups.values()].filter((g) => g.key !== HEAD).sort((a, b) => order(a) - order(b));
  const name = (item, cls = "") => term(item.v.name, traitTip(book, item.v.trait, { value: item.v, entry: e }), cls);
  /** The sign of a value, where its name has one. It only repeats the name, so readers of the page skip it. */
  const sign = (item, cls = "klein") => { const n = signOf({ icon: item.trait?.icon, name: item.v.name, text: item.trait?.text }); return n ? glyph(n, `zeichen ${cls}`) : null; };
  const named = (item, cls = "") => h("span", { class: "benannt" }, sign(item), name(item, cls));
  const line = (item) => item.trait?.text && h("p", { class: "sinn" }, rich(book, firstSentence(item.trait.text)));
  const segments = (n, of) => h("span", { class: "balken", "aria-hidden": "true" }, Array.from({ length: of }, (_, i) => h("i", { class: i < n ? "an" : "" })));

  // ---- The ways a value is drawn ------------------------------------------------------------
  const bar = (item) => {
    const { v } = item;
    const low = v.min ?? 0;
    return h("div", { class: `wert breit ${v.core ? "kern" : ""} ${v.sealed ? "sealed" : ""}` },
      h("div", { class: "kopfzeile" }, named(item), h("b", {}, String(v.value), h("small", {}, ` / ${v.max}`), flowMark(v))),
      segments(v.value - low, v.max - low),
      line(item));
  };
  const number = (item) => h("div", { class: `wert ${item.v.sealed ? "sealed" : ""}` },
    h("div", { class: "kopfzeile" }, named(item), h("b", {}, shown(item.v, item.v.min ?? 0), flowMark(item.v))),
    line(item));
  const tile = (item) => {
    const low = item.v.min ?? 0;
    return h("div", { class: `kachel ${item.v.sealed ? "sealed" : ""}` }, sign(item, "mittel"), h("b", { class: item.v.value < 0 ? "neg" : "" }, shown(item.v, low), flowMark(item.v)), name(item, "nm"));
  };
  const scale = (item) => {
    const { v } = item;
    const steps = Array.from({ length: v.max - v.min + 1 }, (_, i) => v.min + i);
    return h("div", { class: `skala ${v.sealed ? "sealed" : ""}` },
      h("div", { class: "kopfzeile" }, named(item), h("b", {}, signed(v.value), flowMark(v))),
      h("span", { class: "stufen", "aria-hidden": "true" }, steps.map((n) => h("i", { class: n === v.value ? "hier" : n === 0 ? "null" : "" }))),
      line(item));
  };
  const row = (item) => {
    const { v, trait } = item;
    const base = trait?.base && traits.get(trait.base);
    return h("div", { class: `posten ${v.sealed ? "sealed" : ""}` },
      sign(item) || h("span", { class: "glyph klein zeichen leer" }),
      name(item, "nm"),
      base && term(base.name, traitTip(book, base.id), "zu"),
      v.max != null && h("span", { class: "punkte", "aria-hidden": "true" }, Array.from({ length: v.max - (v.min ?? 0) }, (_, i) => h("i", { class: i < v.value - (v.min ?? 0) ? "an" : "" }))),
      flowMark(v),
      h("b", {}, String(v.value)));
  };
  const text = (item) => h("div", { class: "zeile" }, h("dt", {}, name(item)), h("dd", {}, String(item.v.value)));

  /** Many rows fold what stands at its lowest into one line, so that what someone can do stands out. */
  function rows(g, list) {
    const lowest = (item) => item.v.value === (item.v.min ?? 0);
    const rest = list.filter(lowest);
    if (list.length <= 8 || rest.length < 3) return { note: "", node: h("div", { class: "postenliste" }, list.map(row)) };
    const id = `${e.id}:${g.key}`;
    const grid = h("div", { class: "postenliste" });
    const folded = h("p", { class: "rest" });
    const paint = () => {
      const open = unfolded.has(id);
      grid.replaceChildren(...list.filter((item) => open || !lowest(item)).map(row));
      const toggle = h("button", { type: "button", class: "wie-link", "aria-expanded": String(open), onclick: () => { if (open) unfolded.delete(id); else unfolded.add(id); paint(); folded.querySelector("button")?.focus(); } }, open ? "nur Geübtes zeigen" : "alle zeigen");
      folded.replaceChildren(...(open ? [toggle] : [`Ungeübt (${rest[0].v.value}): `, ...rest.flatMap((item, i) => (i ? [", ", name(item)] : [name(item)])), " · ", toggle]));
    };
    paint();
    return { note: `geübt: ${list.length - rest.length} von ${list.length}`, node: [grid, folded] };
  }

  function section(g) {
    const of = (...looks) => g.items.filter((item) => looks.includes(item.look));
    const cards = of("bar", "number"), tiles = of("tile"), scales = of("scale"), list = of("row"), words = of("text");
    const listed = list.length ? rows(g, list) : null;
    const sameRange = scales.length === g.items.length && scales.every((x) => x.v.min === scales[0].v.min && x.v.max === scales[0].v.max);
    const note = listed?.note || (sameRange ? `von ${signed(scales[0].v.min)} bis ${signed(scales[0].v.max)}` : "");
    return h("section", { class: "bogen-teil", "data-teil": g.key },
      h("h3", {}, h("span", {}, g.name), note && h("span", { class: "notiz" }, note)),
      cards.length > 0 && h("div", { class: "werte" }, cards.map((item) => (item.look === "bar" ? bar(item) : number(item)))),
      tiles.length > 0 && h("div", { class: "kacheln", style: perRow(tiles.length) }, tiles.map(tile)),
      scales.length > 0 && h("div", { class: "skalen" }, scales.map(scale)),
      listed?.node,
      words.length > 0 && h("dl", {}, words.map(text)));
  }

  // Level and experience stand beside the name: numbers on one line, tracks beneath it.
  const progress = groups.get(HEAD)?.items || [];
  const head = progress.length > 0 && h("div", { class: "fortschritt" },
    h("p", {}, progress.map((item) => h("span", {}, name(item, item.look === "bar" ? "" : "stark"), " ", item.look === "bar" ? `${item.v.value}/${item.v.max}` : h("b", {}, String(item.v.value)), flowMark(item.v)))),
    progress.filter((item) => item.look === "bar").map((item) => segments(item.v.value - (item.v.min ?? 0), item.v.max - (item.v.min ?? 0))));
  return { head: head || null, sections: sections.map(section) };
}
