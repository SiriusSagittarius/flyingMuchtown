/**
 * Bodenfahrzeuge: 3D-Modelle (Ferrari 458, Enduro, Carbon-Bike, Weihnachtsschlitten) + Fahrphysik.
 * Kompatibel mit groundAt(x, z), collide/pushOutObstacles und WebAudio-Sound.
 * Steuerung am PC wie beim Besen: Die Maus lenkt, man fährt dahin, wohin man schaut. W Gas, S Bremse/rückwärts,
 * A/D lenken zusätzlich. Auf dem Handy lenkt der Joystick, Wischen dreht nur die Kamera.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getSharedGLTFLoader } from './gltf-loader.js?v=1';

const FERRARI_URL = new URL('../assets/models/gallery/vehicles/ferrari.glb', import.meta.url).href;
const FERRARI_AO_URL = new URL('../assets/models/gallery/vehicles/ferrari_ao.png', import.meta.url).href;
const BIKE_URL = new URL('../assets/models/gallery/vehicles/CarbonFrameBike.glb', import.meta.url).href;
const SLEIGH_URL = new URL('../assets/models/gallery/vehicles/santa_sleigh.glb', import.meta.url).href;
// Hoverbike "The Rocket" von TuppsM (Sketchfab, CC-BY-4.0), mit tools/waffen2_bauen.py verkleinert
const HOVER_URL = new URL('../assets/models/gallery/vehicles/hoverbike.glb', import.meta.url).href;

const MAUS_VOLL = 0.45;   // rad zwischen Blick und Fahrzeug, ab dem die Maus voll einschlägt

const glbCache = new Map();
let aoTexCache = null;

/**
 * Die vielen kleinen Netze eines Fahrzeugs je Material zusammenfassen, bewegliche Teile (Räder, Lenker) für sich. Das Rad hat über
 * 300 Netze, jedes war ein eigener Zeichenaufruf und noch einer für den Schatten. einzeln: Netze, die der Bau unten beim Namen nennt.
 */
