// What a player may fix beforehand: wishes for a world, wishes for a figure, and how strongly
// the story leads. Everything here is optional. A field left empty is decided by the builder
// or the narrator. The words on the chips are a spread of ideas, not a list to choose from.

import { h } from "./dom.js";

/** How strongly the story leads, from an open world to a storyline. The ids are the server's. */
export const LEADS = [
  { id: "offen", label: "Offene Welt", text: "Keine Hauptgeschichte. Vieles ist im Gang, und nichts davon wartet auf dich. Aufträge und Geschichten findest du nur, wo du hingehst und nachfragst." },
  { id: "eher-offen", label: "Eher offen", text: "Mehrere Geschichten nebeneinander, keine ist die Hauptsache. Anlässe tauchen am Rand auf und drängen sich nicht auf." },
  { id: "ausgewogen", label: "Ausgewogen", text: "Eine Geschichte trägt die Welt, daneben gibt es Nebenstränge. Wie du hineingerätst und was du tust, bleibt dir überlassen." },
  { id: "eher-gefuehrt", label: "Eher geführt", text: "Eine klare Hauptgeschichte. Du hast von Anfang an einen Grund, ihr zu folgen. Abwege sind möglich und kosten Zeit." },
  { id: "gefuehrt", label: "Geführte Geschichte", text: "Eine vorgezeichnete Handlung in Etappen. Du weisst stets, was als Nächstes ansteht. Wie du es löst, ist deine Sache." },
];

/** The five steps as a scale: `{ el, read() }`. Pressing the chosen step again leaves it open. */
export function leadField(value = "", { open = "Offen gelassen: Die Welt entscheidet selbst.", onChange } = {}) {
  let lead = LEADS.some((l) => l.id === value) ? value : "";
  const note = h("p", { class: "leise fine", role: "status" });
  const steps = LEADS.map((l) => h("button", { type: "button", class: "knopf stufe", "aria-pressed": "false", onclick: () => { lead = lead === l.id ? "" : l.id; mark(); onChange?.(lead); } }, l.label));
  const mark = () => {
    steps.forEach((b, i) => b.setAttribute("aria-pressed", String(LEADS[i].id === lead)));
    note.textContent = LEADS.find((l) => l.id === lead)?.text || open;
  };
  mark();
  return { el: h("div", { class: "fuehrung" }, h("div", { class: "skala", role: "group", "aria-label": "Führung: von offener Welt bis geführter Geschichte" }, steps), note), read: () => lead };
}

