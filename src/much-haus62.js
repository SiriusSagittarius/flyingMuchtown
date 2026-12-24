/**
 * Hauptstraße 62, das Fachwerkhaus mit dem Schiefergiebel, nach Svens Street-View-Bild vom 24.12.2026. Das Bild zeigt nur die rechte Hälfte der Front,
 * die linke ist sinngemäß ergänzt. Die Westseite des Dachs ist steiler als im amtlichen Modell (Laserpunkte), das Dach der 62a läuft hinein.
 * Die Straße liegt im Norden, links = Osten.
 */
import { farbe, dunkler, wandWeg, wand } from './much-hausbau.js?v=3';

const ID = 'DENW46AL1000Uqtv', NO = [-48.39, -49.72], NW = [-58.42, -50.22], L = wand(NO, NW).l, FIRST = [5.62, 20.37], TW = 16.42, TO = 15.07, HL = wand([-58.87, -41.7], [-54.45, -41.48]);
const felder = { h62_r: [0.98, 1.48, 90], h62_t: [1.52, 2.4, 110], h62_a: [0.62, 0.97, 100], h62_b: [0.62, 0.97, 100], h62_g: [0.8, 1.0, 80] };
const malen = (feld) => {
  const W = '#f0efeb', lam = (p, x, y, b, h) => { for (let k = y; k < y + h - 0.02; k += 0.052) { p.R(x, k, b, 0.052, '#e6e5e0'); p.R(x, k + 0.04, b, 0.012, '#a9aaa8'); } };
  feld('h62_r', (p, b, h) => { p.R(0, 0, b, h, W); lam(p, 0.07, 0.05, b - 0.14, h - 0.24); p.R(0.13, h - 0.18, 0.33, 0.08, '#2b3135'); p.R(0.53, h - 0.18, 0.33, 0.08, '#2b3135'); });
  feld('h62_g', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.08, glas: ['#5c666b', '#363d41'], stoff: 'halb' }); });
  feld('h62_a', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.08, glas: ['#5f686a', '#3a4143'] }); p.R(0.24, 0.08, 0.28, h - 0.16, 'rgba(206,140,140,0.8)'); p.R(0.12, 0.08, 0.08, h - 0.16, 'rgba(216,220,214,0.6)'); });
  feld('h62_b', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.08, glas: ['#7c8a90', '#6d7a80'] }); });
  feld('h62_t', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.17, 0.2, 0.2, h - 0.4, '#3a4247', '#262b2e'); p.R(0.5, 0.05, 0.03, h, '#8d8f8e'); p.G(0.66, 0.16, 0.7, h - 0.42, '#30363a', '#a9bab8', '#b9c8c5'); p.R(0.66, 0.62, 0.7, 0.02, W); p.R(0.66, 1.22, 0.7, 0.05, '#3b3033'); p.R(0.57, 1.05, 0.035, 0.3, '#3d4144'); p.R(b - 0.09, 0.05, 0.02, h, '#a5a7a5'); });
};

