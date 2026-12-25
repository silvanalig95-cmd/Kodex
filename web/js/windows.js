// What fills the windows of a world: the lists, single entries, pack, tasks, chronicle,
// the world's title page, the view settings, and the truth behind the curtain.
// The story window lives in story.js, the map in mapview.js.

import { journeyTo } from "./reise.js";
import { abilitiesOfCraft, amountOf, counted, entriesOfForm, formClass, formOf, iconOf, kindName, knownCount, LEVELS, levelOf, packOf, partsOf, pastOf, searchText, signOf, spent, totalCount, trailOf } from "./book.js";
import { hereSections, normsSection, sumParts, tieCount, tieSections, whenLine, whereLine, wordingSection, workCard } from "./gefuege.js";
import { agoWords } from "./zeit.js";
import { glyph, h, line, LINES, paragraphs, plural, s } from "./dom.js";
import { abilityTip, clockTip, kindTip, ruleTip, stateTip, traitTip, wordTip } from "./explain.js";
import { DIFFICULTY, KNOWLEDGE } from "./game.js";
import { link, rich } from "./links.js";
import { api, explain, saveLead, saveStyle, upgradeWorld } from "./api.js";
import { leadField, LEADS } from "./vorgaben.js";
import { LANDSCAPES } from "./mapview.js";
import { STYLE_NOTE, styleField } from "./style.js";
import { usageBlock } from "./usage.js";
import { hint, term } from "./peek.js";
import { sheetOf } from "./sheet.js";
import { lacksLook } from "./show.js";
import { PREVIEW_NAME, PREVIEW_NOTE, previewField } from "./preview.js";
import { applySettings, saveSettings, settings, SIZES, themeNow } from "./settings.js";
import { KODEX_THEMEN } from "./themen.js";
import { PLACE_SIZES, STATUS } from "./vocab.js";

/** Ready-made layouts: name, columns of windows, a small picture, and the columns' widths. */
const TONES = { harm: "Nachteil", help: "Vorteil", mark: "Merkmal" };
const GRADES = ["leicht", "spürbar", "schwer"];
const ENDS = { death: "gestorben", loss: "gescheitert", leave: "fortgegangen", done: "zu Ende erzählt" };

export const PLANS = {
  lesen: { name: "Nur lesen", columns: [["geschichte"]], picture: [[0, 0, 90, 46, true]] },
  reisen: { name: "Reisen", columns: [["geschichte"], ["karte"]], widths: [0.42, 0.58], picture: [[0, 0, 38, 46, true], [41, 0, 49, 46]] },
  forschen: { name: "Nachforschen", columns: [["geschichte"], ["kodex"], ["eintrag", "karte"]], widths: [0.4, 0.3, 0.3], picture: [[0, 0, 34, 46, true], [37, 0, 25, 46], [65, 0, 25, 22], [65, 24, 25, 22]] },
  alles: { name: "Überblick", columns: [["geschichte"], ["karte", "aufgaben"], ["personen", "gepaeck"]], widths: [0.4, 0.32, 0.28], picture: [[0, 0, 34, 46, true], [37, 0, 25, 27], [37, 29, 25, 17], [65, 0, 25, 22], [65, 24, 25, 22]] },
};

const TITLES = { figur: "Figur", karte: "Karte", personen: "Personen", orte: "Orte", kodex: "Kodex", gepaeck: "Gepäck", aufgaben: "Aufgaben", chronik: "Chronik", ansicht: "Ansicht", welt: "Titelseite", wahrheit: "Die Wahrheit" };
const LIST_FORM = { personen: "person", orte: "place", kodex: null };
const EMPTY_LIST = {
  personen: "Noch kennst du niemanden. Wer dir begegnet, steht hier.",
  orte: "Noch kennst du keinen Ort. Wovon du erfährst, steht hier und auf der Karte.",
  kodex: "Der Kodex ist noch leer. Er füllt sich mit allem, was du erfährst.",
};
const SOURCE_WORDS = { seen: "gesehen", heard: "gehört", guessed: "vermutet" };
const TRAIT_FORMS = { stufe: "Stufe", vorrat: "Vorrat", leiste: "Leiste", merkmal: "Merkmal" };
const PLAY_WORDS = { classic: "Vertraut: Würfel, Eigenschaften, Fertigkeiten und Stufen, angepasst an diese Welt.", free: "Eigen: Diese Welt bestimmt ihre Werte und Verfahren selbst." };

const empty = (text) => h("p", { class: "leise empty" }, text);
const pressed = (on) => String(!!on);
/** A small mark of the program that explains itself. */
const mark = (text, key) => hint(h("span", { class: "mark" }, text), wordTip(key));
const sealedMark = () => mark("versiegelt", "sealed");
/** Lines such as "3 weitere Einträge sind versiegelt" appear only where the player asked for the counts. */
const tells = (book) => !book.full && book.preview === "alles";
const commas = (parts) => parts.filter(Boolean).flatMap((part, i) => (i ? [", ", part] : [part]));

/** A row of small blocks: `on` of `of` filled. */
const pips = (on, of, cls = "") => h("span", { class: `balken ${cls}`, "aria-hidden": "true" }, Array.from({ length: Math.min(of, 24) }, (_, i) => h("i", { class: i < Math.round((on * Math.min(of, 24)) / of) ? "an" : "" })));

/** A value as text, with a small scale when it has an upper bound. */
/** The one mark for what is new since a register was last looked at: a quiet word, never a count. */
const freshMark = () => h("b", { class: "fresh" }, "neu");

function valueShown(v) {
  if (typeof v.value !== "number" || v.form === "merkmal") return [String(v.value)];
  const low = v.min ?? 0;
  if (v.form === "stufe" || v.max == null || !(v.max > low)) return [String(v.value)];
  return [h("span", { class: "amount" }, `${v.value} / ${v.max}`), pips(v.value - low, v.max - low)];
}

/**
 * `ctx`: `book()`, `isNew(id)`, `news()`, `open(id, opt)`, `showPlace(id)`, `theme` `{ suggested(), chosen(), choose(id) }`,
 * `plan(key)`, `landscape()`, `setLandscape(art)`, `curtain(open)`, `trash()`, `refresh(...types)`.
 */
