// Waffen 2: fertig animierte Waffen aus Sketchfab-Paketen. Arme, Waffe und Bewegungen (Ziehen,
// Schiessen, Nachladen, Anschauen) kommen aus einem Guss vom jeweiligen Kuenstler.
//
// Sven, 14.12.2026: "ich habe dir jetzt ein ganzes waffenarsenal geladen mit nachlade animation
// haenden und allem pipapo" - "aber nicht zu den anderen waffen packen ich will lieber ein 2tes
// waffen menue und am ende entscheiden welches besser ist".
//
// Darum ein eigenes Arsenal neben arsenal.js mit derselben Bedienung: main.js schaltet zwischen
// beiden um (ueber das eine Waffen-Inventar in armory.js). Die GLB-Dateien baut tools/waffen2_bauen.py
// aus den entpackten Paketen in weapon/entpackt/.
//
// Lage im Bild: jede Waffe wird so hingestellt wie das RK-4 aus arsenal.js (gleiche Seelenachse,
// gleiche Neigung), in ihrer echten Laenge. Die Arme haengen am Modell und kommen mit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone as klonMitKnochen } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { messeSitze, fitAttachment, ladeAufsatz, wirkungVon, PLAETZE, passendeAufsaetze, SITZ, klappteile } from './attachments.js?v=23';
import { Huelsen } from './huelsen.js?v=1';
import { ladeAnzug, anzugAnPaket, HANDSCHUH_FARBE } from './weapons/anzug.js?v=4';
import { loadWeaponManifest } from './weapon-manifest.js?v=13';

const PFAD = './assets/models/weapons2/';
const GLB_V = 2;

// RK-4 in Ruhe (defs.js hipPos/hipRot, gemessen mit pruef/refmass.html): die Seelenachse geht in der
// Augenebene durch SEELE_PUNKT und zeigt nach SEELE_DREH (Euler XYZ wie hipRot).
// Sven, 26.12.2026: "der haelt die waffe schief" - vorher [0.097, -0.137, 0] und [0.03, 0.04, -0.1]: 6 Grad gekippt.
const SEELE_PUNKT = [0.065, -0.15, -0.08];
const SEELE_DREH = [0.03, 0.01, 0];
const SCHAFT_HINTEN = 0.06;     // so weit ragt der Schaft hinter die Augenebene (m)
const AUGE_VOR_SCHAFT = 0.14;   // beim Zielen: Auge so weit vor dem Schaftende (m)
const VM_FOV = 60;              // wie viewmodel.js

// Material der Arme (je Waffe ueberschreibbar mit armMat, z. B. /^material$/i)
// "hand(?!le)": der Tragegriff des LMG heisst handle_LMG und ist kein Arm
const ABFALL = /^(Plane|Circle)([._]|\d|$)/;
const ARM_MAT = /arm|hand(?!le)|glove|sleeve|knuckle|shirt|soldier_gear|tp5003/i;
// Knotennamen nach three.js (Punkte fallen weg: "arm.L_02" -> "armL_02", "Upperarm.L_040" -> "UpperarmL_040")
const SCHULTER_L = /^(L_arm|upperarm_l|upperarm_L|upperarm_LL|LeftShoulder1|UpArm_L|LeftArm|armL|UpperarmL|UpperArmL)_\d+$/;
const SCHULTER_R = /^(R_arm|upperarm_r|upperarm_R|upperarm_LR|RightShoulder1|UpArm_R|RightArm|armR|UpperarmR|UpperArmR)_\d+$/;

/** Gehoert das Netz zu den Armen des Pakets (nicht zur Waffe)? w: Eintrag aus WAFFEN2 (armMat). */
export function istArm(o, w = null) {
  if (o.userData.arm !== undefined) return o.userData.arm;
  const re = w?.armMat ?? ARM_MAT;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  return mats.some((m) => re.test(m?.name || '')) || ARM_MAT.test(o.name || '');
}

/* ---------------------------------------------------------------------------------------------- */
/*  Katalog                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

const DJ = { autor: 'DJMaesen', profil: 'https://sketchfab.com/bumstrum' };
const JUST = { autor: 'JUST', profil: 'https://sketchfab.com/teenjust500' };
const CRANSH = { autor: 'Cransh', profil: 'https://sketchfab.com/ccransh' };
const SF = 'https://sketchfab.com/3d-models/';

/*
 * clips: Name im Spiel -> Quelle.
 *   Zahl oder [von, bis] in Sekunden: Ausschnitt aus dem einen langen Clip "allanims"
 *   'Name' oder { clip: 'Name', tempo, ende: true }: eigener Clip des Pakets (ruhige Enden werden
 *   abgeschnitten; ende: true = nur das letzte Bild, als stehende Haltung)
 * Pflicht sind idle, fire und reload. Fehlt reloadEmpty, wird reload genommen.
 * ereignisse: Anteile der Nachladezeit fuer die Geraeusche (Magazin raus, rein, Verschluss).
 */
