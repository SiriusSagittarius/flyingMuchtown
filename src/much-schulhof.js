/**
 * Schulhof der Gesamtschule Much, gegenüber von Schulstraße 16–20 (Sven, 21.12.2026, auf dem Luftbild eingezeichnet):
 * Hecken, jeweils 1 m hoch, und Treppen, die von der Straße (Norden, oben) hinunter Richtung Schule (Süden) führen.
 *
 * Hecken: 1-m-Zellen aus Svens Zeichnung, jede Zeile ist [z, x0, x1] = die belegten Zellen dieser Reihe in Spielkoordinaten
 * (x = Osten, z = Süden), die Höhe kommt aus dem Gelände. Treppen: im Luftbild (10 cm) ausgemessen, man sieht dort jede Stufe.
 *
 *   schulhofGelaende(D)   Gelände an den Treppenkanten eben (einmal, vor der Höhenfunktion)
 *   TREPPEN_LOECHER       unter den Stufen wird kein Gelände gezeichnet (bodenLoecher in nrw-boden.js)
 *   schulhofHoehe(x, z)   Laufhöhe auf den Treppen, sonst null
 *   buildSchulhof(H)      → { group, obstacles }, H(x, z) = Geländehöhe
 */
import * as THREE from 'three';
import { Kleinteile } from './much-kleinteile.js?v=3';
import { Teil } from './much-tankstelle.js?v=4';

const HECKEN = [
  [[173,-178,-176], [174,-178,-171], [175,-179,-169], [176,-175,-165], [177,-171,-165], [178,-169,-164], [179,-166,-164], [180,-166,-164], [181,-166,-164], [182,-166,-164], [183,-166,-164], [184,-166,-163], [185,-166,-163], [186,-165,-163], [187,-165,-162], [188,-164,-162], [189,-164,-162]],
  [[194,-211,-210], [195,-212,-209], [196,-212,-207], [196,-199,-193], [197,-211,-206], [197,-199,-191], [198,-209,-191], [199,-208,-198], [199,-194,-190], [200,-206,-199], [200,-193,-190]],
  [[167,-204,-202], [168,-204,-200], [169,-205,-198], [169,-196,-192], [170,-205,-191], [171,-206,-204], [171,-201,-188], [172,-206,-204], [172,-198,-195], [172,-193,-186], [173,-206,-204], [173,-192,-186], [174,-206,-205], [174,-189,-186], [175,-186,-186]],
  [[186,-173,-171], [187,-173,-171], [188,-173,-171], [189,-173,-171], [190,-173,-171], [191,-173,-171], [192,-174,-171], [193,-174,-172], [194,-175,-173]],
  [[185,-182,-179], [186,-182,-177], [187,-182,-177], [188,-180,-177]],
  [[203,-193,-192], [204,-193,-192], [205,-194,-192], [206,-194,-192]],
];

/** Stufenkanten als Anteil der Länge l: Gruppen [erste Kante (m), Auftritt (m), Anzahl] */
const stufen = (l, ...gruppen) => gruppen.flatMap(([von, tritt, n]) => Array.from({ length: n }, (_, i) => (von + i * tritt) / l));
/**
 * o, u = Kante oben und unten, Ecke für Ecke nebeneinander; y = Platz oben und unten; s = Stufenkanten zwischen o (0) und u (1), vor der ersten
 * liegt ein Streifen Platten auf Platzhöhe; farbe je Abschnitt; wange = so hoch steht die Mauer links und rechts über den Stufen;
 * lauf = Handläufe quer: 0 = erste Ecke, 1 = zweite, 1,5 = mitten im zweiten Abschnitt
 */
