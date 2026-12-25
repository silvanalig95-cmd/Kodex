// What lies on the table besides dice: counters, cards, two sides facing each other, and a
// match that is played round by round. Everything here is drawn from what the server sends;
// nothing is rolled, drawn or decided on the page.
//
// The dice themselves belong to show.js. It hands them in as a small kit, so this module
// never has to know how a die is drawn: `{ diceRoll, rollWords, told, nameOf, still, parseDice }`.

import { h, s } from "./dom.js";

/** The looks the page has for what happens at the table. The first one is the plain table with dice. */
export const TABLE_LOOKS = ["wuerfel", "karten", "duell", "waage", "uhr", "leiste", "gebot", "strecke"];

/** Words worlds have used for a look, and the look the page shows for them. */
const LOOK_ALIASES = {
  kerbholz: "leiste", strichliste: "leiste", zaehler: "leiste", auszaehlung: "leiste", fortschritt: "leiste", aufstieg: "leiste", werkbank: "leiste",
  kerze: "uhr", sanduhr: "uhr", frist: "uhr", ritual: "uhr", rast: "uhr", zeit: "uhr",
  kampf: "duell", zweikampf: "duell", handgemenge: "duell", gefecht: "duell", fechten: "duell",
  auktion: "gebot", versteigerung: "gebot", bieten: "gebot", feilschen: "gebot", handel: "gebot",
  stapel: "karten", blatt: "karten", kartenspiel: "karten", lose: "karten",
  wettlauf: "strecke", verfolgung: "strecke", reise: "strecke", weg: "strecke", marsch: "strecke",
  verhandlung: "waage", abstimmung: "waage", gericht: "waage", urteil: "waage",
};

/** The look the page shows for a keyword, or "" if it has none for it. */
export const lookFor = (word) => (TABLE_LOOKS.includes(word) ? word : LOOK_ALIASES[word] || "");

// ---- Counters ----------------------------------------------------------------------------

const span = (t) => (t.max != null ? t.max - (t.min ?? 0) : null);
const amountOf = (t) => (t.max != null ? `${t.value}/${t.max}` : String(t.value));

/** How a counter is drawn: its own wish first, then what the look suggests, then what fits its size. */
function shapeOf(t, look) {
  const n = span(t);
  if (n == null || n < 1) return "zahl";
  const wanted = t.show || (look === "uhr" ? "uhr" : look === "strecke" ? "strecke" : look === "gebot" ? "zahl" : "leiste");
  if (wanted === "zahl") return "zahl";
  if (wanted === "uhr") return n <= 12 ? "uhr" : "balken";
  return n <= 24 ? wanted : "balken";
}

/** A clock of `n` wedges, `full` of them filled, the ones that just changed marked. */
function clock(n, full, changed) {
  const at = (i, r) => {
    const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
    return `${(20 + r * Math.cos(a)).toFixed(2)} ${(20 + r * Math.sin(a)).toFixed(2)}`;
  };
  const wedge = (i) => (n === 1 ? "M20 3a17 17 0 1 0 .01 0z" : `M20 20L${at(i, 17)}A17 17 0 0 1 ${at(i + 1, 17)}z`);
  return s("svg", { class: "t-uhr", viewBox: "0 0 40 40", "aria-hidden": "true" },
    Array.from({ length: n }, (_, i) => s("path", { class: `t-keil ${i < full ? "voll" : ""} ${changed(i) ? "neu" : ""}`, d: wedge(i) })));
}

/**
 * One counter. `from` is where it stood before the round, so that what moved can be marked;
 * the mark is a shape, never colour alone.
 */
