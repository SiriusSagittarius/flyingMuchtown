/**
 * Hofsberg 3 und 5, das kleine weiße Doppelhaus hinter Hauptstraße 28, nach Svens Handybild aus dem Fenster seiner Wohnung (25.12.2026), Dach und Gauben nach Laserpunkten.
 * Neu: das Dach mit Ortgang, Dachfenstern, Kamin, Antenne und Solarfeld, der Ostgiebel mit zwei Fenstern, beide Gauben, die weißen Vordächer an der Parkplatzmauer und die Straßenlaterne.
 * Süd- und Westwand bleiben, wie sie waren (davon gibt es kein Foto). Geschätzt: Gaubenfenster, Fallrohr, Pfosten unter den Vordächern.
 * Hängt am Bilderbogen von much-hinter28.js (hinten: true). s läuft den First entlang von Osten nach Westen, o quer dazu, Norden ist plus.
 */
import { farbe, dunkler, wand, prismen, finde, xz, linieWeg, ohneGaube } from './much-strasse.js?v=3';
import { kachelfeld, KR } from './much-nord.js?v=4';
import { werk, pfannen } from './much-hinter28.js?v=5';
import { hautwerk } from './much-dach28.js?v=5';

// ---------- Maße ----------
const R3 = wand([215.94, -12.47], [207.52, -9.78]), G3 = wand([217.44, -7.15], [215.94, -12.47]), FO = -2.96, FY = 0.345, KO = -5.35, KY = -2.332, TV = 0.3, TH = -6.3, GR = 8.84, WE = 16.1;
const V3 = (o) => -2.766 - 1.051 * o, S3 = (o) => (o > KO ? 3.66 + 1.12 * o : KY + 0.474 * (o - KO)), Y3 = (o) => (o > FO ? V3(o) : S3(o)), OST = (o) => -0.0344 * o - 0.05;
/** Punkt auf dem Dach, h senkrecht darüber */
const D3 = (s, o, h = 0) => (o > FO ? R3.E(s, V3(o) + 0.6893 * h, o + 0.7245 * h) : R3.E(s, S3(o) + 0.666 * h, o - 0.7459 * h));
/** Nordseite: t = Weg vom unteren Rand (o = 0,8) hinauf; Südseite: t = Weg vom First hinunter */
const N3 = (s, t, h) => D3(s, 0.8 - t / 1.4507, h), U3 = (s, t, h) => D3(s, FO - 0.0001 - t / 1.5015, h);

