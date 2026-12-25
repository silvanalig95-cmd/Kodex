# Kodex

Kodex (Arbeitstitel) ist ein Erzählspiel für eine Person. Eine KI schreibt die Welt, ihre Figuren
und ihre Geheimnisse, bevor gespielt wird, und das Programm führt Buch über alles, was es darin gibt:
jeder Name ein Link, jeder Eintrag ein wachsendes Stück Wissen. Was geschrieben ist, gilt. Würfel,
Zeit und Werte verwaltet das Programm; der Erzähler darf Nein sagen, und eine Geschichte kann enden.

Stand: Welten lassen sich schreiben und spielen. Der Spielablauf ist mit nachgestelltem Erzähler
getestet und in einer Probewelt mit echtem Erzähler durchgespielt; ausgewogen ist noch nichts.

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

Unter «Neue Welt» gibst du, wenn du magst, eine Richtung vor. Alles ist freiwillig; was du offen
lässt, entscheidet der Weltenbauer.

- **Anstoss:** ein paar Worte oder ein ganzer Text dazu, was du dir vorstellst.
- **Entwurf (freiwillig):** Mit «Als ausführlichen Auftrag schreiben lassen» wird aus deinen Worten
  und allem, was auf der Seite eingestellt ist, ein ausführlicher Auftrag an den Weltenbauer, in
  Absätzen wie Welt, Stimmung, Worum es geht, Spielfigur, Spielweise. Das dauert etwa eine
  Viertelminute und kostet eine kleine Anfrage. Du liest ihn, änderst ihn, lässt ihn neu schreiben
  («Was soll anders sein?») oder gehst zurück zu deinen Worten. Erst «Welt schreiben lassen» baut
  die Welt, aus dem Text, der dann im Feld steht. Der Entwurf verrät nichts Verborgenes und nennt
  keine Personen: Er sagt, welche Art von Geheimnissen es geben soll, nicht welche. Nennst du ein
  Vorbild (ein Buch, einen Film, ein Spiel), werden Ton, Motive und Bauweise getroffen; Namen,
  Figuren, Orte und Handlung werden nicht übernommen.
- **Führung:** fünf Stufen von *Offene Welt* (keine Hauptgeschichte; Aufträge und Geschichten
  findest du nur, wo du hingehst und nachfragst) bis *Geführte Geschichte* (eine vorgezeichnete
  Handlung in Etappen; du weisst stets, was als Nächstes ansteht). Die Stufe prägt, wie die Welt
  gebaut wird (mehrere gleichgewichtige Fäden oder eine Hauptfrage) und wie der Erzähler führt.
  Im Spiel lässt sie sich unter «Ansicht» ändern; dann ändert sich nur, wie stark der Erzähler dich an
  die geschriebene Geschichte heranführt.
- **Vorgaben:** vier aufklappbare Gruppen mit freien Feldern und Ideen zum Anklicken. *Welt*
  (Grösse, Zeitalter, Schauplatz, Übernatürliches, Technik, Bewohner, Ordnung, Mangel),
  *Geschichte* (Schwerpunkt, Stimmung, Zeitspanne, Gefahr, Zeitdruck, was oft und was nicht
  vorkommen soll, Vorbild), *Spielgefühl* (Würfel, Umfang der Regeln, Kämpfe, Fortschritt,
  besonderes Können, Gefolge, Geld und Besitz) und *Spielfigur* (welche Einstiege die Welt anbieten
  soll). Jede Gruppe hat ein Feld für eine eigene Vorgabe. Die Wünsche erreichen alle sechs
  Schritte des Weltenbaus, jeder Schritt liest die Gruppen, die ihn betreffen.

Dazu zieht das Programm drei Zutaten aus acht Stapeln, und der Weltenbauer erfährt, welche Welten
es schon gibt, damit die neue anders wird. Wählbar ist ausserdem die Regelbasis:

- **Eigen:** Die Welt bestimmt ihre Werte und Verfahren selbst.
- **Vertraut:** ein Gerüst, wie man es von Rollenspielen am Tisch kennt (Lebenspunkte, die sechs
  geläufigen Eigenschaften, Fertigkeiten wie Wahrnehmung, Heimlichkeit oder Naturkunde, Proben mit
  einem zwanzigseitigen Würfel, Kampf in Runden, Rast, Aufstieg), mit seinen gewöhnlichen Namen.
  Es ist eine Vorlage, kein Zwang: Die Welt übernimmt, was zu ihr passt, lässt weg, was in ihr
  keinen Sinn hat, und ergänzt, was ihr fehlt.

