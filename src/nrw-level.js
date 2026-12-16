import * as THREE from 'three';
import { pointInPoly, closestOnPoly } from './poly2d.js';
import { MUCH_SHOPS, SHOP_TOP, drawShopAtlas, loadShopPhotos, shopPhotoOf, fotoMass, ladenfrontenStand } from './much-shops.js?v=23';
import { buildMuchLandmarks, muchWallTextures } from './much-landmarks.js?v=2';
import { ARAL, aralLadenHoehen, buildMuchTankstelle } from './much-tankstelle.js?v=2';
import { loadCTreePack, buildCTreeInstances } from './tree-pack.js?v=1';

/**
 * NRW-Geobasisdaten → echte Kulisse (Daten aus tools/nrw_fetch.py, Ordner assets/nrw/<ort>/):
 *  - Gelände aus DGM1 (1-m-Raster), belegt mit dem Luftbild (DOP)
 *  - Gebäude aus dem 3D-Gebäudemodell LoD2: echte Grundrisse, Höhen und Dachformen;
 *    Dächer zeigen das echte Luftbild, Fassaden sind stilisiert (Gebäudefunktion → Fassadentyp)
 *  - Bäume an den echten Standorten (DOM1 − DGM1), Kronenfarbe aus dem Luftbild
 * Daten: Geobasis NRW, Datenlizenz Deutschland – Zero – 2.0.
 *
 * Leistung (große Spielfläche, schwache GPUs – dort kostet jeder Draw-Call spürbar GPU-Zeit):
 *  - Gelände in 64-m-Kacheln mit 4 Detailstufen (1/2/4/8 m) je nach Abstand; Schürzen verdecken Risse
 *  - Häuser (Wände + Dächer) je 128-m-Kachel in EINEM Mesh: Fassaden aus einem Textur-Array,
 *    Dächer aus dem Luftbild, beides im selben Shader → 1 Draw-Call pro Kachel
 *  - Bäume (Kronen + Stämme) je Kachel zu einem Mesh gebacken, ferne Kacheln mit groben Kronen ohne Stämme
 *  - Lambert- statt PBR-Material für Boden, Häuser, Bäume (matte Flächen sehen gleich aus, kosten weniger)
 *  - Schuss-Treffer gegen unsichtbare Einzelgebäude-Hüllen statt gegen die großen Kachel-Meshes
 *
 * Hilfsfunktionen kommen per Parameter aus osm-level.js (kein Zirkel-Import).
 */
const _cp = { x: 0, z: 0, d2: 0 };
const LOKAL = ['localhost', '127.0.0.1', '::1', ''].includes(location.hostname);
// ?backen=1 (nur lokal): Ladenfronten frisch malen und das Bild für tools/ladenfronten_backen.mjs bereitlegen
const BACKEN = LOKAL && new URLSearchParams(location.search).get('backen') === '1';
const CACHE = new Map();          // pro Datenordner: Rohdaten, Texturen, Materialien

const CHUNK = 64;                         // Geländekachel (m)
const LOD_STEP = [1, 2, 4, 8];            // Rasterweite je Detailstufe (m)
const LOD_DIST = [40, 110, 220];          // Abstand Kamera → Kachelrand, ab dem die nächste Stufe gilt
const SKIRT = 3;                          // Schürzentiefe (m) gegen Risse zwischen Detailstufen
// Haus-/Baum-Kacheln: ~110–130 m (Teiler des Feinrasters) → wenige Meshes, trotzdem gutes Wegschneiden außerhalb des Blickfelds
const TREE_HI = 120;                      // Bäume mit Stämmen + feinen Kronen bis zu diesem Kachelabstand (m)
const WALL_LAYERS = [
  'house',           // 0
  'house2',          // 1
  'slate',           // 2
  'fachwerk',        // 3
  'plain',           // 4
  'garage',          // 5
  'church',          // 6 (St. Martinus Altrosa)
  'fachwerk_shop',   // 7 (neutrales Fachwerk mit Ladenlokal im EG)
  'slate_shop',      // 8 (neutraler Schiefer mit Ladenlokal im EG)
  'shop_sparkasse',  // 9 (Kreissparkasse, Dr.-Wirtz-Str. 4)
  'brick',           // 10 (Klinker, z. B. Hauptstraße 24)
  'bank_eg',         // 11 (VR-Bank: Glas-Erdgeschoss mit Blende, 3,6-m-Geschosse)
  'bank_og',         // 12 (VR-Bank: Obergeschoss mit mintgrünen Paneelen – nur über bank_eg erreichbar)
  'fachwerk_gable',  // 13 (Bergischer Fachwerk-Giebel mit genau 1 Rundglas)
  'slate_gable',     // 14 (Bergischer Schiefer-Giebel mit genau 1 Rundglas)
  'house_gable',     // 15 (Putz-Giebel mit genau 1 Rundglas)
  // Haustüren (osm-level.js): nie direkt als Ebene vergeben, der Shader nimmt sie im Erdgeschoss-Feld mit der Tür
  'house_door',      // 16 (zu 0)
  'house2_door',     // 17 (zu 1)
  'slate_door',      // 18 (zu 2)
  'fachwerk_door',   // 19 (zu 3)
  'brick_door',      // 20 (zu 10 Klinker)
  'klinker',         // 21 (gelber Klinker, Dr.-Wirtz-/Schmerbachstraße)
  'klinker_door',    // 22 (zu 21)
];
const L_CHURCH = WALL_LAYERS.indexOf('church'), L_BANK = WALL_LAYERS.indexOf('bank_eg'), L_BANK_OG = WALL_LAYERS.indexOf('bank_og');
const L_FW_GABLE = WALL_LAYERS.indexOf('fachwerk_gable'), L_SL_GABLE = WALL_LAYERS.indexOf('slate_gable'), L_HS_GABLE = WALL_LAYERS.indexOf('house_gable');
/** Geschosshöhe (Texturhöhe) und Achsbreite je Fassadenebene in Metern. */
const storeyOf = (layer) => (layer === L_CHURCH ? 8.0 : layer === L_BANK ? 3.6 : 2.9);
const bayOf = (layer) => (layer === 9 ? 5.5 : layer === L_CHURCH ? 4.0 : 3.0);
/**
 * Fassadenebenen, deren Kachel ein Fenster enthaelt. Nur fuer sie gilt Regel 1 aus CLAUDE.md:
 * die Wand muss auf GANZE Kacheln enden, sonst schneidet die Traufkante die oberste Fensterreihe durch.
 * Nicht dabei: 4 plain (fensterlos), 5 garage (Tor), 6 church (Shader klemmt die UV), 13-15 Giebel.
 */
const WINDOWED = new Set([0, 1, 2, 3, 7, 8, 9, 10, 11, 12, 21]);
const hasWindows = (layer) => WINDOWED.has(layer);
/** Zielhoehe einer Fensterreihe beim Aufteilen einer Wand in ganze Geschosse. */
const storeyTargetOf = (layer) => (layer === L_BANK || layer === L_BANK_OG ? 3.6 : 2.85);
// Ebenen 7–9 haben ein Ladenlokal im EG (der Shader teilt EG / Obergeschosse), 9 im breiten 5,5-m-Raster.
// Die echten Läden der Hauptstraße bekommen stattdessen eine eigene Ladenfront (src/much-shops.js).
/** Wohnhaus-Ebenen, die eine Haustür bekommen können, und die Ebene mit ihrer Tür-Kachel. */
const DOOR_OF = { 0: 'house_door', 1: 'house2_door', 2: 'slate_door', 3: 'fachwerk_door', 10: 'brick_door', 21: 'klinker_door' };
const hasDoor = (layer) => DOOR_OF[layer] !== undefined;
const ROOF_LAYER = WALL_LAYERS.length;     // Ebene >= ROOF_LAYER = Dach: Farbe aus dem Luftbild
const ROOF_TINT = new THREE.Color('#d2d2d2');   // Luftbild leicht abdunkeln (wie der Boden)

export { WALL_LAYERS, styleFor, wallArrayTexture, buildingMaterial, TBuf, addWall, addBuildingWalls, addRoof, facesOut, seedOf, frontHeights };

/**
 * Bilder als ImageBitmap laden: der Browser entpackt sie neben dem Hauptfaden. Ein <img> entpackt er für WebGL
 * beim Hochladen noch einmal, mitten im Bild (beim 4096er-Luftbild und dem Ladenfronten-Bild spürbar). Wie in
 * three.js' GLTFLoader: Safari vor 17 und Firefox vor 98 nehmen weiter <img>.
 * flipY wirkt bei ImageBitmap nicht: die Bitmap wird schon kopfüber entpackt (kopfueber = true).
 */
const BITMAP = (() => {
  if (typeof createImageBitmap === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const safari = /^((?!chrome|android).)*safari/i.test(ua), sv = +(ua.match(/Version\/(\d+)/)?.[1] ?? -1);
  const ff = ua.indexOf('Firefox') > -1, fv = +(ua.match(/Firefox\/([0-9]+)\./)?.[1] ?? -1);
  return !(safari && sv < 17) && !(ff && fv < 98);
})();
async function bildTextur(url) {
  if (BITMAP) {
    const blob = await fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.blob(); });
    const bmp = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const tex = new THREE.Texture(bmp);
    tex.flipY = false;
    tex.needsUpdate = true;
    return { tex, blob, kopfueber: true };
  }
  const img = new Image();
  img.src = url;
  await img.decode();
  const tex = new THREE.Texture(img);
  tex.needsUpdate = true;
  return { tex, blob: null, kopfueber: false };
}
async function loadTex(url, aniso) {
  const b = await bildTextur(url);
  const t = b.tex;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return b;
}
/** Kleiner Farb-Sampler über ein Luftbild (für Baumkronen). b: Ergebnis von loadTex. */
async function samplerFrom(b, size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  // aufrecht und schon verkleinert entpacken lassen (neben dem Hauptfaden), sonst das Bild selbst
  const klein = b.blob ? await createImageBitmap(b.blob, { resizeWidth: size, resizeHeight: size, resizeQuality: 'medium' }) : b.tex.image;
  g.drawImage(klein, 0, 0, size, size);
  if (b.blob) klein.close();
  const d = g.getImageData(0, 0, size, size).data;
  return (u, v, out) => {
    const x = Math.min(size - 1, Math.max(0, (u * size) | 0)), y = Math.min(size - 1, Math.max(0, (v * size) | 0));
    const i = (y * size + x) * 4;
    return out.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
  };
}

/** Stand der Luftbilder: bei neuen Bildern hochzählen, sonst zeigt der Browser die alten aus dem Zwischenspeicher. */
export const LUFTBILD_V = '?v=3';

async function loadData(dir) {
  if (CACHE.has(dir)) return CACHE.get(dir);
  const ok = (r) => { if (!r.ok) throw new Error(`${r.url}: HTTP ${r.status}`); return r; };
  const [meta, terrain, bj] = await Promise.all([
    fetch(dir + 'meta.json' + LUFTBILD_V).then(ok).then(r => r.json()),
    fetch(dir + 'terrain.bin').then(ok).then(r => r.arrayBuffer()),
    fetch(dir + 'buildings.json').then(ok).then(r => r.json()),
  ]);
  const [nearB, farB] = await Promise.all([loadTex(dir + meta.dop.near.file + LUFTBILD_V, 8), loadTex(dir + meta.dop.far.file + LUFTBILD_V, 4)]);
  const [sNear, sFar] = await Promise.all([samplerFrom(nearB), samplerFrom(farB)]);
  const near = nearB.tex, far = farB.tex;
  const photo = { color: '#d2d2d2' };
  const data = {
    meta, q: new Uint16Array(terrain), buildings: bj.b,
    tex: { near, far }, kopfueber: nearB.kopfueber,    // kopfueber: Luftbilder kopfüber entpackt (für die Karte)
    sample: { near: sNear, far: sFar },
    mat: {
      groundNear: new THREE.MeshLambertMaterial({ map: near, ...photo }),
      groundFar: new THREE.MeshLambertMaterial({ map: far, ...photo }),
      groundOuter: new THREE.MeshLambertMaterial({ map: far, ...photo, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }),
      trees: new THREE.MeshLambertMaterial({ vertexColors: true }),
      hull: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),     // Trefferhüllen (nie gezeichnet)
    },
  };
  CACHE.set(dir, data);
  return data;
}

/**
 * Häuser-Material: Fassaden (Textur-Array, je 256×256 aus osm-level.js) und Dächer (Luftbild) in EINEM
 * Shader. Bei Ladenlokalen teilt der Shader automatisch: Erdgeschoss = Schaufenster & Tür,
 * Obergeschosse = echter bergischer Schiefer oder Fachwerk.
 */
function buildingMaterial(arr, dop) {
  const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);   // sorgt nur für UV-Varyings
  dummy.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({ map: dummy, vertexColors: true });   // einseitig: Wände sind nach außen ausgerichtet
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.wallArray = { value: arr };
    sh.uniforms.dopMap = { value: dop };
    // door: 0 = keine Haustür an dieser Wand, sonst Nummer des Erdgeschoss-Felds mit der Tür + 1 (TBuf.door).
    // Fehlt das Attribut (andere Geometrie), liest WebGL 0 → keine Tür.
    // vRoofP/vRoofN: Lage und Neigung der Dachfläche für das Ziegelmuster (Mesh steht im Ursprung).
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float layer;\nattribute float door;\nvarying float vLayer;\nvarying float vDoor;\nvarying vec3 vRoofP;\nvarying vec3 vRoofN;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvLayer = layer;\n\tvDoor = door;\n\tvRoofP = position;\n\tvRoofN = normal;');
    const doorOf = (l) => WALL_LAYERS.indexOf(DOOR_OF[l]);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform highp sampler2DArray wallArray;\nuniform sampler2D dopMap;\nvarying float vLayer;\nvarying float vDoor;\nvarying vec3 vRoofP;\nvarying vec3 vRoofN;')
      .replace('#include <map_fragment>', [
        'vec4 wallTexel;',
        'if (vLayer >= 6.5 && vLayer < 9.5) {',
        '  // Ladenlokale: Erdgeschoss (0 bis 2,9 m) = Schaufenster und Eingang',
        '  if (vMapUv.y < 1.0) {',
        '    wallTexel = texture( wallArray, vec3( fract(vMapUv.x), clamp(vMapUv.y, 0.0, 0.999), vLayer ) );',
        '  } else {',
        '    // Obergeschosse: bergischer Schiefer (2) oder Fachwerk (3) im 3-m-Raster',
        '    float upperLayer = (vLayer >= 7.5 && vLayer < 8.5) ? 2.0 : 3.0;',
        '    float upperU = (vLayer >= 8.5) ? fract(vMapUv.x * (5.5 / 3.0)) : fract(vMapUv.x);',
        '    wallTexel = texture( wallArray, vec3( upperU, fract(vMapUv.y), upperLayer ) );',
        '  }',
        `} else if (abs(vLayer - ${L_CHURCH}.0) < 0.5) {`,
        '  // Kirche: eine Kachel = 4 m × 8 m ab Sockel, darüber glatter Putz (oberste Zeile)',
        `  wallTexel = texture( wallArray, vec3( vMapUv.x, clamp(vMapUv.y, 0.004, 0.996), ${L_CHURCH}.0 ) );`,
        `} else if (abs(vLayer - ${L_BANK}.0) < 0.5) {`,
        '  // Bank: unterstes Geschoss ab Straßenniveau = Glas-Erdgeschoss, alle anderen = Obergeschoss',
        '  bool eg = vMapUv.y >= 0.0 && vMapUv.y < 1.0;',
        `  wallTexel = texture( wallArray, vec3( vMapUv.x, eg ? clamp(vMapUv.y, 0.0, 0.999) : fract(vMapUv.y), eg ? ${L_BANK}.0 : ${L_BANK_OG}.0 ) );`,
        '} else {',
        `  float wl = min( vLayer, ${ROOF_LAYER - 1}.0 );`,
        '  // Haustür: im Erdgeschoss (v 0..1) genau in dem Feld, das die Wand mitbekommen hat',
        '  if (vDoor > 0.5 && vMapUv.y >= 0.0 && vMapUv.y < 1.0 && abs(floor(vMapUv.x) + 1.0 - vDoor) < 0.5) {',
        ...Object.keys(DOOR_OF).map((l) => `    if (abs(vLayer - ${l}.0) < 0.5) wl = ${doorOf(l)}.0;`),
        '  }',
        '  wallTexel = texture( wallArray, vec3( vMapUv, wl ) );',
        '}',
        '\tvec4 roofTexel = texture( dopMap, vMapUv );',
        `\tif (vLayer > ${ROOF_LAYER - 1}.5) {`,
        '\t  // Ziegel aus der Nähe: Reihen quer zum Gefälle, versetzte Ziegel, Schatten unter jeder Reihe.',
        '\t  // Die Farbe bleibt das Luftbild; aus der Ferne (Muster kleiner als ein Bildpunkt) blendet es aus.',
        '\t  vec3 rn = normalize( vRoofN );',
        '\t  float hl = length( rn.xz );',
        '\t  if (hl > 0.08 && abs( rn.y ) > 0.15) {',
        '\t    vec2 dn = rn.xz / hl;                                   // Gefälle (waagrecht, nach unten)',
        '\t    float up = -dot( vRoofP.xz, dn ) / abs( rn.y );         // Meter die Dachfläche hinauf',
        '\t    float along = dot( vRoofP.xz, vec2( -dn.y, dn.x ) );    // Meter entlang der Traufe',
        '\t    float cv = up / 0.33, ci = floor( cv ), cf = cv - ci;',
        '\t    float cu = along / 0.27 + 0.5 * mod( ci, 2.0 ), ti = floor( cu ), tf = cu - ti;',
        '\t    float rnd = fract( sin( dot( vec2( ti, ci ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );',
        '\t    float shade = 1.0 + 0.07 * ( 1.0 - cf ) - 0.34 * smoothstep( 0.72, 1.0, cf );',
        '\t    shade *= mix( 0.8, 1.0, smoothstep( 0.0, 0.07, tf ) * smoothstep( 1.0, 0.93, tf ) );',
        '\t    shade *= 0.9 + 0.18 * rnd;',
        '\t    float fw = max( fwidth( cv ), fwidth( cu ) );',
        '\t    roofTexel.rgb *= mix( 1.0, shade, 1.0 - smoothstep( 0.25, 0.6, fw ) );',
        '\t  }',
        '\t  diffuseColor *= roofTexel;',
        '\t} else {',
        '\t  diffuseColor *= wallTexel;',
        '\t}',
      ].join('\n'));
  };
  mat.customProgramCacheKey = () => 'nrw-building';
  return mat;
}

