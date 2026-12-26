/**
 * Hauptstraße 34: Hazal Grill & Pizzeria mit Hof, nach Svens Street-View-Bild vom 25.12.2026 (schräg von der Einfahrt aus).
 * Erdgeschoss aus Bruchstein mit Flachdach davor, darüber das Schiefergeschoss mit Walmdach und kleinen Dreiecksgauben, weiße Seitenwand der
 * Villa Nr. 32 daneben, Werbetafel, Mast, Tonnen, Kasten auf der Steinmauer. Rückseite (Gauben, Dachterrasse, Vordach) nach dem Luftbild, das
 * Holzdach hinten im Hof ebenso. Villa: much-haus32.js, Mauern und Tor am Hof: much-parkplatz.js.
 * Wandrahmen: V Steinfront, VW ihr Westende, S Schieferfront, W Westwand, R Rückwand; s läuft von links nach rechts, von außen gesehen.
 */
import { farbe, dunkler, wand, finde, xz, begraben, ohneGaube, teile } from './much-strasse.js?v=3';
import { garten } from './much-garten.js?v=3';

const V = wand([211.9, -36.82], [195.87, -37.34]), VW = wand([195.87, -37.34], [195.99, -35.66]), S = wand([211.46, -35.22], [195.99, -35.66]), W = wand([195.99, -35.66], [196.74, -24.8]), R = wand([196.74, -24.8], [211.67, -24.36]);
const eng = (v) => Math.min(1, Math.max(0, v));
/** Schnittpunkt zweier Wandlinien, jede um ihr o nach außen verschoben */
const ecke = (A, oa, C, oc) => { const p = [A.a[0] + A.n[0] * oa, A.a[1] + A.n[2] * oa], s = (oc - (p[0] - C.a[0]) * C.n[0] - (p[1] - C.a[1]) * C.n[2]) / (A.t[0] * C.n[0] + A.t[2] * C.n[2]); return [p[0] + A.t[0] * s, p[1] + A.t[2] * s]; };
/** Dach: Traufe, Knick (unten flacher), First; Steigung über dem Knick vorn und im Westen */
const TO = 0.42, TY = 4.5, KO = -0.9, KY = 5.3, FY = 9.03, P0 = [200.05, FY, -30.12], P1 = [214.2, FY, -29.72], VX = 211.95, SV = (FY - KY) / 4.52, SW = (FY - KY) / 2.768;
const dv = (o) => (o > KO ? TY + (TO - o) * (KY - TY) / (TO - KO) : KY + (KO - o) * SV), dw = (o) => (o > KO ? dv(o) : KY + (KO - o) * SW);
/** Steinbau: Oberkante der Mauer, Abdeckung, Flachdach */
const ST = 1.99, AB = 2.15, FD = 1.93;
const F1 = [1.3, 4.05, -1.9, 0.54], F2 = [4.9, 7.63, -1.8, 0.54], TUER = [8.45, 11.18, -2.05, 0.54], FEN = [[1.11, 2.45], [4.98, 6.2], [8.76, 10.0], [12.57, 13.92]], GIT = [[0.73, 1.6], [2.62, 3.5]];
/** Wandbilder, die sich aneinandersetzen lassen: Rand ringsum, damit in der Ferne nichts vom Nachbarbild hineinläuft */
const KB = 2.4, KH = 1.2, KR = 0.05;
const SCH = farbe('#a8b2c0').multiplyScalar(0.56), SCHW = farbe('#abb1b8').multiplyScalar(0.84), DACH = farbe('#a9acae').multiplyScalar(0.46), DHELL = farbe('#a9acae').multiplyScalar(0.92), RINNE = farbe('#a3a198'), DUNKEL = farbe('#494843'), WEISS = farbe('#e9e9e6'), STAHL = farbe('#8b9195'), ROHR = farbe('#8c9294');

