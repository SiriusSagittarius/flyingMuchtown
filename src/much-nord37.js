/**
 * Hauptstraße 37 bis 53 und Wok Mei, nach Svens Street-View-Bildern vom 26.12.2026. Ganz gebaut sind die Straßenseiten von 39, 41 (levanta),
 * Durchgang Haas, 43 (Kiosk, Café, MEDO), 49 (Fahrschule) und Wok Mei; bei 37 und 51/53 bleiben die gemalten Ladenfronten (much-shops.js), oben kommen Blendband, Schieferkante und
 * Rinnen davor. Dazu Balkone (43), Kartentafel im Park, Mauer vor dem Schotterplatz. Maße geschätzt.
 */
import { felder37, malen37, umbauen37, bauen37 } from './much-nord51.js?v=6';
import { farbe, wand, finde, xz, ohneGaube, teile, begraben, linieWeg } from './much-strasse.js?v=3';
import { seite, gitter, schrift } from './much-lindenteile.js?v=4';
import { warenFelder, warenMalen } from './much-nord37bilder.js?v=3';

const WS = farbe('#f1f0ec'), PU = farbe('#d3d0c8'), SCH = farbe('#757c84'), DU = farbe('#3b3531'), ZI = farbe('#8b8f90'), GN = farbe('#49544f');
const f = (a, e, y0, y1, bild, col = WS, m = {}) => ({ q: [a, e, y0, y1], bild, tief: 0.05, col, bank: { col, vor: 0.05, dick: 0.05, ueber: 0.03 }, ...m });


const GRANIT = farbe('#91887e'), RAHM = farbe('#eeeeea'), GLASGRAU = farbe('#9fa3a6'), DUNKEL = farbe('#2c2e31'), TOPF = farbe('#4a4e53');
/** Loch in der Wand mit Bild ganz hinten; davor kommt mit sprossen() ein echter Rahmen */
export const loch = (a, e, y0, y1, bild, tief, col, m = {}) => ({ q: [a, e, y0, y1], bild, tief, col, ...m });
/** Rahmen im Loch: außen herum, senkrecht bei s, waagerecht bei y; o = Lage hinter der Wand */
export const sprossen = (B, W, [a, e, y0, y1], { s = [], y = [], col = RAHM, o = -0.1, b = 0.07, d = 0.07, unten = true } = {}) => {
  const k = (s0, s1, u, h) => B.kasten(W, s0, s1, u, h, o - d, o, col);
  k(a, a + b, y0, y1); k(e - b, e, y0, y1); k(a, e, y1 - b, y1); if (unten) k(a, e, y0, y0 + b); for (const v of s) k(v - b / 2, v + b / 2, y0, y1); for (const v of y) k(a, e, v - b / 2, v + b / 2);
};
export const stufen = (B, W, s0, s1, liste, unten, col) => { for (const [o0, o1, y] of liste) B.stufe([[s0, o0], [s1, o0], [s1, o1], [s0, o1]].map(([s, o]) => xz(W, s, o)), y, unten, col, { stoff: 'beton' }); };
export const griff = (B, W, s, y, o) => B.kasten(W, s - 0.018, s + 0.018, y, y + 0.45, o, o + 0.05, farbe('#c5c8ca'));
export const kuebel = (B, x, z, h, hoch, c = '#3f7a38') => { B.K.box(x, h, z, 0.36, 0.42, 0.36, 1, 0, TOPF); B.strauch(x, h + 0.42 + hoch / 2, z, 0.27, hoch / 2, 0.27, c, { g: 0.18, dichte: 16 }); };
const tisch = (B, W, s, o, y) => { const { K } = B, [x, z] = xz(W, s, o), H = farbe('#7b4a30'), M = farbe('#33363a'); K.stange([x, y, z], [x, y + 0.72, z], 0.03, M, { n: 6 }); K.box(x, y, z, 0.4, 0.03, 0.4, 1, 0, M); K.box(x, y + 0.72, z, 0.75, 0.04, 0.65, W.t[0], W.t[2], H);
  for (const d of [-0.68, 0.68]) { const [a, c] = xz(W, s + d, o); K.box(a, y + 0.43, c, 0.4, 0.04, 0.42, W.t[0], W.t[2], H); for (const u of [-0.17, 0.17]) for (const v of [-0.17, 0.17]) { const p = xz(W, s + d + u, o + v); K.stange([p[0], y, p[1]], [p[0], y + 0.43, p[1]], 0.014, M, { n: 4 }); } B.kasten(W, s + d + (d < 0 ? -0.2 : 0.16), s + d + (d < 0 ? -0.16 : 0.2), y + 0.55, y + 0.88, o - 0.2, o + 0.2, H); } };

