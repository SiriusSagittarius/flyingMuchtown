/**
 * Hauptstraße 24 von hinten: der Klinkerbau neben der Apotheke, nach Svens Bild vom Parkplatz (24.12.2026). Neu sind nur die Rückwand, der
 * Vorsprung im Westen mit Balkontür, das hintere Dach mit Gaube und Balkon. Straßenseite, Laden und vordere Gaube bleiben, wie sie sind.
 * Maße entlang der Rückwand der Apotheke (S), damit Dach und Balkon beider Häuser aneinanderpassen.
 */
import { farbe, dunkler, wandWeg, wand, eck, prismen } from './much-hausbau.js?v=5';

const ID = 'DENW46AL1000UqjW', WN = [274.8, -36.17], WS = [274.52, -28.67], OS = [284.37, -28.31], ON = [284.93, -36.03], FW = [274.62, 6.32, -31.28], FO = [284.56, 6.32, -30.92];
const S0 = wand([262.31, -26.59], [274.42, -26.28]), X0 = 12.12, X1 = 15.89, XT = 16.12, XO = 22.32;   // S-Maß: Westwand, Ecke des Vorsprungs, Kante des Vordachs, Ostgiebel
const dach = (o) => 1.235 - 1.017 * o, TW = 0.82, TO = -1.0, TERRASSE = -1.91;                          // hintere Dachfläche; Traufe über dem Vorsprung und über der Ostwand
const q2 = (p) => [p[0], p[2]], P2 = (s, o) => q2(S0.E(s, 0, o));
const G0 = 12.6, G1 = 15.8, BO = -1.6;                                                                  // Balkon oben: links, rechts, Gaubenwand
let bereit = false;

const felder = {
  k24_bt: [1.44, 2.05, 80], k24_raute: [1.41, 1.0, 110], k24_schmal: [0.52, 1.52, 90], k24_gross: [0.82, 1.69, 90], k24_glas: [0.72, 0.9, 90], k24_klein: [0.36, 1.09, 110], k24_breit: [0.8, 0.6, 90], k24_ro: [1.67, 2.05, 45], k24_milch: [1.4, 2.2, 45],
};
const malen = (feld) => {
  const W = '#e9e8e4', raute = (p, x, y, b, h, nx, ny, d, f) => { const w = b / nx, v = h / ny; for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) p.L([[x + i * w, y + (k + 0.5) * v], [x + (i + 0.5) * w, y + k * v], [x + (i + 1) * w, y + (k + 0.5) * v], [x + (i + 0.5) * w, y + (k + 1) * v], [x + i * w, y + (k + 0.5) * v]], d, f); };
  const bausteine = (p, b, h, nx, ny) => { p.R(0, 0, b, h, '#8f938c'); for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) { const x = i * b / nx + 0.012, y = k * h / ny + 0.012, w = b / nx - 0.024, v = h / ny - 0.024; p.G(x, y, w, v, '#8d9a96', '#5b6764'); p.R(x + w * 0.15, y + v * 0.15, w * 0.35, v * 0.3, 'rgba(226,234,230,0.4)'); p.R(x + w * 0.45, y + v * 0.6, w * 0.4, v * 0.2, 'rgba(40,48,46,0.3)'); } };
  feld('k24_bt', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.08, fl: 2, mitte: 0.1, glas: ['#3a3835', '#2a2826'] }); p.V([[0.42, 0.1], [0.66, 0.1], [0.66, h - 0.1], [0.5, h - 0.1]], '#cfc6b4'); p.V([[0.8, 0.1], [0.98, 0.1], [0.92, h - 0.1], [0.8, h - 0.1]], '#cfc6b4'); p.R(1.0, 0.2, 0.32, 0.9, 'rgba(150,160,162,0.45)'); });
  feld('k24_raute', (p, b, h) => { p.R(0, 0, b, h, W); for (const x of [0.07, b / 2 + 0.05]) { p.glas(x, 0.07, b / 2 - 0.12, h - 0.14, '#454c4e', '#565e5e'); p.R(x, h * 0.5, b / 2 - 0.12, h * 0.5 - 0.07, 'rgba(206,210,204,0.45)'); raute(p, x, 0.07, b / 2 - 0.12, h - 0.14, 4, 5, 0.018, '#e6e6e0'); } });
  feld('k24_schmal', (p, b, h) => p.fenster(0, 0, b, h, { f: W, d: 0.07, glas: ['#4d5558', '#2f3436'], stoff: 'store', hoch: 0.98 }));
  feld('k24_gross', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.1, glas: ['#8c979b', '#4d565a'] }); p.R(0.12, 0.12, b - 0.24, 0.5, 'rgba(222,226,224,0.35)'); });
  feld('k24_glas', (p, b, h) => bausteine(p, b, h, 4, 5)); feld('k24_breit', (p, b, h) => bausteine(p, b, h, 4, 3));
  feld('k24_klein', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.06, 0.06, b - 0.12, h - 0.12, '#454c4e', '#5a6262'); raute(p, 0.06, 0.06, b - 0.12, h - 0.12, 2, 5, 0.018, '#e6e6e0'); });
  feld('k24_ro', (p, b, h) => { p.R(0, 0, b, h, '#c9c8c2'); for (let k = 0.1; k < h - 0.05; k += 0.05) { p.R(0.05, k, b - 0.1, 0.038, '#dcdad3'); p.R(0.05, k + 0.038, b - 0.1, 0.012, '#a7a59d'); } });
  feld('k24_milch', (p, b, h) => { p.R(0, 0, b, h, '#6d7a78'); p.G(0.04, 0.04, b - 0.08, h - 0.08, '#9fb0ac', '#83938f'); p.V([[0.1, 0.1], [0.7, 0.1], [0.1, 1.2]], 'rgba(232,240,238,0.3)'); });
};

