/**
 * Blattwerk für Much: Hecken und Sträucher aus Karten voller Blätter auf einer runden Hülle, innen ein dunkler Kern. Die Farbe kommt aus den
 * Eckenfarben, das Bild (laubBild) ist grau. Benutzt von much-villa.js und much-gruen.js.
 *
 * blattwerk(K, laub, r) → { karte, strauch, hecke }; K = Kleinteile (Kerne und Hindernisse), laub = Teil für die Blattkarten,
 * r = Zufall 0 … 1. Der Stoff zu laub: MeshLambertMaterial({ map: laubBild(), vertexColors: true, alphaTest: 0.5, side: DoubleSide }).
 */
import * as THREE from 'three';
import { farbe } from './much-kleinteile.js?v=1';

const zufall = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
/** Zweige mit Blättern in Grau, rundherum frei und unregelmäßig; die Farbe kommt aus den Eckenfarben. */
export function laubBild() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = zufall(5), F = [[128, 128, 74], [70, 92, 46], [186, 84, 48], [84, 184, 50], [180, 176, 52], [128, 52, 36], [48, 140, 34], [212, 132, 32], [132, 214, 32]];
  const blatt = (x, y, w, l, b, t) => {
    const ex = Math.cos(w), ey = Math.sin(w), f = (a) => { g.beginPath(); g.moveTo(x - ex * l, y - ey * l); g.quadraticCurveTo(x - ey * b, y + ex * b, x + ex * l, y + ey * l); g.quadraticCurveTo(x + ey * b * a, y - ex * b * a, x - ex * l, y - ey * l); g.fill(); };
    g.fillStyle = `rgb(${t | 0},${t | 0},${t | 0})`; f(1); g.fillStyle = 'rgba(255,255,255,0.14)'; f(0);
  };
  for (let i = 0; i < 330; i++) {
    const [fx, fy, fr] = F[i < 70 ? 0 : Math.floor(r() * F.length)], w = r() * 6.283, d = Math.sqrt(r()) * fr;
    blatt(fx + Math.cos(w) * d, fy + Math.sin(w) * d, r() * 6.283, 10 + r() * 9, 7 + r() * 5, 122 + r() * 60 + (i / 330) * 73);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function blattwerk(K, laub, r) {
  const karte = (p, n, g, ton) => {                                  // p Mitte, n Richtung nach außen, g Kantenlänge
    const q = [n[0] + (r() - 0.5) * 1.1, n[1] + (r() - 0.5) * 1.1, n[2] + (r() - 0.5) * 1.1], l = Math.hypot(...q) || 1, m = q.map((v) => v / l);
    let u = Math.abs(m[1]) > 0.9 ? [1, 0, 0] : [m[2], 0, -m[0]]; const lu = Math.hypot(...u); u = u.map((v) => v / lu);
    const v = [m[1] * u[2] - m[2] * u[1], m[2] * u[0] - m[0] * u[2], m[0] * u[1] - m[1] * u[0]], w = r() * 6.283, c = Math.cos(w) * g / 2, s = Math.sin(w) * g / 2;
    const E = (a, b) => [0, 1, 2].map((k) => p[k] + u[k] * a + v[k] * b), N = [n[0] * 0.7, n[1] * 0.7 + 0.6, n[2] * 0.7], ln = Math.hypot(...N);
    laub.quad(E(c - s, s + c), E(-c - s, -s + c), E(-c + s, -s - c), E(c + s, s - c), N.map((k) => k / ln), ton, [0, 0], [1, 0], [1, 1], [0, 1]);
  };
  const kugel = (x, y, z, rx, ry, rz, D) => {
    const R = 6, S = 8, Q = (i, j) => { const a = i / R * Math.PI, b = j / S * Math.PI * 2; return [x + Math.sin(a) * Math.cos(b) * rx, y + Math.cos(a) * ry, z + Math.sin(a) * Math.sin(b) * rz]; };
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) {
      const a = Q(i, j), b = Q(i, j + 1), c = Q(i + 1, j + 1), d = Q(i + 1, j), m = [(a[0] + c[0]) / 2 - x, (a[1] + c[1]) / 2 - y, (a[2] + c[2]) / 2 - z], l = Math.hypot(...m) || 1, N = m.map((v) => v / l);
      if (i) K.tri(a, b, d, N, D); if (i < R - 1) K.tri(b, c, d, N, D);
    }
  };
  /** Strauch um (x, y, z) mit den Halbmessern rx, ry, rz aus mehreren Ballen; dichte = Blattkarten je Quadratmeter Hülle */
  const strauch = (x, y, z, rx, ry, rz, hex, { g = 0.36, dichte = 13, unten = -0.6, kern = true, ballen = 6 } = {}) => {
    const C = farbe(hex), B = [[0, 0, 0, kern ? 0.8 : 1]];
    if (kern) for (let i = 0, w = r() * 6; i < ballen; i++, w += 6.283 / ballen + r() * 0.5) { const e = 0.4 + r() * 0.16; B.push([Math.cos(w) * rx * e, (r() * 0.95 - 0.4) * ry * 0.55, Math.sin(w) * rz * e, 0.5 + r() * 0.14]); }
    for (const [bx, by, bz, s] of B) {
      const a = rx * s, b = ry * s, c = rz * s, n = Math.round(dichte * 4 * Math.PI * (((a * b) ** 1.6 + (a * c) ** 1.6 + (b * c) ** 1.6) / 3) ** (1 / 1.6));
      for (let i = 0; i < n; i++) {
        const h = 1 - 2 * (i + 0.5) / n, w = i * 2.39996, q = Math.sqrt(1 - h * h), d = [Math.cos(w) * q, h, Math.sin(w) * q], k = 0.93 + r() * 0.15, p = [bx + d[0] * a * k, by + d[1] * b * k, bz + d[2] * c * k];
        if (p[1] < unten * ry || B.some((o) => o[3] !== s && ((p[0] - o[0]) / rx) ** 2 + ((p[1] - o[1]) / ry) ** 2 + ((p[2] - o[2]) / rz) ** 2 < (o[3] * 0.88) ** 2)) continue;
        const N = [d[0] / a, d[1] / b, d[2] / c], l = Math.hypot(...N), tief = Math.min(1, Math.hypot(p[0] / rx, p[1] / ry, p[2] / rz));      // Mulden zwischen den Ballen sind dunkler
        karte([x + p[0], y + p[1], z + p[2]], N.map((v) => v / l), g * (0.75 + r() * 0.55), C.clone().multiplyScalar((0.35 + 0.5 * tief + 0.3 * (p[1] / ry + 1) / 2) * (0.82 + r() * 0.36)));
      }
    }
    if (kern) kugel(x, y, z, rx * 0.74, ry * 0.74, rz * 0.74, C.clone().multiplyScalar(0.3));
  };
  /** Hecke mit eckigem Schnitt: a → b, Breite, Unterkante und Oberkante als Funktion von (Anteil, quer −1 … 1) */
  const hecke = (a, b, breite, unten, oben, hex, { g = 0.36, dichte = 13, deckung = 0.9 } = {}) => {
    const C = farbe(hex), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], q = [-t[1], t[0]], P = (s, w, y) => [a[0] + t[0] * s + q[0] * w * breite / 2, y, a[1] + t[1] * s + q[1] * w * breite / 2];
    const farb = (f) => C.clone().multiplyScalar(f * (0.8 + r() * 0.4));
    const hmax = Math.max(oben(0, -1), oben(0, 1), oben(1, 0), oben(0.5, 1)) - unten(0.5);
    for (const w of [-1, 1]) for (let i = 0; i < l * hmax * dichte * 1.6; i++) { const s = r() * l, f = r(), u = unten(s / l), o = oben(s / l, w); karte(P(s, w * (0.94 + r() * 0.12), u + (o - u) * f), [q[0] * w, 0.15, q[1] * w], g * (0.75 + r() * 0.5), farb(0.62 + 0.36 * f)); }
    for (let i = 0; i < l * breite * dichte * 1.8; i++) { const s = r() * l, w = r() * 2 - 1; karte(P(s, w, oben(s / l, w) - 0.08 + r() * 0.14), [0, 1, 0], g * (0.8 + r() * 0.5), farb(1.03)); }
    for (const s of [0, l]) for (let i = 0; i < breite * hmax * dichte * 1.8; i++) { const w = r() * 2 - 1, f = r(), u = unten(s / l), o = oben(s / l, w); karte(P(s, w, u + (o - u) * f), [t[0] * (s ? 1 : -1), 0.15, t[1] * (s ? 1 : -1)], g, farb(0.66 + 0.3 * f)); }
    const D = C.clone().multiplyScalar(0.28), n = Math.max(1, Math.round(l / 1.5));
    for (let i = 0; i < n; i++) {
      const s0 = l * i / n + (i ? 0 : 0.1), s1 = l * (i + 1) / n - (i === n - 1 ? 0.1 : 0), E = (s, w, o) => P(s, w * 0.84, o ? oben(s / l, w) - 0.24 : unten(s / l));
      K.quad(E(s0, -1, 1), E(s1, -1, 1), E(s1, 1, 1), E(s0, 1, 1), [0, 1, 0], D.clone().multiplyScalar(0.5));
      for (const w of [-1, 1]) K.quad(E(s0, w, 0), E(s1, w, 0), E(s1, w, 1), E(s0, w, 1), [q[0] * w, 0, q[1] * w], D);
      if (!i) K.quad(E(s0, -1, 0), E(s0, 1, 0), E(s0, 1, 1), E(s0, -1, 1), [-t[0], 0, -t[1]], D);
      if (i === n - 1) K.quad(E(s1, -1, 0), E(s1, 1, 0), E(s1, 1, 1), E(s1, -1, 1), [t[0], 0, t[1]], D);
    }
    K._ring([P(0, -1, 0), P(l, -1, 0), P(l, 1, 0), P(0, 1, 0)].map((p) => [p[0], p[2]]), unten(0.5) - 1, Math.max(oben(0.5, -1), oben(0.5, 1)), deckung);
  };
  return { karte, strauch, hecke };
}