let da43;
export const haupt43 = {
  name: 'Hauptstraße 43', nord: true,
  felder: { ...warenFelder, n43_e: [1.9, 1.5, 70], n43_s: [0.7, 1.5, 70], n43_f: [1.3, 1.3, 70], n43_g: [2.0, 1.0, 50], n43_t: [1.2, 1.3, 70] },
  malen(feld) {
    warenMalen(feld); const gl = ['#66737a', '#363e42'];
    feld('n43_e', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f1f0ec', fl: 3, spr: [1, 3], d: 0.06, glas: gl })); feld('n43_s', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f1f0ec', fl: 1, spr: [1, 3], d: 0.06, glas: gl })); feld('n43_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f1f0ec', fl: 2, spr: [1, 2], d: 0.06, glas: gl }));
    feld('n43_g', (p, b, h) => { p.R(0, 0, b, h, '#7f8f8b'); for (let y = 0.04; y < h; y += 0.12) p.R(0, y, b, 0.05, '#5e6e6a'); for (let x = 0; x < b; x += 0.12) p.R(x, 0, 0.025, h, '#a9b5b1'); });
    feld('n43_t', (p, b, h) => { p.R(0, 0, b, h, '#eef0ee'); p.R(0.05, 0.05, b - 0.1, 0.2, '#d9dcd8'); for (const [i, c] of [[0, '#d9862f'], [1, '#c9c9c5'], [2, '#5b7a99'], [3, '#d9862f']]) { p.R(0.1, 0.32 + i * 0.23, b - 0.2, 0.17, '#dfe2df'); p.R(0.14, 0.36 + i * 0.23, 0.35, 0.09, c); p.R(0.55, 0.38 + i * 0.23, 0.45, 0.03, '#7c8083'); } });
  },
  umbauen(h, g) { da43 = finde(h, 'AL2Yc0000g') || h.find((b) => b.id.endsWith('000g')); if (!da43) return false; ohneGaube(g, da43); begraben(da43, (q) => q.every(([x, z]) => z > -56.5 && x > 110.9 && x < 139.8)); return da43; },
  bauen(B) {
    const { K } = B, T = teile(B), Y0 = 4.35, YB = 10.35;
    // vier Erker: Vorderseite, zwei schräge Seiten, zwei Wangen; oben ein Schiefertürmchen
    const E = [[111.0, 111.5, 113.5, 114.1, -56.0, -55.45, -55.9], [118.7, 119.3, 121.3, 121.9, -55.7, -55.1, -55.6], [124.8, 125.3, 127.3, 127.9, -55.5, -54.85, -55.3], [130.8, 131.3, 133.4, 134.0, -55.2, -54.55, -55.0]];
    for (const [a, b, c, d, za, zv, zd] of E) {
      const P = [[a - 0.1, za - 1.0], [a - 0.1, za + 0.05], [b - 0.05, zv + 0.17], [c + 0.05, zv + 0.17], [d + 0.1, zd + 0.05], [d + 0.1, zd - 1.0]];
      for (let i = 0; i < 5; i++) { const W = wand(P[i], P[i + 1]), l = W.l, o = i === 2 ? [f(0.12, l - 0.12, 5.75, 7.2, 'n43_e'), f(0.12, l - 0.12, 8.65, 10.1, 'n43_e')] : i === 1 || i === 3 ? [f(0.08, l - 0.08, 5.75, 7.2, 'n43_s'), f(0.08, l - 0.08, 8.65, 10.1, 'n43_s')] : []; B.mauer('putz', W, [0, l, Y0, YB], PU, o, { fest: false }); B.kasten(W, 0, l, YB - 0.04, YB + 0.12, -0.05, 0.12, farbe('#5a6067')); }
      B.stufe(P, Y0, Y0 - 0.1, PU, { stoff: 'putz' });
      const cx = (a + d) / 2, cz = za - 0.65, R = P.map(([x, z]) => [cx + (x - cx) * 1.12, YB + 0.1, cz + (z - cz) * 1.12]); R.push([cx, YB + 0.1, za - 2.4]); for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length], W = wand([p[0], p[2]], [q[0], q[2]]), [s, o] = W.lage(cx, cz), n = [W.n[0] * 0.8, 0.6, W.n[2] * 0.8]; K.tri(p, q, [cx, 12.3, cz], n, farbe(['#4b5158', '#555b62', '#5d646b', '#565c63', '#4d5359', '#444a50', '#444a50'][i])); }
    }
    // glatte Wand dazwischen
    for (const [a, za, b, zb, o] of [[114.1, -56.4, 118.7, -56.2, [f(1.6, 2.9, 5.8, 7.1, 'n43_f')]], [121.9, -56.0, 124.8, -55.9, []], [127.9, -55.8, 130.8, -55.6, []]]) { const W = wand([a, za + 0.16], [b, zb + 0.16]); B.mauer('putz', W, [0, W.l, Y0, 9.7], PU, o, { fest: false }); B.rinne(W.E(0, 9.72, 0.12), W.E(W.l, 9.72, 0.12), 0.07, ZI); }
    { const W = wand([134.0, -55.34], [134.95, -55.3]); B.mauer('putz', W, [0, W.l, Y0, 9.7], PU, [], { fest: false }); }
    for (const [x, z] of [[118.4, -56.05], [124.5, -55.75], [130.5, -55.5]]) K.stange([x, 4.35, z], [x, 9.7, z], 0.05, farbe('#6b4a3c'), { n: 8 });
    // ---- Erdgeschoss zwischen Granitpfeilern: Tonnen, Ausstellung, Kiosk, Café; Glas liegt zurück ----
    { const G = wand([110.95, -56.2], [134.88, -55.12]), L = G.l, O = 4.0, q = { a: [0.12, 1.4, 1.4, O], b: [1.65, 7.2, 1.98, O], c: [7.75, 12.2, 1.62, O], d: [12.75, 17.7, 1.3, O], e: [18.25, 23.45, 1.08, O] };
      B.mauer('beton', G, [0, L, 0.2, 4.36], GRANIT, [loch(...q.a, 'w_dunkel', 1.6, DUNKEL), loch(...q.b, 'w_ausst', 0.5, RAHM), loch(...q.c, 'w_deko', 0.9, GRANIT), loch(...q.d, 'w_kiosk', 1.1, GRANIT), loch(...q.e, 'w_cafe', 1.3, GRANIT)]);
      const teilen = (a, e, n) => Array.from({ length: n - 1 }, (_, i) => a + (e - a) * (i + 1) / n);
      sprossen(B, G, q.b, { s: teilen(q.b[0], q.b[1], 6), y: [3.42] }); sprossen(B, G, q.c, { s: teilen(q.c[0], q.c[1], 5), y: [3.42], o: -0.5 }); sprossen(B, G, q.d, { s: [14.1, 15.0, 15.9, 16.8], y: [3.42], o: -0.6 }); sprossen(B, G, q.e, { s: [19.3, 20.3, 21.35, 22.4], y: [3.42], o: -0.75, col: GLASGRAU });
      griff(B, G, 15.8, 2.1, -0.58); griff(B, G, 19.2, 1.9, -0.73); B.kasten(G, 0, L, 4.0, 4.06, 0, 0.05, farbe('#7d756c')); B.kasten(G, 0, L, 4.3, 4.38, 0, 0.08, PU);
      B.tafel(G, 'w_kangoo', 13.2, 17.2, 3.5, 3.9, -0.585); B.tafel(G, 'w_kangoo', 8.3, 11.6, 3.52, 3.85, -0.485);
      for (const [s, c, k] of [[0.42, '#3f6b3f', '#335a33'], [1.05, '#3a3d3f', '#e0b52c']]) { const [x, z] = xz(G, s, -0.6); K.box(x, B.Hb(x, z) - 0.05, z, 0.52, 1.0, 0.55, G.t[0], G.t[2], farbe(c)); K.box(x, B.Hb(x, z) + 0.95, z, 0.56, 0.07, 0.6, G.t[0], G.t[2], farbe(k)); }
      // Podest vor Kiosk und Café, eine Stufe zum Gehweg
      stufen(B, G, 7.75, 12.2, [[-0.5, 0.1, 1.58]], 0.2, farbe('#8a5a4c')); stufen(B, G, 12.2, 18.0, [[-0.6, 0.45, 1.28]], 0.2, farbe('#8a5a4c')); stufen(B, G, 18.0, L, [[-0.75, 0.5, 1.06]], 0.2, farbe('#a5a199'));
      // Kartenständer, Tische, Briefkasten, Pflanze
      for (const s of [13.3, 16.5, 17.2]) { const [x, z] = xz(G, s, 0.12); K.stange([x, 1.28, z], [x, 3.05, z], 0.025, ZI, { n: 6 }); for (let i = 0; i < 4; i++) { const w = i * Math.PI / 2 + 0.4, u = wand([x + 0.2 * Math.cos(w) - 0.18 * Math.sin(w), z + 0.2 * Math.sin(w) + 0.18 * Math.cos(w)], [x + 0.2 * Math.cos(w) + 0.18 * Math.sin(w), z + 0.2 * Math.sin(w) - 0.18 * Math.cos(w)]); B.tafel(u, 'w_karten', 0, u.l, 1.5, 3.0, 0); } K.box(x, 1.28, z, 0.42, 0.05, 0.42, 1, 0, ZI); }
      tisch(B, G, 20.0, 0.0, 1.06); tisch(B, G, 22.3, 0.0, 1.06); { const [x, z] = xz(G, 17.75, 0.1); kuebel(B, x, z, 1.28, 1.1); }
      { const [x, z] = xz(G, 12.45, 0.42), h = B.Hb(x, z), Y = farbe('#f2c200'); K.box(x, h, z, 0.3, 0.45, 0.25, G.t[0], G.t[2], farbe('#d4a900')); K.box(x, h + 0.45, z, 0.58, 0.95, 0.42, G.t[0], G.t[2], Y); K.box(x, h + 1.4, z, 0.64, 0.08, 0.48, G.t[0], G.t[2], farbe('#d4a900')); B.kasten(G, 12.27, 12.63, h + 1.1, h + 1.16, 0.62, 0.64, DUNKEL); B.kasten(G, 12.33, 12.57, h + 0.7, h + 0.95, 0.62, 0.64, WS); }
      B.kasten(G, 12.36, 12.56, 4.1, 4.95, 0.02, 0.5, farbe('#f2c200'));
      for (const s of [7.46, 13.45, 17.98]) K.stange(G.E(s === 13.45 ? 12.62 : s, 0.9, 0.1), G.E(s === 13.45 ? 12.62 : s, 4.4, 0.1), 0.05, farbe('#6b4a3c'), { n: 8 });
      { const N = wand(xz(G, 23.72, 0.75), xz(G, 23.72, 0.02)), V = wand(xz(G, 23.66, 0.02), xz(G, 23.66, 0.75)); B.kasten(G, 23.665, 23.715, 1.9, 4.2, 0.02, 0.75, farbe('#e9e9e5')); B.tafel(N, 'w_medos', 0, N.l, 1.9, 4.2, 0.012); B.tafel(V, 'w_medos', 0, V.l, 1.9, 4.2, 0.012); }
      // MEDO: flacher Vorbau mit Betonbrüstung, Fensterband, großer Blende und Dachterrasse
      const M = wand([134.88, -55.12], [139.62, -54.9]), m = M.l, w = [1.15, m - 0.15, 1.6, 3.35], d = [0.12, 1.02, 0.92, 3.35]; B.mauer('putz', M, [0, m, 0, 5.1], farbe('#cfccc5'), [loch(...w, 'w_medo', 0.6, RAHM), loch(...d, 'w_tuer', 0.35, RAHM)]);
      sprossen(B, M, w, { s: [2.25, 3.4], b: 0.09 }); sprossen(B, M, d, { o: -0.12, y: [2.95], unten: false, b: 0.09 }); griff(B, M, 0.9, 1.75, -0.1); stufen(B, M, 0.05, 1.1, [[-0.3, 0.4, 0.9]], 0, farbe('#a5a199'));
      for (let s = 1.2; s < m; s += 0.16) B.kasten(M, s, s + 0.1, 0.2, 1.5, 0, 0.05, farbe('#b9b6b0')); B.kasten(M, 1.12, m, 1.5, 1.6, 0, 0.14, farbe('#c9c6bf'));
      B.kasten(M, 0.02, m, 3.42, 4.5, 0, 0.3, WS); B.tafel(M, 'w_medob', 0.3, m - 0.2, 3.45, 4.47, 0.31); B.kasten(M, -0.05, m + 0.05, 5.05, 5.15, -0.2, 0.1, farbe('#b9b6b0')); B.gelaender([M.E(0.1, 5.12, -0.05), M.E(m - 0.05, 5.12, -0.05)], 0.95, ZI);
      const Z = wand([139.62, -54.9], [139.69, -56.5]); B.mauer('putz', Z, [0, Z.l, 0, 5.1], farbe('#cfccc5'), []); }
    // Balkone am Westgiebel über der Treppe
    { const W = wand([111.7, -67.4], [111.0, -56.0]); for (const [s0, s1, y] of [[2.6, 10.4, 5.5], [4, 9, 8.3]]) { B.kasten(W, s0, s1, y - 0.18, y, 0, 1.3, PU); const g = wand(xz(W, s0, 1.3), xz(W, s1, 1.3)); for (let s = 0; s < g.l - 0.05; s += g.l / 4) B.tafel(g, 'n43_g', s, s + g.l / 4, y + 0.05, y + 0.95, 0.02); const r = wand(xz(W, s0, 0), xz(W, s0, 1.3)), q = wand(xz(W, s1, 1.3), xz(W, s1, 0)); B.tafel(r, 'n43_g', 0, r.l, y + 0.05, y + 0.95, 0.02); B.tafel(q, 'n43_g', 0, q.l, y + 0.05, y + 0.95, 0.02); B.gelaender([W.E(s0, y, 1.28), W.E(s1, y, 1.28)], 1.0, ZI, { stab: 0.5 }); } }
    // Schildertafel an der Treppe, Bruchsteinmauer vor dem Schotterplatz
    { const x = 109.4, z = -54.6, h = B.Hb(x, z), W = wand([x - 0.6, z], [x + 0.6, z]); for (const s of [0, 1.2]) K.stange(W.E(s, h, 0), W.E(s, h + 2.1, 0), 0.035, ZI, { n: 8 }); B.kasten(W, 0, 1.2, h + 0.75, h + 2.05, -0.03, 0.03, WS); B.tafel(W, 'n43_t', 0, 1.2, h + 0.75, h + 2.05, 0.036); }
    { const a = [99.8, -53.75], b = [108.6, -53.1], n = 6; for (let i = 0; i < n; i++) { const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], u = p(i / n), v = p((i + 1) / n), h = Math.max(B.Hb(...u), B.Hb(...v)); T.mauer(u, v, 0.4, h - 1, h + 0.8, 'bruchstein', farbe('#93826b')); } }
  },
};

