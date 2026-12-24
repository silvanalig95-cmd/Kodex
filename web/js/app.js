// The game's pages: the library of worlds, the making of a new one, and the Kodex itself.
// All text that comes from a world is put on the page as text, never as markup.

import { hasIcon, icon } from "./icons.js";
import { parseRefs, plainText } from "./refs.js";
import { STAGES, STATUS } from "./vocab.js";

const view = document.getElementById("view");

// ---- Small helpers ---------------------------------------------------------------------

/** Builds an element. `html` is used for the program's own icons only. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "html") el.innerHTML = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...kids.flat(Infinity).filter((kid) => kid != null && kid !== false));
  return el;
}

const ic = (name) => h("span", { html: icon(hasIcon(name) ? name : "secret-book"), style: "display:contents" });
const pig = (name) => (/^[a-z]+$/.test(name || "") ? `--pig: var(--pig-${name})` : null);
const sigil = (iconName, pigment, cls = "") => h("span", { class: `sigil ${cls}`, style: pig(pigment) }, ic(iconName));
const badge = (status) => h("span", { class: `badge ${status}`, title: STATUS[status]?.hint }, STATUS[status]?.label || status);
const sealedBadge = () => h("span", { class: "badge sealed", title: "Wahr, aber zu Beginn nicht bekannt." }, "versiegelt");
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const seconds = (ms) => (ms >= 60000 ? `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s` : `${Math.round(ms / 1000)} s`);

async function api(path, options) {
  const res = await fetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), data, { status: res.status });
  return data;
}
const send = (path, body, method = "POST") => api(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });

/** Asks before something that cannot simply be taken back. */
function ask({ title, text, yes, no = "Abbrechen" }) {
  return new Promise((resolve) => {
    const done = (answer) => { dialog.close(); dialog.remove(); resolve(answer); };
    const dialog = h("dialog", { oncancel: () => done(false) },
      h("h2", {}, title), h("p", {}, text),
      h("div", { class: "actions" }, h("button", { class: "btn quiet", onclick: () => done(false) }, no), h("button", { class: "btn", onclick: () => done(true) }, yes)));
    document.body.append(dialog);
    dialog.showModal();
  });
}

const ERRORS = {
  "no-cli": "Claude Code wurde auf diesem Computer nicht gefunden. Installiere es und melde dich einmal mit dem Befehl „claude“ an.",
  login: "Claude Code ist nicht angemeldet. Öffne ein Terminal, starte „claude“ und melde dich mit deinem Claude-Konto an. Starte Kodex danach über „Kodex starten“ und nicht aus der Claude-App heraus.",
  limit: "Das Limit deines Claude-Abos ist im Moment erreicht. Was fertig ist, bleibt erhalten; setze später fort.",
  busy: "Es wird gerade schon eine Welt geschrieben. Warte, bis sie fertig ist, oder halte sie an.",
};
const explain = (err) => ERRORS[err?.code] || err?.message || "Etwas ist schiefgegangen.";

// ---- The open book ---------------------------------------------------------------------

let book = null; // { id, full, world, byId, kinds }

async function openBook(id, full) {
  if (book?.id === id && book.full === full) return book;
  const world = await api(`/api/worlds/${encodeURIComponent(id)}${full ? "?view=full" : ""}`);
  book = { id, full, world, byId: new Map(world.entries.map((e) => [e.id, e])), kinds: new Map((world.premise?.kinds || []).map((k) => [k.id, k])) };
  return book;
}

const hidden = (thing) => thing.known === false; // only ever set behind the curtain
const entryIcon = (e) => e.icon || book.kinds.get(e.kind)?.icon || "secret-book";
const entryPigment = (e) => book.kinds.get(e.kind)?.pigment || "umbra";
const entrySigil = (e, cls = "") => sigil(entryIcon(e), entryPigment(e), `${cls} ${e.unwritten ? "unwritten" : ""}`);
const entryHref = (id) => `#/w/${book.id}/e/${encodeURIComponent(id)}`;

/** A world's text with its links made clickable. */
function rich(text) {
  return parseRefs(text).map((part) => {
    const target = part.ref && book.byId.get(part.ref);
    if (!target) return part.text;
    return h("a", { class: `ref ${hidden(target) ? "hidden-ref" : ""}`, href: entryHref(target.id), style: pig(entryPigment(target)), "data-peek": target.id }, part.text);
  });
}
const mentions = (text, id) => parseRefs(text).some((p) => p.ref === id);
const entryTexts = (e) => [e.summary, ...e.facts.map((f) => f.text)];
const chip = (e) => h("a", { class: "chip", href: entryHref(e.id), style: pig(entryPigment(e)), "data-peek": e.id }, entrySigil(e), e.name);

