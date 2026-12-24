/* Prüft mit zufälligen Bedienfolgen, dass Fenster sich nie überlappen, nie verschwinden und die Fläche füllen. Start: node test-fenster.js */
const F = require('./kodex-fenster.js'); let s = 7; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }, w = (l) => l[Math.floor(r() * l.length)];
const IDS = ['karte', 'kodex', 'personen', 'orte', 'gepaeck', 'aufgaben', 'chronik', 'ansicht', 'eintrag:a', 'eintrag:b', 'eintrag:c']; let n = 0;
const pruefe = (a, B, H, was) => { const e = F.einpassen(a, B, H), { felder } = F.rechtecke(e, B, H), l = Object.entries(felder), ids = F.alle(e).map((f) => f.id), fehler = (t) => { throw Error(was + ': ' + t + ' ' + JSON.stringify(e)); };
  if (new Set(ids).size !== ids.length) fehler('doppelt'); if (!ids.includes('geschichte')) fehler('Geschichte fehlt');
  let fl = 0; l.forEach(([k, q], i) => { if (!(q.b > 0 && q.h > 0) || q.x < -.5 || q.y < -.5 || q.x + q.b > B + .5 || q.y + q.h > H + .5) fehler(k + ' ausserhalb'); if (B >= 760 && (q.b < 279 || q.h < 160)) fehler(k + ' zu klein'); fl += q.b * q.h; l.slice(i + 1).forEach(([m, p]) => { if (q.x < p.x + p.b - .5 && p.x < q.x + q.b - .5 && q.y < p.y + p.h - .5 && p.y < q.y + q.h - .5) fehler(k + ' über ' + m); }); });
  if (fl < B * H * .93) fehler('Lücken ' + (fl / B / H).toFixed(2)); n++; };
for (let lauf = 0; lauf < 400; lauf++) { let B = w([800, 960, 1290, 1536, 1850, 2500]), H = w([560, 720, 900, 1300]), a = F.neu();
  for (let i = 0; i < 40; i++) { a = B >= 760 ? F.einpassen(a, B, H) : a; const ids = F.alle(a).map((f) => f.id), z = r(); let was;
    if (z < .4) { was = 'öffnen'; const id = w(IDS); const e = F.oeffnen(a, id, B, H, { neben: r() < .4, spiel: r() < .2 }); a = e.a; if (!F.wo(a, id)) throw Error('nicht geöffnet'); }
    else if (z < .5) { was = 'schliessen'; a = F.schliessen(a, w(ids)); } else if (z < .75) { was = 'verschieben'; const vor = ids.length; const e = F.verschieben(a, w(ids), w(ids), w(['links', 'rechts', 'oben', 'unten', 'mitte']), B, H); if (e) { if (F.alle(e).length !== vor) throw Error('Fenster verloren'); a = e; } }
    else if (z < .9) { was = 'ziehen'; const t = F.rechtecke(a, B, H).teiler; if (t.length) a = F.ziehen(a, w(t), (r() - .5) * 900, B, H); } else if (z < .95) a = F.setze(a, w(ids), { fest: true }); else { was = 'Grösse'; B = w([800, 960, 1290, 1536, 1850, 2500]); H = w([560, 720, 900, 1300]); }
    pruefe(a, B, H, was); } }
console.log(n + ' Anordnungen geprüft: keine Überlappung, kein verlorenes Fenster');
