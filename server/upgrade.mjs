// Bringing a world written for an earlier level of the framework up to the newest one,
// without losing what was played. Two parts:
//   settleShape   free and done on every load: the world gets the places for what did not
//                 exist when it was written. It plays on as before.
//   upgradeWorld  asked for by the player: the world builder reads the world as it stands,
//                 with everything that happened in it, and writes what the newer level
//                 knows and this world never got: where places lie, where people are, how
//                 they hang together, profiles, what happened before, headings for the sheet.
// Nothing that is written is changed or taken away. The upgrade only adds.

import { PLACE_SIZE_HELP, PLACE_SIZES, TIE_SORTS } from "../web/js/vocab.js";
import { addTie, setWhere, settleFabric } from "./fabric.mjs";
import { figureOf } from "./game.mjs";
import { renderWorld } from "./narrate.mjs";
import { repairPrompt, SHEET_HELP, SYSTEM } from "./prompts.mjs";
import { addEntry, findEntry, formOf, LEVEL, list, normalizeProps, nowMinutes, settleKinds, settleLinks, slug, str } from "./world.mjs";
import { createLineReader } from "./worldgen.mjs";

export const levelOf = (world) => Number(world.level) || 1;

/** Gives a world the places for what did not exist when it was written. Costs nothing and changes no content. */
export function settleShape(world) {
  world.ties ||= [];
  world.works ||= [];
  world.conditions ||= [];
  if (world.premise) settleKinds(world);
  return world;
}

/** Whether there is something the builder could add to this world. */
export const canUpgrade = (world) => world.status === "ready" && levelOf(world) < LEVEL;

const SIZES = PLACE_SIZE_HELP;

