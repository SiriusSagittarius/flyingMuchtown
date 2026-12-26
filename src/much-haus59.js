/**
 * Hauptstraße 59, das rotbraune Fachwerkhaus neben dem Rathaus, nach Svens Street-View-Bild vom 24.12.2026. Maße aus dem Foto gerechnet.
 * Neu: Straßenseite, Westgiebel (Schiefer), Dach, Treppe, Sträucher. Rückseite und Ostgiebel bleiben, wie sie waren. Die Straße liegt im Süden,
 * links = Westen. Der Vorbau aus dem amtlichen Modell ist in Wirklichkeit die Treppe.
 */
import { farbe, dunkler, wandWeg, wand, prismen } from './much-hausbau.js?v=5';

const ID = 'DENW46AL1000UqUr', A = [-42.41, -64.5], E = [-30.32, -63.81], W0 = wand(A, E), L = W0.l;
const VORN = [0.52, 14.74], FIRST = [-4.47, 19.09], HINTEN = [-9.42, 14.77];
const STUFEN = [[9.45, 5.12, 7.18, 0.32], [9.33, 5.05, 7.2, 0.68], [9.21, 4.96, 7.2, 1.04], [9.09, 4.88, 7.2, 1.4]];      // Höhe, von, bis, Tiefe vor der Wand
let bereit = false;

