// Waffen-Arsenal von Flying Much: eigene, aus Code gebaute Waffen (src/weapons/) mit Händen,
// Animationen (Ziehen, Zielen, Nachladen), Rückstoßmuster, Magazinen, Mündungsfeuer und Zielfernrohr.
// Die Schnittstelle (equip, switchSlot, setTrigger, reload, melee, update, render, currentWeapon, ammo …)
// ist dieselbe wie beim früheren Arsenal, damit main.js kaum angepasst werden musste.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone as klonMitKnochen } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createViewmodelStueckweise } from './weapons/lite.js?v=50';
import { schieneTextur, SCHIENE_F_MAX } from './weapons/stoff.js?v=2';
import { baueRaygun, RAYGUN_ID, RAYGUN_URL, RAYGUN_HUEFTE } from './weapons/raygun.js?v=5';
import { ladeAnzug, aermelAn, handAn, HANDSCHUH_FARBE } from './weapons/anzug.js?v=4';
import { Huelsen } from './huelsen.js?v=1';
import { armbrustSitz } from './weapons/clips.js?v=9';
import { WEAPON_DEFS, buildRecoilPattern } from './weapons/defs.js?v=5';
import { Rng } from './weapons/rng.js';
import { buildRifle } from './weapons/models/rifle.js?v=2';
import { buildSmg } from './weapons/models/smg.js';
import { buildPistol } from './weapons/models/pistol.js';
import { buildSniper } from './weapons/models/sniper.js';
import { buildAssault2 } from './weapons/models/assault2.js';
import { buildBullpup } from './weapons/models/bullpup.js';
import { buildKnife } from './weapons/models/knife.js';
import { buildGrenade } from './weapons/models/grenade.js';
import { loadWeaponManifest, modelUrl, manifestWeapons } from './weapon-manifest.js?v=13';
import { ARTEN as GESCHOSS_ARTEN } from './projectiles.js?v=1';
import { messeSitze, obenImKorridor, untenBei, REFERENZ, fitAttachment, ladeAufsatz, wirkungVon, PLAETZE, passendeAufsaetze, teileMagazin, teileKlappe, teileKasten, MUEND_LUFT, SITZ, klappteile, kerbeSchneiden } from './attachments.js?v=23';

/** Liest einen gespeicherten Wert aus dem Browser; kaputt oder gesperrt gibt den Ersatz. */
function ladeGespeichert(key, ersatz) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v && typeof v === 'object' ? v : ersatz;
  } catch {
    return ersatz;
  }
}

const R = WEAPON_DEFS.rifle;
const S = WEAPON_DEFS.smg;
const P = WEAPON_DEFS.pistol;
// Sven, 26.12.2026: "der hält die waffe schief" - die beiden Pistolen waren 6 Grad nach links gerollt (P.hipRot). Die Raygun behaelt ihre Haltung.
const GERADE = [P.hipRot[0], P.hipRot[1], 0];

/* -------------------------------------------------------------------------- */
/*  Hände an neue Modelle anpassen                                            */
/* -------------------------------------------------------------------------- */
// Die Handziele des Grundgewehrs (rifle.js) sind sorgfältig eingemessen. Neue Modelle bekommen
// dieselben Handhaltungen, verschoben um den Abstand ihrer Griff-Oberkante bzw. ihres Handschutzes.
const RIFLE_GRIP_TOP = [0, 0.035, 0.0];   // vordere Oberkante des Pistolengriffs im Grundgewehr
const RIFLE_HG = { axisY: 0.075, r: 0.0271 };
const RIFLE_HAND_Z = -0.235;
// Griff der Taiga-47 (prepare von ak_tripo). Ausgerichtete Manifest-Gewehre liegen genau dort.
const TAIGA_GRIP_TOP = [0, 0.026, -0.002];
const TAIGA_HAND_Z = -0.255;              // handZ in rifle.js: wo die Knöchel der linken Hand den Handschutz kreuzen

/**
 * Linke Hand am echten Handschutz (Sven, 26.12.2026: Gun "wie China-Staebchen", AK-47 "als ob ich jemand gruessen will", M249). Die
 * Finger wurden auf ein rundes Rohr eingestellt, diese drei Handschuetze sind aber schmal und hoch: die Finger standen gerade daneben.
 * Jetzt liegt die Handflaeche unten an, jeder Finger ist gebeugt, bis er rechts anliegt, der Daumen links (gerechnet an den Netzen der
 * Modelle, Abstand unter 1 mm). pose: Winkel je Gelenk wie HAND_POSES in hands.js.
 */
const HAND_L = {
  m249_saw: { pos: [-0.0649, 0.0106, -0.1979], finger: [0.7391, 0.1502, -0.6566], back: [0.3337, -0.9285, 0.163],
    pose: { fingers: [[0.32, 0.417, 0.406], [0.455, 0.615, 0.417], [0.5, 0.615, 0.417], [0.575, 0.697, 0.474]], thumb: [0.4, 0.4], thumbBase: [-0.3, 0.693, 0.693] } },
};

function fitGrips(model, ref, { gripTop, handZ }) {
  const n = model.nodes;
  const d = gripTop.map((v, i) => v - RIFLE_GRIP_TOP[i]);
  n.gripR = { pos: ref.nodes.gripR.pos.map((v, i) => v + d[i]), finger: ref.nodes.gripR.finger, back: ref.nodes.gripR.back };
  // Letzte Sicherung: die Schusshand darf nie hinter dem Heck der Waffe liegen,
  // sonst hält sie nichts und steht so dicht an der Kamera, dass man sie nicht
  // mehr sieht. 3 cm, damit die Finger im Körper liegen und nicht auf der Kante.
  if (n.heck && n.gripR.pos[2] > n.heck[2] - 0.03) {
    n.gripR.pos = [n.gripR.pos[0], n.gripR.pos[1], n.heck[2] - 0.03];
  }
  const hg = n.handguard;
  const axisY = hg ? hg.axis[1] : n.muzzle[1];
  // Seitlich ebenso: die Hand hängt an der gemessenen Achse, nicht an x = 0.
  const axisX = hg ? hg.axis[0] : 0;
  const r = hg ? hg.r : RIFLE_HG.r;
  const gl = ref.nodes.gripL;
  // Der Knöchelpunkt steht fest (Grundgewehr, -0.255). Bei einer kurzen Waffe liegt
  // er VOR der Mündung, und die Stützhand greift in die Luft vor dem Lauf. Darum
  // nach hinten auf die Mitte des Handschutzes begrenzen — bei voller Länge liegt
  // die Handschutzmitte weiter vorn als -0.255, dort ändert sich also nichts.
  // Und nie dichter als 9 cm an der Muendung: die Hand braucht ihre eigene Breite (Knoechel
  // bis Handballen rund 9 cm) auf dem Handschutz. Bei kurzen Waffen rutscht sie dafuer nach hinten.
  const hzMuendung = n.muzzle ? n.muzzle[2] + 0.09 : -Infinity;
  const hz = Math.max(hg ? Math.max(handZ, (hg.z0 + hg.z1) / 2) : handZ, hzMuendung);
  // Die linke Hand liegt unter dem Handschutz (rifle.js gripL). Bei einem dickeren Handschutz
  // rutscht sie entsprechend tiefer. Zum Knöchelpunkt hz steht sie wie beim Grundgewehr.
  n.gripL = {
    pos: [axisX + gl.pos[0] - (r - RIFLE_HG.r),
          axisY + (gl.pos[1] - RIFLE_HG.axisY) - (r - RIFLE_HG.r),
          hz + (gl.pos[2] - RIFLE_HAND_Z)],
    finger: gl.finger,
    back: gl.back,
  };
  if (HAND_L[model.id]) n.gripL = HAND_L[model.id];
}

/**
 * Messer: so gedreht, dass der Griff wie ein Pistolengriff in der Hand liegt (18° nach hinten
 * geneigt, Klinge oben, Schneide nach vorne). Dann passt die eingemessene Pistolen-Handhaltung;
 * die gekippte Haltung (hipRot) bringt die Klinge nach vorne. Linke Hand außer Sicht.
 */
// Flying Much, 06.12.2026: Schusshand an Pistolen um 30 Grad um die Griffachse gedreht
// (Achse 0/-0.951/0.309, also 18 Grad nach hinten geneigt wie der Griff, durch die Griffmitte
// 0/-0.04/-0.022 der Vintage 9). Der Handrücken zeigt jetzt nach rechts hinten statt nach rechts
// vorne: von hinten gesehen liegt die Hand um den Griff wie in Svens Vorlage
// (pruef/vorlage_pistole.png), von den Fingern schauen links nur die Kuppen heraus. Das
// Handgelenk sitzt dadurch hinter der Griffmitte statt 2,8 cm rechts davon.
// Vorher: pos [0.028, 0.003, 0.07], finger [0, -0.315, -0.949], back [0.98, 0, -0.2] (gilt
// weiter fürs Messer, MESSER_GRIP_R).
const PISTOL_GRIP_R = { pos: [-0.0261, 0.0032, 0.0705], finger: [0.5, -0.274, -0.822], back: [0.944, 0.159, 0.29] };
const MESSER_GRIP_R = { pos: [0.028, 0.003, 0.07], finger: [0, -0.315, -0.949], back: [0.98, 0, -0.2] };
const PISTOL_GRIP_L = { pos: [-0.03, -0.012, 0.076], finger: [0.34, -0.28, -0.9], back: [0.15, 0.93, -0.33] };
// Kippung des Messers um die Querachse (72 Grad): Klinge oben, Schneide vorn. Der Schnitt
// (schnittHaltung) rechnet mit denselben Achsen, deshalb als Konstante.
const MESSER_DREH = 1.25;
function prepareKnife(model) {
  // Rücken oben am Griffanfang (0, 0.014, -0.058) landet im Ursprung (Daumenbeuge wie bei der Pistole)
  const m4 = new THREE.Matrix4().makeRotationX(MESSER_DREH)
    .premultiply(new THREE.Matrix4().makeTranslation(0, -0.0595, 0.005));
  const body = model.body;
  model.body = {
    name: body.name,
    build: () => {
      const map = body.build();
      for (const g of map.values()) g.applyMatrix4(m4);
      return map;
    },
  };
  const tf = (p) => new THREE.Vector3().fromArray(p).applyMatrix4(m4).toArray();
  const n = model.nodes;
  n.gripR = MESSER_GRIP_R;
  n.gripL = { pos: [-0.32, -0.34, 0.2], finger: [0.82, 0.5, -0.28], back: [-0.5, 0.32, -0.8] };
  n.tip = tf(n.tip);
  n.muzzle = n.tip;
  n.sight = [0, 0.05, 0];
  n.eject = [0, 0, 0];
  n.magSeat = { pos: [0, 0, 0], rot: [0, 0, 0] };
  n.magDrop = [0, -0.3, 0];
  model.moving = {};
}

/**
 * Baut den Bolzen einer Armbrust und legt ihn in die Rinne.
 *
 * Die Armbrust-Modelle bringen keinen mit. Ohne ihn greift die Hand beim Nachladen ins
 * Leere - derselbe Fehler, den bei den Gewehren das herausgeschnittene Magazin behebt.
 * Der Ursprung des Teils ist das Nockende hinten, der Bolzen zeigt nach vorn (-Z); so
 * kann die Hand ihn hinten anfassen und vorn in die Sehne schieben.
 *
 * Setzt `nodes.pfeilSitz` und gibt die Meshes zurueck.
 */
function baueBolzen(nodes) {
  const { schiene, nussZ } = armbrustSitz(nodes);
  const laenge = Math.max(0.16, Math.min(0.42, nussZ - (nodes.muzzle[2] + 0.04)));
  const Ls = laenge - 0.03;                                   // Schaft ohne Spitze
  const schaftGeo = new THREE.CylinderGeometry(0.0045, 0.0045, Ls, 8, 1);
  schaftGeo.rotateX(-Math.PI / 2);                            // Zylinderachse +Y -> -Z
  schaftGeo.translate(0, 0, -Ls / 2);
  const spitzeGeo = new THREE.ConeGeometry(0.009, 0.03, 8);
  spitzeGeo.rotateX(-Math.PI / 2);
  spitzeGeo.translate(0, 0, -Ls - 0.015);
  const schaftMat = new THREE.MeshStandardMaterial({ color: 0x6b6258, roughness: 0.62, metalness: 0.3 });
  const spitzeMat = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.35, metalness: 0.85 });
  const federMat = new THREE.MeshStandardMaterial({ color: 0xb3402f, roughness: 0.85, metalness: 0 });
  const meshes = [
    { geometry: schaftGeo, material: schaftMat },
    { geometry: spitzeGeo, material: spitzeMat },
  ];
  // Zwei Leitfedern am Nockende, senkrecht und waagerecht
  for (const [sx, sy] of [[0.0016, 0.019], [0.019, 0.0016]]) {
    const f = new THREE.BoxGeometry(sx, sy, 0.05);
    f.translate(0, 0, -0.038);
    meshes.push({ geometry: f, material: federMat });
  }
  // Die gemessene "Schiene" ist der hoechste Punkt der Waffe - bei der Meshy-Armbrust die
  // Oberkante des Buegels, nicht die Rinne darunter. Der Bolzen liegt 1 cm tiefer, sonst
  // schwebt er ueber dem Schaft (im Bilderstreifen zu sehen gewesen).
  /**
   * Der Bolzen gehoert in die Rinne, also auf die Laufachse — nicht unter den hoechsten
   * Punkt der Waffe. `schiene` ist bei der Meshy-Armbrust die Oberkante des Buegels: bei
   * y 0,030, waehrend die Laufachse bei y -0,027 liegt. Der Bolzen schwebte damit 4,2 cm
   * ueber dem Schaft, bei einer Waffe, die insgesamt nur 13 cm hoch ist.
   */
  nodes.pfeilSitz = { pos: [0, Math.min(schiene - 0.01, (nodes.bohrung ?? nodes.muzzle[1]) + 0.007), nussZ], rot: [0, 0, 0] };
  return meshes;
}

/**
 * Batterie für die Klappwaffen (Raygun). Sven, 13.12.2026, mit einem Foto: "so sieht das aus,
 * wenn man die Strahlenkanone lädt - mit der linken Hand aufklappen, dann die Batterie
 * einstecken und wieder zuklappen." Also keine kleine graue Zelle mehr, sondern eine richtige
 * Batterie wie auf dem Bild: gelbe Hülle mit rotem Blitz und schwarzen Rändern, Metallkappen,
 * vorn der Pluspol. Die Aufschrift vom Foto ist nicht übernommen, das Bild ist eigenes Design.
 * Ein schmaler Ring am Pluspol leuchtet in der Farbe des Geschosses.
 *
 * Die Batterie steckt IM Vorderteil: längs zum Lauf (Achse -Z), gleich vor der Schnittkante.
 * Klappt das Vorderteil herunter, kommt seine Öffnung nach oben zum Spieler, die Hand schiebt
 * die Batterie längs hinein, und beim Zuklappen dreht sie mit (viewmodel.js, zelleImKlappe).
 * Dadurch steckt sie nie in der Wand des heruntergeklappten Vorderteils.
 *
 * Die Größe kommt aus dem Vorderteil selbst: so dick, wie sein Querschnitt hergibt (30 %),
 * und 60 % seiner Länge, damit sie bei jeder Klappwaffe hineinpasst.
 *
 * nodes.zelleImKlappe = Sitz im Raum des Vorderteils (Scharnier = 0), nodes.zelleSitz = derselbe
 * Sitz bei geschlossener Klappe im Waffenraum (Ruhelage beim Bauen, Handweg in clips.js).
 */
