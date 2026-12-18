#!/usr/bin/env node
// Platzhalter-Karte für das Deathmatch: ein hügeliger Wald mit Teich ("Schwimmbad") und Aussichtshügel
// ("Picture Point"), bis die echte Karte aus den Geodaten kommt.
//
//     node tools/dm_platzhalter.mjs
//
// Schreibt assets/dm/platzhalter/:
//   meta.json    im selben Aufbau wie tools/nrw_fetch.py (terrain, trees), damit die echte Karte später genauso
//                geladen wird: terrain = Höhenraster (Uint16, cm über hmin), trees = [x, z, Höhe, Kronenradius]
//   terrain.bin  Höhenraster, n × n Werte, Zeile für Zeile von z = -half bis +half
//   dm.json      was nur das Deathmatch braucht: Spielgrenze, Startpunkte, markante Orte, Wasserflächen
//
// Alles kommt aus einem festen Startwert: Server und Client lesen dieselben Dateien, jeder sieht denselben Wald.
// Der Server (server/src/dm/karte.ts) prüft mit Gelände und Stämmen, ob ein Schuss Deckung trifft.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'dm', 'platzhalter');

const HALF = 320;          // m: Raster von -320 … +320 (640 × 640 m)
const STEP = 2;            // m Rasterabstand
const N = HALF * 2 / STEP + 1;
const GRENZE = 290;        // m: Spielgrenze (Server hält alle innerhalb, dahinter nur Kulisse)
const SEED = 20261218;

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(SEED);

// ---------- Wertrauschen (glatt, mehrere Oktaven) ----------
const PERM = new Uint8Array(512);
{ const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const VAL = Float32Array.from({ length: 256 }, () => rnd() * 2 - 1);
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = fade(x - xi), fz = fade(z - zi);
  const h = (i, j) => VAL[PERM[(PERM[(xi + i) & 255] + zi + j) & 255]];
  const a = h(0, 0) + (h(1, 0) - h(0, 0)) * fx, b = h(0, 1) + (h(1, 1) - h(0, 1)) * fx;
  return a + (b - a) * fz;
}
function fbm(x, z, oct = 4) {
  let s = 0, amp = 1, f = 1, norm = 0;
  for (let o = 0; o < oct; o++) { s += vnoise(x * f + o * 17.3, z * f - o * 9.1) * amp; norm += amp; amp *= 0.5; f *= 2.03; }
  return s / norm;
}
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// ---------- markante Orte (Platzhalter, die echten Lagen kommen von Sven) ----------
const PICTURE = { x: 165, z: -140, gipfel: 38, platte: 14 };          // Aussichtshügel mit flacher Kuppe
const BAD = { x: -150, z: 115, w: 70, d: 46 };                        // Freibad: ebene Fläche mit Becken
const BECKEN = [{ x: -162, z: 112, w: 25, d: 12.5 }, { x: -128, z: 120, w: 12, d: 10 }];
const LICHTUNGEN = [                                                  // freie Plätze (Startpunkte, Kampfzonen)
  { x: 0, z: 0, r: 26 }, { x: -210, z: -170, r: 18 }, { x: 220, z: 150, r: 20 }, { x: -60, z: -215, r: 16 },
  { x: 90, z: 230, r: 16 }, { x: -250, z: 40, r: 15 }, { x: 250, z: -10, r: 15 }, { x: 40, z: -90, r: 13 },
  { x: -95, z: -40, r: 14 }, { x: 120, z: 60, r: 13 }, { x: -180, z: 230, r: 14 }, { x: 200, z: -240, r: 14 },
];

function baseHeight(x, z) {
  let h = fbm(x / 170, z / 170, 5) * 22 + fbm(x / 55, z / 55, 3) * 4;
  // Aussichtshügel: Kegel mit runder, flacher Kuppe
  const dp = Math.hypot(x - PICTURE.x, z - PICTURE.z);
  h += PICTURE.gipfel * (1 - smooth(PICTURE.platte, 120, dp));
  // Rand: sanft ansteigend, damit die Kulisse hinter der Grenze den Blick schließt
  const r = Math.max(Math.abs(x), Math.abs(z));
  h += smooth(GRENZE - 20, HALF, r) * 26;
  return h;
}
function height(x, z) {
  let h = baseHeight(x, z);
  // Freibad: ebene Fläche (auf die Höhe der Mitte gezogen), weicher Übergang zum Hang
  const bx = Math.abs(x - BAD.x) - BAD.w / 2, bz = Math.abs(z - BAD.z) - BAD.d / 2;
  const db = Math.hypot(Math.max(bx, 0), Math.max(bz, 0)) + Math.min(Math.max(bx, bz), 0);
  const flat = baseHeight(BAD.x, BAD.z);
  h += (flat - h) * (1 - smooth(0, 22, db));
  // Lichtungen leicht einebnen (Startpunkte sollen nicht am Steilhang liegen)
  for (const l of LICHTUNGEN) {
    const d = Math.hypot(x - l.x, z - l.z);
    if (d < l.r * 1.6) h += (baseHeight(l.x, l.z) - h) * 0.5 * (1 - smooth(l.r * 0.5, l.r * 1.6, d));
  }
  return h;
}