export default {
  name: 'Hauptstraße 34', mitte: true,
  felder: { h34_st: [KB + 2 * KR, KH + 2 * KR, 130], h34_zi: [KB + 2 * KR, KH + 2 * KR, 130], h34_sf: [KB + 2 * KR, KH + 2 * KR, 110], h34_w1: [1.3, 1.57, 90], h34_w2: [1.3, 1.57, 90], h34_f1: [2.75, 2.44, 100], h34_f2: [2.73, 2.34, 100], h34_t: [2.73, 2.59, 100], h34_s: [5.25, 0.68, 120], h34_a1: [0.85, 1.02, 150], h34_a2: [0.85, 1.02, 150], h34_gi: [0.87, 0.6, 130], h34_pl: [3.7, 2.66, 75], h34_au: [0.6, 0.95, 120], h34_g: [1.3, 1.1, 70], h34_gt: [1.7, 2.1, 70], h34_r1: [0.9, 1.35, 70], h34_r2: [2.0, 1.35, 60], h34_r3: [0.75, 0.75, 70], h34_ht: [1.0, 2.1, 70], h34_x: [0.6, 1.0, 110] },
  malen(feld) {
    // ---- Mauerwerk: 9 Lagen auf 1,2 m, nahtlos ----
    const steine = (name, von, bis, farben, fuge) => feld(name, (p, b, h) => {
      const n = 9, t = KH / n; p.R(0, 0, b, h, fuge);
      for (let j = 0; j < n; j++) {
        const w = []; let l = 0; while (l < KB - 0.07) { const q = von + p.r() * (bis - von); w.push(q); l += q; } let x = p.r() * KB;
        for (const q0 of w) {
          const q = q0 * KB / l, f = farben[p.r() * farben.length | 0], z = Array.from({ length: 12 }, () => p.r()), g = 0.007;
          for (const dx of [-KB, 0, KB]) for (const dy of [-KH, 0, KH]) {
            const X = KR + x + dx, Y = KR + j * t + dy; if (X > b || X + q < 0 || Y > h || Y + t < 0) continue;
            p.V([[X + g + z[0] * 0.012, Y + g + z[1] * 0.01], [X + q - g, Y + g + z[2] * 0.012], [X + q - g - z[3] * 0.012, Y + t - g - z[4] * 0.008], [X + g, Y + t - g]], f);
            p.R(X + q * (0.1 + z[5] * 0.4), Y + t * (0.2 + z[6] * 0.3), q * 0.4, t * 0.3, z[7] < 0.5 ? 'rgba(255,248,226,0.13)' : 'rgba(24,20,14,0.13)'); p.R(X + q * z[8] * 0.6, Y + t * (0.45 + z[9] * 0.25), q * 0.3, t * 0.14, z[10] < 0.5 ? 'rgba(255,248,226,0.12)' : 'rgba(30,26,18,0.16)');
            p.R(X + 0.012, Y + g + 0.003, q - 0.026, 0.011, 'rgba(255,250,232,0.2)'); p.R(X + 0.01, Y + t - g - 0.016, q - 0.024, 0.014, 'rgba(18,14,8,0.2)'); if (z[11] > 0.7) p.R(X + q - 0.03, Y + 0.02, 0.018, t - 0.04, 'rgba(18,14,8,0.18)');
          }
          x += q; if (x > KB) x -= KB;
        }
      }
    });
    steine('h34_st', 0.15, 0.36, ['#918b7f', '#878175', '#9c9485', '#807f7c', '#a19889', '#8a8276', '#7b7974', '#958c79', '#8e8c86', '#8b806f', '#a39d90', '#818384', '#908979', '#837d6f'], '#625d54');
    steine('h34_zi', 0.17, 0.33, ['#b3aa90', '#bdb498', '#a99f86', '#b6ad93', '#c1b498', '#a39c88', '#b2a688', '#bab09a', '#ad9c7e', '#a6a8a1', '#bfb69c', '#b2a28a', '#b9ae92', '#aba28a'], '#7c7460');
    feld('h34_sf', (p, b, h) => {                                         // lange waagerechte Schieferplatten, 4 Reihen
      const n = 4, t = KH / n, l = 0.6; p.R(0, 0, b, h, '#5b6167');
      for (let j = 0; j < n; j++) for (let i = 0; i < KB / l; i++) {
        const c = 104 + p.r() * 8, z = Array.from({ length: 10 }, () => p.r());
        for (const dx of [-KB, 0, KB]) for (const dy of [-KH, 0, KH]) {
          const X = KR + i * l + (j % 2) * l / 2 + dx, Y = KR + j * t + dy; if (X > b || X + l < 0 || Y > h || Y + t < 0) continue;
          p.G(X, Y, l + 0.002, t, `rgb(${c - 9 | 0},${c - 4 | 0},${c + 3 | 0})`, `rgb(${c | 0},${c + 5 | 0},${c + 12 | 0})`, `rgb(${c + 4 | 0},${c + 9 | 0},${c + 15 | 0})`);
          for (let k = 0; k < 4; k++) p.R(X + z[k] * l * 0.6, Y + 0.02 + z[k + 4] * (t - 0.08), l * 0.35, 0.02 + z[8] * 0.03, k % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(10,14,18,0.06)');
          p.R(X, Y, 0.007, t, 'rgba(18,22,26,0.34)'); p.R(X, Y + t - 0.026, l, 0.01, 'rgba(255,255,255,0.09)'); p.R(X, Y + t - 0.016, l, 0.016, '#24282c');
        }
      }
    });

    // ---- Fenster im Schiefer: zwei Flügel, je drei Quersprossen ----
    const oben = (name, vorhang) => feld(name, (p, b, h) => {
      p.R(0, 0, b, h, '#d7d8d4'); p.R(0, h - 0.05, b, 0.05, '#c2c3bf');
      [[0.075, b / 2 - 0.125], [b / 2 + 0.05, b / 2 - 0.125]].forEach(([x, w], i) => {
        const y = 0.08, t = h - 0.17; p.R(x - 0.012, y - 0.012, w + 0.024, t + 0.024, '#8d908d'); p.G(x, y, w, t, '#39423f', '#59645f', '#49534f', '#333c39'); for (let k = 0; k < 26; k++) p.O(x + 0.04 + p.r() * (w - 0.08), y + 0.03 + p.r() * t * 0.6, 0.03 + p.r() * 0.05, 0.02 + p.r() * 0.04, ['rgba(40,54,40,0.5)', 'rgba(104,120,104,0.35)', 'rgba(150,162,158,0.3)'][k % 3], p.r() * 3);
        if (vorhang[i]) { p.R(x, y + (i ? t * 0.02 : t * 0.12), w, t * (i ? 0.52 : 0.88), 'rgba(196,204,200,0.62)'); for (let k = 0.02; k < w; k += 0.075) p.R(x + k, y + (i ? t * 0.02 : t * 0.12), 0.02, t * (i ? 0.52 : 0.88), 'rgba(140,150,148,0.45)'); }
        for (let k = 1; k < 4; k++) { p.R(x, y + t * k / 4 - 0.014, w, 0.028, '#e0e1dd'); p.R(x, y + t * k / 4 + 0.014, w, 0.006, 'rgba(60,64,62,0.5)'); }
      });
    });
    oben('h34_w1', [1, 1]); oben('h34_w2', [1, 0]);

    // ---- Schaufenster: Oberlichter, zwei Scheiben, unten Plakate mit Speisen ----
    const RA = '#dcdddb', essen = ['#d8772c', '#e9a043', '#b5432a', '#dcb46a', '#8f5a2b', '#c93a26', '#e8c56a', '#7d8f3c'];
    const scheibe = (p, x, y, w, t, hell) => { p.R(x - 0.014, y - 0.014, w + 0.028, t + 0.028, '#85898a'); p.G(x, y, w, t, '#3b423f', '#2b302e', '#232726', '#1d2120'); for (const [a, e, u, q, f] of hell) p.V([[x + w * a, y + t * u], [x + w * e, y + t * (u + 0.03)], [x + w * e, y + t * (q - 0.02)], [x + w * a, y + t * q]], f); };
    const oberlicht = (p, x, w) => { p.R(x - 0.012, 0.05, w + 0.024, 0.36, '#85898a'); p.G(x, 0.062, w, 0.335, '#1f2423', '#39413f'); p.V([[x + w * 0.45, 0.062], [x + w, 0.062], [x + w, 0.25], [x + w * 0.62, 0.397], [x, 0.397], [x, 0.34]], 'rgba(208,214,212,0.5)'); };
    const plakate = (p, x, y, w, t, reihen, kopf) => {
      const h = t / reihen; for (let j = 0; j < reihen; j++) {
        const Y = y + j * h; p.R(x, Y, w, h - 0.02, j % 2 ? '#d5dadd' : '#e3e5e2'); p.R(x, Y, w, Math.min(0.075, h * 0.3), kopf[j % kopf.length]); const n = Math.max(2, Math.round(w / 0.24)), c = w / n;
        for (let i = 0; i < n; i++) { const cx = x + (i + 0.5) * c, cy = Y + h * 0.6, f = essen[p.r() * essen.length | 0]; p.R(x + i * c + 0.012, Y + h * 0.32, c - 0.024, h * 0.6, j % 2 ? '#c4452a' : '#f0eee6'); p.O(cx, cy, c * 0.36, h * 0.22, '#ece7db'); p.O(cx, cy, c * 0.29, h * 0.17, f); p.O(cx - c * 0.08, cy - h * 0.04, c * 0.12, h * 0.07, essen[p.r() * essen.length | 0]); p.O(cx + c * 0.1, cy + h * 0.03, c * 0.1, h * 0.06, '#6f8a38'); }
      }
    };
    feld('h34_f1', (p, b, h) => {
      p.R(0, 0, b, h, RA); const m = 1.44; oberlicht(p, 0.07, m - 0.115); oberlicht(p, m + 0.045, b - m - 0.115); p.R(0, 0.42, b, 0.1, '#e6e7e5');
      scheibe(p, 0.07, 0.55, m - 0.115, h - 0.62, [[0.18, 0.62, 0, 0.55, 'rgba(178,184,184,0.55)'], [0.7, 1, 0.05, 0.4, 'rgba(120,128,126,0.4)']]); scheibe(p, m + 0.045, 0.55, b - m - 0.115, h - 0.62, [[0, 0.34, 0.02, 0.5, 'rgba(158,166,164,0.5)'], [0.62, 0.9, 0.1, 0.36, 'rgba(86,94,92,0.5)']]);
      p.O(0.62, 1.52, 0.24, 0.2, '#2a2f2c'); p.O(0.86, 1.38, 0.07, 0.05, '#c5476a'); p.O(0.5, 1.4, 0.06, 0.05, '#a83c5a'); p.O(1.95, 1.56, 0.2, 0.12, '#59702f');
      plakate(p, 0.07, 1.62, m - 0.115, 0.75, 3, ['#d9c437', '#dcb93a', '#cf4a26']); plakate(p, m + 0.045, 1.62, b - m - 0.115, 0.75, 3, ['#cdbf3c', '#e0c04a', '#c9431f']); p.R(0, h - 0.06, b, 0.06, '#e9eae8');
    });
    feld('h34_f2', (p, b, h) => {
      p.R(0, 0, b, h, RA); const m = 1.47; oberlicht(p, 0.07, m - 0.115); oberlicht(p, m + 0.045, b - m - 0.115); p.R(m + 0.3, 0.13, 0.55, 0.2, '#a83c30'); p.R(m + 0.36, 0.17, 0.16, 0.12, '#e3dccb'); p.R(m + 0.6, 0.17, 0.16, 0.12, '#e3dccb'); p.R(0, 0.42, b, 0.1, '#e6e7e5');
      scheibe(p, 0.07, 0.55, m - 0.115, h - 0.62, [[0.02, 0.3, 0, 0.72, 'rgba(120,128,126,0.42)'], [0.36, 0.98, 0.1, 0.5, 'rgba(14,16,16,0.5)']]); scheibe(p, m + 0.045, 0.55, b - m - 0.115, h - 0.62, [[0.1, 0.8, 0.5, 0.62, 'rgba(112,118,114,0.35)'], [0.86, 1, 0, 0.7, 'rgba(12,14,14,0.6)']]); p.R(0.98, 0.98, 0.2, 0.2, '#8c8d5a'); p.R(1.0, 1.02, 0.16, 0.05, '#c9c7a0');
      plakate(p, 0.07, 1.72, m - 0.115, 0.55, 2, ['#5d79a8', '#c9762c']); for (let i = 0; i < 6; i++) { const x = m + 0.12 + i * 0.19; p.V([[x, 2.27], [x + 0.02, 1.9 + p.r() * 0.12], [x + 0.13, 1.84 + p.r() * 0.12], [x + 0.17, 2.27]], essen[i % 3 === 1 ? 5 : i % 3]); p.O(x + 0.08, 2.08, 0.04, 0.08, '#efc36a'); } p.R(0, h - 0.06, b, 0.06, '#e9eae8');
    });
    feld('h34_t', (p, b, h) => {                                          // links feste Scheibe, rechts steht die Tür offen
      p.R(0, 0, b, h, RA); const m = 1.5; oberlicht(p, 0.08, m - 0.13); oberlicht(p, m + 0.06, b - m - 0.13); p.R(0, 0.42, b, 0.13, '#e8e9e7');
      scheibe(p, 0.08, 0.6, m - 0.13, h - 0.67, [[0.16, 0.98, 0, 0.32, 'rgba(176,180,176,0.6)'], [0, 0.16, 0, 0.9, 'rgba(70,78,74,0.5)']]); p.V([[0.36, 1.42], [0.9, 1.05], [1.45, 0.96], [1.45, 1.7], [0.3, 1.75]], '#26382f'); p.O(0.95, 1.62, 0.52, 0.2, '#15191a'); p.O(0.95, 1.55, 0.44, 0.1, 'rgba(150,170,180,0.35)'); p.R(1.02, 1.6, 0.4, 0.12, '#d97a62');
      p.R(0.86, 1.86, 0.57, 0.56, '#e3b23c'); for (let i = 0; i < 26; i++) p.O(0.89 + p.r() * 0.51, 1.9 + p.r() * 0.48, 0.04 + p.r() * 0.05, 0.03 + p.r() * 0.05, essen[p.r() * essen.length | 0], p.r() * 3); p.R(0.86, 1.86, 0.57, 0.07, '#cf4a2c'); p.V([[0.7, 1.75], [0.8, 1.73], [0.72, 2.46], [0.62, 2.46]], '#d8622c'); p.R(0.08, h - 0.17, m - 0.13, 0.1, '#e4e5e2');
      p.R(m + 0.02, 0.55, b - m - 0.02, h - 0.55, '#0f0c0d'); p.G(m + 0.13, 0.57, b - m - 0.2, h - 0.57, '#141112', '#1f1718', '#1b1113', '#2a1b1a'); p.R(m - 0.05, 0.55, 0.13, h - 0.55, '#e0e1df'); p.R(m + 0.08, 0.6, 0.045, h - 0.65, '#a9acab'); p.R(m + 0.25, 1.3, 0.5, 0.04, 'rgba(120,80,60,0.35)'); p.R(m + 0.3, 1.62, 0.7, 0.62, 'rgba(70,40,34,0.5)'); p.R(b - 0.05, 0.55, 0.05, h - 0.55, '#d3d4d2');
    });

    // ---- Schilder ----
    const SKRIPT = 'italic 700 {}px "Brush Script MT", "Segoe Script", "Lucida Handwriting", Georgia, serif', FETT = '800 {}px Arial, Helvetica, sans-serif';
    const hazal = (p, x, y, hoch, breit, rand = '#f7e3b0') => { for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1.4]]) p.T('Hazal', x + a * hoch * 0.05, y + e * hoch * 0.05, hoch, breit, rand, SKRIPT); p.T('Hazal', x, y, hoch, breit, '#151314', SKRIPT); };
    feld('h34_s', (p, b, h) => {
      p.G(0, 0, b, h, '#e9541f', '#e8752a', '#d93d1c', '#bf2a18'); p.V([[0, 0], [1.1, 0], [0.7, h], [0, h]], 'rgba(178,30,22,0.75)'); p.O(1.55, 0.34, 0.78, 0.3, '#f2b61e'); p.O(1.5, 0.27, 0.6, 0.18, '#f7cf4a'); p.O(1.9, 0.44, 0.35, 0.13, '#e89a1c'); hazal(p, 1.42, 0.35, 0.36, 1.5);
      p.O(4.42, 0.16, 0.2, 0.1, '#1a1716'); p.R(4.3, 0.06, 0.24, 0.12, '#1a1716'); p.O(4.42, 0.31, 0.12, 0.1, '#e8b58c'); p.T('GRILL & PIZZERIA', 3.72, 0.49, 0.17, 2.5, '#f6f3ec', FETT); p.R(0, h - 0.035, b, 0.035, '#a3221a'); p.R(0, 0, b, 0.02, '#f0a35c');
    });
    const kopf = (p, b, h, wort) => { p.G(0, 0, b, h, '#d8382a', '#e2572c'); hazal(p, b / 2, 0.14, 0.17, b * 0.82, '#e8705a'); p.G(0, 0.25, b, 0.09, '#f0a02c', '#e8792a'); p.T('Grill & Pizzeria', b / 2, 0.295, 0.05, b * 0.62, '#fbf1d8', '700 {}px Arial, Helvetica, sans-serif'); p.G(0, 0.34, b, h - 0.44, '#1d1412', '#2c1812', '#1a100e'); p.R(0, h - 0.1, b, 0.1, '#d02a2a'); p.T(wort, b / 2, h - 0.048, 0.055, b * 0.72, '#f5efe6', FETT); };
    feld('h34_a1', (p, b, h) => {                                         // Döner im Fladenbrot, Flammen
      kopf(p, b, h, 'DÖNER · PIZZA'); for (let i = 0; i < 9; i++) { const x = 0.05 + p.r() * 0.36, y = 0.88 - p.r() * 0.1; p.V([[x - 0.05, y], [x - 0.02, y - 0.14 - p.r() * 0.16], [x + 0.05, y]], ['#e8611e', '#f29a2a', '#f5c14a'][i % 3]); }
      p.O(0.5, 0.56, 0.27, 0.15, '#e9b45c'); p.O(0.5, 0.52, 0.24, 0.1, '#f3cf86'); p.O(0.52, 0.67, 0.24, 0.13, '#c46a2c'); for (let i = 0; i < 26; i++) p.O(0.32 + p.r() * 0.38, 0.58 + p.r() * 0.18, 0.02 + p.r() * 0.04, 0.012 + p.r() * 0.025, ['#8d4a22', '#d98a3c', '#6f8a38', '#c93a26', '#efe3c8'][i % 5], p.r() * 3); p.V([[0.3, 0.7], [0.74, 0.7], [0.62, 0.91], [0.4, 0.91]], '#e8a23c'); p.V([[0.62, 0.72], [0.76, 0.68], [0.66, 0.91], [0.6, 0.91]], '#c8622a');
    });
    feld('h34_a2', (p, b, h) => {                                         // belegtes Fladenbrot
      kopf(p, b, h, 'GRILL · PIZZERIA'); p.O(0.43, 0.6, 0.36, 0.12, '#d9914a'); p.O(0.42, 0.57, 0.33, 0.08, '#eab46a'); for (let i = 0; i < 24; i++) p.O(0.12 + p.r() * 0.62, 0.66 + p.r() * 0.07, 0.03 + p.r() * 0.03, 0.016 + p.r() * 0.02, ['#7d9a3a', '#c93a26', '#efe3c8', '#8d4a22'][i % 4], p.r() * 3); p.O(0.43, 0.76, 0.35, 0.09, '#c97c38'); p.O(0.42, 0.78, 0.31, 0.05, '#df9c52');
    });
    feld('h34_gi', (p, b, h) => {                                         // kleines Fenster mit Rautengitter
      p.R(0, 0, b, h, '#dcdcd8'); p.G(0.05, 0.05, b - 0.17, h - 0.12, '#1d2020', '#2f3432', '#262a28'); p.R(b - 0.12, 0.03, 0.12, h - 0.06, '#c9c9c4'); p.V([[0.05, 0.05], [0.34, 0.05], [0.12, h - 0.07], [0.05, h - 0.07]], 'rgba(120,132,128,0.25)');
      const D = '#26262a'; for (let i = -3; i < 7; i++) { p.L([[i * 0.17, 0], [i * 0.17 + 0.45, h - 0.04]], 0.013, D); p.L([[i * 0.17 + 0.45, 0], [i * 0.17, h - 0.04]], 0.013, D); } p.R(0, h - 0.04, b, 0.04, '#e6e6e2');
    });
    feld('h34_pl', (p, b, h) => {                                         // Plakat: links Foto, rechts rot mit weißer Schrift (nur Zeilen)
      p.R(0, 0, b, h, '#c4252b'); p.G(0, 0, 1.45, h, '#cfd3d2', '#a9a398', '#6d5f52', '#3d342f'); p.O(0.8, 1.02, 0.27, 0.34, '#c99a7c'); p.O(0.8, 0.84, 0.3, 0.24, '#3b2c24'); p.V([[0.25, 2.3], [0.42, 1.5], [0.72, 1.33], [0.95, 1.33], [1.22, 1.52], [1.4, 2.3]], '#4c5a6b'); p.R(0, 2.3, 1.45, h - 2.3, '#8a7a66'); p.G(1.4, 0, 0.12, h, '#d8464a', '#c4252b');
      const z = (x, y, w, t, f = 'rgba(255,255,255,0.88)') => { let q = x; while (q < x + w) { const l = 0.08 + p.r() * 0.22; p.R(q, y, Math.min(l, x + w - q), t, f); q += l + 0.05; } }; z(1.75, 0.42, 1.55, 0.1); z(1.75, 0.6, 1.3, 0.1); z(1.75, 0.78, 1.45, 0.1); z(1.75, 1.42, 0.9, 0.035); z(1.75, 1.5, 0.8, 0.035); p.O(2.55, 1.86, 0.2, 0.12, '#f2efec'); p.O(2.55, 1.86, 0.13, 0.07, '#c4252b'); z(1.75, 2.36, 1.6, 0.025, 'rgba(255,255,255,0.6)'); z(1.75, 2.42, 1.4, 0.025, 'rgba(255,255,255,0.6)'); p.R(0, 1.33, b, 0.006, 'rgba(60,10,10,0.35)');
    });
    feld('h34_au', (p, b, h) => {                                         // Aufsteller: grüner Kopf, Preistafel
      p.R(0, 0, b, h, '#c8452e'); p.G(0, 0, b, 0.24, '#1c4a30', '#275c3c'); p.O(b / 2, 0.12, 0.15, 0.075, '#e8ebe8'); p.O(b / 2, 0.12, 0.12, 0.05, '#7f9c8a'); p.R(0.04, 0.27, b - 0.08, h - 0.32, '#e9e7e1'); for (let j = 0; j < 7; j++) { p.R(0.06, 0.3 + j * 0.09, 0.09, 0.06, essen[j % essen.length]); p.R(0.18, 0.31 + j * 0.09, 0.26, 0.02, '#4a5f8f'); p.R(0.18, 0.34 + j * 0.09, 0.2, 0.014, '#9aa0a6'); p.R(0.47, 0.31 + j * 0.09, 0.07, 0.03, '#c8452e'); }
    });
    feld('h34_g', (p, b, h) => p.fenster(0, 0, b, h, { f: '#e6e6e2', d: 0.075, fl: 2, glas: ['#6d7a81', '#343c40'], stoff: 'halb' }));
    feld('h34_r1', (p, b, h) => p.fenster(0, 0, b, h, { f: '#e6e6e2', d: 0.075, glas: ['#66737a', '#343c40'], stoff: 'halb' })); feld('h34_r2', (p, b, h) => p.fenster(0, 0, b, h, { f: '#e6e6e2', d: 0.075, fl: 3, glas: ['#66737a', '#343c40'], stoff: 'halb' })); feld('h34_r3', (p, b, h) => p.fenster(0, 0, b, h, { f: '#e6e6e2', d: 0.075, glas: ['#a9b3b5', '#8b9698'] }));
    feld('h34_ht', (p, b, h) => { p.R(0, 0, b, h, '#d9dad6'); p.R(0.07, 0.07, b - 0.14, h - 0.09, '#8f9698'); p.R(0.09, 0.09, b - 0.18, h - 0.12, '#cdd0cd'); p.glas(0.2, 0.22, b - 0.4, 0.75, '#5f6b70', '#343c40'); p.R(0.2, 1.15, b - 0.4, 0.7, '#c2c5c2'); p.R(0.14, 1.03, 0.04, 0.14, '#6f7577'); });
    feld('h34_gt', (p, b, h) => p.fenster(0, 0, b, h, { f: '#e6e6e2', d: 0.08, fl: 2, glas: ['#6d7a81', '#2f363a'], stoff: 'store', hoch: 0.7 }));
    feld('h34_x', (p, b, h) => {                                          // Halteverbot und Taxi
      p.R(0, 0, b, h, '#cfd3d4'); p.R(0.015, 0.015, b - 0.03, 0.55, '#2352a0'); p.O(b / 2, 0.29, 0.225, 0.225, '#c9302c'); p.O(b / 2, 0.29, 0.18, 0.18, '#2c5fb4'); p.V([[0.15, 0.17], [0.19, 0.13], [0.45, 0.41], [0.41, 0.45]], '#c9302c'); p.R(0.015, 0.6, b - 0.03, 0.2, '#2352a0'); p.T('TAXI', b / 2, 0.7, 0.13, 0.42, '#f2f4f7', FETT); p.R(0.015, 0.83, b - 0.03, 0.155, '#f2f3f2'); p.R(0.08, 0.87, 0.44, 0.022, '#3a3d40'); p.R(0.13, 0.92, 0.34, 0.022, '#3a3d40');
    });
  },
  umbauen(haeuser, gauben) {                                               // dasselbe amtliche Haus wie die Villa: much-haus32.js hat es vorher schon angefasst
    const b = finde(haeuser, 'AL1000Tciv'); if (!b) return false; ohneGaube(gauben, b);
    begraben(b, (q) => q.every(([x, z]) => z < -35.1 && x < 211.6) || q.every(([x, z]) => z < -36.7 && x > 211.4 && x < 212) || q.every(([x]) => x < 196.8) || q.every(([x, z]) => z > -24.9 && x < 211.7) || q.every(([x, z]) => z > -25.5 && x > 211.6 && x < 211.75) || q.every(([x, z]) => x > 211.8 && x < 212 && z < -32.8));
    b.r = b.r.filter((p) => !p.some((v, i) => i % 3 === 0 && v < 205));
    const flach = b.g[1].length + 1, weit = (k) => Math.max(...k.slice(1).filter((_, i) => i % 2 === 0)), quer = (y, ...p) => [y, ...p.flat()]; if (!b.k) b.k = [];
    b.k = b.k.filter((k) => !(k.length === flach && k[0] < 4.3) && !(weit(k) < 213 && k[0] < 8.8));
    b.k.push(quer(FD, xz(V, 0, 0), xz(V, V.l, 0), W.a, S.a), quer(4.45, xz(S, -0.44, 0), W.a, W.b, R.b, [211.8, -30]));
    for (const [y, o] of [[5.3, 0.1], [6.2, -1.4], [7.1, -2.5], [8.0, -3.6], [8.9, -4.7]]) { const ow = o > KO ? o : KO + (o - KO) * SV / SW; b.k.push(quer(y, ecke(S, o, W, ow), ecke(W, ow, R, o), xz(R, 15 - o * 0.2, o), xz(S, -0.4 + o * 0.2, o))); }
    return b;
  },
  bauen(B, H) {
    const { K, r, neg } = B, T = teile(B), G = garten(B), UN = B.RUNTER, k = (Q, s0, s1, y0, y1, o1, c, o0 = 0) => B.kasten(Q, s0, s1, y0, y1, o0, o1, c), f3 = (p, y) => [p[0], y, p[1]];
    /** Wand aus einem Bild, das sich wiederholt: jede Reihe ein Stück versetzt, damit man die Wiederholung nicht sieht */
    const kachel = (Q, bild, s0, s1, y0, y1, { loch = [], o = 0, col = B.EINS, vs = 0, vy = 0, grund = null } = {}) => {
      const teilen = (a, e, m, v, mehr) => [...new Set([a, e, ...mehr, ...Array.from({ length: Math.ceil((e - a) / m) + 2 }, (_, i) => (Math.floor((a - v) / m) + i) * m + v)].filter((q) => q >= a && q <= e).map((q) => +q.toFixed(4)))].sort((p, q) => p - q), a0 = KR / (KB + 2 * KR), b0 = KR / (KH + 2 * KR), Y = teilen(y0, y1, KH, vy, loch.flatMap((l) => [l[2], l[3]]));
      for (let j = 0; j + 1 < Y.length; j++) {
        const u = Y[j], t = Y[j + 1], my = (u + t) / 2, z = Math.floor((my - vy) / KH), cy = z * KH + vy, v = vs + (((z % 3) + 3) % 3) * 0.83, X = teilen(s0, s1, KB, v, loch.flatMap((l) => [l[0], l[1]]));
        for (let i = 0; i + 1 < X.length; i++) { const a = X[i], e = X[i + 1], m = (a + e) / 2; if (e - a < 1e-3 || loch.some((l) => m > l[0] && m < l[1] && my > l[2] && my < l[3])) continue; const cs = Math.floor((m - v) / KB) * KB + v, U = (s, y) => B.uv(bild, a0 + (1 - 2 * a0) * (s - cs) / KB, b0 + (1 - 2 * b0) * (1 - (y - cy) / KH)); B.S.bild.quad(Q.E(a, u, o), Q.E(e, u, o), Q.E(e, t, o), Q.E(a, t, o), Q.n, col, U(a, u), U(e, u), U(e, t), U(a, t)); }
      }
      if (grund) B.flaeche('K', Q, B.eck(s0, s1, y0, y1), { loch: loch.map((l) => B.eck(...l)), o: o - 0.03, col: grund }); B.hart(Q.E(s0, y0, o), Q.E(s1, y0, o), Q.E(s1, y1, o), Q.E(s0, y1, o));
    };
    const GS = farbe('#7d7565'), GZ = farbe('#998f74'), GF = farbe('#50565c'), STEIN = ['#918b7f', '#878175', '#9c9485', '#807f7c', '#a19889', '#8a8276', '#958c79', '#8e8c86'];

    // ======================= Steinfront =======================
    kachel(V, 'h34_st', 0, V.l, -3.6, ST, { loch: [F1, F2, TUER], grund: GS }); kachel(VW, 'h34_st', 0, VW.l, -3.4, ST, { vs: 1.1, grund: GS });
    const lai = farbe('#8a8270'), bank = { col: farbe('#e3e4e1'), vor: 0.09, dick: 0.07, ueber: 0.02 };
    B.oeffnung(V, { q: F1, bild: 'h34_f1', tief: 0.25, col: lai, bank }, 0, lai); B.oeffnung(V, { q: F2, bild: 'h34_f2', tief: 0.25, col: lai, bank }, 0, lai); B.oeffnung(V, { q: TUER, bild: 'h34_t', tief: 0.25, col: lai, boden: farbe('#4c4a46') }, 0, lai);
    for (const [a, e] of [F1, F2, TUER]) { const n = Math.round((e - a + 0.24) / 0.085), d = (e - a + 0.24) / n; k(V, a - 0.12, e + 0.12, 0.54, 0.81, 0.008, farbe('#5f584a')); for (let i = 0; i < n; i++) { const s = a - 0.12 + i * d; k(V, s + 0.006, s + d - 0.006, 0.55, 0.8 - r() * 0.012, 0.018 + r() * 0.008, dunkler(farbe(STEIN[r() * 8 | 0]), 0.95 + r() * 0.15)); } }
    // dunkle Abdeckung, Flachdach mit Büschen
    k(V, 0, V.l + 0.05, ST, AB, 0.05, DUNKEL, -0.28); k(VW, -0.05, VW.l, ST, AB, 0.05, DUNKEL, -0.28); k(VW, VW.l - 0.1, VW.l + 0.03, 1.46, ST, 0.045, DUNKEL, -0.02); for (let s = 2; s < V.l; s += 2) k(V, s, s + 0.012, ST + 0.005, AB + 0.004, 0.054, farbe('#33322f'));
    B.platte('beton', [xz(V, 0, -0.1), xz(V, V.l, -0.1), W.a, xz(S, -0.44, 0)], FD, B.AUF, farbe('#6b6b69'), true);
    for (const [s, o, a, h, hex] of [[5.75, 0.8, 0.62, 0.5, '#6b7044'], [6.45, 0.9, 0.4, 0.34, '#7f7a46'], [2.9, 0.75, 0.35, 0.18, '#62743f'], [10.6, 0.85, 0.36, 0.17, '#6a7a42']]) { const c = S.E(s, FD + h * 0.8, o); B.strauch(...c, a, h, a * 0.75, hex, { g: 0.1, dichte: 95, unten: -0.85, kern: false }); K.box(c[0], FD, c[2], a * 1.3, 0.14, 0.3, S.t[0], S.t[2], farbe('#5d5449')); }

    // ======================= Schilder =======================
    k(V, 3.5, 8.75, 1.02, 1.7, 0.24, farbe('#9ba0a2'), 0.05); B.tafel(V, 'h34_s', 3.52, 8.73, 1.035, 1.685, 0.246); for (const s of [3.52, 8.73]) k(V, s - 0.03, s + 0.03, 1.0, 1.72, 0.252, farbe('#a9aeb0'), 0.05); k(V, 3.5, 8.75, 1.0, 1.03, 0.25, farbe('#8b9092'), 0.05); for (const s of [4.2, 6.1, 8.0]) k(V, s, s + 0.05, 1.2, 1.5, 0.05, farbe('#6c7072'));
    const ausleger = (s, y0, y1, bild) => { const a = 0.075, x = B.wand(xz(V, s + a, 0.9), xz(V, s + a, 0.05)), y = B.wand(xz(V, s - a, 0.05), xz(V, s - a, 0.9)); k(V, s - a + 0.004, s + a - 0.004, y0, y1, 0.9, farbe('#b9bdbf'), 0.05); for (const q of [x, y]) { B.tafel(q, bild, 0.015, q.l - 0.015, y0 + 0.012, y1 - 0.012, 0.004); } for (const h of [y0, y1]) k(V, s - a - 0.012, s + a + 0.012, h - 0.015, h + 0.015, 0.915, farbe('#a6abad'), 0.04); k(V, s - a - 0.014, s + a + 0.014, y0, y1, 0.92, farbe('#a6abad'), 0.885); for (const h of [y0 + 0.2, y1 - 0.2]) k(V, s - 0.03, s + 0.03, h - 0.03, h + 0.03, 0.06, farbe('#5d6163'), -0.02); K._ring([xz(V, s - a, 0.05), xz(V, s + a, 0.05), xz(V, s + a, 0.9), xz(V, s - a, 0.9)], y0, y1, 0.8); };
    ausleger(15.5, 0.78, 1.8, 'h34_a1'); ausleger(0.95, 0.83, 1.85, 'h34_a2');

    // ======================= Schiefergeschoss =======================
    const fe = FEN.map(([a, e], i) => [a, e, 2.3, 3.87]); kachel(S, 'h34_sf', -0.44, S.l, FD - 0.1, 4.42, { loch: fe, vy: 0.27, grund: GF });
    fe.forEach((q, i) => { B.oeffnung(S, { q, bild: i % 2 ? 'h34_w2' : 'h34_w1', tief: 0.21, col: farbe('#5a6360'), bank: { col: farbe('#7c8284'), vor: 0.03, dick: 0.03, ueber: 0.02 } }, 0, SCH); });
    B.mauer('schiefer', W, [0, W.l + 0.02, 1.46, 4.42], SCHW, [], { uv: (s, y) => [s / 1.5, y / 1.24] }); k(W, -0.012, 0.03, 1.5, 4.4, 0.012, dunkler(SCHW, 0.42), -0.03);
    k(W, 0, W.l + 0.03, 1.4, 1.46, 0.09, farbe('#9a9c99')); K.quad(W.E(0, 1.46, 0.09), W.E(W.l + 0.03, 1.46, 0.09), W.E(W.l + 0.03, 1.52, 0.0), W.E(0, 1.52, 0.0), [W.n[0] * 0.55, 0.83, W.n[2] * 0.55], farbe('#a6a8a5')); K.quad(W.E(0, 1.398, 0), W.E(W.l + 0.03, 1.398, 0), W.E(W.l + 0.03, 1.398, 0.09), W.E(0, 1.398, 0.09), UN, farbe('#7d7f7c'));
    const gi = GIT.map(([a, e]) => [a, e, -0.6, 0.0]); kachel(W, 'h34_zi', 0, W.l, -3.4, 1.42, { loch: gi, vy: 0.4, grund: GZ, col: farbe('#ffffff').multiplyScalar(1.3) }); for (const q of gi) B.oeffnung(W, { q, bild: 'h34_gi', tief: 0.07, col: farbe('#d4d4cf'), bank: { col: farbe('#dfdfda'), vor: 0.05, dick: 0.05, ueber: 0.03 } }, 0, GZ);
    for (const s of [3.44, 3.64]) { k(W, s, s + 0.15, 0.92, 1.06, 0.012, farbe('#a07c46')); k(W, s + 0.03, s + 0.12, 0.945, 1.035, 0.016, farbe('#4a3a22')); } k(W, -0.02, 0.012, -3.4, 1.46, 0.006, farbe('#4f493c'), -0.03);
    // Rückwand: oben Schiefer (Fensterlagen aus dem 3D-Modell des Landes), unten heller Putz, Türen unter dem Vordach geraten
    { const f = (a, e, u, h, bild) => T.f(a, e, u, h, bild, { tief: 0.12, col: farbe('#5a6360'), bank: farbe('#7c8284'), vor: 0.03 }), PU = farbe('#d6d4cc'), e = B.wand([211.67, -24.36], [211.69, -25.37]); B.mauer('schiefer', R, [0, R.l, 1.46, 4.42], SCHW, [f(0.95, 1.85, 2.0, 3.35, 'h34_r1'), f(2.35, 3.25, 2.0, 3.35, 'h34_r1'), f(7.4, 9.4, 2.0, 3.35, 'h34_r2'), f(9.8, 10.55, 2.6, 3.35, 'h34_r3'), f(11.1, 11.85, 2.6, 3.35, 'h34_r3'), f(13.3, 14.2, 2.0, 3.35, 'h34_r1')], { uv: (s, y) => [s / 1.5, y / 1.24] });
      B.mauer('putz', R, [0, R.l, -3.6, 1.46], PU, [T.f(1.6, 2.6, -2.5, -0.4, 'h34_ht', { tief: 0.12 }), T.f(4.9, 6.9, -1.55, -0.4, 'h34_r2', { tief: 0.1, bank: farbe('#a9adac') }), T.f(8.7, 9.7, -2.6, -0.4, 'h34_ht', { tief: 0.12 }), T.f(11.6, 12.9, -1.55, -0.4, 'h34_g', { tief: 0.1, bank: farbe('#a9adac') })]); k(R, 0, R.l, 1.4, 1.46, 0.07, farbe('#9a9c99')); B.mauer('schiefer', e, [0, e.l, 1.46, 5.4], SCHW); B.mauer('putz', e, [0, e.l, -3.6, 1.46], PU); }
    // weiße Seitenwand der Villa neben dem Schiefer, mit ihrem Regenrohr
    { const w = B.wand([211.93, -36.79], [211.863, -33.6]); B.mauer('putz', w, [0, w.l, 1.85, 5.43], WEISS, [], { o: 0.006 }); k(w, 0, 0.32, 2.1, 5.42, 0.03, farbe('#e2e2de')); }
    K.stange(S.E(0.86, 4.55, 0.45), S.E(0.86, 5.6, 0.45), 0.05, farbe('#dfe0dd'), { n: 9 }); B.rohr([S.E(0.36, 4.42, 0.42), S.E(0.36, 4.3, 0.42), S.E(0.4, 4.0, 0.1), S.E(0.4, 3.88, 0.1), S.E(0.4, 2.0, 0.1)], 0.045, ROHR, S.t); for (const y of [3.6, 2.6]) k(S, 0.34, 0.46, y, y + 0.03, 0.14, dunkler(ROHR, 0.85));

    // ======================= Gesims, Rinne, Dach =======================
    const GES = [[0, 4.36], [0.05, 4.36], [0.1, 4.4], [0.2, 4.41], [0.28, 4.46], [0.3, 4.5], [0, 4.5]];
    for (const [Q, a, e] of [[S, -0.44, S.l + 0.3], [W, -0.3, W.l + 0.3], [R, -0.3, 15.0]]) { B.profil(Q, a, e, GES, dunkler(RINNE, 0.92)); const g0 = Q === S ? a : a - 0.12, g1 = Q === R ? e : e + 0.12; B.rinne(Q.E(g0, 4.53, 0.42), Q.E(g1, 4.53, 0.42), 0.105, RINNE); K._ring([xz(Q, a, 0), xz(Q, e, 0), xz(Q, e, 0.52), xz(Q, a, 0.52)], 4.36, 4.55, 0.8); }
    const E1 = f3(ecke(S, TO, W, TO), TY), E2 = f3(ecke(W, TO, R, TO), TY), K1 = f3(ecke(S, KO, W, KO), KY), K2 = f3(ecke(W, KO, R, KO), KY), an = (Q, x, o, y) => { const s = (x - Q.a[0] - Q.n[0] * o) / Q.t[0]; return Q.E(s, y, o); }, TR = [3.3, 7.3], TB = -1.2;
    const dach = (p, c = DACH) => B.schraege('schiefer', p, c, { tief: 0.06 }), hell = DHELL, qo = KO - (6.6 - KY) / SV;
    dach([an(S, VX, TO, TY), E1, K1, an(S, VX, KO, KY)]); dach([an(S, VX, KO, KY), K1, P0, P1, an(S, VX, qo, 6.6)]); dach([E1, E2, K2, K1], hell); dach([K1, K2, P0], hell);
    dach([E2, R.E(TR[0], TY, TO), R.E(TR[0], KY, KO), K2]); dach([R.E(TR[1], TY, TO), an(R, VX, TO, TY), an(R, VX, KO, KY), R.E(TR[1], KY, KO)]); const gipfel = (s) => { const o = R.lage(P0[0] + (P1[0] - P0[0]) * (s - 3.15) / 14.1, P0[2] + (P1[2] - P0[2]) * (s - 3.15) / 14.1)[1]; return R.E(s, FY, o); };
    dach([K2, R.E(TR[0], KY, KO), gipfel(TR[0]), P0]); dach([R.E(TR[0], dv(TB), TB), R.E(TR[1], dv(TB), TB), gipfel(TR[1]), gipfel(TR[0])]); dach([R.E(TR[1], KY, KO), an(R, VX, KO, KY), an(R, VX, qo, 6.6), P1, gipfel(TR[1])]);
    // Grate mit den hellen Kanten der Schieferreihen, First, Schneehaken
    const GR = farbe('#6f7478'), LI = farbe('#9aa0a4'), linie = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), grat = (p, n) => { for (let i = 0; i + 1 < p.length; i++) { K.balken(p[i], p[i + 1], 0.1, 0.05, GR); for (let j = 0; j < n[i]; j++) { const c = linie(p[i], p[i + 1], (j + 0.5) / n[i]), z = p[0] === E1 ? 1 : -1, y = i ? SW : (KY - TY) / (TO - KO), q = 0.34, d = 0.13, m = [c[0] + W.t[0] * z * q + W.n[0] * d, c[1] - y * d + 0.03, c[2] + W.t[2] * z * q + W.n[2] * d]; K.balken([c[0], c[1] + 0.035, c[2]], m, 0.03, 0.03, dunkler(LI, 0.85 + r() * 0.3)); } } };
    grat([E1, K1, P0], [7, 24]); grat([E2, K2, P0], [7, 24]); K.balken([P0[0] - 0.05, FY + 0.01, P0[2]], [P1[0], FY + 0.01, P1[2]], 0.2, 0.05, GR);
    for (let i = 0; i < 14; i++) { const s = 1.5 + r() * 12.5, o = -1.7 - r() * 2.6; if (o < -(15.4 - s) * 1.2) continue; K.balken(S.E(s, dv(o) + 0.03, o), S.E(s, dv(o + 0.22) + 0.07, o + 0.22), 0.02, 0.02, LI); } for (const [s, o] of [[4.6, -2.2], [6.6, -1.9], [5.2, -2.9], [8.1, -1.6], [3.2, -1.7]]) K.balken(W.E(s, dw(o) + 0.03, o), W.E(s, dw(o + 0.18) + 0.07, o + 0.18), 0.02, 0.02, LI);
    // kleine Dreiecksgauben
    const spitz = (Q, s, y, st, col) => {
      const o = -1.42, v = -1.3, hb = 0.95, hh = 0.74, yf = y(o) + hh, ob = KO - (yf - KY) / st, VO = Q.E(s, yf, v), HI = Q.E(s, yf, ob);
      for (const z of [-1, 1]) { const a = Q.E(s + z * hb, y(v) - 0.01, v); B.schraege('schiefer', [a, VO, HI], dunkler(col, z < 0 ? 1.0 : 1.12), { unten: farbe('#33373a'), tief: 0.05 }); K.balken(a, [VO[0], VO[1] - 0.02, VO[2]], 0.05, 0.06, farbe('#4a5157')); }
      B.flaeche('schiefer', Q, [[s - hb, y(o) - 0.12], [s + hb, y(o) - 0.12], [s, yf - 0.03]], { o, col: dunkler(SCH, 0.95) }); const u = y(o) + 0.06, w = 0.55, h = 0.47, d = farbe('#d9dad6'), p = [[s - w, u], [s + w, u], [s, u + h]]; K.tri(...p.map((q) => Q.E(...q, o + 0.02)), Q.n, farbe('#59646a')); K.tri(Q.E(s - w * 0.7, u, o + 0.024), Q.E(s - w * 0.1, u, o + 0.024), Q.E(s - w * 0.1, u + h * 0.6, o + 0.024), Q.n, farbe('#8c989d')); p.forEach((q, i) => K.balken(Q.E(...q, o + 0.035), Q.E(...p[(i + 1) % 3], o + 0.035), 0.05, 0.06, d));
    };
    for (const s of [2.15, 5.87, 9.6]) spitz(S, s, dv, SV, DACH); spitz(W, 5.72, dw, SW, hell);

    // ======================= Rückseite nach dem Luftbild: Terrasse, drei Gauben, Vordach, Abzug =======================
    const FB = 4.46, KG = farbe('#c3c5c3');
    B.platte('beton', [xz(R, TR[0], TB), xz(R, TR[1], TB), xz(R, TR[1], 0.3), xz(R, TR[0], 0.3)], FB, B.AUF, farbe('#8f8c86'), true); for (const [s, ost] of [[TR[0], 1], [TR[1], -1]]) { const w = ost > 0 ? B.wand(xz(R, s, TO), xz(R, s, TB)) : B.wand(xz(R, s, TB), xz(R, s, TO)), q = (o) => (ost > 0 ? TO - o : o - TB), p = [[q(TO), FB - 0.05], [q(TB), FB - 0.05], [q(TB), dv(TB) + 0.04], [q(KO), KY + 0.04], [q(TO), TY + 0.04]]; if (ost < 0) p.reverse(); B.flaeche('schiefer', w, p, { col: SCH }); B.flaeche('schiefer', B.wand(w.b, w.a), p.map(([a, y]) => [w.l - a, y]).reverse(), { col: SCH }); }
    B.flaeche('schiefer', R, B.eck(TR[0], TR[1], FB, dv(TB) + 0.02), { o: TB, col: SCH }); B.gelaender([R.E(TR[0] + 0.05, FB, 0.24), R.E(TR[1] - 0.05, FB, 0.24)], 0.95, farbe('#6b7073'), { stab: 0.13 }); for (const [s, h] of [[3.65, '#6f7d44'], [6.9, '#7a7440'], [6.45, '#5f7340']]) { const c = R.E(s, FB, -0.2); K.stange([c[0], FB, c[2]], [c[0], FB + 0.34, c[2]], 0.15, farbe('#9a5b43'), { n: 10, r1: 0.19 }); B.strauch(c[0], FB + 0.6, c[2], 0.3, 0.32, 0.3, h, { g: 0.09, dichte: 90, unten: -0.8, kern: false }); }
    for (const [s0, s1, y0, fenster] of [[4.0, 6.15, FB, [T.f(4.25, 5.95, FB + 0.06, FB + 2.16, 'h34_gt', { tief: 0.05 })]], [7.85, 9.85, 5.35, [T.f(8.2, 9.5, 5.55, 6.65, 'h34_g', { tief: 0.05 })]], [11.75, 13.95, 5.35, [T.f(12.2, 13.5, 5.55, 6.65, 'h34_g', { tief: 0.05 })]]]) T.gaube(R, { s0, s1, o: -1.15, y0, y1: 6.86, hinten: [-2.95, 7.0], col: SCH, fenster, dach: KG, dachstoff: 'beton', ueber: 0.16, unten: farbe('#cfd0cd') });
    { const D = farbe('#d9dad7'), dachl = (s0, s1, o0, o1) => { k(R, s0, s1, 1.44, 1.62, o1, D, o0); K._ring([xz(R, s0, o0), xz(R, s1, o0), xz(R, s1, o1), xz(R, s0, o1)], 1.44, 1.62, 1); for (let i = 0, n = Math.max(1, Math.round((s1 - s0) / 3.7)); i <= n; i++) { const c = xz(R, s0 + 0.12 + (s1 - s0 - 0.24) * i / n, o1 - 0.14), y = H(...c); K.balken([c[0], y - 0.3, c[1]], [c[0], 1.44, c[1]], 0.1, 0.1, farbe('#b9bcbb'), [1, 0, 0]); K.hindKreis(c[0], c[1], 0.08, y - 0.3, 1.44, 0.5); } B.rinne(R.E(s0, 1.6, o1 + 0.07), R.E(s1, 1.6, o1 + 0.07), 0.06, farbe('#a9adac')); }; dachl(-0.25, 3.35, 0.03, 2.25); dachl(3.35, 14.8, 0.03, 3.2); }
    { const x = 212.1, z = -29.1, C = farbe('#b4b9bc'); K.stange([x, 8.2, z], [x, 11.75, z], 0.19, C, { n: 14 }); for (const y of [9.6, 10.7]) K.stange([x, y, z], [x, y + 0.05, z], 0.205, dunkler(C, 0.85), { n: 14 }); K.stange([x, 11.75, z], [x, 11.95, z], 0.19, C, { n: 14, r1: 0.3 }); for (const w of [0, 2.1, 4.2]) K.stange([x + Math.cos(w) * 0.2, 11.9, z + Math.sin(w) * 0.2], [x + Math.cos(w) * 0.2, 12.12, z + Math.sin(w) * 0.2], 0.012, C, { n: 5 }); K.stange([x, 12.1, z], [x, 12.26, z], 0.38, C, { n: 16, r1: 0.08 }); }

    // ======================= Boden: Gehweg wie überall, Hof aus Verbundpflaster =======================
    const HM = (z) => 186.85 + (z + 37.6) * 0.02637 + 0.115, HR = (x) => -11.05 - (x - 187.55) * 0.07818, Hy = (x, z) => { const q = Math.min(z, HR(x) - 0.1); return q > -36.8 && x < 188.02 ? H(188.02, q) : H(x, q); }, nah = (Q, x, z) => { const [s, o] = Q.lage(x, z); return s > -1 && s < Q.l + 1.2 && o > -0.5 ? eng((3.5 - o) / 0.9) : 0; };
    const hg = (x, z) => Hy(x, z) + 0.207 - 0.165 * eng((z + 26.3) / 2.6) + 0.05 * Math.max(nah(V, x, z), nah(W, x, z)) * eng((x - 192) / 1.5) - 0.04 * eng((x - 211.2) / 0.6), bo = (stoff, rand, col, lift = 0.004, dreh = 0) => B.boden(stoff, rand, { lift, col: farbe(col), dreh, H: hg });
    const KA = [[186.6, -39.6], [189.38, -39.5], [192, -39.39], [206.5, -38.8], [206.68, -39.5], [206.92, -39.97], [207.26, -40.33], [207.53, -40.57], [208.12, -40.85], [208.81, -40.93], [211.8, -40.8]], HOF = [[187.0, -37.98], [188.66, -37.7], [189.96, -37.5], [192.21, -37.16], [194.24, -37.13], xz(VW, -0.02, 0.02)];
    B.gehweg([...KA.map(([x, z]) => [x, z + 0.06]), [211.8, -36.8], xz(V, 8, 0.02), xz(V, V.l + 0.02, 0.02), ...HOF.slice(0, 5).reverse(), [187.02, -37.55], [186.6, -37.55]], { H: hg, dreh: 0.041 });
    bo('verbund', [...HOF, xz(VW, 1.0, 0.02), xz(W, 0.02, 0.02), xz(W, 4.5, 0.02), xz(W, 9.1, 0.02), xz(W, W.l, 0.02), xz(R, 5, 0.02), xz(R, 10, 0.02), xz(R, R.l, 0.02), [211.72, -25.35], [213.1, -25.33], [213.1, HR(213.1) - 0.14], [205, HR(205) - 0.14], [196, HR(196) - 0.14], [HM(-11.35), HR(187.7) - 0.14], [HM(-18), -18], [HM(-25), -25], [HM(-31.5), -31.5], [HM(-37.4), -37.45]], '#696b6f');
    B.strich([213.05, -25.3], [213.05, HR(213.1) - 0.2], 0.12, { lift: 0.012, col: farbe('#55534f'), H: hg }); B.strich([203.3, -21], [203.35, HR(203.3) - 0.2], 0.08, { lift: 0.012, col: farbe('#5f5d58'), H: hg });
    for (let i = 0; i + 1 < HOF.length; i++) B.strich(HOF[i], HOF[i + 1], 0.2, { lift: 0.012, col: farbe('#665c54'), H: hg }); for (const [a, e] of [[[189.03, -37.6], [189.3, -33.3]], [[189.3, -33.3], [189.6, -26]]]) B.strich(a, e, 0.22, { lift: 0.012, col: farbe('#746860'), H: hg });
    for (let i = 0; i + 1 < KA.length; i++) { const Q = B.wand(KA[i], KA[i + 1]), n = Math.max(1, Math.round(Q.l / 0.95)); for (let j = 0; j < n; j++) { const [a, e] = [j, j + 1].map((v, m) => xz(Q, Q.l * v / n + (m ? -0.005 : 0.005), 0)); K.balken([a[0], hg(...a) - 0.135, a[1]], [e[0], hg(...e) - 0.135, e[1]], 0.17, 0.3, farbe(['#c4c2ba', '#bfbdb5', '#c8c6be'][(i + j) % 3])); } }
    T.stufen(V, 10.05, 11.75, -2.06, 1, { pod: 0.6, col: farbe('#57544e'), oben: farbe('#625f58'), unten: -3.2 });

    // ======================= Aufsteller, Kasten auf der Steinmauer =======================
    { const x = 202.4, z = -37.62, y = hg(x, z), a = B.wand([x - 0.05, z - 0.3], [x - 0.05, z + 0.3]), e = B.wand([x + 0.05, z + 0.3], [x + 0.05, z - 0.3]); for (const [Q, u] of [[a, 1], [e, 1]]) { const P = (s, h, o) => Q.E(s, y + h, o); K.quad(P(0, 0.02, 0.2), P(0.6, 0.02, 0.2), P(0.6, 0.97, 0.0), P(0, 0.97, 0.0), Q.n, farbe('#c8452e')); B.S.bild.quad(P(0.015, 0.04, 0.202), P(0.585, 0.04, 0.202), P(0.585, 0.96, 0.006), P(0.015, 0.96, 0.006), Q.n, B.EINS, B.uv('h34_au', 0, 1), B.uv('h34_au', 1, 1), B.uv('h34_au', 1, 0), B.uv('h34_au', 0, 0)); } K._ring([[x - 0.25, z - 0.3], [x + 0.25, z - 0.3], [x + 0.25, z + 0.3], [x - 0.25, z + 0.3]], y - 0.1, y + 0.95, 0.5); }
    { const x0 = 195.95, x1 = 198.7, z0 = -41.25, z1 = -40.0, y1 = -1.42, C = farbe('#7b7268'), P = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; P.forEach((p, i) => { const w = B.wand(p, P[(i + 1) % 4]); B.mauer('bruchstein', w, [0, w.l, -3.0, y1], C, [], { fest: true, uv: (s, y) => [s / 1.7, y / 1.35] }); k(w, -0.05, w.l + 0.05, y1 - 0.09, y1, 0.05, dunkler(C, 0.72), -0.02); }); B.platte('bruchstein', [[x0 - 0.05, z0 - 0.05], [x1 + 0.05, z0 - 0.05], [x1 + 0.05, z1 + 0.05], [x0 - 0.05, z1 + 0.05]], y1 + 0.002, B.AUF, dunkler(C, 1.02), true); K._ring(P, -3, y1, 1.5);
      const D = farbe('#a6aeac'), kx = 197.63, kz = -40.2; K.box(kx, y1 - 0.02, kz, 1.38, 0.5, 0.44, 1, 0.012, D); K.box(kx, y1 + 0.48, kz, 1.46, 0.13, 0.52, 1, 0.012, dunkler(D, 1.05)); K.box(kx, y1 + 0.465, kz, 1.39, 0.02, 0.45, 1, 0.012, farbe('#5d6261')); for (const d of [-0.35, 0, 0.35]) K.box(kx + d, y1 + 0.02, kz - 0.221, 0.008, 0.44, 0.004, 1, 0.012, farbe('#8b908e')); K._ring([[196.9, -40.46], [198.36, -40.46], [198.36, -39.94], [196.9, -39.94]], y1 - 0.2, y1 + 0.62, 1); }

    // ======================= Werbetafel (zwei Rücken an Rücken), Mast =======================
    { const BL = farbe('#6f9fc4'), y0 = -0.27, y1 = 2.59, o = B.wand([187.2, -33.55], [187.04, -37.45]), w = B.wand([186.72, -37.5], [186.88, -33.6]);
      for (const [Q, bild] of [[o, 'h34_pl'], [w, null]]) { k(Q, 0.02, Q.l - 0.02, y0 + 0.02, y1 - 0.02, -0.02, farbe('#4d5357'), -0.1); for (const [a, e, u, h] of [[0, Q.l, y0, y0 + 0.1], [0, Q.l, y1 - 0.1, y1], [0, 0.1, y0, y1], [Q.l - 0.1, Q.l, y0, y1]]) k(Q, a, e, u, h, 0.0, BL, -0.11); if (bild) B.tafel(Q, bild, 0.1, Q.l - 0.1, y0 + 0.1, y1 - 0.1, -0.014); else for (let s = 0.12; s < Q.l - 0.14; s += 0.14) k(Q, s, s + 0.07, y0 + 0.1, y1 - 0.1, -0.008, farbe('#9ba1a3'), -0.03); }
      for (const [x, z] of [[186.98, -37.0], [187.08, -34.06]]) { const y = Hy(x, z); K.balken([x, y - 0.4, z], [x, 2.45, z], 0.12, 0.1, STAHL, [0, 0, 1]); K.hindKreis(x, z, 0.09, y - 0.5, 2.4, 0.5); } for (const y of [0.2, 1.2, 2.2]) for (const z of [-37.2, -34]) k(o, -z - 33.55 - 0.1, -z - 33.55 + 0.1, y, y + 0.06, -0.1, farbe('#3f4548'), -0.36);
      K.box(187.15, y1, -34.4, 0.12, 0.2, 0.16, 0.041, 1, farbe('#c9cbc9')); K.hindLinie([186.95, 0, -37.45], [187.03, 0, -33.55], 0.45, y0, y1, 1);
      const x = 186.87, z = -37.8, y = H(x, z); K.stange([x, y - 0.4, z], [x, 5.3, z], 0.082, farbe('#7f8587'), { n: 12, r1: 0.055 }); K.stange([x, y + 1.32, z], [x, y + 1.42, z], 0.088, farbe('#3d4042'), { n: 12 }); K.stange([x, y + 1.18, z], [x, y + 1.23, z], 0.088, farbe('#3d4042'), { n: 12 }); K.stange([x, 5.28, z], [x, 5.4, z], 0.07, farbe('#5d6264'), { n: 10, r1: 0.03 }); K.stange([x, 5.4, z], [x + 0.02, 5.7, z], 0.012, farbe('#6a5a48'), { n: 5 }); K.hindKreis(x, z, 0.1, y - 0.4, 5.3, 0.7); }

    // ======================= Müllbehälter =======================
    const kippen = (x, z, b, t, u, h, dreh, S1, unten = 0.86) => { const c = Math.cos(dreh), s = Math.sin(dreh), q = (a, d) => [x + a * c - d * s, z + a * s + d * c], ring = (w, d, Y) => [q(-w, -d), q(w, -d), q(w, d), q(-w, d)].map((p) => [p[0], Y, p[1]]), a = ring(b / 2 * unten, t / 2 * unten, u), o = ring(b / 2, t / 2, h); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.quad(a[i], a[j], o[j], o[i], [(o[i][0] + o[j][0]) / 2 - x, 0, (o[i][2] + o[j][2]) / 2 - z], S1); } K.quad(a[0], a[1], a[2], a[3], UN, dunkler(S1, 0.6)); return { q, c, s, ring }; };
    const tonne = (x, z, b, t, h, deckel, dreh, hex) => { const y = hg(x, z), S1 = farbe(hex), { q, c, s, ring } = kippen(x, z, b, t, y + 0.06, y + h, dreh, S1); K.box(x, y + h, z, b * 1.06, 0.045, t * 1.05, c, s, deckel); K.box(x, y + h + 0.045, z, b * 0.88, 0.04, t * 0.84, c, s, dunkler(deckel, 1.08)); K.box(x, y + h - 0.07, z, b * 1.03, 0.06, t * 1.02, c, s, dunkler(S1, 0.9)); for (const a of [-0.42, 0.42]) { const p = q(b * a, t * 0.42), e = q(b * a * 1.16, t * 0.42); K.stange([p[0], y + 0.1, p[1]], [e[0], y + 0.1, e[1]], 0.1, farbe('#17191a'), { n: 12 }); } const g = [q(-b * 0.45, t * 0.56), q(b * 0.45, t * 0.56)]; K.stange([g[0][0], y + h - 0.02, g[0][1]], [g[1][0], y + h - 0.02, g[1][1]], 0.018, S1, { n: 6 }); K._ring(ring(b * 0.53, t * 0.55, 0).map((p) => [p[0], p[2]]), y - 0.2, y + h + 0.08, 0.6); return y; };
    { const x = 189.68, z = -33.62, y = hg(x, z), S1 = farbe('#26282a'), d = 0.05, { q, c, s, ring } = kippen(x, z, 1.2, 0.78, y + 0.24, y + 1.1, d, S1, 0.9); K.box(x, y + 1.06, z, 1.27, 0.09, 0.84, c, s, dunkler(S1, 1.15)); K.box(x, y + 1.15, z, 1.2, 0.08, 0.74, c, s, S1); K.box(x, y + 1.23, z, 1.08, 0.05, 0.5, c, s, dunkler(S1, 1.25)); for (const a of [-0.66, 0.66]) { const p = q(a, 0), e = q(a * 0.9, 0); K.stange([p[0], y + 0.96, p[1]], [e[0], y + 0.96, e[1]], 0.035, farbe('#4a4d4f'), { n: 8 }); } for (const a of [-0.42, 0.42]) for (const t of [-0.25, 0.25]) { const p = q(a - 0.03, t), e = q(a + 0.03, t), m = q(a, t); K.stange([p[0], y + 0.1, p[1]], [e[0], y + 0.1, e[1]], 0.1, farbe('#17191a'), { n: 12 }); K.balken([m[0], y + 0.12, m[1]], [m[0], y + 0.26, m[1]], 0.06, 0.05, farbe('#55585a')); }
      const v = B.wand(q(0.56, -0.385), q(-0.56, -0.385)); for (const [a, e, u, h] of [[0.04, 1.08, 0.58, 0.61], [0.04, 0.08, 0.3, 1.03], [1.04, 1.08, 0.3, 1.03]]) k(v, a, e, y + u, y + h, 0.012, dunkler(S1, 1.25), -0.03); k(v, 0.34, 0.8, y + 0.8, y + 0.93, 0.006, farbe('#8f9496'), -0.03); K._ring(ring(0.63, 0.42, 0).map((p) => [p[0], p[2]]), y - 0.2, y + 1.28, 1); }
    tonne(188.2, -33.62, 0.5, 0.58, 0.96, farbe('#d9b93c'), 0.06, '#46663a'); tonne(190.92, -33.45, 0.48, 0.55, 0.93, farbe('#303336'), 0.1, '#2b2e30'); tonne(187.95, -18.3, 0.62, 0.8, 1.05, farbe('#84493c'), 1.6, '#4b3b37'); tonne(188.2, -17.1, 0.58, 0.72, 1.0, farbe('#d9b93c'), 1.55, '#4a4d4f');

    // ======================= Holzdach hinten im Hof =======================
    { const x0 = 187.9, x1 = 192.95, z0 = -16.1, z1 = -11.45, y0 = 0.22, y1 = 1.42, m = [190.42, y1, -13.75], C = farbe('#606266'), HO = farbe('#45403d'), A = [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]]; for (let i = 0; i < 4; i++) B.schraege('schiefer', [A[i], A[(i + 1) % 4], m], C, { unten: farbe('#5d4a3b'), tief: 0.05 }); for (const a of A) K.balken(a, m, 0.12, 0.04, dunkler(C, 0.85)); for (let i = 0; i < 4; i++) K.balken([A[i][0], y0 - 0.06, A[i][2]], [A[(i + 1) % 4][0], y0 - 0.06, A[(i + 1) % 4][2]], 0.04, 0.14, HO);
      const px = [x0 + 0.45, x1 - 0.45], pz = [z0 + 0.45, z1 - 0.35]; for (const x of px) for (const z of pz) { const y = H(x, z); K.balken([x, y - 0.3, z], [x, y0 + 0.05, z], 0.14, 0.14, HO, [1, 0, 0]); K.hindKreis(x, z, 0.1, y - 0.3, y0, 0.7); for (const [dx, dz] of [[x < 190 ? 0.55 : -0.55, 0], [0, z < -14 ? 0.55 : -0.55]]) K.balken([x, y0 - 0.65, z], [x + dx, y0 - 0.12, z + dz], 0.08, 0.08, HO); } for (const z of pz) K.balken([px[0] - 0.3, y0 - 0.1, z], [px[1] + 0.3, y0 - 0.1, z], 0.12, 0.16, HO); for (const x of px) K.balken([x, y0 - 0.1, pz[0] - 0.3], [x, y0 - 0.1, pz[1] + 0.2], 0.12, 0.16, HO); K._ring([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1 - 0.5, 0.5); }

    // ======================= Laterne und Schild vor der Villa =======================
    G.laterne(210.75, -38.35, 0.05, -1, { h: 4.55, weit: 0.95, hex: '#4d5457', g: hg(210.75, -38.35) });
    { const x = 212.35, z = -38.15, y = H(x, z) + 0.17, w = B.wand([x - 0.06, z - 0.3], [x - 0.06, z + 0.3]), e = B.wand([x + 0.06, z + 0.3], [x + 0.06, z - 0.3]); K.stange([x, y - 0.3, z], [x, y + 3.5, z], 0.034, farbe('#a3a9ab'), { n: 9 }); K.hindKreis(x, z, 0.06, y - 0.3, y + 3.5, 0.3); B.tafel(w, 'h34_x', 0, 0.6, y + 2.42, y + 3.42, 0.004); B.flaeche('K', e, B.eck(0, 0.6, y + 2.42, y + 3.42), { o: 0.0, col: farbe('#9aa0a2') }); k(w, 0, 0.6, y + 2.42, y + 3.42, 0.0, farbe('#9aa0a2'), -0.02); }

    // ======================= Laub und Unkraut =======================
    const blatt = (x, z, y) => { const w = r() * 6.28, a = 0.022 + r() * 0.03, d = [Math.cos(w) * a, Math.sin(w) * a]; K.quad([x - d[0], y, z - d[1]], [x + d[1] * 0.6, y + 0.006, z - d[0] * 0.6], [x + d[0], y, z + d[1]], [x - d[1] * 0.55, y + 0.004, z + d[0] * 0.55], B.AUF, farbe(['#83522f', '#70452c', '#8a6444', '#634232', '#906040', '#7a4531'][r() * 6 | 0])); };
    const gras = (x, z, y, h) => { for (let i = 0; i < 3; i++) { const w = r() * 6.28, d = [Math.cos(w), Math.sin(w)], c = farbe(['#5b6a34', '#6b7639', '#4e5e2d', '#767d44'][r() * 4 | 0]), q = 0.02 + r() * 0.02, n = [-d[1], 0.4, d[0]], s = [x + d[1] * h * 0.5, y + h * (0.7 + r() * 0.5), z - d[0] * h * 0.5]; K.tri([x - d[0] * q, y - 0.01, z - d[1] * q], [x + d[0] * q, y - 0.01, z + d[1] * q], s, n, c); K.tri([x + d[0] * q, y - 0.01, z + d[1] * q], [x - d[0] * q, y - 0.01, z - d[1] * q], s, neg(n), c); } };
    for (let i = 0; i < 1150; i++) { const z = -38.1 + r() * 5.6, t = r(), x = Math.max(HM(z), 187.05) + 0.03 + t * t * 1.9; blatt(x, z, hg(x, z) + 0.018); } for (let i = 0; i < 420; i++) { const x = 186.65 + r() * 3.2, z = -39.45 + r() * 1.6; blatt(x, z, hg(x, z) + 0.018); } for (let i = 0; i < 90; i++) { const x = 187.4 + r() * 5.2, z = -33.6 + r() * 1.1; blatt(x, z, hg(x, z) + 0.018); }
    for (let i = 0; i < 70; i++) { const s = r() * V.l, c = xz(V, s, 0.05 + r() * r() * 0.35); if (s > 8.3 && s < 11.9) continue; blatt(...c, hg(...c) + 0.018); if (i % 2) { const g = xz(V, s, 0.04 + r() * 0.08); gras(...g, hg(...g), 0.06 + r() * 0.08); } }
    for (let i = 0; i < 90; i++) { const c = xz(W, -1.6 + r() * 12, 0.04 + r() * r() * 0.3); gras(...c, hg(...c), 0.05 + r() * 0.09); } for (let i = 0; i < 260; i++) { const x = 187.3 + r() * 5.0, z = -33.35 + (x - 187.4) * 0.064 + (r() - 0.5) * 0.7; gras(x, z, hg(x, z), 0.04 + r() * 0.07); } for (let i = 0; i < 150; i++) { const z = -37.3 + r() * 4, x = HM(z) + 0.05 + r() * r() * 1.4; gras(x, z, hg(x, z), 0.03 + r() * 0.06); }
  },
};
