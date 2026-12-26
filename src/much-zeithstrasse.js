/**
 * Zeithstraße zwischen Kreisel und Schulstraße nach Svens Street-View-Bild vom 24.12.2026: Verkehrsinsel mit dem blauen Pfeil, Grünstreifen mit Linden und
 * niedrigen Hecken, Gehwege aus grauen Platten, bewachsene Böschung, das gemauerte Beet an der Ecke, Geländer, hohe Hecke, Laterne und die Schilder an der
 * Ecke Kapellenweg. Die Plätze sind aus dem Bild gemessen und quer zur Straße so verschoben, dass sie zu den Bordsteinen im Spiel passen; der Teil näher am
 * Kreisel ist auf dem Bild nicht zu sehen und geht im gleichen Muster weiter. Die Schrift auf Umleitung und Wegweiser ist nicht lesbar und bleibt weg.
 * Maße als q(c, a): a läuft vom Kreisel zur Schulstraße, c quer dazu nach Südosten; die Fahrbahn liegt zwischen c = -244.2 und -236.7.
 */
import { farbe, xz } from './much-strasse.js?v=3';
import { garten } from './much-garten.js?v=3';

const q = (c, a) => [c * 0.782 - 0.623 * a, c * 0.623 + 0.782 * a];
/** Kreuzung Schulstraße/Kapellenweg um 180° gedreht (Sven, 26.12.2026): das Bild schaut zum Kreisel hin, nicht von ihm weg. m = Punkt gegenüber */
const m = (c, a) => q(-481.1 - c, 479 - a);
const INSEL = [[-241.35, 222.0], [-241.62, 221.72], [-241.6 + 0.25, 221.6], [-240.0, 221.6], [-239.72, 221.78], [-239.62, 222.05], [-239.62, 227.0], [-239.8, 227.3], [-240.1, 227.4], [-241.2, 227.4], [-241.5, 227.25], [-241.65, 226.95], [-241.65, 222.05]].slice(2).map(([c, a]) => m(c, a));
let oben = null;
const drin = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };

