/**
 * Penny am Krahmer Weg 1 nach Svens Foto vom 24.12.2026: flacher Vorbau mit brauner Holzblende auf dunklen Stahlstützen, darunter der offene Gang mit
 * Glaskasten, Türen, Plakat, Pflanzkübeln und Einkaufswagen, zwei rote Schilder, davor Bordstein, Stellplätze und Pflanzinsel. Der Vorbau fehlt im
 * amtlichen Modell; seine Lage kommt aus dem Foto, dem Luftbild und dem 3D-Fotomodell des Landes (die Halle dahinter hat dort ein Dach voller Solarzellen).
 * Wandrahmen W: s läuft an der Straßenseite von Norden nach Süden, o nach Westen. Schrift einfach gesetzt, keine nachgezeichneten Logos.
 */
import { farbe, dunkler, wand, prismen, finde, xz } from './much-strasse.js?v=3';

const W = wand([-467.42, 75.5], [-467.42, 109.05]), G = wand([-467.42, 109.05], [-457.6, 109.05]), HW = wand([-459.77, 64.35], [-459.74, 106.96]);
const BO = 35.55, UK = 38.5, OK = 39.7, IX = -459.92, GX = -464;             // Boden, Decke im Gang, Oberkante Blende, innere Wand, Glaskasten vorn
const HOLZ = farbe('#9a7355'), HOLZ2 = farbe('#a06a3c'), DUNKEL = farbe('#333a42'), CREME = farbe('#f1e8d6'), ROT = farbe('#e2101c'), STAHL = farbe('#a9b0b4'), BLECH = farbe('#59626b');
const hell = (c, f) => c.clone().multiplyScalar(f), fein = (h) => (s, y) => [s / 2.4, y / (h * 6)];

/** Reihe ineinandergeschobener Einkaufswagen: Griffe vorn bei a, Körbe nach b hin ([x, z]), y = Boden */
export function wagenreihe(B, a, b, y, griff, { schritt = 0.25 } = {}) {
  const { K, S } = B, X = B.wand(a, b), n = Math.floor((X.l - 0.7) / schritt), C = farbe('#aeb5b9'), R = farbe('#26282a'), P = (s, h, o) => X.E(s, y + h, o);
  for (let i = 0; i <= n; i++) {
    const s = i * schritt; K.stange(P(s, 1.02, -0.27), P(s, 1.02, 0.27), 0.02, griff, { n: 5 });
    for (const o of [-0.25, 0.25]) { K.stange(P(s + 0.02, 1.0, o), P(s + 0.42, 0.16, o * 0.96), 0.011, C, { n: 3, enden: false }); K.stange(P(s + 0.46, 0.065, o - 0.015), P(s + 0.46, 0.065, o + 0.015), 0.06, R, { n: 6 }); }
  }
  const e = n * schritt + 0.75, netz = (p, q, r, t, no, l, h) => S.netz.quad(p, q, r, t, no, C, [0, 0], [l / 0.07, 0], [l / 0.07, h / 0.07], [0, h / 0.07]), neg = X.n.map((v) => -v);
  for (const o of [-0.26, 0.26]) { netz(P(0.1, 0.52, o * 0.9), P(e, 0.62, o * 0.9), P(e, 0.92, o), P(0.05, 0.97, o), o > 0 ? X.n : neg, e, 0.4); K.stange(P(0.05, 0.97, o), P(e, 0.92, o), 0.009, C, { n: 4 }); K.stange(P(0.25, 0.2, o * 0.92), P(e - 0.05, 0.2, o * 0.92), 0.012, C, { n: 4 }); }
  netz(P(0.1, 0.52, -0.24), P(0.1, 0.52, 0.24), P(e, 0.62, 0.24), P(e, 0.62, -0.24), [0, 1, 0], 0.5, e); netz(P(e, 0.62, 0.24), P(e, 0.62, -0.24), P(e, 0.92, -0.26), P(e, 0.92, 0.26), X.t, 0.5, 0.3);
  K.balken(P(0.09, 0.74, 0), P(0.12, 0.74, 0), 0.34, 0.2, griff); K._ring([[-0.05, -0.3], [e, -0.3], [e, 0.3], [-0.05, 0.3]].map(([s, o]) => xz(X, s, o)), y - 0.2, y + 1.05, 1.05);
}