// ---------- Maler ----------
const NB = 16.4, NH = 4.75;                                              // Bild für die ganze Nordseite, von s = −0,2 an, unten an der Traufe
const felder = { h3_zn: kachelfeld(54, NB, NH), h3_zg: kachelfeld(90, 2.4, 1.44), h3_zr: kachelfeld(90, 2.4, 1.44), h3_f1: [0.84, 1.04, 130], h3_f2: [0.84, 1.04, 130], h3_gf: [0.9, 0.8, 100] };
function malen(feld) {
  // Nordseite in einem Stück: große, glatte, dunkle Pfannen mit kräftigem Schatten unter jeder Reihe, nach Westen brauner, am First etwas Moos
  feld('h3_zn', (p, b, h) => {
    const F = ['#5f6369', '#5b5f65', '#63676d', '#585c62', '#61656b'], X = (s) => KR + 0.2 + s, l = 0.3, t = 0.35; p.R(0, 0, b, h, F[0]);
    for (let j = 0; j < 14; j++) { const y = KR + NH - (j + 1) * t; for (let i = -1; i < b / l; i++) { const x = i * l, a = p.r(), c = p.r(); p.R(x, y, l + 0.01, t, F[p.r() * 5 | 0]); p.R(x, y, 0.018, t, `rgba(20,22,24,${(0.05 + a * 0.09).toFixed(2)})`); if (a > 0.7) p.O(x + 0.06 + c * 0.18, y + 0.08 + c * 0.18, 0.03 + c * 0.05, 0.02, 'rgba(180,180,172,0.1)', c * 3); if (c > 0.86) p.O(x + 0.15, y + 0.2, 0.12, 0.05, 'rgba(24,24,24,0.09)'); } p.G(0, y, b, t, 'rgba(255,255,255,0.045)', 'rgba(0,0,0,0.02)', 'rgba(0,0,0,0.06)'); }
    for (let i = 0; i < 8; i++) p.R(X(8.6 + i), 0, b, h, 'rgba(112,88,68,0.017)'); p.R(0, KR + NH - 2 * t, b, 2 * t + KR, 'rgba(210,214,220,0.06)'); for (let i = 0; i < 60; i++) p.O(p.r() * b, p.r() * h, 0.4 + p.r() * 0.9, 0.06 + p.r() * 0.16, i % 2 ? 'rgba(200,204,206,0.03)' : 'rgba(18,18,20,0.04)', (p.r() - 0.5) * 0.1);
    for (let j = 1; j < 14; j++) { const y = KR + NH - j * t; p.R(0, y - 0.024, b, 0.036, 'rgba(18,20,22,0.88)'); p.R(0, y + 0.012, b, 0.028, 'rgba(18,20,22,0.25)'); p.R(0, y - 0.045, b, 0.018, 'rgba(210,212,212,0.1)'); for (let i = 0; i < 26; i++) p.R(p.r() * b, y - 0.024, 0.05 + p.r() * 0.2, 0.03, 'rgba(96,98,100,0.35)'); }
    for (let i = 0; i < 190; i++) p.O(p.r() * b, KR + 0.05 + p.r() * p.r() * 0.35, 0.02 + p.r() * 0.05, 0.02 + p.r() * 0.02, i % 3 ? 'rgba(122,128,104,0.3)' : 'rgba(70,72,58,0.4)');
  });
  feld('h3_zg', (p, b, h) => pfannen(p, b, h, 2.4, 1.44, 4, 8, 2, ['#9a9693', '#928e8b', '#a29e9a', '#8a8784', '#9f9a94'], { fleck: 0.08, rille: 0.2, licht: 0.08, kante: 0.026, tief: 'rgba(66,62,60,0.7)', moos: 26, welle: 0.01 }));
  feld('h3_zr', (p, b, h) => pfannen(p, b, h, 2.4, 1.44, 4, 8, 2, ['#a06a59', '#976252', '#a97363', '#8f5b4b', '#a56e5e'], { fleck: 0.06, rille: 0.26, licht: 0.09, kante: 0.028, tief: 'rgba(62,28,22,0.75)', moos: 8, welle: 0.012 }));
  // Giebelfenster: dunkler Rand, heller Rollladenkasten, dunkle Scheibe mit gerafften Gardinen
  const giebel = (n, gard) => feld(n, (p, b, h) => {
    p.R(0, 0, b, h, '#494b4d'); p.R(0.045, 0.04, b - 0.09, h - 0.04, '#c6c5c3'); p.G(0.045, 0.04, b - 0.09, 0.15, '#cfcecc', '#c0bfbd'); p.R(0.045, 0.19, b - 0.09, 0.012, '#8e8d8b'); p.R(0.045, 0.202, b - 0.09, 0.07, '#e9e8e6'); p.R(0.045, 0.27, 0.05, h - 0.27, '#dcdbd9'); p.R(b - 0.095, 0.27, 0.05, h - 0.27, '#d3d2d0');
    const x = 0.095, y = 0.285, w = b - 0.19, t = 0.64; p.R(x, y, w, t, '#2f3031'); p.G(x + 0.045, y + 0.045, w - 0.08, t - 0.08, '#4c4c4b', '#585856'); gard(p, x + 0.045, y + 0.045, w - 0.08, t - 0.08); p.R(x, y, w, 0.035, 'rgba(20,20,22,0.55)'); p.R(0.045, y + t, b - 0.09, 0.03, '#efeeec'); p.R(0.045, y + t + 0.03, b - 0.09, 0.012, '#9a9997'); p.R(0.045, y + t + 0.042, b - 0.09, h, '#dfdedc');
  });
  const falten = (p, V, n = 7) => { for (let i = 0; i < n; i++) { const a = i / n, c = (i + 0.45) / n, m = ([q, r], f) => [q[0] + (r[0] - q[0]) * f, q[1] + (r[1] - q[1]) * f]; p.V([m(V[0], a), m(V[0], c), m(V[1], c), m(V[1], a)], i % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(60,62,62,0.16)'); } };
  giebel('h3_f1', (p, x, y, w, h) => { const G = '#94938f', m = x + w / 2; p.V([[x, y], [m, y], [m - 0.09, y + h * 0.55], [m - 0.13, y + h], [x, y + h]], G); falten(p, [[[x, y], [m, y]], [[x, y + h], [m - 0.13, y + h]]]); p.V([[x + w, y], [m, y], [m + 0.09, y + h * 0.55], [m + 0.14, y + h], [x + w, y + h]], G); falten(p, [[[m, y], [x + w, y]], [[m + 0.14, y + h], [x + w, y + h]]]); p.V([[m, y + 0.05], [m + 0.06, y + h * 0.5], [m + 0.09, y + h], [m - 0.09, y + h], [m - 0.06, y + h * 0.5]], '#7d7d7b'); for (const r of [-1, 1]) p.L([[m, y + 0.02], [m + r * 0.075, y + h * 0.52], [m + r * 0.115, y + h * 0.95]], 0.022, 'rgba(48,48,48,0.75)'); });
  giebel('h3_f2', (p, x, y, w, h) => { const G = '#92918e', m = x + w / 2; p.V([[x, y], [m, y], [m - 0.03, y + h * 0.3], [m - 0.14, y + h * 0.72], [m - 0.1, y + h], [x, y + h]], G); falten(p, [[[x, y], [m, y]], [[x, y + h], [m - 0.1, y + h]]]); p.V([[x + w, y], [m, y], [m + 0.03, y + h * 0.3], [m + 0.13, y + h * 0.72], [m + 0.1, y + h], [x + w, y + h]], G); falten(p, [[[m, y], [x + w, y]], [[m + 0.1, y + h], [x + w, y + h]]]); });
  feld('h3_gf', (p, b, h) => p.fenster(0, 0, b, h, { f: '#e9e9e6', fl: 2, d: 0.07, glas: ['#6a757a', '#384045'], stoff: 'halb' }));
}

export const hofsberg3 = {
  name: 'Hofsberg 3 und 5', hinten: true, felder, malen,
  umbauen(haeuser, gauben) {
    const a = finde(haeuser, 'UqGe'), b = finde(haeuser, 'Ur8s'); if (!a || !b) return false;
    for (const h of [a, b]) {
      h.r = []; h.ohneAnbau = true; ohneGaube(gauben, h); linieWeg(h, [207.52, -9.78], [209.17, -4.54]);
      // Wände unter das neue Dach, Spitze vom Westgiebel an den neuen First
      h.w = h.w.map((p) => { const q = [...p]; for (let i = 0; i < q.length; i += 3) if (q[i + 1] > 0) [q[i], q[i + 1], q[i + 2]] = [202.195, FY - 0.12, -4.972]; else if (q[i + 1] > -3) q[i + 1] = Math.min(q[i + 1], Y3(R3.lage(q[i], q[i + 2])[1]) - 0.1); return q; });
    }
    linieWeg(a, [217.44, -7.15], [215.94, -12.47]);
    const G = (s) => [-0.95, ...[[s - 0.9, -5.55], [s + 0.9, -5.55], [s + 0.9, -4.2], [s - 0.9, -4.2]].flatMap(([u, o]) => xz(R3, u, o))], kante = [[TV, V3(TV)], [FO, FY], [TH, -2.82]];
    a.k = [[-3.0, ...a.g[0]], ...prismen(R3, -0.05, GR, ...kante, 5), G(7.2)]; b.k = [[-3.0, ...b.g[0]], ...prismen(R3, GR, WE, ...kante, 5), G(11)];
    return a;
  },
  bauen(B) {
    const { N, K, k, dach, mauer, brett, neg } = werk(B), { RUNTER, AUF, EINS, Hb } = B, W = farbe('#f3f2ef'), ZINK = farbe('#9ba0a2'), HOLZ = farbe('#6b4a43'), E = (s, o) => R3.E(s, Y3(o), o), SUED = neg(R3.n);

    // ======================= Ostgiebel: glatt weiß, zwei Fenster mit Rollladenkasten =======================
    const f = (a, e, bild) => ({ q: [a, e, -2.97, -1.93], bild, tief: 0.05, col: W, bank: { col: farbe('#cbc9c4'), vor: 0.05, dick: 0.06, ueber: 0.05 } });
    B.mauer('putz', G3, [[0, -8.4], [G3.l, -8.4], [G3.l, V3(0) - 0.12], [5.524 + FO, FY - 0.12], [0, -2.65]], W, [f(1.58, 2.42, 'h3_f1'), f(3.02, 3.87, 'h3_f2')]);
    // Ortgang: einzelne helle, fleckige Randziegel, jeder unten etwas vor dem nächsten
    const OG = ['#9b9691', '#8e8985', '#a7a29c', '#85807c', '#98918b'].map(farbe), FL = ['#7f6a61', '#b9b3ac', '#736e69'].map(farbe);
    const rand = (pts) => {
      const L = [0]; for (let j = 1; j < pts.length; j++) L.push(L[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])); const ges = L.at(-1), n = Math.round(ges / 0.36), Q = (t) => { let j = 1; while (j < L.length - 1 && L[j] < t) j++; const g = (t - L[j - 1]) / (L[j] - L[j - 1]); return [0, 1].map((q) => pts[j - 1][q] + (pts[j][q] - pts[j - 1][q]) * g); };
      for (let i = 0; i < n; i++) {
        const a = Q(i / n * ges), b = Q((i + 1) / n * ges), c = OG[(i * 7 + 3) % 5], P = (q, h, o) => G3.E(q[0] + 5.524, q[1] + h, o);
        K.quad(P(a, -0.2, 0.05), P(b, -0.175, 0.078), P(b, 0.05, 0.078), P(a, 0.02, 0.05), G3.n, c); K.quad(P(a, -0.2, 0.05), P(b, -0.175, 0.078), P(b, -0.175, -0.01), P(a, -0.2, -0.01), RUNTER, dunkler(c, 0.55)); K.quad(P(a, 0.02, 0.05), P(b, 0.05, 0.078), P(b, 0.04, -0.2), P(a, 0.008, -0.2), AUF, c);
        const u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...u); K.quad(P(b, -0.175, 0.078), P(b, -0.175, 0.04), P(b, 0.05, 0.04), P(b, 0.05, 0.078), G3.E(u[0] / l, u[1] / l, 0).map((v, j) => v - G3.E(0, 0, 0)[j]), dunkler(c, 0.5));
        for (const [s, h, w, t, q] of [[0.1, -0.11, 0.07, 0.05, i % 3], [0.24, -0.05, 0.05, 0.04, (i + 1) % 3]]) if ((i * 5 + q) % 4) { const X = (d) => [a[0] + u[0] * (s + d) / 0.36, a[1] + u[1] * (s + d) / 0.36]; K.quad(P(X(-w / 2), h - t, 0.072), P(X(w / 2), h - t * 0.7, 0.072), P(X(w / 2.4), h, 0.072), P(X(-w / 2.2), h + 0.01, 0.072), G3.n, FL[q]); }
      }
    };
    rand([[FO, FY], [TV, V3(TV)]]); rand([[FO, FY], [KO, KY], [TH, S3(TH)]]);

    // ======================= Dach =======================
    const T = { kb: 2.4, kh: 1.44, unten: farbe('#8d827a') }, e = 0.001;
    hautwerk(N)('h3_zn', [E(OST(TV), TV), E(WE, TV), E(WE, FO + e), E(OST(FO), FO + e)], E(-0.2, TV), R3.t, NB, NH, EINS); { const u = [[OST(TV), TV], [WE, TV], [WE, FO], [OST(FO), FO]].map(([s, o]) => D3(s, o + 0.0001, -0.1)); K.quad(...u, [-R3.n[0] * 0.7, -0.7, -R3.n[2] * 0.7], T.unten); }
    const kl = Math.hypot(TH - KO, S3(TH) - KY); for (const [bild, a, b] of [['h3_zg', null, GR], ['h3_zr', GR, WE]]) { const l = (o) => (a === null ? OST(o) : a); dach(bild, [E(l(TH), TH), E(b, TH), E(b, KO), E(l(KO), KO)], EINS, T); dach(bild, [E(l(KO), KO), E(b, KO), E(b, FO - e), E(l(FO), FO - e)], EINS, { ...T, vy: -kl }); }
    { const FZ = ['#6d7164', '#5c6055', '#7b7f70', '#52564c', '#676b5e'].map(farbe); for (let s = -0.06, i = 0; s < WE - 0.1; s += 0.36, i++) K.stange(R3.E(s, FY + 0.005, FO), R3.E(Math.min(WE + 0.04, s + 0.4), FY + 0.03, FO), 0.09, FZ[(i * 3) % 5], { n: 8, r1: 0.115 }); }
    // West-Ortgang: schmales Brett; Traufen mit Rinne, hinten dunkelrotes Holz unter dem Überstand
    for (const [a, b] of [[[TV, V3(TV)], [FO, FY]], [[FO, FY], [KO, KY]], [[KO, KY], [TH, S3(TH)]]]) brett(R3.E(WE, a[1] + 0.03, a[0]), R3.E(WE, b[1] + 0.03, b[0]), 0.17, R3.t, farbe('#9d9793'));
    k(R3, 0.02, WE - 0.05, V3(TV) - 0.17, V3(TV) - 0.05, 0.27, farbe('#5d5552')); B.rinne(R3.E(-0.03, V3(TV) - 0.02, TV + 0.07), R3.E(WE, V3(TV) - 0.02, TV + 0.07), 0.065, ZINK);
    const Q = wand(xz(R3, WE - 0.04, -5.53), xz(R3, 0.17, -5.53)), yT = S3(TH); k(Q, 0, Q.l, yT - 0.17, yT - 0.08, 0.74, HOLZ); k(Q, 0, Q.l, yT - 0.17, yT - 0.01, 0.76, HOLZ, 0.73); K.quad(R3.E(0.16, yT - 0.17, -5.52), R3.E(0.18, yT - 0.17, -6.26), R3.E(0.18, yT - 0.02, -6.26), R3.E(0.16, KY - 0.1, -5.52), neg(R3.t), HOLZ);
    B.rinne(Q.E(0, yT - 0.02, 0.83), Q.E(Q.l + 0.02, yT - 0.02, 0.83), 0.065, ZINK); B.fallrohr(Q, Q.l - 8.68, yT - 0.05, 0.83, -8.3, { col: ZINK, rad: 0.045, hals: 0.7 });

    // ======================= Gauben =======================
    const SCH = farbe('#e9edf2'), KEHL = farbe('#d3d5d3'), ORT = farbe('#d2cdc5');
    for (const [sr, yr, bild, col, fi, opt] of [[7.2, -0.8, 'hi_zm', farbe('#e6e6ea'), '#8f8a80', { kb: 3.6, kh: 2.92 }], [11.0, -0.86, 'h3_zr', EINS, '#b9aaa0', { kb: 2.4, kh: 1.44 }]]) {
      const w = 0.86, u = 1.06, vo = -5.55, ko = -5.8, Y = (d) => yr - 0.85 * d, hin = (y) => (y - 3.66) / 1.12, yw = Y(w) - 0.07, X = wand(xz(R3, sr + w, vo), xz(R3, sr - w, vo));
      mauer(X, 'hi_sf', [[0, -2.8], [2 * w, -2.8], [2 * w, yw], [w, yr - 0.08], [0, yw]], SCH, [{ q: [w - 0.45, w + 0.45, -2.27, -1.47], bild: 'h3_gf', tief: 0.04, col: farbe('#e6e6e2'), bank: { col: farbe('#d9d8d3'), vor: 0.05, dick: 0.04, ueber: 0.04 } }], { kb: 2.4, kh: 1.0 });
      for (const r of [-1, 1]) {
        const s = sr + r * w, hi = hin(yw), a = xz(R3, s, hi), b = xz(R3, s, vo), Z = r > 0 ? wand(a, b) : wand(b, a), yu = S3(vo) - 0.1; mauer(Z, 'hi_sf', r > 0 ? [[0, yw], [Z.l, yu], [Z.l, yw]] : [[0, yu], [Z.l, yw], [0, yw]], SCH, [], { kb: 2.4, kh: 1.0 });
        const S = (d, o, h = 0) => R3.E(sr + r * d, Y(d) + h, o), oe = hin(Y(u)), of = hin(yr); dach(bild, [S(u, ko), S(u, oe + 0.05), S(0, of + 0.05), S(0, ko)], col, { ...opt, unten: farbe('#d8d6d0'), d: 0.06 });
        brett(S(u, ko, 0.03), S(0, ko, 0.03), 0.16, SUED, ORT); K.quad(S(u, ko - 0.03, 0.032), S(u, ko + 0.13, 0.032), S(0, ko + 0.13, 0.032), S(0, ko - 0.03, 0.032), AUF, ORT);
        const v0 = D3(sr + r * 0.02, of, 0.012), v1 = D3(sr + r * (u + 0.06), oe - 0.04, 0.012); K.balken(v0, v1, 0.2, 0.02, KEHL);
      }
      K.stange(R3.E(sr, yr + 0.015, ko - 0.02), R3.E(sr, yr + 0.015, hin(yr) + 0.02), 0.065, farbe(fi), { n: 7 });
    }

    // ======================= Solarfeld auf der Südseite von Nr. 3 =======================
    const modul = (s0, s1, t0, t1) => { const P = [[s0, t1], [s1, t1], [s1, t0], [s0, t0]], O = P.map(([s, t]) => U3(s, t, 0.13)), I = P.map(([s, t]) => U3(s, t, 0.05)), n = [SUED[0] * 0.746, 0.666, SUED[2] * 0.746]; K.quad(...O, n, farbe('#23262c')); { const q = 0.03, C = [[s0 + q, t1 - q], [s1 - q, t1 - q], [s1 - q, t0 + q], [s0 + q, t0 + q]].map(([s, t]) => U3(s, t, 0.133)); K.quad(...C, n, farbe('#14171e')); } [[0, 1, SUED], [1, 2, R3.t], [2, 3, R3.n], [3, 0, neg(R3.t)]].forEach(([i, j, m]) => K.quad(I[i], I[j], O[j], O[i], m, farbe('#1a1c20'))); };
    for (let i = 0; i < 3; i++) modul(0.42 + i * 1.742, 2.142 + i * 1.742, 0.57, 1.704); for (let i = 0; i < 4; i++) modul(0.42 + i * 1.154, 1.554 + i * 1.154, 1.724, 3.446);

    // ======================= Nordseite: Dachfenster, helle Ziegel, Lüfter, Kamin, Antenne =======================
    const nN = [R3.n[0] * 0.7245, 0.6893, R3.n[2] * 0.7245], fleck = (s0, s1, t0, t1, col, h = 0.012) => K.quad(N3(s0, t0, h), N3(s1, t0, h), N3(s1, t1, h), N3(s0, t1, h), nN, farbe(col));
    const luke = (s0, s1, t0, t1, seite) => { const h = 0.15, O = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]], S = farbe(seite); O.forEach(([s, t], i) => { const [q, r] = O[(i + 1) % 4], n = [[0, -1], [1, 0], [0, 1], [-1, 0]][i], m = n[0] ? (n[0] > 0 ? R3.t : neg(R3.t)) : [R3.n[0] * -0.689 * n[1], 0.7245 * n[1], R3.n[2] * -0.689 * n[1]]; K.quad(N3(s, t, 0), N3(q, r, 0), N3(q, r, h), N3(s, t, h), m, S); }); fleck(s0 - 0.01, s1 + 0.01, t0 - 0.01, t1 + 0.01, '#d0d2d1', h); fleck(s0 + 0.075, s1 - 0.075, t0 + 0.08, t1 - 0.08, '#4b5358', h + 0.006); fleck(s0 - 0.08, s1 + 0.08, t0 - 0.16, t0, '#8f9292', 0.016); };
    luke(7.2, 7.8, 1.52, 2.6, '#6a6c6e'); luke(10.55, 11.15, 1.52, 2.55, '#2c2e30'); fleck(3.85, 4.15, 4.3, 4.63, '#a3a5a5'); fleck(8.7, 8.93, 3.6, 3.88, '#8d8b8a'); fleck(10.9, 11.2, 1.18, 1.44, '#b9b9b6');
    { const q = N3(1.3, 2.47, 0.03); K.box(q[0], q[1] - 0.02, q[2], 0.14, 0.05, 0.12, R3.t[0], R3.t[2], farbe('#26282a')); const m = N3(9.75, 4.38, 0), S = farbe('#2f3134'); K.stange([m[0], m[1] - 0.05, m[2]], [m[0], m[1] + 0.3, m[2]], 0.07, S, { n: 8 }); K.stange([m[0], m[1] + 0.28, m[2]], [m[0], m[1] + 0.36, m[2]], 0.1, S, { n: 8 }); fleck(9.6, 9.9, 4.05, 4.28, '#b4b5b2'); }
    { // Kamin mit Schiefer, helle Platte, kleiner Aufsatz, Blech am Fuß
      const R = [[13.0, -2.36], [13.6, -2.36], [13.6, -2.96], [13.0, -2.96]].map(([s, o]) => xz(R3, s, o)), top = 0.76; R.forEach((p, i) => { const Z = wand(p, R[(i + 1) % 4]); mauer(Z, 'hi_sf', [0, Z.l, -0.6, top], farbe('#f1f1f6'), [], { fest: false, kb: 2.4, kh: 1.0 }); });
      const [x, , z] = R3.E(13.3, 0, -2.66); K.box(x, top, z, 0.67, 0.055, 0.67, R3.t[0], R3.t[2], farbe('#dcdedb')); K.box(x, top + 0.055, z, 0.17, 0.13, 0.17, R3.t[0], R3.t[2], farbe('#cfd1cd')); K._ring(R, -0.6, top + 0.1, 1.5); fleck(12.86, 13.7, 4.2, 4.36, '#c4c6c4', 0.02); fleck(12.86, 13.0, 4.3, 4.75, '#aeb0ae', 0.02);
    }
    { const [x, , z] = R3.E(15.4, 0, -2.25), y = V3(-2.25); B.antenne(x, y - 0.1, z, 1.14, [{ y: 1.08, l: 0.62, n: 6, b: 0.34, dx: R3.n[0], dz: R3.n[2], v: 0.22 }, { y: 0.9, l: 0.4, n: 4, b: 0.24, dx: R3.n[0], dz: R3.n[2], v: 0.3 }], farbe('#77716a')); K.stange([x, y - 0.1, z], [x, 1.14, z], 0.03, farbe('#5f5a54'), { n: 7 }); fleck(15.25, 15.55, 4.0, 4.16, '#c3c4c0', 0.02); }

    // ======================= Weiße Vordächer an der Parkplatzmauer =======================
    const POST = farbe('#7a6a5a'), hell = farbe('#f2f2ee'), vordach = (p, y, pfosten) => { const P = p.map(([x, z]) => [x, y(x, z), z]); dach('hi_bw', P, hell, { kb: 1.2, kh: 1.2, unten: farbe('#dfe0da'), d: 0.03 }); P.forEach((q, i) => { const r = P[(i + 1) % P.length]; K.balken([q[0], q[1] - 0.09, q[2]], [r[0], r[1] - 0.09, r[2]], 0.06, 0.12, POST); }); for (const [x, z] of pfosten) { const g = Hb(x, z) - 0.2; K.box(x, g, z, 0.1, y(x, z) - 0.08 - g, 0.1, 1, 0, POST); K.hindKreis(x, z, 0.08, g, y(x, z), 0.4); } K._ring(p, y(...p[0]) - 0.15, y(...p[2]) + 0.05, 1); };
    vordach([[221.3, -13.54], [221.35, -9.4], [217.62, -8.35], [216.05, -13.12]], (x) => -4.1 - 0.065 * (x - 216), [[221.22, -9.52], [217.75, -8.5]]);
    vordach([[199.25, -11.78], [206.95, -12.38], [207.3, -10.75], [200.05, -8.4]], (x, z) => -3.66 + 0.16 * Math.min(1, Math.max(0, (z + 11.05 + (x - 187.55) * 0.07818) / 2.6)), [[200.12, -8.6], [203.6, -9.7], [207.15, -10.85]]);
    { const [x, z] = [205.75, -10.02], S = farbe('#c6c9c8'); K.stange([x, -5.4, z], [x, -2.62, z], 0.17, S, { n: 12 }); K.stange([x, -2.62, z], [x, -2.52, z], 0.25, farbe('#d7dad8'), { n: 14, r1: 0.23 }); K.stange([x, -3.0, z], [x, -2.96, z], 0.18, dunkler(S, 0.75), { n: 12 }); K.hindKreis(x, z, 0.2, -5.4, -2.5, 0.5); }

    // ======================= Straßenlaterne mit langem Arm über die Straße =======================
    { const [x, z] = [205.57, -2.29], g = Hb(x, z), y = -0.5, G = farbe('#a7aaa8'), d = SUED, P = (s, h) => [x + d[0] * s, y + h + s * 0.212, z + d[2] * s]; K.stange([x, g - 0.3, z], [x, g + 1.1, z], 0.085, G, { n: 10 }); K.stange([x, g + 1.1, z], [x, y, z], 0.07, G, { n: 9, r1: 0.05 }); K.stange(P(0, -0.02), P(2.0, -0.02), 0.022, G, { n: 6 }); K.stange(P(0, -0.2), P(2.0, -0.1), 0.02, G, { n: 6 }); K.balken(P(1.9, -0.05), P(3.08, -0.05), 0.27, 0.11, farbe('#d9dbd8')); K.balken(P(2.0, -0.115), P(3.0, -0.115), 0.2, 0.03, farbe('#f1f0e6')); K.hindKreis(x, z, 0.12, g - 0.3, y, 0.4); }
  },
};
