# Kodex

Kodex (Arbeitstitel) soll ein Erzählspiel werden, in dem eine KI die Welt, ihre Figuren und ihre
Geschichten schreibt, während das Programm alles festhält, was du erfährst: jeder Name ein Link, jeder
Eintrag ein wachsendes Stück Wissen. Das Konzept ist noch in Arbeit; im Moment enthält dieses
Repository nur einen Verbindungstest.

## Verbindungstest

Der Test klärt eine Frage: Kann eine Seite auf deinem eigenen Computer Claude über dein Claude-Abo
ansprechen, ohne API-Guthaben?

Du brauchst:

- [Node.js](https://nodejs.org) ab Version 18
- [Claude Code](https://code.claude.com/docs/en/setup), einmal im Terminal mit `claude` gestartet und
  mit deinem Claude-Konto angemeldet

Dann im Ordner dieses Repositorys:

```bash
npm start
```

Öffne danach <http://localhost:5633>. Unter Windows genügt stattdessen ein Doppelklick auf
`Kodex starten.cmd`: Die Datei startet den Server und öffnet die Seite im Browser. Die Seite schickt eine kurze Erzählprobe an Claude und zeigt,
ob die Anfrage über dein Abo lief, wie schnell die Antwort kam und wie stark dein Nutzungslimit
gerade ausgelastet ist.

So funktioniert es: `server/kodex-server.mjs` ruft für jede Anfrage Claude Code im Hintergrund auf
(`claude -p`), ohne Werkzeuge und mit eigenem Erzähler-Auftrag. Ein gesetzter `ANTHROPIC_API_KEY`
wird dabei bewusst nicht weitergegeben, damit nichts versehentlich über ein API-Konto abgerechnet
wird. Der Server antwortet nur Seiten, die auf diesem Computer geöffnet sind.

Starte den Server selbst, aus deinem eigenen Terminal oder per Doppelklick. Programme, die aus einer
Sitzung der Claude-App heraus gestartet werden, dürfen deren Anmeldung nicht mitbenutzen; Claude Code
meldet dann „Not logged in".

Einstellungen über Umgebungsvariablen: `PORT` (Standard 5633), `KODEX_MODEL` (`sonnet`, `opus` oder
`haiku`), `KODEX_EFFORT` (`low`, `medium` oder `high`), `KODEX_CLAUDE` (Pfad zum Programm `claude`,
falls es nicht von selbst gefunden wird).

Das ist für den eigenen, persönlichen Gebrauch gedacht. Anthropic erlaubt nicht, ein Abo-Login in
ein Produkt für andere einzubauen.

## Symbole

`web/js/icons.js` enthält eine Auswahl aus [Game-icons.net](https://game-icons.net) von Lorc,
Delapouite und weiteren, lizenziert unter [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