export const ALLE_WAFFEN2 = [
  {
    id: 'w2_karabiner', name: 'Karabiner', rolle: 'Karabiner', datei: 'w2_karabiner', laenge: 0.84,
    titel: 'fps animated carbine', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'fps-animated-carbine-62977bb4c53047a185b9f3a0cdf56b87',
    clips: { idle: 0, fire: [0, 0.2], reloadEmpty: [0.3, 2.27], reload: [2.3, 4.47], inspect: [4.5, 5.9], draw: [6.83, 7.4] },
    werte: { rpm: 750, magSize: 30, reserve: 210, damage: 33, sound: 'm27' },
  },
  {
    id: 'w2_kampfgewehr', name: 'Kampfgewehr', rolle: 'Kampfgewehr', datei: 'w2_kampfgewehr', laenge: 1.0,
    titel: 'battle rifle animated', ...DJ, lizenz: 'CC-BY-SA-4.0', quelle: SF + 'battle-rifle-animated-83307e082fe14162960712d22d25b5e4',
    linie: [0.049, 0.86],
    clips: { idle: 0, fire: [0, 0.23], reloadEmpty: [0.27, 2.93], reload: [2.97, 5.0], inspect: [5.03, 6.6], draw: [7.63, 8.3] },
    werte: { rpm: 500, magSize: 20, reserve: 120, damage: 48, sound: 'sa58', camKick: 1.5 },
  },
  {
    id: 'w2_sniper', name: 'Scharfschütze', rolle: 'Scharfschützengewehr', datei: 'w2_sniper', laenge: 1.15,
    // Das Zielfernrohr war fest angebaut: es ist weg, dafuer passt jedes Visier aus der Waffenkammer
    weg: /^(scope_sniper|scoperender_|reticle_|lens_lens)/,
    linie: [0.034, 0.98],   // keine Kimme: Blick knapp ueber die Schiene
    titel: 'sniper animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'sniper-animated-eae1ba5b43ae4bc89b0647fb5d8a2d27',
    // Repetierer (Sven, 16.12.2026): 0,4-2,0 s ist das Durchladen nach jedem Schuss, 2,03-3,83 s
    // der Magazinwechsel - auch wenn das Magazin leer ist
    clips: { idle: 0, fire: [0, 0.37], repetieren: [0.4, 2.0], reload: [2.03, 3.83], inspect: [3.87, 4.73], draw: [5.53, 6.5] },
    werte: { rpm: 50, magSize: 10, reserve: 40, damage: 140, sound: 'sa58', camKick: 3, fireMode: 'semi' },
  },
  {
    id: 'w2_sniper2', name: 'Scharfschütze II', rolle: 'Scharfschützengewehr', datei: 'w2_sniper2', laenge: 1.15,
    titel: 'sniper animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'sniper-animated-b48999a250b2433da59f705c371a49b2',
    clips: { idle: 0, fire: [0, 0.33], reloadEmpty: [0.33, 1.6], reload: [1.63, 3.23], inspect: [3.27, 4.9], draw: [6.03, 6.67] },
    werte: { rpm: 50, magSize: 10, reserve: 40, damage: 140, sound: 'sa58', camKick: 3, fireMode: 'semi', scope: true },
  },
  {
    id: 'w2_granatwerfer',
    ohneUnterlauf: true, name: 'Granatwerfer', rolle: 'Granatwerfer', datei: 'w2_granatwerfer', laenge: 0.7,
    // kurz und dick (Trommel, Leuchtpunkt oben): etwas weiter rechts und tiefer als die Gewehre
    lage: { x: 0.02, y: -0.03 }, hinten: 0, linie: [0.0785, 0.56],
    weg: /^(scopebase_|scope_glauncher|lens_lens)/,   // fest angebauter Leuchtpunkt: ab
    titel: 'Grenadelauncher animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'grenadelauncher-animated-f05bbd6934c84c1eac6053e0513e3b16',
    clips: { idle: 0, fire: [0, 0.47], reload: [0.47, 7.1], inspect: [7.13, 8.83], draw: [9.53, 10.07] },
    // Aus der Datei vermessen (Anteile der 6,63 s): Lauf klappt auf (0,50 s), Auswerfer (0,9 s), die sechs
    // Granaten rasten bei 1,83 / 2,70 / 3,57 / 4,43 / 5,30 / 6,17 s ein, der Lauf schlaegt bei 6,95 s zu
    ereignisse: [['magout', 0.01], ['auswurf', 0.065], ['granate', 0.205], ['granate', 0.336], ['granate', 0.468],
      ['granate', 0.597], ['granate', 0.729], ['granate', 0.86], ['zu', 0.977]],
    werte: { rpm: 90, magSize: 6, reserve: 24, damage: 120, sound: 'granatwerfer', camKick: 2.2, fireMode: 'semi' },
  },
  {
    id: 'w2_lmg',
    ohneUnterlauf: true, name: 'LMG', rolle: 'Leichtes MG', datei: 'w2_lmg', laenge: 1.05,
    linie: [0.0547, 0.88],
    titel: 'LMG animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'lmg-animated-50d67a9e586148a49c086fe3127e7abb',
    clips: { idle: 0, fire: [0, 0.2], reload: [0.2, 6.2] },
    werte: { rpm: 750, magSize: 100, reserve: 300, damage: 34, sound: 'mg', camKick: 1.1 },
  },
  {
    id: 'w2_minigun',
    ohneUnterlauf: true, ohneMuendung: true, name: 'Minigun', rolle: 'Drehrohr-MG', datei: 'w2_minigun', laenge: 0.95,
    // wird an den Tragegriffen oben gehalten: tief an der Huefte, fast waagerecht
    lage: { x: 0.062, y: -0.095, z: 0.08, nick: -0.03 }, hinten: -0.02, ohneVisier: true,
    // fireSchleife: fire-Clip laeuft in der Schleife, wird bei jedem Schuss nicht zurueckgesetzt
    fireSchleife: true,
    // drehLauf: Knoten des Laufbuendels - dreht beim Feuern, Muendung an der Spitze des obersten Laufs
    drehLauf: 'barrels',
    titel: 'Minigun animated', ...DJ, lizenz: 'CC-BY-4.0', quelle: SF + 'minigun-animated-e5dbbb2d2e594ebfac33d82d65a97380',
    clips: { idle: 0, fire: [0, 0.2], reload: [2.0, 6.0] },
    werte: { rpm: 1500, magSize: 200, reserve: 400, damage: 22, sound: 'mg', camKick: 0.6 },
  },
  {
    id: 'w2_m16', name: 'Sturmgewehr', rolle: 'Sturmgewehr', datei: 'w2_m16', laenge: 0.99, aermel: { schnitt: 1.15, breit: 0.3 },
    // Kurz auf 0,64 m verkleinert, dann Sven, 26.12.2026: "hat mir vorher besser gefallen" - wieder Groesse und Platz wie bis v463, nur nicht gekippt
    lage: { x: 0.032, y: 0.013, z: 0.08, gier: 0.03 }, linie: [0.0961, 0.85],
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
    linie: [0.0669, 0.69],
    titel: 'M4 - FPS Weapon Animations Pack (v.1)', autor: 'BarcodeGames', profil: 'https://sketchfab.com/barcodegames',
    lizenz: 'CC-BY-4.0', quelle: SF + 'm4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef',
    clips: { idle: { clip: 'Fire', anfang: true }, draw: 'Draw', fire: 'Fire', reload: 'Reload', reloadEmpty: 'Reload_Empty' },
    ohne: /^(Mag2|Bullet)/,
    werte: { rpm: 800, magSize: 30, reserve: 210, damage: 33, sound: 'xm8' },
  },
  {
    id: 'w2_mp', name: 'MP', rolle: 'Maschinenpistole', klasse: 'secondary', datei: 'w2_mp', laenge: 0.62,
    // Sven, 15.12.: beim Zielen sah man nur die Rueckseite der Kimme -> Auge hoeher und weiter zurueck
    ads: { y: -0.014, z: -0.06 },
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
    // Paketfehler: Flinte 10.000-mal zu gross, verkehrt herum (der Vorderschaft-Knochen liegt vorne,
    // die Punkte des Vorderschafts hinten) und auf dem Kopf (Abzugsbuegel oben): einmal um die Querachse drehen
    waffeSkala: 0.0001, waffeDrehY: Math.PI, waffeDrehZ: Math.PI,
    lage: { y: -0.015 },   // etwas tiefer, sonst liegt die Hand am Vorderschaft auf dem Fadenkreuz
    ads: { y: -0.02 },     // Auge ueber der Laufschiene, nicht hinter dem Gehaeuse
    titel: 'Shotgun Animated', ...DJ, lizenz: 'CC-BY-NC-4.0', quelle: SF + 'shotgun-animated-963e540358b84ca9b72a5e4d59acd57c',
    clips: {
      idle: { clip: 'Armature|Weild', ende: true }, draw: 'Armature|Weild', fire: 'Armature|Fire',
      reloadStart: 'Armature|PriorToReload', reloadEins: 'Armature|ReloadOne', reloadSchluss: 'Armature|ReloadLastOne',
    },
    patronenweise: true,
    projectile: { type: 'kugel', pellets: 8, spread: 0.06 },   // sichtbares Schrot wie bei den Flinten aus Waffenkammer 1
    werte: { rpm: 70, magSize: 7, reserve: 42, damage: 110, sound: 'schrot', camKick: 2.4, fireMode: 'semi' },
  },

  // Sven, 15.12.2026: zwoelf neue Pakete (alle CC-BY-4.0). Arme und Haende bekommen wie alle anderen
  // das einheitliche Aussehen (einheitsArme).
  {
    id: 'w2_m4a4', name: 'M4A4', rolle: 'Sturmgewehr', datei: 'w2_m4a4', laenge: 0.84,
    // Paketfehler: Gewehr 10.000-mal zu gross und auf dem Kopf (um die Querachse gedreht)
    waffeSkala: 0.0001, waffeDrehX: Math.PI,
    titel: 'Animated FPS M4A4', ...JUST, lizenz: 'CC-BY-4.0', quelle: SF + 'animated-fps-m4a4-a82fbbb731724390bc88d38940b8b01c',
    clips: {
      idle: { clip: 'Armature|Take', ende: true }, draw: 'Armature|Take', fire: 'Armature|Shoot', reload: 'Armature|Reload',
    },
    werte: { rpm: 750, magSize: 30, reserve: 210, damage: 33, sound: 'xm8' },
  },
  {
    id: 'w2_pp19', name: 'PP-19-01', rolle: 'Maschinenpistole', klasse: 'secondary', datei: 'w2_pp19', laenge: 0.7, aermel: { gerade: true },
    linie: [0.0478, 0.47],
    titel: 'Animated PP-19-01', ...JUST, lizenz: 'CC-BY-4.0', quelle: SF + 'animated-pp-19-01-15c8e4a315da4683976ad67b35f7e965',
    clips: { idle: 'Akito Rig|Idle', draw: 'Akito Rig|Take', fire: 'Akito Rig|Shoot', reload: 'Akito Rig|Reload' },
    werte: { rpm: 800, magSize: 30, reserve: 180, damage: 25, sound: 'kard', camKick: 0.7 },
  },
  {
    id: 'w2_gewehr3', name: 'Gewehr', rolle: 'Sturmgewehr', datei: 'w2_gewehr3', laenge: 0.9,
    linie: [0.0707, 0.73],
    titel: 'Animated Rifle', ...JUST, lizenz: 'CC-BY-4.0', quelle: SF + 'animated-rifle-1cfaabe4c0bd4db189d4768ead272e8a',
    clips: { idle: 'Akito Rig|Idle', draw: 'Akito Rig|Take', fire: 'Akito Rig|Shoot', reload: 'Akito Rig|Reload' },
    werte: { rpm: 700, magSize: 30, reserve: 210, damage: 34, sound: 'm27' },
  },
  {
    id: 'w2_ak74m', name: 'AK-74M', rolle: 'Sturmgewehr', datei: 'w2_ak74m', laenge: 0.94,
    titel: 'FPS AK-74m animations', ...CRANSH, lizenz: 'CC-BY-4.0', quelle: SF + 'fps-ak-74m-animations-94be8385c402474cacd39bc096c6ca14',
    clips: {
      idle: 'Rig|AK_Idle', draw: 'Rig|AK_Draw', fire: 'Rig|AK_Shot', reload: 'Rig|AK_Reload', reloadEmpty: 'Rig|AK_Reload_full',
      walk: 'Rig|AK_Walk', run: 'Rig|AK_Run',
    },
    werte: { rpm: 650, magSize: 30, reserve: 180, damage: 36, sound: 'an94', camKick: 1.2 },
  },
  {
    id: 'w2_sniper3', name: 'Scharfschütze III', rolle: 'Scharfschützengewehr', datei: 'w2_sniper3', laenge: 1.15,
    titel: 'FPS animations sniper rifle', ...CRANSH, lizenz: 'CC-BY-4.0', quelle: SF + 'fps-animations-sniper-rifle-c15ae8393d824f5b929e3f69691cdd31',
    clips: {
      idle: 'Rig|SRifle_Idle', fire: 'Rig|SRifle_Shot_nosight', reload: 'Rig|SRifle_Reload', reloadEmpty: 'Rig|SRifle_Reload_Full',
      walk: 'Rig|SRifle_Walk',
    },
    werte: { rpm: 40, magSize: 5, reserve: 30, damage: 150, sound: 'sa58', camKick: 3, fireMode: 'semi', scope: true },
  },
  {
    id: 'w2_saiga', name: 'Saiga-12', rolle: 'Selbstlade-Schrotflinte', datei: 'w2_saiga', laenge: 1.0,
    titel: 'FPS Arms saiga animations remake', ...CRANSH, lizenz: 'CC-BY-4.0', quelle: SF + 'fps-arms-saiga-animations-remake-74e30b71e4a049b2a82b9d18f58e623c',
    clips: {
      idle: 'Rig|Saiga_Idle', fire: 'Rig|Saiga_Fire', reload: 'Rig|Saiga_Reload_Fast', reloadEmpty: 'Rig|Saiga_Reload_Full',
      walk: 'Rig|Saiga_Walk', run: 'Rig|Saiga_Run',
    },
    projectile: { type: 'kugel', pellets: 8, spread: 0.07 },
    werte: { rpm: 180, magSize: 8, reserve: 40, damage: 90, sound: 'schrot', camKick: 2.1, fireMode: 'semi' },
  },
  {
    id: 'w2_pistole', name: 'Pistole', rolle: 'Pistole', klasse: 'secondary', datei: 'w2_pistole', laenge: 0.165,
    // Schlittenmitte und Lauf liegen neben der Mitte der vordersten Scheibe (Rueckholfeder darunter): Meter im Waffenrahmen
    nullpunkt: [-0.0032, 0.011],
    // kurz: weit vor dem Gesicht gehalten, beim Zielen gut einen Unterarm weit weg
    hinten: -0.2, lage: { y: 0.035 }, linie: [0.0154, 0.48],
    linksNurBeimLaden: true,
    aermel: { gerade: true, breit: 0.14 },
    nahe: 0.13,   // Bildebene weiter vorn: die Oberarme dieses Pakets reichen bis neben das Gesicht
    titel: 'FPS pistol animations', ...CRANSH, lizenz: 'CC-BY-4.0', quelle: SF + 'fps-pistol-animations-0d7a343dcb6f401197a73c91aee93f6d',
    clips: {
      idle: 'Armature|FPS_Pistol_Idle', fire: 'Armature|FPS_Pistol_Fire', reload: 'Armature|FPS_Pistol_Reload_easy',
      reloadEmpty: 'Armature|FPS_Pistol_Reload_full', walk: 'Armature|FPS_Pistol_Walk',
    },
    werte: { rpm: 400, magSize: 15, reserve: 90, damage: 30, sound: 'pistol', camKick: 0.9, fireMode: 'semi' },
  },
];

