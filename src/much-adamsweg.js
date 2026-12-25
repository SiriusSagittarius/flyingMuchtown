/**
 * Adamsweg 1 und 3: das hellblaue Haus mit den zwei Garagen, der hintere Teil auf den weißen Stützen und der Garten davor (Hecke mit Mülltonnen,
 * Holzzaun, Blauregen, blaue Gartenhütte), nach Svens Street-View-Bild vom 24.12.2026. Die Maße sind aus dem Bild auf die Wände des amtlichen
 * Modells gerechnet. West- und Südseite sind auf keinem Bild und bleiben, wie sie waren.
 */
import { farbe, dunkler, wand, prismen, finde, xz, begraben, linieWeg, teile } from './much-strasse.js?v=1';

const BLAU = farbe('#eaf6fb'), WEISS = farbe('#f1efe9'), HOLZ = farbe('#efeeea'), DACH = farbe('#575d63'), ZINK = farbe('#7b8286'), SOCKEL = farbe('#b9b5ad'), BANK = farbe('#ecebe6');
const STEHT = (s, y) => [0.06 + (y + 12) / 60, s / 0.85];                               // Bretter senkrecht statt waagerecht
const SO = [279.93, 50], NO = [281, 31.68], NW = [273.92, 31.25];          // das Haus an der Straße
const lamellen = (p, x, y, b, h, f, d = 0.05) => { for (let k = y; k < y + h - 0.01; k += d) { p.R(x, k, b, d, f); p.R(x, k + d * 0.72, b, d * 0.28, 'rgba(60,64,66,0.42)'); } };

/** Mülltonne mit zwei Rädern: Mitte, Blickrichtung w, Farbe von Deckel und Tonne */
export const tonne = (B, x, z, w, deckel, korpus = '#2f3235') => { const { K } = B, P = K.lok(x, z, Math.cos(w), Math.sin(w)), C = farbe(korpus), n = [B.neg(P.s), P.v, P.s, B.neg(P.v)], u = [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]], o = [[-0.27, -0.26], [0.26, -0.26], [0.26, 0.26], [-0.27, 0.26]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.quad(P(...u[i], 0.05), P(...u[j], 0.05), P(...o[j], 0.95), P(...o[i], 0.95), n[i], C); } K.balken(P(-0.31, 0, 0.99), P(0.3, 0, 0.97), 0.56, 0.07, farbe(deckel)); K.stange(P(-0.22, -0.24, 0.11), P(-0.22, 0.24, 0.11), 0.11, farbe('#1d1e20'), { n: 9 }); K.hindKasten(P, -0.3, 0.3, -0.27, 0.27, -0.5, 1.02, 0.3); };

