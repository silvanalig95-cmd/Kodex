/*
 * karte.js: Kartengenerator für Kodex. Übernommen aus design/prototyp/kodex-karte.js;
 * geändert ist nur die Verpackung als ES-Modul. Änderungen an der Logik gehören in die Design-Vorlage.
 *
 * Kartengenerator für Kodex. Reines JavaScript, ohne Bibliotheken.
 *
 * Gleicher Seed + gleiche Orte = immer dieselbe Karte. Gespeichert werden muss nur:
 *   { seed, art, orte: [{ id, name, typ, x, y, status }] }
 *
 * Ablauf:
 *   1. Höhenfeld  Rauschen in mehreren Stufen, geformt durch die Weltart
 *   2. Linien     Marching Squares zieht Höhenlinien, Chaikin rundet sie
 *   3. Wasser     alles unter Höhe 0, dazu Tiefenlinien und Flüsse
 *   4. Orte       jeder Ort sucht sich einen passenden Platz (Küste, Gipfel, Ebene)
 *   5. Wege       günstigster Pfad zwischen Orten, Steigung und Wasser kosten extra
 *   6. Nebel      nur die Umgebung besuchter Orte und Wege ist gezeichnet, der Rest bleibt leer
 *
 * const k = kodexKarte({ seed: 'grauwasser', art: 'kueste', orte });
 * k.pfade  -> SVG-Pfade: land, wasser, tiefe, hoehe, hoeheDick, fluss, wald, weg, nebel
 * k.orte   -> Orte mit festen Koordinaten (diese nach dem ersten Mal speichern!)
 * k.feld   -> Höhenfeld für eigene Darstellungen, nicht speichern
 * kodexKarteSVG(k, stil) -> fertiges SVG als Text
 * kodexSchichten(k, [-.4, -.2, 0, .15, .3]) -> Relief aus Papierschichten
 *
 * ort.typ:    'hafen' | 'stadt' | 'gipfel' | 'ruine' | 'insel'
 * ort.status: 'besucht' | 'geruecht' | 'unbekannt'
 */
function kodexHash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function kodexZufall(s) { let a = kodexHash(s); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function kodexRauschen(seed) {
  const r = kodexZufall(seed), g = Array.from({ length: 4096 }, () => r() * 2 - 1);
  const v = (x, y) => g[((x & 63) + (y & 63) * 64)], s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const n = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = s(x - X), w = s(y - Y);
    const a = v(X, Y) + u * (v(X + 1, Y) - v(X, Y)), b = v(X, Y + 1) + u * (v(X + 1, Y + 1) - v(X, Y + 1)); return a + w * (b - a); };
  return (x, y, stufen = 4) => { let sum = 0, amp = 1, f = 1, max = 0; for (let i = 0; i < stufen; i++) { sum += amp * n(x * f + i * 17.3, y * f + i * 9.1); max += amp; amp *= .48; f *= 2.03; } return sum / max; };
}

