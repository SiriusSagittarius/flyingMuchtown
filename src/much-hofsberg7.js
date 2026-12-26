/**
 * Hinter der Parkplatzmauer, nach Svens Handybild aus dem Fenster seiner Wohnung (25.12.2026), Höhen nach Laserpunkten, Umrisse nach dem Luftbild:
 * Hofsberg 7 (langes weißes Haus mit braunem Dach und kahlem, verwittertem Giebel), davor die Garage mit Dachterrasse und hellem Wellblechdach, die Buchenhecke, der rote Busch
 * und dahinter das gelbe Haus Talstraße 2. Süd- und Westseite von Hofsberg 7 bleiben, wie sie waren.
 * Geschätzt: Garagentor, Kübel auf der Terrasse, Fenster westlich vom Vordach, Erdgeschoss vom gelben Haus.
 * Hängt am Bilderbogen von much-hinter28.js (hinten: true). s läuft von links nach rechts, von außen gesehen.
 */
import { farbe, dunkler, wand, prismen, finde, xz, begraben, linieWeg, ohneGaube } from './much-strasse.js?v=3';
import { kachelfeld, KR } from './much-nord.js?v=4';
import { werk } from './much-hinter28.js?v=5';
import { hautwerk } from './much-dach28.js?v=5';

// ---------- Maße: Hofsberg 7, Dach als Höhe über dem Abstand o vor der Nordwand ----------
const G7 = wand([183.76, 3.09], [184.15, -4.07]), N7 = wand([184.15, -4.07], [167.18, -4.95]), FO = -3.585, FY = 0.74, ST = 0.469, S0 = -0.1, S1 = N7.l + 0.1;
const Y7 = (o) => FY - ST * Math.abs(o - FO), P7 = (s, o, h = 0) => N7.E(s, Y7(o) + h, o), DB = 17.3, DH = 4.6, V7 = 0.42;                   // V7: so weit steht die Nordwand vor dem amtlichen Umriss (Hausecke im Bild fast unter der Dachkante)
// ---------- Garage: Ecken im Uhrzeigersinn von Nordwest, Höhe der Terrasse ----------
const GA = [[190.35, -5.6], [194.35, -6.4], [195.72, 2.3], [191.45, 3.3]], TY = -5.05;
// ---------- Talstraße 2 ----------
const G2 = wand([160.6, 2.82], [161.37, -9.66]), N2 = wand([161.37, -9.66], [146.97, -10.51]), GO = -6.25, GY = 5.97, G4 = 0.712, Y2 = (o) => GY - G4 * Math.abs(o - GO);