/**
 * Aussortiert (Sven, 15.12.2026): "schmeiss erstmal alle waffen raus die keine nachlade animation
 * haben ... und doppelte raus". Die Pakete bleiben in der Datei und auf der Platte - eine Kennung
 * hier herausnehmen bringt die Waffe zurueck.
 */
export const RAUS2 = new Set([
  'w2_ak74m',     // zweite AK neben w2_ak, dazu mit 10,9 MB die groesste Datei
  'w2_karabiner', // M4 mit fest angebautem Zielfernrohr; w2_m4 ist dieselbe Waffe, sauber
  'w2_m4a4',      // dritte M4
  'w2_sturm2',    // zweites M16 (w2_gewehr3 bleibt), dazu nur nicht-kommerziell nutzbar
  'w2_sniper2',   // zweites Scharfschuetzengewehr, Zielfernrohr und Schalldaempfer fest dran
  'w2_sniper3',   // drittes Scharfschuetzengewehr: Jagdgewehr mit Zielfernrohr und Getraenkedose
  'w2_mp',        // vierte Maschinenpistole, 10,8 MB
  'w2_saiga',     // Selbstlade-Flinte, Schalldaempfer fest dran
  'w2_schrot',    // Vorderschaft-Flinte, nur nicht-kommerziell
]);
// Ganz entfernt (Sven, 16.12.2026): w2_ak, w2_aks74u, w2_vector, w2_remington, w2_mp5, w2_scar, w2_scar2, w2_benelli - Eintraege
// geloescht, Modelle und Kartenbilder liegen in flying_aussortiert.
export const WAFFEN2 = ALLE_WAFFEN2.filter((w) => !RAUS2.has(w.id));


/**
 * Bauart einer Waffe aus Waffenkammer 2, in derselben Sprache wie das Waffen-Manifest. Daraus
 * entscheidet attachments.js (passendeAufsaetze), welche Aufsaetze an diese Waffe passen -
 * genau wie bei den Waffen aus Waffenkammer 1.
 */
function bauart(w) {
  const r = w.rolle || '';
  const klasse = w.klasse === 'secondary' && /Pistole/.test(r) ? 'pistol'
    : /MG/.test(r) ? 'lmg'
      : /Granatwerfer/.test(r) ? 'launcher'
        : /Schrotflinte/.test(r) ? 'shotgun'
          : /Maschinenpistole/.test(r) ? 'smg' : 'assault_rifle';
  return {
    id: w.id, category: 'ballistic', class: klasse, hands: klasse === 'pistol' ? 1 : 2,
    scope: Boolean(w.werte.scope),
    // Minigun und Granatwerfer haben oben keine ebene Flaeche: ein Visier versaenke im Gehaeuse
    visier: w.ohneVisier ? false : undefined,   // Granatwerfer darf jetzt auch ein Visier tragen
    // Sven, 15.12.2026: "granatwerfer brauch kein frontgriff ... gatling gun ... auch den
    // daempfer oder frontgriff weglassen". Unter Trommel, Gurtkasten und Rohrbuendel ist kein
    // Platz - der Griff stand dort frei in der Luft.
    unterlauf: w.ohneUnterlauf ? false : undefined,
    muendung: w.ohneMuendung ? false : undefined,
  };
}

for (const w of WAFFEN2) {
  const v = w.werte;
  w.bauart = bauart(w);
  Object.assign(w, {
    class: w.klasse ?? 'primary', role: w.rolle,
    magazineSize: v.magSize, reserveAmmo: v.reserve, roundsPerMinute: v.rpm, damage: v.damage,
    fireMode: v.fireMode ?? 'auto', sound: v.sound ?? 'rifle', camKick: v.camKick ?? 1,
    flashScale: v.flashScale ?? 1, melee: false, waffen2: true,
    // Kartenbild fuer die Waffenkammer (pruef/w2karten.html rendert sie); fehlt es, zeigt die
    // Liste die Anfangsbuchstaben
    cardArt: `./ui/armory/${w.id}.webp`,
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

/**
 * Eine stehende Haltung: das Bild des Clips zur Zeit t, ohne jede Bewegung (zwei gleiche Schluessel,
 * eine Sekunde lang). Sven, 15.12.2026: "die waffen wackeln alle ganz schnell vor und zurueck" -
 * vorher war die Ruhehaltung ein Ausschnitt von 1/30 s, der in Schleife lief. Bei den Paketen, deren
 * Schuss bei 0 beginnt, zuckte die Waffe so 30-mal je Sekunde zwischen Ruhe und Rueckstoss hin und her.
 */
function haltung(clip, name, t) {
  const tracks = clip.tracks.map((tr) => {
    const v = tr.createInterpolant().evaluate(t);
    const values = new Float32Array(v.length * 2);
    values.set(v, 0);
    values.set(v, v.length);
    return new tr.constructor(tr.name, [0, 1], values);
  });
  return new THREE.AnimationClip(name, 1, tracks);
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
    if (typeof q === 'number') clip = haltung(lang, name, q);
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
      if (o.ende) clip = haltung(src, name, bis);
      else if (o.anfang) clip = haltung(src, name, von);
      else clip = schnitt(src, name, Math.max(0, von - 1 / 30), bis);
      tempo = o.tempo ?? 1;
    }
    out[name] = { clip, tempo };
  }
  if (!out.reloadEmpty && out.reload) out.reloadEmpty = out.reload;
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/*  Einheitliche Arme                                                                             */
/* ---------------------------------------------------------------------------------------------- */

// Sven, 15.12.2026: "die waffen von 2 sind realer ... nur muessen die arme und haende gleich ausschauen". Jedes
// Paket bringt eigene Arme mit (nackt, Jacke, Handschuhe in allen Farben). Form und Bewegung bleiben, die Farben
// kommen vom Soldaten auf dem Besen wie beim Arm der Waffenkammer 1 (tools/arm_soldat.py): schwarzer Handschuh,
// sandfarbene Unterarmschiene, Oberarm im dunklen Oliv der Jacke. Welche Farbe ein Punkt bekommt, sagt der
// Knochen, an dem er haengt (gewichtet, also weiche Uebergaenge). Falten und Naehte des Pakets bleiben als
// Helligkeit erhalten (Bild geteilt durch seinen weichgezeichneten Mittelwert), damit kein Arm wie Plastik aussieht.
const ARM_FARBEN = [HANDSCHUH_FARBE, '#3d4230', '#3b3a2e'].map((c) => new THREE.Color(c));   // Hand, Unterarm, Oberarm
const ARM_GELENK = /wrist/i;          // Hand, wenn Finger daran haengen; sonst Drehknochen im Unterarm (M4A4, MP5)
const ARM_FINGER = /finger|thumb|index|middle|ring|pink|point|metacarp/i;
const ARM_HAND = /hand|palm|finger|thumb|index|middle|ring|pink|point|knuckle|metacarp/i;
const ARM_UNTER = /fore|lower|elbow/i;
const ARM_DREH = /twist|(^|_)ik(_|$)|control|cntrl|pole/i;   // Dreh- und Steuerknochen: der Elternknochen entscheidet
const ARM_OBER = /arm|shoulder|clav|upper/i;

/** 0 Hand, 1 Unterarm, 2 Oberarm: am Knochen selbst oder am naechsten Elternknochen mit sprechendem Namen. */
function armZone(b) {
  for (let k = b; k && k.isBone; k = k.parent) {
    const n = k.name;
    if (ARM_GELENK.test(n)) { if (k.children.some((c) => ARM_FINGER.test(c.name))) return 0; continue; }
    if (ARM_HAND.test(n)) return 0;
    if (ARM_UNTER.test(n)) return 1;
    if (ARM_DREH.test(n)) continue;
    if (ARM_OBER.test(n)) return 2;
  }
  return 2;
}

const _armMats = new Map();
function armMaterial(m) {
  let neu = _armMats.get(m);
  if (neu) return neu;
  neu = new THREE.MeshStandardMaterial({
    name: m.name, vertexColors: true, color: 0xffffff, map: m.map ?? null,
    normalMap: m.normalMap ?? null, aoMap: m.aoMap ?? null,
    roughness: 0.85, metalness: 0, side: m.side,   // ohne Glanzbild des Pakets: alle Handschuhe gleich matt
  });
  if (m.normalScale) neu.normalScale.copy(m.normalScale);
  if (neu.map) {
    neu.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        #ifdef USE_MAP
          float armL = dot( texture2D( map, vMapUv ).rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
          float armW = dot( texture( map, vMapUv, 6.0 ).rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
          diffuseColor.rgb *= clamp( armL / max( armW, 0.02 ), 0.55, 1.5 );
        #endif`);
    };
    neu.customProgramCacheKey = () => 'waffen2-arm';
  }
  _armMats.set(m, neu);
  return neu;
}

/** Arme eines Pakets markieren (userData.arm) und in den Farben des Soldaten einfaerben. */
function einheitsArme(root, w) {
  const zonen = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.arm = istArm(o, w);
    if (!o.userData.arm || !o.isSkinnedMesh) return;
    const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!si || !sw) return;
    const bones = o.skeleton.bones;
    const farben = new Float32Array(si.count * 3);
    for (let i = 0; i < si.count; i++) {
      let r = 0, gr = 0, bl = 0, summe = 0;
      for (let c = 0; c < 4; c++) {
        const gew = sw.getComponent(i, c);
        if (gew <= 0) continue;
        const bone = bones[si.getComponent(i, c)];
        let z = zonen.get(bone);
        if (z === undefined) { z = bone ? armZone(bone) : 2; zonen.set(bone, z); }
        const f = ARM_FARBEN[z];
        r += f.r * gew; gr += f.g * gew; bl += f.b * gew; summe += gew;
      }
      const f = ARM_FARBEN[2];
      farben[i * 3] = summe ? r / summe : f.r;
      farben[i * 3 + 1] = summe ? gr / summe : f.g;
      farben[i * 3 + 2] = summe ? bl / summe : f.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    o.material = Array.isArray(o.material) ? o.material.map(armMaterial) : armMaterial(o.material);
  });
}

/* ---------------------------------------------------------------------------------------------- */
/*  Vermessen: wo liegt die Waffe im Modell, wie kommt sie ins Bild                               */
/* ---------------------------------------------------------------------------------------------- */

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _m = new THREE.Matrix4();

/** Die drei Achsen des Bauraums im Modellraum: vom groessten Netz der Waffe, ueber den Knochen, an dem das meiste davon haengt. */
function bauAchsen(waffe) {
  const o = waffe.reduce((a, b) => (!a || b.geometry.attributes.position.count > a.geometry.attributes.position.count ? b : a), null);
  if (!o) return null;
  const R = o.matrixWorld.clone();
  if (o.isSkinnedMesh) {
    const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, zahl = new Map();
    for (let i = 0; i < si.count; i += 7) {
      let k = 0, best = -1;
      for (let c = 0; c < 4; c++) { const x = sw.getComponent(i, c); if (x > best) { best = x; k = si.getComponent(i, c); } }
      zahl.set(k, (zahl.get(k) || 0) + 1);
    }
    const k = [...zahl].sort((x, y) => y[1] - x[1])[0][0];
    R.multiplyMatrices(o.skeleton.bones[k].matrixWorld, o.skeleton.boneInverses[k]).multiply(o.bindMatrix);
  }
  return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => new THREE.Vector3(...a).transformDirection(R));
}