/** Alle Fassaden-Texturen als Textur-Array (eine Ebene je Fassadentyp). */
function wallArrayTexture(T) {
  const S = 256, n = WALL_LAYERS.length;
  const data = new Uint8Array(S * S * 4 * n);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true });
  WALL_LAYERS.forEach((key, li) => {
    g.clearRect(0, 0, S, S);
    const img = T[key]?.image;
    if (img) g.drawImage(img, 0, 0, S, S);
    const src = g.getImageData(0, 0, S, S).data;
    for (let y = 0; y < S; y++) {     // Zeilen spiegeln wie flipY bei Canvas-Texturen
      data.set(src.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), (li * S + y) * S * 4);
    }
  });
  const arr = new THREE.DataArrayTexture(data, S, S, n);
  arr.format = THREE.RGBAFormat; arr.type = THREE.UnsignedByteType;
  arr.colorSpace = THREE.SRGBColorSpace;
  arr.wrapS = arr.wrapT = THREE.RepeatWrapping;
  arr.magFilter = THREE.LinearFilter; arr.minFilter = THREE.LinearMipmapLinearFilter;
  arr.generateMipmaps = true; arr.anisotropy = 4;
  arr.needsUpdate = true;
  return arr;
}

/** Nicht-indizierte Geometrie (Ikosaeder) → indiziert, mit weichen Normalen (= Richtung vom Mittelpunkt). */
function indexedSphere(geo) {
  const p = geo.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let k = map.get(key);
    if (k === undefined) { k = pos.length / 3; map.set(key, k); pos.push(x, y, z); }
    idx.push(k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = pos.slice();
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

/** Bäume einer Kachel zu einer Geometrie backen: [{geo, m4, col}] → BufferGeometry (Position, Normale, Farbe, Index). */
function bakeParts(parts) {
  let nv = 0, ni = 0;
  for (const pt of parts) { nv += pt.geo.attributes.position.count; ni += pt.geo.index.count; }
  if (!nv) return null;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const pt of parts) {
    const P = pt.geo.attributes.position, N = pt.geo.attributes.normal, I = pt.geo.index;
    nm.getNormalMatrix(pt.m4);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(pt.m4); pos.set([v.x, v.y, v.z], (vo + i) * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3);
      col.set([pt.col.r, pt.col.g, pt.col.b], (vo + i) * 3);
    }
    for (let i = 0; i < I.count; i++) idx[io + i] = I.getX(i) + vo;
    vo += P.count; io += I.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Feste Fassadentypen für einzelne Gebäude in Much (amtliche ALKIS-Adresse → Ebene aus WALL_LAYERS).
 * Die Läden der Hauptstraße mit eigener Ladenfront stehen in src/much-shops.js.
 */
export const MUCH_BY_ADDRESS = {
  // St. Martinus Kirche: Altrosa, romanische Rundbogenfenster (der Turm kommt aus src/much-landmarks.js)
  'Kirchplatz 1': { style: 'church', name: 'St. Martinus' },

  // Kreissparkasse
  'Dr.Wirtz-Straße 4': { style: 'shop_sparkasse', name: 'Kreissparkasse' },
  'Dr. Wirtz-Straße 4': { style: 'shop_sparkasse', name: 'Kreissparkasse' },

  // Nach Svens Street-View-Bildern (16.12.2026, vonmir/), nur als Vorlage für Bauart und Farbe.
  // Nur Häuser, die auf den Bildern sicher zu erkennen sind (Hausnummer am Haus, Schild, Lage).
  // Post (Dr.-Wirtz-Straße 23) und REWE/ALDI (Wahnbachtalstraße 3) haben eine gezeichnete Front in much-shops.js.
  'Hauptstraße 2': { style: 'house', tint: '#ffffff' },          // weißer Rauputz, Natursteinrahmen um die Tür
  'Hauptstraße 5': { style: 'house2', tint: '#aebdc8' },         // blaugrau, weiße Lisenen, braune Läden
  'Hauptstraße 55': { style: 'house2', tint: '#ffffff' },        // Rathaus: weiß verputzt
  'Hauptstraße 57': { style: 'house2', tint: '#ffffff' },
  'Hauptstraße 63': { style: 'house2', tint: '#ffffff' },        // Neubau, weiß, Glasbalkone
  'Hauptstraße 76': { style: 'house2', tint: '#ffffff' },        // weißer Wohnblock mit Glas-Treppenhaus
  'Hauptstraße 76a': { style: 'house2', tint: '#f0dfa4' },       // gelber Wohnblock daneben
  'Dr.Wirtz-Straße 38': { style: 'house2', tint: '#ffffff' },    // Kita Mucher Pänz: weiß, graue Bänder
  'Wahnbachtalstraße 8': { style: 'house2', tint: '#ffffff' },   // gegenüber REWE: weißer Neubau
  'Marienfelder Straße 4': { style: 'house2', tint: '#ffffff' }, // Wohnhaus neben der Tankstelle
  'Marienfelder Straße 2': { style: 'house2', tint: '#ffffff' }, // Aral-Tankstelle: weißes Haus (much-tankstelle.js)
};

/**
 * Bauarten je Straße nach Svens Street-View-Bildern (16.12.2026): [Fassade, Anteil, Farbtöne].
 * Gilt für Häuser ohne eigenen Eintrag oben; Farbtöne fehlen → wie bisher je Fassade.
 */
const WEISS = ['#ffffff', '#f8f8f5', '#f1f2f0'];
const CREME = ['#f6efdc', '#f3e7c6'];
const GELB = ['#f0dfa4', '#f3e6b5'];
const MIX_DR_WIRTZ = [['house2', 34, WEISS], ['house', 16, WEISS], ['klinker', 18, ['#ffffff']], ['brick', 14, ['#ffffff']],
  ['slate', 10], ['fachwerk', 8]];
const MIX_HAUPT_AUSSEN = [['house2', 22, WEISS], ['house', 16, [...WEISS, ...GELB, '#e8d3cc']], ['fachwerk', 24],
  ['brick', 16, ['#ffffff']], ['slate', 14], ['klinker', 8, ['#ffffff']]];
const MIX_ALTSTADT = [['slate', 34], ['fachwerk', 26], ['house', 22, [...WEISS, ...CREME, '#c75b52']], ['brick', 18, ['#ffffff']]];
const MIX_SCHWEIZ = [['house', 30, WEISS], ['house2', 18, [...WEISS, '#aebdc8']], ['fachwerk', 32], ['slate', 20]];
const MIX_KLOSTER = [['house2', 30, WEISS], ['house', 20, CREME], ['brick', 25, ['#ffffff']], ['slate', 15], ['fachwerk', 10]];
const MUCH_STRASSEN = {
  'Dr.Wirtz-Straße': MIX_DR_WIRTZ, 'Schmerbachstraße': MIX_DR_WIRTZ,
  'Hauptstraße': MIX_HAUPT_AUSSEN,                 // nur außerhalb der Ladenstraße (Nr. 10–54), siehe styleFor
  'Lindenstraße': MIX_ALTSTADT, 'Lindenweg': MIX_ALTSTADT, 'Kirchstraße': MIX_ALTSTADT, 'Kirchplatz': MIX_ALTSTADT,
  'In der Schweiz': MIX_SCHWEIZ, 'Wahnbachtalstraße': MIX_SCHWEIZ, 'Marienfelder Straße': MIX_SCHWEIZ,
  'Klosterstraße': MIX_KLOSTER,
};
let MUCH_ORT = false;   // Straßenmischungen und Kirchenregel nur in Much (buildNrwLevel setzt das je Karte)
const adressEintrag = (b) => {
  const addr = typeof b === 'object' ? b?.addr : null;
  return addr ? (MUCH_BY_ADDRESS[addr.replace('Dr. ', 'Dr.')] || MUCH_BY_ADDRESS[addr] || null) : null;
};
const hauptstrMitte = (b) => {
  if (!MUCH_ORT) return true;
  const nr = parseInt(b?.nr, 10);
  return !Number.isFinite(nr) || (nr >= 10 && nr <= 54);
};
const strassenMix = (b) => {
  const street = typeof b === 'object' ? b?.street : null;
  if (!MUCH_ORT || !street || !MUCH_STRASSEN[street]) return null;
  if (street === 'Hauptstraße' && hauptstrMitte(b)) return null;
  return MUCH_STRASSEN[street];
};
/**
 * Altrosa Kirchenfassade nur an St. Martinus (Kirchplatz) und ihren Anbauten. Die evangelische Kirche an der
 * Schulstraße ist laut Svens Bildern weiß verputzt (Satteldach, Turm mit Schallfenstern).
 */
function nahStMartinus(b) {
  if (!MUCH_ORT) return true;
  const g = typeof b === 'object' ? b?.g?.[0] : null;
  if (!g) return true;
  let x = 0, z = 0;
  for (let i = 0; i < g.length; i += 2) { x += g[i]; z += g[i + 1]; }
  x /= g.length / 2; z /= g.length / 2;
  return Math.hypot(x - 400, z + 12) < 45;
}
/** Farbton für ein Haus aus den Bildern (Adresse oder Straßenmischung), sonst null. */
function muchTint(b, style, rng) {
  const cfg = adressEintrag(b);
  if (cfg && typeof cfg === 'object' && cfg.tint) return cfg.tint;
  const kl = parseInt(String(b?.fn || '').split('_')[1], 10);
  if (style === 'plain' && kl >= 3040 && kl <= 3049) return '#ffffff';     // Kirchen außer St. Martinus
  const mix = strassenMix(b);
  const e = mix && mix.find(m => m[0] === style);
  return e && e[2] ? e[2][(rng() * e[2].length) | 0] : null;
}

/** ALKIS-Gebäudefunktion (LoD2 "function") + Adress-Matching → Fassadentyp. */
function styleFor(b, rng) {
  // 1. Zuerst exakte Adresse prüfen (nur dort, wo der echte Laden steht!)
  const addr = typeof b === 'object' ? b?.addr : null;
  if (addr) {
    const normAddr = addr.replace('Dr. ', 'Dr.');
    if (MUCH_BY_ADDRESS[normAddr] || MUCH_BY_ADDRESS[addr]) {
      const cfg = MUCH_BY_ADDRESS[normAddr] || MUCH_BY_ADDRESS[addr];
      return typeof cfg === 'string' ? cfg : cfg.style;
    }
  }

  const fn = typeof b === 'string' ? b : (b?.fn || '');
  const [cls, code] = fn.split('_');
  const c = parseInt(code, 10) || 0;

  if (cls !== '31001') return 'plain';                       // Überdachungen, Carports, Bauwerke
  if (c >= 2460 && c <= 2465) return 'garage';
  if (c >= 3040 && c <= 3049) return nahStMartinus(b) ? 'church' : 'plain';   // andere Kirchen: weiß (muchTint)

  // 2. Ladenstraße (Hauptstraße Nr. 10–54): fast alles Bergisches Fachwerk mit Ladenlokal im EG
  // (Schaufenster & Tür), neutral gestaltet ohne Duplikate von Geschäftsnamen. Weiter oben und unten stehen laut
  // Svens Bildern Wohnblöcke, Klinker-, Putz- und Fachwerkhäuser ohne Läden (Straßenmischung unten).
  const street = typeof b === 'object' ? b?.street : null;
  if ((street === 'Hauptstraße' || street === 'Hauptstrasse') && hauptstrMitte(b)) {
    if (c === 3010 || c === 3012) return 'slate';            // Rathaus / Verwaltung (Schiefer)
    // ~78% Bergisches Fachwerk mit Ladenlokal, ~22% Bergischer Schiefer mit Ladenlokal
    return rng() < 0.78 ? 'fachwerk_shop' : 'slate_shop';
  }

  // 2b. Straßen, die Sven fotografiert hat: Mischung nach den Bildern (Wohn- und Mischgebäude)
  const mix = strassenMix(b);
  if (mix && c >= 1000 && c < 2000) {
    let w = rng() * mix.reduce((s, m) => s + m[1], 0);
    for (const m of mix) { w -= m[1]; if (w <= 0) return m[0]; }
    return mix[mix.length - 1][0];
  }

  // 3. Andere Straßen: Wohnhäuser wie in Much – meist verputzt, dazu Schiefer, wenig Fachwerk, ein paar Klinker
  // (Sven, 16.12.2026: vorher 45 % Fachwerk, „fast jedes Haus Fachwerk“)
  const resi = () => {
    const w = rng();
    return w < 0.15 ? 'fachwerk' : w < 0.40 ? 'slate' : w < 0.67 ? 'house' : w < 0.94 ? 'house2' : 'brick';
  };

  if (c >= 1100 && c < 1200) return 'fachwerk_shop';         // Wohnen + Gewerbe (neutrales Ladenlokal)
  if (c >= 1000 && c < 2000) return resi();
  if (c >= 2700 && c < 2800) return 'plain';                 // Landwirtschaft
  if (c >= 2000) return 'plain';
  return 'house2';
}

function newell(p) {
  let nx = 0, ny = 0, nz = 0;
  const n = p.length / 3;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const xi = p[i * 3], yi = p[i * 3 + 1], zi = p[i * 3 + 2], xj = p[j * 3], yj = p[j * 3 + 1], zj = p[j * 3 + 2];
    nx += (yi - yj) * (zi + zj); ny += (zi - zj) * (xi + xj); nz += (xi - xj) * (yi + yj);
  }
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}
function triangulate3D(p, nrm) {
  const ax = Math.abs(nrm[0]), ay = Math.abs(nrm[1]), az = Math.abs(nrm[2]);
  const pts = [];
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    pts.push(ay >= ax && ay >= az ? new THREE.Vector2(x, z) : ax >= az ? new THREE.Vector2(z, y) : new THREE.Vector2(x, y));
  }
  return THREE.ShapeUtils.triangulateShape(pts, []);
}
const vtx = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];

/** Dreiecke sammeln (Position, UV, Farbe, optional Textur-Ebene) → BufferGeometry. */
class TBuf {
  // door: wird beim Ausgeben einer Wand gesetzt (Feld mit Haustür + 1, 0 = keine), doorReq: diese Wand soll eine
  // Haustür bekommen ({ done } – genau eine je Haus, s. addBuildingWalls und emitWallPart)
  constructor(layered = false) { this.p = []; this.u = []; this.c = []; this.l = layered ? [] : null; this.d = layered ? [] : null; this.door = 0; this.doorReq = null; }
  tri(a, b, c, ua, ub, uc, col, hint, layer = 0) {
    if (hint) {   // Wicklung an der Polygon-Normale ausrichten
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    const r = col ? col.r : 1, g = col ? col.g : 1, bl = col ? col.b : 1;
    this.c.push(r, g, bl, r, g, bl, r, g, bl);
    if (this.l) this.l.push(layer, layer, layer);
    if (this.d) this.d.push(this.door, this.door, this.door);
  }
  mesh(material) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.l) g.setAttribute('layer', new THREE.Float32BufferAttribute(this.l, 1));
    if (this.d) g.setAttribute('door', new THREE.Float32BufferAttribute(this.d, 1));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

/** Teilt ein 3D-Wandpolygon horizontal bei y = yCut (Sutherland-Hodgman). */
function splitWallY(p, yCut, keepAbove) {
  const out = [];
  const n = p.length / 3;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = p[i * 3], ay = p[i * 3 + 1], az = p[i * 3 + 2];
    const bx = p[j * 3], by = p[j * 3 + 1], bz = p[j * 3 + 2];
    const inA = keepAbove ? ay >= yCut - 1e-4 : ay <= yCut + 1e-4;
    const inB = keepAbove ? by >= yCut - 1e-4 : by <= yCut + 1e-4;
    if (inA) out.push(ax, ay, az);
    if (inA !== inB && Math.abs(by - ay) > 1e-5) {
      const t = (yCut - ay) / (by - ay);
      out.push(ax + t * (bx - ax), yCut, az + t * (bz - az));
    }
  }
  return dedupRing(out);
}

/** Doppelte Nachbarpunkte (< 2 cm) aus einem geschnittenen Polygon entfernen, auch zwischen letztem und erstem. */
function dedupRing(out) {
  const dedup = [];
  for (let i = 0; i < out.length; i += 3) {
    const m = dedup.length;
    if (m === 0 || Math.hypot(out[i] - dedup[m - 3], out[i + 1] - dedup[m - 2], out[i + 2] - dedup[m - 1]) > 0.02) {
      dedup.push(out[i], out[i + 1], out[i + 2]);
    }
  }
  if (dedup.length >= 9 && Math.hypot(dedup[0] - dedup[dedup.length - 3], dedup[1] - dedup[dedup.length - 2], dedup[2] - dedup[dedup.length - 1]) <= 0.02) {
    dedup.length -= 3;
  }
  return dedup;
}

/** Teilt ein 3D-Wandpolygon senkrecht bei u = uCut (u = (x·hx + z·hz) / hl wie in emitWallPart). */
function splitWallU(p, hx, hz, hl, uCut, keepAbove) {
  const out = [];
  const n = p.length / 3;
  const uOf = (i) => (p[i * 3] * hx + p[i * 3 + 2] * hz) / hl;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ua = uOf(i), ub = uOf(j);
    const inA = keepAbove ? ua >= uCut - 1e-4 : ua <= uCut + 1e-4;
    const inB = keepAbove ? ub >= uCut - 1e-4 : ub <= uCut + 1e-4;
    if (inA) out.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    if (inA !== inB && Math.abs(ub - ua) > 1e-5) {
      const t = (uCut - ua) / (ub - ua);
      out.push(p[i * 3] + t * (p[j * 3] - p[i * 3]), p[i * 3 + 1] + t * (p[j * 3 + 1] - p[i * 3 + 1]), p[i * 3 + 2] + t * (p[j * 3 + 2] - p[i * 3 + 2]));
    }
  }
  return dedupRing(out);
}