export default {
  name: 'Penny', fern: true, ohneAsphalt: [283698897, 283698898, 283698902], ohneBaum: (x, z) => x > -468.6 && x < -457 && z > 75 && z < 110,      // Hof ist hell gepflastert; im Vorbau standen Bäume
  felder: { pe_pv: [7, 8.25, 40], pe_s1: [4.17, 0.98, 70], pe_s2: [2.15, 2, 80], pe_regal: [11.7, 2.85, 44], pe_uhr: [1.75, 1.24, 110], pe_logo: [1.35, 1.15, 90], pe_zeile: [1.55, 0.16, 90], pe_t1: [0.79, 2.3, 80], pe_t2: [0.85, 2.33, 80], pe_t3: [1.21, 2.23, 80], pe_info: [1.0, 1.25, 90], pe_banner: [3, 0.8, 50], pe_rolli: [0.32, 0.55, 150], pe_steht: [0.55, 0.9, 80] },
  malen(feld) {
    feld('pe_pv', (p, b, h) => { p.R(0, 0, b, h, '#8792a0'); for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { p.G(i + 0.025, j * 1.65 + 0.025, 0.95, 1.6, '#23324d', '#1a263d', '#202d47'); for (let k = 1; k < 6; k++) p.R(i + 0.025 + k * 0.158, j * 1.65 + 0.03, 0.008, 1.59, 'rgba(150,170,200,0.20)'); for (let k = 1; k < 10; k++) p.R(i + 0.03, j * 1.65 + 0.025 + k * 0.16, 0.94, 0.007, 'rgba(150,170,200,0.16)'); } });
    const rot = (p, b, h) => { p.G(0, 0, b, h, '#ee1420', '#e30f1b', '#d80c18'); p.R(0, 0, b, 0.03, 'rgba(255,140,130,0.5)'); }, KURS = 'italic 900 {}px "Arial Black", Arial, Helvetica, sans-serif';
    feld('pe_s1', (p, b, h) => { rot(p, b, h); p.T('PENNY', 1.42, h * 0.53, 0.42, 1.72, '#ffffff', KURS); p.O(2.42, h * 0.53 + 0.15, 0.075, 0.075, '#ffd500'); p.T('Much', 3.3, h * 0.55, 0.3, 0.78, '#ffffff'); p.R(b / 2 - 0.004, 0, 0.008, h, 'rgba(120,0,0,0.4)'); });
    feld('pe_s2', (p, b, h) => { rot(p, b, h); p.T('PENNY', b * 0.46, h * 0.47, 0.36, 1.5, '#ffffff', KURS); p.O(b * 0.46 + 0.86, h * 0.47 + 0.13, 0.07, 0.07, '#ffd500'); p.T('Much', b * 0.52, h * 0.71, 0.24, 0.6, '#ffffff'); });
    feld('pe_uhr', (p, b, h) => { p.R(0, 0, b, h, '#16181a'); p.R(0.03, 0.03, b - 0.06, h - 0.06, '#1f2022'); p.T('Montag - Samstag', 0.77, 0.27, 0.095, 1.3, '#efeeea', '400 {}px Arial, Helvetica, sans-serif'); p.T('7 bis 22 Uhr', 0.81, 0.54, 0.19, 1.38, '#f5a21b'); p.T('Für euch geöffnet.', 0.77, 0.81, 0.1, 1.3, '#efeeea'); p.R(1.36, h - 0.14, 0.32, 0.06, '#e8e6e0'); p.R(0.08, h - 0.12, 0.42, 0.025, '#8a8a86'); });
    // Schriftzug des Bäckers: auf dem Foto nicht zu lesen, deshalb nur der Schwung in Orange
    const schwung = (p, x, y, g, f) => { p.L([[x + 0.12 * g, y], [x + 0.03 * g, y + 0.22 * g], [x + 0.06 * g, y + 0.62 * g], [x + 0.14 * g, y + 0.98 * g]], 0.05 * g, f); p.L([[x + 0.12 * g, y], [x + 0.26 * g, y + 0.06 * g]], 0.035 * g, f); const w = (a, b, n, h) => { const l = []; for (let i = 0; i <= n * 6; i++) { const t = i / 6; l.push([a + t * 0.115 * g, b + Math.sin(t * Math.PI) ** 2 * -h * g + (i % 6 > 3 ? 0.012 * g : 0)]); } p.L(l, 0.036 * g, f); }; w(x + 0.27 * g, y + 0.36 * g, 6, 0.2); p.L([[x + 0.9 * g, y + 0.18 * g], [x + 1.1 * g, y + 0.08 * g]], 0.035 * g, f); w(x + 0.34 * g, y + 0.72 * g, 7, 0.19); };
    feld('pe_logo', (p, b, h) => { p.leer(0, 0, b, h); schwung(p, 0.06, 0.07, 1.05, '#d9772a'); });
    feld('pe_zeile', (p, b, h) => { p.leer(0, 0, b, h); for (let i = 0; i < 17; i++) p.R(0.03 + i * 0.088, 0.03 + (i % 3 ? 0 : 0.008), 0.058, 0.095, '#3a3330'); });
    const rahmen = (p, b, h) => p.R(0, 0, b, h, '#2c3238');
    const waren = (p, x, y, b, h, n, r) => { p.G(x, y, b, h, '#f3ead2', '#e9dcbd'); const z = h / n; for (let k = 0; k < n; k++) { for (let q = x + 0.02; q < x + b - 0.06;) { const w = 0.05 + r() * 0.1, u = z * (0.42 + r() * 0.36); p.R(q, y + (k + 1) * z - 0.035 - u, w, u, ['#c9382c', '#e0a52c', '#3f7a3c', '#2f5f9c', '#d8d2c4', '#a8632c', '#7a2f52', '#e06a2a', '#f0e6c8', '#4a8f8c'][Math.floor(r() * 10)]); q += w + 0.012; } p.R(x, y + (k + 1) * z - 0.035, b, 0.035, '#8c8a84'); p.R(x, y + (k + 1) * z - 0.03, b, 0.012, '#e8c53a'); } };
    feld('pe_t1', (p, b, h) => { rahmen(p, b, h); waren(p, 0.09, 0.09, b - 0.18, h - 0.2, 6, p.r); p.V([[0.09, 0.09], [0.4, 0.09], [0.09, 0.8]], 'rgba(230,238,244,0.18)'); });
    feld('pe_t2', (p, b, h) => { rahmen(p, b, h); p.G(0.1, 0.1, b - 0.2, h * 0.55, '#d9cba9', '#8c8674'); p.glas(0.1, h * 0.55 + 0.12, b - 0.2, h * 0.45 - 0.24, '#8b9294', '#5f676a'); p.R(b - 0.2, h * 0.48, 0.035, 0.3, '#c2c8cb'); });
    feld('pe_t3', (p, b, h) => { rahmen(p, b, h); p.R(0.09, 0.09, b - 0.18, h - 0.09, '#8f9496'); schwung(p, 0.36, 0.75, 0.5, '#2f3336'); p.R(b - 0.24, h * 0.5, 0.05, 0.14, '#d5d9da'); });
    feld('pe_info', (p, b, h) => { p.R(0, 0, b, h, '#2a2f34'); p.R(0.07, 0.07, b - 0.14, h - 0.14, '#efeae0'); p.R(0.1, 0.1, 0.4, 0.62, '#d8402f'); p.R(0.13, 0.2, 0.34, 0.3, '#f0c04a'); p.R(0.54, 0.1, 0.36, 0.62, '#4a5a3c'); for (let k = 0; k < 6; k++) p.R(0.12, 0.8 + k * 0.055, 0.7 - (k % 3) * 0.12, 0.022, '#8a857b'); });
    feld('pe_banner', (p, b, h) => { p.G(0, 0, b, h, '#a32a1c', '#8c2016', '#6d1a12'); for (let k = 0; k < 26; k++) p.O(1.55 + p.r() * 1.4, 0.1 + p.r() * 0.6, 0.06 + p.r() * 0.09, 0.05 + p.r() * 0.07, ['rgba(222,140,40,0.85)', 'rgba(198,84,30,0.85)', 'rgba(236,190,84,0.7)', 'rgba(120,60,24,0.8)'][k % 4]); p.R(0.18, 0.2, 1.1, 0.13, '#f0e2c8'); p.R(0.18, 0.44, 0.85, 0.11, '#e8c9a0'); });
    feld('pe_rolli', (p, b, h) => { p.R(0, 0, b, h, '#1f4fae'); p.R(0, 0, b, 0.13, '#5c7dc0'); p.R(0.05, 0.035, b - 0.1, 0.02, '#dfe6f2'); p.R(0.05, 0.075, b - 0.14, 0.02, '#dfe6f2'); p.O(0.13, 0.2, 0.026, 0.026, '#ffffff'); p.L([[0.135, 0.24], [0.145, 0.34], [0.215, 0.34], [0.25, 0.43]], 0.03, '#ffffff'); p.K(0.14, 0.385, 0.075, 0.075, 0.02, '#ffffff'); });
    feld('pe_steht', (p, b, h) => { p.R(0, 0, b, h, '#2b3035'); p.R(0.04, 0.04, b - 0.08, h - 0.08, '#eee9de'); p.O(b / 2, 0.55, 0.15, 0.11, '#c98a4a'); p.R(0.1, 0.14, b - 0.2, 0.06, '#b4522c'); p.R(0.12, 0.26, b - 0.26, 0.03, '#77726a'); });
    feld('pe_regal', (p, b, h) => {                                        // Laden hinter dem Glas: Decke mit Lichtbändern, blaue Blende, Regale, vorn rote Körbe
      p.G(0, 0, b, h, '#e9e4d6', '#cfc7b4'); p.R(0, 0, b, 0.42, '#d6d5cf'); for (let k = 0; k < 9; k++) p.R(0.3 + k * 1.3, 0.1 + (k % 2) * 0.12, 0.85, 0.07, '#fffdf4'); p.R(0, 0.42, b * 0.55, 0.32, '#4f97b8'); p.R(b * 0.55, 0.42, b * 0.45, 0.32, '#e0d6bf');
      for (let k = 0; k < 5; k++) waren(p, 0.1 + k * 2.34, 0.8, 2.1, h - 0.9, 5, p.r); for (const x of [4.6, 5.3, 6.0]) { p.R(x, h - 1.05, 0.55, 0.9, '#c3202a'); p.R(x + 0.06, h - 0.95, 0.43, 0.22, '#f0d9d2'); } p.R(0, h - 0.1, b, 0.1, '#b9b4a8');
    });
  },
  umbauen(haeuser) {
    const b = finde(haeuser, '1000Ur3G'); if (!b) return false;
    b.r = []; const halb = (s0, s1, tal, first) => prismen(HW, s0, s1, [tal, 39.9], [first, 42.8], [first, 42.8], 3);
    b.k = [...halb(0, 42.61, 0, -8.03), ...halb(0, 39.22, -16, -8.03), ...halb(0, 35.7, -16, -23.97), ...halb(0, 31.65, -32, -23.97), ...halb(0, 27.15, -32, -40), ...halb(13.83, 21.65, -48, -40)]; return b;
  },
  gelaende(D) {                                                            // Platz vor dem Markt: das Geländemodell stammt noch von vor dem Bau und liegt vorn bis 0,5 m zu tief
    const { x0, z0, nx, hmin, scale } = D.meta.terrain, q = D.q, zu = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
    for (let x = -483; x <= -448; x++) for (let z = 64; z <= 121; z++) {
      const w = Math.min(zu(x, -483, -473), zu(-x, 448, 457)) * Math.min(zu(z, 64, 74), zu(-z, -121, -111)), i = (z - z0) * nx + x - x0, h = q[i] * scale + hmin; if (w > 0 && h < BO) q[i] = Math.round((h + (BO - h) * w - hmin) / scale);
    }
  },
  bauen(B) {
    const { K, S, r } = B, AUF = [0, 1, 0], AB = [0, -1, 0], F = BO + 0.035, rahmen = (X, s, y0, y1, b = 0.08, o0 = -0.06, o1 = 0.06) => B.kasten(X, s - b / 2, s + b / 2, y0, y1, o0, o1, DUNKEL);
    const glas = (X, s0, s1, y0, y1, o = 0) => S.glas.quad(X.E(s0, y0, o), X.E(s1, y0, o), X.E(s1, y1, o), X.E(s0, y1, o), X.n, farbe('#a9bcc6'), [0, 0], [1, 0], [1, 1], [0, 1]);
    /** Holzschalung aus schmalen waagerechten Brettern, einzelne heller oder dunkler */
    const holz = (X, s0, s1, y0, y1, col, h, o = 0) => {
      B.mauer('bretter', X, [s0, s1, y0, y1], col, [], { o, uv: fein(h) }); const n = Math.round((s1 - s0) * (y1 - y0) * 5);
      for (let i = 0; i < n; i++) { const l = Math.min(s1 - s0, 0.7 + r() * 2.2), s = s0 + r() * (s1 - s0 - l), k = Math.floor(r() * (y1 - y0) / h), y = y0 + k * h; if (y + h > y1) continue; const f = 0.72 + r() * 0.62; K.quad(X.E(s, y + 0.006, o + 0.004), X.E(s + l, y + 0.006, o + 0.004), X.E(s + l, y + h - 0.006, o + 0.004), X.E(s, y + h - 0.006, o + 0.004), X.n, hell(col, f * 0.9)); }
    };
    // ---------- Vorbau: Blende, Decke mit Lampen, Dach ----------
    const N = B.wand([-459.8, 75.5], [-467.42, 75.5]), O = B.wand([-457.6, 109.05], [-457.6, 106.96]);
    holz(W, 0, W.l, UK, OK, HOLZ, 0.075); holz(G, 0, G.l, UK, OK, HOLZ, 0.075); holz(N, 0, N.l, BO - 0.7, OK, HOLZ, 0.075); holz(O, 0, O.l, UK, OK, HOLZ, 0.075);
    const decke = [[-467.42, 75.5], [-459.77, 75.5], [-459.77, 106.96], [-457.6, 106.96], [-457.6, 109.05], [-467.42, 109.05]]; B.platte('putz', decke, UK, AB, CREME); B.platte('beton', decke, OK - 0.05, AUF, farbe('#dcdddd'), true);
    for (const [X, a, e] of [[W, -0.06, W.l + 0.06], [G, -0.06, G.l + 0.03], [N, 0, N.l + 0.06], [O, 0, O.l]]) B.kasten(X, a, e, OK - 0.05, OK + 0.07, -0.3, 0.06, DUNKEL); B.kasten(W, W.l - 0.03, W.l + 0.035, UK, OK, -0.03, 0.035, DUNKEL);
    const licht = hell(farbe('#fff6e0'), 1.5); for (const [o, a, n, d] of [[-1.5, 2.2, 11, 3], [-5.6, 20.7, 4, 3.6], [-3.6, 22.4, 4, 3.2], [-5.4, 1.6, 2, 2.6]]) for (let i = 0; i < n; i++) K.stange(W.E(a + i * d, UK + 0.01, o), W.E(a + i * d, UK - 0.018, o), 0.085, licht, { n: 10 });
    for (const s of [9, 15, 21.1, 27.3, 33.44]) { const p = W.E(s, 0, -0.12); K.box(p[0], BO - 0.4, p[2], 0.18, UK - BO + 0.4, 0.18, 0, 1, DUNKEL); K._ring([[p[0] - 0.1, p[2] - 0.1], [p[0] + 0.1, p[2] - 0.1], [p[0] + 0.1, p[2] + 0.1], [p[0] - 0.1, p[2] + 0.1]], BO - 0.4, UK, 2.9); }
    K._ring(decke.slice(0, 2).concat([[-459.77, 109.05], [-467.42, 109.05]]), UK, OK, 1.2); K._ring([[-459.77, 106.96], [-457.6, 106.96], [-457.6, 109.05], [-459.77, 109.05]], UK, OK, 1.2);
    // rote Schilder
    const leucht = hell(farbe('#ffffff'), 1.2); B.kasten(W, 11.86, 16.03, 38.6, 39.58, 0, 0.3, dunkler(ROT, 0.75)); B.tafel(W, 'pe_s1', 11.86, 16.03, 38.6, 39.58, 0.306, leucht); B.kasten(G, 6.95, 9.1, 37.47, 39.47, 0, 0.35, dunkler(ROT, 0.8)); B.tafel(G, 'pe_s2', 6.95, 9.1, 37.47, 39.47, 0.356, leucht);
    // ---------- Nordende: Holzwand bis zum Boden, innen verputzt, daneben drei Scheiben ----------
    B.kasten(W, 0.01, 1.4, BO - 0.7, UK, -0.28, -0.004, CREME); holz(W, 0, 1.4, BO - 0.7, UK, HOLZ, 0.075); B.kasten(W, -0.01, 1.42, BO - 0.7, BO + 0.3, -0.3, 0.015, DUNKEL); B.kasten(N, 0, N.l + 0.01, BO - 0.7, BO + 0.3, -0.05, 0.015, DUNKEL);
    const NI = B.wand([-467.3, 75.74], [IX, 75.74]); B.mauer('putz', NI, [0, NI.l, BO - 0.2, UK], CREME); K._ring([[-467.42, 75.5], [-459.77, 75.5], [-459.77, 75.74], [-467.42, 75.74]], BO - 0.7, UK, 2.9); K._ring([[-467.42, 75.5], [-467.14, 75.5], [-467.14, 81.5], [-467.42, 81.5]], BO - 0.7, UK, 2.9);
    for (const s of [1.46, 2.96, 4.46, 5.95]) rahmen(W, s, BO - 0.1, UK - 0.08, 0.1, -0.14, -0.02); for (const y of [BO + 0.04, BO + 0.86, UK - 0.12]) B.kasten(W, 1.44, 5.97, y - 0.04, y + 0.04, -0.13, -0.03, DUNKEL); glas(W, 1.46, 5.95, BO + 0.05, UK - 0.1, -0.08);
    // ---------- Wand im Gang: Türen, Plakat, Schriftzug des Bäckers ----------
    const I = B.wand([IX, 75.5], [IX, 107.12]), t = (s0, s1, y1, bild) => ({ q: [s0, s1, F, y1], bild, tief: 0.1, col: DUNKEL }), Q = B.wand([IX, 107.12], [-457.6, 107.12]);
    B.mauer('putz', I, [0.24, 5.9, BO - 0.2, UK], CREME); B.mauer('putz', I, [19.1, I.l, BO - 0.2, UK], CREME, [t(19.45, 20.24, 37.9, 'pe_t1'), t(20.9, 21.75, 37.93, 'pe_t2'), t(24.65, 25.86, 37.83, 'pe_t3')]); B.mauer('putz', Q, [0, Q.l, BO - 0.6, UK], CREME);
    for (const [X, a, e] of [[I, 21.8, 24.6], [I, 25.92, I.l], [Q, 0, Q.l], [NI, 0, NI.l]]) B.kasten(X, a, e, BO - 0.1, BO + 0.17, 0, 0.012, farbe('#b9b2a4'));
    B.kasten(I, 27.88, 29.67, 36.91, 38.19, 0, 0.03, DUNKEL); B.tafel(I, 'pe_uhr', 27.9, 29.65, 36.93, 38.17, 0.036); B.tafel(I, 'pe_logo', 22.1, 23.45, 36.95, 38.1, 0.012); B.tafel(I, 'pe_zeile', 22.7, 24.25, 36.98, 37.14, 0.012);
    // ---------- Glaskasten: Pfeiler mit Infotafel, Rahmen, Schiebetür mit Banner, innen der Laden ----------
    const V = B.wand([GX, 81.4], [GX, 94.6]), SU = B.wand([GX, 94.6], [IX, 94.6]), NO = B.wand([IX, 81.4], [GX, 81.4]); B.mauer('putz', NO, [0, NO.l, BO - 0.2, UK], CREME); B.mauer('putz', V, [0, 1.5, BO - 0.2, UK], CREME); K._ring([[GX, 81.4], [IX, 81.4], [IX, 94.6], [GX, 94.6]], BO - 0.5, UK, 2.9);
    B.kasten(V, 0.2, 1.24, 36.56, 37.86, 0, 0.07, DUNKEL); B.tafel(V, 'pe_info', 0.22, 1.22, 36.6, 37.84, 0.076);
    const teilung = [1.54, 2.67, 3.9, 6.9, 8.15, 9.4, 10.65, 11.9, 13.15]; for (const s of teilung) rahmen(V, s, BO, UK); for (const s of [1.4, 2.78, 4.03]) rahmen(SU, s, BO, UK); for (const [X, a, e] of [[V, 1.5, 13.2], [SU, -0.05, SU.l]]) for (const [y, d] of [[BO + 0.07, 0.07], [UK - 0.05, 0.05]]) B.kasten(X, a, e, y - d, y + d, -0.055, 0.055, DUNKEL);
    glas(V, 1.5, 3.9, BO + 0.1, UK - 0.1); glas(V, 6.9, 13.2, BO + 0.1, UK - 0.1); glas(SU, 0, SU.l, BO + 0.1, UK - 0.1); for (const [X, a, e] of [[V, 1.5, 3.9], [V, 6.9, 13.2], [SU, 0, SU.l]]) K.stange(X.E(a, 36.42, 0.09), X.E(e, 36.42, 0.09), 0.022, STAHL, { n: 6 });
    for (const s of [3.98, 4.62, 5.36, 5.42, 6.14, 6.82]) rahmen(V, s, BO + 0.02, 37.56, 0.06, -0.12, -0.05); B.kasten(V, 3.9, 6.9, 37.5, 37.62, -0.13, 0.06, DUNKEL); glas(V, 3.95, 6.85, BO + 0.05, 37.5, -0.085); B.kasten(V, 3.92, 6.88, 37.62, 38.4, 0.0, 0.08, dunkler(ROT, 0.55)); B.tafel(V, 'pe_banner', 3.94, 6.86, 37.63, 38.39, 0.086);
    const LI = B.wand([IX - 0.02, 82.9], [IX - 0.02, 94.55]), LN = B.wand([GX + 0.08, 82.94], [IX, 82.94]); B.tafel(LI, 'pe_regal', 0, LI.l, BO, UK - 0.03, 0, hell(farbe('#ffffff'), 1.12)); B.mauer('putz', LN, [0, LN.l, BO, UK], farbe('#dbe3e6')); K.quad([GX, UK - 0.03, 82.9], [IX, UK - 0.03, 82.9], [IX, UK - 0.03, 94.6], [GX, UK - 0.03, 94.6], AB, farbe('#f2f2ee'));
    B.platte('platten', [[GX, 82.9], [IX, 82.9], [IX, 94.6], [GX, 94.6]], F + 0.01, AUF, farbe('#cfccc4')); for (const z of [84.6, 87.4, 90.2, 93]) for (const x of [-463, -461.2]) K.box(x, UK - 0.07, z, 1.1, 0.045, 0.28, 0, 1, hell(farbe('#ffffff'), 1.6));
    for (const [x, z, a, h, c, w] of [[-463.3, 83.5, 0.6, 1.3, '#c9252c', 0.5], [-463.2, 89.3, 1.0, 0.75, '#c9252c', 0.6], [-463.2, 90.5, 1.0, 0.95, '#d8b13a', 0.6], [-463.2, 91.8, 1.1, 0.7, '#c9252c', 0.6], [-463.1, 93.4, 1.0, 1.35, '#8d8a80', 0.45], [-461.2, 88.2, 1.4, 1.2, '#e8e3d6', 0.6], [-461.2, 91.6, 1.8, 1.3, '#e8e3d6', 0.6]]) { K.box(x, F, z, a, h, w, 0, 1, farbe(c)); for (let k = 0; k < 5; k++) K.box(x, F + h, z - a / 2 + (k + 0.5) * a / 5, a / 6, 0.1 + r() * 0.16, w * 0.8, 0, 1, farbe(['#e0a52c', '#3f7a3c', '#c9382c', '#e8e0cc', '#2f5f9c'][Math.floor(r() * 5)])); }
    // ---------- Holzwand unter dem großen Schild ----------
    const L = B.wand([-461.09, 108.73], [-461.09, 109.05]), H = B.wand([-457.6, 108.73], [-461.09, 108.73]), E = B.wand([-457.6, 109.05], [-457.6, 108.73]); holz(G, 6.33, G.l, BO - 0.6, UK, HOLZ2, 0.1); holz(L, 0, L.l, BO - 0.6, UK, hell(HOLZ2, 1.22), 0.1); holz(H, 0, H.l, BO - 0.6, UK, HOLZ2, 0.1); holz(E, 0, E.l, BO - 0.6, UK, HOLZ2, 0.1);
    B.kasten(G, 6.31, G.l + 0.02, BO - 0.7, BO + 0.3, -0.34, 0.02, DUNKEL); K.box(-461.09, BO, 109.05, 0.05, UK - BO, 0.05, 1, 0, DUNKEL); K._ring([[-461.09, 108.73], [-457.6, 108.73], [-457.6, 109.05], [-461.09, 109.05]], BO - 0.6, UK, 2.9);
    // ---------- Halle: fünf Dachstreifen voller Solarzellen, dunkle Blechränder ----------
    const streifen = (xt, yt, xf, yf, z0, z1, felder) => {                 // xt, yt = tiefe Kante, xf, yf = First
      const P = (x, z, d = 0) => [x, yt + (yf - yt) * (x - xt) / (xf - xt) + d, z], l = Math.hypot(xf - xt, yf - yt), k = Math.sign(xf - xt), nn = [-(yf - yt) / l * k, Math.abs(xf - xt) / l, 0], X = (q) => xt + (xf - xt) * q / l;
      B.schraege('K', [P(xt, z0), P(xt, z1), P(xf, z1), P(xf, z0)], BLECH, { unten: farbe('#6f7780'), tief: 0.22 });
      for (const z of [z0, z1]) K.balken(P(xt, z, -0.1), P(xf, z, -0.1), 0.06, 0.24, dunkler(BLECH, 0.85)); K.balken(P(xt, z0, -0.1), P(xt, z1, -0.1), 0.06, 0.24, dunkler(BLECH, 0.85));
      const a = l - 7.35, S0 = S.bild; for (const [u, v] of felder) for (let z = u; z < v - 0.8; z += 8.25) { const n = Math.min(5, Math.floor((v - z) / 1.65 + 0.02)), e = n * 1.65; if (n < 1) break; const q = (x, w) => P(X(x), w).map((c, i) => c + nn[i] * 0.09); S0.quad(q(a, z), q(a, z + e), q(a + 7, z + e), q(a + 7, z), nn, leucht, B.uv('pe_pv', 0, 0), B.uv('pe_pv', 0, n / 5), B.uv('pe_pv', 1, n / 5), B.uv('pe_pv', 1, 0)); K.quad(q(a - 0.03, z).map((c, i) => c - nn[i] * 0.085), q(a - 0.03, z + e).map((c, i) => c - nn[i] * 0.085), q(a - 0.03, z + e), q(a - 0.03, z), [-k, 0, 0], DUNKEL); }
    };
    streifen(-461.6, 39.3, -451.8, 42.86, 62.7, 75.5, [[63.4, 75.3]]); streifen(-460.05, 39.87, -451.8, 42.86, 75.5, 108.8, [[76, 87.7], [88.3, 101.6], [102.2, 107.6]]); streifen(-443.72, 39.93, -451.8, 42.86, 62.7, 105.1, [[63.4, 76.7], [77.3, 90.6], [91.2, 104.5]]);
    streifen(-443.72, 39.93, -435.8, 42.86, 62.7, 101.8, [[63.4, 76.7], [77.3, 90.6], [91.2, 99.6]]); streifen(-427.75, 39.93, -435.8, 42.86, 62.7, 97.7, [[63.4, 76.7], [77.3, 90.6], [91.2, 96.3]]); streifen(-427.75, 39.93, -419.5, 42.93, 62.7, 93.1, [[63.4, 76.7], [77.3, 88.9]]); streifen(-410.1, 39.3, -419.8, 42.9, 76.5, 87.5, [[77.2, 85.6]]);
    for (const [x, z1] of [[-451.8, 108.8], [-435.8, 101.8]]) K.balken([x, 42.9, 62.7], [x, 42.9, z1], 0.34, 0.07, dunkler(BLECH, 0.9)); for (const [x, z1] of [[-443.72, 105.1], [-427.75, 97.7]]) K.balken([x, 39.99, 62.7], [x, 39.99, z1], 0.42, 0.06, farbe('#8b949b'));
    B.rinne([-461.68, 39.24, 75.5], [-461.68, 39.24, 62.7], 0.09, BLECH);
    // weißer Anbau an der Nordseite (steht auf dem Luftbild und im 3D-Modell des Landes)
    { const c = [[-438.5, 64.4], [-438.5, 57.5], [-431.4, 57.5], [-431.4, 64.4]], WS = farbe('#e9ebeb'); for (let i = 0; i < 3; i++) { const X = B.wand(c[i + 1], c[i]); B.mauer('putz', X, [0, X.l, 34.6, 39.6], WS); } B.platte('beton', c, 39.6, AUF, farbe('#dfe1e1'), true); for (let i = 0; i < 3; i++) K.balken([c[i][0], 39.62, c[i][1]], [c[i + 1][0], 39.62, c[i + 1][1]], 0.12, 0.1, farbe('#b9bec1')); K._ring(c, 34, 39.65, 4); }
    // ======================= im Gang und davor =======================
    B.boden('platten', [[-468.42, 75.5], [-459.9, 75.5], [-459.9, 107], [-457.6, 107], [-457.6, 109.1], [-468.42, 109.1]], { lift: 0.03, col: hell(farbe('#efe6d6'), 1.3) });
    for (const z of [104.55, 105.35, 106.15]) wagenreihe(B, [-465.3, z], [-460.2, z], F, ROT); for (const z of [77.4, 78.25]) wagenreihe(B, [-464.6, z], [-460.2, z], F, ROT);
    const buegel = (a, b, h) => { const e = (p, y) => [p[0], y, p[1]]; K.zug([e(a, BO - 0.1), e(a, BO + h), e(b, BO + h), e(b, BO - 0.1)], 0.024, STAHL, { n: 7 }); K.hindLinie(e(a, 0), e(b, 0), 0.06, BO - 0.1, BO + h, 0.3); };
    buegel([-464.6, 106.95], [-462.9, 106.95], 0.92); buegel([-464.9, 103.95], [-463.2, 103.95], 0.92); buegel([-471.65, 96.6], [-470.65, 96.1], 0.77); buegel([-470.5, 96.05], [-469.3, 95.4], 0.77);
    const KU = farbe('#a79a8c'); for (const [z, c] of [[97.1, '#4f7a2c'], [99.3, '#4c7a30'], [101, '#557f2e'], [103.1, '#4a7030']]) { K.box(-464.3, F, z, 0.74, 0.62, 0.74, 0, 1, KU); K.box(-464.3, F + 0.6, z, 0.62, 0.03, 0.62, 0, 1, farbe('#4a3a2c')); B.strauch(-464.3, F + 0.86, z, 0.33, 0.32, 0.33, c, { g: 0.13, dichte: 46, unten: -0.8 }); K._ring([[-464.68, z - 0.38], [-463.92, z - 0.38], [-463.92, z + 0.38], [-464.68, z + 0.38]], BO - 0.1, F + 0.62, 0.7); }
    for (const [a, b] of [[97.47, 98.93], [99.67, 100.63], [101.37, 102.73]]) for (const x of [-464.5, -464.3, -464.1]) K.balken([x, F + 0.47, a - 0.02], [x, F + 0.47, b + 0.02], 0.17, 0.05, farbe('#c69a63'));
    { const X = B.wand([-463.35, 97.75], [-463.35, 98.3]); B.kasten(X, 0, 0.55, F + 0.08, F + 0.98, -0.03, 0, DUNKEL); B.tafel(X, 'pe_steht', 0, 0.55, F + 0.08, F + 0.98, 0.006); for (const s of [0.05, 0.5]) K.stange(X.E(s, F, 0.02), X.E(s, F + 0.1, 0), 0.015, DUNKEL, { n: 5 }); }
    for (const z of [97.7, 101.2, 103.8]) { const X = B.wand([-468.12, z - 0.16], [-468.12, z + 0.16]); K.stange([-468.14, BO - 0.1, z], [-468.14, BO + 0.95, z], 0.018, STAHL, { n: 6 }); B.kasten(X, 0, 0.32, BO + 0.42, BO + 0.97, 0, 0.012, farbe('#24468c')); B.tafel(X, 'pe_rolli', 0, 0.32, BO + 0.42, BO + 0.97, 0.018); }
    // Bordstein, dunkle Stellplätze mit gestrichelten Linien, Pflanzinsel
    const bord = (p, c0 = '#545b61', c1 = '#6a7177', h = 0.09, d = 0.14) => { for (let i = 0; i + 1 < p.length; i++) { const X = B.wand(p[i], p[i + 1]), n = Math.max(1, Math.round(X.l / 0.95)); for (let k = 0; k < n; k++) { const m = xz(X, (k + 0.5) * X.l / n, 0); K.box(m[0], B.Hb(...m) - 0.15, m[1], X.l / n - 0.012, 0.15 + h, d, X.t[0], X.t[2], farbe(k % 2 ? c0 : c1)); } } };
    const HELL = farbe('#cdc6bb'), GRAU = farbe('#86888b'), bucht = [[-472.1, 95.9], [-468.55, 97.9], [-468.55, 107.9], [-472.1, 107.9]];
    B.boden('verbund', [[-479.8, 54.8], [-466.8, 57.2], [-466.8, 75.4], [-468.55, 75.4], [-468.55, 97.9], [-472.1, 95.9], [-478.95, 95.9], [-478.4, 88.2], [-478.1, 85.8], [-475.4, 64.8], [-475.6, 63.2], [-480.7, 62.6]], { col: HELL });      // helles Pflaster vor dem Markt, dunkle Stellplätze
    B.boden('verbund', [[-478.95, 95.9], [-472.1, 95.9], [-472.1, 107.9], [-468.55, 107.9], [-468.55, 109.2], [-457.6, 109.2], [-457.6, 113.6], [-466.4, 119.6], [-488, 119.6], [-487.3, 113.8], [-481.3, 112.9]], { col: HELL });
    B.boden('verbund', bucht, { col: GRAU }); B.boden('verbund', [[-466.8, 63.2], [-461.7, 63.2], [-461.7, 75.4], [-466.8, 75.4]], { col: GRAU });
    for (const [a, b, c, d, n] of [[[-480.2, 64.7], [-475.5, 65], [-478.2, 85.7], [-482.6, 85.4], 8], [[-483.2, 88.1], [-478.5, 88.3], [-481.4, 112.7], [-486, 112.2], 10]]) {
      B.boden('verbund', [a, b, c, d], { col: GRAU }); const m = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; for (let i = 1; i < n; i++) { const p = m(a, d, i / n), q = m(b, c, i / n); for (let k = 0; k < 8; k++) B.strich(m(p, q, k / 8 + 0.02), m(p, q, k / 8 + 0.085), 0.1); }
    }
    for (const z of [66.2, 69.2, 72.3]) for (let x = -466.5; x < -462; x += 0.62) B.strich([x, z], [x + 0.36, z], 0.1); for (const z of [99.8, 102.45, 105.1]) for (let x = -471.9; x < -468.8; x += 0.62) B.strich([x, z], [x + 0.36, z], 0.1); bord([[-472.05, 96.9], [-471.2, 97.35], [-469.4, 97.55], [-468.52, 98], [-468.52, 109.9]]);
    const INSEL = [[-472.4, 111.3], [-471.4, 110.75], [-468, 110.9], [-467.6, 111.6], [-468.3, 112.6], [-469.6, 113.05], [-472.4, 112.7]]; bord([...INSEL, INSEL[0]], '#8d9296', '#a3a7aa', 0.13, 0.13); B.boden('beton', INSEL, { lift: 0.09, col: farbe('#6b5f45') });
    for (let i = 0; i < 34; i++) { const x = -472 + r() * 4, z = 111.2 + r() * 1.4; if ((x > -468.8 && z > 112) || (x < -471.5 && z < 111.4)) continue; B.strauch(x, BO + 0.12, z, 0.42 + r() * 0.16, 0.07 + r() * 0.05, 0.36 + r() * 0.14, ['#8f9a4c', '#9a9656', '#84964a', '#a39058'][i % 4], { g: 0.09, dichte: 40, kern: false, unten: -0.2 }); }
  },
};
