import * as fs from 'fs';
import * as path from 'path';

/**
 * Deathmatch-Karte auf dem Server: Gelände und Baumstämme, damit der Server selbst entscheidet, ob ein Schuss trifft
 * oder an Deckung hängen bleibt. Die Dateien sind dieselben, die der Client lädt (assets/dm/<karte>/):
 *   meta.json    terrain { file, n, half, step, hmin, scale } und trees [x, z, Höhe, Kronenradius] wie bei
 *                tools/nrw_fetch.py, damit die echte Karte aus den Geodaten genauso funktioniert
 *   terrain.bin  Höhen als Uint16 (Zeile für Zeile, z von -half bis +half)
 *   dm.json      Spielgrenze, Startpunkte, markante Orte (tools/dm_karte.mjs, Platzhalter: tools/dm_platzhalter.mjs)
 *   buildings.json  Gebäude (optional), ihr Grundriss hält Schüsse auf
 *
 * Ordner: Umgebungsvariable DM_DATEN, sonst ../assets/dm vom Server-Ordner aus (Aufbau des Repos). Auf dem Spielserver
 * zeigt DM_DATEN auf die Kopie der Spieldateien.
 *
 * Deckung: Gelände und Stämme halten Schüsse auf, Laub nicht. Ein Stamm ist ein senkrechter Zylinder bis zum
 * Kronenansatz (Radius wie im Bild, siehe STAMM_R).
 */
/** So dick, wie man den Stamm im Spiel sieht (h Höhe, r Kronenradius); gleiche Rechnung wie stammDicke in src/nrw-level.js. */
export const STAMM_R = (h: number, r: number) => (r < 0.24 * h ? 0.022 * h : 0.052 * h * Math.min(1.25, r / (0.24 * h)));
export const STAMM_H = (h: number) => h * 0.6;

export type Vec = { x: number; y: number; z: number };
export type Ort = { name: string; x: number; y: number; z: number; [k: string]: unknown };

export interface DmKarte {
  id: string;
  titel: string;
  grenze: number;
  maxHoehe: number;
  spawns: Vec[];
  orte: Record<string, Ort>;
  /** Geländehöhe (m) an x, z. */
  boden(x: number, z: number): number;
  /**
   * Erster Treffer eines Strahls an Gelände oder Stamm: Abstand in m oder Infinity.
   * o Startpunkt, d Richtung (normiert), maxT höchstens so weit.
   */
  deckung(o: Vec, d: Vec, maxT: number): number;
}

const CELL = 16;                                   // m: Raster für die Stämme (Strahlen laufen Zelle für Zelle)

export function ordnerDaten(): string {
  return process.env.DM_DATEN || path.resolve(__dirname, '..', '..', '..', 'assets', 'nrw');   // Karten liegen jetzt bei den NRW-Daten (assets/nrw/<karte>)
}