Und der **Erzählstil** (freiwillig): ein paar Worte dazu, wie die Welt erzählt sein soll, etwa
„nüchtern und knapp", „altertümlich, wie eine Chronik" oder „im Stil von …" mit einem Autor. Bei
einem Autor wird die Art zu erzählen getroffen, übernommen wird nichts. Der Stil prägt den Ton, in
dem die Welt geschrieben wird, und lässt sich später ändern; er gilt dann ab dem nächsten Zug, und
was schon geschrieben ist, bleibt, wie es ist.

Geschrieben wird zuerst eine Geschichte und erst dann ein Nachschlagewerk. Der Weltenbauer füllt
keine Rubriken: Er bekommt Bausteine (Einträge, Tatsachen, Ereignisse, Werte, Verfahren) und
nimmt davon, was diese Geschichte braucht. Zahlen in seinen Aufträgen sind Anhaltspunkte für den
Umfang, keine Vorgaben. Die sechs Schritte:

1. **Prämisse:** wo und wann die Geschichte spielt, worum es geht, wie sie klingt und was Abwarten
   kostet. Dazu ein erster Blick für den Umschlag, der niemanden und nichts beim Namen nennt, und
   ein Vorschlag für das Erscheinungsbild.
2. **Geschichte:** was geschehen ist und was im Gang ist, wer was will und was dem im Weg steht,
   worauf es zuläuft, wenn niemand eingreift. Dazu, was darin verborgen ist, mit den Spuren, die
   dazu führen, und die offenen Fragen mit ihren möglichen Ausgängen. Bleibt versiegelt.
3. **Schauplätze und Dinge**, 4. **Leute und Gruppen:** was in der Geschichte vorkommt, wird als
   Eintrag ausgeschrieben, dazu so viel Umgebung, dass die Welt bewohnt wirkt. Jede Tatsache ist
   bekannt oder versiegelt und steht fest oder kann sich im Spiel ändern.
5. **Kalender und Einstiege:** was in der ersten Zeit von selbst geschieht, ob du dabei bist oder
   nicht, und drei Vorschläge, wer du sein könntest: ein Fremder, jemand Ortskundiges, jemand von
   hier.
6. **Spielweise:** die Werte und Verfahren, die diese Geschichte braucht, und, wenn es in dieser
   Welt so etwas gibt, das Können, das man in ihr lernen oder bekommen kann.

Der Kodex jeder Welt führt dieselben schlichten Rubriken: **Orte, Personen, Gruppen, Dinge,
Wesen, Wissen**. Eine Rubrik, für die nichts geschrieben wurde, gibt es in dieser Welt nicht, und
du siehst nur die, aus denen deine Figur schon etwas kennt. Eine eigene Rubrik legt eine Welt nur
an, wenn ihre Geschichte etwas Zentrales hat, das in keine der sechs passt (etwa Zauber oder
Schiffe), und dann unter einem gewöhnlichen Wort. Die Spielweise ist Werkzeug und wird sachlich benannt und beschrieben, in beiden Regelbasen und
auch für alles, was erst im Spiel entsteht: Werte, Verfahren, Können und Zustände tragen die
eingeführten Bezeichnungen (Lebenspunkte, Stärke, Charisma, Wahrnehmung, Probe, Kampf, Rast),
auch wenn sie in jeder Welt gleich lauten, und ihre Erklärungen sagen nüchtern, was etwas ist,
wofür man es braucht und was die Zahlen bedeuten. Einen eigenen Namen gibt es nur für etwas, das
es nur in dieser Welt gibt, und auch er sagt, was gemessen oder geregelt wird. Erzählerisch ist
die Geschichte, nicht die Regel.

Während geschrieben wird, zeigt die Seite nur, dass und woran geschrieben wird. Inhalte erreichen
die Seite beim Schreiben nicht.

