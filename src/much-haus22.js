/**
 * Hauptstraße 22 (Orthopädie-Schuhtechnik) und 24 (Fußpflege und Kosmetik) von der Straße aus, nach Svens Street-View-Bildern vom 24.12.2026.
 * Die Rückseite der 24 steht in much-haus24.js; Dächer und Gauben bleiben aus dem amtlichen Modell.
 */
import { farbe, dunkler, finde, xz, linieWeg, teile } from './much-strasse.js?v=1';

const A = [[294.38, -35.41], [284.93, -36.03]], C = [[284.93, -36.03], [274.8, -36.17]];
export const haus22 = {
  name: 'Hauptstraße 22', felder: { h22_a: [3.4, 2.25, 80], h22_b: [3.1, 2.25, 80], h22_t: [0.85, 2.2, 80], h22_i: [0.78, 1.5, 100], h22_s: [4.45, 0.75, 90], h22_h: [0.8, 0.9, 90] },
  malen(feld) {
    const schuhe = (p, b, h, r) => { p.R(0, 0, b, h, '#e8e8e4'); p.glas(0.07, 0.07, b - 0.14, h - 0.14, '#59646a', '#2c3236'); for (const y of [0.95, 1.45, 1.95]) { p.R(0.1, y, b - 0.2, 0.03, 'rgba(214,206,190,0.75)'); for (let x = 0.2; x < b - 0.35; x += 0.27) { const f = ['#8a5a3c', '#2b2b2e', '#c9b79a', '#6d3b34', '#b9bcc0', '#44546b'][Math.floor(p.r() * 6)]; p.O(x + 0.08, y - 0.05, 0.1, 0.045, f); p.R(x - 0.02, y - 0.1, 0.09, 0.07, f); } } for (const [x, y, t, w] of r) { p.R(x - w / 2, y - 0.12, w, 0.24, '#e0533a'); p.T(t, x, y, 0.1, w * 0.86, '#fff3ea'); } p.R(b / 2 - 0.02, 0.05, 0.04, h - 0.1, '#d9dad8'); };
    feld('h22_a', (p, b, h) => schuhe(p, b, h, [[0.8, 0.42, 'SONDER-ANGEBOT', 0.62], [0.45, 0.75, '50%', 0.36], [2.3, 0.5, '10%', 0.36], [2.75, 0.85, '30%', 0.36]])); feld('h22_b', (p, b, h) => schuhe(p, b, h, [[0.8, 0.42, 'SONDER-ANGEBOT', 0.62], [0.5, 0.8, '30%', 0.36], [2.2, 0.55, '50%', 0.36], [2.6, 0.9, '10%', 0.36]]));
    feld('h22_t', (p, b, h) => { p.R(0, 0, b, h, '#eceae4'); p.R(0.08, 0.08, b - 0.16, h - 0.1, '#dfe1e0'); p.G(0.16, 0.18, b - 0.32, h - 0.34, '#6f8486', '#56696c', '#4b5c60'); p.R(0.13, 0.8, 0.03, 0.75, '#b5b9ba'); });
    feld('h22_i', (p, b, h) => { p.R(0, 0, b, h, '#eceee9'); p.T('SCHUH & FUSS', 0.45, 0.12, 0.055, 0.56, '#4d5853'); p.O(0.09, 0.16, 0.05, 0.08, '#7fb35a'); ['Einlagen', 'Maßschuhe', 'Zurichtungen', 'Sportversorgung', 'Diabetes', 'Therapie', 'Strümpfe', 'Bandagen', 'Reparaturen'].forEach((t, i) => { p.R(0.05, 0.34 + i * 0.1, 0.02, 0.02, '#4d5853'); p.T(t, 0.27, 0.35 + i * 0.1, 0.035, 0.34, '#4d5853', '400 {}px Arial, sans-serif'); }); for (let i = 0; i < 4; i++) p.T('HAAS'[i], 0.64, 0.35 + i * 0.27, 0.2, 0.16, '#b9d3a2', '900 {}px Arial, sans-serif'); p.O(0.12, 1.36, 0.05, 0.05, '#7fb35a'); });
    feld('h22_s', (p, b, h) => { p.leer(0, 0, b, h); p.T('SCHUH & FUß', 1.15, 0.27, 0.2, 1.85, '#33393a', 'italic 400 {}px Arial, sans-serif'); p.R(0.2, 0.45, 1.9, 0.014, '#33393a'); p.T('Orthopädie - Schuhtechnik', 1.15, 0.58, 0.1, 1.8, '#33393a', 'italic 400 {}px Arial, sans-serif'); p.T('HAAS', 3.35, 0.37, 0.5, 1.95, '#4f9a2c', 'italic 900 {}px Arial Black, Arial, sans-serif'); });
    feld('h22_h', (p, b, h) => { p.R(0, 0, b, h, '#dfe5d8'); p.O(0.3, 0.32, 0.2, 0.26, '#8dbb6b'); p.T('HAAS', 0.42, 0.7, 0.2, 0.66, '#4f9a2c', '900 {}px Arial, sans-serif'); });
  },
  umbauen(haeuser) { const b = finde(haeuser, 'UrGf'); if (!b) return false; linieWeg(b, ...A); return b; },
  bauen(B) {
    const { K } = B, T = teile(B), W = B.wand(...A), L = W.l, WEISS = farbe('#ecebe6'), GELB = farbe('#dcc06a'), GR = farbe('#cfd0cc'), fr = farbe('#e9e8e3');
    B.mauer('putz', W, [0, L, -3.15, 0], WEISS, T.reihe([1.72, 4.78, 7.84], 1.15, -2.25, -0.85, ['st2', 'st2b', 'st2b'], { rand: GR, b: 0.19, bank: GR, col: fr, tief: 0.12 })); B.mauer('putz', W, [0, L, -7.1, -3.15], GELB, [T.f(0.3, 3.7, -6.05, -3.8, 'h22_a', { rand: fr, b: 0.07, col: fr }), T.f(3.85, 6.95, -6.05, -3.8, 'h22_b', { rand: fr, b: 0.07, col: fr }), T.f(7.4, 8.25, -6.2, -4.0, 'h22_t', { rand: fr, b: 0.07, col: fr, tief: 0.14 })]);
    B.tafel(W, 'h22_s', 1.5, 5.95, -3.35, -2.6, 0.03); T.schild(W, 8.42, 9.2, -5.4, -3.9, 'h22_i', { dick: 0.03 }); T.traufe(W, -0.1, L, 0.0, { u: 0.4, h: 0.22, kasten: farbe('#eceae5') }); T.vordach(W, -0.1, L, 0.02, 0.45, farbe('#9a9792'), { rinne: null });
    // Glasdach auf weißen Sparren über die ganze Breite, Bank, Schild nach Osten
    B.schraege('K', [W.E(-0.4, -3.52, 1.0), W.E(L, -3.52, 1.0), W.E(L, -3.0, 0.02), W.E(-0.4, -3.0, 0.02)], farbe('#c9d3cf'), { unten: farbe('#dfe4da'), tief: 0.02, fest: false }); for (let s = -0.35; s < L; s += 0.76) { K.balken(W.E(s, -3.02, 0), W.E(s, -3.56, 1.04), 0.055, 0.1, fr); K.balken(W.E(s, -3.36, 0), W.E(s, -3.5, 0.8), 0.04, 0.05, fr); } B.kasten(W, -0.4, L, -3.62, -3.54, 0.98, 1.05, fr);
    { const q = xz(W, 5.4, 0.5), y = B.Hb(...q); K.box(q[0], y + 0.44, q[1], 2.1, 0.05, 0.4, W.t[0], W.t[2], fr); for (const s of [4.6, 6.2]) { const r = xz(W, s, 0.5); K.box(r[0], y, r[1], 0.06, 0.44, 0.34, W.t[0], W.t[2], fr); } } { const X = B.wand(xz(W, 0, 0.1), xz(W, 0, 0.95)); B.kasten(X, 0, 0.8, -2.6, -1.7, -0.05, 0.05, farbe('#dfe5d8')); B.tafel(X, 'h22_h', 0, 0.8, -2.6, -1.7, 0.056); const Y = B.wand(xz(W, 0, 0.95), xz(W, 0, 0.1)); B.tafel(Y, 'h22_h', 0.05, 0.85, -2.6, -1.7, 0.056); }
  },
};