const felder = { h7_zb: kachelfeld(44, DB, DH), h7_gi: kachelfeld(37, 7.8, 6.4), h7_ns: [4.3, 2.7, 70], h7_t1: [0.9, 1.75, 60], h7_t2: [0.9, 1.2, 60], h7_t3: [0.9, 1.2, 60], h7_t4: [0.95, 1.3, 50], h7_gt: [3.3, 2.1, 30] };
function malen(feld) {
  // Dach in einem Stück: braune Pfannen, 13 Reihen, dunkle Kante unter jeder Reihe
  feld('h7_zb', (p, b, h) => {
    const F = ['#5f5a58', '#5b5654', '#635e5c', '#575251', '#615c5a'], t = 0.35; p.R(0, 0, b, h, F[0]);
    for (let j = 0; j < 14; j++) { const y = KR + DH - (j + 1) * t; for (let x = 0; x < b; x += 0.3) { p.R(x, y, 0.31, t, F[p.r() * 5 | 0]); p.R(x, y, 0.05, t, 'rgba(28,24,22,0.16)'); p.R(x + 0.12, y, 0.08, t, 'rgba(255,248,240,0.05)'); } p.G(0, y, b, t, 'rgba(255,250,244,0.06)', 'rgba(0,0,0,0.02)', 'rgba(0,0,0,0.08)'); p.R(0, y + t - 0.035, b, 0.05, 'rgba(30,25,24,0.8)'); p.R(0, y + 0.015, b, 0.04, 'rgba(30,25,24,0.25)'); for (let i = 0; i < 18; i++) p.R(p.r() * b, y + t - 0.035, 0.08 + p.r() * 0.3, 0.05, 'rgba(110,100,96,0.3)'); }
    for (let i = 0; i < 70; i++) p.O(p.r() * b, p.r() * h, 0.3 + p.r() * 1.1, 0.06 + p.r() * 0.2, i % 2 ? 'rgba(210,200,190,0.03)' : 'rgba(20,16,14,0.045)');
  });
  // Giebel: alter weißer Putz mit senkrechten Laufspuren, links gelblich, oben unter dem Dach dunkler
  feld('h7_gi', (p, b, h) => {
    p.R(0, 0, b, h, '#dedcd7'); for (let i = 0; i < 150; i++) p.O(p.r() * b, p.r() * h, 0.2 + p.r() * 0.7, 0.1 + p.r() * 0.4, i % 2 ? 'rgba(255,255,252,0.07)' : 'rgba(120,112,98,0.03)', p.r() * 3);
    for (let i = 0; i < 170; i++) { const x = p.r() * b, y = p.r() * h * 0.8, w = 0.01 + p.r() * 0.05, l = 0.4 + p.r() * 2.6; p.G(x, y, w, l, 'rgba(116,108,94,0)', `rgba(116,108,94,${(0.05 + p.r() * 0.12).toFixed(2)})`, 'rgba(116,108,94,0)'); }
    p.R(0, 0, 0.75, h, 'rgba(150,140,104,0.14)'); p.R(0, 0, 0.35, h, 'rgba(130,120,84,0.12)'); for (const y of [2.55, 4.3]) p.R(0, y, b, 0.012, 'rgba(110,104,94,0.22)'); for (let i = 0; i < 26; i++) p.O(p.r() * b, h - p.r() * 0.9, 0.2 + p.r() * 0.5, 0.1 + p.r() * 0.25, 'rgba(96,92,78,0.06)');
    for (const [x0, y0, n] of [[2.1, 3.0, 9], [5.2, 2.2, 7]]) { const q = [[x0, y0]]; for (let i = 0; i < n; i++) q.push([q.at(-1)[0] + (p.r() - 0.4) * 0.16, q.at(-1)[1] + 0.16]); p.L(q, 0.012, 'rgba(90,84,74,0.25)'); }
  });
  // Nordseite vorn: weiße Bretter waagerecht, schmales hohes Fenster
  feld('h7_ns', (p, b, h) => {
    p.R(0, 0, b, h, '#d3d1cb'); for (let y = 0.02; y < h; y += 0.14) { p.R(0, y, b, 0.014, 'rgba(90,88,82,0.42)'); p.R(0, y + 0.014, b, 0.02, 'rgba(255,255,255,0.3)'); } for (let i = 0; i < 50; i++) p.R(p.r() * b, p.r() * h, 0.03, 0.3 + p.r(), 'rgba(120,112,98,0.05)');
    const x = 1.35, y = 0.42, w = 1.3, t = 1.3; p.R(x - 0.04, y - 0.04, w + 0.08, t + 0.08, '#8f8d88'); p.R(x, y, w, t, '#eceae5'); p.G(x + 0.07, y + 0.07, 0.42, t - 0.14, '#5c5f5b', '#454845'); p.G(x + 0.6, y + 0.07, w - 0.67, t - 0.14, '#7a7e78', '#5d615c'); p.R(x + 0.72, y + 0.07, 0.12, t - 0.14, 'rgba(220,222,216,0.3)'); p.R(x - 0.08, y + t, w + 0.16, 0.07, '#efede8');
  });
  // gelbes Haus: Giebelfenster mit weißem Rahmen
  const WR = '#efeeea'; feld('h7_t1', (p, b, h) => { p.R(0, 0, b, h, WR); p.glas(0.08, 0.06, b - 0.16, 0.86, '#4a4c50', '#35373a'); p.glas(0.08, 1.02, b - 0.16, 0.65, '#46484c', '#323437'); });
  feld('h7_t2', (p, b, h) => { p.R(0, 0, b, h, WR); p.glas(0.08, 0.07, b - 0.16, h - 0.15, '#4b4d51', '#37393c'); p.O(0.62, 0.86, 0.05, 0.05, 'rgba(210,206,170,0.5)'); }); feld('h7_t3', (p, b, h) => { p.R(0, 0, b, h, WR); p.R(0.08, 0.07, b - 0.16, h - 0.15, '#9aa69c'); for (let x = 0.1; x < b - 0.12; x += 0.055) p.R(x, 0.07, 0.02, h - 0.15, 'rgba(70,84,76,0.25)'); });
  feld('h7_t4', (p, b, h) => { p.R(0, 0, b, h, '#dcdad4'); for (let y = 0.05; y < 0.55; y += 0.05) p.R(0.04, y, b - 0.08, 0.01, 'rgba(90,90,86,0.4)'); p.glas(0.1, 0.55, b - 0.2, h - 0.63, '#6b7678', '#4a5355'); });
  feld('h7_gt', (p, b, h) => { p.R(0, 0, b, h, '#cfcec9'); for (let y = 0.04; y < h; y += 0.21) p.R(0, y, b, 0.018, 'rgba(80,80,76,0.4)'); p.R(b / 2 - 0.1, h * 0.55, 0.2, 0.035, '#55575a'); });
}

