/**
 * Hauptstraße 72: rotbraunes Klinkerhaus mit Schiefergaube, Vordach, Vorgarten hinter der niedrigen grauen Mauer und drei Garagen daneben, nach Svens
 * Street-View-Bildern vom 24.12.2026. Vorderseite, Ostgiebel und Garagen sind aus den Bildern gemessen, die Rückseite aus dem 3D-Fotomodell; der Westgiebel
 * steckt überall hinter dem Baum, seine Fenster sind geraten.
 * Wandrahmen F: Straßenseite, s läuft von Osten nach Westen; O und W: Giebel, R: Rückseite, G: Garagen.
 */
import { farbe, dunkler, wand, prismen, finde, xz, begraben, linieWeg, ohneGaube, teile } from './much-strasse.js?v=3';
import { garten } from './much-garten.js?v=3';
import { tonne } from './much-adamsweg.js?v=4';

const F = wand([-155.73, -52.75], [-169.44, -53.57]), O = wand([-156.33, -41.87], [-155.73, -52.75]), W = wand([-169.44, -53.57], [-170.17, -42.66]), R = wand([-170.17, -42.66], [-156.33, -41.87]), G = wand([-171.77, -49.25], [-180.99, -49.79]);
const STEIN = farbe('#8c7768'), RAHMEN = farbe('#f3f2ee').multiplyScalar(1.08), BANK = farbe('#6d564c'), DACH = farbe('#82766f'), HOLZ = farbe('#463a35'), ZINK = farbe('#8b9499'), MAUER = farbe('#85858b'), KAPPE = farbe('#7b7c84'), DUNKEL = farbe('#3b3f43');
const FO = -5.45, DY = (o) => 25.76 - 0.567 * Math.abs(o - FO), L = F.l;

