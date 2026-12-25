/**
 * Lindenhof (Lindenstraße 3), das Hotel dahinter mit dem roten Zwischenbau und die Scheune am Adamsweg, nach Svens Street-View-Bildern vom 24.12.2026.
 * Das Hotel hat ein steiles Dach mit langer Gaube und eine tiefe Traufe, das amtliche Modell zeigte dort ein flaches Dach; seine Rückseite ist
 * sinngemäß ergänzt.
 */
import { farbe, dunkler, wand, prismen, finde, xz, begraben, linieWeg, ohneGaube, teile } from './much-strasse.js?v=1';

const LN = [[321.43, -3.76], [306.4, -9]], LW = [[306.4, -9], [303.17, -0.44]], LS = [[303.17, -0.44], [318.28, 4.78]], LO = [[318.28, 4.78], [321.43, -3.76]], FI = [-4.55, 2.11], VO = [0.5, -2.88], HI = [-9.6, -2.88], KW = [-2.67, 0.25];
export const lindenhof = {
  name: 'Lindenhof', felder: { lh_t: [0.95, 2.45, 90], lh_s: [3.3, 0.5, 100], lh_m: [0.66, 0.5, 80], lh_u: [1.05, 1.77, 90], lh_l: [0.46, 1.62, 60], lh_g: [1.2, 2.2, 70] },
  malen(feld) {
    feld('lh_t', (p, b, h) => { p.R(0, 0, b, h, '#e9e7e0'); p.glas(0.06, 0.06, b - 0.12, 0.38, '#4c565a', '#2b3134'); p.R(0, 0.5, b, h, '#1e4a36'); p.R(b / 2 - 0.008, 0.5, 0.016, h, '#10291e'); for (const x of [0.07, b / 2 + 0.05]) for (const [y, k] of [[0.6, 0.75], [1.45, 0.85]]) { p.R(x, y, b / 2 - 0.13, k, '#173d2c'); p.R(x + 0.03, y + 0.03, b / 2 - 0.19, k - 0.06, '#235640'); } p.R(0.1, 0.62, 0.16, 0.4, '#d8d3c0'); p.R(b / 2 + 0.03, 1.35, 0.03, 0.14, '#c9a94a'); });
    feld('lh_s', (p, b, h) => { p.R(0, 0, b, h, '#b9b9b2'); p.R(0, 0, b, 0.05, '#4a4540'); p.O(0.5, h * 0.55, 0.16, 0.12, '#9aa84a'); p.T('Lindenhof', 1.35, h * 0.5, 0.17, 1.15, '#3b3f35', 'italic 400 {}px Georgia, serif'); p.T('Hotel | Bar', 2.6, h * 0.52, 0.1, 0.8, '#4a4d46'); });
    feld('lh_m', (p, b, h) => { p.R(0, 0, b, h, '#c8ac7c'); p.R(0.04, 0.05, b - 0.08, h - 0.1, '#eee6d2'); p.R(0.08, 0.1, b - 0.16, 0.12, '#8c5a48'); for (let k = 0; k < 4; k++) p.R(0.1, 0.27 + k * 0.045, b - 0.2, 0.014, '#7a756a'); });
    feld('lh_u', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#f1f0ec', fl: 2, spr: [0, 3], d: 0.085, glas: ['#4f5a5f', '#7d8a7c'], stoff: 'halb' }); });
    feld('lh_l', (p, b, h) => { p.R(0, 0, b, h, '#256b52'); for (let k = 0.08; k < h - 0.08; k += 0.075) { p.R(0.05, k, b - 0.1, 0.05, '#2f7a5f'); p.R(0.05, k + 0.05, b - 0.1, 0.02, '#164534'); } });
    feld('lh_g', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#efeee9', fl: 2, spr: [0, 3], d: 0.09, glas: ['#5d696e', '#39423f'] }); });
  },
  umbauen(haeuser, gauben) { const b = finde(haeuser, 'Ur38'); if (!b) return false; begraben(b); b.r = []; b.k = prismen(wand(...LN), 0, 15.92, VO, FI, HI); ohneGaube(gauben, b); return b; },
  bauen(B) {
    const { K } = B, T = teile(B), W = B.wand(...LN), V = B.wand(...LW), S = B.wand(...LS), O = B.wand(...LO), L = W.l, WEISS = farbe('#eeeeea'), SCHATTEN = farbe('#f3f4f3'), HOLZ = farbe('#3a2e29'), DACH = farbe('#5d656c'), SCH = farbe('#7d848b'), STEIN = farbe('#a89a83'), SIMS = farbe('#b9bab3'), P = (s, [o, y]) => W.E(s, y, o);
    const a = -0.28, e = L + 0.3, gs = [1.35, L - 1.1], W6 = { bank: WEISS, rand: WEISS, b: 0.07, tief: 0.08, col: WEISS };
    // Dach mit Krüppelwalmen, dunkle Pfannen, Schneefang, helles Gesims
    for (const [r, k] of [[VO, KW], [HI, [-9.1 - KW[0], KW[1]]]]) { B.schraege('pfanne', [P(a, r), P(e, r), P(e, k), P(gs[1], FI), P(gs[0], FI), P(a, k)], DACH, { unten: SIMS }); B.rinne(P(a, [r[0] + (r === VO ? 0.06 : -0.06), r[1]]), P(e, [r[0] + (r === VO ? 0.06 : -0.06), r[1]]), 0.07, farbe('#51605a')); }
    for (const [s, g] of [[e, gs[1]], [a, gs[0]]]) B.schraege('pfanne', [P(s, KW), P(s, [-9.1 - KW[0], KW[1]]), P(g, FI)], DACH, { unten: SIMS }); K.stange(P(gs[0], [FI[0], FI[1] + 0.02]), P(gs[1], [FI[0], FI[1] + 0.02]), 0.09, dunkler(DACH, 0.85), { n: 7 });
    for (const X of [V, O]) B.fachwerk(X, [{ von: [-0.5, -3.02], bis: [2.67, 0.1], b: 0.26 }, { von: [X.l + 0.5, -3.02], bis: [X.l - 2.67, 0.1], b: 0.26 }, [2.6, X.l - 2.6, 0.02, 0.22]], SCH, 0.3, 0.24);
    for (const h of [0.14, 0.26]) K.stange(P(a, [0.28, -2.66 + h]), P(e, [0.28, -2.66 + h]), 0.014, farbe('#3f4549'), { n: 4 }); for (let s = 0.4; s < L; s += 0.9) K.stange(P(s, [0.28, -2.72]), P(s, [0.28, -2.38]), 0.014, farbe('#3f4549'), { n: 4 });
    for (const X of [W, S]) B.profil(X, -0.2, X.l + 0.2, [[0, -3.3], [0.1, -3.28], [0.16, -3.12], [0.44, -2.95], [0.44, -2.86], [0, -2.86]], SIMS); for (const [s, o] of [[9.6, -4.2], [5.4, -8.2]]) { const p = xz(W, s, o); B.kamin(p[0], p[1], [W.t[0], W.t[2]], 0.75, 0.6, -0.6, 3.1, { stoff: 'schiefer', col: SCH, kappe: farbe('#5b6066') }); }
    // Front: Fachwerk
    const pf = (l, y0, y1, b = 0.19) => l.map((s) => [s - b / 2, s + b / 2, y0, y1]), OG = [[11.3, 12.35], [6.75, 7.8], [2.35, 3.4]], EG = [[11.28, 12.33], [2.1, 3.15]];
    B.mauer('putz', W, [0, L, -9.3, -3.0], WEISS, [...OG.map(([x, y]) => T.f(x, y, -4.72, -3.24, 'st6', W6)), ...EG.map(([x, y]) => T.f(x, y, -7.55, -5.8, 'lh_u', W6)), T.f(6.92, 7.87, -8.32, -5.87, 'lh_t', { tief: 0.16, col: farbe('#dedcd5') })]);
    B.fachwerk(W, [[0, L, -5.7, -5.49], [0, 6.55, -8.24, -8.0], [8.0, L, -8.24, -8.0], ...pf([L - 0.13, 14.99, 14.16, 13.28, 12.47, 11.19, 10.4, 9.55, 8.73, 7.91, 6.64, 5.9, 5.2, 4.35, 3.52, 2.24, 1.55, 0.8, 0.1], -5.5, -3.2), ...pf([11.83, 7.27, 2.87], -5.5, -4.8, 0.15), ...pf([L - 0.13, 15.0, 14.17, 13.3, 12.45, 11.17, 10.42, 9.55, 8.62, 6.42, 5.25, 4.3, 3.27, 1.98, 1.2, 0.1], -8.02, -5.7), ...pf([11.8, 2.62], -8.0, -7.6, 0.15),
      [12.5, L, -4.4, -4.22], [7.95, 11.15, -4.4, -4.22], [3.5, 6.6, -4.4, -4.22], [0, 2.2, -4.4, -4.22], [12.5, L, -7.02, -6.85], [8.6, 11.2, -7.02, -6.85], [3.3, 6.4, -7.02, -6.85], [0, 2, -7.02, -6.85], [6.5, 6.7, -8.2, -5.7], [7.95, 8.15, -8.2, -5.7],
      ...[[14.1, 12.8, 14.22, 15.55], [9.48, 8.4, 9.62, 10.85], [5.12, 4.15, 5.28, 6.3], [1.5, 2.2, 0.75, 0.15]].flatMap(([p, q, r, t]) => [{ von: [p, -3.35], bis: [q, -5.5], b: 0.17 }, { von: [r, -3.35], bis: [t, -5.5], b: 0.17 }]), ...[[14.1, 12.95, 14.25, 15.52], [9.48, 8.7, 9.62, 10.85], [5.18, 4.4, 5.32, 6.3], [1.25, 1.9, 1.1, 0.25]].flatMap(([p, q, r, t]) => [{ von: [p, -5.95], bis: [q, -8.0], b: 0.17 }, { von: [r, -5.95], bis: [t, -8.0], b: 0.17 }])], HOLZ, 0.028);
    B.mauer('bruchstein', W, [0, L, -9.6, -8.24], STEIN, [], { o: 0.05 }); B.kasten(W, 0, L, -8.32, -8.22, 0, 0.09, farbe('#9b958a'));
    for (const [x, y] of EG) for (const [s0, s1] of [[x - 0.53, x - 0.08], [y + 0.08, y + 0.53]]) { B.kasten(W, s0, s1, -7.5, -5.85, 0.03, 0.07, farbe('#1d5642')); B.tafel(W, 'lh_l', s0, s1, -7.5, -5.85, 0.075); }
    // Eingang: Vordach auf roten Sandsteinpfeilern
    for (const [x, y] of [[5.95, 6.42], [7.98, 8.45]]) { B.mauer('bruchstein', W, [x, y, -8.4, -5.72], farbe('#b57f62'), [], { o: 0.62, fest: false }); B.kasten(W, x, y, -8.4, -5.72, 0.26, 0.61, farbe('#a8735a')); for (const s of [x + 0.08, y - 0.08]) K.stange(W.E(s, -5.75, 0.45), W.E(s, -5.2, 0.45), 0.03, farbe('#6b6f70'), { n: 6 }); }
    B.kasten(W, 5.5, 8.75, -5.62, -5.12, 0.02, 0.95, farbe('#4b423c')); B.kasten(W, 5.4, 8.85, -5.12, -5.04, 0, 1.05, farbe('#3a3430')); B.tafel(W, 'lh_s', 5.55, 8.7, -5.6, -5.14, 0.96); B.kasten(W, 4.86, 5.52, -7.08, -6.58, 0, 0.09, farbe('#a88a58')); B.tafel(W, 'lh_m', 4.86, 5.52, -7.08, -6.58, 0.1); T.stufen(W, 6.4, 8.0, -8.32, 1, { pod: 0.7 });
    // Westgiebel weiß verputzt auf Bruchstein, Ostgiebel, Rückseite
    const gieb = (X, u) => [[0, u], [X.l, u], [X.l, -2.95], [X.l - 2.67, 0.22], [2.67, 0.22], [0, -2.95]], bk = { bank: farbe('#9a9184'), tief: 0.09, col: SCHATTEN };
    B.mauer('putz', V, gieb(V, -8.1), SCHATTEN, [T.f(1.7, 3.2, -7.3, -6.1, 'stg', bk), T.f(6.18, 7.68, -7.3, -6.1, 'stg', bk), T.f(4.75, 5.6, -4.66, -3.54, 'st6', bk), T.f(3.55, 4.35, -2.25, -1.14, 'st6', bk), T.f(4.87, 5.67, -2.25, -1.14, 'st6', bk)]); B.mauer('bruchstein', V, [-0.05, V.l + 0.05, -10.2, -8.1], STEIN, [], { o: 0.05 }); B.kasten(V, 0, V.l, -8.12, -8.06, 0, 0.09, STEIN);
    B.mauer('putz', O, gieb(O, -9.9), SCHATTEN); B.mauer('putz', S, [0, S.l, -10.2, -3], SCHATTEN, [T.f(2.0, 3.0, -4.72, -3.3, 'st6', W6), T.f(5.2, 6.2, -4.1, -3.3, 'st6', W6), T.f(3.1, 4.3, -8.05, -5.85, 'lh_g', { col: WEISS })]);
    B.fachwerk(S, [[0, 7.4, -5.7, -5.49], [0, 3.0, -8.2, -8.0], [4.4, 7.4, -8.2, -8.0], [0, 1.9, -4.4, -4.22], [3.1, 5.1, -4.4, -4.22], [0, 3, -7.02, -6.85], ...pf([0.1, 1.05, 1.9, 3.1, 4.1, 5.1, 6.3, 7.3], -5.5, -3.2), ...pf([0.1, 1.05, 2.0, 3.0, 4.4, 5.5, 6.5, 7.3], -8.0, -5.7), { von: [1.0, -3.3], bis: [0.2, -5.5], b: 0.17 }, { von: [4.15, -3.3], bis: [5.0, -5.5], b: 0.17 }, { von: [1.1, -5.9], bis: [1.95, -8.0], b: 0.17 }, { von: [5.6, -5.9], bis: [6.45, -8.0], b: 0.17 }], HOLZ, 0.028); for (const [x, y] of [[2.62, 3.05], [4.35, 4.78]]) { B.kasten(S, x, y, -7.95, -5.85, 0.03, 0.07, farbe('#1d5642')); B.tafel(S, 'lh_l', x, y, -7.95, -5.85, 0.075); }
    // geschnittene Linden und Sandsteinpoller davor
    T.kopfbaum(313, -10.9); T.kopfbaum(316.3, -9.75, 0.92); const poller = (x, z) => { const y = B.Hb(x, z) - 0.1; K.box(x, y, z, 0.32, 1.02, 0.3, W.t[0], W.t[2], farbe('#a97d66')); K.box(x, y + 1.02, z, 0.29, 0.03, 0.27, W.t[0], W.t[2], farbe('#b98f78')); K._ring([[x - 0.17, z - 0.17], [x + 0.17, z - 0.17], [x + 0.17, z + 0.17], [x - 0.17, z + 0.17]], y, y + 1.05, 1); };
    for (const s of [14.4, 12.0, 9.7, 7.6]) poller(...xz(W, s, 3.5)); for (const [s, o] of [[0.2, 1.0], [3.6, 1.8], [6.9, 2.8]]) poller(...xz(V, s, o));
  },
};

const HW = [[306.32, 11.82], [302.13, 23.15]], HS = [[302.13, 23.15], [310.4, 26.12]], RW = [[310.2, 1.99], [306.71, 11.47]], TR = -4.7, DK = -8.12;
const treppe = wand(...LS), deck = wand(...RW), DECK = [[0.35, 0.02], [9.9, 0.02], [9.9, 4.9], [2.6, 5.0], [0.35, 4.9]];
export const hotel = {
  name: 'Hotel Lindenhof', felder: { hl_s: [1.8, 0.75, 90], hl_t: [0.62, 2.1, 80] },
  malen(feld) {
    feld('hl_s', (p, b, h) => { p.R(0, 0, b, h, '#23262b'); p.R(0.03, 0.03, b - 0.06, h - 0.06, '#2c3036'); p.T('Hotel', b / 2, h * 0.3, 0.17, 0.62, '#e8e8e4', '400 {}px Georgia, serif'); p.T('Lindenhof', b / 2, h * 0.69, 0.17, 1.15, '#e8e8e4', '400 {}px Georgia, serif'); });
    feld('hl_t', (p, b, h) => { p.R(0, 0, b, h, '#5a2f22'); for (let k = 0; k < 4; k++) p.R(0.07, 0.1 + k * 0.5, b - 0.14, 0.4, '#673828'); p.R(0.07, 1.05, 0.03, 0.16, '#c9ccca'); });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'UqvH'); if (!b) return false; const flach = (p) => p.every((v, i) => i % 3 !== 1 || v > -4.4) || false; begraben(b, (q) => q.every(([x, z]) => wand([306.32, 11.8], [315.7, 15]).lage(x, z)[1] > -0.6)); linieWeg(b, ...RW); b.w = b.w.filter((p) => !flach(p)); b.r = b.r.filter((p) => p.every((v, i) => i % 3 !== 1 || Math.abs(v + 4.3) < 0.02)); b.k = prismen(wand(...HW), 0, 12.08, [0.4, TR - 0.4], [-4.4, 0.94], [-9.2, TR - 0.4]); ohneGaube(gauben, b); return b;
  },
  hoehe(x, z) { const [s, o] = deck.lage(x, z); if (s > 0.35 && s < 9.9 && o > 0 && o < 4.95) return DK; const [u, v] = treppe.lage(x, z); if (v > 0 && v < 2.1 && u > 0.2 && u < 2.6) return -9.25 + Math.min(6, Math.max(0, Math.floor((u - 0.2) / 0.34))) * 0.188; return null; },
  bauen(B) {
    const { K, AUF } = B, T = teile(B), W = B.wand(...HW), G = B.wand(...HS), R = B.wand(...RW), L = W.l, GL = G.l, WEISS = farbe('#e9eae6'), CREME = farbe('#e2dcc6'), DACH = farbe('#5f676e'), ZINK = farbe('#6f787e'), ROT = farbe('#bd5f50'), fr = farbe('#efeee9'), TIEF = -GL, f = [-4.4, 0.94];
    const fe = { col: fr, tief: 0.09, bank: fr }, OG = [[0.85, 1.75], [2.5, 3.4], [6.65, 7.55], [9.2, 10.1]], EG = [[0.8, 1.62], [2.4, 3.22], [4.8, 5.65], [6.45, 7.3]], loch = ([a, e], y0, y1) => [a - 0.05, e + 0.05, y0 - 0.05, y1 + 0.05];
    const O = B.wand(xz(W, L, TIEF), xz(W, 0, TIEF)), N = B.wand(xz(W, 0, TIEF), xz(W, 0, 0));
    // Westfront: weißer Putz, cremefarbene Bretter um die Fensterreihen
    B.mauer('putz', W, [0, L, -12.2, TR], WEISS, [...OG.map(([a, e]) => T.f(a, e, -6.7, -5.42, 'st6', fe)), ...EG.map(([a, e]) => T.f(a, e, -9.72, -8.4, 'st6', fe)), T.f(10.6, 11.0, -9.6, -8.7, 'st1', fe), T.f(9.3, 9.92, -10.85, -8.72, 'hl_t', { tief: 0.4, col: fr })]);
    T.schalung(W, 0.1, 11.6, -6.86, TR - 0.1, OG.map((q) => loch(q, -6.75, -5.42)), CREME); T.schalung(W, 0.1, 9.2, -10.1, -8.24, EG.map((q) => loch(q, -9.77, -8.4)), CREME); T.schalung(W, 10.02, 11.4, -10.1, -8.24, [loch([10.6, 11.0], -9.65, -8.7)], CREME);
    T.schild(W, 8.62, 10.35, -8.0, -7.25, 'hl_s', { dick: 0.12, col: farbe('#1e2125') }); for (const s of [8.75, 10.3]) K.box(...(([x, y, z]) => [x, y, z])(W.E(s, -9.02, 0.1)), 0.2, 0.28, 0.18, W.t[0], W.t[2], farbe('#1c1e21')); B.kasten(W, 8.62, 8.95, -9.75, -9.35, 0, 0.12, fr); T.stufen(W, 9.0, 10.1, -10.86, 1, { pod: 0.6 });
    // steiles Dach, lange Gaube vorn und hinten
    B.satteldach(W, { s0: -0.1, s1: L + 0.35, vorn: [0.42, TR - 0.42], first: f, hinten: [TIEF - 0.42, TR - 0.42], col: DACH, unten: fr, ort: [fr, fr], brett: 0.24, rinnen: ZINK }); for (const X of [W, O]) { B.kasten(X, 0, X.l + 0.2, TR - 0.34, TR - 0.02, 0, 0.3, fr); B.fallrohr(X, X === W ? L - 0.08 : 0.08, TR - 0.4, 0.5, -11, { col: ZINK }); }
    for (const [X, a, e] of [[W, 2.25, 10.3], [O, L - 10.3, L - 2.25]]) T.gaube(X, { s0: a, s1: e, o: -0.45, y0: -4.25, y1: -2.62, hinten: [-4.25, 0.86], stoff: 'K', col: CREME, dach: DACH, unten: fr, rinne: ZINK, ueber: 0.22, fenster: (X === W ? [3.65, 6.2, 9.0] : [3.2, 6.0, 8.6]).map((m) => T.f(m - 0.45, m + 0.45, -4.12, -2.95, 'st6', fe)) });
    // Südgiebel mit zwei kleinen Fenstern, Rückseite, Nordgiebel über dem Flachdach
    const gi = (X, u) => [[0, u], [X.l, u], [X.l, TR], [X.l / 2, 0.9], [0, TR]]; B.mauer('putz', G, gi(G, -12.4), WEISS, [T.f(4.1, 4.85, -4.2, -2.95, 'st6', fe), T.f(4.1, 4.85, -7.1, -5.85, 'st6', fe)]); T.schalung(G, 0.12, GL - 0.12, -7.24, -5.55, [loch([4.1, 4.85], -7.13, -5.85)], CREME);
    B.mauer('putz', O, [0, L, -12.2, TR], WEISS, T.reihe([2.2, 5.0, 7.8, 10.4], 0.9, -6.7, -5.42, 'st6', fe)); B.mauer('putz', N, gi(N, -11.5), WEISS);
    // roter Zwischenbau mit weißen Glastüren, Dachterrasse
    B.mauer('putz', R, [0, R.l, -11.4, -4.3], ROT, [[0.7, 2.7], [3.5, 5.5], [6.3, 8.3]].map(([a, e]) => T.f(a, e, DK, -5.62, 'sft', { col: fr }))); B.kasten(R, -0.05, R.l, -4.62, -4.22, 0, 0.16, farbe('#ddd9cf')); B.gelaender([[...xz(R, 0.1, -0.1)], [...xz(R, R.l, -0.1)]].map(([x, z]) => [x, -4.25, z]), 0.95, farbe('#7e868a'), { stab: 0, riegel: [0.35, 0.65], pfosten: 1.7 });
    // Holzterrasse mit Lattenwänden, Stufen an der Hausecke
    const HOLZ = farbe('#6f5647'), p = DECK.map(([s, o]) => xz(R, s, o)); B.platte('bretter', p, DK, AUF, farbe('#8b6e5b'), true); K._ring(p, -11.5, DK, 1); const la = (a, e) => { const X = B.wand(a, e); for (let y = -10.2; y < DK + 1.25; y += 0.19) B.kasten(X, 0, X.l, y, y + 0.12, -0.02, 0.03, HOLZ); for (let s = 0.05; s < X.l; s += 1.6) B.kasten(X, s, s + 0.09, -11.6, DK + 1.25, -0.11, -0.02, dunkler(HOLZ, 0.8)); K._ring([xz(X, 0, 0.05), xz(X, X.l, 0.05), xz(X, X.l, -0.1), xz(X, 0, -0.1)], -11.6, DK + 1.25, 1); };
    la(p[2], p[1]); la(p[3], p[2]); la(xz(R, 2.6, 5.0), xz(R, 2.6, 4.1));
    const S = B.wand(...LS); for (let i = 0; i < 7; i++) { const q = [[0.2 + i * 0.34, 0.03], [2.75, 0.03], [2.75, 2.1], [0.2 + i * 0.34, 2.1]].map(([s, o]) => xz(S, s, o)); B.stufe(q, -9.25 + i * 0.188, -10.2, dunkler(HOLZ, 0.8), { oben: farbe('#8b6e5b') }); } const z = [[2.7, 0.03], [7.3, 0.03], [7.3, 2.6], [2.7, 2.1]].map(([s, o]) => xz(S, s, o)); B.platte('bretter', z, DK - 0.004, AUF, farbe('#8b6e5b'), true);
    for (const [s, o, r, c] of [[4, 5.9, 0.7, '#6c8740'], [6.2, 5.8, 0.6, '#b0628c'], [8.2, 6.0, 0.8, '#5f7d38']]) { const q = xz(R, s, o); B.strauch(q[0], B.Hb(...q) + r * 0.7, q[1], r, r * 0.8, r, c, { g: 0.16, dichte: 30 }); }
  },
};

const AO = [[284.72, 16.25], [285.11, 10.21]];
export const adamsscheune = {
  name: 'Scheune am Adamsweg', felder: { as_t: [2.2, 2.3, 60] },
  malen: (feld) => feld('as_t', (p, b, h) => { p.R(0, 0, b, h, '#8a6040'); for (let k = 0; k < 15; k++) { p.R(k * b / 15, 0, b / 15 - 0.012, h, ['#93694a', '#7f5a3d', '#a0744f', '#87603f'][(k * 7) % 4]); p.R(k * b / 15 + b / 15 - 0.012, 0, 0.012, h, '#4d3524'); } p.R(0, 0.35, b, 0.03, 'rgba(60,40,26,0.5)'); p.R(0, h - 0.5, b, 0.03, 'rgba(60,40,26,0.5)'); }),
  umbauen(haeuser) { const b = finde(haeuser, 'UrWG'); if (!b) return false; linieWeg(b, [284.75, 15.24], [285.11, 10.21]); return b; },
  bauen(B) {
    const { K, hart } = B, T = teile(B), X = B.wand(...AO), L = X.l, BEIGE = farbe('#e6dac0'), ALT = farbe('#75706a'), HOLZ = farbe('#6e5a46'), DU = farbe('#4a3c31'), GRAU = farbe('#a3a39e'); void hart;
    // Giebel an der Straße: unten links abgeschrägt, oben volle Breite, Heutor unterm First
    B.mauer('putz', X, [[1.02, -11.4], [L, -11.4], [L, -4.13], [3.05, -2.59], [0, -4.85], [0, -7.6], [1.02, -7.6]], BEIGE); { const U = B.wand([283.78, 16.19], [284.72, 16.25]); B.mauer('putz', U, [0, U.l, -7.6, -4.9], BEIGE); B.platte('putz', [[283.78, 16.19], [284.72, 16.25], [284.75, 15.24]], -7.6, [0, -1, 0], farbe('#b7ad98')); }
    B.kasten(X, 1.75, 4.05, -5.22, -5.12, 0, 0.05, farbe('#cbbfa4')); B.flaeche('K', X, [[1.8, -5.12], [4.0, -5.12], [4.0, -3.3], [3.05, -2.82], [1.8, -3.75]], { o: 0.012, col: HOLZ }); B.tafel(X, 'as_t', 1.84, 3.96, -5.1, -3.76, 0.03); K.tri(X.E(1.84, -3.76, 0.03), X.E(3.96, -3.76, 0.03), X.E(3.05, -2.88, 0.03), X.n, farbe('#86603f'));
    for (const [s, y] of [[1.55, -4.3], [4.3, -4.0]]) { B.kasten(X, s - 0.025, s + 0.025, -11, y, 0, 0.004, farbe('#c9a272')); K.stange(X.E(3.05 + (s > 3 ? 0.12 : -0.12), -2.55, 1.85), X.E(s, y, 0.02), 0.018, farbe('#6b4632'), { n: 5 }); }
    K.balken(X.E(3.05, -2.72, -0.2), X.E(3.05, -2.5, 2.05), 0.14, 0.2, DU); for (const k of [-1, 1]) B.schraege('bretter', [X.E(3.05 + k * 0.5, -2.75, 0), X.E(3.05 + k * 0.5, -2.52, 2.2), X.E(3.05, -2.1, 2.2), X.E(3.05, -2.33, 0)], farbe('#5d4c3d'), { unten: DU, fest: false }); T.ortgang(X, [[-0.3, -5.08], [3.05, -2.55], [L + 0.1, -4.12]], ALT, { u: 0.35, brett: DU });
    // offener Unterstand im Norden: Dach heruntergezogen, Pfosten, Holzstapel, grüner Anhänger
    const n0 = [272.4, 9.27], n1 = [285.05, 10.2], N = B.wand(n1, n0), y0 = -4.18, st = 0.52, u = 2.95; B.schraege('pfanne', [N.E(-0.3, y0 - u * st, u), N.E(N.l, y0 - u * st, u), N.E(N.l, y0, 0), N.E(-0.3, y0, 0)], ALT, { unten: DU, tief: 0.12 }); for (let s = 0.1; s < N.l; s += 1.05) K.balken(N.E(s, y0 - 0.2, 0), N.E(s, y0 - 0.2 - u * st, u), 0.1, 0.14, DU); for (const s of [0.1, 4.2, 8.3, 12.4]) { const q = xz(N, s, u - 0.35), y = B.Hb(...q); B.kasten(N, s - 0.08, s + 0.08, y - 0.2, y0 - 0.2 - u * st, u - 0.43, u - 0.27, HOLZ); } B.kasten(N, 0, N.l, y0 - 0.42 - u * st + 0.1, y0 - 0.2 - u * st + 0.1, u - 0.45, u - 0.27, HOLZ);
    const holz = (P, l) => l.forEach(([s0, o0, h0, s1, o1, h1, r, c]) => { const a = xz(P, s0, o0), e = xz(P, s1, o1); K.stange([a[0], B.Hb(...a) + h0, a[1]], [e[0], B.Hb(...e) + h1, e[1]], r, farbe(c), { n: 5 }); }), FA = ['#b08d63', '#9a7a55', '#c2a27a', '#86694a', '#a98a66']; holz(N, Array.from({ length: 13 }, (_, i) => [0.5 + i * 0.13, 1.25 + (i % 3) * 0.16, 0, 0.35 + i * 0.1, 0.25, 2.7 + (i * 37 % 10) * 0.07, 0.05, FA[i % 5]]));
    { const q = xz(N, 4.4, 2.0), y = B.Hb(...q), g = farbe('#3f7a4d'); K.box(q[0], y + 0.6, q[1], 2.6, 0.5, 1.3, N.t[0], N.t[2], g); for (const [s, o] of [[3.7, 1.25], [5.1, 1.25], [3.7, 2.75], [5.1, 2.75]]) K.stange(N.E(s, y + 0.38, o), N.E(s, y + 0.38, o + 0.18), 0.36, farbe('#2b2c2c'), { n: 12 }); for (const o of [1.6, 2.4]) K.stange(N.E(3.1, y + 0.55, o), N.E(1.9, y + 0.5, 2.0), 0.045, farbe('#c5402f'), { n: 6 }); K.stange(N.E(1.95, y + 0.55, 2), N.E(1.95, y, 2), 0.04, farbe('#c5402f'), { n: 6 }); K._ring([xz(N, 3.1, 1.3), xz(N, 5.8, 1.3), xz(N, 5.8, 2.8), xz(N, 3.1, 2.8)], y, y + 1.2, 1); }
    // Anbau im Süden auf Pfosten, Bretterzaun zur Straße
    const S = B.wand([266, 15.05], [284.72, 16.25]), z0 = -5.12; B.schraege('beton', [S.E(0, z0 - 1.25, 3.4), S.E(S.l + 0.3, z0 - 1.25, 3.4), S.E(S.l + 0.3, z0, 0), S.E(0, z0, 0)], GRAU, { unten: DU, tief: 0.1 }); for (let s = S.l - 0.1; s > 0; s -= 3.6) { const q = xz(S, s, 3.2), y = B.Hb(...q); B.kasten(S, s - 0.08, s + 0.08, y - 0.2, z0 - 1.3, 3.12, 3.28, HOLZ); K.balken(S.E(s, z0 - 0.16, 0), S.E(s, z0 - 1.4, 3.35), 0.12, 0.16, DU); } B.kasten(S, 0, S.l, z0 - 1.5, z0 - 1.32, 3.1, 3.28, HOLZ);
    const Z = B.wand([284.75, 19.55], [284.72, 16.3]), zy = B.Hb(284.8, 18) - 0.05; for (let s = 0; s < Z.l - 0.1; s += 0.17) B.kasten(Z, s, s + 0.15, zy, zy + 1.85 + (Math.round(s * 100) % 3) * 0.03, 0, 0.035, farbe(['#8d7d5c', '#7f7052', '#988763'][Math.round(s * 100) % 3])); K._ring([xz(Z, 0, 0.1), xz(Z, Z.l, 0.1), xz(Z, Z.l, -0.1), xz(Z, 0, -0.1)], zy, zy + 1.9, 1);
    // rote Bretterscheune gegenüber: altes Dach heruntergezogen, Stangen angelehnt
    const R = B.wand([277.4, 1.83], [287.02, 2.58]), ry = -3.78; B.schraege('pfanne', [R.E(-0.1, ry - 1.7, 2.2), R.E(R.l + 0.35, ry - 1.7, 2.2), R.E(R.l + 0.35, ry, 0), R.E(-0.1, ry, 0)], farbe('#8a7561'), { unten: DU, tief: 0.12 }); for (let s = 0.1; s < R.l; s += 1.2) K.balken(R.E(s, ry - 0.2, 0), R.E(s, ry - 1.9, 2.15), 0.1, 0.14, DU); B.mauer('bretter', R, [0, R.l, -10.8, ry], farbe('#9a4a40'), [], { o: 0.03 }); for (let s = 0.15; s < R.l; s += 2.35) B.kasten(R, s, s + 0.16, -10.8, ry, 0.03, 0.1, farbe('#7d3a32'));
    holz(R, Array.from({ length: 26 }, (_, i) => [4.4 + i * 0.19, 1.9 + (i * 13 % 7) * 0.12, 0, 6.2 + i * 0.09, 0.3 + (i % 3) * 0.06, 3.2 + (i * 29 % 11) * 0.12, 0.045 + (i % 3) * 0.012, FA[(i * 3) % 5]])); { const q = xz(R, 3.3, 0.7); B.strauch(q[0], B.Hb(...q) + 1.1, q[1], 0.7, 1.2, 0.6, '#5f8a3a', { g: 0.14, dichte: 40 }); }
  },
};