function buendeln(scene, { beweglich = [], einzeln = [] } = {}) {
  const wurzel = scene.getObjectByName('RootNode') || scene;      // der Ferrari wird ab hier weiterverwendet
  wurzel.updateWorldMatrix(true, true);
  const traeger = (o) => { for (let k = o; k && k !== wurzel; k = k.parent) if (beweglich.includes(k.name)) return k; return wurzel; };
  const gruppen = new Map();
  wurzel.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences || einzeln.includes(o.name)) return;
    for (let k = o; k; k = k.parent) if (!k.visible || /^Shadow/i.test(k.name)) return;
    const h = traeger(o), g = o.geometry;
    const art = Object.entries(g.attributes).map(([n, a]) => n + a.itemSize + a.array.constructor.name + a.normalized).sort().join();
    const key = `${h.uuid} ${o.material.uuid} ${!!g.index} ${art}`;
    if (!gruppen.has(key)) gruppen.set(key, { h, netze: [] });
    gruppen.get(key).netze.push(o);
  });
  const inv = new THREE.Matrix4(), m = new THREE.Matrix4();
  for (const { h, netze } of gruppen.values()) {
    if (netze.length < 2) continue;
    inv.copy(h.matrixWorld).invert();
    const geos = netze.map((o) => {
      const g = o.geometry.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
      if (m.determinant() < 0) {                                  // gespiegeltes Teil: Dreiecke andersherum
        if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
        const ix = g.index;
        for (let i = 0; i + 2 < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
      }
      return g;
    });
    const geo = geos.every((g) => !!g.index === !!geos[0].index) ? mergeGeometries(geos, false) : null;
    for (const g of geos) g.dispose();
    if (!geo) continue;
    const netz = new THREE.Mesh(geo, netze[0].material);
    for (const o of netze) { for (const k of [...o.children]) o.parent.attach(k); o.removeFromParent(); }
    h.add(netz);
  }
  return scene;
}
const BUENDEL = {
  [BIKE_URL]: { beweglich: ['Lenker', 'RadVorn', 'RadHinten'] },
  [SLEIGH_URL]: {},
  [FERRARI_URL]: { beweglich: ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'], einzeln: ['body', 'trim', 'glass', 'lights_red', 'rim_fl', 'rim_fr', 'rim_rl', 'rim_rr'] },
};

function loadCachedGLB(url, renderer) {
  if (!glbCache.has(url)) {
    const loader = getSharedGLTFLoader(renderer);
    glbCache.set(url, loader.loadAsync(url).then((g) => (BUENDEL[url] ? buendeln(g.scene, BUENDEL[url]) : g.scene)));
  }
  return glbCache.get(url).then((scene) => scene.clone(true));
}

function getFerrariAoTexture() {
  if (!aoTexCache) aoTexCache = new THREE.TextureLoader().load(FERRARI_AO_URL);
  return aoTexCache;
}

const SPECS = {
  moto: {
    id: 'moto',
    name: 'Bergische Enduro',
    maxSpeed: 33,       // ~119 km/h normal, ~138 km/h mit Boost
    boostMul: 1.18,
    accel: 22,
    brake: 30,
    reverseMax: 7,
    turnRate: 2.35,
    radius: 0.7,
    camDist: 4.1,
    camHeight: 1.9,
    leanMax: 0.42,
    wheelR: 0.35,
  },
  car: {
    id: 'car',
    name: 'Ferrari 458 Italia',
    maxSpeed: 49.5,     // ~178 km/h normal, ~210 km/h mit Boost
    boostMul: 1.18,
    accel: 26,
    brake: 38,
    reverseMax: 12,
    turnRate: 2.05,
    radius: 1.25,
    camDist: 6.0,
    camHeight: 2.35,
    leanMax: 0.05,
    wheelR: 0.36,
  },
  bike: {
    id: 'bike',
    name: 'Carbon-Mountainbike',
    maxSpeed: 13.8,     // ~50 km/h normal, ~58 km/h mit Boost
    boostMul: 1.17,
    accel: 13,
    brake: 22,
    reverseMax: 3.5,
    turnRate: 2.65,
    radius: 0.55,
    camDist: 3.4,
    camHeight: 1.65,
    leanMax: 0.36,
    wheelR: 0.36,
  },
  hover: {
    id: 'hover',
    name: 'Hoverbike',
    maxSpeed: 45,       // ~162 km/h normal, ~200 km/h mit Boost
    boostMul: 1.24,
    accel: 24,
    brake: 30,
    reverseMax: 8,
    turnRate: 2.3,
    radius: 0.8,
    camDist: 4.6,
    camHeight: 1.95,
    leanMax: 0.5,
    wheelR: 0.35,
    hoverH: 0.55,       // schwebt so hoch über dem Boden
  },
  sleigh: {
    id: 'sleigh',
    name: 'Weihnachtsschlitten',
    maxSpeed: 36.5,     // ~131 km/h normal, ~155 km/h mit Boost
    boostMul: 1.18,
    accel: 21,
    brake: 28,
    reverseMax: 8,
    turnRate: 2.0,
    radius: 1.05,
    camDist: 6.3,
    camHeight: 2.5,
    leanMax: 0.16,
    wheelR: 0.35,
  },
};

function makeWheel(r, w) {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1a1d22', roughness: 0.85, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#cfd6de', roughness: 0.3, metalness: 0.8 });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 12), rimMat);
  rim.rotation.z = Math.PI / 2;
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, r * 1.15, 0.06), rimMat);
  g.add(tire, rim, spoke);
  g.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
  return g;
}

function clearGroup(g) {
  while (g.children.length) g.remove(g.children[0]);
}

function markVehicleMeshes(obj) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.raycast = () => {};
    }
  });
}

/** Motorrad (Sport-Enduro). Gibt { root, wheels, frontSteer, brakeMat, leanGroup } zurück. */
export function buildMotoModel(paint = '#e64227') {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const paintMat = new THREE.MeshStandardMaterial({ color: paint, roughness: 0.32, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#22262c', roughness: 0.65, metalness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#d7dde4', roughness: 0.2, metalness: 0.9 });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#1b1b1e', roughness: 0.9 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fff8d6' });
  const brakeMat = new THREE.MeshBasicMaterial({ color: '#a81414' });

  const rearWheel = makeWheel(0.35, 0.18);
  rearWheel.position.set(0, 0.35, 0.72);
  leanGroup.add(rearWheel);

  const frontSteer = new THREE.Group();
  frontSteer.position.set(0, 0.35, -0.78);
  const frontWheel = makeWheel(0.35, 0.14);
  frontSteer.add(frontWheel);

  for (const sx of [-0.1, 0.1]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), chromeMat);
    fork.position.set(sx, 0.34, 0.08);
    fork.rotation.x = 0.28;
    frontSteer.add(fork);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.74, 8), darkMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.68, 0.18);
  frontSteer.add(bar);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), headMat);
  lamp.position.set(0, 0.56, 0.02);
  frontSteer.add(lamp);
  leanGroup.add(frontSteer);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 1.05), darkMat);
  frame.position.set(0, 0.52, 0.0);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.52), paintMat);
  tank.position.set(0, 0.78, -0.24);
  tank.rotation.x = -0.15;
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.36), paintMat);
  fairing.position.set(0, 0.76, -0.58);
  fairing.rotation.x = 0.45;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.62), seatMat);
  seat.position.set(0, 0.74, 0.26);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.45), paintMat);
  tail.position.set(0, 0.76, 0.68);
  tail.rotation.x = 0.18;
  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.05), brakeMat);
  tailLamp.position.set(0, 0.78, 0.9);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2 - 0.15;
  exhaust.position.set(0.17, 0.45, 0.48);

  leanGroup.add(frame, tank, fairing, seat, tail, tailLamp, exhaust);
  markVehicleMeshes(leanGroup);

  return { root, leanGroup, wheels: [rearWheel, frontWheel], frontSteer, brakeMat };
}

