/**
 * Die Rückseite von Hauptstraße 28 nach Svens drei Bildern (24.12.2026): Schiefer über weißem Mauerwerk, der untere Anbau mit Markise,
 * STUDIO-Tür und Treppe, darüber der Anbau mit dem Schiebefenster und der Dachterrasse, die breite Gaube, der Ostgiebel mit den
 * Zierbändern und daneben der weiße Bau mit den rot-weißen Markisen. Lagen und Höhen aus den Bildern gerechnet (Kamera bestimmt),
 * auf wenige Zentimeter gleich in allen dreien und im 3D-Fotomodell des Landes. Geraten: das Fenster hinter der Terrasse.
 *
 * Koordinaten: x = Osten, z = Süden, y = Höhe über Spiel-Null.
 *   haus28Umbauen(haeuser, gauben)  nimmt aus dem amtlichen Modell heraus, was hier gezeichnet wird, neue Dachform (einmal)
 *   haus28Gelaende(D)               der Erdhügel in der Ecke neben der Treppe weg (einmal)
 *   haus28Hoehe(x, z)               Laufhöhe auf Podest und Stufen, sonst null
 *   buildHaus28(Hb)                 → { group, obstacles }
 */
import * as THREE from 'three';
import { Kleinteile, farbe } from './much-kleinteile.js?v=1';
import { Teil } from './much-tankstelle.js?v=3';

const ID = 'DENW46AL1000', HAUPT = ID + 'UrQe', OBEN = ID + 'UqJI', UNTEN = OBEN + '_terrace', WEISS28 = ID + 'Ur0U', NR30 = ID + 'UqIa';
// Ecken: A Haupthaus Südost, N Nordost, B Knick zum Anbau, C Anbau Südost, D Anbau/weißer Bau, E und F weißer Bau, K Knick dazwischen
const A = [256.57, -29.76], N = [256.72, -38.53], B = [253.58, -29.80], C = [252.50, -23.15], D = [247.64, -23.16], E = [247.55, -19.14], K2 = [243.80, -17.27], F = [240.48, -15.87];
const OX0 = 244.0, OX1 = 252.14, OZ = -26.38, OZH = -29.82;             // oberer Anbau
const pult = (z) => -0.70 + 0.149 * (-23.15 - z);                       // Dach des unteren Anbaus, steigt zum Haus hin
const ostkante = (z) => C[0] + (B[0] - C[0]) * (z - C[1]) / (B[1] - C[1]);        // Ostwand des unteren Anbaus
const PODEST = { x0: 250.15, x1: 251.14, z0: -23.16, z1: -22.1, y: -6.12 }, STUFEN = [[251.38, -6.28], [251.62, -6.45], [251.86, -6.62]];

// Dach des Haupthauses: Nordseite, halber Walm im Osten, Streifen neben und unter der breiten Gaube; zuletzt das flache Dach der Gaube
const DACH = [
  [[256.92, 2.1, -38.53], [244.31, 2.1, -38.71], [244.28, 3.69, -37.23], [244.25, 6.8, -34.35], [254.5, 6.8, -34.2], [256.81, 4.83, -36.0]],
  [[254.5, 6.8, -34.2], [256.81, 4.83, -36.0], [256.79, 4.83, -32.145]],
  [[244.21, 2.47, -29.9], [245.0, 2.47, -29.89], [245.0, 6.8, -34.34], [244.25, 6.8, -34.35]],
  [[254.8, 6.54, -33.93], [256.79, 4.83, -32.145], [256.79, 2.11, -29.39], [254.8, 2.11, -29.39]],
  [[252.44, 2.80, -30.1], [254.8, 2.80, -30.1], [254.8, 2.11, -29.39], [252.44, 2.11, -29.39]],
  [[244.85, 6.8, -34.34], [254.5, 6.8, -34.2], [254.95, 6.41, -33.46], [254.95, 4.45, -29.75], [244.85, 4.45, -29.75]],
];

// ---------- Daten: was hier gezeichnet wird, verschwindet aus dem amtlichen Modell ----------
let bereit = false;
const flach = (...p) => p.flat();
export function haus28Umbauen(haeuser, gauben) {
  const h = (id) => haeuser.find((b) => b.id === id), haupt = h(HAUPT), oben = h(OBEN), unten = h(UNTEN), weiss = h(WEISS28);
  if (!haupt || !oben || !unten || !weiss) return;
  // Trefferhülle der Wände, die hier entstehen: Schüsse sollen nicht hindurch
  const huelle = [], dreieck = (a, b, c) => huelle.push(...a, ...b, ...c);
  const mauer = (a, b, y0, ya, yb = ya) => { const p = [a[0], y0, a[1]], q = [b[0], y0, b[1]], r = [b[0], yb, b[1]], s = [a[0], ya, a[1]]; dreieck(p, q, r); dreieck(p, r, s); };
  const decke = (...p) => { for (let i = 1; i + 1 < p.length; i++) dreieck(p[0], p[i], p[i + 1]); };
  mauer(D, C, -7.2, -0.7); mauer(C, B, -7.2, -0.7, 0.29); mauer([OX1, OZH], A, -7.2, 2.1); mauer(A, N, -7.4, 2.1);
  decke([A[0], 2.1, A[1]], [N[0], 2.1, N[1]], [256.68, 5, -35.84], [256.61, 5, -32.32]);
  mauer([OX0, OZ], [OX1, OZ], -1.1, 2.37); mauer([OX1, OZ], [OX1, OZH], -1.1, 2.37); mauer([244.2, -29.94], [OX0, OZ], -1.1, 2.37);
  decke([OX0, 2.37, OZ], [OX1, 2.37, OZ], [OX1, 2.37, -30.1], [OX0, 2.37, -30.1]);
  decke([OX0, pult(-22.75), -22.75], [252.6, pult(-22.75), -22.75], [253.7, pult(B[1]), B[1]], [OX0, pult(B[1]), B[1]]);
  mauer([245, -30.1], [254.78, -30.1], 2.3, 4.4); mauer(E, D, -7.6, -1.0); mauer(F, K2, -7.7, -1.0); mauer(K2, E, -7.7, -1.0);
  oben._markt = unten._markt = null; oben._huelle = huelle; oben.w = []; oben.r = []; unten.w = []; unten.r = [];
  oben.g = [[OX0, OZ, 244.2, -29.94, OX1, OZH, OX1, OZ]]; oben.y1 = 2.37;
  unten.g = [[244.16, -23.19, OX0, OZ, OX1, OZ, OX1, OZH, ...B, ...C, ...D]]; unten.y1 = 0.3;
  unten.k = [[-0.5, 244.16, -23.19, 244.08, -24.8, ostkante(-24.8), -24.8, ...C, ...D], [-0.25, 244.08, -24.8, OX0, OZ, ostkante(OZ), OZ, ostkante(-24.8), -24.8],
    [0.03, OX1, OZ, OX1, -28.1, ostkante(-28.1), -28.1, ostkante(OZ), OZ], [0.29, OX1, -28.1, OX1, OZH, ...B, ostkante(-28.1), -28.1]];

  // Haupthaus: hinten beginnt das Dach zwei Meter tiefer als im amtlichen Modell, darin sitzt die breite Gaube
  const nord = haupt.w.find((p) => p[0] === 244.31 && p[3] === 256.72);
  haupt.w = [[244.21, 2.6, -30.04, 244.25, 6.8, -34.35, 244.28, 3.69, -37.23, 244.28, -6.03, -37.23, 244.21, -6.03, -30.04],
    [244.28, 3.69, -37.23, 244.31, 2.1, -38.71, 244.31, -6.03, -38.71, 244.28, -6.03, -37.23], nord].filter(Boolean);
  haupt.r = [];                                                          // Pfannen und Gaubendach zeichnet buildHaus28
  for (const p of DACH) for (let i = 1; i + 1 < p.length; i++) dreieck(p[0], p[i], p[i + 1]);
  // Weißer Bau: Giebel statt Walm nach Osten, Dach über die Wände hinaus
  weiss.w = weiss.w.filter((p) => !(p[0] === 247.64 && p[3] === 247.55) && !(p[0] === 247.55 && p[3] === 244.15) && !(p[0] === 244.15 && p[3] === 240.48));
  weiss.r = weiss.r.filter((p) => !(p[0] === 246.35) && !(p[0] === 242.15 && p[6] === 246.35) && !(p[0] === 242.99 && p[3] === 240.48));
  weiss.r.push(
    flach([242.99, -0.07, -19.93], [240.48, -1.02, -15.87], [240.60, -1.1, -15.59], [244.28, -1.1, -17.14]),
    flach([247.95, -0.376, -21.27], [243.17, 0, -20.24], [242.99, -0.07, -19.93], [244.28, -1.1, -17.14], [248.0, -1.1, -19.03]),
    flach([242.15, -0.34, -21.2], [243.17, 0, -20.24], [247.95, -0.376, -21.27], [247.95, -1.02, -23.16], [244.16, -1.02, -23.19]));
  // Der große Kasten auf dem First ist in Wirklichkeit eine Antenne, der auf der Ecke von Nr. 30 gar nichts
  for (const id of [HAUPT, OBEN, UNTEN, NR30]) if (gauben?.kamine) delete gauben.kamine[id];
  for (const id of [HAUPT, OBEN, UNTEN]) if (gauben?.haus) delete gauben.haus[id];
  bereit = true;
}

export function haus28Gelaende(D0) {
  const { x0, z0, nx, scale, hmin } = D0.meta.terrain, q = D0.q;
  for (let x = 246; x <= 252; x++) for (let z = -24; z <= -20; z++) {
    const i = (z - z0) * nx + x - x0, y = Math.round((-6.65 + 0.0337 * (x - 252.5) - 0.07 * (z + 23.15) - hmin) / scale);
    if (q[i] > y) q[i] = y;
  }
}