/**
 * Fensterbereich einer Fassadenkachel (Kachel-Koordinaten 0…1, v von unten) samt den 10 % Wand ringsum aus
 * Regel 1 (CLAUDE.md): [u0, u1, v0, v1]. Gemessen an den gemalten Kacheln:
 *  - windowBay in osm-level.js (128 px): Klappläden x 17–111, Fenster mit Fensterbank y 32–96 (64 px hoch)
 *    → mit Läden (house, slate) u 0,059–0,941; ohne Läden (house2, fachwerk, brick: Bank x 38–90) u 0,256–0,744;
 *    v jeweils 0,20–0,80
 *  - Ladenlokal im EG (fachwerk_shop, slate_shop, shop_sparkasse, 256 px): Schaufenster und Tür reichen bis an den
 *    Boden und fast über die ganze Breite → u 0–1, v 0 bis Oberkante + 10 % (0,727 / 0,739 / mit Schild 1)
 *  - Bank (much-landmarks.js, Kachel 3 m × 3,6 m): EG-Glas x 0,12–2,88 m, y 0,35–2,85 m → u 0–1, v 0,028–0,861;
 *    OG-Fenster mit Bank x 0,3–2,3 m, y 0,85–2,75 m → u 0,033–0,833, v 0,167–0,817
 * k = Geschossreihe der Kachel (0 = Erdgeschoss). null = diese Kachel hat kein Fenster.
 */
const ZONE_KLAPP = [0.059, 0.941, 0.2, 0.8], ZONE_OHNE = [0.256, 0.744, 0.2, 0.8];
function windowZone(layer, k) {
  switch (layer) {
    case 0: case 2: return ZONE_KLAPP;
    case 1: case 3: case 10: return ZONE_OHNE;
    // Läden: unter dem EG (k < 0) klemmt der Shader auf die unterste Pixelzeile = Sockel ohne Fenster
    case 7: return k < 0 ? null : k === 0 ? [0, 1, 0, 0.727] : ZONE_OHNE;
    case 8: return k < 0 ? null : k === 0 ? [0, 1, 0, 0.739] : ZONE_KLAPP;
    case 9: return k < 0 ? null : k === 0 ? [0, 1, 0, 1] : [0, 1, 0.2, 0.8];
    case L_BANK: return k === 0 ? [0, 1, 0.028, 0.861] : [0.033, 0.833, 0.167, 0.817];
    case L_BANK_OG: return [0.033, 0.833, 0.167, 0.817];
    default: return null;
  }
}
/** Ladenfront und Bank-Glas im EG sind für den Gehweg gemacht: das Gelände davor schneidet sie nicht an. */
const meetsStreet = (layer, k) => k === 0 && (layer === 7 || layer === 8 || layer === 9 || layer === L_BANK);
/**
 * Ebene für ruhige Wand ohne Fenster (schmaler Streifen links in der Kachel): der Giebel derselben Bauart.
 * Sparkasse (Obergeschosse Fachwerk) → Fachwerk-Giebel, Bank → mintgrünes Obergeschoss (der EG-Streifen
 * enthielte schon den Fensterrahmen), Klinker → eigener Streifen (Fenster erst ab u 0,26).
 */
const plainLayerOf = (layer) => (layer === 3 || layer === 7 || layer === 9) ? L_FW_GABLE
  : (layer === 2 || layer === 8) ? L_SL_GABLE : layer <= 1 ? L_HS_GABLE
  : (layer === L_BANK || layer === L_BANK_OG) ? L_BANK_OG : layer;

/**
 * Regel 1 (CLAUDE.md) für jede einzelne Fensterkachel: Das Fenster samt 10 % Wand ringsum muss ganz in der
 * Wandfläche liegen (nicht über Hauskante, Dachschräge, Naht oder Unterkante hinaus) und darf nicht hinter etwas
 * stecken, das direkt vor der Wand steht (Gelände, niedrigerer Teil desselben Hauses, Nachbarhaus). Sonst wird
 * genau diese Kachel ruhige Wand. Kachel (j, k) liegt bei u = au·(Fassaden-u) + bu ∈ [j, j+1], v = av·y + bv ∈ [k, k+1].
 * → null, wenn alle Fenster ganz sind, sonst { j0, j1, k0, k1, cols: je Spalte die gesperrten Reihen }.
 */
function blockedCells(us, p, umin, umax, ymin, ymax, au, bu, av, bv, layer, occ) {
  const n = us.length;
  const j0 = Math.floor(au * umin + bu + 1e-4), j1 = Math.ceil(au * umax + bu - 1e-4) - 1;
  const k0 = Math.floor(av * ymin + bv + 1e-4), k1 = Math.ceil(av * ymax + bv - 1e-4) - 1;
  if (j1 < j0 || k1 < k0 || (j1 - j0 + 1) * (k1 - k0 + 1) > 4000) return null;
  const inside = (u, y) => {                         // Punkt im Wandpolygon (Ebene u, y)?
    let c = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const yi = p[i * 3 + 1], yj = p[j * 3 + 1];
      if ((yi > y) !== (yj > y) && u < (us[j] - us[i]) * (y - yi) / (yj - yi) + us[i]) c = !c;
    }
    return c;
  };
  const E = 0.01;
  let any = false;
  const cols = [];
  for (let j = j0; j <= j1; j++) {
    const rows = [];
    for (let k = k0; k <= k1; k++) {
      const z = windowZone(layer, k);
      if (!z) continue;
      const ua = (j + z[0] - bu) / au, ub = (j + z[1] - bu) / au;
      const ya = (k + z[2] - bv) / av, yb = (k + z[3] - bv) / av;
      if (ub <= umin || ua >= umax || yb <= ymin || ya >= ymax) continue;   // Fenster ganz neben dem Wandstück
      // Rechteck im Polygon: alle vier Ecken drin und keine Polygonecke im Rechteck (dann schneidet keine Kante hinein)
      let ok = inside(ua + E, ya + E) && inside(ub - E, ya + E) && inside(ua + E, yb - E) && inside(ub - E, yb - E);
      for (let i = 0; ok && i < n; i++) {
        const y = p[i * 3 + 1];
        if (us[i] > ua + E && us[i] < ub - E && y > ya + E && y < yb - E) ok = false;
      }
      if (ok && occ) {
        // Angeschnitten: etwas davor ragt über die Unterkante. Steckt das Fenster samt Rand ganz dahinter
        // (Gelände oder Haus überall über der Oberkante), sieht man es nicht – dann bleibt die Fassade, wie sie ist.
        const o = occ(ua, ub), street = meetsStreet(layer, k);
        const cut = o.b > ya || (!street && o.t > ya);
        if (cut && (street ? o.bMin : o.hMin) < yb + 0.1) ok = false;
      }
      if (!ok) { rows.push(k); any = true; }
    }
    cols.push(rows);
  }
  return any ? { j0, j1, k0, k1, cols } : null;
}

/** Ebenes Polygon triangulieren und mit uv(x, y, z) in den Puffer legen (Wicklung zur Normale). */
function emitPolyUV(buf, hull, q, nrm, uv, tint, layer) {
  if (q.length < 9) return;
  for (const f of triangulate3D(q, nrm)) {
    const a = vtx(q, f[0]), b = vtx(q, f[1]), c = vtx(q, f[2]);
    buf.tri(a, b, c, uv(a[0], a[1], a[2]), uv(b[0], b[1], b[2]), uv(c[0], c[1], c[2]), tint, nrm, layer);
    hull.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }
}

/**
 * Wandstück mit gesperrten Kacheln ausgeben (s. blockedCells): Spalten mit denselben gesperrten Reihen zusammen,
 * darin die gesperrten Reihen als ruhige Wand (uvP auf plainLayer), alles andere mit dem Fassadenraster (uvF).
 * Geschnitten wird genau auf den Kachelgrenzen, so bleiben die übrigen Fenster ganz und in ihrer Reihe.
 */
function emitCells(buf, hull, p, nrm, hx, hz, hl, tint, C, au, bu, av, bv, uvF, layer, uvP, plainLayer) {
  const runs = [];
  for (let j = C.j0; j <= C.j1; j++) {
    const rows = C.cols[j - C.j0], key = rows.join(','), last = runs[runs.length - 1];
    if (last && last.key === key) last.j1 = j;
    else runs.push({ key, j0: j, j1: j, rows });
  }
  runs.forEach((R, ri) => {
    let piece = p;
    if (ri > 0) piece = splitWallU(piece, hx, hz, hl, (R.j0 - bu) / au, true);
    if (ri < runs.length - 1 && piece.length >= 9) piece = splitWallU(piece, hx, hz, hl, (R.j1 + 1 - bu) / au, false);
    if (piece.length < 9) return;
    if (!R.rows.length) { emitPolyUV(buf, hull, piece, nrm, uvF, tint, layer); return; }
    const blocked = new Set(R.rows);
    for (let k = C.k0; k <= C.k1;) {
      const state = blocked.has(k);
      let kEnd = k;
      while (kEnd < C.k1 && blocked.has(kEnd + 1) === state) kEnd++;
      let band = piece;
      if (k > C.k0) band = splitWallY(band, (k - bv) / av, true);
      if (kEnd < C.k1 && band.length >= 9) band = splitWallY(band, (kEnd + 1 - bv) / av, false);
      if (band.length >= 9) emitPolyUV(buf, hull, band, nrm, state ? uvP : uvF, tint, state ? plainLayer : layer);
      k = kEnd + 1;
    }
  });
}

/**
 * Erzeugt ein Dreiecks-Netz aus einem ebenen Wandpolygon innerhalb gemeinsamer Fassadengrenzen [U0, U1]
 * und ganzer Geschosshöhen bis ySpanTop – verhindert halbe Fenster an Dachschrägen/Nähten und
 * begrenzt Giebel- sowie Seitenwände einheitlich auf maximal 2 Fenster nebeneinander.
 * occ (optional, s. occluderAlong): was direkt vor der Wand steht – davon angeschnittene Fenster werden ruhige Wand.
 */
function emitWallPart(buf, hull, p, nrm, hx, hz, hl, y0, tint, layer, isSideOrGable, isGableCap, ySpanTop, U0, U1, noWin, storeyH, occ) {
  const n = p.length / 3;
  if (n < 3) return;
  const us = new Array(n);
  let umin = Infinity, umax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    us[i] = hl > 0.2 ? (p[i * 3] * hx + p[i * 3 + 2] * hz) / hl : 0;
    if (us[i] < umin) umin = us[i]; if (us[i] > umax) umax = us[i];
    const py = p[i * 3 + 1];
    if (py < ymin) ymin = py; if (py > ymax) ymax = py;
  }
  const fU0 = U0 !== undefined ? U0 : umin, fU1 = U1 !== undefined ? U1 : umax;
  const fW = fU1 - fU0;
  if (umax - umin < 0.05 || ymax - ymin < 0.05 || fW < 0.05) return;

  const isHouseOrShop = layer <= 4 || layer === 7 || layer === 8;
  const gableLayer = plainLayerOf(layer);
  let drawLayer = layer;
  let uvOf;

  if (isGableCap) {
    // Giebeldreieck: 1 zentriertes Rundglas/Giebelfenster auf gesamte Giebelbreite (oder ohne Fenster bei Pultschräge)
    const gh = Math.max(ySpanTop ? (ySpanTop - y0) : (ymax - ymin), 0.5);
    const yFloor = ySpanTop ? y0 : ymin;
    drawLayer = gableLayer;
    // Regel 1 (CLAUDE.md) fuer das Ochsenauge: der Kreis sitzt bei u = 0,5 / v = 1 - 86/128 der Kachel
    // mit Radius 14/128. Er muss ganz in der Giebelflaeche liegen und ringsum 10 % seiner Breite (= 0,2 R)
    // Wand haben, also der Kreis mit Radius 1,2 R ganz in der Flaeche liegen – auch ueber und unter ihm.
    // Bei flachen oder aussermittigen Giebeln schneidet die Dachschraege ihn sonst an, ein Gebaeude davor
    // kann ihn verdecken — dann lieber ein ruhiger Giebel ohne Fenster.
    const KR = 14 / 128, KRR = 1.2 * KR, KCU = 0.5, KCV = 1 - 86 / 128;
    let ohneGlas = noWin;
    if (!ohneGlas) {
      const uW = Math.max(fW, 0.2);
      if (KCV + KRR > 1 || KCV - KRR < 0) ohneGlas = true;
      // Exakt in Kachel-Koordinaten (so wird die Textur aufgezogen): der Mittelpunkt liegt in der Giebelfläche
      // und keine Kante kommt ihm näher als 1,2 R
      const tu = (i) => (us[i] - fU0) / uW, tv = (i) => (p[i * 3 + 1] - yFloor) / gh;
      let drin = false;
      for (let i = 0, j = n - 1; i < n && !ohneGlas; j = i++) {
        const ui = tu(i), vi = tv(i), uj = tu(j), vj = tv(j);
        if ((vi > KCV) !== (vj > KCV) && KCU < (uj - ui) * (KCV - vi) / (vj - vi) + ui) drin = !drin;
        const du = ui - uj, dv = vi - vj, L2 = du * du + dv * dv;
        const t = L2 > 1e-12 ? Math.max(0, Math.min(1, ((KCU - uj) * du + (KCV - vj) * dv) / L2)) : 0;
        if (Math.hypot(uj + t * du - KCU, vj + t * dv - KCV) < KRR) ohneGlas = true;
      }
      if (!drin) ohneGlas = true;
      if (!ohneGlas && occ) {
        const o = occ(fU0 + (KCU - KRR) * uW, fU0 + (KCU + KRR) * uW), yu = yFloor + (KCV - KRR) * gh;
        if (o.b > yu || o.t > yu) ohneGlas = true;
      }
    }
    // Ruhiger Streifen u 0,02–0,08: bleibt links vor jedem Fensterrahmen (Bank-OG: Rahmen ab u 0,10)
    uvOf = (i) => [
      ohneGlas ? 0.02 + ((us[i] - fU0) / Math.max(fW, 0.2)) * 0.06 : (us[i] - fU0) / Math.max(fW, 0.2),
      (p[i * 3 + 1] - yFloor) / gh,
    ];
  } else if (hasWindows(layer) && (noWin || (ySpanTop && (ySpanTop - y0) < 1.95 && (ymax - ymin) < 1.95))) {
    // Zu niedrige Wandstreifen (< 1,95 m) bekommen keine abgeschnittenen halben Fenster
    drawLayer = gableLayer;
    uvOf = (i) => [0.02 + ((us[i] - fU0) / Math.max(fW, 0.2)) * 0.06, (p[i * 3 + 1] - ymin) / Math.max(ymax - ymin, 0.5)];
  } else {
    let bays;
    if (isHouseOrShop) {
      if (isSideOrGable) bays = fW < 4.5 ? 1 : 2;
      else if (fW < 4.5) bays = 1;
      else if (fW <= 8.4) bays = 2;
      else bays = Math.max(2, Math.round(fW / 3.4));
    } else {
      bays = Math.max(1, Math.round(fW / bayOf(layer)));
    }
    const storey = storeyOf(layer);
    const yBase = (layer <= 4 && Math.abs(ymin - y0) > 0.85) ? ymin : (ymin > y0 + 0.85 ? ymin : y0);
    // Regel 1 (CLAUDE.md): Fassaden mit Fenstern werden auf GANZE Kacheln gestreckt. Sonst endet die
    // Wand mitten in einer Kachel und die Traufkante schneidet die oberste Fensterreihe durch.
    // storeyH ist die gemeinsame Reihenhoehe der ganzen Fassadenebene, damit koplanare Wandstuecke
    // unterschiedlicher Hoehe dieselben Fensterreihen bekommen.
    const yTop = ySpanTop !== undefined ? ySpanTop : ymax;
    // ... und ebenso senkrecht: liegen Unter- oder Oberkante DIESES Wandstuecks nicht auf dem
    // Raster der Fassadenebene (Wand beginnt ueber dem Sockel, Durchfahrt, abgesetzte Traufe),
    // bekommt das Stueck ein eigenes ganzes Raster. Reicht es dafuer nicht, bleibt es ruhige Wand.
    // Kachel-v = av · y + bv (ganze Zahl = Grenze zwischen zwei Fensterreihen)
    let av, bv, ruhig = false;
    if (hasWindows(layer) && yTop - yBase >= 1.95) {
      const st = Math.max(1, Math.round((yTop - yBase) / (storeyH || storeyTargetOf(layer))));
      const aE = st / (yTop - yBase), bE = -yBase * aE;              // Raster der Fassadenebene
      const vu = aE * ymin + bE, vo = aE * Math.min(ymax, yTop) + bE;
      if (Math.abs(vu - Math.round(vu)) < 0.02 && Math.abs(vo - Math.round(vo)) < 0.02) {
        av = aE; bv = bE;
      } else if (ymax - ymin >= 1.95) {
        const eigenSt = Math.max(1, Math.round(vo - vu));
        av = eigenSt / (ymax - ymin); bv = -ymin * av;                 // eigenes ganzes Raster
      } else {
        ruhig = true;
      }
    } else {
      av = 1 / storey; bv = -yBase / storey;
    }
    if (ruhig) {
      // Kein ganzes Geschoss moeglich: ruhiger Wandstreifen statt halber Fenster
      drawLayer = gableLayer;
      const uvRuhig = (i) => [0.02 + ((us[i] - umin) / Math.max(umax - umin, 0.01)) * 0.06,
                              (p[i * 3 + 1] - ymin) / Math.max(ymax - ymin, 0.5)];
      for (const f of triangulate3D(p, nrm)) {
        buf.tri(vtx(p, f[0]), vtx(p, f[1]), vtx(p, f[2]), uvRuhig(f[0]), uvRuhig(f[1]), uvRuhig(f[2]), tint, nrm, drawLayer);
        for (const k of f) hull.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
      }
      return;
    }
    // Regel 1 (CLAUDE.md) in der Querrichtung: das Kachelraster liegt ueber der ganzen Fassadenebene
    // (fU0..fU1), ein einzelnes Wandstueck ist darin oft kuerzer. Enden seine eigenen SENKRECHTEN
    // Kanten mitten in einer Kachel, schneidet die Hauskante die Fenster durch. Dann bekommt das
    // Stueck ein eigenes, ganzzahliges Raster; ist dafuer kein ganzes Feld Platz, bleibt es ruhige Wand.
    const eigenW = umax - umin;
    const t0 = ((umin - fU0) / fW) * bays, t1 = ((umax - fU0) / fW) * bays;
    const passt = Math.abs(t0 - Math.round(t0)) < 0.02 && Math.abs(t1 - Math.round(t1)) < 0.02;
    // Kachel-u = au · (Fassaden-u) + bu
    let au, bu, streifen = false;
    if (fW < 2.2 || eigenW < 2.2) {
      streifen = true;                                                            // ruhiger Wandstreifen
      au = 0.06 / Math.max(eigenW, 0.01); bu = 0.02 - umin * au;
    } else if (passt) {
      au = bays / fW; bu = -fU0 * au;                                             // Raster der Fassadenebene
    } else {
      const eigenBays = Math.max(1, Math.round(t1 - t0));
      au = eigenBays / eigenW; bu = -umin * au;                                   // eigenes ganzes Raster
    }
    uvOf = (i) => [au * us[i] + bu, av * p[i * 3 + 1] + bv];
    // Regel 1 je Kachel: Fenster, die eine Kante, das Gelaende oder etwas davor anschneidet, werden ruhige Wand
    let cells = null;
    if (hasWindows(layer) && !streifen) {
      cells = blockedCells(us, p, umin, umax, ymin, ymax, au, bu, av, bv, layer, occ);
    } else if (streifen && meetsStreet(layer, 0)) {
      // Schmaler Streifen u 0,02–0,08: Schaufenster und Bankglas reichen im EG bis dorthin → EG-Reihe ruhige Wand
      const k0 = Math.floor(av * ymin + bv + 1e-4), k1 = Math.ceil(av * ymax + bv - 1e-4) - 1;
      if (k0 <= 0 && k1 >= 0) cells = { j0: 0, j1: 0, k0, k1, cols: [[0]] };
    }
    if (!streifen && buf.doorReq && !buf.doorReq.done && hasDoor(layer)) {
      buf.door = pickDoor(us, p, umin, umax, ymin, au, bu, av, bv, cells, occ);
      if (buf.door) buf.doorReq.done = true;
    }
    if (cells) {
      const uOf = (x, z) => (x * hx + z * hz) / hl;
      const uvF = (x, y, z) => [au * uOf(x, z) + bu, av * y + bv];
      const uvP = (x, y, z) => [0.02 + ((uOf(x, z) - umin) / Math.max(umax - umin, 0.01)) * 0.06,
                                (y - ymin) / Math.max(ymax - ymin, 0.5)];
      emitCells(buf, hull, p, nrm, hx, hz, hl, tint, cells, au, bu, av, bv, uvF, drawLayer, uvP, gableLayer);
      buf.door = 0;
      return;
    }
  }
  for (const f of triangulate3D(p, nrm)) {
    buf.tri(vtx(p, f[0]), vtx(p, f[1]), vtx(p, f[2]), uvOf(f[0]), uvOf(f[1]), uvOf(f[2]), tint, nrm, drawLayer);
    for (const k of f) hull.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
  }
  buf.door = 0;
}