export function ladeKarte(id: string): DmKarte {
  if (!/^[a-z0-9_-]{1,32}$/.test(id)) throw new Error(`Ungültige Karte: ${id}`);
  const dir = path.join(ordnerDaten(), id);
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const dm = JSON.parse(fs.readFileSync(path.join(dir, 'dm.json'), 'utf8'));
  const buf = fs.readFileSync(path.join(dir, meta.terrain.file));
  const q = new Uint16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2);
  const T = meta.terrain;
  const n: number = T.n, half: number = T.half, step: number = T.step || 1, hmin: number = T.hmin, sc: number = T.scale;

  const boden = (x: number, z: number) => {
    let gx = (x + half) / step, gz = (z + half) / step;
    gx = gx < 0 ? 0 : gx > n - 1.001 ? n - 1.001 : gx;
    gz = gz < 0 ? 0 : gz > n - 1.001 ? n - 1.001 : gz;
    const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * n + ix;
    return hmin + sc * ((q[i] * (1 - fx) + q[i + 1] * fx) * (1 - fz) + (q[i + n] * (1 - fx) + q[i + n + 1] * fx) * fz);
  };

  // Stämme in Zellen sortieren: [x, z, Radius, Oberkante]
  const cols = Math.ceil((half * 2) / CELL);
  const zellen: number[][] = Array.from({ length: cols * cols }, () => []);
  const zelle = (x: number, z: number) => {
    const cx = Math.floor((x + half) / CELL), cz = Math.floor((z + half) / CELL);
    return cx < 0 || cz < 0 || cx >= cols || cz >= cols ? -1 : cz * cols + cx;
  };
  for (const t of meta.trees || []) {
    const [x, z, h, r] = t as number[];
    const k = zelle(x, z);
    if (k >= 0) zellen[k].push(x, z, STAMM_R(h, r), boden(x, z) + STAMM_H(h));
  }

  /** Strahl gegen die Stämme einer Zelle: kleinster Abstand oder Infinity. */
  function staemme(k: number, o: Vec, d: Vec, maxT: number): number {
    const L = zellen[k];
    let best = Infinity;
    const a = d.x * d.x + d.z * d.z;
    if (a < 1e-9) return best;                     // senkrechter Strahl: Stämme vernachlässigen
    for (let i = 0; i < L.length; i += 4) {
      const ox = o.x - L[i], oz = o.z - L[i + 1], r = L[i + 2];
      const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r;
      const disc = b * b - a * c;
      if (disc < 0) continue;
      let t = (-b - Math.sqrt(disc)) / a;
      if (t < 0) t = c < 0 ? 0 : -1;               // Start im Stamm: sofort Deckung
      if (t < 0 || t > maxT || t >= best) continue;
      const y = o.y + d.y * t;
      if (y <= L[i + 3] && y >= boden(L[i], L[i + 1]) - 0.5) best = t;
    }
    return best;
  }

  function deckung(o: Vec, d: Vec, maxT: number): number {
    // Gelände: in 1,5-m-Schritten abtasten, beim ersten Schritt unter dem Boden genauer nachsehen
    let tBoden = Infinity;
    const st = 1.5;
    let prevT = 0, prevAbove = o.y - boden(o.x, o.z);
    if (prevAbove < 0) tBoden = 0;
    else for (let t = st; t <= maxT + st; t += st) {
      const tt = Math.min(t, maxT);
      const above = o.y + d.y * tt - boden(o.x + d.x * tt, o.z + d.z * tt);
      if (above < 0) { tBoden = prevT + (tt - prevT) * (prevAbove / (prevAbove - above)); break; }
      prevT = tt; prevAbove = above;
      if (tt >= maxT) break;
    }
    // Stämme: Zellen entlang des Strahls (2D-Schritte in halber Zellgröße, Nachbarzellen mit)
    let tStamm = Infinity;
    const lim = Math.min(maxT, tBoden);
    const flach = Math.hypot(d.x, d.z);
    const besucht = new Set<number>();
    const schritte = flach < 1e-6 ? 0 : Math.ceil((lim * flach) / (CELL / 2));
    for (let s = 0; s <= schritte; s++) {
      const t = flach < 1e-6 ? 0 : Math.min(lim, (s * CELL) / 2 / flach);
      const px = o.x + d.x * t, pz = o.z + d.z * t;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const k = zelle(px + dx * CELL, pz + dz * CELL);
        if (k < 0 || besucht.has(k)) continue;
        besucht.add(k);
        const t2 = staemme(k, o, d, lim);
        if (t2 < tStamm) tStamm = t2;
      }
      if (tStamm < t) break;                       // nähere Treffer kommen nicht mehr
    }
    return Math.min(tBoden, tStamm);
  }

  // Gebäude (buildings.json von tools/nrw_fetch.py): Grundriss als Prisma bis zur höchsten Dachkante
  let haeuser: any[] = [];
  if (meta.buildings) {
    try { haeuser = JSON.parse(fs.readFileSync(path.join(dir, meta.buildings), 'utf8')).b || []; } catch { haeuser = []; }
  }
  const haus = grundrissDeckung(haeuser, half);
  const deckungAlles = (o: Vec, d: Vec, maxT: number) => {
    const t = deckung(o, d, maxT);
    return Math.min(t, haus(o, d, Math.min(maxT, t)));
  };

  const v = (a: number[]): Vec => ({ x: a[0], y: a[1], z: a[2] });
  return {
    id,
    titel: String(dm.titel || id),
    grenze: Number(dm.grenze) || half - 20,
    maxHoehe: Number(dm.maxHoehe) || 100,
    spawns: (dm.spawns || []).map(v),
    orte: dm.orte || {},
    boden,
    deckung: deckungAlles,
  };
}

