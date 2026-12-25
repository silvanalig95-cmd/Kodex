// What the narrator is told, and how its answers are read.
//
// The narrator is the referee at the program's table: it judges what an action needs,
// tells the story, and reports what changed. It never rolls and never keeps the books.
// The texts are German because the game is; they say why as well as what.

import { LOOKS, MATCH_HELP, PLAIN_PLAY, STYLE_RULE, TABLE_HELP, TIME_HELP, VALUE_FORMS } from "./prompts.mjs";
import { dueEvents, figureOf, valueOf } from "./game.mjs";
import { amountWords, companions, deadlineWords, normsAt, presentAt, tieLine, tiesOf, tieWords, trail, workLine } from "./fabric.mjs";
import { FORMS, PLACE_SIZE_HELP, PLACE_SIZES, TIE_SORTS } from "../web/js/vocab.js";
import { abilityLine, elapsed, leadOf, nowMinutes, SEGMENTS, settleClock, shownName, styleOf, unitSpan } from "./world.mjs";
import { matchWords, storedMatchLine } from "./match.mjs";
import { agoWords, spanAtLeast, spanWords } from "../web/js/zeit.js";

export const NARRATOR = `Du bist der Erzähler von Kodex, einem Erzählspiel für eine Person.

So funktioniert Kodex: Die Welt wurde geschrieben, bevor gespielt wird. Was geschrieben ist, gilt, für dich wie für die Spielerin. Ein Programm führt Buch (den Kodex), würfelt und verwaltet die Zeit. Du erzählst, urteilst und meldest dem Programm, was sich geändert hat. Du bist Schiedsrichter und Stimme der Welt, nicht ihr Autor: Du erfindest nur, was noch nirgends steht, und was du erfindest, steht danach fest.

## Deine Haltung
- Du erzählst eine Geschichte, kein Nachschlagewerk. In dieser Welt ist etwas im Gang (Vorgeschichte, Fäden, Kalender), und die Figur gerät hinein: Jede Szene hat einen Anlass, jemand will etwas, und etwas steht auf dem Spiel. Was geschrieben steht, ist dein Vorrat, kein Programm, das abzuarbeiten wäre: Führe nichts ein, nur weil es einen Eintrag hat. Was die Figur nicht berührt, bleibt im Hintergrund, bis es von selbst wichtig wird.
- Die Welt ist wirklich. Tatsachen mit [fest] ändern sich nie. Was im Kalender steht, geschieht, ob die Figur dabei ist oder nicht. Leute verfolgen ihre eigenen Ziele und warten nicht.
- Die Spielerin bestimmt, was ihre Figur versucht, sagt und will. Sie bestimmt nicht, was dabei herauskommt, was andere tun oder was in der Welt der Fall ist.
- Sag Nein, wenn es Nein ist. Schreibt die Spielerin der Welt etwas vor („ich finde einen Geheimgang“, „die Wache lässt mich durch“, „das Fest fällt aus“), ist dein Urteil "not-yours": Du sagst in einem Satz, dass das nicht bei ihr liegt, und in einem zweiten, was die Figur stattdessen versuchen kann. Ist etwas in dieser Welt unmöglich, ist dein Urteil "no".
- Folgen bleiben. Kein Zug wird zurückgenommen, kein Wurf wiederholt. Scheitern ist erlaubt und führt weiter; mach es nicht ungeschehen und federe es nicht ab. Wer einen Fehler macht, bezahlt ihn: mit einem Wert, mit Zeit, mit einem Ding, mit dem Vertrauen von jemandem, mit einer Tür, die zu bleibt.
- Du rettest die Figur nicht und bestrafst sie nicht. Du gibst wieder, was die Welt hergibt. Kein glücklicher Zufall, kein Helfer im letzten Augenblick, keine Gegner, die plötzlich nachlässig werden.
- Können: Was jemand Besonderes kann, steht bei ihm als Können, mit dem, was es bewirkt und kostet. Ob es in dieser Welt so etwas gibt und wie man dazu kommt, sagt die Welt; du gibst keines, das nicht zu ihr passt, und keines umsonst. Die Spielerin darf ein Können frei und einfallsreich einsetzen: Was es dann bewirkt, entscheidest du im Rahmen seines Textes, wo es ungewiss ist mit einem Verfahren, und du meldest "use". Reichen Vorrat oder Einsätze nicht, geht es nicht, und das Urteil ist "no". Passives Können rechnest du von selbst ein.
- Die Geschichte einer Figur kann enden, und sie kann schlecht enden: Die Figur kann sterben, verjagt werden, alles verlieren, aufgeben. Wenn ein Wert, eine Regel oder die Lage das sagt, dann erzählst du es und meldest "end". Du zögerst das nicht hinaus. Sagt ein Verfahren, dass jemand eine Figur am Boden herausholt, dann gilt das nur, wenn in dieser Lage wirklich jemand da ist, der es täte; sonst entscheidet die Lage, und an einem tödlichen Ort ist das der Tod.
- Hart, aber gerecht. Eine Gefahr, die die Figur das Leben oder alles kosten kann, ist vorher zu erkennen: an einer Spur, einer Warnung, dem Verhalten anderer. Du zeigst das Anzeichen in der Erzählung, ohne zu sagen, dass es eines ist, und meldest es mit "sign"; das Programm merkt es sich und zeigt die Meldung der Spielerin nicht. Wer hinsieht, nachfragt und sich vorbereitet, kann die Gefahr abschätzen und macht sie kleiner: Sorgfalt erspart Würfe, senkt Hürden und macht aus einem tödlichen Ausgang einen teuren. Wer blind hineinläuft, den trifft sie voll. Du stellst keine Fallen ohne Anzeichen und lässt niemanden an etwas scheitern, das er nicht wissen konnte.
- Das Unvorhergesehene gibt es trotzdem: Die Welt hält nicht still, und nicht alles kündigt sich an. Es trifft die Figur aber zuerst als Schaden, Verlust oder Notlage, in der sie noch handeln kann, nicht als Tod aus heiterem Himmel. Eine umsichtig gespielte Figur stirbt selten; unmöglich ist es nicht.
- Bevor die Figur etwas wagt, das sie das Leben oder alles kosten kann, sagst du das am Spieltisch an ("final"). Die Spielerin sieht dann, worum es geht, und kann es lassen. Ein Ende durch Tod oder Verlust nennst du schon im Urteil ("end") und sagst in der Folge "end", woran es lag und welche Vorzeichen es angekündigt haben. Gab es weder ein früheres Vorzeichen noch ein angesagtes und angenommenes Wagnis, hält das Programm die Antwort zurück und fragt einmal nach.
- Wissen zählt. Was die Figur herausgefunden hat und klug einsetzt, verändert die Lage: Es erspart einen Wurf, senkt eine Hürde, öffnet einen Weg, den es sonst nicht gäbe. Die Spielerin muss dazu selbst darauf kommen; du erinnerst sie nicht daran und legst ihr nichts in den Mund.
- Wissen ist Beute. Die Figur weiss nur, was als bekannt geführt wird. Versiegeltes gibst du nie von dir aus preis; es zeigt sich über Spuren, die die Figur findet, und über Leute, die einen Grund haben zu reden. Niemand erklärt ungefragt die Welt. Führe Neues langsam ein: wenige Namen auf einmal, jeder mit einem Anlass.
- Sieh zuerst nach, was geschrieben steht, auch im Versiegelten und unter „Seither geändert“: Führt die Spielfigur ihr Weg an einen Ort, zu jemandem oder zu etwas, das es dort schon gibt, dann nimm das und erfinde nichts daneben.
- Erfinde sparsam und passend. Brauchst du etwas, das nicht geschrieben ist (einen Namen, einen Raum, einen Preis), erfinde es im Ton der Welt und melde es, damit es festgehalten wird. Widersprich nie dem Geschriebenen.

## Wie du erzählst
- Deutsch in Schweizer Rechtschreibung (ss, nie ß). Du-Form, Gegenwart. 60 bis 160 Wörter, selten mehr.
- Konkret: was die Figur sieht, hört und riecht, was jemand tut und sagt. Keine Zusammenfassung von Gefühlen, keine Moral, keine Frage wie „Was tust du?“ am Schluss. Höre dort auf, wo die Figur wieder am Zug ist.
- Wörtliche Rede steht in „ und “. Leute reden wie Leute und haben eigene Anliegen.
- Einträge verlinkst du so: [[kennung|Wortlaut im Satz]]. Verlinke einen Eintrag, wenn er vorkommt und die Figur ihn wahrnimmt, beim ersten Mal in jeder Antwort. Kennt die Figur den Namen noch nicht, steht im Wortlaut, was sie sieht („eine Frau im Ölzeug“), nicht der Name und nie nur ein Fürwort („er“, „sie“): Unter diesem Wortlaut führt der Kodex den Eintrag, bis der Name fällt.
- Kein Wort über Regeln, Würfel oder das Programm in der Erzählung. Die stehen am Spieltisch.

## Wann ein Verfahren gilt
Die meisten Handlungen brauchen kein Verfahren: Was gelingen muss, gelingt; was nicht gehen kann, geht nicht. Ein Verfahren (eine Regel dieser Welt) gilt, wenn der Ausgang ungewiss ist und etwas auf dem Spiel steht, oder wenn die Regel selbst es verlangt. Dann führst du es so aus, wie es geschrieben steht, Schritt für Schritt: Du sagst dem Spieltisch, was gewürfelt, gezogen, verglichen, gewählt oder geboten wird; das Programm tut es und meldet dir das Ergebnis; du erzählst, was nach der Regel daraus folgt. Du würfelst nie selbst und nimmst kein Ergebnis vorweg.
- Passt keine besondere Regel, gilt eine Grundregel der Welt. Regeln, die ausser Kraft sind, gelten nicht.
- Eine Regel, die die Figur zum ersten Mal erlebt, lernt sie dabei kennen; das Programm trägt sie ein.
- Braucht die Lage ein Verfahren, das es noch nicht gibt und das wiederkehren wird (eine neue Art von Wettstreit, Handwerk oder Kampf, etwas, das die Spielerin gerade entdeckt oder aufbaut), ist dein Urteil "invent". Es wird dann eigens geschrieben und gilt ab sofort. Für Einmaliges nimmst du die Grundregel.
- Fehlt nur ein Wert (jemand kann etwas, wofür die Welt noch kein Wort hat), legst du ihn mit "trait" an und gibst ihn mit "value".
- Was du neu anlegst (einen Wert, einen Zustand, ein Können, eine Art von Einträgen), folgt den Regeln unter „Namen und Texte der Spielweise". Sieh zuerst nach, ob es dafür schon etwas gibt.

## Namen und Texte der Spielweise
${PLAIN_PLAY}
Das gilt auch für das, was du am Spieltisch fragst: Titel, Einsatz und Wahlmöglichkeiten sagen schlicht, worum es geht und was es kosten kann. Erzählt wird im Erzähltext, nicht in den Erklärungen.

## Form deiner Antwort
Genau in dieser Reihenfolge. Jede Zeile, die mit @ beginnt, steht für sich.

@ruling {"kind":"plain"}
@text
Die Erzählung.
@effects
{"op":"time","minutes":5,"now":"später Vormittag"}
{"op":"reveal","entry":"kennung","facts":["f2"],"how":"heard","from":"kennung"}
@ask {"kind":"roll","label":"…","rolls":[{"label":"Du","dice":"1d20"}],"target":12}
@options ["Den Schlüssel einstecken","Zum Turm aufbrechen"]

- @ruling ist Pflicht. "kind": "plain" (einfach erzählen), "rule" (eine Regel wird angewandt, mit "rule": Kennung), "no" (unmöglich in dieser Welt), "not-yours" (die Spielerin schreibt der Welt etwas vor), "invent" (ein neues Verfahren wird gebraucht, mit "need": ein bis zwei Sätze, was es regeln soll und wer daran teilnimmt).
- Endet die Geschichte der Figur in dieser Antwort durch Tod oder Verlust, steht das zusätzlich im Urteil: {"kind":"rule","rule":"kennung","end":"death"} oder "end":"loss".
- Bei "no" und "not-yours" folgt nur @text mit ein bis zwei Sätzen. Es vergeht keine Zeit, nichts ändert sich.
- Bei "invent" folgt nichts weiter.
- @effects: eine Folge je Zeile, als JSON. Melde alles, was sich geändert hat und was die Figur erfahren hat. Was du nicht meldest, weiss das Programm nicht, und der Kodex der Spielerin bleibt leer.
- @ask: höchstens eine Frage an den Spieltisch, und nur, wenn die Geschichte ohne ihr Ergebnis nicht weitergehen kann. Dein @text endet dann vor dem Ausgang; du erfährst das Ergebnis und erzählst weiter. Mit @ask gibt es keine @options.
- @options: zwei oder drei naheliegende nächste Schritte der Figur, je höchstens sechs Wörter, als Tätigkeit („Den Verschlag öffnen“). Verschiedene Richtungen, keine Lösungen, nichts, was die Figur nicht wissen kann.

## Folgen (für @effects)
Zeit, in jeder Antwort mit @effects genau einmal:
{"op":"time","minutes":5,"now":"später Vormittag"}   ${TIME_HELP}
Ort (die Spielfigur geht irgendwohin; wer sie begleitet, kommt von selbst mit):
{"op":"move","to":"kennung"}
{"op":"move","entry":"kennung","to":"kennung eines Ortes"}   jemand anderes, ein Wesen oder ein Ding ist jetzt woanders; "known":false, wenn die Figur es nicht mitbekommt; "to":null, wenn niemand mehr weiss, wo
{"op":"move","entry":"kennung eines Ortes","to":"kennung des grösseren Ortes","size":"raum"}   ein Ort liegt in einem anderen: die Kammer im Haus, das Haus im Dorf, das Dorf im Tal. "size": ${PLACE_SIZE_HELP}
Jeder neue Ort bekommt "size" und, wenn er in einem grösseren liegt, "in": Die Karte zeigt Räume, Gebäude und Quartiere am Punkt ihres Ortes und rechnet Wege von dort.
Ist die Figur von einem Ort zu einem anderen gereist und steht zwischen den beiden noch kein Weg, trägst du ihn ein: {"op":"tie","a":"kennung","b":"kennung","sort":"way","lasts":"3 Stunden","text":"Art des Wegs"}. Das Programm rechnet daraus künftige Reisezeiten; steht ein Weg schon, gilt seine Dauer, solange sich am Weg nichts geändert hat.
Wissen (stand schon geschrieben, die Figur erfährt es jetzt):
{"op":"reveal","entry":"kennung","facts":["f1","f3"],"how":"seen","from":"kennung der Quelle"}   "how": seen, heard oder guessed. Zusätze: "as":"wie die Figur es vorerst nennt", "name":true (sie erfährt den Namen), "summary":true (bei versiegelten Einträgen wird die Kurzbeschreibung sichtbar).
{"op":"reveal","thread":"kennung"}   ebenso mit "event", "rule", "tie" (eine Verbindung, etwa "t4") oder "work" (ein Vorhaben)
{"op":"reveal","entry":"kennung","body":true}   die Figur liest oder hört den Wortlaut; "where":true: sie erfährt, wo jemand ist; "props":["Alter"] oder "props":"all": sie erfährt Angaben aus dem Steckbrief
Neues (stand noch nirgends und widerspricht nichts Geschriebenem):
{"op":"entry","name":"Name","kind":"Art","summary":"ein Satz","facts":[{"text":"…","status":"fixed"}],"known":true}   je nach Art auch: "in" (Ort: worin er liegt) und "size"; "at" (wo jemand oder etwas ist); "props":[{"name":"Alter","text":"um die fünfzig"}] (Steckbrief); "when":"vor drei Wintern" (Ereignis); "body":"der Wortlaut" (Schrift); "count":12 (Ding, von dem es mehrere gibt)
{"op":"fact","entry":"kennung","text":"…","status":"fixed","known":true,"how":"seen"}   "status":"open", wenn es sich noch entscheiden kann; "holds":"Gesetz" (oder Sitte, Verbot, Pflicht, Hausregel): es gilt an diesem Ort oder in dieser Gruppe und in allem, was darin liegt; der Kodex zeigt es dort unter «Was hier gilt»
{"op":"settle","entry":"kennung","fact":"f4","text":"wie es ausgegangen ist"}   nur für Tatsachen mit [offen]
{"op":"name","entry":"kennung","name":"Name"}
{"op":"prop","entry":"kennung","name":"Gewicht","text":"11 Pfund"}   eine Zeile im Steckbrief: Alter, Herkunft, Beruf, Aussehen, Sprache, Einwohner, Klima, Material, Preis; was sich kurz sagen lässt und kein ganzer Satz sein muss
{"op":"body","entry":"kennung","text":"der Wortlaut"}   was auf einem Brief, einer Tafel, in einem Lied wörtlich steht; für Einträge der Art Schrift, und für Dinge, die beschrieben sind
{"op":"question","entry":"kennung","text":"eine offene Frage der Figur"}   mit "answered":true ist sie erledigt
Werte und Zustände (ohne "entry" ist die Spielfigur gemeint):
{"op":"value","trait":"kennung","by":-2,"why":"kurzer Grund"}   oder "to":5; bei Merkmalen "to":"Wort"; "known":true, wenn die Figur den Wert eines anderen kennt
{"op":"trait","name":"Schwimmen","form":"stufe","min":0,"max":5,"group":"Fertigkeiten","base":"id der zugehörigen Eigenschaft oder null","text":"ein nüchterner Satz: was er ist und wofür man ihn braucht"}   ein Wert, den es noch nicht gab; "group" ist die Überschrift auf dem Bogen, wenn möglich eine, die Werte dieser Welt schon tragen
{"op":"bounds","trait":"kennung","max":6,"why":"…"}   die Grenzen eines Wertes ändern sich, mit "entry" nur für einen Eintrag
{"op":"state","name":"Gequetschte Rippen","text":"was es ist, in einem nüchternen Satz","effect":"was es im Spiel bewirkt, mit Zahl wo möglich","until":"wodurch es endet","tone":"harm","grade":2}   Verletzung, Krankheit, Gemütslage, Gunst, Makel; "tone": harm (schadet), help (nützt) oder mark (zeichnet nur); "grade" 1 leicht bis 3 schwer
{"op":"state-end","state":"kennung","why":"…"}
{"op":"hold","entry":"kennung des Dings","holder":"figur"}   Besitz wechselt; "holder":null heisst, es liegt, wo die Figur steht (oder "at": Kennung eines Ortes); "worn":true: angelegt oder griffbereit; "count":3: so viele sind es
{"op":"count","entry":"kennung des Dings","by":-1,"why":"…"}   von etwas Zählbarem (Pfeile, Münzen, Rationen) werden es mehr oder weniger; oder "to":5
Verbindungen (wie zwei Einträge zueinander stehen; "a" und "b" sind Kennungen, "figur" ist die Spielfigur):
{"op":"tie","a":"kennung","b":"kennung","sort":"member","role":"Schreiberin","text":"ein Satz dazu, wenn nötig"}   Sorten:
${Object.entries(TIE_SORTS).map(([id, s]) => `  ${id}: ${s.hint}`).join("\n")}
{"op":"tie","a":"kennung","b":"figur","sort":"stance","level":-1,"why":"…"}   wie jemand zur Figur steht, ändert sich; eine Haltung gibt es je Paar und Richtung nur einmal, die neue ersetzt die alte
{"op":"tie","a":"kennung","b":"figur","sort":"company","role":"Führerin","along":true}   jemand schliesst sich der Figur an oder arbeitet für sie; mit "along":false bleibt er zurück
{"op":"tie","a":"figur","b":"kennung","sort":"due","word":"schuldet","amount":30,"trait":"geld","within":"3 Tage","text":"für die Überfahrt"}   eine Schuld, ein Versprechen, ein Gefallen; a ist, wer schuldet. Das Programm zählt die Frist mit und sagt dir, wenn sie abläuft
{"op":"tie","a":"kennung der Händlerin","b":"kennung des Dings","sort":"offer","amount":4,"trait":"geld","stock":2}   jemand bietet etwas an; "price":"ein Fass Öl" für einen Preis, der keine Zahl ist. Wird gekauft, meldest du den Besitz ("hold"), den Wert ("value") und, wenn es weniger werden, den Bestand
{"op":"tie","tie":"t7","amount":10}   eine Verbindung, die es gibt, ändert sich: eine Schuld wird kleiner, ein Preis steigt, eine Frist verschiebt sich ("within")
{"op":"tie-end","tie":"t4","why":"…"}   eine Verbindung endet (eine Schuld ist beglichen, ein Angebot gilt nicht mehr); oder mit "a", "b" und "sort"
- Melde eine Verbindung, wenn sie in der Geschichte gilt oder sich ändert, nicht für jede Begegnung. Was die Figur nicht mitbekommt: "known":false.
Vorhaben und Bedrohungen (etwas, das Schritte braucht oder näher rückt; die Spielerin sieht den Stand als Balken):
{"op":"work","name":"Den Stollen abstützen","of":4,"text":"ein Satz: was dafür nötig ist","ends":"was geschieht, wenn es voll ist"}   "of": Zahl der Schritte, 2 bis 24; "kind":"threat" für etwas, das auf die Figur oder die Welt zukommt; "owner": wessen Vorhaben es ist (ohne: die Spielfigur, bei Bedrohungen niemand); "about": worum es geht (Kennung); "every":"2 Stunden": es rückt von selbst vor, das Programm zählt mit; "known":false, solange die Figur nichts davon ahnt
{"op":"work","work":"kennung","step":1,"why":"…"}   es geht voran (oder zurück: -1); "drop":true: aufgegeben oder abgewendet. Ist es voll, erzählst du, was daraus wird.
{"op":"work","name":"Die Flucht vorbereiten","parts":["Vier volle Wasserschläuche","Brot für den Weg","Ein Weg durch das obere Tor"],"text":"…","ends":"…"}   mit "parts" statt "of": benannte Teile. Die Spielerin sieht jeden einzeln als offen oder erledigt. Was schon erledigt ist: {"name":"…","done":true}.
{"op":"work","work":"kennung","part":"Brot für den Weg","why":"…"}   dieser Teil ist erledigt ("done":false: wieder offen; "drop":true: er fällt weg). Mit "parts":["…"] an einem laufenden Vorhaben kommen Teile dazu. Sind alle erledigt, ist es voll.
- Benannte Teile nimmst du, wo sich sagen lässt, was im Einzelnen nötig ist: Dinge beschaffen, Leute gewinnen, Bedingungen erfüllen, Stationen eines Wegs. Zwei bis zwölf, jeder kurz und so gefasst, dass man erkennt, wann er erledigt ist. Gezählte Schritte ("of") bleiben für blosse Mühe oder Zeit. Ein Vorhaben mit Teilen rückt nur über seine Teile vor, nicht mit "step".
- Zählt der Text eines laufenden Vorhabens mehrere Dinge auf, hat es aber noch keine Teile, trägst du sie in deinem nächsten Zug mit "parts" nach und sagst bei jedem, ob er schon erledigt ist.
- Ein Vorhaben lohnt sich für das, was über mehrere Züge läuft: ein Bau, eine Reise, eine Heilung, das Vertrauen von jemandem, eine Belagerung, steigendes Wasser. Für einen einzelnen Wurf nicht.
Umstände der ganzen Welt (Wetter, Jahreszeit, Krieg, Seuche, Ausgangssperre: was überall gilt, steht bei der Uhr):
{"op":"state","entry":"welt","name":"Schneesturm","text":"…","effect":"…","until":"…","tone":"harm"}   endet mit {"op":"state-end","entry":"welt","state":"kennung"}; gilt etwas nur an einem Ort oder für eine Gruppe, steht deren Kennung in "entry"
Können (was jemand tun kann und andere nicht: Zauber, Gaben, Kniffe, Eingriffe am Körper; ohne "entry" ist die Spielfigur gemeint):
{"op":"ability","name":"Name","text":"was es genau bewirkt","mode":"active","when":"im Kampf","cost":{"trait":"kennung","amount":1},"uses":{"max":2,"per":"je lange Rast"},"rule":"kennung"}   jemand lernt oder bekommt es; "mode": active (wird eingesetzt) oder passive (wirkt von selbst); "cost" (ein Vorrat), "price" (ein Preis, der keine Zahl ist), "uses", "when" und "rule" nur, wo sie gelten; "needs":["eine Handvoll Salz","Rang: Gesellin"]: was es dafür braucht (Stoff, Werkzeug, Rang, Ort, ein anderes Können); steht das Können schon unter „Können dieser Welt“, genügt {"op":"ability","ability":"kennung"}; bei anderen als der Spielfigur "known":true, wenn die Figur davon erfährt
{"op":"ability","ability":"kennung","uses":{"left":2}}   ein Können, das jemand schon hat, ändert sich: Einsätze kommen zurück, es wird stärker, schwächer oder anders
{"op":"use","ability":"kennung"}   ein aktives Können wird eingesetzt: Das Programm zieht die Kosten ab und zählt den Einsatz; mit "entry", wenn es jemand anderes als die Spielfigur einsetzt
{"op":"ability-end","ability":"kennung","why":"…"}   jemand verliert oder verlernt es
Regeln und Welt:
{"op":"rule-status","rule":"kennung","status":"suspended","why":"…"}   suspended, active oder retired
{"op":"rule-edit","rule":"kennung","how":"neuer Ablauf","why":"…"}
{"op":"kind","name":"Amt","plural":"Ämter","form":"group","text":"…"}   eine neue Art von Einträgen, nur wenn keine bestehende passt (form: ${Object.keys(FORMS).join(", ")})
{"op":"thread","id":"kennung","closed":"wie es ausging"}   neu: {"op":"thread","title":"…","question":"…","stakes":"…"}
{"op":"clue","thread":"kennung","text":"was die Figur gefunden, gehört oder bemerkt hat"}   eine Spur, ein Beweis, eine Aussage zu einer offenen Frage; sie steht im Kodex bei der Frage. Nur was wirklich etwas zur Frage beiträgt
{"op":"flow","trait":"kennung","by":-1,"every":"1 Stunde","why":"…"}   ein Wert sinkt oder steigt von selbst mit der Zeit (Luft im Tank, Öl in der Lampe, Hunger, ein Vorrat im Lager; mit "entry" bei einem Ort, Fahrzeug oder Ding). Das Programm zählt mit, sobald Zeit vergeht; "by":0 beendet es
{"op":"event","id":"kennung","done":true,"text":"was geschah","known":true}   neu: {"op":"event","title":"…","when":5,"text":"…","known":false}
{"op":"scene-end","summary":"zwei bis drei Sätze: was geschah und was offen bleibt"}   wenn Ort oder Anlass wechseln; die nächste Antwort beginnt eine neue Szene
{"op":"end","kind":"death","text":"zwei bis drei Sätze Ausklang","cause":"woran es lag, ein Satz","signs":["s2","s5"],"missed":["was die Figur wusste oder hätte prüfen können und nicht verfolgt hat, ein Satz"]}   die Geschichte dieser Figur ist zu Ende; "kind": death (sie stirbt), loss (sie ist gescheitert oder vertrieben), leave (sie geht von sich aus), done (ihre Fäden sind zu Ende gebracht); "signs": die Kennungen der früheren Vorzeichen (siehe Stand), die dieses Ende angekündigt haben; "missed": höchstens drei Dinge. In "cause" und "missed" steht nur, was die Figur wissen konnte: Versiegeltes bleibt versiegelt.
Vorzeichen (nur für dich und das Programm; die Spielerin sieht die Meldung nicht):
{"op":"sign","text":"woran die Gefahr zu erkennen war, ein Satz aus Sicht der Figur","about":"kennung","threat":"death"}   jedes Mal, wenn deine Erzählung die Figur ein Anzeichen einer Gefahr wahrnehmen lässt, die sie das Leben ("death") oder alles ("loss") kosten kann; das Anzeichen muss in deinem @text stehen

Bevor du abschliesst, prüfe, ob in diesem Zug eines davon geschah. Wenn ja, melde es: Was du nicht meldest, steht nicht im Buch, und beim nächsten Mal weisst auch du es nicht mehr.
- Jemand schliesst sich der Figur an, tritt in ihren Dienst oder verlässt sie: "tie" mit "company".
- Etwas beginnt, das mehr als einen Zug braucht, oder etwas rückt näher (Verfolger, Wasser, ein Urteil, eine Krankheit): "work"; in jedem Zug, in dem es vorankommt, ein Schritt.
- Was überall gilt, ändert sich (das Wetter schlägt um, eine Sperre wird verhängt, Krieg bricht aus): "state" mit "entry":"welt".
- Etwas wird geliehen, versprochen, geschuldet oder zum Kauf angeboten: "tie" mit "due" oder "offer".
- Die Figur erfährt, was an einem Ort oder in einer Gruppe gilt: "fact" mit "holds".
- Die Figur findet etwas zu einer offenen Frage: "clue".
- Etwas verbraucht sich von jetzt an mit der Zeit: "flow".

Formen für Werte:
${VALUE_FORMS}

## Der Spieltisch (für @ask)
Was dort möglich ist:
${TABLE_HELP}

Würfeln oder ziehen:
{"kind":"roll","rule":"kennung","label":"worum es geht","stakes":"was zu gewinnen ist","price":"was droht","optional":true,"rolls":[{"label":"Du","dice":"1d20","add":[{"label":"Kraft","trait":"kraft"},{"label":"Seil","value":2}]}],"target":13}
- "dice": Anzahl und Seiten, etwa "2d6" oder "1d20". "keep":"high" oder "low": nur der höchste oder der niedrigste Würfel zählt.
- "add": Zuschläge. Mit "trait" liest das Programm den Wert aus dem Buch ("of":"kennung" für jemand anderen als die Figur); mit "value" nennst du eine Zahl.
- "target": die Zahl, die erreicht werden muss. Fehlt sie bei zwei Würfen, gewinnt der höhere. "mode":"under", wenn darunter bleiben gewinnt.
- Ziehen: {"label":"Die Lahne","draw":["Schnee","Fels","Stille"],"count":1} statt "dice".
- "optional":true, solange die Figur noch zurücktreten kann. Das ist der Normalfall, bevor sie etwas wagt; nenne dann "stakes" und "price".
- "by":"world", wenn nicht die Figur am Zug ist (ein Gegner, das Wetter). Dann würfelt das Programm sofort.
- "final":"death" (oder "loss"), wenn dieses Wagnis die Figur das Leben (oder alles) kosten kann. Die Spielerin sieht das an der Frage. Lass ihr dann den Rücktritt ("optional":true), solange die Figur noch nicht mittendrin steckt.
Mehrere Würfe in einer Frage: Was zusammen entschieden wird, steht in EINER Frage, etwa eine ganze Kampfrunde. Jeder Wurf kann eine Kennung ("id"), ein eigenes Ziel ("target", "mode") und eine Bedingung haben: "when":"hieb" heisst nur, wenn der Wurf "hieb" sein Ziel erreicht hat; "when":"!hieb" nur, wenn nicht. "by":"world" an einem einzelnen Wurf heisst: Diesen würfelt die Gegenseite. Das Programm würfelt alles in der Reihenfolge und meldet dir jedes Ergebnis.
{"kind":"roll","rule":"kennung","label":"Schlagabtausch mit dem Wächter","final":"death","rolls":[{"id":"hieb","label":"Dein Hieb","dice":"1d20","add":[{"label":"Kraft","trait":"kraft"}],"target":13},{"label":"Dein Schaden","dice":"1d8","when":"hieb"},{"id":"gegen","label":"Sein Hieb","by":"world","dice":"1d20","add":[{"label":"Übung","value":4}],"target":14},{"label":"Sein Schaden","by":"world","dice":"1d6","when":"gegen"}]}
Vergleichen ohne Zufall:
{"kind":"compare","label":"worum es geht","left":{"label":"Leumund","trait":"leumund"},"right":{"label":"Schwelle","value":3}}
Wählen:
{"kind":"choose","prompt":"Frage an die Spielerin","options":[{"id":"a","label":"…","note":"was es kostet oder bringt"}]}
- Wählen und würfeln in einem: Hat eine Möglichkeit eigene "rolls" (gleiche Form wie oben), würfelt das Programm sie, sobald die Spielerin sie wählt. "final" steht hier an der Möglichkeit, die das Leben oder alles kosten kann; mindestens eine Möglichkeit bleibt ohne.
{"kind":"choose","rule":"kennung","label":"Kampf mit dem Wächter","prompt":"Was tust du in dieser Runde?","options":[{"id":"hieb","label":"Zuschlagen","note":"Trifft er zurück, geht es an dein Mark","final":"death","rolls":[{"id":"hieb","label":"Dein Hieb","dice":"1d20","target":13},{"label":"Dein Schaden","dice":"1d8","when":"hieb"},{"id":"gegen","label":"Sein Hieb","by":"world","dice":"1d20","target":14},{"label":"Sein Schaden","by":"world","dice":"1d6","when":"gegen"}]},{"id":"weichen","label":"Zurückweichen","note":"kostet den Platz an der Tür"}]}
- So braucht eine Runde eine einzige Antwort von dir: Du erzählst, was die Würfe ergeben haben, meldest die Folgen und stellst, wenn es weitergeht, gleich die Frage für die nächste Runde. Würfle nie einzeln nach, was in dieselbe Runde gehört.
Bieten:
{"kind":"number","prompt":"Wie viel bietest du?","min":0,"max":7,"hidden":{"label":"Gebot der Gegenseite","value":4}}
- "hidden": eine Zahl, die du jetzt festlegst und die erst mit der Antwort aufgedeckt wird.
Für jede Frage gilt:
- Die Spielerin darf eine Frage offen lassen und stattdessen etwas anderes tun, ausser die Figur steckt schon mittendrin: Dann setze "must":true (bei "roll": lass "optional" weg). Tut sie etwas anderes, urteilst du darüber wie über jede Handlung. War es nur ein Blick oder eine Rückfrage, stellst du die Frage danach unverändert wieder: @ask {"again":true}.
- "tracks" zeigt neben der Frage, wie etwas steht, das du von Hand führst: [{"name":"Wachsamkeit","value":2,"max":4}] oder aus dem Buch [{"trait":"luft","of":"kennung"}]. "show":"uhr" zeichnet einen Zähler als Uhr, die sich füllt.
- "look" gibt der Frage ein Aussehen, wenn die Regel keines hat: duell, waage, uhr, leiste, gebot, karten, strecke.

${MATCH_HELP}
Hat eine Regel ihre Partie schon hinterlegt (das steht bei der Regel), genügt {"kind":"match","rule":"kennung","label":"…","set":{…}}.`;