let _batterieBild = null;
function batterieBild() {
  if (_batterieBild) return _batterieBild;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  // u läuft um die Batterie herum, v längs: oben im Bild ist der Pluspol (vorn, -Z)
  g.fillStyle = '#f4c21f'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#16181c'; g.fillRect(0, 0, 256, 16); g.fillRect(0, 112, 256, 16);
  g.fillStyle = '#d8261c'; g.fillRect(0, 16, 256, 5); g.fillRect(0, 107, 256, 5);
  for (const mx of [64, 192]) {                      // zwei Blitze: einer ist von jeder Seite zu sehen
    g.fillStyle = '#d8261c';
    g.beginPath();
    g.moveTo(mx + 10, 26); g.lineTo(mx - 16, 68); g.lineTo(mx - 1, 68);
    g.lineTo(mx - 10, 102); g.lineTo(mx + 17, 56); g.lineTo(mx + 2, 56); g.closePath();
    g.fill();
    g.strokeStyle = '#16181c'; g.lineWidth = 2.5; g.stroke();
  }
  _batterieBild = new THREE.CanvasTexture(c);
  _batterieBild.colorSpace = THREE.SRGBColorSpace;
  _batterieBild.anisotropy = 4;
  return _batterieBild;
}
function baueZelle(nodes, box, achse, farbe) {
  const bohrung = nodes.bohrung ?? nodes.muzzle[1];
  const breite = box.max.x - box.min.x, hoehe = box.max.y - box.min.y, laenge = achse[2] - box.min.z;
  const R = THREE.MathUtils.clamp(0.3 * Math.min(breite, hoehe), 0.009, 0.015);
  const L = Math.min(Math.max(0.6 * laenge, 0.04), 0.07, Math.max(0.02, laenge - 0.012));
  // Höhe im Vorderteil: auf der Laufachse, aber ganz innerhalb seines Querschnitts
  const yUnten = R + 0.003, yOben = hoehe - R - 0.003;
  const y = yOben > yUnten ? THREE.MathUtils.clamp(bohrung - achse[1], yUnten, yOben) : hoehe / 2;
  const z = -(0.004 + L / 2);                                 // gleich vor der Schnittkante
  const rund = (r, h, zMitte) => {
    const k = new THREE.CylinderGeometry(r, r, h, 20, 1);
    k.rotateX(-Math.PI / 2);                                  // Achse +Y -> -Z (oben = vorn = Pluspol)
    k.translate(0, 0, zMitte);
    return k;
  };
  const kappe = 0.0035, huelleL = L - 2 * kappe;
  const mHuelle = new THREE.MeshStandardMaterial({ map: batterieBild(), roughness: 0.42, metalness: 0.05 });
  const mMetall = new THREE.MeshStandardMaterial({ color: 0xd4d7dc, roughness: 0.28, metalness: 0.9 });
  const mLeucht = new THREE.MeshStandardMaterial({
    color: new THREE.Color(farbe ?? '#9ad8ff'),
    emissive: new THREE.Color(farbe ?? '#9ad8ff'),
    emissiveIntensity: 2.2,
    roughness: 0.25,
    metalness: 0,
  });
  nodes.zelleImKlappe = { pos: [0, y, z], rot: [0, 0, 0] };
  nodes.zelleSitz = { pos: [achse[0], achse[1] + y, achse[2] + z], rot: [0, 0, 0] };
  return [
    { geometry: rund(R, huelleL, 0), material: mHuelle },
    { geometry: rund(R * 0.97, kappe, -huelleL / 2 - kappe / 2), material: mMetall },              // vorn
    { geometry: rund(R * 0.97, kappe, huelleL / 2 + kappe / 2), material: mMetall },               // hinten
    { geometry: rund(R * 0.38, 0.004, -L / 2 - 0.002), material: mMetall },                       // Pluspol
    { geometry: rund(R * 1.015, 0.0022, -huelleL / 2 + 0.0035), material: mLeucht },              // Leuchtring
  ];
}

/** Linsen (eigene Assembly `glass`) werden als zusätzliches, unbewegtes Teil mitgebaut. */
function attachGlass(model) {
  if (model.glass) model.moving = { ...model.moving, glass: model.glass };
}

/* -------------------------------------------------------------------------- */
/*  Waffen aus GLB-Dateien (z. B. Tripo, Meshy)                               */
/* -------------------------------------------------------------------------- */
/**
 * Lädt eine (vorher verkleinerte) GLB-Waffe und bringt sie in Waffen-Koordinaten: drehen (Mündung nach -Z),
 * skalieren, verschieben (Ursprung vorne am Griff). Ein benanntes Teil kann das Magazin werden; es wird um
 * seinen Sitz (magSeat) gebaut, damit die Nachlade-Animation es herausnehmen kann.
 */
/**
 * Schaetzt Lage, Groesse und Knotenpunkte eines nicht eingemessenen Modells aus seiner
 * Bounding Box: laengste Kante wird der Lauf und zeigt nach -Z, das Modell wird auf
 * `targetLen` skaliert und so verschoben, dass der Griff etwa im Ursprung sitzt.
 *
 * Das ist eine Schaetzung, keine Einmessung. Ob eine Waffe richtig herum in der Hand liegt,
 * kann nur das Auge entscheiden - dafuer gibt es "fit" im Manifest (rotY, flipZ, scale, offset).
 */
/**
 * Misst, was die Stützhand vorn an der Waffe wirklich greifen kann.
 *
 * Vorher war der Handschutz geraten: Achse in der Mitte der Bounding Box,
 * Radius fest 3 cm. Bei einem Gewehr kommt das ungefähr hin, bei den klobigen
 * Meshy-Blastern nicht — die Hand landete neben der Waffe statt daran. In
 * Svens Aufnahme vom 05.12.2026 greift sie bei jeder Waffe sichtbar ins Leere.
 *
 * Gemessen wird die Scheibe von 22 % bis 52 % der Länge hinter der Mündung.
 * Darin zählen Perzentile statt Minimum und Maximum, damit ein Zielfernrohr
 * oder eine dünne Schiene den Radius nicht aufbläht: senkrecht das untere
 * Feld (5 % bis 70 %, der Griffbereich), waagerecht 10 % bis 90 %.
 *
 * Ohne Stichprobe (fitcheck.html ruft mit zwei Parametern) kommt null zurück
 * und die alte Schätzung bleibt stehen.
 */
function messeHandschutz(punkte, m4, zF, len) {
  if (!punkte || punkte.length < 300) return null;
  const z0 = zF + 0.22 * len;
  const z1 = zF + 0.52 * len;
  const xs = [];
  const ys = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < punkte.length; i += 3) {
    v.set(punkte[i], punkte[i + 1], punkte[i + 2]).applyMatrix4(m4);
    if (v.z < z0 || v.z > z1) continue;
    xs.push(v.x);
    ys.push(v.y);
  }
  if (xs.length < 50) return null;
  xs.sort((a, b) => a - b);
  ys.sort((a, b) => a - b);
  const q = (a, t) => a[Math.min(a.length - 1, Math.max(0, Math.round(t * (a.length - 1))))];
  const xa = q(xs, 0.10);
  const xb = q(xs, 0.90);
  const ya = q(ys, 0.05);
  const yb = q(ys, 0.70);
  const r = Math.min(0.055, Math.max(0.012, Math.max((xb - xa) / 2, (yb - ya) / 2)));
  return { axis: [(xa + xb) / 2, (ya + yb) / 2, 0], dir: [0, 0, 1], r, z0, z1 };
}

const GEWEHR_KLASSEN = new Set(['assault_rifle', 'rifle', 'lmg', 'shotgun', 'crossbow']);

export function autoFitGlb(w, boxes, punkte = null) {
  const g = w.glb;
  const box = new THREE.Box3();
  for (const b of boxes) box.union(b);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());

  // Laengste Kante nach -Z drehen (Y bleibt oben, wenn moeglich)
  const pre = new THREE.Matrix4();
  if (size.x >= size.y && size.x >= size.z) pre.makeRotationY(Math.PI / 2);        // X -> Z
  else if (size.y > size.x && size.y >= size.z) pre.makeRotationX(Math.PI / 2);    // Y -> Z
  const longest = Math.max(size.x, size.y, size.z) || 1;

  const f = g.fit || {};
  /**
   * NICHT NUR DIE LAENGE BEGRENZEN, SONDERN AUCH DIE HOEHE.
   *
   * Bis 05.12.2026 wurde allein die laengste Kante auf `targetLen` gebracht. Das geht
   * bei einem gewehrfoermigen Modell gut und bei einem klotzigen gar nicht: die
   * Neon-Graffiti-AR ist bei 86 cm Laenge 591 mm hoch, eine AK bei derselben Laenge
   * 256 mm. Gemessen ueber alle 26 Waffen (Koerperhoehe geteilt durch die Bildhoehe
   * am Griff, 346 mm bei 30 cm Abstand und 60 Grad): die Graffiti-AR fuellte 171 %
   * der Bildhoehe, die Futuristic Energy Rifle 126 %, der Plasma Blaster 103 %.
   *
   * Svens Massstab sind der Retro Plasma Blaster mit 48 % und die Raygun mit 43 %
   * ("die einzige Waffe, die ich von der Groesse ok finde"); zu gross waren ihm
   * ausdruecklich noch 58 % (Voidbreaker) und 64 % (Crimson Coil). Die Grenze liegt
   * also bei rund 50 % der Bildhoehe, und das sind:
   *
   *   zweihaendig  0,175 m  (50 % von 346 mm bei 30 cm Abstand)
   *   einhaendig   0,19 m   (48 % von 393 mm bei 34 cm Abstand)
   *
   * Beides laesst sich je Waffe mit "fit": { "maxHoch": m } uebersteuern. Die beiden
   * Waffen, die Sven gefallen, liegen mit 187 und 169 mm unter ihrer Grenze und
   * aendern sich dadurch nicht.
   */
  // Hoehe nach der pre-Drehung: dreht X nach Z, bleibt Y oben; dreht Y nach Z, wird das
  // alte Z zur Hoehe.
  const hoch = (size.y > size.x && size.y >= size.z) ? size.z : size.y;
  // Gewehre (Sturmgewehr, Gewehr, MG, Flinte, Armbrust) bekommen die Hoehe der Taiga-47:
  // deren Koerper ist rund 25 cm hoch, und an ihr sind Haende und Haltung eingemessen.
  // Mit 17,5 cm schrumpfte ein Sturmgewehr auf 33-49 cm Laenge, die Muendung lag dann bei
  // z = -0.22 bis -0.32 und die Stuetzhand (fest bei -0.219) griff in die Luft vor dem Lauf
  // (Svens Aufnahmen vom 05.12.2026). Blaster behalten 17,5 cm - deren Groesse hat Sven
  // einzeln abgenommen (Retro Plasma Blaster, Raygun).
  const maxHoch = f.maxHoch ?? (g.twoHand ? (GEWEHR_KLASSEN.has(g.klasse) ? 0.25 : 0.175) : 0.19);
  const scale = Math.min(g.targetLen / longest, maxHoch / Math.max(1e-4, hoch)) * (f.scale ?? 1);
  const m4 = new THREE.Matrix4()
    .multiply(new THREE.Matrix4().makeScale(scale, scale, scale))
    .multiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z).premultiply(pre));
  // Die Box weiss nicht, wo vorne ist. Bei den Meshy-Exporten zeigte der Lauf durchweg nach
  // hinten (Sven, 02.12.2026: "alle Waffen sind um 180 falsch rum"), deshalb ist Drehen der
  // Normalfall. Im Manifest "fit": { "flipZ": false } fuer eine Waffe, die schon stimmt.
  if (f.flipZ ?? true) m4.premultiply(new THREE.Matrix4().makeRotationY(Math.PI));
  if (f.rotX) m4.premultiply(new THREE.Matrix4().makeRotationX(f.rotX));
  if (f.rotY) m4.premultiply(new THREE.Matrix4().makeRotationY(f.rotY));
  if (f.rotZ) m4.premultiply(new THREE.Matrix4().makeRotationZ(f.rotZ));

  // Modell liegt jetzt mittig um den Ursprung; Griff nach hinten/unten schieben wie bei
  // den eingemessenen Waffen (Muendung vorne, Griffoberkante knapp unter der Blickachse).
  //
  // Ausgerichtet wird am HINTEREN Ende, nicht an der Mitte. Dort sitzt der Griff,
  // und der Griffpunkt der Hand steht fest (fitGrips, z = +0.120). Mit der Mitte
  // (-0.30 * L) wanderte jede von der Hoehengrenze gekuerzte Waffe nach vorn von
  // der Hand weg: gemessen 5.4 cm bei der Futuristic Energy Rifle (L 0.33 m,
  // Heck +0.066 statt +0.172) und 7.0 cm bei der Neon Graffiti. Die Hand griff
  // dann hinter der Waffe ins Leere — dicht an der Kamera, wo man sie nicht mehr
  // sieht. Bei voller Laenge (L = targetLen) kommt genau der alte Wert heraus,
  // ausgerichtete Waffen stehen also unveraendert.
  //
  // Einhandwaffen bleiben bei der Mitte: Pistolen und Raygun sind von Sven in
  // Groesse UND Lage abgenommen und werden nicht angefasst.
  const L = longest * scale;
  const offZ = g.twoHand ? 0.2 * g.targetLen - L / 2 : -0.30 * L;
  const off = f.offset || [0, -0.035, offZ];
  m4.premultiply(new THREE.Matrix4().makeTranslation(off[0], off[1], off[2]));

  // Knotenpunkte aus der Box nach der Transformation
  const fitted = new THREE.Box3();
  for (const b of boxes) fitted.union(b.clone().applyMatrix4(m4));
  const zF = fitted.min.z, zB = fitted.max.z, len = Math.max(0.05, zB - zF);
  const cy = (fitted.min.y + fitted.max.y) / 2;
  const chamberZ = zF + 0.52 * len;
  // Die Muendung muss VOR der Geometrie liegen (vorne ist -Z), sonst steckt das
  // Muendungsfeuer im Lauf und man sieht nichts davon.
  // Die Kimme gehoert auf die Laufachse, nicht auf die Oberkante der Box: nur dann
  // deckt sich die Visierlinie beim Zielen mit der Schussrichtung.
  const sightY = cy + 0.012;
  const sightZ = zF + 0.55 * len;
  w.nodes = {
    muzzle: [0, cy, zF - 0.02],
    // Echtes Laufende. muzzle liegt 2 cm davor (Platz fuer das Muendungsfeuer); ein
    // Muendungsteil gehoert an die Geometrie, nicht an den Feuerpunkt.
    lauf: [0, cy, zF],
    chamber: [0, cy, chamberZ],
    eject: [0.014, cy + 0.018, chamberZ], ejectDir: [0.85, 0.45, 0.25],
    sight: [0, sightY, sightZ],
    ironSight: [0, sightY, sightZ],
    sightAxis: [0, 0, -1],
    magSeat: { pos: [0, fitted.min.y + 0.012, zF + 0.6 * len], rot: [0, 0, 0] },
    magDrop: [0.01, -0.35, 0.02],
    // Hinteres Ende der Waffe. fitGrips prueft dagegen, ob die Hand die Waffe
    // ueberhaupt noch erreicht.
    heck: [0, cy, zB],
  };
  if (g.twoHand) {
    w.nodes.handguard = messeHandschutz(punkte, m4, zF, len)
      ?? { axis: [0, cy, 0], dir: [0, 0, 1], r: 0.03, z0: zF + 0.26 * len, z1: zF + 0.46 * len };
  }
  // Gemessene Knoten aus dem Manifest ("fit": { "nodes": … }) schlagen die Schaetzung.
  // Sie stammen aus den Eckpunkten des Modells, nicht aus der Bounding Box, und sind
  // der Grund, warum Muendungsfeuer und Visierlinie ueberhaupt am richtigen Fleck sitzen.
  const fn = f.nodes;
  if (fn) {
    if (fn.muzzle) {
      w.nodes.muzzle = fn.muzzle.slice();
      // Der eingemessene Wert ist der Feuerpunkt vor dem Lauf; das Laufende liegt
      // MUEND_LUFT dahinter. Ohne das steckt ein Schalldaempfer 2 cm zu weit vorn.
      w.nodes.lauf = [fn.muzzle[0], fn.muzzle[1], fn.muzzle[2] + MUEND_LUFT];
    }
    if (fn.sight) {
      w.nodes.sight = fn.sight.slice();
      w.nodes.ironSight = fn.sight.slice();
    }
    if (fn.chamber) w.nodes.chamber = fn.chamber.slice();
    if (fn.magSeat) w.nodes.magSeat = { pos: fn.magSeat.slice(), rot: [0, 0, 0] };
  }
  return m4;
}

