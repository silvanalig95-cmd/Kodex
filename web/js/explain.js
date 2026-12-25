// Explanations: what a word of this world, or a word of the program, means and what it does.
// Every function here returns a builder for `hint` (peek.js): called when the card is needed,
// it returns the card's nodes, or null when there is nothing to say. Text only, never markup.

import { spanWords } from "./zeit.js";
import { formClass } from "./book.js";
import { h, plural } from "./dom.js";
import { DIFFICULTY, KNOWLEDGE } from "./game.js";
import { rich } from "./links.js";
import { term } from "./peek.js";

const head = (name, kind, cls = "") => [h("strong", { class: cls }, name), kind && h("span", { class: "leise" }, kind)];
const para = (...kids) => h("p", {}, kids);
const lead = (label, ...kids) => h("p", {}, h("span", { class: "leise" }, `${label}: `), kids);
const listed = (items, each) => items.flatMap((x, i) => (i ? [", ", each(x)] : [each(x)]));
const unitOf = (book) => book.premise?.time?.unit || "Tag";

/** The four forms a value can have, in plain words. */
export const TRAIT_FORMS = {
  stufe: ["Stufe", "wie gut jemand etwas kann"],
  vorrat: ["Vorrat", "wird verbraucht und wieder aufgefüllt"],
  leiste: ["Leiste", "füllt sich und löst bei einer Marke etwas aus"],
  merkmal: ["Merkmal", "ein Stichwort ohne Zahl"],
};

export const traitByName = (book, name) => {
  const wanted = String(name || "").trim().toLowerCase();
  return (wanted && book.traits.find((t) => String(t.name).toLowerCase() === wanted)) || null;
};

const usable = (book, r) => (r.known || book.full) && r.status !== "retired";

/**
 * A value of this world. `at` is `{ value, entry }` where it stands with a number of its own:
 * `value` an entry's value (`{ value, min, max }`), `entry` whose it is.
 */
export function traitTip(book, id, at = null) {
  return () => {
    const t = book.traits.find((x) => x.id === id);
    const v = at?.value || null;
    const name = t?.name || v?.name;
    if (!name) return null;
    const form = TRAIT_FORMS[t?.form || v?.form];
    const low = v?.min ?? t?.min, high = v?.max ?? t?.max;
    const range = high != null ? `${low ?? 0} bis ${high}` : "";
    const rules = t ? book.rules.filter((r) => usable(book, r) && Array.isArray(r.uses) && r.uses.includes(t.id)) : [];
    const whose = at?.entry ? `Bei ${at.entry.name}` : "Stand";
    return [
      ...head(name, form ? `${form[0]}: ${form[1]}` : "Ein Wert dieser Welt"),
      t?.text && para(rich(book, t.text)),
      v && v.value != null && v.value !== "" ? lead(whose, String(v.value), range && typeof v.value === "number" && `, möglich ist ${range}`) : range && lead("Möglich ist", range),
      t?.who && lead("Wer das hat", rich(book, t.who)),
      rules.length > 0 && lead("Zählt bei", listed(rules, (r) => term(r.name, ruleTip(book, r.id)))),
      v?.flow && lead("Von selbst", `${v.flow.by < 0 ? "sinkt" : "steigt"} um ${Math.abs(v.flow.by)} je ${spanWords(v.flow.every)}, solange es anhält`),
    ];
  };
}

const TONES = {
  harm: ["Nachteil", "Er schadet, solange er anhält."],
  help: ["Vorteil", "Er hilft, solange er anhält."],
  mark: ["Merkmal", "Er hilft nicht und schadet nicht, aber er zeichnet."],
};
const GRADES = ["leicht", "spürbar", "schwer"];

/** A condition of an entry: what it is, what it does, how it ends. */
export function stateTip(book, x, entry = null) {
  return () => {
    const tone = TONES[x.tone] || TONES.mark;
    return [
      ...head(x.name, entry ? `Zustand von ${entry.name}` : "Zustand"),
      x.text && para(rich(book, x.text)),
      x.effect && lead("Wirkt", rich(book, x.effect)),
      x.until && lead("Endet", rich(book, x.until)),
      x.since != null && x.since !== "" && lead("Seit", typeof x.since === "number" ? `${unitOf(book)} ${x.since}` : String(x.since)),
      lead(tone[0], tone[1]),
      lead("Stärke", `${GRADES[x.grade - 1] || GRADES[0]}, ${x.grade} von 3 (leicht, spürbar, schwer).`),
    ];
  };
}

