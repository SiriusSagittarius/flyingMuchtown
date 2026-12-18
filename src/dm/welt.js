// Deathmatch-Karte im Browser: Gelände, Wald, Freibad, Aussichtspunkt, Spielgrenze.
//
// Die Dateien liegen in assets/dm/<karte>/ und sind dieselben, die der Server liest (server/src/dm/karte.ts):
//   meta.json   terrain { file, n, half, step, hmin, scale } und trees [x, z, Höhe, Kronenradius] wie bei der
//               Much-Karte (tools/nrw_fetch.py), dop.near optional als Luftbild auf dem Gelände
//   terrain.bin Höhen als Uint16
//   dm.json     Spielgrenze, Startpunkte, markante Orte, Wasserflächen (tools/dm_platzhalter.mjs)
//
// Wald für Handys: Alle Bäume stehen als einfache Formen (Stamm, Kugel- oder Kegelkrone) in drei InstancedMeshes,
// drei Zeichenaufrufe für den ganzen Wald. Nur der Ring um die Kamera (NAH Meter) bekommt die schönen Baummodelle
// (tree-pack.js), der Ring wird beim Fliegen alle paar Meter neu belegt. Ein kleiner Zusatz im Shader blendet
// in den einfachen Formen genau die Bäume aus, die nah sind, und in den Modellen genau die, die weit sind,
// so steht nie beides an einer Stelle. Den Rest verschluckt der Nebel.
//
// Deckung wie auf dem Server: Stämme (senkrechter Zylinder bis zum Kronenansatz) und Gelände halten Schüsse auf.
// Hier nur für die Leuchtspuren und dafür, dass man nicht durch Stämme fliegt; ob getroffen wurde, sagt der Server.
import * as THREE from 'three';
import { loadCTreePack } from '../tree-pack.js?v=1';

