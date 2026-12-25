// A turn: the player acts, the narrator judges and tells, the table decides what is left
// to chance, and the books are brought up to date.
//
// One request from the player may take several steps of the narrator: an action that needs
// a roll is two (before and after the dice), a new day brings the calendar in, and a rule
// that does not exist yet is written first. Whatever has happened is saved at once and
// stands: there is no rolling again and no telling again.

import { mapRefs } from "../web/js/refs.js";
import { applyOps, boundsOf, dueEvents, endCover, figureOf, KNOWLEDGE, startGame, takeAhead, takeRisk, takeSheet, takeText, tell, valueOf } from "./game.mjs";
import { closeItem, dealRound, dropBadMatches, MatchError, matchTask, playRound, takeMatch } from "./match.mjs";
import { actTask, aheadTask, askAgainTask, backTask, calendarTask, changesSince, createStepReader, elseTask, entryBlock, inventPrompt, NARRATOR, openingTask, renderWorld, resultTask, sheetPrompt, stepPrompt, unseenEndTask } from "./narrate.mjs";
import { SYSTEM as BUILDER } from "./prompts.mjs";
import { amount, FINAL, finalOf, rollAll, takeRolls, whole } from "./rolls.mjs";
import { createTable } from "./table.mjs";
import { countRequest, noteLimits, tallyRequest } from "./usage.mjs";
import { spanWords } from "../web/js/zeit.js";
import { askView, elapsed, findEntry, int, list, slug, str, wishList } from "./world.mjs";
import { travelPlan, travelTask } from "./travel.mjs";
import { parseObject } from "./worldgen.mjs";

/** Who narrates what. A step should be quick; a new rule may take its time. */
export const PLAYERS = {
  opening: { model: "sonnet", effort: "medium" },
  step: { model: "sonnet", effort: "low" },
  sheet: { model: "sonnet", effort: "low" },
  invent: { model: "opus", effort: "medium" },
  ahead: { model: "sonnet", effort: "low" },
};

const MAX_STEPS = 8; // narrator steps per request of the player
// Characters of changes after which the world is written out anew. Every step sends the
// changes afresh, while writing the world out anew costs once about as much as ten steps
// carrying them. Estimated from one real game, the two balance at ten to fifteen thousand
// characters; the saving against a far higher mark is small.
const FRESH_AFTER = 12000;

export class PlayError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * `claude` is the line to Claude, `save` writes the world, `table` rolls and draws.
 * Every function takes `emit`, which receives what the page should show as it happens.
 */
