/* Prüft Vollständigkeit und Lesbarkeit aller Themes in themen.css. Start: node test-themen.js */
const fs = require('fs'), css = fs.readFileSync(__dirname + '/themen.css', 'utf8'), L = require('./themen.js');
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const kon = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const bl = {}; for (const m of css.matchAll(/^\.thema-(\w+) \{([^}]+)\}/gm)) bl[m[1]] = Object.fromEntries([...m[2].matchAll(/--(\w+): ([^;]+);/g)].map((q) => [q[1], q[2]]));
const soll = Object.keys(bl.folio), TYP = ['person', 'ort', 'fraktion', 'gegenstand', 'wesen', 'ereignis']; let fehler = 0; const sag = (t) => { fehler++; console.log('FEHLER ' + t); };
for (const { id } of L) { const v = bl[id]; if (!v) { sag(id + ' fehlt in themen.css'); continue; } soll.filter((s) => !(s in v)).forEach((s) => sag(id + ': --' + s + ' fehlt'));
  const P = [['text', 'blatt', 7], ['text', 'blatt2', 7], ['leise', 'blatt', 4.5], ['leise', 'blatt2', 4.5], ['knopft', 'knopf', 4.5], ['aktfg', 'aktbg', 7], ['aktok', 'aktbg', 4.5], ['da', 'halo', 7], ['leistet', 'leiste', 4.5], ['leistea', 'leiste', 3]].concat(TYP.flatMap((t) => [[t, 'blatt', 4.5], [t, 'blatt2', 4.5]]));
  P.forEach(([a, b, m]) => { const k = kon(v[a], v[b]); if (k < m) sag(`${id}: ${a} auf ${b} nur ${k.toFixed(2)}, nötig ${m}`); }); }
console.log(fehler ? fehler + ' Fehler' : L.length + ' Themes vollständig und lesbar'); process.exitCode = fehler ? 1 : 0;