/**
 * Ferrari 458 Italia (lädt `ferrari.glb` inkl. lenkbaren Vorderrädern & AO-Bodenschatten).
 */
export function buildCarModel(paint = '#d81e18', { renderer = null } = {}) {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const wheels = [];
  const frontSteers = [];
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#a01010',
    emissive: '#600808',
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.2,
  });

  // Dezenter Platzhalter bis `ferrari.glb` fertig dekodiert ist
  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.52, 4.1),
    new THREE.MeshStandardMaterial({ color: paint, roughness: 0.35, metalness: 0.5 }),
  );
  ph.position.set(0, 0.56, 0);
  leanGroup.add(ph);

  loadCachedGLB(FERRARI_URL, renderer).then((carScene) => {
    const assembly = new THREE.Group();
    const carModel = carScene.getObjectByName('RootNode') || carScene;
    assembly.add(carModel);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: paint,
      metalness: 0.68,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const detailsMat = new THREE.MeshStandardMaterial({ color: '#d8dee6', metalness: 0.85, roughness: 0.24 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#c9e2f2',
      metalness: 0.25,
      roughness: 0.06,
      transparent: true,
      opacity: 0.55,
    });

    const bodyMesh = carModel.getObjectByName('body');
    if (bodyMesh) bodyMesh.material = bodyMat;
    for (const part of ['rim_fl', 'rim_fr', 'rim_rl', 'rim_rr', 'trim']) {
      const m = carModel.getObjectByName(part);
      if (m) m.material = detailsMat;
    }
    const glassMesh = carModel.getObjectByName('glass');
    if (glassMesh) glassMesh.material = glassMat;
    const redLights = carModel.getObjectByName('lights_red');
    if (redLights) redLights.material = brakeMat;

    assembly.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(assembly);
    carModel.position.y -= box.min.y;

    for (const wName of ['wheel_fl', 'wheel_fr']) {
      const w = carModel.getObjectByName(wName);
      if (w && w.parent) {
        const piv = new THREE.Group();
        piv.position.copy(w.position);
        w.position.set(0, 0, 0);
        w.parent.add(piv);
        piv.add(w);
        frontSteers.push(piv);
        wheels.push(w);
      }
    }
    for (const wName of ['wheel_rl', 'wheel_rr']) {
      const w = carModel.getObjectByName(wName);
      if (w) wheels.push(w);
    }

    const aoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
      new THREE.MeshBasicMaterial({
        map: getFerrariAoTexture(),
        blending: THREE.MultiplyBlending,
        premultipliedAlpha: true,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        toneMapped: false,
      }),
    );
    aoMesh.rotation.x = -Math.PI / 2;
    aoMesh.position.y = 0.018;
    aoMesh.renderOrder = 2;
    assembly.add(aoMesh);

    markVehicleMeshes(assembly);
    aoMesh.castShadow = false;
    clearGroup(leanGroup);
    leanGroup.add(assembly);
  }).catch((err) => {
    console.warn('Ferrari glTF Ladefehler:', err);
  });

  return { root, leanGroup, wheels, frontSteers, brakeMat };
}

/**
 * Carbon-Mountainbike (lädt `CarbonFrameBike.glb` mit rotierenden Rädern & lenkbarem Lenker).
 */