export const adamsweg3 = {
  name: 'Adamsweg 3 (hellblaues Haus)',
  felder: { ad_g: [2.55, 2.45, 60], ad_v: [2.55, 2.45, 60], ad_n: [0.9, 1.5, 90], ad_u: [0.9, 1.65, 90], ad_k: [0.85, 1, 80], ad_e: [2.5, 2.65, 70], ad_t: [2.6, 2.2, 50] },
  malen(feld) {
    const W = '#f1f1ee', G = ['#a3adb1', '#6d787d'];
    feld('ad_g', (p, b, h) => { p.fenster(0, 1.28, b, h - 1.28, { f: W, d: 0.09, fl: 2, glas: G, stoff: 'halb' }); lamellen(p, 0, 0, b, 1.3, '#c6c8c3'); p.R(0, 1.27, b, 0.05, '#dededa'); });
    feld('ad_v', (p, b, h) => { p.R(0, 0, b, h, '#5c6265'); lamellen(p, 0, 0, b, h - 0.1, '#b3b6b2', 0.075); for (const x of [0.9, 1.55]) p.R(x, 0, 0.12, h - 0.1, 'rgba(236,238,236,0.55)'); p.R(0, h - 0.12, b, 0.12, W); });
    for (const n of ['ad_n', 'ad_u']) feld(n, (p, b, h) => p.fenster(0, 0, b, h, { f: W, d: 0.07, ober: 0.33, kaempfer: 0.05, glas: G }));
    feld('ad_k', (p, b, h) => p.fenster(0, 0, b, h, { f: W, d: 0.07, glas: ['#7f8a8f', '#566065'] }));
    feld('ad_e', (p, b, h) => { p.R(0, 0, b, h, '#e8e8e4'); lamellen(p, 0, 0, 1.38, h, '#c9cbc6'); p.G(1.38, 0, 0.36, h, '#5c6467', '#3a4043'); p.R(1.74, 0, 0.76, h, W); p.glas(1.83, 0.1, 0.58, 0.36, '#98a3a7', '#66716f'); p.glas(1.86, 0.62, 0.2, h - 0.85, '#98a3a7', '#66716f'); p.R(2.3, 1.45, 0.05, 0.3, '#5b5f61'); });
    feld('ad_t', (p, b, h) => { p.G(0, 0, b, h, '#eceae5', '#e2e0da'); for (let k = 1; k < 5; k++) p.R(0, k * h / 5, b, 0.02, 'rgba(110,108,100,0.4)'); p.R(b / 2 - 0.06, h - 0.62, 0.12, 0.035, '#4c5052'); });
  },
  umbauen(haeuser) {
    const b = finde(haeuser, 'Ur4k'); if (!b) return false;
    linieWeg(b, SO, NO); linieWeg(b, NO, NW); b.r = []; b.k = prismen(wand(SO, NO), 0, 18.35, [0, -3.78], [-3.55, -2.25], [-7.1, -3.78]); return b;
  },
  bauen(B) {
    const { K } = B, T = teile(B), W = B.wand(SO, NO), N = B.wand(NO, NW), L = W.l, M = N.l, U = -8.17, bank = { bank: BANK, tief: 0.22 };
    // Straßenseite: unten Putz, oben senkrechte Bretter, alle Fenster eines Stockwerks auf einer Höhe
    B.mauer('putz', W, [0, L, -11.6, U], WEISS, [T.f(1.55, 4.05, -11.15, -8.47, 'ad_e', { tief: 0.3, col: WEISS }), T.f(5.72, 6.62, -10.2, -8.55, 'ad_u', bank), T.f(8.35, 10.95, -11.15, -8.95, 'ad_t', { tief: 0.32, col: WEISS }), T.f(11.35, 13.95, -11.15, -8.95, 'ad_t', { tief: 0.32, col: WEISS }), T.f(15.68, 16.58, -10.2, -8.55, 'ad_u', bank)].map((q) => (q.bild === 'ad_u' ? { ...q, col: WEISS } : q)));
    B.mauer('bretter', W, [0, L + 0.05, U, -3.8], BLAU, [T.f(1.5, 4.05, -8.13, -5.7, 'ad_g', { tief: 0.22, col: BLAU }), T.f(5.72, 6.62, -7.2, -5.7, 'ad_n', { ...bank, col: BLAU }), T.f(8.45, 11.0, -8.13, -5.7, 'ad_g', { tief: 0.22, col: BLAU }), T.f(11.5, 14.05, -8.13, -5.7, 'ad_v', { tief: 0.22, col: BLAU }), T.f(15.68, 16.58, -7.2, -5.7, 'ad_n', { ...bank, col: BLAU })], { o: 0.05, uv: STEHT });
    // Giebel nach Norden
    const reihe = [[0.62, 1.52], [2.26, 3.16], [3.94, 4.84]];
    B.mauer('putz', N, [0, M, -11.6, U], WEISS, reihe.map(([a, e]) => T.f(a, e, -10.15, -8.5, 'ad_u', { ...bank, col: WEISS })));
    B.mauer('bretter', N, [[-0.05, U], [M, U], [M, -3.8], [3.55, -2.33], [-0.05, -3.82]], BLAU, [...reihe.map(([a, e]) => T.f(a, e, -7.2, -5.7, 'ad_n', { ...bank, col: BLAU })), T.f(3.1, 3.95, -4.2, -3.2, 'ad_k', { ...bank, col: BLAU })], { o: 0.05, uv: STEHT });
    for (const [X, a, e] of [[W, 0, L + 0.05], [N, -0.05, M]]) { B.kasten(X, a, e, U - 0.05, U, 0, 0.055, farbe('#7d8d94')); const luecken = X === W ? [[0, 1.55], [4.05, 8.35], [10.95, 11.35], [13.95, L]] : [[0, M]]; for (const [s, t] of luecken) B.kasten(X, s, t, -11.6, -10.9, 0, 0.025, SOCKEL); }
    B.kasten(W, -0.02, 0.04, U, -3.85, 0, 0.055, BLAU); B.kasten(N, M - 0.04, M + 0.02, U, -3.85, 0, 0.055, BLAU);
    // Dach mit weitem weißem Überstand, sichtbare Sparren und Pfetten
    B.satteldach(W, { s0: -0.5, s1: L + 0.72, vorn: [0.6, -4.03], first: [-3.55, -2.25], hinten: [-7.7, -4.03], col: DACH, unten: HOLZ, ort: [HOLZ, HOLZ], brett: 0.24, rinnen: ZINK });
    for (let s = 0.25; s < L + 0.6; s += 0.92) { K.balken(W.E(s, -3.92, 0.02), W.E(s, -4.14, 0.55), 0.1, 0.14, HOLZ); K.balken(W.E(s, -3.92, -7.12), W.E(s, -4.14, -7.65), 0.1, 0.14, HOLZ); }
    for (const [s, y] of [[0.45, -3.86], [3.55, -2.56], [M - 0.45, -3.86]]) K.balken(N.E(s, y, 0), N.E(s, y, 0.66), 0.17, 0.2, HOLZ);
    // Fallrohr schräg über die Bretter, Standrohr an der Ecke zum hinteren Teil, Wandlampe
    B.rohr([W.E(9.35, -4.06, 0.66), W.E(9.42, -4.28, 0.6), W.E(11.12, -5.08, 0.14), W.E(11.18, -5.3, 0.14), W.E(11.18, -11.25, 0.14)], 0.05, ZINK, W.n); for (const y of [-6.4, -8.6, -10.4]) B.kasten(W, 11.11, 11.25, y, y + 0.04, 0.05, 0.2, dunkler(ZINK, 0.85));
    B.kasten(N, 6.42, 6.72, -5.86, -5.66, 0.18, 0.42, ZINK); B.rohr([N.E(6.57, -5.84, 0.3), N.E(6.6, -6.05, 0.28), N.E(6.98, -6.55, 0.14), N.E(6.98, -6.75, 0.14), N.E(6.98, -11.25, 0.14)], 0.05, ZINK, N.n);
    { const p = N.E(1.86, -9.15, 0.1); K.box(p[0], p[1], p[2], 0.14, 0.26, 0.16, N.t[0], N.t[2], farbe('#4b4f52')); K.box(p[0], p[1] + 0.26, p[2], 0.2, 0.04, 0.22, N.t[0], N.t[2], farbe('#33373a')); }

    // ======================= Garten zur Straße =======================
    const { r, AUF } = B, Hb = B.Hb; void AUF;
    B.boden('verbund', [[280.45, 42], [280.85, 36.2], [285, 35], [285.3, 42]], { col: farbe('#c3beb4') });                                                     // Einfahrt vor den Garagen
    B.boden('verbund', [[285, 29.05], [285, 27.85], [282.9, 27.75], [281.8, 28.4], [281.8, 31.5], [283.35, 31.5], [283.35, 29.05]], { col: farbe('#b5a99d') });    // Platz für die Tonnen
    B.boden('verbund', [[281.3, 26.5], [280.4, 27.3], [277.8, 27.7], [275, 27.5], [273.5, 26.5], [272.9, 25.2], [273.4, 23.8], [276.9, 23.3], [281.4, 23.5], [281.6, 24.7]], { col: farbe('#a88f82') });   // Weg zum Eingang hinten
    const gruen = '#6c9a3a', hoch = (a, b, h) => (t, w) => Hb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) + h + Math.sin(t * 23 + w * 2) * 0.03;
    for (const [a, b, br] of [[[283.9, 29.4], [283.9, 31.9], 1.0], [[284.4, 32.55], [280.95, 32.4], 0.95], [[281.3, 32], [281.3, 28.75], 0.85]]) B.hecke(a, b, br, (t) => hoch(a, b, -0.08)(t, 0), hoch(a, b, 1.27), gruen, { g: 0.17, dichte: 44 });
    tonne(B, 283.1, 29.2, -1.4, '#5b3527', '#4a2b20'); tonne(B, 282.55, 29.5, -1.5, '#e0c22f'); tonne(B, 282.15, 30.15, -1.6, '#e0c22f'); tonne(B, 282.0, 30.85, -1.5, '#5b7f55');
    // Holzzaun mit runden Latten
    const LATTE = ['#b59b74', '#a98f69', '#bda581', '#a08761'].map(farbe), zaun = [[284.05, 27.75], [284.15, 25.3], [283.8, 23.5], [283.75, 19.7]];
    for (let i = 0; i + 1 < zaun.length; i++) {
      const X = B.wand(zaun[i], zaun[i + 1]), y = (s) => Hb(...xz(X, s, 0)), n = Math.round(X.l / 0.135);
      for (const h of [0.24, 0.62]) K.balken(X.E(0, y(0) + h, -0.03), X.E(X.l, y(X.l) + h, -0.03), 0.03, 0.075, LATTE[1]);
      for (let k = 1; k < n; k++) { const s = X.l * k / n, u = y(s), c = LATTE[(k * 7 + i) % 4], h = 0.76 + ((k * 13) % 5) * 0.006; K.balken(X.E(s, u + 0.05, 0), X.E(s, u + h, 0), 0.08, 0.026, c, X.t); K.stange(X.E(s, u + h, -0.013), X.E(s, u + h, 0.013), 0.04, c, { n: 8 }); }
      const pf = [0, ...(X.l > 3 ? [X.l / 2] : []), ...(i === zaun.length - 2 ? [X.l] : [])]; for (const s of pf) K.balken(X.E(s, y(s) - 0.1, -0.03), X.E(s, y(s) + 0.98, -0.03), 0.11, 0.11, farbe('#8d8674'), X.t);
      K.hindLinie(X.E(0, 0, 0), X.E(X.l, 0, 0), 0.1, y(0) - 0.3, y(0) + 0.8, 0.6);
    }
    // Blauregen auf zwei Pfosten, weiß blühende Sträucher, helle und rötliche Büsche, Gräser
    const STAMM = farbe('#6d5a48'); for (const [x, z] of [[281.42, 27.36], [281.38, 28.55]]) K.stange([x, Hb(x, z) - 0.1, z], [x, -8.75, z], 0.055, STAMM, { n: 7 }); K.stange([281.42, -8.78, 27.2], [281.36, -8.78, 28.8], 0.05, STAMM, { n: 6 });
    K.zug([[281.15, -11.3, 27.15], [281.3, -10.7, 27.3], [281.1, -10.1, 27.2], [281.25, -9.4, 27.45], [280.9, -8.8, 27.7]], 0.06, farbe('#8a7a62'), { n: 7 });
    B.strauch(280.75, -8.72, 27.95, 1.95, 0.72, 1.7, '#90b04c', { g: 0.26, dichte: 24, unten: -0.95, ballen: 8 }); B.strauch(280.85, -8.85, 27.9, 2.0, 0.8, 1.75, '#f0eee2', { g: 0.13, dichte: 11, kern: false, unten: -0.25 });
    B.strauch(278.05, -10.2, 25.25, 1.2, 1.05, 1.15, '#3f6a2b', { g: 0.24, dichte: 26, unten: -1, ballen: 7 }); B.strauch(278.05, -10.15, 25.25, 1.24, 1.05, 1.2, '#f1f0e6', { g: 0.1, dichte: 5, kern: false, unten: -0.7 }); K.hindKreis(278.05, 25.25, 0.95, -11.6, -9.3, 0.6);
    B.strauch(282.55, -10.62, 28.0, 0.82, 0.66, 0.62, '#79aa38', { g: 0.24, dichte: 26, unten: -1 }); B.strauch(279.1, -10.65, 30.2, 0.75, 0.6, 0.6, '#9a7b3c', { g: 0.22, dichte: 24, unten: -1 }); B.strauch(277.2, -10.75, 29.9, 0.7, 0.5, 0.55, '#6f8f45', { g: 0.22, dichte: 24, unten: -1 });
    const gras = (x, z, h) => { const y = Hb(x, z) - 0.03; for (let k = 0; k < 46; k++) { const w = r() * 6.28, d = 0.35 + r() * 0.55, l = h * (0.7 + r() * 0.45), a = [x + Math.cos(w) * 0.12, y, z + Math.sin(w) * 0.12], m = [x + Math.cos(w) * d * 0.45, y + l * 0.75, z + Math.sin(w) * d * 0.45], e = [x + Math.cos(w) * d, y + l, z + Math.sin(w) * d], q = [-Math.sin(w) * 0.022, 0, Math.cos(w) * 0.022], c = farbe(['#86a653', '#74964a', '#9ab465'][k % 3]), nn = [Math.cos(w) * 0.4, 0.9, Math.sin(w) * 0.4], P = (p, f) => p.map((v, i) => v + q[i] * f); K.beidseitig([P(a, -1), P(a, 1), P(m, 1), P(m, -1)], nn, c); K.beidseitig([P(m, -1), P(m, 1), e], nn, c); } };
    gras(282.1, 25.6, 0.85); gras(283.35, 24.95, 0.8); gras(283.15, 24.1, 0.75); gras(282.9, 26.6, 0.45);
    { const y = Hb(280.9, 26.5) + 0.05, S = farbe('#7f878b'); for (const x of [280.5, 281.35]) K.stange([x, y, 26.2], [x, y, 26.75], 0.02, S, { n: 5 }); K.stange([280.5, y, 26.2], [281.35, y, 26.2], 0.02, S, { n: 5 }); for (const x of [280.62, 280.9, 281.18]) K.zug([[x, y, 26.2], [x, y + 0.36, 26.3], [x, y + 0.36, 26.55], [x, y, 26.7]], 0.014, S, { n: 5 }); }
    // geschnittene junge Bäume an der Einfahrt
    for (const [x, z] of [[282, 34.5], [282.2, 43.2], [281.9, 48.3]]) {
      const y = Hb(x, z), RI = farbe('#7b6f5e'); K.zug([[x, y - 0.2, z], [x + 0.03, y + 1.2, z], [x, y + 2.25, z + 0.03]], 0.13, RI, { n: 8 }); K._ring([[x - 0.15, z - 0.15], [x + 0.15, z - 0.15], [x + 0.15, z + 0.15], [x - 0.15, z + 0.15]], y, y + 2.4, 1);
      for (let i = 0; i < 44; i++) { const w = i * 2.4, st = 0.5 + (i % 6) * 0.17, l = 1.1 + r() * 0.5, y0 = y + 1.7 + (i % 5) * 0.12, e = [x + Math.cos(w) * Math.cos(st) * l, y0 + Math.sin(st) * l, z + Math.sin(w) * Math.cos(st) * l]; K.stange([x, y0, z], e, 0.026, RI, { n: 4, r1: 0.012 }); if (i % 3 === 0) B.strauch(x + (e[0] - x) * 0.8, y0 + (e[1] - y0) * 0.8, z + (e[2] - z) * 0.8, 0.3, 0.3, 0.3, i % 2 ? '#8fb145' : '#a2c056', { g: 0.1, dichte: 26, kern: false }); }
    }
  },
};

