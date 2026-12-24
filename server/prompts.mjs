// What the world builder is told. The texts are German because the worlds are; the game
// stands or falls with them, so they say why as well as what.

import { STORY_ICONS } from "../web/js/icons.js";
import { KODEX_THEMEN } from "../web/js/themen.js";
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

Sprache: Deutsch in Schweizer Rechtschreibung (ss, nie ß), klar und anschaulich, ohne Schwulst und ohne Floskeln. Namen passen zur jeweiligen Welt und klingen nicht nach Namensgenerator (also kein Elara, Kael, Lyra, Aldric, Thorne).

Form: Du antwortest ausschließlich mit JSON, wie es die jeweilige Aufgabe verlangt. Kein Wort davor oder danach, keine Markdown-Zäune. Innerhalb von Texten verwendest du nie das gerade Anführungszeichen, sondern „ und “.`;

const json = (value) => JSON.stringify(value);

/** What a style wish may and may not take from an author it names. */
export const STYLE_RULE = "Nennt der Wunsch einen Autor oder ein Werk, dann triff die Art zu erzählen (Stimme, Rhythmus, Blick auf die Leute, Humor oder Schrecken) und übernimm nichts daraus: keine Figuren, Namen, Schauplätze, Handlungen oder Sätze.";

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

${(seed.settings || []).length ? `## Vorgaben\nDas hat die Spielerin vorab festgelegt. Es gilt, auch vor den Zutaten; alles, was sie offen gelassen hat, entscheidest du.\n${seed.settings.map((x) => `- ${x.label}: ${x.value}`).join("\n")}\n\n` : ""}${seed.style ? `## Erzählstil\nSo soll diese Welt erzählt und geschrieben sein, die Erzählung wie jeder Eintrag im Kodex:\n${seed.style}\nSchreibe "tone" als Anweisung, die genau diesen Stil trifft, und halte dich in allen Texten selbst daran. ${STYLE_RULE}\n\n` : ""}## Zutaten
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

${seed.play === "classic" ? CLASSIC_PREMISE : ""}## Formen (für "form")
${Object.entries(FORMS).map(([id, text]) => `- ${id}: ${text}`).join("\n")}

## Symbole (für "icon")
Nimm für jede Art ein Symbol, das zu ihr passt; die Gruppierung ist nur eine Hilfe.
${iconHelp()}

## Farben (für "pigment")
${Object.keys(PIGMENTS).join(", ")}. Jede Art bekommt eine andere.

## Erscheinungsbild (für "theme")
Das Spiel hat mehrere Erscheinungsbilder aus Farben und Schriften. Wähle das, in dem diese Welt am ehesten zu Hause ist; passt keines, nimm "folio". Wer spielt, kann es jederzeit wechseln.
${KODEX_THEMEN.map((t) => `- ${t.id}: ${t.name} (${t.art})`).join("\n")}