// ---- A glance at an entry on hovering its name -------------------------------------------

let peek = null;
function hidePeek() { peek?.remove(); peek = null; }
function showPeek(anchor) {
  hidePeek();
  const e = book?.byId.get(anchor.dataset.peek);
  if (!e) return;
  peek = h("div", { class: "peek", role: "tooltip" }, entrySigil(e), h("small", {}, e.unwritten ? "noch ungeschrieben" : book.kinds.get(e.kind)?.name || ""), h("b", {}, e.name), h("span", {}, plainText(e.summary) || "Erwähnt, aber noch nicht ausgeschrieben."));
  document.body.append(peek);
  const a = anchor.getBoundingClientRect();
  const p = peek.getBoundingClientRect();
  const top = a.bottom + 8 + p.height > innerHeight ? a.top - p.height - 8 : a.bottom + 8;
  peek.style.left = `${Math.max(8, Math.min(a.left, innerWidth - p.width - 8))}px`;
  peek.style.top = `${Math.max(8, top)}px`;
}
for (const [on, off] of [["mouseover", "mouseout"], ["focusin", "focusout"]]) {
  document.addEventListener(on, (ev) => { const a = ev.target.closest?.("[data-peek]"); if (a) showPeek(a); });
  document.addEventListener(off, (ev) => { if (ev.target.closest?.("[data-peek]")) hidePeek(); });
}
addEventListener("scroll", hidePeek, { passive: true });

// ---- Library ---------------------------------------------------------------------------

const STATE_WORDS = { writing: "wird geschrieben", paused: "angehalten", failed: "unterbrochen" };

function bookCard(w) {
  const ready = w.status === "ready";
  const pigments = (w.sigils || []).map((s) => s.pigment).filter((p) => /^[a-z]+$/.test(p));
  const step = 100 / (pigments.length || 1);
  const spine = pigments.length ? `--spine: linear-gradient(${pigments.map((p, i) => `var(--pig-${p}) ${i * step}% ${(i + 1) * step}%`).join(", ")})` : null;
  return h("a", { class: "book", href: `#/w/${w.id}${ready ? "" : "/entstehung"}`, style: spine },
    h("h2", {}, w.title || "Eine Welt ohne Namen"),
    w.tagline && h("p", { class: "tagline" }, w.tagline),
    h("div", { class: "sigils" }, (w.sigils || []).map((s) => sigil(s.icon, s.pigment))),
    h("footer", {},
      ready ? `${plural(w.known, "Eintrag", "Einträge")} bekannt · ${w.sealed} versiegelt` : h("span", { class: "badge open" }, STATE_WORDS[w.status] || w.status),
      h("span", {}, "· " + new Date(w.createdAt).toLocaleDateString("de-CH", { day: "numeric", month: "long", year: "numeric" }))));
}

async function showLibrary() {
  const [{ worlds }, health] = await Promise.all([api("/api/worlds"), api("/api/health")]);
  show(h("section", {},
    h("header", { class: "shelf-head" },
      h("h1", {}, "Deine Welten"),
      h("p", {}, worlds.length ? "Jede Welt ist ein eigenes Buch. Was darin geschrieben steht, gilt." : "Das Regal ist noch leer. Lass die erste Welt schreiben.")),
    !health.ok && h("p", { class: "alert", style: "margin-bottom:20px" }, ERRORS["no-cli"]),
    h("div", { class: "books" },
      h("a", { class: "book new", href: "#/neu" }, h("span", { class: "plus", html: icon("quill-ink") }), h("h2", {}, "Neue Welt"), h("p", { class: "note" }, "Ein Anstoß von dir, drei Zutaten vom Zufall, der Rest wird geschrieben.")),
      worlds.map(bookCard)),
    h("p", { class: "note where" }, "Spielstände liegen als Dateien auf diesem Computer: ", h("code", {}, health.saves))));
}

// ---- New world -------------------------------------------------------------------------

