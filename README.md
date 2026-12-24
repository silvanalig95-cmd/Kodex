# Kodex

Kodex (Arbeitstitel) wird ein Erzählspiel für eine Person. Eine KI schreibt die Welt, ihre Figuren
und ihre Geheimnisse, bevor gespielt wird, und das Programm führt Buch über alles, was es darin gibt:
jeder Name ein Link, jeder Eintrag ein wachsendes Stück Wissen. Was geschrieben ist, gilt.

Stand: Welten lassen sich schreiben und als Kodex lesen. Gespielt wird noch nicht.

## Starten

Du brauchst:

- [Node.js](https://nodejs.org) ab Version 18
- [Claude Code](https://code.claude.com/docs/en/setup), einmal im Terminal mit `claude` gestartet und
  mit deinem Claude-Konto angemeldet

Unter Windows genügt ein Doppelklick auf `Kodex starten.cmd`: Die Datei startet den Server und öffnet
die Seite im Browser. Sonst im Ordner dieses Repositorys:

```bash
npm start
```

Öffne danach <http://localhost:5633>.

Starte den Server selbst, aus deinem eigenen Terminal oder per Doppelklick. Programme, die aus einer
Sitzung der Claude-App heraus gestartet werden, dürfen deren Anmeldung nicht mitbenutzen; Claude Code
meldet dann „Not logged in".

## Eine Welt schreiben lassen

Unter „Neue Welt" gibst du, wenn du magst, eine Richtung vor. Dazu zieht das Programm drei Zutaten
aus acht Stapeln (Schauplatz, Gewerbe, Ding, Regel der Welt, Spannung, Maßstab, Stimmung, Gattung),
und der Weltenbauer erfährt, welche Welten es schon gibt, damit die neue anders wird. Geschrieben
wird in fünf Schritten:

1. **Prämisse:** Was für eine Welt das ist, wie groß, in welcher Zeit, was Abwarten kostet. Hier
   legt die Welt auch ihr eigenes Vokabular fest: welche Arten von Einträgen ihr Kodex führt und
   welche Werte eine Spielfigur hat.
2. **Wahrheit:** Was wirklich vor sich geht. Geheimnisse mit ihren Spuren und offene Fäden mit
   möglichen Ausgängen. Bleibt versiegelt.
3. **Schauplätze und Dinge**, 4. **Leute und Bünde:** die Einträge, jeder mit Tatsachen, die
   entweder bekannt oder versiegelt sind und entweder feststehen oder sich im Spiel ändern können.
5. **Kalender und Einstiege:** was in der ersten Zeit geschieht, ob du dabei bist oder nicht, und
   drei Vorschläge, wer du sein könntest.

Du kannst dabei zusehen. Versiegeltes wird nur gezählt, nicht gezeigt. Das Schreiben dauerte in
drei Proben zwischen gut fünf und knapp sechs Minuten. Anhalten und später weiterschreiben geht; fertige Schritte bleiben.

Im Kodex siehst du, was zu Beginn bekannt ist. „Hinter den Vorhang schauen" zeigt alles, auch die
Wahrheit. Das ist zum Prüfen gedacht, nicht zum Spielen.

## Spielstände

Jede Welt ist eine Datei: `saves/<Kennung>/world.json`, im Ordner dieses Repositorys. Der Ordner
`saves` wird nicht zu GitHub hochgeladen und bleibt bei einer Aktualisierung des Programms
unberührt. Weggelegte Welten liegen in `saves/.papierkorb`.

Mit der Umgebungsvariable `KODEX_SAVES` legst du einen anderen Ordner fest, zum Beispiel einen, den
ein Synchronisierungsdienst auf mehrere Geräte verteilt.

## Wie es mit Claude spricht

`server/claude.mjs` ruft für jede Anfrage Claude Code im Hintergrund auf (`claude -p`), ohne
Werkzeuge und mit eigenem Auftrag. Abgerechnet wird über dein Claude-Abo. Ein gesetzter
`ANTHROPIC_API_KEY` wird bewusst nicht weitergegeben, damit nichts versehentlich über ein API-Konto
läuft. Der Server antwortet nur Seiten, die auf diesem Computer geöffnet sind.

Prämisse und Wahrheit schreibt Opus, den Rest Sonnet. Unter „Verbindung" findest du einen Test, der
zeigt, ob Anfragen über dein Abo laufen und wie stark dein Nutzungslimit ausgelastet ist.

Das ist für den eigenen, persönlichen Gebrauch gedacht. Anthropic erlaubt nicht, ein Abo-Login in
ein Produkt für andere einzubauen.

## Einstellungen

Über Umgebungsvariablen:

| Variable | Bedeutung |
|---|---|
| `PORT` | Port des Servers (Standard 5633) |
| `KODEX_SAVES` | Ordner für Spielstände (Standard `saves` im Repository) |
| `KODEX_WORLD_MODEL` | ein Modell für alle Schritte einer Welt: `sonnet`, `opus` oder `haiku` |
| `KODEX_MODEL`, `KODEX_EFFORT` | Vorgaben des Verbindungstests |
| `KODEX_CLAUDE` | Pfad zum Programm `claude`, falls es nicht von selbst gefunden wird |

## Prüfen

```bash
npm test
```

schreibt eine kleine Welt mit einem nachgestellten Erzähler und prüft, was der Server daraus macht.
Dabei verlässt keine Anfrage den Computer.

```bash
npm run selftest
```

startet den Server und schickt eine kurze echte Anfrage an Claude.

## Aufbau

| Ort | Inhalt |
|---|---|
| `server/kodex-server.mjs` | Start des Servers |
| `server/app.mjs` | was der Server beantwortet |
| `server/worldgen.mjs`, `server/prompts.mjs` | die fünf Schritte und ihre Aufträge |
| `server/world.mjs` | was eine Welt ist; was bekannt und was versiegelt ist |
| `server/ingredients.mjs` | die Zutatenstapel |
| `server/store.mjs` | Spielstände |
| `web/` | die Seiten: Regal, neue Welt, Entstehung, Kodex |

## Fremdes Material

- Symbole: eine Auswahl aus [Game-icons.net](https://game-icons.net) von Lorc, Delapouite und
  weiteren, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), in `web/js/icons.js`.
- Schriften: Alegreya und Alegreya Sans von Juan Pablo del Peral (Huerta Tipográfica),
  [SIL Open Font License 1.1](web/fonts/OFL.txt), in `web/fonts/`.