// ---------- Höhenraster ----------
const hgt = new Float32Array(N * N);
let hmin = Infinity, hmax = -Infinity;
for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
  const v = height(ix * STEP - HALF, iz * STEP - HALF);
  hgt[iz * N + ix] = v; hmin = Math.min(hmin, v); hmax = Math.max(hmax, v);
}
hmin = Math.floor(hmin * 100) / 100;
const SCALE = 0.01;
const q = new Uint16Array(N * N);
for (let i = 0; i < q.length; i++) q[i] = Math.max(0, Math.min(65535, Math.round((hgt[i] - hmin) / SCALE)));
const H = (x, z) => {                                         // wie nrw-level.js, mit Rasterabstand
  let gx = (x + HALF) / STEP, gz = (z + HALF) / STEP;
  gx = Math.max(0, Math.min(N - 1.001, gx)); gz = Math.max(0, Math.min(N - 1.001, gz));
  const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * N + ix;
  return hmin + SCALE * ((q[i] * (1 - fx) + q[i + 1] * fx) * (1 - fz) + (q[i + N] * (1 - fx) + q[i + N + 1] * fx) * fz);
};

// ---------- Bäume ----------
// Gitter mit Zufallsversatz (gleichmäßig, aber nicht in Reihen), Dichte aus Rauschen: dichter Wald, lichte Stellen,
// Nadelwald-Inseln. Freigehalten: Lichtungen, Freibad, Kuppe des Aussichtshügels.
function frei(x, z) {
  if (Math.hypot(x - PICTURE.x, z - PICTURE.z) < PICTURE.platte + 4) return true;
  if (Math.abs(x - BAD.x) < BAD.w / 2 + 6 && Math.abs(z - BAD.z) < BAD.d / 2 + 6) return true;
  for (const l of LICHTUNGEN) if (Math.hypot(x - l.x, z - l.z) < l.r) return true;
  return false;
}
const trees = [];
const CELL = 7.5;
for (let gz = -HALF + CELL / 2; gz < HALF; gz += CELL) for (let gx = -HALF + CELL / 2; gx < HALF; gx += CELL) {
  const x = gx + (rnd() - 0.5) * CELL * 0.85, z = gz + (rnd() - 0.5) * CELL * 0.85;
  if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4) continue;
  const dichte = 0.62 + fbm(x / 90 + 40, z / 90 - 13, 3) * 0.9;     // ~ 0 … 1
  if (rnd() > dichte || frei(x, z)) continue;
  const nadel = fbm(x / 140 - 70, z / 140 + 21, 2) > 0.12;
  const h = nadel ? 17 + rnd() * 13 : 13 + rnd() * 12;
  const krone = nadel ? h * (0.15 + rnd() * 0.06) : h * (0.27 + rnd() * 0.1);  // nrw-level: krone < 0.24·h = Nadelbaum
  trees.push([+x.toFixed(1), +z.toFixed(1), +h.toFixed(1), +krone.toFixed(1)]);
}

// ---------- Startpunkte ----------
// Auf den Lichtungen, gut über dem Boden. Der Server nimmt beim Wiedereinstieg den Punkt, der am weitesten von
// den Gegnern weg ist (mit etwas Zufall unter den besten).
const spawns = LICHTUNGEN.map((l) => [l.x, +(H(l.x, l.z) + 6).toFixed(1), l.z]);
spawns.push([PICTURE.x, +(H(PICTURE.x, PICTURE.z) + 8).toFixed(1), PICTURE.z]);
spawns.push([BAD.x, +(H(BAD.x, BAD.z) + 8).toFixed(1), BAD.z - BAD.d / 2 - 4]);

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'terrain.bin'), Buffer.from(q.buffer));
writeFileSync(join(OUT, 'meta.json'), JSON.stringify({
  name: 'platzhalter',
  terrain: { file: 'terrain.bin', n: N, half: HALF, step: STEP, hmin, scale: SCALE },
  trees,
  attribution: 'Platzhalter-Karte (erzeugt mit tools/dm_platzhalter.mjs)',
  fetched: '2026-12-18',
}));
writeFileSync(join(OUT, 'dm.json'), JSON.stringify({
  titel: 'Waldkarte (Platzhalter)',
  grenze: GRENZE,
  maxHoehe: 95,                                       // m über Grund: darüber hält der Server niemanden
  spawns,
  orte: {
    picturePoint: { name: 'Picture Point', x: PICTURE.x, z: PICTURE.z, y: +H(PICTURE.x, PICTURE.z).toFixed(2), r: PICTURE.platte },
    schwimmbad: { name: 'Freibad', x: BAD.x, z: BAD.z, y: +H(BAD.x, BAD.z).toFixed(2), w: BAD.w, d: BAD.d },
  },
  wasser: BECKEN.map((b) => ({ ...b, y: +(H(b.x, b.z) - 0.25).toFixed(2), art: 'becken' })),
}, null, 1));
console.log(`Platzhalter-Karte: ${N}×${N} Raster, Höhe ${hmin.toFixed(1)} … ${hmax.toFixed(1)} m, ${trees.length} Bäume, ` +
  `${spawns.length} Startpunkte → ${OUT}`);