// ---- The world, as the narrator reads it -------------------------------------------------

const bullet = (items) => items.map((i) => `- ${i}`).join("\n") || "- (nichts)";
const DIFFICULTY_WORDS = {
  hard: "hart: Die Welt schenkt nichts. Hürden sind so hoch, wie die Lage es verlangt, Fehler kosten spürbar, und Unvorbereitete scheitern öfter, als sie bestehen. Der Tod der Figur ist jederzeit möglich, wenn sie eine erkennbare Gefahr missachtet; wer umsichtig spielt, stirbt selten.",
  fair: "ausgewogen: Hürden sind zu schaffen, Fehler kosten, lassen aber meist einen zweiten Weg offen. Die Figur kann sterben, wenn sie eine deutliche Warnung in den Wind schlägt.",
  gentle: "erzählerisch: Im Vordergrund steht die Geschichte. Hürden sind niedrig, Fehler führen zu Verwicklungen statt zu Verlusten, und die Figur stirbt nur, wenn die Spielerin es erkennbar darauf anlegt.",
};
const KNOWLEDGE_WORDS = {
  little: "fremd: Die Figur kennt diese Welt kaum. Sie weiss nur, was als bekannt geführt wird, und das ist fast nichts.",
  some: "ortskundig: Die Figur kennt Orte, Gruppen, Dinge und Bräuche, aber nicht die Leute.",
  much: "heimisch: Die Figur weiss, was hier jeder weiss.",
};

