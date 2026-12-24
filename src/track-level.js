/**
 * Korridor-Karte: Strecke Much -> Overath (~12 km), Abschnitt für Abschnitt gestreamt.
 * Standard (Variante B): Echte Geobasis-NRW-Daten je 1-km-Abschnitt:
 *   - DGM1-Höhenmodell (8 m), echtes Luftbild (nw_dop_rgb), echte LoD2-3D-Gebäude & DOM1-Bäume.
 * Optional per URL (?track=osm): Variante A (OpenStreetMap + Open-Meteo).
 */
import * as THREE from 'three';
import { loadCTreePack, buildCTreeInstances } from './tree-pack.js?v=1';
import {
  Buf, getMats, mulberry32, pick, PLASTER, signedArea, bounds,
  centroid, orientedBox, villageSpec, ROAD_W, PATH_W, showOsmCredit,
} from './osm-level.js?v=198';
import {
  WALL_LAYERS, styleFor, wallArrayTexture, buildingMaterial,
  TBuf, addBuildingWalls, addRoof, seedOf, frontHeights,
} from './nrw-level.js?v=197';
import { pointInPoly } from './poly2d.js';

const UP = [0, 1, 0];
const CORRIDOR_HALF = 360;

function roadTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2d3138';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 35 + Math.floor(Math.random() * 25);
    g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  for (let y = 0; y < 256; y += 32) {
    g.fillStyle = (y / 32) % 2 === 0 ? '#e63329' : '#f4f4f0';
    g.fillRect(0, y, 16, 32);
    g.fillRect(240, y, 16, 32);
  }
  g.fillStyle = '#f2f2ea';
  for (let y = 12; y < 256; y += 64) g.fillRect(125, y, 6, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function barrierTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#e6352b'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#f5f5f2'; g.fillRect(64, 0, 64, 64);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 52, 128, 12);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGantry(text, color = '#ff8a3d') {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: '#2b3038', metalness: 0.4, roughness: 0.5 });
  for (const sx of [-6.4, 6.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 0.6), postMat);
    post.position.set(sx, 3.1, 0);
    g.add(post);
  }
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#11161f'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(13.4, 2.2, 0.5), new THREE.MeshBasicMaterial({ map: tex }));
  board.position.set(0, 5.8, 0);
  g.add(board);
  return g;
}

function addDrapedRibbon(buf, pts, width, tile, yFn, lift, { levelCross = false, skipIfOnCorridor = null } = {}) {
  const sub = [];
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3];
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(len / 6));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      sub.push(ax + (bx - ax) * t, az + (bz - az) * t);
    }
  }
  if (pts.length >= 2) sub.push(pts[pts.length - 2], pts[pts.length - 1]);
  if (sub.length < 4) return;

  const hw = width * 0.5;
  const uv = (x, z) => [x / tile, z / tile];
  for (let i = 0; i + 3 < sub.length; i += 2) {
    const ax = sub[i], az = sub[i + 1], bx = sub[i + 2], bz = sub[i + 3];
    if (skipIfOnCorridor && skipIfOnCorridor(ax, az, bx, bz)) continue;
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const nx = (-dz / len) * hw, nz = (dx / len) * hw;
    const yaC = levelCross ? yFn(ax, az) + lift : null;
    const ybC = levelCross ? yFn(bx, bz) + lift : null;
    const aL = [ax + nx, yaC ?? (yFn(ax + nx, az + nz) + lift), az + nz];
    const bL = [bx + nx, ybC ?? (yFn(bx + nx, bz + nz) + lift), bz + nz];
    const bR = [bx - nx, ybC ?? (yFn(bx - nx, bz - nz) + lift), bz - nz];
    const aR = [ax - nx, yaC ?? (yFn(ax - nx, az - nz) + lift), az - nz];
    buf.quad(aL, bL, bR, aR, uv(aL[0], aL[2]), uv(bL[0], bL[2]), uv(bR[0], bR[2]), uv(aR[0], aR[2]), null, UP);
  }
}

function decodeDem(dem) {
  if (dem.vals) return dem;
  if (dem.b64) {
    const bin = atob(dem.b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const q = new Uint16Array(u8.buffer, u8.byteOffset, u8.byteLength >> 1);
    const vals = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) vals[i] = dem.hmin + q[i] * dem.scale;
    dem.vals = vals;
    delete dem.b64;
  }
  return dem;
}

function sampleChunkDem(dem, x, z) {
  if (!dem.vals) decodeDem(dem);
  const fx = (x - dem.x0) / dem.step;
  const fz = (z - dem.z0) / dem.step;
  if (fx < 0 || fz < 0 || fx > dem.cols - 1 || fz > dem.rows - 1) return null;
  const ix = Math.min(dem.cols - 2, Math.floor(fx));
  const iz = Math.min(dem.rows - 2, Math.floor(fz));
  const tx = fx - ix, tz = fz - iz;
  const i00 = iz * dem.cols + ix;
  const v00 = dem.vals[i00], v10 = dem.vals[i00 + 1];
  const v01 = dem.vals[i00 + dem.cols], v11 = dem.vals[i00 + dem.cols + 1];
  return (v00 * (1 - tx) + v10 * tx) * (1 - tz) + (v01 * (1 - tx) + v11 * tx) * tz;
}

