/**
 * Delta Optik, Hauptstraße 60, nach Svens Foto vom 24.12.2026: dreiseitiger Erker aus hellgrauem Granit mit Zinnen und Dachterrasse,
 * darunter das weiße Schilderband (AKUSTIK, DELTA, OPTIC), die Schaufenster mit den türkisen Pfeilern und der Eingang in der Nische.
 * Die Vorderseite ist aus dem Foto gerechnet (Kamera bestimmt), Dach, Gauben, Seiten und Rückseite aus Laserdaten und 3D-Fotomodell des
 * Landes. Geraten: unterstes Geschoss hinten, linke Seite der Nische, Fenster unter den Balkonen an der Westseite.
 *
 * Eigene Achsen: u = Osten entlang der Front, s = nach Norden zur Straße, y = Höhe über Spiel-Null (Meter).
 *   deltaUmbauen(haeuser, gauben)  nimmt aus dem amtlichen Modell heraus, was hier gezeichnet wird (einmal)
 *   deltaGelaende(D)               Boden vor den Schaufenstern auf die Höhe des Sockels (einmal)
 *   deltaHoehe(x, z)               Laufhöhe in der Eingangsnische, sonst null
 *   buildDelta(Hb)                 → { group, obstacles }
 */
import * as THREE from 'three';
import { Kleinteile, bodenFlaeche, farbe } from './much-kleinteile.js?v=1';
import { Teil } from './much-tankstelle.js?v=3';
import { blattwerk, laubBild } from './much-blattwerk.js?v=1';

const ID = 'DENW46AL1000UquE';
const XZ = (u, s) => [(0.9982 * u + 0.0604 * s) / 1.00005, (0.0604 * u - 0.9982 * s) / 1.00005];
const US = (x, z) => [0.9982 * x + 0.0604 * z, 0.0604 * x - 0.9982 * z];
// Vorderseite von links nach rechts: Wandstück, drei Seiten des Erkers, Wandstück. Rückseite von links nach rechts mit dem Vorbau in der Mitte
const F = [[-29.902, 45.639], [-30.924, 45.647], [-33.851, 47.163], [-39.250, 47.147], [-42.144, 45.639], [-43.156, 45.638]];
const H = [[-43.170, 30.639], [-39.133, 30.643], [-39.132, 29.140], [-34.014, 29.150], [-34.014, 30.642], [-29.946, 30.648]];
const MITTE = -36.53, FIRST = 22.35, FS = 38.14, NEIG = 1.015;           // Satteldach, First von West nach Ost
const dachY = (s) => FIRST - NEIG * Math.abs(s - FS);
const DECKE = 10.78, TERR = 17.37, ZINNE = 18.27, KERBE = 17.84, BODEN = 8.45;
// Schaufenster links und rechts, schräge Fenster und Wände der Nische
const LA = [-31.0, 45.66], LE = [-34.66, 46.05], RA = [-38.16, 46.0], RE = [-42.14, 45.64], NL = [-34.88, 46.05], NLI = [-35.45, 45.5], NR = [-37.95, 45.95], NRI = [-37.40, 45.41], HL = [-35.5, 43.2], HR = [-37.37, 43.2];
// Umriss der großen Gauben: Schultern, dazwischen der Bogen. m = Mitte, b = halbe Breite, k = halbe Breite des Bogens, y = Schulter, o = Scheitel, rad = Halbmesser
const bogen = (b, k, y, o, rad, n = 12) => [[-b, y], ...Array.from({ length: n + 1 }, (_, i) => { const x = -k + 2 * k * i / n; return [x, o - rad + Math.sqrt(rad * rad - x * x)]; }), [b, y]];
const VORN = { wand: bogen(2.95, 2.2, 20.10, 21.40, 2.55), dach: bogen(2.95, 1.85, 20.10, 20.94, 2.457), s: 44.5, zu: 1, unten: TERR };
const HINTEN = { wand: bogen(2.84, 2.2, 17.38, 18.60, 2.55), dach: bogen(2.84, 1.85, 17.30, 18.14, 2.457), s: 31.5, zu: -1, unten: 14.68 };
const KLEIN = [[-32.48, 42.5, 1, 20.26], [-40.58, 42.5, 1, 20.26], [-32.10, 31.35, -1, 17.11], [-40.96, 31.35, -1, 17.11]].map(([m, s, zu, o]) => ({ m, s, zu, unten: dachY(s) - 0.1, wand: bogen(0.95, 0.95, o - 0.467, o, 1.2, 8).slice(1, -1) }));

// ---------- Daten: was hier gezeichnet wird, verschwindet aus dem amtlichen Modell ----------
let bereit = false;
export function deltaUmbauen(haeuser, gauben) {
  const b = haeuser.find((h) => h.id === ID);
  if (!b) return;
  // Trefferhülle: Schüsse sollen nicht durch die Wände
  const huelle = [], P = (u, y, s) => { const q = XZ(u, s); return [q[0], y, q[1]]; }, flaeche = (...p) => { for (let i = 1; i + 1 < p.length; i++) huelle.push(...p[0], ...p[i], ...p[i + 1]); };
  const mauer = (a, e, y0, ya, ye = ya) => flaeche(P(a[0], y0, a[1]), P(e[0], y0, e[1]), P(e[0], ye, e[1]), P(a[0], ya, a[1]));
  mauer(F[0], F[1], 7.5, 14.7); mauer(F[4], F[5], 7.5, 14.7); for (let i = 1; i < 4; i++) mauer(F[i], F[i + 1], DECKE, 18.05);
  for (const [a, e] of [[LA, LE], [LE, NL], [NL, NLI], [NLI, HL], [HL, HR], [HR, NRI], [NRI, NR], [NR, RA], [RA, RE]]) mauer(a, e, 7.9, DECKE);
  flaeche(...[F[1], F[2], F[3], F[4]].map((p) => P(p[0], DECKE, p[1]))); flaeche(...[F[1], F[2], F[3], F[4], [F[4][0], 43.05], [F[1][0], 43.05]].map((p) => P(p[0], TERR, p[1])));
  for (const [a, e] of [[H[5], F[0]], [H[0], F[5]]]) { mauer(a, e, 4.9, 14.7); flaeche(P(a[0], 14.7, a[1]), P(e[0], 14.7, e[1]), P(a[0], 22.2, FS)); }
  for (let i = 0; i < 5; i++) mauer(H[i], H[i + 1], 4.9, i > 0 && i < 4 ? 15.4 : 14.7);
  mauer([-42.3, 29.14], [-30.8, 29.14], 4.9, 8.2); for (const [a, e] of [[-42.3, -39.13], [-34.01, -30.8]]) { mauer([a, 29.14], [e, 29.14], 11.2, 12.4); flaeche(P(a, 11.45, 29.14), P(e, 11.45, 29.14), P(e, 11.45, 30.64), P(a, 11.45, 30.64)); }
  const dach = (u0, u1, s0, s1) => flaeche(P(u0, dachY(s0), s0), P(u1, dachY(s0), s0), P(u1, dachY(s1), s1), P(u0, dachY(s1), s1));
  dach(-43.4, -29.66, FS, 43.05); dach(-43.4, -42.14, 43.05, 45.94); dach(-30.92, -29.66, 43.05, 45.94); dach(-43.4, -29.66, FS, 31.5); dach(-43.4, -39.4, 31.5, 30.34); dach(-33.66, -29.66, 31.5, 30.34);
  for (const g of [VORN, HINTEN]) {
    const zurueck = (y) => FS + g.zu * (FIRST - y) / NEIG;
    flaeche(P(MITTE + g.wand[0][0], g.unten, g.s), P(MITTE + g.wand.at(-1)[0], g.unten, g.s), ...[...g.wand].reverse().map(([x, y]) => P(MITTE + x, y, g.s)));
    for (let i = 0; i + 1 < g.dach.length; i++) { const [a, ya] = g.dach[i], [e, ye] = g.dach[i + 1]; flaeche(P(MITTE + a, ya, g.s), P(MITTE + e, ye, g.s), P(MITTE + e, ye, zurueck(ye)), P(MITTE + a, ya, zurueck(ya))); }
    for (const x of [g.wand[0][0], g.wand.at(-1)[0]]) flaeche(P(MITTE + x, g.unten, g.s), P(MITTE + x, g.dach[0][1], g.s), P(MITTE + x, g.dach[0][1], zurueck(g.dach[0][1])));
  }
  b._markt = null; b._huelle = huelle; b.w = []; b.r = [];
  // Hindernisse vom Boden bis zur jeweiligen Höhe, der Erker darüber kommt aus buildDelta (er hat eine eigene Unterkante)
  const eck = (u0, u1, s0, s1) => [[u0, s0], [u1, s0], [u1, s1], [u0, s1]], k = (y, p) => [y, ...p.flatMap(([u, s]) => XZ(u, s))], W = H[0][0], O = H[5][0];
  b.k = [k(14.6, eck(W, O, 30.64, 43.2)), k(14.6, [F[0], LA, LE, NL, NLI, HL, [O, 43.2]]), k(14.6, [HR, NRI, NR, RA, RE, F[5], [W, 43.2]]), k(14.75, eck(-39.13, -34.01, 29.14, 30.64)), k(8.2, eck(-42.3, -30.8, 29.12, 30.64)),
    k(16.0, eck(W, O, 31.9, 44.4)), k(TERR, eck(-42.14, -30.92, 43.0, 45.64)), k(17.35, eck(W, O, 33.21, 43.07)), k(18.6, eck(W, O, 34.44, 41.84)), k(19.9, eck(W, O, 35.73, 40.55)), k(21.3, eck(W, O, 37.1, 39.17)), k(22.1, eck(W, O, 37.9, 38.38)),
    k(20.3, eck(MITTE - 2.95, MITTE + 2.95, 40.5, 44.5)), k(21.0, eck(MITTE - 1.4, MITTE + 1.4, 39.6, 44.5)), k(17.5, eck(MITTE - 2.84, MITTE + 2.84, 31.5, 33.3)), k(18.2, eck(MITTE - 1.4, MITTE + 1.4, 31.5, 34.0)),
    ...KLEIN.map((g) => k(g.zu > 0 ? 20.0 : 16.9, eck(g.m - 0.95, g.m + 0.95, ...(g.zu > 0 ? [40.4, g.s] : [g.s, 33.3]))))];
  if (gauben?.haus) delete gauben.haus[ID];
  if (gauben?.kamine) delete gauben.kamine[ID];
  bereit = true;
}

export function deltaGelaende(D) {
  const { x0, z0, nx, scale, hmin } = D.meta.terrain, q = D.q;
  for (let x = -45; x <= -27; x++) for (let z = -51; z <= -44; z++) {
    const [u, s] = US(x, z), i = (z - z0) * nx + x - x0, beet = u < -38.3 && u > -44.8 && s > 45.3 && s < 48.7;
    if (u > -38.3 && u < -34.4 && s > 44.4 && s < 47.5) { q[i] = Math.round((8.39 - hmin) / scale); continue; }        // der Weg zur Tür
    if (!beet && !(s > 44.4 && s < 47.5 && u > -42.9 && u < -30.2)) continue;
    const soll = Math.round(((beet ? 8.72 - 0.06 * (u + 38.42) + 0.1 * (s - 47.4) : 8.41) - hmin) / scale);      // rechts vom Weg das Beet mit der Hecke, dort steigt der Boden
    if (q[i] < soll) q[i] = soll;
  }
}

export function deltaHoehe(x, z) {
  if (!bereit || x < -40 || x > -30 || z > -40 || z < -50) return null;
  const [u, s] = US(x, z);
  return s > 43.0 && s < 46.5 && u < -34.8 && u > -38.0 ? BODEN : null;
}

// ---------- Bilder ----------
const zufall = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const leinwand = (b, h, grund) => { const c = document.createElement('canvas'); c.width = b; c.height = h; const g = c.getContext('2d'); g.fillStyle = grund; g.fillRect(0, 0, b, h); return [c, g]; };
const textur = (c, wdh) => {
  const t = new THREE.CanvasTexture(c);
  if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};

