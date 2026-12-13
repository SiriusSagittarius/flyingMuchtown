// Kistenfeld: eigene Karte für das Deathmatch (Idee aus dem three.js-Beispiel misc_controls_pointerlock).
// Bunte Kisten zum Draufspringen und Verstecken auf einer 68 × 68 m großen Wiese mit Mauer rundherum,
// in der Mitte eine Stufenpyramide. Getroffen wird mit Farbe: Schüsse hinterlassen Farbkleckse
// (DecalGeometry), Blut gibt es nicht. Wer allein ist, übt an Zielscheiben, die umklappen und wieder
// hochkommen. Der Himmel ist der Preetham-Himmel aus three/addons (Sky.js).
//
// Die Anordnung kommt aus einem festen Zufallsstartwert: Jeder Spieler sieht dieselben Kisten.
// Die 8 Startpunkte des Servers (server/src/rooms/ArenaRoom.ts) bleiben frei.
//
// Springen: Der Sprung im Spiel ist gut 1 m hoch (vy 6,2, Schwerkraft 18 in main.js). Deshalb ist jede
// Kiste genau 1 m hoch, und jede höhere Kiste steht so auf einer niedrigeren, dass man stufenweise
// hinaufkommt. Die Deckungsmauern (1,3 m) sind absichtlich zu hoch zum Draufspringen.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const KISTENFELD_HALB = 34;                       // halbe Kantenlänge innen (Mauer bei ±34 … ±35)
/** Richtung zur Sonne: dieselbe für Himmel, Licht und Schatten. */
export const KISTENFELD_SONNE = new THREE.Vector3(0.55, 0.68, 0.48).normalize();

const SPAWNS = [[0, 26], [0, -26], [26, 0], [-26, 0], [18, 18], [-18, -18], [-18, 18], [18, -18]];   // wie ArenaRoom
const ZIELE = [   // Zielscheiben: [x, z] – sie schauen zur Mitte
  [15, -32.4], [-15, -32.4], [15, 32.4], [-15, 32.4], [32.4, 15], [32.4, -15], [-32.4, 15], [-32.4, -15],
  [0, -13], [0, 13], [13, 0], [-13, 0],
];
const FARBEN = ['#ff3b6b', '#ffb000', '#36c46f', '#2f8cff', '#b45cff', '#00c8d6'];
const MAX_KLECKSE = 80;
const KISTE_H = 1.0;

