/**
 * Grünes in Much: die Mittelinseln der Kreisverkehre, die Buschreihe auf der Böschung neben dem Medo (Hauptstraße 44) und die Mauer mit
 * Hecke zwischen dem Gehweg und dem tiefen Hof vor der Hauptstraße 63.
 *
 * Der große Kreisel an der Tankstelle nach Svens Bild (kreisverkeraral) und dem Luftbild: heller Bordstein, vier Plattenwege, dazwischen
 * vier Beete mit niedriger Hecke und Rosen, in der Mitte der runde Sockel mit der Kuh vom Erntefest. Die kleinen Kreisel in Reichenstein:
 * ein Ring aus Pflaster, in der Mitte Büsche und ein Baum.
 *
 * Koordinaten: x = Osten, z = Süden, y = Höhe über Spiel-Null.
 *   gruenGelaende(D)     Gelände unter der großen Insel glätten: das Geländemodell hat dort die Hecken als Buckel; an der Mauer oben und
 *                        unten eben bis an die Mauer (einmal, vor der Höhenfunktion)
 *   hatInsel(x, z)       zeichnet dieses Modul die Insel mit dieser Mitte? Sonst malt nrw-level.js die einfache Scheibe
 *   mitLinien(x, z)      hat der Kreisel den breiten weißen Ring und Striche vor den Einfahrten? (nur der große; malt nrw-level.js)
 *   inselHoehe(x, z)     so hoch liegt man auf einer Insel über dem Gelände, sonst 0
 *   baumAufInsel(x, z)   → [x, z] Platz des Baums in der Mitte einer kleinen Insel, null = kein Baum (große Insel), undefined = keine Insel
 *   buildGruen(Hb, H)    → { group, obstacles }
 */
import * as THREE from 'three';
import { Kleinteile, farbe } from './much-kleinteile.js?v=1';
import { Teil } from './much-tankstelle.js?v=3';
import { blattwerk, laubBild } from './much-blattwerk.js?v=1';

/** Mitte und Halbmesser wie in kreiselInseln (nrw-level.js) aus OpenStreetMap; die erste ist die große */
const INSELN = [[600.6, -30.74, 8.31], [-90.48, 627.13, 4.53], [-9.36, 628.25, 4.45], [203.1, 695.97, 3.96], [91.97, 660.65, 4.45]];
const [GX, GZ, GR] = INSELN[0];
const BORD = 0.2, BEET = 0.36, KERBE = 0.24;                          // Höhen über dem Gelände: Bordstein und Wege, Erde in den Beeten; Breite des Bordsteins innen
/** Beete der großen Insel, aus dem Luftbild: je zwei Kanten am Weg [innen x, z, außen x, z] von der Mitte aus, dazwischen der Bogen */
const BEETE = [
  [[-0.9, -1.7, -1.86, -7.7], [1.06, -1.6, 6.3, -4.7]],
  [[1.75, -0.53, 7.7, -1.5], [0.96, 2.55, 3.1, 7.0]],
  [[-0.53, 2.65, -0.43, 7.5], [-2.65, 1.33, -6.8, 3.7]],
  [[-2.65, -0.1, -7.55, 0.95], [-2.0, -1.6, -4.9, -6.2]],
];
/** Mauer vor dem Hof der Hauptstraße 63: von x0 bis x1, vorn = Fläche zum Hof, hinten = Kante am Gehweg; die Hecke steht ab x = hecke auf dem
 *  Gehweg dahinter, davor eine Brüstung. Im 1-m-Raster ist dort eine Böschung, sie steckt in der Mauer */
const HOF = { x0: -93, x1: -76.6, vorn: -68.04, hinten: -66.95, hecke: -86.2 };
const insel = (x, z) => INSELN.find(([a, b, r]) => Math.abs(x - a) < r + 0.3 && Math.abs(z - b) < r + 0.3 && (x - a) ** 2 + (z - b) ** 2 < (r + 0.1) ** 2);

export const hatInsel = (x, z) => INSELN.some(([a, b]) => Math.hypot(x - a, z - b) < 1.5);
export const mitLinien = (x, z) => Math.hypot(x - INSELN[0][0], z - INSELN[0][1]) < 1.5;

export function inselHoehe(x, z) {
  if (x > 220 && (x < 590 || x > 610 || z < -41 || z > -20)) return 0;
  if (x < -96 || (x < 220 && (z < 620 || z > 701))) return 0;
  const k = insel(x, z);
  if (!k) return 0;
  const d = Math.hypot(x - k[0], z - k[1]);
  return d > k[2] - KERBE ? BORD * Math.min(1, (k[2] + 0.15 - d) / (KERBE + 0.15)) : BORD;
}