async function showNew() {
  let cards = (await api("/api/ingredients?count=3")).ingredients;
  const text = h("textarea", { id: "seed", maxlength: 2000, placeholder: "Zum Beispiel: Etwas am Meer, eher Rätsel als Kampf. Oder: Science-Fiction, aber ruhig. Oder gar nichts." });
  const deck = h("div", { class: "cards" });
  const problem = h("p", { class: "alert", hidden: true });
  const start = h("button", { class: "btn" }, "Welt schreiben lassen");

  const draw = async (count, without) => (await api(`/api/ingredients?count=${count}&without=${encodeURIComponent(without.join("|"))}`)).ingredients;
  function deal() {
    deck.replaceChildren(...cards.map((card, i) =>
      card
        ? h("div", { class: "card" }, h("span", { class: "kicker" }, card.category), h("span", { class: "text" }, card.text),
            h("div", { class: "acts" },
              h("button", { class: "linkbtn", onclick: async () => { cards[i] = (await draw(1, cards.filter(Boolean).map((c) => c.category)))[0] || card; deal(); } }, "neu ziehen"),
              h("button", { class: "linkbtn", onclick: () => { cards[i] = null; deal(); } }, "weglassen")))
        : h("div", { class: "card empty" }, h("button", { class: "linkbtn", onclick: async () => { cards[i] = (await draw(1, cards.filter(Boolean).map((c) => c.category)))[0] || null; deal(); } }, "Zutat ziehen"))));
  }
  deal();

  start.addEventListener("click", async () => {
    start.disabled = true;
    problem.hidden = true;
    try {
      const { id } = await send("/api/worlds", { text: text.value, ingredients: cards.filter(Boolean) });
      location.hash = `#/w/${id}/entstehung`;
    } catch (err) {
      problem.replaceChildren(explain(err), err.code === "busy" && err.id ? h("a", { href: `#/w/${err.id}/entstehung`, style: "margin-left:8px" }, "Zur Welt, die gerade entsteht") : "");
      problem.hidden = false;
      start.disabled = false;
    }
  });

  show(h("section", { class: "page narrow" },
    h("p", { class: "kicker" }, "Neue Welt"),
    h("h1", {}, "Woraus soll sie entstehen?"),
    h("p", { class: "lead" }, "Du gibst höchstens die Richtung vor. Was in der Welt wahr ist, wird geschrieben und versiegelt, bevor du sie betrittst."),
    h("label", { class: "field", for: "seed" }, h("span", { class: "ui" }, "Dein Anstoß (freiwillig)"), text),
    h("h2", {}, "Drei Zutaten vom Zufall"),
    h("p", { class: "note" }, "Das Programm zieht sie, damit keine Welt der anderen gleicht. Der Weltenbauer muss jede verarbeiten, darf sie aber frei deuten."),
    deck,
    h("div", { class: "actions" }, start,
      h("button", { class: "btn quiet", onclick: async () => { cards = await draw(3, []); deal(); } }, "Alle neu ziehen"),
      h("a", { class: "btn quiet", href: "#/" }, "Zurück")),
    h("p", { class: "note", style: "margin-top:14px" }, "Das Schreiben dauert etwa fünf bis sechs Minuten und läuft über dein Claude-Abo. Du kannst dabei zusehen."),
    problem));
}

// ---- A world being written ---------------------------------------------------------------

