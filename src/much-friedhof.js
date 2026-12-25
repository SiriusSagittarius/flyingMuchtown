/**
 * Hecke rund um den Friedhof an der Zanderstraße (Sven, 24.12.2026, rote Linie im Bild). Der Verlauf ist die Friedhofsgrenze aus OpenStreetMap, sie passt
 * auf die Linie und aufs Luftbild. Wo Wege hineinführen, bleibt eine Lücke. Hängt in much-nachbarn.js wie die Häuser dort.
 */
const GRENZE = [[-56.2, -307.8], [-68.6, -289.9], [-85.2, -265.7], [-109.7, -230.1], [-146.2, -177.3], [-56.6, -136.6], [-13.2, -133.9], [59.9, -146.7], [55.5, -176.6], [89.9, -247.4], [84.1, -253.3], [1.6, -276.3], [-4.6, -278.4], [-38.5, -292.8]];
const TORE = [[25.0, -140.6, 2.4], [-42.1, -135.7, 1.9], [-74.8, -144.9, 1.4], [-108.7, -160.3, 1.4], [-5.2, -278.6, 1.5]];      // Wege: x, z, halbe Breite der Lücke
const HOCH = 1.75, BREIT = 1.05;

export default {
  name: 'Friedhofshecke', umbauen: () => ({ id: 'friedhofshecke' }),
  bauen(B) {
    GRENZE.forEach((a, i) => {
      const b = GRENZE[(i + 1) % GRENZE.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], P = (s) => [a[0] + t[0] * s, a[1] + t[1] * s];
      let frei = [[0, l]]; for (const [x, z, h] of TORE) { const s = (x - a[0]) * t[0] + (z - a[1]) * t[1], quer = Math.abs((x - a[0]) * t[1] - (z - a[1]) * t[0]); if (quer < 1.2 && s > -h && s < l + h) frei = frei.flatMap(([u, v]) => (s + h <= u || s - h >= v ? [[u, v]] : [[u, s - h], [s + h, v]].filter(([p, q]) => q - p > 0.3))); }
      for (const [u, v] of frei) { const n = Math.ceil((v - u) / 5); for (let k = 0; k < n; k++) { const p = P(u + (v - u) * k / n), q = P(u + (v - u) * (k + 1) / n), y = (s) => B.Hb(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s); B.hecke(p, q, BREIT, (s) => y(s) - 0.1, (s, w) => y(s) + HOCH + 0.04 * Math.sin(s * 9 + k) - 0.05 * w * w, '#5b7d39', { g: 0.5, dichte: 5, deckung: 0.6 }); } }
    });
  },
};