## Ausgabe
Ein einziges JSON-Objekt mit genau diesen Feldern:
{
  "title": "Titel der Welt, zwei bis fünf Wörter",
  "theme": "folio",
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
- Der erste ist ein Fremder ("knows": "little"): jemand, der eben erst ankommt und hier nichts und niemanden kennt. Sein Text nennt keinen Namen aus der Welt, auch nicht den des Ortes, und kommt ohne Verweise aus; er sagt nur, woher diese Figur kommt, was sie hertreibt und was sie als Erstes vor sich sieht.
- Der zweite kennt sich halb aus ("knows": "some"): Er kennt Orte und Gepflogenheiten, aber kaum jemanden persönlich.
- Der dritte gehört dazu ("knows": "much") und weiss, was hier alle wissen.
Eine Zeile JSON pro Einstieg:
{"type":"role","id":"klein-mit-bindestrichen","name":"eine Bezeichnung, kein Eigenname","knows":"little","text":"zwei bis drei Sätze in der Du-Form; Verweise nur auf das, was diese Figur schon kennt","place":"id des Ortes, an dem dieser Einstieg beginnt"}

## Ausgabe
Nur die Zeilen: erst die Ereignisse, dann die Einstiege.`;
}

// ---- How the world is played -------------------------------------------------------------

const CLASSIC_PREMISE = `## Regelbasis: vertraut
Gespielt wird auf einem vertrauten Gerüst, wie man es von Rollenspielen am Tisch kennt: Eigenschaften, Fertigkeiten, Proben mit einem zwanzigseitigen Würfel, Kampf in Runden, Erfahrung. Baue die Welt so, dass Wagnis, Erkundung und Auseinandersetzung darin Platz haben. Unter den Werten der Spielfigur ist einer, der körperlichen Schaden aufnimmt (in den Worten der Welt, von 0 bis höchstens 20). Bei 0 liegt die Figur am Boden und kann nichts mehr tun; der Text dieses Wertes sagt, wann das ihr Tod ist (allein an einem tödlichen Ort, vor einem Gegner, der töten will) und wann sie davonkommt (jemand holt sie heraus, der Gegner will sie lebend). Eine Rettung, die immer greift, gibt es nicht. Eigenschaften und Fertigkeiten kommen später dazu und gehören hier nicht hinein.

`;

export const VALUE_FORMS = `- stufe: wie gut jemand etwas kann oder wie viel etwas gilt; kleine Zahl mit Unter- und Obergrenze
- vorrat: etwas, das verbraucht und wieder aufgefüllt wird; Zahl mit Unter- und Obergrenze
- leiste: etwas, das sich in Abschnitten füllt und bei einer Marke etwas auslöst (Erfahrung, Verdacht, Fortschritt)
- merkmal: ein Stichwort ohne Zahl (Art, Herkunft, Eigenart), das Verfahren abfragen können`;

export const TABLE_HELP = `- würfeln: beliebige Würfel (Anzahl und Seiten), dazu Werte und Zuschläge, gegen eine feste Zahl oder gegen einen Gegenwurf; auch zwei Würfel, von denen der höhere oder der niedrigere zählt
- vergleichen: kein Zufall; ein Wert gegen eine Schwelle oder gegen den Wert eines anderen
- einsetzen: einen Vorrat zahlen, um etwas sicher zu bekommen oder ein Verfahren zu verbessern
- ziehen: aus einer Liste ziehen, die das Verfahren nennt
- wählen lassen: die Spielfigur wählt zwischen benannten Möglichkeiten oder Preisen
- bieten lassen: die Spielfigur nennt verdeckt eine Zahl
- Leisten und Vorräte führen: füllen, leeren, bei einer Marke etwas auslösen
- Runden: alles Obige wiederholt, bis eine genannte Bedingung das Verfahren beendet`;

const CLASSIC_RULES = `## Regelbasis: vertraut
Diese Welt wird auf einem vertrauten Gerüst gespielt. Übernimm es vollständig, kleide es in die Worte der Welt und ergänze, was nur diese Welt hat.
- Eigenschaften: sechs Stufen von -2 bis +5, die jede Figur hat, für Körperkraft, Gewandtheit, Zähigkeit, Verstand, Gespür und Auftreten. Benenne sie mit eigenen Worten, wenn die Welt welche hat. Startwerte der Spielfigur: zusammen +5, keiner über +3.
- Fertigkeiten: sechs bis zehn Stufen von 0 bis 5, die zu dieser Welt gehören (in der einen Tierkunde, Heilkunde und Götterlehre, in der anderen Frachtrecht, Triebwerke und Feilschen). Die Spielfigur beginnt mit null; ihr Einstieg bestimmt später, was sie kann.
- Stufe der Figur: eine Stufe von 1 bis 10, Start 1. Erfahrung: eine Leiste von 0 bis 10, Start 0.
- Abwehr: eine Stufe von 8 bis 18, die jede Figur und jedes Wesen hat, das kämpfen kann; Start 11.
- Verfahren „Probe" (allgemein, bekannt): 1W20 + Eigenschaft + passende Fertigkeit gegen eine Schwierigkeit: 8 leicht, 12 mittel, 16 schwer, 20 kaum zu schaffen. Bei Vorteil werden zwei W20 geworfen und der höhere zählt, bei Nachteil der niedrigere. Eine gewürfelte 1 misslingt immer und kostet etwas, eine gewürfelte 20 gelingt immer und bringt etwas dazu.
- Verfahren „Kampf" (allgemein, bekannt): in Runden. Wer zuerst handelt, entscheidet 1W20 + Gewandtheit. Angriff: 1W20 + Eigenschaft + Fertigkeit gegen die Abwehr des Ziels. Ein Treffer kostet das Ziel Schadenswürfel nach Waffe (1W4 bis 1W12, dazu die Körperkraft bei Hieb und Stoss) von dem Wert, der Schaden aufnimmt. Bei 0 liegt eine Figur am Boden; was dann geschieht, steht unter den Ausgängen, und einer davon ist der Tod der Spielfigur. Vor jeder Runde kann die Spielfigur aufgeben oder fliehen.
- Verfahren „Rast" (allgemein, bekannt): was eine kurze und was eine lange Rast zurückgibt und was sie in dieser Welt kostet (Zeit, Vorräte, Sicherheit).
- Verfahren „Aufstieg" (allgemein, bekannt): wofür es Erfahrung gibt; bei voller Leiste steigt die Stufe, die Leiste fällt auf 0, und eine Fertigkeit oder der Schadenswert wächst, oder die Figur lernt ein Können, wenn diese Welt welches hat.
- Rast und Können: Hat die Welt Können mit begrenzten Einsätzen, sagt „Rast", welche Rast sie zurückgibt.
Diese vier sind die Spielregeln selbst und tragen alle "general": true; wer spielt, kennt sie von Anfang an.
Dazu ein bis drei Verfahren, die es so nur in dieser Welt gibt.`;

const FREE_RULES = `## Regelbasis: eigen
Diese Welt bestimmt ihre Spielweise selbst.
- 5 bis 8 weitere Werte, die Figuren, Wesen, Orte oder Dinge dieser Welt voneinander unterscheiden (Können, Stand, Eigenart).
- Genau ein allgemeines Verfahren ("general": true, bekannt): wie in dieser Welt Ungewisses entschieden wird, wenn kein besonderes Verfahren passt. Es hat die Handschrift dieser Welt und ist nicht einfach „würfle hoch".
- 3 bis 5 besondere Verfahren, die es so nur in dieser Welt gibt. Mindestens eines kommt ohne Zufall aus.`;

export function rulesPrompt(world) {
  const p = world.premise;
  return `# Aufgabe: die Spielweise

Du bestimmst, wie in dieser Welt gespielt wird: welche Werte es gibt und nach welchen Verfahren sich entscheidet, was ungewiss oder umkämpft ist. Die meisten Handlungen brauchen später kein Verfahren; sie werden einfach erzählt. Ein Verfahren gibt es dort, wo in dieser Welt regelmässig etwas auf dem Spiel steht.

Verfahren sind Tatsachen dieser Welt: Was du schreibst, gilt für den Erzähler und für die Spielfigur. Im Spiel führt der Erzähler ein Verfahren Schritt für Schritt aus; das Programm würfelt, zieht, führt die Werte und fragt die Spielerin. Schreibe jedes Verfahren deshalb so genau, mit Zahlen, dass zwei Erzähler es gleich ausführen würden.

## Formen für Werte (für "form")
${VALUE_FORMS}

## Was am Spieltisch möglich ist
${TABLE_HELP}

${world.seed.play === "classic" ? CLASSIC_RULES : FREE_RULES}

## Die Uhr führt das Programm
Die Zeit dieser Welt zählt in ${p.time?.unitPlural || "Zeiteinheiten"}. Jede Einheit hat sechs Abschnitte; der Erzähler sagt bei jeder Handlung, wie viele sie kostet, und wenn eine Einheit um ist, geschieht, was im Kalender fällig war. Führe darum keinen eigenen Wert ein, der Tage, Stunden oder vergangene Zeit zählt. Wo ein Verfahren Zeit kostet oder an eine Frist gebunden ist, nenne Abschnitte oder ganze Einheiten (eine kurze Rast etwa 1 Abschnitt, eine lange 3).

## Die Welt
${json({ title: p.title, pitch: p.pitch, tone: p.tone, scale: p.scale, time: p.time, pressure: p.pressure, kinds: p.kinds.map((k) => ({ id: k.id, plural: k.plural, form: k.form, text: k.text })) })}

## Werte der Spielfigur, die schon feststehen
Sie bleiben, wie sie sind, und werden nicht wiederholt. Verfahren dürfen sie nutzen.
${p.stats.map((x) => `- ${x.id} = ${x.name} (${x.min} bis ${x.max}, Start ${x.start}): ${x.text}`).join("\n")}

## Wahrheit (versiegelt)
${truthBlock(world)}

## Einträge (nur Namen)
${world.entries.filter((e) => !e.unwritten).map((e) => `${e.name} (${e.kind})`).join(", ")}

## Können
Entscheide, ob es in dieser Welt etwas gibt, das manche können und andere nicht und das man lernen, bekommen oder verlieren kann: Zauber, Gaben, Kniffe eines Handwerks, Eingriffe am Körper, Gerät, das man beherrschen muss. Das hängt ganz von der Welt ab. Eine Welt ohne solches Können ist genauso richtig; dann bleibt "abilities" leer. Gibt es welches, dann drei bis acht: aktives (man setzt es ein) und passives (es wirkt von selbst), manches nur im Kampf, manches nur ausserhalb. Jedes sagt genau, was es bewirkt, und was es kostet: einen Vorrat, eine begrenzte Zahl von Einsätzen oder einen Preis in der Welt. Was nichts kostet und jeder kann, ist kein Können, sondern ein Wert. "who" sagt, wer es hat oder wie man dazu kommt. "known": false, wenn die Spielfigur erst erfahren muss, dass es das gibt.

## Regeln für Verfahren
- Jedes nennt, wann es gilt, den genauen Ablauf und jeden möglichen Ausgang mit seinen Folgen für Werte, Zeit oder Lage.
- Jeder Ausgang verändert etwas. „Nichts geschieht" ist kein Ausgang.
- Diese Welt kann eine Spielfigur töten oder ihre Geschichte anders beenden. Wo ein Verfahren oder ein Wert das kann, steht es als eigener Ausgang ausdrücklich da („… und die Geschichte dieser Figur endet"), mit der Bedingung, unter der es so kommt. Kein Verfahren fängt jeden Sturz auf: Wer am Boden liegt, wird nur gerettet, wenn in der Lage jemand oder etwas da ist, das ihn rettet, und das hat seinen Preis.
- Wo die Spielfigur vor einem Wagnis zurücktreten kann, steht das im Ablauf.
- "known": true heisst, dass in dieser Welt jeder weiss, wie das geht. false heisst, dass die Spielfigur es erst erleben oder erfahren muss; höchstens zwei Verfahren sind versiegelt, und nur, wenn sie zu einem Geheimnis gehören.
- Namen in den Worten der Welt, nicht „Probe" oder „Kampf", wenn die Welt eigene Wörter hat.

## Ausgabe
Ein einziges JSON-Objekt mit genau diesen Feldern:
{
  "traits": [{"id": "kurz-und-klein", "name": "Name", "form": "stufe", "min": 0, "max": 5, "start": 2, "who": "wer diesen Wert hat", "text": "ein Satz: was er misst und was an seinen Grenzen geschieht"}],
  "rules": [{"id": "kurz-und-klein", "name": "Name", "general": false, "known": true, "when": "ein Satz: wann es gilt", "uses": ["ids der Werte"], "how": "drei bis sechs Sätze: der genaue Ablauf mit Zahlen", "outcomes": ["jeder mögliche Ausgang als ein Satz"], "look": "ein Stichwort"}],
  "abilities": [{"id": "kurz-und-klein", "name": "Name", "mode": "active", "when": "wenige Wörter: wann es einsetzbar ist oder wirkt", "text": "ein bis zwei Sätze: was es genau bewirkt, mit Zahlen", "cost": {"trait": "id eines Vorrats", "amount": 1}, "price": "ein Preis, der keine Zahl ist", "uses": {"max": 2, "per": "wodurch die Einsätze zurückkommen"}, "rule": "id eines Verfahrens", "who": "wer es hat oder wie man dazu kommt", "known": true}]
}
- "abilities": "mode" ist active oder passive. "cost", "price", "uses" und "rule" stehen nur, wo sie gelten, sonst null.
- "general": true tragen nur die Verfahren, die zur Spielweise selbst gehören und die jede Spielerin von Anfang an kennen muss, auch wenn ihre Figur in dieser Welt fremd ist. Bräuche und Einrichtungen der Welt sind nicht allgemein.
- "look": ein einzelnes kleingeschriebenes Wort dafür, wie dieses Verfahren am Spieltisch aussieht (etwa wuerfel, karten, duell, waage, uhr, gebot, auszaehlung, ritual). Das Programm sucht danach eine passende Darstellung.
- "start": der Startwert der Spielfigur, oder null, wenn die Spielfigur diesen Wert nicht hat (etwa ein Wert für Orte oder Wesen). Bei "merkmal" entfallen min, max und start.`;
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
