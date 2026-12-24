// Names in texts: `[[id|words]]` becomes a coloured name that can be clicked, and the short
// card shown when resting on it. An id nobody knows stays plain text, never an error.

import { counted, formClass, kindName, knownCount, refId, totalCount } from "./book.js";
import { h } from "./dom.js";
import { parseRefs } from "./refs.js";

/** A clickable name. A click opens the entry as a window (see app.js), resting on it shows its card. */
export function link(book, e, words) {
  const cls = `l ${formClass(book, e)}${e.known ? "" : " sealed"}`;
  return h("a", { class: cls, role: "button", tabindex: "0", "data-e": e.id, "data-peek": e.id }, words ?? e.name);
}

/** A text of the world as nodes, with its links made clickable. */
export function rich(book, text) {
  return parseRefs(text).map((part) => {
    const e = part.ref && book.byId.get(refId(part.ref));
    return e ? link(book, e, part.text) : part.text;
  });
}

/** How much is known of an entry, in words. */
export const standing = (book, e) => (e.unwritten ? "noch nicht ausgeschrieben" : counted(book) && totalCount(e) > 0 ? `${knownCount(e)} von ${totalCount(e)} bekannt` : "");

/** The card for an entry: name, kind, how much is known, and the short text with its own links. */
export function card(book, id) {
  const e = book.byId.get(id);
  if (!e) return null;
  return [
    h("strong", { class: formClass(book, e) }, e.name),
    h("span", { class: "leise" }, [kindName(book, e), standing(book, e), !e.known && "versiegelt"].filter(Boolean).join(", ")),
    h("br"),
    e.summary ? rich(book, e.summary) : "Erwähnt, aber noch nicht ausgeschrieben.",
  ];
}
