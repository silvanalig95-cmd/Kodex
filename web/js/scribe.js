// The picture shown while a world is written: an open book whose right page fills with
// strokes as the text arrives, a page per step, sealed when the step is done. It shows that
// and how fast something is written, never what, and never how much there is in all.
// With reduced motion it is a still page.

import { h, line, LINES } from "./dom.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const hash = (text) => [...String(text)].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
function seeded(seed) {
  let x = seed || 1;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** How many characters of real text one stroke stands for. */
const PER_STROKE = 12;
/** No text for this long, and the pen rests: the writer is thinking. */
const REST_AFTER = 2600;

export function createScribe(seedText = "") {
  const rnd = seeded(hash(seedText));
  const leftLines = h("div", { class: "scribe-lines" });
  const left = h("div", { class: "scribe-leaf left" }, leftLines);
  const head = h("p", { class: "scribe-head" });
  const lines = h("div", { class: "scribe-lines" });
  const pen = h("span", { class: "scribe-pen", hidden: true }, line(LINES.quill));
  const seal = h("span", { class: "scribe-seal", hidden: true }, line(LINES.seal));
  const right = h("div", { class: "scribe-leaf right" }, head, lines, pen, seal);
  const el = h("div", { class: "scribe", "aria-hidden": "true" }, h("div", { class: "scribe-book" }, left, right));

  let queue = 0;
  let timer = null;
  let restTimer = null;
  let sinceBreak = 0;
  let wanted = null; // a still fill that waits for the page to have a size

  /** One stroke: a word of no language. Now and then one wears a colour, like a name in the Kodex. */
  function stroke(animate, into = lines) {
    sinceBreak += 1;
    if (sinceBreak > 9 && rnd() < 0.09) { sinceBreak = 0; into.append(h("i", { class: "br" })); }
    const colour = rnd() < 0.1 ? ` c${1 + Math.floor(rnd() * 6)}` : "";
    const w = h("i", { class: `${animate ? "" : "set"}${colour}`, style: `width:${14 + Math.round(rnd() * rnd() * 70)}px` });
    into.append(w);
    return w;
  }

  /** The page before, written full: what a book that is not on its first page looks like. */
  function fillLeft() {
    if (!left.offsetParent || !leftLines.clientHeight) return;
    leftLines.replaceChildren();
    sinceBreak = 0;
    for (let i = 0; i < 900; i += 1) {
      const w = stroke(false, leftLines);
      if (w.offsetTop + w.offsetHeight > leftLines.clientHeight) { w.remove(); break; }
    }
  }

  const full = (w) => w.offsetTop + w.offsetHeight > lines.clientHeight;

  function movePen(w) {
    pen.style.transform = `translate(${lines.offsetLeft + w.offsetLeft + w.offsetWidth}px, ${lines.offsetTop + w.offsetTop}px)`;
  }

  /** The written page goes over to the left, and a fresh one lies open. */
  function turn() {
    const old = [...lines.children];
    old.forEach((w) => w.classList.add("set"));
    seal.hidden = true;
    const sheet = (cls) => { const face = h("div", { class: "scribe-lines" }); face.append(...old); return h("div", { class: `scribe-flip ${cls}` }, face); };
    const up = sheet("up");
    right.append(up);
    up.addEventListener("animationend", () => {
      up.remove();
      if (!left.offsetParent) return; // a narrow screen shows one page only
      const down = sheet("down");
      left.append(down);
      down.addEventListener("animationend", () => { leftLines.replaceChildren(...old); down.remove(); }, { once: true });
    }, { once: true });
  }

  function add() {
    let w = stroke(true);
    if (full(w)) { w.remove(); turn(); sinceBreak = 0; w = stroke(true); }
    movePen(w);
  }

  function rest(on) {
    clearTimeout(restTimer);
    pen.classList.toggle("resting", on);
    if (!on) restTimer = setTimeout(() => pen.classList.add("resting"), REST_AFTER);
  }

  function pump() {
    if (timer || queue < 1) return;
    timer = setTimeout(() => {
      timer = null;
      if (queue >= 1 && el.isConnected && lines.clientHeight) { queue -= 1; add(); }
      pump();
    }, Math.max(26, Math.min(130, 2600 / queue)));
  }

  /** Fills the open page up to `share` of its height without any motion. */
  function fill(share, before = false, tries = 0) {
    wanted = share;
    if (!lines.clientHeight) { if (el.isConnected || tries < 90) requestAnimationFrame(() => { if (wanted === share) fill(share, before, tries + 1); }); return; }
    wanted = null;
    if (before) fillLeft();
    lines.replaceChildren();
    sinceBreak = 0;
    let last = null;
    for (let i = 0; i < 900; i += 1) {
      const w = stroke(false);
      if (full(w) || w.offsetTop > share * lines.clientHeight) { w.remove(); break; }
      last = w;
    }
    if (last) movePen(last);
  }

  function stopWriting() {
    clearTimeout(timer);
    timer = null;
    queue = 0;
    clearTimeout(restTimer);
  }

  return {
    el,
    /**
     * A step begins: its name stands at the head of a fresh page. `joined` says the page was
     * opened while the step was already running, so some of it is written by now.
     */
    begin(label, joined = false) {
      stopWriting();
      const used = lines.children.length > 0;
      head.textContent = label;
      seal.hidden = true;
      el.classList.remove("done", "paused");
      if (still()) { pen.hidden = true; fill(0.55, true); return; }
      pen.hidden = false;
      if (used) turn();
      if (joined) { fill(0.3); leftLines.replaceChildren(); } else if (!used) lines.replaceChildren();
      pen.style.transform = `translate(${lines.offsetLeft}px, ${lines.offsetTop}px)`;
      rest(false);
    },
    /** `chars` more characters of text have arrived. */
    write(chars) {
      if (still() || !(chars > 0)) return;
      queue = Math.min(260, queue + chars / PER_STROKE);
      rest(false);
      pump();
    },
    /** The step is done: the page gets its seal. The next `begin` turns it. */
    seal() {
      stopWriting();
      seal.hidden = false;
      pen.classList.remove("resting");
    },
    /** Writing has stopped before the end: the pen lies still. */
    pause(label) {
      stopWriting();
      if (label) head.textContent = label;
      el.classList.add("paused");
      pen.classList.remove("resting");
      if (!lines.children.length) fill(0.3, true);
      pen.hidden = still();
    },
    /** All is written: a full page with its seal, no pen. */
    finish(label) {
      stopWriting();
      if (label) head.textContent = label;
      el.classList.remove("paused");
      el.classList.add("done");
      pen.hidden = true;
      if (!lines.children.length || still()) fill(1, true);
      seal.hidden = false;
    },
    stop: stopWriting,
  };
}
