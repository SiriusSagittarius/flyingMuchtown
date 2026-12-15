// Waffen 2: fertig animierte Waffen aus Sketchfab-Paketen. Arme, Waffe und Bewegungen (Ziehen,
// Schiessen, Nachladen, Anschauen) kommen aus einem Guss vom jeweiligen Kuenstler.
//
// Sven, 14.12.2026: "ich habe dir jetzt ein ganzes waffenarsenal geladen mit nachlade animation
// haenden und allem pipapo" - "aber nicht zu den anderen waffen packen ich will lieber ein 2tes
// waffen menue und am ende entscheiden welches besser ist".
//
// Darum ein eigenes Arsenal neben arsenal.js mit derselben Bedienung: main.js schaltet zwischen
// beiden um (Taste K, Waffenkammer 2 in armory2.js). Die GLB-Dateien baut tools/waffen2_bauen.py
// aus den entpackten Paketen in weapon/entpackt/.
//
// Lage im Bild: jede Waffe wird so hingestellt wie das RK-4 aus arsenal.js (gleiche Seelenachse,
// gleiche Neigung), in ihrer echten Laenge. Die Arme haengen am Modell und kommen mit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const PFAD = './assets/models/weapons2/';
const GLB_V = 1;

// RK-4 in Ruhe (defs.js hipPos/hipRot, gemessen mit pruef/refmass.html): die Seelenachse geht in der
// Augenebene durch SEELE_PUNKT und zeigt nach SEELE_DREH (Euler XYZ wie hipRot).
const SEELE_PUNKT = [0.097, -0.137, 0];
const SEELE_DREH = [0.17, 0.07, -0.1];
const SCHAFT_HINTEN = 0.06;     // so weit ragt der Schaft hinter die Augenebene (m)
const AUGE_VOR_SCHAFT = 0.14;   // beim Zielen: Auge so weit vor dem Schaftende (m)
const VM_FOV = 60;              // wie viewmodel.js

const ARM_MAT = /arm|hand|glove|sleeve|knuckle/i;
// Knotennamen nach three.js (Punkte fallen weg: "arm.L_02" -> "armL_02")
const SCHULTER_L = /^(L_arm_\d+|upperarm_l_\d+|upperarm_LL_\d+|LeftShoulder1_\d+|UpArm_L_\d+|LeftArm_\d+|armL_\d+)$/;
const SCHULTER_R = /^(R_arm_\d+|upperarm_r_\d+|upperarm_LR_\d+|RightShoulder1_\d+|UpArm_R_\d+|RightArm_\d+|armR_\d+)$/;

/* ---------------------------------------------------------------------------------------------- */
/*  Katalog                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

const DJ = { autor: 'DJMaesen', profil: 'https://sketchfab.com/bumstrum' };
const SF = 'https://sketchfab.com/3d-models/';

/*
 * clips: Name im Spiel -> Quelle.
 *   Zahl oder [von, bis] in Sekunden: Ausschnitt aus dem einen langen Clip "allanims"
 *   'Name' oder { clip: 'Name', tempo, ende: true }: eigener Clip des Pakets (ruhige Enden werden
 *   abgeschnitten; ende: true = nur das letzte Bild, als stehende Haltung)
 * Pflicht sind idle, fire und reload. Fehlt reloadEmpty, wird reload genommen.
 * ereignisse: Anteile der Nachladezeit fuer die Geraeusche (Magazin raus, rein, Verschluss).
 */
