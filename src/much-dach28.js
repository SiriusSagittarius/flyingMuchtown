/**
 * Das große flache Dach hinter Hauptstraße 28 und 30, nach Svens Handybildern aus dem Fenster seiner Wohnung (25.12.2026), Höhen nach Laserpunkten:
 * im Westen (über der Bäckerei und den Stellplätzen) Dachpappe in Bahnen mit Kissen am First und sieben Rinnen zum Rand hin, im Osten (über dem weißen Bau)
 * Bitumenschindeln, dazu der niedrige Flügel über dem Eingang zur Hauptstraße. Die Wände darunter bleiben, wie sie sind.
 * Geschätzt: Belag auf dem Flügel, Rand zur Hauptstraße. Hängt am Bilderbogen von much-hinter28.js (hinten: true).
 *
 * Westdach: s läuft den First entlang nach Osten, o quer dazu nach Süden (Meter ab A). Ostdach: First von R in Richtung D, fällt nach Osten.
 */
import { farbe, dunkler, wand, finde, ohneGaube } from './much-strasse.js?v=3';
import { kachelfeld, KR } from './much-nord.js?v=4';
import { werk } from './much-hinter28.js?v=5';
import { wandWeg } from './much-hausbau.js?v=5';

// ---------- Maße ----------
const HEB = 0.06, A = [227.4, -24.5], T = [0.98894, -0.14834], N = [0.14834, 0.98894], FO = 6.233, GRENZE = 11.95, YP = -0.755 + HEB, YT = -1.17 + HEB;
const F = (s, o) => [A[0] + T[0] * s + N[0] * o, A[1] + T[1] * s + N[1] * o], yN = (o) => -1.542 + 0.2472 * o + HEB, yS = (o) => 1.714 - 0.2742 * o + HEB, yW = (o) => (o > FO ? yS(o) : yN(o)), P = (s, o, y = yW(o)) => { const [x, z] = F(s, o); return [x, y, z]; };
const sW = (o) => -0.182 - 0.15 * o;                                       // Westrand
const RINNEN = [0.12, 2.15, 4.18, 6.12, 8.28, 10.25, 12.28], RB = 0.53, PO = 3.17;   // Mitten der Rinnen, halbe Breite, Beginn
/** Ostdach und Flügel: y = a + b x + c z */
const EB = { on: [9.467, -0.0184, 0.2481], os: [20.689, -0.1079, -0.2628], fs: [-3.445, -0.0046, -0.156], fn: [15.449, -0.0043, 0.5052] }, E = (k, x, z, h = HEB) => [x, EB[k][0] + EB[k][1] * x + EB[k][2] * z + h, z];
const R = [240.3, -20.13], D = [0.985, -0.1725], M = [0.1725, 0.985], G = (s, t) => [R[0] + D[0] * s + M[0] * t, R[1] + D[1] * s + M[1] * t];
const KN = [240.14, -20.11], FE = [247.95, -21.47], SUED = [[227.2, -13.68], [231, -14.0], [235, -14.55], [239, -15.2], [240.82, -15.56]];