**Vorab zeigen.** Wie viel eine Welt von sich zeigt, bevor deine Figur es erfährt, wählst du je
Welt: beim Entstehen, auf der Titelseite des Kodex oder unter „Ansicht". *Wenig* ist die Vorgabe:
Der Umschlag zeigt den Titel und einen ersten Blick, der niemanden beim Namen nennt; den
Klappentext und die ausführlichen Einstiege klappst du auf, wenn du sie lesen willst, und wie
viel geschrieben und noch versiegelt ist, bleibt ungezählt. *Alles* zeigt Klappentext, Einstiege
und diese Zahlen von selbst. Was versiegelt ist, bleibt in beiden Fällen versiegelt. In den Proben brauchten die ersten
fünf Schritte gut fünf bis knapp sechs Minuten, die Spielweise weitere zwei. Anhalten und später weiterschreiben geht; fertige Schritte bleiben. Welten aus
einer älteren Fassung bekommen ihre Spielweise mit „Weiterschreiben".

## Spielen

Vor dem ersten Zug wählst du einen Einstieg und, wenn du magst, einen Namen. Dazu:

- **Vorwissen:** *Fremd* (Vorgabe: der Kodex ist leer, du lernst alles im Spiel), *Ortskundig*
  (Orte, Gruppen und Dinge sind bekannt) oder *Heimisch* (was alle wissen, weisst du auch). Der
  gewählte Einstieg schlägt eine Stufe vor.
- **Härte:** *Hart* (Vorgabe: Fehler kosten, die Figur kann sterben), *Ausgewogen* oder
  *Erzählerisch*.
- **Figur gestalten** (freiwillig): Der Erzähler schreibt ein paar Fragen, die zu dieser Welt und
  diesem Einstieg passen. Es gibt kein festes Formular; jede Frage darf offen bleiben.
- **Mehr zur Figur** (freiwillig, aufklappbar): Anrede, Alter, Aussehen, Herkunft, Handwerk, Wesen,
  Stärke, Schwäche, Antrieb, Furcht, Bindung, Besitz, Geheimnis oder etwas Eigenes. Der Erzähler
  hält jeden Wunsch als Tatsache über die Figur fest. Was nicht in die Welt passt, deutet er zum
  Nächstliegenden um, das passt. Die Fragen von «Figur gestalten» bauen darauf auf.

Ein Zug:

1. Du schreibst, was deine Figur tut, oder klickst einen der Vorschläge an.
2. Der Erzähler urteilt. Die meisten Handlungen werden einfach erzählt. Steht etwas auf dem Spiel,
   wendet er ein Verfahren der Welt an und stellt eine Frage an den Spieltisch: einen Wurf, eine
   Wahl, ein Gebot, einen Vergleich. Vor einem Wagnis siehst du, was auf dem Spiel steht, und
   kannst oft zurücktreten. Will deine Eingabe etwas festlegen, das nicht an deiner Figur liegt,
   lehnt er ab, und nichts ändert sich.
3. Das Programm würfelt, zieht und vergleicht. Ein Ergebnis steht; es gibt kein Neuwürfeln, kein
   Zurück und kein Neu-Erzählen.
4. Der Erzähler meldet dem Programm, was sich geändert hat, und das Programm trägt es ein: Zeit,
   Ort, Werte, Zustände, Besitz, neue Einträge, neue Tatsachen, mit Quelle und Verlauf. Was das
   Programm nicht eintragen kann (etwa eine feststehende Tatsache umschreiben), lehnt es ab und
   sagt es dem Erzähler.

Was sonst gilt:

- **Die Zeit folgt dem Geschehen, nicht deinen Eingaben.** Der Erzähler nennt mit jeder Antwort,
  wie viel Zeit in der Welt vergangen ist, in gewöhnlichen Spannen: bei einem Blick oder einer
  Frage nichts oder Minuten, bei einem Weg oder einer Arbeit Stunden, bei Schlaf die Nacht, bei
  einer Reise Tage. Dazu sagt er in den Worten der Welt, welcher Zeitpunkt jetzt ist. Das Programm
  zählt zusammen und zeigt beides: in der Kopfzeile («Tag 1 · später Vormittag») und als leise
  Zeile unter der Antwort («Vergangen: 20 Minuten»). Viele kurze Eingaben kosten nicht mehr Zeit
  als eine lange. Ohne Angabe vergeht keine Zeit.
- **Wer verweilt, den holt die Welt ein.** Hat sich fünf Eingaben lang nichts Grösseres getan,
  bekommt der Erzähler den Hinweis, die Welt von sich aus handeln zu lassen: Etwas Fälliges tritt
  ein, jemand kommt auf die Figur zu, oder es wird einfach später.
