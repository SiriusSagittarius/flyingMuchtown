/**
 * Hauptstraße 12 (weißes Giebelhaus auf der Terrasse am Kirchplatz) und 14 (Haetham Hair Style, Schiefer), nach Svens Street-View-Bild vom 26.12.2026.
 * Maße aus dem Bild geschätzt; Dächer, Rückseiten und Gassenwände wie im amtlichen Modell. Terrasse und Bogenmauer: kirchplatzBauen in nrw-level.js.
 */
import { farbe, wand, finde, xz } from './much-strasse.js?v=3';
import { seite, bisDach, ortbrett, schrift } from './much-lindenteile.js?v=4';
import { loch, sprossen, stufen, griff, kuebel } from './much-nord37.js?v=9';

const WS = farbe('#f3f3f0'), GB = farbe('#8d99a8'), SR = farbe('#9aa5b3'), RA = farbe('#f4f3ee'), SCH = farbe('#71757f'), SO = farbe('#5a5d68'), ST = farbe('#a7a49e'), EI = farbe('#33373b'), ZI = farbe('#8b8f90');
let nN, nO, hN, hW, hR;
/** grauer Streifen um ein Fenster */
const fasche = (B, W, [a, e, u, h], b = 0.13, col = SR) => { for (const [x, y, v, w] of [[a - b, a - b + 0.03, u - 0.05, h + b], [e + b - 0.03, e + b, u - 0.05, h + b], [a - b, e + b, h + b - 0.03, h + b]]) B.kasten(W, x, y, v, w, 0, 0.012, col); };
const blumen = (B, W, a, e, y) => { B.kasten(W, a - 0.08, e + 0.08, y - 0.22, y - 0.04, 0.05, 0.25, farbe('#2f5a48')); const [x, z] = xz(W, (a + e) / 2, 0.16), r = (e - a) / 2 + 0.1; B.strauch(x, y + 0.02, z, r, 0.14, 0.15, '#4f8a3a', { g: 0.14, dichte: 15 }); B.strauch(x, y + 0.08, z, r, 0.13, 0.17, '#d8303a', { g: 0.1, dichte: 11, kern: false }); };

