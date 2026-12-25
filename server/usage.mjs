// What the requests to Claude cost: counted per world (writing it) and per story (playing it).
// Nothing here decides anything; it only keeps the figures the page shows under «Verbrauch».

const round = (n) => Math.round(n * 1e6) / 1e6;

/** Adds one request to a plain tally. */
export function tallyRequest(t, meta) {
  t.requests = (t.requests || 0) + 1;
  t.ms = (t.ms || 0) + (meta?.totalMs || 0);
  t.listPriceUsd = round((t.listPriceUsd || 0) + (meta?.listPriceUsd || 0));
  t.input = (t.input || 0) + (meta?.tokens?.input || 0);
  t.cached = (t.cached || 0) + (meta?.tokens?.cached || 0);
  t.output = (t.output || 0) + (meta?.tokens?.output || 0);
  return t;
}

/** How many rows of the story's course are kept before it is thinned out. */
const SERIES = 240;

/**
 * Counts one request of a running story. `sent` is the length in characters of what went
 * out (the world text and the task), so that the page can show whether it grows.
 */
export function countRequest(usage, meta, { turn = 0, sent = 0, world = 0, now = Date.now() } = {}) {
  const t = meta?.tokens || {};
  usage.steps = (usage.steps || 0) + 1;
  usage.ms = (usage.ms || 0) + (meta?.totalMs || 0);
  usage.listPriceUsd = round((usage.listPriceUsd || 0) + (meta?.listPriceUsd || 0));
  usage.tokens ||= { input: 0, cached: 0, output: 0 };
  usage.tokens.input += t.input || 0;
  usage.tokens.cached += t.cached || 0;
  usage.tokens.output += t.output || 0;
  // The last few requests in detail, to see what a turn costs and whether the world text was reused.
  (usage.recent ||= []).push({ turn, ms: meta?.totalMs || 0, firstMs: meta?.firstTextMs ?? null, input: t.input || 0, cached: t.cached || 0, output: t.output || 0, usd: meta?.listPriceUsd || 0, sent, world });
  if (usage.recent.length > 12) usage.recent.shift();
  // The whole story in small: [turn, input, cached, output, characters of world text].
  (usage.series ||= []).push([turn, t.input || 0, t.cached || 0, t.output || 0, world]);
  // Every second row goes, the first and the newest stay: older stretches end up coarser than recent ones.
  if (usage.series.length > SERIES) usage.series = usage.series.filter((_, i, all) => i % 2 === 0 || i === all.length - 1);
  if (meta?.limits) noteLimits(usage, meta.limits, now);
  return usage;
}

/**
 * Keeps what the subscription says about its windows, and how far the five-hour window
 * moved while this story asked: other use of the same subscription is part of that.
 */
export function noteLimits(usage, limits, now = Date.now()) {
  usage.limits = { ...limits, at: now };
  const five = limits.fiveHour;
  if (typeof five !== "number") return;
  const w = usage.window;
  if (!w || w.resetsAt !== limits.fiveHourResetsAt) usage.window = { resetsAt: limits.fiveHourResetsAt ?? null, from: five, to: five, requests: 1 };
  else { w.to = five; w.requests += 1; }
}

/** The figures as the page gets them. */
export function usageView(world) {
  const u = world.game?.usage;
  // Writing the world: the stages keep their own figures.
  const built = [world.drafted, ...Object.values(world.stages || {})].reduce((t, s) => (s?.requests ? {
    requests: t.requests + s.requests, ms: t.ms + (s.ms || 0), input: t.input + (s.inputTokens || 0), cached: t.cached + (s.cachedTokens || 0),
    output: t.output + (s.outputTokens || 0), listPriceUsd: round(t.listPriceUsd + (s.listPriceUsd || 0)),
  } : t), { requests: 0, ms: 0, input: 0, cached: 0, output: 0, listPriceUsd: 0 });
  if (!u && !built.requests) return null;
  const tokens = u?.tokens || null;
  return {
    built: built.requests ? built : null,
    story: u ? {
      requests: (u.steps || 0) + (u.ahead?.requests || 0),
      steps: u.steps || 0,
      ahead: u.ahead ? { requests: u.ahead.requests || 0, input: u.ahead.input || 0, cached: u.ahead.cached || 0, output: u.ahead.output || 0 } : null,
      ms: u.ms || 0,
      tokens,
      recent: (u.recent || []).map((r) => ({ turn: r.turn, ms: r.ms, input: r.input, cached: r.cached, output: r.output, sent: r.sent || 0, world: r.world || 0 })),
      series: u.series || [],
      listPriceUsd: round((u.listPriceUsd || 0) + (u.ahead?.listPriceUsd || 0)),
    } : null,
    limits: u?.limits || null,
    window: u?.window || null,
  };
}