export function trackEl(t, { from = null, look = "" } = {}) {
  const min = t.min ?? 0;
  const n = span(t);
  const full = t.value - min;
  const was = from == null ? full : from - min;
  const changed = (i) => (i >= Math.min(was, full) && i < Math.max(was, full));
  const shape = shapeOf(t, look);
  let figure;
  if (shape === "uhr") figure = clock(n, full, changed);
  else if (shape === "leiste") figure = h("span", { class: "t-spur", "aria-hidden": "true" }, Array.from({ length: n }, (_, i) => h("i", { class: `${i < full ? "voll" : ""} ${changed(i) ? "neu" : ""}` })));
  else if (shape === "strecke") figure = h("span", { class: "t-strecke", "aria-hidden": "true" }, Array.from({ length: n + 1 }, (_, i) => h("i", { class: `${i < full ? "voll" : ""} ${i === full ? "hier" : ""} ${changed(i) ? "neu" : ""}` })));
  else if (shape === "balken") figure = h("span", { class: "t-balken", "aria-hidden": "true" }, h("i", { style: `width:${Math.max(0, Math.min(100, (full / n) * 100)).toFixed(1)}%` }));
  const moved = from != null && from !== t.value;
  return h("div", { class: `zaehler form-${shape} ${t.by === "world" ? "welt" : ""} ${moved ? "bewegt" : ""}`, role: "group", "aria-label": `${t.name}: ${t.value}${t.max != null ? ` von ${t.max}` : ""}${moved ? `, vorher ${from}` : ""}` },
    h("span", { class: "zaehler-name" }, t.name),
    figure,
    h("b", { class: "zaehler-zahl" }, moved && h("span", { class: "t-vorher" }, `${from} → `), shape === "zahl" ? String(t.value) : amountOf(t)));
}

/** A balance of two counters: the heavier pan sinks. */
function scaleEl(left, right, fromOf) {
  const diff = left.value - right.value;
  const tilt = (Math.max(-1, Math.min(1, diff / Math.max(3, Math.abs(left.value), Math.abs(right.value)))) * 13 * Math.PI) / 180;
  const R = 62;
  const lx = 100 - R * Math.cos(tilt);
  const ly = 24 + R * Math.sin(tilt);
  const rx = 100 + R * Math.cos(tilt);
  const ry = 24 - R * Math.sin(tilt);
  const pan = (x, y, value) => [
    s("path", { class: "t-seil", d: `M${x.toFixed(1)} ${y.toFixed(1)}l-17 26M${x.toFixed(1)} ${y.toFixed(1)}l17 26` }),
    s("path", { class: "t-schale", d: `M${(x - 22).toFixed(1)} ${(y + 26).toFixed(1)}h44a22 13 0 0 1-44 0z` }),
    s("text", { x: x.toFixed(1), y: (y + 22).toFixed(1), "text-anchor": "middle" }, String(value)),
  ];
  const side = (t, cls) => {
    const from = fromOf(t);
    return h("span", { class: `t-waage-seite ${cls}` }, h("span", { class: "zaehler-name" }, t.name), from != null && from !== t.value && h("span", { class: "t-vorher" }, ` ${from} → ${t.value}`));
  };
  const words = diff === 0 ? "im Gleichgewicht" : `${(diff > 0 ? left : right).name} wiegt schwerer`;
  return h("div", { class: "t-waage", role: "group", "aria-label": `${left.name}: ${left.value}. ${right.name}: ${right.value}. ${words}.` },
    s("svg", { viewBox: "0 0 200 86", "aria-hidden": "true" },
      s("path", { class: "t-staender", d: "M100 22v52M78 78h44" }),
      s("path", { class: "t-balken-arm", d: `M${lx.toFixed(1)} ${ly.toFixed(1)}L${rx.toFixed(1)} ${ry.toFixed(1)}` }),
      s("circle", { class: "t-achse", cx: 100, cy: 24, r: 3.4 }),
      pan(lx, ly, left.value), pan(rx, ry, right.value)),
    h("div", { class: "t-waage-namen" }, side(left, "links"), h("span", { class: "t-waage-stand" }, words), side(right, "rechts")));
}

