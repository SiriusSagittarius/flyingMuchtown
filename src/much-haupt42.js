/**
 * Hauptstraße 42: Lebenshilfe Rhein Sieg, nach Svens Street-View-Bild vom 25.12.2026 (links daneben Nr. 40, rechts die Reihe 44/46). Straßenseite mit
 * Blecherker, Raffstore, Schaufenster, Wandscheibe und Eingang „42“, Stehfalzdach, dazu die gepflasterten Stellplätze davor. Der Schiefer am Giebel der
 * Nr. 44 über diesem Dach steht auch hier. Rückseite und hinteres Dach bleiben das amtliche Modell.
 * Wandrahmen N (Straßenseite, von außen gesehen von links nach rechts, also von Osten nach Westen), o = Meter vor der Wand.
 */
import { farbe, dunkler, wand, finde, xz, begraben, ohneGaube, teile } from './much-strasse.js?v=3';
import { garten } from './much-garten.js?v=3';

const N = wand([130.85, -36.25], [121.33, -36.68]), linie = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, b] = [T[i - 1], T[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; };
/** Höhe der Stellplätze über x: fällt nach Osten */
const PF = (x) => linie([[122, 1.13], [125, 1.03], [128, 0.9], [131.3, 0.76]], x), RAND = -42.02;
const PUTZ = farbe('#e6e6e4'), BLECH = farbe('#5a6066'), DUNKEL = farbe('#3f4449'), ZINK = farbe('#949a9d'), DACH = farbe('#8f9699'), SCHIEFER = farbe('#a8b2c0'), SOCKEL = farbe('#8b8f91');
/** Dach: Traufe [o, y], oben [o, y]; Erker: s0, s1, Oberkante */
const TR = [0.42, 7.7], DO = [-3.3, 11.22], DY = (o) => TR[1] + (DO[1] - TR[1]) * (TR[0] - o) / (TR[0] - DO[0]), DOZ = (y) => TR[0] - (y - TR[1]) * (TR[0] - DO[0]) / (DO[1] - TR[1]), E0 = 1.73, E1 = 6.2, EY = 10.52;
let bereit = false;

export default {
  name: 'Hauptstraße 42', mitte: true,
  felder: { h42_gf: [4.34, 2.32, 120], h42_wb: [4.16, 2.1, 100], h42_ra: [4.38, 2.16, 90], h42_wr: [1.4, 3.05, 90], h42_t: [1.44, 1.9, 100], h42_hv: [0.42, 0.42, 130], h42_rs: [0.4, 0.3, 130] },
  malen(feld) {
    const RA = '#4b5056', RD = '#33373b';
    feld('h42_gf', (p, b, h) => {                                          // Schaufenster mit Tür rechts
      p.R(0, 0, b, h, RD); p.R(0.03, 0.05, b - 0.06, h, RA); const feldglas = (x, w, ...f) => p.G(x, 0.1, w, h - 0.14, ...f);
      feldglas(0.08, 0.88, '#2b312e', '#4a504b', '#3a403c', '#5d6460'); for (const [x, y, w, t, f] of [[0.1, 0.12, 0.84, 0.5, 'rgba(88,82,66,0.5)'], [0.36, 0.14, 0.05, 1.2, 'rgba(120,122,112,0.55)'], [0.78, 0.55, 0.06, 0.85, 'rgba(150,134,52,0.75)'], [0.1, 1.05, 0.84, 0.16, 'rgba(116,120,108,0.6)'], [0.14, 1.34, 0.26, 0.42, 'rgba(34,40,42,0.7)'], [0.48, 1.34, 0.3, 0.42, 'rgba(34,40,42,0.7)'], [0.1, 1.82, 0.84, 0.05, '#2b57c4']]) p.R(x, y, w, t, f);
      p.L(Array.from({ length: 23 }, (_, i) => { const w = -0.62 + i * 0.235; return [0.5 + Math.cos(w) * 0.27, 0.56 + Math.sin(w) * 0.2 - (Math.sin(w) < 0 ? 0.07 : 0)]; }), 0.1, '#1d5fe0'); p.O(0.55, 0.48, 0.085, 0.085, '#1d5fe0');
      p.R(0.96, 0.05, 0.17, h, RD); p.R(1.02, 0.05, 0.05, h, '#565b60');
      feldglas(1.13, 2.06, '#262c2b', '#39413f', '#4d5554', '#5c6662'); for (const [x, y, w, t, f] of [[1.16, 0.12, 0.3, 0.75, 'rgba(94,86,68,0.4)'], [1.42, 0.12, 0.03, 0.8, 'rgba(176,180,176,0.5)'], [1.84, 0.12, 0.03, 0.6, 'rgba(176,180,176,0.45)'], [2.9, 0.12, 0.04, 0.6, 'rgba(188,192,188,0.5)']]) p.R(x, y, w, t, f);
      p.V([[1.2, 1.36], [1.3, 1.02], [1.95, 0.96], [2.3, 0.7], [2.85, 0.72], [3.1, 0.98], [3.17, 1.36]], 'rgba(146,152,162,0.55)'); p.V([[2.05, 0.96], [2.36, 0.76], [2.8, 0.78], [2.98, 0.98]], 'rgba(44,50,56,0.75)'); p.O(2.28, 1.12, 0.2, 0.2, 'rgba(96,100,116,0.6)'); p.O(2.3, 0.86, 0.09, 0.1, 'rgba(120,96,82,0.6)'); p.L([[1.6, 1.24], [2.0, 1.2], [2.6, 1.22]], 0.02, 'rgba(210,214,218,0.5)'); p.R(1.13, 1.42, 2.06, h - 1.46, '#66756b'); p.G(1.13, 1.42, 2.06, h - 1.46, 'rgba(150,164,156,0.35)', 'rgba(60,72,64,0.35)');
      p.T('Lebenshilfe Rhein Sieg e.V.', 2.16, 0.27, 0.115, 1.98, '#e9ecec', '800 {}px Arial, Helvetica, sans-serif');
      p.R(3.19, 0.05, 0.15, h, RD); p.R(3.24, 0.05, 0.05, h, '#565b60'); p.R(3.34, 0.05, 0.98, h, '#17191b'); p.G(3.42, 0.16, 0.76, h - 0.26, '#1f2624', '#161a1a', '#22292a'); for (const [y, w] of [[0.86, 0.36], [0.94, 0.52], [1.02, 0.22], [1.1, 0.4]]) p.R(3.44, y, w, 0.026, 'rgba(206,210,208,0.8)'); p.R(4.1, 1.05, 0.035, 0.42, '#8b9195'); p.R(4.2, 0.05, 0.1, h, '#24272a');
    });
    feld('h42_wb', (p, b, h) => {                                          // Fensterband im Erker, 5 Scheiben, Himmel gespiegelt
      p.R(0, 0, b, h, '#474c52'); const S = [[0.06, 0.62], [0.82, 0.58], [1.56, 0.9], [2.58, 0.84], [3.56, 0.56]];
      S.forEach(([x, w], i) => { p.R(x - 0.045, 0.03, w + 0.09, h - 0.05, '#3a3f44'); p.G(x, 0.08, w, h - 0.16, i === 1 || i === 4 ? '#b4bfd0' : '#7f9cbe', '#86a5c6', i === 3 ? '#83a9cc' : '#9db4c8', '#adbcc7'); for (let k = 0; k < 5; k++) p.R(x + w * (0.1 + k * 0.19), 0.1, w * 0.05, h - 0.2, 'rgba(226,234,242,0.07)'); p.O(x + w * 0.5, 0.4 + (i % 3) * 0.2, w * 0.7, 0.22, 'rgba(232,238,246,0.16)', -0.3); p.R(x, 0.08, 0.014, h - 0.16, 'rgba(30,34,38,0.55)'); });
    });
    feld('h42_ra', (p, b, h) => { p.R(0, 0, b, h, '#1d2023'); for (const x of [0.02, 1.0, 1.95, 2.8, 3.62]) p.R(x, 0, 0.04, h, '#33383d'); for (let y = 0.012; y < h - 0.02; y += 0.09) { p.R(0, y, b, 0.047, '#a9afb7'); p.R(0, y, b, 0.014, '#d5dae0'); p.R(0, y + 0.047, b, 0.012, '#5b6168'); } for (const x of [0.32, 1.12, 1.96, 2.8, 3.55, 4.08]) p.R(x, 0, 0.012, h, 'rgba(24,26,30,0.6)'); p.R(0, h - 0.05, b, 0.05, '#8f959b'); });
    feld('h42_wr', (p, b, h) => { p.R(0, 0, b, h, RD); p.R(0.03, 0.03, b - 0.06, h - 0.06, '#4d4f58'); const g = (x, y, w, t, ...f) => p.G(x, y, w, t, ...f); for (const [x, w] of [[0.09, 0.26], [0.47, 0.84]]) { g(x, 0.09, w, 0.62, '#a9b1ba', '#c5cbd0', '#dfe3e2'); g(x, 0.82, w, 1.33, '#8b949d', '#6d7675', '#4c5548', '#3d463c'); g(x, 2.27, w, h - 2.37, '#4f5b48', '#3f4a3a'); } for (let i = 0; i < 60; i++) p.O(0.7 + p.r() * 0.58, 1.05 + p.r() * 1.0, 0.03 + p.r() * 0.07, 0.03 + p.r() * 0.05, ['#38443a', '#49563f', '#2d3730', '#5a664e'][i % 4], p.r() * 3); p.R(0.09, 0.56, 1.22, 0.05, 'rgba(120,126,130,0.6)'); });
    feld('h42_t', (p, b, h) => { p.R(0, 0, b, h, RD); p.R(0.04, 0.04, b - 0.08, h, '#50525a'); p.G(0.12, 0.13, 0.56, h - 0.25, '#7b8086', '#5c6166', '#464a50'); p.R(0.76, 0.06, 0.07, h, '#2b2d32'); p.R(0.84, 0.06, 0.52, h, '#54565e'); p.G(0.9, 0.13, 0.4, h - 0.25, '#4a4d54', '#3b3e44', '#2f3237'); p.T('42', 1.1, 0.38, 0.2, 0.28, '#c3c6c8', '400 {}px "Gill Sans MT", "Trebuchet MS", Arial, sans-serif'); p.R(0.7, 0.85, 0.03, 0.5, '#a5a9ab'); });
    feld('h42_hv', (p, b, h) => { p.leer(0, 0, b, h); p.O(0.21, 0.21, 0.205, 0.205, '#d9dcdc'); p.O(0.21, 0.21, 0.196, 0.196, '#cc2a2e'); p.O(0.21, 0.21, 0.148, 0.148, '#2456c4'); p.L([[0.1, 0.1], [0.32, 0.32]], 0.04, '#cc2a2e'); p.L([[0.32, 0.1], [0.1, 0.32]], 0.04, '#cc2a2e'); });
    feld('h42_rs', (p, b, h) => { p.R(0, 0, b, h, '#9ea3a5'); p.R(0.015, 0.015, b - 0.03, h - 0.03, '#dfe2e1'); const D = '#23272a'; p.O(0.16, 0.055, 0.02, 0.02, D); p.L([[0.16, 0.08], [0.165, 0.15], [0.215, 0.15], [0.235, 0.21]], 0.02, D); p.K(0.17, 0.175, 0.055, 0.055, 0.014, D); });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'AL8gd0005V'); if (!b) return false;
    begraben(b, (q) => q.every(([x, z]) => { const [s, o] = N.lage(x, z); return o > -0.25 && s > -0.1 && s < N.l + 0.1; })); b.r = [b.r[1]]; ohneGaube(gauben, b); return b;
  },
  gelaende(D) {
    const { x0, z0, nx, hmin, scale } = D.meta.terrain, setz = (x, z, y, g) => { const i = (z - z0) * nx + x - x0, h = hmin + D.q[i] * scale; D.q[i] = Math.round((h + (y - h) * g - hmin) / scale); };
    for (let x = 122; x <= 131; x++) for (let z = -42; z <= -35; z++) setz(x, z, PF(x) - 0.22, x === 122 ? 0.5 : z === -42 && x < 128 ? 0 : 1);
  },
  hoehe(x, z) { if (!bereit || x < 124.9 || x > 131.2 || z < RAND || z > -36.2) return null; return PF(x); },
  /** Das Haus kommt aus dem Speicher (much-nachbarn.js): nur merken, dass es steht */
  gespeichert() { bereit = true; },
  bauen(B, H) {
    const { K, r, Hb } = B, T = teile(B), G = garten(B), P = (s, o, y) => N.E(s, y, o), X = (s, o) => xz(N, s, o), glatt = { tief: 0.12, col: farbe('#dcdcda') }; bereit = true;

    // ======================= Wand, Schaufenster, Eingang =======================
    B.mauer('putz', N, [0, N.l, -0.3, 7.72], PUTZ, [T.f(1.79, 6.13, 0.9, 3.22, 'h42_gf', { ...glatt, tief: 0.16, boden: farbe('#8d8f8e') }), T.f(7.0, 8.4, 3.45, 6.5, 'h42_wr', { ...glatt, tief: 0.17, bank: farbe('#6b6d72'), vor: 0.05 }), T.f(7.0, 8.44, 1.12, 3.02, 'h42_t', { ...glatt, tief: 0.2, boden: farbe('#77787a') })]);
    for (const [a, e] of [[0, 1.79], [6.13, 6.46], [8.44, N.l]]) B.kasten(N, a, e, -0.3, PF(130.85 - (a + e) / 2) + 0.27, 0, 0.012, SOCKEL);
    // Wandscheibe zwischen Erker und Eingang, geht über die Traufe hinaus
    { const a = 6.46, e = 6.86, v = 0.36, h = -0.75, y = 8.42, F = (p, q, hell) => { const Q = B.wand(p, q); B.flaeche('putz', Q, [[0, -0.3], [Q.l, -0.3], [Q.l, y], [0, y]], { col: dunkler(PUTZ, hell), fest: true }); }; F(X(a, v), X(e, v), 1); F(X(a, h), X(a, v), 0.95); F(X(e, v), X(e, h), 0.95); B.kasten(N, a - 0.03, e + 0.03, y, y + 0.035, h, v + 0.03, farbe('#7b8083')); K._ring([X(a, 0), X(e, 0), X(e, v), X(a, v)], -0.3, y, 1); }
    // Vordach, Leuchte, Lüfter
    B.kasten(N, 6.9, 8.95, 3.27, 3.4, 0, 0.74, farbe('#5d5f66')); B.kasten(N, 6.88, 8.97, 3.4, 3.43, 0, 0.77, farbe('#7a7d84')); B.kasten(N, 7.35, 7.62, 3.245, 3.27, 0.25, 0.4, farbe('#d8dad6'));
    B.kasten(N, 8.93, 9.07, 2.55, 2.77, 0, 0.13, farbe('#33353a')); B.kasten(N, 8.95, 9.05, 2.5, 2.55, 0.02, 0.11, farbe('#c9cbc4')); B.kasten(N, 8.7, 8.83, 4.28, 4.42, 0, 0.012, farbe('#6b6961')); K.stange(P(0.75, 0.09, 4.03), P(0.75, 0.09, 4.35), 0.055, farbe('#dededb'), { n: 10 }); B.kasten(N, 0.72, 0.78, 4.12, 4.2, 0, 0.09, farbe('#c5c6c3')); B.kasten(N, 0.89, 0.96, 2.9, 3.03, 0, 0.07, farbe('#e3e1d8'));
    { const s = 0.2, S = farbe('#3a3d3f'); K.zug(Array.from({ length: 13 }, (_, i) => { const w = i / 12 * 6.2832; return P(s + Math.cos(w) * 0.12, 0.05, 1.62 + Math.sin(w) * 0.17); }), 0.018, S, { n: 5 }); K.zug([P(s - 0.05, 0.05, 1.46), P(s - 0.08, 0.05, 1.2), P(s - 0.02, 0.06, 0.95)], 0.012, S, { n: 5 }); }

    // ======================= Erker aus Blech =======================
    const k = (s0, s1, y0, y1, o1, c = BLECH, o0 = 0) => B.kasten(N, s0, s1, y0, y1, o0, o1, c), fuge = (s, y0, y1, o) => B.kasten(N, s - 0.006, s + 0.006, y0, y1, o, o + 0.004, dunkler(BLECH, 0.62));
    k(E0 - 0.06, E1 + 0.03, 3.86, 4.42, 0.36); k(E0 - 0.02, E1 + 0.02, 4.4, 4.44, 0.39, dunkler(BLECH, 0.8)); B.tafel(N, 'h42_ra', E0 + 0.04, E1 - 0.05, 4.44, 6.6, 0.27); for (const s of [E0, E1 - 0.05]) k(s, s + 0.05, 4.42, 6.62, 0.31, DUNKEL);
    k(E0 - 0.03, E1 + 0.03, 6.58, 6.88, 0.39); k(E0, E1, 6.88, 7.6, 0.31); for (const s of [2.62, 5.32]) fuge(s, 6.88, 7.6, 0.31); k(E0, E1, 7.57, 7.62, 0.33, dunkler(BLECH, 0.85));
    B.tafel(N, 'h42_wb', E0 + 0.12, E1 - 0.19, 7.6, 9.7, 0.24); k(E0, E0 + 0.12, 7.6, 9.72, 0.31); k(E1 - 0.19, E1, 7.6, 9.72, 0.31); k(E0 - 0.03, E1 + 0.03, 9.68, 10.02, 0.39); K.quad(P(E0, 0.24, 9.68), P(E1, 0.24, 9.68), P(E1, 0.39, 9.68), P(E0, 0.39, 9.68), B.RUNTER, dunkler(BLECH, 0.6));
    k(E0, E1, 10.02, EY, 0.3); for (const s of [2.58, 3.28, 4.3, 5.28]) { fuge(s, 10.04, EY - 0.04, 0.3); k(s + 0.012, s + 0.03, 10.04, EY - 0.04, 0.306, dunkler(BLECH, 1.18), 0.3); }
    // Glasbrüstungen vor drei Scheiben
    for (const [a, e] of [[2.57, 3.29], [3.33, 4.34], [5.34, 6.0]]) { B.S.glas.quad(P(a, 0.345, 7.63), P(e, 0.345, 7.63), P(e, 0.345, 8.52), P(a, 0.345, 8.52), N.n, farbe('#c4d6e4'), [0, 0], [0, 0], [0, 0], [0, 0]); k(a, e, 8.51, 8.53, 0.352, farbe('#7f8b96'), 0.338); for (const s of [a - 0.02, e - 0.02]) k(s, s + 0.045, 7.6, 8.56, 0.365, DUNKEL, 0.31); }
    // Seiten: unter der Traufe Blech, darüber dunkler Schiefer; Dach des Erkers mit Blechrand
    const hi = DOZ(EY); for (const [s, links] of [[E0, true], [E1, false]]) {
      const v = X(s, 0.3), h = X(s, hi), Q = links ? B.wand(h, v) : B.wand(v, h), u = (o) => (links ? o - hi : 0.3 - o), n = links ? N.t.map((c) => -c) : N.t, poly = (l) => (links ? l : [...l].reverse()).map(([o, y]) => [u(o), y]);
      K.quad(P(s, 0, 3.86), P(s, 0.3, 3.86), P(s, 0.3, 7.9), P(s, 0, 7.9), n, dunkler(BLECH, links ? 0.9 : 0.95)); B.flaeche('schiefer', Q, poly([[hi, EY], [0.02, DY(0.02) - 0.1], [0.22, 7.7], [0.22, EY]]), { col: dunkler(SCHIEFER, links ? 0.52 : 0.6) }); K.quad(P(s, 0.18, 7.6), P(s, 0.3, 7.6), P(s, 0.3, EY), P(s, 0.18, EY), n, dunkler(BLECH, 0.92)); K.balken(P(s + (links ? -0.03 : 0.03), 0.1, DY(0.1) + 0.02), P(s + (links ? -0.03 : 0.03), hi, EY + 0.02), 0.09, 0.02, dunkler(ZINK, 0.9)); }
    B.platte('beton', [X(E0, 0.28), X(E1, 0.28), X(E1, hi - 0.1), X(E0, hi - 0.1)], EY - 0.01, B.AUF, farbe('#d9d9d5'), true); k(E0 - 0.045, E1 + 0.045, EY - 0.06, EY + 0.035, 0.345, dunkler(BLECH, 0.85), 0.24); for (const s of [E0, E1]) K.balken(P(s, 0.3, EY), P(s, hi, EY), 0.09, 0.075, dunkler(BLECH, 0.85)); K.quad(P(E0, 0, 3.858), P(E1, 0, 3.858), P(E1, 0.36, 3.858), P(E0, 0.36, 3.858), B.RUNTER, dunkler(BLECH, 0.8)); K._ring([X(E0, 0), X(E1, 0), X(E1, 0.36), X(E0, 0.36)], 3.86, 7.7, 1); K._ring([X(E0, hi), X(E1, hi), X(E1, 0.3), X(E0, 0.3)], 7.7, EY, 1);

    // ======================= Stehfalzdach, Flachdach, Rinnen =======================
    const bahn = (s0, s1, o0, o1) => { B.schraege('K', [P(s0, o0, DY(o0)), P(s1, o0, DY(o0)), P(s1, o1, DY(o1)), P(s0, o1, DY(o1))], DACH, { unten: farbe('#b9bbb8'), tief: 0.06 }); const n = Math.max(1, Math.round((s1 - s0) / 0.55)); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; K.balken(P(s, o0, DY(o0) + 0.02), P(s, o1, DY(o1) + 0.02), 0.022, 0.04, dunkler(DACH, i % 2 ? 0.86 : 0.8)); } };
    bahn(-0.08, E0, ...[TR[0], DO[0]]); bahn(E1, N.l + 0.02, TR[0], DO[0]); bahn(E0, E1, hi, DO[0]); B.schraege('beton', [[130.71, 11.24, -32.89], [130.79, 11.24, -33.0], [121.17, 11.24, -33.4], [120.85, 11.56, -26.8], [130.39, 11.56, -26.34], [130.67, 11.28, -31.92]], farbe('#e2e2df'), { tief: 0 });
    K.balken(P(-0.05, DO[0], DO[1] + 0.03), P(N.l, DO[0], DO[1] + 0.03), 0.16, 0.06, dunkler(ZINK, 0.95)); K.box(126.7, 11.26, -32.7, 1.0, 0.24, 1.15, N.t[0], N.t[2], farbe('#b9bbb9')); K.box(126.7, 11.5, -32.7, 0.84, 0.05, 0.98, N.t[0], N.t[2], farbe('#cfd6d9')); K.stange(P(0.95, -3.5, 11.2), P(0.95, -3.5, 11.62), 0.055, farbe('#7d8285'), { n: 8 }); K.stange(P(0.95, -3.5, 11.62), P(0.95, -3.5, 11.68), 0.085, farbe('#6d7276'), { n: 8 });
    for (const [a, e] of [[-0.05, E0 - 0.02], [E1 + 0.02, 6.44], [6.88, N.l + 0.02]]) { k(a, e, 7.44, 7.66, 0.34, dunkler(ZINK, 0.92)); K.quad(P(a, 0, 7.44), P(e, 0, 7.44), P(e, 0.34, 7.44), P(a, 0.34, 7.44), B.RUNTER, dunkler(ZINK, 0.7)); B.rinne(P(a, 0.44, 7.68), P(e, 0.44, 7.68), 0.075, ZINK); }
    const rohr = (s, y1) => { B.rohr([P(s, 0.44, 7.62), P(s, 0.43, 7.48), P(s, 0.13, 7.18), P(s, 0.08, 7.05), P(s, 0.08, y1)], 0.042, ZINK, N.t); for (const y of [6.6, 4.9, 3.0, 1.7]) k(s - 0.055, s + 0.055, y - 0.012, y + 0.012, 0.13, dunkler(ZINK, 0.85)); }; rohr(0.07, 0.6); rohr(6.33, 0.8); rohr(9.42, 1.0);
    // Schneefang rechts, Laufstangen oben, Dachfenster neben der Wandscheibe
    const fang = (s0, s1, o, hoch, d) => { for (const h of hoch) K.stange(P(s0, o, DY(o) + h), P(s1, o, DY(o) + h), 0.013, dunkler(ZINK, 0.72), { n: 5 }); const n = Math.round((s1 - s0) / d); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; K.balken(P(s, o + 0.12, DY(o + 0.12) + 0.03), P(s, o - 0.02, DY(o) + hoch[hoch.length - 1] + 0.03), 0.02, 0.03, dunkler(ZINK, 0.72)); } }; fang(6.92, 9.4, 0.02, [0.09, 0.19], 0.45); fang(6.24, 7.6, -2.45, [0.12], 0.5); fang(-0.04, 1.68, -2.45, [0.12, 0.24], 0.55);
    { const q = (s, o) => P(s, o, DY(o) + 0.02); B.dachfenster([q(7.0, -0.62), q(7.78, -0.62), q(7.78, -1.42), q(7.0, -1.42)], farbe('#4a4745'), farbe('#aab6bd'), 0.1); }

    // ======================= Giebel der Nr. 44 über diesem Dach: Schiefer, Ortgang =======================
    { const RY = (z) => 16.25 - 0.9643 * (7.31 - 36.8 - z), W = B.wand([121.02, -29.51], [121.37, -36.98]), z = (s) => W.E(s, 0)[2], S = (zz) => (zz + 29.51) / (-36.98 + 29.51) * W.l, w = Math.atan(-0.9643 * 7.47 / W.l), c = Math.cos(w), sn = Math.sin(w), uv = (s, y) => [(s * c + y * sn) / 1.44, (-s * sn + y * c) / 1.12], a = S(-32.8), e = S(-36.95);
      B.flaeche('schiefer', W, [[a, 10.4], [e, 7.3], [e, RY(-36.95) - 0.3], [a, RY(-32.8) - 0.3]], { o: 0.012, uv, col: dunkler(SCHIEFER, 0.66) });
      const s0 = S(-29.51), s1 = S(-37.28), y0 = RY(-29.51), y1 = RY(-37.28), u = 0.2; B.flaeche('schiefer', W, [[s0, y0 - 0.5], [s1, y1 - 0.42], [s1, y1 + 0.02], [s0, y0 + 0.02]], { o: u, uv, col: dunkler(SCHIEFER, 0.86) }); for (let i = 1; i < 34; i++) { const t = i / 34, s = s0 + (s1 - s0) * t, y = y0 + (y1 - y0) * t; K.balken(W.E(s, y - 0.44, u + 0.004), W.E(s + 0.02, y + 0.0, u + 0.004), 0.014, 0.006, farbe('#4c545d'), W.t); }
      B.schraege('pfanne', [W.E(s1, y1 + 0.03, 0), W.E(s0, y0 + 0.03, 0), W.E(s0, y0 + 0.03, u), W.E(s1, y1 + 0.03, u)], farbe('#69696e'), { tief: 0.05 }); K.balken(W.E(s0, y0 + 0.05, u + 0.01), W.E(s1, y1 + 0.05, u + 0.01), 0.07, 0.05, farbe('#a3aaad')); K.quad(W.E(s0, y0 - 0.5, u), W.E(s1, y1 - 0.42, u), W.E(s1, y1 - 0.3, 0), W.E(s0, y0 - 0.36, 0), [W.n[0] * 0.3, -0.9, 0.3], farbe('#76695f')); K.quad(W.E(s1, y1 - 0.42, 0), W.E(s1, y1 - 0.42, u), W.E(s1, y1 + 0.02, u), W.E(s1, y1 + 0.02, 0), [0, 0, -1], dunkler(SCHIEFER, 0.7)); }

    // ======================= Stellplätze =======================
    const pf = (x) => PF(x), eb = (stoff, rand, hex, lift = 0, dreh = 0.045) => B.boden(stoff, rand, { lift, col: farbe(hex), dreh, H: pf }), hg = (x, z) => Math.max(Hb(x, z), H(x, z) + 0.085) + 0.03;
    eb('verbund', [[124.98, RAND + 0.34], [131.02, RAND + 0.2], [131.02, -36.55], [129.0, -36.62], [124.98, -36.8]], '#74777a'); eb('verbund', [[124.98, RAND + 0.0], [131.2, RAND - 0.14], [131.2, RAND + 0.2], [124.98, RAND + 0.35]], '#85878a', 0.002, 0.83);
    // helle Trennlinien; zwei davon liegen schon auf dem Pflaster der Nr. 44
    const gl = (x, z) => Math.max(PF(x), hg(x, z) + 0.012); for (const [a, e, F] of [[[127.42, -37.0], [127.86, RAND + 0.36], pf], [[124.92, -37.05], [124.98, RAND + 0.36], gl], [[122.62, -37.05], [122.86, RAND + 0.36], gl]]) B.strich(a, e, 0.2, { lift: 0.012, col: farbe('#8b8983'), H: F });
    // dunkler Kies am Haus und an der Wand der Nr. 40, Randsteine, Ablaufrinne
    const kies = (rand) => { B.boden('asphalt', rand, { lift: 0.02, col: farbe('#4b4d50'), H: pf }); const xs = rand.map((p) => p[0]), zs = rand.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), n = Math.round((b - a) * (d - c) * 130); for (let i = 0; i < n; i++) { const x = a + r() * (b - a), z = c + r() * (d - c), q = 0.018 + r() * 0.022; K.box(x, PF(x) + 0.012, z, q * 1.5, q, q, Math.cos(i), Math.sin(i), farbe(['#5d6064', '#3e4043', '#74777b', '#4f5256'][i % 4])); } };
    kies([[131.0, -41.0], [131.26, -41.0], [131.26, -36.25], [131.0, -36.25]]); kies([[126.7, -36.8], [130.98, -36.62], [130.98, -36.26], [126.7, -36.45]]);
    const kante = (p, c = ['#8d8f8d', '#7f817f']) => { for (let i = 0; i + 1 < p.length; i++) { const Q = B.wand(p[i], p[i + 1]), n = Math.max(1, Math.round(Q.l / 0.95)); for (let j = 0; j < n; j++) { const a = xz(Q, Q.l * j / n + 0.004, 0), e = xz(Q, Q.l * (j + 1) / n - 0.004, 0); K.balken([a[0], PF(a[0]) - 0.01, a[1]], [e[0], PF(e[0]) - 0.01, e[1]], 0.09, 0.13, farbe(c[j % 2])); } } }; kante([[126.66, -36.84], [130.94, -36.65], [130.97, -41.05], [131.26, -41.06]]);
    { const S = farbe('#2c2e30'); K.balken([127.2, PF(127.2) + 0.004, -37.35], [128.2, PF(128.2) + 0.004, -37.31], 0.14, 0.012, S); const x = 131.05, z = RAND - 0.02; K.box(x, PF(x) - 0.03, z, 0.62, 0.05, 0.36, 1, 0, farbe('#5d483e')); for (let i = 0; i < 9; i++) K.box(x - 0.25 + i * 0.0625, PF(x) + 0.014, z, 0.03, 0.012, 0.28, 1, 0, farbe('#2b2422')); }
    for (const [x, z, a, h, c] of [[131.14, -41.18, 0.2, 0.36, '#6f8a41'], [131.27, -41.36, 0.17, 0.3, '#7a9449'], [131.02, -41.34, 0.14, 0.2, '#647f39']]) B.strauch(x, PF(131) + h * 0.45, z, a, h * 0.6, a, c, { g: 0.12, dichte: 48, unten: -0.8 });
    // Halteverbot in Rohrbügeln
    const buegel = (s, o, schild) => { const [x] = X(s, o), y = PF(x), S = farbe('#a4a8aa'), q = (a, h) => P(s + a, o, h), b = 0.27, oben = y + 0.98; K.zug([q(-b, y - 0.15), q(-b, oben), ...Array.from({ length: 9 }, (_, i) => { const w = Math.PI * (1 - (i + 0.5) / 9); return q(Math.cos(w) * b, oben + Math.sin(w) * b); }), q(b, oben), q(b, y - 0.15)], 0.019, S, { n: 7 }); K.stange(q(-b, oben - 0.27), q(b, oben - 0.27), 0.012, S, { n: 5 }); B.tafel(N, 'h42_hv', s - 0.215, s + 0.215, oben - 0.235, oben + 0.195, o + 0.022); if (schild) { K.stange(q(-b, oben - 0.62), q(b, oben - 0.62), 0.012, S, { n: 5 }); B.tafel(N, 'h42_rs', s - 0.23, s + 0.23, oben - 0.61, oben - 0.28, o + 0.02); } K.hindLinie(q(-b, y), q(b, y), 0.08, y - 0.2, oben + b, 0.4); }; buegel(1.39, 0.5, false); buegel(4.73, 0.6, true);
    for (let i = 0; i < 26; i++) { const x = 125.3 + r() * 5.4, z = RAND + 0.3 + r() * r() * 4.4, w = r() * 6.28, a = 0.03 + r() * 0.03, d = [Math.cos(w) * a, Math.sin(w) * a], y = PF(x) + 0.012; K.tri([x - d[0], y, z - d[1]], [x + d[1] * 0.7, y + 0.006, z - d[0] * 0.7], [x + d[0], y, z + d[1]], B.AUF, farbe(['#a8642f', '#8d4b24', '#b9854a', '#7b4b2b'][i % 4])); }
    // Gehweg vor der Nr. 42
    B.gehweg([[124.4, -44.56], [127, -44.55], [131.2, -44.42], [131.2, RAND - 0.14], [124.4, RAND + 0.0]], { lift: 0.006, dreh: 0.056, H: (x, z) => Math.max(hg(x, z), linie([[122, 1.04], [127, 0.87], [128, 0.84]], x) * (x < 128 ? 1 : 0), z > RAND - 0.3 ? PF(x) : 0) });
  },
};