export function createWindows(ctx) {
  /** What can be done with a place from its page: show it on the map, and go there. */
  function placeActs(book, e) {
    const show = h("button", { type: "button", class: "knopf", onclick: () => ctx.showPlace(e.id) }, "Auf der Karte zeigen");
    const j = journeyTo(book, e.id);
    if (!j) return h("p", { class: "entry-act" }, show);
    if (j.here) return h("p", { class: "entry-act" }, show, h("span", { class: "leise reise-hier" }, "Du bist hier."));
    const words = j.near ? "Am selben Ort wie du, ein kurzer Gang." : j.route.legs ? `Von dir aus: ${j.words}.` : "Von dir aus ist kein Weg dorthin bekannt. Ob deine Figur hinfindet und wie lange es dauert, entscheidet der Erzähler.";
    const can = ctx.canTravel();
    return h("div", { class: "reise" },
      h("p", { class: "reise-weg" }, h("strong", {}, "Reise. "), words),
      h("p", { class: "entry-act" },
        h("button", { type: "button", class: "knopf haupt", disabled: !can, title: can ? "Ein Zug: Der Erzähler erzählt den Weg gerafft. Die Zeit vergeht, und unterwegs kann etwas dazwischenkommen." : "Gerade nicht möglich: Ein Zug läuft, oder der Spieltisch wartet auf deine Antwort.", onclick: () => ctx.travel(e.id, j.near) }, j.near ? "Dorthin gehen" : "Dorthin reisen"),
        show));
  }

  const filters = {};
  const unitName = (book) => book.premise?.time?.unit || "Tag";
  const when = (book, unit) => (unit == null ? "" : `${unitName(book)} ${unit}`);

  // ---- Lists: people, places, the whole Kodex ------------------------------------------------

  function row(book, e) {
    const level = e.unwritten ? 0 : levelOf(e);
    const cls = formClass(book, e);
    const words = commas([
      // A place says how large it is, where that is known: "Quartier" tells more than "Ort".
      e.unwritten ? term("Erwähnt", wordTip("mentioned")) : SIZE_NAMES[e.size] ? term(SIZE_NAMES[e.size], wordTip("size")) : book.kinds.has(e.kind) ? term(kindName(book, e), kindTip(book, e.kind)) : kindName(book, e),
      !e.unwritten && term(LEVELS[level], wordTip(`level${level}`)),
      !e.unwritten && counted(book) && totalCount(e) > 0 && term(`${knownCount(e)} von ${totalCount(e)}`, wordTip("known")),
      e.figure && term("deine Figur", wordTip("figure")),
      e.count != null && `${e.count} Stück`,
      !e.known && term("versiegelt", wordTip("sealed")),
    ]);
    const parts = [...partsOf(e), ...(tieCount(book, e) ? [["Verbindungen", tieCount(book, e)]] : [])];
    return h("article", { class: `stueck ${level === 2 ? "kapitel" : ""} ${e.known ? "" : "sealed"}` },
      glyph(iconOf(book, e), cls),
      h("div", {},
        h("button", { type: "button", class: `name ${cls}`, "data-e": e.id }, h("strong", {}, e.name)),
        h("span", { class: "leise" }, words, ctx.isNew(e.id) && [", ", freshMark()]),
        level > 0 && e.summary && h("p", {}, rich(book, e.summary)),
        level === 2 && h("ul", { class: "unter" }, parts.map(([name, n]) => h("li", {}, h("span", {}, name), h("span", { class: "leise" }, String(n)))))));
  }

  function listView(id) {
    const form = LIST_FORM[id];
    // Places stand as they lie in each other, unless something else is asked for.
    const nested = id === "orte";
    const state = filters[id] || (filters[id] = { q: "", kind: "", sort: nested ? "lage" : "neu" });
    const search = h("input", { type: "search", "aria-label": "Suchen", placeholder: "Suchen", value: state.q });
    const sort = h("select", { "aria-label": "Sortieren" }, [...(nested ? [["lage", "Lage"]] : []), ["neu", "Neuestes"], ["viel", "Umfang"], ["az", "Alphabet"]].map(([key, name]) => h("option", { value: key, selected: state.sort === key }, name)));
    const chips = h("div", { class: "chips" });
    const bar = h("div", { class: "filter" }, search, sort, form === null && chips);
    const rows = h("div", { class: "liste" });
    const groupOf = (e) => e.kind || "";

    function draw() {
      const held = rows.contains(document.activeElement) ? document.activeElement.dataset.e : null;
      paint();
      if (held && !rows.contains(document.activeElement)) [...rows.querySelectorAll("button[data-e]")].find((b) => b.dataset.e === held)?.focus();
    }

    function paint() {
      const book = ctx.book();
      const pool = form ? entriesOfForm(book, form) : book.entries;
      bar.hidden = pool.length === 0;
      if (!pool.length) return rows.replaceChildren(empty(EMPTY_LIST[id]));
      // Only kinds that have entries are offered; what is merely mentioned comes last.
      const groups = [...book.kinds.values()].map((k) => ({ id: k.id, name: k.plural || k.name, cls: formClass(book, { kind: k.id }), icon: k.icon })).concat({ id: "", name: "Erwähnt", cls: "u", icon: "secret-book" })
        .map((g) => ({ ...g, n: pool.filter((e) => groupOf(e) === g.id).length })).filter((g) => g.n > 0);
      if (form === null) {
        if (state.kind && !groups.some((g) => (g.id || "@stub") === state.kind)) state.kind = "";
        const chip = (key, cls, label, kids) => h("button", { type: "button", class: `chip ${cls}`, "aria-pressed": pressed(state.kind === key), "aria-label": label, title: label, onclick: () => { state.kind = key; draw(); chips.querySelector("[aria-pressed=true]")?.focus(); } }, kids);
        chips.replaceChildren(chip("", "", null, h("span", {}, `Alle ${pool.length}`)), ...groups.map((g) => chip(g.id || "@stub", g.cls, g.name, [glyph(g.icon), h("span", {}, String(g.n))])));
      }
      const q = state.q.trim().toLowerCase().replace(/ß/g, "ss");
      const wanted = state.kind === "@stub" ? "" : state.kind;
      const found = pool.filter((e) => (!state.kind || groupOf(e) === wanted) && searchText(e).includes(q));
      const size = (e) => knownCount(e) + e.values.length + e.props.length + e.history.length;
      found.sort((a, b) => (state.sort === "az" ? a.name.localeCompare(b.name, "de") : state.sort === "viel" ? size(b) - size(a) : ctx.isNew(b.id) - ctx.isNew(a.id) || b.index - a.index));
      if (!found.length) return rows.replaceChildren(empty("Nichts gefunden."));
      const out = [];
      rows.classList.toggle("baum", state.sort === "lage"); // a tree reads in one column
      if (state.sort === "lage") {
        // The largest first, and under each what lies in it. A place whose larger place is not in the list stands at the top.
        const shown = new Set(found.map((e) => e.id));
        const rank = (e) => { const i = PLACE_SIZES.findIndex(([size]) => size === e.size); return i < 0 ? 2.5 : i; };
        const order = (a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name, "de");
        const parent = (e) => trailOf(book, e).find((x) => shown.has(x.id)) || null;
        const walk = (e, depth) => {
          const el = row(book, e);
          if (depth) el.classList.add("tief"), el.style.setProperty("--tiefe", String(Math.min(depth, 5)));
          out.push(el);
          found.filter((x) => parent(x)?.id === e.id).sort(order).forEach((x) => walk(x, depth + 1));
        };
        found.filter((e) => !parent(e)).sort(order).forEach((e) => walk(e, 0));
        return rows.replaceChildren(...out);
      }
      if (form === null && !state.kind && groups.length > 1) {
        for (const g of groups) {
          const part = found.filter((e) => groupOf(e) === g.id);
          if (part.length) out.push(h("h3", { class: `group ${g.cls}` }, term(g.name, g.id ? kindTip(book, g.id) : wordTip("mentioned")), h("span", { class: "leise" }, ` ${part.length}`)), ...part.map((e) => row(book, e)));
        }
      } else out.push(...found.map((e) => row(book, e)));
      if (form === null && tells(book) && book.sealed.entries > 0) out.push(h("p", { class: "leise sealed-line" }, line(LINES.seal), `${plural(book.sealed.entries, "weiterer Eintrag ist", "weitere Einträge sind")} noch versiegelt.`));
      rows.replaceChildren(...out);
    }

    search.addEventListener("input", () => { state.q = search.value; draw(); });
    sort.addEventListener("change", () => { state.sort = sort.value; draw(); });
    const top = form === null && h("div", { class: "list-top" }, h("button", { type: "button", class: "knopf", onclick: () => ctx.open("welt") }, "Titelseite: Welt, Werte und Regeln"));
    draw();
    return { nodes: [h("div", { class: "inhalt" }, top, bar, rows)], update: draw };
  }

  // ---- One entry -----------------------------------------------------------------------------

  function sourceOf(book, f) {
    if (!f.source) return null;
    const from = f.source.from && book.byId.get(f.source.from);
    const how = SOURCE_WORDS[f.source.how] ? term(SOURCE_WORDS[f.source.how], wordTip(f.source.how)) : "";
    const parts = [how && (from ? [how, " von ", link(book, from)] : how), f.source.unit != null && when(book, f.source.unit)].filter(Boolean);
    if (!parts.length) return null;
    return h("em", { class: "leise" }, "(", parts.flatMap((part, i) => (i ? [", ", part] : [part])), ")");
  }

  function entryView(id) {
    const book = ctx.book();
    const e = book.byId.get(id);
    if (!e) return { nodes: [h("div", { class: "inhalt pad" }, empty("Zu diesem Namen gibt es noch keinen Eintrag. Vielleicht ist er versiegelt."))] };
    const cls = formClass(book, e);
    const holder = e.holder && book.byId.get(e.holder);
    const carried = book.entries.filter((x) => x.holder === e.id);
    // What holds here stands in a section of its own, together with what holds in the places around.
    const facts = e.facts.filter((f) => (f.known || book.full) && !f.holds);
    const norms = e.unwritten ? null : normsSection(book, e);
    // The window's header names the kind already; under the name stands how things are with it.
    const rank = [e.figure && term("Deine Figur", wordTip("figure")), !e.known && term("versiegelt", wordTip("sealed")), ...e.states.map((x) => term(x.name, stateTip(book, x, e)))].filter(Boolean).flatMap((part, i) => (i ? [" · ", part] : [part]));
    // Values the world gave headings stand as a sheet; without headings they stay a plain list.
    const sheet = e.unwritten ? null : sheetOf(book, e);
    const valueRows = [
      ...(sheet ? [] : [...e.values.filter((v) => v.core), ...e.values.filter((v) => !v.core)]).map((v) => h("div", { class: `zeile ${v.sealed ? "sealed" : ""}` }, h("dt", {}, term(v.name, traitTip(book, v.trait, { value: v, entry: e }))), h("dd", {}, valueShown(v), v.sealed && sealedMark()))),
      ...e.props.filter((p) => p.known || book.full).map((p) => h("div", { class: `zeile ${p.known ? "" : "sealed"}` }, h("dt", {}, p.name), h("dd", {}, rich(book, p.text), !p.known && sealedMark()))),
      e.count != null && h("div", { class: "zeile" }, h("dt", {}, "Anzahl"), h("dd", {}, String(e.count))),
      holder && h("div", { class: "zeile" }, h("dt", {}, holder.id === book.figure?.id ? (e.worn ? "Angelegt" : "Im Gepäck") : "Bei"), h("dd", {}, link(book, holder))),
      carried.length > 0 && h("div", { class: "zeile" }, h("dt", {}, "Trägt"), h("dd", {}, carried.flatMap((x, i) => (i ? [", ", link(book, x)] : [link(book, x)])))),
    ].filter(Boolean);
    // What belongs to a teaching: what one can do with it, as far as the figure knows.
    const taught = formOf(book, e) === "craft" ? abilitiesOfCraft(book, e).filter((a) => a.known || book.full) : [];
    const fabric = [
      norms,
      wordingSection(book, e),
      ...hereSections(book, e),
      ...tieSections(book, e),
      taught.length > 0 && h("div", { class: "bande" }, h("h3", {}, "Was man damit kann"), abilityList(book, taught)),
    ].filter(Boolean);
    const body = e.unwritten
      ? [h("p", { class: "zeile block" }, "Von diesem Eintrag ist die Rede, aber er ist noch nicht ausgeschrieben. Das geschieht, sobald das Spiel in seine Nähe kommt.")]
      : [sheet && h("div", { class: "bogen" }, sheet.sections,
          e.states.length > 0 && h("section", { class: "bogen-teil" }, h("h3", {}, h("span", {}, "Zustände")), e.states.map((x) => stateCard(book, x, e))),
          e.abilities.length > 0 && h("section", { class: "bogen-teil" }, h("h3", {}, h("span", {}, "Können")), h("div", { class: "karten" }, abilityList(book, e.abilities, e)))),
        h("div", { class: "spalten" },
          valueRows.length > 0 && h("dl", {}, valueRows),
          !sheet && e.states.length > 0 && h("div", {}, h("h3", {}, "Zustand"), e.states.map((x) => stateCard(book, x, e))),
          !sheet && e.abilities.length > 0 && h("div", {}, h("h3", {}, "Können"), abilityList(book, e.abilities, e)),
          (facts.length > 0 || e.open.length > 0 || !norms) && h("div", {}, h("h3", {}, book.full ? "Was wahr ist" : "Bekannt"),
            facts.length ? facts.map((f) => h("p", { class: `zeile block ${f.known ? "" : "sealed"}` }, rich(book, f.text), " ", sourceOf(book, f),
              f.status === "open" && mark(STATUS.open.label, "open"),
              !f.known && sealedMark())) : h("p", { class: "zeile block leise" }, "Noch nichts Sicheres."),
            e.open.map((q) => h("p", { class: "zeile block" }, h("strong", {}, "Offen: "), q))),
          ...fabric,
          e.history.length > 0 && h("div", {}, h("h3", {}, "Verlauf"), e.history.map((x) => h("p", { class: `zeile ${x.known ? "" : "sealed"}` }, h("span", { class: "leise when" }, when(book, x.unit)), h("span", {}, rich(book, x.text)))))),
        counted(book) && totalCount(e) > 0 && h("div", { class: "known-bar" }, pips(knownCount(e), totalCount(e), cls), h("span", { class: "leise" }, `${knownCount(e)} von ${totalCount(e)} bekannt`))];
    return { nodes: [h("div", { class: "inhalt" }, h("div", { class: `pad eintrag ${e.known ? "" : "sealed"}` },
      h("div", { class: "entry-head" }, glyph(iconOf(book, e), `big ${cls}`), h("div", {}, h("h1", { class: cls }, e.name), rank.length > 0 && h("p", { class: "rank" }, rank)), sheet?.head),
      !e.unwritten && whereLine(book, e), !e.unwritten && whenLine(book, e),
      e.summary && h("p", { class: "tx" }, rich(book, e.summary)),
      formOf(book, e) === "place" && placeActs(book, e),
      body))] };
  }

  // ---- Pack, tasks, chronicle ----------------------------------------------------------------

  function packView() {
    const book = ctx.book();
    const things = packOf(book);
    if (!things.length) return { nodes: [h("div", { class: "inhalt pad" }, empty(book.game ? "Du trägst nichts bei dir." : "Noch trägst du nichts. Das Gepäck füllt sich im Spiel."))] };
    things.sort((a, b) => Number(b.worn) - Number(a.worn));
    const side = (e) => [e.worn && "angelegt", ...e.values.slice(0, 2).map((v) => `${v.name} ${amountOf(v)}`), ...e.states.map((x) => x.name)];
    return { nodes: [h("div", { class: "inhalt" }, h("div", { class: "liste" }, things.map((e) => h("div", { class: "stueck" },
      glyph(iconOf(book, e), formClass(book, e)),
      h("div", {}, h("button", { type: "button", class: `name ${formClass(book, e)}`, "data-e": e.id }, h("strong", {}, e.name, e.count != null && h("span", { class: "anzahl" }, ` × ${e.count}`))), ctx.isNew(e.id) && [" ", freshMark()], e.summary && h("p", {}, rich(book, e.summary))),
      h("span", { class: "leise side" }, side(e).flatMap((t, i) => (i ? [h("br"), t] : [t])))))))] };
  }

  function tasksView() {
    const book = ctx.book();
    const threads = book.threads.filter((t) => t.known || book.full);
    const questions = book.entries.filter((e) => e.open.length && (e.known || book.full));
    const news = ctx.news();
    const out = [];
    const works = book.works.filter((w) => w.known || book.full);
    const open = works.filter((w) => !w.done), over = works.filter((w) => w.done);
    const threats = open.filter((w) => w.kind === "threat"), plans = open.filter((w) => w.kind !== "threat");
    if (threats.length) out.push(h("h3", {}, term("Es spitzt sich zu", wordTip("threat"))), ...threats.map((w) => workCard(book, w)));
    if (plans.length) out.push(h("h3", {}, term("Im Gang", wordTip("work"))), ...plans.map((w) => workCard(book, w)));
    // What the figure owes and what it is owed, with the deadlines that run.
    const dues = book.figure ? book.ties.filter((t) => t.sort === "due" && (t.known || book.full) && (t.a === book.figure.id || t.b === book.figure.id)) : [];
    if (dues.length) {
      out.push(h("h3", {}, term("Schulden und Versprechen", wordTip("tie-due"))));
      // What runs out first stands first; what the figure owes before what it is owed.
      const sides = [["Du schuldest oder hast zugesagt", dues.filter((t) => t.a === book.figure.id), true], ["Dir steht zu", dues.filter((t) => t.a !== book.figure.id), false]];
      for (const [title, list, mine] of sides) {
        if (!list.length) continue;
        out.push(h("h4", { class: "unter" }, title));
        for (const t of list.sort((a, b) => (a.left ?? Infinity) - (b.left ?? Infinity))) {
          const other = book.byId.get(mine ? t.b : t.a);
          if (!other) continue;
          // The tie's own word is told from the one who owes: said only where it is someone else, or where nothing else says what it is.
          const word = t.word && t.word !== "schuldet" && (!mine || (!t.text && t.amount == null)) ? h("span", { class: "leise" }, t.text || t.amount != null ? `${t.word}:` : t.word) : null;
          out.push(h("p", { class: `zeile band schuld ${t.known ? "" : "sealed"}` },
            h("span", { class: "wer" }, h("span", { class: "leise" }, mine ? "an " : "von "), glyph(iconOf(book, other), `klein ${formClass(book, other)}`), link(book, other)),
            h("span", { class: "was" }, [word, ...sumParts(book, t), t.text && h("span", { class: "plain" }, rich(book, t.text)), !t.known && sealedMark()].filter(Boolean).flatMap((part, i) => (i ? [" ", part] : [part])))));
        }
      }
    }
    if ((works.length || dues.length) && threads.length) out.push(h("h3", {}, "Offene Fragen dieser Geschichte"));
    for (const t of threads) {
      out.push(h("div", { class: `thread ${t.known ? "" : "sealed"} ${t.closed ? "closed" : ""}` },
        h("h3", {}, line(t.closed ? LINES.check : LINES.ring, t.closed ? "w" : "leise"), h("span", {}, t.title), news.threads.includes(t.id) && freshMark(), !t.known && sealedMark(), t.closed && h("span", { class: "mark" }, "abgeschlossen")),
        t.question && h("p", { class: "question" }, t.question),
        t.stakes && h("p", { class: "tx" }, rich(book, t.stakes)),
        typeof t.closed === "object" && t.closed?.text && h("p", { class: "tx" }, rich(book, t.closed.text)),
        t.clues.filter((c) => c.known || book.full).length > 0 && h("div", { class: "spuren" }, h("h4", {}, term("Spuren", wordTip("clues"))),
          h("ul", {}, t.clues.filter((c) => c.known || book.full).map((c) => h("li", { class: c.known ? "" : "sealed" }, rich(book, c.text), !c.known && [" ", sealedMark()])))),
        Array.isArray(t.ends) && t.ends.length > 0 && h("ol", { class: "ends" }, t.ends.map((end) => h("li", {}, end)))));
    }
    if (questions.length) {
      out.push(h("h3", {}, "Offene Fragen aus dem Kodex"));
      for (const e of questions) for (const q of e.open) out.push(h("p", { class: "zeile block" }, q, " ", link(book, e)));
    }
    if (over.length) out.push(h("h3", {}, "Abgeschlossen und eingetreten"), ...over.map((w) => workCard(book, w)));
    if (!out.length) out.push(empty("Noch ist nichts offen. Aufgaben ergeben sich aus dem, was du erfährst."));
    if (tells(book) && book.sealed.threads > 0) out.push(h("p", { class: "leise sealed-line" }, line(LINES.seal), `${plural(book.sealed.threads, "weiterer Faden ist", "weitere Fäden sind")} versiegelt: Fragen, von denen du noch nichts ahnst.`));
    return { nodes: [h("div", { class: "inhalt pad tasks" }, out)] };
  }

  /** A condition: what it is called, what it does, and what ends it. */
  /** What an entry can do, the active before the passive. Without an entry: what this world has to learn. */
  function abilityList(book, list, e = null) {
    const card = (a) => {
      const off = e ? spent(e, a) : "";
      return h("div", { class: `state ability ${a.mode} ${off ? "spent" : ""}` },
        h("p", { class: "state-head" }, signOf(a) && glyph(signOf(a), "klein zeichen"), h("strong", {}, term(a.name, abilityTip(book, a, e))), h("span", { class: "leise" }, [a.mode === "passive" ? "passiv" : "aktiv", off].filter(Boolean).join(", ")),
          a.uses && a.uses.left != null && [h("span", { class: "pips", "aria-hidden": "true" }, Array.from({ length: Math.min(a.uses.max, 12) }, (_, i) => h("i", { class: i < a.uses.left ? "on" : "" }))), h("span", { class: "leise uses" }, `${a.uses.left} von ${a.uses.max}`)]),
        a.text && h("p", {}, rich(book, a.text)),
        a.when && h("p", {}, h("span", { class: "leise" }, "Wann: "), rich(book, a.when)),
        a.cost && h("p", {}, h("span", { class: "leise" }, "Kostet: "), `${a.cost.amount} `, term(a.cost.name, traitTip(book, a.cost.trait))),
        a.price && h("p", {}, h("span", { class: "leise" }, "Preis: "), rich(book, a.price)),
        a.needs.length > 0 && h("p", {}, term("Braucht", wordTip("needs"), "leise"), h("span", { class: "leise" }, ": "), a.needs.flatMap((n, i) => (i ? ["; ", rich(book, n)] : [rich(book, n)]))),
        a.uses && a.uses.per && h("p", {}, h("span", { class: "leise" }, "Einsätze kommen zurück: "), rich(book, a.uses.per)),
        a.who && h("p", {}, h("span", { class: "leise" }, "Wer es hat: "), rich(book, a.who)));
    };
    return [...list.filter((a) => a.mode === "active"), ...list.filter((a) => a.mode !== "active")].map(card);
  }

  function stateCard(book, x, e) {
    return h("div", { class: `state ${x.tone}` },
      h("p", { class: "state-head" }, signOf(x) && glyph(signOf(x), "klein zeichen"), h("strong", {}, x.name), term(`${TONES[x.tone]}, ${GRADES[x.grade - 1]}`, stateTip(book, x, e), "leise"),
        h("span", { class: "pips", "aria-hidden": "true" }, [1, 2, 3].map((n) => h("i", { class: n <= x.grade ? "on" : "" })))),
      x.text && h("p", {}, rich(book, x.text)),
      x.effect && h("p", {}, h("span", { class: "leise" }, "Wirkt: "), rich(book, x.effect)),
      x.until && h("p", {}, h("span", { class: "leise" }, "Endet: "), rich(book, x.until)));
  }

  /** An earlier figure of this world: how long it lasted and how it ended. */
  function annalEl(book, a) {
    const t = a.tally || {};
    const span = a.from != null && a.until != null ? (a.from === a.until ? when(book, a.from) : `${when(book, a.from)} bis ${when(book, a.until)}`) : "";
    const found = [t.turns != null && plural(t.turns, "Zug", "Züge"), t.places != null && plural(t.places, "Ort", "Orte"), t.entries?.of > 0 && (counted(book) ? `${t.entries.known} von ${t.entries.of} Einträgen` : `${plural(t.entries.known, "Eintrag", "Einträge")} gefunden`)].filter(Boolean).join(", ");
    return h("div", { class: "annal" },
      h("p", { class: "state-head" }, h("strong", {}, a.name || "Eine Figur ohne Namen"), h("span", { class: "leise" }, [span, ENDS[a.kind] || ENDS.done].filter(Boolean).join(" · "))),
      a.end && h("p", {}, rich(book, a.end)),
      found && h("p", { class: "leise" }, found));
  }

  function chronicleView() {
    const book = ctx.book();
    const events = book.events.filter((ev) => ev.known || book.full);
    const coming = events.filter((ev) => !ev.done).sort((a, b) => a.when - b.when);
    const news = ctx.news();
    const lines = book.game?.chronicle || [];
    const past = [
      ...lines.map((c, i) => ({ unit: c.unit, order: i, text: c.text, fresh: i >= lines.length - news.lines })),
      ...events.filter((ev) => ev.done).map((ev) => ({ unit: ev.done.unit ?? ev.when, order: -1, title: ev.title, text: ev.text, fresh: news.events.includes(ev.id) })),
    ].sort((a, b) => (b.unit ?? 0) - (a.unit ?? 0) || b.order - a.order);
    const out = [];
    if (book.conditions.length) out.push(h("h3", {}, term("Was gerade überall gilt", wordTip("condition"))), ...book.conditions.map((x) => stateCard(book, x, null)));
    if (coming.length) {
      out.push(h("h3", {}, "Was kommt"));
      for (const ev of coming) out.push(h("p", { class: `zeile ${ev.known ? "" : "sealed"}` }, h("span", { class: "leise when" }, when(book, ev.when)),
        h("span", {}, h("strong", {}, ev.title), news.events.includes(ev.id) && [" ", freshMark()], ev.status === "scheduled" && mark(STATUS.scheduled.label, "scheduled"), !ev.known && sealedMark(), h("br"), rich(book, ev.text))));
    }
    if (past.length) {
      out.push(h("h3", {}, "Was geschah"));
      for (const x of past) out.push(h("p", { class: "zeile" }, h("span", { class: "leise when" }, when(book, x.unit)), h("span", {}, x.title && [h("strong", {}, x.title), h("br")], rich(book, x.text), x.fresh && [" ", freshMark()])));
    }
    const before = pastOf(book);
    if (before.length) {
      out.push(h("h3", {}, term("Was vorher war", wordTip("past"))));
      for (const e of before) out.push(h("p", { class: `zeile ${e.known ? "" : "sealed"}` }, h("span", { class: "leise when" }, e.when || agoWords(e.ago)),
        h("span", {}, link(book, e), !e.known && sealedMark(), e.summary && [h("br"), rich(book, e.summary)])));
    }
    if (!out.length) out.push(empty("Noch ist nichts geschehen. Hier steht, was du erlebst und was angekündigt ist."));
    if (book.annals.length) out.push(h("h3", {}, "Frühere Figuren"), ...book.annals.map((a) => annalEl(book, a)));
    if (tells(book) && book.sealed.events > 0) out.push(h("p", { class: "leise sealed-line" }, line(LINES.seal), `${plural(book.sealed.events, "weiteres Ereignis ist", "weitere Ereignisse sind")} versiegelt. Sie geschehen trotzdem.`));
    return { nodes: [h("div", { class: "inhalt pad chronicle" }, out)] };
  }

  // ---- The world's title page ----------------------------------------------------------------

  function worldView() {
    const book = ctx.book();
    const p = book.premise || {};
    const game = book.game;
    const row = (name, value) => value && h("div", { class: "zeile" }, h("dt", {}, name), h("dd", {}, value));
    const label = (list, id) => list.find((x) => x.id === id)?.label;
    const kinds = [...book.kinds.values()].map((k) => ({ k, n: book.entries.filter((e) => e.kind === k.id && e.known).length })).filter((x) => x.n > 0 || book.full);
    const sealed = book.sealed;
    const sealedItem = (n, one, many) => n > 0 && h("span", {}, h("b", {}, String(n)), ` ${n === 1 ? one : many}`);
    const sealedList = [sealedItem(sealed.secrets, "Geheimnis", "Geheimnisse"), sealedItem(sealed.entries, "Eintrag", "Einträge"), sealedItem(sealed.facts, "Tatsache", "Tatsachen"), sealedItem(sealed.events, "Ereignis", "Ereignisse"), sealedItem(sealed.threads, "Faden", "Fäden"), sealedItem(sealed.rules, "Regel", "Regeln"), sealedItem(sealed.abilities, "Können", "Können")].filter(Boolean);
    const seed = book.world.seed || {};
    const all = book.preview === "alles";
    // A commission written out from a few words shows as those words; the whole text opens on request.
    const long = !!seed.text && (!!seed.idea || seed.text.length > 400);
    const words = long ? seed.idea : seed.text;
    const origins = [words && `«${words}»`, ...(seed.ingredients || []).map((i) => i.text)].filter(Boolean);
    const wished = (seed.settings || []).map((x) => `${x.label}: ${x.value}`);
    return { nodes: [h("div", { class: "inhalt" }, h("div", { class: "pad eintrag world" },
      h("h1", {}, p.title || "Eine Welt ohne Namen"),
      // Who wants to know little reads a glimpse without names where the world has one; the long text opens on request.
      (all ? p.tagline : p.glimpse || p.tagline) && h("p", { class: "rank" }, all ? p.tagline : p.glimpse || p.tagline),
      upgradeBlock(book, ctx),
      p.pitch && (all || ctx.blurb?.()
        ? [paragraphs(p.pitch, (t) => rich(book, t)), !all && h("p", {}, h("button", { type: "button", class: "knopf small", onclick: () => ctx.setBlurb(false) }, "Klappentext zuklappen"))]
        : h("p", { class: "blurb" }, h("button", { type: "button", class: "knopf small", onclick: () => ctx.setBlurb(true) }, "Klappentext lesen"), h("span", { class: "leise" }, " Er verrät mehr über die Welt, als eine fremde Figur am Anfang weiss."))),
      h("dl", {},
        row("Raum", p.scale?.space), row("Zeit", p.scale?.time),
        row("Spielweise", PLAY_WORDS[seed.play] || PLAY_WORDS.free),
        game && row(term("Vorwissen", wordTip("knowledge")), label(KNOWLEDGE, game.knowledge)), game && row(term("Härte", wordTip("difficulty")), label(DIFFICULTY, game.difficulty)),
        // What drives the world is for checking only: the player finds it out by playing.
        book.full && row(p.pressure?.name || "Druck", p.pressure?.text), book.full && row("Ton", typeof p.tone === "string" ? p.tone : null)),
      leadBlock(book),
      styleBlock(book),
      book.abilities.length > 0 && [h("h3", {}, "Können dieser Welt"), h("p", { class: "leise" }, "Was es in dieser Welt zu können gibt, soweit deine Figur davon weiss."), abilityList(book, book.abilities)],
      book.rules.length > 0 && [h("h3", {}, "Regeln"), book.rules.map((r) => h("div", { class: `rule ${r.known ? "" : "sealed"} ${r.status && r.status !== "active" ? "off" : ""}` },
        h("p", { class: "rule-name" }, h("strong", {}, term(r.name, ruleTip(book, r.id))), r.status === "suspended" && h("span", { class: "mark" }, "ausgesetzt"), r.status === "retired" && h("span", { class: "mark" }, "gilt nicht mehr"), !r.known && sealedMark()),
        r.when && h("p", {}, h("span", { class: "leise" }, "Wann: "), r.when),
        r.how && h("p", {}, h("span", { class: "leise" }, "Wie: "), r.how),
        r.outcomes.length > 0 && h("ul", {}, r.outcomes.map((o) => h("li", {}, typeof o === "string" ? o : o?.text || "")))))],
      tells(book) && sealed.rules > 0 && h("p", { class: "leise sealed-line" }, line(LINES.seal), `${plural(sealed.rules, "weitere Regel zeigt", "weitere Regeln zeigen")} sich erst im Spiel.`),
      book.traits.length > 0 && [h("h3", {}, "Werte dieser Welt"), h("dl", {}, book.traits.map((t) => h("div", { class: "zeile" }, h("dt", {}, term(t.name, traitTip(book, t.id))), h("dd", {}, h("span", { class: "leise" }, [TRAIT_FORMS[t.form], t.form !== "merkmal" && t.max != null && `${t.min ?? 0} bis ${t.max}`].filter(Boolean).join(", ")), t.text && [h("br"), h("span", { class: "plain" }, t.text)]))))],
      kinds.length > 0 && [h("h3", {}, "Was dieser Kodex führt"), h("div", { class: "kinds" }, kinds.map(({ k, n }) => h("div", { class: "stueck" }, glyph(k.icon, formClass(book, { kind: k.id })), h("div", {}, term(h("strong", {}, k.plural || k.name), kindTip(book, k.id), formClass(book, { kind: k.id })), h("span", { class: "leise" }, ` ${n} bekannt`), k.text && h("p", {}, k.text)))))],
      // How much is still sealed is said only on request: a player may want to meet the world without knowing its size.
      !book.full && [h("h3", {}, term("Noch versiegelt", wordTip("sealed"))),
        all && (sealedList.length > 0 ? h("p", { class: "sealed-tally" }, sealedList) : h("p", {}, "Nichts mehr.")),
        h("p", { class: "leise" }, all
          ? "All das ist schon geschrieben und wahr. Es wartet darauf, dass du es findest, und es geschieht, ob du hinsiehst oder nicht."
          : "Was noch verborgen ist, ist schon geschrieben und wahr, und es geschieht, ob du hinsiehst oder nicht. Wie viel es ist, bleibt ungezählt, bis du es wissen willst."),
        h("h4", {}, PREVIEW_NAME), previewField(book.preview, (value) => ctx.setPreview?.(value))],
      (origins.length > 0 || long || wished.length > 0) && [h("h3", {}, "Entstanden aus"),
        origins.length > 0 && h("p", { class: "leise" }, origins.join(" · ")),
        wished.length > 0 && h("p", { class: "leise fine" }, `Vorgaben: ${wished.join(" · ")}`),
        long && h("details", { class: "option-more" }, h("summary", {}, "Den Auftrag an den Weltenbauer lesen"), seed.text.split(/\n{2,}/).map((t) => h("p", { class: "pick-text" }, t)))],
      h("p", { class: "entry-act" }, h("button", { type: "button", class: "knopf", onclick: () => ctx.trash() }, "Welt weglegen"))))] };
  }

  function truthView() {
    const book = ctx.book();
    const truth = book.truth;
    if (!book.full || !truth) return { nodes: [h("div", { class: "inhalt pad" }, empty("Versiegelt."))] };
    return { nodes: [h("div", { class: "inhalt" }, h("div", { class: "pad eintrag" },
      h("h1", {}, "Die Wahrheit"),
      h("p", { class: "rank" }, "Was wirklich vor sich geht. Daran misst der Erzähler jede Szene."),
      paragraphs(truth.backstory, (t) => rich(book, t)),
      h("h3", {}, "Geheimnisse und ihre Spuren"),
      (truth.secrets || []).map((x) => h("div", { class: "rule" }, h("p", { class: "tx" }, rich(book, x.text)), h("ul", {}, (x.clues || []).map((c) => h("li", {}, rich(book, c))))))))] };
  }

  // ---- Describing and filling ------------------------------------------------------------------

  function describe(id) {
    const book = ctx.book();
    const [type, rest] = [id.split(":")[0], id.slice(id.indexOf(":") + 1)];
    if (type === "geschichte") {
      const clock = book.game?.clock;
      // What holds everywhere stands beside the time: weather, season, war.
      const holds = book.conditions.map((x) => x.name).join(" · ");
      return { title: book.premise?.title || "Geschichte", note: clock ? `${clock.label}${clock.now ? ` · ${clock.now}` : ""}${holds ? ` · ${holds}` : ""}` : "", noteTip: clock ? clockTip(book) : null };
    }
    if (type === "figur") return book.figure ? { title: book.figure.name, head: "Deine Figur", headTip: wordTip("figure") } : { title: "Figur" };
    if (type === "eintrag") {
      const e = book.byId.get(rest);
      // The name stands large in the window itself, so the header names the kind only.
      return e ? { title: e.name, head: kindName(book, e), headTip: e.unwritten ? wordTip("mentioned") : book.kinds.has(e.kind) ? kindTip(book, e.kind) : null } : { title: "Eintrag" };
    }
    return { title: TITLES[type] || id };
  }

  function content(id) {
    const [type, rest] = [id.split(":")[0], id.slice(id.indexOf(":") + 1)];
    if (type in LIST_FORM) return listView(type);
    if (type === "eintrag") return entryView(rest);
    if (type === "figur") return entryView(ctx.book().figure?.id);
    if (type === "gepaeck") return packView();
    if (type === "aufgaben") return tasksView();
    if (type === "chronik") return chronicleView();
    if (type === "welt") return worldView();
    if (type === "wahrheit") return truthView();
    if (type === "ansicht") return viewSettings(ctx);
    return { nodes: [h("div", { class: "inhalt pad" }, empty("Dieses Fenster gibt es nicht."))] };
  }

  const exists = (id) => {
    const type = id.split(":")[0];
    if (type === "eintrag") return ctx.book().byId.has(id.slice(8));
    if (type === "wahrheit") return ctx.book().full;
    if (type === "figur") return !!ctx.book().figure;
    return type === "karte" || type in TITLES;
  };

  return { describe, content, exists };
}

