// Der US-Soldat auf dem Hexenbesen: assets/models/soldier/USSoldat2.glb (das Modell, das zu Fuss
// schon laeuft, src/walker.js) auf dem Rig und den Animationen von SoldierBesen.glb.
// Eingeschaltet mit ?reiter=us. Ohne den Schalter bleibt alles beim gebauten Besen-Soldaten.
//
// WARUM DAS KEIN MODELLWECHSEL IST
// Beide Figuren sind Mixamo-Rigs, 49 der 50 Knochen heissen gleich (nur "Besen_Knochen" ist
// eigen, und der US-Soldat hat als einzigen Fremden "headfront"). Trotzdem laesst sich das Mesh
// nicht einfach austauschen. Alles Folgende ist aus den beiden Dateien gemessen, nicht geraten.
//
//   1. DIE EIGENACHSEN DER KNOCHEN HABEN NICHTS MITEINANDER ZU TUN.
//      Dreht man die Ruhehaltung des einen Rigs auf die des anderen und zieht den Schwenk ab,
//      bleibt ein Drall UM die Knochenlaengsachse uebrig:
//         Oberarm 117 Grad, Unterarm 103 Grad, Hand 126 Grad,
//         Oberschenkel 175 Grad, Unterschenkel 173 Grad, Huefte 179 Grad, Kopf 179 Grad.
//      Lokale Drehungen zu kopieren verdreht damit jedes Glied um seine eigene Achse. Dasselbe
//      gilt fuer SkeletonUtils.retargetClip: es setzt die WELTdrehung des Zielknochens auf die
//      des Quellknochens und taugt nur fuer zwei Rigs mit gleicher Ruhehaltung.
//      Hier wird darum die AENDERUNG GEGEN DIE RUHEHALTUNG uebertragen:
//         q_us_welt = q_besen_welt * (q_besen_ruhe)^-1 * q_us_ruhe
//      In der Ruhehaltung kommt genau die Ruhehaltung heraus, und jedes Rig behaelt seine
//      eigenen Achsen. Der Faktor (q_besen_ruhe)^-1 * q_us_ruhe heisst unten "fix".
//      Nachgerechnet (Ride): Huefte 0 mm, Spine2 14 mm, Kopf 46 mm neben dem Besen-Soldaten -
//      der Rumpf sitzt also richtig. Blickrichtung Kopf->headfront [0,00 0,35 -0,94], also nach
//      vorn ueber den Besen.
//
//   2. DIE SCHULTERN LANDEN ZU WEIT HINTEN.
//      Die Uebertragung dreht auch die Schluesselbeine - und weil der US-Soldat in Ruhe die Arme
//      nach vorn haelt und der Besen-Soldat in T-Haltung steht, landet der Armansatz 12,7 cm
//      hinter dem des Besen-Soldaten: die Arme wachsen hinter der Brust heraus, und es fehlen
//      7 cm Reichweite. Darum wird der Schulterknochen danach auf den Armansatz des
//      Besen-Soldaten GESCHWENKT (richteSchulter). Rest: 5,6 cm, der Laengenunterschied der
//      Schluesselbeine selbst.
//
//   3. DIE ARME SIND ZU KURZ.
//      Ruhehaltung:  Oberarm 0,161 m statt 0,232 m,  Unterarm 0,210 m statt 0,241 m
//      Reichweite:   0,371 m statt 0,473 m, nutzbar 0,364 m (ganz gestreckt zappelt die IK)
//      Die beiden Haende halten sich an verschiedenen Dingen fest - gemessen an den Eckpunkten
//      des Besen-Mesh in der Ride-Haltung:
//         LINKE Hand   5,1 cm neben der Stielachse, 86 Stiel-Eckpunkte naeher als 10 cm
//                      -> sie greift den STIEL.
//         RECHTE Hand  11,1 cm neben der Stielachse, KEIN Stiel-Eckpunkt naeher als 10 cm,
//                      liegt aber im Umriss der Minigun (die reicht von 0,50 bis 1,74 m)
//                      -> sie liegt am hinteren GRIFF DER MINIGUN.
//      Gemessen wurde darum, was die Haende in JEDER Haltung mindestens brauchen - abgetastet
//      in 9 Schritten je Clip, nur dort, wo die Hand ueberhaupt zugreift (in Dance, Wave,
//      FidgetStretch, Handstand und LieDown laesst auch die gebaute Figur los, da greift
//      niemand nach etwas):
//         LINKS  0,386 m, am meisten in Shoot - das ist der senkrechte Abstand der Schulter zu
//                der Geraden, auf der das Handziel rutscht. Darunter findet greifeStiel keine
//                Loesung, und die Hand haengt in der Luft.
//         RECHTS 0,468 m, am meisten in LeanRight.
//      Drei Stellschrauben, alle gemessen und nicht geraten:
//         ARM_STRECK   8 % laengere Armknochen (0,371 -> 0,401 m, nutzbar 0,393 m). Das sind
//                      3,0 cm auf den ganzen Arm, verteilt auf Ellenbogen und Handgelenk. Genau
//                      so viel, dass LINKS auch in Shoot reicht (0,393 > 0,386). Zum Vergleich:
//                      auf die Armlaenge des Besen-Soldaten waeren es 29 %, und DAS sieht man.
//         GUN_ZURUECK  Die MINIGUN wandert zum Arm, nicht der Arm zur Minigun: Minigun, Laeufe,
//                      Halterung und Muendung gehen 7,5 cm nach hinten (0,468 - 0,393). Eine
//                      7,5 cm weiter hinten montierte Minigun sieht niemand.
//         greifeStiel  Links rutscht das Ziel notfalls auf dem Stiel nach hinten. Der Stiel ist
//                      gerade, der Griff sieht an jeder Stelle gleich aus, und der Abstand zur
//                      Stielachse bleibt dabei exakt erhalten (nachgerechnet: 51,0 mm wie bei
//                      der gebauten Figur, auf drei Stellen gleich).
//      Nachgerechnet ueber Ride, Hover, LeanLeft/Right, HoldTight, Roll, Boost und Shoot: die
//      Zweiknochen-IK geht ueberall auf (Rest 0,000 m), und der Abstand der Haende zur greifbaren
//      Geometrie ist derselbe wie bei der gebauten Figur.
//
//   4. DIE BEINE SIND 11 cm KUERZER (0,763 m statt 0,877 m).
//      Die Fuesse halten sich an nichts fest, sie haengen frei (nachgerechnet 8,9 cm ueber den
//      Fuessen des Besen-Soldaten). Das bleibt ohne IK.
//
// WAS UNVERAENDERT WEITERLAEUFT
// Besen, Schild-Kugel, "Mund" und "Muendung" haengen an Besen_Knochen bzw. am Kopf des
// Besen-Soldaten, und dessen Skelett laeuft weiter - nur unsichtbar. Alle 22 Animationen,
// flight-moves.js, shield.js und die Masse in CHARACTERS bleiben gueltig. Die Knochen des
// US-Rigs werden umbenannt ("us:" davor), damit getObjectByName in main.js, outfit.js und
// shield.js weiter den Besen-Soldaten findet und nicht aus Versehen den neuen.
//
// WAS DAMIT NICHT MEHR STIMMT
//  - outfit.js faerbt "vanguard_Mesh" und "vanguard_visor": beide sind ausgeblendet, Anzugfarbe
//    und Visier wirken nicht mehr. Hut und Brille haengen am Kopfknochen des Besen-Soldaten und
//    sitzen rund 3 cm zu hoch.
//  - CHARACTERS.soldat.muzzle (fwd 1,386 m) ist der feste Ersatz fuer die Muendung, solange die
//    eigene Figur unsichtbar ist (main.js localMuzzle). Mit der zurueckgesetzten Minigun stimmt
//    er um GUN_ZURUECK nicht mehr - die Leuchtspur startet 10,5 cm weiter vorn. Das Ziel bleibt
//    gleich, nur der Startpunkt der Spur.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const REITER_URL = 'assets/models/soldier/USSoldat2.glb?v=1';
/** Wie weit die Minigun nach hinten wandert, damit die rechte Hand ihren Griff erreicht (m). */
export const GUN_ZURUECK = 0.075;
/** Armknochen werden so viel laenger. 1,08 ist das Wenigste, mit dem die linke Hand auch in
 *  Shoot an den Stiel kommt (braucht 0,386 m, hat dann 0,393 m). */