function showGenesis(id) {
  const g = { status: "writing", premise: null, stages: {}, chars: {}, entries: [], sealed: { entries: 0, events: 0, threads: 0, secrets: 0 }, threads: [], events: [], roles: [], error: null };
  const els = {
    stages: h("ol", { class: "stages" }),
    head: h("header", {}),
    body: h("div", {}),
    tally: h("div", { class: "tally", "aria-live": "polite" }),
    extras: h("div", {}),
    actions: h("div", { class: "actions" }),
    note: h("p", { class: "note" }),
  };
  const blocks = new Map(); // kind id -> { tokens, count }
  let source = null;

  function drawStages() {
    els.stages.replaceChildren(...STAGES.map((s) => {
      const st = g.stages[s.id] || {};
      const writing = st.state === "writing" && g.status === "writing";
      const detail = st.state === "done" ? (st.ms ? `fertig nach ${seconds(st.ms)}` : "fertig") : writing ? `${s.doing} …${g.chars[s.id] ? ` ${g.chars[s.id].toLocaleString("de-CH")} Zeichen` : ""}` : "steht noch aus";
      return h("li", { class: `stage ${st.state === "done" ? "done" : writing ? "writing" : ""}` },
        h("span", { class: "dot", html: st.state === "done" ? icon("check-mark") : writing ? icon("quill-ink") : "" }), h("b", {}, s.label), h("small", {}, detail));
    }));
  }

  function drawHead() {
    const p = g.premise;
    els.head.replaceChildren(
      h("p", { class: "kicker" }, g.status === "ready" ? "Geschrieben" : "Eine Welt entsteht"),
      h("h1", { class: p ? "stamp" : "" }, p?.title || "Noch ohne Namen"),
      h("p", { class: "lead" }, p?.tagline || "Zuerst wird festgelegt, was für eine Welt das ist. Das dauert etwa eine Minute."));
  }

  function block(kindId) {
    if (blocks.has(kindId)) return blocks.get(kindId);
    const kind = g.premise?.kinds.find((k) => k.id === kindId) || { id: kindId, plural: "Weiteres", icon: "secret-book", pigment: "umbra", count: 0 };
    const count = h("small", {});
    const tokens = h("div", { class: "tokens" });
    els.body.append(h("section", { class: "kind-block" }, h("div", { class: "kind-head" }, sigil(kind.icon, kind.pigment), kind.plural, count), tokens));
    const b = { kind, tokens, count, n: 0 };
    blocks.set(kindId, b);
    return b;
  }

  function drawKinds() {
    els.body.replaceChildren();
    blocks.clear();
    for (const kind of g.premise?.kinds || []) block(kind.id);
    for (const e of g.entries) addToken(e, false);
    countKinds();
  }
  function countKinds() {
    for (const b of blocks.values()) b.count.textContent = b.n ? `${b.n} bekannt` : "noch keine";
  }
  function addToken(e, fresh = true) {
    const b = block(e.kind);
    b.n++;
    b.tokens.append(h("a", { class: `token ${fresh ? "stamp" : ""}`, title: e.summary, href: g.status === "ready" ? `#/w/${id}/e/${encodeURIComponent(e.id)}` : null }, sigil(e.icon || b.kind.icon, b.kind.pigment), h("span", {}, e.name)));
  }

  function drawTally() {
    const s = g.sealed;
    const item = (n, one, many, sealed) => n > 0 && h("span", { class: sealed ? "is-sealed" : "" }, sealed && ic("wax-seal"), h("b", {}, n), n === 1 ? one : many);
    els.tally.replaceChildren(...[
      item(g.entries.length, "Eintrag bekannt", "Einträge bekannt"),
      item(s.entries, "Eintrag versiegelt", "Einträge versiegelt", true),
      item(s.secrets, "Geheimnis versiegelt", "Geheimnisse versiegelt", true),
      item(g.threads.length, "offener Faden", "offene Fäden"),
      item(s.threads, "Faden versiegelt", "Fäden versiegelt", true),
      item(g.events.length, "Ereignis angekündigt", "Ereignisse angekündigt"),
      item(s.events, "Ereignis versiegelt", "Ereignisse versiegelt", true),
      item(g.roles.length, "Einstieg", "Einstiege"),
    ].filter(Boolean));
  }

  function drawActions() {
    const again = async () => { try { await send(`/api/worlds/${id}/resume`); listen(); } catch (err) { g.error = err; drawActions(); } };
    const bin = async () => {
      if (!(await ask({ title: "Welt weglegen?", text: "Sie kommt in den Papierkorb im Ordner der Spielstände und verschwindet aus dem Regal.", yes: "In den Papierkorb" }))) return;
      await api(`/api/worlds/${id}`, { method: "DELETE" });
      location.hash = "#/";
    };
    const s = g.status;
    els.actions.replaceChildren(...[
      s === "ready" && h("a", { class: "btn", href: `#/w/${id}` }, "Kodex aufschlagen"),
      s === "writing" && h("button", { class: "btn quiet", onclick: () => send(`/api/worlds/${id}/stop`) }, "Anhalten"),
      (s === "paused" || s === "failed") && h("button", { class: "btn", onclick: again }, "Weiterschreiben"),
      (s === "paused" || s === "failed") && h("button", { class: "btn quiet", onclick: bin }, "Weglegen"),
    ].filter(Boolean));
    els.note.textContent =
      s === "ready" ? "Was geschrieben ist, gilt. Versiegeltes kommt erst im Spiel ans Licht." :
      s === "failed" ? explain(g.error) :
      s === "paused" ? "Angehalten. Fertige Abschnitte bleiben erhalten; der angefangene wird neu geschrieben." :
      "Du kannst die Seite verlassen. Geschrieben wird weiter, solange Kodex läuft.";
  }

  function redraw() { drawStages(); drawHead(); drawKinds(); drawTally(); drawActions(); }

  function apply(ev) {
    if (ev.t === "snapshot") {
      const w = ev.world;
      Object.assign(g, { status: w.status, premise: w.premise, stages: w.stages || {}, entries: w.entries.filter((e) => !e.unwritten), threads: w.threads, events: w.events, roles: w.roles, error: w.error });
      g.sealed = { ...w.sealed };
      return redraw();
    }
    if (ev.t === "stage") { g.stages[ev.stage] = { state: ev.state === "start" ? "writing" : "done", ms: ev.ms }; return drawStages(); }
    if (ev.t === "tick") { g.chars[ev.stage] = ev.chars; return drawStages(); }
    if (ev.t === "premise") { g.premise = ev.premise; drawHead(); return drawKinds(); }
    if (ev.t === "truth") g.sealed.secrets = ev.secrets;
    else if (ev.t === "thread") ev.known ? g.threads.push(ev) : g.sealed.threads++;
    else if (ev.t === "entry") { if (ev.known) { g.entries.push(ev); addToken(ev); countKinds(); } else g.sealed.entries++; }
    else if (ev.t === "event") ev.known ? g.events.push(ev) : g.sealed.events++;
    else if (ev.t === "role") g.roles.push(ev);
    else if (ev.t === "done") { g.status = "ready"; g.sealed = { ...g.sealed, ...ev.sealed }; source?.close(); return redraw(); }
    else if (ev.t === "failed") { g.status = "failed"; g.error = ev; source?.close(); drawStages(); return drawActions(); }
    else if (ev.t === "stopped") { g.status = "paused"; source?.close(); drawStages(); return drawActions(); }
    else if (ev.t === "idle") { source?.close(); return; }
    drawTally();
  }

  function listen() {
    source?.close();
    source = new EventSource(`/api/worlds/${encodeURIComponent(id)}/events`);
    source.onmessage = (msg) => apply(JSON.parse(msg.data));
    source.onerror = () => { if (source.readyState === EventSource.CLOSED) return; source.close(); if (g.status === "writing") { g.status = "paused"; drawStages(); drawActions(); } };
  }

  redraw();
  show(h("section", { class: "genesis" },
    h("aside", { class: "genesis-side" }, els.stages, els.actions, els.note),
    h("div", { class: "page" }, els.head, els.tally, els.body)), () => source?.close());
  listen();
}

