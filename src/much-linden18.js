/**
 * Lindenstraße 16 (weiß) und 18 (Schiefer), Straßenseite gegenüber der Bücherei, nach Svens Street-View-Bild vom 26.12.2026. Maße abgeschätzt, Dach und übrige Seiten wie im amtlichen Modell.
 */
import { farbe, wand, finde, xz, linieWeg } from './much-strasse.js?v=3';

const A = [417.11, 27.47], M = [416.23, 32.12], E = [414.19, 42.98], WE = wand(A, M), S = wand(M, E), F = -11.95;
const RAHMEN = '#efeee9', GLAS = ['#59616a', '#2f353b'];
const felder = { l18_d: [2.1, 1.25, 80], l18_e: [1.12, 1.25, 80], l18_t: [1.5, 2.4, 80], l18_k: [1.2, 1.7, 60], l18_g: [0.7, 0.8, 60], l18_r: [1.0, 1.25, 70], l18_h: [0.85, 2.1, 80] };
function malen(feld) {
  const fluegel = (p, x, y, w, h) => { p.R(x, y, w, h, RAHMEN); p.glas(x + 0.05, y + 0.05, w - 0.1, h - 0.1, ...GLAS); p.G(x + 0.05, y + 0.05, w - 0.1, h * 0.55, 'rgba(236,234,226,0.7)', 'rgba(236,234,226,0.4)'); for (let i = 0.08; i < w - 0.08; i += 0.07) p.R(x + i, y + 0.05, 0.02, h * 0.55, 'rgba(110,110,106,0.25)'); };
  const fenster = (p, b, h, n) => { p.R(0, 0, b, h, '#f3f2ee'); p.R(0, 0, b, 0.02, '#a5a39d'); const w = (b - 0.2 - (n > 2 ? 0.1 : 0)) / n; for (let i = 0; i < n; i++) fluegel(p, 0.1 + i * w + (n > 2 && i > 1 ? 0.1 : 0), 0.11, w, h - 0.2); p.R(0, h - 0.07, b, 0.07, '#e2e0da'); };
  feld('l18_d', (p, b, h) => fenster(p, b, h, 4)); feld('l18_e', (p, b, h) => fenster(p, b, h, 2));
  feld('l18_t', (p, b, h) => {
    p.R(0, 0, b, h, '#efeee9'); p.R(0.17, 0.17, b - 0.34, h, '#5e2224'); for (const x of [0.2, 0.5, 1.0]) { const w = x === 0.5 ? 0.48 : 0.28; p.R(x, 0.2, w, h - 0.22, '#6b2a2b'); p.R(x, 0.2, 0.015, h, '#431719'); p.R(x + 0.06, 1.15, w - 0.12, 0.95, '#5b2224'); p.R(x + 0.07, 1.17, w - 0.14, 0.9, '#702e2f'); }
    p.glas(0.57, 0.32, 0.34, 0.36, '#4a4a4c', '#2a2c2f'); p.glas(0.25, 0.34, 0.17, 0.3, '#4a4a4c', '#2a2c2f'); p.glas(1.06, 0.34, 0.17, 0.3, '#4a4a4c', '#2a2c2f'); p.R(0.92, 1.25, 0.035, 0.2, '#d8cfae'); p.R(0.24, 1.0, 0.2, 0.26, '#2c2d30'); p.R(0.65, 0.04, 0.16, 0.11, '#26292d');
  });
  feld('l18_k', (p, b, h) => { p.R(0, 0, b, h, '#8d918c'); p.R(0.08, 0.1, b - 0.16, h, '#a9afa9'); for (let x = 0.08; x < b - 0.1; x += 0.13) p.R(x, 0.1, 0.012, h, '#6f7571'); p.R(b / 2 - 0.02, 0.1, 0.04, h, '#7f8580'); });
  feld('l18_g', (p, b, h) => { p.R(0, 0, b, h, '#77797a'); p.R(0.06, 0.06, b - 0.12, h - 0.12, '#8794a0'); for (let y = 0.1; y < h - 0.1; y += 0.07) p.R(0.06, y, b - 0.12, 0.012, '#66727d'); });
  feld('l18_r', (p, b, h) => { p.R(0, 0, b, h, '#e9e7e0'); p.R(0.09, 0.09, b - 0.18, h - 0.17, '#b5543c'); for (let y = 0.1; y < h - 0.1; y += 0.05) p.R(0.09, y, b - 0.18, 0.012, '#8e3f2c'); });
  feld('l18_h', (p, b, h) => { p.R(0, 0, b, h, '#6d3f22'); p.R(0.06, 0.05, b - 0.12, h, '#85502c'); p.glas(0.16, 0.18, b - 0.32, 0.5, '#4b4038', '#2f2824'); for (const y of [0.85, 1.45]) { p.R(0.16, y, b - 0.32, 0.5, '#6d3f22'); p.R(0.19, y + 0.03, b - 0.38, 0.44, '#8e5832'); } p.R(0.1, 1.05, 0.03, 0.14, '#d9cf9f'); });
}