export const haupt41 = {
  name: 'Hauptstraße 41 und Durchgang Haas', nord: true,
  felder: { n41_f: [2.3, 1.5, 60], n41_k: [1.1, 1.5, 60] },
  malen(feld) { const o = { f: '#4a352a', d: 0.08, stoff: 'halb', glas: ['#66737a', '#363e42'] }; feld('n41_f', (p, b, h) => p.fenster(0, 0, b, h, { ...o, fl: 2 })); feld('n41_k', (p, b, h) => p.fenster(0, 0, b, h, { ...o, fl: 1 })); },
  umbauen(h) { const b = finde(h, 'UrPX'), c = finde(h, 'Uv5m'); if (!b) return false; linieWeg(b, [145.33, -54.75], [155.82, -54.17]); if (c) begraben(c); return b; },
  bauen(B) {
    const { K } = B, W = wand([145.33, -54.75], [155.82, -54.17]), L = W.l, TA = farbe('#bcaa97'), F1 = [0.7, 4.2, 0.78, 2.85], F2 = [6.15, 10.0, 0.78, 2.85], N = [4.35, 6.0, -0.4, 2.85], FB = 0.58, AN = farbe('#55585c');
    B.mauer('putz', W, [0, L, 0.72, 6.3], WS, [loch(...F1, 'w_lev1', 0.7, WS), loch(...F2, 'w_lev2', 0.7, WS), loch(N[0], N[1], 0.73, 2.85, 'w_levt', 1.0, WS, { boden: AN }), f(0.9, 3.2, 4.3, 5.8, 'n41_f', DU, { tief: 0.14 }), f(4.75, 5.85, 4.3, 5.8, 'n41_k', DU, { tief: 0.14 }), f(7.3, 9.6, 4.3, 5.8, 'n41_f', DU, { tief: 0.14 })]);
    for (const [a, e] of [[0, N[0]], [N[1], L]]) B.mauer('putz', W, [a, e, -1.2, 0.72], TA, [], { o: 0.04 });
    for (const s of [N[0], N[1]]) { const l = s === N[0], X = l ? wand(xz(W, s, 0.04), xz(W, s, -1)) : wand(xz(W, s, -1), xz(W, s, 0.04)); B.mauer('putz', X, [0, X.l, -1.2, 0.75], TA, [], { fest: false }); }
    sprossen(B, W, F1, { b: 0.1 }); sprossen(B, W, F2, { b: 0.1 }); B.kasten(W, F1[0] - 0.05, F1[1] + 0.05, 0.72, 0.8, 0, 0.12, WS); B.kasten(W, F2[0] - 0.05, F2[1] + 0.05, 0.72, 0.8, 0, 0.12, WS);
    B.kasten(W, 5.12, 5.2, FB, 2.85, -0.9, -0.8, RAHM); B.kasten(W, N[0], N[1], 2.45, 2.53, -0.9, -0.8, RAHM); griff(B, W, 5.3, 1.4, -0.95);
    stufen(B, W, N[0] + 0.01, N[1] - 0.01, [[-1.0, -0.25, FB], [-0.25, 0.08, FB - 0.17], [0.08, 0.42, FB - 0.34]], -1.2, AN);
    // Schildband über beide Läden
    B.kasten(W, 0, L + 0.05, 2.98, 3.72, 0, 0.42, farbe('#eceaf1')); B.tafel(W, 'w_levs', 0.2, L - 0.2, 3.0, 3.7, 0.428); B.kasten(W, 0, L + 0.05, 2.93, 2.98, 0, 0.4, farbe('#c9c8c4'));
    for (const s of [4.2, 8.9]) { K.stange(W.E(s, 4.0, 0), W.E(s, 4.05, 0.45), 0.02, ZI, { n: 6 }); for (const d of [-0.14, 0.14]) K.stange(W.E(s + d, 4.08, 0.4), W.E(s + d * 1.6, 3.93, 0.6), 0.07, WS, { n: 8 }); }
    B.kasten(W, 0, L, 6.05, 6.25, 0, 0.4, farbe('#5a4438')); B.rinne(W.E(0, 6.27, 0.47), W.E(L, 6.27, 0.47), 0.07, ZI); B.fallrohr(W, L - 0.1, 6.2, 0.12, -0.2, { col: ZI });
    // ---- Durchgang zu Haas ----
    const H = wand([139.62, -54.92], [145.33, -54.74]), KL = farbe('#a9805a'), h = H.l, DE = farbe('#d9d7d1');
    B.mauer('klinker', H, [0, 1.0, -0.6, 2.95], KL, []); B.mauer('klinker', H, [h - 0.6, h, -0.6, 2.95], KL, []); { const X = wand(xz(H, 1.0, 0), xz(H, 1.0, -4.8)), Y = wand(xz(H, h - 0.6, -4.8), xz(H, h - 0.6, 0)), R = wand(xz(H, 1.0, -4.75), xz(H, h - 0.6, -4.75)); B.mauer('klinker', X, [0, X.l, -0.6, 2.95], KL, []); B.mauer('klinker', Y, [0, Y.l, -0.6, 2.95], KL, []); B.mauer('putz', R, [0, R.l, 0.2, 2.95], farbe('#4a3a32'), []); B.tafel(R, 'w_haast', 0.05, R.l - 0.05, 1.15, 2.92, 0.02); }
    { const D = [[0.0, 0.0], [h, 0.0], [h, -4.8], [0.0, -4.8]].map((p) => xz(H, ...p)); B.stufe(D, 3.0, 2.9, DE, { stoff: 'putz' }); K.quad(H.E(1, 2.89, -4.7), H.E(1, 2.89, 0), H.E(h - 0.6, 2.89, 0), H.E(h - 0.6, 2.89, -4.7), [0, -1, 0], DE); }
    B.kasten(H, 0, h, 2.98, 3.72, 0, 0.42, farbe('#e9ebee')); B.tafel(H, 'w_haas', 0.1, h - 0.1, 3.0, 3.7, 0.428); B.kasten(H, 0, h, 2.93, 2.98, 0, 0.4, farbe('#c9c8c4'));
    { const X = wand(xz(H, 1.0, 0), xz(H, 1.0, -4.8)); B.kasten(X, 0.4, 1.4, 1.35, 2.35, 0, 0.03, WS); B.tafel(X, 'w_haasi', 0.4, 1.4, 1.35, 2.35, 0.035); } B.kasten(H, 0.35, 0.7, 1.95, 2.2, 0, 0.03, farbe('#e8b53c')); B.tafel(H, 'w_41', 0.35, 0.7, 1.95, 2.2, 0.036); B.kasten(H, h - 0.52, h - 0.08, 0.9, 2.1, 0, 0.03, WS); B.tafel(H, 'w_haasi', h - 0.5, h - 0.1, 1.0, 2.0, 0.036);
  },
};