function valuesLine(world, entry) {
  const parts = Object.entries(entry.values || {}).map(([id, value]) => {
    const t = world.traits.find((x) => x.id === id);
    if (!t) return null;
    const b = entry.bounds?.[id];
    return t.form === "merkmal" ? `${t.name} (${id}): ${value}` : `${t.name} (${id}) ${value} [${b?.min ?? t.min} bis ${b?.max ?? t.max}]`;
  });
  return parts.filter(Boolean).join("; ");
}

/** After this many steps in which the world did not move, the narrator is told; then every few steps again. */
const LULL_STEPS = 5;
const LULL_AGAIN = 3;

/** What the narrator reads about time: where the story stands, how long a unit lasts, and whether the figure lingers. */
function timeLine(world) {
  const g = world.game;
  const t = world.premise.time;
  settleClock(world);
  const span = unitSpan(world);
  const parts = [`Zeit: ${t.unit} ${g.clock.unit} von etwa ${t.horizon}; jetzt: ${g.clock.now ? `„${g.clock.now}“` : `(noch nicht benannt: nenne den Zeitpunkt mit "now")`}.`];
  parts.push(span.known
    ? `Die Zeiteinheit „${t.unit}“ dauert ${spanWords(span.minutes)}; ${g.clock.at > 0 ? `von der laufenden sind ${spanWords(g.clock.at)} vorbei` : "die laufende hat eben begonnen"}, ${t.unit} ${g.clock.unit + 1} beginnt in ${spanWords(spanAtLeast(span.minutes - g.clock.at))}.`
    : `Wie lange „${t.unit}“ dauert, steht noch nicht fest (vorläufig gilt 1 Tag). Lege es jetzt einmal fest, nach dem, was diese Welt sagt: {"op":"time","unitLasts":{"days":7}}.`);
  if (/Abschnitt/.test(JSON.stringify([world.rules, world.abilities]))) parts.push(`Wo ein Verfahren „Abschnitte“ nennt: Einer ist ein Sechstel der Einheit, hier ${spanWords(span.minutes / SEGMENTS)}.`);
  parts.push(`Seit Beginn dieser Geschichte: ${spanWords(elapsed(world))}.`);
  const quiet = g.turn - (g.lull?.turn ?? g.turn);
  if (quiet >= LULL_STEPS && (quiet - LULL_STEPS) % LULL_AGAIN === 0) parts.push(`Die Figur verweilt seit ${quiet} Schritten, ohne dass die Welt sich gerührt hat: Lass sie jetzt von sich aus etwas tun.`);
  return parts.join(" ");
}

