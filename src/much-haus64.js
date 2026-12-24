/**
 * Hauptstraße 64, das große weiße Haus mit dem Schieferband im Dach, nach Svens Street-View-Bildern vom 24.12.2026 (von vorn und von der Ostseite).
 * Neu: Straßenseite, beide Giebel, Dach mit langer Gaube, Treppen, Stützmauer und Geländer an der Rampe zur 62a. Rückseite und hintere Gaube bleiben.
 * Die Straße liegt im Norden, links = Osten. s = Meter ab der Nordostecke, o = Meter vor der Wand, y = Höhe.
 */
import { farbe, dunkler, wandWeg, wand, prismen } from './much-hausbau.js?v=3';

const ID = 'DENW46AL1000UqFW', NO = [-70.85, -49.35], NW = [-84.38, -49.97], SW = [-84.92, -38.46], SO = [-71.4, -37.89];
const W0 = wand(NO, NW), G0 = wand(SO, NO), L = W0.l, LG = G0.l, FIRST = [-5.83, 24.6], HO = W0.lage(...SO)[1];      // First: Abstand hinter der Front, Höhe; HO = Rückwand
const TRAUFE = 18.07, vorn = (o) => 18.5 - 1.0463 * o;                                                               // Dachfläche vorn, o = Meter vor der Wand (im Dach negativ)
const TRITTE = [[11.84, 1.0], [11.67, 1.35], [11.5, 1.7]], TS = [5.78, 7.42];                                          // Eingang: Höhe, bis o; Breite
const PLATZ = 11.85, SEITE = Array.from({ length: 6 }, (_, i) => [PLATZ - 0.155 * (i + 1), 6.5 + i * 0.36, 6.86 + i * 0.36]);   // Seitentür: Podest und Stufen nach Norden
const mx = (z) => -66.77 - (z + 52) * 0.052, HOF = 10.92, M0 = -51.7, M1 = -42.3;                                      // Stützmauer: Ostseite, Höhe des Hofs, von, bis
const ST = { x0: -69.35, x1: -68.25, z0: -42.3, n: 15, t: 0.28, h: 0.183 };                                            // Außentreppe hinunter zum hinteren Hof
let bereit = false;

