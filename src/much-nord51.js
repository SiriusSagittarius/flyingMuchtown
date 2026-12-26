/**
 * Erdgeschoss von Hauptstraße 37 (Gothaer, Glücklich) und die weiße Reihe Hauptstraße 51 und 53 (Bioresonanzzentrum, Systems Software Services,
 * TintenPro, BIANGA), nach Svens Street-View-Bildern vom 26.12.2026: Schaufenster und Türen als echte Nischen mit gebautem Rahmen, Maße geschätzt.
 */
import { farbe, wand, finde, xz, begraben } from './much-strasse.js?v=3';
import { seite, schrift } from './much-lindenteile.js?v=4';
import { loch, sprossen, stufen, griff, kuebel } from './much-nord37.js?v=9';

const WS = farbe('#f4f4f2'), RA = farbe('#f8f8f6'), SO = farbe('#868b93'), DU = farbe('#26272a'), ZI = farbe('#9aa0a4'), GN = farbe('#49544f'), PL = farbe('#c4c2bc');
/** Raum hinter der Scheibe */
const raum = (p, b, h, wa = '#4a5257', wb = '#6f7577', boden = '#7a7268', n = 3) => { p.G(0, 0, b, h, wa, wb); p.R(0, h * 0.87, b, h * 0.13, boden); for (let i = 0; i < n; i++) p.O(b * (i + 0.5) / n, h * 0.08, 0.14, 0.035, '#fff6da'); };
const glanz = (p, b, h, n = 2) => { for (let i = 0; i < n; i++) { const x = b * (0.2 + i / n); p.V([[x, 0], [x + 0.3, 0], [x - 0.25, h], [x - 0.55, h]], 'rgba(205,222,232,0.08)'); } };
const kleid = (p, x, y, c, l = 0.85) => { p.O(x, y - 0.13, 0.07, 0.09, '#d9d4c8'); p.V([[x - 0.13, y], [x + 0.13, y], [x + 0.1, y + l * 0.35], [x + 0.22, y + l], [x - 0.22, y + l], [x - 0.1, y + l * 0.35]], c); p.R(x - 0.012, y + l, 0.024, 0.45, '#3a3a3a'); p.R(x - 0.13, y + l + 0.43, 0.26, 0.025, '#3a3a3a'); };
const klee = (p, x, y, r, f) => { for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.O(x + a * r * 0.55, y + c * r * 0.5, r * 0.5, r * 0.45, f); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.O(x + a * r * 0.55, y + c * r * 0.5, r * 0.42, r * 0.37, '#f0efea'); p.L([[x, y], [x + r * 0.35, y + r * 1.6]], r * 0.09, f); };
const GOTH = '#1f6fa8', SER = '{}px Georgia, serif';

