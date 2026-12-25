/**
 * Hauptstraße 29: Goldschmiede Peter Stapf, nach Svens Foto vom 25.12.2026 (von oben aus dem Fenster von Nr. 28), Treppe und Erdgeschoss dazu
 * nach dem Bild aus seinem Video, Giebel und Traufe nach dem Klement-Bild.
 * Oben Schiefer mit vier weißen Fenstern, 10 cm vor dem dunklen Fachwerk im Erdgeschoss; links die Haustür mit Terrazzostufen, in der Mitte das
 * Schaufenster, rechts der zurückgesetzte Ladeneingang mit gefliester Treppe, Geländer, Mühlstein und Ausstellkasten.
 * Hinten bleibt das amtliche Modell. Wandrahmen: V Straßenfront (s von Westen nach Osten), G Ostgiebel über dem Dach von Nr. 27.
 */
import { farbe, dunkler, wand, finde, xz, begraben, linieWeg, ohneGaube, teile } from './much-strasse.js?v=1';
import { nord, kranz } from './much-nord.js?v=1';

const V = wand([247.89, -45.9], [257.07, -45.77]), L = V.l, SO = 0.1, G = wand(xz(V, L, SO), [257.2, -55.74]);
/** Dach vorn: Höhe über der Wand, First */
const FO = -4.35, FY = 4.19, DY = (o) => 1.42 - o * 0.6368;
/** Ladeneingang: Rückwand, Stufen [s0, s1, Höhe] vom Podest links hinunter nach rechts */
const E0 = 5.98, E1 = 8.4, E2 = 8.7, EB = -1.2, ED = -1.7, KN = -3.5, STUFEN = [[E0, 6.85], [6.85, 7.1], [7.1, 7.34], [7.34, 7.59], [7.59, 7.83], [7.83, 8.13], [8.13, E1]].map(([a, e], i) => [a, e, KN - i * 0.18]);
/** Haustür: Stufen aus Terrazzo, Vorderkanten und Höhen */
const HO = [-0.42, -0.36, -0.19, 0, 0.26], HY = [-3.56, -3.82, -4.05, -4.28];
const FENSTER = [[0.38, 1.34], [2.6, 3.55], [3.9, 4.87], [6.76, 7.75]], re = (y0, y1, ...p) => p.map(([a, e]) => [[a, y0], [e, y0], [e, y1], [a, y1]]);
const FELDER = [
  [[0.29, -1.45], [1.33, -1.44], [1.33, -1.31], [0.29, -1.33]],
  [[1.46, -2.31], [1.65, -2.29], [1.65, -1.32], [1.45, -1.32]], [[1.46, -3.48], [1.66, -3.47], [1.64, -2.46], [1.46, -2.46]], [[1.83, -2.3], [2.13, -2.31], [2.3, -1.32], [1.82, -1.32]], [[1.86, -3.49], [1.95, -3.48], [2.1, -2.45], [1.83, -2.45]],
  [[2.29, -2.31], [2.55, -2.31], [2.54, -1.33], [2.45, -1.32]], [[2.1, -3.48], [2.56, -3.48], [2.56, -2.47], [2.25, -2.47]], ...re(-1.52, -1.31, [2.68, 3.03], [3.17, 3.68], [3.82, 4.37], [4.47, 4.85]),
  [[5.01, -2.28], [5.28, -2.29], [5.06, -1.32], [4.98, -1.31]], [[5.09, -3.5], [5.56, -3.49], [5.31, -2.43], [5.02, -2.42]], [[5.45, -2.3], [5.73, -2.3], [5.72, -1.31], [5.2, -1.31]], [[5.72, -3.49], [5.81, -3.5], [5.75, -2.44], [5.48, -2.44]],
  ...re(-1.57, -1.38, [5.9, 6.38], [6.5, 6.91], [7.04, 7.46], [7.58, 8.0], [8.11, 8.6]), [[9.0, -2.27], [9.15, -2.28], [9.15, -1.28], [8.94, -1.28]], [[9.07, -3.5], [9.15, -3.5], [9.15, -2.41], [9.01, -2.39]],
];
let bereit = false;

