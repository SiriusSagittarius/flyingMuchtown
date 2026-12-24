/**
 * Hauptstraße 30 (Café-Bäckerei) nach Svens Fotos vom 24.12.2026 und seinen Marken mit dem Mal-Besen (5, 9, 10, 11): Glasdach über der
 * Terrasse, Schriftband, Kübel, Stellplätze, Schildmast; daneben die Stufen vor dem Eingang von Nr. 28. Die Fassade dort bleibt die gemalte
 * aus much-shops.js (Sven, 24.12.: sie ist die aktuelle, und die Treppe hat kein Geländer). Lagen aus drei Fotos gerechnet, Straße im Norden.
 */
import { farbe, dunkler, wandWeg } from './much-hausbau.js?v=3';

const NR30 = 'DENW46AL1000UqIa', KANTE = -4.36;                           // KANTE: Pflaster vor der Treppe
const FO = 244.22;                                                        // Westwand von Nr. 28
// Vorderkanten der Stufen: an der Wand von Nr. 28, am Knick, an der Ecke zum Bäcker
const STUFEN = [[-3.74, [[FO, -30.43], [240.55, -30.70], [239.42, -29.98]]], [-3.90, [[FO, -30.80], [240.49, -30.78], [239.38, -30.0]]], [-4.06, [[FO, -31.19], [240.42, -30.87], [239.33, -30.02]]], [-4.22, [[FO, -31.45], [240.35, -30.95], [239.28, -30.04]]]];
const drin = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const TRITT = STUFEN.map(([y, k]) => [y, [...k, [239.42, -29.6], [FO, -29.6]]]);
let bereit = false;

