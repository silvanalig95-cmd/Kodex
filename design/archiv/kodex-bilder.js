/*
 * kodex-bilder.js: Bilder, die das Spiel selbst erzeugt. Reines JavaScript, ohne Bibliotheken.
 * Alles entsteht aus dem Namen: gleicher Name = immer gleiches Bild, nichts muss gespeichert werden.
 *
 * kodexRosette(bekannt, gesamt)  Felder eines Kreises, hell = bekannt (viewBox 0 0 200 200)
 * kodexFigur(name, typ)          Pixelfigur, typ p|o|f|g|w|e (viewBox 0 0 14 14), Pfade a, b, x = Haupt-, Neben-, Lichtfarbe
 * kodexFremdschrift(text)        unentzifferte Zeile (viewBox 0 0 520 34)
 * kodexFleck(name)               Tuschefleck (viewBox 0 0 400 230)
 * KODEX_SYMBOLE                  Symbole der sechs Eintragstypen (viewBox 0 0 24 24, nur Linien, stroke-width 2)
 */
const KODEX_SYMBOLE = {
  p: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8M4 21c1-5 4-7 8-7s7 2 8 7',
  o: 'M12 21s-7-6.5-7-11.5a7 7 0 0 1 14 0C19 14.5 12 21 12 21zM12 7v5M9.5 9.5h5',
  f: 'M6 3v18M6 4h12l-3 4 3 4H6',
  g: 'M12 3l7 6-7 12-7-12zM5 9h14',
  w: 'M5 4c0 7 2 12 7 16M11 4c0 6 1 10 4 13M17 4c0 4 .5 7 2 9',
  e: 'M6 3h12M6 21h12M7 3c0 7 10 11 10 18M17 3c0 7-10 11-10 18'
};

function kodexRosette(bekannt, gesamt) {
  const pt = (r, a) => (100 + r * Math.cos(a)).toFixed(1) + ' ' + (100 + r * Math.sin(a)).toFixed(1);
  if (gesamt < 2) return [{ hell: bekannt > 0, d: 'M100 10A90 90 0 1 1 99.9 10z' }];
  return Array.from({ length: gesamt }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / gesamt, b = a + 2 * Math.PI / gesamt; return { hell: i < bekannt, d: 'M' + pt(38, a) + 'L' + pt(90, a) + 'A90 90 0 0 1 ' + pt(90, b) + 'L' + pt(38, b) + 'z' }; });
}

/* Pixelfiguren: halbe Schablone je Typ, mit dem Namen als Seed gefüllt und gespiegelt. # fest, + zufällig, o hell */
const KODEX_SCHABLONEN = {
  p: ['       ', '     ##', '    +##', '    #o#', '    ###', '     ##', '   +###', '  #+###', '  # ###', '  o ###', '    ##+', '    ## ', '    ## ', '   +## '],
  o: ['      #', '     ##', '    ###', '   ####', '  #####', '   ####', '   +#o#', '   ####', '   +#o#', '   ####', '   ###o', '   ###o', ' ++###o', '#######'],
  f: ['       ', '  #    ', '  #####', '  #+###', '  ##++#', '  ##+oo', '  #+#oo', '  ##+#o', '  #+###', '  ##+##', '   ####', '    ###', '     ##', '      #'],
  g: ['       ', '      #', '     +#', '    o##', '    ###', '   +###', '   #+##', '   ##+#', '  +####', '  ##+##', ' ######', ' ++++++', '     o#', '       '],
  w: ['       ', ' #     ', ' +#    ', '  ++   ', '   ####', '  +####', '  ##o##', ' ######', '#+##+##', '#+#####', '# +#+##', '  # #+ ', ' #  #  ', '       '],
  e: ['       ', ' ######', '  #    ', '  #oooo', '   #ooo', '    #oo', '     #o', '     +o', '    #+o', '   # oo', '  # ooo', '  #oooo', ' ######', '       ']
};
function kodexFigur(n, t) { let h = 11; for (const c of n) h = (h * 33 + c.charCodeAt(0)) >>> 0; const r = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return (h >>> 9) / 8388608; }; let a = '', b = '', x = '';
  KODEX_SCHABLONEN[t].forEach((z, j) => [...z].forEach((k, i) => { if (k === ' ' || (k === '+' && r() < .4)) return; const p = (q) => 'M' + q + ' ' + j + 'h1v1h-1z', s = p(i) + p(13 - i); if (k === 'o') x += s; else if (k === '+' || r() < .26 || j > 10 && i < 5) b += s; else a += s; })); return { a, b: b || 'M0 0', x: x || 'M0 0' }; }

/* Eigene Schrift: jedes Zeichen entsteht aus wenigen Federzügen, abhängig vom Namen des Eintrags */
const ZUEGE = ['M0 4V26', 'M0 26V10Q8 2 12 12V26', 'M12 6Q0 4 0 16T12 26', 'M0 6H12M6 6V30', 'M0 18Q6 6 12 18T0 26', 'M0 26Q14 24 10 6', 'M0 10L12 22M12 10L0 22', 'M12 4Q2 10 6 18T2 32', 'M0 16H12M0 8Q6 2 12 8', 'M6 4V24Q6 32 14 28'];
const ZUSATZ = ['', '', 'M4 1H9', 'M6 0V.5', 'M-2 16H3', 'M10 29H15'];
function kodexFremdschrift(txt) { let h = 7; for (const c of txt) h = (h * 31 + c.charCodeAt(0)) >>> 0; const r = () => { h = (Math.imul(h, 1103515245) + 12345) >>> 0; return (h >>> 8) / 16777216; }; let x = 4, d = ''; const ende = 300 + r() * 190;
  const setz = (s) => s.replace(/([MLQTVH])([^MLQTVH]*)/g, (m, b, z) => { const a = (z.match(/-?[\d.]+/g) || []).map(Number); if (b === 'V') return 'V' + a[0]; if (b === 'H') return 'H' + (x + a[0]).toFixed(1); return b + a.map((v, i) => i % 2 ? v : (x + v).toFixed(1)).join(' '); });
  while (x < ende) { const w = 2 + Math.floor(r() * 5); for (let i = 0; i < w && x < 500; i++) { d += setz(ZUEGE[Math.floor(r() * ZUEGE.length)]) + setz(ZUSATZ[Math.floor(r() * ZUSATZ.length)]); x += 19; } x += 13; } return d; }

/* Tuschefleck: ein ausgefranster Kreis, dessen Form aus dem Namen entsteht */
function kodexFleck(n) { let h = 3; for (const c of n) h = (h * 37 + c.charCodeAt(0)) >>> 0; const r = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return (h >>> 9) / 8388608; }; let d = ''; for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, q = 92 + (r() < .22 ? r() * 95 : r() * 20); d += (i ? 'L' : 'M') + (200 + q * Math.cos(a) * 1.15).toFixed(0) + ' ' + (115 + q * Math.sin(a) * .95).toFixed(0); } d += 'z'; for (let i = 0; i < 9; i++) { const x = r() * 400, y = r() * 230, s = 2 + r() * 6; d += 'M' + (x - s).toFixed(1) + ' ' + y.toFixed(1) + 'a' + s.toFixed(1) + ' ' + s.toFixed(1) + ' 0 1 0 ' + (2 * s).toFixed(1) + ' 0a' + s.toFixed(1) + ' ' + s.toFixed(1) + ' 0 1 0 ' + (-2 * s).toFixed(1) + ' 0'; } return d; }

if (typeof module !== 'undefined') module.exports = { KODEX_SYMBOLE, kodexRosette, kodexFigur, kodexFremdschrift, kodexFleck };
