/**
 * Hauptstraße 62a, das schmale weiße Haus mit dem braunen Garagentor, nach Svens Street-View-Bildern vom 24.12.2026. Neu sind Straßenseite, Westgiebel
 * und die Traufe vorn mit Rinne; das Dach bleibt, weil das Dach der 62 daran anschließt. Die Straße liegt im Norden, links = Osten.
 */
import { farbe, dunkler, wandWeg, wand } from './much-hausbau.js?v=5';

const ID = 'DENW46AL1000UqDs', NO = [-58.43, -49.87], NW = [-63.63, -50.14], SW = [-64.21, -39.89];
const W0 = wand(NO, NW), L = W0.l, dach = (o) => 16.44 - 0.758 * o, FIRST = -5.2;                     // Dachfläche vorn, o = Meter vor der Wand

const felder = {
  h62a_f: [1.9, 1.47, 95], h62a_g: [2.41, 2.1, 75], h62a_t: [0.82, 2.1, 110], h62a_b: [0.35, 0.33, 110], h62a_nr: [0.34, 0.13, 150],
  h62a_w1: [1.07, 1.2, 70], h62a_w2: [1.08, 1.36, 70], h62a_w3: [1.02, 1.34, 80], h62a_w4: [1.7, 1.15, 50],
};
const malen = (feld) => {
  const W = '#e6e4de', baum = (p, x, y, b, h, n = 60) => { for (let k = 0; k < n; k++) { const a = x + p.r() * b, c = y + h * (0.35 + p.r() * 0.6); p.O(a, c, 0.03 + p.r() * 0.07, 0.03 + p.r() * 0.05, p.r() < 0.6 ? 'rgba(28,36,28,0.55)' : 'rgba(70,84,62,0.4)'); } };
  feld('h62a_f', (p, b, h) => {                                            // breites Fenster, helle Holzpfosten, Blumen dahinter und davor
    p.R(0, 0, b, h, '#2a211c'); p.glas(0.05, 0.1, b - 0.1, h - 0.2, '#77818a', '#39403f'); baum(p, 0.05, 0.1, b - 0.1, h - 0.25, 110); for (const [x, w] of [[0.41, 0.11], [1.4, 0.1]]) { p.R(x, 0.08, w, h - 0.16, '#b08a55'); p.R(x + w * 0.45, 0.08, 0.014, h - 0.16, '#7c5c34'); } p.V([[b - 0.3, 0.1], [b - 0.1, 0.1], [b - 0.14, h - 0.2], [b - 0.22, h - 0.2]], 'rgba(224,226,222,0.5)');
    p.R(0.09, 1.02, 0.14, 0.08, '#d9a184'); p.O(0.16, 1.0, 0.06, 0.05, '#c9876d'); for (let k = 0; k < 9; k++) p.O(0.7 + p.r() * 0.6, 1.14 + p.r() * 0.04, 0.05, 0.03, ['#c46a4a', '#8fb6b8', '#d9d2c0'][k % 3]); p.R(0.1, h - 0.17, 0.86, 0.12, '#4a2f22'); p.R(1.04, h - 0.17, 0.78, 0.12, '#4a2f22'); for (let k = 0; k < 40; k++) p.L([[0.12 + p.r() * 1.66, h - 0.17], [0.1 + p.r() * 1.68, h - 0.24 - p.r() * 0.05]], 0.008, 'rgba(176,170,140,0.7)');
  });
  feld('h62a_g', (p, b, h) => { p.R(0, 0, b, h, '#3b2d25'); for (let k = 0; k < 15; k++) { const y = k * h / 15; p.R(0, y, b, h / 15 - 0.012, ['#59463a', '#523f34', '#5e4a3d'][k % 3]); p.R(0, y, b, 0.012, 'rgba(150,126,106,0.3)'); } for (let k = 0; k < 130; k++) p.R(p.r() * b, p.r() * h, 0.1 + p.r() * 0.4, 0.007, 'rgba(34,20,12,0.3)'); p.G(0, h - 0.35, b, 0.35, 'rgba(40,50,34,0)', 'rgba(60,72,50,0.5)'); });
  feld('h62a_t', (p, b, h) => { p.R(0, 0, b, h, '#2c2220'); p.R(0.06, 0.06, b - 0.12, h - 0.06, '#3a2c28'); p.R(0.19, 0.2, 0.44, 0.92, '#241814'); for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) p.glas(0.22 + i * 0.2, 0.23 + k * 0.3, 0.17, 0.25, i && k === 1 ? '#a9a496' : '#5c6263', '#3a4042'); p.R(0.13, 1.28, b - 0.26, 0.7, '#2a201d'); for (let k = 0; k < 12; k++) p.R(0.14, 1.3 + k * 0.056, b - 0.28, 0.03, '#433430'); p.R(b - 0.15, 1.12, 0.04, 0.16, '#b7b2a6'); p.R(b - 0.22, 1.16, 0.09, 0.02, '#b7b2a6'); });
  feld('h62a_b', (p, b, h) => { p.leer(0, 0, b, h); p.V([[0.01, 0.12], [b / 2, 0.01], [b - 0.01, 0.12]], '#1c1d1f'); p.R(0.04, 0.11, b - 0.08, h - 0.12, '#17181a'); p.R(0.07, 0.15, b - 0.14, 0.025, '#4b4e52'); p.R(0.09, 0.21, b - 0.18, 0.07, '#26282b'); });
  feld('h62a_nr', (p, b, h) => { p.leer(0, 0, b, h); p.T('62a', b / 2, h / 2, 0.1, 0.3, '#1b1b1b', '700 {}px Georgia, serif'); });
  feld('h62a_w1', (p, b, h) => { p.R(0, 0, b, h, '#cfc6b2'); p.fenster(0.05, 0.04, b - 0.1, h - 0.06, { f: W, d: 0.07, glas: ['#aab3b4', '#8f9a9c'], stoff: 'store' }); });
  feld('h62a_w2', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#5a3d2c', d: 0.09, fl: 2, mitte: 0.1, glas: ['#5c574e', '#38342f'] }); });
  feld('h62a_w3', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#4e3426', d: 0.09, fl: 2, mitte: 0.1, glas: ['#4b4a45', '#2d2c29'] }); });
  feld('h62a_w4', (p, b, h) => { p.R(0, 0, b, h, W); for (let k = 0.05; k < h * 0.72; k += 0.05) { p.R(0.05, k, b - 0.1, 0.038, '#e2e0d9'); p.R(0.05, k + 0.038, b - 0.1, 0.012, '#a9a79e'); } p.glas(0.08, h * 0.74, b - 0.16, h * 0.2, '#4d5558', '#363c3f'); });
};

export default {
  name: 'Hauptstraße 62a', felder, malen,
  umbauen(haeuser, gauben) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false; wandWeg(b, NO, NW); wandWeg(b, SW, NW); if (gauben?.kamine) delete gauben.kamine[ID]; return b;   // der Schornstein aus den Laserpunkten ist in Wirklichkeit die Antenne
  },
  bauen(B) {
    const { K, neg, RUNTER, AUF } = B, WEISS = farbe('#e7e5de'), HELL = farbe('#e2ddd0'), BRAUN = farbe('#5a4336'), DUNKEL = farbe('#43403f'), ZIEGEL = farbe('#857672'), ZINK = farbe('#8f979a'), MOOS = farbe('#5d5c4a');
    const W = B.wand(NO, NW), V = B.wand(NW, SW), q2 = (p) => [p[0], p[2]], von = (X, s, o) => q2(X.E(s, 0, o)), fw = (s) => 16.44 + 0.767 * Math.min(s, V.l - s);
    // ---------- Straßenseite ----------
    B.mauer('putz', W, [0, L, 9.2, 16.4], WEISS, [{ q: [1.57, 3.47, 13.8, 15.27], bild: 'h62a_f', tief: 0.17, col: HELL, bank: { col: DUNKEL, vor: 0.09, dick: 0.07, ueber: 0.13 } }, { q: [0.43, 2.84, 10.4, 12.5], bild: 'h62a_g', tief: 0.13, col: HELL }, { q: [3.43, 4.25, 10.4, 12.5], bild: 'h62a_t', tief: 0.14, col: HELL }]);
    B.kasten(W, -0.04, L + 0.16, 12.87, 12.97, 0, 0.17, DUNKEL); K.quad(W.E(-0.04, 12.972, 0), W.E(L + 0.16, 12.972, 0), W.E(L + 0.16, 12.972, 0.17), W.E(-0.04, 12.972, 0.17), AUF, MOOS); B.kasten(W, 2.97, 3.34, 11.46, 11.74, 0, 0.12, farbe('#1d1e20')); B.tafel(W, 'h62a_b', 2.98, 3.33, 11.48, 11.81, 0.125); B.tafel(W, 'h62a_nr', 4.4, 4.74, 12.47, 12.6, 0.008);
    K.zug([W.E(0.12, 10.93, 0.02), W.E(0.12, 10.93, 0.1), W.E(3.14, 11.0, 0.1), W.E(3.14, 11.0, 0.02)], 0.016, farbe('#5b5e60'), { n: 6 });
    // Fallrohr mit Schwanenhals
    B.rohr([W.E(0.2, 16.02, 0.48), W.E(0.2, 15.86, 0.48), W.E(0.1, 15.3, 0.1), W.E(0.1, 15.1, 0.1), W.E(0.1, 10.0, 0.1)], 0.05, ZINK, W.t); for (const y of [14.4, 12.6, 11.0]) B.kasten(W, 0.03, 0.17, y - 0.02, y + 0.02, 0, 0.15, dunkler(ZINK, 0.9)); K.stange(W.E(0.2, 15.9, 0.48), W.E(0.2, 16.04, 0.48), 0.055, ZINK, { n: 8, r1: 0.1 });

    // ---------- Westgiebel ----------
    B.mauer('putz', V, [[0, 7.0], [V.l, 7.0], [V.l, 16.4], [5.13, 20.33], [0, 16.4]], WEISS, [{ q: [5.13, 6.2, 16.8, 18.0], bild: 'h62a_w1', tief: 0.13 }, { q: [4.95, 6.03, 14.0, 15.36], bild: 'h62a_w2', tief: 0.13 }, { q: [3.58, 4.6, 11.26, 12.6], bild: 'h62a_w3', tief: 0.14 }, { q: [8.65, 10.1, 11.67, 12.82], bild: 'h62a_w4', tief: 0.1 }].map((x) => ({ ...x, col: HELL, bank: { col: farbe('#a5977f'), vor: 0.06, dick: 0.08, ueber: 0.1 } })));
    for (let k = 0; k < 6; k++) K.stange(V.E(3.66 + k * 0.172, 11.22, 0.07), V.E(3.66 + k * 0.172, 12.64, 0.07), 0.009, farbe('#2b2b2c'), { n: 4 }); for (const y of [11.4, 11.93, 12.46]) K.stange(V.E(3.55, y, 0.07), V.E(4.63, y, 0.07), 0.009, farbe('#2b2b2c'), { n: 4 });

    // ---------- Traufe vorn, Überstand am Westgiebel ----------
    { const U = 0.26, T = 0.42, P = (s, o, d = 0.035) => W.E(s, dach(o) + d, o), d = (e) => B.schraege('pfanne', e, ZIEGEL, { unten: DUNKEL, tief: 0.07 }), H = -(V.l - 5.13) - 5.13; d([P(-0.05, T), P(L + U, T), P(L + U, -0.45), P(-0.05, -0.45)]); d([P(L - 0.03, -0.45), P(L + U, -0.45), W.E(L + U, 20.45, -5.13), W.E(L - 0.03, 20.45, -5.13)]); d([W.E(L - 0.03, 16.44, H), W.E(L + U, 16.44, H), W.E(L + U, 20.45, -5.13), W.E(L - 0.03, 20.45, -5.13)]);
      K.quad(P(-0.05, -0.45, 0.0), P(L + U, -0.45, 0.0), P(L + U, -0.45, 0.04), P(-0.05, -0.45, 0.04), neg(W.n), dunkler(ZIEGEL, 0.6));
      // Ortgangbretter, Kasten an der Ecke
      const s = L + U, a = [T, dach(T)], m = [-5.13, 20.42], h = [H, 16.44]; for (const [p, q] of [[a, m], [h, m]]) { K.quad(W.E(s, p[1] - 0.2, p[0]), W.E(s, q[1] - 0.2, q[0]), W.E(s, q[1] + 0.05, q[0]), W.E(s, p[1] + 0.05, p[0]), W.t, farbe('#8a6a50')); K.quad(W.E(s, p[1] - 0.2, p[0]), W.E(s, q[1] - 0.2, q[0]), W.E(L, q[1] - 0.2, q[0]), W.E(L, p[1] - 0.2, p[0]), RUNTER, BRAUN); }
      { const y0 = 15.58, c = [[L - 0.08, 0], [L - 0.08, T - 0.05], [L + U - 0.02, T - 0.05], [L + U - 0.02, 0]].map(([u, o]) => von(W, u, o)); for (let i = 0; i < 3; i++) { const X = B.wand(c[i], c[i + 1]); K.quad(X.E(0, y0), X.E(X.l, y0), X.E(X.l, 16.14 + (i === 2 ? 0.26 : 0)), X.E(0, 16.14), X.n, DUNKEL); } B.platte('K', c, y0, RUNTER, dunkler(DUNKEL, 0.8)); }
      B.kasten(W, -0.05, L + U, 15.86, 16.06, T - 0.06, T - 0.02, DUNKEL); B.platte('K', [[-0.05, T - 0.04], [L, T - 0.04], [L, 0], [-0.05, 0]].map(([u, o]) => von(W, u, o)), 15.92, RUNTER, dunkler(DUNKEL, 0.8)); B.rinne(W.E(-0.05, dach(T) + 0.03, T + 0.07), W.E(L + U + 0.08, dach(T) + 0.03, T + 0.07), 0.075, ZINK);
      // zwei Reihen Schneefang, Dachluke
      const g = farbe('#6d665f'); for (const o of [0.05, -0.3]) { for (const y of [0.1, 0.25]) K.stange(P(0.02, o, y), P(L + 0.15, o, y), 0.013, g, { n: 4 }); for (let u = 0.05; u < L + 0.15; u += 0.13) K.stange(P(u, o, 0.03), P(u, o - 0.05, 0.27), 0.01, g, { n: 3, enden: false }); }
      B.dachfenster([P(1.55, -0.95), P(2.1, -0.95), P(2.1, -1.4), P(1.55, -1.4)], farbe('#a9aeb0'), farbe('#d5dcde')); }
    // ---------- Antenne am First, kleiner Schornstein ----------
    { const x = -63.35, z = -45.05, a = farbe('#8b8784'); B.antenne(x, 20.2, z, 23.75, [{ y: 23.55, l: 1.5, n: 9, b: 0.5, dx: -0.6, dz: -0.8 }, { y: 23.1, l: 0.5, n: 3, b: 1.1, dx: -0.4, dz: -0.9 }], a); for (const y of [21.4, 22.15]) { K.stange([x, y, z], [x + 0.05, y, z + 0.14], 0.018, a, { n: 5 }); B.schuessel(x + 0.06, y + 0.05, z + 0.16, 0.34, 0.25, 1, farbe('#b7bab9')); } B.kamin(-59.25, -44.75, [1, 0.03], 0.62, 0.5, 19.8, 20.95, { stoff: 'putz', col: farbe('#8f9698'), kappe: farbe('#7d8486') }); K.stange([-59.25, 20.95, -44.75], [-59.25, 21.2, -44.75], 0.09, farbe('#9ea4a5'), { n: 8 }); }
  },
};
