/** Lindenstraße/Kirchstraße nach Svens Bildern vom 26.12.2026: Bücherei (gelb und Fachwerk), Giebel der Lindenstraße 16 mit Garagen, Lindenstraße 13, 10, 8 und 6. Maße geschätzt, Dächer wie im amtlichen Modell. */
import { farbe, wand, finde, xz, seite, kante, bisDach, gitter, ortbrett, treppe, tonne } from './much-lindenteile.js?v=4';

const WS = farbe('#eeece5'), HOLZ = farbe('#5a3a30'), SW = farbe('#2f2d2c'), FW = farbe('#ebe6da'), STEIN = farbe('#a8926f'), SCH = farbe('#868d95'), ZI = farbe('#8b8f90'), BR = farbe('#4a3228');
const bank = (col) => ({ col, vor: 0.05, dick: 0.05, ueber: 0.03 });
const f = (a, e, y0, y1, bild, col = WS, m = {}) => ({ q: [a, e, y0, y1], bild, tief: 0.08, col, bank: bank(col), ...m }), t = (a, e, y0, y1, bild, col = WS, m = {}) => f(a, e, y0, y1, bild, col, { bank: undefined, ...m });
const q = (l) => l.map((x) => x.q), rand = (B, W, l, col, b = 0.09) => { for (const [a, e, u, h] of q(l)) B.fachwerk(W, [[a - b, a, u - b, h + b], [e, e + b, u - b, h + b], [a, e, u - b, u], [a, e, h, h + b]], col, 0.05); };
const reihe = (l, y0, y1, bild, col, m) => l.map(([a, e]) => f(a, e, y0, y1, bild, col, m));