type Grund = { g: number[]; x0: number; x1: number; z0: number; z1: number; y0: number; top: number };

/** Strahl gegen Gebäude-Prismen (gleiche Rechnung wie grundrissPruefung in src/dm/welt.js). */
function grundrissDeckung(liste: any[], half: number): (o: Vec, d: Vec, maxT: number) => number {
  const grund: Grund[] = [];
  for (const b of liste) {
    const g: number[] | undefined = (b.g || [])[0];
    if (!g || g.length < 6) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); z0 = Math.min(z0, g[i + 1]); z1 = Math.max(z1, g[i + 1]); }
    grund.push({ g, x0, x1, z0, z1, y0: Number(b.y0) || 0, top: Number(b.y1) || 0 });
  }
  if (!grund.length) return () => Infinity;
  const CB = 24, nc = Math.ceil((half * 2) / CB);
  const zellen = new Map<number, number[]>();
  grund.forEach((b, i) => {
    for (let cz = Math.floor((b.z0 + half) / CB); cz <= Math.floor((b.z1 + half) / CB); cz++)
      for (let cx = Math.floor((b.x0 + half) / CB); cx <= Math.floor((b.x1 + half) / CB); cx++) {
        const k = cz * nc + cx;
        if (!zellen.has(k)) zellen.set(k, []);
        zellen.get(k)!.push(i);
      }
  });
  const innen = (g: number[], x: number, z: number) => {
    let c = false;
    for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) {
      const xi = g[i], zi = g[i + 1], xj = g[j], zj = g[j + 1];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  const prisma = (b: Grund, o: Vec, d: Vec, maxT: number) => {
    let best = Infinity;
    if (innen(b.g, o.x, o.z) && o.y <= b.top && o.y >= b.y0 - 1) return 0;
    const g = b.g;
    for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) {
      const ex = g[i] - g[j], ez = g[i + 1] - g[j + 1];
      const den = d.x * ez - d.z * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = g[j] - o.x, wz = g[j + 1] - o.z;
      const t = (wx * ez - wz * ex) / den, s = (wx * d.z - wz * d.x) / den;
      if (t < 0 || t > maxT || t >= best || s < 0 || s > 1) continue;
      const y = o.y + d.y * t;
      if (y <= b.top && y >= b.y0 - 1) best = t;
    }
    if (d.y < -1e-6 && o.y > b.top) {
      const t = (b.top - o.y) / d.y;
      if (t <= maxT && t < best && innen(g, o.x + d.x * t, o.z + d.z * t)) best = t;
    }
    return best;
  };
  return (o, d, maxT) => {
    if (!(maxT > 0)) return Infinity;
    let best = Infinity;
    const fl = Math.hypot(d.x, d.z), seen = new Set<number>(), done = new Set<number>();
    const n2 = fl < 1e-6 ? 0 : Math.ceil((maxT * fl) / (CB / 2));
    for (let s = 0; s <= n2; s++) {
      const t = fl < 1e-6 ? 0 : Math.min(maxT, (s * CB) / 2 / fl);
      const cx0 = Math.floor((o.x + d.x * t + half) / CB), cz0 = Math.floor((o.z + d.z * t + half) / CB);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const cx = cx0 + dx, cz = cz0 + dz;
        if (cx < 0 || cz < 0 || cx >= nc || cz >= nc) continue;
        const k = cz * nc + cx;
        if (seen.has(k)) continue;
        seen.add(k);
        for (const i of zellen.get(k) || []) {
          if (done.has(i)) continue;
          done.add(i);
          const tt = prisma(grund[i], o, d, Math.min(maxT, best));
          if (tt < best) best = tt;
        }
      }
      if (best < t) break;
    }
    return best;
  };
}