// ---- The Kodex -------------------------------------------------------------------------

function indexFor(route) {
  const w = book.world;
  const base = `#/w/${book.id}`;
  const row = (href, label, mark, cls = "") => h("a", { class: `row ${cls}`, href, "aria-current": location.hash === href ? "page" : null }, mark, h("span", {}, label));
  const groups = [...book.kinds.values()].map((kind) => ({ kind, entries: w.entries.filter((e) => e.kind === kind.id) }));
  const stubs = w.entries.filter((e) => e.unwritten);
  const list = h("div", {});
  for (const { kind, entries } of groups) {
    if (!entries.length) continue;
    entries.sort((a, b) => a.name.localeCompare(b.name, "de"));
    list.append(h("section", { class: "group" },
      h("h3", {}, kind.plural, h("small", {}, String(entries.length))),
      entries.map((e) => row(entryHref(e.id), e.name, entrySigil(e), hidden(e) ? "is-hidden" : ""))));
  }
  if (stubs.length) list.append(h("section", { class: "group" }, h("h3", {}, "Erwähnt", h("small", {}, String(stubs.length))), stubs.map((e) => row(entryHref(e.id), e.name, entrySigil(e), hidden(e) ? "is-hidden" : ""))));
  if (!book.full && w.sealed.entries) list.append(h("p", { class: "sealed-note" }, ic("wax-seal"), `${plural(w.sealed.entries, "Eintrag", "Einträge")} versiegelt`));

  const search = h("input", { type: "search", placeholder: "Im Kodex suchen", "aria-label": "Im Kodex suchen" });
  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    for (const group of list.querySelectorAll(".group")) {
      let any = false;
      for (const a of group.querySelectorAll("a.row")) { const hit = !q || a.textContent.toLowerCase().includes(q); a.hidden = !hit; any ||= hit; }
      group.hidden = !any;
    }
  });

  const curtain = h("button", { class: "btn quiet small" }, book.full ? "Vorhang schließen" : "Hinter den Vorhang schauen");
  curtain.addEventListener("click", async () => {
    if (!book.full && !(await ask({ title: "Hinter den Vorhang schauen?", text: "Du siehst dann alles, was in dieser Welt versiegelt ist: Geheimnisse, verborgene Einträge, kommende Ereignisse. Zum Prüfen gedacht, nicht zum Spielen.", yes: "Alles zeigen" }))) return;
    const full = !book.full;
    book = null;
    await openBook(route.id, full);
    if (!full && route.name === "wahrheit") location.hash = base;
    else render();
  });

  const body = h("div", { class: "index-body" },
    search,
    row(base, "Titelseite", ic("open-book")),
    row(`${base}/kalender`, "Kalender", ic("hourglass")),
    row(`${base}/faeden`, "Fäden", ic("mesh-network")),
    book.full && row(`${base}/wahrheit`, "Die Wahrheit", ic("wax-seal"), "is-hidden"),
    list,
    h("div", { class: "index-foot" }, curtain, h("a", { class: "linkbtn", href: "#/", style: "color:inherit" }, "Zurück zu den Welten")));
  const nav = h("nav", { class: "index", "aria-label": "Inhalt des Kodex" }, h("a", { class: "index-title", href: base }, w.premise.title));
  nav.append(h("button", { class: "btn quiet small index-toggle", onclick: () => nav.classList.toggle("is-open") }, "Inhalt"), body);
  return nav;
}