export const haupt39 = {
  name: 'Hauptstraße 39', nord: true,
  felder: { n39_s: [1.0, 3.0, 70], n39_r: [2.4, 1.7, 50], n39_d: [1.1, 2.3, 50], n39_f: [2.1, 1.6, 60] },
  malen(feld) {
    feld('n39_s', (p, b, h) => { p.R(0, 0, b, h, '#1b1b1d'); schrift(p, 'INTER', b / 2, 0.55, 0.24, 0.8, '#f0efea'); schrift(p, 'STYLE', b / 2, 0.85, 0.24, 0.8, '#f0efea'); schrift(p, 'GIANNINI', b / 2, 1.3, 0.2, 0.85, '#f0efea'); schrift(p, 'COIFFEUR', b / 2, 2.6, 0.17, 0.8, '#c9c8c2'); });
    const rollo = (p, b, h) => { p.R(0, 0, b, h, '#6d4128'); for (let y = 0.03; y < h; y += 0.055) { p.R(0, y, b, 0.03, '#7d4c30'); p.R(0, y + 0.04, b, 0.01, '#4d2c1a'); } }; feld('n39_r', rollo); feld('n39_d', rollo); feld('n39_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#4a352a', fl: 2, d: 0.08, stoff: 'halb', glas: ['#66737a', '#363e42'] }));
  },
  umbauen(h) { const b = finde(h, 'Uqg8'); if (!b) return false; linieWeg(b, [155.82, -54.17], [167.79, -53.55]); return b; },
  bauen(B) {
    const { K } = B, W = wand([155.82, -54.17], [167.79, -53.55]), L = W.l, F1 = [0.85, 3.2, 0.2, 2.0], T = [3.45, 4.95, -0.15, 2.0], F2 = [5.15, 9.9, 0.1, 2.0], F3 = [10.5, 11.5, 0.45, 1.9], EI = farbe('#232427');
    B.mauer('putz', W, [0, L, -1.4, 6.5], WS, [loch(...F1, 'w_fri1', 0.5, WS), loch(...T, 'w_tuer2', 0.45, WS), loch(...F2, 'w_fri2', 0.6, WS), loch(...F3, 'w_tuer', 0.3, WS), f(1.4, 3.8, 3.2, 4.9, 'n39_r', DU, { tief: 0.12 }), loch(5.4, 6.5, 2.6, 4.9, 'n39_d', 0.12, DU), f(8.2, 10.3, 3.3, 4.9, 'n39_f', DU, { tief: 0.14 })]);
    sprossen(B, W, F1, { b: 0.09 }); sprossen(B, W, F2, { b: 0.09, s: [7.5] }); sprossen(B, W, F3, { b: 0.08 }); sprossen(B, W, T, { s: [4.45], b: 0.08, o: -0.25, unten: false }); griff(B, W, 4.32, 0.75, -0.24); for (const q of [F1, F2, F3]) B.kasten(W, q[0] - 0.06, q[1] + 0.06, q[2] - 0.07, q[2], 0, 0.1, farbe('#d5d3cd'));
    const g = B.Hb(...xz(W, 4.2, 0.8)); stufen(B, W, 3.4, 5.0, [[-0.4, 0.55, -0.17], ...(g < -0.45 ? [[0.55, 0.9, -0.17 - (-0.17 - g) / 2]] : [])], -1.4, farbe('#bdb9ae')); B.gelaender([W.E(4.95, -0.17, 0.1), W.E(4.95, -0.17, 0.52), W.E(4.95, g, 1.0)], 0.9, WS, { stab: 0.4 });
    // Balkon über die ganze Breite: Platte, Eisengeländer mit Bögen, Blumenkästen
    B.kasten(W, 0, L, 2.28, 2.5, 0, 1.05, farbe('#d9d8d3')); B.kasten(W, 0, L, 2.5, 2.53, 0, 1.1, farbe('#a5a39d')); const V = 1.0, y = 2.53; for (const h of [0.08, 0.95]) K.stange(W.E(0.03, y + h, V), W.E(L - 0.03, y + h, V), h > 0.5 ? 0.024 : 0.014, EI, { n: 6 }); for (const s of [0.03, L - 0.03]) for (const h of [0.08, 0.95]) K.stange(W.E(s, y + h, 0), W.E(s, y + h, V), 0.016, EI, { n: 5 });
    for (let s = 0.03; s < L; s += 0.249) { K.stange(W.E(s, y, V), W.E(s, y + 0.95, V), 0.011, EI, { n: 4 }); const m = s + 0.125; if (m > L) break; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = a + Math.PI / 4, P = (w) => W.E(m + 0.1 * Math.cos(w), y + 0.6 + 0.24 * Math.sin(w), V); K.stange(P(a), P(c), 0.008, EI, { n: 3 }); } }
    for (const s of [0.7, 2.7, 5.0, 7.5, 10.2]) { B.kasten(W, s, s + 1.0, y + 0.55, y + 0.73, V + 0.03, V + 0.21, farbe('#5d4b3c')); const [x, z] = xz(W, s + 0.5, V + 0.12); B.strauch(x, y + 0.85, z, 0.5, 0.13, 0.13, '#3f7a3a', { g: 0.14, dichte: 14 }); B.strauch(x, y + 0.93, z, 0.48, 0.11, 0.14, '#d8242c', { g: 0.11, dichte: 11, kern: false }); }
    { const [x, z] = xz(W, 3.15, 0.4), [a, c] = xz(W, 5.3, 0.45); kuebel(B, x, z, B.Hb(x, z), 0.9); kuebel(B, a, c, B.Hb(a, c), 0.9); }
    B.kasten(W, 0, L, 6.28, 6.45, 0, 0.4, farbe('#5a4438')); B.rinne(W.E(0, 6.47, 0.47), W.E(L, 6.47, 0.47), 0.07, ZI);
    const O = wand([167.79, -53.55], [168.43, -63.64]); B.kasten(O, 0.6, 1.7, 2.7, 5.8, 0.02, 0.12, farbe('#1b1b1d')); B.tafel(O, 'n39_s', 0.6, 1.7, 2.7, 5.8, 0.13);
  },
};

