// Building blocks for the pages. Text from a world or from the player is always put on
// the page as text, never as markup. innerHTML is used for the program's own icons only.

import { hasIcon, icon } from "./icons.js";

/** Swiss spelling for everything that is shown: worlds written so far still carry ß. */
export const swiss = (text) => String(text ?? "").replace(/ß/g, "ss").replace(/ẞ/g, "SS");

const SHOWN = new Set(["title", "aria-label", "placeholder", "alt"]);
const SVG = "http://www.w3.org/2000/svg";

function fill(el, props, kids) {
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === "class") el.setAttribute("class", value);
    else if (key === "html") el.innerHTML = value; // the program's own icons only
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : SHOWN.has(key) ? swiss(value) : value);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false || kid === "") continue;
    el.append(typeof kid === "string" || typeof kid === "number" ? swiss(kid) : kid);
  }
  return el;
}

/** Builds an element: `h("p", { class: "tx" }, "Text", otherElement)`. */
export const h = (tag, props, ...kids) => fill(document.createElement(tag), props, kids);

/** Builds an SVG element. */
export const s = (tag, props, ...kids) => fill(document.createElementNS(SVG, tag), props, kids);

/** A line icon of the interface, drawn from one path on a 24 by 24 grid. */
export const line = (d, cls = "") => s("svg", { class: `i ${cls}`, viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d }));

/** An icon of the story library (web/js/icons.js), for kinds and entries. */
export const glyph = (name, cls = "") => h("span", { class: `glyph ${cls}`, html: icon(hasIcon(name) ? name : "secret-book") });

export const LINES = {
  story: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5",
  map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  people: "M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8M4 21c1-5 4-7 8-7s7 2 8 7",
  figure: "M5 3h14v18H5zM12 7a2.6 2.6 0 1 0 .1 0M8 17.5c.4-3 1.9-4.5 4-4.5s3.6 1.5 4 4.5",
  places: "M12 21s-7-6.5-7-11.5a7 7 0 0 1 14 0C19 14.5 12 21 12 21zM12 7v5M9.5 9.5h5",
  kodex: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14",
  pack: "M5 9h14v11H5zM8 9c0-6 8-6 8 0M5 14h14",
  tasks: "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",
  chronicle: "M12 3a9 9 0 1 0 .1 0zM12 7v5l4 2",
  view: "M4 5h16v14H4zM4 11h9M13 5v14",
  shelf: "M4 4v16M9 4v16M4 20h16M13 6l5-1 2 15",
  quill: "M20 4c-7 1-12 6-14 14l-2 2M8 16c5 0 9-3 12-12M6 18h8",
  link: "M9 15l6-6M8 12l-3 3a4 4 0 0 0 6 6l3-3M16 12l3-3a4 4 0 0 0-6-6l-3 3",
  pin: "M9 3h6l-1 6 4 4H6l4-4zM12 13v8",
  full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  close: "M6 6l12 12M18 6L6 18",
  check: "M4 12l5 5L20 6",
  ring: "M12 4a8 8 0 1 0 .1 0z",
  seal: "M12 3a6 6 0 1 0 .1 0zM9 14l-2 7 5-3 5 3-2-7",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 .1 0z",
};

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Text in paragraphs: blank lines part them, `each` turns one paragraph into nodes. */
export const paragraphs = (text, each = (t) => t, cls = "tx") => String(text ?? "").split(/\n{2,}/).map((t) => t.trim()).filter(Boolean).map((t) => h("p", { class: cls }, each(t)));

/** Asks before something that cannot simply be taken back. */
export function confirmDialog({ title, text, yes, no = "Abbrechen" }) {
  return new Promise((resolve) => {
    const done = (answer) => { dialog.close(); dialog.remove(); resolve(answer); };
    const dialog = h("dialog", { class: "ask-dialog", oncancel: (ev) => { ev.preventDefault(); done(false); } },
      h("h2", {}, title), h("p", { class: "tx" }, text),
      h("div", { class: "reihe" }, h("button", { class: "knopf", onclick: () => done(false) }, no), h("button", { class: "knopf haupt", onclick: () => done(true) }, yes)));
    document.body.append(dialog);
    dialog.showModal();
  });
}
