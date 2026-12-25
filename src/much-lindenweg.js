/**
 * Das weiße Haus am Lindenweg mit den drei weißen Garagen daneben, nach Svens Street-View-Bildern vom 24.12.2026: weißer Rauputz auf Steinsockel,
 * rotbraunes Dach mit dunklem Ortgang, zum Lindenweg drei Fenster je Stockwerk in einer Reihe, links im vorstehenden Teil je eins, unten Kellertür mit
 * Briefkasten, Gitterfenster und Mülltonnen hinter dem Mäuerchen, an der Giebelseite die Treppe mit Geländer. Die Maße sind aus den Bildern auf die
 * Wände des amtlichen Modells gerechnet. Die Westseite ist auf keinem Bild und bleibt, die Haustür hinter dem Flieder ist geraten.
 */
import { farbe, dunkler, wand, prismen, finde, xz, begraben, linieWeg, teile } from './much-strasse.js?v=1';
import { tonne } from './much-adamsweg.js?v=2';

const WEISS = farbe('#efeeec'), GURT = farbe('#c9cacb'), RAND = farbe('#dddee0'), BANK = farbe('#e9e9e8'), ROT = farbe('#93685a'), SCHIEFER = farbe('#4a4e53'), ZINK = farbe('#6c7579'), STEIN = farbe('#9a8d80'), STEINROT = farbe('#b1826c');
const K0 = [287.34, -13.32], K1 = [296.04, -11.11], NO = [297.54, -16.1], NW = [288.55, -18.21], V0 = [282.64, -13.29], V1 = [287.16, -12.59], FNO = [289.04, -20.19];
const S = wand(K0, K1), PU = -6.55, G1 = -3.82, G2 = -1.53, FI = 1.47, KN = -0.6, TR = -1.0, POD = -6.62;     // Putzkante, zwei Gurte, First, Knick, Traufe, Podest
const stufe = (s) => (s < 6.9 ? POD : POD - 0.2 * Math.min(8, Math.floor((s - 6.9) / 0.3) + 1));
let bereit = false;

