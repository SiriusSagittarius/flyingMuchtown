/**
 * Der Parkplatz neben dem Hazal (Hauptstraße 34) und der Hof neben Hauptstraße 32, nach Svens Fotos und seinen Marken mit dem Mal-Besen
 * (47 bis 51, 24.12.2026): Mauer an der Rückseite über dem tieferen Hof, Mauer mit grünem Zaun zur Einfahrt von Nr. 36, das grüne Tor vorne,
 * dazu die dunkle Mauer mit Zaun und Torflügel neben Nr. 32. Lagen aus dem Luftbild (10 cm), Höhen aus Laserpunkten und Geländemodell.
 *
 * Koordinaten: x = Osten, z = Süden (die Straße liegt bei z = −45), y = Höhe über Spiel-Null.
 *   parkGelaende(D, hoehe)  Platz eben bis an die Mauer, dahinter der tiefere Hof (einmal, nach allem anderen am Gelände)
 *   parkLoecher             dort zeichnet das Gelände nicht: zwischen zwei Rasterpunkten liefe es schräg durch die Mauer
 *   parkHoehe(x, z)         Laufhöhe auf den eigenen Bodenstreifen am Fuß der Mauern, sonst null
 *   parkPflaster(daten)     schneidet den gemessenen Bürgersteig (buergersteige.json) an der Westmauer ab, vor dem Zeichnen
 *   buildPark(Hb, H, lb)    → { group, obstacles }; lb = Luftbild für die Bodenstreifen
 */
import * as THREE from 'three';
import { Kleinteile, farbe, gitter } from './much-kleinteile.js?v=3';
import { Teil } from './much-tankstelle.js?v=4';

/** Werte zwischen Stützstellen [[x, Wert], …] */
const tabelle = (T) => (x) => {
  let i = 1;
  while (i < T.length - 1 && T[i][0] < x) i++;
  const [a, u] = T[i - 1], [b, v] = T[i];
  return u + (v - u) * Math.min(1, Math.max(0, (x - a) / (b - a)));
};
const zwischen = (A, t) => { const i = Math.min(A.length - 2, Math.max(0, Math.floor(t))), f = Math.min(1, Math.max(0, t - i)); return A[i] * (1 - f) + A[i + 1] * f; };

// ---------- Rückseite: Mittellinie der Mauer von West nach Ost ----------
const X0 = 187.55, X1 = 227.2, hinten = (x) => -11.05 - (x - X0) * 0.07818;
const PLATZ = tabelle([[188, -2.3], [189, -2.42], [190, -2.49], [192, -2.52], [194, -2.6], [196, -2.66], [198, -2.76], [202, -2.85], [206, -2.95], [212, -3.01], [216, -3.12], [220, -3.25], [224, -3.34], [227, -3.45]]);
const HOF = tabelle([[187, -3.65], [189, -3.85], [191, -4.2], [193, -5.3], [195, -5.75], [199, -6.2], [200, -5.9], [202, -5.1], [208, -5.25], [211, -5.4], [214, -5.8], [217, -6.2], [219.9, -6.9], [220.9, -7.85], [227, -7.85], [228, -7.65]]);
const KRONE = [[187.4, 193.3, -1.45], [193.3, 201.68, -1.57], [201.68, 205.97, -1.85], [205.97, 214.14, -1.96], [214.14, 221.2, -2.1], [221.2, 225.4, -2.22], [225.4, 227.2, -2.32]];          // Stufen der Rückmauer von West nach Ost, Oberkante der Platte, etwa 1 m über dem Platz (Laserpunkte und Svens Bild aus seinem Fenster)
const FLUEGEL = { x: 187.4, z0: -11.05, z1: -8.9, oben: tabelle([[-11.05, -0.9], [-10.7, -1.1], [-9.9, -3.3], [-8.9, -3.75]]) };      // Stützmauer an der Böschung daneben

// ---------- Westseite: Mauer zur Einfahrt von Nr. 36, darauf der Zaun ----------
const Z0 = -37.6, Z1 = -11.05, links = (z) => 186.85 + (z - Z0) * 0.02637;
const LINKSOBEN = tabelle([[-37.6, -1.62], [-36, -1.53], [-34, -1.25], [-32, -1.1], [-30, -1.04], [-25, -0.98], [-11.05, -0.9]]);