/**
 * All counters of a question or a round, in the arrangement the look asks for.
 * `changes` are the round's changes, so that what moved can be marked.
 */
export function tracksEl(tracks, { look = "", changes = [] } = {}) {
  if (!tracks?.length) return null;
  const fromOf = (t) => changes.find((c) => !c.trait && c.name === t.name)?.from ?? null;
  const one = (t) => trackEl(t, { from: fromOf(t), look });
  const ours = tracks.filter((t) => t.by !== "world");
  const theirs = tracks.filter((t) => t.by === "world");
  if (look === "waage" && tracks.length >= 2) {
    const left = ours[0] || tracks[0];
    const right = theirs[0] || tracks.find((t) => t !== left);
    return h("div", { class: "zaehlerfeld" }, scaleEl(left, right, fromOf), tracks.filter((t) => t !== left && t !== right).map(one));
  }
  if (look === "duell" && ours.length && theirs.length) return h("div", { class: "zaehlerfeld t-seiten" }, h("div", { class: "t-seite" }, ours.map(one)), h("div", { class: "t-seite welt" }, theirs.map(one)));
  return h("div", { class: "zaehlerfeld" }, tracks.map(one));
}

// ---- Cards -------------------------------------------------------------------------------

const SUITS = { Kreuz: "♣", Pik: "♠", Herz: "♥", Karo: "♦" };
const RANKS = { Bube: "B", Dame: "D", König: "K", Ass: "A" };

/** The face of a card: a playing card shows suit and rank, anything else its name. */
function face(name) {
  const m = /^(Kreuz|Pik|Herz|Karo) (.+)$/.exec(name);
  return m ? [h("span", { class: "t-karte-farbe" }, SUITS[m[1]]), h("span", { class: "t-karte-rang" }, RANKS[m[2]] || m[2])] : name;
}

/** What was drawn, laid out as cards. A hidden draw lies face down. */
export function cardsEl(roll, { live = false, delay = 0 } = {}) {
  const names = roll.hidden ? Array.from({ length: Math.min(roll.count || 1, 8) }, () => null) : roll.drawn || [];
  return h("span", { class: "t-karten", role: "img", "aria-label": roll.hidden ? `${names.length === 1 ? "eine Karte" : `${names.length} Karten`}, verdeckt` : names.join(", ") },
    names.map((name, i) => h("span", { class: `t-karte ${name == null ? "verdeckt" : ""} ${name != null && /^(Kreuz|Pik|Herz|Karo) /.test(name) ? "spielkarte" : ""} ${live ? "kommt" : ""}`, title: name, style: live ? `animation-delay:${delay + i * 110}ms` : null, "aria-hidden": "true" }, name == null ? "" : face(name))));
}

// ---- Rolls of a round ----------------------------------------------------------------------

const hasGoal = (r) => r.target != null || r.beat != null;

/** What is said after a draw: its sum if it has one, what it was measured against, and how that went. */
function drawTail(roll) {
  if (roll.total == null) return null;
  return h("span", { class: "roll-sum" }, h("b", { class: "roll-total" }, roll.reads || `= ${roll.total}`),
    hasGoal(roll) && h("span", { class: "roll-add" }, `gegen ${roll.target ?? roll.beat}`), roll.outcome && h("b", { class: "roll-out" }, roll.outcome));
}

/**
 * The rolls of a round or of a question, falling one after the other. With `sides` the
 * figure's rolls stand on the left and the other side's on the right.
 * Returns the element and the moment the last result stands.
 */