export function buildBikeModel({ renderer = null } = {}) {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const wheels = [];
  const frontSteers = [];

  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.85, 1.65),
    new THREE.MeshStandardMaterial({ color: '#3b424d', roughness: 0.45, metalness: 0.4 }),
  );
  ph.position.set(0, 0.55, 0);
  leanGroup.add(ph);

  loadCachedGLB(BIKE_URL, renderer).then((bikeScene) => {
    const assembly = new THREE.Group();
    bikeScene.rotation.y = -Math.PI / 2; // Front nach -Z ausrichten
    bikeScene.traverse((o) => { if (/^Shadow/i.test(o.name)) o.visible = false; });
    // Im Modell sind Lenker und Vorderrad um 40 Grad eingeschlagen, das Rad fuhr also immer mit schiefem Vorderrad
    // (Sven, 26.12.2026). Um die Lenkachse (örtlich z) geradestellen; ihre Neigung bleibt.
    const steuer = bikeScene.getObjectByName('Lenker');
    if (steuer) {
      const z = new THREE.Vector3(0, 0, 1), achse = z.clone().applyQuaternion(steuer.quaternion);
      steuer.quaternion.setFromUnitVectors(z, achse).multiply(new THREE.Quaternion().setFromAxisAngle(z, Math.PI));
    }
    assembly.add(bikeScene);

    assembly.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(assembly);
    const rawSz = new THREE.Vector3();
    rawBox.getSize(rawSz);
    const scale = 1.9 / Math.max(rawSz.z, rawSz.x, rawSz.y, 0.001);
    bikeScene.scale.multiplyScalar(scale);

    assembly.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(assembly);
    const ctr = new THREE.Vector3();
    b.getCenter(ctr);
    const hinten = bikeScene.getObjectByName('RadHinten');       // seitlich nach dem Hinterrad ausrichten, nicht nach Lenker und Pedalen
    if (hinten) ctr.x = new THREE.Box3().setFromObject(hinten).getCenter(new THREE.Vector3()).x;
    bikeScene.position.set(-ctr.x, -b.min.y, -ctr.z);

    // Lenker inkl. Gabel & Vorderrad sauber im lokalen Raum von `assembly` (parent === null) neu verankern
    assembly.updateMatrixWorld(true);
    const lenker = bikeScene.getObjectByName('Lenker');
    const radVorn = bikeScene.getObjectByName('RadVorn');
    const radHinten = bikeScene.getObjectByName('RadHinten');

    if (lenker) {
      const lb = new THREE.Box3().setFromObject(lenker);
      const lc = new THREE.Vector3();
      lb.getCenter(lc);
      const steerPivot = new THREE.Group();
      steerPivot.position.set(0, lc.y, lc.z + 0.05);
      assembly.add(steerPivot);
      steerPivot.attach(lenker);
      frontSteers.push(steerPivot);

      if (radVorn) {
        steerPivot.updateMatrixWorld(true);
        const vb = new THREE.Box3().setFromObject(radVorn);
        const vc = new THREE.Vector3();
        vb.getCenter(vc);
        steerPivot.worldToLocal(vc);
        const frontWheelPiv = new THREE.Group();
        frontWheelPiv.position.copy(vc);
        steerPivot.add(frontWheelPiv);
        frontWheelPiv.attach(radVorn);
        wheels.push(frontWheelPiv);
      }
    }
    if (radHinten) {
      assembly.updateMatrixWorld(true);
      const rb = new THREE.Box3().setFromObject(radHinten);
      const rc = new THREE.Vector3();
      rb.getCenter(rc);
      const rearWheelPiv = new THREE.Group();
      rearWheelPiv.position.copy(rc);
      assembly.add(rearWheelPiv);
      rearWheelPiv.attach(radHinten);
      wheels.push(rearWheelPiv);
    }

    markVehicleMeshes(assembly);
    clearGroup(leanGroup);
    leanGroup.add(assembly);
  }).catch((err) => {
    console.warn('CarbonFrameBike glTF Ladefehler:', err);
  });

  return { root, leanGroup, wheels, frontSteers };
}

/**
 * Festlicher Weihnachtsschlitten mit zwei Rentieren (lädt `santa_sleigh.glb`).
 */
export function buildSleighModel({ renderer = null } = {}) {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.7, 3.2),
    new THREE.MeshStandardMaterial({ color: '#b5121b', roughness: 0.35, metalness: 0.25 }),
  );
  ph.position.set(0, 0.45, 0);
  leanGroup.add(ph);

  loadCachedGLB(SLEIGH_URL, renderer).then((sleighScene) => {
    const assembly = new THREE.Group();
    assembly.add(sleighScene);
    assembly.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(assembly);
    const ctr = new THREE.Vector3();
    b.getCenter(ctr);
    sleighScene.position.set(-ctr.x, -b.min.y, -ctr.z);
    markVehicleMeshes(assembly);
    clearGroup(leanGroup);
    leanGroup.add(assembly);
  }).catch((err) => {
    console.warn('Weihnachtsschlitten glTF Ladefehler:', err);
  });

  return { root, leanGroup, wheels: [], frontSteers: [] };
}

/**
 * Hoverbike "The Rocket" (lädt `hoverbike.glb` mit eigener Leerlauf-Animation: Flügel, Klappen, Düsen).
 * Schwebt: die Höhe über dem Boden regelt der Controller, hier nur Modell, Animation und Leuchten.
 */
