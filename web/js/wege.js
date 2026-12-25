// Where places stand on the map and how one gets from one to another, read from what a world
// records: which place lies in which, how large each is, and the ways between them with how
// long they take. Pure functions, shared by the page (what the figure knows) and the server
// (what the narrator is told), so that both say the same.
//
// `places` is a Map id -> { id, name, in, size } of the places the asker may know of;
// `ways` a list of { a, b, minutes, text }.

import { spanWords } from "./zeit.js";

/** Sizes that span others. A place of such a size never shares a point with what lies around it. */
const WIDE = new Set(["gegend", "land", "erdteil", "welt"]);
export const isWide = (place) => WIDE.has(place?.size);

/** The places a place lies in, from the nearest outwards. A circle ends the chain. */
export function around(places, id) {
  const chain = [];
  const seen = new Set([id]);
  for (let e = places.get(id); e?.in; ) {
    const outer = places.get(e.in);
    if (!outer || seen.has(outer.id)) break;
    seen.add(outer.id);
    chain.push(outer.id);
    e = outer;
  }
  return chain;
}

export const liesWithin = (places, inner, outer) => around(places, inner).includes(outer);

/**
 * The place whose point on the map stands for `id`: a room stands at its building, a building
 * at its village. What lies directly in a region or a land has a point of its own, and so has
 * a region. A place whose size nobody said counts as small.
 */
export function pointOf(places, id) {
  let e = places.get(id);
  if (!e) return id;
  const seen = new Set();
  while (!seen.has(e.id)) {
    seen.add(e.id);
    const outer = e.in ? places.get(e.in) : null;
    if (!outer || isWide(e) || isWide(outer)) break;
    e = outer;
  }
  return e.id;
}

/** The places that share a point, the point itself left out, the nearest first. */
export function partsAt(places, point) {
  const depth = (id) => around(places, id).indexOf(point);
  return [...places.keys()].filter((id) => id !== point && pointOf(places, id) === point).sort((a, b) => depth(a) - depth(b));
}

/** A region that holds other places is written across the land; one that holds none is a spot one can stand at. */
export const isRegion = (places, id) => isWide(places.get(id)) && [...places.keys()].some((x) => liesWithin(places, x, id));

/** Where a journey may begin or end: the point of a place, or for a region everything in it. */
function ends(places, id, other) {
  const out = new Set([pointOf(places, id)]);
  if (isWide(places.get(id))) for (const x of places.keys()) if (liesWithin(places, x, id)) out.add(pointOf(places, x));
  // A way that is recorded for the region a place lies in serves the place too, unless the other end lies there as well.
  for (const outer of around(places, id)) if (isWide(places.get(outer)) && outer !== other && !liesWithin(places, other, outer)) out.add(outer);
  return out;
}

/** A way without a recorded duration can be taken, but any way with one is preferred. */
const UNKNOWN = 1e7;

/**
 * The quickest way from one place to another over the recorded ways. Returns null when a place
 * is not among `places`, else
 *   { near: true }                      both stand at one point, or one lies in the other
 *   { legs: [{ a, b, minutes, text }], minutes, open }
 *                                       the way, leg by leg; `open` counts the legs whose duration nobody recorded
 *   { legs: null }                      no recorded way joins them
 */
export function findRoute(places, ways, from, to) {
  if (!places.has(from) || !places.has(to)) return null;
  if (from === to || pointOf(places, from) === pointOf(places, to) || liesWithin(places, from, to) || liesWithin(places, to, from)) return { near: true, legs: [], minutes: 0, open: 0 };
  const starts = ends(places, from, to), goals = ends(places, to, from);
  const edges = new Map();
  const join = (a, b, way) => { if (!edges.has(a)) edges.set(a, []); edges.get(a).push({ to: b, way }); };
  for (const way of ways) {
    if (!places.has(way.a) || !places.has(way.b)) continue;
    const a = pointOf(places, way.a), b = pointOf(places, way.b);
    if (a === b) continue;
    join(a, b, way);
    join(b, a, way);
  }
  const cost = new Map([...starts].map((id) => [id, 0]));
  const came = new Map();
  const open = new Set(starts);
  while (open.size) {
    let at = null;
    for (const id of open) if (at === null || cost.get(id) < cost.get(at)) at = id;
    open.delete(at);
    if (goals.has(at)) {
      const legs = [];
      for (let id = at; came.has(id); id = came.get(id).from) legs.unshift({ a: came.get(id).from, b: id, minutes: came.get(id).way.minutes || 0, text: came.get(id).way.text || "" });
      if (!legs.length) return { near: true, legs: [], minutes: 0, open: 0 };
      return { legs, minutes: legs.reduce((n, l) => n + l.minutes, 0), open: legs.filter((l) => !l.minutes).length };
    }
    for (const edge of edges.get(at) || []) {
      const next = cost.get(at) + (edge.way.minutes || UNKNOWN);
      if (next < (cost.get(edge.to) ?? Infinity)) { cost.set(edge.to, next); came.set(edge.to, { from: at, way: edge.way }); open.add(edge.to); }
    }
  }
  return { legs: null };
}

/** A route in a few words: "2 Tage, über Kaltofen", "Dauer nicht verzeichnet", "kein Weg bekannt". */
export function routeWords(places, route) {
  if (!route) return "";
  if (route.near) return "am selben Ort";
  if (!route.legs) return "kein Weg bekannt";
  const name = (id) => places.get(id)?.name || id;
  const via = route.legs.slice(0, -1).map((l) => name(l.b));
  const span = route.open === route.legs.length ? "Dauer nicht verzeichnet" : `${route.open ? "mindestens " : ""}${spanWords(route.minutes)}`;
  return `${span}${via.length ? `, über ${via.join(" und ")}` : ""}`;
}
