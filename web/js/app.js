// Kodex in the browser: finds out which page is wanted, opens the world or the library,
// and ties the windows, the map, the story and what is kept with a world together.
// All text that comes from a world or from the player is put on the page as text, never as markup.

import { loadDesk, loadWorld, saveDesk } from "./api.js";
import { formOf, newsBetween, noNews, readBook, REGISTERS, seenIn } from "./book.js";
import { createDesk, MAIN } from "./desk.js";
import { confirmDialog, h, line, LINES } from "./dom.js";
import { KodexFenster as F } from "./fenster.js";
import { card } from "./links.js";
import { createMapView, guessLandscape, LANDSCAPES } from "./mapview.js";
import { errorPage, genesisPage, libraryPage, newPage, trashAfterAsking } from "./pages.js";
import { previewOf } from "./preview.js";
import { hideTips, initPeek } from "./peek.js";
import { applySettings, recall, remember, settings, setWorldTheme } from "./settings.js";
import { noteRules } from "./show.js";
import { createStory } from "./story.js";
import { KODEX_THEMEN } from "./themen.js";
import { createWindows, PLANS, viewSettings } from "./windows.js";

const surface = document.getElementById("flaeche");
const bar = document.getElementById("leiste");
const banner = document.getElementById("banner");
const desk = createDesk({ surface, bar, toast: document.getElementById("meldung"), drop: document.getElementById("ziel"), onBeforeChange: () => hideTips() });

const SHELF_MENU = [
  { label: "Welten", icon: LINES.shelf, href: "#/" },
  { label: "Neue Welt", icon: LINES.quill, href: "#/neu" },
  { label: "Verbindung", icon: LINES.link, href: "test.html", hint: "Verbindung zu Claude prüfen", bottom: true },
  { id: "ansicht", label: "Ansicht", key: "t", icon: LINES.view },
];
const WORLD_MENU = [
  { id: MAIN, label: "Spiel", icon: LINES.story, phoneOnly: true },
  { id: "figur", label: "Figur", key: "f", icon: LINES.figure, always: false },
  { id: "karte", label: "Karte", key: "k", icon: LINES.map },
  { id: "personen", label: "Personen", key: "p", icon: LINES.people },
  { id: "orte", label: "Orte", key: "o", icon: LINES.places },
  { id: "kodex", label: "Kodex", key: "x", icon: LINES.kodex },
  { id: "gepaeck", label: "Gepäck", key: "g", icon: LINES.pack },
  { id: "aufgaben", label: "Aufgaben", key: "a", icon: LINES.tasks },
  { id: "chronik", label: "Chronik", key: "c", icon: LINES.chronicle },
  { label: "Welten", icon: LINES.shelf, href: "#/", hint: "Zurück zu den Welten", bottom: true },
  { id: "ansicht", label: "Ansicht", key: "t", icon: LINES.view },
];

let session = null; // the open world
let token = 0; // a slower load must not overwrite a newer page

const isTheme = (id) => KODEX_THEMEN.some((t) => t.id === id);
const layoutKey = (id) => `kodex-fenster-${id}`;

// ---- What is kept with a world -----------------------------------------------------------

/** A number from a world's id, so every world gets its own land, and always the same one. */
function seedOf(id) {
  let n = 7;
  for (const ch of String(id)) n = (n * 31 + ch.charCodeAt(0)) % 99991;
  return n + 1;
}

/** The desk as stored, made safe to use. Keys this page does not know are kept as they are. */
const ids = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === "string") : []);
function readDesk(raw, world) {
  const d = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const k = d.karte && typeof d.karte === "object" ? d.karte : {};
  const spots = Array.isArray(k.orte) ? k.orte.filter((o) => o && typeof o.id === "string" && Number.isFinite(o.x) && Number.isFinite(o.y)) : [];
  return {
    ...d,
    karte: {
      seed: Number.isFinite(k.seed) ? k.seed : seedOf(world.id),
      art: LANDSCAPES.some(([key]) => key === k.art) ? k.art : guessLandscape(world.premise),
      orte: spots.map((o) => ({ id: o.id, name: String(o.name || ""), typ: String(o.typ || "stadt"), x: o.x, y: o.y })),
    },
    // What is new since the registers were last looked at. It is marked inside them, never counted on the menu.
    neu: {
      entries: ids(d.neu?.entries),
      threads: ids(d.neu?.threads),
      events: ids(d.neu?.events),
      lines: Number.isInteger(d.neu?.lines) && d.neu.lines > 0 ? d.neu.lines : 0,
    },
    thema: isTheme(d.thema) ? d.thema : null,
    // Whether the long text about the world is open, and how much the world shows of itself beforehand.
    klappentext: d.klappentext === true,
    vorab: previewOf(d),
    zahlen: undefined,
  };
}