export const WAFFEN2 = [
  {
    id: 'w2_ak', name: 'AK', rolle: 'Sturmgewehr', datei: 'w2_ak', laenge: 0.88,
    titel: 'fps AK animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'fps-ak-animated-b0b1bae40337449189483f6187cf7af7',
    clips: { idle: 0, fire: [0, 0.23], reloadEmpty: [0.27, 3.23], reload: [3.27, 5.07], inspect: [5.1, 6.6], draw: [7.4, 8.1] },
    werte: { rpm: 600, magSize: 30, reserve: 180, damage: 38, sound: 'an94', camKick: 1.3 },
  },
  {
    id: 'w2_karabiner', name: 'Karabiner', rolle: 'Karabiner', datei: 'w2_karabiner', laenge: 0.84,
    titel: 'fps animated carbine', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'fps-animated-carbine-62977bb4c53047a185b9f3a0cdf56b87',
    clips: { idle: 0, fire: [0, 0.2], reloadEmpty: [0.3, 2.27], reload: [2.3, 4.47], inspect: [4.5, 5.9], draw: [6.83, 7.4] },
    werte: { rpm: 750, magSize: 30, reserve: 210, damage: 33, sound: 'm27' },
  },
  {
    id: 'w2_kampfgewehr', name: 'Kampfgewehr', rolle: 'Kampfgewehr', datei: 'w2_kampfgewehr', laenge: 1.0,
    titel: 'battle rifle animated', ...DJ, lizenz: 'CC-BY-SA-4.0', quelle: SF + 'battle-rifle-animated-83307e082fe14162960712d22d25b5e4',
    clips: { idle: 0, fire: [0, 0.23], reloadEmpty: [0.27, 2.93], reload: [2.97, 5.0], inspect: [5.03, 6.6], draw: [7.63, 8.3] },
    werte: { rpm: 500, magSize: 20, reserve: 120, damage: 48, sound: 'sa58', camKick: 1.5 },
  },
  {
    id: 'w2_sniper', name: 'Scharfschütze', rolle: 'Scharfschützengewehr', datei: 'w2_sniper', laenge: 1.15,
    titel: 'sniper animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'sniper-animated-eae1ba5b43ae4bc89b0647fb5d8a2d27',
    clips: { idle: 0, fire: [0, 0.37], reloadEmpty: [0.4, 2.0], reload: [2.03, 3.83], inspect: [3.87, 4.73], draw: [5.53, 6.5] },
    werte: { rpm: 50, magSize: 10, reserve: 40, damage: 140, sound: 'sa58', camKick: 3, fireMode: 'semi', scope: true },
  },
  {
    id: 'w2_sniper2', name: 'Scharfschütze II', rolle: 'Scharfschützengewehr', datei: 'w2_sniper2', laenge: 1.15,
    titel: 'sniper animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'sniper-animated-b48999a250b2433da59f705c371a49b2',
    clips: { idle: 0, fire: [0, 0.33], reloadEmpty: [0.33, 1.6], reload: [1.63, 3.23], inspect: [3.27, 4.9], draw: [6.03, 6.67] },
    werte: { rpm: 50, magSize: 10, reserve: 40, damage: 140, sound: 'sa58', camKick: 3, fireMode: 'semi', scope: true },
  },
  {
    id: 'w2_granatwerfer', name: 'Granatwerfer', rolle: 'Granatwerfer', datei: 'w2_granatwerfer', laenge: 0.7,
    // kurz und dick (Trommel, Leuchtpunkt oben): tiefer und weiter vorne als die Gewehre
    lage: { x: 0.08, y: -0.16, nick: 0.02 }, hinten: -0.25, visierAbzug: 0.03,
    titel: 'Grenadelauncher animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'grenadelauncher-animated-f05bbd6934c84c1eac6053e0513e3b16',
    clips: { idle: 0, fire: [0, 0.47], reload: [0.47, 7.1], inspect: [7.13, 8.83], draw: [9.53, 10.07] },
    ereignisse: { magout: 0.1, magin: 0.8, bolt: 0.93 },
    werte: { rpm: 90, magSize: 6, reserve: 24, damage: 120, sound: 'schrot', camKick: 2.2, fireMode: 'semi' },
  },
  {
    id: 'w2_lmg', name: 'LMG', rolle: 'Leichtes MG', datei: 'w2_lmg', laenge: 1.05,
    titel: 'LMG animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'lmg-animated-50d67a9e586148a49c086fe3127e7abb',
    clips: { idle: 0, fire: [0, 0.2], reload: [0.2, 6.2] },
    werte: { rpm: 750, magSize: 100, reserve: 300, damage: 34, sound: 'mg', camKick: 1.1 },
  },
  {
    id: 'w2_minigun', name: 'Minigun', rolle: 'Drehrohr-MG', datei: 'w2_minigun', laenge: 0.95,
    // wird an den Tragegriffen oben gehalten: tief an der Huefte, fast waagerecht
    lage: { y: -0.11, nick: -0.1, x: 0.03 }, hinten: -0.02, visierAbzug: 0.06,
    titel: 'Minigun animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'minigun-animated-e5dbbb2d2e594ebfac33d82d65a97380',
    clips: { idle: 0, fire: [0, 0.2], reload: [2.0, 6.0] },
    werte: { rpm: 1500, magSize: 200, reserve: 400, damage: 22, sound: 'mg', camKick: 0.6 },
  },
  {
    id: 'w2_aks74u', name: 'AKS-74U', rolle: 'Kurzes Sturmgewehr', datei: 'w2_aks74u', laenge: 0.73,
    titel: 'Animated AKs-74u', autor: 'Vlasov Daniil', profil: 'https://sketchfab.com/dan741vlasov',
    lizenz: 'CC-BY-4.0', quelle: SF + 'animated-aks-74u-34220aaa62e44b34b7d5ac30701f2b5f',
    clips: {
      idle: { clip: 'armature|Put_in', ende: true }, draw: 'armature|Put_in', fire: 'armature|Fire_single',
      reload: 'armature|Reload_t', reloadEmpty: 'armature|Reload_f', inspect: 'armature|Fire_mode_select',
    },
    werte: { rpm: 700, magSize: 30, reserve: 180, damage: 34, sound: 'an94', camKick: 1.2 },
  },
  {
    id: 'w2_m16', name: 'Sturmgewehr', rolle: 'Sturmgewehr', datei: 'w2_m16', laenge: 0.99,
    titel: 'Animated Rifle', autor: 'JUST', profil: 'https://sketchfab.com/teenjust500',
    lizenz: 'CC-BY-4.0', quelle: SF + 'animated-rifle-fabbdb28933b4209a49405a6d7842490',
    clips: {
      idle: { clip: 'Armature|Take', ende: true }, draw: 'Armature|Take', fire: 'Armature|Shoot',
      reload: { clip: 'Armature|Reload', tempo: 1.3 }, inspect: 'Armature|Watch',
    },
    werte: { rpm: 700, magSize: 30, reserve: 210, damage: 35, sound: 'm27' },
  },
  {
    id: 'w2_m4', name: 'M4', rolle: 'Karabiner', datei: 'w2_m4', laenge: 0.84,
    titel: 'M4 - FPS Weapon Animations Pack (v.1)', autor: 'BarcodeGames', profil: 'https://sketchfab.com/barcodegames',
    lizenz: 'CC-BY-4.0', quelle: SF + 'm4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef',
    clips: { idle: { clip: 'Fire', anfang: true }, draw: 'Draw', fire: 'Fire', reload: 'Reload', reloadEmpty: 'Reload_Empty' },
    ohne: /^(Mag2|Bullet)/,
    werte: { rpm: 800, magSize: 30, reserve: 210, damage: 33, sound: 'xm8' },
  },
  {
    id: 'w2_vector', name: 'Vector', rolle: 'Maschinenpistole', klasse: 'secondary', datei: 'w2_vector', laenge: 0.62,
    titel: 'Kriss Vector Animated( Free)', autor: 'BarcodeGame', profil: 'https://sketchfab.com/barcodegame',
    lizenz: 'CC-BY-4.0', quelle: SF + 'kriss-vector-animated-free-54530c888cfd4ae7aab3c3852b229c7e',
    clips: { idle: { clip: 'Shoot', anfang: true }, draw: 'Draw', fire: 'Shoot', reload: 'Reload' },
    werte: { rpm: 1100, magSize: 25, reserve: 175, damage: 24, sound: 'kard', camKick: 0.7 },
  },
  {
    id: 'w2_mp', name: 'MP', rolle: 'Maschinenpistole', klasse: 'secondary', datei: 'w2_mp', laenge: 0.62,
    titel: 'SMG FPS Animations', autor: 'Cransh', profil: 'https://sketchfab.com/ccransh',
    lizenz: 'CC-BY-4.0', quelle: SF + 'smg-fps-animations-ca37ea9148dc4fcc9cc632175d311b23',
    clips: {
      idle: 'Rig|KDW_DPose_Idle', draw: 'Rig|KDW_Draw', fire: 'Rig|KDW_Shot', reload: 'Rig|KDW_Reload_fast',
      reloadEmpty: 'Rig|KDW_Reload_full', inspect: 'Rig|KDW_Ispect', walk: 'Rig|KDW_Walk', run: 'Rig|KDW_Run',
    },
    werte: { rpm: 900, magSize: 30, reserve: 180, damage: 26, sound: 'kard', camKick: 0.8 },
  },
  // Die beiden NC-Pakete (nicht kommerziell): Sven, 14.12.2026: "solange ich sie kostenlos nutzen
  // kann moechte ich das auch". Sobald das Spiel Geld bringt (auch Werbung), muessen sie raus.
  {
    id: 'w2_sturm2', name: 'M16', rolle: 'Sturmgewehr', datei: 'w2_sturm2', laenge: 1.0,
    // Paketfehler: Gewehr 100-mal zu gross und neben den Haenden. Das Skelett ist dasselbe wie beim
    // "Sturmgewehr" (w2_m16), darum wird der Abzug an dieselbe Stelle geschoben wie dort.
    waffeSkala: 0.01, waffeVersatz: [-0.155, 9.79, 1.26],
    titel: 'Animated Assault Rifle', autor: 'JUST', profil: 'https://sketchfab.com/teenjust500',
    lizenz: 'CC-BY-NC-4.0', quelle: SF + 'animated-assault-rifle-46a12c6d46fe488191d4b08db97d2d2e',
    clips: {
      idle: { clip: 'Armature|Take', ende: true }, draw: 'Armature|Take', fire: 'Armature|Shoot',
      reload: { clip: 'Armature|Reload', tempo: 1.3 }, inspect: 'Armature|Watch',
    },
    werte: { rpm: 750, magSize: 30, reserve: 210, damage: 34, sound: 'xm8' },
  },
  {
    id: 'w2_schrot', name: 'Schrotflinte', rolle: 'Schrotflinte', datei: 'w2_schrot', laenge: 1.0,
    // Paketfehler: Flinte 10.000-mal zu gross und verkehrt herum (der Vorderschaft-Knochen liegt vorne,
    // die Punkte des Vorderschafts hinten)
    waffeSkala: 0.0001, waffeDrehY: Math.PI,
    lage: { y: -0.015, nick: -0.06 },   // etwas tiefer, sonst liegt die Hand am Vorderschaft auf dem Fadenkreuz
    titel: 'Shotgun Animated', ...DJ, lizenz: 'CC-BY-NC-4.0', quelle: SF + 'shotgun-animated-963e540358b84ca9b72a5e4d59acd57c',
    clips: {
      idle: { clip: 'Armature|Weild', ende: true }, draw: 'Armature|Weild', fire: 'Armature|Fire',
      reloadStart: 'Armature|PriorToReload', reloadEins: 'Armature|ReloadOne', reloadSchluss: 'Armature|ReloadLastOne',
    },
    patronenweise: true,
    projectile: { type: 'kugel', pellets: 8, spread: 0.06 },   // sichtbares Schrot wie bei den Flinten aus Waffenkammer 1
    werte: { rpm: 70, magSize: 7, reserve: 42, damage: 110, sound: 'schrot', camKick: 2.4, fireMode: 'semi' },
  },
];