// ---------- Hauptstraße 49: Fachwerk mit Fahrschule ----------
let w49, g49;
export const haupt49 = {
  name: 'Hauptstraße 49', nord: true,
  felder: { n49_g: [0.6, 0.75, 80], n49_f: [0.85, 1.2, 80], n49_r: [0.98, 1.0, 80], n49_t: [1.0, 2.15, 70] },
  malen(feld) {
    feld('n49_g', (p, b, h) => p.fenster(0, 0, b, h, { f: '#e9e8e3', fl: 1, d: 0.06, glas: ['#59656b', '#2b3135'] }));
    feld('n49_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f4f3ee', fl: 2, d: 0.075, glas: ['#5d696f', '#2b3135'] })); feld('n49_r', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#f4f3ee', fl: 1, d: 0.08, glas: ['#5d696f', '#2b3135'] }); p.R(0.09, 0.2, b - 0.18, h - 0.3, '#9ccbd6'); for (let x = 0.12; x < b - 0.12; x += 0.05) p.R(x, 0.2, 0.012, h - 0.3, '#86b5c1'); });
    feld('n49_t', (p, b, h) => { p.R(0, 0, b, h, '#e9e8e3'); p.R(0.07, 0.07, b - 0.14, h, '#f6f5f1'); p.R(0.07, 0.07, b - 0.14, 0.012, '#bdbbb4'); p.glas(0.4, 0.25, 0.14, h - 0.55, '#7d8990', '#474f55'); p.R(0.8, 0.95, 0.03, 0.35, '#a9acae'); });
  },
  umbauen(h) { const b = finde(h, 'UqTk'); if (!b) return false; w49 = seite(b, [79.18, -55.67], [91.69, -55.0]); g49 = seite(b, [91.69, -55.0], [92.54, -62.46]); return b; },
  bauen(B) {
    const { K } = B, W = w49, L = W.l, SW = farbe('#24262a'), PW = farbe('#f3f1ea'), S1 = [6.78, 8.5, 3.1, 5.15], S2 = [9.7, 12.05, 3.1, 5.15], T = [8.66, 9.54, 2.76, 5.15], ST = farbe('#9a8c78');
    const un = [f(3.02, 4.0, 4.25, 5.2, 'n49_r', PW, { tief: 0.09 }), f(4.5, 5.45, 4.25, 5.2, 'n49_r', PW, { tief: 0.09 }), loch(1.1, 2.1, 3.3, 5.3, 'n49_t', 0.14, PW)], ob = [[1.28, 2.03], [3.0, 3.8], [4.5, 5.35], [7.0, 7.65], [8.7, 9.35], [10.15, 10.95]].map(([a, e]) => f(a, e, 6.2, 7.35, 'n49_f', PW, { tief: 0.1 }));
    B.mauer('putz', W, [0, 6.6, 3.3, 5.72], PW, un); B.mauer('putz', W, [6.6, L, 2.75, 5.72], PW, [loch(...S1, 'w_fahr1', 0.35, PW), loch(...S2, 'w_fahr2', 0.35, PW), loch(...T, 'w_tuer', 0.3, PW)]); B.mauer('bruchstein', W, [0, 6.6, 1.6, 3.3], ST, [], { o: 0.05 }); B.mauer('bruchstein', W, [6.6, L, 1.6, 2.75], ST, [], { o: 0.05 }); for (const [a, e] of [[6.6, 8.6], [9.6, L]]) B.mauer('bruchstein', W, [a, e, 2.7, 3.02], ST, [], { o: 0.05 });
    sprossen(B, W, S1, { b: 0.09 }); sprossen(B, W, S2, { b: 0.09, s: [10.87] }); sprossen(B, W, T, { b: 0.1, y: [4.72], unten: false }); griff(B, W, 9.38, 3.6, -0.08); for (const q of [S1, S2]) B.kasten(W, q[0] - 0.08, q[1] + 0.08, 3.02, 3.1, 0, 0.13, PW);
    gitter(B, W, { s1: 6.6, y0: 3.3, y1: 5.72, pfosten: [0.09, 1.02, 2.2, 2.94, 4.08, 4.42, 5.53, 6.52], riegel: [3.38, 4.12, 5.32, 5.64], frei: [...un.map((x) => x.q)], streben: [[0.2, 4.15, 0.95, 5.3]], col: SW, b: 0.15, o: 0.035 }); B.kasten(W, 6.6, L, 5.56, 5.72, 0, 0.035, SW); B.kasten(W, L - 0.32, L, 2.75, 5.72, 0, 0.035, SW);
    // Obergeschoss kragt vor, Balkenköpfe darunter
    const X = wand(xz(W, -0.02, 0.2), xz(W, L + 0.02, 0.2)); X.oben = [[0, 7.9], [X.l, 7.9]]; B.mauer('putz', X, [0, X.l, 5.86, 7.9], PW, ob); for (const [a, e] of [[0, 1], [1, 0]]) { const Y = a ? wand(xz(W, L + 0.02, 0.2), xz(W, L + 0.02, 0)) : wand(xz(W, -0.02, 0), xz(W, -0.02, 0.2)); B.mauer('putz', Y, [0, Y.l, 5.72, 7.9], SW, [], { fest: false }); }
    B.kasten(W, 0, L, 5.72, 5.88, 0, 0.17, farbe('#4a4641')); for (let s = 0.08; s < L - 0.1; s += 0.6) B.kasten(W, s, s + 0.15, 5.71, 5.87, 0, 0.27, SW); B.kasten(W, 0, L, 5.86, 6.02, 0.2, 0.25, SW);
    gitter(B, X, { y0: 5.95, pfosten: [0.09, 1.18, 2.12, 2.9, 3.9, 4.4, 5.45, 6.2, 6.9, 7.75, 8.6, 9.45, 10.05, 11.05, X.l - 0.09], riegel: [6.1, 7.45, 7.8], frei: ob.map((x) => x.q), streben: [[0.2, 6.0, 1.05, 7.75], [X.l - 0.2, 6.0, 11.2, 7.75]], col: SW, b: 0.15, o: 0.035 });
    B.schraege('pfanne', [X.E(-0.2, 7.78, 0.4), X.E(X.l + 0.2, 7.78, 0.4), X.E(X.l + 0.2, 8.32, -0.35), X.E(-0.2, 8.32, -0.35)], farbe('#5f5450'), { unten: farbe('#d9d8d2'), tief: 0.08 }); B.rinne(X.E(-0.2, 7.8, 0.46), X.E(X.l + 0.2, 7.8, 0.46), 0.07, ZI); K.stange(W.E(L - 0.05, 2.4, 0.1), W.E(L - 0.05, 5.7, 0.1), 0.045, ZI, { n: 8 });
    stufen(B, W, 1.0, 2.2, [[-0.1, 0.4, 3.27]], 1.6, farbe('#a59e92')); stufen(B, W, 8.55, 9.65, [[-0.25, 0.3, 2.76]], 1.6, farbe('#a59e92')); B.kasten(W, 0.62, 0.92, 4.45, 4.8, 0.03, 0.13, farbe('#4a4d52')); B.tafel(W, 'w_49', 0.62, 0.92, 4.45, 4.8, 0.137);
    { const [x, z] = xz(W, 2.45, 0.35); kuebel(B, x, z, B.Hb(x, z), 0.6, '#5b8a3a'); }
    // Giebel zum Schotterplatz (Svens Foto vom 26.12.2026): unten zwei Geschosse Fachwerk, ab der Traufe Schiefer mit kleinem Fenster
    const G = g49, GL = G.l, first = [...G.oben].sort((p, q) => q[1] - p[1])[0], SF = farbe('#5a6068'), rahmen = (col, b) => ({ b, v: 0.03, col });
    const gu = [f(5.68, 6.76, 4.4, 5.4, 'n49_f', PW, { tief: 0.08, fasche: rahmen(PW, 0.12) })], go = [[3.56, 4.36], [5.3, 6.06]].map(([a, e]) => f(a, e, 6.45, 7.62, 'n49_f', PW, { tief: 0.08, fasche: rahmen(PW, 0.07) }));
    B.mauer('bruchstein', G, [0, GL, 1.4, 2.85], ST, [], { o: 0.06 }); B.mauer('putz', G, [0, GL, 2.85, 7.92], PW, [...gu, ...go]);
    const frei = [...gu, ...go].map(({ q: [a, e, u, h] }) => [a - 0.1, e + 0.1, u - 0.1, h + 0.1]);
    gitter(B, G, { y0: 2.85, y1: 5.66, pfosten: [0.09, 1.15, 2.09, 3.04, 4.0, 4.88, 5.52, 6.92, GL - 0.09], riegel: [2.95, 4.25, 5.58], frei, streben: [[0.2, 5.5, 0.78, 3.05], [5.4, 5.5, 4.98, 3.05], [6.2, 4.15, 6.75, 3.05]], col: SW, b: 0.15, o: 0.035 });
    gitter(B, G, { y0: 5.85, y1: 7.92, pfosten: [0.09, 1.05, 1.91, 2.71, 3.4, 4.52, 5.14, 6.22, GL - 0.09], riegel: [5.93, 6.98, 7.84], frei, streben: [[0.2, 6.0, 0.9, 7.8], [6.32, 7.75, 7.25, 6.0]], col: SW, b: 0.15, o: 0.035 });
    B.kasten(G, 0, GL, 5.66, 5.85, 0, 0.09, SW); for (let s = 0.35; s < GL - 0.1; s += 0.95) B.kasten(G, s, s + 0.14, 5.62, 5.78, 0, 0.17, SW);
    const dach = [...G.oben].filter(([, y]) => y > 7.95).reverse(), gf = f(first[0] + 0.05, first[0] + 0.65, 8.95, 9.7, 'n49_g', SW, { tief: 0.06, fasche: rahmen(farbe('#33373c'), 0.12) });
    B.mauer('schiefer', G, [[0, 7.92], [GL, 7.92], ...dach], SF, [gf], { o: 0.1 }); B.kasten(G, 0, GL, 7.86, 7.95, 0, 0.13, farbe('#3d4248'));
    B.schraege('pfanne', [G.E(-0.25, 7.72, 0.38), G.E(-0.25, 7.72, 0), G.E(first[0], first[1] + 0.04, 0), G.E(first[0], first[1] + 0.04, 0.38)], farbe('#5f5450'), { unten: SF, tief: 0.1 });
    B.schraege('pfanne', [G.E(first[0], first[1] + 0.04, 0.38), G.E(first[0], first[1] + 0.04, 0), G.E(GL + 0.25, 7.76, 0), G.E(GL + 0.25, 7.76, 0.38)], farbe('#5f5450'), { unten: SF, tief: 0.1 });
    B.fachwerk(G, [{ von: [-0.25, 7.62], bis: [first[0], first[1] - 0.08], b: 0.24 }, { von: [first[0], first[1] - 0.08], bis: [GL + 0.25, 7.66], b: 0.24 }], SF, 0.38);
    // Schotterplatz neben dem Giebel statt Pflaster: grauer Splitt mit losen Steinen
    { const SP = [[92.0, -54.85], [96, -54.4], [104.3, -53.95], [104.3, -54.6], [101.35, -57.45], [101.3, -59.8], [101.15, -60.1], [100.3, -60.6], [100.25, -63.8], [93.0, -63.8], [92.65, -58.5]];
      const HP = (x, z) => Math.max(...[[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].map(([a, b]) => B.Hb(x + a, z + b) - B.Hb(x, z)).filter((d) => d < 0.2)) + B.Hb(x, z);
      B.boden('asphalt', SP, { lift: 0.035, col: farbe('#a3a4a6'), H: HP });
      const drin = (x, z) => SP.reduce((c, [a, b], i) => { const [e, g] = SP[(i + 1) % SP.length]; return (b > z) !== (g > z) && x < a + (e - a) * (z - b) / (g - b) ? !c : c; }, false);
      let w = 49; const r = () => (w = (w * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 1100; i++) { const x = 92 + r() * 12.3, z = -63.8 + r() * 9.8; if (!drin(x, z)) continue; const a = 0.02 + r() * 0.035, y = HP(x, z) + 0.037, g = r() * 3; K.quad([x - a, y, z], [x + a * Math.sin(g), y + a * 0.6, z - a], [x + a, y, z], [x - a * Math.sin(g), y + a * 0.3, z + a], [0, 1, 0], farbe(['#63666a', '#a3a5a7', '#7b7e82', '#b7b8b8'][i % 4])); } }
    // Fallrohr von der Straßenrinne um die Ecke, grauer Kasten, alter Pfosten am Rand des Platzes
    K.stange(G.E(-0.45, 7.72, 0.16), G.E(0.95, 7.2, 0.14), 0.045, ZI, { n: 8 }); K.stange(G.E(0.95, 7.2, 0.14), G.E(0.95, 2.4, 0.14), 0.045, ZI, { n: 8 }); B.kasten(G, 1.6, 1.84, 4.0, 4.3, 0.03, 0.13, farbe('#d5d6d4'));
    { const x = 95.9, z = -55.7, y = B.Hb(x, z), M = B.wand([95.6, -55.4], [96.2, -55.37]); B.kasten(M, 0, 0.6, y - 0.3, y + 1.1, -0.3, 0, farbe('#8d8478')); for (let s = 0.1; s < 0.6; s += 0.12) B.kasten(M, s, s + 0.015, y, y + 1.1, 0, 0.004, farbe('#5f584f')); B.strauch(x, y + 0.08, z + 0.25, 0.5, 0.12, 0.3, '#5f8f3c', { g: 0.14, dichte: 14, kern: false }); }
  },
};

export const haupt37 = {
  name: 'Hauptstraße 37', nord: true,
  felder: { ...felder37, n37_f: [1.3, 1.4, 60], n37_b: [2.8, 1.9, 60], n37_g: [2.0, 0.55, 100], n37_l: [4.4, 0.62, 80] },
  malen(feld) {
    malen37(feld); feld('n37_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#2f2d2c', fl: 1, d: 0.09, stoff: 'halb', glas: ['#66737a', '#363e42'] })); feld('n37_b', (p, b, h) => p.fenster(0, 0, b, h, { f: '#37413d', fl: 3, spr: [1, 2], d: 0.1, glas: ['#5d696f', '#30373b'] }));
    feld('n37_g', (p, b, h) => { p.R(0, 0, b, h, '#eef1f2'); p.R(0, 0, 0.85, h, '#2f7fae'); schrift(p, 'Gothaer', 0.43, 0.36, 0.2, 0.7, '#fff'); schrift(p, 'Versicherungsbüro', 1.42, 0.3, 0.1, 1.0, '#454b50'); }); feld('n37_l', (p, b, h) => { p.R(0, 0, b, h, '#f0efea'); schrift(p, 'GLÜCKLICH', b / 2, 0.36, 0.26, 2.4, '#4a4c4a', '400 {}px Georgia, serif'); p.R(1.4, 0.48, 1.6, 0.012, '#8b8d8a'); });
  },
  umbauen(h) { const b = finde(h, 'UqZB') || false; umbauen37(b); return b; },
  bauen(B) {
    const V = wand([175.0, -53.42], [189.3, -52.78]), L = V.l, WL = wand([175.55, -57.5], [175.0, -53.42]), WO = wand([189.3, -52.78], [189.4, -57.2]);
    B.mauer('putz', V, [0, L, 2.5, 5.5], WS, [f(0.9, 2.1, 3.3, 4.7, 'n37_f', DU), f(2.5, 3.7, 3.3, 4.7, 'n37_f', DU), f(4.9, 7.7, 2.85, 4.75, 'n37_b', GN), f(9, 10.3, 3.3, 4.7, 'n37_f', DU), f(10.9, 12.2, 3.3, 4.7, 'n37_f', DU)], { fest: false }); B.mauer('putz', WL, [0, WL.l, 2.5, 5.5], WS, [], { fest: false }); B.mauer('putz', WO, [0, WO.l, 2.5, 5.5], WS, [], { fest: false });
    // Seiten: Lücke zwischen Laden und Obergeschoss zu, Giebeldreieck unter dem Pultdach
    for (const [W, v] of [[WL, 1], [WO, -1]]) { const s = v > 0 ? WL.l : 0; B.mauer('putz', W, [0, W.l, 1.3, 2.55], WS, [], { fest: false }); B.flaeche('schiefer', W, [[s + v * 0.76, 6.2], [s + v * 0.76, 6.24], [s - v * 1.35, 7.5], [s - v * 1.35, 6.2]], { o: 0.56, col: SCH }); }
    for (const [a, e] of [[0, 0.16], [4.2, 4.36], [8.2, 8.36], [L - 0.16, L]]) B.kasten(V, a, e, 2.5, 5.5, 0, 0.04, DU); B.kasten(V, 0, L, 5.0, 5.12, 0, 0.04, DU);
    // breite Schieferkante unter dem Dach, schließt an das Dach an
    const S = V; B.kasten(S, -0.6, L + 0.6, 5.42, 5.5, -1.5, 0.75, farbe('#c9c8c2')); for (const [W, a, e] of [[V, -0.6, L + 0.6], [WL, 0, WL.l + 0.6], [WO, -0.6, WO.l]]) B.flaeche('schiefer', W, [[a, 5.45], [e, 5.45], [e, 6.25], [a, 6.25]], { o: W === V ? 0.75 : 0.6, col: SCH });
    for (const [a, e, o] of [[-0.6, 4.75, -1.35], [4.75, 9.75, 0.12], [9.75, L + 0.6, -1.35]]) { const y = 6.22 + (0.8 - o) * 0.62; B.schraege('pfanne', [V.E(a, 6.22, 0.8), V.E(e, 6.22, 0.8), V.E(e, y, o), V.E(a, y, o)], farbe('#5f5450'), { unten: farbe('#c9c8c2'), tief: 0.1 }); } B.rinne(V.E(-0.6, 6.25, 0.85), V.E(L + 0.6, 6.25, 0.85), 0.07, ZI);
    // umlaufendes Blendband über den Schaufenstern
    B.kasten(V, -0.5, L + 0.5, 1.28, 2.6, -0.2, 0.95, GN); B.kasten(V, -0.55, L + 0.55, 2.6, 2.67, -0.2, 1.0, farbe('#6a736e')); B.tafel(V, 'n37_g', 0.4, 2.4, 1.8, 2.35, 0.965); B.tafel(V, 'n37_l', 7.6, 12, 1.76, 2.38, 0.965); bauen37(B, V);
  },
};

