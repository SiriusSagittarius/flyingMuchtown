/**
 * Hauptstraße 13: Kreissparkasse (amtlich Dr.-Wirtz-Straße 4), nach Svens Street-View-Bild vom 25.12.2026 (Blick vom Platz vor der GeschmackSache), Dächer und Terrassen nach Laserpunkten und Luftbild.
 * Erdgeschoss aus braunem Klinker mit Glaseingang unter einer Dachterrasse, ringsum ein Betonband mit Balkenköpfen und einem zweiten Balken darüber; dahinter Haupthaus mit Schieferdach und drei Quergiebeln nach Osten.
 * Dazu der weiße Verbindungsbau zur GeschmackSache (Wand aus Betongittersteinen, dunkles Flachdach) und der Platz davor: Beet mit Eibe, Bank, Mülleimer, Linden.
 * Geschätzt: Ost-, West- und Rückseite.
 * Ein Rahmen für alles: J liegt auf dem Südgiebel des Haupthauses, s von West nach Ost, o nach Süden zum Platz (Erdgeschossfront bei o = 5,58, Glasfront bei o = 3,7).
 */
import { farbe, dunkler, wand, finde, xz, begraben, ohneGaube } from './much-strasse.js?v=3';
import { nord, kachelfeld, KR } from './much-nord.js?v=4';
import { baeume } from './much-baum.js?v=3';

const J = wand([337.5, -62.83], [347.79, -64.49]), X = (s, o) => xz(J, s, o), f = (...p) => p.map(([s, o]) => X(s, o)).flat();
/** Fußboden am Eingang; Betonband unten und oben, Balken darüber unten und oben; Terrasse, flache Rinnen */
const FU = -8.62, BU = -5.85, BO = -4.68, KU = -4.55, KO = -3.97, TE = -4.84, RI = -2.11;
const VO = 5.58, GO = 3.7, G0 = 4.3, RE = 10.24, GW = -0.45;                       // Klinkerwand, Glasfront, ihre Ränder, Giebelwand
const FS = 5.256, FY = 3.27, HI = -18.95, HW = -18.7, WD = (s) => -1.986 + 1.0003 * s, OD = (s) => 8.62 - 1.0186 * s;    // First, Hinterkante, Westdach, Ostdach
const GY = 1.1, GT = 1.2, GR = (GY - RI) / GT, GIEBEL = [{ o: -3.5, s: 10.71, a: GW, e: -6.32 }, { o: -9.47, s: 12.71, a: -6.32, e: -12.29 }, { o: -15.48, s: 14.71, a: -12.29, e: HW }];
/** Außenkante des Betonbands, von Westen am Platz bis zur Nordseite */
const BAND = [[0, 5.7], [RE, 5.7], [RE, -0.306], [12.42, -0.306], [12.42, -6.32], [14.39, -6.32], [14.39, -12.29], [16.37, -12.29], [16.37, -18.72], [14.71, -18.72]];
/** Erdgeschosswände der drei Anbauten: Südwand bei o, Ostwand bei s */
const ANBAU = [{ s0: 10.12, s: 12.26, o: -0.43, e: -6.44 }, { s0: 12.26, s: 14.23, o: -6.44, e: -12.41 }, { s0: 14.23, s: 16.21, o: -12.41, e: -18.54 }];
const TUER = [6.09, 8.02], TT = 0.9, PODEST = [[G0, GO], [G0, 5.6], [4.52, 5.97], [10.17, 6.19], [RE, GO]];
const drin = (l, x, y) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [d, e] = l[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };

// ---------- Maler ----------
const klinker = (p, b, h) => {
  const n = 14, je = 10, t = 1.2 / n, l = 2.4 / je, mod = (a, m) => ((a % m) + m) % m, F = ['#a18a76', '#9d8671', '#998370', '#9f8974', '#978170', '#a38c77', '#9b8672', '#9e8875'], Q = Array.from({ length: n * je }, () => [F[p.r() * F.length | 0], p.r()]); p.R(0, 0, b, h, '#a5968a');
  for (let j = -1; j <= n; j++) for (let i = -2; i <= je + 1; i++) { const [c, z] = Q[mod(j, n) * je + mod(i, je)], x = KR + i * l + (mod(j, n) % 2) * l / 2 + 0.005, y = KR + j * t + 0.005; p.R(x, y, l - 0.01, t - 0.011, c); if (z > 0.7) p.R(x, y, l - 0.01, t - 0.011, z > 0.86 ? 'rgba(66,46,34,0.10)' : 'rgba(255,236,214,0.07)'); p.R(x, y + t - 0.02, l - 0.01, 0.009, 'rgba(56,40,30,0.24)'); p.O(x + 0.03 + z * 0.16, y + 0.03, 0.03, 0.008, 'rgba(255,240,220,0.10)'); }
};
/** Sichtbeton mit Abdrücken der Schalbretter und rostbraunen Körnern */
const schalung = (p, x0, y0, b, h, hell) => { p.R(x0, y0, b, h, hell); for (let x = 0; x < b; x += 0.03 + p.r() * 0.05) p.R(x0 + x, y0, 0.005 + p.r() * 0.012, h, p.r() < 0.55 ? 'rgba(122,112,96,0.14)' : 'rgba(255,253,246,0.17)'); for (let i = 0; i < b * h * 60; i++) p.O(x0 + p.r() * b, y0 + p.r() * h, 0.004 + p.r() * 0.007, 0.003 + p.r() * 0.004, i % 3 ? 'rgba(132,96,80,0.38)' : 'rgba(92,86,74,0.35)'); };
const scheibe = (p, x, y, b, h) => { p.G(x, y, b, h, '#8e999b', '#838d8d', '#747b78', '#5e625d'); for (let i = 0; i < b / 0.09; i++) p.R(x + i * 0.09 + p.r() * 0.02, y, 0.02 + p.r() * 0.02, h * (0.8 + p.r() * 0.2), i % 3 ? 'rgba(206,212,204,0.17)' : 'rgba(52,58,58,0.16)'); };
const rahmen = (p, x, y, b, h, d, c = '#eef0f0') => { p.R(x, y, b, d, c); p.R(x, y + h - d, b, d, c); p.R(x, y, d, h, c); p.R(x + b - d, y, d, h, c); p.R(x + d, y + d, b - 2 * d, 0.008, 'rgba(0,0,0,0.35)'); p.R(x + d, y + d, 0.007, h - 2 * d, 'rgba(0,0,0,0.3)'); };
/** Fenster mit Rollladenkasten oben: zwei Flügel, dunkles Glas */
const buero = (p, b, h, streifen) => { p.R(0, 0, b, h, '#e8eaea'); p.R(0, 0.15, b, 0.02, '#9da2a3'); p.R(0.09, 0.18, b - 0.18, h - 0.25, '#4b4f50'); p.G(0.1, 0.2, b - 0.2, h - 0.28, '#54595a', '#43484a', '#4d5150', '#5a5e58'); for (let i = 0; i < 7; i++) p.R(0.12 + p.r() * (b - 0.5), 0.25 + p.r() * 0.5, 0.1 + p.r() * 0.3, 0.1 + p.r() * 0.3, i % 2 ? 'rgba(160,168,166,0.14)' : 'rgba(16,18,18,0.3)'); if (streifen) { p.R(0.1, 0.29, b - 0.2, 0.17, '#f4605a'); p.T('S', 0.23, 0.375, 0.07, 0.055, '#f8eeee', '900 {}px "Arial Black", Arial, sans-serif'); p.T('Kreissparkasse Köln', 0.62, 0.378, 0.05, 0.62, '#f8eeee'); } else p.R(b / 2 - 0.035, 0.18, 0.07, h - 0.25, '#e4e6e6'); };
const DUNKEL = '#35312f';

