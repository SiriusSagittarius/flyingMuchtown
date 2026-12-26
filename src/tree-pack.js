/**
 * Lädt die 5 ausgewählten texturierten CC0-Baum-Modelle (C1–C5, ohne rote Eiche)
 * einmalig, normiert sie auf Höhe 1 m (Stamm-Basis bei y = 0, mittig in X/Z) und stellt
 * InstancedMesh-Gruppen für Much (nrw-level.js) & Much → Overath (track-level.js) bereit.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const TREE_SPECS = [
  { id: 'C1', kind: 'leafy', file: 'assets/models/trees/quaternius-textured/CommonTree_1.glb' },
  { id: 'C2', kind: 'leafy', file: 'assets/models/trees/quaternius-textured/CommonTree_2.glb' },
  { id: 'C3', kind: 'leafy', file: 'assets/models/trees/quaternius-textured/CommonTree_3.glb' },
  { id: 'C4', kind: 'conif', file: 'assets/models/trees/quaternius-textured/Pine_1.glb' },
  { id: 'C5', kind: 'conif', file: 'assets/models/trees/quaternius-textured/Pine_2.glb' },
];

let packPromise = null;

function extractVariant(gltf, matCache) {
  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  const barkBox = new THREE.Box3();
  const leafBox = new THREE.Box3();
  const totalBox = new THREE.Box3();
  const tmpBox = new THREE.Box3();

  gltf.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const matName = mat?.name || '';
    const isBark = /bark/i.test(matName);
    const g = obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    g.computeBoundingBox();
    tmpBox.copy(g.boundingBox);
    totalBox.union(tmpBox);
    if (isBark) barkBox.union(tmpBox);
    else leafBox.union(tmpBox);
    parts.push({ geo: g, mat, isBark });
  });

  if (!parts.length || totalBox.isEmpty()) return null;

  const size = new THREE.Vector3();
  totalBox.getSize(size);
  const scale = 1 / Math.max(0.001, size.y);

  // Stamm-Mitte auf (0, 0) in X/Z zentrieren und tiefsten Punkt auf y = 0 stellen
  const trunkCenter = new THREE.Vector3();
  if (!barkBox.isEmpty()) barkBox.getCenter(trunkCenter);
  else totalBox.getCenter(trunkCenter);

  const normMat = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new THREE.Matrix4().makeTranslation(-trunkCenter.x, -totalBox.min.y, -trunkCenter.z));

  const barkGeos = [];
  const leafGeos = [];
  let barkMat = null;
  let leafMat = null;

  for (const p of parts) {
    p.geo.applyMatrix4(normMat);
    if (!p.geo.attributes.normal) p.geo.computeVertexNormals();
    p.geo.computeBoundingSphere();

    if (p.isBark) {
      barkGeos.push(p.geo);
      if (!barkMat) {
        if (!matCache.bark) {
          matCache.bark = new THREE.MeshLambertMaterial({
            map: p.mat?.map || null,
            color: '#ffffff',
          });
        }
        barkMat = matCache.bark;
      }
    } else {
      leafGeos.push(p.geo);
      if (!leafMat) {
        const texKey = p.mat?.map ? `leaf_${p.mat.name || p.mat.map.uuid}` : 'leaf_solid';
        if (!matCache[texKey]) {
          matCache[texKey] = new THREE.MeshLambertMaterial({
            map: p.mat?.map || null,
            color: '#ffffff',
            alphaTest: 0.42,
            side: THREE.DoubleSide,
          });
        }
        leafMat = matCache[texKey];
      }
    }
  }

  // Der Stamm steht unten genau in der Mitte (vorher bis zu 1 m daneben, weil die Äste mitzählten): dort liegen Hindernis und Deckung
  if (barkGeos[0]) {
    const P = barkGeos[0].attributes.position, ix = barkGeos[0].index, h = 0.04;
    let sx = 0, sz = 0, n = 0;
    for (let i = 0, c = ix ? ix.count : P.count; i < c; i++) {
      const a = ix ? ix.getX(i) : i, j = i % 3 === 2 ? i - 2 : i + 1, b = ix ? ix.getX(j) : j, ya = P.getY(a), yb = P.getY(b);
      if ((ya - h) * (yb - h) >= 0) continue;
      const f = (h - ya) / (yb - ya);
      sx += P.getX(a) + f * (P.getX(b) - P.getX(a)); sz += P.getZ(a) + f * (P.getZ(b) - P.getZ(a)); n++;
    }
    if (n) for (const g of [barkGeos[0], leafGeos[0]]) if (g) { g.translate(-sx / n, 0, -sz / n); g.computeBoundingSphere(); }
  }

  let crownRatio = 0.36;
  if (!leafBox.isEmpty()) {
    const lSize = new THREE.Vector3();
    leafBox.getSize(lSize);
    crownRatio = Math.max(0.22, ((lSize.x + lSize.z) * 0.25) * scale);
  }

  return {
    barkGeo: barkGeos[0] || null,
    leafGeo: leafGeos[0] || null,
    barkMat,
    leafMat,
    crownRatio,
  };
}

/** Lädt und cacht C1–C5 einmalig; bei Fehler liefert es null (sicherer Fallback). */
export function loadCTreePack() {
  if (!packPromise) {
    packPromise = (async () => {
      const loader = new GLTFLoader();
      const matCache = {};
      const leafy = [];
      const conif = [];
      const fern = await fetch('./assets/models/trees/fern.json?v=1').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));   // vereinfachte Stämme für die Ferne (Listen für den Index)
      for (const spec of TREE_SPECS) {
        const gltf = await loader.loadAsync(`./${spec.file}`);
        const v = extractVariant(gltf, matCache);
        if (!v) continue;
        const entry = { ...spec, ...v, fern: fern[spec.id] || [] };
        if (spec.kind === 'conif') conif.push(entry);
        else leafy.push(entry);
      }
      if (!leafy.length && !conif.length) return null;
      return {
        leafy,
        conif: conif.length ? conif : leafy,
        all: [...leafy, ...conif],
        materials: Object.values(matCache),
      };
    })().catch((err) => {
      console.warn('C-Baum-Paket konnte nicht geladen werden:', err);
      packPromise = null;
      return null;
    });
  }
  return packPromise;
}

