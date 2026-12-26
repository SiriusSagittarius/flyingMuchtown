/**
 * Hauptstraße 63, das neue weiße Haus mit den Glasbalkonen und dem Staffelgeschoss, mit Vorgarten und Parkplatz, nach Svens Street-View-Bild vom
 * 24.12.2026 (von vorn und von der Ostseite; Höhen der Dachkanten aus den Laserpunkten). Westseite und Rückseite bleiben aus dem amtlichen Modell, sind
 * aber nur noch bis zur Brüstung hoch. Die Straße liegt im Süden. s, o = Meter an der mittleren Front entlang und davor; die linke Seite ist gespiegelt.
 */
import { farbe, dunkler, wandWeg, wand } from './much-hausbau.js?v=5';

const ID = 'DENW46AL5uR0006a', A = [-88.73, -70.37], E = [-80.71, -69.9], R0 = [-79.83, -70.72], R1 = [-76.67, -70.52], O1 = [-76.04, -80.87], L0 = [-92.67, -71.49], L1 = [-89.55, -71.33];
const W0 = wand(A, E), L = W0.l, q = (s, o) => { const p = W0.E(s, 0, o); return [p[0], p[2]]; }, TOP = 18.9, TERR = 18.07;
const STAFFEL = [[0.7, -2.4], [7.33, -2.4], [7.33, -2.9], [10.6, -2.9], [10.6, -9.9], [-2.57, -9.9], [-2.57, -2.9], [0.7, -2.9]], TRAUFE = [[-3.4, -1.8], [0.4, -1.8], [0.4, -1.2], [7.62, -1.2], [7.62, -1.8], [11.4, -1.8], [11.4, -10.9], [-3.4, -10.9]];
const gartenY = (x) => 11.3 - (x + 76) * 0.0605;                                                                     // Gehweg vor dem Garten
const felder = { h63_a: [1.38, 2.32, 80], h63_z: [1.38, 2.32, 80], h63_c: [0.75, 2.3, 80], h63_d: [1.6, 2.3, 80], h63_o: [1.1, 1.2, 80], h63_s: [1.4, 1.1, 80], h63_n: [0.34, 0.24, 130] };
const malen = (feld) => {
  const F = '#33383d', gitter = (p, b, h) => { p.R(0.03, h - 0.92, b - 0.06, 0.035, '#25292d'); p.R(0.03, h - 0.1, b - 0.06, 0.03, '#25292d'); for (let k = 0.06; k < b - 0.05; k += 0.1) p.R(k, h - 0.92, 0.022, 0.85, '#25292d'); }, lam = (p, x, y, b, h) => { for (let k = y; k < y + h; k += 0.05) { p.R(x, k, b, 0.05, '#474c52'); p.R(x, k + 0.038, b, 0.012, '#2b2f33'); } };
  feld('h63_a', (p, b, h) => { p.fenster(0, 0, b, h, { f: F, d: 0.07, fl: 2, glas: ['#5d6b66', '#2f3937'] }); p.R(0.75, 0.1, 0.3, 1.3, 'rgba(216,212,198,0.35)'); gitter(p, b, h); });
  feld('h63_z', (p, b, h) => { p.R(0, 0, b, h, F); lam(p, 0.05, 0.03, b - 0.1, h * 0.72); p.glas(0.08, h * 0.73, b - 0.16, h * 0.22, '#3d4549', '#2b3134'); gitter(p, b, h); });
  feld('h63_c', (p, b, h) => { p.fenster(0, 0, b, h, { f: F, d: 0.075, glas: ['#8d9aa3', '#4b555a'] }); });
  feld('h63_d', (p, b, h) => { p.fenster(0, 0, b, h, { f: F, d: 0.075, fl: 2, glas: ['#93a0aa', '#566065'] }); });
  feld('h63_o', (p, b, h) => { p.fenster(0, 0, b, h, { f: F, d: 0.08, fl: 2, glas: ['#6b767c', '#3b4347'] }); });
  feld('h63_s', (p, b, h) => { p.R(0, 0, b, h, F); p.R(0, 0, b, 0.24, '#2f3439'); lam(p, 0.05, 0.25, b - 0.1, h - 0.28); });
  feld('h63_n', (p, b, h) => { p.leer(0, 0, b, h); p.T('63', b / 2, h / 2, 0.19, 0.28, '#2b2e32'); });
};

