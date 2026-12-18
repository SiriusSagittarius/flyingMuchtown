// Deathmatch ab 16 (deathmatch/index.html): jeder gegen jeden auf dem Besen, im Wald außerhalb von Much.
//
// Getrennt vom Besenflug für Kinder (index.html, src/main.js): eigene Seite, eigener Spielcode, eigener Server-Raum
// 'deathmatch' (server/src/rooms/DeathmatchRoom.ts). Wiederverwendet werden nur Bausteine: Besen-Flug (broom.js),
// Figur mit Minigun und Schild (flyer.js), Bäume (tree-pack.js), Handy-Steuerung (touch.js), Töne (audio.js).
//
// Der Server ist Schiedsrichter: Dieser Client meldet nur Lage, Blick, Abzug der Minigun und geworfene Energiebälle.
// Treffer, Leben, Abschüsse, Punkte und Runden kommen vom Server. Was hier an Leuchtspuren, Bällen und Funken zu
// sehen ist, ist nur Bild und Ton; die Treffermarke erscheint erst, wenn der Server einen Treffer bestätigt.
//
// Steuerung PC: Maus lenkt (Klick ins Bild fängt die Maus), W/S Schub/Bremse, A/D seitlich, Leertaste/C steigen/sinken,
// Shift Boost, B ab- und aufsteigen (zu Fuß: WASD laufen, Shift rennen, Leertaste springen, C ducken), linke Maustaste Minigun (halten), rechte Maustaste oder E Energieball, Tab Punktetafel, Esc Pause.
// Handy: Joystick links lenkt, ✕ Gas (lang = Boost), ○ Bremse, Feuer halten = Minigun, kurz tippen = Energieball,
// 🧹 ab-/aufsteigen; zu Fuß: Joystick läuft, Wischen schaut, ✕ springen, ○ ducken.
//
// Zu Fuß trägt man dieselbe Minigun in der Hand (Kopie aus dem Besen-Modell), die anderen sehen den laufenden
// Besen-Soldaten (walker.js). Nach dem Abschuss steigt man immer auf dem Besen wieder ein.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AudioManager } from '../audio.js?v=11';
import { createBroom } from '../broom.js?v=7';
import { loadFlyerTemplate, createFlyer, createMuzzleFlash, flickerFlash, CHARACTERS } from '../flyer.js?v=11';
import { loadWalker, createWalker, backeFigur, haltungAus, zustandAus } from '../walker.js?v=4';
import { createTouch, isTouchDevice } from '../touch.js?v=9';
import { serverWs } from '../spielserver.js?v=1';
import { ladeWelt } from './welt.js?v=2';
import { createHud } from './hud.js?v=1';

const $ = (id) => document.getElementById(id);
const mobil = isTouchDevice();
const params = new URLSearchParams(location.search);
const KARTE = /^[a-z0-9_-]{1,32}$/.test(params.get('karte') || '') ? params.get('karte') : 'wersch';
const SENS = 0.0022;               // rad je Pixel Mausbewegung (wie im Besenflug)
const TOUCH_TURN = 1.9, TOUCH_PITCH = 1.1;
const MOVE_MS = 50;                // so oft geht die eigene Lage an den Server
const INTERP_MS = 100;             // Mitspieler werden so weit in der Vergangenheit gezeigt (glatt trotz Netz)
const HEAD = CHARACTERS.soldat.head;
// Regeln kommen beim Beitritt vom Server (Nachricht 'hallo'); bis dahin diese Werte
let R = { respawnSek: 3, endeSek: 12, mg: { rate: 14, streuung: 0.014, reichweite: 220, anlauf: 0.3 },
  ball: { tempo: 60, abklingSek: 1.2, lebenSek: 3.2, radius: 6 } };

// ---------- Bild ----------
const canvas = $('dmSpiel');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobil, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobil ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const HIMMEL = new THREE.Color('#a9bfcf');
scene.background = HIMMEL;
scene.fog = new THREE.FogExp2(HIMMEL, mobil ? 0.0085 : 0.0058);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, mobil ? 270 : 430);
scene.add(camera);
scene.add(new THREE.HemisphereLight('#d6e6ff', '#3b3a2a', 1.25));
const sonne = new THREE.DirectionalLight('#fff0d8', 2.1);
sonne.position.set(90, 140, 50);
scene.add(sonne);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const audio = new AudioManager();
const hud = createHud();
const player = { height: 1.7 };
let welt = null;
const broom = createBroom({ camera, audio, player, help: null, groundAt: (x, z) => (welt ? welt.boden(x, z) : 0) });

// Karte und Figur laden schon, während das Tor (ab 16) noch offen ist
const laden = (async () => {
  const [w, tmpl] = await Promise.all([
    ladeWelt(KARTE, { mobil }),
    loadFlyerTemplate(new GLTFLoader(), { minigun: true, url: CHARACTERS.soldat.glb }),
  ]);
  welt = w;
  scene.add(w.group);
  return { tmpl };
})();

