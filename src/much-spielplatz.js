/**
 * Spielplätze in Much (Sven, 23.12.2026): Geräte, Sandflächen und Hütten.
 *
 * Lage und Größe sind im Luftbild 10 cm (Geobasis NRW) abgemessen, dazu die Einträge aus OpenStreetMap (Rutsche,
 * Schaukel, Seilbahn, Wipptiere, Sandkästen, Hütten an der Fatimakapelle). Was im Luftbild nicht zu erkennen ist
 * (Höhen, Farben einzelner Teile), ist nach üblichen Geräten geschätzt.
 *
 *   Fatimakapelle · Talstraße · Danziger Straße · Schulhof der Gesamtschule · Hof an der Schulstraße · Kindergarten ·
 *   Nordwesten (Auf der Heide) · Reichenstein · Freibad · Hotel FIT in Berghausen
 *
 * buildSpielplaetze(H) → { group, obstacles }, H(x, z) = Geländehöhe. Je Spielplatz ein Mesh für die Geräte und eines
 * für die Böden, damit nur gezeichnet wird, was im Bild ist.
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=3';
import { Kleinteile, bodenFlaeche, kreisRand, farbe, plus, koernung, gitter, bank, eimer } from './much-kleinteile.js?v=1';

const HOLZ = farbe('#94714a'), HOLZD = farbe('#6b4f34'), STAHL = farbe('#a4aaad'), EDEL = farbe('#d4d9dc'), GELB = farbe('#e6b52e');
const ROT = farbe('#b8362c'), BLAU = farbe('#2f66a8'), GRUEN = farbe('#3d8043'), SEIL = farbe('#c9ba94'), GUMMI = farbe('#2b2c2e');
const ORANGE = farbe('#c9702c'), DACHGRAU = farbe('#8b9094'), DACHHELL = farbe('#b9bec1'), DACHROT = farbe('#8a6257'), PFLASTER = farbe('#a5a39c');
const SAND = farbe('#dcc8a8'), HACK = farbe('#c99b74'), HACKHELL = farbe('#d3b08c'), MATTE = farbe('#8f9698'), BETON = farbe('#c9c8c2');

const norm = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

// ---------- Geräte ----------

/** Schaukel: Querholz entlang (bx, bz), zwei A-Böcke, Sitze an Ketten. */
function schaukel(K, x, z, bx, bz, { L = 3.4, h = 2.35, sitze = 2, holz = true } = {}) {
  const P = K.lok(x, z, bx, bz), col = holz ? HOLZ : STAHL, r = holz ? 0.07 : 0.045;
  K.stange(P(-L / 2 - 0.15, 0, h), P(L / 2 + 0.15, 0, h), r, col, { n: 7 });
  for (const e of [-1, 1]) {
    for (const s of [-0.95, 0.95]) K.stange(P.boden(e * (L / 2 + 0.12), s), P(e * L / 2, 0, h), r, col, { n: 7 });
    K.hindLinie(P(e * L / 2, -0.95, 0), P(e * L / 2, 0.95, 0), 0.16, P.y0 - 1, P.y0 + h);
  }
  for (let i = 0; i < sitze; i++) {
    const m = (i - (sitze - 1) / 2) * (L / sitze);
    for (const k of [-0.22, 0.22]) K.stange(P(m + k, 0, h), P(m + k, 0, 0.48), 0.012, STAHL, { n: 3, enden: false });
    K.balken(P(m - 0.25, 0, 0.46), P(m + 0.25, 0, 0.46), 0.18, 0.04, GUMMI);
  }
}

/** Rutsche entlang der Punkte (oben → unten), w = Breite, Wangen links und rechts. */
function rutsche(K, pts, w, col, wange = 0.17, rand = col) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], [tx, tz] = norm(b[0] - a[0], b[2] - a[2]), s = [-tz, 0, tx];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = norm(l, a[1] - b[1]), o = [tx * n[1], n[0], tz * n[1]];     // Senkrechte auf der Rutschfläche
    const A = (k) => plus(a, k * w / 2, s), B = (k) => plus(b, k * w / 2, s);
    K.beidseitig([A(-1), B(-1), B(1), A(1)], o, col);
    for (const k of [-1, 1]) {
      const a1 = plus(A(k), wange, o), b1 = plus(B(k), wange, o), nk = [s[0] * k, 0, s[2] * k];
      K.beidseitig([A(k), B(k), b1, a1], nk, rand);
      K.stange(a1, b1, 0.03, rand, { n: 5 });
    }
  }
}

/** Spielturm: vier Pfosten, Plattform, Geländer, Dach; vorn (dx, dz) die Rutsche, hinten die Leiter. */
function turm(K, x, z, dx, dz, { w = 1.3, d = 1.3, hP = 1.4, dach = 'sattel', hT = 2.35, dachCol = DACHGRAU, rL = 2.4, rCol = EDEL, rW = 0.5, leiter = true, holz = HOLZ } = {}) {
  const P = K.lok(x, z, dx, dz);
  for (const v of [-d / 2, d / 2]) for (const s of [-w / 2, w / 2]) K.pfosten(P, v, s, hP + (dach ? hT - 0.45 : 0.95), 0.055, holz);
  K.balken(P(-d / 2 - 0.06, 0, hP), P(d / 2 + 0.06, 0, hP), w + 0.12, 0.08, HOLZD);
  for (const s of [-w / 2, w / 2]) for (const h of [0.35, 0.8]) K.balken(P(-d / 2, s, hP + h), P(d / 2, s, hP + h), 0.04, 0.12, holz);   // Geländer
  for (const s of [-w / 4, 0, w / 4]) K.stange(P(-d / 2, s, hP + 0.75), P(-d / 2, s + 0.001, hP + 0.95), 0.02, holz, { n: 4 });
  K.balken(P(-d / 2, -w / 2, hP + 0.95), P(-d / 2, w / 2, hP + 0.95), 0.05, 0.08, holz);
  if (dach) {
    const y = hP + hT - 0.5, u = 0.22, f = dach === 'zelt' ? 0.75 : 0.6;
    if (dach === 'zelt') {
      const E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => P(a * (d / 2 + u), b * (w / 2 + u), y)), sp = P(0, 0, y + f);
      for (let k = 0; k < 4; k++) {
        const a = E[k], b = E[(k + 1) % 4], m = [(a[0] + b[0]) / 2 - x, 0, (a[2] + b[2]) / 2 - z], [mx, mz] = norm(m[0], m[2]);
        K.beidseitig([a, b, sp], [mx * 0.6, 0.8, mz * 0.6], dachCol, HOLZD);
      }
    } else {
      for (const s of [-1, 1]) {
        const a = P(-d / 2 - u, s * (w / 2 + u), y), b = P(d / 2 + u, s * (w / 2 + u), y), c = P(d / 2 + u, 0, y + f), e = P(-d / 2 - u, 0, y + f);
        K.beidseitig([a, b, c, e], [P.s[0] * s * 0.6, 0.8, P.s[2] * s * 0.6], dachCol, HOLZD);
      }
    }
  }
  if (leiter) {                                                                        // Leiter hinten
    for (const s of [-0.24, 0.24]) K.stange(P.boden(-d / 2 - 0.55, s), P(-d / 2 - 0.03, s, hP + 0.45), 0.035, holz, { n: 5 });
    for (let k = 1; k <= 5; k++) { const t = k / 6; K.stange(P(-d / 2 - 0.55 + 0.42 * t, -0.24, hP * t), P(-d / 2 - 0.55 + 0.42 * t, 0.24, hP * t), 0.025, holz, { n: 4 }); }
  }
  if (rL > 0) {                                                                        // Rutsche vorn
    const a = P(d / 2, 0, hP + 0.03), e = P(d / 2 + rL, 0, 0), yb = K.H(e[0], e[2]) + 0.3, m = P(d / 2 + rL * 0.8, 0, 0);
    e[1] = yb; m[1] = yb + 0.06;
    rutsche(K, [a, m, e], rW, rCol);
    K.hindLinie(a, e, rW + 0.1, P.y0 - 1, P.y0 + hP * 0.75, 0.4);
  }
  K.hindKasten(P, -d / 2, d / 2, -w / 2, w / 2, -1, hP + (dach ? hT : 0.95), hP);
  return P;
}