// ======================= Hinterer Teil: Haus mit Eckfenster und dem Vorbau auf Stützen =======================
const G = wand([272.09, 27.09], [266.66, 24.97]), V = wand([272.7, 25.66], [267.35, 23.36]), GW = -1.2, FS = 3.3, OST = (s) => -2.15 - 0.43 * (FS - s), WEST = (s) => -2.15 - 0.44 * (s - FS), KERN = (s) => (s < FS ? OST(s) : WEST(s));
const PULT = (x) => Math.min(-5.6 + 0.39 * (274.3 - x), -4.45), VD = (o) => -5.5 - 0.385 * o;                        // Pultdach am Eckfenster, Dach des Vorbaus
export const adamsweg1 = {
  name: 'Adamsweg 1 (hinterer Teil)', felder: { ad_c: [0.78, 1, 100], ad_b: [0.9, 2.15, 80], ad_s: [0.4, 1.25, 80], ad_o: [0.82, 1.02, 80] },
  malen(feld) {
    const W = '#f1f1ee';
    feld('ad_c', (p, b, h) => p.fenster(0, 0, b, h, { f: W, d: 0.07, spr: [1, 1], glas: ['#87928f', '#5a6662'], stoff: 'halb' }));
    feld('ad_b', (p, b, h) => { p.R(0, 0, b, h, '#e9e9e5'); p.R(0.06, 0.06, b - 0.12, h - 0.06, '#2f4f8f'); p.glas(0.3, 0.3, 0.3, 1.2, '#52607a', '#2c3850'); p.R(0.72, 1.05, 0.04, 0.22, '#c9ccca'); });
    feld('ad_s', (p, b, h) => p.fenster(0, 0, b, h, { f: W, d: 0.05, glas: ['#8a9594', '#5d6766'] })); feld('ad_o', (p, b, h) => p.fenster(0, 0, b, h, { f: W, d: 0.07, glas: ['#c3cbca', '#8f9a99'], stoff: 'halb' }));
  },
  umbauen(haeuser) {
    const b = finde(haeuser, 'Uq8u'); if (!b) return false;
    const nah = (q, p) => q.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 0.03), paar = (...P) => (q) => P.every((p) => nah(q, p));
    // Nordseite und Osterker neu, dazu Vorbau; Dachflächen, die hier neu gezeichnet werden, heraus
    const NORD = [[[272.7, 25.66], [267.35, 23.36]], [[272.09, 27.09], [272.7, 25.66]], [[267.35, 23.36], [266.66, 24.97]], [[266.66, 24.97], [266.37, 25.65]], [[266.37, 25.65], [265.79, 25.39]], [[265.79, 25.39], [265.56, 25.97]], [[265.56, 25.97], [263.25, 24.96]], [[272.41, 28.92], [272.06, 28.77]], [[272.06, 28.77], [272.29, 28.22]], [[272.28, 28.21], [271.71, 27.96]], [[271.71, 27.96], [272.09, 27.09]], [[274.33, 29.76], [272.41, 28.92]], [[274.24, 31.27], [274.33, 29.76]], [[273.92, 31.25], [274.24, 31.27]], [[267.17, 25.17], [266.66, 24.97]], [[269.01, 25.89], [267.17, 25.17]], [[272.09, 27.09], [270.48, 26.46]], [[270.48, 26.46], [269.01, 25.89]]].map((p) => paar(...p));
    begraben(b, (q) => NORD.some((f) => f(q)));
    const nurHoch = (p) => p.every((v, i) => i % 3 !== 1 || v > -5.6), ecken = (p) => { const q = []; for (let i = 0; i < p.length; i += 3) q.push([p[i], p[i + 2]]); return q; };
    b.r = b.r.filter((p) => { const q = ecken(p); return !(nurHoch(p) && (nah(q, [269.01, 25.89]) || nah(q, [267.35, 23.36]) || nah(q, [274.33, 29.76]) || nah(q, [273.61, 36.51]))); });
    // Wände, die bleiben, reichen nur bis unter das neue Dach
    b.w = b.w.map((p) => p.map((v, i) => { if (i % 3 !== 1 || v < -6 || v < -30) return v; const x = p[i - 1], z = p[i + 1], [s, o] = G.lage(x, z); return Math.min(v, (s < -0.9 && o > -9 ? PULT(x) : s < 9.3 && o > -10.8 ? KERN(s) : 0) - 0.07); }));
    const kern = wand(xz(G, -0.96, -10.75), xz(G, -0.96, GW)), ring = (...l) => l.flat();
    b.k = [...prismen(kern, 0, 9.55, [0, -4], [-4.26, -2.15], [-9.96, -4.7]), [-4.8, ...ring([274.33, 29.76], [272.41, 28.92], [270.05, 34.96], [273.61, 36.51])], [-4.7, ...ring([262.39, 34.84], [261.83, 36.15], [267.16, 38.47], [267.81, 36.96])], [-4.7, ...ring(xz(V, 0, -1.25), xz(V, V.l, -1.25), xz(V, V.l, -2.9), xz(V, 0, -2.8))]];
    return b;
  },
  bauen(B) {
    const { K } = B, T = teile(B), RUNTER = [0, -1, 0], L = V.l, bank = { bank: BANK, tief: 0.18 };
    // Hauptgiebel hinter dem Vorbau, breites Satteldach
    B.mauer('putz', G, [[-0.96, -11.6], [9, -11.6], [9, WEST(9) - 0.06], [FS, -2.21], [-0.96, OST(-0.96) - 0.06]], WEISS, [T.f(2.9, 3.72, -4.12, -3.06, 'ad_k', bank), T.f(7.14, 8.44, -9.86, -8.51, 'st2', bank), T.f(7.14, 8.44, -6.96, -5.61, 'st2', bank)], { o: GW });
    const P = (s, o, d = 0) => G.E(s, KERN(s) + d, o), OE = -1.6, WE = 9.28, NK = -0.2, dach = { unten: HOLZ, tief: 0.12 };
    B.schraege('pfanne', [P(OE, NK), P(FS, NK), P(FS, -10.75), P(0.4, -10.75), P(0.36, -9.91), P(-0.26, -9.93), P(-0.33, -8.05), P(OE, -8.07)], DACH, dach); B.schraege('pfanne', [P(FS, NK), P(WE, NK), P(WE, -8.94), P(8.77, -8.95), P(6.78, -9.03), P(6.8, -9.67), P(6.18, -9.68), P(6.22, -10.75), P(FS, -10.75)], DACH, dach);
    K.stange(P(FS, NK, 0.02), P(FS, -10.75, 0.02), 0.085, dunkler(DACH, 0.85), { n: 7 }); B.rinne(P(OE - 0.06, NK), P(OE - 0.06, -8.07), 0.07, ZINK);
    for (const [a, e] of [[OE, FS], [WE, FS]]) { B.fachwerk(G, [{ von: [a, KERN(a) - 0.1], bis: [e, KERN(e) - 0.1], b: 0.24 }], HOLZ, NK + 0.03, NK); const h = a < FS ? 0.42 : 6.2; B.fachwerk(G, [{ von: [h, KERN(h) - 0.12], bis: [e, KERN(e) - 0.12], b: 0.2 }], dunkler(DACH, 0.8), -10.75, -10.78); }
    for (const [s, y] of [[-0.5, OST(-0.5) - 0.26], [FS, -2.46], [7.4, WEST(7.4) - 0.26]]) K.balken(G.E(s, y, GW), G.E(s, y, NK - 0.05), 0.16, 0.2, HOLZ);
    { const p = G.E(3.75, 0, -5.1); B.kamin(p[0], p[2], [G.t[0], G.t[2]], 0.6, 0.5, -3.2, -1.72, { stoff: 'schiefer', col: farbe('#7c838a'), kappe: farbe('#8d9497') }); }
    // Ecke mit dem Eckfenster, Pultdach mit weißem Ortgang
    const E = B.wand([274.24, 31.27], [274.33, 29.76]), F = B.wand([274.33, 29.76], [272.41, 28.92]), S = B.wand([272.41, 28.92], xz(G, -0.96, GW)), yo = (X, s) => PULT(X.E(s, 0)[0]) - 0.04, FE = { tief: 0.06, rand: farbe('#f4f4f1'), b: 0.09, vor: 0.1, bank: farbe('#f4f4f1') };
    B.mauer('putz', E, [[0, -11.6], [E.l, -11.6], [E.l, yo(E, E.l)], [0, yo(E, 0)]], WEISS, [T.f(E.l - 0.95, E.l - 0.17, -7.2, -6.2, 'ad_c', FE)]); B.mauer('putz', F, [[0, -11.6], [F.l, -11.6], [F.l, yo(F, F.l)], [0, yo(F, 0)]], WEISS, [T.f(0.12, 0.9, -7.2, -6.2, 'ad_c', FE)]); B.mauer('putz', S, [0, S.l, -11.6, PULT(272.45)], WEISS);
    { const p = [[274.88, 31.22], [274.98, 29.55], [272.3, 28.38], [271.35, 31.63], [271.35, 35.53], [273.61, 36.51], [273.92, 31.25]].map(([x, z]) => [x, PULT(x), z]); B.schraege('pfanne', p, DACH, dach); B.schraege('pfanne', [[271.35, -4.45, 31.63], [270.05, -4.45, 34.96], [271.35, -4.45, 35.53]], DACH, dach);
      const a = p[1], e = p[2], q = [F.n[0] * 0.02, F.n[2] * 0.02]; K.balken([a[0] + q[0], a[1] - 0.1, a[2] + q[1]], [e[0] + q[0], e[1] - 0.1, e[2] + q[1]], 0.04, 0.24, HOLZ); B.rinne([p[0][0] + 0.06, p[0][1], p[0][2]], [p[1][0] + 0.06, p[1][1], p[1][2]], 0.07, ZINK); }
    // Vorbau: hellblaue Bretter, drei Fenster in einer Reihe, unten offen auf zwei Stützen
    const U = -8.52, X0 = B.wand(xz(V, 0, -2.8), xz(V, 0, 0)), X1 = B.wand(xz(V, L, 0), xz(V, L, -2.95));
    B.mauer('bretter', V, [-0.04, L + 0.04, U, VD(0) - 0.05], BLAU, [1.35, 3.0, 4.65].map((m) => T.f(m - 0.41, m + 0.41, -7.3, -6.28, 'ad_o', { ...bank, col: BLAU })), { o: 0.04, uv: STEHT });
    B.mauer('bretter', X0, [[0, U], [X0.l, U], [X0.l, VD(0) - 0.05], [0, VD(-2.8) - 0.05]], BLAU, [], { o: 0.04, uv: STEHT }); B.mauer('bretter', X1, [[0, U], [X1.l, U], [X1.l, VD(-2.95) - 0.05], [0, VD(0) - 0.05]], BLAU, [T.f(0.7, 2.2, -7.0, -6.0, 'st3', { ...bank, col: BLAU })], { o: 0.04, uv: STEHT });
    B.schraege('pfanne', [V.E(-0.35, VD(0.45), 0.45), V.E(L + 0.35, VD(0.45), 0.45), V.E(L + 0.35, VD(-2.98), -2.98), V.E(-0.35, VD(-2.85), -2.85)], DACH, dach); B.rinne(V.E(-0.35, VD(0.45), 0.52), V.E(L + 0.35, VD(0.45), 0.52), 0.07, ZINK);
    for (const s of [-0.37, L + 0.37]) K.balken(V.E(s, VD(0.45) - 0.1, 0.45), V.E(s, VD(-2.85) - 0.1, -2.85), 0.04, 0.24, HOLZ); B.kasten(V, -0.35, L + 0.35, VD(0.45) - 0.2, VD(0.45) - 0.02, 0.4, 0.44, HOLZ);
    K.quad(V.E(-0.04, U, 0.04), V.E(L + 0.04, U, 0.04), V.E(L + 0.04, U, -2.9), V.E(-0.04, U, -2.8), RUNTER, HOLZ); K._ring([[0, 0.04], [L, 0.04], [L, -2.9], [0, -2.8]].map(([s, o]) => xz(V, s, o)), U, -4.9, 1);
    B.mauer('putz', V, [0, L, -11.6, U], WEISS, [T.f(1.2, 1.6, -10.25, -9, 'ad_s', { tief: 0.12, col: WEISS }), T.f(2.65, 3.55, -11.12, -8.97, 'ad_b', { tief: 0.12, col: WEISS }), T.f(4.6, 5, -10.25, -9, 'ad_s', { tief: 0.12, col: WEISS })], { o: -1.25 });
    { const Y = B.wand(xz(V, 0, -2.8), xz(V, 0, -1.25)), Z = B.wand(xz(V, L, -1.25), xz(V, L, -2.95)); B.mauer('putz', Y, [0, Y.l, -11.6, U], WEISS); B.mauer('putz', Z, [0, Z.l, -11.6, U], WEISS); }
    for (const s of [0.16, L - 0.3]) { const p = V.E(s, 0, -0.16), y = B.Hb(p[0], p[2]); K.box(p[0], y - 0.2, p[2], 0.26, U - y + 0.2, 0.26, V.t[0], V.t[2], HOLZ); K._ring([[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]].map(([a, c]) => [p[0] + a, p[2] + c]), y, U, 1); }
    B.rohr([V.E(L - 0.02, VD(0.45) - 0.05, 0.5), V.E(L - 0.02, VD(0.45) - 0.2, 0.46), V.E(L - 0.02, VD(0.45) - 0.55, 0.14), V.E(L - 0.02, VD(0.45) - 0.75, 0.14), V.E(L - 0.02, -11.4, 0.14)], 0.05, ZINK, V.t); for (const s of [2.3, 4.2]) { const p = V.E(s, -9.35, -1.17); K.box(p[0], p[1], p[2], 0.14, 0.26, 0.16, V.t[0], V.t[2], farbe('#3c4043')); }
  },
};

