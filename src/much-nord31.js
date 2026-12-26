/**
 * Hauptstraße 31: Strick & Chic, nach Svens Fotos vom 25.12.2026 aus den Fenstern von Nr. 28 und den beiden Street-View-Bildern vom 24.12.
 * Weiße Plattenfront mit Querfugen, rotbraun eingefasste Fenster, schwarzes Schaufenster und schwarze Tür, zwei Fenster nebeneinander im Osten;
 * Westseite zum Platz: weiße Schindeln, Ladentür, großes Schild, verwitterte dunkle Platten im Giebel. Rückseite: amtliches Modell.
 * Wandrahmen: V Straßenfront (s von Westen nach Osten), W Westgiebel (s von Norden nach Süden).
 */
import { farbe, dunkler, wand, finde, xz, begraben, linieWeg, ohneGaube, teile } from './much-strasse.js?v=3';
import { nord, kachelfeld, KR } from './much-nord.js?v=4';

const V = wand([237.47, -46.04], [247.89, -45.9]), W = wand([237.58, -54.24], [237.47, -46.04]), L = V.l, WL = W.l;
const FO = -4.07, FY = 4.29, ST = (FY - 1.45) / -FO, DY = (o) => 1.45 - o * ST;
/** Fugen der Platten, Fenster oben und unten, Schaufenster, Tür */
const FUGE = Array.from({ length: 17 }, (_, i) => 0.76 - 0.2755 * i), OBEN = [[1.43, 2.36], [4.28, 5.21], [8.11, 9.04]], UNTEN = [[7.72, 8.65], [9.06, 9.99]], YO = [-0.36, 0.73], YU = [-2.97, -1.7], LAD = [0.65, 3.11, -3.72, -1.465], TUER = [4.23, 5.31, -3.72, -1.71];
const d = (v) => WL - v;                                                    // Abstand von der Südwestecke → s auf W