export function upgradePrompt(world) {
  const played = !!world.game;
  const loose = (world.traits || []).filter((t) => !t.group);
  const g = world.game;
  const since = played ? g.log.slice(g.base?.logFrom ?? g.log.length).map((l) => `- ${l.text}`).join("\n") : "";
  return `# Aufgabe: Eine bestehende Welt nachführen

Diese Welt wurde geschrieben, bevor der Kodex festhalten konnte, wie Einträge zusammenhängen. ${played ? "In ihr wird bereits gespielt. " : ""}Lies sie so, wie sie dasteht, und schreibe das Gefüge, das in ihren Texten schon steckt: wo Orte liegen, wo Leute sind, wer zu wem gehört und wie man zueinander steht, kurze Steckbriefe, und was vor Beginn geschah.

Du erfindest dabei nichts Neues. Jede Zeile gibt wieder, was aus dem Geschriebenen hervorgeht oder zwingend daraus folgt. Wo die Texte nichts hergeben, schreibst du nichts. Nichts, was schon geschrieben ist, wird geändert.

## Die Welt, wie sie dasteht
${renderWorld(world)}
${since ? `\n## Seither geändert\n${since}\n` : ""}${played ? `\n## Die Spielfigur\n${figureOf(world).id} · ${figureOf(world).name}, zurzeit hier: ${g.place || "(noch nirgends)"}. Was als [bekannt] geführt wird, weiss sie; alles andere nicht.\n` : ""}
## Was du schreibst
Eine Zeile JSON je Angabe, in dieser Reihenfolge. Die Kennungen ("id", "a", "b", "in", "at") sind die Kennungen der Einträge oben, genau so geschrieben.

1. Lage der Orte, für jeden Ort eine Zeile:
{"type":"place","id":"kennung","in":"kennung des grösseren Ortes, in dem er liegt","size":"raum"}
- "size": ${SIZES}. "in" fehlt beim grössten Ort und überall, wo die Texte es nicht sagen. Was im selben Gebäude oder Fahrzeug liegt, ist ein Raum darin.

2. Aufenthalt, für Leute, Wesen, Gruppen und Dinge mit festem Platz:
{"type":"where","id":"kennung","at":"kennung des Ortes","known":true}
- "known": ${played ? "true, wenn die Spielfigur nach dem, was sie weiss, davon weiss; sonst false" : "true, wenn man es hier allgemein weiss"}. Was jemand bei sich trägt, hat keinen eigenen Aufenthalt.

3. Steckbriefe, für Einträge, über die die Texte solche Angaben machen:
{"type":"props","id":"kennung","props":[{"name":"Alter","text":"um die fünfzig","known":true}]}
- Kurze Angaben, die man auf einen Blick lesen will: bei Leuten Alter, Herkunft, Beruf oder Stand, Erscheinung; bei Orten Einwohner, Herrschaft, wofür er bekannt ist; bei Dingen Material, Wert, Zustand; bei Gruppen Sitz, Grösse, Erkennungszeichen. Höchstens vier je Eintrag, jede wenige Wörter lang, nur was dasteht. Keine Angabe, die bloss die Zusammenfassung des Eintrags wiederholt (kein „Art“, kein „Zweck“), und keine namens „Lage“: wo etwas liegt, steht schon unter 1 und 2. Ein Eintrag, über den es nichts Derartiges zu sagen gibt, bekommt keine Zeile. "known":false bei dem, was ${played ? "die Spielfigur noch nicht weiss" : "verborgen ist"}.

4. Verbindungen:
{"type":"tie","sort":"member","a":"kennung","b":"kennung","role":"Rang oder Amt","known":true,"common":true}
{"type":"tie","sort":"kin","a":"kennung","b":"kennung","word":"Tochter von","back":"Mutter von","known":false,"common":true}
{"type":"tie","sort":"stance","a":"kennung","b":"kennung","level":-2,"text":"weshalb","known":false,"common":false}
{"type":"tie","sort":"way","a":"ort","b":"ort","lasts":"2 Stunden","text":"wie der Weg ist","known":true,"common":true}
${Object.entries(TIE_SORTS).map(([id, s]) => `- ${id}: ${s.hint}`).join("\n")}
- "common": true, wenn man es in dieser Welt allgemein weiss; false, wenn es verborgen ist. "known": ${played ? "true nur, wenn die Spielfigur es nach dem Stand oben schon weiss (es steht in einer Tatsache, die als bekannt geführt wird, oder sie hat es erlebt)" : "dasselbe wie \"common\""}.
- Die Spielfigur${played ? ` (${figureOf(world).id})` : ""} kann ein Ende einer Verbindung sein: wer sie begleitet ("company"), wie jemand zu ihr steht ("stance"), wozu sie gehört.
- Kein bekannter Text einer Verbindung verrät etwas Versiegeltes.

5. Was vor Beginn geschah, höchstens sechs Einträge, und nur Ereignisse, von denen die Texte oben ausdrücklich reden:
{"type":"entry","kind":"ereignisse","id":"kennung","name":"Name","summary":"ein Satz","when":"in den Worten der Welt","ago":"9 Jahre","known":true,"facts":[{"text":"…","status":"fixed","known":true}]}
- Tatsachen nur aus dem, was schon geschrieben steht, mit Verweisen [[kennung|Wortlaut]] auf die Beteiligten. "known" wie bei den Verbindungen${played ? " (ob die Spielfigur davon weiss)" : ""}; versiegelte Tatsachen bleiben "known":false.
${loose.length ? `
6. Überschriften für den Bogen, für diese Werte, die noch keine haben: ${loose.map((t) => `${t.id} (${t.name})`).join(", ")}
{"type":"trait","id":"kennung","group":"Eigenschaften","base":null}
${SHEET_HELP}
` : ""}
## Ausgabe
Nur die Zeilen.`;
}

/**
 * Takes one line of the builder's answer into the world. Returns what it added, in a word,
 * or null if the line added nothing. What is written is never overwritten.
 */
export function takeUpgradeLine(world, obj) {
  const played = !!world.game;
  const entry = (ref) => (ref ? findEntry(world, ref) : null);
  if (obj?.type === "place") {
    const e = entry(obj.id);
    if (!e || formOf(world, e) !== "place") return null;
    const had = `${e.in || ""}|${e.size || ""}`;
    const outer = obj.in ? entry(obj.in) : null;
    if (!e.in && outer && formOf(world, outer) === "place") setWhere(world, e, outer); // refuses a circle by itself
    if (!e.size && PLACE_SIZES.some(([id]) => id === obj.size)) e.size = obj.size;
    return `${e.in || ""}|${e.size || ""}` === had ? null : "places";
  }
  if (obj?.type === "where") {
    const e = entry(obj.id), place = entry(obj.at);
    if (!e || !place || e.at || e.holder || e.figure || formOf(world, e) === "place" || formOf(world, place) !== "place") return null;
    e.at = place.id;
    e.atKnown = e.known && obj.known === true;
    return "where";
  }
  if (obj?.type === "props") {
    const e = entry(obj.id);
    if (!e) return null;
    const have = new Set((e.props || []).map((p) => slug(p.name)));
    const fresh = normalizeProps(obj.props, true).filter((p) => !have.has(slug(p.name)));
    if (!fresh.length) return null;
    for (const p of fresh) { p.common = p.known; p.known = e.known && p.known; }
    e.props = [...(e.props || []), ...fresh].slice(0, 12);
    return "props";
  }
  if (obj?.type === "tie") {
    const a = entry(obj.a), b = entry(obj.b);
    if (!a || !b || a === b) return null;
    if (obj.sort === "way" && (formOf(world, a) !== "place" || formOf(world, b) !== "place")) return null;
    const before = world.ties.length;
    const tie = addTie(world, { ...obj, a: a.id, b: b.id, known: undefined }, "upgrade", { now: nowMinutes(world) });
    if (world.ties.length === before) return null; // the world already has this tie
    tie.common = obj.common != null ? obj.common === true : obj.known !== false;
    // In a world that is being played, only what the figure knows shows; a new figure gets what everyone knows.
    tie.known = played ? obj.known === true && a.known && b.known : tie.common;
    return "ties";
  }
  if (obj?.type === "entry") {
    const kind = world.premise.kinds.find((k) => k.id === slug(obj.kind));
    if (!kind || !["event", "text"].includes(kind.form)) return null;
    const e = addEntry(world, { ...obj, kind: kind.id }, "upgrade");
    if (!e) return null;
    const common = obj.common != null ? obj.common === true : obj.known !== false;
    e.common = common;
    for (const f of e.facts) { f.common = common && f.known; f.origin = "upgrade"; }
    if (played) { e.known = obj.known === true; for (const f of e.facts) f.known = e.known && f.known; }
    return "entries";
  }
  if (obj?.type === "trait") {
    const t = (world.traits || []).find((x) => x.id === slug(obj.id));
    const group = str(obj.group, 40);
    if (!t || t.group || !group) return null;
    t.group = group;
    const base = obj.base ? (world.traits.find((x) => x.id === slug(obj.base)) || null) : null;
    if (base && base !== t && !t.base) t.base = base.id;
    return "traits";
  }
  return null;
}

/**
 * Brings `world` up to the newest level. `ctx` brings `ask` (the line to Claude), `save`,
 * and optionally `backup` (keeps a copy of the world as it was), `writer`, `signal`, `emit`.
 * Returns what was added: `{ from, to, added: { places, where, props, ties, entries, traits } }`.
 */
export async function upgradeWorld(world, ctx) {
  settleShape(world);
  const from = levelOf(world);
  if (world.status !== "ready") throw Object.assign(new Error("Diese Welt ist noch nicht fertig geschrieben."), { code: "not-ready" });
  if (from >= LEVEL) return { from, to: from, added: {} };
  await ctx.backup?.(world, `stand-${from}`);
  const writer = ctx.writer || { model: "sonnet", effort: "low" };
  const prompt = upgradePrompt(world);
  const meta = { requests: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0, listPriceUsd: 0 };
  const started = Date.now();
  let added = {};
  for (let attempt = 1, request = prompt; ; attempt++) {
    // Read into a copy first: a broken answer leaves the world as it was.
    const copy = structuredClone(world);
    added = {};
    let seen = 0;
    const reader = createLineReader((obj) => { seen++; const what = takeUpgradeLine(copy, obj); if (what) added[what] = (added[what] || 0) + 1; });
    const r = await ctx.ask({ system: SYSTEM, prompt: request, ...writer, signal: ctx.signal }, (piece) => { reader.feed(piece); ctx.emit?.({ t: "tick" }); });
    reader.end();
    meta.requests++;
    meta.model = r.model;
    meta.inputTokens += r.tokens?.input || 0;
    meta.cachedTokens += r.tokens?.cached || 0;
    meta.outputTokens += r.tokens?.output || 0;
    meta.listPriceUsd += r.listPriceUsd || 0;
    meta.limits = r.limits;
    if (seen > 0) {
      for (const key of Object.keys(world)) delete world[key];
      Object.assign(world, copy);
      break;
    }
    if (attempt >= 2) throw Object.assign(new Error("Der Weltenbauer hat keine verwertbare Zeile geschrieben."), { code: "shape" });
    request = repairPrompt(prompt, r.text, "Keine Zeile war im verlangten Format.");
  }
  settleLinks(world);
  settleFabric(world);
  world.level = LEVEL;
  (world.upgrades ||= []).push({ from, to: LEVEL, at: new Date().toISOString(), added, ms: Date.now() - started, ...meta });
  if (world.game) {
    // The narrator reads the world anew at its next step, and is told what came with the upgrade.
    world.game.base = null;
    const parts = summaryWords(added);
    world.game.log.push({ turn: world.game.turn, unit: world.game.clock.unit, text: `Der Kodex dieser Welt wurde nachgeführt${parts ? ` (${parts})` : ""}. Lage, Aufenthalt, Verbindungen und Steckbriefe stehen jetzt bei den Einträgen; sie geben wieder, was schon galt.` });
  }
  await ctx.save(world);
  return { from, to: LEVEL, added };
}

const WORDS = { places: ["Ort eingeordnet", "Orte eingeordnet"], where: ["Aufenthalt", "Aufenthalte"], props: ["Steckbrief", "Steckbriefe"], ties: ["Verbindung", "Verbindungen"], entries: ["Eintrag zur Vorgeschichte", "Einträge zur Vorgeschichte"], traits: ["Wert mit Überschrift", "Werte mit Überschrift"] };

/** What an upgrade added, in words: "14 Orte eingeordnet, 31 Verbindungen". */
export const summaryWords = (added) => Object.entries(WORDS).filter(([key]) => added?.[key] > 0).map(([key, [one, many]]) => `${added[key]} ${added[key] === 1 ? one : many}`).join(", ");