/** Liegt (u, y) im Wandpolygon (Ebene u, y)? */
function insideUY(us, p, u, y) {
  let c = false;
  for (let i = 0, j = us.length - 1; i < us.length; j = i++) {
    const yi = p[i * 3 + 1], yj = p[j * 3 + 1];
    if ((yi > y) !== (yj > y) && u < (us[j] - us[i]) * (y - yi) / (yj - yi) + us[i]) c = !c;
  }
  return c;
}

/**
 * Feld für die Haustür in diesem Wandstück (Kachel-u = au·u + bu, -v = av·y + bv): im Erdgeschoss, möglichst in der
 * Mitte, nur wo sonst ein ganzes Fenster säße (nicht ruhige Wand), Tür samt Stufe ganz in der Wand, das Gelände davor
 * höchstens 0,3 m über und 0,7 m unter der Schwelle und kein Hausteil davor. → Feld + 1, 0 = hier keine Tür.
 */
function pickDoor(us, p, umin, umax, ymin, au, bu, av, bv, cells, occ) {
  const v0 = av * ymin + bv;                                   // Unterkante des Stücks im Geschossraster
  if (v0 < -0.3 || v0 > 0.12) return 0;                        // Stück beginnt nicht mit dem Erdgeschoss
  const yt = (1 - bv) / av, yb = Math.max(ymin, -bv / av);     // yb: sichtbare Schwelle
  if (yt + bv / av < 2.3) return 0;                            // Geschoss zu niedrig für die Tür
  const j0 = Math.floor(au * umin + bu + 1e-4), j1 = Math.ceil(au * umax + bu - 1e-4) - 1;
  const mid = au * (umin + umax) / 2 + bu - 0.5;
  const order = [];
  for (let j = Math.max(0, j0); j <= j1; j++) order.push(j);
  order.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  for (const j of order) {
    if (cells && j >= cells.j0 && j <= cells.j1 && cells.cols[j - cells.j0].includes(0)) continue;
    const ua = (j + 0.25 - bu) / au, ub = (j + 0.75 - bu) / au, ytop = yb + 0.8 * (yt - yb);
    if (ua < umin + 0.05 || ub > umax - 0.05) continue;
    if (!insideUY(us, p, ua, yb + 0.05) || !insideUY(us, p, ub, yb + 0.05)
      || !insideUY(us, p, ua, ytop) || !insideUY(us, p, ub, ytop)) continue;
    if (occ) {
      const o = occ(ua, ub);
      if (o.t > yb + 0.3 || o.t < yb - 0.7 || o.b > yb + 0.1) continue;
    }
    return j + 1;
  }
  return 0;
}

/**
 * Baut alle Außenwände eines Gebäudes nach zusammengefassten koplanaren Fassadenebenen:
 * verhindert zu viele Fenster auf mehrteiligen LoD2-Seitenwänden (max. 2) und halbe Fenster an Dachschrägen.
 * front (s. frontHeights): was vor den Wänden steht, über alle Gebäude und das Gelände. Ohne Angabe zählen nur
 * die eigenen Gebäudeteile.
 */
function addBuildingWalls(buf, hull, b, y0, tint, layer, frontNormal = null, front = null, doorDir = null) {
  const isHouseOrShop = layer <= 4 || layer === 7 || layer === 8;
  const frontFn = front || frontHeights([b]);
  const groups = [];
  const misc = [];

  for (const p of b.w) {
    const flip = !facesOut(p, b.g);
    const nrm = newell(p);
    if (flip) { nrm[0] = -nrm[0]; nrm[1] = -nrm[1]; nrm[2] = -nrm[2]; }
    const hx = nrm[2], hz = -nrm[0], hl = Math.hypot(hx, hz);
    if (hl <= 0.4) { misc.push({ p, nrm, hx, hz, hl }); continue; }
    const nx = nrm[0] / hl, nz = nrm[2] / hl;
    let mx = 0, mz = 0, k = p.length / 3;
    for (let i = 0; i < p.length; i += 3) { mx += p[i]; mz += p[i + 2]; }
    const off = (mx / k) * nx + (mz / k) * nz;
    let grp = groups.find(g => g.nx * nx + g.nz * nz >= 0.985 && Math.abs(g.off - off) <= 0.35
      && g.items.some(it => {
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
        for (let i = 0; i < it.p.length; i += 3) { const u = (it.p[i] * g.hx + it.p[i + 2] * g.hz) / g.hl; if (u < a0) a0 = u; if (u > a1) a1 = u; }
        for (let i = 0; i < p.length; i += 3) { const u = (p[i] * g.hx + p[i + 2] * g.hz) / g.hl; if (u < b0) b0 = u; if (u > b1) b1 = u; }
        return Math.max(a0, b0) <= Math.min(a1, b1) + 1.2;
      }));
    if (!grp) {
      grp = { nx, nz, hx, hz, hl, off, nrm: [nrm[0], nrm[1], nrm[2]], items: [] };
      groups.push(grp);
    }
    grp.items.push({ p, nrm });
  }

  for (const m of misc) emitWallPart(buf, hull, m.p, m.nrm, m.hx, m.hz, m.hl, y0, tint, layer, false, false, undefined);

  let maxSpan = 0;
  for (const G of groups) {
    let U0 = Infinity, U1 = -Infinity, yMin = Infinity, yMax = -Infinity, uPeak = 0;
    for (const it of G.items) {
      const p = it.p;
      for (let i = 0; i < p.length; i += 3) {
        const u = (p[i] * G.hx + p[i + 2] * G.hz) / G.hl, py = p[i + 1];
        if (u < U0) U0 = u; if (u > U1) U1 = u;
        if (py < yMin) yMin = py; if (py > yMax) { yMax = py; uPeak = u; }
      }
    }
    const W = U1 - U0;
    let yEndL = -Infinity, yEndR = -Infinity;
    for (const it of G.items) {
      const p = it.p;
      for (let i = 0; i < p.length; i += 3) {
        const u = (p[i] * G.hx + p[i + 2] * G.hz) / G.hl, py = p[i + 1];
        if (u <= U0 + 0.45 && py > yEndL) yEndL = py;
        if (u >= U1 - 0.45 && py > yEndR) yEndR = py;
      }
    }
    G.U0 = U0; G.U1 = U1; G.W = W; G.yMin = yMin; G.yMax = yMax;
    G.yEndL = yEndL; G.yEndR = yEndR;
    G.yLowEave = Math.min(yEndL, yEndR);
    G.yHighEave = Math.max(yEndL, yEndR);
    G.hasGablePeak = isHouseOrShop && W >= 3.0 && Math.abs(yEndL - yEndR) < 1.8 && (yMax - G.yHighEave > 0.65)
      && (uPeak > U0 + 0.12 * W) && (uPeak < U1 - 0.12 * W);
    G.yBase = (layer <= 4 && Math.abs(yMin - y0) > 0.85) ? yMin : (yMin > y0 + 0.85 ? yMin : y0);
    // Eine Fensterreihenhoehe fuer die ganze Fassadenebene: so sitzen die Fenster eines niedrigen
    // Anbaus in denselben Reihen wie die der hohen Hauptwand (sonst halbe Fenster an der Naht).
    const sT = storeyTargetOf(layer), gh = (G.hasGablePeak ? G.yLowEave : G.yMax) - G.yBase;
    G.storeyH = gh >= 1.95 ? gh / Math.max(1, Math.round(gh / sT)) : sT;
    if (W > maxSpan) maxSpan = W;
  }

  // Haustür (doorDir = Richtung zur nächsten Straße): die Wände der Reihe nach von der Straßenseite her ausgeben,
  // die erste, auf der ein passendes Erdgeschoss-Feld frei ist, bekommt sie (pickDoor). Rückseiten nie.
  const doorReq = doorDir && hasDoor(layer) ? { done: false } : null;
  const doorScore = (G) => (doorDir ? G.nx * doorDir[0] + G.nz * doorDir[1] : 0);
  const order = doorReq ? groups.slice().sort((a, c) => doorScore(c) - doorScore(a) || c.W - a.W) : groups;
  for (const G of order) {
    buf.doorReq = doorReq && doorScore(G) > -0.3 ? doorReq : null;
    const orthoToFront = frontNormal && Math.abs(G.nx * frontNormal[0] + G.nz * frontNormal[1]) < 0.5;
    const isSideOrGable = G.hasGablePeak || orthoToFront || (G.W < maxSpan * 0.92 && G.W <= 11.5);
    const ySplit = G.yLowEave;

    for (const it of G.items) {
      const p = it.p, n = p.length / 3;
      const occ = occluderAlong(frontFn, p, G);
      let uMin = Infinity, uMax = -Infinity, pyMin = Infinity, pyMax = -Infinity;
      for (let i = 0; i < p.length; i += 3) {
        const u = (p[i] * G.hx + p[i + 2] * G.hz) / G.hl, py = p[i + 1];
        if (u < uMin) uMin = u; if (u > uMax) uMax = u;
        if (py < pyMin) pyMin = py; if (py > pyMax) pyMax = py;
      }
      let pL = -Infinity, pR = -Infinity;
      for (let i = 0; i < n; i++) {
        const u = (p[i * 3] * G.hx + p[i * 3 + 2] * G.hz) / G.hl, py = p[i * 3 + 1];
        if (u <= uMin + 0.35 && py > pL) pL = py;
        if (u >= uMax - 0.35 && py > pR) pR = py;
      }
      const pLowRoof = Math.max(Math.min(pL, pR), pyMin);

      if (G.hasGablePeak && pyMax > ySplit + 0.05) {
        if (pyMin < ySplit - 0.15) {
          const low = splitWallY(p, ySplit, false);
          const high = splitWallY(p, ySplit, true);
          emitWallPart(buf, hull, low, it.nrm, G.hx, G.hz, G.hl, G.yBase, tint, layer, isSideOrGable, false, ySplit, G.U0, G.U1, false, G.storeyH, occ);
          emitWallPart(buf, hull, high, it.nrm, G.hx, G.hz, G.hl, ySplit, tint, layer, true, true, G.yMax, G.U0, G.U1, false, G.storeyH, occ);
        } else {
          emitWallPart(buf, hull, p, it.nrm, G.hx, G.hz, G.hl, ySplit, tint, layer, true, true, G.yMax, G.U0, G.U1, false, G.storeyH, occ);
        }
      } else if (hasWindows(layer) && (pyMax - pLowRoof > 0.45)) {
        // Schräge Dachkante ohne Giebelspitze: darunter ganze Geschosse, Keil darüber ohne angeschnittene
        // Fenster. Auch wenn die Schräge bis zur Sockelkante durchläuft (pLowRoof === pyMin): dann bleibt
        // unten nichts übrig und das ganze Dreieck wird zur ruhigen Wand — Regel 1 aus CLAUDE.md.
        const low = pLowRoof > pyMin + 0.15 ? splitWallY(p, pLowRoof, false) : null;
        const high = pLowRoof > pyMin + 0.15 ? splitWallY(p, pLowRoof, true) : p;
        if (low) emitWallPart(buf, hull, low, it.nrm, G.hx, G.hz, G.hl, G.yBase, tint, layer, isSideOrGable, false, pLowRoof, G.U0, G.U1, false, G.storeyH, occ);
        emitWallPart(buf, hull, high, it.nrm, G.hx, G.hz, G.hl, pLowRoof, tint, layer, isSideOrGable, true, pyMax, G.U0, G.U1, true, G.storeyH, occ);
      } else {
        const yTopSpan = G.hasGablePeak ? ySplit : pyMax;
        emitWallPart(buf, hull, p, it.nrm, G.hx, G.hz, G.hl, G.yBase, tint, layer, isSideOrGable, false, yTopSpan, G.U0, G.U1, false, G.storeyH, occ);
      }
    }
  }
  buf.doorReq = null;
}

/** Wandpolygon (Einzelwand-Fallback): erkennt Giebeldreiecke, hält kurze Seiten auf max. 2 Fenster ohne halbe Fenster. */
function addWall(buf, hull, p, y0, tint, layer, flip) {
  const nrm = newell(p);
  if (flip) { nrm[0] = -nrm[0]; nrm[1] = -nrm[1]; nrm[2] = -nrm[2]; }
  const hx = nrm[2], hz = -nrm[0], hl = Math.hypot(hx, hz);
  const n = p.length / 3;
  let umin = Infinity, umax = -Infinity, ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    const u = hl > 0.2 ? (p[i * 3] * hx + p[i * 3 + 2] * hz) / hl : 0;
    if (u < umin) umin = u; if (u > umax) umax = u;
    if (p[i * 3 + 1] > ymax) ymax = p[i * 3 + 1];
  }
  const W = umax - umin;
  let yL = -Infinity, yR = -Infinity;
  for (let i = 0; i < n; i++) {
    const u = hl > 0.2 ? (p[i * 3] * hx + p[i * 3 + 2] * hz) / hl : 0;
    if (u <= umin + 0.35) yL = Math.max(yL, p[i * 3 + 1]);
    if (u >= umax - 0.35) yR = Math.max(yR, p[i * 3 + 1]);
  }
  const yEave = Math.min(yL, yR);
  const isHouseOrShop = layer <= 4 || layer === 7 || layer === 8;
  const hasGableCap = isHouseOrShop && hl > 0.5 && W >= 3.2 && Math.abs(yL - yR) < 1.8 && (ymax - Math.max(yL, yR) > 0.65);

  if (hasGableCap) {
    const low = splitWallY(p, yEave, false);
    const high = splitWallY(p, yEave, true);
    emitWallPart(buf, hull, low, nrm, hx, hz, hl, y0, tint, layer, true, false, yEave);
    emitWallPart(buf, hull, high, nrm, hx, hz, hl, yEave, tint, layer, true, true, ymax);
  } else if (hasWindows(layer) && hl > 0.5 && ymax - yEave > 0.45) {
    // Einseitig schräge Oberkante (Pultdach, Anbau): unten ganze Geschosse, der Keil darüber
    // bekommt keine Fenster — sonst schneidet die Dachschräge sie an (Regel 1 aus CLAUDE.md).
    let ymin = Infinity;
    for (let i = 0; i < n; i++) if (p[i * 3 + 1] < ymin) ymin = p[i * 3 + 1];
    const yCut = Math.max(yEave, ymin);
    const low = yCut > ymin + 0.15 ? splitWallY(p, yCut, false) : null;
    const high = yCut > ymin + 0.15 ? splitWallY(p, yCut, true) : p;
    if (low) emitWallPart(buf, hull, low, nrm, hx, hz, hl, y0, tint, layer, false, false, yCut);
    emitWallPart(buf, hull, high, nrm, hx, hz, hl, yCut, tint, layer, false, true, ymax, undefined, undefined, true);
  } else {
    emitWallPart(buf, hull, p, nrm, hx, hz, hl, y0, tint, layer, false, false, ymax);
  }
}
/** Dachpolygon mit Luftbild (Planprojektion von oben). Oberseite nach oben, Unterseite zusätzlich (Carports, Vordächer). */
function addRoof(buf, hull, p, rect) {
  const nrm = newell(p);
  if (nrm[1] < 0) { nrm[0] = -nrm[0]; nrm[1] = -nrm[1]; nrm[2] = -nrm[2]; }
  const down = [-nrm[0], -nrm[1], -nrm[2]];
  const x0 = typeof rect === 'object' ? rect.x0 : -rect;
  const sx = typeof rect === 'object' ? rect.spanX : 2 * rect;
  const z0 = typeof rect === 'object' ? rect.z0 : -rect;
  const sz = typeof rect === 'object' ? rect.spanZ : 2 * rect;
  const uvOf = (i) => [(p[i * 3] - x0) / sx, 1 - (p[i * 3 + 2] - z0) / sz];
  for (const f of triangulate3D(p, nrm)) {
    const a = vtx(p, f[0]), b = vtx(p, f[1]), c = vtx(p, f[2]), ua = uvOf(f[0]), ub = uvOf(f[1]), uc = uvOf(f[2]);
    buf.tri(a, b, c, ua, ub, uc, ROOF_TINT, nrm, ROOF_LAYER);
    buf.tri(a, b, c, ua, ub, uc, ROOF_TINT, down, ROOF_LAYER);
    for (const k of f) hull.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
  }
}
/**
 * Zeigt die Wand in Datenrichtung nach außen? Die LoD2-Wände sind schon nach außen gerichtet; umgedreht wird nur,
 * wenn es eindeutig falsch herum ist: knapp vor der Wand liegt Grundriss, knapp dahinter keiner.
 * Früher reichte „vor der Wand liegt Grundriss“ – das drehte jede Wand eines hohen Hausteils um, die über einem
 * niedrigeren Teil desselben Hauses aufragt. Einseitig gezeichnet war sie dann von außen unsichtbar (fehlende Wand,
 * man sah ins Haus auf die Dach-Unterseite).
 */
