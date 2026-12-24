/**
 * Rund um die Tourist-Info und die Häuser hinter der Apotheke, nach Svens Street-View-Bildern vom 24.12.2026 und seinen Marken 4, 8 und 24:
 * Treppe und Holz-Sitzecke an der Tourist-Info (die beiden Garagen dort sind weg), Lindenweg 3 mit Scheune, das hellgelbe Haus mit der Garage,
 * Lindenweg 1, Hofsberg 2. Neu sind die Seiten, die man auf den Bildern sieht; der Rest bleibt aus dem amtlichen Modell. Die Fronten schauen nach
 * Norden, links = Osten.
 */
import { farbe, dunkler, wandWeg, wand, prismen } from './much-hausbau.js?v=3';

const I = (k) => 'DENW46AL1000' + k, finde = (h, k) => h.find((b) => b.id === I(k));
const begraben = (b, wenn = () => true) => { b.w = b.w.map((p) => (wenn(Math.max(...p.filter((_, i) => i % 3 === 0))) ? p.map((v, i) => (i % 3 === 1 ? -40 + v * 0.001 : v)) : p)); };
const xz = (X, s, o) => { const p = X.E(s, 0, o); return [p[0], p[2]]; };
/** freistehende Mauer von a nach b */
const mauer = (B, a, b, dick, y0, y1, stoff, col) => { const X = B.wand(a, b), R = [xz(X, 0, dick), xz(X, X.l, dick), xz(X, X.l, 0), xz(X, 0, 0)]; R.forEach((p, i) => { const w = B.wand(p, R[(i + 1) % 4]); B.mauer(stoff, w, [0, w.l, y0, y1], col, [], { fest: false }); }); B.platte(stoff, R, y1, B.AUF, dunkler(col, 1.06), true); B.K._ring(R, y0, y1, 1.2); return X; };
/** Traufstreifen mit Rinne vor der Wand */
const traufe = (B, W, s0, s1, y, steil, col, rinne, u = 0.4) => { B.schraege('pfanne', [W.E(s0, y - u * steil, u), W.E(s1, y - u * steil, u), W.E(s1, y + 0.03, -0.03), W.E(s0, y + 0.03, -0.03)], col, { unten: farbe('#4a4440'), tief: 0.07 }); B.rinne(W.E(s0, y - u * steil + 0.02, u + 0.06), W.E(s1, y - u * steil + 0.02, u + 0.06), 0.065, rinne); };

const L3 = { no: [277.95, -6.1], nw: [264.88, -6.94], sw: [265.42, 3.25] }, E1 = { no: [258.76, -8.8], nw: [250, -8.56] }, H2 = { no: [247.81, -8.46], nw: [237.75, -8.19], so: [247.98, -2.06] }, GE = { x0: 257.6, x1: 265.2, z0: 3.9, z1: 11.9, tr: -3.5, fi: -0.41 }, DECK = -3.55;
const W_L = '#eeece6', TREPPE = []; { let y = -3.05, z = -53.9; for (const t of [1.1, 0.3, 0.3, 0.3, 0.3, 0.3, 1.1, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 1.0, 0.3, 0.3, 0.3, 0.3, 4.4]) { TREPPE.push([y, z, z - t]); y += 0.172; z -= t; } }   // Höhe, vorn (Straße, Süden), hinten