const felder = { h59_a: [0.85, 1.33, 110], h59_b: [0.85, 1.33, 110], h59_c: [0.85, 1.33, 110], h59_d: [0.85, 1.33, 110], h59_e: [0.85, 1.4, 110], h59_f: [0.85, 1.4, 110], h59_t: [1.335, 2.32, 130], h59_p: [0.3, 0.3, 150], h59_n: [0.26, 0.13, 150], h59_s: [1.05, 1.3, 90] };
const malen = (feld) => {
  const W = '#e6e4de', kasten = (p, b, h) => { p.R(0, 0, b, 0.17, '#dcdad3'); p.R(0, 0.165, b, 0.008, 'rgba(60,56,50,0.5)'); p.R(0, 0.05, b, 0.005, 'rgba(60,56,50,0.25)'); }, lamellen = (p, b, y, h) => { for (let k = y; k < y + h; k += 0.045) { p.R(0, k, b, 0.045, '#e2e0da'); p.R(0, k + 0.037, b, 0.008, 'rgba(90,86,78,0.55)'); } };
  const scheibe = (p, b, h, y, oben, unten, f) => { p.R(0, y, b, h - y, 'rgba(70,68,64,1)'); p.R(0.035, y + 0.02, b - 0.07, h - y - 0.02, W); p.glas(0.095, y + 0.085, b - 0.19, h - y - 0.165, oben, unten); f?.(0.095, y + 0.085, b - 0.19, h - y - 0.165); };
  feld('h59_a', (p, b, h) => { scheibe(p, b, h, 0.17, '#aebabd', '#8f9c9c', (x, y, w, t) => { for (let k = 0; k < w; k += 0.05) p.R(x + k, y, 0.035, t, 'rgba(224,230,228,0.55)'); }); kasten(p, b, h); });
  feld('h59_b', (p, b, h) => { p.R(0, 0, b, h, '#3a3a38'); lamellen(p, b, 0.17, h - 0.26); kasten(p, b, h); p.R(0.05, h - 0.13, 0.03, 0.02, '#4a4844'); p.R(b - 0.09, h - 0.13, 0.03, 0.02, '#4a4844'); });
  feld('h59_c', (p, b, h) => { scheibe(p, b, h, 0.17, '#4c565c', '#20262a', (x, y, w, t) => { for (let k = 0; k < 40; k++) p.O(x + p.r() * w * 0.7, y + t * (0.35 + p.r() * 0.6), 0.03 + p.r() * 0.05, 0.02, 'rgba(40,58,38,0.7)'); }); kasten(p, b, h); });
  feld('h59_d', (p, b, h) => { scheibe(p, b, h, 0.3, '#4e4a46', '#6d645b', (x, y, w, t) => { for (let k = 0; k < w; k += 0.06) p.R(x + k, y + 0.05, 0.04, t, 'rgba(150,138,124,0.45)'); }); lamellen(p, b, 0.17, 0.13); kasten(p, b, h); });
  feld('h59_e', (p, b, h) => { scheibe(p, b, h, 0.3, '#3d3f3a', '#1f2321', (x, y, w, t) => { for (let k = 0; k < 14; k++) p.O(x + p.r() * w, y + t - 0.05 - p.r() * 0.1, 0.04, 0.025, 'rgba(52,72,40,0.8)'); }); lamellen(p, b, 0.17, 0.8); kasten(p, b, h); });
  feld('h59_f', (p, b, h) => { scheibe(p, b, h, 0.24, '#33383b', '#23282a', (x, y, w, t) => { const v = y + t * 0.3, u = y + t * 0.86; p.R(x, v, w, u - v, 'rgba(214,220,220,0.72)'); for (let k = 0; k < 6; k++) p.V([[x + k * w / 6, u], [x + (k + 1) * w / 6, u], [x + (k + 0.5) * w / 6, u + 0.09]], 'rgba(214,220,220,0.72)'); for (let k = 0; k < 60; k++) p.O(x + p.r() * w, v + p.r() * (u - v), 0.012, 0.012, 'rgba(120,130,132,0.6)'); }); lamellen(p, b, 0.17, 0.07); kasten(p, b, h); });
  feld('h59_t', (p, b, h) => {                                             // Oberlicht mit Gitter, zweiflügelige braune Tür mit Füllungen
    p.R(0, 0, b, h, '#4a2a1d'); p.G(0.0, 0, b, 0.35, '#3a4146', '#262b2f'); for (let k = 0; k < 60; k++) p.R(p.r() * b, p.r() * 0.34, 0.02, 0.012, 'rgba(150,160,164,0.25)');
    const F = '#4a2622', M = b / 2; for (let k = 0; k <= 8; k++) { const w = Math.PI * k / 8; p.L([[M + Math.cos(w) * 0.12, 0.35 - Math.sin(w) * 0.05], [M + Math.cos(w) * 0.8, 0.36 - Math.sin(w) * 0.42]], 0.016, F); } for (const [rx, ry] of [[0.3, 0.15], [0.52, 0.25]]) p.K(M, 0.36, rx, ry, 0.016, F);
    p.R(0, 0.34, b, 0.07, '#6b4030'); p.R(0, 0.345, b, 0.012, '#8a5a44'); p.G(0, 0.41, b, h - 0.41, '#5d3521', '#553020', '#4a2a1d'); p.R(M - 0.02, 0.41, 0.035, h, '#3a2016');
    for (const x of [0.08, M + 0.07]) { const w = M - 0.17; for (const [y, t] of [[0.55, 0.88], [1.6, 0.52]]) { p.R(x, y, w, t, '#3f2317'); p.V([[x + 0.03, y + 0.06], [x + w / 2, y + 0.02], [x + w - 0.03, y + 0.06], [x + w - 0.03, y + t - 0.03], [x + 0.03, y + t - 0.03]], '#643a26'); p.L([[x + 0.03, y + t - 0.03], [x + w / 2, y + t - 0.055], [x + w - 0.03, y + t - 0.03]], 0.012, '#80563f'); } }
    for (let k = 0; k < 160; k++) p.R(p.r() * b, 0.42 + p.r() * 1.7, 0.008, 0.1 + p.r() * 0.2, 'rgba(30,14,8,0.14)'); p.R(M + 0.03, 1.2, 0.05, 0.26, '#25211f'); p.O(M + 0.055, 1.27, 0.03, 0.03, '#8d8a84'); p.R(0, h - 0.17, b, 0.17, '#232529'); p.R(0.18, 0.47, 0.2, 0.025, '#b9b4a8');
  });
  feld('h59_p', (p, b) => { p.leer(0, 0, b, b); p.O(b / 2, b / 2, 0.145, 0.145, '#8d9493'); p.O(b / 2, b / 2, 0.12, 0.12, '#b9bfbc'); p.R(0.07, 0.16, 0.16, 0.06, '#5f6a66'); p.V([[0.09, 0.16], [0.12, 0.11], [0.15, 0.16]], '#5f6a66'); p.R(0.17, 0.09, 0.03, 0.08, '#5f6a66'); for (const [x, y] of [[0.08, 0.22], [0.15, 0.23], [0.21, 0.21]]) p.O(x, y, 0.025, 0.012, '#7c8783'); });
  feld('h59_n', (p, b, h) => { p.leer(0, 0, b, h); p.T('59', b / 2, h / 2, 0.095, 0.2, '#2b2422'); });
  feld('h59_s', (p, b, h) => p.fenster(0, 0, b, h, { f: '#e9e8e3', d: 0.075, fl: 2, stoff: 'halb' }));
};