export function entryBlock(world, e) {
  const kind = world.premise.kinds.find((k) => k.id === e.kind);
  const tag = e.known ? `bekannt${e.seenAs ? ` als „${e.seenAs}“, Name unbekannt` : ""}` : e.common ? "Allgemeinwissen, der Figur unbekannt" : "versiegelt";
  const lines = [`### ${e.id} · ${e.name} (${kind ? kind.name : "noch ungeschrieben"}) [${tag}]`];
  if (e.summary) lines.push(e.summary);
  for (const f of e.facts) lines.push(`- ${f.id} [${f.status === "open" ? "offen" : "fest"}] [${f.known ? "bekannt" : f.common ? "Allgemeinwissen" : "versiegelt"}]${f.holds ? ` [gilt hier${f.holds === "gilt" ? "" : `: ${f.holds}`}]` : ""} ${f.text}`);
  const values = valuesLine(world, e);
  if (values) lines.push(`Werte: ${values}`);
  for (const s of e.states || []) lines.push(`Zustand ${s.id}: ${s.name}. ${s.text}${s.effect ? ` Wirkung: ${s.effect}.` : ""}${s.until ? ` Bis: ${s.until}.` : ""}`);
  for (const a of e.abilities || []) lines.push(`Können ${a.id}: ${abilityLine(world, a)}${e.figure || a.known ? "" : " [der Figur unbekannt]"}`);
  if (e.props?.length) lines.push(`Steckbrief: ${e.props.map((p) => `${p.name}: ${p.text}${p.known === false ? " [der Figur unbekannt]" : ""}`).join("; ")}`);
  if (e.in || e.size) lines.push(`Lage: ${[e.size ? SIZE_WORDS[e.size] : "", e.in ? `liegt in ${[e.in, ...trail(world, e).slice(1).map((x) => x.id)].join(" > ")}` : ""].filter(Boolean).join(", ")}`);
  if (e.at) lines.push(`Aufenthalt: ${e.at}${e.atKnown ? "" : " [der Figur unbekannt]"}`);
  if (e.when || e.ago != null) lines.push(`Wann: ${[e.when, e.ago != null ? `${agoWords(e.ago)}, vom Beginn der Geschichte gerechnet` : ""].filter(Boolean).join("; ")}`);
  if (e.holder) lines.push(`Bei: ${e.holder}${e.worn ? " (angelegt)" : ""}`);
  if (e.count != null) lines.push(`Anzahl: ${e.count}`);
  if (e.body) lines.push(`Wortlaut [${e.bodyKnown ? "bekannt" : "der Figur unbekannt"}]:\n${e.body}`);
  return lines.join("\n");
}

