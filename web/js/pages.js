// The pages outside a game: the library of worlds, the making of a new one, and the
// screen that shows a world being written. Each fills the main window of the desk.

import { KODEX_THEMEN } from "./themen.js";
import { api, eventsUrl, explain, loadDesk, resumeWorld, saveDesk, send, stopWorld, trashWorld, writeDraft } from "./api.js";
import { confirmDialog, glyph, h, line, LINES, plural } from "./dom.js";
import { PREVIEW_NAME, PREVIEW_NOTE, previewField, previewOf } from "./preview.js";
import { createScribe } from "./scribe.js";
import { setWorldTheme } from "./settings.js";
import { STYLE_NOTE, styleField } from "./style.js";
import { STAGES } from "./vocab.js";
import { leadField, wishForm, WORLD_WISHES } from "./vorgaben.js";

const STATE_WORDS = { writing: "wird geschrieben", paused: "angehalten", failed: "unterbrochen" };
const seconds = (ms) => (ms >= 60000 ? `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s` : `${Math.round(ms / 1000)} s`);
const day = (date) => new Date(date).toLocaleDateString("de-CH", { day: "numeric", month: "long", year: "numeric" });

/** Throws a world away after asking. Resolves to whether it is gone. */
export async function trashAfterAsking(id) {
  if (!(await confirmDialog({ title: "Diese Welt weglegen?", text: "Sie kommt in den Papierkorb im Ordner der Spielstände und verschwindet aus dem Regal.", yes: "In den Papierkorb" }))) return false;
  await trashWorld(id);
  return true;
}

// ---- Library ---------------------------------------------------------------------------

function worldCard(w) {
  const ready = w.status === "ready";
  // How much of a world is written and still sealed stays off the shelf, unless its player chose to be shown
  // everything. What a figure in play knows is said: that is the player's own count.
  const known = `${plural(w.known, "Eintrag", "Einträge")} bekannt`;
  const counts = h("span", {}, w.playing ? `${known} · ` : "");
  if (ready) loadDesk(w.id).then((desk) => { if (previewOf(desk) === "alles") counts.textContent = `${known} · ${w.sealed} versiegelt · `; });
  // A world that suggests a theme wears its colours on the shelf already.
  const worn = KODEX_THEMEN.some((t) => t.id === w.theme) ? ` thema-${w.theme}` : "";
  return h("a", { class: `book${worn}`, href: `#/w/${w.id}${ready ? "" : "/entstehung"}` },
    h("strong", {}, w.title || "Eine Welt ohne Namen"),
    w.tagline && h("p", {}, w.tagline),
    h("span", { class: "sigils" }, (w.sigils || []).map((sig) => glyph(sig.icon))),
    ready && w.playing && h("span", { class: "book-run" }, `Es spielt: ${w.playing.figure || "deine Figur"}, ${plural(w.playing.turns || 0, "Zug", "Züge")}`),
    ready && !w.playing && w.runs > 0 && h("span", { class: "book-run" }, `${plural(w.runs, "Figur", "Figuren")} bisher`),
    ready && w.upgradable && h("span", { class: "leise book-alt" }, "Älterer Stand, lässt sich nachführen"),
    h("span", { class: "leise book-foot" }, ready ? counts : [h("b", {}, STATE_WORDS[w.status] || w.status), " · "], day(w.createdAt)));
}

export async function libraryPage() {
  const [{ worlds }, health] = await Promise.all([api("/api/worlds"), api("/api/health")]);
  return {
    title: "Deine Welten",
    view: { nodes: [h("div", { class: "inhalt", tabindex: "-1" }, h("div", { class: "shelf" },
      h("header", {}, h("h1", {}, "Deine Welten"),
        h("p", { class: "lead" }, worlds.length ? "Jede Welt ist ein eigenes Buch. Was darin geschrieben steht, gilt." : "Das Regal ist noch leer. Lass die erste Welt schreiben.")),
      !health.ok && h("div", { class: "hinweis problem", role: "alert" }, h("span", {}, explain({ code: "no-cli" }))),
      h("div", { class: "books" },
        h("a", { class: "book new", href: "#/neu" }, line(LINES.quill), h("strong", {}, "Neue Welt"), h("p", {}, "Ein Anstoss von dir, drei Zutaten vom Zufall, der Rest wird geschrieben.")),
        worlds.map(worldCard)),
      h("p", { class: "leise where" }, "Spielstände liegen als Dateien auf diesem Computer: ", h("code", {}, health.saves))))] },
  };
}

