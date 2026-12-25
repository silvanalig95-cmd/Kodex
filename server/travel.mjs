// A journey asked for from the map: the program looks up the way and how long it takes, says
// what falls due in that time, and asks the narrator to tell the journey in one answer. The
// narrator still decides what happens; the clock, the calendar and the supplies are kept as ever.

import { findRoute, pointOf, routeWords } from "../web/js/wege.js";
import { spanWords } from "../web/js/zeit.js";
import { tieShown } from "./fabric.mjs";
import { findEntry, formOf, nowMinutes, unitSpan } from "./world.mjs";

/** The places of a world as the route finder reads them: all of them, or those the figure knows of. */
export function placesOf(world, { known = false } = {}) {
  const seen = (e) => !known || !!e?.known;
  return new Map(world.entries
    .filter((e) => formOf(world, e) === "place" && !e.holder && seen(e))
    .map((e) => [e.id, { id: e.id, name: e.name, in: e.in && seen(findEntry(world, e.in)) ? e.in : null, size: e.size || null }]));
}

export const waysOf = (world, { known = false } = {}) =>
  (world.ties || []).filter((t) => !t.ended && t.sort === "way" && (!known || tieShown(world, t))).map((t) => ({ a: t.a, b: t.b, minutes: t.minutes || 0, text: t.text || "", id: t.id }));

/**
 * What the program knows about a journey of the figure to a place: the way the figure knows,
 * and the way the world's books hold. `error` says in the player's words why there is none.
 */
export function travelPlan(world, to) {
  const g = world.game;
  const target = findEntry(world, String(to || "").trim().toLowerCase());
  if (!target || !target.known || formOf(world, target) !== "place" || target.holder) return { error: "Diesen Ort kennt deine Figur nicht." };
  const from = g.place ? findEntry(world, g.place) : null;
  if (!from) return { error: "Es steht nicht fest, wo deine Figur gerade ist." };
  if (from.id === target.id) return { error: `Du bist schon dort: ${target.name}.` };
  const places = placesOf(world);
  const known = findRoute(placesOf(world, { known: true }), waysOf(world, { known: true }), from.id, target.id);
  const book = findRoute(places, waysOf(world), from.id, target.id);
  return { from: from.id, to: target.id, fromName: from.name, toName: target.name, near: !!(book?.near || known?.near), known, book, places };
}

/** The legs of a route for the narrator: "schlittenbruch – kaltofen (2 Tage): über den Pass". */
const legWords = (route) => route.legs.map((l) => `${l.a} – ${l.b} (${l.minutes ? spanWords(l.minutes) : "Dauer nicht verzeichnet"})${l.text ? `: ${l.text}` : ""}`).join("; ");

/** What the calendar, the threats and the deadlines hold for the time a journey takes. */
function dueWithin(world, minutes) {
  const g = world.game;
  const now = nowMinutes(world), unit = unitSpan(world).minutes;
  const last = g.clock.unit + Math.floor(((g.clock.at || 0) + minutes) / unit);
  const out = [];
  for (const e of world.events || []) if (!e.done && e.when <= last) out.push(`Kalender, ${world.premise.time.unit} ${e.when}: ${e.title}${e.known ? "" : " [der Figur unbekannt]"}`);
  for (const w of world.works || []) {
    if (!w.every || w.done || w.dropped) continue;
    const steps = Math.floor((now + minutes - (w.last || 0)) / w.every);
    if (steps > 0) out.push(`${w.kind === "threat" ? "Bedrohung" : "Vorhaben"} „${w.name}“ rückt von selbst vor: von ${w.at} auf ${Math.min(w.of, w.at + steps)} von ${w.of}${w.at + steps >= w.of ? " und wird voll" : ""}${w.known ? "" : " [der Figur unbekannt]"}`);
  }
  for (const t of world.ties || []) if (!t.ended && t.sort === "due" && t.until != null && !t.lapsed && t.until <= now + minutes) out.push(`Frist läuft ab (${t.id}): ${findEntry(world, t.a)?.name || t.a} → ${findEntry(world, t.b)?.name || t.b}${t.text ? `, ${t.text}` : ""}`);
  return out;
}