let hoverGltf = null;
export function buildHoverModel({ renderer = null } = {}) {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);
  const out = { root, leanGroup, wheels: [], frontSteers: [], mixer: null, geladen: false, glow: null };
  // Schwebestrahl: weicher, türkiser Schein auf dem Boden unter dem Bike (der Controller hält ihn am Boden)
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(120,240,255,0.85)'); gr.addColorStop(0.45, 'rgba(60,170,255,0.35)'); gr.addColorStop(1, 'rgba(40,120,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  out.glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.0), new THREE.MeshBasicMaterial({
    map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2,
  }));
  out.glow.rotation.x = -Math.PI / 2;
  out.glow.position.y = 0.03;
  out.glow.renderOrder = 3;
  out.glow.raycast = () => {};
  out.glow.visible = false;            // nur im Flug (in der Garage steht es auf dem Boden)
  root.add(out.glow);

  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.5, 2.3),
    new THREE.MeshStandardMaterial({ color: '#2b3442', roughness: 0.4, metalness: 0.6 }),
  );
  ph.position.set(0, 0.45, 0);
  leanGroup.add(ph);

  if (!hoverGltf) hoverGltf = getSharedGLTFLoader(renderer).loadAsync(HOVER_URL);
  hoverGltf.then((g) => {
    const modell = g.scene.clone(true);
    const assembly = new THREE.Group();
    assembly.add(modell);
    out.mixer = new THREE.AnimationMixer(modell);
    const idle = g.animations[0];
    if (idle) out.mixer.clipAction(idle).play();
    out.mixer.update(0);
    assembly.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(assembly);
    const sz = new THREE.Vector3(); b.getSize(sz);
    const scale = HOVER_LAENGE / Math.max(sz.x, 0.001);   // Länge liegt auf x (z ist die Spannweite der Flügel)
    modell.scale.multiplyScalar(scale);
    modell.rotation.y = HOVER_DREH;
    assembly.updateMatrixWorld(true);
    b.setFromObject(assembly);
    const ctr = new THREE.Vector3(); b.getCenter(ctr);
    modell.position.set(-ctr.x, -b.min.y, -ctr.z);
    assembly.updateMatrixWorld(true);
    out.sitz = sattelVon(assembly, new THREE.Box3().setFromObject(assembly));
    markVehicleMeshes(assembly);
    clearGroup(leanGroup);
    leanGroup.add(assembly);
    out.geladen = true;
  }).catch((err) => {
    console.warn('Hoverbike glTF Ladefehler:', err);
  });
  return out;
}
const HOVER_LAENGE = 3.2;      // m von Nase bis Heck
const HOVER_DREH = Math.PI / 2; // die Nase zeigt im Modell nach +x, im Spiel nach -z

/**
 * Sattel des Hoverbikes (im eigenen Raum, Nase nach -z): von oben abgetastet zwischen 35 und 70 %
 * der Laenge ab der Nase, die tiefste Oberkante dort ist die Sitzmulde. Daran setzt main.js den Fahrer.
 */
function sattelVon(obj, box) {
  const ray = new THREE.Raycaster();
  const ab = new THREE.Vector3(0, -1, 0), von = new THREE.Vector3();
  const L = box.max.z - box.min.z, H = box.max.y - box.min.y;
  let best = null;
  for (let i = 0; i <= 14; i++) {
    const z = box.min.z + L * (0.35 + 0.35 * i / 14);
    von.set(0, box.max.y + 1, z);
    ray.set(von, ab);
    const hit = ray.intersectObject(obj, true)[0];
    if (!hit) continue;
    const y = hit.point.y;
    if (y < box.min.y + 0.3 * H || y > box.min.y + 0.9 * H) continue;
    if (!best || y < best.y) best = new THREE.Vector3(0, y, z);
  }
  return best ?? new THREE.Vector3(0, box.min.y + 0.6 * H, box.min.z + 0.55 * L);
}

/**
 * Fahrzeug-Steuerung im Spiel (Ferrari, Enduro, Carbon-Bike, Weihnachtsschlitten).
 */
