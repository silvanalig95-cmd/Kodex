// How entries hang together, drawn on a page: where a place lies and what lies in it, who
// belongs to whom and how they stand to each other, the ways between places, a wording
// set as a document, and what is under way. Everything here reads from the book; nothing
// shows that the figure does not know, except behind the curtain, where it is marked.

import { formClass, formOf, iconOf, insideOf, presentAt, tiesOf, trailOf } from "./book.js";
import { glyph, h, line, LINES } from "./dom.js";
import { wordTip } from "./explain.js";
import { link, rich } from "./links.js";
import { term } from "./peek.js";
import { PLACE_SIZES, STANCE_WORDS, TIE_SORTS } from "./vocab.js";
import { agoWords, spanWords } from "./zeit.js";

const SIZE = Object.fromEntries(PLACE_SIZES);
const joined = (parts, sep = ", ") => parts.filter(Boolean).flatMap((part, i) => (i ? [sep, part] : [part]));
const sealedMark = () => term("versiegelt", wordTip("sealed"), "mark");

/** The headings under which the ties of an entry stand, by sort and by which end the entry is. */
const HEADINGS = {
  member: ["Gehört zu", "Mitglieder"],
  kin: ["Verwandtschaft und Nähe", "Verwandtschaft und Nähe"],
  stance: ["Haltung zu anderen", "Ansehen bei anderen"],
  rule: ["Verfügt über", "Untersteht"],
  company: ["Begleitet", "Gefolge"],
  way: ["Wege", "Wege"],
  due: ["Schuldet und hat zugesagt", "Hat zugut"],
  offer: ["Bietet an", "Wird angeboten"],
  other: ["Weitere Verbindungen", "Weitere Verbindungen"],
};
const HEADING_TIPS = { "Gehört zu": "tie-member", Mitglieder: "tie-member", "Verwandtschaft und Nähe": "tie-kin", "Haltung zu anderen": "tie-stance", "Ansehen bei anderen": "tie-standing", "Verfügt über": "tie-rule", Untersteht: "tie-rule", Begleitet: "tie-company", Gefolge: "tie-company", Wege: "tie-way", "Weitere Verbindungen": "tie-other" };
const ORDER = ["Gefolge", "Begleitet", "Bietet an", "Wird angeboten", "Schuldet und hat zugesagt", "Hat zugut", "Gehört zu", "Mitglieder", "Verfügt über", "Untersteht", "Verwandtschaft und Nähe", "Ansehen bei anderen", "Haltung zu anderen", "Wege", "Weitere Verbindungen"];
Object.assign(HEADING_TIPS, { "Schuldet und hat zugesagt": "tie-due", "Hat zugut": "tie-due", "Bietet an": "tie-offer", "Wird angeboten": "tie-offer" });

/** How long a deadline still runs, or that it is past. */
export const deadline = (left) => h("span", { class: `frist ${left <= 0 ? "um" : ""}` }, left > 0 ? `noch ${spanWords(left)}` : left === 0 ? "jetzt fällig" : `Frist abgelaufen seit ${spanWords(-left)}`);

/** What a debt or an offer is about: how much, in what, how many are left, how long the deadline runs. */
export function sumParts(book, t) {
  const sum = t.amount != null ? `${t.amount}${t.unit ? ` ${t.unit}` : ""}` : "";
  const parts = [];
  if (t.sort === "offer") {
    if (t.price) parts.push(h("span", { class: "rang" }, t.price));
    if (sum) parts.push(h("span", { class: "rang" }, t.price ? `(${sum})` : `für ${sum}`));
    if (t.stock != null) parts.push(h("span", { class: "leise" }, t.stock > 0 ? `noch ${t.stock} da` : "ausverkauft"));
    // Where the price is counted in a value the figure has, the page says how much of it there is.
    const have = sum && t.trait && book.game ? book.figure?.values.find((v) => v.trait === t.trait && !v.sealed && typeof v.value === "number") : null;
    if (have) parts.push(h("span", { class: "leise" }, `du hast ${have.value}`));
  } else if (t.sort === "due") {
    if (sum) parts.push(h("span", { class: "rang" }, sum));
    if (t.left != null) parts.push(deadline(t.left));
  }
  return parts.length ? [h("span", { class: "summe" }, joined(parts, " · "))] : [];
}

/** How one stands to another, as a scale of seven steps with its word. */
export function stanceScale(level) {
  const at = Math.max(-3, Math.min(3, Math.round(Number(level) || 0)));
  const tone = at < 0 ? "harm" : at > 0 ? "help" : "";
  return h("span", { class: `haltung ${tone}` },
    h("span", { class: "stufen", "aria-hidden": "true" }, [-3, -2, -1, 0, 1, 2, 3].map((n) => h("i", { class: `${n === at ? "an" : ""} ${n === 0 ? "mitte" : ""}` }))),
    h("b", {}, STANCE_WORDS[at]));
}