- **Der Kalender zählt in Tagen.** Neue Welten zählen ihren Kalender in Tagen, was immer sie in
  ihren Texten Woche, Mond oder Markttag nennen; oben steht «Tag 3 · später Nachmittag». Welten,
  die früher mit einer eigenen Einheit geschrieben wurden (Woche, Markt, Mond), behalten sie und
  nennen den Tag dazu: «Woche 1, Tag 3». Eine Geschichte beginnt mitten in ihrem ersten Tag
  (am Morgen, nicht um Mitternacht): Wer bis zum nächsten Morgen schläft, wacht in «Tag 2» auf.
- **Eine Antwort erscheint fertig.** Während der Erzähler schreibt, stehen Striche dort, wo die
  Zeilen hinkommen: Man sieht, dass und wie viel geschrieben wird, nicht was. Der Text erscheint
  erst, wenn er fertig gesetzt ist, mit seinen Verweisen, und wird danach nicht mehr umgestellt.
- **Das Spiel öffnet keine Fenster von selbst.** Unter der Antwort steht ein Hinweis mit einem
  Knopf («Karte zeigen», «Gepäck zeigen», «Eintrag zeigen»); Namen im Text bleiben der Weg zu
  einem Eintrag. Wer mag, stellt unter «Ansicht» ein, dass Karte und Gepäck von selbst aufgehen.
  Einträge wie Personen öffnet das Spiel nie von selbst.
- **Die Karte folgt dem, was die Welt verzeichnet.** Ein Punkt steht für einen Ort samt allem, was
  darin liegt: Die Räume eines Hauses und die Häuser eines Dorfes stehen untereinander beim Punkt
  ihres Ortes; wo deine Figur ist, steht zuoberst. Eine Gegend, in der Orte liegen, hat keinen
  eigenen Punkt, ihr Name steht über ihnen. Gezeichnet werden die Wege, die im Buch stehen, mit
  ihrer Dauer: durchgezogen, wo deine Figur beide Enden kennt, gepunktet, wo sie nur davon gehört
  hat. Steht in einer Welt noch kein einziger Weg, verbindet die Karte wie bisher die besuchten
  Orte nach Gutdünken.
- **Dorthin reisen.** Die Seite eines Ortes nennt den Weg von dort, wo deine Figur steht («2 Tage,
  über Kaltofen»), und hat einen Knopf «Dorthin reisen» (am selben Ort: «Dorthin gehen»). Das ist
  ein Zug: Das Programm gibt dem Erzähler den Weg, seine Dauer und was in dieser Zeit ansteht; er
  erzählt die Reise gerafft in einer Antwort, die Zeit vergeht, Vorräte kosten, was die Welt
  verlangt. Kommt unterwegs etwas dazwischen, endet die Reise dort, und die Szene beginnt. Ist
  kein Weg bekannt, entscheidet der Erzähler, ob die Figur hinfindet, und trägt den Weg danach ein.
- **Die Welt wartet nicht.** Ist eine Zeiteinheit um, geschieht, was im Kalender fällig war, mit
  dir oder ohne dich.
- **Die Welt ist dir voraus.** Zwischen den Zügen schreibt der Erzähler im Hintergrund fest, was
  hinter dem liegt, was deine Figur kennt: Nachbarorte, Leute, Dinge, gelegentlich ein Ereignis im
  Kalender. Es gilt von da an und bleibt versiegelt, bis du darauf stösst. Das geschieht nach der
  Eröffnung, in jeder neuen Szene und an neuen Orten und kostet dich keine Wartezeit.
- **Neues entsteht im Spiel.** Werte, Arten von Einträgen, Orte und Verfahren können dazukommen,
  sich ändern oder ausser Kraft treten. Fehlt für etwas ein Verfahren, wird es geschrieben (etwa
  eine halbe Minute Pause) und gilt von da an für alle.
- **Können.** Was jemand Besonderes kann (Zauber, Gaben, Kniffe eines Handwerks, Eingriffe am
  Körper), steht auf seinem Blatt: aktiv oder passiv, mit dem, was es bewirkt, was es kostet und
  wie oft es geht. Ob es so etwas gibt und wie man dazu kommt, bestimmt die Welt; manche hat
  keines. Können wird gelernt, verändert sich und geht verloren. Einsetzen darfst du es frei und
  einfallsreich; das Programm zieht die Kosten ab und zählt die Einsätze, und wenn sie nicht
  reichen, geht es nicht. Was andere können, erfährst du erst im Spiel.