// ---------- Effekte: Leuchtspuren, Funken, Explosionen, Energiebälle ----------
const UP = new THREE.Vector3(0, 1, 0);
const spurGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
const spuren = [];
for (let i = 0; i < 64; i++) {
  const m = new THREE.Mesh(spurGeo, new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false }));
  m.visible = false; m.raycast = () => {}; scene.add(m); spuren.push(m);
}
let spurI = 0;
function spur(a, b, farbe = '#ffd27a', dicke = 1, leben = 0.07) {
  const m = spuren[spurI = (spurI + 1) % spuren.length];
  const d = _t1.subVectors(b, a), len = d.length() || 0.001;
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / len));
  m.scale.set(dicke, len, dicke); m.material.color.set(farbe); m.material.opacity = 0.85;
  m.visible = true; m.userData.leben = leben; m.userData.max = leben;
}
const FUNKEN = 14, funken = [];
for (let i = 0; i < 20; i++) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FUNKEN * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffcf7a', size: 0.16, transparent: true, opacity: 0, depthWrite: false }));
  p.visible = false; p.frustumCulled = false; scene.add(p); funken.push({ p, g, v: [], leben: 0 });
}
let funkI = 0;
function funke(pos, farbe = '#ffcf7a', n = FUNKEN, kraft = 5) {
  const f = funken[funkI = (funkI + 1) % funken.length], a = f.g.attributes.position.array;
  f.v.length = 0;
  for (let i = 0; i < FUNKEN; i++) {
    if (i < n) { a[i * 3] = pos.x; a[i * 3 + 1] = pos.y; a[i * 3 + 2] = pos.z; f.v.push(new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.5, Math.random() * 2 - 1).multiplyScalar(kraft * (0.5 + Math.random()))); }
    else { a[i * 3 + 1] = -9999; f.v.push(new THREE.Vector3()); }
  }
  f.g.attributes.position.needsUpdate = true;
  f.p.material.color.set(farbe); f.p.material.opacity = 1; f.p.visible = true; f.leben = 0.6;
}
function glowTex(innen, aussen) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, innen); grd.addColorStop(0.35, aussen); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const knallMat = new THREE.SpriteMaterial({ map: glowTex('rgba(255,255,230,1)', 'rgba(255,150,60,0.85)'), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
const knalle = [];
for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(knallMat.clone()); s.visible = false; scene.add(s); knalle.push(s); }
let knallI = 0;
function knall(pos) {
  const s = knalle[knallI = (knallI + 1) % knalle.length];
  s.position.copy(pos); s.visible = true; s.userData.t = 0; s.material.opacity = 1;
  funke(pos, '#9fe8ff', FUNKEN, 9);
  funke(pos, '#ffb060', FUNKEN, 6);
  const d = pos.distanceTo(camera.position);
  audio.play('explosion', { volume: 1.1 * Math.max(0.08, 1 - d / 180) });
  if (d < R.ball.radius * 1.6) wackeln = Math.max(wackeln, 0.6 * (1 - d / (R.ball.radius * 1.6)));
}
const ballGlowMat = new THREE.SpriteMaterial({ map: glowTex('rgba(240,255,255,1)', 'rgba(110,220,255,0.8)'), color: '#9fe8ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
const ballKernGeo = new THREE.SphereGeometry(0.2, 10, 8), ballKernMat = new THREE.MeshBasicMaterial({ color: '#eafcff' });
const baelle = [];                 // { id, n, von, g, vel, alter }
function ballBild(pos, dir, von, n, id) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(ballKernGeo, ballKernMat));
  const glow = new THREE.Sprite(ballGlowMat); glow.scale.setScalar(1.4); g.add(glow);
  g.position.copy(pos); scene.add(g);
  const b = { id, n, von, g, glow, vel: dir.clone().normalize().multiplyScalar(R.ball.tempo), alter: 0 };
  baelle.push(b);
  return b;
}
function ballWeg(b) { scene.remove(b.g); baelle.splice(baelle.indexOf(b), 1); }

const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _t3 = new THREE.Vector3(), _dir = new THREE.Vector3(), _v = new THREE.Vector3();
function effekteUpdate(dt) {
  for (const m of spuren) if (m.visible) { m.userData.leben -= dt; m.material.opacity = 0.85 * Math.max(0, m.userData.leben / m.userData.max); if (m.userData.leben <= 0) m.visible = false; }
  for (const f of funken) {
    if (!f.p.visible) continue;
    f.leben -= dt;
    const a = f.g.attributes.position.array;
    for (let i = 0; i < FUNKEN; i++) { const v = f.v[i]; v.y -= 9 * dt; a[i * 3] += v.x * dt; a[i * 3 + 1] += v.y * dt; a[i * 3 + 2] += v.z * dt; }
    f.g.attributes.position.needsUpdate = true;
    f.p.material.opacity = Math.max(0, f.leben / 0.6);
    if (f.leben <= 0) f.p.visible = false;
  }
  for (const s of knalle) {
    if (!s.visible) continue;
    s.userData.t += dt;
    const k = s.userData.t / 0.45;
    s.scale.setScalar(2 + k * R.ball.radius * 2.2); s.material.opacity = Math.max(0, 1 - k);
    if (k >= 1) s.visible = false;
  }
  for (let i = baelle.length - 1; i >= 0; i--) {
    const b = baelle[i];
    b.alter += dt;
    b.g.position.addScaledVector(b.vel, dt);
    b.glow.scale.setScalar(1.3 + 0.2 * Math.sin(b.alter * 30));
    const p = b.g.position;
    if (b.alter > R.ball.lebenSek + 0.5 || (welt && p.y < welt.boden(p.x, p.z))) ballWeg(b);   // der Server meldet den Knall
  }
}

// ---------- Ton: Minigun ----------
let mgSnd = null;
function mgSurren(k) {               // Anlauf-Surren wie im Besenflug: Sägezahn durch einen Tiefpass
  const c = audio.ctx;
  if (!c || audio.muted || k <= 0.01) {
    if (mgSnd) { const s = mgSnd, t = s.c.currentTime; mgSnd = null; s.g.gain.setTargetAtTime(0, t, 0.05); s.o.stop(t + 0.4); }
    return;
  }
  if (!mgSnd) {
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0;
    o.connect(f).connect(g).connect(c.destination); o.start();
    mgSnd = { o, g, c };
  }
  const t = c.currentTime;
  mgSnd.o.frequency.setTargetAtTime(60 + 340 * k, t, 0.05);
  mgSnd.g.gain.setTargetAtTime(0.04 * k * (audio.volume ?? 0.85), t, 0.06);
}
function lautAus(pos, basis, weit = 160) { return basis * Math.max(0, 1 - pos.distanceTo(camera.position) / weit); }

// ---------- eigene Figur (Ich-Ansicht: Kamera sitzt am Knoten Kamera_FP, eigener Kopf unsichtbar) ----------
const ich = { f: null, cam: null, kopf: null, spin: 0, mgT: 0, mgLaut: false };
function eigeneFigur(tmpl) {
  const f = createFlyer(tmpl, 'soldat');
  f.g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  ich.kopf = f.model.getObjectByName('mixamorigHead') || f.model.getObjectByName('mixamorig:Head');
  ich.cam = f.model.getObjectByName('Kamera_FP');
  scene.add(f.g);
  ich.f = f;
}
function eigeneFigurUpdate(dt, abzug) {
  const f = ich.f; if (!f) return;
  f.g.visible = true;
  f.g.rotation.set(0, 0, 0);
  f.animate(dt, '', broom.anim, { lean: broom.lean, sh: false, mg: abzug, fs: 0.3 });
  if (ich.kopf) ich.kopf.scale.setScalar(0.001);
  f.body.quaternion.copy(camera.quaternion);
  f.g.position.set(0, 0, 0);
  f.g.updateMatrixWorld(true);
  if (ich.cam) ich.cam.getWorldPosition(_v); else _v.set(0, HEAD, 0);
  f.g.position.copy(camera.position).sub(_v);
  f.g.updateMatrixWorld(true);
}

// ---------- zu Fuß ----------
const AUGE = 1.7, AUGE_DUCK = 1.05;
const FUSS_AUGE = { stehen: AUGE, gehen: AUGE, rennen: AUGE, rueck: AUGE, ducken: AUGE_DUCK, schleich: AUGE_DUCK, liegen: AUGE_DUCK, kriechen: AUGE_DUCK };
const fuss = { an: false, vy: 0, amBoden: false, auge: AUGE, vel: new THREE.Vector3(), wechselAt: 0, gang: 'stehen', tempo: 0 };
let walkerTmpl = null;
function walkerLaden(flyTmpl) {                      // Laufanimationen (3,9 MB) erst nach dem Start nachladen
  loadWalker(new GLTFLoader()).then((q) => {
    try { walkerTmpl = backeFigur(q, flyTmpl); } catch (e) { console.warn('Figur zu Fuß: Umrechnen ging nicht', e); walkerTmpl = q; }
  }).catch((e) => console.warn('Figur zu Fuß nicht ladbar', e));
}
const _eul = new THREE.Euler(0, 0, 0, 'YXZ'), _fw = new THREE.Vector3(), _rt = new THREE.Vector3();
/** Ein Bild zu Fuß: laufen, rennen, springen, ducken, Schwerkraft, auf Dächern stehen, Stämme und Wände. */
function zuFussUpdate(dt, ti, frei) {
  const p = camera.position;
  const ducken = frei && !!(keys.KeyC || keys.ControlLeft || keys.ControlRight || ti?.brake);
  fuss.auge += ((ducken ? AUGE_DUCK : AUGE) - fuss.auge) * Math.min(1, dt * 10);
  _fw.set(-Math.sin(yaw), 0, -Math.cos(yaw)); _rt.set(Math.cos(yaw), 0, -Math.sin(yaw));
  let vor = 0, quer = 0;
  if (frei) {
    vor = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + (ti ? ti.sy : 0);
    quer = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + (ti ? ti.sx : 0);
  }
  const l = Math.hypot(vor, quer);
  if (l > 1) { vor /= l; quer /= l; }
  const rennen = frei && !ducken && vor > 0.3 && !!(keys.ShiftLeft || keys.ShiftRight || (ti && ti.sy > 0.85));
  const tempo = ducken ? 2.6 : rennen ? 8.5 : 5.2;
  const tx = (_fw.x * vor + _rt.x * quer) * tempo, tz = (_fw.z * vor + _rt.z * quer) * tempo;
  const k = Math.min(1, (fuss.amBoden ? 12 : 2.5) * dt);
  fuss.vel.x += (tx - fuss.vel.x) * k; fuss.vel.z += (tz - fuss.vel.z) * k;
  if (frei && fuss.amBoden && (keys.Space || ti?.thrust)) { fuss.vy = 6.2; fuss.amBoden = false; }
  fuss.vy -= 18 * dt;
  p.x += fuss.vel.x * dt; p.z += fuss.vel.z * dt; p.y += fuss.vy * dt;
  const g = welt.grenze;
  p.x = THREE.MathUtils.clamp(p.x, -g, g); p.z = THREE.MathUtils.clamp(p.z, -g, g);
  welt.stammStoss(p, 0.45, fuss.auge);
  let grund = welt.boden(p.x, p.z);
  const d = welt.dach(p.x, p.z);
  if (d > grund && p.y - fuss.auge >= d - 0.7) grund = d;           // auf dem Dach stehen
  if (p.y <= grund + fuss.auge + 0.02) { p.y = grund + fuss.auge; if (fuss.vy < 0) fuss.vy = 0; fuss.amBoden = true; }
  else fuss.amBoden = false;
  const v = Math.hypot(fuss.vel.x, fuss.vel.z);
  fuss.tempo = v;
  const vr = v > 0.3 ? (fuss.vel.x * _fw.x + fuss.vel.z * _fw.z) / v : 1;
  fuss.gang = haltungAus({ moving: v > 0.6, sprint: rennen, stance: ducken ? 'crouch' : 'stand', speed: v, vor: vr, quer: 0 });
  camera.quaternion.setFromEuler(_eul.set(pitch, yaw, 0));
}
/** B / 🧹: absteigen oder wieder auf den Besen. */
function besenWechsel() {
  if (!room || !gestartet || pausiert || tot) return;
  const me = room.state.players.get(room.sessionId);
  const j = performance.now();
  if (!me?.lebt || j - fuss.wechselAt < 600) return;
  fuss.wechselAt = j;
  if (fuss.an) { fuss.an = false; broom.mount(); }
  else { fuss.vy = broom.dismount(); fuss.vel.set(0, 0, 0); fuss.amBoden = false; fuss.an = true; fuss.auge = AUGE; }
  tastenBeschriften();
}
function tastenBeschriften() {
  const tc = touch && $('touchControls');
  if (!tc) return;
  tc.querySelector('.tc-gas').innerHTML = fuss.an ? '⤒<small>Springen</small>' : '✕<small>Gas</small>';
  tc.querySelector('.tc-brake').innerHTML = fuss.an ? '▾<small>Ducken</small>' : '○<small>Bremse</small>';
  tc.querySelector('.tc-mount').innerHTML = fuss.an ? '🧹' : '🚶';
}

// Minigun in der Hand (Ich-Ansicht zu Fuß): Kopie der Teile aus dem Besen-Modell, Mündung vorne an der Kamera
const hand = { g: null, kopie: null, blitz: null, spin: 0, mgT: 0, mgLaut: false, get firing() { return this.spin >= R.mg.anlauf * 0.9 && this.abzug; }, abzug: false };
/**
 * Kopie der Minigun aus dem Besen-Modell (Gehäuse und Läufe, Geometrie geteilt): Mündung im Ursprung, zeigt nach -Z.
 * Gibt { g, lauf, achse, blitz } zurück; lauf dreht sich um achse (drehen()).
 */
function minigunKopie(tmpl) {
  const root = tmpl.scene;
  root.updateMatrixWorld(true);
  const gun = root.getObjectByName('Minigun'), lauf = root.getObjectByName('Minigun_Laeufe'), mu = root.getObjectByName('Muendung');
  if (!gun || !mu) return null;
  const muP = new THREE.Vector3().setFromMatrixPosition(mu.matrixWorld);
  const mitte = new THREE.Box3().setFromObject(gun).getCenter(new THREE.Vector3());
  const dir = muP.clone().sub(mitte).normalize();
  const innen = new THREE.Group();
  const kopie = (o, m4) => {
    const m = new THREE.Mesh(o.geometry, o.material);
    m.matrixAutoUpdate = false; m.matrix.copy(m4); m.frustumCulled = false; m.raycast = () => {};
    return m;
  };
  innen.add(kopie(gun, gun.matrixWorld));
  let piv = null;
  if (lauf) {
    const lc = new THREE.Box3().setFromObject(lauf).getCenter(new THREE.Vector3());
    piv = new THREE.Group(); piv.position.copy(lc);
    piv.add(kopie(lauf, new THREE.Matrix4().makeTranslation(-lc.x, -lc.y, -lc.z).multiply(lauf.matrixWorld)));
    innen.add(piv);
  }
  innen.quaternion.setFromUnitVectors(dir, new THREE.Vector3(0, 0, -1));
  innen.position.copy(muP).applyQuaternion(innen.quaternion).negate();     // Mündung im Ursprung
  const g = new THREE.Group();
  g.add(innen);
  const blitz = createMuzzleFlash();
  g.add(blitz);
  return {
    g, blitz, spin: 0,
    /** Läufe drehen: k = Drehzahl 0 … 1. */
    drehen(k, dt) { if (piv) piv.rotateOnAxis(dir, k * 40 * dt); },
  };
}
function bauHandwaffe(tmpl) {
  const k = minigunKopie(tmpl);
  if (!k) return;
  hand.kopie = k; hand.blitz = k.blitz;
  k.g.position.set(0.3, -0.32, -0.95); k.g.rotation.y = 0.04; k.g.scale.setScalar(0.8);
  k.g.visible = false;
  camera.add(k.g);
  hand.g = k.g;
}
function handUpdate(dt, abzug) {
  if (!hand.g) return;
  hand.g.visible = true;
  hand.abzug = abzug;
  hand.spin = abzug ? Math.min(R.mg.anlauf, hand.spin + dt) : Math.max(0, hand.spin - dt * 0.3);
  hand.kopie.drehen(hand.spin / R.mg.anlauf, dt);
  flickerFlash(hand.blitz, hand.firing, 0.45);
  hand.g.position.set(0.3 + (hand.firing ? (Math.random() - 0.5) * 0.01 : 0), -0.32 + Math.sin(performance.now() / 160) * 0.006 * Math.min(1, fuss.tempo / 5), -0.95 + (hand.firing ? Math.random() * 0.015 : 0));
}

// ---------- Mitspieler ----------
const andere = new Map();          // id → { f, tag, puffer, letzte, lebt, fall, mgT }
function namensschild(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = '700 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(500, g.measureText(text).width + 40);
  g.fillStyle = 'rgba(40,8,8,0.7)'; g.beginPath(); g.roundRect?.((512 - w) / 2, 8, w, 80, 40); g.fill();
  g.fillStyle = '#ffd0c0'; g.fillText(text, 256, 50, 480);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, sizeAttenuation: false, depthWrite: false }));
  s.scale.set(0.22, 0.041, 1); s.position.y = HEAD + 0.7;
  return s;
}
function neuerAnderer(id, p, tmpl) {
  const f = createFlyer(tmpl, 'soldat');
  const tag = namensschild(p.name || 'Flieger');
  f.g.add(tag);
  f.g.position.set(p.x, p.y - HEAD, p.z);
  scene.add(f.g);
  const a = { f, tag, name: p.name, puffer: [], letzte: {}, lebt: p.lebt, fall: null, mgT: 0, mgLaut: false };
  andere.set(id, a);
  return a;
}
function andererWeg(id) {
  const a = andere.get(id); if (!a) return;
  scene.remove(a.f.g); a.tag.material.map.dispose(); a.tag.material.dispose();
  for (const m of a.f.ownMats || []) m.dispose?.();
  andere.delete(id);
}
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Lage zur Zeit t aus dem Puffer (zwischen zwei Meldungen geglättet). */
function lageUm(a, t, out) {
  const P = a.puffer;
  if (!P.length) return null;
  if (t >= P[P.length - 1].t) return Object.assign(out, P[P.length - 1]);
  if (t <= P[0].t) return Object.assign(out, P[0]);
  for (let i = P.length - 1; i > 0; i--) {
    const A = P[i - 1], B = P[i];
    if (t >= A.t) {
      const k = (t - A.t) / Math.max(1, B.t - A.t);
      out.x = A.x + (B.x - A.x) * k; out.y = A.y + (B.y - A.y) * k; out.z = A.z + (B.z - A.z) * k;
      out.ry = A.ry + wrapA(B.ry - A.ry) * k; out.pt = A.pt + (B.pt - A.pt) * k;
      return out;
    }
  }
  return Object.assign(out, P[0]);
}
function sturz(a) {                   // vom Besen gefallen: kippen und zu Boden
  a.fall = { vy: 2, rx: (Math.random() - 0.5) * 3, rz: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2), t: 0 };
}
function sturzUpdate(f, fall, dt) {
  fall.t += dt;
  const g = f.g, p = g.position;
  const boden = welt ? welt.boden(p.x, p.z) - 0.4 : -1e9;
  if (p.y > boden) {
    fall.vy -= 14 * dt; p.y = Math.max(boden, p.y + fall.vy * dt);
    g.rotation.x += fall.rx * dt; g.rotation.z += fall.rz * dt;
  }
  f.animate(dt, '', 'HoldTight', { lean: 0, mg: false });
  g.visible = fall.t < R.respawnSek - 0.2;
}
const _lage = { x: 0, y: 0, z: 0, ry: 0, pt: 0 };
function andereUpdate(dt, jetzt, st, meId, tmpl) {
  st.players.forEach((p, id) => {
    if (id === meId) return;
    let a = andere.get(id) || neuerAnderer(id, p, tmpl);
    const L = a.letzte;
    if (p.x !== L.x || p.y !== L.y || p.z !== L.z || p.ry !== L.ry || p.pt !== L.pt) {
      a.puffer.push({ t: jetzt, x: p.x, y: p.y, z: p.z, ry: p.ry, pt: p.pt });
      L.x = p.x; L.y = p.y; L.z = p.z; L.ry = p.ry; L.pt = p.pt;
      while (a.puffer.length > 2 && a.puffer[0].t < jetzt - 1000) a.puffer.shift();
    }
    if (a.lebt && !p.lebt && !a.fall) sturz(a);
    if (!a.lebt && p.lebt) {                         // wieder aufgestiegen: sofort an den neuen Ort
      a.fall = null; a.f.g.rotation.set(0, 0, 0); a.f.g.visible = true;
      a.puffer = [{ t: jetzt, x: p.x, y: p.y, z: p.z, ry: p.ry, pt: p.pt }];
    }
    a.lebt = p.lebt;
    if (a.name !== p.name) { a.name = p.name; a.f.g.remove(a.tag); a.tag = namensschild(p.name); a.f.g.add(a.tag); }
    if (a.fall) { sturzUpdate(a.f, a.fall, dt); a.tag.visible = false; return; }
    const s = lageUm(a, jetzt - INTERP_MS, _lage);
    if (!s) return;
    a.f.g.position.set(s.x, s.y - HEAD, s.z);
    a.f.update(dt, { ry: s.ry, anim: p.anim, lean: p.lean, mg: p.mg, sh: p.schutz, she: 1 });
    const zuFuss = !!p.fuss && !!walkerTmpl;                // zu Fuß: laufender Soldat statt Besenfigur
    a.f.body.visible = !zuFuss;
    if (zuFuss) {
      if (!a.walker) { a.walker = createWalker(walkerTmpl); a.walker.g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); a.f.g.add(a.walker.g); }
      a.walker.g.visible = true;
      const ziel = HEAD - (FUSS_AUGE[p.gang] || AUGE);
      a.fussY = a.fussY === undefined ? ziel : a.fussY + (ziel - a.fussY) * Math.min(1, dt * 10);
      a.walker.stelle(0, a.fussY, 0, s.ry);
      a.walker.update(dt, zustandAus(p.gang, p.gs || 0));
      // Minigun vor dem Bauch, folgt dem Blick (rechts unter dem Auge, Mündung vorne)
      if (!a.mg) {
        const k = minigunKopie(tmpl);
        if (k) { a.mg = { k, halter: new THREE.Group() }; k.g.position.set(0.24, -0.5, -0.8); k.g.scale.setScalar(0.85); a.mg.halter.add(k.g); a.f.g.add(a.mg.halter); }
      }
      if (a.mg) {
        a.mg.halter.visible = true;
        a.mg.halter.position.set(0, HEAD, 0);
        a.mg.halter.rotation.set(THREE.MathUtils.clamp(s.pt, -1, 1) * 0.8, s.ry, 0, 'YXZ');
        a.mg.k.spin = p.mg ? Math.min(1, a.mg.k.spin + dt / R.mg.anlauf) : Math.max(0, a.mg.k.spin - dt);
        a.mg.k.drehen(a.mg.k.spin, dt);
        flickerFlash(a.mg.k.blitz, a.f.firing, 0.6);
      }
    } else {
      if (a.walker) a.walker.g.visible = false;
      if (a.mg) a.mg.halter.visible = false;
    }
    a.tag.position.y = zuFuss ? HEAD - (FUSS_AUGE[p.gang] || AUGE) + 2.2 : HEAD + 0.7;
    a.tag.visible = a.f.g.position.distanceTo(camera.position) < 80;
    // Minigun der anderen: Leuchtspuren und Ton im Takt der Waffe (Treffer zählt der Server)
    if (a.f.firing) {
      a.mgT -= dt;
      while (a.mgT <= 0) {
        a.mgT += 1 / R.mg.rate;
        const cp = Math.cos(s.pt);
        _dir.set(-Math.sin(s.ry) * cp, Math.sin(s.pt), -Math.cos(s.ry) * cp);
        const from = zuFuss && a.mg ? a.mg.k.blitz.getWorldPosition(_t1) : zuFuss ? _t1.set(s.x, s.y - 0.4, s.z).addScaledVector(_dir, 0.8) : a.f.muzzlePos(_t1);
        streuen(_dir, R.mg.streuung * 1.5);
        const t = Math.min(160, welt ? welt.deckung(from, _dir, 160) : 160);
        spur(from, _t2.copy(from).addScaledVector(_dir, t), '#ffd27a', 1.2, 0.06);
        a.mgLaut = !a.mgLaut;
        const vol = lautAus(from, 0.26);
        if (a.mgLaut && vol > 0.02) audio.play('shot_mg', { volume: vol, pitch: 1.1, pitchJitter: 0.08 });
      }
    } else a.mgT = 0;
  });
  for (const id of [...andere.keys()]) if (!st.players.get(id)) andererWeg(id);
}
function streuen(d, s) {
  d.x += (Math.random() - 0.5) * 2 * s; d.y += (Math.random() - 0.5) * 2 * s; d.z += (Math.random() - 0.5) * 2 * s;
  return d.normalize();
}