export default {
  name: 'Hauptstraße 31', nord: true,
  felder: { n31_sl: [0.95, 1.84, 130], n31_sr: [1.06, 1.84, 130], n31_t: [0.84, 1.68, 110], n31_o: [0.89, 1.0, 110], n31_u: [0.89, 1.18, 110], n31_sg: [3.4, 0.88, 90], n31_ov: [0.46, 0.28, 220], n31_ob: [0.46, 0.12, 200], n31_wt: [0.9, 2.1, 100], n31_wl: [0.88, 1.9, 100], n31_wr: [0.87, 1.74, 110], n31_w: [0.98, 1.05, 100], n31_pl: kachelfeld(70, 2.4, 1.2), n31_gi: kachelfeld(90, 2.4, 1.36) },
  malen(feld) {
    const HAND = 'italic 700 {}px "Segoe Print", "Comic Sans MS", cursive', wolle = ['#c8433f', '#3f6fae', '#e4e2da', '#7f4f8c', '#d98a3c', '#5d8f5a', '#d46a8a'];
    const knaeuel = (p, x, y, q, f) => { p.O(x, y, q, q * 0.92, f); for (let i = -2; i < 3; i++) p.L([[x - q * 0.8, y + i * q * 0.3], [x + q * 0.8, y + i * q * 0.3 - q * 0.35]], 0.005, 'rgba(255,255,255,0.28)'); p.O(x + q * 0.25, y + q * 0.3, q * 0.6, q * 0.5, 'rgba(0,0,0,0.12)'); };
    const raum = (p, b, h) => { p.G(0, 0, b, h, '#5a4f4f', '#55585a', '#4a4b4b', '#3f3a36'); p.V([[0, h * 0.62], [b, h * 0.58], [b, h], [0, h]], '#7a6348'); for (let i = 0; i < 7; i++) p.L([[b * i / 6, h * 0.6], [b * (i - 1.2) / 4, h]], 0.006, 'rgba(50,34,20,0.4)'); p.R(b * 0.32, 0.5, b * 0.3, h * 0.42, 'rgba(122,100,78,0.75)'); p.V([[b * 0.55, 0], [b * 0.9, 0], [b * 0.75, h * 0.55], [b * 0.5, h * 0.55]], 'rgba(170,180,186,0.18)'); };
    const band = (p, b, x) => { p.R(0, 0.27, b, 0.22, 'rgba(188,198,202,0.92)'); p.R(0, 0.262, b, 0.012, 'rgba(30,34,36,0.7)'); p.R(0, 0.486, b, 0.012, 'rgba(30,34,36,0.7)'); p.T('Strick & Chic', x, 0.385, 0.1, 0.66, '#b4322c', HAND); };
    feld('n31_sl', (p, b, h) => {
      raum(p, b, h); p.R(0.62, 0.05, 0.24, 0.13, '#a5342f'); p.R(0.65, 0.09, 0.18, 0.03, '#e9d8d2'); band(p, b, 0.45);
      p.V([[0.16, 0.56], [0.36, 0.55], [0.42, 0.9], [0.34, 1.0], [0.14, 0.95]], '#2c7f8c'); for (let i = 0; i < 4; i++) p.R(0.15, 0.6 + i * 0.085, 0.11, 0.04, i % 2 ? '#e8e6e0' : '#2a2b2e'); p.V([[0.3, 0.94], [0.44, 0.92], [0.52, 1.5], [0.36, 1.52]], '#7b3a68'); p.R(0.3, 0.82, 0.12, 0.14, '#dcd9d2');
      p.R(0.02, 0.92, 0.3, 0.46, '#e2cf97'); p.R(0.05, 1.07, 0.25, 0.1, '#58c05a'); for (const y of [0.97, 1.02, 1.21, 1.27, 1.32]) p.R(0.07, y, 0.2, 0.014, y > 1.2 ? '#b4483c' : '#7a5a3a'); for (let i = 0; i < 26; i++) p.L([[0.06 + p.r() * 0.2, 1.68], [0.02 + p.r() * 0.3, 1.4 + p.r() * 0.08]], 0.007, ['#3f7a3a', '#4f8f45', '#2f6030'][i % 3]); p.V([[0.04, 1.66], [0.27, 1.66], [0.25, 1.81], [0.06, 1.81]], '#9a6b42');
      for (let i = 0; i < 26; i++) p.O(0.4 + p.r() * 0.3, 1.52 + p.r() * 0.16, 0.022, 0.02, ['#d8c84c', '#e9e2d8', '#c96a8a', '#6f9a4a', '#e4b9c4'][i % 5]); p.V([[0.36, 1.72], [0.46, 1.66], [0.56, 1.78], [0.46, 1.82]], '#a8468f'); for (let i = 0; i < 9; i++) knaeuel(p, 0.74 + p.r() * 0.18, 1.3 + p.r() * 0.08, 0.035, ['#a9c4dc', '#e4e8ea', '#5f8fb8'][i % 3]); p.R(0, 0, b, h, 'rgba(26,32,36,0.18)'); p.V([[0, 1.05], [b, 0.98], [b, 1.03], [0, 1.1]], 'rgba(220,226,228,0.12)');
    });
    feld('n31_sr', (p, b, h) => {
      raum(p, b, h); p.R(0.22, 0.09, 0.34, 0.1, '#a8302f'); p.R(0.25, 0.12, 0.28, 0.03, '#e9d8d2'); band(p, b, 0.42); p.R(0.12, 0.72, 0.13, 0.62, '#7a5a40'); p.R(0.4, 0.56, 0.6, 0.05, '#c2c7c8'); p.R(0.5, 0.62, 0.5, 0.42, 'rgba(196,200,202,0.55)');
      p.V([[0.22, 1.16], [0.92, 1.2], [1.0, 1.72], [0.86, 1.74], [0.74, 1.34], [0.24, 1.25]], '#4f9360'); p.V([[0.7, 1.24], [0.95, 1.3], [1.0, 1.74], [0.72, 1.66]], '#66ab74'); for (const x of [0.24, 0.66]) p.R(x, 1.24, 0.022, 0.42, '#9aa0a2'); p.R(0.24, 1.44, 0.44, 0.02, '#8c9294');
      [[0.36, 1.08, 0.075, 3], [0.5, 1.12, 0.07, 2], [0.62, 1.1, 0.075, 0], [0.8, 1.06, 0.09, 1], [0.45, 1.0, 0.055, 4], [0.55, 1.5, 0.08, 0], [0.42, 1.56, 0.07, 0], [0.34, 1.52, 0.055, 6]].forEach(([x, y, q, i]) => knaeuel(p, x, y, q, wolle[i])); p.V([[0.5, 0.9], [0.68, 0.88], [0.72, 1.04], [0.54, 1.06]], '#e6e8e8'); p.V([[0.54, 0.94], [0.64, 0.93], [0.66, 1.0], [0.56, 1.01]], '#7f93a8'); for (let i = 0; i < 8; i++) knaeuel(p, 0.05 + p.r() * 0.13, 1.3 + p.r() * 0.1, 0.034, ['#a9c4dc', '#e4e8ea', '#5f8fb8'][i % 3]); p.R(0, 0, b, h, 'rgba(26,32,36,0.16)'); p.V([[0, 1.0], [b, 0.92], [b, 0.98], [0, 1.06]], 'rgba(220,226,228,0.12)');
    });
    feld('n31_t', (p, b, h) => { p.G(0, 0, b, h, '#4a4442', '#5d5552', '#3b3634', '#2a2624'); p.R(0.03, 0.05, b * 0.5, 0.3, 'rgba(150,146,142,0.4)'); p.R(0, 0.48, b * 0.7, 0.24, '#7d4f68'); p.R(0, 0.44, b * 0.7, 0.04, '#a08a94'); p.V([[0.36, 0.9], [0.62, 0.7], [0.68, 1.62], [0.4, 1.62]], '#6d5138'); p.R(0.42, 1.0, 0.2, 0.55, '#7f6145'); for (let i = 0; i < 14; i++) p.O(0.06 + p.r() * 0.3, 1.44 + p.r() * 0.1, 0.045, 0.035, wolle[i % 7]); p.R(0.02, 1.54, b * 0.55, 0.1, '#8d8a84'); p.R(0, 0, b, h, 'rgba(18,22,26,0.25)'); });
    const scheibe = (p, b, h, u) => { p.R(0, 0, b, h, '#e5e4df'); p.R(0.012, 0.012, b - 0.024, h - 0.024, '#dedcd6'); p.R(0.045, 0.045, b - 0.09, h - u, '#ecebe7'); p.glas(0.095, 0.095, b - 0.19, h - u - 0.1, '#3a4246', '#1d2225'); p.V([[0.12, h * 0.3], [b * 0.6, h * 0.2], [b * 0.6, h * 0.34], [0.12, h * 0.44]], 'rgba(150,160,164,0.16)'); p.R(0, h - 0.05, b, 0.05, '#d2d0ca'); };
    feld('n31_o', (p, b, h) => scheibe(p, b, h, 0.13)); feld('n31_u', (p, b, h) => scheibe(p, b, h, 0.14)); feld('n31_w', (p, b, h) => scheibe(p, b, h, 0.13));
    const motiv = (p, x, y, q) => { p.O(x, y, q, q * 0.9, '#7d3f2e'); for (let i = -2; i < 3; i++) p.L([[x - q * 0.75, y + i * q * 0.32], [x + q * 0.75, y + i * q * 0.32 - q * 0.4]], q * 0.09, '#b98a72'); p.L([[x - q * 1.5, y - q * 1.1], [x + q * 1.0, y + q * 0.9]], q * 0.14, '#4a2a20'); p.L([[x + q * 1.5, y - q * 1.1], [x - q * 1.0, y + q * 0.9]], q * 0.14, '#4a2a20'); };
    feld('n31_sg', (p, b, h) => { p.G(0, 0, b, h, '#b4bcc0', '#a7b0b5'); p.R(0, 0, b, 0.02, '#8c9599'); p.R(0, h - 0.02, b, 0.02, '#8c9599'); p.O(b / 2, h / 2, 0.81, 0.38, '#5f6a55'); p.O(b / 2, h / 2, 0.785, 0.355, '#efe9d2'); p.T('Strick & Chic', b / 2, 0.3, 0.17, 1.12, '#6d2030', HAND); for (const q of [-1, 1]) for (let i = 0; i < 9; i++) p.O(b / 2 + q * (0.13 + p.r() * 0.09), 0.57 + (p.r() - 0.5) * 0.12, 0.035, 0.026, ['#a7a79c', '#8f948a', '#bdbab0'][i % 3], p.r() * 3); motiv(p, b / 2, 0.59, 0.085); });
    feld('n31_ov', (p, b, h) => { p.leer(0, 0, b, h); p.O(b / 2, h / 2, b / 2 - 0.004, h / 2 - 0.004, '#5a3626'); p.O(b / 2, h / 2, b / 2 - 0.022, h / 2 - 0.02, '#eee6cc'); motiv(p, b / 2, h / 2, 0.05); });
    feld('n31_ob', (p, b, h) => { p.R(0, 0, b, h, '#6a4030'); p.R(0.008, 0.012, b - 0.016, h - 0.024, '#eee4c4'); p.T('Strick & Chic', b / 2, h / 2, 0.052, 0.38, '#5a2c1c', HAND); });
    const dunkelglas = (p, x, y, b, h) => { p.G(x, y, b, h, '#474b4c', '#33383a', '#262b2d', '#3b3f40'); p.V([[x, y + h * 0.15], [x + b * 0.5, y + h * 0.05], [x + b * 0.6, y + h * 0.5], [x, y + h * 0.62]], 'rgba(150,160,162,0.2)'); };
    feld('n31_wt', (p, b, h) => { p.G(0, 0, b, h, '#2b2524', '#3a2d2a', '#33302b', '#4a3a2e'); p.R(0.12, 0.16, 0.6, 0.1, '#7d4a3a'); p.R(0.3, 0.5, 0.42, 0.26, '#7a3038'); for (let j = 0; j < 4; j++) { p.R(0.04, 0.8 + j * 0.24, 0.42, 0.02, '#6d5740'); for (let i = 0; i < 6; i++) knaeuel(p, 0.08 + i * 0.065, 0.765 + j * 0.24, 0.032, wolle[(i * 3 + j) % 7]); } p.V([[0.56, 1.05], [0.78, 1.02], [0.8, 1.75], [0.58, 1.78]], '#8a6a48'); p.V([[0, h - 0.16], [b, h - 0.2], [b, h], [0, h]], '#6d3a32'); p.R(0, 0, b, h, 'rgba(18,18,20,0.35)'); });
    feld('n31_wl', (p, b, h) => { dunkelglas(p, 0, 0, b, h); p.R(0.1, 0.35, 0.3, 0.3, 'rgba(150,120,90,0.35)'); for (let i = 0; i < 8; i++) p.R(0.06 + i * 0.1, h - 0.62, 0.022, 0.58, '#a58a5a'); p.R(0.04, h - 0.6, 0.78, 0.03, '#b0955f'); p.R(0.04, h - 0.14, 0.78, 0.03, '#a58a5a'); p.R(0.56, h - 0.76, 0.24, 0.14, '#a83a34'); for (let i = 0; i < 5; i++) knaeuel(p, 0.14 + i * 0.09, h - 0.68, 0.045, wolle[i + 1]); });
    feld('n31_wr', (p, b, h) => { dunkelglas(p, 0, 0, b, h); p.V([[0.5, 0.35], [0.74, 0.32], [0.8, 1.2], [0.56, 1.24]], 'rgba(120,112,130,0.5)'); p.R(0.18, 0.32, 0.38, 0.5, '#dfd09a'); p.R(0.21, 0.48, 0.32, 0.13, '#7fae5a'); for (const y of [0.37, 0.42, 0.66, 0.71, 0.76]) p.R(0.22, y, 0.3, 0.014, '#8a6a44'); for (let i = 0; i < 9; i++) knaeuel(p, 0.1 + p.r() * 0.68, h - 0.12 - p.r() * 0.2, 0.045, wolle[i % 7]); });
    // glatte weiße Platten mit leichten Regenspuren; Giebelplatten dunkelgrau, hell ausgewittert, 45 cm hohe Reihen
    feld('n31_pl', (p, b, h) => { p.R(0, 0, b, h, '#f4f4f1'); for (let i = 0; i < 46; i++) { const x = p.r() * b, w = 0.015 + p.r() * 0.05; p.R(x, 0, w, h, `rgba(168,168,158,${(0.03 + p.r() * 0.05).toFixed(3)})`); } for (let i = 0; i < 50; i++) p.O(p.r() * b, p.r() * h, 0.05 + p.r() * 0.2, 0.02 + p.r() * 0.05, i % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(190,186,172,0.06)'); });
    feld('n31_gi', (p, b, h) => { p.R(0, 0, b, h, '#77787a'); for (let j = -1; j < 4; j++) { const y = KR + j * 1.36 / 3; p.R(0, y, b, 1.36 / 3, ['#7a7b7c', '#747577', '#7d7d7d'][(j + 3) % 3]); for (let i = 0; i < 90; i++) { const x = p.r() * b, v = y + 0.05 + p.r() * 0.34, l = 0.03 + p.r() * 0.1; p.L([[x, v], [x + l, v - l * 0.55]], 0.008 + p.r() * 0.02, i % 4 ? `rgba(184,188,190,${(0.1 + p.r() * 0.22).toFixed(3)})` : 'rgba(52,50,48,0.2)'); } p.R(0, y, b, 0.03, 'rgba(48,46,44,0.35)'); p.R(0, y - 0.006, b, 0.014, '#4a4a4a'); p.R(KR + 0.8 * ((j + 3) % 3) + 0.3, y, 0.01, 1.36 / 3, '#505050'); } });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'AL1000Uqbe'); if (!b) return false; ohneGaube(gauben, b);
    linieWeg(b, V.a, V.b); begraben(b, (q) => q.every(([x]) => x < 237.65)); b.r = b.r.filter((p) => !p.some((v, i) => i % 3 === 2 && v > -46.1)); return b;
  },
  /** Gehweg an der Hauswand so hoch wie auf den Fotos (fällt nach Osten), im Geländemodell stand er bis zu 40 cm höher */
  gelaende(D) { const { x0, z0, nx, hmin, scale } = D.meta.terrain; for (let x = 237; x <= 247; x++) D.q[(-46 - z0) * nx + x - x0] = Math.round((-4.15 - (x - 237.47) * 0.0432 - hmin) / scale); },
  bauen(B) {
    const { K, r, Hb } = B, T = teile(B), N = nord(B), { k } = N, P = (s, y, o = 0) => V.E(s, y, o), X = (s, o) => xz(V, s, o), UN = B.RUNTER;
    const WEISS = farbe('#f7f7f4'), GLATT = farbe('#efefec'), ROT = farbe('#7f5148'), SCHWARZ = farbe('#2b2d31'), SO = farbe('#7d7a74'), ZINK = farbe('#666f74'), DACH = farbe('#8b8480'), RA = farbe('#e9e8e3'), GES = farbe('#dfded8');

    // ======================= Straßenfront =======================
    const FE = OBEN.map(([a, e]) => [a + 0.02, e - 0.02, YO[0], YO[1] - 0.01]), FU = UNTEN.map(([a, e]) => [a + 0.02, e - 0.02, ...YU]), alle = [...FE, ...FU, LAD, TUER];
    N.kachel(V, 'n31_pl', [0, L, -3.72, 1.12], { loch: alle, col: WEISS });
    N.fugen(V, 0, L, FUGE, [...alle, [0, 0.65, -3.72, -1.45]], farbe('#a6a7a2')); k(V, 0, 0.65, -3.72, -1.45, 0.012, GLATT);
    for (const [s, i, m] of [[2.94, 7, 1], [0.16, 7, 1], [3.38, 7, 1], [6.35, 14, 1], [7.1, 15, 1], [8.0, 14, 1], [8.58, 14, 1], [9.2, 14, 1], [9.75, 14, 1], [7.85, 15, 1], [8.45, 15, 1], [9.05, 15, 1], [9.62, 15, 1], [9.6, 13, 1], [10.15, 13, 1], [6.0, 10, 1], [6.6, 11, 1]]) k(V, s, s + 0.008, FUGE[i + m], FUGE[i], 0.004, farbe('#b4b5b0'));
    B.flaeche('K', V, B.eck(8.0, 8.58, FUGE[15] + 0.012, FUGE[14]), { o: 0.003, col: farbe('#c9d0ce') }); B.flaeche('K', V, B.eck(-0.036, 0.002, -1.46, 1.12), { o: 0.001, col: farbe('#e9e9e6') });
    // obere Fenster: rotbraun eingefasst, tiefe weiße Laibung, rotbraune Bank
    for (const q of FE) {
      B.oeffnung(V, { q, bild: 'n31_o', tief: 0.26, col: RA, fasche: { b: 0.028, v: 0.035, col: ROT } }, 0, RA); k(V, q[0] - 0.07, q[1] + 0.07, q[3], q[3] + 0.028, 0.07, ROT); K.quad(P(q[0], q[2], 0.05), P(q[1], q[2], 0.05), P(q[1], q[2] + 0.1, -0.245), P(q[0], q[2] + 0.1, -0.245), [0, 0.94, 0.33], farbe('#94645a')); k(V, q[0] - 0.03, q[1] + 0.03, q[2] - 0.03, q[2], 0.055, ROT);
      for (const y of [0.13, 0.19]) K.stange(P(q[0] + 0.12, q[2] + y, -0.1), P(q[1] - 0.12, q[2] + y, -0.1), 0.004, farbe('#55585a'), { n: 4 }); for (let i = 0; i < 4; i++) K.stange(P(q[0] + 0.16 + i * 0.18, q[2] + 0.06, -0.06), P(q[0] + 0.16 + i * 0.18, q[2] + 0.19, -0.1), 0.004, farbe('#55585a'), { n: 4 });
    }
    // unten rechts zwei Fenster, darüber ein durchgehendes verwittertes Brett
    for (const q of FU) { B.oeffnung(V, { q, bild: 'n31_u', tief: 0.26, col: RA, fasche: { b: 0.028, v: 0.03, col: ROT, ohne: [0, 2] } }, 0, RA); K.quad(P(q[0] - 0.02, q[2], 0.07), P(q[1] + 0.02, q[2], 0.07), P(q[1] + 0.02, q[2] + 0.08, -0.245), P(q[0] - 0.02, q[2] + 0.08, -0.245), [0, 0.94, 0.33], ZINK); k(V, q[0] - 0.03, q[1] + 0.03, q[2] - 0.035, q[2] + 0.002, 0.075, ZINK, 0); }
    k(V, 7.66, 10.04, YU[1], YU[1] + 0.055, 0.075, farbe('#8d5a50')); for (let i = 0; i < 14; i++) { const s = 7.7 + r() * 2.2; k(V, s, s + 0.05 + r() * 0.16, YU[1] + 0.052, YU[1] + 0.058, 0.077, farbe(i % 2 ? '#a89a90' : '#a8483c')); }

    // ======================= schwarzes Schaufenster und schwarze Tür =======================
    { const o = -0.16, [a, e, u, h] = LAD; k(V, a, e, h - 0.15, h, 0.03, SCHWARZ, -0.2); k(V, a, a + 0.14, u, h, 0.03, SCHWARZ, -0.2); k(V, e - 0.13, e, u, h, 0.03, SCHWARZ, -0.2); k(V, 1.74, 1.93, u, h, 0.01, SCHWARZ, -0.2); k(V, a - 0.01, e + 0.01, u - 0.01, u + 0.1, 0.09, farbe('#565a5f'), -0.2); k(V, a + 0.14, e - 0.13, u + 0.1, u + 0.2, -0.05, SCHWARZ, -0.2);
      B.tafel(V, 'n31_sl', 0.79, 1.74, u + 0.2, h - 0.15, o); B.tafel(V, 'n31_sr', 1.93, 2.98, u + 0.2, h - 0.15, o); for (const [q, w] of [[0.79, 1.74], [1.93, 2.98]]) { for (const s of [q, w - 0.025]) k(V, s, s + 0.025, u + 0.2, h - 0.15, -0.1, farbe('#4a4d51'), -0.16); k(V, q, w, h - 0.18, h - 0.15, -0.1, farbe('#4a4d51'), -0.16); }
      B.hart(P(a, u), P(e, u), P(e, h), P(a, h)); }
    { const [a, e, u, h] = TUER; k(V, a, e, h - 0.14, h, 0.03, SCHWARZ, -0.22); k(V, a, a + 0.12, u, h, 0.03, SCHWARZ, -0.22); k(V, e - 0.12, e, u, h, 0.03, SCHWARZ, -0.22); k(V, a - 0.01, e + 0.01, u - 0.01, u + 0.09, 0.09, farbe('#565a5f'), -0.22); k(V, a + 0.12, e - 0.12, u + 0.09, u + 0.19, -0.1, SCHWARZ, -0.2); B.tafel(V, 'n31_t', a + 0.12, e - 0.12, u + 0.19, h - 0.14, -0.2); B.hart(P(a, u), P(e, u), P(e, h), P(a, h)); }
    // Sockel mit dunkler Abdeckung
    B.mauer('beton', V, [-0.05, L, -5.4, -3.74], SO, [], { o: 0.05 }); k(V, -0.06, L, -3.755, -3.72, 0.085, farbe('#4f5357')); K.stange(P(4.54, -0.95, 0), P(4.54, -0.95, 0.09), 0.03, farbe('#c9c9c4'), { n: 8 }); k(V, 4.5, 4.58, -0.9, -0.86, 0.06, farbe('#b9b9b4'));

    // ======================= Westseite zum Platz =======================
    const ws = [d(3.9), d(0.57), -3.72, -1.46], wf = [[d(2.75), d(1.75), YO[0], YO[1]], [d(6.43), d(5.45), YO[0], YO[1]]], GI = 1.0;
    N.kachel(W, 'n31_pl', [0, WL, -1.46, GI + 0.12], { loch: wf, col: WEISS, o: 0.03 }); N.fugen(W, 0, WL, Array.from({ length: 24 }, (_, i) => -1.36 + i * 0.1), wf, farbe('#c9cac6'), { o: 0.034, h: 0.009 }); k(W, 0, WL, -1.485, -1.455, 0.06, farbe('#a9aaa6'));
    B.flaeche('putz', W, [[d(6.5), -5.4], [WL, -5.4], [WL, -1.46], [d(6.5), -1.46]], { loch: [B.eck(...ws)], col: GLATT, fest: true }); B.flaeche('bruchstein', W, B.eck(0, d(6.5), -5.4, -1.46), { o: 0.03, col: farbe('#f1eee6').multiplyScalar(1.5), uv: (s, y) => [s / 1.05, y / 0.9], fest: true }); k(W, d(6.5) - 0.02, d(6.5), -5.4, -1.46, 0.03, farbe('#d5d3cc'));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k(W, d(6.31) + i * 0.195, d(6.31) + i * 0.195 + 0.175, -2.1 + j * 0.27, -2.1 + j * 0.27 + 0.25, 0.006, farbe((i + j) % 2 ? '#bcc4c6' : '#c8cfd0'));
    for (const q of wf) { B.oeffnung(W, { q, bild: 'n31_w', tief: 0.18, col: RA, fasche: { b: 0.028, v: 0.03, col: ROT } }, 0.03, RA); k(W, q[0] - 0.06, q[1] + 0.06, q[3], q[3] + 0.028, 0.09, ROT); }
    { const [a, e, u, h] = ws, m1 = d(2.725), m2 = d(1.66), o = -0.12; k(W, a, e, u, h, o - 0.02, SCHWARZ, o - 0.1); B.tafel(W, 'n31_wl', d(3.69), d(2.81), u + 0.1, h - 0.24, o); B.tafel(W, 'n31_wt', d(2.64), d(1.75), u + 0.02, h - 0.12, o - 0.01); B.tafel(W, 'n31_wr', d(1.57), d(0.7), u + 0.14, h - 0.33, o); for (const [p, q] of [[a, d(3.69)], [d(2.81), d(2.64)], [d(1.75), d(1.57)], [d(0.7), e]]) k(W, p, q, u, h, 0.03, SCHWARZ, -0.14); k(W, a, e, h - 0.12, h, 0.035, SCHWARZ, -0.14); k(W, d(3.69), d(2.81), h - 0.24, h - 0.12, 0.0, SCHWARZ, -0.14); k(W, d(1.57), d(0.7), h - 0.33, h - 0.12, 0.0, SCHWARZ, -0.14); k(W, d(3.69), d(2.81), u, u + 0.1, 0.02, SCHWARZ, -0.14); k(W, d(1.57), d(0.7), u, u + 0.14, 0.02, SCHWARZ, -0.14); k(W, a - 0.02, e + 0.02, -5.4, u, 0.03, SO); k(W, d(2.68), d(1.7), -5.4, u + 0.025, 0.32, farbe('#b5b0a6')); B.hart(W.E(a, u), W.E(e, u), W.E(e, h), W.E(a, h)); }
    { const a = d(3.95), e = d(0.55); k(W, a, e, -1.44, -0.56, 0.13, farbe('#8f989d'), 0.03); B.tafel(W, 'n31_sg', a + 0.01, e - 0.01, -1.43, -0.57, 0.134); for (const s of [a + 0.5, (a + e) / 2, e - 0.5]) { K.zug([W.E(s, -0.54, 0.05), W.E(s, -0.44, 0.12), W.E(s, -0.4, 0.62)], 0.009, farbe('#54585b'), { n: 5 }); K.stange(W.E(s, -0.45, 0.62), W.E(s, -0.37, 0.62), 0.028, farbe('#54585b'), { n: 8, r1: 0.04 }); } }
    // Giebel: dunkle, hell ausgewitterte Platten; an der Ecke läuft das Traufgesims ein Stück um
    N.kachel(W, 'n31_gi', [[0, GI], [WL, GI], [WL, 1.42], [WL + FO, FY - 0.03], [0, 1.38]], { o: 0.05, vy: GI, kh: 1.36, col: farbe('#f2f3f3') }); k(W, 0, WL, GI - 0.02, GI + 0.012, 0.062, farbe('#5d5e5e'));
    T.ortgang(W, [[WL + 0.36, DY(0.36)], [WL + FO, FY], [0, 1.39]], DACH, { u: 0.28, brett: farbe('#85898b'), h: 0.2 }); k(W, WL - 0.77, WL + 0.33, 0.93, 1.1, 0.26, GES, 0.03);
    // Ausleger an der Ecke: Schriftband und ovales Schild, schaut nach Osten und Westen
    { const EI = farbe('#6d4538'), x = 0.02, w = B.wand(X(x - 0.01, 0.05), X(x - 0.01, 0.51)), o = B.wand(X(x + 0.01, 0.51), X(x + 0.01, 0.05)); k(V, x - 0.02, x + 0.02, -1.42, -0.84, 0.035, EI); K.stange(P(x, -0.97, 0.03), P(x, -0.97, 0.56), 0.013, EI, { n: 6 }); K.stange(P(x, -0.86, 0.03), P(x, -0.96, 0.42), 0.008, EI, { n: 5 }); K.stange(P(x, -0.97, 0.56), P(x, -0.92, 0.6), 0.02, EI, { n: 6 });
      for (const q of [w, o]) { B.tafel(q, 'n31_ob', 0, q.l, -1.17, -1.05, 0.004); B.tafel(q, 'n31_ov', 0, q.l, -1.47, -1.2, 0.004); } for (const v of [0.12, 0.44]) { K.stange(P(x, -0.97, v), P(x, -1.05, v), 0.004, EI, { n: 4 }); K.stange(P(x, -1.17, v + (v < 0.3 ? 0.06 : -0.06)), P(x, -1.22, v + (v < 0.3 ? 0.06 : -0.06)), 0.004, EI, { n: 4 }); } K._ring([X(-0.03, 0.03), X(0.07, 0.03), X(0.07, 0.55), X(-0.03, 0.55)], -1.48, -0.9, 0.4); }

    // ======================= Traufe und Dach =======================
    B.profil(V, -0.02, L, [[0, 0.86], [0.05, 0.86], [0.08, 0.94], [0.2, 0.975], [0.31, 1.03], [0.34, 1.12], [0, 1.12]], GES); k(W, WL - 0.02, WL + 0.36, 0.95, 1.25, 0.0, GES, -0.3);
    B.schraege('pfanne', [P(0, DY(0.36), 0.36), P(L, DY(0.36), 0.36), P(L, FY, FO), P(0, FY, FO)], DACH, { unten: GES, tief: 0.07 }); K.stange(P(-0.28, FY + 0.01, FO), P(L, FY + 0.01, FO), 0.09, dunkler(DACH, 0.85), { n: 8 });
    { const u = [0, 0.8, 0.6]; K.quad(P(-0.28, 1.125, 0.475), P(L, 1.125, 0.475), P(L, DY(0.33) + 0.02, 0.33), P(-0.28, DY(0.33) + 0.02, 0.33), u, farbe('#8d969c')); k(V, -0.28, L, 1.03, 1.125, 0.478, dunkler(GES, 0.85), 0.44); }
    B.rinne(P(-0.3, 1.12, 0.555), P(L + 0.02, 1.12, 0.555), 0.08, ZINK); N.fang(V, -0.22, L - 0.05, 0.1, DY(0.1) + 0.02, { h: 0.22, steig: ST, col: farbe('#6a6e70') }); K._ring([X(-0.3, 0), X(L, 0), X(L, 0.63), X(-0.3, 0.63)], 1.0, 1.25, 0.8);
    { const w = farbe('#e6e5e0'), a = W.E(WL - 0.1, 0.35, 0.09), u = P(-0.16, 1.04, 0.555); B.rohr([u, [u[0], 0.88, u[2]], a, [a[0], 0.22, a[2]], [a[0], -3.62, a[2]]], 0.052, w, [1, 0, 0]); K.stange([a[0], -3.62, a[2]], [a[0], -4.4, a[2]], 0.06, farbe('#7b7f80'), { n: 9 }); for (const y of [-0.2, -1.55, -3.0]) k(W, WL - 0.165, WL - 0.035, y - 0.018, y + 0.018, 0.15, dunkler(w, 0.85)); }
    B.kamin(244.0, -50.2, [1, 0.01], 0.85, 0.7, 3.5, 4.95, { stoff: 'schiefer', col: farbe('#8d949c'), kappe: farbe('#80868a') }); B.schuessel(241.3, 3.3, -47.95, 0.32, 0.35, 1, farbe('#c9c9c2')); for (const [s, o] of [[2.3, -2.4], [5.6, -2.5], [8.4, -2.3]]) K.balken(P(s, DY(o) + 0.05, o), P(s, DY(o + 0.15) + 0.07, o + 0.15), 0.07, 0.05, farbe('#857c77'));

    // Poller am Bordstein, Matte vor der Ladentür
    for (const [x, z] of [[237.4, -45.12], [241.3, -45.12], [245.05, -45.2]]) N.poller(x, z, Hb(x, z)); { const m = W.E(d(2.2), 0, 0.66), g = Hb(m[0], m[2]); K.box(m[0], g - 0.02, m[2], 0.9, 0.04, 0.55, W.t[0], W.t[2], farbe('#4d4f51')); }
  },
};