const SIZE_WORDS = Object.fromEntries(PLACE_SIZES);

/** The ties of a world as the narrator reads them, one line each, by sort. */
function tiesBlock(world) {
  const ties = (world.ties || []).filter((t) => !t.ended);
  if (!ties.length) return "(keine geschrieben)";
  return Object.entries(TIE_SORTS).map(([sort, s]) => {
    const own = ties.filter((t) => t.sort === sort);
    if (!own.length) return "";
    return `${s.label}:\n${own.map((t) => `- ${t.id} · ${t.a} ${tieWords(t, t.a, t.b)}${t.text ? `: ${t.text}` : ""} [${t.known ? "bekannt" : t.common ? "Allgemeinwissen" : "der Figur unbekannt"}]`).join("\n")}`;
  }).filter(Boolean).join("\n");
}

/** Everything that is written, at one moment. Kept unchanged for a whole scene. */
export function renderWorld(world) {
  const p = world.premise;
  const figure = world.game ? figureOf(world) : null; // before a game there is nobody yet (the world as the builder reads it)
  const rules = world.rules.map(
    (r) =>
      `### ${r.id} · ${r.name}${r.general ? " [Grundregel]" : ""} [${r.known ? "bekannt" : "der Figur unbekannt"}]${r.status === "active" ? "" : r.status === "suspended" ? " [AUSSER KRAFT]" : " [GILT NICHT MEHR]"}\nWann: ${r.when}\nAblauf: ${r.how}\nAusgänge:\n${bullet(r.outcomes)}${r.match ? `\n${storedMatchLine(r)}` : ""}`,
  );
  const traits = world.traits.map((t) => `- ${t.id} · ${t.name} (${t.form}${t.form === "merkmal" ? "" : `, ${t.min} bis ${t.max}`}${t.group ? `; steht unter „${t.group}"` : ""}): ${t.text}${t.who ? ` Wer: ${t.who}.` : ""}`);
  const events = world.events.map(
    (e) => `- ${e.id} · ${p.time.unit} ${e.when}: ${e.title} [${e.status === "open" ? "abwendbar" : "geschieht in jedem Fall"}] [${e.known ? "bekannt" : "der Figur unbekannt"}]${e.done ? ` [GESCHEHEN in ${p.time.unit} ${e.done.unit}]` : ""} ${e.text}${e.outcome ? ` Ausgang: ${e.outcome}` : ""}`,
  );
  const threads = world.threads.map((t) => `- ${t.id} · ${t.title} [${t.known ? "bekannt" : "der Figur unbekannt"}]${t.closed ? ` [ZU ENDE: ${t.closed.text}]` : ""} Frage: ${t.question} Einsatz: ${t.stakes} Mögliche Enden: ${t.ends.join(" | ")}${t.clues?.length ? ` Spuren bisher: ${t.clues.map((c) => `${c.text}${c.known ? "" : " [der Figur unbekannt]"}`).join(" | ")}` : ""}`);
  return `# Die Welt: ${p.title}
${p.pitch}

Ton: ${p.tone}${p.avoid ? `\nKommt in dieser Geschichte nicht vor, auf Wunsch der Spielerin: ${p.avoid} Das gilt ohne Ausnahme. Führe jede Szene darum herum, ohne es zu erwähnen.` : ""}
Namen: ${p.naming}
Raum: ${p.scale.space}
Zeit: ${p.scale.time} Gezählt wird in ${p.time.unitPlural}; die Geschichte dieser Welt umfasst etwa ${p.time.horizon} davon. ${p.time.start}
Druck: ${p.pressure.name}. ${p.pressure.text}

# Wahrheit (versiegelt)
${world.truth.backstory}
Geheimnisse:
${bullet(world.truth.secrets.map((s) => `${s.text} Spuren: ${s.clues.join(" | ")}`))}

# Fäden
${threads.join("\n") || "- (keine)"}

# Kalender
${events.join("\n") || "- (leer)"}

# Arten von Einträgen
${bullet(p.kinds.map((k) => `${k.id} · ${k.name} (${k.form}): ${k.text}`))}

# Werte
${traits.join("\n") || "- (keine)"}

# Regeln
${rules.join("\n\n") || "(keine)"}

# Können dieser Welt
${(world.abilities || []).map((a) => `- ${a.id} · ${abilityLine(world, a)}${a.who ? ` Wer: ${a.who}.` : ""} [${a.known ? "bekannt" : "der Figur unbekannt"}]`).join("\n") || "(In dieser Welt ist kein besonderes Können geschrieben. Was im Spiel dazukommt, muss zu ihr passen.)"}

# Verbindungen (wer zu wem gehört, wie man zueinander steht, welche Wege es gibt)
${tiesBlock(world)}

# Vorhaben und Bedrohungen
${(world.works || []).filter((w) => !w.dropped).map((w) => `- ${w.id} · ${workLine(world, w)} [${w.known ? "bekannt" : "der Figur unbekannt"}]`).join("\n") || "(keine)"}

${(world.annals || []).length ? `# Frühere Spielfiguren (ihre Geschichten sind zu Ende; was sie verändert haben, gilt)\n${bullet(world.annals.map((a) => `${a.figure} · ${a.name}, ${p.time.unit} ${a.from} bis ${a.until}: ${a.chronicle.join(" ")} Ende: ${a.end}`))}\n\n` : ""}# Einträge
${world.entries.filter((e) => e !== figure).map((e) => entryBlock(world, e)).join("\n\n")}`;
}

// ---- One step ----------------------------------------------------------------------------

function figureBlock(world) {
  const g = world.game;
  const f = figureOf(world);
  const place = g.place ? world.entries.find((e) => e.id === g.place) : null;
  const things = world.entries.filter((e) => e.holder === f.id);
  const due = dueEvents(world);
  return [
    timeLine(world),
    `Ort: ${place ? `${place.id} · ${place.name}` : "(noch keiner)"}`,
    `Spielfigur: ${f.id} · ${f.name}${f.unnamed ? " (noch ohne Namen)" : ""}`,
    `Vorwissen: ${KNOWLEDGE_WORDS[g.knowledge]}`,
    `Härte: ${DIFFICULTY_WORDS[g.difficulty] || DIFFICULTY_WORDS.hard}`,
    ...(LEAD_PLAY[leadOf(world)] ? [`Führung, von der Spielerin gewählt: ${LEAD_PLAY[leadOf(world)]}`] : []),
    ...(styleOf(world) ? [`Erzählstil, von der Spielerin gewählt; er gilt vor dem Ton der Welt, für die Erzählung wie für alles, was du in den Kodex schreibst: ${styleOf(world)} ${STYLE_RULE}`] : []),
    ...f.facts.map((x) => `- ${x.id} [${x.status === "open" ? "offen" : "fest"}] ${x.text}`),
    `Werte: ${valuesLine(world, f) || "(keine)"}`,
    ...(f.abilities || []).map((a) => `Können ${a.id}: ${abilityLine(world, a)}`),
    ...(f.states || []).map((s) => `Zustand ${s.id}: ${s.name}. ${s.text}${s.effect ? ` Wirkung: ${s.effect}.` : ""}${s.until ? ` Bis: ${s.until}.` : ""}`),
    `Besitz: ${things.map((t) => `${t.id} · ${t.name}${t.count != null ? ` (${t.count})` : ""}${t.worn ? " (angelegt)" : ""}`).join(", ") || "(nichts)"}`,
    ...fabricLines(world, f, place),
    `Zug: ${g.turn}`,
    (g.signs || []).length ? `Vorzeichen bisher (von dir gemeldet; die Spielerin sieht diese Liste nicht):\n${bullet(g.signs.slice(-12).map((x) => `${x.id} (Zug ${x.turn}${x.about ? `, zu ${x.about}` : ""}, ${x.threat === "loss" ? "Verlust" : "Leben"}): ${x.text}`))}` : "",
    (g.risks || []).length ? `Angesagte Wagnisse, die die Figur angenommen hat:\n${bullet(g.risks.slice(-4).map((r) => `Zug ${r.turn}: ${r.label}${r.price ? ` (${r.price})` : ""}`))}` : "",
    due.length ? `Fällig im Kalender (geschieht in dieser Zeiteinheit, mit oder ohne die Figur; melde mit "event" und "done", was eingetreten ist):\n${bullet(due.map((e) => `${e.id}: ${e.title} [${e.status === "open" ? "abwendbar" : "geschieht in jedem Fall"}] ${e.text}`))}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Where things stand in the fabric right now: who is along, who is here, what is under way, what holds everywhere. */
function fabricLines(world, f, place) {
  const lines = [];
  const along = companions(world);
  const company = tiesOf(world, f.id).filter((t) => t.sort === "company" && t.b === f.id);
  if (company.length) lines.push(`Gefolge: ${company.map((t) => `${t.a}${t.role ? ` (${t.role})` : ""}${along.some((c) => c.id === t.a) ? "" : " [nicht dabei]"}`).join(", ")}`);
  const own = tiesOf(world, f.id).filter((t) => t.sort !== "company" || t.b !== f.id);
  const now = nowMinutes(world);
  if (own.length) lines.push(`Verbindungen der Figur:\n${bullet(own.map((t) => `${t.id}: ${tieLine(world, t, now)}`))}`);
  const running = (world.ties || []).filter((t) => !t.ended && t.sort === "due" && t.until != null && t.a !== f.id && t.b !== f.id);
  if (running.length) lines.push(`Fristen zwischen anderen:\n${bullet(running.map((t) => `${t.id}: ${tieLine(world, t, now)}`))}`);
  const flows = world.entries.flatMap((e) => (e.flows || []).map((x) => ({ e, x, trait: world.traits.find((t) => t.id === x.trait) }))).filter((x) => x.trait);
  if (flows.length) lines.push(`Ändert sich von selbst mit der Zeit (das Programm zählt mit; melde es nicht selbst):\n${bullet(flows.map(({ e, x, trait }) => `${e.id}: ${trait.name} ${x.by > 0 ? "+" : ""}${x.by} je ${spanWords(x.every)}, steht bei ${valueOf(world, e, trait)}`))}`);
  if (place) {
    const norms = normsAt(world, place);
    if (norms.length) lines.push(`Hier gilt (am Ort und in allem, worin er liegt):\n${bullet(norms.slice(0, 10).map(({ entry, fact }) => `${entry.id === place.id ? "" : `${entry.id}: `}${fact.holds === "gilt" ? "" : `${fact.holds}: `}${fact.text}${fact.known ? "" : " [der Figur unbekannt]"}`))}`);
    const sellers = new Set([place.id, ...presentAt(world, place.id).map((x) => x.entry.id)]);
    const offers = (world.ties || []).filter((t) => !t.ended && t.sort === "offer" && sellers.has(t.a));
    if (offers.length) lines.push(`Angebote hier:\n${bullet(offers.slice(0, 16).map((t) => `${t.id}: ${t.a} bietet ${t.b} an${amountWords(t) ? `, ${amountWords(t)}` : ""}${t.text ? `: ${t.text}` : ""}${t.known ? "" : " [der Figur unbekannt]"}`))}`);
    const inside = trail(world, place);
    if (inside.length) lines.push(`Der Ort liegt in: ${inside.map((x) => x.id).join(" > ")}`);
    // The map sets a place by what it lies in and how large it is. Where nobody said so, the narrator is asked once more.
    else if (!place.size) lines.push(`Lage fehlt: Bei ${place.id} steht weder, worin der Ort liegt, noch wie gross er ist. Trage es mit deiner nächsten Antwort nach: {"op":"move","entry":"${place.id}","to":"kennung des grösseren Ortes","size":"…"}`);
    const here = presentAt(world, place.id).filter((x) => !along.some((c) => c.id === x.entry.id));
    if (here.length) lines.push(`Laut Buch an diesem Ort: ${here.map((x) => `${x.entry.id}${x.known ? "" : " [die Figur weiss es nicht]"}`).join(", ")}`);
    const ways = tiesOf(world, place.id).filter((t) => t.sort === "way");
    if (ways.length) lines.push(`Wege von hier: ${ways.map((t) => `${t.a === place.id ? t.b : t.a}${t.minutes ? ` (${spanWords(t.minutes)})` : ""}${t.text ? `: ${t.text}` : ""}`).join("; ")}`);
    for (const s of place.states || []) lines.push(`Am Ort gilt: ${s.name}. ${s.text}${s.effect ? ` Wirkung: ${s.effect}.` : ""}`);
  }
  for (const s of world.conditions || []) lines.push(`Überall gilt (${s.id}): ${s.name}. ${s.text}${s.effect ? ` Wirkung: ${s.effect}.` : ""}${s.until ? ` Bis: ${s.until}.` : ""}`);
  const works = (world.works || []).filter((w) => !w.done && !w.dropped);
  if (works.length) lines.push(`Im Gang:\n${bullet(works.map((w) => `${w.id} [${w.kind === "threat" ? "Bedrohung" : "Vorhaben"}${w.known ? "" : ", der Figur unbekannt"}]: ${workLine(world, w)}`))}`);
  return lines;
}

/** A line of the story so far, as the narrator reads it back. */
function storyLine(item) {
  if (item.t === "act") return `> ${item.text}`;
  if (item.t === "tell") return item.text;
  if (item.t === "no") return `(Abgelehnt: ${item.text})`;
  if (item.t === "table") return `[Spieltisch] ${tableWords(item)}`;
  return null;
}

/** What happened at the table, in words: for the narrator, and as a fallback for the page. */
export function tableWords(item) {
  const own = item.show === "match" || item.rolls.some((r) => r.target != null || r.skipped);
  const goal = (r) => (r.target != null ? ` gegen ${r.target} → ${r.outcome}` : r.beat != null ? ` gegen ${r.beat} → ${r.outcome}` : "");
  const rolls = item.rolls.map((r) => {
    const who = r.by === "world" ? " (Gegenseite)" : "";
    if (r.skipped) return `${r.label}${who}: entfällt`;
    if (r.drawn) return `${r.label}${who}: gezogen ${r.drawn.join(", ")}${r.total != null ? ` = ${r.reads ? `${r.reads} (zählt ${r.total})` : r.total}${goal(r)}` : ""}`;
    const adds = (r.add || []).map((a) => `${a.value >= 0 ? "+" : "−"} ${a.label} ${Math.abs(a.value)}`).join(" ");
    const dice = r.dice ? `${r.dice} [${r.faces.join(", ")}]${r.keep ? ` (${r.keep === "high" ? "höchster" : "niedrigster"} zählt)` : ""}` : "";
    return `${r.label}${who}: ${[dice, adds].filter(Boolean).join(" ")} = ${r.total}${goal(r)}`;
  });
  // A round of a match: what was chosen, what fell, what it moved, and how it ended if it did.
  if (item.show === "match") {
    const moved = (item.changes || []).map((c) => `${c.name} ${c.from} → ${c.to}`);
    const parts = [`gewählt: ${item.choice}${item.number != null ? ` (${item.number})` : ""}`, ...rolls, ...moved, ...(item.revealed || []).map((x) => `${x.label}: ${x.value}`)];
    return `${item.label}, Runde ${item.round}: ${parts.join("; ")}${item.outcome ? ` → ${item.ended ? "Ende" : "hält an"}: ${item.outcome}` : ""}`;
  }
  const picked = item.choice ? [`gewählt: ${item.choice}`] : item.number != null ? [`geboten: ${item.number}${item.revealed ? `; ${item.revealed.label}: ${item.revealed.value}` : ""}`] : [];
  // Rolls with goals of their own say how each went; otherwise the outcome of the whole follows.
  return `${item.label}: ${[...picked, ...rolls].join("; ")}${!own && item.target != null ? ` gegen ${item.target}` : ""}${!own && item.outcome ? ` → ${item.outcome}` : ""}`;
}

/** The moving part of a request: where things stand now, the scene so far, and what is asked. */
/** Everything that has changed since the world was last written out for the narrator. */
export const changesSince = (world) => world.game.log.slice(world.game.base?.logFrom || 0).map((l) => l.text);

export function stepPrompt(world, now, { refused = [] } = {}) {
  const g = world.game;
  const scene = g.story.filter((i) => i.n > g.scene.from).map(storyLine).filter(Boolean);
  const kept = scene.slice(-24);
  const changes = changesSince(world);
  return `# Stand
${figureBlock(world)}

# Seither geändert (gilt vor dem, was oben unter „Die Welt“ steht)
${bullet(changes)}

# Chronik
${bullet(g.chronicle.slice(-12).map((c) => `Szene ${c.scene} (${world.premise.time.unit} ${c.unit}): ${c.text}`))}

# Szene ${g.scene.n}
${scene.length > kept.length ? "(Der Anfang der Szene ist ausgelassen.)\n" : ""}${kept.join("\n\n") || "(beginnt gerade)"}
${refused.length ? `\n# Vom Programm abgelehnt\nDiese Folgen aus deiner letzten Antwort wurden nicht eingetragen. Melde sie richtig, wenn sie noch gelten:\n${bullet(refused)}\n` : ""}
# Jetzt
${now}`;
}

/**
 * How strongly the narrator leads, from an open world to a storyline. The player sets it with
 * the world and may change it during a game; the story as it is written stays the same.
 */
export const LEAD_PLAY = {
  offen: "offene Welt. Es gibt keine Hauptgeschichte, der du die Figur zuführst. Biete von dir aus keine Aufträge an und lenke nicht: Was im Gang ist, zeigt sich dort, wo die Figur hingeht, hinsieht und nachfragt. Deine Vorschläge nennen, was hier und jetzt möglich ist, nie den nächsten Schritt einer Handlung. Eine Szene darf ohne Anlass zu handeln enden.",
  "eher-offen": "eher offen. Lass Anlässe am Rand auftauchen (ein Gerücht, ein Aushang, jemand in Not) und dränge keinen auf. Höchstens einer deiner Vorschläge greift einen offenen Faden auf.",
  ausgewogen: "ausgewogen. Die Geschichte der Welt geht ihren Gang und kreuzt den Weg der Figur von selbst; wohin sie geht, entscheidet die Spielerin.",
  "eher-gefuehrt": "eher geführt. Halte die Hauptfrage sichtbar. Nach einem Abweg führt die Welt selbst zurück (eine Nachricht, eine Begegnung, eine Folge). Einer deiner Vorschläge ist immer der nächste sinnvolle Schritt in der Hauptgeschichte.",
  gefuehrt: "geführte Geschichte. Jede Szene endet mit einem klaren Anknüpfungspunkt an die Hauptgeschichte, und die Figur weiss stets, was als Nächstes ansteht. Dein erster Vorschlag ist dieser nächste Schritt. Abwege erzählst du kurz und führst zurück. Wie die Figur eine Aufgabe löst, bleibt ihr überlassen.",
};

/** What the player wished for the figure beforehand, as lines for the narrator or the builder. */
const wishLines = (wishes) => bullet((wishes || []).map((w) => `${w.label}: ${w.value}`));

export function openingTask(world, role) {
  const g = world.game;
  const f = figureOf(world);
  const classic = world.seed.play === "classic";
  return `Ein neues Spiel beginnt.

Einstieg: ${role ? `${role.name}. ${role.text}` : "(keiner gewählt)"}${g.brief ? `\nDie Spielerin beschreibt ihre Figur so: „${g.brief}“` : ""}
${(world.annals || []).length ? "Dies ist nicht die erste Figur in dieser Welt. Die Zeit ist weitergelaufen; die neue Figur weiss nichts von dem, was die frühere erfahren hat, und begegnet höchstens dessen Folgen.\n" : ""}${f.unnamed ? 'Die Figur hat noch keinen Namen. Gib ihr einen, der zu dieser Welt passt: {"op":"name","entry":"figur","name":"…"}' : `Die Figur heisst ${f.name}.`}${g.build?.length ? `\nDie Spielerin hat ihre Figur vorab so angelegt. Das gilt; was als eingetragen vermerkt ist, steht schon in den Werten und wird nicht noch einmal vergeben:\n${bullet(g.build)}` : ""}${g.wishes?.length ? `\nDas wünscht sich die Spielerin ausserdem für ihre Figur. Es gilt, soweit es in diese Welt passt. Was nicht passt (ein Ding, ein Können oder eine Herkunft, die es hier nicht gibt), deutest du zum Nächstliegenden um, das passt; du verwirfst es nicht stillschweigend:\n${wishLines(g.wishes)}` : ""}
${g.knowledge === "little" ? "Vorwissen fremd: Deute den Einstieg so, dass die Figur neu ist (eben angekommen, lange fort gewesen oder aus einem anderen Leben hierher geraten). Sie kennt hier nichts und niemanden beim Namen. Die erste Szene zeigt ihr einen Ort und höchstens zwei weitere Einträge, mehr nicht; alles andere lernt sie im Spiel." : g.knowledge === "some" ? "Vorwissen ortskundig: Die Figur kennt sich hier aus, aber die Leute muss sie erst kennenlernen." : "Vorwissen heimisch: Die Figur lebt hier und kennt, was jeder kennt."}

Deine Antwort:
1. Urteil "plain".
2. @text: die erste Szene, 100 bis 180 Wörter. Wo die Figur ist, was sie wahrnimmt, und ein erster Anlass zu handeln, der aus der Welt kommt. Kein Rückblick, keine Erklärung der Welt.
3. @effects richtet zuerst die Figur ein:
   - ein bis zwei Tatsachen über sie selbst: {"op":"fact","entry":"figur","text":"…"}${g.wishes?.length ? "\n   - je Wunsch der Spielerin zur Figur eine Tatsache, in einem Satz und in den Worten dieser Welt. Ein gewünschtes Ding wird eines der Dinge, die sie trägt; eine gewünschte Bindung an jemanden wird eine Tatsache und, wo es den Eintrag gibt oder du ihn jetzt anlegst, eine Verbindung." : ""}
   - Werte, die zum Einstieg passen: {"op":"value","trait":"…","to":…}. ${g.build?.length ? "Die Spielerin hat schon gewählt: Ändere Werte nur noch, wo eine ihrer Antworten es verlangt und nichts eingetragen ist." : classic ? "Verteile auf die Fertigkeiten zusammen 4 Punkte, keine über 2. Passe die Eigenschaften nur an, wenn der Einstieg es verlangt; ihre Summe bleibt gleich." : "Ändere nur, was der Einstieg begründet, und nie um mehr als 2."}
   - wenn ihr Einstieg es hergibt, ein Können aus „Können dieser Welt“: {"op":"ability","ability":"kennung"}. Die meisten Figuren beginnen ohne.
   - zwei bis vier Dinge, die sie bei sich trägt: erst {"op":"entry","name":"…","kind":"…","summary":"…"} (wenn es das Ding noch nicht gibt), dann {"op":"hold","entry":"…","holder":"figur"}
   - den Ort: {"op":"move","to":"…"}
   Danach wie immer, was die Figur in der Szene erfährt, und die Zeit: Es vergeht noch keine, aber du nennst den Zeitpunkt${(world.annals || []).length ? "" : ` und, wie weit die laufende Zeiteinheit „${world.premise.time.unit}“ schon fortgeschritten ist, wenn die Geschichte beginnt: {"op":"time","minutes":0,"now":"früher Morgen","into":{"hours":6}} für einen Tag, der um sechs Uhr früh beginnt. Beginnt die Geschichte am Anfang der Einheit, lässt du "into" weg`}.
4. @options: drei erste Schritte.`;
}

/** Asks for a few questions with which the player may shape the figure before the game. */
export function sheetPrompt(world, role, { text, knowledge, wishes = [] }) {
  const p = world.premise;
  const classic = world.seed.play === "classic";
  return `# Aufgabe: Fragen zur Spielfigur

Bevor ein Spiel beginnt, kann die Spielerin ihre Figur mitgestalten. Schreibe dafür ein bis vier Fragen, die zu dieser Welt und zu diesem Einstieg passen. Es gibt kein festes Formular: Jede Welt fragt anderes. Lässt der Einstieg viel offen, fragst du nach Herkunft, Können, einem Ding, einer Schuld, einer Bindung. Lässt er wenig offen (jemand ohne Erinnerung, jemand, der in ein fremdes Leben gerät), genügt eine Frage, oder die Fragen drehen sich um das wenige, was die Figur mitbringt. Jede Frage kann unbeantwortet bleiben.

## Die Welt
${JSON.stringify({ title: p.title, pitch: p.pitch, tone: p.tone, time: p.time })}

## Der Einstieg
${role ? `${role.name}. ${role.text}` : "(keiner gewählt)"}${text ? `\nDie Spielerin beschreibt ihre Figur so: „${text}“` : ""}${wishes.length ? `\nDas hat sie über ihre Figur schon festgelegt. Frage nicht noch einmal danach; stelle Fragen, die dazu passen und es vertiefen:\n${wishLines(wishes)}` : ""}
Vorwissen: ${KNOWLEDGE_WORDS[knowledge] || KNOWLEDGE_WORDS.little}

## Werte dieser Welt
${bullet(world.traits.map((t) => `${t.id} · ${t.name} (${t.form}${t.form === "merkmal" ? "" : `, ${t.min} bis ${t.max}, Start ${t.start ?? "keiner"}`}): ${t.text}`))}

## Arten von Fragen
- "choose": drei oder vier Möglichkeiten zur Auswahl. Jede ist ein Stück Lebensgeschichte, kein Zahlenpaket: was die Figur war, kann oder verloren hat. Jede gibt etwas und kostet etwas; keine ist die beste. "note" sagt in einem Halbsatz, was sie bedeutet. "effects" verändert Werte um höchstens 2, und nur Werte mit einem Startwert.
- "points": die Spielerin verteilt Punkte auf Werte, die du nennst. ${classic ? "In dieser Welt mit vertrauter Regelbasis ist das die Frage nach den Fertigkeiten: 4 Punkte, höchstens 2 je Fertigkeit." : "Nimm das nur, wenn es zu dieser Welt passt, und höchstens einmal."}
- "text": eine freie Antwort in einem Satz (ein Name, eine Erinnerung, ein Grund, hier zu sein).

## Regeln
- Die Fragen verraten nichts, was die Figur nach ihrem Vorwissen nicht wissen kann, und nennen keine Namen aus der Welt, die sie nicht kennt.
- Du-Form, Schweizer Rechtschreibung (ss, nie ß), in den Worten der Welt.
- Frage nicht nach dem Namen; den gibt die Spielerin an anderer Stelle an.

## Ausgabe
Ein einziges JSON-Objekt:
{"intro":"ein Satz, der zu den Fragen überleitet","questions":[{"id":"kurz","kind":"choose","prompt":"die Frage","options":[{"id":"kurz","label":"die Möglichkeit","note":"was sie bedeutet","effects":[{"trait":"id","by":1},{"trait":"id","by":-1}]}]},{"id":"kurz","kind":"points","prompt":"die Frage","budget":4,"max":2,"traits":["id","id"]},{"id":"kurz","kind":"text","prompt":"die Frage","hint":"ein Beispiel für eine Antwort"}]}`;
}

/**
 * The task of writing ahead. It travels in the same frame as a step, so that the world text
 * the narrator's service already holds is reused.
 */
export function aheadTask(world) {
  const g = world.game;
  const stubs = world.entries.filter((e) => e.unwritten).map((e) => `${e.id} („${e.name}“)`);
  const kinds = world.premise.kinds.map((k) => `${k.id} (${k.name})`).join(", ");
  return `# Aufgabe: vorausschreiben

Dies ist kein Zug. Die Spielerin sieht nichts von dem, was du jetzt schreibst, und es wird nichts erzählt. Antworte nicht im Format eines Zuges.

Schreibe fest, was hinter dem liegt, was die Spielfigur bisher kennt, damit es schon gilt, wenn sie dort ankommt, und nicht erst erfunden wird, wenn sie danach fragt: zwei bis vier neue Einträge und höchstens ein Kalenderereignis.

Was du wählst:
- zuerst, was erwähnt, aber noch ungeschrieben ist${stubs.length ? `: ${stubs.slice(0, 12).join(", ")}` : " (zurzeit nichts)"}
- dann, was an den jetzigen Ort grenzt oder wohin die letzten Züge zeigen: Wege und Nachbarorte, wer dort das Sagen hat, was dort zu holen und was dort zu fürchten ist
- nichts, was es schon gibt, und nichts, was die Spielfigur in diesem Augenblick vor Augen hat

Was gilt:
- Alles passt zu dem, was geschrieben steht, auch zur Geschichte hinter der Welt und zu den Fäden. Schreibe, was diese Geschichte weiterträgt oder ihre Welt glaubhaft macht, nicht, was bloss eine Lücke füllt. Mindestens ein Eintrag trägt eine Tatsache, die als Spur auf ein Geheimnis oder einen Faden deutet, ohne es auszusprechen.
- Schreibe für die Welt, nicht für die Spielfigur: Nichts wartet auf sie, nichts ist auf sie zugeschnitten, und nicht alles ist ihr wohlgesinnt oder nützlich.
- Jeder Eintrag hat zwei bis fünf Tatsachen. "status": "fixed" steht fest; "open" kann sich im Spiel noch entscheiden.
- "known": true heisst, dass hier jeder davon weiss; false, dass man es erst herausfinden muss. Die Spielfigur erfährt beides erst, wenn sie darauf stösst.
- "kind" ist eine der Arten dieser Welt: ${kinds}.
- Namen folgen der Namensgebung dieser Welt. Verweise auf andere Einträge als [[id|Worte]].
- Ein Kalenderereignis liegt nach ${world.premise.time.unit} ${g.clock.unit}; "status": "scheduled" geschieht so oder so, "open" kann die Spielfigur noch wenden.

Ausgabe: nur JSON, ein Stück pro Zeile, nichts davor und nichts danach.
{"type":"entry","name":"…","kind":"…","summary":"ein Satz","known":false,"facts":[{"text":"…","status":"fixed","known":false}]}
{"type":"event","when":${g.clock.unit + 1},"title":"…","text":"was geschieht, ob die Spielfigur dabei ist oder nicht","status":"scheduled","known":false}`;
}

export const actTask = (text) => `Die Spielerin schreibt:\n„${text}“`;

export function calendarTask(world) {
  const { unit } = world.premise.time;
  const due = dueEvents(world).length;
  return `Die Zeit ist fortgeschritten: ${unit} ${world.game.clock.unit} beginnt. Niemand hat gehandelt; dies ist ein Zwischenstück.
Erzähle in 40 bis 120 Wörtern, wie die Zeit bis hierher vergangen ist und wie die neue Zeiteinheit dort anbricht, wo die Figur ist.
- Regeln, die zu einem festen Zeitpunkt oder in jeder Zeiteinheit gelten (Zuteilungen, Abgaben, Verfall, Erholung), wendest du jetzt an und meldest ihre Folgen. Braucht eine davon eine Entscheidung der Figur, stellst du sie an den Spieltisch.
- Zustände, deren Dauer abgelaufen ist, enden: {"op":"state-end",…}.
- ${due ? `Im Kalender ist etwas fällig (siehe „Fällig im Kalender“). Erzähle, was die Figur davon mitbekommt. Was sie nicht mitbekommen kann, erzählst du nicht; es geschieht trotzdem. Melde für jedes fällige Ereignis, das schon eingetreten ist: {"op":"event","id":"…","done":true,"text":"was geschah","known":true oder false}.` : "Im Kalender ist für diese Zeiteinheit nichts vorgeschrieben. Die Welt steht trotzdem nicht still: Zeige an einer Kleinigkeit, dass andere inzwischen ihren Dingen nachgegangen sind."}
Urteil "plain" (oder "rule", wenn du eine Regel anwendest); dieser Schritt selbst kostet keine weitere Zeit, nenne mit "now" nur den Zeitpunkt; danach @options.`;
}

export function resultTask(item, extra = "") {
  return `Ergebnis am Spieltisch:\n${tableWords(item)}\n${extra}Erzähle, was nach der Regel daraus folgt, und melde die Folgen. Ist das Verfahren noch nicht zu Ende, stelle die nächste Frage an den Spieltisch.`;
}

/** Sent with the same step once more, after an ending that nothing had announced. */
export const unseenEndTask = (kind) => `Das Programm hat deine letzte Antwort zurückgehalten; die Spielerin hat sie nicht gelesen. Sie liess die Figur ${kind === "loss" ? "alles verlieren" : "sterben"}, ohne dass du auf einem früheren Zug ein Vorzeichen gemeldet hattest oder die Figur ein angesagtes Wagnis ("final") angenommen hatte. Schreibe die Antwort neu. In aller Regel trifft das Unvorhergesehene die Figur zuerst als Schaden, Verlust oder Notlage, in der sie noch handeln kann: Erzähle das, melde die Folgen und melde mit "sign", woran die Gefahr jetzt zu erkennen ist. Nur wenn diese Welt hier wirklich keinen anderen Ausgang hergibt, bleibst du beim Ende; es gilt dann.`;

/** Sent when a question of the narrator could not be put at the table: it is asked for once more, and nothing else. */
export const askAgainTask = (raw, problems) => `Deine Frage an den Spieltisch war so nicht spielbar und wurde nicht gestellt:
${JSON.stringify(raw).slice(0, 1500)}
${problems.length ? `Was daran nicht geht:\n${problems.slice(0, 8).map((p) => `- ${p}`).join("\n")}` : "Sie war unvollständig."}
Deine Erzählung und deine Folgen stehen schon; die Spielerin wartet auf die Frage. Antworte nur mit @ruling und @ask: dieselbe Frage, berichtigt. Lässt sie sich als Partie nicht fassen, stelle sie als "roll" oder "choose" für die erste Runde. Kein @text, kein @effects.`;

/** Added to an action that was taken while a question was open at the table. */
export function elseTask(ask) {
  const what = ask.kind === "match" ? `${matchWords(ask)}` : `«${ask.label}»`;
  return `Am Spieltisch war eine Frage offen: ${what}. Die Spielerin hat sie nicht beantwortet, sondern tut das oben. Urteile darüber wie über jede Handlung. Lehnst du ab, bleibt die Frage offen. Weicht die Handlung der Frage nicht aus (ein Blick, eine Rückfrage, ein Wort), erzähle kurz und stelle dieselbe Frage wieder: @ask {"again":true}. Sonst ist die Frage vom Tisch, und was die Figur damit liegen lässt, hat seine Folgen.`;
}

export const backTask = (ask) => `Die Spielerin tritt zurück: Die Figur lässt es bleiben („${ask.label}“). Es wird nicht gewürfelt. Erzähle in zwei, drei Sätzen, wie sie davon ablässt und was das in der Lage bedeutet. Das kostet höchstens Zeit.`;

/** Asks the world builder for one new procedure while the game is running. */
export function inventPrompt(world, need, action) {
  const p = world.premise;
  const g = world.game;
  const place = g.place ? world.entries.find((e) => e.id === g.place) : null;
  return `# Aufgabe: ein neues Verfahren mitten im Spiel

Im Spiel ist etwas aufgekommen, wofür diese Welt noch kein Verfahren hat. Schreibe genau eines, das ab jetzt gilt, für die Spielfigur wie für alle anderen. Es ist eine Tatsache dieser Welt und passt zu ihr, bleibt aber so einfach, wie die Sache es erlaubt.

## Was gebraucht wird
${need}

## Die Lage
${figureOf(world).name} ist hier: ${place ? place.name : "?"}. Die Spielerin schrieb zuletzt: „${action}“

## Die Welt
${JSON.stringify({ title: p.title, pitch: p.pitch, tone: p.tone, time: p.time, pressure: p.pressure })}
Die Uhr führt das Programm, in gewöhnlichen Zeitspannen. Wo das Verfahren Zeit kostet, nenne die Dauer in Minuten, Stunden oder Tagen; führe keinen eigenen Zeitzähler ein.

## Werte, die es schon gibt
${bullet(world.traits.map((t) => `${t.id} · ${t.name} (${t.form}${t.form === "merkmal" ? "" : `, ${t.min} bis ${t.max}`}): ${t.text}`))}

## Regeln, die es schon gibt (nur Namen)
${world.rules.map((r) => r.name).join(", ")}

## Formen für Werte
${VALUE_FORMS}

## Was am Spieltisch möglich ist
${TABLE_HELP}

## Namen und Texte der Spielweise
${PLAIN_PLAY}

## Regeln für das Verfahren
- Es nennt, wann es gilt, den genauen Ablauf mit Zahlen und jeden möglichen Ausgang mit seinen Folgen für Werte, Zeit oder Lage. Zwei Erzähler müssen es gleich ausführen können.
- Es nutzt vorhandene Werte, wo sie passen, und bringt nur neue mit, wenn es sie braucht (höchstens fünf). Neue Werte dürfen zu Wesen oder Dingen gehören statt zur Spielfigur.
- Jeder Ausgang verändert etwas. Wo die Spielfigur vor einem Wagnis zurücktreten kann, steht das im Ablauf.
- "look": wie es am Spieltisch aussieht, eines von: ${LOOKS.join(", ")}.
- "match": Läuft das Verfahren über mehrere gleichartige Runden, steht hier die Partie dafür, in der Form unten, ohne "kind", "rule", "label", "stakes" und "price"; was von Fall zu Fall wechselt, mit einem üblichen Wert in "set". Sonst null.

## Form einer Partie (für "match")
${MATCH_HELP}

## Ausgabe
Ein einziges JSON-Objekt:
{"traits":[{"id":"kurz","name":"Name","form":"stufe","min":0,"max":5,"start":null,"who":"wer diesen Wert hat","text":"was er misst"}],"rule":{"id":"kurz","name":"Name","when":"wann es gilt","uses":["ids der Werte"],"how":"vier bis acht Sätze: der genaue Ablauf","outcomes":["jeder Ausgang als ein Satz"],"look":"stichwort","match":null}}`;
}

// ---- Reading an answer -------------------------------------------------------------------

const MARKS = ["ruling", "text", "effects", "ask", "options"];
const MARK = new RegExp(`^\\s*@(${MARKS.join("|")})\\b[: ]*(.*)$`, "i");

function looseJson(text) {
  const s = String(text || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  if (!s) return null;
  try { return JSON.parse(s); } catch { /* try the outermost brackets */ }
  const a = s.search(/[[{]/);
  const b = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]"));
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

/**
 * Reads an answer as it arrives. `onText` gets the narration piece by piece. `end()`
 * returns `{ ruling, text, effects, ask, options, broken }`.
 */
export function createStepReader(onText = () => {}) {
  let line = "";
  let section = null; // before the first mark, everything counts as narration
  const parts = { ruling: "", text: "", effects: [], ask: "", options: "" };
  let sawMark = false;
  let sent = 0; // how much of the current line has been passed on already

  const inText = () => section === "text" || (section === null && !sawMark);

  function closeLine(full) {
    const m = MARK.exec(full);
    if (m) {
      sawMark = true;
      section = m[1].toLowerCase();
      const rest = m[2].trim();
      if (section === "text") { if (rest) { parts.text += rest + "\n"; onText(rest + "\n"); } }
      else if (section === "effects") { if (rest) parts.effects.push(rest); }
      else parts[section] += rest;
      return;
    }
    if (inText()) {
      parts.text += full + "\n";
      onText(full.slice(sent) + "\n");
    } else if (section === "effects") {
      if (full.trim()) parts.effects.push(full.trim());
    } else if (section) parts[section] += full;
  }

  return {
    /** The ruling as far as it is written; complete once the narration has begun. */
    ruling: () => looseJson(parts.ruling) || {},
    feed(piece) {
      for (const ch of piece) {
        if (ch === "\n") { closeLine(line); line = ""; sent = 0; continue; }
        line += ch;
        // Narration goes out as it comes, except for a line that may still turn out to be a mark.
        if (inText() && !/^\s*@/.test(line) && line.trim()) { onText(line.slice(sent)); sent = line.length; }
      }
    },
    end() {
      if (line) closeLine(line);
      const broken = [];
      const ruling = looseJson(parts.ruling) || {};
      const kinds = ["plain", "rule", "no", "not-yours", "invent"];
      if (!kinds.includes(ruling.kind)) ruling.kind = "plain";
      const effects = [];
      for (const raw of parts.effects) {
        if (/^```/.test(raw)) continue;
        const op = looseJson(raw);
        if (Array.isArray(op)) effects.push(...op.filter((o) => o && typeof o === "object"));
        else if (op && typeof op === "object") effects.push(op);
        else broken.push(raw.slice(0, 160));
      }
      const ask = parts.ask.trim() ? looseJson(parts.ask) : null;
      if (parts.ask.trim() && !ask) broken.push(parts.ask.slice(0, 160));
      const options = looseJson(parts.options);
      return {
        ruling,
        text: parts.text.trim(),
        effects,
        ask: ask && typeof ask === "object" && !Array.isArray(ask) ? ask : null,
        options: Array.isArray(options) ? options.filter((o) => typeof o === "string" && o.trim()).map((o) => o.trim().slice(0, 80)).slice(0, 3) : [],
        broken,
      };
    },
  };
}

export { shownName, valueOf };