/** Wipptier: Feder, Körper, Kopf, Griff und Fußrasten. */
function wipptier(K, x, z, dx, dz, col) {
  const P = K.lok(x, z, dx, dz);
  for (let k = 0; k < 5; k++) K.stange(P(0, 0, k * 0.085), P(0, 0, k * 0.085 + 0.045), 0.1, GUMMI, { n: 8 });
  K.stange(P(0, 0, -0.1), P(0, 0, 0.45), 0.045, STAHL, { n: 5 });
  K.balken(P(-0.4, 0, 0.55), P(0.3, 0, 0.55), 0.2, 0.24, col);
  K.balken(P(0.2, 0, 0.6), P(0.5, 0, 0.92), 0.16, 0.24, col);
  K.balken(P(0.42, 0, 0.94), P(0.72, 0, 0.88), 0.15, 0.17, col);
  K.stange(P(0.22, -0.26, 0.84), P(0.22, 0.26, 0.84), 0.02, STAHL, { n: 5 });
  K.stange(P(0.05, -0.28, 0.38), P(0.05, 0.28, 0.38), 0.02, STAHL, { n: 5 });
  K.hindKasten(P, -0.4, 0.6, -0.18, 0.18, -0.5, 0.9, 0.2);
}

/** Wippe: Balken auf einem Bock, leicht gekippt. */
function wippe(K, x, z, dx, dz, L = 2.7) {
  const P = K.lok(x, z, dx, dz), k = 0.12, y = (v) => 0.55 + v * k;
  K.stange(P(0, -0.22, -0.15), P(0, 0, 0.55), 0.06, STAHL); K.stange(P(0, 0.22, -0.15), P(0, 0, 0.55), 0.06, STAHL);
  K.balken(P(-L / 2, 0, y(-L / 2)), P(L / 2, 0, y(L / 2)), 0.16, 0.12, HOLZ);
  for (const s of [-1, 1]) {
    const v = s * (L / 2 - 0.2), g = s * (L / 2 - 0.6);
    K.balken(P(v - 0.18, 0, y(v) + 0.09), P(v + 0.18, 0, y(v) + 0.09), 0.3, 0.05, ROT);
    K.stange(P(g, 0, y(g)), P(g, 0, y(g) + 0.35), 0.02, STAHL, { n: 5 });
    K.stange(P(g, -0.2, y(g) + 0.35), P(g, 0.2, y(g) + 0.35), 0.02, STAHL, { n: 5 });
  }
  K.hindLinie(P(-L / 2, 0, 0), P(L / 2, 0, 0), 0.2, P.y0 - 0.5, P.y0 + 0.9);
}

/** Drehscheibe (flach, Gummibelag); mit griffe ein kleines Karussell mit Haltebügeln. */
function drehscheibe(K, x, z, r, col, griffe = 0) {
  const P = K.lok(x, z, 1, 0), h = griffe ? 0.32 : 0.16;
  K.stange(P(0, 0, h - 0.12), P(0, 0, h), r, col, { n: 18 });
  K.stange(P(0, 0, h - 0.13), P(0, 0, h - 0.03), r + 0.05, STAHL, { n: 18, enden: false });
  K.stange(P(0, 0, -0.2), P(0, 0, h), 0.12, STAHL);
  if (griffe) K.stange(P(0, 0, h), P(0, 0, h + 0.75), 0.04, STAHL);
  for (let k = 0; k < griffe; k++) {
    const w = k / griffe * Math.PI * 2, a = (rr, hh) => P(Math.cos(w) * rr, Math.sin(w) * rr, hh);
    K.zug([a(r - 0.06, h), a(r - 0.06, h + 0.65), a(0.04, h + 0.75)], 0.022, k % 2 ? ROT : BLAU, { n: 5 });
  }
  K.hindKreis(x, z, r, P.y0 - 0.5, P.y0 + h + (griffe ? 0.7 : 0), 0.2, 10);
}

/** Sandbagger zum Draufsitzen. */
function bagger(K, x, z, dx, dz) {
  const P = K.lok(x, z, dx, dz);
  K.stange(P(0, 0, -0.15), P(0, 0, 0.55), 0.06, STAHL);
  K.balken(P(-0.18, 0, 0.58), P(0.18, 0, 0.58), 0.34, 0.06, ORANGE);
  K.zug([P(0.12, 0, 0.6), P(0.55, 0, 1.05), P(1.0, 0, 0.65), P(1.05, 0, 0.25)], 0.035, ORANGE, { n: 5 });
  K.balken(P(0.98, 0, 0.2), P(1.18, 0, 0.12), 0.26, 0.16, STAHL);
  for (const s of [-0.12, 0.12]) K.stange(P(0.15, s, 0.6), P(0.4, s, 0.98), 0.018, STAHL, { n: 4 });
  K.hindKreis(x, z, 0.25, P.y0 - 0.5, P.y0 + 0.9, 0.2, 6);
}