export default {
  name: 'Hauptstraße 24, Rückseite', felder, malen,
  umbauen(haeuser) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false; const nah = (p, i, q) => Math.abs(p[i] - q[0]) < 0.03 && Math.abs(p[i + 2] - q[1]) < 0.03, hat = (p, q) => { for (let i = 0; i < p.length; i += 3) if (nah(p, i, q)) return true; return false; };
    b.r = b.r.filter((p) => !(hat(p, WS) && hat(p, OS)));                                              // hintere Dachfläche weg, die vordere bleibt
    wandWeg(b, WS, OS); for (const p of b.w) for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 3.5 && p[i + 1] < 4 && (nah(p, i, WS) || nah(p, i, OS))) p[i + 1] = 3.45;   // Giebel hinten so hoch wie die neue Dachfläche
    const V = wand(ON, WN), L = V.l, tief = (o) => V.lage(...P2(17, o))[1];
    b.k = [[0.8, ...WN, ...WS, ...OS, ...ON], [1.0, ...P2(X0, -2.5), ...P2(X1, -2.5), ...P2(X1, 0), ...P2(X0, 0)], ...prismen(V, 0, L, [0.0, 0.85], [-4.95, 6.3], [tief(TO), 2.25], 5), [3.4, ...P2(X0 + 0.6, BO), ...P2(X1 - 0.1, BO), ...P2(X1 - 0.1, -3.2), ...P2(X0 + 0.6, -3.2)]];
    bereit = true; return b;
  },
  hoehe(x, z) {                                                             // der untere Balkon läuft neben dem Anbau der Apotheke weiter
    if (!bereit || x < 274 || x > 278.3 || z < -26.6 || z > -24.5) return null; const [s, o] = S0.lage(x, z);
    return o > 0 && s > X0 && s < 13.65 + (1.42 - o) * 1.3 && o < 1.5 ? TERRASSE : null;
  },
  bauen(B) {
    const { K, S, AUF, RUNTER, neg } = B, STEIN = farbe('#c2947c'), ZIEGEL = farbe('#a39b95'), SCHIEFER = farbe('#9ca4ac'), ZINK = farbe('#8b9396'), HOLZ = farbe('#6a625c'), BANK = farbe('#a5a297'), WEISS = farbe('#ecebe8'), RO = farbe('#6a7276'), FENSTER = farbe('#e9e8e4');
    const H = B.wand([262.31, -26.59], [274.42, -26.28]), P = (s, o, d = 0) => H.E(s, dach(o) + d, o), von = (s, o) => q2(H.E(s, 0, o)), V = B.wand(von(X0, 0), von(X1, 0)), R = B.wand(WS, OS), hier = q2(H.E(X1, 0, 0)), rO = R.lage(...hier)[0], bank = { col: BANK, vor: 0.07, dick: 0.07, ueber: 0.09 }, yR = (s) => dach(H.lage(...q2(R.E(s, 0, 0)))[1]) - 0.06;
    // ---------- Vorsprung: Balkontür oben, Rautenfenster unten ----------
    B.mauer('klinker', V, [[0, -6.6], [V.l, -6.6], [V.l, 1.17], [0, 1.17]], STEIN, [{ q: [1.2, 2.64, TERRASSE + 0.05, 0.2], bild: 'k24_bt', tief: 0.12, col: dunkler(STEIN, 0.9) }, { q: [1.3, 2.71, -3.47, -2.47], bild: 'k24_raute', tief: 0.12, col: dunkler(STEIN, 0.9), bank }]);
    { const E = B.wand(hier, q2(R.E(rO, 0, 0))), y = (s) => dach(-s) - 0.06; B.mauer('klinker', E, [[0, -6.6], [E.l, -6.6], [E.l, y(E.l)], [0, 1.17]], farbe('#9c6250')); }
    // ---------- Wand dahinter ----------
    B.mauer('klinker', R, [[rO, -6.6], [R.l, -6.6], [R.l, yR(R.l)], [rO, yR(rO)]], STEIN, [[5.58, 6.1, -1.02, 0.5, 'k24_schmal'], [7.29, 8.11, -1.07, 0.62, 'k24_gross'], [7.3, 8.02, 1.5, 2.4, 'k24_glas'], [5.63, 5.99, -3.51, -2.42, 'k24_klein'], [7.5, 8.3, -3.1, -2.5, 'k24_breit'], [8.6, 9.4, -3.1, -2.5, 'k24_breit']].map(([a, e, y0, y1, bild]) => ({ q: [a, e, y0, y1], bild, tief: 0.11, col: dunkler(STEIN, 0.9), bank })));
    // ---------- Dach: eine Fläche, über dem Vorsprung länger, mit Ausschnitt für den Balkon ----------
    const first = (s) => { const x = H.E(s, 0, -5)[0], t = (x - FW[0]) / (FO[0] - FW[0]); return FW.map((v, i) => v + (FO[i] - v) * t); }, SOF = farbe('#4b4744'), d = (e) => B.schraege('pfanne', e, ZIEGEL, { unten: SOF, tief: 0.09 });
    d([P(X0, TW), P(G0, TW), first(G0), first(X0)]); d([P(G0, TW), P(G1, TW), P(G1, 0.42), P(G0, 0.42)]); d([P(G0, -2.7), P(G1, -2.7), first(G1), first(G0)]); d([P(G1, TW), P(XT + 0.1, TW), first(XT + 0.1), first(G1)]); d([P(XT + 0.1, TO), P(XO + 0.28, TO), first(XO + 0.28), first(XT + 0.1)]);
    K.stange([FW[0], FW[1] + 0.02, FW[2]], first(XO + 0.28).map((v, i) => v + (i === 1 ? 0.02 : 0)), 0.095, dunkler(ZIEGEL, 0.85), { n: 7 });
    { const s = XT + 0.1, a = P(s, TW), e = P(s, TO), n = H.t; K.quad([a[0], a[1] - 0.2, a[2]], [a[0], a[1] + 0.03, a[2]], [e[0], e[1] + 0.03, e[2]], [e[0], e[1] - 0.2, e[2]], n, HOLZ); const f = XO + 0.28, u = P(f, TO), o = first(f); K.quad([u[0], u[1] - 0.24, u[2]], [u[0], u[1] + 0.04, u[2]], [o[0], o[1] + 0.04, o[2]], [o[0], o[1] - 0.24, o[2]], n, HOLZ); K.quad([u[0], u[1] - 0.24, u[2]], [u[0], u[1] + 0.04, u[2]], [o[0], o[1] + 0.04, o[2]], [o[0], o[1] - 0.24, o[2]].map((v, i) => v - n[i] * 0.03), neg(n), HOLZ); }
    for (let s = X0 + 0.45; s < XT; s += 0.72) if (s < 15.95) K.balken(P(s, 0.05, -0.17), P(s, TW - 0.08, -0.17), 0.09, 0.13, HOLZ, H.t); for (let s = XT + 0.5; s < XO + 0.2; s += 0.72) K.balken(P(s, -2.28, -0.17), P(s, TO - 0.08, -0.17), 0.09, 0.13, HOLZ, H.t);
    B.rinne(H.E(X0 + 0.02, dach(TW) + 0.02, TW + 0.07), H.E(XT + 0.14, dach(TW) + 0.02, TW + 0.07), 0.08, ZINK); B.rinne(H.E(XT + 0.1, dach(TO) + 0.02, TO + 0.07), H.E(XO + 0.32, dach(TO) + 0.02, TO + 0.07), 0.08, ZINK);
    { const s = X1 - 0.1; B.rohr([H.E(s, 0.4, 0.89), H.E(s, 0.24, 0.89), H.E(s, -0.85, 0.1), H.E(s, -1.0, 0.1), H.E(s, -6.2, 0.1)], 0.05, ZINK, H.t); for (const y of [-1.6, -3.4, -5.0]) B.kasten(H, s - 0.065, s + 0.065, y - 0.02, y + 0.02, 0, 0.15, dunkler(ZINK, 0.9)); const w = R.l - 0.2, o = R.lage(...von(XO, TO + 0.07))[1]; B.rohr([R.E(w, 2.22, o), R.E(w, 2.06, o), R.E(w, 0.9, 0.1), R.E(w, 0.72, 0.1), R.E(w, -6.4, 0.1)], 0.05, ZINK, R.t); for (const y of [0.2, -1.8, -3.8]) B.kasten(R, w - 0.065, w + 0.065, y - 0.02, y + 0.02, 0, 0.15, dunkler(ZINK, 0.9)); }
    // Dachfenster, Lüftungsrohre, Schüssel
    for (const [a, e] of [[17.55, 18.35], [20.4, 21.15]]) B.dachfenster([P(a, -2.0), P(e, -2.0), P(e, -2.8), P(a, -2.8)], farbe('#a9aeb0'), farbe('#dfe6e8')); for (const [s, o] of [[18.95, -4.4], [19.67, -4.0], [21.84, -1.9]]) { const p = P(s, o); K.stange(p, [p[0], p[1] + 0.38, p[2]], 0.06, farbe('#77706a'), { n: 8 }); K.stange([p[0], p[1] + 0.38, p[2]], [p[0], p[1] + 0.46, p[2]], 0.095, farbe('#6b655f'), { n: 8, r1: 0.05 }); }
    { const p = P(21.95, -4.55); K.stange(p, [p[0], p[1] + 0.5, p[2]], 0.025, ZINK, { n: 6 }); B.schuessel(p[0], p[1] + 0.62, p[2], 0.42, 1, 0.55, farbe('#8d9496')); }
    // ---------- Gaube mit Balkon ----------
    { const g = (o) => 3.14 - 0.414 * o, a0 = G0 + 0.1, a1 = G1 - 0.02, W = (a, e) => B.wand(von(...a), von(...e)); B.mauer('schiefer', H, [a0, a1, 1.15, g(BO) - 0.06], SCHIEFER, [{ q: [13.38, 15.05, 1.2, 3.25], bild: 'k24_ro', tief: 0.07, col: FENSTER, fasche: { b: 0.06, v: 0.02, col: FENSTER, ohne: [0] } }], { o: BO });
      const l = W([a0, -3.1], [a0, BO]), r = W([a1, BO], [a1, -3.1]), k = (o) => g(o) - 0.05; B.mauer('schiefer', l, [[0, dach(-3.1) - 0.05], [l.l, dach(BO) - 0.08], [l.l, k(BO)], [0, k(-3.1)]], SCHIEFER); B.mauer('schiefer', r, [[0, dach(BO) - 0.08], [r.l, dach(-3.1) - 0.05], [r.l, k(-3.1)], [0, k(BO)]], SCHIEFER);
      B.schraege('pfanne', [H.E(G0 - 0.17, g(-1.33), -1.33), H.E(G1 + 0.32, g(-1.33), -1.33), H.E(G1 + 0.32, g(-3.15), -3.15), H.E(G0 - 0.17, g(-3.15), -3.15)], ZIEGEL, { unten: farbe('#8f9290'), tief: 0.1 }); for (const s of [G0 - 0.17, G1 + 0.32]) K.balken(H.E(s, g(-1.33) - 0.06, -1.33), H.E(s, g(-3.05) - 0.06, -3.05), 0.035, 0.16, farbe('#8f9698'), H.t); K.quad(H.E(G0 - 0.17, 3.52, -1.34), H.E(G1 + 0.32, 3.52, -1.34), H.E(G1 + 0.32, 3.52, BO), H.E(G0 - 0.17, 3.52, BO), RUNTER, farbe('#8f9290')); K.quad(H.E(G0 - 0.17, 3.52, -1.33), H.E(G1 + 0.32, 3.52, -1.33), H.E(G1 + 0.32, g(-1.33) - 0.02, -1.33), H.E(G0 - 0.17, g(-1.33) - 0.02, -1.33), H.n, farbe('#8f9698'));
      B.rinne(H.E(G0 - 0.2, g(-1.33), -1.27), H.E(G1 + 0.36, g(-1.33), -1.27), 0.065, ZINK); B.rohr([H.E(G1 + 0.24, 3.66, -1.27), H.E(G1 + 0.24, 3.45, -1.27), H.E(G1 + 0.2, 3.2, -1.5), H.E(G1 + 0.2, dach(-1.5) + 0.05, -1.5)], 0.035, ZINK, H.t);
      // Boden, Seitenwangen, Bretter
      K.quad(H.E(G0, 1.2, 0.42), H.E(G1, 1.2, 0.42), H.E(G1, 1.2, BO), H.E(G0, 1.2, BO), AUF, farbe('#8d897f')); B.kasten(H, G0, G1, dach(0.42) - 0.06, 1.14, 0.36, 0.42, farbe('#4a4e54')); for (const [s, n] of [[G0, H.t], [G1, neg(H.t)]]) { K.tri(H.E(s, 1.2, 0.03), H.E(s, 1.2, BO), H.E(s, dach(BO), BO), n, farbe('#6c747b')); K.tri(H.E(s, 1.2, 0.03), H.E(s, 1.2, 0.42), H.E(s, dach(0.42) - 0.05, 0.42), neg(n), farbe('#4a4e54')); }
      for (const [y0, y1] of [[0.99, 1.45], [1.55, 1.79]]) { B.kasten(H, G0 - 0.12, G1 + 0.12, y0, y1, 0.47, 0.49, WEISS); for (const [s, n] of [[G0 - 0.12, neg(H.t)], [G1 + 0.12, H.t]]) K.quad(H.E(s, y0, 0.49), H.E(s, y1, 0.49), H.E(s, y1, -0.35), H.E(s, y0, -0.35), n, WEISS); }
      K.zug([H.E(G0 - 0.08, 1.87, -0.6), H.E(G0 - 0.08, 1.87, 0.44), H.E(G1 + 0.08, 1.87, 0.44), H.E(G1 + 0.08, 1.87, -0.6)], 0.02, RO, { n: 6 }); for (const s of [G0 - 0.08, 14.2, G1 + 0.08]) K.stange(H.E(s, 0.95, 0.44), H.E(s, 1.87, 0.44), 0.018, RO, { n: 5 }); }
    // ---------- unterer Balkon: läuft vom Anbau der Apotheke weiter und schräg zur Wand ----------
    { const a = [274.37, -24.69], e = q2(H.E(13.72, 0, 1.51)), f = q2(H.E(15.55, 0, 0)), WB = farbe('#968d80'), X = B.wand(a, e), Y = B.wand(e, f), rand = [[274.37, -24.69], e, f, von(X0 - 0.03, 0)]; B.platte('beton', rand, TERRASSE, AUF, farbe('#a39c90'), true); B.platte('K', rand, -2.19, RUNTER, farbe('#b9b5ac')); K._ring(rand, -2.25, TERRASSE - 0.02, 1.2);
      for (const [W, l0] of [[X, 0], [Y, 0.02]]) { B.mauer('beton', W, [0, W.l, -2.19, TERRASSE], WB); K.stange(W.E(0, -0.98, 0.05), W.E(W.l, -0.98, 0.05), 0.024, RO, { n: 7 }); for (const [y0, y1] of [[-1.8, -1.35], [-1.28, -1.12]]) B.kasten(W, l0 && 0.03, W.l, y0, y1, 0.07, 0.09, WEISS); for (const s of l0 ? [0.02, W.l * 0.5, W.l - 0.05] : [0.05, 1.45]) K.stange(W.E(s, -2.15, 0.05), W.E(s, -0.98, 0.05), 0.022, RO, { n: 6 }); K.hindLinie(W.E(0, -1.5, 0.05), W.E(W.l, -1.5, 0.05), 0.08, -2.19, -0.96, 0.9); }
      // Milchglas zwischen den beiden Balkonen
      const G = B.wand(von(X0 - 0.03, 0.02), von(X0 - 0.03, 1.42)), F = B.wand(von(X0 - 0.03, 1.42), von(X0 - 0.03, 0.02)); B.tafel(G, 'k24_milch', 0, 1.4, TERRASSE, 0.29, 0.02); B.tafel(F, 'k24_milch', 0, 1.4, TERRASSE, 0.29, 0.02); for (const s of [0, 1.4]) K.stange(G.E(s, TERRASSE, 0), G.E(s, 0.32, 0), 0.025, RO, { n: 6 }); K.stange(G.E(0, 0.31, 0), G.E(1.4, 0.31, 0), 0.025, RO, { n: 6 }); K.hindLinie(G.E(0, 0, 0), G.E(1.4, 0, 0), 0.05, TERRASSE, 0.3, 0.8); }
    void S; void eck;
  },
};