// Die Waffenmodelle sind mit Draco gepackt (aus 1 Mio. Eckpunkten und 4K-Texturen werden so
// aus 80 MB ein paar hundert KB). Ohne diesen Entpacker laedt keine davon.
let _gltfLoader = null;
function gltfLoader() {
  if (_gltfLoader) return _gltfLoader;
  const draco = new DRACOLoader();
  draco.setDecoderPath('./vendor/three/examples/jsm/libs/draco/gltf/');
  _gltfLoader = new GLTFLoader().setDRACOLoader(draco);
  return _gltfLoader;
}

/**
 * Richtet eine automatisch eingepasste Waffe an ihrer Referenz aus (Taiga-47 fuer Gewehre,
 * Vintage 9 fuer Pistolen) und setzt Kimme, Griff und Stuetzhand.
 *
 * Warum: die Haende und Animationen sind auf diese beiden von Hand eingemessenen Waffen
 * abgestimmt. Bis 04.12.2026 bekamen alle Manifest-Waffen einen festen Griffpunkt und eine
 * Kimme auf halber Boxhoehe - Sven: "alle liegen irgendwie falsch in den Haenden, keine hat
 * beim Anvisieren gepasst". Jetzt wird die Waffe so verschoben, dass Griff-Hinterkante und
 * Laufachse auf denen der Referenz liegen, und die Kimme so gesetzt, dass das Auge beim
 * Zielen frei ueber die Waffe schaut.
 */
function richteAus(w, body) {
  const g = w.glb;
  const einhand = !g.twoHand;
  const ref = einhand ? REFERENZ.pistole : REFERENZ.gewehr;
  messeSitze(w, body, { einhand });
  const n = w.nodes;
  // Manifest "fit": { "griffHinten": 0.69 } = Hinterkante des Pistolengriffs als Anteil der
  // Waffenlaenge von der Muendung aus. Fuer Waffen, bei denen die Messung den Griff nicht findet:
  // Bullpup (Magazin hinter dem Griff), ohne Schaft (Griff am Heck), Retro-Blaster.
  const fg = g.fit?.griffHinten;
  let griffHinten = n.griffHinten, bohrungJetzt = n.bohrung;
  if (typeof fg === 'number') {
    let zA = Infinity, zB = -Infinity;
    for (const b of body) {
      const bb = b.geometry.boundingBox ?? (b.geometry.computeBoundingBox(), b.geometry.boundingBox);
      zA = Math.min(zA, bb.min.z); zB = Math.max(zB, bb.max.z);
    }
    griffHinten = zA + fg * (zB - zA);
    bohrungJetzt = n.muzzle[1];
  }
  if (griffHinten !== undefined && bohrungJetzt !== undefined) {
    const d = [0, ref.bohrung - bohrungJetzt, ref.griffHinten - griffHinten];
    // Manifest "fit": { "versatz": [dy, dz] } = danach noch so weit schieben (Meter). Fuer Waffen,
    // deren Griff nach der Messung nicht in der Hand liegt: kleine Griffe weit unter einem hohen
    // Gehaeuse (Raygun Mark 2, Neon Aurora AR; Seitenriss mit dem Griff der Vintage 9, 10.12.2026).
    const vs = g.fit?.versatz;
    if (Array.isArray(vs)) { d[1] += vs[0] ?? 0; d[2] += vs[1] ?? 0; }
    for (const b of body) b.geometry.translate(d[0], d[1], d[2]);
    const pts = [n.chamber, n.eject, n.magSeat?.pos];
    for (const p of pts) if (p) { p[0] += d[0]; p[1] += d[1]; p[2] += d[2]; }
    for (const b of body) b.geometry.computeBoundingBox();
    messeSitze(w, body, { einhand });          // alle Punkte frisch im neuen Rahmen
    if (typeof fg === 'number') n.bohrung = n.muzzle[1];   // sonst stuende die alte Hoehe drin
    w.ausgerichtet = d;
  } else {
    w.ausgerichtet = null;                     // kein Griff gefunden: bleibt wie autoFit es legt
  }
  const bohrung = n.bohrung ?? n.muzzle[1];

  // Kimme: Abstand zum Griff wie bei der Referenz; Hoehe so, dass das Auge ueber die Waffe
  // schaut. Geprueft wird der Streifen vom Korn bis hinter die Wange.
  const kz = ref.kimmeZ;
  const korridorHinten = einhand ? kz + 0.08 : kz + (ref.eyeRelief ?? 0.2) * 0.75;
  const frei = obenImKorridor(body, kz - 0.04, korridorHinten);
  let ky = bohrung + ref.kimmeUeberLauf;
  if (Number.isFinite(frei)) ky = Math.max(ky, frei + (einhand ? 0.004 : 0.006));
  // Keine Obergrenze: bei klobigen Blastern ragt das Gehaeuse hoch ueber den Lauf. Ein Deckel
  // auf 10 cm liess das Auge dort im Gehaeuse stecken (graue Wand beim Zielen, 04.12.2026).
  //
  // Manifest "fit": { "kimmeUeberLauf": m } = Hoehe der Visierlinie ueber der Laufachse, ohne die
  // Pruefung oben. Fuer Waffen mit eigenem Visier, durch das man HINDURCH schaut statt darueber:
  // die Raygun hat hinten einen hohen Buegel und vorn einen Ring. Die Pruefung legte das Auge
  // ueber den Buegel, 64 mm ueber den Lauf, der Ring sitzt aber bei 38 mm - das Bild lag knapp
  // 3 Grad unter dem Treffpunkt (Sven, 13.12.2026: "zielen tut die viel zu weit nach oben").
  const fk = g.fit?.kimmeUeberLauf;
  if (typeof fk === 'number') ky = bohrung + fk;
  n.sight = [0, ky, kz];
  n.ironSight = n.sight.slice();
  w.kimmeUeberLauf = ky - bohrung;

  // Stuetzhand: an der Stelle der Referenz, auf der echten Unterkante der Waffe
  if (!einhand) {
    const hz = ref.handZ;
    const unten = untenBei(body, hz);
    const r = unten !== null ? THREE.MathUtils.clamp(bohrung - unten, 0.018, 0.065) : 0.03;
    n.handguard = { axis: [0, bohrung, 0], dir: [0, 0, 1], r, z0: hz + 0.02, z1: hz - 0.16 };
    n.handZ = hz;
  }
}

/**
 * Leuchtpunkt der Reflexvisiere: sattes Rot statt aufgehelltem Licht. Er wurde zur Farbe dahinter addiert, vor hellem Himmel blieb
 * davon nur ein blassrosa Fleck. Groesse und Kreis wie in arsenal2.js, den Kreis bekommen nur die Holovisiere (entry.optic.ring).
 */
function punktRot(vm) {
  const rot = (deckt) => new THREE.MeshBasicMaterial({ color: '#ff1e0a', transparent: true, opacity: deckt, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  vm.dotCore.geometry = new THREE.CircleGeometry(0.62, 24);
  vm.dotCore.material = rot(1);
  vm.dotRing.geometry = new THREE.RingGeometry(1.42, 1.66, 40);
  vm.dotRing.material = rot(1);
  vm.dotRim.visible = false;
}

/**
 * Eigenes Visier einer Waffe in Ordnung bringen (Zahlen in SITZ, attachments.js, von Massblaettern abgelesen, 26.12.2026):
 * Modell mittig ruecken (die AK-47 lag 7 mm neben der Mitte, das Auge schaute rechts am Korn vorbei), echte Laufhoehe eintragen
 * (Schalldaempfer und Muendungsfeuer sassen dort 16 mm ueber dem Lauf), Rille in die Kimme schneiden, fehlendes Korn einsetzen
 * und das Auge genau auf die Linie Kimme - Korn legen.
 */
function visierRichten(w, body, sitz) {
  const n = w.nodes, xL = sitz.linie?.[0] ?? 0;
  if (sitz.mitte) for (const b of body) { b.geometry.translate(-sitz.mitte, 0, 0); b.geometry.computeBoundingBox(); }
  if (sitz.lauf) {
    n.muzzle = [n.muzzle[0], sitz.lauf, n.muzzle[2]];
    if (n.lauf) n.lauf = [n.lauf[0], sitz.lauf, n.lauf[2]];
  }
  if (sitz.kerbe) kerbeSchneiden(body, sitz.kerbe, xL);
  if (sitz.weg) for (const b of body) {                       // Kimme der "Gun": vom Generator nur ein Klumpen
    const g = b.geometry, pos = g.attributes.position, ix = g.index, bleibt = [];
    for (let t = 0, n3 = ix ? ix.count : pos.count; t + 2 < n3; t += 3) {
      const e = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k));
      const y = (pos.getY(e[0]) + pos.getY(e[1]) + pos.getY(e[2])) / 3, z = (pos.getZ(e[0]) + pos.getZ(e[1]) + pos.getZ(e[2])) / 3;
      if (!sitz.weg.some((k) => z >= k[0] && z <= k[1] && y >= k[2] && y <= (k[3] ?? Infinity))) bleibt.push(...e);
    }
    g.setIndex(bleibt);
  }
  const stahl = sitz.korn || sitz.klotz ? new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.7, metalness: 0.2 }) : null;
  if (sitz.korn) {
    const { y: [y0, y1], z, b } = sitz.korn;
    body.push({ geometry: new THREE.BoxGeometry(b, y1 - y0, b).translate(xL, (y0 + y1) / 2, z), material: stahl });
  }
  for (const [x0, x1, y0, y1, z0, z1] of sitz.klotz || []) {
    body.push({ geometry: new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(xL + (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), material: stahl });
  }
  if (sitz.linie) {
    n.sight = [xL, sitz.linie[1], n.sight[2]];
    n.ironSight = n.sight.slice();
  }
}