/** Kleines Spielhaus mit Satteldach; vorn die Türöffnung. */
function spielhaus(K, x, z, dx, dz, { w = 1.6, d = 1.3, h = 1.15, f = 0.65, wand = HOLZ, dach = ROT } = {}) {
  const P = K.lok(x, z, dx, dz);
  const seite = (a, b, n) => K.beidseitig([a, b, plus(b, h + 0.15, [0, 1, 0]), plus(a, h + 0.15, [0, 1, 0])], n, wand, HOLZD);
  for (const s of [-1, 1]) seite(P(-d / 2, s * w / 2, -0.15), P(d / 2, s * w / 2, -0.15), [P.s[0] * s, 0, P.s[2] * s]);
  seite(P(-d / 2, -w / 2, -0.15), P(-d / 2, w / 2, -0.15), [-P.v[0], 0, -P.v[2]]);
  seite(P(d / 2, -w / 2, -0.15), P(d / 2, -0.35, -0.15), P.v); seite(P(d / 2, 0.35, -0.15), P(d / 2, w / 2, -0.15), P.v);
  for (const v of [-1, 1]) K.beidseitig([P(v * d / 2, -w / 2, h), P(v * d / 2, w / 2, h), P(v * d / 2, 0, h + f)], [P.v[0] * v, 0, P.v[2] * v], wand, HOLZD);
  for (const s of [-1, 1]) {
    const u = 0.15, k = f / (w / 2), a = s * (w / 2 + u), y = h - u * k;
    K.beidseitig([P(-d / 2 - u, a, y), P(d / 2 + u, a, y), P(d / 2 + u, 0, h + f + 0.03), P(-d / 2 - u, 0, h + f + 0.03)], [P.s[0] * s * 0.63, 0.78, P.s[2] * s * 0.63], dach, HOLZD);
  }
  K.hindKasten(P, -d / 2, d / 2, -w / 2, w / 2, -1, h + f * 0.7, h);
}

/** Seilbahn von a nach b ([x, z]): zwei schräge Holzböcke, durchhängendes Seil, Tellersitz. */
function seilbahn(K, a, b) {
  const [tx, tz] = norm(b[0] - a[0], b[1] - a[1]), h0 = 3.7, h1 = 3.3;
  const bock = (p, h, r) => {                                   // Bock: zwei gespreizte Beine quer zum Seil, Querholz oben, Stütze nach außen
    const P = K.lok(p[0], p[1], tx * r, tz * r), o = P(0, 0, h);
    for (const s of [-1.35, 1.35]) {
      K.stange(P.boden(0, s), P(0, s * 0.35, h + 0.12), 0.09, HOLZ, { n: 7 });
      K.hindKreis(P(0, s * 0.8, 0)[0], P(0, s * 0.8, 0)[2], 0.2, P.y0 - 1, P.y0 + h, 0.2, 6);
    }
    K.stange(P(0, -0.75, h), P(0, 0.75, h), 0.085, HOLZ, { n: 7 });
    K.stange(P(0, -0.9, h * 0.45), P(0, 0.9, h * 0.45), 0.06, HOLZ);
    K.stange(P.boden(-1.7, 0), P(0, 0, h), 0.08, HOLZ, { n: 7 });
    return o;
  };
  const A = bock(a, h0, 1), B = bock(b, h1, -1), n = 10, L = [];
  for (let k = 0; k <= n; k++) { const t = k / n; L.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 0.55 * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]); }
  K.zug(L, 0.014, STAHL, { n: 4 });
  const s = plus(L[2], -0.02, [0, 1, 0]), u = [s[0], K.H(s[0], s[2]) + 0.55, s[2]];                                       // Sitz am dritten Seilpunkt
  K.balken(plus(s, -0.18, [tx, 0, tz]), plus(s, 0.18, [tx, 0, tz]), 0.07, 0.12, STAHL);
  K.stange(s, u, 0.018, SEIL, { n: 4 }); K.stange(u, plus(u, 0.05, [0, 1, 0]), 0.17, GUMMI, { n: 10 });
  const R = K.lok(a[0] + tx * 0.6, a[1] + tz * 0.6, tx, tz);                                                                 // Startpodest mit Stufe
  K.balken(R(-0.6, 0, 0.42), R(0.6, 0, 0.42), 1.1, 0.09, HOLZ);
  K.balken(R(-0.95, 0, 0.2), R(-0.6, 0, 0.2), 0.9, 0.08, HOLZ);
  for (const v of [-0.5, 0.5]) for (const q of [-0.45, 0.45]) K.pfosten(R, v, q, 0.4, 0.06, HOLZD, 5);
}

/** Achteckige Hütte mit Zeltdach. offen = Seiten ohne Brüstung; grill = Feuerstelle mit Abzug in der Mitte. */
function huette8(K, x, z, r, { h = 2.35, hD = 1.8, dreh = 0, offen = [2, 6], grill = false, dach = [DACHGRAU, farbe('#94999d')], kante = DACHHELL } = {}) {
  const w = (k) => dreh + k * Math.PI / 4, rP = r - 0.55, E = (k, rr) => [x + Math.cos(w(k)) * rr, z + Math.sin(w(k)) * rr];
  let hoch = -Infinity, tief = Infinity;
  for (let k = 0; k < 8; k++) { const y = K.H(...E(k, rP + 0.2)); hoch = Math.max(hoch, y); tief = Math.min(tief, y); }
  const y0 = hoch + 0.06, P3 = (k, rr, y) => { const e = E(k, rr); return [e[0], y, e[1]]; }, sp = [x, y0 + h + hD, z], m0 = [x, y0, z];
  for (let k = 0; k < 8; k++) {
    const a = (w(k) + w(k + 1)) / 2, nx = Math.cos(a), nz = Math.sin(a), n = norm(hD, r * 0.92);
    K.tri(m0, P3(k, rP + 0.3, y0), P3(k + 1, rP + 0.3, y0), [0, 1, 0], PFLASTER);                                       // Boden mit Sockel
    K.quad(P3(k, rP + 0.3, tief - 0.3), P3(k + 1, rP + 0.3, tief - 0.3), P3(k + 1, rP + 0.3, y0), P3(k, rP + 0.3, y0), [nx, 0, nz], PFLASTER);
    K.stange(P3(k, rP, y0 - 0.05), P3(k, rP, y0 + h), 0.1, HOLZD, { n: 7 });
    K.hindKreis(...E(k, rP), 0.14, y0 - 1, y0 + h, 0.2, 6);
    K.balken(P3(k, rP, y0 + h - 0.1), P3(k + 1, rP, y0 + h - 0.1), 0.12, 0.2, HOLZD);
    const o = [nx * n[0], n[1], nz * n[0]], yT = y0 + h - 0.12;
    K.tri(P3(k, r, yT), P3(k + 1, r, yT), sp, o, dach[k % 2]);
    K.tri(P3(k, r, yT), P3(k + 1, r, yT), sp, [-o[0], -o[1], -o[2]], HOLZ);
    K.balken(P3(k, r, yT - 0.05), P3(k + 1, r, yT - 0.05), 0.04, 0.2, kante);                                             // helle Dachkante
    K.balken(plus(P3(k, r, yT), 0.03, [0, 1, 0]), plus(sp, 0.03, [0, 1, 0]), 0.12, 0.05, kante);                            // Gratbleche
    if (!offen.includes(k)) {                                                                                              // Brüstung mit Bank davor
      const A = E(k, rP), B = E(k + 1, rP), v = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], la = Math.hypot(A[0] - B[0], A[1] - B[1]) - 0.2;
      for (const hh of [0.25, 0.5, 0.75, 1.0]) K.balken([A[0], y0 + hh, A[1]], [B[0], y0 + hh, B[1]], 0.05, 0.2, HOLZ);
      const Q = K.lok(v[0], v[1], -nx, -nz, y0);
      K.balken(Q(0.28, -la / 2 + 0.25, 0.45), Q(0.28, la / 2 - 0.25, 0.45), 0.36, 0.05, HOLZ);
      for (const s of [-la / 2 + 0.4, la / 2 - 0.4]) K.balken(Q(0.28, s, 0), Q(0.28, s, 0.43), 0.08, 0.08, HOLZD, Q.v);
      K.hindLinie([A[0], 0, A[1]], [B[0], 0, B[1]], 0.14, y0 - 1, y0 + 1.1, 1.1);
    }
  }
  if (grill) {                                                                                                              // gemauerte Feuerstelle, Haube, Rohr durchs Dach
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; K.box(x + Math.cos(a) * 0.62, y0, z + Math.sin(a) * 0.62, 0.4, 0.5, 0.24, -Math.sin(a), Math.cos(a), k % 2 ? BETON : PFLASTER); }
    K.stange([x, y0 + 1.75, z], [x, y0 + 2.4, z], 0.75, STAHL, { n: 12, r1: 0.2, enden: false });
    K.stange([x, y0 + 2.4, z], [x, y0 + h + hD + 0.65, z], 0.2, EDEL, { n: 10 });
    K.stange([x, y0 + h + hD + 0.72, z], [x, y0 + h + hD + 0.85, z], 0.32, EDEL, { n: 10, r1: 0.06 });
    K.hindKreis(x, z, 0.78, y0 - 1, y0 + 0.5, 0.5);
  } else K.stange(sp, plus(sp, 0.35, [0, 1, 0]), 0.06, DACHHELL, { r1: 0.02 });
  K.hindKreis(x, z, r, y0 + h - 0.15, y0 + h + hD * 0.35, 0.3, 8);                                                          // Dach (für den Besen)
  K.hindKreis(x, z, r * 0.6, y0 + h + hD * 0.35, y0 + h + hD * 0.8, 0.3, 8);
}