const felder1 = { hi_l: [0.95, 1.75, 70], hi_l2: [0.95, 1.75, 70], hi_lt: [1.2, 2.3, 80], hi_lg: [0.62, 1.4, 70], hi_lk: [0.5, 1.1, 60] };
export const lindenweg3 = {
  name: 'Lindenweg 3', felder: felder1,
  malen: (feld) => {
    const lam = (p, x, y, b, h, f) => { for (let k = y; k < y + h; k += 0.05) { p.R(x, k, b, 0.05, f); p.R(x, k + 0.038, b, 0.012, 'rgba(80,74,64,0.4)'); } };
    feld('hi_l', (p, b, h) => { p.R(0, 0, b, h, '#d8d2c4'); lam(p, 0.06, 0.04, b - 0.12, h - 0.1, '#cfc7b6'); });
    feld('hi_l2', (p, b, h) => { p.fenster(0, 0, b, h, { f: W_L, d: 0.07, glas: ['#3d4244', '#23272a'] }); lam(p, 0.05, 0, b - 0.1, 0.28, '#8a5a44'); p.V([[0.08, 0.4], [b / 2, 0.55], [b - 0.08, 0.4], [b - 0.08, h - 0.1], [b - 0.2, h - 0.1], [b / 2, 0.75], [0.2, h - 0.1], [0.08, h - 0.1]], 'rgba(228,226,218,0.75)'); });
    feld('hi_lt', (p, b, h) => { p.R(0, 0, b, h, '#4a463f'); p.R(0.06, 0.06, b - 0.12, h - 0.06, '#5b564c'); p.glas(0.16, 0.18, b - 0.32, h - 0.75, '#4e5658', '#2d3234'); for (let k = 0; k < 6; k++) p.R(0.2 + k * 0.155, 0.18, 0.025, h - 0.75, '#c9c4b6'); for (let k = 0; k < 4; k++) p.R(0.16, 0.35 + k * 0.36, b - 0.32, 0.02, '#c9c4b6'); });
    feld('hi_lg', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#d9d4c8', d: 0.06, spr: [0, 1], glas: ['#59635f', '#2e3433'] }); }); feld('hi_lk', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#e4e0d6', d: 0.06, glas: ['#5f6a6e', '#33393c'] }); });
  },
  umbauen(haeuser, gauben) { const b = finde(haeuser, 'UrWC'); if (!b) return false; wandWeg(b, L3.no, L3.nw, -40); wandWeg(b, L3.nw, L3.sw, -40); const g = gauben?.haus; if (g?.[b.id]) g[b.id] = g[b.id].filter((q) => Math.hypot(q[0] - 271.53, q[1] + 6.49) > 1.5); return b; },
  bauen(B) {
    const { K, neg, RUNTER } = B, BEIGE = farbe('#cfc4b3'), DKL = farbe('#b8ad9b'), ZIEGEL = farbe('#8d7a6c'), GRAU = farbe('#a5a39c'), ZINK = farbe('#9aa0a2'), W = B.wand(L3.no, L3.nw), V = B.wand(L3.nw, L3.sw), L = W.l, tr = -0.24, ax = [1.75, 3.5, 9.6, 11.35];
    const f = (c, y, h, bild, b = 0.475) => ({ q: [c - b, c + b, y, y + h], bild, tief: 0.13, col: DKL, bank: { col: GRAU, vor: 0.06, dick: 0.07, ueber: 0.07 }, fasche: { b: 0.1, v: 0.015, col: farbe('#d9d0c1'), ohne: [0] } });
    B.mauer('putz', W, [0, L, -9.6, tr], BEIGE, ax.flatMap((c) => [f(c, -2.85, 1.75, 'hi_l'), f(c, -6.25, 1.75, 'hi_l2')])); B.kasten(W, 0, L, -9.6, -7.05, 0, 0.03, farbe('#a89b8a'));
    // Mittelteil mit Tür, darüber der geschweifte Giebel
    const o = 0.18, a = 4.95, e = 8.25, m = 6.6, y1 = 2.1; B.mauer('putz', W, [[a, -9.6], [e, -9.6], [e, y1], [7.45, 2.3], [6.95, 3.25], [m, 3.55], [6.25, 3.25], [5.75, 2.3], [a, y1]], BEIGE, [{ q: [6.0, 7.2, -7.5, -5.2], bild: 'hi_lt', tief: 0.14, col: DKL }, f(m, -2.85, 1.75, 'hi_l2'), f(m, 0.05, 1.4, 'hi_lg', 0.31)], { o });
    const tief = (y) => -(y - tr) / 0.93; for (const [s, n] of [[a, neg(W.t)], [e, W.t]]) { K.quad(W.E(s, -9.6, 0), W.E(s, -9.6, o), W.E(s, tr, o), W.E(s, tr, 0), n, BEIGE); K.quad(W.E(s, tr, o), W.E(s, y1, o), W.E(s, y1, tief(y1)), W.E(s, tr, 0), n, DKL); }
    for (const [s, k] of [[a - 0.12, 1], [e + 0.12, -1]]) { void k; B.schraege('pfanne', [W.E(s, y1 - 0.03, o - 0.05), W.E(m, 3.4, o - 0.05), W.E(m, 3.4, tief(3.4)), W.E(s, y1 - 0.03, tief(y1))], ZIEGEL, { unten: farbe('#4a4440') }); }
    B.kasten(W, 5.15, 8.05, -4.98, -4.84, o, 1.2, farbe('#b9b5aa')); for (const s of [5.35, 7.85]) K.stange(W.E(s, -4.98, 1.0), W.E(s, -5.6, o), 0.02, farbe('#5a5c5c'), { n: 5 }); const pod = [[5.6, o], [5.6, 1.2], [7.6, 1.2], [7.6, o]].map(([s, d]) => xz(W, s, d)); B.stufe(pod, -7.52, -8.8, farbe('#9a968c'), { stoff: 'beton', oben: farbe('#b5b1a6') }); K._ring(pod, -8.8, -7.52, 1);
    traufe(B, W, -0.15, a - 0.05, tr, 0.9, ZIEGEL, ZINK); traufe(B, W, e + 0.05, L + 0.15, tr, 0.9, ZIEGEL, ZINK); for (const s of [0.1, L - 0.1]) B.fallrohr(W, s, tr - 0.36, 0.44, -7.6, { col: ZINK });
    // Westgiebel mit zwei schmalen Fenstern, roter Sockel, großer Schornstein
    B.mauer('putz', V, [[0, -10.6], [V.l, -10.6], [V.l, tr], [5.35, 4.52], [0, tr]], BEIGE, [f(4.75, 0.9, 1.1, 'hi_lk', 0.25), f(6.05, 0.9, 1.1, 'hi_lk', 0.25)]); B.mauer('anstrich', V, [[0, -10.6], [V.l, -10.6], [V.l, -7.6], [0, -6.6]], farbe('#8d5b4b'), [], { o: 0.03 }); K.quad(V.E(0, -6.6, 0), V.E(V.l, -7.6, 0), V.E(V.l, -7.6, 0.03), V.E(0, -6.6, 0.03), B.AUF, farbe('#8d5b4b'));
    B.kamin(265.95, -1.25, [0.06, 1], 0.95, 0.55, 3.6, 6.1, { stoff: 'schiefer', col: farbe('#767b82'), kappe: farbe('#63676b') }); void RUNTER;
  },
};

export const scheune = {
  name: 'Scheune am Lindenweg', felder: { hi_tor: [2.5, 2.2, 50] },
  malen: (feld) => feld('hi_tor', (p, b, h) => { p.R(0, 0, b, h, '#6d6f70'); for (let k = 0; k < 9; k++) p.R(0.05, 0.05 + k * h / 9, b - 0.1, h / 9 - 0.03, '#8d9091'); }),
  umbauen: (haeuser) => finde(haeuser, 'UqJP') || false,
  bauen(B) { const W = B.wand([286.88, -5.53], [277.95, -6.1]); for (const s of [1.3, 4.7]) { const y = B.Hb(...xz(W, s + 1.2, 0.3)) - 0.03; B.kasten(W, s - 0.1, s + 2.6, y, y + 2.3, 0, 0.03, farbe('#4d2b27')); B.tafel(W, 'hi_tor', s, s + 2.5, y, y + 2.2, 0.04); } },
};

export const lindenweg1 = {
  name: 'Lindenweg 1', felder: { hi_f: [0.8, 1.25, 80], hi_t1: [0.92, 2.25, 90], hi_w: [2.2, 1.25, 70], hi_1: [0.14, 0.24, 120], hi_br: [0.42, 0.34, 80] },
  malen: (feld) => {
    feld('hi_f', (p, b, h) => { p.fenster(0, 0, b, h, { f: W_L, d: 0.08, glas: ['#7d8a90', '#4d575c'], stoff: 'halb' }); p.R(0.08, 0.08, b - 0.16, 0.2, 'rgba(232,232,226,0.6)'); }); feld('hi_w', (p, b, h) => { p.fenster(0, 0, b, h, { f: W_L, d: 0.08, fl: 2, glas: ['#5d686d', '#333a3e'], stoff: 'lamellen' }); });
    feld('hi_t1', (p, b, h) => { p.R(0, 0, b, h, W_L); p.R(0.06, 0.06, 0.012, h, 'rgba(80,78,72,0.5)'); p.R(b - 0.07, 0.06, 0.012, h, 'rgba(80,78,72,0.5)'); p.glas(0.36, 0.25, 0.2, h - 0.6, '#8f9ca2', '#6d787d'); p.R(b - 0.16, 1.0, 0.035, 0.3, '#8a8d8e'); });
    feld('hi_1', (p, b, h) => { p.leer(0, 0, b, h); p.T('1', b / 2, h / 2, 0.19, 0.08, '#2a2a2a'); }); feld('hi_br', (p, b, h) => { p.R(0, 0, b, h, '#1f2123'); p.R(0.04, 0.06, b - 0.08, 0.03, '#55595c'); });
  },
  umbauen(haeuser) { const b = finde(haeuser, 'Uqra'); if (!b) return false; wandWeg(b, E1.no, E1.nw, -40); return b; },
  bauen(B) {
    const { K, RUNTER } = B, GELB = farbe('#ebe2bd'), SCH = farbe('#62676d'), W = B.wand(E1.no, E1.nw), L = W.l, WEISS = farbe('#e9e7e1'), f = (a, e, y0, y1, bild, d = 0.1) => ({ q: [a, e, y0, y1], bild, tief: d, col: WEISS, bank: { col: WEISS, vor: 0.05, dick: 0.05, ueber: 0.05 }, fasche: { b: 0.06, v: 0.015, col: WEISS, ohne: [0] } });
    B.mauer('putz', W, [0, L, -9.4, -4.84], GELB, [f(1.55, 2.35, -6.42, -5.17, 'hi_f'), { ...f(3.95, 4.87, -7.42, -5.17, 'hi_t1'), bank: null }, f(5.7, 7.9, -6.42, -5.17, 'hi_w')]); B.kasten(W, 0, 3.86, -9.4, -7.0, 0, 0.03, farbe('#8f9294')); B.kasten(W, 4.96, L, -9.4, -7.0, 0, 0.03, farbe('#8f9294'));
    B.mauer('schiefer', W, [0, L, -4.86, -1.96], SCH, [f(1.55, 2.35, -3.68, -2.43, 'hi_f'), f(4.65, 5.45, -3.68, -2.43, 'hi_f'), f(6.75, 7.55, -3.68, -2.43, 'hi_f')], { o: 0.09 }); K.quad(W.E(0, -4.86, 0), W.E(L, -4.86, 0), W.E(L, -4.86, 0.09), W.E(0, -4.86, 0.09), RUNTER, farbe('#4a4d50'));
    B.tafel(W, 'hi_1', 3.42, 3.56, -5.6, -5.36, 0.01); B.kasten(W, 3.3, 3.72, -6.5, -6.16, 0, 0.13, farbe('#1f2123')); B.tafel(W, 'hi_br', 3.3, 3.72, -6.5, -6.16, 0.135); B.kasten(W, 3.8, 5.05, -8, -7.42, 0, 0.45, farbe('#9a8478'));
    traufe(B, W, -0.15, L + 0.15, -1.96, 0.72, farbe('#8d7a6c'), farbe('#9aa0a2')); B.fallrohr(W, 0.1, -2.25, 0.44, -7.5, { col: farbe('#9aa0a2') });
    for (const [s, d] of [[0.55, '#d9b62c'], [1.25, '#2b2d2f']]) { const p = xz(W, s, 0.55), y = B.Hb(...p); K.box(p[0], y, p[1], 0.56, 1.0, 0.62, W.t[0], W.t[2], farbe('#2b2d2f')); K.box(p[0], y + 1.0, p[1], 0.6, 0.07, 0.68, W.t[0], W.t[2], farbe(d)); } for (const s of [3.4, 5.35]) { const p = xz(W, s, 0.8), y = B.Hb(...p); K.stange([p[0], y, p[1]], [p[0], y + 0.5, p[1]], 0.17, farbe('#3a3c3e'), { n: 9, r1: 0.23 }); B.strauch(p[0], y + 0.6, p[1], 0.22, 0.16, 0.22, '#c4506e', { g: 0.1, dichte: 50, kern: false }); }
  },
};

export const gelbes = {
  name: 'Gelbes Haus mit Garage', felder: { hi_gar: [2.3, 2.15, 60], hi_y: [1.0, 1.2, 75] },
  malen: (feld) => { feld('hi_gar', (p, b, h) => { p.R(0, 0, b, h, '#dedfdc'); for (let k = 0; k < 14; k++) p.R(0.04, 0.04 + k * h / 14, b - 0.08, 0.012, 'rgba(110,112,110,0.5)'); p.R(b / 2 - 0.08, h * 0.55, 0.16, 0.05, '#6d7071'); }); feld('hi_y', (p, b, h) => { p.fenster(0, 0, b, h, { f: W_L, d: 0.08, glas: ['#6d787d', '#3a4245'] }); p.R(0, 0, b, 0.2, '#e3e1da'); p.R(0, 0.19, b, 0.015, 'rgba(80,78,72,0.5)'); }); },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'Uqe7'); if (!b) return false; const gross = (x) => x > 256.5; begraben(b, gross); b.r = b.r.filter((p) => Math.max(...p.filter((_, i) => i % 3 === 0)) < 253.5);
    const { x0, x1, z0, z1, tr, fi } = GE, W = wand([x1, z0], [x0, z0]); b.k = [[tr, x0, z0, x1, z0, x1, z1, x0, z1], [-3.6, 253.2, 5.6, x0, 5.6, x0, 12.6, 253.2, 12.6], [-1.4, ...b.g[1]], ...prismen(W, 0, W.l, [0.3, tr - 0.2], [-4, fi], [-8.3, tr - 0.2], 3)]; for (const n of ['haus', 'kamine']) if (gauben?.[n]?.[b.id]) gauben[n][b.id] = gauben[n][b.id].filter((g) => g[0] < 253); return b;
  },
  bauen(B) {
    const { K } = B, GELB = farbe('#ebe2bd'), DACH = farbe('#66707b'), ORT = farbe('#3a3f45'), WEISS = farbe('#e9e7e1'), { x0, x1, z0, z1, tr, fi } = GE, W = B.wand([x1, z0], [x0, z0]), L = W.l, m = (z0 + z1) / 2, f = (a, y) => ({ q: [a, a + 1, y, y + 1.2], bild: 'hi_y', tief: 0.11, col: WEISS, bank: { col: WEISS, vor: 0.05, dick: 0.05, ueber: 0.05 } });
    B.mauer('putz', W, [0, L, -11, tr], GELB, [{ q: [0.95, 3.25, -9.62, -7.47], bild: 'hi_gar', tief: 0.12, col: WEISS }, f(1.5, -6.15), f(4.2, -6.15), f(4.2, -8.65)]); B.kasten(W, 3.4, L, -11, -9.25, 0, 0.02, farbe('#b9b5a6')); for (const s of [5.6, 6.0, 6.4]) B.kasten(W, s, s + 0.34, -8.2, -7.95, 0, 0.12, farbe('#cfd1cf'));
    const Z = B.wand([x0, z1], [x1, z1]); B.mauer('putz', Z, [0, L, -11.5, tr], GELB, [f(1.5, -6.15), f(5.0, -6.15), f(1.5, -8.9), f(5.0, -8.9)]); for (const [a, b] of [[[x1, z1], [x1, z0]], [[x0, z0], [x0, z1]]]) { const X = B.wand(a, b); B.mauer('putz', X, [[0, -11.5], [X.l, -11.5], [X.l, tr], [X.l / 2, fi], [0, tr]], GELB); }
    B.satteldach(W, { s0: -0.25, s1: L + 0.25, vorn: [0.4, tr - 0.3], first: [z0 - m, fi + 0.05], hinten: [z0 - z1 - 0.4, tr - 0.3], col: DACH, unten: ORT, ort: [ORT, ORT], rinnen: farbe('#5d6368') }); { const st = (fi + 0.35 - tr) / (m - z0 + 0.4), P = (s, o) => W.E(s, tr - 0.3 + (0.4 - o) * st + 0.02, o); B.dachfenster([P(2.1, -1.3), P(2.8, -1.3), P(2.8, -2.1), P(2.1, -2.1)], farbe('#7d8589'), farbe('#aeb8bd')); }
    // niedriger Verbinder nach Westen
    const y = (x) => -1.4 - (x - 253.2) * 0.68, N = B.wand([x0, 5.6], [253.3, 5.6]), S = B.wand([253.1, 12.6], [x0, 12.6]); B.mauer('putz', N, [[0, -11], [N.l, -11], [N.l, y(253.3)], [0, y(x0)]], GELB); B.mauer('putz', S, [[0, -11], [S.l, -11], [S.l, y(x0)], [0, y(253.1)]], GELB); B.schraege('pfanne', [[253.15, y(253.15) + 0.04, 5.4], [x0 + 0.1, y(x0) + 0.04, 5.4], [x0 + 0.1, y(x0) + 0.04, 12.8], [253.15, y(253.15) + 0.04, 12.8]], farbe('#7d746e'), { unten: ORT }); void K;
  },
};

