// How much a world shows of itself before the figure finds it out. One choice per world, kept
// with its desk: "wenig" (the default) leaves the player in the dark, "alles" lays it out.

import { h } from "./dom.js";

export const PREVIEW = [["wenig", "Wenig"], ["alles", "Alles"]];
export const PREVIEW_NAME = "Vorab zeigen";
export const PREVIEW_NOTE = "Wenig: Du kommst als Fremde oder Fremder an und findest alles im Spiel heraus. Alles: Klappentext, ausführliche Einstiege und wie viel geschrieben und noch versiegelt ist. Was es ist, bleibt auch dann versiegelt.";

/** Reads the choice from a desk. A desk from before, where only the counts could be switched on, counts as "alles". */
export const previewOf = (desk) => (desk?.vorab === "alles" || (desk?.vorab == null && desk?.zahlen === true) ? "alles" : "wenig");

/** The two buttons of the choice. `value` is read when drawn; `onPick` gets the new one. */
export function previewField(value, onPick) {
  const buttons = PREVIEW.map(([key, name]) => h("button", { type: "button", class: "knopf", "data-key": key, "aria-pressed": String(value === key),
    onclick: () => { for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.key === key)); onPick(key); } }, name));
  return h("div", { class: "reihe", role: "group", "aria-label": PREVIEW_NAME }, buttons);
}
