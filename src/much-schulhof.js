/**
 * Schulhof der Gesamtschule Much, gegenüber von Schulstraße 16–20 (Sven, 21.12.2026, auf dem Luftbild eingezeichnet):
 * Hecken, jeweils 1 m hoch, und Treppen, die von der Straße (Norden, oben) hinunter Richtung Schule (Süden) führen.
 *
 * Die Lage steht als 1-m-Zellen: jede Zeile ist [z, x0, x1] = die belegten Zellen dieser Reihe in Spielkoordinaten
 * (x = Osten, z = Süden). Die Höhen holt sich alles aus dem Gelände, die Stufen sind 17 cm hoch.
 *
 * buildSchulhof(H) → { group, obstacles }, H(x, z) = Geländehöhe.
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=3';

const HECKEN = [
  [[173,-178,-176], [174,-178,-171], [175,-179,-169], [176,-175,-165], [177,-171,-165], [178,-169,-164], [179,-166,-164], [180,-166,-164], [181,-166,-164], [182,-166,-164], [183,-166,-164], [184,-166,-163], [185,-166,-163], [186,-165,-163], [187,-165,-162], [188,-164,-162], [189,-164,-162]],
  [[194,-211,-210], [195,-212,-209], [196,-212,-207], [196,-199,-193], [197,-211,-206], [197,-199,-191], [198,-209,-191], [199,-208,-198], [199,-194,-190], [200,-206,-199], [200,-193,-190]],
  [[167,-204,-202], [168,-204,-200], [169,-205,-198], [169,-196,-192], [170,-205,-191], [171,-206,-204], [171,-201,-188], [172,-206,-204], [172,-198,-195], [172,-193,-186], [173,-206,-204], [173,-192,-186], [174,-206,-205], [174,-189,-186], [175,-186,-186]],
  [[186,-173,-171], [187,-173,-171], [188,-173,-171], [189,-173,-171], [190,-173,-171], [191,-173,-171], [192,-174,-171], [193,-174,-172], [194,-175,-173]],
  [[185,-182,-179], [186,-182,-177], [187,-182,-177], [188,-180,-177]],
  [[203,-193,-192], [204,-193,-192], [205,-194,-192], [206,-194,-192]],
];

const TREPPEN = [
  [[162,-216,-212], [163,-216,-206], [164,-216,-204], [165,-216,-204], [166,-216,-203], [167,-217,-203], [168,-217,-204], [169,-218,-204], [170,-217,-205], [171,-216,-205], [172,-215,-206], [173,-214,-207], [174,-213,-208], [175,-212,-209], [176,-211,-209]],
  [[193,-173,-171], [194,-175,-171], [195,-192,-188], [195,-175,-171], [196,-192,-187], [196,-175,-172], [197,-191,-186], [197,-176,-172], [198,-191,-180], [198,-177,-172], [199,-190,-172], [200,-188,-172], [201,-186,-173], [202,-183,-175]],
  [[171,-186,-180], [172,-186,-179], [173,-185,-178], [174,-186,-178], [175,-186,-178], [176,-185,-179]],
  [[201,-216,-215], [202,-217,-215], [203,-217,-212], [204,-217,-212], [205,-218,-212], [206,-219,-213], [207,-218,-213], [208,-217,-213], [209,-215,-213]],
];

const HECKE_H = 1.0;          // Sven: die Hecken sind 1 m hoch
const STUFE = 0.17;           // Höhe einer Treppenstufe

// Vordach der Pausenhalle an der Nordseite der Schule (LoD2 DENW46AL20000mF8, Svens Fotos 21./22.12.): im LoD2 ein
// geschlossener Block bis zum Boden. fixSchulVordach in nrw-level.js lässt davon nur das Dach und vier helle Stützen
// (stuetzen = Abstand ab der Westecke entlang der Vorderkante), hier kommen die breite dunkle Blende vorn und die
// Untersicht dazu. vorn = Vorderkante West → Ost, hinten = Ecken an der Schulwand von Ost nach West, dach = Dachhöhe.
export const VORDACH_SCHULE = {
  vorn: [[-204.9, 214.1], [-179.2, 219.9]],
  hinten: [[-181.1, 228.3], [-186.9, 227.1], [-186.4, 224.7], [-200.6, 221.7], [-201.1, 224.0], [-206.9, 222.8]],
  dach: 23.17, blende: 1.9, stuetzen: [0.35, 8.78, 17.57, 26.0],
};

export function buildSchulhof(H) {
  const laub = new Teil(), beton = new Teil(), obstacles = [];
  const GRUEN = new THREE.Color('#44703c'), BETON = new THREE.Color('#c2c0b8');

  // ---------- Hecken: je Zeile ein Kasten, 1 m tief, auf dem Gelände ----------
  for (const teil of HECKEN) {
    for (const [z, x0, x1] of teil) {
      const len = x1 - x0 + 1, cx = x0 + len / 2, cz = z + 0.5;
      let g = Infinity;
      for (let x = x0; x <= x1 + 1; x++) g = Math.min(g, H(x, cz));
      laub.box(cx, g - 0.2, cz, len, HECKE_H + 0.2, 1.0, 1, 0, GRUEN);
      obstacles.push({ minX: x0, maxX: x1 + 1, minZ: z, maxZ: z + 1, minY: g - 1, maxY: g + HECKE_H, top: HECKE_H });
    }
  }

  // ---------- Treppen: je Spalte von Norden (oben) nach Süden (unten) in Stufen ----------
  for (const teil of TREPPEN) {
    const spalten = new Map();                                   // x → [erste Reihe, letzte Reihe]
    for (const [z, x0, x1] of teil) {
      for (let x = x0; x <= x1; x++) {
        const s = spalten.get(x);
        if (!s) spalten.set(x, [z, z]);
        else { s[0] = Math.min(s[0], z); s[1] = Math.max(s[1], z); }
      }
    }
    for (const [x, [z0, z1]] of spalten) {
      const oben = H(x + 0.5, z0), unten = H(x + 0.5, z1 + 1), tief = oben - unten;
      const n = Math.max(1, Math.round(Math.abs(tief) / STUFE));
      for (let z = z0; z <= z1; z++) {
        const k = Math.min(n - 1, Math.floor((z - z0) / (z1 - z0 + 1) * n));
        const y = oben - tief * (n > 1 ? k / (n - 1) : 0);        // Höhe dieser Stufe
        const boden = Math.min(H(x + 0.5, z), H(x + 0.5, z + 1), y) - 0.6;
        beton.box(x + 0.5, boden, z + 0.5, 1, Math.max(0.05, y - boden), 1, 1, 0, BETON);
      }
    }
  }

  // ---------- Vordach der Pausenhalle: breite dunkle Blende vorn, heller Streifen darunter, Untersicht ----------
  {
    const { vorn: [W, O], hinten, dach, blende } = VORDACH_SCHULE;
    const l = Math.hypot(O[0] - W[0], O[1] - W[1]), tx = (O[0] - W[0]) / l, tz = (O[1] - W[1]) / l;
    const ix = -tz, iz = tx;                                     // von der Vorderkante nach innen (Süden)
    const BLENDE = new THREE.Color('#56595e'), HELL = new THREE.Color('#cfcec9'), UNTER = new THREE.Color('#b9b9b4');
    const mx = (W[0] + O[0]) / 2, mz = (W[1] + O[1]) / 2;
    beton.box(mx + ix * 0.15, dach - blende, mz + iz * 0.15, l + 0.06, blende + 0.05, 0.3, tx, tz, BLENDE);
    beton.box(mx + ix * 0.16, dach - blende - 0.04, mz + iz * 0.16, l + 0.02, 0.04, 0.32, tx, tz, HELL);
    // Untersicht: Fächer von der Mitte der Vorderkante zu den Ecken an der Schulwand (alle von dort aus sichtbar)
    const yU = dach - 0.35, ring = [O, ...hinten, W], P = (p) => [p[0], yU, p[1]];
    for (let i = 0; i + 1 < ring.length; i++) beton.tri(P([mx, mz]), P(ring[i]), P(ring[i + 1]), [0, -1, 0], UNTER);
    // Hindernisse: Blende und Dachplatte (die Stützen kommen über ihren Grundriss aus nrw-level.js)
    const hindernis = (pts, y0, y1) => {
      const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
      obstacles.push({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs),
        minY: y0, maxY: y1, top: y1 - y0, poly: pts.flat() });
    };
    hindernis([W, O, [O[0] + ix * 0.3, O[1] + iz * 0.3], [W[0] + ix * 0.3, W[1] + iz * 0.3]], dach - blende, dach + 0.05);
    hindernis([W, O, ...hinten], yU, dach + 0.05);
  }

  const group = new THREE.Group();
  group.name = 'muchSchulhof';
  const mats = [new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.MeshLambertMaterial({ vertexColors: true })];
  [laub.mesh(mats[0]), beton.mesh(mats[1])].forEach((m) => { if (m) { m.castShadow = true; m.receiveShadow = true; group.add(m); } });
  group.userData.dispose = () => {
    for (const m of group.children) m.geometry.dispose();
    for (const m of mats) m.dispose();
  };
  return { group, obstacles };
}
