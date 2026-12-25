// The story window. It cannot be closed. Before a game exists it shows the world's pitch and
// the ways in; afterwards the story so far, what the table asks, and the field for acting.
// It draws what game.js reads from the server and sends what the player does back through it.
// Nothing here can take a step back: there is no undo, no second try and no second roll.

import { explain } from "./api.js";
import { abilityTip, ruleTip, stateTip, traitByName, traitTip, wordTip } from "./explain.js";
import { hint, term } from "./peek.js";
import { amountOf, formClass, formOf, iconOf, linkedEntries, signOf, spent, trailOf } from "./book.js";
import { glyph, h, paragraphs, plural } from "./dom.js";
import { act, answer, continueGame, DIFFICULTY, KNOWLEDGE, loadSheet, startGame } from "./game.js";
import { rich } from "./links.js";
import { plainText } from "./refs.js";
import { CORE, flowMark, sheetOf } from "./sheet.js";
import { noteAsk, showGauges, showMatchBoard, showOptionRolls, showRollAsk, showTable } from "./show.js";
import { speechButton } from "./speech.js";
import { FIGURE_WISHES, wishForm } from "./vorgaben.js";

const OWN = "@own";
const PLAY_WORDS = {
  classic: "Vertraut: Würfel, Eigenschaften, Fertigkeiten und Stufen, angepasst an diese Welt.",
  free: "Eigen: Diese Welt bestimmt ihre Werte und Verfahren selbst.",
};
/** Whether the player shapes the figure with the world's questions first. The first one is the default. */
const SHAPE = [
  { id: "no", label: "Überraschen lassen", text: "Die Erzählung richtet deine Figur aus dem Einstieg ein." },
  { id: "yes", label: "Figur gestalten", text: "Du beantwortest zuerst ein paar Fragen. Sie zu schreiben dauert etwa zwanzig Sekunden." },
];
const ENDINGS = { death: "Deine Figur ist tot", loss: "Verloren", leave: "Abschied", done: "Ende" };
/** What the table says when a question can end the story: the words, and the key of their explanation. */
const FINAL = { death: ["Es geht um dein Leben.", "final-death"], loss: ["Es geht um alles.", "final-loss"] };

/** Puts `wanted` into `box` in order, moving only what is out of place, so running animations go on. */
function sync(box, wanted) {
  wanted.forEach((el, i) => { if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null); });
  while (box.children.length > wanted.length) box.lastElementChild.remove();
}

/**
 * `ctx`: `book()`, `setWorld(world, items)` after a turn, `reload()`, `open(id, opt)`,
 * `showPlace(id)`, `closeGameOpened()`.
 */