function vermesse(root, cfg) {
  root.updateMatrixWorld(true);
  const waffe = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    if (istArm(o, cfg)) return;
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
  // Muendung: Mitte der Begrenzung der vordersten 1,5 % (quer zur Achse), nicht der Schwerpunkt -
  // Muendungsbremsen haben oben Schlitze, unten volle Flaechen, der Schwerpunkt liegt dann daneben
  const quer = (richtung) => {
    const e1 = new THREE.Vector3().crossVectors(richtung, Math.abs(richtung.y) < 0.9 ? _w.set(0, 1, 0) : _w.set(1, 0, 0)).normalize();
    return [e1, new THREE.Vector3().crossVectors(e1, richtung)];
  };
  const scheibenMitte = (a, b, richtung, punkt, R) => {
    const [e1, e2] = quer(richtung);
    let lo1 = Infinity, hi1 = -Infinity, lo2 = Infinity, hi2 = -Infinity, k = 0;
    const s = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const t = (P(i, _v).dot(achse) - tmin) / L;
      if (t < a || t > b) continue;
      _w.subVectors(_v, punkt);
      const x = _w.dot(e1), y = _w.dot(e2);
      if (R && Math.hypot(x, y) > R) continue;
      lo1 = Math.min(lo1, x); hi1 = Math.max(hi1, x); lo2 = Math.min(lo2, y); hi2 = Math.max(hi2, y);
      s.add(_v); k++;
    }
    if (k < 3) return null;
    s.multiplyScalar(1 / k);
    // laengs: Schwerpunkt, quer: Mitte der Begrenzung
    const laengs = _w.subVectors(s, punkt).dot(richtung);
    return { k, r: Math.max(hi1 - lo1, hi2 - lo2) / 2,
      p: punkt.clone().addScaledVector(richtung, laengs).addScaledVector(e1, (lo1 + hi1) / 2).addScaledVector(e2, (lo2 + hi2) / 2) };
  };
  const vorn = schwerpunkt(0.985, 1.0);
  const mz = scheibenMitte(0.985, 1.0, achse, vorn, 0);
  const muendung = mz ? mz.p : vorn;
  const lauf = schwerpunkt(0.7, 0.8) ?? schwerpunkt(0.5, 0.9);
  const vor = muendung.clone().sub(lauf).normalize();
  if (!(vor.dot(achse) > 0.8)) vor.copy(achse);   // verbogene Schwerpunkte: Achse nehmen
  // Seele nachmessen: Hauptachse (groesste Streuung) des vorderen Drittels. Lauf, Gasrohr, Magazinrohr,
  // Schienen und Handschutz liegen dort alle parallel zur Seele, darum stimmt die Richtung, auch wenn
  // einzelne Teile ueber oder unter dem Lauf liegen. Frueher folgte die Richtung Gasrohr, Schiene oder
  // Oberkante (AK, SCAR, Saiga zielten zu hoch, Schrotflinte: Auge im Gehaeuse, Granatwerfer 20 Grad schief).
  {
    const vorne = [];
    for (let i = 0; i < N; i++) if ((P(i, _v).dot(achse) - tmin) / L >= 0.67) vorne.push(_v.clone());
    if (vorne.length >= 30) {
      const d = achse.clone();
      let dabei = vorne;
      // dreimal: Hauptachse rechnen, dann die Ausreisser weglassen (Riemen, Zweibein, haengende Teile)
      for (let runde = 0; runde < 3; runde++) {
        const m = new THREE.Vector3();
        for (const p of dabei) m.add(p);
        m.multiplyScalar(1 / dabei.length);
        const c = [0, 0, 0, 0, 0, 0];   // xx xy xz yy yz zz
        for (const p of dabei) {
          _v.subVectors(p, m);
          c[0] += _v.x * _v.x; c[1] += _v.x * _v.y; c[2] += _v.x * _v.z; c[3] += _v.y * _v.y; c[4] += _v.y * _v.z; c[5] += _v.z * _v.z;
        }
        for (let it = 0; it < 40; it++) {
          d.set(c[0] * d.x + c[1] * d.y + c[2] * d.z, c[1] * d.x + c[3] * d.y + c[4] * d.z, c[2] * d.x + c[4] * d.y + c[5] * d.z).normalize();
        }
        if (d.dot(achse) < 0) d.negate();
        if (runde === 2) break;
        const ab = vorne.map((p) => { _v.subVectors(p, m); return _v.addScaledVector(d, -_v.dot(d)).length(); });
        const mitte = [...ab].sort((x, y) => x - y)[ab.length >> 1];
        dabei = vorne.filter((p, i) => ab[i] <= mitte * 1.6);
        if (dabei.length < 30) { dabei = vorne; break; }
      }
      if (d.dot(achse) > 0.9) vor.copy(d);
    }
  }
  if (cfg.seele) vor.fromArray(cfg.seele).normalize();   // von Hand: Laufrichtung im Modell
  const oben = new THREE.Vector3(0, 1, 0);
  // Genauer als jede Messung an den Punkten: Im Bauraum ihres Netzes liegt jede Waffe gerade (laengs einer Achse). Wie dieser
  // Bauraum in der Ruhehaltung steht, sagt der Knochen, der das Gehaeuse traegt. Kampfgewehr und PP-19 waren 5 und 3 Grad
  // daneben gemessen, die Pistole wird im Paket 14 Grad gekippt gehalten (Sven, 26.12.2026: "der haelt die waffe schief").
  const bau = bauAchsen(waffe);
  if (bau) {
    const naechste = (r, min) => {
      let best = null, d = min;
      for (const a of bau) for (const v of [1, -1]) { const k = a.dot(r) * v; if (k > d) { d = k; best = a.clone().multiplyScalar(v); } }
      return best;
    };
    const v = naechste(achse, 0.9), o = naechste(oben, 0.8);
    if (v && o && Math.abs(v.dot(o)) < 0.01) { vor.copy(v); oben.copy(o); }
  }
  oben.addScaledVector(vor, -oben.dot(vor)).normalize();
  const rechts = new THREE.Vector3().crossVectors(vor, oben);

  // Laenge entlang der Seele, Visierhoehe ueber der Seele (Modellmass)
  let hinterst = 0, visier = -Infinity, seite = 0, seiteN = 0;
  for (let i = 0; i < N; i++) {
    _w.subVectors(P(i, _v), muendung);
    const t = _w.dot(vor);
    hinterst = Math.min(hinterst, t);
  }
  const Lb = -hinterst;
  // Visier: der hoechste Punkt der Waffe zwischen Schaft und Muendung. Darueber schaut man hinweg
  // (Kimme, Korn, Leuchtpunkt, Zielfernrohr liegen oben). Seitlich zaehlt die Mitte der obersten Punkte,
  // nicht der Schwerpunkt: sonst zog ein Magazin oder ein Griff an der Seite das Auge zur Seite.
  for (let i = 0; i < N; i++) {
    _w.subVectors(P(i, _v), muendung);
    const u = (_w.dot(vor) + Lb) / Lb;   // 0 hinten, 1 vorne
    if (u > 0.2 && u < 0.95) visier = Math.max(visier, _w.dot(oben));
  }
  for (let i = 0; i < N; i++) {
    _w.subVectors(P(i, _v), muendung);
    const u = (_w.dot(vor) + Lb) / Lb;
    if (u > 0.2 && u < 0.95 && _w.dot(oben) > visier - Lb * 0.02) { seite += _w.dot(rechts); seiteN++; }
  }
  const s = cfg.laenge / Lb;
  if (cfg.nullpunkt) muendung.addScaledVector(rechts, cfg.nullpunkt[0] / s).addScaledVector(oben, cfg.nullpunkt[1] / s);
  // linie: [Hoehe von Kimme und Korn ueber dem Lauf, Auge hinter der Muendung], abgelesen am Massblatt - sonst geschaetzt
  const visierH = cfg.linie?.[0] ?? Math.max(0.02, visier * s + (cfg.visierZu ?? 0.01) - (cfg.visierAbzug ?? 0));
  const visierX = cfg.linie ? 0 : seiteN ? (seite / seiteN) * s : 0;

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

  // Zielen: Seele genau nach vorne, Visierlinie durchs Auge.
  // Als Funktion, weil ein aufgestecktes Visier die Visierlinie hoeher legt (siehe _montiere).
  const ads = cfg.ads ?? {};
  // auge: wie weit hinter der Muendung das Auge steht (Meter).
  const zielBau = (hoehe, seitlich, auge = null) => {
    const z = { quat: quelleInv.clone(), pos: new THREE.Vector3() };
    const muendungAds = auge != null ? new THREE.Vector3(-seitlich, -hoehe, -auge)
      : new THREE.Vector3(-seitlich + (ads.x ?? 0), -hoehe + (ads.y ?? 0), -(cfg.laenge - AUGE_VOR_SCHAFT) + (ads.z ?? 0));
    z.pos.copy(muendungAds).sub(muendung.clone().multiplyScalar(s).applyQuaternion(z.quat));
    // Ohne Visier (Minigun): beim Zielen bleibt die Huefthaltung, nur etwas hoeher und mittiger
    if (cfg.ohneVisier) {
      z.quat.copy(huefte.quat);
      z.pos.copy(huefte.pos).add(new THREE.Vector3(-0.005, 0.02, 0));
    }
    return z;
  };
  const zielen = zielBau(visierH, visierX, cfg.linie?.[1]);

  /**
   * Der Knochen, an dem ein Punkt der Waffe haengt.
   *
   * Sven, 15.12.2026: Visier und Frontgriff standen neben der Waffe in der Luft. Grund: jeder
   * Aufsatz hing am Muendungsknochen. Bei den Paketen mit mehreren Knochen (Lauf, Gehaeuse,
   * Magazin, Verschluss) bewegt sich das Gehaeuse gegen den Lauf - und der Aufsatz wanderte mit
   * dem falschen Teil davon. Jetzt sucht jeder Aufsatz den Knochen seines eigenen Sitzes.
   */
  // Lage aller Knochen und Netze JETZT, in der Ruhehaltung: Der Waffenrahmen gilt nur fuer sie. Vorher nahm der Aufsatz die
  // Lage, die der Knochen beim Anstecken gerade hatte - wer in der Waffenkammer waehrend einer Bewegung ein Visier waehlte,
  // bekam es verdreht neben die Waffe (Sven, 26.12.2026).
  const ruhe = new Map();
  for (const o of waffe) {
    ruhe.set(o, o.matrixWorld.clone().invert());
    if (o.isSkinnedMesh) for (const b of o.skeleton.bones) if (!ruhe.has(b)) ruhe.set(b, b.matrixWorld.clone().invert());
  }
  const knochenBei = (ziel) => {
    let best = Infinity, traeger = 0;
    for (let i = 0; i < N; i++) {
      const d = P(i, _v).distanceToSquared(ziel);
      if (d < best) { best = d; traeger = i; }
    }
    const mesh = waffe[wo[traeger * 2]], vi = wo[traeger * 2 + 1];
    let k2 = mesh;
    if (mesh.isSkinnedMesh) {
      const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
      let k = 0, g = -1;
      for (let c = 0; c < 4; c++) { const ww = sw.getComponent(vi, c); if (ww > g) { g = ww; k = si.getComponent(vi, c); } }
      k2 = mesh.skeleton.bones[k] ?? mesh;
    }
    return { knochen: k2, inv: ruhe.get(k2).clone() };
  };
  // Knochen, der die Muendung traegt (fuers Muendungsfeuer)
  const { knochen, inv } = knochenBei(muendung);
  const feuerLokal = muendung.clone().applyMatrix4(inv);
  const feuerRichtung = vor.clone().transformDirection(inv);
  const knochenMass = knochen.getWorldScale(new THREE.Vector3()).x;

  // Waffenrahmen fuer die Aufsaetze: dieselben Koordinaten wie bei den Waffen aus Waffenkammer 1
  // (x nach rechts, y ueber der Seele, -z nach vorn, Ursprung am Laufende, in Metern). Die Punkte
  // der Waffe werden in diesen Rahmen umgerechnet; messeSitze aus attachments.js findet darin
  // Schiene, Handschutz und Seitenflanke wie gewohnt.
  const rahmenPunkte = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    _w.subVectors(P(i, _v), muendung);
    rahmenPunkte[i * 3] = _w.dot(rechts) * s;
    rahmenPunkte[i * 3 + 1] = _w.dot(oben) * s;
    rahmenPunkte[i * 3 + 2] = -_w.dot(vor) * s;
  }
  // Rahmen -> Modellraum: erst auf Modellmass zurueck, dann in die Waffenachsen, dann ans Laufende
  const rahmen = new THREE.Matrix4()
    .makeTranslation(muendung.x, muendung.y, muendung.z)
    .multiply(_m.makeBasis(rechts, oben, vor.clone().negate()))
    .multiply(new THREE.Matrix4().makeScale(1 / s, 1 / s, 1 / s));

  return {
    s, Lb, achse: achse.toArray(), vor: vor.toArray(), muendung: muendung.toArray(), huefte, zielen, zielBau,
    knochen, knochenInv: inv.clone(), knochenBei, feuerLokal, feuerRichtung, feuerMass: 1 / (s * knochenMass),
    netze: waffe, augeZ: cfg.linie?.[1] ?? null,
    rahmenPunkte, rahmen, visierH, visierX, mitteKamera: muendungZiel.clone().addScaledVector(D, -cfg.laenge * 0.6),
  };
}