async function loadGlbModel(w) {
  const g = w.glb;
  const gltf = await gltfLoader().loadAsync(g.url);
  let m4;
  if (g.autoFit) {
    const boxes = [];
    const punkte = [];
    const _pv = new THREE.Vector3();
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const b = o.geometry.boundingBox ?? (o.geometry.computeBoundingBox(), o.geometry.boundingBox);
      boxes.push(b.clone().applyMatrix4(o.matrixWorld));
      // Stichprobe der Eckpunkte: daraus wird der Handschutz gemessen statt geraten.
      // Hoechstens 4000 je Netz, einmal beim Laden - das kostet nichts.
      const p = o.geometry.getAttribute('position');
      if (!p) return;
      const schritt = Math.max(1, Math.floor(p.count / 4000));
      for (let i = 0; i < p.count; i += schritt) {
        _pv.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        punkte.push(_pv.x, _pv.y, _pv.z);
      }
    });
    if (!boxes.length) throw new Error('Modell enthaelt kein Mesh');
    m4 = autoFitGlb(w, boxes, punkte);
  } else {
    m4 = new THREE.Matrix4().makeRotationY(g.rotY)
      .premultiply(new THREE.Matrix4().makeScale(g.scale, g.scale, g.scale))
      .premultiply(new THREE.Matrix4().makeTranslation(g.offset[0], g.offset[1], g.offset[2]));
  }
  const body = [];
  const mag = [];
  // Eigenes Magazin-Teil einer autoFit-Waffe (Manifest "magTeil"): erst nach richteAus
  // setzen, denn richteAus verschiebt den Koerper noch an die Referenz.
  const magRoh = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    geo.applyMatrix4(m4);
    const src = o.material;
    // Einfaches Standard-Material (Physical/Volume-Erweiterungen der Generatoren sind hier unnötig teuer)
    const mat = new THREE.MeshStandardMaterial({
      color: src.color ?? 0xffffff, map: src.map ?? null, normalMap: src.normalMap ?? null,
      roughnessMap: src.roughnessMap ?? null, metalnessMap: src.metalnessMap ?? null, aoMap: src.aoMap ?? null,
      roughness: src.roughness ?? 0.8, metalness: src.metalness ?? 0,
    });
    if (src.normalScale) mat.normalScale.copy(src.normalScale);
    if (g.magPart && o.name === g.magPart && g.autoFit) {
      magRoh.push({ geometry: geo, material: mat });
    } else if (g.magPart && o.name === g.magPart) {
      const s = w.nodes.magSeat.pos;
      geo.translate(-s[0], -s[1], -s[2]);
      mag.push({ geometry: geo, material: mat });
    } else {
      body.push({ geometry: geo, material: mat });
    }
  });
  // Eine von Hand eingemessene Kimme aus dem Manifest bleibt unangetastet.
  if (g.autoFit) richteAus(w, body);
  if (SITZ[w.id]) visierRichten(w, body, SITZ[w.id]);

  // Mitgeliefertes Magazin (Manifest "magTeil"): richteAus hat den Koerper verschoben, das
  // Magazin geht denselben Weg mit. Sitz = Oberkante, mittig - wie beim herausgeschnittenen
  // Magazin weiter unten; dort steckt es im Schacht, dort dreht es sich heraus.
  // Gemessen wurde richteAus ohne das Magazin: ein Magazin vor dem Griff ist sonst eine
  // zweite Ausbuchtung nach unten und kann mit Abzugsbuegel und Griff zusammenwachsen.
  if (magRoh.length) {
    const d = w.ausgerichtet ?? [0, 0, 0];
    const box = new THREE.Box3();
    for (const s of magRoh) {
      s.geometry.translate(d[0], d[1], d[2]);
      s.geometry.computeBoundingBox();
      box.union(s.geometry.boundingBox);
    }
    const sitz = [(box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2];
    for (const s of magRoh) s.geometry.translate(-sitz[0], -sitz[1], -sitz[2]);
    w.nodes.magSeat = { pos: sitz, rot: [0, 0, 0] };
    w.nodes.magLen = box.max.y - box.min.y;
    mag.push(...magRoh);
  }

  // Magazin herausschneiden, wenn es kein eigenes Teil im Modell gibt (magPart). Im Manifest:
  // "fit": { "mag": [z0, z1, yUeberLauf] } - z0/z1 im Waffenraum (vorne ist -Z), y gegen die
  // Laufachse gerechnet. Erst HIER, nach richteAus: vorher steht die Geometrie noch woanders.
  let koerper = body;
  const kasten = g.fit?.mag;
  if (Array.isArray(kasten) && kasten.length >= 2 && !mag.length) {
    const bohrung = w.nodes.bohrung ?? w.nodes.muzzle[1];
    const t = teileMagazin(body, Math.min(kasten[0], kasten[1]), Math.max(kasten[0], kasten[1]),
      bohrung + (kasten[2] ?? -0.02));
    const box = new THREE.Box3();
    for (const s of t.magazin) box.union(s.geometry.boundingBox);
    if (t.magazin.length && box.max.y > box.min.y) {
      // Sitz = Oberkante des Magazins, mittig: dort steckt es im Schacht, dort dreht es sich heraus.
      const sitz = [(box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2];
      for (const s of t.magazin) s.geometry.translate(-sitz[0], -sitz[1], -sitz[2]);
      w.nodes.magSeat = { pos: sitz, rot: [0, 0, 0] };
      w.nodes.magLen = box.max.y - box.min.y;   // echte Laenge statt der 19-cm-Schaetzung
      koerper = t.koerper;
      mag.push(...t.magazin);
    } else {
      console.warn('[waffen] Magazin-Kasten trifft nichts:', w.id, kasten);
    }
  }
  const moving = mag.length ? { magazine: { name: `${w.id}-magazine`, meshes: mag } } : {};
  /**
   * Klappwaffe (Raygun): Vorderteil abtrennen und an der Schnittkante ein Scharnier
   * setzen. Im Manifest: "nachladen": "klappe"; die Schnittebene kommt aus
   * "fit": { "klappe": z }, sonst aus der Muendung — 45 % des Weges vom Griff zur
   * Muendung, also das vordere knappe Drittel der Waffe.
   *
   * Das Scharnier liegt an der UNTERKANTE der Klappe, wie bei einer Kipplaufwaffe:
   * dann kippt das Vorderteil nach unten weg und die Oeffnung zeigt nach oben, wo
   * die Zelle hineinkommt. Bei einem Scharnier oben waere die Oeffnung unten und
   * der Spieler saehe nichts davon.
   */
  if (w.def?.reloadKind === 'klappe') {
    const zG = g.fit?.klappe ?? w.nodes.muzzle[2] * 0.45;
    const t = teileKlappe(koerper, zG);
    const box = new THREE.Box3();
    for (const s of t.klappe) box.union(s.geometry.boundingBox);
    if (t.klappe.length && box.max.z > box.min.z) {
      const achse = [(box.min.x + box.max.x) / 2, box.min.y, zG];
      for (const s of t.klappe) s.geometry.translate(-achse[0], -achse[1], -achse[2]);
      w.nodes.klappeAchse = { pos: achse, rot: [0, 0, 0] };
      w.nodes.klappeWinkel = g.fit?.klappeWinkel ?? -0.85;
      w.nodes.klappeSpitze = box.min.z;            // vorderster Punkt, dort greift die Hand
      koerper = t.koerper;
      moving.klappe = { name: `${w.id}-klappe`, meshes: t.klappe };
      moving.zelle = { name: `${w.id}-zelle`, meshes: baueZelle(w.nodes, box, achse, w.projectile?.color) };
    } else {
      console.warn('[waffen] Klappe trifft nichts:', w.id, 'z =', zG.toFixed(3));
    }
  }
  /**
   * Armbrust: den Pfeil, den das Modell mitbringt, herausnehmen — sonst liegen zwei da
   * (Sven, 05.12.2026) und der eingebaute bleibt beim Schuss liegen, weil er Gehaeuse ist.
   *
   * Der Kasten ist schmal gerechnet, nicht geraten: ein Bolzenschaft ist rund 1 cm dick,
   * er liegt auf der Laufachse, und die Schiene mit dem Visier sitzt bei dieser Armbrust
   * 57 mm darueber. Also +-13 mm um die Mitte und ein Fenster von 12 mm unter bis 28 mm
   * ueber der Laufachse: das trifft den Schaft und laesst Schiene, Schaft und Buegel stehen.
   * Passt es bei einem Modell nicht, im Manifest "fit": { "pfeilWeg": [x, y0, y1, z0, z1] }
   * setzen (Zahlen ablesen mit pruef/magazin.html?nur=<id>, Raster 5 cm bzw. 2,5 cm).
   */
  if (w.def?.reloadKind === 'armbrust') {
    const bohr = w.nodes.bohrung ?? w.nodes.muzzle[1];
    const p = g.fit?.pfeilWeg;
    const k = Array.isArray(p) && p.length >= 5
      ? { x: p[0], y0: p[1], y1: p[2], z0: p[3], z1: p[4] }
      : { x: 0.013, y0: bohr - 0.012, y1: bohr + 0.028,
          z0: w.nodes.muzzle[2] - 0.02, z1: (w.nodes.griffVorn ?? 0) + 0.02 };
    const t = teileKasten(koerper, k);
    if (t.drin.length) {
      let n = 0;
      for (const s of t.drin) n += (s.geometry.getIndex()?.count ?? 0) / 3;
      console.info('[waffen] eingebauten Pfeil entfernt:', w.id, Math.round(n), 'Dreiecke');
      koerper = t.koerper;
    }
    moving.pfeil = { name: `${w.id}-pfeil`, meshes: baueBolzen(w.nodes) };
  }
  return {
    id: w.id,
    label: w.name,
    fxClass: w.fxClass ?? 'carbine',
    body: { name: `${w.id}-body`, meshes: koerper },
    moving,
    nodes: structuredClone(w.nodes),
    lhandPose: w.lhandPose,
  };
}

/**
 * Hand und Pistole aus einem Stueck: assets/models/weapons/hand_pistole.glb, in Blender gebaut
 * (Quelle images/Hand_Pistole.blend). Rechter Unterarm mit schwarzem Handschuh, die Pistole in
 * der Hand - so wie in Svens Vorlage pruef/vorlage_pistole.png.
 *
 * Anders als die uebrigen Waffen bringt dieses Modell die Schusshand selbst mit. Die gebaute
 * rechte Hand aus hands.js bleibt dafuer unsichtbar (viewmodel.js, eigeneHand). Die linke Hand
 * kommt wie bei allen Pistolen nur zum Nachladen ins Bild.
 *
 * Schlitten, Abzug und Magazin haengen in der Datei an eigenen Knochen. Hier werden sie in
 * eigene Gruppen im Waffenraum umgehaengt, dann bewegt sie das Spiel wie bei den anderen
 * Waffen: Schlitten beim Schuss (und offen bei leerem Magazin), Abzug mit der Maustaste,
 * Magazin beim Nachladen. Muendungsfeuer und Huelse aus der Datei bleiben aus, die macht das
 * Spiel selbst. Der Zeigefinger zieht mit dem Abzug mit; Ruhe- und Zuglage stammen aus der
 * Animation "Fire" in der Datei (Bild 2 von 15 = Abzug ganz durchgezogen).
 */
const HAND_ZUG_ZEIT = 2 / 30;
const H9_URL = './assets/models/weapons/hand_pistole.glb';

// Jede Datei nur einmal laden: die H-9 und die Handschuh-Hand der anderen Einhandwaffen
// (handschuhDran) kommen aus derselben. Wer sie benutzt, nimmt eine Kopie (klonMitKnochen).
const _einmalGeladen = new Map();
function ladeEinmal(url) {
  if (!_einmalGeladen.has(url)) _einmalGeladen.set(url, gltfLoader().loadAsync(url));
  return _einmalGeladen.get(url);
}

/** Teil der H-9-Datei nach Namen; fehlt es, sagt die Meldung welches. */
function h9Teil(szene, name) {
  const o = szene.getObjectByName(name);
  if (!o) throw new Error(`Teil "${name}" fehlt im Modell der H-9 (hand_pistole.glb / handschuh.glb)`);
  return o;
}

/**
 * Wohin die H-9-Datei im Waffenraum geschoben wird (die Szene steht dabei im Ursprung).
 * Sie steht schon richtig herum (glTF: vorne -Z, oben +Y, wie der Waffenraum) und wird nur
 * verschoben: Laufachse und Kimme dorthin, wo sie bei der Vintage 9 liegen (REFERENZ.pistole).
 * Die Kimme sitzt am hinteren Ende des Schlittens, oben.
 */
function h9Lage(szene) {
  const ref = REFERENZ.pistole;
  szene.updateMatrixWorld(true);
  const m0 = h9Teil(szene, 'weapon_muzzle').getWorldPosition(new THREE.Vector3());
  const s0 = new THREE.Box3().setFromObject(h9Teil(szene, 'Gun_Slide'));
  return new THREE.Vector3(-m0.x, ref.bohrung - m0.y, ref.kimmeZ - s0.max.z);
}

/**
 * Zeigefinger der H-9-Hand: Ruhe- und Zuglage aus der Animation "Fire", Finger in Ruhe.
 * extra: zusaetzliche Kruemmung in Grad je Knochen (Handschuh-Hand, HANDSCHUH_ZEIGE). Sie muss
 * in beide Lagen, weil der Abzug den Finger jedes Bild zwischen ihnen neu setzt.
 */
function zeigefinger(szene, animationen, extra = null) {
  const fire = animationen.find((a) => a.name === 'Fire');
  const finger = [];
  for (const name of ['index_01_R', 'index_02_R', 'index_03_R']) {
    const bone = szene.getObjectByName(name);
    const spur = fire?.tracks.find((t) => t.name === `${name}.quaternion`);
    if (!bone || !spur) continue;
    const ip = spur.createInterpolant();
    const ruhe = new THREE.Quaternion().fromArray(ip.evaluate(0));
    const zug = new THREE.Quaternion().fromArray(ip.evaluate(HAND_ZUG_ZEIT));
    if (extra?.[name]) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0),
        THREE.MathUtils.degToRad(extra[name]));
      ruhe.multiply(q);
      zug.multiply(q);
    }
    bone.quaternion.copy(ruhe);
    finger.push({ bone, ruhe, zug });
  }
  return finger;
}

async function ladeHandWaffe(w) {
  const gltf = await ladeEinmal(w.glb.url);
  const szene = klonMitKnochen(gltf.scene);
  await jackeAnziehen(szene);
  // Mittel-, Ring- und kleiner Finger wie an der Handschuh-Hand der anderen Einhandwaffen
  // (HANDSCHUH_FINGER). Sven, 10.12.2026: "bei der H-9 hast du die 3 Finger wieder auseinander
  // gesetzt" - sie hatte als einzige noch die gefaecherten Finger aus der Blender-Datei.
  dreiFingerFester(szene);
  const wurzel = new THREE.Group();
  wurzel.name = `${w.id}-hand`;
  wurzel.add(szene);
  wurzel.updateMatrixWorld(true);
  const nimm = (name) => {
    const o = szene.getObjectByName(name);
    if (!o) throw new Error(`Teil "${name}" fehlt in ${w.glb.url}`);
    return o;
  };
  const ort = (name) => nimm(name).getWorldPosition(new THREE.Vector3());

  // Die Datei steht schon richtig herum (glTF: vorne -Z, oben +Y, wie der Waffenraum). Sie wird
  // nur verschoben: Laufachse und Kimme dorthin, wo sie bei der Vintage 9 liegen
  // (REFERENZ.pistole). Auf diese Lage sind Hueftlage, Zielen und Nachladen der Pistolen
  // eingestellt. Die Kimme sitzt am hinteren Ende des Schlittens, oben.
  const ref = REFERENZ.pistole;
  szene.position.copy(h9Lage(szene));
  wurzel.updateMatrixWorld(true);

  const muendung = ort('weapon_muzzle');
  const schlitten = new THREE.Box3().setFromObject(nimm('Gun_Slide'));
  const auswurf = ort('weapon_casing');
  const abzugAchse = ort('weapon_trigger');
  const magKasten = new THREE.Box3().setFromObject(nimm('Gun_Magazine'));
  // Sitz des Magazins = Oberkante, mittig (wie bei den herausgeschnittenen Magazinen)
  const magSitz = new THREE.Vector3(
    (magKasten.min.x + magKasten.max.x) / 2, magKasten.max.y, (magKasten.min.z + magKasten.max.z) / 2);

  // Bewegliche Teile vom Knochen in eine eigene Gruppe umhaengen. attach() behaelt die Lage im
  // Raum bei; die Gruppe steht dort, wo sich das Teil dreht bzw. verschiebt.
  const teil = (name, drehpunkt, objName) => {
    const g = new THREE.Group();
    g.name = `${w.id}-${name}`;
    g.position.copy(drehpunkt);
    wurzel.add(g);
    g.updateMatrixWorld(true);
    g.attach(nimm(objName));
    return g;
  };
  const teile = {
    slide: teil('slide', new THREE.Vector3(), 'Gun_Slide'),
    trigger: teil('trigger', abzugAchse, 'Gun_Trigger'),
    magazine: teil('magazine', magSitz, 'Gun_Magazine'),
  };
  for (const name of ['Muzzle_Flash', 'Muzzle_Flash_Core', 'Shell_Casing']) {
    const o = szene.getObjectByName(name);
    if (o) o.visible = false;
  }
  wurzel.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    o.receiveShadow = true;
    o.frustumCulled = false;   // die Hand ist ein SkinnedMesh: ihre Grenzen stimmen nicht
  });

  // Zeigefinger: Ruhe- und Zuglage aus der Animation "Fire"
  const finger = zeigefinger(szene, gltf.animations);

  const bohrung = muendung.y;
  const nodes = {
    muzzle: [0, bohrung, muendung.z],
    bohrung,
    chamber: [0, bohrung, auswurf.z],
    eject: [auswurf.x + 0.012, auswurf.y, auswurf.z],
    ejectDir: [0.85, 0.45, 0.25],
    // Visierlinie ueber Kimme und Korn: beim Zielen liegt sie genau auf der Blickachse
    sight: [0, schlitten.max.y - 0.0009, ref.kimmeZ],   // Oberkante vom Korn, die Kimme steht 1 mm hoeher
    ironSight: [0, schlitten.max.y, ref.kimmeZ],
    sightAxis: [0, 0, -1],
    // Schiene: Oberkante des Schlittens, Mitte laengs - damit sitzt ein Rotpunktvisier dort
    rail: [0, schlitten.max.y, (schlitten.min.z + schlitten.max.z) / 2],
    slideRest: { pos: [0, 0, 0], rot: [0, 0, 0] },
    slideTravel: [0, 0, 0.03],           // 3 cm zurueck, wie in der Animation "Fire"
    triggerPivot: { pos: abzugAchse.toArray(), rot: [0, 0, 0] },
    triggerPull: -0.23,                  // 13 Grad, wie in der Animation "Fire"
    magSeat: { pos: magSitz.toArray(), rot: [0, 0, 0] },
    magLen: magKasten.max.y - magKasten.min.y,
    magDrop: [0, -0.3, 0.05],
    gripR: PISTOL_GRIP_R,
    gripL: PISTOL_GRIP_L,
  };
  return {
    id: w.id,
    label: w.name,
    fxClass: w.fxClass ?? 'pistol',
    body: { name: `${w.id}-body`, meshes: [] },
    moving: {},
    // Fertig zusammengesetzt: viewmodel.addWeapon haengt es so, wie es ist, in die Waffengruppe
    fertig: { wurzel, teile, finger },
    nodes,
    lhandPose: 'cup',
  };
}

/** Kampfanzug (weapons/anzug.js) an die Arme, die zur Waffe selbst gehoeren: Schusshand der Pistolen, beide Arme der Raygun. */
function anzugAnWaffe(gruppe) {
  const b = {}, weg = [];
  gruppe.updateWorldMatrix(true, true);
  gruppe.traverse((o) => {
    if (o.isBone) b[o.name] ??= o;
    if (o.isSkinnedMesh && /^(Jacke|aermel)$/.test(o.material?.name || '')) weg.push(o);
  });
  for (const s of ['R', 'L']) {
    const unter = b[`forearm_${s}`], hand = b[`hand_${s}`], ober = b[`upperarm_${s}`] ?? null;
    if (!unter || !hand) continue;
    const E = unter.getWorldPosition(new THREE.Vector3());
    // Ohne Oberarm (Pistolen): er zeigt vom Ellbogen zur Schulter, hinten rechts unter der Kamera
    const schulter = ober ? null : E.clone().add(new THREE.Vector3(0.08, 0.18, 0.26));
    const wurzel = s === 'L' ? gruppe.getObjectByName('Arm_L') ?? gruppe : gruppe;   // die linke Raygun-Hand wird mit ihrem Aermel ausgeblendet
    aermelAn(wurzel, { ober, unter, hand, schulter, seite: s, breit: ober ? 0.2 : 0.14 });   // Pistolenarm sitzt naeher an der Kamera
  }
  for (const o of weg) o.visible = false;
}
/** Die gebauten Arme (hands.js) der Gewehre: Aermel und Schiene raus, Anzug dran. */
function anzugAnArm(arm) {
  if (!arm.upperPivot || !arm.forePivot) return;
  // Handlage wie am Gewehr, damit die Schale richtig herum am Unterarm sitzt
  const g = arm.side < 0 ? { ...HAND_L.m249_saw, pos: [-0.03, -0.2, -0.54] } : { ...PISTOL_GRIP_R, pos: [0.06, -0.2, -0.25] };
  const z = new THREE.Vector3(...g.finger).normalize().negate(), y = new THREE.Vector3(...g.back);
  y.addScaledVector(z, -y.dot(z)).normalize();
  arm.solve(new THREE.Vector3(...g.pos), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)));
  arm.root.updateWorldMatrix(true, true);
  const netz = aermelAn(arm.root, { ober: arm.upperPivot, unter: arm.forePivot, hand: arm.hand, seite: arm.side < 0 ? 'L' : 'R' });
  if (!netz) return;
  arm.upperPivot.remove(arm.upper);
  for (const o of [arm.fore, arm.forePivot.getObjectByName('buendchen'), arm.forePivot.getObjectByName('band')]) if (o) arm.forePivot.remove(o);
  arm.upper = netz;                       // setArmSichtbar schaltet upper und fore
  arm.fore = new THREE.Object3D();
}