const TREPPEN = [
  // von der Straße zum Schulhof, zwei Läufe mit Absatz
  { o: [[-211.285, 167.36], [-205.485, 168.64]], u: [[-212.65, 173.51], [-206.85, 174.79]], y: [21.95, 19.63], s: stufen(6.3, [0.4, 0.355, 7], [3.815, 0.355, 8]), farbe: ['grau'], wange: [0.14, 0.3], lauf: [0.48] },
  { o: [[-184.56, 172.8], [-179.56, 173.8]], u: [[-185.14, 175.72], [-180.14, 176.72]], y: [20.98, 19.72], s: stufen(2.975, [0.35, 0.375, 8]), farbe: ['grau'], wange: [0.3, 0.14], lauf: [0.5] },
  // vom oberen zum unteren Hof, um die Ecke: ein Stück rot gepflastert, eins hell
  { o: [[-190.4, 198.5], [-179.85, 200.5], [-175.5, 195.75]], u: [[-190.75, 200.4], [-179.2, 202.55], [-174, 196.6]], y: [19.82, 19.18], s: stufen(1, [0.2, 0.8 / 3, 4]), farbe: ['rot', 'hell'], wange: [0.05, 0.05], lauf: [0.51, 1, 1.45] },
  { o: [[-215.15, 203.7], [-216.1, 208.9]], u: [[-213.43, 204.02], [-214.38, 209.22]], y: [19.85, 19.07], s: stufen(1.75, [0.3, 0.3625, 5]), farbe: ['hell'], wange: [0.08, 0.08], lauf: [0.46] },
];
const BELAG = { grau: ['#c6c3ba', '#9f9c94'], hell: ['#d0ccc2', '#a7a39a'], rot: ['#c4a093', '#9c7c70'] };      // Auftritt, Stirn
const LIPPE = 0.03, WANGE = 0.25;              // Plattenstreifen über dem Platz, Dicke der Mauern