/** Vorderseite in einem Bild, alle fünf Wandstücke nebeneinander abgewickelt: 14 m breit, ab Höhe 8,2 m 10,2 m hoch */
const GB = 14, GU = 8.2, GH = 10.2;
const FUGEN = [17.46, 16.65, 15.93, 15.18, 14.45, 13.62, 12.92, 12.20, 11.48, 10.76, 10.08, 9.37];
const SENKRECHT = [[], [0.80, 1.86, 2.93], [0.36, 1.42, 2.47, 2.94, 3.99, 5.05], [0.33, 1.38, 2.44], []];        // Fugen über und unter den Fenstern
const LAENGE = F.slice(0, 5).map((a, i) => Math.hypot(F[i + 1][0] - a[0], F[i + 1][1] - a[1])), AB = LAENGE.reduce((l, v) => [...l, l.at(-1) + v], [0]);
function granit() {
  const [k, q] = leinwand(256, 256, '#a3a7a9'), r = zufall(60);
  for (let i = 0; i < 15000; i++) { const h = r(); q.fillStyle = h < 0.5 ? `rgba(70,75,79,${(0.05 + r() * 0.13).toFixed(2)})` : `rgba(234,238,240,${(0.05 + r() * 0.13).toFixed(2)})`; q.fillRect(r() * 256 | 0, r() * 256 | 0, 1 + (r() < 0.25 ? 1 : 0), 1); }
  const [c, g] = leinwand(2048, 1024, '#a3a7a9'), X = (m) => m / GB * 2048, Y = (y) => 1024 - (y - GU) / GH * 1024;
  g.fillStyle = g.createPattern(k, 'repeat'); g.fillRect(0, 0, 2048, 1024);
  const reihen = [18.4, ...FUGEN, GU];
  LAENGE.forEach((l, i) => {
    const x = [0, ...SENKRECHT[i], l], erker = i > 0 && i < 4;
    for (let j = 0; j + 1 < reihen.length; j++) {
      if (erker && reihen[j] < 10.8) continue;                            // hier liegt der glatte Stein für die Sockel
      for (let n = 0; n + 1 < x.length; n++) { const h = (r() - 0.5) * 0.1; g.fillStyle = h < 0 ? `rgba(40,44,46,${(-h).toFixed(3)})` : `rgba(255,255,255,${h.toFixed(3)})`; g.fillRect(X(AB[i] + x[n]), Y(reihen[j]), X(x[n + 1] - x[n]), Y(reihen[j + 1]) - Y(reihen[j])); }
      g.fillStyle = 'rgba(44,47,48,0.82)'; if (j) g.fillRect(X(AB[i]), Y(reihen[j]) - 0.8, X(l), 1.6);
      if ([0, 1, 5].includes(j)) for (const s of SENKRECHT[i]) g.fillRect(X(AB[i] + s) - 1, Y(reihen[j]), 2, Y(reihen[j + 1]) - Y(reihen[j]));
    }
  });
  g.fillStyle = 'rgba(44,47,48,0.75)'; for (const i of [2, 3]) g.fillRect(X(AB[i]) - 1.2, 0, 2.4, Y(DECKE)); for (const i of [1, 4]) g.fillRect(X(AB[i]) - 1.2, 0, 2.4, 1024);
  return textur(c, false);
}
const PFANNE = [1.32, 1.36];                                             // dunkelbraune Pfannen: 6 breit, 4 Reihen
function pfannen() {
  const [c, g] = leinwand(256, 256, '#1f1c1b'), r = zufall(1260), b = 256 / 6, h = 64;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    const x = i * b, y = j * h, d = 0.9 + r() * 0.2, v = g.createLinearGradient(x, 0, x + b, 0);
    [[0, 0.6], [0.2, 1.14], [0.42, 1.05], [0.7, 0.8], [0.88, 0.58], [1, 0.48]].forEach(([p, f]) => v.addColorStop(p, `rgb(${82 * d * f | 0},${76 * d * f | 0},${74 * d * f | 0})`));
    g.fillStyle = v; g.fillRect(x + 0.5, y, b - 1, h - 6); g.beginPath(); g.ellipse(x + b * 0.36, y + h - 7, b * 0.38, 6, 0, 0, Math.PI); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y, b, 7); g.fillStyle = 'rgba(255,240,225,0.10)'; g.fillRect(x + 4, y + h - 13, b * 0.5, 4);
    for (let k = 0; k < 6; k++) { g.fillStyle = r() < 0.6 ? 'rgba(18,14,12,0.16)' : 'rgba(168,162,150,0.10)'; g.fillRect(x + 3 + r() * (b - 12), y + 8 + r() * (h - 22), 2 + r() * 7, 2 + r() * 6); }
  }
  return textur(c, true);
}
function pflaster() {                                                    // Gehwegsteine 20 × 10 cm wie auf den Bürgersteigen, Kachel 0,8 m
  const [c, g] = leinwand(128, 128, '#b3b2ac');
  for (let j = 0; j < 8; j++) for (let k = -1; k < 4; k++) { const l = 216 + ((j * 7 + ((k + 4) % 4) * 3) % 5) * 7; g.fillStyle = `rgb(${l},${l},${l - 3})`; g.fillRect(k * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); }
  return textur(c, true);
}
function putzBild() {                                                    // feiner Reibeputz, Kachel 1 m
  const [c, g] = leinwand(128, 128, '#f4f3ef'), r = zufall(12);
  for (let i = 0; i < 2600; i++) { const h = r(); g.fillStyle = h < 0.5 ? `rgba(120,118,110,${(0.04 + r() * 0.1).toFixed(2)})` : 'rgba(255,255,255,0.35)'; g.fillRect(r() * 128 | 0, r() * 128 | 0, 1 + r() * 2, 1 + r() * 1.5); }
  return textur(c, true);
}

/** Fenster, Schaufenster, Türen und Schilder in einem Bild: Meter breit, Meter hoch, Bildpunkte je Meter */
const FELDER = {
  o1: [2.11, 2.2, 138], o2: [2.11, 2.2, 138], o3: [2.11, 2.2, 138], o4: [2.11, 2.2, 138], u1: [2.11, 2.11, 138], u2: [2.11, 2.11, 138],
  u3: [2.11, 2.11, 138], u4: [2.11, 2.11, 138], laden1: [3.68, 1.93, 145], laden2: [4.0, 1.93, 145], schraeg1: [0.79, 1.93, 145], schraeg2: [0.77, 1.93, 145],
  eingang: [1.87, 2.33, 120], seite: [2.21, 2.33, 110], schild: [0.82, 1.33, 220], stele: [0.5, 1.3, 170], haeuschen: [0.64, 1.4, 220], gaubentuer: [4.4, 2.2, 88], balkontuer: [1.8, 2.45, 84], loggia: [2.72, 2.9, 60],
  fenster: [0.9, 1.3, 64], doppel: [1.8, 1.3, 64], rollo: [1.8, 1.9, 44], gaubenfenster: [1.3, 1.25, 66], dachfenster: [1.1, 1.6, 50],
  band1: [3.243, 0.52, 160], band2: [5.453, 0.52, 160], band3: [2.997, 0.52, 160],
};
const BB = 2048, BH = 1024, LAGE = {};
{ let x = 2, y = 2, reihe = 0; for (const [n, [b, h, m]] of Object.entries(FELDER)) { const w = Math.ceil(b * m), t = Math.ceil(h * m); if (x + w + 2 > BB) { x = 2; y += reihe + 4; reihe = 0; } LAGE[n] = [x, y, w, t]; x += w + 4; reihe = Math.max(reihe, t); } }
/** Bildpunkt eines Feldes: a, b = Anteile von links und von oben */
const uvIn = (n, a, b) => { const [x, y, w, h] = LAGE[n]; return [(x + 1 + (w - 2) * a) / BB, 1 - (y + 1 + (h - 2) * b) / BH]; };
const OBEN = [[0.11, 0.63], [0.83, 1.35], [1.54, 2.07]], UNTEN = [[0.06, 0.67], [0.77, 1.39], [1.49, 2.09]];      // Scheiben der Erkerfenster

