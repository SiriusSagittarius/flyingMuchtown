/**
 * Norma am Krahmer Weg 2 nach Svens Foto vom 24.12.2026: drei weiße Giebelhallen nebeneinander, vorn dunkle Pfannen, in der Mitte rotbraune, graue
 * Bretter in den Giebeln, Schaufenster und Eingang zum Parkplatz, Schilder auf dem Dach und am Giebel, Wagenhäuschen mit roten Bögen, Hecken, Wegweiser
 * und drei Fahnen. Dachkanten und Firste kommen aus dem 3D-Fotomodell des Landes; was unter dem weit vorgezogenen Dach links ist, sieht man nirgends.
 * Wandrahmen S: Südwand, s läuft von Westen nach Osten, o nach Süden (minus = ins Haus). Schrift einfach gesetzt, keine nachgezeichneten Logos.
 */
import { farbe, dunkler, wand, prismen, finde, xz, begraben, ohneGaube, teile } from './much-strasse.js?v=3';
import { wagenreihe } from './much-penny.js?v=3';

const S = wand([-517.53, 101.86], [-503.66, 103.61]), E1 = wand([-503.66, 103.61], [-502.19, 92.0]), E2 = wand([-501.2, 92.25], [-499.73, 80.78]), E3 = wand([-498.74, 80.9], [-497.23, 69.08]);
const WEISS = farbe('#efede8'), GRAU = farbe('#a3a8ad'), BRAUN = farbe('#5b4f47'), PF1 = farbe('#7d716b'), PF2 = farbe('#9c7a62'), PF3 = farbe('#8b8a86'), ZINK = farbe('#8f979b'), ROT = farbe('#d8352b'), GELB = farbe('#f2a52f');
const TR = 38.42, FI = 41.42, KE = 39.02, NT = 38.3, F0 = -5.8, K1 = -11.55, F1 = -17.4, K2 = -23.3, F2 = -29.2;      // Traufe, First, Kehle, Nordtraufe; Firste und Kehlen als Abstand vor der Südwand
const lage = (p) => S.lage(...p);