export const haupt12 = {
  name: 'Hauptstraße 12', nord: true,
  felder: { n12_e: [0.95, 1.5, 90], n12_x: [0.95, 2.5, 40], n12_f: [1.0, 1.1, 90], n12_k: [0.7, 0.8, 80], n12_t: [0.95, 2.4, 90], n12_g: [2.1, 2.4, 90], n12_s: [1.25, 1.75, 90], n12_z: [0.3, 0.2, 120] },
  malen(feld) {
    const gl = ['#5d696f', '#2b3135'], ob = (p, b, y, h, n) => { p.G(0, y, b, h, '#5b666c', '#343c40'); for (let i = 1; i < n; i++) p.R(b * i / n - 0.015, y, 0.03, h, '#f4f3ee'); };
    const engel = (p, x, y, k) => { p.O(x - 0.13 * k, y, 0.13 * k, 0.24 * k, '#8e1f27'); p.O(x + 0.13 * k, y, 0.13 * k, 0.24 * k, '#8e1f27'); p.O(x, y - 0.16 * k, 0.06 * k, 0.06 * k, '#ef6a2c'); p.V([[x - 0.07 * k, y - 0.08 * k], [x + 0.07 * k, y - 0.08 * k], [x + 0.1 * k, y + 0.34 * k], [x - 0.1 * k, y + 0.34 * k]], '#ef6a2c'); };
    feld('n12_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f3ee', fl: 2, spr: [0, 1], d: 0.07, glas: gl })); feld('n12_k', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f3ee', fl: 2, d: 0.07, glas: gl }));
    feld('n12_t', (p, b, h) => { p.R(0, 0, b, h, '#f4f3ee'); p.G(0.08, 0.06, b - 0.16, 0.34, '#5b666c', '#343c40'); for (let i = 1; i < 5; i++) p.R(0.08 + (b - 0.16) * i / 5, 0.06, 0.025, 0.34, '#f4f3ee'); p.R(0.03, 0.46, b - 0.06, h, '#e5e4de'); p.R(0.06, 0.49, b - 0.12, h, '#f4f3ee'); p.G(0.16, 0.62, b - 0.32, 0.5, '#4a4144', '#2f3336'); p.R(0.16, 1.12, b - 0.32, 0.45, '#8f9699'); engel(p, b / 2, 1.18, 0.5); p.R(0.16, 1.72, b - 0.32, 0.5, '#e9e8e2'); p.R(0.1, 1.2, 0.03, 0.2, '#8b8d8c'); });
    feld('n12_g', (p, b, h) => { p.G(0, 0, b, h, '#4a4648', '#565c5f'); for (let i = 0; i < 9; i++) p.R(0.1 + i * 0.23, 0, 0.012, 0.9, i % 2 ? '#a8323c' : '#cfc8b8'); for (let i = 0; i < 9; i++) p.O(0.106 + i * 0.23, 0.35 + (i % 3) * 0.17, 0.05, 0.05, i % 2 ? '#c0483c' : '#d9b36a'); ob(p, b, 0, 0.34, 6); p.R(0, 0.34, b, 0.06, '#f4f3ee'); p.R(0, 0.93, b, h - 0.93, '#838b8d'); schrift(p, 'Ihr Engel in der Region', b / 2, 1.1, 0.12, 1.6, '#ef6a2c', 'italic 700 {}px Arial, sans-serif'); engel(p, b / 2, 1.55, 1.25); p.V([[b * 0.27, 0.4], [b * 0.4, 0.4], [b * 0.15, h], [0, h]], 'rgba(220,232,238,0.08)'); });
    feld('n12_s', (p, b, h) => { p.G(0, 0, b, h, '#4a4648', '#565c5f'); for (let i = 0; i < 5; i++) p.O(0.2 + i * 0.22, 0.42 + (i % 2) * 0.12, 0.05, 0.06, ['#c0483c', '#5b8fb9', '#d9b36a'][i % 3]); ob(p, b, 0, 0.72, 4); p.R(0, 0.35, b, 0.03, '#f4f3ee'); p.R(0, 0.72, b, 0.07, '#f4f3ee'); p.R(0, 0.79, b, h - 0.79, '#838b8d'); p.V([[0.25, 1.22], [0.5, 1.02], [0.72, 1.08], [1.0, 0.98], [1.02, 1.12], [0.72, 1.36], [0.5, 1.4], [0.3, 1.36]], '#ef6a2c'); p.L([[0.5, 1.12], [0.66, 1.26]], 0.02, '#8e1f27'); });
    feld('n12_e', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#f4f3ee', fl: 1, d: 0.08, glas: gl }); p.R(0.08, h * 0.45, b - 0.16, h * 0.55 - 0.08, 'rgba(150,158,160,0.8)'); engel(p, b / 2, h * 0.62, 0.75); }); feld('n12_x', (p, b, h) => p.G(0, 0, b, h, '#5b6064', '#8d9091'));
    feld('n12_z', (p, b, h) => { p.leer(0, 0, b, h); schrift(p, '12', b / 2, 0.17, 0.2, 0.28, '#3f4347'); });
  },
  umbauen(h) { const b = finde(h, 'UrV3'); if (!b) return false; nN = seite(b, [353.33, -35.96], [345.48, -36.66]); nO = seite(b, [352.54, -24.21], [353.33, -35.96]); return b; },
  bauen(B) {
    const { K } = B, N = nN, O = nO, T = -6.93, tief = 0.16, fe = (a, e, u, h, bild, m = {}) => ({ q: [a, e, u, h], bild, tief, col: WS, bank: { col: farbe('#d9dadb'), vor: 0.06, dick: 0.05, ueber: 0.05 }, ...m });
    const seiteBauen = (W, tuer, gross, klein, unten, oben, giebel) => {
      const o = [...oben.map((s) => fe(s, s + 1.0, -2.75, -1.65, 'n12_f')), ...unten.map((s) => fe(s, s + 0.95, -6.0, -4.6, 'n12_f')), ...giebel.map((s) => fe(s, s + 0.7, 0.1, 0.9, 'n12_k')), loch(tuer, tuer + 0.98, T + 0.17, T + 2.6, 'n12_t', tief, WS), loch(...gross, 'n12_g', 0.3, WS), loch(...klein, 'n12_s', 0.3, WS)];
      B.mauer('putz', W, bisDach(W, 0, W.l, -8.6), WS, o); for (const x of o) if (x.q[3] < 0) fasche(B, W, x.q); for (const s of oben) blumen(B, W, s, s + 1.0, -2.75);
      sprossen(B, W, gross, { y: [gross[3] - 0.38], o: -0.12, b: 0.07 }); sprossen(B, W, klein, { y: [klein[3] - 0.76], o: -0.12, b: 0.07 }); for (const q of [gross, klein]) B.kasten(W, q[0] - 0.13, q[1] + 0.13, q[2] - 0.08, q[2], 0, 0.1, GB);
      B.kasten(W, 0, tuer - 0.05, -8.6, T + 0.42, 0, 0.025, GB); B.kasten(W, tuer + 1.03, W.l, -8.6, Math.min(T + 0.42, gross[2] - 0.08), 0, 0.025, GB);
      B.kasten(W, 0, W.l, -3.42, -3.27, 0, 0.09, GB); B.kasten(W, 0, W.l, -3.27, -3.22, 0, 0.12, farbe('#a5afbb')); stufen(B, W, tuer - 0.2, tuer + 1.2, [[-0.16, 0.32, T + 0.17]], -8.6, ST);
      // Glasdach auf zwei Haltern
      const y = T + 2.85; B.kasten(W, tuer - 0.45, tuer + 1.45, y, y + 0.025, 0.02, 0.75, farbe('#9fb2ba')); for (const s of [tuer - 0.25, tuer + 1.25]) { K.stange(W.E(s, y - 0.02, 0.02), W.E(s, y - 0.02, 0.72), 0.018, EI, { n: 5 }); K.stange(W.E(s, y - 0.25, 0.02), W.E(s, y - 0.02, 0.4), 0.014, EI, { n: 5 }); } griff(B, W, tuer + 0.13, T + 1.0, -0.13);
    };
    seiteBauen(N, 1.0, [2.9, 4.95, T + 0.22, T + 2.58], [5.72, 6.95, T + 0.78, T + 2.5], [], [1.5, 3.55, 5.65], [2.95, 4.15]); ortbrett(B, N, farbe('#5b626c'), 0.2, 0.2); B.kasten(N, 0, N.l, -1.42, -1.36, 0, 0.05, SR); B.tafel(N, 'n12_z', 0.2, 0.5, T + 2.15, T + 2.35, 0.015);
    // Platzseite nach Svens Fotos vom 26.12.2026: zwei Fenster, Nische mit Treppe, Schaufenster, oben vier Fenster in einer Reihe
    { const u = [[2.05, 3.0], [4.65, 5.55]].map(([a, e]) => fe(a, e, -5.85, -4.35, 'n12_e')), o = [2.0, 4.6, 7.85, 10.2].map((s) => fe(s, s + 0.9, -2.75, -1.75, 'n12_f')), ni = [7.35, 8.3, -7.05, -4.55], sf = [8.95, 10.55, T + 0.25, T + 2.6];
      B.mauer('putz', O, bisDach(O, 0, O.l, -8.6), WS, [...u, ...o, loch(...ni, 'n12_x', 1.5, WS), loch(...sf, 'n12_g', 0.3, WS)]); for (const x of [...u, ...o]) fasche(B, O, x.q); fasche(B, O, sf); sprossen(B, O, sf, { y: [sf[3] - 0.38], o: -0.12, b: 0.07 }); B.kasten(O, 0, O.l, -3.42, -3.27, 0, 0.09, GB); B.kasten(O, 0, O.l, -3.27, -3.22, 0, 0.12, farbe('#a5afbb')); for (const [a, e] of [[0, 7.33], [8.32, O.l]]) B.kasten(O, a, e, -8.6, T + 0.2, 0, 0.025, GB);
      for (let i = 0; i < 6; i++) B.kasten(O, 7.35, 8.3, -7.4, -6.95 + i * 0.17, -1.5, -0.05 - i * 0.24, ST); K.stange(O.E(8.24, -6.1, -0.05), O.E(8.24, -5.2, -1.4), 0.02, farbe('#e5e4df'), { n: 6 });
      B.kasten(O, 6.45, 7.0, -6.0, -4.95, 0, 0.05, farbe('#7f8689')); for (const y of [-5.35, -5.75]) B.kasten(O, 6.52, 6.93, y - 0.12, y + 0.14, 0.05, 0.056, farbe('#c9cdcd')); const [x, z] = xz(O, 8.6, 0.4); kuebel(B, x, z, B.Hb(x, z), 0.5, '#3f6a3a'); }
    B.rinne(O.E(-0.1, -1.42, 0.3), O.E(O.l + 0.1, -1.42, 0.3), 0.07, ZI);
    // Terrasse: hohe Pflanzen, Tisch mit zwei Klappstühlen
    for (const [s, g] of [[2.45, 1.5], [6.4, 0.9]]) { const [x, z] = xz(N, s, 0.75); kuebel(B, x, z, T, g, '#5f9a3c'); }
    { const H = farbe('#6b4a3c'), [x, z] = xz(N, 4.1, 1.1); K.box(x, T + 0.7, z, 0.7, 0.035, 0.7, N.t[0], N.t[2], H); K.stange([x, T, z], [x, T + 0.7, z], 0.025, ZI, { n: 6 }); K.box(x, T, z, 0.45, 0.02, 0.45, 1, 0, ZI); for (const d of [-0.75, 0.75]) { const s = 4.1 + d; B.kasten(N, s - 0.2, s + 0.2, T + 0.42, T + 0.45, 0.88, 1.3, H); for (const y of [0.55, 0.67, 0.79]) B.kasten(N, s + (d < 0 ? -0.22 : 0.19), s + (d < 0 ? -0.19 : 0.22), T + y, T + y + 0.08, 0.88, 1.3, H); for (const u of [-0.18, 0.18]) for (const v of [0.92, 1.26]) K.stange(N.E(s + u, T, v), N.E(s - u * 0.6, T + 0.43, v), 0.012, ZI, { n: 4 }); } }
    // Treppe in der Gasse zwischen den Häusern
    { const X = wand([345.45, -37.6], [343.75, -37.6]), n = 6, u = B.Hb(344.6, -38), h = (-6.95 - u) / n; for (let i = 0; i < n; i++) B.stufe([[0, -i * 0.32], [X.l, -i * 0.32], [X.l, -3.4], [0, -3.4]].map(([s, o]) => xz(X, s, o)), u + (i + 1) * h, -9, farbe('#8b8178'), { stoff: 'beton' }); const G = wand([345.4, -34.6], [343.8, -34.5]); B.mauer('putz', G, [0, G.l, -7.2, -4.3], WS, []); B.kasten(G, 0.45, 1.3, -6.95, -4.85, 0, 0.04, farbe('#d9dadb')); for (let s = 0.5; s < 1.28; s += 0.1) B.kasten(G, s, s + 0.012, -6.9, -4.9, 0.04, 0.045, SR); B.kasten(G, 0, G.l, -4.35, -4.22, 0, 0.1, farbe('#c9cbcc')); }
    // dünne Pfosten am Bordstein
    for (const [x, z] of POLLER) { const h = B.Hb(x, z); K.stange([x, h - 0.1, z], [x, h + 0.95, z], 0.045, EI, { n: 10 }); K.stange([x, h + 0.95, z], [x, h + 1.0, z], 0.055, EI, { n: 10 }); K.hindKreis(x, z, 0.06, h, h + 1, 1); }
  },
};
const POLLER = [[350.2, -42.0], [346.4, -40.9], [342.6, -39.9], [338.8, -39.0], [335.0, -38.5]];

