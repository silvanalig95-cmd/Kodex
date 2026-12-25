// A stand-in narrator: answers the way the real one does, without asking Claude.
//
// It is for looking at the pages and trying the table, never for playing: what it tells is
// canned. It reads the same prompts the real narrator gets, picks a behaviour from words in
// the player's action, and answers in the real format. Words that steer it:
//
//   würfel, wage, kletter, schleich   a roll with two dice against 8 (optional)
//   w20                               a roll with a twenty-sided die against 12
//   vorteil                           two W20, the higher one counts
//   karte, zieh                       a draw from a small stack
//   wähl, entscheid                   a choice between three options
//   biet, feilsch                     a bid against a hidden number
//   vergleich                         a comparison without chance, settled at once
//   schleuse / stollen / zweikampf    a match the program plays out: successes, pushing on, two sides
//   kartenpartie / versteigerung      a match with a deck / with a hidden limit
//   verfolgung / verhandlung / kerze  counters as a path / a balance / a clock
//   kurz, blick (at an open question) the same question is put again
//   plötzlich, finde ich              refused: that is not the player's to decide
//   unmöglich, flieg                  refused: that cannot be done here
//   duell, wettkampf, erfind          a new rule is written, then applied
//   verletz / segen                   a condition that harms / helps
//   lern / einsetz / erhol / verlern  an ability is learned (one active, one passive), used, refilled, lost
//   wart, schlaf                      a whole unit of time passes
//   szene                             the scene ends
//   sterb, aufgeb                     the story ends
//   anything else                     plain narration that brings one more entry into the Kodex

const line = (o) => JSON.stringify(o);

function replayAnswers(w) {
  // An entry as its builder wrote it, with where it lies, what it is like and what stands in it.
  const entry = (e) => line({ type: "entry", id: e.aliases?.[0] || e.id, kind: e.kind, name: e.name, summary: e.summary, icon: e.icon || undefined, known: e.common ?? e.known, facts: e.facts.map((f) => ({ text: f.text, status: f.status, known: f.common ?? f.known })),
    in: e.in, at: e.at, size: e.size, when: e.when, ago: e.ago ? `${e.ago} Minuten` : undefined, count: e.count, body: e.body, bodyKnown: e.body ? e.bodyKnown : undefined,
    props: e.props?.length ? e.props.map((x) => ({ name: x.name, text: x.text, known: x.common ?? x.known })) : undefined });
  const written = w.entries.filter((e) => !e.unwritten);
  // A tie is written in the stage that wrote the later of its two ends.
  const stageOf = Object.fromEntries(w.entries.map((e) => [e.id, e.stage]));
  const ties = (stage) => (w.ties || []).filter((t) => t.origin !== "play" && ((stageOf[t.a] === "people" || stageOf[t.b] === "people") ? "people" : "ground") === stage)
    .map((t) => line({ type: "tie", sort: t.sort, a: t.a, b: t.b, word: t.word || undefined, back: t.back || undefined, role: t.role || undefined, text: t.text || undefined, level: t.level, lasts: t.minutes ? `${t.minutes} Minuten` : undefined, known: t.common ?? t.known }));
  return {
    "die Prämisse": () => line(w.premise),
    "die Geschichte": () => line({ backstory: w.truth.backstory, secrets: w.truth.secrets, threads: w.threads.map((t) => ({ ...t, known: t.common ?? t.known })) }),
    "Schauplätze und Dinge": () => [...written.filter((e) => e.stage === "ground").map(entry), ...ties("ground")].join("\n"),
    "Leute und Gruppen": () => [...written.filter((e) => e.stage === "people").map(entry), ...ties("people")].join("\n"),
    "Kalender und Einstiege": () => [...w.events.map((e) => line({ type: "event", ...e, known: e.common ?? e.known, done: undefined })), ...w.roles.map((r) => line({ type: "role", ...r }))].join("\n"),
    "die Spielweise": () => line({ traits: (w.traits || []).filter((t) => t.origin !== "premise" && t.origin !== "play"), rules: (w.rules || []).filter((r) => r.origin !== "play").map((r) => ({ ...r, known: r.common ?? r.known })), abilities: (w.abilities || []).filter((a) => a.origin !== "play").map((a) => ({ ...a, known: a.common ?? a.known })) }),
  };
}