// ---------- Hauptstraße 37, Erdgeschoss ----------
export const felder37 = { g37_a: [2.3, 2.25, 80], g37_b: [1.1, 2.25, 80], g37_t: [1.3, 2.35, 60], g37_k: [3.2, 2.2, 90], g37_s: [0.85, 2.25, 80], g37_d: [1.0, 2.3, 80], g37_w: [2.4, 2.25, 80], g37_c: [0.8, 0.8, 120] };
export function malen37(feld) {
  const plakat = (p, x, y, b, h, f) => { p.R(x, y, b, h, f); p.O(x + b / 2, y + h * 0.35, b * 0.2, h * 0.12, '#e6c3a8'); p.R(x + b * 0.15, y + h * 0.7, b * 0.7, 0.04, '#fff'); p.R(x + b * 0.15, y + h * 0.78, b * 0.5, 0.03, '#fff'); };
  const saeule = (p, x) => { p.R(x, 0.05, 0.5, 0.25, GOTH); schrift(p, 'Gothaer', x + 0.25, 0.21, 0.11, 0.44, '#fff'); p.R(x, 0.4, 0.5, 1.8, GOTH); plakat(p, x + 0.05, 0.5, 0.4, 0.75, '#c9d6dc'); };
  feld('g37_a', (p, b, h) => { raum(p, b, h, '#3c4246', '#5d6263', '#6b655d'); saeule(p, 0.15); plakat(p, 0.95, 0.5, 0.7, 1.0, '#a8569a'); p.R(1.8, 1.2, 0.4, 0.5, '#d9dadb'); glanz(p, b, h); });
  feld('g37_b', (p, b, h) => { raum(p, b, h, '#3c4246', '#5d6263', '#6b655d', 1); saeule(p, 0.1); plakat(p, 0.68, 0.7, 0.36, 0.7, '#d9572f'); glanz(p, b, h, 1); });
  feld('g37_t', (p, b, h) => { raum(p, b, h, '#2b2f32', '#565a5a', '#8a8378', 1); p.R(0.75, 0.6, 0.4, 1.0, '#c7ccce'); p.R(0.2, 1.3, 0.5, 0.6, '#6b5642'); });
  feld('g37_k', (p, b, h) => { raum(p, b, h, '#2f2c2a', '#5b534b', '#9a8468', 5); p.R(0, 1.88, b, 0.32, '#8b7a66'); for (const [x, y, c, l] of [[0.35, 0.65, '#c4b190', 1.0], [1.0, 0.6, '#d6306e', 0.6], [1.75, 0.65, '#d8323a', 0.95], [2.35, 0.55, '#d62a40', 0.9], [2.85, 0.62, '#e8472e', 0.95]]) kleid(p, x, y, c, l); p.O(2.86, 0.42, 0.13, 0.04, '#d9b36a'); p.R(0.85, 1.6, 0.8, 0.05, '#c9a679'); for (let i = 0; i < 6; i++) p.R(0.88 + i * 0.13, 1.48 - (i % 3) * 0.03, 0.1, 0.13 + (i % 3) * 0.03, ['#e9e2d2', '#8fb09a', '#d98aa0'][i % 3]); for (let i = 0; i < 7; i++) p.O(1.2 + i * 0.05, 1.32 - (i % 2) * 0.08, 0.07, 0.1, i % 2 ? '#4d7a45' : '#3a6338'); schrift(p, 'GLÜCKLICH', 1.35, 0.42, 0.15, 1.1, '#f2f0ea', '400 ' + SER); glanz(p, b, h, 3); });
  feld('g37_s', (p, b, h) => { raum(p, b, h, '#3a3632', '#5f574e', '#9a8468', 1); p.R(0.15, 0.55, 0.45, 0.65, '#54708c'); p.R(0.28, 0.6, 0.2, 0.6, '#ece6da'); p.R(0.1, 1.45, 0.6, 0.3, '#e9e2d2'); p.R(0.15, 1.8, 0.55, 0.05, '#c9a679'); glanz(p, b, h, 1); });
  feld('g37_d', (p, b, h) => { raum(p, b, h, '#2e2b29', '#4d4640', '#8b7a66', 1); schrift(p, '37', 0.72, 0.24, 0.2, 0.3, '#f4f4f0'); p.R(0.25, 0.7, 0.4, 0.75, '#6f6a62'); schrift(p, 'GLÜCKLICH', 0.5, 1.52, 0.1, 0.7, '#f2f0ea', '400 ' + SER); for (let i = 0; i < 4; i++) p.R(0.22, 1.62 + i * 0.07, 0.56 - (i % 2) * 0.12, 0.018, '#dcdad2'); });
  feld('g37_w', (p, b, h) => { raum(p, b, h, '#33302d', '#5d554c', '#9a8468', 4); for (let j = 0; j < 4; j++) { const y = 0.75 + j * 0.34; p.R(0.1, y, b - 0.55, 0.03, '#c9a679'); for (let i = 0; i < 11; i++) { const k = 0.1 + (i * 5 + j * 3) % 4 * 0.045; p.R(0.14 + i * 0.155, y - k, 0.11, k, ['#e9e2d2', '#c46a4a', '#7f9fb0', '#d9b36a', '#a8b89c', '#d98aa0'][(i + j * 2) % 6]); } } kleid(p, 2.15, 0.75, '#4a5058', 0.7); glanz(p, b, h); });
  feld('g37_c', (p, b, h) => { p.R(0, 0, b, h, '#f0efea'); klee(p, b / 2, 0.3, 0.2, '#4a4c4a'); schrift(p, 'GLÜCKLICH', b / 2, 0.73, 0.09, 0.62, '#4a4c4a', '400 ' + SER); });
}
export const umbauen37 = (b) => { if (b) begraben(b, (q) => q.every(([, z]) => z > -54.85)); };
export function bauen37(B, V) {
  const { K } = B, L = V.l, FB = -1.08, O = 1.24, F = [[0.7, 3.0, 'g37_a'], [4.35, 5.45, 'g37_b'], [5.8, 9.0, 'g37_k'], [9.25, 10.1, 'g37_s'], [11.35, 13.75, 'g37_w']].map(([a, e, n]) => [a, e, FB + 0.12, O - 0.05, n]), T = [[3.02, 4.33, FB, O - 0.05, 'g37_t', 1.3], [10.12, 11.12, FB, O - 0.05, 'g37_d', 0.5]];
  B.mauer('anstrich', V, [0, L, -2.4, 1.4], DU, [...F.map((q) => loch(...q, 0.75, DU)), ...T.map((q) => loch(...q, DU))]);
  for (const [a, e] of [[wand([175.13, -55.0], [175.0, -53.42]), 0], [wand([189.3, -52.78], [189.22, -55.4]), 0]]) B.mauer('anstrich', a, [e, a.l, -2.4, 1.4], DU, [], { fest: false });
  for (const q of F) sprossen(B, V, q, { col: DU, b: 0.06, o: -0.06, s: q[1] - q[0] > 3 ? [(q[0] + q[1]) / 2 + 0.2] : [] }); sprossen(B, V, T[1], { col: DU, b: 0.08, o: -0.3 }); griff(B, V, T[1][0] + 0.17, -0.2, -0.29);
  stufen(B, V, 0.1, L - 0.1, [[0, 0.3, FB]], -2.4, farbe('#8b8a86'));                            // flache Schwelle vor der ganzen Front
  // Kugelleuchten am Rahmen, Kleeblatt-Schilder am Band
  for (const s of [0.35, 5.62, 9.12, 14.05]) { const y = 0.95, k = [[0, 0.03], [0.05, 0.1], [0.13, 0.13], [0.21, 0.1], [0.26, 0.03]]; K.stange(V.E(s, y + 0.13, 0), V.E(s, y + 0.13, 0.14), 0.03, DU, { n: 6 }); for (let i = 1; i < 5; i++) K.stange(V.E(s, y + k[i - 1][0], 0.2), V.E(s, y + k[i][0], 0.2), k[i - 1][1], farbe('#f6f5ee'), { n: 10, r1: k[i][1] }); }
  for (const s of [6.5, 13.75]) { B.kasten(V, s, s + 0.8, 1.68, 2.48, 0.95, 0.98, farbe('#d8d6cf')); B.tafel(V, 'g37_c', s, s + 0.8, 1.68, 2.48, 0.986); }
  // Holzregal mit Waren und Taschen, Pflanzkübel, Blumenkasten aus Ton
  { const H = farbe('#b98a55'), g = B.Hb(...xz(V, 12.6, 0.75)), bunt = ['#ece6da', '#6a5a8c', '#5b8fb9', '#d98aa0', '#e2b84a', '#c0483c'].map((c) => farbe(c)); for (const s of [11.7, 13.4]) for (const o of [0.45, 0.95]) K.balken(V.E(s, g, o), V.E(s, g + 1.0 - (o - 0.45) * 0.5, o), 0.05, 0.05, H); for (const [y, o0, o1] of [[0.3, 0.45, 1.0], [0.72, 0.42, 0.85]]) { B.kasten(V, 11.65, 13.45, g + y, g + y + 0.04, o0, o1, H); for (let i = 0; i < 8; i++) B.kasten(V, 11.75 + i * 0.21, 11.9 + i * 0.21, g + y + 0.04, g + y + 0.16 + (i * 7 % 4) * 0.04, o0 + 0.08, o0 + 0.32, bunt[(i + (y > 0.5 ? 2 : 0)) % 6]); }
    const t = B.Hb(...xz(V, 7.4, 0.95)), TO = farbe('#9a5f48'); B.kasten(V, 6.8, 8.1, t - 0.05, t + 0.42, 0.7, 1.2, TO); for (let i = 0; i < 4; i++) { const [x, z] = xz(V, 7.0 + i * 0.3, 0.95); B.strauch(x, t + 0.6, z, 0.24, 0.24, 0.24, ['#4f7f3f', '#6d8f4a', '#8a5a7a', '#5b8a45'][i], { g: 0.15, dichte: 14 }); } const [x, z] = xz(V, 0.35, 0.6); kuebel(B, x, z, B.Hb(x, z), 0.8); }
}