/** Bolztor aus Rohr: Öffnung nach (dx, dz). */
function tor(K, x, z, dx, dz, { b = 3, h = 2, tief = 0.9 } = {}) {
  const P = K.lok(x, z, dx, dz), W = farbe('#e8e8e4');
  for (const s of [-b / 2, b / 2]) {
    K.pfosten(P, 0, s, h, 0.05, W, 7);
    K.stange(P.boden(-tief, s), P(0, s, h), 0.03, STAHL, { n: 5 });
    K.hindLinie(P(0, s, 0), P(-tief, s, 0), 0.1, P.y0 - 1, P.y0 + h);
  }
  K.stange(P(0, -b / 2, h), P(0, b / 2, h), 0.05, W, { n: 7 });
  K.stange(P.boden(-tief, -b / 2, -0.05), P.boden(-tief, b / 2, -0.05), 0.03, STAHL, { n: 5 });
}

/** Tischtennisplatte aus Beton, lange Seite entlang (dx, dz). */
function tischtennis(K, x, z, dx, dz) {
  const P = K.lok(x, z, dx, dz);
  K.balken(P(-1.37, 0, 0.73), P(1.37, 0, 0.73), 1.52, 0.07, BETON);
  for (const v of [-0.75, 0.75]) K.balken(P(v, 0, -0.15), P(v, 0, 0.7), 1.0, 0.16, PFLASTER, P.s);
  K.balken(P(0, -0.8, 0.84), P(0, 0.8, 0.84), 0.015, 0.15, STAHL);
  K.hindKasten(P, -1.37, 1.37, -0.76, 0.76, -0.5, 0.9, 0.76);
}

/** Bodentrampolin: grauer Fallschutzrand, schwarze Matten (felder nebeneinander). */
function trampolin(K, x, z, dx, dz, L = 1.6, B = 1.6, felder = 1) {
  const P = K.lok(x, z, dx, dz);
  K.balken(P(-L / 2, 0, 0.02), P(L / 2, 0, 0.02), B, 0.12, MATTE);
  const l = (L - 0.3) / felder;
  for (let k = 0; k < felder; k++) { const m = -L / 2 + 0.15 + (k + 0.5) * l; K.balken(P(m - l / 2 + 0.06, 0, 0.055), P(m + l / 2 - 0.06, 0, 0.055), B - 0.36, 0.07, GUMMI); }
}

/** Balancierbalken: Rundholz auf zwei Klötzen von a nach b ([x, z]), h über dem Boden. */
function balancier(K, a, b, h = 0.35, r = 0.09) {
  const A = [a[0], K.H(...a) + h, a[1]], B = [b[0], K.H(...b) + h, b[1]];
  K.stange(A, B, r, HOLZ, { n: 7 });
  for (const t of [0.15, 0.85]) { const q = [A[0] + (B[0] - A[0]) * t, 0, A[2] + (B[2] - A[2]) * t], y = K.H(q[0], q[2]); K.stange([q[0], y - 0.15, q[2]], [q[0], A[1] + (B[1] - A[1]) * t, q[2]], 0.07, HOLZD); }
}

/** Hängesteg von a nach b ([x, z]) auf Höhe h: Bretter quer, Seile, Pfosten an beiden Enden. */
function steg(K, a, b, h = 0.8, w = 0.8, bretter = 10) {
  const [tx, tz] = norm(b[0] - a[0], b[1] - a[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]), y0 = K.H(...a), y1 = K.H(...b);
  const Q = (t, s, hh) => [a[0] + tx * L * t - tz * s, y0 + (y1 - y0) * t + h - 0.12 * 4 * t * (1 - t) + hh, a[1] + tz * L * t + tx * s];
  for (let k = 0; k < bretter; k++) { const t = (k + 0.5) / bretter, br = L / bretter * 0.62; K.balken(Q(t - br / 2 / L, 0, 0), Q(t + br / 2 / L, 0, 0), w, 0.05, HOLZ); }
  for (const s of [-w / 2, w / 2]) {
    for (const hh of [0, 0.75]) K.zug([0, 0.25, 0.5, 0.75, 1].map((t) => Q(t, s, hh)), 0.02, SEIL, { n: 4 });
    for (const t of [0, 1]) { const p = Q(t, s, 0); K.stange([p[0], K.H(p[0], p[2]) - 0.15, p[2]], plus(p, 0.95, [0, 1, 0]), 0.06, HOLZ); }
  }
  K.hindLinie([a[0], 0, a[1]], [b[0], 0, b[1]], w, Math.min(y0, y1) - 0.5, Math.max(y0, y1) + h, 0.4);
}