export const hofsberg7 = {
  name: 'Hofsberg 7', hinten: true, felder, malen,
  umbauen(haeuser, gauben) { const b = finde(haeuser, 'UqBb'); if (!b) return false; ohneGaube(gauben, b); b.r = []; b.ohneAnbau = true; linieWeg(b, [183.76, 3.09], [184.15, -4.07]); linieWeg(b, [184.15, -4.07], [167.18, -4.95]); b.k = [[-1.6, ...b.g[0]], [-1.4, ...[[0, V7], [N7.l, V7], [N7.l, -0.05], [0, -0.05]].flatMap((q) => xz(N7, ...q))], ...prismen(N7, S0, S1, [0.5, -1.15], [FO, FY], [-7.7, -1.15], 4)]; return b; },
  bauen(B) {
    const { N, K, k, dach, mauer, brett } = werk(B), { RUNTER, EINS, Hb, neg } = B, BR = farbe('#403734'), W = farbe('#f4f3ef'), BEIGE = farbe('#c6b8a0'), HOLZ = farbe('#6a5a4a');
    // ======================= Giebel zum Parkplatz: ohne Fenster =======================
    const oS = -7.17; mauer(G7, 'h7_gi', [[0, -5.6], [G7.l + V7, -5.6], [G7.l + V7, Y7(V7) - 0.08], [G7.l + FO, FY - 0.08], [0, Y7(oS) - 0.08]], farbe('#ffffff'), [], { kb: 7.8, kh: 6.4, vs: -0.1, vy: -5.6, versatz: 0 }); mauer(G7, 'hi_pl', [0, G7.l + V7, -8.2, -5.6], farbe('#cfccc4'));
    k(G7, 7.1, 7.4, -1.93, -1.88, 0.05, farbe('#8a8780')); K.box(...G7.E(7.25, -2.32, 0.06), 0.13, 0.13, 0.1, G7.t[0], G7.t[2], farbe('#6f6c66')); k(G7, G7.l + V7 - 0.12, G7.l + V7 - 0.01, -7.8, Y7(V7) - 0.12, 0.1, BR);
    // ======================= Nordseite: weiße Bretter mit Fenster, Vordach, dahinter beige =======================
    const Q7 = wand(xz(N7, 0, V7), xz(N7, N7.l, V7)), YO = Y7(V7) - 0.08; B.mauer('putz', Q7, [0, 4.3, -7.6, YO], farbe('#e2dfd8')); B.tafel(Q7, 'h7_ns', 0.02, 4.32, -3.86, -1.16, 0.02);
    B.mauer('putz', wand(xz(N7, N7.l, V7), xz(N7, N7.l, 0)), [[0, -7.6], [V7, -7.6], [V7, Y7(0) - 0.08], [0, YO]], BEIGE);
    const f = (a, e, y0, y1, bild) => ({ q: [a, e, y0, y1], bild, tief: 0.1, col: BEIGE, bank: { col: farbe('#d9d5cb'), vor: 0.05, dick: 0.05, ueber: 0.04 } }); B.mauer('putz', Q7, [4.3, N7.l, -7.6, YO], BEIGE, [f(5.5, 6.45, -3.6, -1.6, 'hi_tb'), f(7.0, 8.4, -2.95, -1.65, 'hi_fe'), f(10.6, 11.9, -2.95, -1.65, 'hi_fe'), f(13.9, 15.2, -2.95, -1.65, 'hi_fe')]);
    { const s0 = 4.95, s1 = 8.7, o1 = 2.1, E = (s, o) => N7.E(s, -1.4 - 0.25 * (o - V7), o), p = [E(s0, o1), E(s1, o1), E(s1, V7), E(s0, V7)]; dach('hi_bw', p, farbe('#a39a90'), { kb: 1.2, kh: 1.2, unten: farbe('#8f8a80'), d: 0.03 }); K.balken(N7.E(s0, -1.94, 2.02), N7.E(s1, -1.94, 2.02), 0.08, 0.12, HOLZ); K._ring([[s0, o1], [s1, o1], [s1, V7], [s0, V7]].map(([s, o]) => xz(N7, s, o)), -1.95, -1.6, 1);
      for (const s of [s0 + 0.09, 6.85, s1 - 0.09]) { const [x, z] = xz(N7, s, 2.02), g = Hb(x, z) - 0.3; K.balken([x, g, z], [x, -1.9, z], 0.1, 0.1, HOLZ, N7.t); K.hindKreis(x, z, 0.08, g, -1.9, 0.4); } for (const o of [0.8, 1.2, 1.6]) K.balken(N7.E(s0 + 0.03, -1.47 - 0.25 * (o - V7), o), N7.E(s1 - 0.03, -1.47 - 0.25 * (o - V7), o), 0.05, 0.05, HOLZ); }
    // ======================= Dach: braune Pfannen, dunkles Ortgangbrett, Rinne =======================
    for (const [o1, w] of [[0.52, 0], [-7.69, 1]]) { const e = w ? -0.001 : 0.001, A = w ? S1 : S0, Z = w ? S0 : S1; hautwerk(N)('h7_zb', [P7(A, o1), P7(Z, o1), P7(Z, FO + e), P7(A, FO + e)], P7(A, o1), w ? neg(N7.t) : N7.t, DB, DH, EINS); const u = [[A, o1], [Z, o1], [Z, FO], [A, FO]].map(([s, o]) => P7(s, o + e, -0.09)); K.quad(...u, [N7.n[0] * (w ? 0.42 : -0.42), -0.9, N7.n[2] * (w ? 0.42 : -0.42)], farbe('#8b8178')); for (const [s, n] of [[S0, neg(N7.t)], [S1, N7.t]]) brett(P7(s, o1, 0.025), P7(s, FO, 0.025), 0.13, n, BR); }
    K.stange(N7.E(S0 - 0.02, FY + 0.01, FO), N7.E(S1 + 0.02, FY + 0.01, FO), 0.09, farbe('#5a5250'), { n: 8 }); B.rinne(N7.E(S0, Y7(0.52) - 0.02, 0.59), N7.E(S1, Y7(0.52) - 0.02, 0.59), 0.07, BR); B.rinne(N7.E(S1, Y7(-7.69) - 0.02, -7.76), N7.E(S0, Y7(-7.69) - 0.02, -7.76), 0.07, BR); k(N7, 0, N7.l, Y7(0.52) - 0.1, Y7(0.52) - 0.02, 0.5, farbe('#6a5e55'));
    // Lüfter mit heller Haube auf dem First, kleines Rohr
    { const [x, , z] = N7.E(9.9, 0, FO + 0.35), y = Y7(FO + 0.35); K.stange([x, y - 0.05, z], [x, y + 0.2, z], 0.2, farbe('#4b4644'), { n: 12 }); K.stange([x, y + 0.2, z], [x, y + 0.27, z], 0.38, farbe('#d9dad6'), { n: 14 }); K.stange([x, y + 0.27, z], [x, y + 0.4, z], 0.34, farbe('#e3e4e0'), { n: 14, r1: 0.12 }); const m = P7(8.0, FO + 1.0); K.stange(m, [m[0], m[1] + 0.3, m[2]], 0.05, farbe('#4a4543'), { n: 7 }); }
  },
};

