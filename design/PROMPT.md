# Prompt für den Main-Chat

Den Ordner `design/` ins Projekt legen (eine ältere Fassung ganz ersetzen), dann alles unter der Linie einfügen.

---

Im Ordner `design/` liegt die Oberfläche für Kodex. Lies zuerst `design/STIL.md` ganz und schau dir die Bilder in `design/bilder/` an. Der bedienbare Prototyp ist `design/prototyp/index.html`.

Der Ordner gehört der Design-Session: lesen und daraus kopieren, aber nichts darin ändern. Kommt eine neue Fassung, ersetzt sie den Ordner.

Bitte in dieser Reihenfolge:

1. **Abgleich.** Vergleiche `STIL.md` mit dem, was es im Projekt schon gibt, vor allem Datenmodell, Verweise im Text und Karte. Liste mir Widersprüche auf und warte auf meine Antwort, bevor du etwas umbaust.
2. **Merkzeile.** Ergänze in `CLAUDE.md`: „Aussehen und Bedienung: siehe design/STIL.md. Farben und Schriften nur über die Theme-Variablen.“
3. **Fenster.** Übernimm `kodex-fenster.js` samt Test. Der Inhalt füllt den ganzen Bildschirm, Fenster überlappen nie, die Anordnung wird gespeichert.
4. **Themes.** Übernimm `themen.css` und `themen.js` samt Test und baue die Auswahl unter „Ansicht“ ein. Beginne mit Folio als Standard.
5. **Verweise und Einträge.** `[[kennung|sichtbarer Text]]` mit Vorschau in der Vorschau, Klick öffnet den Eintrag als Fenster. Einträge wachsen vom Randvermerk über den Abschnitt zum Kapitel. Pflicht sind nur Name und Typ.
6. **Karte.** Binde `kodex-karte.js` ein. Speichere je Welt Seed, Weltart und Orte mit Koordinaten. Das Sprachmodell liefert nur Name, Typ und Status.
7. **Fenster, die das Spiel öffnet.** Neuer Ort: Karte. Neuer Gegenstand: Gepäck. Höchstens ein Fenster je Nachricht, ausgelöst vom Spielcode anhand der Daten. Einstellung „Automatisch öffnen“ oder „Nur vorschlagen“.

Zeig mir nach jedem Schritt kurz das Ergebnis und lass die Tests laufen. Text vom Sprachmodell und aus dem Eingabefeld nie als HTML einsetzen. Die offenen Punkte am Ende von `STIL.md` und den Theme-Backlog bitte nicht von dir aus umsetzen.