function titlePage() {
  const w = book.world;
  const p = w.premise;
  const s = w.sealed;
  const stat = (st) => {
    const span = st.max - st.min;
    const scale = span <= 12
      ? h("div", { class: "pips", title: `${st.start} von ${st.max}` }, Array.from({ length: span }, (_, i) => h("i", { class: i < st.start - st.min ? "on" : "" })), ` ${st.start} / ${st.max}`)
      : h("div", { class: "pips" }, h("div", { class: "meter" }, h("i", { style: `width:${((st.start - st.min) / span) * 100}%` })), ` ${st.start} / ${st.max}`);
    return h("div", { class: "stat" }, h("b", {}, st.name), scale, h("p", {}, st.text));
  };
  const sealedItem = (n, one, many) => n > 0 && h("span", { class: "is-sealed" }, ic("wax-seal"), h("b", {}, n), n === 1 ? one : many);
  const remove = async () => {
    if (!(await ask({ title: "Diese Welt weglegen?", text: "Sie kommt in den Papierkorb im Ordner der Spielstände und verschwindet aus dem Regal.", yes: "In den Papierkorb" }))) return;
    await api(`/api/worlds/${book.id}`, { method: "DELETE" });
    book = null;
    location.hash = "#/";
  };
  return [
    h("p", { class: "kicker" }, "Kodex"),
    h("h1", {}, p.title),
    h("p", { class: "lead" }, p.tagline),
    h("div", { style: "margin-top:22px" }, p.pitch.split(/\n{2,}/).map((para, i) => h("p", { class: `prose ${i ? "" : "dropcap"}` }, para))),
    h("dl", { class: "facts-row" },
      h("div", {}, h("dt", {}, "Raum"), h("dd", {}, p.scale.space)),
      h("div", {}, h("dt", {}, "Zeit"), h("dd", {}, p.scale.time)),
      h("div", {}, h("dt", {}, p.pressure.name || "Druck"), h("dd", {}, p.pressure.text))),
    h("h2", {}, "Was dieser Kodex führt"),
    h("div", { class: "kinds-grid" }, p.kinds.map((k) => {
      const n = w.entries.filter((e) => e.kind === k.id && !hidden(e)).length;
      return h("div", { class: "kind-card" }, sigil(k.icon, k.pigment), h("b", {}, k.plural), h("small", {}, `${n} bekannt`), k.text && h("p", {}, k.text));
    })),
    p.stats.length > 0 && [h("h2", {}, "Wie es um dich steht"), h("p", { class: "note", style: "margin-bottom:14px" }, "Diese Werte führt das Programm für deine Figur. Jede Welt hat ihre eigenen."), h("div", { class: "stats" }, p.stats.map(stat))],
    w.roles.length > 0 && [h("h2", {}, "Einstiege"), h("div", { class: "roles" }, w.roles.map((r) => {
      const place = r.place && book.byId.get(r.place);
      return h("div", { class: "role" }, h("b", {}, r.name), h("p", {}, rich(r.text)), place && h("div", { class: "chips" }, chip(place)));
    })), h("p", { class: "note", style: "margin-top:12px" }, "Gespielt wird ab dem nächsten Ausbauschritt. Bis dahin kannst du die Welt lesen.")],
    h("h2", {}, "Zu Beginn versiegelt"),
    h("div", { class: "tally" }, sealedItem(s.secrets, "Geheimnis", "Geheimnisse"), sealedItem(s.entries, "Eintrag", "Einträge"), sealedItem(s.facts, "Tatsache", "Tatsachen"), sealedItem(s.events, "Ereignis", "Ereignisse"), sealedItem(s.threads, "Faden", "Fäden")),
    h("p", { class: "note", style: "margin-top:10px" }, "All das ist schon geschrieben und wahr. Es wartet darauf, dass du es findest, und es geschieht, ob du hinsiehst oder nicht."),
    h("h2", {}, "Zeichen"),
    h("div", { class: "legend" }, ["fixed", "open", "scheduled", "unwritten"].map((st) => h("div", {}, badge(st), h("span", {}, STATUS[st].hint)))),
    h("div", { class: "page-foot" },
      (w.seed.text || w.seed.ingredients.length > 0) && h("div", { class: "chips" }, h("span", { class: "note" }, "Entstanden aus:"), w.seed.text && h("span", { class: "chip plain" }, `„${w.seed.text}“`), w.seed.ingredients.map((i) => h("span", { class: "chip plain" }, i.text))),
      h("button", { class: "linkbtn", style: "margin-left:auto", onclick: remove }, "Welt weglegen")),
  ];
}