export const hofsberg2 = {
  name: 'Hofsberg 2', felder: { hi_sp: [0.62, 1.15, 110], hi_gt: [0.95, 2.0, 100] },
  malen: (feld) => { feld('hi_sp', (p, b, h) => { p.fenster(0, 0, b, h, { f: W_L, d: 0.07, spr: [1, 2], glas: ['#59646a', '#2e3539'] }); }); feld('hi_gt', (p, b, h) => { p.R(0, 0, b, h, '#1f3d30'); p.R(0.08, 0.08, b - 0.16, h - 0.08, '#2a5140'); p.glas(0.2, 0.2, b - 0.4, 0.6, '#4a5553', '#2c3432'); p.K(b / 2, 0.75, 0.2, 0.2, 0.09, '#6f7f45'); for (let k = 0; k < 9; k++) p.O(b / 2 + Math.cos(k * 0.7) * 0.2, 0.75 + Math.sin(k * 0.7) * 0.2, 0.04, 0.04, ['#c9545e', '#e3dcc8', '#d99a3c'][k % 3]); p.R(0.2, 1.15, b - 0.4, 0.7, '#23463a'); }); },
  umbauen(haeuser) { const b = finde(haeuser, 'UqjJ'); if (!b) return false; wandWeg(b, H2.no, H2.nw, -40); wandWeg(b, H2.so, H2.no, -40); b.r = []; b.k = [[-4.2, ...b.g[0]], ...prismen(wand(H2.no, H2.nw), -0.2, 10.2, [0.4, -4.4], [-3.2, -1.85], [-6.8, -4.4], 3)]; return b; },
  bauen(B) {
    const { K } = B, WEISS = farbe('#eceae5'), HOLZ = farbe('#27292c'), DACH = farbe('#66707b'), W = B.wand(H2.no, H2.nw), G = B.wand(H2.so, H2.no), L = W.l, fen = [1.5, 2.3, 3.1, 7.0, 8.0], tuer = [5.0, 5.95];
    B.mauer('putz', W, [0, L, -8.8, -4.15], WEISS, [...fen.map((s) => ({ q: [s, s + 0.62, -6.58, -5.43], bild: 'hi_sp', tief: 0.07, col: WEISS })), { q: [...tuer, -7.35, -5.35], bild: 'hi_gt', tief: 0.12, col: HOLZ }]);
    const st = [0, 0.75, 1.37, 2.15, 2.95, 3.74, 4.3, 4.87, 5.96, 6.86, 7.64, 7.86, 8.64, 9.25, L - 0.14]; B.fachwerk(W, [...st.map((s) => [s, s + 0.13, -7.3, -4.2]), [0, L, -4.36, -4.2], [0, L, -5.3, -5.17], [0, 5, -6.73, -6.6], [5.95, L, -6.73, -6.6], [0, 5, -7.42, -7.28], [5.95, L, -7.42, -7.28], ...[0.35, 1.75, 2.55, 3.35, 4.55, 6.3, 7.25, 8.25, 9.55].map((s) => ({ von: [s, -5.2], bis: [s + 0.22, -4.32], b: 0.1 })), { von: [0.15, -5.3], bis: [0.75, -6.65], b: 0.12 }, { von: [L - 0.15, -5.3], bis: [9.35, -6.65], b: 0.12 }], HOLZ, 0.025); for (const [a, e] of [[0, 5], [5.95, L]]) B.kasten(W, a, e, -8.8, -7.42, 0, 0.04, farbe('#8a857b'));
    const gy = (s) => (s < 3.2 ? -4.2 + s * 0.72 : -4.2 + (G.l - s) * 0.72); B.mauer('putz', G, [[0, -9.8], [G.l, -9.8], [G.l, -4.2], [3.2, -1.9], [0, -4.2]], WEISS); B.fachwerk(G, [...[0, 1.05, 2.1, 3.13, 4.2, 5.3, G.l - 0.14].map((s) => [s, s + 0.13, -7.6, gy(s + 0.07) - 0.08]), [0, G.l, -4.36, -4.22], [0, G.l, -5.5, -5.37], [0, G.l, -6.6, -6.47], [0, G.l, -7.7, -7.56], [1.5, 4.9, -3.2, -3.08], { von: [0.15, -5.4], bis: [1.05, -6.5], b: 0.12 }, { von: [G.l - 0.15, -5.4], bis: [5.4, -6.5], b: 0.12 }], HOLZ, 0.025);
    B.satteldach(W, { s0: -0.35, s1: L + 0.35, vorn: [0.5, -4.55], first: [-3.2, -1.8], hinten: [-6.85, -4.5], col: DACH, unten: farbe('#3a3f45'), ort: [HOLZ, HOLZ], rinnen: farbe('#4a4f54') });
    // Vordach über der grünen Tür, Blumen und Bank
    const m = 5.47, a = 4.5, e = 6.44; for (const s of [a, e]) B.schraege('pfanne', [W.E(s, -5.32, 1.05), W.E(m, -4.62, 1.05), W.E(m, -4.62, -0.05), W.E(s, -5.32, -0.05)], DACH, { unten: HOLZ }); B.flaeche('putz', W, [[a + 0.2, -5.25], [e - 0.2, -5.25], [m, -4.68]], { o: 0.98, col: WEISS }); for (const s of [a + 0.12, e - 0.12]) { K.balken(W.E(s, -7.5, 0.95), W.E(s, -5.25, 0.95), 0.1, 0.1, HOLZ, W.t); K.balken(W.E(s, -5.28, 0), W.E(s, -5.28, 1.0), 0.1, 0.1, HOLZ, W.t); }
    K.balken(W.E(a, -5.26, 0.98), W.E(e, -5.26, 0.98), 0.08, 0.1, HOLZ); for (const [s, c] of [[1.2, '#5f7d38'], [3.9, '#c4506e'], [4.35, '#6c8740'], [6.7, '#c9545e'], [9.6, '#5f7d38']]) { const p = xz(W, s, 0.45), y = B.Hb(...p); B.strauch(p[0], y + 0.35, p[1], 0.35, 0.35, 0.3, c, { g: 0.14, dichte: 45 }); } { const p = xz(W, 2.6, 0.5), y = B.Hb(...p); K.box(p[0], y + 0.4, p[1], 1.5, 0.06, 0.42, W.t[0], W.t[2], farbe('#2f5b45')); K.box(p[0], y + 0.5, p[1] + 0.2, 1.5, 0.4, 0.05, W.t[0], W.t[2], farbe('#2f5b45')); for (const d of [-0.65, 0.65]) K.box(p[0] + d, y, p[1], 0.07, 0.4, 0.38, 1, 0, farbe('#2a2c2e')); }
  },
};