/** Reads from the prompts what the stand-in needs to answer plausibly. */
function situation(system, prompt) {
  const entries = [...system.matchAll(/^### ([a-z0-9-]+) · (.+?) \((.+?)\) \[(.+?)\]$/gm)].map((m) => ({ id: m[1], name: m[2], kind: m[3], tag: m[4] }));
  const rules = [...system.matchAll(/^### ([a-z0-9-]+) · (.+?)( \[Grundregel\])? \[(bekannt|der Figur unbekannt)\]/gm)].map((m) => ({ id: m[1], name: m[2], general: !!m[3] }));
  const known = new Set([...prompt.matchAll(/Die Spielfigur kennt jetzt (.+?)(?: \(als|\.$)/gm)].map((m) => m[1]));
  const place = /^Ort: ([a-z0-9-]+) · (.+)$/m.exec(prompt);
  const traits = [...(/^Werte: (.+)$/m.exec(prompt)?.[1] || "").matchAll(/([^;]+?) \(([a-z0-9-]+)\) (-?\d+)/g)].map((m) => ({ name: m[1].trim(), id: m[2], value: Number(m[3]) }));
  const due = [...(prompt.split("Fällig im Kalender")[1]?.split("\n\n")[0] || "").matchAll(/^- ([a-z0-9-]+): (.+?) \[/gm)].map((m) => ({ id: m[1], title: m[2] }));
  const now = prompt.split("\n# Jetzt\n").pop();
  const turn = Number(/^Zug: (\d+)$/m.exec(prompt)?.[1] || 0);
  const signs = [...prompt.matchAll(/^- (s\d+) \(Zug (\d+)/gm)].map((m) => ({ id: m[1], turn: Number(m[2]) }));
  return { entries, rules, known, place: place ? { id: place[1], name: place[2] } : null, traits, due, now, turn, signs };
}

/** The matches the stand-in can start, one for each look of the table. */
function matchFor(has, trait) {
  const add = trait ? [{ label: trait.name, trait: trait.id }] : [];
  if (has("schleuse", "erfolge")) return { text: "Das Rad der Schleuse sitzt fest im Rost. Drei Riegel halten sie, und jeder will einzeln überredet sein.", ask: {
    kind: "match", label: "Die Schleuse öffnen", look: "leiste", stakes: "Der Weg dahinter.", price: "Zeit, und was das Rad dir antut.",
    tracks: [{ id: "erfolge", name: "Riegel offen", max: 3 }, { id: "fehler", name: "Fehlschläge", max: 3 }],
    options: [
      { id: "kraft", label: "Mit Gewalt am Rad", rolls: [{ id: "wurf", label: "Kraft", dice: "1d20", add, target: 11 }] },
      { id: "kopf", label: "Das Räderwerk lesen", note: "schwerer, aber leiser", rolls: [{ id: "wurf", label: "Verstand", dice: "1d20", add, target: 13 }] },
      { id: "lassen", label: "Die Schleuse lassen", end: "gelassen" }],
    after: [{ if: "wurf", track: "erfolge", by: 1, say: "Ein Riegel gibt nach." }, { if: "!wurf", track: "fehler", by: 1, say: "Das Rad schlägt zurück." }],
    ends: [{ if: "erfolge>=3", outcome: "offen" }, { if: "fehler>=3", outcome: "verklemmt" }],
    outcomes: [{ id: "offen", label: "Die Schleuse ist offen" }, { id: "verklemmt", label: "Die Schleuse hat sich verklemmt" }, { id: "gelassen", label: "Du lässt die Schleuse" }] } };
  if (has("tauch", "gas", "stollen")) return { text: "Die Luft im Stollen steht. Jeder Schritt hinein ist einer, den du auch wieder hinaus musst.", ask: {
    kind: "match", label: "Im Stollen", look: "uhr", stakes: "Was weiter hinten liegt.", price: "Deine Luft.", final: "death",
    tracks: [{ id: "luft", name: "Luft", start: 6, max: 6, show: "uhr" }, { id: "funde", name: "Funde" }],
    options: [
      { id: "weiter", label: "Weiter hinein", note: "Jedes Mal wird es schwerer.", rolls: [{ id: "atem", label: "Durchhalten", dice: "1d20", add, target: 6, rise: 3 }],
        then: [{ if: "atem", track: "funde", by: 1, say: "Du findest etwas im Schutt." }, { if: "!atem", track: "luft", by: -2, say: "Du hustest, und die Lampe flackert." }] },
      { id: "um", label: "Umkehren", end: "heil" }],
    after: [{ track: "luft", by: -1 }],
    ends: [{ if: "luft<=0", outcome: "ohne-luft" }],
    outcomes: [{ id: "heil", label: "Du kommst hinaus" }, { id: "ohne-luft", label: "Die Luft ist aufgebraucht" }] } };
  if (has("zweikampf", "ringkampf", "fecht")) return { text: "Er zieht blank und nickt dir zu. Jemand macht Platz.", ask: {
    kind: "match", label: "Zweikampf", look: "duell", stakes: "Wer stehen bleibt.", price: "Blut.", must: true,
    tracks: [{ id: "du", name: "Deine Kraft", start: 8, max: 8 }, { id: "er", name: "Seine Kraft", start: 8, max: 8, by: "world" }],
    set: { deckung: 12, seine: 4 },
    options: [
      { id: "hieb", label: "Zuschlagen", rolls: [{ id: "hieb", label: "Dein Hieb", dice: "1d20", add, target: "deckung" }, { id: "schaden", label: "Dein Schaden", dice: "1d6", when: "hieb" }], then: [{ if: "hieb", track: "er", by: "-schaden", say: "Dein Hieb sitzt." }, { if: "!hieb", say: "Dein Hieb geht ins Leere." }] },
      { id: "lauern", label: "Lauern", note: "Sein Hieb fällt leichter, deiner später schwerer." , then: [{ say: "Du wartest auf die Lücke." }] },
      { id: "aufgeben", label: "Die Waffe senken", end: "aufgegeben" }],
    reply: [{ id: "gegen", label: "Sein Hieb", by: "world", dice: "1d20", add: [{ label: "Übung", value: "seine" }], target: 13 }, { id: "wunde", label: "Sein Schaden", by: "world", dice: "1d6", when: "gegen" }],
    after: [{ if: "gegen", track: "du", by: "-wunde", say: "Seine Klinge findet dich." }],
    ends: [{ if: "er<=0", outcome: "sieg" }, { if: "du<=0", outcome: "niederlage" }, { if: "du<=3", outcome: "angeschlagen", pause: true }],
    outcomes: [{ id: "sieg", label: "Er liegt am Boden" }, { id: "niederlage", label: "Du gehst zu Boden" }, { id: "aufgegeben", label: "Du gibst auf" }, { id: "angeschlagen", label: "Du bist angeschlagen" }] } };
  if (has("kartenpartie", "karten spielen", "poker")) return { text: "Man rückt für dich. Jemand mischt, ohne hinzusehen.", ask: {
    kind: "match", label: "Kartenpartie", look: "karten", stakes: "Der Topf.", price: "Dein Einsatz.", deck: { standard: 32 },
    tracks: [{ id: "gewinn", name: "Dein Gewinn", start: 0, min: -20 }], set: { einsatz: 2 },
    deal: [{ id: "blatt", label: "Dein Blatt", cards: 3, score: "set" }, { id: "gegner", label: "Blatt der Gegenseite", by: "world", cards: 3, score: "set", hidden: true }],
    options: [
      { id: "mit", label: "Mitgehen", note: "Einsatz 2", then: [{ if: "blatt>gegner", track: "gewinn", by: "einsatz", say: "Dein Blatt ist besser." }, { if: "blatt<=gegner", track: "gewinn", by: "-einsatz", say: "Die Gegenseite streicht ein." }] },
      { id: "hoch", label: "Erhöhen", ask: { label: "Um wie viel?", min: 1, max: 6 }, then: [{ if: "blatt>gegner", track: "gewinn", by: "zahl", say: "Du gewinnst den erhöhten Topf." }, { if: "blatt<=gegner", track: "gewinn", by: "-zahl", say: "Das war teuer." }] },
      { id: "passen", label: "Passen", then: [{ say: "Du legst das Blatt weg." }] },
      { id: "aus", label: "Vom Tisch aufstehen", end: "aufgestanden" }],
    ends: [{ if: "runde>=6", outcome: "schluss" }],
    outcomes: [{ id: "schluss", label: "Die Partie ist aus" }, { id: "aufgestanden", label: "Du stehst vom Tisch auf" }] } };
  if (has("versteiger", "auktion")) return { text: "«Wer bietet?» Der Hammer liegt schon bereit.", ask: {
    kind: "match", label: "Versteigerung", look: "gebot", stakes: "Das Stück.", price: "Was du bietest.",
    set: { grenze: { value: 9, hidden: true, label: "Grenze der Gegenseite" } },
    tracks: [{ id: "gebot", name: "Höchstes Gebot", start: 4 }],
    options: [
      { id: "bieten", label: "Überbieten", note: "ein Schritt höher", then: [{ track: "gebot", by: 1 }, { if: "gebot>=grenze", end: "zuschlag" }, { track: "gebot", by: 1, say: "Die Gegenseite überbietet." }] },
      { id: "aus", label: "Aussteigen", end: "ausgestiegen" }],
    outcomes: [{ id: "zuschlag", label: "Der Zuschlag geht an dich" }, { id: "ausgestiegen", label: "Du steigst aus" }] } };
  if (has("verfolg", "wettlauf")) return { text: "Er rennt, bevor du etwas sagen kannst. Die Gasse ist lang.", ask: {
    kind: "match", label: "Verfolgung", look: "strecke", stakes: "Ihn einholen.", price: "Atem.",
    tracks: [{ id: "du", name: "Du", max: 6, show: "strecke" }, { id: "er", name: "Der Flüchtige", start: 2, max: 6, by: "world", show: "strecke" }],
    options: [
      { id: "rennen", label: "Rennen", rolls: [{ id: "lauf", label: "Dein Lauf", dice: "1d6" }], then: [{ track: "du", by: "lauf" }] },
      { id: "abkuerzen", label: "Abkürzen", note: "gewagt", rolls: [{ id: "sprung", label: "Über die Mauer", dice: "1d20", add, target: 12 }], then: [{ if: "sprung", track: "du", by: 3, say: "Du kommst vor ihm heraus." }, { if: "!sprung", say: "Du bleibst hängen." }] },
      { id: "lassen", label: "Ihn laufen lassen", end: "entkommen" }],
    reply: [{ id: "flucht", label: "Sein Lauf", by: "world", dice: "1d4" }],
    after: [{ track: "er", by: "flucht" }],
    ends: [{ if: "du>=er", outcome: "eingeholt" }, { if: "er>=6", outcome: "entkommen" }],
    outcomes: [{ id: "eingeholt", label: "Du holst ihn ein" }, { id: "entkommen", label: "Er entkommt" }] } };
  if (has("verhandl", "überzeug")) return { text: "Sie verschränkt die Arme. «Dann überzeug mich.»", ask: {
    kind: "match", label: "Verhandlung", look: "waage", stakes: "Ihr Wort.", price: "Deines.",
    tracks: [{ id: "dafuer", name: "Für dich", start: 1 }, { id: "dagegen", name: "Gegen dich", start: 2, by: "world" }],
    options: [
      { id: "gruende", label: "Gründe nennen", rolls: [{ id: "wurf", label: "Überzeugen", dice: "1d20", add, target: 11 }], then: [{ if: "wurf", track: "dafuer", by: 1, say: "Sie nickt langsam." }, { if: "!wurf", track: "dagegen", by: 1, say: "Sie schüttelt den Kopf." }] },
      { id: "druck", label: "Druck machen", note: "wirkt doppelt, in beide Richtungen", rolls: [{ id: "wurf", label: "Einschüchtern", dice: "1d20", add, target: 14 }], then: [{ if: "wurf", track: "dafuer", by: 2, say: "Sie weicht zurück." }, { if: "!wurf", track: "dagegen", by: 2, say: "Jetzt ist sie wütend." }] },
      { id: "gehen", label: "Das Gespräch beenden", end: "abgebrochen" }],
    ends: [{ if: "dafuer>=4", outcome: "einig" }, { if: "dagegen>=5", outcome: "abgelehnt" }],
    outcomes: [{ id: "einig", label: "Ihr werdet euch einig" }, { id: "abgelehnt", label: "Sie lehnt ab" }, { id: "abgebrochen", label: "Du brichst ab" }] } };
  if (has("kerze", "ritual")) return { text: "Die Kerze ist halb herunter. Solange sie brennt, hört dich, was du rufst.", ask: {
    kind: "choose", prompt: "Was tust du, solange sie brennt?", look: "kerze", tracks: [{ name: "Kerze", value: 3, max: 8, show: "uhr" }, ...(trait ? [{ trait: trait.id }] : [])],
    options: [{ id: "rufen", label: "Rufen" }, { id: "lesen", label: "Weiterlesen" }, { id: "loeschen", label: "Die Kerze löschen" }] } };
  return null;
}

function step(system, prompt) {
  const s = situation(system, prompt);
  const general = s.rules.find((r) => r.general) || s.rules[0];
  const trait = s.traits[0];
  const fresh = s.entries.filter((e) => !e.tag.startsWith("bekannt") && e.tag !== "versiegelt" && !s.known.has(e.name));
  const next = fresh[Math.floor(Math.random() * fresh.length)];
  const here = s.place ? `[[${s.place.id}|${s.place.name}]]` : "dem Ort, an dem du stehst";
  const out = ({ ruling = { kind: "plain" }, text, effects = [], ask, options }) =>
    [`@ruling ${line(ruling)}`, "@text", text, "@effects", ...effects.map(line), ...(ask ? [`@ask ${line(ask)}`] : []), ...(options ? [`@options ${line(options)}`] : [])].join("\n");
  const options = ["Mich umsehen", "Etwas wagen (würfeln)", "Warten"];

  if (/^Ein neues Spiel beginnt\./.test(s.now)) {
    const start = /"op":"move","to":"…"/.test(s.now) && s.place ? s.place : s.entries.find((e) => !/versiegelt/.test(e.tag));
    return out({
      text: `Du kommst an. Vor dir liegt ${start ? `[[${start.id}|ein Ort, den du noch nicht kennst]]` : "ein Ort, den du noch nicht kennst"}. Die Luft riecht nach Regen, und irgendwo schlägt eine Tür.\n\nDies ist die Vorschau: Ein Ersatz-Erzähler antwortet, ohne Claude zu fragen. Was er sagt, ist Platzhalter.`,
      effects: [
        { op: "fact", entry: "figur", text: "Du bist eben erst angekommen." },
        { op: "entry", name: "Reisetasche", kind: s.entries.find((e) => /Ding|Stück|Gegenstand/i.test(e.kind))?.kind || s.entries[0]?.kind, summary: "Was du mitgebracht hast." },
        { op: "hold", entry: "reisetasche", holder: "figur" },
        ...(start ? [{ op: "move", to: start.id }] : []),
        { op: "time", minutes: 0, now: "früher Morgen" },
      ],
      options,
    });
  }
  if (/^Die Zeit ist fortgeschritten/.test(s.now)) {
    return out({
      text: `Die Zeit vergeht, ohne dass du viel davon merkst. Als du wieder aufsiehst, hat sich an ${here} das Licht geändert.${s.due.length ? ` Man spricht von: ${s.due.map((d) => d.title).join(", ")}.` : ""}`,
      effects: [...s.due.map((d) => ({ op: "event", id: d.id, done: true, text: "Es ist geschehen, wie es angekündigt war.", known: true })), { op: "time", minutes: 0, now: "ein neuer Morgen" }],
      options,
    });
  }
  // One round of a fight in one answer: what the rolls gave, what it cost, and the next round's question.
  const round = () => ({
    kind: "choose", rule: general?.id, label: "Handgemenge", prompt: "Was tust du in dieser Runde?",
    options: [
      { id: "hieb", label: "Zuschlagen", note: "Trifft er zurück, geht es an dich.", final: "death", rolls: [
        { id: "hieb", label: "Dein Hieb", dice: "1d20", add: trait ? [{ label: trait.name, trait: trait.id }] : [], target: 12 },
        { label: "Dein Schaden", dice: "1d8", when: "hieb" },
        { id: "gegen", label: "Sein Hieb", by: "world", dice: "1d20", add: [{ label: "Übung", value: 3 }], target: 13 },
        { label: "Sein Schaden", by: "world", dice: "1d6", when: "gegen" }] },
      { id: "weichen", label: "Zurückweichen", note: "Du gibst den Platz auf." },
    ],
  });
  // A match the program played out: told in one go at its end, or briefly where it halts.
  if (/^Die Partie «[^»]+» hält nach Runde/.test(s.now)) return out({ text: "Einen Atemzug lang steht alles still. Dann geht es weiter.", effects: [{ op: "time", minutes: 1 }], ask: { again: true } });
  if (/^Die Partie «/.test(s.now)) {
    const how = /Ausgang: (.+?)\.$/m.exec(s.now)?.[1] || "Es ist vorbei";
    return out({ ruling: { kind: "rule", rule: general?.id }, text: `${how}. Es ist still danach, wie immer, wenn etwas entschieden ist. Was es gekostet hat, merkst du erst jetzt.`, effects: [{ op: "time", minutes: 20 }], options });
  }
  if (/^Ergebnis am Spieltisch/.test(s.now) && /Handgemenge/.test(s.now)) {
    if (/gewählt: Zurückweichen/.test(s.now)) return out({ text: "Du gibst Raum, Schritt um Schritt, bis nichts mehr zwischen euch ist als Abstand. Er setzt nicht nach.", effects: [{ op: "time", minutes: 40 }], options });
    const hit = /Dein Hieb: [^;]*→ erreicht/.test(s.now);
    const hurt = Number(/Sein Schaden \(Gegenseite\): [^;=]*= (\d+)/.exec(s.now)?.[1] || 0);
    const left = trait ? trait.value - hurt : 1;
    const text = `${hit ? "Dein Hieb sitzt; er taumelt gegen die Wand." : "Du schlägst ins Leere."} ${hurt ? "Sein Gegenschlag trifft dich, und dir bleibt die Luft weg." : "Sein Gegenschlag geht an dir vorbei."}`;
    if (trait && hurt && left <= 0) return out({ ruling: { kind: "rule", rule: general?.id, end: "death" }, text: `${text} Du gehst zu Boden und stehst nicht mehr auf.`, effects: [{ op: "value", trait: trait.id, by: -hurt, why: "der Gegenschlag" }, { op: "time", minutes: 2 }, { op: "end", kind: "death", text: "Hier endet diese Geschichte. Die Welt geht weiter, ohne dich.", cause: "Du hast dich auf ein Handgemenge eingelassen, das du nicht gewinnen konntest.", missed: ["Du hättest zurückweichen können, solange der Weg frei war."] }] });
    return out({ ruling: { kind: "rule", rule: general?.id }, text, effects: [...(trait && hurt ? [{ op: "value", trait: trait.id, by: -hurt, why: "der Gegenschlag" }] : []), { op: "time", minutes: 2 }], ask: round() });
  }
  if (/^Ergebnis am Spieltisch/.test(s.now)) {
    const missed = /nicht erreicht|verfehlt|darunter|unterlegen/.test(s.now);
    return out({
      ruling: { kind: "rule", rule: general?.id },
      text: missed ? "Es geht daneben. Du spürst es, bevor du es siehst, und es kostet dich etwas." : "Es gelingt. Nicht elegant, aber es gelingt, und niemand hat etwas dagegen einzuwenden.",
      effects: [...(missed && trait ? [{ op: "value", trait: trait.id, by: -1, why: "der misslungene Versuch" }, { op: "state", name: "Aus dem Tritt", text: "Du bist verunsichert.", effect: "Der nächste Versuch fällt schwerer.", until: "eine Rast", tone: "harm", grade: 1 }] : []), { op: "time", minutes: 40 }],
      options,
    });
  }
  // A journey chosen on the map: told in one answer, the way's time passes, the figure arrives.
  const journey = /^Das ist (eine Reise|ein kurzer Gang), von der Karte aus gewählt: von (\S+) nach (\S+)\./m.exec(s.now);
  if (journey) {
    const minutes = Number(/"op":"time","minutes":(\d+)/.exec(s.now)?.[1]) || (journey[1] === "ein kurzer Gang" ? 5 : 180);
    const fresh = /trägst den Weg danach ein/.test(s.now) ? [{ op: "tie", a: /"a":"([^"]+)","b":"([^"]+)","sort":"way"/.exec(s.now)?.[1], b: /"a":"([^"]+)","b":"([^"]+)","sort":"way"/.exec(s.now)?.[2], sort: "way", lasts: "3 Stunden", text: "ein Fussweg" }] : [];
    return out({ text: journey[1] === "ein kurzer Gang" ? "Ein paar Schritte, eine Tür, dann bist du dort." : "Du brichst auf. Der Weg zieht sich, erst zwischen Häusern, dann offen. Unterwegs begegnet dir niemand, der dich aufhält. Als du ankommst, steht das Licht anders.", effects: [{ op: "time", minutes }, { op: "move", to: journey[3] }, ...fresh], options });
  }
  if (/tritt zurück/.test(s.now)) return out({ text: "Du lässt es bleiben. Die Gelegenheit ist nicht verloren, aber sie wartet auch nicht ewig.", effects: [{ op: "time", minutes: 2 }], options });

  const said = (/„([\s\S]*)“/.exec(s.now)?.[1] || "").toLowerCase();
  const has = (...words) => words.some((w) => said.includes(w));
  if (has("plötzlich", "finde ich")) return out({ ruling: { kind: "not-yours" }, text: "Was dort liegt oder geschieht, bestimmst nicht du. Du kannst nachsehen, suchen oder jemanden fragen." });
  if (has("unmöglich", "flieg")) return out({ ruling: { kind: "no" }, text: "Das geht in dieser Welt nicht. Du kannst es auf einem anderen Weg versuchen." });
  // A question that was left open and only a small thing in between: the same question again.
  if (/stelle dieselbe Frage wieder/.test(s.now) && has("kurz", "blick", "frage nach", "schaue")) return out({ text: "Du nimmst dir den Augenblick. Viel Neues zeigt er dir nicht, aber die Frage ist dieselbe geblieben.", effects: [{ op: "time", minutes: 1 }], ask: { again: true } });
  const match = matchFor(has, trait);
  if (match) return out({ ruling: { kind: "rule", rule: general?.id }, text: match.text, effects: [{ op: "time", minutes: 2 }], ask: match.ask });
  if (has("duell", "wettkampf", "erfind") && !s.rules.some((r) => r.id === "kraeftemessen") && !prompt.includes("kraeftemessen")) return `@ruling ${line({ kind: "invent", need: "Ein Kräftemessen zwischen zwei Leuten, in Runden." })}`;
  if (has("duell", "wettkampf", "erfind")) return out({ ruling: { kind: "rule", rule: "kraeftemessen" }, text: "Ihr stellt euch gegenüber. Jemand zählt an.", effects: [{ op: "time", minutes: 40 }], ask: { kind: "roll", rule: "kraeftemessen", label: "Erste Runde", stakes: "Du gehst in Führung.", price: "Der andere geht in Führung.", rolls: [{ label: "Du", dice: "1d6", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }, { label: "Gegenüber", dice: "1d6", add: [{ label: "Können", value: 1 }] }] } });
  if (has("vorteil")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Die Lage ist günstig. Du nimmst dir die Zeit, es richtig anzusetzen.", effects: [{ op: "time", minutes: 2 }], ask: { kind: "roll", rule: general?.id, label: "Mit Vorteil", stakes: "Es gelingt sauber.", price: "Es kostet dich Zeit.", optional: true, rolls: [{ label: "Du", dice: "2d20", keep: "high", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }], target: 12 } });
  if (has("w20")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Das ist nicht sicher. Du misst die Entfernung mit den Augen.", effects: [{ op: "time", minutes: 2 }], ask: { kind: "roll", rule: general?.id, label: "Probe", stakes: "Es gelingt.", price: "Es misslingt, und jemand merkt es.", optional: true, rolls: [{ label: "Du", dice: "1d20", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }], target: 12 } });
  if (has("würfel", "wage", "kletter", "schleich")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Das ist ein Wagnis. Noch hast du nichts angerührt.", effects: [{ op: "time", minutes: 2 }], ask: { kind: "roll", rule: general?.id, label: "Das Wagnis", stakes: "Du kommst unbemerkt durch.", price: "Man sieht dich, und es kostet dich etwas.", optional: true, rolls: [{ label: "Du", dice: "2d6", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }], target: 8 } });
  if (has("karte", "zieh")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Jemand hält dir einen Stapel hin. „Zieh.“", effects: [{ op: "time", minutes: 2 }], ask: { kind: "roll", by: "world", label: "Vom Stapel", rolls: [{ label: "Gezogen", draw: ["Sturm", "Flaute", "Rückenwind", "Nebel", "Klare Sicht"], count: 2 }] } });
  if (has("wähl", "entscheid")) return out({ text: "Drei Wege liegen vor dir, und für alle drei reicht die Zeit nicht.", effects: [{ op: "time", minutes: 2 }], ask: { kind: "choose", prompt: "Welchen Weg nimmst du?", options: [{ id: "a", label: "Den kurzen", note: "schnell, aber man sieht dich" }, { id: "b", label: "Den langen", note: "kostet Zeit" }, { id: "c", label: "Keinen", note: "du bleibst, wo du bist" }] } });
  if (has("biet", "feilsch")) return out({ text: "„Was ist es dir wert?“ Die Frage kommt ohne Lächeln.", effects: [{ op: "time", minutes: 2 }], ask: { kind: "number", prompt: "Wie viel bietest du?", min: 0, max: Math.max(1, trait?.value ?? 5), hidden: { label: "Die Forderung", value: 2 } } });
  if (has("vergleich")) return out({ text: "Hier entscheidet kein Glück, nur wer mehr mitbringt.", effects: [{ op: "time", minutes: 2 }], ask: { kind: "compare", label: "Kräfte messen", left: trait ? { label: trait.name, trait: trait.id } : { label: "Du", value: 2 }, right: { label: "Schwelle", value: 3 } } });
  if (has("verlern")) return out({ text: "Du versuchst es noch einmal, aber die Hände wissen es nicht mehr.", effects: [{ op: "ability-end", ability: "ruhige-hand", why: "aus der Übung" }, { op: "time", minutes: 40 }], options });
  if (has("lern")) return out({ text: "Jemand zeigt dir den Griff, dreimal, ohne ein Wort. Beim vierten Mal sitzt er.", effects: [
    { op: "ability", name: "Ruhige Hand", mode: "active", when: "vor einem Wagnis", text: "Du sammelst dich: Dein nächster Wurf zählt mit Vorteil.", uses: { max: 2, per: "kommt nach einer Rast zurück" }, why: "abgeschaut" },
    { op: "ability", name: "Dickes Fell", mode: "passive", when: "immer", text: "Spott und Drohungen prallen an dir ab; wer dich einschüchtern will, hat Nachteil.", price: "Du merkst auch Freundlichkeit später als andere." },
    { op: "time", minutes: 40 }], options: ["Ruhige Hand einsetzen", "Mich erholen", "Warten"] });
  if (has("einsetz")) return out({ text: "Du atmest aus, bis nichts mehr zittert.", effects: [{ op: "use", ability: "ruhige-hand" }, { op: "state", name: "Gesammelt", text: "Für einen Augenblick ist alles ruhig.", effect: "Vorteil beim nächsten Wagnis.", until: "das nächste Wagnis", tone: "help", grade: 1 }, { op: "time", minutes: 2 }], options });
  if (has("erhol")) return out({ text: "Du setzt dich, bis die Schultern sinken.", effects: [{ op: "ability", ability: "ruhige-hand", uses: { left: 2 } }, { op: "time", minutes: 40 }], options });
  if (has("verletz")) return out({ text: "Du rutschst ab. Der Schmerz kommt erst nach einem Atemzug.", effects: [{ op: "state", name: "Geprellte Schulter", text: "Der Arm lässt sich kaum heben.", effect: "Nachteil bei allem, was Kraft braucht.", until: "zwei Tage Ruhe oder eine kundige Hand", tone: "harm", grade: 2 }, { op: "time", minutes: 40 }], options });
  if (has("segen")) return out({ text: "Jemand legt dir die Hand auf den Arm und sagt ein Wort, das du nicht kennst. Dir wird leichter.", effects: [{ op: "state", name: "Guter Zuspruch", text: "Du gehst aufrechter.", effect: "Vorteil beim nächsten Wagnis.", until: "das nächste Wagnis", tone: "help", grade: 1 }, { op: "time", minutes: 40 }], options });
  if (has("wart", "schlaf")) return out({ text: "Du wartest. Es wird still, dann wieder laut, dann ist es vorbei.", effects: [{ op: "time", segments: 6, now: "viel später" }] });
  if (has("szene")) return out({ text: "Hier gibt es nichts mehr zu tun. Du gehst.", effects: [{ op: "time", minutes: 40 }, { op: "scene-end", summary: `Die Figur hat sich an ${here} umgesehen und ist weitergezogen.` }], options });
  if (has("kampf", "angriff", "greife an", "prügel")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Er stellt sich dir in den Weg, die Fäuste schon oben. Hinter dir ist die Tür noch offen.", effects: [{ op: "time", minutes: 2 }], ask: round() });
  if (has("vorzeichen", "spur", "warnung")) return out({ text: "Am Rand des Wegs liegen drei tote Krähen, in einer Reihe, als hätte sie jemand hingelegt. Der Boden dahinter ist dunkler als der davor.", effects: [{ op: "sign", text: "Drei tote Krähen lagen in einer Reihe vor dem dunklen Boden.", threat: "death" }, { op: "time", minutes: 2 }], options: ["Über den dunklen Boden gehen", "Einen anderen Weg suchen", "Warten"] });
  if (has("abgrund", "spring", "dunklen boden")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Vor dir fällt der Boden ab. Drüben ist Halt, aber es ist weit, und unten hört man nichts aufschlagen.", effects: [{ op: "time", minutes: 2 }], ask: { kind: "roll", rule: general?.id, label: "Der Sprung", stakes: "Du bist drüben.", price: "Du fällst.", final: "death", optional: true, rolls: [{ label: "Du", dice: "2d6", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }], target: 9 } });
  if (has("sterb")) {
    // Held back once: the unforeseen comes as harm first.
    if (/zurückgehalten/.test(s.now)) return out({ text: "Etwas reisst dich von den Füssen. Als du wieder Luft bekommst, liegst du auf der Seite, und dein Arm gehorcht dir nicht.", effects: [{ op: "state", name: "Gebrochener Arm", text: "Der Arm hängt herab.", effect: "Nachteil bei allem, was zwei Hände braucht.", until: "eine kundige Hand und viele Tage", tone: "harm", grade: 3 }, { op: "sign", text: "Der Boden hier trägt nicht; er hat dich einmal fast verschluckt.", threat: "death" }, { op: "time", minutes: 40 }], options });
    const seen = s.signs.filter((x) => x.turn < s.turn).map((x) => x.id);
    return out({ ruling: { kind: "plain", end: "death" }, text: "Es geht schneller, als du gedacht hast.", effects: [{ op: "end", kind: "death", text: "Hier endet diese Geschichte. Die Welt geht weiter, ohne dich.", cause: "Du bist weitergegangen, wo der Boden nicht trug.", signs: seen, missed: seen.length ? ["Du hast nicht geprüft, was die Krähen getötet hat."] : [] }] });
  }
  if (has("aufgeb")) return out({ text: "Du packst zusammen.", effects: [{ op: "end", kind: "leave", text: "Du gehst fort und siehst dich nicht um." }] });
  return out({
    text: next
      ? `Du siehst dich an ${here} um. Dabei fällt dir etwas auf: [[${next.id}|${/Person|Leute|Pächter|Mensch|Wesen/i.test(next.kind) ? "jemand, den du nicht kennst" : next.name}]].`
      : `Du siehst dich an ${here} um. Es ist alles, wie es war.`,
    effects: [{ op: "time", minutes: 40 }],
    options,
  });
}

function sheet(prompt) {
  const traits = [...prompt.matchAll(/^- ([a-z0-9-]+) · (.+?) \((?!merkmal)[^)]*Start -?\d+\)/gm)].map((m) => ({ id: m[1], name: m[2] }));
  const [a, b, c] = traits;
  return line({
    intro: "Ein paar Dinge über dich, bevor es losgeht. Du kannst jede Frage offen lassen.",
    questions: [
      ...(a && b ? [{ id: "frueher", kind: "choose", prompt: "Was hast du bisher gemacht?", options: [{ id: "hand", label: "Mit den Händen gearbeitet", note: `${a.name} steigt, ${b.name} sinkt.`, effects: [{ trait: a.id, by: 1 }, { trait: b.id, by: -1 }] }, { id: "kopf", label: "Mit dem Kopf gearbeitet", note: `${b.name} steigt, ${a.name} sinkt.`, effects: [{ trait: b.id, by: 1 }, { trait: a.id, by: -1 }] }, { id: "nichts", label: "Mich durchgeschlagen", note: "Nichts ändert sich.", effects: [] }] }] : []),
      ...(a && b && c ? [{ id: "koennen", kind: "points", prompt: "Worin bist du besser als andere?", budget: 3, max: 2, traits: [a.id, b.id, c.id] }] : []),
      { id: "grund", kind: "text", prompt: "Warum bist du hier?", hint: "Weil mir jemand etwas schuldet." },
    ],
  });
}

/** What lies beyond: one made-up place per request, numbered so that each is new. */
function ahead(system, prompt) {
  const s = situation(system, prompt);
  const place = s.entries.find((e) => /place|ort|stelle|gelass|parzelle|revier|flecken/i.test(e.kind)) || s.entries[0];
  const n = (prompt.match(/Vorausgeschrieben \(gilt ab jetzt/g) || []).length + 1;
  return [
    line({ type: "entry", name: `Der Seitenweg ${n}`, kind: place?.kind, summary: "Ein Weg, den noch niemand erwähnt hat.", known: false, facts: [{ text: "Er führt weiter, als man von hier aus sieht.", status: "fixed", known: false }, { text: "Wer ihn zuletzt gegangen ist, steht nicht fest.", status: "open", known: false }] }),
    line({ type: "event", when: 99, title: `Etwas kommt den Seitenweg ${n} herauf`, text: "Niemand hat es bestellt.", status: "scheduled", known: false }),
  ].join("\n");
}

const NEW_RULE = line({
  traits: [{ id: "ausdauer", name: "Ausdauer", form: "stufe", min: 0, max: 5, start: 2, who: "alle, die sich messen", text: "Wie lange jemand durchhält." }],
  rule: { id: "kraeftemessen", name: "Kräftemessen", when: "Wenn zwei sich offen messen.", uses: ["ausdauer"], how: "In Runden: Beide würfeln 1W6 und zählen ihr Können dazu; wer höher liegt, gewinnt die Runde. Wer zuerst zwei Runden hat, gewinnt.", outcomes: ["Sieg: Der andere schuldet dir etwas.", "Niederlage: Du schuldest dem anderen etwas."], look: "duell" },
});

/**
 * `replay` is a saved world (all of it); a new world is written by reading it back.
 * `pace` is the pause between pieces of an answer, in milliseconds.
 */
/**
 * Stands in for the builder when an older world is brought up to date: places the places it finds in the
 * first of them, puts the people there, and joins the first few. Enough to see the page take it in.
 */
function upgradeAnswer(prompt) {
  const heads = [...prompt.matchAll(/^### ([a-z0-9-]+) · (.+?) \((Ort|Person|Gruppe|Ding)\)/gm)].map((m) => ({ id: m[1], name: m[2], form: m[3] }));
  const of = (form) => heads.filter((x) => x.form === form);
  const places = of("Ort"), people = of("Person"), groups = of("Gruppe");
  const out = [];
  places.forEach((p, i) => out.push({ type: "place", id: p.id, size: i === 0 ? "gegend" : "ort", ...(i > 0 ? { in: places[0].id } : {}) }));
  people.forEach((p, i) => places.length && out.push({ type: "where", id: p.id, at: places[Math.min(i, places.length - 1)].id, known: true }));
  people.slice(0, 6).forEach((p) => out.push({ type: "props", id: p.id, props: [{ name: "Erscheinung", text: "wie beschrieben (Vorschau)", known: true }] }));
  if (places.length > 2) out.push({ type: "tie", sort: "way", a: places[1].id, b: places[2].id, lasts: "2 Stunden", known: true, common: true });
  if (people.length > 1) out.push({ type: "tie", sort: "stance", a: people[0].id, b: people[1].id, level: 1, text: "kennen sich lange (Vorschau)", known: true, common: true });
  if (people.length && groups.length) out.push({ type: "tie", sort: "member", a: people[0].id, b: groups[0].id, role: "Mitglied", known: true, common: true });
  for (const [, id] of prompt.matchAll(/^6\. .*?: (.+)$/gm)) for (const part of id.split(", ")) out.push({ type: "trait", id: part.split(" ")[0], group: "Eigenschaften", base: null });
  return out.map((o) => JSON.stringify(o)).join("\n");
}

/** A commission written from what the player typed: enough to see the page work, and that a second draft differs. */
function draft(prompt) {
  const typed = /## Was die Spielerin geschrieben hat\n([\s\S]*?)\n\n## /.exec(prompt)?.[1].trim() || "(nichts)";
  const set = (/## Was sie eingestellt hat\n([\s\S]*?)\n\n## /.exec(prompt)?.[1] || "").split("\n").filter((l) => l.startsWith("- ") && !l.startsWith("- Regelbasis") && !l.startsWith("- Führung")).map((l) => l.slice(2));
  const again = prompt.includes("## Dein bisheriger Auftrag");
  const note = /## Was die Spielerin daran anders haben will\n(.*)/.exec(prompt)?.[1] || "";
  return [
    `Welt: ${again ? "Ein Hochtal" : "Eine Küste"} am Rand des Bekannten, klein genug, um sie in drei Tagen zu durchqueren. ${typed === "(nichts)" ? "Die Spielerin hat nichts vorgegeben." : `Ausgangspunkt ist ihr Wunsch: „${typed.slice(0, 200)}“.`}`,
    "Stimmung: Ruhig und etwas rau. Erzählt wird knapp, mit Blick auf Handwerk und Wetter.",
    "Worum es geht: Um etwas, das fehlt, und um die Frage, wer davon wusste. Gespräche und Erkunden kommen oft vor, Kämpfe selten.",
    ...(set.length ? [`Vorgaben: ${set.join("; ")}.`] : []),
    ...(again && note && !note.startsWith("(") ? [`Geändert: ${note}`] : []),
    "Spielfigur: Jemand, der neu ankommt und einen eigenen Grund mitbringt.",
    "Offen bleibt: Was verborgen ist, wer dahintersteckt und wie es ausgeht. Das entscheidet der Weltenbauer.",
  ].join("\n\n");
}

export function createStandin({ replay = null, pace = 20 } = {}) {
  const worldAnswers = replay ? replayAnswers(replay) : null;
  return {
    version: () => "Vorschau (ohne Claude)",
    async ask({ system = "", prompt = "", signal }, onText = () => {}) {
      const task = /^# Aufgabe: (.+)$/m.exec(prompt)?.[1].trim();
      let text;
      if (task === "vorausschreiben") text = ahead(system, prompt);
      else if (task === "der Auftrag für eine neue Welt") text = draft(prompt);
      else if (task === "Fragen zur Spielfigur") text = sheet(prompt);
      else if (task === "ein neues Verfahren mitten im Spiel") text = NEW_RULE;
      else if (task === "Eine bestehende Welt nachführen") text = upgradeAnswer(prompt);
      else if (task) {
        const answer = worldAnswers?.[task.replace(/ \(nochmal\)$/, "")];
        if (!answer) throw Object.assign(new Error("Die Vorschau kann keine neue Welt schreiben: Es fehlt eine gespeicherte Welt zum Nachspielen."), { code: "failed" });
        text = answer();
      } else text = step(system, prompt);
      const size = task && text.length > 4000 ? 400 : 24;
      for (let i = 0; i < text.length; i += size) {
        if (signal?.aborted) throw Object.assign(new Error("Stopped."), { code: "stopped" });
        if (pace) await new Promise((r) => setTimeout(r, pace));
        onText(text.slice(i, i + size));
      }
      return { text, model: "vorschau", viaApiKey: false, limits: null, firstTextMs: pace, totalMs: pace, tokens: { input: 0, cached: 0, output: 0 }, listPriceUsd: 0 };
    },
  };
}