export function baumAufInsel(x, z) {
  const k = insel(x, z);
  return !k ? undefined : k === INSELN[0] ? null : [k[0], k[1]];
}

export function gruenGelaende(D) {
  const { x0, z0, nx, scale, hmin } = D.meta.terrain, q = D.q, k = (x, z) => (z - z0) * nx + x - x0;
  // Ebene durch das Gelände der Fahrbahn rundherum
  let n = 0, sh = 0, sx = 0, sz = 0, xx = 0, zz = 0;
  const X0 = Math.floor(GX - GR - 3), X1 = Math.ceil(GX + GR + 3), Z0 = Math.floor(GZ - GR - 3), Z1 = Math.ceil(GZ + GR + 3), rand = [];
  for (let x = X0; x <= X1; x++) for (let z = Z0; z <= Z1; z++) {
    const d = Math.hypot(x - GX, z - GZ);
    if (d > GR + 0.4 && d < GR + 2.6) rand.push([x - GX, z - GZ, hmin + scale * q[k(x, z)]]);
  }
  for (const [x, z, h] of rand) { n++; sh += h; xx += x * x; zz += z * z; }
  const m = sh / n;
  for (const [x, z, h] of rand) { sx += x * (h - m); sz += z * (h - m); }
  for (let x = X0; x <= X1; x++) for (let z = Z0; z <= Z1; z++) {
    if (Math.hypot(x - GX, z - GZ) < GR + 0.4) q[k(x, z)] = Math.round((m + sx / xx * (x - GX) + sz / zz * (z - GZ) - hmin) / scale);
  }
  for (let x = Math.ceil(HOF.x0); x < HOF.x1; x++) {
    const oben = k(x, Math.round(HOF.hinten)), unten = k(x, Math.round(HOF.vorn));
    q[oben] = Math.max(q[oben], q[oben + nx] - Math.round(0.05 / scale));
    if (x > HOF.x0) q[unten] = Math.min(q[unten], q[unten - nx] + Math.round(0.03 / scale));
  }
}

const zufall = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
/** Gehwegplatten 20 × 20 cm in Grau mit einem Hauch Grün; Kachel 0,8 m */
function plattenBild() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = zufall(46);
  g.fillStyle = '#8f908a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const t = 206 + r() * 40;
    g.fillStyle = `rgb(${t - 3 | 0},${t | 0},${t - 6 | 0})`; g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Runder Körper aus Ringen quer zur Achse a: [Weg auf der Achse, Höhe der Mitte, halbe Höhe, halbe Breite]; ton(v, w) = Farbe je Ecke */