// ---- New world -------------------------------------------------------------------------

const PLAY = [
  { id: "free", label: "Eigen", text: "Die Welt bestimmt ihre Regeln selbst: eigene Werte, eigene Verfahren." },
  { id: "classic", label: "Vertraut", text: "Eine vertraute Regelbasis: W20, Eigenschaften, Fertigkeiten, Lebenspunkte und Stufen, angepasst an die Welt." },
];

export async function newPage() {
  let cards = (await api("/api/ingredients?count=3")).ingredients;
  let play = PLAY[0].id;
  const text = h("textarea", { id: "seed", maxlength: "6000", rows: "4", placeholder: "Zum Beispiel: Etwas am Meer, eher Rätsel als Kampf. Oder: Science-Fiction, aber ruhig. Oder gar nichts." });
  const deck = h("div", { class: "cards" });
  const problem = h("div", { class: "hinweis problem", role: "alert", hidden: true });
  const start = h("button", { type: "button", class: "knopf haupt" }, "Welt schreiben lassen");
  const knobs = wishForm(WORLD_WISHES, { prefix: "knob" });
  const style = styleField("style");
  const lead = leadField("");
  const settings = () => ({ ingredients: cards.filter(Boolean), play, ...(lead.read() ? { lead: lead.read() } : {}), ...(knobs.read().length ? { settings: knobs.read() } : {}), ...(style.read() ? { style: style.read() } : {}) });

  // ---- The commission: a few words written out, to read and change before a world is built ----
  const draft = { id: null, idea: null, busy: false, problem: "", said: "" };
  const seedLabel = h("label", { for: "seed" });
  const draftNote = h("p", { class: "leise fine", role: "status" });
  const draftProblem = h("div", { class: "hinweis problem", role: "alert", hidden: true });
  const change = h("input", { type: "text", id: "draft-change", maxlength: "600", autocomplete: "off", placeholder: "Zum Beispiel: weniger düster, mehr Reise" });
  const draftRow = h("div", { class: "reihe" });
  const changeRow = h("div", { class: "field", hidden: true }, h("label", { for: "draft-change" }, "Was soll anders sein? (freiwillig)"), change);
  const fit = () => { text.style.height = "auto"; text.style.height = `${Math.min(text.scrollHeight + 4, Math.round(innerHeight * 0.7))}px`; };
  text.addEventListener("input", fit);
  async function write(again) {
    if (draft.busy) return;
    draft.busy = true;
    draft.problem = "";
    drawDraft();
    try {
      // A second draft starts from the same few words and from the text as it now stands.
      const idea = draft.idea ?? text.value.trim();
      const answer = await writeDraft({ text: idea, ...settings(), ...(again ? { previous: text.value.trim(), note: change.value.trim() } : {}), ...(draft.id ? { draft: draft.id } : {}) });
      draft.id = answer.draft;
      draft.idea = idea;
      draft.said = `Geschrieben in ${seconds(answer.ms || 0)}.`;
      text.value = answer.text;
      change.value = "";
    } catch (err) {
      draft.problem = explain(err);
    }
    draft.busy = false;
    drawDraft();
    if (!draft.problem) { text.focus(); text.setSelectionRange(0, 0); text.scrollTop = 0; seedLabel.scrollIntoView({ block: "start", behavior: "smooth" }); }
  }
  function back() {
    text.value = draft.idea || "";
    draft.idea = null;
    draft.said = "";
    drawDraft();
    text.focus();
  }
  function drawDraft() {
    const has = draft.idea != null;
    seedLabel.textContent = has ? "Auftrag an den Weltenbauer (du kannst alles ändern)" : "Dein Anstoss (freiwillig)";
    text.readOnly = draft.busy;
    changeRow.hidden = !has;
    change.disabled = draft.busy;
    draftRow.replaceChildren(
      h("button", { type: "button", class: draft.busy ? "knopf wartet" : "knopf", disabled: draft.busy, onclick: () => write(has) }, draft.busy ? "Der Auftrag wird geschrieben …" : has ? "Neu schreiben lassen" : "Als ausführlichen Auftrag schreiben lassen"),
      has && h("button", { type: "button", class: "knopf", disabled: draft.busy, onclick: back }, "Zurück zu meinen Worten"));
    draftNote.textContent = draft.busy ? "Das dauert etwa eine halbe Minute. Eine Welt entsteht dabei noch nicht."
      : has ? `${draft.said} So liest ihn der Weltenbauer. Ändere, was nicht trifft, oder lass ihn neu schreiben. Verborgenes steht absichtlich nicht drin.`
        : "Aus deinen Worten und allem, was du auf dieser Seite einstellst, wird ein ausführlicher Auftrag. Du liest ihn, änderst ihn und gibst ihn erst dann dem Weltenbauer. Kostet eine kleine Anfrage an Claude.";
    draftProblem.hidden = !draft.problem;
    draftProblem.textContent = draft.problem;
    start.disabled = draft.busy;
    fit();
  }

  // Categories go back to the server as it named them, whatever the page shows.
  const draw = async (count, without) => (await api(`/api/ingredients?count=${count}&without=${encodeURIComponent(without.join("|"))}`)).ingredients;
  const others = () => cards.filter(Boolean).map((c) => c.category);
  function deal(focus) {
    deck.replaceChildren(...cards.map((card, i) => (card
      ? h("div", { class: "card" }, h("span", { class: "leise kicker" }, card.category), h("span", { class: "card-text" }, card.text),
          h("div", { class: "reihe" },
            h("button", { type: "button", class: "knopf small", onclick: async () => { cards[i] = (await draw(1, others()))[0] || card; deal(i); } }, "Neu ziehen"),
            h("button", { type: "button", class: "knopf small", onclick: () => { cards[i] = null; deal(i); } }, "Weglassen")))
      : h("div", { class: "card none" }, h("button", { type: "button", class: "knopf small", onclick: async () => { cards[i] = (await draw(1, others()))[0] || null; deal(i); } }, "Zutat ziehen")))));
    if (focus != null) deck.children[focus]?.querySelector("button")?.focus();
  }
  deal();
  drawDraft();

  start.addEventListener("click", async () => {
    start.disabled = true;
    problem.hidden = true;
    try {
      const { id } = await send("/api/worlds", { text: text.value, ...settings(), ...(draft.idea != null ? { idea: draft.idea, draft: draft.id } : {}) });
      location.hash = `#/w/${id}/entstehung`;
    } catch (err) {
      problem.replaceChildren(h("span", {}, explain(err)), err.code === "busy" && err.id && h("a", { class: "knopf", href: `#/w/${err.id}/entstehung` }, "Zur Welt, die gerade entsteht"));
      problem.hidden = false;
      start.disabled = false;
    }
  });

  const pick = (option) => {
    const input = h("input", { type: "radio", name: "play", value: option.id, checked: play === option.id });
    input.addEventListener("change", () => { play = option.id; });
    return h("label", { class: "pick" }, input, h("span", {}, h("strong", {}, option.label), h("span", { class: "pick-text" }, option.text)));
  };

  return {
    title: "Neue Welt",
    view: { nodes: [h("div", { class: "inhalt", tabindex: "-1" }, h("div", { class: "lauf" }, h("div", { class: "text" },
      h("header", {}, h("p", { class: "leise kicker" }, "Neue Welt"), h("h1", {}, "Woraus soll sie entstehen?"),
        h("p", { class: "lead" }, "Du gibst höchstens die Richtung vor. Was in der Welt wahr ist, wird geschrieben und versiegelt, bevor du sie betrittst.")),
      h("div", { class: "field auftrag" }, seedLabel, text, changeRow, draftRow, draftNote, draftProblem),
      h("div", {}, h("h3", {}, "Drei Zutaten vom Zufall"),
        h("p", { class: "leise" }, "Das Programm zieht sie, damit keine Welt der anderen gleicht. Der Weltenbauer muss jede verarbeiten, darf sie aber frei deuten."), deck),
      h("div", {}, h("h3", {}, "Führung (freiwillig)"),
        h("p", { class: "leise" }, "Wie frei oder geführt soll das Spiel sein? Du kannst es während des Spiels unter «Ansicht» ändern."), lead.el),
      h("fieldset", { class: "picks row" }, h("legend", {}, "Spielweise"), PLAY.map(pick)),
      h("div", { class: "field style-field" }, h("label", { for: "style" }, "Erzählstil (freiwillig)"), style.input, style.chips,
        h("p", { class: "leise fine" }, `Wie die Welt geschrieben und später erzählt wird. Leer heisst: Die Welt findet ihren eigenen Ton. ${STYLE_NOTE}`)),
      h("div", {}, h("h3", {}, "Vorgaben (freiwillig)"),
        h("p", { class: "leise" }, "Setze, was dir wichtig ist. Was du offen lässt, entscheidet der Weltenbauer."), knobs.el),
      h("div", { class: "reihe" }, start,
        h("button", { type: "button", class: "knopf", onclick: async () => { cards = await draw(3, []); deal(); } }, "Alle neu ziehen"),
        h("a", { class: "knopf", href: "#/" }, "Zurück")),
      h("p", { class: "leise" }, "Das Schreiben dauert einige Minuten und läuft über dein Claude-Abo. Du kannst dabei zusehen."),
      problem)))] },
  };
}