export default {
  name: 'Lindenstraße 16 und 18', linden: true, felder, malen,
  umbauen(haeuser) { const a = finde(haeuser, 'UrJd'), b = finde(haeuser, 'UrA8'); if (!a || !b) return false; linieWeg(a, A, M); linieWeg(b, M, E); return b; },
  bauen(B) {
    const { K, Hb } = B, WS = farbe('#eeece5'), CR = farbe('#e9e4d6'), SCH = farbe('#a3a7a8'), ST = farbe('#b59a72'), ZI = farbe('#8b8f90'), GR = farbe('#9a958b'), ZG = farbe('#8c4a3a');
    const f = (a, e, y0, y1, bild, col = WS, m = {}) => ({ q: [a, e, y0, y1], bild, tief: 0.03, col, bank: { col, vor: 0.05, dick: 0.05, ueber: 0.03 }, ...m }), tuer = { bank: undefined };
    const top = (s) => -7.02 + 0.42 * s / S.l;
    // ---- Schiefer oben, Bruchstein unten ----
    B.mauer('schiefer', S, [[0, F], [S.l, F], [S.l, top(S.l)], [0, top(0)]], SCH, [f(0.85, 2.95, -8.5, -7.25, 'l18_d'), f(4.7, 5.82, -8.45, -7.2, 'l18_e'), f(7.0, 8.12, -8.4, -7.15, 'l18_e'), f(8.95, 10.07, -8.35, -7.1, 'l18_e'), f(0.8, 2.9, -11.0, -9.75, 'l18_d'), f(4.45, 5.95, F, -9.55, 'l18_t', WS, tuer), f(7.1, 8.22, -11.0, -9.75, 'l18_e'), f(8.75, 9.87, -11.0, -9.75, 'l18_e')], { o: 0.06 });
    B.kasten(S, 0, S.l, F - 0.07, F, 0, 0.1, farbe('#5e6466'));
    B.mauer('bruchstein', S, [0, S.l, -15.5, F], ST, [f(7.5, 8.7, -14.0, -12.3, 'l18_k', ST, tuer), f(9.5, 10.2, -13.3, -12.5, 'l18_g', ST), f(6.2, 6.7, -13.2, -12.5, 'l18_g', ST)], { o: 0.02 });
    for (const s of [0, 3.75, 6.25, S.l - 0.3]) B.flaeche('schiefer', S, [[s, F], [s + 0.3, F], [s + 0.3, top(s) - 0.02], [s, top(s) - 0.02]], { o: 0.075, col: farbe('#8d9294') });   // Lisenen
    for (const [s, w] of [[1.4, 0.8], [2.4, 0.8], [5.26, 1.0], [7.56, 1.0], [9.51, 1.0]]) B.flaeche('schiefer', S, [[s, -9.15], [s + w / 2, -8.56], [s - w / 2, -8.56]], { o: 0.075, col: farbe('#c3c7c7') });          // Zierfelder unter den Fenstern
    // ---- weißes Haus ----
    B.mauer('putz', WE, [0, WE.l, -11.95, -6.9], CR, [f(1.2, 2.2, -8.5, -7.25, 'l18_r', WS), f(3.05, 4.05, -8.5, -7.25, 'l18_r', WS), f(1.1, 2.1, -11.0, -9.75, 'l18_r', WS), f(3.2, 4.05, -11.9, -9.8, 'l18_h', WS, tuer)], { o: 0.06 }); B.mauer('putz', WE, [0, WE.l, -15, -11.95], farbe('#b9b3a4'), [], { o: 0.06 });
    // ---- Rinne und Fallrohr ----
    B.rinne(WE.E(-0.1, -6.9, 0.14), WE.E(WE.l, -6.9, 0.14), 0.07, ZI); B.rinne(S.E(0, -7.02, 0.16), S.E(S.l + 0.1, -6.6, 0.16), 0.07, ZI); B.fallrohr(S, 6.12, -6.95, 0.16, Hb(...xz(S, 6.1, 0.3)), { col: ZI });
    // ---- Haustreppe: Podest, Weg, Stufen bis zum Boden ----
    const tr = (s0, s1, o0, o1, y) => B.stufe([[s0, o0], [s1, o0], [s1, o1], [s0, o1]].map(([s, o]) => xz(S, s, o)), y, -15.5, GR, { stoff: 'beton' }); let y = F - 0.03, o = 0.08; tr(4.35, 6.05, o, 0.8, y); o = 0.8;
    for (let i = 0; i < 3; i++) { y -= 0.17; tr(4.35, 6.05, o, o + 0.32, y); o += 0.32; } y -= 0.17; tr(4.35, 6.05, o, o + 1.3, y); o += 1.3; const op = o, yp = y;
    for (let i = 0; i < 9 && y - 0.17 > Hb(...xz(S, 5.2, o + 0.3)); i++) { y -= 0.17; tr(4.35, 6.05, o, o + 0.33, y); o += 0.33; }
    const g = (s, q, h) => S.E(s, h, q); B.gelaender([g(5.95, 0.15, F), g(5.95, 0.8, F), g(5.95, 1.76, F - 0.54), g(5.95, op, yp), g(5.95, o, y)], 0.9, farbe('#a7acad'));
    // ---- Vorgarten: Mauer mit Ziegelpfeilern und zwei Rohren ----
    const YG = yp + 0.05, P = [[4.25, 0.35], [4.25, 1.75], [4.25, op + 0.5], [1.6, op + 0.5], [-0.9, op + 0.5], [-0.9, 1.2]], T = (p, q) => { const a = xz(S, ...p), b = xz(S, ...q); return wand(a, b); };
    B.boden('asphalt', [[4.2, 0.1], [4.2, op + 0.5], [-0.9, op + 0.5], [-0.9, 0.1]].map((p) => xz(S, ...p)), { lift: 0, col: farbe('#6f7d48'), H: () => YG - 0.12 });
    P.forEach((p, i) => { const [x, z] = xz(S, ...p); K.box(x, YG - 0.1, z, 0.36, 0.95, 0.36, S.t[0], S.t[2], ZG); for (let h = 0; h < 0.85; h += 0.08) K.box(x, YG - 0.02 + h, z, 0.366, 0.012, 0.366, S.t[0], S.t[2], farbe('#6b382d')); K.box(x, YG + 0.85, z, 0.42, 0.06, 0.42, S.t[0], S.t[2], farbe('#83796b')); if (i === P.length - 1) return;
      const Q = T(p, P[i + 1]), q = [xz(Q, 0, 0.14), xz(Q, Q.l, 0.14), xz(Q, Q.l, -0.14), xz(Q, 0, -0.14)]; q.forEach((v, j) => { const w = wand(v, q[(j + 1) % 4]); B.mauer('bruchstein', w, [0, w.l, -15.5, YG], farbe('#a08a6b')); }); B.stufe(q, YG + 0.04, YG, farbe('#a39a8a'), { stoff: 'beton' });
      for (const h of [0.35, 0.65]) K.stange(Q.E(0, YG + h, 0), Q.E(Q.l, YG + h, 0), 0.03, farbe('#9aa1a6'), { n: 7 }); });
    // ---- Rhododendron, geschnittene Platane am Eingang der 16, kleiner Baum vor der 18 ----
    { const [x, z] = xz(S, -2.6, op + 0.2), h = Hb(x, z); B.strauch(x, h + 1.05, z, 1.35, 1.15, 1.35, '#5d7a3a', { g: 0.3, dichte: 16 }); B.strauch(x, h + 1.12, z, 1.42, 1.2, 1.42, '#c07ad6', { g: 0.24, dichte: 13, unten: -0.7, kern: false }); }
    const baum = (s, q, hs, kr) => { const [x, z] = xz(S, s, q), h = Hb(x, z), T = farbe('#6f6250'); K.zug([[x, h - 0.2, z], [x + 0.05, h + hs * 0.6, z], [x, h + hs, z]], 0.11, T, { n: 8 }); for (const [dx, dy, dz, r] of kr) { K.stange([x, h + hs * 0.8, z], [x + dx, h + hs + dy, z + dz], 0.06, T, { n: 6 }); B.strauch(x + dx, h + hs + dy, z + dz, r, r * 0.75, r, '#7fa03e', { g: 0.28, dichte: 20 }); } K.hindKreis(x, z, 0.12, h, h + hs, 1); };
    baum(8.3, 1.9, 2.1, [[0, 0.5, 0, 0.75], [0.5, 0.1, 0.35, 0.5], [-0.45, 0.15, -0.4, 0.5]]); baum(-1.4, 1.9, 2.0, [[0, 0.35, 0, 0.7], [0.25, 0.3, -1.1, 0.65], [-0.2, 0.3, 1.2, 0.65]]);
  },
};