function bilderbogen() {
  const [c, g] = leinwand(BB, BH, '#c9cac6'), r = zufall(601), aus = (l) => l[Math.floor(r() * l.length)];
  const feld = (name, mal) => {
    const [b, h, m] = FELDER[name], [X, Y, w, t] = LAGE[name];
    g.save(); g.beginPath(); g.rect(X, Y, w, t); g.clip(); g.translate(X, Y);
    const p = {
      R: (x, y, bb, hh, f) => { g.fillStyle = f; g.fillRect(x * m, y * m, bb * m, hh * m); },
      V: (punkte, f) => { g.fillStyle = f; g.beginPath(); punkte.forEach(([x, y], i) => (i ? g.lineTo(x * m, y * m) : g.moveTo(x * m, y * m))); g.closePath(); g.fill(); },
      O: (x, y, rx, ry, f, dreh = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x * m, y * m, rx * m, ry * m, dreh, 0, Math.PI * 2); g.fill(); },
      L: (punkte, dick, f) => { g.strokeStyle = f; g.lineWidth = dick * m; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); punkte.forEach(([x, y], i) => (i ? g.lineTo(x * m, y * m) : g.moveTo(x * m, y * m))); g.stroke(); },
      G: (x, y, bb, hh, ...stufen) => { const v = g.createLinearGradient(0, y * m, 0, (y + hh) * m); stufen.forEach((f, i) => v.addColorStop(i / (stufen.length - 1), f)); g.fillStyle = v; g.fillRect(x * m, y * m, bb * m, hh * m); },
      /** Schrift mit der Mitte bei (x, y): hoch = Höhe der Großbuchstaben, breit = genaue Breite */
      T: (text, x, y, hoch, breit, f, art = "900 {}px 'Arial Black', Arial, Helvetica, sans-serif") => {
        g.fillStyle = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = art.replace('{}', (hoch * m / 0.716).toFixed(1));
        const w0 = g.measureText(text)?.width || breit * m; g.save(); g.translate(x * m, y * m); g.scale(breit * m / w0, 1); g.fillText(text, 0, 0); g.restore();
      },
    };
    mal(p, b, h); g.restore();
  };
  const streifen = (p, x, y, b, h, teil, breit, f) => { for (let s = x; s < x + b; s += teil) p.R(s, y, Math.min(breit, x + b - s), h, f); };
  const blaetter = (p, x, y, b, h, n, farben, gr = 1) => { for (let i = 0; i < n; i++) p.O(x + r() * b, y + r() * h, (0.016 + r() * 0.03) * gr, (0.01 + r() * 0.018) * gr, aus(farben), r() * 3); };
  /** Stores: oben breit und unten zusammengerafft oder umgekehrt */
  const store = (p, a, e, y0, y1, auf, dicht = 1) => {
    const m = (a + e) / 2 + 0.015, halb = (e - a) / 2 + 0.02, n = 11, w = (t) => (auf ? 0.03 + (halb - 0.03) * (1 - t) ** 0.85 : 0.04 + 0.12 * t ** 0.8);
    for (let i = 0; i < n; i++) {
      const k0 = -1 + 2 * i / n, k1 = -1 + 2 * (i + 1) / n, l = [], q = [];
      for (let j = 0; j <= 7; j++) { const t = j / 7, y = y0 + (y1 - y0) * t; l.push([m + k0 * w(t), y]); q.unshift([m + k1 * w(t), y]); }
      p.V([...l, ...q], i % 2 ? `rgba(238,243,250,${0.9 * dicht})` : `rgba(196,207,226,${0.8 * dicht})`);
    }
  };
  const himmel = (p, farben, stores = 1) => {
    p.G(0, 0, 2.11, 1.2, farben[0], farben[1]); p.G(0, 1.2, 2.11, 1.0, farben[1], farben[2]);
    OBEN.forEach(([a, e]) => { p.R(a, 0.1, e - a, 0.07, 'rgba(226,230,240,0.45)'); store(p, a, e, 0.13, 1.15, true, stores); }); UNTEN.forEach(([a, e]) => store(p, a, e, 1.25, 2.2, false, stores));
  };
  // Zweiter Stock: gebundene Stores mit Himmel in den Scheiben, rechts grüngraue Falten mit Baumkronen
  feld('o1', (p) => { himmel(p, ['#9fa4ba', '#8a92ac', '#808ba3']); p.V([[0.5, 2.0], [2.11, 1.83], [2.11, 2.2], [0.5, 2.2]], 'rgba(190,208,214,0.45)'); p.R(1.02, 1.25, 0.18, 0.95, 'rgba(238,243,250,0.35)'); });
  feld('o2', (p) => {
    himmel(p, ['#8c96bb', '#637eb9', '#4a6db0']); p.R(0.2, 1.84, 1.9, 0.3, 'rgba(176,204,226,0.35)');
    blaetter(p, 1.5, 0.62, 0.6, 0.55, 260, ['#20302c', '#2c3e33', '#18241f'], 0.8); p.R(1.52, 1.35, 0.6, 0.85, 'rgba(24,36,34,0.75)'); blaetter(p, 1.45, 1.2, 0.66, 1.0, 620, ['#1c2a28', '#27392f', '#141d1c', '#3b4f3a', '#5a6f86'], 0.8); blaetter(p, 1.2, 0.85, 0.3, 0.75, 150, ['#22332e', '#2f4638'], 0.75);
    store(p, ...OBEN[2], 0.13, 1.15, true, 0.55); store(p, ...UNTEN[2], 1.25, 2.2, false, 0.6);
  });
  const falten = (p, hell, dunkel) => { p.R(0, 0, 2.11, 2.2, dunkel); for (let x = 0; x < 2.11; x += 0.075) { p.R(x, 0, 0.05, 2.2, hell); p.R(x + 0.012, 0, 0.014, 2.2, 'rgba(226,236,222,0.35)'); } };
  feld('o3', (p) => {
    falten(p, '#83938a', '#56625a'); p.V([[0.93, 0], [1.03, 0], [1.02, 2.2], [0.95, 2.2]], '#2c2422'); p.R(2.0, 0, 0.035, 2.2, 'rgba(150,118,60,0.6)');
    blaetter(p, 0, 0, 2.11, 1.2, 620, ['rgba(38,49,43,0.5)', 'rgba(30,40,35,0.55)', 'rgba(52,68,58,0.5)', 'rgba(61,75,63,0.5)'], 1.1); blaetter(p, 0.05, 0.12, 2.0, 1.05, 210, ['rgba(201,207,228,0.42)', 'rgba(180,188,216,0.4)', 'rgba(216,220,234,0.45)'], 0.9); p.V([[0.0, 1.25], [0.4, 1.25], [0.3, 1.6], [0.0, 1.62]], 'rgba(178,192,224,0.75)'); blaetter(p, 0, 1.22, 2.11, 0.75, 190, ['rgba(58,74,63,0.45)', 'rgba(74,92,77,0.45)', 'rgba(169,183,185,0.35)']);
  });
  feld('o4', (p) => { p.G(0, 0, 2.11, 2.2, '#8d9694', '#b9c1c0', '#9aa8ac'); streifen(p, 0, 0, 2.11, 2.2, 0.09, 0.045, 'rgba(236,240,238,0.45)'); p.V([[1.5, 0], [2.11, 0], [2.11, 2.2], [1.6, 2.2]], 'rgba(62,72,68,0.55)'); p.V([[0.75, 1.55], [1.3, 1.3], [1.45, 2.2], [0.75, 2.2]], 'rgba(96,122,140,0.5)'); p.R(0, 0, 2.11, 0.2, 'rgba(50,58,56,0.4)'); });
  // Erster Stock: senkrechte Lamellen, davor gespiegelt Bäume, das Haus gegenüber und sein Ziegeldach
  feld('u1', (p) => {
    p.G(0, 0, 2.11, 2.11, '#7d8f81', '#73867a', '#92a296'); p.V([[0, 0], [0.72, 0], [0.62, 0.55], [0, 0.72]], '#b9bfd2'); p.V([[1.75, 0], [2.11, 0], [2.11, 0.34], [1.86, 0.3]], '#bcc2d3'); p.V([[1.5, 0], [1.72, 0], [1.6, 0.3]], '#b4bbcd');
    blaetter(p, 0.35, 0.1, 0.4, 0.5, 60, ['#5b6e5f', '#68796a']); blaetter(p, 0, 0.5, 0.7, 0.4, 90, ['#5f7263', '#6c7f6e']); blaetter(p, 0.8, 0.05, 0.6, 0.6, 160, ['rgba(74,92,78,0.7)', 'rgba(86,104,90,0.7)']); blaetter(p, 1.5, 0.12, 0.6, 0.7, 170, ['rgba(76,94,80,0.7)', 'rgba(90,108,93,0.7)']); blaetter(p, 1.5, 1.2, 0.6, 0.35, 60, ['rgba(195,208,200,0.5)', 'rgba(160,180,168,0.5)'], 0.8);
    streifen(p, 0, 0, 2.11, 2.11, 0.088, 0.016, 'rgba(58,78,64,0.5)'); streifen(p, 0.02, 0, 2.11, 2.11, 0.088, 0.034, 'rgba(206,224,206,0.22)');
  });
  feld('u2', (p) => {
    p.R(0, 0, 2.11, 2.11, '#343b45'); p.R(0, 0, 2.11, 0.24, '#a9b1c6'); p.V([[0, 0.23], [1.35, 0.33], [1.5, 1.15], [0, 1.15]], '#3a4152'); for (let y = 0.28; y < 1.12; y += 0.066) p.R(0, y, 1.45, 0.022, 'rgba(14,17,26,0.75)');
    blaetter(p, 0.95, 0.1, 1.16, 1.0, 330, ['#2a3a2f', '#33463a', '#1f2b25', '#41543f']);
    p.R(0, 1.2, 2.11, 0.42, '#868d99'); p.R(0, 1.55, 2.11, 0.055, '#2b2622'); p.R(0, 1.6, 2.11, 0.51, '#b7bfc0'); for (const [x, b] of [[0.0, 0.32], [0.88, 0.36], [1.85, 0.3]]) { p.R(x - 0.035, 1.31, b + 0.07, 0.47, '#c9cfcf'); p.R(x, 1.345, b, 0.39, '#4a5348'); }
    p.R(0.42, 1.2, 0.05, 0.42, '#2b2622'); p.R(1.72, 1.2, 0.05, 0.42, '#2b2622');
    streifen(p, 0.02, 0, 2.11, 1.18, 0.09, 0.046, 'rgba(162,184,158,0.62)'); streifen(p, 0.02, 1.18, 2.11, 0.93, 0.09, 0.052, 'rgba(186,200,192,0.62)'); streifen(p, 0.075, 1.18, 2.11, 0.93, 0.09, 0.014, 'rgba(60,68,78,0.5)');
  });
  feld('u3', (p) => {
    p.R(0, 0, 2.11, 2.11, '#36342f'); p.V([[0.03, 0.36], [1.18, 0.44], [0.86, 0.54], [0.03, 0.55]], '#dcc98e'); p.V([[0.95, 1.12], [1.2, 0.72], [1.36, 1.12]], '#8d93a6'); blaetter(p, 0.1, 0.55, 0.7, 0.5, 60, ['#8f9bb0', '#6b7690', '#22241f']); blaetter(p, 1.4, 0.1, 0.7, 0.7, 60, ['#262b25', '#454d42']);
    p.R(0, 1.2, 2.11, 0.42, '#5a5452'); p.R(0.85, 1.25, 0.35, 0.36, '#7f8796'); p.R(1.55, 1.22, 0.56, 0.4, '#8fae9f'); p.R(0, 1.57, 2.11, 0.05, '#211e1c'); p.R(0, 1.62, 2.11, 0.49, '#a5aba3');
    streifen(p, 0.02, 0, 2.11, 1.18, 0.085, 0.022, 'rgba(196,194,180,0.6)'); streifen(p, 0.02, 1.18, 2.11, 0.93, 0.085, 0.03, 'rgba(206,212,202,0.5)'); streifen(p, 0.07, 1.18, 2.11, 0.93, 0.085, 0.012, 'rgba(50,48,46,0.45)');
  });
  feld('u4', (p) => { p.G(0, 0, 2.11, 2.11, '#4d5853', '#5c6b63', '#6f8279'); streifen(p, 0, 0, 2.11, 2.11, 0.09, 0.03, 'rgba(190,206,196,0.3)'); p.V([[0.5, 0], [1.1, 0], [0.7, 1.15], [0.3, 1.15]], 'rgba(180,190,200,0.28)'); });

  const delta = (p, x, y, b, h, dick, t1 = '#1b8fa6', t2 = '#7d8483') => {   // einfaches Dreieck in den Farben des Ladens
    p.L([[x, y + h], [x + b, y + h], [x + b * 0.47, y]], dick, t2); p.L([[x, y + h], [x + b * 0.47, y]], dick, t1);
  };
  // Schaufenster links: Blumenwand, Ohr-Zeichen, Sockel, Plakate
  feld('laden1', (p, b, h) => {
    p.G(0, 0, b, h, '#77786f', '#96978d', '#b4b3a8'); p.R(2.0, 0, 0.75, h, 'rgba(90,92,82,0.25)');
    for (const [a, e, y0, y1, w] of [[0.15, 0.95, 0.78, 0.5, 0.035], [0.5, 1.9, 0.95, 0.72, 0.02], [0.4, 0.9, 1.25, 1.16, 0.03], [1.4, 1.8, 0.14, 0.05, 0.03], [2.7, 3.6, 0.95, 0.88, 0.02]]) p.L([[a, y0], [e, y1]], w, 'rgba(228,232,232,0.3)');
    const BLUETE = ['#6f2f38', '#86434b', '#a56f77', '#b89692', '#3f332e', '#74505a', '#4f2830', '#94606a', '#39402f', '#a5857a', '#7f3540', '#2f2a28', '#5a4a4a'];
    p.V([[0.9, 0.36], [1.88, 0.36], [1.86, 1.0], [1.6, 1.05], [1.2, 1.0], [0.92, 1.04]], '#3d302e'); for (let i = 0; i < 1100; i++) { const x = 0.87 + r() * 1.03, y = 0.36 + r() * 0.7; p.O(x, y, 0.012 + r() * 0.022, 0.011 + r() * 0.019, aus(BLUETE)); } p.O(1.52, 0.86, 0.035, 0.03, '#b02a34'); p.O(1.3, 0.92, 0.03, 0.026, '#cdb0a8');
    p.L([[1.33, 1.34], [1.4, 1.25], [1.49, 1.26], [1.53, 1.36], [1.5, 1.5], [1.42, 1.66]], 0.085, '#6d7571'); p.O(1.37, 1.39, 0.034, 0.034, '#a8322d');
    p.R(0.05, 1.82, 0.85, 0.11, '#a3506a'); p.R(0.24, 1.62, 0.3, 0.25, '#2d363b'); p.R(0.27, 1.65, 0.24, 0.14, '#4d6470'); for (const [x, w, y] of [[0.56, 0.3, 1.56], [1.2, 0.26, 1.6], [1.49, 0.3, 1.56], [2.02, 0.15, 1.56], [2.2, 0.26, 1.58]]) { p.R(x, y, w, h - y, '#d2d0c4'); p.R(x + w - 0.02, y, 0.02, h - y, 'rgba(90,88,78,0.35)'); p.R(x, y, w, 0.018, '#ecebe2'); }
    p.R(1.13, 1.7, 0.1, 0.13, '#26282a'); p.R(1.8, 1.68, 0.08, 0.11, '#26282a'); p.R(2.28, 1.48, 0.12, 0.1, '#2b2d2f'); p.R(2.47, 1.66, 0.13, 0.1, '#1f2123'); p.R(2.08, 1.28, 0.055, 0.12, '#d9793a'); p.V([[2.08, 1.4], [2.135, 1.4], [2.135, 1.55], [2.02, 1.55]], '#3f7fa6');
    p.R(2.9, 0.68, 0.3, 0.95, '#e6a23c'); p.R(2.9, 0.68, 0.1, 0.07, '#e9ecec'); for (const [y, w] of [[0.86, 0.12], [0.93, 0.1], [1.0, 0.13], [1.05, 0.2]]) p.R(2.91, y, w, 0.022, '#8a5a28');
    p.O(2.97, 1.2, 0.07, 0.08, '#e9e2d6'); p.O(2.99, 1.27, 0.045, 0.05, '#6b4530'); p.O(3.03, 1.4, 0.13, 0.12, '#e8c23f'); p.O(3.14, 1.33, 0.05, 0.16, '#dfe4e8'); p.O(3.13, 1.5, 0.055, 0.08, '#31618f'); for (let i = 0; i < 26; i++) p.O(2.91 + r() * 0.28, 1.53 + r() * 0.09, 0.025, 0.018, aus(['#e8b13a', '#c9882e', '#f0cf6a', '#5a3b22']));
    p.R(2.88, 1.64, 0.37, 0.29, '#e9a94a'); p.R(2.88, 1.64, 0.37, 0.05, '#eef0ee'); p.O(3.02, 1.79, 0.06, 0.08, '#2c5a8c'); p.O(3.12, 1.8, 0.05, 0.07, '#f0d27a'); p.O(3.05, 1.72, 0.03, 0.03, '#5d3c2a');
    p.R(3.46, 0, 0.16, h, '#c3d0c2'); p.R(3.5, 0, 0.03, h, '#dfe9de'); p.R(3.25, 1.84, 0.4, 0.09, '#a3506a'); p.R(0, 0.0, b, 0.36, 'rgba(66,70,64,0.28)');
  });
  const brillen = (p, x, y, b, f) => { for (let s = x; s < x + b - 0.05; s += 0.12) { p.O(s + 0.03, y, 0.024, 0.017, f); p.O(s + 0.085, y, 0.024, 0.017, f); } };
  const blume = (p, x, y, rad) => { for (let i = 0; i < 18; i++) { const w = i / 18 * 6.283; p.O(x + Math.cos(w) * rad * 0.72, y + Math.sin(w) * rad * 0.72, rad * 0.36, rad * 0.13, aus(['#f0b32a', '#e39d1c', '#f6c545']), w); } p.O(x, y, rad * 0.46, rad * 0.44, '#4a2c17'); p.O(x, y, rad * 0.26, rad * 0.25, '#2c1a10'); };
  const strauss = (p, x, y, b) => { for (let i = 0; i < 9; i++) p.L([[x + b * (0.2 + 0.6 * r()), 1.72], [x + b * (0.1 + 0.8 * i / 8), y + 0.1]], 0.012, aus(['#5d7440', '#48602f', '#7a8f52'])); for (let i = 0; i < 26; i++) p.O(x + r() * b, y + 0.02 + r() * 0.1, 0.045, 0.02, aus(['#e7a11d', '#f3bd3a', '#c97f16', '#5a3518'])); };
  // Schaufenster rechts: Regale mit Brillen, Sonnenblumen, dunkles Plakat
  feld('laden2', (p, b, h) => {
    p.G(0, 0, b, h, '#57514a', '#6b6156', '#554b41'); for (let y = 0.5; y < 1.75; y += 0.075) { p.R(0.05, y, 0.75, 0.014, 'rgba(196,164,120,0.45)'); brillen(p, 0.1, y + 0.035, 0.62, aus(['#231d1a', '#6a4a35', '#b9a68c'])); }
    for (const [x, y, w, t] of [[0.02, 0.68, 0.72, 0.42], [0.06, 1.24, 0.74, 0.44]]) { p.R(x, y, w, 0.035, '#b8c4ae'); p.R(x, y + t, w, 0.035, '#a9b5a0'); p.R(x, y, 0.03, t, '#a9b5a0'); p.R(x + w - 0.03, y, 0.03, t, '#a9b5a0'); p.R(x + 0.03, y + 0.05, w - 0.06, t * 0.5, 'rgba(20,18,18,0.55)'); }
    for (let i = 0; i < 40; i++) p.O(0.1 + r() * 0.65, 1.5 + r() * 0.12, 0.012, 0.01, aus(['#c25a3a', '#4a7fb0', '#d8d4c8', '#8f6a3a'])); strauss(p, 0.8, 0.94, 0.38);
    p.R(1.36, 0.42, 0.62, 1.42, '#141b22'); p.R(1.36, 0.42, 0.42, 0.2, '#7e97ad'); blume(p, 1.56, 0.86, 0.23); blume(p, 1.86, 1.05, 0.3); p.V([[1.7, 1.45], [1.96, 1.35], [1.98, 1.72], [1.78, 1.7]], '#c9922a'); p.R(1.36, 1.3, 0.3, 0.5, 'rgba(24,52,72,0.8)');
    for (let y = 0.5; y < 1.1; y += 0.075) brillen(p, 2.02, y, 0.34, 'rgba(216,207,192,0.6)'); strauss(p, 1.98, 0.98, 0.42); p.R(2.0, 1.72, 0.4, 0.1, '#3a3028'); blaetter(p, 2.12, 1.66, 0.22, 0.14, 26, ['#2c3324', '#4c5436']);
    for (let y = 0.62; y < 1.7; y += 0.09) { p.R(2.6, y, 0.6, 0.014, 'rgba(210,200,170,0.4)'); brillen(p, 2.62, y + 0.04, 0.5, aus(['#2a2320', '#7f8a5f', '#a08a68'])); } for (const y of [0.66, 1.22]) p.R(2.58, y, 0.68, 0.035, '#a7b39e');
    for (let i = 0; i < 17; i++) { const y = 0.48 + i * 0.075; p.O(3.24 + (i % 2) * 0.05, y, 0.06, 0.016, '#cfd3d0'); p.O(3.33 + (i % 2) * 0.05, y + 0.03, 0.05, 0.014, '#8f9594'); p.R(3.2, y + 0.045, 0.2, 0.01, '#6c675c'); }
    p.R(3.46, 0, 0.54, h, '#8f8570'); for (let x = 3.48; x < 4; x += 0.06) p.R(x, 0, 0.012, h, 'rgba(60,50,38,0.3)'); p.R(0, 1.78, 3.6, 0.06, '#b48a58'); p.R(0, 1.84, b, 0.09, '#6d6048');
    p.R(0, 0, b, 0.36, 'rgba(28,30,34,0.5)'); for (let i = 0; i < 46; i++) p.O(0.1 + r() * 1.0, 0.1 + r() * 0.2, 0.05 + r() * 0.05, 0.014, aus(['#6f86ad', '#c7ccd6', '#3a4a66', '#8d7a68'])); p.L([[0.35, 0.3], [0.5, 0.16], [0.62, 0.17]], 0.05, 'rgba(226,232,236,0.75)'); p.L([[1.4, 0.24], [2.2, 0.2]], 0.03, 'rgba(120,136,168,0.7)');
    p.T('DELTA', 2.95, 0.2, 0.075, 0.42, '#1c6f80'); delta(p, 3.42, 0.09, 0.26, 0.19, 0.035, '#1d7d90', '#3e5a5c');
  });
  feld('schraeg1', (p, b, h) => { p.G(0, 0, b, h, '#6d786c', '#97a496', '#a9b3a2'); p.R(0.32, 0.4, 0.2, h, '#c2d1c2'); p.R(0.36, 0.4, 0.04, h, '#dbe6da'); p.R(0.56, 0.4, 0.06, h, 'rgba(70,84,74,0.4)'); p.V([[0.05, 1.86], [0.6, 1.72], [0.75, 1.78], [0.3, 1.93], [0.05, 1.93]], '#b4553c'); p.R(0, 0, b, 0.37, 'rgba(74,92,84,0.55)'); delta(p, 0.1, 0.12, 0.17, 0.15, 0.03, '#1d7d90', '#51696a'); p.T('DELTA', 0.52, 0.19, 0.075, 0.34, '#1c6f80'); });
  feld('schraeg2', (p, b, h) => {
    p.G(0, 0, b, h, '#5d6052', '#5a5a4c', '#3d3d33'); for (const y of [0.62, 1.04, 1.5]) { p.R(0.14, y, 0.6, 0.035, '#b4c0a9'); p.R(0.14, y + 0.24, 0.6, 0.03, '#97a38c'); p.R(0.14, y, 0.03, 0.26, '#a5b19b'); p.R(0.17, y + 0.04, 0.55, 0.2, 'rgba(26,28,24,0.6)'); brillen(p, 0.2, y + 0.16, 0.5, aus(['#8b9a5f', '#4d5a34', '#c9c4b0'])); } p.R(0.46, 0.42, 0.05, 1.4, '#8f9a82');
    p.R(0.26, 0.5, 0.2, 0.08, '#a55a48'); p.R(0.56, 1.56, 0.1, 0.12, '#c0392f'); for (const [a, e, y] of [[0.08, 0.7, 0.92], [0.1, 0.66, 0.98]]) p.L([[a, y], [e, y + 0.04]], 0.016, 'rgba(230,236,236,0.6)'); p.V([[0.05, 1.8], [0.72, 1.86], [0.72, 1.93], [0.05, 1.93]], '#b79a68');
    p.R(0, 0, b, 0.37, 'rgba(96,104,76,0.7)'); delta(p, 0.1, 0.11, 0.17, 0.16, 0.032, '#1d7d90', '#51696a'); p.T('DELTA', 0.53, 0.19, 0.08, 0.36, '#1c7384');
  });
  // Eingang: Rückwand der Nische, gläserne Tür mit rundem Griff; rechts der Durchgang mit dem offenen weißen Türblatt
  feld('eingang', (p, b, h) => {
    p.R(0, 0, b, h, '#a9aeae'); p.G(0.07, 0.05, 0.62, 0.22, '#22262c', '#2d3238'); p.G(0.07, 0.45, 0.62, 1.72, '#23262b', '#34373b'); p.G(0.86, 0.05, 0.9, 0.22, '#1b1e24', '#2a2f35'); p.R(1.15, 0.14, 0.4, 0.05, 'rgba(150,160,176,0.35)');
    p.R(0.79, 0.42, 1.04, h, '#8d9393'); p.R(0.81, 0.44, 1.0, h, '#b4b9b9'); p.G(0.9, 0.53, 0.82, 1.62, '#15181c', '#23262b', '#2f3236'); p.V([[1.18, 0.53], [1.72, 0.53], [1.72, 2.15], [1.3, 2.15]], 'rgba(70,72,78,0.4)'); p.R(1.17, 0.6, 0.02, 1.55, 'rgba(120,126,132,0.35)');
    p.L([[0.9, 1.2], [0.99, 1.26], [1.03, 1.38], [0.99, 1.5], [0.9, 1.56]], 0.035, '#c9cdcd');
  });
  feld('seite', (p, b, h) => {
    p.G(0, 0, b, h, '#4c4f52', '#5a5d60'); p.R(0.78, 0, 0.98, h, '#aab0b0'); p.R(0.84, 0.05, 0.82, 0.3, '#5f665f'); p.L([[1.3, 0.1], [1.62, 0.16]], 0.03, 'rgba(236,236,220,0.8)'); p.R(1.46, 0.07, 0.05, 0.26, '#b98a50');
    p.R(0.84, 0.41, 0.84, 1.86, '#3f2a1f'); p.R(1.38, 0.41, 0.3, 1.86, '#6d4a34'); for (const y of [0.55, 0.8, 1.05]) p.R(1.4, y, 0.24, 0.03, '#e2b878'); p.R(0.87, 0.43, 0.49, 1.82, '#d9dad6'); p.R(1.32, 0.43, 0.04, 1.82, '#9da2a0'); p.R(0.84, 2.27, 0.84, 0.06, '#2b2321');
    p.R(1.76, 0, 0.3, h, '#8f9595'); p.R(1.76, 0, 0.02, h, '#c0c5c5'); p.R(2.04, 0, 0.02, h, '#5c6162'); p.R(1.8, 2.02, 0.05, 0.1, '#3c3f40');
  });
  // Schilderband
  const platte = (p, b, h, stoesse) => { p.G(0, 0, b, h, '#f3f4f4', '#e9ebeb'); for (const x of stoesse) p.R(x - 0.004, 0, 0.008, h, 'rgba(120,126,128,0.55)'); for (let x = 0.12; x < b; x += 0.62) { p.O(x, h - 0.035, 0.007, 0.007, '#8f9697'); p.O(x + 0.2, 0.035, 0.007, 0.007, '#8f9697'); } };
  const GRAU = '#7a807f', TUERKIS = '#178ea6';
  feld('band1', (p, b, h) => { platte(p, b, h, []); p.T('AKUSTIK', 1.64, 0.29, 0.34, 2.44, GRAU); });
  feld('band2', (p, b, h) => { platte(p, b, h, [0.93, 4.45]); delta(p, 0.2, 0.1, 0.5, 0.32, 0.075); p.T('DELTA', 2.70, 0.262, 0.34, 1.81, TUERKIS); delta(p, 4.65, 0.1, 0.5, 0.32, 0.075); });
  feld('band3', (p, b, h) => { platte(p, b, h, [2.62]); p.T('OPTIC', 1.332, 0.27, 0.34, 1.75, GRAU); });
  feld('schild', (p, b, h) => { p.R(0, 0, b, h, '#cfd4d4'); p.R(0.015, 0.015, b - 0.03, h - 0.03, '#f1f3f2'); delta(p, 0.17, 0.15, 0.48, 0.38, 0.075); p.T('DELTA', 0.41, 0.77, 0.165, 0.68, TUERKIS); p.T('OPTIC &', 0.41, 0.98, 0.1, 0.62, GRAU, '700 {}px Arial, Helvetica, sans-serif'); p.T('AKUSTIK', 0.41, 1.155, 0.105, 0.68, GRAU, '700 {}px Arial, Helvetica, sans-serif'); });
  feld('stele', (p, b, h) => {
    p.R(0, 0, b, h, '#eef1f2'); p.R(0.03, 0.02, 0.44, 0.05, '#2a2d30'); for (const [y, w] of [[0.15, 0.3], [0.21, 0.16], [0.27, 0.36], [0.31, 0.38], [0.36, 0.22], [0.4, 0.3]]) p.R(0.05, y, w, 0.02, 'rgba(70,88,120,0.75)'); p.R(0.36, 0.12, 0.04, 0.1, '#33373b'); p.R(0.0, 0.46, b, 0.08, '#2f6cb4');
    p.G(0, 0.56, b, 0.42, '#3b5ea8', '#1f3d86', '#2c5ba6'); p.O(0.12, 0.66, 0.12, 0.06, 'rgba(210,222,240,0.6)'); for (const y of [0.8, 0.86, 0.91]) p.R(0.06, y, 0.3, 0.014, 'rgba(220,230,244,0.7)'); p.G(0, 1.0, b, 0.3, '#2f9c86', '#59b79a'); for (const y of [1.08, 1.13]) p.R(0.06, y, 0.32, 0.02, 'rgba(232,246,240,0.8)');
  });
  feld('haeuschen', (p, b, h) => {
    p.R(0, 0, b, h, '#e9ebea'); p.O(0.32, 0.24, 0.075, 0.075, '#2a2c2e'); p.L([[0.285, 0.26], [0.32, 0.2], [0.33, 0.27], [0.36, 0.22]], 0.012, '#e9ebea'); p.T('LUXUSKRAM', 0.32, 0.385, 0.032, 0.44, '#3a3d3f', '700 {}px Arial, Helvetica, sans-serif');
    p.L([[0.05, 0.56], [0.16, 0.49], [0.32, 0.465], [0.48, 0.49], [0.59, 0.56]], 0.008, 'rgba(90,94,96,0.55)'); p.R(0.05, 0.56, 0.008, 0.8, 'rgba(90,94,96,0.45)'); p.R(0.585, 0.56, 0.008, 0.8, 'rgba(90,94,96,0.45)');
    for (const y of [0.58, 1.14]) p.V([[0.05, y - 0.02], [0.18, y], [0.21, y], [0.18, y + 0.012], [0.05, y + 0.02]], '#2a2c2e'); p.T('Geschenkhäuschen', 0.33, 0.72, 0.042, 0.46, '#3a3d3f', "italic 400 {}px Georgia, 'Times New Roman', serif");
    p.R(0.305, 0.8, 0.03, 0.05, '#2a2c2e'); p.R(0.27, 0.98, 0.15, 0.13, '#a9713f'); p.R(0.28, 1.0, 0.13, 0.03, '#d9b48a'); p.R(0.54, 1.02, 0.05, 0.05, '#2f3133');
  });
  // Seiten, Rückseite und Gauben
  const scheibe = (p, x, y, b, h, oben = '#66727a', unten = '#2f3539') => { p.R(x - 0.014, y - 0.014, b + 0.028, h + 0.028, 'rgba(60,58,52,0.4)'); p.G(x, y, b, h, oben, unten); };
  feld('gaubentuer', (p, b, h) => { p.R(0, 0, b, h, '#d6d8d5'); for (let i = 0; i < 4; i++) { scheibe(p, 0.08 + i * 1.085, 0.08, 0.98, h - 0.2, '#5d6a74', '#30363b'); p.V([[0.08 + i * 1.085, 0.08], [0.5 + i * 1.085, 0.08], [0.08 + i * 1.085, 0.9]], 'rgba(196,208,220,0.22)'); } });
  feld('balkontuer', (p, b, h) => { p.R(0, 0, b, h, '#e8e7e2'); for (const x of [0.09, 0.95]) { scheibe(p, x, 0.09, 0.76, h - 0.2); p.R(x, 0.09, 0.2, h - 0.2, 'rgba(206,208,200,0.5)'); } });
  feld('loggia', (p, b, h) => { p.G(0, 0, b, h, '#6d6f70', '#8f9090'); p.R(0.3, 0.5, 1.0, h - 0.5, '#d9d9d4'); scheibe(p, 0.38, 0.6, 0.84, h - 0.8, '#3d464c', '#24282b'); p.R(1.45, 0.5, 1.0, 1.5, '#d9d9d4'); scheibe(p, 1.53, 0.58, 0.84, 1.34, '#3d464c', '#24282b'); });
  feld('fenster', (p, b, h) => { p.R(0, 0, b, h, '#ebeae5'); scheibe(p, 0.09, 0.09, b - 0.18, h - 0.18); p.R(0.09, 0.7, b - 0.18, 0.4, 'rgba(210,212,204,0.4)'); });
  feld('doppel', (p, b, h) => { p.R(0, 0, b, h, '#ebeae5'); for (const x of [0.09, 0.95]) { scheibe(p, x, 0.09, 0.76, h - 0.18); p.R(x, 0.72, 0.76, 0.36, 'rgba(210,212,204,0.4)'); } });
  feld('rollo', (p, b, h) => { p.R(0, 0, b, h, '#e3e3de'); p.R(0.07, 0.06, b - 0.14, h - 0.1, '#b4b7b7'); for (let y = 0.1; y < h - 0.06; y += 0.055) p.R(0.07, y, b - 0.14, 0.014, 'rgba(94,98,100,0.45)'); });
  feld('gaubenfenster', (p, b, h) => { p.R(0, 0, b, h, '#dcdcd6'); for (const x of [0.07, 0.69]) scheibe(p, x, 0.08, 0.54, h - 0.17, '#5b676f', '#2c3236'); });
  feld('dachfenster', (p, b, h) => { p.R(0, 0, b, h, '#5b5d5e'); p.G(0.08, 0.08, b - 0.16, h - 0.16, '#b7c6cf', '#7f93a0'); p.V([[0.08, 0.08], [0.6, 0.08], [0.08, 1.0]], 'rgba(238,244,248,0.4)'); });
  return textur(c, false);
}