export const haupt51 = {
  name: 'Hauptstraße 49 bis 53', nord: true,
  felder: { n51_k: [1.3, 1.5, 70] },
  malen(feld) { feld('n51_k', (p, b, h) => { p.R(0, 0, b, h, '#5f4a35'); p.R(0.07, 0.07, b - 0.14, h - 0.14, '#e4e6da'); p.R(0.1, 0.1, b - 0.2, 0.85, '#cfdcae'); p.R(0.45, 0.35, 0.35, 0.3, '#d9b7a0'); for (const l of [[[0.1, 0.7], [0.5, 0.5], [1.2, 0.55]], [[0.55, 0.1], [0.6, 0.5], [0.8, 0.95]]]) p.L(l, 0.03, '#f4f0d8'); p.L([[0.1, 0.3], [0.5, 0.45], [1.2, 0.25]], 0.02, '#7fa6c4'); for (let i = 0; i < 6; i++) p.R(0.12 + (i % 3) * 0.36, 1.02 + (i > 2 ? 0.19 : 0), 0.32, 0.15, i % 2 ? '#3d4246' : '#8c9196'); }); },
  umbauen(h) { return finde(h, 'Ur49') || false; },
  bauen(B) {
    const { K } = B, D = farbe('#6f6863');
    for (const [a, e, y, rohre] of [[[41.0, -62.5], [61.44, -61.35], 11.05, [0.2, 9.8, 20.2]], [[61.44, -61.35], [79.6, -60.35], 10.25, [9.2, 17.9]]]) { const W = wand(a, e); B.kasten(W, -0.2, W.l + 0.1, y - 0.16, y + 0.05, -0.7, 0.45, farbe('#e3e2dc')); B.schraege('pfanne', [W.E(-0.25, y, 0.5), W.E(W.l + 0.1, y, 0.5), W.E(W.l + 0.1, y + 0.5, -1.0), W.E(-0.25, y + 0.5, -1.0)], D, { unten: farbe('#e3e2dc'), tief: 0.08 }); B.rinne(W.E(-0.25, y + 0.02, 0.56), W.E(W.l + 0.1, y + 0.02, 0.56), 0.08, ZI); for (const s of rohre) { const h = B.Hb(...xz(W, s, 0.3)); K.stange(W.E(s, h, 0.1), W.E(s, y - 0.5, 0.1), 0.05, ZI, { n: 8 }); K.stange(W.E(s, y - 0.5, 0.1), W.E(s, y - 0.05, 0.5), 0.05, ZI, { n: 8 }); } }
    // Kartentafel mit Dach am Rand vom Park
    { const x = 31, z = -59.6, h = B.Hb(x, z), H = farbe('#6d573f'), W = wand([x - 0.7, z], [x + 0.7, z]); for (const s of [0, 1.4]) K.balken(W.E(s, h - 0.2, 0), W.E(s, h + 2.35, 0), 0.13, 0.13, H); B.kasten(W, 0.05, 1.35, h + 0.8, h + 2.2, -0.04, 0.04, H); B.tafel(W, 'n51_k', 0.05, 1.35, h + 0.8, h + 2.2, 0.046); B.kasten(W, -0.25, 1.65, h + 2.32, h + 2.42, -0.35, 0.35, farbe('#4a4038')); K.hindLinie?.(W.E(0, 0, 0)[0], z, W.E(1.4, 0, 0)[0], z, 0.1, h, h + 2.3); }
  },
};