function rollsBlock(rolls, ctx, kit, { live, sides = false }) {
  const moving = live && !kit.still();
  // Everything that moves in a round runs on one clock: a click or a key jumps to the end of all of it.
  const clock = moving ? kit.createClock() : null;
  let at = 0;
  let last = 0;
  const left = [];
  const right = [];
  for (const roll of rolls) {
    let row;
    if (roll.drawn?.length || roll.hidden) {
      const tail = drawTail(roll);
      if (clock) kit.arrive(clock, tail, at + 520);
      row = h("div", { class: `roll${roll.by === "world" ? " theirs" : ""}` }, kit.nameOf(roll), cardsEl(roll, { live: moving, delay: at }), tail);
      last = Math.max(last, at + (moving ? 520 : 0));
      at += moving ? 360 : 0;
    } else {
      // Measured against another roll instead of a goal: shown as its goal.
      const shown = roll.target == null && roll.beat != null ? { ...roll, target: roll.beat } : roll;
      const r = kit.diceRoll(shown, { live, start: at, ctx, own: true, clock, words: (x, own) => kit.rollWords(x, own, false) });
      row = r.el;
      last = Math.max(last, r.done);
      at = r.next;
    }
    (sides && roll.by === "world" ? right : left).push(row);
  }
  if (!left.length && !right.length) return { el: null, last: 0, clock: null };
  const el = sides && left.length && right.length
    ? h("div", { class: "t-seiten t-wuerfe" }, h("div", { class: "t-seite" }, left), h("div", { class: "t-seite welt" }, right))
    : h("div", { class: "t-wuerfe" }, left, right);
  return { el, last, clock };
}

/**
 * Starts the clock of a round for the area that holds it. Until the round is told, what the
 * tale says under it stays out of sight (see wuerfel.css).
 */
function begin(kit, clock, el, last) {
  if (!clock) return el;
  clock.flash(el, "open");
  clock.at(last + 300, () => el.classList.remove("open"));
  clock.watch(el);
  return el;
}

// ---- A round of a match, as a line of the story ---------------------------------------------

/** One round of a match: what was chosen, what fell, what it moved, and how it ended if it did. */
export function matchTable(item, ctx, kit) {
  const live = ctx.live && !kit.still();
  const look = lookFor(ctx.lookOf?.(item) || item.look || "");
  const { el: rolls, last, clock } = rollsBlock(item.rolls || [], ctx, kit, { live, sides: look === "duell" });
  const values = (item.changes || []).filter((c) => c.trait);
  if (live) ctx.rest?.(last + 500);
  // What the round moved and how it ended shows once the dice lie still, one thing after the other.
  let step = last + 120;
  const after = (el, how = "seen") => { if (el && clock) { kit.arrive(clock, el, step, how); step += 110; } return el; };
  return begin(kit, clock, h("div", { class: `check dice-check partie look-${look || "wuerfel"}`, style: kit.nameWidth(item.rolls || []) },
    h("div", { class: "check-label" }, kit.told(ctx, "rule", item.label, item), h("span", { class: "t-runde" }, ` · Runde ${item.round}`)),
    h("div", { class: "check-choice" }, "Gewählt: ", h("b", {}, item.choice), item.number != null && ` (${item.number})`),
    rolls,
    after(item.lines?.length ? h("div", { class: "partie-sagt" }, item.lines.map((line) => h("p", {}, line))) : null),
    after(tracksEl(item.tracks, { look, changes: item.changes })),
    after(values.length ? h("p", { class: "partie-werte" }, values.map((c) => h("span", {}, `${c.name} `, h("b", {}, `${c.from} → ${c.to}`)))) : null),
    after(item.outcome ? h("div", { class: "check-end" }, h("span", { class: "leise-hell" }, item.ended ? "Ende: " : "Die Partie hält an: "), h("b", { class: "roll-out" }, item.outcome),
      (item.revealed || []).map((x) => h("span", { class: "aufgedeckt" }, ` ${x.label}: `, h("b", {}, String(x.value))))) : null, "stamped")), step);
}

