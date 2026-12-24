// What the world builder is told. The texts are German because the worlds are; the game
// stands or falls with them, so they say why as well as what.

import { STORY_ICONS } from "../web/js/icons.js";
import { FORMS, FORM_ICON_GROUPS, PIGMENTS } from "../web/js/vocab.js";
import { writtenId } from "./world.mjs";

export const SYSTEM = `Du bist der Weltenbauer von Kodex, einem Erzählspiel für eine Person.

So funktioniert Kodex: Bevor gespielt wird, wird eine Welt geschrieben und festgehalten. Was geschrieben ist, gilt. Wer spielt, kann die Welt erkunden und in ihr handeln, aber sie nicht umschreiben. Ein Programm führt über alles Buch, den Kodex: Für jeden Eintrag steht darin, was wahr ist und was davon schon bekannt ist. Später erzählt ein Erzähler die Geschichte und hält sich streng an das, was du jetzt festlegst. Du schreibst also keine Geschichte, sondern das Gelände, auf dem viele Geschichten möglich sind.

Woran sich deine Arbeit misst:
- Eigen. Jede Welt ist ein Einzelstück mit eigener Form, kein Baukasten mit neuen Namen. Meide das Naheliegende: keine Auserwählten, keine dunklen Herrscher, keine Prophezeiungen, keine Taverne als Treffpunkt, nichts aus bekannten Büchern, Filmen oder Spielen.
- Konkret. Lieber ein Preis, ein Geruch, ein Werkzeug, eine Gewohnheit als ein Adjektiv. Leute haben Berufe, Schulden, Verwandte und Marotten.
- Verzahnt. Nichts steht für sich. Jede Figur will etwas Bestimmtes, und jemand steht ihr dabei im Weg. Orte, Dinge und Leute verweisen aufeinander.
- Endlich. Geheimnisse sind abzählbar und auffindbar. Alles Verborgene hat Spuren hinterlassen, an mindestens zwei Stellen.
- Spielbar. Überall gibt es etwas zu tun, zu erfahren oder zu entscheiden. Keine bloße Kulisse.
- Offen im Ausgang. Du legst fest, was ist und was kommt, nie, was die Spielfigur tun oder fühlen wird.

Sprache: Deutsch, klar und anschaulich, ohne Schwulst und ohne Floskeln. Namen passen zur jeweiligen Welt und klingen nicht nach Namensgenerator (also kein Elara, Kael, Lyra, Aldric, Thorne).

Form: Du antwortest ausschließlich mit JSON, wie es die jeweilige Aufgabe verlangt. Kein Wort davor oder danach, keine Markdown-Zäune. Innerhalb von Texten verwendest du nie das gerade Anführungszeichen, sondern „ und “.`;

const json = (value) => JSON.stringify(value);

function iconHelp() {
  const lines = Object.keys(FORMS).map((form) => `- ${form}: ${FORM_ICON_GROUPS[form].flatMap((g) => STORY_ICONS[g]).join(", ")}`);
  return `${lines.join("\n")}\n- Wesen und Tiere passen auch zu anderen Formen, wenn sie ein Wappen sein könnten: ${STORY_ICONS.creature.join(", ")}`;
}