const felder = {
  h64_a: [1.24, 1.53, 90], h64_b: [1.24, 1.53, 90], h64_c: [1.24, 1.53, 90], h64_d: [1.24, 1.71, 90], h64_e: [1.24, 1.71, 90], h64_t: [1.38, 2.47, 130], h64_f: [0.66, 0.82, 100], h64_g: [0.63, 0.82, 100], h64_schild: [0.46, 1.33, 130], h64_nr: [0.17, 0.13, 170],
  h64_g1: [0.91, 0.8, 90], h64_g2: [0.87, 0.8, 90], h64_g3: [0.91, 0.8, 90], h64_o1: [1.0, 2.35, 90], h64_o2: [1.02, 1.42, 80], h64_o3: [1.0, 1.65, 90], h64_o4: [0.98, 0.85, 80], h64_o5: [0.3, 0.68, 80], h64_st: [0.95, 2.0, 110], h64_w: [0.9, 1.35, 60], h64_k: [0.6, 0.34, 90],
};
const malen = (feld) => {
  const W = '#ecebe6', rahmen = (p, b, h, x, y, w, t, o, u) => { p.R(x, y, w, t, W); p.glas(x + 0.07, y + 0.07, w - 0.14, t - 0.14, o, u); }, falten = (p, x, y, b, h, f = 'rgba(226,228,222,0.6)', n = 0.09) => { for (let k = x; k < x + b - 0.02; k += n) { p.R(k, y, n * 0.62, h, f); p.R(k + n * 0.62, y, n * 0.12, h, 'rgba(120,122,118,0.25)'); } };
  feld('h64_a', (p, b, h) => { p.R(0, 0, b, h, W); p.R(0.03, 0.02, b - 0.06, 0.16, '#dddcd6'); p.R(0.03, 0.175, b - 0.06, 0.012, 'rgba(80,78,72,0.5)'); rahmen(p, b, h, 0.02, 0.2, b - 0.04, h - 0.21, '#6f7c86', '#8b969c'); });
  feld('h64_b', (p, b, h) => { p.R(0, 0, b, h, W); p.R(0.03, 0.02, b - 0.06, 0.17, '#d9d2c2'); rahmen(p, b, h, 0.02, 0.2, b - 0.04, h - 0.21, '#5f676c', '#4b5256'); for (let k = 0.3; k < h - 0.1; k += 0.03) p.R(0.1, k, b - 0.2, 0.008, 'rgba(150,154,156,0.35)'); });
  feld('h64_c', (p, b, h) => { p.R(0, 0, b, h, '#2c3133'); p.R(0.03, 0.02, b - 0.06, 0.14, '#d9d2c2'); p.V([[0.06, 0.2], [b - 0.12, 0.2], [b - 0.03, h - 0.03], [0.02, h - 0.03]], W); p.V([[0.14, 0.29], [b - 0.21, 0.29], [b - 0.12, h - 0.13], [0.1, h - 0.13]], '#59666a'); for (let k = 0; k < 9; k++) p.V([[0.14 + k * 0.1, 0.35], [0.2 + k * 0.1, 0.35], [0.19 + k * 0.105, h - 0.14], [0.12 + k * 0.105, h - 0.14]], 'rgba(230,232,228,0.6)'); });
  const unten = (p, b, h, o, u) => { p.R(0, 0, b, h, W); p.glas(0.07, 0.07, b - 0.14, 0.33, o, o); p.glas(0.1, 0.54, b - 0.2, h - 0.66, o, u); p.R(0.03, 0.44, b - 0.06, 0.02, 'rgba(110,108,102,0.35)'); };
  feld('h64_d', (p, b, h) => { unten(p, b, h, '#77828a', '#8d979a'); falten(p, 0.1, 0.54, b - 0.2, h - 0.66); p.R(0.07, 0.07, b - 0.14, 0.33, 'rgba(210,214,210,0.35)'); });
  feld('h64_e', (p, b, h) => { unten(p, b, h, '#5a6064', '#33383b'); p.R(0.07, 0.22, b - 0.14, 0.17, 'rgba(180,184,186,0.35)'); p.V([[0.1, h - 0.12], [0.1, 0.9], [0.45, h - 0.12]], 'rgba(150,158,162,0.25)'); });
  feld('h64_t', (p, b, h) => {                                             // Oberlicht, zweiflügelige Eichentür mit Sternfenstern und Trittblech
    p.R(0, 0, b, h, '#7b553b'); p.R(0, 0, b, 0.47, W); p.glas(0.04, 0.03, b - 0.08, 0.35, '#3a3f42', '#4c5357'); p.R(0.62, 0.03, 0.68, 0.35, 'rgba(120,128,130,0.3)');
    for (const x of [0.02, b / 2 + 0.03]) { const w = b / 2 - 0.05; p.G(x, 0.48, w, h - 0.48, '#8f6448', '#956b4e', '#86603f'); p.R(x + 0.11, 0.6, w - 0.22, 1.42, '#7a5138'); p.G(x + 0.13, 0.62, w - 0.26, 1.38, '#a07252', '#976a4b', '#8c6245'); for (let k = 0; k < 90; k++) p.R(x + p.r() * w, 0.5 + p.r() * 1.7, 0.006, 0.1 + p.r() * 0.35, 'rgba(90,48,22,0.13)');
      const m = x + w / 2, y = 0.98, stern = (r, f) => { for (const s of [1, -1]) p.V([0, 1, 2].map((i) => [m + Math.sin(i * 2.0944) * r, y - s * Math.cos(i * 2.0944) * r]), f); }; stern(0.13, '#d9c39a'); stern(0.105, '#16181a'); p.R(x, h - 0.2, w, 0.2, '#2b3138'); }
    p.R(b / 2 - 0.03, 0.48, 0.055, h - 0.48, '#6f4a33'); p.R(b / 2 + 0.03, 1.42, 0.045, 0.24, '#c9ccca'); p.R(b / 2 + 0.05, 1.47, 0.11, 0.022, '#c9ccca'); p.R(0.2, 2.09, 0.34, 0.11, '#c89a68'); p.R(0.24, 2.115, 0.26, 0.055, '#6b3f22'); p.R(0.2, 0.52, 0.16, 0.03, '#4a3a2c');
  });
  feld('h64_f', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.07, 0.07, b - 0.14, h - 0.2, '#3d464a', '#515b60'); }); feld('h64_g', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.07, 0.07, b - 0.14, h - 0.2, '#5d6a72', '#77848b'); for (let k = 0; k < 90; k++) p.R(0.08 + p.r() * (b - 0.17), 0.08 + p.r() * (h - 0.24), 0.02, 0.02, 'rgba(220,228,232,0.3)'); });
  feld('h64_schild', (p, b, h) => { p.R(0, 0, b, h, '#d9dade'); p.R(0, 0, 0.02, h, '#55585c'); p.R(0.2, 0.05, 0.2, 0.025, '#6d7279'); p.R(0.09, 0.29, 0.27, 0.13, '#c4283a'); p.R(0.14, 0.325, 0.17, 0.018, '#f2dfe2'); p.R(0.18, 0.37, 0.09, 0.018, '#f2dfe2'); p.R(0.09, 0.47, 0.22, 0.012, '#a9acb2'); });
  feld('h64_nr', (p, b, h) => { p.R(0, 0, b, h, '#eef0f2'); p.T('64', b / 2, h / 2, 0.075, 0.115, '#2a55a4'); });
  feld('h64_g1', (p, b, h) => { p.R(0, 0, b, h, '#26292b'); p.R(0.06, 0.06, b - 0.14, h * 0.5, W); p.glas(0.12, 0.12, b - 0.26, h * 0.5 - 0.1, '#4a4f50', '#5f5a50'); p.R(0.03, h * 0.54, b - 0.06, h * 0.44, '#8a5a3c'); p.R(0.03, h * 0.54, b - 0.06, 0.04, '#a9714c'); });
  feld('h64_g2', (p, b, h) => { p.R(0, 0, b, h, '#26292b'); p.V([[0.12, 0.06], [b - 0.1, 0.06], [b - 0.03, h - 0.04], [0.05, h - 0.04]], W); p.V([[0.2, 0.15], [b - 0.18, 0.15], [b - 0.12, h - 0.14], [0.14, h - 0.14]], '#a9b2b4'); falten(p, 0.18, 0.2, b - 0.36, h - 0.36, 'rgba(236,238,234,0.7)', 0.07); });
  feld('h64_g3', (p, b, h) => { p.R(0, 0, b, h, '#1f2224'); p.R(0.04, 0.05, 0.05, h - 0.1, W); p.R(b - 0.32, 0.08, 0.27, h - 0.2, W); p.glas(b - 0.28, 0.13, 0.19, h - 0.3, '#6b7478', '#4c5457'); p.R(0.1, h * 0.62, b - 0.2, h * 0.34, '#7a5238'); for (let k = 0; k < 7; k++) p.O(0.16 + k * 0.09, h * 0.56 + p.r() * 0.05, 0.045, 0.06, ['#e2e0d6', '#6f8a4a', '#c9b98a'][k % 3]); });
  // ---------- Giebel ----------
  feld('h64_o1', (p, b, h) => { p.R(0, 0, b, h, W); for (const [y, t] of [[0.04, h * 0.45], [h * 0.52, h * 0.45]]) { p.V([[0.1, y + 0.04], [b - 0.16, y + 0.04], [b - 0.06, y + t], [0.05, y + t]], '#dfe0db'); p.V([[0.18, y + 0.12], [b - 0.24, y + 0.12], [b - 0.16, y + t - 0.1], [0.14, y + t - 0.1]], '#6b767b'); falten(p, 0.2, y + 0.16, b - 0.46, t - 0.32, 'rgba(224,228,226,0.45)', 0.08); } p.R(0, h * 0.485, b, 0.06, '#d5d3ca'); });
  feld('h64_o2', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.08, 0.12, b - 0.16, h - 0.2, '#5b646a', '#3c4347'); p.R(0.08, 0.02, b - 0.16, 0.08, '#d8d3c6'); });
  feld('h64_o3', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.07, 0.07, b - 0.14, 0.34, '#6f7a80', '#6f7a80'); p.glas(0.09, 0.53, b - 0.18, h - 0.63, '#77838a', '#8a9498'); falten(p, 0.09, 0.53, b - 0.18, h - 0.63); });
  feld('h64_o4', (p, b, h) => { p.R(0, 0, b, h, '#d8d3c6'); p.V([[0.1, 0.08], [b - 0.14, 0.08], [b - 0.05, h - 0.04], [0.06, h - 0.04]], W); p.V([[0.19, 0.17], [b - 0.22, 0.17], [b - 0.15, h - 0.13], [0.15, h - 0.13]], '#667177'); });
  feld('h64_o5', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.06, 0.06, b - 0.12, h - 0.12, '#66717a', '#4b555b'); });
  feld('h64_st', (p, b, h) => { p.R(0, 0, b, h, '#e8e6e0'); p.R(0.05, 0.05, b - 0.1, h - 0.05, '#dedbd3'); p.R(0.32, 0.2, 0.48, 0.72, '#2f3639'); for (const x of [0.32, 0.545, 0.775]) p.R(x, 0.2, 0.025, 0.72, '#e8e6e0'); for (const y of [0.2, 0.43, 0.66, 0.9]) p.R(0.32, y, 0.48, 0.022, '#e8e6e0'); p.R(0.2, 1.08, 0.6, 0.75, '#d3d0c7'); p.R(0.24, 1.12, 0.52, 0.67, '#dedbd3'); p.R(0.1, 1.0, 0.03, 0.16, '#8f9290'); p.R(0.1, 1.05, 0.11, 0.02, '#8f9290'); });
  feld('h64_w', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.07, glas: ['#6b767b', '#414a4e'], stoff: 'halb' }); });
  feld('h64_k', (p, b, h) => { p.R(0, 0, b, h, '#1c1d1d'); for (let k = 0; k < 6; k++) p.R(0.05 + k * 0.095, 0, 0.018, h, '#6d6a63'); p.R(0, h * 0.45, b, 0.018, '#6d6a63'); });
};