/** Klettergerüst aus sechs Rohrpfosten mit Seilnetz und Mittelring. */
function kletterSechseck(K, x, z, r, h, dreh = 0) {
  const P = K.lok(x, z, 1, 0), E = (k, rr, hh) => { const w = dreh + k * Math.PI / 3; return P(Math.cos(w) * rr, Math.sin(w) * rr, hh); };
  const ROHR = farbe('#8fa39a');
  for (let k = 0; k < 6; k++) {
    const w = dreh + k * Math.PI / 3;
    K.pfosten(P, Math.cos(w) * r, Math.sin(w) * r, h, 0.05, ROHR, 7);
    K.stange(E(k, r, h), E(k + 1, r, h), 0.045, ROHR, { n: 7 });
    for (const [r0, h0, h1] of [[0.55, 1.0, 0.45], [0.55, 1.0, h - 0.3]]) K.stange(E(k, r0, h0), E(k, r, h1), 0.018, ROT, { n: 4 });
    for (const [t, d] of [[0.4, 0.8], [0.75, 0.62]]) K.stange(E(k, 0.55 + (r - 0.55) * t, d), E(k + 1, 0.55 + (r - 0.55) * t, d), 0.015, ROT, { n: 4 });
    K.stange(E(k, 0.55, 1.0), E(k + 1, 0.55, 1.0), 0.045, STAHL);
    K.hindKreis(E(k, r, 0)[0], E(k, r, 0)[2], 0.09, P.y0 - 1, P.y0 + h, 0.2, 6);
  }
  K.hindKreis(x, z, 0.6, P.y0 - 0.5, P.y0 + 1.1, 0.2);
}

/** Schräg stehende und liegende Rundhölzer (Kletterwald): [x0, z0, h0, x1, z1, h1] */
function staemme(K, liste, r = 0.11) {
  for (const [x0, z0, h0, x1, z1, h1] of liste) {
    const a = [x0, K.H(x0, z0) + h0, z0], b = [x1, K.H(x1, z1) + h1, z1];
    if (h0 <= 0) a[1] -= 0.2;
    K.stange(a, b, r, HOLZ, { n: 7 });
    K.hindLinie(a, b, r * 2, Math.min(a[1], b[1]) - 0.3, Math.max(a[1], b[1]), 0.2);
  }
}

/** Nestschaukel: Querrohr entlang (bx, bz), zwei A-Böcke, runder Seilkorb. */
function nestschaukel(K, x, z, bx, bz, { L = 3.0, h = 2.3 } = {}) {
  schaukel(K, x, z, bx, bz, { L, h, sitze: 0 });
  const P = K.lok(x, z, bx, bz), R = (k, r = 0.55) => { const w = k / 12 * Math.PI * 2; return P(Math.cos(w) * r, Math.sin(w) * r, 0.5); };
  for (let k = 0; k < 12; k++) K.stange(R(k), R(k + 1), 0.045, GUMMI, { n: 6, enden: false });
  for (let k = 0; k < 6; k++) K.stange(R(k), R(k + 6), 0.015, SEIL, { n: 4, enden: false });
  for (const [k, v] of [[1, 0.5], [11, 0.5], [5, -0.5], [7, -0.5]]) K.stange(R(k), P(v, 0, h), 0.014, SEIL, { n: 4, enden: false });
}

/** Holzrahmen um einen Sandkasten: Ecken [x, z] im Kreis. */
function rahmen(K, ecken) {
  ecken.forEach((a, k) => { const b = ecken[(k + 1) % ecken.length]; K.balken([a[0], K.H(...a) + 0.12, a[1]], [b[0], K.H(...b) + 0.12, b[1]], 0.24, 0.24, HOLZ); });
}