for (const w of WAFFEN2) {
  const v = w.werte;
  Object.assign(w, {
    class: w.klasse ?? 'primary', role: w.rolle,
    magazineSize: v.magSize, reserveAmmo: v.reserve, roundsPerMinute: v.rpm, damage: v.damage,
    fireMode: v.fireMode ?? 'auto', sound: v.sound ?? 'rifle', camKick: v.camKick ?? 1,
    flashScale: v.flashScale ?? 1, melee: false, waffen2: true,
    scope: v.scope ? { zoomFov: 12, overlay: '' } : null,
    credit: `"${w.titel}" (${w.quelle}) von ${w.autor} (${w.profil}), Lizenz ${w.lizenz}`,
  });
}

/* ---------------------------------------------------------------------------------------------- */
/*  Clips                                                                                         */
/* ---------------------------------------------------------------------------------------------- */

/** Ausschnitt [t0, t1] eines Clips, neu abgetastet (keine Spur geht verloren). */
function schnitt(clip, name, t0, t1, fps = 30) {
  const n = Math.max(2, Math.round((t1 - t0) * fps) + 1);
  const tracks = [];
  for (const tr of clip.tracks) {
    const ip = tr.createInterpolant();
    const groesse = tr.getValueSize();
    const times = new Float32Array(n);
    const values = new Float32Array(n * groesse);
    for (let i = 0; i < n; i++) {
      const t = t0 + (t1 - t0) * (i / (n - 1));
      times[i] = t - t0;
      values.set(ip.evaluate(t), i * groesse);
    }
    tracks.push(new tr.constructor(tr.name, times, values));
  }
  return new THREE.AnimationClip(name, -1, tracks);
}

/** Zeitspanne, in der sich in einem Clip ueberhaupt etwas bewegt. */
function bewegteSpanne(clip) {
  let von = Infinity, bis = -Infinity;
  for (const tr of clip.tracks) {
    const g = tr.getValueSize(), v = tr.values, n = tr.times.length;
    if (n < 2) continue;
    const gleich = (a, b) => { for (let k = 0; k < g; k++) if (Math.abs(v[a * g + k] - v[b * g + k]) > 1e-4) return false; return true; };
    let i = 1; while (i < n && gleich(i, 0)) i++;
    if (i >= n) continue;
    let j = n - 2; while (j >= 0 && gleich(j, n - 1)) j--;
    von = Math.min(von, tr.times[i - 1]);
    bis = Math.max(bis, tr.times[j + 1]);
  }
  return von < bis ? [von, bis] : [0, clip.duration];
}

/** Wie weit die Haltung zur Zeit t von der zur Zeit ref abweicht (Summe der Drehwinkel). */
function abweichung(clip, t, ref) {
  let summe = 0;
  for (const tr of clip.tracks) {
    if (!(tr instanceof THREE.QuaternionKeyframeTrack)) continue;
    const ip = tr.createInterpolant();
    const a = Array.from(ip.evaluate(t)), b = ip.evaluate(ref);
    const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
    summe += 2 * Math.acos(Math.min(1, d));
  }
  return summe;
}

