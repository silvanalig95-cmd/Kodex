// Previews: resting on a name, or reaching it with the keyboard, shows a short card.
// Names inside a card open the next card, to any depth. A click opens the entry itself.
// Explanations use the same cards: a word marked with `hint` says what it means, on hover,
// on keyboard focus, and on a tap where there is no pointer to rest.

import { h } from "./dom.js";

let tips = [];
let showTimer;
let hideTimer;
let card = () => null;
let touched = false; // whether the last press came from a finger
const hints = new WeakMap();

/**
 * Marks `el` as a word with an explanation. `build()` returns the nodes of its card, or null.
 * The mark is a dotted line under the word; the keyboard reaches it like a name.
 */
export function hint(el, build) {
  if (!el || typeof build !== "function") return el;
  hints.set(el, build);
  el.dataset.peek = "";
  el.classList.add("hint");
  if (!el.matches("a[href], button, input, select, textarea, [tabindex]")) el.tabIndex = 0;
  return el;
}

/** A word with an explanation, as a span of its own. */
export const term = (text, build, cls = "") => (build ? hint(h("span", { class: cls }, text), build) : cls ? h("span", { class: cls }, text) : text);

export function hideTips(from = 0) {
  clearTimeout(showTimer);
  clearTimeout(hideTimer);
  tips.splice(from).forEach((t) => { if (t.anchor.getAttribute("aria-describedby") === t.id) t.anchor.removeAttribute("aria-describedby"); t.remove(); });
}

/** Shows a card next to `anchor`. Level 0 is a card of the page, level n a card opened from card n-1. */
export function showTip(anchor, nodes, level = 0) {
  hideTips(level);
  const tip = h("div", { class: "tip", role: "tooltip", id: `tip-${level}`, "data-level": String(level) }, nodes);
  tip.anchor = anchor;
  if (hints.has(anchor)) anchor.setAttribute("aria-describedby", tip.id);
  document.body.append(tip);
  tips.push(tip);
  const r = anchor.getBoundingClientRect();
  const height = tip.offsetHeight, width = tip.offsetWidth;
  tip.style.left = `${Math.max(8, Math.min(r.left - 10, innerWidth - width - 8))}px`;
  tip.style.top = `${r.bottom + height + 12 > innerHeight ? Math.max(8, r.top - height - 6) : r.bottom + 6}px`;
  return tip;
}

const levelFor = (anchor) => { const inside = anchor.closest(".tip"); return inside ? Number(inside.dataset.level) + 1 : 0; };

function peek(anchor) {
  const build = hints.get(anchor);
  const nodes = build ? build() : card(anchor.dataset.peek);
  if (nodes && anchor.isConnected) showTip(anchor, nodes, levelFor(anchor));
}

/** `cardFor(id)` returns the nodes of the card for an entry id, or null if there is none. */
export function initPeek(cardFor) {
  card = cardFor;

  document.addEventListener("pointerover", (ev) => {
    if (ev.pointerType === "touch") return;
    const inTip = ev.target.closest?.(".tip");
    const anchor = ev.target.closest?.("[data-peek]");
    if (inTip) clearTimeout(hideTimer);
    if (anchor) {
      if (tips.some((t) => t.anchor === anchor)) { clearTimeout(hideTimer); return; }
      clearTimeout(hideTimer);
      clearTimeout(showTimer);
      showTimer = setTimeout(() => peek(anchor), 160);
    } else if (!inTip && tips.length) {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(hideTips, 300);
    } else if (!anchor) clearTimeout(showTimer);
  });

  // The keyboard reaches the same cards: focus shows one, Tab steps into it, and Tab at its
  // end (or Escape) leads back to the name it belongs to.
  let left = null; // the name just returned to: its card stays closed until focus moves on
  document.addEventListener("focusin", (ev) => {
    const anchor = ev.target.closest?.("[data-peek]");
    if (anchor !== left) left = null;
    if (!anchor) { if (!ev.target.closest?.(".tip")) hideTips(); return; }
    if (anchor === left || !anchor.matches(":focus-visible") || tips.some((t) => t.anchor === anchor)) return;
    peek(anchor);
  });

  const backTo = (tip) => {
    const anchor = tip.anchor;
    hideTips(Number(tip.dataset.level));
    left = anchor;
    anchor.focus();
  };

  document.addEventListener("keydown", (ev) => {
    if (!tips.length) return;
    const at = document.activeElement;
    const inside = at?.closest?.(".tip");
    if (ev.key === "Escape") {
      if (inside) backTo(tips[0]); else hideTips();
      return;
    }
    if (ev.key !== "Tab") return;
    const links = (tip) => [...tip.querySelectorAll("[data-peek]")];
    const own = tips.find((t) => t.anchor === at);
    if (own && !ev.shiftKey && links(own).length) { ev.preventDefault(); links(own)[0].focus(); return; }
    if (!inside) return;
    const all = links(inside), index = all.indexOf(at);
    if (ev.shiftKey ? index <= 0 : index === all.length - 1) { ev.preventDefault(); backTo(inside); }
  });

  // A press on an explained word shows its card: the only way where nothing hovers. A second
  // tap with the finger puts it away again.
  document.addEventListener("pointerdown", (ev) => { touched = ev.pointerType === "touch" || ev.pointerType === "pen"; }, true);
  document.addEventListener("click", (ev) => {
    const anchor = ev.target.closest?.("[data-peek]");
    if (anchor && hints.has(anchor)) {
      const open = tips.find((t) => t.anchor === anchor);
      if (!open) { clearTimeout(showTimer); peek(anchor); } else if (touched) hideTips(Number(open.dataset.level));
      return;
    }
    // Where a finger does the pointing, a card can fill the screen: a tap on the card puts it away.
    const inTip = ev.target.closest?.(".tip");
    if (inTip && touched && !anchor) { hideTips(Number(inTip.dataset.level)); return; }
    if (!inTip && !anchor) hideTips();
  });
  document.addEventListener("scroll", (ev) => { if (tips[0] && ev.target.contains?.(tips[0].anchor)) hideTips(); }, true);
}