export const ARM_STRECK = 1.08;
/** Teile, die mit der Minigun wandern. Alle haengen an Besen_Knochen. */
const GUN_TEILE = ['Minigun', 'Minigun_Laeufe', 'Halterung', 'Muendung'];
/** Je Arm: Schulter, Oberarm, Unterarm, Hand - und woran die Hand sich festhaelt. */
const ARME = [
  { s: 'mixamorig:LeftShoulder', o: 'mixamorig:LeftArm', u: 'mixamorig:LeftForeArm', h: 'mixamorig:LeftHand', gun: false },
  { s: 'mixamorig:RightShoulder', o: 'mixamorig:RightArm', u: 'mixamorig:RightForeArm', h: 'mixamorig:RightHand', gun: true },
];
const SICHER = 0.98;      // so viel der Armlaenge darf die IK ausnutzen

/** three.js streicht beim Laden '[', ']', '.', ':' und '/' aus jedem Knotennamen
 *  (PropertyBinding.sanitizeNodeName in three.core.js): in beiden GLB-Dateien heisst
 *  der Knochen "mixamorig:Hips", im Szenenbaum aber "mixamorigHips". Hier stehen die
 *  Namen mit Doppelpunkt, weil sie so in den Dateien stehen; gesucht wird in beiden
 *  Formen, genau wie in walker.js, outfit.js und main.js. */
