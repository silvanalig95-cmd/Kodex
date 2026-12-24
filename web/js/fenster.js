/*
 * fenster.js: Fensteranordnung für Kodex. Übernommen aus design/prototyp/kodex-fenster.js;
 * geändert ist nur die Verpackung als ES-Modul. Änderungen an der Logik gehören in die Design-Vorlage.
 *
 * Fensteranordnung für Kodex. Reine Funktionen, kein DOM, keine Bibliotheken.
 *
 * Fenster liegen nie übereinander: Der Bildschirm ist in Spalten geteilt, jede Spalte in Felder.
 * Zustand: { spalten: [{ b, felder: [{ id, h, fest, spiel, zeit }] }], uhr }   (b und h sind Anteile)
 *   fest  = angeheftet, wird nie automatisch ersetzt
 *   spiel = vom Spiel geöffnet, schliesst sich bei der nächsten Handlung wieder
 *
 * Jede Funktion gibt einen neuen Zustand zurück, B und H sind Breite und Höhe der Fläche in Pixeln.
 *   neu()                                     nur die Geschichte
 *   oeffnen(a, id, B, H, { spiel, neben })    -> { a, ersetzt }  sucht selbst den besten Platz
 *   schliessen(a, id)
 *   verschieben(a, id, ziel, seite, B, H)     seite: links, rechts, oben, unten, mitte (tauschen); null = kein Platz
 *   ziehen(a, teiler, pixel, B, H)            Trennlinie bewegen
 *   einpassen(a, B, H)                        Ansicht für kleinere Flächen, der gespeicherte Zustand bleibt
 *   rechtecke(a, B, H)                        -> { felder: { id: {x,y,b,h} }, teiler: [...] }
 */