// ---------- Eingaben ----------
const keys = {};
let yaw = 0, pitch = 0, abzug = false, wackeln = 0, pausiert = false;
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  keys[e.code] = true;
  if (e.code === 'Tab') { e.preventDefault(); hud.tafel(true); }
  if ((e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'KeyF') && !e.repeat) ballWerfen();
  if (e.code === 'KeyB' && !e.repeat) besenWechsel();
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Tab') { e.preventDefault(); hud.tafel(false); }
});
addEventListener('blur', () => { for (const k in keys) keys[k] = false; abzug = false; hud.tafel(false); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (mobil || !gestartet) return;
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.(); return; }
  if (e.button === 0) abzug = true;
  if (e.button === 2) ballWerfen();
});
addEventListener('mouseup', (e) => { if (e.button === 0) abzug = false; });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  let mx = e.movementX || 0, my = e.movementY || 0;
  if (Math.abs(mx) > 300 || Math.abs(my) > 300) return;           // Sprünge mancher Browser beim Fangen der Maus
  mx = THREE.MathUtils.clamp(mx, -120, 120); my = THREE.MathUtils.clamp(my, -120, 120);
  yaw -= mx * SENS; pitch = THREE.MathUtils.clamp(pitch - my * SENS, -1.5, 1.5);
});
document.addEventListener('pointerlockchange', () => {
  if (!gestartet || mobil) return;
  if (document.pointerLockElement === canvas) pause(false);
  else { abzug = false; pause(true); }
});
function pause(an) { pausiert = an; $('dmPause').hidden = !an; if (an) broom.quiet(); }
$('dmWeiter').addEventListener('click', () => { if (mobil) pause(false); else canvas.requestPointerLock?.(); });
$('dmRaus').addEventListener('click', () => { try { room?.leave(); } catch { /* egal */ } location.href = './'; });

