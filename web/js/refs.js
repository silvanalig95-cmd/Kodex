// Links between Kodex entries are written inside texts as [[id]] or [[id|words shown]].
// Shared by the server and the page.

const REF = /\[\[([^[\]|]+)(?:\|([^[\]]*))?\]\]/g;

/** Splits a text into plain pieces `{ text }` and links `{ ref, text }`. */
export function parseRefs(text) {
  const parts = [];
  let last = 0;
  for (const m of String(text ?? "").matchAll(REF)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    const ref = m[1].trim();
    parts.push({ ref, text: (m[2] ?? "").trim() || ref });
    last = m.index + m[0].length;
  }
  if (last < String(text ?? "").length) parts.push({ text: String(text).slice(last) });
  return parts;
}

/** Rewrites every link: `fn({ ref, text })` returns a new `{ ref, text }`, or a string to drop the link. */
export function mapRefs(text, fn) {
  return parseRefs(text)
    .map((part) => {
      if (!part.ref) return part.text;
      const out = fn(part);
      return typeof out === "string" ? out : `[[${out.ref}|${out.text}]]`;
    })
    .join("");
}

/** The text as a reader sees it, links replaced by their words. */
export const plainText = (text) => mapRefs(text, (part) => part.text);

/** The ids a text links to. */
export const refIds = (text) => parseRefs(text).filter((p) => p.ref).map((p) => p.ref);
