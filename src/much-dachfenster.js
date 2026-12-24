/**
 * Dachfenster in Much, von Sven mit dem Mal-Besen gesetzt (24.12.2026): je vier Ecken auf der Dachfläche, rundherum ein Rahmen aus dunklem Blech.
 *   buildDachfenster() → { group, obstacles }
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=3';

/** Ecken [x, y, z] wie auf der Marke: erst die untere Kante, dann die obere. */
const FENSTER = [
  [[250.77, 4.66, -36.24], [249.92, 4.66, -36.26], [249.9, 6.0, -35.01], [250.75, 6.0, -35.0]],          // Marke 23, Hauptstraße 28, Nordseite
  [[250.74, 2.65, -38.1], [250.05, 2.65, -38.11], [250.04, 3.96, -36.9], [250.72, 3.96, -36.89]],        // Marke 24, darunter
];

export function buildDachfenster() {
  const rahmen = new Teil(), glas = new Teil(), group = new THREE.Group();
  const BLECH = new THREE.Color('#3b4046'), DICHT = new THREE.Color('#24272b');
  const plus = (a, b, s) => a.map((v, i) => v + b[i] * s), minus = (a, b) => a.map((v, i) => v - b[i]), lang = (a) => Math.hypot(...a), eins = (a) => a.map((v) => v / lang(a));
  const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (const E of FENSTER) {
    const mitte = E.reduce((s, p) => plus(s, p, 0.25), [0, 0, 0]);
    const u = eins(minus(E[1], E[0])), hoch = minus(plus(E[2], E[3], 1), plus(E[0], E[1], 1)), v = eins(plus(hoch, u, -(hoch[0] * u[0] + hoch[1] * u[1] + hoch[2] * u[2])));
    let n = kreuz(u, v); if (n[1] < 0) n = n.map((w) => -w);
    const b = lang(minus(E[1], E[0])) / 2, h = lang(hoch) / 4;
    const P = (a, c, t) => plus(plus(plus(mitte, u, a), v, c), n, t);
    const ring = (b0, h0, b1, h1, t0, t1, col) => {                          // Streifen zwischen zwei Rechtecken, außen b0 × h0 in Höhe t0
      const A = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let k = 0; k < 4; k++) {
        const [i, j] = A[k], [x, y] = A[(k + 1) % 4], q = [P(i * b0, j * h0, t0), P(x * b0, y * h0, t0), P(x * b1, y * h1, t1), P(i * b1, j * h1, t1)];
        const weg = plus(u.map((w) => w * (i + x) / 2), v, (j + y) / 2), N = Math.abs(t1 - t0) < 1e-6 ? n : t1 > t0 ? weg : weg.map((w) => -w);
        rahmen.quad(...q, N, col);
      }
    };
    ring(b + 0.05, h + 0.05, b + 0.05, h + 0.05, -0.12, 0.07, BLECH);         // Seiten außen
    ring(b + 0.05, h + 0.05, b - 0.03, h - 0.03, 0.07, 0.07, BLECH);          // Rahmen
    ring(b - 0.03, h - 0.03, b - 0.03, h - 0.03, 0.07, 0.05, DICHT);          // Kante zur Scheibe
    glas.quad(P(-b + 0.03, -h + 0.03, 0.05), P(b - 0.03, -h + 0.03, 0.05), P(b - 0.03, h - 0.03, 0.05), P(-b + 0.03, h - 0.03, 0.05), n);
  }
  group.name = 'muchDachfenster';
  const stoffe = [new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.MeshStandardMaterial({ color: '#5f7d95', roughness: 0.12, metalness: 0.35 })];
  [rahmen, glas].forEach((t, i) => { const m = t.mesh(stoffe[i]); m.receiveShadow = true; m.name = 'dachfenster_' + ['rahmen', 'glas'][i]; group.add(m); });
  group.userData.dispose = () => { for (const m of group.children) m.geometry.dispose(); for (const m of stoffe) m.dispose(); };
  return { group, obstacles: [] };
}