export function premisePrompt({ seed, others }) {
  const ingredients = seed.ingredients.length
    ? `Das Programm hat diese Zutaten ausgelost. Verarbeite jede so, dass sie die Welt trägt und nicht bloß schmückt. Du darfst sie frei deuten und verwandeln, aber keine weglassen.${seed.text ? " Im Zweifel geht der Anstoß vor." : ""}\n${seed.ingredients.map((i) => `- ${i.category}: ${i.text}`).join("\n")}`
    : "Keine. Du hast freie Hand.";
  const existing = others.length
    ? `Die neue Welt muss sich von ihnen deutlich unterscheiden: in Schauplatz, Maßstab, Art des Drucks und Ton. Auch ihr Vokabular ist verbraucht: Keine Art und kein Wert der neuen Welt trägt einen Namen, der unten schon vorkommt, und wo es geht, misst die neue Welt etwas anderes.\n${others
        .map((o) => `- ${o.title}: ${o.tagline} (Raum: ${o.scale?.space || "?"}; Zeit: ${o.scale?.time || "?"}; Druck: ${o.pressure || "?"}; Arten: ${(o.kindNames || []).join(", ") || "?"}; Werte: ${(o.statNames || []).join(", ") || "?"})`)
        .join("\n")}`
    : "Noch keine.";

  return `# Aufgabe: die Prämisse

Entwirf den Kern einer neuen Welt: was sie ist, wie sie sich anfühlt und welches Vokabular der Kodex für sie braucht.

## Anstoß
${seed.text ? `Wer spielen wird, wünscht sich:\n${seed.text}` : "Kein Anstoß: Du hast freie Hand."}

## Zutaten
${ingredients}

## Welten, die es schon gibt
${existing}

## Entscheidungen
Triff jede bewusst und nicht aus Gewohnheit.
1. Maßstab. Wie groß ist der Raum (ein Haus, eine Straße, ein Tal, ein Archipel, ein Sternsystem), wie lang die Zeit (eine Nacht, eine Woche, eine Jahreszeit, Jahrzehnte)? Nimm, was dieser Welt dient, nicht den Mittelweg.
2. Zeit. In welcher Einheit rechnet der Kalender dieser Welt (Stunde, Wache, Tag, Markttag, Woche, Mond, Jahr), und wie viele dieser Einheiten reicht der vorgeschriebene Kalender voraus?
3. Druck. Was sorgt dafür, dass Abwarten etwas kostet? Kein Zähler, der abläuft, sondern etwas in der Welt selbst.
4. Arten. Welche vier bis sieben Arten von Einträgen führt der Kodex in dieser Welt? Benenne sie mit den Worten der Welt: nicht „Orte“, „Personen“ und „Gegenstände“, wenn die Welt eigene Wörter hat (etwa „Decks“, „Zünfte“, „Schuldscheine“, „Gezeiten“). Ordne jede Art einer Form zu, damit das Programm weiß, wie es mit ihr umgeht, und plane, wie viele Einträge jeder Art zum Grundriss gehören (zusammen 28 bis 40). Mindestens eine Art hat die Form place, mindestens eine die Form person.
5. Werte. Welche zwei bis fünf Größen beschreiben in dieser Welt, wie es um eine Spielfigur steht? Nicht aus Gewohnheit Lebenspunkte und Stärke: vielleicht Ruf, Schulden, Atemluft, Schlaf, Ansehen bei der Zunft.

## Formen (für "form")
${Object.entries(FORMS).map(([id, text]) => `- ${id}: ${text}`).join("\n")}

## Symbole (für "icon")
Nimm für jede Art ein Symbol, das zu ihr passt; die Gruppierung ist nur eine Hilfe.
${iconHelp()}

## Farben (für "pigment")
${Object.keys(PIGMENTS).join(", ")}. Jede Art bekommt eine andere.

## Ausgabe
Ein einziges JSON-Objekt mit genau diesen Feldern:
{
  "title": "Titel der Welt, zwei bis fünf Wörter",
  "tagline": "ein Satz, der neugierig macht, ohne etwas zu verraten",
  "pitch": "vier bis sechs Sätze: was für eine Welt das ist und was sie eigen macht. Das wird vor dem ersten Zug gelesen, verrate also keine Geheimnisse.",
  "tone": "zwei bis drei Sätze Anweisung an den späteren Erzähler: Stimme, Rhythmus, Wortwahl und was er meidet",
  "naming": "wie Namen in dieser Welt klingen und gebildet werden, mit sechs Beispielen",
  "scale": {"space": "ein Halbsatz", "time": "ein Halbsatz"},
  "time": {"unit": "Einzahl", "unitPlural": "Mehrzahl", "horizon": 12, "start": "wann die Geschichte einsetzt, in den Worten der Welt"},
  "pressure": {"name": "zwei bis vier Wörter", "text": "zwei Sätze"},
  "kinds": [{"id": "kurz-und-klein", "name": "Einzahl", "plural": "Mehrzahl", "form": "place", "icon": "lighthouse", "pigment": "lapis", "text": "ein Satz: was in dieser Welt darunter fällt", "count": 6}],
  "stats": [{"id": "kurz-und-klein", "name": "Name", "text": "ein Satz: was der Wert bedeutet und was geschieht, wenn er am Ende ist", "min": 0, "max": 10, "start": 6}]
}`;
}

