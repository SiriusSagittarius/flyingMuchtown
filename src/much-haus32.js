/**
 * Hauptstraße 32 (Ostteil des Hauses Nr. 34) nach Svens Fotos vom 24.12.2026: die Seite zum Bäcker mit Seitentür, Gitterfenster, großem
 * Fenster und Kellerfenster, der weiße Dachüberstand rundherum, das Walmdach mit den drei Schiefergauben und den Schornsteinen.
 * Seite und Ostgaube sind aus zwei Fotos gerechnet, das Dach aus dem 3D-Fotomodell des Landes. Geraten: Südgaube und Balkon hinten.
 * Die Straßenseite bleibt die gemalte Front aus much-shops.js.
 */
import { farbe, dunkler, dachStufen, wandWeg } from './much-hausbau.js?v=5';

const ID = 'DENW46AL1000Tciv';
// Traufe (außen), Knick 1,3 m weiter innen, First: Südost, Nordost, Nordwest, Südwest
const O = [[224.88, 5.66, -24.05], [225.05, 5.66, -37.3], [210.6, 5.66, -37.7], [210.75, 5.66, -24.35]], I = [[223.55, 6.52, -25.4], [223.7, 6.52, -35.95], [211.95, 6.52, -36.3], [212.05, 6.52, -25.7]], R0 = [217.0, 12.65, -30.8], R1 = [218.5, 12.65, -30.8];
const WAND = [[223.8, -25.03], [224.17, -36.39], [211.93, -36.79], [211.69, -25.37]], DECKE = 5.42;

const felder = {
  h32_gitter: [1.08, 2.18, 120], h32_gross: [1.06, 1.8, 120], h32_klein: [0.78, 1.26, 130], h32_tuer: [1.07, 2.4, 130], h32_keller: [0.78, 0.4, 110], h32_gaube: [0.68, 1.35, 130], h32_giebel: [0.5, 0.6, 90], h32_balkon: [1.6, 2.1, 70],
};
const malen = (feld) => {
  const W = '#e9e8e3', G = ['#5c666c', '#2c3236'];
  feld('h32_gitter', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.07, fl: 2, ober: 0.78, raute: true, spr: [1, 2], glas: G, stoff: 'halb' }); });
  feld('h32_gross', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.085, fl: 2, ober: 0.48, glas: ['#8d9698', '#565e60'], stoff: 'store', hoch: 0.8 }); });
  feld('h32_klein', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.075, fl: 1, spr: [1, 1], glas: ['#3b4246', '#1d2124'] }); });
  feld('h32_tuer', (p, b, h) => {
    p.R(0, 0, b, h, '#dcdbd4'); p.glas(0.07, 0.07, b - 0.14, 0.29, '#4c5558', '#2a3033'); p.R(0, 0.36, b, 0.08, '#e6e5df'); p.R(0.05, 0.44, b - 0.1, h - 0.44, 'rgba(40,40,36,0.55)'); p.R(0.065, 0.455, b - 0.13, h - 0.455, '#cfcec6');
    p.glas(0.17, 0.56, b - 0.34, h - 0.86, '#46504c', '#262c2a'); for (let y = 0.7; y < h - 0.34; y += 0.15) p.R(0.17, y, b - 0.34, 0.035, '#c4c2b6'); p.R(b - 0.14, 1.42, 0.035, 0.16, '#7f8280'); p.R(0.065, h - 0.1, b - 0.13, 0.1, '#9b9a92');
  });
  feld('h32_keller', (p, b, h) => { p.R(0, 0, b, h, '#1b1d1e'); for (let x = 0.07; x < b; x += 0.09) p.R(x, 0, 0.016, h, '#50534f'); p.R(0, h * 0.5, b, 0.014, '#50534f'); p.R(0, h - 0.05, b, 0.05, '#4b4a45'); });
  feld('h32_gaube', (p, b, h) => { p.fenster(0, 0, b, h, { f: '#eeede8', d: 0.075, fl: 1, ober: 0.42, raute: true, spr: [1, 1], glas: ['#6a757b', '#343b40'], stoff: 'halb' }); });
  feld('h32_giebel', (p, b, h) => { p.R(0, 0, b, h, '#565b5d'); p.glas(0.06, 0.06, b - 0.12, h - 0.12, '#3b4347', '#22272a'); });
  feld('h32_balkon', (p, b, h) => { p.fenster(0, 0, b, h, { f: W, d: 0.09, fl: 2, glas: G, stoff: 'store', hoch: 0.6 }); });
};