// ======================= Garage mit Dachterrasse und Wellblechdach =======================
export const garage7 = {
  name: 'Garage Hofsberg 7', hinten: true,
  umbauen(haeuser, gauben) { const b = finde(haeuser, 'UrMB'); if (!b) return false; ohneGaube(gauben, b); b.r = []; b.ohneAnbau = true; begraben(b); b.k = [[TY, ...GA.flat()]]; return b; },
  bauen(B) {
    const { K, k, dach, mauer } = werk(B), { Hb } = B, W = farbe('#dfddd6'), WEISS = farbe('#eeeeea'), DU = farbe('#35322f'), HOLZ = farbe('#4b4139');
    const [NW, NO, SO, SW] = GA, O = wand(SO, NO), S = wand(SW, SO), L = wand(NW, SW), R = wand(NO, NW); for (const Q of [O, L, R]) mauer(Q, 'hi_pl', [0, Q.l, -8.9, TY - 0.05], W); mauer(S, 'hi_pl', [0, S.l, -8.9, TY - 0.05], W, [{ q: [0.55, 3.85, Hb(193.5, 3.6) + 0.02, Hb(193.5, 3.6) + 2.15], bild: 'h7_gt', tief: 0.12, col: W }]);
    const p = [[NW[0] - 0.1, NW[1] - 0.1], [NO[0] + 0.1, NO[1] - 0.1], [SO[0] + 0.12, SO[1] + 0.1], [SW[0] - 0.08, SW[1] + 0.12]]; B.stufe(p, TY, TY - 0.2, farbe('#a8a49b'), { stoff: 'beton', oben: farbe('#b5aea1') });
    const g = (q, y = TY) => [q[0], y, q[1]], mi = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], WN = mi(NW, SW, 0.36), ON = mi(NO, SO, 0.35); B.gelaender([g(WN), g(SW), g(SO), g(ON)], 1.0, WEISS, { stab: 0.13, rad: 0.026 });
    // Dach über dem Nordende: helles Wellblech auf dunklem Holz, zwei Seiten zu
    const D = [[195.1, -3.45], [194.25, -6.3], [190.3, -5.4], [190.9, -2.45]].map(([x, z]) => [x, -2.7 - 0.02 * (x - 192), z]); dach('hi_bw', D, farbe('#d2c9bd'), { kb: 1.2, kh: 1.2, unten: farbe('#5a534b'), d: 0.04 }); D.forEach((a, i) => { const b = D[(i + 1) % 4], q = (v) => [v[0] + (192.6 - v[0]) * 0.05, v[1] - 0.1, v[2] + (-4.4 - v[2]) * 0.05]; K.balken(q(a), q(b), 0.07, 0.13, HOLZ); const c = q(a); K.balken([c[0], TY, c[2]], [c[0], c[1], c[2]], 0.11, 0.11, HOLZ); K.hindKreis(c[0], c[2], 0.08, TY, c[1], 0.5); }); K._ring(D.map((q) => [q[0], q[2]]), -2.85, -2.62, 1);
    for (const [a, b] of [[[194.1, -6.15], [190.45, -5.3]], [[190.45, -5.3], [191.0, -2.65]]]) { const Q = wand(a, b); for (const r of [1, -1]) K.quad(Q.E(0, TY, 0.02 * r), Q.E(Q.l, TY, 0.02 * r), Q.E(Q.l, -2.85, 0.02 * r), Q.E(0, -2.85, 0.02 * r), r > 0 ? Q.n : Q.n.map((v) => -v), DU); for (let s = 0.18; s < Q.l; s += 0.18) k(Q, s, s + 0.012, TY, -2.85, 0.027, farbe('#211f1d'), 0.02); K.hindLinie([a[0], 0, a[1]], [b[0], 0, b[1]], 0.1, TY, -2.85, 1); }
    // Lücke zwischen der Garage an der Mauer und dem Pfeiler von Hauptstraße 30: Betonwand und Boden
    B.mauer('beton', wand([226.9, -13.98], [228.6, -14.05]), [0, 1.7, -10, -4.1], farbe('#77746e')); B.boden('asphalt', [[226.9, -14.2], [229.3, -14.2], [229.0, -10.6], [226.9, -11.0]], { lift: 0.03, col: farbe('#8a8785') });
    // Kübel mit Pflanzen auf der Terrasse
    for (const [x, z, h, c] of [[191.55, 1.9, 0.62, '#66793f'], [192.75, 0.7, 0.95, '#6f7f46'], [194.95, 1.7, 0.6, '#5f7340'], [191.05, -1.1, 0.7, '#77793f'], [194.4, -1.6, 0.5, '#6b7a4a']]) { K.stange([x, TY, z], [x, TY + 0.34, z], 0.17, farbe('#8d5a45'), { n: 10, r1: 0.22 }); B.strauch(x, TY + 0.36 + h / 2, z, h * 0.42, h * 0.5, h * 0.42, c, { g: 0.1, dichte: 80, unten: -0.8, kern: false }); }
  },
};