const felder = {
  bk_band: [12.4, 0.78, 130], bk_front: [2.86, 2.36, 100], bk_tuer: [1.02, 2.5, 110], bk_heim: [1.0, 0.28, 130], bk_cafe: [1.0, 0.28, 130], bk_banner: [2.2, 0.95, 90], bk_eis: [0.5, 2.5, 90], bk_p: [0.36, 0.1, 160], bk_mast: [0.8, 0.8, 140],
};
const SCHRIFT = '700 {}px "Trebuchet MS", Verdana, sans-serif';
const malen = (feld) => {
  const W = '#e9e8e3', ROT = '#7a2a1e', GELB = '#e9a51b';
  feld('bk_band', (p, b, h) => { p.G(0, 0, b, h, '#6d6f6f', '#646666'); p.R(0, 0.25, b, 0.27, GELB); p.T('Cafe  ·  Bäckerei  ·  Heimann', b * 0.5, h * 0.51, 0.40, 7.9, ROT, SCHRIFT); p.R(0, h - 0.035, b, 0.035, '#4b4d4d'); });
  feld('bk_front', (p, b, h) => {                                         // Fensterfront hinter der Terrasse: warmes Licht, Regale, Theke
    p.R(0, 0, b, h, W); const n = 2, w = (b - 0.3) / n;
    for (let i = 0; i < n; i++) {
      const x = 0.1 + i * (w + 0.1); p.G(x, 0.1, w, h - 0.2, '#4c463d', '#38322b', '#2a2622');
      for (let k = 0; k < 4; k++) p.O(x + w * (0.14 + 0.24 * k), 0.28 + (k % 2) * 0.05, 0.05, 0.035, '#ffe2a6'); for (const y of [0.62, 0.86]) p.R(x, y, w, 0.02, '#7b6549');
      for (let k = 0; k < 16; k++) p.R(x + p.r() * (w - 0.1), (k % 2 ? 0.62 : 0.86) - 0.1, 0.07, 0.1, ['#8a5a30', '#b98a4a', '#5c3c22', '#d0b080'][k % 4]);
      p.R(x, 1.25, w, 0.4, 'rgba(120,92,62,0.55)'); for (let k = 0; k < 3; k++) { p.R(x + 0.1 + k * w / 3, 1.55, w / 4.4, 0.05, '#c9a97a'); p.R(x + 0.2 + k * w / 3, 1.6, 0.04, 0.55, '#4b3a28'); }
      p.R(x, 0.96, w, 0.24, 'rgba(214,220,220,0.32)'); p.V([[x, 0.1], [x + w * 0.4, 0.1], [x, 1.1]], 'rgba(220,230,236,0.14)');
    }
  });
  feld('bk_tuer', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.09, 0.08, b - 0.18, 0.3, '#5a5f60', '#333736'); p.glas(0.13, 0.5, b - 0.26, h - 0.72, '#565247', '#2c2925'); p.R(0.13, 1.35, b - 0.26, 0.22, 'rgba(214,220,220,0.4)'); p.R(b - 0.12, 1.25, 0.03, 0.4, '#8b8f91'); });
  for (const [n, t, br] of [['bk_heim', 'Heimann’s', 0.55], ['bk_cafe', 'Cafe', 0.27]]) feld(n, (p, b, h) => { p.R(0, 0, b, h, '#a9b0b0'); p.G(0, 0, b, h, 'rgba(255,255,255,0.25)', 'rgba(120,128,128,0.25)'); p.T(t, b / 2, h / 2, 0.095, br, '#3c4142', SCHRIFT); });
  feld('bk_banner', (p, b, h) => { p.G(0, 0, b, h, '#cfd2d2', '#9da1a1'); let x = 0; while (x < b) { const w = 0.12 + p.r() * 0.2, t = 0.2 + p.r() * 0.4; p.R(x, h - 0.2 - t, w, t, ['#3b3e40', '#55595b', '#74797b', '#2a2c2e'][(p.r() * 4) | 0]); p.V([[x, h - 0.2 - t], [x + w, h - 0.2 - t], [x + w / 2, h - 0.32 - t]], '#2f3234'); for (let k = 0; k < 3; k++) p.R(x + 0.02 + k * w / 3, h - 0.1 - t, 0.025, 0.05, '#d6d8d8'); x += w + 0.01; } p.R(0, h - 0.2, b, 0.2, '#6a6f70'); });
  feld('bk_eis', (p, b, h) => { p.G(0, 0, b, h, '#e58aa8', '#ea9db6', '#dd7f9f'); for (let k = 0; k < 9; k++) p.O(p.r() * b, 0.9 + p.r() * 1.5, 0.05 + p.r() * 0.1, 0.05 + p.r() * 0.08, ['#f7dfe4', '#f0c04f', '#f4b3c4'][k % 3]); [...'EIS'].forEach((c, i) => p.T(c, b * 0.52, 0.2 + i * 0.24, 0.17, c === 'I' ? 0.05 : 0.14, '#fdf3f6')); });
  feld('bk_p', (p, b, h) => { p.R(0, 0, b, h, '#f0f0ee'); p.R(0, 0, 0.1, h, '#1f55a5'); p.T('P', 0.05, h / 2, 0.065, 0.045, '#ffffff'); p.R(0.13, 0.025, 0.2, 0.012, '#8b8f94'); p.R(0.13, 0.055, 0.17, 0.012, '#8b8f94'); });
  feld('bk_mast', (p, b, h) => { p.R(0, 0, b, h, '#efeeea'); p.R(0.02, 0.02, b - 0.04, h - 0.04, '#f7f6f2'); p.O(b * 0.5, h * 0.27, 0.2, 0.1, '#b8692a'); p.O(b * 0.5, h * 0.25, 0.14, 0.06, '#e2a04a'); p.T('Cafe · Bäckerei', b / 2, h * 0.55, 0.055, 0.58, '#5b2a1c', SCHRIFT); p.R(0.08, h * 0.69, b - 0.16, 0.075, GELB); p.T('Heimann', b / 2, h * 0.74, 0.12, 0.6, ROT, SCHRIFT); });
};