export default {
  name: 'Zeithstraße', zeith: true, umbauen: () => ({}),
  baumWeg: ['-270,-38', '-280,-28', '-284,-22', '-288,-16', '-293,-11', '-303,0', '-306,5', '-310,10', '-315,16', '-283,-38', '-295,-22', '-300,-17', '-304,-11', '-309,-6', '-312,0', '-318,5', '-321,11', '-326,16', '-330,21',
    '-291,0', '-298,13', '-304,20', '-318,28', '-338,24', '-330,48', '-328,53', '-340,55', '-355,67', '-361,75', '-366,81', '-378,90', '-380,103', '-386,109', '-349,34', '-356,54', '-361,58', '-366,64', '-370,69', '-374,75', '-383,85', '-388,91', '-392,96', '-397,99'],
  hoehe: (x, z) => (oben && x < -341 && x > -353 && z > 42 && z < 55 && drin(INSEL, x, z) ? oben(x, z) + 0.2 : null),
  felder: { z_pf: [0.6, 0.6, 140], z_bk: [0.27, 0.92, 90], z_vs: [0.62, 0.62, 120], z_vs_r: [0.62, 0.62, 40], z_gr: [0.6, 0.6, 140], z_um: [2.1, 0.95, 110], z_um_r: [2.1, 0.95, 20], z_ww: [1.75, 0.3, 60], z_ab: [1.7, 0.25, 60], z_rund: [0.62, 0.62, 40] },
  malen(feld) {
    feld('z_pf', (p, b, h) => { p.leer(0, 0, b, h); p.O(0.3, 0.3, 0.298, 0.298, '#f4f5f5'); p.O(0.3, 0.3, 0.284, 0.284, '#1c57a6'); p.V([[0.15, 0.2], [0.2, 0.15], [0.36, 0.31], [0.42, 0.2], [0.45, 0.45], [0.2, 0.42], [0.31, 0.36]], '#f6f7f7'); });
    feld('z_bk', (p, b, h) => { p.R(0, 0, b, h, '#f2f1ed'); for (let y = -0.3; y < h; y += 0.31) p.V([[0, y + 0.27], [b, y], [b, y + 0.155], [0, y + 0.425]], '#c8352f'); });
    feld('z_vs', (p, b, h) => { p.leer(0, 0, b, h); p.V([[0.31, 0], [0.62, 0.31], [0.31, 0.62], [0, 0.31]], '#8f8a78'); p.V([[0.31, 0.01], [0.61, 0.31], [0.31, 0.61], [0.01, 0.31]], '#f5f5f1'); p.V([[0.31, 0.14], [0.48, 0.31], [0.31, 0.48], [0.14, 0.31]], '#efb01e'); }); feld('z_vs_r', (p, b, h) => { p.leer(0, 0, b, h); p.V([[0.31, 0], [0.62, 0.31], [0.31, 0.62], [0, 0.31]], '#ffffff'); });
    feld('z_gr', (p, b, h) => { p.leer(0, 0, b, h); p.O(0.3, 0.3, 0.298, 0.298, '#f4f5f5'); p.O(0.3, 0.3, 0.284, 0.284, '#1c57a6'); p.O(0.3, 0.15, 0.035, 0.035, '#f6f7f7'); p.R(0.265, 0.19, 0.07, 0.13, '#f6f7f7'); p.R(0.27, 0.3, 0.025, 0.13, '#f6f7f7'); p.R(0.31, 0.3, 0.025, 0.13, '#f6f7f7'); p.O(0.415, 0.23, 0.025, 0.025, '#f6f7f7'); p.R(0.395, 0.26, 0.045, 0.09, '#f6f7f7'); p.R(0.4, 0.34, 0.015, 0.08, '#f6f7f7'); p.R(0.42, 0.34, 0.015, 0.08, '#f6f7f7'); });
    feld('z_um', (p, b, h) => {                                            // Umleitungstafel: Kreisel mit vier Armen, Zielfelder ohne Schrift
      p.R(0, 0, b, h, '#1c1a17'); p.R(0.025, 0.025, b - 0.05, h - 0.05, '#ee9320'); const S = '#1c1a17', X = 1.02, Y = 0.55; p.K(X, Y, 0.17, 0.17, 0.05, S); p.R(X - 0.03, 0.14, 0.06, 0.26, S); p.V([[X - 0.1, 0.18], [X, 0.06], [X + 0.1, 0.18]], S); p.R(0.62, Y - 0.03, 0.25, 0.06, S); p.R(1.17, Y - 0.03, 0.3, 0.06, S); p.V([[1.44, Y - 0.1], [1.58, Y], [1.44, Y + 0.1]], S); p.R(X - 0.03, 0.7, 0.06, 0.2, S);
      for (const [x, y, w] of [[0.1, 0.16, 0.62], [1.24, 0.16, 0.68]]) { p.R(x, y, w, 0.19, '#1c57a6'); p.R(x + 0.05, y + 0.06, w - 0.1, 0.05, 'rgba(240,244,248,0.8)'); } p.R(0.1, 0.62, 0.42, 0.14, '#f1efe8'); p.R(0.15, 0.665, 0.3, 0.04, '#3d3b36'); p.R(0.1, 0.42, 0.34, 0.12, '#f1efe8'); p.R(0.14, 0.455, 0.24, 0.035, '#3d3b36');
    }); feld('z_um_r', (p, b, h) => p.R(0, 0, b, h, '#ffffff'));
    feld('z_ww', (p, b, h) => { p.R(0, 0, b, h, '#c9cdca'); p.R(0.012, 0.012, b - 0.024, h - 0.024, '#eef0ec'); p.R(0.14, 0.11, 0.9, 0.08, 'rgba(60,64,62,0.45)'); p.V([[b - 0.16, 0.05], [b - 0.05, 0.15], [b - 0.16, 0.25]], '#3c403e'); });
    feld('z_rund', (p, b, h) => { p.leer(0, 0, b, h); p.O(b / 2, h / 2, 0.308, 0.308, '#ffffff'); });
    feld('z_ab', (p, b, h) => { p.R(0, 0, b, h, '#f3f2ee'); for (let x = 0; x < b; x += 0.34) p.R(x, 0, 0.17, h, '#cc332e'); });
  },
  /** Das Haus kommt aus dem Speicher (much-nachbarn.js): nur merken, dass es steht */
  gespeichert(_Hb, H) { oben = H; },
  bauen(B, H) {
    const { K, r, Hb } = B, V = garten(B), STAHL = farbe('#a6adae'); oben = H;
    /** Oberkante des Gehwegs; am Rand zählt der Nachbarpunkt, sonst fällt die Platte dort auf das Gelände */
    const HP = (x, z) => { const h = H(x, z); let m = Hb(x, z) - h; if (m < 0.05) for (const [a, b] of [[0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32], [0.55, 0.55], [-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55]]) m = Math.max(m, Hb(x + a, z + b) - H(x + a, z + b)); return h + m; };
    const platten = (P, lift = 0.038, dreh = -0.9) => B.gehweg(P, { lift, dreh, H: HP }), LAUB = ['#a5653a', '#8a5432', '#b5834a', '#76503a', '#94603c'];
    const blatt = (x, z, y) => { const w = r() * 6.28, a = 0.045 + r() * 0.045, c = Math.cos(w) * a, s = Math.sin(w) * a; K.quad([x - c, y, z - s], [x + s * 0.7, y + 0.014, z - c * 0.7], [x + c, y, z + s], [x - s * 0.7, y + 0.005, z + c * 0.7], [0, 1, 0], farbe(LAUB[r() * 5 | 0])); };
    // ---------- Gehwege, Grünstreifen ----------
    platten([[-273.25, -32], [-277.0, -32], q(-236.56, 150), q(-233.55, 150)]); platten([q(-235.45, 150), q(-235.45, 222.3), q(-233.55, 222.3), q(-233.55, 150)]);
    platten([q(-236.56, 222.3), [-328.13, 31.95], [-328.74, 33.0], [-329.09, 34.03], [-329.22, 35.09], [-329.12, 36.14], [-328.78, 37.12], [-328.23, 38.03], [-327.37, 38.93], [-324.6, 41.2], [-323.2, 39.7], [-327.45, 36.2], [-327.58, 35.82], [-327.63, 35.1], [-327.55, 34.7], [-325.4, 32.05], [-324.3, 31.95], q(-233.55, 222.3)]);
    platten([[-312.43, 0], [-320.12, 9.72], [-333.53, 26.52], [-334.36, 27.32], [-335.33, 27.78], [-336.4, 28.12], [-337.48, 28.2], [-338.65, 28.03], [-339.7, 27.62], [-340.6, 27.0], [-339.38, 26.05], [-338.22, 26.56], [-337.47, 26.67], [-336.71, 26.61], [-335.98, 26.37], [-335.06, 25.74], [-334.47, 25.71], [-331.96, 22.94], [-328.79, 19.06], [-322.8, 11.02], [-314.0, 0]]); platten([[-288.1, -30.4], [-312.43, 0], [-314.0, 0], [-306.5, -9.36], [-303.1, -13.05], [-298.1, -19.3], [-292.5, -26.36], [-289.6, -30.5], [-288.45, -31.95], [-288.05, -31.95]]);
    B.boden('asphalt', [q(-236.67, 150.2), q(-236.67, 222.25), q(-235.45, 222.25), q(-235.45, 150.2)], { lift: 0.05, col: farbe('#7a5540'), H: HP });
    /** Krone aus Ballen [x, y, z, Halbmesser, halbe Höhe, Ton]; Blattkarten nur dort, wo kein anderer Ballen davorliegt */
    const krone = (L, hex, g, dichte, innen = 0.7) => { const C = farbe(hex); for (const b of L) {
      const [x, y, z, a, h, ton] = b, n = Math.round(dichte * 4 * Math.PI * ((2 * (a * h) ** 1.6 + (a * a) ** 1.6) / 3) ** 0.625), dreh = r() * 6.28;
      for (let i = 0; i < n; i++) { const c = 1 - 2 * (i + 0.5) / n, w = i * 2.39996 + dreh, s = Math.sqrt(1 - c * c), d = [Math.cos(w) * s, c, Math.sin(w) * s], k = 0.92 + r() * 0.16, p = [x + d[0] * a * k, y + d[1] * h * k, z + d[2] * a * k]; if (L.some((o) => o !== b && ((p[0] - o[0]) / o[3]) ** 2 + ((p[1] - o[1]) / o[4]) ** 2 + ((p[2] - o[2]) / o[3]) ** 2 < innen)) continue;
        const N = [d[0] / a, d[1] / h, d[2] / a], l = Math.hypot(...N); B.karte(p, N.map((v) => v / l), g * (0.75 + r() * 0.55), C.clone().multiplyScalar(ton * (0.85 + 0.15 * (c + 1)) * (0.82 + r() * 0.36))); }
    } };
    const RINDE = farbe('#85786a');
    /** Straßenlinde: gerader Stamm, sichtbare Äste, luftige Krone */
    const linde = (x, z, { h, rad, stamm = 0.17, frei = 3.3, y = HP(x, z), hex = '#8ba052', g = 0.6, dichte = 2.9 }) => {
      const O = h - frei, w0 = r() * 6.28, sx = (r() - 0.5) * 0.3, sz = (r() - 0.5) * 0.3, M = (f) => [x + sx * f, y + frei + O * f, z + sz * f], L = []; K.stange([x, y - 0.3, z], [x, y + 0.35, z], stamm * 1.5, RINDE, { n: 10, r1: stamm * 1.08, enden: false }); K.stange([x, y + 0.35, z], M(0), stamm * 1.08, RINDE, { n: 10, r1: stamm * 0.88, enden: false }); K.stange(M(0), M(0.85), stamm * 0.88, RINDE, { n: 6, r1: 0.03, enden: false });
      for (let i = 0; i < 8; i++) { const w = w0 + i * 2.4, f = i * 0.08 - 0.05, l = rad * (0.86 - f * 0.55), a = M(f), b = [a[0] + Math.cos(w) * l * 0.5, a[1] + l * 0.42, a[2] + Math.sin(w) * l * 0.5]; K.stange(a, b, stamm * 0.36, RINDE, { n: 5, r1: stamm * 0.24, enden: false }); K.stange(b, [a[0] + Math.cos(w) * l, a[1] + l * 0.68, a[2] + Math.sin(w) * l], stamm * 0.24, RINDE, { n: 4, r1: 0.015, enden: false }); }
      const ball = (f, d, w, q, hoch, ton) => { const m = M(f); L.push([m[0] + Math.cos(w) * d * rad, m[1], m[2] + Math.sin(w) * d * rad, q * rad, hoch * O, ton]); };
      for (let i = 0; i < 6; i++) ball(0.21 + r() * 0.1, 0.6 + r() * 0.08, w0 + i * 1.047, 0.3 + r() * 0.1, 0.12 + r() * 0.04, 0.95 + r() * 0.15); for (let i = 0; i < 6; i++) ball(0.42 + r() * 0.12, 0.5, w0 + 0.5 + i * 1.047, 0.34 + r() * 0.08, 0.14 + r() * 0.04, 1 + r() * 0.16); for (let i = 0; i < 4; i++) ball(0.68 + r() * 0.1, 0.32, w0 + i * 1.57, 0.33, 0.15, 1.04 + r() * 0.16); ball(0.91, 0, 0, 0.25, 0.12, 1.12); ball(0.5, 0, 0, 0.34, 0.26, 0.8);
      krone(L, hex, g, dichte); K.hindKreis(x, z, stamm + 0.06, y - 0.3, y + h * 0.6, 0.6);
    };
    const buschel = (x, z, y, rad, h, hex, g = 0.15, dichte = 26) => B.strauch(x, y + h * 0.5, z, rad, h * 0.6, rad, hex, { g, dichte, unten: -0.9, kern: false });
    const SO = [153, 160, 167, 174, 181, 188, 194.5, 200.7, 206.9, 213.1, 219.1], NW = [146.5, 160, 167, 174, 181, 188, 195, 202, 209, 216]; SO.forEach((a, i) => { linde(...q(-235.98, a), { h: 11 + (i * 7 % 3) * 0.8, rad: 3.2 + (i * 5 % 3) * 0.25 }); const [x, z] = q(-235.95, a + 0.25); buschel(x, z, HP(x, z), 0.24, 0.36, '#86a850'); });
    NW.forEach((a, i) => linde(...q(-247.4, a), { h: 11.4 + (i * 5 % 3) * 0.7, rad: 3.3 + (i * 7 % 3) * 0.2, stamm: 0.18, frei: 3.4 }));
    // niedrige Hecken im Streifen, zwischen den Bäumen
    const busch = (a, hex, gelb = 0.35, c = -236.05) => { const [x, z] = q(c + (r() - 0.5) * 0.14, a), h = 0.3 + r() * 0.07, y = HP(x, z); B.strauch(x, y + 0.07 + h * 0.4, z, 0.46 + r() * 0.08, h, 0.46 + r() * 0.08, hex, { g: 0.2, dichte: 25, unten: -0.95, ballen: 4 }); if (r() < gelb) B.strauch(x, y + 0.1 + h * 0.42, z, 0.48, h, 0.48, '#e6cf4a', { g: 0.06, dichte: 4, kern: false, unten: -0.2 }); };
    for (let i = 0; i < SO.length; i++) { const a0 = SO[i] + 0.75, a1 = i + 1 < SO.length ? SO[i + 1] - 0.5 : 222.0; for (let a = a0; a < a1; a += 0.56) { const k = (a - a0) % 2.3; if (k > 1.95) continue; busch(a, i === SO.length - 1 && a < 220.5 ? '#9c7a5a' : ['#879b70', '#8fa277', '#7f9268'][(a * 7 | 0) % 3]); } }
    for (let a = 256.5; a < 300; a += 0.56) if ((a - 256.5) % 7 < 5.6) busch(a, ['#879b70', '#8fa277', '#7f9268'][(a * 7 | 0) % 3], 0.2, -245.05);
    for (let k = 0; k < 620; k++) { const a = 150.5 + r() * 71.5, p = q(-236.62 + r() * 1.2, a); blatt(...p, HP(...p) + 0.065); } for (let k = 0; k < 130; k++) { const a = 196 + r() * 26, p = q(-235.4 + r() ** 2 * 1.8, a); blatt(...p, HP(...p) + 0.052); }
    for (let k = 0; k < 80; k++) { const p = q(-236.5 + r() * 0.45, 151 + r() * 71); buschel(p[0], p[1], HP(...p) + 0.03, 0.12 + r() * 0.1, 0.18 + r() * 0.14, ['#86a850', '#94b45c', '#7a9a48'][k % 3], 0.13, 30); }
    // bewachsene Böschung hinter dem Gehweg
    for (let a = 150; a < 227; a += 0.85) { const [x, z] = q(-233.05 + (r() - 0.5) * 0.3, a + r() * 0.5); buschel(x, z, H(x, z), 0.5 + r() * 0.2, 0.34 + r() * 0.24, ['#93ad58', '#86a04c', '#a0b866'][(a * 5 | 0) % 3], 0.25, 13); }
    for (let a = 150; a < 214; a += 2.2) { const [x, z] = q(-231.75 + (r() - 0.5) * 0.5, a + r()), h = 0.6 + r() * 0.4; B.strauch(x, H(x, z) + h * 0.6, z, 1.0 + r() * 0.35, h, 1.0 + r() * 0.35, ['#7fa04a', '#6f9142', '#8bab54', '#688a44'][(a * 3 | 0) % 4], { g: 0.36, dichte: 6.2, unten: -0.8, ballen: 5 }); }
    /** Baum weiter weg von der Straße: dichte Krone aus Blattballen mit dunklem Kern, unten breit, oben schmaler */
    const baum = (x, z, { h = 12, frei = 2.6, rad = 3, stamm = 0.19, hex = '#86a04c', g = 1, dichte = 1.6 } = {}) => {
      const y = H(x, z), C = RINDE, L = [], O = h - frei, w0 = r() * 6.28, P = (f, d = 0, w = 0) => [x + Math.cos(w) * d, y + frei + O * f, z + Math.sin(w) * d]; K.stange([x, y - 0.3, z], [x, y + 0.4, z], stamm * 1.5, C, { n: 9, r1: stamm * 1.1, enden: false }); K.stange([x, y + 0.4, z], P(0.3), stamm * 1.1, C, { n: 9, r1: stamm * 0.7, enden: false }); K.stange(P(0.3), P(0.85), stamm * 0.7, C, { n: 6, r1: 0.04, enden: false });
      for (let i = 0; i < 5; i++) K.stange(P(-0.02 + i * 0.05), P(0.16 + i * 0.05, rad * 0.62, w0 + i * 2.4), stamm * 0.42, C, { n: 5, r1: 0.03, enden: false });
      for (const [f, w, n] of [[0.14, 0.92, 4], [0.36, 1, 4], [0.62, 0.76, 3], [0.86, 0.46, 1]]) for (let i = 0; i < n; i++) { const p = P(f + (r() - 0.5) * 0.06, n > 1 ? rad * w * 0.5 : 0, w0 + f * 9 + i * 6.283 / n); L.push([...p, rad * w * 0.58, O * 0.17, 0.86 + f * 0.3 + r() * 0.1]); }
      krone(L, hex, g, dichte, 0.75); B.strauch(...P(0.4), rad * 0.8, O * 0.42, rad * 0.8, hex, { dichte: 0, ballen: 0 }); K.hindKreis(x, z, stamm + 0.08, y - 0.3, y + h * 0.6, 0.7);
    };
    for (const [c, a, h, rad, frei, st] of [[-227.6, 181.3, 15.5, 4.6, 3.2, 0.27], [-229.6, 220.4, 12.5, 3.6, 3, 0.15],                                                      // Böschung
      [-229.9, 243.6, 12.6, 3.5, 2.6, 0.17], [-233.3, 247.6, 12, 3.2, 2.4, 0.16], [-223.5, 245.8, 13.5, 4.2, 2.6, 0.2], [-233.5, 253.6, 12.8, 3.3, 2.4, 0.17], [-234.6, 260.3, 12.4, 3.3, 2.4, 0.17], [-235, 266.9, 13.4, 3.4, 2.5, 0.18], [-235.3, 273.6, 14, 3.5, 2.5, 0.18], [-235.3, 280.4, 14.5, 3.6, 2.6, 0.19], [-235.3, 287.4, 14.5, 3.6, 2.6, 0.19], [-235.4, 294.6, 14, 3.6, 2.6, 0.19], [-235.5, 303, 14, 3.7, 2.6, 0.19], [-235, 312, 14.2, 3.8, 2.6, 0.19], [-234.4, 322, 14.6, 4, 2.6, 0.2],
      [-249.7, 229.6, 14, 5, 3.6, 0.29], [-249.4, 221.6, 12.5, 4.2, 3.4, 0.22], [-251.7, 244.4, 15.5, 5, 3, 0.3], [-246.4, 257.2, 11.5, 3.6, 2.6, 0.18], [-246.3, 264, 12, 3.8, 2.6, 0.19], [-246.4, 271, 12.8, 4, 2.6, 0.19], [-246.5, 278, 13.2, 4, 2.6, 0.19], [-246.6, 285, 13.4, 4, 2.6, 0.19], [-246.6, 292, 14, 4, 2.6, 0.2], [-246.7, 299, 14, 4, 2.6, 0.2], [-246.8, 306, 14.4, 4.1, 2.6, 0.2], [-246.8, 313, 14.2, 4.1, 2.6, 0.2], [-247, 320, 14.2, 4.1, 2.6, 0.2], [-248.6, 327, 13.8, 4.2, 2.6, 0.2]]) baum(...q(c, a), { h, rad, frei, stamm: st, hex: ['#86a04c', '#7c9646', '#8fa853'][(a | 0) % 3], ...(a > 243 ? { g: 1.25, dichte: 1.05 } : {}) });
    // dichtes Gebüsch auf der Böschung bis zur Hecke am Parkplatz (Luftbild), junger Baum im Gras an der Ecke
    for (const [c, a, h, rad] of [[-229.6, 153, 4.6, 2.2], [-229.3, 157.4, 5, 2.4], [-229.2, 162, 5.4, 2.6], [-228.9, 167.5, 6.2, 2.8], [-229, 173, 5.6, 2.7], [-229.4, 178, 4.8, 2.3], [-229.5, 183.6, 4.6, 2.3], [-228.9, 187.5, 6.4, 2.9], [-228.8, 192.8, 7.2, 3.2], [-226.4, 197.5, 8, 3.6], [-228.9, 200, 6.6, 3], [-226.6, 204.5, 8.4, 3.6], [-228.7, 208.8, 7.8, 3.4], [-227.2, 213.8, 6.2, 2.8]]) baum(...q(c, a), { h, rad, frei: 0.7, stamm: 0.12, hex: ['#6f9142', '#7a9a48', '#668740'][(a | 0) % 3], g: 0.85, dichte: 2 });
    { const a = [-309.4, 24.5], b = [-323.2, 36.5], y = (t) => H(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); B.hecke(a, b, 1.2, (t) => y(t) - 0.15, (t) => y(t) + 1.45, '#7b9a50', { g: 0.33, dichte: 8.5 }); B.strauch(-323.1, H(-323.1, 37.3) + 0.8, 37.3, 1.45, 1.1, 1.45, '#7b9a50', { g: 0.34, dichte: 8, unten: -0.85 }); }
    linde(-323.0, 34.5, { h: 6.8, rad: 1.5, frei: 2.3, stamm: 0.07, hex: '#93a957', y: H(-323.0, 34.5), g: 0.42, dichte: 5 });
    // ---------- Verkehrsinsel ----------
    const HI = (x, z) => H(x, z) + 0.2, mI = m, BO = ['#a19f98', '#96948d']; B.gehweg(INSEL, { H: HI, lift: 0, dreh: -0.9 });
    INSEL.forEach((p, i) => { const e = INSEL[(i + 1) % INSEL.length], w = B.wand(p, e), n = Math.max(1, Math.round(w.l / 0.9)); for (let k = 0; k < n; k++) { const m = xz(w, (k + 0.5) * w.l / n, 0), y = H(...m); K.box(m[0], y - 0.1, m[1], w.l / n + 0.02, 0.315, 0.15, w.t[0], w.t[2], farbe(BO[(i + k) % 2])); } });
    { const kreis = Array.from({ length: 14 }, (_, i) => { const w = i / 14 * 6.283, [x, z] = mI(-240.62, 222.75); return [x + Math.cos(w) * 0.56, z + Math.sin(w) * 0.56]; }); B.boden('asphalt', kreis, { H: HI, lift: 0.015, col: farbe('#77766a') }); B.boden('asphalt', [mI(-241.5, 224.7), mI(-239.75, 224.7), mI(-239.75, 226.95), mI(-241.5, 226.95)], { H: HI, lift: 0.015, col: farbe('#7a5a45') }); }
    /** blauer Pfeil an der Insel, vorn mit rot-weißer Bake, hinten auf dem Rohrbügel */
    const pfeil = (c, a, vor, bake) => {
      const [x, z] = mI(c, a), y = HI(x, z), d = [0.623 * vor, -0.782 * vor], t = [-d[1], d[0]], W = (o, l) => B.wand([x - t[0] * l / 2 + d[0] * o, z - t[1] * l / 2 + d[1] * o], [x + t[0] * l / 2 + d[0] * o, z + t[1] * l / 2 + d[1] * o]), vorn = W(0.06, 0.6), aus = vorn.n[0] * d[0] + vorn.n[2] * d[1] > 0 ? vorn : B.wand(vorn.b, vorn.a), ruck = B.wand(aus.b, aus.a);
      B.tafel(aus, 'z_pf', 0, 0.6, y + 0.92, y + 1.52, 0.004); B.tafel(ruck, 'z_rund', 0, 0.6, y + 0.92, y + 1.52, 0.004, farbe('#8b9395'));
      if (bake) { K.stange([x, y - 0.1, z], [x, y + 1.3, z], 0.032, STAHL, { n: 8 }); const f = W(0.075, 0.27), F2 = f.n[0] * d[0] + f.n[2] * d[1] > 0 ? f : B.wand(f.b, f.a), G2 = B.wand(F2.b, F2.a); B.tafel(F2, 'z_bk', 0, 0.27, y + 0.0, y + 0.9, 0.004); B.kasten(G2, 0, 0.27, y, y + 0.9, 0, 0.03, farbe('#d9d8d2')); }
      else { const P = (s, h) => [x + t[0] * s, y + h, z + t[1] * s]; K.zug([P(-0.2, -0.1), P(-0.2, 1.2), P(-0.14, 1.37), P(0, 1.44), P(0.14, 1.37), P(0.2, 1.2), P(0.2, -0.1)], 0.03, STAHL, { n: 8 }); }
      K.hindKreis(x, z, 0.16, y - 0.3, y + 1.5, 0.4);
    };
    pfeil(-240.65, 222.75, -1, true); pfeil(-240.65, 226.3, 1, false);
    const haufen = (c, a, rc, ra, n) => { for (let k = 0; k < n; k++) { const w = r() * 6.28, d = Math.sqrt(r()), p = m(c + Math.cos(w) * d * rc, a + Math.sin(w) * d * ra); blatt(p[0], p[1], H(...p) + 0.1 + r() * 0.02); } }; haufen(-240.7, 220.95, 0.75, 0.75, 300); haufen(-240.75, 218.95, 0.42, 0.24, 90); haufen(-240.7, 216.8, 0.55, 0.2, 90); { for (let k = 0; k < 170; k++) { const p = mI(-241.45 + r() * 1.65, 224.7 + r() * 2.3); blatt(...p, HI(...p) + 0.03); } }
    // ---------- Ecke Schulstraße: gemauertes Beet, Geländer ----------
    { const M = [m(-236.5, 225.25), m(-235.1, 225.05), m(-234.9, 227.0), m(-236.3, 227.2)], y = Math.min(...M.map((p) => Hb(...p))), top = Math.max(...M.map((p) => Hb(...p))) + 0.5, ST = farbe('#b3aa9c'), KA = farbe('#c4c1b8'); M.forEach((p, i) => { const w = B.wand(p, M[(i + 1) % 4]), v = w.n[0] * (M[0][0] + M[2][0] - 2 * p[0]) + w.n[2] * (M[0][1] + M[2][1] - 2 * p[1]) > 0 ? B.wand(w.b, w.a) : w; B.mauer('bruchstein', v, [0, v.l, y - 0.4, top], ST, [], { fest: false }); K.balken(v.E(0.0, top + 0.03, -0.14), v.E(v.l, top + 0.03, -0.14), 0.36, 0.07, KA); });
      B.platte('asphalt', M, top - 0.03, B.AUF, farbe('#5d4a3b')); K._ring(M, y - 0.4, top + 0.06, 1.2); const [x, z] = [(M[0][0] + M[2][0]) / 2, (M[0][1] + M[2][1]) / 2]; for (const [a, b] of [[0, 0], [0.35, 0.3], [-0.35, -0.25]]) V.staude(x + a, z + b, 0.26, 0.24, '#86a552', null, { y: top - 0.05 }); }
    const gel = (P, h) => { const p = P.map(([x, z]) => [x, Hb(x, z), z]); B.gelaender(p, h, STAHL, { stab: 0, riegel: [h * 0.52], pfosten: 1.0, rad: 0.026 }); };
    gel([[-347.05, 43.75], [-346.5, 42.65], [-346.1, 41.65], [-345.8, 40.65], [-345.72, 39.7], [-345.8, 38.8]], 0.9); gel([[-339.6, 27.9], [-338.6, 28.5], [-337.5, 28.8], [-336.3, 28.6], [-335.2, 28.0]], 0.9); gel([m(-244.6, 224.5), m(-244.6, 229.2)], 0.95);
    // ---------- Kapellenweg-Seite: hohe Hecke, Laterne mit Vorfahrtschild ----------
    { const a = m(-247.05, 229.3), b = m(-247.25, 217.6), y = (t) => Hb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); B.hecke(a, b, 1.25, (t) => y(t) - 0.1, (t) => y(t) + 1.85, '#7f9f5c', { g: 0.27, dichte: 15 }); for (let k = 0; k < 150; k++) { const p = m(-246.35 + r() ** 2 * 0.9, 217.8 + r() * 11.6); blatt(...p, HP(...p) + 0.05); } }
    { const [x, z] = m(-246.28, 227.4); V.laterne(x, z, -0.782, -0.623, { h: 3.85, hex: '#4d5256' }); V.zeichen(x + 0.04, z - 0.05, -0.623, 0.782, [['z_vs', 0.62, 0.62, 2.35]], { h: 0.05 }); }
    // ---------- gegenüberliegende Ecke Kapellenweg: Radweg-Schild, Kettenpfosten, Umleitung, Wegweiser, Absperrung ----------
    /** runde Scheibe am Pfosten: vorn mit Bild (oder leer), hinten grau */
    const scheibe = (x, z, d, y, h, bild, hex = '#a8aeb0') => { const g = Hb(x, z), l = Math.hypot(...d), n = [d[0] / l, d[1] / l], u = [-n[1], n[0]], w = (o) => B.wand([x - u[0] * 0.3 + n[0] * o, z - u[1] * 0.3 + n[1] * o], [x + u[0] * 0.3 + n[0] * o, z + u[1] * 0.3 + n[1] * o]); K.stange([x, g - 0.3, z], [x, g + h, z], 0.032, farbe(hex), { n: 8 }); K.hindKreis(x, z, 0.06, g - 0.3, g + h, 0.3); const X = w(0.05), v = X.n[0] * n[0] + X.n[2] * n[1] > 0 ? X : B.wand(X.b, X.a); if (bild) B.tafel(v, bild, 0, 0.6, g + y - 0.3, g + y + 0.3, 0.006); B.tafel(B.wand(v.b, v.a), 'z_rund', 0, 0.6, g + y - 0.3, g + y + 0.3, 0.004, farbe('#6f777a')); };
    const her = [-0.62, 0.78]; scheibe(-326.9, 31.6, her, 1.95, 2.3, 'z_gr');
    { const P = [[-327.85, 31.8], [-328.5, 33.2], [-328.8, 34.7], [-328.65, 36.2]], RO = farbe('#c9372f'), WE = farbe('#f0efea'); P.forEach(([x, z], i) => { const y = Hb(x, z); for (let k = 0; k < 4; k++) K.stange([x, y + k * 0.22, z], [x, y + (k + 1) * 0.22, z], 0.04, k % 2 ? WE : RO, { n: 8 }); K.hindKreis(x, z, 0.05, y - 0.2, y + 0.88, 0.2); if (i) { const [u, v] = P[i - 1], g = Hb(u, v); K.zug(Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [u + (x - u) * t, (g + (y - g) * t) + 0.82 - Math.sin(t * Math.PI) * 0.16, v + (z - v) * t]; }), 0.012, k0(i, RO, WE), { n: 5 }); } }); function k0(i, a, b) { return i % 2 ? a : b; } }
    { const [x, z] = [-327.0, 34.1], y = Hb(x, z), l = Math.hypot(...her), n = [her[0] / l, her[1] / l], t = [-n[1], n[0]]; for (const s of [-0.62, 0.62]) K.stange([x + t[0] * s, y - 0.2, z + t[1] * s], [x + t[0] * s, y + 2.45, z + t[1] * s], 0.035, STAHL, { n: 7 }); V.zeichen(x, z, ...her, [['z_um', 2.1, 0.95, 1.85]], { h: 0.05 });
      const u = [-325.2, 35.0], g = Hb(...u); for (const s of [-0.7, 0.7]) K.stange([u[0] + t[0] * s, g - 0.2, u[1] + t[1] * s], [u[0] + t[0] * s, g + 1.62, u[1] + t[1] * s], 0.035, STAHL, { n: 7 }); for (let k = 0; k < 4; k++) { const w = B.wand([u[0] - t[0] * 0.875 + n[0] * 0.06, u[1] - t[1] * 0.875 + n[1] * 0.06], [u[0] + t[0] * 0.875 + n[0] * 0.06, u[1] + t[1] * 0.875 + n[1] * 0.06]), v = w.n[0] * n[0] + w.n[2] * n[1] > 0 ? w : B.wand(w.b, w.a); B.tafel(v, 'z_ww', 0, 1.75, g + 0.3 + k * 0.32, g + 0.6 + k * 0.32, 0.004); B.kasten(v, 0, 1.75, g + 0.3 + k * 0.32, g + 0.6 + k * 0.32, -0.03, 0, farbe('#b9bdbc')); }
      const s = B.wand([-325.5, 39.5], [-324.2, 40.55]), S = s.n[0] < 0 ? s : B.wand(s.b, s.a), h = Hb(-324.85, 40.0); for (const k of [0.35, 0.95]) { B.tafel(S, 'z_ab', 0, S.l, h + k, h + k + 0.25, 0.02); B.kasten(S, 0, S.l, h + k, h + k + 0.25, -0.02, 0.018, farbe('#e8e6e0')); } for (const k of [0.05, S.l - 0.05]) { K.stange(S.E(k, h - 0.05, 0), S.E(k, h + 1.25, 0), 0.025, STAHL, { n: 6 }); K.box(S.E(k, 0, 0)[0], h, S.E(k, 0, 0)[2], 0.7, 0.1, 0.35, S.n[0], S.n[2], farbe('#3d3f41')); } K.stange(S.E(0.05, h + 1.27, 0), S.E(0.05, h + 1.45, 0), 0.085, farbe('#ea8a1e'), { n: 10 }); K.hindLinie(S.E(0, 0, 0), S.E(S.l, 0, 0), 0.1, h - 0.2, h + 1.2, 0.5); }
    // Schild an der Ecke Schulstraße, von hinten zu sehen
    { const [x, z] = [-347.65, 40.75]; scheibe(x, z, [0.55, -0.83], 1.6, 1.95, 'z_gr', '#3f5a4a'); }
  },
};