export function createVehicleController({ scene, groundAt, audio, onCrash, renderer = null }) {
  // Modelle erst beim ersten Aufsteigen bauen: die GLBs laden dann nicht schon beim Spielstart.
  const bauer = {
    moto: () => buildMotoModel('#e64227'),
    car: () => buildCarModel('#d81e18', { renderer }),
    bike: () => buildBikeModel({ renderer }),
    sleigh: () => buildSleighModel({ renderer }),
    hover: () => buildHoverModel({ renderer }),
  };
  const models = {};
  const modell = (k) => {
    if (!models[k]) {
      const m = bauer[k]();
      m.root.visible = false;
      scene.add(m.root);
      models[k] = m;
    }
    return models[k];
  };

  let active = null; // null | 'moto' | 'car' | 'bike' | 'sleigh' | 'hover'
  let hoverT = 0, hoverPitch = 0;        // Hoverbike: Wippen und Nase hoch beim Gasgeben
  const pos = new THREE.Vector3();
  let heading = Math.PI;
  let speed = 0; // Vorwärts m/s (negativ = rückwärts)
  let vy = 0;
  let onGround = true;
  let steer = 0;
  let lean = 0;
  let wheelRot = 0;
  let camLookYaw = 0; // relative Abweichung vom Fahrzeugheck, klingt weich ab
  let camPitch = 0.18;

  // WebAudio Sound passend je Fahrzeugtyp (Ferrari, Enduro, leichtes Rad / Schlitten-Gleitton)
  let eng = null;
  function stopEngine() {
    if (!eng) return;
    const e = eng;
    eng = null;
    try {
      e.g.gain.setTargetAtTime(0, e.c.currentTime, 0.08);
      e.o.stop(e.c.currentTime + 0.35);
    } catch { /* schon gestoppt */ }
  }
  function updateEngine(frac, rev) {
    const c = audio?.ctx;
    if (!c || audio.muted || !active) { stopEngine(); return; }
    if (!eng) {
      const o = c.createOscillator();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      o.type = active === 'moto' || active === 'car' ? 'sawtooth' : active === 'hover' ? 'triangle' : 'sine';
      f.type = 'lowpass';
      f.frequency.value = active === 'car' ? 780 : active === 'moto' ? 620 : active === 'hover' ? 1500 : 480;
      g.gain.value = 0;
      o.connect(f).connect(g).connect(c.destination);
      o.start();
      eng = { o, f, g, c };
    }
    const t = c.currentTime;
    const isQuiet = active === 'bike' || active === 'sleigh';
    const baseF = active === 'moto' ? 68 : active === 'car' ? 74 : active === 'sleigh' ? 190 : active === 'hover' ? 150 : 120;
    const spanF = active === 'moto' ? 175 : active === 'car' ? 215 : active === 'sleigh' ? 140 : active === 'hover' ? 420 : 90;
    const gainScale = isQuiet ? 0.25 : active === 'hover' ? 0.6 : 1.0;   // Turbine: hoher, weicher Heulton
    eng.o.frequency.setTargetAtTime(baseF + spanF * Math.min(1.25, frac + (rev ? 0.15 : 0)), t, 0.05);
    eng.g.gain.setTargetAtTime((0.028 + 0.042 * frac) * gainScale * (audio.volume ?? 0.85), t, 0.06);
  }

  const _fwd = new THREE.Vector3();
  const _camGoal = new THREE.Vector3();

  return {
    get active() { return active; },
    get speed() { return Math.abs(speed); },
    get signedSpeed() { return speed; },
    get heading() { return heading; },
    get position() { return pos; },
    get modell() { return active ? models[active] : null; },
    get radius() { return active ? SPECS[active].radius : 0.4; },
    get spec() { return active ? SPECS[active] : null; },

    mount(type, startPos, startYaw, cam = null) {
      if (!SPECS[type]) return;
      const sp = SPECS[type];
      modell(type);
      for (const [k, m] of Object.entries(models)) m.root.visible = k === type;
      if (active !== type) stopEngine();
      active = type;
      pos.set(startPos.x, groundAt(startPos.x, startPos.z) + (sp.hoverH ?? 0), startPos.z);
      hoverT = 0; hoverPitch = 0;
      if (models[type].glow) models[type].glow.visible = true;
      heading = startYaw;
      speed = 0;
      vy = 0;
      onGround = true;
      steer = 0;
      lean = 0;
      camLookYaw = 0;
      camPitch = 0.18;
      models[type].root.position.copy(pos);
      models[type].root.rotation.order = 'YXZ';
      models[type].root.rotation.set(0, heading, 0);
      if (cam) {
        const dist = sp.camDist;
        cam.position.set(
          pos.x + Math.sin(heading) * dist * Math.cos(camPitch),
          pos.y + sp.camHeight + Math.sin(camPitch) * dist * 0.7,
          pos.z + Math.cos(heading) * dist * Math.cos(camPitch),
        );
        const cg = groundAt(cam.position.x, cam.position.z);
        if (cam.position.y < cg + 0.8) cam.position.y = cg + 0.8;
        cam.lookAt(pos.x, pos.y + 1.15, pos.z);
      }
      audio?.play?.('hit_metal', { volume: 0.4, pitch: 0.8 });
    },

    dismount() {
      if (!active) return null;
      const exitPos = pos.clone();
      const exitYaw = heading;
      models[active].root.visible = false;
      if (active === 'hover') exitPos.y -= SPECS.hover.hoverH;   // absteigen auf dem Boden, nicht in der Luft
      active = null;
      speed = 0;
      stopEngine();
      return { pos: exitPos, yaw: exitYaw };
    },

    reset() {
      for (const m of Object.values(models)) m.root.visible = false;
      active = null;
      speed = 0;
      stopEngine();
    },

    quiet() {
      stopEngine();
    },

    addCameraDelta(dYaw, dPitch) {
      camLookYaw = THREE.MathUtils.clamp(camLookYaw + dYaw, -1.6, 1.6);
      camPitch = THREE.MathUtils.clamp(camPitch - dPitch, -0.15, 0.85);
    },

    /** Bei Kollision mit Wand: Geschwindigkeit abbauen und bei hartem Crash Schaden melden. */
    onBlockedImpact(preX, preZ, postX, postZ) {
      const push = Math.hypot(postX - preX, postZ - preZ);
      if (push > 0.04 && Math.abs(speed) > 9) {
        const impactKmh = Math.abs(speed) * 3.6;
        speed *= 0.35;
        if (impactKmh > 48) onCrash?.(Math.min(28, (impactKmh - 42) * 0.35));
      } else if (push > 0.08) {
        speed *= 0.72;
      }
      pos.x = postX;
      pos.z = postZ;
    },

    update(dt, inp, camera) {
      if (!active) return;
      const sp = SPECS[active];
      const throttle = (inp.forward ? 1 : 0) - (inp.brake ? 1 : 0);
      const tasten = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
      // Maus lenkt wie beim Besen (PC, inp.mausLenkt): Man fährt dahin, wohin man schaut. camLookYaw ist der Winkel
      // zwischen Blick und Fahrzeug; die Nase dreht dorthin (auch rückwärts), bei MAUS_VOLL ist voll eingeschlagen.
      // A/D gehen weiter und haben Vorrang, dann dreht der Blick mit dem Fahrzeug.
      const maus = !!inp.mausLenkt && !tasten;
      const rueck = speed >= -0.2 ? 1 : -1;
      const steerIn = maus ? THREE.MathUtils.clamp(camLookYaw / MAUS_VOLL, -1, 1) * rueck : tasten;
      const handbrake = !!inp.handbrake;
      const top = sp.maxSpeed * (inp.turbo ? 1.9 : inp.boost ? sp.boostMul : 1);

      if (throttle > 0) {
        speed += sp.accel * (inp.turbo ? 2.6 : inp.boost ? 1.28 : 1) * dt;
      } else if (throttle < 0) {
        if (speed > 1) speed -= sp.brake * dt;
        else speed -= sp.accel * 0.55 * dt;
      } else {
        speed *= Math.exp(-(handbrake ? 5.5 : 1.4) * dt);
        if (Math.abs(speed) < 0.08) speed = 0;
      }
      if (handbrake && speed > 0) speed = Math.max(0, speed - sp.brake * 0.85 * dt);
      if (speed > top && !inp.turbo) speed = Math.max(top, speed - 30 * dt);      // nach dem Turbo ausrollen statt hart abbremsen
      else speed = THREE.MathUtils.clamp(speed, -sp.reverseMax, top);

      // Lenkung: reagiert ab kleiner Fahrt, wird bei hohem Tempo sanfter
      const steerTarget = steerIn * 0.52;
      steer += (steerTarget - steer) * Math.min(1, 10 * dt);
      const speedFactor = Math.min(1, Math.abs(speed) / 7);
      const dirSign = speed >= -0.2 ? 1 : -1;
      const highSpeedDamp = 1 - 0.35 * Math.min(1, Math.abs(speed) / sp.maxSpeed);
      let dHead = steerIn * sp.turnRate * speedFactor * highSpeedDamp * dirSign * dt;
      if (maus) {
        if (Math.abs(dHead) > Math.abs(camLookYaw)) dHead = camLookYaw;   // nicht über den Blick hinaus drehen
        camLookYaw -= dHead;                                             // der Blick bleibt, wo er ist
      }
      heading += dHead;

      _fwd.set(-Math.sin(heading), 0, -Math.cos(heading));
      pos.addScaledVector(_fwd, speed * dt);

      // Schwerkraft & Gelände-Folge
      const gy = groundAt(pos.x, pos.z);
      if (sp.hoverH) {
        // Hoverbike: freier Flug – Leertaste steigt, C/Strg sinkt (inp.climb / inp.descend)
        hoverT += dt;
        const CLIMB_V = 12, DRAG = 2.5;
        if (inp.climb) vy += (CLIMB_V - vy) * Math.min(1, 7 * dt);
        else if (inp.descend) vy += (-CLIMB_V - vy) * Math.min(1, 7 * dt);
        else vy *= Math.exp(-DRAG * dt);
        pos.y += vy * dt;
        const minY = gy + sp.hoverH * 0.5;
        if (pos.y < minY) { pos.y = minY; if (vy < 0) vy = 0; }
        onGround = false;
      } else if (pos.y > gy + 0.08 || vy > 0) {
        vy -= 22 * dt;
        pos.y += vy * dt;
        if (pos.y <= gy) {
          pos.y = gy;
          vy = 0;
          onGround = true;
        } else {
          onGround = false;
        }
      } else {
        pos.y = gy;
        vy = 0;
        onGround = true;
      }

      // Steigung & Querneigung aus dem Gelände abtasten
      const sampleD = active === 'car' || active === 'sleigh' || active === 'hover' ? 1.35 : 0.75;
      const yf = groundAt(pos.x + _fwd.x * sampleD, pos.z + _fwd.z * sampleD);
      const yb = groundAt(pos.x - _fwd.x * sampleD, pos.z - _fwd.z * sampleD);
      const slopePitch = Math.atan2(yf - yb, sampleD * 2);

      const leanTarget = -steerIn * sp.leanMax * speedFactor;
      lean += (leanTarget - lean) * Math.min(1, 8 * dt);

      const m = models[active];
      m.root.position.copy(pos);
      m.root.rotation.order = 'YXZ';
      m.root.rotation.y = heading;
      m.root.rotation.x = active === 'hover' ? 0 : slopePitch;   // Hover folgt keinem Geländewinkel
      m.leanGroup.rotation.z = lean;
      if (active === 'hover') {
        // Nase hebt sich beim Steigen/Gasgeben, senkt beim Sinken/Bremsen
        const ziel = inp.climb ? -0.08 : inp.descend ? 0.07
          : throttle > 0 ? 0.06 : throttle < 0 && speed > 1 ? -0.07 : 0;
        hoverPitch += (ziel - hoverPitch) * Math.min(1, 3 * dt);
        m.leanGroup.rotation.x = hoverPitch + Math.sin(hoverT * 1.7) * 0.012;
        if (m.glow) {
          m.glow.visible = true;
          m.glow.position.y = gy - pos.y + 0.03;
          const nah = THREE.MathUtils.clamp(1 - (pos.y - gy - sp.hoverH) / 3, 0, 1);
          m.glow.material.opacity = nah * (0.75 + 0.25 * Math.sin(hoverT * 9));
        }
        m.mixer?.update(dt * (1 + Math.abs(speed) / sp.maxSpeed));
      }
      if (active === 'sleigh') {
        const trot = Math.min(1, Math.abs(speed) / 9);
        const phase = performance.now() * 0.011;
        m.leanGroup.position.y = trot * (0.06 + Math.abs(Math.sin(phase)) * 0.08);
        m.leanGroup.rotation.x = Math.sin(phase) * 0.03 * trot;
      }

      // Räder drehen & einschlagen + Bremslichter
      wheelRot -= (speed * dt) / (sp.wheelR || 0.35);
      for (const w of m.wheels) w.rotation.x = wheelRot;
      if (m.frontSteer) m.frontSteer.rotation.y = steer;
      if (m.frontSteers) for (const p of m.frontSteers) p.rotation.y = steer;
      if (m.brakeMat) {
        const braking = (throttle < 0 && speed > 0.3) || handbrake;
        m.brakeMat.color.set(braking ? '#ff2424' : '#801010');
        if (m.brakeMat.emissive) m.brakeMat.emissive.set(braking ? '#ff1e1e' : '#550606');
      }

      // Verfolgerkamera hinter dem Fahrzeug
      if (!inp.mouseMovedRecently && !inp.mausLenkt) camLookYaw *= Math.exp(-2.2 * dt);   // Handy: Blick federt zurück
      const camYaw = heading + camLookYaw;
      const dist = sp.camDist + 0.7 * (Math.abs(speed) / sp.maxSpeed);
      const ch = sp.camHeight;
      _camGoal.set(
        pos.x + Math.sin(camYaw) * dist * Math.cos(camPitch),
        pos.y + ch + Math.sin(camPitch) * dist * 0.7,
        pos.z + Math.cos(camYaw) * dist * Math.cos(camPitch),
      );
      const cg = groundAt(_camGoal.x, _camGoal.z);
      if (_camGoal.y < cg + 0.8) _camGoal.y = cg + 0.8;
      camera.position.lerp(_camGoal, 1 - Math.exp(-12 * dt));
      camera.lookAt(pos.x, pos.y + 1.15, pos.z);

      updateEngine(Math.abs(speed) / sp.maxSpeed, throttle > 0);
    },
  };
}