export default {
  name: 'Hauptstraße 32', felder, malen,
  umbauen(haeuser, gauben) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false;
    // Ostwand: nur noch ein Streifen im Boden, damit die Nummern der Wände in fassaden.json gleich bleiben. Das Dach zeichnet bauen()
    wandWeg(b, [224.17, -36.39], [223.8, -25.03], -4.6);
    b.r = b.r.filter((p) => !(p.at(-3) === 217.73 && p.at(-2) === 13.39)); b.y1 = 12.65;
    const flach = (l) => l.flat(), ring = (x0, x1, z0, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
    b.k = [[5.6, ...flach(WAND)], [4.26, ...b.g[1]], ...dachStufen(210.8, 224.9, -37.4, -24.2, 5.6, 12.6, [216.6, 218.8, -31.3, -30.3], 5), ...dachStufen(196.2, 212.4, -35.4, -24.6, 4.26, 8.69, [199.6, 212.6, -30.6, -29.5]),
      [8.4, ...ring(222, 224.05, -32.95, -28.15)], [10.4, ...ring(220, 222.9, -32, -29.1)], [8.4, ...ring(215.4, 220.2, -36.3, -34)], [10.4, ...ring(216.6, 218.9, -36.3, -32.5)], [8.4, ...ring(215.1, 219.8, -27.5, -25.2)], [10.4, ...ring(216.3, 218.6, -29, -25.2)], [12.8, ...ring(219.7, 221.1, -30.9, -30.2)]];
    if (gauben?.haus?.[ID]) gauben.haus[ID] = gauben.haus[ID].filter((g) => g[0] < 211);
    if (gauben?.kamine) delete gauben.kamine[ID];
    return b;
  },
  bauen(B) {
    const { K, S, eck, AUF } = B, WEISS = farbe('#ecebe7'), SOCKEL = farbe('#9b9da3'), STEIN = farbe('#aeada9'), HOLZ = farbe('#f0efeb'), ZIEGEL = farbe('#8d5a49'), SCHIEFER = farbe('#6d7680'), BLECH = farbe('#d3d3cf'), DUNKEL = farbe('#4a4f54');
    // ======================= Ostwand zum Bäcker =======================
    const W = B.wand(WAND[0], WAND[1]), U = -4.05, SO = -2.38, T = -0.05, F0 = 0.84, F1 = 6.0, bank = { col: STEIN, vor: 0.09, dick: 0.07, ueber: 0.1 }, fasche = { b: 0.11, v: 0.02, col: STEIN, ohne: [0] };
    B.mauer('putz', W, [0, F0, SO, DECKE], WEISS); B.mauer('putz', W, [F1, W.l, SO, DECKE], WEISS, [{ q: [7.64, 8.70, -1.48, 0.31], bild: 'h32_gross', tief: 0.16, col: STEIN, bank, fasche }]);
    const KL = -1.10, zacken = [[1.06, 1.85], [2.53, 3.60], [4.20, 4.98]].flatMap(([a, e]) => [[a, SO], [a, KL], [e, KL], [e, SO]]);
    B.mauer('putz', W, [[F0, SO], ...zacken, [F1, SO], [F1, DECKE], [F0, DECKE]], WEISS, [{ q: [3.98, 5.06, 2.15, 4.33], bild: 'h32_gitter', tief: 0.14, col: STEIN, bank, fasche }], { o: T });
    for (const [s, n] of [[F0, W.t], [F1, B.neg(W.t)]]) K.quad(W.E(s, SO, T), W.E(s, DECKE, T), W.E(s, DECKE, 0), W.E(s, SO, 0), n, WEISS);
    // unten: Tür und die zwei kleinen Fenster reichen bis auf den Sockel, das Kellerfenster sitzt im Sockel
    for (const [name, a, e, y0, y1] of [['h32_klein', 1.06, 1.85, SO, KL], ['h32_klein', 4.20, 4.98, SO, KL]]) B.oeffnung(W, { q: [a, e, y0, y1], bild: name, tief: 0.13, col: STEIN, fasche: { b: 0.07, v: 0.015, col: STEIN, ohne: [0] } }, T, STEIN);
    B.mauer('putz', W, [0, 2.53, U, SO], SOCKEL, [], { o: 0.03 }); B.mauer('putz', W, [3.6, W.l + 0.03, U, SO], SOCKEL, [{ q: [7.61, 8.40, -3.44, -3.03], bild: 'h32_keller', tief: 0.14, col: dunkler(SOCKEL, 0.8) }], { o: 0.03 });
    for (const [a, e] of [[0, 2.53], [3.6, W.l + 0.03]]) K.quad(W.E(a, SO, 0.03), W.E(e, SO, 0.03), W.E(e, SO, T), W.E(a, SO, T), AUF, dunkler(SOCKEL, 1.05));
    // Seitentür mit Oberlicht, davor eine niedrige Schwelle
    B.oeffnung(W, { q: [2.53, 3.60, -3.5, KL], bild: 'h32_tuer', tief: 0.17, col: STEIN, fasche: { b: 0.08, v: 0.02, col: STEIN, ohne: [0] } }, T, STEIN);
    B.kasten(W, 2.45, 3.68, -4.0, -3.49, -0.1, 0.24, farbe('#a5a39c')); K.quad(W.E(2.53, U, 0.03), W.E(2.53, SO, 0.03), W.E(2.53, SO, -0.22), W.E(2.53, U, -0.22), W.t, SOCKEL); K.quad(W.E(3.6, U, 0.03), W.E(3.6, SO, 0.03), W.E(3.6, SO, -0.22), W.E(3.6, U, -0.22), B.neg(W.t), SOCKEL);
    K.quad(W.E(W.l + 0.03, U, 0.03), W.E(W.l + 0.03, SO, 0.03), W.E(W.l + 0.03, SO, -0.3), W.E(W.l + 0.03, U, -0.3), W.t, SOCKEL);
    B.kasten(W, 8.95, 9.2, -2.95, -2.35, 0.03, 0.16, farbe('#a7a9ab')); for (const [s, y] of [[9.55, -2.72], [9.7, -2.72], [9.63, -2.86]]) K.stange(W.E(s, y, 0.02), W.E(s, y, 0.05), 0.045, farbe('#3c3f41'), { n: 8 });
    // Fallrohre an beiden Ecken, unten in dunklem Standrohr
    const rohr = { col: farbe('#e2e1dc'), rad: 0.055, hals: 0.72, ab: 0.09 }; B.fallrohr(W, 0.3, 5.5, 0.95, -3.7, rohr); B.fallrohr(W, 10.93, 5.5, 0.93, -3.9, { ...rohr, dann: { y: -2.36, col: farbe('#3a3e42') } });
    for (const s of [10.55, 11.28]) B.kasten(W, s - 0.05, s + 0.05, SO, DECKE, 0, 0.03, WEISS);

    // ======================= Dachüberstand: Bretter, Stirnbrett, Rinne =======================
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, a = O[i], b = O[j], p = WAND[i], q = WAND[j], y = DECKE, n = 26; if (i === 2) continue;                       // im Westen liegt das Dach vom Hazal davor
      for (let k = 0; k < 6; k++) { const m = (u, v, t) => [u[0] + (v[0] - u[0]) * t, y, u[u.length - 1] + (v[v.length - 1] - u[u.length - 1]) * t], t0 = k / 6, t1 = (k + 0.93) / 6, f = k % 2 ? HOLZ : dunkler(HOLZ, 0.96); K.quad(m(p, a, t0), m(q, b, t0), m(q, b, t1), m(p, a, t1), [0, -1, 0], f); K.quad(m(p, a, t1), m(q, b, t1), m(q, b, (k + 1) / 6), m(p, a, (k + 1) / 6), [0, -1, 0], dunkler(HOLZ, 0.72)); }
      const W2 = B.wand([a[0], a[2]], [b[0], b[2]]); B.kasten(W2, 0, W2.l, DECKE - 0.02, 5.63, -0.03, 0.0, HOLZ); B.rinne(W2.E(-0.02, 5.665, 0.085), W2.E(W2.l + 0.02, 5.665, 0.085), 0.082, BLECH); for (let s = 0.4; s < W2.l; s += W2.l / n) B.kasten(W2, s - 0.012, s + 0.012, 5.56, 5.58, 0, 0.16, dunkler(BLECH, 0.8));
    }
    { const a = O[2], W2 = B.wand([O[2][0], O[2][2]], [210.62, -33.9]); K.quad([a[0], DECKE, a[2]], [210.62, DECKE, -33.9], [211.86, DECKE, -33.9], [211.93, DECKE, -36.79], [0, -1, 0], HOLZ); B.kasten(W2, 0, W2.l, DECKE - 0.02, 5.63, -0.03, 0, HOLZ); B.rinne(W2.E(-0.02, 5.665, 0.085), W2.E(W2.l, 5.665, 0.085), 0.082, BLECH); }

    // ======================= Dach =======================
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.schraege('biber', [O[i], O[j], I[j], I[i]], ZIEGEL); }
    B.schraege('biber', [I[0], I[1], R1], ZIEGEL); B.schraege('biber', [I[1], I[2], R0, R1], ZIEGEL); B.schraege('biber', [I[2], I[3], R0], ZIEGEL); B.schraege('biber', [I[3], I[0], R1, R0], ZIEGEL);
    const grat = (...p) => { for (let i = 0; i + 1 < p.length; i++) K.stange(p[i], p[i + 1], 0.085, dunkler(ZIEGEL, 0.72), { n: 7 }); };
    grat(O[0], I[0], R1); grat(O[1], I[1], R1); grat(O[2], I[2], R0); grat(R0, R1);
    const nord = (y) => -35.95 - 0.1 + (y - 6.52) / 1.18, sued = (y) => -25.52 - (y - 6.52) / 1.168, ost = (y) => 223.62 - (y - 6.52) / 1.18;      // wo die Dachseite die Höhe y erreicht
    const brett = (a, b, h = 0.14, d = 0.05) => K.balken([a[0], a[1] - h / 2, a[2]], [b[0], b[1] - h / 2, b[2]], d, h, DUNKEL), unter = (...p) => K.quad(...p, [0, -1, 0], dunkler(DUNKEL, 0.9));
    // Giebelgauben nach Norden und Süden
    const giebel = (m, x0, x1, first, zu) => {                             // zu = -1 Norden, 1 Süden
      const vorn = zu < 0 ? -36.4 : -25.12, wz = zu < 0 ? -36.12 : -25.38, tief = zu < 0 ? nord : sued, tr = 8.3, m0 = 0.24, e0 = x0 + m0, e1 = x1 - m0, unten = zu < 0 ? 6.3 : 5.3;
      const G = zu < 0 ? B.wand([e1, wz], [e0, wz]) : B.wand([e0, wz], [e1, wz]), dy = (first - tr) / ((x1 - x0) / 2), k = tr + dy * m0, c = G.l / 2;
      const fenster = zu < 0 ? [[c - 0.2, c + 0.2, 9.75, 10.25], ...[-0.95, 0, 0.95].map((d) => [c + d - 0.25, c + d + 0.25, 7.2, 7.8])].map((q) => ({ q, bild: 'h32_giebel', tief: 0.14, col: DUNKEL })) : [{ q: [c - 0.25, c + 0.25, 9.6, 10.2], bild: 'h32_giebel', tief: 0.12, col: DUNKEL }, { q: [c - 0.8, c + 0.8, 5.62, 7.72], bild: 'h32_balkon', tief: 0.12, col: DUNKEL }];
      B.mauer('schiefer', G, [[0, unten], [G.l, unten], [G.l, k], [c, first - 0.04], [0, k]], SCHIEFER, fenster);
      for (const x of [e0, e1]) { const n = [x === e0 ? -1 : 1, 0, 0], z0 = zu < 0 ? Math.max(wz, tief(unten + 0.2)) : Math.min(wz, tief(unten + 0.2)), z1 = tief(k), uv = (z, y) => [z / 1.44, y / 1.12]; S.schiefer.quad([x, unten, wz], [x, unten, z0], [x, k, z1], [x, k, wz], n, SCHIEFER, uv(wz, unten), uv(z0, unten), uv(z1, k), uv(wz, k)); B.hart([x, unten, wz], [x, unten, z0], [x, k, z1], [x, k, wz]); }
      for (const x of [x0, x1]) { B.schraege('biber', [[x, tr, vorn], [x, tr, tief(tr)], [m, first, tief(first)], [m, first, vorn]], ZIEGEL, { unten: farbe('#575c61') }); K.balken([x, tr + 0.02, vorn], [m, first + 0.02, vorn], 0.07, 0.17, farbe('#8d959c'), [0, 0, 1]); const e = x === x0 ? 1 : -1; brett([x + e * 0.03, tr + 0.02, vorn], [x + e * 0.03, tr + 0.02, tief(tr) - zu * 0.05]); unter([x, tr - 0.08, vorn], [x, tr - 0.08, tief(tr)], [x + e * m0, tr - 0.08, tief(tr)], [x + e * m0, tr - 0.08, vorn]); }
      grat([m, first + 0.02, vorn], [m, first + 0.02, tief(first)]);
    };
    giebel(217.75, 215.3, 220.25, 11.25, -1); giebel(217.45, 215.02, 219.88, 11.2, 1);
    // Balkon hinten
    B.kasten(B.wand([214.95, -25.2], [219.6, -25.2]), 0, 4.65, 5.3, 5.48, 0, 1.6, farbe('#c9c8c2')); B.gelaender([[215, 5.48, -25.2], [215, 5.48, -23.65], [219.55, 5.48, -23.65], [219.55, 5.48, -25.2]], 0.95, farbe('#8b9092'));
    // Ostgaube mit Walm: nur eine Reihe mit zwei Fenstern (Sven, Mal-Besen Nr. 23)
    {
      const x = 224.12, z0 = -28.02, z1 = -33.05, tr = 8.42, m = -30.535, f = 11.15, xf = 221.75, wx = 223.95, a0 = -28.25, a1 = -32.85, unten = 6.2, G = B.wand([wx, a0], [wx, a1]), c = G.l / 2;
      B.mauer('schiefer', G, [0, G.l, unten, tr], SCHIEFER, [-0.94, 0.94].map((d) => ({ q: [c + d - 0.34, c + d + 0.34, 6.45, 7.8], bild: 'h32_gaube', tief: 0.22, col: farbe('#7d858c'), bank: { col: farbe('#7d858c'), vor: 0.04, dick: 0.04, ueber: 0.03 } })));
      for (const [z, n] of [[a0, 1], [a1, -1]]) { const xa = ost(unten + 0.25), xb = ost(tr), uv = (q, y) => [q / 1.44, y / 1.12]; S.schiefer.quad([wx, unten, z], [xa, unten, z], [xb, tr, z], [wx, tr, z], [0, 0, n], SCHIEFER, uv(wx, unten), uv(xa, unten), uv(xb, tr), uv(wx, tr)); B.hart([wx, unten, z], [xa, unten, z], [xb, tr, z], [wx, tr, z]); }
      B.schraege('biber', [[x, tr, z0], [x, tr, z1], [xf, f, m]], ZIEGEL); B.schraege('biber', [[x, tr, z0], [ost(tr), tr, z0], [ost(f), f, m], [xf, f, m]], ZIEGEL); B.schraege('biber', [[x, tr, z1], [ost(tr), tr, z1], [ost(f), f, m], [xf, f, m]], ZIEGEL);
      grat([x, tr, z0], [xf, f, m]); grat([x, tr, z1], [xf, f, m]); grat([xf, f, m], [ost(f), f, m]);
      brett([x, tr + 0.03, z0], [x, tr + 0.03, z1]); for (const z of [z0, z1]) brett([x, tr + 0.03, z], [ost(tr), tr + 0.03, z]); unter([x, tr - 0.08, z0], [x, tr - 0.08, z1], [wx, tr - 0.08, z1], [wx, tr - 0.08, z0]); unter([wx, tr - 0.08, z0], [ost(tr), tr - 0.08, z0], [ost(tr), tr - 0.08, a0], [wx, tr - 0.08, a0]); unter([wx, tr - 0.08, z1], [ost(tr), tr - 0.08, z1], [ost(tr), tr - 0.08, a1], [wx, tr - 0.08, a1]);
    }
    // Schornsteine, mit Schiefer verkleidet
    const kamin = (x, z, bx, bz, y0, y1) => {
      const p = [[x - bx / 2, z + bz / 2], [x + bx / 2, z + bz / 2], [x + bx / 2, z - bz / 2], [x - bx / 2, z - bz / 2]]; for (let i = 0; i < 4; i++) { const G = B.wand(p[i], p[(i + 1) % 4]); B.mauer('schiefer', G, [0, G.l, y0, y1], dunkler(SCHIEFER, 0.95)); }
      K.box(x, y1, z, bx + 0.12, 0.07, bz + 0.12, 1, 0, DUNKEL); for (const d of [-0.27, 0.27]) K.box(x + (bx > bz ? d : 0), y1 + 0.07, z + (bx > bz ? 0 : d), 0.26, 0.1, 0.26, 1, 0, farbe('#2d2f31'));
    };
    kamin(220.42, -30.55, 1.45, 0.7, 9.2, 12.85); kamin(214.95, -30.7, 1.04, 0.73, 9.0, 12.55); kamin(215.05, -27.75, 0.75, 1.3, 8.6, 12.4);

    // ======================= Pfeiler am Hof und Stromkasten =======================
    { const x = 224.62, z = -35.47, P = farbe('#a3a5a9'); K.box(x, -4.1, z, 0.42, 2.62, 0.5, 1, 0, P); K.box(x, -1.48, z, 0.54, 0.1, 0.62, 1, 0, farbe('#8f9194')); K.box(x, -1.38, z, 0.4, 0.05, 0.46, 1, 0, farbe('#8f9194')); K._ring(eck(x - 0.21, x + 0.21, z - 0.25, z + 0.25), -4.5, -1.35, 2); }
    { const x = 223.2, z = -36.72, y = B.Hb(x, z), C = farbe('#d3d2c9'); K.box(x, y - 0.1, z, 0.86, 1.2, 0.34, 1, -0.02, C); K.box(x, y + 1.1, z, 0.92, 0.06, 0.4, 1, -0.02, dunkler(C, 0.92)); K.box(x, y + 0.04, z - 0.172, 0.012, 0.98, 0.006, 1, -0.02, farbe('#8b8a83')); K._ring(eck(x - 0.45, x + 0.45, z - 0.2, z + 0.2), y - 0.5, y + 1.16, 1.1); }
  },
};