export default {
  name: 'Hauptstraße 72', west: true,
  felder: { h2_1: [1.05, 1.12, 90], h2_s: [0.5, 1.12, 90], h2_h: [1.45, 1.12, 80], h2_z: [1.3, 1.14, 80], h2_t: [1.67, 2.13, 100], h2_d: [1.7, 0.95, 80], h2_g: [2.6, 2.04, 70], h2_o3: [2.75, 1.8, 70], h2_o2: [1.8, 1.25, 70], h2_k: [0.75, 0.45, 60], h2_log: [4.3, 2.35, 45], h2_r4: [3.6, 1.15, 50], h2_b: [0.95, 2.15, 40] },
  malen(feld) {
    const WS = '#f2f1ed', lade = (p, x, y, b, h, f = '#c9cac7') => { p.R(x, y, b, h, f); for (let k = y; k < y + h - 0.02; k += 0.05) p.R(x, k + 0.038, b, 0.012, 'rgba(70,72,74,0.4)'); };
    const N = (n, o) => feld(n, (p, b, h) => p.fenster(0, 0, b, h, { f: WS, d: 0.07, glas: ['#5f6a68', '#2b3230'], ...o }));
    N('h2_1', {}); N('h2_s', { d: 0.06 }); N('h2_d', { fl: 2, stoff: 'halb', glas: ['#8d979b', '#4d565a'] }); N('h2_k', { d: 0.05 }); N('h2_r4', { fl: 4, stoff: 'halb', glas: ['#7f8a8f', '#444c50'] });
    feld('h2_h', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, fl: 2, d: 0.07, glas: ['#5f6a68', '#2b3230'] }); lade(p, 0.05, 0.02, b - 0.1, h * 0.52); });
    feld('h2_z', (p, b, h) => { p.R(0, 0, b, h, '#dcdcd8'); lade(p, 0.05, 0.02, b - 0.1, h - 0.03, '#d6d7d4'); });
    feld('h2_t', (p, b, h) => { p.R(0, 0, b, h, WS); for (const x of [0.09, 0.9]) { p.G(x, 0.1, 0.68, h - 0.22, '#5d6a68', '#7c8785', '#94999a'); p.V([[x, 0.1], [x + 0.36, 0.1], [x, 0.8]], 'rgba(220,228,230,0.18)'); } p.V([[0.9, 1.98], [1.1, 1.72], [1.1, 1.6], [1.3, 1.6], [1.3, 1.42], [1.5, 1.42], [1.58, 1.3], [1.58, 1.98]], 'rgba(240,240,236,0.5)'); p.R(0.81, 0, 0.05, h, WS); p.R(0.833, 0, 0.008, h, 'rgba(60,60,56,0.5)'); p.R(0.79, 1.05, 0.025, 0.22, '#9da2a3'); p.R(0.2, 0.03, 0.3, 0.035, '#33363a'); });
    feld('h2_g', (p, b, h) => { p.R(0, 0, b, h, '#6d7276'); p.R(0.07, 0.07, b - 0.14, h - 0.07, '#d9dbdd'); for (let x = 0.07; x < b - 0.1; x += 0.105) { p.R(x, 0.07, 0.014, h, 'rgba(96,102,108,0.55)'); p.R(x + 0.014, 0.07, 0.03, h, 'rgba(255,255,255,0.35)'); } p.R(b / 2 - 0.05, h * 0.68, 0.1, 0.035, '#33363a'); p.R(b / 2 - 0.012, h * 0.68, 0.024, 0.11, '#33363a'); });
    feld('h2_o3', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.08, fl: 3, glas: ['#c3ccd0', '#7f8a8f'], stoff: 'halb' }); p.R(0.04, h - 0.6, b - 0.08, 0.57, '#c9d2d4'); p.R(0, h - 0.66, b, 0.07, WS); });
    feld('h2_o2', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.07, fl: 2, glas: ['#aab4b8', '#59636a'] }); p.R(0, 0, b, 0.36, '#e9e9e5'); lade(p, b / 2 + 0.05, 0.38, b / 2 - 0.1, h - 0.44); });
    feld('h2_log', (p, b, h) => { p.R(0, 0, b, h, '#8d6a5c'); p.fenster(0.5, 0.2, 1.7, h - 0.2, { f: WS, fl: 2, d: 0.08, glas: ['#6b777c', '#343b3f'], stoff: 'halb' }); p.fenster(2.6, 0.2, 1.1, 1.3, { f: WS, d: 0.08, glas: ['#6b777c', '#343b3f'] }); p.G(0, 0, b, 0.5, 'rgba(20,16,14,0.55)', 'rgba(20,16,14,0)'); });
    feld('h2_b', (p, b, h) => { p.G(0, 0, b, h, '#23211f', '#3a3733', '#5d6250'); p.R(0, h - 0.5, b, 0.5, '#6d6f62'); p.O(b * 0.3, h * 0.72, 0.2, 0.28, '#4d5f35'); });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, '1000UrIP'), g = finde(haeuser, '1000UrTm'); if (!b) return false;
    begraben(b); b.r = []; ohneGaube(gauben, b); b.k = prismen(F, 0, L, [0, 22.67], [FO, 25.76], [-10.9, 22.67]); if (g) linieWeg(g, G.a, G.b); return b;
  },
  bauen(B) {
    const { K, r } = B, T = teile(B), V = garten(B), Hb = B.Hb, P = (s, o, y) => F.E(s, y, o), X = (s, o) => xz(F, s, o), f = (s0, s1, y0, y1, bild, o) => T.f(s0, s1, y0, y1, bild, { tief: 0.13, col: dunkler(STEIN, 0.85), bank: BANK, vor: 0.05, ...o });
    // ---------- Straßenseite: je Stockwerk eine Reihe ----------
    B.mauer('klinker', F, [0, L, 14.5, 22.62], STEIN, [
      f(1.42, 2.46, 20.55, 21.62, 'h2_1'), f(3.2, 3.85, 20.55, 21.62, 'h2_s'), f(4.62, 5.72, 20.55, 21.62, 'h2_1'), f(9.18, 10.07, 20.55, 21.62, 'h2_h'), f(11.1, 12.55, 20.55, 21.62, 'h2_h'),
      f(1.35, 2.4, 17.72, 18.84, 'h2_1'), f(3.42, 3.87, 17.72, 18.84, 'h2_s'), f(9.12, 9.82, 17.72, 18.84, 'h2_s'), f(10.95, 12.25, 17.72, 18.84, 'h2_z'), { q: [4.75, 6.42, 16.7, 18.84], bild: 'h2_t', tief: 0.16, col: dunkler(STEIN, 0.8) }]);
    // Vordach, Leuchte, Podest, Geländer, Briefkasten
    B.kasten(F, 4.5, 7.06, 18.96, 19.22, 0, 1.08, farbe('#474b4e')); B.kasten(F, 4.47, 7.09, 19.2, 19.3, 0, 1.11, farbe('#b4b9ba')); B.kasten(F, 4.52, 7.04, 18.94, 18.97, 0.01, 1.06, farbe('#d5d3cc'));
    B.kasten(F, 4.42, 4.54, 18.28, 18.52, 0, 0.14, DUNKEL); K.stange(P(4.48, 0.16, 18.24), P(4.48, 0.16, 18.42), 0.05, farbe('#f2ead2').multiplyScalar(1.2), { n: 8 });
    { const PO = farbe('#8b8a86'), OB = farbe('#aaa8a2'); B.stufe([X(4.3, 0), X(4.3, 1.25), X(6.95, 1.25), X(6.95, 0)], 16.68, 15.6, PO, { stoff: 'beton', oben: OB }); B.stufe([X(3.7, 1.25), X(3.7, 1.72), X(6.8, 1.72), X(6.8, 1.25)], 16.5, 15.6, PO, { stoff: 'beton', oben: OB }); K._ring([X(4.3, 0), X(4.3, 1.25), X(6.95, 1.25), X(6.95, 0)], 15.6, 16.68, 1); K._ring([X(3.7, 1.25), X(3.7, 1.72), X(6.8, 1.72), X(6.8, 1.25)], 15.6, 16.5, 1); B.boden('asphalt', [X(4.95, 0.3), X(4.95, 0.85), X(6.05, 0.85), X(6.05, 0.3)], { H: () => 16.68, lift: 0.015, col: farbe('#3c3e42') }); }
    { const c = farbe('#2f3134'); K.stange(P(4.05, 1.4, 16.45), P(4.05, 1.4, 17.36), 0.024, c, { n: 7 }); for (const [a, b] of [[17.36, 17.66], [16.98, 17.24]]) { K.stange(P(4.05, 1.4, a), P(4.12, 0.7, a + 0.06), 0.02, c, { n: 7 }); K.stange(P(4.12, 0.7, a + 0.06), P(4.18, 0.03, b), 0.02, c, { n: 7 }); } }
    { const c = farbe('#8f9698'); for (const s of [6.5, 6.72]) K.stange(P(s, 0.95, 16.65), P(s, 0.95, 18.16), 0.02, c, { n: 7 }); B.kasten(F, 6.44, 6.78, 17.5, 18.02, 0.9, 1.0, farbe('#b3b8b9')); B.kasten(F, 6.46, 6.76, 17.9, 17.93, 1.0, 1.01, farbe('#5a6063')); }
    // ---------- Giebel und Rückseite ----------

    B.mauer('klinker', O, [[0, 14.3], [O.l, 14.3], [O.l, 22.6], [O.l / 2, 25.66], [0, 22.6]], STEIN, [f(3.97, 6.72, 22.6, 24.4, 'h2_o3'), f(5.5, 7.3, 20.5, 21.75, 'h2_o2'), f(6.95, 7.7, 15.5, 15.95, 'h2_k')]);
    B.mauer('klinker', W, [[0, 14.3], [W.l, 14.3], [W.l, 22.6], [W.l / 2, 25.66], [0, 22.6]], STEIN, [f(4.1, 6.85, 22.6, 24.4, 'h2_o3'), f(3.7, 5.5, 20.55, 21.62, 'h2_h')]);
    B.mauer('klinker', R, [0, R.l, 13.6, 22.62], STEIN, [{ q: [0.15, 4.45, 19.5, 21.85], bild: 'h2_log', tief: 1.2, col: dunkler(STEIN, 0.8) }, { q: [0.15, 4.45, 16.5, 18.85], bild: 'h2_log', tief: 1.2, col: dunkler(STEIN, 0.8) }, f(6.75, 10.35, 19.7, 20.85, 'h2_r4'), f(6.75, 9.35, 16.95, 18.1, 'h2_r4'), f(11.2, 12.25, 16.95, 18.1, 'h2_1')]);
    B.kasten(R, 0.1, 4.5, 19.3, 20.38, -0.02, 0.1, farbe('#e4e3de'));
    // ---------- Dach: weiter Überstand mit dunklen Sparren, Schiefergaube, Kamin ----------
    const D0 = -0.95, D1 = L + 1.0, vo = 0.88, hi = -11.78; B.satteldach(F, { s0: D0, s1: D1, vorn: [vo, DY(vo)], first: [FO, 25.76], hinten: [hi, DY(hi)], col: DACH, unten: HOLZ, ort: [HOLZ, HOLZ], brett: 0.24, rinnen: ZINK });
    B.kasten(F, D0 + 0.03, D1 - 0.03, DY(vo) - 0.2, DY(vo) - 0.03, vo - 0.07, vo - 0.03, HOLZ); for (let s = -0.7; s < L + 0.9; s += 0.82) K.balken(P(s, 0, DY(0) - 0.16), P(s, vo - 0.05, DY(vo - 0.05) - 0.16), 0.09, 0.15, HOLZ);
    for (const o of [-0.1, -2.8, FO, -8.1, -10.8]) { K.balken(F.E(D0 + 0.05, DY(o) - 0.22, o), F.E(0, DY(o) - 0.22, o), 0.14, 0.18, HOLZ); K.balken(F.E(L, DY(o) - 0.22, o), F.E(D1 - 0.05, DY(o) - 0.22, o), 0.14, 0.18, HOLZ); }
    T.gaube(F, { s0: 4.4, s1: 8.4, o: -0.25, y0: 22.45, y1: 24.42, hinten: [-4.4, 25.22], stoff: 'schiefer', col: farbe('#71757c'), fenster: [T.f(5.62, 7.32, 23.0, 23.95, 'h2_d', { tief: 0.09, col: RAHMEN, rand: RAHMEN, bank: RAHMEN, b: 0.07 })], dach: farbe('#c3c9cb'), dachstoff: 'K', ueber: 0.28, unten: farbe('#55585c'), rinne: ZINK });
    B.rohr([P(4.05, 0.08, 24.3), P(4.05, 0.08, 24.15), P(4.3, -0.16, 23.9), P(4.3, -0.16, 22.62)], 0.035, farbe('#dfe2e2'), F.n);
    { const [x, z] = [-166.3, -50.75], Z = farbe('#8d979d'), y = DY(F.lage(x, z)[1]); K.box(x, y - 0.4, z, 0.6, 26.62 - y + 0.4, 0.86, F.t[0], F.t[2], Z); K.box(x, 26.6, z, 0.72, 0.06, 0.98, F.t[0], F.t[2], dunkler(Z, 0.8)); K.stange([x, 26.62, z], [x, 26.86, z], 0.11, farbe('#c9cfd1'), { n: 10 }); }
    B.antenne(-159.2, DY(F.lage(-159.2, -44.2)[1]) - 0.1, -44.2, 27.0, [{ y: 26.9, l: 1.7, n: 7, b: 0.8, dx: 0.6, dz: 0.8 }, { y: 26.35, l: 1.1, n: 5, b: 1.1, dx: 0.6, dz: 0.8 }]);
    B.fallrohr(F, 0.14, DY(vo) + 0.02, vo + 0.06, 15.9, { col: ZINK }); B.fallrohr(R, 13.6, DY(hi) + 0.02, 0.95, 14.4, { col: ZINK });

    // ======================= Garagen und Durchgang =======================
    const WEISS = farbe('#f2f1ec').multiplyScalar(1.06), tor = (a, b) => ({ q: [a, b, 16.92, 18.98], bild: 'h2_g', tief: 0.14, col: farbe('#5f6468') });
    B.mauer('putz', G, [0, G.l, 16, 19.3], WEISS, [tor(0.45, 2.85), tor(3.2, 5.8), tor(6.15, 8.75)]); for (const [a, b] of [[0, 0.45], [2.85, 3.2], [5.8, 6.15], [8.75, G.l]]) B.kasten(G, a, b, 16.4, 17.18, 0, 0.012, farbe('#6b7074'));
    B.kasten(G, -2.1, G.l + 0.1, 19.2, 19.7, -0.3, 0.26, farbe('#41474f')); B.kasten(G, -2.1, G.l + 0.12, 19.68, 19.73, -0.32, 0.29, farbe('#6f767c')); B.platte('K', [xz(G, -2.1, 0), xz(G, 0, 0), xz(G, 0, -6), xz(G, -2.1, -6)], 19.66, B.AUF, farbe('#74787b'), true);
    B.mauer('klinker', G, [-2.12, 0, 15.6, 19.25], STEIN, [{ q: [-1.3, -0.35, 16.3, 18.3], bogen: 0.3, bild: 'h2_b', tief: 0.3, col: dunkler(STEIN, 0.8) }], { o: -0.04 }); K.stange(G.E(-0.82, 18.92, 0), G.E(-0.82, 18.92, 0.1), 0.07, farbe('#e9e6da'), { n: 8 }); K._ring([xz(G, -2.2, 0), xz(G, 0, 0), xz(G, 0, -0.35), xz(G, -2.2, -0.35)], 15.6, 19.7, 1);
    for (const s of [3.02, 5.97]) { B.kasten(G, s - 0.05, s + 0.05, 19.02, 19.14, 0, 0.12, DUNKEL); K.stange(G.E(s, 19.0, 0.16), G.E(s, 19.1, 0.12), 0.07, DUNKEL, { n: 8 }); }
    B.boden('verbund', [[-172.0, -58.05], [-180.75, -58.05], [-181.0, -49.7], [-171.95, -49.2]], { lift: 0.02, col: farbe('#a49a86'), dreh: 0.06 }); V.bord([[-172.0, -58.12], [-180.8, -58.12]], { h: 0.02, d: 0.1, c: ['#a3a097', '#adaaa1'] });
    B.boden('platten', [[-169.55, -56.0], [-171.9, -55.6], [-171.95, -49.3], [-169.75, -49.15]], { lift: 0.03, col: farbe('#aaa69c'), dreh: 1.5 });
    for (let i = 0; i < 46; i++) { const x = -172.4 - r() * 8, z = -57.6 + r() * 7.6, a = 0.1 + r() * 0.3, y = Hb(x, z) + 0.028; K.quad([x - a, y, z], [x, y, z - a * 0.6], [x + a, y, z], [x, y, z + a * 0.6], [0, 1, 0], farbe(['#8c8c5a', '#7f8450', '#97946a'][i % 3])); }
    for (const [x, z, d, k] of [[-170.25, -54.95, '#23282c', '#3a4148'], [-170.25, -54.3, '#23282c', '#3a4148'], [-170.25, -53.65, '#1f2b3a', '#39404a'], [-170.35, -52.2, '#e3c32c', '#3a4148'], [-170.35, -51.55, '#e3c32c', '#3a4148'], [-170.35, -50.9, '#e3c32c', '#3a4148'], [-170.45, -50.1, '#6b4a33', '#3a4148']]) tonne(B, x, z, Math.PI / 2, d, k);

    // ======================= Vorgarten hinter der grauen Mauer =======================
    /** niedrige Mauer mit Abdeckung, Oberkante von ya nach yb */
    const mauer = (a, b, ya, yb, hart = true) => { const q = B.wand(a, b), h = 1.1; K.balken([a[0], ya - h / 2 - 0.05, a[1]], [b[0], yb - h / 2 - 0.05, b[1]], 0.2, h, MAUER); K.balken([a[0] - q.t[0] * 0.04, ya - 0.03, a[1] - q.t[2] * 0.04], [b[0] + q.t[0] * 0.04, yb - 0.03, b[1] + q.t[2] * 0.04], 0.27, 0.075, KAPPE); if (hart) K.hindLinie([a[0], 0, a[1]], [b[0], 0, b[1]], 0.13, Math.min(ya, yb) - 1, Math.max(ya, yb), 1.2); };
    const A = [-159.42, -57.2], C = [-162.55, -57.32], E = [-171.8, -57.52], M = [-167.6, -57.43]; mauer([-151.6, -56.85], A, 16.72, 16.72); mauer(A, [-159.2, -54.25], 16.72, 16.52); mauer(C, M, 16.98, 16.98); mauer(M, E, 17.16, 17.16); mauer(C, [-162.22, -54.3], 16.98, 16.72); mauer(E, [-171.95, -55.6], 17.16, 17.0);
    B.boden('verbund', [[-159.52, -57.28], [-162.45, -57.32], [-162.12, -54.2], [-162.4, -53.7], [-159.2, -53.6]], { lift: 0.03, col: farbe('#928c78'), dreh: 0.06 });
    V.erde([[-162.65, -57.2], [-171.7, -57.42], [-171.85, -55.6], [-169.6, -55.75], [-169.55, -53.55], [-162.3, -53.2]], '#5f463a', 0.03); V.kies([X(6.98, 0.03), X(L, 0.03), X(L, 0.55), X(6.98, 0.55)], '#a59c8f'); B.boden('platten', [X(6.98, 0.75), X(L, 0.75), X(L, 1.3), X(6.98, 1.3)], { lift: 0.045, col: farbe('#8c8d78') }); V.kies([X(-0.2, 0.03), X(4.25, 0.03), X(4.25, 0.4), X(-0.2, 0.4)], '#a59c8f');
    V.rasen([[-159.25, -57.1], [-151.5, -56.7], [-150.9, -54.6], [-150.75, -45.6], [-156.1, -45.2], [-155.65, -52.6], [-159.1, -53.0]], '#7fa048', 0.03);
    { const [x, z] = X(10.35, 2.45), y = Hb(x, z); B.strauch(x, y + 2.0, z, 1.78, 1.9, 1.45, '#7c8c5c', { g: 0.3, dichte: 24, unten: -0.97, ballen: 11 }); B.strauch(x, y + 3.0, z, 1.2, 0.95, 1.05, '#7f8f5e', { g: 0.3, dichte: 24, unten: -0.6 }); B.strauch(x, y + 0.55, z, 1.05, 0.62, 0.95, '#6d7f50', { g: 0.28, dichte: 24, unten: -0.95 }); K.hindKreis(x, z, 1.35, y - 0.3, y + 3.9, 0.9); }
    V.staude(-168.9, -56.6, 0.42, 0.75, '#6d8f45', '#e8b7bd', { viel: 16 }); V.staude(-170.0, -56.75, 0.5, 0.95, '#7a9a50', '#d9849b', { viel: 18 }); B.strauch(-171.0, Hb(-171, -56.7) + 0.22, -56.7, 0.75, 0.36, 0.55, '#5d8244', { g: 0.18, dichte: 40, unten: -0.9 }); V.staude(-167.3, -56.8, 0.3, 0.4, '#86994f', null);
    V.staude(-158.6, -56.3, 0.6, 0.6, '#8a9a56', null, { dichte: 22 }); V.staude(-157.3, -56.0, 0.5, 0.5, '#93a060', null, { dichte: 22 }); V.staude(...X(3.4, 0.45), 0.22, 0.45, '#6d8f45', '#d0525c', { viel: 12 }); V.staude(-162.95, -57.75, 0.32, 0.55, '#6f9c3e', null);
    // Hecke zur Büchlerstraße, Strauch auf der Wiese
    B.hecke([-150.45, -44.6], [-150.35, -53.6], 0.95, (t) => Hb(-150.4, -44.6 - t * 9) - 0.1, (t) => Hb(-150.4, -44.6 - t * 9) + 0.95, '#587a3a', { g: 0.17, dichte: 34 }); B.hecke([-150.35, -53.6], [-151.3, -56.75], 0.95, (t) => Hb(-150.8, -53.6 - t * 3) - 0.1, (t) => Hb(-150.8, -53.6 - t * 3) + 0.95, '#5d7f3d', { g: 0.17, dichte: 34 }); B.hecke([-155.5, -44.9], [-150.9, -44.6], 0.9, () => Hb(-153, -44.7) - 0.1, () => Hb(-153, -44.7) + 1.25, '#6d4a4a', { g: 0.17, dichte: 34 });
    { const [x, z] = [-153.3, -53.4], y = Hb(x, z), ST = farbe('#5d5145'); for (const [a, c, h] of [[-0.9, 0.3, 1.9], [0.8, -0.4, 2.2], [0.1, 0.9, 2.5], [-0.3, -0.8, 2.0]]) K.zug([[x, y - 0.1, z], [x + a * 0.4, y + h * 0.45, z + c * 0.4], [x + a, y + h, z + c]], 0.045, ST, { n: 6 }); for (const [a, c, h, q] of [[-1.0, 0.3, 2.3, 0.95], [0.95, -0.5, 2.5, 1.0], [0.1, 1.0, 2.9, 0.95], [-0.3, -0.9, 2.2, 0.9], [0.1, 0, 3.3, 0.95]]) B.strauch(x + a, y + h, z + c, q, q * 0.72, q, ['#7fa246', '#8bad4e', '#769a40'][(h * 10 | 0) % 3], { g: 0.24, dichte: 24 }); K.hindKreis(x, z, 0.35, y - 0.3, y + 2.4, 0.6); }
  },
};
