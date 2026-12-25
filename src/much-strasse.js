/**
 * Gemeinsame Teile für die Häuser auf der rechten Seite der Hauptstraße, vom Lindenhof hinauf bis Nr. 76, nach Svens 30 Street-View-Bildern vom
 * 24.12.2026: Werkzeuge zum Umbauen, Fensterbilder für alle (bilder) und Bauteile, die oft vorkommen (teile(B)).
 * Wandrahmen wie überall: s läuft von links nach rechts, von außen gesehen; an der Straße also von Osten nach Westen.
 */
import { farbe, dunkler, wand, prismen } from './much-hausbau.js?v=3';
export { farbe, dunkler, wand, prismen };

export const finde = (h, k) => h.find((b) => b.id.endsWith(k));
export const xz = (X, s, o) => { const p = X.E(s, 0, o); return [p[0], p[2]]; };
/** Wände unter die Erde; wenn([[x, z], …]) wählt aus */
export const begraben = (b, wenn = () => true) => { b.w = b.w.map((p) => { const q = []; for (let i = 0; i < p.length; i += 3) q.push([p[i], p[i + 2]]); return wenn(q) ? p.map((v, i) => (i % 3 === 1 ? -40 + v * 0.001 : v)) : p; }); };
/** alle Wände, die auf der Linie von a nach e liegen, unter die Erde */
export const linieWeg = (b, a, e) => { const X = wand(a, e); begraben(b, (q) => q.every(([x, z]) => { const [s, o] = X.lage(x, z); return Math.abs(o) < 0.12 && s > -0.12 && s < X.l + 0.12; })); };
export const ohneGaube = (gauben, b, wenn = () => true) => { for (const g of [gauben?.haus, gauben?.kamine]) if (g?.[b.id]) g[b.id] = g[b.id].filter((q) => !wenn(q)); };

const WS = '#f1f0ec', GR = '#8d9398', DK = '#3a3f44';
export const bilder = {
  name: 'Fensterbilder', umbauen: () => ({}), bauen() {},
  felder: { st1: [0.9, 1.4, 80], st2: [1.25, 1.4, 80], st2b: [1.25, 1.4, 80], st3: [1.9, 1.4, 70], st6: [1.05, 1.5, 90], stg: [1.5, 1.2, 90], sg1: [0.9, 1.4, 80], sg2: [1.25, 1.4, 80], sg3: [1.9, 1.4, 70], sd1: [0.9, 1.4, 80], sd2: [1.25, 1.4, 80], sro: [1.2, 1.4, 60], srh: [1.2, 1.4, 60], srb: [1.2, 1.4, 60], sft: [2, 2.5, 70] },
  malen(feld) {
    const rollo = (p, x, y, b, h, f) => { for (let k = y; k < y + h - 0.02; k += 0.055) { p.R(x, k, b, 0.055, f); p.R(x, k + 0.042, b, 0.013, 'rgba(70,72,74,0.35)'); } };
    const N = (n, o) => feld(n, (p, b, h) => p.fenster(0, 0, b, h, { d: 0.075, glas: ['#76828a', '#363d42'], ...o }));
    N('st1', { f: WS, stoff: 'halb' }); N('st2', { f: WS, fl: 2, stoff: 'halb' }); N('st2b', { f: WS, fl: 2, stoff: 'lamellen', glas: ['#5d676c', '#2f3539'] }); N('st3', { f: WS, fl: 3, stoff: 'halb' }); N('st6', { f: WS, fl: 2, spr: [0, 2], glas: ['#5b666c', '#2a3034'] }); N('stg', { f: WS, fl: 3, spr: [0, 2], glas: ['#69757b', '#343b3f'] });
    N('sg1', { f: GR }); N('sg2', { f: GR, fl: 2, stoff: 'halb' }); N('sg3', { f: GR, fl: 3 }); N('sd1', { f: DK, d: 0.06 }); N('sd2', { f: DK, fl: 2, d: 0.06 });
    feld('sro', (p, b, h) => { p.R(0, 0, b, h, '#e5e4df'); rollo(p, 0.05, 0.03, b - 0.1, h - 0.05, '#d3d4d2'); }); feld('srb', (p, b, h) => { p.R(0, 0, b, h, '#e5e4df'); rollo(p, 0.05, 0.03, b - 0.1, h - 0.05, '#cfc6b0'); });
    feld('srh', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, fl: 2, d: 0.075, glas: ['#5d676c', '#2f3539'] }); rollo(p, 0.05, 0.03, b - 0.1, h * 0.6, '#d3d4d2'); });
    feld('sft', (p, b, h) => { p.R(0, 0, b, h, WS); for (let i = 0; i < 4; i++) { const x = 0.08 + i * 0.465; p.glas(x, 0.09, 0.42, h - 0.3, '#66737a', '#3b4347'); for (let k = 1; k < 4; k++) p.R(x, 0.09 + k * (h - 0.3) / 4, 0.42, 0.03, WS); } p.R(b / 2 - 0.006, 0.05, 0.012, h, 'rgba(60,58,52,0.6)'); });
  },
};