/** What may be fixed about a world, in the groups the builder's stages read. */
export const WORLD_WISHES = [
  { id: "welt", title: "Welt", note: "wo und wann, wie gross, was es gibt", knobs: [
    { label: "Grösse", hint: "Wie weit reicht die Welt?", ideas: ["ein einziges Haus", "ein Dorf", "eine Stadt", "ein ganzes Land"] },
    { label: "Zeitalter", hint: "Wann spielt sie?", ideas: ["vor den Maschinen", "Gegenwart", "ferne Zukunft", "zeitlos"] },
    { label: "Schauplatz", hint: "Wie sieht es dort aus?", ideas: ["Küste", "Gebirge", "Wüste", "Grossstadt", "unter der Erde", "auf See"] },
    { label: "Übernatürliches", hint: "Gibt es mehr, als man sieht?", ideas: ["keines", "selten und unheimlich", "alltäglich"] },
    { label: "Technik", hint: "Womit arbeiten die Leute?", ideas: ["Handwerk", "Dampf und Eisen", "wie heute", "weit voraus", "verfallen"] },
    { label: "Bewohner", hint: "Wer lebt dort?", ideas: ["nur Menschen", "Menschen und andere Völker", "kaum jemand"] },
    { label: "Ordnung", hint: "Wer hat das Sagen?", ideas: ["niemand", "ein Fürst", "ein Rat", "eine Firma", "ein Glaube"] },
    { label: "Mangel", hint: "Was fehlt den Leuten?", ideas: ["Wasser", "Geld", "Platz", "Vertrauen"] },
  ] },
  { id: "geschichte", title: "Geschichte", note: "worum es geht und wie es sich anfühlt", knobs: [
    { label: "Schwerpunkt", hint: "Worum geht es vor allem?", ideas: ["Intrige", "Entdeckung", "Überleben", "Rätsel", "Reise", "Handel"] },
    { label: "Stimmung", hint: "Wie fühlt sie sich an?", ideas: ["unheimlich", "heiter", "melancholisch", "rau"] },
    { label: "Zeitspanne", hint: "Wie lange dauert, was erzählt wird?", ideas: ["eine Nacht", "eine Woche", "ein Jahr", "ein ganzes Leben"] },
    { label: "Gefahr", hint: "Wie nah ist das Schlimmste?", ideas: ["kaum", "lauernd", "allgegenwärtig"] },
    { label: "Zeitdruck", hint: "Wie sehr drängt die Zeit?", ideas: ["keiner", "spürbar", "die Uhr läuft"] },
    { label: "Oft vorkommen soll", hint: "Wovon willst du viel?", ideas: ["Gespräche", "Erkunden", "Kämpfe", "Rätsel", "Handel", "Schleichen"] },
    { label: "Vorbild", hint: "Ein Buch, ein Film, ein Spiel", ideas: [], fine: "Getroffen werden Ton, Motive und Bauweise. Namen, Figuren und Handlung werden nicht übernommen." },
    { label: "Nicht vorkommen soll", hint: "Was willst du nicht lesen?", ideas: ["Grausamkeit im Detail", "Liebesgeschichten", "Krieg", "Seuchen"] },
  ] },
  { id: "spiel", title: "Spielgefühl", note: "Würfel, Regeln, Kämpfe, Fortschritt", knobs: [
    { label: "Würfel", hint: "Wie oft entscheidet der Zufall?", ideas: ["selten", "wenn es darauf ankommt", "oft"] },
    { label: "Umfang der Regeln", hint: "Wie viel Regelwerk?", ideas: ["wenige, einfache", "ein mittleres", "ein ganzes Regelwerk"] },
    { label: "Kämpfe", hint: "Wie werden sie ausgetragen?", ideas: ["kurz und gefährlich", "taktisch, Runde für Runde", "am liebsten vermeidbar"] },
    { label: "Fortschritt", hint: "Wie wächst die Figur?", ideas: ["kaum", "durch Erfahrung", "durch Stufen", "durch Besitz und Ruf"] },
    { label: "Besonderes Können", hint: "Magie, Technik, Gaben?", ideas: ["keines", "selten und teuer", "viele Wege"] },
    { label: "Gefolge", hint: "Wer steht dir bei?", ideas: ["allein", "ein Gefährte", "eine Gruppe", "Leute, die für dich arbeiten"] },
    { label: "Geld und Besitz", hint: "Wie wichtig ist, was du hast?", ideas: ["nebensächlich", "knapp und wichtig", "alles hat seinen Preis"] },
  ] },
  { id: "figur", title: "Spielfigur", note: "welche Einstiege die Welt anbieten soll", knobs: [
    { label: "Wer du sein möchtest", hint: "Welche Art Figur?", ideas: ["eine Fremde", "jemand von hier", "jemand mit Amt", "jemand auf der Flucht"] },
    { label: "Ausgangslage", hint: "Wo stehst du am Anfang?", ideas: ["ganz unten", "mittendrin", "mit Ansehen", "mit Schulden"] },
    { label: "Wen du schon kennst", hint: "Bindungen zu Beginn", ideas: ["niemanden", "eine Familie", "einen alten Freund", "einen Feind"] },
  ] },
];

