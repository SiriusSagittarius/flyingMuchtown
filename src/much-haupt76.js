/**
 * Hauptstraße 76: cremeweißes Mehrfamilienhaus mit verglastem Treppenhaus, blaugrauem Sockel, Rasen und Gitterzaun am Kreisel, nach Svens
 * Street-View-Bildern vom 24.12.2026. Straßenseite und Kellerseite im Osten sind aus den Bildern gemessen, Dachfenster und Kamine aus dem Luftbild;
 * die Westwand ist im Fotomodell glatt ohne Fenster, die Rückseite bleibt, wie sie war.
 * Wandrahmen F: Straßenseite, s läuft von Osten nach Westen; O und W: Giebel.
 */
import { farbe, dunkler, wand, prismen, finde, xz, linieWeg, ohneGaube, begraben, teile } from './much-strasse.js?v=3';
import { garten } from './much-garten.js?v=3';

const F = wand([-225.16, -56.34], [-243.97, -50.08]), O = wand([-221.34, -44.98], [-225.16, -56.34]), W = wand([-243.97, -50.08], [-240.16, -38.71]);
const CREME = farbe('#f7f1e1'), RAHMEN = farbe('#f5f5f3').multiplyScalar(1.1), SOCKEL = farbe('#a7adbf'), DACH = farbe('#957c6d'), HOLZ = farbe('#4a3f39'), ZINK = farbe('#8b959a'), ANTH = '#3d444b';
const FO = -6.0, DY = (o) => 30.38 - 0.547 * Math.abs(o - FO), L = F.l;