// ======================= Buchenhecke an der Böschung, roter Busch vor dem Giebel, weißer Lattenzaun =======================
export const hecke7 = {
  name: 'Hecke hinter dem Parkplatz', hinten: true, umbauen: () => ({ id: 'hecke7' }),
  bauen(B) {
    const { K } = B, { Hb } = B, a = [188.65, -10.75], b = [188.75, -5.3], m = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], unten = (t) => Hb(...m(t)) - 0.15, oben = (t) => -1.38 - 1.2 * t + 0.05 * Math.sin(t * 23);
    B.hecke(a, b, 2.1, unten, (t, w) => oben(t) - 0.22 - 0.07 * w * w, '#77645c', { g: 0.17, dichte: 36 }); B.hecke(a, b, 1.7, (t) => oben(t) - 0.75, (t, w) => oben(t) - 0.06 * w * w, '#b98e7c', { g: 0.14, dichte: 52, deckung: 0.4 });
    // Busch: Triebe, zwei Spitzen mit rotem Laub, darunter breites, braunes Gestrüpp; daneben ein kleiner
    const x = 187.3, y = Hb(x, -2.75), T = farbe('#5d4a42'), KRONEN = [[-2.42, -0.7, 0.55, 0.74, '#b88d83'], [-3.25, -0.72, 0.46, 0.7, '#b6897c'], [-2.05, -1.38, 0.68, 0.52, '#ad8479'], [-3.45, -1.28, 0.68, 0.55, '#b1877b'], [-2.75, -1.45, 0.8, 0.62, '#a87f74']];
    for (const [z0, y0, r, h, c] of KRONEN) { B.strauch(x, y0, z0, r * 1.1, h, r, c, { g: 0.2, dichte: 30, unten: -0.95, ballen: 5 }); for (const d of [-0.12, 0.1]) K.zug([[x + d, y - 0.1, -2.75 + d * 2], [x + d * 1.6, (y + y0) / 2, -2.75 + (z0 + 2.75) * 0.45 + d], [x + d, y0, z0 + d]], 0.022, T, { n: 5 }); }
    for (const [z0, dx, o, r, c] of [[-2.3, 0, -1.95, 1.0, '#957f6f'], [-3.5, 0.1, -2.05, 1.0, '#927a6b'], [-2.85, -0.6, -2.2, 1.05, '#8c786a'], [-1.25, -0.9, -2.75, 0.85, '#8f7a6a']]) { const g = Hb(x + dx, z0), h = (o - g) / 1.9; B.strauch(x + dx, o - h, z0, r, h, r, c, { g: 0.24, dichte: 22, unten: -0.95, ballen: 8 }); }
    { const a0 = [x - 1.1, -0.75], g = Hb(...a0); for (const d of [-0.1, 0.02, 0.12]) K.zug([[a0[0], g - 0.1, a0[1]], [a0[0] + d * 0.6, (g - 2.4) / 2, a0[1] + d], [a0[0] + d * 1.5, -2.3, a0[1] + d * 1.4]], 0.016, T, { n: 5 }); B.strauch(a0[0], -2.32, a0[1], 0.36, 0.34, 0.36, '#ad8478', { g: 0.16, dichte: 40, unten: -0.95, ballen: 3 }); }
    { const p = [193.72, -10.7], q = [194.3, -6.6], Q = wand(p, q), W = farbe('#dcdad4'); for (let s = 0.05; s < Q.l; s += 0.16) { const e = Q.E(s, 0, 0), g = Hb(e[0], e[2]); K.balken([e[0], g - 0.05, e[2]], [e[0], g + 1.25, e[2]], 0.07, 0.02, W, Q.t); } for (const h of [0.35, 1.0]) for (let i = 0; i < 4; i++) { const e = Q.E(Q.l * i / 4, 0, -0.03), f = Q.E(Q.l * (i + 1) / 4, 0, -0.03); K.balken([e[0], Hb(e[0], e[2]) + h, e[2]], [f[0], Hb(f[0], f[2]) + h, f[2]], 0.03, 0.07, W); } K.hindLinie(Q.E(0, 0, 0), Q.E(Q.l, 0, 0), 0.1, -6, -3.6, 0.4); }
  },
};