// ---------- Die Plätze ----------
/** Jeder Platz bekommt K (Geräte), B(umriss, farbe, dreh?) für den Boden und Z(punkte, höhe) für Zäune. */
const PLAETZE = {
  fatima(K, B) {
    // Sandflächen
    B([[383.6, -567.6], [400.4, -571.0], [400.9, -566.1], [384.4, -562.1]], SAND);
    B([[371.3, -557.1], [373.2, -558.9], [372.8, -561.6], [372.1, -563.0], [364.4, -562.6], [363.7, -560.7], [365.7, -557.9], [366.9, -557.5], [368.7, -558.0], [370.3, -557.8]], SAND);
    B(kreisRand(409.0, -566.4, 2.4, 18, 3.2), SAND);
    B([[380.2, -545.2], [381.4, -547.2], [384.0, -547.9], [386.0, -546.8], [386.3, -543.6], [385.9, -540.0], [385.0, -539.8], [381.8, -542.0], [380.4, -543.6]], SAND);
    B([[349.9, -554.0], [350.4, -554.3], [354.9, -554.2], [355.3, -553.6], [355.2, -549.4], [354.7, -549.0], [350.3, -549.1], [349.8, -549.6]], SAND);
    B([[371.4, -550.8], [377.0, -551.9], [382.5, -554.6], [386.8, -556.1], [388.3, -554.6], [387.0, -552.8], [382.0, -552.6], [376.5, -553.6], [371.0, -552.2]].sort((a, b) => Math.atan2(a[1] + 553.6, a[0] - 379.6) - Math.atan2(b[1] + 553.6, b[0] - 379.6)), SAND);
    B(kreisRand(420.6, -541.2, 1.8, 14, 2.4), SAND);                                       // Auslauf der Hangrutsche
    // Balancierfeld: neun Balken schräg im Sand
    for (let k = 0; k < 9; k++) { const x = 387.2 + k * 1.42, z = -566.2 - k * 0.3; balancier(K, [x - 0.85, z - 0.62], [x + 0.85, z + 0.62], 0.3 + (k % 3) * 0.1); }
    schaukel(K, 409.4, -566.9, 0.96, -0.28);
    huette8(K, 401.2, -558.6, 3.8, { offen: [1, 5], dreh: 0.12 });
    huette8(K, 422.5, -527.1, 4.8, { offen: [5, 1], grill: true, hD: 2.0 });
    // zweiter Sandkasten: Spielhaus, Bagger, kleines Karussell
    spielhaus(K, 366.2, -560.9, 0.3, 1);
    bagger(K, 370.5, -561.2, -0.6, 0.8);
    drehscheibe(K, 371.1, -559.4, 0.7, GRUEN, 4);
    wipptier(K, 359.9, -559.4, 0.8, 0.6, GELB);
    wipptier(K, 361.9, -556.3, 0.9, -0.3, ROT);
    seilbahn(K, [368.5, -550.9], [386.4, -554.9]);
    // Kletterturm mit gelber Rutsche, dahinter hohe Kletterpfosten mit Seilen
    turm(K, 382.7, -544.0, 0.55, 0.84, { dach: null, hP: 1.5, rL: 2.9, rCol: GELB, w: 1.3, d: 1.4, leiter: false });
    {
      const F = [[380.7, -545.0, 2.4], [381.2, -546.3, 2.9], [382.4, -546.9, 2.5], [383.6, -546.6, 2.8], [381.9, -545.5, 2.2]], S = (k, h) => [F[k][0], K.H(F[k][0], F[k][1]) + h, F[k][1]];
      F.forEach(([x, z, h], k) => { K.stange(S(k, -0.2), S(k, h), 0.09, HOLZ, { n: 7 }); K.hindKreis(x, z, 0.1, K.H(x, z) - 1, K.H(x, z) + h, 0.2, 6); });
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [1, 4], [4, 0]]) for (const h of [0.45, 1.6]) K.stange(S(a, h), S(b, h), 0.022, SEIL, { n: 4 });
    }
    // Westseite: zwei kleine Türme, rote Metallrutsche, Plankensteg nach Norden, Hängesteg nach Westen
    turm(K, 351.6, -552.0, 0.05, 1, { dach: null, hP: 1.35, w: 1.1, d: 1.2, rL: 3.6, rCol: ROT, leiter: false });
    turm(K, 352.9, -551.6, 1, 0, { dach: null, hP: 1.0, w: 1.0, d: 1.0, rL: 0, leiter: true });
    steg(K, [353.8, -558.4], [352.7, -552.8], 0.75, 1.0, 11);
    steg(K, [345.2, -552.8], [350.8, -551.9], 0.9, 0.6, 9);
    // lange rote Metallrutsche den Hang hinunter
    {
      const A = [405.4, -552.5], E = [419.4, -542.0], pts = [];
      for (let k = 0; k <= 12; k++) { const t = k / 12, x = A[0] + (E[0] - A[0]) * t, z = A[1] + (E[1] - A[1]) * t; pts.push([x, K.H(x, z) + (k === 0 ? 0.55 : k === 12 ? 0.3 : 0.38), z]); }
      for (let r = 0; r < 3; r++) for (let k = 1; k < 12; k++) pts[k][1] = Math.max(K.H(pts[k][0], pts[k][2]) + 0.22, (pts[k - 1][1] + 2 * pts[k][1] + pts[k + 1][1]) / 4);   // ohne Knicke
      rutsche(K, pts, 0.55, EDEL, 0.2, ROT);
      const P = K.lok(A[0], A[1], E[0] - A[0], E[1] - A[1]);                               // Einstieg oben
      for (const s of [-0.34, 0.34]) K.pfosten(P, 0, s, 1.35, 0.03, ROT);
      K.stange(P(0, -0.34, 1.35), P(0, 0.34, 1.35), 0.03, ROT);
      for (let k = 0; k < 12; k++) K.hindLinie(pts[k], pts[k + 1], 0.6, Math.min(pts[k][1], pts[k + 1][1]) - 0.8, Math.max(pts[k][1], pts[k + 1][1]) + 0.2, 0.3);
    }
    trampolin(K, 396.2, -543.1, 0.9, 0.4);
    // Bänke und Eimer (OSM), Blick zu den Geräten
    for (const [x, z, dx, dz] of [[367.6, -563.8, 0, 1], [370.5, -563.6, 0, 1], [375.8, -565.9, 0.2, 1], [379.7, -566.7, 0.2, 1], [393.5, -539.4, -0.3, -1], [424.6, -521.6, 0.4, 1]]) bank(K, x, z, dx, dz);
    for (const [x, z] of [[377.5, -566.4], [392.2, -539.1], [426.4, -521.9]]) eimer(K, x, z);
  },

  talstrasse(K, B, Z) {
    B([[68.5, 15.6], [70.8, 13.2], [72.6, 12.5], [75.6, 14.4], [77.8, 16.2], [77.0, 17.9], [72.2, 17.8], [68.9, 17.4]], SAND);
    B(kreisRand(104.1, 17.4, 4.9, 24, 4.3), SAND);
    B([[110.4, 17.3], [114.2, 17.4], [114.1, 19.3], [110.3, 19.2]], SAND);
    B([[105.7, 12.0], [111.2, 12.1], [111.1, 13.9], [105.6, 13.8]], farbe('#7f827f'));      // Fallschutz unter der Schaukel
    turm(K, 73.4, 15.1, 0.58, 0.81, { dach: 'sattel', dachCol: DACHHELL, hP: 1.4, rL: 2.3 });
    trampolin(K, 98.3, 15.6, 0.86, -0.5, 4.2, 1.9, 2);
    schaukel(K, 108.3, 12.9, 1, 0.02, { L: 3.8, holz: false });
    K.stange([112.9, K.H(112.9, 14.6) - 0.1, 14.6], [112.9, K.H(112.9, 14.6) + 0.35, 14.6], 0.55, HOLZ, { n: 14 });   // Baumscheibe
    kletterSechseck(K, 104.0, 18.0, 1.9, 2.2, 0.3);
    wipptier(K, 101.0, 16.8, 1, 0.3, BLAU);
    bank(K, 92.5, 13.2, 0.1, 1); bank(K, 78.6, 13.4, -0.2, 1); eimer(K, 94.4, 13.1);
    // Zaun ringsum (OSM: eingezäunt), Eingang von der Parkplatzseite
    Z([[97.4, 11.1], [115.9, 11.5], [115.6, 28.0], [89.9, 27.7], [66.4, 27.2], [66.7, 10.6], [95.6, 11.1]], 1.0);
  },

  danziger(K, B) {
    B([[-109.3, -285.7], [-107.5, -287.3], [-104.0, -285.6], [-101.6, -284.6], [-99.2, -282.5], [-100.3, -280.6], [-102.9, -277.4], [-104.5, -279.0], [-107.2, -281.7], [-109.1, -283.8]], SAND);
    B(kreisRand(-100.6, -265.2, 2.7), SAND);
    B(kreisRand(-131.3, -244.3, 3.0), SAND);
    B([[-128.9, -248.6], [-124.9, -251.0], [-120.3, -248.3], [-125.3, -244.2]], PFLASTER, 0.55);
    turm(K, -106.6, -286.0, 0.42, 0.91, { dach: 'zelt', dachCol: GRUEN, hP: 1.3, rL: 2.2, rCol: ORANGE });
    schaukel(K, -103.4, -281.2, 0.83, 0.56, { L: 3.2 });
    wippe(K, -100.8, -265.3, 1, 0.04);
    drehscheibe(K, -131.4, -244.2, 1.4, ROT);
    tischtennis(K, -123.4, -249.0, 0.85, -0.53);
    tor(K, -98.9, -257.0, -0.8, 0.6); tor(K, -123.9, -239.7, 0.6, -0.8);
    bank(K, -102.6, -277.0, -0.6, -0.8); bank(K, -128.0, -250.6, 0.6, 0.8); eimer(K, -110.4, -282.6);
  },

  schulhof(K, B) {
    B([[-83.0, 227.3], [-79.5, 226.0], [-71.0, 226.4], [-69.0, 228.5], [-69.6, 236.0], [-70.8, 243.0], [-74.0, 246.6], [-79.5, 247.0], [-82.4, 245.0], [-81.5, 241.5], [-80.6, 237.8], [-82.0, 233.0]], SAND);
    // Seilnetz-Gerät mit langen Stützen
    turm(K, -76.5, 234.7, 0.86, 0.5, { dach: 'zelt', dachCol: BLAU, hP: 1.5, rL: 0, w: 1.4, d: 1.4 });
    staemme(K, [[-78.9, 232.4, 0, -76.9, 234.3, 2.3], [-73.0, 235.9, 0, -75.6, 234.9, 2.3], [-74.2, 237.4, 0, -76.0, 235.4, 2.1]], 0.06);
    // Holzgerüst mit Podest
    turm(K, -79.3, 240.0, 0.86, 0.5, { dach: null, hP: 1.2, w: 1.9, d: 1.9, rL: 0 });
    staemme(K, [[-81.0, 238.4, 0, -80.2, 239.5, 2.0], [-77.2, 241.6, 0, -78.4, 240.6, 2.0]], 0.08);
    bank(K, -71.2, 239.5, -1, 0.1); bank(K, -83.6, 230.0, 1, 0);
  },

  schulstrasse(K, B) {
    B([[24.5, 127.7], [29.8, 128.4], [32.2, 131.0], [33.1, 133.6], [32.4, 135.4], [30.6, 136.6], [23.9, 136.4]], HACK);
    kletterSechseck(K, 28.1, 132.5, 2.4, 2.5, 0.35);
    // halbrunde Sitzmauer an der Südostseite
    for (let k = 0; k < 7; k++) { const w = -0.25 + k * 0.23, x = 28.3 + Math.cos(w) * 5.0, z = 132.3 + Math.sin(w) * 4.7, g = K.H(x, z); K.box(x, g - 0.2, z, 1.2, 0.62, 0.3, -Math.sin(w), Math.cos(w), HOLZD); K.hindKreis(x, z, 0.35, g - 1, g + 0.42, 0.42, 6); }
  },

  kindergarten(K, B) {
    B([[88.7, 133.9], [89.8, 127.4], [95.1, 125.3], [98.0, 123.2], [102.6, 123.9], [103.7, 127.4], [103.3, 137.1], [90.8, 137.4], [89.0, 135.3]], HACKHELL);
    // breite Metallrutsche den kleinen Hang hinunter, daneben Steinstufen
    { const a = [87.3, 129.5], b = [91.7, 130.5]; rutsche(K, [[a[0], K.H(...a) + 0.3, a[1]], [a[0] + 0.7, K.H(...a) + 0.28, a[1] + 0.16], [b[0] - 0.6, K.H(b[0] - 0.6, b[1]) + 0.3, b[1] - 0.14], [b[0], K.H(...b) + 0.28, b[1]]], 1.0, EDEL); }
    for (let k = 0; k < 5; k++) { const x = 88.6 + k * 0.62, z = 127.4 + k * 0.1; K.box(x, K.H(x, z) - 0.3, z, 1.5, 0.42, 0.55, 0.2, 0.98, BETON); }
    spielhaus(K, 100.95, 121.8, 0, 1, { w: 2.8, d: 2.6, h: 1.9, f: 0.8, dach: DACHROT, wand: HOLZD });                    // Gerätehütte
    turm(K, 99.0, 132.8, 0.8, 0.6, { dach: 'zelt', dachCol: HOLZD, hP: 1.2, rL: 1.9, w: 1.4, d: 1.4 });
    trampolin(K, 81.2, 126.7, 0.9, 0.44, 4.0, 1.5, 2);
    staemme(K, [                                                                                                            // Kletterwald aus Rundhölzern
      [93.9, 127.6, 0, 96.4, 129.3, 1.1], [96.4, 129.3, 0, 96.5, 129.3, 1.9], [97.9, 126.0, 0, 98.8, 128.4, 1.3], [98.6, 124.9, 0, 98.7, 124.9, 2.0], [99.9, 126.3, 0.7, 98.7, 124.9, 1.0],
      [99.6, 130.4, 0.3, 101.0, 131.9, 0.6], [94.6, 131.1, 0, 95.3, 132.2, 1.2], [89.0, 133.3, 0.3, 91.4, 135.3, 0.5], [91.4, 135.3, 0, 91.5, 135.3, 1.5], [92.0, 134.2, 0.4, 95.2, 135.9, 0.6], [95.2, 135.9, 0, 95.2, 135.95, 1.4],
      [84.0, 132.6, 0.25, 86.4, 134.4, 0.25], [86.2, 132.4, 0.4, 84.4, 134.7, 0.4],
    ], 0.12);
    for (const [x, z] of [[86.9, 133.2], [87.4, 134.1], [88.2, 134.9], [92.4, 132.4], [93.1, 133.0]]) K.stange([x, K.H(x, z) - 0.2, z], [x, K.H(x, z) + 0.3, z], 0.2, HOLZ, { n: 9 });   // Trittstämme
  },

  nordwest(K, B) {
    B([[-654.0, 349.3], [-652.0, 350.5], [-649.6, 352.7], [-649.3, 353.9], [-650.2, 357.1], [-650.8, 358.3], [-651.3, 363.7], [-652.0, 364.3], [-655.3, 363.3], [-654.9, 357.9], [-655.5, 355.5], [-655.8, 350.5], [-655.0, 349.6]], SAND);
    B(kreisRand(-658.5, 352.0, 1.7, 20, 2.9), farbe('#c3c1b6'));                              // Auslauf der Seilbahn
    B([[-655.8, 391.7], [-651.4, 392.7], [-650.8, 395.9], [-651.8, 396.4], [-656.6, 395.5], [-656.6, 392.3]], SAND);
    B([[-654.4, 387.7], [-651.8, 388.3], [-652.5, 391.2], [-655.2, 390.5]], SAND);
    seilbahn(K, [-658.2, 376.4], [-659.0, 352.6]);
    // Turm mit breiter Metallrutsche und Rampe, dahinter Trittstämme und vier Balken
    turm(K, -653.4, 354.0, 1, 0.2, { dach: null, hP: 1.25, rL: 1.9, rW: 0.9, leiter: false });
    K.balken([-654.2, K.H(-654.2, 351.6) + 0.05, 351.6], [-653.65, K.H(-653.65, 353.3) + 1.25, 353.3], 0.7, 0.06, HOLZD);
    for (const [x, z] of [[-653.5, 355.1], [-653.1, 355.3], [-653.2, 355.8], [-653.5, 356.2], [-653.1, 356.5]]) K.stange([x, K.H(x, z) - 0.2, z], [x, K.H(x, z) + 0.35, z], 0.13, HOLZ, { n: 8 });
    [[-654.4, 356.9, -652.9, 358.0], [-654.2, 358.8, -653.1, 359.6], [-654.3, 360.2, -653.3, 360.9], [-654.3, 361.7, -653.4, 362.4]].forEach(([a, b, c, d], k) => balancier(K, [a, b], [c, d], 0.3 + k * 0.08));
    wipptier(K, -647.6, 365.3, -1, 0.1, ORANGE); wipptier(K, -647.6, 368.3, -1, -0.1, GELB);
    // Hütte mit rotem Zeltdach, Sandkasten mit Holzrahmen, Doppelschaukel
    huette8(K, -648.6, 381.3, 2.6, { offen: [3, 4], dreh: 0.1, hD: 1.2, h: 2.2, dach: [farbe('#a5524a'), farbe('#b05c52')], kante: farbe('#8f4a42') });
    rahmen(K, [[-654.4, 387.7], [-651.8, 388.3], [-652.5, 391.2], [-655.2, 390.5]]);
    schaukel(K, -654.4, 394.2, -0.19, 0.98, { L: 3.1 });
    bank(K, -647.1, 358.4, -1, 0); bank(K, -655.9, 387.9, 1, 0.1);
    // Umlaufsperre am Eingang
    for (const [ax, az, bx, bz] of [[-650.0, 400.2, -647.8, 399.1], [-650.8, 401.7, -648.4, 400.5]]) {
      const S = (x, z, h) => [x, K.H(x, z) + h, z];
      for (const [x, z] of [[ax, az], [bx, bz]]) K.stange(S(x, z, -0.2), S(x, z, 1.0), 0.03, STAHL);
      for (const h of [0.5, 1.0]) K.stange(S(ax, az, h), S(bx, bz, h), 0.025, STAHL);
      K.hindLinie(S(ax, az, 0), S(bx, bz, 0), 0.1, K.H(ax, az) - 1, K.H(ax, az) + 1.0);
    }
  },

  reichenstein(K, B) {
    B([[17.2, 679.6], [19.4, 681.1], [21.2, 683.1], [22.6, 683.7], [25.4, 682.7], [26.8, 680.5], [27.0, 676.7], [28.2, 672.7], [30.2, 671.1], [31.6, 670.1], [33.8, 669.5], [35.4, 670.2], [37.8, 670.5], [40.2, 673.1], [42.2, 675.7], [41.8, 679.1], [40.2, 680.5],
      [37.0, 681.5], [33.8, 684.7], [29.0, 685.9], [25.4, 687.9], [21.2, 691.7], [19.4, 692.3], [15.4, 688.9], [14.6, 687.1], [15.2, 682.3], [16.2, 680.3]], SAND);
    B([[2.7, 690.9], [5.5, 690.3], [9.4, 688.9], [10.3, 689.4], [10.5, 691.2], [11.1, 692.3], [8.7, 694.6], [6.2, 695.1], [3.7, 694.9], [2.8, 693.0]], SAND);
    B([[-2.1, 696.0], [1.6, 694.9], [2.5, 695.8], [2.8, 697.6], [2.3, 698.7], [0.4, 699.0], [-2.0, 697.3]], HACKHELL);
    turm(K, 33.2, 672.1, -0.3, -0.95, { w: 1.5, d: 1.3, hP: 1.3, dachCol: DACHGRAU, rL: 0 });
    wipptier(K, 36.3, 671.8, 1, 0, GRUEN); wipptier(K, 36.3, 672.5, 1, 0, ROT);
    turm(K, 18.9, 683.2, 0.72, 0.69, { dach: null, w: 1.05, d: 1.05, hP: 0.9, rL: 1.2, rCol: DACHHELL });
    turm(K, 17.8, 686.8, 0.69, 0.72, { dach: null, w: 1.0, d: 1.0, hP: 1.45, rL: 3.0, rCol: farbe('#8fa9c4') });
    balancier(K, [16.2, 689.1], [17.6, 690.5], 0.35);
    nestschaukel(K, 6.8, 692.1, 0.5, 0.86);
    [[-1.3, 694.4, -0.2, 695.3], [-0.9, 695.9, 0.2, 696.9], [-0.5, 697.6, 0.7, 698.5]].forEach(([a, b, c, d], k) => balancier(K, [a, b], [c, d], 0.35 + k * 0.1));
  },

  freibad(K, B) {
    B([[785.0, 242.2], [786.4, 240.2], [789.0, 240.0], [789.8, 243.5], [790.6, 246.0], [785.0, 245.4]], farbe('#8b8f8c'));
    turm(K, 781.3, 245.2, 1, 0.05, { w: 1.2, d: 1.0, hP: 0.9, hT: 2.0, dachCol: farbe('#4f8ed0'), rL: 1.5, rCol: DACHHELL });
    turm(K, 789.1, 244.9, 0.05, -1, { dach: null, hP: 1.35, rL: 2.7, leiter: false });
    turm(K, 785.9, 244.4, -1, 0.05, { dach: null, hP: 1.2, rL: 0 });
    steg(K, [786.7, 244.4], [788.3, 244.8], 1.2, 0.9, 6);
  },

  hotelfit(K, B) {
    B([[1432.9, 480.4], [1441.1, 480.2], [1441.4, 487.9], [1433.3, 488.3]], SAND);
    schaukel(K, 1437.0, 483.1, 0, 1, { L: 3.7 });
    bank(K, 1436.7, 478.5, 0, 1, 1.8); bank(K, 1445.2, 478.1, 0, 1, 1.8); bank(K, 1431.8, 482.9, 1, 0, 1.8);
  },
};

