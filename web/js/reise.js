// What the figure knows of the way from where it stands to a place, for the place's page.

import { entriesOfForm } from "./book.js";
import { findRoute, routeWords } from "./wege.js";

/**
 * Null where there is nothing to say (no game, the place is not known or not written yet), else
 * `{ here: true }` or `{ route, words, near }`. Only what the figure knows counts: known places,
 * known ways.
 */
export function journeyTo(book, id) {
  const g = book.game;
  const target = book.byId.get(id);
  if (!g || g.over || !g.place || !target || !target.known || target.unwritten || target.holder) return null;
  if (g.place === id) return { here: true };
  const known = entriesOfForm(book, "place").filter((e) => (e.known || e.id === g.place) && !e.holder);
  const places = new Map(known.map((e) => [e.id, { id: e.id, name: e.name, in: e.in && book.byId.get(e.in)?.known ? e.in : null, size: e.size || null }]));
  const ways = book.ties.filter((t) => t.sort === "way" && t.known && places.has(t.a) && places.has(t.b));
  const route = findRoute(places, ways, g.place, id);
  return route ? { route, words: routeWords(places, route), near: !!route.near } : null;
}