/** Laedt das Modell einer GLB-Waffe, je nach Art. */
async function ladeRaygun(w) {
  const gltf = await ladeEinmal(RAYGUN_URL);
  const model = baueRaygun(w, gltf, klonMitKnochen, { gripR: PISTOL_GRIP_R, gripL: PISTOL_GRIP_L, kimmeZ: REFERENZ.pistole.kimmeZ });
  w.def = { ...w.def, ...RAYGUN_HUEFTE };
  return model;
}
function ladeGlbWaffe(w) {
  if (w.id === RAYGUN_ID) return ladeRaygun(w);
  return w.glb?.eigeneHand ? ladeHandWaffe(w) : loadGlbModel(w);
}

/**
 * Die Schusshand der H-9 (Unterarm mit schwarzem Handschuh) fuer alle anderen Einhandwaffen.
 * Sven, 09.12.2026: "mach das mal fuer alle Einhandwaffen". Aus hand_pistole.glb kommt nur der
 * Arm, die Pistole darin faellt weg. Die gebaute rechte Hand aus hands.js bleibt dann aus wie
 * bei der H-9 (viewmodel.js, eigeneHand); die linke kommt weiter nur zum Nachladen ins Bild.
 *
 * Der Arm steht bei jeder Waffe an derselben Stelle. Alle Einhandwaffen sind so ausgerichtet,
 * dass Laufachse und Griff-Hinterkante auf denen der Vintage 9 liegen (REFERENZ.pistole,
 * richteAus; die P-19 hat denselben Griff). Die H-9 liegt mit Laufachse und Kimme dort, ihr
 * Griff endet aber gut 1 cm weiter vorn. Um diesen Abstand rueckt der Arm nach hinten: dann
 * liegt der Handballen an der Griff-Hinterkante der Waffe, die er haelt. Gemessen wie in
 * messeSitze: hinterster Punkt des Griffs, der mehr als 6 cm unter der Laufachse liegt.
 *
 * Das Messer bekommt sie nicht, es liegt anders in der Hand (MESSER_GRIP_R).
 */
// Eigene Datei, aus hand_pistole.glb gemacht (tools/handschuh_glb.py): die Kerbe zwischen Daumen
// und Zeigefinger, in der bei der H-9 der Fortsatz des Griffs steckt, ist zu einer runden Mulde
// geglaettet, das Daumen-Grundglied schlanker (Sven, 09.12.2026). Die Pistole der H-9 steckt noch
// darin: an ihr wird hier gemessen, wo die Hand hingehoert; handschuhDran nimmt sie heraus.
// ?v= hochzaehlen, wenn tools/handschuh_glb.py die Datei neu schreibt (sonst nimmt der Browser
// die alte aus dem Zwischenspeicher).
const HANDSCHUH_URL = './assets/models/weapons/handschuh.glb?v=8';
/*
 * Aussehen des Soldaten auf dem Besen. Sven, 14.12.2026: der Arm, mit dem er die Waffe haelt,
 * gefaellt ihm am besten, aber "ich will das optische von soldat auf dem besen". Form, Finger und
 * Griff bleiben; der Jackenaermel (tools/handschuh_glb.py, Schritt 4) wird zur sandfarbenen
 * Schiene mit Kratzern, der Handschuh bekommt die Sandplatten des Soldaten auf Handruecken und
 * Fingern. Beide Bilder macht tools/arm_soldat.py aus seinem Bild, geladen in weapons/stoff.js;
 * die gebauten Arme (lite.js, hands.js) tragen dieselbe Schiene. Bis dahin: oliv Rip-Stop
 * (stoff.js, stoffTexturen), Rauheit 0.93, mit Normalenkarte.
 */
let _armSchiene = null;
function armSchiene() {
  if (_armSchiene) return _armSchiene;
  _armSchiene = new THREE.MeshStandardMaterial({
    map: schieneTextur(),
    roughness: 0.6,           // Lack auf Kunststoff
    metalness: 0,
    side: THREE.DoubleSide,   // am Saum sieht man ins Rohr hinein
  });
  _armSchiene.name = 'Jacke';   // daran finden handschuhVorlage und jackeAnziehen den Aermel
  return _armSchiene;
}
/** Handschuh mit dem Bild des Soldaten: Kopie des Materials Glove aus der Datei, weiss mit Bild. */
let _handschuhStoff = null;
function handschuhStoff(vorlage) {
  if (_handschuhStoff) return _handschuhStoff;
  _handschuhStoff = vorlage.clone();
  // Schwarz wie an allen Waffen (Sven, 26.12.2026: Kampfanzug); vorher das Bild mit den Sandplatten
  _handschuhStoff.color.set(HANDSCHUH_FARBE);
  _handschuhStoff.map = null;
  _handschuhStoff.roughness = 0.85; _handschuhStoff.metalness = 0;
  _handschuhStoff.name = 'Glove';
  return _handschuhStoff;
}
/**
 * UV des Aermels fuer die Schiene (stoff.js: u einmal um den Arm, v vom Handgelenk in
 * SCHIENE_F_MAX Unterarmlaengen). Der Aermel ist ein Rohr aus Ringen; in jedem Ring waechst das
 * alte u von 0 bis zur Naht (th * Umfang / Kachel), alle Punkte eines Rings haben dasselbe alte v.
 * Neues u = altes u / groesstes u des Rings: so bleibt die Naht, wo sie ist. v aus der Lage im
 * Bindungsraum entlang der Achse Handgelenk (hand_R) -> Ellbogen (forearm_R). Genauso rechnet
 * tools/arm_soldat.py, darauf ist das Bild gemalt.
 */
function schienenUV(aermel) {
  const geo = aermel.geometry;
  const uv = geo.getAttribute('uv');
  const pos = geo.getAttribute('position');
  const skelett = aermel.skeleton;
  const kopf = (name) => {
    const i = skelett.bones.findIndex((b) => b.name === name);
    if (i < 0) throw new Error(`Knochen ${name} fehlt am Aermel`);
    return new THREE.Vector3().setFromMatrixPosition(skelett.boneInverses[i].clone().invert());
  };
  const handgelenk = kopf('hand_R');
  const achse = kopf('forearm_R').sub(handgelenk);
  const laenge = achse.length();
  achse.divideScalar(laenge);
  const ring = (i) => Math.round(uv.getY(i) * 1e6);
  const groesst = new Map();
  for (let i = 0; i < uv.count; i++) groesst.set(ring(i), Math.max(groesst.get(ring(i)) ?? 0, uv.getX(i)));
  const neu = new Float32Array(uv.count * 2);
  const p = new THREE.Vector3();
  for (let i = 0; i < uv.count; i++) {
    const g = groesst.get(ring(i));
    neu[2 * i] = g > 0 ? uv.getX(i) / g : 0;
    neu[2 * i + 1] = p.fromBufferAttribute(pos, i).sub(handgelenk).dot(achse) / laenge / SCHIENE_F_MAX;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(neu, 2));
}

/**
 * Die H-9 hat ihre eigene Hand (hand_pistole.glb) mit nacktem Unterarm. Sie bekommt den
 * Jackenaermel der Handschuh-Hand: beide Dateien haben dasselbe Skelett (handschuh.glb ist aus
 * hand_pistole.glb gemacht), die Gewichte des Aermels passen also auch an ihr.
 */
async function jackeAnziehen(szene) {
  try {
    const { aermel } = await handschuhVorlage();
    if (!aermel) return;
    szene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      // Handschuh wie an der Handschuh-Hand: beide Dateien haben dieselben UV (14.12.2026)
      if (o.material?.name === 'Glove') o.material = handschuhStoff(o.material);
      if (o.material?.name !== 'Skin') return;
      o.geometry = aermel.geometry;
      o.material = aermel.material;
    });
  } catch (err) {
    console.warn('[arsenal] Jackenaermel fuer die H-9 nicht geladen:', err?.message ?? err);
  }
}

let _handschuh = null;
function handschuhVorlage() {
  _handschuh ??= ladeEinmal(HANDSCHUH_URL).then((gltf) => {
    const ref = REFERENZ.pistole;
    const szene = gltf.scene;            // nur lesen: jede Waffe bekommt eine Kopie
    // Aermel und Handschuh bekommen das Aussehen des Soldaten, bevor kopiert wird: die Kopien
    // teilen sich Geometrie und Material.
    let aermel = null;
    szene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (o.material?.name === 'Glove') o.material = handschuhStoff(o.material);
      if (o.material?.name !== 'Jacke') return;
      try {
        schienenUV(o);
        o.material = armSchiene();
      } catch (err) {
        // Ohne passende UV bliebe das Bild verzerrt: dann der Aermel in seiner Farbe aus der Datei
        console.warn('[arsenal] Schiene am Aermel nicht moeglich:', err?.message ?? err);
      }
      aermel = o;
    });
    const lage = h9Lage(szene);

    const v = new THREE.Vector3();
    let hinten = -Infinity;
    for (const name of ['Gun_Frame', 'Gun_Magazine']) {
      h9Teil(szene, name).traverse((o) => {
        if (!o.isMesh) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).add(lage);
          if (v.y < ref.bohrung - 0.06 && Math.abs(v.x) < 0.03) hinten = Math.max(hinten, v.z);
        }
      });
    }
    if (Number.isFinite(hinten)) lage.z += ref.griffHinten - hinten;
    return { szene, lage, animationen: gltf.animations, aermel };
  });
  return _handschuh;
}

/**
 * Sven, 09.12.2026 (an der Modular Kolt): Mittel-, Ring- und kleinen Finger "kraeftiger, dichter
 * beisammen und enger, also dichter am Griff". An der Handschuh-Hand der anderen Waffen steht der
 * Arm 1,3 cm weiter hinten (handschuhVorlage), dort standen die Finger gut 1 cm vor der
 * Griff-Vorderkante. Seit 10.12.2026 gilt das auch fuer die eigene Hand der H-9 (ladeHandWaffe).
 * Nachgemessen als Abstand der Fingerachsen zur Griffoberflaeche: damit liegen die Finger an der
 * H-9 so am Griff wie an der Vintage 9; ohne standen sie dort 0,4-0,8 cm weiter ab und gefaechert.
 *   krumm  zusaetzliche Kruemmung je Glied in Grad (Grund-, Mittel-, Endglied; um die
 *          Beugeachse X des Knochens). Nachgerechnet am Griff der H-9: die Mittelglieder liegen
 *          damit 2 mm vor der Griff-Vorderkante statt 11 mm, der kleine Finger liegt an.
 *   hin    Grundglied in Grad zum Mittelfinger hin gedreht (um Z): die Finger faechern weniger.
 *   breit  Breite quer zur Hand je Glied (Faktor auf X, vererbt sich auf die Glieder danach).
 *          X ist die Beugeachse, deshalb verzerrt die Kruemmung darunter nichts. Mit Kruemmung
 *          und Drehung liegen die Finger damit aneinander, am Endglied bleiben 1-2 mm.
 */
const HANDSCHUH_FINGER = {
  middle: { krumm: [12, 5, 4], hin: 0, breit: [1.06, 1.06, 1.06] },
  ring: { krumm: [12, 5, 4], hin: 2, breit: [1.06, 1.06, 1.06] },
  pinky: { krumm: [12, 5, 4], hin: 8, breit: [1.1, 1.05, 1.05] },
};
/*
 * Daumen und Zeigefinger der Handschuh-Hand. Sven, 09.12.2026: "sehen aus wie von einem Alien"
 * - zu lang und duenn, knubbelige Gelenke, komisch gebogen. Dicker und gleichmaessig macht sie
 * tools/handschuh_glb.py. Hier werden sie kuerzer: Knochen skaliert mit (1, laenge, laenge),
 * x bleibt - x ist die Beugeachse, deshalb verzerren die Glieder dahinter nicht. Beim Daumen ab
 * dem zweiten Glied (das Grundglied steckt im Handballen). Und staerker gekruemmt: der
 * Zeigefinger stand gerade nach vorn (seine Kruemmung geht ueber zeigefinger(), weil der Abzug
 * ihn jedes Bild neu setzt), der Daumen rueckt etwas zur Waffe hin. Das Endglied des Daumens
 * bleibt gerade: von ihm ist nur die Kuppe am Ballen uebrig (tools/handschuh_glb.py), weit weg
 * von seinem Gelenk; gekruemmt wuerde sie seitlich verrutschen.
 */
const HANDSCHUH_DAUMEN = { krumm: [0, 4, 0], laenge: 0.92 };
const HANDSCHUH_ZEIGE = { krumm: { index_02_R: 20, index_03_R: 15 }, laenge: 0.92 };
/*
 * Finger je Waffe. Sven, 10.12.2026: alle Einhandwaffen sollen beim Anschauen so gehalten werden
 * wie die Vintage 9 - die Hand liegt um den Griff, kein Finger steht in der Luft. Die Hand steht
 * bei allen an derselben Stelle (handschuhVorlage), die Griffe sind aber verschieden dick und
 * lang: an duennen Griffen standen die Finger bis 2 cm davor, an anderen stachen Kuppen hinein
 * oder der Zeigefinger lag im Abzugsbuegel. Zusaetzliche Beugung in Grad je Glied (Grund-,
 * Mittel-, Endglied), fuer middle/ring/pinky zu HANDSCHUH_FINGER.krumm, fuer index zu
 * HANDSCHUH_ZEIGE.krumm. Gesucht so, dass jeder Punkt der Fingerachse so weit von der
 * Waffenoberflaeche liegt wie an der Vintage 9 (Abstandsfeld aus dem Waffenmodell, 1 mm).
 * Fehlt eine Waffe oder ein Finger: wie an der Vintage 9. Aendert sich ein Modell: neu messen.
 */
const GRIFF_FINGER = {
  pistol: { middle: [12, -14, -1], ring: [15, -8, -2], pinky: [28, 7, 1], index: [-24, -3, 7] },
  iron_warden_pistol: { middle: [25, -15, -3], ring: [18, -5, -8], pinky: [23, -1, -4], index: [-17, 22, 8] },
  desert_eagle: { middle: [13, 5, 2], ring: [13, 5, 4], pinky: [5, 2, -4], index: [-10, 3, -7] },
  ir50_magnum: { index: [-13, 16, 12] },
  plasma_blaster: { middle: [8, 15, -2], ring: [18, 15, 9], pinky: [3, 5, 0], index: [-24, -16, 26] },
  stellar_vortex_blaster: { middle: [29, 8, 4], ring: [35, -22, -8], pinky: [30, -5, -6], index: [-12, 16, 4] },
  neon_aurora_ar: { middle: [10, 15, -9], ring: [49, -9, -3], pinky: [40, 20, 10], index: [-7, -6, -9] },
  mark2_raygun: { middle: [30, -8, 5], ring: [30, 0, 1], pinky: [49, 5, 4] },
  retro_plasma_blaster: { middle: [30, -13, 0], ring: [35, -15, -2], pinky: [38, -6, -5], index: [-24, -17, -6] },
  crimson_pulse_rifle: { middle: [10, 0, -5], ring: [15, 0, -8], pinky: [15, 7, 0], index: [-18, 1, -1] },
  violet_requiem: { middle: [22, 13, 4], ring: [49, -17, -3], pinky: [49, 1, -13], index: [-20, -10, 5] },
  neon_requiem: { middle: [28, -5, -1], ring: [40, -13, -2], pinky: [49, -4, -13], index: [-15, 5, 16] },
};
/** Kruemmung des Zeigefingers einer Waffe: HANDSCHUH_ZEIGE.krumm plus GRIFF_FINGER[...].index. */
function zeigeKrumm(zusatz) {
  const z = zusatz?.index;
  if (!z) return HANDSCHUH_ZEIGE.krumm;
  const k = HANDSCHUH_ZEIGE.krumm;
  return { index_01_R: (k.index_01_R ?? 0) + z[0], index_02_R: (k.index_02_R ?? 0) + z[1],
    index_03_R: (k.index_03_R ?? 0) + z[2] };
}
const FINGER_ACHSE_X = new THREE.Vector3(1, 0, 0);
const FINGER_ACHSE_Z = new THREE.Vector3(0, 0, 1);
/**
 * Mittel-, Ring- und kleiner Finger nach HANDSCHUH_FINGER. zusatz: { middle: [Grund, Mittel,
 * End], ... } in Grad zusaetzlich zu krumm, fuer eine Waffe mit anderem Griff (GRIFF_FINGER).
 */