export default {
  name: 'Hauptstraße 64', felder, malen,
  umbauen(haeuser, gauben) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false;
    for (const [p, q] of [[NO, NW], [SO, NO], [SW, NW]]) wandWeg(b, p, q);
    b.r = []; const P = (l) => l.flatMap(([s, o]) => { const p = W0.E(s, 0, o); return [p[0], p[2]]; });
    b.k = [[18.05, ...NO, ...NW, ...SW, ...SO], ...prismen(W0, -0.1, L + 0.1, [0.6, 18.1], FIRST, [HO - 0.6, 18.0], 5), [20.2, ...P([[1.8, -0.3], [11.22, -0.3], [11.22, -2.3], [1.8, -2.3]])]];
    if (gauben?.haus?.[ID]) gauben.haus[ID] = gauben.haus[ID].filter((g) => g[1] > -45); if (gauben?.kamine?.[ID]) gauben.kamine[ID] = gauben.kamine[ID].filter((k) => k[1] > -44);   // hintere Gaube und hinterer Schornstein bleiben
    bereit = true; return b;
  },
  gelaende(D) {                                                            // vor der Front lagen Treppe und Sockel mit im Gelände
    const { x0, z0, nx, hmin, scale } = D.meta.terrain, q = D.q, i = (x, z) => (z - z0) * nx + x - x0, h = (x, z) => hmin + scale * q[i(x, z)];
    for (let x = -84; x <= -72; x++) { const soll = 11.02 - (x + 71) * 0.042; for (const [z, mehr] of [[-52, 0.1], [-51, 0], [-50, 0], [-49, 0]]) if (h(x, z) > soll + mehr) q[i(x, z)] = Math.round((soll + mehr - hmin) / scale); }
  },
  hoehe(x, z) {
    if (!bereit || x < -80 || x > -66.4 || z < -52.2 || z > -37.8) return null;
    const [s, o] = W0.lage(x, z); if (s > TS[0] && s < TS[1] && o > -0.4 && o < 1.7) { for (const [y, b] of TRITTE) if (o < b) return y; }
    const [g, a] = G0.lage(x, z); if (a > -0.3 && a < 1.5) { if (g > 3.2 && g <= 6.5) return PLATZ; for (const [y, u, v] of SEITE) if (g > u && g <= v) return y; }
    if (z > M0 && z < M1 && x < mx(z) && x > (z > -44.6 ? -69.4 : -68.25)) return HOF;
    if (x > ST.x0 && x < ST.x1 && z >= ST.z0) { const i = Math.floor((z - ST.z0) / ST.t); if (i < ST.n) return HOF - ST.h * (i + 1); }
    return null;
  },
  bauen(B) {
    const { K, S, AUF, RUNTER, neg } = B, WEISS = farbe('#e9e7e2'), STEIN = farbe('#c9bfa9'), SIMS = farbe('#aea592'), SOCKEL = farbe('#a08d74'), ZIEGEL = farbe('#7d838b'), SCHIEFER = farbe('#98a1a9'), DUNKEL = farbe('#4b4f55'), BRAUN = farbe('#4a4340'), SOFFIT = farbe('#c6bda9'), BLECH = farbe('#a4a9ab'), GEL = farbe('#c3c7c6'), MAUER = farbe('#8b8171'), PLATTE = farbe('#7b7568');
    const W = B.wand(NO, NW), G = B.wand(SO, NO), V = B.wand(NW, SW), q2 = (p) => [p[0], p[2]], von = (X, s, o) => q2(X.E(s, 0, o)), fasche = { b: 0.08, v: 0.012, col: STEIN }, bank = { col: SIMS, vor: 0.07, dick: 0.12, ueber: 0.13 };
    const quader = (X, s0, s1, o0, o1, y0, y1, stoff, col, oben = col) => { const e = [[s0, o0], [s0, o1], [s1, o1], [s1, o0]].map(([s, o]) => von(X, s, o)); for (let i = 0; i < 3; i++) { const Y = B.wand(e[i], e[i + 1]); B.mauer(stoff, Y, [0, Y.l, y0, y1], col, [], { fest: false }); } B.platte(stoff, e, y1, AUF, oben, true); K._ring(e, y0, y1, 1.2); };
    const fenster = (c, y0, y1, bild) => ({ q: [c - 0.62, c + 0.62, y0, y1], bild, tief: 0.16, col: STEIN, fasche: { ...fasche, ohne: [0] }, bank });

    // ======================= Straßenseite =======================
    B.mauer('putz', W, [0, L, 11.7, 17.9], WEISS, [fenster(2.39, 15.95, 17.48, 'h64_a'), fenster(6.67, 15.95, 17.48, 'h64_b'), fenster(11.03, 15.95, 17.48, 'h64_c'), fenster(2.39, 12.62, 14.33, 'h64_d'), fenster(11.03, 12.62, 14.33, 'h64_e'),
      { q: [5.04, 5.7, 13.5, 14.32], bild: 'h64_f', tief: 0.13, col: STEIN, fasche: { ...fasche, ohne: [0, 2] } }, { q: [7.75, 8.38, 13.5, 14.32], bild: 'h64_g', tief: 0.13, col: STEIN, fasche: { ...fasche, ohne: [0, 2] } }, { q: [6.02, 7.4, 11.85, 14.32], bild: 'h64_t', tief: 0.34, col: STEIN }]);
    B.mauer('bruchstein', W, [0, L, 10.2, 11.78], SOCKEL, [{ q: [2.15, 2.75, 11.08, 11.42], bild: 'h64_k', tief: 0.1, col: SOCKEL }], { o: 0.035 }); K.quad(W.E(0, 11.78, 0.035), W.E(L, 11.78, 0.035), W.E(L, 11.8, 0), W.E(0, 11.8, 0), AUF, SOCKEL);
    B.kasten(W, -0.06, L + 0.06, 15.05, 15.17, 0, 0.06, SIMS); B.kasten(W, 4.86, 8.41, 14.33, 14.5, 0, 0.13, STEIN); B.kasten(W, 4.8, 8.47, 14.49, 14.57, 0, 0.2, SIMS); for (const [a, e] of [[5.8, 6.03], [7.39, 7.64]]) { B.kasten(W, a, e, 11.84, 14.33, 0, 0.05, STEIN); B.kasten(W, a + (a < 6 ? 0 : 0.16), a + (a < 6 ? 0.07 : 0.25), 11.84, 14.33, 0.05, 0.075, SIMS); } for (const [a, e] of [[4.92, 5.8], [7.64, 8.48]]) B.kasten(W, a, e, 13.39, 13.5, -0.13, 0.08, SIMS);
    B.kasten(W, 8.04, 8.5, 12.0, 13.33, 0, 0.025, farbe('#5f6266')); B.tafel(W, 'h64_schild', 8.04, 8.5, 12.0, 13.33, 0.028); B.tafel(W, 'h64_nr', 8.5 + 0.12, 8.67 + 0.12, 13.7, 13.83, 0.01); B.kasten(W, 6.34, 6.42, 14.66, 14.74, 0, 0.05, farbe('#dedcd6'));
    // Eingangstreppe mit Wangen aus Bruchstein, Fußmatte, Kellerluke
    TRITTE.forEach(([y, o], i) => { const a = i ? TRITTE[i - 1][1] : -0.34, r = [[TS[0], a], [TS[0], o], [TS[1], o], [TS[1], a]].map(([s, d]) => von(W, s, d)); B.stufe(r, y, 11.0, farbe('#8f8c82'), { stoff: 'beton', oben: farbe('#aaa79b') }); K._ring(r, 11, y, 1.2); }); B.platte('beton', [[5.9, 1.7], [5.9, 2.7], [7.4, 2.7], [7.4, 1.7]].map(([s, o]) => von(W, s, o)), (x, z) => B.Hb(x, z) + 0.035, AUF, farbe('#a49d90')); B.platte('K', [[6.3, 1.95], [6.3, 2.4], [7.0, 2.4], [7.0, 1.95]].map(([s, o]) => von(W, s, o)), (x, z) => B.Hb(x, z) + 0.05, AUF, farbe('#4c3a2c'));
    for (const [a, e] of [[5.24, 5.78], [7.42, 7.96]]) for (const [o0, o1, y] of [[0.03, 0.72, 12.07], [0.72, 1.2, 11.87], [1.2, 1.75, 11.64]]) { quader(W, a, e, o0, o1, 10.9, y, 'bruchstein', MAUER); quader(W, a - 0.05, e + 0.05, Math.max(0.03, o0 - 0.03), o1 + 0.05, y, y + 0.09, 'beton', PLATTE, dunkler(PLATTE, 1.1)); }
    { const LK = farbe('#c39a8a'), a = 10.64, e = 12.5, y1 = Math.max(B.Hb(...von(W, 10.64, 1.0)), B.Hb(...von(W, 12.5, 1.0))) + 0.07, y0 = Math.max(11.8, y1 + 0.2), p = [W.E(a, y1, 1.0), W.E(e, y1, 1.0), W.E(e, y0, 0.04), W.E(a, y0, 0.04)]; K.quad(...p, [W.n[0] * 0.33, 0.94, W.n[2] * 0.33], LK); K.quad(W.E(a, 10.9, 1.0), W.E(e, 10.9, 1.0), W.E(e, y1, 1.0), W.E(a, y1, 1.0), W.n, dunkler(LK, 0.7)); for (const [s, n] of [[a, neg(W.t)], [e, W.t]]) K.quad(W.E(s, 10.9, 0.04), W.E(s, 10.9, 1.0), W.E(s, y1, 1.0), W.E(s, y0, 0.04), n, MAUER); K.stange(W.E((a + e) / 2, y0, 0.05), W.E((a + e) / 2, y1 + 0.01, 1.0), 0.012, dunkler(LK, 0.6), { n: 4 }); K._ring([[a, 0], [a, 1], [e, 1], [e, 0]].map(([s, o]) => von(W, s, o)), 10.9, 11.55, 0.8); }
    // Fallrohre, Zählerkasten
    for (const s of [0.07, 13.3]) { B.rohr([W.E(s, 18.02, 0.8), W.E(s, 17.86, 0.8), W.E(s, 17.45, 0.12), W.E(s, 17.25, 0.12), W.E(s, 12.0, 0.12)], 0.052, BRAUN, W.t); B.rohr([W.E(s, 12.02, 0.12), W.E(s, 11.0, 0.12)], 0.062, farbe('#b9bab6'), W.t); for (const y of [16.6, 14.6, 12.7]) B.kasten(W, s - 0.07, s + 0.07, y - 0.02, y + 0.02, 0, 0.18, BRAUN); } B.kasten(W, 0.16, 0.36, 12.05, 12.35, 0, 0.12, farbe('#b5b6b2'));

    // ======================= Ostgiebel =======================
    { const f = (a, e, y0, y1, bild) => ({ q: [a, e, y0, y1], bild, tief: 0.14, col: STEIN, fasche: { b: 0.1, v: 0.015, col: STEIN, ohne: [0] }, bank: { ...bank, dick: 0.1 } }), m = LG + FIRST[0]; B.mauer('putz', G, [[0, 11.6], [LG, 11.6], [LG, 18.5], [m, 24.55], [0, 18.42]], WEISS, [f(5.55, 5.85, 21.82, 22.5, 'h64_o5'), f(5.13, 6.12, 19.16, 20.0, 'h64_o4'), f(5.12, 6.12, 15.2, 17.55, 'h64_o1'), f(8.55, 9.56, 16.05, 17.47, 'h64_o2'), f(8.64, 9.64, 12.68, 14.33, 'h64_o3'), { q: [5.14, 6.1, PLATZ, 13.86], bild: 'h64_st', tief: 0.24, col: STEIN, fasche: { b: 0.14, v: 0.02, col: STEIN, ohne: [0] } }]);
      B.mauer('bruchstein', G, [0, LG, 7.8, 11.78], SOCKEL, [], { o: 0.03 }); B.kasten(G, -0.02, LG + 0.06, 15.03, 15.15, 0, 0.06, SIMS); B.kasten(G, 6.52, 6.88, 13.09, 13.36, 0, 0.12, farbe('#dfe0dc')); K.stange(G.E(4.62, 13.5, 0), G.E(4.62, 13.5, 0.16), 0.03, farbe('#c9b98a'), { n: 6 }); K.stange(G.E(4.62, 13.42, 0.16), G.E(4.62, 13.6, 0.16), 0.07, farbe('#efe9d6'), { n: 8 });
      // Welldach über der Seitentür
      const D = farbe('#cfc8b0'), p = [G.E(4.15, 13.97, 1.0), G.E(7.1, 13.97, 1.0), G.E(7.1, 14.33, 0.03), G.E(4.15, 14.33, 0.03)]; K.beidseitig(p, [G.n[0] * 0.35, 0.93, G.n[2] * 0.35], D, dunkler(D, 0.8)); for (let s = 4.2; s < 7.1; s += 0.17) K.stange(G.E(s, 13.99, 1.0), G.E(s, 14.35, 0.03), 0.014, dunkler(D, 0.88), { n: 4, enden: false }); for (const s of [4.3, 6.95]) K.zug([G.E(s, 14.28, 0.04), G.E(s, 13.95, 0.95), G.E(s, 13.75, 0.02)], 0.016, farbe('#a9aaa4'), { n: 4 });
      // Podest, Stufen, Bruchsteinwange
      const pod = [[3.2, 0], [3.2, 1.5], [6.5, 1.5], [6.5, 0]].map(([s, o]) => von(G, s, o)); B.stufe(pod, PLATZ, 10.0, farbe('#8f8b80'), { stoff: 'beton', oben: farbe('#b3aea2') }); K._ring(pod, 10, PLATZ, 1.2); for (const [y, u, v] of SEITE) { const r = [[u, 0], [u, 1.5], [v, 1.5], [v, 0]].map(([s, o]) => von(G, s, o)); B.stufe(r, y, 10.0, farbe('#8f8b80'), { stoff: 'beton', oben: farbe('#b3aea2') }); K._ring(r, 10, y, 1.2); }
      quader(G, 3.2, 6.5, 1.5, 1.85, 10.0, 12.2, 'bruchstein', MAUER); quader(G, 3.15, 6.55, 1.45, 1.9, 12.2, 12.3, 'beton', PLATTE); B.gelaender([G.E(3.23, PLATZ, 0.05), G.E(3.23, PLATZ, 1.5)], 0.95, GEL, { stab: 0.13 }); }
    // ======================= Westgiebel: oben Schiefer, unten weiß =======================
    { const m = -FIRST[0], f = (c, y, b, h) => ({ q: [c - b / 2, c + b / 2, y, y + h], bild: 'h64_w', tief: 0.12, col: STEIN, bank: { col: SIMS, vor: 0.05, dick: 0.06, ueber: 0.06 } }); B.mauer('putz', V, [0, V.l, 9.2, 15.05], WEISS); B.mauer('schiefer', V, [[0, 15.05], [V.l, 15.05], [V.l, 18.42], [m, 24.55], [0, 18.5]], SCHIEFER, [f(5.65, 15.12, 0.9, 1.35), f(5.65, 17.35, 0.9, 1.0), f(5.72, 21.75, 0.75, 0.75)], { o: 0.07 }); K.quad(V.E(0, 15.05, 0), V.E(V.l, 15.05, 0), V.E(V.l, 15.05, 0.07), V.E(0, 15.05, 0.07), RUNTER, DUNKEL); B.mauer('schiefer', B.wand(von(W, L, 0.0), von(V, 0, 0.07)), [0, 0.07, 15.05, 18.4], SCHIEFER, [], { fest: false }); }

    // ======================= Dach: dunkle Pfannen, unten flacher; die Traufe läuft ein Stück um die Ecken =======================
    const first = (s) => W.E(s, FIRST[1], FIRST[0]), d = (e, o = {}) => B.schraege('pfanne', e, ZIEGEL, { unten: DUNKEL, tief: 0.08, ...o }), U = 0.58, RU = -2.3, r0 = -0.14, r1 = L + 0.14, HH = HO, HT = HO - 0.68;
    d([W.E(r0, 18.5, 0), W.E(r1, 18.5, 0), first(r1), first(r0)]); d([W.E(r0, 18.4, HH), W.E(r1, 18.4, HH), first(r1), first(r0)]);
    d([W.E(-U, TRAUFE, 0.75), W.E(L + U, TRAUFE, 0.75), W.E(L, 18.52, -0.02), W.E(0, 18.52, -0.02)]); d([W.E(-U, TRAUFE, 0.75), W.E(-U, TRAUFE, RU), W.E(0.02, 18.52, RU), W.E(0.02, 18.52, 0)]); d([W.E(L + U, TRAUFE, 0.75), W.E(L + U, TRAUFE, RU), W.E(L - 0.02, 18.52, RU), W.E(L - 0.02, 18.52, 0)]);
    d([W.E(-U, 17.98, HT), W.E(L + 0.14, 17.98, HT), W.E(L + 0.14, 18.42, HH + 0.02), W.E(0, 18.42, HH + 0.02)]); d([W.E(-U, 17.98, HT), W.E(-U, 17.98, HH + 1.5), W.E(0.02, 18.42, HH + 1.5), W.E(0.02, 18.42, HH)]);
    K.stange(first(r0).map((v, i) => v + (i === 1 ? 0.02 : 0)), first(r1).map((v, i) => v + (i === 1 ? 0.02 : 0)), 0.095, dunkler(ZIEGEL, 0.9), { n: 7 });
    { const K0 = 17.8, K1 = 18.05, kante = (p, col = DUNKEL) => { for (let i = 0; i + 1 < p.length; i++) { const X = B.wand(von(W, ...p[i]), von(W, ...p[i + 1])); K.quad(X.E(0, K0), X.E(X.l, K0), X.E(X.l, K1), X.E(0, K1), X.n, col); } }, unter = (l) => B.platte('K', l.map(([s, o]) => von(W, s, o)), K0, RUNTER, SOFFIT); const f = U - 0.03;
      kante([[-f, RU], [-f, 0.7], [L + f, 0.7], [L + f, RU]]); unter([[-f, 0.7], [L + f, 0.7], [L + f, 0], [-f, 0]]); unter([[-f, 0], [0, 0], [0, RU], [-f, RU]]); unter([[L, 0], [L + f, 0], [L + f, RU], [L, RU]]); for (const [a, e, n] of [[-f, 0, -1], [L, L + f, 1]]) { K.quad(W.E(a, K0, RU), W.E(e, K0, RU), W.E(e, n < 0 ? 18.5 : K1, RU), W.E(a, n < 0 ? K1 : 18.5, RU), neg(W.n), DUNKEL); void n; }
      for (const [s, z] of [[-f, 17.72], [0, 17.72]]) void [s, z]; const hu = (l) => B.platte('K', l.map(([s, o]) => von(W, s, o)), 17.72, RUNTER, SOFFIT); hu([[-f, HH], [L + 0.1, HH], [L + 0.1, HT + 0.05], [-f, HT + 0.05]]); hu([[-f, HH + 1.5], [0, HH + 1.5], [0, HH], [-f, HH]]); for (const [a, e] of [[[L + 0.1, HT + 0.05], [-f, HT + 0.05]], [[-f, HT + 0.05], [-f, HH + 1.5]]]) { const X = B.wand(von(W, ...a), von(W, ...e)); K.quad(X.E(0, 17.72), X.E(X.l, 17.72), X.E(X.l, 17.97), X.E(0, 17.97), X.n, DUNKEL); } K.quad(W.E(-f, 17.72, HH + 1.5), W.E(0, 17.72, HH + 1.5), W.E(0, 18.42, HH + 1.5), W.E(-f, 17.97, HH + 1.5), W.n, DUNKEL);
      B.rinne(W.E(-U - 0.09, 18.08, 0.82), W.E(L + U + 0.09, 18.08, 0.82), 0.075, BRAUN); B.rinne(W.E(-U - 0.07, 18.08, RU), W.E(-U - 0.07, 18.08, 0.88), 0.075, BRAUN); B.rinne(W.E(L + U + 0.07, 18.08, 0.88), W.E(L + U + 0.07, 18.08, RU), 0.075, BRAUN); B.rinne(W.E(L + 0.16, 17.99, HT - 0.07), W.E(-U - 0.09, 17.99, HT - 0.07), 0.075, BRAUN); }
    // Ortgang: schmale dunkle Kante an beiden Giebeln
    for (const [s, n] of [[r0, neg(W.t)], [r1, W.t]]) for (const [o, y] of [[0, 18.5], [HH, 18.4]]) { const a = W.E(s, y, o), e = first(s); K.quad([a[0], a[1] - 0.2, a[2]], [e[0], e[1] - 0.2, e[2]], [e[0], e[1] + 0.05, e[2]], [a[0], a[1] + 0.05, a[2]], n, farbe('#5a5f66')); }

    // ======================= lange Schiefergaube vorn =======================
    { const a = 1.8, e = 11.22, o = -0.3, g = (q) => 19.98 - 0.35 * (q - 0.12), h = -2.3, f = (x0, x1, bild) => ({ q: [x0, x1, 18.86, 19.66], bild, tief: 0.09, col: farbe('#5d646b'), bank: { col: BLECH, vor: 0.03, dick: 0.03, ueber: 0.02 } }); B.mauer('schiefer', W, [a, e, 18.72, 19.95], farbe('#bcc5cc'), [f(1.99, 2.9, 'h64_g1'), f(6.0, 6.87, 'h64_g2'), f(10.17, 11.08, 'h64_g3')], { o });
      for (const [s, x] of [[a, B.wand(von(W, a, h), von(W, a, o))], [e, B.wand(von(W, e, o), von(W, e, h))]]) B.mauer('schiefer', x, s === a ? [[0, vorn(h) - 0.05], [x.l, 18.72], [x.l, 19.95], [0, g(h) - 0.05]] : [[0, 18.72], [x.l, vorn(h) - 0.05], [x.l, g(h) - 0.05], [0, 19.95]], SCHIEFER);
      B.schraege('K', [W.E(1.48, g(0.12), 0.12), W.E(11.55, g(0.12), 0.12), W.E(11.55, g(h), h), W.E(1.48, g(h), h)], BLECH, { unten: DUNKEL, tief: 0.12 }); for (let s = 1.6; s < 11.5; s += 0.42) K.balken(W.E(s, g(0.12) + 0.012, 0.12), W.E(s, g(h) + 0.012, h), 0.03, 0.03, dunkler(BLECH, 0.9), W.t); K.quad(W.E(1.48, 19.86, 0.1), W.E(11.55, 19.86, 0.1), W.E(11.55, 20.03, 0.12), W.E(1.48, 20.03, 0.12), W.n, DUNKEL); K.quad(W.E(1.48, 19.86, 0.1), W.E(11.55, 19.86, 0.1), W.E(11.55, 19.9, o), W.E(1.48, 19.9, o), RUNTER, DUNKEL);
      for (const [s, n] of [[1.48, neg(W.t)], [11.55, W.t]]) K.quad(W.E(s, 19.86, 0.1), W.E(s, g(0.12), 0.12), W.E(s, g(h), h), W.E(s, g(h) - 0.17, h), n, DUNKEL); B.rinne(W.E(1.44, 20.03, 0.18), W.E(11.59, 20.03, 0.18), 0.06, BRAUN); B.rohr([W.E(11.42, 19.99, 0.18), W.E(11.42, 19.8, 0.18), W.E(11.36, 19.5, -0.22), W.E(11.36, 18.8, -0.22)], 0.035, BRAUN, W.t); }
    { const p = W.E(8.81, 0, -4.04); B.kamin(p[0], p[2], [W.t[0], W.t[2]], 0.78, 0.7, 22.2, 24.94, { stoff: 'schiefer', col: SCHIEFER, kappe: farbe('#7d8489') }); }
    for (const [a, e] of [[0.2, 1.4], [11.7, 13.3]]) for (const y of [0.06, 0.24]) K.stange(W.E(a, vorn(-0.25) + y, -0.25), W.E(e, vorn(-0.25) + y, -0.25), 0.011, BRAUN, { n: 4 });

    // ======================= Stützmauer an der Rampe mit Geländer, Hofstreifen dahinter, Treppe nach unten =======================
    { const BET = farbe('#a29c90'), a = [mx(M0), M0], e = [mx(M1), M1], X = B.wand(e, a), Y = B.wand([a[0] - 0.25, a[1]], [e[0] - 0.25, e[1]]), Z = B.wand([a[0], a[1]], [a[0] - 0.25, a[1]]), top = HOF + 0.07; B.mauer('beton', X, [0, X.l, 7.4, top], BET); B.mauer('beton', Y, [0, Y.l, 10.2, top], BET, [], { fest: false }); B.mauer('beton', Z, [0, Z.l, 10, top], BET, [], { fest: false }); const r = [a, e, [e[0] - 0.25, e[1]], [a[0] - 0.25, a[1]]]; B.platte('beton', r, top, AUF, dunkler(BET, 1.08), true); K._ring(r, 7.4, top, 1.2);
      for (let z = M0 + 0.3; z < M1 - 0.01; z += 0.7) { const z1 = Math.min(M1, z + 0.7), x0 = z > -45 ? -69.4 : -68.25; B.platte('asphalt', [[x0, z], [mx(z) - 0.24, z], [mx(z1) - 0.24, z1], [x0, z1]], (x, w) => (x < -68 ? Math.max(HOF - 0.05, B.Hb(x, w) + 0.015) : HOF + 0.01), AUF, farbe('#8f8f90'), true); }
      B.gelaender([[a[0] - 0.12, top, a[1] + 0.1], [e[0] - 0.12, top, e[1]]], 0.95, GEL, { rad: 0.022, stab: 0.125, fuss: 0.06, riegel: [0.84], pfosten: 2.4 });
      for (let i = 0; i < ST.n; i++) { const z0 = ST.z0 + i * ST.t, y = HOF - ST.h * (i + 1); const p = [[ST.x0, z0], [ST.x1, z0], [ST.x1, z0 + ST.t], [ST.x0, z0 + ST.t]]; B.stufe(p, y, 7.7, farbe('#a8a49a'), { stoff: 'beton', oben: farbe('#c2beb3') }); K._ring(p, 7.7, y, 1.2); }
      const u = HOF - ST.h * ST.n, zu = ST.z0 + ST.n * ST.t; B.gelaender([[ST.x1 - 0.04, HOF - 0.1, ST.z0 + 0.1], [ST.x1 - 0.04, u, zu]], 0.95, GEL, { stab: 0.14, fuss: 0.1 }); B.gelaender([[e[0] - 0.3, HOF, M1 - 0.05], [ST.x1, HOF, M1 - 0.05]], 0.95, GEL, { stab: 0.13, fuss: 0.08 }); B.gelaender([[ST.x0, HOF - 0.2, M1 - 0.05], [-70.9, HOF - 0.2, M1 - 0.05]], 1.1, GEL, { stab: 0.13, fuss: 0.1 }); }
    void S;
  },
};