function entryPage(id) {
  const w = book.world;
  const e = book.byId.get(id);
  if (!e) return [h("p", { class: "kicker" }, "Kodex"), h("h1", {}, "Kein solcher Eintrag"), h("p", { class: "lead" }, "Vielleicht ist er versiegelt, vielleicht gibt es ihn nicht.")];
  const kind = book.kinds.get(e.kind);
  const out = [...new Set(entryTexts(e).flatMap((t) => parseRefs(t).map((p) => p.ref)))].map((ref) => book.byId.get(ref)).filter((t) => t && t !== e);
  const into = w.entries.filter((o) => o !== e && !out.includes(o) && entryTexts(o).some((t) => mentions(t, e.id)));
  const events = w.events.filter((ev) => mentions(ev.text, e.id));
  const roles = w.roles.filter((r) => r.place === e.id);
  return [
    h("header", { class: "entry-head" }, entrySigil(e, "big"),
      h("div", {},
        h("p", { class: "kicker" }, e.unwritten ? "Erwähnt" : kind?.name || "Eintrag", hidden(e) && " · versiegelt"),
        h("h1", {}, e.name),
        e.summary && h("p", { class: "lead" }, rich(e.summary)))),
    e.unwritten
      ? h("p", { class: "empty-entry", style: "margin-top:26px" }, badge("unwritten"), " Von diesem Eintrag ist die Rede, aber er ist noch nicht ausgeschrieben. Das geschieht, sobald das Spiel in seine Nähe kommt.")
      : [h("h2", {}, hidden(e) ? "Was wahr ist" : "Was bekannt ist"),
        h("div", { class: "facts" }, e.facts.map((f) => h("div", { class: `fact ${hidden(f) ? "is-hidden" : ""}` }, h("p", {}, rich(f.text)), h("div", { class: "marks" }, hidden(f) && sealedBadge(), badge(f.status))))),
        e.sealedFacts > 0 && h("p", { class: "sealed-line" }, ic("wax-seal"), `${plural(e.sealedFacts, "weitere Tatsache ist", "weitere Tatsachen sind")} versiegelt.`)],
    out.length > 0 && [h("h2", {}, "Verbindungen"), h("div", { class: "chips" }, out.map(chip))],
    into.length > 0 && [h("h2", {}, "Erwähnt bei"), h("div", { class: "chips" }, into.map(chip))],
    events.length > 0 && [h("h2", {}, "Im Kalender"), h("div", { class: "timeline" }, events.map((ev) => h("div", { class: "tick" }, h("b", {}, `${w.premise.time.unit} ${ev.when}`), happening(ev))))],
    roles.length > 0 && [h("h2", {}, "Einstieg"), h("div", { class: "chips" }, roles.map((r) => h("span", { class: "chip plain" }, r.name)))],
  ];
}

const happening = (ev) => h("div", { class: `happening ${hidden(ev) ? "is-hidden" : ""}` }, h("h3", {}, ev.title, badge(ev.status), hidden(ev) && sealedBadge()), h("p", { class: "prose" }, rich(ev.text)));

function calendarPage() {
  const w = book.world;
  const t = w.premise.time;
  const last = Math.max(t.horizon, ...w.events.map((e) => e.when));
  return [
    h("p", { class: "kicker" }, "Kalender"),
    h("h1", {}, `Die ersten ${last} ${t.unitPlural}`),
    t.start && h("p", { class: "lead" }, t.start),
    h("p", { class: "note", style: "margin:14px 0 20px" }, "Was hier steht, geschieht, ob du dabei bist oder nicht. Was mit „kommt“ gezeichnet ist, lässt sich nicht verhindern."),
    !book.full && w.sealed.events > 0 && h("p", { class: "sealed-line", style: "margin-bottom:18px" }, ic("wax-seal"), `${plural(w.sealed.events, "weiteres Ereignis ist", "weitere Ereignisse sind")} versiegelt. Sie geschehen trotzdem.`),
    h("div", { class: "timeline" }, Array.from({ length: last }, (_, i) => {
      const events = w.events.filter((e) => e.when === i + 1);
      return h("div", { class: `tick ${events.length ? "" : "empty"}` }, h("b", {}, `${t.unit} ${i + 1}`), h("div", {}, events.map(happening)));
    })),
  ];
}