/* Marching Squares: liefert Linienzüge für z = stufe */
function kodexLinien(z, W, H, c, stufe) {
  const seg = new Map(), pts = new Map();
  const add = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { const k = p[2]; pts.set(k, p); if (!seg.has(k)) seg.set(k, []); seg.get(k).push(q[2]); } };
  const lerp = (a, b) => { const d = b - a; return Math.abs(d) < 1e-9 ? .5 : (stufe - a) / d; };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = z[y * W + x], b = z[y * W + x + 1], d = z[(y + 1) * W + x + 1], e = z[(y + 1) * W + x];
    const m = (a > stufe) | (b > stufe) << 1 | (d > stufe) << 2 | (e > stufe) << 3; if (!m || m === 15) continue;
    const o = () => [(x + lerp(a, b)) * c, y * c, 'h' + x + '_' + y], u = () => [(x + lerp(e, d)) * c, (y + 1) * c, 'h' + x + '_' + (y + 1)];
    const l = () => [x * c, (y + lerp(a, e)) * c, 'v' + x + '_' + y], r = () => [(x + 1) * c, (y + lerp(b, d)) * c, 'v' + (x + 1) + '_' + y];
    if (m === 1 || m === 14) add(l(), o()); else if (m === 2 || m === 13) add(o(), r()); else if (m === 3 || m === 12) add(l(), r());
    else if (m === 4 || m === 11) add(r(), u()); else if (m === 6 || m === 9) add(o(), u()); else if (m === 7 || m === 8) add(l(), u());
    else if (m === 5) { add(l(), u()); add(o(), r()); } else { add(l(), o()); add(r(), u()); }
  }
  const used = new Set(), out = [];
  const walk = (start) => { const line = [start]; used.add(start); let cur = start; for (;;) { const nx = seg.get(cur).find((k) => !used.has(k)); if (!nx) break; used.add(nx); line.push(nx); cur = nx; }
    const zu = line.length > 3 && seg.get(cur).includes(start); out.push({ p: line.map((k) => pts.get(k)), zu }); };
  for (const [k, v] of seg) if (v.length === 1 && !used.has(k)) walk(k);
  for (const k of seg.keys()) if (!used.has(k)) walk(k);
  return out;
}
function kodexPfad(linien, runden = 2, min = 6) {
  return linien.filter((l) => l.p.length >= min).map(({ p, zu }) => {
    for (let r = 0; r < runden; r++) { const q = [], n = p.length; if (!zu) q.push(p[0]);
      for (let i = 0; i < (zu ? n : n - 1); i++) { const a = p[i], b = p[(i + 1) % n]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
      if (!zu) q.push(p[n - 1]); p = q; }
    return 'M' + p.map((a) => a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('L') + (zu ? 'z' : '');
  }).join('');
}

/* Geschlossene Fläche für alles über (oder mit aussen = 1 unter) einer Höhe. Grundlage für Wasser, Nebel und Schichten. */
function kodexFlaeche(feld, W, H, c, stufe, aussen) {
  const P = W + 2, q = new Float64Array(P * (H + 2)).fill(aussen); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) q[(y + 1) * P + x + 1] = feld[y * W + x] - stufe;
  return kodexLinien(q, P, H + 2, c, 0).map((l) => ({ zu: l.zu, p: l.p.map((a) => [a[0] - c, a[1] - c]) }));
}
/* Relief: Pfade für übereinanderliegende Schichten, von unten nach oben zeichnen, jede mit etwas Schatten */
function kodexSchichten(k, stufen) { const { z, W, H, c } = k.feld; return stufen.map((h) => ({ h, d: kodexPfad(kodexFlaeche(z, W, H, c, h, -9), 2) })); }

/* Zwölf Schichten, passend zur jeweiligen Welt: vier unter Wasser, acht an Land */
function kodexStufen(k) { const f = Array.from(k.feld.z).sort((a, b) => a - b), n = Math.min(-.1, f[Math.floor(f.length * .02)]), h = Math.max(.3, f[Math.floor(f.length * .97)]); return [n * 3, n * .7, n * .42, n * .18, 0, .1, .22, .35, .49, .64, .8, .96].map((v, i) => i < 5 ? v : v * h); }

function kodexKarte({ seed, art = 'kueste', breite = 880, hoehe = 600, zelle = 8, orte = [], sicht = 185 }) {
  const c = zelle, W = Math.ceil(breite / c) + 1, H = Math.ceil(hoehe / c) + 1, N = W * H;
  const n1 = kodexRauschen(seed + '|a'), n2 = kodexRauschen(seed + '|b'), n3 = kodexRauschen(seed + '|c'), z = new Float64Array(N), rnd = kodexZufall(seed + '|r');
  const winkel = rnd() * 6.283, dx = Math.cos(winkel), dy = Math.sin(winkel);
  const krater = Array.from({ length: 13 }, () => ({ x: rnd() * W, y: rnd() * H, r: 3 + rnd() * rnd() * 17 }));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / 34, v = y / 34, qx = u + .5 * n2(u, v, 2), qy = v + .5 * n2(u + 5, v + 3, 2), f = n1(qx, qy, 4);
    const kante = ((x / W - .5) * dx * 1.3 + (y / H - .5) * dy * 1.3); let h;
    if (art === 'archipel') h = f * 1.5 - .14;
    else if (art === 'gebirge') { const g = 1 - Math.abs(n1(qx * .8, qy * .8, 4)) * 2.3; h = .22 + g * .75 + f * .35 + kante * .5; }
    else if (art === 'krater') { h = .45 + f * .5; for (const k of krater) { const d = Math.hypot(x - k.x, y - k.y) / k.r; if (d < 1) h += (d * d - .75) * .055 * k.r; else if (d < 1.7) h += .014 * k.r * (1.7 - d) / .7; } }
    else h = f * .95 + kante * 1.5 + .08;
    z[y * W + x] = h;
  }
  const at = (x, y) => z[Math.max(0, Math.min(H - 1, Math.round(y / c))) * W + Math.max(0, Math.min(W - 1, Math.round(x / c)))];

  /* Orte: wer schon Koordinaten hat, behält sie. Neue Orte verschieben nie alte. */
  const fest = orte.filter((o) => o.x != null).map((o) => ({ ...o }));
  const platziert = orte.map((o) => {
    if (o.x != null) return fest.find((q) => q.id === o.id);
    const r = kodexZufall(seed + '|' + o.id); let best = null, bw = -1e9;
    for (let i = 0; i < 700; i++) {
      const x = 70 + r() * (breite - 140), y = 50 + r() * (hoehe - 100), h = at(x, y); if (h < .03 && o.typ !== 'insel') continue; if (h < .02) continue;
      const s = 26, um = [at(x + s, y), at(x - s, y), at(x, y + s), at(x, y - s)], nass = um.filter((a) => a < 0).length, steil = Math.max(...um) - Math.min(...um);
      let w = r() * .25; if (o.typ === 'hafen') w += (nass === 1 || nass === 2 ? 2 : -1) - steil; else if (o.typ === 'gipfel') w += h * 3; else if (o.typ === 'insel') w += nass * .7; else if (o.typ === 'ruine') w += h + steil; else w += -steil * 3 - nass * .3 - Math.abs(h - .25);
      const nah = Math.min(1e9, ...fest.map((q) => Math.hypot(q.x - x, q.y - y))); if (nah < 130) w -= (130 - nah) / 18; if (!fest.length) w -= Math.hypot(x - breite / 2, y - hoehe / 2) / 160; if (fest.some((q) => Math.abs(q.y - y) < 36 && Math.abs(q.x - x) < 290)) w -= 3; if (fest.length && nah > 330) w -= (nah - 330) / 200;
      if (w > bw) { bw = w; best = { x: Math.round(x), y: Math.round(y) }; }
    }
    const p = { ...o, ...(best || { x: breite / 2, y: hoehe / 2 }) }; fest.push(p); return p;
  });

  /* Flüsse: folgen dem Gefälle eines geglätteten Höhenfelds und schlängeln leicht */
  const fluss = [], glatt = Float64Array.from(z);
  for (let r = 0; r < 5; r++) { const t = Float64Array.from(glatt); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; glatt[i] = (t[i] * 2 + t[i - 1] + t[i + 1] + t[i - W] + t[i + W]) / 6; } }
  const weich = (x, y) => { const X = Math.max(0, Math.min(W - 2, Math.floor(x / c))), Y = Math.max(0, Math.min(H - 2, Math.floor(y / c))), u = x / c - X, v = y / c - Y, i = Y * W + X; return (glatt[i] * (1 - u) + glatt[i + 1] * u) * (1 - v) + (glatt[i + W] * (1 - u) + glatt[i + W + 1] * u) * v; };
  if (art !== 'krater') for (let i = 0; i < 90 && fluss.length < 5; i++) {
    let x = 20 + rnd() * (breite - 40), y = 20 + rnd() * (hoehe - 40), vx = 0, vy = 0, ok = false; if (weich(x, y) < .3) continue; const p = [], start = [x, y];
    for (let s = 0; s < 400; s++) { if (s % 2 === 0) p.push([x, y]); if (at(x, y) < -.02) { p.push([x, y]); ok = true; break; } if (x < 0 || y < 0 || x > breite || y > hoehe) break;
      const gx = weich(x - 6, y) - weich(x + 6, y), gy = weich(x, y - 6) - weich(x, y + 6), g = Math.hypot(gx, gy) || 1e-9; if (g < .0012) break;
      const w = n3(x / 38, y / 38, 2) * 1.5, co = Math.cos(w), si = Math.sin(w); vx = vx * .6 + (gx * co - gy * si) / g; vy = vy * .6 + (gx * si + gy * co) / g; const l = Math.hypot(vx, vy) || 1; x += vx / l * 5; y += vy / l * 5; }
    if (ok && p.length > 12 && fluss.every((f) => f.p.every((q) => Math.hypot(q[0] - start[0], q[1] - start[1]) > 70))) {
      /* mündet in einen vorhandenen Fluss, sobald er ihn berührt */
      const j = p.findIndex((q) => fluss.some((f) => f.p.some((k) => Math.hypot(k[0] - q[0], k[1] - q[1]) < 9))); fluss.push({ p: j > 0 ? p.slice(0, j + 1) : p, zu: false });
    }
  }

  /* Wege: Dijkstra vom neuen besuchten Ort zum nächsten schon verbundenen */
  const besucht = platziert.filter((o) => o.status === 'besucht'), weg = [], faehre = [];
  const pfad = (A, B) => { const d = new Float64Array(N).fill(1e9), v = new Int32Array(N).fill(-1), i0 = Math.round(A.y / c) * W + Math.round(A.x / c), i1 = Math.round(B.y / c) * W + Math.round(B.x / c), eimer = [[i0]]; d[i0] = 0;
    for (let k = 0; k < eimer.length; k++) for (const i of eimer[k] || []) { if (i === i1) break; if (Math.floor(d[i] * 4) < k) continue; const x = i % W, y = (i / W) | 0;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = x + a, Y = y + b; if ((!a && !b) || X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X, k2 = Math.hypot(a, b) * (1 + Math.abs(z[j] - z[i]) * 45 + (z[j] < 0 ? 3 : 0)), nd = d[i] + k2; if (nd < d[j] - 1e-6) { d[j] = nd; v[j] = i; const e = Math.floor(nd * 4); (eimer[e] = eimer[e] || []).push(j); } } }
    const p = []; for (let i = i1; i >= 0; i = v[i]) { p.push([(i % W) * c, ((i / W) | 0) * c, z[i] < 0]); if (i === i0) break; } return p; };
  besucht.forEach((o, i) => { if (!i) return; const ziel = besucht.slice(0, i).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y))[0];
    let teil = []; for (const q of pfad(o, ziel)) { if (teil.length && teil[teil.length - 1][2] !== q[2]) { (teil[0][2] ? faehre : weg).push({ p: teil, zu: false }); teil = [teil[teil.length - 1].slice(0, 2).concat(q[2])]; } teil.push(q); } if (teil.length) (teil[0][2] ? faehre : weg).push({ p: teil, zu: false }); });

  const ruhig = (l) => ({ zu: false, p: l.p.filter((q, i) => i % 4 === 0 || i === l.p.length - 1) });

  /* Wald: kleine Zeichen, wo es feucht und nicht zu steil ist */
  let wald = ''; if (art !== 'krater') { const r = kodexZufall(seed + '|w'); for (let y = 12; y < hoehe; y += 13) for (let x = 12; x < breite; x += 14) { const X = x + r() * 8, Y = y + r() * 7, h = at(X, Y); if (h > .1 && h < .62 && n3(X / 210, Y / 210, 3) > .17 && !platziert.some((o) => Math.abs(o.x - X) < 60 && Math.abs(o.y - Y) < 24)) wald += 'M' + (X - 3).toFixed(1) + ' ' + Y.toFixed(1) + 'l3 -7 3 7'; } }

  /* Rand auf "Land" setzen, damit sich die Wasserflächen schliessen */
  const rand = (feld, wert) => kodexFlaeche(feld, W, H, c, 0, wert);
  const stufen = (von, bis, s, f) => { let o = ''; for (let i = 1, h = von; Math.abs(h) < Math.abs(bis); h += s, i++) if (f(i)) o += kodexPfad(kodexLinien(z, W, H, c, h), 1); return o; };

  /* Nebel: Abstand zum nächsten besuchten Ort, mit ausgefranstem Rand */
  const e = new Float64Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 1e9; for (const o of besucht) m = Math.min(m, Math.hypot(o.x - x * c, o.y - y * c)); for (const l of weg.concat(faehre)) for (let i = 0; i < l.p.length; i += 5) m = Math.min(m, Math.hypot(l.p[i][0] - x * c, l.p[i][1] - y * c) + 95); e[y * W + x] = sicht - m + n3(x / 13, y / 13, 3) * 75; }
  const nebel = besucht.length >= platziert.length && platziert.length ? '' : 'M-9 -9H' + (breite + 9) + 'V' + (hoehe + 9) + 'H-9z' + kodexPfad(rand(e, -1).filter((l) => l.zu), 1);
  return { seed, art, breite, hoehe, feld: { z, W, H, c }, orte: platziert, pfade: { wasser: kodexPfad(rand(z, 1), 2), tiefe: stufen(-.09, -1.3, -.09, () => true), hoehe: stufen(.09, 2, .09, (i) => i % 4), hoeheDick: stufen(.09, 2, .09, (i) => !(i % 4)), fluss: kodexPfad(fluss, 2, 3), weg: kodexPfad(weg.map(ruhig), 3, 2), faehre: kodexPfad(faehre.map(ruhig), 3, 2), wald, nebel } };
}