export default {
  name: 'Hauptstraße 29', nord: true,
  felder: { n29_f1: [0.82, 1.01, 140], n29_f2: [0.82, 1.01, 140], n29_f3: [0.82, 1.01, 140], n29_f4: [0.82, 1.01, 140], n29_tu: [0.96, 1.99, 130], n29_tz: [1.3, 0.3, 150], n29_fl: [2.72, 1.25, 100], n29_gt: [0.76, 1.72, 110], n29_ws: [0.72, 0.36, 170], n29_si: [0.38, 0.4, 200], n29_nr: [0.21, 0.19, 200], n29_kl: [0.45, 0.35, 60] },
  malen(feld) {
    // ---- obere Fenster: zwei Flügel, je eine Quersprosse, darunter die schräge weiße Bank ----
    [[0, 0.41, 0.41, 0.165, 1], [1, 0.41, 0.36, 0.14, 0], [2, 0.41, 0.36, 0.14, 0], [3, 0.36, 0.37, 0.15, 1]].forEach(([i, x, y, rad, vorn]) => feld(`n29_f${i + 1}`, (p, b, h) => {
      p.fenster(0, 0, b, 0.9, { f: '#e4e3de', d: 0.085, fl: 2, mitte: 0.13, glas: ['#434d50', '#20262a'] }); p.V([[0.09, 0.62], [0.33, 0.5], [0.33, 0.78], [0.09, 0.81]], 'rgba(150,158,160,0.28)'); p.V([[0.49, 0.1], [0.7, 0.1], [0.55, 0.42], [0.49, 0.44]], 'rgba(120,130,134,0.25)');
      for (const a of [0.085, b / 2 + 0.065]) { p.R(a, 0.43, b / 2 - 0.15, 0.028, '#e4e3de'); p.R(a, 0.458, b / 2 - 0.15, 0.006, 'rgba(60,60,56,0.5)'); } p.R(b / 2 - 0.004, 0.02, 0.008, 0.86, 'rgba(70,68,62,0.4)'); p.R(0, 0.87, b, h - 0.87, '#d9d7d0'); p.R(0, 0.862, b, 0.012, 'rgba(60,58,52,0.45)');
      kranz(p, x, y, rad, vorn ? {} : { matt: 0.6, lichter: 24 });
    }));
    // ---- Haustür: rotbraunes Holz, schmale dunkle Scheibe ----
    feld('n29_tu', (p, b, h) => {
      p.R(0, 0, b, h, '#6b4234'); p.G(0.05, 0, b - 0.09, h, '#7d4b3b', '#8f5946', '#80503f', '#66402f'); for (let i = 0; i < 90; i++) p.R(0.06 + p.r() * (b - 0.14), p.r() * h, 0.004 + p.r() * 0.01, 0.1 + p.r() * 0.5, p.r() < 0.5 ? 'rgba(40,12,6,0.10)' : 'rgba(190,96,64,0.08)');
      p.R(0.11, 0, 0.012, h, 'rgba(24,8,4,0.55)'); p.R(b - 0.05, 0, 0.05, h, '#573428'); for (const x of [0.33, 0.66]) p.R(x, 0.02, 0.008, 1.4, 'rgba(24,8,4,0.4)'); for (const y of [1.42, 1.69]) { p.R(0.12, y, b - 0.17, 0.014, 'rgba(24,8,4,0.55)'); p.R(0.12, y + 0.014, b - 0.17, 0.008, 'rgba(200,110,80,0.2)'); } p.R(0.12, 1.72, b - 0.17, h - 1.72, '#5a3a30');
      p.R(0.42, 0.14, 0.16, 1.13, '#4c2d22'); p.G(0.435, 0.155, 0.13, 1.1, '#23282b', '#2f3639', '#1b1f22'); p.O(0.86, 1.02, 0.014, 0.014, '#b9b4a8'); p.O(0.86, 0.78, 0.01, 0.01, '#8d877b');
    });
    feld('n29_tz', (p, b, h) => { p.R(0, 0, b, h, '#8f7d68'); for (let i = 0; i < 2600; i++) p.O(p.r() * b, p.r() * h, 0.003 + p.r() * 0.007, 0.003 + p.r() * 0.005, ['#5b4a3a', '#b7a287', '#74624f', '#cbb99d', '#473a2e', '#9c866c'][i % 6], p.r() * 3); });
    // ---- helle Fliesen mit dunklen Fugen: Podest und Stufen ----
    feld('n29_fl', (p, b, h) => { const X = [0, 0.29, 0.58, 0.87, 1.12, 1.36, 1.61, 1.85, 2.15, 2.44, b], Y = [0, 0.3, 0.6, 0.9, 1.2, h]; p.R(0, 0, b, h, '#5e534d'); for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Y.length; j++) { const f = 200 + p.r() * 16; p.R(X[i] + 0.004, Y[j] + 0.004, X[i + 1] - X[i] - 0.008, Y[j + 1] - Y[j] - 0.008, `rgb(${f | 0},${f - 11 | 0},${f - 20 | 0})`); } for (let i = 0; i < 160; i++) p.R(p.r() * b, p.r() * h, 0.02 + p.r() * 0.08, 0.01 + p.r() * 0.03, 'rgba(110,94,84,0.07)'); });
    feld('n29_gt', (p, b, h) => { p.R(0, 0, b, h, '#3c4654'); p.G(0.07, 0.07, b - 0.14, h - 0.2, '#3b4346', '#2b3134', '#22282b', '#363e40'); p.V([[0.07, 0.35], [0.4, 0.2], [0.5, 1.0], [0.07, 1.2]], 'rgba(130,142,146,0.2)'); p.R(0.36, 0.5, 0.012, h - 0.63, 'rgba(150,158,160,0.35)'); p.R(b - 0.13, 0.86, 0.09, 0.02, '#c3c6c6'); p.R(b - 0.055, 0.82, 0.02, 0.12, '#a9adad'); });
    feld('n29_ws', (p, b, h) => { p.leer(0, 0, b, h); p.T('Peter Stapf', b / 2, 0.09, 0.075, 0.62, '#f2f3f1', '700 {}px Arial, Helvetica, sans-serif'); p.T('Goldschmiede', b / 2, 0.22, 0.05, 0.5, '#e4e6e3', '600 {}px Arial, Helvetica, sans-serif'); });
    feld('n29_si', (p, b, h) => { p.R(0, 0, b, h, '#c9cbc8'); p.R(0.012, 0.012, b - 0.024, h - 0.024, '#ecece7'); p.T('Peter Stapf', b / 2, 0.16, 0.042, 0.28, '#3c4046', '700 {}px Georgia, serif'); p.T('GOLDSCHMIEDE', b / 2, 0.24, 0.026, 0.29, '#8a7442', '700 {}px Arial, sans-serif'); p.R(0.05, 0.075, b - 0.1, 0.004, '#a8935c'); p.R(0.05, 0.325, b - 0.1, 0.004, '#a8935c'); });
    feld('n29_nr', (p, b, h) => { p.leer(0, 0, b, h); p.T('29', b / 2 + 0.008, h / 2 + 0.01, 0.155, 0.19, 'rgba(120,122,126,0.9)', '800 {}px Arial, Helvetica, sans-serif'); p.T('29', b / 2, h / 2, 0.155, 0.19, '#34373c', '800 {}px Arial, Helvetica, sans-serif'); });
    feld('n29_kl', (p, b, h) => { p.G(0, 0, b, h, '#22272e', '#343c46'); for (let x = 0.06; x < b; x += 0.09) p.R(x, 0, 0.016, h, '#1b1f25'); });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'AL1000UrKc'); if (!b) return false; ohneGaube(gauben, b);
    linieWeg(b, V.a, V.b); begraben(b, (q) => q.every(([x]) => x > 257)); b.r = b.r.filter((p) => !p.some((v, i) => i % 3 === 2 && v > -46));
    // eigene Körper zum Anstoßen: der Ladeneingang bleibt frei, darüber hängt das Obergeschoss (Ringe in bauen)
    b.k = [[0.55, ...[V.a, xz(V, E0, 0), xz(V, E0, EB), xz(V, E2, EB), xz(V, E1, 0), V.b, [257.2, -55.74], [249.64, -55.87], [249.62, -54.57], [248.22, -54.59], [248.24, -55.89], [247.89, -55.89]].flat()]];
    for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5, v = Math.min(EB, 0.3 + (FO - 0.3) * t), h = -9.95 + (FO + 9.95) * t; b.k.push([1.23 + (FY - 1.23) * (i + 1) / 5, ...[xz(V, 0, v), xz(V, L, v), xz(V, L, h), xz(V, 0, h)].flat()]); }
    return b;
  },
  gelaende(D) { const { x0, z0, nx, hmin, scale } = D.meta.terrain, i = (x, z) => (z - z0) * nx + x - x0; for (const [x, y] of [[246, -4.27], [247, -4.46]]) D.q[i(x, -46)] = Math.round((y - hmin) / scale); for (let x = 248; x <= 257; x++) for (const z of [-46, -47, -48]) D.q[i(x, z)] = D.q[i(x, -45)]; },   // an der Hauswand lag der Gehweg einen halben Meter zu hoch
  hoehe(x, z) {
    if (!bereit || x < 247.5 || x > 257.5 || z < -47.4 || z > -45.4) return null; const [s, o] = V.lage(x, z);
    if (o > 0 && o < HO[4] + 0.02 && s > 0.15 && s < 1.54) return HY[3]; if (o > 0.04 || o < EB - 0.05 || s < E0 - 0.05 || s > E2 + 0.05) return null; for (const [, e, y] of STUFEN) if (s < e) return y; return STUFEN[6][2];
  },
  bauen(B, H) {
    const { K, r, Hb } = B, T = teile(B), N = nord(B), { k } = N, P = (s, y, o = 0) => V.E(s, y, o), X = (s, o) => xz(V, s, o), UN = B.RUNTER, neg = (n) => n.map((c) => -c); bereit = true;
    const HOLZ = farbe('#545253'), BLAU = farbe('#6c7179'), BLAUD = dunkler(BLAU, 0.8), WEISS = farbe('#eceeef'), RA = farbe('#eceae6'), TRAUF = farbe('#b3afa6'), DACH = farbe('#8d8682'), RI = farbe('#5c6265'), ROHR = farbe('#646a6c'), SCHI = farbe('#ffffff').multiply(farbe('#ffffff').setRGB(1.2, 1.18, 1.19)), STAHL = farbe('#b4b6b4'), FLI = farbe('#cdc2b8');

    // ======================= Obergeschoss: Schiefer, 10 cm vor =======================
    const FE = FENSTER.map(([a, e]) => [a + 0.07, e - 0.07, -0.32, 0.69]), GRUND = farbe('#3b3e40');
    N.kachel(V, 'no_sf', [0, L, -1.2, 1.12], { loch: FE, o: SO, vs: 0.3, grund: GRUND, col: SCHI }); K.quad(P(0, -1.2, 0), P(0, -1.2, SO), P(0, 1.12, SO), P(0, 1.12, 0), neg(V.t), GRUND);
    const kante = (s0, s1, y0, y1, spiegel, o = 0.004) => N.kachel(V, 'no_so', [s0, s1, y0, y1], { o: SO + o, kb: 0.2, vs: s0, versatz: 0, spiegel, fest: false, col: SCHI }); FENSTER.forEach(([a, e], i) => { kante(a - 0.2, a, -0.4, 0.8, false, 0.006); kante(e, e + 0.2, -0.4, 0.8, true); }); kante(0, 0.2, -1.2, 1.1, false); kante(L - 0.2, L, -1.2, 1.1, true);
    FENSTER.forEach(([a, e], i) => {
      const q = FE[i]; B.oeffnung(V, { q, bild: `n29_f${i + 1}`, tief: 0.3, col: RA, fasche: { b: 0.075, v: 0.03, col: RA } }, SO, RA);
      K.quad(P(q[0], q[2], SO + 0.03), P(q[1], q[2], SO + 0.03), P(q[1], q[2] + 0.11, SO - 0.28), P(q[0], q[2] + 0.11, SO - 0.28), [V.n[0] * 0.3, 0.95, V.n[2] * 0.3], farbe('#dedbd4')); k(V, a - 0.015, e + 0.015, 0.76, 0.79, SO + 0.05, RA, SO);
    });
    k(V, 3.7, 3.755, -0.36, -0.16, SO + 0.045, farbe('#3c4043'), SO); K.stange(P(3.727, -0.16, SO + 0.02), P(3.727, -0.1, SO + 0.02), 0.006, farbe('#3c4043'), { n: 4 }); k(V, -0.01, L + 0.02, -1.237, -1.195, SO + 0.028, farbe('#b5ab9b'));

    // ======================= Fachwerk im Erdgeschoss =======================
    N.fach(V, [[0, -5.3], [0.35, -5.3], [0.35, -1.57], [1.31, -1.57], [1.31, -3.62], [E0, -3.62], [E0, ED], [E1, ED], [E1, -3.62], [L, -3.62], [L, -1.19], [0, -1.19]], FELDER, { holz: HOLZ, putz: WEISS, loch: [[2.68, 4.9, -3.46, -1.66]] });
    B.tafel(V, 'n29_nr', 1.45, 1.655, -2.02, -1.835, 0.006);
    // blaugrauer Sockel mit zwei Kellerlöchern, rechts und links der Eingänge
    B.mauer('putz', V, [1.31, E0, -5.3, -3.58], BLAU, [2.5, 4.45].map((s) => ({ q: [s, s + 0.45, -4.33, -4.02], bogen: 0.05, tief: 0.12, bild: 'n29_kl', col: BLAUD })), { o: 0.03 }); k(V, 1.31, E0, -3.6, -3.576, 0.036, BLAU); k(V, 0, 0.35, -5.3, -3.62, 0.03, BLAU, -0.1); k(V, E1, L, -5.3, -3.52, 0.06, BLAU, -0.05);
    // Rahmen der Haustür
    k(V, -0.9, 0, -4.9, -4.27, 0.012, farbe('#8f9394'), -0.1); k(V, 0.18, 1.44, -1.56, -1.43, 0.08, BLAU); k(V, 0.22, 0.35, -3.72, -1.56, 0.05, BLAU); k(V, 1.31, 1.41, -3.72, -1.56, 0.05, BLAU);

    // ======================= Schaufenster =======================
    N.auslage(V, 2.74, 4.85, -3.42, -1.72, 0.6, { o: -0.08, boden: farbe('#33383c') }); for (const [a, e] of [[2.8, 3.66], [3.92, 4.82]]) k(V, a, e, -3.42, -3.405, -0.15, farbe('#dfe3df'), -0.44); k(V, 2.62, 4.96, -1.61, -1.53, 0.075, BLAU); for (const [a, e, o] of [[2.63, 2.74, 0.035], [4.85, 4.94, 0.035], [3.68, 3.88, 0.02]]) k(V, a, e, -3.48, -1.6, o, BLAU, -0.13); k(V, 2.63, 4.94, -1.72, -1.6, 0.03, BLAU, -0.13); k(V, 2.6, 4.97, -3.55, -3.41, 0.075, BLAU, -0.13);
    [[2.95, 0.19, 0], [3.23, 0.2, 3], [3.53, 0.21, 0], [4.08, 0.17, 0], [4.36, 0.2, 1], [4.67, 0.22, 0]].forEach(([s, a, was]) => N.wuerfel(V, s, -3.42, -0.3, a, 0.25, was)); for (const [a, e, y] of [[3.05, 3.4, -2.72], [4.13, 4.49, -2.66]]) { k(V, a, e, y, y + 0.012, -0.3, farbe('#aebab5'), -0.58); k(V, a + 0.03, e - 0.03, y + 0.012, y + 0.2, -0.36, farbe('#5d6764'), -0.56); for (const s of [a, e]) K.stange(P(s, y, -0.34), P(s, -1.72, -0.34), 0.003, farbe('#9aa19e'), { n: 3 }); } K.stange(P(4.62, -3.0, -0.4), P(4.62, -2.62, -0.4), 0.02, farbe('#8d9492'), { n: 6 }); K.stange(P(3.6, -2.75, -0.42), P(3.6, -2.5, -0.42), 0.03, farbe('#8d9492'), { n: 6 });

    // ======================= Haustür mit Terrazzostufen =======================
    { const li = B.wand(X(0.35, 0), X(0.35, HO[0])), rr = B.wand(X(1.31, HO[0]), X(1.31, 0)); for (const q of [li, rr]) { B.flaeche('putz', q, B.eck(0, q.l, -3.42, -1.57), { col: farbe('#dfddd8') }); B.flaeche('putz', q, B.eck(0, q.l, -5.2, -3.42), { col: BLAU }); } K.quad(P(0.35, -1.57, 0), P(1.31, -1.57, 0), P(1.31, -1.57, HO[0]), P(0.35, -1.57, HO[0]), UN, BLAUD);
      B.tafel(V, 'n29_tu', 0.35, 1.31, HY[0], -1.57, HO[0]); B.hart(P(0.35, -5, HO[0]), P(1.31, -5, HO[0]), P(1.31, -1.57, HO[0]), P(0.35, -1.57, HO[0])); K.stange(P(1.11, -2.76, HO[0] + 0.07), P(1.11, -2.35, HO[0] + 0.07), 0.013, STAHL, { n: 7 }); for (const y of [-2.7, -2.41]) K.stange(P(1.11, y, HO[0]), P(1.11, y, HO[0] + 0.07), 0.009, STAHL, { n: 5 });
      for (let i = 0; i < 4; i++) { const [a, e] = i < 3 ? [0.35, 1.31] : [0.2, 1.49], y = HY[i], u = i < 3 ? HY[i + 1] : -5, o0 = HO[i], o1 = HO[i + 1]; N.platte('n29_tz', [P(a, y, o1), P(e, y, o1), P(e, y, o0), P(a, y, o0)], B.AUF, [0, (e - a) / 1.3, 0, (o1 - o0) / 0.3]); N.platte('n29_tz', [P(a, Math.max(u, y - 0.3), o1), P(e, Math.max(u, y - 0.3), o1), P(e, y, o1), P(a, y, o1)], V.n, [0, (e - a) / 1.3, 0, Math.min(1, (y - u) / 0.3)], farbe('#dcdcdc')); K.balken(P(a, y - 0.012, o1 + 0.002), P(e, y - 0.012, o1 + 0.002), 0.012, 0.018, farbe('#a08c74')); }
      for (const [s, n] of [[0.2, neg(V.t)], [1.49, V.t]]) K.quad(P(s, -5, 0), P(s, -5, HO[4]), P(s, HY[3], HO[4]), P(s, HY[3], 0), n, farbe('#86745f')); K._ring([X(0.2, 0), X(0.2, HO[4]), X(1.49, HO[4]), X(1.49, 0)], -5.2, HY[3], 1); }

    // ======================= Ladeneingang =======================
    { const BW = B.wand(X(E0, EB), X(E2, EB)), LW = B.wand(X(E0, 0), X(E0, EB)), RW = B.wand(X(E2, EB), X(E1, 0)), w1 = [0.92, 1.69, -3.46, -1.82], w2 = [1.88, 2.62, -3.46, -1.82], tu = [0.04, 0.8, KN, -1.78];
      B.flaeche('putz', BW, B.eck(0, BW.l, -5.2, ED), { loch: [w1, w2, tu].map((q) => B.eck(...q)), col: BLAUD, fest: true }); for (const q of [w1, w2]) { N.auslage(BW, ...q, 0.5, { o: -0.03, boden: farbe('#33383c') }); k(BW, q[0] + 0.04, q[1] - 0.04, -3.46, -3.448, -0.09, farbe('#d9dacf'), -0.4); B.laibung(BW, B.eck(...q), 0, -0.03, BLAUD); } B.oeffnung(BW, { q: tu, bild: 'n29_gt', tief: 0.06, col: BLAUD }, 0, BLAUD);
      for (const [a, e] of [[0.8, 0.92], [1.69, 1.88], [2.62, 2.72]]) k(BW, a, e, KN, ED, 0.03, BLAU); k(BW, 0.8, 2.72, -3.56, -3.46, 0.05, BLAU); k(BW, 0, 2.72, -1.82, ED, 0.03, BLAU);
      [[1.05, 0.17, 0], [1.24, 0.2, 1], [1.53, 0.22, 0], [1.98, 0.14, 0], [2.14, 0.17, 2], [2.46, 0.24, 1]].forEach(([s, a, was]) => N.wuerfel(BW, s, -3.46, -0.24, a, 0.26, was, farbe('#e3e2d2'))); B.tafel(BW, 'n29_ws', 1.9, 2.6, -2.28, -1.93, -0.02);
      B.flaeche('bretter', LW, B.eck(0, LW.l, -5.2, ED), { col: farbe('#4b4243'), uv: (s, y) => [y / 2.4, s / 1.2] }); B.flaeche('putz', RW, B.eck(0, RW.l, -5.2, -3.2), { col: BLAU, fest: true }); B.flaeche('beton', RW, B.eck(0, RW.l, -3.2, ED), { col: HOLZ, fest: true }); k(RW, 0.45, 1.12, -3.12, -1.73, 0.03, WEISS); k(RW, 0.74, 0.8, -2.52, -2.42, 0.07, farbe('#4a4c4d'), 0.03);
      B.platte('K', [X(E0, 0), X(E1, 0), X(E2, EB), X(E0, EB)], ED, UN, dunkler(HOLZ, 0.8)); K.quad(P(E0 + 0.14, KN + 0.012, EB + 0.62), P(E0 + 0.72, KN + 0.012, EB + 0.62), P(E0 + 0.72, KN + 0.012, EB + 0.12), P(E0 + 0.14, KN + 0.012, EB + 0.12), B.AUF, farbe('#1e1d1f'));
      STUFEN.forEach(([a, e, y], i) => {
        const eb = i === 6 ? E2 : e, yn = i === 6 ? null : STUFEN[i + 1][2]; N.platte('n29_fl', [P(a, y, 0), P(e, y, 0), P(eb, y, EB), P(a, y, EB)], B.AUF, [(a - E0) / 2.72, (eb - E0) / 2.72, 0, 1]); if (yn !== null) N.platte('n29_fl', [P(e, yn, 0), P(e, yn, EB), P(e, y, EB), P(e, y, 0)], V.t, [0, 0.44, 0, 0.144]);
        k(V, a, e + (i === 6 ? 0 : 0.015), y - 0.055, y + 0.002, 0.045, FLI, -0.02); K._ring([X(a, 0.02), X(e, 0.02), X(eb, EB), X(a, EB)], -5.3, y, 1);
      });
      B.flaeche('putz', V, [[E0, -5.3], [8.13, -5.3], ...STUFEN.slice(0, 6).reverse().flatMap(([a, e, y]) => [[e, y - 0.05], [a, y - 0.05]])], { o: 0.03, col: BLAU, fest: true }); k(V, 8.13, E1, -5.3, -4.63, 0.028, dunkler(FLI, 0.92), -0.02); K.quad(P(8.13, -5.3, 0.03), P(8.13, -5.3, -0.02), P(8.13, -4.45, -0.02), P(8.13, -4.45, 0.03), V.t, BLAU);
      // Geländer, Stange, Mühlstein mit der grauen Scheibe dahinter
      K.stange(P(6.02, KN, 0), P(6.02, -2.72, 0), 0.02, STAHL, { n: 8 }); K.stange(P(6.49, KN, 0), P(6.49, -2.72, 0), 0.016, STAHL, { n: 7 }); K.zug([P(6.02, -2.72), P(6.8, -2.71), P(7.16, -2.96)], 0.021, STAHL, { n: 8, enden: true }); K.zug([P(6.02, -3.1), P(6.8, -3.1), P(7.08, -3.29)], 0.017, STAHL, { n: 7, enden: true }); K.zug([P(6.02, -3.45), P(6.8, -3.45), P(7.3, -3.82), P(7.44, -3.62)], 0.017, STAHL, { n: 7, enden: true }); for (const y of [-2.95, -3.38]) k(V, E0 - 0.03, 6.02, y - 0.02, y + 0.02, 0.015, STAHL, -0.015); K.hindLinie(P(6, KN), P(7.1, KN), 0.08, KN - 0.1, -2.7, 0.3);
      K.stange(P(7.46, -3.4), P(7.46, ED), 0.026, farbe('#968b80'), { n: 9 }); for (const s of [7.425, 7.475]) k(V, s, s + 0.022, STUFEN[3][2], -3.2, 0.02, farbe('#8b7768'), -0.02); k(V, 7.38, 7.55, STUFEN[3][2], STUFEN[3][2] + 0.012, 0.05, farbe('#9a5a34'), -0.05);
      K.stange(P(7.39, -3.2, -0.07), P(7.39, -3.2, 0.0), 0.36, farbe('#908a80'), { n: 30 }); K.stange(P(7.45, -3.18, 0.03), P(7.45, -3.18, 0.1), 0.255, farbe('#855348'), { n: 28 }); K.stange(P(7.45, -3.18, 0.1), P(7.45, -3.18, 0.112), 0.1, farbe('#74493d'), { n: 18 }); K.stange(P(7.45, -3.18, 0.1), P(7.45, -3.18, 0.116), 0.055, farbe('#5b4a3c'), { n: 14 }); K._ring([X(7.05, -0.1), X(7.75, -0.1), X(7.75, 0.12), X(7.05, 0.12)], -3.56, -2.84, 0.6);
      // Kasten mit Namen am linken Pfosten
      { const w = B.wand(X(5.79, 0.03), X(5.79, 0.41)), o = B.wand(X(5.86, 0.41), X(5.86, 0.03)); k(V, 5.79, 5.86, -1.93, -1.53, 0.41, farbe('#d8dad7'), 0.03); for (const q of [w, o]) B.tafel(q, 'n29_si', 0, q.l, -1.93, -1.53, 0.004); for (const y of [-1.62, -1.84]) k(V, 5.81, 5.84, y - 0.012, y + 0.012, 0.03, farbe('#54585b')); K._ring([X(5.79, 0), X(5.86, 0), X(5.86, 0.41), X(5.79, 0.41)], -1.93, -1.53, 0.6); } }

    // ======================= Traufe und Dach =======================
    k(V, 0, L + 0.2, 1.05, 1.12, 0.45, TRAUF, SO - 0.03); k(V, 0, L + 0.2, 1.0, 1.05, SO + 0.05, dunkler(TRAUF, 0.9), SO);
    B.schraege('pfanne', [P(-0.02, DY(0.34), 0.34), P(L + 0.2, DY(0.34), 0.34), P(L + 0.2, FY, FO), P(-0.02, FY, FO)], DACH, { unten: TRAUF, tief: 0.07 }); K.stange(P(-0.02, FY + 0.01, FO), P(L + 0.2, FY + 0.01, FO), 0.09, dunkler(DACH, 0.85), { n: 8 }); K.balken(P(0, DY(0.3) + 0.02, 0.3), P(0, FY + 0.02, FO), 0.1, 0.035, farbe('#85888a'));
    { const u = [V.n[0] * 0.6, 0.8, V.n[2] * 0.6], bl = (s0, s1, c, d = 0) => K.quad(P(s0, 1.115 + d, 0.475), P(s1, 1.115 + d, 0.475), P(s1, 1.232 + d, 0.31), P(s0, 1.232 + d, 0.31), u, c); bl(0, L + 0.2, farbe('#8d8a8d')); for (let i = 0; i < 16; i++) { const s = 0.4 + r() * 8.2, w = 0.12 + r() * 0.6; bl(s, Math.min(L, s + w), farbe(['#86706c', '#7d7474', '#8b706a', '#9d9b9d'][i % 4]), 0.004 + i * 0.0004); } k(V, 0, L + 0.2, 1.0, 1.115, 0.478, dunkler(TRAUF, 0.8), 0.44); }
    B.rinne(P(0, 1.1, 0.555), P(L + 0.22, 1.1, 0.555), 0.078, RI); N.fang(V, 0.05, L + 0.12, 0.1, DY(0.1) + 0.02, { h: 0.21, steig: 0.64 });
    B.rohr([P(9.04, 1.05, 0.555), P(9.04, 0.9, 0.555), P(9.05, 0.5, 0.2), P(9.05, 0.36, 0.19), P(9.05, -1.02, 0.19), P(9.05, -1.32, 0.12), P(9.05, -4.95, 0.12)], 0.05, ROHR, V.t); for (const [y, o] of [[0.2, 0.19], [-0.8, 0.19], [-2.4, 0.12], [-3.6, 0.12]]) k(V, 8.985, 9.115, y - 0.02, y + 0.02, o + 0.065, dunkler(ROHR, 0.85), 0); K.stange(P(9.05, -3.55, 0.12), P(9.05, -3.62, 0.12), 0.062, dunkler(ROHR, 0.9), { n: 8 });
    { const q = (s, o, h) => P(s, DY(o) + h, o); B.dachfenster([q(3.62, -1.62, 0.03), q(4.06, -1.62, 0.03), q(4.06, -2.03, 0.03), q(3.62, -2.03, 0.03)], farbe('#8d8f8d'), farbe('#b9bcba'), 0.08); for (const s of [1.1, 2.7, 5.5, 6.7, 7.9]) K.balken(q(s, -2.35, 0.05), q(s, -2.2, 0.07), 0.07, 0.05, farbe('#8b837e')); }
    B.schuessel(249.0, FY + 0.46, -50.2, 0.37, 0.4, 1, farbe('#8d979b'));

    // ======================= Ostgiebel über dem Dach von Nr. 27 =======================
    N.kachel(G, 'no_sf', [[0, -1.2], [G.l, -1.2], [G.l, 0.55], [4.45, FY - 0.03], [0, DY(SO) - 0.03]], { col: SCHI, vs: 0.9, grund: GRUND });
    { const O = B.wand(X(L + 0.2, 0.34), X(L + 0.2, FO)); B.flaeche('schiefer', O, [[0, DY(0.34) - 0.2], [O.l, FY - 0.2], [O.l, FY + 0.05], [0, DY(0.34) + 0.05]], { col: farbe('#8b8f90'), uv: (s, y) => [s / 0.9, (y - s * 0.6368) / 0.8] }); K.balken(O.E(0, DY(0.34) + 0.05, -0.05), O.E(O.l, FY + 0.05, -0.05), 0.12, 0.03, farbe('#74787a')); K.quad(P(L, DY(0.34) - 0.2, 0.34), P(L + 0.2, DY(0.34) - 0.2, 0.34), P(L + 0.2, FY - 0.2, FO), P(L, FY - 0.2, FO), UN, farbe('#6b6a66')); k(V, L - 0.02, L + 0.2, DY(0.34) - 0.2, DY(0.34) + 0.05, 0.345, farbe('#7f8384'), 0.33); }

    // ======================= Körper oben, Lichter, Poller =======================
    K._ring([X(0, SO), X(L, SO), X(L, EB - 0.02), X(0, EB - 0.02)], ED + 0.01, 1.35, 1); K._ring([X(0, -0.45), X(L, -0.45), X(L, EB - 0.02), X(0, EB - 0.02)], 1.35, 2.0, 1); K._ring([X(0, SO), X(L + 0.2, SO), X(L + 0.2, 0.62), X(0, 0.62)], 1.0, 1.22, 0.8);
    N.lichter(V, [[1.2, -1.25], [2.3, -1.29], [3.5, -1.26], [4.7, -1.3], [5.9, -1.26]], 60, { o: 0.05 }); N.lichter(V, [[5.9, -1.27], [6.9, -1.31], [7.8, -1.26], [8.6, -1.28], [9.08, -1.25]], 100, { o: 0.05, streu: 0.04 });
    for (const [x, z] of [[248.77, -45.27], [252.96, -45.24]]) N.poller(x, z, Hb(x, z));
  },
};