function threadsPage() {
  const w = book.world;
  return [
    h("p", { class: "kicker" }, "Fäden"),
    h("h1", {}, "Worum es geht"),
    h("p", { class: "lead" }, "Offene Fragen, um die sich das Geschehen dreht. Wie sie ausgehen, ist nicht geschrieben."),
    h("div", { class: "threads", style: "margin-top:24px" }, w.threads.map((th) => h("div", { class: `thread ${hidden(th) ? "is-hidden" : ""}` },
      h("h3", {}, th.title, hidden(th) && [" ", sealedBadge()]),
      h("p", { class: "question" }, th.question),
      h("p", { class: "prose" }, th.stakes),
      th.ends && [h("p", { class: "kicker", style: "margin-top:8px" }, "Mögliche Ausgänge"), h("ol", {}, th.ends.map((end) => h("li", {}, end)))]))),
    !book.full && w.sealed.threads > 0 && h("p", { class: "sealed-line", style: "margin-top:16px" }, ic("wax-seal"), `${plural(w.sealed.threads, "weiterer Faden ist", "weitere Fäden sind")} versiegelt: Fragen, von denen noch niemand ahnt, dass sie sich stellen.`),
  ];
}

function truthPage() {
  const truth = book.world.truth;
  if (!truth) return [h("h1", {}, "Versiegelt")];
  return [
    h("p", { class: "kicker" }, "Hinter dem Vorhang"),
    h("h1", {}, "Die Wahrheit"),
    h("p", { class: "lead" }, "Was wirklich vor sich geht. Daran misst der Erzähler jede Szene."),
    h("p", { class: "prose", style: "margin-top:22px" }, truth.backstory),
    h("h2", {}, "Geheimnisse und ihre Spuren"),
    h("div", { class: "secrets" }, truth.secrets.map((s) => h("div", { class: "secret" }, h("p", { class: "prose" }, s.text), h("ul", {}, s.clues.map((c) => h("li", {}, c)))))),
  ];
}

async function showKodex(route) {
  const full = book?.id === route.id ? book.full : false;
  await openBook(route.id, full);
  if (book.world.status !== "ready") { location.replace(`#/w/${route.id}/entstehung`); return; }
  const content = route.name === "entry" ? entryPage(route.entry) : route.name === "kalender" ? calendarPage() : route.name === "faeden" ? threadsPage() : route.name === "wahrheit" ? truthPage() : titlePage();
  const page = h("article", { class: "page pageturn" }, content);
  const banner = book.full && h("div", { class: "curtain-open" }, ic("eyeball"), "Der Vorhang ist offen: Du siehst auch, was versiegelt ist. Versiegeltes ist rot gezeichnet.");
  const key = `${book.id}:${book.full}`;
  const shell = [...view.children].find((el) => el.dataset.key === key);
  if (shell) {
    // Same book: only the page turns; the index keeps its place and its search.
    hidePeek();
    shell.querySelector(".leaf").replaceChildren(...[banner, page].filter(Boolean));
    for (const a of shell.querySelectorAll(".index a.row")) {
      if (a.getAttribute("href") === location.hash) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    shell.querySelector(".index").classList.remove("is-open");
    scrollTo({ top: 0 });
    return;
  }
  show(h("div", { class: "kodex", "data-key": key }, indexFor(route), h("div", { class: "leaf" }, banner, page)));
}

// ---- Routing ---------------------------------------------------------------------------

let leave = null;
function show(el, onLeave = null) {
  leave?.();
  leave = onLeave;
  hidePeek();
  view.replaceChildren(el);
  scrollTo({ top: 0 });
}

function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts[0] === "neu") return { name: "new" };
  if (parts[0] === "w" && parts[1]) {
    const id = parts[1];
    if (parts[2] === "entstehung") return { name: "genesis", id };
    if (parts[2] === "e" && parts[3]) return { name: "entry", id, entry: parts[3] };
    if (["kalender", "faeden", "wahrheit"].includes(parts[2])) return { name: parts[2], id };
    return { name: "title", id };
  }
  return { name: "library" };
}

async function render() {
  const route = parseRoute();
  hidePeek();
  try {
    if (route.name === "library") { book = null; await showLibrary(); }
    else if (route.name === "new") await showNew();
    else if (route.name === "genesis") { book = null; showGenesis(route.id); }
    else await showKodex(route);
  } catch (err) {
    show(h("section", { class: "page narrow" }, h("p", { class: "kicker" }, "Kodex"), h("h1", {}, err.status === 404 ? "Diese Welt gibt es nicht" : "Das hat nicht geklappt"),
      h("p", { class: "lead" }, err.status === 404 ? "Vielleicht liegt sie im Papierkorb." : explain(err)),
      h("div", { class: "actions" }, h("a", { class: "btn", href: "#/" }, "Zu den Welten"))));
  }
}

addEventListener("hashchange", () => render());
render();
