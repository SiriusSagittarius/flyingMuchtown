/**
 * Hauptstraße 36: Billard-Vereinsheim, nach Svens Street-View-Bildern vom 25.12.2026 (Straßenseite von vorn und schräg, Giebel zur Einfahrt).
 * Gelber Putz, dunkler Traufkasten mit Schieferblende, lange Schiefergaube, schwarzes Vordachband, Schaufenster, Eingang, kleines Schrägdach,
 * Giebel mit Schieferrand, Kübel vor der Hoftür, Ziegelpflaster mit Laub, zwei Linden. Rückwand: amtliches Modell; hintere Gaube nach dem Luftbild.
 * Wandrahmen N: Straßenseite, s läuft von Osten nach Westen (von außen von links nach rechts); O: Giebel, s läuft von Süden nach Norden.
 */
import { farbe, dunkler, wand, finde, xz, begraben, ohneGaube, teile } from './much-strasse.js?v=1';
import { garten } from './much-garten.js?v=1';
import { baeume } from './much-baum.js?v=1';

const N = wand([182.37, -34.19], [165.9, -35.1]), O = wand([181.48, -19.21], [182.37, -34.19]), X = (s, o) => xz(N, s, o), eng = (v) => Math.min(1, Math.max(0, v));
/** Dach: vorn bei o = 0.82 auf 5.7, First bei o = RO, hinten Traufe bei o = HI; Ortgangblende BL hoch */
const RO = -6.21, HI = -13.75, FI = 9.605, BL = 0.45, DY = (o) => (o > RO ? 5.7 + (0.82 - o) * 0.5555 : FI - (RO - o) * 0.548), OS = -0.56, WE = 16.42;
/** Traufkasten: Unterkante, Vorderkante */
const TU = 5.33, TV = 0.82;
const PUTZ = farbe('#e6dcad'), WEISS = farbe('#dcdedd'), SCH = farbe('#a8b2c0').multiplyScalar(0.62), HELL = farbe('#a8b2c0').multiplyScalar(0.92), DACH = farbe('#6b605b'), BAND = farbe('#2d2b2f'), HOLZ = farbe('#2b2320'), ZINK = farbe('#8f979b'), SCHWARZ = farbe('#1d1c1e');
/** Fenster oben [s0, s1], Schaufenster [s0, s1, unten], Eingang */
const OBEN = [[0.93, 3.2], [5.02, 7.29], [9.08, 11.34], [13.12, 15.4]], LADEN = [[0.18, 3.96, -0.41, 'h36_a'], [4.37, 8.05, -0.4, 'h36_b'], [12.44, 16.14, -0.36, 'h36_c']], EIN = [8.42, 12.05, -0.8], KOPF = 1.86;
/** Gauben: vorn und hinten */
const GV = { s0: 2.65, s1: 13.6, r0: 2.48, r1: 13.8, wand: -0.7, vorn: -0.42, y: 8.1, hinten: -3.75 }, GH = { s0: 4.6, s1: 14.32, r0: 4.43, r1: 14.5, wand: -11.65, vorn: -11.92, y: 8.18, hinten: -8.6 };

