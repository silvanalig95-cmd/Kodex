// Speaking instead of typing: a microphone button that writes what the browser heard into a
// field. The words are only ever put into the field; sending stays the player's own step.
// Where the browser has no speech recognition, there is no button.

import { h, line } from "./dom.js";

const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const LANGUAGES = ["de-CH", "de-DE"];
const MIC = "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7";
const TITLE = "Sprechen statt tippen (Alt+M). Der Browser schickt die Aufnahme zur Erkennung an seinen Hersteller.";

let current = null; // the button the keyboard shortcut belongs to

if (Recognition) {
  document.addEventListener("keydown", (ev) => {
    if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.code !== "KeyM") return;
    if (!current?.isConnected || current.disabled) return;
    ev.preventDefault();
    current.click();
  });
}

/**
 * A button that listens and writes into `field`, or null where the browser cannot listen.
 * `say(words)` tells the player when listening fails.
 */
export function speechButton(field, say = () => {}) {
  if (!Recognition) return null;
  const button = h("button", { type: "button", class: "knopf mic", title: TITLE, "aria-label": "Sprechen statt tippen", "aria-pressed": "false", "aria-keyshortcuts": "Alt+M" });
  button.append(line(MIC));
  let hearing = null;

  const stop = () => {
    button.classList.remove("an");
    button.setAttribute("aria-pressed", "false");
    hearing = null;
  };

  function listen(language) {
    const rec = new Recognition();
    const before = field.value.trim();
    let heard = false;
    rec.lang = LANGUAGES[language];
    rec.interimResults = true;
    rec.continuous = false; // a pause ends it
    rec.onresult = (ev) => {
      heard = true;
      const words = [...ev.results].map((r) => r[0].transcript).join("").trim();
      field.value = [before, words].filter(Boolean).join(" ");
    };
    rec.onerror = (ev) => {
      if (ev.error === "language-not-supported" && language + 1 < LANGUAGES.length) { rec.onend = null; listen(language + 1); return; }
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") say("Das Mikrofon ist für diese Seite nicht freigegeben.");
      else if (ev.error === "network") say("Die Spracherkennung des Browsers ist nicht erreichbar.");
      else if (ev.error === "audio-capture") say("Es wurde kein Mikrofon gefunden.");
    };
    rec.onend = () => {
      if (hearing !== rec) return;
      stop();
      if (heard) field.focus();
    };
    hearing = rec;
    button.classList.add("an");
    button.setAttribute("aria-pressed", "true");
    try { rec.start(); } catch { stop(); }
  }

  button.addEventListener("click", () => {
    if (hearing) hearing.stop(); // a second click ends it; what was heard stays in the field
    else if (!field.disabled) listen(0);
  });
  current = button;
  return button;
}