- **Der Bogen einer Figur.** Im Eintrag einer Figur stehen ihre Werte gegliedert: Stufe und
  Erfahrung beim Namen, darunter Kernwerte (Lebenspunkte als Balken), Eigenschaften als Kacheln,
  Fertigkeiten mit ihrer Eigenschaft und Punkten (Ungeübtes eingeklappt), Ansehen als Skala,
  Zustände und Können als Karten. Die Überschriften gibt die Spielweise der Welt vor
  (`group` an jedem Wert, `base` an einer Fertigkeit); die Seite wählt die Darstellung nach Form
  und Spanne. Welten, die vor dieser Gliederung geschrieben wurden, zeigen die Werte als Liste.
- **Die Figur neben der Geschichte.** Wo das Geschichtsfenster Platz hat, steht der Bogen deiner
  Figur in klein daneben: Name, Zustände, Kernwerte mit Balken, Können als Knöpfe, Vorräte am Ort,
  darunter Eigenschaften, Fertigkeiten und Ansehen. Die Figur hat eine eigene Spalte links, vom
  oberen bis zum unteren Rand des Fensters; die Titelzeile entfällt dann, und die Zeit steht über
  der Figur (dort lässt sich das Fenster auch verschieben). Text, Vorschläge und Eingabefeld haben
  dieselbe linke Kante und dieselbe Breite. Ganz breit steht rechts «In dieser Szene» und scrollt
  für sich; wird es enger (ein Fenster ist offen), weicht «In dieser Szene»; wird es schmal, steht
  wie bisher die Titelzeile oben und eine Zeile über dem Eingabefeld.
- **Eine Antwort beginnt oben.** Ist eine Antwort fertig, steht ihre erste Zeile (deine Handlung)
  oben im Fenster, auch wenn die Antwort kürzer ist als das Fenster.
- **Mehrere Vorschläge auf einmal.** Mit Ctrl-Klick (Mac: Cmd-Klick) lassen sich Vorschläge
  markieren; «zusammen schicken» oder ein gewöhnlicher Klick auf einen weiteren schickt sie in der
  gewählten Reihenfolge als eine Handlung.
- **Neues ohne Zähler.** Das Menü zeigt keine Zahlen. Was seit dem letzten Blick dazukam, trägt in
  Kodex, Personen, Orten, Gepäck, Aufgaben und Chronik das Wort «neu»; hast du ein Register
  angesehen, verschwinden seine Marken mit dem nächsten Zug.
- **Alles erklärt sich.** Werte, Zustände, Können, Verfahren und die Zeichen des Programms zeigen
  beim Überfahren, beim Antippen und mit der Tastatur, was sie bedeuten und was sie bewirken.
- **Hart, aber gerecht.** Ein Tod kommt nicht aus dem Nichts. Der Erzähler sagt Lebensgefahr an,
  bevor du dich entscheidest: Eine Frage oder eine Wahl, die deine Figur das Leben oder ihre
  Geschichte kosten kann, ist so gekennzeichnet, und es gibt einen Weg zurück. Dazu legt er im
  Stillen Vorzeichen: Hinweise, die in der Erzählung stehen, ohne als solche markiert zu sein.
  Ein Ende durch Tod oder Scheitern, dem weder ein Vorzeichen aus einem früheren Zug noch ein
  angesagtes Wagnis vorausging, weist das Programm einmal zurück; bleibt der Erzähler dabei, gilt
  es, und der Rückblick sagt offen, dass nichts es angekündigt hat. Wer umsichtig spielt, stirbt
  selten; unmöglich ist es nicht.
- **Ganze Runden.** Eine Frage kann mehrere Würfe tragen, jeden mit eigenem Ziel, auch Würfe der
  Gegenseite und solche, die nur fallen, wenn ein früherer gelingt. Eine Wahl kann ihre Würfe
  gleich mitbringen. So braucht eine Kampfrunde eine einzige Antwort von dir.
- **Partien.** Was über mehrere gleichartige Runden geht (ein Kampf, eine Kartenpartie, eine
  Verfolgung, ein Schloss, eine Verhandlung, eine Versteigerung), spielt das Programm selbst aus.
  Die Welt oder der Erzähler legt einmal fest, wie eine Runde geht, wie sich die Gegenseite
  verhält, was auf dem Spiel steht und wann Schluss ist. Danach folgt Runde auf Runde sofort, ohne
  Wartezeit; der Erzähler kommt am Ende zurück, oder früher, wenn etwas Vereinbartes eintritt.
  Die Bausteine dafür: Zähler (Erfolge sammeln, Strecke in Abschnitten, Waage, Uhr), sich weiter
  wagen, ein Kartenstapel mit Händen, verdeckt gleichzeitig wählen, reihum bieten mit verdeckter
  Grenze. Zwischen den Runden stehen vorbereitete Sätze, keine frisch geschriebene Erzählung, und
  eine Partie hat höchstens zwölf Runden.