// ---------- Bauen ----------
export function buildDelta(Hb) {
  const gruppe = new THREE.Group(); gruppe.name = 'delta';
  gruppe.userData.dispose = () => {};
  if (!bereit) return { group: gruppe, obstacles: [] };
  const K = new Kleinteile(Hb), stein = new Teil(), putz = new Teil(), dach = new Teil(), bild = new Teil(), laub = new Teil(), boden = new Teil(), r = zufall(6012);
  const EINS = farbe('#ffffff'), RAHMEN = farbe('#e2e1dc'), GRANIT = farbe('#8f9292'), BLECH = farbe('#505456'), RINNE = farbe('#6c7172'), ZINK = farbe('#8b9496'), TUERKIS = farbe('#178ea6'), WEISS = farbe('#eceeed');
  const PUTZ = farbe('#f1f0ec'), GRAUPUTZ = farbe('#b9b7b0'), BRAUN = farbe('#3a3533'), STAHL = farbe('#a7adaf'), SIMS = farbe('#c9cbc7');
  const neg = (v) => v.map((q) => -q), dunkler = (c, f) => c.clone().multiplyScalar(f), V2 = (p) => new THREE.Vector2(p[0], p[1]);
  const P = (u, y, s) => { const q = XZ(u, s); return [q[0], y, q[1]]; }, N = (du, dy, ds) => { const q = XZ(du, ds), l = Math.hypot(q[0], dy, q[1]); return [q[0] / l, dy / l, q[1] / l]; };
  const OST = N(1, 0, 0), WEST = N(-1, 0, 0), NORD = N(0, 0, 1), SUED = N(0, 0, -1), AUF = [0, 1, 0], RUNTER = [0, -1, 0];

  /** Wand von a nach b (u, s), von außen gesehen von links nach rechts: E(t, y, o) = t Meter ab a, Höhe y, o Meter davor */
  const wand = (a, b) => {
    const A = XZ(...a), B = XZ(...b), l = Math.hypot(B[0] - A[0], B[1] - A[1]), t = [(B[0] - A[0]) / l, 0, (B[1] - A[1]) / l], n = [-t[2], 0, t[0]];
    return { l, t, n, E: (s, y, o = 0) => [A[0] + t[0] * s + n[0] * o, y, A[1] + t[2] * s + n[2] * o] };
  };
  const eck = (s0, s1, y0, y1) => [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], meter = (s, y) => [s, y];
  const flaeche = (teil, W, umriss, { loch = [], o = 0, uv = meter, col = EINS, n = W.n } = {}) => {
    const alle = [...umriss, ...loch.flat()];
    for (const f of THREE.ShapeUtils.triangulateShape(umriss.map(V2), loch.map((l) => l.map(V2)))) { const [a, b, c] = f.map((i) => alle[i]); teil.tri(W.E(...a, o), W.E(...b, o), W.E(...c, o), n, col, uv(...a), uv(...b), uv(...c)); }
  };
  /** Waagerechte Fläche oder Fläche auf dem Dach: Umriss in (u, s), Höhe y oder y(s) */
  const platte = (teil, p, y, n, col = EINS, uv = meter) => {
    const h = typeof y === 'function' ? y : () => y, q = p.map(([u, s]) => P(u, h(s), s));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p.map(V2), [])) teil.tri(q[a], q[b], q[c], n, col, uv(...p[a]), uv(...p[b]), uv(...p[c]));
  };
  const tafel = (W, name, s0, s1, y0, y1, o = 0.012) => bild.quad(W.E(s0, y0, o), W.E(s1, y0, o), W.E(s1, y1, o), W.E(s0, y1, o), W.n, EINS, uvIn(name, 0, 1), uvIn(name, 1, 1), uvIn(name, 1, 0), uvIn(name, 0, 0));
  const kasten = (W, s0, s1, y0, y1, o0, o1, col) => K.balken(W.E(s0, (y0 + y1) / 2, (o0 + o1) / 2), W.E(s1, (y0 + y1) / 2, (o0 + o1) / 2), o1 - o0, y1 - y0, col);
  /** Laibung eines Lochs von o nach hinten bis h */
  const laibung = (W, s0, s1, y0, y1, o, h, col, boden = col) => {
    const q = (a, b, c, d, n, f) => K.quad(W.E(...a), W.E(...b), W.E(...c), W.E(...d), n, f);
    q([s0, y0, o], [s0, y1, o], [s0, y1, h], [s0, y0, h], W.t, col); q([s1, y0, o], [s1, y1, o], [s1, y1, h], [s1, y0, h], neg(W.t), col);
    q([s0, y1, o], [s1, y1, o], [s1, y1, h], [s0, y1, h], RUNTER, dunkler(col, 0.75)); q([s0, y0, o], [s1, y0, o], [s1, y0, h], [s0, y0, h], AUF, boden);
  };
  const nische = (W, [s0, s1, y0, y1], tief, name, { o = 0, col = PUTZ, sims = true } = {}) => {
    laibung(W, s0, s1, y0, y1, o, o - tief, col); tafel(W, name, s0, s1, y0, y1, o - tief);
    if (sims) kasten(W, s0 - 0.04, s1 + 0.04, y0 - 0.05, y0, o - tief, o + 0.05, SIMS);
  };
  const rinne = (a, b, rad = 0.075, col = RINNE) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), q = [-(b[2] - a[2]) / l, 0, (b[0] - a[0]) / l], n = 6, Q = (m, w) => [m[0] + q[0] * Math.cos(w) * rad, m[1] - Math.sin(w) * rad, m[2] + q[2] * Math.cos(w) * rad], R = (w) => [q[0] * Math.cos(w), -Math.sin(w), q[2] * Math.cos(w)];
    for (let i = 0; i < n; i++) { const w0 = i / n * Math.PI, w1 = (i + 1) / n * Math.PI; K.rund(Q(a, w0), Q(b, w0), Q(b, w1), R(w0), R(w0), R(w1), col); K.rund(Q(a, w0), Q(b, w1), Q(a, w1), R(w0), R(w1), R(w1), col); }
    const u = (m) => [m[0], m[1] - 0.012, m[2]]; K.quad(u(Q(a, 0)), u(Q(b, 0)), u(Q(b, Math.PI)), u(Q(a, Math.PI)), AUF, dunkler(col, 0.55));
    for (const [m, s] of [[a, -1], [b, 1]]) for (let i = 1; i < n; i++) K.tri(Q(m, 0), Q(m, i / n * Math.PI), Q(m, (i + 1) / n * Math.PI), [s * (b[0] - a[0]) / l, 0, s * (b[2] - a[2]) / l], col);
  };
  /** Rohr durch mehrere Punkte ohne Lücken an den Knicken: quer = Richtung quer zur Ebene, in der es sich biegt */
  const rohr = (punkte, rad, col, quer, n = 8) => {
    const eins = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, d = punkte.slice(1).map((p, i) => eins(p.map((v, j) => v - punkte[i][j])));
    const ringe = punkte.map((p, i) => {
      const a = d[Math.max(0, i - 1)], b = d[Math.min(i, d.length - 1)], t = eins(a.map((v, j) => v + b[j])), k = 1 / Math.max(0.5, a[0] * t[0] + a[1] * t[1] + a[2] * t[2]), h = [t[1] * quer[2] - t[2] * quer[1], t[2] * quer[0] - t[0] * quer[2], t[0] * quer[1] - t[1] * quer[0]];
      return Array.from({ length: n }, (_, m) => { const c = Math.cos(m / n * Math.PI * 2), s = Math.sin(m / n * Math.PI * 2); return [p.map((v, j) => v + rad * (quer[j] * c + h[j] * s * k)), quer.map((v, j) => v * c + h[j] * s)]; });
    });
    for (let i = 0; i + 1 < ringe.length; i++) for (let m = 0; m < n; m++) { const [A, a] = ringe[i][m], [B, b] = ringe[i][(m + 1) % n], [C, c] = ringe[i + 1][(m + 1) % n], [E, e] = ringe[i + 1][m]; K.rund(A, B, C, a, b, c, col); K.rund(A, C, E, a, c, e, col); }
  };
  /** Bügel aus Rohr: Füße bei 0 und l, oben rund mit Halbmesser e */
  const buegel = (W, l, fuss, oben, e, dick, col) => {
    const p = [W.E(0, fuss, 0)]; for (let i = 0; i <= 6; i++) { const w = i / 6 * Math.PI / 2; p.push(W.E(e - Math.cos(w) * e, oben - e + Math.sin(w) * e, 0)); } for (let i = 0; i <= 6; i++) { const w = i / 6 * Math.PI / 2; p.push(W.E(l - e + Math.sin(w) * e, oben - e + Math.cos(w) * e, 0)); }
    rohr([...p, W.E(l, fuss, 0)], dick, col, W.n, 10);
  };
  const fallrohr = (punkte, quer) => rohr(punkte, 0.055, ZINK, quer);

  // ======================= Vorderseite: Granit, Zinnen, Fenster =======================
  const L = F.slice(0, 5).map((a, i) => wand(a, F[i + 1])), uvF = (i) => (s, y) => [(AB[i] + s) / GB, (y - GU) / GH];
  const KERBEN = [[], [[1.19, 2.54]], [[0.77, 2.08], [3.34, 4.68]], [[0.76, 2.07]]], ERDE = [[], [[1.4, 2.46]], [[0.9, 1.92], [3.45, 4.42]], [[0.85, 1.78]]], DICK = 0.42;
  const FENSTER = [[], [[0.82, 'o1', 'u1']], [[0.36, 'o2', 'u2'], [2.94, 'o3', 'u3']], [[0.33, 'o4', 'u4']]], MOOS = ['#4d4334', '#3d362c', '#5b5238', '#352f28'].map(farbe);
  for (const i of [0, 4]) flaeche(stein, L[i], eck(0, L[i].l, 7.6, 14.72), { uv: uvF(i) });
  const { karte, strauch, hecke } = blattwerk(K, laub, r);
  /** Erkerfenster: weißer Rahmen mit sechs Scheiben 12 cm hinter dem Stein, das Glasbild noch 5 cm dahinter */
  const erkerfenster = (W, s0, y0, hoch, name) => {
    const s1 = s0 + 2.11, y1 = y0 + hoch, t = -0.12, gr = hoch > 2.15, [oa, ob] = gr ? [1.06, 2.09] : [1.02, 2.01], [ua, ub] = gr ? [0.17, 0.93] : [0.11, 0.88];
    const scheiben = [...OBEN.map(([a, e]) => [s0 + a, s0 + e, y0 + oa, y0 + ob]), ...UNTEN.map(([a, e]) => [s0 + a, s0 + e, y0 + ua, y0 + ub])];
    laibung(W, s0, s1, y0, y1, 0, t, GRANIT); flaeche(K, W, eck(s0, s1, y0, y1), { loch: scheiben.map((q) => eck(...q)), o: t, col: RAHMEN });
    for (const q of scheiben) laibung(W, ...q, t, t - 0.05, dunkler(RAHMEN, 0.8)); tafel(W, name, s0, s1, y0, y1, t - 0.05);
    const strich = (a, e, c, d) => { const o = t + 0.003, f = farbe('#aaa89d'); K.quad(W.E(a, c, o), W.E(e, c, o), W.E(e, d, o), W.E(a, d, o), W.n, f); };       // Fuge um die Flügel
    for (const [a, e, c, d] of scheiben.slice(0, 3)) { const w = 0.055, f = 0.009; strich(a - w, e + w, c - w - f, c - w); strich(a - w, e + w, d + w - 0.02, d + w + f - 0.02); strich(a - w - f, a - w, c - w, d + w - 0.02); strich(e + w, e + w + f, c - w, d + w - 0.02); }
    kasten(W, s0 - 0.02, s1 + 0.02, y0 - 0.035, y0 + 0.012, t, 0.05, farbe('#b5b3a3'));
  };
  for (const i of [1, 2, 3]) {
    const W = L[i], hinten = -DICK, zinnen = []; let von = 0;
    for (const [a, e] of KERBEN[i]) { zinnen.push([von, a]); von = e; } zinnen.push([von, W.l]);
    const kopf = [[W.l, ZINNE], ...[...KERBEN[i]].reverse().flatMap(([a, e]) => [[e, ZINNE], [e, KERBE], [a, KERBE], [a, ZINNE]]), [0, ZINNE]];
    flaeche(stein, W, [[0, DECKE], [W.l, DECKE], ...kopf], { uv: uvF(i), loch: FENSTER[i].flatMap(([s]) => [eck(s, s + 2.11, 14.45, 16.65), eck(s, s + 2.11, 11.51, 13.62)]) });
    for (const [s, o, u] of FENSTER[i]) { erkerfenster(W, s, 14.45, 2.2, o); erkerfenster(W, s, 11.51, 2.11, u); }
    K.quad(W.E(0, TERR, hinten), W.E(W.l, TERR, hinten), W.E(W.l, KERBE, hinten), W.E(0, KERBE, hinten), neg(W.n), SIMS);
    for (const [a, e] of zinnen) { K.quad(W.E(a, KERBE, hinten), W.E(e, KERBE, hinten), W.E(e, ZINNE, hinten), W.E(a, ZINNE, hinten), neg(W.n), SIMS); kasten(W, a ? a : -0.016, e < W.l ? e : W.l + 0.016, ZINNE, ZINNE + 0.05, hinten - 0.03, 0.035, BLECH); }
    for (const [a, e] of KERBEN[i]) { kasten(W, a, e, KERBE - 0.02, KERBE + 0.04, hinten - 0.03, 0.035, BLECH); kasten(W, a - 0.045, a, KERBE - 0.02, ZINNE + 0.05, hinten - 0.03, 0.036, BLECH); kasten(W, e, e + 0.045, KERBE - 0.02, ZINNE + 0.05, hinten - 0.03, 0.036, BLECH); }
    for (const [a, e] of ERDE[i]) {                                       // Pflanzkästen, verwittert und bemoost
      kasten(W, a, e, KERBE + 0.03, KERBE + 0.23, -0.4, -0.08, farbe('#4a4238'));
      for (let s = a + 0.04; s < e - 0.02; s += 0.062) { const h = 0.05 + r() * 0.06, o = -0.1 - r() * 0.04; kasten(W, s - 0.036, s + 0.036, KERBE + 0.2, KERBE + 0.23 + h * 0.6, -0.38 + r() * 0.06, o + 0.03, MOOS[(r() * 4) | 0]); if (r() < 0.6) karte(W.E(s, KERBE + 0.27 + h * 0.5, -0.16 - r() * 0.14), [0, 1, 0], 0.12 + r() * 0.07, dunkler(MOOS[(r() * 4) | 0], 1.5)); }
    }
  }
  // Brüstung an den Seiten der Terrasse, zurück bis ins Dach
  for (const [u, aussen, innen, z] of [[F[1][0], OST, WEST, -1], [F[4][0], WEST, OST, 1]]) {
    const hinten = FS + (FIRST - ZINNE) / NEIG, vorn = 45.647, ui = u + z * DICK, uv = (s, y) => [(AB[2] + s - 38) / GB, (y - 9) / GH - 0.4];
    for (const [a, n, f, unten] of [[u, aussen, GRANIT, 14.6], [ui, innen, SIMS, TERR]]) { const e = [P(a, unten, vorn), P(a, ZINNE, vorn), P(a, ZINNE, hinten), P(a, unten, FS + (FIRST - unten) / NEIG)]; if (unten < TERR) stein.quad(...e, n, EINS, uv(vorn, unten), uv(vorn, ZINNE), uv(hinten, ZINNE), uv(hinten, unten)); else K.quad(...e, n, f); }
    K.balken(P(u + z * DICK / 2, ZINNE + 0.025, vorn), P(u + z * DICK / 2, ZINNE + 0.025, hinten), DICK + 0.065, 0.05, BLECH);
  }
  platte(putz, [F[1], F[2], F[3], F[4], [F[4][0], 43.0], [F[1][0], 43.0]], TERR, AUF, farbe('#a9a59d'));
  rohr([P(-30.84, 17.2, 45.45), P(-30.84, 15.25, 45.45), P(-30.7, 15.0, 45.5)], 0.04, dunkler(ZINK, 0.7), NORD);

  // ======================= Schilderband, Leuchtröhren =======================
  for (const [i, name, a, e] of [[1, 'band1', 0.08, L[1].l + 0.027], [2, 'band2', -0.027, L[2].l + 0.027], [3, 'band3', -0.027, 2.97]]) {
    const W = L[i], o = 0.11, y0 = 10.96, y1 = 11.48; tafel(W, name, a, e, y0, y1, o);
    K.quad(W.E(a, y1, 0), W.E(e, y1, 0), W.E(e, y1, o), W.E(a, y1, o), AUF, WEISS); K.quad(W.E(a, y0, 0), W.E(e, y0, 0), W.E(e, y0, o), W.E(a, y0, o), RUNTER, SIMS);
    if (i === 1) K.quad(W.E(a, y0, 0), W.E(a, y0, o), W.E(a, y1, o), W.E(a, y1, 0), neg(W.t), WEISS); if (i === 3) K.quad(W.E(e, y0, 0), W.E(e, y0, o), W.E(e, y1, o), W.E(e, y1, 0), W.t, WEISS);
  }
  for (const [i, a, e] of [[1, -0.04, 3.08], [2, 0.43, 5.42], [3, 0.74, 4.0]]) {
    const W = L[i], y = 11.515, o = 0.155, f = farbe('#a9aca0'); K.stange(W.E(a, y, o), W.E(e, y, o), 0.022, f, { n: 7 });
    for (let s = a + 0.5; s < Math.min(e, W.l - 0.05); s += 1.0) { K.stange(W.E(s - 0.02, y, o), W.E(s + 0.02, y, o), 0.03, dunkler(f, 0.62), { n: 7 }); K.balken(W.E(s, y - 0.01, 0), W.E(s, y - 0.01, o), 0.025, 0.015, dunkler(f, 0.62)); }
  }

  // ======================= Erdgeschoss: Schaufenster, Pfeiler, Eingangsnische =======================
  const sockel = (a, b, versatz) => {
    const W = wand(a, b); flaeche(stein, W, eck(-0.012, W.l + 0.012, 7.9, 8.87), { o: 0.04, uv: (s, y) => [(AB[1] + 0.3 + versatz + s) / GB, (y - 7.9 + 0.3) / GH] }); K.quad(W.E(-0.012, 8.87, 0.04), W.E(W.l + 0.012, 8.87, 0.04), W.E(W.l + 0.012, 8.87, -0.1), W.E(-0.012, 8.87, -0.1), AUF, GRANIT);
    return W;
  };
  const schaufenster = (a, b, scheiben, [k0, k1], name, versatz) => {
    const W = sockel(a, b, versatz), loch = scheiben.flatMap(([s, e]) => [[s, e, 8.94, k0], [s, e, k1, 10.715]]);
    flaeche(K, W, eck(0, W.l, 8.87, DECKE + 0.02), { loch: loch.map((q) => eck(...q)), col: RAHMEN }); for (const q of loch) laibung(W, ...q, 0, -0.06, dunkler(RAHMEN, 0.8)); tafel(W, name, 0, W.l, 8.87, 10.80, -0.06);
    for (const [s, e] of scheiben) for (const q of [s - 0.045, e + 0.038]) if (q > 0.03 && q < W.l - 0.03) K.quad(W.E(q, 8.9, 0.003), W.E(q + 0.008, 8.9, 0.003), W.E(q + 0.008, 10.76, 0.003), W.E(q, 10.76, 0.003), W.n, farbe('#a5a49b'));
  };
  schaufenster(LA, LE, [[0.14, 0.95], [1.11, 1.82], [2.01, 2.72], [2.88, 3.62]], [10.36, 10.45], 'laden1', 0); schaufenster(NL, NLI, [[0.08, 0.72]], [10.36, 10.45], 'schraeg1', 4.2);
  schaufenster(NRI, NR, [[0.06, 0.70]], [10.38, 10.47], 'schraeg2', 5.4); schaufenster(RA, RE, [[0.06, 1.15], [1.30, 2.41], [2.57, 3.80]], [10.40, 10.50], 'laden2', 6.6);
  flaeche(stein, wand([F[1][0] + 0.02, F[1][1]], [LA[0] - 0.02, LA[1]]), eck(0, 0.116, 7.6, DECKE), { uv: (s, y) => uvF(0)(0.8 + s, y) });
  for (const [a, b] of [[LE, NL], [NR, RA]]) { const W = sockel(a, b, 11); kasten(W, 0, W.l, 8.86, DECKE, -0.16, 0.025, TUERKIS); }
  {
    const links = wand(NLI, HL), hinten = wand(HL, HR), rechts = wand(HR, NRI), y0 = BODEN, PF = farbe('#a3a8a8');
    flaeche(K, links, eck(0, links.l, y0, DECKE), { col: farbe('#7d8182') }); kasten(links, 0.02, 0.3, y0, DECKE, 0, 0.03, PF); tafel(hinten, 'eingang', 0, hinten.l, y0, DECKE, 0); tafel(rechts, 'seite', 0, rechts.l, y0, DECKE, 0);
    kasten(rechts, 1.76, 2.05, y0, DECKE, 0.0, 0.03, PF); kasten(hinten, 0.79, 0.86, y0, DECKE, 0, 0.04, PF); kasten(hinten, 1.76, 1.83, y0, DECKE, 0, 0.04, PF); kasten(hinten, 0, hinten.l, 10.35, 10.5, 0, 0.035, PF);
    rohr([[0.9, 9.62], [0.98, 9.58], [1.03, 9.48], [1.04, 9.4], [1.03, 9.32], [0.98, 9.22], [0.9, 9.18]].map(([s, y]) => hinten.E(s, y, 0.09)), 0.016, STAHL, hinten.n, 6); for (const y of [9.62, 9.18]) K.stange(hinten.E(0.9, y, 0), hinten.E(0.9, y, 0.09), 0.014, STAHL);
    const vorn = 46.12, umriss = [[-34.86, vorn], NL, NLI, HL, HR, NRI, NR, [-37.98, vorn]], ST = farbe('#9b9c98');
    platte(K, umriss, y0, AUF, ST); K.quad(P(-34.86, 8.1, vorn), P(-37.98, 8.1, vorn), P(-37.98, y0, vorn), P(-34.86, y0, vorn), NORD, dunkler(ST, 0.8));
    for (const s of [44.3, 45.1, 45.9]) platte(K, [[s > 45.5 ? -34.95 : -35.5, s], [s > 45.5 ? -37.85 : -37.38, s], [s > 45.5 ? -37.85 : -37.38, s + 0.012], [s > 45.5 ? -34.95 : -35.5, s + 0.012]], y0 + 0.004, AUF, dunkler(ST, 0.55));
    platte(K, [[-36.05, 43.85], [-37.3, 43.85], [-37.3, 45.2], [-36.05, 45.2]], y0 + 0.014, AUF, farbe('#2b2b2c'));
    platte(K, [F[1], F[2], F[3], F[4], RA, NR, NRI, HR, HL, NLI, NL, LE, LA], DECKE, RUNTER, farbe('#b4b6b4'));
  }

  // ======================= Dach =======================
  const LAENGS = Math.hypot(1, NEIG), uvD = (u, s) => [u / PFANNE[0], (FS - Math.abs(s - FS) + 0) * LAENGS / PFANNE[1]], WO = [-43.40, -29.66], TU = 45.94, TS = 30.34, nN = N(0, 1, NEIG), nS = N(0, 1, -NEIG);
  const nordseite = [[WO[0], FS], [WO[1], FS], [WO[1], TU], [F[1][0], TU], [F[1][0], 43.05], [F[4][0], 43.05], [F[4][0], TU], [WO[0], TU]], suedseite = [[WO[0], FS], [WO[0], TS], [-39.4, TS], [-39.4, 31.5], [-33.66, 31.5], [-33.66, TS], [WO[1], TS], [WO[1], FS]];
  for (const [p, n] of [[nordseite, nN], [suedseite, nS]]) { platte(dach, p, dachY, n, EINS, uvD); platte(K, p, (s) => dachY(s) - 0.12, neg(n), farbe('#6b645d')); }
  for (const u of WO) for (const e of [TU, TS]) {                         // Ortgang: Brett und Ziegelkante
    const q = u < MITTE ? WEST : OST, x = u + (u < MITTE ? 0.01 : -0.01); K.balken(P(x, FIRST - 0.13, FS), P(x, dachY(e) - 0.13, e), 0.04, 0.2, BRAUN, q); K.balken(P(x, FIRST + 0.02, FS), P(x, dachY(e) + 0.02, e), 0.12, 0.045, farbe('#443e3b'), q);
  }
  { const n = 36, Z = farbe('#4c4542'); for (let i = 0; i < n; i++) { const a = WO[0] + (WO[1] - WO[0]) * i / n, b = WO[0] + (WO[1] - WO[0]) * (i + 0.94) / n; K.stange(P(a, FIRST + 0.01, FS), P(b, FIRST + 0.01, FS), 0.115, Z.clone().multiplyScalar(0.88 + r() * 0.24), { n: 6, r1: 0.1 }); } }
  // Traufen: vorn neben dem Erker mit dunklem Kasten, hinten neben dem Vorbau
  for (const [i, a, e, u] of [[0, -0.24, 1.06, 0.32], [4, -0.04, 1.25, 0.44]]) {
    const W = L[i], y = dachY(TU); kasten(W, a, e, y - 0.2, y - 0.03, 0, 0.27, farbe('#3c3a3a')); K.quad(W.E(a, y - 0.2, 0), W.E(e, y - 0.2, 0), W.E(e, y - 0.2, 0.27), W.E(a, y - 0.2, 0.27), RUNTER, BRAUN); rinne(W.E(a - 0.02, y + 0.02, 0.35), W.E(e + (i ? 0.02 : 0.1), y + 0.02, 0.35), 0.075);
    fallrohr([W.E(u, y - 0.05, 0.35), W.E(u, y - 0.16, 0.33), W.E(u, y - 0.62, 0.12), W.E(u, 8.1, 0.12)], W.t); for (const h of [13.0, 11.0, 9.4]) K.stange(W.E(u, h - 0.025, 0.12), W.E(u, h + 0.025, 0.12), 0.064, dunkler(ZINK, 0.75), { n: 8 });
  }
  for (const [a, e, u] of [[WO[0], -39.42, -42.95], [-33.64, WO[1], -30.15]]) {
    const y = dachY(TS); rinne(P(a, y + 0.02, TS - 0.06), P(e, y + 0.02, TS - 0.06)); K.balken(P(a, y - 0.09, TS + 0.03), P(e, y - 0.09, TS + 0.03), 0.04, 0.18, BRAUN);
    fallrohr([P(u, y - 0.05, TS - 0.06), P(u, y - 0.2, TS - 0.04), P(u, y - 0.5, 30.54), P(u, 4.8, 30.54)], OST);
  }
  // Dachfenster, Schüssel, Schornstein (auf der Südseite)
  for (const [u, s, b, h] of [[-36.45, 37.32, 1.1, 1.62], [-38.7, 34.5, 0.56, 0.98], [-37.5, 34.5, 0.56, 0.98]]) {
    const t = h / 2 / LAENGS, o = 0.07, q = (du, ds) => { const p = P(u + du, dachY(s + ds), s + ds); return p.map((v, i) => v + nS[i] * o); }, [a, c, d, e] = [q(-b / 2, -t), q(b / 2, -t), q(b / 2, t), q(-b / 2, t)], tief = (p) => p.map((v, i) => v - nS[i] * (o + 0.02));
    bild.quad(a, c, d, e, nS, EINS, uvIn('dachfenster', 0, 1), uvIn('dachfenster', 1, 1), uvIn('dachfenster', 1, 0), uvIn('dachfenster', 0, 0)); for (const [x, y, n] of [[a, c, N(0, -1, -1)], [c, d, OST], [d, e, N(0, 1, 1)], [e, a, WEST]]) K.quad(x, y, tief(y), tief(x), n, farbe('#55585a'));
  }
  {
    const m = P(-35.9, dachY(34.15) + 0.42, 34.1), n = N(0.35, 0.45, -1), q = [n[2], 0, -n[0]], l = Math.hypot(q[0], q[2]), a = [q[0] / l, 0, q[2] / l], b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
    for (let i = 0; i < 14; i++) { const R = (k) => { const w = k / 14 * 6.2832; return [0, 1, 2].map((j) => m[j] + (a[j] * Math.cos(w) + b[j] * Math.sin(w)) * 0.36); }; K.beidseitig([m, R(i), R(i + 1)], n, farbe('#dfe1df'), farbe('#b9bcba')); }
    K.stange(P(-35.9, dachY(34.25) - 0.1, 34.25), m, 0.025, STAHL); K.stange(m, [0, 1, 2].map((j) => m[j] + n[j] * 0.4 - (j === 1 ? 0.1 : 0)), 0.012, STAHL);
    K.balken(P(-33.05, 21.0, 37.45), P(-33.05, 22.74, 37.45), 0.8, 0.9, farbe('#77726f'), NORD); K.balken(P(-33.05, 22.74, 37.45), P(-33.05, 22.82, 37.45), 0.92, 1.02, farbe('#a3a5a4'), NORD);
  }
  // Große Gauben vorn und hinten: verputzte Giebelwand mit Bogen, dahinter das gewölbte Blechdach; vor der Wand eine kurze Markise
  const zurueck = (g, y) => FS + g.zu * (FIRST - y) / NEIG, METALL = farbe('#8e9194');
  for (const [g, tuer, markise] of [[VORN, [2.2, 17.40, 19.55], 19.74], [HINTEN, [2.15, 14.72, 16.87], 17.05]]) {
    const b = g.wand.at(-1)[0], W = g.zu > 0 ? wand([MITTE + b, g.s], [MITTE - b, g.s]) : wand([MITTE - b, g.s], [MITTE + b, g.s]), umriss = [[0, g.unten], [2 * b, g.unten], ...[...g.wand].reverse().map(([x, y]) => [x + b, y])];
    const [tb, t0, t1] = tuer; flaeche(putz, W, umriss, { loch: [eck(b - tb, b + tb, t0, t1)] }); flaeche(putz, W, umriss, { o: -0.24, n: neg(W.n) });
    laibung(W, b - tb, b + tb, t0, t1, 0, -0.14, PUTZ); tafel(W, 'gaubentuer', b - tb, b + tb, t0, t1, -0.14);
    for (let i = 0; i + 1 < g.wand.length; i++) { const [x0, y0] = g.wand[i], [x1, y1] = g.wand[i + 1]; K.balken(W.E(x0 + b, y0 + 0.02, -0.12), W.E(x1 + b, y1 + 0.02, -0.12), 0.31, 0.05, BLECH, W.n); }
    for (let i = 0; i + 1 < g.dach.length; i++) { const [x0, y0] = g.dach[i], [x1, y1] = g.dach[i + 1], n = N(-(y1 - y0), x1 - x0, 0); K.quad(P(MITTE + x0, y0, g.s - g.zu * 0.2), P(MITTE + x1, y1, g.s - g.zu * 0.2), P(MITTE + x1, y1, zurueck(g, y1)), P(MITTE + x0, y0, zurueck(g, y0)), n, dunkler(METALL, i % 2 ? 1 : 0.97)); }
    const ys = g.dach[0][1], fuss = Math.max(g.unten, dachY(g.s));
    for (const [x, n] of [[-b, WEST], [b, OST]]) { const e = [[g.s, g.unten], [g.s, ys], [zurueck(g, ys), ys], [zurueck(g, fuss), fuss]], q = e.map(([s, y]) => P(MITTE + x, y, s)); putz.quad(...q, n, EINS, ...e); K.balken(P(MITTE + x * 0.985, ys + 0.03, g.s), P(MITTE + x * 0.985, ys + 0.03, zurueck(g, ys)), 0.1, 0.06, BLECH); }
    const TUCH = farbe('#d3d4ce'), a = W.E(b - 2.25, markise, 0.03), e = W.E(b + 2.25, markise, 0.03), c = W.E(b + 2.25, markise - 0.16, 0.72), d = W.E(b - 2.25, markise - 0.16, 0.72), ab = (p) => [p[0], p[1] - 0.14, p[2]];
    K.beidseitig([a, e, c, d], [W.n[0] * 0.2, 0.98, W.n[2] * 0.2], TUCH, dunkler(TUCH, 0.7)); K.beidseitig([d, c, ab(c), ab(d)], W.n, TUCH, dunkler(TUCH, 0.7)); kasten(W, b - 2.28, b + 2.28, markise - 0.06, markise + 0.09, 0, 0.13, SIMS);
  }
  // Vier kleine Gauben mit rundem Blechdach
  for (const g of KLEIN) {
    const b = 0.95, W = g.zu > 0 ? wand([g.m + b, g.s], [g.m - b, g.s]) : wand([g.m - b, g.s], [g.m + b, g.s]), ys = g.wand[0][1], [f0, f1] = g.zu > 0 ? [18.13, 19.5] : [15.62, 16.55], HELL = farbe('#c9cdcf');
    flaeche(putz, W, [[0, g.unten], [2 * b, g.unten], ...[...g.wand].reverse().map(([x, y]) => [x + b, y])], { loch: [eck(b - 0.65, b + 0.65, f0, f1)] }); nische(W, [b - 0.65, b + 0.65, f0, f1], 0.08, 'gaubenfenster');
    for (let i = 0; i + 1 < g.wand.length; i++) {
      const [x0, y0] = g.wand[i], [x1, y1] = g.wand[i + 1], n = N(-(y1 - y0), x1 - x0, 0), v = g.s + g.zu * 0.14, k = 1.05, q = (x, y, s) => P(g.m + x * k, y + 0.05, s);
      K.quad(q(x0, y0, v), q(x1, y1, v), q(x1, y1, zurueck(g, y1)), q(x0, y0, zurueck(g, y0)), n, HELL); K.quad(q(x0, y0 - 0.05, v), q(x1, y1 - 0.05, v), q(x1, y1 - 0.05, g.s), q(x0, y0 - 0.05, g.s), neg(n), dunkler(HELL, 0.7)); K.quad(q(x0, y0 - 0.06, v), q(x1, y1 - 0.06, v), q(x1, y1, v), q(x0, y0, v), W.n, dunkler(HELL, 0.8));
    }
    for (const [x, n] of [[-b, WEST], [b, OST]]) { const f = dachY(g.s); K.tri(P(g.m + x, f - 0.05, g.s), P(g.m + x, ys + 0.02, g.s), P(g.m + x, ys + 0.02, zurueck(g, ys)), n, dunkler(HELL, 0.95)); }
  }

  // ======================= Seitenwände =======================
  const giebelwand = (a, b, liste) => {
    const W = wand(a, b), y = (s) => dachY(s) - 0.1; flaeche(putz, W, [[0, 4.7], [W.l, 4.7], [W.l, y(b[1])], [Math.abs(a[1] - FS), FIRST - 0.1], [0, y(a[1])]], { loch: liste.map(([, ...q]) => eck(...q)) });
    for (const [name, ...q] of liste) nische(W, q, 0.13, name, { sims: name !== 'balkontuer' }); return W;
  };
  const REIHE1 = [12.65, 13.95], REIHE0 = [9.6, 10.9];                    // eine Höhe je Stockwerk, ringsum gleich
  giebelwand(H[5], F[0], [3.35, 7.05, 10.75].flatMap((t) => [['fenster', t - 0.4, t + 0.4, ...REIHE1], ['fenster', t - 0.4, t + 0.4, ...REIHE0]]));
  {
    const mitten = [3.9, 10.45], W = giebelwand(F[5], H[0], [...mitten.flatMap((t) => [['balkontuer', t - 0.9, t + 0.9, 11.5, 13.95], ['doppel', t - 0.9, t + 0.9, ...REIHE0]]), ['fenster', 6.88, 7.72, 19.55, 20.75]]);
    for (const t of mitten) balkon(W, t - 1.75, t + 1.75, 1.1);
  }
  /** Balkon mit verputzter Brüstung vor einer Wand */
  function balkon(W, s0, s1, tief) {
    const y0 = 11.26, y1 = 12.42, d = 0.14, f = 11.46, q = (a, b, c, e, n, teil = putz) => teil.quad(W.E(...a), W.E(...b), W.E(...c), W.E(...e), n, PUTZ, [0, 0], [1, 0], [1, 1], [0, 1]);
    q([s0, y0, tief], [s1, y0, tief], [s1, y1, tief], [s0, y1, tief], W.n); q([s0, y0, 0], [s0, y0, tief], [s0, y1, tief], [s0, y1, 0], neg(W.t)); q([s1, y0, 0], [s1, y0, tief], [s1, y1, tief], [s1, y1, 0], W.t);
    K.quad(W.E(s0, y0, 0), W.E(s1, y0, 0), W.E(s1, y0, tief), W.E(s0, y0, tief), RUNTER, dunkler(PUTZ, 0.85)); K.quad(W.E(s0, f, 0), W.E(s1, f, 0), W.E(s1, f, tief), W.E(s0, f, tief), AUF, farbe('#9f9d97'));
    q([s0, f, tief - d], [s1, f, tief - d], [s1, y1, tief - d], [s0, y1, tief - d], neg(W.n)); q([s0 + d, f, 0], [s0 + d, f, tief], [s0 + d, y1, tief], [s0 + d, y1, 0], W.t); q([s1 - d, f, 0], [s1 - d, f, tief], [s1 - d, y1, tief], [s1 - d, y1, 0], neg(W.t));
    kasten(W, s0 - 0.02, s1 + 0.02, y1, y1 + 0.04, tief - d - 0.02, tief + 0.03, SIMS); for (const s of [s0, s1 - d]) kasten(W, s - 0.02, s + d + 0.02, y1, y1 + 0.04, 0, tief - d, SIMS);
    K._ring([W.E(s0, 0, 0), W.E(s1, 0, 0), W.E(s1, 0, tief), W.E(s0, 0, tief)].map((p) => [p[0], p[2]]), y0, f, 0.2); K.hindLinie(W.E(s0, 0, tief - d / 2), W.E(s1, 0, tief - d / 2), d, f, y1, 1); for (const s of [s0 + d / 2, s1 - d / 2]) K.hindLinie(W.E(s, 0, 0), W.E(s, 0, tief), d, f, y1, 1);
  }

  // ======================= Rückseite: Vorbau mit Dachterrasse, zwei Eckbalkone, graues Untergeschoss =======================
  {
    const S0 = 29.14, WAND = 30.64, UG = 8.2, OG = 11.45, BR = 12.4, hinten = [wand(H[0], H[1]), wand(H[4], H[5])];
    hinten.forEach((W, i) => {
      const t = i ? [0.85, 2.35] : [1.6, 3.1], tuer = [...t, 11.5, 13.95]; flaeche(putz, W, eck(0, W.l, UG, 14.72), { loch: [eck(...tuer)] }); nische(W, tuer, 0.13, 'balkontuer', { sims: false }); flaeche(putz, W, i ? eck(3.16, W.l, 4.6, UG) : eck(0, 0.92, 4.6, UG));
      const [ua, ue] = i ? [H[3][0], -30.8] : [-42.3, H[2][0]], V = wand([ua, S0], [ue, S0]), oeff = i ? [0.05, V.l - 0.3, UG + 0.05, 11.15] : [0.3, V.l - 0.05, UG + 0.05, 11.15], aussen = i ? wand([ue, S0], [ue, WAND]) : wand([ua, WAND], [ua, S0]), uw = i ? ue : ua, z = i ? -1 : 1;
      flaeche(putz, V, eck(0, V.l, UG, BR), { loch: [eck(...oeff)] }); laibung(V, ...oeff, 0, -0.22, PUTZ); flaeche(putz, aussen, eck(0, aussen.l, UG, BR)); tafel(W, 'loggia', (i ? 0.26 : 1.07), (i ? 0.26 : 1.07) + 2.72, UG + 0.05, 11.15, 0.01);
      const innen = uw + z * 0.2, m = i ? ua : ue; K.quad(P(innen, UG, S0 + 0.2), P(innen, UG, WAND), P(innen, 11.15, WAND), P(innen, 11.15, S0 + 0.2), i ? WEST : OST, dunkler(PUTZ, 0.9)); platte(K, [[uw, S0 + 0.1], [m, S0 + 0.1], [m, WAND], [uw, WAND]], 11.15, RUNTER, dunkler(PUTZ, 0.85)); platte(K, [[uw, S0 + 0.1], [m, S0 + 0.1], [m, WAND], [uw, WAND]], UG + 0.05, AUF, farbe('#9f9d97'));
      platte(K, [[uw, S0 + 0.1], [m, S0 + 0.1], [m, WAND], [uw, WAND]], OG, AUF, farbe('#9f9d97')); flaeche(putz, V, eck(0, V.l, OG, BR), { o: -0.16, n: NORD }); K.quad(P(uw + z * 0.16, OG, S0), P(uw + z * 0.16, OG, WAND), P(uw + z * 0.16, BR, WAND), P(uw + z * 0.16, BR, S0), i ? WEST : OST, PUTZ);
      kasten(V, -0.03, V.l + 0.03, BR, BR + 0.04, -0.19, 0.03, SIMS); K.balken(P(uw + z * 0.08, BR + 0.02, S0 + 0.16), P(uw + z * 0.08, BR + 0.02, WAND), 0.22, 0.04, SIMS);
      K._ring([[uw, S0], [m, S0], [m, WAND], [uw, WAND]].map((p) => XZ(...p)), 11.15, OG, 0.3); K.hindLinie(P(ua, 0, S0 + 0.08), P(ue, 0, S0 + 0.08), 0.16, OG, BR, 0.9); K.hindLinie(P(uw + z * 0.08, 0, S0), P(uw + z * 0.08, 0, WAND), 0.16, UG, BR, 2);
    });
    // Vorbau: zwei Doppelfenster, darunter zwei große mit geschlossenen Rollläden
    const V = wand(H[2], H[3]), m = V.l / 2, spalten = [m - 1.23, m + 1.23], loecher = spalten.flatMap((t) => [['doppel', t - 0.9, t + 0.9, ...REIHE1], ['rollo', t - 0.9, t + 0.9, 9.0, 10.9]]), TOP = 15.6, NIEDER = 15.34;
    flaeche(putz, V, [[0, UG], [V.l, UG], [V.l, TOP], [V.l - 0.45, TOP], [V.l - 0.45, NIEDER], [0.45, NIEDER], [0.45, TOP], [0, TOP]], { loch: loecher.map(([, ...q]) => eck(...q)) }); for (const [name, ...q] of loecher) nische(V, q, name === 'rollo' ? 0.08 : 0.13, name);
    for (const [u, n, z] of [[H[2][0], WEST, 1], [H[3][0], OST, -1]]) { const e = [[S0, UG], [S0, TOP], [31.6, TOP], [31.6, UG]]; putz.quad(...e.map(([s, y]) => P(u, y, s)), n, EINS, ...e); const i = [[S0, 14.6], [S0, TOP], [31.6, TOP], [31.6, 14.6]]; putz.quad(...i.map(([s, y]) => P(u + z * 0.2, y, s)), neg(n), EINS, ...i); K.balken(P(u + z * 0.1, TOP + 0.02, S0 - 0.02), P(u + z * 0.1, TOP + 0.02, 31.5), 0.26, 0.04, SIMS); }
    flaeche(putz, V, eck(0.2, V.l - 0.2, 14.6, NIEDER), { o: -0.2, n: NORD }); kasten(V, 0.45, V.l - 0.45, NIEDER, NIEDER + 0.04, -0.23, 0.03, SIMS); for (const [a, e] of [[0, 0.45], [V.l - 0.45, V.l]]) { kasten(V, a, e, TOP, TOP + 0.04, -0.23, 0.03, SIMS); flaeche(putz, V, eck(a, e, 14.6, TOP), { o: -0.2, n: NORD }); }
    platte(putz, [[H[2][0], S0], [H[3][0], S0], [H[3][0], 31.55], [H[2][0], 31.55]], 14.68, AUF, farbe('#a9a59d'));
    K.hindLinie(P(H[2][0], 0, S0 + 0.1), P(H[3][0], 0, S0 + 0.1), 0.2, 14.6, NIEDER, 0.7); for (const u of [H[2][0] + 0.1, H[3][0] - 0.1]) K.hindLinie(P(u, 0, S0), P(u, 0, 31.5), 0.2, 14.6, TOP, 0.9);
    const U = wand([-42.3, 29.12], [-30.8, 29.12]); flaeche(putz, U, eck(0, U.l, 4.6, UG), { col: GRAUPUTZ }); for (const [a, b] of [[[-42.3, WAND], [-42.3, 29.12]], [[-30.8, 29.12], [-30.8, WAND]]]) { const W = wand(a, b); flaeche(putz, W, eck(0, W.l, 4.6, UG), { col: GRAUPUTZ }); } kasten(U, -0.03, U.l + 0.03, UG - 0.09, UG + 0.02, -0.01, 0.045, SIMS);
  }

  // ======================= Vor dem Haus =======================
  // Pflaster unter dem Erker bis an den Vorplatz, rechts vom Weg das Beet der Hecke
  bodenFlaeche(boden, [[-31.3, 45.6], [-34.66, 46.0], [-34.86, 46.1], [-37.98, 46.1], [-38.16, 45.95], [-38.6, 45.9], [-38.6, 47.0], [-33.8, 47.0]].map((p) => XZ(...p)), Hb, { lift: 0.05, kachel: 0.8, col: farbe('#a9a7a6'), dreh: 0.055 });
  bodenFlaeche(K, [[-38.45, 45.85], [-42.14, 45.5], [-43.2, 45.5], [-44.3, 45.6], [-44.4, 47.2], [-38.45, 47.36]].map((p) => XZ(...p)), Hb, { lift: 0.1, col: farbe('#5a4a38') });
  // Handlauf, Hecke mit gelbem Busch, stehendes Schild, Stele, das weiße Häuschen, Glanzmispel links, Lebensbaum rechts
  {
    const grund = (u, s) => Hb(...XZ(u, s)), WEISSROHR = farbe('#e6e9ea');
    for (const [u, s, y] of [[-38.31, 47.15, 9.6], [-37.95, 46.72, 9.3]]) K.stange(P(u, grund(u, s) - 0.15, s), P(u, y, s), 0.02, STAHL, { n: 8 });
    K.stange(P(-38.37, 9.65, 47.22), P(-37.89, 9.25, 46.65), 0.021, STAHL, { n: 8 }); K.hindLinie(P(-38.31, 0, 47.15), P(-37.95, 0, 46.72), 0.06, 8, 9.6, 0.2);
    const stueck = (a, b, ya, yb, hex) => { const A = XZ(...a), B = XZ(...b), y = (t) => Hb(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t); hecke(A, B, 0.86, (t) => y(t) - 0.08, (t, w) => ya + (yb - ya) * t - 0.05 * w * w + 0.035 * Math.sin(t * 13 + w), hex, { g: 0.2, dichte: 30, deckung: 0.6 }); };
    stueck([-38.72, 46.95], [-41.4, 46.92], 9.1, 9.44, '#66804f'); stueck([-41.4, 46.92], [-44.1, 46.6], 9.44, 9.6, '#6a8552');
    strauch(...P(-37.97, 8.8, 47.22), 0.36, 0.27, 0.33, '#b3a24a', { g: 0.13, dichte: 80, ballen: 5 }); strauch(...P(-38.2, 8.74, 47.05), 0.22, 0.24, 0.22, '#9aa04c', { g: 0.12, dichte: 70, ballen: 3 });
    // Schild: türkises Rohr als Bügel, davor und dahinter eine Tafel
    const p0 = [-42.80, 46.33], p1 = [-42.99, 47.31], S = wand(p0, p1), Z = wand(p1, p0), l = S.l;
    buegel(S, l, Math.min(grund(...p0), grund(...p1)) - 0.3, 11.12, 0.13, 0.036, TUERKIS);
    for (const [W, a, e] of [[S, -0.03, 0.88], [Z, 0.12, 1.03]]) { kasten(W, a, e, 9.68, 11.02, 0.036, 0.066, WEISS); tafel(W, 'schild', a, e, 9.68, 11.02, 0.069); } K.hindLinie(S.E(0, 0), S.E(l, 0), 0.14, 8, 11.1, 1.2);
    // Stele mit rundem Bügel, daneben niedriges Grün
    const T0 = [-34.92, 48.06], T1 = [-35.02, 48.70], T = wand(T0, T1), b0 = grund(-34.97, 48.38), y1 = b0 + 1.55;
    buegel(T, T.l, b0 - 0.2, y1, 0.13, 0.042, WEISSROHR); kasten(T, 0.03, T.l - 0.03, b0 + 0.1, y1 - 0.05, -0.02, 0.02, WEISSROHR); for (const W of [T, wand(T1, T0)]) tafel(W, 'stele', 0.06, T.l - 0.06, b0 + 0.14, y1 - 0.1, 0.023);
    K.hindLinie(T.E(0, 0), T.E(T.l, 0), 0.1, b0 - 0.5, y1, 1); for (const [u, s, w, h] of [[-34.72, 48.5, 0.42, 0.26], [-35.3, 48.32, 0.34, 0.2], [-34.2, 48.42, 0.45, 0.22], [-33.5, 48.45, 0.48, 0.2], [-32.8, 48.38, 0.46, 0.22], [-32.1, 48.42, 0.45, 0.18]]) strauch(...P(u, grund(u, s) + h * 0.5, s), w, h, 0.32, '#7a9a58', { g: 0.15, dichte: 60, ballen: 4 });
    // Häuschen vor dem rechten Wandstück, schräg zur Straße gedreht
    const A = wand([-42.18, 45.96], [-42.606, 46.438]), hb = 8.72, tief = 0.36, q = A.l, HG = [[0, 0], [q, 0], [q, 1.06], [q / 2, 1.4], [0, 1.06]].map(([s, y]) => [s, y + hb]), uvH = (s, y) => uvIn('haeuschen', s / q, 1 - (y - hb) / 1.4);
    flaeche(bild, A, HG, { uv: uvH }); flaeche(K, A, HG, { o: -tief, n: neg(A.n), col: WEISS });
    for (const [s, n] of [[0, neg(A.t)], [q, A.t]]) K.quad(A.E(s, hb - 0.4, 0), A.E(s, hb - 0.4, -tief), A.E(s, hb + 1.06, -tief), A.E(s, hb + 1.06, 0), n, WEISS); K.quad(A.E(0, hb - 0.4, 0), A.E(q, hb - 0.4, 0), A.E(q, hb, 0), A.E(0, hb, 0), A.n, WEISS);
    for (const [s0, s1] of [[-0.08, q / 2 + 0.01], [q + 0.08, q / 2 - 0.01]]) { const ya = hb + 0.99, yb = hb + 1.425, m = (o) => A.E((s0 + s1) / 2, (ya + yb) / 2, o); K.balken(m(0.06), m(-tief - 0.04), Math.hypot(s1 - s0, yb - ya), 0.028, farbe('#dfe2e1'), [A.t[0] * (s1 - s0), yb - ya, A.t[2] * (s1 - s0)]); }
    K._ring([A.E(0, 0, 0), A.E(q, 0, 0), A.E(q, 0, -tief), A.E(0, 0, -tief)].map((p) => [p[0], p[2]]), hb - 0.5, hb + 1.3, 1.3);
    // Glanzmispel an der linken Hausecke: grün, oben einzelne rötliche Triebe
    for (const [u, s, h, w] of [[-29.45, 46.65, 1.85, 0.85], [-28.6, 46.4, 1.55, 0.7]]) {
      const y = grund(u, s), c = P(u, y + h * 0.5, s); strauch(...c, w, h * 0.54, w * 0.8, '#6a8050', { g: 0.2, dichte: 40 });
      for (let i = 0; i < 17; i++) {
        const a = r() * 6.283, k = Math.sqrt(r()) * 0.9, f = [c[0] + Math.cos(a) * w * k, y + h * (1.0 - 0.34 * k * k), c[2] + Math.sin(a) * w * k * 0.8], hoch = 0.1 + r() * 0.24, sp = [f[0] + Math.cos(a) * 0.05, f[1] + hoch, f[2] + Math.sin(a) * 0.05];
        K.stange(f, sp, 0.006, farbe('#6b4a38'), { n: 3, r1: 0.003, enden: false }); for (const t of [0.45, 0.75, 1]) karte([0, 1, 2].map((j) => f[j] + (sp[j] - f[j]) * t + (r() - 0.5) * 0.05), [Math.cos(a) * 0.6, 0.7, Math.sin(a) * 0.6], 0.07 + r() * 0.05, farbe(['#8d5548', '#7c4a40', '#93705a', '#6f6046'][(r() * 4) | 0]));
      }
      K.hindKreis(c[0], c[2], w * 0.6, y - 0.5, y + h, 0.4);
    }
    // Lebensbaum neben dem Haus, schmal und dunkel
    { const u = -45.7, s = 44.0, y = grund(u, s), c = P(u, 0, s); for (const [dy, w, h] of [[1.5, 0.82, 1.75], [3.1, 0.7, 1.6], [4.35, 0.42, 1.0]]) strauch(c[0], y + dy, c[2], w, h, w, '#4f6b48', { g: 0.3, dichte: 20, ballen: 7, unten: -0.95 }); K.hindKreis(c[0], c[2], 0.5, y - 0.5, y + 4.8, 3); }
  }

  // Hindernisse über dem Erdgeschoss: der Erker mit eigener Unterkante, die Brüstung der Terrasse
  K._ring([F[1], F[2], F[3], F[4]].map((p) => XZ(...p)), DECKE, TERR, 6);
  for (const i of [1, 2, 3]) K.hindLinie(L[i].E(0, 0, -DICK / 2), L[i].E(L[i].l, 0, -DICK / 2), DICK, TERR, KERBE + 0.25, 0.8);
  for (const u of [F[1][0] - DICK / 2, F[4][0] + DICK / 2]) K.hindLinie(P(u, 0, 45.6), P(u, 0, 42.6), DICK, TERR, ZINNE, 0.9);

  // Unterseiten (Erker, Balkone, Dachüberstände) wie eine Wand im Schatten beleuchten, das Licht von unten ist sonst dunkelgrün
  { const U = N(0, -0.2, -1); for (const t of [K, putz, stein]) for (let i = 0; i < t.n.length; i += 3) if (t.n[i + 1] < -0.55) for (let j = 0; j < 3; j++) t.n[i + j] = U[j]; }

  // ---- Zusammensetzen ----
  const bilder = [granit(), putzBild(), pfannen(), bilderbogen(), laubBild(), pflaster()];
  const stoffe = [...bilder.slice(0, 4).map((map) => new THREE.MeshLambertMaterial({ map, vertexColors: true })), new THREE.MeshLambertMaterial({ map: bilder[4], vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }), new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.MeshLambertMaterial({ map: bilder[5], vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })];
  [stein, putz, dach, bild, laub, K, boden].forEach((t, i) => {
    const m = t.mesh(stoffe[i]);
    if (!m) return;
    m.name = 'delta_' + ['stein', 'putz', 'dach', 'bilder', 'laub', 'teile', 'pflaster'][i]; m.receiveShadow = true; m.castShadow = t !== boden;
    gruppe.add(m);
  });
  gruppe.userData.dispose = () => { for (const m of gruppe.children) m.geometry.dispose(); for (const m of stoffe) m.dispose(); for (const t of bilder) t.dispose(); };
  return { group: gruppe, obstacles: K.obstacles };
}