function rng(seed) {   // mulberry32: fester Startwert → überall dieselbe Karte
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Baut das Kistenfeld in mapGroup und trägt Hindernisse, Böden und Trefferziele ein.
 * Rückgabe: { spawn, tick(camera), klecks(obj, punkt, normale, farbe), zielscheibe(rec) }
 */
export function buildKistenfeldLevel({ scene, mapGroup, obstacles, worldColliders, floorPlates, hemi, amb, sun, skyRig, ground }) {
  const root = new THREE.Group();
  root.name = 'kistenfeld';
  mapGroup.add(root);
  const r = rng(1983);
  const H = KISTENFELD_HALB;

  // ---------- Licht, Dunst, Himmel ----------
  skyRig.visible = false;                                  // eigener Himmel statt der Dämmerungskuppel
  ground.visible = false;
  scene.fog = new THREE.FogExp2('#cfe2f0', 0.0045);
  hemi.color.set('#d6ecff'); hemi.groundColor.set('#6d8a4a'); hemi.intensity = 1.05;
  amb.color.set('#ffffff'); amb.intensity = 0.22;
  sun.color.set('#fff3dd'); sun.intensity = 2.7;

  const sky = new Sky();
  sky.scale.setScalar(450);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  const su = sky.material.uniforms;
  su.turbidity.value = 5;
  su.rayleigh.value = 1.4;
  su.mieCoefficient.value = 0.005;
  su.mieDirectionalG.value = 0.8;
  su.cloudCoverage.value = 0.35;
  su.cloudDensity.value = 0.5;
  su.sunPosition.value.copy(KISTENFELD_SONNE);
  // Der Himmel rechnet in echten Helligkeiten und ist für Belichtung 0,5 gedacht; das Spiel läuft mit 1,05.
  // Statt die ganze Szene dunkler zu stellen, wird nur der Himmel gedämpft.
  const ziel = 'gl_FragColor = vec4( texColor, 1.0 );';
  if (sky.material.fragmentShader.includes(ziel)) {
    su.gain = { value: 0.5 };
    sky.material.fragmentShader = 'uniform float gain;\n' + sky.material.fragmentShader.replace(ziel, 'gl_FragColor = vec4( texColor * gain, 1.0 );');
  }
  root.add(sky);

  // ---------- Boden ----------
  const N = 35, SIZE = 70;
  const fg = new THREE.PlaneGeometry(SIZE, SIZE, N, N).toNonIndexed();
  fg.rotateX(-Math.PI / 2);
  const fcol = new Float32Array(fg.attributes.position.count * 3);
  const col = new THREE.Color();
  for (let i = 0; i < N * N; i++) {
    const ix = i % N, iy = Math.floor(i / N);
    const hell = (ix + iy) % 2 === 0;
    col.setHSL(0.27 + r() * 0.05, 0.42 + r() * 0.1, (hell ? 0.5 : 0.43) + r() * 0.04, THREE.SRGBColorSpace);
    for (let k = 0; k < 6; k++) fcol.set([col.r, col.g, col.b], (i * 6 + k) * 3);
  }
  fg.setAttribute('color', new THREE.BufferAttribute(fcol, 3));
  const floor = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  floor.receiveShadow = true;
  root.add(floor);
  const draussen = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: '#7da35e' }));
  draussen.rotation.x = -Math.PI / 2; draussen.position.y = -0.03;
  root.add(draussen);
  // Trefferfläche des Bodens: 2 Dreiecke statt 2450, damit ein Farbklecks schnell berechnet ist
  const floorHit = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
  floorHit.userData.klecks = true;
  worldColliders.length = 0;                               // der (versteckte) Standardboden zählt hier nicht
  worldColliders.push(floorHit);
  floorPlates.push({ minX: -H - 2, maxX: H + 2, minZ: -H - 2, maxZ: H + 2, y: 0, label: 'Kistenfeld Boden' });

  // ---------- Mauer ----------
  const wallMat = new THREE.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.9, metalness: 0 });
  const WH = 4.5;
  for (const [x, z, w, d] of [[0, -H - 0.5, 2 * H + 2, 1], [0, H + 0.5, 2 * H + 2, 1], [-H - 0.5, 0, 1, 2 * H + 2], [H + 0.5, 0, 1, 2 * H + 2]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, WH, d), wallMat);
    m.position.set(x, WH / 2, z);
    m.castShadow = m.receiveShadow = true;
    m.userData.klecks = true;
    m.updateMatrixWorld();
    root.add(m);
    worldColliders.push(m);
    obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: WH });
  }

  // ---------- Kisten ----------
  const boxes = [];   // { x, z, w, d, y0, h, c }
  const frei = (x, z, rad) => SPAWNS.every(([sx, sz]) => Math.hypot(x - sx, z - sz) > rad + 2.6)
    && ZIELE.every(([zx, zz]) => Math.hypot(x - zx, z - zz) > rad + 1.6);
  const farbe = () => new THREE.Color().setHSL(r(), 0.62 + r() * 0.2, 0.52 + r() * 0.14, THREE.SRGBColorSpace);
  const kiste = (x, z, w, d, y0, h = KISTE_H, c = farbe()) => boxes.push({ x, z, w, d, y0, h, c });

  // Stufenpyramide in der Mitte: drei Stufen zu je 1 m
  kiste(0, 0, 7, 7, 0, KISTE_H, new THREE.Color('#ff8a3d'));
  kiste(0, 0, 4.6, 4.6, 1, KISTE_H, new THREE.Color('#ffd23d'));
  kiste(0, 0, 2.4, 2.4, 2, KISTE_H, new THREE.Color('#ff4f7b'));

  const CELL = 6;
  for (let gx = -27; gx <= 27; gx += CELL) {
    for (let gz = -27; gz <= 27; gz += CELL) {
      if (Math.hypot(gx, gz) < 7.5) continue;              // Platz um die Pyramide
      const roll = r();
      const x = gx + (r() - 0.5) * 2.4, z = gz + (r() - 0.5) * 2.4;
      if (roll < 0.42) {                                   // Kistenstapel
        const w = 1.6 + r() * 1.4, d = 1.6 + r() * 1.4;
        if (!frei(x, z, Math.max(w, d) / 2)) continue;
        kiste(x, z, w, d, 0);
        if (r() < 0.6) {                                   // zweite Stufe, an eine Ecke gerückt: unten bleibt ein Tritt frei
          const w2 = w * (0.42 + r() * 0.16), d2 = d * (0.42 + r() * 0.16);
          const sx = r() < 0.5 ? -1 : 1, sz = r() < 0.5 ? -1 : 1;
          const x2 = x + sx * (w - w2) / 2, z2 = z + sz * (d - d2) / 2;
          kiste(x2, z2, w2, d2, 1);
          if (r() < 0.4 && Math.min(w2, d2) >= 1.4) {      // dritte Stufe, ganz auf der zweiten
            const w3 = w2 * 0.5, d3 = d2 * 0.5;
            kiste(x2 - sx * (w2 - w3) / 2, z2 - sz * (d2 - d3) / 2, w3, d3, 2);
          }
        }
      } else if (roll < 0.6) {                             // Deckungsmauer, zu hoch zum Draufspringen
        const quer = r() < 0.5;
        const w = quer ? 3.6 : 0.5, d = quer ? 0.5 : 3.6;
        if (!frei(x, z, 1.8)) continue;
        kiste(x, z, w, d, 0, 1.3, new THREE.Color().setHSL(r(), 0.25, 0.72, THREE.SRGBColorSpace));
      }
    }
  }

  // Kisten-Bild: heller Rahmen mit Brettern, wird mit der Kistenfarbe eingefärbt
  const kistenTex = canvasTex(256, (g, s) => {
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, s, s);
    const rr = rng(7);
    for (let i = 0; i < 900; i++) { const v = 205 + rr() * 45; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rr() * s, rr() * s, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 3;
    for (let y = 64; y < s; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 0, s, 18); g.fillRect(0, s - 18, s, 18); g.fillRect(0, 0, 18, s); g.fillRect(s - 18, 0, 18, s);
    g.save(); g.translate(s / 2, s / 2); g.rotate(Math.PI / 4); g.fillRect(-s * 0.68, -9, s * 1.36, 18); g.restore();
  });

  const teile = [];
  const trefferMat = new THREE.MeshBasicMaterial();      // wird nie gezeichnet, nur für den Strahltest
  for (const b of boxes) {
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    geo.translate(b.x, b.y0 + b.h / 2, b.z);
    const n = geo.attributes.position.count, cc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cc.set([b.c.r, b.c.g, b.c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    teile.push(geo);
    // Trefferziel je Kiste (nicht in der Szene, Weltkoordinaten stecken schon in der Geometrie):
    // ein Farbklecks muss dann nur 12 Dreiecke zuschneiden statt aller Kisten
    const hit = new THREE.Mesh(geo, trefferMat);
    hit.userData.klecks = true;
    worldColliders.push(hit);
    const y1 = b.y0 + b.h;
    obstacles.push({ minX: b.x - b.w / 2 - 0.05, maxX: b.x + b.w / 2 + 0.05, minZ: b.z - b.d / 2 - 0.05, maxZ: b.z + b.d / 2 + 0.05,
      minY: b.y0, maxY: y1 - 0.05, top: y1 });
    floorPlates.push({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, y: y1, label: 'Kiste' });
  }
  const kistenMesh = new THREE.Mesh(mergeGeometries(teile, false), new THREE.MeshStandardMaterial({ map: kistenTex, vertexColors: true, roughness: 0.78, metalness: 0 }));
  kistenMesh.castShadow = kistenMesh.receiveShadow = true;
  root.add(kistenMesh);

  // ---------- Zielscheiben ----------
  const scheibenTex = canvasTex(256, (g, s) => {
    const ringe = ['#e8283c', '#ffffff', '#e8283c', '#ffffff', '#e8283c', '#ffd23d'];
    ringe.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(s / 2, s / 2, s / 2 * (1 - i / ringe.length), 0, Math.PI * 2); g.fill(); });
  });
  const faceMat = new THREE.MeshStandardMaterial({ map: scheibenTex, roughness: 0.6 });
  const randMat = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.6 });
  const pfostenMat = new THREE.MeshStandardMaterial({ color: '#5b4632', roughness: 0.9 });
  const scheibenGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.06, 32).rotateX(Math.PI / 2).translate(0, 0.45, 0);
  const pfostenGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.0, 8).translate(0, 0.5, 0);
  const ziele = [];
  for (const [x, z] of ZIELE) {
    const pf = new THREE.Mesh(pfostenGeo, pfostenMat);
    pf.position.set(x, 0, z); pf.castShadow = true;
    root.add(pf);
    const pivot = new THREE.Group();                      // Scharnier an der Unterkante der Scheibe
    pivot.position.set(x, 1.0, z);
    pivot.rotation.order = 'YXZ';                         // erst um die eigene Unterkante kippen, dann zur Mitte drehen
    pivot.rotation.y = Math.atan2(-x, -z);                // Vorderseite (+z) zur Mitte
    const disc = new THREE.Mesh(scheibenGeo, [randMat, faceMat, faceMat]);
    disc.castShadow = true;
    pivot.add(disc);
    root.add(pivot);
    const rec = { pivot, disc, down: false, t: 0, winkel: 0 };
    disc.userData.zielscheibe = rec;
    worldColliders.push(disc);
    obstacles.push({ minX: x - 0.15, maxX: x + 0.15, minZ: z - 0.15, maxZ: z + 0.15, minY: 0, maxY: 1.9, top: 1.9 });
    ziele.push(rec);
  }

  // ---------- Farbkleckse ----------
  const klecksTex = canvasTex(128, (g, s) => {
    const rr = rng(11);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(s / 2, s / 2, s * 0.26, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 9; i++) {                          // Spritzer rundherum
      const a = rr() * Math.PI * 2, d = s * (0.18 + rr() * 0.2), rad = s * (0.05 + rr() * 0.09);
      g.beginPath(); g.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, rad, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 7; i++) {                          // kleine Tropfen weiter draußen
      const a = rr() * Math.PI * 2, d = s * (0.36 + rr() * 0.1);
      g.beginPath(); g.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, s * 0.025, 0, Math.PI * 2); g.fill();
    }
  });
  const klecksMats = FARBEN.map((c) => new THREE.MeshLambertMaterial({
    color: c, map: klecksTex, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  }));
  const kleckse = [];
  const proj = new THREE.Object3D(), groesse = new THREE.Vector3();

  /** Farbklecks dort, wo ein Schuss Boden, Mauer oder Kiste getroffen hat. */
  function klecks(obj, punkt, normale, farbe = 0) {
    if (!obj?.userData.klecks || !normale) return;
    proj.position.copy(punkt);
    proj.lookAt(punkt.x + normale.x, punkt.y + normale.y, punkt.z + normale.z);
    proj.rotateZ(Math.random() * Math.PI * 2);
    const s = 0.3 + Math.random() * 0.25;
    groesse.set(s, s, 0.5);
    const geo = new DecalGeometry(obj, punkt, proj.rotation, groesse);
    if (!geo.attributes.position.count) { geo.dispose(); return; }
    const m = new THREE.Mesh(geo, klecksMats[Math.abs(farbe) % klecksMats.length]);
    m.renderOrder = 1;
    root.add(m);
    kleckse.push(m);
    if (kleckse.length > MAX_KLECKSE) { const alt = kleckse.shift(); root.remove(alt); alt.geometry.dispose(); }
  }

  /** Zielscheibe getroffen: klappt um (true) – liegt sie schon, zählt es nicht (false). */
  function zielscheibe(rec) {
    if (!rec || rec.down) return false;
    rec.down = true; rec.t = 0;
    return true;
  }

  let last = performance.now();
  function tick() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    su.time.value += dt;
    for (const z of ziele) {
      if (z.down) { z.t += dt; if (z.t > 4) z.down = false; }
      const soll = z.down ? -Math.PI / 2 : 0;
      z.winkel += (soll - z.winkel) * Math.min(1, dt * (z.down ? 14 : 5));
      z.pivot.rotation.x = z.winkel;
    }
  }

  // Beim Kartenwechsel räumt loadMap nur die oberste Ebene ab: hier alles Weitere freigeben
  root.userData.dispose = () => {
    const seen = new Set();
    root.traverse((o) => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      for (const m of [].concat(o.material || [])) if (m && !seen.has(m)) { seen.add(m); m.dispose(); }
    });
    for (const g of teile) g.dispose();
    for (const m of klecksMats) m.dispose();
    trefferMat.dispose();
    for (const t of [kistenTex, scheibenTex, klecksTex]) t.dispose();
  };

  return { spawn: { x: 0, z: 26, yaw: 0 }, tick, klecks, zielscheibe, farben: FARBEN.length };
}
