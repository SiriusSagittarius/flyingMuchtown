// Flying Much — Flugspiel über Muchtown (Three.js). Die Kampfmodi stecken noch im Code, siehe KAMPF_SICHTBAR.
// Forward-Renderer + gebackenes-Look-Licht + billige FX = läuft auch auf schwacher GPU.
import './leinwand.js?v=1';                 // muss zuerst kommen (Zeichenflächen für Texturen)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { Net } from './net.js?v=9';
import { AudioManager } from './audio.js?v=17';
import { Music } from './music.js?v=5';
import { Arsenal, buildGrenadeMesh, makeMuzzleFlash } from './arsenal.js?v=98';
import { createBoost } from './boost.js?v=2';
import { createArmory } from './armory.js?v=26';
import { Arsenal2 } from './arsenal2.js?v=39';
import { createBroom, BROOM_SPEED, BROOM_BOOST } from './broom.js?v=10';
import { createAutopilot } from './autopilot.js?v=1';
import { createGuide } from './guide.js?v=16';
import { createWishlist } from './wishlist.js?v=3';
import { createPinnwand } from './pinnwand.js?v=3';
import { createChat } from './chat.js?v=3';
import { createAnsprechen } from './ansprechen.js?v=1';
import { createAufnahme } from './aufnahme.js?v=1';
import { createEnergyBalls } from './energyball.js?v=3';
import { createProjectiles } from './projectiles.js?v=1';
import { createMitschuss } from './mitschuss.js?v=3';
import { createMitfahrer, haengeUnter, setzeAuf } from './mitfahrer.js?v=2';
import { createKnall } from './knall.js?v=1';
import { loadFlyerTemplate, createFlyer, createMuzzleFlash, flickerFlash, CHARACTERS, CHAR_IDS, charId, FIDGETS, ONCE, SPIN_MAX, SPIN_UP, SPIN_DOWN } from './flyer.js?v=11';
import { loadWalker, createWalker, backeFigur, haltungAus, zustandAus } from './walker.js?v=4';
import { MOVE_ANIM, MOVE_THIRD_PERSON } from './flight-moves.js?v=2';
import { createExplore } from './explore.js?v=9';
import { createTouch, isTouchDevice } from './touch.js?v=11';
import { buildAtriumLevel } from './atrium-level.js?v=3';
import { buildOsmLevel, showOsmCredit } from './osm-level.js?v=272';
import { buildKistenfeldLevel, KISTENFELD_HALB, KISTENFELD_SONNE } from './kistenfeld-level.js?v=1';
import { pointInPoly, closestOnPoly, segHitsPoly } from './poly2d.js';
import { NavMap } from './navmap.js?v=13';
import { loadPak } from './zombie-pak.js?v=1';
import { createPickups } from './pickups.js?v=2';
import { fetchTop, submitScore, renderTop } from './highscore.js?v=4';
import { auth } from './auth.js?v=1';
import { createPresence } from './presence.js?v=1';
import { createProfile, VEHICLE_CATALOG, OUTFIT_CATALOG } from './profile.js?v=6';
import { spielstand } from './spielstand.js?v=1';
import { createZimmer } from './zimmer.js?v=11';
import { buildDrohne } from './drohne.js?v=1';
import { applyOutfitToFlyer } from './outfit.js?v=5';
import { createVehicleController, buildHoverModel } from './vehicles.js?v=10';
import { createShopSystem } from './shops-interior.js?v=22';
import { angebotBei, angeboteSetzen, angebotOeffnen } from './angebote.js?v=5';
import { buildOverathTrackLevel } from './track-level.js?v=240';
import { createRaceManager, RACE_TRACKS } from './race.js?v=2';
import { createEventBoardSystem, DELIVERY_JOBS } from './events-boards.js?v=8';
import { createCars } from './cars.js?v=5';
import { createMalbesen, MALBESEN_AN } from './malbesen.js?v=5';

// 3D-Shooter Soldaten-Template (GLTF-Modell mit Skelett & Animationen)
let soldierTemplate = null;
const flyerTemplates = {};            // Mitflieger je Figur (zurzeit nur der Soldat, SoldierBesen.glb), src/flyer.js
let selChar = charId(localStorage.getItem('rod.char'));   // eigene Figur (Standard Soldat)
/** Template der Figur (Soldat als Ersatz, falls eine Figur nicht geladen werden konnte). */
const tmplOf = (c) => flyerTemplates[c] || flyerTemplates.soldat || null;
let zombieTemplate = null;     // echtes Zombie-Modell (verschlüsselt in assets/models/zombie/, siehe README) – fehlt es, gibt es Ersatz-Zombies

// ----------------------------------------------------------------------------
// DOM
// ----------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const canvas = $('game');
/**
 * Ladebild mit Balken. Sven, 26.12.2026: „lieber der Ladebalken ein bisschen länger, aber dafür alles geladen, wenn es losgeht“. Der Balken bleibt, bis die
 * ganze Karte steht, auf der Grafikkarte liegt und die ersten Bilder flüssig laufen (torTick), auch nach dem Klick auf „Gast“.
 * Hinter dem Startmenü bleibt das letzte Bild des Intros stehen (Sven, 16.12.2026), bis gespielt wird.
 */
const LADE_TEILE = {                          // Anteil am Balken (grob nach Dauer) und was darunter steht
  programm: [6, 'Spiel wird geladen'], karte: [44, 'Häuser werden gebaut'], rest: [20, 'Umgebung wird gebaut'], grafik: [18, 'Grafik wird vorbereitet'],
  waffen: [12, 'Waffen werden geladen'], zimmer: [100, 'Dein Zimmer wird geladen'],
};
const boot = {
  el: $('boot'), bar: $('boot-bar'), status: $('boot-status'), video: $('boot-video'), zeile: $('ladezeile'),
  teile: {}, anteil: 0,
  raum: 0,                                    // > 0: das Zimmer lädt, so lange zeigt der Balken dessen Stand
  /** Neuer Ladevorgang aus diesen Teilen (LADE_TEILE), der Balken beginnt bei ab (0…1) */
  neu(namen, ab = 0){ this.teile = Object.fromEntries(namen.map((n) => [n, 0])); this.ab = ab; this.anteil = ab; this.zeigen(); },
  /** Teil name ist zu f (0…1) fertig; der Balken läuft nie zurück */
  teil(name, f){
    if (!(name in this.teile) || f <= this.teile[name]) return;
    this.teile[name] = Math.min(1, f);
    let ist = 0, soll = 0;
    for (const n in this.teile) { soll += LADE_TEILE[n][0]; ist += LADE_TEILE[n][0] * this.teile[n]; }
    this.anteil = Math.max(this.anteil, this.ab + (1 - this.ab) * ist / soll);
    this.zeigen();
  },
  zeigen(){
    const offen = this.raum ? 'zimmer' : Object.keys(this.teile).find((n) => this.teile[n] < 1), f = this.raum || this.anteil;
    this.bar.style.transform = `scaleX(${f})`;
    const was = offen === 'karte' && currentMapId !== 'much' ? 'Karte wird gebaut' : LADE_TEILE[offen]?.[1];
    this.status.textContent = offen ? `${was} … ${Math.floor(f * 100)} %` : 'Los geht’s …';
    if (this.zeile) { this.zeile.querySelector('i').style.transform = `scaleX(${this.anteil})`; this.zeile.querySelector('span').textContent = this.status.textContent; }
  },
  /** Mit Balken vor das Spiel legen */
  auf(){
    const k = this.el.classList;
    if (this.el.style.display !== 'none' && !k.contains('hide') && !k.contains('standbild')) return;
    clearTimeout(this.uhr);
    this.el.style.transition = 'none'; this.el.style.display = ''; k.remove('hide', 'standbild'); void this.el.offsetWidth; this.el.style.transition = '';
    this.video?.play?.().catch(() => {});
  },
  /** Startmenü: Balken weg, das angehaltene Intro bleibt dahinter stehen (statt Himmel und Ersatzwiese) */
  standbild(){
    this.auf(); this.festhalten();
    if ($('boot-video')?.classList.contains('ready')) this.el.classList.add('standbild'); else this.weg();
  },
  /** Das letzte Bild des Intros festhalten und das Video ganz beenden: Verschwände es erst beim Losspielen, stockte das Spiel kurz danach */
  festhalten(){
    const v = this.video; if (!v?.videoWidth || !v.classList.contains('ready')) return;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.id = v.id; c.className = v.className;
    try { c.getContext('2d').drawImage(v, 0, 0); } catch { return; }
    v.pause(); v.replaceWith(c); v.removeAttribute('src'); v.load(); this.video = null;
  },
  weg(){
    if (this.el.classList.contains('hide')) return;
    this.el.classList.add('hide'); this.video?.pause();
    this.uhr = setTimeout(() => { this.el.style.display = 'none'; }, 700);
  },
};
const ui = {
  start: $('start'), pause: $('pause'), gameover: $('gameover'),
  score: $('score'), combo: $('combo'),
  healthNum: $('healthNum'), healthFill: $('healthFill'),
  ammoNum: $('ammoNum'), ammoRes: $('ammoRes'), wave: $('wave').querySelector('.num'),
  weaponName: $('weaponName'), grenadeNum: $('grenadeNum'),
  reloadHint: $('reloadHint'), crosshair: $('crosshair'), banner: $('banner'), damageFlash: $('damageFlash'),
  popups: $('popups'), hitmarker: $('hitmarker'), finalScore: $('finalScore'), record: $('record'),
  sniperScope: $('sniperScope'), sniperScopeImg: $('sniperScopeImg'),
  stanceWrap: $('stanceWrap'), stanceIcon: $('stanceIcon'), stanceLabel: $('stanceLabel'),
};
const audio = new AudioManager();
const music = new Music();   // Menü-Track + Hauptspiel-Schleife (src/music.js)
// Browser erlauben Ton erst nach einer Nutzer-Geste → beim ersten Klick/Tastendruck freischalten
// (auf dem Handy zählt erst das Loslassen des Fingers als Geste: pointerup/touchend)
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(ev, () => { audio.ensure(); music.unlock(audio.ctx); }, true);

// ----------------------------------------------------------------------------
// Renderer / Szene / Kamera  (leicht: kein Deferred, kein teures Post)
// ----------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// Auflösung: Start mit höchstens 1 Pixel je CSS-Pixel; danach regelt resCtl (unten) nach gemessener GPU-Zeit nach
const MAX_PR = Math.min(window.devicePixelRatio || 1, 2);
const MIN_PR = Math.min(MAX_PR, 0.6);
const FIXED_PR = parseFloat(localStorage.getItem('rod.res'));      // optional fest: localStorage 'rod.res' = z. B. 1
renderer.setPixelRatio(FIXED_PR > 0 ? Math.min(FIXED_PR, 2) : Math.min(MAX_PR, 1));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;   // r183 stellt PCFSoft beim ersten Bild ohnehin hierauf um (sonst passen vorab übersetzte Shader nicht)
// Ruhige Schatten, Teil 1 (Teil 2: sonneMitfuehren): three.js würfelt die fünf Proben je Bildpunkt aus, das Muster klebt am Bildschirm und krabbelt
// beim Gehen über den Boden. Hier fest statt gewürfelt; am Rand der Schattenkarte (90 m) laufen die Schatten weich aus, statt aufzutauchen.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment
  .replaceAll('interleavedGradientNoise( gl_FragCoord.xy ) * PI2', '0.0')
  .replace(/(float getShadow\( sampler2DShadow[\s\S]*?)(return mix\( 1\.0, shadow, shadowIntensity \);)/,
    '$1vec2 rand = abs( shadowCoord.xy * 2.0 - 1.0 ); shadow = mix( shadow, 1.0, smoothstep( 0.86, 0.99, max( rand.x, rand.y ) ) );\n$2');

const scene = new THREE.Scene();
const HORIZON = new THREE.Color('#f0a24e');           // Dämmerungs-Horizont (Sky-Bottom)
const FOGC = new THREE.Color('#e0894e');
scene.fog = new THREE.FogExp2(FOGC, 0.0108);          // Dunst vereinheitlicht Palette + blendet Horizont weich

const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.05, 500);
camera.position.set(0, 1.7, 8);
scene.add(camera);

// Himmelskuppel (Gradient-Shader, sehr billig)
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(300, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top:{value:new THREE.Color('#1a2452')}, mid:{value:new THREE.Color('#7a3b6e')}, bot:{value:FOGC},
      sunDir:{value:new THREE.Vector3(-0.42,0.06,-0.9).normalize()}, sunCol:{value:new THREE.Color('#ffdca6')},
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec3 vDir; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol;
      void main(){
        float h = vDir.y;
        vec3 col = h < 0.32 ? mix(bot, mid, smoothstep(-0.05,0.32,h)) : mix(mid, top, smoothstep(0.32,1.0,h));
        float glow = pow(max(dot(vDir, sunDir),0.0), 7.0);
        col += sunCol * glow * 0.7;
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0; // Dither gegen Banding
        gl_FragColor = vec4(col,1.0);
      }`,
  })
);
scene.add(sky);

// Mini-Sonnenscheibe am Horizont (additiver Glow-Sprite) → Blickzentrum + Licht-Motivation
const glowTex = (()=>{ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
  const gr=g.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,'rgba(255,242,214,1)'); gr.addColorStop(0.22,'rgba(255,208,150,0.75)'); gr.addColorStop(1,'rgba(255,170,110,0)');
  g.fillStyle=gr; g.fillRect(0,0,128,128); return new THREE.CanvasTexture(c); })();
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
sunSprite.position.set(-0.42,0.055,-0.9).normalize().multiplyScalar(260); sunSprite.scale.set(130,130,1);
scene.add(sunSprite);
// Himmel + Sonnenscheibe wandern mit der Kamera (große Karten: sonst verlässt man die Himmelskugel)
const skyRig = new THREE.Group();
scene.add(skyRig); skyRig.add(sky, sunSprite);
sky.renderOrder = -1;

// Licht: Hemisphäre (Ambient-Look) + warme Sonne mit Schatten
const hemi = new THREE.HemisphereLight('#8ea0cc', '#2a2438', 0.62);
scene.add(hemi);
const amb = new THREE.AmbientLight('#2a2438', 0.34); scene.add(amb);   // kühles Füll-Ambient → farbige Schatten
const sun = new THREE.DirectionalLight('#ff9d5c', 3.0);
sun.position.set(-60, 22, -40);   // flach von hinten-links → lange Schatten, Kantenlicht
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 220;
sun.shadow.camera.left = -90; sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -90;
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
// Ruhige Schatten, Teil 2: Die Sonne wandert mit dem Spieler, aber nur um ganze Punkte der Schattenkarte (18 cm). Vorher rückte sie um Bruchteile
// davon weiter, dabei sprangen bei jedem Schritt alle Schattenkanten.
const SONNE_AB = { desert: [40, 48, -40], night: [-30, 38, -30], much: [50, 75, -50], kistenfeld: KISTENFELD_SONNE.clone().multiplyScalar(80).toArray() };
SONNE_AB.osm = SONNE_AB.much_overath = SONNE_AB.wersch = SONNE_AB.much;
const _sAb = new THREE.Vector3(), _sX = new THREE.Vector3(), _sY = new THREE.Vector3(), _sZ = new THREE.Vector3();
function sonneMitfuehren(ort){
  _sAb.fromArray(SONNE_AB[currentMapId] || [-60, 20.3, -40]);
  _sZ.copy(_sAb).normalize(); _sX.set(0, 1, 0).cross(_sZ).normalize(); _sY.crossVectors(_sZ, _sX);   // Achsen der Schattenkarte
  const q = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x;
  const x = Math.round(ort.dot(_sX) / q) * q, y = Math.round(ort.dot(_sY) / q) * q, z = Math.round(ort.dot(_sZ));
  sun.target.position.set(0, 0, 0).addScaledVector(_sX, x).addScaledVector(_sY, y).addScaledVector(_sZ, z);
  sun.position.copy(sun.target.position).add(_sAb);
  sun.target.updateMatrixWorld();
}

// ----------------------------------------------------------------------------
// Prozedurale Texturen (Canvas → keine Dateien, kein Copyright)
// ----------------------------------------------------------------------------
function noiseCanvas(size, base, spec, cb){
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0,0,size,size);
  cb(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const groundTex = noiseCanvas(256, '#c68a4e', null, (g,s)=>{
  // weiche, tonwertarme Flecken (±~8% Helligkeit), große Skala statt buntem Rauschen
  for(let i=0;i<260;i++){ const x=Math.random()*s,y=Math.random()*s,r=6+Math.random()*22;
    g.fillStyle = Math.random()<0.5 ? 'rgba(90,60,30,0.10)' : 'rgba(235,195,140,0.10)';
    g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
  for(let i=0;i<420;i++){ g.fillStyle='rgba(70,50,28,0.16)'; const x=Math.random()*s,y=Math.random()*s;
    g.beginPath(); g.arc(x,y,Math.random()*1.2,0,7); g.fill(); }
});
groundTex.repeat.set(18,18);
// Gebäude-Diffus: dunkel, ruhige großflächige Variation (kein Camo-Rauschen)
const wallDiff = noiseCanvas(128, '#3a3230', null, (g,s)=>{
  for(let i=0;i<44;i++){ g.fillStyle = Math.random()<0.5?'rgba(20,16,15,0.28)':'rgba(84,72,64,0.14)';
    const x=Math.random()*s,y=Math.random()*s,r=10+Math.random()*30; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
});
// Emissive-Map: schwarz + orange glühende Fenster-Reihen (Theme-Wärme + Fokuspunkte)
const wallEmis = noiseCanvas(128, '#000000', null, (g,s)=>{
  const cols=5, rows=5, pad=12, w=(s-pad*2)/cols, h=(s-pad*2)/rows;
  for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){ if(Math.random()<0.45) continue;   // ~45% aus → Rhythmus statt Raster
    const ww=w*(0.5+Math.random()*0.28), hh=h*(0.55+Math.random()*0.3);
    const x=pad+c*w+(w-ww)/2, y=pad+r*h+(h-hh)/2;
    let core='rgba(255,158,61,1)', frame='rgba(150,70,15,1)';                          // sattes Warm-Orange, dunkler Rahmen (nicht ausgebrannt)
    const t=Math.random(); if(t<0.03){ core='rgba(130,180,110,1)'; frame='rgba(34,72,30,1)'; } else if(t<0.05){ core='rgba(225,110,150,1)'; frame='rgba(100,32,64,1)'; }  // grün/pink seltener + entsättigt (Fix #3)
    g.fillStyle=frame; g.fillRect(x,y,ww,hh);
    g.fillStyle=core;  g.fillRect(x+ww*0.18,y+hh*0.18,ww*0.64,hh*0.64); }
});
// Kontakt-Schatten-Textur (Feinde + Props) — früh definiert, damit die Welt sie nutzen kann
const blobTex = (()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d');
  const grd=g.createRadialGradient(32,32,2,32,32,32); grd.addColorStop(0,'rgba(0,0,0,.5)'); grd.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=grd; g.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
const matBarrel = new THREE.MeshStandardMaterial({ color:'#5a4a2e', roughness:.6, metalness:.4 });

// ----------------------------------------------------------------------------
// Welt & Karten-System (6 verschiedene Einsatzgebiete inkl. Atrium & OSM)
// ----------------------------------------------------------------------------
export const MAP_CONFIGS = [
  {
    id: 'much',
    name: 'Much City (Hauptkarte)',
    type: 'Norma & Penny · Schulstraße · REWE & Aldi · Fatimakapelle · Schmerbachstraße',
    badge: 'Level 1 · Offen',
    minLevel: 1,
    desc: 'Vollständiger Kernbereich von Much City mit Banken (VR-Bank & Kreissparkasse), Event-Tafeln (Kirchplatz, Spielhalle, Rathaus), Billardhalle, Läden, Lieferjobs & Rennstrecken.',
    thumb: 'ui/map_much.svg',
  },
  {
    id: 'much_overath',
    name: 'Rennstrecke Much → Overath',
    type: 'Gesperrte 12-km-Strecke (B484 / L312)',
    badge: 'Ab Level 2',
    minLevel: 2,
    desc: 'Abgesperrte Überland-Rennstrecke von Much Hauptstraße über 12 km echte Bergische Hügel bis nach Overath.',
    thumb: 'ui/map_much.svg',
  },
  {
    id: 'golfplatz',
    name: 'Golfplatz (Burg Overbach)',
    type: 'Eigene Map · Buggy-Rennen & Golf',
    badge: 'Ab Level 3',
    minLevel: 3,
    comingSoon: true,
    desc: 'Eigene Golfplatz-Karte mit Golfbuggy-Kursen und spielbarem Minigame direkt auf den Bahnen.',
    thumb: 'ui/map_much.svg',
  },
  {
    id: 'boevingen',
    name: 'Gewerbegebiet Bövingen',
    type: 'Eigene Map · Skateboard & Inliner',
    badge: 'Ab Level 4',
    minLevel: 4,
    comingSoon: true,
    desc: 'Eigene Gewerbegebiet-Karte für Skateboard, Inline-Skates, Hallen-Kurierjobs & Sprints.',
    thumb: 'ui/map_much.svg',
  },
  {
    id: 'reichenstein',
    name: 'Reichenstein',
    type: 'Eigene Map · Bergdorf',
    badge: 'Ab Level 5',
    minLevel: 5,
    comingSoon: true,
    desc: 'Eigenständige Region Reichenstein mit kurvigen Anstiegen & Zeitrennen.',
    thumb: 'ui/map_much.svg',
  },
  {
    id: 'sommerhausen',
    name: 'Sommerhausen',
    type: 'Eigene Map · Höhen-Gebiet',
    badge: 'Ab Level 6',
    minLevel: 6,
    comingSoon: true,
    desc: 'Eigenständige Karte Sommerhausen oberhalb von Much.',
    thumb: 'ui/map_much.svg',
  },
  {
    id: 'sunset',
    name: 'Dämmerungs-Stadt',
    type: 'Stadt-Arena',
    badge: 'Ab Level 9',
    minLevel: 9,
    desc: 'Wolkenkratzer im warmen Abendrot mit Kisten & Sandsack-Stellungen.',
    thumb: 'ui/maps/sunset.png',
  },
  {
    id: 'atrium',
    name: 'Luxus-Atrium',
    type: 'Wolkenkratzer (4 Etagen & Antigrav)',
    badge: 'Ab Level 9',
    minLevel: 9,
    desc: 'Mehrstöckiges Atrium mit Carrara-Marmor, Gold-Geländern und Antigravity-Schächten.',
    thumb: 'ui/maps/atrium.png',
  },
  {
    id: 'osm',
    name: 'OpenStreetMap 3D (Berlin)',
    type: 'Potsdamer Platz Berlin (Overpass API)',
    badge: 'Ab Level 10',
    minLevel: 10,
    desc: 'Reale 3D-Stadtkulisse aus OpenStreetMap-Daten mit Bahntower.',
    thumb: 'ui/maps/osm.png',
  },
  {
    id: 'warehouse',
    name: 'Industrie-Lagerhalle',
    type: 'CQB-Hangar',
    badge: 'Ab Level 10',
    minLevel: 10,
    desc: 'Überdachte Fabrikhalle mit Betonboden, Regalen & Fässern.',
    thumb: 'ui/maps/warehouse.png',
  },
  {
    id: 'desert',
    name: 'Wüsten-Außenposten',
    type: 'Offroad-Dünen',
    badge: 'Ab Level 10',
    minLevel: 10,
    desc: 'Weitläufige Wüste mit Sanddünen, Betonbunkern und Wachtürmen.',
    thumb: 'ui/maps/desert.png',
  },
  {
    id: 'night',
    name: 'Nacht-Einsatz',
    type: 'Taktische Mitternacht',
    badge: 'Ab Level 10',
    minLevel: 10,
    desc: 'Urbane Stadt bei Mitternacht mit blauem Mondschein.',
    thumb: 'ui/maps/night.png',
  },
];

// Beim Start immer in Much City beginnen (andere Karten erst ab höherem Level).
if (localStorage.getItem('rod.defaultMap') !== 'much_city_v1') {
  localStorage.setItem('rod.map', 'much');
  localStorage.setItem('rod.defaultMap', 'much_city_v1');
}
let currentMapId = localStorage.getItem('rod.map') || 'much';
let yaw = Math.PI, pitch = 0, ads = false, firing = false;
let stance = 'stand'; // 'stand' | 'crouch' | 'prone'
const STAND_HEIGHT = 1.70;
const CROUCH_HEIGHT = 1.08;
const PRONE_HEIGHT = 0.45;
const player = { hp: 100, maxHp: 100, vy: 0, onGround: true, height: STAND_HEIGHT, targetHeight: STAND_HEIGHT, radius: 0.4 };
let mapSpawn = { x: 0, z: 8, yaw: Math.PI };   // Startpunkt der aktuellen Karte (auch für Neustart)
let mapLoadToken = 0;
let terrainAt = null;                         // (x,z,fuss) => Geländehöhe der aktuellen Karte (NRW-Kulissen), null = flach; fuss = eigene Fußhöhe, damit unter Brücken der Boden darunter zählt
let trackData = null;                         // { roads, shops, checkpoints, clampToTrack } der aktuellen Karte
let pendingRaceId = null;                     // nach Kartenwechsel automatisch Rennen starten
function groundAt(x, z, fuss) { return terrainAt ? terrainAt(x, z, fuss) : 0; }
let mapTick = null;                           // (camera) => void, z. B. Detailstufen der Much-Kulisse, je Bild
let kistenfeld = null;                        // Deathmatch-Karte (src/kistenfeld-level.js): Farbkleckse, Zielscheiben
// Deathmatch im Kistenfeld: läuft gerade? Zielscheiben-Treffer, eigene Klecksfarbe, Takt der Punktetafel
let dmActive = false, dmZiele = 0, dmFarbe = 0, dmBoardT = 0;
// Deathmatch spielt auf Wersch (DM_KARTE). Startplätze aus assets/nrw/wersch/dm.json (tools/dm_karte.mjs): frei von
// Bäumen und Häusern, weit verteilt. Der Server kennt das Gelände nicht, also sucht der Spieler den Platz selbst aus.
const DM_KARTE = 'wersch';
let dmSpawns = [];
fetch('./assets/nrw/wersch/dm.json').then((r) => r.json()).then((d) => { dmSpawns = d.spawns || []; }).catch(() => {});
/** Startplatz möglichst weit weg von den anderen Spielern. */
function dmSpawnPunkt(){
  const andere = [];
  if (mpActive && net.players) net.players.forEach((p, id) => { if (id !== net.sessionId && !p.dead) andere.push(p); });
  let best = null, bestD = -1;
  for (const s of dmSpawns) {
    let d = 1e9;
    for (const p of andere) d = Math.min(d, Math.hypot(p.x - s[0], p.z - s[2]));
    d += Math.random() * 40;                              // nicht immer derselbe Platz
    if (d > bestD) { bestD = d; best = s; }
  }
  if (!best) return { x: 0, z: 10, yaw: Math.PI };
  return { x: best[0], z: best[2], yaw: Math.atan2(best[0], best[2]) };   // Blick zur Mitte
}
// Schaden im Deathmatch vom Besen aus (Leben 100): Minigun je Kugel, Energieball je Treffer
const DM_MG_DMG = 4, DM_BALL_DMG = 55;
/** Unsichtbarer Trefferkasten für Mitspieler im Deathmatch (Strahlen der Waffen, Minigun und Energiebälle). */
function dmTrefferKasten(){
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
  m.frustumCulled = false;
  return m;
}
/** Kasten an Haltung anpassen: zu Fuß aufrecht (geduckt kleiner), auf dem Besen länglich um Körper und Stiel. */
function dmKastenStellen(a, p){
  const b = a.dmBox;
  if (p.fuss) {
    const auge = FUSS_AUGE[p.gang] || 1.7, fussY = a.fussY ?? (a.head - auge);
    b.scale.set(0.75, auge + 0.15, 0.75); b.position.set(0, fussY + (auge + 0.15) / 2, 0); b.rotation.set(0, 0, 0);
  } else {
    b.scale.set(0.9, 1.3, 1.5); b.position.set(0, a.head - 0.75, 0); b.rotation.set(0, p.ry - a.g.rotation.y, 0);
  }
  b.updateMatrixWorld(true);
}
const _dmInv = new THREE.Matrix4(), _dmP = new THREE.Vector3();
/** Energieball (Punkt) im Kasten? Mit Schild etwas größer, wie beim Schild-Treffer im Erkundungsflug. */
function dmBoxTrifft(a, pt, schild){
  if (!a.dmBox) return false;
  _dmP.copy(pt).applyMatrix4(_dmInv.copy(a.dmBox.matrixWorld).invert());
  const r = schild ? 0.9 : 0.6;                         // halbe Kante + Ballgröße, in Kasten-Einheiten grob
  return Math.abs(_dmP.x) < r && Math.abs(_dmP.y) < r && Math.abs(_dmP.z) < r;
}
/** Schaden je Treffer im Deathmatch: jede Waffe hat ihren eigenen (vorher machten alle gleich viel), der Kopf zählt doppelt. */
const dmSchaden = (dmg, kopf) => Math.round(dmg * 1.2 * (kopf ? 2 : 1));
const _dmKopf = new THREE.Vector3();
/** Geht der Schuss-Strahl durch den Kopf der Figur? Der Kasten selbst ist breiter und höher als der Körper. */
function dmKopfTrifft(a){
  if (!a?.walker?.g.visible) return false;
  if (a.kopfKnochen === undefined) { a.kopfKnochen = null; a.walker.g.traverse((o) => { if (o.isBone && /Head$/.test(o.name)) a.kopfKnochen = o; }); }
  if (!a.kopfKnochen) return false;
  a.kopfKnochen.getWorldPosition(_dmKopf).y += 0.1;
  return ray.ray.distanceToPoint(_dmKopf) < 0.2;
}
/** Spieler an einen Deathmatch-Startplatz setzen (auf den Boden). */
function dmAnStartplatz(){
  const s = dmSpawnPunkt();
  camera.position.set(s.x, groundAt(s.x, s.z) + player.height, s.z);
  yaw = s.yaw; pitch = 0; player.vy = 0;
}
let nav = null;                               // Karte & Navi (src/navmap.js), wird unten angelegt
const obstacles = []; // {minX,maxX,minZ,maxZ,minY,maxY,top} — alle Deckung, für 3D-Kollision
const floorPlates = []; // {minX,maxX,minZ,maxZ,y,label} — begehbare Etagen-Böden
const liftZones = []; // {minX,maxX,minZ,maxZ,minY,maxY,liftForce,label} — Antigravity-Auftriebszonen
const ARENA = 70;
const LOS_MIN_H = 1.4; // Hindernisse ab ~Schulterhöhe blocken die Sichtlinie; kleine Kisten nicht

// Spielflächen: Much City reicht von Hohr und Gippenstein (West) bis Berghausen und Niederwahn (Ost), von der Fatimakapelle (Nord)
// bis Reichenstein und Loßkittel (Süd). gipfel: Fläche, in der die Rundflüge ihren höchsten Punkt suchen (explore.js).
const BIG_BOUND = {
  much: { x: 1900, z: 1065, minX: -1080, maxX: 1900, minZ: -600, maxZ: 1065, gipfel: { minX: -595, maxX: 675, minZ: -600, maxZ: 275 } },
  much_overath: { x: 10000, z: 5000 },
  wersch: { x: 330, z: 330 },                           // Deathmatch-Karte, Rand wie assets/nrw/wersch/dm.json
};
function getMapBounds() {
  if (currentMapId === 'atrium') return { x: 26, z: 26 };
  if (currentMapId === 'warehouse') return { x: 30, z: 30 };
  if (currentMapId === 'kistenfeld') return { x: KISTENFELD_HALB, z: KISTENFELD_HALB };
  return BIG_BOUND[currentMapId] || { x: ARENA, z: ARENA };
}
function getMapBound() { const b = getMapBounds(); return Math.max(b.x, b.z); }   // größere Halbkante (z. B. für „große Karte?“)

function getFloorHeight(x, z, footY) {
  let highest = groundAt(x, z, footY);
  for (const f of floorPlates) {
    if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
      if (f.y <= footY + 0.45) {
        if (f.y > highest) highest = f.y;
      }
    }
  }
  return highest;
}

const mapGroup = new THREE.Group();
scene.add(mapGroup);

function addObstacle(mesh){
  const b = new THREE.Box3().setFromObject(mesh);
  const o = { minX:b.min.x-0.3, maxX:b.max.x+0.3, minZ:b.min.z-0.3, maxZ:b.max.z+0.3, top:b.max.y };
  obstacles.push(o); return o;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA*2+40, ARENA*2+40),
  new THREE.MeshStandardMaterial({ map:groundTex, roughness:1, metalness:0 })
);
ground.rotation.x = -Math.PI/2; ground.receiveShadow = true;
scene.add(ground);
const worldColliders = [ground];   // statische Trefferziele fürs Schießen

function groundBlob(x,z,r=0.8){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2.4,r*2.4),
    new THREE.MeshBasicMaterial({ map:blobTex, transparent:true, depthWrite:false }));
  m.rotation.x=-Math.PI/2; m.position.set(x,0.02,z); mapGroup.add(m);
}

const matWall = new THREE.MeshStandardMaterial({ map:wallDiff, emissiveMap:wallEmis, emissive:'#ffffff', emissiveIntensity:0.85, roughness:.9, metalness:0, color:'#4a4038' });
const matPerimeter = new THREE.MeshStandardMaterial({ map:wallDiff, roughness:.95, metalness:0, color:'#2b2622' });
const matCrate = new THREE.MeshStandardMaterial({ color:'#7a5330', roughness:.8, metalness:0 });
const matBag = new THREE.MeshStandardMaterial({ color:'#8a7a4a', roughness:1, metalness:0 });
const matBag2 = new THREE.MeshStandardMaterial({ color:'#6e5f36', roughness:1, metalness:0 });

function building(x,z,w,h,d,rot=0,mat=matWall){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
  m.position.set(x, h/2, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true;
  mapGroup.add(m); addObstacle(m); worldColliders.push(m);
  if(mat===matWall){
    const base=new THREE.Mesh(new THREE.BoxGeometry(w+0.4,0.7,d+0.4), matPerimeter); base.position.set(x,0.35,z); base.rotation.y=rot; base.castShadow=base.receiveShadow=true; mapGroup.add(base); worldColliders.push(base);
    const para=new THREE.Mesh(new THREE.BoxGeometry(w+0.5,0.5,d+0.5), matPerimeter); para.position.set(x,h+0.1,z); para.rotation.y=rot; para.castShadow=true; mapGroup.add(para); worldColliders.push(para);
  }
  return m;
}

function crate(x,z,s=1.4){
  const m = new THREE.Mesh(new THREE.BoxGeometry(s,s,s), matCrate);
  m.position.set(x, s/2, z); m.rotation.y = Math.random()*0.5; m.castShadow = m.receiveShadow = true;
  mapGroup.add(m); addObstacle(m); worldColliders.push(m); groundBlob(x,z,s*0.85); return m;
}

function barrel(x,z){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.46,1.4,12), matBarrel);
  m.position.set(x,0.7,z); m.rotation.y=Math.random()*0.6; m.castShadow=m.receiveShadow=true;
  mapGroup.add(m); addObstacle(m); worldColliders.push(m); groundBlob(x,z,0.85); return m;
}

function sandbags(x,z,len=5,rot=0){
  const g = new THREE.Group();
  for(let i=0;i<len;i++){ const b=new THREE.Mesh(new THREE.CapsuleGeometry(0.45,0.7,4,8), i%2?matBag2:matBag);
    b.rotation.z=Math.PI/2; b.position.set(i*0.9-len*0.45,0.45,0); b.castShadow=b.receiveShadow=true; g.add(b);
    const b2=b.clone(); b2.material = i%2?matBag:matBag2; b2.position.y=1.2; b2.position.x+=0.4; g.add(b2); }
  g.position.set(x,0,z); g.rotation.y=rot; mapGroup.add(g); addObstacle(g); worldColliders.push(g); groundBlob(x,z,len*0.5); return g;
}

// Munitionskisten (src/pickups.js): nur im Einzelspieler, füllen die Reserven auf
const crates = createPickups({
  scene, groundAt,
  blocked: (x, z, r) => pointBlocked(x, z, r),
  bounds: () => getMapBounds(),
  small: () => currentMapId === 'warehouse' || currentMapId === 'atrium',
  onPickup: () => onCratePickup(),
});

// Steht die Karte ganz (gebaut und auf der Grafikkarte)? Bis dahin liegt das Ladebild vor dem Spiel (torTick)
let weltFertig = false, weltDa = Promise.resolve(), weltGut = null;
const REST_MAX = 45000;                       // sehr langsames Gerät: so lange höchstens auf den Rest der Karte warten, er kommt dann beim Spielen dazu
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
/** Ab jetzt wird eine neue Karte geladen. Wer noch auf die alte wartet, wartet auf die neue mit. */
function weltNeu(){
  const alt = weltGut;
  weltFertig = false; weltDa = new Promise((r) => { weltGut = r; });
  if (alt) weltDa.then(alt);
  if (state !== 'boot') boot.neu(['karte', 'rest', ...(dmActive ? ['waffen'] : []), 'grafik']);
}
function weltSteht(marke){
  if (marke !== mapLoadToken || weltFertig) return;
  weltFertig = true;
  for (const n of ['karte', 'rest', 'grafik']) boot.teil(n, 1);
  document.body.classList.remove('laedt');
  const gut = weltGut; weltGut = null; gut?.();
}
/** Rest der Karte abwarten, dann alles auf die Grafikkarte bringen */
async function weltAbschliessen(info, marke){
  boot.teil('karte', 1);
  await Promise.race([info?.rest, warte(REST_MAX)]);
  if (marke !== mapLoadToken) return;
  boot.teil('rest', 1);
  if (dmActive) {                                       // Deathmatch: die Waffen der anderen, sie laden seit der Waffenwahl
    await Promise.race([mitschuss.vorladen(dmWaffen(), (f) => boot.teil('waffen', f)), warte(REST_MAX)]);
    if (marke !== mapLoadToken) return;
    boot.teil('waffen', 1);
  }
  await warmUpGpu(true, (f) => boot.teil('grafik', f));
  if (marke === mapLoadToken && !TOUCH) info?.allesOben?.();
}
function loadMap(mapId = 'much') {
  currentMapId = mapId;
  if (cars.driving) leaveCar();
  cars.clear();                                         // neue Karte: Autos werden nach dem Aufbau neu geparkt
  broom.reset();
  vehicles?.reset();
  race?.stop();
  shops?.clearMarkers();
  trackData = null;
  localStorage.setItem('rod.map', mapId);

  // Vorherige Objekte aufräumen
  while (mapGroup.children.length > 0) {
    const obj = mapGroup.children[0];
    mapGroup.remove(obj);
    if (obj.geometry) obj.geometry.dispose();
    if (obj.userData.dispose) obj.userData.dispose();     // z. B. weitere Detailstufen der Geländekacheln
  }
  mapTick = null;
  nav?.reset();                                         // Ziel/Route gehören zur alten Karte
  obstacles.length = 0;
  floorPlates.length = 0;
  liftZones.length = 0;
  worldColliders.length = 0;
  worldColliders.push(ground);
  crates.clear();
  showOsmCredit(null);
  terrainAt = null;
  ground.visible = true;
  mapGroup.visible = true;                              // NRW-Karten blenden sich beim stückweisen Bau aus (nrw-level.js)
  skyRig.visible = true;                                // das Kistenfeld hat einen eigenen Himmel
  kistenfeld = null;
  const loadToken = ++mapLoadToken;
  weltNeu();

  if (mapId === 'much_overath') {
    buildOverathTrackLevel({
      scene, mapGroup, obstacles, worldColliders, hemi, amb, sun, sunSprite, sky, ground,
      isActive: () => loadToken === mapLoadToken,
      setTerrain: (fn) => { if (loadToken === mapLoadToken) terrainAt = fn; },
      setTick: (fn) => { if (loadToken === mapLoadToken) mapTick = fn; },
    }).then(async (info) => {
      if (!info || loadToken !== mapLoadToken) return;
      trackData = info;
      mapSpawn = { ...info.spawn };
      camera.position.set(mapSpawn.x, groundAt(mapSpawn.x, mapSpawn.z) + player.height, mapSpawn.z);
      yaw = mapSpawn.yaw; pitch = 0;
      player.vy = 0;
      nav?.setLevel({ layers: [], roads: info.roads });
      await weltAbschliessen(info, loadToken);
      if (loadToken !== mapLoadToken) return;
      weltSteht(loadToken);
      if (pendingRaceId === 'much_overath') {               // erst jetzt: sonst liefe der Countdown hinter dem Ladebalken
        pendingRaceId = null;
        startRaceTrack('much_overath', info.checkpoints, info.spawn);
      }
    }).catch((err) => console.warn('Karte:', err)).finally(() => weltSteht(loadToken));

  } else if (mapId === 'atrium') {
    // -------------------------------------------------------------
    // MAP 5: Mehrstöckiges Luxus-Wolkenkratzer-Atrium (4 Etagen + Antigrav)
    // -------------------------------------------------------------
    buildAtriumLevel({
      scene, mapGroup, obstacles, worldColliders, floorPlates, liftZones,
      hemi, amb, sun, sunSprite, sky, ground, camera, player
    });

  } else if (mapId === 'osm' || mapId === 'much' || mapId === 'wersch') {
    // -------------------------------------------------------------
    // MAP 6/7: OpenStreetMap-Kulissen (Potsdamer Platz Berlin / Much) – Daten aus assets/osm/
    // -------------------------------------------------------------
    buildOsmLevel({
      scene, mapGroup, obstacles, worldColliders, floorPlates,
      hemi, amb, sun, sunSprite, sky, ground, camera, player, ARENA: getMapBound(), bounds: getMapBounds(),
      isActive: () => loadToken === mapLoadToken,
      setTerrain: (fn) => { if (loadToken === mapLoadToken) terrainAt = fn; },
      setTick: (fn) => { if (loadToken === mapLoadToken) mapTick = fn; },
      startPunkt: mapId === 'much' ? (profile.spawnPoint || DEFAULT_SPAWN) : null,   // rund um diesen Punkt wird zuerst gebaut
      imSpiel: () => state === 'playing' && !tor.zu,      // läuft das Spiel, baut die Karte in kleineren Häppchen weiter
      melde: (f) => { if (loadToken === mapLoadToken) boot.teil('karte', f); },
      meldeRest: (f) => { if (loadToken === mapLoadToken) boot.teil('rest', f); },
    }, mapId === 'osm' ? 'potsdamer' : mapId).then(async (info) => {
      if (!info || loadToken !== mapLoadToken) return;
      trackData = info;
      mapSpawn = { ...info.spawn };
      if (mapId === 'much') applyProfileSpawnToWorld();
      if (mapId === 'wersch' && dmSpawns.length) mapSpawn = dmSpawnPunkt();   // Deathmatch: freier Platz im Wald
      camera.position.set(mapSpawn.x, groundAt(mapSpawn.x, mapSpawn.z) + player.height, mapSpawn.z); yaw = mapSpawn.yaw; pitch = 0;
      player.vy = 0;
      nav?.setLevel({ layers: info.mapLayers, roads: info.roads, kreisel: info.kreisel });   // Luftbild + Straßen für Karte & Navi
      placeCars(info.roads);                              // Autos am Straßenrand nahe dem Startpunkt
      if (info.shops) {
        shops?.setShops(info.shops, groundAt);
        shops?.setMarkersVisible(profile.showShops);
      }
      angeboteSetzen(info.shops, groundAt);              // echte Seiten der Läden (angebote.js), andere Karten: keine
      eventBoards?.buildBoardsForMap(mapId);
      if (explore?.active) explore.setup(currentMapId, getMapBounds(), info.roads || []);
      // Gegner der laufenden Welle an den Startpunkt holen (große Karten: alle, sonst nur die in Häusern)
      const big = getMapBound() > 120;
      for (const e of enemies) {
        if (e.dead || (!big && !pointBlocked(e.g.position.x, e.g.position.z, 1.2))) continue;
        const p = freeSpotNear(mapSpawn.x, mapSpawn.z); e.g.position.set(p.x, groundAt(p.x, p.z), p.z);
      }
      await weltAbschliessen(info, loadToken);
      if (loadToken !== mapLoadToken) return;
      weltSteht(loadToken);
      if (pendingRaceId && pendingRaceId !== 'much_overath') {
        const rid = pendingRaceId; pendingRaceId = null;
        startRaceTrack(rid);
      }
      zimmerVorladen();
    }).catch((err) => console.warn('Karte:', err)).finally(() => weltSteht(loadToken));

  } else if (mapId === 'kistenfeld') {
    // -------------------------------------------------------------
    // Deathmatch-Karte: bunte Kisten zum Draufspringen und Verstecken (src/kistenfeld-level.js)
    // -------------------------------------------------------------
    kistenfeld = buildKistenfeldLevel({ scene, mapGroup, obstacles, worldColliders, floorPlates, hemi, amb, sun, skyRig, ground });
    mapTick = kistenfeld.tick;

  } else if (mapId === 'warehouse') {
    floorPlates.push({ minX: -60, maxX: 60, minZ: -60, maxZ: 60, y: 0, label: 'Lagerhalle Boden' });
    // -------------------------------------------------------------
    // MAP 2: Industrie-Lagerhalle CQB (aus 3D-Shooter)
    // -------------------------------------------------------------
    ground.material.map = null;
    ground.material.color.set('#3a3e47');
    ground.material.roughness = 0.85;

    scene.fog = new THREE.FogExp2('#202532', 0.005);
    hemi.color.set('#c0d2ee');
    hemi.groundColor.set('#3a3e47');
    hemi.intensity = 1.4;
    amb.color.set('#4a5266');
    amb.intensity = 1.1;
    sun.color.set('#fff2d8');
    sun.intensity = 2.4;
    sun.position.set(0, 12, 0);
    sunSprite.visible = false;
    sky.material.uniforms.sunCol.value.set('#000000');

    sky.material.uniforms.top.value.set('#161a24');
    sky.material.uniforms.mid.value.set('#202532');
    sky.material.uniforms.bot.value.set('#2a3040');

    const H = 14, W = 64;
    // 4 Hallenwände
    building(0, -W/2, W, H, 2, 0, matPerimeter);
    building(0,  W/2, W, H, 2, 0, matPerimeter);
    building(-W/2, 0, 2, H, W, 0, matPerimeter);
    building( W/2, 0, 2, H, W, 0, matPerimeter);

    // Decke
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(W, 1, W), new THREE.MeshStandardMaterial({ color: '#1e2126', roughness: 1 }));
    ceil.position.y = H + 0.5; mapGroup.add(ceil);

    // Decken-Lichtpaneele
    const panelMat = new THREE.MeshStandardMaterial({ color: '#fff4d0', emissive: '#ffdca0', emissiveIntensity: 1.2 });
    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 7), panelMat);
        panel.position.set(gx * 18, H - 0.3, gz * 18);
        mapGroup.add(panel);
      }
    }

    const whLight1 = new THREE.PointLight('#ffe4b5', 2.8, 48, 1.2);
    whLight1.position.set(-10, 11, -8); mapGroup.add(whLight1);
    const whLight2 = new THREE.PointLight('#ffe4b5', 2.8, 48, 1.2);
    whLight2.position.set(10, 11, 8); mapGroup.add(whLight2);

    // Stützpfeiler
    const matPillar = new THREE.MeshStandardMaterial({ color: '#383c44', roughness: 0.8, metalness: 0.3 });
    for (const px of [-16, 16]) {
      for (const pz of [-16, 16]) {
        building(px, pz, 1.6, H, 1.6, 0, matPillar);
      }
    }

    // Regale & Kisten-Labyrinth
    for (let i = -18; i <= 18; i += 12) {
      if (Math.abs(i) < 4) continue;
      building(i, -6, 2, 6, 14, 0, matWall);
      building(i, 12, 2, 6, 14, 0, matWall);
    }
    crate(-6, -2, 1.8); crate(-6, 3, 1.5); crate(8, -10, 1.6); crate(12, 4, 2.0); crate(-14, 8, 1.5);
    barrel(-2, -6); barrel(-3, -7); barrel(5, 2); barrel(6, 3); barrel(-8, 10);
    sandbags(0, -14, 6, 0); sandbags(0, 14, 6, 0);

  } else if (mapId === 'desert') {
    // -------------------------------------------------------------
    // MAP 3: Wüsten-Außenposten (aus 3D-Shooter Offroad)
    // -------------------------------------------------------------
    ground.material.map = null;
    ground.material.color.set('#c89852');
    ground.material.roughness = 1.0;

    scene.fog = new THREE.FogExp2('#c49454', 0.0032);
    hemi.color.set('#ffdca0');
    hemi.groundColor.set('#5a3a18');
    hemi.intensity = 0.85;
    amb.color.set('#6a4820');
    amb.intensity = 0.4;
    sun.color.set('#fff2c8');
    sun.intensity = 3.4;
    sun.position.set(40, 50, -40);
    sunSprite.visible = true;
    sunSprite.material.color.set('#ffffff');
    sunSprite.position.set(0.3, 0.4, -0.85).normalize().multiplyScalar(260);
    sky.material.uniforms.sunCol.value.set('#ffdca6');

    sky.material.uniforms.top.value.set('#3a6cb0');
    sky.material.uniforms.mid.value.set('#c4924a');
    sky.material.uniforms.bot.value.set('#d8a860');

    // Umfassungswälle
    building(0, -ARENA, ARENA*2, 6, 3, 0, matBag);
    building(0,  ARENA, ARENA*2, 6, 3, 0, matBag);
    building(-ARENA, 0, 3, 6, ARENA*2, 0, matBag);
    building( ARENA, 0, 3, 6, ARENA*2, 0, matBag);

    // Bunker & Wachtürme
    const matBunker = new THREE.MeshStandardMaterial({ color: '#7a7062', roughness: 0.95 });
    building(-24, -20, 14, 5, 12, 0.2, matBunker);
    building( 26,  22, 16, 5, 14, -0.3, matBunker);
    building( 28, -24, 6, 12, 6, 0, matBunker);
    building(-28,  26, 6, 12, 6, 0, matBunker);

    sandbags(-8, -8, 7, 0.4); sandbags(10, 8, 8, -0.6); sandbags(-14, 16, 6, 1.1);
    sandbags(16, -14, 6, -0.8); sandbags(0, -22, 9, 0); sandbags(0, 22, 9, 0);

    for (let i = 0; i < 22; i++) {
      const rx = (Math.random()*2-1)*ARENA*0.75, rz = (Math.random()*2-1)*ARENA*0.75;
      if (Math.hypot(rx, rz) < 12) continue;
      crate(rx, rz, 1.2 + Math.random()*1.0);
    }
    barrel(-10, -5); barrel(-12, -4); barrel(12, 6); barrel(14, 7);

  } else if (mapId === 'night') {
    // -------------------------------------------------------------
    // MAP 4: Nacht-Einsatz
    // -------------------------------------------------------------
    ground.material.map = null;
    ground.material.color.set('#141720');
    ground.material.roughness = 0.6;

    scene.fog = new THREE.FogExp2('#060a14', 0.007);
    hemi.color.set('#3a5488');
    hemi.groundColor.set('#060912');
    hemi.intensity = 0.55;
    amb.color.set('#080d1a');
    amb.intensity = 0.35;
    sun.color.set('#6a8cc8');
    sun.intensity = 1.4;
    sun.position.set(-30, 40, -30);
    sunSprite.visible = true;
    sunSprite.material.color.set('#aaccff');
    sunSprite.position.set(-0.35, 0.65, -0.68).normalize().multiplyScalar(260);
    sky.material.uniforms.sunCol.value.set('#223866');

    sky.material.uniforms.top.value.set('#010308');
    sky.material.uniforms.mid.value.set('#090e20');
    sky.material.uniforms.bot.value.set('#060a14');

    building(0, -ARENA, ARENA*2, 8, 2, 0, matPerimeter);
    building(0,  ARENA, ARENA*2, 8, 2, 0, matPerimeter);
    building(-ARENA, 0, 2, 8, ARENA*2, 0, matPerimeter);
    building( ARENA, 0, 2, 8, ARENA*2, 0, matPerimeter);

    building(-28,-24,16,14,14); building(30,-30,20,18,16); building(34,28,14,12,20);
    building(-34,30,18,16,12); building(-6,38,10,11,10); building(20,6,8,9,8);

    for (let i = 0; i < 20; i++) {
      const rx = (Math.random()*2-1)*ARENA*0.75, rz = (Math.random()*2-1)*ARENA*0.75;
      if (Math.hypot(rx, rz) < 10) continue;
      crate(rx, rz, 1.2 + Math.random()*1.0);
    }
    sandbags(-10,-14,6,0.3); sandbags(14,10,5,-0.5); sandbags(-20,18,7,0.9); sandbags(8,-26,6,0);
    barrel(-6,-8); barrel(-4.5,-9); barrel(10,-6); barrel(9,-4.5);

  } else {
    // -------------------------------------------------------------
    // MAP 1: Dämmerungs-Stadt (Standard)
    // -------------------------------------------------------------
    ground.material.map = groundTex;
    ground.material.color.set('#ffffff');
    ground.material.roughness = 1.0;

    scene.fog = new THREE.FogExp2('#e0894e', 0.0108);
    hemi.color.set('#8ea0cc');
    hemi.groundColor.set('#2a2438');
    hemi.intensity = 0.62;
    amb.color.set('#2a2438');
    amb.intensity = 0.34;
    sun.color.set('#ff9d5c');
    sun.intensity = 3.0;
    sun.position.set(-60, 22, -40);
    sunSprite.visible = true;
    sunSprite.material.color.set('#ffffff');
    sunSprite.position.set(-0.42, 0.055, -0.9).normalize().multiplyScalar(260);
    sky.material.uniforms.sunCol.value.set('#ffdca6');

    sky.material.uniforms.top.value.set('#1a2452');
    sky.material.uniforms.mid.value.set('#7a3b6e');
    sky.material.uniforms.bot.value.set('#e0894e');

    building(0, -ARENA, ARENA*2, 8, 2, 0, matPerimeter);
    building(0,  ARENA, ARENA*2, 8, 2, 0, matPerimeter);
    building(-ARENA, 0, 2, 8, ARENA*2, 0, matPerimeter);
    building( ARENA, 0, 2, 8, ARENA*2, 0, matPerimeter);

    building(-28,-24,16,12,14); building(30,-30,20,16,16); building(34,28,14,10,20);
    building(-34,30,18,14,12); building(-6,38,10,9,10); building(20,6,8,7,8);

    const sRng = (()=>{ let s=1337; return ()=> (s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff; })();
    for(let i=0;i<26;i++){ const x=(sRng()*2-1)*ARENA*0.8, z=(sRng()*2-1)*ARENA*0.8;
      if(Math.hypot(x,z)<10) continue; crate(x,z, 1.1+sRng()*1.1); }
    sandbags(-10,-14,6,0.3); sandbags(14,10,5,-0.5); sandbags(-20,18,7,0.9); sandbags(8,-26,6,0);
    barrel(-6,-8); barrel(-4.5,-9); barrel(10,-6); barrel(9,-4.5); barrel(-13,3); barrel(15,3); barrel(2,-16); barrel(-2,-15);
    crate(-9,-6,1.5); crate(12,-6,1.6); crate(-15,-2,1.3);
  }

  if (floorPlates.length === 0 && mapId !== 'osm' && mapId !== 'much' && mapId !== 'much_overath' && mapId !== 'wersch') {   // OSM-Karten setzen ihren Boden selbst
    floorPlates.push({ minX: -ARENA*2, maxX: ARENA*2, minZ: -ARENA*2, maxZ: ARENA*2, y: 0, label: 'Boden' });
  }

  if (mapId === 'warehouse' || mapId === 'atrium') mapSpawn = { x: 0, z: 12, yaw: 0 };
  else if (mapId === 'osm' || mapId === 'much' || mapId === 'much_overath' || mapId === 'wersch') mapSpawn = { x: 0, z: 10, yaw: Math.PI };   // nach dem Laden der OSM-Daten ersetzt
  else if (mapId === 'kistenfeld') mapSpawn = { ...kistenfeld.spawn };
  else mapSpawn = { x: 0, z: 8, yaw: Math.PI };
  camera.position.set(mapSpawn.x, 1.7, mapSpawn.z);
  yaw = mapSpawn.yaw;
  pitch = 0;
  player.vy = 0;
  player.onGround = true;
  if (!['osm', 'much', 'much_overath'].includes(mapId)) placeCars([]);   // OSM-Karten parken die Autos nach dem Laden
  if (['osm', 'much', 'wersch', 'much_overath'].includes(mapId)) setTimeout(warmUpGpu, 0);      // schon mal die Shader der Figuren, die Karte folgt (weltAbschliessen)
  else setTimeout(() => weltAbschliessen(null, loadToken).finally(() => weltSteht(loadToken)), 0);
}
// ---------- Profil, Coins, Lebenspunkte/Panzerung, Fahrzeuge, Geschäfte & Rennen ----------
const profile = createProfile();
let lastImpactAt = 0;
function applyCrashDamage(dmg, msg) {
  const now = performance.now();
  if (now - lastImpactAt < 900 || state !== 'playing') return;
  lastImpactAt = now;
  const dead = profile.takeDamage(dmg);
  damageFeedback();
  audio.play?.('hit_metal', { volume: 0.45, pitch: 0.7 });
  if (dead) {
    profile.respawnVitals();
    showBanner('🚑 ERHOLT – ZURÜCK AUF DIE STRASSE');
    showToast('Lebenspunkte & Panzerung wiederhergestellt!');
  } else if (msg) {
    showToast(msg, 'leave');
  }
  syncProfileUi();
}
let activeCombatMission = false;
const inMuchCityWeaponBan = () => currentMapId === 'much' && !activeCombatMission;

// Startpunkt, wenn noch keiner gewaehlt wurde: die Wohnung an der Hauptstrasse (gleiche Stelle wie der
// Knopf im Startdialog). So fragt das Spiel beim Start nie nach einem Punkt; aendern kann man ihn im Menue.
const DEFAULT_SPAWN = { x: 255, z: -44, yaw: Math.PI, label: 'Hauptstraße / Wohnung' };
function applyProfileSpawnToWorld() {
  const sp = profile.spawnPoint || DEFAULT_SPAWN;         // noch keiner gewählt: die Vorgabe, dort beginnt auch jeder Gast
  if (currentMapId !== 'much') return;
  const B = getMapBounds();
  const minX = (B.minX ?? -B.x) + 4, maxX = (B.maxX ?? B.x) - 4;
  const minZ = (B.minZ ?? -B.z) + 4, maxZ = (B.maxZ ?? B.z) - 4;
  const v = new THREE.Vector3(
    THREE.MathUtils.clamp(sp.x, minX, maxX),
    groundAt(sp.x, sp.z) + player.height,
    THREE.MathUtils.clamp(sp.z, minZ, maxZ),
  );
  pushOutObstacles(v, 1.15);
  mapSpawn = { x: v.x, z: v.z, yaw: Number.isFinite(sp.yaw) ? sp.yaw : Math.PI };
}

function syncProfileUi() {
  const coinsStr = profile.coins.toLocaleString('de-DE');
  const bankStr = profile.bankBalance.toLocaleString('de-DE');
  const lvInfo = profile.levelInfo();
  if ($('coinVal')) $('coinVal').textContent = coinsStr;
  if ($('bankVal')) $('bankVal').textContent = bankStr;
  if ($('lvlBadge')) $('lvlBadge').textContent = `Lv. ${lvInfo.level}`;
  if ($('startCoinsVal')) $('startCoinsVal').textContent = coinsStr;
  if ($('startBankVal')) $('startBankVal').textContent = bankStr;
  if ($('startLevelVal')) $('startLevelVal').textContent = `Level ${lvInfo.level}`;
  if ($('startSpawnPill')) $('startSpawnPill').textContent = profile.spawnPoint?.label || 'Wohnung wählen';
  if ($('garageCoinsLabel')) $('garageCoinsLabel').textContent = `🪙 ${coinsStr} · 🏦 ${bankStr}`;
  const hp = Math.round(profile.hp), maxHp = profile.maxHp;
  const ar = Math.round(profile.armor), maxAr = profile.maxArmor;
  if ($('hudHpNum')) $('hudHpNum').textContent = `${hp} / ${maxHp}`;
  if ($('hudArmorNum')) $('hudArmorNum').textContent = `${ar} / ${maxAr}`;
  const hpFill = $('hudHpFill');
  if (hpFill) {
    const p = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    hpFill.style.width = `${p}%`;
    hpFill.style.background = p <= 30 ? '#ff3b3b' : p <= 60 ? '#ffb300' : 'linear-gradient(90deg, #27c26c, #7ef0c0)';
  }
  const arFill = $('hudArmorFill');
  if (arFill) arFill.style.width = `${Math.max(0, Math.min(100, (ar / maxAr) * 100))}%`;

  const shopBtn = $('shopToggleBtn');
  if (shopBtn) {
    shopBtn.textContent = ohneTaste(profile.showShops ? '🛍️ Läden: AN [U]' : '🛍️ Läden: AUS [U]');
    shopBtn.classList.toggle('on', profile.showShops);
  }

  const onFoot = !vehicles?.active && !broom?.active;
  const vSpec = onFoot
    ? { icon: '🚶', name: 'Zu Fuß' }
    : (VEHICLE_CATALOG.find((v) => v.id === (vehicles?.active || profile.activeVehicle)) || VEHICLE_CATALOG[0]);
  if ($('startVehPill')) $('startVehPill').textContent = `${vSpec.icon} ${vSpec.name}`;
  document.querySelectorAll('#vehBar [data-veh]').forEach((btn) => {
    const id = btn.dataset.veh;
    if (id === 'foot') {
      btn.classList.toggle('on', onFoot);
      btn.classList.remove('locked');
      return;
    }
    const owned = profile.ownsVehicle(id);
    // Das Hoverbike fliegt mit der Besen-Technik: broom.active ist dann auch an, gemeint ist aber der Hoverbike-Knopf
    const activeVeh = (vehicles?.active === id) || (broom?.active && id === (hoverFlug.active ? 'hover' : 'broom'));
    btn.classList.toggle('on', activeVeh);
    btn.classList.toggle('locked', !owned);
    const cat = VEHICLE_CATALOG.find((x) => x.id === id);
    if (cat) btn.title = owned ? `${cat.name} nutzen` : `${cat.name} (${cat.price} 🪙 – in Garage/Fahrschule kaufen)`;
  });
}
profile.onChange(syncProfileUi);

const vehicles = createVehicleController({
  scene, groundAt, audio, renderer,
  onCrash: (dmg) => applyCrashDamage(dmg, '💥 Unfall! Panzerung/HP beschädigt'),
});

const shops = createShopSystem({
  scene,
  profile,
  audio,
  renderer,
  getFlyerTemplate: () => tmplOf(selChar),
  onToast: showToast,
  onProfileApplied: () => { applyMyOutfit(); syncProfileUi(); },
  onVehicleSelected: (id) => {
    if (state === 'playing' && !shops.active) switchVehicle(id);
    syncProfileUi();
  },
  onLeaveToStreet: ({ pos, yaw: exitYaw }) => {
    setPrompt(null);
    camera.position.set(pos.x, groundAt(pos.x, pos.z) + player.height, pos.z);
    yaw = exitYaw;
    pitch = 0;
    syncProfileUi();
    lock();
  },
});

const race = createRaceManager({
  scene, groundAt, profile, audio,
  onBanner: showBanner,
  onToast: showToast,
  onCoinsPopup: (txt) => showPop(txt, true),
  onFinish: () => { syncProfileUi(); },
});

function toggleShopMarkers() {
  const next = !profile.showShops;
  profile.setShowShops(next);
  shops?.setMarkersVisible(next);
  showToast(next ? '🛍️ Läden in Much City werden jetzt angezeigt' : '🛍️ Laden-Anzeige ausgeblendet');
  syncProfileUi();
}

function applyMyOutfit() {
  if (me.f) applyOutfitToFlyer(me.f.model, profile.outfit);
  if (fuss.f && fuss.tmpl?.gebacken) applyOutfitToFlyer(fuss.f.model, profile.outfit);   // zu Fuss dieselbe Figur
}

function switchVehicle(id) {
  if (shops.active || zimmer.active) return;
  if (drohne.aktiv) { drohnenEnde(); return; }       // Drohnenflug: 1 bis 6 holen die Drohne zurück
  if (cars.driving) leaveCar();
  if (id === 'foot') {
    if (hoverFlug.active) {
      player.vy = THREE.MathUtils.clamp(hoverFlugEnde() ?? broom.dismount(), -4, 4);
      player.onGround = false;
    } else if (vehicles.active) {
      const ex = vehicles.dismount();
      camera.position.set(ex.pos.x, groundAt(ex.pos.x, ex.pos.z) + player.height, ex.pos.z);
      yaw = ex.yaw; pitch = 0; player.vy = 0; player.onGround = true;
    } else if (broom.active) {
      player.vy = THREE.MathUtils.clamp(broom.dismount(), -4, 4);
      player.onGround = false;
    }
    if ($('speedVal')) $('speedVal').textContent = '0';
    if ($('speedBarFill')) $('speedBarFill').style.width = '0%';
    if ($('speedVeh')) $('speedVeh').textContent = '🚶 Zu Fuß';
    syncProfileUi();
    return;
  }
  if (!profile.ownsVehicle(id)) {
    const cat = VEHICLE_CATALOG.find((v) => v.id === id);
    showToast(`🔒 ${cat?.name || id} kostet ${cat?.price || 0} 🪙 – schau in die Garage oder Fahrschule!`, 'leave');
    return;
  }
  profile.selectVehicle(id);
  const curPos = vehicles.active ? vehicles.position.clone() : camera.position.clone();
  const curYaw = vehicles.active ? vehicles.heading : yaw;

  if (id === 'broom') {
    if (hoverFlug.active) hoverFlugEnde();
    if (vehicles.active) {
      const ex = vehicles.dismount();
      camera.position.set(ex.pos.x, groundAt(ex.pos.x, ex.pos.z) + player.height + 0.5, ex.pos.z);
      yaw = ex.yaw; pitch = 0;
    }
    if (!broom.active) broom.mount();
  } else if (id === 'hover') {
    if (vehicles.active && vehicles.active !== 'hover') vehicles.dismount();
    if (!hoverFlug.active) hoverFlugStart();
  } else {
    if (hoverFlug.active) hoverFlugEnde();
    else if (broom.active) broom.dismount();
    fly.mgFire = false;
    vehicles.mount(id, curPos, curYaw, camera);
  }
  if ($('speedVal')) $('speedVal').textContent = '0';
  if ($('speedBarFill')) $('speedBarFill').style.width = '0%';
  if ($('speedVeh')) {
    const vSpec = VEHICLE_CATALOG.find((v) => v.id === id);
    $('speedVeh').textContent = vSpec ? `${vSpec.icon} ${vSpec.name}` : '🧹 Hexenbesen';
  }
  syncProfileUi();
}

function startRaceTrack(trackId, customCheckpoints = null, customSpawn = null, opts = {}) {
  const tr = RACE_TRACKS.find((t) => t.id === trackId);
  if (!tr) return;
  const reqLv = tr.mapId === 'much_overath' ? 2 : 1;
  if (profile.level < reqLv) {
    showToast(`🔒 ${tr.name} wird ab Level ${reqLv} freigeschaltet!`);
    return;
  }
  if (tr.mapId !== currentMapId) {
    pendingRaceId = trackId;
    if (state !== 'playing') lock();
    loadMap(tr.mapId);
    return;
  }
  if (tr.id === 'much_overath') {
    if (!customCheckpoints) customCheckpoints = trackData?.checkpoints || null;
    if (!customSpawn) customSpawn = trackData?.spawn || null;
  }
  if (!customCheckpoints && !tr.waypoints) {
    pendingRaceId = trackId;
    loadMap(tr.mapId);
    return;
  }
  const sp = race.start(trackId, customCheckpoints, customSpawn, opts);
  if (!sp) return;
  explore.stop();
  document.body.classList.add('explore', 'cockpit-on');
  if (broom.active) broom.reset();
  if (vehicles.active) vehicles.reset();
  const gy = groundAt(sp.x, sp.z);
  camera.position.set(sp.x, gy + player.height, sp.z);
  yaw = sp.yaw; pitch = 0;
  if (profile.activeVehicle === 'broom') {
    broom.mount();
  } else {
    vehicles.mount(profile.activeVehicle, { x: sp.x, z: sp.z }, sp.yaw, camera);
  }
  syncProfileUi();
  if (state !== 'playing') lock();
}

// Handy/Tablet: Touch-Knöpfe und Neigungssteuerung für den Erkundungsflug (src/touch.js). Auf dem Handy gibt es nur
// diesen Modus, Zombies brauchen Maus und Tastatur.
const TOUCH = isTouchDevice();
if (TOUCH) {
  document.body.classList.add('touch');
  $('hud').before($('vignette'));       // die Anzeige liegt auf dem Handy über den Tasten (index.html), die Randabdunklung soll darunter bleiben
}
const TOUCH_TURN = 1.9;          // rad/s: Drehung bei vollem Joystick-Ausschlag auf dem Besen
const TOUCH_PITCH = 1.1;         // rad/s: Neigen der Nase per Joystick
let jumpArmed = true;            // ✕ (Springen) soll je Antippen einmal auslösen, nicht im Halten dauernd
const touch = createTouch({
  onPause: () => { if (state === 'playing') { state = 'paused'; setOverlay(); showPauseButtons(); } },
  onMove: (move, dir) => broom.startMove(move, dir || ''),
  onNav: () => { if (state === 'playing') openNavMap(); },
  onSpit: () => spit(),                       // kurzes Antippen der Zauber-Taste; Halten feuert die Gatling
  onHud: () => toggleHud(),
  onCam: () => toggleCamView(),
  onBroom: () => toggleBroom(),
  onExit: () => switchVehicle('foot'),
  // ○ und □ zu Fuß: Ducken und die Aktion, die der Hinweis unten gerade anbietet (sonst die Taste F)
  onAction: (what) => {
    if (what === 'crouch') { setStance(stance === 'crouch' ? 'stand' : 'crouch'); return; }
    if (state === 'playing' && activePromptAction) activePromptAction();
  },
});
// Erkundungsflug: Orte entdecken ohne Gegner, allein oder im Team (src/explore.js)
const explore = createExplore({ scene, groundAt, banner: showBanner, chime: () => audio.pickup?.() });
let exploreTeam = false;                     // im Erkundungsraum des Servers (statt Deathmatch-Arena)
let chat = null;                             // Chat im Teamflug (src/chat.js), angelegt bei den Netz-Ereignissen
const BROOM_HELP = $('broomHelp')?.textContent || '';
const BROOM_HELP_EXPLORE = 'W/Rechte Maus: Schub · Shift: Boost · 2x Shift halten: Turbo · G: Übungsgegner zum Rammen · Maus lenkt · S: bremsen · Leertaste/C: hoch/runter · 0: Kamera 3. Person · B: absteigen · 1–6: Fahrzeuge (6: Hoverbike)' + (MALBESEN_AN ? ' · 7: Mal-Besen' : '') + ' · U: Läden · T: Event-Tafel · F: Interagieren · Enter: Chat im Team';
// Vor dem ersten loadMap() anlegen: loadMap, resetRun und gameOver räumen den Besen auf.
// Flugbesen (Taste B, siehe broom.js). In der Ich-Ansicht sieht man die eigene 3D-Figur (selfUpdate).
const broom = createBroom({
  camera, audio, groundAt, player,
  help: $('broomHelp'),
  onCast: (from) => hitscanShot(34, { from, color: '#8fe3ff', thick: 1.8, worldColor: '#8fe3ff', life: 0.14 }),
  // Manöver gestartet: die Mitflieger spielen dieselbe Kurve und Animation nach (flyer.js)
  onMove: (m) => { const a = MOVE_ANIM[m.move]; if (ONCE.includes(a)) me.f?.playOnce(a); boost.trick(m.move); sendFlyFx({ type: 'move', move: m.move, dir: m.dir, startTime: Date.now(), pitch: +m.pitch.toFixed(3) }); },
});
// Mal-Besen (src/malbesen.js): Taste 7 im Erkundungsflug, dann rotes X (R, falsch hier), grünes X (G, muss hier hin),
// Text (T), Fenster (8) und Türen (9) auf die Wände malen, nochmal 7 speichert alles als Datei. Schießt nicht.
// Vom Besen runter oder 0–6 = aus.
// Nur für Sven im Lokalmodus (MALBESEN_AN); auf dem Live-Server gibt es ihn nicht.
const malbesen = createMalbesen({
  scene, camera, colliders: worldColliders, groundAt, toast: showToast,
  istAufBesen: () => broom.active && !hoverFlug.active,
  beimSchreiben: () => { for (const k in keys) keys[k] = false; broom.setThrust(false); },   // Textfeld offen: stehen bleiben
});
// Hoverbike im Flug: nutzt die Besen-Physik (Tricks, Looping, alles), das 3D-Modell folgt der Kamera.
// active = ob der Hover gerade fliegt (dann ist auch broom.active true)
const hoverFlug = { active: false, modell: null };
function hoverFlugStart() {
  if (!hoverFlug.modell) {
    hoverFlug.modell = buildHoverModel({ renderer });
    hoverFlug.modell.root.visible = false;
    scene.add(hoverFlug.modell.root);
  }
  hoverFlug.modell.root.visible = true;
  hoverFlug.active = true;
  if (!broom.active) broom.mount();
}
function hoverFlugEnde() {
  if (!hoverFlug.active) return 0;
  hoverFlug.active = false;
  if (hoverFlug.modell) hoverFlug.modell.root.visible = false;
  return broom.dismount();
}
// Boost wie bei Burnout: Leiste, Düsenflamme, Rammen, Punkte (src/boost.js)
const boost = createBoost({
  scene, audio, groundAt, ceilingAt: (x, z, r) => ceilingAt(x, z, r), toast: (t) => showToast(t), bildhoehe: () => renderer.domElement.height,
  neueFigur: () => { const t = tmplOf(selChar); return t ? createFlyer(t, selChar) : null; },
});
const _bV = new THREE.Vector3();
let wandZu = 0;                              // s, bis ein neuer Wandtreffer wieder zählt
const boostTaste = (ti) => !!(keys['ShiftLeft'] || keys['ShiftRight'] || ti?.boost);
// Turbo: Shift zweimal kurz nacheinander, beim zweiten Mal halten (Sven, 26.12.2026)
let shiftT = -1e9, shiftDoppelt = false;
addEventListener('keydown', (e) => { if (e.key === 'Shift' && !e.repeat) { const n = performance.now(); shiftDoppelt = n - shiftT < 380; shiftT = n; } });
const turboTaste = (ti) => !!((shiftDoppelt && (keys['ShiftLeft'] || keys['ShiftRight'])) || ti?.turbo);
/** Ein Bild Boost: Leiste, Rammen, Übungsgegner. Zählt auf dem Besen und auf dem Hoverbike (auch im Rennen). */
function boostUpdate(dt, ti){
  let ich = null, gegner = null;
  if (broom.active) ich = { pos: camera.position, v: broom.vel, flug: true, boost: broom.turbo };
  else if (vehicles.active === 'hover') {
    const h = vehicles.modell?.root.rotation.y || 0;
    ich = { pos: vehicles.position, v: _bV.set(-Math.sin(h), 0, -Math.cos(h)).multiplyScalar(vehicles.speed), flug: false, boost: boost.frei(turboTaste(ti)) && vehicles.speed > 3 && !!(keys['KeyW'] || keys['ArrowUp'] || ti?.thrust || (ti && ti.sy > 0.4)) };
  }
  if (broom.active && (exploreTeam || dmActive)) {            // Mitspieler, die gerade fliegen
    gegner = [];
    for (const [id, a] of remoteAvatars) {
      const p = net.getPlayer(id); if (!a.flyer || !p || p.dead || p.fuss) continue;
      gegner.push({ id, name: p.name || 'Mitflieger', pos: (a.rammP ??= new THREE.Vector3()).copy(a.g.position).setY(a.g.position.y + a.head), schild: !!p.sh, los: (art, dir) => {
        sendFlyFx({ type: 'ram', target: id, art, dir: arr3(dir) });
        if (p.sh) a.flyer.shield.hit(a.rammP);
        else if (dmActive) { net.sendHit(id, art === 'td' ? 100 : 35); audio.hit(true); }
      } });
    }
  }
  boost.update(dt, ich, gegner);
}
/** Flammen an alle, die gerade boosten: ich, das Hoverbike und die Mitspieler (an ihrer Animation „Boost“ zu erkennen). */
function boostBild(dt){
  const l = [];
  if (broom.active && hoverFlug.active) { const m = hoverFlug.modell; if (m?.geladen) l.push({ von: m, modell: m.root, bezug: m.root, art: 'hover', an: broom.turbo }); }
  else if (broom.active && me.f) l.push({ von: me.f, modell: me.f.model.getObjectByName('Besen'), bezug: me.f.body, knochen: me.f.model.getObjectByName('Besen_Knochen'), art: 'besen', an: broom.turbo });
  if (vehicles.active === 'hover' && vehicles.modell?.geladen) l.push({ von: vehicles.modell, modell: vehicles.modell.root, bezug: vehicles.modell.root, art: 'hover', an: boost.an });
  for (const [id, a] of remoteAvatars) {
    const p = a.flyer && net.getPlayer(id);
    if (!p) continue;
    if (dt > 0) {                                            // Turbo der anderen am Tempo erkennen, der normale Boost hat keine Flamme
      a.turboV = (a.turboV || 0) + ((a.turboP ? a.turboP.distanceTo(a.g.position) / dt : 0) - (a.turboV || 0)) * (1 - Math.exp(-6 * dt));
      (a.turboP ??= new THREE.Vector3()).copy(a.g.position);
    }
    const turbo = p.anim === 'Boost' && a.turboV > 52 && !p.fuss && !p.dead, hv = a.fz === 'hover' && a.fahrzeug?.geladen ? a.fahrzeug : null;
    if (hv) l.push({ von: hv, modell: hv.root, bezug: hv.root, art: 'hover', an: turbo });
    else l.push({ von: a.flyer, modell: a.flyer.model.getObjectByName('Besen'), bezug: a.flyer.body, knochen: a.flyer.model.getObjectByName('Besen_Knochen'), art: 'besen', an: turbo });
  }
  boost.bild(dt, l);
}
// Autos (src/cars.js): BMW M5 und Mercedes CLK parken am Straßenrand nahe dem Startpunkt. Zu Fuß F = einsteigen,
// E = Tür/Haube/Kofferraum anschauen und öffnen. Im Auto: F oder B = aussteigen.
// AUTOS_AN = false blendet beide aus: Die Modelle werden nicht geladen, nichts wird geparkt. true holt sie zurück.
const AUTOS_AN = false;
const cars = createCars({
  scene, camera, renderer, audio, groundAt, an: AUTOS_AN,
  pushOut: (p, r) => pushOutObstacles(p, r),
  bounds: () => getMapBounds(),
});
const _seatV = new THREE.Vector3();
function placeCars(roads){
  cars.place({ spawn: mapSpawn, roads: roads || [], free: (x, z, r) => !pointBlocked(x, z, r) });
}
/** Aus dem Auto aussteigen: neben die Fahrertür stellen, Blick in Fahrtrichtung. */
function leaveCar(){
  const p = cars.exit(); if (!p) return;
  camera.position.set(p.x, p.y + player.height, p.z);
  yaw = p.yaw; pitch = 0;
  player.vy = 0; player.onGround = true;
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  syncProfileUi();
}
let previewRundflugId = null;
function startRundflug(routeId) {
  previewRundflugId = routeId;
  explore.setup(currentMapId, getMapBounds(), trackData?.roads || [], routeId);
  explore.start(routeId);
  document.body.classList.add('explore', 'cockpit-on');
  showBanner(`🧹 RUNDFLUG: ${explore.activeRoute?.name?.toUpperCase() || ''}`);
  lock();
}
// Im eigenen Zimmer startet nichts sofort: Was man auf dem weißen Brett wählt, wird zum Vorhaben (setVorhaben),
// und das beginnt, sobald man durch die Tür geht, den Besen nimmt oder aus der Garage fährt (leaveZimmer).
const eventBoards = createEventBoardSystem({
  scene, groundAt, profile, explore, race, RACE_TRACKS,
  onStartRace: (trackId, mode) => {
    if (zimmer.active) { setVorhaben({ art: 'rennen', id: trackId, mode, name: `🏁 ${RACE_TRACKS.find((t) => t.id === trackId)?.name || 'Rennen'}` }); return; }
    startRaceTrack(trackId, null, null, { mode });
  },
  onStartRundflug: (routeId) => {
    if (zimmer.active) { setVorhaben({ art: 'rundflug', id: routeId, name: `🧹 ${explore.routesForMap('much').find((r) => r.id === routeId)?.name || 'Rundflug'}` }); return; }
    startRundflug(routeId);
  },
  onStopRundflug: () => {
    previewRundflugId = null;
    explore.stop();
    showToast('Rundflug beendet – Tore wieder ausgeblendet');
  },
  onShowExploreOnMap: (routeId) => {
    if (zimmer.active) { showToast('🗺️ Die Karte gibt es draußen: Taste N oder der Kartenknopf'); lock(); return; }
    previewRundflugId = routeId;
    openNavMap();
  },
  onRouteNav: (x, z) => {
    nav?.setMarker(x, z, vehicles.active ? vehicles.position : camera.position);
  },
  onToast: showToast,
  onBanner: showBanner,
  onBeforeOpen: () => { if (state === 'playing') state = 'map'; },
  onCloseModal: () => { if (state === 'map') lock(); },
  onStartDeathmatch: () => {
    if (TOUCH) { showToast('⚔️ Deathmatch gibt es bisher nur am PC mit Maus und Tastatur.', 'leave'); lock(); return; }
    if (zimmer.active) { setVorhaben({ art: 'deathmatch', id: DM_KARTE, name: '⚔️ Deathmatch in Wersch' }); return; }
    startDeathmatch();
  },
  onOpenStartLock: () => {
    if (zimmer.active) { setVorhaben({ art: 'job', name: eventBoards.activeJob?.job?.name || '📦 Lieferauftrag' }); return; }
    if (state === 'ready' && gameMode === 'explore') {
      beginExplore();                      // Startpunkt notfalls als Vorgabe, kein Nachfragen
    } else if (state !== 'playing') {
      lock();
    }
  },
});

// Eigenes Zimmer mit Garage (src/zimmer.js): nur angemeldet, Startmenü → Spielen → Much erkunden oder Rennen
let vorhaben = null;   // auf dem weißen Brett gewählt: { art: 'rundflug' | 'rennen' | 'job' | 'deathmatch', id, mode, name }
let armoryOffen = () => false;   // laeuft die Waffenkammer gerade? (sie treibt dann Waffen 2 selbst)
let ansprechen = null;           // jemanden ansprechen, der vor mir steht (src/ansprechen.js)
// Drohnenflug aus dem Geheimraum (Funktionen weiter unten bei drohnenStart)
const DROHNE_AKKU = 300;
const drohne = { aktiv: false, fpv: false, akku: 0, modell: null, hud: null, ton: null, camD: 0, neig: 0, roll: 0, blink: 0 };
let openArmoryModal = null, openGarageModal = null;   // werden in setupArmoryUI / setupGarageAndRaceUI gesetzt
const zimmer = createZimmer({
  profile, canvas, renderer, audio, touch: TOUCH,
  isBlocked: () => state !== 'playing' || menuOffen(),
  onAction: zimmerAktion,
  onHinweis: (t) => showToast(t),
  onWhere: (w) => { $('zimmerTitle').textContent = w === 'garage' ? '🚗 Deine Garage' : w === 'geheim' ? '🕵️ Geheimraum' : '🏠 Dein Zimmer'; },
  getBoard: () => ({
    rundfluege: explore.routesForMap('much').map((r) => r.name),
    rennen: RACE_TRACKS.filter((t) => t.mapId === 'much').map((t) => t.name),
    auftraege: DELIVERY_JOBS.map((j) => j.name.replace(/^\S+\s/, '')),
    vorhaben: vorhaben?.name || null,
  }),
});
if (TOUCH) $('zimmerHint').textContent = 'Wischen: umsehen · Antippen: benutzen';
function toggleBroom() {
  if (state !== 'playing' || shops.active) return;
  if (drohne.aktiv) { drohnenEnde(); return; }       // Drohnenflug: B holt die Drohne zurück
  if (cars.driving) { leaveCar(); return; }           // im Auto: B steigt aus
  if (dmActive) {                                      // Deathmatch: nur Besen oder zu Fuß, nach dem Abschuss erst wieder nach dem Neustart
    if (mpFrozen) return;
    if (broom.active) { player.vy = THREE.MathUtils.clamp(broom.dismount(), -4, 4); player.onGround = false; fly.mgFire = false; }
    else {
      if (stance !== 'stand') setStance('stand');
      firing = false; ads = false; arsenal.setTrigger(false);
      broom.mount();
    }
    updateWeaponHud();
    return;
  }
  if (gameMode === 'explore') {
    // Im Erkundungs-/Rennmodus wechselt B zwischen aktivem Fahrzeug und Zu Fuß (um z. B. Läden zu betreten)
    if (vehicles.active) {
      const ex = vehicles.dismount();
      camera.position.set(ex.pos.x, groundAt(ex.pos.x, ex.pos.z) + player.height, ex.pos.z);
      yaw = ex.yaw; pitch = 0; player.vy = 0; player.onGround = true;
    } else if (broom.active) {
      player.vy = THREE.MathUtils.clamp(broom.dismount(), -4, 4);
      player.onGround = false;
    } else {
      switchVehicle(profile.activeVehicle);
    }
    syncProfileUi();
    return;
  }
  if (mpActive) { showBanner('BESEN NUR IM EINZELSPIEL'); return; }
  if (broom.active) {
    player.vy = THREE.MathUtils.clamp(broom.dismount(), -4, 4);   // weiterfallen statt in der Luft stehen
    player.onGround = false;
  } else {
    if (stance !== 'stand') setStance('stand');
    firing = false; ads = false; arsenal.setTrigger(false);
    broom.mount();
  }
}

// ---------- Besen-Extras: Manöver-Tasten, Energiebälle, Schutzschild (BESEN-AUFGABEN.md) ----------
// Manöver gehen überall auf dem Besen, Energieball und Schild nur im Erkundungsflug. Im Team sehen die anderen alles:
// Zustand (Animation, Lenkeinschlag, Schild) geht mit der Position mit, Ereignisse als Nachricht 'fx' (onFlyFx).
// Ein Treffer ohne Schild bremst nur kurz aus, mit Schild kostet er Schildenergie. Lebenspunkte gibt es nicht.
const SHIELD_DUR = 6, SHIELD_CD = 8, SHIELD_HIT = 0.25;   // s an, s Abklingen danach, Energie je Treffer
const SPIT_CD = 0.6, SPIT_ANIM = 0.58;                       // s zwischen zwei Bällen, Länge der Animation Spit
// Minigun am Besen. Für ein reines Kinder-Spiel auf false stellen: dann hat das Modell keine Minigun und es gibt kein Feuer.
const MINIGUN_AN = true;
const MG_RATE = 18, MG_RANGE = 220, MG_SPREAD = 0.012;         // Schuss/s, Reichweite m, Streuung
const MG_FLUSH = 0.25, MG_SHIELD_PER_HIT = 0.035;              // Treffer je Ziel sammeln (s), Schildenergie je Kugel
const fly = { spitCd: 0, spitT: 0, ballId: 0, shOn: false, shT: 0, shCd: 0, shE: 1, hudT: 0,
  mgFire: false, mgSpin: 0, mgShotT: 0, mgFlushT: 0, mgHits: new Map(), toastAt: new Map(),
  fidget: '', fidgetT: 0, fidgetWait: 10 };
const pilot = createAutopilot({ speed: BROOM_SPEED, boost: BROOM_BOOST });   // Navi-Autopilot (weiter unten)
const ap = { on: false, mouse: 0 };
const balls = createEnergyBalls({ scene, groundAt, solidAt, onImpact: (p) => impact(p, '#9fe8ff', 10) });
const FLY_KEYS = {                                           // Tastenposition (e.code); Z und Y beide für QWERTZ/QWERTY
  KeyQ: ['roll', 'left'], KeyE: ['roll', 'right'], KeyR: ['looping', 'fwd'], KeyF: ['looping', 'back'],
  KeyZ: ['spiral', 'left'], KeyY: ['spiral', 'left'], KeyU: ['spiral', 'right'], KeyT: ['trick', ''],
  KeyL: ['wave', ''], KeyH: ['handstand', ''], KeyJ: ['liedown', ''], KeyK: ['dance', ''],
};
const _fd = new THREE.Vector3(), _fu = new THREE.Vector3(), _fp = new THREE.Vector3();
const arr3 = (v) => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)];
const vec3 = (a) => (Array.isArray(a) && a.length === 3 ? new THREE.Vector3(+a[0] || 0, +a[1] || 0, +a[2] || 0) : null);

/** Taste auf dem Besen. true = gehört zum Flug (dann keine Waffen- oder Haltungstaste). */
function flyKey(e){
  const m = FLY_KEYS[e.code];
  if (m) { if (!e.repeat) broom.startMove(m[0], m[1]); return true; }
  if (gameMode !== 'explore') return false;
  if (e.code === 'KeyG') { if (!e.repeat) boost.uebung(camera.position); return true; }
  if (e.code === 'KeyV') { if (!e.repeat) spit(); return true; }
  if (e.code === 'KeyX') { if (!e.repeat) shieldOn(); return true; }
  return false;
}
// ---------- Eigene Figur in der Ich-Ansicht (BESEN-AUFGABEN.md 6 und 7) ----------
// Statt eines Bildes sitzt man in der eigenen 3D-Figur: Die Kamera steht am Knoten Kamera_FP, der eigene Kopf ist
// winzig skaliert (was am Kopfknochen haengt, verschwindet mit), der Schild bleibt aus. Bei Handstand,
// Hinlegen und Tanzen schwenkt die Kamera kurz nach hinten (me.tp 0 … 1), sonst hinge sie im Körper.
const me = { f: null, char: '', head: null, cam: null, tp: 0, anim: '', camD: 0, off: new THREE.Vector3() };
// Dauerhafte Schulterkamera auf dem Besen (Taste O oder F5). Sie nutzt denselben Weg wie die Manöver-Ansicht:
// die eigene Figur wird sichtbar, der Kopf normal groß, und vor dem Rendern rückt die Kamera nach hinten.
// Die Spiellogik (Zielen, Fliegen, Kollision) rechnet weiter mit der Ich-Position, darum stimmt das Fadenkreuz.
const CAM3 = { dist: 4.4, up: 0.95, min: 1.3, pad: 0.45,
  offMax: 2.5 };          // so weit darf die Figur bei einem Manöver aus der Bildmitte wandern (Meter)
// Start immer in der Ich-Ansicht, auf dem Besen wie zu Fuss (Sven, 06.12.2026). Die Taste O schaltet um,
// gemerkt wird das nicht mehr: vorher stand die 3. Person aus dem letzten Spiel im Browser und kam beim
// naechsten Start wieder.
let camThird = false;
// Zu Fuss in der 3. Person: eigene Figur (walker.js), eigener Schalter. Seit 14.12.2026 ist das der
// Besen-Soldat selbst - ohne Besen, mit den Bewegungen des US-Soldaten (walker.js, backeFigur).
// Naeher dran als auf dem Besen: 4,4 m hinter einem Fussgaenger zeigt mehr Strasse als Figur.
const CAM3F = { dist: 2.8, up: 0.45 };
let camThirdFoot = false;
const fuss = {
  tmpl: null, f: null, laden: null, tp: 0, camD: 0, waffe: null, waffeId: '', haltung: '',
  st: { moving: false, sprint: false, stance: 'stand', speed: 0, vor: 0, quer: 0 },
};
const _sv3 = new THREE.Vector3(), _se = new THREE.Euler();
const _sv = new THREE.Vector3(), _sv2 = new THREE.Vector3(), _sq = new THREE.Quaternion(), _sm = new THREE.Matrix4();
const _camSave = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
function selfShown(){ return !!(me.f && me.f.g.visible); }
function selfFlyer(){
  if (me.f && me.char === selChar) return me.f;
  if (me.f) { scene.remove(me.f.g); me.f = null; }
  const t = tmplOf(selChar); if (!t) return null;
  const f = createFlyer(t, selChar);
  f.g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  me.head = f.model.getObjectByName('mixamorigHead') || f.model.getObjectByName('mixamorig:Head');
  me.cam = f.model.getObjectByName('Kamera_FP');
  f.g.visible = false;
  applyOutfitToFlyer(f.model, profile.outfit);
  scene.add(f.g);
  me.f = f; me.char = selChar; me.anim = '';
  return f;
}
/** Ein Bild, nach Flug und Kollision: Figur animieren und so hinstellen, dass Kamera_FP auf der Kamera sitzt. */
function selfUpdate(dt){
  const on = broom.active;   // auch das Hoverbike fliegt mit der Besen-Physik
  document.body.classList.toggle('fliegt', on && MINIGUN_AN);   // im Flug: Fadenkreuz ja, Waffenleiste nein (index.html)
  ui.crosshair.classList.toggle('feuer', on && fly.mgFire);     // Ring geht beim Feuern kurz auf
  if (vehicles.active && !on) { selbstImFahrzeug(dt); return; }
  const f = on ? selfFlyer() : me.f;
  if (!f) return;
  f.g.visible = on && !drohne.aktiv;               // Drohnenflug: statt der Figur fliegt die Drohne (drohneUpdate)
  if (!on) { me.tp = 0; me.off.set(0, 0, 0); if (me.head) me.head.scale.setScalar(1); return; }
  if (me.koerperY !== undefined) { f.body.position.set(0, me.koerperY, 0); me.koerperY = undefined; }   // kommt gerade aus einem Fahrzeug
  besenZeigen(f, !hoverFlug.active);
  const tpWant = camThird || broom.turbo || (broom.moving && MOVE_THIRD_PERSON.has(broom.move)) ? 1 : 0;
  me.turbo = (me.turbo || 0) + ((broom.turbo ? 1 : 0) - (me.turbo || 0)) * (1 - Math.exp(-3 * dt));      // Turbo: Kamera weiter weg, die Flamme ist lang
  me.tp += (tpWant - me.tp) * (1 - Math.exp(-6 * dt));
  if (Math.abs(me.tp - tpWant) < 0.002) me.tp = tpWant;
  const anim = broom.moving ? broom.anim : (fly.spitT > 0 ? 'Spit' : (fly.fidget || broom.anim));
  if (anim !== me.anim && !broom.moving && ONCE.includes(anim) && f.rig.once !== anim) f.playOnce(anim);
  if (FIDGETS.includes(f.rig.once) && anim !== f.rig.once) f.rig.abortOnce();
  me.anim = anim;
  f.animate(dt, broom.moving ? MOVE_ANIM[broom.move] : '', anim,
    { lean: broom.lean, sh: me.tp > 0.5 && fly.shOn, she: fly.shE, mg: MINIGUN_AN && fly.mgFire, fs: 0.3 });
  if (me.head) me.head.scale.setScalar(me.tp > 0.3 ? 1 : 0.001);
  const mo = broom.moveOff;
  if (mo) me.off.copy(mo); else me.off.multiplyScalar(Math.exp(-4 * dt));
  if (me.off.lengthSq() > CAM3.offMax * CAM3.offMax) me.off.setLength(CAM3.offMax);
  f.body.quaternion.copy(camera.quaternion);
  f.g.position.set(0, 0, 0);
  f.g.updateMatrixWorld(true);
  if (me.cam) me.cam.getWorldPosition(_sv); else _sv.set(0, f.head, 0);
  f.g.position.copy(camera.position).sub(_sv);
  f.g.updateMatrixWorld(true);
  if (hoverFlug.active) hoverUnterSoldat(f, dt);
}
/** Eigene Figur als Fahrer in Motorrad, Auto, Rad und Schlitten (mitfahrer.js): Vorher fuhren sie ohne Fahrer. */
function selbstImFahrzeug(dt){
  document.body.classList.remove('fliegt'); ui.crosshair.classList.remove('feuer');
  const f = selfFlyer(), v = vehicles.modell;
  if (!f || !v) return;
  me.koerperY ??= f.body.position.y;
  me.tp = 0; me.off.set(0, 0, 0); me.anim = 'Ride';
  if (me.head) me.head.scale.setScalar(1);
  f.g.visible = v.root.visible;
  besenZeigen(f, false);
  f.animate(dt, '', 'Ride', { lean: 0, sh: false, she: 1, mg: false, fs: 0.3 });
  f.g.position.copy(v.root.position);
  setzeAuf(f, vehicles.active, v, me.koerperY);
}
/** Teile, die nur auf den Besen gehoeren: auf dem Hoverbike weg, danach wieder wie vorher. */
const BESEN_TEILE = ['Besen', 'Halterung', 'Minigun', 'Minigun_Laeufe'];
function besenZeigen(f, an){
  if (f.besenAn === an) return;
  f.besenSicht ??= BESEN_TEILE.map((n) => f.model.getObjectByName(n)).filter(Boolean).map((o) => [o, o.visible]);
  for (const [o, war] of f.besenSicht) o.visible = an ? war : false;
  f.besenAn = an;
}
/** Hoverbike unter den fliegenden Soldaten: So macht das Bike jede Bewegung mit (haengeUnter in mitfahrer.js). */
function hoverUnterSoldat(f, dt){
  const hm = hoverFlug.modell;
  if (!hm) return;
  hm.mixer?.update(dt * 1.5);
  if (hm.glow) hm.glow.visible = false;
  haengeUnter(f, hm);
}
/**
 * Die laufende Figur anlegen, sobald sie zum ersten Mal gebraucht wird. Die Animationen kommen aus
 * dem US-Soldaten (3,9 MB) - am PC laedt er hinter dem Ladebalken mit (bootUp), auf dem Handy erst
 * beim ersten Druck auf O. Danach werden sie einmal auf den Besen-Soldaten umgerechnet (rund 0,2 s).
 * Geht das schief, laeuft wie frueher der US-Soldat selbst.
 */
function fussFigur(){
  if (fuss.f) return fuss.f;
  if (!fussVorlage()) return null;
  const f = createWalker(fuss.tmpl);
  if (fuss.tmpl.gebacken) applyOutfitToFlyer(f.model, profile.outfit);   // Anzugfarbe, Hut, Brille wie auf dem Besen
  f.g.visible = false;
  scene.add(f.g);
  fuss.f = f;
  return f;
}
/** Vorlage der Figur zu Fuss (eigene und die der Mitspieler); startet beim ersten Aufruf das Laden. */
function fussVorlage(dann){
  if (!fuss.tmpl) {
    if (!fuss.laden) {
      fuss.laden = loadWalker(new GLTFLoader())
        .then((q) => {
          const ziel = flyerTemplates.soldat;
          try { fuss.tmpl = ziel ? backeFigur(q, ziel) : q; }
          catch (e) { console.warn('Umrechnen auf den Besen-Soldaten ging nicht, US-Soldat bleibt:', e); fuss.tmpl = q; }
          console.log('\u2705 Figur zu Fu\u00df geladen:', fuss.tmpl.gebacken ? 'Besen-Soldat mit' : 'US-Soldat mit', fuss.tmpl.animations.length, 'Animationen');
          dann?.();
        })
        .catch((e) => { console.warn('Animationen zu Fu\u00df nicht ladbar:', e); });
    }
    return null;
  }
  return fuss.tmpl;
}
/**
 * Die aktuelle Waffe als Weltkopie in die rechte Hand haengen. Die Waffe der Ich-Ansicht bleibt,
 * wo sie ist: sie steckt in einer eigenen Szene vor einer eigenen Kamera und waere in der Welt
 * gar nicht zu sehen. Die Kopie teilt Geometrie und Material, kostet also fast nichts.
 */
function fussWaffe(f){
  const id = zuFussWaffe() ? (arsenal.currentWeapon?.id || '') : '';   // in Much ohne Waffe
  if (id === fuss.waffeId) return;
  if (fuss.waffe) { fuss.waffe.parent?.remove(fuss.waffe); fuss.waffe = null; }
  fuss.waffeId = id;
  fuss.waffe = mitschuss.inDieHand(f, id);
}
/**
 * Mitspieler zu Fuss (Sven, 14.12.2026: "meine mitspieler sehen nonstop wie ich auf dem besen sitze"):
 * statt der Besenfigur laeuft derselbe Besen-Soldat wie bei einem selbst, in der Haltung, die er
 * meldet (gang), mit seiner Waffe (mitschuss.js). Die Figur haengt in a.g, das auf
 * (Augenhoehe - Kopfhoehe der Besenfigur) steht - die Fuesse liegen also fest darunter, je Haltung.
 */
const FUSS_AUGE = { stehen: STAND_HEIGHT, gehen: STAND_HEIGHT, rennen: STAND_HEIGHT, rueck: STAND_HEIGHT,
  ducken: CROUCH_HEIGHT, schleich: CROUCH_HEIGHT, liegen: PRONE_HEIGHT, kriechen: PRONE_HEIGHT };
function fussBeiMitspieler(a, p, dt){
  const zuFuss = !!p.fuss && !!fussVorlage();
  a.flyer.body.visible = !zuFuss;
  if (!zuFuss) { if (a.walker) a.walker.g.visible = false; return; }
  if (!a.walker) {
    a.walker = createWalker(fuss.tmpl);
    a.walkerWaffe = null;
    if (a.tint) a.walker.model.traverse((o) => {                 // derselbe Farbton wie auf dem Besen
      if (!o.isMesh) return;
      const src = o.material, list = Array.isArray(src) ? src : [src];
      const cl = list.map((m) => { const c = m.clone(); if (c.color) c.color.multiply(a.tint); a.ownMats.push(c); return c; });
      o.material = Array.isArray(src) ? cl : cl[0];
    });
    a.g.add(a.walker.g);
  }
  const w = a.walker, gang = FUSS_AUGE[p.gang] ? p.gang : 'stehen';
  w.g.visible = true;
  const ziel = a.head - FUSS_AUGE[gang];
  a.fussY = a.fussY === undefined ? ziel : a.fussY + (ziel - a.fussY) * Math.min(1, dt * 10);   // Ducken/Aufstehen weich
  w.stelle(0, a.fussY, 0, p.ry);
  w.update(dt, zustandAus(gang, p.gs || 0));
  mitschuss.haelt(a, p.wf || '', dt);
}
/**
 * Ein Bild der eigenen Figur zu Fuss. Nur in der 3. Person gebraucht: in der Ich-Ansicht steckt
 * sie in der Kamera. Die Fuesse stehen auf (Kamerahoehe - Koerpergroesse), darum steht sie beim
 * Ducken und Liegen von allein tiefer.
 */
function fussUpdate(dt){
  if (!camThirdFoot || broom.active || vehicles.active || cars.driving) {   // im Auto: Kamera kommt aus cars.js
    fuss.tp = 0;
    if (fuss.f) fuss.f.g.visible = false;
    return;
  }
  const f = fussFigur();
  if (!f) return;
  f.g.visible = true;
  fuss.tp += (1 - fuss.tp) * (1 - Math.exp(-6 * dt));
  if (fuss.tp > 0.998) fuss.tp = 1;
  f.stelle(camera.position.x, camera.position.y - player.height, camera.position.z, yaw);
  fuss.haltung = f.update(dt, fuss.st);
  fussWaffe(f);
}
/**
 * Freier Abstand nach hinten: von der Figur aus gegen die Blickrichtung tasten und vor Gelände und
 * Gebäuden anhalten, damit die Kamera nicht in einer Hauswand oder im Boden steckt.
 */
function camBackFree(from, dir, want){
  let d = want;
  for (let t = 0.8; t <= want + 0.001; t += 0.4) {
    const x = from.x - dir.x * t, z = from.z - dir.z * t;
    const y = from.y - dir.y * t + CAM3.up * (t / want);
    if (solidAt(x, y, z) || y < groundAt(x, z, y - 1) + CAM3.pad) { d = t - 0.4; break; }
  }
  return Math.max(CAM3.min, d);
}
/**
 * Schulterkamera: Blickrichtung aus yaw/pitch, Standort so weit hinter dem Anker, wie frei ist.
 * Ergebnis in _sv (Standort) und _sq (Drehung). slot haelt camD, damit der Abstand an Kanten
 * weich nachzieht statt zu springen. Besen (CAM3) und Fussweg (CAM3F) rechnen hier gleich.
 */
function schulterKamera(anker, dist, up, slot){
  _se.set(pitch, yaw, 0, 'YXZ');
  _sq.setFromEuler(_se);
  _sv3.set(0, 0, -1).applyQuaternion(_sq);
  const d = camBackFree(anker, _sv3, dist);
  slot.camD = slot.camD > 0 ? slot.camD + (d - slot.camD) * 0.2 : d;   // weich nachziehen, kein Springen an Kanten
  _sv.copy(anker).addScaledVector(_sv3, -slot.camD); _sv.y += up;
  const gy = groundAt(_sv.x, _sv.z, _sv.y - 1) + CAM3.pad;
  if (_sv.y < gy) _sv.y = gy;
}
/** Vor dem Rendern: zu Fuss in der 3. Person die Kamera hinter die eigene Figur schieben. */
function fussCamPush(){
  if (!fuss.f || !fuss.f.g.visible || fuss.tp <= 0.001) return false;
  _camSave.p.copy(camera.position); _camSave.q.copy(camera.quaternion);
  fuss.f.mitte(_sv2);
  schulterKamera(_sv2, CAM3F.dist, CAM3F.up, fuss);
  camera.position.lerp(_sv, fuss.tp);
  camera.quaternion.slerp(_sq, fuss.tp);
  camera.updateMatrixWorld();
  return true;
}
/** Vor dem Rendern: wer im Deathmatch getroffen wurde, sieht bis zum Neustart durch die Augen des Schützen (Sven, 26.12.2026). */
let dmMoerder = '', dmMoerderName = '', dmTotT = 0, dmKamFigur = null;
const DM_BLICK_S = 15;                                    // wie blickMs in ArenaRoom.ts
function dmWarte(){ return DM_BLICK_S - (performance.now() - dmTotT) / 1000; }
const _dmKam = { p: new THREE.Vector3(), q: new THREE.Quaternion(), id: '' };
function killCamPush(){
  if (!dmActive || !mpActive || !mpFrozen || !dmMoerder) return false;
  if (!net.getPlayer(net.sessionId)?.dead) return false;
  if (!net.getPlayer(dmMoerder)) {                        // Schütze ist gegangen: beim Führenden weiterschauen
    let best = null; net.players?.forEach((o, id) => { if (id !== net.sessionId && !o.dead && (!best || o.kills > best[1].kills)) best = [id, o]; });
    if (best) { dmMoerder = best[0]; dmMoerderName = best[1].name || 'Spieler'; }
  }
  const p = net.getPlayer(dmMoerder), a = remoteAvatars.get(dmMoerder);
  _camSave.p.copy(camera.position); _camSave.q.copy(camera.quaternion);
  if (p && a && !p.dead) {                                // lebt der Schütze nicht mehr, bleibt sein letzter Blick stehen
    _sv.copy(a.g.position); _sv.y += a.head ?? 1.6;
    _se.set(THREE.MathUtils.clamp(p.pt || 0, -1.5, 1.5), p.ry, 0, 'YXZ'); _sq.setFromEuler(_se);
    if (_dmKam.id !== dmMoerder) { _dmKam.id = dmMoerder; _dmKam.p.copy(_sv); _dmKam.q.copy(_sq); }
    _dmKam.p.lerp(_sv, 0.5); _dmKam.q.slerp(_sq, 0.25);     // Blick kommt 20-mal je Sekunde: weich nachziehen
    if (a.g.visible) { a.g.visible = false; dmKamFigur = a.g; }
  } else if (_dmKam.id !== dmMoerder) return false;
  camera.position.copy(_dmKam.p); camera.quaternion.copy(_dmKam.q);
  camera.updateMatrixWorld();
  return true;
}
/** Vor dem Rendern: bei me.tp > 0 die Kamera nach hinten oben schwenken (danach selfCamRestore). */
function selfCamPush(){
  if (!selfShown() || me.tp <= 0.001) return false;
  _camSave.p.copy(camera.position); _camSave.q.copy(camera.quaternion);
  me.f.center(_sv2);
  _sv2.sub(me.off);                       // Ankerpunkt = wo der Besen ohne das Manoever waere
  if (broom.moving && MOVE_THIRD_PERSON.has(broom.move)) {
    _sv.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(3.6).add(_sv2); _sv.y += 1.1;   // hinter und über der Figur
    _sm.lookAt(_sv, _sv2, camera.up); _sq.setFromRotationMatrix(_sm);
  } else {
    // Schulterkamera: hinter der Figur. Die Kamera nimmt NUR Blickrichtung und Neigung (yaw/pitch), nicht die
    // Drehung des Besens: bei Rolle, Looping und Spirale dreht sich die Figur, das Bild bleibt ruhig stehen.
    schulterKamera(_sv2, CAM3.dist + (hoverFlug.active ? 5 : 4) * (me.turbo || 0), CAM3.up + 1.1 * (me.turbo || 0), me);
  }
  camera.position.lerp(_sv, me.tp);
  camera.quaternion.slerp(_sq, me.tp);
  camera.updateMatrixWorld();
  return true;
}
/** HUD aus- und einblenden (Taste I am PC, Knopf auf dem Handy): freie Sicht auf die eigene Figur. */
function toggleHud(){
  const off = !document.body.classList.contains('hud-off');
  document.body.classList.toggle('hud-off', off);
  localStorage.setItem('rod.hudOff', off ? '1' : '0');
  showToast(off ? 'HUD aus' : 'HUD an');
}
if (localStorage.getItem('rod.hudOff') === '1') document.body.classList.add('hud-off');
/** Ansicht setzen, ohne Meldung: beim Start und von der Taste O benutzt. */
function setCamView(third){
  camThird = !!third;
  me.camD = 0;
}
/** Taste 0 (auch O und F5): zwischen Ich-Ansicht und Schulterkamera umschalten (nur auf dem Besen; Fahrzeuge sind immer 3rd). */
function toggleCamView(){
  if (drohne.aktiv) {                             // Drohne: Verfolger-Kamera oder Bild der Drohnenkamera
    drohne.fpv = !drohne.fpv;
    showToast(drohne.fpv ? '🎥 Drohnenkamera' : '🛸 Kamera hinter der Drohne');
    return;
  }
  if (!broom.active && !vehicles.active) {        // zu Fuss: eigene Ansicht mit eigener Figur (walker.js)
    camThirdFoot = !camThirdFoot;
    fuss.camD = 0;
    showToast(camThirdFoot ? 'Kamera: 3. Person \u2013 mit 0 zur\u00fcck' : 'Kamera: Ich-Ansicht');
    return;
  }
  setCamView(!camThird);
  const wo = broom.active ? '' : ' (wirkt auf dem Besen)';
  showToast((camThird ? 'Kamera: 3rd Person' : 'Kamera: Ich-Ansicht') + wo);
}
function selfCamRestore(){ camera.position.copy(_camSave.p); camera.quaternion.copy(_camSave.q); camera.updateMatrixWorld(); }
function sendFlyFx(d){ if ((exploreTeam || dmActive) && net.connected) net.sendFx(d); }
/** Steckt der Punkt in einem Gebäude (Grundriss mit Unter- und Oberkante)? Für die Energiebälle. */
function solidAt(x, y, z){
  for (const o of obstaclesNear(x, z, x, z)) {
    if (x < o.minX || x > o.maxX || z < o.minZ || z > o.maxZ) continue;
    const minY = o.minY !== undefined ? o.minY : -999, maxY = o.maxY !== undefined ? o.maxY : (o.top !== undefined ? o.top : 999);
    if (y < minY || y > maxY) continue;
    if (!o.poly || pointInPoly(x, z, o.poly)) return true;
  }
  return false;
}
/** Höchster Punkt um x/z (Gelände, Dächer, Bäume; Grundriss als Rechteck) – für die Luftroute des Navis. */
function ceilingAt(x, z, r = 3){
  let top = groundAt(x, z);
  for (const o of obstaclesNear(x - r, z - r, x + r, z + r)) {
    if (x < o.minX - r || x > o.maxX + r || z < o.minZ - r || z > o.maxZ + r) continue;
    const t = o.maxY !== undefined ? o.maxY : (o.top ?? 0);
    if (t > top) top = t;
  }
  return top;
}
/** Energieball aus dem Mund (bei sich selbst knapp vor und unter der Kamera), Richtung = Blickrichtung. */
function spit(){
  if (!broom.active || state !== 'playing' || fly.spitCd > 0) return;
  fly.spitCd = SPIT_CD; fly.spitT = SPIT_ANIM;
  camera.getWorldDirection(_fd);
  _fu.set(0, 1, 0).applyQuaternion(camera.quaternion);
  _fp.copy(camera.position).addScaledVector(_fd, 0.8).addScaledVector(_fu, -0.18);
  const id = ++fly.ballId;
  balls.spawn({ pos: _fp, dir: _fd, owner: 'me', id, local: true });
  broom.sfx('spit');
  sendFlyFx({ type: 'spit', id, pos: arr3(_fp), dir: arr3(_fd) });
}
function shieldOn(){
  if ((!broom.active && !dmActive) || state !== 'playing' || fly.shOn || fly.shCd > 0) return;   // Deathmatch: auch zu Fuß (Q)
  fly.shOn = true; fly.shT = SHIELD_DUR; fly.shE = 1;
  broom.sfx('shield'); flyHud();
}
function shieldOff(broken){
  if (!fly.shOn) return;
  fly.shOn = false; fly.shCd = SHIELD_CD;
  broom.sfx('shieldOff');
  if (broken) showToast('🛡 Dein Schild ist zerbrochen', 'leave');
  flyHud();
}
/** Mein Schild hat einen Treffer abgefangen (dmg: Energieball 0,25, Minigun je nach Kugeln). */
function ownShieldHit(dmg = SHIELD_HIT){
  if (!fly.shOn) return;
  fly.shE = Math.max(0, fly.shE - THREE.MathUtils.clamp(+dmg || SHIELD_HIT, 0, 1));
  flyFlash('shield-hit');
  if (fly.shE <= 0.001) shieldOff(true);
  flyHud();
}
/** Ein Mitflieger meldet: Ich bin getroffen. Hat mein Schild gerade gehalten, zählt es als Schildtreffer. */
function gotHit(from, point, w){
  const mg = w === 'mg';
  if (fly.shOn) { const dmg = mg ? 0.1 : SHIELD_HIT; ownShieldHit(dmg); sendFlyFx({ type: 'shieldHit', target: net.sessionId, point: arr3(point), ball: -1, dmg }); return; }
  broom.knock(mg ? 0.35 : 1); if (!mg) broom.sfx('hit'); flyFlash('hit');
  const now = performance.now();
  if (!mg || now - (fly.toastAt.get(from) || 0) > 3000) {              // Minigun: Meldung höchstens alle 3 s
    fly.toastAt.set(from, now);
    showToast(`${mg ? '🔫' : '💥'} Getroffen von ${net.getPlayer(from)?.name || 'einem Mitflieger'}`, 'leave');
  }
}
function flyFlash(kind){
  const v = $('shieldVignette'); if (!v) return;
  v.classList.remove('hit', 'shield-hit'); void v.offsetWidth; v.classList.add(kind);
}
function flyHud(){
  fly.hudT = 0.2;
  const el = $('flyHud'); if (!el) return;
  const bars = Math.round(fly.shE * 4);
  const sh = fly.shOn ? `🛡 Schild an · ${Math.ceil(fly.shT)} s · ${'▮'.repeat(bars)}${'▯'.repeat(4 - bars)}`
    : fly.shCd > 0 ? `🛡 Schild lädt · ${Math.ceil(fly.shCd)} s` : `🛡 ${broom.active ? 'X' : 'Q'}: Schild`;
  const txt = !broom.active ? (dmActive ? sh : '') : `${sh}<br>💥 V / Mausrad-Klick: Energieball${MINIGUN_AN ? '<br>🔫 linke Maustaste: Minigun' : ''}`;
  el.classList.toggle('leer', !txt);
  if (el.dataset.t !== txt) { el.innerHTML = txt; el.dataset.t = txt; }
  el.classList.toggle('on', fly.shOn);
}
/** Ein Bild: Abklingzeiten, Schild, Energiebälle (eigene treffen Mitflieger), Anzeige. */
function flyUpdate(dt){
  fly.spitCd = Math.max(0, fly.spitCd - dt); fly.spitT = Math.max(0, fly.spitT - dt);
  if (fly.shOn && (fly.shT -= dt) <= 0) shieldOff(false);
  if (!fly.shOn) fly.shCd = Math.max(0, fly.shCd - dt);
  const targets = [];
  if ((exploreTeam || dmActive) && balls.count) for (const [id, a] of remoteAvatars) {
    if (!a.flyer) continue;
    const p = net.getPlayer(id);
    if (dmActive && p?.dead) continue;
    targets.push({ id, test: dmActive ? (pt) => dmBoxTrifft(a, pt, !!(p && p.sh)) : (pt) => a.flyer.hitTest(pt, !!(p && p.sh)) });
  }
  for (const h of balls.update(dt, targets)) {
    const p = net.getPlayer(h.id), a = remoteAvatars.get(h.id);
    if (p && p.sh) { a?.flyer?.shield.hit(h.point); sendFlyFx({ type: 'shieldHit', target: h.id, point: arr3(h.point), ball: h.ball }); }
    else {
      impact(h.point, '#9fe8ff', 14); showHitmarker(false); sendFlyFx({ type: 'hit', target: h.id, point: arr3(h.point), ball: h.ball });
      if (dmActive) { net.sendHit(h.id, DM_BALL_DMG); audio.hit(true); }
    }
  }
  // Minigun: anlaufen, solange der Abzug gedrückt ist, erst bei voller Drehzahl feuern
  const trig = MINIGUN_AN && fly.mgFire && broom.active && state === 'playing';
  fly.mgSpin = trig ? Math.min(SPIN_MAX, fly.mgSpin + dt * SPIN_MAX / SPIN_UP) : Math.max(0, fly.mgSpin - dt * SPIN_MAX / SPIN_DOWN);
  const mgOn = trig && fly.mgSpin >= SPIN_MAX * 0.9;
  if (mgOn) { fly.mgShotT -= dt; while (fly.mgShotT <= 0) { fly.mgShotT += 1 / MG_RATE; mgShot(); } } else fly.mgShotT = 0;
  if (mgOn) localMuzzle(mgFlash.position);
  flickerFlash(mgFlash, mgOn && !selfShown(), 0.3);   // mit eigener Figur blitzt deren Mündung
  mgWhine(fly.mgSpin / SPIN_MAX);
  if ((fly.mgFlushT -= dt) <= 0) { fly.mgFlushT = MG_FLUSH; if (fly.mgHits.size) flushMgHits(); }
  // Stillstand: alle 8–15 s ein Fidget (Strecken, Gähnen, Klopfen) – sehen die Mitflieger über den Animationsnamen
  const idle = broom.active && broom.hovering && fly.spitT <= 0 && !fly.mgFire;
  if (!idle) { fly.fidget = ''; fly.fidgetWait = 8 + Math.random() * 7; }
  else if (fly.fidget) { if ((fly.fidgetT -= dt) <= 0) { fly.fidget = ''; fly.fidgetWait = 8 + Math.random() * 7; } }
  else if ((fly.fidgetWait -= dt) <= 0) {
    fly.fidget = FIDGETS[Math.floor(Math.random() * FIDGETS.length)];
    fly.fidgetT = tmplOf(selChar)?.fidgetDur?.[fly.fidget] || 2.4;
  }
  document.body.classList.toggle('shield-on', fly.shOn);
  if ((fly.hudT -= dt) <= 0) flyHud();
}
function resetFly(){
  balls.clear(); boost.reset();
  fly.shOn = false; fly.shT = 0; fly.shCd = 0; fly.shE = 1; fly.spitCd = 0; fly.spitT = 0;
  fly.mgFire = false; fly.mgSpin = 0; fly.mgHits.clear(); fly.fidget = ''; fly.fidgetWait = 10;
  mgFlash.visible = false; mgWhine(0);
  document.body.classList.remove('shield-on');
  ap.on = false; ap.mouse = 0; pilot.reset();
  nav?.clearFriend(true);
}

// ---------- Navi zu Mitfliegern + Autopilot (navmap.js, autopilot.js) ----------
// Karte (N) → Mitflieger wählen: Leuchtband in der Luft zu ihm. P oder „Autopilot“ in der Karte: der Besen fliegt
// selbst hin und dann neben ihm her. Selbst lenken (W/A/S/D, Leertaste, C/Strg, Maus kräftig bewegen, Handy-Knöpfe)
// schaltet den Autopiloten aus; Manöver, Energieball, Schild und Minigun gehen weiter.
const AP_MOUSE_OFF = 260;                                     // Pixel Mausweg (klingt ab), ab dem man selbst lenkt
const _apGoal = new THREE.Vector3(), _apTv = new THREE.Vector3(), _apZero = new THREE.Vector3();
/** Mitflieger fürs Navi (Augenhöhe, Blickrichtung, Fahrt); null außerhalb des Erkundungsflugs. */
function friendList(){
  if (gameMode !== 'explore') return null;
  const out = [];
  if (!exploreTeam || !net.connected) return out;
  for (const [id, a] of remoteAvatars) {
    const p = net.getPlayer(id); if (!p) continue;
    out.push({ id, name: p.name || 'Mitflieger', x: a.g.position.x, y: a.g.position.y + (a.flyer ? a.head : 1.6), z: a.g.position.z,
      ry: p.ry || 0, vel: a.vel || _apZero });
  }
  return out;
}
function autopilotOn(){
  if (gameMode !== 'explore' || !broom.active) return false;
  if (!nav.friend) {                                          // noch kein Ziel gewählt: der nächste Mitflieger
    let best = null, bd = Infinity;
    for (const f of friendList() || []) {
      const d = Math.hypot(f.x - camera.position.x, f.y - camera.position.y, f.z - camera.position.z);
      if (d < bd) { bd = d; best = f; }
    }
    if (!best) { showBanner(exploreTeam ? 'NOCH KEIN MITFLIEGER IM TEAM' : 'AUTOPILOT GIBT ES IM TEAM-FLUG'); return false; }
    nav.setFriend(best.id, camera.position);
  }
  ap.on = true; ap.mouse = 0; pilot.reset();
  showBanner('🤖 AUTOPILOT AN');
  nav.say(`Autopilot an. Ziel: ${nav.friend.name}.`);
  return true;
}
function autopilotOff(why){
  if (!ap.on) return;
  ap.on = false;
  showBanner(why === 'steer' ? 'AUTOPILOT AUS – DU LENKST' : 'AUTOPILOT AUS');
  if (why !== 'lost') nav.say('Autopilot aus.');
}
/** Ein Bild auf dem Besen: Autopilot lenken lassen. Gibt die gewünschte Geschwindigkeit zurück (oder null). */
function autopilotStep(dt, ti){
  ap.mouse *= Math.exp(-3 * dt);
  if (!ap.on) return null;
  const manual = keys['KeyW'] || keys['KeyA'] || keys['KeyS'] || keys['KeyD'] || keys['Space'] || keys['KeyC']
    || keys['ControlLeft'] || keys['ControlRight'] || (ti && (ti.thrust || ti.brake || ti.sx || ti.sy)) || ap.mouse > AP_MOUSE_OFF;
  if (manual) { autopilotOff('steer'); return null; }
  const f = nav.friend && nav.friendById(nav.friend.id);
  if (!f) { autopilotOff('lost'); return null; }
  _apGoal.set(f.x, f.y, f.z);
  const r = pilot.update(dt, { pos: camera.position, yaw, pitch, cur: broom.speed, goal: _apGoal, goalVel: f.vel, goalYaw: f.ry,
    ahead: (L, out) => nav.airAhead(L, out) || out.copy(_apGoal) });
  yaw = r.yaw; pitch = r.pitch;
  return r.vel;
}
/** Ereignis eines Mitfliegers (Server-Raum 'explore', Nachricht 'fx'). */
function onFlyFx(d){
  if (!(exploreTeam || dmActive) || !d || !d.from) return;
  const f = remoteAvatars.get(d.from)?.flyer;
  if (d.type === 'move') { f?.playMove(d.move, d.dir, +d.pitch || 0); return; }
  if (d.type === 'gl' || d.type === 'gw') {                // Granate eines Mitspielers: aus dem Granatwerfer oder von Hand geworfen
    const pos = vec3(d.pos), dir = vec3(d.dir); if (!pos || !dir) return;
    if (d.type === 'gw') { granateWerfen(pos, dir, true); return; }
    granateAbschiessen(pos, dir, true);
    audio.shot?.('granatwerfer', mitschuss.hoer(pos));      // leiser mit dem Abstand
    return;
  }
  if (d.type === 'spit') {
    const dir = vec3(d.dir); if (!dir) return;
    f?.playOnce('Spit');
    const pos = f ? f.mouthPos(_fp) : vec3(d.pos); if (!pos) return;
    balls.spawn({ pos, dir, owner: d.from, id: d.id | 0 });
    return;
  }
  if (d.type === 'ram') {                                    // jemand rammt jemanden (boost.js)
    const dir = vec3(d.dir), hart = d.art === 'td'; if (!dir) return;
    if (d.target !== net.sessionId) { const a = remoteAvatars.get(d.target); if (a?.flyer) impact(a.flyer.center(new THREE.Vector3()), '#ffb050', 18); return; }
    if (!broom.active) return;
    if (fly.shOn) { ownShieldHit(0.5); return; }
    broom.knock(hart ? 1 : 0.4); broom.stoss(dir.clampLength(0, 1).multiplyScalar(hart ? 20 : 11)); flyFlash('hit');
    if (hart) broom.startMove('roll', Math.random() < 0.5 ? 'left' : 'right');
    boost.getroffen(_fp.copy(camera.position), hart, net.getPlayer(d.from)?.name || 'einem Mitflieger');
    return;
  }
  const pt = vec3(d.point); if (!pt) return;
  balls.remove(d.from, d.ball | 0, false);
  if (d.type === 'shieldHit') {
    if (d.target === net.sessionId) ownShieldHit(d.dmg);
    else remoteAvatars.get(d.target)?.flyer?.shield.hit(pt);
  } else if (d.type === 'hit') {
    if (d.target === net.sessionId) gotHit(d.from, pt, d.w);
    else impact(pt, '#9fe8ff', d.w === 'mg' ? 5 : 12);
  }
}

// ---------- Minigun am Besen (BESEN-AUFGABEN.md 3b) ----------
// Linke Maustaste im Erkundungsflug: Läufe laufen in 0,3 s an, erst bei voller Drehzahl wird gefeuert (MG_RATE/s,
// Leuchtspur aus der Mündung zur Bildmitte). Treffer an Mitfliegern werden je Ziel gesammelt und alle MG_FLUSH s
// gemeldet: ohne Schild bremst das kurz ab, mit Schild kostet jede Kugel etwas Schildenergie. Lebenspunkte gibt es nicht.
const _md = new THREE.Vector3(), _mu = new THREE.Vector3(), _mo = new THREE.Vector3(), _me = new THREE.Vector3(), _mt = new THREE.Vector3();
const _mdir = new THREE.Vector3();     // Blickrichtung der Kamera, getrennt von _md (Flugrichtung der Kugel)
const mgFlash = createMuzzleFlash(); scene.add(mgFlash);
/** Eigene Mündung: so weit vor und unter der Kamera wie beim Modell der gewählten Figur (flyer.js CHARACTERS.muzzle). */
function localMuzzle(out){
  camera.getWorldDirection(_mdir);                       // IMMER zuerst, auch wenn die Figur sichtbar ist
  if (selfShown()) return me.f.muzzlePos(out);           // eigene Figur sichtbar: Mündung aus dem Knoten
  _mu.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const m = CHARACTERS[selChar].muzzle;
  return out.copy(camera.position).addScaledVector(_mdir, m.fwd).addScaledVector(_mu, -m.down);
}
function mgShot(){
  localMuzzle(_mo);
  // Ziel: der Punkt, auf den das Fadenkreuz wirklich zeigt (Wand davor, sonst 60 m). Die Kugel fliegt
  // von der Mündung dorthin, dadurch schwenkt sie auf kurze Entfernung richtig ein.
  ray.set(camera.position, _mdir); ray.far = MG_RANGE;
  const aim = ray.intersectObjects(worldColliders, true)[0];
  ray.far = Infinity;
  _mt.copy(camera.position).addScaledVector(_mdir, aim ? aim.distance : 60);
  _md.subVectors(_mt, _mo).normalize();
  _md.x += (Math.random() - 0.5) * 2 * MG_SPREAD; _md.y += (Math.random() - 0.5) * 2 * MG_SPREAD; _md.z += (Math.random() - 0.5) * 2 * MG_SPREAD;
  _md.normalize();
  ray.set(_mo, _md); ray.far = MG_RANGE;
  const w = ray.intersectObjects(worldColliders, true)[0];
  ray.far = Infinity;
  let best = w ? w.distance : MG_RANGE, hitId = null;
  if (exploreTeam) for (const [id, a] of remoteAvatars) {
    if (!a.flyer) continue;
    const p = net.getPlayer(id), t = a.flyer.rayHit(_mo, _md, !!(p && p.sh));
    if (t >= 0 && t < best) { best = t; hitId = id; }
  }
  if (dmActive) for (const [id, a] of remoteAvatars) {    // Deathmatch: Trefferkasten (zu Fuß und auf dem Besen)
    if (!a.dmBox || net.getPlayer(id)?.dead) continue;
    ray.set(_mo, _md); ray.far = best;
    const h = ray.intersectObject(a.dmBox, false)[0];
    ray.far = Infinity;
    if (h && h.distance < best) { best = h.distance; hitId = id; }
  }
  _me.copy(_mo).addScaledVector(_md, best);
  tracer(_mo, _me, '#ffd27a', 1.2, 0.06);
  if (hitId) {
    const h = fly.mgHits.get(hitId) || { n: 0, point: new THREE.Vector3() };
    h.n++; h.point.copy(_me); fly.mgHits.set(hitId, h);
    const p = net.getPlayer(hitId);
    if (p && p.sh) remoteAvatars.get(hitId)?.flyer?.shield.hit(_me);
    else if (Math.random() < 0.4) impact(_me.clone(), '#9fe8ff', 4);
  } else if (w && Math.random() < 0.4) impact(w.point, '#ffcf7a', 3);
  audio.play('shot_rifle', { volume: 0.26, pitch: 1.35, pitchJitter: 0.08 });
}
/** Gesammelte Treffer melden (eine Nachricht je Ziel und MG_FLUSH). */
function flushMgHits(){
  for (const [id, h] of fly.mgHits) {
    const p = net.getPlayer(id);
    if (p && p.sh) sendFlyFx({ type: 'shieldHit', target: id, point: arr3(h.point), ball: -1, dmg: +Math.min(1, h.n * MG_SHIELD_PER_HIT).toFixed(3) });
    else {
      sendFlyFx({ type: 'hit', target: id, point: arr3(h.point), ball: -1, w: 'mg' }); showHitmarker(false);
      if (dmActive) { net.sendHit(id, Math.min(100, h.n * DM_MG_DMG)); audio.hit(true); }
    }
  }
  fly.mgHits.clear();
}
/** Schüsse eines Mitfliegers (nur zum Ansehen): Leuchtspur aus seiner Mündung in seine Blickrichtung, Ton nach Abstand. */
function remoteMgShot(a, p){
  const from = a.flyer.muzzlePos(_mo);
  const cp = Math.cos(p.pt || 0);
  _md.set(-Math.sin(p.ry) * cp, Math.sin(p.pt || 0), -Math.cos(p.ry) * cp);
  _md.x += (Math.random() - 0.5) * 0.03; _md.y += (Math.random() - 0.5) * 0.03; _md.z += (Math.random() - 0.5) * 0.03;
  _md.normalize();
  ray.set(from, _md); ray.far = 90;                      // Leuchtspur endet an Baum, Haus und Hügel
  const wand = dmActive ? ray.intersectObjects(worldColliders, true)[0] : null;
  ray.far = Infinity;
  tracer(from, _me.copy(from).addScaledVector(_md, wand ? wand.distance : 90), '#ffd27a', 1.2, 0.06);
  a.mgSnd = !a.mgSnd;
  const vol = 0.24 * (1 - Math.min(1, from.distanceTo(camera.position) / 160));
  if (a.mgSnd && vol > 0.02) audio.play('shot_rifle', { volume: vol, pitch: 1.35, pitchJitter: 0.08 });
}
// Anlauf-Surren: Sägezahn durch einen Tiefpass, Tonhöhe und Lautstärke folgen der Drehzahl
let mgSnd = null;
function mgWhine(k){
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
  mgSnd.g.gain.setTargetAtTime(0.045 * k * (audio.volume ?? 0.85), t, 0.06);
}

// ----------------------------------------------------------------------------
// Waffen-Arsenal: eigene Waffenmodelle mit Händen und Animationen (src/arsenal.js, src/weapons/)
// ----------------------------------------------------------------------------
renderer.autoClear = false;

// Weiches Fülllicht an der Kamera
const fill = new THREE.PointLight('#ffd2a0', 2.8, 58, 1.4);
fill.position.set(0, 0.4, -3); camera.add(fill);

let schussNr = 0;                                          // eigene Schüsse zu Fuß, 0 … 65535
const arsenal1 = new Arsenal({
  renderer,
  camera,
  audioManager: audio,
  onShotFired: (def, ballistics) => {
    // Rückstoß
    const ck = def.camKick ?? 1, kp = (0.007 + Math.random() * 0.005) * ck, ky = (Math.random() * 2 - 1) * 0.004 * ck;
    recoil.x += kp; recoil.y += ky;
    pitch += recoil.x * 0.35;

    // Granatwerfer: keine Kugel, sondern eine Granate im Bogen (explodiert beim Aufprall)
    if (def.sound === 'granatwerfer') {
      const dir = camera.getWorldDirection(new THREE.Vector3());
      const from = muendungImBild(_muendung) ?? camera.getWorldPosition(_muendung).addScaledVector(dir, 0.6);
      granateAbschiessen(from, dir);
      sendFlyFx({ type: 'gl', pos: arr3(from), dir: arr3(dir) });
      updateAmmo();
      return;
    }

    schussNr = (schussNr + 1) & 0xffff;                    // zählt für die anderen mit (figurDaten → mitschuss.js)

    // Sichtbares Geschoss der Waffe (Manifest "projectile"), sonst eine Leuchtspur. Es startet an der
    // Muendung, die man im Bild sieht - nicht in der Bildmitte, wo man es nie zu sehen bekam.
    const muzzle = hitscanShot(def.damage || 35, {
      from: muendungImBild(_muendung),
      geschoss: def.projectile || GESCHOSS_STANDARD,
    });

    if (mpActive && net.connected) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      net.sendShoot(muzzle.x, muzzle.y, muzzle.z, dir.x, dir.y, dir.z);
    }
    updateAmmo();
  }
});

// Waffen 2 (Sven, 14.12.2026): fertig animierte Waffen aus Sketchfab-Paketen, eigenes Arsenal
// (src/arsenal2.js). "arsenal" ist eine Weiche: alles im Spiel spricht mit dem Arsenal, das gerade
// in der Hand ist. Umgeschaltet wird nur ueber das eine Waffen-Inventar (beimAusruesten).
const arsenal2 = new Arsenal2({
  renderer, camera, audioManager: audio, onShotFired: arsenal1.onShotFired,
  vorlage: arsenal1, feuerBauer: makeMuzzleFlash,
});
let arsenalAktiv = arsenal1;
const arsenal = new Proxy({}, {
  get(_, k) { const a = arsenalAktiv, v = a[k]; return typeof v === 'function' ? v.bind(a) : v; },
  set(_, k, v) { arsenalAktiv[k] = v; return true; },
});
/** Alle Waffen aus beiden Arsenalen, in fester Reihenfolge. */
const alleWaffen = () => [arsenal2, arsenal1].flatMap((a) => ['primary', 'secondary'].flatMap((k) => a.weaponsOfClass(k)));
const waffeVon = (id) => arsenal2.findWeapon(id) ?? arsenal1.findWeapon(id);
/** Die zwei gewaehlten Waffen (Taste 1 und 2). Jede Waffe passt auf jeden Platz (Sven, 26.12.2026). */
const waffenWahl = { primary: 'w2_m4', secondary: 'hand_pistole' };
/** Waffe auf einen Platz legen; liegt sie schon auf dem anderen, tauschen die beiden. */
function waffeAufPlatz(wahl, platz, id) {
  const anderer = platz === 'primary' ? 'secondary' : 'primary';
  if (wahl[anderer] === id) wahl[anderer] = wahl[platz];
  wahl[platz] = id;
}
function waffenWahlLesen() {
  try {
    const g = JSON.parse(localStorage.getItem('fm.wahl') || 'null');
    for (const p of ['primary', 'secondary']) if (g?.[p] && waffeVon(g[p])) waffenWahl[p] = g[p];
  } catch { /* privat */ }
  if (waffenWahl.primary === waffenWahl.secondary) waffenWahl.secondary = waffenWahl.primary === 'hand_pistole' ? 'w2_m4' : 'hand_pistole';
}
function waffenWahlMerken() { try { localStorage.setItem('fm.wahl', JSON.stringify(waffenWahl)); } catch { /* privat */ } }
/** Eine Waffe in die Hand nehmen, egal aus welchem Arsenal. Kommt beim Laden eine neuere Auswahl dazwischen, gilt die. */
let nehmNr = 0;
async function waffeNehmen(id) {
  const nr = ++nehmNr;
  const ziel = arsenal2.findWeapon(id) ? arsenal2 : arsenal1;
  if (!ziel.findWeapon(id)) return false;
  await arsenal1.init();                 // Waffen 2 übernimmt Umgebungslicht und Zielfernrohr-Bild von Waffen 1
  if (ziel === arsenal2) await arsenal2.init();
  if (!await ziel.loadWeapon(id)) return false;
  if (nr !== nehmNr) return true;
  if (arsenalAktiv !== ziel) {
    arsenalAktiv.setTrigger(false);
    arsenalAktiv = ziel;
    firing = false;
    ziel.setSize?.(innerWidth, innerHeight);
    ziel.equip(id, true);
  } else if (ziel.activeId !== id) ziel.equip(id);
  updateAmmo();
  updateWeaponHud();
  return true;
}
const waffePlatz = (platz) => waffeNehmen(waffenWahl[platz]).catch((err) => console.warn('Waffe:', err));

const GESCHOSS_STANDARD = { type: 'kugel' };
const _muendung = new THREE.Vector3(), _mzA = new THREE.Vector3(), _mzB = new THREE.Vector3();

/**
 * Die Muendung, wie man sie im Bild sieht, als Punkt in der Welt. Die Waffe wird mit eigener Kamera
 * und eigenem Sichtfeld gezeichnet (60 Grad statt 75), ihr Weltpunkt laege fuer die Spielkamera an
 * anderer Stelle im Bild. Deshalb: Bildpunkt der Muendung in der Waffenkamera nehmen und in
 * gleichem Abstand vom Auge durch die Spielkamera zurueckrechnen. null, wenn keine Waffe da ist.
 */
function muendungImBild(out) {
  const vm = arsenal.vm, vc = arsenal.vmCtx?.viewCamera;
  if (!vm?.active || !vc) return null;
  vm.muzzleWorld(_mzA);
  vc.updateMatrixWorld();
  const d = _mzA.distanceTo(vc.getWorldPosition(_mzB));
  _mzA.project(vc);
  if (!(d > 0.05 && d < 3 && Math.abs(_mzA.x) < 1.5 && Math.abs(_mzA.y) < 1.5)) return null;
  camera.updateMatrixWorld();
  camera.getWorldPosition(_mzB);
  out.set(_mzA.x, _mzA.y, 0.5).unproject(camera).sub(_mzB).normalize();
  return out.multiplyScalar(d).add(_mzB);
}

/**
 * Treffer-Strahl aus der Bildschirmmitte, für die Waffen und den Zauber des Flugbesens.
 * Trifft den nächsten Gegner (Kopf zählt 2,2-fach; im Mehrspieler die Mitspieler) oder die Welt,
 * zeichnet Einschlag und Leuchtspur und gibt den Startpunkt der Spur zurück.
 * o: { from, color, thick, worldColor, life, geschoss }
 * geschoss: { type, color, speed, size, pellets, spread } - sichtbares Geschoss aus src/projectiles.js.
 * Dann zählt der Treffer erst, wenn es ankommt (eine Plasmakugel braucht auf 30 m fast eine halbe
 * Sekunde), und den Einschlag in der Welt malt das Geschoss in seiner Farbe.
 */
function hitscanShot(dmg, o = {}) {
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  const foes = mpActive ? remoteHitboxes : enemyMeshes;
  const hitsE = ray.intersectObjects(foes, false);
  const hitsW = ray.intersectObjects(worldColliders, true);
  let eHit = hitsE[0]; const wHit = hitsW[0];
  // Strahl trifft denselben Gegner knapp dahinter auch am Kopf (z. B. vorgebeugt) → Kopftreffer zählt
  if (eHit && !eHit.object.userData.isHead) {
    const hh = hitsE.find(h => h.object.userData.isHead && h.object.userData.enemyRef === eHit.object.userData.enemyRef && h.distance - eHit.distance < 0.4);
    if (hh) eHit = hh;
  }
  let end, treffen = null;
  const g = o.geschoss;
  if (eHit && (!wHit || eHit.distance < wHit.distance)) {
    end = eHit.point;
    const obj = eHit.object;
    if (obj.userData.remoteId) {
      const kopf = dmActive && dmKopfTrifft(remoteAvatars.get(obj.userData.remoteId));
      treffen = () => {
        net.sendHit(obj.userData.remoteId, dmActive ? dmSchaden(dmg, kopf) : MP_HIT_DMG);
        impact(end, '#ff6a5a', 12);
        showHitmarker(kopf);
        if (kopf) showPop('KOPFTREFFER', true);
        audio.hit(true);
      };
    } else {
      const e = obj.userData.enemyRef?.userData.rec;
      const head = !!obj.userData.isHead || (obj.geometry?.type === 'SphereGeometry' && obj.position.y > 1.4);
      treffen = () => {
        // Bis das Geschoss ankommt, kann die Runde vorbei oder der Gegner schon weg sein
        if (!e || e.dead || !enemies.includes(e)) return;
        damageEnemy(e, head ? dmg * 2.2 : dmg, head);
        impact(end, '#ff6a5a', 12);
        showHitmarker(head);
        audio.hit(true);
      };
    }
  } else if (wHit) {
    end = wHit.point;
    // Kistenfeld: Farbklecks an Boden, Mauer und Kisten; Zielscheiben klappen um
    const kf = dmActive ? kistenfeld : null;
    const ziel = kf ? wHit.object.userData.zielscheibe : null;
    const kl = kf && wHit.face ? { obj: wHit.object, n: wHit.face.normal.clone().transformDirection(wHit.object.matrixWorld) } : null;
    treffen = () => {
      if (!g) impact(end, o.worldColor || '#ffcf7a', 8);
      if (kl && kf === kistenfeld) kf.klecks(kl.obj, end, kl.n, dmFarbe);
      if (ziel && kf === kistenfeld && kf.zielscheibe(ziel)) { dmZiele++; dmBoardT = 0; showHitmarker(false); audio.hit(true); }
      else audio.einschlag(mitschuss.hoer(end));
    };
  } else {
    end = ray.ray.at(120, new THREE.Vector3());
  }
  const from = o.from ? o.from.clone() : camera.position.clone().addScaledVector(fwd, 0.4);
  if (g) {
    projectiles.fire(g.type, from, end, {
      farbe: g.color, speed: g.speed, groesse: g.size, schrot: g.pellets, streuung: g.spread,
      treffer: !!treffen, onHit: treffen,
    });
  } else {
    treffen?.();
    tracer(from, end, o.color, o.thick, o.life);
  }
  return from;
}

// ----------------------------------------------------------------------------
// FX: Tracer + Impact-Partikel  (kleiner Pool)
// ----------------------------------------------------------------------------
const UP = new THREE.Vector3(0,1,0);
// Tracer-Pool: ein Einheits-Zylinder wird pro Schuss wiederverwendet (kein Neu-Alloc/Dispose)
const tracerGeo = new THREE.CylinderGeometry(0.02,0.02,1,6);
const tracerPool = [];
for(let i=0;i<24;i++){ const m=new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color:'#ffd98a', transparent:true, opacity:0, fog:false }));
  m.visible=false; m.renderOrder=5; m.userData.life=0; scene.add(m); tracerPool.push(m); }
let tracerIdx=0;
function tracer(from, to, color = '#ffd98a', thick = 1, life = 0.08){   // Besen-Zauber: blau, breiter, leuchtet länger
  const m = tracerPool[tracerIdx=(tracerIdx+1)%tracerPool.length];
  const dir = new THREE.Vector3().subVectors(to,from); const len = dir.length()||0.001;
  m.position.copy(from).addScaledVector(dir,0.5);
  m.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(1/len));
  m.material.color.set(color);
  m.scale.set(thick,len,thick); m.material.opacity=0.9; m.visible=true; m.userData.life=life;
}
// Impact-Pool: feste Anzahl Points-Objekte, wiederverwendet
const SPARK_N=18; const sparkPool=[];
for(let i=0;i<16;i++){ const geo=new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARK_N*3),3));
  const pts=new THREE.Points(geo, new THREE.PointsMaterial({ color:'#ffcf7a', size:0.14, transparent:true, opacity:0, depthWrite:false, fog:false }));
  pts.visible=false; scene.add(pts); sparkPool.push({ pts, geo, v:[], life:0 }); }
let sparkIdx=0;
function impact(pos, color='#ffcf7a', n=SPARK_N){
  n = Math.max(1, Math.min(n|0, SPARK_N));                        // Count wieder ehren → Todes-Burst (18) > Wand-Ping (8) (Fix R4 #1)
  const s = sparkPool[sparkIdx=(sparkIdx+1)%sparkPool.length];
  const p = s.geo.attributes.position.array; s.v.length=0;
  for(let i=0;i<SPARK_N;i++){
    if(i<n){ p[i*3]=pos.x; p[i*3+1]=pos.y; p[i*3+2]=pos.z;
      s.v.push(new THREE.Vector3((Math.random()*2-1),Math.random()*1.4,(Math.random()*2-1)).multiplyScalar(4+Math.random()*4)); }
    else { p[i*3]=0; p[i*3+1]=-9999; p[i*3+2]=0; }              // überzählige Partikel wegparken (unsichtbar)
  }
  s.geo.attributes.position.needsUpdate=true; s.pts.material.color.set(color); s.pts.material.opacity=1; s.pts.visible=true; s.life=0.5;
}
// Sichtbare Geschosse der Waffen: Leuchtspur, Bolzen, Puls, Plasma, Raygun, Laser (src/projectiles.js)
const projectiles = createProjectiles(scene, camera);
// Explosionen und die Rauchspur der Granaten (src/knall.js)
const knall = createKnall({ scene, bildhoehe: () => renderer.domElement.height });
// Waffen und Schüsse der Mitspieler zu Fuß (src/mitschuss.js)
const mitschuss = createMitschuss({ scene, camera, renderer, arsenal1, arsenal2, projectiles, audio, wand: () => worldColliders, einfach: TOUCH });
// Womit die Mitspieler fahren (src/mitfahrer.js)
const mitfahrer = createMitfahrer({ scene, camera, renderer, groundAt: (x, z) => groundAt(x, z), besenZeigen });

// ----------------------------------------------------------------------------
// Feinde (Bots)
// ----------------------------------------------------------------------------
const enemies = [];
const enemyMeshes = [];
const bodyMat = new THREE.MeshStandardMaterial({ color:'#6b7789', roughness:.6, metalness:.12, emissive:'#2a3340', emissiveIntensity:.35 });  // heller + leichtes Self-Fill → nie fast-schwarz, Arme/Waffe lesbar (Fix #1)
const headMat = new THREE.MeshStandardMaterial({ color:'#7d8a9c', roughness:.58, metalness:.12, emissive:'#2a3340', emissiveIntensity:.35 });  // Kopf heller → Value-Stufe
const earMat  = new THREE.MeshStandardMaterial({ color:'#565062', roughness:.85, emissive:'#ff4d6d', emissiveIntensity:.22 });
const eyeMat  = new THREE.MeshStandardMaterial({ color:'#ff4d6d', emissive:'#ff4d6d', emissiveIntensity:1.7 });
const outlineMat = new THREE.MeshBasicMaterial({ color:'#ffcf9a', side:THREE.BackSide }); // Inverted-Hull-Rim
// blobTex wird oben (Welt-Sektion) definiert und hier wiederverwendet

function outlineShell(mesh, scale=1.07){ const o=new THREE.Mesh(mesh.geometry, outlineMat); o.scale.setScalar(scale); mesh.add(o); }
// Gegner-Typen: Verschiedene Rollen (Klassische Söldner vs. wilde gefräßige Zombies)
// Der Söldner-Modus ist vorerst ausgeblendet. Der User hat am 22.11.2026 gesagt: „verstecke den Söldnermodus,
// wir machen da später noch was“. Der Code bleibt vollständig. Mit true kommen die Modus-Wahl im Startmenü,
// die Umschalter in Pause und Game Over und die Söldner-Spalte der Bestenliste zurück.
const SOELDNER_SICHTBAR = false;
// Kampfmodi (Zombies, Söldner, Deathmatch, Waffenkammer) ausgeblendet: Flying Much ist für Kinder gedacht, niemand hat
// eine Waffe in der Hand. true zeigt sie wieder (später z. B. nur für angemeldete Erwachsene).
const KAMPF_SICHTBAR = false;
// Waffen-Testmodus: zeigt die Waffe in der Hand, die Waffenkammer, das Waffen-HUD und das
// Fadenkreuz zu Fuss, OHNE die Kampfmodi anzuschalten - es kommen also keine Zombies,
// keine Soeldner und kein Deathmatch dazu. Nur zum Ansehen und Einmessen der Modelle
// (Sven am 02.12.2026: "zum testen muss ich das alles sehen").
// Auf false stellen, und zu Fuss ist wieder niemand bewaffnet.
const WAFFEN_TEST = true;
const WAFFEN_AN = KAMPF_SICHTBAR || WAFFEN_TEST;
if (!WAFFEN_AN) document.body.classList.add('nokampf');
// Auch in Much zu Fuß eine Waffe in der Hand und schießen, online genauso wie lokal (Sven, 26.12.2026; vom 20.12. bis
// dahin nur lokal). Kaputt geht nichts und verletzt wird niemand: Im Erkundungsraum gibt es keine Gegner und keine
// Lebenspunkte. Handys haben keinen Abzug (wie im Deathmatch), dort bleibt Much ohne Waffe.
const WAFFEN_IN_MUCH = WAFFEN_TEST && !TOUCH;
// Mit dem Mausrad durch alle Waffen blaettern, damit nicht jedes Mal das Menue aufgehen muss.
const WAFFEN_BLAETTERN = WAFFEN_IN_MUCH;
/** Hat man zu Fuß gerade eine Waffe? Im Deathmatch immer, in Much am PC. */
function zuFussWaffe(){ return WAFFEN_IN_MUCH || dmActive; }
if (WAFFEN_IN_MUCH) document.body.classList.add('waffentest');
const MODES_OK = !KAMPF_SICHTBAR ? ['explore'] : SOELDNER_SICHTBAR ? ['classic', 'zombies', 'explore'] : ['zombies', 'explore'];
let gameMode = (TOUCH || !KAMPF_SICHTBAR) ? 'explore'             // 'classic' | 'zombies' | 'explore'
  : (MODES_OK.includes(localStorage.getItem('rod.gameMode')) ? localStorage.getItem('rod.gameMode') : 'zombies');

function pickEnemyType(){
  if (gameMode === 'zombies') {
    const r = Math.random();
    if (r < 0.28) {
      // Wilder Zombie (Runner) - schnellste Zombie-Art, aber mit 4.3 m/s IMMER NOCH langsamer als Spieler-Gehen (5.2) & Sprint (8.5)
      return {
        key: 'zombie_runner',
        name: 'Wilder Zombie',
        hp: 70 + wave * 8,
        speed: 4.3,
        scale: 1.22,
        tint: '#3b4530',      // Faulig-grünliches Verwesungsfleisch
        visor: '#ff3300',     // Blutrote dämonisch glühende Augen
        scoreMul: 1.5,
        isZombie: true
      };
    }
    if (r < 0.48) {
      // Gefräßiger Koloss (Brute) - massiv & zäh, aber langsam (2.5 m/s)
      return {
        key: 'zombie_brute',
        name: 'Gefräßiger Koloss',
        hp: 190 + wave * 22,
        speed: 2.5,
        scale: 1.58,
        tint: '#283024',      // Dunkles modriges Fleisch
        visor: '#39ff14',     // Toxisch leuchtende Augen
        scoreMul: 2.2,
        isZombie: true
      };
    }
    // Normaler Zombie (Shambler) - gemächlicher Zombielauf (3.3 m/s)
    return {
      key: 'zombie_shambler',
      name: 'Verwesender Zombie',
      hp: 55 + wave * 6,
      speed: 3.3,
      scale: 1.30,
      tint: '#444d3b',      // Verrotteter Graugrünton
      visor: '#ff6600',     // Glühende Zombie-Augen
      scoreMul: 1,
      isZombie: true
    };
  }

  // Klassischer Söldner-Modus
  const r = Math.random();
  if (r < 0.25) {
    return {
      key: 'scout',
      name: 'Späher',
      hp: 65,
      speed: 4.2,
      scale: 1.15,
      tint: '#4ea8de',       // Blaue taktische Markierung
      visor: '#64dfdf',      // Helles Cyber-/Visor-Visier
      scoreMul: 1,
      isZombie: false
    };
  }
  if (r < 0.45) {
    return {
      key: 'heavy',
      name: 'Schwerer Soldat',
      hp: 220,
      speed: 1.6,
      scale: 1.55,
      tint: '#c1121f',       // Rote Rüstungs-/Tarnungs-Markierung
      visor: '#ff4d6d',      // Rotes Kampf-Visier
      scoreMul: 2,
      isZombie: false
    };
  }
  return {
    key: 'normal',
    name: 'Sturmsoldat',
    hp: 100,
    speed: 2.5 + Math.random() * 1.0,
    scale: 1.32,
    tint: null,            // Original Urban Tactical Uniform
    visor: null,
    scoreMul: 1,
    isZombie: false
  };
}

function makeEnemy(x, z){
  const cfg = pickEnemyType();
  const ownMats = [];
  const flashMats = [];
  const g = new THREE.Group();
  g.name = 'enemy';

  let mixer = null;
  let idleAction = null;
  let runAction = null;
  let walkAction = null;
  let zombie = null, hit = null;

  if (cfg.isZombie && zombieTemplate) {
    ({ zombie, hit, mixer } = buildZombie(cfg, g, ownMats, flashMats));
  } else if (soldierTemplate) {
    const inst = cloneSkinned(soldierTemplate.scene);
    inst.scale.setScalar(cfg.scale);
    // Soldat schaut im Original in die entgegengesetzte Richtung (-Z); 180° drehen,
    // damit seine Front sauber zur Lauf-/Zielrichtung (to.x, to.z) passt:
    inst.rotation.y = Math.PI;
    g.add(inst);

    if (soldierTemplate.animations && soldierTemplate.animations.length > 0) {
      mixer = new THREE.AnimationMixer(inst);
      const findClip = (name, re) =>
        THREE.AnimationClip.findByName(soldierTemplate.animations, name) ||
        soldierTemplate.animations.find(c => re.test(c.name)) ||
        soldierTemplate.animations[0];

      const idleClip = findClip('Idle', /idle|stand/i);
      const runClip  = findClip('Run',  /run/i);
      const walkClip = findClip('Walk', /walk/i);

      if (idleClip) idleAction = mixer.clipAction(idleClip);
      if (runClip)  runAction  = mixer.clipAction(runClip);
      if (walkClip) walkAction = mixer.clipAction(walkClip);

      if (runAction && idleAction) {
        runAction.time = Math.random() * (runClip ? runClip.duration : 1);
        runAction.play();
      } else if (idleAction) {
        idleAction.play();
      }
      mixer.update(0.01);
    }

    inst.traverse(obj => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      // Raycast auf SkinnedMesh deaktivieren: Three.js testet gegen die unbewegte
      // statische Bind-Pose. Die präzisen Hitboxen übernehmen die Treffererkennung.
      obj.raycast = () => {};

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      obj.material = mats.map(m => {
        const cloned = m.clone();
        ownMats.push(cloned);
        if (cloned.isMeshStandardMaterial) {
          if (cfg.isZombie) {
            cloned.roughness = 0.95;
            cloned.metalness = 0.05;
          }
          if (cfg.tint && (obj.name.toLowerCase().includes('mesh') || !obj.name.toLowerCase().includes('visor'))) {
            cloned.color.lerp(new THREE.Color(cfg.tint), cfg.isZombie ? 0.75 : 0.5);
          }
          if (cfg.visor && obj.name.toLowerCase().includes('visor')) {
            cloned.color.set(cfg.visor);
            cloned.emissive.set(cfg.visor);
            cloned.emissiveIntensity = cfg.isZombie ? 2.5 : 0.9;
          }
          flashMats.push({
            mat: cloned,
            emissive: cloned.emissive.clone(),
            intensity: cloned.emissiveIntensity
          });
        }
        return cloned;
      });
      if (Array.isArray(obj.material) && obj.material.length === 1) obj.material = obj.material[0];
    });
  } else {
    // Prozedurales Fallback, falls Modell noch lädt
    let bMat = bodyMat, hMat = headMat;
    if(cfg.tint){ bMat = bodyMat.clone(); bMat.color.set(cfg.tint); ownMats.push(bMat); }
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.35,0.7,4,10), bMat); torso.position.y=1.05; torso.castShadow=true; g.add(torso);
    const head  = new THREE.Mesh(new THREE.SphereGeometry(0.28,14,12), hMat); head.position.y=1.75; head.castShadow=true; g.add(head);
  }

  // Unsichtbare, performante Trefferboxen (Körper-Kapsel + Kopf-Kugel für Headshots)
  if (!hit) {
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    ownMats.push(hitMat);

    const torsoHb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.38 * cfg.scale, 1.15 * cfg.scale, 4, 8),
      hitMat
    );
    torsoHb.position.y = 0.88 * cfg.scale;
    torsoHb.userData.enemyRef = g;
    g.add(torsoHb);

    const headHb = new THREE.Mesh(
      new THREE.SphereGeometry(0.25 * cfg.scale, 8, 8),
      hitMat
    );
    headHb.position.y = 1.72 * cfg.scale;
    headHb.userData.enemyRef = g;
    headHb.userData.isHead = true;
    g.add(headHb);

    hit = [torsoHb, headHb];
  }

  // Dynamischer Bodenschatten
  if (typeof blobTex !== 'undefined' && blobTex) {
    const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
    ownMats.push(blobMat);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.4 * cfg.scale, 1.4 * cfg.scale), blobMat);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    blob.raycast = () => {};
    g.add(blob);
  }

  g.position.set(x, groundAt(x, z), z);

  const e = {
    g,
    hp: cfg.hp,
    maxHp: cfg.hp,
    speed: cfg.speed,
    scoreMul: cfg.scoreMul,
    type: cfg.key,
    name: cfg.name,
    isZombie: Boolean(cfg.isZombie),
    groanCd: 2.0 + Math.random() * 3.5,
    scale: cfg.scale,
    dead: false,
    cd: 1 + Math.random(),
    deathT: 0,
    bob: Math.random() * 6,
    losT: 0,
    blocked: false,
    walk: Math.random() * 6,
    mixer,
    idleAction,
    runAction,
    walkAction,
    curAction: 'run',
    z: zombie,                 // echtes Zombie-Modell: Animations-Zustand (siehe zombieAnimate)
    hitboxes: hit,
    flashMats,
    flashUntil: 0,
    ownMats
  };
  g.userData.rec = e;
  if (zombie && Math.random() < 0.35) { zombie.roarT = 2.4; audio.zombieGroan(); }   // mancher Zombie brüllt erst einmal

  scene.add(g);
  enemies.push(e);
  enemyMeshes.push(...hit);
  return e;
}

// ----------------------------------------------------------------------------
// Echte Zombies (CGTrader-Modell, umgewandelt mit tools/zombie_convert.html + tools/zombie_textures.py)
// Ein Mesh (1 Draw-Call), 124 Knochen, 12 Animationen, 3 Hautvarianten, leuchtende Augen.
// Die Lizenz verlangt, dass Spieler das Modell nicht herausholen können: Modell und Texturen kommen deshalb nur
// verschlüsselt an (zombie.pak, gepackt mit tools/zombie_pack.mjs) und werden erst hier im Speicher geöffnet.
// ----------------------------------------------------------------------------
const ZOMBIE_DIR = 'assets/models/zombie/';
const ZOMBIE_RUN_SPEED = 1.25;      // m/s, die die Lauf-Animation bei 1,82 m Körpergröße ohne Rutschen darstellt
async function loadZombieTemplate(){
  const files = await loadPak(ZOMBIE_DIR + 'zombie.pak', ZOMBIE_DIR + 'zombie.key');
  const file = (f) => { const b = files.get(f); if (!b) throw new Error('Zombie-Paket ohne ' + f); return b; };
  const glb = file('zombie.glb');
  const gltf = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  const rod = gltf.scene.userData.rod || {};
  // Texturen direkt aus dem Speicher dekodieren – ohne Datei-URL, die man im Browser abspeichern könnte.
  // ImageBitmap ignoriert flipY/premultiplyAlpha, deshalb beim Dekodieren spiegeln (wie früher der TextureLoader).
  const tex = async (f, srgb) => {
    const img = await createImageBitmap(new Blob([file(f)], { type: 'image/webp' }),
      { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const t = new THREE.Texture(img);
    t.flipY = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };
  const eyes = await tex('eyes.webp', true);
  const skins = [];
  for (let n = 1; n <= 3; n++) {
    try {
      const [map, normalMap, orm] = await Promise.all([tex(`skin${n}_albedo.webp`, true), tex(`skin${n}_normal.webp`, false), tex(`skin${n}_orm.webp`, false)]);
      skins.push(new THREE.MeshStandardMaterial({ map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1,
        alphaTest: 0.5, emissive: '#ff5a1f', emissiveMap: eyes, emissiveIntensity: 2.4 }));
    } catch (e) { if (n === 1) throw e; }
  }
  let mesh = null;
  gltf.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  if (!mesh || !skins.length) throw new Error('zombie.glb ohne Mesh oder Texturen');
  const H = rod.height || 182.44;
  mesh.userData.sharedGeo = true;                         // Geometrie gehört der Vorlage – beim Entfernen nicht freigeben
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H * 0.5, 0), H * 1.6);   // großzügig: auch Sterbe-Animationen
  gltf.scene.updateMatrixWorld(true);
  // Treffer-Zonen in Vorlagen-Koordinaten: Kopf-Kugel am Kopfknochen, Rumpf-Kapsel Hüfte → Hals
  const bone = (re) => { let b = null; gltf.scene.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; };
  const head = bone(/Head$/), hips = bone(/Hips$/), neck = bone(/Neck$/) || bone(/Spine2$/);
  const wp = (o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const headC = wp(head); headC.y -= 0.06 * H;           // Kopfknochen sitzt nahe am Scheitel
  const hipsP = wp(hips), neckP = wp(neck);
  const chestP = hipsP.clone().lerp(neckP, 0.72);        // Rumpf endet unterhalb des Halses → verdeckt den Kopf nicht
  const torsoMid = hipsP.clone().lerp(chestP, 0.5), torsoLen = hipsP.distanceTo(chestP);
  const localDir = (b, dirWorld) => { const q = new THREE.Quaternion(); b.getWorldQuaternion(q); return dirWorld.clone().applyQuaternion(q.invert()).normalize(); };
  const clips = new Map(gltf.animations.map(c => [c.name, c]));
  return {
    scene: gltf.scene, clips, skins, H, footY: rod.footY || 0,
    headName: head.name, headLocal: head.worldToLocal(headC.clone()), headR: 0.075 * H,
    hipsName: hips.name, torsoLocal: hips.worldToLocal(torsoMid.clone()), torsoLen, torsoR: 0.11 * H,
    torsoQuat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), localDir(hips, neckP.clone().sub(hipsP))),
    hipsY: hipsP.y - (rod.footY || 0),
  };
}

function buildZombie(cfg, g, ownMats, flashMats){
  const Z = zombieTemplate;
  const zH = 1.42 * cfg.scale, s = zH / Z.H;            // Runner 1,73 m, Normal 1,85 m, Koloss 2,24 m
  const inst = cloneSkinned(Z.scene);
  inst.scale.setScalar(s); inst.position.y = -Z.footY * s;
  g.add(inst);
  // Hautvariante: Koloss modrig-grün, sonst zufällig
  const skinIdx = cfg.key === 'zombie_brute' ? Math.min(2, Z.skins.length - 1) : (Math.random() * Z.skins.length) | 0;
  const mat = Z.skins[skinIdx].clone();
  mat.emissive.set(cfg.visor || '#ff5a1f');
  ownMats.push(mat);
  inst.traverse(o => { if (o.isSkinnedMesh) { o.material = mat; o.castShadow = true; o.raycast = () => {}; } });
  flashMats.push({ mat, color: mat.color.clone(), emissive: mat.emissive.clone(), intensity: mat.emissiveIntensity });
  // Treffer-Zonen folgen der Animation (Kopf am Kopfknochen, Rumpf an der Hüfte) + Beine statisch
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  ownMats.push(hitMat);
  const headHb = new THREE.Mesh(new THREE.SphereGeometry(Z.headR, 8, 6), hitMat);
  headHb.position.copy(Z.headLocal); headHb.userData.isHead = true;
  inst.getObjectByName(Z.headName).add(headHb);
  const torsoHb = new THREE.Mesh(new THREE.CapsuleGeometry(Z.torsoR, Z.torsoLen, 3, 8), hitMat);
  torsoHb.position.copy(Z.torsoLocal); torsoHb.quaternion.copy(Z.torsoQuat);
  inst.getObjectByName(Z.hipsName).add(torsoHb);
  const legH = Z.hipsY * s;
  const legsHb = new THREE.Mesh(new THREE.CapsuleGeometry(0.22 * zH / 1.8, Math.max(0.1, legH - 0.3), 3, 8), hitMat);
  legsHb.position.y = legH / 2 + 0.05;
  g.add(legsHb);
  const hit = [headHb, torsoHb, legsHb];
  for (const h of hit) h.userData.enemyRef = g;
  // Animationen
  const mixer = new THREE.AnimationMixer(inst);
  const act = {};
  for (const [name, clip] of Z.clips) act[name] = mixer.clipAction(clip);
  const runScale = THREE.MathUtils.clamp(cfg.speed / (ZOMBIE_RUN_SPEED * zH / 1.82), 0.8, 3.0);
  const z = { act, base: 'run', baseClip: 'run', runScale, roarT: 0, staggerT: 0, hitT: 0,
    attackClip: Math.random() < 0.5 ? 'atack1' : 'atack3' };
  act.run.setEffectiveTimeScale(runScale);
  act.run.time = Math.random() * Z.clips.get('run').duration;
  act.run.play();
  mixer.update(0.01);
  return { zombie: z, hit, mixer };
}

/** Zombie-Animation: Brüllen → Rennen ↔ Angreifen, Treffer-Zucken, Sterben (Basis-Animation per Überblendung). */
function zombieAnimate(e, dt, dist){
  const z = e.z;
  z.roarT = Math.max(0, z.roarT - dt);
  z.staggerT = Math.max(0, z.staggerT - dt);
  if (z.hitT > 0) {                                       // Treffer-Zucken läuft
    z.hitT -= dt;
    if (z.hitT <= 0) { z.act.gethit.fadeOut(0.25); z.act[z.baseClip].reset().fadeIn(0.25).play(); }
    return;
  }
  const want = z.roarT > 0 ? 'roar' : (dist < 2.1 ? 'attack' : 'run');
  if (want === z.base) return;
  const clip = want === 'attack' ? z.attackClip : want;
  const from = z.act[z.baseClip], to = z.act[clip];
  to.reset().setEffectiveTimeScale(want === 'run' ? z.runScale : want === 'attack' ? 1.35 : 1).setEffectiveWeight(1).fadeIn(0.25).play();
  if (from !== to) from.fadeOut(0.25);
  z.base = want; z.baseClip = clip;
}
function zombieHit(e){
  const z = e.z;
  if (!z || z.hitT > 0) return;
  z.staggerT = 0.45; z.hitT = 0.5;
  z.act[z.baseClip].fadeOut(0.08);
  z.act.gethit.reset().setLoop(THREE.LoopOnce, 1).setEffectiveTimeScale(1.3).setEffectiveWeight(1).fadeIn(0.08).play();
}
function zombieDie(e){
  const z = e.z;
  e.mixer.stopAllAction();
  const d = z.act[Math.random() < 0.5 ? 'death1' : 'death2'];
  d.reset().setLoop(THREE.LoopOnce, 1); d.clampWhenFinished = true; d.setEffectiveTimeScale(1.2).play();
  e.deathT = 4.2;                                         // ~2,5 s Fallen + Liegen, dann im Boden versinken
}

let wave = 0, aliveTarget = 0;
function startWave(){
  if (gameMode === 'explore') return;                  // Erkundungsflug: keine Gegner
  wave++;
  ui.wave.textContent = wave;
  const isZ = (gameMode === 'zombies');
  showBanner(isZ ? ('RUNDE ' + wave) : ('WELLE ' + wave));
  const waveLbl = $('wave')?.querySelector('.lbl');
  if (waveLbl) waveLbl.textContent = isZ ? 'Runde' : 'Welle';
  const n = isZ ? (4 + wave * 2) : (3 + wave);
  aliveTarget = n;
  // Große Karten: Gegner rund um den Spieler statt um die Kartenmitte
  const big = getMapBound() > 120;
  for(let i=0;i<n;i++){
    const p = freeSpotNear(big ? camera.position.x : 0, big ? camera.position.z : 0);
    makeEnemy(p.x, p.z);
  }
  warmUpGpu();                    // neue Gegner-Materialien gleich übersetzen (nicht erst beim ersten Sichtkontakt)
}
/** Freier Spawnpunkt im Ring 36–60 m (kleine Hallen: 8–20 m) um (cx, cz), innerhalb der Karte. */
function freeSpotNear(cx, cz){
  const B = getMapBounds(), x0 = (B.minX ?? -B.x) + 4, x1 = (B.maxX ?? B.x) - 4, z0 = (B.minZ ?? -B.z) + 4, z1 = (B.maxZ ?? B.z) - 4;
  const minR = (currentMapId === 'warehouse' || currentMapId === 'atrium' ? 8 : 36);
  const maxR = (currentMapId === 'warehouse' || currentMapId === 'atrium' ? 20 : 60);
  let x,z,tries=0; do{ const a=Math.random()*Math.PI*2, r=minR+Math.random()*(maxR-minR); x=cx+Math.cos(a)*r; z=cz+Math.sin(a)*r; }
  while((x<x0 || x>x1 || z<z0 || z>z1 || pointBlocked(x,z,1.2)) && ++tries<40);
  return { x: THREE.MathUtils.clamp(x,x0,x1), z: THREE.MathUtils.clamp(z,z0,z1) };
}

// ----------------------------------------------------------------------------
// Spieler-Status + Waffen-Arsenal + Eingabe
// ----------------------------------------------------------------------------
// player oben deklariert

/** Munitionskiste eingesammelt: alle Reserven voll, eine Granate dazu (höchstens 3). */
function onCratePickup() {
  const got = arsenal.resupply?.();
  const hadGrenades = grenades;
  grenades = Math.min(3, grenades + 1);
  updateGrenadeHud();
  updateAmmo();
  audio.pickup?.();
  showPop(got || grenades > hadGrenades ? '📦 + MUNITION' : '📦 MUNITION VOLL', false);
}

/** Alles wieder voll: beide Arsenale (sonst bleibt die zweite Waffe leer) und die Granaten. */
function allesVoll() {
  arsenal1.refill?.(); arsenal2.refill?.();
  grenades = 3; updateGrenadeHud();
}
/**
 * Nachschub: In Much und im Deathmatch liegen keine Munitionskisten, wer alles verschossen hatte, stand mit leerer Waffe da.
 * In Much ist die Reserve gleich wieder voll. Im Deathmatch kommt alle 8 s ein Magazin dazu und alle 15 s eine Granate.
 */
let nachMagT = 0, nachGranT = 0;
function nachschub(dt) {
  if (state !== 'playing' || !zuFussWaffe() || !(gameMode === 'explore' || dmActive)) return;
  const st = arsenal.activeSlot?.state, w = arsenal.activeSlot?.definition;
  if (st && !w.melee && st.reserve < w.reserveAmmo) {
    nachMagT += dt;
    if (!dmActive ? st.reserve < w.reserveAmmo / 2 || nachMagT > 3 : nachMagT > 8) {
      nachMagT = 0;
      st.reserve = dmActive ? Math.min(w.reserveAmmo, st.reserve + w.magazineSize) : w.reserveAmmo;
      updateAmmo();
    }
  } else nachMagT = 0;
  if (grenades < 3) {
    if ((nachGranT += dt) > (dmActive ? 15 : 4)) { nachGranT = 0; grenades++; updateGrenadeHud(); }
  } else nachGranT = 0;
}

function updateAmmo() {
  const w = arsenal.currentWeapon;
  if (broom.active) {                       // Zauber vom Besen brauchen keine Munition
    ui.ammoNum.textContent = '✦';
    ui.ammoRes.textContent = '∞';
    ui.reloadHint.classList.remove('on');
    return;
  }
  if (w && w.melee) {
    ui.ammoNum.textContent = '⚔️';
    ui.ammoRes.textContent = '∞';
    ui.reloadHint.classList.remove('on');
    return;
  }
  const a = arsenal.ammo;
  ui.ammoNum.textContent = a.mag;
  ui.ammoRes.textContent = a.reserve;
  ui.reloadHint.classList.toggle('on', a.mag <= 0);
}

function updateWeaponHud() {
  const w = arsenal.currentWeapon;
  if (ui.weaponName && w) {
    ui.weaponName.textContent = broom.active ? 'Flugbesen' : w.name;
  }
  const t = $('weaponKeys');
  if (t) t.textContent = `${dmActive ? '[1][2]' : '[Q]'} Waffe · Mausrad: alle`;
}

// ----------------------------------------------------------------------------
// Handgranaten & Nahkampf
// ----------------------------------------------------------------------------
let grenades = 3;
const activeGrenades = [];
const grenadeTemplate = buildGrenadeMesh(1.4);   // Modell aus src/weapons/models/grenade.js, wird je Wurf geklont

function updateGrenadeHud() {
  if (ui.grenadeNum) ui.grenadeNum.textContent = `💣 ${grenades}`;
}

function throwGrenade() {
  if (grenades <= 0 || state !== 'playing') return;
  grenades--;
  updateGrenadeHud();
  audio.granateWurf();

  const from = camera.position.clone().addScaledVector(fwd, 0.4), dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  dir.y += 0.22;
  dir.normalize();
  granateWerfen(from, dir);
  sendFlyFx({ type: 'gw', pos: arr3(from), dir: arr3(dir) });
}
/** Granate fliegt, hüpft und geht nach 2,2 s hoch. fremd = von einem Mitspieler geworfen (nur zum Ansehen). */
function granateWerfen(from, dir, fremd = false) {
  const m = grenadeTemplate.clone();
  m.position.copy(from);
  scene.add(m);
  const v = dir.clone().normalize().multiplyScalar(17);
  const spin = new THREE.Vector3(Math.random()*12, Math.random()*12, Math.random()*12);
  activeGrenades.push({ m, v, spin, fuse: 2.2, fremd });
}

function updateGrenades(dt) {
  for (let i = activeGrenades.length - 1; i >= 0; i--) {
    const g = activeGrenades[i];
    g.fuse -= dt;
    g.v.y -= 18 * dt;
    g.m.position.addScaledVector(g.v, dt);
    g.m.rotation.x += g.spin.x * dt;
    g.m.rotation.y += g.spin.y * dt;
    knall.spur(g, g.m.position, dt);

    const gFloor = getFloorHeight(g.m.position.x, g.m.position.z, g.m.position.y) + 0.065;
    if (g.m.position.y < gFloor) {
      g.m.position.y = gFloor;
      g.v.y = -g.v.y * 0.45;
      g.v.x *= 0.65;
      g.v.z *= 0.65;
      g.spin.multiplyScalar(0.7);
      if (Math.abs(g.v.y) > 0.8) audio.granateAufprall(mitschuss.hoer(g.m.position));
    }
    pushOutObstacles(g.m.position, 0.25);

    if (g.fuse <= 0) {
      explodeGrenade(g.m.position, { fremd: g.fremd });
      scene.remove(g.m);
      activeGrenades.splice(i, 1);
    }
  }
}

const _dgRay = new THREE.Raycaster(), _dgO = new THREE.Vector3(), _dgD = new THREE.Vector3();
/** Deathmatch: Steht zwischen dem Knall und dem Spieler p ein Baum, ein Haus oder ein Hügel? Dann schützt ihn das (Kopf und Bauch verdeckt). */
function dmGedeckt(pos, p) {
  _dgO.copy(pos); _dgO.y += 0.3;
  for (const tief of [0.1, 0.8]) {
    const len = _dgD.set(p.x, p.y - tief, p.z).sub(_dgO).length();
    if (len < 0.5) return false;
    _dgRay.set(_dgO, _dgD.divideScalar(len)); _dgRay.near = 0.05; _dgRay.far = len;
    if (!_dgRay.intersectObjects(worldColliders, true).length) return false;
  }
  return true;
}

function explodeGrenade(pos, o = {}) {
  audio.explode(mitschuss.hoer(pos));
  const selfNah = camera.position.distanceTo(pos);
  if (selfNah < 14) wackeln();                           // nah dran: das Bild wackelt. Rot wird es nur, wenn man wirklich getroffen ist
  knall.explosion(pos);
  if (o.fremd) return;                                   // Granate eines Mitspielers: nur Bild und Knall, Schaden meldet der Schütze
  if (dmActive) {                                        // Deathmatch: Mitspieler im Umkreis treffen (Schaden nimmt nach außen ab)
    const R = GL_RADIUS;
    for (const [id] of remoteAvatars) {
      const p = net.getPlayer(id); if (!p || p.dead) continue;
      const d = Math.hypot(p.x - pos.x, (p.y - 0.8) - pos.y, p.z - pos.z);
      if (d >= R) continue;
      const dmg = Math.round(GL_DMG * (1 - d / R));
      if (dmg > 0 && !dmGedeckt(pos, p)) { net.sendHit(id, dmg); showHitmarker(false); audio.hit(true); }
    }
    return;
  }

  const RADIUS = 11;
  for (const e of enemies) {
    if (e.dead) continue;
    const dist = e.g.position.distanceTo(pos);
    if (dist < RADIUS) {
      const dmg = Math.round(260 * (1 - dist / RADIUS));
      damageEnemy(e, dmg, false);
      impact(e.g.position.clone().setY(e.g.position.y + 1.0), '#ff4444', 14);
    }
  }

  // Sich selbst verletzt man nur mit einer Handgranate und nur in Runden mit Gegnern, nie mit dem Granatwerfer
  // (Sven, 26.12.2026: "die granatewerfer verletzten mich beim abschiessen")
  if (!o.werfer && enemies.length && selfNah < 6) {
    player.hp = Math.max(1, player.hp - Math.round(75 * (1 - selfNah / 6)));
    damageFeedback();
    updateHealth();
  }
}

// ---------- Granatwerfer: Granate fliegt im Bogen und explodiert beim Aufprall (Sven, 18.12.2026) ----------
const GL_SPEED = 40, GL_GRAV = 14, GL_RADIUS = 7, GL_DMG = 110;
const flugGranaten = [];
const _glRay = new THREE.Raycaster(), _glPrev = new THREE.Vector3(), _glSeg = new THREE.Vector3(), _glLook = new THREE.Vector3();
/** Granate abfeuern. fremd = Mitspieler-Granate (nur zum Ansehen). */
function granateAbschiessen(from, dir, fremd = false) {
  const m = grenadeTemplate.clone();
  m.scale.multiplyScalar(0.75);
  m.position.copy(from);
  scene.add(m);
  flugGranaten.push({ m, v: dir.clone().normalize().multiplyScalar(GL_SPEED), t: 0, fremd });
}
function updateFlugGranaten(dt) {
  for (let i = flugGranaten.length - 1; i >= 0; i--) {
    const g = flugGranaten[i], pos = g.m.position;
    _glPrev.copy(pos);
    g.t += dt;
    g.v.y -= GL_GRAV * dt;
    pos.addScaledVector(g.v, dt);
    g.m.lookAt(_glLook.copy(pos).add(g.v));
    knall.spur(g, pos, dt);
    let boom = null;
    // Wände, Dächer, Stämme: Strahl über das Wegstück dieses Bildes
    _glSeg.subVectors(pos, _glPrev);
    const len = _glSeg.length();
    if (len > 1e-4) {
      _glRay.set(_glPrev, _glSeg.divideScalar(len)); _glRay.far = len;
      const w = _glRay.intersectObjects(worldColliders, true)[0];
      if (w) boom = w.point.clone();
    }
    if (!boom && solidAt(pos.x, pos.y, pos.z)) boom = pos.clone();
    if (!boom && pos.y <= getFloorHeight(pos.x, pos.z, pos.y + 0.5) + 0.05) boom = pos.clone();
    if (!boom && !g.fremd) {                              // direkt an einen Gegner
      if (dmActive) {
        for (const [id] of remoteAvatars) {
          const p = net.getPlayer(id); if (!p || p.dead) continue;
          if (Math.hypot(p.x - pos.x, (p.y - 0.8) - pos.y, p.z - pos.z) < 1.1) { boom = pos.clone(); break; }
        }
      } else {
        for (const e of enemies) if (!e.dead && Math.hypot(e.g.position.x - pos.x, e.g.position.y + 1 - pos.y, e.g.position.z - pos.z) < 1.1) { boom = pos.clone(); break; }
      }
    }
    if (!boom && g.t > 8) boom = pos.clone();
    if (boom) {
      scene.remove(g.m);
      flugGranaten.splice(i, 1);
      explodeGrenade(boom, { fremd: g.fremd, werfer: true });
    }
  }
}

let meleeCd = 0;
function meleeAttack() {
  if (meleeCd > 0 || state !== 'playing') return;
  meleeCd = 0.75;

  // Nahkampf: Stoß mit der Waffe (das Messer ist aus der Auswahl heraus)
  arsenal.melee();
  audio.knife(false);

  // Viszerale Dynamik
  pitch += 0.015;

  // Trefferprüfung auf Höhepunkt des Schwungs (~120ms)
  setTimeout(() => {
    if (state !== 'playing') return;
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    if (dmActive) {
      const h = ray.intersectObjects(remoteHitboxes, false)[0], id = h?.object.userData.remoteId;
      if (!mpFrozen && id && h.distance < 2.6) {
        net.sendHit(id, 60); audio.knife(true); impact(h.point, '#ff3333', 14); showHitmarker(false);
      }
      return;
    }
    const hits = ray.intersectObjects(enemyMeshes, false);
    if (hits[0] && hits[0].distance < 3.5) {
      const e = hits[0].object.userData.enemyRef?.userData.rec;
      if (e && !e.dead) {
        audio.knife(true);
        damageEnemy(e, 180, true);
        impact(hits[0].point, '#ff3333', 20);
        showHitmarker(true);
        showBanner('NAHKAMPF-KILL!');
      }
    }
  }, 120);
}

let score=0, kills=0, combo=1, comboT=0, highscore = +(localStorage.getItem('rod.highscore')||0);

let activePromptAction = null;
let lastVehicleMouseAt = 0;

/** Auf dem Handy gibt es keine Tastatur: „[F] “ und „ [U]“ weglassen, der Knopf wird angetippt. */
function ohneTaste(text) { return isTouchDevice() ? text.replace(/^\[\w+\] | \[\w+\]$/g, '') : text; }   // wird schon beim Laden gebraucht
function setPrompt(cfg) {
  const el = $('interactPrompt');
  if (!el) return;
  if (!cfg) {
    el.style.display = 'none';
    activePromptAction = null;
    return;
  }
  el.textContent = ohneTaste(cfg.text);
  el.style.display = 'block';
  activePromptAction = cfg.action;
}

/** Echte Seite eines Orts oder Ladens im neuen Tab (angebote.js). Das Spiel pausiert dabei, weil die Maus frei wird. */
function angebotZeigen(url){
  for (const k in keys) keys[k] = false;                // das Loslassen der Tasten bekommt sonst die neue Seite
  if (!angebotOeffnen(url)) showToast('Der Browser hat die Seite blockiert: tippe direkt auf den Hinweis unten.');
}

const keys = {};
addEventListener('keydown', e=>{
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;      // Tippen (z. B. Name für die Bestenliste) steuert nicht das Spiel
  if (e.code === 'F9') { e.preventDefault(); if (!e.repeat) aufnahmeTaste(); return; }   // Spiel aufnehmen an/aus (src/aufnahme.js)
  if (nav?.isOpen) { navMapKey(e); return; }            // Karte offen: nur Kartentasten
  if (eventBoards.isOpen) {                             // Event-Tafel offen: Esc oder T schließt sie
    if ((e.code === 'Escape' || e.code === 'KeyT') && !e.repeat) {
      e.preventDefault(); eventBoards.close();
      if (state === 'map') { if (e.code === 'KeyT' || zimmer.active) lock(); else { state = 'paused'; setOverlay(); showPauseButtons(); } }
    }
    return;
  }
  // Chat im Teamflug (src/chat.js): Enter öffnet das Eingabefeld (und schließt es, falls es ohne Anmeldung gesperrt ist)
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && state === 'playing' && chat?.active && !shops.active && !e.repeat) {
    e.preventDefault(); if (chat.isOpen) chat.close(); else chat.open(); return;
  }
  keys[e.code]=true;
  if (zimmer.active && state === 'playing') {          // eigenes Zimmer: F benutzt, Esc öffnet das Menü
    if (e.code === 'Escape') {
      e.preventDefault();
      if ($('kisteModal').style.display === 'flex') $('kisteModal').style.display = 'none';
      else if (!menuOffen()) { state = 'paused'; setOverlay(); showPauseButtons(); }
    } else if (e.code === 'KeyF' && !e.repeat && !menuOffen()) { e.preventDefault(); zimmer.useTarget(); }
    return;
  }
  if (shops.active) {
    if (shops.handleKey(e.code)) { e.preventDefault(); return; }
    return;
  }
  if (dmActive && state === 'playing' && e.code === 'KeyQ' && !broom.active) { if (!e.repeat) shieldOn(); return; }   // Schild zu Fuß
  if (dmActive && state === 'playing' && /^(Digit|Numpad)[345]$/.test(e.code)) { if (!e.repeat && mpActive && !mpFrozen) net.room?.send('nutze', { platz: +e.code.slice(-1) - 3 }); return; }   // eingestecktes Extra
  if (dmActive && mpFrozen && state === 'playing' && e.code === 'Space') { if (!e.repeat && mpActive && dmWarte() <= 0) net.room?.send('weiter', {}); return; }   // getroffen: weiterspielen
  if (dmActive && mpFrozen && /^Key[GEVRQX]$/.test(e.code)) return;   // getroffen oder Runde vorbei: nichts werfen, nichts schlagen
  if ((e.code === 'KeyN' || e.code === 'Tab') && state === 'playing') { e.preventDefault(); if (!dmActive || e.code === 'KeyN') openNavMap(); return; }   // Deathmatch: Karte mit N (Gegner stehen nicht drauf)
  // 0 = Kamera: 3. Person oder Ich-Ansicht, überall gleich (Sven, 26.12.2026; vorher „zu Fuß“, das ist jetzt nur noch B)
  if ((e.code === 'Digit0' || e.code === 'Numpad0') && state === 'playing') {
    e.preventDefault();
    if (!e.repeat) { if (cars.driving) cars.key({ code: 'KeyC', repeat: false }, {}); else toggleCamView(); }
    return;
  }
  if (state === 'playing') {                             // Autos: einsteigen, aussteigen, Türen, im Auto alle Fahrtasten
    camera.getWorldDirection(tmp);
    const r = cars.key(e, { onFoot: !broom.active && !vehicles.active && !cars.driving, eye: camera.position, dir: tmp });
    if (r === 'exit') { leaveCar(); return; }
    if (typeof r === 'string' && r.startsWith('enter:')) {
      if (stance !== 'stand') setStance('stand');
      firing = false; ads = false; arsenal.setTrigger(false);
      setPrompt(null); cars.enter(+r.slice(6)); syncProfileUi(); return;
    }
    if (r) { e.preventDefault(); return; }
  }
  if (e.code === 'KeyF' && state === 'playing' && activePromptAction && !e.repeat) {
    e.preventDefault();
    activePromptAction();
    return;
  }
  if (gameMode === 'explore' && state === 'playing' && !e.repeat && !dmActive) {   // Kistenfeld: 1/2 sind Waffen, keine Fahrzeuge
    // Mal-Besen: 7 = an (setzt auf den Besen), nochmal 7 = speichern, R = rotes X, G = grünes X, T = Text, 8 = Fenster,
    // 9 = Tür, Rücktaste = Marke im Fadenkreuz oder die letzte weg
    if (MALBESEN_AN && e.code === 'Digit7') {
      if (malbesen.aktiv) malbesen.speichern();
      else { switchVehicle('broom'); if (broom.active && !hoverFlug.active) malbesen.an(); }
      return;
    }
    const malTyp = malbesen.aktiv && { KeyR: 'falsch', KeyG: 'hierhin', KeyT: 'text', Digit8: 'fenster', Digit9: 'tuer' }[e.code];
    if (malTyp) { malbesen.typ(malTyp); return; }
    if (malbesen.aktiv && e.code === 'Backspace') { e.preventDefault(); malbesen.zurueck(); return; }
    if (/^Digit[1-6]$/.test(e.code)) malbesen.aus();
    if (e.code === 'Digit1') { switchVehicle('broom'); return; }
    if (e.code === 'Digit2') { switchVehicle('moto'); return; }
    if (e.code === 'Digit3') { switchVehicle('car'); return; }
    if (e.code === 'Digit4') { switchVehicle('bike'); return; }
    if (e.code === 'Digit5') { switchVehicle('sleigh'); return; }
    if (e.code === 'Digit6') { switchVehicle('hover'); return; }
    if (!broom.active && e.code === 'KeyU') { toggleShopMarkers(); return; }
    if (!broom.active && e.code === 'KeyT') { eventBoards.open('Event-Tafel Much'); return; }
  }
  if ((e.code === 'KeyO' || e.code === 'F5') && state === 'playing') { e.preventDefault(); if (!e.repeat) toggleCamView(); return; }
  if (e.code === 'KeyI' && state === 'playing') { if (!e.repeat) toggleHud(); return; }
  if (e.code === 'KeyB') {
    toggleBroom();                                       // Deathmatch: auf den Besen und wieder runter
    return;
  }
  if (e.code === 'KeyP' && gameMode === 'explore' && state === 'playing' && !dmActive) { if (!e.repeat) { if (ap.on) autopilotOff('key'); else autopilotOn(); } return; }
  if (vehicles.active) return;
  if (broom.active && flyKey(e)) return;                  // Manöver, Energieball, Schild
  // Auf dem Besen: keine Waffen- und Haltungstasten (C und Strg heißen dort sinken)
  if (broom.active && /^(KeyR|Digit[12]|KeyE|KeyV|KeyC|KeyX|KeyY|KeyZ|ControlLeft|ControlRight)$/.test(e.code)) return;
  // Waffenverbot zu Fuss in Much City - im Waffen-Testmodus aufgehoben, sonst sieht man nichts
  if (!zuFussWaffe() && (gameMode === 'explore' || !KAMPF_SICHTBAR || inMuchCityWeaponBan()) && /^(KeyR|KeyQ|Digit[12]|KeyG|KeyE|KeyV|KeyX|KeyY|KeyZ)$/.test(e.code)) return;
  if(e.code==='KeyR') arsenal.reload();
  if(e.code==='Digit1') waffePlatz('primary');
  if(e.code==='Digit2') waffePlatz('secondary');
  if(e.code==='KeyQ' && !e.repeat && !dmActive) waffePlatz(arsenal.activeId === waffenWahl.primary ? 'secondary' : 'primary');   // Much: 1 bis 6 sind Fahrzeuge
  if(e.code==='KeyG') throwGrenade();
  if(e.code==='KeyM') toggleMusic();
  if(e.code==='KeyE' || e.code==='KeyV') meleeAttack();
  if(e.code==='KeyC') setStance(stance==='crouch' ? 'stand' : 'crouch');
  if(e.code==='KeyX' || e.code==='KeyY' || e.code==='KeyZ') setStance(stance==='prone' ? 'stand' : 'prone');
  if(e.code==='ControlLeft' || e.code==='ControlRight') setStance(stance==='crouch' ? 'stand' : 'crouch');
  if(e.code==='Escape' && state==='playing'){ /* pointerlock exit löst Pause aus */ }
});
addEventListener('keyup', e=>{ keys[e.code]=false; cars.keyup(e); });

// Mausrad: durch ALLE Waffen blaettern (Sven, 26.12.2026). Die zwei gewaehlten Waffen auf 1 und 2 bleiben dabei, wie sie sind.
let blaetterZiel = null;                 // beim schnellen Drehen zaehlt nur die letzte Waffe
let blaetterLaeuft = false;
async function waffeBlaettern(richtung) {
  const liste = alleWaffen();
  const i = liste.findIndex((w) => w.id === (blaetterZiel ?? arsenal.activeId));
  const nr = (i + richtung + liste.length) % liste.length;
  blaetterZiel = liste[nr].id;
  showToast(`${nr + 1}/${liste.length}  ${liste[nr].name}`);
  if (blaetterLaeuft) return;
  blaetterLaeuft = true;
  try {
    while (blaetterZiel && blaetterZiel !== arsenal.activeId) {
      const id = blaetterZiel;
      try { if (!await waffeNehmen(id)) throw new Error('laedt nicht'); }
      catch (err) { console.warn('[waffen]', id, err); if (blaetterZiel === id) break; }
    }
  } finally { blaetterLaeuft = false; blaetterZiel = null; }
}

addEventListener('wheel', e => {
  if (document.pointerLockElement !== canvas) return;
  if (cars.driving) return;
  if (broom.active) { broom.wheel(e.deltaY < 0 ? 1 : -1); return; }   // hoch = Spirale nach vorne, runter = nach hinten
  if (WAFFEN_BLAETTERN && !vehicles.active) { waffeBlaettern(e.deltaY < 0 ? 1 : -1); return; }
  waffePlatz(arsenal.activeId === waffenWahl.primary ? 'secondary' : 'primary');
});

// yaw, pitch, ads, firing oben deklariert
addEventListener('mousemove', e=>{
  if(document.pointerLockElement!==canvas) return;
  if (malbesen.tippt) return;                             // Mal-Besen: beim Schreiben bleibt der Blick stehen

  // Pointer-Lock Delta-Spike Filter (verhindert das berüchtigte 180°-Umdrehen bei Klicks/schnellem Zielen)
  if(Math.abs(e.movementX) > 120 || Math.abs(e.movementY) > 120) return;
  const mx = THREE.MathUtils.clamp(e.movementX, -75, 75);
  const my = THREE.MathUtils.clamp(e.movementY, -75, 75);

  if (cars.driving) { cars.look(mx, my); return; }       // im Auto: Kamera frei drehen (V = zurück)
  if (vehicles.active) {
    lastVehicleMouseAt = performance.now();
    vehicles.addCameraDelta(-mx * 0.0026, -my * 0.002);
    return;
  }

  const isSniper = Boolean(arsenal.currentWeapon?.scope);
  const s = (ads && isSniper) ? 0.00045 : (ads ? 0.0011 : 0.0022);
  if (ap.on) ap.mouse += Math.abs(mx) + Math.abs(my);     // Autopilot: kräftig bewegen = selbst lenken
  yaw -= mx*s; pitch -= my*s;
  pitch = Math.max(-1.5, Math.min(1.5, pitch));
  yaw = ((yaw + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
});
addEventListener('mousedown', e=>{
  if(document.pointerLockElement!==canvas) return;
  if (cars.driving) return;
  if (broom.active) {                     // Besen: links = Zauber, rechts = Schub, Mitte (Mausrad-Klick) = Energieball
    if (malbesen.aktiv) {                 // Mal-Besen: links = X, Text oder Rechteck, rechts = Schub, kein Schuss
      e.preventDefault();                 // sonst verliert das Textfeld beim Klicken den Fokus
      if (e.button === 0) malbesen.start();
      if (e.button === 2 && !malbesen.tippt) broom.setThrust(true);
      return;
    }
    if (e.button === 0 && gameMode !== 'explore') broom.fire(true);   // Erkundungsflug: keine Zauber, dafür die Minigun
    if (e.button === 0 && gameMode === 'explore' && MINIGUN_AN) fly.mgFire = true;
    if (e.button === 2) broom.setThrust(true);
    if (e.button === 1) { e.preventDefault(); if (gameMode === 'explore') spit(); }
    return;
  }
  if (dmActive && mpFrozen) return;                       // im Kistenfeld erwischt: bis zum Neustart nicht schießen
  const zuFussBewaffnet = zuFussWaffe() && !vehicles.active && !broom.active;
  if ((vehicles.active || gameMode === 'explore') && !zuFussBewaffnet) {
    if (e.button === 0 && !vehicles.active && !broom.active && inMuchCityWeaponBan()) {
      showToast('🚫 Waffenverbot für Personen in Much City (dein Besen [1/B] bleibt bewaffnet!)', 'leave');
    }
    return;
  }
  if(e.button===0) {
    if (arsenal.currentWeapon?.melee) {
      meleeAttack();
    } else {
      firing=true;
      arsenal.setTrigger(true);
    }
  }
  if(e.button===2) ads=true;
});
addEventListener('mouseup', e=>{
  if(e.button===0) { firing=false; arsenal.setTrigger(false); broom.fire(false); fly.mgFire = false; malbesen.ende(); }
  if(e.button===2) { ads=false; broom.setThrust(false); }
});
addEventListener('contextmenu', e=>e.preventDefault());

// ----------------------------------------------------------------------------
// Treffer-Logik & Rückstoß
// ----------------------------------------------------------------------------
const ray = new THREE.Raycaster();
const recoil = { x:0, y:0 };

function flashEnemy(e) {
  if (!e || !e.flashMats || e.flashMats.length === 0) return;
  for (const f of e.flashMats) {
    if (f.color) { f.mat.color.setScalar(2.6); continue; }
    f.mat.emissive.setHex(0xffffff);
    f.mat.emissiveIntensity = 0.95;
  }
  e.flashUntil = performance.now() + 85;
}

function damageEnemy(e, dmg, head){
  e.hp -= dmg;
  flashEnemy(e);
  if (e.z && e.hp > 0) zombieHit(e);                    // echtes Zombie-Modell zuckt zusammen und taumelt kurz
  if(e.hp<=0){
    e.dead=true; e.deathT=0.7;
    if (e.z) zombieDie(e);
    combo = comboT>0 ? combo+1 : 1; comboT = 2.5;
    kills++;
    updateKills();
    const pts = Math.round((head?150:100)*combo*(e.scoreMul||1)); score += pts; updateScore();
    const label = e.isZombie ? (head ? ' 🧟 HEADSHOT!' : ' 🧟 ELIMINIERT') : (head ? ' 💀 HEADSHOT!' : (combo>1 ? ' x'+combo : ''));
    showPop('+'+pts+label, head);
    if (e.isZombie) audio.zombieDeath();
    else audio.kill();
    for (const hb of (e.hitboxes || [])) {
      const i = enemyMeshes.indexOf(hb);
      if (i >= 0) enemyMeshes.splice(i, 1);
    }
    for(const m of e.g.children) if(m.isMesh){ const i=enemyMeshes.indexOf(m); if(i>=0) enemyMeshes.splice(i,1); }
    impact(e.g.position.clone().setY(e.g.position.y + 1.1), e.isZombie ? '#4caf2a' : '#7ef0c0', 18);
    aliveTarget--;
  }
}

function updateKills(){
  const el = $('fragsNum');
  if (el) el.textContent = kills;
  const labelEl = $('fragsLabel');
  if (labelEl) labelEl.textContent = (gameMode === 'zombies') ? 'ZOMBIES:' : 'KILLS:';
  const iconEl = $('fragsIcon');
  if (iconEl) iconEl.textContent = (gameMode === 'zombies') ? '🧟' : '💀';
}

let lastDamageTime = 0;
const REGEN_DELAY = 4.0; // 4 Sekunden ohne Schaden vor Heilung
const REGEN_RATE = 28;   // 28 HP/s Regenerationsrate

function updateScore(){ ui.score.textContent = score; }
function updateHealth(){
  const hpRound = Math.max(0, Math.round(player.hp));
  ui.healthNum.textContent = hpRound;
  const pct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  ui.healthFill.style.width = pct + '%';
  if (pct <= 30) {
    ui.healthFill.style.background = '#ff3333';
  } else if (pct <= 60) {
    ui.healthFill.style.background = '#ffb300';
  } else {
    ui.healthFill.style.background = 'var(--accent)';
  }
}

function setStance(newStance) {
  if (stance === newStance) return;
  stance = newStance;
  if (stance === 'crouch') {
    player.targetHeight = CROUCH_HEIGHT;
  } else if (stance === 'prone') {
    player.targetHeight = PRONE_HEIGHT;
  } else {
    stance = 'stand';
    player.targetHeight = STAND_HEIGHT;
  }
  updateStanceHud();
}

function updateStanceHud() {
  if (!ui.stanceIcon || !ui.stanceLabel) return;
  if (stance === 'crouch') {
    ui.stanceIcon.textContent = '🧎';
    ui.stanceLabel.textContent = 'GEDUCKT [C]';
    ui.stanceIcon.style.color = '#ffcf00';
  } else if (stance === 'prone') {
    ui.stanceIcon.textContent = '🪖';
    ui.stanceLabel.textContent = 'LIEGEND [X]';
    ui.stanceIcon.style.color = '#ff6a5a';
  } else {
    ui.stanceIcon.textContent = '🧍';
    ui.stanceLabel.textContent = 'STEHEND [C/X]';
    ui.stanceIcon.style.color = '#7ef0c0';
  }
}

// ----------------------------------------------------------------------------
// HUD-Helfer
// ----------------------------------------------------------------------------
function showBanner(t){ ui.banner.textContent=t; ui.banner.classList.remove('show'); void ui.banner.offsetWidth; ui.banner.classList.add('show'); }
function showHitmarker(head){ ui.hitmarker.style.filter = head?'drop-shadow(0 0 6px #ffcf00)':'none';
  ui.hitmarker.classList.remove('show'); void ui.hitmarker.offsetWidth; ui.hitmarker.classList.add('show'); }
function showPop(t, head){ const el=document.createElement('div'); el.className='pop'; el.textContent=t;
  el.style.color = head?'#ffcf00':'#fff';
  el.style.left = 'calc(50% + '+(Math.random()*120-60|0)+'px)'; el.style.top='calc(45% - '+(20+Math.random()*30|0)+'px)';
  ui.popups.appendChild(el); setTimeout(()=>el.remove(),900); }
function damageFeedback(){
  lastDamageTime = performance.now();
  const f = ui.damageFlash;
  f.style.transition = 'none';
  f.style.opacity = '0.85';
  requestAnimationFrame(() => {
    f.style.transition = 'opacity .6s ease-out';
    f.style.opacity = player.hp < 30 ? '0.35' : '0';
  });
  wackeln();
}
/** Das Bild wackelt kurz (Treffer, Explosion in der Nähe). */
function wackeln(){
  canvas.classList.remove('shake');
  void canvas.offsetWidth;
  canvas.classList.add('shake');
}

// ----------------------------------------------------------------------------
// Pointer-Lock / Zustände
// ----------------------------------------------------------------------------
let state = 'boot'; // boot | ready | playing | paused | over
let playMode = null;  // im Startmenü gewählt: 'konto' (Fortschritt gespeichert) | 'gast' (nichts gespeichert)
// Ladebild vor dem Spiel: Nach jedem Losspielen aus dem Menü erst öffnen, wenn der Ort steht und die ersten Bilder flüssig laufen
const tor = { zu: true, gut: 0, seit: 0, warteSeit: 0 };
const platzBereit = () => (zimmer.active ? zimmer.bereit : shops.active || weltFertig);
/** Je Bild; ms: Zeit seit dem letzten Bild. false = es wird noch geladen, das Spiel steht so lange */
function torTick(ms){
  if (state === 'ready' || state === 'boot') return weltFertig;
  const jetzt = performance.now();
  if (!platzBereit()) {
    tor.warteSeit ||= jetzt;
    if (zimmer.active) {                                 // Zimmer: nur ein Modell, der Balken läuft nach der Uhr
      boot.raum = 0.02 + 0.93 * (1 - Math.exp((tor.warteSeit - jetzt) / 2500));
      boot.zeigen();
    } else if (boot.raum) { boot.raum = 0; boot.zeigen(); }
    tor.zu = true; tor.gut = tor.seit = 0;
    if (jetzt - tor.warteSeit > 150) boot.auf();         // ist es gleich so weit, blitzt der Balken nicht auf
    return false;
  }
  tor.warteSeit = 0;
  if (boot.raum) { boot.raum = 1; boot.zeigen(); boot.raum = 0; }
  if (!tor.zu) return true;
  tor.seit ||= jetzt;
  tor.gut = ms < 45 ? tor.gut + 1 : 0;
  if (tor.gut >= 4 || jetzt - tor.seit > 2500) { tor.zu = false; tor.seit = 0; boot.weg(); }
  else if (jetzt - tor.seit > 600) boot.auf();            // dauert es doch einmal länger: Balken zeigen
  return true;
}
function setOverlay(){ music.setMode(state==='playing' ? 'game' : (state==='paused' || state==='map') ? 'pause' : 'menu');
  ui.start.style.display = state==='ready'?'flex':'none';
  if (state === 'playing') { $('optModal').style.display = 'none'; $('impModal').style.display = 'none'; }
  if (state === 'ready') {
    tor.zu = true; tor.gut = tor.seit = 0;
    if (!weltFertig) boot.standbild();                   // z. B. nach dem Deathmatch: Much wird hinter dem Menü wieder aufgebaut
  }
  document.body.classList.toggle('laedt', !weltFertig);  // Balken im Startmenü (#ladezeile)
  const home = $('pauseHomeBtn'); if (home) home.style.display = (playMode === 'konto' && !zimmer.active) ? '' : 'none';
  ui.pause.style.display = state==='paused'?'flex':'none';
  ui.gameover.style.display = state==='over'?'flex':'none';
  const fin = $('pauseFinishBtn'); if (fin) fin.style.display = (gameMode === 'explore' && explore.active) ? '' : 'none';
  if (state !== 'playing' && chat?.isOpen) chat.close(true);   // Pause/Menü: Chat-Eingabe zu, ohne die Maus einzufangen
  touch.show(TOUCH && state === 'playing' && !shops.active && !zimmer.active);
  if (TOUCH) touch.setMode(vehicles.active ? 'drive' : broom.active ? 'fly' : 'foot');
  document.body.classList.toggle('playing', state === 'playing');   // CSS: Radar auf dem Handy nur im Flug
  document.body.classList.toggle('cockpit-on', (gameMode === 'explore' && !dmActive) || !!vehicles.active || race.active || shops.active);
  if (state !== 'playing') setPrompt(null);
  syncProfileUi();
  syncMusicUi(); }
/** Spiel aufnehmen: am PC per Pointer-Lock (pointerlockchange setzt 'playing'), auf dem Handy direkt. */
function lock(){
  if (shops.active || zimmer.active) { state = 'playing'; setOverlay(); return; }
  if (!TOUCH) { canvas.requestPointerLock(); return; }
  if (state === 'ready' || state === 'paused' || state === 'map') {
    if (state === 'ready') arsenal.resetActions?.();
    state = 'playing'; setOverlay(); onPlayStart();
  }
}
/** Beim Übergang ins Spiel: Spieler startet standardmäßig zu Fuß vor seiner Wohnung; nur bei laufendem Rennen wird das Fahrzeug gesattelt. */
function onPlayStart(){
  if (gameMode === 'explore' && (race.active || currentMapId === 'much_overath') && !broom.active && !vehicles.active && !shops.active && !cars.driving) {
    if (profile.activeVehicle === 'broom') broom.mount();
    else vehicles.mount(profile.activeVehicle, camera.position, yaw, camera);
  }
  syncProfileUi();
}
/** Losfliegen ohne den Knopf im Startmenü (z. B. aus der Waffenkammer): Wer in dieser Sitzung schon Konto oder Gast
 *  gewählt hat, fliegt gleich los, sonst kommt die Seite „Spielen“ (siehe showStartView). */
function startClick(){
  audio.ensure();
  if (gameMode !== 'explore') { lock(); return; }
  if (playMode === 'konto') enterZimmer();
  else if (playMode && (localStorage.getItem('rod.name') || '').trim()) beginExplore();
  else showStartView('play');
}
document.addEventListener('pointerlockchange', ()=>{
  if(document.pointerLockElement===canvas){
    if(state==='ready'||state==='paused'||state==='map'){
      if(state==='ready') arsenal.resetActions?.();
      state='playing';
      setOverlay();
      onPlayStart();
    }
  } else {
    // Chat offen: Maus ist absichtlich frei, keine Pause. Im Zimmer ist die Maus immer frei (z. B. nach dem Drohnenflug)
    if(state==='playing' && !shops.active && !chat?.isOpen && !zimmer.active){
      state='paused';
      setOverlay();
      showPauseButtons();
    }
  }
});
$('startCard')?.addEventListener('click', (e) => e.stopPropagation());
// Anleitung: wie man den Besen steuert (Startmenü „📖 Anleitung“, Pause „📖 Anleitung & Steuerung“)
const guide = createGuide({ touch: TOUCH, minigun: MINIGUN_AN, kampf: KAMPF_SICHTBAR || WAFFEN_IN_MUCH, autos: AUTOS_AN });
$('guideBtn')?.addEventListener('click', (e) => { e.stopPropagation(); guide.open(); });
// Wunschliste: Vorschläge der Spieler, Material per Mail (src/wishlist.js, Einträge pflegt der Entwickler in wunschliste.json)
const wishlist = createWishlist();
$('wishBtn')?.addEventListener('click', (e) => { e.stopPropagation(); wishlist.open(); });
// Pinnwand: Beiträge der Spieler, schreiben mit Google-Anmeldung (src/pinnwand.js, Server: server/src/board.ts)
const pinnwand = createPinnwand({ loginBox });
$('boardBtn')?.addEventListener('click', (e) => { e.stopPropagation(); pinnwand.open(); });
canvas.addEventListener('click', ()=>{
  if(state==='ready') startClick();
  else if(state==='playing' && !TOUCH && !shops.active && !zimmer.active && document.pointerLockElement!==canvas){   // z. B. nach dem Chat: zurück ins Spiel
    if (chat?.isOpen) chat.close(); else lock();
  }
});

// Pause-Menü-Buttons
function showPauseButtons(){ $('pauseButtons').style.display='grid'; }
ui.pause.addEventListener('click', e=>{
  const act = e.target.getAttribute('data-act'); if(!act) return;
  if(act==='resume') lock();
  else if(act==='options') openOptions();               // Ton, Startpunkt, Anleitung, Pinnwand, Wunschliste
  else if(act==='quit') quit();
});
ui.gameover.addEventListener('click', e=>{ if(e.target.getAttribute('data-act')==='restart') restart(); });

// Spiel aufnehmen (src/aufnahme.js): F9 oder Pause-Menü; danach Vorschau mit Teilen, YouTube, Facebook, Speichern
function aufnahmeKnopf(an){
  const b = $('pauseRecBtn'); if (!b) return;
  b.textContent = (an ? '⏹ Aufnahme beenden' : '🔴 Spiel aufnehmen') + (TOUCH ? '' : ' (F9)');
}
const aufnahme = createAufnahme({
  quelle: renderer.domElement,
  ton: () => (audio.ctx && audio.ausgang ? { ctx: audio.ctx, ausgang: audio.ausgang } : null),
  touch: TOUCH,
  meldung: (t) => showToast(t),
  beimWechsel: aufnahmeKnopf,
  beimZeigen: () => {                                   // fertiges Video: Spiel anhalten, Maus frei für die Knöpfe
    document.exitPointerLock?.();
    if (state === 'playing' && !shops.active) { state = 'paused'; setOverlay(); showPauseButtons(); }
  },
});
aufnahmeKnopf(false);
function aufnahmeTaste(){
  if (aufnahme.offen) return;
  if (aufnahme.aktiv) aufnahme.stoppen();
  else if (state === 'playing' || state === 'paused') aufnahme.starten();
}
$('pauseRecBtn')?.addEventListener('click', () => {      // aus der Pause: starten und gleich weiterspielen
  if (aufnahme.aktiv) aufnahme.stoppen();
  else if (aufnahme.starten()) lock();
});
/** Mehrspieler, Teamflug und Chat beenden (Hauptmenü oder ab ins eigene Zimmer). */
function leaveWorld(){
  chat?.stop();
  if(mpActive || net.connected){ net.disconnect(); clearRemotes(); mpActive=false; frags=0; $('frags').style.display='none'; $('mpStatus').textContent=''; }
  exploreTeam = false;
  endDeathmatch();                                       // aus dem Kistenfeld zurück nach Much
}
function quit(){
  leaveWorld();
  state='ready'; showStartView('main'); setOverlay(); resetRun();
}
function restart(){ resetRun(); state='ready'; showStartView('main'); setOverlay(); }
function resetRun(){
  zimmer.exit();
  drohneAus();
  if (shops.active) {
    // Panel ausblenden ohne neu zu sperren
    const sp = $('shopPanel'); if (sp) sp.style.display = 'none';
    const bh = $('billiardHud'); if (bh) bh.style.display = 'none';
  }
  cars.reset();
  if (hoverFlug.active) { hoverFlug.active = false; if (hoverFlug.modell) hoverFlug.modell.root.visible = false; }
  broom.reset(); vehicles.reset(); race.stop(); resetFly();
  explore.stop(); document.body.classList.remove('explore', 'cockpit-on');
  setPrompt(null);
  for(const e of enemies){
    if (e.mixer) e.mixer.stopAllAction();
    scene.remove(e.g);
    e.g.traverse(o=>{ if(o.isMesh && o.geometry && !o.userData.sharedGeo) o.geometry.dispose(); });
    for(const m of (e.ownMats || [])) m.dispose();
  }
  enemies.length=0; enemyMeshes.length=0;
  crates.clear();
  setStance('stand');
  player.hp=player.maxHp; updateHealth(); score=0; kills=0; updateKills(); combo=1; updateScore();
  allesVoll(); if (WAFFEN_AN && !TOUCH) waffePlatz('primary');
  updateAmmo(); updateWeaponHud();
  camera.position.set(mapSpawn.x,groundAt(mapSpawn.x,mapSpawn.z)+player.height,mapSpawn.z); yaw=mapSpawn.yaw; pitch=0; wave=0; aliveTarget=0;
}

// ----------------------------------------------------------------------------
// Kollision (Kreis vs. AABB, XZ)
// ----------------------------------------------------------------------------
const _cp = { x: 0, z: 0, d2: 0 };   // Scratch für Polygon-Kollision
// Raster über die Hindernisse: große Karten haben >1000 Einträge (Häuser, Baumstämme) – geprüft werden
// nur die Zellen um die Abfrage. Kleine Karten (<200 Hindernisse) laufen wie bisher linear.
const OG_CELL = 16;
const og = { cells: new Map(), n: -1, first: null, last: null, stamp: 0, out: [] };
function obstaclesNear(minX, minZ, maxX, maxZ){
  if (obstacles.length < 200) return obstacles;
  if (og.n !== obstacles.length || og.first !== obstacles[0] || og.last !== obstacles[obstacles.length - 1]) {
    og.cells.clear();
    for (const o of obstacles) {
      for (let cx = Math.floor(o.minX / OG_CELL); cx <= Math.floor(o.maxX / OG_CELL); cx++)
        for (let cz = Math.floor(o.minZ / OG_CELL); cz <= Math.floor(o.maxZ / OG_CELL); cz++) {
          const k = cx * 4096 + cz; let c = og.cells.get(k); if (!c) og.cells.set(k, c = []); c.push(o);
        }
    }
    og.n = obstacles.length; og.first = obstacles[0]; og.last = obstacles[obstacles.length - 1];
  }
  const out = og.out; out.length = 0; const st = ++og.stamp;
  for (let cx = Math.floor(minX / OG_CELL); cx <= Math.floor(maxX / OG_CELL); cx++)
    for (let cz = Math.floor(minZ / OG_CELL); cz <= Math.floor(maxZ / OG_CELL); cz++) {
      const c = og.cells.get(cx * 4096 + cz); if (!c) continue;
      for (const o of c) if (o._og !== st) { o._og = st; out.push(o); }
    }
  return out;
}
function pushOutObstacles(pos, radius){   // Kreis vs. AABB — für Spieler UND Gegner (3D Etagen-Unterstützung)
  const footY = (pos.y !== undefined ? pos.y - player.height : 0);
  const headY = (pos.y !== undefined ? pos.y + 0.2 : 2.0);
  const m = radius + 1;
  for(const o of obstaclesNear(pos.x - m, pos.z - m, pos.x + m, pos.z + m)){
    const minY = (o.minY !== undefined) ? o.minY : -999;
    const maxY = (o.maxY !== undefined) ? o.maxY : (o.top !== undefined ? o.top : 999);
    if (headY < minY || footY > maxY) continue;

    if (o.poly) {   // echter Grundriss (OSM-Gebäude, Hecken)
      if (pos.x < o.minX-radius || pos.x > o.maxX+radius || pos.z < o.minZ-radius || pos.z > o.maxZ+radius) continue;
      const inside = pointInPoly(pos.x, pos.z, o.poly);
      const d = Math.sqrt(closestOnPoly(pos.x, pos.z, o.poly, _cp).d2);
      if (inside) {            // auf die nächste Kante + Radius hinausschieben
        if (d > 1e-5) { const nx = (_cp.x-pos.x)/d, nz = (_cp.z-pos.z)/d; pos.x = _cp.x + nx*radius; pos.z = _cp.z + nz*radius; }
      } else if (d < radius && d > 1e-5) {
        pos.x += (pos.x-_cp.x)/d*(radius-d); pos.z += (pos.z-_cp.z)/d*(radius-d);
      }
      continue;
    }
    const cx = THREE.MathUtils.clamp(pos.x, o.minX, o.maxX);
    const cz = THREE.MathUtils.clamp(pos.z, o.minZ, o.maxZ);
    const dx = pos.x-cx, dz = pos.z-cz; const d = Math.hypot(dx,dz);
    if(d < radius){ const push = (radius-d)||radius;
      if(d>0.0001){ pos.x += dx/d*push; pos.z += dz/d*push; } else { pos.x += radius; } }
  }
}
function collide(pos){
  pushOutObstacles(pos, player.radius);
  trackData?.clampToTrack?.(pos, player.radius);
  trackData?.decke?.(pos);                                        // unter einer Brücke: Kopf bleibt unter der Platte
  const B = getMapBounds();
  const minX = (B.minX ?? -B.x) + 1, maxX = (B.maxX ?? B.x) - 1;
  const minZ = (B.minZ ?? -B.z) + 1, maxZ = (B.maxZ ?? B.z) - 1;
  pos.x = THREE.MathUtils.clamp(pos.x, minX, maxX);
  pos.z = THREE.MathUtils.clamp(pos.z, minZ, maxZ);
}
// Punkt-in-Hindernis (mit Radius) — für Gegner-Wall-Slide (Fix R3 #2)
function pointBlocked(x,z,r){ for(const o of obstaclesNear(x-r,z-r,x+r,z+r)){ if(x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r){
  if(!o.poly || pointInPoly(x,z,o.poly) || closestOnPoly(x,z,o.poly,_cp).d2 < r*r) return true; } } return false; }

// Sichtlinie: 2D-Segment (Gegner→Spieler) gegen die AABB-Hindernisse (Slab-Test).
function segBlocked(ax,az,bx,bz){
  const dx=bx-ax, dz=bz-az;
  const losH = (stance === 'prone') ? 0.40 : (stance === 'crouch' ? 0.95 : LOS_MIN_H);
  for(const o of obstaclesNear(Math.min(ax,bx), Math.min(az,bz), Math.max(ax,bx), Math.max(az,bz))){
    if(o.top < losH) continue;   // Deckungshöhe passt sich an Haltung an (Stehen: 1.4m, Ducken: 0.95m, Liegen: 0.40m)
    let t0=0, t1=1, hit=true;
    if(Math.abs(dx)<1e-6){ if(ax<o.minX||ax>o.maxX){ hit=false; } }
    else { let ta=(o.minX-ax)/dx, tb=(o.maxX-ax)/dx; if(ta>tb){const s=ta;ta=tb;tb=s;} t0=Math.max(t0,ta); t1=Math.min(t1,tb); }
    if(hit){ if(Math.abs(dz)<1e-6){ if(az<o.minZ||az>o.maxZ){ hit=false; } }
      else { let ta=(o.minZ-az)/dz, tb=(o.maxZ-az)/dz; if(ta>tb){const s=ta;ta=tb;tb=s;} t0=Math.max(t0,ta); t1=Math.min(t1,tb); } }
    if(hit && t0<=t1 && t1>=0 && t0<=1 && (!o.poly || segHitsPoly(ax,az,bx,bz,o.poly))) return true;
  }
  return false;
}

// ----------------------------------------------------------------------------
// Update
// ----------------------------------------------------------------------------
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
let stepTimer = 0;
function update(dt){
  if (zimmer.active) {
    broom.quiet(); vehicles.quiet(); cars.quiet();
    zimmer.update(dt, keys, camera.aspect);
    setPrompt(zimmer.prompt());
    return;
  }
  if (shops.active) {
    broom.quiet(); vehicles.quiet();
    shops.update(dt, keys, camera.aspect);
    setPrompt(shops.getInnerPrompt());
    return;
  }

  // Blickrichtung (im eigenen Auto setzt cars.update die Kamera)
  if (cars.driving) {
    /* Kamera folgt dem Auto */
  } else if (vehicles.active) {
    yaw = vehicles.heading;
  } else if (broom.active) {
    broom.orient(camera.quaternion, yaw, pitch);   // Besen: Schräglage und Manöver (Looping, Rolle …)
  } else {
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }
  recoil.x *= Math.pow(0.001,dt); recoil.y *= Math.pow(0.001,dt);

  // Bewegung (zu Fuß auch per Joystick; voll nach vorne = sprinten)
  const tiF = TOUCH && touch.shown && touch.mode === 'foot' ? touch.state : null;
  if (tiF) {                       // zu Fuss: Wischen dreht die Sicht (der Joystick laeuft nur)
    const c = touch.consume(dt);
    yaw += c.yawDelta;
    pitch = Math.max(-1.4, Math.min(1.4, pitch + c.pitchDelta));
    yaw = ((yaw + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
  }
  const sprint = Boolean(keys['ShiftLeft']||keys['ShiftRight']|| (tiF && tiF.sy > 0.85));
  fwd.set(-Math.sin(yaw),0,-Math.cos(yaw));
  right.set(Math.cos(yaw),0,-Math.sin(yaw));
  tmp.set(0,0,0);
  if(keys['KeyW']) tmp.add(fwd); if(keys['KeyS']) tmp.sub(fwd);
  if(keys['KeyD']) tmp.add(right); if(keys['KeyA']) tmp.sub(right);
  if (tiF) { tmp.addScaledVector(fwd, tiF.sy); tmp.addScaledVector(right, tiF.sx); }   // Joystick
  const stickAmt = tiF ? Math.min(1, Math.hypot(tiF.sx, tiF.sy)) : 0;
  const moving = tmp.lengthSq()>0; if(moving) tmp.normalize();
  const analog = tiF && stickAmt > 0 && !keys['KeyW'] && !keys['KeyS'] && !keys['KeyA'] && !keys['KeyD']
    ? Math.max(0.35, stickAmt) : 1;         // Joystick nur halb gedrueckt: langsamer laufen

  let speed = 5.2;
  const raceLocked = race.countdownLocked;
  const carInput = { throttle: !!(keys['KeyW'] || keys['ArrowUp']), brake: !!(keys['KeyS'] || keys['ArrowDown']),
    left: !!(keys['KeyA'] || keys['ArrowLeft']), right: !!(keys['KeyD'] || keys['ArrowRight']), handbrake: !!keys['Space'], boost: sprint,
    mausLenkt: !TOUCH };                      // PC: Maus lenkt wie beim Besen (cars.js)
  if (cars.driving) {
    cars.drive(dt, carInput);                 // Fahrphysik, Gelände, Kollision (src/cars.js)
    player.vy = 0; player.onGround = true;
  } else if (vehicles.active) {
    const preX = vehicles.position.x, preZ = vehicles.position.z;
    const ti = TOUCH && touch.shown ? touch.state : null;
    if (ti) {                                   // Wischen dreht auch im Fahrzeug die Kamera (und leert den Puffer)
      const c = touch.consume(dt);
      if (c.yawDelta || c.pitchDelta) { vehicles.addCameraDelta(-c.yawDelta, -c.pitchDelta); lastVehicleMouseAt = performance.now(); }
    }
    vehicles.update(dt, raceLocked ? { forward: false, brake: false, left: false, right: false } : {
      forward: !!(keys['KeyW'] || keys['ArrowUp'] || ti?.thrust || (ti && ti.sy > 0.4)),
      brake: !!(keys['KeyS'] || keys['ArrowDown'] || ti?.brake || (ti && ti.sy < -0.4)),
      left: !!(keys['KeyA'] || keys['ArrowLeft'] || (ti && ti.sx < -0.3)),
      right: !!(keys['KeyD'] || keys['ArrowRight'] || (ti && ti.sx > 0.3)),
      boost: boostTaste(ti), turbo: vehicles.active === 'hover' && boost.an,
      handbrake: !!(keys['Space'] || ti?.hand),
      mouseMovedRecently: performance.now() - lastVehicleMouseAt < 1100,
      mausLenkt: !TOUCH,                        // PC: Maus lenkt wie beim Besen (vehicles.js)
    }, camera);
    const vPreX = vehicles.position.x, vPreZ = vehicles.position.z;
    pushOutObstacles(vehicles.position, vehicles.radius);
    trackData?.clampToTrack?.(vehicles.position, vehicles.radius);
    const VB = getMapBounds();
    vehicles.position.x = THREE.MathUtils.clamp(vehicles.position.x, (VB.minX ?? -VB.x) + vehicles.radius, (VB.maxX ?? VB.x) - vehicles.radius);
    vehicles.position.z = THREE.MathUtils.clamp(vehicles.position.z, (VB.minZ ?? -VB.z) + vehicles.radius, (VB.maxZ ?? VB.z) - vehicles.radius);
    if (!raceLocked) vehicles.onBlockedImpact(vPreX, vPreZ, vehicles.position.x, vehicles.position.z);
    void preX; void preZ;
    player.vy = 0; player.onGround = true;
  } else if (broom.active) {
    // Flugbesen: eigene Flugphysik (broom.js), danach dieselbe Kollision wie zu Fuß
    const ti = TOUCH && touch.shown ? touch.state : null;
    const auto = raceLocked ? null : autopilotStep(dt, ti);      // Autopilot: lenkt selbst (yaw, pitch) und gibt die Fahrt vor
    if (ti && !raceLocked) {                                // Handy: Neigen lenkt, Wischen dreht die Sicht (src/touch.js)
      const c = touch.consume(dt);
      if (!auto) {                           // mit Autopilot zählt die Neigung nicht
        yaw += c.yawDelta;
        yaw -= ti.sx * TOUCH_TURN * dt;              // Joystick: links/rechts dreht, vor/zurueck neigt die Nase
        if (ti.sy) pitch += ti.sy * TOUCH_PITCH * dt;
        if (c.pitchTarget !== null) pitch += (c.pitchTarget - pitch) * (1 - Math.exp(-4 * dt));
        else pitch += c.pitchDelta;
        pitch = Math.max(-1.5, Math.min(1.5, pitch));
        yaw = ((yaw + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
      }
    }
    if (ti && MINIGUN_AN) fly.mgFire = ti.fire;   // Zauber-Taste gehalten = Dauerfeuer (kurz getippt = Zauberball)
    const prevSpd = broom.speed;
    wandZu = Math.max(0, wandZu - dt);
    broom.update(dt, raceLocked ? { yaw, pitch, forward: false, brake: true } : {
      yaw, pitch, auto, forward: !!keys['KeyW'] || !!ti?.thrust, brake: !!keys['KeyS'] || !!ti?.brake,
      left: !!keys['KeyA'], right: !!keys['KeyD'], boost: boostTaste(ti), turbo: boost.frei(turboTaste(ti)),
      up: !!keys['Space'], down: !!(keys['KeyC'] || keys['ControlLeft'] || keys['ControlRight']),
    });
    const bx = camera.position.x, bz = camera.position.z;
    collide(camera.position);
    if (!raceLocked && prevSpd > 22 && Math.hypot(camera.position.x - bx, camera.position.z - bz) > 0.16) {
      applyCrashDamage(Math.min(18, (prevSpd - 20) * 0.7));
      if (!wandZu) { boost.wand(); wandZu = 0.8; }
    }
    player.vy = 0; player.onGround = false;
  } else {
    // Sprinten bricht Ducken / Liegen automatisch ab (taktischer Stand-Sprint)
    if (sprint && moving && stance !== 'stand') {
      setStance('stand');
    }

    // Geschwindigkeitsanpassung je nach Haltung
    speed = 5.2;
    if (stance === 'crouch') {
      speed = 3.1;
    } else if (stance === 'prone') {
      speed = 1.65;
    } else if (sprint) {
      speed = 8.5;
    }
    if (!raceLocked) camera.position.addScaledVector(tmp, speed*analog*dt);

    // Bewegungszustand fuer die eigene Figur in der 3. Person merken (walker.js waehlt daraus
    // die Haltung). vor/quer sind die Laufrichtung gegen die Blickrichtung: 1 = genau vorwaerts.
    fuss.st.moving = moving;
    fuss.st.sprint = sprint;
    fuss.st.stance = stance;
    fuss.st.speed = moving ? speed * analog : 0;
    fuss.st.vor = moving ? tmp.dot(fwd) : 0;
    fuss.st.quer = moving ? tmp.dot(right) : 0;

    // Weiche Körpergrößen-Interpolation (Stehen 1.70m <-> Ducken 1.08m <-> Liegen 0.45m)
    const prevH = player.height;
    player.height = THREE.MathUtils.lerp(player.height, player.targetHeight, 14 * dt);
    camera.position.y += (player.height - prevH);

    // Schrittgeräusche (Einzelschritte je Untergrund, Oberflächenerkennung)
    const currentSurface = (currentMapId === 'desert') ? 'sand' : 'concrete';
    if (moving && player.onGround) {
      stepTimer -= dt;
      if (stepTimer <= 0) {
        stepTimer = (stance === 'prone') ? 0.65 : (stance === 'crouch') ? 0.52 : (sprint ? 0.28 : 0.42);
        audio.step(sprint && stance === 'stand', currentSurface);
      }
    } else {
      stepTimer = 0.05;
    }

    // Antigravity-Auftriebszonen & Schwerkraft
    let inLift = false;
    const currentFootY = camera.position.y - player.height;
    for (const lz of liftZones) {
      if (camera.position.x >= lz.minX && camera.position.x <= lz.maxX &&
          camera.position.z >= lz.minZ && camera.position.z <= lz.maxZ &&
          currentFootY >= lz.minY - 0.2 && currentFootY <= lz.maxY) {
        inLift = true;
        // Sanfter Antigravity-Auftrieb nach oben
        player.vy = THREE.MathUtils.lerp(player.vy, lz.liftForce || 9.5, 7 * dt);
        player.onGround = false;
        if (Math.random() < 0.04) audio.antigrav();
        break;
      }
    }

    // Schwerkraft / Sprung
    if (!tiF?.jump) jumpArmed = true;                 // ✕ losgelassen: nächstes Antippen springt wieder
    if((keys['Space'] || (tiF?.jump && jumpArmed)) && player.onGround){
      jumpArmed = false;
      if (stance !== 'stand') {
        setStance('stand');
        keys['Space'] = false; // Aufstehen statt direktem Hochspringen
      } else {
        player.vy = 6.2;
        player.onGround = false;
        audio.play('jump', { volume: 0.5 });
      }
    }
    if (!inLift) {
      player.vy -= 18*dt;
    }
    camera.position.y += player.vy*dt;

    // Mehrstöckige Landekollision auf Galerie-Etagen
    const targetFloorY = getFloorHeight(camera.position.x, camera.position.z, camera.position.y - player.height);
    if(camera.position.y <= targetFloorY + player.height){
      camera.position.y = targetFloorY + player.height;
      player.vy = 0;
      if(!player.onGround){ audio.land(currentSurface); }
      player.onGround = true;
    } else if (player.onGround && player.vy <= 0 && camera.position.y - player.height - targetFloorY < 0.5) {
      camera.position.y = targetFloorY + player.height;   // Hang/Stufe abwärts: am Boden kleben statt kurz abzuheben
      player.vy = 0;
    } else {
      if (player.vy < -0.5) player.onGround = false;
    }
    collide(camera.position);
  }

  if (!cars.driving && !broom.active && !vehicles.active) cars.pushFoot(camera.position, player.radius, player.height);   // zu Fuß nicht durch Autos laufen
  camera.getWorldDirection(tmp2);
  cars.update(dt, { onFoot: !broom.active && !vehicles.active && !cars.driving, onBroom: broom.active, eye: camera.position, dir: tmp2, input: carInput });

  boostUpdate(dt, TOUCH && touch.shown ? touch.state : null);

  // Tacho (km/h) & Fahrzeug-Badge im Cockpit-HUD aktualisieren
  const spdMps = vehicles.active ? vehicles.speed : broom.active ? broom.speed : (moving ? speed : 0);
  const kmh = Math.round(spdMps * 3.6);
  if ($('speedVal')) $('speedVal').textContent = String(kmh);
  if ($('speedBarFill')) $('speedBarFill').style.width = `${Math.min(100, (kmh / 215) * 100)}%`;
  if ($('speedVeh')) {
    const vId = vehicles.active || (hoverFlug.active && 'hover');
    const vSpec = vId ? VEHICLE_CATALOG.find((v) => v.id === vId) : null;
    $('speedVeh').textContent = vSpec ? `${vSpec.icon} ${vSpec.name}` : broom.active ? '🧹 Hexenbesen' : '🚶 Zu Fuß';
  }

  // Lebensenergie-Regeneration nach kurzer Pause ohne Treffer
  if (player.hp > 0 && player.hp < player.maxHp && state === 'playing') {
    const timeSinceDmg = (performance.now() - lastDamageTime) / 1000;
    if (timeSinceDmg >= REGEN_DELAY) {
      player.hp = Math.min(player.maxHp, player.hp + REGEN_RATE * dt);
      updateHealth();
      if (player.hp >= player.maxHp) {
        ui.damageFlash.style.opacity = '0';
      }
    }
  }

  // FOV & Sniper-Scope Zoom
  const currentWpn = arsenal.currentWeapon;
  const isSniper = Boolean(currentWpn?.scope);
  const zoomFov = currentWpn?.scope?.zoomFov || 15;
  const targetFov = cars.driving ? cars.fov : broom.active
    ? 75 + 14 * broom.speedFrac + broom.spiralFov       // Besen: weiteres Sichtfeld bei hoher Fahrt und in der Spirale
    : ads
      ? (isSniper ? zoomFov : (currentWpn?.adsFov || 50))
      : (sprint && moving ? 82 : 75);

  camera.fov = THREE.MathUtils.lerp(camera.fov, portraitFov(targetFov), 1 - Math.pow(0.001, dt));
  camera.updateProjectionMatrix();

  // Sniper-Scope Overlay anzeigen, wenn mit Scharfschützengewehr gezielt wird
  const isScoped = isSniper && (arsenal.isScoped || (ads && arsenal.aimBlend > 0.82));
  if (ui.sniperScope) {
    if (isScoped) {
      if (ui.sniperScope.style.display !== 'flex') {
        ui.sniperScope.style.display = 'flex';
        audio.scopeZoom(true);
      }
      if (currentWpn?.scope?.overlay) {
        if (!ui.sniperScopeImg.src.endsWith(currentWpn.scope.overlay)) {
          ui.sniperScopeImg.src = currentWpn.scope.overlay;
        }
      }
    } else {
      if (ui.sniperScope.style.display !== 'none') {
        ui.sniperScope.style.display = 'none';
        audio.scopeZoom(false);
      }
    }
  }

  // Feuern & Ausrüstung
  if (meleeCd > 0) meleeCd -= dt;
  updateGrenades(dt);
  updateFlugGranaten(dt);

  // Waffen-Update (Animationen, Nachladen, Kadenz, Mündungsfeuer)
  arsenal.update(dt, {
    speed,
    grounded: player.onGround,
    sprinting: sprint && moving && !ads && stance === 'stand' && !broom.active,
    moving,
    aiming: ads && !broom.active
  });
  updateAmmo();
  updateWeaponHud();

  // Combo-Timer
  if(comboT>0){ comboT-=dt; if(comboT<=0){ combo=1; } }
  ui.combo.textContent='COMBO x'+combo; ui.combo.classList.toggle('on', combo>=2);

  // Feinde
  let alive=0;
  for(let i=enemies.length-1;i>=0;i--){
    const e = enemies[i];
    if(e.dead){
      e.deathT -= dt;
      if (e.z) {                                          // echte Zombies: Sterbe-Animation, dann im Boden versinken
        e.mixer.update(dt);
        if (e.deathT < 1.3) e.g.position.y -= dt * 0.8;
      } else {
        if (e.mixer) e.mixer.stopAllAction();
        e.g.rotation.x = Math.min(Math.PI * 0.48, e.g.rotation.x + dt * 4.5);
        e.g.position.y = Math.max(groundAt(e.g.position.x, e.g.position.z) - 0.35, e.g.position.y - dt * 1.5);
        e.g.scale.multiplyScalar(Math.max(0.01, 1 - dt * 1.2));
      }
      if(e.deathT<=0){
        scene.remove(e.g);
        for(const hb of (e.hitboxes || [])){
          const idx = enemyMeshes.indexOf(hb);
          if(idx >= 0) enemyMeshes.splice(idx, 1);
        }
        e.g.traverse(o=>{ if(o.isMesh && o.geometry && !o.userData.sharedGeo) o.geometry.dispose(); });
        for(const m of (e.ownMats || [])) m.dispose();
        enemies.splice(i,1);
      }
      continue;
    }

    if (e.flashUntil > 0 && performance.now() > e.flashUntil) {
      e.flashUntil = 0;
      for (const f of e.flashMats) {
        if (f.color) f.mat.color.copy(f.color);
        f.mat.emissive.copy(f.emissive);
        f.mat.emissiveIntensity = f.intensity;
      }
    }

    if (e.mixer) e.mixer.update(dt);

    alive++;
    const to = tmp.set(camera.position.x-e.g.position.x, 0, camera.position.z-e.g.position.z);
    const dist = to.length(); to.normalize();
    e.g.rotation.y = Math.atan2(to.x, to.z);
    const near = dist < 48;                     // teure Checks nur für nahe Gegner (Fix R3 #5)
    const walking = e.isZombie ? (dist > 1.35 && !(e.z && e.z.roarT > 0)) : (dist > 11);
    if (e.z) zombieAnimate(e, dt, dist);

    // Animation umschalten: Laufen vs. Stehen/Zielen
    if (e.runAction && e.idleAction) {
      if (walking && e.curAction !== 'run') {
        e.idleAction.fadeOut(0.2);
        e.runAction.reset().fadeIn(0.2).play();
        e.curAction = 'run';
      } else if (!walking && e.curAction !== 'idle') {
        e.runAction.fadeOut(0.2);
        e.idleAction.reset().fadeIn(0.2).play();
        e.curAction = 'idle';
      }
    }

    if(walking){
      let mv = to;
      // Wall-slide: voraus blockiert → an der FREIEN Tangente ausweichen; konkave Ecke (beide dicht) → kurz zurück (Fix R6)
      if(near && pointBlocked(e.g.position.x+to.x*0.9, e.g.position.z+to.z*0.9, 0.5)){
        const tx=-to.z, tz=to.x;
        const rightFree = !pointBlocked(e.g.position.x+tx*0.9, e.g.position.z+tz*0.9, 0.5);
        const leftFree  = !pointBlocked(e.g.position.x-tx*0.9, e.g.position.z-tz*0.9, 0.5);
        if(rightFree || leftFree){ const side = rightFree?1:-1; mv = tmp2.set(to.x*0.35 + tx*side, 0, to.z*0.35 + tz*side).normalize(); }
        else { mv = tmp2.set(-to.x, 0, -to.z); }   // beide Seiten dicht → kurz lösen statt klemmen
      }
      e.g.position.addScaledVector(mv, e.speed*dt*(e.z && e.z.staggerT > 0 ? 0.3 : 1));
      e.walk += dt*e.speed*2.4;                 // Geh-Zyklus nur beim Laufen (Fix R3 #3)
    }
    if(near){
      // Separation: Gegner stapeln sich nicht ineinander (R2 #5)
      for(const o of enemies){ if(o===e||o.dead) continue;
        const sdx=e.g.position.x-o.g.position.x, sdz=e.g.position.z-o.g.position.z, sd=Math.hypot(sdx,sdz);
        if(sd>0.0001 && sd<1.7){ const p=(1.7-sd)/sd*0.5; e.g.position.x+=sdx*p; e.g.position.z+=sdz*p; } }
      pushOutObstacles(e.g.position, 0.5);      // Hindernis-Kollision (R2 #4)
    }
    const EB = getMapBounds();
    e.g.position.x = THREE.MathUtils.clamp(e.g.position.x, (EB.minX ?? -EB.x) + 2, (EB.maxX ?? EB.x) - 2);
    e.g.position.z = THREE.MathUtils.clamp(e.g.position.z, (EB.minZ ?? -EB.z) + 2, (EB.maxZ ?? EB.z) - 2);

    if (!e.mixer) {
      e.g.position.y = groundAt(e.g.position.x, e.g.position.z) + (walking ? Math.abs(Math.sin(e.walk))*0.06 : 0) + Math.sin(performance.now()*0.003+e.bob)*0.03;
      if(e.legL){ const sw = walking ? Math.sin(e.walk)*0.6 : e.legL.rotation.x*0.8; e.legL.rotation.x=sw; e.legR.rotation.x=-sw; }
    } else {
      e.g.position.y = getFloorHeight(e.g.position.x, e.g.position.z, e.g.position.y);
    }

    // Angriff
    if (e.isZombie) {
      // Zombie-Stöhnen / Gutturaler Schrei in Spielernähe
      e.groanCd = (e.groanCd || 3) - dt;
      if (e.groanCd <= 0 && dist < 24 && Math.random() < 0.35) {
        audio.zombieGroan();
        e.groanCd = 4 + Math.random() * 5;
      }
      e.cd -= dt;
      if (dist < 1.85 && e.cd <= 0) {
        e.cd = 0.85 + Math.random() * 0.35;
        const dmg = 12 + Math.random() * 8;
        player.hp -= dmg;
        updateHealth();
        damageFeedback();
        audio.zombieAttack();
        impact(camera.position.clone().addScaledVector(to, -0.6), '#ff2222', 12);
        if (player.hp <= 0) { gameOver(); }
      }
    } else {
      // Söldner Fernkampf — Sichtlinie nur ~5×/s prüfen
      e.cd -= dt; e.losT -= dt;
      if(e.losT<=0){ e.losT = 0.2+Math.random()*0.1;
        e.blocked = dist<28 ? segBlocked(e.g.position.x, e.g.position.z, camera.position.x, camera.position.z) : true; }
      if(dist<26 && e.cd<=0 && !e.blocked){
        e.cd = 1.3+Math.random()*0.7;                        // nur bei freier Sichtlinie → Deckung wirkt
        player.hp -= 8+Math.random()*6; updateHealth(); damageFeedback();
        const ep = e.g.position.clone().setY(e.g.position.y + 1.4 * (e.scale || 1.3)); tracer(ep, camera.position.clone());
        if(player.hp<=0){ gameOver(); }
      }
    }
  }
  // Welle geschafft? (nur Solo — im Mehrspieler keine KI-Wellen)
  if(state==='playing' && !mpActive && !dmActive && alive===0 && aliveTarget<=0){ startWave(); }
  const playerPos = cars.driving ? cars.seat(_seatV) : vehicles.active ? vehicles.position : camera.position;
  if (gameMode === 'explore' && explore.active && !race.active) explore.update(dt, playerPos, cars.driving ? cars.heading + Math.PI : yaw);
  if (race.active) race.update(dt, playerPos);
  if (gameMode === 'explore' || dmActive) flyUpdate(dt);   // Besen: Minigun, Energieball, Schild (auch im Deathmatch)
  if (dmActive) dmExtrasTick(dt);                          // Doping, Rauch, Tarnung, Anzeige
  if (gameMode === 'explore' && !dmActive) eventBoards.update(dt, playerPos);
  // Steht ein Mitspieler vor mir? Dann kommt er zuerst ins Hinweisband (src/ansprechen.js)
  ansprechen?.update(dt);
  if (!race.active && gameMode === 'explore' && !cars.driving && !dmActive) {
    const wer = ansprechen?.prompt() ?? null;
    const eb = wer ? null : eventBoards.nearestBoard(playerPos);
    const ent = wer || eb ? null : shops.nearestEntrance(playerPos);
    const seite = wer || eb || ent || currentMapId !== 'much' ? null : angebotBei(playerPos, groundAt);   // echte Seite (angebote.js)
    setPrompt(
      wer ? wer
      : eb ? { text: `[F] 📋 ${eb.name} öffnen`, action: () => eventBoards.open(eb.name) }
        : ent ? { text: `[F] ${ent.icon} „${ent.shop.name}“ betreten`, action: () => shops.enter(ent, playerPos, yaw) }
          : seite ? { text: `[F] ${seite.icon} ${seite.name}: ${seite.was} ↗`, action: () => angebotZeigen(seite.url) }
            : null,
    );
  } else if (!shops.active) {
    setPrompt(null);
  }
  if(net.connected) { if (exploreTeam) exploreNetUpdate(dt); else mpUpdate(dt); }
  if (dmActive) dmBoardTick(dt);

  // Munitionskisten: auftauchen lassen, drehen, einsammeln
  {
    const w = arsenal.currentWeapon, a = arsenal.ammo;
    const lowAmmo = Boolean(w && !w.melee && a.reserve < a.magSize);
    crates.update(dt, camera.position, camera.position.y - player.height, state === 'playing' && !mpActive && gameMode !== 'explore', lowAmmo);
  }

  // FX updaten (Pools — nichts wird alloziert/disposed)
  projectiles.update(dt);
  mitschuss.update(dt);
  knall.update(dt);
  nachschub(dt);
  for(const m of tracerPool){ if(!m.visible) continue; m.userData.life-=dt; m.material.opacity=Math.max(0,m.userData.life/0.08);
    if(m.userData.life<=0) m.visible=false; }
  for(const s of sparkPool){ if(!s.pts.visible) continue; s.life-=dt; const pos=s.geo.attributes.position.array;
    for(let k=0;k<s.v.length;k++){ s.v[k].y-=9*dt; pos[k*3]+=s.v[k].x*dt; pos[k*3+1]+=s.v[k].y*dt; pos[k*3+2]+=s.v[k].z*dt; }
    s.geo.attributes.position.needsUpdate=true; s.pts.material.opacity=Math.max(0,s.life/0.5);
    if(s.life<=0) s.pts.visible=false; }

  // Sonne folgt Spieler (Schatten-Frustum bleibt zentriert), außer im Atrium & Halle
  if (currentMapId !== 'warehouse' && currentMapId !== 'atrium') sonneMitfuehren(camera.position);
}

function gameOver(){
  const ex = gameMode === 'explore' && explore.active;
  const exResult = ex ? { score: explore.score, count: explore.count, total: explore.total, time: explore.time, complete: explore.complete } : null;
  state='over'; document.exitPointerLock?.(); setOverlay();
  broom.reset(); resetFly();
  if (ex) {
    score = exResult.score;
    explore.stop(); document.body.classList.remove('explore');
    if (exploreTeam || net.connected) { net.disconnect(); clearRemotes(); exploreTeam = false; }
    ui.finalScore.textContent = score.toLocaleString('de-DE');
    $('gameOverTitle').textContent = exResult.complete ? 'ALLE ORTE ENTDECKT!' : 'FLUG BEENDET';
    const t = Math.round(exResult.time);
    $('finalKillsLine').textContent = `📍 ${exResult.count} von ${exResult.total} Orten · ⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    ui.record.textContent = '';
    showHighscoreBox(exResult.count);
    return;
  }
  $('finalKillsLine').innerHTML = FINAL_KILLS_HTML;
  ui.finalScore.textContent=score;
  const isZ = (gameMode === 'zombies');
  const finalKillsEl = $('finalKills');
  if (finalKillsEl) finalKillsEl.textContent = kills;
  const finalKillsIcon = $('finalKillsIcon');
  if (finalKillsIcon) finalKillsIcon.textContent = isZ ? '🧟' : '💀';
  const gameOverTitle = $('gameOverTitle');
  if (gameOverTitle) gameOverTitle.textContent = isZ ? 'ÜBERLEBEN GESCHEITERT' : 'EINSATZ BEENDET';
  const gmBtn = $('gameOverModeBtn');
  if (gmBtn) gmBtn.textContent = isZ ? '🎮 Modus: 🧟 ZOMBIES' : '🎮 Modus: 🛡️ SÖLDNER';
  if(score>highscore){ highscore=score; localStorage.setItem('rod.highscore',score); ui.record.textContent='🏆 NEUER REKORD!'; }
  else ui.record.textContent='Rekord: '+highscore;
  showHighscoreBox();
}

// ----------------------------------------------------------------------------
// Bestenliste (online, je Karte und Modus; Server: server/src/highscores.ts)
// ----------------------------------------------------------------------------
const FINAL_KILLS_HTML = $('finalKillsLine')?.innerHTML || '';
const mapName = (id) => (MAP_CONFIGS.find(m => m.id === id) || {}).name || id;
const modeName = (m) => (m === 'zombies' ? 'Zombies' : m === 'explore' ? 'Erkundungsflug' : 'Söldner');
let hsPending = null;          // Ergebnis der letzten Runde, das noch eingetragen werden kann

/** found = entdeckte Orte (nur Erkundungsflug; steht in der Liste im Feld wave). */
function showHighscoreBox(found = 0){
  const mode = gameMode === 'zombies' ? 'zombies' : gameMode === 'explore' ? 'explore' : 'classic';
  hsPending = score > 0 ? (mode === 'explore' ? { map: currentMapId, mode, score, kills: 0, wave: found } : { map: currentMapId, mode, score, kills, wave }) : null;
  $('hsBoard').textContent = mapName(currentMapId) + ' · ' + modeName(mode);
  $('hsName').value = localStorage.getItem('rod.name') || '';
  $('hsForm').style.display = hsPending ? 'flex' : 'none';
  $('hsList').replaceChildren();
  $('hsMsg').textContent = 'Lade Bestenliste …';
  $('hsLogin').style.display = 'none';
  if (hsPending && !auth.signedIn) {                    // Eintragen nur mit Google-Anmeldung
    $('hsForm').style.display = mode === 'explore' ? 'none' : 'flex';
    showHsLogin('Zum Eintragen in die Bestenliste mit Google anmelden. In der Liste steht nur dein Spielname.');
  } else if (mode === 'explore' && hsPending && $('hsName').value.trim()) { submitHighscore(); return; }   // Name steht schon fest
  fetchTop(currentMapId, mode)
    .then(d => { renderTop($('hsList'), d.top, null, mode); $('hsMsg').textContent = d.top.length ? '' : 'Noch keine Einträge – trag dich als Erster ein!'; })
    .catch(() => { $('hsMsg').textContent = 'Bestenliste gerade nicht erreichbar.'; $('hsForm').style.display = 'none'; });
}

function showHsLogin(note){
  $('hsLogin').style.display = 'flex';
  loginBox($('hsLogin'), { note, onDone: () => { $('hsLogin').style.display = 'none'; submitHighscore(); } });
}
async function submitHighscore(){
  if (!hsPending) return;
  if (!auth.signedIn) { showHsLogin('Zum Eintragen in die Bestenliste mit Google anmelden. In der Liste steht nur dein Spielname.'); return; }
  const name = $('hsName').value.trim().slice(0, 16) || 'Flieger';
  localStorage.setItem('rod.name', name);
  $('hsSubmit').disabled = true;
  $('hsMsg').textContent = 'Wird eingetragen …';
  try {
    const r = await submitScore({ name, ...hsPending, idToken: auth.token });
    const mode = hsPending.mode;
    hsPending = null;
    $('hsForm').style.display = 'none';
    renderTop($('hsList'), r.top, r.rank, mode);
    $('hsMsg').textContent = !r.rank ? 'Eingetragen.' : (r.rank <= 10 ? `🏆 Platz ${r.rank}!` : `Platz ${r.rank} – knapp an den Top 10 vorbei.`);
  } catch (err) {
    if (/401/.test(err.message)) { auth.signOut(); showHsLogin('Die Anmeldung ist abgelaufen – bitte noch einmal mit Google anmelden.'); $('hsMsg').textContent = ''; return; }
    $('hsMsg').textContent = /429/.test(err.message) ? 'Bitte kurz warten und noch einmal versuchen.' : 'Eintragen hat nicht geklappt (Server nicht erreichbar).';
  } finally {
    $('hsSubmit').disabled = false;
  }
}
$('hsSubmit').addEventListener('click', e => { e.stopPropagation(); submitHighscore(); });
$('hsName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitHighscore(); } });

// Bestenliste aus dem Startmenü: beide Modi der aktuellen Karte
function openHighscoreModal(){
  $('hsModalMap').textContent = mapName(currentMapId);
  $('hsModal').style.display = 'flex';
  showHsTab('explore');
}
/** Reiter der Bestenliste: Erkundungsflug kommt vom Server, Flugrennen und Deathmatch folgen noch. */
function showHsTab(tab){
  document.querySelectorAll('#hsTabs [data-hstab]').forEach((b) => b.classList.toggle('on', b.dataset.hstab === tab));
  document.querySelectorAll('#hsModal [data-hspane]').forEach((p) => { p.hidden = p.dataset.hspane !== tab; });
  $('hsModalMsg').textContent = '';
  if (tab !== 'explore') return;
  const ol = $('hsListExplore');
  ol.replaceChildren();
  $('hsModalMsg').textContent = 'Lade …';
  fetchTop(currentMapId, 'explore')
    .then((d) => {
      renderTop(ol, d.top, null, 'explore');
      if (!d.top.length) ol.innerHTML = '<li class="empty">Noch keine Einträge</li>';
      $('hsModalMsg').textContent = '';
    })
    .catch(() => { $('hsModalMsg').textContent = 'Bestenliste gerade nicht erreichbar.'; });
}
document.querySelectorAll('#hsTabs [data-hstab]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); showHsTab(b.dataset.hstab); }));
$('hsBtn').addEventListener('click', e => { e.stopPropagation(); openHighscoreModal(); });
$('hsCloseBtn').addEventListener('click', e => { e.stopPropagation(); $('hsModal').style.display = 'none'; });
$('hsModal').addEventListener('click', e => { e.stopPropagation(); if (e.target.id === 'hsModal') $('hsModal').style.display = 'none'; });

// ----------------------------------------------------------------------------
// Taktisches Map-Radar (UAV)
// ----------------------------------------------------------------------------
const radarCanvas = $('radarCanvas');
const RADAR_RANGE_EXPLORE = 250;   // m bis zum Rand im Erkundungsflug
const radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;
let radarSweep = 0;
const DM_PING_ALLE = 6;      // s: so oft blinken im Deathmatch die anderen Spieler auf dem Radar auf …
const DM_PING_ZEIGT = 1.5;   // s: … und so lange sind sie dann zu sehen
let dmPingT = 0, dmPingPunkte = [];

function updateRadar(dt) {
  if (!radarCtx) return;
  const w = 150, h = 150;
  const cx = w / 2, cy = h / 2, radius = 68;

  radarCtx.clearRect(0, 0, w, h);
  radarSweep = (radarSweep + dt * 2.8) % (Math.PI * 2);

  radarCtx.save();
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, radius, 0, Math.PI * 2);
  radarCtx.clip();

  // Hintergrund-Raster
  radarCtx.fillStyle = 'rgba(8, 16, 22, 0.9)';
  radarCtx.fillRect(0, 0, w, h);

  // Distanz-Ringe (22m, 44m, 66m)
  radarCtx.strokeStyle = 'rgba(126, 240, 192, 0.2)';
  radarCtx.lineWidth = 1;
  for (const r of [22, 44, 66]) {
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, r, 0, Math.PI * 2);
    radarCtx.stroke();
  }

  // Fadenkreuz
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy - radius); radarCtx.lineTo(cx, cy + radius);
  radarCtx.moveTo(cx - radius, cy); radarCtx.lineTo(cx + radius, cy);
  radarCtx.stroke();

  // Rotierender Radar-Sweep-Strahl
  radarCtx.save();
  radarCtx.translate(cx, cy);
  radarCtx.rotate(radarSweep);
  const grad = radarCtx.createRadialGradient(0, 0, 4, 0, 0, radius);
  grad.addColorStop(0, 'rgba(126, 240, 192, 0.35)');
  grad.addColorStop(1, 'rgba(126, 240, 192, 0.0)');
  radarCtx.fillStyle = grad;
  radarCtx.beginPath();
  radarCtx.moveTo(0, 0);
  radarCtx.arc(0, 0, radius, 0, 0.55);
  radarCtx.closePath();
  radarCtx.fill();
  radarCtx.restore();

  // Nord-Markierung: Norden (-z) im Blickrahmen (vorne = oben). Blick nach Westen → Norden rechts.
  const nx = cx + Math.sin(yaw) * (radius - 8);
  const ny = cy - Math.cos(yaw) * (radius - 8);
  radarCtx.fillStyle = '#7ef0c0';
  radarCtx.font = 'bold 9px monospace';
  radarCtx.textAlign = 'center';
  radarCtx.textBaseline = 'middle';
  radarCtx.fillText('N', nx, ny);

  // Feinde / Zombies auf Radar zeichnen
  const isZ = (gameMode === 'zombies'), isE = (gameMode === 'explore');
  const radarRange = isE ? RADAR_RANGE_EXPLORE : 65;   // Meter bis zum Rand (beim Fliegen viel weiter)
  const scale = (radius - 6) / radarRange;
  // Welt → Radar: x = Abstand · rechts, y = −Abstand · vorne (vorne = oben). Früher mit −yaw, das spiegelte
  // alles, sobald man nicht genau nach Norden oder Süden schaute.
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);

  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.g.position.x - camera.position.x;
    const dz = e.g.position.z - camera.position.z;

    // Relative Drehung zur Spieler-Blickrichtung
    const rx = dx * cosY - dz * sinY;
    const rz = dx * sinY + dz * cosY;

    let px = cx + rx * scale;
    let py = cy + rz * scale;                 // vorne = oben (vorher vertauscht)
    const dFromCenter = Math.hypot(px - cx, py - cy);
    const maxDotR = radius - 5;
    if (dFromCenter > maxDotR) {
      px = cx + ((px - cx) / dFromCenter) * maxDotR;
      py = cy + ((py - cy) / dFromCenter) * maxDotR;
    }

    radarCtx.save();
    radarCtx.fillStyle = isZ ? '#ff2a2a' : '#ff4444';
    radarCtx.shadowColor = isZ ? '#ff0033' : '#ff3333';
    radarCtx.shadowBlur = 6;
    radarCtx.beginPath();
    const dotSize = e.isZombie && e.type === 'zombie_brute' ? 4.5 : (isZ ? 3.4 : 3.0);
    radarCtx.arc(px, py, dotSize, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.restore();
  }

  // Munitionskisten: gelbe Quadrate, außerhalb der Reichweite am Rand (zeigt die Richtung)
  for (const c of crates.list) {
    const dx = c.g.position.x - camera.position.x, dz = c.g.position.z - camera.position.z;
    let px = cx + (dx * cosY - dz * sinY) * scale, py = cy + (dx * sinY + dz * cosY) * scale;
    const d = Math.hypot(px - cx, py - cy), maxR = radius - 6;
    if (d > maxR) { px = cx + (px - cx) / d * maxR; py = cy + (py - cy) / d * maxR; }
    radarCtx.fillStyle = '#ffd24a';
    radarCtx.fillRect(px - 3.5, py - 3.5, 7, 7);
  }

  // Aktiver Lieferauftrag auf Radar
  const jobPin = eventBoards?.getMapPin?.();
  if (jobPin) {
    const dx = jobPin.x - camera.position.x, dz = jobPin.z - camera.position.z;
    let px = cx + (dx * cosY - dz * sinY) * scale, py = cy + (dx * sinY + dz * cosY) * scale;
    const d = Math.hypot(px - cx, py - cy), maxR = radius - 6;
    if (d > maxR) { px = cx + (px - cx) / d * maxR; py = cy + (py - cy) / d * maxR; }
    radarCtx.fillStyle = jobPin.color || '#4eff9e';
    radarCtx.beginPath(); radarCtx.arc(px, py, 5, 0, Math.PI * 2); radarCtx.fill();
  }

  // Erkundungsflug: offene Orte (gold) und die Mitflieger (blau, mit Namen). Außer Reichweite: blasser am Rand,
  // zeigt die Richtung. ▲/▼ = deutlich höher/tiefer, Ring = Schild an.
  if (isE) {
    const toRadar = (dx, dz) => {
      let px = cx + (dx * cosY - dz * sinY) * scale, py = cy + (dx * sinY + dz * cosY) * scale;
      const d = Math.hypot(px - cx, py - cy), maxR = radius - 6, out = d > maxR;
      if (out) { px = cx + (px - cx) / d * maxR; py = cy + (py - cy) / d * maxR; }
      return { px, py, out };
    };
    explore.forEachOpen((p) => {
      const r = toRadar(p.x - camera.position.x, p.z - camera.position.z);
      radarCtx.fillStyle = r.out ? 'rgba(255,204,64,0.4)' : (p.tip ? '#4fd2ff' : '#ffcc40');
      radarCtx.beginPath();
      radarCtx.moveTo(r.px, r.py - 3); radarCtx.lineTo(r.px + 3, r.py); radarCtx.lineTo(r.px, r.py + 3); radarCtx.lineTo(r.px - 3, r.py);
      radarCtx.closePath(); radarCtx.fill();
    });
    if (race.active && race.nextTarget) {
      const nt = race.nextTarget;
      const r = toRadar(nt.x - camera.position.x, nt.z - camera.position.z);
      radarCtx.strokeStyle = '#52ff99'; radarCtx.lineWidth = 2;
      radarCtx.beginPath(); radarCtx.arc(r.px, r.py, 5, 0, Math.PI * 2); radarCtx.stroke();
    }
    if (exploreTeam && net.connected) {
      const labels = [];                                 // schon belegte Namensfelder (nicht übereinander schreiben)
      radarCtx.font = 'bold 9px system-ui, sans-serif';
      radarCtx.textBaseline = 'middle';
      radarCtx.lineWidth = 3;
      radarCtx.lineJoin = 'round';
      for (const [id, a] of remoteAvatars) {
        const p = net.getPlayer(id); if (!p) continue;
        const r = toRadar(a.g.position.x - camera.position.x, a.g.position.z - camera.position.z);
        radarCtx.save();
        radarCtx.globalAlpha = r.out ? 0.65 : 1;
        radarCtx.fillStyle = '#5fd0ff';
        radarCtx.shadowColor = '#5fd0ff';
        radarCtx.shadowBlur = 6;
        radarCtx.beginPath(); radarCtx.arc(r.px, r.py, 4, 0, Math.PI * 2); radarCtx.fill();
        radarCtx.shadowBlur = 0;
        if (p.sh) { radarCtx.strokeStyle = '#9fe0ff'; radarCtx.lineWidth = 1.5; radarCtx.beginPath(); radarCtx.arc(r.px, r.py, 7, 0, Math.PI * 2); radarCtx.stroke(); radarCtx.lineWidth = 3; }
        const dy = p.y - camera.position.y;
        const label = (p.name || '').slice(0, 9) + (dy > 8 ? ' ▲' : dy < -8 ? ' ▼' : '');
        const left = r.px > cx + 18;                     // rechts vom Punkt, am rechten Rand links davon
        radarCtx.textAlign = left ? 'right' : 'left';
        const tx = r.px + (left ? -7 : 7), tw = radarCtx.measureText(label).width;
        const x0 = left ? tx - tw : tx;
        let ty = r.py;
        for (let k = 0; k < 4 && labels.some((b) => Math.abs(b.y - ty) < 10 && x0 < b.x1 && x0 + tw > b.x0); k++) ty += ty > cy ? -10 : 10;
        labels.push({ x0, x1: x0 + tw, y: ty });
        radarCtx.strokeStyle = 'rgba(4,10,14,0.9)';
        radarCtx.strokeText(label, tx, ty);
        radarCtx.fillStyle = '#d6f2ff';
        radarCtx.fillText(label, tx, ty);
        radarCtx.restore();
      }
    }
  }

  // Deathmatch: Alle DM_PING_ALLE Sekunden blinken die anderen Spieler kurz als rote Punkte auf, an der Stelle, an der
  // sie beim Aufblinken waren, und verblassen dann. Getroffene und Getarnte (Perk „Fast unsichtbar“) fehlen.
  if (dmActive && mpActive) {
    dmPingT -= dt;
    if (dmPingT <= 0) {
      dmPingT = DM_PING_ALLE;
      dmPingPunkte = [];
      for (const [id, a] of remoteAvatars) {
        const p = net.getPlayer(id);
        if (p && !p.dead && p.perk !== 'tarn') dmPingPunkte.push({ x: a.g.position.x, z: a.g.position.z });
      }
    }
    const alter = DM_PING_ALLE - dmPingT;
    if (alter < DM_PING_ZEIGT && dmPingPunkte.length) {
      radarCtx.save();
      radarCtx.globalAlpha = 1 - alter / DM_PING_ZEIGT;
      radarCtx.fillStyle = '#ff3b3b';
      radarCtx.shadowColor = '#ff3b3b';
      radarCtx.shadowBlur = 8;
      for (const p of dmPingPunkte) {
        const dx = p.x - camera.position.x, dz = p.z - camera.position.z;
        let px = cx + (dx * cosY - dz * sinY) * scale, py = cy + (dx * sinY + dz * cosY) * scale;
        const d = Math.hypot(px - cx, py - cy), maxR = radius - 6;
        if (d > maxR) { px = cx + (px - cx) / d * maxR; py = cy + (py - cy) / d * maxR; }
        radarCtx.beginPath(); radarCtx.arc(px, py, 4, 0, Math.PI * 2); radarCtx.fill();
      }
      radarCtx.restore();
    }
  }

  // Navi: Route + Ziel (gleiche Drehung wie die Gegnerpunkte)
  nav?.drawRadar(radarCtx, camera.position, (dx, dz) => ({ x: cx + (dx * cosY - dz * sinY) * scale, y: cy + (dx * sinY + dz * cosY) * scale }), cx, cy, radius - 5);

  // Spieler-Zentrum: Heller grüner Pfeil nach OBEN
  radarCtx.fillStyle = '#7ef0c0';
  radarCtx.shadowColor = '#7ef0c0';
  radarCtx.shadowBlur = 4;
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy - 6);
  radarCtx.lineTo(cx - 4.5, cy + 5);
  radarCtx.lineTo(cx, cy + 2.5);
  radarCtx.lineTo(cx + 4.5, cy + 5);
  radarCtx.closePath();
  radarCtx.fill();
  radarCtx.shadowBlur = 0;

  radarCtx.restore();
}

// ----------------------------------------------------------------------------
// Musik- & Spielmodus-Verwaltung
// ----------------------------------------------------------------------------
function syncMusicUi() {
  const isMuted = music.muted;
  const text = isMuted ? 'Musik: AUS' : 'Musik: AN';
  const icon = isMuted ? '🔇' : '🎵';

  const hudMusicText = $('hudMusicText');
  if (hudMusicText) hudMusicText.textContent = text;
  const hudBtn = $('hudMusicBtn');
  if (hudBtn) {
    hudBtn.style.borderColor = isMuted ? 'rgba(255,255,255,0.2)' : 'rgba(126,240,192,0.5)';
    hudBtn.style.color = isMuted ? '#888' : '#7ef0c0';
  }

  const startMusicBtn = $('startMusicBtn');
  if (startMusicBtn) {
    startMusicBtn.textContent = `${icon} ${text}`;
    startMusicBtn.style.borderColor = isMuted ? 'rgba(255,255,255,0.2)' : 'rgba(126,240,192,0.5)';
    startMusicBtn.style.color = isMuted ? '#888' : '#7ef0c0';
  }

  const pauseMusicBtn = $('pauseMusicBtn');
  if (pauseMusicBtn) {
    pauseMusicBtn.textContent = `${icon} ${text}`;
    pauseMusicBtn.style.borderColor = isMuted ? 'rgba(255,255,255,0.2)' : 'rgba(126,240,192,0.5)';
    pauseMusicBtn.style.color = isMuted ? '#888' : '#7ef0c0';
  }
}

function toggleMusic() {
  audio.ensure();
  music.unlock(audio.ctx);
  const unmuted = music.toggleMute();
  syncMusicUi();
  showBanner(unmuted ? 'MUSIK AN' : 'MUSIK AUS');
}

function setGameMode(mode) {
  if (!MODES_OK.includes(mode)) mode = 'zombies';
  if (TOUCH || !KAMPF_SICHTBAR) mode = 'explore';      // Handy oder ohne Kampfmodi: nur Erkundungsflug
  gameMode = mode;
  localStorage.setItem('rod.gameMode', gameMode);

  const isZ = (gameMode === 'zombies'), isE = (gameMode === 'explore');
  const modeDesc = $('modeDescription');
  const radarBadge = $('radarModeBadge');
  const pauseModeBtn = $('pauseModeBtn');
  const gameOverModeBtn = $('gameOverModeBtn');
  const styles = {                                     // Knopf → [aktiv?, Rahmenfarbe, Hintergrund aktiv, Leuchten]
    modeClassicBtn: [gameMode === 'classic', '#7ef0c0', 'rgba(26,54,46,0.95)', 'rgba(126,240,192,0.3)'],
    modeZombiesBtn: [isZ, '#ff4d6d', 'rgba(60,18,26,0.95)', 'rgba(255,77,109,0.4)'],
    modeExploreBtn: [isE, '#ffcc40', 'rgba(60,50,14,0.95)', 'rgba(255,204,64,0.4)'],
  };
  for (const [id, [on, col, bg, glow]] of Object.entries(styles)) {
    const btn = $(id); if (!btn) continue;
    btn.style.border = on ? `2px solid ${col}` : '1px solid rgba(255,255,255,0.2)';
    btn.style.background = on ? bg : 'rgba(16,22,28,0.7)';
    btn.style.boxShadow = on ? `0 0 16px ${glow}` : 'none';
  }
  if (modeDesc) {
    modeDesc.innerHTML = isE ? (TOUCH
      ? '🌍 <b>Erlebe den Ort:</b> Handy quer halten. Joystick links, sechs Tasten rechts – wie am Gamepad.'
      : '🌍 <b>Erlebe den Ort:</b> Starte zu Fuß vor deiner Wohnung – allein oder gemeinsam mit Freunden in Much City.')
      : isZ ? '🧟 <b>Zombie-Überleben:</b> Wilde gefräßige Horden jagen dich! Sie sind etwas langsamer als dein Gehen/Sprinten.'
        : '🛡️ <b>Klassisch: Söldner:</b> Taktische Gefechte gegen bewaffnete Söldner in Deckung.';
    modeDesc.style.color = isE ? '#ffd86b' : isZ ? '#ff6b8b' : '#7ef0c0';
  }

  if (radarBadge) radarBadge.textContent = isZ ? 'Z-RADAR' : isE ? `${RADAR_RANGE_EXPLORE} M` : 'RADAR';
  if (pauseModeBtn) pauseModeBtn.textContent = isZ ? '🎮 Modus: 🧟 ZOMBIES' : '🎮 Modus: 🛡️ SÖLDNER';
  if (gameOverModeBtn) gameOverModeBtn.textContent = isZ ? '🎮 Modus: 🧟 ZOMBIES' : '🎮 Modus: 🛡️ SÖLDNER';

  updateKills();
  const waveLabel = $('wave')?.querySelector('.lbl');
  if (waveLabel) waveLabel.textContent = isZ ? 'Runde' : 'Welle';

  if (state === 'ready') {
    resetRun();
    startWave();
  }
}

function setupGameModeAndMusicListeners() {
  $('hudMusicBtn')?.addEventListener('click', (e) => { e.stopPropagation(); toggleMusic(); });
  $('startMusicBtn')?.addEventListener('click', (e) => { e.stopPropagation(); toggleMusic(); });
  $('modeClassicBtn')?.addEventListener('click', (e) => { e.stopPropagation(); setGameMode('classic'); });
  $('modeZombiesBtn')?.addEventListener('click', (e) => { e.stopPropagation(); setGameMode('zombies'); });
  $('modeExploreBtn')?.addEventListener('click', (e) => { e.stopPropagation(); setGameMode('explore'); });
  $('pauseFinishBtn')?.addEventListener('click', (e) => { e.stopPropagation(); finishExplore(); });
  $('pauseModeBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setGameMode(gameMode === 'zombies' ? 'classic' : 'zombies');
    resetRun();
    startWave();
    lock();
  });
  $('gameOverModeBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setGameMode(gameMode === 'zombies' ? 'classic' : 'zombies');
    restart();
  });
  if (!SOELDNER_SICHTBAR) {
    // Söldner ausgeblendet: Zombies und Erkundungsflug zur Wahl; Umschalter (Söldner ↔ Zombies) und Söldner-Spalte weg
    for (const id of ['modeClassicBtn', 'pauseModeBtn', 'gameOverModeBtn']) {
      const el = $(id);
      if (el) el.style.display = 'none';
    }
    const col = $('hsListClassic')?.parentElement;
    if (col) { col.style.display = 'none'; col.parentElement.style.gridTemplateColumns = '1fr 1fr'; }
  }
  if (!KAMPF_SICHTBAR) {
    // Much City Hub: keine Modus-Wahl, kein Deathmatch; Waffen-Inventar bleibt fürs spätere Ausstatten sichtbar (im Ort gesperrt)
    const weg = ['modeHeader', 'modeClassicBtn', 'modeZombiesBtn', 'mpBtn', 'pauseModeBtn', 'gameOverModeBtn'];
    if (!WAFFEN_TEST) weg.push('gameOverArmoryBtn');   // Testmodus: Waffenkammer bleibt erreichbar
    for (const id of weg) {
      const el = $(id); if (el) el.style.display = 'none';
    }

    const hint = ui.start.querySelector('.hint.pulse');
    if (hint) hint.textContent = 'Startpunkt auf der Much-Karte wählen & los geht’s – allein oder automatisch gemeinsam';
    const solo = $('soloPlayBtn'); if (solo) solo.textContent = '▶ Erlebe den Ort';
    const again = ui.gameover.querySelector('[data-act="restart"]'); if (again) again.textContent = '↻ Zurück nach Much';
  }
  if (TOUCH) {
    // Handy: kein Deathmatch im LAN, Hinweis ohne Maus
    for (const id of ['modeZombiesBtn', 'mpBtn', 'armoryBtn']) { const el = $(id); if (el) el.style.display = 'none'; }
    const hint = ui.start.querySelector('.hint.pulse');
    if (hint) hint.textContent = 'Tippe auf „' + ($('soloPlayBtn')?.textContent.replace(/^▶\s*/, '') || 'Erlebe den Ort') + '“ – Handy quer halten';
  }
}

// ----------------------------------------------------------------------------
// Karte & Navi (Taste N / Tab): Ziel setzen, Route folgen, farbige Rundflüge & optional Läden
// ----------------------------------------------------------------------------
nav = new NavMap({
  scene, obstacles, getBounds: getMapBounds, groundAt: (x, z) => groundAt(x, z), getEnemies: () => enemies, banner: showBanner,
  getFriends: friendList, ceilingAt: (x, z) => ceilingAt(x, z), isAutopilot: () => ap.on, touch: TOUCH,
  getExtraRoutes: () => {
    const routes = explore.routesForMap(currentMapId);
    const activeId = explore.active ? explore.activeRoute?.id : previewRundflugId;
    if (!routes.length) return [];
    if (activeId) {
      const sel = routes.find((r) => r.id === activeId);
      return sel ? [{ pts: sel.pts, color: sel.color, dashed: !explore.active }] : [];
    }
    return [];
  },
  getExtraPins: () => {
    const pins = [];
    if (currentMapId === 'much') {
      if (profile.spawnPoint) pins.push({ x: profile.spawnPoint.x, z: profile.spawnPoint.z, icon: '🏠', label: 'Meine Wohnung', color: '#7ef0c0' });
      for (const b of eventBoards.boardPositions) pins.push({ x: b.x, z: b.z, icon: '📋', label: b.name, color: '#ff9838' });
      pins.push(...shops.getMapPins());
      const jp = eventBoards.getMapPin();
      if (jp) pins.push(jp);
    }
    return pins;
  },
});
nav.onRequestClose = (mode) => closeNavMap(mode);
/** Knopf „Autopilot“ in der Mitflieger-Liste: einschalten und zurück ins Spiel (beim selben Ziel: ausschalten). */
nav.onAutopilot = (id) => {
  if (ap.on && nav.friend?.id === id) { autopilotOff('key'); return; }
  if (nav.friend?.id !== id && !nav.setFriend(id, camera.position)) return;
  if (autopilotOn()) closeNavMap('resume');
};
function openNavMap(){
  state = 'map'; setOverlay();
  nav.open(camera.position);
  document.exitPointerLock();
}
function closeNavMap(mode){
  nav.close();
  if (mode === 'pause') { state = 'paused'; setOverlay(); showPauseButtons(); }
  else lock();                                          // pointerlockchange setzt 'playing'
}
function navMapKey(e){
  if (e.code === 'KeyN' || e.code === 'Tab') { e.preventDefault(); closeNavMap('resume'); }
  else if (e.code === 'Escape') closeNavMap('pause');
  else if (e.code === 'Space') { e.preventDefault(); nav.center(camera.position); }
  else if (e.code === 'Delete' || e.code === 'Backspace') nav.clearAll();
  else if (/^Digit[1-9]$/.test(e.code)) nav.pickFriend(+e.code.slice(5) - 1, camera.position);   // Mitflieger 1–9
  else if (e.code === 'KeyP' && gameMode === 'explore' && !e.repeat) {
    if (ap.on) autopilotOff('key');
    else if (autopilotOn()) closeNavMap('resume');
  }
}
document.addEventListener('pointerlockerror', () => { if (state === 'map') { state = 'paused'; setOverlay(); showPauseButtons(); } });

// ----------------------------------------------------------------------------
// Loop
// ----------------------------------------------------------------------------
let last = performance.now(), lastMenuBild = 0;
function frame(now){
  requestAnimationFrame(frame);
  const echt = Math.min(0.05, (now-last)/1000), dt = state === 'playing' ? echt * boost.zeit(echt, !dmActive && !exploreTeam) : echt, laeuft = torTick(now - last); last=now;
  if (!laeuft) return;                                   // es wird noch geladen: das Spiel steht, der Rechner baut die Karte
  if(state==='playing') update(dt);
  else {
    broom.quiet(); vehicles.quiet(); cars.quiet();   // Pause/Menü: Flugwind & Motor aus
    for (const e of enemies) {
      if (e.mixer) e.mixer.update(dt);
    }
    // Steht die Waffenkammer offen und zeigt eine Waffe aus Arsenal 2, treibt sie deren
    // Animation selbst - sonst liefe sie doppelt so schnell.
    if (!armoryOffen()) arsenal.update(dt, { speed: 0, grounded: true, sprinting: false, moving: false, aiming: false });
    else if (armoryOffen() && arsenalAktiv === arsenal1) arsenal1.update(dt, { speed: 0, grounded: true, sprinting: false, moving: false, aiming: false });
  }
  selfUpdate(state === 'playing' && !shops.active && !zimmer.active ? dt : 0);
  boostBild(state === 'playing' && !shops.active && !zimmer.active ? dt : 0);
  if (drohne.aktiv) drohneUpdate(state === 'playing' ? dt : 0);
  fussUpdate(state === 'playing' && !shops.active && !zimmer.active ? dt : 0);
  if (malbesen.aktiv && state === 'playing') malbesen.update();   // Rechteck beim Ziehen nachführen
  updateRadar(dt);
  const currentWpn = arsenal.currentWeapon;
  const isSniper = Boolean(currentWpn?.scope);
  const isScoped = isSniper && (arsenal.isScoped || (ads && arsenal.aimBlend > 0.82));
  ui.crosshair.classList.toggle('ads', arsenal.isAiming || isScoped);
  skyRig.position.copy(camera.position);
  sky.material.uniforms.sunDir.value.copy(sunSprite.position).normalize();
  if (mapTick && !shops.active && !zimmer.active) mapTick(camera);
  const navP = cars.driving ? cars.seat(_seatV) : camera.position, navYaw = cars.driving ? cars.heading + Math.PI : yaw;   // im Auto: Fahrerplatz
  if (state === 'playing' && !shops.active && !zimmer.active) nav.update(dt, navP, navYaw);
  if (nav.isOpen) nav.draw(navP, navYaw);
  const naviOn = nav.hud.style.display === 'flex';           // Navi-Hinweis oben: Besen-Hilfetext darunter ausblenden
  if (naviOn !== document.body.classList.contains('navi-on')) document.body.classList.toggle('navi-on', naviOn);
  document.body.classList.toggle('shop-on', shops.active);
  document.body.classList.toggle('zimmer-on', zimmer.active);
  document.body.classList.toggle('billiard-on', shops.billiardPlaying);
  document.body.classList.toggle('veh-on', !!vehicles.active);
  // Start- und Pausemenü: die Kamera steht still, hinter dem Menü reichen 15 Bilder je Sekunde (spart Rechenzeit
  // beim Laden und Akku)
  if ((state === 'ready' || state === 'paused') && now - lastMenuBild < 66) return;
  lastMenuBild = now;
  renderFrame();
  aufnahme.bild(state === 'playing');                    // Aufnahme: Bild übernehmen, steht das Spiel, hält sie an
}
function renderFrame(){
  adaptResolution();                                     // vor dem Zeichnen: Eine neue Auflösung leert das Bild, danach blitzte es schwarz auf
  const q = gpuTimerBegin();
  try {
    renderer.clear();
    if (zimmer.active && zimmer.scene) {
      renderer.render(zimmer.scene, zimmer.camera);
    } else if (shops.active && shops.interiorScene) {
      renderer.render(shops.interiorScene, shops.interiorCamera);
    } else {
      const kc = killCamPush();                          // Deathmatch: Blick des Schützen
      if (kc && fuss.f) fuss.f.g.visible = false;
      const tp = kc || drohneCamPush() || selfCamPush() || fussCamPush();   // Drohne, Besen (Handstand …), zu Fuß: 3. Person
      renderer.render(scene, camera);
      if (tp) selfCamRestore();
      if (dmKamFigur) { dmKamFigur.visible = true; dmKamFigur = null; }
      // Die Waffe ist ein Ich-Ansicht-Modell (Haende vor der Kamera). In der 3. Person steckt
      // sie in der eigenen Figur und ist nicht zu sehen - dort also gar nicht erst zeichnen.
      // Mit O auf Ich-Ansicht umschalten, dann liegt die Waffe in der Hand.
      if (!kc && !broom.active && !vehicles.active && !cars.driving && !TOUCH && me.tp < 0.5 && fuss.tp < 0.5
          && (zuFussWaffe() || (KAMPF_SICHTBAR && !inMuchCityWeaponBan()))) arsenal.render(renderer);
    }
  } finally { gpuTimerEnd(q); }
}

// ----------------------------------------------------------------------------
// Adaptive Auflösung: GPU-Zeit je Bild per Timer-Query messen und die Pixelratio so
// nachführen, dass ~60 FPS gehalten werden (scharf, wenn Luft ist; weicher, wenn es eng wird).
// Ohne Timer-Query (z. B. Firefox): nur herunterregeln, wenn Bilder verloren gehen.
// ----------------------------------------------------------------------------
const resCtl = { gl: renderer.getContext(), ext: null, pending: [], free: [], samples: [], dts: [], lastT: 0, lastAdjust: 0, avg: 0 };
resCtl.ext = resCtl.gl.getExtension('EXT_disjoint_timer_query_webgl2');
const GPU_TARGET = 10.5, GPU_HIGH = 13;                         // ms pro Bild (60-Hz-Budget 16,7 ms minus Luft für Browser/CPU)
function gpuTimerBegin(){
  const { gl, ext } = resCtl;
  if (!ext || resCtl.pending.length > 6) return null;
  const q = resCtl.free.pop() || gl.createQuery();
  gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
  return q;
}
function gpuTimerEnd(q){
  const { gl, ext } = resCtl;
  if (!ext) return;
  resCtl.frame = (resCtl.frame || 0) + 1;
  if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); q._frame = resCtl.frame; resCtl.pending.push(q); }
  const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
  while (resCtl.pending.length) {
    const head = resCtl.pending[0];
    if (gl.getQueryParameter(head, gl.QUERY_RESULT_AVAILABLE)) {
      resCtl.pending.shift();
      if (!disjoint) resCtl.samples.push(gl.getQueryParameter(head, gl.QUERY_RESULT) / 1e6);
      resCtl.free.push(head);
    } else if (resCtl.frame - head._frame > 30) {   // Ergebnis kommt nie (Treiber/Kontextwechsel) → verwerfen statt blockieren
      resCtl.pending.shift(); gl.deleteQuery(head);
    } else break;
  }
}
function setRenderScale(pr){
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
}
let warmlauf = false;                                          // hinter dem Ladebild (ersteBilder): Auflösung schon vor dem Start passend machen
function adaptResolution(){
  const now = performance.now();
  if (resCtl.lastT) resCtl.dts.push(now - resCtl.lastT);
  resCtl.lastT = now;
  if (now - resCtl.lastAdjust < (warmlauf ? 300 : 1500)) return;                  // ~1,5 s sammeln, beim Warmlaufen kürzer
  const samples = resCtl.samples, dts = resCtl.dts;
  resCtl.lastAdjust = now;
  const usable = (warmlauf || (state === 'playing' && now - lastMapLoadT > 2500)) && !(FIXED_PR > 0);
  const pr = renderer.getPixelRatio();
  let next = pr;
  if (usable && resCtl.ext && samples.length >= (warmlauf ? 6 : 20)) {
    samples.sort((a, b) => a - b);
    const gpu = samples[Math.floor(samples.length * (warmlauf ? 0.5 : 0.8))];     // 80-%-Wert: Spitzen zählen, Ausreißer nicht
    resCtl.avg = gpu;
    // GPU-Zeit wächst etwa mit der Pixelzahl (∝ pr²): runter, wenn es eng wird; hoch, wenn die Prognose ins Budget passt
    if (gpu > GPU_HIGH) next = Math.max(MIN_PR, pr * Math.max(0.75, Math.sqrt(GPU_TARGET / gpu)));
    else if (pr < MAX_PR) {
      const up = Math.min(MAX_PR, Math.floor(pr * Math.min(1.15, Math.sqrt(GPU_TARGET / gpu)) * 20) / 20);
      if (up > pr && gpu * (up / pr) ** 2 <= GPU_TARGET) next = up;
    }
  } else if (usable && !resCtl.ext && dts.length >= 30) {
    dts.sort((a, b) => a - b);
    if (dts[Math.floor(dts.length / 2)] > 19) next = Math.max(MIN_PR, pr - 0.1);   // < ~52 FPS
  }
  samples.length = 0; dts.length = 0;
  next = Math.round(next * 20) / 20;                           // 5-%-Schritte
  if (Math.abs(next - pr) >= 0.05) {
    setRenderScale(next);
    console.log(`🖥️ Auflösung ${Math.round(next * 100)} % (GPU ${resCtl.avg.toFixed(1)} ms/Bild)`);
  }
}

// ----------------------------------------------------------------------------
// Shader & Texturen vorab auf die GPU bringen (sonst ruckelt es beim ersten Schuss/Treffer,
// weil Programme für Funken, Leuchtspur, Mündungsfeuer erst dann übersetzt werden)
// ----------------------------------------------------------------------------
let lastMapLoadT = 0;
const warmBits = (() => {           // typische Effekt-Materialien, die erst später entstehen
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(0.01, 0.01);
  g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false })));
  g.add(new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ffffff', transparent: true, depthWrite: false })));
  g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffd27a' })));
  g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false })));
  g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, fog: false })));
  return g;
})();
// Stückweise: die Shader übersetzt die Grafikkarte im Hintergrund (compileAsync), Texturen und Kartengeometrie
// gehen in kleinen Portionen hoch, dazwischen zeichnet der Browser weiter und reagiert auf Klicks. Am Stück hat
// das beim Laden von Much mehrere Sekunden lang alles blockiert. Ein neuer Aufruf löst einen laufenden ab.
let warmLauf = 0;
const warmPause = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
async function warmUpGpu(withGeometry = false, melde = () => {}){
  lastMapLoadT = performance.now();
  const lauf = ++warmLauf;
  try {
    await renderer.compileAsync(warmBits, camera, scene);   // mit Licht/Nebel der Spielszene
    if (lauf !== warmLauf) return;
    melde(0.05);
    await renderer.compileAsync(scene, camera);             // auch unsichtbare Pools (Funken, Leuchtspuren)
    if (lauf !== warmLauf) return;
    melde(0.3);
    const vc = arsenal.vmCtx;                               // Waffe in der Hand (eigene Szene)
    if (vc?.viewScene) await renderer.compileAsync(vc.viewScene, vc.viewCamera);
    const texs = new Set();
    scene.traverse(o => {
      for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v && v.isTexture) texs.add(v);
    });
    let t0 = performance.now(), n = 0;
    for (const t of texs) {
      if (lauf !== warmLauf) return;
      melde(0.3 + 0.3 * n++ / texs.size);
      renderer.initTexture(t);
      if (performance.now() - t0 > 25) { await warmPause(); t0 = performance.now(); }
    }
    if (withGeometry) await uploadMapGeometry(lauf, (f) => melde(0.6 + 0.4 * f));
  } catch (err) { console.warn('GPU-Vorwärmen:', err); }
  if (lauf === warmLauf) lastMapLoadT = performance.now();
}
// Karten-Geometrie vorab hochladen: alles einmal (auch außerhalb des Blickfelds, alle Detailstufen) in ein
// 1×1-Ziel zeichnen. Sonst lädt die Grafikkarte große Häuser-Kacheln erst beim ersten Sichtkontakt → Ruckler.
// Je Portion nur einige Meshes (so viele, wie in ~25 ms passen), ohne Schattenkarte und ohne den Rest der Szene.
const warmTarget = new THREE.WebGLRenderTarget(1, 1);
// Als Bildschirm behandeln: sonst übersetzt three.js jedes Material ein zweites Mal für dieses 1×1-Ziel (gut 3 s beim Laden, nie wieder gebraucht)
warmTarget.isXRRenderTarget = true; warmTarget.texture.colorSpace = renderer.outputColorSpace;
async function uploadMapGeometry(lauf, melde = () => {}){
  // gruppen: Stücke weit weg sind ausgeblendet, für das Hochladen müssen sie kurz an sein. Das Handy spart Grafikspeicher, dort kommen sie erst beim Hinfliegen
  const items = [], gruppen = [];
  mapGroup.traverse(o => { if (o.isMesh) items.push(o); else if (o !== mapGroup && !TOUCH) gruppen.push(o); });
  const passes = Math.max(1, ...items.map(o => o.userData.lodGeos?.length || 1));
  // Lichter bleiben (sonst entstehen Shader für eine andere Lichtzahl), alles andere außerhalb der Karte ruht
  const mitLicht = (o) => { let ja = false; o.traverse((c) => { if (c.isLight) ja = true; }); return ja; };
  const ohneLicht = scene.children.filter(c => c !== mapGroup && !mitLicht(c));
  let n = 16;
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < items.length; ) {
      if (lauf !== warmLauf) return;
      melde((p + i / items.length) / passes);
      const t0 = performance.now();
      const saved = items.map(o => [o, o.frustumCulled, o.geometry, o.visible]), aus = gruppen.filter(o => !o.visible);
      const andere = ohneLicht.filter(c => c.visible && c.parent === scene);
      const ende = Math.min(items.length, i + n);
      for (const o of items) o.visible = false;
      for (const o of aus) o.visible = true;
      for (let k = i; k < ende; k++) {
        const o = items[k], g = o.userData.lodGeos;
        if (p > 0 && !(g && p < g.length)) continue;
        o.frustumCulled = false;
        o.visible = true;
        if (g) o.geometry = g[Math.min(p, g.length - 1)];
      }
      for (const c of andere) c.visible = false;
      const prevTarget = renderer.getRenderTarget(), schatten = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(warmTarget);
      try { renderer.render(scene, camera); }
      finally {
        renderer.setRenderTarget(prevTarget);
        renderer.shadowMap.autoUpdate = schatten;
        for (const c of andere) c.visible = true;
        for (const o of aus) o.visible = false;
        for (const [o, fc, g, vis] of saved) { o.frustumCulled = fc; o.geometry = g; o.visible = vis; }
      }
      i = ende;
      n = Math.max(1, Math.min(400, Math.round(n * 25 / Math.max(1, performance.now() - t0))));
      await warmPause();
    }
  }
}

/**
 * Hochformat (Handy hochkant): Three.js hält den senkrechten Blickwinkel fest, zur Seite sah man dann nur noch einen
 * schmalen Streifen. Den senkrechten Winkel so weit öffnen, dass zur Seite wieder mehr zu sehen ist (höchstens 110°).
 */
function portraitFov(fov){
  if (camera.aspect >= 1) return fov;
  const t = Math.tan(THREE.MathUtils.degToRad(fov / 2)) / Math.sqrt(camera.aspect);
  return Math.min(110, THREE.MathUtils.radToDeg(2 * Math.atan(t)));
}

addEventListener('resize', ()=>{
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  arsenal.setSize?.(innerWidth, innerHeight);
});

// WebGL-Context-Lost absichern (schwache Ziel-GPU / 2 GB VRAM) — Fix #1
canvas.addEventListener('webglcontextlost', e => { e.preventDefault();
  if(state==='playing'){ state='paused'; setOverlay(); showPauseButtons(); } document.exitPointerLock?.(); });
canvas.addEventListener('webglcontextrestored', () => {
  // Texturen, Geometrie und Shader baut Three.js beim nächsten Bild von selbst neu auf. Die Messung der Grafikzeit hängt
  // aber am alten Kontext: neu beginnen, sonst regelt adaptResolution() nie mehr nach.
  resCtl.ext = resCtl.gl.getExtension('EXT_disjoint_timer_query_webgl2');
  resCtl.pending.length = resCtl.free.length = resCtl.samples.length = 0;
  warmUpGpu(true);
});

// ----------------------------------------------------------------------------
// Waffenkammer UI
// ----------------------------------------------------------------------------
function setupArmoryUI() {
  // Die Waffenkammer ist ein eigenes Modul (src/armory.js): Liste mit grossen Bildern, drehbares
  // 3D-Modell, Munition, Werte, Probeschuss und Aufsatz-Plaetze. Sie baut ihr Fenster in
  // #armoryModal selbst auf.
  const armory = createArmory({
    arsenal: arsenal1,
    arsenal2,
    audio,
    modal: $('armoryModal'),
    beimSpielen: () => { if (state === 'ready') startClick(); else { audio.ensure(); lock(); } },
    beimAendern: () => { updateAmmo(); updateWeaponHud(); },
    wahl: waffenWahl,
    beimAusruesten: (id, platz) => {
      waffeAufPlatz(waffenWahl, platz, id); waffenWahlMerken();
      waffeNehmen(id).catch((err) => console.warn('Waffe:', err));
    },
  });
  armoryOffen = () => armory.offen;
  // Nur noch ein Waffen-Inventar (Sven, 16.12.2026): die fertig animierten Waffen stehen dort mit
  // drin, die Waffenkammer 2 (eigenes Fenster, Pause-Knopf, Schrank im Geheimraum) ist weg.
  const openArmory = (ev) => {
    if (ev) ev.stopPropagation();
    armory.oeffnen().catch((err) => console.warn('[waffenkammer]', err));
  };
  openArmoryModal = openArmory;                       // Waffenschrank im eigenen Zimmer
  $('armoryBtn')?.addEventListener('click', openArmory);
  $('pauseArmoryBtn')?.addEventListener('click', openArmory);
  $('gameOverArmoryBtn')?.addEventListener('click', openArmory);
  $('soloPlayBtn')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    startClick();
  });
  // Ausruestung und Aufsaetze vom letzten Mal (laedt im Hintergrund nach)
  if (WAFFEN_AN) armory.wiederherstellen().catch((err) => console.warn('[waffenkammer]', err));
}

// ----------------------------------------------------------------------------
// Kartenauswahl UI (4 Einsatzgebiete)
// ----------------------------------------------------------------------------
function setupMapUI() {
  const modal = $('mapModal');
  const grid = $('mapGrid');
  const statusEl = $('mapStatus');
  const closeBtn = $('mapCloseBtn');
  const confirmBtn = $('mapSelectConfirmBtn');
  let selectedMap = currentMapId;

  function updateStatus() {
    const cfg = MAP_CONFIGS.find(m => m.id === selectedMap) || MAP_CONFIGS[0];
    if (statusEl) {
      statusEl.innerHTML = `Ausgewählte Karte: <span style="color:var(--accent)">${cfg.name}</span> <span style="color:var(--muted)">(${cfg.badge})</span>`;
    }
  }

  function renderGrid() {
    if (!grid) return;
    grid.innerHTML = '';
    for (const cfg of MAP_CONFIGS) {
      const reqLv = cfg.minLevel || 1;
      const locked = !!cfg.comingSoon || profile.level < reqLv;
      const isSelected = selectedMap === cfg.id;
      const isCurrentActive = currentMapId === cfg.id;
      const card = document.createElement('div');
      card.className = 'map-card' + (isSelected ? ' selected' : '');
      card.style.cssText = `
        background: ${isSelected ? '#1c2838' : '#121822'};
        border: 2px solid ${isSelected ? 'var(--accent)' : 'rgba(255,255,255,0.12)'};
        border-radius: 10px;
        padding: 14px;
        cursor: ${locked ? 'not-allowed' : 'pointer'};
        opacity: ${locked ? '0.68' : '1'};
        transition: all 0.15s ease;
        display: flex;
        flex-direction: column;
        gap: 8px;
        position: relative;
        overflow: hidden;
      `;
      if (isSelected) {
        card.style.boxShadow = '0 0 16px rgba(255,138,61,0.35)';
      }

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div style="font-weight:800;font-size:1.05rem;color:${isSelected ? 'var(--accent)' : '#fff'}">${locked ? '🔒 ' : ''}${cfg.name}</div>
          <span style="font-size:0.75rem;font-weight:800;background:${locked ? 'rgba(255,100,100,0.18)' : isSelected ? 'var(--accent)' : 'rgba(255,255,255,0.1)'};color:${locked ? '#ff9d9d' : isSelected ? '#100b00' : 'var(--mint)'};padding:2px 8px;border-radius:4px">${cfg.badge}</span>
        </div>
        <div style="font-size:0.75rem;color:var(--muted);font-weight:600;letter-spacing:0.5px">${cfg.type}</div>
        <div style="width:100%;height:110px;border-radius:6px;overflow:hidden;border:1px solid rgba(255,255,255,0.15);position:relative">
          <img src="${cfg.thumb}" alt="${cfg.name}" style="width:100%;height:100%;object-fit:cover;${locked ? 'filter:grayscale(0.7) brightness(0.65)' : ''}" />
          ${isCurrentActive ? '<div style="position:absolute;top:6px;right:6px;background:var(--mint);color:#06140d;font-weight:900;font-size:11px;padding:2px 6px;border-radius:3px">AKTIVE KARTE</div>' : ''}
          ${locked ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,9,14,0.45);font-weight:900;color:#ffd24a;font-size:13px">${cfg.comingSoon ? `🔒 Level ${reqLv} · Kommt als Map` : `🔒 Ab Level ${reqLv}`}</div>` : ''}
        </div>
        <div style="font-size:0.8rem;color:rgba(255,255,255,0.72);line-height:1.35;margin-top:2px">${cfg.desc}</div>
      `;

      card.addEventListener('mouseenter', () => {
        if (selectedMap !== cfg.id && !locked) card.style.borderColor = 'rgba(255,255,255,0.35)';
      });
      card.addEventListener('mouseleave', () => {
        if (selectedMap !== cfg.id) card.style.borderColor = 'rgba(255,255,255,0.12)';
      });

      card.addEventListener('click', () => {
        if (locked) {
          showToast(cfg.comingSoon ? `🔒 ${cfg.name} (ab Level ${reqLv}) – bald als eigene Map!` : `🔒 ${cfg.name} wird ab Level ${reqLv} freigeschaltet!`, 'leave');
          return;
        }
        selectedMap = cfg.id;
        updateStatus();
        renderGrid();
      });

      card.addEventListener('dblclick', () => {
        if (locked) return;
        selectedMap = cfg.id;
        applyMapAndStart();
      });

      grid.appendChild(card);
    }
  }

  function applyMapAndStart() {
    const cfg = MAP_CONFIGS.find((m) => m.id === selectedMap);
    const reqLv = cfg?.minLevel || 1;
    if (cfg && (cfg.comingSoon || profile.level < reqLv)) {
      showToast(`🔒 ${cfg.name} ist noch gesperrt (ab Level ${reqLv})!`, 'leave');
      return;
    }
    loadMap(selectedMap);
    closeMapModal();
    audio.ensure();
    for (const e of enemies) scene.remove(e.g);
    enemies.length = 0;
    enemyMeshes.length = 0;
    wave = 0;
    startWave();
    lock();
  }

  const openMapModal = (ev) => {
    if (ev) ev.stopPropagation();
    selectedMap = currentMapId;
    modal.style.display = 'flex';
    updateStatus();
    renderGrid();
  };

  const closeMapModal = () => {
    modal.style.display = 'none';
  };

  $('mapSelectBtn')?.addEventListener('click', openMapModal);
  $('pauseMapBtn')?.addEventListener('click', openMapModal);
  $('gameOverMapBtn')?.addEventListener('click', openMapModal);
  closeBtn?.addEventListener('click', closeMapModal);
  confirmBtn?.addEventListener('click', applyMapAndStart);
}

function setupGarageAndRaceUI() {
  // Garage & Fahrzeuge Modal
  const gModal = $('garageModal');
  const gGrid = $('garageGrid');
  function renderGarage() {
    if (!gGrid) return;
    gGrid.innerHTML = '';
    for (const v of VEHICLE_CATALOG) {
      const owned = profile.ownsVehicle(v.id);
      const act = profile.activeVehicle === v.id;
      const card = document.createElement('div');
      card.style.cssText = `background:${act ? '#1c2838' : '#121822'};border:2px solid ${act ? 'var(--accent-2)' : 'rgba(255,255,255,0.12)'};border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;text-align:left;`;
      const btnLabel = act ? '✓ Ausgewählt' : owned ? 'Auswählen' : `Kaufen (${v.price} 🪙)`;
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:1.15rem;font-weight:900;color:#fff">${v.icon} ${v.name}</span>
          <span style="font-size:11.5px;font-weight:800;color:var(--mint)">${v.topSpeedKmh} km/h</span>
        </div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.4;flex:1">${v.desc}</div>
        <button type="button" class="btn ${act ? '' : 'primary'}" style="min-width:0;padding:8px 12px;font-size:13px">${btnLabel}</button>`;
      card.querySelector('button')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = profile.buyVehicle(v.id);
        if (!res.ok) { showToast(res.reason, 'leave'); return; }
        audio.pickup?.();
        if (state === 'playing' && !shops.active) switchVehicle(v.id);
        syncProfileUi();
        renderGarage();
      });
      gGrid.appendChild(card);
    }
  }
  const openGarage = (e) => {
    if (e) e.stopPropagation();
    syncProfileUi();
    renderGarage();
    if (gModal) gModal.style.display = 'flex';
  };
  const closeGarage = (e) => {
    if (e) e.stopPropagation();
    if (gModal) gModal.style.display = 'none';
  };
  openGarageModal = openGarage;                       // Werkbank und freie Plätze in der eigenen Garage
  $('garageBtn')?.addEventListener('click', openGarage);
  $('pauseGarageBtn')?.addEventListener('click', openGarage);
  $('garageCloseBtn')?.addEventListener('click', closeGarage);

  // Rennstrecken Modal
  const rModal = $('raceModal');
  const rGrid = $('raceGrid');
  const rNote = $('raceVehNote');
  let selectedRaceId = RACE_TRACKS[0].id;
  function renderRaces() {
    if (!rGrid) return;
    rGrid.innerHTML = '';
    const vSpec = VEHICLE_CATALOG.find((v) => v.id === profile.activeVehicle) || VEHICLE_CATALOG[0];
    if (rNote) rNote.textContent = `Aktives Fahrzeug: ${vSpec.icon} ${vSpec.name} · 🪙 ${profile.coins} Coins`;
    for (const tr of RACE_TRACKS) {
      const sel = selectedRaceId === tr.id;
      const best = profile.bestRaces[tr.id];
      const card = document.createElement('div');
      card.style.cssText = `background:${sel ? '#1c2838' : '#121822'};border:2px solid ${sel ? 'var(--accent)' : 'rgba(255,255,255,0.12)'};border-radius:10px;padding:14px;cursor:pointer;display:flex;flex-direction:column;gap:7px;text-align:left;`;
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-weight:900;font-size:1.05rem;color:${sel ? 'var(--accent)' : '#fff'}">🏁 ${tr.name}</span>
          <span style="font-size:11px;font-weight:800;padding:2px 7px;border-radius:4px;background:rgba(255,255,255,0.1);color:var(--mint)">${tr.badge}</span>
        </div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.4;flex:1">${tr.desc}</div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#ffe27a;border-top:1px solid rgba(255,255,255,0.08);padding-top:6px;">
          <span>Belohnung: <b>+${tr.reward} 🪙</b> (+${tr.bonus} Zeitbonus)</span>
          <span>${best ? `⏱ Best: ${best}s` : 'Noch keine Zeit'}</span>
        </div>`;
      card.addEventListener('click', (e) => { e.stopPropagation(); selectedRaceId = tr.id; renderRaces(); });
      card.addEventListener('dblclick', (e) => {
        e.stopPropagation(); selectedRaceId = tr.id;
        if (rModal) rModal.style.display = 'none';
        audio.ensure(); startRaceTrack(selectedRaceId);
      });
      rGrid.appendChild(card);
    }
  }
  const openRaces = (e) => {
    if (e) e.stopPropagation();
    renderRaces();
    if (rModal) rModal.style.display = 'flex';
  };
  const closeRaces = (e) => { if (e) e.stopPropagation(); if (rModal) rModal.style.display = 'none'; };
  $('raceMenuBtn')?.addEventListener('click', (e) => { e.stopPropagation(); eventBoards.open('Event-Tafel Much', 'rennen'); });
  $('pauseRaceBtn')?.addEventListener('click', openRaces);
  $('raceCloseBtn')?.addEventListener('click', closeRaces);
  $('raceStartBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (rModal) rModal.style.display = 'none';
    audio.ensure();
    startRaceTrack(selectedRaceId);
  });
  $('raceAbortBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    race.stop();
    showToast('Rennen abgebrochen', 'leave');
  });

  $('shopToggleBtn')?.addEventListener('click', (e) => { e.stopPropagation(); toggleShopMarkers(); });
  $('eventBoardQuickBtn')?.addEventListener('click', (e) => { e.stopPropagation(); eventBoards.open('Event-Tafel Much'); });
  $('navQuickBtn')?.addEventListener('click', (e) => { e.stopPropagation(); if (state === 'playing') openNavMap(); });
  $('spawnMenuBtn')?.addEventListener('click', (e) => { e.stopPropagation(); openExploreDialog(); });
  $('pauseSpawnBtn')?.addEventListener('click', (e) => { e.stopPropagation(); openExploreDialog(); });
  $('pauseEventsBtn')?.addEventListener('click', (e) => { e.stopPropagation(); eventBoards.open('Event-Tafel Much'); });

  // Interaktions-Prompt & Fahrzeug-Schnellwahl im HUD
  $('interactPrompt')?.addEventListener('click', (e) => { e.stopPropagation(); activePromptAction?.(); });
  document.querySelectorAll('#vehBar [data-veh]').forEach((btn) => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state === 'playing' && !shops.active) switchVehicle(btn.dataset.veh);
  }));
}

// ----------------------------------------------------------------------------
// Waffen (Waffen-Testmodus und Kampfmodi): stückweise beim Laden, hinter dem Balken. Vorher ging es erst mit dem ersten Klick los, dann hing das Spiel
// gerade nach „Gast“. Auf dem Handy gibt es zu Fuß keine Waffen, dort werden sie auch nicht gebaut. Das Waffen-Inventar baut bei Bedarf sofort
// (arsenal1.init wartet auf einen laufenden Aufbau).
// ----------------------------------------------------------------------------
async function waffenBauen(){
  if (!WAFFEN_AN || TOUCH) return;
  try {
    await arsenal1.init((f) => boot.teil('waffen', 0.8 * f));
    updateAmmo(); updateWeaponHud();
    waffenWahlLesen();
    await waffeNehmen(waffenWahl.primary);
    const vc = arsenal.vmCtx;                       // Shader der Waffe in der Hand übersetzen
    if (vc?.viewScene) await renderer.compileAsync(vc.viewScene, vc.viewCamera);
  } catch (e) { console.warn('Waffen:', e); }
  boot.teil('waffen', 1);
}

// ----------------------------------------------------------------------------
// Ladesequenz (Stufen-Balken) → Start
// ----------------------------------------------------------------------------
const LADE_MAX = 60000;
/**
 * Das Spiel hinter dem Ladebild kurz warmlaufen lassen, am Startplatz und mit den eigenen Figuren: Was dabei zum ersten Mal gebraucht wird (Schatten,
 * Waffe in der Hand), stockt später nicht mehr. Dabei stellt sich auch die Auflösung auf die Grafikkarte ein, sonst wären die ersten Sekunden zäh.
 * Fertig nach 20 flüssigen Bildern, höchstens 2,5 s.
 */
async function ersteBilder(){
  const figuren = [me.f?.g, fuss.f?.g].filter(Boolean), beginn = performance.now();
  try {
    camera.position.set(mapSpawn.x, groundAt(mapSpawn.x, mapSpawn.z) + player.height, mapSpawn.z);
    camera.rotation.set(0, mapSpawn.yaw, 0, 'YXZ'); camera.updateMatrixWorld(true);
    sonneMitfuehren(camera.position);
    for (const g of figuren) { g.position.set(camera.position.x, camera.position.y - player.height, camera.position.z); g.visible = true; g.updateMatrixWorld(true); }
    for (let gut = 0, letzte = beginn, i = 0; gut < 20 && letzte - beginn < 2500; i++) {
      if (i === 6) { warmlauf = true; resCtl.samples.length = resCtl.dts.length = 0; resCtl.lastAdjust = letzte; }      // die ersten Bilder laden noch hoch, sie zählen nicht
      mapTick?.(camera); renderFrame();
      if (i < 2 && WAFFEN_AN && !TOUCH && arsenal.ready) arsenal.render(renderer);
      const jetzt = await new Promise((r) => requestAnimationFrame(() => r(performance.now())));
      gut = jetzt - letzte < 40 && jetzt - beginn > 900 ? gut + 1 : 0; letzte = jetzt;
    }
  } catch (err) { console.warn('Erste Bilder:', err); }
  warmlauf = false;
  for (const g of figuren) g.visible = false;
}
async function bootUp(){
  try {
    audio.ensure();
    boot.neu(['programm', 'karte', 'rest', 'grafik', ...(WAFFEN_AN && !TOUCH ? ['waffen'] : [])], 0.08);      // die ersten 8 %: Programmteile (index.html)
    const startCfg = MAP_CONFIGS.find((m) => m.id === currentMapId);
    if (!startCfg || startCfg.comingSoon || profile.level < (startCfg.minLevel || 1)) {
      currentMapId = 'much';
      localStorage.setItem('rod.map', 'much');
    }
    loadMap(currentMapId);                              // läuft im Hintergrund, weltDa meldet, wann sie steht
    boot.teil('programm', 0.3);
    const gltfLoader = new GLTFLoader();
    for (const c of CHAR_IDS) try {
      flyerTemplates[c] = await loadFlyerTemplate(gltfLoader, { minigun: MINIGUN_AN, url: CHARACTERS[c].glb });
      console.log('✅ Mitflieger (' + CHARACTERS[c].name + ' auf dem Besen) geladen');
    } catch (e) {
      console.warn('Mitflieger-Modell ' + c + ' nicht ladbar – Ersatzfigur:', e);
    }
    if (KAMPF_SICHTBAR) try {                         // Soldaten-Gegner und Deathmatch-Gegner (Soldier.glb)
      const gltf = await gltfLoader.loadAsync('assets/models/soldier/Soldier.glb');
      gltf.scene.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          o.frustumCulled = false;
          o.userData.sharedGeo = true;
        }
      });
      soldierTemplate = {
        scene: gltf.scene,
        animations: gltf.animations || []
      };
      console.log('✅ 3D-Shooter Soldier model geladen:', gltf.animations.map(a => a.name));
    } catch (e) {
      console.warn('Soldier model fallback:', e);
    }

    boot.teil('programm', 0.7);
    selfFlyer();                                        // eigene Figur auf dem Besen und zu Fuß schon anlegen: sie werden mit vorgewärmt
    if (!TOUCH) fussVorlage(() => fussFigur());
    if (KAMPF_SICHTBAR) try {
      zombieTemplate = await loadZombieTemplate();
      console.log('✅ Zombie-Modell geladen:', [...zombieTemplate.clips.keys()].join(', '), `(${zombieTemplate.skins.length} Hautvarianten)`);
    } catch (e) {
      console.warn('Zombie-Modell nicht gefunden – Ersatz-Zombies. Anleitung: README, Abschnitt „Zombie-Modell“.', e.message);
    }


    setupArmoryUI();
    setupMapUI();
    setupGarageAndRaceUI();
    syncProfileUi();
    boot.teil('programm', 1);
    // Jetzt erst auf alles andere warten. Dauert es sehr lange, kommt das Menü schon vorher, der Balken läuft darin weiter
    await Promise.race([Promise.all([weltDa.then(() => auth.signedIn && zimmer.vorladen()), waffenBauen()]), warte(LADE_MAX)]);
    if (weltFertig) await ersteBilder();
  } catch (err) {
    console.error('Bootup error:', err);
  } finally {
    boot.standbild();
    updateHealth(); updateAmmo(); updateScore(); updateWeaponHud(); updateGrenadeHud();
    updateStanceHud();
    ui.stanceWrap?.addEventListener('click', () => {
      if (stance === 'stand') setStance('crouch');
      else if (stance === 'crouch') setStance('prone');
      else setStance('stand');
    });
    syncMusicUi();
    setGameMode(gameMode);
    setupGameModeAndMusicListeners();
    startWave();
    state='ready'; setOverlay();

    requestAnimationFrame(frame);
  }
}
bootUp();

// ============================================================================
// Mehrspieler (Colyseus) — behält die Netzwerkfähigkeit aus dem 3d-shooter.
// Derselbe ArenaRoom-Server (server/), 1-gegen-1-Deathmatch, Port 2567.
// ============================================================================
const net = new Net();
let mpActive=false, mpFrozen=false, mpSpawned=false, frags=0, lastMoveSent=0, lastMyHp=100;
const MP_HIT_DMG=50, MP_MOVE_MS=50;
const remoteAvatars = new Map();   // id -> {g, hitbox}
const remoteHitboxes = [];         // Raycast-Ziele fürs Schießen

function makeAvatar(){
  const g = new THREE.Group();
  let mixer = null, idleAction = null, walkAction = null;
  const ownMats = [];

  if (soldierTemplate) {
    const inst = cloneSkinned(soldierTemplate.scene);
    inst.scale.setScalar(1.3);
    inst.rotation.y = Math.PI;
    g.add(inst);

    if (soldierTemplate.animations && soldierTemplate.animations.length > 0) {
      mixer = new THREE.AnimationMixer(inst);
      const idleClip = THREE.AnimationClip.findByName(soldierTemplate.animations, 'Idle');
      const walkClip = THREE.AnimationClip.findByName(soldierTemplate.animations, 'Walk');
      const runClip  = THREE.AnimationClip.findByName(soldierTemplate.animations, 'Run');
      if (idleClip) idleAction = mixer.clipAction(idleClip);
      if (runClip || walkClip) walkAction = mixer.clipAction(runClip || walkClip);
      if (idleAction) idleAction.play();
    }

    inst.traverse(obj => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.raycast = () => {};
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      obj.material = mats.map(m => {
        const cloned = m.clone();
        ownMats.push(cloned);
        if (cloned.isMeshStandardMaterial) {
          cloned.color.lerp(new THREE.Color('#3880ff'), 0.52);
          if (obj.name.toLowerCase().includes('visor')) {
            cloned.color.set('#00e5ff');
            cloned.emissive.set('#00e5ff');
            cloned.emissiveIntensity = 0.95;
          }
        }
        return cloned;
      });
      if (Array.isArray(obj.material) && obj.material.length === 1) obj.material = obj.material[0];
    });
  } else {
    const m = new THREE.MeshStandardMaterial({ color:'#4a6ea8', roughness:.6, metalness:.12, emissive:'#22304a', emissiveIntensity:.4 });
    const torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.35,0.7,4,10), m); torso.position.y=1.05; torso.castShadow=true; g.add(torso);
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.28,14,12), m); head.position.y=1.75; head.castShadow=true; g.add(head);
  }

  const hitbox = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.42, 1.6, 4, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitbox.position.y = 1.05;
  hitbox.userData.enemyRef = g;
  g.add(hitbox);

  if (typeof blobTex !== 'undefined' && blobTex) {
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    blob.raycast = () => {};
    g.add(blob);
  }

  scene.add(g);
  return { g, hitbox, mixer, idleAction, walkAction, current: 'idle', ownMats };
}
/** Mitflieger im Erkundungsflug: Soldat auf dem Besen mit Animationen und Schild (src/flyer.js). */
// Farbton je Mitflieger: gleiche Figur zweimal sieht etwas anders aus (fester Ton aus der Sitzungs-Kennung)
const TINTS = [[1, 1, 1], [1, 0.72, 0.78], [0.72, 0.86, 1], [0.78, 1, 0.72], [1, 0.92, 0.6]];
function tintOf(id){ let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return TINTS[Math.abs(h) % TINTS.length]; }
function makeFlyerAvatar(char, id){
  const f = createFlyer(tmplOf(char), char);
  const ownMats = f.ownMats.slice();
  const tint = tintOf(id);
  const farbton = tint !== TINTS[0] ? new THREE.Color(tint[0], tint[1], tint[2]) : null;   // auch für die Figur zu Fuß
  if (tint !== TINTS[0]) f.model.traverse((o) => {       // eigene Materialkopien, damit die Vorlage unverändert bleibt
    if (!o.isMesh || o.name === 'Schild') return;
    const src = o.material, list = Array.isArray(src) ? src : [src];
    const cl = list.map((m) => { const c = m.clone(); if (c.color) c.color.multiply(new THREE.Color(tint[0], tint[1], tint[2])); ownMats.push(c); return c; });
    o.material = Array.isArray(src) ? cl : cl[0];
  });
  scene.add(f.g);
  return { g: f.g, hitbox: new THREE.Object3D(), flyer: f, char: f.char, head: f.head, mixer: null, ownMats, tint: farbton };   // hitbox nur der Form halber
}
function clearRemotes(){
  for(const [,a] of remoteAvatars) {
    if (a.mixer) a.mixer.stopAllAction();
    scene.remove(a.g); mitfahrer.weg(a);
    for (const m of (a.ownMats || [])) m.dispose();
  }
  remoteAvatars.clear();
  remoteHitboxes.length = 0;
}

function syncRemote(dt){
  const players = net.players; if(!players) return;
  players.forEach((p, id)=>{
    if(id===net.sessionId) return;
    let a = remoteAvatars.get(id);
    const pc = charId(p.char);
    if (a && a.flyer && a.char !== pc) {                   // Figur gewechselt: altes Modell entfernen, unten neu bauen
      scene.remove(a.g); mitfahrer.weg(a); for (const m of (a.ownMats || [])) m.dispose();
      const i = remoteHitboxes.indexOf(a.hitbox); if (i >= 0) remoteHitboxes.splice(i, 1);
      remoteAvatars.delete(id); a = null;
    }
    const team = exploreTeam || dmActive;                  // Erkundungsflug und Deathmatch: Besen-Figur (zu Fuß der Soldat)
    if(!a){ a = team && tmplOf(pc) ? makeFlyerAvatar(pc, id) : makeAvatar();
      if (dmActive && a.flyer) { a.dmBox = dmTrefferKasten(); a.hitbox = a.dmBox; a.g.add(a.dmBox); }
      a.hitbox.userData.remoteId=id;
      a.g.position.set(p.x, team ? p.y - (a.flyer ? a.head : 1.6) : 0, p.z); remoteAvatars.set(id,a); remoteHitboxes.push(a.hitbox);
      if (team) decorateFlyer(a); }
    const prevX = a.g.position.x, prevZ = a.g.position.z;
    const k = Math.min(1, dt*12);                          // sanftes Nachziehen der Netz-Position
    a.g.position.x += (p.x - a.g.position.x)*k;
    a.g.position.z += (p.z - a.g.position.z)*k;
    a.g.position.y = team ? a.g.position.y + (p.y - (a.flyer ? a.head : 1.6) - a.g.position.y) * k   // Flug: echte Höhe (auch unter 0)
      : dmActive ? p.y - STAND_HEIGHT : Math.max(0, p.y - 1.6);   // Server-y ist Augenhöhe; Avatar steht am Boden (Deathmatch: echtes Gelände, auch unter 0)
    if (a.flyer) {                                         // Besen-Flieger: Drehung, Animationen, Schild, Minigun (flyer.js)
      a.flyer.update(dt, p);
      if (a.flyer.firing) { a.mgT = (a.mgT || 0) - dt; if (a.mgT <= 0) { a.mgT += 1 / 12; remoteMgShot(a, p); } } else a.mgT = 0;
      fussBeiMitspieler(a, p, dt);                         // zu Fuß: laufender Soldat statt Besen
      mitfahrer.zeige(a, p, dt);                           // Motorrad, Auto, Rad, Schlitten, Hoverbike statt Besen
      if (exploreTeam) mitschuss.folge(a, p, dt);          // seine Schüsse (im Deathmatch kommen sie als 'shot')
      if (a.dmBox) {                                       // Deathmatch: Trefferkasten passend zur Haltung, Getroffene weg
        a.g.visible = !p.dead;
        dmKastenStellen(a, p);
        dmTarnung(a, p.perk === 'tarn');
      }
      return;
    }
    a.g.rotation.y = p.ry;
    a.g.visible = !p.dead;

    if (a.mixer) {
      a.mixer.update(dt);
      const moved = !exploreTeam && Math.hypot(a.g.position.x - prevX, a.g.position.z - prevZ) > 0.005;
      if (moved && a.current !== 'walk') {
        a.idleAction?.fadeOut(0.2);
        a.walkAction?.reset().fadeIn(0.2).play();
        a.current = 'walk';
      } else if (!moved && a.current !== 'idle') {
        a.walkAction?.fadeOut(0.2);
        a.idleAction?.reset().fadeIn(0.2).play();
        a.current = 'idle';
      }
    }
  });
  for(const [id,a] of remoteAvatars){
    if(!players.get(id)){
      if (a.mixer) a.mixer.stopAllAction();
      scene.remove(a.g); mitfahrer.weg(a);
      for (const m of (a.ownMats || [])) m.dispose();
      const i=remoteHitboxes.indexOf(a.hitbox);
      if(i>=0) remoteHitboxes.splice(i,1);
      remoteAvatars.delete(id);
    }
  }
}
/** Mitflieger im Erkundungsflug: Namensschild, das durch Wände sichtbar bleibt (der Besen steckt im Modell, flyer.js). */
function decorateFlyer(a){
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true });
  const tag = new THREE.Sprite(mat); tag.scale.set(0.3, 0.056, 1); tag.position.y = a.flyer ? a.head + 0.75 : 2.7; tag.renderOrder = 999;
  a.g.add(tag);
  a.ownMats.push(mat);
  a.tag = { c, tex, last: '' };
}
function drawTag(a, text){
  if (!a.tag || a.tag.last === text) return;
  const { c, tex } = a.tag, g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.font = '700 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(c.width - 8, g.measureText(text).width + 40);
  g.fillStyle = 'rgba(8,14,20,0.72)'; g.beginPath(); g.roundRect?.((c.width - w) / 2, 8, w, 80, 40); g.fill();
  g.fillStyle = '#ffe7a0'; g.fillText(text, c.width / 2, 50, c.width - 30);
  tex.needsUpdate = true; a.tag.last = text;
}
let exLastSend = 0, exTagT = 0;
/** Zu Fuß unterwegs (nicht auf dem Besen, nicht im Fahrzeug, nicht im Auto)? */
const exZuFuss = () => !broom.active && !vehicles.active && !cars.driving;
/** Was die eigene Figur bei den anderen zeigen soll (Erkundungsflug und Deathmatch). */
function figurDaten(){
  return {
    anim: broom.moving ? broom.anim : (fly.fidget || broom.anim), lean: Math.round(broom.lean * 20) / 20,
    sh: fly.shOn, she: Math.round(fly.shE * 100) / 100,
    mg: MINIGUN_AN && fly.mgFire && broom.active, pt: Math.round(pitch * 100) / 100,
    // zu Fuß: die anderen sehen den laufenden Soldaten (fussBeiMitspieler), mit Haltung, Tempo und Waffe
    fuss: exZuFuss(), gang: exZuFuss() ? haltungAus(fuss.st) : '', gs: Math.round((fuss.st.speed || 0) * 10) / 10,
    wf: exZuFuss() && zuFussWaffe() ? (arsenal.currentWeapon?.id || '') : '', sn: schussNr,
    fz: hoverFlug.active ? 'hover' : vehicles.active || '' };                 // Fahrzeug (mitfahrer.js)
}
/** Erkundungsflug im Team: eigene Lage senden, Mitflieger nachziehen, Namensschilder mit Abstand. */
function exploreNetUpdate(dt){
  const now = performance.now();
  if (now - exLastSend >= MP_MOVE_MS) {
    exLastSend = now;
    const fahrt = vehicles.active ? vehicles : null;          // Fahrzeug am Boden: seine Stelle, nicht die der Kamera dahinter
    const p = cars.driving ? cars.seat(_seatV) : fahrt ? _seatV.copy(fahrt.position).setY(fahrt.position.y + CHARACTERS.soldat.head) : camera.position;   // im Auto: Fahrerplatz
    net.sendMove(p.x, p.y, p.z, cars.driving ? cars.heading + Math.PI : fahrt ? fahrt.heading : yaw, false, figurDaten());
  }
  syncRemote(dt);
  for (const a of remoteAvatars.values()) {                   // Fahrt der Mitflieger (für den Begleitflug des Autopiloten)
    if (!a.vel) { a.vel = new THREE.Vector3(); a.prevP = a.g.position.clone(); continue; }
    _apTv.subVectors(a.g.position, a.prevP).divideScalar(Math.max(dt, 1e-3));
    a.vel.lerp(_apTv, 1 - Math.exp(-5 * dt)); a.prevP.copy(a.g.position);
  }
  exTagT -= dt;
  if (exTagT <= 0) {
    exTagT = 0.4;
    for (const [id, a] of remoteAvatars) {
      const p = net.getPlayer(id); if (!p) continue;
      const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z, p.y - camera.position.y);
      drawTag(a, `${p.name} · ${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'}`);
    }
  }
}

// ---------- Google-Anmeldung für die Bestenliste (src/auth.js) ----------
/**
 * Anmelde-Baustein in box: angemeldet → Hinweis + Abmelden; sonst ein eigener Knopf. Erst sein Klick lädt Googles
 * Skript und zeigt dessen Knopf (zwei Klicks, vorher kein Kontakt zu Google). onDone nach erfolgreicher Anmeldung.
 */
function loginBox(box, { note, okText, onDone } = {}){
  box.replaceChildren();
  if (auth.signedIn) {
    const ok = document.createElement('div'); ok.className = 'ok'; ok.textContent = okText || '✓ Mit Google angemeldet';
    const out = document.createElement('a'); out.textContent = 'Abmelden';
    out.addEventListener('click', (e) => { e.stopPropagation(); auth.signOut(); loginBox(box, { note, okText, onDone }); });
    box.append(ok, out);
    return;
  }
  const info = document.createElement('div'); info.textContent = note || 'Für die Bestenliste mit Google anmelden (freiwillig). In der Liste steht nur dein Spielname.';
  const btn = document.createElement('button'); btn.className = 'btn'; btn.type = 'button'; btn.textContent = '🔐 Mit Google anmelden';
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const slot = document.createElement('div');
    const hint = document.createElement('div'); hint.textContent = 'Jetzt auf den Google-Knopf tippen:';
    box.replaceChildren(hint, slot);
    auth.button(slot, () => { loginBox(box, { note, okText, onDone }); onDone?.(); });
  });
  const priv = document.createElement('a'); priv.textContent = 'Datenschutz'; priv.href = './datenschutz.html'; priv.target = '_blank'; priv.rel = 'noopener';
  priv.addEventListener('click', (e) => e.stopPropagation());
  box.append(info, btn, priv);
}

// ---------- Erlebe den Ort: Name, Wohnort-Spawnpunkt auf Much-Karte, nahtloses Online-Treffen ----------
const SPAWN_MAP_RECT = { minX: -1090, maxX: 1910, minZ: -611, maxZ: 1076 };   // ganze Karte; das Luftbild foto_weit.jpg deckt SPAWN_BILD ab
const SPAWN_BILD = { minX: -1216, maxX: 2048, minZ: -768, maxZ: 1216 };
const SPAWN_LANDMARKS = [                  // Name, x, z, ab diesem Zoom beschriftet
  ['Norma', -526, 97, 3], ['Penny', -458, 75, 3], ['Schulstr.', 72, 149, 2],
  ['Rathaus', 2, -98, 1], ['Hauptstr.', 245, -44, 2], ['Kirchplatz', 368, -60, 1],
  ['Fatima', 366, -469, 1], ['Schmerbach', -50, -455, 1], ['REWE/Aldi', 610, 95, 1],
  ['Gippenstein', -600, -300, 1], ['Krahm', -500, 150, 1], ['Hohr', -950, 430, 1], ['Eltersbach', -560, 400, 1], ['Dörrenbitze', -370, 590, 1],
  ['Klosterberg', 240, 350, 1], ['Reichenstein', 50, 690, 1], ['Loßkittel', 200, 930, 1], ['Bernsauelerberg', 770, 390, 1], ['Bockemsweg', 880, 120, 2],
  ['Freibad', 790, 215, 2], ['Sportplatz', 1010, -270, 1], ['Niederwahn', 1300, -620, 1], ['Berghausen', 1420, 130, 1], ['Hotel FIT', 1440, 440, 1],
];
const SPAWN_ZOOM_MAX = 12;
const spawnView = { x: 410, z: 232, f: 1 };   // Kartenmitte und Zoom (1 = ganze Karte)
/** Gezeigter Ausschnitt; hält die Mitte so, dass er nicht über den Kartenrand hinausragt. */
function spawnRect() {
  const R = SPAWN_MAP_RECT, w = (R.maxX - R.minX) / spawnView.f, h = (R.maxZ - R.minZ) / spawnView.f;
  spawnView.x = THREE.MathUtils.clamp(spawnView.x, R.minX + w / 2, R.maxX - w / 2);
  spawnView.z = THREE.MathUtils.clamp(spawnView.z, R.minZ + h / 2, R.maxZ - h / 2);
  return { minX: spawnView.x - w / 2, maxX: spawnView.x + w / 2, minZ: spawnView.z - h / 2, maxZ: spawnView.z + h / 2 };
}
/** Um den Faktor k zoomen; Punkt (x, z) bleibt an der Stelle (fx, fy) des Bilds stehen (0…1). */
function spawnZoom(k, x, z, fx = 0.5, fy = 0.5) {
  const R = SPAWN_MAP_RECT;
  spawnView.f = THREE.MathUtils.clamp(spawnView.f * k, 1, SPAWN_ZOOM_MAX);
  spawnView.x = x - (fx - 0.5) * (R.maxX - R.minX) / spawnView.f;
  spawnView.z = z - (fy - 0.5) * (R.maxZ - R.minZ) / spawnView.f;
  drawSpawnPickerMap();
}
/** Name der nächsten Straße (höchstens 60 m entfernt) oder '' */
function strasseBei(x, z) {
  let best = 60, name = '';
  if (currentMapId !== 'much') return name;   // im Kistenfeld usw. sind die Straßen von Much nicht geladen
  for (const r of trackData?.roads || []) {
    if (!r.name) continue;
    for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const ax = r.pts[i], az = r.pts[i + 1], dx = r.pts[i + 2] - ax, dz = r.pts[i + 3] - az;
      const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d < best) { best = d; name = r.name; }
    }
  }
  return name;
}
let spawnBgImg = null;
function loadSpawnBg() {
  if (spawnBgImg) return spawnBgImg;
  const img = new Image();
  img.onload = () => drawSpawnPickerMap();
  img.src = './assets/nrw/much/foto_weit.jpg?v=5';
  spawnBgImg = img;
  return img;
}
function drawSpawnPickerMap() {
  const cv = $('spawnMapCanvas');
  if (!cv) return;
  const g = cv.getContext('2d'), W = cv.width / 2, H = cv.height / 2;      // doppelt so fein wie angezeigt
  g.setTransform(2, 0, 0, 2, 0, 0);
  const { minX, maxX, minZ, maxZ } = spawnRect();
  const rw = maxX - minX, rh = maxZ - minZ;
  const toX = (x) => ((x - minX) / rw) * W;
  const toY = (z) => ((z - minZ) / rh) * H;
  g.fillStyle = '#0c141d';
  g.fillRect(0, 0, W, H);
  const img = loadSpawnBg();
  if (img.complete && img.naturalWidth) {
    const mx = img.naturalWidth / (SPAWN_BILD.maxX - SPAWN_BILD.minX), my = img.naturalHeight / (SPAWN_BILD.maxZ - SPAWN_BILD.minZ);
    const sx = (minX - SPAWN_BILD.minX) * mx, sy = (minZ - SPAWN_BILD.minZ) * my, sw = rw * mx, sh = rh * my;
    g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    g.fillStyle = 'rgba(6,12,18,0.22)';
    g.fillRect(0, 0, W, H);
  }
  g.strokeStyle = 'rgba(255,210,74,0.8)';
  g.lineWidth = 2;
  g.strokeRect(2, 2, W - 4, H - 4);
  g.font = '700 10.5px system-ui, sans-serif';
  g.textAlign = 'center';
  for (const [label, lx, lz, ab] of SPAWN_LANDMARKS) {
    const px = toX(lx), py = toY(lz);
    if (spawnView.f < ab || px < 0 || px > W || py < 0 || py > H) continue;
    g.fillStyle = 'rgba(8,14,20,0.82)';
    g.beginPath(); g.arc(px, py, 3.5, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(5,10,16,0.92)'; g.strokeText(label, px, py - 6);
    g.fillStyle = '#bfe9ff'; g.fillText(label, px, py - 6);
  }
  const sp = profile.spawnPoint;
  const lblEl = $('spawnChosenLabel');
  if (sp) {
    const sxp = toX(sp.x), syp = toY(sp.z);
    g.fillStyle = '#ff4b3a'; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(sxp, syp, 7, 0, Math.PI * 2); g.fill(); g.stroke();
    g.font = '14px system-ui'; g.fillText('🏠', sxp, syp - 11);
    if (lblEl) lblEl.textContent = `🏠 Startpunkt gewählt: ${sp.label} (${Math.round(sp.x)}, ${Math.round(sp.z)})`;
  } else if (lblEl) {
    lblEl.textContent = '📍 Mit dem Mausrad oder ＋ näher heran, dann auf dein Haus klicken';
  }
}

function openExploreDialog(){
  $('exName').value = localStorage.getItem('rod.name') || '';
  $('exMsg').textContent = '';
  paintCharTiles();
  loginBox($('exLogin'), { okText: '✓ Mit Google angemeldet – dein Ergebnis kommt in die Bestenliste' });
  $('exJoinBtn').textContent = (state === 'ready' || zimmer.active || dmActive) ? '✓ Fertig' : '▶ In Much starten';   // Startmenü, Zimmer, Kistenfeld: nur merken
  $('exploreDialog').style.display = 'flex';
  drawSpawnPickerMap();
  if (!TOUCH) setTimeout(() => $('exName').focus(), 30);
}
/** Losfliegen in Much. start: 'broom' (Vorgabe), 'foot' (Tür im Zimmer) oder ein eigenes Fahrzeug (Garage). */
function beginExplore({ start = 'broom' } = {}){
  const name = (($('exName')?.value || '').trim() || localStorage.getItem('rod.name') || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  if (!name) { openExploreDialog(); $('exMsg').textContent = 'Bitte gib zuerst einen Namen ein.'; $('exName').focus(); return; }
  if (!profile.spawnPoint) profile.setSpawnPoint(DEFAULT_SPAWN);   // ohne eigene Wahl: Vorgabe, nie nachfragen
  localStorage.setItem('rod.name', name);
  presence.setName(name);
  audio.ensure();
  if (TOUCH) touch.enable();
  $('exploreDialog').style.display = 'none';
  applyProfileSpawnToWorld();
  resetRun();
  explore.setup(currentMapId, getMapBounds(), trackData?.roads || [], null); // keine automatischen Tore/Säulen!
  setCamView(false);                        // immer in der Ich-Ansicht starten (Taste O schaltet um)
  if (start !== 'foot') switchVehicle(start !== 'broom' && profile.ownsVehicle(start) ? start : 'broom');   // Taste B oder 0 steigt ab
  document.body.classList.add('explore', 'cockpit-on');
  if ($('broomHelp')) $('broomHelp').textContent = BROOM_HELP_EXPLORE;
  lock();
  // Nahtlos im Hintergrund verbinden: allein = allein, sobald Freunde da sind sieht man sich automatisch
  exploreTeam = true;
  net.connect(net.defaultUrl(), name, 'explore', { map: currentMapId, char: selChar })
    .then(() => {
      if (!exploreTeam) { net.disconnect(); return; }
      exLastSend = 0;
      chat.start();                                        // Chat im Team: Verlauf holen, mit Anmeldung auch schreiben
      const n = net.players ? net.players.size : 1;
      if (n > 1) { showToast(`👥 ${n} Leute in Much City aktiv!`); chat.hint(); }
    })
    .catch(() => { exploreTeam = false; });
}
/** Rundflug beenden (alle Stationen gefunden oder über Pause). */
function finishExplore(){
  if (gameMode !== 'explore' || !explore.active) return;
  const r = explore.activeRoute;
  const xpGain = r?.xp || 160;
  const bonusCoins = 120;
  profile.addCoins(bonusCoins);
  const xpRes = profile.addXp(xpGain);
  explore.stop();
  showBanner(`🏁 RUNDFLUG FERTIG! +${bonusCoins} 🪙 · +${xpGain} XP`);
  if (xpRes?.leveledUp) showToast(`🎉 LEVEL UP! Du bist jetzt Level ${xpRes.level}!`);
  syncProfileUi();
}
explore.onFound = (p) => {
  const c = p.coins || 50;
  profile.addCoins(c);
  profile.addXp(25);
  profile.bumpStat('gatesPassed', 1);
  showPop(`+${c} 🪙`, true);
  if (exploreTeam && net.connected) net.sendFound(p.id);
};
explore.onComplete = () => { if (state === 'playing' || state === 'paused') finishExplore(); };
// Figurwahl im Dialog: Kacheln, Auswahl in localStorage (rod.char)
function paintCharTiles(){ document.querySelectorAll('#exChars .char-tile').forEach((b) => b.classList.toggle('sel', b.dataset.char === selChar)); }
document.querySelectorAll('#exChars .char-tile').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation(); selChar = charId(b.dataset.char); localStorage.setItem('rod.char', selChar); paintCharTiles();
}));
// Startpunkt-Karte: Klick setzt den Punkt, Ziehen verschiebt, Mausrad und ＋/− zoomen
let startWahl = null;                         // in diesem Besuch gewählt: gilt auch, wenn danach als Gast oder mit Konto (eigenes Profil) gespielt wird
function setzeStartpunkt(sp){ profile.setSpawnPoint(sp); startWahl = profile.spawnPoint; }
{
  const cv = $('spawnMapCanvas');
  /** Zeiger → Stelle im Bild (0…1) und Ort im Spiel */
  const ort = (e) => {
    const r = cv.getBoundingClientRect(), R = spawnRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    return { fx, fy, x: R.minX + fx * (R.maxX - R.minX), z: R.minZ + fy * (R.maxZ - R.minZ) };
  };
  let zug = null;                             // beginnt beim Drücken: Ort unter dem Zeiger, bewegt?
  cv?.addEventListener('pointerdown', (e) => { zug = { ...ort(e), sx: e.clientX, sy: e.clientY, bewegt: false }; cv.setPointerCapture?.(e.pointerId); });
  cv?.addEventListener('pointermove', (e) => {
    if (!zug || !e.buttons) return;
    if (Math.hypot(e.clientX - zug.sx, e.clientY - zug.sy) > 6) zug.bewegt = true;
    if (!zug.bewegt || spawnView.f <= 1) return;
    const o = ort(e);
    spawnView.x += zug.x - o.x; spawnView.z += zug.z - o.z;
    drawSpawnPickerMap();
  });
  cv?.addEventListener('pointercancel', () => { zug = null; });
  cv?.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); const o = ort(e); spawnZoom(Math.exp(-e.deltaY * 0.0016), o.x, o.z, o.fx, o.fy); }, { passive: false });
  cv?.addEventListener('click', (e) => {
    e.stopPropagation();
    const gezogen = zug?.bewegt; zug = null;
    if (gezogen) return;
    const { x, z } = ort(e);
    let label = '', bestD = 40;
    for (const [name, lx, lz] of SPAWN_LANDMARKS) {
      const d = Math.hypot(x - lx, z - lz);
      if (d < bestD) { bestD = d; label = `Bei ${name}`; }
    }
    setzeStartpunkt({ x, z, yaw: Math.PI, label: label || strasseBei(x, z) || 'Wohnung in Much' });
    $('exMsg').textContent = '';
    drawSpawnPickerMap();
  });
  for (const [id, k] of [['spawnZoomRein', 2], ['spawnZoomRaus', 0.5]]) $(id)?.addEventListener('click', (e) => {
    e.stopPropagation();
    const sp = profile.spawnPoint;            // näher heran: auf den gewählten Punkt zu, sonst auf die Mitte
    if (k > 1 && sp) spawnZoom(k, sp.x, sp.z); else spawnZoom(k, spawnView.x, spawnView.z);
  });
}
document.querySelectorAll('[data-sp]').forEach((btn) => btn.addEventListener('click', (e) => {
  e.stopPropagation();
  const [sx, sz, lbl] = btn.dataset.sp.split(',');
  setzeStartpunkt({ x: Number(sx), z: Number(sz), yaw: Math.PI, label: lbl });
  spawnView.x = Number(sx); spawnView.z = Number(sz);
  $('exMsg').textContent = '';
  drawSpawnPickerMap();
}));
/** Knopf im Wohnort-Fenster: im Spiel neu am Startpunkt beginnen; im Startmenü und im Zimmer nur Name und Startpunkt übernehmen. */
function exJoin(){
  if (state !== 'ready' && !zimmer.active && !dmActive) { beginExplore(); return; }
  const name = cleanName($('exName').value);
  if (name) { localStorage.setItem('rod.name', name); $('smName').value = name; }
  $('exploreDialog').style.display = 'none';
}
$('exJoinBtn')?.addEventListener('click', (e) => { e.stopPropagation(); exJoin(); });
$('exBackBtn')?.addEventListener('click', (e) => { e.stopPropagation(); $('exploreDialog').style.display = 'none'; });
$('exName')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); exJoin(); } });

// ---------- Startmenü: SPIELEN · BESTENLISTE · OPTIONEN · IMPRESSUM ----------
function cleanName(v){ return String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16); }
/** Seite im Startmenü: 'main' (die vier Knöpfe) oder 'play' (Name, dann anmelden oder als Gast spielen). */
function showStartView(v){
  $('smMain').hidden = v !== 'main';
  $('smPlay').hidden = v !== 'play';
  if (v !== 'play') return;
  if (!$('smName').value) $('smName').value = localStorage.getItem('rod.name') || '';
  $('smMsg').textContent = '';
  paintPlayAccount();
  if (!TOUCH && !$('smName').value) setTimeout(() => $('smName').focus(), 30);
}
/** Linkes Feld auf „Spielen“: ohne Anmeldung der Knopf zu Google, angemeldet „Los geht’s“. */
function paintPlayAccount(){
  const box = $('smAcct');
  const note = document.createElement('div'); note.className = 'sm-note';
  if (auth.signedIn) {
    const ok = document.createElement('div'); ok.className = 'sm-ok'; ok.textContent = '✓ Mit Google angemeldet';
    // Much erkunden und Rennen beginnen beide im eigenen Zimmer; bei Rennen geht gleich das Brett mit den Strecken auf
    const go = document.createElement('button'); go.type = 'button'; go.className = 'btn primary'; go.textContent = '🏘️ Much erkunden';
    go.addEventListener('click', (e) => { e.stopPropagation(); playAs('konto'); });
    const rennen = document.createElement('button'); rennen.type = 'button'; rennen.className = 'btn'; rennen.textContent = '🏁 Rennen';
    rennen.addEventListener('click', (e) => { e.stopPropagation(); playAs('konto', 'rennen'); });
    note.textContent = 'Dein Fortschritt wird gespeichert.';
    // Deathmatch gleich nach dem Anmelden (Kistenfeld, startDeathmatch). Hinweis "ab 16" steht ohne Klick daneben.
    const dm = document.createElement('button'); dm.type = 'button'; dm.className = 'btn'; dm.textContent = '⚔️ Deathmatch';
    dm.addEventListener('click', (e) => { e.stopPropagation(); playAs('konto', 'deathmatch'); });
    const dmNote = document.createElement('div'); dmNote.className = 'sm-note';
    dmNote.textContent = TOUCH ? 'Ab 16 · Deathmatch gibt es bisher nur am PC.' : 'Ab 16 Jahren · Gewalt · Online mit Fremden (Einstufung durch Anbieter)';
    if (TOUCH) dm.disabled = true;
    const out = document.createElement('a'); out.textContent = 'Abmelden';
    out.addEventListener('click', (e) => { e.stopPropagation(); auth.signOut(); paintPlayAccount(); });
    box.replaceChildren(ok, go, rennen, note, dm, dmNote, out);
    return;
  }
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn primary'; btn.textContent = '🔐 Anmelden';
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const hint = document.createElement('div'); hint.className = 'sm-note'; hint.textContent = 'Jetzt auf den Google-Knopf tippen:';
    const slot = document.createElement('div');
    box.replaceChildren(hint, slot);
    auth.button(slot, () => paintPlayAccount());
  });
  note.textContent = 'Mit Google – dein Fortschritt wird gespeichert.';
  const priv = document.createElement('a'); priv.textContent = 'Datenschutz'; priv.href = './datenschutz.html'; priv.target = '_blank'; priv.rel = 'noopener';
  priv.addEventListener('click', (e) => e.stopPropagation());
  box.replaceChildren(btn, note, priv);
}
auth.onChange(() => { if (!$('smPlay').hidden) paintPlayAccount(); });
/** Angemeldet (nur dann gibt es ein eigenes Zimmer): Zimmer im Hintergrund laden, beim Betreten ist es sofort da. */
function zimmerVorladen(){ if (auth.signedIn) zimmer.vorladen(); }
auth.onChange((an) => { if (an) setTimeout(zimmerVorladen, 300); });
/** Spielstand des Google-Kontos vom Spielserver holen (src/spielstand.js). Liegt dort noch nichts, wird der Stand
 *  aus diesem Browser übernommen, sofern er keinem anderen Konto gehört (rod.profile.owner). Server nicht
 *  erreichbar: Stand aus dem Browser, gespeichert wird dann nur dort. false: Google-Anmeldung abgelaufen. */
async function kontoLaden(){
  $('smMsg').textContent = '☁️ Spielstand wird geladen …';
  try {
    const { uid, data } = await spielstand.anmelden(auth.token);
    const owner = localStorage.getItem('rod.profile.owner');
    if (data) profile.setAccount(data);
    else if (!owner || owner === uid) profile.setGuest(false);
    else profile.setAccount({});                         // Browser-Stand gehört einem anderen Konto: frisch anfangen
    localStorage.setItem('rod.profile.owner', uid);
    spielstand.starten(profile, !!data);
    $('smMsg').textContent = '';
    return true;
  } catch (err) {
    if (err.status === 401) {
      auth.signOut();
      $('smMsg').textContent = 'Die Anmeldung ist abgelaufen – bitte noch einmal mit Google anmelden.';
      return false;
    }
    console.warn('[Spielstand]', err);
    profile.setGuest(false);
    $('smMsg').textContent = '';
    setTimeout(() => showToast('☁️ Spielstand gerade nicht erreichbar – gespeichert wird vorerst nur in diesem Browser'), 1500);
    return true;
  }
}
let playLaedt = false;
/** Losfliegen als 'konto' (gespeichertes Profil) oder 'gast' (frisches Profil, das nicht gespeichert wird).
 *  ziel 'deathmatch': statt ins Zimmer gleich ins Deathmatch. ziel 'rennen': ins Zimmer, das Brett zeigt die Strecken. */
async function playAs(mode, ziel){
  if (playLaedt) return;
  const name = cleanName($('smName').value);
  if (!name) { $('smMsg').textContent = 'Bitte gib zuerst einen Namen ein.'; $('smName').focus(); return; }
  localStorage.setItem('rod.name', name);
  $('smName').value = name;
  $('exName').value = name;
  if (mode === 'konto') {
    playLaedt = true;
    const ok = await kontoLaden().finally(() => { playLaedt = false; });
    if (!ok) return;
  } else {
    spielstand.stoppen();
    profile.setGuest(true);
  }
  if (startWahl) profile.setSpawnPoint(startWahl);
  playMode = mode;
  syncProfileUi();
  if (ziel === 'deathmatch') startDeathmatch();
  else if (mode === 'konto') { enterZimmer(); if (ziel === 'rennen') eventBoards.open('Weißes Brett', 'rennen'); }
  else beginExplore();
}
function syncSfxUi(){ $('optSfxBtn').textContent = audio.muted ? '🔇 Sound-FX: AUS' : '🔊 Sound-FX: AN'; }
function openOptions(){ syncMusicUi(); syncSfxUi(); $('optModal').style.display = 'flex'; }
const closeModal = (id) => { $(id).style.display = 'none'; };
$('smPlayBtn').addEventListener('click', (e) => { e.stopPropagation(); audio.ensure(); showStartView('play'); });
$('smBackBtn').addEventListener('click', (e) => { e.stopPropagation(); showStartView('main'); });
$('smGuestBtn').addEventListener('click', (e) => { e.stopPropagation(); playAs('gast'); });
$('smName').addEventListener('keydown', (e) => { if (e.key === 'Enter' && auth.signedIn) { e.preventDefault(); playAs('konto'); } });
$('smOptBtn').addEventListener('click', (e) => { e.stopPropagation(); openOptions(); });
$('smImpBtn').addEventListener('click', (e) => { e.stopPropagation(); $('impModal').style.display = 'flex'; });
$('optSfxBtn').addEventListener('click', (e) => { e.stopPropagation(); audio.muted = !audio.muted; syncSfxUi(); });
for (const [modal, btn] of [['optModal', 'optCloseBtn'], ['impModal', 'impCloseBtn'], ['kisteModal', 'kisteCloseBtn']]) {
  $(btn).addEventListener('click', (e) => { e.stopPropagation(); closeModal(modal); });
  $(modal).addEventListener('click', (e) => { e.stopPropagation(); if (e.target.id === modal) closeModal(modal); });
}
// ---------- Eigenes Zimmer und Garage (src/zimmer.js) ----------
/** Ist gerade ein Fenster (Menü, Shop, Kiste, Waffenkammer …) über dem Spiel offen? */
function menuOffen(){
  for (const el of document.querySelectorAll('.overlay, .ovp')) if (el.style.display && el.style.display !== 'none') return true;
  return false;
}
/** Ins eigene Zimmer (angemeldet): Welt verlassen, Zimmer oder Garage zeigen. */
function enterZimmer(where = 'zimmer'){
  audio.ensure();
  leaveWorld();
  resetRun();
  if (TOUCH) touch.enable();
  document.exitPointerLock?.();
  zimmer.enter(where);
  state = 'playing'; setOverlay(); setPrompt(null);
}
/** Durch die Tür (zu Fuß), mit dem Besen oder durchs Rolltor raus nach Much. Ein Vorhaben vom Brett beginnt gleich. */
function leaveZimmer(start){
  if (vorhaben?.art === 'deathmatch') { vorhaben = null; startDeathmatch(); return; }   // Deathmatch (Wersch) statt Much
  zimmer.exit();
  beginExplore({ start });
  const v = vorhaben;
  vorhaben = null;
  if (v?.art === 'rundflug') startRundflug(v.id);
  else if (v?.art === 'rennen') startRaceTrack(v.id, null, null, { mode: v.mode });
}
function setVorhaben(v){
  vorhaben = v;
  zimmer.refreshBoard();
  showToast(`📌 Vorhaben: ${v.name}. Geh durch die Tür, nimm den Besen oder fahr aus der Garage.`);
  lock();
}
/** Was die Gegenstände im Zimmer und in der Garage tun. */
function zimmerAktion(id){
  if (id === 'schrank') openArmoryModal?.();
  else if (id === 'kiste') openKiste();
  else if (id === 'brett') eventBoards.open('Weißes Brett', 'rundflug');
  else if (id === 'fenster') openExploreDialog();
  else if (id === 'tuer') leaveZimmer('foot');
  else if (id === 'besen') leaveZimmer('broom');
  else if (id === 'rolltor') leaveZimmer(profile.activeVehicle);
  else if (id === 'werkbank' || id === 'kaufen') openGarageModal?.();
  else if (id === 'drohne') drohnenStart();
  else if (id.startsWith('fz:')) {
    const v = id.slice(3), cat = VEHICLE_CATALOG.find((x) => x.id === v);
    if (profile.selectVehicle(v)) showToast(`${cat?.icon || ''} ${cat?.name || v} ausgewählt – durchs Rolltor geht es los`);
    syncProfileUi();
  }
}
// ---------- Drohnenflug (aus dem Geheimraum) ----------
// Die Drohne fliegt mit der Flugsteuerung des Besens (broom.js, Kollision wie im Flug), nur sieht man statt der
// Figur eine Drohne (src/drohne.js): Kamera dahinter, Taste O schaltet auf das Bild der Drohnenkamera. Der Akku
// reicht DROHNE_AKKU Sekunden. Leer, mit B oder 1 bis 6 kommt die Drohne zurück, man steht wieder im Geheimraum.
function drohneHud(){
  if (drohne.hud) return drohne.hud;
  const el = document.createElement('div');
  el.id = 'drohneHud';
  el.innerHTML = `<div class="dh-ecke dh-lo"></div><div class="dh-ecke dh-ro"></div><div class="dh-ecke dh-lu"></div><div class="dh-ecke dh-ru"></div>
    <div class="dh-oben"><span class="dh-rec">● REC</span><span>DROHNE</span><span class="dh-akku"><i></i></span><b class="dh-prozent">100 %</b></div>
    <div class="dh-werte"><span class="dh-hoehe">H 0 m</span> · <span class="dh-tempo">0 km/h</span></div>
    <div class="dh-hilfe">0: Kamera · B: Drohne zurückholen</div>`;
  const st = document.createElement('style');
  st.textContent = `#drohneHud{position:fixed;inset:0;pointer-events:none;z-index:6;display:none;font:700 15px system-ui,sans-serif;color:#d8f6ff;text-shadow:0 1px 3px #000}
#drohneHud .dh-ecke{position:absolute;width:44px;height:44px;border:3px solid rgba(216,246,255,.75)}
#drohneHud .dh-lo{left:4%;top:20%;border-right:0;border-bottom:0}#drohneHud .dh-ro{right:4%;top:28%;border-left:0;border-bottom:0}
#drohneHud .dh-lu{left:4%;bottom:14%;border-right:0;border-top:0}#drohneHud .dh-ru{right:4%;bottom:14%;border-left:0;border-top:0}
#drohneHud .dh-oben{position:absolute;left:50%;top:21%;transform:translateX(-50%);display:flex;gap:10px;align-items:center;letter-spacing:.06em}
#drohneHud .dh-rec{color:#ff4a3a}
#drohneHud .dh-akku{display:inline-block;width:64px;height:14px;border:2px solid #d8f6ff;border-radius:3px;position:relative}
#drohneHud .dh-akku i{position:absolute;left:1px;top:1px;bottom:1px;width:100%;background:#7dff9a;border-radius:1px}
#drohneHud .dh-werte{position:absolute;left:50%;bottom:19%;transform:translateX(-50%);font-size:17px}
#drohneHud .dh-hilfe{position:absolute;left:50%;bottom:15%;transform:translateX(-50%);font-size:13px;opacity:.8;font-weight:600}
body.drohne-on #drohneHud{display:block}`;
  document.head.append(st);
  document.body.append(el);
  drohne.hud = el;
  return el;
}
/** Surren der Rotoren: zwei leicht verstimmte Sägezähne, höher je schneller. */
function drohneTon(an, tempo = 0){
  const ctx = audio.ctx;
  if (!ctx) return;
  if (an && !drohne.ton && !audio.muted) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2200; g.gain.value = 0;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'sawtooth'; o1.frequency.value = 190; o2.frequency.value = 197;
    o1.connect(f); o2.connect(f); f.connect(g).connect(ctx.destination);
    o1.start(); o2.start();
    drohne.ton = { g, o1, o2 };
  }
  const t = drohne.ton;
  if (!t) return;
  if (!an || audio.muted) {
    t.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    t.o1.stop(ctx.currentTime + 0.3); t.o2.stop(ctx.currentTime + 0.3);
    drohne.ton = null;
    return;
  }
  const f = 190 + 130 * tempo;
  t.o1.frequency.setTargetAtTime(f, ctx.currentTime, 0.08);
  t.o2.frequency.setTargetAtTime(f * 1.037, ctx.currentTime, 0.08);
  t.g.gain.setTargetAtTime(0.03 * (audio.volume ?? 0.85), ctx.currentTime, 0.1);
}
/** Im Geheimraum: Drohne starten. Sie hebt am Startpunkt in Much ab, wie der Besen. */
function drohnenStart(){
  vorhaben = null;
  leaveZimmer('broom');
  if (!broom.active) return;                     // z. B. noch kein Name: dann bleibt es beim Dialog
  drohne.aktiv = true; drohne.fpv = false; drohne.akku = DROHNE_AKKU; drohne.camD = 0;
  if (!drohne.modell) {
    drohne.modell = buildDrohne();
    drohne.modell.root.scale.setScalar(2.2);      // 1,1 m über die Rotoren: hinter ihr gut zu sehen
    drohne.modell.root.traverse((o) => { o.frustumCulled = false; });
  }
  scene.add(drohne.modell.root);
  drohneHud();
  document.body.classList.add('drohne-on');
  if ($('speedVeh')) $('speedVeh').textContent = '🛸 Drohne';
  showToast('🛸 Drohne gestartet! Fliegen wie mit dem Besen · 0: Kamera · B: zurückholen');
}
/** Drohne abbauen, ohne den Raum zu wechseln (beim Verlassen der Welt). */
function drohneAus(){
  if (!drohne.aktiv) return;
  drohne.aktiv = false;
  drohne.modell?.root.removeFromParent();
  document.body.classList.remove('drohne-on');
  drohneTon(false);
}
/** Akku leer oder B: Drohne kommt zurück, man steht wieder im Geheimraum. */
function drohnenEnde(grund = ''){
  drohneAus();
  enterZimmer('geheim');
  showToast(grund || '🛸 Drohne gelandet – zurück im Geheimraum');
}
function drohneUpdate(dt){
  const d = drohne;
  if (!d.modell) return;
  if (dt > 0) {
    d.akku -= dt;
    if (d.akku <= 0) { drohnenEnde('🔋 Akku leer – die Drohne ist zurück im Geheimraum'); return; }
  }
  const tempo = Math.min(1, (broom.speed || 0) / 40);
  // Lage: Nase nach unten beim Fliegen, Schräglage in Kurven
  const k = 1 - Math.exp(-4 * Math.max(dt, 1 / 120));
  d.neig += ((-0.1 - 0.25 * tempo) - d.neig) * k;
  d.roll += ((broom.lean || 0) * -0.8 - d.roll) * k;
  const m = d.modell.root;
  m.position.copy(camera.position);
  m.position.y -= 0.35;
  m.rotation.set(d.neig + pitch * 0.35, yaw, d.roll, 'YXZ');
  m.visible = !d.fpv;
  d.modell.update(dt, tempo);
  drohneTon(dt > 0, tempo);
  const el = d.hud;
  if (el) {
    const p = Math.max(0, d.akku / DROHNE_AKKU);
    const balken = el.querySelector('.dh-akku i');
    balken.style.width = `${Math.round(p * 100)}%`;
    balken.style.background = p < 0.2 ? '#ff5a4a' : p < 0.45 ? '#ffd24a' : '#7dff9a';
    el.querySelector('.dh-prozent').textContent = `${Math.ceil(p * 100)} %`;
    el.querySelector('.dh-hoehe').textContent = `H ${Math.max(0, Math.round(camera.position.y - groundAt(camera.position.x, camera.position.z, camera.position.y - player.height)))} m`;
    el.querySelector('.dh-tempo').textContent = `${Math.round((broom.speed || 0) * 3.6)} km/h`;
    d.blink += dt;
    el.querySelector('.dh-rec').style.opacity = Math.sin(d.blink * 5) > 0 ? '1' : '0.25';
  }
}
/** Vor dem Rendern: Kamera hinter und über die Drohne (nicht in der Ansicht der Drohnenkamera). */
function drohneCamPush(){
  if (!drohne.aktiv || drohne.fpv || !drohne.modell) return false;
  _camSave.p.copy(camera.position); _camSave.q.copy(camera.quaternion);
  _sv2.copy(drohne.modell.root.position);
  schulterKamera(_sv2, 3.2, 0.7, drohne);
  camera.position.copy(_sv);
  camera.quaternion.copy(_sq);
  camera.updateMatrixWorld();
  return true;
}
/** Kiste im Zimmer: Geld, Fahrzeuge, gekaufte Kleidung, Bestzeiten und was man in Much gesammelt hat. */
function openKiste(){
  const body = $('kisteBody');
  body.replaceChildren();
  const sec = (title, items, empty) => {
    const h = document.createElement('div'); h.className = 'k-sec'; h.textContent = title;
    const row = document.createElement('div'); row.className = 'k-row';
    if (!items.length) { const e = document.createElement('div'); e.className = 'k-empty'; e.textContent = empty; row.append(e); }
    for (const t of items) { const s = document.createElement('span'); s.className = 'k-item'; s.textContent = t; row.append(s); }
    body.append(h, row);
  };
  const lv = profile.levelInfo(), st = profile.stats;
  sec('Geld und Level', [`🪙 ${profile.coins.toLocaleString('de-DE')} Bargeld`, `🏦 ${profile.bankBalance.toLocaleString('de-DE')} auf dem Konto`, `⭐ Level ${lv.level} · ${lv.xp} XP`], '');
  sec('Fahrzeuge', VEHICLE_CATALOG.filter((v) => profile.ownsVehicle(v.id)).map((v) => `${v.icon} ${v.name}`), 'Noch keine.');
  const kleider = [];
  for (const list of Object.values(OUTFIT_CATALOG)) for (const it of list) if (it.price > 0 && profile.ownsItem(it.id)) kleider.push(it.name);
  sec('Kleidung', kleider, 'Noch nichts gekauft. Schau mal in die Klamottenläden in Much.');
  sec('Bestzeiten', Object.entries(profile.bestRaces).map(([id, t]) => `🏁 ${RACE_TRACKS.find((r) => r.id === id)?.name || id}: ${Number(t).toFixed(1)} s`), 'Noch kein Rennen gefahren.');
  sec('Gesammelt', [`🧭 ${st.gatesPassed || 0} Orte entdeckt`, `🏁 ${st.racesWon || 0} Rennen beendet`, `📦 ${st.deliveries || 0} Lieferungen`,
    `🛍️ ${st.shopsVisited || 0} Läden besucht`, `🎱 ${st.billiardWins || 0} Billard-Siege`], '');
  $('kisteModal').style.display = 'flex';
}
$('zimmerMenuBtn').addEventListener('click', (e) => { e.stopPropagation(); if (state === 'playing') { state = 'paused'; setOverlay(); showPauseButtons(); } });
$('pauseHomeBtn').addEventListener('click', (e) => { e.stopPropagation(); enterZimmer(); });

// Esc im Startmenü: offenes Fenster schließen, sonst von „Spielen“ zurück zur Hauptseite
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || state !== 'ready' || $('exploreDialog').style.display === 'flex') return;
  if ($('impModal').style.display === 'flex') closeModal('impModal');
  else if ($('optModal').style.display === 'flex') closeModal('optModal');
  else if (!$('smPlay').hidden) showStartView('main');
});

function syncMyHealth(){
  const me = net.getPlayer(net.sessionId); if(!me) return;
  if(!mpSpawned){ if (dmActive && currentMapId === DM_KARTE) dmAnStartplatz(); else { camera.position.set(me.x, me.y, me.z); yaw=me.ry; }
    mpSpawned=true; lastMyHp=me.hp; }  // einmaliger Spawn-Teleport (Deathmatch Wersch: eigener Startplatz auf dem Boden)
  if(me.hp<lastMyHp) damageFeedback();
  if(me.hp!==lastMyHp){ player.hp=me.hp; updateHealth(); lastMyHp=me.hp; }
  if(me.kills!==frags){ frags=me.kills; $('fragsNum').textContent=frags; }
  // Die Todesmeldung kommt oft kurz vor dem neuen Zustand an: in der ersten Sekunde ist "nicht tot" noch der alte Stand.
  if(mpFrozen && !me.dead && !dmPause() && !(dmActive && performance.now() - dmTotT < 1000)){ dmMoerder = ''; _dmKam.id = ''; if (dmActive && currentMapId === DM_KARTE) dmAnStartplatz(); else camera.position.set(me.x,me.y,me.z);
    mpFrozen=false; lastMyHp=me.hp;          // Respawn
    if (dmActive) { player.vy = 0; allesVoll(); updateAmmo(); updateWeaponHud(); } }
}
function mpUpdate(dt){
  syncMyHealth();
  const now=performance.now();
  if(mpSpawned && !mpFrozen && now-lastMoveSent>=MP_MOVE_MS){ lastMoveSent=now;
    const p=camera.position; const moving = !!(keys['KeyW']||keys['KeyS']||keys['KeyA']||keys['KeyD']);
    net.sendMove(p.x,p.y,p.z,yaw,moving, dmActive ? figurDaten() : undefined); }
  syncRemote(dt);
}

net.on('shot', s=>{ const a = remoteAvatars.get(s.id), p = net.getPlayer(s.id);
     if (!dmActive || !a?.flyer || !p) return;
     dmFremderKlecks(s, mitschuss.schuss(a, p, _dmD.set(s.dx, s.dy, s.dz))); })
   .on('killed', k=>{
     if (dmActive) dmBeute(k);                            // halbes Bargeld wechselt den Besitzer
     if(k.victim===net.sessionId){ mpFrozen=true; dmMoerder = k.killer; dmMoerderName = k.killerName || 'Gegner'; dmTotT = performance.now(); _dmKam.id = ''; if (dmActive) { firing=false; arsenal.setTrigger(false); fly.mgFire = false;
         if (broom.active) { broom.dismount(); player.vy = 0; player.onGround = false; } }   // vom Besen gefallen
       showBanner(dmActive ? 'ERWISCHT!' : 'ELIMINIERT'); }
     else if(k.killer===net.sessionId){ showBanner(dmActive ? 'TREFFER! +1 PUNKT' : 'KILL!'); }
   })
   .on('left', ()=>{
     chat.stop();
     mpActive=false; $('mpStatus').textContent='Verbindung getrennt.'; clearRemotes();
     if (dmActive && state === 'playing') showBanner('VERBINDUNG WEG – DU BIST JETZT ALLEIN');
     if (exploreTeam) { exploreTeam = false; if (state === 'playing') showBanner('VERBINDUNG WEG – DU FLIEGST ALLEIN WEITER'); }
   })
   .on('join', (id,p)=> { showBanner(((p&&p.name)||(exploreTeam?'MITSPIELER':'GEGNER')).toUpperCase()+' IST DA'); if (exploreTeam) chat.hint(); })
   .on('leave', ()=> showBanner(exploreTeam ? 'MITSPIELER WEG' : 'GEGNER WEG'))
   .on('found', (id, by)=> { if (exploreTeam) explore.markFound(id, by); })
   .on('fx', onFlyFx)
   .on('rauch', (r) => { if (dmActive) dmRauch(r); })
   .on('geld', (d) => { if (dmActive) dmGeldDa(d); })
   .on('perk', (d) => { if (dmActive) dmPerkMeldung(d); });

// Chat im Teamflug (src/chat.js). Am PC gibt das offene Eingabefeld die Maus frei (zum Melden), danach wird sie
// wieder eingefangen. Klappt das nicht (z. B. nach Esc, das zählt im Browser nicht als Klick), geht es in die Pause.
chat = createChat({
  net, auth, loginBox, touch: TOUCH,
  pip: () => audio.pip(),                                 // neue Nachricht der anderen: kurzer Pip-Ton
  onOpen: () => {
    for (const k in keys) keys[k] = false;                // nichts bleibt gedrückt, während man tippt
    firing = false; ads = false; arsenal.setTrigger(false);
    broom.setThrust(false); broom.fire(false); fly.mgFire = false;
    if (!TOUCH && document.pointerLockElement === canvas) document.exitPointerLock();
  },
  onClose: () => {
    if (TOUCH || state !== 'playing') return;
    lock();
    setTimeout(() => {
      if (state === 'playing' && !chat.isOpen && !shops.active && document.pointerLockElement !== canvas) {
        state = 'paused'; setOverlay(); showPauseButtons();
      }
    }, 600);
  },
});

// Jemanden ansprechen, der vor mir steht (src/ansprechen.js). Der Hinweis dazu kommt ueber dasselbe
// Band wie Tueren und Laeden, F oeffnet das Zwiegespraech im Chat.
ansprechen = createAnsprechen({
  camera, net, remoteAvatars, chat,
  aktiv: () => exploreTeam && state === 'playing' && !chat.isOpen,
});

$('mpBtn').addEventListener('click', async (ev)=>{
  ev.stopPropagation();                                   // nicht gleichzeitig Solo-Start auslösen
  if(mpActive || net.connected) return;
  const url = net.defaultUrl();
  $('mpStatus').textContent = 'Verbinde mit '+url+' …';
  try { await net.connect(url, localStorage.getItem('rod.name') || 'Spieler'); }
  catch(err){ console.error('[net] connect failed', err); $('mpStatus').textContent='Server nicht erreichbar — läuft server/ (npm start)?'; return; }
  mpActive=true; mpFrozen=false; mpSpawned=false; frags=0; lastMyHp=100;
  broom.reset();                       // Besen gibt es nur im Einzelspiel
  for(let i=enemies.length-1;i>=0;i--) scene.remove(enemies[i].g); enemies.length=0; enemyMeshes.length=0; aliveTarget=1;  // KI-Wellen aus
  player.hp=100; updateHealth(); $('fragsNum').textContent='0'; $('frags').style.display='block';
  $('mpStatus').textContent=''; audio.ensure(); lock();
});

// ---------- Deathmatch im Kistenfeld (src/kistenfeld-level.js, Server: ArenaRoom wie oben) ----------
// Gewählt am weißen Brett im Zimmer (Reiter „⚔️ Deathmatch“), los geht es durch die Tür. Nur am PC: zu Fuß mit der
// Waffe aus der Waffenkammer, bis zu 24 Spieler, Treffer hinterlassen Farbkleckse. Allein übt man an Zielscheiben.
function farbIndex(s){ let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
function startDeathmatch(gewaehlt = false){
  if (dmActive) return;
  if (TOUCH) { showToast('⚔️ Deathmatch gibt es bisher nur am PC mit Maus und Tastatur.', 'leave'); return; }
  if (!gewaehlt) { dmWaffenwahl(() => startDeathmatch(true)); return; }   // Waffen vorher wählen (Sven, 18.12.2026)
  const name = (localStorage.getItem('rod.name') || 'Spieler').slice(0, 16);
  audio.ensure();
  zimmer.exit();
  $('exploreDialog').style.display = 'none';
  leaveWorld();                                          // Teamflug und Chat trennen
  resetRun();
  dmPhase = ''; dmMoerder = ''; dmActive = true; dmZiele = 0; dmBoardT = 0; dmFarbe = farbIndex(name);
  document.body.classList.add('dm-on');
  $('fragsIcon').textContent = '🎨'; $('fragsLabel').textContent = 'PUNKTE:'; $('fragsNum').textContent = '0';
  $('frags').style.display = 'flex';
  loadMap(DM_KARTE);
  setCamView(false);
  setStance('stand');
  player.hp = 100; updateHealth();
  allesVoll(); updateAmmo(); updateWeaponHud();
  lock();                                                // noch in der Klick-Geste: Maus einfangen
  setOverlay();
  // Erst mitspielen, wenn die Karte steht: vorher wäre man für die anderen schon ein Ziel
  weltDa.then(() => {
    if (!dmActive) return null;
    showBanner('⚔️ DEATHMATCH · WERSCH');
    return net.connect(net.defaultUrl(), name, 'arena', { map: DM_KARTE, char: selChar, kasse: profile.coins, vorrat: localStorage.getItem('fm.dmVorrat') || '' });
  })
    .then(() => {
      if (!dmActive) { net.disconnect(); return; }
      mpActive = true; mpFrozen = false; mpSpawned = false; frags = 0; lastMyHp = 100;
      const n = net.players ? net.players.size : 1;
      showToast(n > 1 ? `⚔️ ${n} Spieler in Wersch – los geht’s!` : '⚔️ Noch allein in Wersch. Schau dich um, bis jemand kommt.');
    })
    .catch(() => { if (dmActive) showToast('Spielserver nicht erreichbar – du bist allein in Wersch.', 'leave'); });
}
/** Kistenfeld verlassen (über leaveWorld: Hauptmenü oder nach Hause ins Zimmer) und Much wieder aufbauen. */
function endDeathmatch(){
  if (!dmActive) return;
  dmActive = false; mpFrozen = false;
  dmExtrasAufraeumen();
  document.body.classList.remove('dm-on');
  $('fragsIcon').textContent = '💀'; $('fragsLabel').textContent = 'KILLS:'; $('frags').style.display = 'none';
  loadMap('much');
}
/** Punktetafel oben rechts: alle im Kistenfeld nach Treffern, darunter die eigenen Zielscheiben. */
function dmBoardTick(dt){
  if ((dmBoardT -= dt) > 0) return;
  dmBoardT = 0.4;
  const box = $('dmBoard'); if (!box) return;
  const rows = [];
  if (mpActive && net.players) net.players.forEach((p, id) => rows.push({ name: p.name || 'Spieler', punkte: p.kills || 0, ich: id === net.sessionId }));
  rows.sort((a, b) => b.punkte - a.punkte);
  const kopf = document.createElement('div'); kopf.className = 'dm-h';
  kopf.textContent = rows.length > 1 ? `⚔️ Wersch · ${rows.length} Spieler` : '⚔️ Wersch · noch allein';
  const zeilen = rows.slice(0, 8).map((r) => {
    const d = document.createElement('div'); d.className = 'dm-r' + (r.ich ? ' ich' : '');
    const n = document.createElement('span'); n.textContent = r.name;
    const k = document.createElement('b'); k.textContent = r.punkte;
    d.append(n, k); return d;
  });
  const ziele = document.createElement('div'); ziele.className = 'dm-z'; ziele.textContent = `🎯 Zielscheiben: ${dmZiele}`;
  box.replaceChildren(kopf, ...zeilen, ...(kistenfeld ? [ziele] : []));
}
// ---------- Deathmatch-Extras (Sven, 18.12.2026): Waffenwahl vorher, Beute, Doping, Rauch, Tarnung, Schild zu Fuß ----------
const DM_PERKS = {
  unverwundbar: { icon: '⭐', name: 'Unverwundbar', farbe: '#ffd23f' },
  panzer: { icon: '🛡️', name: 'Halber Schaden', farbe: '#4fa3ff' },
  tarn: { icon: '👻', name: 'Fast unsichtbar', farbe: '#b46bff' },
  rauch: { icon: '💨', name: 'Rauch', farbe: '#c8c8c8' },
};
const dmPerkMeshes = new Map();       // Perk-ID → Gruppe (Kapsel + Leuchten)
const dmRauchWolken = [];
let dmNimmT = 0, dmKasseT = 0, dmKasseGemeldet = -1, dmHudT = 0;

/** Alle Waffen, die man im Deathmatch wählen kann. */
const dmWaffen = () => alleWaffen().map((w) => w.id);
/** Waffen vor dem Deathmatch wählen: zwei beliebige, dann „Los“. */
function dmWaffenwahl(weiter){
  mitschuss.vorladen(dmWaffen());                          // was die anderen in der Hand halten können: schon holen, während man aussucht
  $('dmWahl')?.remove();
  if (document.pointerLockElement) document.exitPointerLock();
  const box = document.createElement('div'); box.id = 'dmWahl';
  box.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(6,10,16,.92);color:#fff;font:15px system-ui,sans-serif;'
    + 'display:flex;flex-direction:column;align-items:center;overflow:auto;padding:24px 12px';
  waffenWahlLesen();
  const wahl = { ...waffenWahl };
  const h = document.createElement('h2'); h.textContent = '⚔️ Deathmatch · Wähle deine Waffen'; h.style.margin = '0 0 4px';
  const sub = document.createElement('div'); sub.textContent = 'Im Spiel wechselst du mit 1 und 2 zwischen den beiden. Q = Schild, G = Granate, B = Besen. Extras einsammeln, einsetzen mit 3, 4, 5. Alle gegen alle: 10 Minuten oder 20 Kills.';
  sub.style.cssText = 'opacity:.75;margin-bottom:14px';
  box.append(h, sub);
  // Zwei Plaetze, jede Waffe passt auf jeden: Platz anklicken, dann Waffe anklicken
  let platz = 'primary';
  const plaetze = document.createElement('div'); plaetze.style.cssText = 'display:flex;gap:12px;margin:6px 0 14px;flex-wrap:wrap;justify-content:center';
  const grid = document.createElement('div'); grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:980px';
  const NAME = { primary: 'Primär [1]', secondary: 'Sekundär [2]' }, felder = {}, karten = [];
  const mark = () => {
    for (const p of ['primary', 'secondary']) {
      felder[p].textContent = `${NAME[p]}: ${waffeVon(wahl[p])?.name ?? '–'}`;
      felder[p].style.borderColor = p === platz ? '#ffd23f' : '#334';
    }
    for (const [k, id, s] of karten) {
      const p = id === wahl.primary ? 'Primär' : id === wahl.secondary ? 'Sekundär' : '';
      k.style.borderColor = p ? '#ffd23f' : '#334'; s.textContent = p; s.style.visibility = p ? 'visible' : 'hidden';
    }
  };
  for (const p of ['primary', 'secondary']) {
    const f = felder[p] = document.createElement('button'); f.type = 'button';
    f.style.cssText = 'font:700 15px system-ui;padding:10px 18px;border-radius:10px;border:2px solid #334;background:#121a24;color:#fff;cursor:pointer';
    f.addEventListener('click', (e) => { e.stopPropagation(); platz = p; mark(); });
    plaetze.append(f);
  }
  for (const w of alleWaffen()) {
    const k = document.createElement('button'); k.type = 'button';
    k.style.cssText = 'width:150px;padding:6px;border-radius:10px;border:2px solid #334;background:#121a24;color:#fff;cursor:pointer;text-align:center';
    const img = document.createElement('img'); img.src = w.cardArt; img.alt = ''; img.style.cssText = 'width:100%;height:70px;object-fit:contain';
    img.onerror = () => img.remove();
    const n = document.createElement('div'); n.textContent = w.name; n.style.cssText = 'font-weight:700;margin-top:4px';
    const s = document.createElement('div'); s.textContent = '–'; s.style.cssText = 'font:700 12px system-ui;color:#ffd23f';
    k.append(img, n, s);
    k.addEventListener('click', (e) => { e.stopPropagation(); waffeAufPlatz(wahl, platz, w.id); platz = platz === 'primary' ? 'secondary' : 'primary'; mark(); });
    karten.push([k, w.id, s]); grid.append(k);
  }
  mark();
  box.append(plaetze, grid);
  const knoepfe = document.createElement('div'); knoepfe.style.cssText = 'display:flex;gap:12px;margin:18px 0';
  const los = document.createElement('button'); los.type = 'button'; los.textContent = '⚔️ Los geht’s';
  los.style.cssText = 'font:700 18px system-ui;padding:12px 28px;border-radius:12px;border:0;background:#e2463b;color:#fff;cursor:pointer';
  const zur = document.createElement('button'); zur.type = 'button'; zur.textContent = 'Zurück';
  zur.style.cssText = 'font:16px system-ui;padding:12px 20px;border-radius:12px;border:1px solid #556;background:transparent;color:#fff;cursor:pointer';
  los.addEventListener('click', (e) => {
    e.stopPropagation();
    Object.assign(waffenWahl, wahl); waffenWahlMerken();
    box.remove();
    weiter();                                                  // noch in der Klick-Geste: Maus wird eingefangen
    waffePlatz('primary');
  });
  zur.addEventListener('click', (e) => { e.stopPropagation(); box.remove(); });
  knoepfe.append(los, zur); box.append(knoepfe);
  document.body.append(box);
}

/** Abschuss: wer wen erwischt hat, und das halbe Bargeld des Getroffenen. */
function dmBeute(k){
  const b = Math.max(0, Math.round(+k.beute || 0));
  if (k.victim === net.sessionId && b > 0) {
    const weg = Math.min(b, profile.coins);
    if (weg > 0) profile.spendCoins(weg);
    syncProfileUi();
    showToast(k.liegt ? `💸 Du hast ${weg} 🪙 verloren, sie liegen am Boden` : `💸 ${k.killerName || 'Jemand'} hat dir ${weg} 🪙 abgenommen`, 'leave');
  } else if (k.killer === net.sessionId && k.liegt) {
    showToast(b > 0 ? `💰 ${k.victimName || 'Gegner'} erwischt: ${b} 🪙 liegen am Boden, hol sie dir` : `💥 ${k.victimName || 'Gegner'} erwischt (hatte kein Geld dabei)`);
  } else if (k.killer === net.sessionId) {
    if (b > 0) { profile.addCoins(b); syncProfileUi(); }
    showToast(b > 0 ? `💰 ${k.victimName || 'Gegner'} erwischt: +${b} 🪙` : `💥 ${k.victimName || 'Gegner'} erwischt (hatte kein Geld dabei)`);
  }
  dmKasseT = 0;                                                // Bargeld gleich neu melden
}

/** Geldbeutel eingesammelt (der Server hat geprüft, dass man danebensteht). */
function dmGeldDa(d){
  const w = Math.max(0, Math.round(+d.wert || 0)); if (!w) return;
  profile.addCoins(w); syncProfileUi(); dmKasseT = 0;
  showToast(`💰 Eingesammelt: +${w} 🪙`);
  audio.play('pickup', { volume: 0.6 });
}
/** Geldbeutel am Boden: Sack mit goldenen Münzen. Geometrie und Stoffe teilen sich alle. */
const dmBeutel = new Map();
let dmBeutelVorlage = null, dmGeldT = 0;
function dmBeutelMesh(){
  if (!dmBeutelVorlage) {
    const g = dmBeutelVorlage = new THREE.Group();
    const sack = new THREE.MeshLambertMaterial({ color: '#9a6a34', emissive: '#4a2f12', emissiveIntensity: 0.5 });
    const gold = new THREE.MeshLambertMaterial({ color: '#ffcf3a', emissive: '#d89a10', emissiveIntensity: 0.7 });
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), sack); s.scale.y = 0.9; s.position.y = 0.21;
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 10), sack); h.rotation.x = Math.PI; h.position.y = 0.48;
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 6, 12), gold); r.rotation.x = Math.PI / 2; r.position.y = 0.41;
    g.add(s, h, r);
    const m = new THREE.CylinderGeometry(0.08, 0.08, 0.025, 14);
    for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(m, gold); c.position.set(Math.cos(i * 0.9) * 0.36, 0.03 + (i % 2) * 0.026, Math.sin(i * 0.9) * 0.36); g.add(c); }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dmRauchTex, color: '#ffd23f', transparent: true, opacity: 0.4, depthWrite: false }));
    glow.scale.set(1.5, 1.5, 1); glow.position.y = 0.3; g.add(glow);
  }
  return dmBeutelVorlage.clone();
}
function dmGeldTick(dt){
  const geld = mpActive && net.room?.state?.geld, da = new Set();
  if ((dmGeldT -= dt) < 0) dmGeldT = 0;
  if (geld) geld.forEach((k, id) => {
    da.add(id);
    let m = dmBeutel.get(id);
    if (!m) { m = dmBeutelMesh(); m.position.set(k.x, groundAt(k.x, k.z), k.z); scene.add(m); dmBeutel.set(id, m); }
    m.rotation.y += dt;
    if (dmGeldT <= 0 && !mpFrozen && state === 'playing' && Math.hypot(k.x - camera.position.x, k.z - camera.position.z) < 2 && Math.abs(camera.position.y - STAND_HEIGHT - k.y) < 3) { net.room.send('geld', { id }); dmGeldT = 0.3; }
  });
  for (const [id, m] of dmBeutel) if (!da.has(id)) { scene.remove(m); dmBeutel.delete(id); }
}

/** Ein Rauchtopf ist aufgegangen: graue Wolke aus weichen Flecken, löst sich nach t Sekunden auf. */
let dmRauchTex = null;
function dmRauch(r){
  if (!dmRauchTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(225,225,225,1)'); gr.addColorStop(0.6, 'rgba(200,200,200,.55)'); gr.addColorStop(1, 'rgba(190,190,190,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    dmRauchTex = new THREE.CanvasTexture(c);
  }
  const grp = new THREE.Group(), R = +r.r || 5, dauer = +r.t || 12;
  const mats = [];
  for (let i = 0; i < 46; i++) {
    const m = new THREE.SpriteMaterial({ map: dmRauchTex, transparent: true, depthWrite: false, opacity: 0, color: 0xdddddd });
    const sp = new THREE.Sprite(m);
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R * 0.85;
    sp.position.set(Math.cos(a) * d, (Math.random() - 0.3) * R * 0.7, Math.sin(a) * d);
    const sz = R * (0.7 + Math.random() * 0.6); sp.scale.set(sz, sz, 1);
    grp.add(sp); mats.push(m);
  }
  grp.position.set(+r.x || 0, +r.y || 0, +r.z || 0);
  scene.add(grp);
  dmRauchWolken.push({ grp, mats, t: 0, dauer });
  audio.play('hit_metal', { volume: 0.25, pitch: 0.5 });
}

function dmPerkMeldung(d){
  const p = DM_PERKS[d.art]; if (!p) return;
  if (d.wer === net.sessionId) {
    if (d.was === 'eingesteckt') showToast(`🎒 Eingesteckt: ${p.icon} ${p.name} – einsetzen mit 3, 4 oder 5`);
    else showToast(d.art === 'rauch' ? '💨 Rauch! Niemand sieht durch' : `💉 Eingesetzt: ${p.icon} ${p.name}`);
    audio.play('pickup', { volume: 0.6 });
  }
}

/** Andere Spieler mit Tarn-Doping: fast durchsichtig (Materialien werden dafür einmal je Figur kopiert). */
function dmTarnung(a, an){
  if (a.walkerWaffeObj) a.walkerWaffeObj.visible = !an;    // seine Waffe verrät ihn nicht
  if (!!a.tarnAn === an) return;
  a.tarnAn = an;
  if (an && !a.tarnMats) {
    a.tarnMats = [];
    a.g.traverse((o) => {
      if (!o.isMesh || o === a.dmBox || !o.material) return;
      const one = (m) => { const c = m.clone(); a.tarnMats.push(c); a.ownMats?.push(c); return c; };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
  }
  for (const m of a.tarnMats || []) { m.transparent = an; m.opacity = an ? 0.14 : 1; m.depthWrite = !an; m.needsUpdate = true; }
}

const _dmPerkGeo = new THREE.CapsuleGeometry(0.16, 0.38, 4, 10);
function dmPerkMesh(art){
  const p = DM_PERKS[art] || DM_PERKS.panzer;
  const g = new THREE.Group();
  const halb = new THREE.MeshLambertMaterial({ color: p.farbe, emissive: p.farbe, emissiveIntensity: 0.55 });
  const weiss = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.3 });
  const k = new THREE.Mesh(_dmPerkGeo, halb); k.rotation.z = 0.5;
  const k2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.18, 4, 10), weiss); k2.rotation.z = 0.5; k2.position.set(0.09, -0.15, 0);
  g.add(k, k2);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dmRauchTex || null, color: p.farbe, transparent: true, opacity: 0.45, depthWrite: false }));
  glow.scale.set(1.4, 1.4, 1); g.add(glow);
  g.userData.mats = [halb, weiss, glow.material, k2.geometry];
  return g;
}

// ---------- Runde: alle gegen alle, 10 Minuten oder 20 Abschüsse (die Uhr läuft auf dem Server, ArenaRoom.ts) ----------
let dmPhase = '', dmVorratAlt = null;
function dmPause(){ return dmActive && mpActive && net.room?.state?.phase === 'ende'; }
const dmUhr = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function dmKasten(id, css){
  let el = $(id);
  if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = css; document.body.append(el); }
  return el;
}
function dmRundeTick(){
  const st = mpActive ? net.room?.state : null;
  if (!st?.phase) { for (const id of ['dmUhr', 'dmTot', 'dmEnde']) $(id)?.remove(); return; }
  if (st.phase !== dmPhase) {
    const war = dmPhase; dmPhase = st.phase;
    if (dmPhase === 'ende') { mpFrozen = true; firing = false; arsenal.setTrigger(false); fly.mgFire = false; }
    else if (war === 'ende') { dmAnfang(); showBanner('NEUE RUNDE · ALLE GEGEN ALLE'); }
  }
  const spielt = state === 'playing';
  const uhr = dmKasten('dmUhr', 'position:fixed;top:14px;left:max(50%,410px);transform:translateX(-50%);z-index:50;color:#fff;font:800 20px system-ui;'
    + 'background:rgba(8,14,20,.72);border-radius:10px;padding:5px 14px;pointer-events:none;white-space:nowrap');
  const ut = `⏱ ${dmUhr(st.zeit)} · ${net.getPlayer(net.sessionId)?.kills || 0} von ${st.ziel} Kills`;
  if (uhr.textContent !== ut) uhr.textContent = ut;
  uhr.style.color = st.zeit <= 30 ? '#ff9a7a' : '#fff';
  uhr.style.display = spielt && dmPhase === 'runde' ? 'block' : 'none';
  // getroffen: wessen Blick man gerade sieht
  const tot = dmKasten('dmTot', 'position:fixed;left:50%;bottom:170px;transform:translateX(-50%);z-index:51;color:#fff;font:700 18px system-ui;'
    + 'background:rgba(120,20,16,.78);border-radius:10px;padding:8px 16px;pointer-events:none;white-space:nowrap');
  const ich = net.getPlayer(net.sessionId);
  const w = Math.ceil(dmWarte());
  const tt = `👁 Blick von ${dmMoerderName} · ` + (w > 0 ? `weiter in ${w}` : 'Leertaste = weiterspielen');
  if (tot.textContent !== tt) tot.textContent = tt;
  tot.style.display = spielt && dmPhase === 'runde' && ich?.dead && dmMoerder ? 'block' : 'none';
  // Runde vorbei: Rangliste
  const ende = dmKasten('dmEnde', 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;color:#fff;font:16px system-ui;min-width:320px;'
    + 'background:rgba(8,14,20,.92);border:2px solid #ffd23f;border-radius:16px;padding:20px 26px;pointer-events:none');
  ende.style.display = spielt && dmPhase === 'ende' ? 'block' : 'none';
  if (dmPhase !== 'ende' || ende.dataset.z === String(st.zeit)) return;
  ende.dataset.z = String(st.zeit);
  const alle = []; net.players.forEach((p, id) => alle.push({ name: p.name || 'Spieler', kills: p.kills || 0, ich: id === net.sessionId }));
  alle.sort((a, b) => b.kills - a.kills);
  const erste = alle.filter((a) => a.kills === alle[0]?.kills);
  const zeile = (text, css) => { const d = document.createElement('div'); d.textContent = text; d.style.cssText = css; return d; };
  ende.replaceChildren(
    zeile(!alle.length || !alle[0].kills ? 'Runde vorbei' : erste.length > 1 ? '🤝 Unentschieden' : erste[0].ich ? '🏆 Du hast gewonnen!' : `🏆 ${erste[0].name} gewinnt`, 'font-weight:900;font-size:24px;text-align:center;margin-bottom:12px'),
    ...alle.slice(0, 8).map((a, i) => { const d = zeile('', `display:flex;justify-content:space-between;gap:30px;padding:3px 0;${a.ich ? 'color:#ffd23f;font-weight:800' : ''}`); d.append(zeile(`${i + 1}. ${a.name}`, ''), zeile(`${a.kills} Kills`, '')); return d; }),
    zeile(`Nächste Runde in ${st.zeit}`, 'opacity:.75;text-align:center;margin-top:12px'));
}
/** Neue Runde: eigener Startplatz, volle Waffe, vom Besen herunter. */
function dmAnfang(){
  if (broom.active) { broom.dismount(); fly.mgFire = false; }
  dmAnStartplatz(); mpFrozen = false; dmMoerder = ''; _dmKam.id = '';
  const ich = net.getPlayer(net.sessionId); if (ich) { lastMyHp = player.hp = ich.hp; updateHealth(); }
  allesVoll(); updateAmmo(); updateWeaponHud();
}

/** Jedes Bild im Deathmatch: Doping-Kapseln zeigen und aufsammeln, Rauch auflösen, Anzeige, Bargeld melden. */
function dmExtrasTick(dt){
  if (!dmRauchTex) dmRauch({ x: 0, y: -999, z: 0, t: 0.01, r: 0.1 });   // Textur einmal anlegen
  dmRundeTick();
  dmGeldTick(dt);
  const perks = mpActive && net.room?.state?.perks;
  const vorrat = ((mpActive && net.getPlayer(net.sessionId)?.vorrat) || '').split(',').filter((v) => DM_PERKS[v]);
  const da = new Set();
  if (perks) perks.forEach((k, id) => {
    da.add(id);
    let m = dmPerkMeshes.get(id);
    if (!m) { m = dmPerkMesh(k.art); scene.add(m); dmPerkMeshes.set(id, m); }
    m.position.set(k.x, k.y + Math.sin(performance.now() / 400 + k.x) * 0.15, k.z);
    m.rotation.y += dt * 2;
  });
  for (const [id, m] of dmPerkMeshes) if (!da.has(id)) { scene.remove(m); m.userData.mats.forEach((x) => x.dispose()); dmPerkMeshes.delete(id); }
  // aufsammeln: daneben stehen (der Server prüft nach)
  { const v = vorrat.join(','), ich = mpActive && net.getPlayer(net.sessionId); if (ich && v !== dmVorratAlt) { dmVorratAlt = v; try { localStorage.setItem('fm.dmVorrat', v); } catch { /* privat */ } } }   // für die nächste Runde merken
  if ((dmNimmT -= dt) <= 0 && vorrat.length < 3 && perks && !mpFrozen && state === 'playing') {
    const fx = camera.position.x, fz = camera.position.z;
    perks.forEach((k, id) => {
      if (dmNimmT > 0) return;
      if (Math.hypot(k.x - fx, k.z - fz) < 2 && Math.abs(camera.position.y - STAND_HEIGHT - (k.y - 0.9)) < 2.5) { net.room.send('nimm', { id }); dmNimmT = 0.5; }
    });
  }
  // Rauch
  for (let i = dmRauchWolken.length - 1; i >= 0; i--) {
    const w = dmRauchWolken[i]; w.t += dt;
    const a = Math.min(1, w.t / 0.8) * Math.min(1, (w.dauer - w.t) / 2);
    for (const m of w.mats) m.opacity = Math.max(0, a * 0.85);
    w.grp.children.forEach((sp, j) => { sp.position.y += dt * 0.15 * ((j % 3) + 1); });
    if (w.t >= w.dauer) { scene.remove(w.grp); w.mats.forEach((m) => m.dispose()); dmRauchWolken.splice(i, 1); }
  }
  // Bargeld melden (alle 3 s, wenn es sich geändert hat)
  if ((dmKasseT -= dt) <= 0 && mpActive && net.room) {
    dmKasseT = 3;
    if (profile.coins !== dmKasseGemeldet) { dmKasseGemeldet = profile.coins; net.room.send('kasse', { kasse: profile.coins }); }
  }
  // Anzeige: Doping und Schild
  if ((dmHudT -= dt) <= 0) {
    dmHudT = 0.2;
    let el = $('dmPerkHud');
    if (!el) {
      el = document.createElement('div'); el.id = 'dmPerkHud';
      el.style.cssText = 'position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:50;color:#fff;font:700 15px system-ui;'
        + 'text-shadow:0 1px 3px #000;text-align:center;pointer-events:none;white-space:nowrap';
      document.body.append(el);
    }
    const me = mpActive ? net.getPlayer(net.sessionId) : null, zeilen = [];
    if (vorrat.length) zeilen.push(vorrat.map((v, i) => `[${i + 3}] ${DM_PERKS[v].icon}`).join(' &nbsp; '));
    if (me?.perk && DM_PERKS[me.perk]) zeilen.push(`${DM_PERKS[me.perk].icon} ${DM_PERKS[me.perk].name} · ${Math.ceil(me.perkT)} s`);
    if (!broom.active) zeilen.push(fly.shOn ? `🛡 Schild an · ${Math.ceil(fly.shT)} s` : fly.shCd > 0 ? `🛡 Schild lädt · ${Math.ceil(fly.shCd)} s` : '🛡 Q: Schild');
    const txt = zeilen.join('<br>');
    if (el.dataset.t !== txt) { el.innerHTML = txt; el.dataset.t = txt; }
    el.style.display = state === 'playing' ? 'block' : 'none';
  }
}
function dmExtrasAufraeumen(){
  for (const [, m] of dmPerkMeshes) { scene.remove(m); m.userData.mats.forEach((x) => x.dispose()); }
  dmPerkMeshes.clear();
  for (const w of dmRauchWolken) { scene.remove(w.grp); w.mats.forEach((m) => m.dispose()); }
  dmRauchWolken.length = 0;
  for (const id of ['dmPerkHud', 'dmUhr', 'dmTot', 'dmEnde']) $(id)?.remove();
  for (const [, m] of dmBeutel) scene.remove(m);
  dmBeutel.clear();
  dmPhase = ''; dmMoerder = ''; dmVorratAlt = null;
  $('dmWahl')?.remove();
  if (fly.shOn) shieldOff(false);
  dmKasseGemeldet = -1;
}

/** Schuss eines anderen Spielers: Farbklecks dort, wo sein Strahl die Karte trifft (in seiner Farbe). */
const _dmD = new THREE.Vector3();
function dmFremderKlecks(s, h){
  if (!kistenfeld) return;
  if (h?.face) kistenfeld.klecks(h.object, h.point, h.face.normal.clone().transformDirection(h.object.matrixWorld), farbIndex(s.id));
}

// ---------- Wer ist online: Lobby, Beitritts-Meldungen, Besucherzähler (src/presence.js) ----------
function showToast(text, kind){
  const box = $('toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast' + (kind === 'leave' ? ' leave' : ''); el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 700); }, 5000);
}
const presence = createPresence({
  url: net.defaultUrl(),
  onToast: showToast,
  onStats: ({ online, today, total }) => {
    const de = (n) => n.toLocaleString('de-DE');
    const txt = `🟢 ${de(online)} online · ${de(today)} heute · ${de(total)} gesamt`;
    document.querySelectorAll('.presence-line').forEach((el) => { el.textContent = txt; });
  },
});
setTimeout(() => presence.start(localStorage.getItem('rod.name') || ''), 1200);

// Debug-Hook für Screenshot-Automatik & Tests
window.__ROD__ = {
  worldColliders, dmGedeckt,
  camera, scene, renderer, arsenal, audio, music, player, damageFeedback, meleeAttack,
  crates, gameOver, broom, explore, touch, net,
  toast: showToast,
  zimmer, enterZimmer, zimmerAktion, get drohne(){return drohne;},
  profile, vehicles, cars, shops, race, startRaceTrack, switchVehicle, applyMyOutfit,
  balls, fly, remoteAvatars, spit, shieldOn, get flyerTemplate(){return tmplOf('soldat');},
  ap, pilot, autopilotOn, autopilotOff, friendList, ceilingAt,
  get exploreTeam(){return exploreTeam;},
  get pitch(){return pitch;},
  get gameMode(){return gameMode;},
  get grenades(){return grenades;},
  get score(){return score;},
  set score(v){ score = v; updateScore(); },
  get state(){return state;},
  set state(s){ state = s; setOverlay(); },
  spawnWave:startWave,
  loadMap(id) {
    loadMap(id);
    for (const e of enemies) scene.remove(e.g);
    enemies.length = 0;
    enemyMeshes.length = 0;
    wave = 0;
    startWave();
  },
  get currentMap() { return currentMapId; },
  get trackData() { return trackData; },
  get mapConfigs() { return MAP_CONFIGS; },
  groundAt: (x, z, fuss) => groundAt(x, z, fuss),          // Geländehöhe (Tests)
  deathmatch: () => startDeathmatch(),          // Deathmatch ohne Anmeldung starten (lokale Tests)
  get renderScale() { return renderer.getPixelRatio(); },   // aktuelle Pixelratio (adaptive Auflösung)
  get gpuMs() { return resCtl.avg; },                        // zuletzt gemessene GPU-Zeit je Bild (80-%-Wert)
  setRenderScale, warmUpGpu, get resCtl() { return resCtl; }, get nav() { return nav; },
  get yaw() { return yaw; }, set yaw(v) { yaw = v; },
  get mapBound() { return getMapBound(); },
  get mapBounds() { return getMapBounds(); },
  get obstacles() { return obstacles; },
  async equipWeapon(id) {
    await waffeNehmen(id);
  },
  // Posierte Kampf-Szene für Kritiker-Screenshots (Overlay aus, Feinde nah)
  demo(){
    document.getElementById('start').style.display='none';
    document.getElementById('banner').classList.remove('show');
    camera.position.set(4,1.7,20); camera.rotation.set(-0.05, Math.PI, 0, 'YXZ');
    makeEnemy(3,28); makeEnemy(-4,31); makeEnemy(9,33); makeEnemy(0,42);
    camera.updateMatrixWorld();
    arsenal.update(1/60, { speed: 0, grounded: true, sprinting: false, moving: false, aiming: false });
    renderFrame();
  },
  getStance: () => stance,
  setStance: (s) => setStance(s),
};
// Über DOM-Event auslösbar (Automations-evaluate läuft in isolierter Welt,
// sieht window.__ROD__ nicht — das DOM aber schon).
document.addEventListener('rod-demo', () => window.__ROD__.demo());
document.addEventListener('rod-play', () => { state = 'playing'; setOverlay(); onPlayStart(); });
document.addEventListener('rod-shoot', () => { arsenal.setTrigger(true); setTimeout(() => arsenal.setTrigger(false), 80); });
document.addEventListener('rod-ads', () => { ads = !ads; });
document.addEventListener('rod-reload', () => { arsenal.reload(); });
document.addEventListener('rod-melee', () => { meleeAttack(); });
document.addEventListener('rod-stance', (e) => {
  const target = e.detail?.stance || (stance === 'stand' ? 'crouch' : stance === 'crouch' ? 'prone' : 'stand');
  setStance(target);
});
document.addEventListener('rod-equip', async (e) => {
  const id = e.detail?.id || 'dsr50';
  await waffeNehmen(id);
});
document.addEventListener('rod-map', (e) => {
  const mapId = e.detail?.id || 'warehouse';
  window.__ROD__.loadMap(mapId);
});
document.addEventListener('rod-aimshoot', () => {
  const alive = enemies.filter(e=>!e.dead); if(!alive.length) return;
  alive.sort((a,b)=>a.g.position.distanceTo(camera.position)-b.g.position.distanceTo(camera.position));
  const t = alive[0].g.position.clone().setY(1.15*1.1); const d = t.sub(camera.position);
  yaw = Math.atan2(-d.x,-d.z); pitch = Math.atan2(d.y, Math.hypot(d.x,d.z));
  camera.rotation.set(pitch,yaw,0,'YXZ'); camera.updateMatrixWorld();
  arsenal.setTrigger(true); setTimeout(() => arsenal.setTrigger(false), 80);
});
// Nach jedem Frame Live-Status ins DOM (für Automations-Checks): Feinde/Score/HP
document.addEventListener('rod-mp', () => $('mpBtn').click());   // Mehrspieler verbinden (Test)
setInterval(() => { document.body.dataset.rod = JSON.stringify({
  state, enemies: enemies.filter(e=>!e.dead).length, total: enemies.length, score, hp: Math.round(player.hp),
  mp: mpActive, sid: net.sessionId||'', np: net.players ? net.players.size : 0, remotes: remoteAvatars.size,
  stance, playerH: +(player.height.toFixed(2)),
  vmTris: renderer.info.render.triangles, vmCalls: renderer.info.render.calls, adsT: arsenal.isAiming ? 1 : 0, weapon: arsenal.currentWeapon?.name || '' }); }, 120);