// ---------- weiße Reihe: gemeinsame Teile ----------
const fe = (a, e, u, h, bild) => ({ q: [a, e, u, h], bild, tief: 0.13, col: WS, bank: { col: RA, vor: 0.07, dick: 0.05, ueber: 0.05 } });
const sockel = (B, W, y, aus = []) => { let s = 0; for (const [a, e] of [...aus, [W.l, W.l]]) { if (a - s > 0.02) B.kasten(W, s, a, y - 1.6, y, 0, 0.03, SO); s = e; } };
const bank = (B, W, q) => B.kasten(W, q[0] - 0.06, q[1] + 0.06, q[2] - 0.07, q[2], 0, 0.1, RA);
const fensterbilder = (feld) => { const N = (n, o) => feld(n, (p, b, h) => p.fenster(0, 0, b, h, { f: '#f8f8f6', d: 0.075, glas: ['#66737a', '#343c40'], ...o })); N('r5_1', {}); N('r5_2', { fl: 2 }); };

let A1, M1, C1;
export const weisse51 = {
  name: 'Hauptstraße 51', nord: true,
  felder: { r5_1: [1.2, 1.15, 70], r5_2: [1.85, 1.15, 70], r5_l: [2.35, 1.8, 70], r5_a: [1.9, 2.15, 70], r5_b: [2.3, 2.15, 70], r5_c: [2.9, 2.1, 90], r5_n: [0.85, 2.0, 60] },
  malen(feld) {
    fensterbilder(feld); feld('r5_l', (p, b, h) => { p.G(0, 0, b, h, '#b9c4a6', '#a4b08f'); for (let x = 0.03; x < b; x += 0.09) p.R(x, 0, 0.012, h, 'rgba(60,70,50,0.35)'); p.R(1.3, 1.0, 0.4, 0.28, '#f4f4f0'); });
    feld('r5_a', (p, b, h) => { raum(p, b, h, '#3f474b', '#666c6d', '#7a7268', 2); p.R(0.3, 1.0, 0.3, 0.22, '#f0f0ec'); p.R(1.2, 0.9, 0.4, 0.7, '#8b7a62'); glanz(p, b, h); }); feld('r5_b', (p, b, h) => { raum(p, b, h, '#3b4347', '#60666a', '#7a7268', 2); schrift(p, 'Bioresonanzzentrum', 1.72, 0.45, 0.1, 0.9, '#eef1f0'); schrift(p, 'für Tiere', 1.72, 0.58, 0.1, 0.5, '#eef1f0'); p.R(0.25, 1.55, 0.4, 0.25, '#a8683c'); glanz(p, b, h); });
    feld('r5_n', (p, b, h) => { p.R(0, 0, b, h, '#f1f1ee'); p.R(0.06, 0.06, b - 0.12, h - 0.1, '#e6e6e2'); p.R(0.09, 0.09, b - 0.18, h - 0.16, '#f3f3f0'); p.R(0.1, 1.02, 0.12, 0.025, '#8b8f92'); });
    feld('r5_c', (p, b, h) => { raum(p, b, h, '#6d7a74', '#a3a89a', '#c2b8a2', 3); schrift(p, 'Bioresonanzzentrum für Tiere', b / 2, 0.27, 0.19, 2.6, '#2f9a55'); for (const [x, y, w] of [[0.15, 0.65, 0.42], [1.95, 0.95, 0.55]]) { p.L([[x, h - 0.1], [x + w / 2, y - 0.1], [x + w, h - 0.1]], 0.025, '#a98a60'); p.R(x, y, w, w * 1.25, '#eef2f2'); p.G(x + 0.04, y + 0.04, w - 0.08, w * 1.1, '#5b9cc8', '#cfe3ea'); } p.R(0.75, 1.5, 0.55, 0.05, '#c9a679'); p.R(0.8, 1.55, 0.04, 0.4, '#c9a679'); p.R(1.2, 1.55, 0.04, 0.4, '#c9a679'); p.R(0.95, 1.2, 0.18, 0.3, '#3a4a7a'); p.O(1.6, 1.7, 0.25, 0.17, '#b48a55'); glanz(p, b, h, 3); });
  },
  umbauen(h) { const b = finde(h, 'Ur49'); if (!b) return false; A1 = seite(b, [61.44, -61.75], [66.46, -61.47], [[0, 10.28], [5.03, 10.28]]); M1 = seite(b, [66.88, -60.95], [73.92, -60.56], [[0, 10.28], [7.05, 10.28]]); C1 = seite(b, [74.37, -61.05], [79.4, -60.77], [[0, 10.28], [5.04, 10.28]]); return b; },
  bauen(B) {
    const A = A1, M = M1, C = C1, U = 2.2, Y = 10.28, FB = 4.0, NT = [0.25, 1.1, 4.12, 6.12], GF = [1.85, 4.2, 4.4, 6.2], T1 = [0.7, 2.6, FB, FB + 2.15], T2 = [3.95, 6.25, FB, FB + 2.15], S = [0.9, 3.8, 4.1, 6.2];
    B.mauer('putz', A, [0, A.l, U, Y], WS, [loch(...NT, 'r5_n', 0.12, WS), loch(...GF, 'r5_l', 0.35, WS), fe(1.35, 2.55, 8.2, 9.35, 'r5_1')]); sprossen(B, A, GF, { b: 0.08, o: -0.08 }); bank(B, A, GF);
    B.mauer('putz', M, [0, M.l, U, Y], WS, [loch(...T1, 'r5_a', 0.6, WS), loch(...T2, 'r5_b', 0.6, WS), fe(0.85, 2.7, 8.2, 9.35, 'r5_2'), fe(3.95, 5.8, 8.2, 9.35, 'r5_2')]);
    for (const q of [T1, T2]) { const m = (q[0] + q[1]) / 2; sprossen(B, M, q, { s: [m], y: [FB + 1.02], b: 0.1, o: -0.12 }); B.kasten(M, m - 0.09, m + 0.09, q[2], q[3], -0.19, -0.1, RA); for (const s of [m - 0.13, m + 0.13]) griff(B, M, s, FB + 0.85, -0.11); const g = B.Hb(...xz(M, m, 0.7)), d = (FB - g) / 2; stufen(B, M, q[0] - 0.25, q[1] + 0.25, [[-0.02, 0.55, FB], [0.55, 0.9, FB - d]], U, PL); }
    B.mauer('putz', C, [0, C.l, U, Y], WS, [loch(...S, 'r5_c', 0.5, WS), fe(1.25, 3.3, 8.2, 9.35, 'r5_2')]); sprossen(B, C, S, { b: 0.08, o: -0.08 }); bank(B, C, S);
    sockel(B, A, 4.36, [[NT[0], NT[1]]]); sockel(B, M, 4.12, [[T1[0] - 0.02, T1[1] + 0.02], [T2[0] - 0.02, T2[1] + 0.02]]); sockel(B, C, 3.98);
    B.kasten(M, 3.3, 3.62, 5.3, 5.68, 0, 0.12, farbe('#e9e9e6')); B.kasten(M, 6.6, 6.75, 7.5, 7.75, 0, 0.12, farbe('#dcdcd8')); B.kasten(C, 1.5, 2.4, 7.0, 7.03, 0, 0.05, RA); for (const s of [3.3, 6.65]) { const [x, z] = xz(M, s, 0.45); kuebel(B, x, z, B.Hb(x, z), 0.4); }
  },
};

