/** Gemeinsame Teile für Hauptstraße 28, Kirchplatz und Dr.-Wirtz-Straße (Svens Fotos vom 26.12.2026): Fachwerk je Geschoss, Fenster, Traufe. */
import { farbe, wand, finde, xz, begraben, linieWeg, ohneGaube, teile } from './much-strasse.js?v=3';
import { seite, bisDach, kante, gitter, schrift } from './much-lindenteile.js?v=4';
import { loch, sprossen, stufen, griff, kuebel } from './much-nord37.js?v=9';
export { farbe, wand, finde, xz, begraben, linieWeg, ohneGaube, teile, seite, bisDach, kante, gitter, schrift, loch, sprossen, stufen, griff, kuebel };

export const WS = farbe('#f1f0eb'), RA = farbe('#f4f3ef'), ZI = farbe('#8b8f90'), DS = farbe('#6c727b'), DA = farbe('#5c5f63');
/** Fenster mit weißer Umrandung (r breit, v vor der Wand) und Fensterbank */
export const fen = (a, e, u, h, bild, { r = 0.09, v = 0.05, tief = 0.1, col = RA, bank = RA, ...m } = {}) => ({ q: [a, e, u, h], bild, tief, col, fasche: r ? { b: r, v, col, ohne: bank ? [0] : [] } : undefined, bank: bank && { col: bank, vor: v + 0.05, dick: 0.06, ueber: r + 0.02 }, ...m });
/** Fachwerk eines Geschosses: Pfosten an den Fenstern und dazwischen, Riegel unter und neben den Fenstern, Streben [s0, s1, Richtung] */
export function geschoss(B, W, { s0 = 0, s1 = W.l, y0, y1, fenster = [], mehr = [], streben = [], riegel = [], col, b = 0.15, o = 0.03, rand = 0.1, weit = 1.15 }) {
  const F = fenster.map(([a, e, u, h]) => [a - rand, e + rand, u - rand, h + rand]), P = [s0 + b / 2, s1 - b / 2, ...mehr]; for (const [a, e] of F) P.push(a - b / 2, e + b / 2);
  const frei = (s) => s > s0 && s < s1 && !streben.some(([a, e]) => s > a + 0.05 && s < e - 0.05); let Q = P.filter((s) => s >= s0 && s <= s1).sort((p, q) => p - q).filter((s, i, l) => !i || s - l[i - 1] > 0.12);
  for (let i = 0; i + 1 < Q.length; i++) { const d = Q[i + 1] - Q[i], m = (Q[i] + Q[i + 1]) / 2; if (d > weit * 1.35 && !F.some(([a, e]) => m > a && m < e) && frei(m)) Q.splice(i + 1, 0, m); }
  const u = F.length ? Math.min(...F.map((f) => f[2])) : y0 + (y1 - y0) * 0.35, h = F.length ? Math.max(...F.map((f) => f[3])) : y1 - 0.5;
  const R = [y0 + b / 2, u - b / 2, ...(F.length && h - u > 0.9 ? [(u + h) / 2] : []), ...(y1 - h > 0.45 ? [h + b / 2] : []), ...riegel];
  gitter(B, W, { s0, s1, y0, y1, pfosten: Q, riegel: R, frei: F, streben: streben.map(([a, e, r]) => (r > 0 ? [a, y0 + b, e, y1 - b * 0.6] : [e, y0 + b, a, y1 - b * 0.6])), col, b, o });
  for (const [a, z] of [[0, 1]]) B.fachwerk(W, [{ von: [s0, Math.min(y1, W.oben ? kante(W, s0) : y1) - b / 2 - a], bis: [s1, Math.min(y1, W.oben ? kante(W, s1) : y1) - b / 2 - a], b: b * z }], col, o + 0.02);
}
/** Traufe: Brett, Dachrand und Rinne, folgt der Dachkante */
export function traufe(B, W, { u = 0.35, dach = DA, brett = RA, rinne = ZI, stoff = 'pfanne', st = 0.55, s0 = -0.05, s1 = W.l + 0.05 } = {}) {
  const k = (s) => kante(W, Math.min(W.l, Math.max(0, s))) + 0.02, a = k(s0), e = k(s1);
  B.schraege(stoff, [W.E(s0, a - u * st, u), W.E(s1, e - u * st, u), W.E(s1, e + 0.05, -0.1), W.E(s0, a + 0.05, -0.1)], dach, { unten: brett, tief: 0.1 }); B.rinne(W.E(s0, a - u * st, u + 0.06), W.E(s1, e - u * st, u + 0.06), 0.065, rinne);
}
/** Glasdach auf zwei Haltern über einer Tür */
export function glasdach(B, W, s0, s1, y, t = 0.75) { const { K } = B, E = farbe('#6f767a'); B.schraege('K', [W.E(s0, y - 0.1, t), W.E(s1, y - 0.1, t), W.E(s1, y, 0.02), W.E(s0, y, 0.02)], farbe('#b9c9cf'), { unten: farbe('#a3b4ba'), tief: 0.02, fest: false }); for (const s of [s0 + 0.2, s1 - 0.2]) K.stange(W.E(s, y - 0.25, 0.02), W.E(s, y - 0.12, t * 0.7), 0.014, E, { n: 5 }); }
export const platzbilder = {
  name: 'Fensterbilder Kirchplatz', platz: true, umbauen: () => ({}), bauen() {},
  felder: { pf2: [1.0, 1.3, 90], pf4: [0.95, 1.15, 90], pfr: [1.0, 1.45, 80], pfh: [0.75, 1.5, 80], pfk: [0.75, 1.1, 80], pf28: [1.05, 1.35, 90] },
  malen(feld) {
    const N = (n, o) => feld(n, (p, b, h) => p.fenster(0, 0, b, h, { d: 0.08, f: '#f4f3ef', glas: ['#5d676c', '#2b3135'], ...o }));
    N('pf2', { fl: 2, stoff: 'halb' }); N('pf4', { fl: 2, spr: [0, 1] }); N('pfh', { fl: 1, spr: [1, 2] }); N('pfk', { fl: 1, stoff: 'store' }); N('pf28', { fl: 2, stoff: 'store', d: 0.07 });
    feld('pfr', (p, b, h) => { p.R(0, 0, b, h, '#f4f3ef'); p.R(0.06, 0.05, b - 0.12, h - 0.08, '#b3a596'); for (let y = 0.05; y < h - 0.05; y += 0.055) p.R(0.06, y, b - 0.12, 0.014, '#8d7f71'); });
  },
};