// ---------- Ostseite: Hof von Nr. 32 / Parkplatz des Cafés ----------
const OST = 227.35, OZ0 = -36.6, OZ1 = -24.2, OSTOBEN = tabelle([[OZ0, -3.48], [OZ1, -3.42]]);

let amHof = null, amWeg = null, amTor = null;            // Höhen der eigenen Böden: hinter der Rückmauer je Meter x ab 187, an der Westmauer je Meter z ab −37 (innen, außen)

export function parkGelaende(D, hoehe) {
  const { x0, z0, nx, scale, hmin } = D.meta.terrain, q = D.q, k = (x, z) => (z - z0) * nx + x - x0;
  const setz = (x, z, h) => { q[k(x, z)] = Math.round((h - hmin) / scale); }, da = (x, z) => hmin + scale * q[k(x, z)];
  // Das Geländemodell macht aus der Mauer eine Böschung, die bis auf das Garagendach dahinter reicht
  for (let x = 188; x <= 227; x++) {
    const kante = Math.ceil(hinten(x));
    for (let z = x < 191 ? -15 : -14; z <= kante; z++) setz(x, z, PLATZ(x));
    for (let z = kante + 1; z <= kante + 4; z++) if (da(x, z) > HOF(x)) setz(x, z, HOF(x));
  }
  for (let z = -35; z <= -26; z++) setz(188, z, da(189, z) + 0.05);          // auch hier lag eine Böschung statt der Mauer
  setz(188, -18, -2.3);
  amHof = Array.from({ length: 43 }, (_, i) => { const x = Math.max(187.4, 187 + i); return hoehe(x, hinten(x) + 2.15); });
  amWeg = Array.from({ length: 28 }, (_, i) => hoehe(188, -37 + i));
  amTor = Array.from({ length: 28 }, (_, i) => hoehe(187, -37 + i));
}

/** Vieleck [x, z, …] auf die Seite f(x, z) ≥ 0 einer Geraden zuschneiden, k = Kantenart je Kante (Schnittkante = 0) */
const schnitt = (r, k, f) => {
  const R = [], K = [], n = r.length / 2;
  for (let i = 0; i < n; i++) {
    const a = [r[2 * i], r[2 * i + 1]], j = (i + 1) % n, b = [r[2 * j], r[2 * j + 1]], fa = f(...a), fb = f(...b), t = fa / (fa - fb), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (fa >= 0) { R.push(...a); K.push(k[i]); if (fb < 0) { R.push(...m); K.push('0'); } } else if (fb >= 0) { R.push(...m); K.push(k[i]); }
  }
  return R.length >= 6 ? [R.map((v) => Math.round(v * 100) / 100), K.join('')] : null;
};
export function parkPflaster(daten) {
  const geh = [];
  for (const t of daten.geh) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < t.r.length; i += 2) { x0 = Math.min(x0, t.r[i]); x1 = Math.max(x1, t.r[i]); z0 = Math.min(z0, t.r[i + 1]); z1 = Math.max(z1, t.r[i + 1]); }
    if (t.b || x1 < 187 || x0 > 187 || z1 < -37.5 || z0 > Z1) { geh.push(t); continue; }
    for (const s of [schnitt(t.r, t.k, (x, z) => -37.5 - z), schnitt(t.r, t.k, (x, z) => z + 37.5)]) {      // vorn bleibt die Ecke der Einfahrt, hinten zählt nur, was innen an der Mauer liegt
      const s2 = s && (s[0].every((v, i) => i % 2 === 0 || v <= -37.5) ? s : schnitt(s[0], s[1], (x, z) => x - links(z)));
      if (s2) geh.push({ ...t, r: s2[0], k: s2[1] });
    }
  }
  return { ...daten, geh };
}

export const parkLoecher = [
  { r: [[FLUEGEL.x, hinten(FLUEGEL.x)], [228.1, hinten(228.1)], [228.1, hinten(228.1) + 2.1], [FLUEGEL.x, hinten(FLUEGEL.x) + 2.1]], luft: [0, 0, 0, 0] },
  { r: [[links(-36.6), -36.6], [188.02, -36.6], [188.02, -11.15], [links(-11.15), -11.15]], luft: [0, 0, 0, 0] },
];

export function parkHoehe(x, z) {
  if (!amHof || x < 186.8 || x > 228.1 || z < -36.6 || z > -8.9) return null;
  const d = z - hinten(x);
  if (d < 0) return x < 188.02 && x > links(z) ? zwischen(amWeg, z + 37) : x > 187 && x <= links(z) ? zwischen(amTor, z + 37) : null;
  return x > FLUEGEL.x && d < 2.12 ? zwischen(amHof, x - 187) : null;
}

