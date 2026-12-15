// Eigenes Zimmer, Geheimraum und Garage (nur mit Google-Anmeldung: Startmenü → Spielen → Los geht’s).
//
// Zimmer: ein eingerichtetes Modell aus assets/models/zimmer, je nach Level (VORLAGEN: bis Level 4 die kleine
// Wohnung, ab Level 5 das große Loft). Dazu kommen Waffenschrank, Kiste mit dem Gesammelten, Fernseher mit Events
// und Aufträgen (das „weiße Brett“), Fenster (Startpunkt in Much wählen), Tür nach draußen, Besen in der Ecke und
// Garagenschlüssel an der Wand.
// Geheimnis (bewusst ohne jeden Hinweis – finden soll es nur, wer es weiß): Das Bild über dem Sofa abhängen
// (es leuchtet nicht auf und zeigt keinen Text) → dahinter ein Schalter → umlegen: eine Stahlkugel fällt
// aus einer Luke in der Decke, hüpft über den Tisch, rollt durch den Raum und stößt ans Bücherregal → das Regal
// gleitet zur Seite und gibt den Geheimgang frei. Was offen ist, merkt sich der Browser (localStorage fm.geheim).
// Geheimraum: Kontrollraum (Modell „Area-52“) mit Drohnensteuerung und Drohnen (Drohnenflug durch Much) und dem
// Schrank mit den geheimen Waffen (Waffenkammer 2).
// Garage: die eigenen Fahrzeuge auf ihren Plätzen, Werkbank mit dem Fahrzeug-Shop, Rolltor nach draußen.
//
// Umsehen: Maus oder Finger ziehen. Benutzen: anklicken oder antippen, oder [F] (Gegenstand unter der Maus,
// sonst in der Bildmitte). Laufen am PC: W A S D, Pfeiltasten drehen, Shift schneller. In den Modell-Räumen hält
// ein Strahl in Knie-, Hüft- und Brusthöhe vor Wänden und Möbeln an.
// Was ein Gegenstand tut, entscheidet main.js (onAction). Raumwechsel und das Geheimnis regelt diese Datei selbst.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VEHICLE_CATALOG } from './profile.js?v=5';
import { buildMotoModel, buildCarModel, buildBikeModel, buildSleighModel, buildHoverModel } from './vehicles.js?v=4';
import { getSharedGLTFLoader } from './gltf-loader.js?v=1';
import { buildDrohne } from './drohne.js?v=1';

const EYE = 1.6;                 // Augenhöhe
const R = 0.3;                   // Abstand zu Wänden und Möbeln
const GAR = { w: 12, d: 8, h: 3.2 };   // 12 m breit: fünf Stellplätze (seit dem Hoverbike)
const CENTER = new THREE.Vector2(0, 0);
const HAND = '"Segoe Print", "Comic Sans MS", "Bradley Hand", "Chalkboard SE", cursive';
const GEHEIM_KEY = 'fm.geheim';
const modellUrl = (datei) => new URL(`../assets/models/zimmer/${datei}.glb`, import.meta.url).href;
// Parkplätze in der Garage: Mitte x, Breite (Platz quer), Fahrzeug wird auf Breite × 4 m eingepasst
const BAYS = [
  { id: 'bike', x: -4.8, w: 1.6 },
  { id: 'moto', x: -3.0, w: 1.8 },
  { id: 'car', x: -0.5, w: 2.8 },
  { id: 'sleigh', x: 2.15, w: 2.1 },
  { id: 'hover', x: 4.45, w: 2.3 },
];
const BAY_Z0 = -3.8, BAY_Z1 = 0.4;

/*
 * Zimmer-Vorlagen. Alle Maße in Metern, nach dem Skalieren des Modells. Ein Teil steht mit dem Rücken an der Wand
 * bei (x, z) und schaut in Richtung ry (0 = nach +z, π = nach −z, −π/2 = nach −x, π/2 = nach +x).
 *  weg:     Kästen [x0,y0,z0,x1,y1,z1]: Modellteile ganz darin werden ausgeblendet (z. B. das Bild, das wir ersetzen)
 *  fenster: Kasten: undurchsichtige, dünne Modellteile darin (Vorhänge) sind das Fenster zum Anklicken
 *  waende:  eigene Wände von a nach b (das Modell ist an einer Seite offen), loch = Durchgang [u0, u1, Höhe] ab a
 *  geheim:  Bild, Schalter dahinter, Luke in der Decke, Weg der Kugel, Bücherregal vor dem Geheimgang
 */
const VORLAGEN = {
  klein: {
    name: 'Wohnung', datei: 'zimmer_klein', skala: 0.5, H: 2.8,          // Modell ist doppelt so groß gebaut
    bounds: { x0: -3.96, x1: 3.96, z0: -4.84, z1: 2.57 },
    start: { x: 0.2, z: 0.5, yaw: 0.61 },
    licht: [[0, 2.5, 0], [-2, 2.5, 1], [2, 2.5, -3.6]],
    weg: [[-3.45, 0.85, 2.45, -1.0, 2.3, 2.7], [0.6, 0.8, -4.95, 2.1, 2.3, -4.7]],   // beide Bilder des Modells (fremde Motive)
    bilder: [{ x: 1.365, y: 1.56, z: -4.84, w: 1.29, h: 1.29, motiv: 'nacht' }],      // eigenes Bild statt des zweiten
    fenster: [-4.6, -1, -3.2, -3.6, 4, 3.2],
    tv: { x: -1.815, y: 2.015, z: -2.352, w: 1.78, h: 0.85 },
    waende: [{ a: [3.96, -4.84], b: [3.96, 2.57], loch: [2.365, 3.315, 2.15], farbe: '#e9dcc8' }],
    teile: {
      schrank: { x: 3.96, z: -3.9, ry: -Math.PI / 2 },
      schluessel: { x: 3.96, z: 0.0, y: 1.5, ry: -Math.PI / 2 },
      tuer: { x: 3.96, z: 0.9, ry: -Math.PI / 2 },
      kiste: { x: 2.0, z: 2.57, ry: Math.PI },
      besen: { x: 3.64, z: 2.25, kipp: [0.16, -0.16] },
    },
    geheim: {
      bild: { x: -2.24, y: 1.555, z: 2.57, ry: Math.PI, w: 2.26, h: 1.29 },
      bildAb: { x: -1.85, y: 1.05, z: 2.15, rx: -0.45 },                   // lehnt auf dem Sofa
      schalter: { x: -2.24, y: 1.9, z: 2.57, ry: Math.PI },
      luke: { x: 1.8, z: 0.45 },
      regal: { x: 3.96, z: -2.0, ry: -Math.PI / 2 },
      zurueck: { x: 3.2, z: -2.0, yaw: Math.PI / 2 },
      // Weg der Kugel: [x, y, z, Sekunden, Art, Klang]. Art: fall (frei fallen), hop:h (Sprung), roll
      pfad: [
        [1.80, 2.74, 0.45],
        [1.80, 0.85, 0.45, 0.62, 'fall', 'klonk'],
        [1.93, 0.85, 0.30, 0.42, 'hop:0.22', 'klonk'],
        [2.03, 0.85, 0.18, 0.22, 'hop:0.06', 'klick'],
        [2.28, 0.85, 0.02, 0.36, 'roll'],
        [2.42, 0.045, -0.02, 0.4, 'fall', 'klonk'],
        [2.66, 0.045, -0.12, 0.3, 'hop:0.12', 'klick'],
        [3.15, 0.045, -0.62, 0.55, 'roll'],
        [3.42, 0.045, -1.55, 0.78, 'roll'],
        [3.615, 0.045, -1.98, 0.36, 'roll', 'klonk'],
        [3.5, 0.045, -1.9, 0.4, 'roll'],
      ],
    },
  },
  // Großes Loft ab Level 5: Halle 12,6 × 6,7 m (Decke 2,4 m), dahinter drei Büros, links die Treppe nach oben.
  // Der Geheimgang steckt in einem Einbauschrank an der kurzen Wand rechts hinten.
  loft: {
    name: 'Loft', datei: 'zimmer_loft', skala: 1, H: 2.44,
    bounds: { x0: -7.2, x1: 7.88, z0: -2.7, z1: 7.12 },
    start: { x: 0.0, z: 2.9, yaw: 0.92 },
    licht: [[-2.5, 2.2, 0.5], [2, 2.2, 0.5], [6.5, 3.2, 0], [0, 2.2, 5.5], [-4.5, 2.2, 5.5], [3.8, 2.2, 5.5]],
    fenster: [7.5, -1, -2.8, 8.3, 6, 2.98], fensterGlas: true,
    tv: { x: -4.68, y: 1.505, z: -0.345, w: 2.0, h: 1.1, ry: Math.PI / 2 },
    teile: {
      schrank: { x: -4.72, z: -2.0, ry: Math.PI / 2 },
      kiste: { x: 0.9, z: 3.81, ry: Math.PI },
      tuer: { x: 7.905, z: 1.0, ry: -Math.PI / 2 },
      schluessel: { x: 7.905, z: 1.95, y: 1.5, ry: -Math.PI / 2 },
      besen: { x: 7.58, z: 2.7, kipp: [0.16, -0.16] },
    },
    geheim: {
      bild: { x: 2.0, y: 1.6, z: 3.81, ry: Math.PI, w: 1.8, h: 1.05 },
      bildAb: { x: 2.4, y: 0.5, z: 3.66, rx: -0.27 },                    // lehnt hinter dem Hocker an der Wand
      schalter: { x: 2.0, y: 1.85, z: 3.81, ry: Math.PI },
      luke: { x: 4.2, z: 2.9, farbe: '#a87a4f' },                         // unter der Galerie (Holzdecke 2,44 m)
      regal: { x: 6.75, z: 2.4, ry: Math.PI, tiefe: 0.58, einbau: true },
      zurueck: { x: 6.75, z: 1.3, yaw: 0 },
      pfad: [
        [4.2, 2.38, 2.9],
        [4.2, 0.05, 2.9, 0.7, 'fall', 'klonk'],
        [4.45, 0.05, 2.8, 0.36, 'hop:0.2', 'klonk'],
        [4.65, 0.05, 2.72, 0.26, 'hop:0.07', 'klick'],
        [5.7, 0.05, 2.35, 0.95, 'roll'],
        [6.62, 0.05, 2.06, 0.9, 'roll', 'klonk'],
        [6.5, 0.05, 2.0, 0.4, 'roll'],
      ],
    },
  },
};
/** Ab diesem Level gibt es das nächstgrößere Zimmer (das erste Paar, dessen Vorlage es schon gibt). */
const ZIMMER_STUFEN = [[5, 'loft'], [1, 'klein']];
function vorlageFuer(level = 1) {
  for (const [ab, id] of ZIMMER_STUFEN) if (level >= ab && VORLAGEN[id]) return id;
  return 'klein';
}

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
/** Teil an seinen Platz stellen: Rücken an der Wand bei (x, z), Blick nach ry. */
function platziere(obj, p) {
  obj.position.set(p.x, p.y ?? 0, p.z);
  obj.rotation.y = p.ry ?? 0;
  return obj;
}
const sichtbar = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const glatt = (s) => s * s * (3 - 2 * s);