export const touristinfo = {
  name: 'Tourist-Info: Treppe und Sitzecke', felder: { hi_ban: [1.8, 0.55, 60] },
  malen: (feld) => feld('hi_ban', (p, b, h) => { p.R(0, 0, b, h, '#5d5a4e'); p.R(0.05, 0.05, b - 0.1, h - 0.1, '#6b6757'); p.R(0.3, 0.2, b - 0.6, 0.05, '#c9c3a8'); p.R(0.45, 0.32, b - 0.9, 0.035, '#b5af96'); }),
  umbauen(haeuser) { let b = null; for (const k of ['Uq8G', 'UrG0']) { b = finde(haeuser, k); if (b) { begraben(b); b.g = []; b.r = []; } } return b || false; },
  gelaende(D) { const { x0, z0, nx, hmin, scale } = D.meta.terrain; for (let x = 234; x <= 238; x++) for (let z = -54; z <= -50; z++) { const i = (z - z0) * nx + x - x0; if (hmin + scale * D.q[i] > DECK - 0.2) D.q[i] = Math.round((DECK - 0.2 - hmin) / scale); }
    for (let x = 217; x <= 219; x++) for (let z = -65; z <= -53; z++) { const y = Math.min(...TREPPE.filter(([, a, e]) => z - 0.7 < a && z + 0.7 > e).map((s) => s[0])) - 0.25, i = (z - z0) * nx + x - x0; if (hmin + scale * D.q[i] > y) D.q[i] = Math.round((y - hmin) / scale); } },
  hoehe(x, z) { if (x > 234 && x < 237.7 && z > -54.05 && z < -50.3) return DECK; if (x < 217.25 || x > 218.8 || z > -53.9) return null; for (const [y, a, e] of TREPPE) if (z <= a && z > e) return y; return null; },
  bauen(B) {
    const { K, AUF } = B, HOLZ = farbe('#a87d55'), BET = farbe('#b4b3ae'), Y = DECK, [x0, x1, z0, z1] = [234.0, 237.7, -54.05, -50.3];
    // Sitzecke: Holzdeck, Bank über Eck, Tisch, dahinter die Stützmauer
    B.platte('bretter', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], Y, AUF, farbe('#b9936c'), true); K._ring([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], Y - 0.4, Y, 1); for (const [a, b] of [[[x0, z1], [x1, z1]], [[x1, z1], [x1, z0]], [[x0, z0], [x0, z1]]]) { const X = B.wand(a, b); B.mauer('bretter', X, [0, X.l, Y - 0.45, Y], HOLZ, [], { fest: false }); }
    const bank = (x, z, l, tx, tz, nx, nz) => { for (const d of [-0.17, 0, 0.17]) K.box(x + nx * d, Y + 0.42, z + nz * d, l, 0.045, 0.15, tx, tz, HOLZ); for (const h of [0.6, 0.78, 0.96]) K.box(x - nx * 0.3, Y + h, z - nz * 0.3, l, 0.13, 0.04, tx, tz, HOLZ); for (const s of [-l / 2 + 0.15, 0, l / 2 - 0.15]) { K.box(x + tx * s, Y, z + tz * s, 0.08, 0.42, 0.42, tx, tz, dunkler(HOLZ, 0.75)); K.box(x + tx * s - nx * 0.33, Y, z + tz * s - nz * 0.33, 0.08, 1.1, 0.06, tx, tz, dunkler(HOLZ, 0.75)); } const h = l / 2; K._ring([[-h, -0.3], [h, -0.3], [h, 0.3], [-h, 0.3]].map(([s, o]) => [x + tx * s + nx * o, z + tz * s + nz * o]), Y, Y + 0.6, 1); };
    bank(235.75, -53.55, 3.3, 1, 0, 0, 1); bank(237.25, -51.9, 2.5, 0, 1, -1, 0); K.box(235.6, Y + 0.7, -52.1, 1.7, 0.06, 0.85, 1, 0, HOLZ); for (const s of [-0.6, 0.6]) K.box(235.6 + s, Y, -52.1, 0.09, 0.7, 0.6, 1, 0, dunkler(HOLZ, 0.75)); K._ring([[234.75, -52.5], [236.45, -52.5], [236.45, -51.7], [234.75, -51.7]], Y, Y + 0.76, 1);
    mauer(B, [237.9, -54.35], [233.7, -54.35], 0.2, -4.2, -1.75, 'beton', BET);
    B.tafel(B.wand([234.0, -54.34], [237.9, -54.34]), 'hi_ban', 1.1, 2.9, -2.4, -1.86, 0.02); for (const [x, z, r, c] of [[234.5, -55.3, 0.6, '#5f7d38'], [235.7, -55.4, 0.75, '#6c8740'], [237, -55.3, 0.65, '#54733a'], [233.6, -51.2, 0.42, '#5f7d38']]) B.strauch(x, B.Hb(x, z) + r * 0.7, z, r, r * 0.8, r * 0.8, c, { g: 0.16, dichte: 34 });
    // Betontreppe zwischen Efeuwand und Haus, hinauf zum hinteren Eingang
    for (const [y, a, e] of TREPPE) { const p = [[217.25, e], [218.8, e], [218.8, a], [217.25, a]]; B.stufe(p, y, -4.4, farbe('#8b8a83'), { stoff: 'beton', oben: farbe('#b0aea6') }); K._ring(p, -4.4, y, 1.2); } B.gelaender([[217.36, TREPPE[1][0], TREPPE[1][1]], [217.36, TREPPE.at(-1)[0], TREPPE.at(-1)[1]]], 0.95, farbe('#8d9194'), { stab: 0, pfosten: 1.9 });
    B.hecke([216.95, -63.5], [216.95, -53.1], 0.6, (q) => -3.6 + (1 - q) * 2.6, (q) => 0.75 - q * 0.85, '#5f8038', { g: 0.2, dichte: 26 });
  },
};