// ---------- Wok Mei: graues Wellblech, Eingang mit Stufen in einer Nische ----------
export const wokmei = {
  name: 'Wok Mei', nord: true,
  felder: { nwm_f: [1.1, 1.45, 80] },
  malen(feld) { feld('nwm_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f1f0ec', fl: 1, d: 0.1, stoff: 'halb', glas: ['#66737a', '#363e42'] })); },
  umbauen(h) { const b = finde(h, 'UrAk'); if (!b) return false; linieWeg(b, [330.34, -35.26], [321.1, -36.12]); linieWeg(b, [321.1, -36.12], [316.72, -36.73]); return b; },
  bauen(B) {
    const { K } = B, U = wand([330.34, -35.26], [316.72, -36.73]), L = U.l, Y = -4.05, BL = farbe('#94a2b1'), RI = farbe('#a9b6c3'), SO = farbe('#565b62'), LA = farbe('#4a5058'), GR = farbe('#a8a294'), F = [[1.3, 3.15], [3.6, 5.4], [5.85, 7.55]].map((q) => [...q, -6.25, -4.72]), R = [11.1, 13.05, -6.1, -4.72], N = [8.8, 10.05, -7.9, -4.62], SB = -6.88, FB = -6.72;
    const bl = (l) => l.map((q) => loch(...q, 'w_wokf', 0.32, LA));
    B.mauer('putz', U, [0, N[0], SB, Y], BL, bl(F)); B.mauer('putz', U, [N[0], N[1], N[3], Y], BL, []); B.mauer('putz', U, [N[1], L, SB, Y], BL, [loch(...R, 'w_wokr', 0.4, LA)]); for (const [a, e] of [[0, N[0]], [N[1], L]]) B.mauer('putz', U, [a, e, -9.2, SB], SO, [], { o: 0.05 });
    // Wellen des Blechs, um die Öffnungen herum
    const zu = [...F, R].map((q) => [q[0] - 0.1, q[1] + 0.1, q[2] - 0.12, q[3] + 0.06]); zu.push([N[0] - 0.03, N[1] + 0.03, -9, N[3]]); for (let s = 0.03; s < L - 0.05; s += 0.12) { const z = zu.find((q) => s + 0.06 > q[0] && s < q[1]); for (const [u, h] of z ? [[SB, z[2]], [z[3], Y]] : [[SB, Y]]) if (h - u > 0.03) B.kasten(U, s, s + 0.06, u, h, 0, 0.028, RI); }
    for (const q of [...F, R]) { const w = q === R; B.kasten(U, q[0] - 0.1, q[1] + 0.1, q[2] - 0.12, q[2] - 0.02, -0.3, 0.14, LA); for (const [a, e, u, h] of [[q[0] - 0.09, q[0], q[2] - 0.02, q[3] + 0.06], [q[1], q[1] + 0.09, q[2] - 0.02, q[3] + 0.06], [q[0], q[1], q[3], q[3] + 0.06]]) B.kasten(U, a, e, u, h, 0, 0.05, LA); if (!w) B.kasten(U, q[0], q[1], q[3] - 0.17, q[3], -0.3, -0.12, farbe('#a4623c')); sprossen(B, U, [q[0] + 0.02, q[1] - 0.02, q[2], q[3] - (w ? 0 : 0.17)], { o: -0.2, b: 0.09, s: w ? [] : [] }); }
    for (const s of [1.8, 4.4, 6.7, 11.6, 13.1]) { const h = Math.max(B.Hb(...xz(U, s, 0.2)) + 0.12, -7.55); B.kasten(U, s - 0.26, s + 0.26, h, h + 0.2, 0.045, 0.056, farbe('#1f2124')); }
    // Nische: helle Seitenwände, Tür hinten links, Stufen hinein, Sandsteinwangen
    const T = 1.95, HW = farbe('#dfdbd0'), l = wand(xz(U, N[0], 0), xz(U, N[0], -T)), r = wand(xz(U, N[1], -T), xz(U, N[1], 0)), h = wand(xz(U, N[0], -T), xz(U, N[1], -T)); B.mauer('putz', l, [0, T, -9, N[3]], HW, [], { fest: false }); B.mauer('putz', r, [0, T, -9, N[3]], HW, [], { fest: false }); B.mauer('putz', h, [0, h.l, -9, N[3]], HW, []); B.tafel(h, 'w_wokt', 0.04, h.l - 0.04, FB, N[3] - 0.02, 0.02); K.quad(U.E(N[0], N[3] + 0.001, -T), U.E(N[0], N[3] + 0.001, 0), U.E(N[1], N[3] + 0.001, 0), U.E(N[1], N[3] + 0.001, -T), [0, -1, 0], HW);
    for (const s of [N[0] + 0.02, N[1] - 0.1]) B.kasten(U, s, s + 0.08, FB, N[3], -T + 0.02, -T + 0.12, farbe('#c08a4c')); B.kasten(U, N[0], N[1], N[3] - 0.1, N[3], -T + 0.02, -T + 0.12, farbe('#c08a4c'));
    // Stufen bündig: die erste beginnt an der Hauswand, von da geht es nach innen hoch
    const g = B.Hb(...xz(U, 9.4, 0.1)) + 0.1, n = Math.max(2, Math.round((FB - g) / 0.17)), d = (FB - g) / n, t = 0.28, li = [[-T, -(n - 2) * t, FB]]; for (let i = 1; i < n - 1; i++) li.push([-(n - 1 - i) * t, -(n - 2 - i) * t, FB - i * d]); stufen(B, U, N[0] + 0.01, N[1] - 0.01, li, -9, GR);
    { const q = (o, y) => U.E(N[1] - 0.07, y, o), v = -(n - 2) * t; K.stange(q(-T + 0.2, FB + 0.95), q(v, FB + 0.92), 0.022, farbe('#b9bcbe'), { n: 8 }); K.stange(q(v, FB + 0.92), q(-0.05, FB + 0.92 - (n - 2) * d), 0.022, farbe('#b9bcbe'), { n: 8 }); B.kasten(r, 0.35, 0.8, FB + 1.15, FB + 1.75, 0, 0.05, farbe('#2b2320')); B.tafel(r, 'w_wokk', 0.38, 0.77, FB + 1.18, FB + 1.72, 0.056); }
    // grüne Speisekartenkästen mit Dächlein
    for (const s of [8.0, 10.75]) { B.kasten(U, s - 0.27, s + 0.27, -6.3, -5.72, 0.02, 0.14, farbe('#2c7a42')); B.tafel(U, 'w_wokk', s - 0.21, s + 0.21, -6.25, -5.8, 0.146); B.kasten(U, s - 0.31, s + 0.31, -5.72, -5.66, 0.0, 0.2, farbe('#226235')); B.kasten(U, s - 0.12, s + 0.12, -5.66, -5.56, 0.05, 0.16, WS); }
    // Schild mit rundem Kopf
    { const a = 8.45, e = 10.45, u = -4.72, y = -4.32, P = [[a, u], [e, u], [e, y]]; for (let i = 1; i < 12; i++) { const k = i / 12; P.push([e + (a - e) * k, y + 0.24 * Math.sin(Math.PI * k)]); } P.push([a, y]); B.flaeche('K', U, P, { o: 0.5, col: farbe('#f4f2ec') }); P.forEach((p, i) => { const q = P[(i + 1) % P.length]; B.fachwerk(U, [{ von: p, bis: q, b: 0.035 }], farbe('#b9b5a8'), 0.51, 0.36); }); B.flaeche('K', U, P, { o: 0.37, col: farbe('#d9d6cc') }); B.tafel(U, 'w_wok', a + 0.04, e - 0.04, u + 0.03, y + 0.2, 0.507); }
    // Briefkasten in der Nische, niedrige Bruchsteinmauer vorn am Gehweg
    B.kasten(r, 1.0, 1.22, FB + 0.55, FB + 0.92, 0, 0.12, farbe('#9a9d9f')); { const p = xz(U, 8.9, 0.91), q = xz(U, 11.0, 0.70), g = Math.min(B.Hb(...p), B.Hb(...q)), k = Math.max(B.Hb(...p), B.Hb(...q)) + 0.72, X = teile(B).mauer(p, q, 0.42, g - 0.4, k, 'bruchstein', farbe('#8c8272')); B.stufe([[-0.05, 0.47], [X.l + 0.05, 0.47], [X.l + 0.05, -0.05], [-0.05, -0.05]].map(([s, o]) => xz(X, s, o)), k + 0.09, k, farbe('#a19883'), { stoff: 'beton' }); }
    // Lichterkette unter der Schieferkante, Vordachstreifen, Obergeschoss
    for (let s = 0.3; s < L; s += 0.42) if (s < 8.3 || s > 10.6) B.kasten(U, s, s + 0.015, Y - 0.12 - 0.12 * ((s * 7) % 2), Y, 0.2, 0.215, farbe('#e9e7df'));
    B.schraege('schiefer', [U.E(-0.05, Y - 0.02, 0.36), U.E(L, Y - 0.02, 0.36), U.E(L, Y + 1.0, 0.03), U.E(-0.05, Y + 1.0, 0.03)], SCH, { unten: farbe('#5d636a'), tief: 0.06 }); B.kasten(U, -0.05, L, Y - 0.08, Y, 0, 0.38, farbe('#565c63')); B.rinne(U.E(-0.05, Y - 0.02, 0.42), U.E(L, Y - 0.02, 0.42), 0.055, ZI);
    const m = [1.25, 3.55, 5.9, 8.2, 10.5, 12.65]; B.mauer('schiefer', U, [0, L, Y, -0.52], SCH, m.map((s) => f(s - 0.55, s + 0.55, -2.75, -1.3, 'nwm_f', WS, { tief: 0.16 }))); for (const s of m) { B.kasten(U, s - 0.63, s - 0.55, -2.8, -1.22, 0, 0.05, WS); B.kasten(U, s + 0.55, s + 0.63, -2.8, -1.22, 0, 0.05, WS); B.kasten(U, s - 0.63, s + 0.63, -1.3, -1.22, 0, 0.05, WS); }
    for (const s of [2.4, 4.72, 7.05, 9.35, 11.6]) for (let i = 0; i < 6; i++) { const y = -2.3 + i * 0.12, q = 0.36 * Math.sqrt(1 - ((i - 2.5) / 3) ** 2); B.kasten(U, s - q, s + q, y, y + 0.115, 0, 0.05 + 0.012 * (i % 2), farbe(['#59616a', '#69727b'][i % 2])); }
    for (const s of [3.55, 8.2, 10.5]) { B.kasten(U, s - 0.45, s + 0.45, -2.72, -2.56, 0.05, 0.2, farbe('#47604f')); const [x, z] = xz(U, s, 0.13); B.strauch(x, -2.48, z, 0.42, 0.14, 0.1, '#5b8a3a', { g: 0.14, dichte: 13 }); }
  },
};