function bauClips(gltf, cfg) {
  const quellen = gltf.animations;
  const lang = quellen.length === 1 ? quellen[0] : null;
  const out = {};
  for (const [name, q] of Object.entries(cfg.clips)) {
    let clip = null, tempo = 1;
    if (typeof q === 'number') clip = schnitt(lang, name, q, q + 1 / 30);
    else if (Array.isArray(q) && name === 'draw') {
      // Der Abschnitt beginnt in Ruhehaltung, faellt kurz weg und kommt hoch: erst ab dem tiefsten Punkt
      const ruhe = typeof cfg.clips.idle === 'number' ? cfg.clips.idle : 0;
      let best = q[0], weit = -1;
      for (let t = q[0]; t < q[0] + (q[1] - q[0]) * 0.6; t += 1 / 30) {
        const d = abweichung(lang, t, ruhe);
        if (d > weit) { weit = d; best = t; }
      }
      clip = schnitt(lang, name, best, q[1]);
    } else if (Array.isArray(q)) clip = schnitt(lang, name, q[0], q[1]);
    else {
      const o = typeof q === 'string' ? { clip: q } : q;
      const src = quellen.find((c) => c.name === o.clip);
      if (!src) { console.warn(`[waffen2] ${cfg.id}: Clip ${o.clip} fehlt`); continue; }
      const [von, bis] = bewegteSpanne(src);
      if (o.ende) clip = schnitt(src, name, bis, bis + 1 / 30);
      else if (o.anfang) clip = schnitt(src, name, von, von + 1 / 30);
      else clip = schnitt(src, name, Math.max(0, von - 1 / 30), bis);
      tempo = o.tempo ?? 1;
    }
    out[name] = { clip, tempo };
  }
  if (!out.reloadEmpty && out.reload) out.reloadEmpty = out.reload;
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/*  Vermessen: wo liegt die Waffe im Modell, wie kommt sie ins Bild                               */
/* ---------------------------------------------------------------------------------------------- */

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _m = new THREE.Matrix4();

function vermesse(root, cfg) {
  root.updateMatrixWorld(true);
  const waffe = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some((m) => ARM_MAT.test(m.name || '')) || ARM_MAT.test(o.name)) return;
    if (cfg.ohne && cfg.ohne.test(o.name)) return;
    waffe.push(o);
  });
  // Punkte der Waffe im Modellraum (mit Skelett), hoechstens ~40.000
  const pts = [], wo = [];
  const gesamt = waffe.reduce((s, m) => s + m.geometry.attributes.position.count, 0);
  const schritt = Math.max(1, Math.floor(gesamt / 40000));
  for (let mi = 0; mi < waffe.length; mi++) {
    const m = waffe[mi], n = m.geometry.attributes.position.count;
    for (let i = 0; i < n; i += schritt) {
      m.getVertexPosition(i, _v).applyMatrix4(m.matrixWorld);
      pts.push(_v.x, _v.y, _v.z);
      wo.push(mi, i);
    }
  }
  // Ausreisser weg: Teile, die weit ab geparkt sind (z. B. Patronen oder Ersatzmagazine im Paket)
  let N = pts.length / 3;
  {
    const grenzen = [0, 1, 2].map((k) => {
      const w = new Float32Array(N);
      for (let i = 0; i < N; i++) w[i] = pts[i * 3 + k];
      w.sort();
      const lo = w[Math.floor(N * 0.003)], hi = w[Math.ceil(N * 0.997) - 1], rand = (hi - lo) * 0.05;
      return [lo - rand, hi + rand];
    });
    const behalten = [], wo2 = [];
    for (let i = 0; i < N; i++) {
      let gut = true;
      for (let k = 0; k < 3; k++) { const x = pts[i * 3 + k]; if (x < grenzen[k][0] || x > grenzen[k][1]) gut = false; }
      if (gut) { behalten.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]); wo2.push(wo[i * 2], wo[i * 2 + 1]); }
    }
    pts.length = 0; pts.push(...behalten);
    wo.length = 0; wo.push(...wo2);
    N = pts.length / 3;
  }
  const P = (i, out) => out.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
  const box = new THREE.Box3();
  for (let i = 0; i < N; i++) box.expandByPoint(P(i, _v));
  const groesse = box.getSize(new THREE.Vector3()), mitte = box.getCenter(new THREE.Vector3());

  // Laengsachse und Richtung: weg von den Schultern
  const achse = new THREE.Vector3();
  if (cfg.vor) achse.fromArray(cfg.vor);
  else {
    if (groesse.x > groesse.z) achse.set(1, 0, 0); else achse.set(0, 0, 1);
    let sl = null, sr = null;
    root.traverse((o) => { if (!sl && SCHULTER_L.test(o.name)) sl = o; if (!sr && SCHULTER_R.test(o.name)) sr = o; });
    const hinten = sl && sr
      ? sl.getWorldPosition(new THREE.Vector3()).add(sr.getWorldPosition(_w)).multiplyScalar(0.5)
      : null;
    if (hinten && hinten.dot(achse) > mitte.dot(achse)) achse.negate();
  }
  let tmin = Infinity, tmax = -Infinity;
  for (let i = 0; i < N; i++) { const t = P(i, _v).dot(achse); tmin = Math.min(tmin, t); tmax = Math.max(tmax, t); }
  const L = tmax - tmin;
  const schwerpunkt = (a, b) => {
    const s = new THREE.Vector3(); let k = 0;
    for (let i = 0; i < N; i++) { const t = (P(i, _v).dot(achse) - tmin) / L; if (t >= a && t <= b) { s.add(_v); k++; } }
    return k ? s.multiplyScalar(1 / k) : null;
  };
  const muendung = schwerpunkt(0.985, 1.0);
  const lauf = schwerpunkt(0.7, 0.8) ?? schwerpunkt(0.5, 0.9);
  const vor = muendung.clone().sub(lauf).normalize();
  if (!(vor.dot(achse) > 0.8)) vor.copy(achse);   // verbogene Schwerpunkte: Achse nehmen
  const oben = new THREE.Vector3(0, 1, 0).addScaledVector(vor, -vor.y).normalize();
  const rechts = new THREE.Vector3().crossVectors(vor, oben);

  // Laenge entlang der Seele, Visierhoehe ueber der Seele (Modellmass)
  let hinterst = 0, visier = -Infinity, seite = 0, seiteN = 0;
  for (let i = 0; i < N; i++) {
    _w.subVectors(P(i, _v), muendung);
    const t = _w.dot(vor);
    hinterst = Math.min(hinterst, t);
  }
  const Lb = -hinterst;
  for (let i = 0; i < N; i++) {
    _w.subVectors(P(i, _v), muendung);
    const u = (_w.dot(vor) + Lb) / Lb;   // 0 hinten, 1 vorne
    if (u > 0.3 && u < 0.65) { visier = Math.max(visier, _w.dot(oben)); seite += _w.dot(rechts); seiteN++; }
  }
  const s = cfg.laenge / Lb;
  const visierH = Math.max(0.02, visier * s - (cfg.visierAbzug ?? 0.012));
  const visierX = seiteN ? (seite / seiteN) * s : 0;

  // Drehung Modell -> Kamera: Waffenrahmen (rechts, oben, hinten) auf die Ziellage
  const quelle = new THREE.Quaternion().setFromRotationMatrix(
    _m.makeBasis(rechts, oben, vor.clone().negate()));
  const lage = cfg.lage ?? {};
  _e.set(SEELE_DREH[0] + (lage.nick ?? 0), SEELE_DREH[1] + (lage.gier ?? 0), SEELE_DREH[2] + (lage.roll ?? 0), 'XYZ');
  const ziel = new THREE.Quaternion().setFromEuler(_e);
  const quelleInv = quelle.clone().invert();

  const huefte = { quat: ziel.clone().multiply(quelleInv), pos: new THREE.Vector3() };
  const D = new THREE.Vector3(0, 0, -1).applyQuaternion(ziel);
  const B0 = new THREE.Vector3(SEELE_PUNKT[0] + (lage.x ?? 0), SEELE_PUNKT[1] + (lage.y ?? 0), SEELE_PUNKT[2] + (lage.z ?? 0));
  const muendungZiel = B0.clone().addScaledVector(D, cfg.laenge - (cfg.hinten ?? SCHAFT_HINTEN));
  huefte.pos.copy(muendungZiel).sub(muendung.clone().multiplyScalar(s).applyQuaternion(huefte.quat));

  // Zielen: Seele genau nach vorne, Visierlinie durchs Auge
  const ads = cfg.ads ?? {};
  const zielen = { quat: quelleInv.clone(), pos: new THREE.Vector3() };
  const muendungAds = new THREE.Vector3(-visierX + (ads.x ?? 0), -visierH + (ads.y ?? 0),
    -(cfg.laenge - AUGE_VOR_SCHAFT) + (ads.z ?? 0));
  zielen.pos.copy(muendungAds).sub(muendung.clone().multiplyScalar(s).applyQuaternion(zielen.quat));

  // Knochen, der die Muendung traegt (fuers Muendungsfeuer)
  let best = Infinity, traeger = null;
  for (let i = 0; i < N; i++) {
    const d = P(i, _v).distanceToSquared(muendung);
    if (d < best) { best = d; traeger = i; }
  }
  const mesh = waffe[wo[traeger * 2]], vi = wo[traeger * 2 + 1];
  let knochen = mesh;
  if (mesh.isSkinnedMesh) {
    const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
    let k = 0, g = -1;
    for (let c = 0; c < 4; c++) { const ww = sw.getComponent(vi, c); if (ww > g) { g = ww; k = si.getComponent(vi, c); } }
    knochen = mesh.skeleton.bones[k] ?? mesh;
  }
  knochen.updateWorldMatrix(true, false);
  const inv = knochen.matrixWorld.clone().invert();
  const feuerLokal = muendung.clone().applyMatrix4(inv);
  const feuerRichtung = vor.clone().transformDirection(inv);
  const knochenMass = knochen.getWorldScale(new THREE.Vector3()).x;

  return {
    s, Lb, achse: achse.toArray(), huefte, zielen, knochen, feuerLokal, feuerRichtung, feuerMass: 1 / (s * knochenMass),
    visierH, mitteKamera: muendungZiel.clone().addScaledVector(D, -cfg.laenge * 0.6),
  };
}