export default {
  name: 'Hauptstraße 36', mitte: true, baumWeg: ['167,-41', '181,-38'],
  felder: { h36_o1: [2.27, 1.29, 85], h36_o2: [2.27, 1.29, 85], h36_o3: [2.27, 1.29, 85], h36_o4: [2.27, 1.29, 85], h36_d1: [1.13, 1.08, 80], h36_d2: [1.13, 1.08, 80], h36_a: [3.78, 2.27, 95], h36_b: [3.68, 2.26, 95], h36_c: [3.7, 2.22, 100], h36_e: [3.63, 2.66, 115], h36_s: [2.56, 0.5, 150], h36_n: [0.5, 0.5, 140], h36_k: [0.92, 0.58, 90], h36_g0: [1.56, 1.17, 75], h36_g1: [1.57, 1.28, 75], h36_g2: [0.95, 1.28, 75], h36_g3: [2.57, 1.28, 75], h36_t: [2.7, 2.1, 85], h36_z: [0.3, 1.05, 130], h36_m: [0.72, 0.38, 90] },
  malen(feld) {
    const laub = (p, x, y, w, t, n, f) => { for (let i = 0; i < n; i++) p.O(x + 0.03 + p.r() * (w - 0.06), y + 0.02 + p.r() * (t - 0.04), 0.03 + p.r() * 0.07, 0.02 + p.r() * 0.05, f[i % f.length], p.r() * 3); };
    const GRUEN = ['rgba(52,74,46,0.6)', 'rgba(82,104,66,0.45)', 'rgba(26,36,28,0.65)', 'rgba(120,140,104,0.3)'], KL = '#d5d7d6', KL2 = '#a4a8aa';
    /** Kunststofffenster mit zwei Flügeln, m = Lage des Mittelpfostens; art: 'leer' | 'gardine' | 'jalousie' */
    const zwei = (p, b, h, m, arten) => {
      p.R(0, 0, b, h, KL); p.R(0, 0, b, 0.012, '#eceeed'); p.R(0, 0.035, b, 0.012, KL2); p.R(0.045, 0.05, b - 0.09, 0.05, '#c2c5c5'); p.R(0, h - 0.045, b, 0.045, '#b4b8b9');
      [[0.1, m * b - 0.15], [m * b + 0.05, b - m * b - 0.15]].forEach(([x, w], i) => {
        const y = 0.17, t = h - 0.3, a = arten[i]; p.R(x - 0.045, y - 0.045, w + 0.09, t + 0.09, '#e0e2e1'); p.R(x - 0.014, y - 0.014, w + 0.028, t + 0.028, '#8b9092');
        p.G(x, y, w, t, ...(a === 'hell' ? ['#a9bfd8', '#c0cfe0', '#b2c2d2', '#94a6b4'] : a === 'gardine' ? ['#5b6a70', '#76868a', '#8b9999', '#7a8786'] : ['#46565c', '#2e3a38', '#1f2826', '#2a332f']));
        if (a !== 'hell') laub(p, x, y, w, t * 0.8, 46, GRUEN); if (a === 'gardine') { p.R(x, y + t * 0.52, w, t * 0.48, 'rgba(206,214,212,0.42)'); for (let k = 0; k < w; k += 0.07) p.R(x + k, y + t * 0.52, 0.018, t * 0.48, 'rgba(150,160,160,0.4)'); }
        if (a === 'jalousie') { for (let k = 0.06; k < t; k += 0.034) p.R(x, y + k, w, 0.011, 'rgba(150,160,158,0.34)'); for (const q of [0.28, 0.76]) p.R(x + w * q, y, 0.012, t, 'rgba(206,212,208,0.42)'); }
      });
    };
    feld('h36_o1', (p, b, h) => zwei(p, b, h, 0.42, ['gardine', 'gardine'])); feld('h36_o2', (p, b, h) => zwei(p, b, h, 0.59, ['', 'hell'])); feld('h36_o3', (p, b, h) => zwei(p, b, h, 0.405, ['jalousie', 'jalousie'])); feld('h36_o4', (p, b, h) => zwei(p, b, h, 0.58, ['jalousie', 'jalousie']));
    /** ein Flügel */
    const eins = (n, f, kipp) => feld(n, (p, b, h) => { p.R(0, 0, b, h, KL); p.R(0, 0, b, 0.012, '#eceeed'); p.R(0.03, 0.03, b - 0.06, h - 0.06, KL2); p.R(0.04, 0.04, b - 0.08, h - 0.08, '#dfe1e0'); p.R(0.095, 0.095, b - 0.19, h - 0.19, '#878c8e'); p.G(0.11, 0.11, b - 0.22, h - 0.22, ...f); if (kipp) { p.R(0.11, 0.11, b - 0.22, 0.07, '#2c3230'); p.V([[0.11, 0.11], [0.2, 0.11], [0.12, h - 0.11], [0.11, h - 0.11]], '#2c3230'); laub(p, 0.13, 0.3, b - 0.26, h - 0.5, 30, GRUEN); } });
    eins('h36_d1', ['#9db0be', '#b4c4d0', '#a5b5bf', '#8f9ea6']); eins('h36_d2', ['#6f8290', '#7f929e', '#6c7c80', '#5a6966']); eins('h36_g0', ['#d5dfe8', '#e6ecf0', '#dde4e8', '#c6d0d6']); eins('h36_g1', ['#8fa0a8', '#a4b2b8', '#8f9d9e', '#75827f'], true); eins('h36_g2', ['#7d8f9b', '#8e9ea6', '#6f7d7e', '#59655f']);
    feld('h36_g3', (p, b, h) => zwei(p, b, h, 0.5, ['hell', 'hell']));

    // ---- Schaufenster mit Lamellen hinter mattem Glas ----
    const matt = (p, b, h, { schwarz = '#1c1b1d' } = {}) => {
      p.R(0, 0, b, h, schwarz); const x = 0.065, y = 0.05, w = b - 0.13, t = h - 0.12; p.G(x, y, w, t, '#93a5a4', '#a3b5b3', '#afbfbc', '#a8b8b4', '#98a8a3'); for (let k = 0; k < w - 0.05; k += 0.088) { p.R(x + k, y, 0.05, t, 'rgba(208,222,219,0.26)'); p.R(x + k + 0.056, y, 0.012, t, 'rgba(88,108,108,0.24)'); }
      p.G(x, y, w, 0.42, 'rgba(230,238,238,0.55)', 'rgba(210,222,222,0.12)'); for (const [u, l] of [[0.24, 0.16], [0.47, 0.12], [0.72, 0.1]]) p.R(x + w * u, y + 0.24, w * l, 0.17, 'rgba(228,236,236,0.42)'); p.R(x, y + t - 0.44, w, 0.44, 'rgba(98,116,112,0.42)'); p.R(x, y + t - 0.45, w, 0.012, 'rgba(70,86,84,0.4)'); return [x, y, w, t];
    };
    const WORT = '700 {}px "Copperplate Gothic Bold", "Arial Black", Arial, Helvetica, sans-serif';
    feld('h36_a', (p, b, h) => { matt(p, b, h); p.T('BILLARD', 1.89, 1.225, 0.2, 1.44, '#17181a', WORT); });
    feld('h36_b', (p, b, h) => { matt(p, b, h); p.R(1.96, 0.62, 0.02, 1.45, 'rgba(20,26,26,0.7)'); p.T('DART', 1.83, 1.225, 0.2, 0.88, '#17181a', WORT); });
    feld('h36_c', (p, b, h) => {                                          // rechts: Lamellen und Werbebanner
      const [x, y, w] = matt(p, b, h), o = 1.68; p.R(x, o, w, 0.36, '#7fc79a'); p.R(x, o + 0.355, w, 0.125, '#2f4fae'); p.O(x + 0.7, o + 0.1, 0.06, 0.05, '#2a5fae'); p.L([[x + 0.36, o + 0.16], [x + 0.55, o + 0.1], [x + 0.78, o + 0.09], [x + 1.0, o + 0.18], [x + 0.98, o + 0.29]], 0.022, '#2a5fae');
      p.T('Willms', x + 0.52, o + 0.235, 0.17, 0.6, '#2346a0', 'italic 800 {}px Arial, Helvetica, sans-serif'); p.T('Haustechnik', x + 1.78, o + 0.19, 0.095, 0.72, '#2f7a86'); p.T('Ihr Partner für schöne Bäder', x + 3.02, o + 0.13, 0.055, 0.86, '#2c3f6e', 'italic 700 {}px Georgia, "Times New Roman", serif'); p.T('und moderne Heizungen', x + 3.02, o + 0.23, 0.055, 0.72, '#2c3f6e', 'italic 700 {}px Georgia, "Times New Roman", serif'); p.T('HEIZUNG • BAD • ELEKTRO • SOLAR', b / 2, o + 0.42, 0.078, 1.62, '#e8eef6', '800 {}px Arial, Helvetica, sans-serif');
    });
    feld('h36_e', (p, b, h) => {                                          // Eingang: Oberlichter, Seitenteil, Tür, Aushänge
      const D = '#241d1b', gl = (x, y, w, t, ...f) => { p.R(x - 0.012, y - 0.012, w + 0.024, t + 0.024, '#0f0d0d'); p.G(x, y, w, t, ...f); }; p.R(0, 0, b, h, D); p.R(0, 0, b, 0.03, '#141011');
      gl(0.1, 0.1, 1.22, 0.3, '#6f8fc0', '#a9bdd6', '#8fa0ad'); p.R(0.15, 0.12, 0.62, 0.05, 'rgba(40,58,96,0.6)'); gl(1.6, 0.1, 1.91, 0.3, '#7d99c4', '#b3c4d8', '#93a3b0'); for (const u of [1.72, 2.2, 2.9]) p.R(u, 0.14, 0.26, 0.2, 'rgba(226,232,238,0.5)');
      // Seitenteil links
      gl(0.09, 0.62, 1.38, 1.93, '#5b6562', '#6b7571', '#7e8985', '#8b9792', '#828d88'); laub(p, 0.09, 0.62, 1.38, 0.4, 40, GRUEN); for (const [y, t] of [[0.94, 0.07], [1.05, 0.05], [1.13, 0.03]]) p.R(0.09, y, 1.38, t, 'rgba(222,230,228,0.55)'); p.T('BILLARD', 0.75, 1.39, 0.12, 0.94, '#17181a', WORT);
      p.O(0.78, 2.04, 0.445, 0.425, '#191c24'); p.O(0.78, 2.04, 0.425, 0.405, '#d9dde2'); p.O(0.78, 2.04, 0.39, 0.37, '#1a2f9c'); p.O(0.78, 2.13, 0.3, 0.24, '#2b4cc6'); p.O(0.78, 1.8, 0.14, 0.07, 'rgba(206,218,246,0.7)'); p.T('PBC Much e.V.', 0.78, 2.03, 0.1, 0.66, '#f2f4fa', '700 {}px Georgia, "Times New Roman", serif'); p.R(0.52, 2.13, 0.52, 0.022, 'rgba(236,240,250,0.75)');
      // Tür
      p.R(1.58, 0.52, 0.93, 2.14, '#2c2422'); gl(1.67, 0.66, 0.78, 0.93, '#4a5452', '#69736f', '#7d8783', '#75807b'); laub(p, 1.67, 0.66, 0.78, 0.3, 24, GRUEN); p.R(1.67, 0.98, 0.78, 0.06, 'rgba(222,230,228,0.5)'); p.R(1.67, 1.07, 0.78, 0.03, 'rgba(222,230,228,0.45)'); p.T('EINGANG', 2.02, 1.36, 0.105, 0.6, '#17181a', WORT); p.O(2.37, 1.24, 0.045, 0.045, '#d8453f'); p.O(2.37, 1.24, 0.028, 0.028, '#f0e6e2'); p.R(2.19, 1.5, 0.24, 0.055, '#3a7fc6'); gl(1.67, 1.72, 0.78, 0.83, '#7a8581', '#87928d', '#8b9691'); p.R(2.47, 1.5, 0.03, 0.2, '#b9bdbe');
      // rechts: Aushänge, unten Plakat
      gl(2.73, 0.66, 0.8, 0.9, '#1d2222', '#272e2d', '#1b2020'); laub(p, 2.73, 0.66, 0.8, 0.85, 24, GRUEN); for (const [x, y, w, t] of [[2.76, 0.87, 0.28, 0.2], [3.1, 0.84, 0.28, 0.2], [2.78, 1.12, 0.38, 0.28]]) { p.R(x, y, w, t, '#e4e8e6'); for (let k = 0.04; k < t - 0.03; k += 0.035) p.R(x + 0.03, y + k, w - 0.07 - p.r() * 0.05, 0.01, 'rgba(90,98,100,0.6)'); } p.R(2.98, 0.565, 0.18, 0.02, '#c9cccb');
      gl(2.75, 1.72, 0.8, 0.83, '#e6e6e4', '#efefec'); p.T('GTÜ', 2.96, 1.8, 0.09, 0.22, '#c8202c', '900 {}px "Arial Black", Arial, Helvetica, sans-serif'); for (let i = 0; i < 4; i++) p.R(3.16 + i * 0.09, 1.77, 0.07, 0.05, ['#d05048', '#7c8186', '#d05048', '#7c8186'][i]); p.R(2.79, 1.9, 0.7, 0.025, '#6f757a'); p.R(2.79, 1.95, 0.6, 0.014, '#9a9fa3'); p.R(2.79, 1.99, 0.66, 0.014, '#9a9fa3');
      p.V([[2.75, 2.2], [3.55, 2.12], [3.55, 2.55], [2.75, 2.55]], '#cf2a31'); p.O(3.35, 2.36, 0.21, 0.19, '#e4b52a'); for (let i = 0; i < 8; i++) p.L([[3.35, 2.36], [3.35 + Math.cos(i * 0.785) * 0.18, 2.36 + Math.sin(i * 0.785) * 0.165]], 0.016, '#3a2f14'); p.O(3.35, 2.36, 0.06, 0.055, '#3a2f14'); p.T('Plakette', 2.96, 2.29, 0.075, 0.34, '#f6ecea', '800 {}px Arial, Helvetica, sans-serif'); p.T('fällig?', 2.92, 2.39, 0.075, 0.26, '#f6ecea', '800 {}px Arial, Helvetica, sans-serif'); p.R(0, h - 0.04, b, 0.04, '#171313');
    });
    feld('h36_s', (p, b, h) => {                                          // Schild: Kugeln, Queues, Schrift
      p.R(0, 0, b, h, '#cfc18a'); p.G(0.025, 0.025, b - 0.05, h - 0.05, '#e9e9e6', '#f1f1ee', '#e2e2df'); for (const [x, y, g, f] of [[0.1, 0.13, 0.075, '#20242a'], [0.27, 0.09, 0.045, '#d9703c'], [0.07, 0.27, 0.05, '#7a4aa6'], [0.2, 0.34, 0.055, '#23262c'], [0.31, 0.24, 0.045, '#b34a78'], [0.4, 0.36, 0.06, '#2f8f5a'], [0.09, 0.4, 0.045, '#3a9a6a'], [0.55, 0.4, 0.04, '#d8695a'], [0.7, 0.11, 0.055, '#c74a63']]) { p.O(x, y, g, g, f); p.O(x - g * 0.1, y - g * 0.05, g * 0.45, g * 0.45, '#f4f3ef'); p.O(x - g * 0.1, y - g * 0.05, g * 0.18, g * 0.18, '#2a2a2a'); }
      p.V([[0.3, 0.075], [1.12, 0.405], [1.09, 0.44], [0.29, 0.09]], '#4a4a4c'); p.V([[0.42, 0.045], [1.18, 0.42], [1.14, 0.455], [0.41, 0.06]], '#7b7b7d'); p.L([[0.86, 0.29], [1.1, 0.42]], 0.02, '#c9c9c6'); p.T('BILLARD', 1.74, 0.175, 0.2, 1.38, '#1b1c1f', '800 {}px "Arial Black", Arial, Helvetica, sans-serif'); p.T('Vereinsheim', 1.72, 0.39, 0.105, 0.8, '#2b2d31', '700 {}px Arial, Helvetica, sans-serif');
    });
    feld('h36_n', (p, b, h) => { p.R(0, 0, b, h, '#d8cfa6'); p.R(0.03, 0.035, b - 0.06, h - 0.1, '#1c2350'); p.G(0.03, 0.035, b - 0.06, 0.14, '#2a3570', '#1c2350'); p.T('Sion', b / 2 + 0.01, h * 0.47, 0.17, 0.33, '#e9ecf4', 'italic 700 {}px "Brush Script MT", "Segoe Script", Georgia, serif'); p.L([[0.08, 0.33], [0.2, 0.36], [0.42, 0.3]], 0.012, '#c9ccd8'); p.R(0.22, h - 0.05, 0.06, 0.025, '#8f8a6a'); });
    feld('h36_k', (p, b, h) => { p.R(0, 0, b, h, '#cfcfca'); p.R(0, 0, b, 0.03, '#dededa'); p.O(0.29, 0.3, 0.235, 0.235, '#8c8d8a'); p.O(0.29, 0.3, 0.215, 0.215, '#3d3f40'); for (let i = 1; i < 5; i++) p.K(0.29, 0.3, i * 0.045, i * 0.045, 0.008, '#7d7f80'); p.O(0.29, 0.3, 0.05, 0.05, '#b9bab6'); p.R(0.6, 0.03, 0.01, h - 0.06, '#aaaaa5'); p.R(0.68, 0.16, 0.15, 0.09, '#e6e6e2'); p.V([[0.74, 0.18], [0.77, 0.23], [0.71, 0.23]], '#c23a3a'); p.R(0, h - 0.03, b, 0.03, '#a5a5a0'); });
    feld('h36_t', (p, b, h) => {                                          // Hoftür: weiße Zarge, blaugraue Tür, Seitenteile
      p.R(0, 0, b, h, '#dfe1e2'); p.R(0, 0, b, 0.06, '#f0f1f1'); const gl = (x, w, ...f) => { p.R(x - 0.05, 0.12, w + 0.1, h - 0.18, '#8295a4'); p.R(x - 0.012, 0.2, w + 0.024, h - 0.45, '#5d6c78'); p.G(x, 0.21, w, h - 0.47, ...f); }; gl(0.3, 0.5, '#4d6a86', '#7a97ae', '#5f7d92', '#3f5566'); gl(1.0, 0.62, '#2f3f4c', '#4e6474', '#35454f', '#26323a'); gl(1.98, 0.5, '#2a3238', '#3c484e', '#2f393d', '#232b2e');
      p.R(0.88, 0.1, 0.05, h - 0.1, '#eef0f0'); p.R(1.72, 0.1, 0.14, h - 0.1, '#e6e8e8'); p.L([[1.66, 0.95], [1.66, 1.3]], 0.03, '#d6dadb'); p.R(1.05, 1.2, 0.3, 0.42, 'rgba(210,120,60,0.45)'); p.R(0, h - 0.05, b, 0.05, '#9aa2a6');
    });
    feld('h36_z', (p, b, h) => { p.R(0, 0, b, h, '#aeb4b1'); p.R(0.012, 0.012, b - 0.024, h - 0.024, '#e6e9e6'); p.L([[0.09, 0.3], [0.1, 0.23], [0.15, 0.25], [0.2, 0.23], [0.215, 0.3], [0.19, 0.42], [0.175, 0.5], [0.15, 0.4], [0.125, 0.5], [0.11, 0.42], [0.09, 0.3]], 0.014, '#6f7a7a'); for (const [y, w] of [[0.6, 0.18], [0.64, 0.14], [0.7, 0.2], [0.74, 0.16]]) p.R(b / 2 - w / 2, y, w, 0.013, '#9aa3a3'); p.R(0.09, 0.92, 0.12, 0.03, '#79b84a'); });
    feld('h36_m', (p, b, h) => { p.G(0, 0, b, h, '#a5a8a9', '#8f9394', '#9ea2a3'); p.R(0.03, 0.03, b - 0.06, h - 0.06, '#93979a'); p.R(b / 2 - 0.006, 0.03, 0.012, h - 0.06, '#74787a'); for (const x of [0.07, b / 2 + 0.05]) { p.R(x, 0.08, 0.2, 0.05, '#7c8183'); p.R(x, 0.18, 0.2, 0.12, '#a9adae'); } });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'AL1000Uq5N'); if (!b) return false; ohneGaube(gauben, b); begraben(b, (q) => q.every(([, z]) => z < -34.1) || q.every(([x]) => x > 181.4)); b.r = [];
    const q = (y, s0, s1, o0, o1) => [y, ...[[s0, o0], [s1, o0], [s1, o1], [s0, o1]].flatMap(([s, o]) => X(s, o))]; b.k = [q(5.7, 0, 16.5, 0, -13.04), q(2.75, 0.05, 16.5, -13, -15.03), q(6.9, OS, WE, -1.3, -11.3), q(GV.y + 0.05, GV.r0, GV.r1, GV.vorn, -3.8), q(GH.y + 0.05, GH.r0, GH.r1, -8.6, GH.vorn), q(8.1, OS, WE, -3.5, -8.95), q(9.25, OS, WE, -5.6, -6.9)]; return b;
  },
  gelaende(D) {                                                           // vor dem Eingang liegt der Vorplatz flacher als im Geländemodell
    const { x0, z0, nx, hmin, scale } = D.meta.terrain; [[167, -0.86], [168, -0.95], [169, -1.0], [170, -1.02], [171, -1.03], [172, -1.04], [173, -1.05], [174, -1.06]].forEach(([x, y]) => { for (const z of [-35, -34]) D.q[(z - z0) * nx + x - x0] = Math.round((y - hmin) / scale); });
  },
  bauen(B, H) {
    const { K, r } = B, T = teile(B), G = garten(B), W = baeume(B), P = (s, o, y) => N.E(s, y, o), L = N.l, neg = (n) => n.map((c) => -c), UN = B.RUNTER;
    const k = (Q, s0, s1, y0, y1, o1, c, o0 = 0) => B.kasten(Q, s0, s1, y0, y1, o0, o1, c), LO = O.l, os = (o) => LO + o;

    // ======================= Wände =======================
    const F = { tief: 0.05, col: farbe('#c9cccc'), bank: farbe('#a9adae'), vor: 0.05 }, FO = { ...F, tief: 0.09, col: dunkler(PUTZ, 0.93) };
    B.mauer('putz', N, [0, L, 2.3, 5.5], PUTZ, OBEN.map(([a, e], i) => T.f(a, e, 3.45, 4.74, `h36_o${i + 1}`, F)));
    B.mauer('putz', N, [0, L, -1.7, 1.9], WEISS, [...LADEN.map(([a, e, u, bild]) => T.f(a, e, u, KOPF, bild, { tief: 0.05, col: SCHWARZ })), T.f(EIN[0], EIN[1], EIN[2], KOPF, 'h36_e', { tief: 0.1, col: farbe('#241d1b') })]);
    for (const [a, e, u] of LADEN) { for (const [s0, s1, y0, y1] of [[a, a + 0.055, u, KOPF], [e - 0.055, e, u, KOPF], [a, e, u, u + 0.055], [a, e, KOPF - 0.04, KOPF]]) k(N, s0, s1, y0, y1, 0.02, SCHWARZ, -0.05); }
    { const D = farbe('#2a2220'); for (const [a, e] of [[8.42, 8.5], [9.92, 10.0], [10.94, 11.12], [11.97, 12.05]]) k(N, a, e, EIN[2], KOPF, 0.0, D, -0.1); for (const [a, e, u, h] of [[8.42, 12.05, 1.26, 1.44], [8.42, 12.05, 1.78, 1.86], [11.12, 11.97, 0.16, 0.26], [10.0, 10.94, 0.16, 0.24]]) k(N, a, e, u, h, -0.01, D, -0.1); K.stange(P(10.86, 0.03, 0.02), P(10.86, 0.03, 0.42), 0.014, farbe('#b4b8ba'), { n: 7 }); k(N, 8.3, 12.2, EIN[2] - 0.12, EIN[2], 0.03, farbe('#6f6b64'), -0.1); }
    const giebel = [[0, -1.7], [LO, -1.7], [LO, DY(0) - BL], [os(RO), FI - BL], [os(-13.02), DY(-13.02) - BL], [os(-13.02), 2.3], [0, 2.3]];
    B.mauer('putz', O, giebel, PUTZ, [T.f(9.25, 10.81, 6.33, 7.5, 'h36_g0', FO), T.f(9.1, 10.67, 3.48, 4.76, 'h36_g1', FO), T.f(6.85, 7.8, 3.48, 4.76, 'h36_g2', FO), T.f(2.9, 5.47, 3.48, 4.76, 'h36_g3', FO), T.f(2.95, 5.65, -0.72, 1.38, 'h36_t', { tief: 0.12, col: farbe('#dcdedd') })]);
    // weißer Sockel am Giebel, vorn höher
    B.flaeche('putz', O, [[5.9, -1.7], [LO, -1.7], [LO, -0.64], [5.9, -0.68]], { o: 0.012, col: farbe('#d9dad5') });

    // ======================= Traufkasten, Ortgang, Dach =======================
    const hell = farbe('#4b4f54'), DU = farbe('#33363a');
    B.platte('bretter', [X(OS, 0), X(OS, TV), X(WE, TV), X(WE, 0)], TU, UN, farbe('#4a3c36')); K.quad(P(OS, -0.12, TU), P(0.02, -0.12, TU), P(0.02, 0.01, TU), P(OS, 0.01, TU), UN, HOLZ);
    B.flaeche('schiefer', N, [[OS, TU - 0.02], [WE, TU - 0.02], [WE, 5.67], [OS, 5.67]], { o: TV, col: SCH }); K.balken(P(OS, TV - 0.01, TU - 0.01), P(WE, TV - 0.01, TU - 0.01), 0.05, 0.04, HOLZ); K._ring([X(OS, 0), X(OS, TV), X(WE, TV), X(WE, 0)], TU, 5.7, 1);
    { const q = B.wand(X(OS, HI), X(OS, TV)), t = (o) => o - HI, fl = (p, c = HELL) => B.flaeche('schiefer', q, p.map(([o, y]) => [t(o), y]), { col: c, uv: (s, y) => [s / 1.1, y / 0.86] }); fl([[-0.12, TU - 0.02], [TV, TU - 0.02], [TV, DY(TV) + 0.02], [-0.24, DY(-0.24) + 0.02], [-0.24, DY(-0.24) - BL]]); fl([[RO, FI - BL], [-0.24, DY(-0.24) - BL], [-0.24, DY(-0.24) + 0.02], [RO, FI + 0.02]]); fl([[HI, DY(HI) - BL], [RO, FI - BL], [RO, FI + 0.02], [HI, DY(HI) + 0.02]]);
      for (const [a, e] of [[TV, RO], [RO, HI]]) { K.balken(P(OS - 0.02, a, DY(a) + 0.03), P(OS - 0.02, e, DY(e) + 0.03), 0.07, 0.06, hell); K.balken(P(OS - 0.005, a === TV ? -0.24 : a, (a === TV ? DY(-0.24) : FI) - BL + 0.01), P(OS - 0.005, e, DY(e) - BL + 0.01), 0.04, 0.04, DU); } }
    for (const [a, e] of [[-0.2, RO], [RO, HI]]) K.quad(P(OS, a, DY(a) - BL), P(0.02, a, DY(a) - BL), P(0.02, e, DY(e) - BL), P(OS, e, DY(e) - BL), UN, HOLZ);
    const dach = (a, e, unten, oben) => B.schraege('pfanne', (unten > RO ? [P(a, unten, DY(unten)), P(e, unten, DY(unten)), P(e, oben, DY(oben)), P(a, oben, DY(oben))] : [P(e, unten, DY(unten)), P(a, unten, DY(unten)), P(a, oben, DY(oben)), P(e, oben, DY(oben))]), DACH, { tief: 0.06 });
    dach(OS - 0.02, GV.s0, 0.87, RO); dach(GV.s1, L - 0.02, 0.87, RO); dach(GV.s0, GV.s1, 0.87, GV.wand); dach(GV.s0, GV.s1, GV.hinten + 0.1, RO); dach(OS - 0.02, GH.s0, HI - 0.05, RO); dach(GH.s1, L - 0.02, HI - 0.05, RO); dach(GH.s0, GH.s1, HI - 0.05, GH.wand); dach(GH.s0, GH.s1, GH.hinten - 0.1, RO);
    { const n = 46; for (let i = 0; i < n; i++) { const a = OS + (L - OS) * i / n, e = OS + (L - OS) * (i + 1) / n; K.stange(P(a, RO, FI - 0.005), P(e + 0.02, RO, FI - 0.005), 0.115, dunkler(farbe('#5d544f'), 0.93 + (i % 3) * 0.07), { n: 8, r1: 0.105 }); } }
    // Rinnen
    B.rinne(P(OS, TV + 0.08, 5.68), P(WE, TV + 0.08, 5.68), 0.075, farbe('#4a4e52')); { const q = B.wand(X(L, HI), X(OS, HI)); B.flaeche('schiefer', q, [[0, DY(HI) - 0.42], [q.l, DY(HI) - 0.42], [q.l, DY(HI)], [0, DY(HI)]], { col: SCH }); K.quad(P(OS, -13.0, DY(HI) - 0.42), P(L, -13.0, DY(HI) - 0.42), P(L, HI, DY(HI) - 0.42), P(OS, HI, DY(HI) - 0.42), UN, HOLZ); B.rinne(P(OS, HI - 0.08, DY(HI) - 0.02), P(L, HI - 0.08, DY(HI) - 0.02), 0.075, farbe('#4a4e52')); }

    // ======================= Gauben =======================
    const gaube = (g, fenster) => {
      const vor = g.wand > RO, y1 = g.y, y0 = y1 - 0.36, yu = DY(g.wand) - 0.05, q = vor ? B.wand(X(g.s0, g.wand), X(g.s1, g.wand)) : B.wand(X(g.s1, g.wand), X(g.s0, g.wand)), hk = vor ? RO + (FI - y0 - 0.06) / 0.5555 : RO - (FI - y0 - 0.06) / 0.548, yh = DY(g.hinten) + 0.02;
      B.mauer('schiefer', q, [0, q.l, yu, y0 + 0.06], SCH, fenster.map(([a, bild]) => T.f(a, a + 1.13, yu + 0.13, yu + 1.21, bild, { tief: 0.04, col: farbe('#d5d7d6') })), { fest: false });
      for (const [s, ost] of [[g.s0, true], [g.s1, false]]) { const lo = Math.min(hk, g.wand), ho = Math.max(hk, g.wand), w = ost ? B.wand(X(s, lo), X(s, ho)) : B.wand(X(s, ho), X(s, lo)), p = (o) => (ost ? o - lo : ho - o), d = [[p(hk), y0 + 0.06], [p(g.wand), yu], [p(g.wand), y0 + 0.06]]; if (p(hk) > p(g.wand)) d.reverse(); B.flaeche('schiefer', w, d, { col: dunkler(SCH, 0.95) }); }
      const EK = [P(g.r0, g.vorn, y1), P(g.r1, g.vorn, y1), P(g.r1, g.hinten, yh), P(g.r0, g.hinten, yh)]; B.schraege('beton', vor ? EK : [EK[1], EK[0], EK[3], EK[2]], farbe('#8b857f'), { tief: 0 }); K.quad(P(g.r0, g.vorn, y0), P(g.r1, g.vorn, y0), P(g.r1, hk, y0), P(g.r0, hk, y0), UN, HOLZ);
      const v = vor ? B.wand(X(g.r0, g.vorn), X(g.r1, g.vorn)) : B.wand(X(g.r1, g.vorn), X(g.r0, g.vorn)); B.flaeche('schiefer', v, [[0, y0], [v.l, y0], [v.l, y1], [0, y1]], { col: dunkler(SCH, 0.86), uv: (s, y) => [s / 1.2, y / 0.95] }); K.balken(P(g.r0 - 0.02, g.vorn, y1 + 0.015), P(g.r1 + 0.02, g.vorn, y1 + 0.015), 0.07, 0.05, farbe('#7d8488'));
      for (const [s, ost] of [[g.r0, true], [g.r1, false]]) { const lo = Math.min(g.vorn, g.hinten), ho = Math.max(g.vorn, g.hinten), w = ost ? B.wand(X(s, lo), X(s, ho)) : B.wand(X(s, ho), X(s, lo)), p = (o) => (ost ? o - lo : ho - o), d = [[p(hk), y0], [p(g.vorn), y0], [p(g.vorn), y1], [p(g.hinten), yh]]; if (p(hk) > p(g.vorn)) d.reverse(); B.flaeche('schiefer', w, d, { col: dunkler(SCH, ost ? 1 : 0.85) }); K.balken(P(s, g.vorn, y1 + 0.015), P(s, g.hinten, yh + 0.015), 0.06, 0.05, farbe('#7d8488')); }
    };
    gaube(GV, [[0.26, 'h36_d2'], [1.62, 'h36_d2'], [4.36, 'h36_d1'], [5.6, 'h36_d1'], [8.27, 'h36_d1'], [9.6, 'h36_d2']]); gaube(GH, [[0.4, 'h36_d1'], [1.7, 'h36_d1'], [4.0, 'h36_d1'], [5.3, 'h36_d1'], [7.1, 'h36_d1'], [8.35, 'h36_d1']]);
    { const s = 13.52, C = farbe('#4d4340'); B.rohr([P(s, -0.44, 7.72), P(s, -0.6, 7.62), P(s, -0.61, 6.62), P(s, -0.4, 6.5)], 0.045, C, N.t); for (const y of [7.42, 6.9]) k(N, s - 0.07, s + 0.07, y, y + 0.03, -0.54, farbe('#b9bcbc'), -0.7); }
    // Schneefang, Lüfter, Kamin
    { const C = farbe('#6e7275'), o = 0.42, y = DY(o) + 0.03, h = 0.25, a = OS + 0.1, e = WE - 0.15; for (const t of [0.04, 0.5, 1]) K.balken(P(a, o, y + h * t), P(e, o, y + h * t), 0.014, 0.018, C); const n = Math.round((e - a) / 0.105); for (let i = 0; i <= n; i++) { const s = a + (e - a) * i / n; K.balken(P(s, o, y), P(s, o, y + h), 0.01, 0.01, C); } for (let i = 0; i <= 24; i++) { const s = a + (e - a) * i / 24; K.balken(P(s, o, y - 0.03), P(s, o, y + h + 0.02), 0.03, 0.016, C); K.balken(P(s, o, y + h * 0.8), P(s, o - 0.28, y + 0.16), 0.022, 0.016, C); } }
    const luft = (s, o, rad, h, c) => K.stange(P(s, o, DY(o) - 0.1), P(s, o, DY(o) + h), rad, farbe(c), { n: 9 }); luft(0.57, -1.85, 0.06, 0.42, '#5c5450'); luft(15.95, -1.15, 0.06, 0.4, '#5c5450'); luft(5.55, -6.95, 0.13, 0.85, '#6f6a66'); luft(4.35, -7.0, 0.06, 0.4, '#5c5450'); luft(8.6, -6.35, 0.055, 0.35, '#5c5450'); luft(12.6, -6.6, 0.055, 0.35, '#5c5450'); K.stange(P(5.55, -6.95, DY(-6.95) + 0.85), P(5.55, -6.95, DY(-6.95) + 0.95), 0.2, farbe('#4c4a49'), { n: 10 });

    // ======================= Anbau hinten =======================
    { const p = [[181.55, -21.17], [181.5, -19.17], [165.0, -20.02], [165.12, -22.09]]; B.platte('beton', p, 2.72, B.AUF, farbe('#b4b5b3')); for (const [a, e] of [[[165.0, -20.02], [181.5, -19.17]], [[181.5, -19.17], [181.62, -21.2]]]) { const w = B.wand(a, e); B.flaeche('schiefer', w, [[0, 2.22], [w.l, 2.22], [w.l, 2.78], [0, 2.78]], { o: 0.05, col: SCH }); K.balken(w.E(0, 2.79, 0.02), w.E(w.l, 2.79, 0.02), 0.12, 0.04, farbe('#6f767a')); K.quad(w.E(0, 2.22, 0), w.E(w.l, 2.22, 0), w.E(w.l, 2.22, 0.05), w.E(0, 2.22, 0.05), UN, HOLZ); } }

    // ======================= Vordachband, Schilder, Schrägdach =======================
    const VO = 0.62; k(N, -0.15, WE, 1.85, 2.36, VO, BAND, -0.02); K.quad(P(-0.152, 0, 1.85), P(-0.152, VO, 1.85), P(-0.152, VO, 2.36), P(-0.152, 0, 2.36), neg(N.t), farbe('#5b5c61')); K.quad(P(-0.15, 0, 1.848), P(WE, 0, 1.848), P(WE, VO, 1.848), P(-0.15, VO, 1.848), UN, farbe('#3c3a3c')); K._ring([X(-0.15, 0), X(-0.15, VO), X(WE, VO), X(WE, 0)], 1.85, 2.36, 1);
    T.schild(N, 8.68, 11.24, 1.84, 2.33, 'h36_s', { o: VO, dick: 0.1, col: farbe('#cbbd85') }); T.schild(N, 11.3, 11.8, 1.83, 2.34, 'h36_n', { o: VO, dick: 0.12, col: farbe('#d3c89c') });
    { const a = 13.84, e = 16.27, C = farbe('#837a6b'); B.schraege('beton', [P(a, 1.7, 1.88), P(e, 1.7, 1.88), P(e, VO, 2.38), P(a, VO, 2.38)], C, { unten: farbe('#4a443c'), tief: 0.035 }); K.balken(P(a, 1.69, 1.865), P(e, 1.69, 1.865), 0.03, 0.05, farbe('#6b6356')); for (const s of [a + 0.35, e - 0.35]) { K.balken(P(s, VO, 1.98), P(s, 1.6, 1.89), 0.035, 0.035, farbe('#3f3b36')); } K._ring([X(a, VO), X(a, 1.68), X(e, 1.68), X(e, VO)], 1.88, 2.3, 0.6); }
    // Klimageräte
    for (const [s0, s1, y0, y1, o0, o1] of [[3.17, 4.09, 2.5, 3.08, 0.13, 0.46], [14.38, 15.3, 2.4, 2.98, 0.16, 0.5]]) { k(N, s0, s1, y0, y1, o1, farbe('#c8c8c3'), o0); B.tafel(N, 'h36_k', s0, s1, y0, y1, o1 + 0.006); for (const s of [s0 + 0.13, s1 - 0.13]) { k(N, s - 0.015, s + 0.015, y0 - 0.05, y0 - 0.01, o1 + 0.01, farbe('#6a6c6d')); k(N, s - 0.015, s + 0.015, y0 - 0.2, y0 - 0.01, 0.03, farbe('#6a6c6d')); } for (let i = 0; i < 4; i++) k(N, s0 - 0.004, s0, y0 + 0.06, y1 - 0.06, o0 + 0.07 + i * 0.06, farbe('#8b8b87'), o0 + 0.04 + i * 0.06); }
    // Regenrohre: links am Eck, rechts an der Wand von Nr. 38
    const rohr = (s, oben, unten) => { B.rohr([P(s, TV + 0.08, 5.62), P(s, TV + 0.06, 5.36), P(s, 0.13, 4.98), P(s, 0.1, 4.82), P(s, 0.1, 2.36)], 0.05, farbe(oben), N.t); B.rohr([P(s, 0.1, 1.85), P(s, 0.1, -0.5)], 0.05, farbe(unten), N.t); B.rohr([P(s, 0.1, -0.48), P(s, 0.1, -1.45)], 0.062, farbe('#3c3b3e'), N.t); for (const y of [4.6, 3.3]) k(N, s - 0.07, s + 0.07, y, y + 0.03, 0.12, farbe('#7c8184')); k(N, s - 0.07, s + 0.07, 0.6, 0.63, 0.12, farbe('#7c8184')); }; rohr(0.06, '#929a9e', '#8f979b'); rohr(16.34, '#4b4346', '#a4a8a9');
    // Kleinteile: Leuchte unter dem Band, Melder, Loch
    k(N, 4.02, 4.26, 1.62, 1.85, 0.12, farbe('#cfc9bb')); k(N, 4.05, 4.23, 1.75, 1.83, 0.13, farbe('#8d3a2a')); k(N, 4.07, 4.21, 1.64, 1.72, 0.135, farbe('#f1e7c4')); for (const s of [0.91, 1.1]) k(N, s - 0.04, s + 0.04, 2.75, 2.84, 0.07, farbe('#dedfdc')); K.stange(P(0.32, 0, 2.9), P(0.32, 0.006, 2.9), 0.025, farbe('#2b2a28'), { n: 8 });

    // ======================= Giebel: Zählerkästen, Strahler, Briefkasten =======================
    for (const [a, e] of [[13.35, 14.08], [14.22, 14.95]]) { k(O, a, e, 0.12, 0.51, 0.2, farbe('#cdbf86')); B.tafel(O, 'h36_m', a, e, 0.12, 0.51, 0.206); } K.balken(O.E(11.62, 4.62, 0), O.E(11.62, 4.6, 0.2), 0.05, 0.04, farbe('#6b6d6c')); K.balken(O.E(11.62, 4.56, 0.16), O.E(11.62, 4.5, 0.36), 0.15, 0.1, farbe('#8b8d8b')); K.stange(O.E(6.2, 7.35, 0), O.E(6.2, 7.35, 0.05), 0.06, farbe('#8a8574'), { n: 9 });
    k(O, 6.25, 6.62, 0.22, 0.82, 0.05, farbe('#c9cccd')); for (const y of [0.36, 0.52, 0.68]) k(O, 6.3, 6.57, y, y + 0.02, 0.055, farbe('#7e8486')); K.box(...O.E(6.2, 1.12, 0.05), 0.12, 0.18, 0.09, O.t[0], O.t[2], farbe('#6f7274'));

    // ======================= Pflaster =======================
    const zug = (z) => eng((z + 24) / 3), hg = (x, z) => { const t = Math.max(eng((x - 183.4) / 0.7), zug(z)), o = N.lage(x, z)[1], w = eng((165.92 - x) / 0.55); return H(x, z) + 0.207 - 0.057 * t - 0.06 * w + 0.05 * (1 - t) * (1 - w) * eng((3.5 - o) / 0.9); }, GR = (x) => -39.06 + (x - 165.86) * 0.0268, HZ = (z) => 186.62 + (z + 37.6) * 0.02637;
    const bo = (stoff, rand, col, lift = 0.004, dreh = 0) => B.boden(stoff, rand, { lift, col: farbe(col), dreh, H: hg });
    bo('verbund', [[165.3, -39.05], [165.36, -37.16], [166.05, -37.13], X(16.44, 0.02), X(8, 0.02), X(-0.04, 0.02), [182.75, -36.5], [183.0, GR(183.0)], [174, GR(174)]], '#7a7467', 0.004, 0.785); bo('asphalt', [[183.0, GR(183.0)], [182.75, -36.5], X(-0.04, 0.02), xz(O, 8, 0.02), xz(O, -0.05, 0.02), [HZ(-18.9), -18.9], [HZ(-26), -26], [HZ(-37.5), -37.5], [186.6, GR(186.6)]], '#827e75', 0.004);
    const KA = [[165.95, -39.05], [166.16, -39.26], [166.59, -39.73], [167.11, -40.07], [167.73, -40.29], [168.36, -40.34], [180.57, -39.85], [183.15, -39.75], [186.6, -39.6]]; bo('platten', [[165.98, GR(165.98)], ...[170, 174, 178, 183, 186.6].map((x) => [x, GR(x)]), ...KA.slice(1).reverse().map(([x, z]) => [x, z + 0.06])], '#75736e'); B.strich([165.86, GR(165.86)], [183, GR(183)], 0.1, { lift: 0.012, col: farbe('#5f5b54'), H: hg });
    for (let i = 0; i + 1 < KA.length; i++) { const Q = B.wand(KA[i], KA[i + 1]), n = Math.max(1, Math.round(Q.l / 0.95)); for (let j = 0; j < n; j++) { const [a, e] = [j, j + 1].map((v, m) => xz(Q, Q.l * v / n + (m ? -0.005 : 0.005), 0)); K.balken([a[0], hg(...a) - 0.135, a[1]], [e[0], hg(...e) - 0.135, e[1]], 0.14, 0.3, farbe(['#aeaba3', '#a4a199', '#b5b2aa'][(i + j) % 3])); } }
    // Kanaldeckel
    { const x = 178.0, z = -37.7, y = hg(x, z); K.stange([x, y - 0.02, z], [x, y + 0.012, z], 0.34, farbe('#56534d'), { n: 18 }); K.stange([x, y, z], [x, y + 0.018, z], 0.29, farbe('#6d6a62'), { n: 18 }); }

    // ======================= Linden, Poller, Beet =======================
    { const x = 180.95, z = -38.05, y = hg(x, z), C = farbe('#5b5348'); bo('asphalt', [[181.9, GR(181.9) + 0.06], [182.35, -38.1], [182.2, -37.3], [181.7, -36.85], [181.0, -36.9], [180.2, -37.35], [179.9, -38.1], [179.95, GR(179.95) + 0.06]], '#67564a', 0.02); W.baum(x, z, { stamm: 0.2, hex: '#75854c', rinde: '#5b5348', g: 0.76, dichte: 1.5, kern: false, h: 12.6, frei: 5.7, rad: 4.3, y, neigung: [0.25, 0.05], mitte: [0.5, 0.1] }); W.krone([[x - 2.1, y + 5.3, z + 0.5, 1.7, 1.0, 0.8], [x - 3.3, y + 4.7, z + 0.75, 1.35, 0.8, 0.7], [x - 1.2, y + 6.2, z - 0.8, 1.5, 0.9, 0.8]], '#75854c', 0.72, 1.5); K.zug([[x, y + 2.7, z], [x - 0.55, y + 3.7, z + 0.05], [x - 1.4, y + 4.7, z + 0.2], [x - 2.4, y + 6.4, z + 0.3]], 0.1, C, { n: 7 }); K.zug([[x, y + 2.9, z], [x + 0.35, y + 4.2, z - 0.15], [x + 0.9, y + 6.2, z - 0.4]], 0.11, C, { n: 7 }); }
    { const x = 167.14, z = -38.38, y = hg(x, z); bo('asphalt', Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 12 * 6.283) * 0.55, z + Math.sin(i / 12 * 6.283) * 0.55]), '#5f574b', 0.02); W.baum(x, z, { stamm: 0.165, hex: '#75854c', rinde: '#5f574a', g: 0.72, dichte: 1.55, kern: false, h: 10.8, frei: 4.4, rad: 3.1, y, neigung: [0.2, -0.05], mitte: [0.4, -0.1] }); K.zug([[x, y + 2.8, z], [x + 0.3, y + 3.6, z + 0.1], [x + 0.9, y + 4.9, z + 0.2]], 0.08, farbe('#5f574a'), { n: 7 }); }
    for (const [x, z] of [[167.74, -38.78], [167.72, -37.59], [166.56, -38.98], [166.57, -37.4]]) { const y = hg(x, z), C = farbe('#45474b'), st = (a, e, rad, r1 = rad) => K.stange([x, y + a, z], [x, y + e, z], rad, C, { n: 10, r1 }); st(-0.1, 0.78, 0.042); st(0.78, 0.8, 0.052); st(0.8, 0.86, 0.036, 0.05); st(0.86, 0.92, 0.05, 0.026); K.box(x, y - 0.01, z, 0.2, 0.02, 0.2, 1, 0, farbe('#55575a')); K.hindKreis(x, z, 0.06, y - 0.1, y + 0.9, 1); }
    // Schild der Praxis am Eck
    { const c = X(0.22, 0.6), y = hg(...c); for (const s of [0.09, 0.35]) K.stange(P(s, 0.6, y - 0.1), P(s, 0.6, 0.36), 0.016, farbe('#a5aaab'), { n: 6 }); T.schild(N, 0.07, 0.37, -0.7, 0.35, 'h36_z', { o: 0.6, dick: 0.03, col: farbe('#b9bebc') }); K.hindKreis(c[0], c[1], 0.12, y - 0.1, 0.4, 0.6); }

    // ======================= Hoftür: Stufe, Kübel, Tor =======================
    { const yo = (s, o) => hg(...xz(O, s, o)), kasten = (s0, s1, o1) => { const y = Math.min(yo(s0, o1), yo(s1, o1)) - 0.05; k(O, s0, s1, y, y + 0.5, o1, farbe('#3c3e44'), 0.04); k(O, s0 + 0.04, s1 - 0.04, y + 0.47, y + 0.505, o1 - 0.04, farbe('#3d3128'), 0.08); K._ring([xz(O, s0, 0.04), xz(O, s1, 0.04), xz(O, s1, o1), xz(O, s0, o1)], y, y + 0.5, 1); return y + 0.5; };
      k(O, 2.8, 5.8, -1.6, -0.74, 0.5, farbe('#c9c8c1')); K._ring([xz(O, 2.8, 0), xz(O, 5.8, 0), xz(O, 5.8, 0.5), xz(O, 2.8, 0.5)], -1.6, -0.74, 1);
      for (const [s0, s1, o1, hex] of [[9.4, 10.33, 0.42, '#8fa63c'], [7.0, 7.97, 0.4, '#7d9a3a']]) { const y = kasten(s0, s1, o1), m = (s0 + s1) / 2; for (const [a, h, l] of [[-0.27, 0.22, 0.42], [0.24, 0.26, 0.45], [0, 0.34, 0.5]]) { const c = O.E(m + a, y + h, o1 * 0.55); B.strauch(...c, 0.4, 0.34, l * 0.85, hex, { g: 0.1, dichte: 95, unten: -0.85, kern: false }); } B.strauch(...O.E(m, y + 0.16, o1 * 0.5), 0.42, 0.24, 0.3, '#5f7a30', { g: 0.09, dichte: 80, unten: -0.6 }); }
      { const y = -0.74; k(O, 3.55, 4.62, y, y + 0.42, 0.4, farbe('#4b4d55'), 0.08); for (const [s, f] of [[3.75, '#c9772f'], [4.05, '#8c3f3f'], [4.35, '#c98a3a']]) { const c = O.E(s, 0, 0.24); G.staude(c[0], c[2], 0.2, 0.36, '#66784a', f, { y: y + 0.38, g: 0.08, dichte: 60, viel: 34 }); } }
      { const c = O.E(6.42, 0, 0.34), y = yo(6.42, 0.34); K.stange([c[0], y - 0.03, c[2]], [c[0], y + 0.24, c[2]], 0.24, farbe('#d4d3cd'), { n: 16, r1: 0.31 }); K.stange([c[0], y + 0.22, c[2]], [c[0], y + 0.243, c[2]], 0.28, farbe('#4a3b30'), { n: 16 }); G.staude(c[0], c[2], 0.26, 0.4, '#6d8a3c', null, { y: y + 0.2, g: 0.09, dichte: 60 }); }
      // offener Torflügel aus Trapezblech
      const C = farbe('#858a80'), y = yo(1.4, 0.35), y0 = y + 0.08, y1 = y + 2.05; for (let s = 0.32; s < 2.6; s += 0.16) { k(O, s, s + 0.09, y0, y1, 0.37, C, 0.33); k(O, s + 0.09, s + 0.16, y0, y1, 0.35, dunkler(C, 0.82), 0.33); } for (const [a, e, u, h] of [[0.28, 2.66, y0, y0 + 0.06], [0.28, 2.66, y1 - 0.06, y1], [0.28, 0.34, y0, y1], [2.6, 2.66, y0, y1]]) k(O, a, e, u, h, 0.385, farbe('#a3a8a4'), 0.32); k(O, 2.68, 2.78, y - 0.2, y1 + 0.06, 0.41, farbe('#9ba1a2'), 0.31); K._ring([xz(O, 0.28, 0.32), xz(O, 2.78, 0.32), xz(O, 2.78, 0.4), xz(O, 0.28, 0.4)], y - 0.2, y1, 1); }

    // ======================= Laub =======================
    const blatt = (x, z, y) => { const w = r() * 6.28, a = 0.028 + r() * 0.036, d = [Math.cos(w) * a, Math.sin(w) * a]; K.tri([x - d[0], y, z - d[1]], [x + d[1] * 0.7, y + 0.006, z - d[0] * 0.7], [x + d[0], y, z + d[1]], B.AUF, farbe(['#a8642f', '#8d4b24', '#b9854a', '#7b4b2b', '#c07a3a', '#9a6a34'][r() * 6 | 0])); };
    for (let i = 0; i < 2300; i++) { const x = 166.1 + r() * 16.6, t = r(), z = GR(x) + 0.05 + (i % 3 ? t * 3.9 : t * t * 1.0); if (N.lage(x, z)[1] < 0.15) continue; blatt(x, z, hg(x, z) + 0.018); } for (let i = 0; i < 260; i++) { const x = 166.6 + r() * 19.6, z = GR(x) - 0.08 - r() * 0.95; if (x < 168.3 && z < GR(x) - (x - 165.9) * 0.45) continue; blatt(x, z, hg(x, z) + 0.018); } for (let i = 0; i < 260; i++) { const x = 168.4 + r() * 14.6, z = -40.42 + (x - 168.36) * 0.0402 - r() * r() * 0.5; blatt(x, z, H(x, z) + 0.116); } for (let i = 0; i < 90; i++) { const z = -38 + r() * 14; blatt(HZ(z) - 0.1 - r() * r() * 1.3, z, hg(HZ(z) - 0.5, z) + 0.02); }
  },
};
