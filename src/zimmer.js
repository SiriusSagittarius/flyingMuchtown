// Eigenes Zimmer und Garage (nur mit Google-Anmeldung: Startmenü → Spielen → Los geht’s).
//
// Zimmer: Waffenschrank, Kiste mit dem Gesammelten, weißes Brett mit Events und Aufträgen, Fenster mit Blick
// auf Much, Tür nach draußen, Besen in der Ecke, Garagenschlüssel an der Wand.
// Garage: die eigenen Fahrzeuge auf ihren Plätzen, Werkbank mit dem Fahrzeug-Shop, Rolltor nach draußen.
//
// Umsehen: Maus oder Finger ziehen. Benutzen: anklicken oder antippen, oder [F] (Gegenstand unter der Maus,
// sonst in der Bildmitte). Laufen am PC: W A S D, Pfeiltasten drehen, Shift schneller.
// Was ein Gegenstand tut, entscheidet main.js (onAction). Nur Schlüssel und Garagentür wechseln hier den Raum.
//
// Fenster (Regel 1 in CLAUDE.md): Öffnung in der linken Wand des Zimmers. Die Wand ist 6 m breit und 2,8 m hoch,
// das Fenster 1,6 m breit (2,2 … 3,8 m) und 1,2 m hoch (0,9 … 2,1 m). Rand links und rechts je 2,2 m (nötig
// 0,16 m), unten 0,9 m und oben 0,7 m (nötig 0,12 m). Davor steht nichts, Bett und Besen sind weiter weg.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VEHICLE_CATALOG } from './profile.js?v=4';
import { buildMotoModel, buildCarModel, buildBikeModel, buildSleighModel } from './vehicles.js?v=3';

const EYE = 1.6;                 // Augenhöhe
const R = 0.3;                   // Abstand zu Wänden und Möbeln
const ROOM = { w: 7, d: 6, h: 2.8 };
const GAR = { w: 10, d: 8, h: 3.2 };
const WIN = { z0: -0.8, z1: 0.8, y0: 0.9, y1: 2.1 };   // Fensteröffnung in der linken Zimmerwand (x = -w/2)
const CENTER = new THREE.Vector2(0, 0);
const HAND = '"Segoe Print", "Comic Sans MS", "Bradley Hand", "Chalkboard SE", cursive';
// Parkplätze in der Garage: Mitte x, Breite (Platz quer), Fahrzeug wird auf Breite × 4 m eingepasst
const BAYS = [
  { id: 'bike', x: -3.8, w: 1.6 },
  { id: 'moto', x: -2.0, w: 1.8 },
  { id: 'car', x: 0.5, w: 2.8 },
  { id: 'sleigh', x: 3.15, w: 2.1 },
];
const BAY_Z0 = -3.8, BAY_Z1 = 0.4;

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...extra });
function addBox(parent, w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function addPlane(parent, w, h, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, g, c };
}
// fester Zufall, damit Zimmer und Garage jedes Mal gleich aussehen
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function fitText(g, t, max) {
  if (g.measureText(t).width <= max) return t;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}
/** Schild mit Text (Leinwand), z. B. über Türen. */
function sign(text, { w = 512, h = 128, bg = '#20303f', fg = '#ffe7a0', font = `800 64px system-ui, sans-serif` } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(fitText(g, text, w - 24), w / 2, h / 2 + 2);
  }).tex;
}

