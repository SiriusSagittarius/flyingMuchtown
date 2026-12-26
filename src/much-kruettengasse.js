/**
 * Krüttengasse zwischen Hauptstraße 17 und 19: links die Rückgebäude von Nr. 19, rechts die von Nr. 17, am Ende das Fachwerkhaus Nr. 5 (Tres Puntos Tattoo).
 * Nach Svens Foto vom 26.12.2026 (Blick von der Hauptstraße hinein). Maße geschätzt; rechte Hälfte des Giebels Nr. 5 ergänzt, weil verdeckt.
 */
import { farbe, wand, finde, xz, begraben, ohneGaube, seite, bisDach, geschoss, fen, loch, schrift, traufe, WS, RA, ZI, DS } from './much-platzteile.js?v=3';

const HO = farbe('#2e2c2d'), PU = farbe('#efeeea'), ST = farbe('#7d7062'), DU = farbe('#55575a'), SO = farbe('#8f8b82'), RT = farbe('#9c3a34'), YB = -4.45, YO = -1.35;
const vor = (W, o, y = YO) => { const V = wand(xz(W, 0, o), xz(W, W.l, o)); V.oben = [[0, y], [V.l, y]]; return V; };
/** vorgekragtes Geschoss: Balkenköpfe, Schwelle, Untersicht */
const kragen = (B, W, s0, s1, y, o) => { B.platte('K', [xz(W, s0, 0), xz(W, s1, 0), xz(W, s1, o), xz(W, s0, o)], y, B.RUNTER, PU); B.kasten(W, s0, s1, y - 0.26, y - 0.08, 0, 0.05, HO); for (let s = s0 + 0.2; s < s1 - 0.05; s += 0.48) { B.kasten(W, s - 0.07, s + 0.07, y - 0.09, y + 0.02, 0, o + 0.07, HO); B.kasten(W, s - 0.07, s + 0.07, y - 0.2, y - 0.08, 0, o * 0.55, HO); } };
const rand = (B, W, s0, s1) => B.boden('beton', [xz(W, s0, 0), xz(W, s1, 0), xz(W, s1, 0.42), xz(W, s0, 0.42)], { col: farbe("#8b8c80"), lift: 0.13 });
const E = wand([319.28, -53.25], [318.32, -62.14]), H = wand([318.32, -62.14], [316.94, -70.88]), R = wand([320.5, -67.85], [322.07, -53.34]);
let Q, T;
export const kruettenLinks = {
  name: 'Krüttengasse links', platz: true,
  felder: { kr_t: [1.2, 2.65, 90], kr_g: [0.55, 1.45, 90], kr_k: [0.85, 2.5, 80], kr_m: [0.5, 0.75, 90], kr_x: [0.95, 0.7, 80] },
  malen(feld) {
    feld('kr_t', (p, b, h) => { p.R(0, 0, b, h, '#f3f3f0'); for (const x of [0.07, 0.63]) p.G(x, 0.07, 0.5, 0.5, '#8d999c', '#5d696c'); p.G(0.07, 0.72, 0.46, 1.2, '#7f9a9a', '#5b7476'); p.G(0.66, 0.72, 0.46, h - 0.85, '#7f9a9a', '#5b7476'); p.R(0.76, 1.1, 0.14, 0.24, '#eceeea'); p.R(0.07, 1.95, 0.46, 0.62, '#dadbd7'); for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { p.R(0.1 + k * 0.21, 1.98 + i * 0.145, 0.19, 0.12, '#f4f4f1'); p.R(0.13 + k * 0.21, 2.01 + i * 0.145, 0.11, 0.025, '#3a3d3f'); } p.R(0.56, 1.45, 0.04, 0.55, '#c9cbc9'); });
    feld('kr_g', (p, b, h) => { p.R(0, 0, b, h, '#5b5450'); p.G(0.05, 0.05, b - 0.1, h - 0.1, '#7e898c', '#3f484b'); for (const x of [0.17, 0.375]) p.R(x, 0, 0.02, h, '#2f2c2b'); for (const y of [0.2, 0.5, 1.0]) p.R(0, y, b, 0.02, '#2f2c2b'); p.L([[0.08, h - 0.08], [b / 2, 1.0], [b - 0.08, h - 0.08]], 0.02, '#2f2c2b'); });
    feld('kr_k', (p, b, h) => { p.R(0, 0, b, h, '#dedfda'); for (let y = 0; y < h; y += 0.2) p.R(0, y, b, 0.012, '#a7a9a4'); p.R(0.4, 0.35, b - 0.4, h, '#6a6560'); p.G(0.47, 0.42, b - 0.54, 1.2, '#6f7b7e', '#414a4d'); });
    feld('kr_m', (p, b, h) => { p.R(0, 0, b, h, '#e7e8e4'); for (let y = 0.05; y < h - 0.05; y += 0.095) p.G(0.04, y, b - 0.08, 0.075, '#8f9391', '#d9dad6'); });
    feld('kr_x', (p, b, h) => { p.R(0, 0, b, h, '#a9aba7'); for (let y = 0.05; y < h; y += 0.1) p.R(0.05, y, b - 0.1, 0.05, '#6d706e'); });
  },
  umbauen(h, g) { const b = finde(h, 'UrVe'); if (!b) return false; seite(b, [318.32, -62.14], [316.94, -70.88], [[0, 2.05], [H.l, 2.05]]); H.oben = [[0, 2.05], [H.l, 2.05]]; return b; },
  bauen(B) {
    const o = 0.24, un = -8.2;
    // Erdgeschoss: Haustür mit Briefkästen, vergitterte Fenster, gekachelte Nische
    const eg = [loch(0.2, 1.4, -7.3, -4.75, 'kr_t', 0.16, RA), ...[[2.0, 2.55], [2.8, 3.35], [5.75, 6.25], [6.4, 6.9], [7.05, 7.55]].map(([a, e]) => fen(a, e, -6.4, -4.95, 'kr_g', { r: 0, tief: 0.12, col: PU, bank: farbe('#d9d7cf') })), loch(4.35, 5.2, -7.3, -4.8, 'kr_k', 0.55, PU)];
    B.mauer('putz', E, [0, E.l, un, YB], PU, eg); for (const [a, e] of [[1.4, 4.35], [5.2, E.l]]) B.mauer('bruchstein', E, [a, e, un, -6.8], ST, [], { o: 0.05 }); B.kasten(E, 0.12, 1.5, un, -7.3, 0, 0.32, SO); B.kasten(E, 4.3, 5.25, un, -7.3, -0.1, 0.2, SO);
    const hg = [[0.6, 1.1], [1.25, 1.75], [3.4, 3.95], [4.1, 4.65]].map(([a, e]) => fen(a, e, -6.3, -4.95, 'kr_g', { r: 0, tief: 0.12, col: PU, bank: farbe('#d9d7cf') })); B.mauer('putz', H, [0, H.l, un, YB], PU, [...hg, loch(6.2, 7.1, -7.15, -4.95, 'k2_t', 0.2, HO)]); B.mauer('bruchstein', H, [0, 6.2, un, -6.7], ST, [], { o: 0.05 }); B.mauer('bruchstein', H, [7.1, H.l, un, -6.7], ST, [], { o: 0.05 });
    // Obergeschoss: Fachwerk auf Balkenköpfen, darüber Schiefer
    for (const [W, fe, sb] of [[E, [[1.9, 2.7], [6.3, 7.1]], [[0.3, 0.95, 1], [3.9, 4.6, -1], [8.0, 8.6, -1]]], [H, [[1.4, 2.2], [5.4, 6.2]], [[0.3, 0.9, 1], [3.3, 4.0, -1], [7.6, 8.3, -1]]]]) {
      const V = vor(W, o), f = fe.map(([a, e]) => [a, e, -3.2, -1.95]); kragen(B, W, 0, W.l, YB, o); B.mauer('anstrich', V, [0, V.l, YB, YO], WS, f.map((q) => fen(...q, 'pf4', { r: 0.07 }))); geschoss(B, V, { y0: YB, y1: YO, fenster: f, streben: sb, col: HO, b: 0.13 });
      B.schraege('schiefer', [W.E(0, YO - 0.05, o + 0.08), W.E(W.l, YO - 0.05, o + 0.08), W.E(W.l, YO + 0.2, 0.01), W.E(0, YO + 0.2, 0.01)], DS, { unten: HO, tief: 0.05 });
    }
    { const X = wand(xz(E, 0, 0), xz(E, 0, o)); B.mauer('anstrich', wand(X.b, X.a), [0, o, YB, YO], WS, [], { fest: false }); const Y = wand(xz(H, H.l, o), xz(H, H.l, 0)); B.mauer('anstrich', wand(Y.a, Y.b), [0, o, YB, YO], WS, [], { fest: false }); }
    B.mauer('schiefer', H, [0, H.l, YO, 2.05], DS, [[1.4, 2.3], [5.4, 6.3]].map(([a, e]) => fen(a, e, -0.3, 1.0, 'pf4', { r: 0.08 }))); traufe(B, H, { u: 0.4, st: 0.35 });
    B.fallrohr(vor(E, o), 4.9, 0.6, 0.12, YB + 0.1, { col: farbe('#4a4d4f') }); B.fallrohr(H, 0.1, 1.9, 0.4, un, { col: farbe('#4a4d4f') }); for (const s of [2.75, 6.5]) { B.kasten(E, s - 0.12, s + 0.12, YB + 0.02, YB + 0.08, o + 0.05, o + 0.5, farbe('#5b5f61')); }
    rand(B, E, 1.6, E.l); rand(B, H, 0, H.l);
  },
};
export const kruettenRechts = {
  name: 'Krüttengasse rechts', platz: true,
  umbauen(h, g) {
    const b = finde(h, 'UrDr'), c = finde(h, 'UqoT'); if (!b || !c) return false; const a = Math.abs, nah = (x, z) => { const [s, o] = R.lage(x, z); return a(o) < 0.12 && s > -0.1 && s < R.l + 0.1; };
    begraben(b, (q) => q.every(([x, z]) => nah(x, z))); Q = seite(c, [319.57, -75.91], [320.45, -67.84], [[0, -2.97], [8.12, -2.97]]); return b;
  },
  bauen(B) {
    const W = R, L = W.l, o = 0.2, un = -8.2, y = -4.35, V = vor(W, o, -1.05);
    B.mauer('putz', W, [0, L, un, y], farbe('#f3f3f1'), [loch(3.0, 3.85, -7.1, -5.05, 'kr_k', 0.2, HO), ...[[1.2, 1.8], [5.6, 6.2]].map(([a, e]) => fen(a, e, -6.2, -5.3, 'kr_m', { r: 0, tief: 0.03, bank: false }))]); B.mauer('putz', W, [3.95, L, un, -6.85], DU, [], { o: 0.05 }); B.mauer('putz', W, [0, 2.9, un, -6.85], DU, [], { o: 0.05 });
    // Fachwerk über die ganze Länge, darüber glatter Putz bis zu den drei Dachhöhen
    kragen(B, W, 0, L, y, o); const f = [[2.0, 2.8], [6.2, 7.0], [10.6, 11.4]].map(([a, e]) => [a, e, -3.2, -1.95]); B.mauer('anstrich', V, [0, L, y, -1.05], WS, f.map((q) => fen(...q, 'pf4', { r: 0.07 }))); geschoss(B, V, { y0: y, y1: -1.05, fenster: f, streben: [[0.3, 1.0, 1], [4.2, 5.0, -1], [8.3, 9.1, 1], [13.2, 14.0, -1]], col: HO, b: 0.13 });
    for (const s of [0, L]) { const X = s ? wand(xz(W, L, o), xz(W, L, 0)) : wand(xz(W, 0, 0), xz(W, 0, o)); B.mauer('anstrich', X, [0, o, y, -1.05], WS, [], { fest: false }); }
    B.schraege('schiefer', [W.E(0, -1.1, o + 0.08), W.E(L, -1.1, o + 0.08), W.E(L, -0.92, 0), W.E(0, -0.92, 0)], DS, { unten: HO, tief: 0.05 }); B.mauer('putz', W, [3.48, 9.5, -1.05, 0.49], PU, []); B.mauer('putz', W, [9.5, L, -1.05, 1.47], PU, [fen(11.4, 12.3, -0.4, 0.8, 'pf2')]); B.kasten(W, 3.4, 9.5, 0.4, 0.58, -0.05, 0.3, ZI); B.kasten(W, 9.45, L, 1.38, 1.56, -0.05, 0.3, ZI);
    // Klimakasten, Lichterkette, Kabelrohr
    B.kasten(W, 12.9, 13.85, -5.2, -4.5, 0, 0.42, RA); B.tafel(W, 'kr_x', 12.9, 13.85, -5.2, -4.5, 0.426); B.kasten(W, 12.75, 12.79, -7.0, -4.6, 0, 0.03, RA); for (let s = 0.4; s < L; s += 0.42) B.kasten(V, s - 0.025, s + 0.025, -1.5 - 0.12 * Math.abs(Math.sin(s * 1.6)), -1.43 - 0.12 * Math.abs(Math.sin(s * 1.6)), 0.05, 0.1, HO); rand(B, W, 0, L);
    // niedriger Anbau: Bruchstein, Fachwerk, rote Läden
    { const N = Q, l = N.l, fe = [[1.6, 2.4], [5.2, 6.0]].map(([a, e]) => [a, e, -4.55, -3.45]); B.mauer('putz', N, [0, 4.6, un, -5.0], PU, [loch(2.6, 3.5, -7.1, -5.15, 'k2_t', 0.15, HO)]); B.mauer('bruchstein', N, [4.6, l, un, -5.0], farbe('#94836c'), [fen(5.9, 6.5, -6.3, -5.5, 'pfk', { r: 0.05 })], { o: 0.03 }); B.mauer('anstrich', N, bisDach(N, 0, l, -5.0), WS, fe.map((q) => fen(...q, 'pf4', { r: 0.06 }))); geschoss(B, N, { y0: -5.0, y1: -2.99, fenster: fe, streben: [[0.3, 0.8, 1], [7.2, 7.8, -1]], col: HO, b: 0.13 });
      for (const [a, e, u, t] of fe) for (const [i, k] of [[a - 0.5, a - 0.1], [e + 0.1, e + 0.5]]) B.kasten(N, i, k, u - 0.03, t + 0.03, 0.05, 0.09, RT); B.fallrohr(N, l - 0.1, -3.05, 0.3, un, { col: DU }); rand(B, N, 3.7, l);
      const [x, z] = xz(N, 4.3, 0.35), h = B.Hb(x, z); B.K.box(x, h, z, 0.5, 0.45, 0.4, N.t[0], N.t[2], DU); B.strauch(x, h + 0.75, z, 0.3, 0.35, 0.26, '#5a7a45', { g: 0.13, dichte: 26 }); }
  },
};
export const tattoo = {
  name: 'Krüttengasse 5', platz: true,
  felder: { kr_s: [1.8, 0.56, 170], kr_d: [1.05, 2.05, 90], kr_5: [0.16, 0.22, 120] },
  malen(feld) {
    feld('kr_s', (p, b, h) => { p.R(0, 0, b, h, '#1d1e20'); p.K(0.25, h / 2, 0.15, 0.16, 0.03, '#f0f0ee'); schrift(p, 'T', 0.25, h / 2 + 0.09, 0.24, 0.2, '#f0f0ee'); schrift(p, 'TRES PUNTOS', 1.08, 0.21, 0.14, 1.2, '#f0f0ee', '700 {}px Arial, sans-serif'); schrift(p, 'TATTOO', 1.08, 0.48, 0.26, 1.2, '#f0f0ee', '700 {}px Arial, sans-serif'); });
    feld('kr_d', (p, b, h) => { p.R(0, 0, b, h, '#f3f3f0'); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) p.G(0.14 + i * 0.27, 0.16 + k * 0.38, 0.23, 0.34, '#6d787b', '#3b4447'); p.R(0.14, 1.1, b - 0.28, 0.78, '#e4e4e0'); p.R(0.07, 1.0, 0.04, 0.16, '#9da0a0'); });
    feld('kr_5', (p, b, h) => { p.leer(0, 0, b, h); schrift(p, '5', b / 2, h * 0.85, h, b, '#2e2c2d'); });
  },
  umbauen(h, g) { const b = finde(h, 'UqZN'); if (!b) return false; ohneGaube(g && { haus: g.haus }, b); T = seite(b, [315.03, -81.05], [322.2, -83.19], [[0, -1.73], [3.74, 1.61], [7.48, -1.73]]); return b; },
  bauen(B) {
    const W = T, L = W.l, m = L / 2, Y0 = -6.72, Y1 = -4.3, Y2 = -1.85, un = -8.0, D = [1.7, 2.75, Y0 + 0.02, Y0 + 2.07], f1 = [[1.65, 2.35, -3.2, -2.0], [4.9, 5.7, -3.2, -2.0]], f0 = [[5.0, 5.9, -5.85, -4.7]];
    B.mauer('anstrich', W, bisDach(W, 0, L, Y0), WS, [loch(...D, 'kr_d', 0.12, RA), ...[...f0, ...f1].map((q) => fen(...q, 'pfk', { r: 0.08 })), ...[[2.75, 3.25, 0.02, 0.5], [4.23, 4.73, 0.02, 0.5], [3.5, 3.98, 0.65, 1.0]].map((q) => fen(...q, 'pfk', { r: 0, bank: false }))]); B.mauer('klinker', W, [0, L, un, Y0], farbe('#a08a6c'), [], { o: 0.05 });
    geschoss(B, W, { y0: Y0, y1: Y1, fenster: [[...D], ...f0], streben: [[0.55, 1.3, -1], [3.3, 4.1, 1], [6.35, 7.1, 1]], riegel: [-5.55], col: HO, b: 0.15 }); geschoss(B, W, { y0: Y1, y1: Y2, fenster: f1, streben: [[0.55, 1.3, -1], [3.1, 3.9, 1], [6.2, 6.95, 1]], riegel: [-3.05], col: HO, b: 0.15 });
    // Giebel: Balken, Pfosten, Sparren
    { const k = (s) => 1.61 - Math.abs(s - m) * 0.893 - 0.1; B.fachwerk(W, [[0.1, L - 0.1, Y2, Y2 + 0.15], [1.9, L - 1.9, -0.12, 0.02], [2.9, L - 2.9, 0.52, 0.65], [2.6, 2.72, 0, k(2.6) - 0.05], [3.28, 3.42, 0, k(3.28)], [4.06, 4.2, 0, k(4.2)], [4.76, 4.88, 0, k(4.88) - 0.05], [1.2, 1.32, Y2, k(1.2)], [L - 1.32, L - 1.2, Y2, k(1.2)], { von: [0, -1.83], bis: [m, 1.5], b: 0.2 }, { von: [L, -1.83], bis: [m, 1.5], b: 0.2 }], HO, 0.03); }
    for (const [p, q] of [[[-0.25, -1.95], [m, 1.62]], [[m, 1.62], [L + 0.25, -1.95]]]) B.schraege('pfanne', [W.E(p[0], p[1], 0.32), W.E(q[0], q[1], 0.32), W.E(q[0], q[1], -0.15), W.E(p[0], p[1], -0.15)], farbe('#6f655d'), { unten: HO, tief: 0.1, fest: false });
    // weißer Kasten vor dem Giebel, Laterne, Schild, Lampe neben der Tür
    { const a = 1.45, e = L - 1.45, y0 = -1.05, y1 = -0.12, t = 0.6, V = vor(W, t); B.kasten(W, a, e, y0, y1, 0.02, t - 0.02, WS); for (const s of [a, a + 1.12, m, e - 1.12, e]) B.kasten(V, s - 0.06, s + 0.06, y0, y1, -0.02, 0.03, HO); for (const y of [y0, y1]) B.kasten(V, a - 0.06, e + 0.06, y - 0.05, y + 0.07, -t, 0.04, HO); B.schraege('schiefer', [W.E(a - 0.2, y0 - 0.22, t + 0.18), W.E(e + 0.2, y0 - 0.22, t + 0.18), W.E(e + 0.1, y0 - 0.03, 0.05), W.E(a - 0.1, y0 - 0.03, 0.05)], DS, { unten: HO, tief: 0.06 }); for (let s = a + 0.2; s < e; s += 0.4) B.kasten(W, s - 0.05, s + 0.05, y0 - 0.45, y0 - 0.25, 0, 0.35, HO);
      const p = W.E(3.1, y0 - 0.55, 0.62); B.K.stange(p, [p[0], p[1] + 0.3, p[2]], 0.1, farbe('#e8e6da'), { n: 6, r1: 0.15 }); B.K.stange([p[0], p[1] + 0.3, p[2]], [p[0], p[1] + 0.42, p[2]], 0.17, HO, { n: 6, r1: 0.04 }); }
    B.kasten(W, 0.65, 2.45, Y1 + 0.02, Y1 + 0.58, 0.05, 0.12, HO); B.tafel(W, 'kr_s', 0.65, 2.45, Y1 + 0.02, Y1 + 0.58, 0.126); { const p = W.E(1.38, -5.25, 0.2); B.K.stange(p, [p[0], p[1] + 0.32, p[2]], 0.08, farbe('#8a6a44'), { n: 6, r1: 0.14 }); B.kasten(W, 1.36, 1.4, -5.0, -4.88, 0, 0.2, HO); } B.tafel(W, 'kr_5', 0.98, 1.12, -5.2, -5.0, 0.05); B.kasten(W, 1.6, 2.85, un, Y0 + 0.02, 0, 0.35, SO);
  },
};
