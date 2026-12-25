/**
 * Laubbäume nach Svens Fotos: gerader oder schiefer Stamm mit Borke, sichtbare Äste, Krone aus Blattballen. Blattkarten stehen nur dort, wo kein anderer
 * Ballen davorliegt, sonst werden es zu viele. Benutzt von den Häusern Hauptstraße 50 bis 56 (gleiche Bauart wie in much-zeithstrasse.js).
 *
 * baeume(B) → { krone(ballen, hex, g, dichte), baum(x, z, { h, frei, rad, stamm, hex, … }) }
 */
import { farbe } from './much-strasse.js?v=1';

export const baeume = (B) => {
  const { K, r, Hb } = B, G = {};
  /** ballen = [[x, y, z, Halbmesser, halbe Höhe, Ton], …] */
  G.krone = (L, hex, g, dichte, innen = 0.72) => {
    const C = farbe(hex);
    for (const b of L) {
      const [x, y, z, a, h, ton] = b, n = Math.round(dichte * 4 * Math.PI * ((2 * (a * h) ** 1.6 + (a * a) ** 1.6) / 3) ** 0.625), dreh = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const c = 1 - 2 * (i + 0.5) / n, w = i * 2.39996 + dreh, s = Math.sqrt(1 - c * c), d = [Math.cos(w) * s, c, Math.sin(w) * s], k = 0.92 + r() * 0.16, p = [x + d[0] * a * k, y + d[1] * h * k, z + d[2] * a * k];
        if (L.some((o) => o !== b && ((p[0] - o[0]) / o[3]) ** 2 + ((p[1] - o[1]) / o[4]) ** 2 + ((p[2] - o[2]) / o[3]) ** 2 < innen)) continue;
        const N = [d[0] / a, d[1] / h, d[2] / a], l = Math.hypot(...N); B.karte(p, N.map((v) => v / l), g * (0.75 + r() * 0.55), C.clone().multiplyScalar(ton * (0.85 + 0.15 * (c + 1)) * (0.82 + r() * 0.36)));
      }
    }
  };
  /** h = Höhe, frei = Höhe des ersten Astes, rad = Halbmesser der Krone, stamm = Halbmesser des Stamms, neigung = [x, z] so weit steht die Spitze neben dem Fuß, mitte = Versatz der Krone */
  G.baum = (x, z, { h = 11, frei = 3, rad = 3.4, stamm = 0.2, hex = '#7f9a45', rinde = '#6f6458', g = 0.8, dichte = 2.2, y = Hb(x, z), neigung = [0, 0], mitte = [0, 0], kern = true } = {}) => {
    const C = farbe(rinde), O = h - frei, w0 = r() * 6.28, L = [], M = (f, d = 0, w = 0) => { const q = Math.max(0, frei + O * f) / h; return [x + neigung[0] * q + mitte[0] * Math.min(1, Math.max(0, f + 0.1) * 2.2) + Math.cos(w) * d, y + frei + O * f, z + neigung[1] * q + mitte[1] * Math.min(1, Math.max(0, f + 0.1) * 2.2) + Math.sin(w) * d]; };
    const fuss = [x, y - 0.3, z], a0 = [x + neigung[0] * 0.4 / h, y + 0.4, z + neigung[1] * 0.4 / h]; K.stange(fuss, a0, stamm * 1.45, C, { n: 11, r1: stamm * 1.08, enden: false }); K.stange(a0, M(-0.02), stamm * 1.08, C, { n: 11, r1: stamm * 0.86, enden: false }); K.stange(M(-0.02), M(0.32), stamm * 0.86, C, { n: 9, r1: stamm * 0.5, enden: false }); K.stange(M(0.32), M(0.88), stamm * 0.5, C, { n: 6, r1: 0.03, enden: false });
    for (let i = 0; i < 9; i++) {                                          // Äste: erst flach hinaus, dann hoch
      const w = w0 + i * 2.4, f = i * 0.06 - 0.02, l = rad * (0.88 - f * 0.6), a = M(f), b = [a[0] + Math.cos(w) * l * 0.5, a[1] + l * 0.3, a[2] + Math.sin(w) * l * 0.5], e = [a[0] + Math.cos(w + 0.12) * l, a[1] + l * 0.5, a[2] + Math.sin(w + 0.12) * l];
      K.stange(a, b, stamm * 0.4, C, { n: 6, r1: stamm * 0.24, enden: false }); K.stange(b, e, stamm * 0.24, C, { n: 5, r1: 0.018, enden: false }); K.stange(b, [b[0] + Math.cos(w - 0.7) * l * 0.4, b[1] + l * 0.34, b[2] + Math.sin(w - 0.7) * l * 0.4], stamm * 0.16, C, { n: 4, r1: 0.014, enden: false });
    }
    for (const [f, w, n, q, t] of [[0.1, 0.72, 7, 0.36, 0.13], [0.3, 0.7, 7, 0.4, 0.16], [0.53, 0.55, 6, 0.4, 0.17], [0.75, 0.33, 4, 0.36, 0.15], [0.9, 0, 1, 0.32, 0.12]]) for (let i = 0; i < n; i++) { const p = M(f + (r() - 0.5) * 0.09, rad * w * (0.88 + r() * 0.24), w0 + f * 9 + i * 6.283 / n); L.push([...p, rad * q * (0.86 + r() * 0.26), O * t * (0.86 + r() * 0.3), 0.8 + f * 0.36 + r() * 0.12]); }
    L.push([...M(0.44), rad * 0.42, O * 0.3, 0.75]); G.krone(L, hex, g, dichte); if (kern) B.strauch(...M(0.42), rad * 0.62, O * 0.34, rad * 0.62, hex, { dichte: 0, ballen: 0 });
    K.hindKreis(x + neigung[0] * 0.2, z + neigung[1] * 0.2, stamm + 0.1, y - 0.3, y + h * 0.7, 0.7);
  };
  /** dichter hoher Busch oder junger Baum, vom Boden an belaubt */
  G.busch = (x, z, { h = 5, rad = 2, hex = '#6f9142', g = 0.6, dichte = 2.6, y = Hb(x, z), hart = true } = {}) => {
    const L = [], w0 = r() * 6.28; for (const [f, w, n, q, t] of [[0.2, 0.5, 5, 0.55, 0.22], [0.48, 0.46, 5, 0.55, 0.22], [0.76, 0.3, 3, 0.46, 0.2], [0.9, 0, 1, 0.36, 0.12]]) for (let i = 0; i < n; i++) { const a = w0 + f * 9 + i * 6.283 / n, d = rad * w * (0.85 + r() * 0.3); L.push([x + Math.cos(a) * d, y + h * (f + (r() - 0.5) * 0.07), z + Math.sin(a) * d, rad * q * (0.88 + r() * 0.24), h * t, 0.76 + f * 0.36 + r() * 0.14]); }
    G.krone(L, hex, g, dichte); B.strauch(x, y + h * 0.46, z, rad * 0.86, h * 0.5, rad * 0.86, hex, { dichte: 0, ballen: 0 }); K.stange([x, y - 0.3, z], [x, y + h * 0.4, z], 0.1, farbe('#5f554a'), { n: 7 }); if (hart) K.hindKreis(x, z, rad * 0.55, y - 0.3, y + h * 0.8, 0.8);
  };
  return G;
};