const MODES = {
  active: ["Aktives Können", "Es wirkt, wenn du es einsetzt. Sag in deinen Worten, was du damit tust: Es darf auch anders gebraucht werden, als es gedacht ist."],
  passive: ["Passives Können", "Es wirkt von selbst, wann immer es passt. Einsetzen musst du es nicht."],
};

/** Something an entry can do. `entry` is who has it; without one it is an ability of the world. */
export function abilityTip(book, a, entry = null) {
  return () => {
    const mode = MODES[a.mode] || MODES.active;
    const rule = a.rule && book.rules.find((r) => r.id === a.rule && (r.known || book.full));
    const uses = a.uses && (a.uses.left != null ? `noch ${a.uses.left} von ${a.uses.max}` : `${a.uses.max} Mal`);
    return [
      ...head(a.name, entry ? `${mode[0]} von ${entry.name}` : mode[0]),
      a.text && para(rich(book, a.text)),
      a.when && lead("Wann", rich(book, a.when)),
      a.cost && lead("Kostet", `${a.cost.amount} `, term(a.cost.name, traitTip(book, a.cost.trait)), ". Das Programm zieht es ab, wenn du es einsetzt."),
      a.price && lead("Preis", rich(book, a.price)),
      uses && lead("Einsätze", uses, a.uses.per ? [". Sie kommen zurück: ", rich(book, a.uses.per)] : "."),
      rule && lead("Läuft nach", term(rule.name, ruleTip(book, rule.id))),
      a.who && lead("Wer es hat", rich(book, a.who)),
      a.since != null && a.since !== "" && lead("Seit", typeof a.since === "number" ? `${unitOf(book)} ${a.since}` : String(a.since)),
      a.source && lead("Woher", rich(book, a.source)),
      para(h("span", { class: "leise" }, mode[1])),
    ];
  };
}

/** A rule of this world: when it applies, how it runs, how it can end. */
export function ruleTip(book, id) {
  return () => {
    const r = book.rules.find((x) => x.id === id);
    if (!r || !(r.known || book.full)) return null;
    const uses = (Array.isArray(r.uses) ? r.uses : []).map((u) => book.traits.find((t) => t.id === u)).filter(Boolean);
    const off = r.status === "suspended" ? "Ausgesetzt: Sie gilt im Moment nicht." : r.status === "retired" ? "Sie gilt nicht mehr." : "";
    return [
      ...head(r.name, r.general ? "Grundregel: Wer spielt, kennt sie von Anfang an" : "Regel dieser Welt"),
      off && para(h("b", {}, off)),
      r.when && lead("Wann", r.when),
      r.how && lead("Ablauf", r.how),
      r.outcomes.length > 0 && [h("p", { class: "leise" }, "Ausgänge:"), h("ul", {}, r.outcomes.map((o) => h("li", {}, typeof o === "string" ? o : o?.text || "")))],
      uses.length > 0 && lead("Arbeitet mit", listed(uses, (t) => term(t.name, traitTip(book, t.id)))),
    ];
  };
}

/** The clock in the story window's header. */
export function clockTip(book) {
  return () => {
    const c = book.game?.clock;
    if (!c) return null;
    const horizon = Number(c.horizon ?? book.premise?.time?.horizon) || 0;
    const unit = unitOf(book);
    return [
      ...head(c.label, "Die Zeit dieser Welt"),
      c.now && lead("Jetzt", c.now),
      c.since && lead("Seit Beginn der Geschichte", c.since),
      para("Die Zeit vergeht mit dem, was geschieht, nicht mit jeder Eingabe. Der Erzähler nennt bei jeder Antwort, wie viel vergangen ist: bei einem Blick oder einer Frage nichts oder Minuten, bei einem Weg oder einer Arbeit Stunden, bei einer Reise Tage."),
      para("Verweilst du lange, wartet die Welt nicht ewig: Etwas Fälliges tritt ein, jemand kommt auf dich zu, oder es wird einfach später."),
      para(`Der Kalender dieser Welt zählt in der Einheit «${unit}»${c.lasts && c.lasts !== `1 ${unit}` ? ` (Dauer: ${c.lasts})` : ""}. ${c.label} ${c.shareWords === "hat eben begonnen" ? c.shareWords : `ist ${c.shareWords}`}. Ist eine Einheit um, geschieht, was im Kalender für sie fällig war: mit deiner Figur oder ohne sie.`),
      horizon > 0 && para(`Der Kalender ist für etwa ${horizon} Einheiten geschrieben.`),
      ...book.conditions.flatMap((x) => [lead("Überall gilt", h("b", {}, x.name), x.text && [". ", rich(book, x.text)]), x.effect && lead("Wirkt", rich(book, x.effect)), x.until && lead("Endet", rich(book, x.until))]),
    ];
  };
}

