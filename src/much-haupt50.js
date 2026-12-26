/**
 * Hauptstraße 50: Rathaus-Grill und Metzgerei Steimel, nach Svens Street-View-Bild vom 25.12.2026. Straßenseite, Schilder, Lampen, Eingänge, Dach und
 * Gaube sind daraus gemessen, die Westwand aus dem Bild der Polizei, die Ostwand vom Rand des Renani-Bildes (dort sieht man je ein Fenster, das
 * zweite daneben ist ergänzt). Hinterer Flügel und Terrasse bleiben aus dem amtlichen Modell, nur das Dach ist neu gedeckt.
 * Wandrahmen (von außen gesehen von links nach rechts): N Straßenseite, O Giebel zur Einfahrt vor Nr. 48, W Giebel zum Hof der Polizei.
 */
import { farbe, dunkler, wand, prismen, finde, xz, linieWeg, ohneGaube, teile } from './much-strasse.js?v=3';
import { baeume } from './much-baum.js?v=3';

const NO = [59.23, -42.47], NW = [42.75, -43.29], SW = [41.83, -24.65], SO = [58.73, -31.51], N = wand(NO, NW), W = wand(NW, SW), O = wand(SO, NO);
/** Dachlinie vorn im Rahmen N: Traufe, Knick über der Wand, Aufschiebling, First */
const DACHLINIE = [[0.6, 9.82], [-0.03, 10.21], [-0.94, 10.75], [-1.82, 11.56], [-5.49, 15.03]], FO = -5.49;
const DY = (o) => { for (let i = 1; i < 5; i++) if (o >= DACHLINIE[i][0]) { const [a, b] = [DACHLINIE[i - 1], DACHLINIE[i]]; return a[1] + (b[1] - a[1]) * (o - a[0]) / (b[0] - a[0]); } return 15.03; };
const PUTZ = farbe('#e9dfbe'), KLINK = farbe('#f4f4f1'), LAIB = farbe('#c6c9c4'), BANK = farbe('#6d6d69'), ROT = farbe('#aa7f6c'), BRAUN = farbe('#736d6b'), HINTEN = farbe('#7c736c'), KASTEN = farbe('#cfc6a6'), ORT = farbe('#dddccf'), RINNE = farbe('#34302f'), WEISS = farbe('#eceeec'), MESSING = farbe('#94896a'), GRAU = farbe('#a9adad'), SCHIEFER = farbe('#a7b0ba');
const R0 = [[54.17, 15, -37.2], [53.68, 15, -26.56], [58.59, 9.99, -26.28], [58.63, 10.19, -31.49]], R4 = [[48.54, 9.75, -26.85], [53.68, 15, -26.56], [54.17, 15, -37.2], [48.75, 9.74, -31.44]];
const R2 = [[42.48, 15.04, -37.79], [42.18, 9.83, -31.84], [48.76, 9.83, -31.53], [48.75, 9.75, -31.44], [54.17, 15, -37.2], [58.63, 10.19, -31.49], [58.63, 10.21, -31.51], [58.73, 10.21, -31.51], [58.98, 15.02, -37]];
/** Höhe des Pflasters an der Hauswand (aus dem Bild), das Geländemodell liegt dort 20 bis 30 cm höher */
const FUSS = [[37, 4.45], [40, 4.27], [42, 4.08], [43, 4.0], [46, 3.95], [49.4, 3.9], [53.5, 3.87], [56, 3.78], [58, 3.72], [59.2, 3.68], [60, 3.72], [61, 3.86], [62, 9]];
const fuss = (x) => { for (let i = 1; i < FUSS.length; i++) if (x <= FUSS[i][0]) { const [a, b] = [FUSS[i - 1], FUSS[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 9; };

export default {
  name: 'Hauptstraße 50', mitte: true, baumWeg: ['58,-47'],
  felder: {
    h50_o1: [1.16, 1.33, 100], h50_o2: [1.2, 1.33, 100], h50_o3: [1.52, 1.33, 100], h50_o4: [1.45, 1.33, 100], h50_s: [1.75, 2.08, 110], h50_g1: [0.95, 2.05, 90], h50_g2: [0.9, 2.05, 110], h50_m: [0.91, 1.3, 90], h50_k: [0.33, 0.47, 130], h50_z: [0.91, 1.06, 150],
    h50_f: [4.3, 2.05, 150], h50_f2: [0.62, 2.4, 110], h50_t: [0.58, 2.4, 110], h50_q: [1.62, 2.43, 90], h50_sl: [7.2, 0.34, 175], h50_sr: [5.21, 0.66, 160], h50_a: [1.18, 2.26, 160], h50_b: [1.18, 2.26, 160], h50_nr: [0.22, 0.17, 150], h50_p: [0.3, 0.3, 150], h50_v: [0.35, 0.35, 110],
    h50_w1: [1.7, 1.14, 70], h50_w2: [1.25, 1.14, 70], h50_w3: [1.98, 1.3, 80], h50_ws: [3.6, 0.42, 130], h50_x: [1.3, 1.18, 80], h50_d1: [0.78, 0.83, 80], h50_d2: [0.77, 0.83, 80], h50_r: [1.92, 1.2, 200],
  },
  malen(feld) {
    const WS = '#eef0ec', ME = '#93886a', MD = '#5f573f', rollo = (p, x, y, b, h, f, d = 0.05) => { p.R(x, y, b, h, f); for (let k = y + d; k < y + h; k += d) p.R(x, k - 0.012, b, 0.012, 'rgba(70,72,72,0.4)'); };
    const plissee = (p, x, y, b, h) => { p.R(x, y, b, h, '#b9835c'); for (let k = y; k < y + h; k += 0.045) p.R(x, k, b, 0.018, 'rgba(84,48,28,0.4)'); };
    // ---------- Fenster oben ----------
    feld('h50_o1', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.1, spr: [2, 2], glas: ['#c3cccf', '#87928f'] }); });
    feld('h50_o2', (p, b, h) => {                                          // linker Flügel gekippt
      p.R(0, 0, b, h, WS); p.glas(0.66, 0.12, 0.44, h - 0.24, '#aeb8b9', '#59645f'); p.R(0.66, 0.12, 0.44, 0.3, 'rgba(236,240,240,0.5)');
      p.V([[0.05, 0.08], [0.57, 0.08], [0.57, h - 0.05], [0.05, h - 0.05]], '#33383a'); p.V([[0.05, 0.16], [0.47, 0.16], [0.56, h - 0.04], [0.05, h - 0.04]], WS); p.V([[0.13, 0.25], [0.39, 0.25], [0.47, h - 0.14], [0.13, h - 0.14]], '#7b8683'); p.V([[0.13, 0.25], [0.39, 0.25], [0.41, 0.6], [0.13, 0.75]], '#aab5b5');
    });
    feld('h50_o3', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.1, fl: 2, mitte: 0.13, glas: ['#7e94ad', '#46525a'] }); p.R(0.1, 0.62, 0.59, h - 0.72, 'rgba(150,160,158,0.35)'); plissee(p, 0.82, h - 0.55, 0.6, 0.45); });
    feld('h50_o4', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.1, fl: 2, mitte: 0.13, glas: ['#5f86b8', '#4d555b'] }); for (const x of [0.1, 0.79]) plissee(p, x, 0.62, 0.56, h - 0.72); });
    feld('h50_x', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.09, fl: 2, stoff: 'halb', glas: ['#8f9a9c', '#4b5553'] }); });
    feld('h50_w1', (p, b, h) => { p.R(0, 0, b, h, WS); rollo(p, 0.04, 0.02, b - 0.08, h * 0.83, '#d9dbdc'); p.R(0.06, h * 0.85, b - 0.12, 0.06, '#272c30'); p.R(0.55, h * 0.85, 0.12, 0.06, WS); });
    feld('h50_w2', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.09, fl: 2, glas: ['#6d7a84', '#4a555c'] }); rollo(p, 0.04, 0.02, b - 0.08, h * 0.5, '#d9dbdc'); });
    feld('h50_w3', (p, b, h) => { p.R(0, 0, b, h, WS); for (const [x, w] of [[0.1, 0.45], [0.76, 1.03]]) { p.glas(x, 0.42, w, h - 0.55, '#6f706c', '#5a5750'); p.R(x, 0.5, w, h - 0.63, '#b9a48e'); } p.R(0, 0, b, 0.44, '#c3cac3'); for (let k = 0.05; k < 0.44; k += 0.05) p.R(0, k, b, 0.012, 'rgba(80,88,84,0.35)'); });
    for (const [n, m] of [['h50_d1', true], ['h50_d2', false]]) feld(n, (p, b, h) => { p.R(0, 0, b, h, WS); if (m) { p.V([[0.05, 0.05], [b - 0.05, 0.05], [b - 0.05, h - 0.05]], '#33383a'); p.V([[0.05, 0.1], [b - 0.17, 0.1], [b - 0.07, h - 0.04], [0.05, h - 0.04]], WS); p.V([[0.13, 0.18], [b - 0.25, 0.18], [b - 0.17, h - 0.12], [0.13, h - 0.12]], '#8b979c'); } else { p.glas(0.09, 0.09, b - 0.18, h - 0.18, '#c3ccd0', '#8d989a'); } });
    // weiß glasierte Riemchen mit dunklen Fugen, 8 × 16 Steine im Halbverband
    feld('h50_r', (p, b, h) => { p.R(0, 0, b, h, '#8f8f8b'); for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const x = i * 0.24 + (j % 2) * 0.12, d = 218 + ((i + 8) % 8 * 37 + j * 53) % 17; p.R(x + 0.004, j * 0.075 + 0.005, 0.231, 0.066, `rgb(${d},${d},${d - 4})`); p.R(x + 0.004, j * 0.075 + 0.005, 0.231, 0.012, 'rgba(255,255,255,0.35)'); } });
    // ---------- Schaufenster des Grills, Speisekarte, Eingang ----------
    feld('h50_s', (p, b, h) => {
      p.R(0, 0, b, h, '#8a8c83'); p.R(0.06, 0.03, b - 0.09, h - 0.06, '#191c1e'); p.G(0.2, 0.04, b - 0.24, h - 0.1, '#3b4247', '#22272a', '#2b2723'); p.R(0.62, 0.05, 0.5, 0.42, '#8d9492'); p.R(1.12, 0.05, 0.2, 0.55, '#1b1e20');
      for (let k = 0; k < 7; k++) p.R(1.05 + k * 0.08, 0.95, 0.035, 0.75, 'rgba(96,98,92,0.55)'); p.L([[0.3, 0.42], [0.75, 0.62], [1.35, 0.5]], 0.05, 'rgba(170,182,190,0.4)'); p.R(0.1, 0.03, 0.05, h - 0.06, '#a3a598');
      p.O(0.74, 0.35, 0.085, 0.075, '#d5202a'); p.O(0.87, 0.35, 0.085, 0.075, '#d5202a'); p.V([[0.665, 0.38], [0.945, 0.38], [0.8, 0.56]], '#d5202a'); p.L([[1.02, 0.3], [1.15, 0.27]], 0.025, 'rgba(213,32,42,0.7)'); p.L([[1.0, 0.42], [1.12, 0.37]], 0.025, 'rgba(213,32,42,0.7)');
      p.V([[0.56, 1.62], [0.92, 1.58], [0.88, 1.94], [0.6, 1.97]], '#e3e2de'); p.V([[0.56, 1.66], [0.7, 1.64], [0.71, 1.96], [0.6, 1.97]], '#c4242b'); p.O(0.74, 1.6, 0.18, 0.03, '#f1f1ee');
    });
    feld('h50_m', (p, b, h) => { p.R(0, 0, b, h, '#a39877'); p.R(0.03, 0.03, b - 0.06, h - 0.06, '#7f7556'); p.R(0.12, 0.13, b - 0.24, h - 0.27, '#5f573f'); p.G(0.15, 0.16, b - 0.3, h - 0.33, '#dfe6e8', '#c9d3d6', '#d6dedf'); p.V([[0.15, 0.16], [0.5, 0.16], [0.15, 0.62]], 'rgba(255,255,255,0.35)'); });
    const messing = (p, b, h, riegel, stange) => { p.R(0, 0, b, h, ME); for (const [y, t] of riegel) { p.glas(0.1, y, b - 0.2, t, '#424b4c', '#23282a'); p.R(0.1, y, 0.012, t, MD); p.R(b - 0.112, y, 0.012, t, MD); } if (stange) { p.R(0.12, 0.98, b - 0.24, 0.1, '#cfc7ab'); p.R(b - 0.34, 0.84, 0.13, 0.11, '#a9b9c2'); p.R(b - 0.065, 0.95, 0.03, 0.22, '#3c3a33'); } p.R(0.008, 0, 0.012, h, 'rgba(60,54,38,0.5)'); p.R(b - 0.02, 0, 0.012, h, 'rgba(60,54,38,0.5)'); };
    feld('h50_g1', (p, b, h) => messing(p, b, h, [[0.07, 0.98], [1.18, 0.76]], false)); feld('h50_g2', (p, b, h) => messing(p, b, h, [[0.09, 1.8]], true));
    feld('h50_k', (p, b, h) => { p.R(0, 0, b, h, '#22282a'); p.R(0.04, 0.045, b - 0.08, h - 0.09, '#cdd2d0'); p.R(0.06, 0.06, 0.12, 0.05, '#39403f'); p.R(0.08, 0.15, b - 0.16, 0.22, '#e9ebe8'); });
    feld('h50_z', (p, b, h) => {                                           // Zigarettenautomat
      p.R(0, 0, b, h, '#e6cf9d'); p.R(0, h - 0.17, b, 0.17, '#c7cbd6'); p.R(0.22, h - 0.13, 0.33, 0.075, '#4b4f56'); p.R(0.02, 0.19, 0.44, 0.13, '#16204a'); p.R(0.02, 0.6, 0.44, 0.28, '#16204a'); p.R(0.02, 0.33, 0.44, 0.26, '#efe3c4'); p.T('Boll', 0.21, 0.45, 0.12, 0.3, '#c8643c'); p.R(0.07, 0.54, 0.28, 0.02, '#6b5a48');
      p.R(0.36, 0.05, 0.2, 0.14, '#4aa9d8'); p.R(0.4, 0.07, 0.11, 0.1, '#101a30'); p.R(0.47, 0.35, 0.12, 0.23, '#8c8f92'); p.R(0.6, 0.02, 0.3, 0.86, '#54585c'); p.R(0.64, 0.05, 0.1, 0.08, '#d9dcdd'); p.R(0.62, 0.17, 0.17, 0.12, '#7d8286'); p.R(0.85, 0.25, 0.05, 0.18, '#dfe4ea');
      const F = ['#c43a35', '#e7e4da', '#3f63a8', '#d9b23c', '#8d9295']; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) p.R(0.63 + j * 0.055, 0.35 + i * 0.075, 0.042, 0.055, F[(i * 3 + j * 2) % 5]); p.O(b - 0.09, h - 0.07, 0.02, 0.025, '#2b2e33');
    });
    // ---------- Metzgerei ----------
    feld('h50_f', (p, b, h) => {
      p.R(0, 0, b, h, '#262b2d'); p.G(0.05, 0.03, b - 0.1, h - 0.06, '#333a3b', '#2a3032', '#39423f'); for (const [x, w, y, t, f] of [[0.05, 0.3, 0.03, 0.36, '#3e4a50'], [0.36, 0.44, 0.03, 0.22, '#8f9694'], [0.95, 0.42, 0.03, 0.14, '#a5aaa5'], [1.4, 0.42, 0.03, 0.14, '#9ba09b'], [2.2, 0.42, 0.03, 0.13, '#8f948f'], [1.35, 0.32, 0.24, 0.3, '#4c5553'], [2.9, 0.45, 0.24, 0.26, '#434c4a']]) p.R(x, y, w, t, f);
      p.R(0.05, 0.63, b - 0.1, 1.27, '#75837d'); p.G(0.05, 0.63, b - 0.1, 1.27, 'rgba(255,255,255,0.10)', 'rgba(20,28,26,0.05)', 'rgba(20,28,26,0.22)'); p.L([[1.2, 0.72], [1.75, 0.7], [2.1, 0.63]], 0.025, 'rgba(210,222,218,0.4)'); p.L([[0.2, 1.05], [0.42, 1.18]], 0.03, 'rgba(210,222,218,0.35)');
      const S = '600 {}px Georgia, "Times New Roman", serif'; p.T('Mit', 0.33, 1.02, 0.15, 0.31, '#14191a', S); p.T('und frischen Ideen!', 1.98, 1.02, 0.15, 1.68, '#14191a', S);
      p.T('Exklusive Menüs', 3.42, 0.2, 0.1, 1.2, '#0c1011', S); p.T('und leckeres Essen', 3.42, 0.43, 0.1, 1.35, '#0c1011', S); p.T('auf Rädern', 3.45, 0.68, 0.1, 0.78, '#1a2021', S);
      p.O(0.62, 0.52, 0.2, 0.19, '#d8202b'); p.O(0.93, 0.47, 0.2, 0.2, '#d8202b'); p.V([[0.44, 0.6], [1.12, 0.52], [0.93, 1.12]], '#d8202b'); p.V([[0.44, 0.6], [0.62, 0.4], [1.0, 0.45], [0.8, 0.95]], '#d8202b'); p.L([[0.86, 0.36], [0.98, 0.33], [1.06, 0.42], [1.05, 0.56]], 0.035, '#5e0d14');
      const G = [['#4a3422', '#c89b55', '#5f7a3a', '#a03a2c'], ['#5a2f22', '#d9a07a', '#e6d9b8', '#b5443a'], ['#33401f', '#dcb63c', '#8aa345', '#d98f3a'], ['#6b2a1c', '#d8553a', '#e4c79a', '#7f9a4a'], ['#2a3a24', '#6f8c48', '#c9cdbd', '#445a34']];
      G.forEach((f, i) => { const x = [1.1, 1.66, 2.21, 2.78, 3.35][i], w = i > 3 ? 0.55 : 0.46; p.R(x - 0.02, 1.25, w + 0.02, 0.4, '#dfe3e0'); p.R(x, 1.27, w - 0.03, 0.36, f[0]); for (let k = 0; k < 34; k++) p.O(x + 0.04 + p.r() * (w - 0.1), 1.3 + p.r() * 0.3, 0.02 + p.r() * 0.035, 0.015 + p.r() * 0.025, f[1 + (k % 3)], p.r() * 3); });
      p.R(0, 0, b, 0.03, '#8b8a7c'); p.R(0, h - 0.05, b, 0.05, '#b5b3a4'); p.R(0, 0, 0.045, h, '#8b8a7c'); p.R(b - 0.045, 0, 0.045, h, '#8b8a7c');
    });
    feld('h50_f2', (p, b, h) => { p.R(0, 0, b, h, '#8b8a7c'); p.R(0.03, 0.03, b - 0.08, h - 0.16, '#2c3233'); p.R(0.05, 0.3, b - 0.13, 1.85, '#6d7b7a'); for (let i = 0; i < 12; i++) p.R(0.09, 0.42 + i * 0.145, 0.3 + (i * 7 % 5) * 0.025, 0.03, '#1b2224'); });
    feld('h50_t', (p, b, h) => { p.R(0, 0, b, h, '#b9b9b0'); p.R(0.03, 0.04, b - 0.08, 0.2, '#23282b'); p.glas(0.05, 0.35, b - 0.14, h - 0.47, '#59636a', '#262b2e'); p.R(b - 0.075, 1.25, 0.04, 0.16, '#1d2021'); p.R(b - 0.1, 0, 0.012, h, '#75766e'); });
    feld('h50_q', (p, b, h) => {                                           // Ladentür, davor das zusammengeschobene Scherengitter
      p.R(0, 0, b, h, '#1b1f20'); p.R(0, 0, 0.08, h, '#8f8a74'); p.glas(0.1, 0.1, 0.3, h - 0.25, '#3a4346', '#1d2223'); p.R(0.4, 0, 0.09, h, '#a9a48c'); p.R(0.1, h - 0.14, 0.3, 0.14, '#8f8a74');
      for (let i = 0; i < 9; i++) { const x = 0.56 + i * 0.088; p.R(x, 0.12, 0.042, h - 0.2, '#b3b2a5'); p.R(x + 0.03, 0.12, 0.012, h - 0.2, '#74736a'); } p.R(0.52, 0.1, 0.86, 0.05, '#77766b'); p.R(0.52, h - 0.12, 0.86, 0.05, '#77766b'); p.R(1.19, 1.2, 0.13, 0.17, '#1c1f20'); p.R(1.42, 0, 0.2, h, '#a39c80'); p.R(1.42, 0, 0.02, h, '#6b6550');
    });
    // ---------- Schilder ----------
    const rund = (p, b, h, r) => { for (const [x, y] of [[0, 0], [b - r, 0], [0, h - r], [b - r, h - r]]) p.leer(x, y, r, r); };
    const wappen = (p, x, y, f) => { p.V([[x - 0.045, y - 0.05], [x + 0.045, y - 0.05], [x + 0.04, y + 0.03], [x, y + 0.075], [x - 0.04, y + 0.03]], f); p.R(x - 0.055, y - 0.085, 0.11, 0.025, f); p.R(x - 0.02, y - 0.03, 0.04, 0.05, '#e9dfb8'); };
    const FRAKTUR = '700 {}px Georgia, "Times New Roman", serif', SCHREIB = 'italic 700 {}px "Segoe Script", "Brush Script MT", "Comic Sans MS", cursive';
    feld('h50_sl', (p, b, h) => {
      p.leer(0, 0, b, h); p.R(0.17, 0, b - 0.34, h, '#e2e4e0'); for (const x of [0.17, b - 0.17]) { p.O(x, h / 2, 0.165, 0.125, '#e2e4e0'); p.K(x, h / 2, 0.15, 0.11, 0.012, '#8b908c'); } p.R(0.17, 0, b - 0.34, h, '#e2e4e0');
      p.R(0.24, 0.02, 1.88, h - 0.04, '#d6c9a0'); wappen(p, 0.37, h / 2, '#55542e'); wappen(p, 1.98, h / 2, '#55542e'); p.T('Erzquell Pils', 1.18, h / 2, 0.13, 1.32, '#6b4a20', FRAKTUR);
      p.R(2.12, 0.0, 2.85, h, '#2a2c2b'); p.R(2.14, 0.02, 2.81, h - 0.04, '#eef0ed'); p.T('SCHNELL-RESTAURANT', 3.54, 0.092, 0.085, 2.5, '#1a1c1c', 'italic 700 {}px Arial, Helvetica, sans-serif'); p.T('Rathaus-Grill', 3.5, 0.225, 0.125, 2.1, '#1a1c1c', 'italic 700 {}px Georgia, "Times New Roman", serif');
      p.R(5.04, 0, 1.9, h, '#1f7a49'); p.R(5.07, 0.028, 1.84, h - 0.056, '#f1f2ec'); wappen(p, 5.2, h / 2, '#2c7a4c'); wappen(p, 6.78, h / 2, '#2c7a4c'); p.T('Zunft', 5.58, h / 2, 0.16, 0.52, '#20242c', FRAKTUR); p.T('KÖLSCH', 6.28, h / 2 + 0.01, 0.12, 0.62, '#c3262c');
    });
    feld('h50_sr', (p, b, h) => {
      p.leer(0, 0, b, h); const A = '#7f8886', F = '#f0f1ee', Z = (x, y, w, t, f) => p.R(x, y, w, t, f); for (const [e, f] of [[0, A], [0.02, F]]) { Z(0.22 + e, e, b - 0.44 - 2 * e, h - 2 * e, f); for (const x of [0.24, b - 0.24]) p.O(x, h / 2, 0.235 - e, 0.225 - e, f); } Z(0.24, 0.12, b - 0.48, h - 0.24, F);
      p.T('PARTYSERVICE', 1.0, 0.36, 0.17, 1.38, '#3a3f44', '400 {}px "Gill Sans MT", "Trebuchet MS", Arial, sans-serif'); p.T('METZGEREI', 4.32, 0.36, 0.17, 1.12, '#3a3f44', '400 {}px "Gill Sans MT", "Trebuchet MS", Arial, sans-serif'); p.T('Steimel', 2.72, 0.33, 0.36, 1.42, '#24282c', SCHREIB); p.R(0.3, h - 0.115, b - 0.62, 0.016, '#b5333a'); p.O(2.63, 0.13, 0.024, 0.024, '#c8262e'); p.O(2.67, 0.13, 0.024, 0.024, '#c8262e'); p.V([[2.607, 0.14], [2.693, 0.14], [2.65, 0.19]], '#c8262e');
    });
    // Eckschild: links = Straße, rechts = Wand; b ist dasselbe Bild für die andere Seite
    const eck = (p, b, h, sp) => {
      const X = (x) => (sp ? b - x : x), R = (x, y, w, t, f) => p.R(sp ? b - x - w : x, y, w, t, f); p.leer(0, 0, b, h); R(0.23, 0.35, 0.67, 1.55, '#8d6a3c'); R(0.245, 0.365, 0.64, 1.52, '#d9dcc4'); R(0.265, 0.385, 0.6, 1.48, '#dfe2cd');
      const m = X(0.555); p.O(m, 0.3, 0.262, 0.262, '#8f949a'); p.O(m, 0.3, 0.245, 0.245, '#e6e7de'); p.R(m - 0.05, 0.12, 0.1, 0.12, '#3c5278'); p.T('Erzquell', m, 0.29, 0.07, 0.36, '#4d3a22', FRAKTUR); p.T('Pils', m, 0.41, 0.08, 0.2, '#4d3a22', FRAKTUR);
      p.T('Schnell-', m, 0.68, 0.095, 0.4, '#4f7a5c', '400 {}px Georgia, serif'); p.T('Restaurant', m, 0.82, 0.095, 0.54, '#4f7a5c', '400 {}px Georgia, serif');
      const L = []; for (let i = 0; i <= 12; i++) { const x = 0.03 + i * 0.093; L.push([X(x), 0.97 + 0.62 * (x - 0.56) ** 2]); } p.V([...L, ...L.slice().reverse().map(([x, y]) => [x, y + 0.3])], '#a3262b'); p.T('Rathaus-Grill', m, 1.15, 0.16, 0.9, '#f0ece2', 'italic 700 {}px Georgia, "Times New Roman", serif');
      p.T('METZGEREI', m, 1.42, 0.07, 0.42, '#4b5257', '400 {}px Arial, sans-serif'); p.T('Steimel', m, 1.57, 0.17, 0.56, '#26302c', SCHREIB); p.O(m, 1.97, 0.215, 0.27, '#3f7a56'); p.O(m, 1.97, 0.195, 0.25, '#eef0e8'); p.R(m - 0.035, 1.79, 0.07, 0.08, '#39598c'); p.T('Zunft', m, 1.96, 0.1, 0.3, '#22262d', FRAKTUR); p.T('KÖLSCH', m, 2.08, 0.06, 0.24, '#c3262c');
    };
    feld('h50_a', (p, b, h) => eck(p, b, h, false)); feld('h50_b', (p, b, h) => eck(p, b, h, true));
    feld('h50_nr', (p, b, h) => { p.leer(0, 0, b, h); p.T('50', b / 2, h / 2, 0.12, 0.17, '#4a4e50'); });
    feld('h50_p', (p, b, h) => { p.leer(0, 0, b, h); p.O(b / 2, h / 2, 0.145, 0.145, '#7a3b28'); p.O(b / 2, h / 2, 0.115, 0.115, '#a99a80'); p.O(b / 2, h / 2 + 0.01, 0.075, 0.06, '#8f3a28'); p.K(b / 2, h / 2, 0.13, 0.13, 0.01, '#b98c5e'); });
    feld('h50_v', (p, b, h) => { p.R(0, 0, b, h, '#b6b8b4'); p.R(0.025, 0.025, b - 0.05, h - 0.05, '#80837f'); for (let k = 0.04; k < h - 0.04; k += 0.045) p.R(0.03, k, b - 0.06, 0.024, '#c4c7c3'); });
    feld('h50_ws', (p, b, h) => { p.R(0, 0, b, h, '#e9ebe9'); p.R(0, 0, b, 0.02, '#a7abaa'); p.R(0, h - 0.02, b, 0.02, '#a7abaa'); wappen(p, 0.3, 0.17, '#7d8288'); p.R(0.14, 0.27, 0.32, 0.03, '#8b9095'); p.T('PARTYSERVICE', 1.12, h / 2, 0.09, 0.95, '#6b7278', '400 {}px Arial, sans-serif'); p.T('Steimel', 2.28, h / 2, 0.26, 0.98, '#2d3338', SCHREIB); p.T('METZGEREI', 3.15, h / 2, 0.09, 0.66, '#6b7278', '400 {}px Arial, sans-serif'); });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, '1000Ur9e'); if (!b) return false;
    linieWeg(b, NO, NW); linieWeg(b, NW, SW); linieWeg(b, SO, NO); b.r = [b.r[3], b.r[5]]; ohneGaube(gauben, b);
    b.k = [...prismen(N, 0, N.l, DACHLINIE[0], [FO, 15.03], [-11.45, 9.83]), [10.4, 58.63, -31.51, 58.59, -26.28, 48.54, -26.85, 48.76, -31.53], [12.6, 56.3, -36, 56.1, -26.4, 51.3, -26.7, 51.5, -36], [14.5, 55.0, -37, 54.6, -26.5, 52.9, -26.6, 53.3, -37], [7.75, 42.18, -31.84, 41.83, -24.65, 48.42, -24.33, 48.76, -31.53]];
    return b;
  },
  gelaende(D) {
    const { x0, z0, nx, hmin, scale } = D.meta.terrain;
    for (let x = 38; x <= 61; x++) for (let z = -49; z <= -38; z++) { const i = (z - z0) * nx + x - x0, h = hmin + D.q[i] * scale, w = z < -44 ? (z + 49.5) / 5.5 : z > -42 ? Math.max(0, (-37.5 - z) / 4.5) : 1; D.q[i] = Math.round((h + (Math.min(h, fuss(x)) - h) * w - hmin) / scale); }
  },
  bauen(B, H) {
    const { K, r, Hb } = B, T = teile(B), G = baeume(B), P = (s, o, y) => N.E(s, y, o), X = (s, o) => xz(N, s, o), art = { tief: 0.17, col: LAIB, bank: BANK, rand: farbe('#d3d4cd'), b: 0.04, vor: 0.06 }, f = (a, e, y0, y1, bild, o = art) => T.f(a, e, y0, y1, bild, o), bogen = (...q) => ({ ...f(...q), bogen: 0.065 });
    const HP = (x, z) => { const h = H(x, z); let m = Hb(x, z) - h; if (m < 0.05) for (const [a, b] of [[0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32], [0.55, 0.55], [-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55]]) m = Math.max(m, Hb(x + a, z + b) - H(x + a, z + b)); return h + m; }, HG = (x, z) => Math.max(HP(x, z), H(x, z) + 0.085);
    /** Riemchenwand: Rechteck mit rechteckigen Löchern, in Kacheln von 1,92 × 1,2 m zerlegt */
    const riemchen = (Q, s0, s1, y0, y1, loch, o, col = B.EINS) => {
      const L = 1.92, V = 1.2, teilung = (a, e, d, mehr) => { const q = [a, e, ...mehr]; for (let k = Math.ceil(a / d); k * d < e; k++) q.push(k * d); return [...new Set(q)].filter((v) => v >= a && v <= e).sort((m, n) => m - n); };
      const S = teilung(s0, s1, L, loch.flatMap((l) => l.slice(0, 2))), Y = teilung(y0, y1, V, loch.flatMap((l) => l.slice(2)));
      for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < Y.length; j++) {
        const [a, e, u, h] = [S[i], S[i + 1], Y[j], Y[j + 1]], m = (a + e) / 2, c = (u + h) / 2; if (e - a < 1e-3 || h - u < 1e-3 || loch.some((l) => m > l[0] && m < l[1] && c > l[2] && c < l[3])) continue;
        const ts = Math.floor(m / L) * L, ty = Math.floor(c / V) * V, uv = (s, y) => B.uv('h50_r', (s - ts) / L, 1 - (y - ty) / V); B.S.bild.quad(Q.E(a, u, o), Q.E(e, u, o), Q.E(e, h, o), Q.E(a, h, o), Q.n, col, uv(a, u), uv(e, u), uv(e, h), uv(a, h));
      }
    };
    // ---------- Straßenseite: oben gelber Putz, unten weiß glasierte Riemchen ----------
    B.mauer('putz', N, [0, N.l, 7.0, 9.95], PUTZ, [bogen(2.44, 3.6, 7.77, 9.1, 'h50_o1'), bogen(5.8, 7.0, 7.77, 9.1, 'h50_o2'), bogen(9.75, 11.27, 7.77, 9.1, 'h50_o3'), bogen(12.75, 14.2, 7.77, 9.1, 'h50_o4')]);
    const o1 = 0.028, KD = dunkler(KLINK, 0.86); const unten = [f(2.5, 4.25, 4.1, 6.18, 'h50_s', { tief: 0.22, col: farbe('#cfd0cb'), bank: farbe('#dcdbd0'), vor: 0.04 }), { q: [5.69, 7.56, 4.12, 6.17], tief: 0.98, col: farbe('#c9c9c4'), boden: farbe('#8a7a68') }, { q: [9.83, 16.09, 4.0, 6.45], tief: 0.24, col: farbe('#c9c9c4'), boden: farbe('#a8977a') }]; riemchen(N, 0, N.l, 2.8, 7.04, unten.map((x) => x.q), o1, KLINK); for (const x of unten) B.oeffnung(N, x, o1, KLINK); B.hart(P(0, o1, 2.8), P(N.l, o1, 2.8), P(N.l, o1, 7.04), P(0, o1, 7.04));
    B.kasten(N, -0.02, N.l + 0.02, 7.03, 7.055, 0, 0.05, farbe('#85837d')); for (const [a, e] of [[-0.004, 0.012], [N.l - 0.012, N.l + 0.004]]) B.kasten(N, a, e, 2.8, 7.04, 0, o1, KD);
    // Eingang zum Grill: Trapez aus Messingrahmen, rotbraune Stufe
    { const seite = (a, e, bild) => { const Q = B.wand(a, e); B.tafel(Q, bild, 0, Q.l, 4.12, 6.17, 0); }; seite(X(5.72, 0.0), X(6.15, -0.87), 'h50_g1'); seite(X(6.15, -0.87), X(7.08, -0.87), 'h50_g2'); seite(X(7.08, -0.87), X(7.53, 0.0), 'h50_g1'); for (const [s, o] of [[6.15, -0.87], [7.08, -0.87]]) K.stange(P(s, o, 4.12), P(s, o, 6.17), 0.035, MESSING, { n: 6 });
      B.kasten(N, 5.66, 7.6, 3.6, 4.125, -0.5, 0.13, farbe('#8d4f34')); B.platte('platten', [X(5.67, 0.12), X(7.59, 0.12), X(7.59, -0.95), X(5.67, -0.95)], 4.13, B.AUF, farbe('#b08a6c')); for (let i = 1; i < 10; i++) { const s = 5.66 + i * 0.194; B.kasten(N, s - 0.004, s + 0.004, 3.7, 4.12, 0.13, 0.133, farbe('#5d3322')); } }
    B.kasten(N, 4.32, 4.375, 4.74, 5.6, o1 + 0.03, o1 + 0.055, farbe('#8f9392')); for (const y of [4.8, 5.54]) B.kasten(N, 4.335, 4.36, y - 0.02, y + 0.02, 0, o1 + 0.03, farbe('#6f7372'));
    B.kasten(N, 4.47, 5.38, 4.68, 5.98, o1, 0.12, MESSING); B.tafel(N, 'h50_m', 4.47, 5.38, 4.68, 5.98, 0.123);
    B.kasten(N, 7.62, 7.95, 5.17, 5.64, o1, 0.1, farbe('#2a3032')); B.tafel(N, 'h50_k', 7.62, 7.95, 5.17, 5.64, 0.103);
    B.kasten(N, 8.03, 8.94, 4.64, 5.7, o1, 0.27, farbe('#d9c596')); B.tafel(N, 'h50_z', 8.03, 8.94, 4.64, 5.7, 0.274); B.kasten(N, 8.01, 8.96, 5.7, 5.73, o1, 0.29, farbe('#8a8f94')); K.hindLinie(P(8.03, 0.15, 0), P(8.94, 0.15, 0), 0.25, 4.6, 5.7, 0.8);
    B.tafel(N, 'h50_v', 8.18, 8.53, 6.17, 6.52, o1 + 0.012); B.tafel(N, 'h50_nr', 9.47, 9.67, 6.05, 6.2, o1 + 0.008); B.tafel(N, 'h50_p', 9.43, 9.73, 5.53, 5.83, o1 + 0.02); B.kasten(N, 9.396, 9.412, 3.0, 7.0, o1, o1 + 0.004, farbe('#5f5f5b'));
    // Metzgerei: Schaufenster und tiefer Eingang
    { const y0 = 4.02, y1 = 6.45, SF = [11.79, 16.05], q = (a, e, bild, u = y0, h = y1) => { const Q = B.wand(a, e); B.tafel(Q, bild, 0, Q.l, u, h, 0); }, innen = farbe('#b9b8ae');
      B.tafel(N, 'h50_f', SF[0], SF[1] + 0.04, 4.4, y1, -0.2); riemchen(N, SF[0], 16.09, 3.9, 4.4, [], -0.17, KLINK); B.kasten(N, SF[0], 16.09, 4.38, 4.43, -0.2, -0.12, farbe('#d5d4c8'));
      riemchen(B.wand(X(9.83, 0), X(9.83, -2.25)), 0, 2.25, 3.9, y1, [], 0, KD); q(X(9.83, -2.2), X(10.42, -2.2), 'h50_t'); { const Q = B.wand(X(10.42, -2.2), X(10.68, -2.05)); riemchen(Q, 0, Q.l, 3.9, y1, [], 0, KD); } q(X(10.68, -2.05), X(11.46, -0.66), 'h50_q'); q(X(11.46, -0.66), X(11.8, -0.2), 'h50_f2'); K.stange(P(11.46, -0.66, y0), P(11.46, -0.66, y1), 0.04, MESSING, { n: 6 }); K.stange(P(11.8, -0.2, y0), P(11.8, -0.2, y1), 0.035, MESSING, { n: 6 });
      const boden = [X(9.83, 0.05), X(11.85, 0.05), X(11.8, -0.2), X(11.46, -0.66), X(10.68, -2.05), X(10.42, -2.2), X(9.83, -2.2)]; B.platte('platten', boden, y0, B.AUF, farbe('#c9b08c')); B.platte('K', boden, y1 - 0.004, B.RUNTER, innen); B.kasten(N, 10.12, 11.28, y0, y0 + 0.012, -0.98, -0.3, farbe('#33353a')); B.kasten(N, 10.05, 10.75, y1 - 0.05, y1 - 0.01, -1.3, -1.18, farbe('#f3f3ee')); B.kasten(N, 9.83, 11.85, 3.6, y0 - 0.005, 0.02, 0.055, farbe('#a08b6c')); }
    // Vordach über der Metzgerei
    { const C = farbe('#c6c9c6'), s0 = 9.47, s1 = 17.0; B.kasten(N, s0, s1, 6.8, 6.97, 0.0, 0.6, C); B.kasten(N, s0 - 0.02, s1 + 0.02, 6.97, 7.0, 0, 0.63, farbe('#3b3937')); K.quad(P(s0, 0, 6.795), P(s1, 0, 6.795), P(s1, 0.6, 6.795), P(s0, 0.6, 6.795), [0, -1, 0], farbe('#8d8e8a')); }
    // ---------- Schilder und Lampen ----------
    B.kasten(N, 1.62, 8.42, 6.59, 6.9, o1, 0.098, farbe('#c2c5c2')); B.tafel(N, 'h50_sl', 1.42, 8.62, 6.575, 6.915, 0.102); B.kasten(N, 10.8, 15.5, 7.08, 7.7, 0.03, 0.118, farbe('#b9bdba')); B.tafel(N, 'h50_sr', 10.54, 15.75, 7.06, 7.72, 0.122);
    const lampe = (s, y) => { K.stange(P(s, 0.07, y - 0.02), P(s, 0.07, y + 0.3), 0.011, WEISS, { n: 5 }); B.rohr([P(s, 0.07, y + 0.3), P(s, 0.11, y + 0.39), P(s, 0.2, y + 0.43), P(s, 0.3, y + 0.39), P(s, 0.34, y + 0.3)], 0.011, WEISS, N.t); K.stange(P(s, 0.34, y + 0.32), P(s, 0.34, y + 0.24), 0.045, WEISS, { n: 10 }); K.stange(P(s, 0.34, y + 0.24), P(s, 0.34, y + 0.16), 0.05, WEISS, { n: 12, r1: 0.155 }); K.stange(P(s, 0.34, y + 0.165), P(s, 0.34, y + 0.12), 0.045, farbe('#f6f1dc'), { n: 8 }); };
    for (const s of [1.88, 2.79, 3.67, 4.54, 5.44, 6.37, 7.25, 8.13]) lampe(s, 6.9); for (const s of [10.94, 11.85, 12.64, 13.58, 14.35, 15.19]) lampe(s, 7.72);
    // Ausleger an der Ecke: Schild quer zur Wand, beidseitig, zwischen zwei Armen; zwei Strahler darüber
    { const s = 0.8, EI = farbe('#4b4d50'), RA = farbe('#8b8f95'), A = B.wand(X(s + 0.085, 1.17), X(s + 0.085, -0.01)), Z = B.wand(X(s - 0.085, -0.01), X(s - 0.085, 1.17)); B.tafel(A, 'h50_a', 0, A.l, 7.06, 9.32, 0.0); B.tafel(Z, 'h50_b', 0, Z.l, 7.06, 9.32, 0.0);
      K.balken(P(s, 0.28, 8.2), P(s, 0.93, 8.2), 0.16, 1.5, RA, N.t); for (const [y, rad] of [[9.02, 0.25], [7.35, 0.2]]) K.stange(P(s - 0.08, 0.615, y), P(s + 0.08, 0.615, y), rad, farbe('#a3a8a6'), { n: 18 }); K.balken(P(s, 0.2, 8.25), P(s, 0.94, 8.25), 0.15, 0.14, farbe('#7d2226'), N.t);
      for (const y of [8.86, 7.52]) { K.stange(P(s, 0, y), P(s, 1.24, y), 0.024, EI, { n: 7 }); B.kasten(N, s - 0.05, s + 0.05, y - 0.09, y + 0.09, 0, 0.03, EI); K.balken(P(s, 1.16, y), P(s, 1.26, y), 0.07, 0.07, EI); }
      for (const d of [-1, 1]) { K.stange(P(s, 0.62, 9.25), P(s, 0.62, 9.4), 0.014, GRAU, { n: 5 }); K.stange(P(s, 0.62, 9.4), P(s + d * 0.62, 0.6, 9.63), 0.012, GRAU, { n: 5 }); K.balken(P(s + d * 0.58, 0.6, 9.65), P(s + d * 0.84, 0.6, 9.56), 0.13, 0.07, WEISS); K.balken(P(s + d * 0.62, 0.6, 9.61), P(s + d * 0.8, 0.6, 9.545), 0.1, 0.03, farbe('#5a5d60')); }
      K.stange(P(0.92, 0.03, 7.0), P(0.94, 0.035, 5.2), 0.007, farbe('#555653'), { n: 4 }); }
    { const EI = farbe('#6a675c'); K.balken(P(8.03, 0.06, 7.66), P(8.74, 0.06, 7.66), 0.03, 0.03, EI); K.stange(P(8.4, 0.05, 7.47), P(8.4, 0.05, 7.72), 0.02, EI, { n: 6 }); for (const s of [8.1, 8.68]) K.balken(P(s, 0, 7.66), P(s, 0.13, 7.66), 0.025, 0.05, EI); }
    B.kasten(N, 4.46, 4.72, 9.2, 9.43, 0, 0.13, farbe('#7f8380')); B.kasten(N, 4.5, 4.68, 9.23, 9.4, 0.13, 0.136, farbe('#474b4a')); B.kasten(N, 4.5, 4.68, 9.12, 9.2, 0.01, 0.12, farbe('#a8392e')); B.kasten(N, 9.4, 9.41, 7.06, 9.62, 0, 0.006, farbe('#b3a883'));
    // ---------- Giebel ----------
    const vorn = DACHLINIE.slice(1).map(([o, y]) => [-o, y - 0.07]), hell = { tief: 0.14, col: farbe('#e2dcc4'), bank: BANK, vor: 0.05 };
    B.mauer('putz', W, [[0, 2.8], [W.l, 1.5], [W.l, 7.75], [11.46, 7.75], [11.46, 9.8], ...vorn.slice().reverse(), [0, 10.1]], PUTZ, [f(3.05, 4.75, 11.02, 12.16, 'h50_w1', hell), f(5.97, 7.22, 11.02, 12.16, 'h50_w2', hell), f(0.9, 2.88, 8.12, 9.42, 'h50_w3', hell), f(9.9, 11.15, 8.28, 9.42, 'h50_w2', hell), f(8.45, 9.75, 5.7, 6.88, 'h50_x', hell)]);
    { const Q = B.wand(xz(W, 0.36, 0.2), xz(W, 3.96, 0.2)); B.kasten(W, 0.36, 3.96, 7.23, 7.65, 0.0, 0.195, farbe('#b9bdbc')); B.tafel(Q, 'h50_ws', 0, Q.l, 7.23, 7.65, 0.003); }
    B.mauer('putz', O, [[0, 1.5], [O.l, 2.8], [O.l, 10.1], ...vorn.map(([s, y]) => [O.l - s, y]), [0, 10.15]], PUTZ, [f(2.4, 3.7, 7.78, 8.96, 'h50_x', hell), f(5.3, 6.6, 7.78, 8.96, 'h50_x', hell), f(1.85, 3.15, 4.84, 6.02, 'h50_x', hell), f(5.3, 6.6, 4.84, 6.02, 'h50_x', hell)]); B.flaeche('beton', O, [[0, 1.5], [O.l, 2.8], [O.l, 4.3], [6, 3.9], [0, 3.85]], { o: 0.012, col: farbe('#aeb0ab') });
    // ---------- Dach: Straßenseite links rot, rechts braun gedeckt ----------
    const D0 = -0.42, D1 = N.l + 0.42, M = 9.9; for (let i = 1; i < 5; i++) { const [a, b] = [DACHLINIE[i - 1], DACHLINIE[i]]; for (const [s0, s1, c] of [[D0, M, ROT], [M, D1, BRAUN]]) B.schraege('pfanne', [P(s0, ...a), P(s1, ...a), P(s1, ...b), P(s0, ...b)], c, { unten: KASTEN, tief: 0.09 }); for (const s of [D0, D1]) K.balken(P(s, a[0], a[1] - 0.07), P(s, b[0], b[1] - 0.07), 0.035, 0.2, ORT); }
    K.stange(P(D0, FO, 15.05), P(M, FO, 15.05), 0.1, dunkler(ROT, 0.88), { n: 7 }); K.stange(P(M, FO, 15.05), P(D1, FO, 15.05), 0.1, dunkler(BRAUN, 0.85), { n: 7 }); K.box(...P(M, FO, 15.02), 0.1, 0.2, 0.24, N.t[0], N.t[2], farbe('#5b5552'));
    for (const F of [R2, R0, R4]) B.schraege('pfanne', F, HINTEN, { unten: KASTEN, tief: 0.09 }); T.ortgang(W, [[5.5, 15.01], [11.46, 9.8]], HINTEN, { u: 0.42, brett: ORT }); T.ortgang(O, [[0.05, 10.23], [5.49, 15.0]], HINTEN, { u: 0.42, brett: ORT }); K.stange([54.17, 15.02, -37.2], [53.68, 15.02, -26.4], 0.09, dunkler(HINTEN, 0.85), { n: 7 });
    K.quad(P(D0, 0, 9.62), P(D1, 0, 9.62), P(D1, 0.55, 9.62), P(D0, 0.55, 9.62), [0, -1, 0], KASTEN); B.kasten(N, D0, D1, 9.6, 9.79, 0.53, 0.57, KASTEN); for (const [s, Y] of [[D0, O], [D1, W]]) K.quad(P(s, 0, 9.6), P(s, 0.57, 9.6), P(s, 0.6, 9.8), P(s, 0, 10.18), Y.n, KASTEN); for (const [s0, s1, Y] of [[D0, 0, O], [N.l, D1, W]]) K.quad(P(s0, 0, 9.6), P(s1, 0, 9.6), P(s1, 0, 10.15), P(s0, 0, 10.15), N.n.map((v) => -v), KASTEN);
    B.rinne(P(D0 - 0.05, 0.68, 9.85), P(D1 + 0.05, 0.68, 9.85), 0.075, RINNE); B.kasten(N, D0, D1, 9.78, 9.84, 0.55, 0.62, RINNE);
    B.rohr([W.E(-0.62, 9.79, 0.4), W.E(-0.58, 9.6, 0.4), W.E(-0.35, 9.33, 0.36), W.E(0.0, 9.12, 0.2), W.E(0.14, 8.9, 0.075), W.E(0.14, 8.6, 0.07)], 0.045, farbe('#cfc8ab'), W.n); K.stange(W.E(0.14, 8.6, 0.07), W.E(0.14, 3.9, 0.07), 0.045, farbe('#c9c3a8'), { n: 8 }); for (const y of [8.2, 6.4, 4.6]) B.kasten(W, 0.07, 0.21, y - 0.015, y + 0.015, 0, 0.12, farbe('#a9a691'));
    // Schneefang am Westende
    { const y = DY(0.25) + 0.02; for (const h of [0.05, 0.16]) K.stange(P(15.9, 0.25, y + h), P(D1 - 0.05, 0.25, y + h), 0.009, RINNE, { n: 4 }); for (let i = 0; i < 9; i++) K.stange(P(15.9 + i * 0.12, 0.25, y), P(15.9 + i * 0.12, 0.25, y + 0.18), 0.007, RINNE, { n: 4 }); }
    // Gaube aus Schiefer mit flachem Blechdach
    { const Q = { tief: 0.07, col: farbe('#dfe1dd') }; T.gaube(N, { s0: 3.35, s1: 6.0, o: -1.1, y0: 10.5, y1: 11.86, hinten: [-2.42, 12.02], stoff: 'schiefer', col: SCHIEFER, fenster: [f(3.5, 4.28, 10.96, 11.75, 'h50_d1', Q), f(5.0, 5.77, 10.96, 11.75, 'h50_d2', Q)], dach: farbe('#b3b2af'), dachstoff: 'beton', ueber: 0.28, unten: farbe('#4a3f3a') });
      B.kasten(N, 3.05, 6.3, 11.9, 11.95, -0.84, -0.8, farbe('#2b2625')); B.kasten(N, 3.3, 6.05, 10.8, 10.965, -1.12, -0.98, farbe('#8f979e')); }
    { const a = (s, o) => P(s, o, DY(o) + 0.03); B.dachfenster([a(10.55, -1.72), a(11.15, -1.72), a(11.15, -2.35), a(10.55, -2.35)], farbe('#3f4244'), farbe('#8f9aa0'), 0.09); }
    // Kamin mit schräger Haube, Ofenrohr am Ostgiebel, Antenne auf der Westecke
    { const x = 55.69, z = -36.22, H0 = farbe('#8d949c'); B.kamin(x, z, [N.t[0], N.t[2]], 0.69, 1.3, 13.2, 15.8, { stoff: 'schiefer', col: H0, kappe: farbe('#7b8188'), dick: 0.05 }); const [s, o] = N.lage(x, z); for (const [a, b] of [[-0.3, 0.55], [0.3, 0.55], [-0.3, -0.55], [0.3, -0.55]]) K.stange(P(s + a, o + b, 15.8), P(s + a, o + b, 15.95 + (a < 0 ? 0.16 : 0)), 0.014, H0, { n: 4 }); K.balken(P(s - 0.44, o, 16.14), P(s + 0.44, o, 15.94), 1.35, 0.03, farbe('#6d737a')); }
    { const x = 59.32, z = -37.0, S = farbe('#8b9097'); K.stange([x - 0.35, 11.9, z], [x, 11.9, z], 0.085, S, { n: 10 }); K.stange([x, 11.75, z], [x, 15.72, z], 0.095, S, { n: 12 }); K.stange([x, 15.72, z], [x, 15.8, z], 0.1, S, { n: 12, r1: 0.19 }); K.stange([x, 15.8, z], [x, 15.88, z], 0.19, dunkler(S, 0.8), { n: 12, r1: 0.12 }); for (const y of [12.6, 14.0]) K.balken([x - 0.36, y, z], [x, y, z], 0.03, 0.03, dunkler(S, 0.7)); }
    B.antenne(42.4, 14.9, -37.8, 17.45, [{ y: 16.62, l: 3.3, n: 14, b: 0.62, dx: 1, dz: 0.12, v: 0.55 }, { y: 17.38, l: 1.35, n: 9, b: 0.42, dx: 1, dz: 0.12, v: 0.75 }]);

    // ======================= Gehweg und Parkbuchten =======================
    const flach = (stoff, rand, hex, lift, dreh = 0.045) => B.boden(stoff, rand, { lift, col: farbe(hex), dreh, H: HG });
    B.gehweg([[37.7, -48.08], [59.2, -46.53], [59.85, -43.1], [59.75, -42.35], X(-0.03, 0.03), X(N.l + 0.03, 0.03), [42.3, -43.25], [42.1, -45.0], [38.65, -45.9], [37.7, -46.95]], { H: HG, lift: 0.045, dreh: 0.072 });
    for (const [a, b] of [[[46.05, -50.2], [45.98, -48.15]], [[51.55, -49.95], [51.42, -47.8]]]) B.strich(a, b, 0.13, { lift: 0.11, H });
    flach('asphalt', [[57.75, -47.95], [59.25, -47.85], [59.2, -46.45], [57.7, -46.55]], '#5b5a45', 0.058); G.baum(58.5, -47.2, { h: 7.0, frei: 2.7, rad: 2.15, stamm: 0.11, hex: '#6f9048', rinde: '#7b7063', g: 0.55, dichte: 2.3, y: HP(58.5, -47.2), neigung: [0.1, -0.1], mitte: [0, 0] });
  },
};