// ---- A world being written ---------------------------------------------------------------

export function genesisPage(id) {
  const g = { status: "writing", premise: null, stages: {}, chars: {}, entries: [], sealed: {}, threads: 0, events: 0, roles: 0, traits: 0, rules: 0, error: null, written: null, fresh: [] };
  const scribe = createScribe(id);
  const els = {
    stages: h("ol", { class: "stages" }),
    head: h("header", {}),
    time: h("p", { class: "genesis-time" }),
    tally: h("p", { class: "tally-line" }),
    kinds: h("div", { class: "kinds" }),
    actions: h("div", { class: "reihe" }),
    note: h("p", { class: "leise" }),
  };
  els.numbers = h("div", { class: "genesis-numbers", hidden: true }, els.tally, els.kinds);
  let source = null;
  let desk = {};
  let numbers = false; // counts are shown only to who chose to see everything beforehand
  const choice = h("div", {});
  const drawChoice = () => choice.replaceChildren(previewField(numbers ? "alles" : "wenig", (value) => setNumbers(value === "alles", true)));
  let ticker = null;
  // When the running step began, as far as this page knows. Joined halfway, it knows only a lower bound.
  const clock = { started: null, exact: true };

  const current = () => STAGES.find((stage) => g.stages[stage.id]?.state !== "done") || null;

  function drawStages() {
    els.stages.replaceChildren(...STAGES.map((stage) => {
      const st = g.stages[stage.id] || {};
      const writing = st.state === "writing" && g.status === "writing";
      const chars = numbers && g.chars[stage.id] ? ` ${g.chars[stage.id].toLocaleString("de-CH")} Zeichen` : "";
      const detail = st.state === "done" ? (st.ms ? `fertig nach ${seconds(st.ms)}` : "fertig") : writing ? `${stage.doing} …${chars}` : "steht noch aus";
      return h("li", { class: `stage ${st.state === "done" ? "done" : writing ? "writing" : ""}` },
        line(st.state === "done" ? LINES.check : writing ? LINES.quill : LINES.ring), h("div", {}, h("b", {}, stage.label), h("small", { class: "leise" }, detail)));
    }));
  }

  // Of the world itself only its title shows here, once it has one: the spine of the book.
  function drawHead() {
    const st = g.status;
    els.head.replaceChildren(...[
      h("p", { class: "leise kicker" }, st === "ready" ? "Geschrieben" : st === "paused" ? "Angehalten" : st === "failed" ? "Unterbrochen" : "Eine Welt entsteht"),
      h("h1", {}, g.premise?.title || "Noch ohne Namen"),
      !g.premise?.title && h("p", { class: "lead" }, "Zuerst wird festgelegt, was für eine Welt das ist. Ihren Namen siehst du, sobald er feststeht."),
    ].filter(Boolean));
  }

  function drawTime() {
    const span = (ms) => { const all = Math.round(ms / 1000); return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, "0")}`; };
    const done = STAGES.reduce((ms, stage) => ms + (g.stages[stage.id]?.state === "done" ? Number(g.stages[stage.id].ms) || 0 : 0), 0);
    const running = g.status === "writing" && clock.started != null ? Date.now() - clock.started : 0;
    const step = STAGES.indexOf(current()) + 1;
    const text = g.status === "ready" || !step
      ? `Alle ${STAGES.length} Schritte sind geschrieben${done ? `, in ${span(done)} Minuten` : ""}.`
      : `Schritt ${step} von ${STAGES.length}${done + running > 0 ? `, Schreibzeit bisher ${clock.exact || g.status !== "writing" ? "" : "mehr als "}${span(done + running)}` : ""}.`;
    if (els.time.textContent !== text) els.time.textContent = text;
    clearInterval(ticker);
    ticker = g.status === "writing" ? setInterval(drawTime, 1000) : null;
  }

  // The names of what is written stay in the book. Even the counts stay out of sight unless
  // asked for, so a player can enter the world knowing next to nothing.
  function drawKinds() {
    // A world opened again lists only the kinds its figure has met; the names for these rows come with the counts.
    const kinds = g.premise?.kinds?.length ? g.premise.kinds : g.kindList || [];
    // A world opened again says how much of each kind is written (`written`); what arrives after that is counted on top.
    const count = (kind) => (g.written ? (Number(g.written[kind.id]) || 0) + g.fresh.filter((e) => e.kind === kind.id).length : g.entries.filter((e) => e.kind === kind.id).length);
    // A kind nothing is written for has no row: a world need not fill every kind.
    els.kinds.replaceChildren(...kinds.map((kind) => [kind, count(kind)]).filter(([, n]) => n > 0).map(([kind, n]) => h("div", { class: "stueck" }, glyph(kind.icon), h("div", {},
      h("strong", {}, kind.plural || kind.name), h("span", { class: "leise" }, ` ${n} geschrieben`),
      h("div", { class: "tokens", "aria-hidden": "true" }, Array.from({ length: n }, () => h("i", {})))))));
  }

  function drawTally() {
    const sealed = g.sealed;
    const item = (n, one, many) => n > 0 && `${n} ${n === 1 ? one : many}`;
    const parts = [
      item(g.entries.length, "Eintrag bekannt", "Einträge bekannt"),
      item(sealed.entries, "Eintrag versiegelt", "Einträge versiegelt"),
      item(sealed.secrets, "Geheimnis versiegelt", "Geheimnisse versiegelt"),
      item(g.threads, "offener Faden", "offene Fäden"),
      item(sealed.threads, "Faden versiegelt", "Fäden versiegelt"),
      item(g.events, "Ereignis angekündigt", "Ereignisse angekündigt"),
      item(sealed.events, "Ereignis versiegelt", "Ereignisse versiegelt"),
      item(g.roles, "Einstieg", "Einstiege"),
      item(g.traits, "Wert", "Werte"),
      item(g.rules, "Regel bekannt", "Regeln bekannt"),
      item(sealed.rules, "Regel versiegelt", "Regeln versiegelt"),
      item(sealed.abilities, "Können versiegelt", "Können versiegelt"),
    ].filter(Boolean);
    els.tally.replaceChildren(...(parts.length ? parts.map((part) => h("span", {}, part)) : [h("span", { class: "leise" }, "Noch ist nichts gezählt.")]));
  }

  function setNumbers(on, save) {
    numbers = on;
    drawChoice();
    els.numbers.hidden = !on;
    drawStages();
    if (save) { desk = { ...desk, vorab: on ? "alles" : "wenig" }; delete desk.zahlen; saveDesk(id, desk).catch(() => {}); }
  }

  function drawActions() {
    const again = async () => { try { await resumeWorld(id); g.status = "writing"; g.error = null; redraw(); listen(); } catch (err) { g.error = err; g.status = "failed"; drawHead(); drawActions(); } };
    const bin = async () => { if (await trashAfterAsking(id)) location.hash = "#/"; };
    const st = g.status;
    els.actions.replaceChildren(...[
      st === "ready" && h("a", { class: "knopf haupt", href: `#/w/${id}` }, "Zur Welt"),
      st === "writing" && h("button", { type: "button", class: "knopf", onclick: () => stopWorld(id).catch(() => {}) }, "Anhalten"),
      (st === "paused" || st === "failed") && h("button", { type: "button", class: "knopf haupt", onclick: again }, "Weiterschreiben"),
      (st === "paused" || st === "failed") && h("button", { type: "button", class: "knopf", onclick: bin }, "Weglegen"),
    ].filter(Boolean));
    els.note.textContent = "";
    els.note.append(h("span", {},
      st === "ready" ? "Was geschrieben ist, gilt. Versiegeltes kommt erst im Spiel ans Licht." :
      st === "failed" ? explain(g.error) :
      st === "paused" ? "Angehalten. Fertige Schritte bleiben erhalten; der angefangene wird neu geschrieben." :
      "Du kannst die Seite verlassen. Geschrieben wird weiter, solange Kodex läuft."));
  }

  function redraw() { drawStages(); drawHead(); drawTime(); drawKinds(); drawTally(); drawActions(); }

  /** Writing has stopped before the end, by wish or by failure. */
  function halt(status, error = null) {
    g.status = status;
    if (error) g.error = error;
    source?.close();
    scribe.pause(current()?.label);
    drawStages(); drawHead(); drawTime(); drawActions();
  }

  function apply(ev) {
    if (ev.t === "snapshot") {
      const w = ev.world;
      Object.assign(g, {
        status: w.status, premise: w.premise, stages: w.stages || {}, error: w.error, chars: {},
        entries: (w.entries || []).filter((e) => !e.unwritten && e.known !== false),
        threads: (w.threads || []).length, events: (w.events || []).length, roles: (w.roles || []).length,
        traits: (w.traits || []).length, rules: (w.rules || []).length, sealed: { ...w.sealed },
        written: w.written?.kinds && typeof w.written.kinds === "object" ? w.written.kinds : null, fresh: [],
        kindList: Array.isArray(w.written?.kindList) ? w.written.kindList : [],
      });
      if (w.premise?.theme) setWorldTheme(w.premise.theme);
      const running = STAGES.find((stage) => g.stages[stage.id]?.state === "writing");
      if (g.status === "ready") scribe.finish("Geschrieben");
      else if (g.status !== "writing") scribe.pause(current()?.label);
      else {
        // A step already under way was begun before this page looked: its time and its text so far are not known here.
        clock.started = running ? Date.now() : null;
        clock.exact = !running;
        scribe.begin((running || current())?.label || "", !!running);
      }
      return redraw();
    }
    if (ev.t === "stage") {
      const start = ev.state === "start";
      g.stages[ev.stage] = { state: start ? "writing" : "done", ms: ev.ms };
      const stage = STAGES.find((x) => x.id === ev.stage);
      if (start) { g.chars[ev.stage] = 0; clock.started = Date.now(); clock.exact = true; scribe.begin(stage?.label || ""); } else { clock.started = null; scribe.seal(); }
      drawStages();
      return drawTime();
    }
    if (ev.t === "tick") {
      const before = g.chars[ev.stage];
      g.chars[ev.stage] = ev.chars;
      if (before != null) scribe.write(ev.chars - before);
      return numbers ? drawStages() : undefined;
    }
    if (ev.t === "premise") { g.premise = ev.premise; if (ev.premise?.theme) setWorldTheme(ev.premise.theme); drawHead(); return drawKinds(); }
    const more = (key) => { g.sealed[key] = (g.sealed[key] || 0) + 1; };
    if (ev.t === "truth") g.sealed.secrets = ev.secrets;
    else if (ev.t === "thread") { if (ev.known) g.threads++; else more("threads"); }
    else if (ev.t === "entry") { if (ev.known) { g.entries.push(ev); g.fresh.push(ev); drawKinds(); } else more("entries"); }
    else if (ev.t === "event") { if (ev.known) g.events++; else more("events"); }
    else if (ev.t === "role") g.roles++;
    else if (ev.t === "rules") { g.traits = Number(ev.traits) || 0; g.rules = Array.isArray(ev.known) ? ev.known.length : Number(ev.known) || 0; g.sealed.rules = Number(ev.sealed) || 0; }
    else if (ev.t === "done") { g.status = "ready"; g.sealed = { ...g.sealed, ...ev.sealed }; source?.close(); scribe.finish("Geschrieben"); return redraw(); }
    else if (ev.t === "failed") return halt("failed", ev);
    else if (ev.t === "stopped") return halt("paused");
    else if (ev.t === "idle") { source?.close(); return; }
    drawTally();
  }

  function listen() {
    source?.close();
    source = new EventSource(eventsUrl(id));
    source.onmessage = (msg) => { try { apply(JSON.parse(msg.data)); } catch { /* a line that cannot be read is skipped */ } };
    source.onerror = () => { if (source.readyState === EventSource.CLOSED) return; if (g.status === "writing") halt("paused"); else source.close(); };
  }

  redraw();
  listen();
  drawChoice();
  loadDesk(id).then((saved) => { desk = saved && typeof saved === "object" ? saved : {}; if (previewOf(desk) === "alles") setNumbers(true, false); });
  return {
    title: "Eine Welt entsteht",
    view: {
      nodes: [h("div", { class: "inhalt", tabindex: "-1" }, h("div", { class: "genesis" },
        h("aside", { class: "genesis-side", "aria-label": "Fortschritt" }, els.stages, els.time, els.actions, els.note,
          h("div", { class: "genesis-switch" }, h("h2", { class: "genesis-choice" }, PREVIEW_NAME), choice, h("p", { class: "leise fine" }, PREVIEW_NOTE))),
        h("div", { class: "genesis-main" }, els.head, scribe.el, els.numbers)))],
      leave: () => { source?.close(); clearInterval(ticker); scribe.stop(); },
    },
  };
}

/** What is shown when a page cannot be loaded. */
export function errorPage(err) {
  const gone = err?.status === 404;
  return {
    title: "Kodex",
    view: { nodes: [h("div", { class: "inhalt", tabindex: "-1" }, h("div", { class: "lauf" }, h("div", { class: "text" },
      h("header", {}, h("h1", {}, gone ? "Diese Welt gibt es nicht" : "Das hat nicht geklappt"), h("p", { class: "lead" }, gone ? "Vielleicht liegt sie im Papierkorb." : explain(err))),
      h("div", { class: "reihe" }, h("a", { class: "knopf haupt", href: "#/" }, "Zu den Welten")))))] },
  };
}