const KIND_PLACE = { person: "Steht im Menü unter Personen und im Kodex.", place: "Steht im Menü unter Orte, im Kodex und auf der Karte." };

/** A kind of entries this world keeps. */
export function kindTip(book, id) {
  return () => {
    const k = book.kinds.get(id);
    if (!k) return null;
    const n = book.entries.filter((e) => e.kind === id && e.known).length;
    return [
      ...head(k.plural || k.name, "Eine Art von Einträgen in dieser Welt", formClass(book, { kind: id })),
      k.text && para(rich(book, k.text)),
      para(h("span", { class: "leise" }, `${n ? `Du kennst ${plural(n, "Eintrag", "Einträge")} dieser Art.` : "Du kennst noch keinen Eintrag dieser Art."} ${KIND_PLACE[k.form] || "Steht im Kodex."}`)),
    ];
  };
}

/** Words of the program itself. */
const WORDS = {
  open: ["Beeinflussbar", "Das gilt jetzt, kann sich im Spiel aber noch anders entscheiden, auch durch das, was deine Figur tut."],
  fixed: ["Steht fest", "Das ist so und lässt sich nicht mehr ändern."],
  scheduled: ["Kommt", "Das geschieht in jedem Fall, ob deine Figur dabei ist oder nicht."],
  sealed: ["Versiegelt", "Schon geschrieben und wahr, aber deine Figur weiss es noch nicht. Es zeigt sich im Spiel, und es wirkt auch, solange du es nicht kennst."],
  known: ["Bekannt", "So viele Tatsachen dieses Eintrags kennt deine Figur, von allen, die über ihn geschrieben sind. Der Rest ist versiegelt."],
  seen: ["Gesehen", "Deine Figur hat es selbst erlebt."],
  heard: ["Gehört", "Jemand hat es deiner Figur gesagt."],
  guessed: ["Vermutet", "Deine Figur schliesst es aus dem, was sie weiss."],
  mentioned: ["Erwähnt", "Von diesem Namen ist die Rede, aber der Eintrag ist noch nicht ausgeschrieben. Das geschieht, sobald das Spiel in seine Nähe kommt."],
  level0: ["Randvermerk", "Ein Eintrag, von dem du erst wenig weisst: weniger als drei Angaben."],
  level1: ["Abschnitt", "Ein Eintrag, von dem du schon einiges weisst: mindestens drei Angaben."],
  level2: ["Kapitel", "Ein gewachsener Eintrag: mindestens drei Teile und drei bekannte Tatsachen. Seine Teile stehen darunter."],
  figure: ["Deine Figur", "Die Figur, die du in dieser Welt spielst. Ihr Eintrag zeigt ihre Werte, ihren Zustand und was sie trägt."],
  suggestion: ["Vorschlag der Welt", "Als diese Welt geschrieben wurde, hat sie ein Aussehen bekommen, das zu ihr passt. Du kannst jederzeit ein anderes wählen; es gilt dann nur für diese Welt."],
  target: ["Mass", "Die Zahl, an der sich die Summe misst. Was eine Summe darüber, darunter oder genau darauf bedeutet, steht in der Regel."],
  high: ["Der höhere zählt", "Es fallen mehrere Würfel, und nur der höchste geht in die Summe. Das ist ein Vorteil."],
  low: ["Der tiefere zählt", "Es fallen mehrere Würfel, und nur der tiefste geht in die Summe. Das ist ein Nachteil."],
  stakes: ["Es geht um", "Was geschieht, wenn es gelingt."],
  price: ["Es kostet", "Was geschieht, wenn es misslingt. Das steht fest, bevor gewürfelt wird, und es wird nicht neu gewürfelt."],
  "final-death": ["Es geht um dein Leben", "Geht das schief, kann deine Figur sterben, und ihre Geschichte endet. Der Tisch sagt es an, bevor du dich entscheidest. Was geschehen ist, bleibt geschehen."],
  "final-loss": ["Es geht um alles", "Geht das schief, kann die Geschichte deiner Figur enden, auch wenn sie am Leben bleibt. Der Tisch sagt es an, bevor du dich entscheidest. Was geschehen ist, bleibt geschehen."],
  lasted: ["Überstanden", "Wie lange diese Figur gespielt wurde: in der Zeit der Welt, in Zügen (jede Handlung von dir ist einer) und in Szenen."],
  places: ["Orte besucht", "An wie vielen Orten dieser Welt die Figur selbst gewesen ist."],
  entries: ["Einträge entdeckt", "Wie viele Einträge des Kodex die Figur kennengelernt hat, von allen, die für diese Welt geschrieben sind."],
  facts: ["Tatsachen aufgedeckt", "Wie viele einzelne Tatsachen die Figur erfahren hat, von allen, die geschrieben sind. Der Rest bleibt versiegelt, auch für die nächste Figur."],
  threads: ["Fäden", "Offene Fragen und Vorhaben dieser Welt: wie viele die Figur zu Ende gebracht hat und von wie vielen sie überhaupt wusste."],
  "tie-member": ["Zugehörigkeit", "Wer zu welcher Gruppe, welchem Volk oder welcher Lehre gehört, mit Rang oder Amt, soweit deine Figur davon weiss. Es kann sich im Spiel ändern: Man tritt bei, steigt auf, wird ausgestossen."],
  "tie-kin": ["Verwandtschaft und Nähe", "Wer mit wem verwandt, befreundet, verfeindet oder sonst eng verbunden ist. Solche Bande erklären oft, warum jemand etwas tut oder verschweigt."],
  "tie-stance": ["Haltung", "Wie jemand zu einem anderen steht, auf sieben Stufen von Todfeind bis verbündet. Die Haltung gilt nur in eine Richtung und ändert sich durch das, was geschieht. Der Erzähler richtet sich danach, wie jemand reagiert."],
  "tie-standing": ["Ansehen", "Wie andere zu diesem Eintrag stehen, auf sieben Stufen von Todfeind bis verbündet. Bei deiner Figur: was du dir bei Leuten und Gruppen erworben oder verspielt hast."],
  "tie-rule": ["Herrschaft und Besitz", "Wer über einen Ort, eine Gruppe oder ein Ding verfügt: regiert, besitzt, führt oder bewacht."],
  "tie-company": ["Gefolge", "Wer mit jemandem zieht oder für ihn arbeitet. Wer dabei ist, kommt von selbst mit, wenn deine Figur den Ort wechselt; wer zurückbleibt, bleibt, wo er ist. Gefolge hat eigene Köpfe: Es kann sich weigern, gehen oder sterben."],
  "tie-way": ["Wege", "Die Wege zwischen Orten, mit der gewöhnlichen Dauer. Ein Weg zeigt sich, sobald deine Figur von ihm erfährt oder ihn gegangen ist. Unterwegs vergeht die Zeit entsprechend."],
  "tie-other": ["Weitere Verbindungen", "Was sonst zwei Einträge verbindet, in den Worten dieser Welt."],
  "tie-due": ["Schuld und Versprechen", "Was jemand einem anderen schuldet oder zugesagt hat: Geld, einen Gefallen, einen Eid. Hat es eine Frist, zählt das Programm sie mit der Zeit der Welt herunter. Was nach Ablauf geschieht, entscheidet die Geschichte. Deine eigenen Schulden und Guthaben stehen auch unter Aufgaben."],
  "tie-offer": ["Angebot", "Was jemand zum Kauf oder Tausch anbietet, mit Preis und, wo es zählt, mit dem Bestand. Gekauft wird im Spiel: Sag, was deine Figur nimmt. Preise können sich ändern, und nicht jeder verkauft jedem."],
  norms: ["Was hier gilt", "Gesetze, Sitten, Verbote und Hausregeln dieses Ortes oder dieser Gruppe, soweit deine Figur sie kennt. Was in einem grösseren Ort gilt, gilt auch in allem, was darin liegt. Der Erzähler rechnet damit: Wer dagegen verstösst, muss mit Folgen rechnen."],
  clues: ["Spuren", "Was deine Figur zu dieser Frage gefunden, gehört oder bemerkt hat. Die Spuren sammeln sich hier, damit du sie beisammen hast; welche zählt und was daraus folgt, musst du selbst schliessen."],
  needs: ["Braucht", "Was es braucht, um dieses Können überhaupt einzusetzen: einen Stoff, ein Werkzeug, einen Rang, einen Ort, ein anderes Können. Fehlt es, geht es nicht."],
  flow: ["Ändert sich von selbst", "Dieser Wert sinkt oder steigt mit der Zeit der Welt, auch wenn deine Figur gerade etwas anderes tut. Das Programm zählt mit."],
  stores: ["Vorräte am Ort", "Werte des Ortes, an dem deine Figur gerade ist, oder eines Ortes, in dem er liegt: die Luft eines Schiffs, das Korn eines Lagers. Sie stehen hier, solange deine Figur dort ist und davon weiss."],
  size: ["Grösse eines Ortes", "Orte liegen ineinander: der Raum im Gebäude, das Gebäude im Ort, der Ort in der Gegend, die Gegend im Land. Die Zeile zeigt, worin dieser Ort liegt. In der Liste der Orte steht jeder unter dem, in dem er liegt."],
  inside: ["Darin", "Die Orte, die in diesem liegen, soweit deine Figur sie kennt."],
  whereabouts: ["Aufenthalt", "Wo jemand oder etwas zuletzt war, soweit deine Figur es weiss. Leute bleiben nicht stehen: Der Stand kann veraltet sein."],
  when: ["Wann", "Wann das war, in den Worten dieser Welt, und wie lange vor Beginn deiner Geschichte."],
  past: ["Was vorher war", "Ereignisse aus der Zeit vor deiner Geschichte, soweit deine Figur von ihnen weiss, die ältesten zuerst."],
  wording: ["Wortlaut", "Was hier wörtlich geschrieben steht oder gesungen wird. Du siehst ihn, sobald deine Figur ihn gelesen oder gehört hat."],
  work: ["Vorhaben", "Etwas, das mehrere Schritte braucht: ein Bau, eine Reise, eine Heilung, das Vertrauen von jemandem. Der Balken zeigt, wie weit es ist. Besteht es aus einzelnen Teilen, stehen sie darunter, jeder offen oder erledigt. Was es voranbringt, ergibt sich aus dem, was deine Figur tut."],
  threat: ["Bedrohung", "Etwas, das näher rückt, ob deine Figur hinsieht oder nicht. Ist der Balken voll, tritt es ein. Manche Bedrohung lässt sich aufhalten oder abwenden."],
  moves: ["Rückt von selbst vor", "Das Programm zählt mit der Zeit der Welt mit: Nach jeder Frist kommt ein Schritt dazu, auch wenn deine Figur gerade etwas anderes tut."],
  condition: ["Was überall gilt", "Umstände, die für die ganze Welt gelten: Wetter, Jahreszeit, Krieg, Seuche, ein Erlass. Der Erzähler rechnet mit ihnen, solange sie anhalten."],
  profile: ["Steckbrief", "Kurze Angaben auf einen Blick. Was deine Figur noch nicht weiss, fehlt."],
};

const options = (list) => h("ul", {}, list.map((x) => h("li", {}, h("b", {}, `${x.label}: `), x.text)));
const CHOICES = {
  knowledge: () => [...head("Vorwissen"), para("Wie viel deine Figur zu Beginn über diese Welt weiss. Was sie nicht weiss, ist versiegelt und zeigt sich erst im Spiel. Ein Einstieg kann ein Vorwissen vorschlagen; du kannst es ändern."), options(KNOWLEDGE)],
  difficulty: () => [...head("Härte"), para("Wie streng die Welt mit Fehlern umgeht. In jeder Härte gilt: Was geschehen ist, bleibt geschehen. Es gibt kein Zurück und kein Neuwürfeln."), options(DIFFICULTY)],
};

/** A word of the program: `key` from the list above. `more` is added below the text. */
export function wordTip(key, more = null) {
  return () => {
    if (CHOICES[key]) return CHOICES[key]();
    const w = WORDS[key];
    return w ? [...head(w[0]), para(w[1]), more && para(more)] : null;
  };
}

export const hasWord = (key) => !!(WORDS[key] || CHOICES[key]);