function koerper(K, P, grob, ton, n = 16, eckig = 0.86, fein = 1) {
  const ringe = [];                                                      // fein = Zwischenringe, weich durch die angegebenen gelegt
  for (let i = 0; i < grob.length - 1; i++) for (let k = 0; k < fein; k++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((j) => grob[Math.max(0, Math.min(grob.length - 1, i + j))]), t = k / fein;
    ringe.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  ringe.push(grob[grob.length - 1]);
  const hoch = (v) => Math.sign(v) * Math.abs(v) ** eckig;
  const E = ringe.map(([v, y, hy, hs]) => Array.from({ length: n }, (_, k) => { const w = k / n * Math.PI * 2; return P(v, hoch(Math.cos(w)) * hs, y + hoch(Math.sin(w)) * hy); }));
  const N = E.map((R, i) => R.map((p, k) => {
    const a = E[Math.max(0, i - 1)][k], b = E[Math.min(E.length - 1, i + 1)][k], c = R[(k + n - 1) % n], d = R[(k + 1) % n], u = [0, 1, 2].map((j) => b[j] - a[j]), v = [0, 1, 2].map((j) => d[j] - c[j]);
    const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], mitte = P(ringe[i][0], 0, ringe[i][1]), s = m[0] * (p[0] - mitte[0]) + m[1] * (p[1] - mitte[1]) + m[2] * (p[2] - mitte[2]) < 0 ? -1 : 1, l = Math.hypot(...m) || 1;
    return m.map((q) => q * s / l);
  }));
  const C = ringe.map((R, i) => E[i].map((_, k) => ton(R[0], k / n * Math.PI * 2)));
  const ecke = (i, k) => { const p = E[i][k], q = N[i][k], c = C[i][k]; K.p.push(...p); K.n.push(...q); K.uv.push(0, 0); K.c.push(c.r, c.g, c.b); };
  const drei = (A) => {
    const [a, b, c] = A.map(([i, k]) => E[i][k]), u = [0, 1, 2].map((j) => b[j] - a[j]), v = [0, 1, 2].map((j) => c[j] - a[j]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const s = [0, 1, 2].reduce((t, j) => t + m[j] * A.reduce((q, [i, k]) => q + N[i][k][j], 0), 0);
    for (const [i, k] of s < 0 ? [A[0], A[2], A[1]] : A) ecke(i, k);
  };
  for (let i = 0; i + 1 < E.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; drei([[i, k], [i + 1, k], [i + 1, j]]); drei([[i, k], [i + 1, j], [i, j]]); }
}

/** Schwarzbunte Kuh, steht mit den Hufen auf y und schaut nach (dx, dz) */
function kuh(K, x, y, z, dx, dz, s = 0.86) {
  const l = Math.hypot(dx, dz), f = [dx / l, dz / l], P = (v, q, h) => [x + (f[0] * v - f[1] * q) * s, y + h * s, z + (f[1] * v + f[0] * q) * s];
  const W = farbe('#eeece6'), S = farbe('#23211f'), ROSA = farbe('#d9a79b'), HUF = farbe('#3a332c'), HORN = farbe('#cfc4a8');
  const fleck = (v, w) => Math.sin(v * 5.1 + 0.7) + Math.sin(w * 2 + v * 2.3) * 0.9 + Math.sin(w - v * 4.2 + 1.9) * 0.8;
  koerper(K, P, [[-0.79, 0.98, 0.03, 0.03], [-0.76, 0.98, 0.17, 0.15], [-0.64, 0.97, 0.28, 0.25], [-0.5, 0.95, 0.31, 0.29], [-0.32, 0.92, 0.33, 0.31], [-0.12, 0.9, 0.35, 0.34], [0.08, 0.9, 0.36, 0.35], [0.28, 0.91, 0.35, 0.33],
    [0.45, 0.94, 0.33, 0.28], [0.6, 0.99, 0.29, 0.22], [0.74, 1.07, 0.22, 0.165], [0.87, 1.16, 0.17, 0.13], [0.98, 1.22, 0.15, 0.125], [1.08, 1.21, 0.145, 0.12], [1.18, 1.15, 0.125, 0.1], [1.28, 1.08, 0.1, 0.082], [1.36, 1.04, 0.08, 0.075], [1.39, 1.03, 0.02, 0.02]],
  (v, w) => (v > 1.27 ? ROSA : v > 0.95 ? (Math.abs(Math.sin(w) - 0.9) < 0.35 ? W : S) : fleck(v, w) > 0.35 ? S : W), 32, 0.86, 4);
  const bein = (v, q, knie, oben, weiss) => {
    K.stange(P(v, q, oben), P(v + knie, q * 1.05, 0.42), 0.095 * s, weiss ? W : S, { n: 8, r1: 0.055 * s, enden: false });
    K.stange(P(v + knie, q * 1.05, 0.43), P(v + knie * 0.3, q * 1.05, 0.07), 0.052 * s, W, { n: 8, r1: 0.046 * s, enden: false });
    K.stange(P(v + knie * 0.3, q * 1.05, 0.08), P(v + knie * 0.3 + 0.015, q * 1.05, 0), 0.055 * s, HUF, { n: 8, r1: 0.064 * s });
  };
  bein(0.46, 0.17, 0.02, 0.84, true); bein(0.5, -0.17, 0.02, 0.84, false); bein(-0.56, 0.19, -0.1, 0.9, false); bein(-0.6, -0.19, -0.1, 0.9, true);
  koerper(K, (v, q, h) => P(v - 0.3, q, h), [[-0.14, 0.6, 0.02, 0.02], [-0.09, 0.59, 0.09, 0.1], [0, 0.58, 0.12, 0.13], [0.09, 0.6, 0.09, 0.1], [0.14, 0.62, 0.02, 0.02]], () => ROSA, 10, 1);
  K.zug([P(-0.77, 0, 1.18), P(-0.85, 0.01, 1.08), P(-0.87, 0.02, 0.8), P(-0.84, 0.03, 0.56)], 0.022 * s, W, { n: 6 });
  K.stange(P(-0.84, 0.03, 0.6), P(-0.83, 0.03, 0.4), 0.035 * s, S, { n: 6, r1: 0.012 * s });
  for (const q of [-1, 1]) {
    K.stange(P(0.97, 0.1 * q, 1.3), P(0.93, 0.27 * q, 1.27), 0.045 * s, S, { n: 6, r1: 0.02 * s });
    K.stange(P(1.0, 0.07 * q, 1.34), P(1.02, 0.12 * q, 1.46), 0.02 * s, HORN, { n: 5, r1: 0.006 * s });
    K.stange(P(1.12, 0.098 * q, 1.24), P(1.125, 0.118 * q, 1.24), 0.02 * s, farbe('#15120f'), { n: 6 });
  }
}

export function buildGruen(Hb, H) {
  const K = new Kleinteile(H), laub = new Teil(), platten = new Teil(), r = zufall(189), { karte, strauch, hecke } = blattwerk(K, laub, r);
  const HELL = farbe('#c6c3ba'), WEISS = farbe('#ffffff'), ERDE = farbe('#5c4b37'), FUGE = farbe('#77746c');
  const ton = (c, a, b) => c.clone().multiplyScalar(a + r() * (b - a));
  const ringstueck = (T, mx, mz, a, b, r0, r1, h0, h1, col, uv = false) => {       // zwischen den Richtungen a und b, von r0 (Höhe h0) nach r1 (h1)
    const p = [[a, r0, h0], [b, r0, h0], [b, r1, h1], [a, r1, h1]].map(([w, q, h]) => { const x = mx + Math.cos(w) * q, z = mz + Math.sin(w) * q; return [x, H(x, z) + h, z]; });
    T.quad(...p, [0, 1, 0], col, ...(uv ? p.map((q) => [q[0] / 0.8, q[2] / 0.8]) : []));
  };
  const bord = (mx, mz, R) => {
    const n = Math.round(R * 6.283 / 0.98), f = 0.007 / R;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, c = ton(HELL, 0.93, 1.04);
      ringstueck(K, mx, mz, a, b, R + 0.14, R - KERBE - 0.02, 0.055, BORD - 0.006, FUGE);
      ringstueck(K, mx, mz, a + f, b - f, R + 0.15, R + 0.03, 0.06, 0.165, c); ringstueck(K, mx, mz, a + f, b - f, R + 0.03, R - KERBE, 0.165, BORD, c);
    }
  };

  // ---------- Der große Kreisel an der Tankstelle ----------
  {
    bord(GX, GZ, GR);
    const RI = GR - KERBE, WEG = farbe('#8b9089');
    for (let i = 0; i < 40; i++) for (const [a, b] of [[RI, RI * 0.55], [RI * 0.55, 0.02]]) ringstueck(platten, GX, GZ, i / 40 * 6.2832, (i + 1) / 40 * 6.2832, a, b, BORD - 0.002, BORD - 0.002, WEG, true);
    const P = (x, z, h) => [GX + x, H(GX + x, GZ + z) + h, GZ + z];
    BEETE.forEach(([k1, k2], nr) => {
      const R0 = RI - 0.06, R1 = RI - 0.95;                                         // Schräge aus Natursteinen, dahinter die Erde
      /** Punkt auf der Kante k im Abstand rad von der Mitte, um ein nach innen ins Beet gerückt */
      const mitte = [(k1[2] + k2[2]) / 2, (k1[3] + k2[3]) / 2];
      const kante = (k, ein) => {
        const l = Math.hypot(k[2] - k[0], k[3] - k[1]), d = [(k[2] - k[0]) / l, (k[3] - k[1]) / l]; let n = [-d[1], d[0]];
        if ((mitte[0] - k[0]) * n[0] + (mitte[1] - k[1]) * n[1] < 0) n = [-n[0], -n[1]];
        const a = [k[0] + n[0] * ein, k[1] + n[1] * ein];
        return { a, d, bis: (rad) => { const b = a[0] * d[0] + a[1] * d[1], c = a[0] ** 2 + a[1] ** 2 - rad * rad, t = -b + Math.sqrt(Math.max(0, b * b - c)); return [a[0] + d[0] * t, a[1] + d[1] * t]; }, n };
      };
      const A = kante(k1, 0), B = kante(k2, 0), w = (p) => Math.atan2(p[1], p[0]);
      const bogen = (rad, ein = 0) => {                                             // Punkte auf dem Bogen von der ersten zur zweiten Kante
        const a = w(kante(k1, ein).bis(rad)); let b = w(kante(k2, ein).bis(rad)); while (b - a > Math.PI) b -= 2 * Math.PI; while (b - a < -Math.PI) b += 2 * Math.PI;
        const n = Math.max(2, Math.ceil(Math.abs(b - a) * rad / 0.55)); return Array.from({ length: n + 1 }, (_, i) => { const q = a + (b - a) * i / n; return [Math.cos(q) * rad, Math.sin(q) * rad]; });
      };
      // Schräge: fünf Reihen dunkler Steine mit Fugen
      const reihen = 4;
      for (let j = 0; j < reihen; j++) {
        const ra = R0 + (R1 - R0) * j / reihen, rb = R0 + (R1 - R0) * (j + 1) / reihen, ha = BORD + (BEET + 0.02 - BORD) * j / reihen, hb = BORD + (BEET + 0.02 - BORD) * (j + 1) / reihen;
        const a = bogen(ra), b = bogen(rb), n = Math.max(3, Math.round(a.length * 0.55 / 0.27)), auf = (L, t) => { const s = t * (L.length - 1), i = Math.min(L.length - 2, Math.floor(s)), q = s - i; return [L[i][0] + (L[i + 1][0] - L[i][0]) * q, L[i][1] + (L[i + 1][1] - L[i][1]) * q]; };
        for (let i = 0; i < a.length - 1; i++) { const s = i / (a.length - 1), e = (i + 1) / (a.length - 1); K.quad(P(...auf(a, s), ha - 0.006), P(...auf(a, e), ha - 0.006), P(...auf(b, e), hb - 0.006), P(...auf(b, s), hb - 0.006), [0, 1, 0], farbe('#4a463e')); }
        for (let i = 0; i < n; i++) {
          const v = j % 2 ? 0.5 / n : 0, s = Math.max(0, i / n - v) + 0.012 / a.length, e = Math.min(1, (i + 1) / n - v) - 0.012 / a.length, m = 0.09;
          const M = (t, q) => { const p = auf(a, t), o = auf(b, t); return P(p[0] + (o[0] - p[0]) * q, p[1] + (o[1] - p[1]) * q, ha + (hb - ha) * q + 0.004); };
          K.quad(M(s, m), M(e, m), M(e, 1 - m), M(s, 1 - m), [0, 1, 0], ton(farbe('#7e7a72'), 0.78, 1.15));
        }
      }
      // Einfassung an den Wegen: dunkle Randsteine, die mit der Schräge ansteigen
      for (const e of [A, B]) {
        const p = e.bis(R0), q = e.bis(R1), i = e.a, o = [e.n[0] * 0.11, e.n[1] * 0.11], S = farbe('#5d5b57');
        const stein = (a, b, ha, hb) => {
          K.quad(P(...a, BORD - 0.03), P(...b, BORD - 0.03), P(...b, hb), P(...a, ha), [-e.n[0], 0, -e.n[1]], S);
          K.quad(P(...a, ha), P(...b, hb), P(b[0] + o[0], b[1] + o[1], hb), P(a[0] + o[0], a[1] + o[1], ha), [0, 1, 0], farbe('#75736e'));
        };
        stein(p, q, BORD + 0.02, BEET + 0.06); stein(q, i, BEET + 0.06, BEET + 0.06);
      }
      K.quad(P(...A.a, BORD - 0.03), P(...B.a, BORD - 0.03), P(...B.a, BEET + 0.06), P(...A.a, BEET + 0.06), [-mitte[0] / 9, 0, -mitte[1] / 9], farbe('#5d5b57'));
      // Erde
      const rand = [A.a, ...bogen(R1), B.a];
      for (let i = 1; i + 1 < rand.length; i++) K.tri(P(...rand[0], BEET), P(...rand[i], BEET), P(...rand[i + 1], BEET), [0, 1, 0], ERDE);
      // Hecke rundherum
      const hh = 0.84, RH = R1 - 0.42, GRUEN = '#6d8b4b', zug = (a, b) => {
        const u = Math.min(P(...a, 0)[1], P(...b, 0)[1]);
        hecke([GX + a[0], GZ + a[1]], [GX + b[0], GZ + b[1]], 0.72, () => u + BEET - 0.05, (t) => u + hh + 0.03 * Math.sin(t * 7 + nr), GRUEN, { g: 0.27, dichte: 23, deckung: 0.4 });
      };
      const e1 = kante(k1, 0.5), e2 = kante(k2, 0.5), h1 = e1.bis(RH), h2 = e2.bis(RH), L = bogen(RH, 0.5);
      zug([e1.a[0] + e1.d[0] * 0.25, e1.a[1] + e1.d[1] * 0.25], h1); zug(h2, [e2.a[0] + e2.d[0] * 0.25, e2.a[1] + e2.d[1] * 0.25]);
      const st = 3; for (let i = 0; i < st; i++) { const q = (t) => { const s = t * (L.length - 1), k = Math.min(L.length - 2, Math.floor(s)), f = s - k; return [L[k][0] + (L[k + 1][0] - L[k][0]) * f, L[k][1] + (L[k + 1][1] - L[k][1]) * f]; }; zug(q(i / st), q((i + 1) / st)); }
      // Rosen und Stauden dazwischen
      const BLUETEN = [['#d8434f', '#e8798a', '#f3d3d6'], ['#f1ead2', '#f4d774', '#ffffff'], ['#e8798a', '#d8434f', '#f6c9a8'], ['#ffffff', '#f1ead2', '#e8b7c6']][nr];
      const innen = [e1.a, h1, ...L, h2, e2.a], drin = (x, z) => { let c = false; for (let i = 0, j = innen.length - 1; i < innen.length; j = i++) if ((innen[i][1] > z) !== (innen[j][1] > z) && x < (innen[j][0] - innen[i][0]) * (z - innen[i][1]) / (innen[j][1] - innen[i][1]) + innen[i][0]) c = !c; return c; };
      for (let i = 0; i < 2400; i++) {
        const q = r() * 6.283, d = Math.sqrt(r()) * GR, x = Math.cos(q) * d, z = Math.sin(q) * d;
        if (!drin(x, z)) continue;
        const h = BEET + 0.1 + r() * 0.34;
        if (r() < 0.26) { const p = P(x, z, h + 0.14); for (let k = 0; k < 2; k++) karte([p[0] + (r() - 0.5) * 0.12, p[1] + r() * 0.05, p[2] + (r() - 0.5) * 0.12], [0, 1, 0], 0.13 + r() * 0.05, farbe(BLUETEN[Math.floor(r() * 3)])); }
        else karte(P(x, z, h), [(r() - 0.5) * 0.8, 1, (r() - 0.5) * 0.8], 0.26 + r() * 0.12, ton(farbe('#7d9355'), 0.6, 1.1));
      }
    });
    // Sockel aus Naturstein, darauf ein kleiner weißer Zaun und die Kuh
    const y0 = H(GX, GZ) + BORD, SR = 1.3, SH = 1.2, STEIN = ['#b9b1a2', '#a79f91', '#c4bdae', '#9d968a'], lagen = 5, n = 15;
    for (let k = 0; k < 30; k++) { const a = k / 30 * 6.2832, b = (k + 1) / 30 * 6.2832, p = (w, h) => [GX + Math.cos(w) * (SR - 0.02), y0 + h, GZ + Math.sin(w) * (SR - 0.02)]; K.quad(p(a, -0.1), p(b, -0.1), p(b, SH), p(a, SH), [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], farbe('#6f685c')); }
    for (let j = 0; j < lagen; j++) for (let k = 0; k < n; k++) {
      const v = (j % 2) * 0.5, a = (k + v + 0.02) / n * 6.2832, b = (k + v + 0.98) / n * 6.2832, m = (a + b) / 2, u = SH * j / lagen + 0.008, o = SH * (j + 1) / lagen - 0.008, c = ton(farbe(STEIN[Math.floor(r() * 4)]), 0.9, 1.06);
      for (const [s, e] of [[a, m], [m, b]]) K.quad([GX + Math.cos(s) * SR, y0 + u, GZ + Math.sin(s) * SR], [GX + Math.cos(e) * SR, y0 + u, GZ + Math.sin(e) * SR], [GX + Math.cos(e) * SR, y0 + o, GZ + Math.sin(e) * SR], [GX + Math.cos(s) * SR, y0 + o, GZ + Math.sin(s) * SR], [Math.cos((s + e) / 2), 0, Math.sin((s + e) / 2)], c);
    }
    K.stange([GX, y0 + SH - 0.01, GZ], [GX, y0 + SH + 0.08, GZ], SR + 0.07, farbe('#c9c3b5'), { n: 30 });
    const yo = y0 + SH + 0.08;
    for (let k = 0; k < 44; k++) { const a = k / 44 * 6.2832, x = GX + Math.cos(a) * (SR - 0.03), z = GZ + Math.sin(a) * (SR - 0.03), t = [-Math.sin(a) * 0.035, 0, Math.cos(a) * 0.035], nrm = [Math.cos(a), 0, Math.sin(a)], q = (s, h) => [x + t[0] * s, yo + h, z + t[2] * s]; K.beidseitig([q(-1, 0), q(1, 0), q(1, 0.2), q(-1, 0.2)], nrm, WEISS); K.beidseitig([q(-1, 0.2), q(1, 0.2), q(0, 0.25)], nrm, WEISS); }
    for (let k = 0; k < 24; k++) { const p = (i) => [GX + Math.cos(i / 24 * 6.2832) * (SR - 0.05), yo + 0.12, GZ + Math.sin(i / 24 * 6.2832) * (SR - 0.05)]; K.stange(p(k), p(k + 1), 0.014, WEISS, { n: 4, enden: false }); }
    kuh(K, GX - 0.25, yo, GZ - 0.4, 0.5, 0.86);
    K.hindKreis(GX, GZ, SR + 0.07, y0 - 1, yo + 1.1, 2.2, 12);
  }

  // ---------- Die kleinen Kreisel in Reichenstein ----------
  for (const [mx, mz, R] of INSELN.slice(1)) {
    bord(mx, mz, R);
    const n = 28, RI = R - KERBE, RG = R - 1.55, GRAU = farbe('#b1ada4');
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832, b = (i + 1) / n * 6.2832;
      ringstueck(platten, mx, mz, a, b, RI, RG, BORD - 0.002, BORD + 0.03, GRAU, true);
      ringstueck(K, mx, mz, a, b, RG, RG * 0.5, BORD + 0.03, BORD + 0.12, farbe('#5a5f3c')); ringstueck(K, mx, mz, a, b, RG * 0.5, 0.02, BORD + 0.12, BORD + 0.15, farbe('#5a5f3c'));
    }
    for (let i = 0, q = r() * 6; i < 6; i++, q += 1.047) { const d = RG * 0.62, x = mx + Math.cos(q) * d, z = mz + Math.sin(q) * d; strauch(x, H(x, z) + BORD + 0.38, z, RG * 0.42, 0.42 + r() * 0.1, RG * 0.42, ['#66864a', '#7b9a55', '#5d7f46'][i % 3], { g: 0.26, dichte: 17, ballen: 4 }); }
    K.hindKreis(mx, mz, RG * 0.95, H(mx, mz) - 1, H(mx, mz) + 0.95, 0.5, 10);
  }

  // ---------- Böschung neben dem Medo: dichte Büsche, etwa 3 m hoch (Luftbild); östlich davon geht die Treppe hinunter (much-treppen.js) ----------
  for (const [x, z, rx, ry, rz, hex] of [[102.6, -73.4, 2.3, 1.75, 1.9, '#64864b'], [103.1, -70.8, 1.9, 1.6, 1.9, '#76975a'], [101.7, -69.2, 1.7, 1.35, 1.7, '#5d8148'], [103.1, -68.0, 1.8, 1.65, 1.9, '#6a8c4e'], [102.1, -65.7, 2.0, 1.75, 1.9, '#7a9b5a'],
    [103.4, -64.0, 1.45, 1.5, 1.8, '#5f8349'], [102.2, -62.6, 1.7, 1.6, 1.8, '#6f9153'], [103.4, -61.0, 1.4, 1.5, 1.8, '#64874b'], [102.8, -59.0, 1.5, 1.4, 1.7, '#7c9d5b'], [103.5, -57.5, 1.3, 1.25, 1.5, '#67894c'], [103.2, -56.1, 1.1, 1.0, 1.0, '#74955a']]) {
    const y = H(x, z);
    strauch(x, y + ry * 0.62, z, rx, ry, rz, hex, { g: 0.42, dichte: 9, unten: -0.9, ballen: 7 });
    K.hindKreis(x, z, Math.min(rx, rz) * 0.7, y - 1, y + ry * 1.5, 1.2);
  }

  // ---------- Mauer und Hecke vor dem tiefen Hof der Hauptstraße 63 (Luftbild) ----------
  {
    const { x0, x1, vorn, hinten, hecke: xh } = HOF, oben = (x) => H(x, hinten + 0.5) + 0.2, STEIN = ['#b3ab9d', '#a29a8c', '#bcb5a7', '#968f83'], FUGEN = farbe('#6a6459'), KRONE = farbe('#c9c3b5'), BRUEST = 0.78, DICK = 0.27;
    /** Bruchsteine in Lagen auf der Fläche z = const: von a bis b, unten und oben als Funktion von x, Blick nach nz */
    const mauer = (a, b, z, unten, kante, nz) => {
      for (let x = a; x < b - 0.01; x += 1) { const e = Math.min(b, x + 1); K.quad([x, unten(x), z], [e, unten(e), z], [e, kante(e), z], [x, kante(x), z], [0, 0, nz], FUGEN); }
      let tief = 0; for (let x = a; x <= b; x += 0.5) tief = Math.max(tief, kante(x) - unten(x));
      for (let j = 0, h = 0; h < tief; j++) {
        const t = h; h += 0.2 + r() * 0.09;
        for (let x = a - r() * 0.4; x < b;) {
          const l = 0.3 + r() * 0.42, u = Math.max(a, x) + 0.012, e = Math.min(b, x + l) - 0.012; x += l;
          if (e - u < 0.04) continue;
          const lo = (q) => Math.max(unten(q), kante(q) - h + 0.012), hi = (q) => Math.max(unten(q), kante(q) - t - (j ? 0.012 : 0)), v = z + nz * (0.012 + r() * 0.012);
          if (hi(u) > lo(u) || hi(e) > lo(e)) K.quad([u, lo(u), v], [e, lo(e), v], [e, hi(e), v], [u, hi(u), v], [0, 0, nz], ton(farbe(STEIN[Math.floor(r() * 4)]), 0.88, 1.06));
        }
      }
    };
    const platten = (a, b, z0, z1, kante) => {                                     // Abdeckplatten, 7 cm dick
      const n = Math.max(1, Math.round((b - a) / 0.8));
      for (let i = 0; i < n; i++) {
        const u = a + (b - a) * i / n + 0.006, e = a + (b - a) * (i + 1) / n - 0.006, c = ton(KRONE, 0.94, 1.03), E = (x, z, h) => [x, kante(x) + h, z];
        K.quad(E(u, z0, 0.07), E(e, z0, 0.07), E(e, z1, 0.07), E(u, z1, 0.07), [0, 1, 0], c);
        for (const [z, nz] of [[z0, -1], [z1, 1]]) K.quad(E(u, z, 0), E(e, z, 0), E(e, z, 0.07), E(u, z, 0.07), [0, 0, nz], c);
        for (const [x, nx] of [[u, -1], [e, 1]]) K.quad(E(x, z0, 0), E(x, z1, 0), E(x, z1, 0.07), E(x, z0, 0.07), [nx, 0, 0], c);
      }
    };
    const krone = (x) => oben(x) - 0.07, hoch = (x) => oben(x) + BRUEST, zb = hinten - DICK, grund = (x) => H(x, vorn - 0.5) - 0.25;
    mauer(x0, x1, vorn, grund, krone, -1);
    platten(x0, x1, vorn - 0.04, hinten, krone);
    K.quad([x1, grund(x1), vorn], [x1, grund(x1), hinten], [x1, krone(x1), hinten], [x1, krone(x1), vorn], [1, 0, 0], ton(farbe(STEIN[0]), 0.9, 1));
    mauer(x0, xh, zb, oben, hoch, -1); mauer(x0, xh, hinten, (x) => oben(x) - 0.4, hoch, 1);
    for (const [x, nx] of [[x0, -1], [xh, 1]]) K.quad([x, oben(x) - 0.4, zb], [x, oben(x) - 0.4, hinten], [x, hoch(x), hinten], [x, hoch(x), zb], [nx, 0, 0], farbe(STEIN[1]));
    platten(x0 - 0.03, xh + 0.03, zb - 0.04, hinten + 0.04, hoch);
    for (let x = x0; x < x1 - 0.01; x += 4.1) { const e = Math.min(x1, x + 4.1), m = Math.min(grund(x), grund(e)); K._ring([[x, vorn], [e, vorn], [e, hinten], [x, hinten]], m - 1, Math.min(oben(x), oben(e)), Math.max(1, oben(e) - m)); }
    K._ring([[x0, zb], [xh, zb], [xh, hinten], [x0, hinten]], oben(xh) - 0.6, hoch(xh), 0.7);
    for (let i = 0; i < 2; i++) { const l = 4.6, a = xh + 0.15 + l * i, X = (t) => H(a + l * t, hinten + 0.5); hecke([a, hinten + 0.1], [a + l, hinten + 0.1], 1.15, (t) => X(t) - 0.1, (t, w) => X(t) + 1.12 + 0.06 * Math.sin((a + l * t) * 2.7) + 0.03 * w, i ? '#73904f' : '#6a884a', { g: 0.3, dichte: 17 }); }
  }

  // ---------- Zusammensetzen ----------
  const gruppe = new THREE.Group(); gruppe.name = 'muchGruen';
  const bilder = [laubBild(), plattenBild()];
  const stoffe = [
    new THREE.MeshLambertMaterial({ map: bilder[0], vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ map: bilder[1], vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  ];
  // je Ort eigene Netze, damit nur gezeichnet wird, was im Bild ist
  const orte = [(x) => x > 400, (x, z) => x < 400 && z > 400, (x, z) => x < 400 && z <= 400];
  [laub, platten, K].forEach((t, i) => orte.forEach((da, o) => {
    const T = new Teil();
    for (let k = 0; k < t.p.length; k += 9) {
      if (!da(t.p[k], t.p[k + 2])) continue;
      for (let j = k; j < k + 9; j++) { T.p.push(t.p[j]); T.n.push(t.n[j]); T.c.push(t.c[j]); }
      for (let j = k / 9 * 6; j < k / 9 * 6 + 6; j++) T.uv.push(t.uv[j]);
    }
    const m = T.mesh(stoffe[i]);
    if (!m) return;
    m.name = 'gruen_' + ['laub', 'platten', 'teile'][i] + o; m.receiveShadow = true; m.castShadow = i !== 1;
    gruppe.add(m);
  }));
  gruppe.userData.dispose = () => {
    for (const m of gruppe.children) m.geometry.dispose();
    for (const m of [...stoffe, ...bilder]) m.dispose();
  };
  return { group: gruppe, obstacles: K.obstacles };
}
