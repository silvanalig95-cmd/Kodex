import test from "node:test";
import assert from "node:assert/strict";
import { countRequest, noteLimits, tallyRequest, usageView } from "../server/usage.mjs";

const meta = (input, cached, output, extra = {}) => ({ totalMs: 1000, firstTextMs: 400, listPriceUsd: 0.05, tokens: { input, cached, output }, ...extra });

test("a story's requests add up, and the last ones stay in detail", () => {
  const u = { steps: 0, ms: 0, listPriceUsd: 0 };
  for (let i = 0; i < 15; i++) countRequest(u, meta(50000 + i, 45000, 1500), { turn: i, sent: 70000, world: 63000 + i });
  assert.equal(u.steps, 15);
  assert.deepEqual(u.tokens, { input: 15 * 50000 + 105, cached: 15 * 45000, output: 15 * 1500 });
  assert.equal(u.recent.length, 12);
  assert.equal(u.recent.at(-1).world, 63014);
  assert.equal(u.series.length, 15);
  assert.deepEqual(u.series[0], [0, 50000, 45000, 1500, 63000]);
});

test("a long story's course is thinned out instead of growing without end", () => {
  const u = {};
  for (let i = 0; i < 1000; i++) countRequest(u, meta(100 + i, 0, 1), { turn: i });
  assert.ok(u.series.length <= 240, `kept ${u.series.length} rows`);
  assert.equal(u.series.at(-1)[0], 999, "the newest request is always there");
  assert.ok(u.series[0][0] < 400, "and something of the beginning too");
});

test("the five-hour window is followed while it lasts and started anew when it changes", () => {
  const u = {};
  noteLimits(u, { fiveHour: 0.2, fiveHourResetsAt: 100, week: 0.1 }, 1);
  noteLimits(u, { fiveHour: 0.26, fiveHourResetsAt: 100, week: 0.1 }, 2);
  assert.deepEqual(u.window, { resetsAt: 100, from: 0.2, to: 0.26, requests: 2 });
  noteLimits(u, { fiveHour: 0.01, fiveHourResetsAt: 200, week: 0.11 }, 3);
  assert.deepEqual(u.window, { resetsAt: 200, from: 0.01, to: 0.01, requests: 1 });
  assert.equal(u.limits.at, 3);
});

test("the page gets what writing the world and playing the story used", () => {
  const usage = { steps: 0, ms: 0, listPriceUsd: 0 };
  countRequest(usage, meta(52000, 45000, 1600, { limits: { fiveHour: 0.4, fiveHourResetsAt: 9, week: 0.2 } }), { turn: 1, world: 63000 });
  tallyRequest((usage.ahead ||= {}), meta(51000, 45000, 900));
  const world = { stages: { premise: { state: "done", ms: 9, requests: 1, inputTokens: 4000, cachedTokens: 0, outputTokens: 2600, listPriceUsd: 0.09 }, truth: { state: "waiting" } }, game: { usage } };
  const view = usageView(world);
  assert.deepEqual(view.built, { requests: 1, ms: 9, input: 4000, cached: 0, output: 2600, listPriceUsd: 0.09 });
  assert.equal(view.story.requests, 2);
  assert.equal(view.story.ahead.input, 51000);
  assert.equal(view.limits.fiveHour, 0.4);
  assert.equal(usageView({ stages: {} }), null, "nothing counted, nothing shown");
});

test("an older save without the new figures still shows what it has", () => {
  const view = usageView({ stages: {}, game: { usage: { steps: 3, ms: 5, listPriceUsd: 0.2, recent: [{ turn: 1, ms: 1, input: 10, cached: 5, output: 2, usd: 0.1 }] } } });
  assert.equal(view.story.steps, 3);
  assert.equal(view.story.tokens, null);
  assert.deepEqual(view.story.series, []);
});