/** A round in plain words, where nothing can be drawn. */
export function matchWords(item, kit) {
  const moved = (item.changes || []).map((c) => `${c.name} ${c.from} → ${c.to}`);
  const rolls = (item.rolls || []).map((r) => kit.rollWords(r, true)).filter(Boolean);
  return [`${item.label}, Runde ${item.round}. Gewählt: ${item.choice}${item.number != null ? ` (${item.number})` : ""}.`, rolls.join("; "), moved.join("; "), ...(item.lines || []), item.outcome && `${item.ended ? "Ende" : "Die Partie hält an"}: ${item.outcome}.`].filter(Boolean).join(" ");
}

// ---- An open match: what lies on the table before the choice --------------------------------

/** The counters and what was dealt this round. The choices themselves are drawn by the story window. */
export function matchBoard(ask, ctx, kit) {
  const look = lookFor(ctx.lookOf?.(ask) || ask.look || "");
  const tracks = tracksEl(ask.tracks, { look });
  const { el: dealt } = rollsBlock(ask.dealt || [], ctx, kit, { live: false, sides: look === "duell" });
  if (!tracks && !dealt) return null;
  return h("div", { class: `tischlage look-${look || "wuerfel"}`, style: kit.nameWidth(ask.dealt || []) }, tracks, dealt);
}

// ---- Looks for a single question and its result ------------------------------------------------

/**
 * A result at the table in one of the looks: two sides facing each other, draws as cards,
 * counters as clock, bar, path or balance. Returns null where the look has nothing to add,
 * so that the plain table is shown.
 */
export function lookTable(look, item, ctx, kit) {
  const dice = item.rolls.some((r) => kit.parseDice(r.dice));
  const draws = item.rolls.some((r) => r.drawn?.length);
  const sides = look === "duell" && item.rolls.some((r) => r.by === "world") && item.rolls.some((r) => r.by !== "world");
  if (!item.tracks?.length && !sides && !(draws && (look === "karten" || !dice))) return null;
  if (!dice && !draws && !item.tracks?.length) return null;
  const live = ctx.live && !kit.still();
  const { el: rolls, last, clock } = rollsBlock(item.rolls.filter((r) => r.drawn?.length || kit.parseDice(r.dice) || r.skipped), ctx, kit, { live, sides });
  if (live) ctx.rest?.(last + 300);
  const end = kit.verdict(item, ctx);
  if (end && clock) { kit.arrive(clock, end.goal, last + 70); kit.arrive(clock, end.out, last + 170, "stamped"); }
  return begin(kit, clock, h("div", { class: `check dice-check look-${look}`, style: kit.nameWidth(item.rolls) },
    item.label && h("div", { class: "check-label" }, kit.told(ctx, "rule", item.label, item)),
    item.choice && h("div", { class: "check-choice" }, "Gewählt: ", h("b", {}, item.choice)),
    item.number != null && h("div", { class: "check-choice" }, "Genannt: ", h("b", {}, String(item.number)), item.revealed && ` · ${item.revealed.label}: ${item.revealed.value}`),
    tracksEl(item.tracks, { look }),
    rolls,
    end?.el), last + 300);
}

/** What a question shows between its heading and its buttons, in one of the looks. */
export function lookAsk(look, ask, ctx, kit) {
  const tracks = tracksEl(ask.tracks, { look });
  const sides = look === "duell" && ask.rolls?.some((r) => r.by === "world") && ask.rolls?.some((r) => r.by !== "world");
  if (!tracks && !sides) return null;
  const plan = (rolls) => (rolls.length ? kit.diceAsk({ ...ask, rolls }, ctx) || kit.plainRollAsk({ ...ask, rolls }) : null);
  const rolls = !ask.rolls?.length ? null
    : sides ? h("div", { class: "t-seiten t-wuerfe" }, h("div", { class: "t-seite" }, plan(ask.rolls.filter((r) => r.by !== "world"))), h("div", { class: "t-seite welt" }, plan(ask.rolls.filter((r) => r.by === "world"))))
    : plan(ask.rolls);
  return h("div", { class: `tischlage look-${look}` }, tracks, rolls);
}
