/**
 * Hauptstraße 23: „damen friseur herren", nach Svens Foto vom 25.12.2026 aus dem Fenster von Nr. 28, die Dächer nach Laserpunkten und Luftbild.
 * Zwei Schaufenster mit weißen Markisenkästen, darüber ein dunkles Schieferband mit den orangen Buchstaben; hellgraues Obergeschoss; an der Traufe
 * ein 0,7 m hoher Schieferkasten, darüber der breite Dachaufbau mit zwei Fenstern. Westgiebel in Bogenschiefer, Ostgiebel glatt weiß.
 * Der Eingang liegt in einer Nische, davor Podest, drei Stufen und Rohrgeländer. Hinten zweiter Dachaufbau und kleine Dachterrasse.
 * Geschätzt: die Tür in der Nische, die Ostseite und die Rückwand (auf den Fotos nicht zu sehen).
 * Wandrahmen: V Straßenfront (West → Ost), W Westgiebel (Nord → Süd), O Ostgiebel (Süd → Nord), R Rückseite (Ost → West).
 */
import { farbe, dunkler, wand, finde, xz, begraben, ohneGaube } from './much-strasse.js?v=3';
import { nord, kachelfeld, KR, ADVENT } from './much-nord.js?v=4';

const V = wand([279.43, -47.01], [288.8, -46.48]), L = V.l, W = wand([280.09, -59.63], [279.43, -47.01]), WL = W.l, O = wand([288.8, -46.48], [289.45, -59.11]), OL = O.l, R = wand([289.45, -59.11], [280.09, -59.63]), RL = R.l;
/** Dach vorn und hinten: Höhe über dem Abstand zur Front; First; Dachaufbau vorn und hinten */
const NEIG = 0.84, FO = -6.25, DY = (o) => 1.85 - o * NEIG, FY = DY(FO), HN = 0.838, HY = (o) => FY - (FO - o) * HN, GY = (o) => 3.6 - 0.43 * o, GO = -4.27, AY = (o) => 3.58 + (12.6 + o) * 0.4375, AO = -8.1, TIEF = -12.64;
/** Schieferkasten an der Traufe, Dachaufbau vorn (s), hinten (s), Terrasse (s) */
const KU = 0.82, KO = 1.53, KV = 0.62, SL = -0.14, SR = 9.45, G0 = 0.86, G1 = 8.06, A0 = 1.36, A1 = 6.6, T1 = 8.95, TB = 0.9, TO = -10.92;
/** Eingang: Nische, Tiefe, Podesthöhe, Stufen in der Nische [Vorderkante, Höhe], Stufen draußen [s, Höhe], Podest vorn */
const NI = [4.11, 5.67], NT = -1.6, NY = -2.78, PO = -5.46, INNEN = [[0, PO], [-0.68, -5.3], [-0.95, -5.14], [-1.22, -4.98]], DRAUSSEN = [[2.89, -5.7], [3.25, -5.58], [3.58, PO]], PV = 1.56;
const F1 = [1.33, 3.42, -4.9, -2.7], F2 = [6.33, 8.36, -4.9, -2.7], OG = [[1.2, 3.28, -0.88, 0.26], [6.1, 8.2, -0.88, 0.26]], DG = [[0.94, 2.84, 2.0, 3.12], [5.74, 7.68, 2.0, 3.12]], KELLER = [1.72, 2.5, -5.78, -5.33];
let bereit = false;

