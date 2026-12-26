/**
 * Häuser rund um den Kirchplatz: Musikschule (Nr. 3), Schieferhaus Nr. 2, weißes Haus (Hauptstraße 12, Platzseite), Nr. 4, Eiscafé Il Paradiso (Nr. 5), Nr. 6 und creatives Wohnen (Nr. 7).
 * Nach Svens acht Fotos vom 26.12.2026, Maße aus den Fotos geschätzt. Dächer wie im amtlichen Modell; Rückseite von Nr. 4 und Nr. 8/9: much-linden-b.js und much-linden-a.js.
 */
import { ohneGaube, farbe, wand, finde, xz, begraben, seite, bisDach, kante, geschoss, fen, loch, sprossen, stufen, griff, kuebel, schrift, traufe, glasdach, teile, WS, RA, ZI, DS, DA } from './much-platzteile.js?v=3';

const BR = farbe('#4a3029'), BL = farbe('#5a3a33'), SW = farbe('#26262a'), RO = farbe('#7c332d'), KA = farbe('#474c52'), STEIN = farbe('#8f8271'), EI = farbe('#33373b'), TER = farbe('#a8492f'), HO = farbe('#8a5133');
const G = (B, W, s, o = 0.5) => B.Hb(...xz(W, s, o)), tief = (B, W) => Math.min(G(B, W, 0.3), G(B, W, W.l / 2), G(B, W, W.l - 0.3)) - 0.6;
const glasS = (p, b, h, oben = '#5b666c', unten = '#2f3539') => { p.G(0, 0, b, h, oben, unten); p.V([[b * 0.3, 0], [b * 0.5, 0], [b * 0.2, h], [0, h]], 'rgba(214,226,234,0.1)'); };
const stern = (p, x, y, r, f) => p.V(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; return [x + q * Math.cos(a), y + q * Math.sin(a)]; }), f);
const kette = (p, b, y, n) => { for (let i = 0; i < n; i++) p.O(b * (i + 0.5) / n, y + 0.07 * Math.sin(i * 1.1), 0.018, 0.018, '#ffcf7a'); };
/** Holzgaube mit Satteldach quer zum Dach: Front o hinter der Wand */
const giebelgaube = (B, W, s0, s1, o, y0, y1, yf, dt, df, bild) => { const { K } = B, m = (s0 + s1) / 2, H = farbe('#4b382f'); B.flaeche('bretter', W, [[s0, y0], [s1, y0], [s1, y1], [m, yf], [s0, y1]], { o, col: H }); B.tafel(W, bild, s0 + 0.35, s1 - 0.35, y0 + 0.25, y1 + 0.1, o + 0.02);
  for (const [s, k] of [[s0, -1], [s1, 1]]) { const X = k < 0 ? wand(xz(W, s, -dt), xz(W, s, o)) : wand(xz(W, s, o), xz(W, s, -dt)); B.flaeche('bretter', X, k < 0 ? [[X.l, y0], [X.l, y1], [0, y1]] : [[0, y0], [X.l, y1], [0, y1]], { col: H }); B.schraege('pfanne', [W.E(s + k * 0.35, y1 - 0.2, o + 0.55), W.E(m, yf + 0.06, o + 0.55), W.E(m, yf + 0.06, -df), W.E(s + k * 0.35, y1 - 0.2, -dt + 0.15)], DA, { unten: H, tief: 0.08 }); B.fachwerk(W, [{ von: [s + k * 0.35, y1 - 0.28], bis: [m, yf - 0.04], b: 0.2 }], H, o + 0.57, o + 0.52); }
  B.kasten(W, s0 - 0.05, s1 + 0.05, y0 + 0.02, y0 + 0.12, o, o + 0.4, H); B.gelaender([W.E(s0, y0 + 0.1, o + 0.38), W.E(s1, y0 + 0.1, o + 0.38)], 0.7, H, { stab: 0.14, hart: false }); };