- **Etwas anderes tun.** Eine Frage am Spieltisch, die kein Zwang ist, kannst du stehen lassen:
  Schreib, was deine Figur stattdessen tut.
- **Enden.** Eine Geschichte endet, wenn die Welt es hergibt: Tod, Scheitern, Abschied, oder weil
  ihre Fäden zu Ende gebracht sind. Danach zeigt eine Bilanz, wie lange die Figur durchgehalten und
  wie viel sie herausgefunden hat, und ein Rückblick: woran es lag, was es angekündigt hat, was du
  gewagt hast und was liegen blieb. Die Welt bleibt, wie sie nun ist, und eine neue Figur kann in
  ihr beginnen. Sie weiss nichts von dem, was die frühere erfahren hat.
- **Darstellung am Spieltisch.** Würfel werden von der Seite auf den Tisch geworfen und zeigen
  ihre Zahl erst, wenn sie liegen; die Summe zählt hoch, Zuschläge kommen einzeln dazu, das
  Ergebnis fällt wie ein Stempel. Höchster Wurf und Eins sind markiert. Ein Klick oder eine Taste
  springt ans Ende; wer Bewegung im System abgestellt hat, sieht sofort das Ergebnis. Verfahren
  tragen ein Stichwort für ihr Aussehen: Würfel, Karten, Duell (zwei Seiten gegenüber), Leiste,
  Uhr, Strecke, Waage, Gebot. Fehlt für etwas eine Darstellung, zeigt die Seite das Ergebnis
  schlicht und merkt den Wunsch vor.
- **Das Gefüge der Welt.** Der Kodex hält nicht nur Einträge fest, sondern auch, wie sie
  zusammenhängen: worin ein Ort liegt (Kammer im Haus, Stadt im Land) und wer oder was sich dort
  aufhält, wer zu wem gehört und in welchem Rang, wer mit wem verwandt ist, wie jemand zu jemandem
  steht (von Todfeind bis verbündet), wer worüber verfügt, wer dich begleitet, welche Wege es gibt
  und wie lange sie dauern. Dazu Steckbriefe (Alter, Beruf, Einwohner), Wortlaute von Schriften,
  Mengen, Vorhaben mit Schritten oder mit benannten Teilen (unter Aufgaben steht jeder Teil
  einzeln als offen oder erledigt), Bedrohungen, die mit der Zeit von selbst vorrücken, und Umstände,
  die überall gelten (Wetter, Krieg, Seuche). Du siehst davon, was deine Figur weiss; der Rest
  bleibt versiegelt, bis sie es erfährt. Der ganze Katalog steht in `docs/ASPEKTE.md`.
- **Alles an seinem Platz.** Was zu einem Eintrag gehört, steht bei ihm und bekommt keine eigene
  Rubrik. Eine Schuld, ein Versprechen oder ein Gefallen steht bei beiden Beteiligten, mit Betrag
  und Frist; deine eigenen dazu unter Aufgaben. Was jemand anbietet, steht mit Preis und Bestand
  bei ihm («Bietet an») und beim Ding. Gesetze, Sitten und Verbote stehen als «Was hier gilt» am
  Ort oder bei der Gruppe und gelten auch in allem, was darin liegt. Spuren sammeln sich bei der
  offenen Frage, zu der sie gehören. Ein Können sagt, was es braucht. Ein Wert kann sich mit der
  Zeit von selbst verbrauchen (Luft, Lampenöl, Kostgeld); die Vorräte des Ortes, an dem deine
  Figur ist, stehen in der Zeile unter der Geschichte. Fristen und Verbrauch zählt das Programm
  mit der Uhr der Welt.
- **Zeichen.** Rund 650 Symbole stehen bereit. Werte, Zustände und Können tragen ein Zeichen,
  das sich aus ihrem Namen ergibt (Lebenspunkte ein Kreuz, Verteidigung ein Schild, Stärke ein
  Arm), und ein Eintrag ohne eigenes Symbol bekommt eines, das zu seinem Namen passt. Was die
  Welt selbst gewählt hat, bleibt stehen.