/** One tie as a line, read from the side of `e`. */
function tieLine(book, e, t) {
  const forth = t.a === e.id;
  const other = book.byId.get(forth ? t.b : t.a);
  if (!other) return null;
  const sort = TIE_SORTS[t.sort] || TIE_SORTS.other;
  const who = [glyph(iconOf(book, other), `klein ${formClass(book, other)}`), link(book, other)];
  const tail = [t.text && h("span", { class: "plain" }, rich(book, t.text)), !t.known && sealedMark()];
  let lead = null, rest = [];
  if (t.sort === "member") rest = [t.role && h("span", { class: "rang" }, t.role)];
  else if (t.sort === "company") rest = [t.role && h("span", { class: "rang" }, t.role), !t.along && h("span", { class: "leise" }, "gerade nicht dabei")];
  else if (t.sort === "stance") rest = [stanceScale(t.level)];
  else if (t.sort === "way") rest = [t.minutes > 0 && h("span", { class: "rang" }, spanWords(t.minutes))];
  else {
    const symmetric = t.sort === "kin";
    const words = forth ? t.word || sort.word : t.back || (symmetric ? t.word || sort.back : sort.back);
    // Without words for the way back, the tie is said from its other end.
    if (!forth && !words) return h("p", { class: `zeile band ${t.known ? "" : "sealed"}` }, h("span", { class: "wer" }, who), h("span", { class: "was" }, h("span", { class: "leise" }, `${t.word || sort.word} `), e.name, tail));
    // Where the heading says it already («Bietet an», «Hat zugut»), the line does not say it again.
    const said = (t.sort === "due" || t.sort === "offer") && words === (forth ? sort.word : sort.back);
    lead = said ? null : h("span", { class: "leise" }, `${words} `);
    rest = [t.role && h("span", { class: "rang" }, t.role), ...sumParts(book, t)];
  }
  return h("p", { class: `zeile band ${t.known ? "" : "sealed"}` }, h("span", { class: "wer" }, lead, who), h("span", { class: "was" }, joined([...rest, ...tail], " ")));
}

/** The ties of an entry as sections, one per heading. Empty when it has none. */
export function tieSections(book, e) {
  const groups = new Map();
  for (const t of tiesOf(book, e.id)) {
    const name = (HEADINGS[t.sort] || HEADINGS.other)[t.a === e.id ? 0 : 1];
    const row = tieLine(book, e, t);
    if (!row) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
  }
  return [...groups.entries()].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])).map(([name, rows]) =>
    h("div", { class: "bande" }, h("h3", {}, term(name, wordTip(HEADING_TIPS[name]))), rows));
}

/**
 * What holds here: the laws, customs and bans of this entry, and for a place also those of
 * the places it lies in, the nearest first.
 */
export function normsSection(book, e) {
  const seen = (x) => x.facts.filter((f) => f.holds && (f.known || book.full));
  const rows = [...seen(e).map((f) => ({ f, from: null })), ...(formOf(book, e) === "place" ? trailOf(book, e).flatMap((x) => seen(x).map((f) => ({ f, from: x }))) : [])];
  if (!rows.length) return null;
  return h("div", { class: "bande" }, h("h3", {}, term("Was hier gilt", wordTip("norms"))),
    rows.map(({ f, from }) => h("p", { class: `zeile block gilt ${f.known ? "" : "sealed"}` },
      f.holds !== "gilt" && h("span", { class: "gilt-art" }, f.holds), rich(book, f.text),
      from && h("span", { class: "leise" }, " Gilt in ", link(book, from), "."), !f.known && [" ", sealedMark()])));
}

/** How many ties an entry has, for the list of its parts. */
export const tieCount = (book, e) => tiesOf(book, e.id).length;

/** Where an entry lies or is: for a place the larger places around it, for anything else its whereabouts. */
export function whereLine(book, e) {
  const isPlace = formOf(book, e) === "place";
  if (isPlace) {
    const chain = trailOf(book, e).reverse();
    if (!chain.length && !e.size) return null;
    return h("p", { class: "lage" },
      e.size && term(SIZE[e.size] || e.size, wordTip("size"), "groesse"),
      chain.length > 0 && h("span", { class: "pfad" }, chain.flatMap((x) => [link(book, x), h("span", { class: "leise", "aria-hidden": "true" }, " › ")]), h("b", {}, e.name)));
  }
  const place = e.at && (book.full || e.atKnown) ? book.byId.get(e.at) : null;
  if (!place) return null;
  const chain = trailOf(book, place);
  return h("p", { class: "lage" }, term(formOf(book, e) === "thing" ? "Liegt" : "Aufenthalt", wordTip("whereabouts"), "groesse"),
    h("span", { class: "pfad" }, link(book, place), chain.length > 0 && h("span", { class: "leise" }, " in ", joined(chain.map((x) => link(book, x)), ", ")), !e.atKnown && [" ", sealedMark()]));
}