export function truthPrompt(world) {
  return `# Aufgabe: die Wahrheit

Lege fest, was in dieser Welt wirklich vor sich geht. Das bleibt versiegelt: Es ist das, was im Spiel nach und nach ans Licht kommen kann, und der Maßstab, an dem der Erzähler jede Szene prüft.

## Prämisse
${json(world.premise)}

## Was du festlegst
1. Vorgeschichte. Was ist geschehen, und was ist gerade im Gang? Wer hat was getan, aus welchem Grund, und wer weiß davon?
2. Geheimnisse. Fünf bis acht Tatsachen, jede für sich überprüfbar und folgenreich. Nicht alle gehören zu derselben Sache: Manche sind klein und persönlich, und mindestens eines führt in die Irre, wenn man es falsch deutet. Zu jedem Geheimnis gehören zwei bis drei Spuren, an denen man es entdecken kann: jemand, der es weiß, etwas, das irgendwo liegt, etwas, das nicht zusammenpasst. Die Spuren werden in den nächsten Schritten in Einträge eingebaut.
3. Fäden. Zwei bis vier offene Fragen, um die sich das Geschehen dreht. Jede hat einen Einsatz (was auf dem Spiel steht und für wen) und drei deutlich verschiedene mögliche Ausgänge, darunter mindestens ein bitterer. "known" ist true, wenn die Frage zu Beginn offen im Raum steht, und false, wenn noch niemand ahnt, dass sie sich stellt. Mindestens ein Faden ist bekannt.

Die Wahrheit hängt nicht davon ab, wer die Spielfigur ist: Es gibt sie noch nicht. Nenne Orte, Leute und Dinge beim Namen, nach den Namensregeln der Prämisse; sie werden in den nächsten Schritten als Einträge ausgeschrieben.

## Ausgabe
Ein einziges JSON-Objekt:
{
  "backstory": "acht bis zwölf Sätze",
  "secrets": [{"id": "kurz-und-klein", "text": "die Tatsache, ein bis zwei Sätze", "clues": ["eine Spur", "noch eine Spur"]}],
  "threads": [{"id": "kurz-und-klein", "title": "zwei bis fünf Wörter", "question": "die offene Frage", "stakes": "ein bis zwei Sätze", "known": true, "ends": ["ein Ausgang", "ein anderer", "ein dritter"]}]
}`;
}

const ENTRY_RULES = `## So sieht ein Eintrag aus
Eine Zeile JSON pro Eintrag:
{"type":"entry","id":"klein-mit-bindestrichen","kind":"id der Art","name":"Name","summary":"ein Satz, der zu Beginn allgemein bekannt sein darf","icon":"nur wenn ein anderes Symbol besser passt als das der Art","known":true,"facts":[{"text":"…","status":"fixed","known":true}]}

- "known" beim Eintrag: true, wenn zu Beginn allgemein bekannt ist, dass es ihn gibt. false, wenn niemand von ihm weiß. Etwa jeder sechste Eintrag ist unbekannt.
- "facts": vier bis sechs Tatsachen, jede ein bis zwei Sätze lang und für sich verständlich.
  - "known": true heißt zu Beginn allgemein bekannt, false heißt wahr, aber erst zu entdecken. Ungefähr die Hälfte aller Tatsachen ist verborgen. Bei einem unbekannten Eintrag sind alle verborgen.
  - "status": "fixed" ist die Regel: alles, was war und was ist, und woran Handeln im Spiel nichts mehr ändert (Herkunft, Vergangenes, Lage, Beschaffenheit, Verwandtschaft, wer was getan hat). "open" bekommt nur, was im Spiel auf der Kippe steht: wer etwas gerade besitzt oder verwahrt, was jemand vorhat, zu wem jemand hält, ein Zustand, der sich bessern oder verschlimmern kann. Höchstens jede dritte Tatsache ist "open".
- Einträge sprechen niemanden an: kein „du“ und kein „dein“.
- Die id besteht aus dem Namen, den man zu Beginn kennt, und verrät nichts Verborgenes.
- Verweise: Erwähnst du in einem Text einen anderen Eintrag, schreib ihn als [[id|Wortlaut im Satz]], zum Beispiel „gehört [[harm-deeken|dem Zöllner]]“. Das gilt auch für Einträge, die erst später geschrieben werden: Vergib dann eine passende id und bleib bei ihr. Verweise nie auf den Eintrag selbst.
- Baue die Spuren aus der Wahrheit ein. Jede Spur steht als Tatsache in einem passenden Eintrag.
- Kein bekannter Text verrät ein Geheimnis. Was verborgen ist, steht nur in verborgenen Tatsachen.
- Schreibe nichts, was der Wahrheit oder einem schon geschriebenen Eintrag widerspricht.`;

const kindLines = (kinds) => kinds.map((k) => `- ${k.plural} (kind "${k.id}", Form ${k.form}): ${k.count} Einträge. ${k.text}`).join("\n");
const entryLines = (entries) => entries.map((e) => json({ id: writtenId(e), kind: e.kind, name: e.name, summary: e.summary, known: e.known, facts: e.facts.map((f) => ({ text: f.text, status: f.status, known: f.known })) })).join("\n");
const truthBlock = (world) => json({ backstory: world.truth.backstory, secrets: world.truth.secrets, threads: world.threads });

