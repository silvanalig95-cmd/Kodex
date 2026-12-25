// «Verbrauch»: what the requests of this world and its story have used, as the server counted it.
// The subscription is not billed per token, so the page shows the figures that say something
// about it: how full its windows are, how much was sent and received, and whether that grows.

import { h, s } from "./dom.js";

const num = (n) => Math.round(Number(n) || 0).toLocaleString("de-CH");
const pct = (share) => `${Math.round((Number(share) || 0) * 100)} %`;

/** When a window of the subscription starts anew, in plain words. */
function resets(at) {
  if (!at) return "";
  const d = new Date(at * 1000);
  if (Number.isNaN(d.getTime())) return "";
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
  return sameDay ? `neu ab ${time} Uhr` : `neu ab ${d.toLocaleDateString("de-CH", { weekday: "long" })}, ${time} Uhr`;
}

function meter(label, share, note) {
  const p = Math.max(0, Math.min(1, Number(share) || 0));
  return h("div", { class: "verbrauch-fenster" },
    h("div", { class: "reihe" }, h("b", {}, label), h("span", {}, `${pct(p)} belegt`), note && h("span", { class: "leise" }, note)),
    h("div", { class: `pegel ${p >= 0.8 ? "voll" : ""}`, role: "img", "aria-label": `${label}: ${pct(p)} belegt` }, h("i", { style: `width:${Math.round(p * 100)}%` })));
}

/** The course of a story: one thin bar per request, the part from the cache drawn lighter. */
function course(series) {
  const rows = series.filter((r) => r[1] > 0);
  if (rows.length < 3) return null;
  const top = Math.max(...rows.map((r) => r[1]));
  const W = 300, H = 56, step = W / rows.length, w = Math.max(1, Math.min(8, step - 1));
  return s("svg", { class: "verlauf", viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", role: "img", "aria-label": `Gesendete Tokens je Anfrage, von ${num(rows[0][1])} zu Beginn bis ${num(rows.at(-1)[1])} zuletzt` },
    rows.flatMap((r, i) => {
      const all = (r[1] / top) * H, cached = (Math.min(r[2], r[1]) / top) * H, x = i * step;
      return [s("rect", { x, y: H - all, width: w, height: all - cached, class: "neu" }), s("rect", { x, y: H - cached, width: w, height: cached, class: "alt" })];
    }));
}

/** The section of the Ansicht window. Null while nothing was counted yet. */
export function usageBlock(book) {
  const u = book.world?.usage;
  if (!u) return null;
  const st = u.story, lim = u.limits, win = u.window;
  const recent = (st?.recent || []).filter((r) => r.input > 0);
  const mean = (key) => (recent.length ? recent.reduce((a, r) => a + r[key], 0) / recent.length : 0);
  const worldChars = recent.at(-1)?.world || 0;
  const first = st?.series?.find((r) => r[4] > 0)?.[4] || 0;
  const row = (name, value) => h("div", { class: "zeile" }, h("dt", {}, name), h("dd", {}, value));
  return [
    h("h3", {}, "Verbrauch"),
    lim && typeof lim.fiveHour === "number" && [
      meter("5-Stunden-Fenster", lim.fiveHour, resets(lim.fiveHourResetsAt)),
      typeof lim.week === "number" && meter("Woche", lim.week, resets(lim.weekResetsAt)),
      h("p", { class: "leise" }, "Stand deines Abos nach der letzten Anfrage dieser Geschichte. Darin steckt alles, was du mit Claude machst, nicht nur dieses Spiel."),
      win && win.requests > 1 && h("p", { class: "leise" }, `Im laufenden 5-Stunden-Fenster hat diese Geschichte ${num(win.requests)} Anfragen gestellt; in dieser Zeit ging der Stand von ${pct(win.from)} auf ${pct(win.to)}.`)],
    !lim && h("p", { class: "leise" }, "Den Stand deines Abos meldet Claude erst mit der nächsten Anfrage."),
    st && [h("h4", {}, "Diese Geschichte"),
      h("dl", {},
        row("Anfragen", st.ahead?.requests ? `${num(st.requests)}, davon ${num(st.ahead.requests)} im Hintergrund` : num(st.requests)),
        st.tokens && row("Gesendet", `${num(st.tokens.input + (st.ahead?.input || 0))} Tokens, davon ${pct((st.tokens.cached + (st.ahead?.cached || 0)) / Math.max(1, st.tokens.input + (st.ahead?.input || 0)))} aus dem Zwischenspeicher`),
        st.tokens && row("Erhalten", `${num(st.tokens.output + (st.ahead?.output || 0))} Tokens`),
        recent.length > 0 && row(`Je Anfrage (letzte ${recent.length})`, `${num(mean("input"))} gesendet, ${num(mean("output"))} erhalten`),
        worldChars > 0 && row("Weltentext je Anfrage", first && first !== worldChars ? `${num(worldChars)} Zeichen (zu Beginn ${num(first)})` : `${num(worldChars)} Zeichen`)),
      course(st.series || []),
      course(st.series || []) && h("p", { class: "leise fine" }, "Jeder Strich ist eine Anfrage: so viel wurde gesendet. Der helle Teil kam aus dem Zwischenspeicher und zählt nur zu einem Bruchteil.")],
    u.built && [h("h4", {}, "Welt schreiben"),
      h("dl", {}, row("Anfragen", num(u.built.requests)), row("Gesendet", `${num(u.built.input)} Tokens`), row("Erhalten", `${num(u.built.output)} Tokens`))],
    h("p", { class: "leise fine" }, "Bei jeder Anfrage geht die ganze Welt mit, damit nichts vergessen wird. Solange du zügig spielst, kommt sie aus dem Zwischenspeicher; nach einer längeren Pause wird sie einmal neu gesendet, und dieser eine Zug belegt deutlich mehr. Auf einem kleineren Abo ist das Kontingent kleiner: Derselbe Zug belegt dort einen entsprechend grösseren Anteil."),
    (st?.listPriceUsd || u.built?.listPriceUsd) && h("p", { class: "leise fine" }, `Zum Vergleich: Über die bezahlte Schnittstelle hätte das bisher rund ${((st?.listPriceUsd || 0) + (u.built?.listPriceUsd || 0)).toFixed(2)} US-Dollar gekostet. Mit dem Abo zahlst du das nicht.`),
  ];
}