let saveTimer = null;
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (session) saveDesk(session.id, session.data).catch(() => { /* kept in memory; the next change tries again */ });
}
function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 500);
}
addEventListener("pagehide", () => { if (saveTimer) saveNow(); });

// ---- A world ---------------------------------------------------------------------------

function applyWorldTheme() {
  setWorldTheme(session.data.thema || session.book.premise?.theme || null);
}

function showBanner() {
  const open = !!session?.book.full;
  banner.hidden = !open;
  if (open) banner.replaceChildren(line(LINES.eye), h("span", {}, "Der Vorhang ist offen: Du siehst auch, was versiegelt ist. Das ist zum Prüfen gedacht, nicht zum Spielen."),
    h("button", { type: "button", class: "knopf", onclick: () => curtain(false) }, "Vorhang schliessen"));
}

/** Reads a world for the pages. How much they show of it beforehand is the player's choice, kept with the desk. */
const bookOf = (world, data = session?.data) => Object.assign(readBook(world), { preview: previewOf(data) });

/** Closes windows whose content is gone, such as a sealed entry once the curtain falls. */
function closeMissing() {
  for (const f of F.alle(desk.layout())) if (f.id !== MAIN && !session.windows.exists(f.id)) desk.close(f.id);
}

function showPlace(id, byGame = false) {
  hideTips();
  if (!desk.isVisible("karte")) desk.open("karte", { spiel: byGame });
  session.map.showPlace(id);
}

/**
 * What the game opens by itself after a turn, and only if the player asked for that: the map for
 * a new place, the pack for a new thing. An entry, such as a person, is never opened: its name in
 * the text is the way in.
 */
function openForTurn(items) {
  if (settings.open !== "auto" || desk.narrow()) return;
  const book = session.book;
  const note = items.find((item) => item.t === "note" && ["place", "thing"].includes(item.kind));
  if (!note) return;
  const noted = book.byId.get(note.entry);
  const onMap = noted && formOf(book, noted) === "place" && !noted.holder;
  if (note.kind === "place" && onMap) showPlace(note.entry, true);
  else if (note.kind === "thing" && (!noted || noted.holder === book.figure?.id)) desk.open("gepaeck", { spiel: true });
}

/** Takes in a new state of the world, notes what is new, and brings every window up to date. */
function setWorld(world, items = []) {
  const before = session.book;
  session.book = bookOf(world);
  const book = session.book;
  // A game that has only just begun, or a new figure, starts with a clean slate of news.
  const sameFigure = before.game && book.game && before.game.figure === book.game.figure;
  if (!book.full && !before.full) {
    if (!sameFigure) session.data.neu = noNews();
    else {
      const neu = session.data.neu;
      // What a register has shown as new stays marked until the story moves on.
      for (const id of REGISTERS) if (session.seen.has(id) || desk.isVisible(id)) seenIn(id, neu, before);
      const news = newsBetween(before, book);
      const fresh = new Set(neu.entries);
      for (const id of news.entries) if (!desk.isVisible(entryWindow(id))) fresh.add(id);
      neu.entries = [...fresh].filter((id) => book.byId.has(id));
      neu.threads = [...new Set([...neu.threads, ...news.threads])];
      neu.events = [...new Set([...neu.events, ...news.events])];
      neu.lines += news.lines;
    }
    session.seen = new Set(REGISTERS.filter((id) => desk.isVisible(id)));
    queueSave();
  }
  applyWorldTheme();
  showBanner();
  closeMissing();
  desk.refresh();
  noteRules(book.rules, book.id);
  openForTurn(items);
}

async function reload() {
  if (!session) return;
  const id = session.id;
  try {
    const world = await loadWorld(id, session.book.full);
    if (session?.id === id) setWorld(world);
  } catch { /* what is shown stays; the next action will say what is wrong */ }
}