/** Gemälde über dem Sofa: Much in der Abendsonne, Kirchturm, ein Besenflieger. */
/** Zweites Bild: Much bei Nacht – Mond, Sterne, Kirchturm und ein Besenflieger vor dem Mond. */
function malNacht(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0b1230'); sky.addColorStop(0.7, '#23306a'); sky.addColorStop(1, '#3b3f7a');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const r = rng(53);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,250,220,${0.35 + r() * 0.6})`; g.fillRect(r() * w, r() * h * 0.7, 2 + r() * 2, 2 + r() * 2); }
  const mx = w * 0.62, my = h * 0.34, mr = h * 0.17;
  g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e9d9a0'; for (const [dx, dy, rr] of [[-0.3, -0.2, 0.18], [0.25, 0.15, 0.14], [-0.05, 0.35, 0.1]]) { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#141a3a'; g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.8 - h * 0.05 * Math.sin(x / w * 5 + 1));
  g.lineTo(w, h); g.fill();
  for (let i = 0; i < 14; i++) {                     // Häuser mit erleuchteten Fenstern
    const x = r() * w, y = h * (0.86 + r() * 0.06), s = 16 + r() * 18;
    g.fillStyle = '#0d1228'; g.fillRect(x, y - s, s * 1.3, s);
    g.beginPath(); g.moveTo(x - 3, y - s); g.lineTo(x + s * 0.65, y - s * 1.6); g.lineTo(x + s * 1.3 + 3, y - s); g.fill();
    g.fillStyle = '#ffcf6a'; g.fillRect(x + s * 0.35, y - s * 0.65, s * 0.25, s * 0.25);
  }
  const kx = w * 0.27, ky = h * 0.9;                 // Kirchturm
  g.fillStyle = '#0d1228'; g.fillRect(kx - 18, ky - 260, 36, 260);
  g.beginPath(); g.moveTo(kx - 22, ky - 260); g.lineTo(kx, ky - 360); g.lineTo(kx + 22, ky - 260); g.fill();
  g.fillStyle = '#ffcf6a'; g.fillRect(kx - 6, ky - 220, 12, 20);
  g.fillStyle = '#0b0d1c';                           // Besenflieger vor dem Mond
  g.save(); g.translate(mx - mr * 0.1, my + mr * 0.15); g.rotate(-0.18);
  g.fillRect(-80, -3, 160, 6);
  g.beginPath(); g.moveTo(-80, -3); g.lineTo(-115, -16); g.lineTo(-115, 16); g.lineTo(-80, 3); g.fill();
  g.beginPath(); g.arc(4, -34, 12, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(-16, -22); g.lineTo(22, -26); g.lineTo(14, 4); g.lineTo(-10, 4); g.fill();
  g.restore();
  for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.04})`; g.fillRect(r() * w, r() * h, 6 + r() * 14, 2); }
}

function malBild(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#2c3e6b'); sky.addColorStop(0.55, '#c8667a'); sky.addColorStop(1, '#f6b65e');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff1c8'; g.beginPath(); g.arc(w * 0.72, h * 0.5, h * 0.09, 0, Math.PI * 2); g.fill();
  const r = rng(31);
  const huegel = (base, amp, col, seed) => {
    const rr = rng(seed); const a = [rr() * 6, rr() * 6];
    g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, base - amp * (0.5 + 0.35 * Math.sin(x / w * 7 + a[0]) + 0.15 * Math.sin(x / w * 19 + a[1])));
    g.lineTo(w, h); g.closePath(); g.fill();
  };
  huegel(h * 0.66, h * 0.12, '#6f5a7e', 2);
  huegel(h * 0.78, h * 0.1, '#3f5e4a', 4);
  for (let i = 0; i < 26; i++) {                    // Häuser mit roten Dächern
    const x = r() * w, y = h * (0.8 + r() * 0.1), s = 14 + r() * 16;
    g.fillStyle = r() < 0.5 ? '#efe3cf' : '#e0cfb2'; g.fillRect(x, y - s, s * 1.3, s);
    g.fillStyle = '#9c3b2a'; g.beginPath(); g.moveTo(x - 3, y - s); g.lineTo(x + s * 0.65, y - s * 1.6); g.lineTo(x + s * 1.3 + 3, y - s); g.fill();
    if (r() < 0.6) { g.fillStyle = '#ffd98a'; g.fillRect(x + s * 0.4, y - s * 0.6, s * 0.3, s * 0.3); }
  }
  const kx = w * 0.36, ky = h * 0.86;                // Kirchturm
  g.fillStyle = '#f1ece2'; g.fillRect(kx - 16, ky - 190, 32, 190);
  g.fillStyle = '#2f3f4a'; g.beginPath(); g.moveTo(kx - 20, ky - 190); g.lineTo(kx, ky - 280); g.lineTo(kx + 20, ky - 190); g.fill();
  g.fillStyle = '#e8dcc8'; g.fillRect(kx + 16, ky - 92, 90, 92);
  g.fillStyle = '#8e3526'; g.beginPath(); g.moveTo(kx + 12, ky - 92); g.lineTo(kx + 61, ky - 132); g.lineTo(kx + 110, ky - 92); g.fill();
  const bx = w * 0.6, by = h * 0.22;                 // Besenflieger
  g.strokeStyle = '#1b1b24'; g.lineWidth = 6; g.beginPath(); g.moveTo(bx - 60, by + 16); g.lineTo(bx + 60, by - 10); g.stroke();
  g.fillStyle = '#1b1b24'; g.beginPath(); g.arc(bx + 4, by - 22, 11, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(bx - 18, by - 10); g.lineTo(bx + 20, by - 18); g.lineTo(bx + 8, by + 18); g.fill();
  // Pinselstruktur
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(r() * w, r() * h, 6 + r() * 14, 2); }
}

export function createZimmer({ profile, canvas, renderer = null, audio = null, touch = false, isBlocked = () => false, onAction, onWhere, getBoard, onHinweis }) {
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
  const pos = new THREE.Vector3(0, EYE, 0);
  const ray = new THREE.Raycaster();
  const wand = new THREE.Raycaster();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), box3 = new THREE.Box3(), ursprung = new THREE.Vector3(), richtung = new THREE.Vector3();
  let yaw = 0, pitch = 0, active = false, where = 'zimmer';
  let room = null, garage = null, geheimraum = null;   // { scene, hotspots, pickables, solids, boxes, bounds, start }
  let target = null;                   // Gegenstand, auf den gezielt wird (Maus, sonst Bildmitte)
  let mouse = null;                    // Mausposition als NDC, null = Maus nicht über dem Bild
  let ptr = null;                      // laufendes Ziehen { id, x, y, sx, sy, moved }
  let board = null;                    // Fernseher mit dem „weißen Brett“ { g, c, tex }
  let parked = [];                     // Fahrzeuge in der Garage
  let garageKey = '';                  // eigene Fahrzeuge + Auswahl, bei Änderung Plätze neu einrichten
  let fitTimer = 0;
  let loader = null;
  let sperre = false;                  // Kettenreaktion läuft: nicht laufen, nichts benutzen
  let blickZiel = null;                // Vector3: Kamera dreht sich weich dorthin (Kettenreaktion)
  const laeufe = [];                   // laufende Bewegungen { t, dauer, fn(s), fertig }
  const cur = () => (where === 'garage' ? garage : where === 'geheim' ? geheimraum : room);
  const vorrat = new Map();            // vorgeladene Modelle: Datei → Promise<gltf>, noch nicht verbaut
  const ladeModell = (datei) => {
    const p = vorrat.get(datei);
    if (p) { vorrat.delete(datei); return p; }  // jedes geladene Modell wird nur einmal verbaut
    return (loader ??= getSharedGLTFLoader(renderer)).loadAsync(modellUrl(datei));
  };
  /**
   * Modell schon im Hintergrund laden und seine Texturen nach und nach (eine je Bild) auf die Grafikkarte bringen.
   * Betritt man den Raum danach, ist alles da: kein Warten auf den Download, kein Ruckler beim ersten Bild.
   */
  function vorladenDatei(datei) {
    if (vorrat.has(datei)) return;
    const p = (loader ??= getSharedGLTFLoader(renderer)).loadAsync(modellUrl(datei));
    vorrat.set(datei, p);
    p.then(async (gltf) => {
      const texs = new Set();
      gltf.scene.traverse((o) => {
        for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v?.isTexture) texs.add(v);
      });
      for (const t of texs) {
        renderer.initTexture(t);
        await new Promise((r) => setTimeout(r, 16));
      }
    }).catch(() => { /* Fehler meldet erst buildRoom (dort gibt es Ersatzwände) */ });
  }

  // ---------- Gegenstände zum Benutzen ----------
  function hotspot(c, id, icon, label, obj, mats = null) {
    const hs = { id, icon, label, obj, mats: mats || [] };
    if (!mats) obj.traverse((o) => { if (o.isMesh && o.material?.isMeshStandardMaterial && !hs.mats.includes(o.material)) hs.mats.push(o.material); });
    for (const m of hs.mats) m.userData.em0 = { c: m.emissive.clone(), i: m.emissiveIntensity };
    obj.traverse((o) => { if (o.isMesh) o.userData.hs = hs; });
    c.hotspots.push(hs);
    return hs;
  }
  /** Modellteile als Gegenstand: eigene Materialien, damit beim Zielen nur sie aufleuchten. */
  function modellHotspot(c, id, icon, label, meshes) {
    for (const m of meshes) m.material = m.material.clone();
    const hs = hotspot(c, id, icon, label, { traverse: (fn) => meshes.forEach((m) => m.traverse(fn)) });
    hs.sanft = true;                         // große Modellteile nur leicht aufleuchten lassen
    return hs;
  }
  /** Versteckte Gegenstände (Geheimnis) leuchten nicht auf und zeigen keinen Text, Klicken geht trotzdem. */
  const versteckt = (hs) => (typeof hs?.versteckt === 'function' ? hs.versteckt() : !!hs?.versteckt);
  function tint(hs, on) {
    if (on && versteckt(hs)) return;
    for (const m of hs?.mats || []) {
      const e = m.userData.em0;
      if (on) { m.emissive.set('#ffb000'); m.emissiveIntensity = hs.sanft ? 0.07 : 0.22; } else if (e) { m.emissive.copy(e.c); m.emissiveIntensity = e.i; }
    }
  }
  function setTarget(hs) {
    if (hs === target) return;
    tint(target, false);
    target = hs;
    tint(target, true);
  }
  /** Was man anklicken kann (alles Sichtbare) und woran man anstößt (alles außer noSolid). */
  function collectPickables(c) {
    c.pickables = [];
    c.solids = [];
    c.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.noPick) c.pickables.push(o);
      if (!o.userData.noSolid && !o.userData.noPick) c.solids.push(o);
    });
  }
  function pick(v) {
    const c = cur();
    if (!c) return null;
    ray.setFromCamera(v, camera);
    ray.far = 10;
    for (const hit of ray.intersectObjects(c.pickables, false)) {
      if (!sichtbar(hit.object)) continue;
      return hit.object.userData.hs || null;   // Wand oder Möbel ohne Funktion davor: nichts
    }
    return null;
  }
  function use(hs) {
    if (!hs || isBlocked() || sperre) return;
    if (hs.id === 'schluessel') { go('garage'); return; }
    if (hs.id === 'zimmertuer') { go('zimmer'); return; }
    if (hs.id === 'geheimgang') { go('geheim'); return; }
    if (hs.id === 'zurueck') { go('zimmer', 'geheim'); return; }
    if (hs.lokal) { hs.lokal(); return; }     // Bild, Schalter, Regal: regelt diese Datei
    onAction?.(hs.id);
  }
  const hinweis = (t) => onHinweis?.(t);

  // ---------- Geräusche (aus dem Audio-Kontext gebaut, keine Dateien) ----------
  let rauschBuf = null;
  function rauschen(ctx) {
    if (rauschBuf) return rauschBuf;
    rauschBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = rauschBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return rauschBuf;
  }
  function klang(art, laut = 1) {
    const ctx = audio?.ctx;
    if (!ctx || audio.muted) return;
    const t = ctx.currentTime, vol = (audio.volume ?? 0.85) * laut;
    const huelle = (g, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a * vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d); };
    const ton = (f, typ, a, d, f2) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = typ; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      huelle(g, a, d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.05);
    };
    const krach = (typ, f, a, d, q = 1) => {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = rauschen(ctx); fl.type = typ; fl.frequency.value = f; fl.Q.value = q;
      huelle(g, a, d);
      s.connect(fl).connect(g).connect(ctx.destination); s.start(t); s.stop(t + d + 0.05);
    };
    if (art === 'klack') { krach('bandpass', 2400, 0.5, 0.06, 2); ton(160, 'square', 0.12, 0.05); }
    else if (art === 'klonk') { ton(620, 'sine', 0.35, 0.4); ton(1580, 'sine', 0.12, 0.25); krach('bandpass', 900, 0.15, 0.05, 3); }
    else if (art === 'klick') { ton(980, 'sine', 0.16, 0.1); }
    else if (art === 'zisch') { krach('highpass', 2500, 0.18, 0.45); }
    else if (art === 'rumpeln') { krach('lowpass', 140, 0.9, 2.4, 0.7); ton(48, 'sawtooth', 0.08, 2.2, 38); }
    else if (art === 'tuer') { krach('lowpass', 500, 0.3, 0.5); ton(90, 'triangle', 0.15, 0.4, 70); }
  }
  // Rollen: Rauschen in einer Schleife, lauter je schneller die Kugel ist
  let roll = null;
  function rollKlang(tempo) {
    const ctx = audio?.ctx;
    if (!ctx || audio.muted) return;
    if (!roll && tempo > 0) {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = rauschen(ctx); s.loop = true; fl.type = 'lowpass'; fl.frequency.value = 380; g.gain.value = 0;
      s.connect(fl).connect(g).connect(ctx.destination); s.start();
      roll = { s, fl, g };
    }
    if (!roll) return;
    roll.g.gain.setTargetAtTime(Math.min(0.5, tempo * 0.28) * (audio.volume ?? 0.85), ctx.currentTime, 0.04);
    roll.fl.frequency.setTargetAtTime(250 + tempo * 220, ctx.currentTime, 0.05);
    if (tempo <= 0) { const r = roll; roll = null; r.s.stop(ctx.currentTime + 0.2); }
  }

  // ---------- Abläufe: Bewegungen über die Zeit ----------
  function bewege(dauer, fn, fertig) { laeufe.push({ t: 0, dauer, fn, fertig }); }
  function spaeter(sek, fn) { bewege(sek, () => {}, fn); }
  function laeufeTick(dt) {
    for (let i = laeufe.length - 1; i >= 0; i--) {
      const l = laeufe[i];
      l.t += dt;
      const s = Math.min(1, l.t / l.dauer);
      l.fn(s);
      if (s >= 1) { laeufe.splice(i, 1); l.fertig?.(); }
    }
  }

  // Spiegelungen und weiches Umgebungslicht aus einer Standard-Raumbeleuchtung (three/addons RoomEnvironment).
  // Einmal berechnet, alle Räume teilen es; Metall (Schrank, Rahmen, Fahrzeuge) glänzt dadurch echt.
  let envTex = null;
  function umgebung(sc, staerke = 0.45) {
    if (!renderer) return;
    if (!envTex) {
      const pm = new THREE.PMREMGenerator(renderer);
      const env = new RoomEnvironment();
      envTex = pm.fromScene(env, 0.04).texture;
      env.dispose();
      pm.dispose();
    }
    sc.environment = envTex;
    sc.environmentIntensity = staerke;
  }

  /** Eigene Wand von a nach b (Fläche zur Seite von innen), mit Durchgängen loch = [u0, u1, Höhe] ab a. */
  function baueWand(sc, { a, b, loch = null, farbe = '#e9dcc8' }, H, innen) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    let ry = Math.atan2(-dz, dx);
    // Vorderseite (lokal +z) muss zur Raummitte zeigen
    const nx = Math.sin(ry), nz = Math.cos(ry);
    if ((innen[0] - a[0]) * nx + (innen[1] - a[1]) * nz < 0) ry += Math.PI;
    const mat = std(farbe, { roughness: 0.92, side: THREE.DoubleSide });
    const ux = dx / len, uz = dz / len;
    const stueck = (u0, u1, y0, y1) => {
      const m = addPlane(sc, u1 - u0, y1 - y0, mat, a[0] + ux * (u0 + u1) / 2, (y0 + y1) / 2, a[1] + uz * (u0 + u1) / 2);
      m.rotation.y = ry;
    };
    if (!loch) stueck(0, len, 0, H);
    else { stueck(0, loch[0], 0, H); stueck(loch[1], len, 0, H); stueck(loch[0], loch[1], loch[2], H); }
    const leiste = std('#ffffff', { roughness: 0.6 });
    const sockel = (u0, u1) => {
      const m = addBox(sc, u1 - u0, 0.08, 0.02, leiste, a[0] + ux * (u0 + u1) / 2, 0.04, a[1] + uz * (u0 + u1) / 2);
      m.rotation.y = ry;
    };
    if (!loch) sockel(0, len); else { sockel(0, loch[0]); sockel(loch[1], len); }
  }

  // ---------- Zimmer ----------
  function buildRoom(vid) {
    const v = VORLAGEN[vid];
    const { x0, x1, z0, z1 } = v.bounds, H = v.H;
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#2a2622');
    const c = { vorlage: vid, scene: sc, hotspots: [], boxes: [], mixers: [], bounds: v.bounds, start: v.start, starts: {} };
    umgebung(sc, 0.5);
    sc.add(new THREE.HemisphereLight('#fff8ec', '#6b5a48', 1.15));
    for (const [x, y, z] of v.licht) { const l = new THREE.PointLight('#ffe9c4', 2.4, 12, 1.2); l.position.set(x, y, z); sc.add(l); }
    const sonne = new THREE.DirectionalLight('#fff1d6', 0.7);
    sonne.position.set(-6, 5, 2);
    sc.add(sonne);
    // Grundboden, bis das Modell da ist (liegt knapp darunter)
    const boden = addPlane(sc, x1 - x0, z1 - z0, std('#8a6a4c'), (x0 + x1) / 2, -0.004, (z0 + z1) / 2);
    boden.rotation.x = -Math.PI / 2;
    boden.userData.noSolid = true;
    const mitte = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (const w of v.waende || []) baueWand(sc, w, H, mitte);

    const t = v.teile;
    buildBoard(c, v.tv);
    buildChest(c, t.kiste);
    buildBroom(c, t.besen);
    buildCabinet(c, t.schrank);
    buildKeys(c, t.schluessel);
    buildDoor(c, t.tuer);
    for (const b of v.bilder || []) buildBild(sc, b);
    if (v.geheim) buildGeheimnis(c, v.geheim);
    collectPickables(c);

    ladeModell(v.datei).then((gltf) => {
      const m = gltf.scene;
      m.scale.setScalar(v.skala);
      m.updateMatrixWorld(true);
      const weg = (v.weg || []).map((k) => new THREE.Box3(new THREE.Vector3(k[0], k[1], k[2]), new THREE.Vector3(k[3], k[4], k[5])));
      const fk = v.fenster && new THREE.Box3(new THREE.Vector3(...v.fenster.slice(0, 3)), new THREE.Vector3(...v.fenster.slice(3)));
      const fenster = [], aus = [];
      m.traverse((o) => {
        if (!o.isMesh) return;
        for (const mat of [].concat(o.material)) mat.side = THREE.DoubleSide;   // auch von hinten treffen (Strahlen)
        box3.setFromObject(o);
        if (weg.some((k) => k.containsBox(box3))) { aus.push(o); return; }
        box3.getSize(v1); box3.getCenter(v2);
        if (fk && fk.containsPoint(v2) && Math.min(v1.x, v1.z) < 0.4 && (v.fensterGlas || !o.material.transparent)) fenster.push(o);
      });
      for (const o of aus) o.removeFromParent();
      sc.add(m);
      if (fenster.length) modellHotspot(c, 'fenster', '🪟', 'Fenster – hier wählst du, wo du in Much startest', fenster);
      boden.visible = false;
      collectPickables(c);
    }).catch((e) => {
      console.warn('[zimmer] Modell fehlt:', v.datei, e?.message || e);
      // Notfalls: schlichte Wände und Decke, damit das Zimmer benutzbar bleibt
      const wand = std('#e9dcc8', { roughness: 0.95, side: THREE.DoubleSide });
      addPlane(sc, x1 - x0, H, wand, mitte[0], H / 2, z0);
      addPlane(sc, x1 - x0, H, wand, mitte[0], H / 2, z1);
      addPlane(sc, z1 - z0, H, wand, x0, H / 2, mitte[1], Math.PI / 2);
      collectPickables(c);
    });
    return c;
  }

  /** Fernseher (oder weißes Brett): Events, Missionen und Aufträge. */
  function buildBoard(c, tv) {
    board = canvasTex(1024, 560, () => {});
    const grp = new THREE.Group();
    const mat = std('#ffffff', { map: board.tex, roughness: 0.25, emissive: '#ffffff', emissiveMap: board.tex, emissiveIntensity: 0.55 });
    addPlane(grp, tv.w, tv.h, mat, 0, 0, 0);
    grp.position.set(tv.x, tv.y, tv.z);
    grp.rotation.y = tv.ry ?? 0;
    c.scene.add(grp);
    hotspot(c, 'brett', '📺', 'Fernseher – Events, Missionen und Aufträge aussuchen', grp);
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
    const msg = b.vorhaben ? `📌 Vorhaben: ${b.vorhaben} – ab durch die Tür!` : '👉 Tippe auf den Fernseher und such dir etwas aus.';
    g.fillText(fitText(g, msg, W - 80), 40, H - 116);
    g.fillStyle = '#7a8590'; g.font = `600 24px ${HAND}`;
    g.fillText(fitText(g, '⚔️ Neu: Deathmatch im Kistenfeld – Fernseher antippen, Reiter „Deathmatch“', W - 80), 40, H - 62);
    board.tex.needsUpdate = true;
  }

  // Die Teile unten sind um ihren eigenen Platz gebaut: Rücken bei z = 0, Vorderseite nach +z, Mitte bei x = 0.
  function buildChest(c, p) {
    const grp = new THREE.Group();
    const wood = std('#8b5a2b', { roughness: 0.75 }), band = std('#3b3b3b', { roughness: 0.4, metalness: 0.6 });
    const cz = 0.36, bw = 1.1, bh = 0.45, bd = 0.62;
    addBox(grp, bw, bh, bd, wood, 0, bh / 2, cz);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(bd / 2, bd / 2, bw, 18, 1, false, 0, Math.PI), wood);
    lid.rotation.z = Math.PI / 2;
    lid.position.set(0, bh, cz);
    grp.add(lid);
    for (const dx of [-0.36, 0.36]) {
      addBox(grp, 0.06, bh + 0.01, bd + 0.01, band, dx, bh / 2, cz);
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(bd / 2 + 0.006, bd / 2 + 0.006, 0.06, 18, 1, false, 0, Math.PI), band);
      b2.rotation.z = Math.PI / 2; b2.position.set(dx, bh, cz); grp.add(b2);
    }
    addBox(grp, 0.12, 0.14, 0.03, std('#d9a933', { roughness: 0.3, metalness: 0.8 }), 0, bh - 0.02, cz + bd / 2 + 0.01);
    c.scene.add(platziere(grp, p));
    hotspot(c, 'kiste', '📦', 'Kiste – was du schon gesammelt hast', grp);
  }

  function buildBroom(c, p) {
    const grp = new THREE.Group();
    const stiel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.45, 10), std('#8b5a2b', { roughness: 0.6 }));
    stiel.position.y = 0.38 + 0.725;
    const reisig = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.17, 0.42, 14), std('#d6b25e', { roughness: 1 }));
    reisig.position.y = 0.21;
    const bund = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.06, 14), std('#5a3a1a'));
    bund.position.y = 0.38;
    grp.add(stiel, reisig, bund);
    grp.position.set(p.x, 0, p.z);
    grp.rotation.set(p.kipp[0], 0, p.kipp[1]);         // lehnt oben in der Ecke
    c.scene.add(grp);
    hotspot(c, 'besen', '🧹', 'Besen – auf dem Besen losfliegen', grp);
  }

  function buildCabinet(c, p) {
    const grp = new THREE.Group();
    const wood = std('#3b2a1e', { roughness: 0.6 }), felt = std('#24432f', { roughness: 1 });
    const cw = 1.3, ch = 2.0, cd = 0.5;
    addBox(grp, cw, 0.06, cd, wood, 0, ch, cd / 2);                       // Deckel
    addBox(grp, cw, 0.1, cd, wood, 0, 0.05, cd / 2);                      // Sockel
    addBox(grp, 0.05, ch, cd, wood, -cw / 2 + 0.025, ch / 2, cd / 2);
    addBox(grp, 0.05, ch, cd, wood, cw / 2 - 0.025, ch / 2, cd / 2);
    addBox(grp, cw, ch, 0.03, felt, 0, ch / 2, 0.02);                     // Rückwand innen
    addBox(grp, cw - 0.1, 0.03, cd - 0.05, wood, 0, 0.5, cd / 2);         // Boden für die Kisten
    const metal = std('#2b2f35', { roughness: 0.35, metalness: 0.7 }), schaft = std('#6b4423', { roughness: 0.6 });
    for (const dx of [-0.38, 0, 0.38]) {                                  // drei Gewehre stehend
      addBox(grp, 0.12, 0.32, 0.06, schaft, dx, 0.72, 0.14);
      addBox(grp, 0.07, 0.42, 0.05, metal, dx, 1.08, 0.14);
      addBox(grp, 0.025, 0.42, 0.025, metal, dx, 1.5, 0.14);
    }
    addBox(grp, 0.5, 0.16, 0.3, std('#4d5a3a', { roughness: 0.7 }), 0, 0.6, 0.27);   // Munitionskiste
    const glass = new THREE.MeshStandardMaterial({ color: '#a9cfe0', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false });
    const door = addBox(grp, cw - 0.1, ch - 0.16, 0.02, glass, 0, ch / 2 + 0.03, cd - 0.01);
    door.renderOrder = 2;
    addBox(grp, 0.03, 0.22, 0.03, std('#d9a933', { roughness: 0.3, metalness: 0.8 }), cw / 2 - 0.14, 1.1, cd + 0.01);
    c.scene.add(platziere(grp, p));
    hotspot(c, 'schrank', '🗄️', 'Waffenschrank – Waffen ansehen und ausrüsten', grp);
  }

  function buildKeys(c, p) {
    const grp = new THREE.Group();
    addBox(grp, 0.46, 0.26, 0.03, std('#8a5a32', { roughness: 0.7 }), 0, 0, 0.015);
    addPlane(grp, 0.4, 0.08, std('#ffffff', { map: sign('🔑 GARAGE', { bg: '#8a5a32', fg: '#ffe7a0' }), roughness: 0.8 }), 0, 0.07, 0.032);
    const gold = std('#e0b23c', { roughness: 0.3, metalness: 0.85 });
    for (const dx of [-0.1, 0.1]) {
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), std('#444', { metalness: 0.7, roughness: 0.4 }));
      hook.rotation.x = Math.PI / 2; hook.position.set(dx, -0.03, 0.04); grp.add(hook);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 16), gold);
      ring.position.set(dx, -0.06, 0.06); grp.add(ring);
      addBox(grp, 0.018, 0.075, 0.012, gold, dx, -0.12, 0.06);
    }
    c.scene.add(platziere(grp, p));
    hotspot(c, 'schluessel', '🔑', 'Garagenschlüssel – ab in die Garage zu deinen Fahrzeugen', grp);
  }

  function buildDoor(c, p) {
    const grp = new THREE.Group();
    const dw = 1.0, dh = 2.1;
    const holz = std('#7a4a2a', { roughness: 0.55 }), rahmen = std('#f6f3ec', { roughness: 0.5 });
    addBox(grp, dw, dh, 0.05, holz, 0, dh / 2, 0.04);
    for (const [yy, hh] of [[1.45, 0.75], [0.55, 0.75]]) addBox(grp, dw - 0.3, hh, 0.02, std('#6a3f22', { roughness: 0.6 }), 0, yy, 0.075);
    addBox(grp, dw + 0.16, 0.08, 0.06, rahmen, 0, dh + 0.04, 0.03);
    addBox(grp, 0.08, dh, 0.06, rahmen, -dw / 2 - 0.04, dh / 2, 0.03);
    addBox(grp, 0.08, dh, 0.06, rahmen, dw / 2 + 0.04, dh / 2, 0.03);
    const messing = std('#d9a933', { roughness: 0.3, metalness: 0.85 });
    addBox(grp, 0.14, 0.03, 0.06, messing, -dw / 2 + 0.16, 1.02, 0.09);
    addPlane(grp, 0.8, 0.2, std('#ffffff', { map: sign('🚪 RAUS NACH MUCH'), roughness: 0.8 }), 0, dh + 0.28, 0.01);
    c.scene.add(platziere(grp, p));
    hotspot(c, 'tuer', '🚪', 'Tür – zu Fuß raus nach Much', grp);
  }

  // ---------- Das Geheimnis: Bild → Schalter → Kugel → Regal → Geheimgang ----------
  function geheimLesen() {
    try { return { bild: false, offen: false, ...JSON.parse(localStorage.getItem(GEHEIM_KEY) || '{}') }; } catch { return { bild: false, offen: false }; }
  }
  function geheimSchreiben(st) { try { localStorage.setItem(GEHEIM_KEY, JSON.stringify(st)); } catch { /* egal */ } }

  function buildBookshelf() {
    const grp = new THREE.Group();
    const holz = std('#5b3b24', { roughness: 0.65 });
    const bw = 0.95, bh = 2.1, bd = 0.3;
    addBox(grp, 0.03, bh, bd, holz, -bw / 2 + 0.015, bh / 2, bd / 2);
    addBox(grp, 0.03, bh, bd, holz, bw / 2 - 0.015, bh / 2, bd / 2);
    addBox(grp, bw, 0.03, bd, holz, 0, bh - 0.015, bd / 2);
    addBox(grp, bw, 0.1, bd, holz, 0, 0.05, bd / 2);
    addBox(grp, bw, bh, 0.015, std('#4a2f1c', { roughness: 0.8 }), 0, bh / 2, 0.008);
    const r = rng(77);
    const farben = ['#8e2b2b', '#2b4f8e', '#2f6b3a', '#c49a3a', '#5a3a6e', '#d6d0c2', '#1f2a33', '#b5562b'];
    const boeden = [0.1, 0.5, 0.9, 1.3, 1.7];
    boeden.forEach((y, i) => {
      if (i) addBox(grp, bw - 0.06, 0.025, bd - 0.02, holz, 0, y, bd / 2);
      let x = -bw / 2 + 0.05;
      while (x < bw / 2 - 0.08) {
        const dicke = 0.025 + r() * 0.035, hoch = 0.2 + r() * 0.12, tief = 0.16 + r() * 0.06;
        if (r() < 0.12) { x += 0.05 + r() * 0.08; continue; }          // Lücke
        addBox(grp, dicke, hoch, tief, std(farben[Math.floor(r() * farben.length)], { roughness: 0.8 }), x + dicke / 2, y + 0.0125 + hoch / 2, 0.03 + tief / 2);
        x += dicke + 0.004;
      }
    });
    const globus = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), std('#3a78b5', { roughness: 0.5 }));
    globus.position.set(0.22, bh + 0.15, 0.15);
    grp.add(globus);
    addBox(grp, 0.08, 0.05, 0.08, std('#c9a046', { metalness: 0.8, roughness: 0.3 }), 0.22, bh + 0.025, 0.15);
    return grp;
  }

  /** Gerahmtes eigenes Bild an der Wand (Rückseite bei z = 0 im eigenen Rahmen, Bild nach +z). */
  function buildBild(sc, b) {
    const grp = new THREE.Group();
    const px = 1024, py = Math.round(px * (b.h - 0.12) / (b.w - 0.12));
    addPlane(grp, b.w - 0.12, b.h - 0.12, std('#ffffff', { map: canvasTex(px, py, b.motiv === 'nacht' ? malNacht : malBild).tex, roughness: 0.7 }), 0, 0, 0.026);
    const gold = std('#b8913f', { roughness: 0.35, metalness: 0.75 }), fr = 0.06;
    addBox(grp, b.w, fr, 0.04, gold, 0, b.h / 2 - fr / 2, 0.02);
    addBox(grp, b.w, fr, 0.04, gold, 0, -b.h / 2 + fr / 2, 0.02);
    addBox(grp, fr, b.h, 0.04, gold, -b.w / 2 + fr / 2, 0, 0.02);
    addBox(grp, fr, b.h, 0.04, gold, b.w / 2 - fr / 2, 0, 0.02);
    sc.add(platziere(grp, { x: b.x, y: b.y, z: b.z, ry: b.ry ?? 0 }));
  }

  function buildGeheimnis(c, g) {
    const st = geheimLesen();
    const sc = c.scene;
    // Schalter hinter dem Bild: Stahlplatte mit gelb-schwarzem Rand und rotem Hebel (oben = aus, unten = an)
    const sch = platziere(new THREE.Group(), g.schalter);
    const warn = canvasTex(128, 160, (gg, w, h) => {
      gg.fillStyle = '#111'; gg.fillRect(0, 0, w, h);
      gg.save(); gg.beginPath(); gg.rect(0, 0, w, h); gg.rect(12, 12, w - 24, h - 24); gg.clip('evenodd');
      for (let i = -h; i < w + h; i += 24) { gg.fillStyle = '#f2c230'; gg.beginPath(); gg.moveTo(i, 0); gg.lineTo(i + 12, 0); gg.lineTo(i + 12 - h, h); gg.lineTo(i - h, h); gg.fill(); }
      gg.restore();
    }).tex;
    addPlane(sch, 0.36, 0.45, std('#ffffff', { map: warn, roughness: 0.6 }), 0, 0, 0.004);
    addBox(sch, 0.27, 0.36, 0.012, std('#6b737c', { roughness: 0.35, metalness: 0.8 }), 0, 0, 0.01);
    addBox(sch, 0.08, 0.08, 0.02, std('#2b2f35', { metalness: 0.7, roughness: 0.4 }), 0, 0, 0.022);
    const hebel = new THREE.Group();
    hebel.position.set(0, 0, 0.03);
    const stange = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.13, 10), std('#c9ced4', { metalness: 0.9, roughness: 0.25 }));
    stange.position.y = 0.065;
    const knauf = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), std('#d1231b', { roughness: 0.3 }));
    knauf.position.y = 0.13;
    hebel.add(stange, knauf);
    sch.add(hebel);
    sc.add(sch);
    hebel.rotation.x = st.offen ? Math.PI : 0;

    // Bild davor: Rahmen + Gemälde, hängt gerade wie jedes andere Bild
    const bild = new THREE.Group();
    const gem = canvasTex(1024, 584, malBild).tex;
    addPlane(bild, g.bild.w - 0.12, g.bild.h - 0.12, std('#ffffff', { map: gem, roughness: 0.7 }), 0, 0, 0.026);
    const gold = std('#b8913f', { roughness: 0.35, metalness: 0.75 });
    const fr = 0.07;
    addBox(bild, g.bild.w, fr, 0.04, gold, 0, g.bild.h / 2 - fr / 2, 0.02);
    addBox(bild, g.bild.w, fr, 0.04, gold, 0, -g.bild.h / 2 + fr / 2, 0.02);
    addBox(bild, fr, g.bild.h, 0.04, gold, -g.bild.w / 2 + fr / 2, 0, 0.02);
    addBox(bild, fr, g.bild.h, 0.04, gold, g.bild.w / 2 - fr / 2, 0, 0.02);
    addBox(bild, g.bild.w - 0.1, g.bild.h - 0.1, 0.01, std('#3a2f24'), 0, 0, 0.006);   // Rückseite
    sc.add(bild);
    // Lagen: hängend (Rückseite 6 cm vor der Wand, damit der Hebel dahinter Platz hat) und abgestellt
    const qH = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, g.bild.ry, 0, 'YXZ'));
    const pH = new THREE.Vector3(g.bild.x, g.bild.y, g.bild.z).add(new THREE.Vector3(0, 0, 0.06).applyQuaternion(qH));
    const qA = new THREE.Quaternion().setFromEuler(new THREE.Euler(g.bildAb.rx, g.bild.ry, 0, 'YXZ'));
    const pA = new THREE.Vector3(g.bildAb.x, g.bildAb.y, g.bildAb.z);
    const pM = pH.clone().lerp(pA, 0.5).add(new THREE.Vector3(0, 0.15, 0)).add(new THREE.Vector3(0, 0, 0.5).applyQuaternion(qH));
    const bildLage = (ab) => { bild.position.copy(ab ? pA : pH); bild.quaternion.copy(ab ? qA : qH); };
    bildLage(st.bild);
    const bildHs = hotspot(c, 'bild', '🖼️', '', bild);
    bildHs.versteckt = () => !st.bild;                 // hängend: ein ganz normales Bild
    const bildText = () => { bildHs.label = st.bild ? 'Bild – wieder aufhängen' : 'Bild'; };
    bildText();
    bildHs.lokal = () => {
      sperre = true;
      const von = { p: bild.position.clone(), q: bild.quaternion.clone() };
      const ziel = st.bild ? { p: pH, q: qH } : { p: pA, q: qA };
      klang('klick', 0.6);
      bewege(1.1, (s) => {
        const e = glatt(s);
        // über einen Punkt vor der Wand: erst abheben, dann absetzen
        const a = von.p.clone().lerp(pM, Math.min(1, e * 2)), b = pM.clone().lerp(ziel.p, Math.max(0, e * 2 - 1));
        bild.position.copy(e < 0.5 ? a : b);
        bild.quaternion.slerpQuaternions(von.q, ziel.q, e);
      }, () => {
        st.bild = !st.bild; geheimSchreiben(st); bildText(); sperre = false;
      });
    };

    // Luke in der Decke, Kugel
    const H = VORLAGEN[c.vorlage].H;
    const luke = new THREE.Group();
    luke.position.set(g.luke.x, H - 0.003, g.luke.z);
    const loch = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ color: '#050505' }));
    loch.rotation.x = Math.PI / 2;
    luke.add(loch);
    const klappeDreh = new THREE.Group();
    klappeDreh.position.x = -0.15;
    const klappe = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), std(g.luke.farbe || '#d8d6d0', { side: THREE.DoubleSide }));
    klappe.rotation.x = Math.PI / 2;
    klappe.position.set(0.15, -0.004, 0);
    klappeDreh.add(klappe);
    luke.add(klappeDreh);
    luke.visible = false;
    luke.traverse((o) => { o.userData.noSolid = true; });
    sc.add(luke);
    const KR = 0.045;
    const kugel = new THREE.Mesh(new THREE.SphereGeometry(KR, 20, 14), std('#dfe3e8', { metalness: 1, roughness: 0.12 }));
    kugel.userData.noSolid = true;
    kugel.userData.noPick = true;
    sc.add(kugel);
    const pfad = g.pfad.map(([x, y, z, t = 0, art = '', ton = '']) => ({ p: new THREE.Vector3(x, y, z), t, art, ton }));
    const ende = pfad[pfad.length - 1].p;
    kugel.position.copy(ende);
    kugel.visible = st.offen;

    // Bücherregal vor dem Geheimgang (gleitet zur Seite), dahinter der Gang mit rotem Licht
    const regalOrt = platziere(new THREE.Group(), g.regal);
    const regal = buildBookshelf();
    regalOrt.add(regal);
    sc.add(regalOrt);
    const ZU = 0, AUF = 0.97;
    regal.position.x = st.offen ? AUF : ZU;
    const regalHs = hotspot(c, 'regal', '📚', 'Bücherregal – ziemlich schwer', regal);
    regalHs.versteckt = () => !st.offen;              // zu: ein ganz normales Regal
    regalHs.lokal = () => { if (st.offen) hinweis('📚 Das Regal ist zur Seite gerutscht – dahinter geht es weiter.'); };
    const gang = new THREE.Group();
    const gw = 0.95, gt = g.regal.tiefe ?? 1.8, gh = 2.15;
    const beton = std('#3b3f45', { roughness: 0.95 }), dunkel = std('#202328', { roughness: 0.9 });
    const gb = addPlane(gang, gw, gt, dunkel, 0, 0.002, -gt / 2); gb.rotation.x = -Math.PI / 2;
    const gd = addPlane(gang, gw, gt, beton, 0, gh, -gt / 2); gd.rotation.x = Math.PI / 2;
    addPlane(gang, gt, gh, beton, -gw / 2, gh / 2, -gt / 2, Math.PI / 2);
    addPlane(gang, gt, gh, beton, gw / 2, gh / 2, -gt / 2, -Math.PI / 2);
    const tuerG = new THREE.Group();
    addBox(tuerG, 0.8, 2.0, 0.06, std('#596169', { metalness: 0.7, roughness: 0.35 }), 0, 1.0, -gt + 0.03);
    for (const y of [0.5, 1.0, 1.5]) addBox(tuerG, 0.7, 0.03, 0.02, std('#3d444b', { metalness: 0.6, roughness: 0.4 }), 0, y, -gt + 0.07);
    addPlane(tuerG, 0.7, 0.16, std('#ffffff', { map: sign('GEHEIMRAUM', { bg: '#3a0d0d', fg: '#ff5b4a' }), emissive: '#ff3020', emissiveIntensity: 0.25 }), 0, 1.75, -gt + 0.065);
    const lampe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff2a1a' }));
    lampe.position.set(0, 2.05, -gt + 0.08);
    tuerG.add(lampe);
    gang.add(tuerG);
    const rot = new THREE.PointLight('#ff3322', 0, 3.2, 1.6);
    rot.position.set(0, 1.8, -gt * 0.6);
    gang.add(rot);
    regalOrt.add(gang);
    if (g.regal.einbau) {
      // Einbauschrank vor der Wand: Seitenwände bis hinter das Regal, oben eine Blende bis zur Decke
      const weiss = std('#f1f0ec', { roughness: 0.85 });
      const hoch = VORLAGEN[c.vorlage].H;
      for (const x of [-0.53, 0.53]) addBox(regalOrt, 0.06, hoch, gt, weiss, x, hoch / 2, -gt / 2);
      addBox(regalOrt, 1.12, hoch - gh, gt, weiss, 0, (gh + hoch) / 2, -gt / 2);
      addBox(regalOrt, 1.12, 0.06, 0.02, std('#d9d6cf', { roughness: 0.7 }), 0, gh + 0.03, 0.005);
    }
    const gangHs = hotspot(c, 'geheimgang', '🕵️', 'Geheimgang – rein in den Geheimraum', gang);
    gang.visible = st.offen;
    rot.intensity = st.offen ? 3 : 0;
    c.starts.geheim = g.zurueck;

    // Schalter: Kettenreaktion starten oder den Gang wieder schließen
    const schHs = hotspot(c, 'schalter', '🔴', '', sch);
    const schText = () => { schHs.label = st.offen ? 'Schalter – Geheimgang wieder schließen' : 'Schalter – was passiert wohl, wenn ich den umlege?'; };
    schText();
    schHs.lokal = () => {
      if (!st.bild) return;                                  // hinter dem Bild: noch nicht zu sehen
      sperre = true;
      klang('klack');
      const von = hebel.rotation.x, nach = st.offen ? 0 : Math.PI;
      bewege(0.35, (s) => { hebel.rotation.x = von + (nach - von) * glatt(s); });
      if (st.offen) {                                        // zumachen: Regal gleitet zurück
        spaeter(0.4, () => {
          klang('rumpeln');
          bewege(2.2, (s) => { regal.position.x = AUF + (ZU - AUF) * glatt(s); rot.intensity = 3 * (1 - s); }, () => {
            gang.visible = false; kugel.visible = false;
            st.offen = false; geheimSchreiben(st); schText(); sperre = false;
          });
        });
        return;
      }
      // aufmachen: Luke auf, Kugel fällt, hüpft, rollt, stößt ans Regal, Regal gleitet zur Seite
      kettenreaktion();
    };

    function kettenreaktion() {
      if (!geheimraum) vorladenDatei('geheimraum');          // die Kettenreaktion dauert: Geheimraum schon laden
      const lukeP = new THREE.Vector3(g.luke.x, H, g.luke.z);
      spaeter(0.45, () => {
        blickZiel = lukeP.clone();
        luke.visible = true; klappeDreh.rotation.z = 0;
        klang('zisch');
        bewege(0.45, (s) => { klappeDreh.rotation.z = -1.9 * glatt(s); });
      });
      const dauer = pfad.reduce((a, p) => a + p.t, 0);
      spaeter(1.15, () => {
        kugel.visible = true;
        kugel.position.copy(pfad[0].p);
        blickZiel = kugel.position;
        let seg = 0;
        const vor = new THREE.Vector3(), achse = new THREE.Vector3(), q = new THREE.Quaternion(), oben = new THREE.Vector3(0, 1, 0);
        bewege(dauer, (s) => {
          let t = s * dauer;
          let i = 1;
          for (; i < pfad.length - 1 && t > pfad[i].t; i++) t -= pfad[i].t;
          if (i !== seg) { seg = i; if (pfad[i].ton) klang(pfad[i].ton, 0.8); }
          const a = pfad[i - 1], b = pfad[i];
          const u = Math.min(1, t / b.t);
          vor.copy(kugel.position);
          kugel.position.lerpVectors(a.p, b.p, u);
          if (b.art === 'fall') kugel.position.y = a.p.y + (b.p.y - a.p.y) * u * u;
          else if (b.art.startsWith('hop')) kugel.position.y = a.p.y + (b.p.y - a.p.y) * u + Number(b.art.slice(4)) * 4 * u * (1 - u);
          // rollen: Drehung passend zum Weg
          vor.subVectors(kugel.position, vor); vor.y = 0;
          const weg = vor.length();
          if (weg > 1e-5) { achse.crossVectors(oben, vor).normalize(); q.setFromAxisAngle(achse, weg / KR); kugel.quaternion.premultiply(q); }
          rollKlang(b.art === 'roll' && u < 1 ? a.p.distanceTo(b.p) / b.t : 0);
        }, () => {
          rollKlang(0);
          spaeter(0.35, () => {
            blickZiel = new THREE.Vector3(g.regal.x, 1.1, g.regal.z);
            // Regal wackelt, dann gleitet es zur Seite
            klang('rumpeln');
            bewege(0.5, (s) => { regal.position.x = Math.sin(s * 40) * 0.012 * (1 - s); });
            spaeter(0.6, () => {
              gang.visible = true;
              bewege(2.4, (s) => { regal.position.x = ZU + (AUF - ZU) * glatt(s); rot.intensity = 3 * s; }, () => {
                st.offen = true; geheimSchreiben(st); schText();
                spaeter(0.6, () => {
                  sperre = false; blickZiel = null;
                  hinweis('🕵️ Ein Geheimgang! Klick auf die Tür dahinter.');
                });
              });
            });
          });
        });
        // Klappe wieder zu, Luke weg
        spaeter(1.2, () => bewege(0.4, (s) => { klappeDreh.rotation.z = -1.9 * (1 - glatt(s)); }, () => { luke.visible = false; }));
      });
    }
    void gangHs;
  }

  // ---------- Geheimraum: Kontrollraum mit Drohnen und geheimen Waffen ----------
  function buildGeheimraum() {
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#0b0d10');
    const c = { scene: sc, hotspots: [], boxes: [], mixers: [], drohnen: [], bounds: { x0: -2.5, x1: 2.5, z0: -3.5, z1: 1.5 }, start: { x: -1.7, z: -2.3, yaw: -Math.PI / 2 }, starts: {} };
    umgebung(sc, 0.35);
    sc.add(new THREE.HemisphereLight('#cfd8ff', '#2a1a1a', 0.75));
    const weiss = new THREE.PointLight('#f2f4ff', 2.2, 9, 1.3); weiss.position.set(0.4, 2.4, -0.8); sc.add(weiss);
    const rotL = new THREE.PointLight('#ff3a2a', 1.6, 6, 1.4); rotL.position.set(-1.8, 2.3, 0.6); sc.add(rotL);
    const blau = new THREE.PointLight('#3aa0ff', 1.4, 5, 1.4); blau.position.set(-0.7, 2.2, -3.0); sc.add(blau);
    const H = 2.66;
    // Wände, die dem Modell fehlen (links und hinten), Decke
    const platten = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#5d636a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#3c4147'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#7b828a'; for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
    }).tex;
    platten.wrapS = platten.wrapT = THREE.RepeatWrapping;
    platten.repeat.set(5, 2.6);
    const wm = std('#ffffff', { map: platten, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
    for (const [z0, z1, y0, y1] of [[-3.5, -2.95, 0, H], [-2.05, 1.5, 0, H], [-2.95, -2.05, 2.15, H]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), wm);
      m.position.set(-2.5, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.y = Math.PI / 2;
      sc.add(m);
    }
    addPlane(sc, 5, H, wm, 0, H / 2, -3.5, 0);
    const decke = addPlane(sc, 5, 5, std('#2a2e33', { roughness: 0.9, side: THREE.DoubleSide }), 0, H, -1);
    decke.rotation.x = Math.PI / 2;
    for (const x of [-1.4, 0.6]) { const l = addBox(sc, 1.2, 0.04, 0.12, std('#ffffff', { emissive: '#dfe9ff', emissiveIntensity: 1.2 }), x, H - 0.03, -1.2); l.userData.noSolid = true; }

    // Gang zurück (hinter dem Durchgang in der linken Wand)
    const zur = platziere(new THREE.Group(), { x: -2.5, z: -2.5, ry: Math.PI / 2 });
    const dunkel = std('#202328', { roughness: 0.9 });
    const gb = addPlane(zur, 0.9, 1.2, dunkel, 0, 0.002, -0.6); gb.rotation.x = -Math.PI / 2;
    addPlane(zur, 1.2, 2.15, dunkel, -0.45, 1.075, -0.6, Math.PI / 2);
    addPlane(zur, 1.2, 2.15, dunkel, 0.45, 1.075, -0.6, -Math.PI / 2);
    addPlane(zur, 0.9, 2.15, std('#3b2a1e'), 0, 1.075, -1.2);
    const gd = addPlane(zur, 0.9, 1.2, dunkel, 0, 2.15, -0.6); gd.rotation.x = Math.PI / 2;
    const rahmen = std('#8a9098', { metalness: 0.8, roughness: 0.3 });
    addBox(zur, 0.06, 2.15, 0.08, rahmen, -0.48, 1.075, 0.02);
    addBox(zur, 0.06, 2.15, 0.08, rahmen, 0.48, 1.075, 0.02);
    addBox(zur, 1.02, 0.06, 0.08, rahmen, 0, 2.18, 0.02);
    addPlane(zur, 0.8, 0.2, std('#ffffff', { map: sign('🏠 ZIMMER', { bg: '#12301f', fg: '#7dffb0' }), emissive: '#3aff8a', emissiveIntensity: 0.2 }), 0, 2.4, 0.02);
    sc.add(zur);
    hotspot(c, 'zurueck', '🏠', 'Geheimgang – zurück in dein Zimmer', zur);

    // Schrank mit den geheimen Waffen (linke Wand)
    const schrank = platziere(new THREE.Group(), { x: -2.5, z: -1.05, ry: Math.PI / 2 });
    const stahl = std('#3a4048', { metalness: 0.75, roughness: 0.35 }), innen = std('#14181d', { roughness: 0.8 });
    const sw = 1.1, sh = 2.0, sd = 0.45;
    addBox(schrank, sw, sh, 0.03, innen, 0, sh / 2, 0.015);
    addBox(schrank, 0.04, sh, sd, stahl, -sw / 2 + 0.02, sh / 2, sd / 2);
    addBox(schrank, 0.04, sh, sd, stahl, sw / 2 - 0.02, sh / 2, sd / 2);
    addBox(schrank, sw, 0.05, sd, stahl, 0, sh - 0.025, sd / 2);
    addBox(schrank, sw, 0.12, sd, stahl, 0, 0.06, sd / 2);
    const leuchte = std('#ffffff', { emissive: '#36e0ff', emissiveIntensity: 1.6 });
    addBox(schrank, sw - 0.1, 0.02, 0.02, leuchte, 0, sh - 0.07, sd - 0.05);
    const waffe = (y, farbe, lang) => {
      const w = new THREE.Group();
      const koerper = std('#4a525c', { metalness: 0.7, roughness: 0.3 }), glimm = std(farbe, { emissive: farbe, emissiveIntensity: 1.6 });
      addBox(w, lang * 0.55, 0.12, 0.07, koerper, 0, 0, 0);                              // Gehäuse
      addBox(w, lang * 0.42, 0.04, 0.075, glimm, lang * 0.02, 0.02, 0);                  // leuchtender Kern
      addBox(w, 0.07, 0.16, 0.05, koerper, -lang * 0.12, -0.12, 0);                      // Griff
      addBox(w, 0.06, 0.13, 0.045, glimm, lang * 0.08, -0.11, 0);                        // Energiezelle
      addBox(w, lang * 0.24, 0.1, 0.05, std('#2b3036', { metalness: 0.5 }), -lang * 0.38, -0.02, 0);   // Schaft
      addBox(w, lang * 0.2, 0.05, 0.05, std('#1b1f24', { metalness: 0.6 }), 0, 0.09, 0);   // Zielfernrohr
      const lauf = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, lang * 0.32, 12), std('#b8c0ca', { metalness: 0.9, roughness: 0.2 }));
      lauf.rotation.z = Math.PI / 2; lauf.position.set(lang * 0.43, 0.01, 0); w.add(lauf);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 16), glimm);
      ring.rotation.y = Math.PI / 2; ring.position.set(lang * 0.5, 0.01, 0); w.add(ring);
      w.position.set(0, y, 0.2);
      schrank.add(w);
    };
    waffe(1.5, '#36e0ff', 0.9); waffe(1.02, '#ff3a8a', 0.82); waffe(0.55, '#9dff3a', 0.98);
    const innenLicht = new THREE.PointLight('#8fe8ff', 1.2, 1.6, 1.5);
    innenLicht.position.set(0, 1.3, 0.3);
    schrank.add(innenLicht);
    const glas = new THREE.MeshStandardMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.3, depthWrite: false });
    const gl = addBox(schrank, sw - 0.06, sh - 0.2, 0.015, glas, 0, sh / 2, sd - 0.01);
    gl.renderOrder = 2;
    addPlane(schrank, 0.9, 0.16, std('#ffffff', { map: sign('GEHEIME WAFFEN', { w: 1024, h: 160, bg: '#0b1d26', fg: '#36e0ff', font: '800 84px system-ui, sans-serif' }), emissive: '#36e0ff', emissiveIntensity: 0.25 }), 0, sh + 0.14, 0.03);
    sc.add(schrank);
    hotspot(c, 'geheimwaffen', '🎯', 'Geheime Waffen – Waffenkammer 2', schrank);

    // Drohnentisch (hintere Wand) mit drei Drohnen und Bildschirm
    const tisch = platziere(new THREE.Group(), { x: -0.75, z: -3.5, ry: 0 });
    const tw = 2.3, th = 0.86, td = 0.7;
    addBox(tisch, tw, 0.05, td, std('#2c3238', { metalness: 0.6, roughness: 0.4 }), 0, th, td / 2);
    for (const x of [-tw / 2 + 0.06, tw / 2 - 0.06]) for (const z of [0.08, td - 0.08]) addBox(tisch, 0.05, th, 0.05, stahl, x, th / 2, z);
    const pad = canvasTex(128, 128, (g, w) => {
      g.fillStyle = '#1b1f24'; g.fillRect(0, 0, w, w);
      g.strokeStyle = '#ff7a1a'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 8, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#ff7a1a'; g.font = '900 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', w / 2, w / 2 + 4);
    }).tex;
    const padMat = std('#ffffff', { map: pad, roughness: 0.7 });
    [-0.75, 0, 0.75].forEach((x, i) => {
      const p = addPlane(tisch, 0.5, 0.5, padMat, x, th + 0.027, td / 2);
      p.rotation.x = -Math.PI / 2;
      const d = buildDrohne({ farbe: ['#ff7a1a', '#36e0ff', '#9dff3a'][i] });
      d.root.position.set(x, th + 0.028, td / 2);
      d.root.rotation.y = (i - 1) * 0.3;
      tisch.add(d.root);
      c.drohnen.push(d);
    });
    const schirm = canvasTex(768, 320, (g, w, h) => {
      g.fillStyle = '#04121a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(54,224,255,0.25)'; g.lineWidth = 2;
      for (let r = 40; r < 160; r += 40) { g.beginPath(); g.arc(150, h / 2, r, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.moveTo(150, h / 2); g.lineTo(290, h / 2 - 70); g.strokeStyle = '#36e0ff'; g.lineWidth = 4; g.stroke();
      g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(210, h / 2 - 40, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#36e0ff'; g.font = '800 56px system-ui, sans-serif'; g.fillText('DROHNEN', 330, 110);
      g.fillStyle = '#9dff3a'; g.font = '700 34px system-ui, sans-serif'; g.fillText('● 3 BEREIT', 330, 170);
      g.fillStyle = '#cfe8f5'; g.font = '600 26px system-ui, sans-serif'; g.fillText('Ziel: Much · Akku voll', 330, 222);
    }).tex;
    addPlane(tisch, 1.5, 0.62, std('#ffffff', { map: schirm, emissive: '#ffffff', emissiveMap: schirm, emissiveIntensity: 0.9, roughness: 0.3 }), 0, 1.75, 0.026);
    addBox(tisch, 1.58, 0.7, 0.03, std('#15181c', { metalness: 0.5 }), 0, 1.75, 0.005);
    sc.add(tisch);
    hotspot(c, 'drohne', '🛸', 'Drohnen – eine starten und durch Much fliegen', tisch);
    collectPickables(c);

    // Modell: Kontrollraum. Die Pulte rechts sind die Drohnensteuerung.
    ladeModell('geheimraum').then((gltf) => {
      const m = gltf.scene;
      m.position.y = -0.11;                    // Boden des Modells liegt bei y = 0,11
      sc.add(m);
      m.updateMatrixWorld(true);
      const pulte = [];
      m.traverse((o) => {
        if (!o.isMesh) return;
        for (const mat of [].concat(o.material)) mat.side = THREE.DoubleSide;
        box3.setFromObject(o); box3.getSize(v1); box3.getCenter(v2);
        if (v2.x > 0.1 && Math.max(v1.x, v1.y, v1.z) < 3.5 && box3.max.y > 0.5) pulte.push(o);
      });
      if (pulte.length) modellHotspot(c, 'drohne', '🛸', 'Drohnensteuerung – Drohne starten und durch Much fliegen', pulte);
      if (gltf.animations.length) {
        const mixer = new THREE.AnimationMixer(m);
        for (const a of gltf.animations) mixer.clipAction(a).play();
        c.mixers.push(mixer);
      }
      collectPickables(c);
    }).catch((e) => console.warn('[zimmer] Geheimraum-Modell fehlt:', e?.message || e));
    return c;
  }

  // ---------- Garage ----------
  function buildGarage() {
    const { w: W, d: D, h: H } = GAR;
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#2a3036');
    const c = { scene: sc, hotspots: [], boxes: [], fixedBoxes: [], bounds: { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 }, start: { x: 0, z: 2.6, yaw: 0 } };
    umgebung(sc);
    sc.add(new THREE.HemisphereLight('#f4f8ff', '#4a4a46', 1.0));
    for (const x of [-3.6, 0, 3.6]) { const l = new THREE.PointLight('#f2f7ff', 1.6, 16, 1.1); l.position.set(x, H - 0.3, -0.5); sc.add(l); }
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
    for (const x of [-3.6, 0, 3.6]) for (const z of [-2.4, 1.6]) addBox(sc, 0.14, 0.06, 1.6, std('#ffffff', { emissive: '#e8f2ff', emissiveIntensity: 1 }), x, H - 0.04, z);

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
            : bay.id === 'bike' ? buildBikeModel({ renderer })
              : bay.id === 'hover' ? buildHoverModel({ renderer }) : buildSleighModel({ renderer });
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
  /** In einen Raum gehen. von: woher (z. B. 'geheim' → im Zimmer vor dem Geheimgang ankommen). */
  function go(w, von = null) {
    where = w;
    sperre = false; blickZiel = null; rollKlang(0);
    if (w === 'garage') {
      if (!garage) garage = buildGarage();
      if (profile.ownedVehicles.join(',') + '|' + profile.activeVehicle !== garageKey) fillBays();
    } else if (w === 'geheim') {
      if (!geheimraum) { geheimraum = buildGeheimraum(); geheimraum.strahlen = true; }
    } else {
      const vid = vorlageFuer(profile.level);
      if (!room || room.vorlage !== vid) { room = buildRoom(vid); room.strahlen = true; }
    }
    const c = cur();
    const s = (von && c.starts?.[von]) || c.start;
    pos.set(s.x, EYE, s.z);
    yaw = s.yaw; pitch = -0.08;
    setTarget(null);
    if (w === 'zimmer') drawBoard();
    onWhere?.(w);
  }
  /** Frei bis weit in Richtung (dx, dz)? Strahlen in Knie-, Hüft- und Brusthöhe gegen alles Feste. */
  function frei(c, dx, dz, weit) {
    richtung.set(dx, 0, dz).normalize();
    for (const h of [0.3, 0.85, 1.45]) {
      ursprung.set(pos.x, h, pos.z);
      wand.set(ursprung, richtung);
      wand.far = weit;
      for (const hit of wand.intersectObjects(c.solids, false)) if (sichtbar(hit.object)) return false;
    }
    return true;
  }
  function tryMove(dx, dz) {
    const c = cur();
    if (c.strahlen && c.solids) {
      if (dx && frei(c, Math.sign(dx), 0, Math.abs(dx) + R)) pos.x += dx;
      if (dz && frei(c, 0, Math.sign(dz), Math.abs(dz) + R)) pos.z += dz;
    } else { pos.x += dx; pos.z += dz; }
    let x = THREE.MathUtils.clamp(pos.x, c.bounds.x0 + R, c.bounds.x1 - R);
    let z = THREE.MathUtils.clamp(pos.z, c.bounds.z0 + R, c.bounds.z1 - R);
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
    laeufeTick(dt);
    const blocked = isBlocked();
    if (!blocked && !sperre) {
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
    if (blickZiel) {                       // Kettenreaktion: Kamera folgt der Kugel und schaut dann aufs Regal
      const zy = Math.atan2(-(blickZiel.x - pos.x), -(blickZiel.z - pos.z));
      const zp = Math.atan2(blickZiel.y - pos.y, Math.hypot(blickZiel.x - pos.x, blickZiel.z - pos.z));
      let d = zy - yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const k = 1 - Math.exp(-5 * dt);
      yaw += d * k;
      pitch += (THREE.MathUtils.clamp(zp, -1.1, 1.1) - pitch) * k;
    }
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
    for (const m of cur()?.mixers || []) m.update(dt);
    if (where === 'garage') {
      const key = profile.ownedVehicles.join(',') + '|' + profile.activeVehicle;
      if (key !== garageKey) fillBays();
      fitTimer -= dt;
      if (fitTimer <= 0) { fitTimer = 0.5; for (const p of parked) fitParked(p); }
      for (const p of parked) p.model.mixer?.update(dt);   // Hoverbike: Klappen und Düsen bewegen sich im Stand
    }
    setTarget(blocked || sperre || ptr?.moved ? null : (mouse && pick(mouse)) || pick(CENTER));
    canvas.style.cursor = ptr?.moved ? 'grabbing' : target && mouse && !versteckt(target) ? 'pointer' : 'grab';
  }

  return {
    get active() { return active; },
    get where() { return where; },
    get scene() { return cur()?.scene || null; },
    get camera() { return camera; },
    /** Läuft gerade die Kettenreaktion (oder das Bild wird abgehängt)? */
    get beschaeftigt() { return sperre; },
    /** Ins Zimmer (oder gleich in die Garage / den Geheimraum) gehen. */
    enter(w = 'zimmer') { active = true; ptr = null; mouse = null; go(w); },
    /** Eigenes Zimmer im Hintergrund laden, danach den Geheimraum, wenn er schon entdeckt ist. */
    vorladen() {
      const vid = vorlageFuer(profile.level);
      if (!room || room.vorlage !== vid) vorladenDatei(VORLAGEN[vid].datei);
      if (!geheimraum && geheimLesen().offen) {
        const erst = vorrat.get(VORLAGEN[vid].datei);
        if (erst) erst.finally(() => vorladenDatei('geheimraum')).catch(() => {}); else vorladenDatei('geheimraum');
      }
    },
    exit() {
      if (!active) return;
      active = false; ptr = null; mouse = null;
      setTarget(null);
      canvas.style.cursor = '';
    },
    update,
    /** Hinweis unten in der Mitte für den Gegenstand, auf den gezielt wird. */
    prompt() {
      if (!active || !target || versteckt(target)) return null;
      const hs = target;
      return { text: `${hs.icon} ${hs.label} · ${touch ? 'antippen' : 'Klick oder [F]'}`, action: () => use(hs) };
    },
    /** Taste F: den Gegenstand benutzen, auf den gerade gezielt wird. */
    useTarget() { use(target); },
    /** Einen Gegenstand im aktuellen Raum benutzen (Prüfseiten). */
    benutze(id) { use(cur()?.hotspots.find((h) => h.id === id)); },
    /** Für Prüfseiten: Spieler an (x, z) stellen, Blick yaw. */
    stelle(x, z, y = yaw) { pos.set(x, EYE, z); yaw = y; },
    /** Weißes Brett neu beschriften (Vorhaben gewählt oder erledigt). */
    refreshBoard: drawBoard,
  };
}