// ---------- Kirchplatz 3: Musikschule Much ----------
let M;
export const kp3 = {
  name: 'Kirchplatz 3', platz: true,
  felder: { k3_a: [1.1, 2.0, 90], k3_b: [1.1, 2.0, 90], k3_c: [1.1, 2.0, 90], k3_d: [1.8, 2.5, 60], k3_g: [1.25, 2.2, 90], k3_h: [1.25, 2.2, 90], k3_s: [1.3, 0.34, 150], k3_v: [0.14, 1.3, 130], k3_z: [2.3, 1.2, 60] },
  malen(feld) {
    const V = (n, mehr) => feld(n, (p, b, h) => { p.G(0, 0, b, h, '#3a2f2c', '#1f1c1c'); kette(p, b, 0.15, 9); kette(p, b, 0.5, 7); for (let i = 1; i < 3; i++) p.R(b * i / 3 - 0.012, 0, 0.024, 0.42, '#5a3a33'); p.R(0, 0.4, b, 0.04, '#5a3a33'); p.R(0, h - 0.12, b, 0.12, '#6b4327'); mehr(p, b, h); p.V([[0.3, 0], [0.5, 0], [0.2, h], [0, h]], 'rgba(214,226,234,0.1)'); });
    V('k3_a', (p, b, h) => { p.R(0.35, h - 0.28, 0.65, 0.17, '#c0532a'); for (let i = 0; i < 6; i++) p.O(0.3 + i * 0.12, h - 0.35, 0.06, 0.09, i % 2 ? '#8a2b2e' : '#d8c9a4'); p.R(0.7, h - 0.62, 0.3, 0.2, '#e8e4da'); p.O(0.25, h - 0.5, 0.12, 0.14, '#6d4a3a'); });
    V('k3_b', (p, b, h) => { stern(p, 0.45, 0.85, 0.26, '#d9b65a'); p.R(0.5, h - 0.5, 0.5, 0.36, '#6b5a4a'); p.O(0.75, h - 0.52, 0.28, 0.08, '#b49a6c'); p.V([[0.98, h - 0.12], [0.92, h - 0.65], [1.05, h - 0.6]], '#e0b75a'); });
    V('k3_c', (p, b, h) => { p.O(0.52, h - 0.45, 0.26, 0.36, '#e9e8e4'); p.O(0.55, h - 0.95, 0.17, 0.26, '#e9e8e4'); p.O(0.52, h - 1.25, 0.12, 0.13, '#efeeea'); p.V([[0.4, h - 1.32], [0.62, h - 1.36], [0.5, h - 1.5]], '#c5302c'); p.L([[0.65, h - 1.05], [0.82, h - 1.3], [0.86, h - 1.62]], 0.09, '#e9e8e4'); p.O(0.86, h - 1.62, 0.08, 0.07, '#e9e8e4'); p.O(0.92, h - 1.0, 0.07, 0.1, '#c77a2a'); p.O(0.92, h - 0.88, 0.09, 0.09, '#c77a2a'); p.R(0.2, h - 0.28, 0.7, 0.16, '#c0632a'); });
    feld('k3_d', (p, b, h) => { p.G(0, 0, b, h, '#171517', '#0e0d0f'); for (let i = 0; i < 6; i++) p.R(0.06 + i * 0.1, 0.1, 0.045, h - 0.2, i % 2 ? '#a7a39c' : '#3b2a26'); p.R(1.1, 0.75, 0.2, 0.14, '#cfcac0'); p.R(1.1, 1.3, 0.18, 0.12, '#cfcac0'); });
    const R = (n, mehr) => feld(n, (p, b, h) => { p.G(0, 0, b, h, '#4a3a38', '#2a2424'); mehr(p, b, h); for (let i = 1; i < 3; i++) p.R(b * i / 3 - 0.022, 0, 0.044, h, '#5a3a33'); for (let i = 1; i < 4; i++) p.R(0, h * i / 4 - 0.022, b, 0.044, '#5a3a33'); });
    R('k3_g', (p, b, h) => { stern(p, 0.85, 0.3, 0.2, '#efece2'); p.O(0.5, 0.3, 0.12, 0.18, '#d8c3a4'); p.R(0.05, 0.95, 0.3, 0.2, '#e8e4da'); p.R(0.3, 1.75, 0.8, 0.25, '#7d6a55'); }); R('k3_h', (p, b, h) => { stern(p, 0.75, 0.75, 0.15, '#efece2'); p.O(0.4, 0.3, 0.12, 0.12, '#cdbfae'); p.R(0.1, 0.8, 0.22, 0.32, '#4aa3b5'); p.R(0.65, 1.5, 0.35, 0.4, '#d9d4c8'); });
    feld('k3_s', (p, b, h) => { p.R(0, 0, b, h, '#e6ebe4'); schrift(p, 'MUSIK', 0.27, 0.19, 0.17, 0.42, '#26282a'); schrift(p, 'SCHULE', 0.65, 0.19, 0.17, 0.4, '#6fbf3a'); schrift(p, 'MUCH', 1.05, 0.19, 0.17, 0.4, '#26282a'); p.R(0.6, 0.24, 0.6, 0.02, '#8a908a'); });
    feld('k3_v', (p, b, h) => { p.R(0, 0, b, h, '#23201f'); p.R(0, 0.43, b, 0.45, '#7cc644'); for (const [t, y] of [['MUCH', 0.05], ['SCHULE', 0.46], ['MUSIK', 0.9]]) [...t].forEach((c, i) => schrift(p, c, b / 2, y + 0.075 + i * 0.066, 0.085, 0.1, y === 0.46 ? '#1f3a10' : '#f4f4f0')); });
    feld('k3_z', (p, b, h) => { p.R(0, 0, b, h, '#33271f'); for (let i = 0; i < 4; i++) p.G(0.06 + i * 0.56, 0.08, 0.48, h - 0.16, '#59646a', '#2b3135'); });
  },
  umbauen(h, g) { const b = finde(h, 'Uq2c'); if (!b) return false; ohneGaube(g && { haus: g.haus }, b); for (const [a, e] of [[[354.91, -1.75], [352.26, -9.93]], [[352.25, -9.95], [351.51, -12.22]], [[352.26, -9.93], [352.25, -9.95]]]) seite(b, a, e, [[0, -1.25], [1, -1.25]]); M = wand([354.91, -1.75], [351.51, -12.22]); M.oben = [[0, -1.22], [M.l, -1.26]]; return b; },
  bauen(B) {
    const { K } = B, W = M, L = W.l, YF = -3.42, Y0 = -6.22, un = tief(B, W), ob = [0.14, 0.27, 0.46, 0.65, 0.8].map((q) => [q * L - 0.42, q * L + 0.42, -2.75, -1.7]);
    B.mauer('anstrich', W, bisDach(W, 0, L, YF), WS, ob.map((q) => fen(...q, 'pf4', { r: 0.1 }))); geschoss(B, W, { y0: YF, y1: -1.24, fenster: ob, streben: [[0.25, 0.95, -1], [6.0, 6.5, 1], [9.5, 10.4, 1]], mehr: [3.95, 5.95], col: BR });
    const v = [[0.95, 2.05], [2.25, 3.35], [3.55, 4.65]], tu = [4.95, 6.6, Y0 + 0.2, YF - 0.3], gl = [[6.85, 8.05], [8.25, 9.45], [9.65, 10.85]];
    B.mauer('anstrich', W, [0, L, Y0, YF], BL, [...v.map(([a, e], i) => loch(a, e, Y0 + 0.4, YF - 0.42, ['k3_a', 'k3_b', 'k3_c'][i], 0.35, BL)), loch(...tu, 'k3_d', 1.0, farbe('#3a2824'), { boden: TER }), ...gl.map(([a, e], i) => loch(a, e, Y0 + 0.35, YF - 0.42, i === 1 ? 'k3_h' : 'k3_g', 0.08, BL))]);
    for (const s of [0.82, 2.15, 3.45, 4.8, 6.72, 8.15, 9.55, 10.93]) B.kasten(W, s - 0.09, s + 0.09, Y0, YF, 0, 0.06, BR); B.kasten(W, 0, L, YF - 0.09, YF + 0.09, 0, 0.08, BR); B.kasten(W, 0.8, L, YF - 0.42, YF - 0.34, 0, 0.05, BR); for (const [a, e] of [...v, ...gl]) B.kasten(W, a, e, YF - 0.32, YF - 0.12, 0, 0.03, WS); for (const [a, e] of v) { B.kasten(W, a, e, Y0 + 0.34, Y0 + 0.4, 0, 0.07, RA); }
    B.mauer('schiefer', W, [0, 0.72, un, YF - 0.05], DS, [], { o: 0.03 }); B.mauer('bruchstein', W, [0.72, L, un, Y0], STEIN, [], { o: 0.1 }); B.kasten(W, 0.72, L, Y0 - 0.02, Y0 + 0.05, 0, 0.14, farbe('#7d7263')); B.kasten(W, 2.6, 3.0, Y0 - 0.35, Y0 - 0.15, 0.1, 0.11, EI);
    B.kasten(W, 2.15, 3.45, YF - 0.4, YF - 0.06, 0.05, 0.09, RA); B.tafel(W, 'k3_s', 2.15, 3.45, YF - 0.4, YF - 0.06, 0.096); for (const s of [0.98, 4.5]) B.tafel(W, 'k3_v', s, s + 0.14, Y0 + 0.75, Y0 + 2.05, -0.02);
    const g = G(B, W, 5.8, 1), n = Math.max(1, Math.round((tu[2] - g) / 0.17)), st = Array.from({ length: n }, (_, i) => [i ? 0.15 + i * 0.32 : -0.1, 0.47 + i * 0.32, tu[2] - i * (tu[2] - g) / n]); stufen(B, W, tu[0], tu[1], st, un, TER);
    for (const [s, h] of [[4.7, 0.5], [6.95, 0.6]]) { const [x, z] = xz(W, s, 0.6), y = B.Hb(x, z); K.stange([x, y, z], [x, y + 0.3, z], 0.13, TER, { n: 10, r1: 0.18 }); B.strauch(x, y + 0.3 + h / 2, z, 0.26, h / 2, 0.26, '#4f7a3a', { g: 0.14, dichte: 18 }); }
    ['#c25a86', '#e0b93a', '#8a2f55', '#6b4a86', '#d8703a'].forEach((c, i) => { const p = W.E(7.4 + i * 0.75, Y0 + 0.14, 0.14); K.box(p[0], p[1] - 0.09, p[2], 0.16, 0.14, 0.14, W.t[0], W.t[2], TER); B.strauch(p[0], p[1] + 0.13, p[2], 0.11, 0.1, 0.1, c, { g: 0.08, dichte: 10 }); });
    { const [x, z] = xz(W, 7.6, 1.5), y = B.Hb(x, z), KO = farbe('#b48a58'); K.stange([x, y, z], [x, y + 0.7, z], 0.025, EI, { n: 6 }); K.box(x, y + 0.7, z, 0.6, 0.03, 0.6, W.t[0], W.t[2], farbe('#3f7a5a')); for (const d of [-0.85, 0.85]) { const [a, c] = xz(W, 7.6 + d, 1.5); K.box(a, y + 0.4, c, 0.46, 0.05, 0.46, W.t[0], W.t[2], farbe('#4a4540')); for (const u of [-0.2, 0.2]) for (const w of [-0.2, 0.2]) { const p = xz(W, 7.6 + d + u, 1.5 + w); K.stange([p[0], y, p[1]], [p[0], y + 0.62, p[1]], 0.016, KO, { n: 5 }); } B.kasten(W, 7.6 + d + (d < 0 ? -0.24 : 0.2), 7.6 + d + (d < 0 ? -0.2 : 0.24), y + 0.45, y + 0.85, 1.27, 1.73, KO); } }
    traufe(B, W, { brett: BR, st: 0.9 }); giebelgaube(B, W, 4.2, 7.0, -1.15, -0.2, 1.0, 2.15, 2.4, 3.6, 'k3_z'); B.fallrohr(W, L - 0.1, -1.35, 0.4, un, { col: BR });
  },
};
// ---------- Kirchplatz 2: Schiefer oben, schwarzes Fachwerk unten, Rollläden ----------
let Z;
export const kp2 = {
  name: 'Kirchplatz 2', platz: true,
  felder: { k2_t: [0.9, 2.0, 80] },
  malen(feld) { feld('k2_t', (p, b, h) => { p.R(0, 0, b, h, '#22382f'); p.R(0.06, 0.06, b - 0.12, h, '#2c4a3d'); p.G(0.16, 0.18, b - 0.32, 1.0, '#59646a', '#2b3135'); for (let i = 1; i < 3; i++) p.R(0.16, 0.18 + i * 0.33, b - 0.32, 0.03, '#2c4a3d'); p.R(b / 2 - 0.015, 0.18, 0.03, 1, '#2c4a3d'); p.R(0.16, 1.32, b - 0.32, 0.5, '#264034'); p.R(0.1, 1.05, 0.03, 0.18, '#c5b26a'); }); },
  umbauen(h) { const b = finde(h, 'UrIn'); if (!b) return false; Z = seite(b, [351.8, -13.2], [352.5, -24.2]); return b; },
  bauen(B) {
    const W = Z, L = W.l, YF = -3.05, Y0 = -6.2, un = tief(B, W), m = [0.13, 0.3, 0.52, 0.74, 0.89].map((q) => q * L), oben = m.map((s) => [s - 0.45, s + 0.45, -2.1, -0.6]), unten = m.slice(0, 4).map((s) => [s - 0.48, s + 0.48, -5.55, -3.95]), T = [L - 1.25, L - 0.4, Y0 + 0.1, Y0 + 2.1];
    B.mauer('schiefer', W, bisDach(W, 0, L, YF), DS, oben.map((q) => fen(...q, 'pfr', { r: 0.08 })), { o: 0.07 }); B.kasten(W, 0, L, YF - 0.05, YF + 0.05, 0, 0.13, DS);
    B.mauer('anstrich', W, [0, L, Y0, YF], WS, [...unten.map((q) => fen(...q, 'pfr', { r: 0.08 })), loch(...T, 'k2_t', 0.2, RA)]); geschoss(B, W, { s1: T[0] - 0.05, y0: Y0, y1: YF - 0.1, fenster: unten, streben: [[4.0, 5.1, -1], [6.45, 7.5, 1]], col: SW, b: 0.16 }); for (const s of [T[0] - 0.08, T[1] + 0.08, L - 0.08]) B.kasten(W, s - 0.07, s + 0.07, Y0, YF, 0, 0.04, SW); B.kasten(W, T[0], L, T[3], T[3] + 0.15, 0, 0.04, SW);
    for (let s = 0.4; s < L; s += 0.95) B.kasten(W, s - 0.08, s + 0.08, YF - 0.28, YF - 0.08, 0, 0.15, SW); B.mauer('klinker', W, [0, L, un, Y0], farbe('#55585c'), [], { o: 0.05 });
    B.schraege('schiefer', [W.E(T[0] - 0.4, T[3] + 0.3, 0.8), W.E(L - 0.02, T[3] + 0.3, 0.8), W.E(L - 0.02, T[3] + 0.65, 0.03), W.E(T[0] - 0.4, T[3] + 0.65, 0.03)], DS, { unten: SW, tief: 0.12 }); for (const s of [T[0] - 0.25, L - 0.15]) B.fachwerk(W, [], SW), B.K.balken(W.E(s, T[3] - 0.25, 0.04), W.E(s, T[3] + 0.22, 0.6), 0.08, 0.08, SW);
    const g = G(B, W, L - 0.8, 0.9); stufen(B, W, T[0] - 0.15, T[1] + 0.15, [[-0.1, 0.4, T[2]], [0.4, 0.72, (T[2] + g) / 2]], un, farbe('#8d8982')); traufe(B, W, { brett: farbe('#7c5c45'), st: 0.6 }); B.fallrohr(W, L - 0.05, 0.0, 0.4, un, { col: EI });
  },
};
// ---------- Kirchplatz 4: kleine Fenster, breite weiße Schaufensterreihe, Tür mit Glasdach ----------
let I;
export const kp4 = {
  name: 'Kirchplatz 4 Platzseite', platz: true,
  felder: { k4_a: [1.7, 1.75, 80], k4_b: [1.7, 1.75, 80], k4_w: [1.3, 1.1, 90], k4_t: [0.95, 2.05, 80], k4_s: [0.5, 0.75, 120] },
  malen(feld) {
    const P = (n, dorf) => feld(n, (p, b, h) => { p.G(0, 0, b, h, '#59646a', '#353c40'); p.R(0, 0.42, b, 0.045, '#f4f3ef'); p.R(b / 2 - 0.02, 0, 0.04, 0.42, '#f4f3ef'); if (dorf) { p.R(0, 0.95, b, h, 'rgba(222,226,222,0.6)'); for (let i = 0; i < 9; i++) p.V([[0.1 + i * 0.19, 0.75 + (i % 3) * 0.07], [0.02 + i * 0.19, 1.15], [0.18 + i * 0.19, 1.15]], '#3f4a44'); for (let i = 0; i < 5; i++) p.R(0.2 + i * 0.3, 1.0, 0.14, 0.15, '#6b5a4a'); } else { p.R(0, 0.5, b, h, 'rgba(205,224,220,0.82)'); for (let y = 0.5; y < h; y += 0.06) p.R(0, y, b, 0.012, 'rgba(150,176,172,0.6)'); } });
    P('k4_a', false); P('k4_b', true); feld('k4_w', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f3ef', fl: 2, spr: [1, 1], d: 0.08, glas: ['#4d565b', '#2b3034'] }));
    feld('k4_t', (p, b, h) => { p.R(0, 0, b, h, '#f4f3ef'); p.R(0.05, 0.05, b - 0.1, h, '#dcdbd5'); p.R(0.07, 0.07, b - 0.14, h, '#f4f3ef'); for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) p.G(0.17 + i * 0.21, 0.18 + k * 0.45, 0.18, 0.4, '#59646a', '#2b3135'); p.R(0.17, 1.65, b - 0.34, 0.28, '#e7e6e0'); p.R(0.09, 1.0, 0.03, 0.15, '#9da1a2'); });
    feld('k4_s', (p, b, h) => { p.R(0, 0, b, h, '#f2f2ef'); p.R(0, h - 0.06, b, 0.06, '#2b4f8f'); p.R(0.06, 0.08, 0.05, 0.5, '#7d8689'); for (let i = 0; i < 4; i++) p.R(0.18, 0.3 + i * 0.07, 0.26, 0.015, '#9a9f9f'); });
  },
  umbauen(h) { const b = finde(h, 'UqaY'); if (!b) return false; I = seite(b, [366.4, 4.2], [356.8, 0.4]); return b; },
  bauen(B) {
    const W = I, L = W.l, YF = -4.72, Y0 = -6.92, un = tief(B, W), oben = [0.23, 0.47, 0.79].map((q) => [q * L - 0.36, q * L + 0.36, -3.85, -2.85]), F = [[0.42, 2.12, 'k4_a'], [2.2, 3.05, 'k4_a'], [3.15, 4.75, 'k4_b'], [4.83, 6.0, 'k4_b']], w = [6.75, 8.05, -6.1, -5.0], T = [8.95, 9.85, Y0 + 0.08, -4.9];
    B.mauer('anstrich', W, bisDach(W, 0, L, YF), WS, oben.map((q) => fen(...q, 'pf4', { r: 0.09 }))); geschoss(B, W, { y0: YF, y1: -2.32, fenster: oben, streben: [[0.35, 0.95, 1], [6.35, 6.9, 1], [8.95, 9.6, -1]], mehr: [3.6, 6.1], col: BR, b: 0.13 }); for (const [a, e, u] of oben) B.kasten(W, a - 0.12, e + 0.12, u - 0.32, u - 0.12, 0.03, 0.2, BL);
    B.mauer('anstrich', W, [0, L, Y0, YF], WS, [...F.map(([a, e, bild]) => loch(a, e, Y0 + 0.12, YF - 0.12, bild, 0.12, RA)), fen(...w, 'k4_w', { r: 0.08 }), loch(...T, 'k4_t', 0.12, RA)]); for (const s of [0.36, 2.16, 3.1, 4.79, 6.06]) B.kasten(W, s - 0.06, s + 0.06, Y0 + 0.05, YF - 0.06, 0, 0.05, RA); for (const y of [Y0 + 0.08, YF - 0.09]) B.kasten(W, 0.3, 6.12, y - 0.05, y + 0.05, 0, 0.07, RA);
    geschoss(B, W, { s0: 6.12, s1: 8.88, y0: Y0, y1: YF, fenster: [w], col: BR, b: 0.13, mehr: [8.75] }); B.kasten(W, 0, L, YF - 0.05, YF + 0.09, 0, 0.05, BR); B.kasten(W, 0, 0.24, Y0, YF, 0, 0.04, BR); B.kasten(W, L - 0.2, L, Y0, YF, 0, 0.04, BR);
    B.kasten(W, 8.27, 8.8, -5.85, -5.05, 0.02, 0.06, RA); B.tafel(W, 'k4_s', 8.27, 8.8, -5.85, -5.05, 0.065); B.kasten(W, 8.32, 8.78, -6.55, -5.95, 0.02, 0.2, RA); B.mauer('putz', W, [0, L, un, Y0], farbe('#c9c6bd'), [], { o: 0.05 });
    glasdach(B, W, 8.75, 10.15, T[3] + 0.22); { const [x, z] = xz(W, 10.1, 0.5), y = B.Hb(x, z); B.K.box(x, y, z, 0.36, 0.7, 0.36, W.t[0], W.t[2], EI); B.strauch(x, y + 1.0, z, 0.32, 0.36, 0.32, '#4a7040', { g: 0.16, dichte: 22 }); } traufe(B, W, { brett: RA, st: 0.65 });
  },
};
// ---------- Kirchplatz 5: Eiscafé Il Paradiso, rotes Fachwerk mit Wein ----------
let P5;
export const kp5 = {
  name: 'Kirchplatz 5', platz: true,
  felder: { k5_k: [1.2, 2.2, 90], k5_t: [1.6, 2.5, 80], k5_g: [2.35, 2.2, 90], k5_s: [2.0, 0.52, 130], k5_b: [0.55, 0.62, 110], k5_d: [1.6, 0.95, 80], k5_e: [0.28, 0.85, 110] },
  malen(feld) {
    const WE = '#f4f3ef', ob = (p, b, n) => { p.G(0, 0, b, 0.42, '#6a4640', '#4b3430'); for (let i = 1; i < n; i++) p.R(b * i / n - 0.02, 0, 0.04, 0.42, WE); p.R(0, 0.42, b, 0.06, WE); };
    feld('k5_k', (p, b, h) => { p.R(0, 0, b, h, WE); ob(p, b, 3); p.G(0.06, 0.5, b - 0.12, 0.85, '#2b2f33', '#15171a'); p.R(0.06, 1.38, b - 0.12, h, '#eeede8'); p.R(0.5, 1.55, 0.2, 0.22, '#7a2528'); });
    feld('k5_t', (p, b, h) => { p.R(0, 0, b, h, '#6e2f1b'); p.R(0.1, 0.12, b - 0.2, h, '#87401f'); for (const [x, w] of [[0.18, 0.55], [0.86, 0.55]]) { p.G(x, 0.25, w, h - 0.9, '#4a3a30', '#241d1a'); for (let i = 1; i < 4; i++) p.R(x, 0.25 + i * (h - 0.9) / 4, w, 0.04, '#87401f'); p.R(x + w / 2 - 0.02, 0.25, 0.04, h - 0.9, '#87401f'); } p.O(0.45, 0.95, 0.12, 0.12, '#c5302c'); p.V([[0.38, 1.05], [0.52, 1.05], [0.56, 1.5], [0.34, 1.5]], '#c5302c'); p.O(0.8, 1.85, 0.2, 0.18, '#3f8a45'); p.O(0.8, 1.88, 0.08, 0.08, '#f0ece2'); });
    feld('k5_g', (p, b, h) => { p.G(0, 0, b, h, '#8f7f78', '#5d4a44'); ob(p, b, 6); p.V([[1.2, 0.7], [0.95, 1.65], [1.45, 1.65]], '#3e5a44'); for (let i = 0; i < 7; i++) p.O(1.08 + (i * 3 % 5) * 0.06, 1.0 + i * 0.09, 0.02, 0.02, '#f4d9a0'); p.R(1.75, 0.6, 0.45, 0.7, '#d9a45c'); p.R(1.8, 0.95, 0.35, 0.28, '#5a3426'); p.R(0, h - 0.35, b, 0.35, '#f0efec'); p.R(0.1, h - 0.5, b - 0.2, 0.17, '#b5302e'); for (let i = 0; i < 6; i++) p.O(0.2 + i * 0.35, h - 0.48, 0.09, 0.08, '#e9e3d8'); for (const x of [b / 3, 2 * b / 3]) p.R(x - 0.025, 0.42, 0.05, h, WE); });
    feld('k5_s', (p, b, h) => { p.G(0, 0, b, h, '#e4e6df', '#d6dcd8'); schrift(p, 'Il Paradiso', 0.95, 0.32, 0.32, 1.2, '#b32a3a', 'italic 700 {}px Georgia, serif'); p.R(0.05, 0.08, 0.16, 0.34, '#2b2a33'); p.O(0.13, 0.2, 0.05, 0.07, '#e0b04a'); p.O(1.72, 0.26, 0.22, 0.2, '#a9d6cf'); schrift(p, 'Eiscafé', 1.72, 0.3, 0.12, 0.36, '#3a7a80'); });
    feld('k5_b', (p, b, h) => { p.R(0, 0, b, h, '#ecebe4'); p.K(b / 2, h / 2, 0.2, 0.25, 0.02, '#a98c4a'); p.O(b / 2, 0.24, 0.05, 0.07, '#c7a24a'); p.R(0.08, 0.36, b - 0.16, 0.03, '#4a4038'); });
    feld('k5_d', (p, b, h) => { p.R(0, 0, b, h, WE); for (let i = 0; i < 3; i++) { p.G(0.07 + i * 0.51, 0.08, 0.43, h - 0.16, '#7b868c', '#454d52'); p.R(0.275 + i * 0.51, 0.08, 0.02, h - 0.16, WE); } }); feld('k5_e', (p, b, h) => { p.R(0, 0, b, h, '#f2f1ec'); schrift(p, 'Eis', b / 2, 0.48, 0.24, 0.24, '#c5302c', 'italic 700 {}px Georgia, serif'); });
  },
  umbauen(h) { const b = finde(h, 'Ur8V'); if (!b) return false; P5 = seite(b, [374.9, 7.4], [366.4, 4.2]); return b; },
  bauen(B) {
    const { K } = B, W = P5, L = W.l, YF = -3.45, Y0 = -7.05, un = tief(B, W), oben = [0.15, 0.44, 0.575, 0.8].map((q) => [q * L - 0.42, q * L + 0.42, -2.45, -0.95]), kl = [0.95, 1.98, -6.45, -4.25], T = [2.72, 4.25, Y0, -4.4], gr = [5.25, 7.55, -6.4, -4.25];
    B.mauer('anstrich', W, bisDach(W, 0, L, un), WS, [...oben.map((q) => fen(...q, 'pf4', { r: 0.1 })), loch(...kl, 'k5_k', 0.14, RA, { fasche: { b: 0.1, v: 0.06, col: RA } }), loch(...T, 'k5_t', 0.4, RA, { fasche: { b: 0.12, v: 0.06, col: RA, ohne: [0] } }), loch(...gr, 'k5_g', 0.14, RA, { fasche: { b: 0.1, v: 0.06, col: RA } })]);
    geschoss(B, W, { y0: YF, y1: -0.34, fenster: oben, streben: [[0.25, 0.75, -1], [8.15, 8.75, 1]], mehr: [2.6, 6.45], col: RO, b: 0.15 }); geschoss(B, W, { y0: Y0 + 0.05, y1: YF - 0.1, fenster: [kl, [T[0], T[1], Y0 + 0.2, T[3]], gr], streben: [[0.2, 0.7, -1], [8.1, 8.75, 1]], mehr: [4.65], col: RO, b: 0.15 });
    B.mauer('bruchstein', W, [0, T[0] - 0.1, un, Y0 + 0.08], STEIN, [], { o: 0.06 }); B.mauer('bruchstein', W, [T[1] + 0.1, L, un, Y0 + 0.08], STEIN, [], { o: 0.06 }); stufen(B, W, T[0] - 0.15, T[1] + 0.15, [[-0.3, 0.45, Y0]], un, farbe('#7d7268'));
    B.kasten(W, 2.65, 4.65, -3.2, -2.68, 0.03, 0.09, RA); B.tafel(W, 'k5_s', 2.65, 4.65, -3.2, -2.68, 0.096); for (const s of [0.9, 5.75]) { B.kasten(W, s, s + 0.55, -3.25, -2.63, 0.03, 0.09, RA); B.tafel(W, 'k5_b', s, s + 0.55, -3.25, -2.63, 0.096); } B.kasten(W, 4.3, 4.34, -5.35, -4.5, 0.1, 0.4, RA); for (const s of [1.15, 2.9, 4.3, 6.05]) { K.stange(W.E(s, -2.55, 0.03), W.E(s, -2.42, 0.3), 0.012, EI, { n: 4 }); K.stange(W.E(s, -2.42, 0.3), W.E(s, -2.55, 0.36), 0.05, EI, { n: 8 }); }
    // Rankgerüst mit Wein
    B.kasten(W, 0.35, 8.6, -3.62, -3.52, 0.42, 0.5, BR); for (let s = 0.5; s < 8.6; s += 0.8) B.kasten(W, s - 0.035, s + 0.035, -3.5, -3.42, 0, 0.62, BR);
    for (const s of [0.3, 4.85, 7.95]) { K.zug([W.E(s, un, 0.15), W.E(s + 0.1, -5.6, 0.12), W.E(s - 0.05, -4.5, 0.16), W.E(s + 0.1, -3.5, 0.3)], 0.03, farbe('#5a4636'), { n: 5 }); for (let i = 0; i < 7; i++) K.stange(W.E(s, -5.8 + i * 0.35, 0.12), W.E(s + (i % 2 ? 0.35 : -0.3), -5.3 + i * 0.35, 0.16), 0.01, farbe('#6b5442'), { n: 3 }); }
    for (let i = 0; i < 26; i++) { const s = 0.4 + i * 0.32; K.stange(W.E(s, -3.45, 0.3), W.E(s + 0.45, -3.2 - (i % 3) * 0.17, 0.35 + (i % 4) * 0.07), 0.012, farbe('#6b5442'), { n: 3 }); if (i % 3 === 0) { const p = W.E(s, -3.35, 0.4); B.strauch(p[0], p[1], p[2], 0.3, 0.14, 0.22, i % 2 ? '#8a9a3c' : '#a8a548', { g: 0.12, dichte: 9, kern: false }); } }
    for (let i = 0; i < 5; i++) { const [x, z] = xz(W, 0.7 + i * 0.4, 0.4), y = B.Hb(x, z); K.box(x, y, z, 0.3, 0.32, 0.3, W.t[0], W.t[2], EI); B.strauch(x, y + 0.4, z, 0.15, 0.1, 0.15, '#6a7a4a', { g: 0.09, dichte: 8 }); }
    traufe(B, W, { brett: RA, st: 0.65 }); teile(B).gaube(W, { s0: 1.75, s1: 6.2, o: -0.95, y0: 0.2, y1: 1.6, hinten: [-3.4, 2.1], col: DS, fenster: [fen(2.05, 3.65, 0.5, 1.42, 'k5_d', { r: 0.06, v: 0.03 }), fen(4.3, 5.9, 0.5, 1.42, 'k5_d', { r: 0.06, v: 0.03 })], dach: DA, rinne: ZI }); B.fallrohr(W, 0.08, -0.42, 0.4, un, { col: BR });
  },
};
// ---------- Kirchplatz 6: dunkles Fachwerk, braune Tür mit Treppe ----------
let P6;
export const kp6 = {
  name: 'Kirchplatz 6', platz: true,
  felder: { k6_t: [0.95, 2.35, 80] },
  malen(feld) { feld('k6_t', (p, b, h) => { p.R(0, 0, b, h, '#5c2c1c'); p.R(0.06, 0.06, b - 0.12, h, '#7d3f27'); for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) { p.R(0.14 + i * 0.36, 0.2 + k * 0.7, 0.3, 0.55, '#6b3420'); p.R(0.17 + i * 0.36, 0.23 + k * 0.7, 0.24, 0.49, '#83452c'); } p.R(0.1, 1.15, 0.03, 0.16, '#c9b26a'); }); },
  umbauen(h) { const b = finde(h, 'UrWy'); if (!b) return false; P6 = seite(b, [382.0, 10.0], [374.9, 7.4]); return b; },
  bauen(B) {
    const { K } = B, W = P6, L = W.l, YF = -3.55, Y0 = -7.0, un = tief(B, W), S = [0.17, 0.47, 0.79].map((q) => q * L), oben = S.map((s) => [s - 0.4, s + 0.4, -2.45, -0.95]), unten = [S[0], S[2]].map((s) => [s - 0.4, s + 0.4, -6.0, -4.35]), T = [S[1] - 0.47, S[1] + 0.47, Y0 + 0.1, -4.4], SL = [[T[0] - 0.5, T[0] - 0.18], [T[1] + 0.18, T[1] + 0.5]].map(([a, e]) => [a, e, -6.0, -4.4]);
    B.mauer('anstrich', W, bisDach(W, 0, L, Y0), WS, [...oben, ...unten].map((q) => fen(...q, 'pfh', { r: 0.1 })).concat(SL.map((q) => fen(...q, 'pfh', { r: 0.05 })), loch(...T, 'k6_t', 0.25, RA))); geschoss(B, W, { y0: YF, y1: -0.55, fenster: oben, streben: [[0.2, 0.75, 1], [2.05, 2.75, 1], [6.55, 7.25, -1]], col: SW, b: 0.14, weit: 0.7 }); geschoss(B, W, { y0: Y0, y1: YF - 0.08, fenster: [...unten, [SL[0][0], SL[1][1], Y0 + 0.2, T[3]]], streben: [[0.2, 0.75, -1], [6.55, 7.25, 1]], col: SW, b: 0.14 });
    B.mauer('anstrich', W, bisDach(W, 0, L, Math.min(-0.5, kante(W, 0))), WS, [], { fest: false }); B.mauer('bruchstein', W, [0, L, un, Y0], STEIN, [fen(0.8, 1.5, Y0 - 0.45, Y0 - 0.12, 'pf4', { r: 0.05 }), fen(5.5, 6.2, Y0 - 0.45, Y0 - 0.12, 'pf4', { r: 0.05 })], { o: 0.07 });
    { const s0 = T[0] - 0.35, s1 = T[1] + 0.35, g = G(B, W, S[1], 1.6), n = Math.max(2, Math.round((T[2] - g) / 0.17)), st = Array.from({ length: n }, (_, i) => [i ? 0.7 + i * 0.3 : -0.1, 1.0 + i * 0.3, T[2] - i * (T[2] - g) / n]); stufen(B, W, s0, s1, st, un, farbe('#6f675c')); const e = 1 + (n - 1) * 0.3; for (const s of [s0 + 0.08, s1 - 0.08]) { B.gelaender([W.E(s, T[2], 0.05), W.E(s, T[2], 1.0)], 0.9, SW, { stab: 0.13, hart: false }); B.gelaender([W.E(s, T[2], 1.0), W.E(s, g, e)], 0.9, SW, { stab: 0.13, hart: false }); } }
    traufe(B, W, { brett: RA, st: 0.85, dach: farbe('#4c5055') }); const T2 = teile(B); for (const s of [1.15, 3.55, 5.95]) { const y = kante(W, s) + 0.85; T2.gaube(W, { s0: s - 0.6, s1: s + 0.6, o: -0.95, y0: y - 0.1, y1: y + 1.35, hinten: [-2.9, y + 1.85], col: DS, fenster: [fen(s - 0.4, s + 0.4, y + 0.12, y + 1.2, 'pf4', { r: 0.07, v: 0.03 })], dach: farbe('#4c5055'), ueber: 0.14 }); } B.fallrohr(W, L - 0.05, kante(W, L) - 0.1, 0.4, un, { col: SW });
  },
};
// ---------- Kirchplatz 7: creatives Wohnen, Schiefer über dem Laden ----------
let P7;
export const kp7 = {
  name: 'Kirchplatz 7', platz: true,
  felder: { k7_a: [2.6, 2.3, 80], k7_b: [4.3, 2.3, 70], k7_s: [3.4, 0.5, 120], k7_t: [0.95, 2.1, 80], k7_f: [0.8, 1.25, 80] },
  malen(feld) {
    feld('k7_a', (p, b, h) => { glasS(p, b, h, '#5a5148', '#3b3733'); p.R(0, 1.55, b, 0.1, '#8b7a5e'); p.R(0.3, 1.0, 0.7, 0.5, '#c9b48e'); p.R(1.5, 0.7, 0.06, 1.0, '#d9b56a'); p.O(1.53, 0.62, 0.2, 0.14, '#ffe3a6'); p.R(0, h - 0.1, b, 0.1, '#e8e5de'); });
    feld('k7_b', (p, b, h) => { p.G(0, 0, b, h, '#c08d3f', '#d9ac62', '#a27a45'); for (let x = 0; x < b; x += 0.11) p.R(x, 0.12, 0.045, 1.75, x % 0.33 < 0.12 ? 'rgba(120,76,24,0.5)' : 'rgba(255,226,160,0.35)'); p.R(0, 0, 1.2, h - 0.5, 'rgba(56,46,38,0.55)'); p.R(0.3, 0.9, 0.55, 0.6, '#e6d3a8'); p.O(2.5, h - 0.28, 0.5, 0.16, '#d6c49c'); p.O(3.3, h - 0.3, 0.45, 0.18, '#b79b6c'); p.O(3.8, h - 0.22, 0.4, 0.14, '#e4d8bc'); p.R(1.18, 0, 0.07, h, '#f0eeea'); p.V([[1.5, 0], [2.1, 0], [1.4, h], [0.7, h]], 'rgba(214,226,234,0.12)'); });
    feld('k7_s', (p, b, h) => { p.leer(0, 0, b, h); schrift(p, 'creatives Wohnen', b / 2, 0.36, 0.42, 3.3, '#2c48c8', 'italic 700 {}px "Segoe Script", "Comic Sans MS", cursive'); });
    feld('k7_t', (p, b, h) => { p.R(0, 0, b, h, '#f3f2ee'); p.G(0.14, 0.14, b - 0.28, 0.6, '#6b767c', '#3f474c'); for (let i = 1; i < 3; i++) p.R(0.14 + (b - 0.28) * i / 3 - 0.015, 0.14, 0.03, 0.6, '#f3f2ee'); p.R(0.14, 0.9, b - 0.28, 1.05, '#e4e2dc'); p.R(0.18, 0.95, b - 0.36, 0.95, '#efeee9'); p.R(0.08, 1.0, 0.03, 0.15, '#9da1a2'); });
    feld('k7_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f3ef', fl: 1, d: 0.08, stoff: 'rollo', hoch: 1, glas: ['#7a858b', '#434b50'] }));
  },
  umbauen(h) { const b = finde(h, 'UrSO'); if (!b) return false; seite(b, [392.9, 14.0], [389.8, 12.8]); seite(b, [389.8, 12.8], [382.0, 10.0]); P7 = wand([392.9, 14.0], [382.0, 10.0]); P7.oben = [[0, -1.12], [3.3, -1.12], [P7.l, -1.4]]; return b; },
  bauen(B) {
    const { K } = B, W = P7, L = W.l, YF = -4.5, un = tief(B, W), Y0 = -7.62, oben = [0.13, 0.25, 0.43, 0.63, 0.8].map((q) => [q * L - 0.38, q * L + 0.38, -3.05, -1.75]), PU = farbe('#d9c3b4'), a = [0.7, 3.3, Y0 + 0.35, YF - 0.42], b = [3.75, 8.1, Y0 + 0.35, YF - 0.42], T = [L - 1.75, L - 0.85, Y0 + 0.02, Y0 + 2.12];
    B.mauer('schiefer', W, bisDach(W, 0, L, YF), DS, oben.map((q) => fen(...q, 'k7_f', { r: 0.08 })), { o: 0.06 }); B.mauer('putz', W, [0, L, un, YF], PU, [loch(...a, 'k7_a', 0.3, RA, { fasche: { b: 0.07, v: 0.03, col: RA } }), loch(...b, 'k7_b', 0.4, RA, { fasche: { b: 0.07, v: 0.03, col: RA } }), loch(...T, 'k7_t', 0.18, RA)]);
    for (const [q, s] of [[a, [2.0]], [b, []]]) sprossen(B, W, q, { s, o: -0.06, b: 0.06 }); B.kasten(W, 0, L, un, Y0 + 0.1, 0, 0.04, farbe('#8d8078')); B.kasten(W, 8.45, 8.95, Y0 + 0.9, Y0 + 1.75, 0, 0.16, RA);
    B.schraege('schiefer', [W.E(-0.1, YF - 0.25, 0.85), W.E(L - 0.25, YF - 0.25, 0.85), W.E(L - 0.25, YF + 0.12, 0.05), W.E(-0.1, YF + 0.12, 0.05)], farbe('#54585d'), { unten: farbe('#3a3a3c'), tief: 0.12 }); B.kasten(W, -0.1, L - 0.25, YF - 0.38, YF - 0.24, 0.8, 0.86, farbe('#2b2d30')); B.tafel(W, 'k7_s', 4.3, 7.7, YF + 0.22, YF + 0.72, 0.2); K.stange(W.E(4.1, YF + 0.32, 0.14), W.E(7.9, YF + 0.42, 0.14), 0.02, EI, { n: 6 }); for (const s of [4.6, 6, 7.4]) K.stange(W.E(s, YF + 0.35, 0.05), W.E(s, YF + 0.35, 0.16), 0.014, EI, { n: 4 });
    for (let i = 0; i < 16; i++) { const p = W.E(0.4 + i * (L - 1.1) / 15, YF - 0.42 - (i % 2) * 0.05, 0.78); B.strauch(p[0], p[1], p[2], 0.42, 0.09, 0.1, '#2f5a35', { g: 0.09, dichte: 9, kern: false }); K.stange([p[0], p[1] - 0.05, p[2]], [p[0], p[1] - 0.02, p[2]], 0.022, farbe('#ffd98a'), { n: 5 }); }
    stufen(B, W, T[0] - 0.2, T[1] + 0.2, [[-0.12, 0.45, T[2]]], un, farbe('#8d8982')); traufe(B, W, { brett: farbe('#4a4d50'), st: 0.6, rinne: farbe('#4f7a6a') });
  },
};
// ---------- Ausstattung: Anzeigetafel, Abfalleimer ----------
export const kpPlatz = {
  name: 'Kirchplatz Ausstattung', platz: true, umbauen: () => ({ id: 'kpPlatz' }),
  felder: { kpl_a: [0.75, 1.35, 110] },
  malen(feld) { feld('kpl_a', (p, b, h) => { p.G(0, 0, b, h, '#1b1020', '#6a1420', '#d0561e', '#7a1518'); for (let i = 0; i < 14; i++) p.O((i * 7 % 13) / 13 * b, 0.7 + (i * 5 % 9) / 9 * 0.6, 0.1, 0.05, 'rgba(255,170,60,0.25)'); schrift(p, 'Kirchplatz Much', b / 2, 0.16, 0.09, b * 0.85, '#fff'); for (let i = 0; i < 9; i++) p.R(0.08, 0.28 + i * 0.075, 0.25 + (i * 3 % 5) * 0.08, 0.018, 'rgba(255,255,255,0.85)'); }); },
  bauen(B) {
    const { K } = B, X = wand([355.3, -20.4], [355.36, -21.3]), y = B.Hb(355.2, -20.8), C = farbe('#8f9287'); B.kasten(X, 0, 0.9, y - 0.1, y + 2.2, -0.24, 0, C); B.kasten(X, 0.05, 0.85, y + 0.72, y + 2.12, 0, 0.012, EI); B.tafel(X, 'kpl_a', 0.08, 0.82, y + 0.75, y + 2.09, 0.016); const Q = wand(X.E(0.9, 0, -0.24).filter((_, i) => i !== 1), X.E(0, 0, -0.24).filter((_, i) => i !== 1)); B.tafel(Q, 'kpl_a', 0.08, 0.82, y + 0.75, y + 2.09, 0.016);
    K._ring([X.E(0, 0, 0), X.E(0.9, 0, 0), X.E(0.9, 0, -0.24), X.E(0, 0, -0.24)].map((p) => [p[0], p[2]]), y, y + 2.2, 1); const h = B.Hb(356.2, -21.6); K.stange([356.2, h, -21.6], [356.2, h + 0.85, -21.6], 0.2, EI, { n: 14, r1: 0.24 }); K.stange([356.2, h + 0.85, -21.6], [356.2, h + 0.87, -21.6], 0.19, farbe('#17191b'), { n: 14 }); K.hindKreis(356.2, -21.6, 0.24, h, h + 0.9, 1);
  },
};