/**
 * Drehrohr (Minigun). Sven, 16.12.2026: "die gattling schiesst aus der mitte ... sie sollte aus
 * den drehbaren laeufen schiessen und sich drehen". Die Muendung lag in der Mitte der vordersten
 * Scheibe - beim Laufbuendel ist das die Luecke zwischen den Laeufen. Jetzt:
 *  - das Buendel (Knoten cfg.drehLauf) bekommt einen eigenen Drehpunkt auf seiner Laengsachse,
 *    update() dreht es beim Feuern hoch und laesst es auslaufen;
 *  - die Muendung sitzt an der Spitze des obersten Laufs, fest am Gehaeuse (die Laeufe drehen
 *    unter ihr durch, wie beim echten Drehrohr).
 * Muss im Modellraum laufen (nach vermesse, bevor root in den Halter kommt). Aendert mass.
 */
function drehLaufBauen(root, cfg, mass) {
  const B = root.getObjectByName(cfg.drehLauf);
  if (!B) { console.warn(`[waffen2] ${cfg.id}: Laufbuendel ${cfg.drehLauf} fehlt`); return null; }
  root.updateMatrixWorld(true);
  const inv = B.matrixWorld.clone().invert();
  const pts = [];
  B.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const n = o.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / 20000));
    for (let i = 0; i < n; i += step) pts.push(o.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(o.matrixWorld).applyMatrix4(inv));
  });
  if (pts.length < 10) return null;

  // Laengsachse im Raum des Buendels: laengste Seite, nach vorn gerichtet
  const box = new THREE.Box3().setFromPoints(pts), gr = box.getSize(new THREE.Vector3());
  const achse = gr.x >= gr.y && gr.x >= gr.z ? new THREE.Vector3(1, 0, 0)
    : gr.y >= gr.z ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  if (achse.dot(new THREE.Vector3().fromArray(mass.vor).transformDirection(inv)) < 0) achse.negate();
  const oben = new THREE.Vector3(0, 1, 0).transformDirection(inv);
  oben.addScaledVector(achse, -oben.dot(achse)).normalize();
  const seite = new THREE.Vector3().crossVectors(achse, oben);

  // Vorderste Scheibe = die Laufspitzen. Ihre Mitte (quer) ist die Drehachse.
  let tmin = Infinity, tmax = -Infinity;
  for (const p of pts) { const t = p.dot(achse); tmin = Math.min(tmin, t); tmax = Math.max(tmax, t); }
  const vorne = pts.filter((p) => p.dot(achse) > tmax - (tmax - tmin) * 0.03);
  const sb = new THREE.Box3().setFromPoints(vorne), sm = sb.getCenter(new THREE.Vector3());
  const mitte = sm.addScaledVector(achse, -sm.dot(achse));   // Punkt auf der Achse (laengs bei 0)

  // Oberster Lauf: dichteste Stelle der Laufspitzen nahe "oben" (Winkel um die Achse)
  const quer = (p) => { const d = p.clone().sub(mitte); return [d.dot(seite), d.dot(oben)]; };
  const BINS = 72, hist = new Float32Array(BINS);
  let rMax = 0;
  for (const p of vorne) {
    const [x, y] = quer(p), r = Math.hypot(x, y);
    rMax = Math.max(rMax, r);
    hist[((Math.round(Math.atan2(x, y) / (2 * Math.PI) * BINS) % BINS) + BINS) % BINS]++;
  }
  let best = 0, bestN = -1;
  for (let b = -8; b <= 8; b++) {   // +-40 Grad um oben
    const i = (k) => hist[((b + k) % BINS + BINS) % BINS];
    const n = i(-1) + 2 * i(0) + i(1);
    if (n > bestN) { bestN = n; best = b; }
  }
  const winkel = best / BINS * 2 * Math.PI;
  // Mitte des Laufs: Schwerpunkt der Spitzen in einem Keil um diesen Winkel (ohne die Achse selbst)
  let sx = 0, sy = 0, k = 0;
  for (const p of vorne) {
    const [x, y] = quer(p), r = Math.hypot(x, y);
    if (r < rMax * 0.25) continue;
    let d = Math.atan2(x, y) - winkel;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > 0.42) continue;   // ~24 Grad: der Nachbarlauf liegt 60 Grad weiter
    sx += x; sy += y; k++;
  }
  if (!k) { sx = Math.sin(winkel) * rMax * 0.7; sy = Math.cos(winkel) * rMax * 0.7; k = 1; }
  const muendungB = mitte.clone().addScaledVector(achse, tmax)
    .addScaledVector(seite, sx / k).addScaledVector(oben, sy / k);

  // Drehpunkt einziehen: alles unter dem Buendel-Knoten an eine Gruppe auf der Achse haengen
  const dreher = new THREE.Group();
  dreher.name = 'drehLauf';
  dreher.position.copy(mitte);
  for (const kind of [...B.children]) { kind.position.sub(mitte); dreher.add(kind); }
  B.add(dreher);

  // Muendungsfeuer und Geschoss: am Gehaeuse (Elternknoten), nicht am drehenden Buendel
  const K = B.parent ?? B;
  K.updateWorldMatrix(true, false);
  B.updateWorldMatrix(true, true);
  const kInv = K.matrixWorld.clone().invert();
  mass.knochen = K;
  mass.knochenInv = kInv.clone();
  mass.feuerLokal = muendungB.clone().applyMatrix4(B.matrixWorld).applyMatrix4(kInv);
  mass.feuerRichtung = achse.clone().transformDirection(B.matrixWorld).transformDirection(kInv);
  mass.feuerMass = 1 / (mass.s * K.getWorldScale(new THREE.Vector3()).x);
  return { dreher, achse, winkel: 0, tempo: 0 };
}

/* ---------------------------------------------------------------------------------------------- */
/*  Arsenal                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------------------- */
/*  Stilles Modell fuer die Spielwelt (Waffe in der Hand einer Figur, siehe mitschuss.js)         */
/* ---------------------------------------------------------------------------------------------- */

const STAND_BILD = 512;                // Kantenlaenge der Bilder: in der Hand einer Figur ist die Waffe klein im Bild
const luft = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));

/** Material mit verkleinerten Bildern (spart Grafikspeicher, wenn Mitspieler verschiedene Waffen tragen). */
function standMaterial(m) {
  const neu = m.clone();
  const fertig = new Map();
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
    const t = m[k], bild = t?.image;
    if (!bild?.width) continue;
    if (!fertig.has(t)) {
      const f = Math.min(1, STAND_BILD / Math.max(bild.width, bild.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bild.width * f)); c.height = Math.max(1, Math.round(bild.height * f));
      c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
      const klein = t.clone();
      klein.source = new THREE.Source(c);
      klein.needsUpdate = true;
      fertig.set(t, klein);
    }
    neu[k] = fertig.get(t);
  }
  return neu;
}