const RESERVIERT = /[[\].:/]/g;
const ohneDoppel = (n) => n.replace(RESERVIERT, '');
const suche = (w, n) => w.getObjectByName(n) || w.getObjectByName(ohneDoppel(n));

/** Ist ?reiter=us gesetzt? */
export function reiterAusModell() {
  try { return new URLSearchParams(location.search).get('reiter') === 'us'; }
  catch { return false; }
}

/** Modell des US-Soldaten laden. Einmal je Sitzung; je Flieger wird es geklont. */
export async function ladeReiter(loader, url = REITER_URL) {
  const gltf = await loader.loadAsync(url);
  let netz = null;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.userData.sharedGeo = true;
    o.castShadow = true;
    if (o.isSkinnedMesh && !netz) netz = o;
  });
  if (!netz) throw new Error('kein SkinnedMesh in ' + url);
  if (!suche(gltf.scene, 'mixamorig:Hips')) throw new Error('mixamorig:Hips fehlt in ' + url);
  return { scene: gltf.scene, netzName: netz.name };
}

const _qA = new THREE.Quaternion(), _qB = new THREE.Quaternion(), _qC = new THREE.Quaternion();
const _vA = new THREE.Vector3(), _vB = new THREE.Vector3(), _vC = new THREE.Vector3();
const _vD = new THREE.Vector3(), _vE = new THREE.Vector3(), _vF = new THREE.Vector3();
const _vG = new THREE.Vector3();

/**
 * Kleinstes k >= 0, bei dem T + k*achse nicht weiter als r von S entfernt ist.
 * null, wenn die Gerade nie in Reichweite kommt. achse muss normiert sein.
 */
function greifeStiel(T, achse, S, r) {
  const d = _vF.copy(T).sub(S);
  const c = d.lengthSq() - r * r;
  if (c <= 0) return 0;                                  // schon in Reichweite
  const b = 2 * d.dot(achse);
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const k = (-b - Math.sqrt(disc)) / 2;
  return k > 0 ? k : null;
}

/**
 * Einen Knochen so schwenken, dass seine Richtung zum Kind auf "soll" zeigt. Der Drall um die
 * eigene Achse bleibt dabei erhalten (Minimaldrehung). k ist der Ketteneintrag des Knochens,
 * dirLokal die Richtung zum Kind in Knochenkoordinaten. Rueckgabe: neue Weltdrehung (in _qA).
 */
function schwenke(k, dirLokal, soll) {
  _vG.copy(dirLokal).applyQuaternion(k.welt).normalize();
  _qA.setFromUnitVectors(_vG, soll).multiply(k.welt);
  if (k.eltern) _qB.copy(k.eltern.welt); else k.o.parent.getWorldQuaternion(_qB);
  k.o.quaternion.copy(_qB).invert().multiply(_qA);
  k.welt.copy(_qA);
  return _qA;
}