const KODEX_STILE = {
  tag:    { land: '#eef2ee', wasser: '#cde2f0', wlinie: '#175487', hoehe: '#8a4b1e', wald: '#2c6435', tinte: '#1b2226', leer: '#f8faf7', marke: '#a81f28' },
  nacht:  { land: '#1d2a3a', wasser: '#101a28', wlinie: '#5f9cc9', hoehe: '#a08a6a', wald: '#6fa38a', tinte: '#eef0ea', leer: '#172230', marke: '#ff8a6b' },
  planet: { land: '#efb58c', wasser: '#5b2440', wlinie: '#8c3b5a', hoehe: '#8e3b26', wald: '#6b2f3f', tinte: '#2c1220', leer: '#f9dcc4', marke: '#0f5e66' },
  plan:   { land: '#2456a6', wasser: '#1b4488', wlinie: '#a9c8ff', hoehe: '#86acec', wald: '#cfe0ff', tinte: '#ffffff', leer: '#2d62b8', marke: '#ffd23f' }
};
function kodexKarteSVG(k, stil = 'tag', schrift = "'Old Standard TT', Georgia, serif") {
  const s = KODEX_STILE[stil], p = k.pfade, esc = (t) => String(t).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), P = (d, a) => d ? `<path d="${d}" fill="none" ${a}/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${k.breite} ${k.hoehe}"><rect width="100%" height="100%" fill="${s.land}"/>`
    + P(p.hoehe, `stroke="${s.hoehe}" stroke-width=".7"`) + P(p.hoeheDick, `stroke="${s.hoehe}" stroke-width="1.6"`)
    + `<path d="${p.wasser}" fill="${s.wasser}" stroke="${s.wlinie}" stroke-width="2" fill-rule="evenodd"/>` + P(p.tiefe, `stroke="${s.wlinie}" stroke-width=".7"`) + P(p.fluss, `stroke="${s.wlinie}" stroke-width="2.2"`)
    + P(p.wald, `stroke="${s.wald}" stroke-width="1.2"`) + P(p.weg, `stroke="${s.tinte}" stroke-width="4"`) + P(p.weg, `stroke="${s.leer}" stroke-width="2"`) + P(p.faehre, `stroke="${s.tinte}" stroke-width="1.6" stroke-dasharray="7 6"`)
    + (p.nebel ? `<path d="${p.nebel}" fill="${s.leer}" fill-rule="evenodd" stroke="${s.tinte}" stroke-width="1.2" stroke-dasharray="2 5"/>` : '')
    + k.orte.filter((o) => o.status !== 'unbekannt').map((o) => { const da = o.status === 'besucht', links = o.x > k.breite * .68;
      return (da ? `<circle cx="${o.x}" cy="${o.y}" r="7" fill="${s.leer}" stroke="${s.tinte}" stroke-width="3"/><circle cx="${o.x}" cy="${o.y}" r="2.4" fill="${s.tinte}"/>` : `<circle cx="${o.x}" cy="${o.y}" r="7" fill="none" stroke="${s.tinte}" stroke-width="1.6" stroke-dasharray="3 3"/>`)
        + [`fill="none" stroke="${da ? s.land : s.leer}" stroke-width="5" stroke-linejoin="round" aria-hidden="true"`, `fill="${s.tinte}"`].map((f) => `<text x="${o.x + (links ? -15 : 15)}" y="${o.y + 6}" text-anchor="${links ? 'end' : 'start'}" font-family="${schrift}" font-size="${da ? 22 : 18}" ${da ? 'font-weight="700"' : 'font-style="italic"'} ${f}>${esc(o.name)}</text>`).join(''); }).join('') + '</svg>';
}
export { kodexKarte, kodexKarteSVG, kodexSchichten, kodexStufen, KODEX_STILE };