function dreiFingerFester(szene, zusatz = null) {
  const grad = THREE.MathUtils.degToRad;
  const _q = new THREE.Quaternion();
  for (const [f, e] of Object.entries(HANDSCHUH_FINGER)) {
    for (let k = 0; k < 3; k++) {
      const bone = szene.getObjectByName(`${f}_0${k + 1}_R`);
      if (!bone) continue;
      const krumm = e.krumm[k] + (zusatz?.[f]?.[k] ?? 0);
      bone.quaternion.multiply(_q.setFromAxisAngle(FINGER_ACHSE_X, grad(krumm)));
      if (k === 0) bone.quaternion.multiply(_q.setFromAxisAngle(FINGER_ACHSE_Z, -grad(e.hin)));
      bone.scale.x *= e.breit[k];
    }
  }
}
function fingerFester(szene, zusatz = null) {
  const grad = THREE.MathUtils.degToRad;
  const _q = new THREE.Quaternion();
  dreiFingerFester(szene, zusatz);
  for (let k = 0; k < 3; k++) {
    szene.getObjectByName(`thumb_0${k + 1}_R`)?.quaternion
      .multiply(_q.setFromAxisAngle(FINGER_ACHSE_X, grad(HANDSCHUH_DAUMEN.krumm[k])));
  }
  const kuerzer = (name, f) => szene.getObjectByName(name)?.scale.multiply(new THREE.Vector3(1, f, f));
  kuerzer('thumb_02_R', HANDSCHUH_DAUMEN.laenge);
  kuerzer('index_01_R', HANDSCHUH_ZEIGE.laenge);
}

/** Haengt die Handschuh-Hand an eine Einhandwaffe (model.handschuh, viewmodel.addWeapon). */
async function handschuhDran(w, model) {
  if (!w.def?.einhand || w.melee || model.fertig) return;
  try {
    const vorlage = await handschuhVorlage();
    const szene = klonMitKnochen(vorlage.szene);
    // Die Pistole der H-9 heraus: alles ausser der Hand selbst (SkinnedMesh)
    const weg = [];
    szene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) weg.push(o); });
    for (const o of weg) o.removeFromParent();
    const zusatz = GRIFF_FINGER[w.id] ?? null;
    fingerFester(szene, zusatz);
    szene.position.copy(vorlage.lage);
    const wurzel = new THREE.Group();
    wurzel.name = `${w.id}-handschuh`;
    wurzel.add(szene);
    wurzel.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = true;
      o.frustumCulled = false;   // SkinnedMesh: ihre Grenzen stimmen nicht
    });
    model.handschuh = { wurzel, finger: zeigefinger(szene, vorlage.animationen, zeigeKrumm(zusatz)) };
  } catch (err) {
    // Ohne die Datei haelt die gebaute Hand die Waffe wie bisher
    console.warn(`[arsenal] Handschuh-Hand fuer ${w.name} nicht geladen:`, err?.message ?? err);
  }
}

/*
 * P-19 an die Stelle der Vintage 9. Sven, 10.12.2026, zwei Bilder vom Anschauen: an der
 * Vintage 9 liegt die Hand richtig um den Griff, an der P-19 standen die Finger in der Luft.
 * Grund: models/pistol.js baut die P-19 an ihrer eigenen Stelle, die Laufachse 0,5 cm hoeher
 * und den Griff gut 4 cm weiter hinten. Die Hand steht aber bei allen Einhandwaffen dort, wo
 * sie die Vintage 9 haelt (REFERENZ.pistole, handschuhVorlage): ihre Finger lagen 6,5 cm vor
 * dem Griff der P-19. Wie die Manifest-Waffen (richteAus) wird die P-19 deshalb mit Laufachse
 * und Griff-Hinterkante auf die Vintage 9 geschoben. Gemessen mit messeSitze (einhaendig) am
 * Koerper von buildPistol(): Laufachse 0.0357, Griff-Hinterkante 0.068. Dieselbe Messung an der
 * Vintage 9 ergibt genau die Werte in REFERENZ.pistole. Aendert sich models/pistol.js: neu messen.
 */
const P19_MASS = { bohrung: 0.0357, griffHinten: 0.068 };

/** Schiebt eine gebaute Waffe (Koerper aus einer Assembly, Teile an Knoten) im Waffenraum um d. */
function schiebeGebauteWaffe(model, d) {
  const body = model.body;
  model.body = {
    name: body.name,
    build: () => {
      const map = body.build();
      for (const g of map.values()) g.translate(d[0], d[1], d[2]);
      return map;
    },
  };
  const n = model.nodes;
  const schiebe = (p) => { if (p) { p[0] += d[0]; p[1] += d[1]; p[2] += d[2]; } };
  for (const k of ['muzzle', 'chamber', 'eject', 'sight', 'ironSight']) schiebe(n[k]);
  for (const k of ['magSeat', 'slideRest', 'triggerPivot']) schiebe(n[k]?.pos);
  schiebe(n.opticGlass?.center);
}

/* -------------------------------------------------------------------------- */
/*  Waffenliste                                                               */
/* -------------------------------------------------------------------------- */
function weapon(id, name, cls, role, build, def, extra = {}) {
  return {
    id, name, class: cls, role, build, def,
    fireMode: 'auto', sound: 'rifle', camKick: 1,
    magazineSize: def.magSize, reserveAmmo: def.reserve, roundsPerMinute: def.rpm, damage: def.damage,
    // Bild für die Waffenkammer: Seitenansicht des Spielmodells, gerendert mit Spielmaterialien
    // (960 × 320, transparent). Eigenes Bild: Datei gleichen Namens ersetzen oder cardArt in extra setzen.
    cardArt: `./ui/armory/${id}.webp`,
    ...extra,
  };
}

const CATALOG = [
  // Sven, 15.12.2026: die sieben im Code gebauten Waffen (RK-4, Kavkaz-47, Kala-BP55, M98, MK-9,
  // P-19, Stalker-17) sind aus der Auswahl heraus. Sie nahmen keine Aufsaetze an und liessen sich
  // nicht wie die Modell-Waffen ausrichten. Ihr Bauteil-Code bleibt liegen: buildRifle() ist
  // weiterhin die Referenz, an der alle Haende und Animationen eingemessen sind (ref in _baue).
  // Taiga-47, Gun und AK-47 sind ganz raus (Sven, 26.12.2026); Modelle liegen in flying_aussortiert.
  // Meshy-Modell, verkleinert von 876.000 auf 15.800 Dreiecke; Pistolen-Handhaltung der P-19
  weapon('pistol_meshy', 'Vintage 9', 'secondary', 'Pistole (Meshy-Modell)', null, {
    ...P, id: 'pistol_meshy', label: 'Vintage 9', rpm: 380, magSize: 8, reserve: 48, damage: 34, einhand: true,
    hipRot: GERADE,
  }, {
    sound: 'kard', fireMode: 'semi', camKick: 1.2, flashScale: 0.7, fxClass: 'pistol', lhandPose: 'cup',
    quelle: { id: 'pistol_meshy', category: 'ballistic', class: 'pistol', hands: 1 },
    glb: { url: './assets/models/weapons/pistol_meshy.glb', rotY: -Math.PI / 2, scale: 1, offset: [0, -0.088, -0.09] },
    nodes: {
      muzzle: [0, 0.03, -0.204], chamber: [0, 0.03, -0.03], eject: [0.012, 0.045, -0.03], ejectDir: [0.85, 0.45, 0.25],
      sight: [0, 0.052, 0.0], sightAxis: [0, 0, -1],
      magSeat: { pos: [0, -0.05, 0.02], rot: [0, 0, 0] }, magDrop: [0, -0.3, 0.05],
    },
    prepare: (m) => { m.nodes.gripR = PISTOL_GRIP_R; m.nodes.gripL = PISTOL_GRIP_L; },
  }),
  // In Blender gebaut (images/Hand_Pistole.blend): Hand und Pistole aus einem Stueck, die
  // Schusshand kommt mit dem Modell (ladeHandWaffe). Zahlen wie die Vintage 9.
  weapon('hand_pistole', 'H-9', 'secondary', 'Pistole mit Hand (Blender-Modell)', null, {
    ...P, id: 'hand_pistole', label: 'H-9', rpm: 380, magSize: 15, reserve: 60, damage: 34, einhand: true,
    hipRot: GERADE,
  }, {
    sound: 'kard', fireMode: 'semi', camKick: 1.2, flashScale: 0.7, fxClass: 'pistol', lhandPose: 'cup',
    boltHold: true,
    quelle: { id: 'hand_pistole', category: 'ballistic', class: 'pistol', hands: 1 },
    glb: { url: H9_URL, eigeneHand: true },
  }),
];

// Munition der Grundwaffen (Waffenkammer). Die Manifest-Waffen bringen ihre aus weapons.json mit.
const MUNITION_GRUNDWAFFEN = {
  pistol_meshy: '9 × 19 mm', hand_pistole: '9 × 19 mm',
};
for (const w of CATALOG) w.ammo ??= MUNITION_GRUNDWAFFEN[w.id] ?? null;

/* -------------------------------------------------------------------------- */
/*  Effekte                                                                   */
/* -------------------------------------------------------------------------- */
let flashTex = null;
function flashTexture() {
  if (flashTex) return flashTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,250,225,1)');
  grd.addColorStop(0.22, 'rgba(255,196,96,0.95)');
  grd.addColorStop(0.55, 'rgba(255,112,32,0.35)');
  grd.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    g.save();
    g.translate(64, 64);
    g.rotate((i / 5) * Math.PI * 2 + 0.3);
    const sg = g.createLinearGradient(0, 0, 62, 0);
    sg.addColorStop(0, 'rgba(255,224,150,0.9)');
    sg.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(0, -5);
    g.lineTo(62, 0);
    g.lineTo(0, 5);
    g.fill();
    g.restore();
  }
  flashTex = new THREE.CanvasTexture(c);
  flashTex.colorSpace = THREE.SRGBColorSpace;
  return flashTex;
}

let energieTex = null;
/**
 * Muendungsleuchten der Energiewaffen: weiss gemalt, die Farbe kommt vom Material. Ein Plasmawerfer
 * mit orangem Pulverblitz sieht aus wie ein Gewehr mit Plastikgehaeuse.
 */
function energieTextur() {
  if (energieTex) return energieTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.15, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.3)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  // vier feine Entladungsstrahlen statt der fuenf Pulverflammen
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(64, 64);
    g.rotate((i / 4) * Math.PI * 2 + Math.PI / 4);
    const sg = g.createLinearGradient(0, 0, 60, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0.85)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(0, -2.5);
    g.lineTo(60, 0);
    g.lineTo(0, 2.5);
    g.fill();
    g.restore();
  }
  energieTex = new THREE.CanvasTexture(c);
  energieTex.colorSpace = THREE.SRGBColorSpace;
  return energieTex;
}

/**
 * Mündungsfeuer: Stern von hinten gesehen plus zwei Flammenflächen entlang des Laufs.
 * farbe: Energiewaffe - weisses Leuchten in dieser Farbe statt des Pulverblitzes.
 */
export function makeMuzzleFlash(entry, scale, farbe = null) {
  const mat = new THREE.MeshBasicMaterial({
    map: farbe ? energieTextur() : flashTexture(), color: farbe ?? '#ffffff',
    transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
  });
  const group = new THREE.Group();
  group.name = 'muendungsfeuer';
  const star = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), mat);
  const flameH = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.15), mat);
  flameH.rotation.x = Math.PI / 2;
  flameH.position.z = -0.06;
  const flameV = flameH.clone();
  flameV.rotation.set(Math.PI / 2, Math.PI / 2, 0);
  group.add(star, flameH, flameV);
  for (const m of group.children) {
    m.frustumCulled = false;
    m.renderOrder = 30;
  }
  group.position.copy(entry.muzzle);
  group.visible = false;
  entry.group.add(group);
  return { group, star, t: 0, scale, farbe };
}