export function createStory(ctx) {
  const text = h("div", { class: "text" });
  const rail = h("aside", { class: "rand", "aria-label": "In dieser Szene" });
  // The figure's sheet in small: a column of its own beside the text and the field, where the
  // window has room for it (nebenfigur.css). It stands before them, so that their rules can ask for it.
  const side = h("aside", { class: "nebenfigur", "aria-label": "Deine Figur" });
  const lane = h("div", { class: "lauf" }, text, rail);
  const inner = h("div", { class: "inhalt", tabindex: "-1" }, lane);
  const form = h("form", { class: "eingabe" });
  const field = h("input", { id: "act", type: "text", "aria-label": "Eigene Handlung", autocomplete: "off", maxlength: "2000", placeholder: "Oder etwas ganz anderes: Ich …" });
  const nameField = h("input", { id: "figure-name", type: "text", autocomplete: "off", maxlength: "60", placeholder: "Wie heisst du?" });
  const ownField = h("textarea", { id: "own-role", "aria-label": "Eigener Einstieg", maxlength: "900", rows: "3", placeholder: "Wer bist du in dieser Welt, und wo beginnst du?" });
  // While an answer is written the page shows that it is, and how much there is so far, never
  // the words: strokes stand where the lines will be. The text appears once, finished, with its
  // links, so nobody starts reading something that is about to be set anew.
  const draft = h("div", { class: "tx entwurf", "aria-hidden": "true" });
  function drawDraft() {
    const size = parseFloat(getComputedStyle(draft).fontSize) || 20;
    const perLine = Math.max(20, Math.round((text.clientWidth || 600) / (size * 0.43)));
    const written = plainText((turn?.delta || "").replace(/\[\[[^\]|]*\|?([^\]]*)$/, "$1"));
    const paragraphsSoFar = written.split(/\n\s*\n/).map((part) => part.trim().length).filter(Boolean);
    draft.replaceChildren(...paragraphsSoFar.map((chars) => {
      const rest = (chars % perLine) / perLine;
      const widths = [...Array(Math.floor(chars / perLine)).fill(1), ...(rest > 0.03 ? [rest] : [])];
      return h("div", {}, widths.map((share) => { const stroke = h("i", {}); stroke.style.width = `${Math.round(share * 100)}%`; return stroke; }));
    }));
  }

  const made = new Map(); // what is drawn, by key: { el, book }
  const arrived = new Set(); // items that came in during this turn and are not drawn yet
  const start = { role: undefined, knowledge: KNOWLEDGE[0].id, difficulty: DIFFICULTY[0].id, shape: SHAPE[0].id };
  // What the player fixes about the figure beforehand, all of it optional. The fields keep their words while the page is redrawn.
  const figureWishes = wishForm(FIGURE_WISHES, { prefix: "figur", own: "Etwas anderes" });
  const mic = speechButton(field, (words) => { problem = words; update(); });
  let sheet = null; // the questions for shaping the figure: { key, data, answers }
  let shaping = false; // the questions are on the screen
  let sheetBusy = false; // the questions are being written
  let rollsOpen = null; // whether the player wants to see what an option sets rolling; null: as the width suggests
  let turn = null; // the turn in flight: { sent, fresh, items, delta, busy, state, error }
  let problem = null; // what went wrong last time, shown until the next try
  let another = false; // after an ending: the player is choosing a new figure
  let picked = []; // suggestions marked with Ctrl or Cmd, in the order they were marked: they are sent together
  let pinned = 0; // where the program last scrolled to, to notice the player scrolling away
  let restUntil = 0; // when the dice and cards of the turn in flight have come to rest
  let from = 0; // the first element of the latest turn
  let sideOf = null; // the world the figure beside the story was last drawn from

  const keyOf = (item) => (item.n != null ? `item:${item.n}:${item.t}` : JSON.stringify(item));
  /** Builds once per key. Texts are built again when the world changed, because names may link now. */
  function once(key, build, keep = false) {
    const book = ctx.book();
    const have = made.get(key);
    if (have && (keep || have.book === book)) return have.el;
    const el = build();
    made.set(key, { el, book });
    return el;
  }
  /** A rule the figure knows, by id. */
  const knownRule = (book, id) => (id && book.rules.find((r) => r.id === id && (r.known || book.full))) || null;
  const showCtx = (book) => ({
    worldId: book.id,
    rules: book.rules,
    // Words in a roll that explain themselves: the rule it follows, the values added, the program's own words.
    tip(kind, text, data) {
      if (kind === "rule") { const r = knownRule(book, data?.rule); return r ? term(text, ruleTip(book, r.id)) : text; }
      if (kind === "add") { const t = traitByName(book, data?.label); return t ? term(text, traitTip(book, t.id)) : text; }
      return kind === "word" ? term(text, wordTip(data)) : text;
    },
  });
  const starting = (book) => !book.game || (book.game.over && another);

  // ---- Before the game: the cover and the ways in ----------------------------------------

  function choice(group, value, checked, onPick, ...kids) {
    const input = h("input", { type: "radio", name: group, value, checked });
    input.addEventListener("change", () => onPick(value));
    return h("label", { class: "pick" }, input, h("span", {}, kids));
  }

  const picks = (legend, group, list, key, tip) => h("fieldset", { class: "picks row" },
    h("legend", {}, tip ? term(legend, tip) : legend),
    list.map((k) => choice(group, k.id, start[key] === k.id, (id) => { start[key] = id; drawForm(ctx.book()); }, h("strong", {}, k.label), h("span", { class: "pick-text" }, k.text))));

  /** A role may say how much its figure knows. The player can still choose otherwise. */
  function presetKnowledge(book, roleId) {
    const knows = book.roles.find((r) => r.id === roleId)?.knows;
    if (!KNOWLEDGE.some((k) => k.id === knows)) return;
    start.knowledge = knows;
    const input = text.querySelector(`input[name="knowledge"][value="${knows}"]`);
    if (input) input.checked = true;
  }

  function cover(book) {
    const p = book.premise || {};
    if (start.role === undefined || (start.role !== OWN && !book.roles.some((r) => r.id === start.role))) {
      // The way in that knows least comes first to hand: a player may want to arrive as a stranger.
      start.role = (book.roles.find((r) => r.knows === "little") || book.roles[0])?.id || OWN;
      presetKnowledge(book, start.role);
    }
    ownField.hidden = start.role !== OWN;
    const again = !!book.game;
    // Who wants to know little beforehand reads a glimpse without names, and each way in as half a sentence.
    const all = book.preview === "alles";
    const lead = all ? p.tagline : p.glimpse || p.tagline;
    const role = (r) => {
      const pick = choice("role", r.id, start.role === r.id, pickRole, h("strong", {}, r.name), all ? h("span", { class: "pick-text" }, plainText(r.text)) : r.hint && h("span", { class: "pick-text" }, plainText(r.hint)));
      return all || !r.text ? pick : h("div", { class: "pick-more" }, pick, h("details", { class: "option-more" }, h("summary", {}, "Mehr über diesen Einstieg"), h("p", { class: "pick-text" }, plainText(r.text))));
    };
    return [
      once(`cover-head:${again}:${all}`, () => h("header", {},
        again && h("p", { class: "leise kicker" }, "Neue Figur in dieser Welt"),
        h("h1", {}, p.title || "Eine Welt ohne Namen"),
        lead && h("p", { class: "lead" }, lead)), true),
      again
        ? once("cover-again", () => h("p", { class: "tx" }, "Die Welt bleibt, wie deine frühere Figur sie zurückgelassen hat, und ihre Zeit läuft weiter. Der Kodex beginnt neu mit dem, was die neue Figur weiss."), true)
        // The long text names more than a newcomer knows: it opens only on request, and the world remembers that.
        : once(`cover-pitch:${!!ctx.blurb?.()}:${all}`, () => (!p.pitch ? h("div", { hidden: true })
          : all || ctx.blurb?.()
            ? h("div", { class: "tell blurb" }, paragraphs(p.pitch, (t) => rich(book, t)), !all && h("p", {}, h("button", { type: "button", class: "knopf small", onclick: () => ctx.setBlurb(false) }, "Klappentext zuklappen")))
            : h("p", { class: "blurb" }, h("button", { type: "button", class: "knopf small", onclick: () => ctx.setBlurb(true) }, "Klappentext lesen"), h("span", { class: "leise" }, " Er verrät mehr über die Welt, als eine fremde Figur am Anfang weiss.")))),
      once(`cover-roles:${all}`, () => h("fieldset", { class: "picks" },
        h("legend", {}, "Wer bist du?"),
        book.roles.map(role),
        choice("role", OWN, start.role === OWN, pickRole, h("strong", {}, "Eigener Einstieg"), h("span", { class: "pick-text" }, "Du beschreibst selbst, wer du bist.")),
        ownField)),
      once("cover-knowledge", () => picks("Vorwissen", "knowledge", KNOWLEDGE, "knowledge", wordTip("knowledge")), true),
      once("cover-difficulty", () => picks("Härte", "difficulty", DIFFICULTY, "difficulty", wordTip("difficulty")), true),
      once("cover-shape", () => picks("Deine Figur", "shape", SHAPE, "shape"), true),
      once("cover-wishes", () => figureWishes.el, true),
      once("cover-play", () => h("p", { class: "leise" }, "Spielweise dieser Welt. ", PLAY_WORDS[book.world.seed?.play] || PLAY_WORDS.free)),
    ];
  }

  function pickRole(id) {
    start.role = id;
    ownField.hidden = id !== OWN;
    presetKnowledge(ctx.book(), id);
    if (id === OWN) ownField.focus();
  }

  function begin() {
    const own = start.role === OWN;
    if (own && !ownField.value.trim()) { shaping = false; update(); ownField.focus(); return; }
    const wishes = figureWishes.read().map(({ label, value }) => ({ label, value }));
    const who = { role: own ? null : start.role, text: own ? ownField.value.trim() : "", knowledge: start.knowledge, ...(wishes.length ? { wishes } : {}) };
    if (start.shape === "yes" && !shaping) return askSheet(who);
    const payload = { ...who, name: nameField.value.trim(), difficulty: start.difficulty };
    if (shaping && sheet) payload.answers = answersOf();
    run("start", payload);
  }

  // ---- Shaping the figure: questions the world asks before the game -------------------------

  /** Fetches the questions for this way in, once. Changing the role or the knowledge asks anew. */
  async function askSheet(who) {
    const key = JSON.stringify(who);
    if (sheet?.key !== key) {
      sheetBusy = true;
      problem = null;
      update();
      inner.scrollTop = inner.scrollHeight;
      try {
        sheet = { key, data: await loadSheet(ctx.book().id, who), answers: {} };
      } catch (err) {
        problem = explain(err);
      }
      sheetBusy = false;
    }
    shaping = sheet?.key === key;
    update();
    if (shaping) { inner.scrollTop = 0; inner.focus(); }
  }

  function traitName(book, id) {
    for (const q of sheet.data.questions) {
      const own = q.traits?.find((t) => t.id === id);
      if (own) return own.name;
    }
    return book.traits.find((t) => t.id === id)?.name || id;
  }

  function questionEl(book, q) {
    const answers = sheet.answers;
    if (q.kind === "choose") {
      const pick = (value) => { if (value) answers[q.id] = value; else delete answers[q.id]; };
      return h("fieldset", { class: "picks" },
        h("legend", {}, q.prompt),
        q.options.map((o) => choice(`q-${q.id}`, o.id, answers[q.id] === o.id, pick, h("strong", {}, o.label), o.note && h("span", { class: "pick-text" }, o.note),
          o.effects.length > 0 && h("span", { class: "pick-text effects" }, o.effects.map((e) => h("span", { class: "effect" }, `${traitName(book, e.trait)} ${e.by > 0 ? "+" : "\u2212"}${Math.abs(e.by)}`))))),
        choice(`q-${q.id}`, "", !answers[q.id], pick, h("strong", {}, "Offen lassen")));
    }
    if (q.kind === "points") {
      const spent = () => Object.values(answers[q.id] || {}).reduce((n, v) => n + v, 0);
      const left = h("p", { class: "leise", role: "status" });
      const say = () => { left.textContent = `${spent()} von ${plural(q.budget, "Punkt", "Punkten")} verteilt, höchstens ${q.max} auf einen Wert.`; };
      const rows = q.traits.map((t) => {
        const input = h("input", { type: "number", id: `q-${q.id}-${t.id}`, min: "0", max: String(q.max), step: "1", inputmode: "numeric", value: String(answers[q.id]?.[t.id] || 0) });
        input.addEventListener("input", () => {
          const mine = answers[q.id] || (answers[q.id] = {});
          const others = spent() - (mine[t.id] || 0);
          const n = Math.max(0, Math.min(q.max, q.budget - others, Math.round(Number(input.value)) || 0));
          mine[t.id] = n;
          if (input.value !== "" && String(n) !== input.value) input.value = String(n);
          say();
        });
        return h("div", { class: "points-row" }, h("label", { for: input.id }, h("strong", {}, t.name), t.text && h("span", { class: "pick-text" }, t.text)), input);
      });
      say();
      return h("fieldset", { class: "picks points" }, h("legend", {}, q.prompt), rows, left);
    }
    const area = h("textarea", { id: `q-${q.id}`, rows: "3", maxlength: "600", placeholder: q.hint || "" });
    area.value = typeof answers[q.id] === "string" ? answers[q.id] : "";
    area.addEventListener("input", () => { if (area.value.trim()) answers[q.id] = area.value.trim(); else delete answers[q.id]; });
    return h("div", { class: "field question" }, h("label", { for: area.id }, q.prompt), area);
  }

  /** Only what the player answered: an option, points per value, or words. */
  function answersOf() {
    const out = {};
    for (const q of sheet.data.questions) {
      const given = sheet.answers[q.id];
      if (q.kind === "points") {
        const points = Object.fromEntries(Object.entries(given || {}).filter(([, v]) => v > 0));
        if (Object.keys(points).length) out[q.id] = points;
      } else if (given) out[q.id] = given;
    }
    return out;
  }

  function sheetView(book) {
    const role = book.roles.find((r) => r.id === start.role);
    const questions = sheet.data.questions;
    return [
      once("sheet-head", () => h("header", {}, h("p", { class: "leise kicker" }, "Figur gestalten"), h("h1", {}, role?.name || "Eigener Einstieg")), true),
      sheet.data.intro && once("sheet-intro", () => h("div", { class: "tell" }, paragraphs(sheet.data.intro, (t) => rich(book, t)))),
      ...questions.map((q) => once(`sheet-q:${q.id}`, () => questionEl(book, q), true)),
      once("sheet-note", () => h("p", { class: "leise" }, questions.length ? "Jede Frage darf offen bleiben. Was du offen lässt, entscheidet die Erzählung." : "Zu dieser Figur gibt es keine Fragen. Die Erzählung richtet sie ein."), true),
    ].filter(Boolean);
  }

  // ---- The story so far --------------------------------------------------------------------

  function head(book) {
    const game = book.game;
    const place = game.place && book.byId.get(game.place);
    const title = book.premise?.title || "";
    return h("header", {}, h("h1", {}, place ? place.name : title), h("p", { class: "leise" }, [place && title, game.scene && `Szene ${game.scene}`].filter(Boolean).join(" · ")));
  }

  const NOTE_BUTTON = {
    place: (id) => ["Karte zeigen", () => ctx.showPlace(id)],
    thing: () => ["Gepäck zeigen", () => ctx.open("gepaeck")],
    entry: (id) => ["Eintrag zeigen", () => ctx.open(`eintrag:${id}`)],
    value: (id) => ["Eintrag zeigen", () => ctx.open(`eintrag:${id}`)],
    rule: () => ["Regeln zeigen", () => ctx.open("welt")],
    time: () => ["Chronik zeigen", () => ctx.open("chronik")],
    event: () => ["Chronik zeigen", () => ctx.open("chronik")],
    thread: () => ["Aufgaben zeigen", () => ctx.open("aufgaben")],
    state: (id) => ["Eintrag zeigen", () => ctx.open(`eintrag:${id}`)],
    ability: (id) => ["Eintrag zeigen", () => ctx.open(`eintrag:${id}`)],
    tie: (id) => ["Eintrag zeigen", () => ctx.open(`eintrag:${id}`)],
    work: () => ["Aufgaben zeigen", () => ctx.open("aufgaben")],
    condition: () => ["Chronik zeigen", () => ctx.open("chronik")],
  };

  function itemEl(book, item, live) {
    if (item.t === "act") return h("div", { class: "tat" }, item.text);
    if (item.t === "no") return h("div", { class: "nein" }, h("b", {}, item.kind === "not-yours" ? "Das liegt nicht in deiner Hand." : "Das geht nicht."), h("span", {}, rich(book, item.text)));
    // A result that is still falling says how long it takes, so that nothing after it is shown too early.
    if (item.t === "table") return showTable(item, { ...showCtx(book), live, rest: (ms) => { if (live) restUntil = Math.max(restUntil, performance.now() + ms); } });
    // How much time an answer took: a quiet line under it, not a box.
    if (item.t === "note" && item.kind === "span") return h("p", { class: "zeit" }, h("span", {}, item.text), item.now && h("span", {}, `Jetzt: ${item.now}`));
    if (item.t === "note") {
      const needsEntry = ["place", "entry", "value", "state", "ability", "tie"].includes(item.kind);
      // The map only for what lies on it: anything else called a place opens as an entry.
      const noted = book.byId.get(item.entry);
      const carried = noted && book.figure && noted.holder === book.figure.id;
      const kind = (item.kind === "place" && noted && (formOf(book, noted) !== "place" || noted.holder)) || (item.kind === "thing" && noted && !carried) ? "entry" : item.kind;
      const target = NOTE_BUTTON[kind] && (!needsEntry || book.byId.has(item.entry)) ? NOTE_BUTTON[kind](item.entry) : null;
      // A note about a rule, a value or a condition says on request what that is.
      const rule = item.kind === "rule" && (knownRule(book, item.rule) || book.rules.find((r) => (r.known || book.full) && item.text.endsWith(r.name)));
      const trait = item.kind === "value" && (book.traits.find((t) => t.id === item.trait) || book.traits.find((t) => item.text.includes(t.name)));
      const state = item.kind === "state" && noted?.states.find((x) => item.text.endsWith(x.name));
      const can = item.kind === "ability" && noted?.abilities.find((a) => a.id === item.ability || item.text.includes(a.name));
      const about = rule ? ruleTip(book, rule.id) : trait ? traitTip(book, trait.id) : state ? stateTip(book, state, noted) : can ? abilityTip(book, can, noted) : null;
      const words = h("span", {}, rich(book, item.text));
      return h("div", { class: "hinweis" }, h("span", {}, item.kind === "state" && h("span", { class: "leise" }, "Zustand: "), about ? hint(words, about) : words), target && h("button", { type: "button", class: "knopf", onclick: target[1] }, target[0]));
    }
    return h("div", { class: live ? "tell frisch" : "tell" }, paragraphs(item.text, (t) => rich(book, t)));
  }

  /** What a figure made of its time: how long it lasted and how much of the world it found. */
  function tallyEl(book, tally) {
    const time = book.premise?.time || {};
    const row = (name, value) => value != null && value !== false && value !== "" && h("div", { class: "zeile" }, h("dt", {}, name), h("dd", {}, value));
    const share = (x) => x && x.of > 0 && `${x.known} von ${x.of}`;
    const lasted = [tally.units != null && plural(tally.units, time.unit || "Einheit", time.unitPlural || "Einheiten"), tally.turns != null && plural(tally.turns, "Zug", "Züge"), tally.scenes != null && plural(tally.scenes, "Szene", "Szenen")].filter(Boolean).join(", ");
    return h("dl", { class: "tally" },
      row(term("Überstanden", wordTip("lasted")), lasted),
      row(term("Orte besucht", wordTip("places")), tally.places != null && String(tally.places)),
      row(term("Einträge entdeckt", wordTip("entries")), share(tally.entries)),
      row(term("Tatsachen aufgedeckt", wordTip("facts")), share(tally.facts)),
      row(term("Fäden", wordTip("threads")), tally.threads && tally.threads.of > 0 && `${tally.threads.closed ?? 0} abgeschlossen, ${tally.threads.known} von ${tally.threads.of} bekannt`));
  }

  /** The look back at an ending: what it came from, what had announced it, what was dared, what was left lying. */
  function reviewEl(book, over) {
    const r = over.review;
    const part = (title, body) => body && h("section", {}, h("h4", {}, title), body);
    const aside = (words) => words && h("span", { class: "leise" }, ` (${words})`);
    // The same risk taken round after round is one line that says how often.
    const risks = [];
    for (const x of r.risks) {
      const same = risks.find((y) => y.label === x.label && y.price === x.price && y.when === x.when);
      if (same) same.times += 1; else risks.push({ ...x, times: 1 });
    }
    return [h("h3", {}, over.kind === "death" ? "Nachruf" : "Rückblick"), h("div", { class: "review" },
      part("Woran es lag", r.cause && h("p", {}, rich(book, r.cause))),
      part("Was es angekündigt hat", r.signs.length > 0 && h("ul", {}, r.signs.map((x) => h("li", {}, rich(book, x.text), aside(x.when))))),
      part("Was du gewagt hast", risks.length > 0 && h("ul", {}, risks.map((x) => h("li", {}, x.label && h("b", {}, rich(book, x.label)), x.label && x.price && ": ", x.price && rich(book, x.price), aside([x.when, x.times > 1 && `${x.times} Mal`].filter(Boolean).join(", ")))))),
      part("Was liegen blieb", r.missed.length > 0 && h("ul", {}, r.missed.map((line) => h("li", {}, rich(book, line))))),
      r.unsigned && h("p", { class: "review-unsigned" }, "Dafür gab es kein Vorzeichen."))];
  }

  function story(book) {
    const game = book.game;
    // The first lines of a new game arrive before the world does: then only they are shown.
    const before = turn?.fresh ? [] : game.items;
    const known = new Set(before.map(keyOf));
    const items = [...before, ...(turn?.items || []).filter((item) => !known.has(keyOf(item)))];
    const out = [turn?.fresh ? once("head:fresh", () => h("header", {}, h("h1", {}, book.premise?.title || "")), true) : once(`head:${game.place}:${game.scene}`, () => head(book))];
    for (const item of items) {
      const key = keyOf(item);
      out.push(once(key, () => itemEl(book, item, arrived.delete(key)), item.t === "table"));
    }
    if (turn?.sent && !turn.items.some((item) => item.t === "act")) out.push(once(`sent:${turn.sent}`, () => h("div", { class: "tat pending" }, turn.sent), true));
    if (game?.over && !turn) {
      out.push(once("over", () => h("div", { class: "ende" },
        h("h3", {}, ENDINGS[game.over.kind] || ENDINGS.done),
        paragraphs(game.over.text, (t) => rich(book, t)),
        game.over.review && reviewEl(book, game.over),
        game.over.tally && [h("h3", {}, "Bilanz"), tallyEl(book, game.over.tally)])));
    }
    return out;
  }

  function drawRail(book) {
    const game = book.game;
    if (!game || starting(book)) return rail.replaceChildren();
    const recent = [...game.items, ...(turn?.items || [])].slice(-7).map((item) => item.text).join(" ");
    const here = game.place && book.byId.get(game.place);
    const seen = [...new Set([here, ...linkedEntries(book, recent)].filter(Boolean))].filter((e) => e.id !== book.figure?.id).slice(0, 8);
    rail.replaceChildren(...(seen.length ? [h("h3", {}, "In dieser Szene"), ...seen.map((e) => h("div", { class: "stueck" }, glyph(iconOf(book, e), formClass(book, e)),
      h("div", {}, h("button", { type: "button", class: `name ${formClass(book, e)}`, "data-e": e.id }, h("strong", {}, e.name)), e.summary && h("p", {}, plainText(e.summary)))))] : []));
  }

  // ---- What the player can do next -----------------------------------------------------------

  /** An ability goes into the field as the start of a sentence. It is never sent by itself. */
  function useAbility(a) {
    if (field.disabled) return;
    field.value = `Ich setze ${a.name} ein: `;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }

  /** A number in a line: what it is called, how much of it there is, and whether it changes by itself. */
  const valueMark = (book, v, e, sign = null) => hint(h("span", { class: "stand-value" }, sign && glyph(sign, "klein zeichen"), h("span", { class: "leise" }, `${v.name} `), h("b", {}, amountOf(v)), flowMark(v)), traitTip(book, v.trait, { value: v, entry: e }));
  const stateMarks = (book, f) => f.states.map((x) => hint(h("span", { class: `stand-state ${x.tone}` }, signOf(x) && glyph(signOf(x), "klein zeichen"), x.name), stateTip(book, x, f)));
  /** What the figure can do by its own will, ready to be put into words: the player finishes the sentence. */
  const canButtons = (book, f) => f.abilities.filter((a) => a.mode === "active").map((a) => hint(h("button", { type: "button", class: `stand-can ${spent(f, a) ? "spent" : ""}`, onclick: () => useAbility(a) },
    a.name, a.uses && a.uses.left != null && h("span", { class: "leise" }, ` ${a.uses.left}/${a.uses.max}`)), abilityTip(book, a, f)));
  /** The stores of the place the figure is in, and of the places around it: the air of a ship, the grain of a camp. */
  function storesOf(book) {
    const here = book.game?.place ? book.byId.get(book.game.place) : null;
    return (here ? [here, ...trailOf(book, here)] : []).map((x) => ({ x, values: x.values.filter((v) => !v.sealed && typeof v.value === "number").slice(0, 3) })).filter((s) => s.values.length).slice(0, 2);
  }
  const placeName = (book, x) => h("button", { type: "button", class: `name ${formClass(book, x)}`, "data-e": x.id, title: "Vorräte am Ort" }, x.name);

  /** How the figure stands, in one line above the field. Where the figure stands beside the story, the line is not shown. */
  function standing(book) {
    const f = book.figure;
    if (!f) return null;
    // Numbers fit in a line; what a value says in words stands in the figure's own entry.
    const traitOf = (v) => book.traits.find((t) => t.id === v.trait);
    // A figure may have dozens of values. The line shows the world's few own ones; the rest stands in the entry.
    const open = f.values.filter((v) => !v.sealed);
    const numbers = open.filter((v) => typeof v.value === "number");
    const core = numbers.filter((v) => v.core);
    const shown = core.length ? core : numbers.length > 6 ? numbers.slice(0, 5) : numbers;
    const more = open.length - shown.length;
    return h("div", { class: "stand" },
      h("button", { type: "button", class: `name ${formClass(book, f)}`, "data-e": f.id, title: "Deine Figur" }, h("strong", {}, f.name)),
      shown.map((v) => valueMark(book, v, f, signOf({ icon: traitOf(v)?.icon, name: v.name, text: traitOf(v)?.text }))),
      stateMarks(book, f),
      canButtons(book, f).slice(0, 3),
      more > 0 && h("button", { type: "button", class: "stand-more", "data-e": f.id, "aria-label": `${plural(more, "weiterer Wert", "weitere Werte")}: Eintrag der Figur öffnen` }, `+ ${plural(more, "Wert", "Werte")}`),
      storesOf(book).map(({ x, values }) => h("span", { class: "stand-ort" }, placeName(book, x), values.map((v) => valueMark(book, v, x)))));
  }

  /**
   * The figure beside the story: its sheet in small. What the line above the field offers stands first
   * (name, states, core values, abilities, the stores of the place), the rest of the sheet below it.
   * It stands there as long as the story of a figure is shown, and is drawn anew when the world changed.
   */
  function drawSide(book) {
    const f = (!starting(book) && book.figure) || null;
    const world = f ? book : null;
    if (world === sideOf) return;
    sideOf = world;
    side.classList.toggle("an", !!f);
    if (!f) return side.replaceChildren();
    const part = (title, ...kids) => h("section", { class: "bogen-teil" }, h("h3", {}, h("span", {}, title)), kids);
    const row = (v, e) => h("div", { class: `zeile ${v.sealed ? "sealed" : ""}` }, h("dt", {}, term(v.name, traitTip(book, v.trait, { value: v, entry: e }))), h("dd", {}, amountOf(v), flowMark(v)));
    const rows = (values, e) => values.length > 0 && h("dl", {}, values.map((v) => row(v, e)));
    // A world whose values carry no heading keeps the plain list.
    const sheet = sheetOf(book, f);
    const core = sheet ? sheet.sections.filter((s) => s.dataset.teil === CORE) : rows(f.values.filter((v) => v.core), f);
    const rest = sheet ? sheet.sections.filter((s) => s.dataset.teil !== CORE) : rows(f.values.filter((v) => !v.core), f);
    // Abilities start a sentence in the field: they are offered while there is a field to act with.
    const can = book.full || book.game.over ? [] : canButtons(book, f);
    const stores = storesOf(book);
    side.replaceChildren(
      h("header", {},
        h("button", { type: "button", class: `name ${formClass(book, f)}`, "data-e": f.id, title: "Deine Figur" }, h("strong", {}, f.name)),
        f.states.length > 0 && h("p", { class: "marken" }, stateMarks(book, f)),
        sheet?.head),
      h("div", { class: "bogen" },
        core,
        can.length > 0 && part("Können", h("div", { class: "marken" }, can)),
        stores.length > 0 && part(term("Vorräte am Ort", wordTip("stores")), stores.map(({ x, values }) => [placeName(book, x), rows(values, x)])),
        rest));
  }

  /** Whether the figure may leave a question at the table and do something else instead. */
  const isFree = (ask) => ask.free ?? (ask.kind === "roll" ? ask.optional === true : true);

  /** An open match: how it stands, what lies on the table this round, and what the figure can do now. */
  function matchPanel(book, ask, reply) {
    const c = showCtx(book);
    const option = (o, i) => {
      const more = o.rolls.length > 0 && h("details", { class: "option-more", id: `ask-${ask.id}-${i}`, open: rollsOpen ?? !matchMedia("(max-width: 759px)").matches },
        h("summary", { onclick: (ev) => { rollsOpen = !ev.currentTarget.parentElement.open; } }, "Wählst du das, wird gewürfelt"), showOptionRolls(o.rolls, c));
      const cost = o.pay.filter((p) => p.amount !== 0).map((p) => (p.amount == null ? p.name : `${p.amount} ${p.name}`)).join(", ");
      const inside = [o.label,
        [o.note, cost && `Kostet: ${cost}`, o.ends && `Beendet die Partie: ${o.ends}`, o.off && `Geht gerade nicht: ${o.off}`].filter(Boolean).map((t) => h("small", {}, t)),
        FINAL[o.final] && h("span", { class: "final" }, FINAL[o.final][0])];
      if (o.number && !o.off) {
        const number = h("input", { type: "number", min: String(o.number.min), max: String(o.number.max), value: String(o.number.min), inputmode: "numeric", "aria-label": `${o.number.label} ${o.number.min} bis ${o.number.max}` });
        const send = () => { const n = Math.round(Number(number.value)); if (number.value !== "" && n >= o.number.min && n <= o.number.max) reply({ option: o.id, number: n }); else number.focus(); };
        number.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); send(); } });
        return h("div", { class: "option" }, h("div", { class: "frei mit-zahl" }, h("button", { type: "button", class: "knopf", "aria-describedby": more ? more.id : null, onclick: send }, inside), number),
          h("span", { class: "leise ask-range" }, `${o.number.label} ${o.number.min} bis ${o.number.max}`), more);
      }
      return h("div", { class: "option" }, h("button", { type: "button", class: "knopf", disabled: !!o.off, "aria-describedby": more ? more.id : null, onclick: () => reply({ option: o.id }) }, inside), more);
    };
    return h("div", { class: "ask partie-frage" },
      h("h3", {}, c.tip("rule", ask.label, ask), h("span", { class: "t-runde" }, ` · Runde ${ask.round}`)),
      ask.round === 1 && ask.stakes && h("p", {}, term("Es geht um", wordTip("stakes"), "leise"), h("span", { class: "leise" }, ": "), ask.stakes),
      ask.round === 1 && ask.price && h("p", {}, term("Es kostet", wordTip("price"), "leise"), h("span", { class: "leise" }, ": "), ask.price),
      FINAL[ask.final] && h("p", { class: "final" }, term(FINAL[ask.final][0], wordTip(FINAL[ask.final][1]))),
      showMatchBoard(ask, c),
      h("p", { class: "ask-prompt" }, ask.prompt),
      h("div", { class: "wahl" }, ask.options.map(option)),
      ask.reply.length > 0 && h("details", { class: "option-more danach", open: rollsOpen ?? !matchMedia("(max-width: 759px)").matches },
        h("summary", { onclick: (ev) => { rollsOpen = !ev.currentTarget.parentElement.open; } }, "Danach, in jeder Runde, die weitergeht"), showOptionRolls(ask.reply, c)));
  }

  function askPanel(book, ask) {
    noteAsk(ask, showCtx(book));
    const reply = (r) => run("answer", { id: ask.id, reply: r });
    if (ask.kind === "match") return matchPanel(book, ask, reply);
    if (ask.kind === "roll") {
      const verb = { dice: "Würfeln", draw: "Ziehen" }[ask.show] || "Wagen";
      return h("div", { class: "ask" },
        h("h3", {}, showCtx(book).tip("rule", ask.label || "Es kommt darauf an", ask)),
        ask.stakes && h("p", {}, term("Es geht um", wordTip("stakes"), "leise"), h("span", { class: "leise" }, ": "), ask.stakes),
        ask.price && h("p", {}, term("Es kostet", wordTip("price"), "leise"), h("span", { class: "leise" }, ": "), ask.price),
        showRollAsk(ask, showCtx(book)),
        FINAL[ask.final] && h("p", { class: "final" }, term(FINAL[ask.final][0], wordTip(FINAL[ask.final][1]))),
        h("div", { class: "reihe" },
          h("button", { type: "button", class: "knopf haupt", onclick: () => reply({ go: true }) }, verb),
          ask.optional && h("button", { type: "button", class: "knopf", onclick: () => reply({ back: true }) }, "Zurücktreten")));
    }
    if (ask.kind === "number") {
      const number = h("input", { type: "number", id: "ask-number", min: String(ask.min), max: String(ask.max), value: String(ask.min), inputmode: "numeric" });
      const send = () => { const n = Math.round(Number(number.value)); if (number.value !== "" && n >= ask.min && n <= ask.max) reply({ number: n }); else number.focus(); };
      number.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); send(); } });
      return h("div", { class: "ask" },
        h("h3", {}, h("label", { for: "ask-number" }, ask.prompt || "Wie viel?")),
        showGauges(ask, showCtx(book)),
        h("div", { class: "frei" }, number, h("span", { class: "leise ask-range" }, `${ask.min} bis ${ask.max}`), h("button", { type: "button", class: "knopf haupt", onclick: send }, "Bestätigen")));
    }
    // A short heading with the question below it, where the table gives both.
    const heading = ask.label && ask.label !== ask.prompt && ask.prompt ? ask.label : "";
    // An option that rolls is rolled the moment it is chosen: what falls stands under it beforehand.
    const cards = ask.options.some((o) => o.rolls.length > 0);
    const option = (o, i) => {
      // On a phone the list starts folded, so the story keeps its room; whoever opens it keeps it open.
      const more = o.rolls.length > 0 && h("details", { class: "option-more", id: `ask-${ask.id}-${i}`, open: rollsOpen ?? !matchMedia("(max-width: 759px)").matches },
        h("summary", { onclick: (ev) => { rollsOpen = !ev.currentTarget.parentElement.open; } }, "Wählst du das, wird sofort gewürfelt"), showOptionRolls(o.rolls, showCtx(book)));
      const button = h("button", { type: "button", class: "knopf", "aria-describedby": more ? more.id : null, onclick: () => reply({ option: o.id }) },
        o.label, o.note && h("small", {}, o.note), FINAL[o.final] && h("span", { class: "final" }, FINAL[o.final][0]));
      return cards ? h("div", { class: "option" }, button, more) : button;
    };
    return h("div", { class: "ask" },
      h("h3", {}, heading ? showCtx(book).tip("rule", heading, ask) : ask.prompt || "Wie entscheidest du?"),
      heading && h("p", { class: "ask-prompt" }, ask.prompt),
      showGauges(ask, showCtx(book)),
      h("div", { class: "wahl" }, ask.options.map(option)));
  }

  function drawForm(book) {
    const game = book.game;
    const busy = !!turn;
    let kids;
    if (book.full) {
      kids = [h("p", { class: "leise" }, "Der Vorhang ist offen. Schliesse ihn unter «Ansicht», um zu spielen.")];
    } else if (starting(book)) {
      const wait = busy || sheetBusy;
      nameField.disabled = wait;
      kids = [h("div", { class: "frei" }, h("label", { class: "sr", for: "figure-name" }, "Name deiner Figur"), nameField,
        shaping && h("button", { type: "button", class: "knopf", disabled: wait, onclick: () => { shaping = false; update(); inner.scrollTop = 0; } }, "Zurück"),
        !shaping && game && h("button", { type: "button", class: "knopf", disabled: wait, onclick: () => { another = false; update(); } }, "Zurück zum Ende"),
        h("button", { type: "submit", class: "knopf haupt", disabled: wait }, busy ? "Es beginnt …" : sheetBusy ? "Einen Moment …" : !shaping && start.shape === "yes" ? "Weiter zu den Fragen" : "Spiel beginnen"))];
    } else if (game.over) {
      kids = [h("div", { class: "frei wrap" }, h("p", { class: "leise" }, "Diese Geschichte ist zu Ende. Die Welt bleibt."),
        h("a", { class: "knopf", href: "#/" }, "Zu den Welten"),
        h("button", { type: "button", class: "knopf haupt", onclick: () => { another = true; shaping = false; sheet = null; nameField.value = ""; update(); inner.scrollTop = 0; } }, "Neue Figur in dieser Welt"))];
    } else if (game.owed && !busy) {
      kids = [standing(book), h("div", { class: "frei wrap" }, h("p", { class: "leise" }, "Die Erzählung wurde unterbrochen. Nichts ist verloren."),
        h("button", { type: "button", class: "knopf haupt", onclick: () => run("continue", {}) }, "Weiter erzählen"))];
    } else {
      const ask = busy ? null : game.ask;
      field.disabled = busy;
      if (mic) mic.disabled = busy;
      kids = [standing(book)];
      // Below a question the figure is free to leave stands the field for doing something else instead.
      if (ask) kids.push(askPanel(book, ask), isFree(ask) && h("div", { class: "frei sonst" }, field, mic, h("button", { type: "submit", class: "knopf", disabled: busy }, "Handeln")));
      else kids.push(
        game.options.length > 0 && h("div", { class: "wahl" }, game.options.map((option, i) => {
          const at = picked.indexOf(option);
          return h("button", { type: "button", class: "knopf", disabled: busy, "data-keep": `wahl-${i}`, "aria-pressed": at >= 0 ? "true" : null, title: "Klick: schicken. Ctrl-Klick (Mac: Cmd-Klick): mit weiteren zusammen auswählen.", onclick: (ev) => choose(option, ev) },
            at >= 0 && h("span", { class: "wahl-nr", "aria-hidden": "true" }, String(at + 1)), option);
        })),
        picked.length > 0 && h("p", { class: "leise fine wahl-hinweis", role: "status" }, `${plural(picked.length, "Vorschlag", "Vorschläge")} ausgewählt. «${sendWords()}» schickt ${picked.length > 1 ? "sie zusammen, in dieser Reihenfolge" : "ihn"}; Ctrl-Klick wählt wieder ab.`),
        h("div", { class: "frei" }, field, mic, h("button", { type: "submit", class: "knopf haupt", disabled: busy }, sendWords())),
        mic && h("p", { class: "leise fine" }, "Mikrofon: Der Browser schickt die Aufnahme zur Erkennung an seinen Hersteller."));
    }
    form.replaceChildren(h("div", {}, kids));
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const book = ctx.book();
    if (turn || sheetBusy || book.full) return;
    if (starting(book)) return begin();
    const words = together(field.value.trim());
    if (words && (!book.game.ask || isFree(book.game.ask)) && !book.game.over && !book.game.owed) run("act", { text: words });
  });

  // ---- Several suggestions at once ---------------------------------------------------------

  const sendWords = () => (picked.length > 1 ? `${picked.length} zusammen schicken` : "Handeln");
  /** What is marked, in the order it was marked, and after it what stands in the field. */
  const together = (words = "") => [...picked.map((o, i) => `${i ? "Dann: " : ""}${o.replace(/[.\s]+$/, "")}.`), words].filter(Boolean).join(" ");
  /** A click sends a suggestion, with whatever is marked before it. With Ctrl or Cmd it is only marked, or unmarked. */
  function choose(option, ev) {
    if (turn) return;
    if (ev.ctrlKey || ev.metaKey) {
      picked = picked.includes(option) ? picked.filter((o) => o !== option) : [...picked, option];
      const keep = ev.currentTarget.dataset.keep;
      drawForm(ctx.book());
      form.querySelector(`[data-keep="${keep}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (!picked.includes(option)) picked = [...picked, option];
    run("act", { text: picked.length > 1 ? together() : option });
  }

  // ---- A turn ----------------------------------------------------------------------------

  /**
   * Brings the turn's first line to the top and holds it there, so that an answer is read from
   * its beginning. A short answer would leave the view short of that line: the story is given
   * the room below that it lacks.
   */
  function follow(force = false) {
    if (!force && Math.abs(inner.scrollTop - pinned) > 4) return; // the player has scrolled away
    const first = text.children[Math.min(from, text.children.length - 1)];
    const top = first ? Math.max(0, Math.round(first.getBoundingClientRect().top - inner.getBoundingClientRect().top + inner.scrollTop - 24)) : 0;
    lane.style.minHeight = top > 0 && inner.clientHeight ? `${top + inner.clientHeight}px` : "";
    inner.scrollTop = top;
    pinned = inner.scrollTop;
  }
  // The field's area changes its height (suggestions come and go, the line above the field too) and
  // takes it from the text. A view that rests where the program put it stays with the turn's first
  // line; who has scrolled to the end and reads there stays at the end.
  let atEnd = false;
  const endOf = () => inner.scrollHeight - inner.clientHeight;
  const noteEnd = () => { atEnd = endOf() > 0 && endOf() - inner.scrollTop <= 4; };
  inner.addEventListener("scroll", noteEnd, { passive: true });
  const sized = new ResizeObserver((changes) => {
    if (!inner.clientHeight) return; // not shown
    if (Math.abs(inner.scrollTop - pinned) <= 4) follow(true);
    else if (atEnd && changes.some((c) => c.target === inner)) inner.scrollTop = endOf();
    noteEnd();
  });
  sized.observe(inner);
  sized.observe(lane);

  async function run(kind, payload) {
    const book = ctx.book();
    if (turn) return;
    ctx.closeGameOpened();
    problem = null;
    from = kind === "start" ? 0 : text.children.length;
    picked = [];
    // A round of a match comes back at once: nothing is "being told" then, so nothing says so.
    const mine = { sent: kind === "act" ? payload.text : null, fresh: kind === "start", items: [], delta: "", busy: "", state: null, error: null, quiet: kind === "answer" && book.game?.ask?.kind === "match" };
    turn = mine;
    restUntil = 0;
    if (mine.quiet) setTimeout(() => { if (turn === mine && mine.quiet && !mine.resting) { mine.quiet = false; update(); follow(); } }, 1400);
    if (kind === "act") field.value = "";
    update();
    follow(true);
    const on = {
      item: (item) => { arrived.add(keyOf(item)); turn.items.push(item); turn.busy = ""; if (item.t === "tell") turn.delta = ""; update(); follow(); },
      delta: (piece) => { turn.delta += piece; turn.busy = ""; drawDraft(); if (!draft.isConnected) update(); follow(); },
      // The narrator's answer was sent back: what it had said so far in this step is gone, a new answer follows.
      redo: () => { turn.delta = ""; drawDraft(); turn.busy = "Die Erzählung setzt neu an …"; update(); follow(); },
      busy: (words) => { turn.busy = words; update(); follow(); },
      state: (world) => { turn.state = world; },
      error: (err) => { turn.error = err; },
    };
    if (kind === "start") await startGame(book.id, payload, on);
    else if (kind === "act") await act(book.id, payload.text, on, payload.travel ? { travel: payload.travel } : {});
    else if (kind === "continue") await continueGame(book.id, on);
    else await answer(book.id, payload.id, payload.reply, on);
    // What is still falling comes to rest before the page shows what it led to.
    mine.resting = true;
    const rest = restUntil - performance.now();
    if (rest > 0 && !mine.error) { update(); await new Promise((r) => setTimeout(r, Math.min(rest, 8000))); }
    const done = turn;
    turn = null;
    arrived.clear();
    if (done.error) {
      problem = explain(done.error);
      if (done.sent && !done.items.length) field.value = done.sent;
    }
    const typing = document.activeElement === document.body || form.contains(document.activeElement);
    // The last line of a turn is the world as it stands now. Without it, ask the server.
    if (done.state) ctx.setWorld(done.state, done.items);
    else await ctx.reload();
    if (ctx.book().game && !ctx.book().game.over) { another = false; shaping = false; sheet = null; }
    update();
    follow(true);
    noteEnd();
    if (typing && !field.disabled && field.isConnected && matchMedia("(hover: hover)").matches) field.focus({ preventScroll: true });
  }

  function update() {
    const book = ctx.book();
    const opening = turn?.fresh && (turn.items.length > 0 || turn.delta);
    const wanted = !opening && starting(book) ? (shaping && sheet ? sheetView(book) : cover(book)) : story(book);
    if (sheetBusy) wanted.push(once("waiting:sheet", () => h("p", { class: "leise waiting", role: "status" }, "Die Fragen an deine Figur werden geschrieben …"), true));
    if (turn && !turn.quiet && !turn.resting) {
      const words = turn.busy || (turn.delta ? (turn.fresh ? "Die erste Szene wird geschrieben …" : "Die Antwort wird geschrieben …") : turn.fresh ? "Die Geschichte beginnt …" : "Die Erzählung geht weiter …");
      wanted.push(once(`waiting:${words}`, () => h("p", { class: "leise waiting", role: "status" }, words), true));
      if (turn.delta) wanted.push(draft);
    }
    if (problem && !turn) wanted.push(once(`problem:${problem}`, () => h("div", { class: "hinweis problem", role: "alert" }, h("span", {}, problem)), true));
    sync(text, wanted);
    const shown = new Set(wanted);
    for (const [key, entry] of made) if (!shown.has(entry.el)) made.delete(key);
    drawRail(book);
    drawSide(book);
    drawForm(book);
  }

  update();
  /** Whether the figure can act now: a game is running, no turn is, and the table does not wait for an answer. */
  const canAct = () => { const g = ctx.book().game; return !turn && !!g && !g.over && !(g.ask && !isFree(g.ask)); };

  return {
    nodes: [side, inner, form],
    update,
    canAct,
    /** A journey chosen on a place's page or on the map: one turn, in which the narrator tells the way there. */
    travel(id, near = false) {
      const e = ctx.book().byId.get(id);
      if (!e || !canAct()) return false;
      run("act", { text: `Ich ${near ? "gehe" : "reise"} nach ${e.name}.`, travel: id });
      return true;
    },
    ready() {
      // A returning player lands at the latest action, or at the end if that fits on the screen.
      // The window has no size yet when it is filled, and its fonts may still be on their way.
      const land = () => {
        if (turn) return;
        const acts = text.querySelectorAll(".tat");
        from = acts.length ? [...text.children].indexOf(acts[acts.length - 1]) : 0;
        follow(true);
      };
      requestAnimationFrame(land);
      document.fonts?.ready.then(() => { if (Math.abs(inner.scrollTop - pinned) <= 4) land(); });
    },
    busy: () => !!turn,
  };
}