export const STAMM_R = (h) => 0.28 + h * 0.012;      // gleiche Formeln wie server/src/dm/karte.ts
export const STAMM_H = (h) => h * 0.6;
const CELL = 16;

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shader-Zusatz: Instanzen nah (nah = true) oder weit vom Kamerapunkt ausblenden. */
function nahWeit(mat, U, nah) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCam = U.uCam; sh.uniforms.uNah = U.uNah;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCam;\nuniform float uNah;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec3 dmIp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        if ((distance(dmIp.xz, uCam.xz) < uNah) == ${nah ? 'true' : 'false'}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`);
  };
  mat.customProgramCacheKey = () => 'dm-' + (nah ? 'nah' : 'weit');
}

/**
 * Karte laden und bauen. mobil: gröberes Gelände, kleinerer Ring mit Baummodellen.
 * Gibt { group, boden, deckung, stammStoss, update(camPos), grenze, maxHoehe, spawns, orte, titel } zurück.
 */
export async function ladeWelt(id, { mobil = false } = {}) {
  const base = `assets/dm/${id}/`;
  const [meta, dm, bin] = await Promise.all([
    fetch(base + 'meta.json').then((r) => { if (!r.ok) throw new Error(`Karte ${id}: meta.json fehlt`); return r.json(); }),
    fetch(base + 'dm.json').then((r) => { if (!r.ok) throw new Error(`Karte ${id}: dm.json fehlt`); return r.json(); }),
    fetch(base + 'terrain.bin').then((r) => { if (!r.ok) throw new Error(`Karte ${id}: terrain.bin fehlt`); return r.arrayBuffer(); }),
  ]);
  const T = meta.terrain, q = new Uint16Array(bin);
  const n = T.n, half = T.half, step = T.step || 1, hmin = T.hmin, sc = T.scale;
  const boden = (x, z) => {
    let gx = (x + half) / step, gz = (z + half) / step;
    gx = gx < 0 ? 0 : gx > n - 1.001 ? n - 1.001 : gx;
    gz = gz < 0 ? 0 : gz > n - 1.001 ? n - 1.001 : gz;
    const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * n + ix;
    return hmin + sc * ((q[i] * (1 - fx) + q[i + 1] * fx) * (1 - fz) + (q[i + n] * (1 - fx) + q[i + n + 1] * fx) * fz);
  };
  const group = new THREE.Group();
  const rnd = mulberry32(4711);
  const orte = dm.orte || {};
  const bad = orte.schwimmbad;
  const pp = orte.picturePoint;
  const wasser = dm.wasser || [];

  // ---------- Gelände ----------
  const st = mobil ? Math.max(step, 4) : Math.max(step, 2);
  const seg = Math.round((half * 2) / st);
  const geo = new THREE.PlaneGeometry(half * 2, half * 2, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(), cB = new THREE.Color();
  const WALD = new THREE.Color('#3d4a26'), LICHT = new THREE.Color('#5f7a34'), ERDE = new THREE.Color('#5a4a32'),
    FELS = new THREE.Color('#7b7466'), PLATTE = new THREE.Color('#b9b6ac');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = boden(x, z);
    pos.setY(i, y);
    const sl = Math.hypot(boden(x + 2, z) - boden(x - 2, z), boden(x, z + 2) - boden(x, z - 2)) / 4;   // Steigung
    cA.copy(WALD).lerp(LICHT, 0.35 + 0.35 * Math.sin(x * 0.031 + Math.sin(z * 0.02) * 2) * Math.cos(z * 0.027));
    cA.lerp(ERDE, Math.min(1, sl * 1.4) * 0.7);
    if (pp && Math.hypot(x - pp.x, z - pp.z) < (pp.r || 12) + 3) cA.lerp(FELS, 0.75);
    if (bad && Math.abs(x - bad.x) < bad.w / 2 && Math.abs(z - bad.z) < bad.d / 2) cA.copy(LICHT).lerp(cB.set('#7da046'), 0.5);
    const j = 0.92 + rnd() * 0.16;
    cols[i * 3] = cA.r * j; cols[i * 3 + 1] = cA.g * j; cols[i * 3 + 2] = cA.b * j;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  // Luftbild (echte Karte): scharfes Bild (dop.near) in der Mitte, grobes (dop.far) für die Kulisse drumherum
  const texLader = new THREE.TextureLoader();
  const luftbild = async (d) => {
    if (!d?.file) return null;
    const tex = await texLader.loadAsync(base + d.file).catch(() => null);
    if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
    return tex;
  };
  const uvAuf = (g2, h2) => {
    const P = g2.attributes.position, uv = g2.attributes.uv;
    for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) + h2) / (2 * h2), 1 - (P.getZ(i) + h2) / (2 * h2));
  };
  const [texNah, texWeit] = await Promise.all([luftbild(meta.dop?.near), luftbild(meta.dop?.far)]);
  let bodenMat;
  if (texWeit || texNah) {
    const t0 = texWeit || texNah;
    uvAuf(geo, (texWeit ? meta.dop.far.half : meta.dop.near.half) || half);
    bodenMat = new THREE.MeshLambertMaterial({ map: t0 });
  }
  bodenMat ??= new THREE.MeshLambertMaterial({ vertexColors: true });
  const gelaende = new THREE.Mesh(geo, bodenMat);
  gelaende.name = 'gelaende';
  group.add(gelaende);
  if (texNah && texWeit) {                           // innen das scharfe Bild auf einem eigenen Stück Gelände
    const h2 = meta.dop.near.half, sg = Math.round((h2 * 2) / st);
    const gi = new THREE.PlaneGeometry(h2 * 2, h2 * 2, sg, sg);
    gi.rotateX(-Math.PI / 2);
    const P = gi.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, boden(P.getX(i), P.getZ(i)));
    gi.computeVertexNormals();
    uvAuf(gi, h2);
    const innen = new THREE.Mesh(gi, new THREE.MeshLambertMaterial({ map: texNah, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    group.add(innen);
  }

  // ---------- markante Orte: Schilder; auf der Platzhalter-Karte dazu Becken und Holzplattform ----------
  const platzhalter = !meta.dop;
  const zusatz = platzhalter ? ' (Platzhalter)' : '';
  if (bad && platzhalter) {
    for (const b of wasser) {
      const rand = new THREE.Mesh(new THREE.BoxGeometry(b.w + 3, 0.5, b.d + 3), new THREE.MeshLambertMaterial({ color: PLATTE }));
      rand.position.set(b.x, b.y + 0.05, b.z); group.add(rand);
      const w = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d), new THREE.MeshLambertMaterial({ color: '#3fa8d8', emissive: '#0b3550' }));
      w.rotation.x = -Math.PI / 2; w.position.set(b.x, b.y + 0.32, b.z); group.add(w);
    }
  }
  if (pp && platzhalter) {
    const y = boden(pp.x, pp.z), holz = new THREE.MeshLambertMaterial({ color: '#7a5532' });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 0.4, 12), holz);
    deck.position.set(pp.x, y + 0.6, pp.z); group.add(deck);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.1, 0.15), holz);
      post.position.set(pp.x + Math.cos(a) * 4.8, y + 1.3, pp.z + Math.sin(a) * 4.8); group.add(post);
    }
  }
  for (const o of Object.values(orte)) {
    if (!o || typeof o.x !== 'number') continue;
    group.add(schild(`${o.name || ''}${zusatz}`, o.x, boden(o.x, o.z) + 7, o.z));
  }

  // ---------- Spielgrenze: leicht rötlicher Schleier ----------
  const g = Number(dm.grenze) || half - 20;
  const grenzMat = new THREE.MeshBasicMaterial({ color: '#ff6a4a', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, fog: true });
  for (let k = 0; k < 4; k++) {
    const wand = new THREE.Mesh(new THREE.PlaneGeometry(g * 2, 160), grenzMat);
    const a = (k * Math.PI) / 2;
    wand.position.set(Math.sin(a) * g, boden(0, 0) + 60, Math.cos(a) * g);
    wand.rotation.y = a;
    group.add(wand);
  }

  // ---------- Gebäude (LoD2 aus den Geodaten): Dächer und Wände als Flächen, Grundriss für Deckung und Kollision ----------
  const haeuser = meta.buildings
    ? await fetch(base + meta.buildings).then((r) => (r.ok ? r.json() : { b: [] })).catch(() => ({ b: [] }))
    : { b: [] };
  const gb = gebaeude(haeuser.b || [], half);
  if (gb.mesh) group.add(gb.mesh);

  // ---------- Bäume ----------
  const trees = (meta.trees || []).map(([x, z, h, r]) => ({ x, z, h, r, y: boden(x, z), nadel: r < 0.24 * h, v: 0, rot: rnd() * Math.PI * 2, tint: 0.85 + rnd() * 0.3, vr: rnd() }));
  const ncols = Math.ceil((half * 2) / CELL);
  const zellen = Array.from({ length: ncols * ncols }, () => []);
  const zelle = (x, z) => {
    const cx = Math.floor((x + half) / CELL), cz = Math.floor((z + half) / CELL);
    return cx < 0 || cz < 0 || cx >= ncols || cz >= ncols ? -1 : cz * ncols + cx;
  };
  trees.forEach((t, i) => { const k = zelle(t.x, t.z); if (k >= 0) zellen[k].push(i); });

  const U = { uCam: { value: new THREE.Vector3(1e6, 0, 1e6) }, uNah: { value: mobil ? 38 : 75 } };
  const NAH = U.uNah.value, RING = NAH + 14;
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();

  // einfache Formen für alle Bäume
  const loMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  nahWeit(loMat, U, true);
  const stammGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0);
  const kugelGeo = new THREE.IcosahedronGeometry(1, 0);
  const kegelGeo = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);
  const laub = trees.filter((t) => !t.nadel), nadel = trees.filter((t) => t.nadel);
  const loStamm = new THREE.InstancedMesh(stammGeo, loMat, trees.length);
  const loKugel = new THREE.InstancedMesh(kugelGeo, loMat, Math.max(1, laub.length));
  const loKegel = new THREE.InstancedMesh(kegelGeo, loMat, Math.max(1, nadel.length));
  trees.forEach((t, i) => {
    const r = STAMM_R(t.h) * 0.8;
    m4.compose(vv.set(t.x, t.y - 0.3, t.z), qq.identity(), ss.set(r, STAMM_H(t.h) + 0.3, r));
    loStamm.setMatrixAt(i, m4); loStamm.setColorAt(i, col.set('#4a3a2a'));
  });
  laub.forEach((t, i) => {
    const ry = Math.max(1.4, Math.min(t.r * 1.05, t.h * 0.3));
    m4.compose(vv.set(t.x, t.y + t.h - ry, t.z), qq.setFromAxisAngle(up, t.rot), ss.set(t.r, ry, t.r));
    loKugel.setMatrixAt(i, m4); loKugel.setColorAt(i, col.set('#3f6a2a').multiplyScalar(t.tint));
  });
  nadel.forEach((t, i) => {
    m4.compose(vv.set(t.x, t.y + t.h * 0.22, t.z), qq.setFromAxisAngle(up, t.rot), ss.set(t.r * 1.3, t.h * 0.8, t.r * 1.3));
    loKegel.setMatrixAt(i, m4); loKegel.setColorAt(i, col.set('#2c4a2a').multiplyScalar(t.tint));
  });
  for (const im of [loStamm, loKugel, loKegel]) {
    im.count = im === loKugel ? laub.length : im === loKegel ? nadel.length : trees.length;
    im.frustumCulled = false; im.raycast = () => {};
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
  }

  // schöne Baummodelle im Ring um die Kamera
  const ring = [];                                     // je Modell: { bark, leaf, liste }
  let ringMitte = null;
  const pack = await loadCTreePack();
  if (pack) {
    const varIdx = (t) => {
      const list = t.nadel ? pack.conif : pack.leafy;
      return pack.all.indexOf(list[Math.floor(t.vr * list.length) % list.length]);
    };
    trees.forEach((t) => { t.v = varIdx(t); });
    pack.all.forEach((variant, vi) => {
      const anzahl = trees.filter((t) => t.v === vi).length;
      if (!anzahl) { ring.push(null); return; }
      const e = { variant, bark: null, leaf: null };
      if (variant.barkGeo && variant.barkMat) {
        const m = variant.barkMat.clone(); nahWeit(m, U, false);
        e.bark = new THREE.InstancedMesh(variant.barkGeo, m, anzahl);
      }
      if (variant.leafGeo && variant.leafMat) {
        const m = variant.leafMat.clone(); nahWeit(m, U, false);
        e.leaf = new THREE.InstancedMesh(variant.leafGeo, m, anzahl);
      }
      for (const im of [e.bark, e.leaf]) if (im) { im.count = 0; im.frustumCulled = false; im.raycast = () => {}; group.add(im); }
      ring.push(e);
    });
  } else U.uNah.value = 0;                            // ohne Modelle: überall die einfachen Formen

  function ringBelegen(cx, cz) {
    for (const e of ring) { if (!e) continue; if (e.bark) e.bark.count = 0; if (e.leaf) e.leaf.count = 0; }
    const k0x = Math.floor((cx - RING + half) / CELL), k1x = Math.floor((cx + RING + half) / CELL);
    const k0z = Math.floor((cz - RING + half) / CELL), k1z = Math.floor((cz + RING + half) / CELL);
    for (let kz = Math.max(0, k0z); kz <= Math.min(ncols - 1, k1z); kz++) for (let kx = Math.max(0, k0x); kx <= Math.min(ncols - 1, k1x); kx++) {
      for (const i of zellen[kz * ncols + kx]) {
        const t = trees[i];
        if (Math.hypot(t.x - cx, t.z - cz) > RING) continue;
        const e = ring[t.v]; if (!e) continue;
        const v = e.variant, sy = Math.max(3, t.h);
        const sxz = sy * THREE.MathUtils.clamp(t.r / Math.max(0.7, v.crownRatio * sy), 0.72, 1.05);
        m4.compose(vv.set(t.x, t.y - 0.18, t.z), qq.setFromAxisAngle(up, t.rot), ss.set(sxz, sy, sxz));
        if (e.bark) e.bark.setMatrixAt(e.bark.count++, m4);
        if (e.leaf) { e.leaf.setMatrixAt(e.leaf.count, m4); e.leaf.setColorAt(e.leaf.count++, col.setRGB(t.tint, t.tint, t.tint * 0.95)); }
      }
    }
    for (const e of ring) {
      if (!e) continue;
      if (e.bark) e.bark.instanceMatrix.needsUpdate = true;
      if (e.leaf) { e.leaf.instanceMatrix.needsUpdate = true; if (e.leaf.instanceColor) e.leaf.instanceColor.needsUpdate = true; }
    }
  }

  // ---------- Deckung (wie der Server) ----------
  function staemme(k, o, d, maxT) {
    let best = Infinity;
    const a = d.x * d.x + d.z * d.z;
    if (a < 1e-9) return best;
    for (const i of zellen[k]) {
      const t = trees[i], ox = o.x - t.x, oz = o.z - t.z, r = STAMM_R(t.h);
      const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, disc = b * b - a * c;
      if (disc < 0) continue;
      let tt = (-b - Math.sqrt(disc)) / a;
      if (tt < 0) tt = c < 0 ? 0 : -1;
      if (tt < 0 || tt > maxT || tt >= best) continue;
      const y = o.y + d.y * tt;
      if (y <= t.y + STAMM_H(t.h) && y >= t.y - 0.5) best = tt;
    }
    return best;
  }
  /** Erster Treffer an Gelände oder Stamm (Abstand) oder Infinity. */
  function deckung(o, d, maxT) {
    let tB = Infinity, prevT = 0, prevA = o.y - boden(o.x, o.z);
    if (prevA < 0) tB = 0;
    else for (let t = 1.5; t <= maxT + 1.5; t += 1.5) {
      const tt = Math.min(t, maxT), a = o.y + d.y * tt - boden(o.x + d.x * tt, o.z + d.z * tt);
      if (a < 0) { tB = prevT + (tt - prevT) * (prevA / (prevA - a)); break; }
      prevT = tt; prevA = a;
      if (tt >= maxT) break;
    }
    let tS = Infinity;
    const lim = Math.min(maxT, tB), fl = Math.hypot(d.x, d.z), seen = new Set();
    const n2 = fl < 1e-6 ? 0 : Math.ceil((lim * fl) / (CELL / 2));
    for (let s = 0; s <= n2; s++) {
      const t = fl < 1e-6 ? 0 : Math.min(lim, (s * CELL) / 2 / fl), px = o.x + d.x * t, pz = o.z + d.z * t;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const k = zelle(px + dx * CELL, pz + dz * CELL);
        if (k < 0 || seen.has(k)) continue;
        seen.add(k);
        const t2 = staemme(k, o, d, lim); if (t2 < tS) tS = t2;
      }
      if (tS < t) break;
    }
    return Math.min(tB, tS, gb.deckung(o, d, Math.min(maxT, tB, tS)));
  }
  /** Position (Augenhöhe) aus Stämmen und Häusern schieben. koerper = Augenhöhe über den Füßen. */
  function stammStoss(p, rad = 0.6, koerper = 1.6) {
    const k0 = zelle(p.x, p.z);
    if (k0 < 0) return false;
    let hit = false;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const k = zelle(p.x + dx * CELL, p.z + dz * CELL);
      if (k < 0) continue;
      for (const i of zellen[k]) {
        const t = trees[i];
        if (p.y > t.y + STAMM_H(t.h) + 0.3) continue;
        const ex = p.x - t.x, ez = p.z - t.z, d = Math.hypot(ex, ez), min = STAMM_R(t.h) + rad;
        if (d >= min) continue;
        const f = d < 1e-4 ? 1 : (min - d) / d;
        p.x += (d < 1e-4 ? min : ex * f); p.z += (d < 1e-4 ? 0 : ez * f);
        hit = true;
      }
    }
    return gb.stoss(p, rad, koerper) || hit;
  }

  return {
    group, boden, deckung, stammStoss, dach: gb.dach,
    titel: dm.titel || id, grenze: g, maxHoehe: Number(dm.maxHoehe) || 100,
    spawns: (dm.spawns || []).map(([x, y, z]) => new THREE.Vector3(x, y, z)), orte,
    baeume: trees.length, haeuser: gb.anzahl,
    /** Jedes Bild: Ring der Baummodelle mitziehen. */
    update(cam) {
      U.uCam.value.set(cam.x, cam.y, cam.z);
      if (ring.length && (!ringMitte || Math.hypot(cam.x - ringMitte.x, cam.z - ringMitte.z) > 8)) {
        ringMitte = { x: cam.x, z: cam.z };
        ringBelegen(cam.x, cam.z);
      }
    },
  };
}

/** Schild mit Text über einem Ort. */
function schild(text, x, y, z) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,24,30,0.75)'; g.beginPath(); g.roundRect?.(8, 8, 496, 80, 24); g.fill();
  g.font = '700 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffe7a0'; g.fillText(text, 256, 50, 470);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  s.scale.set(10, 1.9, 1); s.position.set(x, y, z);
  return s;
}

/**
 * Gebäude aus buildings.json (tools/nrw_fetch.py): b[] mit r (Dachflächen) und w (Wandflächen) als [x,y,z,…],
 * g (Grundriss) als [x,z,…], y0/y1 unterste/oberste Höhe. Gibt das Mesh und die Prüfungen für Deckung und Kollision.
 * Deckung/Kollision rechnen mit dem Grundriss als senkrechtem Prisma bis zur höchsten Dachkante (wie der Server).
 */
export function gebaeude(liste, half) {
  const pos = [], cols = [];
  const cR = new THREE.Color(), cW = new THREE.Color();
  const rnd = mulberry32(99);
  const v2 = [];
  function flaeche(f, farbe) {
    const n = f.length / 3;
    if (n < 3) return;
    // Normale nach Newell, dann auf die Ebene mit der größten Ausdehnung projizieren und triangulieren
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = i * 3, b = j * 3;
      nx += (f[a + 1] - f[b + 1]) * (f[a + 2] + f[b + 2]);
      ny += (f[a + 2] - f[b + 2]) * (f[a] + f[b]);
      nz += (f[a] - f[b]) * (f[a + 1] + f[b + 1]);
    }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const [u, v] = ax >= ay && ax >= az ? [1, 2] : ay >= az ? [0, 2] : [0, 1];
    v2.length = 0;
    for (let i = 0; i < n; i++) v2.push(new THREE.Vector2(f[i * 3 + u], f[i * 3 + v]));
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(v2, []); } catch { return; }
    for (const t of tris) for (const k of t) { pos.push(f[k * 3], f[k * 3 + 1], f[k * 3 + 2]); cols.push(farbe.r, farbe.g, farbe.b); }
  }
  const grund = [];
  for (const b of liste) {
    cR.set('#8c3f2e').multiplyScalar(0.8 + rnd() * 0.35);
    cW.set('#d9d1c2').multiplyScalar(0.85 + rnd() * 0.2);
    for (const f of b.r || []) flaeche(f, cR);
    for (const f of b.w || []) flaeche(f, cW);
    const g = (b.g || [])[0];
    if (g && g.length >= 6) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); z0 = Math.min(z0, g[i + 1]); z1 = Math.max(z1, g[i + 1]); }
      grund.push({ g, x0, x1, z0, z1, y0: b.y0 ?? 0, top: b.y1 ?? 0 });
    }
  }
  let mesh = null;
  if (pos.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.name = 'gebaeude';
  }
  return { mesh, anzahl: grund.length, ...grundrissPruefung(grund, half) };
}

/** Deckung (Strahl gegen Grundriss-Prismen) und Kollision (aus dem Grundriss schieben). Gleiche Rechnung wie der Server. */
export function grundrissPruefung(grund, half) {
  const CELL_B = 24, nc = Math.ceil((half * 2) / CELL_B);
  const zellen = new Map();
  grund.forEach((b, i) => {
    for (let cz = Math.floor((b.z0 + half) / CELL_B); cz <= Math.floor((b.z1 + half) / CELL_B); cz++)
      for (let cx = Math.floor((b.x0 + half) / CELL_B); cx <= Math.floor((b.x1 + half) / CELL_B); cx++) {
        const k = cz * nc + cx;
        if (!zellen.has(k)) zellen.set(k, []);
        zellen.get(k).push(i);
      }
  });
  const innen = (g, x, z) => {
    let c = false;
    for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) {
      const xi = g[i], zi = g[i + 1], xj = g[j], zj = g[j + 1];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  /** Strahl o + d·t gegen ein Prisma: kleinstes t oder Infinity. */
  function prisma(b, o, d, maxT) {
    let best = Infinity;
    if (innen(b.g, o.x, o.z) && o.y <= b.top && o.y >= b.y0 - 1) return 0;
    const g = b.g;
    for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) {      // Wände
      const ex = g[i] - g[j], ez = g[i + 1] - g[j + 1];
      const den = d.x * ez - d.z * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = g[j] - o.x, wz = g[j + 1] - o.z;
      const t = (wx * ez - wz * ex) / den, s = (wx * d.z - wz * d.x) / den;
      if (t < 0 || t > maxT || t >= best || s < 0 || s > 1) continue;
      const y = o.y + d.y * t;
      if (y <= b.top && y >= b.y0 - 1) best = t;
    }
    if (d.y < -1e-6 && o.y > b.top) {                                    // von oben aufs Dach
      const t = (b.top - o.y) / d.y;
      if (t <= maxT && t < best && innen(g, o.x + d.x * t, o.z + d.z * t)) best = t;
    }
    return best;
  }
  function deckung(o, d, maxT) {
    if (!grund.length || !(maxT > 0)) return Infinity;
    let best = Infinity;
    const fl = Math.hypot(d.x, d.z), seen = new Set(), done = new Set();
    const n2 = fl < 1e-6 ? 0 : Math.ceil((maxT * fl) / (CELL_B / 2));
    for (let s = 0; s <= n2; s++) {
      const t = fl < 1e-6 ? 0 : Math.min(maxT, (s * CELL_B) / 2 / fl);
      const cx0 = Math.floor((o.x + d.x * t + half) / CELL_B), cz0 = Math.floor((o.z + d.z * t + half) / CELL_B);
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
  }
  /** Position p (Augenhöhe) aus Gebäuden schieben; über dem Dach nach oben. Gibt true zurück, wenn geschoben wurde. */
  function stoss(p, rad = 0.6, koerper = 1.6) {
    const cx0 = Math.floor((p.x + half) / CELL_B), cz0 = Math.floor((p.z + half) / CELL_B);
    let hit = false;
    const seen = new Set();
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const cx = cx0 + dx, cz = cz0 + dz;
      if (cx < 0 || cz < 0 || cx >= nc || cz >= nc) continue;
      for (const i of zellen.get(cz * nc + cx) || []) {
        if (seen.has(i)) continue;
        seen.add(i);
        const b = grund[i], fuss = p.y - koerper;
        if (fuss > b.top || p.y < b.y0) continue;
        if (p.x < b.x0 - rad || p.x > b.x1 + rad || p.z < b.z0 - rad || p.z > b.z1 + rad) continue;
        // nächster Punkt auf dem Rand
        const g = b.g;
        let bd = Infinity, bx = 0, bz = 0;
        for (let k = 0, j = g.length - 2; k < g.length; j = k, k += 2) {
          const ax = g[j], az = g[j + 1], ex = g[k] - ax, ez = g[k + 1] - az, l2 = ex * ex + ez * ez || 1e-9;
          const s = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - az) * ez) / l2));
          const qx = ax + ex * s, qz = az + ez * s, dd = Math.hypot(p.x - qx, p.z - qz);
          if (dd < bd) { bd = dd; bx = qx; bz = qz; }
        }
        const drin = innen(g, p.x, p.z);
        if (!drin && bd >= rad) continue;
        if (drin && b.top - fuss < 1.2) { p.y = b.top + koerper + 0.05; hit = true; continue; }   // knapp drüber: aufs Dach
        const nx = (p.x - bx) / (bd || 1), nz = (p.z - bz) / (bd || 1);
        const sgn = drin ? -1 : 1;
        p.x = bx + nx * sgn * rad; p.z = bz + nz * sgn * rad;
        hit = true;
      }
    }
    return hit;
  }
  /** Höchste Dachkante über dem Punkt (Grundriss enthält x, z) oder -Infinity. Zum Stehen auf Dächern. */
  function dach(x, z) {
    const cx = Math.floor((x + half) / CELL_B), cz = Math.floor((z + half) / CELL_B);
    if (cx < 0 || cz < 0 || cx >= nc || cz >= nc) return -Infinity;
    let top = -Infinity;
    for (const i of zellen.get(cz * nc + cx) || []) {
      const b = grund[i];
      if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.top > top && innen(b.g, x, z)) top = b.top;
    }
    return top;
  }
  return { deckung, stoss, dach };
}