export const lindenweg = {
  name: 'Lindenweg (weißes Haus)',
  felder: { lw_a: [1.1, 1.22, 90], lw_m: [1.1, 1.22, 90], lw_u: [1.14, 1.31, 90], lw_t: [1.14, 1.31, 90], lw_o: [0.55, 0.95, 90], lw_d: [0.86, 1.66, 110], lw_g: [0.78, 0.66, 80], lw_k: [0.7, 0.48, 80], lw_b: [0.34, 0.4, 130], lw_h: [0.98, 2.1, 80] },
  malen(feld) {
    const W = '#f3f3f1', D = ['#7c878c', '#4a5358'];
    feld('lw_a', (p, b, h) => p.fenster(0, 0, b, h, { f: W, d: 0.075, fl: 2, glas: ['#98a4a9', '#67737a'], stoff: 'halb' }));
    feld('lw_m', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.08, glas: ['#6b6163', '#4a4143'] }); p.R(0, h - 0.23, b, 0.06, W); p.glas(0.08, h - 0.17, b - 0.16, 0.1, '#8b979d', '#6f7a80'); });
    feld('lw_u', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.08, glas: ['#aeb2ae', '#8c908a'] }); for (let x = 0.09; x < b - 0.09; x += 0.052) p.R(x, 0.08, 0.026, h - 0.16, 'rgba(240,238,226,0.45)'); });
    feld('lw_t', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.085, 0.085, b - 0.17, h * 0.56, ...D); p.glas(0.085, h * 0.56 + 0.2, b - 0.17, h * 0.44 - 0.285, '#6d6a66', '#474440'); p.R(0, h * 0.56 + 0.135, b, 0.012, 'rgba(90,94,96,0.5)'); });
    feld('lw_o', (p, b, h) => p.fenster(0, 0, b, h, { f: W, d: 0.07, glas: D }));
    feld('lw_d', (p, b, h) => {
      p.R(0, 0, b, h, '#f4f4f2'); p.R(0.06, 0.05, b - 0.12, h - 0.05, 'rgba(120,124,126,0.35)'); p.R(0.07, 0.06, b - 0.14, h - 0.06, '#f4f4f2');
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const x = 0.13 + i * 0.31, y = 0.13 + j * 0.285, w = 0.28, k = 0.255; p.glas(x, y, w, k, '#5d686b', '#414b4e'); for (let q = 0; q < 26; q++) p.R(x + 0.012 + ((q * 7) % 13) / 13 * (w - 0.05), y + 0.015 + ((q * 5) % 11) / 11 * (k - 0.05), 0.022, 0.026, 'rgba(226,232,230,0.55)'); }
      p.R(0.14, 1.12, b - 0.28, 0.012, 'rgba(110,114,116,0.55)'); p.R(0.14, h - 0.12, b - 0.28, 0.012, 'rgba(110,114,116,0.55)'); p.R(b - 0.115, 0.92, 0.05, 0.14, '#2f3336');
    });
    feld('lw_g', (p, b, h) => { p.R(0, 0, b, h, '#23282b'); p.fenster(0.04, 0.04, b - 0.08, h - 0.08, { f: '#5b6164', d: 0.05, fl: 2, glas: ['#3c474c', '#23292c'] }); });
    feld('lw_k', (p, b, h) => p.fenster(0, 0, b, h, { f: '#d9dad6', d: 0.05, glas: ['#454e52', '#272c2f'] }));
    feld('lw_b', (p, b, h) => { p.R(0, 0, b, h, '#f2f2f0'); p.R(0.03, 0.07, b - 0.06, 0.035, '#54595c'); p.R(0.03, 0.105, b - 0.06, 0.008, 'rgba(80,84,86,0.6)'); p.R(b / 2 - 0.06, 0.24, 0.12, 0.05, '#c7cbcc'); });
    feld('lw_h', (p, b, h) => { p.R(0, 0, b, h, '#f1f1ee'); p.glas(0.2, 0.2, b - 0.4, 0.75, '#8f9a9d', '#667175'); p.R(0.2, 1.15, b - 0.4, 0.012, 'rgba(110,114,116,0.55)'); p.R(0.2, h - 0.2, b - 0.4, 0.012, 'rgba(110,114,116,0.55)'); p.R(b - 0.15, 1.0, 0.05, 0.16, '#6b7073'); });
  },
  umbauen(haeuser) {
    const b = finde(haeuser, 'UqtC'); if (!b) return false;
    const nah = (q, p) => q.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 0.06), alle = (...P) => (q) => P.every((p) => nah(q, p)) && q.every((c) => P.some((p) => Math.hypot(c[0] - p[0], c[1] - p[1]) < 0.06));
    const weg = [alle([295.3, -11.3], K0), alle([296.25, -11.81], [295.3, -11.3]), alle(NO, [296.25, -11.81]), alle([296.25, -11.81], NO, [296.77, -13.53]), alle(V1, V0), alle(V1, [284.9, -12.94], V0), alle(K0, V1), alle(K0, [287.37, -13.44]), alle([288.52, -18.08], NW), alle([287.37, -13.44], [287.93, -15.71], [288.52, -18.08]), alle(FNO, NW), alle(NO, NW)];
    begraben(b, (q) => weg.some((f) => f(q))); b.r = []; bereit = true;
    const R = wand(xz(S, -0.04, -7.06), xz(S, 0, 0.75)); b.k = [...prismen(S, 0, 9.05, [0, -0.8], [-2.48, 1.5], [-5.1, -0.8]), ...prismen(R, 0, R.l, [4.55, -0.75], [2.25, 1.5], [0, -0.75])]; return b;
  },
  gelaende(D) {                                                            // unter der Treppe an der Nordseite liegt das Geländemodell höher als die Stufen
    const { x0, z0, nx, hmin, scale } = D.meta.terrain, q = D.q;
    for (let x = 294; x <= 298; x++) for (let z = -19; z <= -15; z++) { const [s, o] = S.lage(x, z); if (s < 5.8 || s > 9.6 || o > -4.6 || o < -7.05) continue; const i = (z - z0) * nx + x - x0, soll = Math.round((stufe(Math.min(9.3, s + 0.35)) - 0.3 - hmin) / scale); if (q[i] > soll) q[i] = soll; }
  },
  hoehe(x, z) {
    if (!bereit || x < 287 || x > 299 || z < -21 || z > -15) return null;
    const [s, o] = S.lage(x, z); return o < -5.05 && o > -6.52 && s > -0.02 && s < 9 ? stufe(s) : null;
  },
  bauen(B) {
    const { K, r } = B, T = teile(B), RUNTER = [0, -1, 0], Hb = B.Hb, L = S.l, G = B.wand(K1, NO), V = B.wand(V0, V1), E = B.wand(V1, K0), N = B.wand(NO, NW), F = B.wand(NW, FNO), P = (s, o, y) => S.E(s, y, o);
    const fe = { tief: 0.2, col: WEISS, bank: BANK, vor: 0.09, rand: RAND, b: 0.07 }, reihe = (m, b, y0, y1, bild) => T.reihe(m, b, y0, y1, bild, fe);
    // ---------- weißer Rauputz: alle Fenster eines Stockwerks auf einer Höhe ----------
    B.mauer('putz', S, [0, L, PU, -0.72], WEISS, [...reihe([1.67, 4.04, 6.48], 1.1, -2.78, G2 - 0.04, ['lw_a', 'lw_m', 'lw_a']), ...reihe([1.65, 4.04, 6.49], 1.14, -5.69, -4.38, ['lw_u', 'lw_t', 'lw_u'])]);
    B.mauer('putz', V, [[0, PU], [V.l, PU], [V.l, -0.78], [V.l / 2, 1.38], [0, -0.78]], WEISS, [...reihe([2.12], 1.1, -2.78, G2 - 0.04, 'lw_a'), ...reihe([2.12], 1.14, -5.69, -4.38, 'lw_u')]); B.mauer('putz', E, [0, E.l, PU, -0.72], WEISS);
    B.mauer('putz', G, [[0, PU], [G.l, PU], [G.l, -0.78], [2.55, 1.38], [0, -0.78]], WEISS, [...reihe([2.59], 1.1, -2.78, G2 - 0.04, 'lw_a'), ...reihe([2.59], 1.14, -5.69, -4.38, 'lw_u'), T.f(2.27, 2.82, -0.36, 0.59, 'lw_o', { ...fe, rand: null })]);
    B.mauer('putz', N, [0, N.l, PU, -0.72], WEISS, [...reihe([4.7, 7.15], 1.1, -2.78, G2 - 0.04, 'lw_a'), ...reihe([4.7, 7.15], 1.14, -5.69, -4.38, 'lw_u')]); B.mauer('bruchstein', N, [0, N.l, -9.4, PU], STEIN, [], { o: -0.03 });
    B.mauer('putz', F, [0, F.l, -7.4, -0.72], WEISS, [...reihe([0.9], 1.1, -2.78, G2 - 0.04, 'lw_a'), T.f(0.42, 1.4, POD, POD + 2.1, 'lw_h', { tief: 0.16, col: WEISS })]);
    for (const X of [S, V, E, G, N, F]) for (const y of [G1, G2]) B.kasten(X, X === E ? 0 : -0.03, X.l + (X === V || X === S || X === G ? 0.03 : 0), y - 0.03, y + 0.03, 0, 0.035, GURT);
    // ---------- Steinsockel, etwas zurück, vorn die abgeschrägte Ecke unter dem Putz ----------
    const e1 = xz(S, 8.2, -0.06), e2 = xz(G, 0.76, -0.06), C = B.wand(e1, e2), roh = { tief: 0.22, col: STEIN };
    B.mauer('bruchstein', S, [-0.02, 8.2, -9.6, PU], STEIN, [T.f(0.52, 1.3, -7.42, -6.8, 'lw_g', roh), T.f(2.2, 3.06, -8.42, -6.76, 'lw_d', { tief: 0.16, col: STEIN })], { o: -0.06 });
    B.mauer('bruchstein', V, [0, V.l - 0.05, -9.4, PU], STEINROT, [T.f(2.12, 2.82, -7.3, -6.82, 'lw_k', { tief: 0.24, col: STEINROT, bank: farbe('#6b665f') })], { o: -0.06 }); B.mauer('bruchstein', E, [0, E.l + 0.06, -9.4, PU], STEINROT, [], { o: -0.06 });
    B.mauer('bruchstein', C, [0, C.l, -9.6, PU], STEIN); B.mauer('bruchstein', G, [0.76, G.l, -9.6, PU], STEIN, [T.f(2.54, 3.32, -7.76, -7.1, 'lw_g', roh)], { o: -0.06 });
    B.platte('putz', [xz(S, 7.6, 0.0), K1, xz(G, 1.3, 0.0), e2, e1], PU, RUNTER, WEISS); for (const X of [S, V, E, G]) B.kasten(X, 0, X.l, PU - 0.02, PU + 0.05, -0.06, 0.015, farbe('#d5d5d3'));
    const roll = (X, a, e, y, c, h = 0.24) => { const n = Math.round((e - a) / 0.09); for (let k = 0; k < n; k++) B.kasten(X, a + (e - a) * k / n + 0.008, a + (e - a) * (k + 1) / n - 0.008, y, y + h, -0.06, -0.03, dunkler(c, 0.72 + ((k * 7) % 5) * 0.07)); };      // Steine hochkant über den Öffnungen
    roll(S, 0.4, 1.42, -6.8, STEIN, 0.22); roll(S, 2.08, 3.18, -6.76, STEIN, 0.19); roll(V, 2.0, 2.94, -6.82, STEINROT, 0.24); roll(G, 2.4, 3.46, -7.1, STEIN);
    const gitter = (X, a, e, y0, y1) => { const c = farbe('#24272a'); for (let k = 0; k < 4; k++) { const s = a + 0.08 + (e - a - 0.16) * k / 3; K.zug([X.E(s, y0 - 0.02, 0.04), X.E(s, y1 + 0.06, 0.04), X.E(s, y1 + 0.13, 0.09), X.E(s - 0.05, y1 + 0.15, 0.12)], 0.013, c, { n: 5 }); } for (const y of [y0 + 0.13, y1 - 0.12]) K.stange(X.E(a - 0.09, y, 0.04), X.E(e + 0.09, y, 0.04), 0.013, c, { n: 5 }); };
    gitter(S, 0.52, 1.3, -7.42, -6.8); gitter(G, 2.54, 3.32, -7.76, -7.1);
    B.kasten(S, 3.24, 3.58, -7.62, -7.22, -0.06, 0.1, farbe('#eeeeec')); B.kasten(S, 3.21, 3.61, -7.23, -7.19, -0.06, 0.14, farbe('#dededb')); B.tafel(S, 'lw_b', 3.24, 3.58, -7.62, -7.22, 0.106);
    // ---------- rotbraune Pfannendächer mit flacher auslaufender Traufe, dunkler Ortgang ----------
    const dach = (...q) => B.schraege('pfanne', q.map((p) => P(...p)), ROT, { unten: farbe('#d9d8d4'), tief: 0.12 }), end = (o) => 9.256 - o * 0.0434, vs = (s) => 1.03 - s * 0.0957;     // Ortgang am Giebel, am vorstehenden Teil
    dach([-0.35, -0.3, KN], [end(-0.3), -0.3, KN], [end(-2.48), -2.48, FI], [-2.3, -2.48, FI]); dach([0, 0.42, TR], [end(0.42), 0.42, TR], [end(-0.3), -0.3, KN], [-0.35, -0.3, KN]);
    dach([end(-4.83), -4.83, KN], [-0.35, -4.78, KN], [-2.3, -2.48, FI], [end(-2.48), -2.48, FI]); dach([end(-5.55), -5.55, TR], [-0.02, -5.5, TR], [-0.35, -4.78, KN], [end(-4.83), -4.83, KN]);
    dach([-0.34, vs(-0.34), KN], [-0.34, -7.36, KN], [-2.25, -7.34, FI], [-2.25, vs(-2.25), FI]); dach([0.38, vs(0.38), TR], [0.38, -7.37, TR], [-0.34, -7.36, KN], [-0.34, vs(-0.34), KN]);
    dach([-4.21, -7.32, KN], [-4.21, vs(-4.21), KN], [-2.25, vs(-2.25), FI], [-2.25, -7.34, FI]); dach([-4.93, -7.31, TR], [-4.93, vs(-4.93), TR], [-4.21, vs(-4.21), KN], [-4.21, -7.32, KN]);
    const first = dunkler(ROT, 0.88); K.stange(P(-2.25, -2.48, FI + 0.03), P(end(-2.48), -2.48, FI + 0.03), 0.095, first, { n: 7 }); K.stange(P(-2.25, vs(-2.25), FI + 0.03), P(-2.25, -7.34, FI + 0.03), 0.095, first, { n: 7 });
    const ort = (pp, c = SCHIEFER) => { for (let i = 0; i + 1 < pp.length; i++) { const [a, b] = [pp[i], pp[i + 1]].map(([s, o, y]) => P(s, o, y - 0.09)); K.balken(a, b, 0.06, 0.27, c); } };
    ort([[end(0.42), 0.42, TR], [end(-0.3), -0.3, KN], [end(-2.48), -2.48, FI + 0.02], [end(-4.83), -4.83, KN], [end(-5.55), -5.55, TR]]);
    ort([[-4.93, vs(-4.93), TR], [-4.21, vs(-4.21), KN], [-2.25, vs(-2.25), FI + 0.02], [-0.34, vs(-0.34), KN], [0.38, vs(0.38), TR]]); ort([[-4.93, -7.31, TR], [-4.21, -7.32, KN], [-2.25, -7.34, FI + 0.02], [-0.34, -7.36, KN], [0.38, -7.37, TR]]);
    // weißer Traufkasten in zwei Stufen, dunkle Rinne
    const W = B.wand([284.66, -21.26], [282.67, -13.42]); for (const [X, a, e] of [[S, 0, L + 0.24], [N, -0.26, N.l], [F, 0, F.l + 0.26], [E, -0.26, E.l], [W, -0.26, W.l + 0.26]]) { B.kasten(X, a, e, TR - 0.32, TR - 0.16, 0, 0.16, WEISS); B.kasten(X, a, e, TR - 0.17, TR - 0.03, 0, 0.38, farbe('#f3f2ef')); }
    B.rinne(P(0.45, 0.5, TR + 0.01), P(end(0.5), 0.5, TR + 0.01), 0.075, ZINK); B.rinne(P(end(-5.6), -5.63, TR + 0.01), P(0.45, -5.58, TR + 0.01), 0.075, ZINK); B.rinne(P(0.46, vs(0.46), TR + 0.01), P(0.46, 0.5, TR + 0.01), 0.075, ZINK); B.rinne(P(0.46, -5.58, TR + 0.01), P(0.46, -7.37, TR + 0.01), 0.075, ZINK); B.rinne(P(-5.01, -7.31, TR + 0.01), P(-5.01, vs(-5.01), TR + 0.01), 0.075, ZINK);
    // zwei Fallrohre am vorstehenden Teil, unten in den Sockel gekröpft; eins hinten am Anbau
    const rohr = (X, s, oben) => B.rohr([...oben, X.E(s, -1.75, 0.1), X.E(s, PU + 0.12, 0.1), X.E(s, PU - 0.12, 0.02), X.E(s, -8.3, 0.02)], 0.052, ZINK, X.n);
    rohr(V, V.l - 0.32, [P(0.46, 0.9, TR - 0.03), P(0.4, 0.86, TR - 0.2)]); rohr(V, 0.14, [P(-5.01, vs(-5.01) - 0.1, TR - 0.03), P(-4.95, vs(-4.95) - 0.12, TR - 0.22)]); B.rohr([F.E(F.l - 0.2, TR - 0.03, 0.5), F.E(F.l - 0.2, TR - 0.25, 0.42), F.E(F.l - 0.2, -1.75, 0.09), F.E(F.l - 0.2, -7, 0.09)], 0.05, ZINK, F.n);
    { const q = P(6.1, -2.48, 0), A = farbe('#8c9296'); K.stange([q[0], FI, q[2]], [q[0], FI + 1.05, q[2]], 0.018, A, { n: 5 }); K.stange([q[0] - 0.55, FI + 0.95, q[2] - 0.2], [q[0] + 0.55, FI + 0.95, q[2] + 0.2], 0.01, A, { n: 4 }); for (let k = -4; k <= 4; k++) { const x = q[0] + k * 0.13, z = q[2] + k * 0.047; K.stange([x + 0.12, FI + 0.95, z - 0.3], [x - 0.12, FI + 0.95, z + 0.3], 0.006, A, { n: 3 }); } }

    // ======================= am Lindenweg: Mäuerchen, Tonnen, Büsche =======================
    const g = (s, o) => Hb(...xz(S, s, o)), w = Math.atan2(S.n[2], S.n[0]), M = farbe('#a39a8b');
    B.boden('verbund', [[-4.6, 1.2], [-4.6, 1.95], [0, 1.35], [8.6, 1.3], [9.3, 0.9], [8.6, 0.75], [0, 0.75]].map(([s, o]) => xz(S, s, o)), { col: farbe('#96918a') });
    T.mauer(xz(S, -0.05, 0.82), xz(S, 2.0, 0.82), 0.16, -8.9, g(1, 0.8) + 0.27, 'bruchstein', M); T.mauer(xz(S, 1.95, 0.84), xz(S, 1.95, -0.04), 0.2, -8.9, g(1.95, 0.5) + 0.36, 'bruchstein', M); { const p = xz(S, 1.98, 0.95); K.box(p[0], g(1.98, 0.95) - 0.05, p[1], 0.2, 0.36, 0.17, S.t[0], S.t[2], farbe('#d3cdc0')); }
    for (const [s, d] of [[0.42, '#8a4f33'], [1.0, '#35393c'], [1.57, '#35393c']]) tonne(B, ...xz(S, s, 0.4), w, d);
    B.stufe([[2.06, -0.05], [3.12, -0.05], [3.12, 0.95], [2.06, 0.95]].map(([s, o]) => xz(S, s, o)), -8.41, -8.9, farbe('#8f887c'), { oben: farbe('#b0a694') });
    for (const [s, o, b] of [[3.35, 1.0, 0.42], [3.95, 1.12, 0.5], [7.5, 1.05, 0.4]]) { const p = xz(S, s, o); K.box(p[0], g(s, o) - 0.06, p[1], b, 0.2, 0.22, S.t[0], S.t[2], farbe('#a79f92')); }
    const busch = (X, s, o, h, a, c, d, f, m = {}) => { const p = xz(X, s, o); B.strauch(p[0], Hb(...p) + h, p[1], a, c, d, f, { g: 0.13, dichte: 34, unten: -1, ...m }); };
    busch(V, 3.35, 0.36, 0.5, 0.62, 0.55, 0.36, '#c9d1ae', { g: 0.1 }); busch(V, 3.6, 0.42, 0.2, 0.34, 0.26, 0.26, '#5f9a35', { g: 0.1 }); busch(V, 0.45, 0.3, 0.12, 0.3, 0.2, 0.24, '#7fa548', { g: 0.1 });
    busch(S, 3.55, 0.5, 0.42, 0.5, 0.46, 0.4, '#a8744a', { g: 0.09, dichte: 46 }); busch(S, 4.15, 0.72, 0.36, 0.48, 0.42, 0.42, '#5a8f3c', { g: 0.2, dichte: 26 }); busch(S, 5.3, 0.66, 0.5, 0.95, 0.56, 0.56, '#76a63a', { g: 0.12, dichte: 40 }); busch(S, 6.6, 0.7, 0.44, 0.95, 0.5, 0.56, '#6d9d36', { g: 0.12, dichte: 40 });
    { const p = xz(S, 8.25, 0.2), q = xz(G, 0.35, 0.05), y = Hb(...p); B.strauch(p[0], y + 1.0, p[1], 0.95, 1.12, 0.28, '#7fae45', { g: 0.15, dichte: 30, unten: -1 }); B.strauch(q[0], y + 0.95, q[1], 0.34, 1.1, 0.5, '#74a43f', { g: 0.15, dichte: 30, unten: -1 }); }
    // ======================= Treppe an der Giebelseite, Podest bis zur Haustür, Flieder =======================
    const X = B.wand(xz(S, 6.6, -5.24), xz(S, 6.6, -6.5)); T.stufen(X, 0, X.l, POD, 8, { h: 0.2, t: 0.3, pod: 0.3, col: farbe('#7d776c'), oben: farbe('#9c958a'), unten: -8.9 });
    B.stufe([[-0.02, -5.08], [6.6, -5.22], [6.6, -6.5], [-0.02, -6.5]].map(([s, o]) => xz(S, s, o)), POD, -8.2, farbe('#8b857a'), { oben: farbe('#a9a297') });
    T.mauer(xz(S, 5.9, -6.62), xz(S, 7.7, -6.62), 0.22, -8.9, POD + 0.12, 'bruchstein', STEIN); T.mauer(xz(S, 7.7, -6.62), xz(S, 9.1, -6.62), 0.22, -8.9, POD - 0.6, 'bruchstein', STEIN);
    B.gelaender([P(6.5, -5.36, POD), P(8.98, -5.36, POD - 1.6)], 0.92, farbe('#a4abad'), { stab: 0, pfosten: 1.2, rad: 0.024 });
    { const q = xz(S, 8.1, -7.35), f = xz(S, 5.9, -7.6), y = Hb(...f); B.strauch(q[0], -7.15, q[1], 1.15, 1.0, 0.75, '#98a582', { g: 0.13, dichte: 36, unten: -1 }); B.strauch(q[0], -7.1, q[1], 1.18, 1.0, 0.78, '#eef0e4', { g: 0.05, dichte: 9, kern: false, unten: -0.8 });
      for (const [a, c] of [[-0.15, 0.1], [0.12, -0.1], [0.02, 0.16]]) K.zug([[f[0] + a * 0.4, y - 0.2, f[1] + c * 0.4], [f[0] + a, y + 1.0, f[1] + c], [f[0] + a * 3, y + 1.9, f[1] + c * 3]], 0.045, farbe('#6f6353'), { n: 6 });
      B.strauch(f[0], y + 1.85, f[1], 1.25, 0.95, 1.0, '#7ba445', { g: 0.15, dichte: 36 }); B.strauch(f[0], y + 1.95, f[1], 1.27, 0.95, 1.02, '#8d5aa0', { g: 0.1, dichte: 7, kern: false, unten: -0.4 }); }
    void r;
  },
};