// ---------- Maler ----------
const mod = (a, m) => ((a % m) + m) % m;
/** Dachpappe: glatt, leicht wolkig, Streifen in Laufrichtung */
const pappe = (p, b, h, f, n) => { p.R(0, 0, b, h, f); for (let i = 0; i < n; i++) { const x = p.r() * b, y = p.r() * h, r = 0.2 + p.r() * 0.9; p.O(x, y, r, r * (0.1 + p.r() * 0.25), i % 2 ? 'rgba(190,200,196,0.018)' : 'rgba(18,20,22,0.028)', (p.r() - 0.5) * 0.2); } for (let i = 0; i < n * 5; i++) p.R(p.r() * b, p.r() * h, 0.03 + p.r() * 0.2, 0.012, i % 2 ? 'rgba(210,214,212,0.035)' : 'rgba(14,16,18,0.05)'); };
/** Naht zwischen zwei Bahnen: dunkle Fuge, helle abgeriebene Stellen (hell = Anteil) */
const naht = (p, x0, y0, x1, y1, hell = 0.5) => {
  const l = Math.hypot(x1 - x0, y1 - y0), Q = (t, d) => [x0 + (x1 - x0) * t - (y1 - y0) / l * d, y0 + (y1 - y0) * t + (x1 - x0) / l * d]; p.L([Q(0, 0.016), Q(1, 0.016)], 0.016, 'rgba(22,24,26,0.3)'); p.L([Q(0, 0), Q(1, 0)], 0.022, 'rgba(150,156,160,0.14)');
  for (let i = 0; i < l / 0.11; i++) { if (p.r() > hell) continue; const t = p.r(), w = (0.03 + p.r() * p.r() * 0.3) / l, d = (p.r() - 0.5) * 0.02; p.L([Q(t, d), Q(Math.min(1, t + w), d + (p.r() - 0.5) * 0.01)], 0.01 + p.r() * 0.014, `rgba(190,197,200,${(0.1 + p.r() * p.r() * 0.45).toFixed(2)})`); }
};
/** Schindeln: Reihen t hoch, jede l breit, halb versetzt; nur Schlitze oder rundum Fugen */
const schindeln = (p, b, h, y0, t, l, farben, { schlitz = 0, fuge = 0.52 } = {}) => {
  for (let j = 0, y = y0; y < h; j++, y += t) for (let i = -1; i <= b / l + 1; i++) {
    const x = KR + (i + (j % 2) * 0.5) * l + (p.r() - 0.5) * 0.012, a = p.r(); p.R(x, y, l + 0.004, t + 0.004, farben[p.r() * farben.length | 0]); p.G(x, y, l + 0.004, t, `rgba(255,255,255,${(a * 0.045).toFixed(3)})`, 'rgba(0,0,0,0.05)');
    if (schlitz) p.R(x, y + t - schlitz, 0.011, schlitz, `rgba(26,30,34,${(0.32 + a * 0.38).toFixed(2)})`); else { p.R(x, y, 0.012, t, `rgba(20,22,22,${(fuge * (0.7 + a * 0.4)).toFixed(2)})`); p.R(x, y + t - 0.011, l + 0.004, 0.013, `rgba(20,22,22,${fuge})`); }
  }
};
/** Kappen quer über den First, je 12 cm sichtbar */
const kappen = (p, b, bis, f, kante) => { p.R(0, 0, b, KR + bis, f); for (let x = KR - 0.12; x < b; x += 0.12) { const d = (p.r() - 0.5) * 0.01; p.R(x, 0, 0.12, KR + bis, p.r() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.045)'); p.L([[x + d, 0], [x + 0.012 + d, KR + bis * 0.5], [x + 0.006 + d, KR + bis]], 0.009, 'rgba(20,22,23,0.62)'); } if (kante) { p.R(0, KR + bis - 0.012, b, 0.02, 'rgba(16,18,18,0.85)'); p.R(0, KR + bis + 0.008, b, 0.03, 'rgba(16,18,18,0.22)'); } };
/** Flechten: viele kleine helle Punkte um eine Mitte */
const flechten = (p, x, y, rx, ry, n) => { const C = ['rgba(150,150,122,', 'rgba(168,168,146,', 'rgba(132,136,116,', 'rgba(140,138,110,']; for (let i = 0; i < n; i++) { const w = p.r() * 6.283, q = Math.sqrt(p.r()) * (0.6 + p.r() * 0.6), r = 0.005 + p.r() * p.r() * 0.017; p.O(x + Math.cos(w) * q * rx, y + Math.sin(w) * q * ry, r * (0.8 + p.r() * 0.8), r, C[i % 4] + (0.16 + p.r() * 0.4).toFixed(2) + ')', p.r() * 3); } };

const WNB = 13.2, WNH = 2.46, WSB = 13.85, WSH = 4.62, ONB = 8.1, ONH = 3.87, OSB = 8.35, OSH = 4.94;
const felder = { da_wn: kachelfeld(68, WNB, WNH), da_ws: kachelfeld(56, WSB, WSH), da_on: kachelfeld(104, ONB, ONH), da_os: kachelfeld(84, OSB, OSH), da_sn: kachelfeld(100, 2, 1.3596), da_pl: [1.1, 2.75, 60] };
const PAPPE = '#585d60', NORD = ['#545a5d', '#53595c', '#565c5f', '#51575a', '#565b5c'], SUEDF = ['#676c70', '#656a6e', '#696e72', '#64696c'];
function malen(feld) {
  // Westdach nach Norden: x = GRENZE − s, y = Weg vom Rand der Kissen hinunter
  feld('da_wn', (p, b, h) => {
    pappe(p, b, h, PAPPE, 90); const X = (s) => KR + GRENZE - s, Y = (t) => KR + 5.725 - t; p.R(0, Y(3.92), b, 2, 'rgba(120,124,104,0.05)'); p.R(0, 0, b, Y(4.82), 'rgba(16,18,20,0.05)');
    naht(p, 0, Y(4.82), b, Y(4.82), 0.75); naht(p, 0, Y(3.92), b, Y(3.92), 0.55); for (const [s, a, e, k] of [[10.65, 5.8, 4.82, 0.7], [6.1, 4.82, 3.92, 0.12], [10.9, 4.82, 3.92, 0.3], [4.3, 3.92, 3.1, 0.6], [1.0, 5.8, 4.82, 0.08]]) naht(p, X(s), Y(a), X(s), Y(e), k);
    // helle Stellen, wo die Keile zwischen den Rinnen anfangen, und Falten in der Pappe
    for (let i = 0; i < 6; i++) { const m = (RINNEN[i] + RINNEN[i + 1]) / 2; for (let k = 0; k < 16; k++) p.O(X(m + (p.r() - 0.5) * 0.9), Y(3.28 + p.r() * 0.1), 0.12 + p.r() * 0.22, 0.02 + p.r() * 0.05, 'rgba(190,198,202,0.045)', (p.r() - 0.5) * 0.3); }
    for (const q of [[[8.7, 3.3], [8.85, 3.45], [9.15, 3.55], [9.4, 3.8]], [[9.75, 3.3], [9.55, 3.45], [9.62, 3.7], [9.7, 3.88]], [[10.6, 3.35], [10.8, 3.42], [11.0, 3.48], [11.05, 3.8]]]) { p.L(q.map(([s, t]) => [X(s), Y(t)]), 0.014, 'rgba(24,26,26,0.5)'); p.L(q.map(([s, t]) => [X(s) - 0.012, Y(t) - 0.012]), 0.012, 'rgba(190,194,192,0.16)'); }
  });
  // Westdach nach Süden: x = s + 1,85, y = Weg vom Rand der Kissen hinunter
  feld('da_ws', (p, b, h) => {
    pappe(p, b, h, '#60666b', 120); const X = (s) => KR + s + 1.85, Y = (t) => KR + t - 6.765; p.R(X(2.4), 0, 8.7, Y(7.64), 'rgba(16,18,20,0.07)'); p.R(X(11.05), Y(7.64), 2, Y(10.4) - Y(7.64), 'rgba(16,18,20,0.08)');
    for (const [t, k] of [[7.64, 0.6], [8.46, 0.5], [9.3, 0.55], [10.21, 0.5]]) naht(p, 0, Y(t), b, Y(t) - 0.02, k); for (const [s, a, e] of [[7.2, 6.7, 7.64], [9.15, 7.64, 8.46], [6.55, 9.3, 10.21], [7.25, 10.21, 11.5], [2.4, 6.7, 7.64], [3.4, 8.46, 9.3], [11.05, 7.64, 10.3], [2.5, 10.21, 11.5]]) naht(p, X(s), Y(a), X(s), Y(e), 0.1);
  });
  // Ostdach nach Norden: x läuft nach Westen, y = Weg vom First hinunter
  feld('da_on', (p, b, h) => {
    p.R(0, 0, b, h, NORD[0]); schindeln(p, b, h, KR + 0.265 - 0.1133, 0.1133, 0.3333, NORD); kappen(p, b, 0.255, '#5a6063', true); const X = (s) => KR + 7.9 - s, Y = (t) => KR + t;
    for (const [s, t, rx, ry, n] of [[0.35, 0.8, 0.34, 0.16, 260], [0.25, 0.45, 0.28, 0.17, 170], [1.18, 0.42, 0.26, 0.17, 190], [1.2, 0.16, 0.3, 0.07, 90], [0.2, 0.12, 0.25, 0.08, 40], [0.2, 1.18, 0.2, 0.17, 70], [1.95, 0.92, 0.3, 0.2, 130], [0.55, 1.68, 0.5, 0.18, 120], [2.3, 0.5, 0.5, 0.25, 60], [3.4, 0.6, 0.6, 0.3, 120], [4.6, 0.2, 0.6, 0.1, 120], [5.6, 0.18, 0.5, 0.09, 110], [7.2, 0.14, 0.35, 0.1, 190], [5.2, 1.3, 0.7, 0.4, 130], [6.7, 0.8, 0.5, 0.3, 110], [1.2, 2.4, 0.8, 0.5, 130], [3.0, 2.0, 0.9, 0.6, 130], [6.0, 2.4, 1.2, 0.7, 130]]) flechten(p, X(s), Y(t), rx, ry, n);
    for (let i = 0; i < 1300; i++) { const x = p.r() * b, y = p.r() * h, r = 0.004 + p.r() * 0.008; p.O(x, y, r, r, i % 3 ? 'rgba(160,162,146,0.3)' : 'rgba(196,200,198,0.4)'); }
    { const x = X(0.89), y = Y(0.785); p.K(x, y, 0.028, 0.024, 0.014, 'rgba(176,178,134,0.65)'); }
  });
  // Ostdach nach Süden: x läuft nach Osten; man sieht fast nur die kurzen Schlitze
  feld('da_os', (p, b, h) => {
    p.R(0, 0, b, h, SUEDF[0]); schindeln(p, b, h, KR + 0.1, 0.1133, 0.3333, SUEDF, { schlitz: 0.075 }); for (let y = 0.3; y < h; y += 0.05 + p.r() * 0.16) { const x = p.r() * b * 0.6; p.R(x, y, 1 + p.r() * 5, 0.02 + p.r() * 0.03, p.r() < 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(10,12,14,0.045)'); }
    kappen(p, b, 0.13, SUEDF[1], false); const X = (s) => KR + 0.35 + s, Y = (t) => KR + t; for (const [s, t] of [[1.62, 0.62], [3.9, 0.62], [6.05, 0.62]]) for (let i = 0; i < 26; i++) p.O(X(s + (p.r() - 0.5) * 0.24), Y(t - 0.36 + p.r() * 0.1), 0.012, 0.01, i % 2 ? 'rgba(176,160,70,0.35)' : 'rgba(150,146,110,0.3)');
    for (let i = 0; i < 320; i++) p.O(p.r() * b, p.r() * h, 0.006, 0.006, i % 4 ? 'rgba(200,204,206,0.25)' : 'rgba(24,26,28,0.35)');
  });
  feld('da_sn', (p, b, h) => { const t = 1.3596 / 12, l = 1 / 3, S = Array.from({ length: 72 }, () => [NORD[p.r() * 5 | 0], p.r()]); p.R(0, 0, b, h, NORD[0]); for (let J = -1; J <= 12; J++) for (let I = -2; I <= 7; I++) { const j = mod(J, 12), [f, a] = S[j * 6 + mod(I, 6)], x = KR + (I + (j % 2) * 0.5) * l, y = KR + J * t; p.R(x, y, l + 0.004, t + 0.004, f); p.R(x, y, 0.012, t, `rgba(20,22,22,${(0.45 + a * 0.25).toFixed(2)})`); p.R(x, y + t - 0.011, l + 0.004, 0.013, 'rgba(20,22,22,0.6)'); } });
  // Fläche zwischen zwei Rinnen: hell abgerieben, eine Naht quer
  feld('da_pl', (p, b, h) => { pappe(p, b, h, '#656b6f', 24); for (let i = 0; i < 34; i++) p.O(p.r() * b, p.r() * h, 0.03 + p.r() * 0.1, 0.2 + p.r() * 0.5, i % 3 ? 'rgba(200,206,210,0.02)' : 'rgba(20,22,24,0.025)'); for (let i = 0; i < 20; i++) p.O(b * p.r(), 0.05 + p.r() * 0.16, 0.1 + p.r() * 0.2, 0.03 + p.r() * 0.05, 'rgba(200,206,209,0.045)'); naht(p, 0, 0.22, b, 0.22, 0.25); naht(p, 0, 1.03, b, 1.03, 0.6); });
}

/** Vieleck an einer Geraden kappen: f(p) ≥ 0 bleibt */
const kappe = (poly, f) => { const aus = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = f(p), b = f(q); if (a >= 0) aus.push(p); if ((a >= 0) !== (b >= 0)) aus.push(p.map((v, k) => v + (q[k] - v) * a / (a - b))); }); return aus; };

const minus = (p, q) => p.map((v, i) => v - q[i]), kreuz = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], eins = (p) => { const l = Math.hypot(...p); return p.map((v) => v / l); }, mal = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
/** Ebene aus Weltpunkten (Vieleck ohne einspringende Ecken) mit einem einzigen Bild belegen: a = Ecke links unten im Bild, t0 = Richtung nach rechts */
export const hautwerk = (Z) => (bild, p, a, t0, kb, kh, col) => { let n = eins(kreuz(minus(p[1], p[0]), minus(p[2], p[0]))); if (n[1] < 0) n = n.map((v) => -v); const t = eins(minus(t0, n.map((v) => v * mal(t0, n)))), u = kreuz(n, t); let f = p.map((w) => { const m = minus(w, a); return [mal(m, t), mal(m, u)]; }); if (f.reduce((s, q, i) => { const r = f[(i + 1) % f.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) < 0) f = f.reverse(); Z.kachel({ n, t, E: (s, v, h = 0) => a.map((w, i) => w + t[i] * s + u[i] * v + n[i] * h) }, bild, f, { versatz: 0, kb, kh, col }); };

export const dach28 = {
  name: 'Großes Dach hinter Hauptstraße 28', hinten: true, felder, malen,
  umbauen(haeuser, gauben) {
    const weiss = finde(haeuser, 'Ur0U'), nr30 = finde(haeuser, 'UqIa'), ueber = finde(haeuser, 'UqIa_overhang'); if (!weiss || !nr30 || !ueber) return false;
    for (const b of [weiss, nr30, ueber]) { b.r = []; b.ohneAnbau = true; ohneGaube(gauben, b); }
    wandWeg(nr30, [239.86, -25.99], [240.21, -20.35], -40); wandWeg(nr30, [227.28, -18.37], [227.39, -24.05], -40);      // Innenwand und Westwand ragten über das Dach; die Westwand steht in bauen() neu, ohne Fenster
    return weiss;
  },
  bauen(B) {
    const { N: Z, K } = werk(B), { neg } = B;
    const haut = hautwerk(Z);
    /** kleine Fläche in einer Farbe aus Punkten [s, o, y] auf dem Westdach */
    const flicken = (p, col) => { const q = p.map(([s, o, y]) => P(s, o, y)); let n = eins(kreuz(minus(q[1], q[0]), minus(q[2], q[0]))); if (n[1] < 0) n = neg(n); for (let i = 1; i + 1 < q.length; i++) K.tri(q[0], q[i], q[i + 1], n, col); };
    const TT = [T[0], 0, T[1]], TN = neg(TT), DD = eins([D[0], -0.061, D[1]]), DN = neg(DD), pa = farbe(PAPPE), west = ([s, o]) => s - sW(o), flug = ([s, o]) => 12.33 - 0.131 * o - s;

    // ======================= Westdach: Dachpappe =======================
    const oK = 5.553, oL = 6.529; haut('da_wn', [[GRENZE, PO], [GRENZE, oK], [sW(oK), oK], [sW(PO), PO]].map(([s, o]) => P(s, o)), P(GRENZE, PO), TN, WNB, WNH, B.EINS);
    { const lage = ([x, z]) => { const a = [x - A[0], z - A[1]]; return [a[0] * T[0] + a[1] * T[1], a[0] * N[0] + a[1] * N[1]]; }, rand = SUED.map(lage); haut('da_ws', [...rand, [GRENZE, oL], [sW(oL), oL]].map(([s, o]) => P(s, o, yS(o))), P(-1.85, 10.98, yS(10.98)), TT, WSB, WSH, B.EINS); }
    // Kissen am First: jedes in der Mitte etwas höher, dazwischen helle Nähte
    const teil = Array.from({ length: 14 }, (_, i) => -0.35 + 0.9167 * (i - 1)); teil[0] = sW(FO); teil.push(GRENZE);
    for (let i = 0; i + 1 < teil.length; i++) {
      const a = teil[i], e = teil[i + 1], m = (a + e) / 2, h = e - a > 0.6 ? 0.1 : 0.02, f = 0.95 + (i * 37 % 7) * 0.012, an = i ? a : sW(oK), as = i ? a : sW(oL);
      const ha = i ? h : 0, he = i + 2 < teil.length ? h : 0, z = 0.18;       // die Naht liegt auf dem Buckel, dazwischen eine flache Mulde
      flicken([[an, oK, yN(oK) + ha * z], [m, oK, yN(oK)], [m, FO, yN(FO)], [a, FO, yN(FO) + ha]], dunkler(pa, f * 0.86)); flicken([[m, oK, yN(oK)], [e, oK, yN(oK) + he * z], [e, FO, yN(FO) + he], [m, FO, yN(FO)]], dunkler(pa, f * 1.05)); flicken([[m, FO, yN(FO)], [e, FO, yN(FO) + he], [e, oL, yS(oL) + he * z], [m, oL, yS(oL)]], dunkler(pa, f * 1.1)); flicken([[a, FO, yN(FO) + ha], [m, FO, yN(FO)], [m, oL, yS(oL)], [as, oL, yS(oL) + ha * z]], dunkler(pa, f * 0.94));
      if (i) { const hell = farbe(i % 3 ? '#71777b' : '#7c8286'), w = 0.011; flicken([[a - w, oK, yN(oK) + ha * z + 0.006], [a + w, oK, yN(oK) + ha * z + 0.006], [a + w, FO, yN(FO) + ha + 0.007], [a - w, FO, yN(FO) + ha + 0.007]], hell); flicken([[a - w, FO, yN(FO) + ha + 0.007], [a + w, FO, yN(FO) + ha + 0.007], [a + w, oL, yS(oL) + ha * z + 0.006], [a - w, oL, yS(oL) + ha * z + 0.006]], dunkler(hell, 0.95)); }
      for (let k = 0; k < 4; k++) { const u = a + (e - a) * k / 4, v = a + (e - a) * (k + 1) / 4, z2 = (s) => (s < m ? ha * (m - s) / (m - a) : he * (s - m) / (e - m)) * z + 0.006, c = (k * 3 + i) % 4 ? '#62686d' : '#747b80'; if (u > sW(oK)) flicken([[u, oK - 0.014, yN(oK - 0.014) + z2(u)], [v, oK - 0.014, yN(oK - 0.014) + z2(v)], [v, oK + 0.012, yN(oK + 0.012) + z2(v)], [u, oK + 0.012, yN(oK + 0.012) + z2(u)]], farbe(c)); flicken([[u, oL - 0.012, yS(oL - 0.012) + z2(u)], [v, oL - 0.012, yS(oL - 0.012) + z2(v)], [v, oL + 0.014, yS(oL + 0.014) + z2(v)], [u, oL + 0.014, yS(oL + 0.014) + z2(u)]], farbe(c)); }
    }
    // Rinnen und die ebenen Flächen dazwischen
    const u0 = 0.36, k = (YP - YT) / RB, dunkel = farbe('#3f464b'), mittel = farbe('#50565b'), grund = farbe('#555b5c'), ou = (YT + 1.542 - HEB) / 0.2472;
    RINNEN.forEach((c, i) => {
      const tief = (s) => YP - (RB - Math.abs(s - c)) * k, teil2 = (poly, y, col) => { const q = kappe(kappe(poly, west), flug); if (q.length > 2) flicken(q.map(([s, o]) => [s, o, y(s, o)]), col); };
      teil2([[c - RB, PO], [c - RB, u0], [c, u0], [c, ou]], tief, dunkel); teil2([[c + RB, PO], [c + RB, u0], [c, u0], [c, ou]], tief, mittel); teil2([[c - RB, PO], [c + RB, PO], [c, ou]], (s, o) => yN(o), grund);
      if (i < 6) { const a = c + RB, e = RINNEN[i + 1] - RB; haut('da_pl', [P(a, u0, YP), P(e, u0, YP), P(e, PO + 0.02, YP), P(a, PO + 0.02, YP)], P(e, 0.44 - KR, YP), TN, 1.0, 2.65, B.EINS); }
    });
    { const a = P(sW(0.4), 0.4, 0), b = P(12.3, 0.4, 0); K.quad([a[0], -1.3, a[2]], [b[0], -1.3, b[2]], [b[0], -0.5, b[2]], [a[0], -0.5, a[2]], [N[0], 0, N[1]], farbe('#6f7274')); }      // Rückseite vom Schriftband

    // ======================= Ostdach: Schindeln =======================
    const unten = [[240.84, -15.47], [244.33, -17.04], [248.03, -18.92]], NW = F(GRENZE, 2.6);
    { const a = G(7.9, -3.76); haut('da_on', [NW, [244.1, -23.65], [247.97, -23.2], FE, KN].map(([x, z]) => E('on', x, z)), E('on', a[0], a[1]), DN, ONB, ONH, B.EINS); }
    { const a = G(-0.35, 4.75); haut('da_os', [...unten, FE, KN].map(([x, z]) => E('os', x, z)), E('os', a[0], a[1]), DD, OSB, OSH, B.EINS); }
    // Stufe von der Pappe zu den Schindeln
    for (const [a, b, e] of [[2.6, FO, 'on'], [FO, 10.83, 'os']]) { const p = P(GRENZE, a), q = P(GRENZE, b); K.quad([p[0], p[1] - 0.02, p[2]], [q[0], q[1] - 0.02, q[2]], E(e, q[0], q[2]), E(e, p[0], p[2]), TN, farbe('#2c2f31')); }

    // ======================= Flügel über dem Eingang =======================
    const FZ = -28.68, W0 = [239.635, -23.72], W1 = [239.347, FZ], W2 = [239.24, -30.28], OX = 244.2, first = (x) => E('fs', x, FZ);
    haut('da_sn', [E('fs', ...W0), E('fs', OX, -23.62), first(OX), first(W1[0])], E('fs', 239, -23.6), [1, 0, 0], 2, 1.3596, B.EINS); haut('da_sn', [E('fn', OX, W2[1]), E('fn', ...W2), first(W1[0]).map((v, i) => (i === 1 ? E('fn', W1[0], FZ)[1] : v)), E('fn', OX, FZ)], E('fn', OX, W2[1]), [-1, 0, 0], 2, 1.3596, B.EINS);
    for (let x = W1[0]; x < OX - 0.05; x += 0.122) { const a = E('fs', x, FZ + 0.16, HEB + 0.012), b = E('fs', x + 0.114, FZ + 0.16, HEB + 0.012), c = E('fs', x + 0.114, FZ, HEB + 0.03), d = E('fs', x, FZ, HEB + 0.03), e = E('fn', x + 0.114, FZ - 0.16, HEB + 0.012), f = E('fn', x, FZ - 0.16, HEB + 0.012), g = farbe(NORD[(x * 53 | 0) % 5]); K.quad(a, b, c, d, [0, 0.98, 0.15], dunkler(g, 1.05)); K.quad(d, c, e, f, [0, 0.9, -0.44], g); }
    // Westkante: Blech über einer dunklen Wand, vorn die Traufe
    const BLECH = farbe('#8b9197'), RINNE = farbe('#4a4f50'), dw = farbe('#34373b'), kante = [[W2[0], W2[1]], [W1[0], FZ], [239.65, -24.1]], hoehe = ([x, z]) => E(z < FZ ? 'fn' : 'fs', x, z)[1];
    for (let i = 0; i < 2; i++) { const a = kante[i], b = kante[i + 1], ya = hoehe(a), yb = hoehe(b), X = [-1, 0, 0.06]; K.quad([a[0] - 0.02, -1.35, a[1]], [b[0] - 0.02, -1.35, b[1]], [b[0] - 0.02, yb, b[1]], [a[0] - 0.02, ya, a[1]], X, dw); K.balken([a[0] + 0.04, ya + 0.02, a[1]], [b[0] + 0.04, yb + 0.02, b[1]], 0.2, 0.07, BLECH); }
    { const y = E('fn', 241.7, W2[1])[1], X = wand([OX, W2[1]], [W2[0] - 0.05, W2[1]]); K.quad(X.E(0, -1.1, 0.01), X.E(X.l, -1.1, 0.01), X.E(X.l, y + 0.02, 0.01), X.E(0, y + 0.02, 0.01), X.n, farbe('#2f3236')); K.quad(X.E(0, -1.1, 0.01), X.E(X.l, -1.1, 0.01), X.E(X.l, -1.02, -0.36), X.E(0, -1.02, -0.36), B.RUNTER, farbe('#8a8d8e')); B.rinne(X.E(0, y - 0.03, 0.08), X.E(X.l, y - 0.03, 0.08), 0.06, RINNE); }

    // ======================= Ränder =======================
    { // Westseite: glatte Wand ohne Fenster bis unter das Dach, oben Blech
      const Q = wand([227.39, -24.05], [227.2, -14.05]), y = (s) => { const [x, , z] = Q.E(s, 0, 0); return yW((x - A[0]) * N[0] + (z - A[1]) * N[1]) - 0.02; }, sf = 5.72; B.mauer('putz', Q, [[0, -7.3], [Q.l, -7.3], [Q.l, y(Q.l)], [sf, y(sf)], [0, y(0)]], farbe('#cdc7bb'), [], { o: 0.012 });
      const S = (o, h) => { const [x, z] = F(sW(o) + 0.09, o); return [x, yW(o) + h, z]; }; for (const [a, b] of [[0.2, FO], [FO, 10.72]]) K.balken(S(a, -0.03), S(b, -0.03), 0.22, 0.16, BLECH);
    }
    { // Südrand über den Stellplätzen: Brett, Unterseite, dunkle Rinne
      for (let i = 0; i + 1 < SUED.length; i++) {
        const [a, b] = [SUED[i], SUED[i + 1]], ya = E2(a), yb = E2(b), X = wand(a, b), wz = (x) => -14.0 - (x - 227.45) * 1.87 / 12.98 + 0.02, br = farbe('#3e4145');
        K.balken(X.E(0, ya - 0.13, -0.06), X.E(X.l, yb - 0.13, -0.06), 0.03, 0.22, br); K.balken(X.E(0, ya + 0.004, -0.035), X.E(X.l, yb + 0.004, -0.035), 0.07, 0.02, farbe('#2b2e31')); K.quad(X.E(0, ya - 0.23, -0.05), X.E(X.l, yb - 0.23, -0.05), [b[0], yb - 0.21, wz(b[0])], [a[0], ya - 0.21, wz(a[0])], B.RUNTER, farbe('#c9c4b8')); B.rinne(X.E(0, ya - 0.075, -0.02), X.E(X.l, yb - 0.075, -0.02), 0.06, RINNE);
      }
      const e = SUED[0], y = E2(e); K.quad([e[0], y - 0.24, e[1]], [e[0], y, e[1]], [227.22, -1.0, -14.4], [227.22, -1.36, -14.2], [-1, 0, 0], farbe('#3e4145'));
    }
    { // Ostkante: helles Blech auf den grauen Platten vom Giebel
      const a = [247.98, -19.0], m = [247.98, -21.36], e = [247.98, -23.18], q = ([x, z], k) => E(k, x - 0.1, z, HEB + 0.03); K.balken(q(a, 'os'), q(m, 'os'), 0.19, 0.05, BLECH); K.balken(q(m, 'os'), q(e, 'on'), 0.19, 0.05, dunkler(BLECH, 0.96));
      for (const z of [-19.75, -20.7, -22.1]) { const p = E(z > -21.36 ? 'os' : 'on', 247.88, z, HEB + 0.058); K.box(p[0], p[1] - 0.004, p[2], 0.2, 0.01, 0.03, 1, 0, dunkler(BLECH, 0.72)); }
    }

    // ======================= Rohr, Lüfter, Haken =======================
    { const x = 239.72, z = -20.78, y = yN(5.5), S = farbe('#26292c'), st = (a, b, r, c, r1 = r) => K.stange([x, y + a, z], [x, y + b, z], r, c, { n: 12, r1 }); st(-0.05, 0.05, 0.17, farbe('#2f3234'), 0.13); st(0.04, 0.13, 0.12, S, 0.082); st(0.1, 0.38, 0.076, S); st(0.36, 0.385, 0.093, farbe('#6d7072')); st(0.385, 0.42, 0.088, S); st(0.42, 0.44, 0.093, farbe('#6d7072')); st(0.44, 0.62, 0.082, farbe('#2c2f32'), 0.076); st(0.5, 0.52, 0.088, S); st(0.62, 0.66, 0.08, farbe('#8f9599')); K.hindKreis(x, z, 0.12, y - 0.2, y + 0.66, 0.5); }
    for (const [x, z] of [[241.93, -19.95], [244.22, -20.42], [246.28, -20.82]]) {
      const L = (s, t, h) => E('os', x + D[0] * s + M[0] * t, z + D[1] * s + M[1] * t, HEB + h); K.quad(L(-0.16, 0.2, 0.008), L(0.16, 0.2, 0.008), L(0.16, -0.18, 0.008), L(-0.16, -0.18, 0.008), B.AUF, farbe('#6a7075'));
      const kiste = (a, u, v, h0, h1, col, oben) => { const e = [[-a, v], [a, v], [a, -u], [-a, -u]], U = e.map(([s, w]) => L(s, w, h0)), O = e.map(([s, w]) => L(s, w, h1)); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, d = [[M[0], 0, M[1]], [D[0], 0, D[1]], [-M[0], 0, -M[1]], [-D[0], 0, -D[1]]][i]; K.quad(U[i], U[j], O[j], O[i], d, col); } K.quad(...O, [0, 1, 0.27], oben); };
      kiste(0.1, 0.13, 0.13, -0.03, 0.12, farbe('#1f2327'), farbe('#1f2327')); kiste(0.115, 0.145, 0.145, 0.085, 0.13, farbe('#272b2f'), farbe('#5b6166'));
    }
    for (const [x, z] of [[241.21, -20.15], [243.14, -20.5], [245.01, -20.89], [247.05, -21.23]]) { const y = E('os', x, z)[1], S = farbe('#1b1c1e'); K.zug([[x, y - 0.01, z], [x + 0.016, y + 0.04, z + 0.018], [x + 0.004, y + 0.085, z + 0.045], [x - 0.018, y + 0.12, z + 0.05]], 0.009, S, { n: 5 }); K.balken([x, y + 0.006, z - 0.02], [x + 0.03, y - 0.012, z + 0.12], 0.022, 0.006, farbe('#4d4a3c')); }
  },
};
/** Höhe des Westdachs an einem Punkt vom Südrand */
const E2 = ([x, z]) => { const o = (x - A[0]) * N[0] + (z - A[1]) * N[1]; return yS(o); };