export default {
  name: 'Bäcker', felder, malen,
  umbauen(haeuser, gauben) {
    const b = haeuser.find((h) => h.id === NR30); if (!b) return false;
    // Straßenseite von Nr. 30: nur noch ein Streifen im Boden (die Nummern der Wände in fassaden.json bleiben), gezeichnet wird sie in bauen()
    wandWeg(b, [227.39, -24.05], [239.62, -25.98], -5.6);
    bereit = true;
    return b;
  },
  gelaende(D) {                                                           // vor der Treppe eben, das Geländemodell fällt dort zum Haus hin ab
    const { x0, z0, nx, scale, hmin } = D.meta.terrain, q = D.q;
    for (let x = 240; x <= 245; x++) for (let z = -37; z <= -27; z++) { const i = (z - z0) * nx + x - x0, soll = Math.round((KANTE - Math.max(0, x - 243) * 0.02 - 0.04 - hmin) / scale); if (q[i] < soll) q[i] = soll; }
  },
  hoehe(x, z) {
    if (!bereit || x < 239.2 || x > 246 || z < -31.5 || z > -27.9) return null;
    for (const [y, r] of TRITT) if (drin(x, z, r)) return y;
    return null;
  },
  bauen(B) {
    const { K, S, eck, AUF, RUNTER, r } = B, WEISS = farbe('#ecebe6'), STAHL = farbe('#3b3d41'), HELL = farbe('#e9ebea'), HOLZ = farbe('#565b61'), STEIN = farbe('#7e878d'), BLECH = farbe('#cfd2d2'), GLAS = farbe('#e3eceb');
    const boden = (x, z) => B.Hb(x, z), pfosten = (x, z, y1, d = 0.1, y0 = boden(x, z) - 0.1) => { K.balken([x, y0, z], [x, y1, z], d, d, STAHL, [1, 0, 0]); K._ring(eck(x - d / 2, x + d / 2, z - d / 2, z + d / 2), y0, y1, 1); };
    // ======================= Straßenseite der Bäckerei =======================
    const W = B.wand([239.62, -25.98], [227.39, -24.05]);
    B.mauer('putz', W, [0, W.l, -5.3, -0.95], WEISS, [...[0.5, 3.46, 6.42].map((s) => ({ q: [s, s + 2.86, -4.02, -1.66], bild: 'bk_front', tief: 0.1, col: WEISS })), { q: [9.72, 10.74, -4.17, -1.67], bild: 'bk_tuer', tief: 0.12, col: WEISS }]);
    B.kasten(W, 0, 9.55, -4.6, -4.05, 0, 0.03, farbe('#8d8f8f'));
    // Schriftband, 45 cm vor der Wand, oben ein Rohr
    const V = B.wand([239.3, -26.5], [227.0, -24.55]), y0 = -1.24, y1 = -0.46;
    B.tafel(V, 'bk_band', 0, V.l, y0, y1, 0); const dahinter = (s, t) => { const p = V.E(s, 0, -t); return [p[0], p[2]]; };
    K.quad(V.E(0, y1, 0), V.E(V.l, y1, 0), V.E(V.l, y1, -0.62), V.E(0, y1, -0.62), AUF, farbe('#8d9090')); K.quad(V.E(0, y0, 0), V.E(V.l, y0, 0), V.E(V.l, y0, -0.62), V.E(0, y0, -0.62), RUNTER, farbe('#77797a')); K.quad(V.E(V.l, y0, 0), V.E(V.l, y1, 0), V.E(V.l, y1, -0.62), V.E(V.l, y0, -0.62), V.t, farbe('#676969')); K.quad(V.E(0, y1, -0.62), V.E(V.l, y1, -0.62), V.E(V.l, -0.96, -0.62), V.E(0, -0.96, -0.62), B.neg(V.n), farbe('#777979'));
    B.hart(V.E(0, y0), V.E(V.l, y0), V.E(V.l, y1), V.E(0, y1)); K.hindLinie(V.E(0, 0, -0.3), V.E(V.l, 0, -0.3), 0.6, y0, y1, 1);
    K.stange(V.E(0.1, -0.3, -0.25), V.E(V.l + 0.25, -0.3, -0.25), 0.028, BLECH, { n: 7 }); for (let s = 0.4; s < V.l; s += 2.9) K.stange(V.E(s, y1, -0.25), V.E(s, -0.3, -0.25), 0.02, BLECH, { n: 5 });

    // ======================= Glasdach =======================
    const G0 = [239.2, -1.85, -30.35], G1 = [231.0, -1.85, -29.75], H0 = [239.24, -1.3, -26.5], H1 = [231.15, -1.3, -25.22], m = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), n = 11;
    for (let i = 0; i < n; i++) { const a = m(G0, G1, i / n), b = m(G0, G1, (i + 1) / n), c = m(H0, H1, (i + 1) / n), d = m(H0, H1, i / n); S.glas.quad(a, b, c, d, AUF, GLAS); }
    for (let i = 0; i <= n; i++) { const a = m(G0, G1, i / n), d = m(H0, H1, i / n); a[1] -= 0.02; d[1] -= 0.02; K.balken(a, d, 0.055, 0.075, i === 0 || i === n ? STAHL : HELL); }
    K.balken([G0[0] + 0.08, -1.93, G0[2]], [G1[0] - 0.08, -1.93, G1[2]], 0.15, 0.17, STAHL); K.balken([H0[0], -1.36, H0[2] + 0.03], [H1[0], -1.36, H1[2] + 0.03], 0.06, 0.12, STAHL); K.hindLinie(G0, G1, 0.15, -2.02, -1.8, 1);
    for (const t of [0, 0.512, 1]) { const p = m(G0, G1, t); pfosten(p[0], p[2], -1.95, 0.11); }
    { const a = m(G0, H0, 1), g = m(G1, H1, 1); for (const [u, v] of [[G0, a], [G1, g]]) K.tri([u[0], -1.93, u[2]], [v[0], -1.93, v[2]], [v[0], v[1], v[2]], [u === G0 ? 1 : -1, 0, 0], GLAS); }
    B.hart(G0, G1, H1, H0);
    for (const [t0, t1] of [[0.05, 0.47], [0.53, 0.97]]) for (let k = 0; k < 6; k++) {          // weiße Sonnensegel, sie hängen etwas durch
      const E = (t, f) => { const p = m(m(G0, G1, t), m(H0, H1, t), 0.1 + 0.62 * f); p[1] -= 0.1 + 0.42 * 4 * f * (1 - f); return p; }, f0 = k / 6, f1 = (k + 1) / 6; K.beidseitig([E(t0, f0), E(t1, f0), E(t1, f1), E(t0, f1)], AUF, farbe('#efeee8'), farbe('#e2e1db'));
    }
    // Brüstung mit Glas an der Vorderkante und zur Tür hin
    const reihe = (a, b, zahl, start) => {
      const Q = B.wand([a[0], a[2]], [b[0], b[2]]), w = Q.l / zahl, tief = (s) => { const p = Q.E(s, 0); return boden(p[0], p[2]) - 0.08; };
      for (let i = 0; i < zahl; i++) {
        const s0 = i * w, s1 = s0 + w; B.kasten(Q, s0 + 0.03, s1 - 0.03, Math.min(tief(s0), tief(s1)), -3.6, -0.025, 0.025, farbe('#46484c')); B.kasten(Q, s0, s1, -3.63, -3.58, -0.035, 0.035, STAHL);
        S.glas.quad(Q.E(s0 + 0.03, -3.58), Q.E(s1 - 0.03, -3.58), Q.E(s1 - 0.03, -3.23), Q.E(s0 + 0.03, -3.23), Q.n, GLAS); const name = (i + start) % 2 ? 'bk_cafe' : 'bk_heim', R = B.wand([b[0], b[2]], [a[0], a[2]]);
        B.tafel(Q, name, s0 + 0.03, s1 - 0.03, -3.23, -2.95, 0.006); B.tafel(R, name, R.l - s1 + 0.03, R.l - s0 - 0.03, -3.23, -2.95, 0.006);
      }
      for (let i = 0; i <= zahl; i++) { const p = Q.E(i * w, 0); K.balken([p[0], tief(i * w), p[2]], [p[0], -2.86, p[2]], 0.05, 0.05, STAHL, Q.t); }
      K.hindLinie([a[0], 0, a[2]], [b[0], 0, b[2]], 0.12, -4.6, -2.9, 0.8);
    };
    reihe([239.15, 0, -30.35], [231.0, 0, -29.75], 8, 0); reihe([231.0, 0, -29.75], [231.12, 0, -26.0], 3, 1);
    B.boden('platten', [[239.4, -30.35], [231.0, -29.75], [231.1, -25.0], [239.6, -26.0]], { lift: 0.05, col: farbe('#8b8d90') }); B.boden('platten', [[231.35, -31.0], [229.05, -30.75], [228.6, -24.3], [231.3, -24.7]], { lift: 0.05, col: farbe('#8b8d90') });
    // Tische und Stühle
    const TISCH = farbe('#8a6a48'), stuhl = (x, y, z, dx, dz) => { K.box(x, y + 0.44, z, 0.42, 0.04, 0.42, 1, 0, STAHL); K.balken([x + dx * 0.2, y + 0.46, z + dz * 0.2], [x + dx * 0.24, y + 0.88, z + dz * 0.24], 0.4, 0.03, STAHL, [dz, 0, -dx]); for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]]) K.stange([x + a, y, z + b], [x + a, y + 0.45, z + b], 0.012, STAHL, { n: 4, enden: false }); };
    for (const [x, z] of [[238.1, -28.6], [236.3, -28.4], [234.5, -28.3], [232.7, -28.1], [237.2, -27.0], [235.2, -26.8], [233.2, -26.5]]) { const y = boden(x, z) + 0.05; K.box(x, y + 0.72, z, 0.72, 0.035, 0.72, 1, 0, TISCH); K.stange([x, y, z], [x, y + 0.73, z], 0.035, STAHL, { n: 6 }); K.box(x, y, z, 0.42, 0.03, 0.42, 1, 0, STAHL); K._ring(eck(x - 0.36, x + 0.36, z - 0.36, z + 0.36), y, y + 0.75, 0.75); stuhl(x - 0.62, y, z, -1, 0); stuhl(x + 0.62, y, z, 1, 0); }
    // kleines Dach über der Tür
    { const A = [231.2, -1.42, -25.24], Q = [229.0, -1.42, -24.9], C = [229.35, -1.56, -27.25], E = [231.2, -1.56, -27.5]; S.glas.quad(E, C, Q, A, AUF, GLAS); for (const [a, b] of [[A, E], [E, C], [C, Q], [Q, A], [m(A, Q, 0.5), m(E, C, 0.5)]]) K.balken([a[0], a[1] - 0.05, a[2]], [b[0], b[1] - 0.05, b[2]], 0.08, 0.12, STAHL); pfosten(C[0], C[2], -1.6, 0.09); B.hart(E, C, Q, A); }

    // ======================= Kübel, Töpfe, Fahne, Lorbeer, Eimer =======================
    for (const [x0, x1] of [[237.08, 238.52], [234.54, 235.99], [232.13, 233.67]]) {
      const x = (x0 + x1) / 2, z = -31.4, y = boden(x, z) - 0.04, t = y + 0.49, Z = B.wand([x1, z - 0.23], [x0, z - 0.23]); K.box(x, y, z, x1 - x0, 0.47, 0.45, 1, 0, HOLZ); for (const h of [0.15, 0.31]) K.box(x, y + h, z, x1 - x0 + 0.012, 0.012, 0.462, 1, 0, dunkler(HOLZ, 0.6)); K.box(x, y + 0.46, z, x1 - x0 + 0.04, 0.03, 0.49, 1, 0, dunkler(HOLZ, 0.85)); K.box(x, y + 0.47, z, x1 - x0 - 0.08, 0.03, 0.37, 1, 0, farbe('#3b3128'));
      B.tafel(Z, 'bk_p', 0.55, 0.91, t - 0.13, t - 0.03, 0.03); for (const d of [-0.37, 0.37]) B.strauch(x + d, t + 0.41, z, 0.29, 0.5, 0.25, d < 0 ? '#77823a' : '#6d7a35', { g: 0.2, dichte: 34, unten: -0.95, ballen: 4 }); K._ring(eck(x0, x1, z - 0.23, z + 0.23), y, t + 0.85, 1.3);
    }
    for (const [x, z] of [[231.5, -30.72], [229.95, -30.2]]) { const y = boden(x, z); K.stange([x, y - 0.02, z], [x, y + 0.62, z], 0.15, farbe('#8f9394'), { n: 12, r1: 0.22 }); K.stange([x, y + 0.56, z], [x, y + 0.6, z], 0.19, farbe('#3b3128'), { n: 10 }); K.stange([x, y + 0.58, z], [x, y + 1.2, z], 0.19, farbe('#4c5a26'), { n: 8, r1: 0.02 }); B.strauch(x, y + 0.84, z, 0.22, 0.3, 0.22, '#7f8c3f', { g: 0.15, dichte: 40, unten: -0.95, kern: false }); K.hindKreis(x, z, 0.22, y, y + 1.2, 1); }
    { const x = 229.65, z = -28.5, y = boden(x, z); K.stange([x, y, z], [x, y + 0.42, z], 0.2, STAHL, { n: 12, r1: 0.24 }); K.stange([x, y + 0.4, z], [x, y + 1.6, z], 0.025, farbe('#5a4632'), { n: 6 }); B.strauch(x, y + 1.95, z, 0.46, 0.46, 0.46, '#4d7033', { g: 0.22, dichte: 26, unten: -1.1 }); K.hindKreis(x, z, 0.24, y, y + 2.4, 1); }
    { const x = 229.75, z = -30.38, y = boden(x, z) + 0.04, A = B.wand([x + 0.24, z - 0.004], [x - 0.24, z - 0.004]), R = B.wand([x - 0.24, z + 0.004], [x + 0.24, z + 0.004]); K.stange([x + 0.26, y, z], [x + 0.26, y + 2.9, z], 0.014, STAHL, { n: 6 }); B.tafel(A, 'bk_eis', 0, 0.48, y + 0.32, y + 2.82, 0); B.tafel(R, 'bk_eis', 0, 0.48, y + 0.32, y + 2.82, 0); K.box(x + 0.26, y, z, 0.5, 0.03, 0.06, 1, 0, STAHL); K.box(x + 0.26, y, z, 0.06, 0.03, 0.5, 1, 0, STAHL); }
    { const x = 228.75, z = -30.3, y = boden(x, z), C = farbe('#2b2c2e'); K.stange([x, y, z], [x, y + 0.86, z], 0.19, C, { n: 14 }); K.stange([x, y + 0.86, z], [x, y + 1.02, z], 0.21, C, { n: 14, r1: 0.08 }); K.box(x, y + 0.62, z - 0.19, 0.16, 0.16, 0.012, 1, 0, farbe('#c99a2c')); K.hindKreis(x, z, 0.2, y, y + 1.02, 1); }
    // Windschutz mit Bild am Sitzplatz neben der Tür
    { const Q = B.wand([229.68, -29.36], [227.62, -28.66]), y = boden(228.6, -29); for (const s of [0, Q.l / 2, Q.l]) { const p = Q.E(s, 0); K.balken([p[0], y - 0.1, p[2]], [p[0], y + 1.72, p[2]], 0.05, 0.05, STAHL, Q.t); } B.kasten(Q, 0, Q.l, y - 0.06, y + 0.62, -0.02, 0.02, farbe('#46484c')); B.kasten(Q, 0, Q.l, y + 0.65, y + 1.62, -0.012, 0.004, farbe('#a4a8a8')); B.tafel(Q, 'bk_banner', 0.03, Q.l - 0.03, y + 0.67, y + 1.6, 0.008); K.hindLinie(Q.E(0, 0), Q.E(Q.l, 0), 0.1, y - 0.2, y + 1.7, 1); }
    // Mast mit Leuchtschild
    { const x = 227.95, z = -35.85, y = boden(x, z); K.stange([x, y - 0.1, z], [x, -1.4, z], 0.062, farbe('#a9adae'), { n: 10 }); K.stange([x, -1.4, z], [x, 2.46, z], 0.045, WEISS, { n: 10 }); for (const d of [0.16, 0.34]) K.stange([x + d * 0.4, y - 0.1, z + d], [x + d * 0.4, y + 1.0, z + d], 0.05, farbe('#9b9f9f'), { n: 9 });
      const O = B.wand([227.62, -36.72], [227.98, -36.02]), N = B.wand([227.98, -36.02], [227.62, -36.72]); B.kasten(O, 0, O.l, 0.5, 1.3, -0.07, 0.07, WEISS); B.tafel(O, 'bk_mast', 0, O.l, 0.5, 1.3, 0.074); B.tafel(N, 'bk_mast', 0, O.l, 0.5, 1.3, 0.074); for (const h of [0.62, 1.2]) K.stange([x, h, z], [227.98, h, -36.02], 0.02, BLECH, { n: 5 }); K.hindKreis(x, z, 0.09, y, 2.46, 2); }

    // ======================= Stellplätze =======================
    const vorn = [[240.7, -37.49], [238.95, -37.19], [236.51, -36.84], [233.82, -36.43], [231.11, -36.05], [227.6, -35.42]], bord = [[237.2, -39.55], [226.3, -39.5]];
    B.boden('verbund', [[239.2, -30.4], [238.95, -37.19], ...vorn.slice(2), [227.6, -28.7], [229.05, -29.3], [229.05, -30.75], [231.35, -31.0]], { lift: 0.035, col: farbe('#b3ae9b'), dreh: 0.06 });
    B.boden('verbund', [[244.15, -30.2], [244.15, -37.9], [240.7, -37.49], [238.95, -37.19], [239.2, -30.2]], { lift: 0.035, col: farbe('#7d7a6e'), dreh: 0.06 });
    B.boden('asphalt', [[238.95, -37.19], ...bord, ...vorn.slice(2).reverse()], { lift: 0.035, col: farbe('#77797c') });
    for (const [a, b] of [[[239.2, -30.9], [238.95, -37.15]], [[236.5, -31.75], [236.51, -36.8]], [[233.68, -31.75], [233.72, -33.3]], [[233.78, -34.7], [233.82, -36.4]], [[231.4, -31.15], [231.2, -36.05]], [[230.2, -31.2], [230.2, -35.85]]]) B.strich(a, b, 0.11);

    // ======================= Stufen vor dem Eingang von Nr. 28, ohne Geländer =======================
    STUFEN.forEach(([y, k], i) => { const hinten = i ? STUFEN[i - 1][1] : [[FO, -29.9], [239.42, -29.8]]; B.stufe([...k, ...[...hinten].reverse()], y, i === 3 ? -4.28 : y - 0.32, dunkler(STEIN, 0.86), { stoff: 'beton', oben: STEIN }); });
    { const k = STUFEN[3][1]; for (let i = 0; i + 1 < k.length; i++) { const Q = B.wand(k[i], k[i + 1]); B.kasten(Q, 0, Q.l, -5.0, -4.27, -0.2, -0.015, WEISS); } }
  },
};
