/**
 * Hauptstraße 61, das weiße Haus mit dem steilen braunen Dach und der breiten Gaube, nach Svens Street-View-Bildern vom 24.12.2026 (von vorn, vom
 * Parkplatz der 63 und von der 59 aus). Straßenseite, beide Giebel, Dach, Terrasse mit Treppe, Balkon, Hecke. Die Rückseite bleibt aus dem
 * amtlichen Modell. Die Straße liegt im Süden, links = Westen.
 */
import { farbe, dunkler, wandWeg, wand, prismen } from './much-hausbau.js?v=5';

const ID = 'DENW46AL1000UrMR', A = [-61.72, -68.78], E = [-49.95, -67.74], NO = [-49.11, -77.5], W0 = wand(A, E), L = W0.l;
const VORN = [0.7, 14.37], FIRST = [-4.9, 19.66], HINTEN = [-10.5, 14.37], roof = (o) => VORN[1] + (VORN[0] - o) * (FIRST[1] - VORN[1]) / (VORN[0] - FIRST[0]);
const P2 = (s, o) => { const p = W0.E(s, 0, o); return [p[0], p[2]]; };
const G0 = wand(E, NO), PODEST = 10.97, KANTE = 1.5;                         // Ostgiebel, links = Süden; Terrasse 1,5 m davor
const TREPPE = Array.from({ length: 7 }, (_, i) => [PODEST - 0.172 * (i + 1), -0.2 - 0.29 * i, -0.2 - 0.29 * (i + 1)]);      // Höhe, hinten, vorn (Meter ab Hausecke nach Süden)
let bereit = false;

const felder = { h61_zu: [2.2, 1.3, 90], h61_f: [2.2, 1.3, 90], h61_g1: [2.1, 1.08, 90], h61_g2: [2.1, 1.08, 90], h61_n: [0.24, 0.17, 150], h61_gl: [1.65, 2.05, 80], h61_gk: [0.9, 1.35, 90], h61_gu: [1.58, 1.8, 80], h61_t: [1.08, 1.8, 100], h61_w: [2.0, 1.55, 80], h61_r: [2.3, 1.3, 70], h61_bt: [1.9, 2.05, 80] };
const malen = (feld) => {
  const W = '#e9e8e4', rollo = (p, x, y, b, h, f = '#d5d4cf') => { for (let k = y; k < y + h; k += 0.05) { p.R(x, k, b, 0.05, f); p.R(x, k + 0.04, b, 0.01, 'rgba(80,78,72,0.45)'); } };
  const steine = (p, b, h, nx, ny) => { p.R(0, 0, b, h, '#dcdcd6'); const w = b / nx, v = h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const d = p.r(); p.G(i * w + 0.012, j * v + 0.012, w - 0.024, v - 0.024, d < 0.5 ? '#8c8f88' : '#7a7d78', d < 0.3 ? '#4e514d' : '#646863'); p.R(i * w + 0.03, j * v + 0.03, w * 0.35, 0.02, 'rgba(230,236,236,0.45)'); } };
  feld('h61_zu', (p, b, h) => { p.R(0, 0, b, h, '#bdbcb6'); rollo(p, 0.07, 0, b - 0.14, h - 0.03); });
  feld('h61_f', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.075, fl: 2, mitte: 0.11, glas: ['#59646b', '#23292c'] }); p.R(b / 2 + 0.1, 0.1, 0.75, h - 0.2, 'rgba(214,220,222,0.5)'); for (let k = 0; k < 9; k++) p.R(b / 2 + 0.12 + k * 0.08, 0.1, 0.03, h - 0.2, 'rgba(120,130,134,0.35)'); p.V([[0.1, 0.55], [0.6, 0.4], [0.95, h - 0.1], [0.1, h - 0.1]], 'rgba(220,226,230,0.35)'); });
  feld('h61_g1', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.07, fl: 2, glas: ['#4d575c', '#262c2f'] }); rollo(p, 0.07, 0, b - 0.14, 0.26, '#e4e3de'); });
  feld('h61_g2', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.07, fl: 2, glas: ['#5b666b', '#2a3033'] }); for (let k = 0; k < 6; k++) p.R(b * 0.68 + k * 0.07, 0.1, 0.05, h - 0.2, 'rgba(196,182,160,0.7)'); });
  feld('h61_n', (p, b, h) => { p.leer(0, 0, b, h); p.T('61', b / 2, h / 2, 0.13, 0.19, '#3a3937'); });
  feld('h61_gl', (p, b, h) => steine(p, b, h, 7, 9)); feld('h61_gu', (p, b, h) => steine(p, b, h, 7, 8));
  feld('h61_gk', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.08, glas: ['#5a646a', '#2a3033'], stoff: 'halb' }); rollo(p, 0.06, 0, b - 0.12, 0.42, '#dedcd6'); });
  feld('h61_t', (p, b, h) => { p.R(0, 0, b, h, W); p.R(0.1, 0.05, 0.012, h, 'rgba(80,78,72,0.5)'); p.R(b - 0.11, 0.05, 0.012, h, 'rgba(80,78,72,0.5)'); for (const x of [0.27, 0.5, 0.73]) { p.glas(x, 0.2, 0.09, 0.5, '#4b5458', '#2c3235'); p.glas(x, 0.8, 0.09, 0.75, '#4b5458', '#2c3235'); } p.R(0.17, 0.95, 0.03, 0.25, '#77797a'); });
  feld('h61_w', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.075, fl: 2, glas: ['#50595e', '#262c2f'] }); p.R(0.09, 0.09, 0.32, h - 0.18, 'rgba(214,216,212,0.7)'); p.R(b - 0.42, 0.09, 0.32, h - 0.18, 'rgba(214,216,212,0.7)'); rollo(p, 0, 0, b, 0.16, '#e6e5e0'); });
  feld('h61_r', (p, b, h) => { p.R(0, 0, b, h, '#bdbcb6'); rollo(p, 0.07, 0, b - 0.14, h, '#d9d8d2'); });
  feld('h61_bt', (p, b, h) => { p.R(0, 0, b, h, W); rollo(p, 0.06, 0.02, b - 0.12, h, '#dcdbd6'); });
};