export function buildSpielplaetze(H) {
  const group = new THREE.Group(), obstacles = [];
  group.name = 'muchSpielplaetze';
  const korn = koernung(), netz = gitter();
  const matG = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Böden liegen 5 cm über dem Gelände; polygonOffset, damit sie auch auf schrägen Geländedreiecken vorn bleiben
  const matB = new THREE.MeshLambertMaterial({ map: korn, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const matZ = new THREE.MeshLambertMaterial({ map: netz, transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide });
  for (const [name, bauen] of Object.entries(PLAETZE)) {
    const K = new Kleinteile(H), boden = new Teil(), zaun = new Teil();
    const B = (umriss, col, dreh = 0) => bodenFlaeche(boden, umriss, H, { lift: 0.05, kachel: 2, col, dreh });
    const Z = (pts, h) => {                                    // Gitterzaun mit Pfosten alle 2,5 m
      const PF = farbe('#2c5f36');
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.5)), [tx, tz] = norm(bx - ax, bz - az);
        for (let k = 0; k <= n; k++) {
          const p = (t) => [ax + (bx - ax) * t, az + (bz - az) * t], a = p(k / n), ya = H(...a);
          K.stange([a[0], ya - 0.2, a[1]], [a[0], ya + h + 0.05, a[1]], 0.03, PF, { n: 5 });
          if (k === n) break;
          const b = p((k + 1) / n), yb = H(...b), l = L / n;
          zaun.quad([a[0], ya, a[1]], [b[0], yb, b[1]], [b[0], yb + h, b[1]], [a[0], ya + h, a[1]], [-tz, 0, tx], null, [0, 0], [l / 0.2, 0], [l / 0.2, h / 0.2], [0, h / 0.2]);
          K.hindLinie([a[0], 0, a[1]], [b[0], 0, b[1]], 0.1, Math.min(ya, yb) - 1, Math.max(ya, yb) + h, 0.2);
        }
      }
    };
    try { bauen(K, B, Z); } catch (err) { console.warn('Spielplatz übersprungen:', name, err); continue; }
    const g = K.mesh(matG), b = boden.mesh(matB), z = zaun.mesh(matZ);
    if (g) { g.castShadow = true; g.receiveShadow = true; }
    if (b) b.receiveShadow = true;
    for (const m of [g, b, z]) if (m) { m.name = 'spielplatz_' + name; group.add(m); }
    obstacles.push(...K.obstacles);
  }
  group.userData.dispose = () => {
    for (const m of group.children) m.geometry.dispose();
    for (const m of [matG, matB, matZ]) m.dispose();
    korn.dispose(); netz.dispose();
  };
  return { group, obstacles };
}