export function groundPrompt(world, kinds) {
  return `# Aufgabe: Schauplätze und Dinge

Schreibe die Einträge dieser Arten, in dieser Zahl:
${kindLines(kinds)}

## Prämisse
${json(world.premise)}

## Wahrheit (versiegelt)
${truthBlock(world)}

${ENTRY_RULES}
- Orte: Wie kommt man hin, was fällt als Erstes auf, wer ist dort anzutreffen, was kann man dort tun?
- Leute und Gruppen kommen im nächsten Schritt. Verweise schon jetzt auf sie.

## Ausgabe
Nur die Zeilen, eine pro Eintrag.`;
}

export function peoplePrompt(world, kinds, pending) {
  const owed = pending.length
    ? `\n## Schon erwähnt, noch ungeschrieben\nAuf diese Einträge wird bereits verwiesen. Schreibe jeden, der zu deinen Arten gehört, mit genau dieser id und gib ihm einen richtigen Namen nach den Namensregeln. In Klammern steht, wie die Texte ihn bisher nennen.\n${pending
        .map((p) => `- ${p.id}${p.mentions.length ? ` (${p.mentions.slice(0, 4).map((m) => `„${m}“`).join(", ")})` : ""}`)
        .join("\n")}\n`
    : "";
  return `# Aufgabe: Leute und Bünde

Schreibe die Einträge dieser Arten, in dieser Zahl:
${kindLines(kinds)}

## Prämisse
${json(world.premise)}

## Wahrheit (versiegelt)
${truthBlock(world)}

## Schon geschrieben
${entryLines(world.entries)}
${owed}
${ENTRY_RULES}
- Personen: Jede will etwas Bestimmtes, hat einen Grund zur Sorge, weiß etwas, das andere nicht wissen, und steht zu mindestens zwei anderen Einträgen in Beziehung (Verwandtschaft, Schuld, Dienst, Feindschaft, Zuneigung). Eine Tatsache sagt, wo man sie gewöhnlich antrifft.
- Gruppen: Wofür sind sie da, wer hat das Sagen, was verlangen sie von ihren Leuten, mit wem liegen sie im Streit?

## Ausgabe
Nur die Zeilen, eine pro Eintrag.`;
}

export function calendarPrompt(world) {
  const { unit, unitPlural, horizon, start } = world.premise.time;
  return `# Aufgabe: Kalender und Einstiege

## Prämisse
${json(world.premise)}

## Wahrheit (versiegelt)
${truthBlock(world)}

## Alle Einträge
${entryLines(world.entries)}

## Kalender
Schreibe zehn bis vierzehn Ereignisse für die ersten ${horizon} ${unitPlural}. Die Zählung beginnt mit 1: ${start || `der erste ${unit}`}. Die Ereignisse geschehen, ob die Spielfigur dabei ist oder nicht. Die Welt wartet nicht.
Eine Zeile JSON pro Ereignis:
{"type":"event","id":"klein-mit-bindestrichen","when":3,"title":"drei bis sechs Wörter","text":"zwei bis drei Sätze: was geschieht, wo und durch wen, mit Verweisen wie [[id|Wortlaut]]","status":"scheduled","known":false}
- "when": ganze Zahl von 1 bis ${horizon}.
- "status": "scheduled" geschieht in jedem Fall; niemand kann es verhindern, höchstens dabei sein oder die Folgen lindern. "open" geschieht, wenn niemand eingreift; die Spielfigur kann es verhindern, verschieben oder wenden.
- "known": true heißt angekündigt oder allgemein erwartet (ein Markttag, eine Wahl, eine Ankunft, eine Frist). false heißt geplant, verschwiegen oder unvorhersehbar.
- Mindestens drei Ereignisse sind bekannt. Mindestens vier treiben die Fäden voran. Mindestens drei sind "scheduled" und verändern die Welt spürbar. Verteile sie über den ganzen Zeitraum, das erste früh.
- Ein bekanntes Ereignis verrät in seinem Text kein Geheimnis.

## Einstiege
Schreibe drei Vorschläge, wer die Spielfigur sein könnte. Jeder führt auf einem anderen Weg in die Welt und hat einen eigenen Grund, sich einzumischen. Keiner kennt ein Geheimnis.
Eine Zeile JSON pro Einstieg:
{"type":"role","id":"klein-mit-bindestrichen","name":"eine Bezeichnung, kein Eigenname","text":"zwei bis drei Sätze in der Du-Form, mit Verweisen","place":"id des Ortes, an dem dieser Einstieg beginnt"}

## Ausgabe
Nur die Zeilen: erst die Ereignisse, dann die Einstiege.`;
}

/** Asking again after an answer that could not be used. */
export function repairPrompt(original, answer, problem) {
  return `${original}

---
Deine letzte Antwort konnte nicht übernommen werden: ${problem}
Das war sie:
${answer.slice(0, 12000)}

Gib jetzt die berichtigte Antwort aus, vollständig und nur als JSON.`;
}