/**
 * root (eine Kopie, ohne Eltern) in Ruhehaltung stellen, die Arme weglassen und den Rest festbacken: ein Netz je Material.
 * Rahmen wie bei den Waffen aus arsenal.js: Ursprung am Griff, -z vorn, Meter. Wo der Griff ist, zeigen die Haende im
 * Modell: Beim Gewehr haelt ihn die hintere, bei der Pistole beide.
 */
async function standBauen(root, w, idle, mass) {
  root.getObjectByName('muendungsfeuer')?.removeFromParent();
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(idle).play();
  mixer.update(0);
  root.updateMatrixWorld(true);
  const zumRahmen = mass.rahmen.clone().invert();
  // Huelle der vermessenen Waffe: was weit davon weg geparkt ist (Patronen, Ersatzmagazin), bleibt draussen
  const huelle = new THREE.Box3().setFromArray(mass.rahmenPunkte).expandByScalar(0.03);
  const netze = [], teile = new Map(), haende = [];
  (function sammle(o) { if (!o.visible) return; if (o.isMesh) netze.push(o); o.children.forEach(sammle); })(root);
  const p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
  for (const o of netze) {
    if (/^aufsatz-/.test(o.name)) continue;
    const g = o.geometry, pos = g.attributes.position, m = zumRahmen.clone().multiply(o.matrixWorld);
    if (istArm(o, w)) {                                    // nur messen, wo die Haende sind
      const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      if (o.isSkinnedMesh) for (let i = 0; i < pos.count; i += 5) {
        let k = 0, best = -1;
        for (let c = 0; c < 4; c++) { const x = sw.getComponent(i, c); if (x > best) { best = x; k = si.getComponent(i, c); } }
        const b = o.skeleton.bones[k];
        if (b && armZone(b) === 0) haende.push(o.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m));
      }
      continue;
    }
    if (w.ohne && w.ohne.test(o.name)) continue;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!teile.has(mat)) teile.set(mat, { pos: [], nor: [], uv: [], idx: [] });
    const t = teile.get(mat), ab = t.pos.length / 3, nor = g.attributes.normal, uv = g.attributes.uv;
    const drin = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      o.getVertexPosition(i, p);
      if (nor) {                                           // Normale: ein Punkt daneben auf demselben Weg durchs Skelett
        q.fromBufferAttribute(pos, i).addScaledVector(n.fromBufferAttribute(nor, i), 0.01 * mass.Lb);
        if (o.isSkinnedMesh) o.applyBoneTransform(i, q);
        q.applyMatrix4(m);
      }
      p.applyMatrix4(m);
      drin[i] = huelle.containsPoint(p) ? 1 : 0;
      t.pos.push(p.x, p.y, p.z);
      if (nor) { q.sub(p).normalize(); t.nor.push(q.x, q.y, q.z); } else t.nor.push(0, 1, 0);
      t.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    const ix = g.index, zahl = ix ? ix.count : pos.count;
    for (let i = 0; i + 2 < zahl; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
      if (drin[a] && drin[b] && drin[c]) t.idx.push(ab + a, ab + b, ab + c);
    }
    await luft();
  }
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  // Griff: zwei Haufen von Handpunkten entlang der Waffe suchen, der hintere (groesseres z) haelt den Griff
  const griff = new THREE.Vector3(0, -0.075, w.laenge * 0.62);
  let eine = w.laenge < 0.4;
  if (haende.length > 20) {
    let v = Infinity, h = -Infinity;
    for (const x of haende) { v = Math.min(v, x.z); h = Math.max(h, x.z); }
    for (let r = 0; r < 12; r++) {
      let sv = 0, nv = 0, sh = 0, nh = 0;
      for (const x of haende) if (Math.abs(x.z - v) < Math.abs(x.z - h)) { sv += x.z; nv++; } else { sh += x.z; nh++; }
      if (nv) v = sv / nv;
      if (nh) h = sh / nh;
    }
    eine ||= h - v < 0.12;
    griff.set(0, 0, 0); let k = 0;
    for (const x of haende) if (eine || Math.abs(x.z - v) >= Math.abs(x.z - h)) { griff.add(x); k++; }
    griff.multiplyScalar(1 / k);
  }
  const mess = griff.toArray().map((x) => +x.toFixed(3));
  griff.set(0, eine ? -0.036 : -0.075, griff.z);           // Seele ueber dem Griff wie bei den Waffen aus arsenal.js
  const gruppe = new THREE.Group();
  gruppe.name = `stand-${w.id}`;
  for (const [mat, t] of teile) {
    if (!t.idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2));
    g.setIndex(t.idx);
    g.translate(-griff.x, -griff.y, -griff.z);
    gruppe.add(new THREE.Mesh(g, standMaterial(mat)));
    await luft();
  }
  return { gruppe, muendung: griff.clone().negate(), mess };
}

const IDLE_INSPECT_AFTER = 7;

/** Gemerkte Aufsatzwahl der Waffen 2 (eigener Schluessel, damit Waffenkammer 1 nichts verliert). */
function ladeAufsatzWahl() {
  try { return JSON.parse(localStorage.getItem('fm.aufsaetze2') || '{}') || {}; } catch { return {}; }
}
const smooth = (x) => x * x * (3 - 2 * x);
const nah = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

let _loader = null;
// Netze mit Draco gepackt (flying_aussortiert/pruef/waffen_klein/klein.mjs), gleicher Entpacker wie in arsenal.js
const loader = () => (_loader ??= new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('./vendor/three/examples/jsm/libs/draco/gltf/')));

