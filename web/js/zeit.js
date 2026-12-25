// Time in ordinary spans: minutes, hours, days, weeks, months, years. The server counts with
// these and the page words them the same way, so both read this file.

export const MINUTE = 1;
export const HOUR = 60;
export const DAY = 24 * HOUR;
export const WEEK = 7 * DAY;
export const YEAR = 365 * DAY;
export const MONTH = YEAR / 12;

const KEYS = [
  [/^(min|minute|minuten|minutes)$/, MINUTE],
  [/^(h|std|stunde|stunden|hour|hours)$/, HOUR],
  [/^(tag|tage|tagen|nacht|naechte|nächte|day|days)$/, DAY],
  [/^(woche|wochen|week|weeks)$/, WEEK],
  [/^(monat|monate|monaten|month|months)$/, MONTH],
  [/^(jahr|jahre|jahren|year|years)$/, YEAR],
  [/^(jahrzehnt|jahrzehnte|jahrzehnten|decade|decades)$/, 10 * YEAR],
  [/^(jahrhundert|jahrhunderte|century|centuries)$/, 100 * YEAR],
];
const lengthOf = (word) => KEYS.find(([re]) => re.test(String(word).toLowerCase()))?.[1] || 0;

const NUMBERS = { ein: 1, eine: 1, einen: 1, einer: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, halbe: 0.5, halben: 0.5, halber: 0.5 };
const numberOf = (raw) => (typeof raw === "number" ? raw : NUMBERS[String(raw).toLowerCase()] ?? Number(String(raw).replace(",", ".")));

/**
 * Minutes in a span, however it was written: `{ hours: 2, minutes: 30 }`, `{ amount: 3, of: "Tage" }`,
 * a number of minutes, or words such as "vier Stunden". Zero for anything that is no span.
 */
export function minutesOf(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : 0;
  if (typeof raw === "string") {
    let sum = 0;
    for (const m of raw.matchAll(/(\d+(?:[.,]\d+)?|[a-zäöüß]+)\s+([a-zäöüß]+)/gi)) {
      const n = numberOf(m[1]);
      const len = lengthOf(m[2]);
      if (len && Number.isFinite(n) && n > 0) sum += n * len;
    }
    return sum || lengthOf(raw.trim());
  }
  if (!raw || typeof raw !== "object") return 0;
  if ("amount" in raw || "of" in raw) {
    const n = numberOf(raw.amount ?? 1);
    return Number.isFinite(n) && n > 0 ? n * lengthOf(raw.of) : 0;
  }
  let sum = 0;
  for (const [key, value] of Object.entries(raw)) {
    const n = numberOf(value);
    const len = lengthOf(key);
    if (len && Number.isFinite(n) && n > 0) sum += n * len;
  }
  return sum;
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** A span in words, as coarse as its size allows: "20 Minuten", "1 Stunde 30 Minuten", "3 Tage", "2 Jahre". */
export function spanWords(minutes) {
  const m = Math.round(Number(minutes) || 0);
  if (m <= 0) return "keine Zeit";
  if (m < HOUR) return count(m, "Minute", "Minuten");
  if (m < DAY) {
    const h = Math.floor(m / HOUR);
    const rest = m - h * HOUR;
    return count(h, "Stunde", "Stunden") + (rest && h < 6 ? ` ${count(rest, "Minute", "Minuten")}` : "");
  }
  if (m < 2 * WEEK) {
    const d = Math.floor(m / DAY);
    const h = Math.round((m - d * DAY) / HOUR);
    return count(d, "Tag", "Tage") + (h && d < 3 ? ` ${count(h, "Stunde", "Stunden")}` : "");
  }
  if (m < 2 * MONTH) return m % WEEK === 0 ? count(m / WEEK, "Woche", "Wochen") : count(Math.round(m / DAY), "Tag", "Tage");
  if (m < 2 * YEAR) return count(Math.round(m / MONTH), "Monat", "Monate");
  const years = Math.round(m / YEAR);
  return count(years, "Jahr", "Jahre");
}

/** How far a unit of the world's time has gone, in words. */
export function shareWords(share) {
  const s = Number(share) || 0;
  return s >= 0.85 ? "fast vorbei" : s >= 0.6 ? "zu gut der Hälfte vorbei" : s >= 0.4 ? "etwa zur Hälfte vorbei" : s >= 0.15 ? "ein Stück weit vorbei" : "hat eben begonnen";
}

/** A guess at how long a unit lasts, from its name alone; zero when the name does not say. */
/** A span after "vor": "vor 9 Jahren", "vor 3 Tagen". */
export const agoWords = (minutes) => `vor ${spanWords(minutes).replace(/\b(Jahre|Monate|Tage)\b/g, "$1n")}`;

/**
 * A span rounded up to what `spanWords` can say: whoever lets that much time pass has let at
 * least `minutes` pass. For «the next day begins in …».
 */
export function spanAtLeast(minutes) {
  const m = Math.ceil(Number(minutes) || 0);
  const up = (step) => Math.ceil(m / step) * step;
  if (m < 6 * HOUR) return m;
  if (m < 3 * DAY) return up(HOUR);
  if (m < 2 * MONTH) return up(DAY);
  if (m < 2 * YEAR) return up(MONTH);
  return up(YEAR);
}

/**
 * Where in a day a moment falls, in minutes after midnight, guessed from its words
 * («früher Morgen», «gegen Mittag»). Used once, to place the start of a story inside its first
 * day when nobody said the hour. -1 when the words say nothing.
 */
export function dayTime(words) {
  const w = String(words || "").toLowerCase();
  const clock = w.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*uhr\b/);
  if (clock && Number(clock[1]) < 24) return Number(clock[1]) * HOUR + Number(clock[2] || 0);
  const table = [
    [/mitternacht/, 0], [/vormittag/, 10], [/nachmittag/, 15], [/mittag/, 12],
    [/morgengrauen|tagesanbruch|sonnenaufgang|früh(?:er|en|e)? morgen|in der frühe|frühmorgens/, 6],
    [/morgen|früh/, 7], [/dämmer|sonnenuntergang|abend/, 19], [/nacht/, 23],
  ];
  for (const [re, hour] of table) if (re.test(w)) return hour * HOUR;
  return -1;
}

export function guessUnit(name) {
  const n = String(name || "").toLowerCase();
  if (/jahrhundert/.test(n)) return 100 * YEAR;
  if (/jahrzehnt|dekade/.test(n)) return 10 * YEAR;
  if (/jahreszeit|saison|herbst|winter|frühling|sommer/.test(n)) return YEAR / 4;
  if (/jahr/.test(n)) return YEAR;
  if (/monat|mond/.test(n)) return MONTH;
  if (/woche/.test(n)) return WEEK;
  if (/schicht|wache/.test(n)) return 8 * HOUR;
  if (/stunde/.test(n)) return HOUR;
  if (/tag|nacht|morgen|abend/.test(n)) return DAY;
  return 0;
}