export const haus24vorn = {
  name: 'Hauptstraße 24 vorn', felder: { h24_l: [4.05, 2.7, 75], h24_e: [2.35, 3.0, 75], h24_s: [6.95, 0.68, 80], h24_t: [1.53, 1.75, 80], h24_w: [1.75, 1.6, 70], h24_n: [0.3, 0.2, 80] },
  malen(feld) {
    const ROT = '#d8343a';
    feld('h24_l', (p, b, h) => { p.R(0, 0, b, h, ROT); p.G(0.1, 0.1, b - 0.2, h - 0.2, '#7d857f', '#8f9684', '#6d7468'); for (let k = 0.12; k < b - 0.15; k += 0.16) p.R(k, 0.1, 0.05, h - 0.75, 'rgba(222,224,210,0.4)'); p.R(b * 0.72, 0.1, 0.03, h - 0.2, 'rgba(230,232,224,0.7)'); for (const [x, y, r, f] of [[0.55, 0.95, 0.17, '#b8925f'], [2.45, 0.65, 0.2, '#c09a68'], [2.9, 1.5, 0.18, '#b8925f']]) { p.O(x, y, r, r * 0.8, f); p.O(x, y, r * 0.5, r * 0.4, '#d8b98a'); } for (const [x, y] of [[2.0, 1.4], [3.25, 0.95]]) for (let i = 0; i < 8; i++) p.L([[x, y], [x + Math.cos(i * 0.785) * 0.15, y + Math.sin(i * 0.785) * 0.15]], 0.04, '#d9782f'); p.R(0.1, h - 0.62, b - 0.2, 0.52, '#94a9a6'); p.R(0.6, 1.35, 0.75, 0.75, '#c3ccd0'); p.O(0.98, 1.72, 0.17, 0.22, '#d9b295'); for (const [x, f] of [[1.6, '#d8c24a'], [2.1, '#c98a4a'], [2.6, '#d8a55a'], [3.1, '#c2503a'], [3.5, '#7c8fa8']]) p.R(x, h - 0.86, 0.34, 0.26, f); });
    feld('h24_e', (p, b, h) => { p.R(0, 0, b, h, ROT); p.G(0.1, 0.1, 0.72, h - 0.35, '#74817a', '#87917f'); p.G(0.95, 0.1, 0.95, 0.5, '#66746e', '#7a867c'); p.G(1.05, 0.8, 0.75, h - 1.15, '#7b887e', '#8a9486', '#7a8478'); p.G(2.02, 0.1, 0.24, h - 0.35, '#5f6b66', '#77837a'); p.R(0.98, 1.75, 0.05, 0.3, '#c9ccca'); p.T('EINGANG', 1.42, 1.55, 0.08, 0.5, '#e9ece8'); p.O(1.42, 1.72, 0.0, 0.0, '#fff'); p.R(1.22, 1.68, 0.42, 0.05, '#cf5a52'); });
    feld('h24_s', (p, b, h) => { p.G(0, 0, b, h, '#f4f4f2', '#e9e9e7'); p.T('Fußpflege', 2.1, h * 0.52, 0.31, 1.9, '#3c4147', 'italic 300 {}px "Segoe UI Light", "Segoe UI", Arial, sans-serif'); p.T('&', 3.27, h * 0.5, 0.33, 0.33, '#8c9197', 'italic 400 {}px Georgia, serif'); p.T('Kosmetik', 4.55, h * 0.52, 0.31, 2.1, '#d8434a', '800 {}px "Segoe UI", Arial, sans-serif'); });
    feld('h24_t', (p, b, h) => { p.R(0, 0, b, h, '#a3a6a6'); p.G(0.07, 0.07, 0.78, h - 0.25, '#5d6464', '#6f7674', '#5a6160'); p.R(0.9, 0.05, 0.02, h, '#7f8383'); p.G(0.97, 0.07, 0.5, 0.3, '#646b6b', '#717877'); p.R(0.97, 0.42, 0.5, 0.36, '#b9bcbb'); for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) p.R(1.0 + i * 0.24, 0.46 + k * 0.15, 0.2, 0.09, '#8d9191'); p.G(0.97, 0.84, 0.5, h - 1.0, '#5f6666', '#6b7271'); p.R(0.8, 0.75, 0.035, 0.32, '#2e3132'); });
    feld('h24_w', (p, b, h) => { p.R(0, 0, b, h, '#b9bcbc'); p.glas(0.07, 0.07, 0.35, h - 0.14, '#6a7070', '#4b5151'); p.glas(0.5, 0.07, 0.85, h - 0.14, '#777d7b', '#565c5a'); p.glas(1.42, 0.07, 0.27, h - 0.14, '#6a7070', '#4b5151'); p.R(0.46, 0.05, 0.02, h - 0.1, '#878b8b'); });
    feld('h24_n', (p, b, h) => { p.leer(0, 0, b, h); p.T('24', b / 2, h / 2, 0.15, 0.22, '#3b3d3f', 'italic 600 {}px Arial, sans-serif'); });
  },
  umbauen(haeuser) { const b = finde(haeuser, 'UqjW'); if (!b) return false; linieWeg(b, ...C); return b; },
  bauen(B) {
    const { K } = B, T = teile(B), W = B.wand(...C), L = W.l, ZIEGEL = farbe('#a39b96'), GRANIT = farbe('#aaa49e'), DU = farbe('#585e68'), PF = farbe('#cdcfd3'), ZINK = farbe('#8f9698'), al = farbe('#a9adad');
    B.mauer('klinker', W, [0, L, -7, 1.05], ZIEGEL, [...T.reihe([4.1, 5.95, 7.8], 1.2, -0.95, 0.45, ['srh', 'sro', 'sro'], { bank: GRANIT, vor: 0.12, col: farbe('#7f756b'), tief: 0.13 }), T.f(0.14, 1.89, -2.7, -1.1, 'h24_w', { col: al }), T.f(0.14, 1.89, -0.62, 0.42, 'h24_w', { col: al }), T.f(0.12, 1.65, -5.47, -3.72, 'h24_t', { tief: 0.28, col: GRANIT }), T.f(2.55, 6.6, -5.3, -2.62, 'h24_l', { tief: 0.1, col: farbe('#c9343a') }), T.f(6.62, 8.95, -5.62, -2.62, 'h24_e', { tief: 0.95, col: PF, boden: GRANIT })]);
    for (const [y0, y1] of [[-3.7, -2.72], [-1.08, -0.64], [0.44, 0.75]]) B.kasten(W, 0.08, 1.95, y0, y1, 0, 0.05, GRANIT); for (const m of [4.1, 5.95, 7.8]) B.kasten(W, m - 0.68, m + 0.68, 0.47, 0.64, 0, 0.03, GRANIT);
    B.kasten(W, 2.42, 6.62, -7, -5.31, 0, 0.05, farbe('#838992')); B.kasten(W, 8.95, L, -7, -2.6, 0, 0.03, PF); B.kasten(W, 8.95, L, -7, -5.55, 0.02, 0.05, farbe('#838992')); B.tafel(W, 'h24_n', 2.05, 2.35, -4.2, -4.0, 0.015);
    // Schild auf dem dunklen Vordach, Stufen, Geländer, Sparrenköpfe mit Rinne
    B.kasten(W, 2.35, 9.72, -2.62, -2.42, 0, 0.88, DU); B.kasten(W, 2.35, 9.72, -2.42, -2.36, 0, 0.8, DU); T.schild(W, 2.55, 9.5, -2.38, -1.7, 'h24_s', { dick: 0.74, col: farbe('#e9e9e7') });
    T.stufen(W, 6.62, 8.95, -5.64, 1, { pod: 0.3, oben: farbe('#bdb8b1') }); T.stufen(W, 0.05, 1.85, -5.47, 3, { h: 0.18, pod: 0.3, t: 0.3, oben: farbe('#bdb8b1') }); { const p = [[1.25, -5.47, 0.12], [1.25, -6.0, 1.0]].map(([s, y, o]) => W.E(s, y, o)); B.gelaender(p, 0.9, farbe('#b9bdbe'), { stab: 0, pfosten: 0.9 }); }
    for (let s = 0.25; s < L; s += 0.72) B.kasten(W, s, s + 0.1, 0.72, 0.9, 0, 0.45, farbe('#d9d8d4')); T.vordach(W, 0, L, 1.05, 0.5, farbe('#8f8a86'), { u: 0.5, rinne: ZINK, unten: farbe('#cfcdc8') }); B.fallrohr(W, L - 0.1, 0.8, 0.57, -5.6, { col: farbe('#c9cbcb') }); void [dunkler, K];
  },
};