const SIZE_NAMES = Object.fromEntries(PLACE_SIZES);
const UPGRADE_WORDS = { places: ["Ort eingeordnet", "Orte eingeordnet"], where: ["Aufenthalt", "Aufenthalte"], props: ["Steckbrief", "Steckbriefe"], ties: ["Verbindung", "Verbindungen"], entries: ["Eintrag zur Vorgeschichte", "Einträge zur Vorgeschichte"], traits: ["Wert mit Überschrift", "Werte mit Überschrift"] };
const addedWords = (added) => Object.entries(UPGRADE_WORDS).filter(([key]) => added?.[key] > 0).map(([key, [one, many]]) => `${added[key]} ${added[key] === 1 ? one : many}`).join(", ");
/** Worlds being brought up to date right now, so that a redrawn window still shows it. */
const upgrading = new Set();

/**
 * A world written before the Kodex learnt something new plays on as it is. Here its player can have it
 * brought up to the newest level, and reads what earlier upgrades added.
 */
function upgradeBlock(book, ctx, where = "welt") {
  const done = (book.world.upgrades || []).filter((u) => addedWords(u.added));
  const past = done.length > 0 && h("p", { class: "leise fine" }, done.map((u) => `Nachgeführt am ${new Date(u.at).toLocaleDateString("de-CH")}: ${addedWords(u.added)}.`).join(" "));
  if (!book.world.upgradable) return where === "ansicht" && past ? [h("h3", {}, "Stand dieser Welt"), h("p", {}, "Diese Welt ist auf dem neuesten Stand."), past] : null;
  const status = h("span", { class: "leise", role: "status" });
  const button = h("button", { type: "button", class: "knopf haupt" }, "Auf den neuesten Stand bringen");
  const busy = (on) => { button.disabled = on; button.classList.toggle("wartet", on); if (on) status.textContent = "Der Weltenbauer liest die Welt und trägt nach. Das dauert ein bis drei Minuten; du kannst das Fenster offen lassen."; };
  const run = async () => {
    upgrading.add(book.id);
    busy(true);
    try {
      const answer = await upgradeWorld(book.id);
      upgrading.delete(book.id);
      await ctx.reload?.();
      ctx.say?.(answer.words ? `Nachgeführt: ${answer.words}.` : "Die Welt ist auf dem neuesten Stand.");
    } catch (err) {
      upgrading.delete(book.id);
      busy(false);
      status.textContent = err?.code === "busy" ? "Gerade wird erzählt oder geschrieben. Versuch es nach diesem Zug noch einmal." : `Das hat nicht geklappt: ${explain(err)} Die Welt ist unverändert.`;
    }
  };
  button.addEventListener("click", run);
  if (upgrading.has(book.id)) busy(true);
  return [h("div", { class: "hinweis stand-alt" },
    h("div", {},
      h("strong", {}, "Diese Welt ist auf einem älteren Stand."),
      h("p", {}, "Sie wurde geschrieben, bevor der Kodex Lage, Aufenthalt, Verbindungen, Steckbriefe und Vorgeschichte führen konnte. Du kannst so weiterspielen. Bringst du sie auf den neuesten Stand, liest der Weltenbauer sie einmal ganz, mit allem, was du erspielt hast, und trägt nach, was in ihren Texten schon steckt."),
      h("p", { class: "leise fine" }, "Nichts Geschriebenes wird geändert, dein Spielstand bleibt. Der alte Stand wird als Kopie neben den Spielstand gelegt. Kostet eine grössere Anfrage an Claude, etwa so viel wie zwei bis drei Züge. Der Erzähler liest danach bei jedem Zug etwas mehr."),
      h("div", { class: "reihe" }, button, status), past))];
}