export function haus28Hoehe(x, z) {
  if (!bereit || z < PODEST.z0 || z > PODEST.z1 || x < PODEST.x0 || x > STUFEN[2][0]) return null;
  if (x <= PODEST.x1) return PODEST.y;
  for (const [rand, y] of STUFEN) if (x <= rand) return y;
  return null;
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
const ton = (r, g, b, d) => `rgb(${Math.min(255, r * d) | 0},${Math.min(255, g * d) | 0},${Math.min(255, b * d) | 0})`;
/** Reihen von Platten, die untere zuerst: jede obere deckt den Kopf der unteren. mal(g, x, y, i, j) zeichnet eine Platte mit Fuß bei y */
const reihen = (g, breit, hoch, bw, rh, mal) => {
  const n = Math.round(breit / bw), m = Math.round(hoch / rh);
  for (let j = m; j >= -1; j--) for (let i = -1; i <= n; i++) mal(g, i * bw + (((j % 2) + 2) % 2) * bw / 2, (j + 1) * rh, ((i % n) + n) % n, ((j % m) + m) % m);
};
/** gleicher Zufall für gleiche Platte, damit das Bild nahtlos aneinanderpasst */
const wurf = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

const HINTEN = [1.2, 1.216];                                             // Platten 15 × 15 cm, unten rechts rund
function schieferHinten() {
  const [c, g] = leinwand(512, 512, '#1c1a19');
  reihen(g, 512, 512, 64, 64, (o, x, y, i, j) => {
    const d = 0.95 + wurf(i, j, 1) * 0.09, rot = wurf(i, j, 2) < 0.18 ? 3 : 0, oben = y - 96;
    const form = (dx, dy) => { o.beginPath(); o.moveTo(x + 0.5 + dx, oben); o.lineTo(x + 63 + dx, oben); o.lineTo(x + 63 + dx, y - 27 + dy); o.quadraticCurveTo(x + 61 + dx, y - 4 + dy, x + 36 + dx, y - 2 + dy); o.lineTo(x + 0.5 + dx, y - 2 + dy); o.closePath(); o.fill(); };
    o.fillStyle = 'rgba(14,12,11,0.85)'; form(1, 3);
    o.fillStyle = ton(95 + rot, 90, 87, d); form(0, 0);
    o.fillStyle = 'rgba(0,0,0,0.09)'; o.fillRect(x + 1, y - 64, 62, 8); o.fillStyle = 'rgba(255,248,240,0.06)'; o.fillRect(x + 2, y - 7, 34, 2.5);
    for (let k = 0; k < 4; k++) { o.fillStyle = wurf(i, j, 10 + k) < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,248,240,0.04)'; o.fillRect(x + 4 + wurf(i, j, 20 + k) * 44, y - 56 + wurf(i, j, 30 + k) * 46, 6 + wurf(i, j, 40 + k) * 12, 2); }
  });
  return textur(c, true);
}
const GIEBEL = [1.32, 1.12];                                             // Schuppen 16,5 cm breit, Reihen alle 7 cm
const schuppe = (o, x, y, i, j, r, g, b, d, mitte = 0) => {
  const form = (dy) => { o.beginPath(); o.moveTo(x + 1, y - 52); o.lineTo(x + 63, y - 52); o.lineTo(x + 63, y - 15 + dy); o.quadraticCurveTo(x + 56 + mitte, y - 1 + dy, x + 32, y - 1 + dy); o.quadraticCurveTo(x + 8 + mitte, y - 1 + dy, x + 1, y - 15 + dy); o.closePath(); o.fill(); };
  o.fillStyle = 'rgba(10,10,12,0.8)'; form(4); o.fillStyle = ton(r, g, b, d); form(0);
  o.fillStyle = 'rgba(255,255,255,0.06)'; o.fillRect(x + 20, y - 6, 24, 2);
};
function schieferGiebel() {
  const [c, g] = leinwand(512, 512, '#1d1d1f');
  reihen(g, 512, 512, 64, 32, (o, x, y, i, j) => {
    schuppe(o, x, y, i, j, 107, 107, 111, 0.87 + wurf(i, j, 1) * 0.24);
  });
  return textur(c, true);
}
/** Zierbänder am Giebel: oben im Bild das untere Band (0,93 m), darunter das obere (0,42 m); waagerecht wiederholt */
const BAND = { breit: 1.6, unten: [0, 0.93], oben: [0.98, 0.42], hoch: 1.536 };
function schieferBand() {
  const [c, g] = leinwand(512, 512, '#1d1d1f'), M = 512 / BAND.hoch;
  const platten = (y0, h, b, hell, schraeg = 0) => {
    const n = Math.round(BAND.breit / b), w = 512 / n;
    for (let i = -1; i <= n; i++) {
      const d = 0.9 + wurf((i + n) % n, y0 * 50 | 0, 5) * 0.2, x = i * w;
      g.fillStyle = ton(hell, hell - 2, hell + 1, d); g.beginPath(); g.moveTo(x + 1.5 + schraeg, y0 * M + 1.5); g.lineTo(x + w - 0.5 + schraeg, y0 * M + 1.5); g.lineTo(x + w - 0.5, (y0 + h) * M - 1.5); g.lineTo(x + 1.5, (y0 + h) * M - 1.5); g.closePath(); g.fill();
    }
  };
  const mosaik = (y0, h, zeilen) => {                                    // kleine Platten, reihenweise nach links und rechts geneigt
    const n = 12, w = 512 / n, z = h * M / zeilen;
    for (let j = 0; j < zeilen; j++) for (let i = -1; i <= n; i++) {
      const s = (j % 2 ? 1 : -1) * w * 0.32, x = i * w + (j % 2) * w / 2, y = y0 * M + j * z, d = 0.84 + wurf((i + n) % n, j + 40, 7) * 0.3;
      g.fillStyle = ton(116, 113, 114, d); g.beginPath(); g.moveTo(x + 2 + s, y + 2); g.lineTo(x + w - 2 + s, y + 5); g.lineTo(x + w - 2 - s, y + z - 1.5); g.lineTo(x + 2 - s, y + z - 4.5); g.closePath(); g.fill();
    }
  };
  platten(0, 0.23, 0.8, 128); mosaik(0.235, 0.54, 5); platten(0.78, 0.15, 0.1, 108, 14);
  platten(BAND.oben[0], 0.24, 0.8, 126); mosaik(BAND.oben[0] + 0.245, 0.175, 2);
  g.fillStyle = 'rgba(0,0,0,0.75)'; for (const y of [0.23, 0.775, BAND.oben[0] + 0.24]) g.fillRect(0, y * M - 1.5, 512, 4);
  return textur(c, true);
}
const PFANNE = [1.32, 1.36];                                             // braune Pfannen: 6 breit, 4 Reihen
function pfannen() {
  const [c, g] = leinwand(256, 256, '#241f1d'), r = zufall(1228), b = 256 / 6, h = 64;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    const x = i * b, y = j * h, d = 0.92 + r() * 0.16, v = g.createLinearGradient(x, 0, x + b, 0);
    [[0, 0.62], [0.2, 1.12], [0.42, 1.04], [0.7, 0.8], [0.88, 0.6], [1, 0.5]].forEach(([p, f]) => v.addColorStop(p, `rgb(${116 * d * f | 0},${102 * d * f | 0},${94 * d * f | 0})`));
    g.fillStyle = v; g.fillRect(x + 0.5, y, b - 1, h - 6); g.beginPath(); g.ellipse(x + b * 0.36, y + h - 7, b * 0.38, 6, 0, 0, Math.PI); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y, b, 7); g.fillStyle = 'rgba(255,235,215,0.10)'; g.fillRect(x + 4, y + h - 13, b * 0.5, 4);
    for (let k = 0; k < 6; k++) { g.fillStyle = r() < 0.6 ? 'rgba(20,14,10,0.16)' : 'rgba(170,160,140,0.10)'; g.fillRect(x + 3 + r() * (b - 12), y + 8 + r() * (h - 22), 2 + r() * 7, 2 + r() * 6); }
  }
  return textur(c, true);
}
const GAUBE = [0.9, 0.96];                                               // hellblaue Rechtecke 22 × 12 cm
function schieferGaube() {
  const [c, g] = leinwand(256, 256, '#4d5558');
  reihen(g, 256, 256, 64, 32, (o, x, y, i, j) => {
    o.fillStyle = 'rgba(30,38,42,0.7)'; o.fillRect(x + 0.5, y - 40, 63, 42); o.fillStyle = ton(158, 163, 162, 0.92 + wurf(i, j, 1) * 0.16); o.fillRect(x + 1, y - 40, 62, 39.5);
    o.fillStyle = 'rgba(255,255,255,0.14)'; o.fillRect(x + 2, y - 4, 60, 2);
  });
  return textur(c, true);
}
const KLINKER = [1.92, 1.2], BLOCK = [2, 2];                              // weiß überstrichenes Mauerwerk: Klinker und große Blöcke
function mauerwerk(b, h, samen, kraft) {
  const [c, g] = leinwand(512, 512, '#f1efe9'), r = zufall(samen), bw = 512 / b, rh = 512 / h;
  for (let j = 0; j < h; j++) for (let i = -1; i < b; i++) {
    const x = i * bw + (j % 2) * bw / 2, y = j * rh, d = wurf((i + b) % b, j, 3);
    for (const dx of i < 0 ? [0, 512] : [0]) {
      g.fillStyle = d < 0.5 ? `rgba(120,116,106,${0.035 * d})` : `rgba(255,255,255,${0.14 * (d - 0.5)})`; g.fillRect(x + dx, y, bw, rh);
      g.fillStyle = `rgba(110,104,92,${kraft})`; g.fillRect(x + dx, y + rh - 2, bw, 1.6); g.fillRect(x + dx + bw - 1.6, y, 1.6, rh); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + dx, y, bw, 1.4);
    }
  }
  for (let k = 0; k < 1700; k++) { g.fillStyle = r() < 0.6 ? 'rgba(112,106,94,0.075)' : 'rgba(255,255,255,0.22)'; g.fillRect(r() * 490, r() * 510, 6 + r() * 30, 1.2); }        // Pinselstriche
  return textur(c, true);
}

/** Fenster, Türen und Schilder in einem Bild: Meter breit, Meter hoch, Bildpunkte je Meter. Reihenfolge = Platz im Bild (Regale) */
const FELDER = {
  holztuer: [0.86, 2.0, 190], studio: [1.01, 1.95, 190], anbaufenster: [1.22, 1.47, 150], schild: [0.97, 0.70, 300], zone: [0.90, 0.93, 200],
  ovalfenster: [1.21, 1.48, 140], blumenfenster: [1.21, 1.48, 140], suedfenster: [1.2, 1.52, 130], suedgitter: [1.4, 1.71, 110], gitter: [1.0, 1.2, 150], giebelfenster: [1.14, 1.30, 130],
  terrassentuer: [2.0, 1.7, 95], ostfenster: [0.82, 1.25, 130], schiebe: [5.02, 1.58, 100], stahltuer: [0.96, 1.97, 80],
  gaubenfenster: [1.48, 1.10, 140], holzblatt: [0.84, 1.1, 130], halteverbot: [0.30, 0.42, 320], aufkleber: [0.32, 0.42, 240], milchglas: [0.35, 0.72, 90], keller: [0.63, 0.45, 150],
};
const ATLAS = 1024, LAGE = {};
{ let x = 2, y = 2, reihe = 0; for (const [n, [b, h, m]] of Object.entries(FELDER)) { const w = Math.ceil(b * m), t = Math.ceil(h * m); if (x + w + 2 > ATLAS) { x = 2; y += reihe + 4; reihe = 0; } LAGE[n] = [x, y, w, t]; x += w + 4; reihe = Math.max(reihe, t); } }
const uvEcken = (n, s = 0, e = 1) => { const [x, y, w, h] = LAGE[n], u0 = (x + 1 + (w - 2) * s) / ATLAS, u1 = (x + 1 + (w - 2) * e) / ATLAS, v0 = 1 - (y + h - 1) / ATLAS, v1 = 1 - (y + 1) / ATLAS; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };

