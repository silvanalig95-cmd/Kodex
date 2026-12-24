# Kodex: Oberfläche und Stil

Stand: 24. Dezember 2026, Runde 5. Ersetzt alle früheren Fassungen dieses Ordners.

Zum Anfassen: `prototyp/index.html` im Browser öffnen. Der Prototyp ist Vorlage **und** Baukasten: Die unten genannten Dateien sind dafür gedacht, ins Spiel übernommen zu werden.

## Entschieden

- Das Spiel heisst **Kodex** (mit K). Alle Spieltexte sind deutsch, Schweizer Rechtschreibung mit ss.
- **Der Inhalt füllt immer den ganzen Bildschirm.** Kein gezeichnetes Buch als Rahmen. Das Buch ist Leitidee für Ton, Schrift und Aufbau der Einträge, nicht für die Fläche.
- **Die Karte ist nicht dauernd sichtbar.** Die Spielerin oder das Spiel öffnet sie, wenn sie gebraucht wird.
- **Dasselbe gilt für jedes Fenster:** Personen, Orte, Kodex, Gepäck, Aufgaben, Chronik, einzelne Einträge.
- **Fenster überlappen nie.** Mehrere sind gleichzeitig offen, teilen sich den Platz, lassen sich verschieben und in der Grösse ändern.
- **Themes sind wechselbar** (Farben, Schriften, Hintergründe), auch mitten im Spiel. Der Aufbau bleibt dabei gleich.
- Namen im Text sind **farbig und anklickbar**. Einträge sind aufgelistet wie Gegenstände in einem Spiel: Werte, Wirkung, Fakten.
- Die erzeugte **Landkarte** ist eine feste Funktion. Ihr Aussehen folgt dem Theme, die Logik bleibt.
- **Keine starren Sammelkarten.** Einträge können beliebig wachsen, Kategorien und Sortierung helfen beim Finden.
- **Ernste Schriften**, keine Pixelschrift.

## Fenster

Logik in `kodex-fenster.js`: reine Funktionen ohne HTML, eine Anordnung ist ein einfaches Objekt und lässt sich so speichern.

| Regel | Verhalten |
|---|---|
| Aufteilung | Spalten, darin Fenster übereinander. Aus der Aufteilung werden Rechtecke berechnet, darum kann nichts überlappen. |
| Wie viele Spalten | Hängt von der Breite ab: unter 760 px eine, sonst zwei bis fünf |
| Neues Fenster | Bekommt eine neue Spalte, sonst Platz in einer vorhandenen |
| Kein Platz mehr | Das älteste nicht angeheftete Fenster weicht. Eine Meldung bietet „Rückgängig“ an. |
| Neuer Eintrag | Ersetzt den vorigen Eintrag, ausser jener ist angeheftet. Mit Ctrl oder Cmd geklickt kommt er daneben. |
| Verschieben | Am Kopf ziehen: Rand links oder rechts gibt eine neue Spalte, oben oder unten stapelt, Mitte tauscht. Während des Ziehens zeigt eine Fläche das genaue Ergebnis. |
| Grösse | Trennlinien ziehen, oder ansteuern und Pfeiltasten |
| Tastatur | Buchstaben öffnen Menüs (K Karte, P Personen, O Orte, X Kodex, G Gepäck, A Aufgaben, C Chronik, T Ansicht), Alt und Pfeile tauschen, Esc beendet die Vollansicht |
| Geschichte | Lässt sich verschieben, aber nie schliessen |
| Handy | Ein Fenster füllt den Bildschirm, das Menü liegt unten |

**Fertige Anordnungen** unter „Ansicht“: Nur lesen, Reisen, Nachforschen, Überblick.

### Wenn das Spiel ein Fenster öffnet

1. Die Erzählung nennt etwas Neues. Darunter steht ein Hinweis, etwa „Neuer Ort auf der Karte: Haus im Schilf“ mit „Karte zeigen“.
2. Bei „Automatisch öffnen“ geht das Fenster dazu auf, mit dem Vermerk „vom Spiel geöffnet“. Die Karte rückt den Ort ins Bild und hebt ihn hervor.
3. Bei der nächsten Handlung schliesst es sich wieder, ausser es wurde angeheftet.
4. Bei „Nur vorschlagen“ und auf dem Handy bleibt es beim Hinweis.