// ---------- Bilder ----------
const zufall = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const leinwand = (b, h) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return [c, c.getContext('2d')]; };
const BETONMASS = 2.5;                     // m je Kachel
function betonBild() {
  const [c, g] = leinwand(256, 256), r = zufall(4711);
  g.fillStyle = '#e9e8e4'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const x = r() * 256, y = r() * 256, w = 1 + r() * 3;
    g.fillStyle = r() < 0.6 ? `rgba(120,112,98,${(0.04 + r() * 0.1).toFixed(3)})` : `rgba(255,255,255,${(0.05 + r() * 0.14).toFixed(3)})`;
    for (const ox of [0, -256]) for (const oy of [0, -256]) g.fillRect(x + ox, y + oy, w, w);
  }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(96,92,78,${(0.03 + r() * 0.05).toFixed(3)})`; g.fillRect(r() * 250, 0, 1 + r() * 7, 256); }      // Regenläufer
  g.fillStyle = 'rgba(70,66,58,0.55)'; g.fillRect(0, 0, 2, 256);             // Fuge
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(2, 0, 1, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** Schilder am Tor (einfache Schrift) und der Sichtschutz mit Steinmuster, alle auf einem Bild von 512 × 512. */
const FELD = { orange: [0, 0, 256, 190], hazal: [256, 0, 256, 190], frei: [0, 200, 256, 100], nr: [256, 200, 80, 100], stein: [0, 310, 256, 202] };
function schilderBild() {
  const [c, g] = leinwand(512, 512), r = zufall(34);
  const text = (s, x, y, schrift, col) => { g.font = schrift; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  g.fillStyle = '#f07a1c'; g.fillRect(0, 0, 256, 190); g.strokeStyle = '#1b1b1b'; g.lineWidth = 6; g.strokeRect(9, 9, 238, 172);
  text('PRIVAT-', 128, 66, '800 46px Arial, sans-serif', '#161616'); text('PARKPLATZ', 128, 122, '800 38px Arial, sans-serif', '#161616');
  g.fillStyle = '#f7f7f4'; g.fillRect(256, 0, 256, 190);
  text('Hazal', 384, 50, 'italic 700 62px Georgia, serif', '#15161a'); text('Grill & Pizzeria', 384, 100, '700 25px Arial, sans-serif', '#15161a');
  g.fillStyle = '#1f55a5'; g.fillRect(358, 122, 52, 56); text('P', 384, 151, '800 46px Arial, sans-serif', '#ffffff');
  g.fillStyle = '#f7f7f4'; g.fillRect(0, 200, 256, 100); text('Einfahrt', 128, 232, '700 34px Arial, sans-serif', '#b3201c'); text('freihalten', 128, 270, '700 34px Arial, sans-serif', '#b3201c');
  g.fillStyle = '#24564a'; g.fillRect(256, 200, 80, 100); text('34', 296, 250, '700 50px Arial, sans-serif', '#f2f4f2');
  g.fillStyle = '#5d5a55'; g.fillRect(0, 310, 256, 202);
  for (let y = 310; y < 512;) { const h = 12 + r() * 14; for (let x = 0; x < 256;) { const w = 24 + r() * 46, l = 118 + r() * 78; g.fillStyle = `rgb(${l | 0},${(l * 0.97) | 0},${(l * 0.9) | 0})`; g.fillRect(x + 1, y + 1, w - 2, h - 2); x += w; } y += h; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- Bauen ----------
export function buildPark(Hb, H, lb) {
  const K = new Kleinteile(H), beton = new Teil(), krone = new Teil(), netz = new Teil(), schild = new Teil(), boden = new Teil();
  const GRUEN = farbe('#24564a'), ZAUN = farbe('#2b5d45'), STAHL = farbe('#8f9599'), HELL = farbe('#cbcece'), BEIGE = farbe('#c6c3b9'), DUNKEL = farbe('#47474f');

  /**
   * Gerade Mauer durch die Stellen [[x, z, oben, unten], …], d dick, darauf eine Platte. deckung = Höhe über dem Boden, bis zu der sie Deckung gibt.
   */
  const mauer = (P, d, col, platte, deckung, { ueber = 0.03, dick = 0.06 } = {}) => {
    const A = P[0], B = P[P.length - 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), t = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-t[1], t[0]];
    const E = (p, s, y, m = d / 2) => [p[0] + n[0] * s * m, y, p[1] + n[1] * s * m], u = (p) => ((p[0] - A[0]) * t[0] + (p[1] - A[1]) * t[1]) / BETONMASS;
    for (let i = 0; i + 1 < P.length; i++) {
      const p = P[i], q = P[i + 1], up = u(p), uq = u(q);
      for (const s of [1, -1]) {
        beton.quad(E(p, s, p[3]), E(q, s, q[3]), E(q, s, q[2]), E(p, s, p[2]), [n[0] * s, 0, n[1] * s], col, [up, p[3] / BETONMASS], [uq, q[3] / BETONMASS], [uq, q[2] / BETONMASS], [up, p[2] / BETONMASS]);
        krone.quad(E(p, s, p[2] - 0.01, d / 2 + ueber), E(q, s, q[2] - 0.01, d / 2 + ueber), E(q, s, q[2] + dick, d / 2 + ueber), E(p, s, p[2] + dick, d / 2 + ueber), [n[0] * s, 0, n[1] * s], platte);
        krone.quad(E(p, 0, p[2] - 0.01), E(q, 0, q[2] - 0.01), E(q, s, q[2] - 0.01, d / 2 + ueber), E(p, s, p[2] - 0.01, d / 2 + ueber), [0, -1, 0], platte);
      }
      krone.quad(E(p, 1, p[2] + dick, d / 2 + ueber), E(q, 1, q[2] + dick, d / 2 + ueber), E(q, -1, q[2] + dick, d / 2 + ueber), E(p, -1, p[2] + dick, d / 2 + ueber), [0, 1, 0], platte);
    }
    for (const [p, r] of [[A, -1], [B, 1]]) {
      const N = [t[0] * r, 0, t[1] * r];
      beton.quad(E(p, 1, p[3]), E(p, -1, p[3]), E(p, -1, p[2]), E(p, 1, p[2]), N, col, [0.02, p[3] / BETONMASS], [0.02 + d / BETONMASS, p[3] / BETONMASS], [0.02 + d / BETONMASS, p[2] / BETONMASS], [0.02, p[2] / BETONMASS]);
      krone.quad(E(p, 1, p[2], d / 2 + ueber), E(p, -1, p[2], d / 2 + ueber), E(p, -1, p[2] + dick, d / 2 + ueber), E(p, 1, p[2] + dick, d / 2 + ueber), N, platte);
    }
    for (let i = 0; i + 1 < P.length; i += 4) {
      const S = P.slice(i, i + 5), a = S[0], b = S[S.length - 1];
      K.hindLinie([a[0], 0, a[1]], [b[0], 0, b[1]], d, Math.min(...S.map((p) => p[3])) - 0.5, Math.max(...S.map((p) => p[2])) + dick, deckung);
    }
  };
  /** Gitterzaun auf einer Mauerkrone: Punkte [[x, z, Fuß], …], h hoch, Pfosten etwa alle 2,5 m */
  const zaun = (a, b, fuss, h) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.5)), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], p = (s) => [a[0] + t[0] * s, a[1] + t[1] * s];
    for (let k = 0; k <= n; k++) {
      const s = L * k / n, q = p(s), y = fuss(...q);
      K.balken([q[0], y - 0.05, q[1]], [q[0], y + h + 0.06, q[1]], 0.06, 0.05, GRUEN, [t[0], 0, t[1]]);
      if (k === n) break;
      const s1 = L * (k + 1) / n, o = p(s1), y1 = fuss(...o), hoch = [-t[1], 0, t[0]];
      netz.quad([q[0], y + 0.03, q[1]], [o[0], y1 + 0.03, o[1]], [o[0], y1 + h, o[1]], [q[0], y + h, q[1]], hoch, null, [s / 0.2, 0], [s1 / 0.2, 0], [s1 / 0.2, h / 0.2], [s / 0.2, h / 0.2]);
      K.hindLinie([q[0], 0, q[1]], [o[0], 0, o[1]], 0.1, Math.min(y, y1) - 0.1, Math.max(y, y1) + h, 0.2);
    }
  };
  /** Torflügel aus senkrechten Stäben von a nach b, Unterkante y, h hoch; zacken = Zackenleiste oben */
  const fluegel = (a, b, y, h, { stab = 0.13, dick = 0.028, zacken = true } = {}) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], P = (s, v) => [a[0] + t[0] * s, y + v, a[1] + t[1] * s], T = [t[0], 0, t[1]];
    K.balken(P(0, h - 0.04), P(L, h - 0.04), 0.05, 0.08, GRUEN); K.balken(P(0, 0.03), P(L, 0.03), 0.05, 0.06, GRUEN);
    for (const s of [0.04, L - 0.04]) K.balken(P(s, 0), P(s, h), 0.08, 0.06, GRUEN, T);
    for (let s = 0.04 + stab; s < L - 0.1; s += stab) K.stange(P(s, 0.05), P(s, h - 0.07), dick / 2, GRUEN, { n: 4, enden: false });
    if (zacken) for (let s = 0.06; s < L - 0.04; s += 0.07) K.tri(P(s, h), P(s + 0.05, h), P(s + 0.025, h + 0.045), [-t[1], 0, t[0]], GRUEN), K.tri(P(s, h), P(s + 0.05, h), P(s + 0.025, h + 0.045), [t[1], 0, -t[0]], GRUEN);
    K.hindLinie(P(0, 0), P(L, 0), 0.1, y - 0.6, y + h, 0.2);
    return P;
  };
  /** Schild am Flügel P (aus fluegel): Mitte bei s, Unterkante v, vorn = Richtung, in die es zeigt */
  const tafel = (P, s, v, b, h, feld, vorn) => {
    const [fx, fy, fb, fh] = FELD[feld], n = [vorn[0], 0, vorn[1]], q = (ds, dv, tief) => { const p = P(s + ds, v + dv); return [p[0] + n[0] * tief, p[1], p[2] + n[2] * tief]; };
    const e0 = P(0, 0), e1 = P(1, 0), rechts = (e1[0] - e0[0]) * n[2] - (e1[2] - e0[2]) * n[0] > 0 ? 1 : -1;       // von vorn gesehen: wächst s nach rechts?
    const L = -rechts * b / 2, R = rechts * b / 2, U = (a, c) => [(fx + fb * a) / 512, 1 - (fy + fh * c) / 512];
    schild.quad(q(L, 0, 0.035), q(R, 0, 0.035), q(R, h, 0.035), q(L, h, 0.035), n, null, U(0, 1), U(1, 1), U(1, 0), U(0, 0));
    K.quad(q(L, 0, 0.028), q(R, 0, 0.028), q(R, h, 0.028), q(L, h, 0.028), [-n[0], 0, -n[2]], STAHL);
  };

  // ---- Rückseite: dunkle, verwitterte Betonmauer in Stufen, zum tieferen Hof hin bis 5 m hoch; je Stellplatz (2,5 m) ein weißes Schild ohne Aufschrift ----
  const teilen = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), ALT = farbe('#5b5955'), KAPPE = ['#6d6a65', '#6c6961', '#6f6c67', '#716e69', '#6c6964', '#706d68', '#6c6964'].map(farbe);
  KRONE.forEach(([a, b, y], i) => mauer(teilen(a, b, Math.max(1, Math.round(b - a))).map((x) => [x, hinten(x), y - 0.08, Math.min(PLATZ(x), zwischen(amHof, Math.min(40.9, x - 187))) - 0.5]), 0.25, ALT, KAPPE[i], 1.0, { dick: 0.08 }));
  {
    const L = Math.hypot(1, 0.07818), t = [-1 / L, 0.07818 / L], n = [-0.07818 / L, -1 / L], E = (s, y, o) => [X1 + t[0] * s + n[0] * (0.125 + o), y, hinten(X1) + t[1] * s + n[1] * (0.125 + o)], V = [n[0], 0, n[1]], tafel = (s, y, b, h, o, col) => K.quad(E(s - b / 2, y - h / 2, o), E(s + b / 2, y - h / 2, o), E(s + b / 2, y + h / 2, o), E(s - b / 2, y + h / 2, o), V, col);
    const TIEF = farbe('#33322f'), WEISS = farbe('#d9d9d4'), RAND = farbe('#6b6a66'), HELLER = farbe('#86847d'), oben = (x) => KRONE.find((k) => x <= k[1] + 0.001)[2] - 0.08;
    for (let k = 0; k < 14; k++) {
      const s = 0.95 + 2.5 * k, x = X1 + t[0] * s, y = PLATZ(x) + 0.5; tafel(s, y, 0.5, 0.17, 0.012, RAND); tafel(s, y, 0.46, 0.135, 0.018, WEISS); tafel(s, y - 0.01, 0.3, 0.012, 0.021, HELLER);
      tafel(s + 0.42, y + 0.27, 0.62, 0.06, 0.012, TIEF); tafel(s + 0.36, y + 0.225, 0.5, 0.035, 0.018, HELLER);                          // Kerbe und helle Leiste darüber
      const m = s + 1.25, xm = X1 + t[0] * m, h = oben(xm) - PLATZ(xm); if (m < 39.4) tafel(m, PLATZ(xm) + h / 2, 0.025, h, 0.008, TIEF);
    }
  }
  mauer(teilen(FLUEGEL.z0, FLUEGEL.z1, 6).map((z) => [FLUEGEL.x, z, FLUEGEL.oben(z), -4.6]), 0.22, HELL, farbe('#b3b6b7'), 1.0);
  // ---- Westseite: niedrige Mauer zur höheren Einfahrt von Nr. 36, darauf der grüne Zaun, vorne ein niedrigeres Feld ----
  const lo = (x, z) => LINKSOBEN(z) + 0.06;
  mauer(teilen(Z0, Z1, 27).map((z) => [links(z), z, LINKSOBEN(z), zwischen(amWeg, z + 37) - 0.55]), 0.22, BEIGE, farbe('#aaa796'), 1.0);
  zaun([links(-37.45), -37.45], [links(-34.1), -34.1], lo, 1.0);
  zaun([links(-34.1), -34.1], [links(-11.3), -11.3], lo, 1.4);
  K.box(186.5, H(186.5, -37.4) - 0.2, -37.4, 0.3, 0.5, 0.36, 1, 0, farbe('#8a8476'));                     // Steinblock am Ende, neben dem Mast (much-haupt34.js)
  // ---- Das grüne Tor: linker Flügel zu, rechter Flügel offen an der Hauswand vom Hazal ----
  const A = [187.42, -33.18], tx = 0.99797, tz = 0.06368, tor = (s) => [A[0] + tx * s, A[1] + tz * s];
  const yt = Math.max(H(...tor(0.6)), H(...tor(2.3)), H(...tor(4.4))) + 0.07, pf = ([x, z], h, b, col) => { const y = H(x, z); K.balken([x, y - 0.4, z], [x, y + h, z], b, b, col, [tx, 0, tz]); K.hindKreis(x, z, b * 0.7, y - 0.5, y + h, 0.3); };
  pf(A, 2.05, 0.1, GRUEN);
  const T = fluegel(tor(0.12), tor(4.62), yt, 1.78);
  K.balken(T(2.25, 0), T(2.25, 1.78), 0.07, 0.055, GRUEN, [tx, 0, tz]);                                   // Mittelstab
  K.balken(T(4.52, 0), T(4.52, 1.95), 0.16, 0.08, GRUEN, [tx, 0, tz]);                                    // breiter Pfosten am Ende, darauf die 34
  const VORN = [tz, -tx];                                                                                // zur Straße
  tafel(T, 0.26, 1.33, 0.4, 0.3, 'hazal', VORN); tafel(T, 2.18, 1.27, 0.38, 0.31, 'hazal', VORN); tafel(T, 3.2, 1.18, 0.4, 0.3, 'hazal', VORN); tafel(T, 3.72, 1.3, 0.4, 0.31, 'orange', VORN);      // Lagen nach Svens Bild vom 25.12. tafel(T, 4.52, 1.35, 0.13, 0.17, 'nr', VORN);
  const S = tor(8.52);                                                                                   // grauer Stahlpfosten an der Wand vom Hazal
  pf(S, 2.0, 0.1, STAHL);
  const O = fluegel([S[0] - 0.02, S[1] + 0.12], [S[0] + 0.1, S[1] + 3.9], yt - 0.12, 1.78);
  tafel(O, 1.9, 1.1, 0.4, 0.16, 'frei', [-1, 0.03]);
  // ---- Ostseite: dunkle Mauer zwischen dem Hof von Nr. 32 und dem Parkplatz des Cafés, Zaun, angelehnter Torflügel, Sichtschutz ----
  mauer(teilen(OZ0, OZ1, 12).map((z) => [OST, z, OSTOBEN(z) - 0.05, Math.min(H(OST - 0.6, z), H(OST + 0.75, z)) - 0.5]), 0.25, DUNKEL, farbe('#8b8b90'), 0.5, { ueber: 0, dick: 0.05 });
  zaun([OST, -36.4], [OST, -26.4], (x, z) => OSTOBEN(z), 1.55);
  const yo = Math.max(H(OST - 0.25, -33.9), H(OST - 0.25, -31.4)) + 0.06;
  fluegel([OST - 0.2, -33.9], [OST - 0.2, -31.45], yo, 1.5, { stab: 0.11, dick: 0.04, zacken: false });
  for (const z of [-33.95, -31.4]) K.balken([OST - 0.2, yo - 0.4, z], [OST - 0.2, yo + 1.62, z], 0.1, 0.1, GRUEN, [0, 0, 1]);
  {
    const [fx, fy, fb, fh] = FELD.stein, U = (a, c) => [(fx + fb * a) / 512, 1 - (fy + fh * c) / 512], y = OSTOBEN(-30.7);
    for (const s of [-1, 1]) { const x = OST + s * 0.05; schild.quad([x, y, -31.3], [x, y, -30.1], [x, y + 1.5, -30.1], [x, y + 1.5, -31.3], [s, 0, 0], null, U(0, 1), U(1, 1), U(1, 0), U(0, 0)); }
  }

  // ---- Böden am Fuß der Mauern, dort zeichnet das Gelände nicht (parkLoecher). Bild und Ort: siehe Luftbild ----
  const HOCH = [0, 1, 0], p = (x, y, z) => [[x, y, z], [x, z]], feld = (a, b, c, d) => boden.quad(a[0], b[0], c[0], d[0], HOCH, null, a[1], b[1], c[1], d[1]);
  for (let i = 0; i < 41; i++) {
    const a = FLUEGEL.x + i, b = Math.min(228.1, a + 1), ya = zwischen(amHof, a - 187), yb = zwischen(amHof, b - 187);
    feld(p(a, ya, hinten(a)), p(b, yb, hinten(b)), p(b, yb, hinten(b) + 2.15), p(a, ya, hinten(a) + 2.15));
  }
  for (let z = -36.6; z < -11.1; z++) {
    const e = Math.min(-11.05, z + 1), ya = zwischen(amWeg, z + 37), yb = zwischen(amWeg, e + 37);
    feld(p(links(z), ya, z), p(188.05, ya, z), p(188.05, yb, e), p(links(e), yb, e));
    if (links(e) > 187) { const va = zwischen(amTor, z + 37) + 0.01, vb = zwischen(amTor, e + 37) + 0.01; feld(p(186.9, va, z), p(Math.max(186.9, links(z)), va, z), p(links(e), vb, e), p(186.9, vb, e)); }      // außen, zur Einfahrt von Nr. 36
  }

  // ---- Zusammensetzen ----
  /** Die Sonne steht im Nordosten: Süd- und Westseiten bekommen etwas Licht vom hellen Boden dazu */
  for (const t of [beton, krone, K]) for (let i = 0; i < t.c.length; i += 3) { const f = 1 + 0.9 * Math.max(0, (t.n[i + 2] - t.n[i]) * 0.707); t.c[i] *= f; t.c[i + 1] *= f; t.c[i + 2] *= f; }
  const gruppe = new THREE.Group(), bilder = [betonBild(), gitter('#2b5d45'), schilderBild()];
  gruppe.name = 'muchParkplatz';
  const stoffe = [
    new THREE.MeshLambertMaterial({ map: bilder[0], vertexColors: true }),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: bilder[1], transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ map: bilder[2] }),
    new THREE.MeshLambertMaterial({ map: lb?.weit?.tex || null, color: '#d2d2d2' }),
  ];
  [beton, K, netz, schild, boden, krone].forEach((t, i) => {
    const m = t.mesh(stoffe[i] || stoffe[1]);
    if (!m) return;
    m.name = 'park_' + ['mauer', 'teile', 'zaun', 'schilder', 'boden', 'krone'][i]; m.receiveShadow = i !== 2; m.castShadow = i < 2;
    gruppe.add(m);
  });
  gruppe.userData.dispose = () => {
    for (const m of gruppe.children) m.geometry.dispose();
    for (const m of stoffe) m.dispose();
    for (const t of bilder) t.dispose();
  };
  return { group: gruppe, obstacles: K.obstacles };
}