export const teile = (B) => {
  const { K, AUF } = B, T = {}, HELL = farbe('#e9e7e1');
  /** Fenster oder Tür: Lage, Bild; bank = Farbe der Fensterbank, rand = Farbe der Umrandung (b breit) */
  T.f = (s0, s1, y0, y1, bild, { tief = 0.1, col = HELL, bank = null, rand = null, b = 0.08, vor = 0.07, boden } = {}) => ({ q: [s0, s1, y0, y1], bild, tief, col, boden, bank: bank && { col: bank, vor, dick: 0.05, ueber: 0.05 }, fasche: rand && { b, v: 0.02, col: rand, ohne: bank ? [0] : [] } });
  T.reihe = (mitten, b, y0, y1, bild, o) => mitten.map((m, i) => T.f(m - b / 2, m + b / 2, y0, y1, Array.isArray(bild) ? bild[i] : bild, o));
  /** Kastengaube: Front o vor der Wand (negativ = dahinter), unten y0, oben y1, Dach steigt bis hinten = [o, y] */
  T.gaube = (W, { s0, s1, o, y0, y1, hinten: [o2, y2], stoff = 'schiefer', col, seite = col, fenster = [], dach, dachstoff = 'pfanne', ueber = 0.25, unten = farbe('#d9d8d2'), rinne = null }) => {
    B.mauer(stoff, W, [s0, s1, y0, y1], col, fenster, { o, fest: false });
    const X = B.wand(xz(W, s0, o2), xz(W, s0, o)), Y = B.wand(xz(W, s1, o), xz(W, s1, o2)); B.flaeche(stoff, X, [[X.l, y0], [X.l, y1], [0, y2]], { col: seite }); B.flaeche(stoff, Y, [[0, y0], [Y.l, y2], [0, y1]], { col: seite });
    const st = (y2 - y1) / (o - o2), u = ueber, a = y1 + 0.07 - st * u; B.schraege(dachstoff, [W.E(s0 - u, a, o + u), W.E(s1 + u, a, o + u), W.E(s1 + u, y2 + 0.07, o2), W.E(s0 - u, y2 + 0.07, o2)], dach, { unten, tief: 0.14 });
    B.kasten(W, s0 - u, s1 + u, a - 0.15, a + 0.02, o + u - 0.03, o + u, unten); for (const s of [s0 - u, s1 + u]) K.balken(W.E(s, a - 0.07, o + u), W.E(s, y2, o2), 0.03, 0.17, unten); if (rinne) B.rinne(W.E(s0 - u, a - 0.02, o + u + 0.07), W.E(s1 + u, a - 0.02, o + u + 0.07), 0.06, rinne);
  };
  /** waagerechte Schalung vor der Wand: Fläche s0…s1, y0…y1 mit Löchern [[s0, s1, y0, y1], …] und einer Fuge alle d Meter */
  T.schalung = (W, s0, s1, y0, y1, loecher, col, { o = 0.035, d = 0.15 } = {}) => {
    B.flaeche('K', W, [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], { loch: loecher.map(([a, e, u, h]) => [[a, u], [e, u], [e, h], [a, h]]), o, col });
    const fuge = dunkler(col, 0.72); for (let y = y0 + d; y < y1 - 0.03; y += d) { let s = s0; for (const [a, e] of [...loecher.filter((l) => l[2] < y && l[3] > y).sort((p, q) => p[0] - q[0]), [s1, s1]]) { if (a - s > 0.02) K.quad(W.E(s, y, o + 0.004), W.E(a, y, o + 0.004), W.E(a, y + 0.014, o + 0.004), W.E(s, y + 0.014, o + 0.004), W.n, fuge); s = e; } }
    for (const [a, b, u, h] of [[s0 - 0.03, s1 + 0.03, y0 - 0.05, y0 + 0.02], [s0 - 0.03, s1 + 0.03, y1 - 0.02, y1 + 0.05], [s0 - 0.04, s0 + 0.03, y0, y1], [s1 - 0.03, s1 + 0.04, y0, y1]]) B.kasten(W, a, b, u, h, 0, o + 0.02, col);
  };
  T.schild = (W, s0, s1, y0, y1, bild, { o = 0, dick = 0.1, col = farbe('#e8e8e4') } = {}) => { B.kasten(W, s0, s1, y0, y1, o, o + dick, col); if (bild) B.tafel(W, bild, s0, s1, y0, y1, o + dick + 0.006); };
  /** n Stufen vor der Tür, oberste bei y; pod = Tiefe der obersten */
  T.stufen = (W, s0, s1, y, n, { h = 0.17, t = 0.3, o = 0, pod = 0.6, col = farbe('#9a968c'), oben = farbe('#b5b1a6'), unten = y - n * h - 0.6, stoff = 'beton', fest = true } = {}) => { for (let i = 0; i < n; i++) { const d = o + pod + i * t, p = [[s0, o], [s0, d], [s1, d], [s1, o]].map(([s, q]) => xz(W, s, q)); B.stufe(p, y - i * h, unten, col, { stoff, oben }); if (fest) K._ring(p, unten, y - i * h, 1); } };
  /** Traufkasten mit Rinne */
  T.traufe = (W, s0, s1, y, { u = 0.45, h = 0.2, kasten = farbe('#e8e7e2'), rinne = farbe('#9aa0a2') } = {}) => { B.kasten(W, s0, s1, y - h, y, 0, u, kasten); if (rinne) B.rinne(W.E(s0, y, u + 0.07), W.E(s1, y, u + 0.07), 0.07, rinne); };
  /** Dachstreifen, der die amtliche Dachfläche über die Wand hinaus verlängert: y = Höhe an der Wand, st = Steigung */
  T.vordach = (W, s0, s1, y, st, col, { u = 0.45, unten = farbe('#d9d8d2'), rinne = farbe('#9aa0a2'), stoff = 'pfanne' } = {}) => { B.schraege(stoff, [W.E(s0, y - u * st, u), W.E(s1, y - u * st, u), W.E(s1, y + 0.03, -0.03), W.E(s0, y + 0.03, -0.03)], col, { unten, tief: 0.12 }); if (rinne) B.rinne(W.E(s0, y - u * st, u + 0.07), W.E(s1, y - u * st, u + 0.07), 0.07, rinne); };
  /** Ortgang: Dachstreifen über einer Giebelwand G, punkte = [[s, y], …] entlang der Dachkante, u weit */
  T.ortgang = (G, punkte, col, { u = 0.3, brett = farbe('#d9d8d2'), h = 0.2, stoff = 'pfanne' } = {}) => { for (let i = 1; i < punkte.length; i++) { const [a, c] = [punkte[i - 1], punkte[i]]; B.schraege(stoff, [G.E(...a, 0), G.E(...c, 0), G.E(...c, u), G.E(...a, u)].map((p) => [p[0], p[1] + 0.03, p[2]]), col, { unten: brett, tief: 0.1 }); B.fachwerk(G, [{ von: [a[0], a[1] - h / 2], bis: [c[0], c[1] - h / 2], b: h }], brett, u, u - 0.03); } };
  /** freistehende Mauer von a nach b */
  T.mauer = (a, b, dick, y0, y1, stoff, col) => { const X = B.wand(a, b), R = [xz(X, 0, dick), xz(X, X.l, dick), xz(X, X.l, 0), xz(X, 0, 0)]; R.forEach((p, i) => { const w = B.wand(p, R[(i + 1) % 4]); B.mauer(stoff, w, [0, w.l, y0, y1], col, [], { fest: false }); }); B.platte(stoff, R, y1, AUF, dunkler(col, 1.06), true); K._ring(R, y0, y1, 1.2); return X; };
  /** Kopfbaum (geschnittene Linde) */
  T.kopfbaum = (x, z, r = 1) => { const y = B.Hb(x, z), ST = farbe('#6f6757'); K.zug([[x, y - 0.2, z], [x + 0.06, y + 1.5, z], [x - 0.04, y + 3.0, z + 0.05]], 0.19 * r, ST, { n: 8 }); K._ring([[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]], y, y + 3.2, 1); [0.3, 1.6, 2.9, 4.1, 5.3].forEach((w, i) => { const q = 1.05 * r, e = [x + Math.cos(w) * q, y + 3.1 + (i % 2) * 0.55, z + Math.sin(w) * q]; K.stange([x, y + 2.3 + i * 0.12, z], e, 0.09, ST, { n: 6 }); B.strauch(e[0], e[1] + 0.15, e[2], 0.78 * r, 0.6 * r, 0.78 * r, ['#8aa647', '#7d9a3f', '#94ae52'][i % 3], { g: 0.2, dichte: 26 }); }); B.strauch(x, y + 4.4, z, 0.85 * r, 0.7 * r, 0.85 * r, '#8aa647', { g: 0.2, dichte: 26 }); };
  return T;
};