let A3, M3, C3;
export const weisse53 = {
  name: 'Hauptstraße 53', nord: true,
  felder: { r3_b: [2.95, 2.0, 80], r3_n: [3.0, 0.5, 120], r3_v: [0.5, 0.45, 120], r3_a: [2.0, 2.45, 70], r3_c: [2.4, 2.45, 70], r3_t: [1.1, 2.45, 70], r3_p: [1.75, 0.5, 120], r3_d: [1.0, 0.5, 120], r3_s: [2.6, 1.8, 80], r3_y: [3.3, 0.55, 130] },
  malen(feld) {
    feld('r3_b', (p, b, h) => { raum(p, b, h, '#5f6668', '#a9adab', '#d6d3cb', 4); for (const x of [0.5, 1.5, 2.4]) { p.L([[x, 0.15], [x, 0.4]], 0.01, '#ddd'); p.O(x, 0.48, 0.16, 0.09, '#f7f3e6'); } for (let i = 0; i < 4; i++) { const x = 0.35 + i * 0.68; p.R(x, 1.2, 0.36, 0.04, '#f4f4f2'); p.L([[x + 0.03, 1.24], [x, 1.9]], 0.02, '#f4f4f2'); p.L([[x + 0.33, 1.24], [x + 0.36, 1.9]], 0.02, '#f4f4f2'); p.R(x + 0.02, 0.85, 0.32, 0.28, '#e9e9e6'); } for (let i = 0; i < 6; i++) p.O(1.75 + (i % 3) * 0.26, 0.85 + (i > 2 ? 0.2 : 0), 0.12, 0.09, i % 2 ? '#fff' : '#dfe3e3'); p.R(0.08, 0.3, 0.3, 0.7, '#c9a8a0'); glanz(p, b, h, 3); });
    feld('r3_n', (p, b, h) => { p.leer(0, 0, b, h); 'BIANGA'.split('').forEach((c, i) => { const x = [0.25, 0.68, 1.12, 1.65, 2.2, 2.72][i]; schrift(p, c, x + 0.015, 0.455, 0.52, 0.5, '#6f5423', '700 ' + SER); schrift(p, c, x, 0.44, 0.52, 0.5, '#c79a45', '700 ' + SER); }); });
    feld('r3_v', (p, b, h) => { p.R(0, 0, b, h, '#f1f1ee'); p.O(b / 2, h / 2, 0.17, 0.17, '#b0262c'); schrift(p, 'V', b / 2, 0.31, 0.24, 0.25, '#fff', '700 ' + SER); });
    feld('r3_a', (p, b, h) => { raum(p, b, h, '#3f474b', '#6c7272', '#7a7268', 2); p.R(0.15, 0.9, 0.6, 1.0, '#1d1d1f'); p.O(0.45, 1.25, 0.18, 0.2, '#c9558a'); p.R(1.1, 1.2, 0.7, 0.8, '#8b8f92'); glanz(p, b, h); });
    feld('r3_c', (p, b, h) => { raum(p, b, h, '#3f474b', '#6c7272', '#7a7268', 2); for (const [x, a, c] of [[0.2, 'Tinte', 'Papier'], [1.35, 'Drucker-', 'Patrone ?']]) { p.R(x, 0.85, 0.85, 0.55, '#fbfbf8'); schrift(p, a, x + 0.42, 1.08, 0.17, 0.75, '#1f5fae'); schrift(p, c, x + 0.42, 1.3, 0.17, 0.75, '#1f5fae'); } for (let i = 0; i < 9; i++) p.R(0.2 + i * 0.23, 1.75, 0.17, 0.25, ['#3a7ab8', '#e2b84a', '#c0483c', '#eee'][i % 4]); glanz(p, b, h); });
    feld('r3_t', (p, b, h) => { raum(p, b, h, '#373e42', '#5f6566', '#7a7268', 1); p.R(0.3, 1.0, 0.4, 0.3, '#f0f0ec'); });
    feld('r3_p', (p, b, h) => { p.R(0, 0, b, h, '#fbfbf9'); schrift(p, 'TintenPro', b / 2, 0.34, 0.32, 1.5, '#1f5fae', 'italic 800 {}px Arial, sans-serif'); }); feld('r3_d', (p, b, h) => { p.R(0, 0, b, h, '#e8eaec'); schrift(p, 'Computer', 0.42, 0.22, 0.17, 0.7, '#2c3e5c', '400 ' + SER); schrift(p, 'Doktor', 0.42, 0.41, 0.17, 0.55, '#2c3e5c', '400 ' + SER); p.R(0.8, 0.16, 0.13, 0.18, '#3aa35a'); });
    feld('r3_s', (p, b, h) => { raum(p, b, h, '#59636a', '#8d9496', '#a9a294', 2); p.R(0.15, 0.35, 1.0, 1.0, '#c23a35'); p.R(0.3, 0.5, 0.7, 0.35, '#8b2a28'); for (let i = 0; i < 8; i++) p.R(1.35 + (i % 4) * 0.29, 0.4 + (i > 3 ? 0.45 : 0), 0.23, 0.34, ['#f4f1dc', '#e2dcc0', '#f7f7f2'][i % 3]); for (let i = 0; i < 6; i++) p.R(0.2 + i * 0.4, 1.5, 0.28, 0.16, ['#3a7ab8', '#e2b84a', '#f1f0ea'][i % 3]); glanz(p, b, h); });
    feld('r3_y', (p, b, h) => { p.R(0, 0, b, h, '#f7f8fa'); p.R(0.06, 0.07, 0.4, 0.4, '#58b0a0'); p.R(0.14, 0.14, 0.18, 0.26, '#3a7f92'); schrift(p, 'Systems Software Services', 1.88, 0.28, 0.21, 2.6, '#1f2f6b', '700 ' + SER); schrift(p, 'DESKTOP TO MAINFRAME SOLUTIONS SEIT 1985', 1.88, 0.45, 0.09, 2.5, '#1f2f6b', '400 ' + SER); });
  },
  umbauen(h) { const b = finde(h, 'Ur36'); if (!b) return false; const o = (l) => [[0, 11.12], [l, 11.12]]; A3 = seite(b, [41.0, -62.9], [46.43, -62.58], o(5.44)); M3 = seite(b, [46.41, -62.09], [56.65, -61.52], o(10.26)); C3 = seite(b, [56.67, -62.02], [61.44, -61.75], o(4.78)); return b; },
  bauen(B) {
    const { K } = B, A = A3, M = M3, C = C3, U = 3.0, Y = 11.12, S = [1.4, 4.3, 5.4, 7.35], Q = [0.6, 2.95, 4.72, 6.52], N = [1.2, 9.2], FB = 4.85, D = 7.35, T = 1.15, ob = (a, e, n = 'r5_2') => fe(a, e, 8.95, 10.1, n);
    B.mauer('putz', A, [0, A.l, U, Y], WS, [loch(...S, 'r3_b', 0.5, WS), ob(2.5, 3.7, 'r5_1')]); sprossen(B, A, S, { b: 0.09, o: -0.08 }); bank(B, A, S); B.tafel(A, 'r3_n', 1.3, 4.3, 7.62, 8.12, 0.05); for (const s of [0.95, 4.65]) B.kasten(A, s - 0.05, s + 0.05, 7.8, 7.9, 0, 0.14, DU); B.kasten(A, 0.35, 0.85, 8.35, 8.8, 0.05, 0.17, farbe('#dcdcd8')); B.tafel(A, 'r3_v', 0.35, 0.85, 8.35, 8.8, 0.176); sockel(B, A, 5.32);
    // Mitte: tiefe Eingangsnische mit Podest, Glasfront mit Oberlichtern
    B.mauer('putz', M, [0, N[0], U, D], WS, []); B.mauer('putz', M, [N[1], M.l, U, D], WS, []); B.mauer('putz', M, [0, M.l, D, Y], WS, [ob(1.5, 3.35), ob(6.6, 8.45)]);
    const l = wand(xz(M, N[0], 0), xz(M, N[0], -T)), r = wand(xz(M, N[1], -T), xz(M, N[1], 0)), h = wand(xz(M, N[0], -T), xz(M, N[1], -T)), G = [[0.15, 2.1, 'r3_a'], [2.15, 3.25, 'r3_t'], [3.85, 4.95, 'r3_t'], [5.0, 7.4, 'r3_c']];
    for (const w of [l, r]) B.mauer('putz', w, [0, T, U, D], WS, [], { fest: false }); B.mauer('putz', h, [0, h.l, U, D], WS, G.map(([a, e, n]) => loch(a, e, FB, D - 0.06, n, 0.5, WS)));
    G.forEach(([a, e], i) => { const t = i === 1 || i === 2; sprossen(B, h, [a, e, FB, D - 0.06], { b: 0.08, o: -0.05, y: t ? [D - 0.55, FB + 0.95] : [D - 0.55], s: t ? [] : [(a + e) / 2] }); if (t) griff(B, h, i === 1 ? a + 0.16 : e - 0.16, FB + 0.85, -0.04); });
    K.quad(M.E(N[0], D + 0.001, -T), M.E(N[0], D + 0.001, 0), M.E(N[1], D + 0.001, 0), M.E(N[1], D + 0.001, -T), [0, -1, 0], WS); stufen(B, M, N[0] + 0.01, N[1] - 0.01, [[-T, 0.02, FB]], U, PL); stufen(B, M, N[0] - 0.15, N[1] + 0.3, [[0.02, 0.45, FB], [0.45, 0.8, FB - 0.17]], U, PL);
    B.kasten(M, 5.3, 7.05, 7.55, 8.05, 0, 0.1, farbe('#d5d8dc')); B.tafel(M, 'r3_p', 5.3, 7.05, 7.55, 8.05, 0.106); B.kasten(M, 8.9, 9.9, 7.5, 8.0, 0, 0.1, farbe('#c9cdd1')); B.tafel(M, 'r3_d', 8.9, 9.9, 7.5, 8.0, 0.106); sockel(B, M, 4.95, [[N[0], N[1]]]);
    { const [x, z] = xz(M, 4.75, -0.7); kuebel(B, x, z, FB, 0.7); }
    B.mauer('putz', C, [0, C.l, U, Y], WS, [loch(...Q, 'r3_s', 0.45, WS), ob(1.2, 3.05)]); sprossen(B, C, Q, { b: 0.09, o: -0.08 }); bank(B, C, Q); B.kasten(C, 0.1, 3.4, 6.95, 7.5, 0, 0.12, farbe('#c9ced6')); B.tafel(C, 'r3_y', 0.1, 3.4, 6.95, 7.5, 0.126); sockel(B, C, 4.62); B.kasten(C, 4.2, 4.38, 7.5, 7.8, 0, 0.1, farbe('#e9e9e6')); B.kasten(C, 4.23, 4.35, 7.8, 7.92, 0.02, 0.09, farbe('#d23a32'));
  },
};