**Empfehlung:** Den Auslöser leitet der Spielcode aus den Daten ab, nicht das Sprachmodell. Neuer oder erwähnter Ort: Karte. Neuer Gegenstand: Gepäck. Höchstens ein Fenster je Nachricht. So bleibt das Verhalten vorhersehbar.

## Themes

Zwölf sind fertig. `themen.css` enthält je Theme eine Klasse (`.thema-folio` usw.) mit Variablen, `themen.js` die Liste für die Auswahl. Schriften werden erst beim Wählen geladen (Google Fonts, ohne Netz greifen Ersatzschriften).

| Gruppe | Themes |
|---|---|
| Neutral | Folio |
| Fantasy | Kerzenlicht (Dunkle Fantasy), Frostmark (Nordische Saga), Hexenmoor (Düsteres Märchen) |
| Science-Fiction | Bordbuch (Raumfahrt, hell), Tiefraum (Raumfahrt, dunkel), Sporen (Fremde Welt), Neonregen (Cyberpunk) |
| Endzeit und Grenzland | Ödland (Postapokalypse), Grenzland (Seltsamer Westen) |
| Vergangenheit und Horror | Messingwerk (Steampunk), Abgrund (Horror unter Wasser) |

Neues Theme: in `themen.css` einen Block kopieren und Werte ändern, in `themen.js` eintragen, dann `node test-themen.js`. Der Test prüft Vollständigkeit und Kontrast.

**Regel für den Code:** Farben und Schriften nur über die Variablen ansprechen, nie direkt. Ein Theme darf nie den Aufbau ändern.

### Backlog für weitere Themes

Ideen, nichts davon ist entschieden oder gestaltet:

- Verbotene Bibliothek (okkult, 1920er)
- Japanische Geisterwelt
- Wüstenreich und Sternkunde
- Eiszeit und Höhlenmalerei
- Biopunk, gezüchtete Städte
- Kalter Krieg, Akten und Funk
- Traumwelt
- Völlig fremde Zivilisation, bei der sich die Beschriftung erst mit dem Wissen erschliesst

## Einträge

Ein Eintrag hat keine feste Grösse und keine Pflichtfelder ausser Name und Typ. Das Spiel stuft ihn nach Umfang ein:

| Stufe | Wann (im Prototyp) | In der Liste |
|---|---|---|
| Randvermerk | ein bis zwei bekannte Dinge | nur Name und Stand |
| Abschnitt | ab drei | dazu Kurztext |
| Kapitel | sobald es Unterkapitel gibt | grösser, mit Liste der Unterkapitel |

- **Sechs Typen:** Person, Ort, Fraktion, Gegenstand, Wesen, Ereignis. Jeder hat eine Farbe und ein Symbol, damit er auch ohne Farbsehen erkennbar ist.
- **Jeder Fakt hat eine Quelle:** gesehen, gehört (von wem), vermutet. Figuren dürfen lügen, Widersprüche stehen nebeneinander.
- **Unwissen ist sichtbar:** „4 von 9 bekannt“ und die offene Frage. Offene Fragen erscheinen gesammelt unter Aufgaben.
- **Vorschau in der Vorschau:** Darüberfahren zeigt den Kurztext, Verweise darin öffnen die nächste Vorschau. Klick öffnet den Eintrag als Fenster.

```json
{
  "id": "nebelglocke", "typ": "gegenstand", "name": "Nebelglocke",
  "kurz": "Bronzeglocke am Ende des [[steg|Stegs]].",
  "gesamt": 7,
  "fakten": [{ "text": "Der Klöppel wurde gestohlen", "quelle": "gehoert", "von": "lotsengilde", "tag": 12 }],
  "offen": ["Wer hat den Klöppel?"],
  "kapitel": [{ "titel": "Das Schweigen", "fakten": [0] }]
}
```

Gibt es im Projekt schon ein Datenmodell, gilt jenes. Der Prototyp nutzt kürzere Feldnamen, erklärt am Anfang von `welten-beispiel.js`.

## Verweise im Text

Reine Namenssuche scheitert an der Beugung („Die Lange Ebbe“, „seit der Langen Ebbe“). Deshalb markiert das Sprachmodell selbst:

```
So hoch stand das Wasser seit der [[lange-ebbe|Langen Ebbe]] nicht mehr.
Er wohnt im [[ort:schilfhaus|Haus im Schilf]].
```

Die zweite Form zeigt einen Ort auf der Karte, zu dem es noch keinen Eintrag gibt. Unbekannte Kennungen erscheinen als normaler Text, nie als Fehler. **Text vom Modell und von Spielenden immer maskieren, nie als HTML einsetzen** (im Prototyp: `esc` und `reich`).

## Karte

`kodex-karte.js`, Gebrauch steht oben in der Datei. Gespeichert werden nur Seed, Weltart und Orte mit Koordinaten, alles andere wird jedes Mal gleich neu berechnet.

- Das Sprachmodell liefert nur Name, Typ und Status eines Orts. **Koordinaten bestimmt immer der Generator.**
- **Nach dem ersten Mal `x` und `y` speichern**, dann verschieben spätere Orte die früheren nie.
- Gezeichnet ist nur die Umgebung besuchter Orte und Wege. Gerüchte stehen gestrichelt im Leeren.
- Zwei Ansichten: Relief und Linien. Die Karte folgt der Fenstergrösse, bis jemand selbst schiebt oder zoomt.

## Regeln für die Gestaltung

1. Lesespalte höchstens 70 Zeichen breit, Zeilenhöhe um 1.6.
2. Kräftige Farbe im Fliesstext heisst anklickbar, sonst nichts.
3. Handlung, Erzählung, Probe und Hinweis sehen verschieden aus.
4. Vorschläge als Knöpfe, darunter immer das freie Eingabefeld.
5. Fenster passen ihren Inhalt der eigenen Breite an (Container Queries), nicht der des Bildschirms.
6. Kontrast mindestens 4.5:1, sichtbarer Tastaturfokus, Bewegung aus bei `prefers-reduced-motion`.

## Noch offen

- **Pixelkunst als Bild** für Personen und Szenen gefällt, ist aber nicht entschieden und nicht eingebaut (`archiv/E-pixelkolonie.png`, Generator in `archiv/kodex-bilder.js`).
- **Startbildschirm:** Das geschlossene Buch aus Runde 3 (`archiv/R3-einband.png`) ist noch nicht an die Themes angepasst. Ob es als Startbild bleibt, ist offen.
- **Wer wählt das Theme?** Im Prototyp die Spielerin. Möglich wäre auch, dass jede Welt eines vorschlägt.

## Dateien

| Datei in `prototyp/` | Zweck |
|---|---|
| `kodex-fenster.js` | Fensterlogik, übernehmen |
| `kodex-karte.js` | Kartengenerator, übernehmen |
| `themen.css`, `themen.js` | Themes, übernehmen |
| `kodex.css` | Aufbau und Abstände, als Grundlage |
| `kodex-app.js` | Verdrahtung des Prototyps. Verhalten übernehmen, Code an das Projekt anpassen |
| `welten-beispiel.js` | Drei Beispielwelten, nur für den Prototyp |
| `test-fenster.js`, `test-themen.js` | Mit `node` ausführen |

`bilder/` zeigt den Prototyp, `archiv/` frühere Entwürfe zum Nachschlagen. Das Archiv gilt nicht mehr als Vorgabe.

## Vorbilder

Prinzipien übernehmen, keine Grafiken kopieren.

- Tyranny, Verweise in Gesprächen: https://gamedeveloper.com/design/-i-tyranny-s-i-unique-solution-for-streamlining-storytelling-lore-links
- Crusader Kings 3, verschachtelte Hinweise: https://admin-forum.paradoxplaza.com/forum/developer-diary/ck3-dev-diary-16-tutorials-and-tooltips-and-encyclopedias-oh-my.1345581
- Sunless Skies, Umbau der Leseansicht: https://gamedeveloper.com/design/reading-by-gaslight-a-look-inside-sunless-skies-ui-redesign
- Disco Elysium, Textspalte: https://80.lv/articles/disco-elysium-working-on-ui-design
- LegendKeeper, Weltenwiki mit Vorschau: https://www.legendkeeper.com
- LoreKeeper, KI-Spielleiter mit Kodex: https://lore-keeper.com/blog/ai-dm-living-wiki
- Game UI Database, Bildschirmfotos zum Filtern: https://www.gameuidatabase.com