/** The narrator's task for a journey, set after what the player wrote. */
export function travelTask(world, plan) {
  const { from, to, known, book } = plan;
  if (plan.near) {
    return `Das ist ein kurzer Gang, von der Karte aus gewählt: von ${from} nach ${to}. Beide liegen am selben Ort. Erzähle den Gang in wenigen Sätzen und den ersten Blick dort; es vergehen Minuten. Ort: {"op":"move","to":"${to}"}. Kann die Figur jetzt nicht dorthin, dann Urteil "no" mit dem Grund.`;
  }
  const a = pointOf(plan.places, from), b = pointOf(plan.places, to);
  const record = `{"op":"tie","a":"${a}","b":"${b}","sort":"way","lasts":"…","text":"Art des Wegs"}`;
  let way, minutes = 0;
  if (known?.legs) {
    minutes = known.open ? 0 : known.minutes;
    way = `Der Figur bekannter Weg: ${legWords(known)}${known.legs.length > 1 && !known.open ? `; zusammen ${spanWords(known.minutes)}` : ""}.`;
    if (known.open) way += ` Wo keine Dauer verzeichnet ist, legst du sie nach der Lage fest und trägst sie nach (derselbe Weg noch einmal, mit "lasts").`;
    if (book?.legs && !book.open && !known.open && book.minutes < known.minutes) way += ` Im Buch steht ein kürzerer Weg, den die Figur nicht kennt (${legWords(book)}): Sie nimmt den, den sie kennt.`;
  } else {
    way = `Der Figur ist kein Weg dorthin bekannt.${book?.legs ? ` Im Buch steht einer, den sie nicht kennt: ${legWords(book)}.` : " Auch im Buch steht keiner."} Entscheide nach der Lage, ob sie den Weg findet oder erfragen muss; muss sie ihn erst erfragen, dann Urteil "no" mit diesem Grund. Reist sie, legst du die Dauer nach der Lage der Orte fest und trägst den Weg danach ein, damit er künftig feststeht: ${record}.`;
  }
  const due = minutes ? dueWithin(world, minutes) : [];
  return `Das ist eine Reise, von der Karte aus gewählt: von ${from} nach ${to}.
${way}
Erzähle die Reise gerafft in dieser einen Antwort, in 80 bis 200 Wörtern: was den Weg ausmacht und was sich unterwegs ändert, nicht jeden Schritt. Es wird nicht gewürfelt, solange nichts dazwischenkommt.
- Zeit: Lass so viel Zeit vergehen, wie die zurückgelegte Strecke dauert${minutes ? `; für den ganzen Weg: {"op":"time","minutes":${minutes},"now":"…"}` : ""}. Was die Reise nach den Regeln dieser Welt kostet (Vorräte, Ausdauer, Geld), meldest du wie sonst.
- Ankunft: {"op":"move","to":"${to}"}. Die Antwort endet mit der Ankunft und dem ersten Blick auf den Ort. Was dort geschieht, gehört in den nächsten Zug.
- Unterbrechung: Die Reise bricht dort ab, wo unterwegs etwas geschieht, das die Figur nicht übergehen kann: eine Gefahr, eine Sperre, eine Begegnung, die eine Entscheidung verlangt, oder etwas aus der Liste unten, das sie trifft. Dann erzählst du nur bis dahin, lässt nur die Zeit bis dahin vergehen und setzt die Figur an den Ort, bis zu dem sie gekommen ist (gibt es dafür keinen Eintrag, legst du ihn an, mit "in" und "size"). Die Szene beginnt dort, und du sagst deutlich, dass die Reise unterbrochen ist. Erfinde keinen Zwischenfall, nur damit etwas geschieht: Eine Reise ohne Zwischenfall ist erlaubt.
- Kann die Figur jetzt nicht aufbrechen (gefangen, mitten in einer Gefahr, es fehlt, was der Weg verlangt), dann Urteil "no" mit dem Grund.${due.length ? `\nIn dieser Zeit steht an (das Programm zählt mit; nicht alles betrifft die Figur):\n${due.map((d) => `- ${d}`).join("\n")}` : ""}`;
}