// ======================= drei weiße Garagen neben dem Haus =======================
const GA = wand([274.21, -14.88], [282.67, -13.42]), GO = -5.42, ST = -5.76, TI = -0.75;
export const garagen = {
  name: 'Garagen am Lindenweg', felder: { lw_e: [2.4, 2.15, 60] },
  malen(feld) { feld('lw_e', (p, b, h) => { p.G(0, 0, b, h, '#f1f1ef', '#e3e3e0'); for (let x = 0.12; x < b; x += 0.12) p.R(x, 0.04, 0.012, h - 0.08, 'rgba(120,124,126,0.32)'); p.R(0, 0, b, 0.05, '#e9e9e6'); p.R(b / 2 - 0.05, h * 0.55, 0.1, 0.03, '#5b6063'); }); },
  umbauen(haeuser) { const b = finde(haeuser, 'Uqc9'); if (!b) return false; linieWeg(b, [274.21, -14.88], [282.67, -13.42]); b.k = [[-5.42, ...[xz(GA, 0, TI), xz(GA, GA.l, TI), [284.2, -19.47], [275.47, -21.14]].flat()]]; return b; },
  bauen(B) {
    const { K } = B, T = teile(B), L = GA.l, U = -8.7, RUNTER = [0, -1, 0], P = [[0, 0.24], [2.75, 2.99], [5.55, 5.79], [L - 0.2, L]];
    B.mauer('putz', GA, [0, L, ST, GO], WEISS); K.quad(GA.E(0, ST, 0), GA.E(L, ST, 0), GA.E(L, ST, TI), GA.E(0, ST, TI), RUNTER, farbe('#d9d9d6'));
    for (const [a, e] of P) { B.kasten(GA, a, e, U, ST, TI, 0, WEISS); K._ring([[a, TI], [e, TI], [e, 0], [a, 0]].map(([s, o]) => xz(GA, s, o)), U, ST, 1); } K._ring([[0, TI], [L, TI], [L, 0], [0, 0]].map(([s, o]) => xz(GA, s, o)), ST, GO, 1);
    B.mauer('putz', GA, [0, L, U, ST], WEISS, [0, 1, 2].map((i) => T.f(P[i][1] + 0.06, P[i + 1][0] - 0.06, -8.12, ST - 0.12, 'lw_e', { tief: 0.05, col: WEISS })), { o: TI });
    const KANTE = farbe('#55585a'), Q = B.wand([275.47, -21.14], [274.21, -14.88]); B.kasten(GA, -0.16, L, GO, GO + 0.13, -0.5, 0.16, KANTE); B.kasten(Q, 0, Q.l + 0.16, GO, GO + 0.13, -0.3, 0.16, KANTE);
    B.boden('beton', [[0, TI + 0.05], [L, TI + 0.05], [L, 0.95], [0, 0.95]].map(([s, o]) => xz(GA, s, o)), { col: farbe('#c0ae93') });
  },
};