const felder = {
  n13_kl: kachelfeld(90, 2.4, 1.2), n13_bb: kachelfeld(80, 2.4, 1.17), n13_bo: kachelfeld(80, 2.4, 0.58), n13_fo: kachelfeld(110, 1.64, 0.82),
  n13_gl: [1.75, 2.7, 85], n13_gr: [1.72, 2.7, 85], n13_in: [1.93, 2.67, 80], n13_it: [0.46, 2.6, 70], n13_fe: [2.37, 1.33, 90], n13_bf: [1.9, 1.33, 70], n13_tt: [1.24, 1.97, 75], n13_of: [1.05, 1.19, 80], n13_ra: [0.92, 0.92, 100],
  n13_sc: [3.95, 0.72, 100], n13_ss: [0.72, 0.86, 100], n13_nr: [0.24, 0.16, 150], n13_po: [2.95, 1.25, 60],
};
function malen(feld) {
  feld('n13_kl', klinker);
  // Betonband mit Rille, Balken darüber mit Absatz
  feld('n13_bb', (p, b, h) => { schalung(p, 0, 0, b, h, '#d6d3c9'); p.G(0, 0, b, 0.2, 'rgba(96,90,76,0.30)', 'rgba(96,90,76,0)'); p.R(0, KR + 0.325, b, 0.016, 'rgba(74,68,56,0.62)'); p.R(0, KR + 0.341, b, 0.01, 'rgba(255,255,250,0.45)'); p.R(0, h - KR - 0.03, b, 0.08, 'rgba(96,90,78,0.28)'); });
  feld('n13_bo', (p, b, h) => { schalung(p, 0, 0, b, h, '#d6d3c9'); p.G(0, 0, b, 0.16, 'rgba(92,88,74,0.34)', 'rgba(92,88,74,0)'); schalung(p, 0, KR + 0.34, b, h - KR - 0.34, '#c6c3b6'); p.R(0, KR + 0.33, b, 0.018, 'rgba(66,62,52,0.72)'); for (let i = 0; i < 9; i++) p.R(p.r() * b, KR + 0.35, 0.02 + p.r() * 0.05, 0.12 + p.r() * 0.1, 'rgba(82,80,66,0.16)'); });
  // Gittersteine: quadratische Löcher mit schrägem Steg
  feld('n13_fo', (p, b, h) => { p.R(0, 0, b, h, '#f1f2f3'); for (let j = -1; j <= 2; j++) for (let i = -1; i <= 4; i++) { const x = KR + i * 0.41 + 0.04, y = KR + j * 0.41 + 0.04, d = 0.33, r = ((i + j) % 2 + 2) % 2; p.R(x, y, d, d, '#b9bec1'); p.V(r ? [[x, y], [x + d, y], [x + d, y + d]] : [[x, y], [x + d, y], [x, y + d]], '#6e7477'); p.V(r ? [[x, y + 0.05], [x + d - 0.05, y + d], [x, y + d]] : [[x + d, y + 0.05], [x + d, y + d], [x + 0.05, y + d]], '#cfd3d5'); p.L(r ? [[x, y], [x + d, y + d]] : [[x + d, y], [x, y + d]], 0.04, '#eceeef'); p.R(x, y, d, 0.02, 'rgba(40,44,48,0.4)'); p.R(x, y, 0.016, d, 'rgba(40,44,48,0.3)'); } });
  // Glasfront: links zwei Scheiben mit Lamellen, rechts zwei Scheiben mit Aushang
  feld('n13_gl', (p, b, h) => { scheibe(p, 0, 0, b, h); p.R(0.17, 0.32, 0.09, 1.15, 'rgba(44,44,44,0.55)'); p.R(0.32, 0.58, 0.26, 0.07, '#b9474c'); for (let i = 0; i < 26; i++) p.O(0.5 + (p.r() - 0.5) * 0.24, 0.95 + (p.r() - 0.5) * 0.3, 0.05, 0.02, i % 2 ? '#6f9440' : '#94b358', p.r() * 3); p.R(0.24, 1.72, 0.05, 0.75, '#d6dad9'); p.R(0.34, 1.8, 0.36, 0.16, 'rgba(38,40,40,0.6)'); p.O(0.52, 2.12, 0.17, 0.1, 'rgba(196,200,198,0.4)'); p.R(0, 2.35, b, 0.35, 'rgba(48,46,42,0.4)'); p.R(0.98, 2.3, 0.5, 0.12, 'rgba(150,108,72,0.45)'); p.R(0.6, 0.02, 0.76, 0.54, 'rgba(66,76,82,0.45)'); rahmen(p, 0.6, -0.03, 0.76, 0.6, 0.03, '#e2e6e6'); rahmen(p, -0.02, 0, 0.8, h - 0.06, 0.045); rahmen(p, 0.75, 0, 1.02, h - 0.06, 0.045); p.R(0, h - 0.09, b, 0.09, '#eceeee'); });
  feld('n13_gr', (p, b, h) => { scheibe(p, 0, 0, b, h); p.G(0.1, 0.05, b - 0.2, 0.75, 'rgba(196,186,150,0.55)', 'rgba(170,178,176,0.25)'); p.R(0.5, 0.1, 0.35, 0.6, 'rgba(150,164,170,0.4)'); p.R(0, 0.95, b, 0.5, 'rgba(66,76,80,0.38)'); p.R(0, 1.55, b, 0.03, 'rgba(206,210,206,0.35)'); p.R(0, 2.2, b, 0.5, 'rgba(50,48,44,0.42)'); rahmen(p, 0, 0, 1.02, h - 0.06, 0.045); rahmen(p, 0.98, 0, 0.75, h - 0.06, 0.045); p.R(1.17, 1.0, 0.26, 0.55, '#dfe2e2'); p.O(1.35, 1.12, 0.05, 0.05, '#c8414a'); for (let i = 0; i < 6; i++) p.R(1.2, 1.24 + i * 0.045, 0.2, 0.014, 'rgba(80,84,86,0.5)'); p.R(0, h - 0.09, b, 0.09, '#eceeee'); });
  // Blick in die offene Halle
  feld('n13_in', (p, b, h) => { p.G(0, 0, b, h, '#393532', '#322f2c', '#2c2927', '#24211f', '#2e2b29'); for (const [x, w] of [[0.05, 0.27], [0.36, 0.25], [0.95, 0.28], [1.27, 0.3], [1.6, 0.28]]) { p.R(x, 0.1, w, 0.17, x < 0.9 ? '#cfcdc4' : 'rgba(196,194,184,0.6)'); p.R(x, 0.28, w, 0.015, 'rgba(0,0,0,0.5)'); } p.R(0.09, 0.32, 0.2, 0.52, '#aab3ae'); p.R(0.09, 0.32, 0.2, 0.03, '#54524e'); for (let i = 0; i < 60; i++) p.O(1.15 + p.r() * 0.7, 0.42 + p.r() * 0.4, 0.05, 0.02, i % 3 ? 'rgba(74,86,58,0.6)' : 'rgba(28,30,24,0.8)', p.r() * 3); p.R(0.75, 0.95, 0.12, 0.52, '#a13b3e'); p.R(0.77, 1.0, 0.08, 0.08, '#d9c4b6'); p.R(1.15, 1.02, 0.25, 0.2, 'rgba(180,186,186,0.5)'); p.R(0.02, 1.1, 0.42, 0.05, '#7b6a55'); p.R(0.05, 1.15, 0.36, 0.5, 'rgba(98,84,68,0.7)'); p.R(1.05, 1.32, 0.8, 0.06, '#7d6b56'); p.R(1.08, 1.38, 0.74, 0.5, 'rgba(90,77,62,0.7)'); p.V([[0, h], [0, 2.1], [b, 2.1], [b, h]], 'rgba(70,64,60,0.55)'); });
  feld('n13_it', (p, b, h) => { scheibe(p, 0, 0, b, h); p.G(0, 0, b, h, 'rgba(40,46,48,0.45)', 'rgba(34,36,36,0.6)'); rahmen(p, 0, 0, b, h, 0.045, '#dfe3e3'); p.R(0, h - 0.62, b, 0.05, '#dfe3e3'); });
  feld('n13_fe', (p, b, h) => buero(p, b, h, true)); feld('n13_bf', (p, b, h) => buero(p, b, h, false));
  feld('n13_tt', (p, b, h) => { p.R(0, 0, b, h, '#eceeee'); p.R(0, 0.1, b, 0.02, '#a4a9aa'); for (const x of [0.07, b / 2 + 0.03]) { const w = b / 2 - 0.1; p.G(x, 0.17, w, h - 0.26, '#666e72', '#4d5356', '#43484a', '#565b5b'); p.R(x + 0.02, 0.19, w * 0.4, h - 0.32, 'rgba(214,218,216,0.28)'); p.R(x, 0.17, w, 0.012, 'rgba(0,0,0,0.4)'); } });
  feld('n13_of', (p, b, h) => { p.R(0, 0, b, h, '#eff0f0'); for (const [x, w] of [[0.07, 0.42], [0.56, 0.42]]) { p.G(x, 0.07, w, h - 0.14, '#7a8890', '#5f6c74', '#535d63'); p.V([[x, 0.6], [x + w * 0.6, 0.07], [x + w, 0.07], [x + w, 0.3], [x, 0.9]], 'rgba(222,232,238,0.14)'); p.R(x, 0.07, w, 0.012, 'rgba(0,0,0,0.4)'); } });
  // rundes Eisengitter
  feld('n13_ra', (p, b, h) => { p.leer(0, 0, b, h); const m = b / 2, c = '#34302d'; p.O(m, m, 0.36, 0.36, 'rgba(40,34,30,0.62)'); p.K(m, m, 0.345, 0.345, 0.035, c); p.K(m, m, 0.2, 0.2, 0.014, c); for (let i = 0; i < 16; i++) { const w = i / 16 * 6.283; p.L([[m + Math.cos(w) * 0.05, m + Math.sin(w) * 0.05], [m + Math.cos(w) * 0.345, m + Math.sin(w) * 0.345]], 0.013, i % 2 ? '#8b8278' : c); } for (let i = 0; i < 4; i++) { const w = i * Math.PI / 2, x = m + Math.cos(w) * 0.42, y = m + Math.sin(w) * 0.42; p.L([[m + Math.cos(w) * 0.34, m + Math.sin(w) * 0.34], [x, y]], 0.018, c); p.O(x, y, 0.025, 0.025, c); } p.O(m, m, 0.06, 0.06, c); p.O(m, m, 0.025, 0.025, '#8b8278'); });
  // rote Buchstaben mit Schatten
  const rot = '#f25f5e', SA = '700 {}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif';
  feld('n13_sc', (p, b, h) => { p.leer(0, 0, b, h); for (const [d, c] of [[0.028, 'rgba(96,88,78,0.55)'], [0.012, '#bf4348'], [0, rot]]) p.T('Kreissparkasse', b / 2 - 0.03 - d, 0.33 + d, 0.43, 3.8, c, SA); });
  feld('n13_ss', (p, b, h) => { p.leer(0, 0, b, h); for (const [d, c] of [[0.03, 'rgba(96,88,78,0.55)'], [0.012, '#bf4348'], [0, rot]]) { p.T('S', 0.37 - d, 0.53 + d, 0.58, 0.62, c, '900 {}px "Arial Black", Arial, sans-serif'); p.O(0.37 - d, 0.115 + d * 0.7, 0.095, 0.095, c); } });
  feld('n13_nr', (p, b, h) => { p.leer(0, 0, b, h); p.T('13', b / 2, h / 2, 0.125, 0.2, '#2f2b26'); });
  feld('n13_po', (p, b, h) => { p.R(0, 0, b, h, '#8a837c'); for (let y = 0; y < h; y += 0.31) for (let x = 0; x < b; x += 0.31) p.R(x + 0.004, y + 0.004, 0.302, 0.302, ['#8f8881', '#8b847d', '#938c85', '#87807a'][p.r() * 4 | 0]); for (let i = 0; i < 40; i++) p.O(p.r() * b, p.r() * h, 0.03 + p.r() * 0.08, 0.02 + p.r() * 0.04, 'rgba(60,54,48,0.10)'); });
}