/**
 * Erstellt InstancedMeshes für eine Liste von Baum-Instanzen:
 *   items: [{ variant, matrix: THREE.Matrix4, leafColor?: THREE.Color }]
 * Gibt { group, dispose } zurück.
 */
export function buildCTreeInstances(items, { castShadow = false, receiveShadow = false } = {}) {
  const byVar = new Map();
  for (const it of items) {
    if (!it?.variant) continue;
    let list = byVar.get(it.variant);
    if (!list) byVar.set(it.variant, (list = []));
    list.push(it);
  }

  const group = new THREE.Group();
  const created = [];
  const white = new THREE.Color('#ffffff');

  for (const [variant, list] of byVar) {
    if (variant.barkGeo && variant.barkMat) {
      const bm = new THREE.InstancedMesh(variant.barkGeo, variant.barkMat, list.length);
      list.forEach((it, i) => bm.setMatrixAt(i, it.matrix));
      bm.instanceMatrix.needsUpdate = true;
      bm.computeBoundingSphere();
      bm.castShadow = castShadow;
      bm.receiveShadow = receiveShadow;
      bm.raycast = () => {};
      group.add(bm);
      created.push(bm);
    }
    if (variant.leafGeo && variant.leafMat) {
      const lm = new THREE.InstancedMesh(variant.leafGeo, variant.leafMat, list.length);
      list.forEach((it, i) => {
        lm.setMatrixAt(i, it.matrix);
        lm.setColorAt(i, it.leafColor || white);
      });
      lm.instanceMatrix.needsUpdate = true;
      if (lm.instanceColor) lm.instanceColor.needsUpdate = true;
      lm.computeBoundingSphere();
      lm.castShadow = castShadow;
      lm.receiveShadow = receiveShadow;
      lm.raycast = () => {};
      group.add(lm);
      created.push(lm);
    }
  }

  const dispose = () => {
    for (const im of created) im.dispose();
  };
  return { group, dispose };
}