// ---------- Bücherei, gelbes Haus ----------
let gW, gS, gN;
export const buecherei = {
  name: 'Bücherei Much (gelb)', linden: true,
  umbauen(h) { const b = finde(h, 'Uqeq'); if (!b) return false; gW = seite(b, [395.96, 16.63], [394.87, 24.08]); gS = seite(b, [394.87, 24.08], [402.75, 25.93]); gN = seite(b, [404.73, 17.52], [398.12, 15.94]); return b; },
  bauen(B) {
    const CR = farbe('#efe4c0'), BD = farbe('#f5edd2'), l = gW.l, k = gS.l, GE = farbe('#97907f');
    B.mauer('putz', gW, bisDach(gW, 0, l, -8.6), CR, [f(2.2, 3.1, -4.2, -2.75, 'lf2')]); B.mauer('bruchstein', gW, [0, l, -14, -8.6], STEIN, [], { o: 0.03 });
    B.mauer('putz', gS, bisDach(gS, 0, k, -8.6), CR, [...reihe([[1.3, 2.2], [3.6, 4.5], [6, 6.9]], -4.2, -2.75, 'lf2'), ...reihe([[3.55, 4.55], [5.95, 6.95]], -7.6, -5.8, 'lfs')]);
    B.mauer('bruchstein', gS, [0, k, -14, -8.6], STEIN, [t(2.1, 3.0, -11.75, -9.3, 'ldg', STEIN), f(0.9, 1.5, -10.2, -9.6, 'lgi', STEIN), f(5.3, 5.9, -10.35, -9.9, 'lgi', STEIN)], { o: 0.03 }); B.kasten(gS, 3.7, 4.2, -9.6, -9.25, 0.03, 0.05, WS);
    for (const W of [gW, gS]) for (const y of [-4.85, -4.62]) B.kasten(W, 0, W.l, y, y + 0.1, 0, 0.05, BD);
    B.mauer('putz', gN, bisDach(gN, 0, gN.l, -12), farbe('#ece9e0'), [...reihe([[0.7, 1.6], [2.9, 3.8], [5, 5.9]], -4.2, -2.85, 'lf2'), ...reihe([[0.7, 1.6], [5, 5.9]], -7.4, -6.05, 'lf2'), t(2.8, 3.8, -8.55, -6.4, 'lwt')]);
    B.fallrohr(gS, 0.12, kante(gS, 0.1) - 0.1, 0.14, -11.95, { col: BR });
    // Treppe an der Seite hinauf zur Kirche
    treppe(B, gW, l - 0.1, 0.5, -11.95, -8.5, 0.1, 2.2, -14, GE); const g = (s, y) => gW.E(s, y, 2.1); B.gelaender([g(l - 0.1, -11.85), g(0.5, -8.5)], 0.9, ZI, { stab: 1.2 });
    { const [x, z] = xz(gW, l - 0.6, 3.6), h = B.Hb(x, z); B.strauch(x, h + 1.1, z, 1.1, 1.4, 1.1, '#6f9a3c', { g: 0.28, dichte: 14 }); const [a, c] = xz(gW, l + 1.2, 3.7), i = B.Hb(a, c); B.strauch(a, i + 0.7, c, 0.9, 0.9, 0.9, '#c46fa8', { g: 0.24, dichte: 14 }); }
    for (const [s, c, d] of [[7.6, '#4b6b45', '#3d5a39'], [8.6, '#5b4336', '#463228'], [9.3, '#3a3d3f', '#d8b52c'], [10, '#3a3d3f', '#2b2d2e']]) { const [x, z] = xz(gS, s, 0.8); tonne(B, x, z, B.Hb(x, z), c, d); }
  },
};
// ---------- Bücherei, Fachwerkhaus ----------
let fS, fT, fO, fN;
export const buechereiFachwerk = {
  name: 'Bücherei Much (Fachwerk)', linden: true,
  umbauen(h) { const b = finde(h, 'UqUR'); if (!b) return false; fS = seite(b, [402.75, 25.93], [409.27, 27.47]); fT = seite(b, [409.27, 27.47], [414.3, 25.76]); fO = seite(b, [414.3, 25.76], [415.28, 20.03]); fN = seite(b, [415.28, 20.03], [404.73, 17.52]); return b; },
  bauen(B) {
    const S = fS.l, T = fT.l, O = fO.l, N = fN.l;
    { const o = reihe([[0.8, 1.6], [3.9, 4.75]], -4.45, -3.1, 'lf2'); B.mauer('putz', fS, bisDach(fS, 0, S, -5.5), farbe('#d8cfbf'), o); gitter(B, fS, { y0: -5.5, pfosten: [0.08, 0.7, 1.7, 2.8, 3.8, 4.85, 5.7, S - 0.08], riegel: [-5.42, -5.0, -4.55, -4.0, -3.5, -3.0], frei: q(o), col: HOLZ });
      B.mauer('anstrich', fS, [0, S, -8.6, -5.5], farbe('#e9e6de'), reihe([[0.8, 1.6], [3.9, 4.75]], -7.7, -6.15, 'lfs')); B.mauer('bruchstein', fS, [0, S, -14, -8.6], STEIN, [t(0.4, 1.6, -11.8, -9.6, 'lbr', STEIN), f(4.1, 5.2, -11.6, -10.3, 'lbk', STEIN)], { o: 0.03 }); B.fallrohr(fS, S - 0.1, kante(fS, S) - 0.1, 0.14, -12, { col: BR }); }
    { const o = [f(2.6, 3.5, -4.5, -3.3, 'lf2'), f(2.6, 3.5, -7.3, -5.9, 'lf2')]; B.mauer('putz', fT, bisDach(fT, 0, T, -8), FW, o); gitter(B, fT, { y0: -8, pfosten: [0.09, 1.3, 2.5, 3.6, 4.5, T - 0.09], riegel: [-7.92, -7.4, -6.6, -5.8, -5.3, -4.6, -3.9, -3.2], frei: q(o), streben: [[0.2, -7.9, 1.2, -5.4], [T - 0.2, -7.9, 3.7, -5.4], [0.2, -5.2, 1.2, -3.1], [T - 0.2, -5.2, 3.7, -3.1]], col: HOLZ });
      B.mauer('klinker', fT, [0, T, -14, -8], farbe('#b7a284'), reihe([[1.1, 2], [3.3, 4.2]], -10.7, -9.4, 'lbk', farbe('#b7a284')), { o: 0.03 }); }
    B.mauer('putz', fO, bisDach(fO, 0, O, -8), FW, []); gitter(B, fO, { y0: -8, pfosten: [0.09, 1, 2, 2.9, 3.8, 4.8, O - 0.09], riegel: [-7.92, -7.1, -6.3, -5.4, -4.6, -3.8, -3.0], streben: [[0.2, -7.9, 1.9, -5.5], [O - 0.2, -7.9, 3.9, -5.5], [0.2, -5.3, 1.9, -3], [O - 0.2, -5.3, 3.9, -3]], col: HOLZ }); B.mauer('klinker', fO, [0, O, -14, -8], farbe('#a0654c'), [], { o: 0.03 });
    { const o = [[0.9, 1.7], [2, 2.8], [4.2, 5], [5.3, 6.1], [7.6, 8.4], [8.7, 9.5]].map(([a, e], i) => f(a, e, -4.6, -3.3, i < 2 ? 'lbo' : 'lf2')); B.mauer('putz', fN, bisDach(fN, 0, N, -5.5), FW, o); gitter(B, fN, { y0: -5.5, pfosten: [0.09, 0.8, 1.85, 2.9, 3.6, 4.1, 5.15, 6.2, 6.9, 7.5, 8.55, 9.6, N - 0.09], riegel: [-5.42, -4.7, -4, -3.2], frei: q(o), streben: [[0.15, -5.4, 0.75, -3.2], [N - 0.15, -5.4, 9.7, -3.2]], col: HOLZ });
      B.mauer('putz', fN, [0, N, -12, -5.5], farbe('#b9b5aa'), [...reihe([[0.9, 1.7], [2, 2.8], [4.2, 5], [5.3, 6.1]], -7.6, -6.25, 'lf2'), t(8.1, 9.1, -8.6, -6.4, 'lgr')]); }
    for (const [s, c] of [[1.2, '#6f9a45'], [2.4, '#c46fa8'], [3.6, '#6f9a45']]) { const [x, z] = xz(fT, s, 0.7), h = B.Hb(x, z); B.strauch(x, h + 0.45, z, 0.7, 0.55, 0.5, c, { g: 0.24, dichte: 13 }); }
  },
};
// ---------- Giebel Lindenstraße 16 zur Kirchstraße, zwei Garagen ----------
let l16;
export const linden16giebel = {
  name: 'Lindenstraße 16 Giebel', linden: true,
  umbauen(h) { const b = finde(h, 'UrJd'); if (!b) return false; l16 = seite(b, [425.96, 29.13], [417.11, 27.47]); return b; },
  bauen(B) {
    const L = l16.l, o = [...reihe([[1.4, 2.4], [4, 4.9], [6.7, 7.5]], -8.9, -7.5, 'lf2'), f(3.2, 3.9, -6.1, -5.3, 'lfk'), f(5, 5.7, -6.1, -5.3, 'lfk'), t(2.8, 3.7, -11.7, -10.2, 'lro')];
    B.mauer('putz', l16, bisDach(l16, 0, L, -11.9), farbe('#f0ede4'), o); B.mauer('putz', l16, [0, L, -15, -11.9], farbe('#8f8d86'), [], { o: 0.03 });
    gitter(B, l16, { y0: -11.9, pfosten: [0.09, 1.3, 2.5, 3.85, 5.05, 6.55, 7.65, L - 0.09], riegel: [-11.8, -10.9, -9.75, -9.45, -8.95, -7.4, -6.95, -6.2, -5.2], frei: q(o), streben: [[0.2, -11.8, 1.2, -9.8], [L - 0.2, -11.8, 7.7, -9.8], [0.2, -9.4, 1.2, -7.1], [L - 0.2, -9.4, 7.7, -7.1]], col: HOLZ }); ortbrett(B, l16, HOLZ);
    // Garagen: rotbraunes Blechtor an der vorhandenen, daneben die alte mit Holztor
    const G = wand([424.23, 24.4], [424.23, 20.8]), y = B.Hb(425.2, 22.6); B.tafel(G, 'lme', 0.5, 3.1, y, y + 2.05, 0.05); B.kasten(G, 0.35, 0.5, y, y + 2.15, 0, 0.08, WS); B.kasten(G, 3.1, 3.25, y, y + 2.15, 0, 0.08, WS); B.kasten(G, 0.35, 3.25, y + 2.05, y + 2.2, 0, 0.08, WS);
    const R = [[418.0, 27.3], [423.2, 27.9], [423.5, 25.1], [418.3, 24.6]], h = B.Hb(424.3, 26.5), yt = h + 2.35; R.forEach((p, i) => { const W = wand(p, R[(i + 1) % 4]); B.mauer('putz', W, [0, W.l, h - 2, yt], farbe('#d5d0c4'), i === 1 ? [t(0.3, 2.5, h, h + 2, 'lho', FW)] : []); }); B.stufe(R, yt + 0.12, yt, farbe('#6b665d'), { stoff: 'beton' });
  },
};
// ---------- Lindenstraße 13 (Schiefer zur Straße, Fachwerk zum Hof) ----------
let dS, dO;
export const linden13 = {
  name: 'Lindenstraße 13', linden: true,
  umbauen(h) { const b = finde(h, 'UrSO'); if (!b) return false; dS = seite(b, [376.63, 24.25], [387.76, 27.92], [[0, -0.02], [4.2, -0.02], [4.21, -1.7], [11.72, -1.7]]); dO = seite(b, [387.76, 27.92], [392.85, 13.96]); return b; },
  bauen(B) {
    const S = dS.l, O = dO.l, GN = farbe('#2f6a5c'), a = [[1, 1.9], [2.7, 3.6]], c = [[4.75, 5.65], [6.6, 7.5], [8.4, 9.3], [10.1, 11]];
    const w = (l) => [...reihe(l, -9.1, -7.65, 'lfs'), ...reihe(l, -6.45, -4.95, 'lfs'), ...reihe(l, -3.75, -2.35, 'lfs')];
    B.mauer('schiefer', dS, [0, 4.2, -9.6, -0.02], SCH, w(a), { o: 0.04 }); B.mauer('schiefer', dS, [4.2, S, -9.6, -1.7], SCH, w(c), { o: 0.04 }); B.kasten(dS, 0, S, -9.68, -9.58, 0, 0.1, farbe('#4c5156'));
    B.mauer('bruchstein', dS, [0, S, -14.5, -9.6], STEIN, [t(1, 2.5, -11.7, -9.75, 'ltg', STEIN), t(4.3, 5.1, -11.8, -9.75, 'ldg', STEIN), t(8.2, 10, -12, -10.1, 'ltg', STEIN)]); B.tafel(dS, 'lhy', 10.8, 11.3, -10.55, -10.2, 0.04); B.fallrohr(dS, S - 0.12, -1.75, 0.16, -12, { col: GN });
    const e = [[2.2, 3.3], [5, 6.1], [7.8, 8.9], [10.3, 11.3]], fe = [...reihe(e.filter((_, i) => i !== 2), -10.6, -9.2, 'lfs'), ...reihe(e, -7.6, -6.1, 'lfs'), ...reihe(e, -4.6, -3.2, 'lfs'), t(7.6, 9, -11, -8.85, 'lbr')];
    B.mauer('putz', dO, bisDach(dO, 0, O, -11), farbe('#f2f0ea'), fe); B.mauer('bruchstein', dO, [0, O, -14.5, -11], STEIN, [], { o: 0.05 });
    gitter(B, dO, { y0: -11, pfosten: [0.09, 1.1, 2.1, 3.4, 4.2, 4.9, 6.2, 6.95, 7.5, 9.1, 9.7, 10.2, 11.4, 12.5, 13.6, O - 0.09], riegel: [-10.9, -10.0, -9.05, -8.35, -7.7, -6.8, -5.95, -5.3, -4.7, -3.9, -3.05, -2.2], frei: q(fe), streben: [[0.2, -8.3, 1, -5.4], [0.2, -5.2, 1, -2.2], [0.2, -10.9, 1, -8.5], [O - 0.2, -10.9, 13.7, -8.5], [O - 0.2, -8.3, 13.7, -5.4], [O - 0.2, -5.2, 13.7, -2.2]], col: SW }); ortbrett(B, dO, WS);
    // doppelte Treppe vor der Haustür
    const GE = farbe('#97907f'), hb = B.Hb(...xz(dO, 8.3, 1.4)); B.stufe([[7.5, 0.05], [9.1, 0.05], [9.1, 1.3], [7.5, 1.3]].map((p) => xz(dO, ...p)), -11, -14, GE, { stoff: 'beton' }); if (hb < -11.15) { treppe(B, dO, 6, 7.5, hb, -11.12, 0.05, 1.3, -14, GE); treppe(B, dO, 10.6, 9.1, hb, -11.12, 0.05, 1.3, -14, GE); const g = (s, y) => dO.E(s, y, 1.25); B.gelaender([g(6, hb), g(7.5, -11), g(9.1, -11), g(10.6, hb)], 0.9, farbe('#3a3c3e')); }
  },
};
// ---------- Lindenstraße 10 (Bruchstein mit Bögen) ----------
let zS;
export const linden10 = {
  name: 'Lindenstraße 10', linden: true,
  umbauen(h) { const b = finde(h, 'UrWy'); if (!b) return false; zS = seite(b, [370.64, 19.29], [376.63, 24.25]); return b; },
  bauen(B) {
    const L = zS.l, ST = farbe('#a39a88'), X = [[0.8, 1.8], [2.7, 3.7], [4.6, 5.6], [6.4, 7.3]], bg = [[0.9, 3.1], [3.7, 6], [6.4, 7.3]];
    B.mauer('bruchstein', zS, [0, L, -14.5, -5.95], ST, [...bg.map(([a, e]) => t(a, e, -11.2, -9.1, 'ldu', ST, { tief: 0.9, boden: ST })), ...reihe(X, -8.2, -6.8, 'lfs')], { o: 0.04 });
    for (const [a, e, y] of [...bg.map((v) => [...v, -9.1]), ...X.map((v) => [...v, -6.8])]) { const n = Math.round((e - a) / 0.16); for (let i = 0; i <= n; i++) { const s = a + (e - a) * i / n, r = (i / n - 0.5) * 0.7; B.fachwerk(zS, [{ von: [s, y + 0.02], bis: [s + r * 0.35, y + 0.34], b: 0.13 }], farbe(i % 2 ? '#9b917d' : '#8a806d'), 0.07); } }
    B.mauer('schiefer', zS, bisDach(zS, 0, L, -5.95), SCH, [...reihe(X, -5.3, -3.6, 'lfs'), ...reihe(X, -2.7, -1.1, 'lfs'), ...reihe(X, -0.4, 0.95, 'lfs')], { o: 0.06 }); B.kasten(zS, 0, L, -6.02, -5.92, 0, 0.12, farbe('#4c5156')); B.fallrohr(zS, L - 0.1, kante(zS, L) - 0.1, 0.16, -11.6, { col: farbe('#7b4034') });
  },
};
// ---------- Lindenstraße 8 und 6 ----------
let aP, aS, aV;
export const linden8 = {
  name: 'Lindenstraße 6 und 8', linden: true,
  umbauen(h) { const b = finde(h, 'Ur8V'); if (!b) return false; aP = seite(b, [368.01, 14.73], [367.35, 16.51]); aS = seite(b, [367.35, 16.51], [370.64, 19.29]); aV = seite(b, [363.26, 13.05], [368.01, 14.73]); return b; },
  bauen(B) {
    const o = { o: 0.04 }, H = (W, s) => B.Hb(...xz(W, s, 0.5)), h = H(aP, 1);
    B.mauer('schiefer', aP, bisDach(aP, 0, aP.l, -14), SCH, [t(0.45, 1.5, h + 0.15, h + 2.3, 'lgr'), f(0.5, 1.4, -6.6, -5.2, 'lfs'), f(0.5, 1.4, -3.9, -2.6, 'lfs')], o); B.stufe([[0.3, 0], [1.65, 0], [1.65, 0.5], [0.3, 0.5]].map((p) => xz(aP, ...p)), h + 0.14, h - 0.5, farbe('#a5a197'), { stoff: 'beton' });
    B.mauer('schiefer', aS, bisDach(aS, 0, aS.l, -14), SCH, [f(1.5, 2.4, -9.7, -8, 'lfs'), f(1.5, 2.4, -6.6, -5.2, 'lfs'), f(1.5, 2.4, -3.9, -2.6, 'lfs')], o); for (const [s, y] of [[1.95, -7.3], [1.95, -4.55]]) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; B.fachwerk(aS, [{ von: [s, y], bis: [s + 0.42 * Math.cos(a), y + 0.42 * Math.sin(a)], b: 0.07 }], farbe(i % 2 ? '#8d959c' : '#6d747b'), 0.075); }
    const X = [[1, 1.95], [3.1, 4.05]]; B.mauer('schiefer', aV, bisDach(aV, 0, aV.l, -7.2), SCH, [...reihe(X, -6.6, -5.2, 'lfs'), ...reihe(X, -3.9, -2.6, 'lfs')], o); B.mauer('bruchstein', aV, [0, aV.l, -14, -7.2], STEIN, [f(2.6, 3.6, -9.6, -8.1, 'lgi')], { o: 0.02 }); B.kasten(aV, 0, aV.l, -7.27, -7.18, 0, 0.09, farbe('#4c5156'));
    B.fallrohr(aV, aV.l - 0.15, kante(aV, aV.l) - 0.1, 0.16, H(aV, 4.8), { col: ZI });
    { const N = wand(xz(aS, 0.3, 0.04), xz(aS, 0.3, 0.9)), M = wand(xz(aS, 0.3, 0.9), xz(aS, 0.3, 0.04)); B.kasten(aS, 0.27, 0.33, -7.4, -6.3, 0.04, 1.05, WS); B.tafel(M, 'lee', 0, M.l, -7.3, -6.4, 0.04); B.tafel(N, 'lee', 0, N.l, -7.3, -6.4, 0.04); }
    ['#6b4636/#5a392c', '#3f7046/#2f5936', '#3a3d3f/#2b2d2e', '#3a3d3f/#d8b52c', '#4d7a3d/#3d6330'].forEach((c, i) => { const [x, z] = xz(aV, 0.9 + i * 0.75, 0.6); tonne(B, x, z, B.Hb(x, z), ...c.split('/')); });
  },
};