/** What may be fixed about a figure before its game. The narrator fits it to the world. */
export const FIGURE_WISHES = [
  { id: "figur", title: "Mehr zur Figur", note: "freiwillig; was du offen lässt, entscheidet die Erzählung", knobs: [
    { label: "Anrede", hint: "Wie spricht man von dir?", ideas: ["sie", "er", "ohne Festlegung"] },
    { label: "Alter", hint: "Wie alt bist du?", ideas: ["jung", "in den besten Jahren", "alt"] },
    { label: "Aussehen", hint: "Woran erkennt man dich?", ideas: ["unauffällig", "eine Narbe", "auffallend gross", "gut gekleidet"] },
    { label: "Herkunft", hint: "Woher kommst du?", ideas: ["von hier", "von weit her", "aus gutem Haus", "aus armen Verhältnissen"] },
    { label: "Handwerk", hint: "Was hast du gelernt?", ideas: ["ein Handwerk", "Lesen und Rechnen", "den Umgang mit Waffen", "den Handel"] },
    { label: "Wesen", hint: "Wie bist du?", ideas: ["vorsichtig", "neugierig", "stur", "freundlich"] },
    { label: "Stärke", hint: "Was kannst du besonders gut?", ideas: ["zuhören", "zupacken", "rechnen", "lügen"] },
    { label: "Schwäche", hint: "Was fällt dir schwer?", ideas: ["Geduld", "Lügen", "Höhen", "Nein sagen"] },
    { label: "Antrieb", hint: "Was willst du?", ideas: ["eine Schuld begleichen", "jemanden finden", "neu anfangen", "reich werden"] },
    { label: "Furcht", hint: "Was fürchtest du?", ideas: ["Wasser", "Enge", "Armut", "entdeckt zu werden"] },
    { label: "Bindung", hint: "Wer bedeutet dir etwas?", ideas: ["eine Schwester", "ein alter Lehrer", "ein Tier", "niemand mehr"] },
    { label: "Besitz", hint: "Was trägst du immer bei dir?", ideas: ["ein Messer", "einen Brief", "ein Erbstück", "ein Werkzeug"] },
    { label: "Geheimnis", hint: "Was weiss niemand über dich?", ideas: ["ein falscher Name", "eine alte Tat"] },
  ] },
];

/**
 * Groups of wishes as folded sections of free text fields with ideas on chips.
 * `read()` gives what was set as `[{ label, value, group }]`, `clear()` empties every field;
 * `onChange` fires on every change.
 */
export function wishForm(groups, { prefix = "wish", own = "Eigene Vorgabe", onChange } = {}) {
  const readers = [];
  const resets = [];
  const els = groups.map((group) => {
    const count = h("span", { class: "leise gesetzt" });
    const mine = [];
    const tell = () => {
      const n = mine.filter((read) => read()).length;
      count.textContent = n ? ` · ${n} gesetzt` : "";
      onChange?.();
    };
    const rows = group.knobs.map((knob, i) => {
      const input = h("input", { type: "text", id: `${prefix}-${group.id}-${i}`, maxlength: "120", autocomplete: "off", placeholder: knob.hint });
      const mark = () => { ideas.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === input.value))); tell(); };
      const ideas = knob.ideas.map((idea) => h("button", { type: "button", class: "knopf small idea", "aria-pressed": "false", onclick: () => { input.value = input.value === idea ? "" : idea; mark(); } }, idea));
      input.addEventListener("input", mark);
      resets.push(() => { input.value = ""; mark(); });
      mine.push(() => (input.value.trim() ? { label: knob.label, value: input.value.trim(), group: group.id } : null));
      return h("div", { class: "knob" }, h("label", { for: input.id }, knob.label), input, ideas.length > 0 && h("div", { class: "reihe" }, ideas), knob.fine && h("p", { class: "leise fine" }, knob.fine));
    });
    const ownLabel = h("input", { type: "text", id: `${prefix}-${group.id}-own-label`, maxlength: "60", autocomplete: "off", placeholder: "Was?", "aria-label": `${own}: was` });
    const ownValue = h("input", { type: "text", id: `${prefix}-${group.id}-own-value`, maxlength: "120", autocomplete: "off", placeholder: "Wie?", "aria-label": `${own}: wie` });
    ownLabel.addEventListener("input", tell);
    ownValue.addEventListener("input", tell);
    resets.push(() => { ownLabel.value = ""; ownValue.value = ""; tell(); });
    mine.push(() => (ownLabel.value.trim() && ownValue.value.trim() ? { label: ownLabel.value.trim(), value: ownValue.value.trim(), group: group.id } : null));
    readers.push(...mine);
    return h("details", { class: "knobs" },
      h("summary", {}, h("strong", {}, group.title), h("span", { class: "leise" }, ` ${group.note}`), count),
      h("div", { class: "knob-grid" }, rows, h("div", { class: "knob" }, h("label", { for: ownLabel.id }, own), h("div", { class: "knob-own" }, ownLabel, ownValue))));
  });
  return { el: h("div", { class: "knob-groups" }, els), read: () => readers.map((read) => read()).filter(Boolean), clear: () => resets.forEach((reset) => reset()) };
}