export default {
  name: 'Norma', fern: true,
  felder: { no_s1: [3, 0.97, 100], no_weg: [2.3, 1.12, 90], no_fahne: [1.3, 3, 70], no_fe: [3.56, 2.85, 85], no_ein: [3.73, 3.25, 85], no_schmal: [0.98, 2.9, 80], no_tuer: [0.94, 2.5, 60], no_wagen: [0.4, 0.4, 120] },
  malen(feld) {
    const schild = (p, b, h, y0, y1, pfeil) => { p.G(0, 0, b, h, '#f5b53a', '#f09a2c', '#f5b53a'); p.R(0, h * 0.05, b, h * 0.03, 'rgba(255,240,190,0.6)'); p.G(0.02, y0, b - 0.04, y1 - y0, '#d63a30', '#cf2f29', '#d63a30'); p.T('NORMA', b / 2, pfeil ? y0 + 0.27 : (y0 + y1) / 2, pfeil ? 0.3 : 0.42, b * (pfeil ? 0.8 : 0.74), '#ffffff', '900 {}px "Arial Black", Arial, Helvetica, sans-serif'); if (pfeil) { const y = y1 - 0.14; p.R(0.28, y - 0.02, b - 0.45, 0.04, '#ffffff'); p.V([[0.12, y], [0.34, y - 0.085], [0.34, y + 0.085]], '#ffffff'); } };
    feld('no_s1', (p, b, h) => schild(p, b, h, 0.19, 0.78)); feld('no_weg', (p, b, h) => schild(p, b, h, 0.2, 0.92, true));
    feld('no_fahne', (p, b, h) => { p.G(0, 0, b, h, '#f2a52f', '#f6b844', '#f2a52f'); p.R(0.13, 0.12, b - 0.26, h - 0.3, '#d8352b'); for (const y of [0.62, 1.5, 2.38]) p.T('NORMA', b / 2, y, 0.24, 0.92, '#ffffff', '900 {}px "Arial Black", Arial, Helvetica, sans-serif'); for (let k = 0; k < 5; k++) p.V([[0.1 + k * 0.27, 0], [0.2 + k * 0.27, 0], [0.14 + k * 0.27, h], [0.06 + k * 0.27, h]], k % 2 ? 'rgba(80,20,0,0.10)' : 'rgba(255,240,210,0.12)'); });
    const RA = '#7f8f9b', innen = (p, x, y, b, h) => {                    // dunkler Laden mit Leuchtröhren, dahinter rotbraune Blende
      p.G(x, y, b, h, '#3c342f', '#2f2825', '#251f1d'); p.R(x, y + 0.88, b, 0.24, '#6e2f22'); p.R(x, y + 1.12, b, h - 1.12, '#4a3029');
      for (const [k, l, q] of [[0.42, 0.95, 0], [0.62, 0.6, 0.5], [0.52, 0.8, 1.5], [0.7, 0.7, 1.1], [0.46, 0.75, 2.55], [0.66, 0.6, 2.4]]) if (q < b - 0.15) p.R(x + q + 0.05, y + k, Math.min(l, b - q - 0.1), 0.035, '#f3e08a');
      p.V([[x, y], [x + b * 0.35, y], [x, y + Math.min(h, b)]], 'rgba(214,224,232,0.10)');
    };
    const plakat = (p, x, y, b, h, art) => { p.R(x - 0.02, y - 0.02, b + 0.04, h + 0.04, '#2a2624'); p.R(x, y, b, h, art === 1 ? '#3f8a63' : art === 2 ? '#26303a' : '#ece9e2'); if (art === 0) for (let i = 0; i < 24; i++) p.R(x + 0.05 + (i % 4) * (b - 0.1) / 4, y + 0.08 + Math.floor(i / 4) * (h - 0.16) / 6, (b - 0.1) / 4 - 0.035, (h - 0.16) / 6 - 0.06, ['#b9483c', '#8c8a80', '#c9a24a', '#5c6f86', '#a5a097', '#7a4a3a'][(i * 7) % 6]); if (art === 1) { p.R(x + 0.06, y + 0.08, b * 0.5, 0.1, '#e8efe6'); p.R(x + b * 0.5, y + h * 0.42, b * 0.42, h * 0.4, '#efece4'); p.R(x + 0.06, y + h * 0.36, b * 0.36, h * 0.24, '#d9b23c'); } if (art === 2) { p.O(x + b / 2, y + h * 0.36, b * 0.36, h * 0.24, '#8fb0c4'); p.O(x + b * 0.58, y + h * 0.32, b * 0.2, h * 0.14, '#dfe9ee'); p.R(x + 0.06, y + h * 0.72, b - 0.12, h * 0.2, '#e6e3da'); } if (art === 3) { p.O(x + b * 0.45, y + h * 0.5, b * 0.24, h * 0.24, '#c79a86'); p.O(x + b * 0.45, y + h * 0.4, b * 0.27, h * 0.17, '#4a3428'); p.R(x + 0.04, y + 0.06, b * 0.7, 0.08, '#c3202a'); } };
    feld('no_fe', (p, b, h) => { p.R(0, 0, b, h, RA); innen(p, 0.07, 0.07, b - 0.14, h - 0.14); plakat(p, 0.3, 1.25, 0.72, 1.12, 0); plakat(p, 1.17, 1.27, 0.5, 1.1, 0); plakat(p, 2.0, 1.27, 0.62, 1.12, 1); plakat(p, 2.8, 1.26, 0.56, 1.12, 2); p.R(1.8, 0.05, 0.07, h - 0.1, RA); });
    feld('no_ein', (p, b, h) => {
      p.R(0, 0, b, h, RA); innen(p, 0.07, 0.07, 1.06, h - 0.13); plakat(p, 0.28, 1.27, 0.72, 1.12, 3); innen(p, 1.27, 0.07, 1.35, 0.72); innen(p, 2.78, 0.07, 0.88, 0.72);
      p.glas(1.36, 0.98, 1.14, h - 1.06, '#3d3a39', '#2a2726'); p.K(1.93, 0.98 + (h - 1.06) / 2, 0.001, 0.001, 0.001, RA); p.R(1.5, 1.62, 0.36, 0.5, '#9cc4d8'); p.R(1.53, 1.66, 0.3, 0.2, '#e9f1f4'); p.R(2.44, 1.75, 0.03, 0.42, '#d7dcdf'); for (const y of [1.0, 2.6]) p.R(1.4, y, 1.06, 0.03, 'rgba(180,200,212,0.35)');
      p.glas(2.79, 0.98, 0.86, h - 1.06, '#3d3a39', '#2a2726'); p.R(2.88, 1.6, 0.3, 0.24, '#e8e6de'); p.R(2.9, 2.0, 0.26, 0.36, '#d9d2c2'); p.R(1.14, 0, 0.13, h, RA); p.R(2.62, 0, 0.16, h, RA); p.R(1.2, 0.8, 2.5, 0.12, '#8b9ba6');
    });
    feld('no_schmal', (p, b, h) => { p.R(0, 0, b, h, RA); innen(p, 0.07, 0.07, b - 0.14, h - 0.14); p.R(0.07, 0.07, 0.09, h - 0.14, 'rgba(20,20,22,0.5)'); for (const y of [0.62, 0.78, 0.94]) p.R(0.2, y, 0.62, 0.035, '#f3e08a'); });
    feld('no_tuer', (p, b, h) => { p.R(0, 0, b, h, '#8f9799'); p.R(0.06, 0.06, b - 0.12, h - 0.06, '#b9bdbd'); p.R(b - 0.2, h * 0.55, 0.05, 0.14, '#5a5f62'); });
    feld('no_wagen', (p) => { p.leer(0, 0, 0.4, 0.4); p.O(0.2, 0.2, 0.19, 0.19, '#f1f2f2'); p.K(0.2, 0.2, 0.18, 0.18, 0.012, '#7d8790'); p.L([[0.09, 0.12], [0.13, 0.13], [0.17, 0.23], [0.28, 0.23], [0.31, 0.15], [0.14, 0.15]], 0.016, '#4d5a66'); p.L([[0.17, 0.23], [0.16, 0.27], [0.29, 0.27]], 0.014, '#4d5a66'); p.O(0.18, 0.3, 0.018, 0.018, '#4d5a66'); p.O(0.27, 0.3, 0.018, 0.018, '#4d5a66'); });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, '1000TkSQ'), c = finde(haeuser, '1000Uq61'), d = finde(haeuser, '1000Uq2I'); if (!b || !c || !d) return false;
    const nord = (q) => q.every(([x, z]) => z < 69.2), klein = (q) => q.every(([x, z]) => Math.hypot(x + 501.7, z - 92.18) < 0.55 || Math.hypot(x + 499.24, z - 80.84) < 0.55) && Math.abs(q[0][0] - q[1][0]) > 0.5;
    begraben(b, (q) => !nord(q) && !klein(q)); begraben(c, (q) => q.every((p) => Math.abs(lage(p)[1]) < 0.15)); b.r = []; c.r = []; d.r = []; ohneGaube(gauben, b, (q) => Math.hypot(q[0] + 511.08, q[1] - 102.23) < 0.5);
    b.k = [...prismen(S, -13.9, 13.98, [0, 38.8], [F0, 41.4], [K1, 39]), ...prismen(S, -12.05, 15, [K1, 39], [F1, 41.4], [K2, 39]), ...prismen(S, -12.05, 16, [K2, 39], [F2, 41.4], [-35.06, 38.8])]; c.k = []; d.k = []; return b;
  },
  bauen(B) {
    const { K, r } = B, T = teile(B), P = (s, o, y) => S.E(s, y, o), Hb = B.Hb, U = 34.2, HELL = farbe('#dcd9d2'), nl = S.n.map((v) => -v), wl = S.t.map((v) => -v);
    const auf = (o) => (o > F0 ? TR + (1 - o) * (FI - TR) / 6.8 : o > K1 ? KE + (o - K1) * (FI - KE) / (F0 - K1) : o > F1 ? KE + (K1 - o) * (FI - KE) / (K1 - F1) : o > K2 ? KE + (o - K2) * (FI - KE) / (F1 - K2) : o > F2 ? KE + (K2 - o) * (FI - KE) / (K2 - F2) : NT + (o + 36.2) * (FI - NT) / (F2 + 36.2));
    // ---------- weißer Putz: Südwand mit Schaufenster, Eingang und schmalem Fenster, die drei Giebel ----------
    B.mauer('putz', S, [-13.89, S.l, U, auf(0) - 0.06], WEISS, [T.f(0.46, 4.02, 35.35, 38.2, 'no_fe', { tief: 0.14 }), T.f(4.77, 8.5, 34.97, 38.22, 'no_ein', { tief: 0.14 }), T.f(9.17, 10.15, 35.3, 38.2, 'no_schmal', { tief: 0.14 })]);
    K.stange(P(-3.6, 0.0, 37.5), P(-3.6, 0.05, 37.5), 0.13, farbe('#6d7072'), { n: 12 }); K.stange(P(-3.6, 0.05, 37.5), P(-3.6, 0.06, 37.5), 0.095, farbe('#3f4244'), { n: 12 });
    const giebel = (X, von, bis, ende, tuer = []) => {                     // unten Putz, ab 38,55 graue Bretter; von, First, Ende als Abstand hinter der Südwand
      const s0 = (o) => X.s(...xz(S, 0, o)), k = 38.55, d = 0.05, linie = [[s0(ende), auf(ende) - d], [s0(bis), FI - d], [s0(von), auf(von) - d]].map(([s, y]) => [Math.max(0, Math.min(X.l, s)), y]);
      B.mauer('putz', X, [0, X.l, U, k], WEISS, tuer); B.mauer('bretter', X, [[0, k], [X.l, k], ...linie], GRAU, [], { o: 0.05, uv: (s, y) => [s / 2.4, y / 0.55] }); K.quad(X.E(0, k, 0), X.E(X.l, k, 0), X.E(X.l, k, 0.05), X.E(0, k, 0.05), [0, -1, 0], GRAU);
    };
    giebel(E1, 0, F0, K1, [T.f(1.06, 2.0, 35.0, 37.5, 'no_tuer', { tief: 0.08 })]); giebel(E2, K1, F1, K2); giebel(E3, K2, F2, -35.06);
    const MW = B.wand(xz(S, -12.05, -23.42), xz(S, -12.05, -15)); { const l = MW.l; B.mauer('putz', MW, [[0, U], [l, U], [l, auf(-15) - 0.05], [l - 2.4, FI - 0.05], [0, auf(-23.42) - 0.05]], WEISS); }
    for (const [a, e] of [[[-502.19, 92.12], [-501.2, 92.25]], [[-499.73, 80.78], [-498.74, 80.9]]]) { const X = B.wand(a, e); B.mauer('putz', X, [0, X.l, U, 38.6], WEISS, [], { o: 0.02 }); }
    // ---------- drei Dächer ----------
    const u = farbe('#4d443e'), dach = (s0, s1, o0, o1, col, y0 = auf(o0), y1 = auf(o1)) => B.schraege('pfanne', [P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y1), P(s0, o1, y1)], col, { unten: u, tief: 0.16 });
    dach(-14.5, 14.45, 1, F0, PF1); dach(-14.5, -3.4, 2.75, 1, PF1, 37.66, TR); dach(-14.5, 14.45, K1, F0, PF1);
    dach(-14.5, 2.2, K1, -15.6, dunkler(PF3, 1.08)); dach(-12.65, 2.2, -15.6, F1, dunkler(PF3, 1.08)); dach(2.2, 15.45, K1, F1, PF2); dach(-12.65, 2.2, K2, F1, PF3); dach(2.2, 15.45, K2, F1, PF2); dach(-12.65, 16.5, K2, F2, PF3); dach(-12.65, 16.5, -36.2, F2, PF3);
    for (const [a, e, o, c] of [[-14.5, 14.45, F0, PF1], [-12.65, 15.45, F1, PF2], [-12.65, 16.5, F2, PF3]]) { const n = Math.round((e - a) / 0.42); for (let i = 0; i < n; i++) K.stange(P(a + (e - a) * i / n, o, FI + 0.02), P(a + (e - a) * (i + 0.97) / n, o, FI + 0.03), 0.105, dunkler(c, 0.92), { n: 6, r1: 0.12, enden: false }); K.tri(P(e, o - 0.12, FI), P(e, o + 0.12, FI), P(e, o, FI + 0.14), S.t, dunkler(c, 0.9)); }
    const ort = (s, l, c = BRAUN) => { for (let i = 0; i + 1 < l.length; i++) K.balken(P(s, l[i], auf(l[i]) - 0.12), P(s, l[i + 1], auf(l[i + 1]) - 0.12), 0.05, 0.3, c); };
    ort(14.47, [1, F0, K1]); ort(15.47, [K1, F1, K2]); ort(16.52, [K2, F2, -36.2]); ort(-14.52, [1, F0, K1, -15.6]); ort(-12.67, [-15.6, F1, K2, F2, -36.2]); K.balken(P(-14.52, 2.75, 37.54), P(-14.52, 1, TR - 0.12), 0.05, 0.3, BRAUN); K.balken(P(-3.38, 2.8, 37.52), P(-3.38, 0.95, TR - 0.12), 0.05, 0.3, farbe('#8a6a5c')); K.quad(P(-14.5, -15.6, 40.5), P(-12.65, -15.6, 40.5), P(-12.65, -15.6, 40.7), P(-14.5, -15.6, 40.7), nl, BRAUN);
    for (const [s0, s1, o] of [[-14.5, 15.0, K1], [-12.65, 15.6, K2]]) K.balken(P(s0, o, KE + 0.03), P(s1, o, KE + 0.03), 0.4, 0.05, farbe('#6f7578'));                // Blech in den Kehlen
    // Sparrenköpfe, Rinnen, Fallrohre
    for (let s = -2.7; s < 14.2; s += 1.22) K.balken(P(s, 0, TR + 0.14), P(s, 0.9, TR - 0.17), 0.09, 0.17, BRAUN, S.t); B.rinne(P(-3.4, 1.08, TR - 0.02), P(14.47, 1.08, TR - 0.02), 0.08, ZINK); B.rinne(P(-14.5, 2.83, 37.63), P(-3.4, 2.83, 37.63), 0.08, farbe('#c3c8ca')); B.rinne(P(16.5, -36.28, NT - 0.02), P(-12.65, -36.28, NT - 0.02), 0.08, ZINK);
    const R = farbe('#6b7378'); B.rohr([P(13.39, 1.08, TR - 0.06), P(13.39, 1.05, TR - 0.22), P(13.8, 0.1, 37.6), P(13.8, 0.09, 37.4), P(13.8, 0.09, U)], 0.055, ZINK, S.t); B.rohr([E1.E(11.42, 38.95, 0.35), E1.E(11.42, 38.6, 0.35), E1.E(11.42, 38.2, 0.1), E1.E(11.42, 38.0, 0.1), E1.E(11.42, U, 0.1)], 0.06, R, E1.t); B.rohr([E2.E(11.3, 38.95, 0.35), E2.E(11.3, 38.6, 0.35), E2.E(11.3, 38.2, 0.1), E2.E(11.3, 38.0, 0.1), E2.E(11.3, U, 0.1)], 0.06, R, E2.t);
    // vorgezogenes Dach links: drei Stützen (was darunter steht, ist auf keinem Bild)
    for (const s of [-14.2, -9, -3.6]) { const p = xz(S, s, 2.55); K.box(p[0], Hb(...p) - 0.3, p[1], 0.12, 37.6 - Hb(...p) + 0.3, 0.12, S.t[0], S.t[2], BRAUN); K._ring([[-0.07, 2.48], [0.07, 2.48], [0.07, 2.62], [-0.07, 2.62]].map(([a, o]) => xz(S, s + a, o)), 34, 37.6, 1.5); } K.balken(P(-14.4, 2.55, 37.58), P(-3.5, 2.55, 37.58), 0.12, 0.16, BRAUN);
    // Schneefang, Edelstahlrohr, flacher Lüfter
    for (const h of [0.08, 0.2, 0.3]) K.stange(P(4.64, 0.2, auf(0.2) - 0.1 + h), P(9.62, 0.2, auf(0.2) - 0.1 + h), 0.014, ZINK, { n: 4 }); for (let i = 0; i <= 12; i++) { const s = 4.64 + 4.98 * i / 12; K.balken(P(s, 0.2, auf(0.2) - 0.03), P(s, 0.2, auf(0.2) + 0.22), 0.035, 0.012, ZINK); }
    { const c = farbe('#c9cbc8'), y = auf(-4.06); K.stange(P(11.7, -4.06, y - 0.1), P(11.7, -4.06, 41.55), 0.19, c, { n: 14 }); K.stange(P(11.7, -4.06, 41.55), P(11.7, -4.06, 41.72), 0.165, farbe('#aeb2b2'), { n: 14 }); K.stange(P(11.7, -4.06, 40.85), P(11.7, -4.06, 40.89), 0.205, farbe('#b3a77c'), { n: 14 }); K.stange(P(11.7, -4.06, y - 0.06), P(11.7, -4.06, y + 0.14), 0.33, farbe('#d5d6d4'), { n: 12, r1: 0.2 }); }
    { const p = P(6.8, -5.65, 0); K.box(p[0], FI - 0.08, p[2], 0.72, 0.22, 0.5, S.t[0], S.t[2], farbe('#9ea3a3')); K.box(p[0], FI + 0.17, p[2], 1.0, 0.07, 0.75, S.t[0], S.t[2], farbe('#c3c6c4')); }
    // ---------- Schilder auf dem Dach und am Giebel, Lampe, Lichtleiste ----------
    const leucht = farbe('#ffffff').multiplyScalar(1.15); B.kasten(S, 6.18, 9.17, 39.1, 40.07, 0.62, 0.8, farbe('#c9ccca')); B.tafel(S, 'no_s1', 6.18, 9.17, 39.1, 40.07, 0.806, leucht); for (const s of [6.5, 7.68, 8.85]) { K.balken(P(s, 0.6, 39.2), P(s, 0.6, auf(0.6) - 0.02), 0.05, 0.05, farbe('#a5452f')); K.balken(P(s, 0.6, 39.95), P(s, -1.6, auf(-1.6)), 0.04, 0.04, farbe('#8b8f90')); }
    B.kasten(E1, 4.3, 7.4, 39.1, 40.08, 0.05, 0.17, farbe('#c9ccca')); B.tafel(E1, 'no_s1', 4.3, 7.4, 39.1, 40.08, 0.176, leucht); B.kasten(E1, 5.72, 5.98, 40.28, 40.5, 0.05, 0.2, farbe('#dfe0dc')); B.kasten(E1, 0.25, 2.55, 38.3, 38.44, 0, 0.13, farbe('#cfc8b6'));
    // ======================= Wagenhäuschen: rote Bögen, milchige Haut, Wagen darunter =======================
    {
      const g = Hb(...xz(E1, 3.5, 1.4)), m = 1.45, w = 1.15, h = 1.42, RO = farbe('#c8473c'), bogen = (n = 14) => [[m - w, 0], ...Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [m + Math.cos(a) * w, h + Math.sin(a) * w]; }), [m + w, 0]], L = bogen(), Q = (s, [o, y], f = 1) => E1.E(s, g + y * f, o), haut = farbe('#e4e6e2');
      for (let i = 0; i <= 6; i++) { const s = 0.9 + i * 5.2 / 6; K.zug(L.map((p) => Q(s, p)), 0.032, RO, { n: 6 }); }
      for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]], n = [0, 0, 0].map((_, k) => E1.n[k] * ((a[0] + b[0]) / 2 - m) + (k === 1 ? Math.max(0, (a[1] + b[1]) / 2 - h) : 0)), l = Math.hypot(...n) || 1; for (const f of [0.99, 0.985]) B.S.glas.quad(Q(0.9, a, f), Q(6.1, a, f), Q(6.1, b, f), Q(0.9, b, f), n.map((v) => v / l), haut, [0, 0], [1, 0], [1, 1], [0, 1]); }
      for (const y of [0.12, h]) for (const o of [m - w, m + w]) K.stange(Q(0.9, [o, y]), Q(6.1, [o, y]), 0.022, RO, { n: 5 });
      const oben = L.filter((p) => p[1] > 1.68), my = [m, 1.75]; for (const s of [0.9, 6.1]) { for (let i = 0; i + 1 < oben.length; i++) for (let k = 0; k < 2; k++) B.S.glas.tri(Q(s, my), Q(s, oben[i]), Q(s, oben[i + 1]), E1.t.map((v) => (s < 1 ? -v : v)), haut, [0, 0], [1, 0], [1, 1]); K.stange(Q(s, oben[0]), Q(s, oben.at(-1)), 0.02, farbe('#b9bdbb'), { n: 5 }); }
      const X = B.wand(xz(E1, 0.86, 0.3), xz(E1, 0.86, 2.6)); B.tafel(X, 'no_wagen', 0.94, 1.34, g + 2.02, g + 2.42, 0.01); for (const o of [0.85, 1.45, 2.05]) wagenreihe(B, xz(E1, 1.15, o), xz(E1, 5.9, o), g + 0.03, ROT);
      for (const o of [m - w, m + w]) K.hindLinie(E1.E(0.9, 0, o), E1.E(6.1, 0, o), 0.08, g - 0.3, g + 1.6, 0.6); K._ring([[0.9, m - w], [6.1, m - w], [6.1, m + w], [0.9, m + w]].map(([s, o]) => xz(E1, s, o)), g + 2.1, g + 2.6, 0.5);
      B.boden('verbund', [[0.7, 0], [6.3, 0], [6.3, 2.8], [0.7, 2.8]].map(([s, o]) => xz(E1, s, o)), { col: farbe('#b3aea6') });
    }
    // Mülleimer an der Ecke, Gehweg vor dem Eingang
    { const p = xz(E1, 0.35, 0.35); K.box(p[0], Hb(...p), p[1], 0.42, 0.8, 0.36, E1.t[0], E1.t[2], farbe('#3a4a48')); } B.boden('verbund', [[-3, 0], [S.l, 0], [S.l, 2.6], [-3, 2.6]].map(([s, o]) => xz(S, s, o)), { col: farbe('#b9ada3') });
    // ======================= Hecken, Wegweiser, Fahnen =======================
    const hecke = (a, e, b, h, col, m) => B.hecke(a, e, b, (t) => Hb(a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t) - 0.1, (t) => Hb(a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t) + h + 0.05 * Math.sin(t * 9), col, { g: 0.2, dichte: 26, ...m });
    hecke([-518.8, 106.9], [-512.5, 108.3], 1.3, 1.15, '#7d9f3c'); hecke([-507.4, 108.3], [-504.6, 109.2], 1.2, 1.1, '#789a3a'); hecke([-501.4, 108.9], [-499.8, 109.6], 1.1, 1.05, '#7a9a3c'); hecke([-499, 109.4], [-496.5, 110.4], 1.0, 1.2, '#7c8a44'); hecke([-496.5, 110.8], [-496.4, 114.6], 0.95, 1.1, '#8a5046'); hecke([-492.5, 75], [-495.2, 100.5], 0.75, 1.0, '#8c5a46', { dichte: 20, g: 0.24 });
    { const X = B.wand([-498.9, 110.85], [-496.6, 111.15]), g = Hb(-497.8, 111); for (const s of [0.05, X.l - 0.05]) { K.balken(X.E(s, g - 0.3, 0), X.E(s, 38.3, 0), 0.07, 0.07, ROT); K._ring([[-0.06, -0.06], [0.06, -0.06], [0.06, 0.06], [-0.06, 0.06]].map(([a, o]) => xz(X, s + a, o)), g - 0.3, 38.3, 0.5); } B.kasten(X, 0, X.l, 37.16, 38.28, -0.05, 0.05, farbe('#c9ccca')); B.tafel(X, 'no_weg', 0, X.l, 37.16, 38.28, 0.056, leucht); }
    for (const [x, z, f] of [[-499.9, 133.5, 0.3], [-500.56, 136.24, 0.9], [-500.9, 139.24, 1.7]]) {                                     // Fahnenmasten nach dem Luftbild
      const g = Hb(x, z), M = farbe('#a9aeb0'); K.stange([x, g - 0.3, z], [x, g + 8.2, z], 0.075, M, { n: 9, r1: 0.05 }); K.stange([x, g + 8.2, z], [x, g + 8.28, z], 0.07, M, { n: 8, r1: 0.02 }); K.stange([x, g + 7.95, z], [x - 1.36, g + 7.95, z + 0.1], 0.018, M, { n: 5 }); K.hindKreis(x, z, 0.12, g - 0.3, g + 8.2, 0.3);
      const n = 6, W = (i, h) => { const q = i / n; return [x - 0.08 - q * 1.28, h, z + Math.sin(q * 4.2 + f) * 0.13 * q]; }; for (let i = 0; i < n; i++) for (const v of [1, -1]) B.S.bild.quad(W(i, g + 4.95), W(i + 1, g + 4.95), W(i + 1, g + 7.93), W(i, g + 7.93), [0, 0.25, 0.97 * v], leucht, B.uv('no_fahne', v > 0 ? 1 - i / n : i / n, 1), B.uv('no_fahne', v > 0 ? 1 - (i + 1) / n : (i + 1) / n, 1), B.uv('no_fahne', v > 0 ? 1 - (i + 1) / n : (i + 1) / n, 0), B.uv('no_fahne', v > 0 ? 1 - i / n : i / n, 0));
    }
    void [r, HELL, wl, GELB];
  },
};