function facesOut(p, rings) {
  const n = newell(p), hl = Math.hypot(n[0], n[2]);
  if (hl < 0.3) return true;
  let mx = 0, mz = 0;
  const k = p.length / 3;
  for (let i = 0; i < p.length; i += 3) { mx += p[i]; mz += p[i + 2]; }
  mx /= k; mz /= k;
  const dx = n[0] / hl * 0.3, dz = n[2] / hl * 0.3;
  const inside = (x, z) => rings.some(r => pointInPoly(x, z, r));
  return !(inside(mx + dx, mz + dz) && !inside(mx - dx, mz - dz));
}

/**
 * Dachflächen eines Gebäudes als Ebenen über ihrem Grundriss (für frontHeights), einmal je Gebäude berechnet.
 * Senkrechte oder fast senkrechte Flächen (|ny| < 0,05) tragen nichts bei.
 */
function roofPlanes(b) {
  if (b._roofPlanes) return b._roofPlanes;
  const out = [];
  for (const p of b.r) {
    const ring = [];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
      ring.push(p[i], p[i + 2]);
      if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
      if (p[i + 2] < z0) z0 = p[i + 2]; if (p[i + 2] > z1) z1 = p[i + 2];
    }
    const n = newell(p);
    if (Math.abs(n[1]) < 0.05 || ring.length < 6) continue;
    out.push({ ring, x0, x1, z0, z1, px: p[0], py: p[1], pz: p[2], gx: n[0] / n[1], gz: n[2] / n[1] });
  }
  Object.defineProperty(b, '_roofPlanes', { value: out, enumerable: false, configurable: true });
  return out;
}

/** Höchster Dachpunkt über (x, z) aus den Dachebenen; ohne Treffer fallback. */
function roofTopAt(roofs, x, z, fallback) {
  let best = -Infinity;
  for (const R of roofs) {
    if (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1 || !pointInPoly(x, z, R.ring)) continue;
    const y = R.py - R.gx * (x - R.px) - R.gz * (z - R.pz);
    if (y > best) best = y;
  }
  return best > -Infinity ? best : fallback;
}

/**
 * Was steht an der Stelle (x, z)? → { b: höchstes Dach eines Gebäudes (auch des eigenen), dessen Grundriss die
 * Stelle enthält, sonst -Infinity; t: Geländehöhe H(x, z) oder -Infinity }. Für Regel 1: Fenster hinter einem
 * niedrigeren Hausteil, einem Nachbarhaus oder im Hang werden ruhige Wand (s. occluderAlong, blockedCells).
 */
function frontHeights(buildings, H = null) {
  const CELL = 16, grid = new Map(), key = (gx, gz) => (gx + 32768) * 65536 + (gz + 32768);
  const items = [];
  for (const b of buildings) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const g of b.g) for (let i = 0; i < g.length; i += 2) {
      if (g[i] < x0) x0 = g[i]; if (g[i] > x1) x1 = g[i];
      if (g[i + 1] < z0) z0 = g[i + 1]; if (g[i + 1] > z1) z1 = g[i + 1];
    }
    if (!(x1 >= x0)) continue;
    const it = { b, x0, x1, z0, z1 };
    items.push(it);
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) {
      for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) {
        const k = key(gx, gz);
        let l = grid.get(k);
        if (!l) grid.set(k, l = []);
        l.push(it);
      }
    }
  }
  return (x, z) => {
    let top = -Infinity;
    const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (l) for (const it of l) {
      if (x < it.x0 || x > it.x1 || z < it.z0 || z > it.z1) continue;
      if (!it.b.g.some(r => pointInPoly(x, z, r))) continue;
      const y = roofTopAt(roofPlanes(it.b), x, z, it.b.y1);
      if (y > top) top = y;
    }
    return { b: top, t: H ? H(x, z) : -Infinity };
  };
}

/**
 * Höhen direkt vor einer Wand (0,3 m vor ihrer Ebene, alle 25 cm entlang der Wand) → occ(ua, ub) = { b, t, bMin, hMin }:
 * höchstes Gebäude und höchstes Gelände vor dem Wandabschnitt u ∈ [ua, ub] (u wie in emitWallPart), dazu die
 * niedrigste Stelle des Gebäudes (bMin) und die niedrigste Stelle von Gebäude und Gelände zusammen (hMin).
 */
function occluderAlong(front, p, G) {
  const k = p.length / 3;
  let off = 0;
  for (let i = 0; i < p.length; i += 3) off += p[i] * G.nx + p[i + 2] * G.nz;
  off = off / k + 0.3;
  const rx = G.hx / G.hl, rz = G.hz / G.hl, cache = new Map();
  const at = (q) => {
    let v = cache.get(q);
    if (!v) {
      const u = q / 4;
      v = front(rx * u + G.nx * off, rz * u + G.nz * off);
      cache.set(q, v);
    }
    return v;
  };
  return (ua, ub) => {
    let b = -Infinity, t = -Infinity, bMin = Infinity, hMin = Infinity;
    const q0 = Math.floor(ua * 4), q1 = Math.ceil(ub * 4);
    for (let q = q0; q <= q1; q++) {
      const v = at(q);
      if (v.b > b) b = v.b;
      if (v.t > t) t = v.t;
      if (v.b < bMin) bMin = v.b;
      const h = v.b > v.t ? v.b : v.t;
      if (h < hMin) hMin = h;
    }
    return { b, t, bMin, hMin };
  };
}

/** Startwert je Gebäude-ID (FNV-1a): Zufallsfassaden bleiben gleich, auch wenn sich andere Häuser ändern. */
function seedOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Nächster Punkt auf den Straßenlinien (aus OpenStreetMap). */
function nearestRoad(lines, x, z) {
  let best = null, bd = Infinity;
  for (const l of lines) {
    const p = l.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, ll = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ll));
      const qx = ax + dx * t, qz = az + dz * t, d = (qx - x) ** 2 + (qz - z) ** 2;
      if (d < bd) { bd = d; best = { x: qx, z: qz, d: Math.sqrt(d) }; }
    }
  }
  return best;
}

const FACE_DIR = { N: [0, -1], S: [0, 1], O: [1, 0], E: [1, 0], W: [-1, 0] };   // Spielkoordinaten: x = Osten, z = Süden

/**
 * Straßenfront eines Gebäudes: die nach außen zeigende senkrechte Wand, die am besten zur nächsten Straße
 * schaut (Länge × Ausrichtung, nahe Straßen zählen mehr), plus fluchtende, anschließende Wände derselben Front.
 * Ergebnis in einer Wandbasis: r = nach rechts (von der Straße aus gesehen), n = nach außen,
 * u0..u1 = Ausdehnung entlang r, off = Lage der Wandebene entlang n, eave = Traufhöhe der Front.
 * Optionen (aus dem Ladeneintrag): face = Himmelsrichtung statt Straße (z. B. Laden im Giebel zum Platz),
 * near = [x, z] in Spielkoordinaten, bevorzugt die Wand nahe diesem Punkt (Häuser mit mehreren Straßenwänden).
 * jog = größter Vor- oder Rücksprung (m), bis zu dem anschließende Wandstücke zur Front gehören (Standard 0,6);
 * die Front steht vor dem vordersten Stück, Seitenteile schließen die Lücke.
 * gap = größte Lücke (m) entlang der Front zwischen zwei Stücken (Standard 0,5) – größer, wenn schräge Erkerwände
 * dazwischenliegen.
 */
function streetFront(b, roads, opt = {}) {
  const jog = opt.jog ?? 0.6, gap = opt.gap ?? 0.5;
  const walls = [];
  for (const p of b.w) {
    const nrm = newell(p);
    if (!facesOut(p, b.g)) { nrm[0] = -nrm[0]; nrm[2] = -nrm[2]; }
    const hl = Math.hypot(nrm[0], nrm[2]);
    if (hl < 0.95) continue;                                   // nur senkrechte Wände
    const nx = nrm[0] / hl, nz = nrm[2] / hl, rx = nz, rz = -nx;
    let u0 = Infinity, u1 = -Infinity, ia = 0, ib = 0;
    for (let i = 0; i < p.length; i += 3) {
      const u = p[i] * rx + p[i + 2] * rz;
      if (u < u0) { u0 = u; ia = i; }
      if (u > u1) { u1 = u; ib = i; }
    }
    const ax = p[ia], az = p[ia + 2], bx = p[ib], bz = p[ib + 2], cx = (ax + bx) / 2, cz = (az + bz) / 2;
    if (b.g.some(r => pointInPoly(cx + nx * 0.3, cz + nz * 0.3, r))) continue;   // Innenwand zwischen Gebäudeteilen
    let yl = -Infinity, yr = -Infinity;                       // Traufe = niedrigeres der beiden Wandenden (Giebelspitze zählt nicht)
    for (let i = 0; i < p.length; i += 3) {
      const u = p[i] * rx + p[i + 2] * rz;
      if (u - u0 < 0.2) yl = Math.max(yl, p[i + 1]);
      if (u1 - u < 0.2) yr = Math.max(yr, p[i + 1]);
    }
    walls.push({ nx, nz, rx, rz, u0, u1, off: cx * nx + cz * nz, ax, az, bx, bz, cx, cz, eave: Math.min(yl, yr), p });
  }
  let best = null, bestS = 0;
  const fd = opt.face && FACE_DIR[opt.face];
  for (const w of walls) {
    const L = w.u1 - w.u0;
    if (L < 2) continue;
    let s;
    if (fd) {
      const f = w.nx * fd[0] + w.nz * fd[1];
      if (f < 0.8) continue;
      s = L * f * f;
    } else {
      const q = nearestRoad(roads, w.cx, w.cz);
      if (!q || q.d < 0.01) continue;
      const f = ((q.x - w.cx) * w.nx + (q.z - w.cz) * w.nz) / q.d;
      if (f < 0.5) continue;
      s = L * f * f / (1 + q.d / 15);
    }
    if (opt.near) s /= 1 + (w.cx - opt.near[0]) ** 2 + (w.cz - opt.near[1]) ** 2;
    if (s > bestS) { bestS = s; best = w; }
  }
  if (!best) return null;
  // Anschließende Stücke derselben Front dazunehmen (auch mit kleinem Vor- oder Rücksprung bis jog) –
  // gemessen in der Basis der besten Wand: die eigenen Normalen weichen leicht ab, das verfälscht Abstände.
  const F = { nx: best.nx, nz: best.nz, rx: best.rx, rz: best.rz, u0: best.u0, u1: best.u1, off: best.off, eave: best.eave,
    parts: [{ u0: best.u0, u1: best.u1, off: best.off }] };
  for (let grown = true; grown;) {
    grown = false;
    for (const w of walls) {
      if (w.nx * F.nx + w.nz * F.nz < 0.985) continue;
      const off = w.cx * F.nx + w.cz * F.nz;
      if (Math.abs(off - best.off) > jog) continue;
      const ua = w.ax * F.rx + w.az * F.rz, ub = w.bx * F.rx + w.bz * F.rz;
      const wu0 = Math.min(ua, ub), wu1 = Math.max(ua, ub);
      if (wu1 < F.u0 - gap || wu0 > F.u1 + gap || (wu0 >= F.u0 - 0.01 && wu1 <= F.u1 + 0.01)) continue;
      F.u0 = Math.min(F.u0, wu0); F.u1 = Math.max(F.u1, wu1);
      F.off = Math.max(F.off, off); F.eave = Math.min(F.eave, w.eave);
      F.parts.push({ u0: wu0, u1: wu1, off });
      grown = true;
    }
  }
  F.parts.sort((a, b) => a.u0 - b.u0);
  for (let i = 0; i + 1 < F.parts.length; i++) F.parts[i].u1 = Math.max(F.parts[i].u1, F.parts[i + 1].u0);   // kleine Lücken schließen
  // Alle Wandflächen dieser Ebene samt Giebeldreiecken als Umrisse [u, y, …] – für Fronten über die ganze Wand (full)
  F.polys = [];
  for (const w of walls) {
    if (w.nx * F.nx + w.nz * F.nz < 0.985 || Math.abs(w.cx * F.nx + w.cz * F.nz - best.off) > jog) continue;
    const ua = w.ax * F.rx + w.az * F.rz, ub = w.bx * F.rx + w.bz * F.rz;
    if (Math.max(ua, ub) < F.u0 - 0.05 || Math.min(ua, ub) > F.u1 + 0.05) continue;
    const q = [];
    for (let i = 0; i < w.p.length; i += 3) q.push(w.p[i] * F.rx + w.p[i + 2] * F.rz, w.p[i + 1]);
    F.polys.push(q);
  }
  return F;
}

/** Teil eines 2D-Umrisses [u, y, …] oberhalb von ymin (Sutherland-Hodgman an einer waagerechten Kante). */
function clipBelow(q, ymin) {
  const out = [], n = q.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = q[2 * i], ay = q[2 * i + 1], bx = q[2 * j], by = q[2 * j + 1];
    if (ay >= ymin) out.push(ax, ay);
    if ((ay >= ymin) !== (by >= ymin)) out.push(ax + (bx - ax) * (ymin - ay) / (by - ay), ymin);
  }
  return out;
}

/** Straßenniveau vor einer Front: Gelände 0,8 m vor der Wand an 9 Stellen. base = 35-%-Wert, bottom = tiefste Stelle. */
/** Gebäude aufstocken: alle Punkte oberhalb des Fußpunkts um dh anheben (Wände länger, Dach höher). Nur einmal je Gebäude. */
function raiseBuilding(b, dh) {
  if (b.raisedBy) return;
  const lim = b.y0 + 0.3;
  for (const list of [b.w, b.r]) for (const p of list) for (let i = 1; i < p.length; i += 3) if (p[i] > lim) p[i] += dh;
  b.y1 += dh; b.raisedBy = dh;
}

/** Senkrechte Außenwand aus 2D-Punkten a → b zwischen yBot und yTop. */
function quadWall(a, b, yBot, yTop) {
  return [a[0], yTop, a[1], b[0], yTop, b[1], b[0], yBot, b[1], a[0], yBot, a[1]];
}

/**
 * Gelände-Feinkorrektur für Much (vor Normalen- & Kachelbau):
 * - Offene Parkbucht / Garage unterm Haus Hauptstraße 30: Boden unter dem Überhang
 *   (zwischen Rückwand z ≈ -20..-18 und Einfahrt z ≈ -15..-14) auf Einfahrtsniveau (-7,35 m) ebnen.
 */
function applyMuchTerrainFixes(D) {
  if (D.terrainFixesApplied) return;
  D.terrainFixesApplied = true;
  const T = D.meta.terrain, n = T.n, half = T.half, q = D.q;
  const qTarget = Math.max(0, Math.min(65535, Math.round((-7.35 - T.hmin) / T.scale)));
  for (let x = 228; x <= 240; x++) {
    const zBack = -18.37 - 0.149 * (x - 227.28);
    const zFront = -14.00 - 0.144 * (x - 227.45);
    for (let z = Math.floor(zBack); z <= Math.ceil(zFront); z++) {
      const i = (z + half) * n + (x + half);
      if (i >= 0 && i < q.length && q[i] > qTarget) q[i] = qTarget;
    }
  }
}

/**
 * LoD2-Feinkorrekturen für Much:
 * - Anbau hinter Hauptstraße 28 (DENW46AL1000UqJI): südliche Hälfte eine Etage tiefer (-0,85 m).
 * - Rückseite Hauptstraße 30 (DENW46AL1000UqIa): Erdgeschoss unter dem Süd-Überhang um ca. 4,4 m
 *   als offene 5er-Garage/Parkbucht ins Haus eingerückt (Obergeschoss bleibt darüber bei -4,20..0,06 m).
 */