function bilderbogen() {
  const [c, g] = leinwand(ATLAS, ATLAS, '#d9d8d3'), r = zufall(28);
  const feld = (name, mal) => {
    const [b, h, m] = FELDER[name], [X, Y, w, t] = LAGE[name];
    g.save(); g.beginPath(); g.rect(X, Y, w, t); g.clip(); g.translate(X, Y);
    const R = (x, y, bb, hh, f) => { g.fillStyle = f; g.fillRect(x * m, y * m, bb * m, hh * m); };
    const T = (text, x, y, hoch, f, { dick = 700, wo = 'center', breit } = {}) => { g.fillStyle = f; g.textAlign = wo; g.textBaseline = 'middle'; g.font = `${dick} ${(hoch * m).toFixed(1)}px Arial, Helvetica, sans-serif`; if (breit) g.fillText(text, x * m, y * m, breit * m); else g.fillText(text, x * m, y * m); };
    const V = (punkte, f) => { g.fillStyle = f; g.beginPath(); punkte.forEach(([x, y], i) => (i ? g.lineTo(x * m, y * m) : g.moveTo(x * m, y * m))); g.closePath(); g.fill(); };
    const O = (x, y, rx, ry, f, strich) => { g.beginPath(); g.ellipse(x * m, y * m, rx * m, ry * m, 0, 0, Math.PI * 2); if (strich) { g.strokeStyle = f; g.lineWidth = strich * m; g.stroke(); } else { g.fillStyle = f; g.fill(); } };
    mal({ R, T, V, O, m }, b, h);
    g.restore();
  };
  const glas = ({ m }, x, y, b, h, oben = '#59636b', unten = '#262a2e') => { const v = g.createLinearGradient(0, y * m, 0, (y + h) * m); v.addColorStop(0, oben); v.addColorStop(0.45, unten); v.addColorStop(1, '#33383b'); g.fillStyle = v; g.fillRect(x * m, y * m, b * m, h * m); };
  const lamellen = ({ R }, x, y, b, h, hell, dunkel, teil = 0.09) => { R(x, y, b, h, hell); for (let s = x; s < x + b - 0.01; s += teil) { R(s, y, Math.min(teil * 0.28, x + b - s), h, dunkel); } };
  const RAHMEN = '#eceae4', KANTE = 'rgba(60,56,48,0.35)';
  /** Rahmen mit dunkler Fuge innen */
  const flur = (p, x, y, b, h, dicke, f = RAHMEN) => { p.R(x, y, b, h, f); p.R(x + dicke - 0.012, y + dicke - 0.012, b - 2 * dicke + 0.024, h - 2 * dicke + 0.024, KANTE); };

  feld('anbaufenster', (p, b, h) => {
    p.R(0, 0, b, h, '#e6e3dc');
    for (const [x, w] of [[0.08, 0.5], [0.63, 0.51]]) { flur(p, x, 0.05, w, 1.24, 0.065); glas(p, x + 0.065, 0.115, w - 0.13, 1.11, '#4d5256', '#2b2d2f'); p.R(x + 0.1, 0.8, w - 0.24, 0.42, 'rgba(176,168,150,0.35)'); }
    p.R(0.04, 1.31, b - 0.08, 0.035, '#4b463f'); p.R(0, 1.345, b, 0.125, '#efede7');
  });
  feld('studio', (p, b, h) => {
    p.R(0, 0, b, h, '#e4e3de'); p.R(0.085, 0.03, b - 0.1, h, 'rgba(70,66,60,0.4)'); p.R(0.1, 0.045, b - 0.11, h, '#dcdcd9');
    p.R(0.185, 0.135, 0.76, 0.52, 'rgba(70,66,60,0.45)'); glas(p, 0.2, 0.15, 0.73, 0.49, '#4a4744', '#33302f');
    p.R(0.42, 0.685, 0.3, 0.012, 'rgba(90,90,90,0.5)'); p.R(0.16, 0.74, 0.82, 0.012, 'rgba(110,110,108,0.5)'); p.R(0.17, 0.755, 0.8, 1.14, '#d9dbdc');
    p.T('STUDIO', 0.57, 0.87, 0.115, '#b4605b', { dick: 400, breit: 0.6 }); p.V([[0.57, 0.97], [0.76, 1.2], [0.57, 1.43], [0.38, 1.2]], '#c6c7c5');
    p.T('PARKETT', 0.55, 1.13, 0.095, '#93423c', { breit: 0.5 }); p.T('KIRCHEIS', 0.62, 1.25, 0.095, '#93423c', { breit: 0.5 });
    for (const [y, w] of [[1.5, 0.36], [1.56, 0.5], [1.61, 0.46]]) p.R(0.57 - w / 2, y, w, 0.014, 'rgba(120,122,124,0.55)');
    p.R(0.075, 0.98, 0.03, 0.14, '#8d8f8e');
  });
  feld('schild', (p, b, h) => {
    p.R(0, 0, b, h, '#8f9294'); p.R(0.008, 0.008, b - 0.016, h - 0.016, '#d3d6d9'); p.V([[0.62, 0.05], [0.83, 0.28], [0.62, 0.5], [0.41, 0.28]], '#c5c8ca');
    p.T('PARKETT', 0.49, 0.105, 0.115, '#8a3a35', { breit: 0.42 }); p.T('geschäft', 0.83, 0.11, 0.075, '#c79a96', { dick: 400, breit: 0.24 });
    p.T('matthias', 0.32, 0.215, 0.075, '#c79a96', { dick: 400, breit: 0.24 }); p.T('KIRCHEIS', 0.66, 0.21, 0.115, '#8a3a35', { breit: 0.44 });
    for (const [y, w] of [[0.36, 0.66], [0.4, 0.74], [0.44, 0.7], [0.48, 0.3]]) for (let x = 0.035; x < 0.035 + w; x += 0.05 + r() * 0.05) p.R(x, y, 0.03 + r() * 0.045, 0.014, 'rgba(70,80,100,0.6)');
    p.R(0.008, 0.52, b - 0.016, 0.172, '#8b3029'); for (const y of [0.57, 0.63]) for (let x = 0.05; x < 0.9; x += 0.055 + r() * 0.03) p.R(x, y, 0.045, 0.016, 'rgba(240,228,224,0.75)');
  });
  feld('zone', (p, b, h) => {                                             // Ende der Tempo-30-Zone
    p.R(0, 0, b, h, '#a9aeb0'); p.R(0.025, 0.025, b - 0.05, h - 0.05, '#3f4548'); p.R(0.045, 0.045, b - 0.09, h - 0.09, '#cdd0ce'); p.V([[0.05, 0.86], [0.05, 0.7], [0.68, 0.05], [0.85, 0.05], [0.85, 0.07], [0.1, 0.88], [0.05, 0.88]], '#a3a8a9');
    p.O(0.45, 0.37, 0.235, 0.235, '#7d8385', 0.055); p.T('30', 0.45, 0.375, 0.25, '#5d6366'); for (let k = 0; k < 4; k++) p.V([[0.05 + k * 0.025, 0.88], [0.062 + k * 0.025, 0.88], [0.772 + k * 0.025, 0.05], [0.76 + k * 0.025, 0.05]], 'rgba(70,76,80,0.55)');
    p.T('ZONE', 0.45, 0.76, 0.15, '#70777a', { breit: 0.5 });
  });
  feld('holztuer', (p, b, h) => {
    p.R(0, 0, b, h, '#6f4227'); for (let k = 0; k < 26; k++) p.R(r() * b, r() * h, 0.01, 0.2 + r() * 0.6, r() < 0.5 ? 'rgba(40,20,8,0.16)' : 'rgba(180,120,70,0.14)');
    p.R(0.03, 0.03, b - 0.06, h, 'rgba(30,14,6,0.35)'); p.R(0.045, 0.045, b - 0.09, h, '#7f4c2c'); glas(p, 0.12, 0.12, 0.6, 1.52, '#1f2322', '#3b4743');
    for (const [y, f] of [[0.36, 'rgba(150,170,160,0.25)'], [0.86, 'rgba(150,175,165,0.35)'], [1.36, 'rgba(178,205,190,0.45)'], [1.5, 'rgba(178,205,190,0.4)']]) p.R(0.12, y, 0.6, 0.09, f);
    for (const y of [0.48, 1.02]) p.R(0.12, y, 0.6, 0.045, '#7a4829'); for (const y of [0.7, 1.24, 1.45]) p.R(0.12, y, 0.6, 0.012, '#20211f');
    p.V([[0.4, 0.62], [0.61, 0.8], [0.4, 0.98], [0.19, 0.8]], '#e2dfe0'); p.O(0.4, 0.76, 0.055, 0.085, '#8d2a55'); p.R(0.33, 0.78, 0.14, 0.09, '#8d2a55'); p.R(0.385, 0.8, 0.03, 0.08, '#e2dfe0');
    p.R(0.12, 1.68, b - 0.24, 0.26, '#6a3e23'); p.R(0.14, 1.7, b - 0.28, 0.22, '#7c4a2b'); p.R(0.775, 1.0, 0.03, 0.2, '#b9bcbd');
  });
  feld('ovalfenster', (p, b, h) => {
    flur(p, 0, 0, b, h, 0.075, '#dcd8cc'); lamellen(p, 0.075, 0.075, b - 0.15, h - 0.15, '#878c84', '#6f756e'); p.V([[0.075, 0.075], [0.62, 0.075], [0.075, 0.6]], 'rgba(214,222,226,0.35)');
    p.O(0.6, 1.2, 0.2, 0.135, 'rgba(178,176,148,0.75)'); p.O(0.6, 1.2, 0.2, 0.135, '#d6d3bd', 0.02);
  });
  feld('blumenfenster', (p, b, h) => {
    p.R(0, 0, b, h, '#3d3b38'); p.R(0.05, 0.05, b - 0.1, h - 0.1, '#6c706a'); lamellen(p, 0.07, 0.07, b - 0.14, h - 0.14, '#848a81', '#6a7069'); p.R(0.05, 0.78, b - 0.1, 0.022, '#4b4a46');
    p.R(0.07, 1.14, b - 0.14, 0.15, '#74786f'); for (let x = 0.09; x < b - 0.16; x += 0.132) p.R(x, 1.15, 0.1, 0.13, '#24272a'); for (let x = 0.09; x < b - 0.1; x += 0.075) p.O(x + 0.03, 1.35, 0.022, 0.022, '#c9cabf');
  });
  feld('suedfenster', (p, b, h) => {
    p.R(0, 0, b, h, '#8a6946'); flur(p, 0.07, 0.05, b - 0.07, h - 0.05, 0.06);
    p.R(0.07, 0.9, b - 0.07, 0.09, RAHMEN); p.R(0.6, 0.05, 0.1, 0.9, RAHMEN);
    for (const [x, w] of [[0.165, 0.4], [0.73, 0.37]]) { p.R(x - 0.015, 0.145, w + 0.03, 0.73, KANTE); glas(p, x, 0.16, w, 0.7, '#565d5e', '#32373a'); p.R(x, 0.16, w, 0.12, 'rgba(176,82,56,0.25)'); }
    glas(p, 0.14, 1.0, b - 0.2, 0.44, '#4b5152', '#585e5a');
  });
  feld('suedgitter', (p, b, h) => {
    p.R(0, 0, b, h, '#e5e3dd'); for (const [x, w] of [[0.08, 0.58], [0.74, 0.58]]) for (const [y, t] of [[0.09, 0.66], [0.85, 0.76]]) { p.R(x - 0.01, y - 0.01, w + 0.02, t + 0.02, KANTE); lamellen(p, x, y, w, t, '#777b72', '#4e524c', 0.08); }
    for (let x = 0.1; x < b - 0.06; x += 0.115) p.R(x, 0.05, 0.016, h - 0.1, '#d8d6cf');
  });
  feld('gitter', (p, b, h) => { p.R(0, 0, b, h, RAHMEN); p.R(0.065, 0.065, b - 0.13, h - 0.13, KANTE); glas(p, 0.075, 0.075, b - 0.15, h - 0.15, '#3e4146', '#232427'); lamellen(p, 0.3, 0.075, 0.28, 0.7, 'rgba(110,108,112,0.45)', 'rgba(60,60,64,0.5)', 0.07); });
  feld('giebelfenster', (p, b, h) => { p.R(0, 0, b, h, RAHMEN); for (const [x, w] of [[0.07, 0.47], [0.6, 0.47]]) { p.R(x - 0.012, 0.058, w + 0.024, h - 0.13, KANTE); glas(p, x, 0.07, w, h - 0.14, '#8fa0ad', '#3f484f'); } });
  feld('ostfenster', (p, b, h) => { p.R(0, 0, b, h, RAHMEN); p.R(0.06, 0.06, b - 0.12, h - 0.13, KANTE); glas(p, 0.075, 0.075, b - 0.15, h - 0.16, '#4a4f50', '#2f3233'); p.R(0.09, 0.8, b - 0.18, 0.32, 'rgba(160,156,144,0.22)'); });
  feld('schiebe', (p, b, h) => {
    p.R(0, 0, b, h, '#eceef0'); for (const [x, w] of [[0.08, 1.55], [1.73, 1.57], [3.4, 1.54]]) { p.R(x - 0.015, 0.075, w + 0.03, h - 0.14, 'rgba(60,64,68,0.5)'); lamellen(p, x, 0.09, w, h - 0.17, '#b9c2bd', '#a2aca7', 0.127); p.R(x, 0.09, w, 0.05, 'rgba(40,48,50,0.35)'); p.V([[x, 0.09], [x + 0.5, 0.09], [x, 0.8]], 'rgba(235,242,246,0.28)'); }
  });
  feld('terrassentuer', (p, b, h) => { p.R(0, 0, b, h, '#dedacf'); for (const [x, w] of [[0.07, 0.88], [1.05, 0.88]]) { p.R(x - 0.012, 0.058, w + 0.024, h - 0.12, KANTE); glas(p, x, 0.07, w, h - 0.15, '#6d7880', '#34393c'); lamellen(p, x, 0.07, 0.25, h - 0.15, 'rgba(168,166,150,0.75)', 'rgba(120,118,104,0.75)', 0.06); } });
  feld('stahltuer', (p, b, h) => { p.R(0, 0, b, h, '#a5a59b'); p.R(0.05, 0.05, b - 0.1, h, 'rgba(50,50,44,0.45)'); p.R(0.062, 0.062, b - 0.124, h, '#8f9087'); p.R(b - 0.17, 1.0, 0.05, 0.13, '#5a5b56'); p.R(0.062, h - 0.16, b - 0.124, 0.1, 'rgba(60,58,48,0.18)'); });
  feld('gaubenfenster', (p, b, h) => {
    p.R(0, 0, b, h, '#d9d4c6'); p.R(0.05, 0.05, 0.69, h - 0.1, KANTE); p.R(0.06, 0.06, 0.67, h - 0.12, '#e6e2d8'); lamellen(p, 0.12, 0.12, 0.55, 0.5, '#625f45', '#4a4833', 0.075); p.R(0.12, 0.62, 0.55, 0.36, '#a5aca6');
    p.R(0.8, 0.05, 0.63, h - 0.1, KANTE); lamellen(p, 0.815, 0.065, 0.6, h - 0.13, '#a3aca9', '#87908e', 0.066); p.R(0.815, 0.065, 0.6, 0.2, 'rgba(70,76,78,0.55)');
  });
  feld('milchglas', (p, b, h) => { p.R(0, 0, b, h, '#e2e4df'); p.R(0.04, 0.04, b - 0.08, h - 0.08, 'rgba(80,84,84,0.4)'); p.R(0.05, 0.05, b - 0.1, h - 0.1, '#c3cbc7'); p.R(0.05, 0.05, b - 0.1, 0.2, 'rgba(255,255,255,0.3)'); });
  feld('keller', (p, b, h) => { p.R(0, 0, b, h, '#2a2b2b'); for (let x = 0.08; x < b; x += 0.12) p.R(x, 0, 0.022, h, '#8d8e8a'); p.R(0, h * 0.5, b, 0.018, '#8d8e8a'); });
  feld('holzblatt', (p, b, h) => {
    p.R(0, 0, b, h, '#b57a40'); for (let x = 0.12; x < b - 0.14; x += 0.105) { p.R(x, 0.1, 0.1, h - 0.24, ton(182, 122, 64, 0.92 + r() * 0.16)); p.R(x + 0.1, 0.1, 0.006, h - 0.24, 'rgba(70,38,12,0.6)'); }
    for (const [x, y, w, t] of [[0, 0, 0.11, h], [b - 0.11, 0, 0.11, h], [0, 0, b, 0.1], [0, h - 0.14, b, 0.14]]) { p.R(x, y, w, t, '#c08546'); p.R(x, y + t - 0.006, w, 0.006, 'rgba(70,38,12,0.4)'); }
    for (let k = 0; k < 14; k++) p.O(0.06 + r() * (b - 0.12), 0.05 + r() * (h - 0.1), 0.012, 0.009, '#5d3413');
  });
  feld('halteverbot', (p, b, h) => {
    p.R(0, 0, b, h, '#b9444a'); p.R(0.01, 0.01, b - 0.02, h - 0.02, '#e3e2de'); p.O(0.15, 0.14, 0.1, 0.1, '#b8232c'); p.O(0.15, 0.14, 0.078, 0.078, '#2c4a94');
    p.V([[0.085, 0.09], [0.1, 0.075], [0.215, 0.19], [0.2, 0.205]], '#b8232c'); p.V([[0.2, 0.075], [0.215, 0.09], [0.1, 0.205], [0.085, 0.19]], '#b8232c');
    p.T('Ladezone', 0.15, 0.285, 0.05, '#3b3d40', { breit: 0.25 }); p.T('bitte', 0.15, 0.33, 0.045, '#3b3d40'); p.T('freihalten!', 0.15, 0.375, 0.05, '#3b3d40', { breit: 0.25 });
  });
  feld('aufkleber', (p, b, h) => { p.R(0, 0, b, h, '#e6e8e4'); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { p.R(0.03 + i * 0.15, 0.05 + j * 0.095, 0.11, 0.014, ['#6fae5a', '#c65a6a'][i]); p.O(0.08 + i * 0.15, 0.098 + j * 0.095, 0.02, 0.018, [['#d8c93d', '#8b6fae'], ['#b6c37a', '#c0504f'], ['#9fb7a0', '#c65a6a'], ['#6b7d52', '#a13b45']][j][i]); } });
  return textur(c, false);
}