export default {
  name: 'Hauptstraße 23', nord: true,
  felder: {
    n23_sf: kachelfeld(105, 2.4, 1.16), n23_sg: kachelfeld(115, 2.0, 1.12), n23_pl: kachelfeld(60, 2.4, 1.2), n23_f1: [1.94, 1.0, 100], n23_f2: [1.94, 1.0, 100], n23_d1: [1.76, 0.98, 100], n23_d2: [1.76, 0.98, 100],
    n23_s1: [1.79, 1.94, 105], n23_s2: [1.73, 1.94, 105], n23_da: [1.925, 0.475, 120], n23_fr: [1.925, 0.475, 120], n23_he: [1.925, 0.475, 120], n23_nr: [0.4, 0.2, 150], n23_tu: [1.56, 2.2, 80], n23_gi: [0.78, 0.45, 90], n23_hf: [1.15, 1.1, 80], n23_ht: [0.95, 2.05, 70], n23_te: [1.7, 2.1, 70],
  },
  malen(feld) {
    // waagerechter Rechteckschiefer (Straßenseite) und Bogenschiefer (Giebel, Wangen)
    const SF = ['#9b9b9b', '#979798', '#9f9f9f', '#949495', '#9c9c9d', '#999999'], SG = ['#80848a', '#7a7e85', '#868a90', '#757a81', '#83878d', '#7d8188'];
    feld('n23_sf', (p, b, h) => { p.R(0, 0, b, h, '#6d6f71'); const t = 0.145, l = 0.6, st = Array.from({ length: 8 }, () => Array.from({ length: 4 }, () => [p.r() * 6 | 0, p.r(), p.r()])); for (let j = -1; j <= 8; j++) for (let i = -2; i <= 5; i++) { const m = (j + 8) % 8, [c, u, w] = st[m][(i + 4) % 4], x = KR + i * l + ((m * 0.37) % 1) * l, y = KR + j * t; p.V([[x - 0.002, y - 0.01], [x + l - 0.003, y - 0.01], [x + l - 0.003, y + t - 0.012 - u * 0.005], [x - 0.002, y + t - 0.01]], SF[c]); p.R(x + 0.01, y + t - 0.015, l - 0.02, 0.004, 'rgba(240,244,248,0.22)'); if (w < 0.6) p.R(x + l * 0.1, y + t * (0.15 + u * 0.4), l * 0.6, t * 0.18, u < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(14,18,22,0.07)'); } });
    feld('n23_sg', (p, b, h) => { p.R(0, 0, b, h, '#2f363d'); const t = 0.14, l = 0.2, st = Array.from({ length: 8 }, () => Array.from({ length: 10 }, () => [p.r() * 6 | 0, p.r()])); for (let j = 9; j >= -1; j--) for (let i = -2; i <= 11; i++) { const m = (j + 8) % 8, [c, u] = st[m][(i + 10) % 10], x = KR + i * l + (m % 2) * l / 2, y = KR + j * t, bo = (dy, e) => [[x + e, y - 0.09 + dy], [x + l - e, y - 0.09 + dy], [x + l - e, y + t * 0.52 + dy], [x + l * 0.86, y + t * 0.83 + dy], [x + l * 0.66, y + t * 0.98 + dy], [x + l * 0.5, y + t * 1.02 + dy], [x + l * 0.3, y + t * 0.96 + dy], [x + l * 0.12, y + t * 0.8 + dy], [x + e, y + t * 0.52 + dy]]; p.V(bo(0.012, 0.001), 'rgba(20,25,30,0.85)'); const q = bo(0, 0.003); p.V(q, SG[c]); p.L(q.slice(2).map(([a, e]) => [a, e - 0.004]), 0.004, `rgba(214,224,234,${(0.16 + u * 0.14).toFixed(2)})`); } });
    feld('n23_pl', (p, b, h) => { p.R(0, 0, b, h, '#f7f7f5'); for (let i = 0; i < 60; i++) p.O(p.r() * b, p.r() * h, 0.06 + p.r() * 0.22, 0.03 + p.r() * 0.08, i % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(190,188,182,0.05)'); for (let i = 0; i < 260; i++) p.R(p.r() * b, p.r() * h, 0.012, 0.01, i % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(150,148,142,0.10)'); });
    // Scheiben: oben der dunkle Spalt des Rollladens, darunter Gardine; die Rahmen sind gebaut
    const scheibe = (p, b, h, spalt, gardine, falte) => { p.R(0, 0, b, h, '#f1f1ee'); const w = (b - 0.2) / 2; for (const x of [0.05, b / 2 + 0.05]) { p.glas(x, 0.05, w, h - 0.1, '#5a6164', '#8d9693'); p.R(x, 0.05 + (h - 0.1) * spalt, w, (h - 0.1) * (1 - spalt), gardine); for (let i = 0; i < w / 0.07; i++) p.R(x + i * 0.07, 0.05 + (h - 0.1) * spalt, 0.026, (h - 0.1) * (1 - spalt), falte); p.V([[x, 0.06], [x + w * 0.5, 0.06], [x, h * 0.7]], 'rgba(255,255,255,0.12)'); } };
    feld('n23_f1', (p, b, h) => { scheibe(p, b, h, 0.2, 'rgba(186,196,188,0.92)', 'rgba(140,150,142,0.45)'); p.G(0.05, h * 0.55, b / 2 - 0.1, h * 0.38, 'rgba(150,190,140,0)', 'rgba(146,186,136,0.55)'); }); feld('n23_f2', (p, b, h) => scheibe(p, b, h, 0.2, 'rgba(190,196,191,0.92)', 'rgba(146,152,147,0.45)'));
    feld('n23_d1', (p, b, h) => scheibe(p, b, h, 0.13, 'rgba(214,224,220,0.96)', 'rgba(182,196,190,0.4)')); feld('n23_d2', (p, b, h) => scheibe(p, b, h, 0.13, 'rgba(218,226,223,0.96)', 'rgba(188,199,194,0.4)'));
    // Schaufenster: helles Plakat mit grauer Figur, dunkler Spalt, beiger Vorhang
    const laden = (p, b, h, plakat, zeichnen) => { p.G(0, 0, b, h, '#4a5052', '#2f3436', '#3a3f40'); const v = plakat + 0.17; p.G(0, 0, plakat, h, '#c9d2cd', '#d6ded8', '#cfe0d6'); zeichnen(p, plakat, h); p.R(v, 0, b - v, h, '#b3aca0'); for (let i = 0; i < 9; i++) p.R(v + i * (b - v) / 9, 0, 0.02 + (i % 3) * 0.008, h, i % 2 ? 'rgba(84,78,68,0.4)' : 'rgba(228,222,210,0.35)'); p.V([[0, 0], [b * 0.42, 0], [0, h * 0.6]], 'rgba(240,248,246,0.14)'); p.R(0, 0, b, 0.03, 'rgba(20,22,24,0.35)'); };
    feld('n23_s1', (p, b, h) => laden(p, b, h, 1.12, (q, w) => {
      q.V([[0, 1.02], [0.16, 0.95], [0.4, 0.9], [0.62, 0.9], [0.84, 0.95], [w, 1.06], [w, 1.6], [0, 1.6]], '#ccd1cd'); q.V([[0.02, 1.2], [0.14, 1.36], [0.36, 1.46], [0.42, 1.6], [0, 1.6]], '#7f817e'); q.V([[0.3, 0.9], [0.68, 0.9], [0.62, 1.04], [0.48, 1.1], [0.34, 1.04]], '#b39d99');
      q.V([[0.44, 0.6], [0.6, 0.6], [0.64, 0.92], [0.5, 0.98], [0.4, 0.9]], '#a5a4a0'); q.O(0.49, 0.36, 0.2, 0.27, '#a9aaa6'); q.V([[0.29, 0.44], [0.3, 0.2], [0.4, 0.09], [0.56, 0.08], [0.68, 0.2], [0.69, 0.36], [0.6, 0.24], [0.44, 0.2], [0.35, 0.3], [0.35, 0.52]], '#8c8e8b'); for (const [x, y] of [[0.4, 0.36], [0.56, 0.35]]) q.O(x, y, 0.032, 0.014, '#6f716e'); q.R(0.44, 0.49, 0.09, 0.016, '#928784');
      for (const l of [[[0.5, 1.44], [0.7, 1.22], [0.92, 1.12]], [[0.52, 1.5], [0.72, 1.36], [0.96, 1.3]], [[0.6, 1.56], [0.84, 1.46], [1.0, 1.44]], [[0.14, 1.36], [0.24, 1.2], [0.26, 1.08]]]) q.L(l, 0.016, 'rgba(110,116,112,0.7)'); q.R(0.1, 1.72, 0.74, 0.022, '#a4b0aa'); q.R(0.1, 1.77, 0.5, 0.016, '#b3beb8');
    }));
    feld('n23_s2', (p, b, h) => laden(p, b, h, 1.06, (q, w) => {
      q.V([[0.02, 1.58], [0.06, 1.22], [0.24, 1.08], [0.44, 1.04], [0.66, 1.08], [0.86, 1.2], [0.92, 1.58]], '#8b8a86'); q.V([[0.36, 0.76], [0.54, 0.76], [0.58, 1.06], [0.46, 1.16], [0.32, 1.06]], '#b3aba4'); q.O(0.45, 0.48, 0.185, 0.25, '#b9b1aa');
      q.V([[0.44, 0.12], [0.62, 0.18], [0.74, 0.38], [0.76, 0.7], [0.84, 1.0], [0.8, 1.28], [0.66, 1.2], [0.63, 0.86], [0.63, 0.5], [0.52, 0.27], [0.34, 0.3], [0.26, 0.48], [0.27, 0.8], [0.2, 1.1], [0.1, 1.2], [0.1, 0.94], [0.16, 0.7], [0.16, 0.4], [0.26, 0.18]], '#777470');
      for (const [x, y] of [[0.38, 0.47], [0.53, 0.47]]) q.O(x, y, 0.03, 0.013, '#6b6763'); q.R(0.41, 0.61, 0.09, 0.016, '#96827d'); for (const l of [[[0.68, 0.4], [0.71, 0.8], [0.76, 1.18]], [[0.21, 0.42], [0.21, 0.8], [0.15, 1.1]], [[0.3, 0.22], [0.46, 0.18], [0.62, 0.28]]]) q.L(l, 0.012, 'rgba(176,170,162,0.5)');
      q.R(0.1, 1.72, w - 0.3, 0.022, '#a4b0aa'); q.R(0.1, 1.77, 0.5, 0.016, '#b3beb8');
    }));
    const wort = (t) => (p, b, h) => { p.leer(0, 0, b, h); const art = '900 {}px "Arial Rounded MT Bold", "Arial Black", Arial, sans-serif'; for (const [dx, dy, f] of [[0, -0.016, '#f3c4b6'], [0, 0, '#f0623f']]) p.T(t, b / 2 + dx, h / 2 + 0.012 + dy, 0.36, b - 0.04, f, art); };
    feld('n23_da', wort('damen')); feld('n23_fr', wort('friseur')); feld('n23_he', wort('herren')); feld('n23_nr', (p, b, h) => { p.leer(0, 0, b, h); p.T('23', b / 2, h / 2, 0.17, b * 0.86, '#3a3b3d', '800 {}px "Trebuchet MS", Arial, sans-serif'); });
    feld('n23_tu', (p, b, h) => { p.R(0, 0, b, h, '#eceae5'); for (const [x, w] of [[0.07, 0.42], [0.66, 0.78]]) { p.glas(x, 0.08, w, h - 0.16, '#5c686b', '#30383a'); } p.R(0.56, 0, 0.03, h, '#c9c7c1'); p.R(0.69, 0.95, 0.03, 0.34, '#a9adae'); p.R(0.92, 0.7, 0.36, 0.24, '#e6e9e4'); p.R(0.96, 0.75, 0.28, 0.02, '#8d9490'); for (let i = 1; i < 5; i++) p.R(0.96, 0.75 + i * 0.035, 0.24, 0.012, '#a7ada9'); });
    feld('n23_gi', (p, b, h) => { p.G(0, 0, b, h, '#2b2d2f', '#4b4c4c'); for (let i = 0; i < 9; i++) p.R(0.03 + i * (b - 0.06) / 8, 0, 0.014, h, '#7b7d7e'); p.R(0, h * 0.48, b, 0.016, '#7b7d7e'); });
    feld('n23_hf', (p, b, h) => p.fenster(0, 0, b, h, { f: '#eeede8', d: 0.07, fl: 2, glas: ['#5d676b', '#343b3f'], stoff: 'halb' })); feld('n23_ht', (p, b, h) => { p.R(0, 0, b, h, '#e8e6e0'); p.R(0.07, 0.06, b - 0.14, h - 0.08, '#d5d3cc'); p.glas(0.2, 0.2, b - 0.4, 0.8, '#5f6a6d', '#394144'); p.R(0.12, 1.05, 0.03, 0.16, '#9b9e9f'); for (const y of [1.2, 1.55]) p.R(0.2, y, b - 0.4, 0.28, '#cbc9c2'); });
    feld('n23_te', (p, b, h) => p.fenster(0, 0, b, h, { f: '#efeeea', d: 0.08, fl: 2, mitte: 0.12, glas: ['#5c676b', '#31393d'], stoff: 'store', hoch: 0.7 }));
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'AL1000UqpE'); if (!b) return false; ohneGaube(gauben, b); begraben(b, () => true); b.r = [];
    const X = (s, o) => xz(V, s, o), q = (s0, s1, o0, o1) => [X(s0, o0), X(s1, o0), X(s1, o1), X(s0, o1)].flat();
    b.k = [[1.5, ...[X(0, 0), X(NI[0], 0), X(NI[0], NT), X(NI[1], NT), X(NI[1], 0), X(L, 0), X(L - 0.06, TO), X(A1, TO), X(A1, TIEF), X(-0.05, TIEF)].flat()], [TB, ...q(A1, L - 0.06, TO, TIEF)], [4.3, ...q(G0, G1, -1.62, GO)], [4.2, ...q(A0, A1, AO, TIEF)]];
    for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; b.k.push([1.6 + (FY - 1.6) * (i + 1) / 5, ...q(0, L, Math.min(NT, FO * t), i ? -12.6 + (FO + 12.6) * t : TO)]); }
    return b;
  },
  /** Stufen und Podest draußen, Stufen in der Nische */
  hoehe(x, z) {
    if (!bereit || x < 282 || x > 285.6 || z > -44.8 || z < -49) return null; const [s, o] = V.lage(x, z);
    if (o > 0 && o <= PV + 0.02 && s >= DRAUSSEN[0][0] && s <= NI[1]) { let y = null; for (const [a, h] of DRAUSSEN) if (s >= a) y = h; return y; }
    if (o <= 0 && o > NT && s > NI[0] && s < NI[1]) { let y = PO; for (const [a, h] of INNEN) if (o <= a) y = h; return y; } return null;
  },
  /** Das Haus kommt aus dem Speicher (much-nachbarn.js): nur merken, dass es steht */
  gespeichert() { bereit = true; },
  bauen(B) {
    const { K, Hb, EINS, AUF, RUNTER: UN, neg } = B, N = nord(B), { k } = N, P = (s, y, o = 0) => V.E(s, y, o), X = (s, o) => xz(V, s, o); bereit = true;
    const PUTZ = farbe('#e9e9e7'), WEISS = farbe('#f1f1ee'), PF = farbe('#dfddda'), RA = farbe('#f1f1ee'), SOCKEL = farbe('#918f8d'), STEIN = farbe('#6c6c6e'), DACH = farbe('#968e89'), ZINK = farbe('#9da1a4'), BLECH = farbe('#b3b7b9'), SG = EINS, GRUND = farbe('#3a3f44'), UNTEN = farbe('#8b8e91'), SI = farbe('#c9c6c1');
    /** Rahmen in einer Öffnung: q = Öffnung, tief = Rückstand, Breiten links, rechts, unten, oben, Mittelpfosten */
    const rahmen = (Q, q, bild, tief, [bl, br, bu, bo], mitte, laib, o = 0) => { const h = o - tief, [a, e, u, t] = q; for (const [s0, s1, y0, y1, c] of [[a, a + bl, u, t, RA], [e - br, e, u, t, RA], [a + bl, e - br, u, u + bu, RA], [a + bl, e - br, t - bo, t, dunkler(RA, 0.94)], ...(mitte ? [[(a + bl + e - br) / 2 - mitte / 2, (a + bl + e - br) / 2 + mitte / 2, u + bu, t - bo, RA]] : [])]) k(Q, s0 + 0.002, s1 - 0.002, y0, y1, h + 0.045, c, h - 0.03); B.tafel(Q, bild, a + bl - 0.01, e - br + 0.01, u + bu - 0.01, t - bo + 0.01, h); B.laibung(Q, B.eck(a, e, u, t), o, h - 0.03, laib, laib); };

    // ======================= Straßenseite: Obergeschoss, Schieferband mit den Buchstaben =======================
    N.kachel(V, 'n23_pl', [0, L, -2.0, KU + 0.02], { loch: OG, col: PUTZ }); const LA = farbe('#77777a');
    OG.forEach((q, i) => { rahmen(V, q, `n23_f${i + 1}`, 0.08, [0.07, 0.07, 0.07, 0.07], 0.13, LA); k(V, q[0] - 0.07, q[1] + 0.07, -1.03, -0.89, 0.15, SI, -0.04); k(V, q[0] - 0.07, q[1] + 0.07, -1.05, -1.03, 0.1, farbe('#8f8d89')); });
    B.profil(V, 0, L + 0.02, [[0, -2.08], [0.17, -2.08], [0.17, -2.05], [0, -1.92]], farbe('#b9b6b2')); for (const s of [2.22, 4.8, 7.02]) k(V, s - 0.07, s + 0.07, -2.0, -1.965, 0.14, farbe('#7d7c79'), 0.05);
    const BAND = dunkler(EINS, 0.68); N.kachel(V, 'n23_sf', [0, L + 0.03, -2.72, -2.07], { o: 0.1, kh: 1.16, vy: -2.72, col: BAND, grund: GRUND }); K.quad(P(0, -2.72, 0.1), P(L + 0.03, -2.72, 0.1), P(L + 0.03, -2.72, 0), P(0, -2.72, 0), UN, UNTEN); { const e = B.wand(X(L + 0.03, 0.1), X(L + 0.03, 0)); B.flaeche('K', e, B.eck(0, e.l, -2.72, -2.07), { col: farbe('#5d6165') }); }
    for (const [a, e] of [[1.04, 3.62], [6.09, 8.6]]) { k(V, a, e, -2.71, -2.54, 0.22, farbe('#f0f0ed')); k(V, a + 0.01, e - 0.01, -2.735, -2.71, 0.2, farbe('#b9b9b6'), 0.02); } k(V, 3.62, 6.09, -2.61, -2.58, 0.2, farbe('#c9c9c6'), 0.17);
    for (const [n, a, e] of [['n23_da', 1.43, 3.34], ['n23_fr', 3.83, 5.73], ['n23_he', 6.38, 8.28]]) for (let i = 0; i < 6; i++) B.tafel(V, n, a, e, -2.575, -2.105, 0.16 + i * 0.02, i < 5 ? dunkler(EINS, 0.55 + i * 0.03) : EINS);

    // ======================= Erdgeschoss: Schaufenster, Pfeiler, dunkler Sockel =======================
    N.kachel(V, 'n23_pl', [0, L, -4.99, -2.7], { loch: [F1, F2, [...NI, -5.2, NY]], col: PF }); [[F1, 'n23_s1'], [F2, 'n23_s2']].forEach(([q, bild]) => { rahmen(V, q, bild, 0.07, [0.15, 0.17, 0.14, 0.12], 0, farbe('#66686b')); k(V, q[0] - 0.05, q[1] + 0.05, -5.02, -4.9, 0.055, farbe('#57595c'), -0.05); });
    B.mauer('beton', V, [0, NI[0], -6.5, -4.97], SOCKEL, [{ q: KELLER, bild: 'n23_gi', tief: 0.24, col: farbe('#c2c0bb'), boden: farbe('#a9a7a2') }], { o: 0.025 }); B.mauer('beton', V, [NI[1], L + 0.02, -6.7, -4.97], SOCKEL, [], { o: 0.025 }); for (const [a, e] of [[0, NI[0]], [NI[1], L + 0.02]]) K.quad(P(a, -4.97, 0.025), P(e, -4.97, 0.025), P(e, -4.97, 0), P(a, -4.97, 0), AUF, dunkler(SOCKEL, 0.9));
    B.tafel(V, 'n23_nr', 5.8, 6.18, -3.95, -3.76, 0.008);

    // ======================= Eingang: Nische, Stufen, Handläufe =======================
    { const [a, e] = NI, li = B.wand(X(a, 0), X(a, NT)), rw = B.wand(X(e, NT), X(e, 0)), h = B.wand(X(a, NT), X(e, NT)), IN = farbe('#98969b'), DU = farbe('#57585b');
      for (const q of [li, rw]) { N.kachel(q, 'n23_pl', [0, q.l, -4.99, NY], { col: IN }); B.flaeche('beton', q, B.eck(0, q.l, -6.1, -4.99), { o: 0.012, col: DU, fest: true }); }
      B.mauer('putz', h, [0, h.l, -5.3, NY], IN, [{ q: [0.02, h.l - 0.02, -4.98, NY - 0.02], bild: 'n23_tu', tief: 0.05, col: RA }]); K.quad(P(a, NY, 0), P(e, NY, 0), P(e, NY, NT), P(a, NY, NT), UN, farbe('#b9b7b9'));
      INNEN.forEach(([o, y], i) => { const o1 = i + 1 < INNEN.length ? INNEN[i + 1][0] : NT, p = [X(a, o), X(e, o), X(e, o1), X(a, o1)]; B.stufe(p, y, y - 0.3, STEIN, { stoff: 'beton', oben: i ? dunkler(STEIN, 1.12) : farbe('#46484c') }); K._ring(p, -6.1, y, 1); });
      const E = farbe('#4a4c4f'), S = farbe('#9fa3a5'); for (const [s, c, r_] of [[e - 0.07, E, 1], [a + 0.07, S, -1]]) { const ec = r_ > 0 ? e : a, g = (o, y) => P(s, y, o); K.zug([P(ec + r_ * 0.36, -4.62, 0.05), P(ec + r_ * 0.3, -4.63, 0.09), P(ec + r_ * 0.06, -4.64, 0.09), g(0.04, -4.64), g(-0.18, -4.62), g(-1.2, -3.98), g(-1.42, -3.98)], 0.02, c, { n: 7, enden: true }); for (const o of [-0.36, -1.0]) { const y = -4.62 + (-0.18 - o) * 0.627; K.stange(P(ec, y - 0.05, o), g(o, y - 0.01), 0.01, c, { n: 5 }); } K.stange(P(ec + r_ * 0.3, -4.63, 0), P(ec + r_ * 0.3, -4.63, 0.09), 0.01, c, { n: 5 }); }
      K._ring([X(a, 0), X(e, 0), X(e, NT), X(a, NT)], NY, 1.5, 1);
      // Podest und Stufen aus dunklem Stein, die Seiten aus hellbraunen Natursteinen
      const pf = (s0, s1, o0 = 0, o1 = PV) => [X(s0, o1), X(s1, o1), X(s1, o0), X(s0, o0)], NAT = farbe('#b9aa99');
      DRAUSSEN.forEach(([s, y], i) => { const s1 = i < 2 ? DRAUSSEN[i + 1][0] : e, p = pf(s, s1); B.stufe(p, y, y - 0.17, STEIN, { stoff: 'beton', oben: dunkler(STEIN, i < 2 ? 1.05 : 1.25) }); K._ring(p, -6.3, y, 1); for (const w of [B.wand(X(s, PV), X(s1, PV)), ...(i === 2 ? [B.wand(X(e, PV), X(e, 0))] : [])]) B.flaeche('bruchstein', w, B.eck(0, w.l, -6.4, y - 0.05), { o: 0.004, col: NAT, fest: true }); k(V, s, s1, y - 0.06, y + 0.004, PV + 0.03, STEIN, PV - 0.02); });
      const G = farbe('#8f9396'), T = -4.5, M = -4.94, g = 1.5, u = 5.6; K.zug([P(3.64, PO - 0.02, g), P(3.64, -5.0, g), P(3.72, -4.88, g), P(4.42, -4.55, g), P(4.58, T, g), P(u - 0.06, T, g), P(u, T, g - 0.06), P(u, T, 0.03)], 0.021, G, { n: 7, enden: true }); K.zug([P(3.68, M, g), P(u - 0.05, M, g), P(u, M, g - 0.05), P(u, M, 0.03)], 0.016, G, { n: 6, enden: true });
      for (const [s, o] of [[4.58, g], [u, g], [u, 0.75]]) K.stange(P(s, PO - 0.02, o), P(s, T, o), 0.019, dunkler(G, 0.75), { n: 7 }); K.hindLinie(P(3.64, PO, g), P(u, PO, g), 0.05, PO - 0.3, T, 0.2); K.hindLinie(P(u, PO, g), P(u, PO, 0.05), 0.05, PO - 0.3, T, 0.2); }

    // ======================= Traufe: Schieferkasten mit Rinne, vorn und hinten =======================
    const kasten = (Q, s0, s1) => { N.kachel(Q, 'n23_sf', [s0, s1, KU, KO], { o: KV, kh: 1.16, vy: KU, col: EINS, fest: true }); K.quad(Q.E(s0, KU, KV), Q.E(s1, KU, KV), Q.E(s1, KU, 0), Q.E(s0, KU, 0), UN, UNTEN); k(Q, s0 - 0.01, s1 + 0.01, KO, KO + 0.03, KV + 0.02, farbe('#5f6467'), KV - 0.05); K.quad(Q.E(s0, KO - 0.03, KV - 0.04), Q.E(s1, KO - 0.03, KV - 0.04), Q.E(s1, KO - 0.05, KV - 0.2), Q.E(s0, KO - 0.05, KV - 0.2), AUF, farbe('#6b7073')); };
    kasten(V, SL, SR); kasten(R, -0.12, RL + 0.12); { const e = B.wand(X(SR, KV), X(SR, 0)); B.flaeche('K', e, [[0, KU], [e.l, KU], [e.l, 1.84], [0, KO]], { col: farbe('#7d8388') }); const h = B.wand(xz(R, -0.12, 0), xz(R, -0.12, KV)); B.flaeche('K', h, [[0, KU], [h.l, KU], [h.l, KO], [0, KO + 0.2]], { col: farbe('#7d8388') }); }
    { const D = farbe('#a3a6a8'); B.rohr([P(9.04, KU + 0.02, 0.34), P(9.04, 0.7, 0.34), P(9.04, 0.46, 0.09), P(9.04, 0.3, 0.08), P(9.04, -1.86, 0.08)], 0.05, D, V.t); B.rohr([P(9.06, -1.9, 0.2), P(9.06, -2.95, 0.2), P(9.06, -3.1, 0.09), P(9.06, -4.95, 0.09)], 0.05, farbe('#d9d8d4'), V.t); K.stange(P(9.06, -4.95, 0.09), P(9.06, -6.2, 0.09), 0.055, farbe('#5a5d60'), { n: 8 }); for (const y of [-0.6, -3.6]) k(V, 8.98, 9.12, y - 0.02, y + 0.02, 0.15, dunkler(D, 0.85)); }

    // ======================= Dach: Ziegel, Ortgänge =======================
    const u = { unten: farbe('#c9c6bf'), tief: 0.07 }, tl = -0.15, tr = 9.52, dach = (s0, s1, o0, o1, f) => B.schraege('pfanne', [P(s0, f(o0), o0), P(s1, f(o0), o0), P(s1, f(o1), o1), P(s0, f(o1), o1)], DACH, u);
    dach(tl, tr, 0.5, FO, DY); dach(tl, A0 + 0.04, FO, -13.05, HY); dach(A0 + 0.04, A1 + 0.04, FO, AO - 0.2, HY); dach(A0, A1, TIEF + 0.06, -13.05, HY); dach(A1 + 0.04, T1, FO, TO + 0.05, HY); dach(T1, tr, FO, -13.05, HY); K.stange(P(tl, FY + 0.03, FO), P(tr, FY + 0.03, FO), 0.1, dunkler(DACH, 0.88), { n: 8 });
    for (const [f, o0, o1] of [[DY, 0.4, FO], [HY, FO, -13.0]]) for (const [s0, s1, c] of [[tl - 0.02, tl + 0.06, BLECH], [tr - 0.28, tr + 0.02, farbe('#9a9b9b')]]) { const n = [0, 0.77, f === DY ? 0.64 : -0.64], q = (s, o, d) => P(s, f(o) + d, o); K.quad(q(s0, o0, 0.035), q(s1, o0, 0.035), q(s1, o1, 0.035), q(s0, o1, 0.035), n, c); const [sa, na] = s0 < 1 ? [s0, neg(V.t)] : [s1, V.t]; K.quad(q(sa, o0, 0.035), q(sa, o1, 0.035), q(sa, o1, -0.07), q(sa, o0, -0.07), na, dunkler(c, 0.8)); }

    // ======================= Dachaufbau vorn =======================
    { const o0 = -0.02, f = 0.07, wu = DY(o0) - 0.05; N.kachel(V, 'n23_sf', [G0, G1, wu, 3.24], { o: o0, kh: 1.16, vy: 3.24, col: EINS, loch: DG }); DG.forEach((q, i) => rahmen(V, q, `n23_d${i + 1}`, -0.015, [0.09, 0.09, 0.09, 0.08], 0.13, RA, o0));
      N.kachel(V, 'n23_sf', [G0 - 0.05, G1 + 0.14, 3.2, 3.6], { o: f, kh: 1.16, vy: 3.2, col: EINS }); K.quad(P(G0 - 0.05, 3.2, f), P(G1 + 0.14, 3.2, f), P(G1 + 0.14, 3.2, o0), P(G0 - 0.05, 3.2, o0), UN, farbe('#5b6065')); k(V, G0 - 0.06, G1 + 0.15, 3.6, 3.63, f + 0.02, farbe('#5f6467'), -0.05);
      dach(G0 - 0.05, G1 + 0.14, f - 0.04, GO, GY); for (const [s, r_] of [[G0, -1], [G1, 1]]) { const Q = r_ < 0 ? B.wand(X(s, GO), X(s, o0)) : B.wand(X(s, o0), X(s, GO)), l = Q.l, m = (v) => (r_ < 0 ? l - v : v); N.kachel(Q, 'n23_sg', [[m(0), wu], [m(0), GY(o0) - 0.03], [m(l), GY(GO) - 0.03]], { kb: 2.0, kh: 1.12, vy: 1.2, versatz: 0.4, col: SG });
        const e = r_ < 0 ? B.wand(X(G0 - 0.05, o0 - 0.3), X(G0 - 0.05, f)) : B.wand(X(G1 + 0.14, f), X(G1 + 0.14, o0 - 0.3)); if (r_ < 0) N.kachel(e, 'n23_sg', [0, e.l, 3.2, 3.6], { kb: 2.0, kh: 1.12, vy: 1.2, versatz: 0.4, col: SG }); else B.flaeche('K', e, B.eck(0, e.l, 3.2, 3.6), { col: farbe('#8e8f91') });
        const s0 = r_ < 0 ? G0 - 0.05 : G1 + 0.04, s1 = s0 + 0.1, q = (a, o, h) => P(a, h + 0.04, o), n = [0, 0.92, 0.4]; K.quad(q(s0, f - 0.02, GY(f)), q(s1, f - 0.02, GY(f)), q(s1, GO, GY(GO)), q(s0, GO, GY(GO)), n, BLECH); const v0 = r_ < 0 ? G0 - 0.14 : G1, v1 = v0 + 0.14; K.quad(q(v0, 0.0, DY(0)), q(v1, 0.0, DY(0)), q(v1, GO, DY(GO)), q(v0, GO, DY(GO)), [0, 0.77, 0.64], BLECH); }
      N.fang(V, G0 + 0.15, G1 - 0.05, -0.4, GY(-0.4) + 0.02, { h: 0.22, steig: 0.43, d: 0.09, col: farbe('#5e5754') }); }

    // ======================= Giebel: Westen Bogenschiefer über Putz, Osten weiß =======================
    const SU = -1.6, gd = -0.03, iw = { kb: 2.0, kh: 1.12, vy: SU, versatz: 0.4, col: SG, o: 0.1 };
    N.kachel(W, 'n23_sg', [[0, SU], [WL, SU], [WL, DY(0) + gd], [WL + FO, FY + gd], [0, HY(-WL) + gd]], iw); N.kachel(W, 'n23_sg', [[WL, KU], [WL + KV, KU], [WL + KV, KO], [WL, DY(0) + gd]], iw); N.kachel(W, 'n23_sg', [[-KV, KU], [0, KU], [0, HY(-WL) + gd], [-KV, KO]], iw); K.quad(W.E(0, SU, 0.1), W.E(WL, SU, 0.1), W.E(WL, SU, 0), W.E(0, SU, 0), UN, UNTEN);
    { const f = (s) => [s, s + 1.15, -3.95, -2.85], q = [f(1.9), f(3.95)]; N.kachel(W, 'n23_pl', [0, WL, -6.3, SU], { loch: q, col: WEISS }); for (const l of q) B.oeffnung(W, { q: l, bild: 'n23_hf', tief: 0.12, col: WEISS, bank: { col: SI } }, 0, WEISS); }
    { const w = [[4.5, 5.65, -0.82, 0.28], [8.6, 9.75, -0.82, 0.28], [5.9, 7.05, -4.0, -2.9], [9.0, 10.15, -4.0, -2.9]], g = Hb(...X(9.9, -3.6)), t = [3.15, 4.1, g + 0.12, g + 2.17]; N.kachel(O, 'n23_pl', [[0, -6.8], [OL, -6.8], [OL, HY(-OL) + gd], [-FO, FY + gd], [0, DY(0) + gd]], { loch: [...w, t], col: WEISS }); for (const l of w) B.oeffnung(O, { q: l, bild: 'n23_hf', tief: 0.12, col: WEISS, bank: { col: SI } }, 0, WEISS); B.oeffnung(O, { q: t, bild: 'n23_ht', tief: 0.14, col: WEISS }, 0, WEISS); B.stufe([O.E(3.0, 0, 0), O.E(4.25, 0, 0), O.E(4.25, 0, 0.36), O.E(3.0, 0, 0.36)].map((p) => [p[0], p[2]]), g + 0.11, g - 0.2, farbe('#a5a39e'), { stoff: 'beton' }); k(O, 0, 3.1, -6.8, -5.9, 0.02, SOCKEL); k(O, 4.15, OL, -6.8, -5.9, 0.02, SOCKEL); }

    // ======================= Rückseite: Putzwand, Dachaufbau, Terrasse =======================
    { const g = Hb(...xz(R, 6.6, 0.5)), w = [[0.75, 1.9, -0.82, 0.28], [4.1, 5.25, -0.82, 0.28], [7.3, 8.45, -0.82, 0.28], [1.3, 2.45, -3.9, -2.8], [4.1, 5.25, -3.9, -2.8]], t = [6.6, 7.55, g + 0.1, g + 2.15]; N.kachel(R, 'n23_pl', [0, RL, -6.8, KU + 0.02], { loch: [...w, t], col: WEISS }); for (const l of w) B.oeffnung(R, { q: l, bild: 'n23_hf', tief: 0.12, col: WEISS, bank: { col: SI } }, 0, WEISS); B.oeffnung(R, { q: t, bild: 'n23_ht', tief: 0.14, col: WEISS }, 0, WEISS);
      const r0 = RL - A1, r1 = RL - A0, d = [[r0 + 0.5, r0 + 1.65, 2.0, 3.1], [r0 + 2.05, r0 + 3.2, 2.0, 3.1], [r0 + 3.6, r0 + 4.75, 2.0, 3.1]]; N.kachel(R, 'n23_sf', [r0, r1, 1.4, 3.5], { kh: 1.16, vy: 1.4, col: EINS, loch: d }); for (const l of d) B.oeffnung(R, { q: l, bild: 'n23_hf', tief: 0.08, col: RA }, 0, RA); k(R, r0 - 0.08, r1 + 0.08, 3.42, 3.56, 0.14, farbe('#eeeeeb'), -0.02);
      dach(A0 - 0.08, A1 + 0.08, -12.75, AO, AY); for (const [s, r_, yu] of [[A0, -1, HY(TIEF) - 0.1], [A1, 1, TB]]) { const Q = r_ < 0 ? B.wand(X(s, TIEF), X(s, AO)) : B.wand(X(s, AO), X(s, TIEF)), m = (v) => (r_ < 0 ? v : Q.l - v); N.kachel(Q, 'n23_sg', r_ < 0 ? [[m(0), yu], [m(Q.l), HY(AO)], [m(0), AY(TIEF)]] : [[m(0), yu], [m(1.8), yu], [m(Q.l), HY(AO)], [m(0), AY(TIEF)]], { kb: 2.0, kh: 1.12, vy: 1.2, versatz: 0.4, col: SG }); }
      B.platte('platten', [X(A1, TO), X(T1, TO), X(T1, -13.1), X(A1, -13.1)], TB, AUF, farbe('#bdbab3'), true); const h = B.wand(X(T1, TO), X(A1, TO)); B.mauer('putz', h, [0, h.l, TB, HY(TO)], WEISS, [{ q: [0.35, 2.05, TB + 0.02, 2.95], bild: 'n23_te', tief: 0.1, col: RA }]); k(h, -0.1, h.l, HY(TO) - 0.14, HY(TO) - 0.02, 0.16, farbe('#eeeeeb'), 0); const e = B.wand(X(T1, -13.0), X(T1, TO)); B.flaeche('putz', e, [[0, TB], [e.l, TB], [e.l, HY(TO)], [0, HY(-13.0)]], { col: WEISS, fest: true }); K.quad(R.E(0, KO, KV - 0.1), R.E(RL - A1, KO, KV - 0.1), R.E(RL - A1, TB, KV - 0.1), R.E(0, TB, KV - 0.1), neg(R.n), WEISS);
      { const [x, z] = X(8.3, -12.15), C = farbe('#f0efea'); K.stange([x, TB, z], [x, TB + 0.7, z], 0.03, C, { n: 6 }); K.stange([x, TB + 0.7, z], [x, TB + 0.74, z], 0.42, C, { n: 18 }); const [a, c] = X(7.15, -12.1); K.box(a, TB + 0.25, c, 0.62, 0.16, 0.6, 1, 0, C); K.box(a - 0.28, TB + 0.25, c, 0.08, 0.62, 0.6, 1, 0, C); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.box(a + i * 0.27, TB, c + j * 0.26, 0.05, 0.26, 0.05, 1, 0, C); } }

    // ======================= Kamin, Schüssel, Lüftungsrohre =======================
    B.kamin(285.3, -52.5, [0.9984, 0.0565], 1.0, 0.62, 6.0, 7.85, { stoff: 'schiefer', col: farbe('#a2a8ad'), kappe: farbe('#d4d7d8'), dick: 0.08 }); { const [s, o] = V.lage(285.4, -49.55), y = GY(o); K.stange([285.4, y - 0.05, -49.62], [285.4, y + 0.5, -49.62], 0.025, farbe('#8f9598'), { n: 6 }); B.schuessel(285.4, y + 0.42, -49.6, 0.4, 0.25, 0.97, farbe('#d3d6d7')); const [s2, o2] = V.lage(283.3, -49.9); K.stange([283.3, GY(o2) - 0.05, -49.9], [283.3, GY(o2) + 0.4, -49.9], 0.06, farbe('#6b6663'), { n: 8 }); }

    // ======================= Bogenlaterne mit grünem Stern, heller Kantenstein der Einfahrt =======================
    { const x = 287.82, z = -45.97, g = Hb(x, z), C = farbe('#5d6166'), dx = -0.0565, dz = 0.9984, Q = (s, y) => [x + dx * s, y, z + dz * s], w = 0.33, sp = -0.82;
      K.stange(Q(0, g - 0.3), Q(0, g + 1.0), 0.08, C, { n: 10 }); K.stange(Q(0, g + 1.0), Q(0, g + 1.06), 0.08, C, { n: 10, r1: 0.055 }); K.stange(Q(0, g + 1.06), Q(0, -1.24), 0.055, C, { n: 9 }); K.stange(Q(0, -1.34), Q(0, -1.14), 0.072, dunkler(C, 0.8), { n: 9 }); K.zug([Q(0, -1.14), ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI * i / 10; return Q(w * (1 - Math.cos(a)), sp + w * Math.sin(a)); }), Q(2 * w, -0.94)], 0.034, C, { n: 7 });
      K.stange(Q(2 * w, -1.12), Q(2 * w, -0.93), 0.085, C, { n: 10, r1: 0.06 }); K.stange(Q(2 * w, -1.25), Q(2 * w, -1.12), 0.29, C, { n: 16, r1: 0.1 }); K.stange(Q(2 * w, -1.28), Q(2 * w, -1.25), 0.3, dunkler(C, 0.85), { n: 16 }); K.stange(Q(2 * w, -1.34), Q(2 * w, -1.28), 0.09, farbe('#f4f1e2').multiplyScalar(1.2), { n: 12, r1: 0.17 }); K.hindKreis(x, z, 0.1, g - 0.3, -1.2, 0.4);
      if (ADVENT) { const GR = farbe('#3c7a5e'), my = -2.11, c = (a, r_) => Q(0.42 + Math.cos(a) * r_, my + Math.sin(a) * r_), st = (a, b) => K.stange(a, b, 0.021, GR, { n: 6 }); for (let i = 0; i < 16; i++) st(c(i * Math.PI / 8, 0.2), c((i + 1) * Math.PI / 8, 0.2)); for (let i = 0; i < 4; i++) { const a = 0.62 + i * Math.PI / 2; st(c(a - 0.5, 0.2), c(a, 0.52)); st(c(a + 0.5, 0.2), c(a, 0.52)); st(c(a + Math.PI / 4, 0.2), c(a + Math.PI / 4, 0.42)); } for (const y of [my - 0.24, my + 0.3]) K.stange(Q(0, y), Q(0.12, y), 0.014, C, { n: 5 }); } }
    { const p = [[289.02, -46.42], [292.35, -46.24]].map(([x, z]) => [x, Hb(x, z) + 0.0, z]); K.balken(...p, 0.14, 0.07, farbe('#d0c8bd')); }
  },
};