// ======================= Talstraße 2: gelbes Haus mit weißen Giebelfenstern =======================
export const talstrasse2 = {
  name: 'Talstraße 2', hinten: true,
  umbauen(haeuser) { const b = finde(haeuser, 'ZI00007H'); if (!b) return false; b.r = []; b.ohneAnbau = true; linieWeg(b, [160.6, 2.82], [161.37, -9.66]); return b; },
  bauen(B) {
    const { N, K, k, brett } = werk(B), { neg } = B, GELB = farbe('#ebe2cf'), WS = farbe('#f3f2ee'), DU = farbe('#3b3a3b'), UN = farbe('#9d978d'), P = (s, o, h = 0) => N2.E(s, Y2(o) + h, o);
    const f = (a, e, y0, y1, bild) => ({ q: [a, e, y0, y1], bild, tief: 0.08, col: WS, bank: { col: WS, vor: 0.07, dick: 0.16, ueber: 0.12 } }), oS = -12.5;
    B.mauer('putz', G2, [[0, -8.5], [G2.l, -8.5], [G2.l, Y2(0) - 0.12], [G2.l + GO, GY - 0.12], [0, Y2(oS) - 0.12]], GELB, [f(6.05, 6.95, 3.0, 4.75, 'h7_t1'), f(6.05, 6.95, 1.42, 2.62, 'h7_t2'), f(3.88, 4.78, 1.42, 2.62, 'h7_t3'), f(6.05, 7.0, -1.65, -0.35, 'h7_t4'), f(3.88, 4.83, -1.65, -0.35, 'h7_t4')]);
    // Dach mit weitem Überstand, helle Unterseite, dunkler Ortgang
    const s0 = -0.95, s1 = N2.l + 0.9, D = farbe('#aab6ca'); for (const [o1, w] of [[1.45, 0], [-12.95, 1]]) { const e = w ? -0.001 : 0.001; const A = w ? s1 : s0, Z = w ? s0 : s1, om = (o1 + GO) / 2; hautwerk(N)('h7_zb', [P(A, o1), P(Z, o1), P(Z, om), P(A, om)], P(A, o1), w ? neg(N2.t) : N2.t, DB, 4.78, D); hautwerk(N)('h7_zb', [P(A, om), P(Z, om), P(Z, GO + e), P(A, GO + e)], P(A, om), w ? neg(N2.t) : N2.t, DB, 4.78, D);
      { const u = [[A, o1], [Z, o1], [Z, GO], [A, GO]].map(([s, o]) => P(s, o + e, -0.16)); K.quad(...u, [N2.n[0] * (w ? 0.58 : -0.58), -0.81, N2.n[2] * (w ? 0.58 : -0.58)], UN); K.quad(P(A, o1, -0.16), P(Z, o1, -0.16), P(Z, o1), P(A, o1), w ? neg(N2.n) : N2.n, DU); } for (const [s, n] of [[s0, neg(N2.t)], [s1, N2.t]]) brett(P(s, o1, 0.04), P(s, GO, 0.04), 0.2, n, DU); B.rinne(...(w ? [N2.E(s1, Y2(o1) - 0.03, o1 - 0.08), N2.E(s0, Y2(o1) - 0.03, o1 - 0.08)] : [N2.E(s0, Y2(o1) - 0.03, o1 + 0.08), N2.E(s1, Y2(o1) - 0.03, o1 + 0.08)]), 0.08, farbe('#6f7477')); }
    K.stange(N2.E(s0, GY + 0.03, GO), N2.E(s1, GY + 0.03, GO), 0.1, DU, { n: 8 }); k(G2, 2.7, 3.05, 2.95, 3.08, 0.3, farbe('#e6e5e0'), 0.02); K.box(...G2.E(1.9, 2.5, 0.1), 0.14, 0.12, 0.14, G2.t[0], G2.t[2], farbe('#4a4846'));
    // Dachfenster zum Parkplatz hin
    { const q = 1.2277, d = (s, t, h) => { const o = GO + t / q; return N2.E(s, Y2(o) + h * 0.8145, o + h * 0.58); }; B.dachfenster([d(3.2, 2.1, 0.02), d(4.4, 2.1, 0.02), d(4.4, 0.5, 0.02), d(3.2, 0.5, 0.02)], farbe('#c9cccc'), farbe('#5d7078'), 0.12); }
  },
};