/* ---------------------------------------------------------------------------------------------- */
/*  Arsenal                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

const IDLE_INSPECT_AFTER = 7;
const smooth = (x) => x * x * (3 - 2 * x);
const nah = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

let _loader = null;
const loader = () => (_loader ??= new GLTFLoader());

export class Arsenal2 {
  /**
   * renderer, camera, audioManager, onShotFired wie bei Arsenal.
   * vorlage: das erste Arsenal (Umgebungslicht und Zielfernrohr-Bild werden geteilt).
   * feuerBauer: makeMuzzleFlash aus arsenal.js (gleiches Muendungsfeuer wie dort).
   */
  constructor({ renderer, camera, audioManager, onShotFired = null, vorlage = null, feuerBauer = null }) {
    this.renderer = renderer;
    this.camera = camera;
    this.audio = audioManager;
    this.onShotFired = onShotFired;
    this.vorlage = vorlage;
    this.feuerBauer = feuerBauer;
    this.loadout = { primary: 'w2_ak', secondary: 'w2_vector' };
    this.slots = new Map();
    this.activeId = null;
    this.activeSlot = null;
    this.ready = false;
    this.loading = false;
    this.triggerHeld = false;
    this.meleeT = 0;
    this.meleeDur = 0.45;
    this.adsT = 0;
    this.sprintT = 0;
    this.idleT = 0;
    this.aufsatzWahl = {};
    this._ladend = new Map();
    this._kick = { z: 0, p: 0, vz: 0, vp: 0 };
    this._sway = { x: 0, y: 0 };
    this._bob = 0;
    this._blick = null;
    const self = this;
    this.vm = {
      get active() { return Boolean(self.activeSlot); },
      get adsT() { return self.adsT; },
      muzzleWorld: (out) => self._muendungWelt(out),
    };
  }

  weaponsOfClass(cls) { return WAFFEN2.filter((w) => w.class === cls && !w.unavailable); }
  findWeapon(id) { return WAFFEN2.find((w) => w.id === id) ?? null; }
  aufsaetzeVon() { return {}; }
  async setAufsaetze() { /* die Pakete haben keine Aufsatzplaetze */ }

  async init() {
    if (this.ready) return;
    const viewScene = new THREE.Scene();
    const viewCamera = new THREE.PerspectiveCamera(VM_FOV, this.camera.aspect, 0.01, 20);
    viewScene.add(viewCamera);
    // dieselben Lichter wie lite.js createViewmodel, damit beide Arsenale gleich beleuchtet sind
    for (const [col, int, dir] of [
      ['#ffd9b0', 2.2, [-0.45, 0.75, 0.55]], ['#9ec4ff', 0.55, [0.6, -0.15, 0.5]],
      ['#ffb070', 1.3, [0.2, 0.35, -0.9]], ['#ff9a5c', 0.45, [-0.2, -0.86, 0.47]],
    ]) {
      const l = new THREE.DirectionalLight(col, int);
      l.position.fromArray(dir);
      l.target.position.set(0, 0, 0);
      viewCamera.add(l, l.target);
    }
    viewScene.add(new THREE.HemisphereLight('#8ea0cc', '#3a2c26', 0.35));
    const env = this.vorlage?.vmCtx?.viewScene?.environment;
    if (env) { viewScene.environment = env; viewScene.environmentIntensity = 0.5; }
    this.flashLight = new THREE.PointLight('#ffb35c', 0, 1.6, 2);
    viewScene.add(this.flashLight);
    this.vmCtx = { viewScene, viewCamera };
    this.ready = true;
  }

  /** Laedt eine Waffe (einmal) und legt ihren Platz an. */
  async loadWeapon(id) {
    const have = this.slots.get(id);
    if (have) return have;
    const w = this.findWeapon(id);
    if (!w || w.unavailable) return null;
    if (!this.ready) await this.init();
    if (this._ladend.has(id)) return this._ladend.get(id);
    const p = this._lade(w).catch((err) => {
      console.warn(`[waffen2] ${w.name} nicht geladen:`, err?.message ?? err);
      w.unavailable = true;
      return null;
    }).finally(() => this._ladend.delete(id));
    this._ladend.set(id, p);
    return p;
  }

  async _lade(w) {
    const gltf = await loader().loadAsync(`${PFAD}${w.datei}.glb?v=${GLB_V}`);
    const root = gltf.scene;
    root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
    // Manche Pakete haben die Waffe 100-mal zu gross exportiert (die Arme stimmen): dann hier verkleinern
    if (w.waffeSkala) {
      root.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.some((m) => ARM_MAT.test(m.name || ''))) return;
        o.geometry.scale(w.waffeSkala, w.waffeSkala, w.waffeSkala);
        if (w.waffeDrehY) o.geometry.rotateY(w.waffeDrehY);
        if (w.waffeVersatz) o.geometry.translate(...w.waffeVersatz);
      });
    }
    const mixer = new THREE.AnimationMixer(root);
    const clips = bauClips(gltf, w);
    const aktionen = {};
    for (const [name, c] of Object.entries(clips)) {
      const a = mixer.clipAction(c.clip);
      a.tempo = c.tempo;
      aktionen[name] = a;
    }
    // Ruhehaltung anlegen und vermessen
    aktionen.idle.play();
    mixer.update(0);
    const mass = vermesse(root, w);

    const halter = new THREE.Group();
    halter.name = `waffen2-${w.id}`;
    halter.scale.setScalar(mass.s);
    halter.add(root);
    const fuehrung = new THREE.Group();
    fuehrung.add(halter);
    fuehrung.visible = false;
    this.vmCtx.viewCamera.add(fuehrung);

    const entry = { group: null, root, halter, fuehrung, mixer, aktionen, mass, muzzle: mass.feuerLokal };
    let flash = null;
    if (this.feuerBauer) {
      flash = this.feuerBauer({ muzzle: mass.feuerLokal, group: mass.knochen }, w.flashScale ?? 1);
      flash.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), mass.feuerRichtung);
      flash.mass = mass.feuerMass;
    }
    if (w.scope && this.vorlage?.scopeOverlayUrl) w.scope.overlay = this.vorlage.scopeOverlayUrl;
    const state = {
      mag: w.magazineSize, reserve: w.reserveAmmo, cooldown: 0, shots: 0, latch: false,
      reloading: false, reloadEnd: 0, autoT: 0,
    };
    const slot = { definition: w, def: w, entry, state, flash, anim: { name: null, rest: 0, t: 0, dauer: 0, folge: null } };
    this.slots.set(w.id, slot);
    this._spiele(slot, 'idle', 0);
    return slot;
  }

  /* ---------------- Animationen ---------------- */

  _spiele(slot, name, fade = 0.12) {
    const A = slot.entry.aktionen;
    const neu = A[name];
    if (!neu) return 0;
    const an = slot.anim;
    const alt = an.name ? A[an.name] : null;
    const schleife = name === 'idle' || name === 'walk' || name === 'run';
    neu.reset();
    neu.enabled = true;
    neu.setEffectiveTimeScale(neu.tempo ?? 1);
    neu.setEffectiveWeight(1);
    neu.setLoop(schleife ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    neu.clampWhenFinished = true;
    neu.play();
    if (alt && alt !== neu) {
      if (fade > 0) alt.crossFadeTo(neu, fade, false);
      else alt.stop();
    }
    an.name = name;
    an.t = 0;
    an.dauer = schleife ? Infinity : neu.getClip().duration / (neu.tempo ?? 1);
    an.rest = an.dauer;
    return an.dauer;
  }

  _basis(slot) {
    const A = slot.entry.aktionen;
    if (this.sprintT > 0.5 && A.run) return 'run';
    if (this._laeuft && A.walk && this.adsT < 0.3) return 'walk';
    return 'idle';
  }

  /* ---------------- Bedienung ---------------- */

  equip(weaponId, silent = false) {
    const slot = this.slots.get(weaponId);
    if (!slot) return;
    if (this.activeSlot) {
      this.activeSlot.state.reloading = false;
      this.activeSlot.entry.fuehrung.visible = false;
      if (this.activeSlot.flash) this.activeSlot.flash.group.visible = false;
    }
    this.activeId = weaponId;
    this.activeSlot = slot;
    slot.entry.fuehrung.visible = true;
    slot.anim.folge = null;
    if (!this._spiele(slot, 'draw', 0.05)) this._spiele(slot, 'idle', 0);
    this.meleeT = 0;
    this.idleT = 0;
    if (!silent) this.audio?.play?.('knife', { volume: 0.4, pitch: 1.3 });
  }

  switchSlot(slotType = 'primary') {
    const id = slotType === 'primary' ? this.loadout.primary : this.loadout.secondary;
    if (id === this.activeId) return;
    if (this.slots.has(id)) { this.equip(id); return; }
    this.loadWeapon(id).then((s) => { if (s) this.equip(id); });
  }

  toggleSlot() {
    this.switchSlot(this.activeId === this.loadout.primary ? 'secondary' : 'primary');
  }

  setTrigger(held) {
    this.triggerHeld = Boolean(held);
    if (!held && this.activeSlot) this.activeSlot.state.latch = false;
  }

  cycleCamo() { return null; }
  resetActions() { /* nichts zu tun */ }

  refill() {
    for (const s of this.slots.values()) {
      s.state.mag = s.definition.magazineSize;
      s.state.reserve = s.definition.reserveAmmo;
      s.state.reloading = false;
    }
  }

  resupply() {
    let got = false;
    for (const s of this.slots.values()) {
      if (s.state.reserve >= s.definition.reserveAmmo) continue;
      s.state.reserve = s.definition.reserveAmmo;
      got = true;
    }
    return got;
  }

  reload() {
    const s = this.activeSlot;
    if (!s) return;
    const st = s.state, w = s.definition;
    if (st.reloading || st.mag >= w.magazineSize || st.reserve <= 0) return;
    let dauer;
    if (w.patronenweise) {
      // Schrotflinte: Anfang, eine Patrone je Durchgang, Schluss
      const n = Math.min(w.magazineSize - st.mag, st.reserve);
      s.anim.folge = { rest: n - 1 };
      dauer = this._spiele(s, 'reloadStart', 0.08);
      const A = s.entry.aktionen;
      const eins = A.reloadEins.getClip().duration, schluss = A.reloadSchluss.getClip().duration;
      dauer += (n - 1) * eins + schluss;
    } else {
      dauer = this._spiele(s, st.mag === 0 ? 'reloadEmpty' : 'reload', 0.1);
      s.anim.folge = null;
    }
    st.reloading = true;
    st.reloadDauer = dauer;
    st.reloadT = 0;
    st.ereignis = 0;
    st.reloadEnd = performance.now() + dauer * 1000 + 300;
  }

  _finishReload(s) {
    const st = s.state;
    if (!st.reloading) return;
    // Schrotflinte: die Patronen sind schon einzeln reingegangen (auch bei Abbruch nichts nachfuellen)
    if (s.definition.patronenweise) { st.reloading = false; return; }
    const take = Math.min(s.definition.magazineSize - st.mag, st.reserve);
    st.mag += take;
    st.reserve -= take;
    st.reloading = false;
  }

  melee() {
    if (!this.activeSlot || this.meleeT > 0) return false;
    this.meleeT = this.meleeDur;
    return true;
  }

  _fire(s) {
    const w = s.definition;
    const st = s.state;
    st.mag--;
    st.latch = true;
    st.cooldown = 60 / w.roundsPerMinute;
    st.shots++;
    if (s.entry.aktionen.fire) this._spiele(s, 'fire', s.anim.name === 'fire' ? 0 : 0.03);
    // Stoss nach hinten (~2 cm) und Muendung hoch (~1,5 Grad), beim Zielen schwaecher
    const k = this._kick, ck = Math.min(2, w.camKick ?? 1);
    k.vz += 0.9 * ck * (1 - this.adsT * 0.5);
    k.vp += 1.2 * ck * (1 - this.adsT * 0.4);
    this._flash(s);
    this.audio?.shot?.(w.sound);
    this.onShotFired?.(w, w);
  }

  _flash(s) {
    const f = s.flash;
    if (!f) return;
    f.group.visible = true;
    f.t = 0.06;
    f.star.rotation.z = Math.random() * Math.PI;
    f.group.scale.setScalar((0.85 + Math.random() * 0.3) * f.scale * f.mass);
    this._muendungWelt(this.flashLight.position);
    this.flashLight.intensity = 2.5;
  }

  _muendungWelt(out) {
    const s = this.activeSlot;
    if (!s) return out.set(0, 0, -1);
    if (s.flash) return s.flash.group.getWorldPosition(out);
    return s.entry.mass.knochen.localToWorld(out.copy(s.entry.mass.feuerLokal));
  }

  /* ---------------- Jedes Bild ---------------- */

  update(dt, { speed = 0, grounded = true, sprinting = false, moving = false, aiming = false } = {}) {
    const s = this.activeSlot;
    if (!s) return;
    const w = s.definition, st = s.state, an = s.anim, A = s.entry.aktionen;
    const vc = this.vmCtx.viewCamera;
    if (Math.abs(vc.aspect - this.camera.aspect) > 1e-3) { vc.aspect = this.camera.aspect; vc.updateProjectionMatrix(); }

    if (st.reloading && performance.now() > st.reloadEnd) this._finishReload(s);
    st.cooldown = Math.max(0, st.cooldown - dt);
    const meleeing = this.meleeT > 0;
    const drawing = an.name === 'draw' && an.t < an.dauer * 0.6;

    // Nachladen: Geraeusche an den Stellen des Clips, Munition am Ende
    if (st.reloading) {
      st.reloadT += dt;
      const u = st.reloadT / Math.max(0.01, st.reloadDauer);
      const e = w.ereignisse ?? { magout: 0.22, magin: 0.6, bolt: 0.85 };
      const plan = [['magout', e.magout], ['magin', e.magin]];
      if (st.mag === 0 && !w.patronenweise) plan.push(['bolt', e.bolt]);
      while (st.ereignis < plan.length && u >= plan[st.ereignis][1]) {
        const n = plan[st.ereignis][0];
        if (n === 'magout') this.audio?.reloadStart?.();
        else if (n === 'magin') this.audio?.reloadMid?.();
        else this.audio?.reloadBolt?.();
        st.ereignis++;
      }
    }

    // Abfolge und Rueckkehr in die Grundhaltung
    an.t += dt;
    an.rest -= dt;
    if (an.rest <= 0.1 && an.dauer !== Infinity) {
      if (an.name === 'reloadStart' || an.name === 'reloadEins') {
        // eine Patrone ist drin (zaehlt sofort, damit man zwischendurch schiessen kann)
        const st = s.state;
        if (w.patronenweise && st.mag < w.magazineSize && st.reserve > 0) { st.mag++; st.reserve--; }
        if (an.folge && an.folge.rest > 0 && !an.folge.abbruch) { an.folge.rest--; this._spiele(s, 'reloadEins', 0.05); }
        else this._spiele(s, 'reloadSchluss', 0.05);
        if (w.patronenweise) this.audio?.reloadMid?.();
      } else {
        if (an.name === 'reload' || an.name === 'reloadEmpty' || an.name === 'reloadSchluss') this._finishReload(s);
        this._spiele(s, this._basis(s), 0.15);
      }
    } else if (an.dauer === Infinity && an.name !== this._basis(s)) {
      this._spiele(s, this._basis(s), 0.25);
    }

    // Anschauen beim Nichtstun
    const ruht = !moving && !aiming && !sprinting && !this.triggerHeld && !st.reloading && !meleeing;
    if (ruht && an.dauer === Infinity && A.inspect) {
      this.idleT += dt;
      if (this.idleT > IDLE_INSPECT_AFTER) { this._spiele(s, 'inspect', 0.25); this.idleT = 0; }
    } else if (!ruht) {
      this.idleT = 0;
      if (an.name === 'inspect') this._spiele(s, this._basis(s), 0.2);
    }

    // Schrotflinte: Abzug waehrend des Nachladens -> nach der Patrone, die gerade reingeht, aufhoeren
    if (st.reloading && w.patronenweise && this.triggerHeld && st.mag > 0 && an.folge) an.folge.abbruch = true;

    // Schiessen
    const canFire = !st.reloading && !meleeing && !sprinting && !drawing;
    if (this.triggerHeld && canFire && st.cooldown <= 0 && !(w.fireMode !== 'auto' && st.latch)) {
      if (st.mag > 0) this._fire(s);
      else if (!st.latch) {
        this.audio?.dryFire?.();
        st.latch = true;
        if (st.reserve > 0) this.reload();
      }
    }
    if (!this.triggerHeld) st.shots = 0;
    if (st.mag === 0 && st.reserve > 0 && !st.reloading && !this.triggerHeld) {
      st.autoT += dt;
      if (st.autoT > 0.25) { st.autoT = 0; this.reload(); }
    } else st.autoT = 0;

    // Zielen und Rennen
    this._laeuft = moving && grounded;
    const zielt = aiming && !st.reloading && !meleeing && !sprinting;
    this.adsT = nah(this.adsT, zielt ? 1 : 0, 14, dt);
    if (Math.abs(this.adsT - (zielt ? 1 : 0)) < 0.002) this.adsT = zielt ? 1 : 0;
    this.sprintT = nah(this.sprintT, sprinting && !st.reloading ? 1 : 0, 9, dt);

    s.entry.mixer.update(dt);
    this._fuehre(s, dt, { speed, grounded, moving });

    // Muendungsfeuer ausblenden
    if (s.flash && s.flash.t > 0) {
      s.flash.t -= dt;
      if (s.flash.t <= 0) { s.flash.group.visible = false; this.flashLight.intensity = 0; }
    }
    const zielFov = VM_FOV * (1 - 0.1 * this.adsT);
    if (Math.abs(vc.fov - zielFov) > 0.01) { vc.fov = zielFov; vc.updateProjectionMatrix(); }
  }

  /** Lage der Waffe: Huefte/Zielen gemischt, dazu Rennen, Schwanken, Wippen, Rueckstoss, Stoss. */
  _fuehre(s, dt, { speed, grounded, moving }) {
    const e = s.entry, m = e.mass, a = smooth(this.adsT);
    e.halter.position.lerpVectors(m.huefte.pos, m.zielen.pos, a);
    e.halter.quaternion.slerpQuaternions(m.huefte.quat, m.zielen.quat, a);

    // Schwanken aus der Blickbewegung
    const c = this.camera;
    _e.setFromQuaternion(c.getWorldQuaternion(_q), 'YXZ');
    if (!this._blick) this._blick = { yaw: _e.y, pitch: _e.x };
    let dy = _e.y - this._blick.yaw;
    if (dy > Math.PI) dy -= 2 * Math.PI; else if (dy < -Math.PI) dy += 2 * Math.PI;
    const dp = _e.x - this._blick.pitch;
    this._blick.yaw = _e.y; this._blick.pitch = _e.x;
    const k = dt > 0 ? 1 / dt : 0;
    const sw = this._sway, faktor = 1 - 0.75 * a;
    sw.x = nah(sw.x, THREE.MathUtils.clamp(-dy * k * 0.012, -0.06, 0.06) * faktor, 10, dt);
    sw.y = nah(sw.y, THREE.MathUtils.clamp(-dp * k * 0.012, -0.05, 0.05) * faktor, 10, dt);

    // Wippen beim Gehen
    const geht = moving && grounded;
    if (geht) this._bob += dt * (4 + Math.min(speed, 12) * 0.9);
    const bobA = geht ? 0.006 * Math.min(1, speed / 5 + 0.3) * (1 - 0.8 * a) : 0;
    this._bobAmp = nah(this._bobAmp ?? 0, bobA, 8, dt);

    // Rueckstoss als gedaempfte Feder (etwa 8 Hz, halb gedaempft), in kleinen Schritten gerechnet
    const r = this._kick;
    for (let n = Math.ceil(dt / 0.008), h = dt / Math.max(1, n); n > 0; n--) {
      r.vz += (-2500 * r.z - 50 * r.vz) * h; r.z += r.vz * h;
      r.vp += (-2500 * r.p - 50 * r.vp) * h; r.p += r.vp * h;
    }

    // Beim Drehen bleibt die Waffe zurueck: nach links drehen -> Waffe wandert nach rechts
    const f = e.fuehrung;
    f.position.set(
      Math.sin(this._bob) * this._bobAmp - sw.x * 0.25,
      -Math.abs(Math.cos(this._bob)) * this._bobAmp * 1.2 + sw.y * 0.25,
      r.z,
    );
    f.quaternion.identity();
    _e.set(r.p + sw.y, sw.x, sw.x * 0.6, 'XYZ');
    dreheUm(f, m.mitteKamera, _q.setFromEuler(_e));

    // Rennen: Waffe nach rechts unten weggedreht (um die Waffenmitte)
    const sp = smooth(this.sprintT);
    if (sp > 0.001) {
      _e.set(-0.35 * sp, 0.55 * sp, 0.3 * sp, 'XYZ');
      _q.setFromEuler(_e);
      dreheUm(f, m.mitteKamera, _q);
      f.position.add(_w.set(0.02 * sp, -0.05 * sp, 0.02 * sp));
    }
    // Nahkampf: Stoss nach vorne
    if (this.meleeT > 0) {
      this.meleeT = Math.max(0, this.meleeT - dt);
      const u = 1 - this.meleeT / this.meleeDur;
      const kk = u < 0.3 ? smooth(u / 0.3) : 1 - smooth((u - 0.3) / 0.7);
      f.position.add(_w.set(-0.035 * kk, 0.02 * kk, -0.11 * kk));
      _e.set(0.18 * kk, 0.25 * kk, 0.12 * kk, 'XYZ');
      dreheUm(f, m.mitteKamera, _q.setFromEuler(_e));
    }
  }

  render(renderer) {
    if (!this.vmCtx || !this.activeSlot || this.isScoped) return;
    renderer.clearDepth();
    renderer.render(this.vmCtx.viewScene, this.vmCtx.viewCamera);
  }

  setSize(w, h) {
    if (!this.vmCtx) return;
    const c = this.vmCtx.viewCamera;
    c.aspect = w / h;
    c.updateProjectionMatrix();
  }

  compile(renderer) {
    if (this.vmCtx) renderer.compile(this.vmCtx.viewScene, this.vmCtx.viewCamera);
  }

  /** Waffenkammer 2: einen Ablauf vorfuehren (draw, inspect, reload, reloadEmpty). Schiessen geht ueber setTrigger. */
  vorfuehren(name) {
    const s = this.activeSlot;
    if (!s) return false;
    const st = s.state, w = s.definition;
    if (name === 'reload' || name === 'reloadEmpty') {
      if (st.reloading) return false;
      st.reserve = Math.max(st.reserve, w.magazineSize);
      st.mag = name === 'reloadEmpty' ? 0 : Math.max(0, w.magazineSize - Math.ceil(w.magazineSize / 3));
      this.reload();
      return true;
    }
    if (!s.entry.aktionen[name] || st.reloading) return false;
    s.anim.folge = null;
    this._spiele(s, name, 0.15);
    this.idleT = 0;
    return true;
  }

  /** Welche Ablaeufe die Waffe hat (fuer die Knoepfe der Waffenkammer 2). */
  ablaeufe(id) {
    const s = this.slots.get(id);
    if (!s) return [];
    const da = Object.keys(s.entry.aktionen);
    // Schrotflinte: Nachladen besteht aus Anfang, Patronen und Schluss
    if (s.definition.patronenweise && s.entry.aktionen.reloadStart) da.push('reload', 'reloadEmpty');
    return da;
  }

  /** Nur fuer Pruefseiten: Waffe in einer Haltung eines Clips zeigen (Zeit in Sekunden). */
  zeigeClip(id, name, t, ads = 0) {
    const s = this.slots.get(id);
    if (!s) return 0;
    if (this.activeSlot !== s) this.equip(id, true);
    const a = s.entry.aktionen[name];
    if (!a) return 0;
    for (const x of Object.values(s.entry.aktionen)) { x.stop(); }
    a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.setEffectiveTimeScale(1); a.play();
    a.time = Math.min(t, a.getClip().duration);
    s.entry.mixer.update(0);
    s.anim.name = name; s.anim.dauer = Infinity;
    this.adsT = ads;
    this._fuehre(s, 0, { speed: 0, grounded: true, moving: false });
    return a.getClip().duration;
  }

  get currentWeapon() { return this.activeSlot?.definition ?? null; }

  get ammo() {
    const s = this.activeSlot;
    if (!s) return { mag: 0, reserve: 0, magSize: 30 };
    return { mag: s.state.mag, reserve: s.state.reserve, magSize: s.definition.magazineSize };
  }

  get isAiming() { return this.adsT > 0.5; }
  get isScoped() { return Boolean(this.activeSlot?.definition.scope) && this.adsT > 0.9; }
  get aimBlend() { return this.adsT; }
}

/** Gruppe g um den Punkt p (Elternraum) drehen: g = T(p) * R * T(-p) * g. */
function dreheUm(g, p, q) {
  g.position.sub(p).applyQuaternion(q).add(p);
  g.quaternion.premultiply(q);
}