function applyMuchBuildingFixes(buildings) {
  const b = buildings.find(x => x.id === 'DENW46AL1000UqJI');
  if (b && !b._terraceSplit) {
    b._terraceSplit = true;
    const sw = [244.16, -23.19], nw = [244.20, -29.94];
    const ne = [253.58, -29.80], se = [252.50, -23.15], sm = [247.64, -23.16];
    const mw = [(sw[0] + nw[0]) / 2, (sw[1] + nw[1]) / 2];
    const me = [(ne[0] + se[0]) / 2, (ne[1] + se[1]) / 2];
    const y0 = b.y0, yN = b.y1, yS = +(b.y1 - 2.9).toFixed(2);

    b.g = [[mw[0], mw[1], nw[0], nw[1], ne[0], ne[1], me[0], me[1]]];
    b.w = [quadWall(mw, nw, y0, yN), quadWall(nw, ne, y0, yN), quadWall(ne, me, y0, yN), quadWall(me, mw, y0, yN)];
    b.r = [[me[0], yN, me[1], ne[0], yN, ne[1], nw[0], yN, nw[1], mw[0], yN, mw[1]]];

    buildings.push({
      id: 'DENW46AL1000UqJI_terrace',
      fn: b.fn, rt: b.rt, y0, y1: yS,
      g: [[sw[0], sw[1], mw[0], mw[1], me[0], me[1], se[0], se[1], sm[0], sm[1]]],
      w: [quadWall(sw, mw, y0, yS), quadWall(me, se, y0, yS), quadWall(se, sm, y0, yS), quadWall(sm, sw, y0, yS)],
      r: [[sm[0], yS, sm[1], se[0], yS, se[1], me[0], yS, me[1], mw[0], yS, mw[1], sw[0], yS, sw[1]]],
    });
  }

  const u = buildings.find(x => x.id === 'DENW46AL1000UqIa');
  if (u && !u._baySplit) {
    u._baySplit = true;
    const y0 = u.y0, yCeil = -4.20;
    const ow = u.w.slice();
    u.g = [[239.62, -25.98, 239.86, -25.99, 240.21, -20.35, 240.16, -20.30, 227.28, -18.37, 227.39, -24.05]];
    u.w = [
      ow[0], ow[1],
      quadWall([240.21, -20.35], [240.16, -20.30], y0, -0.18),
      quadWall([240.16, -20.30], [227.28, -18.37], y0, -0.18),
      ow[11], ow[4], ow[5],
    ];
    u.r = [[227.39, -0.93, -24.05, 227.28, -0.18, -18.37, 240.16, -0.18, -20.30, 240.21, -0.19, -20.35, 239.86, -0.94, -25.99, 239.62, -0.94, -25.98]];

    buildings.push({
      id: 'DENW46AL1000UqIa_overhang',
      fn: u.fn, rt: u.rt, y0: yCeil, y1: 0.06, exactMinY: true,
      g: [[240.16, -20.30, 240.43, -15.87, 227.45, -14.00, 227.20, -13.95, 227.28, -18.37]],
      w: [
        quadWall([240.43, -15.87], [227.45, -14.00], yCeil, -1.14),
        quadWall([227.45, -14.00], [227.20, -13.95], yCeil, -1.14),
        [227.20, -1.14, -13.95, 227.28, 0.04, -18.37, 227.28, yCeil, -18.37, 227.20, yCeil, -13.95],
        quadWall([240.16, -20.30], [240.43, -15.87], yCeil, -1.14),
        [240.16, -0.18, -20.30, 240.43, -1.14, -15.87, 240.16, 0.06, -20.30],
      ],
      r: [[227.28, 0.04, -18.37, 227.20, -1.14, -13.95, 227.45, -1.14, -14.00, 240.43, -1.14, -15.87, 240.16, 0.06, -20.30]],
    });
  }
}

/**
 * Laden der Aral-Tankstelle (Marienfelder Str. 2): fehlt in LoD2, Umriss aus OpenStreetMap (much-tankstelle.js).
 * Wände bis zur Traufe (zwei Geschosse, weiß); die Satteldächer darauf baut much-tankstelle.js.
 */
function addMuchTankstellenLaden(buildings, H) {
  if (buildings.some(b => b.id === 'osm_aral_laden')) return;
  const g = ARAL.laden;
  const { y0, y1 } = aralLadenHoehen(H);                 // Satteldächer setzt much-tankstelle.js darauf
  buildings.push({
    id: 'osm_aral_laden', fn: '31001_2000', rt: 1000, y0, y1,
    addr: 'Marienfelder Straße 2', street: 'Marienfelder Straße', nr: '2',
    g: [g.flat()],
    w: g.map((a, i) => quadWall(a, g[(i + 1) % g.length], y0, y1)),
    r: [g.flatMap(([x, z]) => [x, y1, z])],
  });
}

/** 3D-Quader entlang Einheitsrichtung (tx, tz) in einen TBuf legen. */
function addOriBox(buf, cx, cy, cz, len, h, thick, tx, tz, col) {
  const nx = -tz, nz = tx, hl = len / 2, hh = h / 2, hw = thick / 2, u0 = [0, 0];
  const pt = (sL, sH, sW) => [cx + tx * sL * hl + nx * sW * hw, cy + sH * hh, cz + tz * sL * hl + nz * sW * hw];
  const p = [pt(-1, -1, -1), pt(1, -1, -1), pt(1, -1, 1), pt(-1, -1, 1)];
  const q = [pt(-1, 1, -1), pt(1, 1, -1), pt(1, 1, 1), pt(-1, 1, 1)];
  const quad = (a, b, c, d, nrm) => {
    buf.tri(a, b, c, u0, u0, u0, col, nrm);
    buf.tri(a, c, d, u0, u0, u0, col, nrm);
  };
  quad(q[0], q[1], q[2], q[3], [0, 1, 0]);
  quad(p[0], p[3], p[2], p[1], [0, -1, 0]);
  quad(p[0], p[1], q[1], q[0], [-nx, 0, -nz]);
  quad(p[2], p[3], q[3], q[2], [nx, 0, nz]);
  quad(p[3], p[0], q[0], q[3], [-tx, 0, -tz]);
  quad(p[1], p[2], q[2], q[1], [tx, 0, tz]);
}

/** Dachterrassen-Geländer (Hauptstr. 28) und offene Garage unterm Überhang (Hauptstr. 30). */
function buildMuchCustomStructures(H) {
  const buf = new TBuf(false);
  const y0 = 2.05;
  const parapetCol = new THREE.Color('#2c3035');
  const railCol = new THREE.Color('#6b737e');
  const edges = [
    [[244.28, -29.85], [244.26, -26.64]],
    [[244.26, -26.64], [252.96, -26.55]],
    [[252.96, -26.55], [253.50, -29.72]],
  ];
  for (const [a, b] of edges) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), tx = dx / L, tz = dz / L;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    addOriBox(buf, mx, y0 + 0.11, mz, L + 0.14, 0.22, 0.15, tx, tz, parapetCol);
    addOriBox(buf, mx, y0 + 1.07, mz, L + 0.04, 0.045, 0.045, tx, tz, railCol);
    addOriBox(buf, mx, y0 + 0.63, mz, L + 0.04, 0.032, 0.032, tx, tz, railCol);
    const n = Math.max(2, Math.round(L / 1.15));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      addOriBox(buf, a[0] + dx * t, y0 + 0.54, a[1] + dz * t, 0.042, 1.08, 0.042, tx, tz, railCol);
    }
  }

  // Offene 5er-Garage / Parkbucht unterm Überhang (Hauptstraße 30): Decke & Seitenwände (ohne Pfeiler)
  const gbA = [227.28, -18.37], gbB = [240.16, -20.30];
  const gdx = gbB[0] - gbA[0], gdz = gbB[1] - gbA[1], gL = Math.hypot(gdx, gdz);
  const gtx = gdx / gL, gtz = gdz / gL, gnx = -gtz, gnz = gtx;
  const gDepth = 4.44, gY = -4.20;
  const bayWall = new THREE.Color('#eae8e2'), bayCeil = new THREE.Color('#dbd8d0');
  const gmx = (gbA[0] + gbB[0]) / 2 - gtx * 0.2, gmz = (gbA[1] + gbB[1]) / 2 - gtz * 0.2;
  addOriBox(buf, gmx + gnx * (gDepth / 2), gY + 0.05, gmz + gnz * (gDepth / 2), gL - 0.1, 0.14, gDepth + 0.05, gtx, gtz, bayCeil);
  addOriBox(buf, gbA[0] + gnx * (gDepth / 2) + gtx * 0.22, -5.85, gbA[1] + gnz * (gDepth / 2) + gtz * 0.22, 0.7, 3.4, gDepth, gtx, gtz, bayWall);
  addOriBox(buf, gbB[0] + gnx * (gDepth / 2) - gtx * 0.42, -5.85, gbB[1] + gnz * (gDepth / 2) - gtz * 0.42, 0.24, 3.4, gDepth, gtx, gtz, bayWall);

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const m = buf.mesh(mat);
  if (!m) { mat.dispose(); return null; }
  m.name = 'muchCustom';
  m.userData.dispose = () => { m.geometry.dispose(); mat.dispose(); };
  return m;
}

function streetLevel(F, H, y0) {
  const hs = [], a = F.u0 + 0.4, b = Math.max(a, F.u1 - 0.4), d = F.off + 0.8;
  for (let i = 0; i < 9; i++) { const u = a + (b - a) * i / 8; hs.push(H(F.rx * u + F.nx * d, F.rz * u + F.nz * d)); }
  hs.sort((p, q) => p - q);
  const base = Math.max(y0, hs[3]);
  return { base, bottom: Math.min(base, Math.max(y0, hs[0] - 0.25)) };
}

/**
 * Foto-Mesh laden (assets/nrw/<ort>/mesh/, gebaut mit tools/nrw_mesh_fetch.py): je Kachel Uint16-Ecken (x y z u v,
 * auf lo + ext quantisiert, Dreiecksliste) und ein JPG. Unbeleuchtet wie ein Foto. null, wenn nicht vorhanden.
 */
async function loadPhotoMesh(dir) {
  let info;
  try { info = await fetch(dir + 'mesh.json').then(r => (r.ok ? r.json() : null)); } catch { info = null; }
  if (!info) return null;
  const loader = new THREE.TextureLoader();
  const group = new THREE.Group(); group.name = 'photoMesh';
  await Promise.all(info.tiles.map(async (t) => {
    const [buf, tex] = await Promise.all([
      fetch(dir + t.file + '.bin').then(r => r.arrayBuffer()),
      loader.loadAsync(dir + t.file + '.jpg'),
    ]);
    const q = new Uint16Array(buf), n = t.count, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = t.lo[k] + q[i * 5 + k] / 65535 * t.ext[k];
      uv[i * 2] = q[i * 5 + 3] / 65535; uv[i * 2 + 1] = q[i * 5 + 4] / 65535;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.flipY = false;
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    m.userData.dispose = () => { g.dispose(); tex.dispose(); m.material.dispose(); };
    group.add(m);
  }));
  return { group, half: [480, 290] };
}