/** How strongly the narrator leads from now on, from an open world to a storyline. */
function leadBlock(book) {
  if (book.full) return null;
  const status = h("span", { class: "leise", role: "status" });
  const asked = LEADS.find((l) => l.id === book.world.seed?.lead);
  let saved = book.world.lead || "";
  const field = leadField(saved, { open: "Offen gelassen: Der Erzähler führt so, wie die Welt geschrieben ist.", onChange: async (lead) => {
    status.textContent = "";
    try {
      const answer = await saveLead(book.id, lead);
      saved = book.world.lead = typeof answer?.lead === "string" ? answer.lead : lead;
      status.textContent = "Übernommen. Gilt ab dem nächsten Zug.";
    } catch (err) {
      status.textContent = err?.code === "busy" || err?.status === 409 ? "Gerade wird erzählt. Versuch es nach diesem Zug noch einmal." : "Das hat nicht geklappt. Die Führung bleibt, wie sie war.";
    }
  } });
  return [h("h3", {}, "Führung"), h("div", { class: "field" },
    h("p", { class: "leise fine" }, "Wie frei oder geführt erzählt wird. Die geschriebene Geschichte der Welt ändert sich nicht, nur wie stark der Erzähler dich an sie heranführt."),
    field.el, status,
    asked && asked.id !== saved && h("p", { class: "leise fine" }, `Beim Schreiben der Welt gewünscht: «${asked.label}».`))];
}