- **Das Buch der fehlenden Bausteine.** `saves/wishes.json` hält fest, was im Spiel gefehlt hat:
  Darstellungen, die die Seite nicht hatte, und alles, wonach der Erzähler gegriffen hat, ohne dass
  das Programm es kannte oder annahm (eine unbekannte Folge, eine Frage an den Spieltisch, die es
  nicht stellen konnte, eine abgelehnte Folge), jeweils mit einem Beispiel und wie oft. Aus dieser
  Liste wird das Programm erweitert.

## Spielstände

Jede Welt ist eine Datei mit ihrem Spiel darin: `saves/<Kennung>/world.json`, im Ordner dieses
Repositorys. Daneben liegt `desk.json` (wie deine Fenster zuletzt standen). Der Ordner
`saves` wird nicht zu GitHub hochgeladen und bleibt bei einer Aktualisierung des Programms
unberührt. Weggelegte Welten liegen in `saves/.papierkorb`.

**Ältere Welten.** Lernt das Programm etwas Neues, spielst du eine früher geschriebene Welt
einfach weiter; neue Folgen des Erzählers gelten in ihr sofort. Was die Welt selbst noch nicht hat
(etwa Lage, Verbindungen, Steckbriefe, Vorgeschichte), trägt der Weltenbauer auf Wunsch nach: Das
Titelblatt der Welt und das Fenster «Ansicht» bieten dann «Auf den neuesten Stand bringen» an. Er
liest die Welt, wie sie dasteht, mit allem Erspielten, und ergänzt nur, was aus ihren Texten
hervorgeht. Nichts Geschriebenes wird geändert, der Spielstand bleibt, und deine Figur sieht von
den Ergänzungen nur, was sie schon wusste. Der Stand davor liegt als
`saves/<Kennung>/world.stand-<n>.json` daneben. Das kostet eine grössere Anfrage (im Versuch gut
eine Minute) und macht den Text, den der Erzähler bei jedem Zug liest, etwas länger.

Mit der Umgebungsvariable `KODEX_SAVES` legst du einen anderen Ordner fest, zum Beispiel einen, den
ein Synchronisierungsdienst auf mehrere Geräte verteilt.

## Wie es mit Claude spricht

`server/claude.mjs` ruft für jede Anfrage Claude Code im Hintergrund auf (`claude -p`), ohne
Werkzeuge und mit eigenem Auftrag. Abgerechnet wird über dein Claude-Abo. Ein gesetzter
`ANTHROPIC_API_KEY` wird bewusst nicht weitergegeben, damit nichts versehentlich über ein API-Konto
läuft. Der Server antwortet nur Seiten, die auf diesem Computer geöffnet sind.

Prämisse, Wahrheit und Spielweise schreibt Opus, den Rest Sonnet. Im Spiel erzählt Sonnet; neue
Verfahren schreibt Opus. Unter „Verbindung" findest du einen Test, der zeigt, ob Anfragen über dein
Abo laufen und wie stark dein Nutzungslimit ausgelastet ist.

Damit nichts vergessen oder falsch erinnert wird, reist die ganze Welt bei jeder Anfrage mit: einmal
ausgeschrieben und dann wortgleich wiederverwendet, dazu alles, was sich seither geändert hat. In
der Probe kostete ein Zug rund 2 bis 5 US-Cent Listenpreis (über das Abo abgerechnet) und brauchte
6 bis 12 Sekunden bis zum ersten Wort, weil das Modell erst nachdenkt. Mit
`KODEX_PLAY_MODEL=haiku` wird es etwa zwanzigmal billiger, aber spürbar ungenauer. Das
Vorausschreiben kostete in der Probe rund 6 US-Cent je Szene.

Das ist für den eigenen, persönlichen Gebrauch gedacht. Anthropic erlaubt nicht, ein Abo-Login in
ein Produkt für andere einzubauen.

## Einstellungen

Über Umgebungsvariablen:

| Variable | Bedeutung |
|---|---|
| `PORT` | Port des Servers (Standard 5633) |
| `KODEX_SAVES` | Ordner für Spielstände (Standard `saves` im Repository) |
| `KODEX_WORLD_MODEL` | ein Modell für alle Schritte einer Welt: `sonnet`, `opus` oder `haiku` |
| `KODEX_PLAY_MODEL` | Modell des Erzählers im Spiel: `sonnet` (Standard), `opus` oder `haiku` |
| `KODEX_PLAY_EFFORT` | wie gründlich der Erzähler pro Zug nachdenkt: `low` (Standard), `medium`, `high` |
| `KODEX_AHEAD` | `off` schaltet das Vorausschreiben zwischen den Zügen ab (spart eine Anfrage pro Szene) |
| `KODEX_MODEL`, `KODEX_EFFORT` | Vorgaben des Verbindungstests |
| `KODEX_CLAUDE` | Pfad zum Programm `claude`, falls es nicht von selbst gefunden wird |

## Prüfen

```bash
npm test
```

schreibt eine kleine Welt und spielt Züge mit einem nachgestellten Erzähler und prüft, was das
Programm daraus macht: dass nichts Versiegeltes die Seite erreicht, dass Würfe stehen, dass die
Welt nicht nachgibt. Dabei verlässt keine Anfrage den Computer.

```bash
npm run preview
```

startet Kodex mit einem Ersatz-Erzähler, um die Seiten und den Spieltisch durchzuklicken, ohne
Claude zu fragen (Stichwörter dafür stehen in `scripts/standin.mjs`). Was er erzählt, ist
Platzhalter.

```bash
npm run selftest
```

startet den Server und schickt eine kurze echte Anfrage an Claude.

## Aufbau

| Ort | Inhalt |
|---|---|
| `server/kodex-server.mjs` | Start des Servers |
| `server/app.mjs` | was der Server beantwortet |
| `server/worldgen.mjs`, `server/prompts.mjs` | die sechs Schritte einer Welt und ihre Aufträge |
| `server/world.mjs` | was eine Welt ist; was bekannt und was versiegelt ist |
| `server/turn.mjs` | der Ablauf eines Zuges |
| `server/narrate.mjs` | was der Erzähler erfährt und wie seine Antwort gelesen wird |
| `server/game.mjs` | die Bücher: was eine Folge ändern darf, die Uhr, das Wissen der Figur |
| `server/fabric.mjs` | das Gefüge: Verbindungen, Lage, Vorhaben, Umstände |
| `server/travel.mjs` | eine Reise von der Karte aus: Weg, Dauer, was ansteht, Auftrag an den Erzähler |
| `web/js/wege.js` | an welchem Punkt ein Ort steht und der schnellste Weg über die verzeichneten Wege (Seite und Server) |
| `server/upgrade.mjs` | ältere Welten auf den neuesten Stand bringen |
| `docs/ASPEKTE.md` | Katalog: was eine Welt enthalten kann und womit Kodex es festhält |
| `web/js/symbole.js` | welches Zeichen zu einem Namen passt (Werte, Zustände, Können, Einträge) |
| `scripts/build-icons.mjs` | baut `web/js/icons.js` aus dem Symbolsatz; die Liste der Namen steht darin |
| `server/table.mjs` | Würfel und Ziehungen |
| `server/rolls.mjs` | was bei einer Frage oder in einer Runde fällt: Würfe, Ziehungen, Hände |
| `server/match.mjs` | Partien: Verfahren, die das Programm Runde für Runde selbst ausspielt |
| `web/js/wuerfel.js`, `web/css/wuerfel.css` | die Würfel und wie sie fallen |
| `web/js/tisch.js` | Darstellungen am Spieltisch: Duell, Karten, Leiste, Uhr, Strecke, Waage, Gebot |
| `web/js/vorgaben.js` | was sich vorab setzen lässt: Führung, Vorgaben zur Welt, Wünsche zur Figur |
| `web/css/nebenfigur.css` | die Figur neben der Geschichte: ihr Bogen in klein, wo das Fenster Platz hat |
| `server/ingredients.mjs` | die Zutatenstapel |
| `server/store.mjs` | Spielstände |
| `web/` | die Seiten |
| `design/` | Aussehen und Bedienung: `design/STIL.md` ist verbindlich |
| `scripts/preview.mjs`, `scripts/standin.mjs` | Vorschau mit Ersatz-Erzähler |

## Fremdes Material

- Symbole: eine Auswahl aus [Game-icons.net](https://game-icons.net) von Lorc, Delapouite und
  weiteren, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), in `web/js/icons.js`.
- Schriften: Alegreya und Alegreya Sans von Juan Pablo del Peral (Huerta Tipográfica),
  [SIL Open Font License 1.1](web/fonts/OFL.txt), in `web/fonts/`.