export default {
  name: 'Hauptstraße 59', felder, malen,
  umbauen(haeuser) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false;
    for (const [p, q] of [[[-35.26, -62.69], [-37.52, -62.84]], [[-37.52, -62.84], [-37.44, -64.22]], [[-37.44, -64.22], A], [E, [-35.18, -64.09]], [[-35.18, -64.09], [-35.26, -62.69]], [A, [-42.2, -68.96]], [[-42.2, -68.96], [-41.99, -73.42]]]) wandWeg(b, p, q, 4.6);
    b.r = []; b.k = [[15.1, ...A, ...E, -29.86, -72.76, -41.99, -73.42], ...prismen(W0, -0.1, L + 0.1, [0.45, 14.8], FIRST, [-9.38, 14.8])];
    bereit = true; return b;
  },
  gelaende(D) {                                                            // Vorgarten auf Höhe des Gehwegs, das Geländemodell liegt dort 20 cm zu hoch
    const { x0, z0, nx, scale } = D.meta.terrain, q = D.q, i = (x, z) => (z - z0) * nx + x - x0;
    for (let x = -44; x <= -29; x++) for (let z = -64; z <= -60; z++) { const soll = q[i(x, -59)] - Math.round(0.02 / scale); if (q[i(x, z)] > soll) q[i(x, z)] = soll; }
  },
  hoehe(x, z) {
    if (!bereit || x < -38 || x > -34.8 || z < -64.4 || z > -62.4) return null;
    const [s, o] = W0.lage(x, z); for (const [y, a, e, t] of STUFEN) if (s > a && s < e && o < t && o > -0.3) return y;
    return null;
  },
  bauen(B) {
    const { K, S, AUF } = B, WEISS = farbe('#f1efea'), BALKEN = farbe('#7f544c'), RAHMEN = farbe('#e8e6e0'), GRAU = farbe('#b4b0a6'), ZIEGEL = farbe('#8f9291'), SCHIEFER = farbe('#7f868d'), GRANIT = farbe('#b4b6b7'), DUNKELROT = farbe('#74383c'), STEIN = farbe('#a08c6c'), ZINK = farbe('#6f7679');
    const W = B.wand(A, E), OG = [1.865, 3.525, 6.135, 8.685, 10.335], EG = [1.875, 3.565, 8.725, 10.39];
    // ======================= Straßenseite: weiße Gefache, Fenster mit Rollladenkasten =======================
    const fenster = (c, y0, y1, bild) => ({ q: [c - 0.425, c + 0.425, y0 + 0.07, y1 - 0.06], bild, tief: 0.07, col: RAHMEN, fasche: { b: 0.09, v: 0.04, col: RAHMEN, ohne: [0] }, bank: { col: RAHMEN, vor: 0.085, dick: 0.05, ueber: 0.06 } });
    const TUER = [5.49, 6.825, 9.52, 11.84];
    B.mauer('putz', W, [0, L, 9.4, 14.75], WEISS, [...OG.map((c, i) => fenster(c, 12.95, 14.41, ['h59_a', 'h59_b', 'h59_c', 'h59_d', 'h59_d'][i])), ...EG.map((c, i) => fenster(c, 10.24, 11.77, i < 2 ? 'h59_e' : 'h59_f')), { q: TUER, bild: 'h59_t', tief: 0.17, col: DUNKELROT }]);
    for (const [l, y1] of [[OG, 14.41], [EG, 11.77]]) for (const c of l) B.kasten(W, c - 0.535, c + 0.535, y1 - 0.02, y1 + 0.02, 0, 0.065, RAHMEN);
    // Balken
    const steher = (l, y0, y1) => l.map(([a, e]) => [a, e, y0, y1]), liegend = (l, y0, y1) => l.map(([a, e]) => [a, e, y0, y1]);
    B.fachwerk(W, [
      ...liegend([[0, L]], 14.47, 14.62), ...liegend([[0, L]], 12.205, 12.35), ...liegend([[0, 5.24], [7.11, L]], 11.895, 12.035), ...liegend([[0, 5.28], [7.055, L]], 9.47, 9.65),
      ...liegend([[0.3, 1.3], [2.45, 2.99], [4.1, 5.57], [6.71, 8.12], [9.24, 9.76], [10.9, 11.87]], 13.37, 13.5), ...liegend([[0.34, 1.32], [2.47, 3.0], [4.11, 5.28], [7.055, 8.13], [9.3, 9.77], [10.99, 11.87]], 10.725, 10.855),
      ...steher([[0, 0.31], [1.29, 1.425], [2.325, 2.465], [2.975, 3.11], [3.965, 4.105], [4.96, 5.095], [5.56, 5.69], [6.59, 6.72], [7.14, 7.275], [8.11, 8.235], [9.11, 9.25], [9.75, 9.895], [10.76, 10.91], [11.86, L]], 12.35, 14.47),
      ...steher([[0, 0.35], [1.31, 1.44], [2.35, 2.48], [2.99, 3.125], [3.985, 4.12], [4.71, 4.83], [7.48, 7.59], [8.12, 8.25], [9.17, 9.31], [9.76, 9.9], [10.86, 11.0], [11.86, L]], 9.65, 11.895),
      ...steher([[1.82, 1.94], [3.47, 3.6], [6.09, 6.2], [8.61, 8.73], [10.25, 10.37]], 12.35, 12.95), ...steher([[1.84, 1.97], [3.53, 3.65], [8.64, 8.77], [10.3, 10.42]], 9.65, 10.24),
      ...steher([[0, 0.33], [0.88, 1.0], [1.61, 1.73], [2.33, 2.47], [3.05, 3.19], [3.7, 3.82], [5.0, 5.13], [8.34, 8.45], [8.91, 9.02], [9.63, 9.76], [10.38, 10.51], [11.13, 11.23], [11.86, L]], 12.035, 12.205),
      { von: [0.565, 14.47], bis: [1.02, 12.35], b: 0.13 }, { von: [11.585, 14.47], bis: [11.135, 12.35], b: 0.14 }, { von: [0.56, 11.895], bis: [1.055, 9.65], b: 0.13 }, { von: [11.62, 11.895], bis: [11.18, 9.65], b: 0.13 }], BALKEN);
    B.fachwerk(W, steher([[4.31, 4.51], [7.715, 7.9]], 9.65, 14.47), BALKEN, 0.03);
    // Sockel und Ecke
    B.mauer('bruchstein', W, [0, L, 7.9, 9.47], STEIN, [], { o: -0.02 }); { const O = B.wand(E, [-29.86, -72.76]); B.mauer('bruchstein', O, [0, 3.2, 7.9, 9.2], STEIN, [], { o: 0.015 }); }
    // ======================= Haustür mit rotem Rahmen und Verdachung =======================
    for (const [a, e] of [[5.28, 5.49], [6.825, 7.055]]) { B.kasten(W, a, e, 9.45, 11.98, -0.02, 0.07, DUNKELROT); B.kasten(W, a + 0.05, e - 0.05, 9.7, 11.9, 0.07, 0.085, farbe('#6d3034')); } B.kasten(W, 5.28, 7.055, 11.84, 11.98, -0.02, 0.07, DUNKELROT);
    B.profil(W, 5.22, 7.12, [[0, 11.95], [0.07, 11.95], [0.09, 12.0], [0.15, 12.04], [0.15, 12.09], [0.2, 12.11], [0.2, 12.15], [0, 12.18]], farbe('#8a4a45')); B.kasten(W, 6.1, 6.22, 11.84, 11.97, 0.07, 0.11, farbe('#4a2622')); B.kasten(W, 5.3, 7.03, 9.42, 9.52, -0.17, 0.1, farbe('#5b6470'));
    B.tafel(W, 'h59_p', 7.12, 7.42, 11.0, 11.3, 0.03); B.tafel(W, 'h59_n', 7.18, 7.42, 10.735, 10.85, 0.028); B.kasten(W, 7.08, 7.14, 10.63, 10.72, 0, 0.03, RAHMEN);
    // Stufen aus Granit
    { let v = null; for (const [y, a, e, t] of STUFEN) { const p = [[a, v ?? -0.1], [e, v ?? -0.1], [e, t], [a, t]].map(([s, o]) => { const q = W.E(s, 0, v === null ? o : o === v ? -0.05 : o); return [q[0], q[2]]; }); B.stufe(p, y, 8.0, GRANIT, { stoff: 'beton', oben: farbe('#c3c5c6') }); v = t; } }
    { const p = W.E(5.42, 0, 0.5); K.stange([p[0], 9.33, p[2]], [p[0], 9.58, p[2]], 0.13, farbe('#33373a'), { n: 12, r1: 0.17 }); K.stange([p[0], 9.33, p[2]], [p[0], 9.36, p[2]], 0.2, farbe('#33373a'), { n: 12 }); for (const [h, w] of [[0.16, 0.2], [0.36, 0.16], [0.56, 0.11], [0.74, 0.06]]) B.strauch(p[0], 9.55 + h, p[2], w, 0.17, w, '#7fa552', { g: 0.11, dichte: 90, unten: -1.1, ballen: 3 }); K.hindKreis(p[0], p[2], 0.2, 9.2, 10.4, 0.8); }

    // ======================= Westgiebel: Schiefer, die Kante steht neben dem Eckpfosten vor =======================
    const G = B.wand([-41.99, -73.42], A), M = G.l / 2, bank = { col: farbe('#5d646b'), vor: 0.07, dick: 0.04, ueber: 0.06 }; const gf = (c, y) => ({ q: [c - 0.525, c + 0.525, y, y + 1.3], bild: 'h59_s', tief: 0.12, col: farbe('#8d9296'), fasche: { b: 0.09, v: 0.02, col: farbe('#e4e2dc') }, bank });
    B.mauer('schiefer', G, [[0, 7.9], [G.l, 7.9], [G.l, 15.1], [M, 19.0], [0, 15.1]], SCHIEFER, [gf(2.33, 10.56), gf(6.58, 10.56), gf(2.3, 13.31), gf(4.4, 13.31), gf(6.6, 13.31), gf(4.4, 16.06)], { o: 0.08 });
    K.quad(W.E(-0.08, 7.9, 0.01), W.E(0.0, 7.9, 0.01), W.E(0.0, 14.9, 0.01), W.E(-0.08, 14.9, 0.01), W.n, farbe('#646b71'));

    // ======================= Dach, Traufgesims, Rinnen =======================
    B.satteldach(W, { s0: -0.17, s1: L + 0.16, vorn: VORN, first: FIRST, hinten: HINTEN, col: ZIEGEL, unten: GRAU, ort: [farbe('#5a6066'), farbe('#cfccc4')], rinnen: ZINK });
    B.profil(W, -0.1, L + 0.1, [[0, 14.45], [0.09, 14.45], [0.12, 14.5], [0.2, 14.56], [0.24, 14.6], [0.24, 14.63], [0.38, 14.67], [0.43, 14.72], [0.43, 14.78], [0, 15.1]], GRAU);
    { const H = B.wand([-29.86, -72.76], [-41.99, -73.42]); B.profil(H, -0.1, H.l + 0.1, [[0, 14.6], [0.3, 14.66], [0.36, 14.78], [0, 15.1]], GRAU); B.mauer('putz', H, [0, H.l, 14.9, 15.2], WEISS, [], { o: 0.01, fest: false }); }
    B.fallrohr(W, L - 0.02, 14.74, 0.56, 7.9, { col: farbe('#7d888f'), rad: 0.055, hals: 0.42, ab: 0.09 });
    const dach = (s, o, h = 0) => W.E(s, VORN[1] + (VORN[0] - o) * (FIRST[1] - VORN[1]) / (VORN[0] - FIRST[0]) + h, o); B.dachfenster([dach(5.6, -1.0), dach(6.16, -1.0), dach(6.16, -2.1), dach(5.6, -2.1)]);
    for (const [s, b] of [[3.86, 0.46], [7.95, 0.62]]) { const p = W.E(s, 0, FIRST[0]); B.kamin(p[0], p[2], [W.t[0], W.t[2]], b, 0.5, 18.3, 19.62, { col: farbe('#ad7060') }); }
    { const p = dach(10.65, -3.9); B.antenne(p[0], p[1] - 0.1, p[2], 20.75, [{ y: 20.6, l: 1.6, n: 9, b: 0.5, dx: W.t[0], dz: W.t[2] }, { y: 20.0, l: 1.3, n: 11, b: 0.28, dx: W.t[0], dz: W.t[2], v: 0.62 }]); B.schuessel(p[0] + 0.15, p[1] + 0.68, p[2] + 0.12, 0.38, 0.5, 1); }

    // ======================= Sträucher vor dem Haus =======================
    const busch = (x, z, rx, rz, oben, f, o) => { const y = B.Hb(x, z), h = (oben - y) / 1.75; B.strauch(x, y + h * 0.75, z, rx, h, rz, f, { g: 0.24, dichte: 24, unten: -0.8, ballen: 6, ...o }); K.hindKreis(x, z, Math.min(rx, rz) * 0.8, y - 0.3, oben - 0.15, 0.6); };
    busch(-42.9, -63.95, 0.62, 0.6, 10.2, '#c3d0ac', { g: 0.18, dichte: 30 }); busch(-41.3, -63.3, 0.95, 0.75, 10.42, '#6d944e'); busch(-39.85, -63.15, 0.85, 0.6, 9.68, '#c3d0ac', { g: 0.18, dichte: 30 }); busch(-38.3, -62.95, 0.74, 0.7, 10.36, '#76a052');
    busch(-34.45, -62.75, 0.72, 0.65, 10.1, '#6d964e'); busch(-33.1, -62.7, 0.92, 0.7, 10.24, '#98bd62', { g: 0.27, dichte: 20 }); busch(-31.75, -62.45, 0.8, 0.7, 10.1, '#6d944e'); busch(-30.4, -62.3, 0.7, 0.62, 9.75, '#76a052');
  },
};