export default {
  name: 'Hauptstraße 63', felder, malen,
  umbauen(haeuser, gauben) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false; const M = [-80.86, -69.91];
    for (const [p, r] of [[A, M], [M, E], [E, R0], [R0, R1], [R1, O1], [L0, L1], [L1, A]]) wandWeg(b, p, r);
    b.w = b.w.map((p) => p.map((v, i) => (i % 3 === 1 && v > TOP ? TOP : v))); b.r = []; const ring = (l) => l.flatMap(([s, o]) => q(s, o));
    b.k = [[TOP - 0.05, ...b.g[0]], [20.8, ...ring(TRAUFE)], [21.7, ...ring([[-1.2, -3.7], [9.2, -3.7], [9.2, -9], [-1.2, -9]])], [22.7, ...ring([[1, -5.4], [7, -5.4], [7, -7.2], [1, -7.2]])]];
    if (gauben?.haus) delete gauben.haus[ID]; if (gauben?.kamine) delete gauben.kamine[ID]; return b;
  },
  bauen(B) {
    const { K, AUF, RUNTER, neg } = B, WEISS = farbe('#ebeae6'), ANT = farbe('#4a4f55'), GLAS = farbe('#bccfca'), ZIEGEL = farbe('#7e8388'), KALK = farbe('#d3c6ab'), BET = farbe('#a9a9a6'), ZINK = farbe('#a3a9ac'), W = B.wand(A, E);
    const f = (a, e, y0, y1, bild, tief = 0.16) => ({ q: [a, e, y0, y1], bild, tief, col: WEISS, bank: { col: ANT, vor: 0.05, dick: 0.04, ueber: 0.06 } });
    // ======================= Wände bis zur Brüstung =======================
    B.mauer('putz', W, [0, L, 9, TOP], WEISS, [f(1.8, 3.18, 14.91, 17.23, 'h63_z'), f(5.5, 6.88, 14.91, 17.23, 'h63_a'), f(1.8, 3.18, 11.94, 14.26, 'h63_a'), f(5.5, 6.88, 11.94, 14.26, 'h63_z')]); B.kasten(W, 0, L, 17.46, 17.49, 0, 0.006, farbe('#9b9b98'));
    const seite = (a, b, c) => [B.wand(a, b), c]; for (const [X, offen] of [seite(E, R0, [f(0.22, 0.97, 14.95, 17.25, 'h63_c'), f(0.22, 0.97, 11.96, 14.26, 'h63_c')]), seite(R0, R1, [f(0.44, 2.04, 14.95, 17.25, 'h63_d'), f(0.44, 2.04, 11.96, 14.26, 'h63_d')]), seite(L1, A, [f(0.25, 1.0, 14.95, 17.25, 'h63_c'), f(0.25, 1.0, 11.96, 14.26, 'h63_c')]), seite(L0, L1, [f(1.08, 2.68, 14.95, 17.25, 'h63_d'), f(1.08, 2.68, 11.96, 14.26, 'h63_d')])]) B.mauer('putz', X, [0, X.l, 9, TERR - 0.3], WEISS, offen);
    { const R = B.wand(R0, R1); B.tafel(R, 'h63_n', 2.7, 3.04, 13.7, 13.94, 0.02); for (const y of [16.85, 13.85]) for (const s of [0.18, 2.42]) K.stange(R.E(s, y, 0), R.E(s, y, 0.12), 0.05, farbe('#2b2d30'), { n: 8 }); }
    const O = B.wand(R1, O1); B.mauer('putz', O, [[0, 10.6], [O.l, 10.6], [O.l, TOP], [3.5, TOP], [3.5, TERR], [0, TERR]], WEISS, [1.8, 4.85].flatMap((s) => [f(s, s + 1.1, 16.04, 17.24, 'h63_o'), f(s, s + 1.1, 13.04, 14.24, 'h63_o')])); B.kasten(O, 0, O.l, 10.6, 11.98, 0, 0.02, farbe('#b9b9b5')); for (const [s, y] of [[0.12, 17.9], [9.9, TOP]]) B.rohr([O.E(s, y, 0.09), O.E(s, 11.3, 0.09)], 0.05, ZINK, O.t);
    // Brüstungen: Kappe und Innenseite
    const kappe = (a, b, y) => { const X = B.wand(a, b); B.kasten(X, -0.02, X.l + 0.02, y - 0.03, y + 0.05, -0.3, 0.04, ANT); K.quad(X.E(0, TERR, -0.28), X.E(X.l, TERR, -0.28), X.E(X.l, y, -0.28), X.E(0, y, -0.28), neg(X.n), WEISS); }; kappe(A, E, TOP); { const p = O.E(3.5, 0), m = [p[0], p[2]]; kappe(m, O1, TOP); } const g = []; for (let i = 0; i < 16; i += 2) if (i < 30) g.push([0, 0]); void g;
    for (const [a, b] of [[O1, [-80.95, -81.74]], [[-80.95, -81.74], [-85.79, -82.6]], [[-85.79, -82.6], [-89.15, -83.21]], [[-89.15, -83.21], [-91.88, -83.42]], [[-91.88, -83.42], L0]]) kappe(a, b, TOP);
    B.platte('platten', [L0, L1, A, E, R0, R1, O1, [-85.8, -82.6], [-91.88, -83.42]], TERR - 0.02, AUF, farbe('#a7a49d'), true);
    // ======================= Balkone, Terrassen und das Vordach darüber, rechts und gespiegelt links =======================
    const scheiben = (a, b, y0, y1) => { const X = B.wand(a, b), n = Math.max(1, Math.round(X.l / 0.95)); for (let i = 0; i <= n; i++) { const s = X.l * i / n; K.balken(X.E(s, y0 - 0.12, 0.02), X.E(s, y1 + 0.03, 0.02), 0.05, 0.04, ANT, X.t); if (i < n) K.beidseitig([X.E(s + 0.04, y0, 0), X.E(X.l * (i + 1) / n - 0.04, y0, 0), X.E(X.l * (i + 1) / n - 0.04, y1 - 0.04, 0), X.E(s + 0.04, y1 - 0.04, 0)], X.n, GLAS, GLAS); } K.stange(X.E(0, y1 + 0.03, 0.02), X.E(X.l, y1 + 0.03, 0.02), 0.022, ANT, { n: 6 }); K.hindLinie(X.E(0, 0), X.E(X.l, 0), 0.08, y0 - 0.2, y1, 0.8); };
    for (const r of [1, 0]) {
      const m = (s) => (r ? s : L - s), Q = (l) => l.map(([s, o]) => q(m(s), o)), kanten = (l) => { const p = Q(l); return p.slice(1).map((e, i) => (r ? [p[i], e] : [e, p[i]])); }, rand = (l, y0, y1, stoff, col) => { for (const [a, b] of kanten(l)) { const X = B.wand(a, b); if (stoff === 'K') K.quad(X.E(0, y0), X.E(X.l, y0), X.E(X.l, y1), X.E(0, y1), X.n, col); else B.mauer(stoff, X, [0, X.l, y0, y1], col); } };
      const bal = [[8.2, -0.15], [8.2, 1.13], [12.0, 1.13], [12.0, -0.86]], P = Q([...bal, [8.865, -0.87]]);
      rand(bal, 14.6, 14.86, 'K', ANT); B.platte('platten', P, 14.84, AUF, farbe('#b5b2aa'), true); B.platte('K', P, 14.6, RUNTER, farbe('#d9d9d5')); for (const [a, b] of kanten(bal)) scheiben(a, b, 14.95, 15.93); K._ring(P, 14.6, 14.84, 1);
      rand(bal, 9.0, 11.55, 'bruchstein', KALK); rand(bal, 11.55, 11.9, 'K', ANT); B.platte('platten', P, 11.9, AUF, farbe('#b5b2aa'), true); for (const [a, b] of kanten(bal)) scheiben(a, b, 11.98, 12.9); K._ring(P, 9, 11.9, 1);
      const dach = [[8.03, 0], [8.03, 0.53], [12.05, 0.53], [12.05, -0.86]], D = Q([...dach, [8.865, -0.87]]); rand(dach, 17.42, TERR, 'putz', WEISS); rand(dach.map(([s, o], i) => [s + (i > 1 ? 0.03 : -0.03), o + (i === 1 || i === 2 ? 0.03 : 0)]), TERR - 0.09, TERR + 0.03, 'K', ANT); B.platte('K', D, 17.42, RUNTER, farbe('#d4d4d0')); B.platte('platten', D, TERR, AUF, farbe('#a7a49d'), true); K._ring(D, 17.42, TERR, 1);
      for (const [a, b] of kanten([[8.1, 0.45], [11.97, 0.45], [11.97, r ? -4.3 : -0.8]])) scheiben(a, b, TERR + 0.06, 18.62);
    }
    // ======================= Staffelgeschoss mit Walmdach =======================
    STAFFEL.forEach((a, i) => { const X = B.wand(q(...a), q(...STAFFEL[(i + 1) % 8])), s = (l) => l.map((v) => ({ q: [v, v + 1.4, 19.02, 20.12], bild: 'h63_s', tief: 0.05, col: ANT })); B.mauer('putz', X, [0, X.l, TERR - 0.05, 20.58], WEISS, i === 0 ? s([1.0, 4.1]) : i === 2 ? s([0.8]) : i === 6 ? s([1.05]) : []); });
    const Y0 = 20.55, Y1 = 20.84, H = (s, o, y) => W.E(s, y, o); B.platte('K', TRAUFE.map((p) => q(...p)), Y0, RUNTER, farbe('#5f6468')); TRAUFE.forEach((a, i) => { const X = B.wand(q(...a), q(...TRAUFE[(i + 1) % 8])); K.quad(X.E(0, Y0), X.E(X.l, Y0), X.E(X.l, Y1), X.E(0, Y1), X.n, ANT); });
    const F0 = H(1.2, -6.3, 22.87), F1 = H(6.85, -6.3, 22.87), a = H(-3.4, -1.8, Y1), b = H(11.4, -1.8, Y1), c = H(11.4, -10.9, Y1), d = H(-3.4, -10.9, Y1), o = { tief: 0.05 }; B.schraege('pfanne', [a, b, F1, F0], ZIEGEL, o); B.schraege('pfanne', [b, c, F1], ZIEGEL, o); B.schraege('pfanne', [c, d, F0, F1], ZIEGEL, o); B.schraege('pfanne', [d, a, F0], ZIEGEL, o);
    { const S = H(4.01, -4.8, Y1 + 3 / 4.5 * 2.03 + 0.03), l = H(0.4, -1.2, Y1), r = H(7.62, -1.2, Y1), l2 = H(0.4, -1.8, Y1), r2 = H(7.62, -1.8, Y1); B.schraege('pfanne', [l, r, S], ZIEGEL, o); B.schraege('pfanne', [l2, l, S], ZIEGEL, o); B.schraege('pfanne', [r, r2, S], ZIEGEL, o); for (const [u, v] of [[a, F0], [b, F1], [c, F1], [d, F0], [F0, F1], [l, S], [r, S]]) K.stange(u.map((w, i) => w + (i === 1 ? 0.02 : 0)), v.map((w, i) => w + (i === 1 ? 0.02 : 0)), 0.07, dunkler(ZIEGEL, 0.85), { n: 6 }); const p = H(7.87, -3.9, 22.15); B.schuessel(p[0], p[1], p[2], 0.42, -0.4, 1); K.stange([p[0], 21.4, p[2]], [p[0], p[1], p[2]], 0.025, ZINK, { n: 5 }); }

    // ======================= Vorgarten: Mattenzaun, Tannen, Kalksteinmauer =======================
    const mauer = (a, b, dick, y0, y1, stoff, col) => { const X = B.wand(a, b), Z = B.wand(b, a), h = (s) => (typeof y1 === 'function' ? y1(s / X.l) : y1), v = (P, s, d) => { const t = P.E(s, 0, d); return [t[0], t[2]]; }; B.mauer(stoff, X, [[0, y0], [X.l, y0], [X.l, h(X.l)], [0, h(0)]], col, [], { o: dick / 2 }); B.mauer(stoff, Z, [[0, y0], [X.l, y0], [X.l, h(0)], [0, h(X.l)]], col, [], { o: dick / 2 }); const R = [v(X, 0, dick / 2), v(X, X.l, dick / 2), v(X, X.l, -dick / 2), v(X, 0, -dick / 2)]; K.quad(X.E(0, h(0), dick / 2), X.E(X.l, h(X.l), dick / 2), X.E(X.l, h(X.l), -dick / 2), X.E(0, h(0), -dick / 2), AUF, dunkler(col, 1.05)); for (const [s, n] of [[0, neg(X.t)], [X.l, X.t]]) K.quad(X.E(s, y0, dick / 2), X.E(s, y0, -dick / 2), X.E(s, h(s), -dick / 2), X.E(s, h(s), dick / 2), n, col); K._ring(R, y0, Math.min(h(0), h(X.l)), 1.2); };
    const SCHW = farbe('#2c3034'); B.zaun([-92.3, -66.85], [-76.5, -66.35], (x) => gartenY(x), 1.2, SCHW, { deckung: 0.3 }); mauer([-92.3, -66.85], [-76.5, -66.35], 0.2, 9.0, (t) => gartenY(-92.3 + 15.8 * t) + 0.03, 'beton', BET); mauer([-76.35, -66.3], [-76.6, -69.3], 0.35, 9.0, 11.9, 'bruchstein', KALK);
    for (let i = 0; i < 8; i++) { const x = -91.2 + i * 1.95 + (i % 3) * 0.2, z = -67.75 - (i % 2) * 0.5, h = 2.9 + B.r() * 0.9, y = B.Hb(x, z); K.stange([x, y, z], [x, y + 0.6, z], 0.06, farbe('#5a4636'), { n: 5 }); for (const [t, r] of [[0.28, 0.72], [0.52, 0.5], [0.76, 0.28]]) B.strauch(x, y + h * t, z, r, h * 0.22, r, ['#4c6c36', '#456233', '#577a3d'][i % 3], { g: 0.2, dichte: 26, unten: -0.8 }); }
    // ======================= Parkplatz: Pflaster, gestrichelte Buchten, Hochbeet am Haus, Mauern =======================
    B.boden('verbund', [[-75.2, -65.7], [-66.6, -65.1], [-66.35, -82.7], [-74.6, -83.0]], { lift: 0.035, col: farbe('#aca69c') }); for (const z of [-67.8, -70.4, -72.95, -75.5, -78.05]) for (let x = -71.2; x < -67; x += 0.72) B.strich([x, z], [x + 0.42, z + 0.02], 0.1);
    mauer([-75.45, -69.9], [-74.95, -81.2], 0.18, 10.8, (t) => 11.95 + t * 0.3, 'beton', BET); mauer([-76.45, -69.95], [-75.45, -69.9], 0.18, 10.4, 11.95, 'beton', BET); B.platte('asphalt', [[-76.6, -70.0], [-75.45, -69.95], [-74.95, -81.2], [-76.0, -81.2]], (x, z) => 11.86 + (-70 - z) * 0.026, AUF, farbe('#c4c2bc'), true); for (let i = 0; i < 5; i++) { const z = -70.8 - i * 2.1, x = -75.72 - (z + 70.8) * 0.044, y = 11.9 + i * 0.055; K.box(x, y - 0.1, z, 0.14, 0.85, 0.14, 1, 0, SCHW); }
    mauer([-66.2, -83.05], [-75.0, -83.35], 0.4, 11.2, 13.05, 'bruchstein', KALK); mauer([-66.3, -65.6], [-66.15, -82.9], 0.3, 10.2, (t) => 11.45 + t * 0.95, 'bruchstein', KALK); B.zaun([-66.3, -65.6], [-66.2, -71.5], (x, z) => 11.45 + (-65.6 - z) * 0.055, 1.1, SCHW); { const X = B.wand([-66.2, -71.5], [-66.15, -82.8]), Z = B.wand(X.b, X.a), y = (s) => 11.76 + s * 0.055; for (const [T, h] of [[X, y], [Z, (s) => y(X.l - s)]]) B.mauer('bretter', T, [[0, h(0)], [T.l, h(T.l)], [T.l, h(T.l) + 1.5], [0, h(0) + 1.5]], farbe('#5d6267'), [], { o: 0.03 }); K.hindLinie(X.E(0, 0), X.E(X.l, 0), 0.1, 11.5, 13.6, 1); }
  },
};