let touch = null;
if (mobil) {
  touch = createTouch({
    onPause: () => pause(!pausiert), onSpit: () => ballWerfen(), onHud: () => hud.tafel(!hud.tafelAn),
    onMove: () => {}, onCam: () => {}, onBroom: () => besenWechsel(), onNav: () => {}, onAction: () => {}, onExit: () => {},
  });
}

// ---------- Netz ----------
let room = null, gestartet = false, ballN = 0, ballBereitAt = 0, gespawnt = false, lastSend = 0, markeLaut = 0;
let tot = null;                    // eigener Sturz: { fall, von }
const nameVon = (id) => room?.state.players.get(id)?.name || 'jemand';

async function verbinden(name) {
  const { Client } = await import('colyseus.js');
  const client = new Client(serverWs());
  room = await client.joinOrCreate('deathmatch', { name, karte: KARTE });
  room.onMessage('hallo', (d) => { if (d?.regeln) R = d.regeln; });
  room.onMessage('ping', (d) => room.send('pong', { s: d.s }));
  room.onMessage('spawn', (d) => aufsteigen(d));
  room.onMessage('zurueck', (d) => { camera.position.set(d.x, d.y, d.z); });
  room.onMessage('ball', (d) => {
    const pos = _t1.fromArray(d.p), dir = _t2.fromArray(d.d);
    if (d.von === room.sessionId) { const b = baelle.find((x) => x.n === d.n && !x.id && x.von === d.von); if (b) b.id = d.id; return; }
    const a = andere.get(d.von);
    if (a) { a.f.playOnce('Spit'); a.f.mouthPos(pos); }
    ballBild(pos, dir, d.von, 0, d.id);
    audio.play('shot_plasma', { volume: lautAus(pos, 0.5, 140), pitchJitter: 0.06 });
  });
  room.onMessage('knall', (d) => {
    const b = baelle.find((x) => x.id === d.id); if (b) ballWeg(b);
    knall(_t1.fromArray(d.p));
  });
  room.onMessage('treffer', (liste) => {
    let kill = false;
    for (const t of liste || []) { if (t.k) kill = true; funke(_t1.fromArray(t.p), '#ff8a6a', t.w === 'mg' ? 4 : 10, 4); }
    hud.marke(kill);
    const j = performance.now();
    if (kill) audio.kill();
    else if (j - markeLaut > 70) { markeLaut = j; audio.blip?.(1250, 0.035, 'square', 0.035); }
  });
  room.onMessage('autsch', (d) => {
    let w = null;
    if (d.p) {
      const dx = d.p[0] - camera.position.x, dz = d.p[2] - camera.position.z;
      w = -wrapA(Math.atan2(-dx, -dz) - yaw);
    }
    hud.autsch(d.s, w);
    broom.knock(d.w === 'ball' ? 0.8 : 0.12);
    wackeln = Math.max(wackeln, Math.min(0.5, d.s / 60));
  });
  room.onMessage('abschuss', (d) => {
    const me = room.sessionId;
    hud.feed(d.taeter ? nameVon(d.taeter) : '', nameVon(d.opfer), d.waffe, d.taeter === me, d.opfer === me);
    if (d.opfer === me) abgeschossen(d);
    else { const a = andere.get(d.opfer); if (a && !a.fall) { a.lebt = false; sturz(a); } }
    if (d.taeter === me && d.opfer !== me) {
      const s = d.serie;
      hud.ansage(s >= 5 ? `🔥 ${s} in Folge – nicht zu stoppen!` : s === 3 ? '🔥 3 in Folge!' : `✖ ${nameVon(d.opfer)}`, s >= 3 ? 2 : 1.2);
    }
  });
  room.onMessage('runde', (d) => { hud.endeAus(); hud.ansage(`Runde ${d.runde} – los!`, 1.8); });
  room.onMessage('rundenende', (d) => { abzug = false; hud.ende(d.liste || [], room.sessionId, R.endeSek); });
  room.onLeave((code) => { if (code !== 1000) hud.toast('Verbindung zum Server verloren – Seite neu laden', 30); });
  room.onError((code, msg) => hud.toast(`Server-Fehler ${code}: ${msg || ''}`, 8));
}

