// How the game looks on this computer: theme, text size, and what the game may open by
// itself. Kept in the browser, the same for every world.

import { KODEX_THEMEN } from "./themen.js";

const KEY = "kodex-ansicht-1";

export const SIZES = [[0.9, "Klein"], [1, "Mittel"], [1.15, "Gross"], [1.3, "Sehr gross"]];

// `open`: whether the game may open a window by itself ("auto") or only points at it ("ask", the default).
export const settings = { theme: "folio", size: 1, open: "ask", mapStyle: "relief" };

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && typeof saved === "object") {
    if (KODEX_THEMEN.some((t) => t.id === saved.theme)) settings.theme = saved.theme;
    if (SIZES.some(([size]) => size === saved.size)) settings.size = saved.size;
    // An earlier version opened windows unless told otherwise and saved that as "auto" without being asked; only a choice made since counts.
    if (saved.open === "auto") settings.open = "auto";
    if (saved.mapStyle === "linien") settings.mapStyle = "linien";
  }
} catch { /* without storage everything still works, it is only not remembered */ }

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* see above */ }
}

const loaded = new Set();

/** A theme's fonts are fetched when it is first chosen. Without a connection the fallbacks hold. */
function loadFonts(url) {
  if (!url || loaded.has(url)) return;
  loaded.add(url);
  document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: url }));
}

const isTheme = (id) => KODEX_THEMEN.some((t) => t.id === id);

let worldTheme = null; // inside a world: the theme that world is shown in

/** The theme in use right now: the open world's, else the player's general choice. */
export const themeNow = () => worldTheme || settings.theme;

/** Inside a world its own theme applies (suggested by the world or chosen for it); null outside. */
export function setWorldTheme(id) {
  worldTheme = isTheme(id) ? id : null;
  applySettings();
}

/** Puts the theme and text size on the page. A theme changes colours and type, never the layout. */
export function applySettings() {
  const theme = KODEX_THEMEN.find((t) => t.id === themeNow()) || KODEX_THEMEN[0];
  loadFonts(theme.schriften);
  for (const name of [...document.body.classList]) if (name.startsWith("thema-")) document.body.classList.remove(name);
  document.body.classList.add(`thema-${theme.id}`);
  document.body.style.setProperty("--gr", settings.size);
}

/** Small values kept per world in the browser, such as the window layout. */
export function remember(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* see above */ }
}
export function recall(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
