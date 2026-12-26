/**
 * Geometrie sparsam ablegen: gleiche Ecken nur einmal (Index), Normalen in 1 Byte und Farben in 2 Byte je Wert statt 4.
 * Das braucht rund die Hälfte an Speicher und die Grafikkarte rechnet weniger Ecken.
 */
import * as THREE from 'three';

const halb = THREE.DataUtils.toHalfFloat;
export const normalen8 = (n, anzahl) => {
  const a = new Int8Array(anzahl * 4);
  for (let i = 0; i < anzahl; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, n[i * 3 + k])) * 127);
  return new THREE.BufferAttribute(a, 4, true);
};
/** Farben dürfen über 1 liegen (aufgehellte Wände), darum halbe Genauigkeit statt 0–255 */
export const halbe = (c, breite) => { const a = new Uint16Array(c.length); for (let i = 0; i < c.length; i++) a[i] = halb(c[i]); return new THREE.Float16BufferAttribute(a, breite); };

/**
 * Lose Dreiecke → Geometrie mit Index. p, n: je Ecke 3 Zahlen, uv: 2, c: 3 (oder leer).
 * Verglichen wird nur mit den letzten sechs Ecken: Vierecke und Rohre teilen sich dort ihre Kanten, das geht ohne Suchtabelle.
 */
export const knappeGeometrie = (p, n, uv, c) => ausDaten(knappeDaten(p, n, uv, c));
export function knappeDaten(p, n, uv, c) {
  const m = p.length / 3, farbig = c.length === p.length, idx = m > 65535 ? new Uint32Array(m) : new Uint16Array(m), wahl = new Uint32Array(m);
  let k = 0;
  for (let i = 0; i < m; i++) {
    const a = i * 3, u = i * 2; let da = -1;
    for (let j = k - 1; j >= 0 && j >= k - 6; j--) {
      const q = wahl[j], b = q * 3, v = q * 2;
      if (p[a] === p[b] && p[a + 1] === p[b + 1] && p[a + 2] === p[b + 2] && n[a] === n[b] && n[a + 1] === n[b + 1] && n[a + 2] === n[b + 2] && uv[u] === uv[v] && uv[u + 1] === uv[v + 1]
        && (!farbig || (c[a] === c[b] && c[a + 1] === c[b + 1] && c[a + 2] === c[b + 2]))) { da = j; break; }
    }
    if (da < 0) { da = k; wahl[k++] = i; }
    idx[i] = da;
  }
  const P = new Float32Array(k * 3), N = new Int8Array(k * 4), U = new Float32Array(k * 2), C = farbig ? new Uint16Array(k * 3) : null;
  for (let j = 0; j < k; j++) {
    const a = wahl[j] * 3, u = wahl[j] * 2;
    for (let d = 0; d < 3; d++) { P[j * 3 + d] = p[a + d]; N[j * 4 + d] = Math.round(Math.max(-1, Math.min(1, n[a + d])) * 127); if (C) C[j * 3 + d] = halb(c[a + d]); }
    U[j * 2] = uv[u]; U[j * 2 + 1] = uv[u + 1];
  }
  const F = !C && c.length ? Float32Array.from({ length: k * 3 }, (_, j) => c[wahl[j / 3 | 0] * 3 + j % 3] ?? 1) : null;
  return { P, N, U, C, F, I: k > 65535 || idx instanceof Uint16Array ? idx : new Uint16Array(idx) };
}
/** Geometrie aus den Zahlenreihen (auch aus gespeicherten) */
export function ausDaten({ P, N, U, C, F, I }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  if (C) g.setAttribute('color', new THREE.Float16BufferAttribute(C, 3)); else if (F) g.setAttribute('color', new THREE.BufferAttribute(F, 3));
  g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
  return g;
}

/** Teilt lose Dreiecke in Felder von `feld` Metern, damit nur gezeichnet wird, was im Blick liegt → [{ p, n, uv, c }] */
export function zerlegen({ p, n, uv, c }, feld = 64, ab = 9000) {
  if (p.length < ab * 3) return [{ p, n, uv, c }];
  const alle = new Map(), farbig = c.length === p.length;
  for (let i = 0; i < p.length; i += 9) {
    const key = Math.floor((p[i] + p[i + 3] + p[i + 6]) / 3 / feld) * 4096 + Math.floor((p[i + 2] + p[i + 5] + p[i + 8]) / 3 / feld);
    let t = alle.get(key); if (!t) alle.set(key, t = { p: [], n: [], uv: [], c: [] });
    for (let k = i; k < i + 9; k++) { t.p.push(p[k]); t.n.push(n[k]); if (farbig) t.c.push(c[k]); }
    for (let k = i / 3 * 2, e = k + 6; k < e; k++) t.uv.push(uv[k]);
  }
  return [...alle.values()];
}