function aufsteigen(d) {
  gespawnt = true;
  tot = null; hud.lebt();
  camera.position.set(d.x, d.y, d.z);
  yaw = d.ry || 0; pitch = 0;
  fuss.an = false; if (hand.g) hand.g.visible = false;
  broom.reset(); broom.mount();
  if (ich.f) ich.f.g.rotation.set(0, 0, 0);
  tastenBeschriften();
}
function abgeschossen(d) {
  abzug = false; broom.reset();
  const von = d.taeter ? nameVon(d.taeter) : '';
  const wie = d.waffe === 'ball' ? 'mit dem Energieball' : 'mit der Minigun';
  hud.tot(von ? `Abgeschossen von <b>${escHtml(von)}</b> ${wie}` : 'Vom eigenen Energieball erwischt', R.respawnSek);
  tot = { fall: { vy: 1, rx: (Math.random() - 0.5) * 2, rz: (Math.random() < 0.5 ? -1 : 1) * 2.5, t: 0 }, cam: camera.position.clone(), zuFuss: fuss.an };
  if (hand.g) hand.g.visible = false;
  if (fuss.an) { fuss.an = false; fuss.vy = 0; return; }       // zu Fuß: man kippt einfach um (siehe frame)
  if (ich.f) {
    if (ich.kopf) ich.kopf.scale.setScalar(1);
    tot.cam.addScaledVector(_t1.set(Math.sin(yaw), 0, Math.cos(yaw)), 5).y += 3;   // ein Stück zurück und hoch
  }
}
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function ballWerfen() {
  if (!room || !gestartet || pausiert || tot) return;
  const st = room.state, me = st.players.get(room.sessionId);
  if (!me?.lebt || (st.phase !== 'warten' && st.phase !== 'laeuft')) return;
  const j = performance.now();
  if (j < ballBereitAt) return;
  ballBereitAt = j + R.ball.abklingSek * 1000;
  camera.getWorldDirection(_dir);
  const n = ++ballN;
  const pos = _t3.copy(camera.position).addScaledVector(_dir, 1.2); pos.y -= 0.25;
  ballBild(pos, _dir, room.sessionId, n, 0);
  room.send('ball', { d: [_dir.x, _dir.y, _dir.z], n });
  ich.f?.playOnce('Spit');
  audio.play('shot_plasma', { volume: 0.5, pitchJitter: 0.05 });
}

