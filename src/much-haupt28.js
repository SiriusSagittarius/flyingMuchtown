/**
 * Hauptstraße 28 (WIRGES Bad & Heizung): Fachwerkfront zur Straße, Westseite zum Vorplatz mit Schieferdach über den Schaufenstern, Eingang im Verbindungsbau.
 * Nach Svens sechs Fotos vom 26.12.2026. Obergeschoss und Giebel zum Vorplatz sind auf den Fotos nur am Rand zu sehen und wie bisher. Dach und Rückseite: much-haus28.js,
 * Pflaster und Granitstufen: much-baecker.js.
 */
import { farbe, wand, finde, xz, linieWeg, geschoss, fen, loch, sprossen, griff, schrift, traufe, bisDach, WS, RA, ZI, DS } from './much-platzteile.js?v=3';

const SW = farbe('#232327'), SB = farbe('#5d6468'), BO = -3.72, BA = farbe('#3b3e41');
let N, W, E;
export const haupt28 = {
  name: 'Hauptstraße 28', platz: true,
  felder: { w28_a: [2.4, 2.2, 90], w28_b: [1.65, 2.2, 90], w28_c: [2.85, 2.2, 90], w28_w: [3.8, 2.3, 90], w28_x: [1.2, 2.3, 90], w28_y: [1.2, 2.3, 90], w28_s: [3.9, 0.78, 130], w28_t: [1.0, 2.35, 80], w28_v: [1.45, 2.35, 100], w28_n: [0.3, 0.2, 160], w28_h: [1.0, 2.3, 60], w28_g: [1.0, 1.0, 80], w28_f: [0.75, 2.9, 80] },
  malen(feld) {
    const raum = (p, b, h, a = '#cdbfa3') => { p.G(0, 0, b, h * 0.72, '#6f6a60', a); p.G(0, h * 0.72, b, h * 0.28, '#8f7a5e', '#6d5a45'); }, blende = (p, b, text = true) => { p.R(0, 0, b, 0.42, 'rgba(225,230,230,0.42)'); if (text) schrift(p, 'WIRGES', b * 0.25, 0.27, 0.2, 0.8, '#4b5358'); schrift(p, text ? 'wirges-bad-heizung.de' : '', b * 0.74, 0.25, 0.1, b * 0.42, '#5b6468', '400 {}px Arial, sans-serif'); };
    const baum = (p, x, y, k) => { for (let i = 0; i < 6; i++) p.V([[x, y - (1.75 - i * 0.24) * k], [x - (0.16 + i * 0.09) * k, y - (1.32 - i * 0.24) * k], [x + (0.16 + i * 0.09) * k, y - (1.32 - i * 0.24) * k]], i % 2 ? '#2f4a2c' : '#38552f'); for (let i = 0; i < 26; i++) { const t = (i * 7 % 26) / 26; p.O(x + ((i * 5 % 11) / 11 - 0.5) * (0.2 + t) * k, y - (1.6 - t * 1.45) * k, 0.025, 0.028, ['#c9382c', '#e0a236', '#ffe9a8'][i % 3]); } };
    const wanne = (p, x, y, b) => { p.V([[x - b / 2, y - 0.52], [x + b / 2, y - 0.52], [x + b * 0.4, y - 0.05], [x + b * 0.33, y], [x - b * 0.33, y], [x - b * 0.4, y - 0.05]], '#f3f2ee'); p.O(x, y - 0.52, b / 2, 0.045, '#dcdad2'); }, hahn = (p, x, y) => { p.R(x, y - 0.95, 0.035, 0.95, '#1d1e20'); p.R(x - 0.2, y - 0.95, 0.22, 0.035, '#1d1e20'); p.R(x - 0.1, y - 0.02, 0.24, 0.025, '#1d1e20'); }, flocke = (p, x, y) => { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; p.L([[x - 0.07 * Math.cos(a), y - 0.07 * Math.sin(a)], [x + 0.07 * Math.cos(a), y + 0.07 * Math.sin(a)]], 0.014, '#f4f8fa'); } }, spiegel = (p, b, h) => p.V([[b * 0.3, 0], [b * 0.46, 0], [b * 0.2, h], [0, h], [0, h * 0.9]], 'rgba(214,226,234,0.13)');
    feld('w28_a', (p, b, h) => { raum(p, b, h, '#b79f7c'); blende(p, b); p.R(0, 1.1, b, 0.35, '#5c4a38'); p.R(0.5, 1.45, 0.75, 0.1, '#7b5230'); p.L([[0.35, 1.62], [1.35, 1.62], [1.45, 1.5]], 0.035, '#8a5a32'); p.R(1.35, 1.1, 0.5, 0.42, '#b3262b'); p.O(1.6, 1.3, 0.13, 0.1, '#e9e3d8'); p.O(0.95, 1.48, 0.4, 0.09, '#ece7dc'); spiegel(p, b, h); });
    feld('w28_b', (p, b, h) => { raum(p, b, h, '#c89a5c'); p.R(b * 0.28, 0.1, 0.62, h - 0.45, '#1d1f23'); p.R(0, 0, b, 0.15, 'rgba(225,230,230,0.35)'); for (let i = 0; i < 3; i++) { const x = 0.12 + i * 0.5; p.R(x, h - 0.42, 0.4, 0.34, '#cfe0d5'); const m = x + 0.2, y = h - 0.24; if (!i) p.V([[m, y - 0.1], [m + 0.07, y + 0.03], [m, y + 0.09], [m - 0.07, y + 0.03]], '#5e6e68'); if (i === 1) { p.V([[m - 0.1, y - 0.01], [m, y - 0.1], [m + 0.1, y - 0.01]], '#5e6e68'); p.R(m - 0.07, y, 0.14, 0.09, '#5e6e68'); } if (i === 2) { p.O(m, y + 0.02, 0.06, 0.08, '#5e6e68'); p.O(m, y + 0.05, 0.03, 0.04, '#cfe0d5'); } } spiegel(p, b, h); });
    feld('w28_c', (p, b, h) => { raum(p, b, h); blende(p, b); baum(p, 0.55, h - 0.1, 0.95); for (const [x, c, w] of [[0.85, '#d8d3c6', 0.2], [1.1, '#b7322e', 0.24], [0.15, '#7fae9f', 0.5]]) p.R(x, h - 0.4 + (w > 0.4 ? 0.18 : 0), w, 0.34 - (w > 0.4 ? 0.18 : 0), c); wanne(p, 1.95, h - 0.1, 1.05); hahn(p, 2.35, h - 0.1); for (const [x, y] of [[2.6, 0.7], [2.7, 1.1], [2.55, 1.6]]) flocke(p, x, y); spiegel(p, b, h); });
    feld('w28_w', (p, b, h) => { raum(p, b, h); blende(p, b); baum(p, 1.25, h - 0.15, 1.05); wanne(p, 1.75, h - 0.15, 1.4); hahn(p, 1.35, h - 0.1); p.R(0.75, h - 0.35, 0.3, 0.25, '#b7322e'); p.V([[2.2, h - 0.55], [2.85, h - 0.95], [3.4, h - 0.5]], '#7a5534'); p.R(2.3, h - 0.56, 1.0, 0.44, '#5a3d25'); p.R(2.4, h - 0.46, 0.8, 0.34, '#2f2118'); for (let i = 0; i < 9; i++) p.O(2.3 + i * 0.12, h - 0.16, 0.03, 0.07, ['#b99a6b', '#8b4a3a', '#d9d2c0'][i % 3]); p.V([[3.55, h - 0.95], [3.4, h - 0.1], [3.72, h - 0.1]], '#2f4a2c'); for (const [x, y] of [[3.45, 0.55], [3.3, 0.9], [3.6, 1.2], [3.45, 1.75]]) flocke(p, x, y); spiegel(p, b, h); });
    feld('w28_x', (p, b, h) => { raum(p, b, h, '#a89a80'); p.R(0, 0.1, b, 0.45, 'rgba(225,230,230,0.42)'); schrift(p, 'WIRGES', b / 2, 0.42, 0.2, 0.85, '#4b5358'); p.V([[0.1, h - 0.75], [0.85, h - 0.75], [0.75, h - 0.45], [0.2, h - 0.4]], '#f3f2ee'); p.O(0.47, h - 0.76, 0.38, 0.05, '#ffffff'); spiegel(p, b, h); });
    feld('w28_y', (p, b, h) => { raum(p, b, h, '#c4b089'); p.R(0, 0.1, b, 0.45, 'rgba(225,230,230,0.42)'); schrift(p, 'wirges-bad-heizung.de', b / 2, 0.38, 0.11, 1.05, '#5b6468', '400 {}px Arial, sans-serif'); p.R(0.15, h - 1.2, 0.75, 0.3, '#4b3a2b'); p.R(0.1, h - 0.9, 0.85, 0.42, '#ece7da'); p.R(0.1, h - 0.7, 0.85, 0.012, '#b9b2a2'); spiegel(p, b, h); });
    feld('w28_s', (p, b, h) => { p.R(0, 0, b, h, '#2f353b'); p.R(0.1, 0.08, 0.62, h - 0.16, '#eceeee'); p.V([[0.16, h - 0.16], [0.16, 0.36], [0.3, 0.5], [0.41, 0.3], [0.53, 0.5], [0.66, 0.36], [0.66, h - 0.16]], '#4a5157'); schrift(p, 'WIRGES', 2.25, 0.47, 0.44, 2.6, '#fff', '700 {}px Arial, sans-serif'); schrift(p, 'Bad & Heizung GmbH', 2.25, 0.69, 0.19, 2.4, '#fff', '400 {}px Arial, sans-serif'); });
    feld('w28_t', (p, b, h) => { p.G(0, 0, b, h, '#87969b', '#586368', '#4a4f4f'); p.R(0, h - 0.5, b, 0.5, '#6b6252'); spiegel(p, b, h); });
    feld('w28_v', (p, b, h) => { p.G(0, 0, b, h, '#8f9ea3', '#606b70', '#54595a'); p.R(0, 0.35, b, 1.3, 'rgba(226,232,232,0.25)'); schrift(p, 'WIRGES', b / 2, 0.85, 0.26, 1.15, '#3f474c'); schrift(p, 'Bad & Heizung GmbH', b / 2, 1.0, 0.11, 1.05, '#3f474c', '400 {}px Arial, sans-serif'); schrift(p, 'www.wirges-bad-heizung.de', b / 2, 1.35, 0.09, 1.1, '#4b5358', '400 {}px Arial, sans-serif'); spiegel(p, b, h); });
    feld('w28_n', (p, b, h) => { p.R(0, 0, b, h, '#e6e5df'); schrift(p, '28', b / 2, 0.16, 0.17, 0.22, '#c2a46c', '700 {}px Arial, sans-serif'); });
    feld('w28_h', (p, b, h) => { p.R(0, 0, b, h, '#2c3135'); for (const x of [0.06, 0.54]) { p.R(x, 0.1, 0.4, h, '#d5d8d5'); p.G(x + 0.05, 0.16, 0.3, h - 0.2, '#6f8a86', '#4c625f'); } });
    feld('w28_g', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f4f2', fl: 2, d: 0.08, glas: ['#7a8489', '#3a4145'] }));
    feld('w28_f', (p, b, h) => { p.leer(0, 0, b, h); p.V([[0.05, 0.12], [0.2, 0.02], [0.45, 0], [0.68, 0.2], [0.74, 0.6], [0.6, 1.4], [0.1, h], [0.05, h]], '#17a6a8'); p.V([[0.08, 1.9], [0.45, 1.75], [0.3, 2.3], [0.09, h - 0.1]], '#0e8b8e'); });
  },
  umbauen(h, g) {
    const b = finde(h, 'UrQe'), v = finde(h, 'Ur0U'); if (!b) return false; const S = (o, a, e, oben) => { linieWeg(o, a, e); const X = wand(a, e); X.oben = oben; return X; };
    N = S(b, [256.72, -38.53], [244.31, -38.71], [[0, 2.1], [12.41, 2.1]]); W = wand([244.31, -38.71], [244.21, -30.04]);
    b.w = b.w.map((p) => { const im = p.every((q, i) => i % 3 || (Math.abs(q - 244.26) < 0.08 && p[i + 2] < -30)); return im ? p.map((q, i) => (i % 3 === 1 ? -40 + q * 0.001 : q)) : p; });
    W.oben = [[0, 2.1], [1.48, 3.69], [4.36, 6.8], [W.l, 2.6]]; if (v) { linieWeg(v, [244.21, -30.04], [239.39, -29.94]); } E = wand([244.21, -30.04], [239.39, -29.94]); return b;
  },
  bauen(B) {
    const { K } = B, tief = 0.45, YB = -0.62, dach = (X, s0, s1, a0, a1) => {                       // Schieferdach über den Schaufenstern: außen bei s0…s1, an der Wand a0…a1
      const y = -1.27, u = 0.95; B.schraege('schiefer', [X.E(s0, y + 0.22, u), X.E(s1, y + 0.22, u), X.E(a1, y + 0.55, 0), X.E(a0, y + 0.55, 0)], DS, { unten: null }); B.schraege('K', [X.E(s0, y, u - 0.02), X.E(s1, y, u - 0.02), X.E(a1, y, 0), X.E(a0, y, 0)], RA, { unten: RA, tief: 0.03 });
      B.flaeche('schiefer', X, [[s0, y - 0.03], [s1, y - 0.03], [s1, y + 0.24], [s0, y + 0.24]], { o: u, col: DS }); B.rinne(X.E(s0, y + 0.24, u + 0.07), X.E(s1, y + 0.24, u + 0.07), 0.07, SB); for (let o = 0.14; o < u - 0.05; o += 0.14) K.balken(X.E(a0 + (s0 - a0) * o / u, y - 0.032, o), X.E(a1 + (s1 - a1) * o / u, y - 0.032, o), 0.012, 0.006, farbe('#c9c8c3'));
    };
    // ---- Straßenseite: verputzter Sockel, Fachwerk, drei Schaufenster, vier Fenster oben
    const P0 = -3.72, gross = [0.82, 3.15, -3.48, -1.42], mitte = [5.32, 6.93, -3.6, -1.32], rechts = [9.0, 11.78, -3.55, -1.42], schau = [[gross, 'w28_a', [1.985], []], [mitte, 'w28_b', [], [-1.85]], [rechts, 'w28_c', [10.39], []]];
    const oben = [2.5, 5.95, 9.0, 11.0].map((m) => [m - 0.5, m + 0.5, 0.42, 1.62]);
    B.mauer('anstrich', N, [0, N.l, -7, 2.1], WS, [...schau.map(([q, bild]) => loch(...q, bild, tief, RA, { fasche: { b: 0.13, v: 0.09, col: RA } })), ...oben.map((q) => fen(...q, 'pf28', { r: 0.13, v: 0.08 }))]);
    for (const [q, , s, y] of schau) { sprossen(B, N, q, { s, y, o: -0.05, b: 0.08 }); B.kasten(N, q[0] - 0.2, q[1] + 0.2, q[2] - 0.21, q[2] - 0.13, 0, 0.2, SB); B.kasten(N, q[0] - 0.17, q[1] + 0.17, q[3] + 0.13, q[3] + 0.18, 0, 0.14, RA); }
    B.kasten(N, gross[0], gross[1], gross[2], gross[2] + 0.42, -0.12, 0.02, RA); for (const a of [0, 1.17]) B.kasten(N, gross[0] + a + 0.1, gross[0] + a + 1.06, gross[2] + 0.09, gross[2] + 0.35, 0.02, 0.03, farbe('#e2e1dc'));
    for (const [a, e, u, h] of oben) { B.kasten(N, a - 0.17, e + 0.17, h + 0.13, h + 0.2, 0, 0.14, RA); }
    const r = 0.16, F = schau.map(([[a, e, u, h]]) => [a - r, e + r, u - 0.22, h + 0.2]);
    geschoss(B, N, { y0: P0, y1: YB - 0.08, fenster: F.map(([a, e, u, h]) => [a + 0.1, e - 0.1, u + 0.1, h - 0.1]), mehr: [3.62, 4.12, 4.92, 7.42, 8.25, 8.6], streben: [[4.2, 4.85, -1], [7.5, 8.12, 1]], riegel: [-1.05], col: SW, b: 0.16, weit: 1.6 });
    for (const [a, e, , h] of F) for (let i = 1, n = Math.round((e - a) / 0.55); i < n; i++) B.kasten(N, a + (e - a) * i / n - 0.07, a + (e - a) * i / n + 0.07, h, YB - 0.1, 0, 0.03, SW);
    B.kasten(N, 0, N.l, YB - 0.12, YB + 0.12, 0, 0.055, SW); for (let s = 0.32; s < N.l; s += 0.62) B.kasten(N, s - 0.075, s + 0.075, YB + 0.1, 0.2, 0, 0.03, SW);
    geschoss(B, N, { y0: 0.12, y1: 2.02, fenster: oben.map(([a, e, u, h]) => [a - 0.05, e + 0.05, u - 0.02, h + 0.12]), mehr: [4.1, 4.4, 7.7], streben: [[3.3, 3.95, 1], [7.0, 7.6, 1], [0.3, 1.1, -1]], col: SW, b: 0.15, weit: 0.95 });
    B.schraege('schiefer', [N.E(0, 1.86, 0.34), N.E(N.l, 1.86, 0.34), N.E(N.l, 2.08, 0.02), N.E(0, 2.08, 0.02)], DS, { unten: RA, tief: 0.06 }); B.rinne(N.E(-0.05, 2.14, 0.42), N.E(N.l + 0.05, 2.14, 0.42), 0.075, SB);
    { const y = 2.2; for (const h of [0.06, 0.22]) K.stange(N.E(0.2, y + h, 0.2), N.E(N.l - 0.2, y + h, 0.2), 0.009, BA, { n: 4 }); for (let s = 0.2; s < N.l - 0.15; s += 0.16) K.stange(N.E(s, y, 0.2), N.E(s, y + 0.25, 0.2), 0.007, BA, { n: 3, enden: false }); }   // Schneefang
    B.kasten(N, 4.02, 4.26, YB - 0.16, YB + 0.18, 0.05, 0.2, farbe('#d6cbae')); for (let i = 0; i < 5; i++) B.kasten(N, 4.05, 4.23, YB - 0.12 + i * 0.055, YB - 0.1 + i * 0.055, 0.2, 0.205, farbe('#8d8468')); K.stange(N.E(4.14, YB + 0.18, 0.12), N.E(4.14, YB + 0.3, 0.12), 0.05, farbe('#d0352b'), { n: 10 });
    B.kasten(N, 7.62, 7.68, 0.55, 1.55, 0.06, 0.55, farbe('#6c4b50')); for (const y of [0.65, 1.45]) K.stange(N.E(7.65, y, 0), N.E(7.65, y, 0.5), 0.014, BA, { n: 5 }); B.kasten(N, 4.55, 4.7, 1.42, 1.52, 0.0, 0.012, BA);
    B.fallrohr(N, N.l - 0.02, 2.1, 0.42, -4.35, { col: ZI });
    // ---- Vorplatz: Schaufenster unter dem Schieferdach, darüber Fachwerk und Schiefergiebel
    const S1 = [0.42, 4.18, BO + 0.12, -1.42], S2 = [5.72, 6.92, BO + 0.05, -1.42], S3 = [7.2, 8.4, BO + 0.05, -1.42], L = W.l, GO = [[0, 1.95], [L, 1.95], [L, 2.6], [4.36, 6.8], [1.48, 3.69], [0, 2.1]], ob = [[1.32, 2.28, 0.28, 1.5], [5.35, 6.5, 0.28, 1.5]];
    B.mauer('anstrich', W, [0, L, -7, 1.95], WS, [loch(...S1, 'w28_w', 0.6, RA, { fasche: { b: 0.1, v: 0.06, col: RA } }), loch(...S2, 'w28_x', 0.6, RA, { fasche: { b: 0.1, v: 0.06, col: RA } }), loch(...S3, 'w28_y', 0.6, RA, { fasche: { b: 0.1, v: 0.06, col: RA } }), ...ob.map((q) => fen(...q, 'pf28', { r: 0.1 }))]);
    sprossen(B, W, S1, { s: [2.12], o: -0.05, b: 0.09 }); for (const q of [S2, S3]) sprossen(B, W, q, { y: [-2.02], o: -0.05, b: 0.09 }); for (const q of [[0.25, 4.32], [5.56, 8.6]]) B.kasten(W, q[0], q[1], BO + (q[0] < 1 ? -0.06 : -0.12), BO + (q[0] < 1 ? 0.02 : -0.05), 0, 0.17, RA);
    gitterFeld(B, W, 4.38, 5.5, BO - 0.02, -1.3); B.mauer('schiefer', W, [0, 0.22, BO - 0.05, -1.27], DS, [], { o: 0.05, fest: false }); for (let y = -4.25; y < BO - 0.1; y += 0.2) B.kasten(W, 0, L, y, y + 0.012, 0, 0.006, farbe('#cfcdc6'));
    geschoss(B, W, { y0: -0.72, y1: 2.0, fenster: ob, streben: [[2.75, 3.6, 1], [4.1, 4.95, -1], [7.2, 8.0, 1]], col: SW, b: 0.17, weit: 1.1 });
    B.flaeche('schiefer', W, GO, { loch: [[[1.75, 2.55], [2.75, 2.55], [2.75, 3.55], [1.75, 3.55]]], col: DS, o: 0.05, fest: true }); B.oeffnung(W, fen(1.75, 2.75, 2.55, 3.55, 'w28_g', { r: 0.08 }), 0.05, RA); B.kasten(W, 0, L, 1.9, 2.0, 0, 0.1, SW);
    B.fachwerk(W, [{ von: [0, 2.02], bis: [4.36, 6.72], b: 0.2 }, { von: [4.36, 6.72], bis: [L, 2.52], b: 0.2 }], farbe('#5a5048'), 0.16);
    dach(W, -0.12, L - 0.95, -0.12, L); dach(E, 0.95, E.l + 0.15, 0, E.l + 0.15);
    B.kasten(W, 0.55, 4.45, -0.98, -0.2, 0.62, 0.72, farbe('#2f353b')); B.tafel(W, 'w28_s', 0.55, 4.45, -0.98, -0.2, 0.726); for (const s of [0.9, 2.5, 4.1]) K.stange(W.E(s, -0.75, 0.62), W.E(s, -0.35, 0.02), 0.02, BA, { n: 5 });
    B.fallrohr(W, 0.12, 2.1, 0.32, -4.35, { col: ZI });
    // ---- Eingang: Nische mit zwei Türen, Pfeiler mit Hausnummer und Briefkasten, Glastür mit langem Griff, große Scheibe, Pfeiler, Fallrohr
    const nische = [0.05, 1.0, BO, -1.32], seit = [1.42, 1.86, BO, -1.32], tuer = [1.9, 2.92, BO, -1.32], glas = [2.96, 4.42, BO + 0.02, -1.32], X = E, fr = { o: -0.05, b: 0.07 };
    B.mauer('putz', X, [0, X.l, -7, -0.6], farbe('#e9e8e3'), [loch(...nische, 'w28_h', 1.1, farbe('#d6d6d2')), loch(...seit, 'w28_t', 0.3, RA), loch(...tuer, 'w28_t', 0.3, RA), loch(...glas, 'w28_v', 0.3, RA)]);
    for (const q of [seit, glas]) sprossen(B, X, q, fr); sprossen(B, X, tuer, { ...fr, b: 0.11 }); K.stange(X.E(2.78, BO + 0.35, 0.05), X.E(2.78, -1.65, 0.05), 0.018, farbe('#c5c8ca'), { n: 7 }); for (const y of [BO + 0.5, -1.8]) K.stange(X.E(2.78, y, -0.06), X.E(2.78, y, 0.05), 0.012, farbe('#c5c8ca'), { n: 5 });
    B.kasten(X, 1.02, 1.4, BO, -1.28, 0, 0.12, SW); B.kasten(X, 4.44, X.l, BO - 0.05, -1.28, 0, 0.1, SW); B.tafel(X, 'w28_n', 1.06, 1.36, -2.2, -2.0, 0.126);
    for (const s of [1.42, 1.86]) K.stange(X.E(s, BO, 0.3), X.E(s, BO + 1.35, 0.3), 0.022, farbe('#b9bdbe'), { n: 6 }); B.kasten(X, 1.4, 1.88, BO + 0.9, BO + 1.3, 0.2, 0.42, farbe('#4a4f54')); B.kasten(X, 1.44, 1.84, BO + 1.08, BO + 1.2, 0.42, 0.425, farbe('#b5bab9'));
    { const m = [[1.95, 0.25], [2.9, 0.25], [2.9, 0.8], [1.95, 0.8]].map(([s, o]) => xz(X, s, o)); B.platte('K', m, BO + 0.025, B.AUF, farbe('#232426')); }
    for (const s of [1.5, 2.8, 4.1]) { K.stange(X.E(s, -0.95, 0.75), X.E(s, -0.35, 0.75), 0.014, ZI, { n: 5 }); K.stange(X.E(s, -0.35, 0.75), X.E(s, -0.6, 0.15), 0.011, ZI, { n: 5 }); }
    B.fallrohr(X, X.l - 0.1, -1.0, 1.0, -4.3, { col: ZI, hals: 0.6, ab: 0.2 });
    // Türkise Fahne rechts vorn
    { const [x, z] = xz(X, 4.55, 1.55), g = B.Hb(x, z), F = wand(xz(X, 4.55, 1.55), xz(X, 5.25, 1.75)); K.stange([x, g, z], [x, g + 3.1, z], 0.02, BA, { n: 6 }); K.box(x, g, z, 0.4, 0.05, 0.4, 1, 0, BA); B.tafel(F, 'w28_f', 0, 0.75, g + 0.35, g + 3.2, 0.01); const Q = wand(F.b, F.a); B.tafel(Q, 'w28_f', Q.l, Q.l - 0.75, g + 0.35, g + 3.2, -0.005); }
  },
};
/** weißes Fachwerkfeld zwischen den Schaufenstern */
function gitterFeld(B, X, a, e, y0, y1) { for (const q of [[a, a + 0.15, y0, y1], [e - 0.15, e, y0, y1], [a, e, y0, y0 + 0.15], [a, e, y1 - 0.15, y1], [a, e, (y0 + y1) / 2 - 0.08, (y0 + y1) / 2 + 0.08]]) B.kasten(X, ...q, 0, 0.04, SW); }