export default {
  name: 'Hauptstraße 13', nord: true, felder, malen, baumWeg: ['351,-52', '355,-60'],
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'AL1000TlXZ'), c = finde(haeuser, 'AL1000UrQK'); if (!b) return false; for (const h of [b, c]) if (h) { ohneGaube(gauben, h); begraben(h, () => true); h.r = []; h.k = []; }
    const d = 0.22, dach = [0, 1, 2, 3, 4, 5].map((i) => { const y = -1.6 + 0.85 * i; return [y, ...f([Math.max(0, y - 0.35 + 1.986), GW], [Math.min(10.5, (8.62 - y + 0.35) / 1.0186), GW], [Math.min(10.5, (8.62 - y + 0.35) / 1.0186), HW], [Math.max(0, y - 0.35 + 1.986), HW])]; });
    b.k = [[TE, ...f([0, VO], [G0, VO], [G0, GO], [TUER[0], GO], [TUER[0], GO - TT], [TUER[1], GO - TT], [TUER[1], GO], [RE, GO], [RE, GW], [0, GW])], [RI, ...f([0, GW], [10.71, GW], [10.71, HW], [0, HW])], ...dach, ...ANBAU.map((q) => [TE, ...f([10.5, q.o], [q.s, q.o], [q.s, q.e], [10.5, q.e])]),
      ...GIEBEL.map((q) => [RI, ...f([10.6, q.a], [q.s, q.a], [q.s, q.e], [10.6, q.e])]), ...GIEBEL.flatMap((q) => [0, 1, 2].map((i) => { const w = GR * (0.85 - i * 0.3); return [GY - GT * w + 0.3, ...f([8, q.o + w], [q.s, q.o + w], [q.s, q.o - w], [8, q.o - w])]; })),
      [KO, ...f([0, 5.72], [RE + 0.02, 5.72], [RE + 0.02, 5.7 - d], [0, 5.7 - d])], ...BAND.slice(1, -1).map(([s, o], i) => { const [t, u] = BAND[i + 2]; return s === t ? [KO, ...f([s + 0.02, o], [s + 0.02, u], [s - d, u], [s - d, o])] : [KO, ...f([s, o + 0.02], [t, u + 0.02], [t, u - d], [s, o - d])]; })];
    if (c) c.k = [[-3.95, ...f([-4.05, 1.55], [0, 1.55], [0, 6.96], [-4.05, 6.96])], [-2.17, ...f([-0.2, GW], [0, GW], [0, 6.96], [-0.2, 6.96])], [-2.17, ...f([-4.05, 1.55], [0, 1.55], [0, 1.75], [-4.05, 1.75])]];
    return b;
  },
  /** Platz vor dem Eingang auf die Höhe vom Foto, damit das Podest herausschaut */
  gelaende(D) {
    const { x0, z0, nx, hmin, scale } = D.meta.terrain, g = (v) => Math.max(0, Math.min(1, v));
    for (let x = 341; x <= 354; x++) for (let z = -68; z <= -52; z++) { const [s, o] = J.lage(x, z), w = 0.13 * g((s - 3.2) / 1.2) * g((14.6 - s) / 2) * g((9.4 - o) / 3) * g((o + 4) / 3), i = (z - z0) * nx + x - x0; if (w > 0) D.q[i] = Math.round((D.q[i] * scale - w) / scale); }
  },
  hoehe(x, z) { const [s, o] = J.lage(x, z); if (s < 4.2 || s > 10.3 || o < GO - TT || o > 6.3) return null; return drin(PODEST, s, o) || (s > TUER[0] && s < TUER[1] && o <= GO) ? FU : null; },
  bauen(B) {
    const N = nord(B), { K, r, Hb, neg, AUF } = B, { k } = N, UN = B.RUNTER, P = (s, y, o = 0) => J.E(s, y, o), W = (a, b) => wand(X(...a), X(...b));
    const ton = (a, b, c) => { const q = farbe('#ffffff'); q.r = a; q.g = b; q.b = c; return q; }, KLI = ton(1.18, 1.1, 1.03), OST = ton(0.8, 0.82, 0.86), BS = ton(1.2, 1.1, 0.95), BET = farbe('#dad4c4'), BET2 = farbe('#bdbaae'), RA = farbe('#eceeee'), WEISS = farbe('#f1f2f4'), GRAU = farbe('#9ba0a2'), SCHW = farbe('#2b2c2e'), CREME = farbe('#d6caac'), SCH = ton(1.1, 1.08, 1.06), DA = farbe('#979ca4'), DA2 = farbe('#8b9098'), ZINK = farbe('#a4a9ac'), ZIEGEL = { kb: 2.4, kh: 1.28 };
    const kreuz = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], minus = (p, q) => p.map((v, i) => v - q[i]), eins = (p) => { const l = Math.hypot(...p); return p.map((v) => v / l); }, mal = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    /** Dachfläche aus Weltpunkten (Vieleck ohne einspringende Ecken, erster Punkt an der Traufe) */
    const dach = (p, col) => { let n = eins(kreuz(minus(p[1], p[0]), minus(p[2], p[0]))); if (n[1] < 0) n = neg(n); const t = eins([n[2], 0, -n[0]]), u = kreuz(n, t), a = p[0], Q = { n, t, E: (s, v, h = 0) => a.map((w, i) => w + t[i] * s + u[i] * v + n[i] * h) }; let l = p.map((w) => { const m = minus(w, a); return [mal(m, t), mal(m, u)]; }); if (l.reduce((s, q, i) => { const w = l[(i + 1) % l.length]; return s + q[0] * w[1] - w[0] * q[1]; }, 0) < 0) l = l.reverse(); N.kachel(Q, 'n17_sf', l, { versatz: 0, col, ...ZIEGEL }); };
    const stein = (Q, l, loch = [], col = KLI, m = {}) => N.kachel(Q, 'n13_kl', l, { loch, col, versatz: 0.72, ...m });
    /** Fenster in tiefer Laibung mit heller Sohlbank */
    const fenster = (Q, a, e, u, t, bild, tief = 0.1, bank = true) => { B.laibung(Q, B.eck(a, e, u, t), 0, -tief, farbe('#8d7a69'), RA); B.tafel(Q, bild, a, e, u, t, -tief); B.hart(Q.E(a, u, -tief), Q.E(e, u, -tief), Q.E(e, t, -tief), Q.E(a, t, -tief)); if (bank) k(Q, a - 0.03, e + 0.03, u - 0.05, u + 0.004, 0.05, BET, -tief); };

    // ======================= Erdgeschoss zum Platz =======================
    const V = W([0, VO], [RE, VO]), R = W([G0, VO], [G0, GO]), G = W([0, GO], [RE, GO]), E1 = W([RE, GO], [RE, ANBAU[0].o]);
    { const a = 0.78, e = 3.15, u = -7.75, t = -6.42; stein(V, [0, G0, -9.4, BU + 0.02], [[a, e, u, t]]); fenster(V, a, e, u, t, 'n13_fe'); stein(R, [0, R.l, -9.3, BU + 0.02]); k(R, 0.15, 0.95, -8.1, -6.7, 0.03, farbe('#5f6864'), -0.02); k(R, 0.2, 0.9, -8.05, -6.75, 0.034, farbe('#4a5350'), 0.02); k(R, 1.5, R.l, FU, BU, 0.05, farbe('#d9dcda'), -0.02); }
    { const [a, e] = TUER, t = -5.93, z = GO - TT; B.tafel(G, 'n13_gl', G0 + 0.01, a - 0.03, FU, t, 0); B.tafel(G, 'n13_gr', e + 0.03, 9.79, FU, t, 0); for (const [i, j] of [[G0, a], [e, 9.82]]) B.hart(G.E(i, FU, 0), G.E(j, FU, 0), G.E(j, BU, 0), G.E(i, BU, 0));
      k(G, G0, 9.82, t, BU, 0.05, RA, -0.05); for (const s of [G0 + 0.03, a - 0.01, e + 0.01, 9.79]) k(G, s - 0.035, s + 0.035, FU, t, 0.045, RA, -0.04); for (const [i, j] of [[G0 + 0.07, a - 0.05], [e + 0.05, 9.75]]) { k(G, i, j, FU - 0.01, FU + 0.07, 0.04, RA, -0.02); const m = i < 6 ? 5.07 : 9.05; k(G, m - 0.018, m + 0.018, FU + 0.07, t, 0.02, RA, -0.01); }
      const DU = farbe(DUNKEL), hi = W([a, z], [e, z]); B.tafel(hi, 'n13_in', 0, hi.l, FU, t + 0.02, 0); B.hart(hi.E(0, FU, 0), hi.E(hi.l, FU, 0), hi.E(hi.l, t, 0), hi.E(0, t, 0)); for (const Q of [W([a, GO], [a, z]), W([e, z], [e, GO])]) k(Q, 0, Q.l, FU, t + 0.02, 0, DU, -0.02); K.quad(P(a, t, z), P(e, t, z), P(e, t, GO), P(a, t, GO), UN, DU); K.quad(P(a, FU + 0.004, GO), P(e, FU + 0.004, GO), P(e, FU + 0.004, z), P(a, FU + 0.004, z), AUF, farbe('#57514c'));
      B.tafel(W([a, GO - 0.4], [e, GO - 0.4]), 'n13_it', 0.02, 0.48, FU + 0.01, t, 0); K._ring([X(a, GO), X(e, GO), X(e, z), X(a, z)], t, TE, 1); k(G, 6.92, 7.48, t - 0.01, BU - 0.005, 0.12, SCHW, 0.03); k(G, 4.34, 4.52, -5.95, -5.86, 0.14, farbe('#7d2b30'), 0.03); }
    // helle Säule mit Hausnummer, Schaukasten an der Ostseite, Taster auf einem Pfosten
    k(G, 9.82, RE, -9.3, BU, 0.02, CREME, -0.42); B.tafel(G, 'n13_nr', 9.9, 10.14, -6.6, -6.44, 0.026); { const u = [-7.92, -7.78, -6.84, -6.7], o = [0, 0.13, 0.13, 0], a = 0.03, e = 1.35, w = farbe('#e9ebeb'); for (let i = 0; i < 3; i++) K.quad(E1.E(a, u[i], o[i]), E1.E(e, u[i], o[i]), E1.E(e, u[i + 1], o[i + 1]), E1.E(a, u[i + 1], o[i + 1]), i === 1 ? E1.n : i ? AUF : UN, w); for (const [s, n] of [[a, neg(E1.t)], [e, E1.t]]) K.quad(...[0, 1, 2, 3].map((i) => E1.E(s, u[i], o[i])), n, w); k(E1, a + 0.08, e - 0.08, -7.7, -6.92, 0.134, farbe('#8f9698'), 0.12); }
    stein(E1, [0.42, E1.l, -9.4, BU + 0.02], [[1.75, 3.65, -7.75, -6.42]]); fenster(E1, 1.75, 3.65, -7.75, -6.42, 'n13_bf');
    { const s = 8.32, o = 0.66; k(G, s - 0.07, s + 0.07, FU - 0.2, -7.38, o + 0.07, farbe('#a89f92'), o - 0.07); k(G, s - 0.05, s + 0.05, -7.74, -7.62, o + 0.075, RA, o); k(G, s - 0.07, s + 0.07, -7.38, -7.34, o + 0.07, SCHW, o - 0.07); K.hindKreis(...X(s, GO + o), 0.12, FU - 0.2, -7.34, 0.12); }
    // Decke über dem Eingang
    K.quad(P(0, BU + 0.012, 5.7), P(RE, BU + 0.012, 5.7), P(RE, BU + 0.012, GO - 0.05), P(0, BU + 0.012, GO - 0.05), UN, farbe('#d9d6cc')); K._ring([X(G0, 5.7), X(RE, 5.7), X(RE, GO), X(G0, GO)], BU, KO, 1);

    // ======================= Betonband, Balkenköpfe, Balken darüber, Terrassen =======================
    for (let i = 0; i + 1 < BAND.length; i++) {
      const Q = W(BAND[i], BAND[i + 1]), l = Q.l, konkav = (j) => { const [a, b, c] = [BAND[j - 1], BAND[j], BAND[j + 1]]; return a && c ? (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0 : null; }, A = konkav(i), Z = konkav(i + 1);
      N.kachel(Q, 'n13_bb', [0, l, BU, BO], { col: i % 2 ? B.EINS : BS, kh: 1.17, vy: BU, versatz: 0, vs: i * 0.7 }); k(Q, 0, l, BU, BO, -0.004, BET, -0.26);
      const a = A === null ? 0 : A ? 0.0 : -0.02, e = Z === null ? l : Z ? l : l + 0.02; N.kachel(Q, 'n13_bo', [a, e, KU, KO], { o: 0.02, col: i % 2 ? B.EINS : BS, kh: 0.58, vy: KU, versatz: 0, vs: i * 0.9 }); k(Q, a, e, KU, KO, 0.016, BET2, -0.2);
      const n = Math.max(1, Math.round(l / 1.62)), kopf = i ? Array.from({ length: n }, (_, j) => l * (j + 0.5) / n) : [0.43, 1.88, 3.35, 5.05, 6.7, 8.33, 9.75]; for (const s of kopf) k(Q, s - 0.09, s + 0.09, BO - 0.06, KU + 0.05, 0.11, BET, -0.7);
      k(Q, A === null ? 0 : A ? -0.64 : 0.5, Z === null ? l : Z ? l + 0.64 : l - 0.5, TE - 0.05, -4.44, -0.5, farbe('#d9dbda'), -0.64);
    }
    for (const s of [3.35, 6.7]) k(V, s - 0.006, s + 0.006, BU, BO, 0.124, farbe('#8f8a7c'), 0.1);
    { const T = farbe('#cfd0cc'), T2 = farbe('#b7b0a2'), pl = (l, c) => B.platte('beton', l.map(([s, o]) => X(s, o)), TE, AUF, c, true); pl([[0, GW], [RE - 0.2, GW], [RE - 0.2, 5.5], [0, 5.5]], T); pl([[10.6, -6.2], [12.2, -6.2], [12.2, -0.5], [10.0, -0.5]], T2); pl([[12.6, -12.2], [14.2, -12.2], [14.2, -6.5], [12.6, -6.5]], T2); pl([[14.6, -18.6], [16.2, -18.6], [16.2, -12.5], [14.6, -12.5]], T2); }
    // Schrift auf dem Band
    B.tafel(V, 'n13_ss', 4.82, 5.54, -5.71, -4.85, 0.15); B.tafel(V, 'n13_sc', 5.76, 9.71, -5.84, -5.12, 0.15);

    // ======================= Anbauten nach Osten =======================
    for (const q of ANBAU) {
      const S = W([q.s0, q.o], [q.s, q.o]), O = W([q.s, q.o], [q.s, q.e]), m = q === ANBAU[0] ? 11.09 : q.s - 1.14; stein(S, [0, S.l, -9.9, BU + 0.02], [], farbe('#ffffff').multiplyScalar(0.95)); k(S, S.l - 0.38, S.l + 0.01, -9.9, BU, 0.04, BET, -0.38); B.tafel(S, 'n13_ra', m - q.s0 - 0.46, m - q.s0 + 0.46, -7.42, -6.5, 0.03); k(S, m - q.s0 - 0.05, m - q.s0 + 0.05, -7.01, -6.91, 0.06, SCHW, 0.0);
      const F = [[0.75, 2.65], [3.3, 5.2]]; stein(O, [0, O.l, -10.4, BU + 0.02], F.map(([a, e]) => [a, e, -7.75, -6.42]), OST); for (const [a, e] of F) fenster(O, a, e, -7.75, -6.42, 'n13_bf');
    }
    { const Q = W([ANBAU[2].s, -18.54], [10.5, -18.54]); stein(Q, [0, Q.l, -10.4, BU + 0.02], [], OST); }

    // ======================= Haupthaus =======================
    const S = W([0, GW], [10.71, GW]), HO = ton(1.8, 1.85, 1.9); { const T = [[0.73, 1.97], [3.84, 5.08], [6.96, 8.2]], F = [[2.82, 3.87], [6.11, 7.16]]; stein(S, [0, 10.71, TE - 0.05, RI], T.map(([a, e]) => [a, e, TE + 0.02, -2.87]), HO); stein(S, [[0, RI], [10.53, RI], [FS, FY - 0.06], [0, WD(0) - 0.02]], F.map(([a, e]) => [a, e, -1.26, -0.07]), HO); for (const [a, e] of T) fenster(S, a, e, TE + 0.02, -2.87, 'n13_tt', 0.1, false); for (const [a, e] of F) fenster(S, a, e, -1.26, -0.07, 'n13_of'); k(S, 0, 10.74, -2.4, -2.22, 0.03, WEISS, 0); }
    GIEBEL.forEach((q, i) => {
      const Q = W([q.s, q.a], [q.s, q.e]), m = q.a - q.o, T = [[m - 1.95, m - 0.71], [m + 0.71, m + 1.95]], F = [[m - 1.0, m - 0.08], [m + 0.08, m + 1.0]]; stein(Q, [0, Q.l, TE - 0.05, RI], T.map(([a, e]) => [a, e, TE + 0.02, -2.87]), OST); stein(Q, [[m - GR, RI], [m + GR, RI], [m, GY - 0.05]], F.map(([a, e]) => [a, e, -1.4, -0.32]), OST); for (const [a, e] of T) fenster(Q, a, e, TE + 0.02, -2.87, 'n13_tt', 0.1, false); for (const [a, e] of F) fenster(Q, a, e, -1.4, -0.32, 'n13_of'); k(Q, 0, Q.l, -2.4, -2.22, 0.03, WEISS, 0);
      if (i) stein(W([GIEBEL[i - 1].s, q.a], [q.s, q.a]), [0, 2, TE - 0.05, RI], [], HO);
      // Dach des Quergiebels mit heller Kehle, Firsthaube, schmale Kante aus Schiefer
      const v = 7.383, u = 10.53, g = q.s + 0.18; for (const d of [1, -1]) { const o = q.o + d * GR; dach([P(u, RI, o), P(g, RI, o), P(g, GY, q.o), P(v, GY, q.o)], d > 0 ? DA : DA2); const h = 0.03, c = farbe('#dfe2e4'); K.quad(P(v, GY + h, q.o), P(v + 0.2, GY + h, q.o), P(u + 0.2, RI + h, o), P(u - 0.02, RI + h, o + d * 0.02), AUF, c);
        const M = wand(X(g, q.a), X(g, q.e)), a = [q.a - q.o, GY + 0.02], e = [q.a - o, RI + 0.02], l = [a, e].map(([s, y]) => M.E(s, y, 0.01)); K.quad(l[0], l[1], [l[1][0], l[1][1] - 0.24, l[1][2]], [l[0][0], l[0][1] - 0.24, l[0][2]], M.n, farbe('#5d6268')); const w = (y, s) => M.E(y[0], y[1] - 0.22, s); K.quad(w(a, 0), w(e, 0), w(e, -0.2), w(a, -0.2), UN, farbe('#cfcdc4')); }
      K.stange(P(v, GY + 0.02, q.o), P(g + 0.02, GY + 0.02, q.o), 0.08, farbe('#7d8288'), { n: 8 });
    });
    // flache Rinnen zwischen den Giebeln
    [[-0.27, -0.83, 10.74], [-6.15, -6.82, 12.74], [-12.12, -12.83, 14.74], [-18.13, -18.8, 14.74]].forEach(([a, e, s]) => { B.platte('beton', [X(10.35, a), X(10.35, e), X(s + 0.1, e), X(s + 0.1, a)], RI + 0.01, AUF, farbe('#b9bdbf'), true); k(W([s + 0.1, a], [s + 0.1, e]), 0, a - e, RI - 0.13, RI + 0.02, 0.01, ZINK, -0.02); });
    k(W([10.35, -0.27], [10.84, -0.27]), 0, 0.49, RI - 0.13, RI + 0.02, 0.01, ZINK, -0.05);
    // Hauptdach
    { const VR = 0.1, q = (s, o) => P(s, s < FS ? WD(s) : OD(s), o), v = 7.383, u = 10.53, T = -0.25; dach([q(T, HI), q(T, VR), P(FS, FY, VR), P(FS, FY, HI)], DA2); dach([q(v, VR), q(v, HI), P(FS, FY, HI), P(FS, FY, VR)], DA);
      const g = GIEBEL.map((w) => w.o); dach([q(u, VR), q(u, g[0] + GR), q(v, g[0]), q(v, VR)], DA); for (const i of [0, 1]) dach([q(u, g[i] - GR), q(u, g[i + 1] + GR), q(v, g[i + 1]), q(v, g[i])], DA); dach([q(u, g[2] - GR), q(u, HI), q(v, HI), q(v, g[2])], DA);
      K.stange(P(FS, FY + 0.01, VR + 0.01), P(FS, FY + 0.01, HI), 0.1, farbe('#a3a8ac'), { n: 8 }); const o = W([T, VR], [u, VR]), z = (s) => [s - T, s < FS ? WD(s) : OD(s)], h = 0.44;
      for (const [a, e] of [[T, FS], [FS, u]]) { const [i, j] = [z(a), e === FS ? [FS - T, FY] : z(e)], w = a === FS ? [[FS - T, FY], j] : [i, j]; N.kachel(o, 'n17_sf', [[w[0][0], w[0][1] - h], [w[1][0], w[1][1] - h], [w[1][0], w[1][1] + 0.03], [w[0][0], w[0][1] + 0.03]], { o: 0.01, col: SCH, versatz: 0, ...ZIEGEL }); K.quad(o.E(w[0][0], w[0][1] - h, 0), o.E(w[1][0], w[1][1] - h, 0), o.E(w[1][0], w[1][1] - h, -0.56), o.E(w[0][0], w[0][1] - h, -0.56), UN, farbe('#dedbd0')); }
      const n = W([14.71, HW], [0, HW]); stein(n, [0, 14.71, TE - 0.4, RI], [], OST); stein(n, [[14.71 - 10.53, RI], [14.71, RI], [14.71, WD(0) - 0.02], [14.71 - FS, FY - 0.06]], [], OST); const w = W([0, HW], [0, GW]), F = [[2.2, 3.44], [6.6, 7.84], [11.0, 12.24], [15.2, 16.44]]; stein(w, [0, w.l, -8.2, WD(0) - 0.02], F.map(([a, e]) => [a, e, -4.2, -2.95]), KLI); for (const [a, e] of F) fenster(w, a, e, -4.2, -2.95, 'n13_of');
      B.rinne(P(T - 0.07, WD(T) - 0.07, HI), P(T - 0.07, WD(T) - 0.07, VR), 0.08, ZINK); K.quad(P(T, WD(T) - 0.05, VR), P(T, WD(T) - 0.05, HI), P(0, WD(T) - 0.05, HI), P(0, WD(T) - 0.05, VR), UN, farbe('#dedbd0')); }

    // ======================= weißer Verbindungsbau zur GeschmackSache =======================
    { const Q = W([0, 6.96], [0, GW]), L = Q.l, t = -2.17, g0 = 6.96 - 4.72, g1 = g0 + 4.1, y1 = -2.55, y0 = y1 - 1.64; N.kachel(Q, 'n21_pl', [0, L, -9.2, t], { loch: [[g0, g1, y0, y1]], col: WEISS }); N.kachel(Q, 'n13_fo', [g0, g1, y0, y1], { o: -0.05, kb: 1.64, kh: 0.82, vs: g0, vy: y0, versatz: 0 }); B.laibung(Q, B.eck(g0, g1, y0, y1), 0, -0.05, WEISS); k(Q, 0, L, t - 0.17, t, 0.05, farbe('#e3e5e6'), -0.24); k(Q, 0, L, t - 0.32, t - 0.29, 0.03, farbe('#c9cccd'), 0);
      const I = W([-0.2, GW], [-0.2, 6.96]); N.kachel(I, 'n21_pl', [0, L, -7.6, t - 0.1], { loch: [[L - g1, L - g0, y0, y1]], col: WEISS }); N.kachel(I, 'n13_fo', [L - g1, L - g0, y0, y1], { o: -0.05, kb: 1.64, kh: 0.82, vs: L - g1, vy: y0, versatz: 0 });
      const M = W([0, 1.55], [-4.05, 1.55]); N.kachel(M, 'n21_pl', [0, 4.05, -7.6, t], { col: WEISS }); B.tafel(M, 'n13_of', 1.5, 2.55, -5.9, -4.7, 0.02); k(M, 0, 4.05, t - 0.17, t, 0.05, farbe('#e3e5e6'), -0.24); N.kachel(W([-4.05, 1.35], [0, 1.35]), 'n21_pl', [0, 4.05, -4.0, t - 0.1], { col: WEISS }); B.platte('beton', [X(-4.05, 1.55), X(0, 1.55), X(0, 6.96), X(-4.05, 6.96)], -3.95, AUF, farbe('#a9aaa6'), true);
      // dunkles Flachdach auf Balken
      const DU = farbe('#55565c'), o0 = 3.72, y = -1.18; k(W([-4.3, 6.96], [0.05, 6.96]), 0, 4.35, y - 0.34, y - 0.01, 0, DU, o0 - 6.96); B.platte('beton', [X(-4.3, o0), X(0.05, o0), X(0.05, 6.96), X(-4.3, 6.96)], y, AUF, farbe('#7d7f82'), true); for (const s of [-3.9, -2.6, -1.3, -0.12]) K.balken(P(s, y - 0.44, o0 + 0.15), P(s, y - 0.44, 6.9), 0.12, 0.2, farbe('#3f3937')); for (const s of [-3.9, -0.12]) K.balken(P(s, -3.95, 4.95), P(s, y - 0.5, 4.95), 0.14, 0.14, farbe('#3f3937')); K._ring([X(-4.3, o0), X(0.05, o0), X(0.05, 6.96), X(-4.3, 6.96)], y - 0.34, y, 1); k(Q, 0, 1.3, t, y - 0.34, -0.02, WEISS, -0.22); }

    // ======================= Platz: Podest, Beete, Bank, Mülleimer, Bäume =======================
    { const p = PODEST.map(([s, o]) => X(s, o)); B.stufe(p, FU - 0.004, -9.1, farbe('#8b857f')); const E = (t, h) => { const [x, z] = h ? X(G0 + (RE - G0) * t, GO) : X(4.4 + 5.77 * t, 5.94 + 0.25 * t); return [x, FU, z]; }; for (const [a, e] of [[0, 0.5], [0.5, 1]]) N.platte('n13_po', [E(a, 0), E(e, 0), E(e, 1), E(a, 1)], AUF, [0, 1, 0, 1], farbe('#d2cdc8')); }
    { const p = (...l) => l.map(([s, o]) => X(s, o)), ERDE = farbe('#6f6650'), ST = farbe('#8d8b87'), rand = (l, h = 0.1) => { for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [X(...l[i]), X(...l[i + 1])]; K.balken([a[0], Hb(...a) + h - 0.09, a[1]], [b[0], Hb(...b) + h - 0.09, b[1]], 0.12, 0.2, ST); } };
      B.boden('beton', p([0.02, 5.6], [4.28, 5.6], [4.45, 6.1], [3.9, 7.8], [2.75, 8.95], [0.95, 8.6], [0.02, 6.94]), { lift: 0.045, col: ERDE }); rand([[4.5, 6.1], [3.95, 7.85], [2.8, 9.05], [1.0, 8.7]]); B.boden('beton', p([10.2, -0.45], [11.9, -0.45], [11.7, 1.0], [10.98, 3.1], [10.2, 3.95]), { lift: 0.045, col: farbe('#74785c') }); B.boden('beton', p([10.95, 3.05], [11.66, 1.0], [12.14, 0.85], [11.52, 2.6]), { lift: 0.07, col: ST }); B.boden('beton', p([10.22, 3.75], [10.9, 3.0], [11.0, 3.1], [11.02, 3.6], [10.82, 4.6], [10.2, 4.45]), { lift: 0.07, col: ST });
      const bu = (s, o, h, rx, ry, rz, hex, m = {}) => { const [x, z] = X(s, o); B.strauch(x, Hb(x, z) + h, z, rx, ry, rz, hex, { g: 0.2, dichte: 40, ...m }); };
      for (const [s, o, h, w, c] of [[0.42, 6.25, 3.3, 0.4, '#6f8f52'], [0.72, 6.05, 2.9, 0.36, '#779858'], [0.18, 6.0, 2.7, 0.34, '#668549'], [0.95, 6.35, 2.3, 0.34, '#7c9c5a'], [0.5, 6.5, 1.6, 0.5, '#6f8f52']]) bu(s, o, h * 0.5, w, h * 0.5, w, c, { g: 0.17, dichte: 44 });
      bu(3.3, 6.25, 0.92, 0.82, 0.92, 0.55, '#cbdc88', { g: 0.22 }); bu(3.85, 6.2, 0.6, 0.5, 0.6, 0.45, '#c0d47f'); bu(1.9, 6.35, 0.5, 0.72, 0.5, 0.5, '#d6d98f'); bu(2.5, 6.6, 0.42, 0.5, 0.42, 0.45, '#bfd586'); bu(1.4, 7.0, 0.35, 0.55, 0.35, 0.5, '#9cba6c'); bu(2.2, 7.7, 0.25, 0.7, 0.25, 0.6, '#a5bd70'); bu(1.3, 7.9, 0.28, 0.5, 0.28, 0.5, '#aebf74'); bu(11.1, 0.05, 0.25, 0.68, 0.3, 0.38, '#b9c670'); bu(10.7, 0.7, 0.12, 0.35, 0.14, 0.4, '#aab876'); }
    // Bank mit braunen Latten zwischen dunklen Wangen, grauer Mülleimer
    { const Q = wand([342.4, -53.85], [343.25, -55.25]), l = 1.58, g = Hb(342.85, -54.5), LA = farbe('#8a6a5a'), WA = farbe('#50535a'), E = (s, y, o) => Q.E(s, g + y, o); for (const s of [0.04, l - 0.04]) { K.balken(E(s, 0, -0.04), E(s, 0.62, -0.04), 0.08, 0.1, WA); K.balken(E(s, 0, -0.5), E(s, 0.9, -0.62), 0.08, 0.11, WA); K.balken(E(s, 0.4, -0.02), E(s, 0.38, -0.56), 0.08, 0.09, WA); } for (let i = 0; i < 4; i++) K.balken(E(0.05, 0.45 - i * 0.006, -0.08 - i * 0.12), E(l - 0.05, 0.45 - i * 0.006, -0.08 - i * 0.12), 0.1, 0.04, LA); for (let i = 0; i < 3; i++) K.balken(E(0.05, 0.57 + i * 0.13, -0.535 - i * 0.018), E(l - 0.05, 0.57 + i * 0.13, -0.535 - i * 0.018), 0.035, 0.11, LA); K.quad(E(0.72, 0.795, -0.548), E(0.92, 0.795, -0.548), E(0.92, 0.865, -0.55), E(0.72, 0.865, -0.55), Q.n, RA); B.K.hindLinie([Q.E(0, 0, -0.3)[0], Q.E(0, 0, -0.3)[2]], [Q.E(l, 0, -0.3)[0], Q.E(l, 0, -0.3)[2]], 0.5, g - 0.2, g + 0.46, 0.46);
      const [x, z] = [343.3, -55.72], h = Hb(x, z), c = farbe('#b3b6b6'), t = [Q.t[0], Q.t[2]]; K.box(x, h, z, 0.42, 0.62, 0.42, ...t, c); K.box(x, h + 0.62, z, 0.36, 0.16, 0.36, ...t, farbe('#3c3e40')); for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) K.box(x + t[0] * a - t[1] * b, h + 0.62, z + t[1] * a + t[0] * b, 0.08, 0.17, 0.08, ...t, c); K.box(x, h + 0.78, z, 0.42, 0.06, 0.42, ...t, c); K.box(x, h + 0.86, z, 0.52, 0.045, 0.52, ...t, c); K.hindKreis(x, z, 0.26, h - 0.2, h + 0.9, 0.3); }
    { const BA = baeume(B); BA.baum(349.86, -52.97, { h: 10.6, frei: 4.0, rad: 3.9, stamm: 0.25, hex: '#8ea654', rinde: '#6f675f', g: 0.52, dichte: 4.2, neigung: [0.5, 0.4], mitte: [0.7, 0.5] }); BA.baum(354.3, -60.0, { h: 9.6, frei: 3.7, rad: 3.2, stamm: 0.21, hex: '#8ea654', rinde: '#6f675f', g: 0.5, dichte: 4.2 }); BA.baum(352.5, -73.2, { h: 5.6, frei: 1.4, rad: 2.3, stamm: 0.13, hex: '#7a4a55', rinde: '#5f5350', g: 0.6, dichte: 2.4 }); { const y = (t) => Hb(352.9 - 0.9 * t, -77.9 - 6.5 * t); B.hecke([352.9, -77.9], [352.0, -84.4], 1.5, (t) => y(t) - 0.1, (t) => y(t) + 1.5 + 0.08 * Math.sin(t * 17), '#7f9a4e', { g: 0.3, dichte: 14, deckung: 0.9 }); } }
  },
};