/** How the world is told from now on: the wish shows and can be changed. */
function styleBlock(book, where = "welt") {
  if (book.full) return null;
  const field = styleField(`style-${where}-${book.id}`, book.world.style || "");
  const asked = typeof book.world.seed?.style === "string" ? book.world.seed.style.trim() : "";
  const status = h("span", { class: "leise", role: "status" });
  const save = async () => {
    try {
      const answer = await saveStyle(book.id, field.read());
      book.world.style = typeof answer?.style === "string" ? answer.style : field.read();
      status.textContent = book.world.style ? "Übernommen. Gilt ab dem nächsten Zug." : "Übernommen. Es gilt wieder der eigene Ton der Welt.";
    } catch (err) {
      status.textContent = err?.code === "busy" || err?.status === 409 ? "Gerade wird erzählt. Versuch es nach diesem Zug noch einmal." : "Das hat nicht geklappt. Der Stil bleibt, wie er war.";
    }
  };
  return [h("h3", {}, "Erzählstil"), h("div", { class: "field style-field" },
    h("label", { for: field.input.id }, "Wie soll erzählt werden? Leer heisst: im eigenen Ton dieser Welt."), field.input, field.chips,
    h("div", { class: "reihe" }, h("button", { type: "button", class: "knopf", onclick: save }, "Übernehmen"), status),
    asked && asked !== (book.world.style || "") && h("p", { class: "leise fine" }, `Beim Schreiben der Welt gewünscht: «${asked}».`),
    h("p", { class: "leise fine" }, `Gilt ab dem nächsten Zug. Was schon geschrieben ist, bleibt, wie es geschrieben ist. ${STYLE_NOTE}`))];
}