/** What lies in a place and who is there. */
export function hereSections(book, e) {
  if (formOf(book, e) !== "place") return [];
  const out = [];
  const chip = (x) => h("span", { class: "marke" }, glyph(iconOf(book, x), `klein ${formClass(book, x)}`), link(book, x), x.size && h("span", { class: "leise" }, ` ${SIZE[x.size] || ""}`));
  const inner = insideOf(book, e);
  if (inner.length) out.push(h("div", { class: "bande" }, h("h3", {}, term("Darin", wordTip("inside"))), h("p", { class: "marken" }, inner.map(chip))));
  const here = presentAt(book, e);
  const live = here.filter((x) => ["person", "being", "group"].includes(formOf(book, x)));
  const things = here.filter((x) => !live.includes(x));
  const figureHere = book.game?.place === e.id && book.figure;
  if (live.length || figureHere) out.push(h("div", { class: "bande" }, h("h3", {}, term("Hier anzutreffen", wordTip("whereabouts"))), h("p", { class: "marken" }, figureHere && chip(book.figure), live.map(chip))));
  if (things.length) out.push(h("div", { class: "bande" }, h("h3", {}, "Hier liegt"), h("p", { class: "marken" }, things.map(chip))));
  return out;
}

/** When something happened: in the world's words, and how long before the story began. */
export function whenLine(book, e) {
  if (!e.when && e.ago == null && e.happened == null) return null;
  const unit = book.premise?.time?.unit || "Tag";
  return h("p", { class: "lage" }, term("Wann", wordTip("when"), "groesse"),
    h("span", { class: "pfad" }, joined([e.when && h("b", {}, e.when), !e.when && e.ago != null && h("b", {}, `${agoWords(e.ago)}, vom Beginn der Geschichte gerechnet`), e.happened != null && h("span", { class: "leise" }, `im Lauf dieser Geschichte${e.history?.[0]?.unit != null ? `, ${unit} ${e.history[0].unit}` : ""}`)], " · ")));
}

/** A wording, set as a document. While the figure has not read it, the page says only that there is one. */
export function wordingSection(book, e) {
  if (e.body && (e.bodyKnown || book.full)) {
    return h("div", { class: `bande ${e.bodyKnown ? "" : "sealed"}` }, h("h3", {}, term("Wortlaut", wordTip("wording")), !e.bodyKnown && [" ", sealedMark()]),
      h("blockquote", { class: "schrift" }, String(e.body).split(/\n+/).map((t) => t.trim()).filter(Boolean).map((t) => h("p", {}, rich(book, t)))));
  }
  if (e.hasBody) return h("div", { class: "bande" }, h("h3", {}, term("Wortlaut", wordTip("wording"))), h("p", { class: "zeile block leise" }, "Was hier steht, hat deine Figur noch nicht gelesen."));
  return null;
}

/** The named parts of something under way, one by one: open ones first as they stand, each with its mark. */
function partList(w) {
  const said = w.kind === "threat" ? "eingetreten" : "erledigt";
  return h("ul", { class: "teile" }, w.parts.map((p) => h("li", { class: p.done ? "erledigt" : "offen" },
    line(p.done ? LINES.check : LINES.ring, p.done ? "w" : "leise"), h("span", {}, p.name), h("span", { class: "leise stand-teil" }, p.done ? said : "offen"))));
}

/** Something under way: its name, how far it is, what it consists of, and whose it is. */
export function workCard(book, w, fresh = null) {
  const by = w.by && book.byId.get(w.by), about = w.about && book.byId.get(w.about);
  const mine = by && by.id === book.figure?.id;
  return h("div", { class: `vorhaben ${w.kind} ${w.done ? "voll" : ""} ${w.known ? "" : "sealed"}` },
    h("p", { class: "state-head" }, h("strong", {}, w.name), fresh,
      h("span", { class: "leise" }, joined([term(w.kind === "threat" ? "Bedrohung" : "Vorhaben", wordTip(w.kind === "threat" ? "threat" : "work")), w.moves && term("rückt von selbst vor", wordTip("moves")), w.done && (w.kind === "threat" ? "eingetreten" : "abgeschlossen")])),
      !w.known && sealedMark(), h("b", { class: "stand" }, `${w.at} / ${w.of}`)),
    h("span", { class: "balken", role: "img", "aria-label": `${w.at} von ${w.of}` }, Array.from({ length: Math.min(w.of, 24) }, (_, i) => h("i", { class: i < w.at ? "an" : "" }))),
    w.parts.length > 0 && partList(w),
    w.text && h("p", {}, rich(book, w.text)),
    (about || (by && !mine)) && h("p", { class: "leise" }, joined([by && !mine && ["von ", link(book, by)], about && ["betrifft ", link(book, about)]], " · ")));
}
