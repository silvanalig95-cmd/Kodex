// The narrator's style: a free wish for how a world is told, set with a new world or later.

import { h } from "./dom.js";

/** Suggestions that fill the field. They are a spread, not a list to choose from. */
export const STYLES = ["nüchtern und knapp", "altertümlich, wie eine Chronik", "trocken-komisch", "düster und langsam", "wie ein Schauerroman", "wie ein Reisebericht"];

export const STYLE_NOTE = "Du kannst auch eine Autorin oder einen Autor nennen («im Stil von …»). Dann wird die Art zu erzählen getroffen; übernommen wird nichts.";

/** A text field with the suggestions as chips: `{ input, chips, read() }`. */
export function styleField(id, value = "") {
  const input = h("input", { type: "text", id, maxlength: "300", autocomplete: "off", placeholder: "Zum Beispiel: trocken-komisch. Oder: im Stil von …", value });
  const ideas = STYLES.map((idea) => h("button", { type: "button", class: "knopf small idea", "aria-pressed": String(idea === value), onclick: () => { input.value = input.value === idea ? "" : idea; mark(); } }, idea));
  const mark = () => ideas.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === input.value)));
  input.addEventListener("input", mark);
  return { input, chips: h("div", { class: "reihe" }, ideas), read: () => input.value.trim().slice(0, 300) };
}
