/**
 * Texturierte Bäume rund um die Kamera: je Baumart und Feinheit ein Mesh mit Instanzen. Vor jedem Bild kommt hinein, was im Blick steht –
 * nah das volle Modell, dahinter vereinfachte Stämme (assets/models/trees/fern.json) und weniger, dafür größere Blätter.
 * Vorher zeichnete die Karte jeden Baum bis 250 m mit rund 6000 Dreiecken, das war über die Hälfte der ganzen Arbeit.
 */
import * as THREE from 'three';

const NAH = 34, MITTE = 95;                                              // m: bis hier volles Modell, bis hier mittleres

/** Jedes `jedes`-te Blatt, um den Faktor größer; null, wenn das Laub nicht aus einzelnen Vierecken besteht */
function wenigerLaub(g, jedes, faktor) {
  const ix = g.index?.array; if (!ix || ix.length % 6) return null;
  const vier = []; for (let i = 0; i < ix.length; i += 6) { const s = [...new Set(ix.subarray(i, i + 6))]; if (s.length !== 4) return null; vier.push([s, i]); }
  const P = g.attributes.position, p = [], n = [], uv = [], idx = [];
  vier.forEach(([s, i], z) => {
    if (z % jedes) return;
    const m = [0, 0, 0]; for (const v of s) { m[0] += P.getX(v) / 4; m[1] += P.getY(v) / 4; m[2] += P.getZ(v) / 4; }
    const b = p.length / 3, neu = new Map(s.map((v, k) => [v, b + k]));
    for (const v of s) { p.push(m[0] + (P.getX(v) - m[0]) * faktor, m[1] + (P.getY(v) - m[1]) * faktor, m[2] + (P.getZ(v) - m[2]) * faktor); n.push(g.attributes.normal.getX(v), g.attributes.normal.getY(v), g.attributes.normal.getZ(v)); uv.push(g.attributes.uv.getX(v), g.attributes.uv.getY(v)); }
    for (let k = i; k < i + 6; k++) idx.push(neu.get(ix[k]));
  });
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx);
  return o;
}

/** pack: tree-pack.js. → { group, tick(kamera, kacheln), dispose }, kacheln = [[{ variant, matrix, leafColor }, …], …] im Umkreis */
export function baumfeld(pack) {
  const group = new THREE.Group(), arten = new Map(), eigene = []; group.name = 'baumfeld';
  for (const v of pack.all) {
    const stamm = [v.barkGeo], laub = [v.leafGeo];
    for (const idx of v.fern || []) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, v.barkGeo.attributes[k]); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.boundingSphere = v.barkGeo.boundingSphere; stamm.push(g); eigene.push(g); }
    while (stamm.length < 3) stamm.push(stamm.at(-1));
    for (const [j, f] of [[2, 1.42], [4, 1.95]]) { const g = v.leafGeo && wenigerLaub(v.leafGeo, j, f); if (g) eigene.push(g); laub.push(g || v.leafGeo); }
    arten.set(v, [0, 1, 2].map((s) => ({ v, stamm: stamm[s], laub: laub[s], platz: 0, n: 0, m: null, teile: [] })));
  }
  const anlegen = (a, platz) => {
    const alt = a.m?.array, farbAlt = a.f?.array; for (const t of a.teile) { group.remove(t); t.dispose(); } a.teile = [];
    a.platz = platz; a.m = new THREE.InstancedBufferAttribute(new Float32Array(platz * 16), 16).setUsage(THREE.DynamicDrawUsage); a.f = new THREE.InstancedBufferAttribute(new Float32Array(platz * 3), 3).setUsage(THREE.DynamicDrawUsage);
    if (alt) { a.m.array.set(alt); a.f.array.set(farbAlt); }
    for (const [geo, mat, bunt] of [[a.stamm, a.v.barkMat, false], [a.laub, a.v.leafMat, true]]) {
      if (!geo || !mat) continue;
      const t = new THREE.InstancedMesh(geo, mat, 0); t.instanceMatrix = a.m; if (bunt) t.instanceColor = a.f;
      t.name = 'baum'; t.frustumCulled = false; t.raycast = () => {}; t.matrixAutoUpdate = false; group.add(t); a.teile.push(t);
    }
  };
  for (const l of arten.values()) for (const a of l) anlegen(a, 256);
  const wo = new THREE.Vector3(NaN, 0, 0), blick = new THREE.Vector3(), jetzt = new THREE.Vector3(), hin = new THREE.Vector3(); let weit = 0, stand = -1;
  const tick = (cam, kacheln, neu) => {
    cam.getWorldPosition(jetzt); cam.getWorldDirection(hin);
    const oeffnung = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + 0.14;
    if (neu === stand && jetzt.distanceToSquared(wo) < 2.25 && hin.dot(blick) > 0.9975 && Math.abs(oeffnung - weit) < 0.03) return;      // 1,5 m oder 4° weiter
    wo.copy(jetzt); blick.copy(hin); weit = oeffnung; stand = neu;
    for (const l of arten.values()) for (const a of l) a.n = 0;
    for (const k of kacheln) for (const { variant, matrix, leafColor } of k) {
      const e = matrix.elements, h = e[5], x = e[12] - jetzt.x, y = e[13] + h / 2 - jetzt.y, z = e[14] - jetzt.z, d = Math.hypot(x, y, z), r = h * 0.75 + 2;
      if (d > r) { const w = Math.acos(Math.max(-1, Math.min(1, (x * hin.x + y * hin.y + z * hin.z) / d))); if (w > oeffnung + Math.asin(r / d)) continue; }
      const a = arten.get(variant)[d < NAH ? 0 : d < MITTE ? 1 : 2]; if (a.n === a.platz) anlegen(a, a.platz * 2);
      a.m.array.set(e, a.n * 16); leafColor.toArray(a.f.array, a.n * 3); a.n++;
    }
    for (const l of arten.values()) for (const a of l) {
      for (const t of a.teile) { t.count = a.n; t.visible = a.n > 0; }
      for (const [b, w] of [[a.m, 16], [a.f, 3]]) { b.clearUpdateRanges(); b.addUpdateRange(0, a.n * w); b.needsUpdate = a.n > 0; }
    }
  };
  return { group, tick, dispose: () => { for (const l of arten.values()) for (const a of l) for (const t of a.teile) t.dispose(); for (const g of eigene) g.dispose(); } };
}