export const haetham = {
  name: 'Haetham Hair Style', nord: true,
  felder: { n14_f: [1.0, 1.5, 80], n14_k: [0.72, 0.9, 80], n14_w: [3.55, 2.0, 80], n14_t: [1.3, 2.35, 80], n14_s: [2.3, 0.5, 130], n14_p: [0.36, 2.2, 110], n14_l: [1.35, 0.42, 130], n14_v: [0.44, 0.44, 120], n14_q: [0.6, 0.16, 140], n14_h: [1.0, 1.1, 80] },
  malen(feld) {
    const G = '700 {}px Georgia, serif', gold = '#d2ac57';
    feld('n14_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f3ee', fl: 2, spr: [0, 2], d: 0.09, stoff: 'halb', glas: ['#7a858b', '#434b50'] })); feld('n14_k', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f3ee', fl: 2, spr: [0, 1], d: 0.08, glas: ['#7a858b', '#434b50'] }));
    feld('n14_w', (p, b, h) => { p.G(0, 0, b, h, '#34383b', '#4d5052'); for (let i = 0; i < 4; i++) { const x = 0.45 + i * 0.88; p.O(x, 0.2, 0.2, 0.05, '#fff4d6'); p.R(x - 0.25, 0.4, 0.5, 0.75, '#a9b8bd'); p.R(x - 0.2, 1.0, 0.4, 0.35, '#1c1c1e'); } p.R(0, 1.3, b, 0.7, '#141414'); for (const x of [b * 0.27, b * 0.77]) { schrift(p, 'HAETHAM', x, 1.6, 0.19, 1.0, gold, G); schrift(p, 'HAIR STYLE', x, 1.76, 0.11, 0.8, gold, G); } p.R(0.1, 1.86, b - 0.2, 0.015, gold); p.V([[0.6, 0], [1.1, 0], [0.5, 1.3], [0, 1.3]], 'rgba(220,232,238,0.1)'); });
    feld('n14_t', (p, b, h) => { p.G(0, 0, b, h, '#2f3336', '#4a4c4c'); p.O(b / 2, 0.2, 0.25, 0.05, '#fff4d6'); p.R(0.75, 0.6, 0.4, 0.8, '#8a959a'); p.R(0.7, 1.4, 0.5, 0.6, '#5a4632'); p.R(0, h - 0.25, b, 0.25, '#7a7268'); });
    feld('n14_s', (p, b, h) => { p.R(0, 0, b, h, '#121212'); p.R(0.03, 0.03, b - 0.06, 0.014, gold); p.R(0.03, h - 0.044, b - 0.06, 0.014, gold); schrift(p, 'HAETHAM', b / 2, 0.29, 0.29, 1.7, gold, G); schrift(p, 'HAIR STYLE', b / 2, 0.43, 0.13, 1.1, gold, G); });
    feld('n14_l', (p, b, h) => { p.R(0, 0, b, h, '#2f7a4a'); p.V([[0.04, h / 2], [0.24, 0.05], [0.24, h - 0.05]], '#f0c64a'); schrift(p, 'LANDFUXX', 0.78, 0.2, 0.2, 1.0, '#f0c64a'); schrift(p, 'MARKT', 0.62, 0.38, 0.18, 0.62, '#f0c64a'); p.R(1.0, 0.27, 0.28, 0.08, '#d23a32'); }); feld('n14_h', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f3ee', fl: 2, d: 0.08, stoff: 'halb', glas: ['#7a858b', '#434b50'] }));
    feld('n14_v', (p, b, h) => { p.leer(0, 0, b, h); p.O(b / 2, h / 2, 0.215, 0.215, '#e2b13c'); p.O(b / 2, h / 2, 0.2, 0.2, '#c9302c'); p.O(b / 2, h / 2, 0.16, 0.16, '#1f4f9c'); for (const k of [-1, 1]) p.L([[b / 2 - 0.12, h / 2 - 0.12 * k], [b / 2 + 0.12, h / 2 + 0.12 * k]], 0.035, '#c9302c'); }); feld('n14_q', (p, b, h) => { p.R(0, 0, b, h, '#7a2f2c'); schrift(p, 'Kompsgasse', b / 2, 0.115, 0.11, 0.52, '#f4f0e6'); });
    feld('n14_p', (p, b, h) => { p.R(0, 0, b, h, '#121212'); p.V([[0.1, 0.32], [0.18, 0.08], [0.26, 0.32]], gold); schrift(p, 'HAETHAM', b / 2, 0.45, 0.08, 0.32, gold, G); schrift(p, 'HAIR STYLE', b / 2, 0.52, 0.05, 0.28, gold, G); for (let i = 0; i < 20; i++) { p.R(0.04, 0.62 + i * 0.073, 0.13 + (i * 7 % 5) * 0.015, 0.014, '#d9d4c4'); p.R(0.26, 0.62 + i * 0.073, 0.06, 0.014, gold); } });
  },
  umbauen(h) { const b = finde(h, 'UrAc'); if (!b) return false; hN = seite(b, [343.65, -36.49], [333.89, -37.02]); hW = seite(b, [333.89, -37.02], [333.54, -30.45], [[0, -2.32], [6.58, -2.35]]); hR = seite(b, [333.54, -30.45], [333.27, -25.36], [[0, -2.35], [5.1, -2.34]]); return b; },
  bauen(B) {
    const { K } = B, W = hN, L = W.l, FB = -7.08, S1 = [0.5, 3.95, -6.88, -4.9], S2 = [6.15, 9.55, -6.88, -4.9], T = [4.45, 5.75, FB, -4.8], RO = farbe('#8a4a3c');
    const f = (a, e, u, h, bild) => ({ q: [a, e, u, h], bild, tief: 0.13, col: WS, bank: { col: WS, vor: 0.07, dick: 0.06, ueber: 0.08 } }), ob = [[1.3, 2.3], [2.75, 3.75], [5.35, 6.35], [7.6, 8.6]].map(([a, e]) => f(a, e, -3.35, -1.85, 'n14_f')), gi = [[2.95, 3.67], [6.2, 6.92]].map(([a, e]) => f(a, e, -0.95, -0.05, 'n14_k'));
    B.mauer('schiefer', W, bisDach(W, 0, L, -4.45), SCH, [...ob, ...gi]);
    for (const { q: [a, e, u, h] } of [...ob, ...gi]) for (const [x, y, v, w] of [[a - 0.1, a, u - 0.06, h + 0.1], [e, e + 0.1, u - 0.06, h + 0.1], [a - 0.1, e + 0.1, h, h + 0.1]]) B.kasten(W, x, y, v, w, 0, 0.06, WS); for (const { q: [a, e, u] } of ob) B.kasten(W, a, e, u, u + 0.16, 0.02, 0.17, RO);
    // Zierbänder mit hellen Rauten, Stern, Schieferstufe über dem Laden
    for (const [u, h, a, e] of [[-1.62, -1.54, 0.7, 8.9], [-1.2, -1.12, 1.25, 8.4], [-4.0, -3.94, 0.15, L - 0.15]]) B.kasten(W, a, e, u, h, 0, 0.055, farbe('#5a5e68')); for (let s = 1.3; s < 8.4; s += 0.24) B.fachwerk(W, [{ von: [s, -1.45], bis: [s, -1.28], b: 0.09 }], farbe('#c3c9cc'), 0.035);
    { const s = 4.95, y = -0.5; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; B.fachwerk(W, [{ von: [s, y], bis: [s + 0.27 * Math.cos(a), y + 0.27 * Math.sin(a)], b: 0.1 }], farbe('#c3c7b8'), 0.035); } for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + Math.PI / 6; B.fachwerk(W, [{ von: [s - 0.23 * Math.cos(a), y - 0.23 * Math.sin(a)], bis: [s + 0.23 * Math.cos(a), y + 0.23 * Math.sin(a)], b: 0.06 }], farbe('#5f7a4c'), 0.05); } }
    B.schraege('schiefer', [W.E(-0.05, -4.5, 0.3), W.E(L + 0.05, -4.5, 0.3), W.E(L + 0.05, -4.0, 0.02), W.E(-0.05, -4.0, 0.02)], SCH, { unten: WS, tief: 0.05 }); B.kasten(W, -0.05, L + 0.05, -4.58, -4.5, 0, 0.32, WS); B.kasten(W, 4.35, 5.95, -4.42, -3.86, 0.1, 0.33, farbe('#e9e9e6')); for (let y = -4.36; y < -3.9; y += 0.09) B.kasten(W, 4.4, 5.9, y, y + 0.012, 0.33, 0.336, ZI);
    // Laden: weißer Rahmen, dunkler Sockel, Sprossenfenster, zurückliegende Tür über Stufen
    B.mauer('putz', W, [0, L, FB, -4.45], WS, [loch(...S1, 'n14_w', 0.5, WS), loch(...S2, 'n14_w', 0.5, WS), loch(...T, 'n14_t', 1.0, WS)]); for (const [a, e] of [[0, T[0]], [T[1], L]]) B.mauer('putz', W, [a, e, -9.2, FB], SO, [], { o: 0.05 });
    for (const q of [S1, S2]) { const w = (q[1] - q[0]) / 6, m = (q[0] + q[1]) / 2; sprossen(B, W, q, { s: [1, 2, 4, 5].map((i) => q[0] + i * w), y: [-5.55, -6.2], b: 0.045, o: -0.1, d: 0.05 }); B.kasten(W, m - 0.07, m + 0.07, q[2], q[3], -0.16, -0.05, WS); B.tafel(W, 'n14_w', q[0] + 0.02, q[1] - 0.02, q[2], q[3], -0.3); B.kasten(W, q[0] - 0.08, q[1] + 0.08, q[2] - 0.08, q[2], 0, 0.12, WS); }
    sprossen(B, W, T, { s: [T[0] + 0.43, T[0] + 0.87], y: [-6.5, -5.95, -5.4], b: 0.05, o: -0.8 }); griff(B, W, T[0] + 0.2, -6.1, -0.78);
    { const g = B.Hb(...xz(W, 5.1, 1)), n = Math.max(3, Math.round((FB - g) / 0.17)), d = (FB - g) / n, li = [[-1.0, 0.06, FB]]; for (let i = 1; i < n; i++) li.push([0.06 + (i - 1) * 0.3, 0.06 + i * 0.3, FB - i * d]); stufen(B, W, T[0] - 0.12, T[1] + 0.12, li, -9.2, farbe('#a8988c')); const y = FB + 0.95; K.balken(W.E(T[1] - 0.04, y, -0.7), W.E(T[1] - 0.04, y - 0.45, 0.5), 0.06, 0.08, farbe('#6b3a30')); K.stange(W.E(T[1] - 0.04, y - 0.45, 0.45), W.E(T[1] - 0.04, FB - 2 * d, 0.45), 0.02, EI, { n: 6 }); }
    B.kasten(W, 0.04, 0.42, -6.95, -4.72, 0, 0.05, farbe('#121212')); B.tafel(W, 'n14_p', 0.05, 0.41, -6.93, -4.74, 0.056);
    B.kasten(W, 3.95, 6.25, -4.98, -4.48, 0.33, 0.42, farbe('#121212')); B.tafel(W, 'n14_s', 3.95, 6.25, -4.98, -4.48, 0.427);
    for (const s of [4.2, 6.02]) { const [x, z] = xz(W, s, 0.62), y = -5.2; K.stange(W.E(s, y + 0.42, 0.3), [x, y + 0.42, z], 0.018, EI, { n: 5 }); K.box(x, y, z, 0.17, 0.26, 0.17, 1, 0, farbe('#efe9d0')); K.box(x, y + 0.26, z, 0.27, 0.05, 0.27, 1, 0, EI); K.box(x, y + 0.31, z, 0.15, 0.09, 0.15, 1, 0, EI); K.box(x, y - 0.04, z, 0.2, 0.04, 0.2, 1, 0, EI); for (const u of [-0.085, 0.085]) for (const v of [-0.085, 0.085]) K.stange([x + u, y, z + v], [x + u, y + 0.26, z + v], 0.01, EI, { n: 4 }); }
    // Seite zur Gasse (Svens Bild vom 26.12.2026): Schaufenster über Eck, Schieferfeld, dahinter weiß gestrichener Backstein, keine Tür
    { const S = hW, R = hR, E = 4.2, q = [0.55, 4.0, -6.88, -4.9], BK = farbe('#d9d9d6'); B.mauer('putz', S, [0, E, FB, -4.45], WS, [loch(...q, 'n14_w', 0.5, WS)]); B.mauer('putz', S, [0, E, -9.2, FB], SO, [], { o: 0.05 });
      sprossen(B, S, q, { s: [1, 2, 4, 5].map((i) => q[0] + i * 0.575), y: [-5.55, -6.2], b: 0.045, o: -0.1, d: 0.05 }); { const m = (q[0] + q[1]) / 2; B.kasten(S, m - 0.07, m + 0.07, q[2], q[3], -0.16, -0.05, WS); B.kasten(S, q[0] - 0.05, q[1] + 0.05, q[2] - 0.08, q[2], 0, 0.1, WS); }
      B.mauer('schiefer', S, [0, E, -4.45, -2.33], SCH, []); B.schraege('schiefer', [S.E(-0.3, -4.5, 0.3), S.E(E, -4.5, 0.3), S.E(E, -4.0, 0.02), S.E(-0.02, -4.0, 0.02)], SCH, { unten: WS, tief: 0.05 }); B.kasten(S, -0.32, E + 0.02, -4.58, -4.5, 0, 0.32, WS);
      for (const [a, e, u, h] of [[0.3, 3.95, -3.86, -3.8], [0.3, 3.95, -2.62, -2.56], [0.3, 0.36, -3.86, -2.56], [3.89, 3.95, -3.86, -2.56]]) B.kasten(S, a, e, u, h, 0, 0.03, farbe('#4c5058'));
      B.kasten(S, 0.04, 0.46, -6.98, -4.7, 0, 0.05, farbe('#121212')); B.tafel(S, 'n14_p', 0.06, 0.44, -6.95, -4.72, 0.056); B.tafel(S, 'n14_l', 0.06, 1.41, -7.52, -7.1, 0.058); B.kasten(S, 2.85, 3.35, -7.5, -7.2, 0.045, 0.056, farbe('#1f2124'));
      B.mauer('klinker', S, [E, S.l, -9.2, -2.33], BK, []); B.mauer('klinker', R, [0, R.l, -9.2, -2.34], BK, [f(1.6, 2.6, -6.1, -5.0, 'n14_h'), f(1.6, 2.6, -3.7, -2.75, 'n14_h')]); for (const [w, a] of [[S, E], [R, 0]]) B.mauer('putz', w, [a, w.l, -9.2, -7.3], SO, [], { o: 0.03, fest: false }); B.fallrohr(S, E + 0.12, -2.4, 0.08, -7.9, { col: ZI });
      // Laterne, Schaltkasten, Halteverbot mit Straßenschild
      { const [x, z] = xz(S, 4.6, 0.3), g = B.Hb(x, z), a = xz(S, 4.2, 0.55); K.stange([x, g, z], [x, g + 4.6, z], 0.05, EI, { n: 8 }); K.stange([x, g + 4.6, z], [a[0], g + 4.75, a[1]], 0.035, EI, { n: 6 }); K.stange([a[0], g + 4.58, a[1]], [a[0], g + 4.8, a[1]], 0.27, EI, { n: 10, r1: 0.06 }); K.stange([a[0], g + 4.5, a[1]], [a[0], g + 4.58, a[1]], 0.12, farbe('#f1ead2'), { n: 10, r1: 0.22 }); }
      { const g = B.Hb(...xz(S, 5.3, 0.3)); B.kasten(S, 4.95, 5.6, g - 0.1, g + 1.35, 0.06, 0.38, farbe('#cfcfc6')); B.kasten(S, 4.92, 5.63, g + 1.35, g + 1.4, 0.04, 0.42, farbe('#b9b9b0')); B.kasten(S, 5.05, 5.08, g + 0.7, g + 0.8, 0.38, 0.4, farbe('#2b2d30')); }
      { const x = 331.0, z = -35.75, g = B.Hb(x, z), T1 = wand([x + 0.22, z - 0.05], [x - 0.22, z - 0.05]), T2 = wand([x - 0.22, z + 0.05], [x + 0.22, z + 0.05]); K.stange([x, g, z], [x, g + 2.9, z], 0.03, farbe('#a5a9ac'), { n: 8 }); for (const t of [T1, T2]) B.tafel(t, 'n14_v', 0, t.l, g + 1.95, g + 2.39, 0); B.kasten(T1, -0.42, 0.18, g + 2.6, g + 2.76, -0.02, 0, farbe('#7a2f2c')); B.tafel(T1, 'n14_q', -0.42, 0.18, g + 2.6, g + 2.76, 0.006); } }
    { const h = B.Hb(...xz(W, 2.3, 0.3)); B.kasten(W, 2.05, 2.5, h + 0.2, h + 0.4, 0.045, 0.056, farbe('#1f2124')); }
  },
};