export default {
  name: 'Hauptstraße 76', west: true,
  felder: { h7_1: [1.9, 1.3, 80], h7_2: [1.4, 1.3, 80], h7_3: [0.85, 0.95, 80], h7_k: [1.25, 0.8, 70], h7_s: [1.77, 3.4, 80], h7_t: [1.93, 2.03, 100], h7_kt: [0.95, 1.15, 60] },
  malen(feld) {
    const WS = '#f4f4f2', N = (n, o) => feld(n, (p, b, h) => p.fenster(0, 0, b, h, { f: WS, d: 0.08, glas: ['#66747a', '#2e363b'], ...o })), gard = (p, x, y, b, h) => { for (let k = 0; k < b; k += 0.07) p.R(x + k, y, 0.045, h, 'rgba(216,222,216,0.42)'); };
    feld('h7_1', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.08, fl: 2, glas: ['#66747a', '#2e363b'] }); gard(p, 1.0, 0.5, 0.8, h - 0.6); gard(p, 0.1, 0.75, 0.8, h - 0.85); p.R(0.1, 0.1, 0.8, 0.12, 'rgba(230,232,228,0.4)'); });
    feld('h7_2', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.08, fl: 2, glas: ['#5f6d73', '#2a3236'] }); p.V([[0.1, 0.1], [0.6, 0.1], [0.1, 0.95]], 'rgba(226,230,226,0.45)'); p.V([[1.3, 0.1], [0.8, 0.1], [1.3, 0.95]], 'rgba(226,230,226,0.45)'); }); N('h7_3', {}); N('h7_k', { d: 0.1, fl: 2, glas: ['#4b565b', '#23292d'] });
    feld('h7_kt', (p, b, h) => { p.R(0, 0, b, h, WS); p.R(0.08, 0.08, 0.5, h - 0.1, '#e9eae7'); p.R(0.56, 0.08, 0.31, h - 0.12, '#2a3034'); });
    feld('h7_s', (p, b, h) => { p.R(0, 0, b, h, WS); const g = (x, y, bb, hh) => { p.glas(x, y, bb, hh, '#6f7b76', '#4a554f'); for (let k = 0.04; k < bb; k += 0.12) p.R(x + k, y + hh * 0.3, 0.035, hh * 0.7, 'rgba(180,190,180,0.16)'); }; for (const x of [0.06, 0.93]) { g(x, 0.12, 0.78, 0.56); g(x, 1.14, 0.78, 0.98); g(x, 2.24, 0.78, 1.06); } p.R(0.05, 2.72, b - 0.1, 0.03, '#a9afb1'); p.L([[0.42, 2.74], [0.52, 3.28]], 0.012, '#9fa5a7'); p.L([[1.3, 2.74], [1.5, 3.28]], 0.012, '#9fa5a7'); });
    feld('h7_t', (p, b, h) => {
      p.R(0, 0, b, h, WS); for (const [x, y, w, t] of [[0.09, 0.13, 0.66, 0.5], [0.09, 0.74, 0.66, 0.66], [0.09, 1.5, 0.66, 0.44], [0.98, 0.06, 0.86, 0.56], [0.98, 1.52, 0.86, 0.44]]) { p.glas(x, y, w, t, '#4d5a50', '#39443b'); for (let k = 0.05; k < w; k += 0.11) p.R(x + k, y, 0.03, t, 'rgba(170,180,160,0.16)'); }
      p.R(0.98, 0.7, 0.86, 0.75, '#fafaf8'); p.T('76', 1.24, 1.08, 0.24, 0.37, '#6b7479', '700 {}px Arial, Helvetica, sans-serif'); for (let k = 0; k < 7; k++) { p.R(1.54, 0.75 + k * 0.1, 0.27, 0.012, '#9aa0a2'); p.R(1.6, 0.79 + k * 0.1, 0.12, 0.012, '#c3c7c8'); } p.R(0.82, 0.05, 0.02, h, 'rgba(60,64,64,0.55)'); p.R(0.78, 0.98, 0.03, 0.26, '#7f8587'); p.R(0.3, 0.06, 0.2, 0.03, '#5b6062');
    });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'Zr00003N'); if (!b) return false;
    linieWeg(b, F.a, F.b); linieWeg(b, O.a, O.b); linieWeg(b, W.a, W.b); begraben(b, (q) => q.length <= 4 && q.every(([x, z]) => { const [s, o] = F.lage(x, z); return s > 8.8 && s < 11.1 && o > -0.9; }));
    b.r = []; ohneGaube(gauben, b); b.k = prismen(F, 0, L, [0, 27.1], [FO, 30.38], [-11.99, 27.1]); return b;
  },
  bauen(B) {
    const { K } = B, T = teile(B), V = garten(B), Hb = B.Hb, P = (s, o, y) => F.E(s, y, o), X = (s, o) => xz(F, s, o), art = { tief: 0.15, col: CREME, rand: RAHMEN, b: 0.05, bank: RAHMEN, vor: 0.09 }, f = (a, e, y0, y1, bild) => T.f(a, e, y0, y1, bild, art), SY = 21.05;
    // ---------- Straßenseite: zwei Geschosse, Kellerfenster, Treppenhaus ----------
    const breit = [[1.78, 3.69, 'h7_1'], [6.56, 7.94, 'h7_2'], [11.9, 13.29, 'h7_2'], [16.1, 18.0, 'h7_1']], klein = [[4.83, 5.68], [14.14, 14.98]], keller = [[1.67, 2.9, 20.07, 20.85], [6.55, 7.9, 20.07, 20.85], [11.9, 12.84, 20.35, 20.95]];
    B.mauer('putz', F, [[0, 18.6], [L, 18.6], [L, 27.04], [0, 27.04]], CREME, [...breit.flatMap(([a, e, n]) => [f(a, e, 24.93, 26.22, n), f(a, e, 22.15, 23.46, n)]), ...klein.flatMap(([a, e]) => [f(a, e, 25.26, 26.22, 'h7_3'), f(a, e, 22.5, 23.46, 'h7_3')]), ...keller.map(([a, e, u, h]) => T.f(a, e, u, h, 'h7_k', { tief: 0.22, col: RAHMEN, rand: RAHMEN, b: 0.06 })),
      { q: [8.97, 10.76, 22.86, 26.28], bild: 'h7_s', tief: 0.1, col: RAHMEN }, { q: [8.97, 10.9, 20.3, 22.35], bild: 'h7_t', tief: 0.12, col: RAHMEN }]);
    { let s = 0; for (const [a, e, u, h] of [...keller, [8.95, 10.92, 18, 22]].sort((p, q) => p[0] - q[0])) { B.kasten(F, s, a - 0.07, 18.6, SY, 0, 0.012, SOCKEL); if (u > 19) { B.kasten(F, a - 0.07, e + 0.07, 18.6, u - 0.07, 0, 0.012, SOCKEL); B.kasten(F, a - 0.07, e + 0.07, h + 0.07, SY, 0, 0.012, SOCKEL); } s = e + 0.07; } B.kasten(F, s, L, 18.6, SY, 0, 0.012, SOCKEL); }
    for (const s of [8.95, 10.92]) B.kasten(F, s - 0.05, s + 0.05, 20.2, 26.3, 0, 0.04, RAHMEN); B.kasten(F, 8.92, 10.95, 22.68, 22.86, 0, 0.07, RAHMEN); B.kasten(F, 8.92, 10.95, 22.36, 22.44, 0, 0.05, RAHMEN);
    // Glasvordach, Leuchte, grüne Stufe
    { const y = 22.52, a = 8.92, e = 11.2; B.S.glas.quad(P(a, 0.02, y + 0.09), P(e, 0.02, y + 0.09), P(e, 0.95, y), P(a, 0.95, y), [0, 1, 0], farbe('#cfe0de').multiplyScalar(1.5)); K.balken(P(a, 0.95, y), P(e, 0.95, y), 0.03, 0.035, farbe('#cfd4d4')); for (const s of [9.35, 10.75]) { K.balken(P(s, 0, y + 0.06), P(s, 0.95, y - 0.02), 0.03, 0.03, farbe('#cfd4d4')); K.stange(P(s, 0.03, y + 0.62), P(s, 0.8, y + 0.03), 0.009, farbe('#b9bfc0'), { n: 5 }); } }
    B.kasten(F, 8.36, 8.62, 21.9, 22.2, 0, 0.13, farbe('#d9cf9f')); B.kasten(F, 8.45, 8.52, 21.93, 22.17, 0.13, 0.136, farbe('#8d866a')); B.stufe([X(8.97, 0), X(8.97, 0.34), X(10.95, 0.34), X(10.95, 0)], 20.27, 19.4, farbe('#4f8f5d'), { oben: farbe('#5da06b') }); K._ring([X(8.97, 0), X(8.97, 0.34), X(10.95, 0.34), X(10.95, 0)], 19.4, 20.27, 1); B.boden('asphalt', [X(9.45, 0.36), X(9.45, 0.95), X(10.35, 0.95), X(10.35, 0.36)], { lift: 0.06, col: farbe('#3c3e42') });
    // ---------- Giebel ----------
    const g = (Y) => [[0, 18.4], [Y.l, 18.4], [Y.l, 27.06], [Y.l / 2, 30.3], [0, 27.06]];
    B.mauer('putz', O, g(O), CREME, [T.f(5.2, 6.8, 27.35, 28.6, 'h7_2', art), T.f(6.6, 7.5, 19.95, 21.0, 'h7_kt', { tief: 0.18, col: RAHMEN }), T.f(4.7, 5.35, 20.2, 20.95, 'h7_k', { tief: 0.18, col: RAHMEN })]); B.mauer('putz', W, g(W), CREME); B.kasten(W, 0, W.l, 18.4, SY, 0, 0.012, SOCKEL);
    for (const [a, e, u, h] of [[0, 4.7, 18.4, SY], [4.7, 5.35, 18.4, 20.2], [4.7, 5.35, 20.95, SY], [5.35, 6.6, 18.4, SY], [6.6, 7.5, 18.4, 19.95], [6.6, 7.5, 21.0, SY], [7.5, O.l, 18.4, SY]]) B.kasten(O, a, e, u, h, 0, 0.012, SOCKEL);
    for (const s of [7.6, 11.6]) { B.kasten(O, s - 0.13, s + 0.13, 21.45, 21.75, 0, 0.13, farbe('#d9cf9f')); B.kasten(O, s - 0.04, s + 0.04, 21.48, 21.72, 0.13, 0.136, farbe('#8d866a')); } for (const s of [6.4, 7.35]) K.zug([O.E(s, 22.7, 0), O.E(s - 0.85, 22.05, 0.85), O.E(s, 22.02, 0.03)], 0.012, farbe('#7f8688'), { n: 5 }); K.stange(O.E(5.2, 22.05, 0.85), O.E(7.7, 22.05, 0.85), 0.012, farbe('#7f8688'), { n: 5 });
    // ---------- Dach ----------
    const D0 = -0.6, D1 = L + 0.6, vo = 0.78, hi = -12.75; B.satteldach(F, { s0: D0, s1: D1, vorn: [vo, DY(vo)], first: [FO, 30.38], hinten: [hi, DY(hi)], col: DACH, unten: HOLZ, ort: [HOLZ, HOLZ], brett: 0.24, rinnen: ZINK });
    B.kasten(F, D0 + 0.03, D1 - 0.03, DY(vo) - 0.2, DY(vo) - 0.03, vo - 0.06, vo - 0.02, HOLZ); for (let s = -0.35; s < L + 0.5; s += 0.8) K.balken(P(s, 0, DY(0) - 0.16), P(s, vo - 0.04, DY(vo - 0.04) - 0.17), 0.09, 0.15, HOLZ); for (const o of [-0.1, -3, FO, -9, -11.9]) { K.balken(F.E(D0 + 0.05, DY(o) - 0.22, o), F.E(0, DY(o) - 0.22, o), 0.13, 0.17, HOLZ); K.balken(F.E(L, DY(o) - 0.22, o), F.E(D1 - 0.05, DY(o) - 0.22, o), 0.13, 0.17, HOLZ); }
    const df = (x, z, b, h, glas = '#a9c0cc') => { const [s, o] = F.lage(x, z), d = h * 0.877 / 2, v = o > FO ? 1 : -1, q = (a, c) => P(s + a, o + c * v, DY(o + c * v) + 0.03); B.dachfenster(v > 0 ? [q(-b / 2, d), q(b / 2, d), q(b / 2, -d), q(-b / 2, -d)] : [q(b / 2, d), q(-b / 2, d), q(-b / 2, -d), q(b / 2, -d)], farbe('#c9cdcd'), farbe(glas)); };
    df(-240.6, -48.2, 1.05, 1.2); df(-236.1, -49.9, 0.55, 0.85, '#8fa0a9'); df(-231.1, -51.4, 1.05, 1.2); df(-227.4, -52.6, 1.05, 1.2); for (const [x, z] of [[-230.9, -44.95], [-228.45, -45.65], [-235.0, -43.45]]) df(x, z, 1.1, 1.25, '#dfe6e8'); for (const [x, z] of [[-225.55, -46.3], [-224.45, -46.65], [-239.0, -41.9], [-237.9, -42.3]]) df(x, z, 1.0, 2.3, '#dfe6e8');
    for (const [x, z] of [[-238.72, -49.27], [-229.62, -51.78]]) { const o = F.lage(x, z)[1]; B.kamin(x, z, [F.t[0], F.t[2]], 0.92, 0.92, DY(o) - 0.7, DY(o) + 1.1, { stoff: 'schiefer', col: farbe('#7a7f87'), kappe: farbe('#c4c2bb') }); K.stange([x, DY(o) + 1.15, z], [x, DY(o) + 1.4, z], 0.13, farbe('#8a5a48'), { n: 9 }); }
    K.stange([-233.6, DY(F.lage(-233.6, -45.9)[1]) - 0.1, -45.9], [-233.6, DY(F.lage(-233.6, -45.9)[1]) + 0.55, -45.9], 0.07, farbe('#6b5a50'), { n: 8 }); K.stange([-238.0, 29.7, -47.2], [-238.0, 30.9, -47.2], 0.02, farbe('#7f8688'), { n: 5 });
    for (const s of [0.5, 19.35]) B.fallrohr(F, s, DY(vo) + 0.02, vo + 0.06, 19.6, { col: ZINK });

    // ======================= Rasen, Weg, Zaun, Hecke =======================
    const GR = '#82ab45'; V.rasen([[-225.35, -61.0], [-228.75, -61.1], [-229.72, -59.45], [-232.6, -56.05], [-231.6, -55.25], [-226.35, -57.0], [-225.3, -58.9]], GR, 0.03); V.rasen([[-232.45, -60.95], [-234.0, -61.12], [-236.5, -61.05], [-239.0, -60.75], [-241.3, -60.15], [-243.6, -59.62], [-246.0, -58.72], [-248.35, -57.15], [-249.3, -55.6], [-247.2, -49.4], [-244.0, -50.5], X(L, 0.4), X(10.95, 0.4), [-235.75, -53.6], [-235.0, -55.75], [-233.45, -59.6]], GR, 0.03);
    B.boden('asphalt', [[-229.0, -61.38], [-231.7, -61.33], [-232.4, -60.95], [-233.45, -59.6], [-235.0, -55.75], [-235.8, -53.6], X(8.9, 0.35), X(0.1, 0.35), X(0.0, 1.05), [-226.35, -57.0], [-231.6, -55.25], [-232.6, -56.05], [-229.72, -59.45]], { lift: 0.04, col: farbe('#707175') });
    V.kies([X(0.05, 0.02), X(8.9, 0.02), X(8.9, 0.34), X(0.05, 0.34)], '#e2dfd6', 0.05); V.kies([X(11.0, 0.02), X(L, 0.02), X(L, 0.38), X(11.0, 0.38)], '#e2dfd6', 0.05);
    const Z = [[-231.55, -61.2], [-234.0, -61.25], [-236.5, -61.18], [-239.0, -60.88], [-241.35, -60.27], [-243.6, -59.77], [-246.0, -58.86], [-248.35, -57.3]]; V.bord(Z, { h: 0.1, d: 0.17, l: 1.0, c: ['#77776c', '#6d6f5c', '#84827a'] }); V.gitter(Z, 1.18, ANTH, { y: (x, z) => Hb(x, z) + 0.1, abstand: 2.6 });
    V.bord([[-225.4, -61.05], [-228.85, -61.2]], { h: 0.03, d: 0.1, l: 1.0, c: ['#8f8e84', '#99978d'] });
    { const [x, z] = [-230.35, -57.2], y = Hb(x, z); for (const [a, c, h, q] of [[0, 0, 1.35, 1.05], [-0.65, 0.2, 1.0, 0.8], [0.7, -0.15, 1.05, 0.85], [0.1, 0.4, 1.85, 0.6]]) B.strauch(x + a, y + h, z + c, q, h * 0.6 + 0.12, q * 0.9, ['#4d7038', '#567a3d'][(h * 10 | 0) % 2], { g: 0.22, dichte: 26, unten: -0.95, ballen: 8 }); K.hindKreis(x, z, 0.9, y - 0.3, y + 2.2, 0.8); }
    { const [x, z] = [-244.35, -54.5], y = Hb(x, z); K.zug([[x, y - 0.1, z], [x + 0.08, y + 0.9, z]], 0.09, farbe('#5d5145'), { n: 7 }); for (const [a, c, h, q] of [[0, 0, 1.5, 1.15], [-0.6, 0.3, 1.2, 0.85], [0.65, -0.25, 1.25, 0.9]]) B.strauch(x + a, y + h, z + c, q, q * 0.68, q, '#5b8a3c', { g: 0.22, dichte: 28, unten: -0.8, ballen: 8 }); K.hindKreis(x, z, 0.5, y - 0.3, y + 2.1, 0.8); }
    for (const [s, o, h] of [[16.6, 0.72, 1.45], [17.4, 0.72, 1.5]]) { const [x, z] = X(s, o), y = Hb(x, z); for (let k = 0; k < 4; k++) B.strauch(x, y + 0.25 + k * h / 4.2, z, 0.3 - k * 0.055, 0.32, 0.3 - k * 0.055, '#5f7a45', { g: 0.13, dichte: 46, unten: -0.9, ballen: 5 }); K.hindKreis(x, z, 0.25, y - 0.2, y + h, 0.8); } V.staude(...X(15.75, 0.75), 0.24, 0.4, '#7f9a4c', '#b0653f', { viel: 14 });
    // Thujahecke nach hinten, Stromkasten am Zaunende
    { const H = [[-249.55, -55.2], [-247.4, -49.1], [-243.95, -40.3]]; for (let i = 0; i < 2; i++) { const a = H[i], b = H[i + 1], y = (t) => Hb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); B.hecke(a, b, 0.95, (t) => y(t) - 0.1, (t) => y(t) + 1.85, '#7da243', { g: 0.18, dichte: 34 }); } }
    { const [x, z] = [-249.45, -56.85], y = Hb(x, z), t = [-0.88, 0.47], BE = farbe('#b3b1a3'); K.box(x, y - 0.2, z, 0.98, 0.28, 0.42, ...t, farbe('#8d8b82')); K.box(x, y + 0.08, z, 0.92, 1.42, 0.36, ...t, BE); K.box(x, y + 1.5, z, 1.0, 0.07, 0.44, ...t, farbe('#a3a194')); const q = B.wand([x + 0.46 * 0.88 - 0.2 * 0.47, z - 0.46 * 0.47 - 0.2 * 0.88], [x - 0.46 * 0.88 - 0.2 * 0.47, z + 0.46 * 0.47 - 0.2 * 0.88]); B.kasten(q, 0.44, 0.48, y + 0.7, y + 0.95, -0.02, 0.012, farbe('#33363a')); B.kasten(q, 0.455, 0.465, y + 0.12, y + 1.48, -0.02, 0.004, farbe('#8b897c')); K._ring([[x - 0.45, z - 0.3], [x + 0.45, z - 0.3], [x + 0.45, z + 0.3], [x - 0.45, z + 0.3]], y - 0.2, y + 1.55, 1); }
    { const [x, z] = X(11.25, 0.3), y = Hb(x, z) + 0.35; K.zug(Array.from({ length: 15 }, (_, i) => { const w = i / 14 * Math.PI * 2; return [x + F.t[0] * Math.cos(w) * 0.24, y + Math.sin(w) * 0.24, z + F.t[2] * Math.cos(w) * 0.24]; }), 0.014, farbe('#c9583c'), { n: 5 }); }
  },
};