export const KodexFenster = (() => {
  const LUECKE = 7, MIN_H = 170;
  const ART = { geschichte: { w: 1.35, min: 400 }, karte: { w: 1.15, min: 300 }, eintrag: { w: .9, min: 300 }, kodex: { w: 1, min: 300 } };
  const art = (id) => ART[id.split(':')[0]] || { w: .85, min: 280 };
  const kopie = (a) => JSON.parse(JSON.stringify(a));
  const maxSpalten = (B) => B < 760 ? 1 : Math.max(2, Math.min(5, Math.floor(B / 400)));
  const maxFelder = (H) => Math.max(1, Math.min(4, Math.floor(H / 240)));
  const alle = (a) => a.spalten.flatMap((s) => s.felder);
  const wo = (a, id) => { for (let i = 0; i < a.spalten.length; i++) { const j = a.spalten[i].felder.findIndex((f) => f.id === id); if (j >= 0) return [i, j]; } return null; };
  const ordnen = (a) => { a.spalten = a.spalten.filter((s) => s.felder.length); const sb = a.spalten.reduce((x, s) => x + s.b, 0); a.spalten.forEach((s) => { s.b /= sb; const sh = s.felder.reduce((x, f) => x + f.h, 0); s.felder.forEach((f) => { f.h /= sh; }); }); return a; };
  const neu = () => ({ uhr: 1, spalten: [{ b: 1, felder: [{ id: 'geschichte', h: 1, fest: true, spiel: false, zeit: 0 }] }] });
  const spaltenGewicht = (s) => Math.max(...s.felder.map((f) => art(f.id).w));
  const neueSpalte = (a, stelle, feld) => { const summe = a.spalten.reduce((x, s) => x + spaltenGewicht(s), 0); a.spalten.splice(stelle, 0, { b: art(feld.id).w / summe, felder: [{ ...feld, h: 1 }] }); return ordnen(a); };
  const insFeld = (s, stelle, feld) => { const n = s.felder.length; s.felder.splice(stelle, 0, { ...feld, h: 1 / n }); };

  function schliessen(a, id) { if (id === 'geschichte' || !wo(a, id)) return a; a = kopie(a); a.spalten.forEach((s) => { s.felder = s.felder.filter((f) => f.id !== id); }); return ordnen(a); }

  function oeffnen(alt, id, B, H, opt = {}) {
    let a = kopie(alt); a.uhr++; const da = wo(a, id), feld = { id, h: 1, fest: false, spiel: !!opt.spiel, zeit: a.uhr };
    if (da) { const f = a.spalten[da[0]].felder[da[1]]; f.zeit = a.uhr; if (!opt.spiel) f.spiel = false; return { a, ersetzt: null }; }
    const typ = id.split(':')[0];
    /* Ein neuer Eintrag ersetzt den letzten nicht angehefteten, statt immer mehr Fenster zu öffnen */
    if (typ === 'eintrag' && !opt.neben) { const f = alle(a).filter((q) => q.id.startsWith('eintrag:') && !q.fest).sort((x, y) => y.zeit - x.zeit)[0]; if (f) { Object.assign(f, feld, { h: f.h }); return { a, ersetzt: null }; } }
    if (a.spalten.length < maxSpalten(B)) return { a: neueSpalte(a, a.spalten.length, feld), ersetzt: null };
    const frei = a.spalten.map((s, i) => ({ s, i })).filter(({ s }) => !s.felder.some((f) => f.id === 'geschichte') && s.felder.length < maxFelder(H));
    if (frei.length) {
      const passt = ({ s }) => s.felder.length * 2 + (typ === 'eintrag' && s.felder.some((f) => /^(eintrag:|kodex|personen|orte)/.test(f.id)) ? -1 : 0) + (s.felder.some((f) => f.id === 'karte') ? 1 : 0);
      frei.sort((x, y) => passt(x) - passt(y) || y.i - x.i); insFeld(frei[0].s, frei[0].s.felder.length, feld); return { a: ordnen(a), ersetzt: null };
    }
    /* Alles voll: das am längsten unbenutzte, nicht angeheftete Fenster macht Platz */
    const alt1 = alle(a).filter((f) => f.id !== 'geschichte').sort((x, y) => (x.fest - y.fest) || (x.zeit - y.zeit))[0];
    if (!alt1) return { a: neueSpalte(a, a.spalten.length, feld), ersetzt: null };
    const weg = alt1.id; Object.assign(alt1, feld, { h: alt1.h }); return { a, ersetzt: weg };
  }

  function verschieben(alt, id, ziel, seite, B, H) {
    if (id === ziel) return null; let a = kopie(alt); const v = wo(a, id), z = wo(a, ziel); if (!v || !z) return null; const feld = a.spalten[v[0]].felder[v[1]]; feld.spiel = false;
    if (seite === 'mitte') { const q = a.spalten[z[0]].felder[z[1]], h1 = feld.h, h2 = q.h; a.spalten[v[0]].felder[v[1]] = { ...q, h: h1 }; a.spalten[z[0]].felder[z[1]] = { ...feld, h: h2 }; return a; }
    const quelle = a.spalten[v[0]]; quelle.felder.splice(v[1], 1);
    if (seite === 'links' || seite === 'rechts') {
      const b = quelle.felder.length ? null : quelle.b; if (!quelle.felder.length) a.spalten.splice(v[0], 1);
      if (a.spalten.length >= maxSpalten(B)) return null; const i = wo(a, ziel)[0] + (seite === 'rechts' ? 1 : 0);
      if (b != null) { a.spalten.splice(i, 0, { b, felder: [{ ...feld, h: 1 }] }); return ordnen(a); } return neueSpalte(ordnen(a), i, feld);
    }
    if (!quelle.felder.length) a.spalten.splice(v[0], 1); const [i, j] = wo(a, ziel); if (a.spalten[i].felder.length >= maxFelder(H)) return null;
    insFeld(a.spalten[i], j + (seite === 'unten' ? 1 : 0), feld); return ordnen(a);
  }

  function einpassen(alt, B, H) {
    const a = kopie(alt), ms = maxSpalten(B), mf = maxFelder(H); if (ms === 1) return a;
    while (a.spalten.length > ms) { let k = a.spalten.length - 1; if (a.spalten[k].felder.some((f) => f.id === 'geschichte')) k--; const [s] = a.spalten.splice(k, 1); let z = a.spalten.length - 1; if (a.spalten[z].felder.some((f) => f.id === 'geschichte') && z > 0) z--; a.spalten[z].felder.push(...s.felder); }
    a.spalten.forEach((s) => { while (s.felder.length > mf) { const w = s.felder.filter((f) => f.id !== 'geschichte').sort((x, y) => (x.fest - y.fest) || (x.zeit - y.zeit))[0]; s.felder.splice(s.felder.indexOf(w), 1); } });
    return ordnen(a);
  }

  /* Anteile in Pixel, ohne dass ein Wert unter sein Mindestmass fällt */
  function verteilen(anteile, mins, platz) {
    const ms = mins.reduce((x, y) => x + y, 0); if (ms >= platz) return mins.map((m) => m / ms * platz);
    const px = anteile.map((q) => q * platz), fest = px.map(() => false);
    for (let r = 0; r < px.length; r++) { let neu = false; px.forEach((p, i) => { if (!fest[i] && p < mins[i] - .01) { px[i] = mins[i]; fest[i] = true; neu = true; } }); if (!neu) break; const rest = platz - px.reduce((x, p, i) => x + (fest[i] ? p : 0), 0), summe = anteile.reduce((x, q, i) => x + (fest[i] ? 0 : q), 0); px.forEach((p, i) => { if (!fest[i]) px[i] = anteile[i] / summe * rest; }); }
    return px;
  }
  const breiten = (a, B) => verteilen(a.spalten.map((s) => s.b), a.spalten.map((s) => Math.max(...s.felder.map((f) => art(f.id).min))), B - LUECKE * (a.spalten.length - 1));
  const hoehen = (s, H) => verteilen(s.felder.map((f) => f.h), s.felder.map(() => MIN_H), H - LUECKE * (s.felder.length - 1));

  function rechtecke(a, B, H) {
    const felder = {}, teiler = []; let x = 0;
    breiten(a, B).forEach((b, i) => { let y = 0; hoehen(a.spalten[i], H).forEach((h, j) => { felder[a.spalten[i].felder[j].id] = { x, y, b, h }; y += h; if (j < a.spalten[i].felder.length - 1) { teiler.push({ art: 'h', i, j, x, y, b, h: LUECKE }); y += LUECKE; } }); x += b; if (i < a.spalten.length - 1) { teiler.push({ art: 'b', i, x, y: 0, b: LUECKE, h: H }); x += LUECKE; } });
    return { felder, teiler };
  }

  function ziehen(alt, t, px, B, H) {
    const a = kopie(alt);
    if (t.art === 'b') { const w = breiten(a, B), m = a.spalten.map((s) => Math.max(...s.felder.map((f) => art(f.id).min))), d = Math.max(m[t.i] - w[t.i], Math.min(w[t.i + 1] - m[t.i + 1], px)); w[t.i] += d; w[t.i + 1] -= d; a.spalten.forEach((s, i) => { s.b = w[i]; }); }
    else { const s = a.spalten[t.i], h = hoehen(s, H), d = Math.max(MIN_H - h[t.j], Math.min(h[t.j + 1] - MIN_H, px)); h[t.j] += d; h[t.j + 1] -= d; s.felder.forEach((f, j) => { f.h = h[j]; }); }
    return ordnen(a);
  }
  const setze = (alt, id, werte) => { const a = kopie(alt), p = wo(a, id); if (p) Object.assign(a.spalten[p[0]].felder[p[1]], werte); return a; };
  return { neu, oeffnen, schliessen, verschieben, ziehen, einpassen, rechtecke, setze, alle, wo, maxSpalten, maxFelder };
})();