const auftritt = (T) => Math.min(...T.s.slice(1).map((s, i) => s - T.s[i])), steigung = (T) => (T.y[0] - T.y[1]) / T.s.length;
/** Linie über die Stufenkanten als [Lage 0…1, Höhe]: gerade am Lauf entlang, am Absatz eben, hinter der letzten Stufe auf den Platz */
const kantenlinie = (T) => {
  const a = auftritt(T), h = steigung(T), L = [[0, T.y[0]], [T.s[0], T.y[0]]];
  T.s.slice(1).forEach((s, i) => { if (s - T.s[i] > 1.5 * a) L.push([T.s[i] + a, T.y[0] - (i + 1) * h], [s, T.y[0] - (i + 1) * h]); });
  return [...L, [1 + a, T.y[1]]];
};
const hoeheAuf = (L, t) => {
  let i = 1;
  while (i < L.length - 1 && t > L[i][0]) i++;
  const [a, ya] = L[i - 1], [b, yb] = L[i];
  return ya + (yb - ya) * Math.max(0, Math.min(1, (t - a) / (b - a)));
};
/** Stelle auf der Treppe: q quer (0 = erste Ecke, 1 = zweite …), t von oben (0) nach unten (1) */
const stelle = (T, q, t) => {
  const i = Math.min(T.o.length - 2, Math.max(0, Math.floor(q))), f = q - i, k = (r, n) => r[i][n] + (r[i + 1][n] - r[i][n]) * f;
  return [0, 1].map((n) => k(T.o, n) + (k(T.u, n) - k(T.o, n)) * t);
};
/** Abschnitte der Treppen: Ecken oben links, oben rechts, unten rechts, unten links und je Kante [nx, nz, d], n·p − d = Abstand nach innen */
const ABSCHNITTE = TREPPEN.flatMap((T) => T.farbe.map((_, i) => {
  const r = [T.o[i], T.o[i + 1], T.u[i + 1], T.u[i]], mx = (r[0][0] + r[2][0]) / 2, mz = (r[0][1] + r[2][1]) / 2;
  const kanten = r.map((a, k) => {
    const b = r[(k + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l], um = Math.sign((mx - a[0]) * n[0] + (mz - a[1]) * n[1]);
    return [n[0] * um, n[1] * um, (a[0] * n[0] + a[1] * n[1]) * um];
  });
  return { T, i, r, kanten, linie: kantenlinie(T), a: auftritt(T) };
}));
const RAND = { x0: -217, x1: -173.9, z0: 167, z1: 209.4 };                     // darin liegen alle Treppen

// Unter den Stufen: oben ab der Mitte des Plattenstreifens, unten bis unter die letzte Stufe, seitlich bis in die Mauern
export const TREPPEN_LOECHER = ABSCHNITTE.map(({ T, i, r }) => ({
  r, luft: [T.s[0] * 0.5 * Math.hypot(r[3][0] - r[0][0], r[3][1] - r[0][1]), i + 2 < T.o.length ? -0.01 : -0.12, 0.06, i ? -0.01 : -0.12],
}));

export function schulhofHoehe(x, z) {
  if (x < RAND.x0 || x > RAND.x1 || z < RAND.z0 || z > RAND.z1) return null;
  for (const { kanten, linie, a } of ABSCHNITTE) {
    const [oben, rechts, unten, links] = kanten.map(([nx, nz, d]) => nx * x + nz * z - d);
    if (oben >= 0 && unten >= 0 && rechts >= 0 && links >= 0) return hoeheAuf(linie, oben / (oben + unten) + a / 2);      // mitten auf jeder Stufe genau ihre Höhe
  }
  return null;
}

export function schulhofGelaende(D) {
  const { x0, z0, nx, scale, hmin } = D.meta.terrain, q = D.q;
  for (const { T, i, r, kanten, linie } of ABSCHNITTE) {
    const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
    for (let z = Math.floor(Math.min(...zs)) - 1; z <= Math.max(...zs) + 1.5; z++) for (let x = Math.floor(Math.min(...xs)) - 1; x <= Math.max(...xs) + 1.5; x++) {
      const [oben, rechts, unten, links] = kanten.map(([a, b, d]) => a * x + b * z - d), k = (z - z0) * nx + x - x0, seite = Math.min(rechts, links);
      if (oben < -1.1 || unten < -1.1 || seite < -1.5) continue;
      const alt = hmin + scale * q[k], l = oben + unten;
      let y = alt;
      // unter der Treppe und auf dem Platz davor so, dass das Gelände an beiden Kanten auf Platzhöhe ankommt (1,42 = Diagonale im Höhenraster)
      if (seite > (Math.min(oben, unten) < 0.35 ? -1.1 : -0.3)) {
        const rand = Math.min(1.42, l / 2 - 0.35);
        y = T.y[0] + (T.y[1] - T.y[0]) * Math.max(0, Math.min(1, (oben - rand) / (l - 2 * rand))) ** 1.5;
      }
      // an den Mauern links und rechts nicht höher als ihre Oberkante
      for (const [weit, wange, aussen] of [[links, T.wange[0], i === 0], [rechts, T.wange[1], i + 2 === T.o.length]])
        if (aussen && Math.abs(weit) < 1.5) y = Math.min(y, hoeheAuf(linie, oben / l) + wange - 0.06);
      if (y !== alt && Math.abs(alt - y) < 0.7) q[k] = Math.round((y - hmin) / scale);
    }
  }
}

/** Eine Treppe: Stufen, Mauern an den Seiten, Handläufe */
function treppeBauen(K, T, H) {
  const n = T.s.length, h = steigung(T), t = [0, ...T.s], ecken = T.o.length - 1, linie = kantenlinie(T), LAUF = new THREE.Color('#3f4347'), MAUER = new THREE.Color('#c9c5bb');
  const P = (q, m, y) => { const [x, z] = stelle(T, q, m); return [x, y, z]; };
  for (let j = 0; j < ecken; j++) {
    const [auf, stirn] = BELAG[T.farbe[j]].map((c) => new THREE.Color(c)), a = T.o[j], b = T.o[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const um = Math.sign((T.u[j][0] - a[0]) * (a[1] - b[1]) + (T.u[j][1] - a[1]) * (b[0] - a[0])), ab = [(a[1] - b[1]) / l * um, 0, (b[0] - a[0]) / l * um];      // waagerecht die Treppe hinunter
    K.quad(P(j, 0, T.y[0] - 0.2), P(j + 1, 0, T.y[0] - 0.2), P(j + 1, 0, T.y[0] + LIPPE), P(j, 0, T.y[0] + LIPPE), [-ab[0], 0, -ab[2]], stirn);
    for (let i = 0; i < n; i++) {
      const y = T.y[0] - i * h + (i ? 0 : LIPPE), unten = T.y[0] - (i + 1) * h - (i === n - 1 ? 0.3 : 0), ton = 0.95 + ((i * 3 + j) % 4) * 0.025;
      K.quad(P(j, t[i], y), P(j + 1, t[i], y), P(j + 1, t[i + 1], y), P(j, t[i + 1], y), [0, 1, 0], auf.clone().multiplyScalar(ton));
      K.quad(P(j, t[i + 1], unten), P(j + 1, t[i + 1], unten), P(j + 1, t[i + 1], y), P(j, t[i + 1], y), ab, stirn.clone().multiplyScalar(ton));
    }
  }
  const ende = [1.0, T.y[1] + h];                                               // vordere Kante der letzten Stufe
  const L = [...linie.slice(0, -1), ende];
  T.wange.forEach((hoch, seite) => {
    const q = seite ? ecken : 0, A = stelle(T, q, 0), B = stelle(T, q, 1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), [mx, mz] = stelle(T, ecken / 2, 0.5);
    let nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l;
    if ((mx - A[0]) * nx + (mz - A[1]) * nz > 0) { nx = -nx; nz = -nz; }        // von der Treppe weg
    const W = (m, d, y) => { const [x, z] = stelle(T, q, m); return [x + nx * d, y, z + nz * d]; };
    const zug = [...L, [1 + 0.14 / l, ende[1]]], fuss = (m, y) => Math.min(y - hoch - h - 0.3, H(W(m, WANGE, 0)[0], W(m, WANGE, 0)[2]) - 0.3);
    for (let i = 0; i + 1 < zug.length; i++) {
      const [ma, a] = zug[i], [mb, b] = zug[i + 1], ya = a + hoch, yb = b + hoch, fa = fuss(ma, ya), fb = fuss(mb, yb);
      K.quad(W(ma, 0, ya), W(mb, 0, yb), W(mb, WANGE, yb), W(ma, WANGE, ya), [0, 1, 0], MAUER);
      K.quad(W(ma, 0, fa), W(mb, 0, fb), W(mb, 0, yb), W(ma, 0, ya), [-nx, 0, -nz], MAUER);
      K.quad(W(ma, WANGE, fa), W(mb, WANGE, fb), W(mb, WANGE, yb), W(ma, WANGE, ya), [nx, 0, nz], MAUER);
      const tx = (B[0] - A[0]) / l, tz = (B[1] - A[1]) / l;
      if (!i) K.quad(W(ma, 0, fa), W(ma, WANGE, fa), W(ma, WANGE, ya), W(ma, 0, ya), [-tx, 0, -tz], MAUER);
      if (i === zug.length - 2) K.quad(W(mb, 0, fb), W(mb, WANGE, fb), W(mb, WANGE, yb), W(mb, 0, yb), [tx, 0, tz], MAUER);
    }
  });
  for (const q of T.lauf) {
    const A = stelle(T, q, 0), B = stelle(T, q, 1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), zug = [...L, [1 + 0.3 / l, ende[1]]].map(([m, y]) => P(q, m, y + 0.9));
    K.zug(zug, 0.021, LAUF);
    K.zug(zug.slice(1, -1).map(([x, y, z]) => [x, y - 0.42, z]), 0.014, LAUF);
    for (const [m, y] of L.slice(1)) K.stange(P(q, m, y - h - 0.05), P(q, m, y + 0.9), 0.02, LAUF);
    K.stange(P(q, 1 + 0.3 / l, T.y[1] - 0.1), P(q, 1 + 0.3 / l, ende[1] + 0.9), 0.02, LAUF);
    K.stange(P(q, 0, T.y[0] - 0.1), P(q, 0, T.y[0] + 0.9), 0.02, LAUF);
  }
}

const HECKE_H = 1.0;          // Sven: die Hecken sind 1 m hoch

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
  const laub = new Teil(), beton = new Kleinteile(H), obstacles = [];
  const GRUEN = new THREE.Color('#44703c');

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

  for (const T of TREPPEN) treppeBauen(beton, T, H);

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