// ---------- Bauen ----------
export function buildHaus28(Hb) {
  const gruppe = new THREE.Group(); gruppe.name = 'haus28';
  gruppe.userData.dispose = () => {};
  if (!bereit) return { group: gruppe, obstacles: [] };
  const K = new Kleinteile(Hb), hinten = new Teil(), giebel = new Teil(), band = new Teil(), gaube = new Teil(), klinker = new Teil(), block = new Teil(), bild = new Teil(), pfanne = new Teil(), r = zufall(2812);
  const EINS = farbe('#ffffff'), WEISS = farbe('#eceae4'), LAIB = farbe('#e3e1da'), HOLZWEISS = farbe('#93897b'), DUNKEL = farbe('#2b2826'), ZINK = farbe('#949d9e'), RINNE = farbe('#5b5d58'), BLEI = farbe('#50555a'), STAHL = farbe('#6d7a83'), ROT = farbe('#cf3f34'), CREME = farbe('#e2dbcb');
  const neg = (v) => v.map((q) => -q), dunkler = (c, f) => c.clone().multiplyScalar(f);

  /** Wand von a nach b, von außen gesehen von links nach rechts: E(s, y, o) = s Meter ab a, Höhe y, o Meter davor */
  const wand = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, 0, (b[1] - a[1]) / l], n = [-t[2], 0, t[0]];
    return { l, t, n, E: (s, y, o = 0) => [a[0] + t[0] * s + n[0] * o, y, a[1] + t[2] * s + n[2] * o] };
  };
  const eck = (s0, s1, y0, y1) => [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], V2 = (p) => new THREE.Vector2(p[0], p[1]);
  /** Fläche der Wand mit Löchern (alles [[s, y], …]); mass = Meter je Bild, v0 = Höhe der Bildunterkante, o = Abstand vor der Wand */
  const flaeche = (teil, W, umriss, { loch = [], o = 0, mass = KLINKER, col = EINS, v0 = 0 } = {}) => {
    const alle = [...umriss, ...loch.flat()], uv = (p) => [p[0] / mass[0], (p[1] - v0) / mass[1]];
    for (const f of THREE.ShapeUtils.triangulateShape(umriss.map(V2), loch.map((l) => l.map(V2)))) { const [a, b, c] = f.map((i) => alle[i]); teil.tri(W.E(...a, o), W.E(...b, o), W.E(...c, o), W.n, col, uv(a), uv(b), uv(c)); }
  };
  const tafel = (W, name, s0, s1, y0, y1, o = 0.012, col = EINS) => bild.quad(W.E(s0, y0, o), W.E(s1, y0, o), W.E(s1, y1, o), W.E(s0, y1, o), W.n, col, ...uvEcken(name));
  /** Kantholz an der Wand: s0…s1 lang, y0…y1 hoch, o0…o1 davor */
  const kasten = (W, s0, s1, y0, y1, o0, o1, col) => K.balken(W.E(s0, (y0 + y1) / 2, (o0 + o1) / 2), W.E(s1, (y0 + y1) / 2, (o0 + o1) / 2), o1 - o0, y1 - y0, col);
  /** Fenster oder Tür in der Wand: Laibung ringsum, hinten das Bild */
  const nische = (W, s0, s1, y0, y1, tief, name, { o = 0, col = LAIB, boden = col } = {}) => {
    const h = o - tief, q = (a, b, c, d, n, f) => K.quad(W.E(...a), W.E(...b), W.E(...c), W.E(...d), n, f);
    q([s0, y0, o], [s0, y1, o], [s0, y1, h], [s0, y0, h], W.t, col); q([s1, y0, o], [s1, y1, o], [s1, y1, h], [s1, y0, h], neg(W.t), dunkler(col, 0.92));
    q([s0, y1, o], [s1, y1, o], [s1, y1, h], [s0, y1, h], [0, -1, 0], dunkler(col, 0.8)); q([s0, y0, o], [s1, y0, o], [s1, y0, h], [s0, y0, h], [0, 1, 0], boden);
    if (name) tafel(W, name, s0, s1, y0, y1, h);
  };
  const leiste = (W, s0, s1, y0, y1, o0, o1, b, col) => { kasten(W, s0 - b, s1 + b, y1, y1 + b, o0, o1, col); kasten(W, s0 - b, s1 + b, y0 - b, y0, o0, o1, col); for (const [a, e] of [[s0 - b, s0], [s1, s1 + b]]) kasten(W, a, e, y0, y1, o0, o1, col); };
  /** Halbrunde Rinne von a nach b, Oberkante auf Höhe der Punkte */
  const rinne = (a, b, rad = 0.075, col = RINNE) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), q = [-(b[2] - a[2]) / l, 0, (b[0] - a[0]) / l], n = 6, P = (m, w) => [m[0] + q[0] * Math.cos(w) * rad, m[1] - Math.sin(w) * rad, m[2] + q[2] * Math.cos(w) * rad], R = (w) => [q[0] * Math.cos(w), -Math.sin(w), q[2] * Math.cos(w)];
    for (let i = 0; i < n; i++) { const w0 = i / n * Math.PI, w1 = (i + 1) / n * Math.PI; K.rund(P(a, w0), P(b, w0), P(b, w1), R(w0), R(w0), R(w1), col); K.rund(P(a, w0), P(b, w1), P(a, w1), R(w0), R(w1), R(w1), col); }
    const u = (m) => [m[0], m[1] - 0.012, m[2]]; K.quad(u(P(a, 0)), u(P(b, 0)), u(P(b, Math.PI)), u(P(a, Math.PI)), [0, 1, 0], dunkler(col, 0.55));
    for (const [m, s] of [[a, -1], [b, 1]]) for (let i = 1; i + 1 < n + 1; i++) K.tri(P(m, 0), P(m, i / n * Math.PI), P(m, (i + 1) / n * Math.PI), [s * (b[0] - a[0]) / l, 0, s * (b[2] - a[2]) / l], col);
  };
  const fallrohr = (punkte, col = ZINK, rad = 0.048) => { K.zug(punkte, rad, col, { n: 8 }); for (const p of punkte.slice(1, -1)) K.stange([p[0], p[1] - 0.03, p[2]], [p[0], p[1] + 0.03, p[2]], rad + 0.006, dunkler(col, 0.92), { n: 8 }); };
  const schelle = (x, y, z, rad = 0.056) => K.stange([x, y - 0.025, z], [x, y + 0.025, z], rad, dunkler(ZINK, 0.8), { n: 8 });

  // ---- Markisen: Streifen gleichlaufend zur Wand, an den Seiten Fächer, unten der gezackte Behang ----
  const behang = (P, Q, hoch, n) => {                                     // von P nach Q, abwechselnd rot und hell, unten rund
    for (let i = 0; i < n; i++) {
      const at = (t, y) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t - y, P[2] + (Q[2] - P[2]) * t], a = i / n, b = (i + 1) / n, m = (a + b) / 2, d = (b - a) / 4, col = i % 2 ? ROT : CREME;
      const l = Math.hypot(Q[0] - P[0], Q[2] - P[2]), no = [-(Q[2] - P[2]) / l, 0, (Q[0] - P[0]) / l], e = [at(a, 0), at(b, 0), at(b, hoch * 0.72), at(m + d, hoch * 0.95), at(m - d, hoch * 0.95), at(a, hoch * 0.72)];
      for (let k = 1; k + 1 < e.length; k++) K.beidseitig([e[0], e[k], e[k + 1]], no, col, dunkler(col, 0.6));
    }
  };
  const korb = (W, s0, s1, y, rad, tief, streifen, volant, o = 0) => {    // y = Höhe der Gelenke, rad = Höhe über dem Gelenk, tief = Abstand vorne
    const P = (i, s) => { const w = Math.PI / 2 * (1 - i / streifen); return W.E(s, y + Math.sin(w) * rad, o + Math.cos(w) * tief); };
    for (let i = 0; i < streifen; i++) {
      const w = Math.PI / 2 * (1 - (i + 0.5) / streifen), no = [W.n[0] * Math.cos(w), Math.sin(w), W.n[2] * Math.cos(w)], col = i % 2 ? CREME : ROT;
      K.beidseitig([P(i, s0), P(i, s1), P(i + 1, s1), P(i + 1, s0)], no, col, dunkler(col, 0.55));
      for (const [s, no2] of [[s0, neg(W.t)], [s1, W.t]]) K.beidseitig([W.E(s, y, o), P(i, s), P(i + 1, s)], no2, col, dunkler(col, 0.55));
    }
    const vl = W.E(s0, y, o + tief), vr = W.E(s1, y, o + tief), n = Math.max(6, Math.round((s1 - s0) / 0.115));
    behang(vl, vr, volant, n); behang(W.E(s0, y, o), vl, volant, Math.round(tief / 0.115)); behang(vr, W.E(s1, y, o), volant, Math.round(tief / 0.115));
    for (const s of [s0 + 0.02, s1 - 0.02]) K.balken(W.E(s, y, o), W.E(s, y, o + tief), 0.02, 0.03, farbe('#6a4a42'));
  };

  // ======================= Unterer Anbau =======================
  const S = wand(D, C), O = wand(C, B), x = (q) => q - D[0], dachO = (s) => pult(C[1] - s * (C[1] - B[1]) / O.l);
  flaeche(hinten, S, eck(0, S.l + 0.06, -4.06, -0.74), { loch: [eck(x(249.65), x(250.87), -2.82, -1.35)], o: 0.06, mass: HINTEN });
  flaeche(klinker, S, eck(0, S.l, -7.2, -4.05), { loch: [eck(x(249.87), x(250.88), -6.12, -4.17)] });
  kasten(S, 0, S.l + 0.07, -4.085, -4.045, 0, 0.075, DUNKEL);
  flaeche(hinten, O, [[-0.06, -3.65], [O.l, -3.65], [O.l, dachO(O.l) - 0.02], [-0.06, dachO(-0.06) - 0.02]], { o: 0.06, mass: HINTEN });
  flaeche(klinker, O, eck(0, O.l, -7.2, -3.64), { loch: [eck(2.16, 2.98, -5.32, -4.07), eck(3.29, 4.10, -5.32, -4.07)] });
  kasten(O, -0.07, O.l, -3.675, -3.635, 0, 0.075, DUNKEL);
  K.stange(S.E(S.l + 0.065, -4.07, 0.065), S.E(S.l + 0.065, -0.8, 0.065), 0.014, BLEI, { n: 4 });       // Blech an der Ecke
  // Fenster mit Markise, STUDIO-Tür, Schild, Briefkasten, Kugellampe
  nische(S, x(249.65), x(250.87), -2.82, -1.35, 0.25, 'anbaufenster', { o: 0.06, col: WEISS }); leiste(S, x(249.65), x(250.87), -2.82, -1.35, 0.05, 0.078, 0.045, WEISS);
  korb(S, x(249.6), x(251.0), -1.62, 0.6, 0.62, 9, 0.13, 0.06);
  nische(S, x(249.87), x(250.88), -6.12, -4.17, 0.16, 'studio');
  kasten(S, x(251.19), x(252.16), -5.13, -4.43, 0, 0.02, farbe('#9a9d9f')); tafel(S, 'schild', x(251.19), x(252.16), -5.13, -4.43, 0.024);
  kasten(S, x(251.35), x(251.77), -5.71, -5.23, 0, 0.13, farbe('#dde1e6')); kasten(S, x(251.37), x(251.75), -5.66, -5.3, 0.13, 0.14, farbe('#f4f3ef')); kasten(S, x(251.35), x(251.77), -5.34, -5.33, 0.12, 0.16, farbe('#a9aaa6'));
  { const m = S.E(x(249.55), -4.1, 0.2), ring = (h, rr) => Array.from({ length: 8 }, (_, k) => { const w = k / 8 * Math.PI * 2; return [[m[0] + Math.cos(w) * rr, m[1] + h, m[2] + Math.sin(w) * rr], [Math.cos(w) * rr / 0.14, h / 0.14, Math.sin(w) * rr / 0.14]]; }), G = farbe('#b4babb');
    const L = [-1, -0.7, -0.25, 0.25, 0.7, 1].map((h) => ring(h * 0.14, Math.sqrt(Math.max(0.0004, 1 - h * h)) * 0.14));
    for (let j = 0; j + 1 < L.length; j++) for (let k = 0; k < 8; k++) { const [a, na] = L[j][k], [b, nb] = L[j][(k + 1) % 8], [c, nc] = L[j + 1][(k + 1) % 8], [d, nd] = L[j + 1][k]; K.rund(a, b, c, na, nb, nc, G); K.rund(a, c, d, na, nc, nd, G); }
    K.zug([S.E(x(249.62), -4.42, 0), S.E(x(249.6), -4.4, 0.16), S.E(x(249.55), -4.24, 0.2)], 0.022, farbe('#d8d4c4')); }
  kasten(S, x(249.72), x(249.77), -4.62, -4.58, 0, 0.02, farbe('#8d8c86'));                              // Klingel neben der Tür
  // Ostseite: zweites Schild, zwei Fenster, langer weißer Markisenkasten, Halteverbot
  kasten(O, 0.63, 1.63, -5.13, -4.43, 0, 0.02, farbe('#9a9d9f')); tafel(O, 'schild', 0.63, 1.63, -5.13, -4.43, 0.024);
  for (const [a, b] of [[2.16, 2.98], [3.29, 4.10]]) { nische(O, a, b, -5.32, -4.07, 0.25, 'ostfenster', { col: WEISS }); }
  kasten(O, 2.73, 6.70, -3.82, -3.70, 0, 0.13, farbe('#efeee9')); kasten(O, 2.70, 6.72, -3.70, -3.665, 0, 0.16, farbe('#c9c5b8')); tafel(O, 'halteverbot', 5.1, 5.4, -4.82, -4.40, 0.015);
  // Dach: Bahnen mit Nähten, Sparrenköpfe, Rinne, geschieferter Ortgang mit Blech
  {
    const BAHN = ['#7b7c7e', '#747577', '#808183', '#777779'].map(farbe), sued = -22.72, oben = [], H = (p) => [p[0], pult(p[1]), p[1]];
    for (let q = OX0; q < 252; q += 0.93) oben.push(q); oben.push(252);
    for (let i = 0; i + 1 < oben.length; i++) { const a = oben[i], b = oben[i + 1], za = a < 247.3 ? -23.17 : sued; K.quad(H([a, za]), H([b, za]), H([b, OZ]), H([a, OZ]), [0, 0.99, 0.147], BAHN[i % 4]); }
    const rand = (z) => ostkante(z) + 0.13;
    K.quad(H([252, sued]), H([rand(sued), sued]), H([rand(OZ), OZ]), H([252, OZ]), [0, 0.99, 0.147], BAHN[1]); K.quad(H([OX1, OZ]), H([rand(OZ), OZ]), H([rand(OZH), OZH]), H([OX1, OZH]), [0, 0.99, 0.147], BAHN[2]);
    const u = (p) => { const q = H(p); q[1] -= 0.07; return q; };
    K.quad(u([247.45, sued]), u([rand(sued), sued]), u([rand(-23.2), -23.2]), u([247.45, -23.2]), [0, -1, 0], farbe('#5a4c42'));
    K.quad([247.4, pult(sued) - 0.09, sued], [rand(sued), pult(sued) - 0.09, sued], [rand(sued), pult(sued) + 0.005, sued], [247.4, pult(sued) + 0.005, sued], [0, 0, 1], farbe('#6b5f55'));
    for (let q = 247.95; q < 252.4; q += 0.86) K.balken([q, pult(-23.1) - 0.115, -23.12], [q, pult(-22.8) - 0.105, -22.82], 0.07, 0.08, HOLZWEISS);
    rinne([247.36, -0.88, -22.655], [252.6, -0.85, -22.655], 0.078);
    for (let q = 247.9; q < 252.5; q += 1.1) K.balken([q, -0.925, -22.735], [q, -0.94, -22.575], 0.03, 0.02, dunkler(RINNE, 0.8));
    // Stück Wand zwischen dem Dach des weißen Baus und diesem hier
    K.quad([OX0, -1.1, -23.17], [247.42, -1.1, -23.17], [247.42, pult(-23.17), -23.17], [OX0, pult(-23.17), -23.17], [0, 0, 1], farbe('#4c4a49')); K.quad([OX0, -1.1, -23.17], [OX0, -1.1, OZ], [OX0, pult(OZ), OZ], [OX0, pult(-23.17), -23.17], [-1, 0, 0], farbe('#4c4a49'));
    const n = 27, S0 = -0.43, S1 = O.l;                                   // Ortgang: Platten nebeneinander, Blech darüber
    for (let i = 0; i < n; i++) {
      const a = S0 + (S1 - S0) * i / n, b = S0 + (S1 - S0) * (i + 1) / n, ya = dachO(a) + 0.02, yb = dachO(b) + 0.02, f = farbe('#4d4b4c').multiplyScalar(0.85 + r() * 0.3), o = 0.135 + (i % 2) * 0.004;
      K.quad(O.E(a, ya - 0.3, o), O.E(b - 0.012, yb - 0.3, o), O.E(b - 0.012, yb, o), O.E(a, ya, o), O.n, f); K.quad(O.E(b - 0.016, yb - 0.3, o + 0.001), O.E(b, yb - 0.3, o + 0.001), O.E(b - 0.03, yb, o + 0.001), O.E(b - 0.046, yb, o + 0.001), O.n, farbe('#232223'));
    }
    const e = (s, h, o) => O.E(s, dachO(s) + h, o);
    K.quad(e(S0, -0.28, 0.135), e(S1, -0.28, 0.135), e(S1, -0.28, 0.06), e(S0, -0.28, 0.06), [0, -1, 0], DUNKEL); K.balken(e(S0 - 0.03, 0.035, 0.08), e(S1, 0.035, 0.08), 0.15, 0.03, farbe('#85898a'), O.n);
    K.quad(e(S0, -0.28, -0.05), e(S0, -0.28, 0.135), e(S0, 0.02, 0.135), e(S0, 0.02, -0.05), neg(O.t), farbe('#4d4b4c'));
    // Fallrohr: von der Rinne schräg zur Ostwand hinüber, unten das weiße Ende
    const oo = 0.13; fallrohr([[252.33, -0.9, -22.655], [252.36, -1.06, -22.655], O.E(0.3, -1.86, oo), O.E(0.3, -5.39, oo)]); for (const y of [-2.6, -4.3]) schelle(...O.E(0.3, y, oo));
    K.stange(O.E(0.3, -5.41, oo), O.E(0.3, -5.33, oo), 0.075, WEISS, { n: 8 }); K.stange(O.E(0.3, -5.58, oo), O.E(0.3, -5.41, oo), 0.045, WEISS, { n: 8, r1: 0.062 });
  }
  // Trockener Efeu: dünne Ranken vom Ortgang herab, oben dicht
  {
    const RANKE = ['#a58f6d', '#8f7a5a', '#b7a27f', '#7d6a4e'].map(farbe), LAUB = ['#8a6a43', '#a1814f', '#6f5637'].map(farbe);
    for (let i = 0; i < 74; i++) {
      let s = 0.08 + r() * 2.7, y = dachO(s) - 0.3; const kante = s > 2.1 ? 0.9 : 1, lang = (0.7 + r() * 1.35) * (s < 0.5 ? 0.55 : 1) * kante * (0.75 + 0.35 * Math.sin(s * 1.4 + 0.4)), n = 5, punkte = [O.E(s, y, 0.09)];
      for (let k = 0; k < n; k++) { s += (r() - 0.5) * 0.16; y -= lang / n; punkte.push(O.E(s, y, 0.075 + r() * 0.05)); }
      K.zug(punkte, 0.005 + r() * 0.005, RANKE[i % 4], { n: 3 });
    }
    for (let i = 0; i < 330; i++) {
      const s = 0.12 + r() * 2.6, t = r() * r(), p = O.E(s, dachO(s) - 0.3 - t * 0.95, 0.085 + r() * 0.05), g = 0.022 + r() * 0.03, w = r() * 6.28, q = (d) => [p[0] + O.t[0] * Math.cos(w + d) * g, p[1] + Math.sin(w + d) * g, p[2] + O.t[2] * Math.cos(w + d) * g];
      K.tri(q(0), q(2.1), q(4.2), O.n, LAUB[i % 3]);
    }
  }

  // ======================= Haupthaus: Südwand im Winkel, Traufe, Ostgiebel =======================
  const HS = wand([OX1, OZH], A), hx = (q) => (q - OX1) / (A[0] - OX1) * HS.l, sB = hx(B[0]);
  flaeche(hinten, HS, eck(0, sB, 0.1, 2.06), { o: 0.06, mass: HINTEN });
  flaeche(hinten, HS, eck(sB, HS.l + 0.06, -3.65, 2.06), { loch: [eck(hx(253.66), hx(254.66), 0.28, 1.48)], o: 0.06, mass: HINTEN });
  flaeche(klinker, HS, eck(sB, HS.l, -7, -3.64), { loch: [eck(hx(253.69), hx(254.65), -6.08, -4.11)] });
  kasten(HS, sB, HS.l + 0.07, -3.675, -3.635, 0, 0.075, DUNKEL);
  nische(HS, hx(253.69), hx(254.65), -6.08, -4.11, 0.2, 'stahltuer');
  nische(HS, hx(253.66), hx(254.66), 0.28, 1.48, 0.2, 'gitter', { o: 0.06, col: WEISS }); leiste(HS, hx(253.66), hx(254.66), 0.28, 1.48, 0.05, 0.08, 0.05, WEISS);
  for (let i = 1; i <= 5; i++) K.stange(HS.E(hx(253.66) + i / 6, 0.29, 0.03), HS.E(hx(253.66) + i / 6, 1.47, 0.03), 0.011, WEISS, { n: 4 });
  K.stange(HS.E(hx(253.67), 0.88, 0.03), HS.E(hx(254.65), 0.88, 0.03), 0.011, WEISS, { n: 4 });
  tafel(HS, 'halteverbot', hx(255.14), hx(255.44), -4.71, -4.29, 0.015); kasten(HS, hx(254.78), hx(254.84), -4.55, -4.43, 0, 0.025, farbe('#b9b8b2'));
  for (const [a, b, c, d] of [[254.1, 254.68, -1.62, -1.08], [254.0, 254.75, -2.48, -1.87], [254.22, 254.40, -2.95, -2.55]]) {       // ein paar neuere, bläuliche Platten
    for (let y = Math.ceil(c / 0.152); (y + 1) * 0.152 < d + 0.05; y++) for (let k = 0, s = hx(a) + (y & 1) * 0.075; s + 0.14 < hx(b) + 0.03; k++, s += 0.15) { const f = farbe('#4b4c55').multiplyScalar(0.9 + r() * 0.2), y0 = y * 0.152 + 0.006, y1 = y0 + 0.146; K.quad(HS.E(s, y0, 0.064), HS.E(s + 0.1, y0, 0.064), HS.E(s + 0.147, y0 + 0.05, 0.064), HS.E(s + 0.147, y1, 0.064), HS.n, f); K.tri(HS.E(s, y0, 0.064), HS.E(s + 0.147, y1, 0.064), HS.E(s, y1, 0.064), HS.n, f); }
  }
  // Traufe: Rinne, Brett, Untersicht, Fallrohr
  const TX0 = 252.44, TX1 = 256.78;
  rinne([TX0, 2.13, -29.335], [TX1 - 0.06, 2.13, -29.335], 0.078);
  K.quad([TX0, 1.84, -29.41], [TX1, 1.84, -29.41], [TX1, 2.08, -29.41], [TX0, 2.08, -29.41], [0, 0, 1], farbe('#4a4643')); K.balken([TX0, 1.83, -29.42], [TX1, 1.83, -29.42], 0.05, 0.05, farbe('#8d8374'));
  K.quad([TX0, 1.83, -29.41], [TX1, 1.83, -29.41], [TX1, 1.83, -29.84], [TX0, 1.83, -29.84], [0, -1, 0], farbe('#5b524b'));
  fallrohr([[256.15, 2.06, -29.335], [256.15, 1.95, -29.36], HS.E(hx(256.15), 1.62, 0.13), HS.E(hx(256.15), -3.59, 0.13), HS.E(hx(256.1), -4.26, 0.09), HS.E(hx(256.1), -5.52, 0.09)]); for (const y of [0.9, -0.7, -2.4]) schelle(...HS.E(hx(256.15), y, 0.13));

  const G = wand(A, N), GX = G.l;
  const bogen = (s0, s1, y0, y1) => { const h = 0.12, p = [[s0, y0], [s1, y0], [s1, y1 - h]]; for (let k = 1; k < 6; k++) p.push([s1 + (s0 - s1) * k / 6, y1 - h + h * Math.sin(k / 6 * Math.PI)]); p.push([s0, y1 - h]); return p; };
  const KELLER = [bogen(2.37, 3.0, -4.73, -4.28), bogen(7.1, 7.7, -4.68, -4.22)];
  flaeche(block, G, eck(0, GX, -7.4, -3.54), { loch: KELLER, mass: BLOCK });
  KELLER.forEach((p) => {
    const t = -0.28; p.forEach((a, i) => { const b = p[(i + 1) % p.length], n = [b[1] - a[1], -(b[0] - a[0])], l = Math.hypot(...n) || 1; K.quad(G.E(...a, 0), G.E(...b, 0), G.E(...b, t), G.E(...a, t), [-G.t[0] * n[0] / l, -n[1] / l, -G.t[2] * n[0] / l], dunkler(LAIB, 0.9)); });
    tafel(G, 'keller', p[0][0], p[1][0], p[0][1], p[0][1] + 0.46, t + 0.02);
  });
  const oS = 0.06, KS = 0.35, traufS = (t) => 2.44 + t * 0.992, traufN = (y) => GX - (y - 2.1) / 1.078;
  const FU = [5.56, 6.70, 0.18, 1.38], FO = [5.32, 6.24, 2.39, 3.35];     // Fenster unten und oben
  flaeche(giebel, G, eck(KS, GX, -3.55, -0.75), { o: oS, mass: GIEBEL });
  flaeche(giebel, G, [[KS, 0.18], [FU[0], 0.18], [FU[0], FU[3]], [FU[1], FU[3]], [FU[1], 0.18], [GX, 0.18], [GX, 1.9], [KS, 1.9]], { o: oS, mass: GIEBEL });
  flaeche(giebel, G, [[KS, 2.32], [traufN(2.32), 2.32], [6.08, 4.99], [2.56, 4.99], [KS, traufS(KS)]], { loch: [eck(...FO)], o: oS, mass: GIEBEL });
  const bandstueck = (umriss, y0, [von, hoch]) => flaeche(band, G, umriss, { o: oS, mass: [BAND.breit, BAND.hoch], v0: y0 - (BAND.hoch - von - hoch) });
  bandstueck(eck(KS, GX, -0.75, 0.18), -0.75, BAND.unten); bandstueck([[KS, 1.9], [GX, 1.9], [GX, 2.1], [traufN(2.32), 2.32], [KS, 2.32]], 1.9, BAND.oben);
  for (let i = 0, y = -3.55; y < 2.6; i++, y += 0.146) {                  // Eckstreifen: breite Platten übereinander, leicht schräg
    const f = farbe('#6a6b72').multiplyScalar(0.88 + r() * 0.24), y1 = Math.min(y + 0.17, 2.72), o = oS + 0.012;
    K.quad(G.E(-0.065, y + 0.016, o + 0.006), G.E(KS, y - 0.012, o + 0.006), G.E(KS, y1, o), G.E(-0.065, Math.min(y1, 2.4), o), G.n, f); K.quad(G.E(-0.065, y + 0.002, o + 0.007), G.E(KS, y - 0.026, o + 0.007), G.E(KS, y - 0.01, o + 0.007), G.E(-0.065, y + 0.018, o + 0.007), G.n, farbe('#1b1b1e'));
  }
  for (const [s, y] of [[0.78, -0.91], [1.63, -0.7], [1.15, -2.06], [2.99, -1.55], [3.08, -1.81], [1.84, -2.33], [1.92, -2.4], [1.21, -2.94], [1.24, -3.05], [1.42, -3.22], [3.12, -2.83], [2.74, -3.04], [2.82, -3.26], [4.37, -2.31], [5.25, -2.51], [7.28, -0.9], [6.34, -2.73], [0.79, -2.33], [3.11, -3.31], [7.75, -2.74]]) {
    const b = 0.045 + r() * 0.03, h = 0.06 + r() * 0.05, o = oS + 0.005; K.quad(G.E(s - b, y + h * 0.4, o), G.E(s + b * 0.2, y - h, o), G.E(s + b, y - h * 0.5, o), G.E(s + b * 0.1, y + h, o), G.n, farbe(r() < 0.75 ? '#a9adb3' : '#a39c80').multiplyScalar(0.9 + r() * 0.2));
  }
  K.stange(G.E(-0.066, -3.6, 0.066), G.E(-0.066, 2.4, 0.066), 0.014, farbe('#6f7a86'), { n: 4 });
  for (let i = 0; i < 26; i++) { const a = -0.08 + i * GX / 26, f = farbe(['#64635c', '#6b6a64', '#606266', '#67665f'][i % 4]).multiplyScalar(0.9 + r() * 0.2); K.quad(G.E(a, -3.49, 0.055), G.E(a + GX / 26 - 0.008, -3.49, 0.055), G.E(a + GX / 26 - 0.008, -3.59, 0.15), G.E(a, -3.59, 0.15), [G.n[0] * 0.7, 0.7, G.n[2] * 0.7], f); }      // schräger Fuß mit Moos
  K.quad(G.E(-0.08, -3.59, 0.15), G.E(GX, -3.59, 0.15), G.E(GX, -3.6, 0), G.E(-0.08, -3.6, 0), [0, -1, 0], DUNKEL);
  for (const [a, b, c, d] of [FU, FO]) { nische(G, a, b, c, d, 0.24, 'giebelfenster', { o: oS, col: WEISS }); leiste(G, a, b, c, d, oS - 0.01, oS + 0.025, 0.04, WEISS); }
  kasten(G, FU[0] - 0.05, FU[1] + 0.05, 0.06, 0.17, 0, 0.1, WEISS);
  // Ortgang: Dach ragt 20 cm vor, unten helle Bretter, außen das Stirnbrett, am halben Walm eine Rinne
  {
    const o1 = 0.21, linie = [[-0.37, 2.09], [2.385, 4.82], [6.24, 4.82], [8.78, 2.09]], BRETT = farbe('#b9b7ae');
    linie.slice(1).forEach((b, i) => {
      const a = linie[i], n = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(...n), u = [-G.t[0] * n[0] / l, -n[1] / l, -G.t[2] * n[0] / l];
      K.quad(G.E(a[0], a[1] - 0.03, 0.02), G.E(b[0], b[1] - 0.03, 0.02), G.E(b[0], b[1] - 0.03, o1), G.E(a[0], a[1] - 0.03, o1), u, dunkler(BRETT, 0.75));
      if (i !== 1) { K.balken(G.E(a[0], a[1] - 0.09, o1), G.E(b[0], b[1] - 0.09, o1), 0.03, 0.17, BRETT, G.n); K.balken(G.E(a[0], a[1] + 0.02, o1), G.E(b[0], b[1] + 0.02, o1), 0.09, 0.05, farbe('#5a4e48'), G.n); }
    });
    rinne(G.E(6.3, 4.84, 0.28), G.E(2.32, 4.84, 0.28), 0.07); K.balken(G.E(2.4, 4.76, o1), G.E(6.22, 4.76, o1), 0.03, 0.13, BRETT, G.n);
    for (const [s, y] of [[1.0, 3.2], [2.3, 4.45], [6.4, 4.4], [7.7, 3.0]]) kasten(G, s - 0.06, s + 0.06, y - 0.14, y, 0.05, 0.24, farbe('#3d3a37'));          // Pfettenköpfe
    kasten(G, 8.42, 8.8, 2.0, 2.16, 0.02, 0.3, BRETT); K.balken(G.E(8.86, 2.12, 0.28), G.E(8.86, 2.12, -0.1), 0.1, 0.08, RINNE);
  }

  // ======================= Oberer Anbau mit Terrasse =======================
  const OS = wand([OX0, OZ], [OX1, OZ]), OO = wand([OX1, OZ], [OX1, OZH]), OW = wand([244.2, -29.94], [OX0, OZ]), ox = (q) => q - OX0;
  flaeche(hinten, OS, eck(0, OS.l, pult(OZ) - 0.12, 1.84), { loch: [eck(ox(246.70), ox(251.72), -0.05, 1.53)], mass: HINTEN });
  flaeche(hinten, OO, [[0, pult(OZ) - 0.12], [OO.l, pult(OZH) - 0.12], [OO.l, 1.84], [0, 1.84]], { loch: [eck(2.97, 3.32, 0.86, 1.58)], mass: HINTEN });
  flaeche(hinten, OW, eck(0, OW.l, -1.2, 1.84), { mass: HINTEN });
  nische(OS, ox(246.70), ox(251.72), -0.05, 1.53, 0.07, 'schiebe', { col: WEISS }); leiste(OS, ox(246.70), ox(251.72), -0.05, 1.53, -0.01, 0.025, 0.05, farbe('#f0f1f2'));
  nische(OO, 2.97, 3.32, 0.86, 1.58, 0.1, 'milchglas', { col: WEISS });
  {
    const X0 = 243.55, X1 = 252.44, Z0 = -26.07, Z1 = -30.12, U = 1.83, TOP = 2.37, sued = wand([X0, Z0], [X1, Z0]), ost = wand([X1, Z0], [X1, -29.4]), west = wand([X0, Z1], [X0, Z0]), TRIM = farbe('#665b50'), BLECH = farbe('#9da2a2');
    for (const W of [sued, ost, west]) { flaeche(hinten, W, eck(0, W.l, U + 0.05, TOP), { mass: HINTEN, col: farbe('#d8d4d2') }); kasten(W, -0.01, W.l + 0.01, U, U + 0.055, -0.03, 0.02, TRIM); }
    for (const W of [ost, west]) kasten(W, -0.02, W.l, TOP - 0.02, TOP + 0.025, -0.12, 0.03, BLECH);
    K.quad([X0, U, Z0], [X1, U, Z0], [X1, U, -29.4], [X0, U, -29.4], [0, -1, 0], farbe('#574e47')); K.quad([X0, U, -29.4], [X0 + 0.7, U, -29.4], [X0 + 0.7, U, Z1], [X0, U, Z1], [0, -1, 0], farbe('#574e47'));
    rinne([X0 - 0.04, TOP - 0.01, Z0 + 0.08], [X1 + 0.05, TOP - 0.01, Z0 + 0.08], 0.08, farbe('#4b4f4e'));
    fallrohr([[251.7, TOP - 0.1, Z0 + 0.08], [251.7, 2.02, Z0 + 0.06], [252.03, 1.66, OZ + 0.1], [252.03, pult(OZ) + 0.02, OZ + 0.1]]);
    // Boden aus Platten, Kante ringsum
    const PLATTE = ['#86837d', '#8d8a84', '#7f7c77', '#928f88'].map(farbe), nx = 9, nz = 8;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = X0 + (X1 - X0) * i / nx, b = X0 + (X1 - X0) * (i + 1) / nx - 0.012, c = Z1 + (Z0 - Z1) * j / nz, d = Z1 + (Z0 - Z1) * (j + 1) / nz - 0.012; K.quad([a, 2.3, c], [b, 2.3, c], [b, 2.3, d], [a, 2.3, d], [0, 1, 0], PLATTE[(i * 3 + j * 5 + (r() * 2 | 0)) % 4]); }
    K.quad([X0, 2.29, Z1], [X1, 2.29, Z1], [X1, 2.29, Z0], [X0, 2.29, Z0], [0, 1, 0], farbe('#4e4c48')); K.quad([X0, 2.3, Z0 - 0.1], [X1, 2.3, Z0 - 0.1], [X1, TOP, Z0 - 0.1], [X0, TOP, Z0 - 0.1], [0, 0, -1], BLEI); K.quad([X0, TOP, Z0 - 0.1], [X1, TOP, Z0 - 0.1], [X1, TOP, Z0 + 0.02], [X0, TOP, Z0 + 0.02], [0, 1, 0], BLECH);
    K.quad([X1 - 0.12, 2.3, Z0], [X1 - 0.12, 2.3, Z1], [X1 - 0.12, TOP, Z1], [X1 - 0.12, TOP, Z0], [-1, 0, 0], BLEI); K.quad([X0 + 0.12, 2.3, Z0], [X0 + 0.12, 2.3, Z1], [X0 + 0.12, TOP, Z1], [X0 + 0.12, TOP, Z0], [1, 0, 0], BLEI);
    // Gestell aus Rohren, daran die schwarzen Planen
    const PX = (i) => 245.13 + 1.195 * i, PZ = -26.6, YO = 4.47, ZH = -30.0, ROHR = farbe('#8d9498'), PLANE = farbe('#35363a');
    for (let i = 0; i < 6; i++) { K.stange([PX(i), 2.3, PZ], [PX(i), YO, PZ], 0.026, ROHR); K.stange([PX(i), YO, PZ], [PX(i), YO, ZH], 0.022, ROHR); K.box(PX(i), YO - 0.045, PZ, 0.08, 0.09, 0.08, 1, 0, dunkler(ROHR, 0.8)); }
    for (const q of [PX(0), PX(5)]) for (const z of [-28.85, ZH]) K.stange([q, 2.3, z], [q, YO, z], 0.026, ROHR);
    K.stange([PX(0), YO, PZ], [PX(5), YO, PZ], 0.026, ROHR); K.stange([PX(0), 3.62, PZ], [PX(5), 3.62, PZ], 0.012, dunkler(PLANE, 1.4)); K.stange([PX(0), 2.42, PZ], [PX(5), 2.42, PZ], 0.012, dunkler(PLANE, 1.4));
    const plane = (a, b, y1, yb, n) => { for (let i = 0; i < 4; i++) { const P = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t], t0 = i / 4, t1 = (i + 1) / 4, f = dunkler(PLANE, 0.92 + (i % 2) * 0.16); K.beidseitig([P(t0, 2.38), P(t1, 2.38), P(t1, y1 + (yb - y1) * t1), P(t0, y1 + (yb - y1) * t0)], n, f); } };
    for (let i = 0; i < 5; i++) plane([PX(i), PZ + 0.03], [PX(i + 1), PZ + 0.03], 3.6, 3.6, [0, 0, 1]);
    plane([PX(5) + 0.03, PZ], [PX(5) + 0.03, ZH], 3.6, 3.33, [1, 0, 0]); plane([PX(0) - 0.03, PZ], [PX(0) - 0.03, ZH], 4.3, 4.2, [-1, 0, 0]);
    K.hindLinie([PX(0), 0, PZ], [PX(5), 0, PZ], 0.1, 2.3, 3.6, 1.3); K.hindLinie([PX(5), 0, PZ], [PX(5), 0, ZH], 0.1, 2.3, 3.4, 1.1); K.hindLinie([PX(0), 0, PZ], [PX(0), 0, ZH], 0.1, 2.3, 4.3, 2);
  }

  // ======================= Breite Gaube =======================
  {
    const V = -30.1, X0 = 245.0, X1 = 254.78, W = wand([X0, V], [X1, V]), gx = (q) => q - X0, st = (z) => 4.45 + 0.528 * (-29.75 - z), haupt = (z) => 6.8 - 0.974 * (z + 34.2);
    const fenster = [252.87, 254.35, 2.79, 3.87], fenster2 = [249.415, 250.895, 2.79, 3.87], klein = [251.67, 252.01, 3.03, 3.80], tuer = [245.27, 247.27, 2.36, 4.06];
    const loch = ([a, b, c, d]) => eck(gx(a), gx(b), c, d);
    flaeche(gaube, W, [[0, 2.28], [gx(252.44), 2.28], [gx(252.44), 2.7], [W.l, 2.7], [W.l, 4.44], [0, 4.44]], { loch: [loch(fenster), loch(fenster2), loch(klein), loch(tuer)], mass: GAUBE });
    for (const [q, name] of [[fenster, 'gaubenfenster'], [fenster2, 'gaubenfenster'], [klein, 'milchglas'], [tuer, 'terrassentuer']]) { nische(W, gx(q[0]), gx(q[1]), q[2], q[3], 0.08, name, { col: farbe('#d9d4c6') }); leiste(W, gx(q[0]), gx(q[1]), q[2], q[3], -0.01, 0.03, 0.045, farbe('#d9d4c6')); }
    // Wangen an beiden Seiten, senkrechte Bretter
    for (const [q, n] of [[X1, [1, 0, 0]], [X0, [-1, 0, 0]]]) for (let i = 0; i < 16; i++) {
      const a = V - i * 0.25, b = a - 0.25, f = farbe('#737a7d').multiplyScalar(0.88 + r() * 0.2), unten = (z) => Math.min(st(z), haupt(z)) - 0.05; if (st(b) - haupt(b) < 0.01) break;
      K.quad([q, unten(a), a], [q, unten(b), b], [q, st(b) - 0.01, b], [q, st(a) - 0.01, a], n, f); K.quad([q + n[0] * 0.002, unten(a), a], [q + n[0] * 0.002, unten(a - 0.018), a - 0.018], [q + n[0] * 0.002, st(a - 0.018) - 0.01, a - 0.018], [q + n[0] * 0.002, st(a) - 0.01, a], n, farbe('#3d4245'));
    }
    // Traufe: Untersicht mit Sparrenköpfen, Brett, Rinne; Ortgang rechts
    const R0 = 244.85, R1 = 254.95, HELL = farbe('#77736a');
    K.quad([R0, 4.38, -29.76], [R1, 4.38, -29.76], [R1, 4.44, V - 0.02], [R0, 4.44, V - 0.02], [0, -1, 0], farbe('#6d675d')); K.balken([R0, 4.39, -29.77], [R1, 4.39, -29.77], 0.03, 0.12, HELL);
    for (let q = R0 + 0.35; q < R1; q += 0.93) K.balken([q, 4.335, V + 0.01], [q, 4.29, -29.8], 0.07, 0.09, HELL);
    rinne([R0 - 0.02, 4.45, -29.675], [R1 + 0.03, 4.45, -29.675], 0.075, farbe('#535b5a'));
    for (const [q, n] of [[R1, [1, 0, 0]], [R0, [-1, 0, 0]]]) { K.balken([q, st(-29.75) - 0.07, -29.75], [q, st(-33.4) - 0.07, -33.4], 0.03, 0.17, farbe('#8f7d6c'), n); K.balken([q, st(-29.75) + 0.02, -29.75], [q, st(-33.4) + 0.02, -33.4], 0.12, 0.05, farbe('#5a4e48'), n); K.quad([q, st(-29.75) - 0.1, -29.75], [q, st(-33.4) - 0.1, -33.4], [q - n[0] * 0.2, st(-33.4) - 0.1, -33.4], [q - n[0] * 0.2, st(-29.75) - 0.1, -29.75], [0, -1, 0], HELL); }
    K.quad([244.2, 2.28, -29.92], [X0, 2.28, -29.92], [X0, 2.47, -29.92], [244.2, 2.47, -29.92], [0, 0, 1], DUNKEL);
    K.stange([250.9, st(-33.3) - 0.1, -33.3], [250.9, 6.92, -33.3], 0.06, farbe('#4d4c4a'), { n: 8 }); K.stange([250.9, 6.92, -33.3], [250.9, 6.97, -33.3], 0.085, farbe('#3f3e3c'), { n: 8 });
  }
  // Pfannen auf dem Haupthaus: Bild waagerecht entlang der Traufe, senkrecht die Schräge hinauf; auf der Gaube Bahnen
  DACH.slice(0, 5).forEach((p) => {
    const u = p[1].map((v, i) => v - p[0][i]), w = p[p.length - 1].map((v, i) => v - p[0][i]), n0 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n0) * (n0[1] < 0 ? -1 : 1), n = n0.map((v) => v / l);
    const q = Math.hypot(n[0], n[2]), h = [n[2] / q, 0, -n[0] / q], s = [h[1] * n[2] - h[2] * n[1], h[2] * n[0] - h[0] * n[2], h[0] * n[1] - h[1] * n[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], z = s[1] < 0 ? 1 : -1, uv = (a) => [d(a, h) / PFANNE[0], -z * d(a, s) / PFANNE[1]];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p.map((a) => new THREE.Vector2(d(a, h), d(a, s))), []).map((f) => f.map((i) => p[i]))) { pfanne.tri(a, b, c, n, EINS, uv(a), uv(b), uv(c)); K.tri(a.map((v, i) => v - n[i] * 0.04), b.map((v, i) => v - n[i] * 0.04), c.map((v, i) => v - n[i] * 0.04), neg(n), farbe('#5a4c42')); }
  });
  {
    const y = (z) => 4.45 + 0.528 * (-29.75 - z), ZF = (x) => -34.34 + (x - 244.85) * 0.0145, BAHN = ['#817f7e', '#797776', '#878584'].map(farbe), n = [0, 0.884, 0.467];
    for (let a = 244.85, i = 0; a < 254.5 - 0.01; i++) { const b = Math.min(254.5, a + 0.965); K.quad([a, y(-29.75), -29.75], [b, y(-29.75), -29.75], [b, y(ZF(b)), ZF(b)], [a, y(ZF(a)), ZF(a)], n, BAHN[i % 3]); K.balken([b, y(-29.76) + 0.004, -29.76], [b, y(ZF(b)) + 0.004, ZF(b)], 0.07, 0.012, dunkler(BAHN[i % 3], 0.85)); a = b; }
    K.quad([254.5, y(-29.75), -29.75], [254.95, y(-29.75), -29.75], [254.95, y(-33.46), -33.46], [254.5, y(-34.2), -34.2], n, BAHN[0]);
  }
  // First und Grate mit Ziegeln, Antenne statt des Kastens
  {
    const ZIEGEL = farbe('#6a5b55'), grat = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / 0.4)), q = (t) => a.map((v, j) => v + (b[j] - v) * t); for (let i = 0; i < n; i++) K.stange(q(i / n), q((i + 0.95) / n), 0.1, ZIEGEL.clone().multiplyScalar(0.88 + r() * 0.2), { n: 6, r1: 0.088 }); };
    grat([244.2, 6.8, -34.35], [254.5, 6.8, -34.2]); grat([254.5, 6.8, -34.2], [256.83, 4.83, -36.02]); grat([254.5, 6.8, -34.2], [256.81, 4.83, -32.13]);
    const MAST = farbe('#8b8f90'), ALU = farbe('#a3a8aa'), m = [248.1, 0, -33.2], P = (y, d, s) => [m[0] + d[0] * s, y + d[1] * s, m[2] + d[2] * s];
    K.stange(P(6.2, [0, 0, 0], 0), P(8.95, [0, 0, 0], 0), 0.024, MAST);
    const yagi = (y, d, von, bis, n, l0, l1, auf) => {                    // Ausleger mit Querstäben; auf = Stäbe senkrecht
      K.stange(P(y, d, von), P(y, d, bis), 0.011, ALU, { n: 4 }); const q = auf ? [0, 1, 0] : [-d[2], 0, d[0]];
      for (let i = 0; i < n; i++) { const c = P(y, d, von + (bis - von) * (i + 0.2) / n), l = (l0 + (l1 - l0) * i / n) / 2; K.stange(c.map((v, k) => v - q[k] * l), c.map((v, k) => v + q[k] * l), 0.005, ALU, { n: 3 }); }
    };
    yagi(8.72, [0.83, 0.22, 0.5], -0.1, 1.55, 8, 0.62, 0.36, false); yagi(8.35, [-0.8, -0.28, 0.5], 0, 0.75, 3, 0.75, 0.55, false); yagi(7.75, [0.96, 0.03, 0.27], -0.45, 1.5, 11, 0.34, 0.2, true); yagi(7.75, [0.96, 0.03, 0.27], -0.45, -0.3, 3, 0.7, 0.7, true);
  }

  // ======================= Weißer Bau =======================
  const WO = wand(E, D), W1 = wand(F, K2), W2 = wand(K2, E), wo = (t) => WO.l - t, VOR = 0.05, KN = -4.85, LAPP = 0.031;
  const oF = [[1.37, 2.58], [2.90, 4.10], [4.28, 5.46]].map(([a, b]) => (b < 4.19 ? [W2, 4.19 - b, 4.19 - a] : [W1, 7.793 - b, 7.793 - a]));       // Fenster zur Straße hinunter
  {
    const tuer = [wo(3.10), wo(2.24), -6.96, -4.96], fl = [wo(3.40), wo(2.19), -3.86, -2.38], fr = [wo(1.88), wo(0.67), -3.86, -2.38], first = wo(1.89);
    flaeche(klinker, WO, eck(0, WO.l, -7.6, KN), { loch: [eck(...tuer)] });
    flaeche(klinker, WO, [[-LAPP, KN], [WO.l, KN], [WO.l, -1.06], [first, -0.42], [-LAPP, -1.06]], { loch: [eck(...fl), eck(...fr)], o: VOR });
    nische(WO, ...tuer, 0.16, 'holztuer', { boden: farbe('#8d8a80') });
    nische(WO, ...fl, 0.13, 'ovalfenster', { o: VOR }); nische(WO, ...fr, 0.13, 'blumenfenster', { o: VOR });
    kasten(WO, wo(3.43), wo(0.58), -3.98, -3.91, 0.03, 0.14, farbe('#dedbd2'));
    for (const [t, y] of [[3.39, -1.05], [2.81, -0.84], [2.34, -0.72], [1.22, -0.65], [0.75, -0.79]]) { const s = wo(t), p = Array.from({ length: 8 }, (_, k) => WO.E(s + Math.cos(k * 0.785) * 0.055, y - 0.05 + Math.sin(k * 0.785) * 0.055, VOR + 0.004)); for (let k = 1; k < 7; k++) K.tri(p[0], p[k], p[k + 1], WO.n, farbe('#2a2622')); }
    korb(WO, wo(3.75), wo(0.1), -2.3, 0.6, 0.6, 10, 0.15, VOR);
    kasten(WO, wo(0.43), wo(0.15), -3.04, -2.75, VOR, VOR + 0.13, farbe('#a8a48e'));
    // Markise über der Tür: schräges Tuch, breiter Behang, Arme
    const s0 = wo(3.63), s1 = wo(1.44), n = 11, P = (i, s) => WO.E(s, -4.0 - 0.61 * i / n, VOR + (0.9 - VOR) * i / n);
    for (let i = 0; i < n; i++) { const col = i % 2 ? CREME : ROT; K.beidseitig([P(i, s0), P(i, s1), P(i + 1, s1), P(i + 1, s0)], [WO.n[0] * 0.58, 0.81, WO.n[2] * 0.58], col, dunkler(col, 0.55)); }
    K.balken(P(n, s0 - 0.03), P(n, s1 + 0.03), 0.05, 0.05, WEISS); behang(P(n, s0), P(n, s1), 0.3, 22); for (const s of [s0 + 0.03, s1 - 0.03]) K.stange(WO.E(s, -4.62, 0), P(n, s), 0.013, farbe('#8f9294'), { n: 5 });
    // Zwei rote Briefkästen
    const R1 = farbe('#8f1d24'), R2 = farbe('#a3262c');
    for (const [a, b, c, d] of [[wo(3.68), wo(3.27), -5.84, -5.55], [wo(3.64), wo(3.24), -6.57, -5.98]]) { kasten(WO, a, b, c, d, 0, 0.13, R1); kasten(WO, a - 0.02, b + 0.02, d, d + 0.05, 0, 0.17, R2); kasten(WO, a + 0.12, b - 0.12, d - 0.1, d - 0.08, 0.13, 0.137, farbe('#d9cfc9')); }
    { const a = wo(3.55), q = (s, y) => WO.E(a + s, y, 0.136); K.quad(q(0, -6.42), q(0.2, -6.44), q(0.13, -6.12), q(-0.03, -6.06), WO.n, farbe('#d8d3d0')); }
    for (const y of [-5.55, -5.68]) kasten(WO, wo(2.02), wo(1.96), y - 0.04, y, 0, 0.02, farbe('#5a5752'));
    kasten(WO, tuer[0] - 0.05, tuer[1] + 0.05, -7.4, -6.95, -0.05, 0.1, farbe('#8d8a80'));               // Schwelle
    // Giebelkante: graue Platten, darunter helles Brett
    const vo = 0.35, kante = [[-0.05, -1.09], [first, -0.37], [WO.l, -1.02]];
    kante.slice(1).forEach((b, i) => {
      const a = kante[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n2 = Math.round(l / 0.2), y = (t) => a[1] + (b[1] - a[1]) * t, s = (t) => a[0] + (b[0] - a[0]) * t;
      for (let k = 0; k < n2; k++) { const t0 = k / n2, t1 = (k + 1) / n2, f = farbe('#74797d').multiplyScalar(0.86 + r() * 0.26); K.quad(WO.E(s(t0), y(t0) - 0.22, vo), WO.E(s(t1) - 0.012, y(t1) - 0.22, vo), WO.E(s(t1) - 0.012, y(t1), vo), WO.E(s(t0), y(t0), vo), WO.n, f); K.quad(WO.E(s(t1) - 0.014, y(t1) - 0.22, vo + 0.001), WO.E(s(t1), y(t1) - 0.22, vo + 0.001), WO.E(s(t1), y(t1), vo + 0.001), WO.E(s(t1) - 0.014, y(t1), vo + 0.001), WO.n, farbe('#34383b')); }
      K.balken(WO.E(a[0], a[1] + 0.02, vo - 0.03), WO.E(b[0], b[1] + 0.02, vo - 0.03), 0.12, 0.035, farbe('#5b5f61'), WO.n);
      K.quad(WO.E(a[0], a[1] - 0.2, vo), WO.E(b[0], b[1] - 0.2, vo), WO.E(b[0], b[1] - 0.16, 0), WO.E(a[0], a[1] - 0.16, 0), [0, -1, 0], farbe('#c9c4b8'));
    });
    K.quad(WO.E(-0.05, -1.31, vo), WO.E(-0.05, -1.09, vo), WO.E(-0.05, -1.09, -0.3), WO.E(-0.05, -1.31, -0.3), neg(WO.t), farbe('#74797d'));
  }
  // Südseite: drei Fenster in einer Reihe, das mittlere mit Markise; unten links das vergitterte
  {
    const gitter = [2.06, 3.46, -6.7, -4.99], von = (W) => oF.filter((f) => f[0] === W).map(([, a, b]) => [a, b, -3.87, -2.35]);
    flaeche(klinker, W1, eck(0, W1.l, -7.7, KN), { loch: [eck(...gitter)] }); flaeche(klinker, W2, eck(0, W2.l, -7.7, KN));
    flaeche(klinker, W1, eck(0, W1.l + 0.002, KN, -1.02), { loch: von(W1).map((f) => eck(...f)), o: VOR }); flaeche(klinker, W2, eck(-0.002, W2.l + LAPP, KN, -1.02), { loch: von(W2).map((f) => eck(...f)), o: VOR });
    for (const W of [W1, W2]) { for (const f of von(W)) nische(W, ...f, 0.13, 'suedfenster', { o: VOR }); K.quad(W.E(0, KN, 0), W.E(W.l, KN, 0), W.E(W.l + LAPP, KN, VOR), W.E(0, KN, VOR), [0, -1, 0], farbe('#8f8c84')); }
    K.quad(WO.E(0, KN, 0), WO.E(WO.l, KN, 0), WO.E(WO.l, KN, VOR), WO.E(-LAPP, KN, VOR), [0, -1, 0], farbe('#8f8c84'));
    kasten(W2, -0.02, 4.19 - 1.34, -3.95, -3.88, 0.03, 0.15, farbe('#d5d1c6')); kasten(W1, 7.793 - 5.62, W1.l + 0.02, -3.95, -3.88, 0.03, 0.15, farbe('#d5d1c6'));
    nische(W1, ...gitter, 0.12, 'suedgitter'); K.balken(W1.E(gitter[0] - 0.08, -6.73, 0.03), W1.E(gitter[1] + 0.08, -6.73, 0.03), 0.12, 0.06, farbe('#d5d1c6'));
    korb(W2, 4.19 - 4.17, 4.19 - 2.75, -2.38, 0.53, 0.55, 8, 0.13, VOR);
    for (const [W, a, b] of [[W1, 0, W1.l + 0.06], [W2, -0.06, W2.l + 0.2]]) {
      kasten(W, a, b, -1.35, -1.12, 0.27, 0.3, farbe('#3e4145')); K.quad(W.E(a, -1.32, 0.29), W.E(b, -1.32, 0.29), W.E(b, -1.3, 0), W.E(a, -1.3, 0), [0, -1, 0], farbe('#c9c4b8')); rinne(W.E(a, -1.09, 0.37), W.E(b, -1.09, 0.37), 0.078, farbe('#4a4f50'));
    }
    fallrohr([W1.E(0.62, -1.16, 0.37), W1.E(0.62, -1.3, 0.37), W1.E(0.6, -1.62, 0.12), W1.E(0.6, -4.8, 0.12), W1.E(0.6, -4.95, 0.09), W1.E(0.6, -7.25, 0.09)], farbe('#4a3f38'));
  }
  // Zwei weiße Lichtkuppeln auf den Dächern
  for (const [x0, x1, z0, z1, y0, y1] of [[243.25, 245.2, -23.35, -22.05, -0.95, -0.2], [243.75, 245.2, -25.7, -24.45, -0.65, 0.12]]) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; K.box(cx, y0, cz, x1 - x0, y1 - y0, z1 - z0, 1, 0, farbe('#d5d6d3')); K.box(cx, y1, cz, x1 - x0 - 0.14, 0.09, z1 - z0 - 0.14, 1, 0, farbe('#eef1f2'));
  }

  // ======================= Vor den Wänden =======================
  // Treppe: Podest aus Bohlen im Stahlrahmen, drei Stufen nach Osten, Rohrgeländer
  {
    const { x0, x1, z0, z1, y } = PODEST, BOHLE = ['#7d705d', '#746755', '#857862', '#6d6150'].map(farbe), n = 7, zw = z0 + 0.03;
    for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * (i + 0.5) / n; K.balken([a, y - 0.02, zw], [a, y - 0.02, z1], (x1 - x0) / n - 0.012, 0.04, BOHLE[i % 4]); }
    for (const [a, b] of [[[x0, zw], [x0, z1]], [[x0, z1], [x1, z1]], [[x1, z1], [x1, zw]]]) K.balken([a[0], y - 0.1, a[1]], [b[0], y - 0.1, b[1]], 0.04, 0.13, STAHL);
    let kante = x1; STUFEN.forEach(([rand, h], i) => { for (const k of [0, 1]) { const a = kante + (rand - kante) * (k + 0.5) / 2; K.balken([a, h - 0.02, zw + 0.03], [a, h - 0.02, z1 - 0.02], (rand - kante) / 2 - 0.008, 0.045, BOHLE[(i + k * 2) % 4]); } kante = rand; });
    for (const z of [zw + 0.012, z1]) K.balken([x1 - 0.02, y - 0.14, z], [x1 + 0.84, Hb(x1 + 0.84, z) + 0.02, z], 0.014, 0.2, STAHL, [0, 0, 1]);
    const L = (px, pz, h, u = Hb(px, pz) - 0.1) => K.stange([px, u, pz], [px, h, pz], 0.024, STAHL, { n: 8 }), RO = -5.16, RM = -5.63, x2 = 251.83;
    L(x0 + 0.02, z1, RO); L(x1, z1, RO); L(x2, z1 + 0.02, -5.82); L(x0 + 0.02, zw + 0.05, y); K.zug([[x0 + 0.02, RO, zw], [x0 + 0.02, RO, z1], [x1, RO, z1], [x2 + 0.06, -5.84, z1 + 0.02]], 0.024, STAHL, { n: 8 }); K.zug([[x0 + 0.02, RM, zw], [x0 + 0.02, RM, z1], [x1, RM, z1], [x2, -6.36, z1 + 0.02]], 0.011, STAHL, { n: 5 });
    K.hindLinie([x0, 0, z0], [x0, 0, z1], 0.08, -7.2, RO); K.hindLinie([x0, 0, z1], [x1, 0, z1], 0.08, -7.2, RO); K.hindLinie([x1, 0, z1], [x2, 0, z1], 0.08, -7.2, -5.6);
  }
  // Schuppen aus Blech, Holztür daran gelehnt, Bretter in der Ecke
  {
    const X0 = 247.75, X1 = 249.45, Z0 = -23.12, Z1 = -21.09, oW = -4.92, oO = -5.15, U = -7.2, GR = farbe('#83857f'), DA = farbe('#8f9089');
    const blech = (a, b, ya, yb, n) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.round(l / 0.11); for (let i = 0; i < m; i++) { const P = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t], t0 = i / m, t1 = (i + 1) / m, h = (t) => ya + (yb - ya) * t; K.quad(P(t0, U), P(t1, U), P(t1, h(t1)), P(t0, h(t0)), n, dunkler(GR, i % 3 === 1 ? 0.72 : i % 3 === 2 ? 1.08 : 0.95)); } };
    blech([X0, Z1], [X1, Z1], oW, oO, [0, 0, 1]); blech([X1, Z1], [X1, Z0], oO, oO, [1, 0, 0]);
    K.quad([X1 + 0.015, -6.5, Z1 - 0.05], [X1 + 0.015, -6.5, -22.05], [X1 + 0.015, -5.4, -22.05], [X1 + 0.015, -5.4, Z1 - 0.05], [1, 0, 0], farbe('#9a9b98')); K.balken([X0 + 0.02, -5.72, Z1 + 0.015], [X1 - 0.02, -5.78, Z1 + 0.015], 0.03, 0.06, dunkler(GR, 1.05));
    for (let i = 0; i < 9; i++) { const a = X0 - 0.02, b = X1 + 0.12, z = Z0 + (Z1 + 0.08 - Z0) * i / 9, zz = Z0 + (Z1 + 0.08 - Z0) * (i + 1) / 9; K.quad([a, oW + 0.05, z], [b, oO + 0.03, z], [b, oO + 0.03, zz - 0.02], [a, oW + 0.05, zz - 0.02], [0.13, 0.99, 0], dunkler(DA, 0.92 + (i % 2) * 0.12)); K.balken([a, oW + 0.06, zz - 0.01], [b, oO + 0.04, zz - 0.01], 0.025, 0.03, dunkler(DA, 0.75)); }
    K.balken([X0 - 0.02, oW + 0.02, Z1 + 0.09], [X1 + 0.12, oO, Z1 + 0.09], 0.02, 0.05, farbe('#6b3a34')); K.balken([X0, oW + 0.1, Z0 + 0.1], [X0, oW + 0.1, Z1], 0.05, 0.05, farbe('#b98a58'));
    K._ring([[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], -8, -5.0, 1.7);
    const q = (z, y) => [X1 + 0.16 - (y + 6.05) * 0.1, y, z], T = [[-21.84, -6.05], [-22.68, -6.05], [-22.68, -4.95], [-21.84, -4.95]].map((p) => q(...p)); bild.quad(...T, [0.995, 0.1, 0], EINS, ...uvEcken('holzblatt')); K.quad(...T.map((p) => [p[0] - 0.035, p[1], p[2]]), [-1, 0, 0], farbe('#8f6237')); for (const [a, b] of [[0, 3], [1, 2], [3, 2]]) K.balken([T[a][0] - 0.018, T[a][1], T[a][2]], [T[b][0] - 0.018, T[b][1], T[b][2]], 0.036, 0.012, farbe('#8f6237'), [1, 0, 0]);
    for (const [a, b, o, f] of [[248.9, 249.72, 0.05, '#e4e3df'], [248.96, 249.8, 0.09, '#d9d8d3'], [249.02, 249.88, 0.05, '#eceae5']]) K.balken([a, -4.4 - o, -23.1], [b, -6.75, -22.78], 0.05, 0.02, farbe(f));
    for (let i = 0; i < 5; i++) K.balken([249.72 + i * 0.055, -6.78, -22.62 - i * 0.05], [249.6 + i * 0.06, -5.82 + i * 0.02, -22.86 - i * 0.03], 0.11, 0.018, farbe(['#e9e7e2', '#dedcd6', '#f0eeea', '#d6d3cc', '#e6e4df'][i]));
  }
  // Schwarzer Müllcontainer auf vier Rollen, leicht schräg vor dem Schuppen
  {
    const P = K.lok(250.06, -21.5, 0.975, 0.22), g = P.y0, S1 = farbe('#2d2f31'), S2 = farbe('#393c3e'), y = (v, s, h) => { const p = P(v, s, 0); p[1] = h; return p; }, u = g + 0.21, o = -5.86, HB = 0.58, T0 = -0.63;       // v nach vorn, s nach rechts
    const R = (e, h) => [[T0 + e, -HB + e], [-e, -HB + e], [-e, HB - e], [T0 + e, HB - e]].map(([v, s]) => y(v, s, h)), a = R(0.07, u), b = R(0, o), n = [neg(P.s), P.v, P.s, neg(P.v)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.quad(a[i], a[j], b[j], b[i], n[i], S1); } K.quad(...a, [0, -1, 0], S1);
    const deckel = (h, dick, bb, v0, v1, c) => K.balken(y((v0 + v1) / 2, -bb, h), y((v0 + v1) / 2, bb, h), v1 - v0, dick, c);
    deckel(o - 0.02, 0.07, HB + 0.03, T0 - 0.02, 0.03, S2); deckel(o + 0.06, 0.09, HB, T0 + 0.02, 0, S1); deckel(o + 0.13, 0.06, HB - 0.05, T0 + 0.05, -0.12, S2); deckel(o - 0.02, 0.035, HB - 0.14, 0.03, 0.08, S2);
    for (const s of [-HB - 0.05, HB + 0.05]) K.stange(y(T0 / 2, s - 0.05, o - 0.1), y(T0 / 2, s + 0.05, o - 0.1), 0.045, S2);
    for (const v of [T0 + 0.12, -0.12]) for (const s of [-HB + 0.22, HB - 0.22]) { const p = P(v, s, 0), h = Hb(p[0], p[2]); K.balken(y(v, s, h + 0.13), y(v, s, u + 0.01), 0.05, 0.05, farbe('#9a9da0')); K.stange(y(v, s - 0.025, h + 0.09), y(v, s + 0.025, h + 0.09), 0.09, farbe('#1b1c1d'), { n: 9 }); }
    const vv = (h) => -0.07 + 0.07 * (h - u) / (o - u) + 0.007; bild.quad(y(vv(-6.4), -0.38, -6.4), y(vv(-6.4), -0.08, -6.4), y(vv(-5.98), -0.08, -5.98), y(vv(-5.98), -0.38, -5.98), P.v, EINS, ...uvEcken('aufkleber')); K.quad(y(0.082, 0.3, o - 0.03), y(0.082, 0.42, o - 0.03), y(0.082, 0.42, o - 0.005), y(0.082, 0.3, o - 0.005), P.v, WEISS);
    K.hindKasten(P, T0, 0.05, -HB, HB, -1, 1.2, 1.15);
  }
  // Blaue Tonne, grauer Eimer unter dem Podest, Mülltonne mit braunem Deckel, Ende der Tempo-30-Zone, etwas Grün am Fuß der Wände
  {
    const fass = (x, z, rr, h, col, ringe) => { const g = Hb(x, z); K.stange([x, g - 0.05, z], [x, g + h, z], rr * 0.94, col, { n: 12, r1: rr }); for (const t of ringe) K.stange([x, g + h * t - 0.02, z], [x, g + h * t + 0.02, z], rr * 1.04, dunkler(col, 0.85), { n: 12 }); };
    fass(249.95, -22.42, 0.24, 0.82, farbe('#1d3f86'), [0.3, 0.68, 0.98]); fass(250.78, -22.62, 0.2, 0.46, farbe('#55585a'), [0.97]);
    const x = 247.66, z = -18.34, P = K.lok(x, z, 0.446, 0.895), TO = farbe('#34373b');
    const ku = [[-0.2, -0.19], [0.2, -0.19], [0.2, 0.19], [-0.2, 0.19]], ko = [[-0.27, -0.24], [0.26, -0.24], [0.26, 0.24], [-0.27, 0.24]], no = [neg(P.s), P.v, P.s, neg(P.v)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.quad(P(...ku[i], 0.06), P(...ku[j], 0.06), P(...ko[j], 0.88), P(...ko[i], 0.88), no[i], TO); } K.balken(P(-0.31, 0, 0.91), P(0.29, 0, 0.9), 0.52, 0.06, farbe('#7d5133')); K.stange(P(-0.21, -0.23, 0.1), P(-0.21, 0.23, 0.1), 0.1, farbe('#1d1e20'), { n: 10 });
    K.hindKasten(P, -0.3, 0.3, -0.26, 0.26, -0.5, 0.94, 0.3);
    const px = 253.5, pz = -24.1, g = Hb(px, pz), nn = [-0.521, 0, 0.849], tt = [0.849, 0, 0.521], HB = 0.45, Q = (s, y, o) => [px + tt[0] * s + nn[0] * o, y, pz + tt[2] * s + nn[2] * o];
    K.stange([px, g - 0.2, pz], [px, -3.49, pz], 0.03, farbe('#979c9e'), { n: 8 }); bild.quad(Q(-HB, -4.44, 0.045), Q(HB, -4.44, 0.045), Q(HB, -3.51, 0.045), Q(-HB, -3.51, 0.045), nn, EINS, ...uvEcken('zone')); K.quad(Q(-HB, -4.44, 0.038), Q(HB, -4.44, 0.038), Q(HB, -3.51, 0.038), Q(-HB, -3.51, 0.038), neg(nn), farbe('#8b9092'));
    K.hindKreis(px, pz, 0.06, -8, -3.4, 0.2, 6);
    const GRUEN = ['#5f7f3a', '#6f9145', '#4f6d33'].map(farbe), kraut = (x, z, rr) => { const y = Hb(x, z) - 0.02; for (let k = 0; k < 16; k++) { const w = r() * 6.28, l = rr * (0.5 + r() * 0.6), a = [x + Math.cos(w) * l * 0.25, y, z + Math.sin(w) * l * 0.25], e = [x + Math.cos(w) * l, y + rr * (0.35 + r() * 0.7), z + Math.sin(w) * l], q = [-Math.sin(w) * l * 0.22, 0, Math.cos(w) * l * 0.22], m = a.map((v, i) => (v + e[i]) / 2); K.beidseitig([a, [m[0] + q[0], m[1] + rr * 0.12, m[2] + q[2]], e, [m[0] - q[0], m[1] + rr * 0.12, m[2] - q[2]]], [0, 1, 0], GRUEN[k % 3]); } };
    kraut(...O.E(0.02, 0, 0.16).filter((_, i) => i !== 1), 0.26); for (const [s, rr] of [[1.2, 0.12], [1.75, 0.16], [2.2, 0.13], [2.7, 0.17], [3.05, 0.12], [6.2, 0.1]]) kraut(...O.E(s, 0, 0.12).filter((_, i) => i !== 1), rr); for (const [s, rr] of [[0.3, 0.1], [1.4, 0.1], [2.6, 0.1]]) kraut(...HS.E(sB + s, 0, 0.1).filter((_, i) => i !== 1), rr); for (const [s, rr] of [[0.8, 0.16], [2.4, 0.2], [4.6, 0.14], [6.8, 0.18]]) kraut(...G.E(s, 0, 0.14).filter((_, i) => i !== 1), rr);
  }

  // ---- Zusammensetzen ----
  /** Die Sonne steht im Nordosten: Süd- und Westseiten liegen im Schatten und bekommen etwas Licht vom hellen Hof dazu */
  const heller = (t, kraft) => { for (let i = 0; i < t.c.length; i += 3) { const f = 1 + kraft * Math.max(0, (t.n[i + 2] - t.n[i]) * 0.707); t.c[i] *= f; t.c[i + 1] *= f; t.c[i + 2] *= f; } };
  const stoffe = [], bilder = [], stoff = (map, mehr = {}) => { if (map) bilder.push(map); const m = new THREE.MeshLambertMaterial({ ...(map ? { map } : {}), vertexColors: true, ...mehr }); stoffe.push(m); return m; };
  for (const [t, name, m, kraft] of [[hinten, 'schiefer', stoff(schieferHinten()), 1.4], [giebel, 'giebel', stoff(schieferGiebel()), 1], [band, 'band', stoff(schieferBand()), 1], [gaube, 'gaube', stoff(schieferGaube()), 1],
    [pfanne, 'dach', stoff(pfannen()), 1.4], [klinker, 'klinker', stoff(mauerwerk(8, 16, 71, 0.055)), 1], [block, 'block', stoff(mauerwerk(4, 8, 72, 0.10)), 1], [bild, 'bilder', stoff(bilderbogen()), 1], [K, 'teile', stoff(null), 1]]) {
    heller(t, kraft); const mesh = t.mesh(m); if (!mesh) continue;
    mesh.name = 'haus28_' + name; mesh.castShadow = mesh.receiveShadow = true; gruppe.add(mesh);
  }
  gruppe.userData.dispose = () => { for (const m of gruppe.children) m.geometry.dispose(); for (const m of stoffe) m.dispose(); for (const t of bilder) t.dispose(); };
  return { group: gruppe, obstacles: K.obstacles };
}
