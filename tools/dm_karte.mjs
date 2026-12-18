#!/usr/bin/env node
// Macht aus Geodaten (tools/nrw_fetch.py) eine Deathmatch-Karte: schreibt assets/nrw/<id>/dm.json.
//
//     python tools/nrw_fetch.py dm_wersch 50.901004 7.418264 --radius 400 --terrain 480 --near 340
//     mv assets/nrw/dm_wersch assets/nrw/wersch
//     node tools/dm_karte.mjs wersch --titel "Wersch" --grenze 330 --ort picturePoint:"Picture Point":207:-189 ...
//
// Startpunkte: auf einem 8-m-Raster die Stellen mit Abstand zu Stämmen und Häusern und ohne steilen Hang, davon
// 16 möglichst weit auseinander (immer der Punkt, der am weitesten von den schon gewählten weg ist).
// --ort id:Name:x:z  markanter Ort in Metern von der Kartenmitte (x nach Osten, z nach Süden).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const id = args[0];
if (!id || !/^[a-z0-9_-]{1,32}$/.test(id)) { console.error('Aufruf: node tools/dm_karte.mjs <id> [--titel T] [--grenze m] [--ort id:Name:x:z]…'); process.exit(1); }
const opt = { titel: id, grenze: 0, orte: {}, anzahl: 16, rand: 25 };
for (let i = 1; i < args.length; i++) {
  const a = args[i], v = args[i + 1];
  if (a === '--titel') { opt.titel = v; i++; }
  else if (a === '--grenze') { opt.grenze = +v; i++; }
  else if (a === '--anzahl') { opt.anzahl = +v; i++; }
  else if (a === '--rand') { opt.rand = +v; i++; }          // Startplätze so viele m vom Rand weg
  else if (a === '--ort') { const [k, name, x, z] = v.split(':'); opt.orte[k] = { name, x: +x, z: +z }; i++; }
}
const dir = join(ROOT, 'assets', 'nrw', id);             // Geodaten wie bei Much (assets/nrw/<id>/), dm.json kommt dazu
const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
const T = meta.terrain;
const bin = readFileSync(join(dir, T.file));
const q = new Uint16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2);
const n = T.n, half = T.half, step = T.step || 1;
const boden = (x, z) => {
  let gx = (x + half) / step, gz = (z + half) / step;
  gx = Math.max(0, Math.min(n - 1.001, gx)); gz = Math.max(0, Math.min(n - 1.001, gz));
  const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * n + ix;
  return T.hmin + T.scale * ((q[i] * (1 - fx) + q[i + 1] * fx) * (1 - fz) + (q[i + n] * (1 - fx) + q[i + n + 1] * fx) * fz);
};
const grenze = opt.grenze || half - 20;
let haeuser = [];
try { haeuser = JSON.parse(readFileSync(join(dir, meta.buildings || 'buildings.json'), 'utf8')).b || []; } catch { /* keine */ }
const grund = haeuser.map((b) => (b.g || [])[0]).filter((g) => g && g.length >= 6);
const nahHaus = (x, z, r) => grund.some((g) => {
  for (let i = 0; i < g.length; i += 2) if (Math.hypot(g[i] - x, g[i + 1] - z) < r) return true;
  return false;
});
const baeume = meta.trees || [];
const kandidaten = [];
for (let z = -grenze + opt.rand; z <= grenze - opt.rand; z += 8) for (let x = -grenze + opt.rand; x <= grenze - opt.rand; x += 8) {
  const hang = Math.hypot(boden(x + 3, z) - boden(x - 3, z), boden(x, z + 3) - boden(x, z - 3)) / 6;
  if (hang > 0.35) continue;
  if (baeume.some((t) => Math.hypot(t[0] - x, t[1] - z) < 7)) continue;
  if (nahHaus(x, z, 12)) continue;
  kandidaten.push([x, z]);
}
if (!kandidaten.length) { console.error('Keine freien Stellen gefunden'); process.exit(1); }
const wahl = [kandidaten[Math.floor(kandidaten.length / 2)]];
while (wahl.length < Math.min(opt.anzahl, kandidaten.length)) {
  let best = null, bd = -1;
  for (const k of kandidaten) {
    const d = Math.min(...wahl.map((w) => Math.hypot(w[0] - k[0], w[1] - k[1])));
    if (d > bd) { bd = d; best = k; }
  }
  wahl.push(best);
}
const spawns = wahl.map(([x, z]) => [x, +(boden(x, z) + 6).toFixed(1), z]);
const orte = {};
for (const [k, o] of Object.entries(opt.orte)) orte[k] = { ...o, y: +boden(o.x, o.z).toFixed(2) };
writeFileSync(join(dir, 'dm.json'), JSON.stringify({ titel: opt.titel, grenze, maxHoehe: 95, spawns, orte, wasser: [] }, null, 1));
console.log(`${id}: ${kandidaten.length} freie Stellen, ${spawns.length} Startpunkte, Grenze ±${grenze} m, ${grund.length} Häuser, ${baeume.length} Bäume`);
