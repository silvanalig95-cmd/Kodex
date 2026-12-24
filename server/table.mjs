// The table: everything in the game that is left to chance or settled by counting.
// The narrator says what is to be rolled, drawn or compared; the program does it and
// keeps the result. Nobody can roll again.

import { randomInt } from "node:crypto";

const DICE = /^\s*(\d{0,2})\s*[dw]\s*(\d{1,4})\s*$/i;

/** "2d6", "W20", "3w6" -> { count, sides }, or null if it is not a die. */
export function parseDice(text) {
  const m = DICE.exec(String(text ?? ""));
  if (!m) return null;
  const count = Math.min(20, Math.max(1, Number(m[1] || 1)));
  const sides = Math.min(1000, Math.max(2, Number(m[2])));
  return { count, sides, text: `${count}d${sides}` };
}

/**
 * `random(n)` gives a whole number from 0 to n-1. The default is the system's own source
 * of chance; tests pass their own to know what comes.
 */
export function createTable(random = (n) => randomInt(n)) {
  /** Rolls dice. `keep`: "high" or "low" counts only the highest or lowest die. */
  function roll(dice, keep) {
    const parsed = parseDice(dice);
    if (!parsed) return null;
    const faces = Array.from({ length: parsed.count }, () => random(parsed.sides) + 1);
    const counted = keep === "high" ? [Math.max(...faces)] : keep === "low" ? [Math.min(...faces)] : faces;
    return { dice: parsed.text, sides: parsed.sides, faces, keep: keep === "high" || keep === "low" ? keep : null, sum: counted.reduce((a, b) => a + b, 0) };
  }

  /** Draws `count` different items from a list. */
  function draw(items, count = 1) {
    const pool = [...items];
    const drawn = [];
    while (pool.length && drawn.length < count) drawn.push(pool.splice(random(pool.length), 1)[0]);
    return drawn;
  }

  return { roll, draw };
}