export function createPlay({ claude, save, table = createTable(), players = PLAYERS, signal, note = async () => {} }) {
  // The book of what was missing: whatever the narrator reached for and the frame did not have.
  // It is kept for whoever extends the frame, and never holds a turn up.
  const lacked = (world, items) => { for (const item of items) Promise.resolve(note({ ...item, world: world.id })).catch(() => {}); };
  players = { ...PLAYERS, ...players };

  // ---- Asking the narrator ---------------------------------------------------------------

  async function narrate(world, todo, emit) {
    const g = world.game;
    // The world is written out once and then reused word for word, so the narrator's service
    // can keep it ready between turns; what has changed since travels with each request. Only
    // when that list has grown long is the world written out afresh.
    if (!g.base || changesSince(world).join("\n").length > FRESH_AFTER) g.base = { text: renderWorld(world), logFrom: g.log.length };
    let fed = 0;
    // An ending that nothing announced is not shown while it is written: it goes back once.
    let held = null;
    const reader = createStepReader((piece) => {
      if (held === null) {
        const end = reader.ruling().end;
        held = !todo.warned && FINAL.includes(end) && !endCover(world, { kind: end }).possible;
      }
      if (!held) emit({ t: "delta", text: piece });
    });
    const who = players[todo.kind === "opening" ? "opening" : "step"];
    const prompt = stepPrompt(world, todo.text, { refused: g.refused || [] });
    const meta = await claude.ask(
      { system: `${NARRATOR}\n\n${g.base.text}`, prompt, model: who.model, effort: who.effort, signal },
      (piece) => { fed += piece.length; reader.feed(piece); },
    );
    if (!fed) reader.feed(meta.text || "");
    count(g, meta, NARRATOR.length + g.base.text.length + prompt.length);
    const reply = reader.end();
    if (!reply.text && !reply.effects.length && !reply.ask && reply.ruling.kind !== "invent") throw new PlayError("empty", "Der Erzähler hat nichts Brauchbares geantwortet.");
    return reply;
  }

  function count(g, meta, sent = 0) {
    countRequest(g.usage, meta, { turn: g.turn, sent, world: g.base?.text?.length || 0 });
  }

  /** Has a new rule written, for something the world had no procedure for. */
  async function invent(world, need, action, emit) {
    emit({ t: "busy", text: "Eine neue Regel wird geschrieben." });
    const meta = await claude.ask({ system: BUILDER, prompt: inventPrompt(world, str(need, 600), action), model: players.invent.model, effort: players.invent.effort, signal });
    count(world.game, meta);
    const raw = parseObject(meta.text);
    const rule = raw.rule || list(raw.rules || raw.procedures)[0];
    if (!rule) throw new PlayError("empty", "Die neue Regel war nicht lesbar.");
    const result = applyOps(world, [...list(raw.traits).slice(0, 5).map((t) => ({ ...t, op: "trait" })), { ...rule, op: "rule", known: true }]);
    lacked(world, dropBadMatches(world));
    return result.notes;
  }

  // ---- The table -------------------------------------------------------------------------

  /** Whether the player may leave a question unanswered and do something else. */
  const freeOf = (ask) => ask.free ?? (ask.kind === "roll" ? ask.optional === true : true);

  /**
   * Counters shown with a question, for a procedure the narrator runs by hand: a number it
   * names, or a value read from the books.
   */
  function gaugesOf(world, raw) {
    const out = [];
    for (const t of list(raw).slice(0, 4)) {
      const show = ["leiste", "uhr", "zahl"].includes(t?.show) ? t.show : null;
      const by = t?.by === "world" ? "world" : "figure";
      if (t?.trait) {
        const trait = world.traits.find((x) => x.id === slug(t.trait)) || world.traits.find((x) => slug(x.name) === slug(t.trait));
        const entry = t.of ? findEntry(world, t.of) : figureOf(world);
        if (!trait || trait.form === "merkmal" || !entry) continue;
        const bounds = boundsOf(entry, trait);
        out.push({ id: trait.id, name: str(t.name, 40) || (entry.figure ? trait.name : `${trait.name} (${entry.name})`), value: valueOf(world, entry, trait), min: bounds.min, max: bounds.max, by, show });
        continue;
      }
      const name = str(t?.name, 40);
      const value = whole(t?.value);
      if (!name || value == null) continue;
      const min = whole(t.min) ?? 0;
      out.push({ id: slug(name), name, value, min, max: whole(t.max) != null ? Math.max(min + 1, whole(t.max)) : null, by, show });
    }
    return out;
  }

  /**
   * Brings a question of the narrator into the shape the table and the page work with.
   * Returns the question, null if it is no question, or `{ failed }` with what was wrong with it.
   */
  function takeAsk(world, raw) {
    const g = world.game;
    // The question that was left open, or the match that halted, is put again as it stood.
    if (raw.again === true || (raw.kind === "match" && raw.continue === true)) {
      const kept = g.paused;
      if (!kept) return { failed: ["Es gibt keine offene Frage und keine angehaltene Partie, die weitergehen könnte."] };
      g.paused = null;
      const again = { ...kept.ask, id: `q${(g.asks = (g.asks || 0) + 1)}` };
      if (kept.deal && !dealRound(world, table, again)) return { failed: ["In der Partie ist keine Möglichkeit mehr offen."] };
      if (again.kind === "match" && again.view) again.view = { ...again.view, id: again.id };
      return again;
    }
    const rule = raw.rule ? world.rules.find((r) => r.id === slug(raw.rule)) || world.rules.find((r) => slug(r.name) === slug(raw.rule)) : null;
    const warnings = [];
    const gauges = raw.kind === "match" ? [] : gaugesOf(world, raw.tracks);
    const base = { id: `q${(g.asks = (g.asks || 0) + 1)}`, kind: raw.kind, rule: rule?.id || null, look: slug(raw.look) || rule?.look || null, warnings, ...(gauges.length ? { tracks: gauges } : {}) };
    if (raw.kind === "match") {
      const taken = takeMatch(world, raw, rule);
      if (!taken.match) return { failed: taken.problems };
      warnings.push(...taken.warnings);
      const match = { ...base, ...taken.match, free: !taken.match.must };
      if (!dealRound(world, table, match)) return { failed: ["Schon in der ersten Runde ist keine Möglichkeit offen: Prüfe, was die Möglichkeiten kosten (\"pay\") und wann es sie gibt (\"when\")."] };
      return match;
    }
    if (raw.kind === "roll") {
      const rolls = takeRolls(world, raw.rolls, warnings, { target: raw.target, mode: raw.mode });
      if (!rolls.length) return null;
      const first = rolls.find((r) => r.dice);
      return {
        ...base,
        show: rolls.every((r) => r.draw) ? "draw" : "dice",
        label: str(raw.label, 120) || rule?.name || "Wurf",
        stakes: str(raw.stakes, 240),
        price: str(raw.price, 240),
        optional: raw.optional === true && raw.by !== "world",
        free: raw.optional === true && raw.by !== "world",
        auto: raw.by === "world",
        by: raw.by === "world" ? "world" : "figure",
        final: raw.by === "world" ? null : finalOf(raw.final),
        rolls,
        // The goal of the first roll, as the page has always shown it.
        target: first?.target ?? null,
        mode: first?.mode || "meet",
      };
    }
    if (raw.kind === "compare") {
      const left = amount(world, raw.left, warnings);
      const right = amount(world, raw.right, warnings);
      if (!left || !right) return null;
      return { ...base, show: "compare", auto: true, label: str(raw.label, 120) || rule?.name || "Vergleich", left, right };
    }
    if (raw.kind === "choose") {
      const options = list(raw.options)
        .slice(0, 6)
        .map((o, i) => {
          const rolls = takeRolls(world, o?.rolls, warnings, { target: o?.target, mode: o?.mode });
          return { id: slug(o?.id) || `o${i + 1}`, label: str(o?.label, 120), note: str(o?.note, 200), final: finalOf(o?.final), ...(rolls.length ? { rolls } : {}) };
        })
        .filter((o) => o.label);
      if (options.length < 2) return null;
      return { ...base, show: "choice", free: raw.must !== true, prompt: str(raw.prompt, 240) || rule?.name || "Wähle", label: str(raw.label, 120) || str(raw.prompt, 240) || "Wahl", options };
    }
    if (raw.kind === "number") {
      const min = int(raw.min, -1000, 100000, 0);
      const max = int(raw.max, min, 100000, min);
      if (max <= min) return null;
      const hidden = Number.isFinite(Number(raw.hidden?.value)) ? { label: str(raw.hidden.label, 80) || "Verdeckt", value: Math.round(Number(raw.hidden.value)) } : null;
      return { ...base, show: "number", free: raw.must !== true, prompt: str(raw.prompt, 240) || "Wie viel?", label: str(raw.prompt, 240) || "Gebot", min, max, hidden };
    }
    return null;
  }

  /** Does what a question asks for and returns it as a line of the story. */
  function settle(ask, reply = {}) {
    const item = { t: "table", show: ask.show, rule: ask.rule, look: ask.look, label: ask.label, by: ask.by || "figure", rolls: [], target: null, outcome: "", ...(ask.tracks?.length ? { tracks: ask.tracks } : {}) };
    let specs = ask.kind === "roll" ? ask.rolls : null;
    if (ask.kind === "compare") {
      item.rolls.push({ label: ask.left.label, add: [], total: ask.left.value }, { label: ask.right.label, add: [], total: ask.right.value });
      item.outcome = ask.left.value >= ask.right.value ? "erreicht" : "nicht erreicht";
    } else if (ask.kind === "choose") {
      const option = ask.options.find((o) => o.id === reply.option);
      item.choice = option.label;
      item.option = option.id;
      // A choice that carries rolls is rolled the moment it is made.
      if (option.rolls?.length) { specs = option.rolls; item.show = option.rolls.every((r) => r.draw) ? "draw" : "dice"; }
    } else if (ask.kind === "number") {
      item.number = reply.number;
      item.revealed = ask.hidden;
    }
    if (specs) {
      item.rolls = rollAll(table, specs);
      const totals = item.rolls.filter((r) => r.total != null);
      const aimed = item.rolls.filter((r) => r.target != null);
      // One roll against one goal, or two rolls against each other, have an outcome of the whole.
      if (aimed.length === 1 && aimed[0] === totals[0]) { item.target = aimed[0].target; item.outcome = aimed[0].outcome; }
      else if (!aimed.length && totals.length === 2) item.outcome = totals[0].total === totals[1].total ? "Gleichstand" : `${totals[0].total > totals[1].total ? totals[0].label : totals[1].label} liegt vorn`;
    }
    return item;
  }

  // ---- Steps -----------------------------------------------------------------------------

  /** A text the narrator wrote that must not reveal anything: links stay only where the figure knows the entry. */
  const guarded = (world, text) => mapRefs(str(text, 2000), (part) => { const e = findEntry(world, part.ref, part.text); return e?.known ? { ref: e.id, text: part.text } : part.text; });

  /**
   * Works off what the narrator owes: `game.todo` is the task at hand. It is saved before
   * each step, so a step that fails (or a server that stops) can be taken up again.
   */
  async function advance(world, emit) {
    const g = world.game;
    const show = (item) => emit({ t: "item", item: tell(world, item) });
    let invented = false;

    for (let step = 0; step < MAX_STEPS && g.todo; step++) {
      await save(world);
      const todo = g.todo;
      const reply = await narrate(world, todo, emit);

      if (reply.ruling.kind === "invent" && todo.kind === "act" && !invented) {
        invented = true;
        const notes = await invent(world, reply.ruling.need || todo.action, todo.action, emit);
        for (const n of notes) show({ t: "note", ...n });
        // The same action again, now that the rule exists.
        const made = notes.find((n) => n.rule)?.rule;
        g.todo = { ...todo, text: `${todo.text}\n\nDas Verfahren, das du verlangt hast, ist jetzt geschrieben${made ? ` (Regel ${made}, siehe „Seither geändert“)` : ""}. Wende es an; verlange kein weiteres.` };
        continue;
      }
      // Asking for yet another rule, or for one where none can be written, leaves the step owed.
      if (reply.ruling.kind === "invent") throw new PlayError("empty", "Der Erzähler hat keine Antwort gegeben. Mit „Weiter erzählen“ versucht er es noch einmal.");

      if (["no", "not-yours"].includes(reply.ruling.kind) && todo.kind === "act") {
        show({ t: "no", kind: reply.ruling.kind === "no" ? "impossible" : "not-yours", text: guarded(world, reply.text) || "Das geht hier nicht." });
        // Nothing happened, so what was on offer before is still on offer, and a question that was open stays open.
        g.options = reply.options.length ? reply.options : todo.offered || [];
        g.todo = null;
        g.refused = [];
        if (g.paused?.left) {
          g.ask = g.paused.ask;
          g.paused = null;
          emit({ t: "ask", ask: askView(g.ask) });
        }
        break;
      }

      // An ending by death or loss that nothing announced goes back once: the unforeseen hits
      // first as harm. If the narrator stays with it, it stands, and the look back says so.
      const ending = reply.effects.find((op) => op?.op === "end") || (FINAL.includes(reply.ruling.end) ? { kind: reply.ruling.end } : null);
      if (ending && !endCover(world, ending).covered) {
        if (!todo.warned) {
          emit({ t: "redo" });
          g.todo = { ...todo, warned: true, text: `${todo.text}\n\n${unseenEndTask(ending.kind)}` };
          continue;
        }
        lacked(world, [{ kind: "end", name: "ohne-vorzeichen", text: str(reply.text, 300) }]);
      }

      const notes = [];
      const text = takeText(world, reply.text, notes);
      if (text) show({ t: "tell", text });

      // A rule that is applied in front of the figure is a rule it now knows.
      const used = slug(reply.ruling.rule || reply.ask?.rule || "");
      const rule = used && world.rules.find((r) => r.id === used);
      if (rule && !rule.known) { rule.known = true; notes.push({ kind: "rule", entry: null, rule: rule.id, text: `Neue Regel: ${rule.name}` }); }

      const clockBefore = elapsed(world);
      const result = applyOps(world, reply.effects);
      // Every answer says how much time it took, and what moment it is now.
      const took = elapsed(world) - clockBefore;
      if (took > 0) notes.push({ kind: "span", entry: null, minutes: took, text: `Vergangen: ${spanWords(took)}`, now: g.clock.now || "" });
      notes.push(...result.notes);
      g.refused = [...result.refused, ...reply.broken.map((b) => `Nicht lesbar: ${b}`)];
      lacked(world, [...result.lacking, ...reply.broken.map((b) => ({ kind: "unread", name: "zeile", text: String(b).slice(0, 300) }))]);
      // Someone met and named in the same breath is simply new, under their name.
      const named = new Set(notes.filter((n) => n.entry && / heisst /.test(n.text)).map((n) => n.entry));
      const seen = new Set();
      for (const n of notes) {
        if (n.entry && named.has(n.entry) && n.text.startsWith("Neu im Kodex: ")) {
          const entry = world.entries.find((e) => e.id === n.entry);
          if (notes.some((m) => m.entry === n.entry && / heisst /.test(m.text)) && entry) { n.text = `Neu im Kodex: ${entry.name}`; n.merged = true; }
        } else if (n.entry && / heisst /.test(n.text) && notes.some((m) => m.entry === n.entry && m.merged)) continue;
        if (!seen.has(n.text)) { seen.add(n.text); const { merged, ...note } = n; show({ t: "note", ...note }); }
      }
      g.options = reply.ask ? [] : reply.options;
      g.todo = null;
      if (g.over) break;

      const taken = reply.ask ? takeAsk(world, reply.ask) : null;
      const ask = taken && !taken.failed ? taken : null;
      // A question left open or a match that halted waits for exactly one answer of the narrator.
      const kept = g.paused;
      g.paused = null;
      if (reply.ask && !ask) {
        const why = taken?.failed || [];
        lacked(world, [{ kind: "ask", name: str(reply.ask.kind, 40) || "ohne-art", text: `${why.join(" ")} ${JSON.stringify(reply.ask).slice(0, 300)}`.trim() }]);
        // The story has said that something is decided at the table: the narrator puts the question once more, properly.
        if (!todo.again) {
          emit({ t: "busy", text: "Der Spieltisch wird gedeckt." });
          g.paused = kept;
          g.todo = { kind: "again", action: todo.action, again: true, text: askAgainTask(reply.ask, why) };
          continue;
        }
        g.refused.push(`@ask war nicht brauchbar und wurde nicht gestellt${why.length ? ` (${why.join(" ")})` : ""}: ${JSON.stringify(reply.ask).slice(0, 200)}`);
      }
      if (ask?.auto) {
        const item = tell(world, settle(ask));
        emit({ t: "item", item });
        g.todo = { kind: "result", action: todo.action, text: resultTask(item, ask.warnings.length ? `Hinweis: ${ask.warnings.join(" ")}\n` : "") };
        continue;
      }
      if (ask) {
        g.ask = { ...ask, action: todo.action };
        emit({ t: "ask", ask: askView(g.ask) });
        break;
      }

      // A new unit of time has begun: what the calendar holds for it comes in by itself.
      if (g.rolled) {
        g.rolled = false;
        g.todo = { kind: "calendar", text: calendarTask(world) };
        continue;
      }
    }
    await save(world);
  }

  // ---- What the player can do ------------------------------------------------------------

  function ready(world) {
    const g = world.game;
    if (!g) throw new PlayError("no-game", "In dieser Welt läuft kein Spiel.");
    if (g.over) throw new PlayError("over", "Diese Geschichte ist zu Ende.");
    return g;
  }

  return {
    /**
     * Asks for what lies just beyond what the figure knows: places, people and things that
     * hold from then on, so that the figure finds them instead of having them made up when
     * the player asks. Changes nothing itself; `settleAhead` takes the answer into a world.
     */
    async ahead(world) {
      const g = ready(world);
      const mark = { figure: g.figure, turn: g.turn, scene: g.scene.n, place: g.place };
      const base = g.base?.text || renderWorld(world);
      const meta = await claude.ask({ system: `${NARRATOR}\n\n${base}`, prompt: stepPrompt(world, aheadTask(world)), model: players.ahead.model, effort: players.ahead.effort, signal });
      const items = String(meta.text || "")
        .split("\n")
        .map((line) => line.trim().replace(/,$/, ""))
        .filter((line) => line.startsWith("{"))
        .map((line) => { try { return JSON.parse(line); } catch { return null; } })
        .filter(Boolean);
      return { mark, items, meta };
    },

    /** Takes what `ahead` brought into the world as it is now, unless the game has moved on to another figure. */
    async settleAhead(world, { mark, items = [], meta = null }) {
      const g = world.game;
      if (!g || g.over || g.figure !== mark.figure) return 0;
      const taken = takeAhead(world, items, (entry) => entryBlock(world, entry));
      g.ahead = { turn: mark.turn, scene: mark.scene, place: mark.place, taken: (g.ahead?.taken || 0) + taken };
      if (meta) {
        tallyRequest((g.usage.ahead ||= { requests: 0, ms: 0, listPriceUsd: 0 }), meta);
        if (meta.limits) noteLimits(g.usage, meta.limits);
      }
      await save(world);
      return taken;
    },

    /**
     * Writes the questions with which the player may shape the figure, for one world and
     * role. Optional: a game can start without it. The sheet is kept with the world until
     * the game starts, so the answers can be checked against it.
     */
    async sheet(world, input = {}) {
      if (world.status !== "ready") throw new PlayError("not-ready", "Diese Welt ist noch nicht fertig geschrieben.");
      if (!world.rules?.length) throw new PlayError("no-rules", "Dieser Welt fehlt noch die Spielweise.");
      if (world.game && !world.game.over) throw new PlayError("running", "In dieser Welt läuft schon ein Spiel.");
      const role = world.roles.find((r) => r.id === input.role) || null;
      const knowledge = KNOWLEDGE.includes(input.knowledge) ? input.knowledge : "little";
      const meta = await claude.ask({ system: BUILDER, prompt: sheetPrompt(world, role, { text: str(input.text, 1200), knowledge, wishes: wishList(input.wishes, 16) }), model: players.sheet.model, effort: players.sheet.effort, signal });
      const sheet = takeSheet(world, parseObject(meta.text));
      if (!sheet.questions.length) throw new PlayError("empty", "Es kamen keine brauchbaren Fragen zurück.");
      world.draft = { role: role?.id || null, sheet };
      await save(world);
      return sheet;
    },

    /** Starts a game: a figure, what it knows, and the first scene. */
    async begin(world, input, emit = () => {}) {
      if (world.status !== "ready") throw new PlayError("not-ready", "Diese Welt ist noch nicht fertig geschrieben.");
      if (!world.rules?.length) throw new PlayError("no-rules", "Dieser Welt fehlt noch die Spielweise.");
      if (world.game && !world.game.over) throw new PlayError("running", "In dieser Welt läuft schon ein Spiel.");
      const g = startGame(world, input || {});
      g.todo = { kind: "opening", text: openingTask(world, world.roles.find((r) => r.id === g.role) || null) };
      await advance(world, emit);
    },

    /**
     * The player says what the figure does. With `travel`, the id of a place, it is a journey
     * chosen on the map: the program adds the way and what falls due on it, and the narrator
     * tells it in one answer.
     */
    async act(world, text, emit = () => {}, { travel = null } = {}) {
      const g = ready(world);
      if (g.ask && !freeOf(g.ask)) throw new PlayError("asked", "Hier führt kein Weg vorbei: Der Spieltisch wartet auf deine Antwort.");
      if (g.todo) throw new PlayError("owed", "Der letzte Zug ist noch nicht zu Ende erzählt.");
      const journey = travel ? travelPlan(world, travel) : null;
      if (journey?.error) throw new PlayError("travel", journey.error);
      const action = str(text, 1200) || (journey ? `Ich ${journey.near ? "gehe" : "reise"} nach ${journey.toName}.` : "");
      if (!action) throw new PlayError("empty", "Es fehlt, was die Figur tut.");
      const task = journey ? `${actTask(action)}\n\n${travelTask(world, journey)}` : actTask(action);
      // A question the figure is free to leave is left by doing something else. It waits for
      // the narrator's one answer: refused, it is open again; taken up again, it comes back as it stood.
      const left = g.ask;
      if (left) {
        g.ask = null;
        g.paused = { ask: left, left: true };
      }
      g.lull ||= { turn: g.turn }; // a game from before the world moved by itself starts counting now
      g.turn += 1;
      const offered = g.options;
      g.options = [];
      emit({ t: "item", item: tell(world, { t: "act", text: action }) });
      g.todo = { kind: "act", action, text: left ? `${task}\n\n${elseTask(left)}` : task, offered };
      await advance(world, emit);
    },

    /** The player answers the table: rolls, steps back, chooses, or names a number. */
    async answer(world, reply, emit = () => {}) {
      const g = ready(world);
      const ask = g.ask;
      if (!ask || ask.id !== reply?.id) throw new PlayError("no-ask", "Diese Frage ist nicht mehr offen.");
      const hint = ask.warnings.length ? `Hinweis: ${ask.warnings.join(" ")}\n` : "";
      let todo;
      if (ask.kind === "match") {
        const option = ask.options.find((o) => o.id === reply.option);
        let played;
        try {
          played = playRound(world, table, ask, reply);
        } catch (err) {
          if (err instanceof MatchError) throw new PlayError("bad-answer", err.message);
          throw err;
        }
        // What the table called mortal and the player dared all the same is theirs from here on.
        if (ask.final && ask.free && !ask.risked) { ask.risked = true; takeRisk(world, { label: ask.label, price: ask.price, final: ask.final }); }
        if (option.final && !option.risked && (ask.free || ask.options.some((o) => !o.final))) { option.risked = true; takeRisk(world, { label: `${ask.label}: ${option.label}`, price: option.note, final: option.final }); }
        let end = played.end;
        // The next round is dealt at once. If nothing is left to choose, the match is over.
        if (!end && !dealRound(world, table, ask)) end = { ...closeItem(ask, played.item, { id: "keine-wahl", label: ask.stuck || "Dir bleibt keine Möglichkeit mehr" }), own: true };
        emit({ t: "item", item: tell(world, played.item) });
        if (!end) {
          emit({ t: "ask", ask: askView(ask) });
          await save(world);
          return;
        }
        g.ask = null;
        g.paused = end.pause ? { ask, deal: true } : null;
        g.todo = { kind: "result", action: ask.action, text: matchTask(ask, end, hint) };
        await advance(world, emit);
        return;
      }
      if (ask.kind === "roll" && reply.back === true) {
        if (!ask.optional) throw new PlayError("must", "Hier gibt es kein Zurück mehr.");
        emit({ t: "item", item: tell(world, { t: "note", kind: "back", entry: null, text: `Du lässt es bleiben: ${ask.label}` }) });
        todo = { kind: "back", action: ask.action, text: backTask(ask) };
      } else {
        const given = {};
        if (ask.kind === "choose") {
          if (!ask.options.some((o) => o.id === reply.option)) throw new PlayError("bad-answer", "Diese Möglichkeit gibt es nicht.");
          given.option = reply.option;
        }
        if (ask.kind === "number") {
          const n = Math.round(Number(reply.number));
          if (!Number.isFinite(n) || n < ask.min || n > ask.max) throw new PlayError("bad-answer", `Eine Zahl von ${ask.min} bis ${ask.max}.`);
          given.number = n;
        }
        // What the table called mortal and the player dared all the same is theirs from here on.
        const option = ask.kind === "choose" ? ask.options.find((o) => o.id === given.option) : null;
        if (ask.kind === "roll" && ask.final && ask.optional) takeRisk(world, { label: ask.label, price: ask.price, final: ask.final });
        if (option?.final && ask.options.some((o) => !o.final)) takeRisk(world, { label: `${ask.label}: ${option.label}`, price: option.note, final: option.final });
        const item = tell(world, settle(ask, given));
        emit({ t: "item", item });
        todo = { kind: "result", action: ask.action, text: resultTask(item, hint) };
      }
      // From here on the result stands, whatever happens to the telling of it.
      g.ask = null;
      g.todo = todo;
      await advance(world, emit);
    },

    /** Takes up a step that was owed, after an error or a restart. */
    async resume(world, emit = () => {}) {
      const g = ready(world);
      if (!g.todo) throw new PlayError("nothing", "Es steht nichts aus.");
      await advance(world, emit);
    },
  };
}
