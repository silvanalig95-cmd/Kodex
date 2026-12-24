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
  const entry = (e) => line({ type: "entry", id: e.aliases?.[0] || e.id, kind: e.kind, name: e.name, summary: e.summary, icon: e.icon || undefined, known: e.common ?? e.known, facts: e.facts.map((f) => ({ text: f.text, status: f.status, known: f.common ?? f.known })) });
  const written = w.entries.filter((e) => !e.unwritten);
  return {
    "die Prämisse": () => line(w.premise),
    "die Wahrheit": () => line({ backstory: w.truth.backstory, secrets: w.truth.secrets, threads: w.threads.map((t) => ({ ...t, known: t.common ?? t.known })) }),
    "Schauplätze und Dinge": () => written.filter((e) => e.stage === "ground").map(entry).join("\n"),
    "Leute und Bünde": () => written.filter((e) => e.stage === "people").map(entry).join("\n"),
    "Kalender und Einstiege": () => [...w.events.map((e) => line({ type: "event", ...e, known: e.common ?? e.known, done: undefined })), ...w.roles.map((r) => line({ type: "role", ...r }))].join("\n"),
    "die Spielweise": () => line({ traits: (w.traits || []).filter((t) => t.origin !== "premise" && t.origin !== "play"), rules: (w.rules || []).filter((r) => r.origin !== "play").map((r) => ({ ...r, known: r.common ?? r.known })) }),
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
  return { entries, rules, known, place: place ? { id: place[1], name: place[2] } : null, traits, due, now };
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
        { op: "time", segments: 0 },
      ],
      options,
    });
  }
  if (/^Die Zeit ist fortgeschritten/.test(s.now)) {
    return out({
      text: `Die Zeit vergeht, ohne dass du viel davon merkst. Als du wieder aufsiehst, hat sich an ${here} das Licht geändert.${s.due.length ? ` Man spricht von: ${s.due.map((d) => d.title).join(", ")}.` : ""}`,
      effects: [...s.due.map((d) => ({ op: "event", id: d.id, done: true, text: "Es ist geschehen, wie es angekündigt war.", known: true })), { op: "time", segments: 0 }],
      options,
    });
  }
  if (/^Ergebnis am Spieltisch/.test(s.now)) {
    const missed = /verfehlt|darunter|unterlegen/.test(s.now);
    return out({
      ruling: { kind: "rule", rule: general?.id },
      text: missed ? "Es geht daneben. Du spürst es, bevor du es siehst, und es kostet dich etwas." : "Es gelingt. Nicht elegant, aber es gelingt, und niemand hat etwas dagegen einzuwenden.",
      effects: [...(missed && trait ? [{ op: "value", trait: trait.id, by: -1, why: "der misslungene Versuch" }, { op: "state", name: "Aus dem Tritt", text: "Du bist verunsichert.", effect: "Der nächste Versuch fällt schwerer.", until: "eine Rast", tone: "harm", grade: 1 }] : []), { op: "time", segments: 1 }],
      options,
    });
  }
  if (/tritt zurück/.test(s.now)) return out({ text: "Du lässt es bleiben. Die Gelegenheit ist nicht verloren, aber sie wartet auch nicht ewig.", effects: [{ op: "time", segments: 0 }], options });

  const said = (/„([\s\S]*)“/.exec(s.now)?.[1] || "").toLowerCase();
  const has = (...words) => words.some((w) => said.includes(w));
  if (has("plötzlich", "finde ich")) return out({ ruling: { kind: "not-yours" }, text: "Was dort liegt oder geschieht, bestimmst nicht du. Du kannst nachsehen, suchen oder jemanden fragen." });
  if (has("unmöglich", "flieg")) return out({ ruling: { kind: "no" }, text: "Das geht in dieser Welt nicht. Du kannst es auf einem anderen Weg versuchen." });
  if (has("duell", "wettkampf", "erfind") && !s.rules.some((r) => r.id === "kraeftemessen") && !prompt.includes("kraeftemessen")) return `@ruling ${line({ kind: "invent", need: "Ein Kräftemessen zwischen zwei Leuten, in Runden." })}`;
  if (has("duell", "wettkampf", "erfind")) return out({ ruling: { kind: "rule", rule: "kraeftemessen" }, text: "Ihr stellt euch gegenüber. Jemand zählt an.", effects: [{ op: "time", segments: 1 }], ask: { kind: "roll", rule: "kraeftemessen", label: "Erste Runde", stakes: "Du gehst in Führung.", price: "Der andere geht in Führung.", rolls: [{ label: "Du", dice: "1d6", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }, { label: "Gegenüber", dice: "1d6", add: [{ label: "Können", value: 1 }] }] } });
  if (has("vorteil")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Die Lage ist günstig. Du nimmst dir die Zeit, es richtig anzusetzen.", effects: [{ op: "time", segments: 0 }], ask: { kind: "roll", rule: general?.id, label: "Mit Vorteil", stakes: "Es gelingt sauber.", price: "Es kostet dich Zeit.", optional: true, rolls: [{ label: "Du", dice: "2d20", keep: "high", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }], target: 12 } });
  if (has("w20")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Das ist nicht sicher. Du misst die Entfernung mit den Augen.", effects: [{ op: "time", segments: 0 }], ask: { kind: "roll", rule: general?.id, label: "Probe", stakes: "Es gelingt.", price: "Es misslingt, und jemand merkt es.", optional: true, rolls: [{ label: "Du", dice: "1d20", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }], target: 12 } });
  if (has("würfel", "wage", "kletter", "schleich")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Das ist ein Wagnis. Noch hast du nichts angerührt.", effects: [{ op: "time", segments: 0 }], ask: { kind: "roll", rule: general?.id, label: "Das Wagnis", stakes: "Du kommst unbemerkt durch.", price: "Man sieht dich, und es kostet dich etwas.", optional: true, rolls: [{ label: "Du", dice: "2d6", add: trait ? [{ label: trait.name, trait: trait.id }] : [] }], target: 8 } });
  if (has("karte", "zieh")) return out({ ruling: { kind: "rule", rule: general?.id }, text: "Jemand hält dir einen Stapel hin. „Zieh.“", effects: [{ op: "time", segments: 0 }], ask: { kind: "roll", by: "world", label: "Vom Stapel", rolls: [{ label: "Gezogen", draw: ["Sturm", "Flaute", "Rückenwind", "Nebel", "Klare Sicht"], count: 2 }] } });
  if (has("wähl", "entscheid")) return out({ text: "Drei Wege liegen vor dir, und für alle drei reicht die Zeit nicht.", effects: [{ op: "time", segments: 0 }], ask: { kind: "choose", prompt: "Welchen Weg nimmst du?", options: [{ id: "a", label: "Den kurzen", note: "schnell, aber man sieht dich" }, { id: "b", label: "Den langen", note: "kostet Zeit" }, { id: "c", label: "Keinen", note: "du bleibst, wo du bist" }] } });
  if (has("biet", "feilsch")) return out({ text: "„Was ist es dir wert?“ Die Frage kommt ohne Lächeln.", effects: [{ op: "time", segments: 0 }], ask: { kind: "number", prompt: "Wie viel bietest du?", min: 0, max: Math.max(1, trait?.value ?? 5), hidden: { label: "Die Forderung", value: 2 } } });
  if (has("vergleich")) return out({ text: "Hier entscheidet kein Glück, nur wer mehr mitbringt.", effects: [{ op: "time", segments: 0 }], ask: { kind: "compare", label: "Kräfte messen", left: trait ? { label: trait.name, trait: trait.id } : { label: "Du", value: 2 }, right: { label: "Schwelle", value: 3 } } });
  if (has("verlern")) return out({ text: "Du versuchst es noch einmal, aber die Hände wissen es nicht mehr.", effects: [{ op: "ability-end", ability: "ruhige-hand", why: "aus der Übung" }, { op: "time", segments: 1 }], options: STOCK });
  if (has("lern")) return out({ text: "Jemand zeigt dir den Griff, dreimal, ohne ein Wort. Beim vierten Mal sitzt er.", effects: [
    { op: "ability", name: "Ruhige Hand", mode: "active", when: "vor einem Wagnis", text: "Du sammelst dich: Dein nächster Wurf zählt mit Vorteil.", uses: { max: 2, per: "kommt nach einer Rast zurück" }, why: "abgeschaut" },
    { op: "ability", name: "Dickes Fell", mode: "passive", when: "immer", text: "Spott und Drohungen prallen an dir ab; wer dich einschüchtern will, hat Nachteil.", price: "Du merkst auch Freundlichkeit später als andere." },
    { op: "time", segments: 1 }], options: ["Ruhige Hand einsetzen", "Mich erholen", "Warten"] });
  if (has("einsetz")) return out({ text: "Du atmest aus, bis nichts mehr zittert.", effects: [{ op: "use", ability: "ruhige-hand" }, { op: "state", name: "Gesammelt", text: "Für einen Augenblick ist alles ruhig.", effect: "Vorteil beim nächsten Wagnis.", until: "das nächste Wagnis", tone: "help", grade: 1 }, { op: "time", segments: 0 }], options: STOCK });
  if (has("erhol")) return out({ text: "Du setzt dich, bis die Schultern sinken.", effects: [{ op: "ability", ability: "ruhige-hand", uses: { left: 2 } }, { op: "time", segments: 1 }], options: STOCK });
  if (has("verletz")) return out({ text: "Du rutschst ab. Der Schmerz kommt erst nach einem Atemzug.", effects: [{ op: "state", name: "Geprellte Schulter", text: "Der Arm lässt sich kaum heben.", effect: "Nachteil bei allem, was Kraft braucht.", until: "zwei Tage Ruhe oder eine kundige Hand", tone: "harm", grade: 2 }, { op: "time", segments: 1 }], options });
  if (has("segen")) return out({ text: "Jemand legt dir die Hand auf den Arm und sagt ein Wort, das du nicht kennst. Dir wird leichter.", effects: [{ op: "state", name: "Guter Zuspruch", text: "Du gehst aufrechter.", effect: "Vorteil beim nächsten Wagnis.", until: "das nächste Wagnis", tone: "help", grade: 1 }, { op: "time", segments: 1 }], options });
  if (has("wart", "schlaf")) return out({ text: "Du wartest. Es wird still, dann wieder laut, dann ist es vorbei.", effects: [{ op: "time", segments: 6 }] });
  if (has("szene")) return out({ text: "Hier gibt es nichts mehr zu tun. Du gehst.", effects: [{ op: "time", segments: 1 }, { op: "scene-end", summary: `Die Figur hat sich an ${here} umgesehen und ist weitergezogen.` }], options });
  if (has("sterb")) return out({ text: "Es geht schneller, als du gedacht hast.", effects: [{ op: "end", kind: "death", text: "Hier endet diese Geschichte. Die Welt geht weiter, ohne dich." }] });
  if (has("aufgeb")) return out({ text: "Du packst zusammen.", effects: [{ op: "end", kind: "leave", text: "Du gehst fort und siehst dich nicht um." }] });
  return out({
    text: next
      ? `Du siehst dich an ${here} um. Dabei fällt dir etwas auf: [[${next.id}|${/Person|Leute|Pächter|Mensch|Wesen/i.test(next.kind) ? "jemand, den du nicht kennst" : next.name}]].`
      : `Du siehst dich an ${here} um. Es ist alles, wie es war.`,
    effects: [{ op: "time", segments: 1 }],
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
export function createStandin({ replay = null, pace = 20 } = {}) {
  const worldAnswers = replay ? replayAnswers(replay) : null;
  return {
    version: () => "Vorschau (ohne Claude)",
    async ask({ system = "", prompt = "", signal }, onText = () => {}) {
      const task = /^# Aufgabe: (.+)$/m.exec(prompt)?.[1].trim();
      let text;
      if (task === "vorausschreiben") text = ahead(system, prompt);
      else if (task === "Fragen zur Spielfigur") text = sheet(prompt);
      else if (task === "ein neues Verfahren mitten im Spiel") text = NEW_RULE;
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