export default {
  name: 'Hauptstraße 62', felder, malen,
  umbauen(haeuser, gauben) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false; wandWeg(b, NO, NW);
    b.w = b.w.map((p) => p.map((v, i) => (i % 3 === 1 && v > 17.5 && v < 17.6 ? TW : v)));
    b.r = [[-58.43, TW, -49.87, -58.87, TW, -41.7, -54.45, 20.37, -41.48, -54.02, 20.37, -50, -58.42, TW, -50.22], ...b.r.slice(1), [-58.43, 16.44, -49.87, -58.69, 20.38, -44.68, -54.3, 20.38, -44.45], [-58.69, 20.38, -44.68, -58.87, 18.07, -41.7, -57, 18.07, -41.61, -54.3, 20.38, -44.45]];
    if (gauben?.haus?.[ID]) gauben.haus[ID] = gauben.haus[ID].filter((g) => g[0] > -55); return b;
  },
  bauen(B) {
    const { K, RUNTER, neg } = B, WEISS = farbe('#eceae5'), HOLZ = farbe('#2b2e34'), SCH = farbe('#83888f'), ZIEGEL = farbe('#8d817c'), DUNKEL = farbe('#3a3a3c'), W = B.wand(NO, NW), oben = (s) => (s > FIRST[0] ? FIRST[1] - (s - FIRST[0]) * (FIRST[1] - TW) / (L - FIRST[0]) : TO + s * (FIRST[1] - TO) / FIRST[0]);
    const f = (a, e, y0, y1, bild) => ({ q: [a, e, y0, y1], bild, tief: 0.05, col: WEISS });
    B.mauer('putz', W, [[0, 8.4], [L, 8.4], [L, TW], FIRST, [0, TO]], WEISS, [f(7.13, 8.11, 14.08, 15.56, 'h62_r'), f(3.68, 4.66, 14.08, 15.56, 'h62_r'), { ...f(7.13, 8.65, 10.2, 12.6, 'h62_t'), tief: 0.12 }, f(6.31, 6.92, 11.07, 12.03, 'h62_b'), f(5.58, 6.17, 11.07, 12.03, 'h62_a'), f(4.85, 5.44, 11.07, 12.03, 'h62_b'), f(4.1, 4.71, 11.07, 12.03, 'h62_a')]);
    const pf = (l, y0, y1) => l.map(([a, e]) => [a, e, y0, Math.min(y1, oben((a + e) / 2) - 0.05)]), x = (a, e) => [{ von: [a, 13.94], bis: [e, 13.28], b: 0.12 }, { von: [e, 13.94], bis: [a, 13.28], b: 0.12 }];
    B.fachwerk(W, [...pf([[9.85, L], [8.84, 8.95], [8.11, 8.23], [6.99, 7.12], [6.23, 6.36], [5.49, 5.6], [4.67, 4.79], [3.55, 3.67], [2.86, 2.97], [1.72, 1.84], [0.86, 0.97], [0, 0.18]], 13.28, 16.12), ...pf([[9.81, L], [8.66, 8.78], [6.93, 7.06], [6.18, 6.3], [5.45, 5.57], [4.72, 4.84], [3.97, 4.09], [2.9, 3.02], [1.6, 1.72], [0, 0.18]], 10.6, 13.12), [7.81, 7.92, 12.74, 13.12],
      [0, L, 13.1, 13.29], [0, L, 13.94, 14.05], [0, 3.6, 14.95, 15.06], [4.7, 7.05, 14.95, 15.06], [8.15, 9.9, 14.95, 15.06], [7.0, 8.7, 12.62, 12.75], [8.7, 9.9, 12.03, 12.14], [8.7, 9.9, 10.95, 11.06], [0.1, 7.0, 12.05, 12.16], [0.1, 7.0, 10.94, 11.05], [0, 7.06, 10.48, 10.62], [8.66, L, 10.48, 10.62],
      { von: [9.12, 15.93], bis: [9.72, 15.06], b: 0.12 }, { von: [9.86, 15.31], bis: [8.98, 13.28], b: 0.12 }, { von: [9.63, 13.1], bis: [9.0, 10.62], b: 0.12 }, { von: [0.2, 14.9], bis: [0.86, 13.28], b: 0.12 }, { von: [0.36, 13.1], bis: [1.05, 10.62], b: 0.12 }, ...x(7.1, 8.13), ...x(3.65, 4.69)], HOLZ, 0.025);
    for (const [a, e] of [[0, 7.1], [8.68, L]]) B.kasten(W, a, e, 8.6, 10.48, 0, 0.03, farbe('#8d8a83')); for (const [a, e] of [[7.09, 8.15], [3.64, 4.7]]) B.kasten(W, a, e, 14.05, 14.09, 0, 0.07, WEISS); B.kasten(W, 7.06, 8.72, 9.8, 10.2, 0, 0.35, farbe('#a5a199'));
    // Schiefergiebel, steht ein Stück vor
    const o = 0.24, u = 16.1, s0 = (u - TO) / (FIRST[1] - TO) * FIRST[0]; B.mauer('schiefer', W, [[s0, u], [L, u], [L, TW], FIRST], SCH, [{ q: [6.5, 7.3, 16.8, 17.8], bild: 'h62_g', tief: 0.07, col: WEISS }], { o }); K.quad(W.E(s0, u, 0), W.E(L, u, 0), W.E(L, u, o), W.E(s0, u, o), RUNTER, DUNKEL); K.quad(W.E(L, u, 0), W.E(L, u, o), W.E(L, TW, o), W.E(L, TW, 0), W.t, SCH);
    for (const [s, y] of [[L + 0.12, TW - 0.08], [-0.2, TO - 0.16]]) { const v = o + 0.1; B.schraege('pfanne', [W.E(s, y, v), W.E(FIRST[0], FIRST[1] + 0.03, v), W.E(FIRST[0], FIRST[1] + 0.03, -0.1), W.E(s, y + 0.03, -0.1)], ZIEGEL, { unten: DUNKEL, tief: 0.06 }); K.quad(W.E(s, y - 0.17, v), W.E(FIRST[0], FIRST[1] - 0.14, v), W.E(FIRST[0], FIRST[1] + 0.05, v), W.E(s, y + 0.03, v), W.n, DUNKEL); }
    B.flaeche('putz', B.wand(HL.a, HL.b), [[0, TW], [1.87, 18.07], [0, 18.07]], { col: WEISS });
    // Eisenarme mit Messingkugeln, Lüfter
    for (const [s, y, h] of [[9.92, 15.0, 0.55], [9.9, 13.15, 0.6]]) { K.zug([W.E(s, y, 0.02), W.E(s, y, 0.3), W.E(s - 0.1, y + h, 0.42)], 0.014, HOLZ, { n: 5 }); K.zug([W.E(s, y + 0.35, 0.02), W.E(s - 0.05, y + h * 0.5, 0.36)], 0.01, HOLZ, { n: 4 }); K.stange(W.E(s - 0.1, y + h, 0.42), W.E(s - 0.1, y + h + 0.08, 0.42), 0.045, farbe('#c9a24a'), { n: 8 }); }
    K.stange(W.E(9.33, 12.76, 0), W.E(9.33, 12.76, 0.05), 0.075, farbe('#dcdcd8'), { n: 10 }); void [neg, dunkler];
  },
};