// ======================= Blaue Gartenhütte =======================
const HSO = [281.49, 23.3], HNO = [281.7, 19.5], HNW = [277.09, 19.27], HSW = [276.88, 23.07];
export const gartenhuette = {
  name: 'Gartenhütte am Adamsweg', felder: { ad_h: [1.45, 1, 80], ad_d: [0.85, 1.75, 80] },
  malen(feld) {
    const F = '#7fa3cf';
    feld('ad_h', (p, b, h) => { p.R(0, 0, b, h, F); for (const x of [0.1, b / 2 + 0.035]) { p.glas(x, 0.1, b / 2 - 0.135, h - 0.2, '#2f3639', '#191d1f'); p.R(x, h * 0.62, b / 2 - 0.135, 0.03, F); } });
    feld('ad_d', (p, b, h) => { p.R(0, 0, b, h, F); p.glas(0.1, 0.1, b - 0.2, 0.62, '#4d5a5c', '#2f393a'); p.R(b / 2 - 0.02, 0.1, 0.04, 0.62, F); p.R(0.1, 0.4, b - 0.2, 0.035, F); for (let y = 0.84; y < h - 0.12; y += 0.085) { p.R(0.1, y, b - 0.2, 0.06, '#8eb0d8'); p.R(0.1, y + 0.06, b - 0.2, 0.025, '#5f7fa8'); } });
  },
  umbauen(haeuser) { const b = finde(haeuser, 'UqaH'); if (!b) return false; begraben(b); b.r = []; b.k = prismen(wand(HSO, HNO), 0, 3.8, [0, -9.6], [-2.3, -8.65], [-4.6, -9.6]); return b; },
  bauen(B) {
    const { K } = B, T = teile(B), HB = farbe('#abc8e8'), fein = (s, y) => [s / 2.4, y / 0.8], WS = farbe('#ded9cd'), O = B.wand(HSO, HNO), N = B.wand(HNO, HNW), W = B.wand(HNW, HSW), S = B.wand(HSW, HSO), tr = -9.56, u = -11.6;
    B.mauer('bretter', O, [0, O.l, u, tr], HB, [T.f(1.2, 2.65, -10.72, -9.72, 'ad_h', { tief: 0.03, rand: farbe('#8db0da'), b: 0.09, vor: 0.05, bank: farbe('#8db0da') })], { uv: fein }); B.mauer('bretter', W, [0, W.l, u, tr], HB, [], { uv: fein });
    const gi = (X) => [[0, u], [X.l, u], [X.l, tr], [X.l / 2, -8.66], [0, tr]]; B.mauer('bretter', N, gi(N), HB, [], { uv: fein }); B.mauer('bretter', S, gi(S), HB, [T.f(2.4, 3.95, -11.15, -9.45, null, { tief: 0.25, col: farbe('#5d7ca3') })], { uv: fein }); K.quad(S.E(2.4, -11.15, -0.24), S.E(3.95, -11.15, -0.24), S.E(3.95, -9.45, -0.24), S.E(2.4, -9.45, -0.24), S.n, farbe('#23292e'));
    for (const [X, s] of [[O, 0.16], [O, O.l - 0.16], [S, S.l - 0.16], [S, 0.16], [N, 0.16], [N, N.l - 0.16]]) for (let y = -11.1; y < tr - 0.1; y += 0.2) B.kasten(X, s - 0.05, s + 0.05, y, y + 0.13, 0, 0.05, dunkler(HB, 0.92));     // Eckverbindung der Bohlen
    // offener Türflügel nach Süden, der andere daneben zu
    { const A = B.wand([280.95, 24.12], [281.02, 23.32]), C = B.wand([281.0, 23.32], [280.93, 24.12]); B.tafel(A, 'ad_d', 0, A.l, -11.12, -9.42, 0.02); B.tafel(C, 'ad_d', 0, C.l, -11.12, -9.42, 0.02); B.tafel(S, 'ad_d', 2.4, 3.2, -11.15, -9.45, 0.02); }
    // Dach mit dunklen Schindeln, helle Bretter an Traufe und Giebel
    const st = 0.4; B.satteldach(O, { s0: -0.45, s1: O.l + 0.3, vorn: [0.32, tr - 0.32 * st + 0.04], first: [-2.3, -8.6], hinten: [-4.92, tr - 0.32 * st + 0.04], stoff: 'biber', col: farbe('#5d5b59'), unten: farbe('#c9bfa9'), ort: [WS, WS], brett: 0.13 });
    for (const o of [0.32, -4.95]) B.kasten(O, -0.45, O.l + 0.3, tr - 0.32 * st - 0.09, tr - 0.32 * st + 0.04, o, o + 0.03, WS);
    { const p = [[281.55, 23.95], [281.5, 23.35], [280.2, 23.28], [280.25, 23.9]]; B.stufe(p, B.Hb(281, 23.6) + 0.14, -11.6, farbe('#b3a68c'), { oben: farbe('#c4b89e') }); }
    B.strauch(282.35, -10.35, 20.9, 0.75, 0.95, 0.85, '#5f8a3c', { g: 0.2, dichte: 20, unten: -1 });
  },
};
