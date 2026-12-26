/** Lindenstraße 1 bis 5, Kirchplatz 4 und Kompsgasse 1 nach Svens Bildern vom 26.12.2026. Maße geschätzt, Dächer wie im amtlichen Modell. */
import { farbe, wand, finde, xz, seite, kante, bisDach, ortbrett, treppe } from './much-lindenteile.js?v=4';
import { begraben } from './much-strasse.js?v=3';

const WS = farbe('#eeece5'), STEIN = farbe('#a8926f'), DS = farbe('#6c727b'), ZI = farbe('#8b8f90'), BR = farbe('#4a3228'), KA = farbe('#474c52');
const f = (a, e, y0, y1, bild, col = WS, m = {}) => ({ q: [a, e, y0, y1], bild, tief: 0.08, col, bank: { col, vor: 0.05, dick: 0.05, ueber: 0.03 }, ...m }), t = (a, e, y0, y1, bild, col = WS, m = {}) => f(a, e, y0, y1, bild, col, { bank: undefined, ...m });
const reihe = (l, y0, y1, bild, col, m) => l.map(([a, e]) => f(a, e, y0, y1, bild, col, m));
/** halbrunder Fächer aus Schiefer, Mitte s, Oberkante y */
const faecher = (B, W, s, y, r, o, unten = true) => { for (let k = 0; k < 3; k++) for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10, c = Math.cos(a), d = (unten ? -1 : 1) * Math.sin(a), u = r * (0.36 + 0.22 * k); B.fachwerk(W, [{ von: [s + u * c, y + u * d], bis: [s + (u + r * 0.18) * c, y + (u + r * 0.18) * d], b: 0.1 + 0.03 * k }], farbe((i + k) % 2 ? '#a9b3b4' : '#87908f'), o); } };
const topf = (B, W, s, o, y, col = '#d0343a') => { const [x, z] = xz(W, s, o); B.K.box(x, y, z, 0.34, 0.18, 0.2, W.t[0], W.t[2], farbe('#6a5a4c')); B.strauch(x, y + 0.28, z, 0.2, 0.16, 0.16, '#4f8a3a', { g: 0.16, dichte: 14 }); B.strauch(x, y + 0.34, z, 0.2, 0.14, 0.17, col, { g: 0.12, dichte: 12, kern: false }); };