export default {
  name: 'Hauptstraße 61', felder, malen,
  umbauen(haeuser, gauben) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false; const N = [-59.7, -78.11], M = [-60.49, -68.99];
    for (const [p, q] of [[A, [-61.69, -69.1]], [[-61.69, -69.1], M], [M, N], [N, [-60.9, -78.21]], [[-60.9, -78.21], [-60.87, -78.53]], [E, NO], [E, A]]) wandWeg(b, p, q, 5.2);
    b.r = []; b.k = [[14.9, ...M, ...E, ...NO, ...N], [14.9, ...A, ...P2(1.25, 0), ...P2(1.25, -0.32), ...P2(0, -0.32)], [14.9, ...P2(0, -9.47), ...P2(1.25, -9.47), ...P2(1.25, -9.79), ...P2(0, -9.79)], ...prismen(W0, -0.7, L + 0.7, VORN, FIRST, HINTEN, 5),
      [17.1, ...P2(3.1, -0.3), ...P2(10.45, -0.3), ...P2(10.45, -2.3), ...P2(3.1, -2.3)], [PODEST - 0.06, ...[[-0.2, 0], [-0.2, KANTE], [6.9, KANTE], [6.9, 0]].flatMap(([s, o]) => { const p = G0.E(s, 0, o); return [p[0], p[2]]; })]];
    if (gauben?.haus?.[ID]) delete gauben.haus[ID];
    bereit = true; return b;
  },
  hoehe(x, z) {
    if (!bereit || x < -50.5 || x > -47 || z < -75 || z > -64.8) return null;
    const [s, o] = G0.lage(x, z); if (o < 0.05 || o > KANTE + 0.02) return null; if (s > -0.2 && s < 6.9) return PODEST;
    for (const [y, a, e] of TREPPE) if (s <= a && s > e) return y;
    return null;
  },
  bauen(B) {
    const { K, S, AUF, RUNTER } = B, WEISS = farbe('#e9e7e1'), BRAUN = farbe('#6b4a36'), ZIEGEL = farbe('#a89a8c'), HOLZ = farbe('#4b3a30'), BLECH = farbe('#a4abad'), LATTE = farbe('#7d4d34'), DUNKEL = farbe('#5f4236'), STAHL = farbe('#34373a');
    const W = B.wand(A, E), rahmen = { b: 0.05, v: 0.02, col: BRAUN };
    // ======================= Straßenseite =======================
    B.mauer('putz', W, [0, L, 9.0, 14.8], WEISS, [{ q: [3.15, 5.35, 12.12, 13.42], bild: 'h61_zu', tief: 0.13, col: BRAUN, fasche: rahmen }, { q: [8.05, 10.25, 12.12, 13.42], bild: 'h61_f', tief: 0.13, col: BRAUN, fasche: rahmen }]); B.tafel(W, 'h61_n', 11.33, 11.57, 13.17, 13.34, 0.02);
    // Flügelwände am Westgiebel, dazwischen der Balkon
    const V = B.wand([-59.7, -78.11], [-60.49, -68.99]), wl = (a, b) => B.wand(P2(...a), P2(...b));
    for (const [a, b] of [[[0, -0.32], [0, 0]], [[1.25, -0.32], [0, -0.32]], [[0, -9.79], [0, -9.47]], [[0, -9.47], [1.25, -9.47]]]) { const w = wl(a, b); B.mauer('putz', w, [0, w.l, 9.0, 14.8], WEISS); }
    { const M = V.l / 2, y = (s) => 14.95 + (4.9 - Math.abs(s - M) - 0.32) * 0.945; B.mauer('putz', V, [[0, 9], [V.l, 9], [V.l, y(V.l)], [M, y(M)], [0, y(0)]], WEISS, [
      { q: [2.27, 4.27, 14.3, 15.86], bild: 'h61_w', tief: 0.1, col: WEISS }, { q: [5.37, 7.27, 13.78, 15.84], bild: 'h61_bt', tief: 0.1, col: WEISS }, { q: [1.55, 3.85, 11.8, 13.1], bild: 'h61_r', tief: 0.1, col: WEISS }, { q: [6.0, 7.9, 11.05, 13.1], bild: 'h61_bt', tief: 0.1, col: WEISS }]); }
    { const p = [V.E(0, 0, 0), V.E(V.l, 0, 0), V.E(V.l, 0, 1.28), V.E(0, 0, 1.28)].map((q) => [q[0], q[2]]); B.platte('beton', p, 13.74, AUF, farbe('#b5b2aa')); B.platte('K', p, 13.46, RUNTER, farbe('#d9d7d0')); const R = B.wand(P2(-0.02, -9.47), P2(-0.02, -0.32)); B.kasten(R, 0, R.l, 13.46, 13.76, -0.03, 0.02, WEISS);
      for (const [y0, y1] of [[13.83, 14.06], [14.1, 14.33], [14.37, 14.6]]) B.kasten(R, 0, R.l, y0, y1, 0, 0.03, DUNKEL); B.kasten(R, 0, R.l, 14.6, 14.65, -0.05, 0.06, DUNKEL); K.hindLinie(R.E(0, 13.7), R.E(R.l, 13.7), 0.08, 13.4, 14.65, 0.9);
      const blumen = ['#d8558f', '#e8b83c', '#c9476f', '#9a6fd0', '#e07aa8', '#d9d2e6']; for (let i = 0; i < 6; i++) { const s = 0.9 + i * 1.45; B.kasten(R, s - 0.45, s + 0.45, 14.6, 14.74, 0.03, 0.2, farbe('#5b4a3c')); const c = R.E(s, 14.84, 0.12); B.strauch(c[0], c[1], c[2], 0.12, 0.13, 0.42, '#7aa34e', { g: 0.13, dichte: 60, unten: -1.1, kern: false }); B.strauch(c[0], c[1] + 0.06, c[2], 0.13, 0.12, 0.42, blumen[i], { g: 0.1, dichte: 60, unten: -0.6, kern: false }); } }
    { const a = V.E(3.7, 15.98, 0.02), b = V.E(7.9, 15.98, 0.02), c = V.E(7.9, 15.72, 0.85), d = V.E(3.7, 15.72, 0.85); K.beidseitig([a, b, c, d], [V.n[0] * 0.3, 0.95, V.n[2] * 0.3], farbe('#d8d3c6'), farbe('#b9b4a8')); K.beidseitig([d, c, V.E(7.9, 15.56, 0.86), V.E(3.7, 15.56, 0.86)], V.n, farbe('#e2ddd0')); }
    for (const s of [0.55, 3.45 + 1.0]) K.stange(V.E(s, 12.95, 0), V.E(s, 12.95, 0.16), 0.1, farbe('#cfd2d2'), { n: 10 });

    // ======================= Dach mit breiter Gaube =======================
    B.satteldach(W, { s0: -0.72, s1: L + 0.72, vorn: VORN, first: FIRST, hinten: HINTEN, col: ZIEGEL, unten: HOLZ, ort: [HOLZ, HOLZ], brett: 0.24, rinnen: BLECH });
    for (const [s, o] of [[-0.3, 0.1], [-0.3, -3.3], [-0.3, -6.5], [-0.3, -9.9], [L + 0.3, 0.1], [L + 0.3, -3.3], [L + 0.3, -6.5], [L + 0.3, -9.9]]) { const y = (o > FIRST[0] ? roof(o) : roof(2 * FIRST[0] - o)) - 0.2; B.kasten(W, s - 0.35, s + 0.35, y - 0.12, y + 0.06, o - 0.07, o + 0.07, DUNKEL); }
    const D0 = 3.1, D1 = 10.45, DO = -0.45, DY = 17.0, DB = VORN[0] - (DY + 0.12 - VORN[1]) * (VORN[0] - FIRST[0]) / (FIRST[1] - VORN[1]), PLATTE = farbe('#7d6c61');
    B.mauer('bretter', W, [D0, D1, 15.2, DY], PLATTE, [{ q: [3.24, 5.34, 15.44, 16.52], bild: 'h61_g1', tief: 0.08, col: farbe('#e4e3de') }, { q: [8.2, 10.3, 15.44, 16.52], bild: 'h61_g2', tief: 0.08, col: farbe('#e4e3de') }], { o: DO });
    for (const [s, d] of [[D0, -1], [D1, 1]]) { const w = d < 0 ? wl([s, DB - 0.1], [s, DO]) : wl([s, DO], [s, DB - 0.1]), y = (q) => (d < 0 ? [w.l - q, roof(DO - q) - 0.05] : [q, roof(DO - q) - 0.05]); B.mauer('bretter', w, [y(0), y(w.l), [d < 0 ? 0 : w.l, DY], [d < 0 ? w.l : 0, DY]], PLATTE); }
    { const Q = (s, y, o) => W.E(s, y, o), a = D0 - 0.12, e = D1 + 0.12, v = DO + 0.22; K.quad(Q(a, DY + 0.12, v), Q(e, DY + 0.12, v), Q(e, DY + 0.14, DB - 0.05), Q(a, DY + 0.14, DB - 0.05), AUF, farbe('#aeb3b3')); K.quad(Q(a, DY - 0.03, v), Q(e, DY - 0.03, v), Q(e, DY - 0.03, DB), Q(a, DY - 0.03, DB), RUNTER, farbe('#8b8f90')); B.kasten(W, a - 0.02, e + 0.02, DY - 0.04, DY + 0.13, v - 0.02, v + 0.02, BLECH); for (const s of [a, e]) K.balken(Q(s, DY + 0.045, v), Q(s, DY + 0.045, DB - 0.05), 0.04, 0.17, BLECH); }
    const dach = (s, o) => W.E(s, o > FIRST[0] ? roof(o) : roof(2 * FIRST[0] - o), o), hell = farbe('#aeb8bd'); B.dachfenster([dach(8.8, -2.9), dach(9.85, -2.9), dach(9.85, -3.85), dach(8.8, -3.85)], farbe('#8f9698'), hell);
    for (const [s, o] of [[6.9, -8.7], [9.05, -8.7], [6.9, -5.9], [3.0, -5.9]]) B.dachfenster([dach(s + 1.0, o - 0.45), dach(s, o - 0.45), dach(s, o + 0.45), dach(s + 1.0, o + 0.45)], farbe('#8f9698'), hell);

    // ======================= Ostgiebel mit Glasbausteinen, Haustür und Terrasse =======================
    const G = B.wand(E, NO), M = G.l / 2;
    B.mauer('putz', G, [[0, 8.4], [G.l, 8.4], [G.l, 14.95], [M, 19.55], [0, 14.95]], WEISS, [{ q: [3.88, 5.53, 13.68, 15.73], bild: 'h61_gl', tief: 0.1, col: farbe('#a86f3e') }, { q: [5.99, 6.89, 14.38, 15.73], bild: 'h61_gk', tief: 0.13, col: farbe('#a86f3e') }, { q: [3.88, 5.46, 11.12, 12.92], bild: 'h61_gu', tief: 0.08, col: WEISS },
      { q: [5.46, 6.54, 11.12, 12.92], bild: 'h61_t', tief: 0.12, col: WEISS, boden: farbe('#8d8b85') }, { q: [6.8, 7.7, 11.6, 12.95], bild: 'h61_gk', tief: 0.13, col: farbe('#a86f3e') }]);
    B.kasten(G, 3.12, 3.98, 11.92, 12.28, 0, 0.22, farbe('#e3e2de')); { const p = G.E(0.66, 12.98, 0.2); K.stange(G.E(0.66, 12.86, 0), G.E(0.66, 12.86, 0.2), 0.02, STAHL, { n: 5 }); K.stange([p[0], 12.84, p[2]], [p[0], 12.9, p[2]], 0.05, STAHL, { n: 8 }); K.stange([p[0], 12.9, p[2]], [p[0], 13.02, p[2]], 0.08, farbe('#e9e6dc'), { n: 10, r1: 0.13 }); K.stange([p[0], 13.02, p[2]], [p[0], 13.13, p[2]], 0.13, farbe('#e9e6dc'), { n: 10, r1: 0.05 }); }
    { const q = (s, o) => { const p = G.E(s, 0, o); return [p[0], p[2]]; }, F = B.wand(q(-0.2, KANTE), q(6.9, KANTE)); B.platte('beton', [q(-0.2, 0), q(6.9, 0), q(6.9, KANTE), q(-0.2, KANTE)], PODEST, AUF, farbe('#a9a59b'), true); B.platte('K', [q(-0.2, 0), q(6.9, 0), q(6.9, KANTE), q(-0.2, KANTE)], PODEST - 0.2, RUNTER, farbe('#8d8a83'));
      B.mauer('putz', F, [[0, 8.6], [3.6, 8.6], [3.6, 10.62], [F.l, 10.72], [F.l, PODEST + 0.01], [0, PODEST + 0.01]], WEISS); B.kasten(F, 0, 3.6, 8.6, 9.42, 0, 0.012, farbe('#2b2c2d')); B.kasten(F, 3.42, 3.6, 8.6, 10.7, -0.2, 0, WEISS); B.kasten(F, F.l - 0.14, F.l, 8.4, 10.75, -0.14, 0, WEISS); B.kasten(F, -0.02, F.l + 0.02, PODEST - 0.03, PODEST + 0.03, -0.05, 0.05, farbe('#6b4636'));
      { const R = B.wand(q(6.9, KANTE), q(6.9, 0)); B.kasten(R, 0, R.l, PODEST - 0.2, PODEST, -0.02, 0.02, WEISS); }
      // Treppe zur Straße, gestufte Wange
      let v = 0; for (const [y, a, e] of TREPPE) { B.stufe([q(a, 0.1), q(a, KANTE - 0.05), q(e, KANTE - 0.05), q(e, 0.1)], y, 8.8, farbe('#b2aea4'), { stoff: 'beton', oben: farbe('#c2beb4') }); const w = B.wand(q(e, KANTE), q(a, KANTE)); B.mauer('putz', w, [0, w.l, 8.6, y + 0.1], WEISS); K.quad(G.E(e, y + 0.1, KANTE - 0.12), G.E(a, y + 0.1, KANTE - 0.12), G.E(a, y + 0.1, KANTE), G.E(e, y + 0.1, KANTE), AUF, WEISS); K.quad(G.E(e, 8.8, KANTE - 0.12), G.E(e, y + 0.1, KANTE - 0.12), G.E(e, y + 0.1, KANTE), G.E(e, 8.8, KANTE), B.neg(G.t), WEISS); v = e; }
      // Geländer aus braunen Brettern: außen an Terrasse und Treppe, innen nur an der Treppe
      const bretter = (p, r, col) => { const a = G.E(...p), b = G.E(...r), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / 1.6)); for (const h of [0.2, 0.47, 0.72]) K.balken([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.035, 0.18, col); K.stange([a[0], a[1] + 0.86, a[2]], [b[0], b[1] + 0.86, b[2]], 0.026, STAHL, { n: 6 }); for (let i = 0; i <= n; i++) { const m = a.map((w, k) => w + (b[k] - w) * i / n); K.balken([m[0], m[1] - 0.05, m[2]], [m[0], m[1] + 0.86, m[2]], 0.045, 0.045, STAHL); } K.hindLinie(a, b, 0.08, Math.min(a[1], b[1]) - 0.2, Math.max(a[1], b[1]) + 0.9, 0.7); };
      bretter([-0.2, PODEST, KANTE + 0.05], [6.88, PODEST, KANTE + 0.05], LATTE); bretter([6.9, PODEST, KANTE], [6.9, PODEST, 0.05], LATTE); const u = TREPPE.at(-1); bretter([u[2], u[0] + 0.12, KANTE + 0.02], [-0.2, PODEST, KANTE + 0.02], DUNKEL); bretter([u[2], u[0] + 0.12, 0.06], [-0.2, PODEST, 0.06], DUNKEL); }

    // ======================= Hecke an der Straße =======================
    { const a = [-60.55, -64.95], b = [-50.2, -63.25], X = (t) => a[0] + (b[0] - a[0]) * t, Z = (t) => a[1] + (b[1] - a[1]) * t, y = (t) => B.Hb(X(t), Z(t)); B.hecke(a, b, 1.05, (t) => y(t) - 0.1, (t, w) => 11.92 - t * 0.35 + 0.03 * Math.sin(t * 31 + w * 2), '#66953f', { g: 0.24, dichte: 24 }); }
  },
};