async function curtain(open) {
  if (!session || session.story.busy()) return;
  if (open && !(await confirmDialog({ title: "Hinter den Vorhang schauen?", text: "Du siehst dann alles, was in dieser Welt versiegelt ist: Geheimnisse, verborgene Einträge, kommende Ereignisse. Das ist zum Prüfen gedacht, nicht zum Spielen.", yes: "Alles zeigen" }))) return;
  const id = session.id;
  try {
    const world = await loadWorld(id, open);
    if (session?.id !== id) return;
    session.book = bookOf(world);
    showBanner();
    closeMissing();
    desk.refresh();
  } catch { desk.say("Das hat nicht geklappt."); }
}

/** The window that shows an entry: the player's own figure has one of its own, which no other entry replaces. */
const entryWindow = (id) => (session?.book.figure?.id === id ? "figur" : `eintrag:${id}`);

/** Arranges the windows as one of the ready-made layouts. */
function plan(key) {
  const p = PLANS[key];
  const book = session.book;
  const entry = session.lastEntry && book.byId.has(session.lastEntry) ? session.lastEntry : book.figure?.id || book.entries.find((e) => !e.unwritten)?.id;
  let clock = 1;
  const columns = p.columns
    .map((ids, i) => ({ b: p.widths?.[i] ?? 1, ids: ids.map((id) => (id === "eintrag" ? entry && entryWindow(entry) : id)).filter(Boolean) }))
    .filter((col) => col.ids.length);
  desk.setLayout({ uhr: 9, spalten: columns.map((col) => ({ b: col.b, felder: col.ids.map((id) => ({ id, h: 1 / col.ids.length, fest: id === MAIN, spiel: false, zeit: clock++ })) })) });
}

function worldContext() {
  return {
    book: () => session.book,
    isNew: (id) => session.data.neu.entries.includes(id),
    news: () => session.data.neu,
    open: (id, opt) => desk.open(id.startsWith("eintrag:") ? entryWindow(id.slice(8)) : id, opt),
    showPlace,
    canTravel: () => !!session.story?.canAct(),
    travel: (id, near) => { if (session.story.travel(id, near)) desk.open(MAIN); else desk.say("Das geht gerade nicht: Ein Zug läuft noch, oder der Spieltisch wartet auf deine Antwort."); },
    theme: {
      suggested: () => (isTheme(session.book.premise?.theme) ? session.book.premise.theme : null),
      chosen: () => session.data.thema,
      choose: (id) => { session.data.thema = id; queueSave(); applyWorldTheme(); },
    },
    plan,
    blurb: () => session.data.klappentext === true,
    setBlurb: (on) => { session.data.klappentext = !!on; queueSave(); desk.refresh(); },
    preview: () => session.data.vorab,
    setPreview: (value) => { session.data.vorab = value === "alles" ? "alles" : "wenig"; session.book.preview = session.data.vorab; queueSave(); desk.refresh(); },
    landscape: () => session.data.karte.art,
    setLandscape: (art) => { session.data.karte = { ...session.data.karte, art, orte: [] }; queueSave(); session.map.redraw(); },
    curtain,
    trash: async () => { if (await trashAfterAsking(session.id)) location.hash = "#/"; },
    setWorld,
    reload,
    say: (text) => desk.say(text),
    closeGameOpened: () => desk.closeGameOpened(),
  };
}

/** A route inside a world names a window to open. */
function followRoute(route) {
  if (route.name === "entry" && session.book.byId.has(route.entry)) desk.open(entryWindow(route.entry));
  else if (route.name === "kalender") desk.open("chronik");
  else if (route.name === "faeden") desk.open("aufgaben");
  else if (route.name === "wahrheit") curtain(true).then(() => { if (session?.book.full) desk.open("wahrheit"); });
}