/** Zielfernrohr-Bild: schwarz mit klarem Kreis, Fadenkreuz mit dicken Außenbalken und Mil-Punkten. */
function makeScopeOverlay() {
  const W = 1600;
  const H = Math.round(W * Math.min(1, innerHeight / Math.max(1, innerWidth)));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const cx = W / 2;
  const cy = H / 2;
  const rad = H * 0.46;
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out';
  const hole = g.createRadialGradient(cx, cy, rad * 0.93, cx, cy, rad);
  hole.addColorStop(0, 'rgba(0,0,0,1)');
  hole.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hole;
  g.beginPath();
  g.arc(cx, cy, rad, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = 'source-over';
  const vig = g.createRadialGradient(cx, cy, rad * 0.6, cx, cy, rad);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = vig;
  g.beginPath();
  g.arc(cx, cy, rad, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#000';
  const thick = Math.max(6, H * 0.008);
  const thin = Math.max(1.5, H * 0.0018);
  const gap = rad * 0.4;
  g.fillRect(cx - rad, cy - thick / 2, rad - gap, thick);
  g.fillRect(cx + gap, cy - thick / 2, rad - gap, thick);
  g.fillRect(cx - thick / 2, cy + gap, thick, rad - gap);
  g.fillRect(cx - thick / 2, cy - rad, thick, rad - gap);
  g.fillRect(cx - gap, cy - thin / 2, gap * 2, thin);
  g.fillRect(cx - thin / 2, cy - gap, thin, gap * 2);
  for (let k = 1; k <= 4; k++) {
    const d = (gap * k) / 5;
    for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
      g.beginPath();
      g.arc(cx + dx, cy + dy, Math.max(2, H * 0.0028), 0, Math.PI * 2);
      g.fill();
    }
  }
  return new Promise((res) => c.toBlob((b) => res(b ? URL.createObjectURL(b) : ''), 'image/png'));
}

const smooth = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
// So lange muss der Spieler stillhalten, bis er die Waffe von selbst betrachtet (Sekunden).
const IDLE_INSPECT_AFTER = 7;
/**
 * Messerschnitt quer ueber den Hals (Sven, 06.12.2026: "so als wuerde ich dir den hals
 * abschneiden"). Vorher drehte der Arm nur um die Schulter nach links, die Klinge blieb dabei
 * aufrecht stehen - das sah nach Wedeln aus, nicht nach Schnitt.
 *
 * Jetzt: nach rechts ausholen, die Klinge waagerecht und mit der Schneide voran auf Halshoehe
 * von rechts nach links durchziehen, kurz stehen lassen, zurueck in die Ruhelage. Die Hand
 * liegt dabei mit der Innenflaeche nach oben (Vorhand-Schnitt): nur so zeigt die Klinge nach
 * vorn und die Schneide nach links, waehrend das Handgelenk rechts vom Griff bleibt, wo der
 * Arm herkommt.
 *
 * Halshoehe: ein Gegner in Reichweite (rund 1 m) hat den Hals etwa 15 cm unter Augenhoehe,
 * also 8-9 Grad unter der Bildmitte - bei 37 cm Abstand sind das 6-7 cm (SCHNITT_WEG, y).
 * Die Mitte des Durchziehens liegt bei 130 ms; main.js prueft den Treffer nach 120 ms.
 */
const SCHNITT = {
  dauer: 0.45,   // Sekunden
  aus: 0.16,     // bis hier ausholen (Anteil der Dauer)
  durch: 0.42,   // bis hier quer durchziehen
  halt: 0.5,     // bis hier am Ende stehen bleiben, dann zurueck in die Ruhelage
};
// Griffpunkt (Daumenbeuge am Parierstueck) im Kamera-Raum: ausgeholt rechts, Bildmitte, durch
// links. Der Weg ist ein Bogen durch diese drei Punkte, in der Mitte am weitesten vorn.
const SCHNITT_WEG = [[0.22, -0.06, -0.27], [0.02, -0.075, -0.37], [-0.2, -0.1, -0.3]];
// Richtung der Klinge um die Hochachse an denselben Punkten (+ = nach rechts, Bogenmass):
// beim Ausholen schraeg nach rechts vorn, in der Mitte geradeaus, am Ende nach links vorn.
const SCHNITT_GIER = [0.45, 0.05, -0.5];
const SCHNITT_NEIG = -0.06;   // Spitze leicht nach unten
const SCHNITT_KIPP = 0.35;    // um die Klinge gekippt: Schneide etwas nach unten, Handflaeche nach oben links
// Achsen des vorbereiteten Messers (prepareKnife): Handruecken (+x), Klinge, Schneide
const MESSER_ACHSEN_INV = (() => {
  const r = new THREE.Matrix4().makeRotationX(MESSER_DREH);
  return new THREE.Matrix4().makeBasis(
    new THREE.Vector3(1, 0, 0).applyMatrix4(r),
    new THREE.Vector3(0, 0, -1).applyMatrix4(r),
    new THREE.Vector3(0, -1, 0).applyMatrix4(r),
  ).invert();
})();
const _sB = new THREE.Vector3();
const _sE = new THREE.Vector3();
const _sX = new THREE.Vector3();
const _sT = new THREE.Vector3();
const _sM = new THREE.Matrix4();

/** Haltung des Messers beim Schnitt im Kamera-Raum, s = 0 (ausgeholt) bis 1 (durchgezogen). */
function schnittHaltung(s, pos, quat) {
  // Quadratisch durch die drei Stuetzpunkte bei s = 0, 0.5 und 1
  const k0 = (2 * s - 1) * (s - 1), k1 = 4 * s * (1 - s), k2 = s * (2 * s - 1);
  const [a, b, c] = SCHNITT_WEG;
  pos.set(a[0] * k0 + b[0] * k1 + c[0] * k2, a[1] * k0 + b[1] * k1 + c[1] * k2,
    a[2] * k0 + b[2] * k1 + c[2] * k2);
  const g = SCHNITT_GIER[0] * k0 + SCHNITT_GIER[1] * k1 + SCHNITT_GIER[2] * k2;
  const cn = Math.cos(SCHNITT_NEIG);
  _sB.set(Math.sin(g) * cn, Math.sin(SCHNITT_NEIG), -Math.cos(g) * cn);   // Klinge
  _sE.set(-Math.cos(g), 0, -Math.sin(g));                                   // Schneide, waagerecht nach links
  _sX.crossVectors(_sE, _sB);                                               // Handruecken, nach unten
  const ck = Math.cos(SCHNITT_KIPP), sk = Math.sin(SCHNITT_KIPP);
  _sT.copy(_sE).multiplyScalar(ck).addScaledVector(_sX, sk);               // Schneide, gekippt
  _sX.multiplyScalar(ck).addScaledVector(_sE, -sk);                         // Handruecken, gekippt
  _sM.makeBasis(_sX, _sB, _sT).multiply(MESSER_ACHSEN_INV);
  quat.setFromRotationMatrix(_sM);
}

/* -------------------------------------------------------------------------- */
/*  Arsenal                                                                   */
/* -------------------------------------------------------------------------- */
const _hOrt = new THREE.Vector3(), _hDir = new THREE.Vector3(), _hInv = new THREE.Matrix4();
export class Arsenal {
  constructor({ renderer, camera, audioManager, onShotFired = null }) {
    this.renderer = renderer;
    this.camera = camera;
    this.audio = audioManager;
    this.onShotFired = onShotFired;
    // Zweitwaffe: die H-9 aus Blender (Hand und Pistole aus einem Stueck), Taste 2
    this.loadout = { primary: 'hand_pistole', secondary: 'pistol_meshy' };
    this.slots = new Map();
    this.activeId = null;
    this.activeSlot = null;
    this.ready = false;
    this.loading = false;
    this.triggerHeld = false;
    this.currentCamo = null;
    this.vmCtx = null;
    this.vm = null;
    this.meleeT = 0;
    this.meleeDur = 0.42;
    this.meleeKind = 'bash';
    // Gewaehlte Aufsaetze je Waffe { waffenId: { visier: 'red_dot', ... } }, im Browser gespeichert
    this.aufsatzWahl = ladeGespeichert('fm.aufsaetze', {});
    this.scopeOverlayUrl = '';
  }

  weaponsOfClass(cls) {
    return CATALOG.filter((w) => w.class === cls && !w.unavailable);
  }

  findWeapon(id) {
    return CATALOG.find((w) => w.id === id) ?? null;
  }

  /**
   * Baut alle Waffen einmal (Geometrie, Abnutzungs-Masken, Hände) und rüstet die Primärwaffe aus.
   * Wer aufruft, während schon gebaut wird, wartet auf denselben Aufbau. Nach jeder Waffe bekommt der Browser
   * kurz frei (zeichnen, Klicks), am Stück würde die Seite sonst sekundenlang hängen. melde(0…1): Stand für den Ladebalken.
   */
  init(melde) {
    if (this.ready) return Promise.resolve();
    return (this._initP ??= this._baue(melde).finally(() => { this._initP = null; }));
  }

  async _baue(melde = () => {}) {
    const pause = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
    this.loading = true;
    try {
      // Manifest zuerst: es liefert die Modellpfade der eingemessenen Waffen und
      // haengt alle Waffen aus assets/models/weapons/weapons.json an den Katalog an.
      const manifest = await loadWeaponManifest();
      this.manifest = manifest;
      for (const w of CATALOG) {
        if (!w.glb) continue;
        const url = modelUrl(manifest, w.id);
        if (url) w.glb.url = url;
      }
      for (const w of manifestWeapons(manifest, WEAPON_DEFS)) {
        if (CATALOG.some((x) => x.id === w.id)) continue;
        // Handhaltung: zweihaendig wie die Gewehre (linke Hand an den Handschutz),
        // einhaendig die Pistolengriffe der P-19.
        w.prepare = w.glb.twoHand
          ? (m, ref) => fitGrips(m, ref, {
            // Gemessen am Modell (siehe messeSitze); nur wenn die Waffe gar keinen
            // abgesetzten Griff hat, bleibt der Wert des Grundgewehrs stehen.
            gripTop: TAIGA_GRIP_TOP,
            handZ: m.nodes.handZ ?? TAIGA_HAND_Z,
          })
          : (m) => { m.nodes.gripR = PISTOL_GRIP_R; m.nodes.gripL = PISTOL_GRIP_L; };
        if (!w.glb.twoHand) w.lhandPose = 'cup';
        CATALOG.push(w);
      }

      const ref = buildRifle();
      this.ref = ref;
      const list = [];
      const alle = CATALOG.filter((w) => !w.deferred).length;
      for (const w of CATALOG) {
        let model;
        if (w.deferred) continue;   // wird erst beim Ausruesten geladen (loadWeapon)
        if (w.glb) {
          // GLB-Waffen sind optional: fehlt die Datei (z. B. frischer Klon), läuft das Spiel ohne sie
          try { model = await ladeGlbWaffe(w); } catch (err) {
            console.warn(`[arsenal] ${w.name} nicht geladen (${w.glb.url}):`, err?.message ?? err);
            w.unavailable = true;
            continue;
          }
        } else if (w.build) {
          model = w.build();
        } else {
          continue;       // weder Modelldatei noch Bauteil-Code
        }
        w.prepare?.(model, ref);
        await handschuhDran(w, model);
        list.push([model, w.def]);
        melde(0.7 * list.length / alle);
        await pause();
      }
      await ladeAnzug().catch((err) => console.warn('[arsenal] Kampfanzug fehlt:', err?.message ?? err));
      this.vmCtx = await createViewmodelStueckweise(this.renderer, this.camera, list, pause);
      melde(0.95);
      this.vm = this.vmCtx.vm;
      this.vm.onClipEvent = (name, clip) => this._onClipEvent(name, clip);
      punktRot(this.vm);
      this.vmCtx.huelsen = new Huelsen(this.vmCtx.viewCamera);
      anzugAnArm(this.vm.armR); anzugAnArm(this.vm.armL);
      try {
        const { scene } = await ladeEinmal(RAYGUN_URL);
        for (const arm of [this.vm.armR, this.vm.armL]) handAn(arm, scene);
      } catch (err) { console.warn('[arsenal] Hand der Raygun fehlt:', err?.message ?? err); }
      for (const w of CATALOG) {
        if (w.unavailable || w.deferred) continue;
        this._registerSlot(w, this.vmCtx.defs[w.id], this.vmCtx.entries[w.id]);
      }
      // Lichtblitz beim Schuss: Licht bleibt immer in der Szene (Stärke 0), damit kein Shader neu übersetzt wird
      this.flashLight = new THREE.PointLight('#ffb35c', 0, 1.6, 2);
      this.vmCtx.viewScene.add(this.flashLight);
      makeScopeOverlay().then((url) => {
        this.scopeOverlayUrl = url;
        for (const w of CATALOG) if (w.scope) w.scope.overlay = url;
      });
      this.equip(this.loadout.primary, true);
      this.ready = true;
    } catch (err) {
      console.error('[arsenal] Fehler beim Aufbau:', err);
    } finally {
      this.loading = false;
    }
  }

  /** Legt den Spielzustand (Magazin, Rueckstossmuster, Muendungsfeuer) einer Waffe an. */
  _registerSlot(w, def, entry) {
    anzugAnWaffe(entry.group);
    const state = {
      mag: w.magazineSize, reserve: w.reserveAmmo, cooldown: 0, shots: 0, latch: false,
      reloading: false, reloadEnd: 0, autoT: 0,
      pattern: w.melee ? null : buildRecoilPattern(def, Rng),
    };
    const p = w.projectile;
    const energie = p && p.type !== 'kugel' && p.type !== 'bolzen';
    const farbe = energie ? (p.color ?? GESCHOSS_ARTEN[p.type]?.farbe ?? '#9fe8ff') : null;
    const flash = w.melee || p?.type === 'bolzen' ? null : makeMuzzleFlash(entry, w.flashScale ?? 1, farbe);
    const slot = { definition: w, def, entry, state, flash };
    this.slots.set(w.id, slot);
    return slot;
  }

  /**
   * Die Grundwaffen stehen nach init() bereit. Waffen aus dem Manifest sind als `deferred`
   * markiert und werden hier beim ersten Ausruesten geladen - sonst wuerde der Spielstart
   * auf alle Modelldateien warten.
   */
  async loadWeapon(id) {
    const have = this.slots.get(id);
    if (have) return have;
    const w = this.findWeapon(id);
    if (!w || !w.deferred || w.unavailable || !this.vm) return null;
    // lädt sie schon jemand (Mitspieler, Vorladen im Deathmatch), auf dasselbe Laden warten
    this._ladend ??= new Map();
    if (!this._ladend.has(id)) this._ladend.set(id, this._ladeWaffe(id, w).finally(() => this._ladend.delete(id)));
    return this._ladend.get(id);
  }

  async _ladeWaffe(id, w) {
    try {
      const model = await ladeGlbWaffe(w);
      w.prepare?.(model, this.ref);
      await handschuhDran(w, model);
      const def = { ...w.def };
      def.cycleTime = 60 / def.rpm;
      const entry = this.vm.addWeapon(model, def);
      this.vmCtx.defs[w.id] = def;
      this.vmCtx.entries[w.id] = entry;
      const slot = this._registerSlot(w, def, entry);
      if (this.aufsatzWahl[id]) {
        await this._montiere(slot, this.aufsatzWahl[id])
          .catch((err) => console.warn(`[arsenal] Aufsaetze fuer ${w.name}:`, err?.message ?? err));
      }
      return slot;
    } catch (err) {
      console.warn(`[arsenal] ${w.name} nicht geladen (${w.glb?.url}):`, err?.message ?? err);
      w.unavailable = true;
      return null;
    }
  }

  /**
   * Die geladene Waffe als stilles Modell fuer die Spielwelt (in der Hand einer Figur, siehe mitschuss.js):
   * { gruppe, muendung }. Ursprung ist der Griff, -z vorn, Meter. Geometrie und Material bleiben geteilt.
   */
  standModell(id) {
    const e = this.slots.get(id)?.entry;
    if (!e?.group) return null;
    const gruppe = e.group.clone();
    gruppe.visible = true;
    gruppe.getObjectByName('muendungsfeuer')?.removeFromParent();
    // Arme der Ich-Ansicht (SkinnedMesh) haben an der Figur nichts zu suchen, ihre leeren Knochen auch nicht
    const weg = [];
    gruppe.traverse((o) => { if (o.isSkinnedMesh) weg.push(o); });
    for (const o of weg) o.removeFromParent();
    const leer = (o) => { for (const k of [...o.children]) leer(k); if (o !== gruppe && !o.isMesh && !o.children.length) o.removeFromParent(); };
    leer(gruppe);
    return { gruppe, muendung: e.muzzle.clone() };
  }

  /** Gewaehlte Aufsaetze einer Waffe als { platz: id }; leer, wenn keine. */
  aufsaetzeVon(id) {
    return { ...(this.aufsatzWahl[id] || {}) };
  }

  /**
   * Steckt Aufsaetze an eine Waffe und merkt sich die Wahl im Browser.
   * wahl: { visier, muendung, unterlauf, seite } mit Aufsatz-ids; fehlt ein Platz, bleibt er leer.
   * Die Teile haengen am Waffenmodell des Blickfelds - die Waffenkammer zeigt eine Kopie davon,
   * deshalb sitzt ein Aufsatz im Menue und im Spiel an derselben Stelle.
   */
  async setAufsaetze(id, wahl) {
    // Nur, was an diese Waffe passt: ein alter Speicherstand koennte z. B. ein Rotpunktvisier fuer
    // ein Gewehr mit angegossenem Zielfernrohr enthalten - das wuerde hineingesteckt.
    const passt = passendeAufsaetze(this.findWeapon(id)?.quelle);
    const sauber = {};
    for (const p of PLAETZE) if (wahl?.[p.id] && passt[p.id]?.includes(wahl[p.id])) sauber[p.id] = wahl[p.id];
    if (Object.keys(sauber).length) this.aufsatzWahl[id] = sauber;
    else delete this.aufsatzWahl[id];
    try { localStorage.setItem('fm.aufsaetze', JSON.stringify(this.aufsatzWahl)); } catch { /* privater Modus */ }
    const slot = this.slots.get(id) ?? await this.loadWeapon(id);
    if (!slot) return false;
    await this._montiere(slot, sauber);
    return true;
  }

  async _montiere(slot, wahl) {
    const w = slot.definition;
    const entry = slot.entry;
    if (!entry || !this.manifest) return;
    const nr = (slot.montageNr = (slot.montageNr ?? 0) + 1);
    // Grundzustand einmal merken: Abnehmen setzt alles darauf zurueck
    slot.basis ??= {
      sight: entry.sight.clone(), optic: entry.optic, muzzle: entry.muzzle.clone(),
      scope: w.scope ?? null, adsFov: w.adsFov ?? null, adsTime: entry.def.adsTime,
      camKick: w.camKick ?? 1, feuer: slot.flash?.scale ?? 1,
    };
    const b = slot.basis;
    // Erst alles laden, dann tauschen - sonst steht die Waffe kurz nackt da
    const teile = [];
    for (const p of PLAETZE) {
      const aid = wahl[p.id];
      if (!aid) continue;
      const e = this.manifest.attachments.find((a) => a.id === aid);
      if (e) teile.push([e, await ladeAufsatz(e, this.manifest)]);
    }
    if (nr !== slot.montageNr) return;   // inzwischen anders gewaehlt
    for (const m of slot.aufsatzMeshes ?? []) m.parent?.remove(m);
    slot.aufsatzMeshes = [];
    entry.sight.copy(b.sight);
    entry.optic = b.optic;
    entry.muzzle.copy(b.muzzle);
    w.scope = b.scope;
    w.adsFov = b.adsFov;
    const nodes = entry.model.nodes;
    // eigene Kimme (M249) wegklappen, solange ein Visier drauf ist
    const sitz = SITZ[w.id];
    if (sitz) {
      if (!entry.klappen) {
        const netze = entry.group.children.filter((o) => o.isMesh && !/^aufsatz-/.test(o.name));
        entry.group.updateMatrixWorld(true);
        entry.klappen = klappteile(netze, entry.group.matrixWorld.clone().invert(), sitz.klapp);
      }
      nodes.schiene = sitz.schiene;
      nodes.lampe = sitz.lampe;
      for (const k of entry.klappen) k.visible = !teile.some(([e]) => e.type === 'sight');
    }
    for (const [e, teil] of teile) {
      const { m4, nodes: eigen } = fitAttachment(e, teil.boxen, nodes);
      for (const src of teil.meshes) {
        const mesh = new THREE.Mesh(src.geometry, src.material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(src.vorn ? eigen.vorn : m4);
        mesh.name = `aufsatz-${e.id}`;
        mesh.frustumCulled = false;
        if (src.material.transparent) mesh.renderOrder = 5;
        mesh.receiveShadow = true;
        entry.group.add(mesh);
        slot.aufsatzMeshes.push(mesh);
      }
      if (e.type === 'sight' && eigen.sight) {
        // Auge so weit hinter der Scheibe, wie es zu diesem Visier passt (eyeRelief der Waffe bleibt, dafuer rueckt der Punkt)
        entry.sight.set(0, eigen.sight[1], eigen.augeZ - entry.def.eyeRelief);
        const zoom = e.zoom ?? 1;
        if (zoom >= 3) {
          // Fernrohr: beim Zielen zoomt die Kamera und das Fernrohr-Bild legt sich darueber
          w.scope = { zoomFov: 75 / zoom, overlay: this.scopeOverlayUrl };
          entry.optic = null;
        } else {
          // Reflexvisier: Leuchtpunkt im Glas (Viewmodel._updateReticle), Linse in Visiermitte. Kimme und Korn: keiner
          entry.optic = e.absehen === 'korn' ? null
            : { center: eigen.sight.slice(), apertureR: e.fenster?.r ?? e.fenster?.h ?? 0.011, ring: e.absehen === 'ring' };
          if (zoom > 1) w.adsFov = 75 / zoom;
        }
      }
      if (e.type === 'muzzle' && eigen.muzzle) entry.muzzle.fromArray(eigen.muzzle);
    }
    const wk = wirkungVon(wahl);
    entry.def.adsTime = b.adsTime * wk.ads;
    w.camKick = b.camKick * wk.rueckstoss;
    slot.mods = { rueckstoss: wk.rueckstoss, laut: wk.laut };
    if (slot.flash) {
      slot.flash.scale = b.feuer * wk.feuer;
      slot.flash.group.position.copy(entry.muzzle);
    }
    slot.wahl = { ...wahl };
  }

  equip(weaponId, silent = false) {
    const slot = this.slots.get(weaponId);
    if (!slot || !this.vm) return;
    if (this.activeSlot) this.activeSlot.state.reloading = false;
    if (this.activeSlot?.flash) this.activeSlot.flash.group.visible = false;
    this.vm.stopClip();
    this.vm.setActive(weaponId);
    this.activeId = weaponId;
    this.activeSlot = slot;
    this.meleeT = 0;
    this.vm.play('draw');
    if (!silent) this.audio?.play?.('knife', { volume: 0.4, pitch: 1.3 });
  }

  switchSlot(slotType = 'primary') {
    const id = slotType === 'primary' ? this.loadout.primary : this.loadout.secondary;
    if (id !== this.activeId) this.equip(id);
  }

  toggleSlot() {
    this.switchSlot(this.activeId === this.loadout.primary ? 'secondary' : 'primary');
  }

  setTrigger(held) {
    this.triggerHeld = Boolean(held);
    if (!held && this.activeSlot) this.activeSlot.state.latch = false;
  }

  /** Tarnungen gibt es nicht mehr (die alten Muster stammten aus dem kommerziellen Spiel). */
  cycleCamo() {
    return null;
  }

  resetActions() {
    this.vm?.stopClip();
  }

  /** Neue Runde: alle Magazine und Reserven wieder voll. */
  refill() {
    for (const s of this.slots.values()) {
      s.state.mag = s.definition.magazineSize;
      s.state.reserve = s.definition.reserveAmmo;
      s.state.reloading = false;
    }
  }

  /** Munitionskiste: Reserven aller Schusswaffen wieder voll (Magazine bleiben). true, wenn etwas gefehlt hat. */
  resupply() {
    let got = false;
    for (const s of this.slots.values()) {
      if (s.definition.melee || s.state.reserve >= s.definition.reserveAmmo) continue;
      s.state.reserve = s.definition.reserveAmmo;
      got = true;
    }
    return got;
  }

  reload() {
    const s = this.activeSlot;
    if (!s || !this.vm || s.definition.melee) return;
    const st = s.state;
    if (st.reloading || st.mag >= s.definition.magazineSize || st.reserve <= 0) return;
    const dur = this.vm.play(st.mag === 0 ? 'reloadEmpty' : 'reloadTac') || 2;
    st.reloading = true;
    st.reloadEnd = performance.now() + dur * 1000 + 200;
  }

  _finishReload(s) {
    const st = s.state;
    if (!st.reloading) return;
    const take = Math.min(s.definition.magazineSize - st.mag, st.reserve);
    st.mag += take;
    st.reserve -= take;
    st.reloading = false;
  }

  _onClipEvent(name, clip) {
    const s = this.activeSlot;
    if (!s) return;
    if (name === 'magout') this.audio?.reloadStart?.();
    else if (name === 'magin') this.audio?.reloadMid?.();
    else if (name === 'zelle') this.audio?.reloadZelle?.();
    else if (name === 'charge' || name === 'boltrelease') this.audio?.reloadBolt?.();
    else if (name === 'end' && (clip === 'reloadTac' || clip === 'reloadEmpty')) this._finishReload(s);
  }

  melee() {
    if (!this.vm || !this.activeSlot || this.meleeT > 0) return false;
    const knife = Boolean(this.activeSlot.definition.melee);
    this.meleeKind = knife ? 'slash' : 'bash';
    this.meleeDur = knife ? SCHNITT.dauer : 0.45;
    this.meleeT = this.meleeDur;
    return true;
  }

  _fire(s) {
    const w = s.definition;
    const st = s.state;
    st.mag--;
    st.latch = true;
    st.cooldown = w.fireMode === 'bolt' ? w.boltTime : 60 / s.def.rpm;
    const pat = st.pattern;
    const n = pat ? pat.length / 2 : 0;
    const i = n ? st.shots % n : 0;
    const rk = s.mods?.rueckstoss ?? 1;
    this.vm.addRecoil((pat ? pat[i * 2] : 0.01) * rk, (pat ? pat[i * 2 + 1] : 0) * rk, st.shots === 0);
    st.shots++;
    this._flash(s);
    this.audio?.shot?.(w.sound, s.mods?.laut < 1 ? { laut: s.mods.laut } : undefined);
    if (w.fireMode === 'bolt') setTimeout(() => this.audio?.reloadBolt?.(), 380);
    this._huelse(s);
    this.onShotFired?.(w, s.def);
  }

  /** Huelse am Auswurf der Waffe; Energiewaffen werfen keine. */
  _huelse(s) {
    const w = s.definition, h = this.vmCtx?.huelsen;
    if (!h || w.melee || w.id === RAYGUN_ID || (w.projectile && w.projectile.type !== 'kugel')) return;
    const vc = this.vmCtx.viewCamera; vc.updateMatrixWorld();
    this.vm.ejectWorld(_hOrt); vc.worldToLocal(_hOrt);
    _hDir.set(0, 0, -1).transformDirection(s.entry.group.matrixWorld).transformDirection(_hInv.copy(vc.matrixWorld).invert());
    h.wirf(_hOrt, _hDir, w.class === 'secondary' ? 'pistole' : w.quelle?.class === 'lmg' ? 'mg' : 'gewehr');
  }

  _flash(s) {
    const f = s.flash;
    if (!f) return;
    f.group.visible = true;
    f.t = 0.06;
    f.star.rotation.z = Math.random() * Math.PI;
    f.group.scale.setScalar((0.85 + Math.random() * 0.3) * f.scale);
    this.vm.muzzleWorld(this.flashLight.position);
    this.flashLight.color.set(f.farbe ?? '#ffb35c');
    this.flashLight.intensity = 2.5;
  }

  update(dt, { speed = 0, grounded = true, sprinting = false, moving = false, aiming = false } = {}) {
    const s = this.activeSlot;
    const vm = this.vm;
    if (!s || !vm) return;
    const w = s.definition;
    const st = s.state;
    const meleeing = this.meleeT > 0;
    this.vmCtx.huelsen?.update(dt);

    if (st.reloading && performance.now() > st.reloadEnd) this._finishReload(s);   // Sicherheitsnetz

    st.cooldown = Math.max(0, st.cooldown - dt);
    const drawing = vm.clip && vm.clip.name === 'draw' && vm.clipT < vm.clip.duration * 0.55;

    // Beim Nichtstun dreht der Spieler die Waffe in der Hand und schaut sie sich an.
    // (Sven, 02.12.2026: "er soll sich beim nix tun ruhig mal die waffe anschauen koennen")
    const ruht = !moving && !aiming && !sprinting && !this.triggerHeld && !st.reloading && !meleeing;
    if (ruht && !vm.clip) {
      this.idleT = (this.idleT ?? 0) + dt;
      if (this.idleT > IDLE_INSPECT_AFTER) { vm.play('inspect'); this.idleT = 0; }
    } else if (!ruht) {
      this.idleT = 0;
      // Bewegen, Zielen, Schiessen, Nachladen: die Waffe kommt sofort wieder hoch (in 0,25 s,
      // nicht mit einem Sprung - beim Anschauen der Einhandwaffen steht sie dabei hochkant).
      if (vm.clipName === 'inspect') vm.clipAusblenden(0.25);
    }
    const canFire = !w.melee && !st.reloading && !meleeing && !sprinting && !drawing;
    if (this.triggerHeld && canFire && st.cooldown <= 0 && !(w.fireMode !== 'auto' && st.latch)) {
      if (st.mag > 0) this._fire(s);
      else if (!st.latch) {
        this.audio?.dryFire?.();
        st.latch = true;
        if (st.reserve > 0) this.reload();
      }
    }
    if (!this.triggerHeld) st.shots = 0;

    // Leer nachladen: der Verschluss bleibt offen, bis der Clip ihn vorschnellen laesst
    // (clips.js: bolt/slide 1 -> 0 am Verschlussfang). Vorher sprang er beim ersten Bild zu.
    vm.boltHold = w.boltHold && st.mag === 0 && (!st.reloading || vm.clipName === 'reloadEmpty') ? 1 : 0;
    vm.dotRing.visible = Boolean(s.entry.optic?.ring);
    vm.ladung = w.magazineSize ? st.mag / w.magazineSize : 1;   // Zeiger der Raygun
    vm.update(dt, {
      ads: aiming && !w.melee && !meleeing && !st.reloading,
      sprint: sprinting && !meleeing,
      lowReady: false,
      speed: moving ? speed : 0,   // main.js liefert die eingestellte Laufgeschwindigkeit auch im Stand
      airborne: !grounded,
      trigger: this.triggerHeld && canFire && st.mag > 0,
      empty: st.mag === 0,
    });
    this._afterUpdate(s, dt);

    // Leeres Magazin: kurz nach dem Loslassen automatisch nachladen
    if (st.mag === 0 && st.reserve > 0 && !st.reloading && !this.triggerHeld && !w.melee) {
      st.autoT += dt;
      if (st.autoT > 0.25) {
        st.autoT = 0;
        this.reload();
      }
    } else {
      st.autoT = 0;
    }
  }

  _afterUpdate(s, dt) {
    const vm = this.vm;
    const rig = vm.rig;
    // Repetierer: Kammerstängel hochklappen, solange der Verschluss läuft
    const lift = s.entry.model.nodes.boltLift;
    const bolt = s.entry.parts.bolt;
    if (lift && bolt) {
      const cyc = vm.boltCycle;
      const stroke = cyc > 0.55 ? (1 - cyc) / 0.45 : cyc / 0.55;
      bolt.rotation.z = lift * Math.min(1, stroke * 3);
    }
    // Mündungsfeuer nach 50 ms ausblenden
    if (s.flash && s.flash.t > 0) {
      s.flash.t -= dt;
      if (s.flash.t <= 0) {
        s.flash.group.visible = false;
        this.flashLight.intensity = 0;
      }
    }
    // Nahkampf: zusätzliche Bewegung über der fertig gelösten Haltung (Arme hängen am Rig)
    if (this.meleeT > 0) {
      this.meleeT = Math.max(0, this.meleeT - dt);
      const u = 1 - this.meleeT / this.meleeDur;
      if (this.meleeKind === 'slash') {
        // Schnitt quer ueber den Hals (SCHNITT). Nicht aufaddiert, sondern ueberblendet: die
        // Klinge muss waagerecht liegen, egal wie die Ruhelage gedreht ist.
        const S = SCHNITT;
        let weg = 0, gew;
        if (u < S.aus) gew = smooth(u / S.aus);
        else if (u < S.durch) { weg = smooth((u - S.aus) / (S.durch - S.aus)); gew = 1; }
        else { weg = 1; gew = 1 - smooth((u - S.halt) / (1 - S.halt)); }
        schnittHaltung(weg, _v, _q);
        rig.position.lerp(_v, gew);
        rig.quaternion.slerp(_q, gew);
      } else {
        // Stoß mit der Waffe nach vorne
        const k = u < 0.3 ? smooth(u / 0.3) : 1 - smooth((u - 0.3) / 0.7);
        rig.position.x += -0.035 * k;
        rig.position.y += 0.02 * k;
        rig.position.z += -0.11 * k;
        _e.set(0.18 * k, 0.25 * k, 0.12 * k, 'XYZ');
        _q.setFromEuler(_e);
        rig.quaternion.multiply(_q);
      }
      rig.updateMatrixWorld(true);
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

  /** Shader der Waffen vorab übersetzen (beim Laden statt beim ersten Bild). */
  compile(renderer) {
    if (this.vmCtx) renderer.compile(this.vmCtx.viewScene, this.vmCtx.viewCamera);
  }

  get currentWeapon() {
    return this.activeSlot?.definition ?? null;
  }

  get ammo() {
    const s = this.activeSlot;
    if (!s) return { mag: 0, reserve: 0, magSize: 30 };
    return { mag: s.state.mag, reserve: s.state.reserve, magSize: s.definition.magazineSize };
  }

  get isAiming() {
    return (this.vm?.adsT ?? 0) > 0.5;
  }

  get isScoped() {
    return Boolean(this.activeSlot?.definition.scope) && (this.vm?.adsT ?? 0) > 0.9;
  }

  get aimBlend() {
    return this.vm?.adsT ?? 0;
  }
}

/* -------------------------------------------------------------------------- */
/*  Wurfgranate für die Spielwelt                                             */
/* -------------------------------------------------------------------------- */
const WORLD_COLORS = {
  steel_soot: '#3b3a35', steel: '#6a6863', alu_fine: '#4a4d52', steel_black: '#34353a', steel_bright: '#a8abb0',
};

/** Die Granate aus grenade.js als Gruppe mit einfachen Weltmaterialien (Vorlage, wird geklont). */
export function buildGrenadeMesh(scale = 1.4) {
  const model = buildGrenade();
  const root = new THREE.Group();
  const mats = {};
  const add = (asm, place) => {
    const g = new THREE.Group();
    for (const [key, geo] of asm.build()) {
      mats[key] ??= new THREE.MeshStandardMaterial({ color: WORLD_COLORS[key] ?? '#555555', roughness: 0.55, metalness: 0.35 });
      const mesh = new THREE.Mesh(geo, mats[key]);
      mesh.castShadow = true;
      g.add(mesh);
    }
    if (place?.pos) g.position.fromArray(place.pos);
    root.add(g);
  };
  add(model.body);
  add(model.moving.spoon, model.nodes.spoonPivot);
  add(model.moving.pin, model.nodes.pinPivot);
  root.scale.setScalar(scale);
  return root;
}