/** Alle Ladenfronten (Much) als ein Mesh, Bilder in einem Atlas → ein Draw-Call. Atlas und Material bleiben im Cache. */
function shopFrontMesh(D, fronts, gebacken = null) {
  const list = fronts.filter(f => f.top >= 2.6 && f.width >= 2);
  if (!list.length) return null;
  // Wandumriss je Front in Bildkoordinaten (x ab linkem Rand, h über Straßenniveau) – fürs Zeichnen des Giebels
  for (const f of list) f.outline = f.full ? f.front.polys.map(q => q.map((v, i) => (i % 2 ? v - f.base : v - f.front.u0))) : null;
  const key = list.map(f => `${f.shop.name}:${f.width.toFixed(2)}:${f.top.toFixed(2)}:${f.plinth.toFixed(2)}${f.full ? ':G' + f.eave.toFixed(2) : ''}${f.photo ? ':P' + f.photo : ''}`).join('|');
  if (D.shopAtlas?.key !== key) {
    D.shopAtlas?.tex.dispose();
    // Das Malen aller Fronten dauert beim Start Sekunden. Passt das gespeicherte Bild (gleiche Fronten, gleicher
    // Zeichen-Code, gleiche Fotos), wird es genommen; sonst wie früher frisch gemalt.
    const schluessel = gebacken?.stand ? `${key}#${gebacken.stand}#${list.map(f => (f.photo ? fotoMass(f.photo) : '')).join(',')}` : '';
    const v = gebacken?.vorrat;
    let tex, rects;
    if (v && schluessel && v.schluessel === schluessel && v.rects?.length === list.length) {
      tex = v.tex;
      rects = v.rects;
    } else {
      v?.tex.image?.close?.();                     // passt nicht: entpacktes Bild gleich freigeben
      const atlas = drawShopAtlas(list);
      tex = new THREE.CanvasTexture(atlas.canvas);
      rects = atlas.rects;
      if (BACKEN) gebackenAblegen(atlas, schluessel);
      else if (v && LOKAL) console.info('Ladenfronten: das gespeicherte Bild passt nicht mehr zum Code, sie werden frisch gemalt. Neu backen: tools/ladenfronten_backen.mjs');
    }
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    D.shopAtlas = { key, tex, rects };
    D.mat.shopFront ||= new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    D.mat.shopFront.map = tex; D.mat.shopFront.needsUpdate = true;
  }
  const { rects } = D.shopAtlas;
  const pos = [], nor = [], uv = [], idx = [];
  const quad = (P4, n, T4) => {                      // drei oder vier Ecken der Reihe nach; Wicklung passend zur Normale
    const [a, b, c] = P4;
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = c[0] - b[0], e2y = c[1] - b[1], e2z = c[2] - b[2];
    const front = (e1y * e2z - e1z * e2y) * n[0] + (e1z * e2x - e1x * e2z) * n[1] + (e1x * e2y - e1y * e2x) * n[2] >= 0;
    const k = pos.length / 3;
    for (let j = 0; j < P4.length; j++) { pos.push(...P4[j]); nor.push(...n); uv.push(...T4[j]); }
    if (P4.length === 3) idx.push(...(front ? [k, k + 1, k + 2] : [k, k + 2, k + 1]));
    else idx.push(...(front ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
  };
  list.forEach((f, i) => {
    const F = f.front, R = rects[i], y0 = f.base - f.plinth, y1 = f.base + f.top;
    const at = (u, o, y) => [F.rx * u + F.nx * o, y, F.rz * u + F.nz * o];
    const e = F.off + 0.04;                          // eine Ebene vor dem vordersten Wandstück
    if (f.full) {                                    // ganze Wand: die Wandflächen selbst (auch Giebel) mit dem Bild belegen
      const tu = (u) => R.u0 + Math.min(1, Math.max(0, (u - F.u0) / (F.u1 - F.u0))) * (R.u1 - R.u0);
      const tv = (y) => R.vBot + Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) * (R.vTop - R.vBot);
      for (const q of F.polys) {
        const c = clipBelow(q, y0), pts = [];
        for (let j = 0; j < c.length; j += 2) {
          const last = pts[pts.length - 1];
          if (!last || Math.abs(last.x - c[j]) > 1e-3 || Math.abs(last.y - c[j + 1]) > 1e-3) pts.push(new THREE.Vector2(c[j], c[j + 1]));
        }
        if (pts.length < 3) continue;
        for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) {
          const v = t.map(k => pts[k]);
          quad(v.map(p => at(p.x, e, p.y)), [F.nx, 0, F.nz], v.map(p => [tu(p.x), tv(p.y)]));
        }
      }
      return;
    }
    quad([at(F.u0, e, y0), at(F.u1, e, y0), at(F.u1, e, y1), at(F.u0, e, y1)], [F.nx, 0, F.nz],
      [[R.u0, R.vBot], [R.u1, R.vBot], [R.u1, R.vTop], [R.u0, R.vTop]]);
    // Steht die Front vor einem zurückgesetzten Endstück, schließt ein Seitenteil die Lücke (Randfarbe des Bildes)
    const ends = [[F.u0, F.parts[0].off, -1, R.u0 + 0.0002], [F.u1, F.parts[F.parts.length - 1].off, 1, R.u1 - 0.0002]];
    for (const [u, back, s, tu] of ends) {
      if (e - back < 0.08) continue;
      quad([at(u, back, y0), at(u, e, y0), at(u, e, y1), at(u, back, y1)], [s * F.rx, 0, s * F.rz],
        [[tu, R.vBot], [tu, R.vBot], [tu, R.vTop], [tu, R.vTop]]);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, D.mat.shopFront);
  m.name = 'shopFronts';
  m.receiveShadow = true;
  m.userData.shops = list.map(f => ({ name: f.shop.name, width: +f.width.toFixed(2), top: +f.top.toFixed(2), plinth: +f.plinth.toFixed(2),
    base: +f.base.toFixed(2), eave: +f.eave.toFixed(2), full: f.full, photo: f.photo,
    outline: f.outline && f.outline.map(q => q.map(v => +v.toFixed(2))), center: [+(f.front.rx * (f.front.u0 + f.front.u1) / 2 + f.front.nx * f.front.off).toFixed(1),
      +(f.front.rz * (f.front.u0 + f.front.u1) / 2 + f.front.nz * f.front.off).toFixed(1)], normal: [+f.front.nx.toFixed(2), +f.front.nz.toFixed(2)] }));
  m.userData.skipped = fronts.filter(f => !list.includes(f)).map(f => `${f.shop.name} (Höhe ${f.top.toFixed(2)} m)`);
  return m;
}

/** Gelände-Ring außen (grobes Raster) mit Loch für die fein gekachelte Mitte. */
function terrainMesh(H, ext, step, hole, dh, mat, yOff) {
  const cnt = Math.round(2 * ext / step) + 1;
  const pos = new Float32Array(cnt * cnt * 3), uv = new Float32Array(cnt * cnt * 2);
  for (let j = 0; j < cnt; j++) for (let i = 0; i < cnt; i++) {
    const x = -ext + i * step, z = -ext + j * step, k = j * cnt + i;
    pos[k * 3] = x; pos[k * 3 + 1] = H(x, z) + yOff; pos[k * 3 + 2] = z;
    uv[k * 2] = (x + dh) / (2 * dh); uv[k * 2 + 1] = 1 - (z + dh) / (2 * dh);
  }
  const idx = [];
  for (let j = 0; j < cnt - 1; j++) for (let i = 0; i < cnt - 1; i++) {
    const x0 = -ext + i * step, z0 = -ext + j * step;
    if (hole && x0 >= -hole && x0 + step <= hole && z0 >= -hole && z0 + step <= hole) continue;
    const a = j * cnt + i, b = a + 1, c = a + cnt, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

/** Index einer Geländekachel mit s×s Zellen + Schürze (für alle Kacheln derselben Stufe geteilt). */
function chunkIndex(s) {
  const cnt = s + 1, idx = [];
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const a = j * cnt + i, b = a + 1, c = a + cnt, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const ring = [];                  // Rand umlaufend: unten (+x), rechts (+z), oben (−x), links (−z)
  for (let i = 0; i < s; i++) ring.push(i);
  for (let j = 0; j < s; j++) ring.push(j * cnt + s);
  for (let i = s; i > 0; i--) ring.push(s * cnt + i);
  for (let j = s; j > 0; j--) ring.push(j * cnt);
  const base = cnt * cnt, nb = ring.length;
  for (let k = 0; k < nb; k++) {    // Schürzen-Vierecke zeigen nach außen
    const k2 = (k + 1) % nb;
    idx.push(ring[k], ring[k2], base + k, ring[k2], base + k2, base + k);
  }
  const n = base + nb;
  return new THREE.BufferAttribute(n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1);
}

/**
 * @returns {Promise<null | {spawn, isFree, terrainAt, tick}>}  null = Daten fehlen → Aufrufer baut flach weiter
 */
/**
 * Gespeichertes Bild aller Ladenfronten (tools/ladenfronten_backen.mjs) samt Stand der Zeichen-Quellen:
 * { vorrat: { schluessel, rects, bild } | null, stand }. Ob es passt, entscheidet shopFrontMesh.
 */
async function ladeGebackeneFronten(dir, name) {
  if (!name) return { vorrat: null, stand: '' };
  const stand = ladenfrontenStand().catch(() => '');
  let vorrat = null;
  if (!BACKEN) try {                                // beim Backen immer frisch malen
    const info = await fetch(dir + name + '.json').then((r) => (r.ok ? r.json() : null));
    if (info) vorrat = { schluessel: info.schluessel, rects: info.rects, tex: (await bildTextur(dir + info.bild)).tex };
  } catch { vorrat = null; }
  return { vorrat, stand: await stand };
}

/** ?backen=1: frisch gemaltes Atlasbild im DOM ablegen (das Werkzeug liest es dort und speichert es). */
function gebackenAblegen({ canvas, rects }, schluessel) {
  const el = document.createElement('script');
  el.type = 'application/json';
  el.id = 'ladenfronten-back';
  el.textContent = JSON.stringify({ schluessel, rects, breite: canvas.width, hoehe: canvas.height, daten: canvas.toDataURL('image/webp', 0.9) });
  document.body.appendChild(el);
}

export async function buildNrwLevel(ctx, loc, osm, U) {
  const { mapGroup, obstacles, worldColliders, ground, ARENA, isActive = () => true, setTerrain, setTick } = ctx;
  const cTreePromise = loadCTreePack();
  const frontenPromise = ladeGebackeneFronten(loc.nrw, loc.fronten);
  let D;
  try { D = await loadData(loc.nrw); }
  catch (err) { console.warn('NRW-Daten nicht ladbar – flache OSM-Kulisse wird gebaut:', err); return null; }
  if (D.meta.name === 'much') await loadShopPhotos();     // eigene Fassadenfotos (fehlende → gezeichnete Front)
  const cTreePack = await cTreePromise;
  const fronten = await frontenPromise;
  if (!isActive()) return null;
  // Stückweise bauen: nach ~30 ms Rechnen bekommt der Browser kurz frei (zeichnen, Klicks). Am Stück hing die Seite
  // beim Laden von Much sonst rund zwei Sekunden. Die Karte bleibt bis zum Schluss unsichtbar (kein halber Ort im
  // Bild); wurde inzwischen eine andere Karte gewählt, bricht der Bau ab.
  let scheibe = performance.now();
  const luft = async () => {
    if (performance.now() - scheibe < 30) return true;
    await (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
    scheibe = performance.now();
    return isActive();
  };
  mapGroup.visible = false;
  // Sven, 16.12.2026: "ich will das dieses gruene bild geloescht wird sofort" - die gruene
  // Ersatzwiese stand waehrend des Baus hinter dem Startmenue. Sie ist jetzt von Anfang an aus.
  ground.visible = false;

  const M = U.getMats(), G = U.shared();
  const bMinX = ctx.bounds?.minX ?? -(ctx.bounds?.x ?? ARENA);
  const bMaxX = ctx.bounds?.maxX ?? (ctx.bounds?.x ?? ARENA);
  const bMinZ = ctx.bounds?.minZ ?? -(ctx.bounds?.z ?? ARENA);
  const bMaxZ = ctx.bounds?.maxZ ?? (ctx.bounds?.z ?? ARENA);
  const bx = Math.max(Math.abs(bMinX), Math.abs(bMaxX));
  const bz = Math.max(Math.abs(bMinZ), Math.abs(bMaxZ));
  const bound = Math.max(bx, bz);
  const { meta, q } = D;
  if (meta.name === 'much') applyMuchTerrainFixes(D);
  const T = meta.terrain, n = T.n, half = T.half, hmin = T.hmin, sc = T.scale;
  const H = (x, z) => {
    let gx = x + half, gz = z + half;
    gx = gx < 0 ? 0 : gx > n - 1.001 ? n - 1.001 : gx;
    gz = gz < 0 ? 0 : gz > n - 1.001 ? n - 1.001 : gz;
    const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * n + ix;
    return hmin + sc * ((q[i] * (1 - fx) + q[i + 1] * fx) * (1 - fz) + (q[i + n] * (1 - fx) + q[i + n + 1] * fx) * fz);
  };
  U.showOsmCredit(`Gelände, Gebäude, Luftbild: Geobasis NRW (dl-de/zero-2-0) · Wege © OpenStreetMap-Mitwirkende (ODbL) · ${loc.label}`);
  const nearDH = meta.dop.near.half, farDH = meta.dop.far.half;
  const disposables = [];            // Geometrien, die nicht direkt an einem Mesh in mapGroup hängen

  // ---------- Gelände: fein gekachelte Mitte (deckt die Spielfläche) + grober Außenring ----------
  const gi = worldColliders.indexOf(ground); if (gi >= 0) worldColliders.splice(gi, 1);
  const FINE = Math.min(Math.floor((half - 8) / CHUNK) * CHUNK,
    Math.max(Math.ceil((bound + 6) / CHUNK) * CHUNK, Math.floor(nearDH / CHUNK) * CHUNK));
  const NF = 2 * FINE + 1;
  const nrmF = new Float32Array(NF * NF * 3);        // Normalen fürs ganze feine Raster (alle Stufen nutzen dieselben → kein Licht-Springen)
  for (let j = 0; j < NF; j++) {
    for (let i = 0; i < NF; i++) {
      const x = i - FINE, z = j - FINE, k = (j * NF + i) * 3;
      const hx = H(x - 1, z) - H(x + 1, z), hz = H(x, z - 1) - H(x, z + 1), l = Math.hypot(hx, 2, hz);
      nrmF[k] = hx / l; nrmF[k + 1] = 2 / l; nrmF[k + 2] = hz / l;
    }
    if (!(await luft())) return null;
  }
  const TILE = FINE / Math.max(2, Math.round(FINE / 120));     // ~110–130 m, Kachelgrenzen fallen auf den Rand des scharfen Luftbilds
  const lodIndex = LOD_STEP.map(st => chunkIndex(CHUNK / st));
  const chunks = [];
  for (let z0 = -FINE; z0 < FINE; z0 += CHUNK) for (let x0 = -FINE; x0 < FINE; x0 += CHUNK) {
    const inNear = Math.max(Math.abs(x0), Math.abs(z0), Math.abs(x0 + CHUNK), Math.abs(z0 + CHUNK)) <= nearDH;
    const dh = inNear ? nearDH : farDH;
    const geos = LOD_STEP.map((st, li) => {
      const s = CHUNK / st, cnt = s + 1, nv = cnt * cnt + 4 * s;
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
      const put = (k, x, z, yOff) => {
        pos[k * 3] = x; pos[k * 3 + 1] = H(x, z) + yOff; pos[k * 3 + 2] = z;
        const f = ((z + FINE) * NF + (x + FINE)) * 3;
        nor[k * 3] = nrmF[f]; nor[k * 3 + 1] = nrmF[f + 1]; nor[k * 3 + 2] = nrmF[f + 2];
        uv[k * 2] = (x + dh) / (2 * dh); uv[k * 2 + 1] = 1 - (z + dh) / (2 * dh);
      };
      for (let j = 0; j < cnt; j++) for (let i = 0; i < cnt; i++) put(j * cnt + i, x0 + i * st, z0 + j * st, 0);
      let k = cnt * cnt;                // Schürze: Randpunkte in derselben Reihenfolge wie chunkIndex, abgesenkt
      for (let i = 0; i < s; i++) put(k++, x0 + i * st, z0, -SKIRT);
      for (let j = 0; j < s; j++) put(k++, x0 + CHUNK, z0 + j * st, -SKIRT);
      for (let i = s; i > 0; i--) put(k++, x0 + i * st, z0 + CHUNK, -SKIRT);
      for (let j = s; j > 0; j--) put(k++, x0, z0 + j * st, -SKIRT);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(lodIndex[li]);
      g.computeBoundingSphere();
      return g;
    });
    const m = new THREE.Mesh(geos[3], inNear ? D.mat.groundNear : D.mat.groundFar);
    m.receiveShadow = true;
    m.userData.dispose = () => geos.forEach(g => g.dispose());
    m.userData.lodGeos = geos;                       // alle Detailstufen beim Laden vorab hochladen (main.js)
    mapGroup.add(m);
    chunks.push({ m, geos, cx: x0 + CHUNK / 2, cz: z0 + CHUNK / 2, lod: 3 });
    if (!(await luft())) return null;
  }
  mapGroup.add(terrainMesh(H, half, 8, FINE, farDH, D.mat.groundOuter, -0.15));
  {   // Boden hinter dem Geländeraster (im Nebel)
    const size = 2400, g = new THREE.PlaneGeometry(size, size);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size / 8, uv.getY(i) * size / 8);
    M.farGround.color.set('#b9bfa8');
    const far = new THREE.Mesh(g, M.farGround);
    far.rotation.x = -Math.PI / 2; far.position.y = hmin - 1.5;
    mapGroup.add(far);
  }
  // Schuss-Treffer auf dem Gelände: Strahl gegen das Höhenraster abtasten (statt Hunderttausender Dreiecke)
  const terrainHit = new THREE.Object3D();
  terrainHit.name = 'terrain';
  terrainHit.raycast = function (raycaster, intersects) {
    const o = raycaster.ray.origin, d = raycaster.ray.direction;
    if (o.y < H(o.x, o.z)) return;
    const far = Math.min(raycaster.far, 450);
    for (let t = 0.5; t <= far; t += 0.5) {
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (o.y + d.y * t < H(x, z)) {
        let a = t - 0.5, b = t;
        for (let k = 0; k < 10; k++) { const m = (a + b) / 2; if (o.y + d.y * m < H(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
        const tt = (a + b) / 2;
        if (tt >= raycaster.near) intersects.push({ distance: tt, point: new THREE.Vector3(o.x + d.x * tt, o.y + d.y * tt, o.z + d.z * tt), object: this });
        return;
      }
    }
  };
  worldColliders.push(terrainHit);

  // ---------- Kacheln für Häuser und Bäume ----------
  const tiles = new Map();
  const tileAt = (x, z) => {
    const ix = Math.floor(x / TILE), iz = Math.floor(z / TILE), key = ix + '_' + iz;
    let t = tiles.get(key);
    if (!t) {
      const cx = (ix + 0.5) * TILE, cz = (iz + 0.5) * TILE, hs = TILE / 2;
      const near = Math.max(Math.abs(cx), Math.abs(cz)) + hs <= nearDH;     // ganz im scharfen Luftbild?
      t = { cx, cz, hs, near, dh: near ? nearDH : farDH, buf: new TBuf(true), leafy: [], conif: [], trees: null };
      tiles.set(key, t);
    }
    return t;
  };

  // ---------- Gebäude (LoD2) ----------
  // Kirchenschiff und Bank: eigene Ebenen aus src/much-landmarks.js (die Kirchen-Ebene gilt für alle NRW-Orte)
  D.mat.wallArray ||= wallArrayTexture({ ...M.T, ...muchWallTextures() });
  D.mat.bNear ||= buildingMaterial(D.mat.wallArray, D.tex.near);
  D.mat.bFar ||= buildingMaterial(D.mat.wallArray, D.tex.far);
  const buildingRings = [];
  const tallBuildings = [];
  // Läden in Much (src/much-shops.js): echter Haustyp + gezeichnete Ladenfront zur Straße
  const shopOf = (b) => (meta.name === 'much' ? (MUCH_SHOPS[b.addr] || MUCH_SHOPS['id:' + b.id] || null) : null);
  const mainRoads = osm.roadLines.filter(l => l.main);
  const shopRoads = mainRoads.length ? mainRoads : osm.roadLines;
  const roadsNamed = (street) => { const r = osm.roadLines.filter(l => l.name === street); return r.length ? r : shopRoads; };
  const doorRoads = osm.roadLines.filter(l => l.width >= 2.9);   // Haustüren zeigen zu Straßen und Zufahrten, nicht zu Fußwegen
  const shopFronts = [];
  let count = 0;
  MUCH_ORT = meta.name === 'much';
  if (meta.name === 'much' && !D.buildingFixesApplied) {
    applyMuchBuildingFixes(D.buildings);
    addMuchTankstellenLaden(D.buildings, H);
    D.buildingFixesApplied = true;
  }
  const within = (b, padX, padZ = padX) => b.maxX > bMinX - padX && b.minX < bMaxX + padX && b.maxZ > bMinZ - padZ && b.minZ < bMaxZ + padZ;
  // Erst alle Läden aufstocken, dann wissen die Nachbarn, wie hoch sie wirklich sind (Regel 1: Fenster hinter
  // einem Nachbarhaus oder im Hang werden ruhige Wand)
  for (const b of D.buildings) { const s = shopOf(b); if (s?.raise) raiseBuilding(b, s.raise); }
  const front = frontHeights(D.buildings, H);
  for (const b of D.buildings) {
    let bb = null;
    for (const g of b.g) {
      const r = U.bounds(g);
      bb = bb ? { minX: Math.min(bb.minX, r.minX), maxX: Math.max(bb.maxX, r.maxX), minZ: Math.min(bb.minZ, r.minZ), maxZ: Math.max(bb.maxZ, r.maxZ) } : r;
    }
    if (!bb) continue;
    const t = tileAt((bb.minX + bb.maxX) / 2, (bb.minZ + bb.maxZ) / 2);
    const rng = U.mulberry32(seedOf(b.id || ''));
    const shop = shopOf(b);
    if (shop?.raise) raiseBuilding(b, shop.raise);   // nach dem LoD2-Stand aufgestockt
    let floorY = b.y0;                       // Geschossraster ab hier; bei Läden ab dem Straßenniveau vor der Front
    let frontNormal = null;
    if (shop) {
      const roads = roadsNamed(shop.street || b.street || 'Hauptstraße');   // Front zeigt zur eigenen Straße, nicht zur nächstbesten
      // Hauptfront plus weitere Fronten desselben Hauses (shop.more, z. B. die Straßenseite eines Eckladens)
      [shop, ...(shop.more || [])].forEach((spec, k) => {
        const name = spec.name || shop.name;
        const F = roads.length ? streetFront(b, roads, spec) : null;
        if (!F) { console.warn('Ladenfront nicht gefunden:', name); return; }
        const lv = streetLevel(F, H, b.y0);
        if (k === 0) { floorY = lv.base; frontNormal = [F.nx, F.nz]; }
        // full: Bild über die ganze Wand bis in den Giebel (Höhe = höchster Punkt der Wand), sonst nur Erdgeschoss.
        // Ein eigenes Foto der Wand (photo) bedeckt immer die ganze Wand.
        const photo = shopPhotoOf(spec), full = !!spec.full || !!photo;
        if (!photo && !spec.draw) return;                  // Wohnhaus nur mit Foto: ohne Foto keine Front
        let top = Math.min(SHOP_TOP, F.eave - 0.05 - lv.base + (spec.above || 0));   // above: Schild ragt über die Traufe
        if (full) for (const q of F.polys) for (let j = 1; j < q.length; j += 2) top = Math.max(top, q[j] - lv.base);
        shopFronts.push({ shop: { name, draw: spec.draw, tint: spec.tint || shop.tint }, photo, px: spec.px || shop.px, front: F, base: lv.base,
          plinth: lv.base - lv.bottom, width: F.u1 - F.u0, top, full, eave: F.eave - lv.base });
      });
    }
    const style = shop ? shop.wall : styleFor(b, rng);
    const isSpecial = style.startsWith('shop') || style === 'church' || style.endsWith('_shop');
    const fest = shop ? null : muchTint(b, style, rng);    // Farbe nach Svens Bildern (Adresse oder Straße)
    const tint = new THREE.Color(
      shop ? (shop.tint || '#ffffff')
      : fest ? fest
      : isSpecial || style === 'brick' || style === 'klinker' ? '#ffffff'
      : style === 'slate' ? U.pick(rng, ['#ffffff', '#eef0f4', '#e4e8ee'])
      : style === 'fachwerk' ? U.pick(rng, ['#ffffff', '#fbf6ec'])
      : U.pick(rng, U.PLASTER)
    );
    const layer = Math.max(0, WALL_LAYERS.indexOf(style));
    // Wohnhäuser bekommen eine Haustür auf der Seite zur nächsten Straße (Läden haben ihre eigene Front)
    let doorDir = null;
    if (!shop && hasDoor(layer) && doorRoads.length) {
      const cx = (bb.minX + bb.maxX) / 2, cz = (bb.minZ + bb.maxZ) / 2, q = nearestRoad(doorRoads, cx, cz);
      if (q && q.d > 0.5) doorDir = [(q.x - cx) / q.d, (q.z - cz) / q.d];
    }
    const hull = [];
    addBuildingWalls(t.buf, hull, b, floorY, tint, layer, frontNormal, front, doorDir);
    for (const p of b.r) addRoof(t.buf, hull, p, t.dh);
    if (hull.length) {   // unsichtbare Trefferhülle je Gebäude: Schüsse prüfen nur Häuser in Strahlnähe
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3));
      g.computeBoundingSphere();
      const hm = new THREE.Mesh(g, D.mat.hull);
      hm.name = 'building';
      hm.userData = { id: b.id, addr: b.addr, street: b.street, nr: b.nr };
      worldColliders.push(hm); disposables.push(g);
    }
    for (const g of b.g) {
      const ring = U.signedArea(g) > 0 ? U.reverseRing(g) : g.slice();
      const gb = U.bounds(ring);
      buildingRings.push({ ring, b: gb });
      if (within(gb, 2, 2)) obstacles.push({ ...gb, minY: b.exactMinY ? b.y0 : b.y0 - 2, maxY: b.y1, top: b.y1 - b.y0, poly: ring });
    }
    const h = b.y1 - b.y0;
    if (within(bb, -6, -6) && h > 9) tallBuildings.push({ h, c: [(bb.minX + bb.maxX) / 2, (bb.minZ + bb.maxZ) / 2] });
    count++;
    if (!(await luft())) return null;
  }

  // ---------- Hilfstests ----------
  const insideBuilding = (x, z, pad) => {
    for (const r of buildingRings) {
      const b = r.b;
      if (x < b.minX - pad || x > b.maxX + pad || z < b.minZ - pad || z > b.maxZ + pad) continue;
      if (pointInPoly(x, z, r.ring)) return true;
      if (pad > 0 && closestOnPoly(x, z, r.ring, _cp).d2 < pad * pad) return true;
    }
    return false;
  };

  // ---------- Bäume (echte Standorte, Kronenfarbe aus dem Luftbild), je Kachel zu einem Mesh gebacken ----------
  D.geo ||= {
    leafHi: indexedSphere(new THREE.IcosahedronGeometry(1, 1)),    // nahe Kronen: 80 Dreiecke
    leafLo: indexedSphere(new THREE.IcosahedronGeometry(1, 0)),    // ferne Kronen: 20 Dreiecke, weich schattiert
    cone: new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0),
    trunk: new THREE.CylinderGeometry(0.14, 0.22, 1, 5, 1, true).translate(0, 0.5, 0),
    trunkHit: new THREE.CylinderGeometry(0.2, 0.25, 1, 5).translate(0, 0.5, 0),
  };
  const trees = [];
  for (const t of meta.trees || []) {
    if (!insideBuilding(t[0], t[1], 0.3)) trees.push(t);
    if (!(await luft())) return null;
  }
  for (const t of trees) { const tl = tileAt(t[0], t[1]); (t[3] < 0.24 * t[2] ? tl.conif : tl.leafy).push(t); }
  {
    const qt = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 }, trunkCol = new THREE.Color('#5a4330');
    // Kronenfarbe aus dem Luftbild, auf plausible Laubtöne begrenzt (Blutbuchen dürfen rot bleiben).
    // rgb: vorher gesicherte Farbe (meta.trees[i][4], tools/luftbild_putzen.py), weil im geputzten Luftbild an der
    // Stelle der Krone jetzt Boden ist; ohne sie wie bisher aus dem Luftbild.
    const aerial = (x, z, rgb) => {
      if (rgb !== undefined) return col.setHex(rgb, THREE.SRGBColorSpace);
      const inNear = Math.abs(x) < nearDH && Math.abs(z) < nearDH, dh = inNear ? nearDH : farDH;
      return (inNear ? D.sample.near : D.sample.far)((x + dh) / (2 * dh), (z + dh) / (2 * dh), col);
    };
    const tint = (x, z, rgb) => {
      aerial(x, z, rgb);
      col.getHSL(hsl, THREE.SRGBColorSpace);
      const reddish = (hsl.h > 0.85 || hsl.h < 0.04) && hsl.s > 0.18;
      const h = reddish ? hsl.h : (hsl.h > 0.13 && hsl.h < 0.45 ? hsl.h : 0.26);
      return col.setHSL(h, THREE.MathUtils.clamp(hsl.s * 1.25, reddish ? 0.25 : 0.32, 0.62),
        THREE.MathUtils.clamp(hsl.l, 0.2, 0.34), THREE.SRGBColorSpace);
    };
    const rr = U.mulberry32(77);
    const leafTintFromAerial = (x, z, rgb) => {
      aerial(x, z, rgb);
      col.getHSL(hsl, THREE.SRGBColorSpace);
      const lMul = THREE.MathUtils.lerp(0.84, 1.06, THREE.MathUtils.clamp((hsl.l - 0.16) / 0.2, 0, 1));
      const warm = hsl.h < 0.24 ? 1.05 : 0.94;
      return new THREE.Color().setRGB(lMul * warm, lMul, lMul * 0.92);
    };
    for (const tl of tiles.values()) {
      if (!tl.leafy.length && !tl.conif.length) continue;
      const hi = [], lo = [], trunks = [], hiItems = [];
      for (const t of tl.leafy) {
        const [x, z, h, r, rgb] = t, ry = Math.max(0.8, Math.min(r * 0.9, (h - 2.6) / 2));   // Krone erst ab ~2,6 m
        const yaw = rr() * Math.PI * 2;
        qt.setFromAxisAngle(up, yaw);
        const m4 = new THREE.Matrix4().compose(v.set(x, H(x, z) + h - ry, z), qt, s.set(r, ry, r));
        const c = tint(x, z, rgb).clone();
        if (!cTreePack) hi.push({ geo: D.geo.leafHi, m4, col: c });
        lo.push({ geo: D.geo.leafLo, m4, col: c });
        if (cTreePack) {
          const variant = cTreePack.leafy[Math.floor(rr() * cTreePack.leafy.length)];
          const sy = Math.max(2.8, h);
          const sxz = sy * THREE.MathUtils.clamp(r / Math.max(0.8, variant.crownRatio * sy), 0.72, 1.05);
          hiItems.push({
            variant,
            matrix: new THREE.Matrix4().compose(v.set(x, H(x, z) - 0.18, z), qt, s.set(sxz, sy, sxz)),
            leafColor: leafTintFromAerial(x, z, rgb),
          });
        }
      }
      for (const t of tl.conif) {
        const [x, z, h, r, rgb] = t;
        const c = tint(x, z, rgb).clone();
        const part = { geo: D.geo.cone, m4: new THREE.Matrix4().compose(v.set(x, H(x, z) + h * 0.22, z), qt.identity(), s.set(r * 1.15, h * 0.8, r * 1.15)), col: c };
        if (!cTreePack) hi.push(part);
        lo.push(part);
        if (cTreePack) {
          const variant = cTreePack.conif[Math.floor(rr() * cTreePack.conif.length)];
          const sy = Math.max(3.0, h);
          const sxz = sy * THREE.MathUtils.clamp(r / Math.max(0.7, variant.crownRatio * sy), 0.75, 1.05);
          qt.setFromAxisAngle(up, rr() * Math.PI * 2);
          hiItems.push({
            variant,
            matrix: new THREE.Matrix4().compose(v.set(x, H(x, z) - 0.18, z), qt, s.set(sxz, sy, sxz)),
            leafColor: leafTintFromAerial(x, z, rgb),
          });
        }
      }
      for (const t of tl.leafy.concat(tl.conif)) {   // Stämme-Hüllen für Treffer & (falls ohne C-Pack) nahe LOD
        const [x, z, h, r] = t, th = Math.max(2.8, h * 0.45), rad = 0.7 + r * 0.12;
        const m4 = new THREE.Matrix4().compose(v.set(x, H(x, z) - 0.2, z), qt.identity(), s.set(rad, th, rad));
        if (!cTreePack) hi.push({ geo: D.geo.trunk, m4, col: trunkCol });
        trunks.push(m4);
      }
      const gLo = bakeParts(lo);
      const gHi = cTreePack ? null : bakeParts(hi);
      const mesh = new THREE.Mesh(gLo, D.mat.trees);
      mesh.castShadow = !cTreePack;
      mesh.userData.dispose = () => { gHi?.dispose(); gLo.dispose(); };
      mesh.userData.lodGeos = [gLo, gHi || gLo];
      mapGroup.add(mesh);

      let hiGroup = null;
      if (cTreePack && hiItems.length) {
        const built = buildCTreeInstances(hiItems, { castShadow: false });
        hiGroup = built.group;
        hiGroup.visible = false;
        hiGroup.userData.isCTreeGroup = true;
        mapGroup.add(hiGroup);
        disposables.push({ dispose: built.dispose });
      }
      tl.trees = { mesh, hi: gHi, lo: gLo, hiGroup };
      // Stämme auf der Spielfläche fangen Kugeln: unsichtbare Hüllen (werden nie gezeichnet)
      if (Math.abs(tl.cx) - tl.hs < bx + 8 && Math.abs(tl.cz) - tl.hs < bz + 8) {
        const im = new THREE.InstancedMesh(D.geo.trunkHit, D.mat.hull, trunks.length);
        trunks.forEach((m4, i) => im.setMatrixAt(i, m4));
        im.computeBoundingSphere(); im.name = 'trunks';
        worldColliders.push(im);
      }
      if (!(await luft())) return null;
    }
    for (const t of trees) {
      const [x, z, h] = t;
      if (Math.abs(x) > bx + 1 || Math.abs(z) > bz + 1) continue;
      const gy = H(x, z), r = 0.35;
      obstacles.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: gy - 1, maxY: gy + h, top: Math.max(3, h * 0.4) });
    }
  }

  // ---------- Kachel-Meshes der Häuser (Wände + Dächer in einem) ----------
  for (const tl of tiles.values()) {
    const m = tl.buf.mesh(tl.near ? D.mat.bNear : D.mat.bFar);
    if (m) mapGroup.add(m);
    tl.buf = null;                                    // Rohdaten freigeben
    if (!(await luft())) return null;
  }
  // ---------- Ladenfronten (Much): ein zusätzlicher Draw-Call ----------
  const shopMesh = shopFrontMesh(D, shopFronts, fronten);
  if (shopMesh) mapGroup.add(shopMesh);
  // ---------- Wahrzeichen in Much (Kirchturm, Kugelbrunnen): ein Draw-Call ----------
  let landmarks = null;
  let muchCustom = null;
  if (meta.name === 'much') {
    landmarks = buildMuchLandmarks(H, D.mat.hull);
    mapGroup.add(landmarks.mesh);
    worldColliders.push(landmarks.hull); disposables.push(landmarks.hull.geometry);
    for (const o of landmarks.obstacles) {
      const ring = U.signedArea(o.poly) > 0 ? U.reverseRing(o.poly) : o.poly;
      obstacles.push({ ...o, poly: ring });
    }
    tallBuildings.push(landmarks.tall);
    muchCustom = buildMuchCustomStructures(H);
    if (muchCustom) mapGroup.add(muchCustom);
    // Aral-Tankstelle: Tankdach, Zapfinseln, Glasfront (der Laden selbst steht oben bei den Häusern)
    const tanke = buildMuchTankstelle(H, D.mat.hull);
    mapGroup.add(tanke.group);
    worldColliders.push(tanke.hull);
    for (const o of tanke.obstacles) {
      if (o.poly && U.signedArea(o.poly) > 0) o.poly = U.reverseRing(o.poly);
      obstacles.push(o);
    }
  }

  // ---------- Foto-Mesh von Geobasis NRW (tools/nrw_mesh_fetch.py), Probe: localStorage rod.mesh = '1' ----------
  // Ersetzt nur das Bild – Gelände-Höhen, Häuser-Kollision und Treffer bleiben die bisherigen Daten.
  let photoMeshOn = false;
  if (localStorage.getItem('rod.mesh') === '1') {
    const pm = await loadPhotoMesh(loc.nrw + 'mesh/');
    if (!isActive()) return null;
    if (pm) {
      photoMeshOn = true;
      mapGroup.add(pm.group);
      const [ex, ez] = pm.half;
      for (const c of chunks) {                     // Geländekacheln ganz im Mesh ausblenden, Randkacheln absenken
        const inside = Math.abs(c.cx) + CHUNK / 2 < ex && Math.abs(c.cz) + CHUNK / 2 < ez;
        if (inside) c.m.visible = false; else c.m.position.y = -0.5;
      }
      for (const o of mapGroup.children) {           // gebaute Häuser, Bäume und Ladenfronten zeigt jetzt das Foto
        if ((o.isMesh && (o.material === D.mat.bNear || o.material === D.mat.bFar || o.material === D.mat.trees || o === shopMesh || o === landmarks?.mesh || o === muchCustom)) || o.userData?.isCTreeGroup || o.name === 'muchTankstelle') o.visible = false;
      }
    }
  }

  // ---------- Bauzaun als Spielgrenze (folgt dem Gelände) ----------
  {
    const posts = [];
    for (let s = bMinX + 1.75; s < bMaxX; s += 3.5) {
      for (const zEdge of [bMinZ, bMaxZ]) {
        if (!insideBuilding(s, zEdge, 0.3)) posts.push({ x: s, z: zEdge, rot: 0 });
      }
    }
    for (let s = bMinZ + 1.75; s < bMaxZ; s += 3.5) {
      for (const xEdge of [bMinX, bMaxX]) {
        if (!insideBuilding(xEdge, s, 0.3)) posts.push({ x: xEdge, z: s, rot: Math.PI / 2 });
      }
    }
    const panels = new THREE.InstancedMesh(G.panel, M.fence, posts.length);
    const feet = new THREE.InstancedMesh(G.foot, M.fenceFoot, posts.length * 2);
    const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    posts.forEach((p, i) => {
      qt.setFromAxisAngle(up, p.rot);
      const dx = Math.cos(p.rot) * 1.75, dz = -Math.sin(p.rot) * 1.75;
      const ya = H(p.x - dx, p.z - dz), yb = H(p.x + dx, p.z + dz);
      panels.setMatrixAt(i, m4.compose(v.set(p.x, Math.min(ya, yb) - 0.05, p.z), qt, one));
      feet.setMatrixAt(i * 2, m4.compose(v.set(p.x - dx, ya, p.z - dz), qt, one));
      feet.setMatrixAt(i * 2 + 1, m4.compose(v.set(p.x + dx, yb, p.z + dz), qt, one));
    });
    panels.castShadow = true; panels.computeBoundingSphere(); feet.computeBoundingSphere();
    mapGroup.add(panels, feet);
  }

  // ---------- Spawn: freie Stelle auf einer Straße nahe der Mitte ----------
  const blocked = (x, z, r) => {
    for (const o of obstacles) {
      if (x < o.minX - r || x > o.maxX + r || z < o.minZ - r || z > o.maxZ + r) continue;
      if (!o.poly || pointInPoly(x, z, o.poly) || closestOnPoly(x, z, o.poly, _cp).d2 < r * r) return true;
    }
    return insideBuilding(x, z, r);
  };
  let spawn = null, bestD = Infinity;
  const [shx, shz] = osm.spawnHint || [0, 0];         // gewünschter Startpunkt (z. B. Kirchplatz), sonst die Mitte
  // Mit spawnStreet nur auf Straßen dieses Namens suchen. Gibt es keine, dann wie bisher auf allen.
  const named = osm.spawnStreet ? osm.roadLines.filter((l) => l.name === osm.spawnStreet) : [];
  for (const l of (named.length ? named : osm.roadLines)) {
    const p = l.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, len = Math.hypot(dx, dz) || 1e-6;
      for (let s = 0; s <= len; s += 2) {
        const x = ax + dx * s / len, z = az + dz * s / len;
        if (x < bMinX + 8 || x > bMaxX - 8 || z < bMinZ + 8 || z > bMaxZ - 8) continue;
        const d = Math.hypot(x - shx, z - shz) + (l.main ? 0 : 6);
        if (d < bestD && !blocked(x, z, 1.3)) { bestD = d; spawn = { x, z }; }
      }
    }
  }
  if (!spawn) spawn = { x: 0, z: 0 };
  // Blick zum vorgegebenen Ziel (spawnLook), sonst zum höchsten Gebäude in der Nähe des Starts, sonst zur Mitte
  const nearTall = tallBuildings.filter(b => Math.hypot(b.c[0] - spawn.x, b.c[1] - spawn.z) < 160).sort((a, b) => b.h - a.h)[0];
  const look = osm.spawnLook || (nearTall ? nearTall.c : [0, 0]);
  const ldx = look[0] - spawn.x, ldz = look[1] - spawn.z;
  spawn.yaw = Math.hypot(ldx, ldz) > 1 ? Math.atan2(-ldx, -ldz) : Math.PI;

  // ---------- Detailstufen je Bild: Gelände-Raster, Baumkronen, Stämme ----------
  const tileList = [...tiles.values()];
  const edgeDist = (cx, cz, hs, px, pz) => Math.hypot(Math.max(0, Math.abs(cx - px) - hs), Math.max(0, Math.abs(cz - pz) - hs));
  const tick = (cam) => {
    const px = cam.position.x, pz = cam.position.z;
    for (const c of chunks) {
      const d = edgeDist(c.cx, c.cz, CHUNK / 2, px, pz);
      const lod = d < LOD_DIST[0] ? 0 : d < LOD_DIST[1] ? 1 : d < LOD_DIST[2] ? 2 : 3;
      if (lod !== c.lod) { c.lod = lod; c.m.geometry = c.geos[lod]; }
    }
    for (const tl of tileList) {
      if (!tl.trees || photoMeshOn) continue;
      const isHi = edgeDist(tl.cx, tl.cz, tl.hs, px, pz) < TREE_HI;
      if (tl.trees.hiGroup) {
        tl.trees.hiGroup.visible = isHi;
        tl.trees.mesh.visible = !isHi;
      } else {
        const g = isHi ? tl.trees.hi : tl.trees.lo;
        if (tl.trees.mesh.geometry !== g) tl.trees.mesh.geometry = g;
      }
    }
  };
  tick({ position: new THREE.Vector3(spawn.x, 0, spawn.z) });
  {   // Aufräumen beim Kartenwechsel (Geometrien, die nicht direkt an einem mapGroup-Mesh hängen)
    const holder = new THREE.Object3D();
    holder.userData.dispose = () => disposables.forEach(g => g.dispose());
    mapGroup.add(holder);
  }

  mapGroup.visible = true;                            // erst jetzt: bis hierher war die fertige Karte unsichtbar
  if (setTerrain) setTerrain(H);
  if (setTick) setTick(tick);
  console.log(`🏔️ NRW-Kulisse "${loc.label}": ${count} LoD2-Gebäude, ${(meta.trees || []).length} Bäume, ${tiles.size} Kacheln, ` +
    `Gelände ±${half} m (fein ±${FINE} m), Spielfläche ${2 * bx} × ${2 * bz} m.`);
  return { spawn, isFree: (x, z, r = 1) => !blocked(x, z, r), terrainAt: H, tick,
    mapLayers: [{ image: D.tex.far.image, half: farDH, kopfueber: D.kopfueber }, { image: D.tex.near.image, half: nearDH, kopfueber: D.kopfueber }],   // Luftbild für die Karte (N)
    roads: osm.roadLines,
    shops: shopMesh ? shopMesh.userData.shops : [] };
}