async function showWorld(route) {
  if (session?.id === route.id) return followRoute(route);
  const my = ++token;
  const [world, stored] = await Promise.all([loadWorld(route.id), loadDesk(route.id)]);
  if (my !== token) return;
  if (world.status !== "ready") { location.replace(`#/w/${encodeURIComponent(route.id)}/entstehung`); return; }
  leaveWorld();
  const data = readDesk(stored, world);
  session = { id: world.id, book: bookOf(world, data), data, lastEntry: null, seen: new Set() };
  const ctx = worldContext();
  session.story = createStory(ctx);
  session.map = createMapView({ book: ctx.book, map: () => session.data.karte, saveMap: queueSave });
  session.windows = createWindows(ctx);
  session.data.neu.entries = session.data.neu.entries.filter((id) => session.book.byId.has(id));
  applyWorldTheme();
  showBanner();
  document.title = `${session.book.premise?.title || "Welt"} · Kodex`;
  desk.show({
    menu: WORLD_MENU,
    layout: recall(layoutKey(world.id)),
    exists: (id) => session.windows.exists(id),
    describe: (id) => session.windows.describe(id),
    content: (id) => (id === MAIN ? session.story : id === "karte" ? session.map.content() : session.windows.content(id)),
    onLayout: (layout) => remember(layoutKey(session.id), layout),
    onOpen(id) {
      if (REGISTERS.includes(id)) session.seen.add(id);
      const entry = id.startsWith("eintrag:") ? id.slice(8) : null;
      if (entry) session.lastEntry = entry;
      const wasNew = entry && session.data.neu.entries.includes(entry);
      if (wasNew) session.data.neu.entries = session.data.neu.entries.filter((x) => x !== entry);
      if (wasNew) { queueSave(); queueMicrotask(() => desk.refresh("kodex", "personen", "orte", "gepaeck")); }
    },
  });
  noteRules(session.book.rules, session.id);
  followRoute(route);
}

function leaveWorld() {
  if (saveTimer) saveNow();
  session = null;
  banner.hidden = true;
  hideTips();
}

// ---- The pages outside a world -----------------------------------------------------------

async function showShelf(route, failure = null) {
  const my = ++token;
  leaveWorld();
  setWorldTheme(null);
  let page;
  try {
    page = failure ? errorPage(failure) : route.name === "new" ? await newPage() : route.name === "genesis" ? genesisPage(route.id) : await libraryPage();
  } catch (err) {
    page = errorPage(err);
  }
  if (my !== token) { page.view.leave?.(); return; }
  page.view.update ??= () => {};
  document.title = route.name === "library" && !failure ? "Kodex" : `${page.title} · Kodex`;
  desk.show({
    menu: SHELF_MENU,
    layout: null,
    exists: (id) => id === "ansicht",
    describe: (id) => ({ title: id === MAIN ? page.title : "Ansicht" }),
    content: (id) => (id === MAIN ? page.view : viewSettings()),
  });
}

// ---- Routing ---------------------------------------------------------------------------

function parseRoute() {
  let parts;
  try { parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent); } catch { parts = []; }
  if (parts[0] === "neu") return { name: "new" };
  if (parts[0] === "w" && parts[1]) {
    const id = parts[1];
    if (parts[2] === "entstehung") return { name: "genesis", id };
    if (parts[2] === "e" && parts[3]) return { name: "entry", id, entry: parts[3] };
    if (["kalender", "faeden", "wahrheit"].includes(parts[2])) return { name: parts[2], id };
    return { name: "world", id };
  }
  return { name: "library" };
}

async function render() {
  const route = parseRoute();
  hideTips();
  if (["library", "new", "genesis"].includes(route.name)) return showShelf(route);
  try {
    await showWorld(route);
  } catch (err) {
    await showShelf(route, err);
  }
}

// ---- Names that can be clicked, wherever they stand ------------------------------------------

document.addEventListener("click", (ev) => {
  const target = ev.target.closest?.("[data-e]");
  if (!target || !session) return;
  ev.preventDefault();
  hideTips();
  if (session.book.byId.has(target.dataset.e)) desk.open(entryWindow(target.dataset.e), { neben: ev.ctrlKey || ev.metaKey });
});

document.addEventListener("keydown", (ev) => {
  if ((ev.key !== "Enter" && ev.key !== " ") || !ev.target.matches?.("[role=button][data-e]")) return;
  ev.preventDefault();
  ev.target.dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: ev.ctrlKey, metaKey: ev.metaKey }));
});

// A menu link to the page that is already shown leads back to its main window (on a phone).
bar.addEventListener("click", (ev) => {
  const a = ev.target.closest("a[href^='#']");
  if (a && a.getAttribute("href") === (location.hash || "#/")) { ev.preventDefault(); desk.activate(MAIN); }
});

applySettings();
initPeek((id) => (session ? card(session.book, id) : null));
addEventListener("hashchange", render);
render();