// ---- Ansicht: themes, layouts, text size -------------------------------------------------------

/**
 * The view settings. Inside a world `ctx` brings the world's own choices (`plan`, `theme`,
 * `landscape`, `curtain`); in the library only text size and the general theme are offered.
 */
/** What the kinds in the book of what was missing mean. */
const WISH_KINDS = {
  op: "Folge, die das Spiel nicht kennt",
  ask: "Frage an den Tisch, die nicht gestellt werden konnte",
  refused: "Folge, die abgelehnt wurde",
  unread: "Zeile, die nicht gelesen werden konnte",
  show: "Darstellung, die der Seite fehlt",
  look: "Eigenes Aussehen einer Regel, das fehlt",
};

/** The book of what was missing: what the narrator reached for and the game did not have. To read and to copy, not to edit. */
function missingBook() {
  const body = h("div", { class: "missing" });
  const say = h("span", { class: "leise", role: "status" });
  let text = "";
  const copy = h("button", { type: "button", class: "knopf", hidden: true, onclick: async () => {
    try { await navigator.clipboard.writeText(`Kodex: Was dem Spiel fehlte\n\n${text}`); say.textContent = "Kopiert. Du kannst die Liste jetzt in einen Chat einfügen."; } catch { say.textContent = "Kopieren ging nicht. Markiere die Liste und kopiere sie von Hand."; }
  } }, "Liste kopieren");
  async function load() {
    body.replaceChildren(h("p", { class: "leise" }, "Wird geladen …"));
    try {
      // What an earlier version noted although the page had it (the dice) is not shown as missing.
      const wishes = ((await api("/api/wishes")).wishes || []).filter((w) => w.kind !== "look" || lacksLook(w.name));
      const kinds = [...Object.keys(WISH_KINDS), ...new Set(wishes.map((w) => w.kind).filter((k) => !WISH_KINDS[k]))];
      const groups = kinds.map((kind) => ({ name: WISH_KINDS[kind] || kind, list: wishes.filter((w) => w.kind === kind).sort((a, b) => (b.count || 0) - (a.count || 0)) })).filter((g) => g.list.length);
      const tail = (w) => `${w.rule ? ` (Regel: ${w.rule})` : ""}${w.text ? `: ${w.text}` : ""}`;
      text = groups.map((g) => `${g.name}\n${g.list.map((w) => `- ${w.count || 1}× ${w.name}${tail(w)}`).join("\n")}`).join("\n\n");
      body.replaceChildren(...(groups.length
        ? groups.map((g) => h("div", {}, h("h4", {}, g.name), h("ul", {}, g.list.map((w) => h("li", {}, h("b", {}, `${w.count || 1}× `), w.name, tail(w) && h("span", { class: "leise" }, tail(w)))))))
        : [h("p", { class: "leise" }, "Noch nichts. Hier steht später, wonach der Erzähler griff und was das Spiel nicht hatte.")]));
      copy.hidden = !groups.length;
    } catch { body.replaceChildren(h("p", { class: "leise" }, "Die Liste konnte nicht geladen werden.")); }
  }
  const details = h("details", { class: "knobs missing-book", ontoggle: () => { if (details.open) load(); } },
    h("summary", {}, h("strong", {}, "Was dem Spiel fehlte"), h("span", { class: "leise" }, " wonach der Erzähler griff und was es noch nicht gibt")),
    body, h("div", { class: "reihe" }, copy, say));
  return details;
}