export function createZimmer({ profile, canvas, renderer = null, touch = false, isBlocked = () => false, onAction, onWhere, getBoard }) {
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
  const pos = new THREE.Vector3(0, EYE, 0);
  const ray = new THREE.Raycaster();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), box3 = new THREE.Box3();
  let yaw = 0, pitch = 0, active = false, where = 'zimmer';
  let room = null, garage = null;      // { scene, hotspots, pickables, boxes, bounds, start }
  let target = null;                   // Gegenstand, auf den gezielt wird (Maus, sonst Bildmitte)
  let mouse = null;                    // Mausposition als NDC, null = Maus nicht über dem Bild
  let ptr = null;                      // laufendes Ziehen { id, x, y, sx, sy, moved }
  let board = null;                    // weißes Brett { g, c, tex }
  let parked = [];                     // Fahrzeuge in der Garage
  let garageKey = '';                  // eigene Fahrzeuge + Auswahl, bei Änderung Plätze neu einrichten
  let fitTimer = 0;
  const cur = () => (where === 'garage' ? garage : room);

  // ---------- Gegenstände zum Benutzen ----------
  function hotspot(c, id, icon, label, obj, mats = null) {
    const hs = { id, icon, label, obj, mats: mats || [] };
    if (!mats) obj.traverse((o) => { if (o.isMesh && o.material?.isMeshStandardMaterial && !hs.mats.includes(o.material)) hs.mats.push(o.material); });
    for (const m of hs.mats) m.userData.em0 = { c: m.emissive.clone(), i: m.emissiveIntensity };
    obj.traverse((o) => { if (o.isMesh) o.userData.hs = hs; });
    c.hotspots.push(hs);
    return hs;
  }
  function tint(hs, on) {
    for (const m of hs?.mats || []) {
      const e = m.userData.em0;
      if (on) { m.emissive.set('#ffb000'); m.emissiveIntensity = 0.22; } else if (e) { m.emissive.copy(e.c); m.emissiveIntensity = e.i; }
    }
  }
  function setTarget(hs) {
    if (hs === target) return;
    tint(target, false);
    target = hs;
    tint(target, true);
  }
  function collectPickables(c) {
    c.pickables = [];
    c.scene.traverse((o) => { if (o.isMesh && !o.userData.noPick) c.pickables.push(o); });
  }
  function pick(v) {
    const c = cur();
    if (!c) return null;
    ray.setFromCamera(v, camera);
    ray.far = 10;
    const hit = ray.intersectObjects(c.pickables, false)[0];
    return hit?.object.userData.hs || null;   // Wand oder Möbel ohne Funktion davor: nichts
  }
  function use(hs) {
    if (!hs || isBlocked()) return;
    if (hs.id === 'schluessel') { go('garage'); return; }
    if (hs.id === 'zimmertuer') { go('zimmer'); return; }
    onAction?.(hs.id);
  }

  // Spiegelungen und weiches Umgebungslicht aus einer Standard-Raumbeleuchtung (three/addons RoomEnvironment).
  // Einmal berechnet, Zimmer und Garage teilen es; Metall (Schrank, Rahmen, Fahrzeuge) glänzt dadurch echt.
  let envTex = null;
  function umgebung(sc) {
    if (!renderer) return;
    if (!envTex) {
      const pm = new THREE.PMREMGenerator(renderer);
      const env = new RoomEnvironment();
      envTex = pm.fromScene(env, 0.04).texture;
      env.dispose();
      pm.dispose();
    }
    sc.environment = envTex;
    sc.environmentIntensity = 0.45;
  }

  // ---------- Zimmer ----------
  function buildRoom() {
    const { w: W, d: D, h: H } = ROOM;
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#bfe0f5');
    const c = { scene: sc, hotspots: [], boxes: [], bounds: { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 }, start: { x: 0.6, z: 1.5, yaw: 0 } };

    umgebung(sc);
    sc.add(new THREE.HemisphereLight('#fff8ec', '#6b5a48', 1.05));   // etwas weniger: die Umgebung hellt mit auf
    const lamp = new THREE.PointLight('#ffe9c4', 2.2, 16, 1.1);
    lamp.position.set(0, 2.4, 0);
    sc.add(lamp);
    const sun = new THREE.DirectionalLight('#fff1d6', 0.9);   // Licht durchs Fenster
    sun.position.set(-6, 3.2, 0.6);
    sc.add(sun);

    // Boden: Parkett
    const parkett = canvasTex(512, 512, (g, w, h) => {
      const r = rng(7);
      for (let y = 0; y < h; y += 64) {
        let x = -Math.floor(r() * 200);
        while (x < w) {
          const len = 160 + Math.floor(r() * 180);
          const l = 38 + Math.floor(r() * 12);
          g.fillStyle = `hsl(30, ${42 + r() * 10}%, ${l}%)`;
          g.fillRect(x, y, len, 64);
          g.fillStyle = 'rgba(40,24,10,0.35)';
          g.fillRect(x, y, 2, 64);
          for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(60,35,15,${0.05 + r() * 0.06})`; g.fillRect(x, y + 6 + r() * 52, len, 1.5); }
          x += len;
        }
        g.fillStyle = 'rgba(40,24,10,0.4)';
        g.fillRect(0, y, w, 2);
      }
    }).tex;
    parkett.wrapS = parkett.wrapT = THREE.RepeatWrapping;
    parkett.repeat.set(W / 2.4, D / 2.4);
    const floor = addPlane(sc, W, D, std('#ffffff', { map: parkett, roughness: 0.6 }), 0, 0, 0);
    floor.rotation.x = -Math.PI / 2;
    const ceil = addPlane(sc, W, D, std('#f4f1ea', { roughness: 0.95 }), 0, H, 0);
    ceil.rotation.x = Math.PI / 2;

    // Wände: Rückwand blau (dort hängt das Brett), sonst Creme. Linke Wand mit Fensteröffnung aus vier Stücken.
    const cream = std('#efe3cf', { roughness: 0.9 });
    const blue = std('#9cc3d5', { roughness: 0.9 });
    addPlane(sc, W, H, blue, 0, H / 2, -D / 2, 0);
    addPlane(sc, W, H, cream, 0, H / 2, D / 2, Math.PI);
    addPlane(sc, D, H, cream, W / 2, H / 2, 0, -Math.PI / 2);
    const xl = -W / 2, wb = WIN.z1 - WIN.z0;
    addPlane(sc, WIN.z0 + D / 2, H, cream, xl, H / 2, (WIN.z0 - D / 2) / 2, Math.PI / 2);
    addPlane(sc, D / 2 - WIN.z1, H, cream, xl, H / 2, (WIN.z1 + D / 2) / 2, Math.PI / 2);
    addPlane(sc, wb, WIN.y0, cream, xl, WIN.y0 / 2, (WIN.z0 + WIN.z1) / 2, Math.PI / 2);
    addPlane(sc, wb, H - WIN.y1, cream, xl, (WIN.y1 + H) / 2, (WIN.z0 + WIN.z1) / 2, Math.PI / 2);
    // Fußleisten
    const leiste = std('#ffffff', { roughness: 0.6 });
    addBox(sc, W, 0.08, 0.02, leiste, 0, 0.04, -D / 2 + 0.01);
    addBox(sc, W, 0.08, 0.02, leiste, 0, 0.04, D / 2 - 0.01);
    addBox(sc, 0.02, 0.08, D, leiste, W / 2 - 0.01, 0.04, 0);
    addBox(sc, 0.02, 0.08, D, leiste, -W / 2 + 0.01, 0.04, 0);

    // Draußen: Rundum-Bild mit Much (nur durchs Fenster zu sehen)
    const aussen = new THREE.Mesh(
      new THREE.CylinderGeometry(30, 30, 24, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: paintMuch(), side: THREE.BackSide, fog: false }),
    );
    aussen.position.y = 4;                       // reicht von -8 bis 16 m, Horizont auf 1,5 m
    aussen.userData.noPick = true;
    sc.add(aussen);

    buildWindow(c, xl);
    buildBoard(c, D);
    buildChest(c, D);
    buildBroom(c, W, D);
    buildCabinet(c, W);
    buildKeys(c, W);
    buildDoor(c, W);
    buildBedAndDecor(c, W, D, H);
    collectPickables(c);
    return c;
  }

  /** Blick aus dem Fenster: Himmel, Hügel, Häuser und Kirchturm (Rundum-Bild, Horizont bei 60 % von oben). */
  function paintMuch() {
    return canvasTex(2048, 512, (g, w, h) => {
      const hz = Math.round(h * (1 - (1.5 + 8) / 24));   // Horizont auf 1,5 m Höhe
      const sky = g.createLinearGradient(0, 0, 0, hz);
      sky.addColorStop(0, '#5ea7e6'); sky.addColorStop(1, '#d9eef9');
      g.fillStyle = sky; g.fillRect(0, 0, w, hz);
      const r = rng(11);
      for (let i = 0; i < 26; i++) {                     // Wolken
        const x = r() * w, y = 30 + r() * (hz - 120), s = 30 + r() * 60;
        g.fillStyle = 'rgba(255,255,255,0.85)';
        for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + k * s * 0.55, y + Math.sin(k) * 6, s * 0.6, s * 0.35, 0, 0, Math.PI * 2); g.fill(); }
      }
      const hills = (base, amp, col, seed) => {
        const rr = rng(seed);
        const a = [rr() * 6, rr() * 6, rr() * 6];
        g.fillStyle = col;
        g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) {
          const t = (x / w) * Math.PI * 2;
          g.lineTo(x, base - amp * (0.5 + 0.3 * Math.sin(t * 3 + a[0]) + 0.15 * Math.sin(t * 7 + a[1]) + 0.08 * Math.sin(t * 17 + a[2])));
        }
        g.lineTo(w, h); g.closePath(); g.fill();
      };
      hills(hz + 4, 70, '#8fb0a6', 3);                   // ferne Hügel
      hills(hz + 18, 48, '#76a866', 5);                  // nahe Hügel
      g.fillStyle = '#6a9f55'; g.fillRect(0, hz + 18, w, h - hz - 18);
      // Häuser mit roten Dächern und Bäume, rundum; der Kirchturm in Fensterrichtung (u ≈ 0,75)
      for (let i = 0; i < 70; i++) {
        const x = r() * w, y = hz + 8 + r() * 26, s = 10 + r() * 12;
        if (r() < 0.4) { g.fillStyle = '#3f7a3a'; g.beginPath(); g.arc(x, y - s * 0.6, s * 0.7, 0, Math.PI * 2); g.fill(); continue; }
        g.fillStyle = r() < 0.5 ? '#f3efe6' : '#e8dcc8'; g.fillRect(x, y - s, s * 1.3, s);
        g.fillStyle = '#b4452f'; g.beginPath(); g.moveTo(x - 2, y - s); g.lineTo(x + s * 0.65, y - s * 1.6); g.lineTo(x + s * 1.3 + 2, y - s); g.fill();
      }
      const kx = w * 0.75, ky = hz + 20;
      g.fillStyle = '#f1ece2'; g.fillRect(kx - 9, ky - 92, 18, 92);
      g.fillStyle = '#2f3f4a'; g.beginPath(); g.moveTo(kx - 11, ky - 92); g.lineTo(kx, ky - 140); g.lineTo(kx + 11, ky - 92); g.fill();
      g.fillStyle = '#e8dcc8'; g.fillRect(kx + 9, ky - 46, 46, 46);
      g.fillStyle = '#9a3a28'; g.beginPath(); g.moveTo(kx + 7, ky - 46); g.lineTo(kx + 32, ky - 66); g.lineTo(kx + 57, ky - 46); g.fill();
      // ein Besenflieger am Himmel
      const bx = w * 0.78, by = hz - 140;
      g.strokeStyle = '#2a2a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(bx - 22, by + 6); g.lineTo(bx + 22, by - 4); g.stroke();
      g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(bx + 2, by - 9, 5, 0, Math.PI * 2); g.fill();
    }).tex;
  }

  function buildWindow(c, xl) {
    const grp = new THREE.Group();
    const frameMat = std('#fbfbf8', { roughness: 0.5 });
    const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f5', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, depthWrite: false });
    const zc = (WIN.z0 + WIN.z1) / 2, yc = (WIN.y0 + WIN.y1) / 2, wb = WIN.z1 - WIN.z0, hb = WIN.y1 - WIN.y0, dep = 0.24, f = 0.07;
    // Laibung (die Wand hat Tiefe): liegt hinter der Wand, sichtbar sind nur ihre Flächen in der Öffnung
    const xr = xl - dep / 2 - 0.006;
    addBox(grp, dep, f, wb + 2 * f, frameMat, xr, WIN.y1 + f / 2, zc);
    addBox(grp, dep, f, wb + 2 * f, frameMat, xr, WIN.y0 - f / 2, zc);
    addBox(grp, dep, hb, f, frameMat, xr, yc, WIN.z0 - f / 2);
    addBox(grp, dep, hb, f, frameMat, xr, yc, WIN.z1 + f / 2);
    // Zierrahmen innen auf der Wand, rings um die Öffnung (nicht in ihr: das Fenster bleibt 1,6 × 1,2 m frei)
    addBox(grp, 0.024, f, wb + 2 * f, frameMat, xl + 0.012, WIN.y1 + f / 2, zc);
    addBox(grp, 0.024, hb + f, f, frameMat, xl + 0.012, yc + f / 2, WIN.z0 - f / 2);
    addBox(grp, 0.024, hb + f, f, frameMat, xl + 0.012, yc + f / 2, WIN.z1 + f / 2);
    addBox(grp, 0.04, hb, 0.05, frameMat, xl - 0.16, yc, zc);          // Sprosse senkrecht
    addBox(grp, 0.04, 0.05, wb, frameMat, xl - 0.16, yc + 0.12, zc);   // Sprosse waagrecht
    const pane = addPlane(grp, wb, hb, glass, xl - 0.17, yc, zc, Math.PI / 2);
    pane.renderOrder = 2;
    addBox(grp, 0.2, 0.04, wb + 0.3, std('#f2f0ea', { roughness: 0.5 }), xl + 0.08, WIN.y0 - 0.02, zc);   // Fensterbank
    // Vorhänge seitlich, außerhalb der Öffnung (das Fenster bleibt ganz frei)
    const vorhang = std('#c95b4a', { roughness: 1 });
    addBox(grp, 0.05, 1.75, 0.3, vorhang, xl + 0.08, 1.55, WIN.z0 - 0.3);
    addBox(grp, 0.05, 1.75, 0.3, vorhang, xl + 0.08, 1.55, WIN.z1 + 0.3);
    addBox(grp, 0.04, 0.04, wb + 1.1, std('#7a5a3a'), xl + 0.1, 2.45, zc);
    c.scene.add(grp);
    hotspot(c, 'fenster', '🪟', 'Fenster – hier wählst du, wo du in Much startest', grp);
  }

  function buildBoard(c, D) {
    const grp = new THREE.Group();
    const bw = 2.2, bh = 1.2, y = 1.6, z = -D / 2 + 0.03;
    board = canvasTex(1024, 560, () => {});
    const mat = std('#ffffff', { map: board.tex, roughness: 0.35, emissive: '#ffffff', emissiveMap: board.tex, emissiveIntensity: 0.12 });
    addPlane(grp, bw, bh, mat, 0, y, z + 0.012);
    const alu = std('#c3c9cf', { roughness: 0.3, metalness: 0.7 });
    addBox(grp, bw + 0.08, 0.04, 0.03, alu, 0, y + bh / 2 + 0.02, z);
    addBox(grp, bw + 0.08, 0.04, 0.03, alu, 0, y - bh / 2 - 0.02, z);
    addBox(grp, 0.04, bh, 0.03, alu, -bw / 2 - 0.02, y, z);
    addBox(grp, 0.04, bh, 0.03, alu, bw / 2 + 0.02, y, z);
    addBox(grp, 0.9, 0.03, 0.08, alu, 0.4, y - bh / 2 - 0.05, z + 0.04);   // Ablage
    const stift = (col, x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8), std(col, { roughness: 0.4 })); m.rotation.z = Math.PI / 2; m.position.set(x, y - bh / 2 - 0.02, z + 0.05); grp.add(m); };
    stift('#1d4fb8', 0.15); stift('#c2261b', 0.35); stift('#0d7a3e', 0.55);
    c.scene.add(grp);
    hotspot(c, 'brett', '📋', 'Weißes Brett – Events, Missionen und Aufträge aussuchen', grp);
    drawBoard();
  }

  function drawBoard() {
    if (!board) return;
    const { g, c } = board, W = c.width, H = c.height;
    const b = getBoard?.() || {};
    g.fillStyle = '#fbfcfd'; g.fillRect(0, 0, W, H);
    const r = rng(5);
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(150,160,175,${0.04 + r() * 0.05})`; g.fillRect(r() * W, r() * H, 80 + r() * 260, 10 + r() * 30); }
    g.textBaseline = 'top'; g.textAlign = 'left';
    g.fillStyle = '#1d4fb8'; g.font = `700 50px ${HAND}`;
    g.fillText('Events · Missionen · Aufträge', 40, 22);
    g.fillRect(40, 88, 640, 4);
    const cols = [['🧹 Rundflüge', b.rundfluege, '#0d7a3e'], ['🏁 Rennen', b.rennen, '#c2261b'], ['📦 Aufträge', b.auftraege, '#7a3fb0']];
    const cw = (W - 80) / 3;
    cols.forEach(([title, list, col], i) => {
      const x = 40 + i * cw;
      g.fillStyle = col; g.font = `700 34px ${HAND}`; g.fillText(title, x, 112);
      g.fillStyle = '#26303a'; g.font = `500 25px ${HAND}`;
      (list || []).slice(0, 5).forEach((t, k) => g.fillText(fitText(g, '– ' + t, cw - 18), x, 164 + k * 40));
    });
    g.font = `700 31px ${HAND}`;
    g.fillStyle = b.vorhaben ? '#c2261b' : '#4a5560';
    const msg = b.vorhaben ? `📌 Vorhaben: ${b.vorhaben} – ab durch die Tür!` : '👉 Tippe aufs Brett und such dir etwas aus.';
    g.fillText(fitText(g, msg, W - 80), 40, H - 116);
    g.fillStyle = '#7a8590'; g.font = `600 24px ${HAND}`;
    g.fillText(fitText(g, '⚔️ Neu: Deathmatch im Kistenfeld – Brett antippen, Reiter „Deathmatch“', W - 80), 40, H - 62);
    board.tex.needsUpdate = true;
  }

  function buildChest(c, D) {
    const grp = new THREE.Group();
    const wood = std('#8b5a2b', { roughness: 0.75 }), band = std('#3b3b3b', { roughness: 0.4, metalness: 0.6 });
    const cx = -1.75, cz = -D / 2 + 0.36, bw = 1.1, bh = 0.45, bd = 0.62;
    addBox(grp, bw, bh, bd, wood, cx, bh / 2, cz);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(bd / 2, bd / 2, bw, 18, 1, false, 0, Math.PI), wood);
    lid.rotation.z = Math.PI / 2;
    lid.position.set(cx, bh, cz);
    grp.add(lid);
    for (const dx of [-0.36, 0.36]) {
      addBox(grp, 0.06, bh + 0.01, bd + 0.01, band, cx + dx, bh / 2, cz);
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(bd / 2 + 0.006, bd / 2 + 0.006, 0.06, 18, 1, false, 0, Math.PI), band);
      b2.rotation.z = Math.PI / 2; b2.position.set(cx + dx, bh, cz); grp.add(b2);
    }
    addBox(grp, 0.12, 0.14, 0.03, std('#d9a933', { roughness: 0.3, metalness: 0.8 }), cx, bh - 0.02, cz + bd / 2 + 0.01);
    c.scene.add(grp);
    c.boxes.push({ x0: cx - bw / 2, x1: cx + bw / 2, z0: cz - bd / 2, z1: cz + bd / 2 });
    hotspot(c, 'kiste', '📦', 'Kiste – was du schon gesammelt hast', grp);
  }

  function buildBroom(c, W, D) {
    const grp = new THREE.Group();
    const stiel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.45, 10), std('#8b5a2b', { roughness: 0.6 }));
    stiel.position.y = 0.38 + 0.725;
    const reisig = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.17, 0.42, 14), std('#d6b25e', { roughness: 1 }));
    reisig.position.y = 0.21;
    const bund = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.06, 14), std('#5a3a1a'));
    bund.position.y = 0.38;
    grp.add(stiel, reisig, bund);
    grp.position.set(-W / 2 + 0.36, 0, -D / 2 + 0.36);
    grp.rotation.set(-0.16, 0, 0.16);                 // lehnt oben in der Ecke
    c.scene.add(grp);
    c.boxes.push({ x0: -W / 2, x1: -W / 2 + 0.6, z0: -D / 2, z1: -D / 2 + 0.6 });
    hotspot(c, 'besen', '🧹', 'Besen – auf dem Besen losfliegen', grp);
  }

  function buildCabinet(c, W) {
    const grp = new THREE.Group();
    const wood = std('#3b2a1e', { roughness: 0.6 }), felt = std('#24432f', { roughness: 1 });
    const x = W / 2 - 0.25, zc = -1.6, cw = 1.3, ch = 2.0, cd = 0.5;
    addBox(grp, cd, 0.06, cw, wood, x, ch, zc);                    // Deckel
    addBox(grp, cd, 0.1, cw, wood, x, 0.05, zc);                   // Sockel
    addBox(grp, cd, ch, 0.05, wood, x, ch / 2, zc - cw / 2 + 0.025);
    addBox(grp, cd, ch, 0.05, wood, x, ch / 2, zc + cw / 2 - 0.025);
    addBox(grp, 0.03, ch, cw, felt, W / 2 - 0.02, ch / 2, zc);    // Rückwand innen
    addBox(grp, cd - 0.05, 0.03, cw - 0.1, wood, x, 0.5, zc);      // Boden für die Kisten
    const metal = std('#2b2f35', { roughness: 0.35, metalness: 0.7 }), schaft = std('#6b4423', { roughness: 0.6 });
    for (const dz of [-0.38, 0, 0.38]) {                           // drei Gewehre stehend
      addBox(grp, 0.06, 0.32, 0.12, schaft, W / 2 - 0.14, 0.72, zc + dz);
      addBox(grp, 0.05, 0.42, 0.07, metal, W / 2 - 0.14, 1.08, zc + dz);
      addBox(grp, 0.025, 0.42, 0.025, metal, W / 2 - 0.14, 1.5, zc + dz);
    }
    addBox(grp, 0.3, 0.16, 0.5, std('#4d5a3a', { roughness: 0.7 }), x - 0.02, 0.6, zc);   // Munitionskiste
    const glass = new THREE.MeshStandardMaterial({ color: '#a9cfe0', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false });
    const door = addBox(grp, 0.02, ch - 0.16, cw - 0.1, glass, W / 2 - cd + 0.01, ch / 2 + 0.03, zc);
    door.renderOrder = 2;
    addBox(grp, 0.03, 0.22, 0.03, std('#d9a933', { roughness: 0.3, metalness: 0.8 }), W / 2 - cd - 0.01, 1.1, zc);
    c.scene.add(grp);
    c.boxes.push({ x0: W / 2 - cd, x1: W / 2, z0: zc - cw / 2, z1: zc + cw / 2 });
    hotspot(c, 'schrank', '🗄️', 'Waffenschrank – Waffen ansehen und ausrüsten', grp);
  }

  function buildKeys(c, W) {
    const grp = new THREE.Group();
    const x = W / 2 - 0.02, z = 0.15, y = 1.5;
    addBox(grp, 0.03, 0.26, 0.46, std('#8a5a32', { roughness: 0.7 }), x, y, z);
    addPlane(grp, 0.4, 0.08, std('#ffffff', { map: sign('🔑 GARAGE', { bg: '#8a5a32', fg: '#ffe7a0' }), roughness: 0.8 }), x - 0.02, y + 0.07, z, -Math.PI / 2);
    const gold = std('#e0b23c', { roughness: 0.3, metalness: 0.85 });
    for (const dz of [-0.1, 0.1]) {
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), std('#444', { metalness: 0.7, roughness: 0.4 }));
      hook.rotation.z = Math.PI / 2; hook.position.set(x - 0.04, y - 0.03, z + dz); grp.add(hook);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 16), gold);
      ring.rotation.y = Math.PI / 2; ring.position.set(x - 0.06, y - 0.06, z + dz); grp.add(ring);
      addBox(grp, 0.012, 0.075, 0.018, gold, x - 0.06, y - 0.12, z + dz);
    }
    c.scene.add(grp);
    hotspot(c, 'schluessel', '🔑', 'Garagenschlüssel – ab in die Garage zu deinen Fahrzeugen', grp);
  }

  function buildDoor(c, W) {
    const grp = new THREE.Group();
    const x = W / 2 - 0.02, zc = 1.75, dw = 1.0, dh = 2.1;
    const holz = std('#7a4a2a', { roughness: 0.55 }), rahmen = std('#f6f3ec', { roughness: 0.5 });
    addBox(grp, 0.05, dh, dw, holz, x - 0.02, dh / 2, zc);
    for (const [yy, hh] of [[1.45, 0.75], [0.55, 0.75]]) addBox(grp, 0.02, hh, dw - 0.3, std('#6a3f22', { roughness: 0.6 }), x - 0.055, yy, zc);
    addBox(grp, 0.06, 0.08, dw + 0.16, rahmen, x - 0.03, dh + 0.04, zc);
    addBox(grp, 0.06, dh, 0.08, rahmen, x - 0.03, dh / 2, zc - dw / 2 - 0.04);
    addBox(grp, 0.06, dh, 0.08, rahmen, x - 0.03, dh / 2, zc + dw / 2 + 0.04);
    const messing = std('#d9a933', { roughness: 0.3, metalness: 0.85 });
    addBox(grp, 0.06, 0.03, 0.14, messing, x - 0.09, 1.02, zc - dw / 2 + 0.16);
    addPlane(grp, 0.8, 0.2, std('#ffffff', { map: sign('🚪 RAUS NACH MUCH'), roughness: 0.8 }), x - 0.01, dh + 0.28, zc, -Math.PI / 2);
    c.scene.add(grp);
    hotspot(c, 'tuer', '🚪', 'Tür – zu Fuß raus nach Much', grp);
  }

  function buildBedAndDecor(c, W, D, H) {
    const sc = c.scene;
    // Bett vorne links (weg vom Fenster: es beginnt erst bei z = 1,0, das Fenster endet bei 0,8)
    const bx = -W / 2 + 0.52, bz = D / 2 - 1.0;
    addBox(sc, 1.0, 0.3, 1.95, std('#6d4c35', { roughness: 0.7 }), bx, 0.15, bz);
    addBox(sc, 0.92, 0.18, 1.85, std('#f3f0ea', { roughness: 1 }), bx, 0.39, bz);
    addBox(sc, 0.96, 0.08, 1.2, std('#3d6fb5', { roughness: 1 }), bx, 0.5, bz - 0.33);
    addBox(sc, 0.6, 0.12, 0.35, std('#ffffff', { roughness: 1 }), bx, 0.53, bz + 0.7);
    addBox(sc, 1.04, 0.9, 0.06, std('#6d4c35', { roughness: 0.7 }), bx, 0.45, D / 2 - 0.03);
    c.boxes.push({ x0: -W / 2, x1: -W / 2 + 1.04, z0: bz - 0.98, z1: D / 2 });
    // Teppich
    const teppich = canvasTex(256, 256, (g, w) => {
      const cols = ['#b5473a', '#e9c46a', '#2a6f97', '#e9c46a', '#b5473a'];
      cols.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - i * 22, 0, Math.PI * 2); g.fill(); });
    }).tex;
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40), new THREE.MeshStandardMaterial({ map: teppich, roughness: 1, transparent: true }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0.3, 0.006, 0.2);
    sc.add(rug);
    // Deckenlampe
    const schirm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.22, 20, 1, true), std('#fff3d6', { emissive: '#ffdf9e', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    schirm.position.set(0, H - 0.42, 0);
    const kabel = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), std('#222'));
    kabel.position.set(0, H - 0.16, 0);
    sc.add(schirm, kabel);
    // Poster an der vorderen Wand
    const poster = canvasTex(360, 500, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1b2a4a'); sky.addColorStop(1, '#f08a4b');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(w * 0.68, h * 0.3, 46, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#151515'; g.lineWidth = 6; g.beginPath(); g.moveTo(60, 300); g.lineTo(300, 250); g.stroke();
      g.fillStyle = '#151515'; g.beginPath(); g.arc(170, 248, 18, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(150, 262); g.lineTo(200, 255); g.lineTo(178, 296); g.fill();
      g.fillStyle = '#ffd24a'; g.font = '900 52px system-ui, sans-serif'; g.textAlign = 'center';
      g.fillText('FLYING', w / 2, h - 90); g.fillText('MUCH', w / 2, h - 36);
    }).tex;
    addPlane(sc, 0.6, 0.83, std('#ffffff', { map: poster, roughness: 0.6 }), -1.25, 1.6, D / 2 - 0.02, Math.PI);
    // kleiner Nachttisch mit Lampe neben dem Bett
    addBox(sc, 0.45, 0.5, 0.4, std('#8a6446', { roughness: 0.7 }), -W / 2 + 1.35, 0.25, D / 2 - 0.25);
    const nl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), std('#fff2cc', { emissive: '#ffd27a', emissiveIntensity: 0.8 }));
    nl.position.set(-W / 2 + 1.35, 0.62, D / 2 - 0.25);
    sc.add(nl);
    c.boxes.push({ x0: -W / 2 + 1.1, x1: -W / 2 + 1.6, z0: D / 2 - 0.45, z1: D / 2 });
  }

  // ---------- Garage ----------
  function buildGarage() {
    const { w: W, d: D, h: H } = GAR;
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#2a3036');
    const c = { scene: sc, hotspots: [], boxes: [], fixedBoxes: [], bounds: { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 }, start: { x: 0, z: 2.6, yaw: 0 } };
    umgebung(sc);
    sc.add(new THREE.HemisphereLight('#f4f8ff', '#4a4a46', 1.0));
    for (const x of [-2.6, 2.6]) { const l = new THREE.PointLight('#f2f7ff', 2.0, 16, 1.1); l.position.set(x, H - 0.3, -0.5); sc.add(l); }
    const dl = new THREE.DirectionalLight('#ffffff', 0.6); dl.position.set(2, 5, 4); sc.add(dl);

    const beton = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#8d9093'; g.fillRect(0, 0, w, h);
      const r = rng(21);
      for (let i = 0; i < 2600; i++) { const v = 110 + r() * 50; g.fillStyle = `rgba(${v},${v},${v + 4},0.35)`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
      g.fillStyle = 'rgba(60,60,60,0.5)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
    }).tex;
    beton.wrapS = beton.wrapT = THREE.RepeatWrapping;
    beton.repeat.set(W / 4, D / 4);
    const floor = addPlane(sc, W, D, std('#ffffff', { map: beton, roughness: 0.85 }), 0, 0, 0);
    floor.rotation.x = -Math.PI / 2;
    const ceil = addPlane(sc, W, D, std('#d9dcdf', { roughness: 1 }), 0, H, 0);
    ceil.rotation.x = Math.PI / 2;
    const wand = std('#c3c8cd', { roughness: 0.95 }), sockel = std('#5f6b78', { roughness: 0.9 });
    addPlane(sc, W, H, wand, 0, H / 2, -D / 2, 0);
    addPlane(sc, W, H, wand, 0, H / 2, D / 2, Math.PI);
    addPlane(sc, D, H, wand, -W / 2, H / 2, 0, Math.PI / 2);
    addPlane(sc, D, H, wand, W / 2, H / 2, 0, -Math.PI / 2);
    addBox(sc, W, 1.0, 0.02, sockel, 0, 0.5, D / 2 - 0.01);
    addBox(sc, 0.02, 1.0, D, sockel, -W / 2 + 0.01, 0.5, 0);
    addBox(sc, 0.02, 1.0, D, sockel, W / 2 - 0.01, 0.5, 0);
    for (const x of [-2.6, 2.6]) for (const z of [-2.4, 1.6]) addBox(sc, 0.14, 0.06, 1.6, std('#ffffff', { emissive: '#e8f2ff', emissiveIntensity: 1 }), x, H - 0.04, z);

    // Rolltor hinten: raus nach Much mit dem ausgewählten Fahrzeug
    const tor = new THREE.Group();
    const lamellen = canvasTex(256, 256, (g, w, h) => {
      for (let y = 0; y < h; y += 32) {
        const gr = g.createLinearGradient(0, y, 0, y + 32);
        gr.addColorStop(0, '#e4e8ec'); gr.addColorStop(0.75, '#b7bec6'); gr.addColorStop(1, '#8c949c');
        g.fillStyle = gr; g.fillRect(0, y, w, 32);
      }
    }).tex;
    lamellen.wrapS = lamellen.wrapT = THREE.RepeatWrapping;
    lamellen.repeat.set(1, 2.6 / 0.9);
    const torW = 4.4, torH = 2.7;
    addPlane(tor, torW, torH, std('#ffffff', { map: lamellen, roughness: 0.5, metalness: 0.3 }), 0, torH / 2, -D / 2 + 0.03);
    const rahmen = std('#3c434b', { roughness: 0.5, metalness: 0.5 });
    addBox(tor, 0.14, torH + 0.14, 0.1, rahmen, -torW / 2 - 0.07, torH / 2, -D / 2 + 0.05);
    addBox(tor, 0.14, torH + 0.14, 0.1, rahmen, torW / 2 + 0.07, torH / 2, -D / 2 + 0.05);
    addBox(tor, torW + 0.28, 0.16, 0.12, rahmen, 0, torH + 0.08, -D / 2 + 0.06);
    addPlane(tor, 1.4, 0.3, std('#ffffff', { map: sign('▶ LOSFAHREN', { bg: '#1f5132', fg: '#d6ffe6' }), roughness: 0.7 }), 0, torH + 0.32, -D / 2 + 0.02);
    sc.add(tor);
    hotspot(c, 'rolltor', '🚦', 'Rolltor – mit deinem Fahrzeug raus nach Much', tor);

    // Tür zurück ins Zimmer (vorne links)
    const tuer = new THREE.Group();
    addBox(tuer, 1.0, 2.1, 0.05, std('#7a4a2a', { roughness: 0.55 }), -3.2, 1.05, D / 2 - 0.03);
    addBox(tuer, 0.14, 0.03, 0.06, std('#d9a933', { roughness: 0.3, metalness: 0.85 }), -3.2 + 0.32, 1.02, D / 2 - 0.08);
    addPlane(tuer, 0.8, 0.2, std('#ffffff', { map: sign('🏠 ZIMMER'), roughness: 0.8 }), -3.2, 2.4, D / 2 - 0.02, Math.PI);
    sc.add(tuer);
    hotspot(c, 'zimmertuer', '🏠', 'Tür – zurück in dein Zimmer', tuer);

    // Werkbank rechts mit Tablet: Fahrzeuge kaufen
    const bank = new THREE.Group();
    const holz = std('#9a6a3e', { roughness: 0.7 }), stahl = std('#4a525b', { roughness: 0.5, metalness: 0.6 });
    const bxp = W / 2 - 0.35, bzc = 1.7;
    addBox(bank, 0.7, 0.06, 2.2, holz, bxp, 0.9, bzc);
    for (const dz of [-1.0, 1.0]) for (const dx of [-0.3, 0.3]) addBox(bank, 0.05, 0.88, 0.05, stahl, bxp + dx, 0.44, bzc + dz);
    addBox(bank, 0.6, 0.04, 2.0, stahl, bxp, 0.25, bzc);
    const shop = canvasTex(512, 320, (g, w, h) => {
      g.fillStyle = '#0f1a26'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffd24a'; g.font = '900 54px system-ui, sans-serif'; g.textAlign = 'center';
      g.fillText('🛒 FAHRZEUG-', w / 2, 120); g.fillText('SHOP', w / 2, 190);
      g.fillStyle = '#7ef0c0'; g.font = '700 30px system-ui, sans-serif'; g.fillText('antippen zum Kaufen', w / 2, 260);
    }).tex;
    const tab = new THREE.Group();
    addBox(tab, 0.03, 0.34, 0.52, std('#1b1f24', { roughness: 0.4 }), 0, 0, 0);
    addPlane(tab, 0.48, 0.3, std('#ffffff', { map: shop, emissive: '#ffffff', emissiveMap: shop, emissiveIntensity: 0.9, roughness: 0.3 }), -0.017, 0, 0, -Math.PI / 2);
    tab.position.set(bxp - 0.05, 1.1, bzc);
    tab.rotation.z = 0.25;
    bank.add(tab);
    addBox(bank, 0.03, 1.0, 2.0, std('#b99a6e', { roughness: 0.9 }), W / 2 - 0.02, 1.75, bzc);   // Lochwand
    for (let i = 0; i < 6; i++) addBox(bank, 0.05, 0.3 + (i % 3) * 0.08, 0.05, stahl, W / 2 - 0.06, 1.7, bzc - 0.8 + i * 0.32);
    sc.add(bank);
    c.fixedBoxes.push({ x0: bxp - 0.35, x1: W / 2, z0: bzc - 1.1, z1: bzc + 1.1 });
    hotspot(c, 'werkbank', '🛒', 'Werkbank – neue Fahrzeuge kaufen', bank);

    // Besenhalter an der linken Wand (der Besen gehört immer dir)
    const halter = new THREE.Group();
    const hx = -W / 2 + 0.12, hz = 1.6, hy = 1.7;
    for (const dz of [-0.35, 0.35]) addBox(halter, 0.18, 0.04, 0.04, stahl, hx, hy - 0.04, hz + dz);
    const stiel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.45, 10), std('#8b5a2b', { roughness: 0.6 }));
    stiel.rotation.x = Math.PI / 2; stiel.position.set(hx + 0.05, hy, hz - 0.1); halter.add(stiel);
    const reisig = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.17, 0.42, 14), std('#d6b25e', { roughness: 1 }));
    reisig.rotation.x = -Math.PI / 2; reisig.position.set(hx + 0.05, hy, hz + 0.8); halter.add(reisig);
    c.besenRing = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.5),new THREE.MeshBasicMaterial({ color: '#4eff9e', transparent: true, opacity: 0.35 }));
    c.besenRing.rotation.y = Math.PI / 2; c.besenRing.position.set(-W / 2 + 0.02, hy, hz + 0.1);
    halter.add(c.besenRing);
    sc.add(halter);
    c.besenHs = hotspot(c, 'fz:broom', '🧹', '', halter);

    // Parkplätze: Linien auf dem Boden
    const gelb = std('#e8c22c', { roughness: 0.7 });
    const kanten = [BAYS[0].x - BAYS[0].w / 2, ...BAYS.map((b) => b.x + b.w / 2)];
    for (const x of kanten) { const l = addBox(sc, 0.08, 0.004, BAY_Z1 - BAY_Z0, gelb, x, 0.003, (BAY_Z0 + BAY_Z1) / 2); l.userData.noPick = true; }
    c.bays = new THREE.Group();
    sc.add(c.bays);
    c.staticHs = c.hotspots.slice();
    return c;
  }

  /** Plätze neu einrichten: eigene Fahrzeuge parken, freie Plätze zeigen „kaufen“, die Auswahl leuchtet. */
  function fillBays() {
    const c = garage;
    if (!c) return;
    setTarget(null);
    c.hotspots = c.staticHs.slice();
    // Eigene Bodenplatten und Schilder freigeben; die Fahrzeugmodelle teilen sich Teile mit der Welt, die bleiben
    c.bays.traverse((o) => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
    c.bays.clear();
    parked = [];
    c.boxes = c.fixedBoxes.slice();
    const sel = profile.activeVehicle;
    for (const bay of BAYS) {
      const cat = VEHICLE_CATALOG.find((v) => v.id === bay.id);
      if (!cat) continue;
      const own = profile.ownsVehicle(bay.id), act = own && sel === bay.id;
      const zc = (BAY_Z0 + BAY_Z1) / 2, len = BAY_Z1 - BAY_Z0;
      const spot = new THREE.Group();
      const plateMat = std(act ? '#3f6f52' : '#9a9da1', { roughness: 0.9, transparent: true, opacity: act ? 0.9 : 0.35 });
      const plate = addPlane(spot, bay.w - 0.14, len - 0.1, plateMat, bay.x, 0.002, zc);
      plate.rotation.x = -Math.PI / 2; plate.userData.own = true;
      const txt = act ? `✓ ${cat.icon} ${cat.name}` : own ? `${cat.icon} ${cat.name}` : `🔒 ${cat.name}`;
      const lblTex = sign(txt, { w: 512, h: 112, bg: act ? '#1f5132' : own ? '#2b3440' : '#4a3b28', fg: act ? '#d6ffe6' : '#ffe7a0', font: '800 44px system-ui, sans-serif' });
      const lbl = addPlane(spot, Math.min(bay.w - 0.2, 1.9), 0.42, new THREE.MeshBasicMaterial({ map: lblTex, transparent: true }), bay.x, 0.006, BAY_Z1 + 0.32);
      lbl.rotation.x = -Math.PI / 2; lbl.userData.own = true; lbl.userData.noPick = true;
      const pickBox = addBox(spot, bay.w - 0.1, 1.6, len, new THREE.MeshBasicMaterial({ visible: false }), bay.x, 0.8, zc);
      pickBox.userData.own = true;
      if (own) {
        const model = bay.id === 'moto' ? buildMotoModel('#e64227')
          : bay.id === 'car' ? buildCarModel('#d81e18', { renderer })
            : bay.id === 'bike' ? buildBikeModel({ renderer }) : buildSleighModel({ renderer });
        const holder = new THREE.Group();
        holder.position.set(bay.x, 0, zc);
        holder.add(model.root);
        spot.add(holder);
        parked.push({ holder, model, maxW: bay.w - 0.3, maxL: len - 0.4, maxH: 2.4, n: -1 });
        c.boxes.push({ x0: bay.x - bay.w / 2, x1: bay.x + bay.w / 2, z0: BAY_Z0, z1: BAY_Z1 });
      }
      c.bays.add(spot);
      const label = act ? `${cat.name} – ausgewählt, damit fährst du los` : own ? `${cat.name} – auswählen` : `${cat.name} – noch nicht gekauft, an der Werkbank kaufen`;
      hotspot(c, own ? `fz:${bay.id}` : 'kaufen', own ? cat.icon : '🔒', label, spot, [plateMat]);
    }
    const besen = VEHICLE_CATALOG.find((v) => v.id === 'broom');
    c.besenHs.label = sel === 'broom' ? `${besen.name} – ausgewählt, damit fliegst du los` : `${besen.name} – auswählen`;
    c.besenRing.visible = sel === 'broom';
    garageKey = profile.ownedVehicles.join(',') + '|' + sel;
    fitTimer = 0;
    collectPickables(c);
  }

  /** Fahrzeug in seinen Platz einpassen. Die Modelle laden nach: neu einpassen, sobald sich ihr Aufbau ändert. */
  function fitParked(p) {
    let n = 0;
    p.model.root.traverse(() => { n++; });
    if (n === p.n) return;
    p.n = n;
    const h = p.holder, r = p.model.root;
    h.scale.setScalar(1); h.rotation.y = 0; r.position.set(0, 0, 0);
    h.updateMatrixWorld(true);
    box3.setFromObject(r);
    if (box3.isEmpty()) { p.n = -1; return; }
    box3.getSize(v1); box3.getCenter(v2);
    r.position.set(h.position.x - v2.x, h.position.y - box3.min.y, h.position.z - v2.z);
    const quer = v1.x > v1.z;                          // lange Seite zeigt nach x: um 90° drehen
    const bw = quer ? v1.z : v1.x, bl = quer ? v1.x : v1.z;
    h.rotation.y = quer ? Math.PI / 2 : 0;
    h.scale.setScalar(Math.min(1, p.maxW / Math.max(bw, 0.01), p.maxL / Math.max(bl, 0.01), p.maxH / Math.max(v1.y, 0.01)));
  }

  // ---------- Raum wechseln, laufen, umsehen ----------
  function go(w) {
    where = w;
    if (w === 'garage') {
      if (!garage) garage = buildGarage();
      if (profile.ownedVehicles.join(',') + '|' + profile.activeVehicle !== garageKey) fillBays();
    } else if (!room) room = buildRoom();
    const c = cur();
    pos.set(c.start.x, EYE, c.start.z);
    yaw = c.start.yaw; pitch = -0.08;
    setTarget(null);
    if (w === 'zimmer') drawBoard();
    onWhere?.(w);
  }
  function tryMove(dx, dz) {
    const c = cur();
    let x = THREE.MathUtils.clamp(pos.x + dx, c.bounds.x0 + R, c.bounds.x1 - R);
    let z = THREE.MathUtils.clamp(pos.z + dz, c.bounds.z0 + R, c.bounds.z1 - R);
    for (const b of c.boxes) {
      const a0 = b.x0 - R, a1 = b.x1 + R, c0 = b.z0 - R, c1 = b.z1 + R;
      if (x <= a0 || x >= a1 || z <= c0 || z >= c1) continue;
      const px = Math.min(x - a0, a1 - x), pz = Math.min(z - c0, c1 - z);
      if (px < pz) x = (x - a0 < a1 - x) ? a0 : a1; else z = (z - c0 < c1 - z) ? c0 : c1;
    }
    pos.x = x; pos.z = z;
  }
  const toNdc = (e) => {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!active || isBlocked()) return;
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* egal */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!active) return;
    if (e.pointerType === 'mouse') mouse = toNdc(e);
    if (!ptr || e.pointerId !== ptr.id) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    ptr.x = e.clientX; ptr.y = e.clientY;
    if (!ptr.moved && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 6) ptr.moved = true;
    if (!ptr.moved) return;
    const k = e.pointerType === 'mouse' ? 0.0042 : 0.006;
    yaw -= dx * k;
    pitch = THREE.MathUtils.clamp(pitch - dy * k, -1.1, 1.1);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!active || !ptr || e.pointerId !== ptr.id) return;
    const tap = !ptr.moved;
    ptr = null;
    if (tap) use(pick(toNdc(e)));
  });
  canvas.addEventListener('pointercancel', () => { ptr = null; });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mouse = null; });

  function update(dt, keys, aspect) {
    if (!active) return;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const blocked = isBlocked();
    if (!blocked) {
      yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * 2.0 * dt;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      let mx = 0, mz = 0;
      if (keys.KeyW || keys.ArrowUp) { mx += fx; mz += fz; }
      if (keys.KeyS || keys.ArrowDown) { mx -= fx; mz -= fz; }
      if (keys.KeyD) { mx += rx; mz += rz; }
      if (keys.KeyA) { mx -= rx; mz -= rz; }
      const len = Math.hypot(mx, mz);
      if (len) { const s = (keys.ShiftLeft || keys.ShiftRight ? 4.0 : 2.4) * dt / len; tryMove(mx * s, mz * s); }
    }
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
    if (where === 'garage') {
      const key = profile.ownedVehicles.join(',') + '|' + profile.activeVehicle;
      if (key !== garageKey) fillBays();
      fitTimer -= dt;
      if (fitTimer <= 0) { fitTimer = 0.5; for (const p of parked) fitParked(p); }
    }
    setTarget(blocked || ptr?.moved ? null : (mouse && pick(mouse)) || pick(CENTER));
    canvas.style.cursor = ptr?.moved ? 'grabbing' : target && mouse ? 'pointer' : 'grab';
  }

  return {
    get active() { return active; },
    get where() { return where; },
    get scene() { return cur()?.scene || null; },
    get camera() { return camera; },
    /** Ins Zimmer (oder gleich in die Garage) gehen. */
    enter(w = 'zimmer') { active = true; ptr = null; mouse = null; go(w); },
    exit() {
      if (!active) return;
      active = false; ptr = null; mouse = null;
      setTarget(null);
      canvas.style.cursor = '';
    },
    update,
    /** Hinweis unten in der Mitte für den Gegenstand, auf den gezielt wird. */
    prompt() {
      if (!active || !target) return null;
      const hs = target;
      return { text: `${hs.icon} ${hs.label} · ${touch ? 'antippen' : 'Klick oder [F]'}`, action: () => use(hs) };
    },
    /** Taste F: den Gegenstand benutzen, auf den gerade gezielt wird. */
    useTarget() { use(target); },
    /** Weißes Brett neu beschriften (Vorhaben gewählt oder erledigt). */
    refreshBoard: drawBoard,
  };
}