/**
 * Den US-Soldaten in ein geladenes SoldierBesen-Modell einsetzen.
 * model: die geklonte Szene aus loadFlyerTemplate (createFlyer hat sie schon eingehaengt).
 * Rueckgabe: { update(), diagnose, zurueck() } - update() gehoert in jedes Bild NACH
 * mixer.update(), denn es liest die fertige Haltung des Besen-Rigs.
 */
export function setzeReiter(model, tpl) {
  // 1. Knoten des Besen-Rigs merken, BEVOR der US-Soldat dazukommt: danach gaebe es jeden
  //    mixamorig-Namen zweimal und getObjectByName liefert den falschen.
  const besen = {};
  model.traverse((o) => {
    const n = o.name && ohneDoppel(o.name);
    if (n && !(n in besen)) besen[n] = o;
  });
  const bk = (n) => besen[ohneDoppel(n)] || null;
  const besenHips = bk('mixamorig:Hips');
  const besenKnochen = bk('Besen_Knochen');
  if (!besenHips) throw new Error('mixamorig:Hips fehlt im Besen-Modell');
  if (!besenKnochen) throw new Error('Besen_Knochen fehlt im Besen-Modell');

  // 2. Gebaute Figur ausblenden (ihr Skelett laeuft unsichtbar weiter und treibt alles an)
  const versteckt = [];
  for (const n of ['vanguard_Mesh', 'vanguard_visor']) {
    const o = bk(n);
    if (o && o.visible) { o.visible = false; versteckt.push(o); }
  }

  // 3. Minigun nach hinten: die rechte Hand liegt an ihrem Griff und kommt sonst nicht hin.
  //    Die Teile haengen an Besen_Knochen, dessen oertliches +Z nach vorn zur Muendung zeigt;
  //    eine Einheit ist ein Zentimeter (Character skaliert die ganze Kette mit 0,01).
  const gun = [];
  for (const n of GUN_TEILE) {
    const o = bk(n);
    if (!o) continue;
    o.position.z -= GUN_ZURUECK * 100;
    gun.push(o);
  }

  // 4. US-Soldat einhaengen. Er schaut +Z (walker.js), der Besen-Soldat -Z: eine halbe Drehung.
  const wurzel = new THREE.Group();
  wurzel.name = 'us:Wurzel';
  wurzel.rotation.y = Math.PI;
  const us = cloneSkinned(tpl.scene);
  wurzel.add(us);
  model.add(wurzel);
  const usHips = suche(us, 'mixamorig:Hips');
  if (!usHips) throw new Error('mixamorig:Hips fehlt im US-Modell');

  // 5. Knochenkette des US-Rigs von oben nach unten, mit dem Partner im Besen-Rig.
  //    Die Reihenfolge ist wichtig: der Elternknochen muss vor seinen Kindern gerechnet sein.
  const kette = [];
  (function sammle(o, eltern) {
    const k = {
      o, eltern,
      partner: bk(o.name),
      ruheQ: o.quaternion.clone(),
      fix: new THREE.Quaternion(),
      welt: new THREE.Quaternion(),
    };
    k.i = kette.length;
    kette.push(k);
    for (const c of o.children) if (c.isBone) sammle(c, k);
  })(usHips, null);

  // 6. Festwert "fix" je Knochen aus der Ruhehaltung. Beide Rigs stehen jetzt in ihrer
  //    Bindehaltung, also sind ihre Weltdrehungen genau die Ruhedrehungen. Ein gemeinsamer
  //    Vorfaktor (model, body, g) kuerzt sich in besenRuhe^-1 * usRuhe heraus - die Werte
  //    stimmen also auch, wenn die Matrizen hier noch nicht aktuell sind.
  model.updateMatrixWorld(true);
  let ohnePartner = 0;
  for (const k of kette) {
    if (!k.partner) { ohnePartner++; continue; }
    k.partner.getWorldQuaternion(_qA);
    k.o.getWorldQuaternion(_qB);
    k.fix.copy(_qA).invert().multiply(_qB);
  }

  // 7. Arme vorbereiten: Knochenlaengen und Richtung zum Kind in Knochenkoordinaten.
  const arme = [];
  for (const e of ARME) {
    const s = suche(us, e.s), o = suche(us, e.o);
    const u = suche(us, e.u), h = suche(us, e.h);
    if (!s || !o || !u || !h || !bk(e.h) || !bk(e.u) || !bk(e.o)) continue;
    const kS = kette.find((k) => k.o === s), kO = kette.find((k) => k.o === o);
    const kU = kette.find((k) => k.o === u), kH = kette.find((k) => k.o === h);
    if (!kS || !kO || !kU || !kH) continue;
    // Arm strecken: der Ellenbogen rueckt von der Schulter weg, die Hand vom Ellenbogen. Das
    // Mesh haengt an den Knochen und zieht an Ellenbogen und Handgelenk mit.
    u.position.multiplyScalar(ARM_STRECK);
    h.position.multiplyScalar(ARM_STRECK);
    arme.push({
      gun: e.gun, s, o, u, h, kS, kO, kU, kH,
      bo: bk(e.o), bu: bk(e.u), bh: bk(e.h),
      L1: u.position.length(), L2: h.position.length(),
      dirS: o.position.clone().normalize(),
      dirO: u.position.clone().normalize(),
      dirU: h.position.clone().normalize(),
    });
  }

  // 8. Namen des US-Rigs abgrenzen, damit die Namenssuche im Spiel weiter den Besen-Soldaten
  //    findet. Erst JETZT, denn cloneSkinned und getObjectByName oben brauchen die Originalnamen.
  us.traverse((o) => { if (o.name) o.name = 'us:' + o.name; });

  const diagnose = {
    knochen: kette.length, mitPartner: kette.length - ohnePartner, ohnePartner,
    reichweite: arme.map((a) => +((a.L1 + a.L2) * SICHER).toFixed(3)),
    gunZurueck: GUN_ZURUECK, armStreck: ARM_STRECK,
    schulterAb: [0, 0],      // m, Armansatz neben dem des Besen-Soldaten (nach dem Schwenk)
    rutschLinks: 0,          // m, wie weit das linke Handziel auf dem Stiel zurueckrutscht
    fehltRechts: 0,          // m, was der rechten Hand am Minigun-Griff noch fehlt (0 = sitzt)
    restIK: [0, 0],          // m, Rest der Zweiknochen-IK (soll 0 sein)
  };

  return {
    diagnose,
    /** Ein Bild. Nach mixer.update() aufrufen. */
    update() {
      model.updateMatrixWorld(true);

      // 8a. Haltung uebertragen: Aenderung gegen die Ruhehaltung, von oben nach unten.
      //     Alles in absoluten Weltdrehungen - "fix" ist ein Verhaeltnis zweier Weltdrehungen,
      //     da kuerzt sich der gemeinsame Vorfaktor heraus. Mischt man es mit modellrelativen
      //     Drehungen, geht es schief, sobald body sich dreht (also in jedem Bild).
      usHips.parent.getWorldQuaternion(_qC);
      for (const k of kette) {
        const elternWelt = k.eltern ? k.eltern.welt : _qC;
        if (k.partner) {
          k.partner.getWorldQuaternion(_qA);
          _qB.copy(_qA).multiply(k.fix);                     // Ziel-Weltdrehung
        } else {
          _qB.copy(elternWelt).multiply(k.ruheQ);            // folgt dem Eltern starr
        }
        k.o.quaternion.copy(elternWelt).invert().multiply(_qB);
        k.welt.copy(_qB);
      }
      // Huefte dorthin, wo die Huefte des Besen-Soldaten sitzt (der Besen haengt daran)
      besenHips.getWorldPosition(_vA);
      usHips.parent.worldToLocal(_vA);
      usHips.position.copy(_vA);

      // 8b. Arme. Erst die Schulter ausrichten, dann die Hand aufs Ziel.
      wurzel.updateMatrixWorld(true);
      // Stielrichtung nach HINTEN: Besen_Knochen zeigt mit +Z nach vorn zur Muendung.
      besenKnochen.getWorldDirection(_vE).negate().normalize();

      for (let n = 0; n < arme.length; n++) {
        const a = arme[n];
        const reich = (a.L1 + a.L2) * SICHER;

        // Schulter auf den Armansatz des Besen-Soldaten schwenken
        a.s.getWorldPosition(_vA);
        a.bo.getWorldPosition(_vB);
        _vC.copy(_vB).sub(_vA);
        if (_vC.lengthSq() > 1e-8) {
          const qSchulter = schwenke(a.kS, a.dirS, _vC.normalize());
          // Der Oberarm soll seine uebertragene Weltdrehung behalten: lokal nachziehen
          a.o.quaternion.copy(qSchulter).invert().multiply(a.kO.welt);
        }

        // Ziel der Hand
        a.o.getWorldPosition(_vA);                           // Armansatz (US), jetzt neu
        diagnose.schulterAb[n] = +_vA.distanceTo(_vB).toFixed(4);
        a.bh.getWorldPosition(_vB);                          // Hand des Besen-Soldaten
        if (a.gun) {
          _vB.addScaledVector(_vE, GUN_ZURUECK);             // der Griff ist mitgewandert
          const weit = _vB.distanceTo(_vA);
          diagnose.fehltRechts = +Math.max(0, weit - reich).toFixed(4);
          if (weit > reich) _vB.sub(_vA).setLength(reich).add(_vA);
        } else {
          const k = greifeStiel(_vB, _vE, _vA, reich);
          diagnose.rutschLinks = k === null ? -1 : +k.toFixed(4);
          if (k === null) _vB.sub(_vA).setLength(reich).add(_vA);
          else if (k > 0) _vB.addScaledVector(_vE, k);
        }

        // Zweiknochen-IK: Ellenbogen auf dem Kreis der moeglichen Lagen, so dicht wie moeglich
        // am Ellenbogen des Besen-Soldaten (der gibt die Richtung vor, kein geratener Wert).
        _vD.copy(_vB).sub(_vA);
        const d = Math.min(reich, _vD.length());
        if (d < 1e-5) continue;
        _vD.normalize();                                     // Achse Armansatz -> Ziel
        const cosA = Math.max(-1, Math.min(1, (a.L1 * a.L1 + d * d - a.L2 * a.L2) / (2 * a.L1 * d)));
        const w = Math.acos(cosA);
        a.bu.getWorldPosition(_vC);
        _vC.sub(_vA).addScaledVector(_vD, -_vC.dot(_vD));    // Pol senkrecht zur Achse
        if (_vC.lengthSq() < 1e-8) {
          _vC.set(0, -1, 0).addScaledVector(_vD, -_vD.y);
          if (_vC.lengthSq() < 1e-8) _vC.set(1, 0, 0).addScaledVector(_vD, -_vD.x);
        }
        _vC.normalize();
        const ex = _vA.x + _vD.x * a.L1 * Math.cos(w) + _vC.x * a.L1 * Math.sin(w);
        const ey = _vA.y + _vD.y * a.L1 * Math.cos(w) + _vC.y * a.L1 * Math.sin(w);
        const ez = _vA.z + _vD.z * a.L1 * Math.cos(w) + _vC.z * a.L1 * Math.sin(w);

        const qHandZiel = _qC.copy(a.kH.welt);               // vor der IK merken
        _vC.set(ex, ey, ez).sub(_vA).normalize();
        schwenke(a.kO, a.dirO, _vC);                         // Oberarm auf den Ellenbogen
        _vD.set(ex, ey, ez);
        _vC.copy(_vB).sub(_vD).normalize();
        const qUnter = schwenke(a.kU, a.dirU, _vC);          // Unterarm auf das Ziel
        // Hand: dieselbe Weltdrehung wie aus der Uebertragung, sonst kippen die Finger mit
        a.h.quaternion.copy(qUnter).invert().multiply(qHandZiel);
        a.kH.welt.copy(qHandZiel);
        diagnose.restIK[n] = +(_vB.distanceTo(_vD) - a.L2).toFixed(4);
      }
    },
    /** Alles zuruecknehmen: gebaute Figur wieder zeigen, Minigun zurueck nach vorn. */
    zurueck() {
      model.remove(wurzel);
      for (const o of versteckt) o.visible = true;
      for (const o of gun) o.position.z += GUN_ZURUECK * 100;
    },
  };
}