// ---------- Kirchplatz 4: graues Erdgeschoss, Treppe zur Kirche ----------
let kW, kS, kT, kV, kG;
export const kirchplatz4 = {
  name: 'Kirchplatz 4', linden: true,
  umbauen(h) { const b = finde(h, 'UqaY'); if (!b) return false; kW = seite(b, [356.78, 0.37], [354.39, 6.09]); kT = seite(b, [354.39, 6.09], [356.1, 6.99]); kS = seite(b, [356.1, 6.99], [359.01, 7.86]); kV = seite(b, [359.01, 7.86], [358.54, 9.06]); kG = seite(b, [358.54, 9.06], [363.26, 13.05]); return b; },
  bauen(B) {
    const o = { o: 0.05 }, HG = farbe('#d2d3d2'), G = (W, s, q = 0.5) => B.Hb(...xz(W, s, q)), W = kW, L = W.l, yt = G(W, 3.4);
    B.mauer('schiefer', W, bisDach(W, 0, L, -7.3), DS, [f(3.3, 4.3, -6.7, -5.4, 'lfs'), f(3.3, 4.3, -4.4, -3.1, 'lfs')], o); B.mauer('putz', W, [0, L, -13, -7.3], HG, [t(2.9, 4.0, yt + 0.05, Math.min(-7.4, yt + 2.2), 'lwt')]); ortbrett(B, W, farbe('#8d8a72'));
    B.mauer('schiefer', kS, bisDach(kS, 0, kS.l, -7.3), DS, [f(1.6, 2.3, -6.4, -5.7, 'lfk'), f(1.6, 2.3, -4, -3.3, 'lfk')], o); B.mauer('putz', kS, [0, kS.l, -13, -7.3], HG, []); B.mauer('schiefer', kT, bisDach(kT, 0, kT.l, -7.3), DS, [], o); B.mauer('putz', kT, [0, kT.l, -13, -7.3], HG, []); B.fallrohr(kW, L - 0.12, kante(W, L) - 0.1, 0.16, G(W, L - 0.1), { col: BR });
    B.mauer('schiefer', kV, bisDach(kV, 0, kV.l, -7.2), DS, [], o); B.mauer('bruchstein', kV, [0, kV.l, -13.5, -7.2], STEIN, [], { o: 0.02 });
    const X = [[1.3, 2.2], [3.7, 4.6]]; B.mauer('schiefer', kG, bisDach(kG, 0, kG.l, -7.2), DS, [...reihe(X, -6.7, -5.3, 'lfs'), ...reihe(X, -4.4, -3, 'lfs'), f(2.35, 3.0, -1.7, -0.7, 'lfk'), f(3.15, 3.8, -1.7, -0.7, 'lfk')], o); B.mauer('bruchstein', kG, [0, kG.l, -13.5, -7.2], STEIN, [f(1.0, 1.6, -9, -8.1, 'lgi', STEIN), f(4, 4.7, -9.4, -8, 'lgi', STEIN)], { o: 0.02 }); ortbrett(B, kG, farbe('#8d8a72'));
    for (const X of [kW, kT, kS, kV, kG]) B.kasten(X, 0, X.l, -7.36, -7.26, 0, 0.1, KA);
    for (const [x, z] of [[354.39, 6.09], [356.1, 6.99], [358.54, 9.06]]) B.K.box(x, -7.3, z, 0.1, 4.95, 0.1, W.t[0], W.t[2], KA);
    // Treppe links zur Kirche hinauf, Geländer, roter Hydrant
    const u = G(W, 2.6, 0.7), y1 = Math.max(u + 0.5, B.Hb(...xz(W, -1.2, 0.7))); treppe(B, W, 2.6, -0.6, u, y1, 0.05, 1.4, -13, farbe('#97907f')); B.gelaender([W.E(2.6, u + 0.1, 1.35), W.E(-0.6, y1, 1.35)], 0.9, farbe('#55585a'), { stab: 0.6 });
    { const [x, z] = xz(W, 1.6, 2.2), h = B.Hb(x, z), R = farbe('#c03a3c'); B.K.box(x, h, z, 0.3, 0.12, 0.3, 1, 0, R); B.K.stange([x, h, z], [x, h + 0.95, z], 0.09, R, { n: 8 }); B.K.box(x, h + 0.6, z, 0.36, 0.13, 0.13, 1, 0, R); B.K.box(x, h + 0.93, z, 0.24, 0.12, 0.24, 1, 0, R); }
  },
};
// ---------- Lindenstraße 5: Schiefer, überdachter Hof ----------
let nW, nS, nH;
export const linden5 = {
  name: 'Lindenstraße 5', linden: true,
  umbauen(h) { const b = finde(h, 'Uq2c'); if (!b) return false; { const k = finde(h, 'UqaO'); if (k) begraben(k); } nW = seite(b, [342.67, -9.47], [346.2, 0.99]); nS = seite(b, [346.2, 0.99], [354.91, -1.75]); nH = seite(b, [337.17, -9.2], [342.64, -9.47]); return b; },
  bauen(B) {
    const L = nW.l, G = (W, s, o = 0.6) => B.Hb(...xz(W, s, o)), P = [[1.0, 1.9], [2.05, 2.95], [8.2, 9.1], [9.25, 10.15]], T = (s) => { const h = G(nW, s); return t(s, s + 0.95, h + 0.2, h + 2.35, 'ltt'); };
    B.mauer('schiefer', nW, bisDach(nW, 0, L, -6.4), DS, [...reihe(P, -5.6, -4.2, 'lfs'), ...reihe(P, -3.2, -1.85, 'lfs'), f(5.5, 6.3, -3.4, -2.5, 'lfk')], { o: 0.05 }); B.mauer('bruchstein', nW, [0, L, -13, -6.4], STEIN, [T(3.2), T(7.4), f(1.7, 2.4, -7.9, -7.1, 'lgi'), f(9.4, 10, -7.9, -7.2, 'lgi')]);
    const X = [[1.6, 2.5], [2.7, 3.6], [5.6, 6.5]]; B.mauer('schiefer', nS, bisDach(nS, 0, nS.l, -7.3), DS, [...reihe(X, -6.2, -4.8, 'lfs'), ...reihe(X, -3.4, -2, 'lfs'), f(4.1, 5, 0.2, 1.4, 'lfs')], { o: 0.05 }); B.mauer('bruchstein', nS, [0, nS.l, -13, -7.3], STEIN, []); ortbrett(B, nS, farbe('#8d8a72'));
    B.mauer('schiefer', nH, bisDach(nH, 0, nH.l, -6.0), DS, reihe([[1, 1.9], [3.2, 4.1]], -5.2, -4.0, 'lfs').filter((x) => x.q[3] < Math.min(kante(nH, 0.5), kante(nH, nH.l - 0.5)) - 0.1), { o: 0.05 }); { const h = G(nH, 4); B.mauer('putz', nH, [0, nH.l, -12, -6.0], farbe('#c9cac8'), [t(3.8, 4.7, h + 0.1, h + 2.1, 'ldg'), f(2.6, 3.1, h + 1.1, h + 1.9, 'lfk')]); }
    // Vordach aus dunklem Holz
    const V = [[336.2, -5.3], [345.75, 0.6], [342.6, -9.4], [337.1, -9.1]], H1 = farbe('#8a6350'), D = farbe('#3a2a24'); V.forEach((p, i) => { if (i === 1 || i === 2) return; const X = wand(p, V[(i + 1) % 4]); B.kasten(X, 0, X.l, -6.6, -5.95, -0.1, 0.02, H1); for (const y of [-6.4, -6.2]) B.kasten(X, 0, X.l, y, y + 0.012, 0.02, 0.024, farbe('#5c3f33')); B.kasten(X, -0.05, X.l + 0.05, -5.97, -5.87, -0.15, 0.08, farbe('#6b665d')); });
    B.stufe(V, -5.95, -6.05, farbe('#5d5a55'), { stoff: 'beton' });
    { const X = wand(V[0], V[1]); for (const s of [0.25, 3.8, 7.6, X.l - 0.5]) { const [x, z] = xz(X, s, -0.25), h = B.Hb(x, z); B.K.box(x, h, z, 0.24, -6.5 - h, 0.24, X.t[0], X.t[2], D); B.K.hindKreis(x, z, 0.16, h, -6.5, 1); } for (const s of [2, 5, 8]) B.K.balken(X.E(s, -6.15, -0.1), [X.E(s, 0, -4)[0], -6.15, X.E(s, 0, -4)[2]], 0.14, 0.2, D); }
    // Bank und Kübel zwischen den Türen
    { const s = 5.6, h = G(nW, s, 0.4), Q = farbe('#8a4f2c'); B.kasten(nW, s - 0.8, s + 0.8, h + 0.42, h + 0.47, 0.12, 0.55, Q); for (const y of [0.6, 0.74, 0.88]) B.kasten(nW, s - 0.8, s + 0.8, h + y, h + y + 0.08, 0.1, 0.14, Q); for (const a of [-0.78, 0.7]) B.kasten(nW, s + a, s + a + 0.08, h, h + 0.95, 0.1, 0.55, Q);
      for (const q of [6.9, 8.75]) { const y = G(nW, q, 0.35), [x, z] = xz(nW, q, 0.35); B.K.box(x, y, z, 0.34, 0.75, 0.34, nW.t[0], nW.t[2], farbe('#4a4e53')); B.strauch(x, y + 1.05, z, 0.26, 0.32, 0.26, '#3f7a38', { g: 0.18, dichte: 16 }); } }
    B.fallrohr(nW, L - 0.12, kante(nW, L) - 0.1, 0.16, -6, { col: ZI });
  },
};
// ---------- Scheune mit hellblauen Brettern ----------
let sS, sO, sW;
export const blauscheune = {
  name: 'Blaue Scheune Lindenstraße', linden: true,
  umbauen(h) { const b = finde(h, 'Uq1U'); if (!b) return false; sS = seite(b, [332.48, -7.17], [335.86, -5.15]); sO = seite(b, [335.86, -5.15], [337.02, -9.19]); sW = seite(b, [333.13, -8.99], [332.48, -7.17]); return b; },
  bauen(B) { const BL = farbe('#a4b9c6'), FU = farbe('#7f95a3'); for (const W of [sS, sO, sW]) { const h = B.Hb(...xz(W, W.l / 2, 0.5)) + 0.8; B.mauer('putz', W, bisDach(W, 0, W.l, h), BL, []); for (let s = 0.17; s < W.l - 0.05; s += 0.17) B.kasten(W, s, s + 0.018, h, kante(W, s) - 0.03, 0, 0.012, FU); B.mauer('bruchstein', W, [0, W.l, -13, h], STEIN, [], { o: 0.05 }); } },
};
// ---------- Kompsgasse 1: weiße Ecken, Schiefer mit Fächern ----------
let mW, mS;
export const kompsgasse1 = {
  name: 'Kompsgasse 1', linden: true,
  umbauen(h) { const b = finde(h, 'UqBq'); if (!b) return false; mW = seite(b, [328.89, -19.17], [325.23, -12.64]); mS = seite(b, [325.23, -12.64], [332.92, -8.39]); return b; },
  bauen(B) {
    const W = mW, S = mS, a = W.l, c = S.l, D = farbe('#4a4e52');
    const w1 = [[0.35, 0.95], [1.55, 2.35], [2.95, 4.05], [5.35, 6.9]], w2 = [[0.5, 1.9], [3.0, 3.8], [4.7, 5.5], [7.2, 8.0]];
    for (const [X, w, L] of [[W, w1, a], [S, w2, c]]) {
      B.mauer('putz', X, bisDach(X, 0, L, -6.7), farbe('#f0efeb'), [...w.map(([s, e]) => f(s, e, -4.4, -3.0, 'lfg', D)), ...w.map(([s, e]) => f(s, e, -6.6, -5.15, e - s > 0.7 ? 'lro' : 'lfg', D))]);
      B.mauer('klinker', X, [-0.14, L + 0.14, -12, -6.7], farbe('#a39478'), X === S ? [[0.9, 1.9], [3.4, 4.4], [5.9, 6.9]].map(([s, e]) => f(s, e, -8.35, -7.65, 'lgi', STEIN)) : [], { o: 0.14 }); B.kasten(X, -0.1, L + 0.1, -6.75, -6.65, 0, 0.22, D);
      const [s0, s1] = X === W ? [1.2, 4.75] : [2.35, 6.4], fr = [...w.filter(([s]) => s > s0 && s < s1)].flatMap(([s, e]) => [[s, e, -4.4, -3.0], [s, e, -6.6, -5.15]]), top = Math.min(kante(X, s0), kante(X, s1)) - 0.02;
      B.flaeche('schiefer', X, [[s0, -6.65], [s1, -6.65], [s1, top], [s0, top]], { o: 0.06, col: DS, loch: fr.map(([s, e, u, h]) => [[s, u], [e, u], [e, h], [s, h]]) }); for (const [s, e] of w.filter(([s]) => s > s0 && s < s1)) faecher(B, X, (s + e) / 2, -4.46, 0.55, 0.085);
      for (const [s, e] of w) topf(B, X, (s + e) / 2, 0.14, -6.64);
    }
    { const Y = [[0, -2.0], [a, -2.0], ...W.oben.slice().reverse()]; B.flaeche('schiefer', W, Y, { o: 0.07, col: DS }); B.mauer('putz', W, [0.01, 0.02, -2.01, -2], WS, []); B.kasten(W, 3.55, 4.05, -1.1, -0.35, 0.05, 0.085, farbe('#2b2f33')); ortbrett(B, W, WS); }
    B.rinne(S.E(0, kante(S, 0), 0.3), S.E(c, kante(S, c), 0.3), 0.07, ZI);
    // Straßenschild und Sackgasse an der Ecke
    { const [x, z] = xz(S, 0.6, 0.75), h = B.Hb(x, z); B.K.stange([x, h, z], [x, h + 2.75, z], 0.03, ZI, { n: 8 }); const R = wand([x - S.t[0] * 0.45, z - S.t[2] * 0.45], [x + S.t[0] * 0.45, z + S.t[2] * 0.45]); B.tafel(R, 'lko', 0, 0.9, h + 2.5, h + 2.7, 0.04); B.tafel(R, 'lsk', 0.23, 0.68, h + 1.95, h + 2.4, 0.04); B.K.hindKreis(x, z, 0.05, h, h + 2.7, 1); }
  },
};
// ---------- Haus mit den roten Toren ----------
let rS;
export const rotetore = {
  name: 'Lindenstraße, rote Tore', linden: true,
  umbauen(h) { const b = finde(h, 'UqMJ'); if (!b) return false; rS = seite(b, [313.32, -17.29], [320.77, -14.41]); return b; },
  bauen(B) {
    const L = rS.l, BL = farbe('#a9cfe2'), g = (s) => B.Hb(...xz(rS, s, 0.5)) + 0.03;
    B.mauer('schiefer', rS, bisDach(rS, 0, L, -6.2), farbe('#5c6269'), [...reihe([[1.6, 2.5], [3.35, 4.26], [5.2, 6.15]], -5.2, -3.5, 'lf1'), f(3.7, 4.4, -1.4, -0.2, 'lf1')], { o: 0.06 }); faecher(B, rS, 4.05, -1.5, 0.75, 0.085); ortbrett(B, rS, KA);
    B.mauer('bruchstein', rS, [0, L, -12, -6.2], BL, [t(1.15, 3.5, g(2.3), -6.4, 'lrt', BL), t(4.4, 6.4, g(5.4), -6.4, 'lrt', BL)]); B.kasten(rS, 0, L, -6.27, -6.17, 0, 0.12, KA); for (const s of [1.9, 3.7, 5.6]) topf(B, rS, s + 0.1, 0.12, -5.2, '#d9502f');
  },
};