export function viewSettings(ctx = {}) {
  const missing = missingBook();
  const box = h("div", { class: "inhalt pad ansicht" });

  function draw() {
    const book = ctx.book?.();
    const inWorld = !!book;
    const suggested = inWorld ? ctx.theme.suggested() : null;
    const chosen = inWorld ? ctx.theme.chosen() : null;
    const groups = [...new Set(KODEX_THEMEN.map((t) => t.gruppe))];
    const pick = (id) => { if (inWorld) ctx.theme.choose(id); else { settings.theme = id; saveSettings(); applySettings(); } draw(); };
    box.replaceChildren(...[
      inWorld && [h("h3", {}, "Anordnung"), h("div", { class: "wahlen plans" }, Object.entries(PLANS).map(([key, plan]) => h("button", { type: "button", class: "knopf plan", onclick: () => ctx.plan(key) },
        s("svg", { viewBox: "0 0 90 46", preserveAspectRatio: "none", "aria-hidden": "true" }, plan.picture.map(([x, y, width, height, main]) => s("rect", { x, y, width, height, class: main ? "h" : null }))), plan.name)))],
      inWorld && leadBlock(book),
      inWorld && styleBlock(book, "ansicht"),
      inWorld && upgradeBlock(book, ctx, "ansicht"),
      inWorld && [h("h3", {}, "Fenster, die das Spiel öffnet"), h("div", { class: "reihe" }, [["ask", "Nur vorschlagen"], ["auto", "Karte und Gepäck öffnen"]].map(([key, name]) => h("button", { type: "button", class: "knopf", "aria-pressed": pressed(settings.open === key), onclick: () => { settings.open = key; saveSettings(); draw(); } }, name))),
        h("p", { class: "leise" }, "Einträge wie Personen öffnet das Spiel nie von selbst: Ein Klick auf den Namen im Text zeigt sie.")],
      h("h3", {}, "Schriftgrösse"),
      h("div", { class: "reihe" }, SIZES.map(([size, name]) => h("button", { type: "button", class: "knopf", "aria-pressed": pressed(settings.size === size), onclick: () => { settings.size = size; saveSettings(); applySettings(); draw(); } }, name))),
      inWorld && [h("h3", {}, "Landschaft der Karte"), h("div", { class: "reihe" }, LANDSCAPES.map(([key, name]) => h("button", { type: "button", class: "knopf", "aria-pressed": pressed(ctx.landscape() === key), onclick: () => { ctx.setLandscape(key); draw(); } }, name))),
        h("p", { class: "leise" }, "Eine andere Landschaft zeichnet die Karte neu und setzt alle Orte um.")],
      h("h3", {}, "Aussehen"),
      h("p", { class: "leise" }, inWorld
        ? (suggested ? [term("Vorschlag der Welt", wordTip("suggestion")), `: ${KODEX_THEMEN.find((t) => t.id === suggested)?.name || suggested}. Du kannst das Aussehen für diese Welt jederzeit ändern.`] : "Was du hier wählst, gilt für diese Welt.")
        : "Gilt für die Bibliothek und für Welten, die kein eigenes Aussehen haben."),
      inWorld && suggested && chosen && chosen !== suggested && h("p", {}, h("button", { type: "button", class: "knopf", onclick: () => pick(null) }, "Zum Vorschlag der Welt zurück")),
      groups.map((group) => [h("h4", {}, group), h("div", { class: "wahlen" }, KODEX_THEMEN.filter((t) => t.gruppe === group).map((t) => h("button", { type: "button", class: "probe", "aria-pressed": pressed(themeNow() === t.id), style: `background:${t.farben[0]};color:${t.farben[1]}`, onclick: () => pick(t.id) },
        h("b", { style: `font-family:${t.schrift}` }, t.name), h("small", {}, t.id === suggested ? `${t.art} · Vorschlag der Welt` : t.art), h("span", {}, t.farben.slice(2).map((f) => h("i", { style: `background:${f}` }))))))]),
      inWorld && [h("h3", {}, PREVIEW_NAME),
        h("p", { class: "leise" }, "Wie viel diese Welt von sich zeigt, bevor deine Figur es erfährt. ", PREVIEW_NOTE, " Was deine Figur kennt, steht immer da."),
        previewField(book.preview, (value) => ctx.setPreview?.(value))],
      inWorld && usageBlock(book),
      inWorld && [h("h3", {}, "Zum Prüfen"),
        h("p", { class: "leise" }, book.full
          ? "Der Vorhang ist offen: Du siehst alles, was in dieser Welt versiegelt ist. Das ist ein Werkzeug zum Prüfen, nicht zum Spielen."
          : "Hinter dem Vorhang steht alles, was in dieser Welt versiegelt ist: Geheimnisse, verborgene Einträge, kommende Ereignisse. Ein Werkzeug zum Prüfen, nicht zum Spielen."),
        h("div", { class: "reihe" },
          h("button", { type: "button", class: "knopf", "aria-pressed": pressed(book.full), onclick: () => ctx.curtain(!book.full) }, line(LINES.eye), book.full ? "Vorhang schliessen" : "Hinter den Vorhang schauen"),
          book.full && h("button", { type: "button", class: "knopf", onclick: () => ctx.open("wahrheit") }, "Die Wahrheit zeigen"))],
      h("h3", {}, "Für die Weiterentwicklung"), missing,
      h("h3", {}, "Verbindung"),
      h("p", {}, h("a", { class: "knopf", href: "test.html" }, "Verbindung zu Claude prüfen")),
    ].flat(Infinity).filter(Boolean));
  }

  draw();
  return { nodes: [box], update: draw };
}