// ---------- Start (nach dem Tor „ab 16“) ----------
const torKnopf = $('dmStart'), torHaken = $('dmAb16'), torName = $('dmName'), torMeldung = $('dmMeldung');
torName.value = localStorage.getItem('dm.name') || '';
const torPruefen = () => { torKnopf.disabled = !torHaken.checked; };
torHaken.addEventListener('change', torPruefen); torPruefen();
$('dmTorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!torHaken.checked || gestartet) return;
  const name = torName.value.trim().slice(0, 20) || 'Flieger';
  localStorage.setItem('dm.name', name);
  torKnopf.disabled = true; torMeldung.textContent = 'Lade den Wald …';
  audio.ensure();
  if (touch) { touch.enable(); }
  try {
    const { tmpl } = await laden;
    torMeldung.textContent = 'Verbinde mit dem Server …';
    await verbinden(name);
    eigeneFigur(tmpl);
    bauHandwaffe(tmpl);
    walkerLaden(tmpl);
    starte(tmpl);
  } catch (err) {
    console.error(err);
    torMeldung.textContent = `Das hat nicht geklappt: ${err?.message || err}. Läuft der Spielserver?`;
    torKnopf.disabled = false;
  }
});

function starte(tmpl) {
  gestartet = true;
  $('dmTor').hidden = true;
  $('dmHud').hidden = false;
  if (touch) {
    touch.show(true);
    const tc = $('touchControls');
    tc.querySelector('.tc-fire').innerHTML = '🔫<small>halten · tippen 💥</small>';
    tc.querySelector('.tc-hud').innerHTML = '🏆<small>Tafel</small>';
    tastenBeschriften();
  } else canvas.requestPointerLock?.();
  const clock = new THREE.Clock();
  let fov = 75, letztePhase = '';
  if (!mobil) setTimeout(() => { if (document.pointerLockElement !== canvas) pause(true); }, 400);   // Maus erst nach einem Klick
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta()), jetzt = performance.now();
    const st = room.state, meId = room.sessionId, me = st.players.get(meId);
    if (me && !gespawnt && me.lebt) aufsteigen({ x: me.x, y: me.y, z: me.z, ry: me.ry });   // falls 'spawn' zu früh kam
    const kampf = st.phase === 'warten' || st.phase === 'laeuft';
    const lebt = !!me?.lebt && !tot && gespawnt;
    const ti = touch && touch.shown && !pausiert ? touch.state : null;
    const feuern = lebt && kampf && !pausiert && (abzug || !!ti?.fire);

    if (lebt) {
      if (ti) {
        const c = touch.consume(dt);
        yaw += c.yawDelta;
        if (!fuss.an) { yaw -= ti.sx * TOUCH_TURN * dt; if (ti.sy) pitch += ti.sy * TOUCH_PITCH * dt; }   // zu Fuß läuft der Joystick
        if (c.pitchTarget !== null && !fuss.an) pitch += (c.pitchTarget - pitch) * (1 - Math.exp(-4 * dt)); else pitch += c.pitchDelta;
        pitch = THREE.MathUtils.clamp(pitch, -1.5, 1.5);
      }
      yaw = wrapA(yaw);
      const frei = !pausiert;
      if (fuss.an) zuFussUpdate(dt, ti, frei);
      else {
        broom.update(dt, {
          yaw, pitch,
          forward: frei && (!!keys.KeyW || !!keys.ArrowUp || !!ti?.thrust), brake: frei && (!!keys.KeyS || !!keys.ArrowDown || !!ti?.brake),
          left: frei && !!keys.KeyA, right: frei && !!keys.KeyD,
          boost: frei && !!(keys.ShiftLeft || keys.ShiftRight || ti?.boost),
          up: frei && !!keys.Space, down: frei && !!(keys.KeyC || keys.ControlLeft || keys.ControlRight),
        });
        const p = camera.position, g = welt.grenze;
        p.x = THREE.MathUtils.clamp(p.x, -g, g); p.z = THREE.MathUtils.clamp(p.z, -g, g);
        p.y = Math.min(p.y, welt.boden(p.x, p.z) + welt.maxHoehe);
        welt.stammStoss(p, 0.7);
        broom.orient(camera.quaternion, yaw, pitch);
      }
      if (wackeln > 0) {                              // Erschütterung nach Treffern und nahen Explosionen
        camera.rotateX((Math.random() - 0.5) * wackeln * 0.05); camera.rotateY((Math.random() - 0.5) * wackeln * 0.05);
        wackeln = Math.max(0, wackeln - dt * 1.6);
      }
      if (fuss.an) { if (ich.f) ich.f.g.visible = false; handUpdate(dt, feuern); }
      else { if (hand.g) hand.g.visible = false; eigeneFigurUpdate(dt, feuern); }
      // eigene Minigun: Leuchtspuren aus der Mündung (Treffer entscheidet der Server)
      if (fuss.an ? hand.firing : ich.f?.firing) {
        ich.mgT -= dt;
        while (ich.mgT <= 0) {
          ich.mgT += 1 / R.mg.rate;
          const from = fuss.an ? hand.blitz.getWorldPosition(_t1) : ich.f.muzzlePos(_t1);
          camera.getWorldDirection(_dir); streuen(_dir, R.mg.streuung);
          let t = Math.min(R.mg.reichweite, welt.deckung(camera.position, _dir, R.mg.reichweite));
          for (const a of andere.values()) {
            if (!a.lebt || a.fall) continue;
            const ta = a.f.rayHit(camera.position, _dir, false);
            if (ta >= 0 && ta < t) t = ta;
          }
          const end = _t2.copy(camera.position).addScaledVector(_dir, t);
          spur(from, end, '#ffe08a', 1, 0.05);
          if (t < R.mg.reichweite - 1 && Math.random() < 0.5) funke(end, '#d8c8a0', 3, 2.5);
          ich.mgLaut = !ich.mgLaut;
          if (ich.mgLaut) audio.play('shot_mg', { volume: 0.3, pitch: 1.1, pitchJitter: 0.06 });
        }
      } else ich.mgT = 0;
      mgSurren(feuern ? 1 : 0);
    } else {
      mgSurren(0);
      if (ti) touch.consume(dt);
      if (tot && tot.zuFuss) {                          // zu Fuß getroffen: umkippen
        const p = camera.position, f = tot.fall;
        f.vy -= 14 * dt; p.y = Math.max(welt.boden(p.x, p.z) + 0.35, p.y + f.vy * dt);
        f.t = Math.min(1, f.t + dt * 1.8);
        camera.quaternion.setFromEuler(_eul.set(pitch * (1 - f.t) - 0.25 * f.t, yaw, (f.rz > 0 ? 1.2 : -1.2) * f.t));
      } else if (tot && ich.f) {                       // eigener Sturz, von schräg hinten gesehen
        sturzUpdate(ich.f, tot.fall, dt);
        ich.f.g.visible = true;
        camera.position.lerp(tot.cam, 1 - Math.exp(-3 * dt));
        ich.f.center(_t1);
        camera.lookAt(_t1);
      }
    }
    hud.feuer(feuern);
    const f2 = 75 + (lebt && !fuss.an ? broom.spiralFov : 0);
    if (Math.abs(f2 - fov) > 0.05) { fov += (f2 - fov) * Math.min(1, dt * 8); camera.fov = fov; camera.updateProjectionMatrix(); }

    // eigene Lage an den Server
    if (lebt && jetzt - lastSend >= MOVE_MS) {
      lastSend = jetzt;
      const p = camera.position;
      room.send('move', { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), ry: +yaw.toFixed(3), pt: +pitch.toFixed(3),
        anim: fuss.an ? 'Hover' : broom.anim, lean: fuss.an ? 0 : Math.round(broom.lean * 20) / 20, mg: feuern,
        fuss: fuss.an, gang: fuss.an ? fuss.gang : 'stehen', gs: fuss.an ? Math.round(fuss.tempo * 10) / 10 : 0 });
    }
    andereUpdate(dt, jetzt, st, meId, tmpl);
    effekteUpdate(dt);
    welt.update(camera.position);
    const ballK = 1 - Math.max(0, ballBereitAt - jetzt) / (R.ball.abklingSek * 1000);
    if (letztePhase === 'ende' && st.phase !== 'ende') hud.endeAus();   // nicht vorher: 'rundenende' kommt vor dem Zustand
    letztePhase = st.phase;
    hud.update(dt, st, meId, me, ballK);
    renderer.render(scene, camera);
  }
  frame();
}

// Kleines Vorschaubild hinter dem Tor, sobald die Karte da ist
laden.then(() => {
  if (gestartet) return;
  const s = welt.orte.picturePoint || { x: 0, z: 0 };
  camera.position.set(s.x - 60, welt.boden(s.x - 60, s.z + 70) + 30, s.z + 70);
  camera.lookAt(s.x, welt.boden(s.x, s.z) + 5, s.z);
  welt.update(camera.position);
  const tick = () => { if (gestartet) return; renderer.render(scene, camera); requestAnimationFrame(tick); };
  tick();
}).catch((err) => { console.error(err); torMeldung.textContent = `Karte nicht ladbar: ${err?.message || err}`; });

window.__DM__ = { get room() { return room; }, get welt() { return welt; }, camera, andere, ich };   // für Tests im Browser