let SHARED_WALL_ARR = null;

export async function buildOverathTrackLevel({
  scene,
  mapGroup,
  obstacles,
  worldColliders,
  hemi,
  amb,
  sun,
  sunSprite,
  sky,
  ground,
  isActive = () => true,
  setTerrain,
  setTick,
}) {
  const useOsmOnly = new URLSearchParams(location.search).get('track') === 'osm';
  const CHUNK_DIR = useOsmOnly
    ? './assets/tracks/much_overath_chunks/'
    : './assets/tracks/much_overath_nrw/';

  const cTreePromise = loadCTreePack();
  const mRes = await fetch(`${CHUNK_DIR}manifest.json`);
  if (!mRes.ok) throw new Error('Strecken-Manifest Much->Overath nicht ladbar');
  const manifest = await mRes.json();
  const cTreePack = await cTreePromise;
  if (!isActive()) return null;

  const isNrw = manifest.mode === 'nrw' && !useOsmOnly;
  const TERRAIN_STEP = isNrw ? 16 : 24;
  const ROAD_HW = isNrw ? 5.2 : 6.2;
  const BARRIER_X = isNrw ? 5.8 : 6.6;

  showOsmCredit(manifest.attribution || 'Geobasis NRW (dl-de/zero-2-0) · © OpenStreetMap');

  ground.visible = false;
  const gi = worldColliders.indexOf(ground);
  if (gi >= 0) worldColliders.splice(gi, 1);

  if (scene) scene.fog = new THREE.FogExp2('#c6d2da', isNrw ? 0.0020 : 0.0024);
  hemi.color.set('#eaf2ff'); hemi.groundColor.set('#55653f'); hemi.intensity = 1.15;
  amb.color.set('#6a7280'); amb.intensity = 0.55;
  sun.color.set('#fff1dc'); sun.intensity = 3.0;
  sun.position.set(50, 75, -50);
  sunSprite.visible = true; sunSprite.material.color.set('#ffffff');
  sunSprite.position.set(50, 75, -50).normalize().multiplyScalar(260);
  sky.material.uniforms.sunDir.value.copy(sunSprite.position).normalize();
  sky.material.uniforms.sunCol.value.set('#ffe4ba');
  sky.material.uniforms.top.value.set('#4f82bd');
  sky.material.uniforms.mid.value.set('#9dbbd8');
  sky.material.uniforms.bot.value.set('#c9d5dd');

  const pts = manifest.points;
  const N = pts.length;
  const numChunks = manifest.chunks.length;
  const M = getMats();
  if (isNrw && !SHARED_WALL_ARR) SHARED_WALL_ARR = wallArrayTexture(M.T);

  const dirs = [];
  const rights = [];
  const cumDist = [0];
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1;
    dirs.push([dx / len, dz / len]);
    rights.push([-dz / len, dx / len]);
    if (i > 0) cumDist.push(cumDist[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
  }

  const CELL = 64;
  const grid = new Map();
  for (let i = 0; i < N - 1; i++) {
    const minX = Math.min(pts[i][0], pts[i + 1][0]) - (CORRIDOR_HALF + 96);
    const maxX = Math.max(pts[i][0], pts[i + 1][0]) + (CORRIDOR_HALF + 96);
    const minZ = Math.min(pts[i][2], pts[i + 1][2]) - (CORRIDOR_HALF + 96);
    const maxZ = Math.max(pts[i][2], pts[i + 1][2]) + (CORRIDOR_HALF + 96);
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const key = `${cx}_${cz}`;
        let arr = grid.get(key);
        if (!arr) grid.set(key, (arr = []));
        arr.push(i);
      }
    }
  }

  function sampleCorridor(x, z) {
    const list = grid.get(`${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`);
    let bestD2 = Infinity, bestI = 0, bestY = 0, bestSide = 0, bestLat = 999, bestRx = 1, bestRz = 0, bestPx = x, bestPz = z;
    const testSeg = (i) => {
      const ax = pts[i][0], ay = pts[i][1], az = pts[i][2];
      const bx = pts[i + 1][0], by = pts[i + 1][1], bz = pts[i + 1][2];
      const dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ll));
      const px = ax + dx * t, pz = az + dz * t, py = ay + (by - ay) * t;
      const d2 = (x - px) ** 2 + (z - pz) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2; bestI = i; bestY = py; bestPx = px; bestPz = pz;
        bestRx = rights[i][0]; bestRz = rights[i][1];
        bestSide = (x - px) * bestRx + (z - pz) * bestRz;
        bestLat = Math.abs(bestSide);
      }
    };
    if (list) {
      for (const i of list) testSeg(i);
    } else {
      for (let i = 0; i < N - 1; i += 6) testSeg(i);
      const from = Math.max(0, bestI - 6), to = Math.min(N - 2, bestI + 6);
      for (let i = from; i <= to; i++) testSeg(i);
    }
    return { idx: bestI, y: bestY, dist: Math.sqrt(bestD2), side: bestSide, lat: bestLat, px: bestPx, pz: bestPz, rx: bestRx, rz: bestRz };
  }

  const ownerOfIdx = (idx) => Math.min(numChunks - 1, Math.floor((idx * numChunks) / Math.max(1, N - 1)));
  const dataCache = new Map();
  const activeChunks = new Map();
  const loadingIds = new Set();

  const H = (x, z) => {
    const s = sampleCorridor(x, z);
    if (s.dist <= ROAD_HW) return s.y;
    const owner = ownerOfIdx(s.idx);
    let demY = null;
    for (const cid of [owner, owner - 1, owner + 1]) {
      const cd = dataCache.get(cid);
      if (cd?.dem) {
        demY = sampleChunkDem(cd.dem, x, z);
        if (demY !== null) break;
      }
    }
    if (demY === null) return s.y;
    const t = Math.max(0, Math.min(1, (s.dist - ROAD_HW) / (isNrw ? 16 : 22)));
    const smooth = t * t * (3 - 2 * t);
    return s.y + (demY - s.y) * smooth;
  };
  if (setTerrain) setTerrain(H);

  // ---------- 1. Leitplanken (+ bei Variante A prozedurale Fahrbahn; Variante B nutzt echtes Luftbild!) ----------
  const bPos = [], bUv = [], bIdx = [];
  for (let i = 0; i < N; i++) {
    const [px, py, pz] = pts[i];
    const [rx, rz] = rights[i];
    const s = cumDist[i];
    for (const side of [-1, 1]) {
      const bx = px + rx * BARRIER_X * side, bz = pz + rz * BARRIER_X * side;
      bPos.push(bx, py - 0.15, bz, bx, py + 0.92, bz);
      bUv.push(s / 4, 0, s / 4, 1);
    }
  }
  for (let i = 0; i < N - 1; i++) {
    const lA = i * 4, lB = (i + 1) * 4;
    bIdx.push(lA, lB, lA + 1, lA + 1, lB, lB + 1);
    const rA = i * 4 + 2, rB = (i + 1) * 4 + 2;
    bIdx.push(rA, rA + 1, rB, rA + 1, rB + 1, rB);
  }
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUv, 2));
  bGeo.setIndex(bIdx); bGeo.computeVertexNormals(); bGeo.computeBoundingSphere();
  const barMesh = new THREE.Mesh(bGeo, new THREE.MeshLambertMaterial({ map: barrierTexture(), side: THREE.DoubleSide }));
  mapGroup.add(barMesh);
  worldColliders.push(barMesh);

  if (!isNrw) {
    const rPos = [], rUv = [], rIdx = [];
    for (let i = 0; i < N; i++) {
      const [px, py, pz] = pts[i], [rx, rz] = rights[i], s = cumDist[i], r0 = i * 2;
      rPos.push(px - rx * ROAD_HW, py + 0.12, pz - rz * ROAD_HW);
      rPos.push(px + rx * ROAD_HW, py + 0.12, pz + rz * ROAD_HW);
      rUv.push(0, s / 16, 1, s / 16);
      if (i < N - 1) rIdx.push(r0, r0 + 2, r0 + 1, r0 + 1, r0 + 2, r0 + 3);
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    rGeo.setIndex(rIdx); rGeo.computeVertexNormals(); rGeo.computeBoundingSphere();
    const roadMesh = new THREE.Mesh(rGeo, new THREE.MeshLambertMaterial({ map: roadTexture(), polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }));
    roadMesh.receiveShadow = true;
    mapGroup.add(roadMesh);
    worldColliders.push(roadMesh);
  }

  const startYaw = Math.atan2(-dirs[0][0], -dirs[0][1]);
  const startGantry = makeGantry(isNrw ? '🏁 START · MUCH (NRW)' : '🏁 START · MUCH (OSM)', '#ff8a3d');
  startGantry.position.set(pts[0][0], pts[0][1], pts[0][2]);
  startGantry.rotation.y = startYaw;
  mapGroup.add(startGantry);

  const endIdx = N - 1;
  const endGantry = makeGantry('🏆 ZIEL · OVERATH (12 KM)', '#7ef0c0');
  endGantry.position.set(pts[endIdx][0], pts[endIdx][1], pts[endIdx][2]);
  endGantry.rotation.y = Math.atan2(-dirs[endIdx][0], -dirs[endIdx][1]);
  mapGroup.add(endGantry);

  // ---------- 2A. Chunk-Builder Variante B: NRW Luftbild + DGM1 + LoD2 + DOM1-Bäume ----------
  function buildNrwChunkScene(cid, data, dopTex) {
    const chunkGroup = new THREE.Group();
    const disposables = [dopTex];
    const chunkColliders = [];
    const chunkObs = [];

    const [bx0, bx1, bz0, bz1] = data.bounds;
    const spanX = bx1 - bx0, spanZ = bz1 - bz0;
    const gx0 = Math.round(bx0 / TERRAIN_STEP), gx1 = Math.round(bx1 / TERRAIN_STEP);
    const gz0 = Math.round(bz0 / TERRAIN_STEP), gz1 = Math.round(bz1 / TERRAIN_STEP);
    const cols = gx1 - gx0 + 1, rows = gz1 - gz0 + 1;
    const vPos = new Float32Array(cols * rows * 3);
    const vUv = new Float32Array(cols * rows * 2);
    const indices = [];

    for (let rz = 0; rz < rows; rz++) {
      const wz = (gz0 + rz) * TERRAIN_STEP;
      for (let cx = 0; cx < cols; cx++) {
        const wx = (gx0 + cx) * TERRAIN_STEP;
        const idx = rz * cols + cx;
        const sc = sampleCorridor(wx, wz);
        let wy = H(wx, wz);
        if (sc.dist > CORRIDOR_HALF) wy -= Math.min(8, (sc.dist - CORRIDOR_HALF) * 0.08);
        vPos[idx * 3] = wx; vPos[idx * 3 + 1] = wy; vPos[idx * 3 + 2] = wz;
        vUv[idx * 2] = (wx - bx0) / spanX;
        vUv[idx * 2 + 1] = 1 - (wz - bz0) / spanZ;
      }
    }
    for (let rz = 0; rz < rows - 1; rz++) {
      const wzMid = (gz0 + rz + 0.5) * TERRAIN_STEP;
      for (let cx = 0; cx < cols - 1; cx++) {
        const wxMid = (gx0 + cx + 0.5) * TERRAIN_STEP;
        const sc = sampleCorridor(wxMid, wzMid);
        if (sc.dist > CORRIDOR_HALF + TERRAIN_STEP || ownerOfIdx(sc.idx) !== cid) continue;
        const a = rz * cols + cx, b = a + 1, c = a + cols, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    if (indices.length) {
      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
      tg.setAttribute('uv', new THREE.BufferAttribute(vUv, 2));
      tg.setIndex(indices); tg.computeVertexNormals(); tg.computeBoundingSphere();
      const tMat = new THREE.MeshLambertMaterial({ map: dopTex, color: '#d2d2d2' });
      const tm = new THREE.Mesh(tg, tMat);
      tm.receiveShadow = true;
      chunkGroup.add(tm);
      chunkColliders.push(tm);
      disposables.push(tg, tMat);
    }

    // Echte LoD2-3D-Gebäude (Wände aus Fassaden-Array + Dächer direkt mit chunk-Luftbild dop_XX.jpg!)
    if ((data.buildings || []).length) {
      const buf = new TBuf(true);
      const dopRect = { x0: bx0, spanX, z0: bz0, spanZ };
      const hull = [];
      // Regel 1: Fenster hinter einem niedrigeren Hausteil oder Nachbarhaus werden ruhige Wand (ohne Gelände:
      // das 8-m-Raster der Strecke ist für die Höhe vor einer Wand zu grob)
      const front = frontHeights(data.buildings);
      for (const b of data.buildings) {
        const rng = mulberry32(seedOf(b.id || 'x'));
        const sty = styleFor(b, rng);
        let layer = WALL_LAYERS.indexOf(sty);
        if (layer < 0 || layer >= 10) layer = sty === 'church' ? 6 : 0;
        const tint = new THREE.Color(layer < 2 ? pick(rng, PLASTER) : layer === 2 ? pick(rng, ['#ffffff', '#e8ecf2']) : '#ffffff');
        const h0 = hull.length;
        addBuildingWalls(buf, hull, b, b.y0, tint, layer, null, front);
        for (const p of b.r) addRoof(buf, hull, p, dopRect);

        const g = b.g[0];
        if (g && g.length >= 6 && hull.length > h0) {
          let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
          for (let i = 0; i < g.length; i += 2) {
            if (g[i] < minX) minX = g[i]; if (g[i] > maxX) maxX = g[i];
            if (g[i + 1] < minZ) minZ = g[i + 1]; if (g[i + 1] > maxZ) maxZ = g[i + 1];
          }
          chunkObs.push({ minX, maxX, minZ, maxZ, minY: b.y0, maxY: b.y1, top: b.y1, poly: g });
        }
      }
      const bMat = buildingMaterial(SHARED_WALL_ARR, dopTex);
      const bm = buf.mesh(bMat);
      if (bm) {
        bm.castShadow = false;
        chunkGroup.add(bm);
        chunkColliders.push(bm);
        disposables.push(bm.geometry, bMat);
      } else {
        bMat.dispose();
      }
    }

    // Echte Bäume (DOM1 - DGM1) mit aus dop_XX.jpg gesampelter Kronenfarbe
    if (cTreePack && (data.trees || []).length) {
      const white = new THREE.Color('#ffffff');
      const items = data.trees.map((t, idx) => {
        const [tx, tz, h, rad, colHex] = t;
        const ty = H(tx, tz) - 0.16;
        const s = Math.max(6.5, h);
        const isConif = rad < h * 0.22 || (idx % 4 === 0);
        const pool = isConif ? cTreePack.conif : cTreePack.leafy;
        const variant = pool[idx % pool.length];
        const col = new THREE.Color(colHex).lerp(white, 0.24);
        const mat4 = new THREE.Matrix4().compose(
          new THREE.Vector3(tx, ty, tz),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ((idx * 137) % 360) * (Math.PI / 180)),
          new THREE.Vector3(s, s, s),
        );
        return { variant, matrix: mat4, leafColor: col };
      });
      const { group: tg, dispose } = buildCTreeInstances(items, { castShadow: false });
      tg.userData.dispose = dispose;
      chunkGroup.add(tg);
      disposables.push({ dispose });
    }

    chunkGroup.userData.dispose = () => {
      for (const d of disposables) d.dispose();
    };
    return { group: chunkGroup, colliders: chunkColliders, obstacles: chunkObs };
  }

  // ---------- 2B. Fallback Chunk-Builder Variante A (OSM + Open-Meteo) ----------
  const osmTerrainMat = new THREE.MeshStandardMaterial({
    map: M.T.grass,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });

  function buildOsmChunkScene(cid, data) {
    const chunkGroup = new THREE.Group();
    const disposables = [];
    const chunkColliders = [];
    const chunkObs = [];
    const rng = mulberry32(9001 + cid * 137);

    const areasWithB = (data.areas || []).map((a) => ({ k: a.k, g: a.g, b: bounds(a.g) }));
    const forests = areasWithB.filter((a) => a.k === 'forest');
    const areaColorAt = (x, z) => {
      let col = null;
      for (const a of areasWithB) {
        const b = a.b;
        if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
        if (!pointInPoly(x, z, a.g)) continue;
        if (a.k === 'water') return [0.30, 0.45, 0.54];
        if (a.k === 'paving' || a.k === 'parking') col = [0.58, 0.56, 0.53];
        else if (a.k === 'forest') col = [0.56, 0.72, 0.48];
        else if (a.k === 'farmland') col = [0.95, 0.89, 0.60];
        else if (a.k === 'grass' && !col) col = [0.88, 0.95, 0.76];
      }
      return col || [0.76, 0.85, 0.66];
    };

    const [mnx, mxx, mnz, mxz] = data.bounds;
    const gx0 = Math.floor(mnx / TERRAIN_STEP), gx1 = Math.ceil(mxx / TERRAIN_STEP);
    const gz0 = Math.floor(mnz / TERRAIN_STEP), gz1 = Math.ceil(mxz / TERRAIN_STEP);
    const cols = gx1 - gx0 + 1, rows = gz1 - gz0 + 1;
    const vPos = new Float32Array(cols * rows * 3);
    const vUv = new Float32Array(cols * rows * 2);
    const vCol = new Float32Array(cols * rows * 3);
    const indices = [];
    const vertY = (wx, wz) => {
      const s = sampleCorridor(wx, wz);
      if (s.dist <= 11.5) return s.y - 0.16;
      const baseY = H(wx, wz);
      if (s.dist <= CORRIDOR_HALF) return baseY;
      return baseY - Math.min(8, (s.dist - CORRIDOR_HALF) * 0.08);
    };

    for (let rz = 0; rz < rows; rz++) {
      const wz = (gz0 + rz) * TERRAIN_STEP;
      for (let cx = 0; cx < cols; cx++) {
        const wx = (gx0 + cx) * TERRAIN_STEP;
        const idx = rz * cols + cx;
        vPos[idx * 3] = wx; vPos[idx * 3 + 1] = vertY(wx, wz); vPos[idx * 3 + 2] = wz;
        vUv[idx * 2] = wx / 8; vUv[idx * 2 + 1] = wz / 8;
        const c = areaColorAt(wx, wz);
        vCol[idx * 3] = c[0]; vCol[idx * 3 + 1] = c[1]; vCol[idx * 3 + 2] = c[2];
      }
    }
    for (let rz = 0; rz < rows - 1; rz++) {
      const wzMid = (gz0 + rz + 0.5) * TERRAIN_STEP;
      for (let cx = 0; cx < cols - 1; cx++) {
        const wxMid = (gx0 + cx + 0.5) * TERRAIN_STEP;
        const sc = sampleCorridor(wxMid, wzMid);
        if (sc.dist > CORRIDOR_HALF + TERRAIN_STEP || ownerOfIdx(sc.idx) !== cid) continue;
        const a = rz * cols + cx, b = a + 1, c = a + cols, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    if (indices.length) {
      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
      tg.setAttribute('uv', new THREE.BufferAttribute(vUv, 2));
      tg.setAttribute('color', new THREE.BufferAttribute(vCol, 3));
      tg.setIndex(indices); tg.computeVertexNormals(); tg.computeBoundingSphere();
      const tm = new THREE.Mesh(tg, osmTerrainMat);
      tm.receiveShadow = true;
      chunkGroup.add(tm); chunkColliders.push(tm); disposables.push(tg);
    }

    const bufs = {};
    const getBuf = (key) => (bufs[key] ||= new Buf());
    const buildingBounds = [];
    for (const rawB of data.buildings || []) {
      const ring = rawB.g;
      if (!ring || ring.length < 6) continue;
      let touchesRoad = false;
      for (let i = 0, n = ring.length; i < n; i += 2) {
        const j = (i + 2) % n;
        if (sampleCorridor(ring[i], ring[i + 1]).lat < 8.0
          || sampleCorridor((ring[i] + ring[j]) * 0.5, (ring[i + 1] + ring[j + 1]) * 0.5).lat < 7.8) {
          touchesRoad = true; break;
        }
      }
      if (touchesRoad) continue;
      const area = Math.abs(signedArea(ring));
      if (area < 6) continue;
      const ob = orientedBox(ring);
      if (!ob) continue;
      const b = bounds(ring), ctr = centroid(ring);
      const spec = villageSpec(rawB.t || {}, area, area / Math.max(ob.area, 1e-6), rng);
      const hCtr = H(ctr[0], ctr[1]);
      let hMin = hCtr;
      for (let i = 0; i < ring.length; i += 2) hMin = Math.min(hMin, H(ring[i], ring[i + 1]));
      const floorY = Math.min(hMin - 1.2, hCtr - 1.2);
      const base = spec.base > 0.2 ? hCtr + spec.base : floorY;
      const eave = Math.max(hCtr + 1.5, hCtr + spec.eave);
      let top = eave;
      const [, tw, th] = M.wall[spec.wall] || M.wall.house;
      const wallBuf = getBuf('w_' + (M.wall[spec.wall] ? spec.wall : 'house'));
      const tint = new THREE.Color(spec.wall === 'slate' ? pick(rng, ['#ffffff', '#eef0f4', '#e4e8ee'])
        : spec.wall === 'fachwerk' ? pick(rng, ['#ffffff', '#fbf6ec']) : pick(rng, PLASTER));
      const roofTint = new THREE.Color().setScalar(0.84 + rng() * 0.28);

      if (spec.canopy) {
        const rb = getBuf('r_flat'), contour = [];
        for (let i = 0; i < ring.length; i += 2) contour.push(new THREE.Vector2(ring[i], ring[i + 1]));
        for (const f of THREE.ShapeUtils.triangulateShape(contour, [])) {
          const p0 = contour[f[0]], p1 = contour[f[1]], p2 = contour[f[2]];
          rb.tri([p0.x, eave, p0.y], [p1.x, eave, p1.y], [p2.x, eave, p2.y],
            [p0.x / 2, p0.y / 2], [p1.x / 2, p1.y / 2], [p2.x / 2, p2.y / 2], roofTint, UP);
        }
      } else {
        let sLen = 0;
        for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
          const ax = ring[j], az = ring[j + 1], bx = ring[i], bz = ring[i + 1], len = Math.hypot(bx - ax, bz - az);
          wallBuf.quad([ax, base, az], [bx, base, bz], [bx, eave, bz], [ax, eave, az],
            [sLen / tw, base / th], [(sLen + len) / tw, base / th], [(sLen + len) / tw, eave / th], [sLen / tw, eave / th], tint);
          sLen += len;
        }
        const [, rTile] = M.roof[spec.roofMat] || M.roof.slate;
        const roofKey = 'r_' + (M.roof[spec.roofMat] ? spec.roofMat : 'slate');
        if (spec.roof === 'gable') {
          const rb = getBuf(roofKey), { cx, cz, ax, az, bx, bz, L, W } = ob;
          const rh = Math.min(W * Math.tan((spec.pitch * Math.PI) / 180), 7.5), ov = 0.45, drop = (ov * rh) / Math.max(W, 0.1);
          const P = (sa, sb, y) => [cx + ax * sa + bx * sb, y, cz + az * sa + bz * sb];
          const Le = L + 0.35, We = W + ov, ye = eave - drop, yr = eave + rh;
          const slope = Math.hypot(We, rh + drop) / rTile, u0 = -Le / rTile, u1 = Le / rTile;
          rb.quad(P(-Le, We, ye), P(Le, We, ye), P(Le, 0, yr), P(-Le, 0, yr), [u0, 0], [u1, 0], [u1, slope], [u0, slope], roofTint, UP);
          rb.quad(P(Le, -We, ye), P(-Le, -We, ye), P(-Le, 0, yr), P(Le, 0, yr), [u1, 0], [u0, 0], [u0, slope], [u1, slope], roofTint, UP);
          const gKey = spec.wall === 'fachwerk' ? 'w_fachwerk_gable' : spec.wall === 'slate' ? 'w_slate_gable' : (spec.wall === 'house' || spec.wall === 'house2') ? 'w_house_gable' : null;
          const gBuf = gKey ? getBuf(gKey) : wallBuf;
          for (const sgn of [-1, 1]) {
            gBuf.tri(P(sgn * L, W, eave), P(sgn * L, -W, eave), P(sgn * L, 0, yr),
              gKey ? [0, 0] : [W / tw, eave / th], gKey ? [1, 0] : [-W / tw, eave / th], gKey ? [0.5, 1] : [0, yr / th], tint, [ax * sgn, 0, az * sgn]);
          }
          top = yr;
        } else if (spec.roof === 'hip') {
          const rb = getBuf(roofKey), rh = Math.min(ob.W * Math.tan((spec.pitch * Math.PI) / 180), 6), apex = [ctr[0], eave + rh, ctr[1]];
          for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
            const ox = (x, c) => c + (x - c) * 1.06;
            const a = [ox(ring[j], ctr[0]), eave - 0.15, ox(ring[j + 1], ctr[1])], bPt = [ox(ring[i], ctr[0]), eave - 0.15, ox(ring[i + 1], ctr[1])];
            const el = Math.hypot(bPt[0] - a[0], bPt[2] - a[2]) / rTile;
            const sl = Math.hypot((a[0] + bPt[0]) / 2 - ctr[0], (a[2] + bPt[2]) / 2 - ctr[1], rh) / rTile;
            rb.tri(a, bPt, apex, [0, 0], [el, 0], [el / 2, sl], roofTint, UP);
          }
          top = eave + rh;
        } else {
          const rb = getBuf('r_flat'), contour = [];
          for (let i = 0; i < ring.length; i += 2) contour.push(new THREE.Vector2(ring[i], ring[i + 1]));
          for (const f of THREE.ShapeUtils.triangulateShape(contour, [])) {
            const p0 = contour[f[0]], p1 = contour[f[1]], p2 = contour[f[2]];
            rb.tri([p0.x, eave, p0.y], [p1.x, eave, p1.y], [p2.x, eave, p2.y],
              [p0.x / rTile, p0.y / rTile], [p1.x / rTile, p1.y / rTile], [p2.x / rTile, p2.y / rTile], roofTint, UP);
          }
        }
      }
      buildingBounds.push(b);
      chunkObs.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, minY: base, maxY: top, top, poly: ring });
    }
    for (const [key, buf] of Object.entries(bufs)) {
      const mat = key.startsWith('w_') ? M.wall[key.slice(2)][0] : M.roof[key.slice(2)][0];
      const m = buf.mesh(mat, { shadow: false, receive: true });
      if (!m) continue;
      chunkGroup.add(m); chunkColliders.push(m); disposables.push(m.geometry);
    }

    const roadBuf = new Buf(), pathBuf = new Buf(), streamBuf = new Buf();
    const onRaceRoad = (ax, az, bx, bz) =>
      sampleCorridor((ax + bx) * 0.5, (az + bz) * 0.5).lat < ROAD_HW - 0.8
      && sampleCorridor(ax, az).lat < ROAD_HW + 0.4
      && sampleCorridor(bx, bz).lat < ROAD_HW + 0.4;
    for (const r of data.roads || []) {
      if (ROAD_W[r.hw]) addDrapedRibbon(roadBuf, r.pts, ROAD_W[r.hw], M.road[1], H, 0.07, { levelCross: true, skipIfOnCorridor: onRaceRoad });
      else if (PATH_W[r.hw]) addDrapedRibbon(pathBuf, r.pts, PATH_W[r.hw], M.path[1], H, 0.05, { levelCross: true, skipIfOnCorridor: onRaceRoad });
    }
    for (const st of data.streams || []) addDrapedRibbon(streamBuf, st.pts, st.w || 2.2, 8, H, 0.04, { levelCross: true });
    for (const [buf, mat] of [[roadBuf, M.road[0]], [pathBuf, M.path[0]], [streamBuf, M.area.water[0]]]) {
      const m = buf.mesh(mat, { shadow: false, receive: true });
      if (!m) continue;
      chunkGroup.add(m); disposables.push(m.geometry);
    }

    if (cTreePack) {
      const items = [], maxTrees = 360;
      const insideAnyBuilding = (x, z) => buildingBounds.some((b) => x >= b.minX - 2 && x <= b.maxX + 2 && z >= b.minZ - 2 && z <= b.maxZ + 2);
      const addTree = (tx, tz, isConif, hScale = 1) => {
        if (sampleCorridor(tx, tz).lat < 9.5 || insideAnyBuilding(tx, tz)) return;
        const pool = isConif ? cTreePack.conif : cTreePack.leafy;
        const h = (isConif ? 9.6 : 8.4) * hScale, shade = 0.85 + (items.length % 5) * 0.04;
        const mat4 = new THREE.Matrix4().compose(
          new THREE.Vector3(tx, H(tx, tz) - 0.16, tz),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2),
          new THREE.Vector3(h, h, h),
        );
        items.push({ variant: pool[items.length % pool.length], matrix: mat4, leafColor: new THREE.Color(shade, Math.min(1, shade * 1.03), shade * 0.92) });
      };
      for (const tp of data.trees || []) if (items.length < maxTrees) addTree(tp[0], tp[1], rng() < 0.3, 0.85 + rng() * 0.45);
      for (const fa of forests) {
        const w = Math.min(600, fa.b.maxX - fa.b.minX), d = Math.min(600, fa.b.maxZ - fa.b.minZ);
        const tries = Math.min(130, Math.max(12, Math.floor((w * d) / 360)));
        for (let t = 0; t < tries && items.length < maxTrees; t++) {
          const rx = fa.b.minX + rng() * (fa.b.maxX - fa.b.minX), rz = fa.b.minZ + rng() * (fa.b.maxZ - fa.b.minZ);
          const sc = sampleCorridor(rx, rz);
          if (sc.dist <= CORRIDOR_HALF && ownerOfIdx(sc.idx) === cid && pointInPoly(rx, rz, fa.g)) addTree(rx, rz, rng() < 0.48, 0.8 + rng() * 0.55);
        }
      }
      if (items.length) {
        const { group: tg, dispose } = buildCTreeInstances(items, { castShadow: false });
        tg.userData.dispose = dispose; chunkGroup.add(tg); disposables.push({ dispose });
      }
    }

    chunkGroup.userData.dispose = () => { for (const d of disposables) d.dispose(); };
    return { group: chunkGroup, colliders: chunkColliders, obstacles: chunkObs };
  }

  // ---------- 3. Asynchrones Abschnitt-Streaming (immer nur aktives Fenster [c-1 .. c+2]) ----------
  const texLoader = new THREE.TextureLoader();

  function unloadChunk(cid) {
    const ch = activeChunks.get(cid);
    if (!ch) return;
    mapGroup.remove(ch.group);
    ch.group.userData.dispose?.();
    if (ch.colliders.length) {
      const rmC = new Set(ch.colliders);
      for (let i = worldColliders.length - 1; i >= 0; i--) {
        if (rmC.has(worldColliders[i])) worldColliders.splice(i, 1);
      }
    }
    if (ch.obstacles.length) {
      const rmO = new Set(ch.obstacles);
      for (let i = obstacles.length - 1; i >= 0; i--) {
        if (rmO.has(obstacles[i])) obstacles.splice(i, 1);
      }
    }
    activeChunks.delete(cid);
  }

  async function ensureChunk(cid) {
    if (cid < 0 || cid >= numChunks || activeChunks.has(cid) || loadingIds.has(cid)) return;
    loadingIds.add(cid);
    let dopTex = null;
    try {
      let data = dataCache.get(cid);
      const dopP = isNrw
        ? texLoader.loadAsync(`${CHUNK_DIR}${manifest.chunks[cid].dop}`)
        : Promise.resolve(null);
      if (!data) {
        const res = await fetch(`${CHUNK_DIR}${manifest.chunks[cid].file}`);
        if (!res.ok) return;
        data = await res.json();
        if (data.dem) decodeDem(data.dem);
        dataCache.set(cid, data);
      }
      dopTex = await dopP;
      if (dopTex) {
        dopTex.colorSpace = THREE.SRGBColorSpace;
        dopTex.anisotropy = 4;
        dopTex.wrapS = dopTex.wrapT = THREE.ClampToEdgeWrapping;
      }
      if (!isActive() || activeChunks.has(cid)) {
        dopTex?.dispose();
        return;
      }
      const built = isNrw ? buildNrwChunkScene(cid, data, dopTex) : buildOsmChunkScene(cid, data);
      mapGroup.add(built.group);
      for (const c of built.colliders) worldColliders.push(c);
      for (const o of built.obstacles) obstacles.push(o);
      activeChunks.set(cid, built);
    } catch (err) {
      dopTex?.dispose();
      console.warn('Streckenabschnitt nicht ladbar:', cid, err);
    } finally {
      loadingIds.delete(cid);
    }
  }

  let lastFocusChunk = -1;
  function updateStreaming(camOrPos) {
    if (!camOrPos || !isActive()) return;
    const p = camOrPos.position || camOrPos;
    const sc = sampleCorridor(p.x, p.z);
    const cid = ownerOfIdx(sc.idx);
    if (cid === lastFocusChunk && activeChunks.has(cid)) return;
    lastFocusChunk = cid;

    const minC = Math.max(0, cid - 1);
    const maxC = Math.min(numChunks - 1, cid + 2);
    for (const activeId of Array.from(activeChunks.keys())) {
      if (activeId < minC || activeId > maxC) unloadChunk(activeId);
    }
    for (let k = cid; k <= maxC; k++) void ensureChunk(k);
    if (minC < cid) void ensureChunk(minC);
  }

  await Promise.all([ensureChunk(0), ensureChunk(1)]);
  if (!isActive()) return null;
  lastFocusChunk = 0;
  if (setTick) setTick(updateStreaming);

  // ---------- 4. Checkpoints & Leitplanken-Klammer ----------
  const checkpoints = [];
  const totalCps = 24;
  for (let k = 1; k <= totalCps; k++) {
    const idx = Math.min(N - 1, Math.round((k / totalCps) * (N - 1)));
    const p = pts[idx];
    checkpoints.push({
      x: p[0], y: p[1], z: p[2],
      angle: Math.atan2(dirs[idx][0], dirs[idx][1]),
      label: k === totalCps ? 'ZIEL OVERATH' : `Strecke ${Math.round((cumDist[idx] / 1000) * 10) / 10} km`,
    });
  }

  const clampToTrack = (pos, pad = 0.6) => {
    const s = sampleCorridor(pos.x, pos.z);
    const maxLat = BARRIER_X - pad;
    if (s.lat > maxLat && pos.y < s.y + 3.2) {
      const sign = s.side >= 0 ? 1 : -1;
      pos.x = s.px + s.rx * sign * maxLat;
      pos.z = s.pz + s.rz * sign * maxLat;
      return true;
    }
    return false;
  };

  const roadLines = [{ pts: pts.flatMap((p) => [p[0], p[2]]), width: ROAD_HW * 2, main: true, name: 'L312 Much → Overath' }];
  return {
    spawn: { x: pts[0][0], z: pts[0][2], yaw: startYaw },
    terrainAt: H,
    roads: roadLines,
    checkpoints,
    clampToTrack,
    activeChunkIds: () => Array.from(activeChunks.keys()).sort((a, b) => a - b),
    ensureChunk,
    isFree: () => true,
  };
}