const _hOrt = new THREE.Vector3(), _hDir = new THREE.Vector3(), _hM = new THREE.Matrix4();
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
    this.loadout = { primary: 'w2_m4', secondary: 'w2_pp19' };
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
    this.aufsatzWahl = ladeAufsatzWahl();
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

  /* ---------------- Aufsaetze ----------------
   *
   * Sven, 15.12.2026: "wir werden jetzt alle waffen aus waffenkammer 2 nach waffenkammer 1 machen
   * und zwar so das die aufsaetze usw auch passen".
   *
   * Die Teile sind dieselben wie bei Waffenkammer 1 (attachments.js) und werden auch genauso
   * ausgerichtet. Der Unterschied: diese Waffen haengen an einem Skelett und bewegen sich. Darum
   * wird ein Aufsatz an den Knochen gehaengt, der die Muendung traegt - er macht jede Bewegung
   * mit, vom Nachladen bis zum Anschauen.
   */

  /** Gewaehlte Aufsaetze einer Waffe als { platz: id }. */
  aufsaetzeVon(id) {
    return { ...(this.aufsatzWahl[id] || {}) };
  }

  async setAufsaetze(id, wahl) {
    const passt = passendeAufsaetze(this.findWeapon(id)?.bauart);
    const sauber = {};
    for (const p of PLAETZE) if (wahl?.[p.id] && passt[p.id]?.includes(wahl[p.id])) sauber[p.id] = wahl[p.id];
    if (Object.keys(sauber).length) this.aufsatzWahl[id] = sauber;
    else delete this.aufsatzWahl[id];
    try { localStorage.setItem('fm.aufsaetze2', JSON.stringify(this.aufsatzWahl)); } catch { /* privat */ }
    const slot = this.slots.get(id) ?? await this.loadWeapon(id);
    if (!slot) return false;
    await this._montiere(slot, sauber);
    return true;
  }

  async _montiere(slot, wahl) {
    const w = slot.definition;
    const entry = slot.entry;
    const manifest = this.manifest ?? this.vorlage?.manifest;
    if (!entry || !manifest) return;
    const nr = (slot.montageNr = (slot.montageNr ?? 0) + 1);
    slot.basis ??= { camKick: w.camKick ?? 1, feuer: slot.flash?.scale ?? 1, scope: w.scope ?? null, adsFov: w.adsFov ?? null };
    // Erst alles laden, dann tauschen - sonst steht die Waffe kurz nackt da
    const teile = [];
    for (const p of PLAETZE) {
      const aid = wahl[p.id];
      if (!aid) continue;
      const e = manifest.attachments.find((a) => a.id === aid);
      if (e) teile.push([e, await ladeAufsatz(e, manifest)]);
    }
    if (nr !== slot.montageNr) return;   // inzwischen anders gewaehlt
    for (const m of slot.aufsatzMeshes ?? []) m.parent?.remove(m);
    slot.aufsatzMeshes = [];
    slot.optik = null;
    w.scope = slot.basis.scope;
    w.adsFov = slot.basis.adsFov;
    const mass = entry.mass;
    let visierH = mass.visierH, visierX = mass.visierX, augeZ = mass.augeZ;
    // eigene Kimme und Korn (oder den Tragegriff) wegklappen, solange ein Visier drauf ist
    for (const k of entry.klappen ?? []) k.visible = !teile.some(([e]) => e.type === 'sight');
    for (const k of entry.klappenVorn ?? []) k.visible = !teile.some(([e]) => e.type === 'muzzle');
    // Rahmen -> Knochen: der Aufsatz sitzt im Waffenrahmen, haengt aber am Knochen
    const zumKnochen = mass.knochenInv.clone().multiply(mass.rahmen);
    for (const [e, teil] of teile) {
      const vorn = e.type === 'muzzle' ? entry.vorn : null;
      const { m4, nodes: eigen, box } = fitAttachment(e, teil.boxen, vorn ? { ...entry.nodes, lauf: [0, entry.nodes.muzzle[1], vorn.z] } : entry.nodes);
      // Jeder Aufsatz haengt an dem Knochen, der sein Stueck Waffe traegt (Gehaeuse, Lauf,
      // Handschutz) - sonst wandert er beim Nachladen oder Schiessen von der Waffe weg.
      const sitz = box.getCenter(new THREE.Vector3()).applyMatrix4(mass.rahmen);
      const { knochen: knBone, inv: knInv } = mass.knochenBei(sitz);
      // Waffenrahmen -> Modell -> Knochen in Ruhehaltung: unabhaengig davon, was die Waffe gerade macht und woran sie haengt
      const zum = knInv.multiply(mass.rahmen);
      const m = zum.clone().multiply(m4), mVorn = eigen.vorn ? zum.clone().multiply(eigen.vorn) : null;
      if (vorn?.deckel) {
        const d = new THREE.Mesh(new THREE.CircleGeometry(vorn.deckel, 24).rotateY(Math.PI), new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.8, metalness: 0.2 }));
        d.matrixAutoUpdate = false; d.matrix.copy(zum).multiply(new THREE.Matrix4().makeTranslation(0, 0, vorn.z + 0.001)); d.frustumCulled = false; d.name = 'aufsatz-deckel';
        knBone.add(d); slot.aufsatzMeshes.push(d);
      }
      const halter = e.type === 'light' ? entry.nodes.lampe?.halter : null;
      if (halter) {   // Schienenstueck unter dem Lauf, an dem die Lampe haengt
        const [y0, y1, z0, z1] = halter;
        const h = new THREE.Mesh(new THREE.BoxGeometry(0.017, y1 - y0, z1 - z0).translate(0, (y0 + y1) / 2, (z0 + z1) / 2), new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.7, metalness: 0.35 }));
        h.matrixAutoUpdate = false; h.matrix.copy(zum); h.frustumCulled = false; h.name = 'aufsatz-halter';
        knBone.add(h); slot.aufsatzMeshes.push(h);
      }
      for (const src of teil.meshes) {
        if (src.vorn && !mVorn) continue;
        const mesh = new THREE.Mesh(src.geometry, src.material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(src.vorn ? mVorn : m);
        mesh.name = `aufsatz-${e.id}`;
        mesh.frustumCulled = false;
        if (src.material.transparent) mesh.renderOrder = 5;
        knBone.add(mesh);
        slot.aufsatzMeshes.push(mesh);
      }
      if (e.type === 'sight' && eigen.sight) {
        // Visierlinie wandert nach oben: beim Zielen schaut das Auge durch den Aufsatz,
        // nicht mehr ueber die Kimme der nackten Waffe
        // eigen.sight ist die Mitte des Visierfensters (attachments.js, fitAttachment)
        visierH = eigen.sight[1];
        visierX = 0;
        augeZ = eigen.augeZ;
        const zoom = e.zoom ?? 1;
        if (zoom >= 3) w.scope = { zoomFov: 75 / zoom, overlay: this.vorlage?.scopeOverlayUrl ?? '' };
        else if (e.absehen !== 'korn') {
          // Reflexvisier: Mitte des Glases als Punkt am Knochen merken, daran haengt der Leuchtpunkt
          const mitte = new THREE.Object3D();
          mitte.position.fromArray(eigen.sight).applyMatrix4(zum);
          knBone.add(mitte);
          slot.aufsatzMeshes.push(mitte);
          slot.optik = { mitte, oeffnung: e.fenster?.r ?? e.fenster?.h ?? 0.011, ring: e.absehen === 'ring' };
          if (zoom > 1) w.adsFov = 75 / zoom;   // Lupe hinter dem Holovisier: die Welt rueckt naeher
        }
      }
      if (e.type === 'muzzle' && eigen.muzzle) {
        // Muendungsfeuer wandert ans vordere Ende des Daempfers
        slot.flash?.group.position.copy(new THREE.Vector3().fromArray(eigen.muzzle).applyMatrix4(zumKnochen));
      }
    }
    if (!teile.some(([e]) => e.type === 'muzzle') && slot.flash) {
      slot.flash.group.position.copy(mass.feuerLokal);
    }
    entry.mass.zielen = mass.zielBau(visierH, visierX, augeZ);
    const wk = wirkungVon(wahl);
    w.camKick = slot.basis.camKick * wk.rueckstoss;
    slot.mods = { rueckstoss: wk.rueckstoss, laut: wk.laut };
    if (slot.flash) slot.flash.scale = slot.basis.feuer * wk.feuer;
    slot.wahl = { ...wahl };
  }

  async init() {
    if (this.ready) return;
    this.manifest = await loadWeaponManifest();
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
    // Leuchtpunkt im Visier: wie bei Waffenkammer 1 ein Kollimatorpunkt. Er steht auf der
    // Sehachse (0/0 im Kameraraum) und wird schwach, sobald das Auge seitlich am Glas vorbeischaut.
    const punkt = new THREE.Group();
    punkt.name = 'leuchtpunkt';
    // Deckendes Rot: addiert (AdditiveBlending) blieb vor hellem Himmel nur ein blassrosa Fleck uebrig
    const rot = (deckt) => new THREE.MeshBasicMaterial({ color: '#ff1e0a', transparent: true, opacity: deckt, depthTest: false, depthWrite: false, toneMapped: false });
    const kern = new THREE.Mesh(new THREE.CircleGeometry(1, 24), rot(1));
    const hof = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), rot(0.2));
    // Holovisiere: Kreis mit Punkt (65 Winkelminuten wie beim echten Vorbild)
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.0, 40), rot(0.9));
    punkt.add(hof, kern, ring);
    punkt.visible = false;
    punkt.renderOrder = 999;
    viewCamera.add(punkt);
    this.leuchtpunkt = punkt;
    this.vmCtx = { viewScene, viewCamera, huelsen: new Huelsen(viewCamera) };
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

  /** Datei laden, Arme einfaerben, Bewegungen anlegen und in Ruhehaltung vermessen. Dazwischen bekommt der Browser Luft. */
  async _roh(w) {
    const gltf = await loader().loadAsync(`${PFAD}${w.datei}.glb?v=${GLB_V}`);
    const root = gltf.scene;
    root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
    einheitsArme(root, w);
    await luft();
    // Fest angebaute Aufsaetze (Zielfernrohr, Schalldaempfer) ausblenden - Sven, 15.12.2026:
    // "entfernen alle aufsaetze von den waffen auch fest montierte". An ihre Stelle kommen die
    // Aufsaetze aus attachments.js. vermesse() ueberspringt unsichtbare Netze von selbst.
    // Dazu der Blender-Abfall der Pakete: "Plane" (weisser Balken) und "Circle" (rosa Ring)
    // standen in der Waffenkammer unter der Waffe herum (Sven, 15.12.2026).
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (ABFALL.test(o.name) || (w.weg && w.weg.test(o.name))) o.visible = false;
    });
    // Manche Pakete haben die Waffe 100-mal zu gross exportiert (die Arme stimmen): dann hier verkleinern
    if (w.waffeSkala) {
      root.traverse((o) => {
        if (!o.isMesh || o.userData.arm) return;
        o.geometry.scale(w.waffeSkala, w.waffeSkala, w.waffeSkala);
        if (w.waffeDrehX) o.geometry.rotateX(w.waffeDrehX);
        if (w.waffeDrehY) o.geometry.rotateY(w.waffeDrehY);
        if (w.waffeDrehZ) o.geometry.rotateZ(w.waffeDrehZ);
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
    await luft();
    const mass = vermesse(root, w);
    await luft();
    return { root, mixer, aktionen, mass };
  }

  async _lade(w) {
    const { root, mixer, aktionen, mass } = await this._roh(w);
    const drehLauf = w.drehLauf ? drehLaufBauen(root, w, mass) : null;
    const sitz = SITZ[w.id];
    const klappen = klappteile(mass.netze, mass.rahmen.clone().invert(), sitz?.klapp);   // root steht noch in Ruhe, ohne Halter
    // Eigener Daempfer (Sturmgewehr): verschwindet, sobald ein Muendungsteil gewaehlt ist
    const klappenVorn = klappteile(mass.netze, mass.rahmen.clone().invert(), sitz?.muendung?.klapp);
    // Kampfanzug: gleicher Aermel an allen Waffen, die Haende des Pakets bleiben (weapons/anzug.js)
    try { await ladeAnzug(); anzugAnPaket(root, (o) => istArm(o, w), { ...w.aermel, bildMass: 1 / mass.s }); } catch (err) { console.warn(`[waffen2] ${w.name}: Anzug fehlt:`, err?.message ?? err); }

    const halter = new THREE.Group();
    halter.name = `waffen2-${w.id}`;
    halter.scale.setScalar(mass.s);
    halter.add(root);
    const fuehrung = new THREE.Group();
    fuehrung.add(halter);
    fuehrung.visible = false;
    this.vmCtx.viewCamera.add(fuehrung);

    // Steckpunkte fuer Aufsaetze aus den Punkten im Waffenrahmen (Schiene, Handschutz, Flanke)
    const nodes = { muzzle: [0, 0, 0] };
    try {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(mass.rahmenPunkte, 3));
      geo.computeBoundingBox();
      messeSitze({ nodes }, [{ geometry: geo }], { kimme: false, einhand: w.class === 'secondary' });
    } catch (err) {
      console.warn(`[waffen2] ${w.name}: Steckpunkte nicht gemessen:`, err?.message ?? err);
    }

    if (sitz?.schiene) nodes.schiene = sitz.schiene;
    if (sitz?.lampe) nodes.lampe = sitz.lampe;
    const entry = { group: null, root, halter, fuehrung, mixer, aktionen, mass, nodes, muzzle: mass.feuerLokal, drehLauf, klappen, klappenVorn, vorn: sitz?.muendung ?? null };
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
    if (this.aufsatzWahl[w.id]) {
      await this._montiere(slot, this.aufsatzWahl[w.id])
        .catch((err) => console.warn(`[waffen2] Aufsaetze fuer ${w.name}:`, err?.message ?? err));
    }
    return slot;
  }

  /**
   * Eine Waffe als stilles Modell fuer die Spielwelt: { gruppe, muendung }, Ursprung am Griff, -z vorn, Meter. Ist sie im
   * Blickfeld schon geladen, wird sie von dort abgenommen. Sonst (Waffe eines Mitspielers) nur dafuer geladen und der
   * Rest gleich wieder weggeworfen. null, wenn es nicht geht.
   */
  standModell(id) {
    this._stand ??= new Map();
    if (!this._stand.has(id)) this._stand.set(id, this._standLaden(id).catch((err) => {
      console.warn(`[waffen2] ${id} fuer die Welt:`, err?.message ?? err);
      return null;
    }));
    return this._stand.get(id);
  }

  async _standLaden(id) {
    const slot = this.slots.get(id) ?? await this._ladend.get(id), w = this.findWeapon(id);
    if (slot) return standBauen(klonMitKnochen(slot.entry.root), w, slot.entry.aktionen.idle.getClip(), slot.entry.mass);
    if (!w || w.unavailable) return null;
    const { root, mixer, aktionen, mass } = await this._roh(w);
    mixer.stopAllAction();
    const stand = await standBauen(root, w, aktionen.idle.getClip(), mass);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const t of Object.values(m)) if (t?.isTexture) { t.dispose(); t.image?.close?.(); }
        m.dispose();
        for (const [alt, neu] of _armMats) if (neu === m) _armMats.delete(alt);
      }
    });
    return stand;
  }

  /* ---------------- Animationen ---------------- */

  _spiele(slot, name, fade = 0.12) {
    const A = slot.entry.aktionen;
    const neu = A[name];
    if (!neu) return 0;
    const an = slot.anim;
    const alt = an.name ? A[an.name] : null;
    const schleife = name === 'idle' || name === 'walk' || name === 'run'
      || (name === 'fire' && slot.definition.fireSchleife);
    // Schleifende Dauerfeuer-Animation (Minigun): nicht zuruecksetzen, wenn sie bereits laeuft
    if (!(schleife && an.name === name && neu.isRunning())) neu.reset();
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

  /** Ein Geraeusch beim Nachladen (Namen wie in WAFFEN2 ereignisse). */
  _ladeGeraeusch(n) {
    const a = this.audio;
    if (n === 'magout') a?.reloadStart?.();
    else if (n === 'magin') a?.reloadMid?.();
    else if (n === 'bolt') a?.reloadBolt?.();
    else if (n === 'auswurf') a?.play?.('bolt', { volume: 0.45, pitch: 1.3 });   // Auswerfer: leises Klicken
    else if (n === 'granate') a?.play?.('bolt', { volume: 0.8, pitch: 0.75 });   // Granate rastet ein
    else if (n === 'zu') a?.play?.('bolt', { volume: 1, pitch: 0.6 });          // Lauf schlaegt zu
    else if (n === 'verschlussAuf') a?.play?.('bolt', { volume: 0.9, pitch: 0.8 });  // Repetierer: Verschluss zurueck
    else if (n === 'verschlussZu') a?.play?.('bolt', { volume: 1.1, pitch: 1.05 });  // Repetierer: Verschluss vor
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
    this.audio?.shot?.(w.sound, s.mods?.laut < 1 ? { laut: s.mods.laut } : undefined);
    if (!s.entry.aktionen.repetieren) this._huelse(s);       // Repetierer: erst wenn der Verschluss aufgeht
    this.onShotFired?.(w, w);
  }

  /** Huelse rechts am Gehaeuse, auf Hoehe der Visierschiene. Der Granatwerfer behaelt seine in der Trommel. */
  _huelse(s) {
    const w = s.definition, h = this.vmCtx?.huelsen;
    if (!h || w.id === 'w2_granatwerfer') return;
    const vc = this.vmCtx.viewCamera, m = s.entry.mass, lang = w.laenge ?? 0.8;
    s.entry.halter.updateWorldMatrix(true, false); vc.updateMatrixWorld();
    _hM.copy(vc.matrixWorld).invert().multiply(s.entry.halter.matrixWorld).multiply(m.rahmen);
    const z = w.huelse?.[2] ?? (s.entry.nodes.schiene?.z ?? lang * 0.55);
    _hOrt.set(w.huelse?.[0] ?? 0.02, w.huelse?.[1] ?? 0.008, z).applyMatrix4(_hM);
    _hDir.set(0, 0, -1).transformDirection(_hM);
    h.wirf(_hOrt, _hDir, /Pistole|Maschinenpistole/.test(w.role) ? 'pistole' : /MG/.test(w.role) ? 'mg' : 'gewehr');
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
    const nahe = w.nahe ?? 0.01;
    if (Math.abs(vc.aspect - this.camera.aspect) > 1e-3 || vc.near !== nahe) { vc.aspect = this.camera.aspect; vc.near = nahe; vc.updateProjectionMatrix(); }

    if (st.reloading && performance.now() > st.reloadEnd) this._finishReload(s);
    // Pistole: der linke Arm haengt in Ruhe am Bildrand, sein Aermel ragte unten links herein. Zu sehen nur, wenn er etwas tut.
    if (w.linksNurBeimLaden) { const l = (s.entry.aermelL ??= s.entry.root.getObjectByName('anzug-L')); if (l) l.visible = st.reloading || this.meleeT > 0; }
    this.vmCtx.huelsen?.update(dt);
    st.cooldown = Math.max(0, st.cooldown - dt);
    const meleeing = this.meleeT > 0;
    const drawing = an.name === 'draw' && an.t < an.dauer * 0.6;

    // Nachladen: Geraeusche an den Stellen des Clips, Munition am Ende
    if (st.reloading) {
      st.reloadT += dt;
      const u = st.reloadT / Math.max(0.01, st.reloadDauer);
      let plan = w.ereignisse;                // Liste [Name, Anteil] oder { magout, magin, bolt }
      if (!Array.isArray(plan)) {
        const e = plan ?? { magout: 0.22, magin: 0.6, bolt: 0.85 };
        plan = [['magout', e.magout], ['magin', e.magin]];
        if (st.mag === 0 && !w.patronenweise) plan.push(['bolt', e.bolt]);
      }
      while (st.ereignis < plan.length && u >= plan[st.ereignis][1]) {
        this._ladeGeraeusch(plan[st.ereignis][0]);
        st.ereignis++;
      }
    }

    // Abfolge und Rueckkehr in die Grundhaltung
    an.t += dt;
    an.rest -= dt;
    // Repetierer: Verschluss auf und zu dann, wenn die Hand ihn bewegt (nicht schon im Nachhall des Schusses)
    if (an.name === 'repetieren') {
      const plan = w.repetierGeraeusch ?? [['verschlussAuf', 0.3], ['verschlussZu', 0.62]];
      const u = an.t / Math.max(0.01, an.dauer);
      while (an.ereignis < plan.length && u >= plan[an.ereignis][1]) {
        this._ladeGeraeusch(plan[an.ereignis][0]);
        if (plan[an.ereignis][0] === 'verschlussAuf') this._huelse(s);
        an.ereignis++;
      }
    }
    if (an.rest <= 0.1 && an.dauer !== Infinity) {
      if (an.name === 'reloadStart' || an.name === 'reloadEins') {
        // eine Patrone ist drin (zaehlt sofort, damit man zwischendurch schiessen kann)
        const st = s.state;
        if (w.patronenweise && st.mag < w.magazineSize && st.reserve > 0) { st.mag++; st.reserve--; }
        if (an.folge && an.folge.rest > 0 && !an.folge.abbruch) { an.folge.rest--; this._spiele(s, 'reloadEins', 0.05); }
        else this._spiele(s, 'reloadSchluss', 0.05);
        if (w.patronenweise) this.audio?.reloadMid?.();
      } else if (an.name === 'fire' && A.repetieren) {
        // Repetierer: nach jedem Schuss durchladen
        this._spiele(s, 'repetieren', 0.06);
        an.ereignis = 0;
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

    // Schiessen (Repetierer: erst wieder, wenn durchgeladen ist)
    const repetiert = Boolean(A.repetieren) && (an.name === 'fire' || an.name === 'repetieren');
    const canFire = !st.reloading && !meleeing && !sprinting && !drawing && !repetiert;
    if (this.triggerHeld && canFire && st.cooldown <= 0 && !(w.fireMode !== 'auto' && st.latch)) {
      if (st.mag > 0) this._fire(s);
      else if (!st.latch) {
        this.audio?.dryFire?.();
        st.latch = true;
        if (st.reserve > 0) this.reload();
      }
    }
    if (!this.triggerHeld) st.shots = 0;
    if (st.mag === 0 && st.reserve > 0 && !st.reloading && !this.triggerHeld && !repetiert) {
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
    // Drehrohr: Laeufe drehen beim Feuern schnell hoch und laufen nach dem Loslassen langsam aus.
    // 12 rad/s: schneller sieht es bei sechs Laeufen und 30-60 Bildern/s wie Rueckwaertsdrehen aus.
    const dl = s.entry.drehLauf;
    if (dl) {
      const dreht = this.triggerHeld && !st.reloading && !meleeing && !sprinting;
      dl.tempo = nah(dl.tempo, dreht ? 12 : 0, dreht ? 7 : 1.3, dt);
      if (dl.tempo < 0.05 && !dreht) dl.tempo = 0;
      dl.winkel = (dl.winkel + dl.tempo * dt) % (2 * Math.PI);
      dl.dreher.quaternion.setFromAxisAngle(dl.achse, dl.winkel);
    }
    this._fuehre(s, dt, { speed, grounded, moving });
    this._leuchtpunkt(s);

    // Muendungsfeuer ausblenden
    if (s.flash && s.flash.t > 0) {
      s.flash.t -= dt;
      if (s.flash.t <= 0) { s.flash.group.visible = false; this.flashLight.intensity = 0; }
    }
    const zielFov = VM_FOV * (1 - 0.1 * this.adsT);
    if (Math.abs(vc.fov - zielFov) > 0.01) { vc.fov = zielFov; vc.updateProjectionMatrix(); }
  }

  /**
   * Leuchtpunkt im Reflexvisier. Ein Rotpunktvisier ist ein Kollimator: der Punkt steht im
   * Unendlichen auf der Rohrachse, also im Kameraraum immer geradeaus (x = y = 0). Er wird
   * blass, sobald das Auge seitlich am Glas vorbeischaut, und ist ganz weg, wenn man nicht zielt.
   */
  _leuchtpunkt(s) {
    const p = this.leuchtpunkt;
    if (!p) return;
    const o = s.optik;
    if (!o || this.adsT < 0.15 || this.isScoped) { p.visible = false; return; }
    const vc = this.vmCtx.viewCamera;
    vc.updateWorldMatrix(true, false);
    o.mitte.updateWorldMatrix(true, false);
    const m = o.mitte.getWorldPosition(_w);
    vc.worldToLocal(m);
    const tiefe = -m.z;
    if (tiefe <= 0.02) { p.visible = false; return; }
    // Wie weit neben der Glasmitte landet der Punkt? Danach wird er blass (Vignette).
    const ab = Math.hypot(m.x, m.y);
    const alpha = THREE.MathUtils.clamp(1 - (ab - o.oeffnung * 0.5) / (o.oeffnung * 0.55), 0, 1) * this.adsT;
    if (alpha <= 0.02) { p.visible = false; return; }
    p.visible = true;
    p.position.set(0, 0, m.z);
    p.scale.setScalar(tiefe * (o.ring ? 0.0036 : 0.0045));   // Punkt mit etwa 0,25 Grad - so gross wie in anderen Spielen
    p.children[0].material.opacity = 0.2 * alpha;
    p.children[1].material.opacity = alpha;
    p.children[2].visible = Boolean(o.ring);
    p.children[2].material.opacity = 0.9 * alpha;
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
