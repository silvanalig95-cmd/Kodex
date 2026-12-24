// The surface the windows live on: draws a layout (see fenster.js), lets windows be moved,
// resized, pinned, enlarged and closed, and keeps the menu in step. It knows nothing about
// what is inside a window; a page hands that in with `show(config)`:
//
//   menu       [{ id, label, key, icon, bottom, phoneOnly, href }]   the bar's buttons, top to bottom
//   layout     a saved layout or null
//   exists(id) whether a window id from a saved layout still means something
//   describe(id) -> { title, head, note }     full title, header text, text at the header's right
//   content(id)  -> { nodes, update, ready, leave }   what fills the window below its header
//   badge(id)    a number shown on the menu button, or 0
//   onLayout(layout), onOpen(id)

import { h, line, LINES, swiss } from "./dom.js";
import { KodexFenster as F } from "./fenster.js";
import { hint } from "./peek.js";

export const MAIN = "geschichte"; // the one window that cannot be closed

const copy = (x) => JSON.parse(JSON.stringify(x));
const typeOf = (id) => id.split(":")[0];

export function createDesk({ surface, bar, toast, drop, onBeforeChange = () => {} }) {
  let cfg = null;
  let layout = F.neu();
  let big = null; // a window shown alone for a while
  let active = MAIN; // on a phone: the one window that is shown
  const els = {};
  const views = {};

  const size = () => [surface.clientWidth, surface.clientHeight];
  const narrow = () => F.maxSpalten(size()[0]) === 1;
  const fitted = () => F.einpassen(layout, ...size());
  const isOpen = (id) => !!F.wo(fitted(), id);
  const titleOf = (id) => cfg.describe(id).title;

  // ---- Messages ------------------------------------------------------------------------

  let toastTimer;
  function say(text, undo = null) {
    clearTimeout(toastTimer);
    toast.replaceChildren(h("span", {}, text), undo && h("button", { onclick: () => { undo(); toast.style.display = "none"; } }, "Rückgängig"));
    toast.style.display = "flex";
    toastTimer = setTimeout(() => { toast.style.display = "none"; }, 6000);
  }

  // ---- Windows -------------------------------------------------------------------------

  function build(id) {
    const main = id === MAIN;
    const head = h("header", { class: "kopf", tabindex: "0", title: "Ziehen zum Verschieben, Alt und Pfeiltasten gehen auch" },
      h("h2", {}),
      h("span", { class: "leise vs" }),
      h("span", { class: "leise clock" }),
      !main && h("button", { type: "button", "data-x": "fest", "aria-label": "Anheften", title: "Anheften: bleibt offen" }, line(LINES.pin)),
      h("button", { type: "button", "data-x": "gross", "aria-label": "Ganzer Bildschirm", title: "Ganzer Bildschirm" }, line(LINES.full)),
      !main && h("button", { type: "button", "data-x": "zu", "aria-label": "Schliessen", title: "Schliessen" }, line(LINES.close)));
    const section = h("section", { class: `feld ${typeOf(id)}`, "data-id": id }, head);
    els[id] = section;
    surface.append(section);
    fillWindow(id);
    return section;
  }

  function fillWindow(id) {
    const section = els[id];
    if (!section) return;
    const d = cfg.describe(id);
    section.setAttribute("aria-label", swiss(d.title));
    // A header word may explain itself. Its own empty title keeps the header's hint for dragging off it.
    const word = (text, tip) => (tip && text ? hint(h("span", { title: "" }, text), tip) : swiss(text || ""));
    section.querySelector(".kopf h2").replaceChildren(word(d.head ?? d.title, d.headTip));
    section.querySelector(".kopf .clock").replaceChildren(word(d.note, d.noteTip));
    if (views[id]?.update) return views[id].update();
    const held = document.activeElement?.closest?.(".feld") === section ? document.activeElement : null;
    const keep = held?.dataset.keep;
    const caret = keep && typeof held.selectionStart === "number" ? [held.selectionStart, held.selectionEnd] : null;
    const top = section.querySelector(".inhalt")?.scrollTop || 0;
    views[id]?.leave?.();
    [...section.children].slice(1).forEach((node) => node.remove());
    const view = cfg.content(id);
    views[id] = view;
    section.append(...view.nodes);
    view.ready?.(section);
    const inner = section.querySelector(".inhalt");
    if (inner && top) inner.scrollTop = top;
    if (keep) {
      const again = section.querySelector(`[data-keep="${keep}"]`);
      again?.focus();
      if (again && caret) try { again.setSelectionRange(...caret); } catch { /* not a text field */ }
    }
  }

  function drop_(id) {
    views[id]?.leave?.();
    els[id]?.remove();
    delete els[id];
    delete views[id];
  }

  function draw() {
    if (!cfg) return;
    const [W, H] = size();
    if (!W || !H) return;
    const a = fitted();
    const one = narrow();
    const open = F.alle(a).map((f) => f.id);
    if (big && !open.includes(big)) big = null;
    if (!open.includes(active)) active = MAIN;
    const alone = one ? active : big;
    for (const id of Object.keys(els)) if (!open.includes(id)) drop_(id);
    for (const t of surface.querySelectorAll(".teiler")) t.remove();
    const { felder, teiler } = F.rechtecke(a, W, H);
    for (const id of open) {
      const el = els[id] || build(id);
      const r = alone ? { x: 0, y: 0, b: W, h: H } : felder[id];
      const f = F.alle(a).find((q) => q.id === id);
      el.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.b}px;height:${r.h}px;${alone && alone !== id ? "display:none" : ""}`;
      el.querySelector("[data-x=fest]")?.setAttribute("aria-pressed", String(!!f.fest));
      el.querySelector(".vs").textContent = f.spiel ? "vom Spiel geöffnet" : "";
      const bigButton = el.querySelector("[data-x=gross]");
      bigButton.setAttribute("aria-pressed", String(big === id));
      bigButton.hidden = one;
    }
    if (!alone) {
      for (const t of teiler) {
        const divider = h("button", { type: "button", class: `teiler ${t.art}`, "aria-label": t.art === "b" ? "Breite ändern, mit den Pfeiltasten" : "Höhe ändern, mit den Pfeiltasten", style: `left:${t.x}px;top:${t.y}px;width:${t.b}px;height:${t.h}px` });
        divider.t = t;
        surface.append(divider);
      }
    }
    syncBar(open, one);
    cfg.onLayout?.(layout);
  }

  function syncBar(open = F.alle(fitted()).map((f) => f.id), one = narrow()) {
    for (const b of bar.querySelectorAll("[data-auf]")) {
      const id = b.dataset.auf;
      b.setAttribute("aria-pressed", String(one ? active === id : open.includes(id)));
      const badge = b.querySelector(".neu");
      const n = cfg.badge?.(id) || 0;
      badge.hidden = !n;
      badge.textContent = n;
    }
  }

  function drawBar() {
    bar.replaceChildren(...cfg.menu.map((m) => {
      const cls = `${m.bottom ? "luft" : ""} ${m.phoneOnly ? "nurhandy" : ""}`.trim();
      const hint = `${m.label}${m.key ? `, Taste ${m.key.toUpperCase()}` : ""}`;
      if (m.href) return h("a", { class: cls, href: m.href, title: m.hint || m.label }, line(m.icon), m.label);
      return h("button", { type: "button", class: cls, "data-auf": m.id, title: hint }, line(m.icon), m.label, h("span", { class: "neu", hidden: true }));
    }));
  }

  function open(id, opt = {}) {
    onBeforeChange();
    const before = copy(layout);
    const one = narrow();
    const result = F.oeffnen(fitted(), id, ...size(), opt);
    layout = result.a;
    if (big && big !== id) big = null;
    if (!opt.spiel || !one) active = id;
    cfg.onOpen?.(id);
    draw();
    if (result.ersetzt && !one) say(`${titleOf(result.ersetzt)} hat Platz gemacht.`, () => { layout = before; draw(); });
    if (opt.focus) els[id]?.querySelector(".kopf")?.focus();
  }

  function close(id) {
    layout = F.schliessen(fitted(), id);
    if (big === id) big = null;
    if (active === id) active = MAIN;
    draw();
  }

  /** What a menu button does: on a desk it opens or closes, on a phone it switches. */
  function toggle(id, opt = {}) {
    if (narrow()) {
      if (id === MAIN || active === id) { active = MAIN; draw(); } else open(id, opt);
    } else if (id !== MAIN) {
      if (isOpen(id)) close(id); else open(id, opt);
    }
  }

  /** Closes what the game opened by itself, unless the player has pinned it. */
  function closeGameOpened() {
    let changed = false;
    for (const f of F.alle(layout)) if (f.spiel && !f.fest) { layout = F.schliessen(layout, f.id); changed = true; }
    if (changed) draw();
  }

  function refresh(...types) {
    if (!cfg) return;
    for (const id of Object.keys(els)) if (!types.length || types.includes(typeOf(id))) fillWindow(id);
    syncBar();
  }

  function setLayout(next) {
    layout = next;
    big = null;
    active = MAIN;
    draw();
  }

  /** A saved layout with everything removed that no longer exists; null if it cannot be used. */
  function sane(saved) {
    try {
      if (!saved || !Array.isArray(saved.spalten)) return null;
      let a = copy(saved);
      a.uhr = Number(a.uhr) || 1;
      const seen = new Set();
      for (const col of a.spalten) {
        if (!(col.b > 0) || !Array.isArray(col.felder)) return null;
        col.felder = col.felder.filter((f) => f && typeof f.id === "string" && f.h > 0 && !seen.has(f.id) && seen.add(f.id) && (f.id === MAIN || cfg.exists(f.id)));
        for (const f of col.felder) { f.fest = !!f.fest; f.spiel = false; f.zeit = Number(f.zeit) || 0; }
      }
      if (!seen.has(MAIN)) return null;
      a.spalten = a.spalten.filter((col) => col.felder.length);
      // What was removed leaves a gap: the shares of the rest add up to one again.
      const width = a.spalten.reduce((sum, col) => sum + col.b, 0);
      for (const col of a.spalten) {
        col.b /= width;
        const height = col.felder.reduce((sum, f) => sum + f.h, 0);
        for (const f of col.felder) f.h /= height;
      }
      F.rechtecke(F.einpassen(a, 1600, 900), 1600, 900);
      return a;
    } catch {
      return null;
    }
  }

  function show(config) {
    for (const id of Object.keys(els)) drop_(id);
    cfg = config;
    layout = sane(config.layout) || F.neu();
    big = null;
    active = MAIN;
    toast.style.display = "none";
    drawBar();
    draw();
  }

  // ---- Dragging windows and dividers -----------------------------------------------------

  surface.addEventListener("pointerdown", (ev) => {
    if (!cfg) return;
    const divider = ev.target.closest(".teiler");
    if (divider) {
      ev.preventDefault();
      const start = fitted(), m = size(), sx = ev.clientX, sy = ev.clientY, t = divider.t;
      const index = [...surface.querySelectorAll(".teiler")].indexOf(divider);
      document.body.classList.add("teilt");
      const move = (e) => {
        layout = F.ziehen(start, t, t.art === "b" ? e.clientX - sx : e.clientY - sy, ...m);
        draw();
        surface.querySelectorAll(".teiler")[index]?.classList.add("an");
      };
      const up = () => {
        document.body.classList.remove("teilt");
        removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
        draw();
      };
      addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
      return;
    }
    const head = ev.target.closest(".kopf");
    if (!head || ev.target.closest("button") || narrow() || big || ev.button > 0) return;
    const id = head.parentNode.dataset.id, sx = ev.clientX, sy = ev.clientY;
    let moving = false, next = null;
    const move = (e) => {
      if (!moving && Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return;
      if (!moving) { moving = true; onBeforeChange(); document.body.classList.add("zieht"); els[id].classList.add("weg"); }
      const o = surface.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top, m = size(), a = fitted();
      const { felder } = F.rechtecke(a, ...m);
      next = null;
      const hit = Object.entries(felder).find(([, r]) => x >= r.x && x <= r.x + r.b && y >= r.y && y <= r.y + r.h);
      if (hit && hit[0] !== id) {
        const r = hit[1], u = (x - r.x) / r.b, v = (y - r.y) / r.h;
        const side = u < 0.22 ? "links" : u > 0.78 ? "rechts" : v < 0.3 ? "oben" : v > 0.7 ? "unten" : "mitte";
        next = F.verschieben(a, id, hit[0], side, ...m) || F.verschieben(a, id, hit[0], "mitte", ...m);
      }
      if (next) {
        const r = F.rechtecke(next, ...m).felder[id];
        drop.style.cssText = `display:block;left:${r.x}px;top:${r.y}px;width:${r.b}px;height:${r.h}px`;
      } else drop.style.display = "none";
    };
    const up = (e) => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      document.body.classList.remove("zieht");
      els[id]?.classList.remove("weg");
      drop.style.display = "none";
      if (next && e.type === "pointerup") { layout = next; draw(); }
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });

  surface.addEventListener("dblclick", (ev) => {
    const head = ev.target.closest(".kopf");
    if (!head || ev.target.closest("button") || narrow()) return;
    const id = head.parentNode.dataset.id;
    big = big === id ? null : id;
    draw();
  });

  surface.addEventListener("click", (ev) => {
    const button = ev.target.closest(".kopf button[data-x]");
    if (!button) return;
    const id = button.closest(".feld").dataset.id;
    if (button.dataset.x === "zu") close(id);
    else if (button.dataset.x === "gross") { big = big === id ? null : id; draw(); els[id]?.querySelector("[data-x=gross]")?.focus(); }
    else if (button.dataset.x === "fest") {
      const f = F.alle(layout).find((q) => q.id === id);
      layout = F.setze(fitted(), id, { fest: !f?.fest, spiel: false });
      draw();
    }
  });

  bar.addEventListener("click", (ev) => {
    const button = ev.target.closest("[data-auf]");
    if (button) toggle(button.dataset.auf);
  });

  /** The window next to `id` in the direction of an arrow key. */
  function neighbour(id, key) {
    const { felder } = F.rechtecke(fitted(), ...size());
    const p = felder[id], mid = (q) => [q.x + q.b / 2, q.y + q.h / 2], [x, y] = mid(p);
    return Object.entries(felder)
      .filter(([other, q]) => {
        const [u, v] = mid(q);
        return other !== id && { ArrowLeft: u < p.x, ArrowRight: u > p.x + p.b, ArrowUp: v < p.y && Math.abs(u - x) < 9, ArrowDown: v > p.y + p.h && Math.abs(u - x) < 9 }[key];
      })
      .sort((a, b) => Math.hypot(mid(a[1])[0] - x, mid(a[1])[1] - y) - Math.hypot(mid(b[1])[0] - x, mid(b[1])[1] - y))[0]?.[0];
  }

  addEventListener("keydown", (ev) => {
    if (!cfg || document.querySelector("dialog[open]")) return;
    if (ev.key === "Escape") { if (big) { big = null; draw(); } return; }
    const divider = ev.target.closest?.(".teiler");
    if (divider && ev.key.startsWith("Arrow")) {
      ev.preventDefault();
      const index = [...surface.querySelectorAll(".teiler")].indexOf(divider);
      layout = F.ziehen(fitted(), divider.t, /Left|Up/.test(ev.key) ? -32 : 32, ...size());
      draw();
      surface.querySelectorAll(".teiler")[index]?.focus();
      return;
    }
    const head = ev.target.closest?.(".kopf");
    if (head && ev.altKey && ev.key.startsWith("Arrow")) {
      ev.preventDefault();
      const id = head.parentNode.dataset.id, other = neighbour(id, ev.key);
      const moved = other && F.verschieben(fitted(), id, other, "mitte", ...size());
      if (moved) { layout = moved; draw(); els[id].querySelector(".kopf").focus(); }
      return;
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.isContentEditable || /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName || "")) return;
    const item = cfg.menu.find((m) => m.key && m.key === ev.key.toLowerCase() && !m.href);
    if (item) { ev.preventDefault(); toggle(item.id, { focus: true }); }
  });

  new ResizeObserver(() => draw()).observe(surface);

  return {
    show, open, close, toggle, refresh, draw, say, setLayout, closeGameOpened, isOpen,
    /** Whether a window can be seen right now: on a phone only the active one is. */
    isVisible: (id) => (narrow() ? active === id && isOpen(id) : isOpen(id) && (!big || big === id)),
    narrow,
    layout: () => layout,
    fitted,
    size,
    element: (id) => els[id] || null,
    view: (id) => views[id] || null,
    activate: (id) => { active = id; draw(); },
  };
}
