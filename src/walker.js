// Eigene Figur zu Fuss - die 3.-Person-Ansicht (Taste O).
//
// SEIT 14.12.2026 IST DAS DER BESEN-SOLDAT (SoldierBesen.glb ohne Besen, Minigun und Schild) mit
// den Bewegungen des US-Soldaten - Sven: "ich will das optische von soldat auf dem besen", vom
// US-Soldaten nur "die anzahl an animationen". Wie die Bewegungen umgerechnet werden, steht bei
// backeFigur weiter unten. Alles Folgende beschreibt die Animationen des US-Soldaten; sie gelten
// unveraendert, denn genau sie werden auf den Besen-Soldaten uebertragen.
//
// Bis dahin: Modell der US-Soldat, assets/models/soldier/USSoldat.glb, 10 219 Dreiecke,
// 66 Mixamo-Knochen.
//
// Warum ein eigenes Modell: die Figur auf dem Besen (flyer.js, SoldierBesen.glb) hat den
// Besen fest an der Huefte und eine Minigun darunter. Die kann nicht laufen - sie wuerde mit
// dem Besen im Hintern durch die Stadt spazieren.
//
// WAS HIER GEMESSEN IST, NICHT GERATEN
// Alles unten kommt aus der Datei selbst (Knochenkette auswerten, Weltlage je Bild rechnen):
//
//   Hoehe          1,700 m, Ursprung genau unter den Fuessen (Mesh-Huelle y 0,000 ... 1,700)
//   Massstab       1 (Meter), Knochen heissen "mixamorig:Hips" usw. (mit Doppelpunkt)
//   Blickrichtung  +Z. Der Hilfsknochen "headfront" liegt 0,105 m VOR dem Kopfknochen.
//                  Das Spiel schaut nach (-sin yaw, 0, -cos yaw), also -Z um yaw gedreht -
//                  die Figur muss deshalb um yaw + PI gedreht werden.
//   Rechte Hand    oertlich +Y zeigt die Finger hinaus (Mittelfinger 0,095 m entfernt, Richtung
//                  0,11 / 0,99 / -0,02), oertlich +Z zum Daumen (Daumen 0,044 m, 0,16 / 0,65 / 0,74).
//
// WELCHE ANIMATION BRAUCHBAR IST
// Die Datei bringt 20 Animationen mit, die meisten wandern aber vom Platz weg (gemessen als
// Weg der Huefte im Clip): slide_right 3,84 m, Run_and_Shoot 1,32 m, Step_to_Sit 1,30 m,
// Walk_Backward_with_Gun 1,04 m, Gun_Hold_Left_Turn 0,83 m + 194 Grad, Fall4 0,84 m + 209 Grad.
// Die sind unbrauchbar, solange die Wurzelbewegung niemand herausrechnet - die Figur wuerde
// bei jedem Durchlauf ein Stueck neben dem Spieler stehen.
//
// Auf der Stelle (unter 0,11 m) und darum hier benutzt: Walking, Running,
// Lean_Forward_Sprint_inplace, Walk_Backward_with_Gun_1_inplace,
// Crouch_Walk_Left_with_Gun_inplace, Walk_Fight_Forward, Draw_and_Shoot_Left, Prone_Reload.
//
// WIE SCHNELL SIE LAUFEN DUERFEN
// "v" ist die Geschwindigkeit, bei der die Fuesse ohne Rutschen mitkommen: zwei Schrittlaengen
// je Durchlauf, gemessen als Weg der Zehe gegen die Huefte.
//   Walking   1,02 m / 1,03 s -> 1,97 m/s      Running  1,18 m / 0,63 s -> 3,72 m/s
//   Sprint    1,02 m / 0,57 s -> 3,61 m/s      Rueckwaerts 0,74 m / 1,00 s -> 1,49 m/s
// (Im neuen Modell fast gleich: Running 3,59 m/s, Rueckwaerts 1,26 m/s - die Zahlen unten
// passen auf beide, der Unterschied verschwindet in der Begrenzung.)
// Das Spiel geht mit 5,2 m/s und sprintet mit 8,5 m/s - schneller als jede Animation
// hergibt (8,5 m/s ist Weltrekordtempo). Die Abspielrate wird darum bei "max" begrenzt:
// darueber zappelt die Figur mehr, als sie laeuft. Rutschende Fuesse sind der Preis dafuer,
// dass das Spiel schneller ist als ein Mensch - sichtbar vor allem beim Sprint.
//
// DAS STEHEN IST HERAUSGESCHNITTEN. Keine der 20 Animationen heisst "Idle", aber eine hat am
// Anfang eine stillstehende Stelle: Gun_Hold_Left_Turn. Gemessen wurde jedes 1,2-s-Fenster
// jedes Clips auf drei Dinge gleichzeitig - Summe aller Knochendrehungen, Weg der Huefte und
// Drehung der Huefte INNERHALB des Fensters. Der Anfang von Gun_Hold_Left_Turn gewinnt mit
// Abstand: Unruhe 11,8, Weg 6 mm, Drehung 2,2 Grad. Dort steht die Figur mit der Waffe in
// Bereitschaft, bevor der Clip in seine 194-Grad-Drehung geht.
//
// (Zuerst hatte ich Draw_and_Shoot_Left ab 4,16 s genommen - gemessen viermal unruhiger
// (47,3) und mit haengendem Arm. Die Messung oben hat das widerlegt.)
//
// Der Ausschnitt wird vor- und zurueckgespielt (LoopPingPong), sonst gibt es an der Naht einen
// Ruck. Dasselbe fuer Ducken (Anfang des Entengangs) und Liegen (Prone_Reload ab 5,23 s).
//
// ZWEITES MODELL: Meshy_AI_Modern_U_S_Army_Soldier_Gear_Reference ist bis auf die Clipnamen
// baugleich (dieselben 66 Knochen, derselbe headfront, auch nach +Z, 1,640 m statt 1,700 m) und
// bringt mehr mit: Nachladen im Stehen (Running_Reload_inplace, Slow_Walk_Reload_inplace, beide
// auf der Stelle), Ladehebel (Rifle_Charge_inplace), Seitwaertsschritt (Walk_Left_with_Gun),
// Sterben (Shot_in_the_Back_and_Fall, ab 3,48 s liegt sie still), Springen und Ueberklettern.
// Darum nimmt jeder Eintrag unten eine LISTE von Clipnamen: der erste, den das geladene Modell
// hat, wird benutzt. Modellwechsel = eine Zeile in WALKER_URL.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

/**
 * Modell der Figur. USSoldat2 ist der Meshy-Soldat vom 04.12.2026, aus images/ nach WebP
 * umgepackt (2048er PNG -> 1024er WebP, 21,8 -> 6,57 MB; images/ darf nicht auf den Server).
 * Er hat dieselben 66 Knochen und dasselbe +Z wie USSoldat.glb, aber den besseren Satz:
 * Nachladen im Stehen, Ladehebel, Seitwaertsschritt, Sterben, Springen, Ueberklettern.
 * Zurueckschalten auf den alten: 'assets/models/soldier/USSoldat.glb' - der Satz unten findet
 * dessen Clipnamen von allein wieder.
 */
export const WALKER_URL = 'assets/models/soldier/USSoldat2.glb?v=1';
/**
 * Hoehe des Modells in Metern (Ursprung unter den Fuessen). Nur zur Auskunft: die Figur wird mit
 * den FUESSEN auf (Kamerahoehe - Koerpergroesse) gestellt, steht also immer richtig auf dem
 * Boden. Sie bleibt absichtlich unskaliert, obwohl das Spiel mit 1,70 m Augenhoehe rechnet:
 * skaliert man sie hoch, wandert der Kameraanker (Huefte + 0,30 + 0,45) von 2,6 cm auf 6 cm
 * ueber das Auge - und je naeher der Anker am Auge liegt, desto genauer stimmt das Fadenkreuz.
 */
export const WALKER_H = 1.64;
const FPS = 30;            // nur ein Umrechnungsfaktor fuer subclip: Bild = Zeit * 30
const FADE = 0.18;         // s Ueberblenden zwischen zwei Haltungen

/**
 * ab/bis schneidet ein Teilstueck heraus (Sekunden im Quellclip), hin_her spielt es vor und
 * zurueck, ts ist die feste Abspielrate. v/min/max: Rate aus der Geschwindigkeit (siehe oben).
 */
const SATZ = {
  stehen:   { clip: ['Gun_Hold_Left_Turn'],                ab: 0.00, bis: 1.15, hin_her: true, ts: 0.45 },
  ducken:   { clip: ['Crouch_Walk_Left_with_Gun_inplace'], ab: 0.00, bis: 1.15, hin_her: true, ts: 0.35 },
  liegen:   { clip: ['Prone_Reload'],                      ab: 5.23, bis: 6.32, hin_her: true, ts: 0.35 },
  gehen:    { clip: ['Running'],                           v: 3.72, min: 0.70, max: 1.70 },
  // Das neue Modell hat keinen Sprint auf der Stelle - dann faellt es auf Running zurueck
  // (eigene Kopie des Clips, sonst teilen sich zwei Haltungen eine Aktion und das Ueberblenden
  // bricht zusammen).
  rennen:   { clip: ['Lean_Forward_Sprint_inplace', 'Running'], v: 3.61, min: 0.90, max: 1.80 },
  rueck:    { clip: ['Walk_Backward_with_Gun_1_inplace', 'Walk_Backward_with_Gun_inplace'],
                                                           v: 1.49, min: 0.80, max: 2.00 },
  // Der Entengang laeuft SEITWAERTS: seine Vor-/Rueck-Spanne ist nur 0,16 m, also rutscht er bei
  // 3,1 m/s sichtbar. Besseres gibt keines der beiden Modelle her.
  schleich: { clip: ['Crouch_Walk_Left_with_Gun_inplace'], v: 1.60, min: 0.70, max: 1.60 },
  // Zum Liegen gibt es nur das Nachladen im Liegen - keinen Robbengang. Beim Kriechen bleibt
  // die Figur deshalb in der Liegehaltung und schiebt sich mit.
  kriechen: { clip: ['Prone_Reload'],                      v: 1.60, min: 0.30, max: 0.70 },
};

/**
 * Wie die Waffe in der rechten Hand sitzt. Gerechnet, nicht geschoben - aber die Rechnung
 * braucht die richtige Pose, und das war mein erster Fehler: ich hatte sie aus
 * Draw_and_Shoot_Left t = 4,16 s genommen, wo der Arm HAENGT. Die Forderung "Muendung zeigt
 * nach vorn und waagerecht" ist dort gar nicht wahr - eine gehaltene Waffe zeigt am haengenden
 * Arm nach unten. Also noch einmal in der Greifhaltung gerechnet (Gun_Hold_Left_Turn t = 0,5 s,
 * Waffe im Anschlag):
 *
 *   Handachsen oertlich +X -> Welt (-0,648 0,755 0,103), +Y -> (-0,012 -0,146 0,989),
 *   +Z -> (0,762 0,639 0,104)  -  die Finger zeigen also nach VORN, so haelt man ein Gewehr.
 *
 * Gesucht ist die oertliche Drehung, bei der die Muendung (Waffe -Z) nach vorn zeigt (die Figur
 * schaut +Z) und Waffe-Oben nach oben: (Handdrehung) hoch -1 mal einer halben Drehung um Y.
 * Ergebnis 96,0 / -5,9 / -49,4 Grad beim US-Soldaten und 96,0 / -6,2 / -55,3 Grad beim neuen
 * Modell - 6 Grad Unterschied in der Rolle, also ist unten der Mittelwert eingetragen und er
 * passt auf beide.
 *
 * pos ist der Handteller: 35 mm von der Handwurzel die Finger hinaus (+Y) und 15 mm zum Daumen
 * (+Z), denn der Waffenursprung liegt zwischen Daumen und Zeigefinger (siehe defs.js).
 *
 * DAS IST DIE EINE STELLE ZUM NACHJUSTIEREN, wenn die Waffe schief in der Faust steckt - mit
 * den Augen, aus der Rechnung geht nicht mehr heraus.
 */
export const WAFFE_IN_HAND = { pos: [0, 0.035, 0.015], rot: [1.676, -0.106, -0.914] };

/** Modell laden. Eigener Lader: der des Spiels steckt in einer Startfunktion. */
export async function loadWalker(loader, url = WALKER_URL) {
  const gltf = await loader.loadAsync(url);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;       // die Figur haengt an der Kamera, Culling bringt nichts
    o.userData.sharedGeo = true;
  });
  return { scene: gltf.scene, animations: gltf.animations || [] };
}

/* --------------------------------------------------------------------------------------------
 * DER BESEN-SOLDAT ZU FUSS
 *
 * Gezeigt wird die Figur aus SoldierBesen.glb, bewegt wird sie mit den Animationen des
 * US-Soldaten. Die werden beim Laden EINMAL umgerechnet ("gebacken"): danach spielt der
 * Besen-Soldat ganz normale eigene Clips, im Spiel kostet das nichts extra.
 *
 * Beide sind Mixamo-Rigs mit gleichen Knochennamen, aber mit verschiedener Ruhehaltung
 * (US-Soldat: Arme vorn, Besen-Soldat: T-Haltung) und verschiedenen Knochenachsen (gemessen in
 * reiter-us.js, Punkt 1: bis 179 Grad Drall). Oertliche Drehungen zu kopieren verdreht darum
 * jedes Glied. Stattdessen:
 *   1. Den US-Soldaten in die T-Haltung des Besen-Soldaten bringen: jeden Knochen, Eltern zuerst,
 *      so schwenken, dass er zum selben Kind zeigt wie beim Besen-Soldaten. Huefte, Brust und
 *      Haende zusaetzlich um die eigene Achse drehen, bis auch die Querrichtung stimmt (linkes
 *      zu rechtem Bein, linke zu rechter Schulter, Zeige- zu kleinem Finger).
 *   2. Je Knochen den festen Rest merken: C = (US-Soldat in T-Haltung)^-1 * (Besen-Soldat in Ruhe).
 *   3. Je Bild: Besen-Soldat (Welt) = US-Soldat (Welt) * C. Jeder Knochen zeigt dann genau dorthin,
 *      wohin er beim US-Soldaten zeigt, behaelt aber die eigenen Achsen.
 * Die Huefte wandert mit, gestreckt um das Verhaeltnis der Hueftmhoehen (Besen-Soldat 1,061 m,
 * US-Soldat 0,976 m), damit die laengeren Beine nicht in den Boden sinken.
 * Der US-Soldat schaut +Z, der Besen-Soldat -Z: der US-Soldat wird vorher halb gedreht.
 */
const RESERVIERT = /[[\].:/]/g;            // so kuerzt three.js Knotennamen (mixamorig:Hips -> mixamorigHips)
const ohneDoppel = (n) => n.replace(RESERVIERT, '');
/** Teile des Besen-Soldaten, die zu Fuss nicht gebraucht werden (alle haengen an Besen_Knochen). */
export const OHNE_BESEN = ['Besen', 'Halterung', 'Minigun', 'Minigun_Laeufe', 'Schild'];
/** Ausgerichtet wird auf dieses Kind, wenn ein Knochen mehrere hat. */
const HAUPTKIND = { Hips: 'Spine', Spine2: 'Neck', LeftHand: 'LeftHandMiddle1', RightHand: 'RightHandMiddle1' };
/** Querrichtung (von, nach): legt die Drehung um die eigene Achse fest. */
const QUER = {
  Hips: ['LeftUpLeg', 'RightUpLeg'], Spine2: ['LeftShoulder', 'RightShoulder'],
  LeftHand: ['LeftHandIndex1', 'LeftHandPinky1'], RightHand: ['RightHandIndex1', 'RightHandPinky1'],
};
const MR = 'mixamorig';

function knochenVon(root) {
  const m = new Map();
  root.traverse((o) => { if (o.isBone) m.set(ohneDoppel(o.name), o); });
  return m;
}
/** Halb gedreht in eine Gruppe haengen: der US-Soldat schaut dann wie der Besen-Soldat nach -Z. */
function halbGedreht(s) {
  const h = new THREE.Group();
  h.rotation.y = Math.PI;
  h.add(s);
  h.updateMatrixWorld(true);
  return h;
}

/**
 * Die Animationen des US-Soldaten (quelle: { scene, animations } aus loadWalker) auf den
 * Besen-Soldaten (ziel: Vorlage aus flyer.js, loadFlyerTemplate) umrechnen.
 * Gibt eine Vorlage fuer createWalker zurueck: Szene des Besen-Soldaten, je Haltung ein Clip,
 * dazu die Lage der Waffe in seiner rechten Hand und die Hoehe des Kameraankers.
 */
export function backeFigur(quelle, ziel) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  // Ziel in Ruhehaltung (eigene Kopie: die Vorlage der Mitflieger bleibt unberuehrt)
  const zielS = cloneSkinned(ziel.scene);
  zielS.updateMatrixWorld(true);
  const zk = knochenVon(zielS);
  // Quelle zum Ausrichten (wird verbogen) und zum Abspielen (bleibt sauber)
  const ausS = cloneSkinned(quelle.scene);
  halbGedreht(ausS);
  const ak = knochenVon(ausS);
  const namen = [];                        // gemeinsame Knochen, Eltern vor Kindern
  ausS.traverse((o) => {
    const n = o.isBone ? ohneDoppel(o.name) : '';
    if (n && zk.has(n) && n !== 'Besen_Knochen') namen.push(n);
  });
  const Tq = new Map(), Tp = new Map();
  for (const n of namen) {
    Tq.set(n, zk.get(n).getWorldQuaternion(Q()));
    Tp.set(n, zk.get(n).getWorldPosition(V()));
  }

  // 1. US-Soldat in die T-Haltung des Besen-Soldaten
  const a = V(), b = V(), q = Q();
  for (const n of namen) {
    const k = ak.get(n), kurz = n.slice(MR.length);
    let kind = HAUPTKIND[kurz] ? MR + HAUPTKIND[kurz] : '';
    if (!kind || !ak.has(kind) || !Tp.has(kind)) {
      kind = '';
      for (const c of k.children) { const cn = ohneDoppel(c.name); if (c.isBone && Tp.has(cn)) { kind = cn; break; } }
    }
    if (!kind) continue;
    k.getWorldPosition(a);
    ak.get(kind).getWorldPosition(b);
    const d1 = b.sub(a).normalize();
    const d2 = Tp.get(kind).clone().sub(Tp.get(n)).normalize();
    if (d1.lengthSq() < 0.5 || d2.lengthSq() < 0.5) continue;
    q.setFromUnitVectors(d1, d2);
    const quer = QUER[kurz];
    if (quer && ak.has(MR + quer[0]) && ak.has(MR + quer[1]) && Tp.has(MR + quer[0]) && Tp.has(MR + quer[1])) {
      const s1 = ak.get(MR + quer[1]).getWorldPosition(V()).sub(ak.get(MR + quer[0]).getWorldPosition(V())).applyQuaternion(q);
      const s2 = Tp.get(MR + quer[1]).clone().sub(Tp.get(MR + quer[0]));
      s1.addScaledVector(d2, -s1.dot(d2)).normalize();
      s2.addScaledVector(d2, -s2.dot(d2)).normalize();
      const w = Math.atan2(V().crossVectors(s1, s2).dot(d2), s1.dot(s2));
      q.premultiply(Q().setFromAxisAngle(d2, w));
    }
    const W = k.getWorldQuaternion(Q()).premultiply(q);
    k.quaternion.copy(k.parent.getWorldQuaternion(Q()).invert().multiply(W));
    k.updateMatrixWorld(true);
  }
  // 2. fester Rest je Knochen
  const C = new Map();
  for (const n of namen) C.set(n, ak.get(n).getWorldQuaternion(Q()).invert().multiply(Tq.get(n)));

  // Eltern im Ziel: gemeinsamer Knochen (Drehung kommt aus demselben Bild) oder fester Knoten
  const elter = new Map(), elterRuhe = new Map();
  for (const n of namen) {
    const p = zk.get(n).parent, pn = p && p.isBone ? ohneDoppel(p.name) : '';
    if (pn && C.has(pn)) elter.set(n, pn);
    else elterRuhe.set(n, p ? p.getWorldQuaternion(Q()) : Q());
  }
  const HUEFTE = MR + 'Hips';
  const zH = zk.get(HUEFTE);
  const hueftZiel = Tp.get(HUEFTE).y, hueftQuelle = ak.get(HUEFTE).getWorldPosition(V()).y;
  const hueftFaktor = hueftZiel / Math.max(0.1, hueftQuelle);
  const zurHuefte = zH.parent.matrixWorld.clone().invert();

  // 3. jede Haltung Bild fuer Bild umrechnen
  const spielS = cloneSkinned(quelle.scene);
  const halter = halbGedreht(spielS);
  const sk = knochenVon(spielS);
  const ruhe = [...sk.values()].map((k) => [k, k.position.clone(), k.quaternion.clone(), k.scale.clone()]);
  const welt = new Map(namen.map((n) => [n, Q()]));
  const w = Q(), lok = Q(), p = V();
  const clips = [];
  for (const [name, s] of Object.entries(SATZ)) {
    let src = null;
    for (const c of s.clip) { src = THREE.AnimationClip.findByName(quelle.animations, c); if (src) break; }
    if (!src) { console.warn('walker: keine der Animationen vorhanden:', s.clip.join(', ')); continue; }
    const clip = s.ab !== undefined
      ? THREE.AnimationUtils.subclip(src, name, Math.round(s.ab * FPS), Math.round(s.bis * FPS), FPS)
      : src;
    for (const [k, pos, quat, sc] of ruhe) { k.position.copy(pos); k.quaternion.copy(quat); k.scale.copy(sc); }
    const mixer = new THREE.AnimationMixer(spielS);
    const act = mixer.clipAction(clip);
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = true;
    act.play();
    const dauer = Math.max(clip.duration, 1 / FPS);
    const bilder = Math.max(2, Math.round(dauer * FPS) + 1);
    const zeiten = new Float32Array(bilder);
    const quats = new Map(namen.map((n) => [n, new Float32Array(bilder * 4)]));
    const wege = new Float32Array(bilder * 3);
    for (let i = 0; i < bilder; i++) {
      const t = (dauer * i) / (bilder - 1);
      zeiten[i] = t;
      mixer.setTime(t);
      halter.updateMatrixWorld(true);
      for (const n of namen) {
        sk.get(n).getWorldQuaternion(w).multiply(C.get(n));
        welt.get(n).copy(w);
        const pn = elter.get(n);
        lok.copy(pn ? welt.get(pn) : elterRuhe.get(n)).invert().multiply(w);
        lok.toArray(quats.get(n), i * 4);
      }
      sk.get(HUEFTE).getWorldPosition(p).multiplyScalar(hueftFaktor).applyMatrix4(zurHuefte);
      p.toArray(wege, i * 3);
    }
    mixer.stopAllAction();
    mixer.uncacheRoot(spielS);
    const spuren = namen.map((n) => new THREE.QuaternionKeyframeTrack(zk.get(n).name + '.quaternion', zeiten, quats.get(n)));
    spuren.push(new THREE.VectorKeyframeTrack(zH.name + '.position', zeiten, wege));
    clips.push(new THREE.AnimationClip(name, dauer, spuren));
  }

  // Waffe: beim US-Soldaten sitzt sie mit WAFFE_IN_HAND in der Hand. Dieselbe Lage in der Welt
  // ist in der Hand des Besen-Soldaten C^-1 * WAFFE_IN_HAND - und weil dessen Knochen in
  // Zentimetern rechnen (Character hat Massstab 0,01), wird die Waffe wieder auf 1 gebracht.
  const hand = MR + 'RightHand';
  const cInv = C.get(hand).clone().invert();
  const rw = Q().setFromEuler(new THREE.Euler().fromArray(WAFFE_IN_HAND.rot));
  const e = new THREE.Euler().setFromQuaternion(cInv.clone().multiply(rw));
  const m = zk.get(hand).getWorldScale(V()).x || 1;
  const waffe = {
    pos: V().fromArray(WAFFE_IN_HAND.pos).applyQuaternion(cInv).divideScalar(m).toArray(),
    rot: [e.x, e.y, e.z],
    scale: 1 / m,
  };
  // Kameraanker: bisher Huefte + 0,30 m beim US-Soldaten. Dieselbe Hoehe ueber dem Boden behalten,
  // sonst wandert die Schulterkamera mit der hoeheren Huefte 8,5 cm nach oben.
  const anker = 0.30 + hueftQuelle - hueftZiel;
  return { scene: ziel.scene, animations: clips, gebacken: true, versteckt: OHNE_BESEN, waffe, anker,
           blick: 0, hueftFaktor };
}

/** Alle Haltungen. Ueber das Netz geht nur der Name (Mitspieler zu Fuss, ExploreRoom 'gang'). */
export const GAENGE = Object.keys(SATZ);
/** Haltung fuer einen Bewegungszustand, so wie sie bei den anderen ankommen soll. */
export const haltungAus = (st) => waehle(st, (n) => n);
/** Umgekehrt: ein Bewegungszustand, aus dem update() genau diese Haltung waehlt. */
export function zustandAus(gang, speed = 0) {
  const g = GAENGE.includes(gang) ? gang : 'stehen';
  return {
    moving: !['stehen', 'ducken', 'liegen'].includes(g), sprint: g === 'rennen',
    stance: g === 'ducken' || g === 'schleich' ? 'crouch' : g === 'liegen' || g === 'kriechen' ? 'prone' : 'stand',
    speed, vor: g === 'rueck' ? -1 : 1, quer: 0,
  };
}

/** Welche Haltung gehoert zu diesem Bewegungszustand? */
function waehle(st, da) {
  if (st.stance === 'prone') return da(st.moving ? 'kriechen' : 'liegen') || da('liegen') || 'stehen';
  if (st.stance === 'crouch') return da(st.moving ? 'schleich' : 'ducken') || da('ducken') || 'stehen';
  if (!st.moving) return 'stehen';
  if (st.vor < -0.45 && da('rueck')) return 'rueck';          // mehr rueckwaerts als vorwaerts
  if (st.sprint && da('rennen')) return 'rennen';
  return da('gehen') || 'stehen';
}

/**
 * Eine laufende Figur. g in die Szene haengen, je Bild stelle() und update() rufen.
 * hand ist der Knochen der rechten Hand - dort haengt die Waffe.
 */
export function createWalker(tmpl) {
  const g = new THREE.Group();
  const model = cloneSkinned(tmpl.scene);
  for (const n of tmpl.versteckt || []) { const o = model.getObjectByName(n); if (o) o.visible = false; }
  g.add(model);
  // Besen-Soldat schaut -Z wie das Spiel, der US-Soldat +Z (dann eine halbe Drehung dazu)
  const blick = tmpl.blick ?? Math.PI;
  const anker = tmpl.anker ?? 0.30;
  const mixer = new THREE.AnimationMixer(model);
  const knoten = (n) => model.getObjectByName('mixamorig:' + n) || model.getObjectByName('mixamorig' + n);
  const hand = knoten('RightHand');
  const hueften = knoten('Hips') || model;

  const akt = {};
  for (const [name, s] of Object.entries(SATZ)) {
    let clip;
    if (tmpl.gebacken) {
      // backeFigur hat schon je Haltung einen fertigen Clip gemacht
      clip = THREE.AnimationClip.findByName(tmpl.animations, name);
      if (!clip) continue;
    } else {
      // ersten Clipnamen nehmen, den dieses Modell wirklich hat
      let quelle = null;
      for (const n of s.clip) {
        quelle = THREE.AnimationClip.findByName(tmpl.animations, n);
        if (quelle) break;
      }
      if (!quelle) { console.warn('walker: keine der Animationen vorhanden:', s.clip.join(', ')); continue; }
      clip = s.ab !== undefined
        ? THREE.AnimationUtils.subclip(quelle, name, Math.round(s.ab * FPS), Math.round(s.bis * FPS), FPS)
        : quelle.clone();
      clip.name = name;
    }
    const a = mixer.clipAction(clip);
    a.setLoop(s.hin_her ? THREE.LoopPingPong : THREE.LoopRepeat, Infinity);
    a.setEffectiveWeight(0);
    a.play();
    akt[name] = a;
  }
  const namen = Object.keys(akt);
  const gew = {};
  for (const n of namen) gew[n] = 0;
  if (akt.stehen) gew.stehen = 1;
  const da = (n) => (akt[n] ? n : '');

  return {
    g, model, mixer, hand, hueften,
    /** Lage der Waffe in der rechten Hand ({ pos, rot, scale }), passend zu diesem Modell. */
    waffe: tmpl.waffe || { ...WAFFE_IN_HAND, scale: 1 },
    /** Fuesse auf (x, fussY, z) stellen und in Blickrichtung drehen. */
    stelle(x, fussY, z, yaw) {
      g.position.set(x, fussY, z);
      g.rotation.set(0, yaw + blick, 0);
      g.updateMatrixWorld(true);
    },
    /** Ankerpunkt der Schulterkamera: Brusthoehe der Figur, damit die Kamera nicht am Boden klebt. */
    mitte(out) {
      hueften.getWorldPosition(out);
      out.y += anker;
      return out;
    },
    /**
     * Ein Bild. st: { moving, sprint, stance, speed, vor, quer } - vor/quer sind die
     * Bewegungsrichtung gegen die Blickrichtung (1 = genau vorwaerts, -1 = rueckwaerts).
     * Gibt den Namen der gewaehlten Haltung zurueck (fuer Pruefseiten).
     */
    update(dt, st) {
      if (!namen.length) return '';
      const ziel = waehle(st, da) || namen[0];
      let summe = 0;
      for (const n of namen) {
        const t = n === ziel ? 1 : 0;
        const w = gew[n];
        gew[n] = w < t ? Math.min(t, w + dt / FADE) : Math.max(t, w - dt / FADE);
        summe += gew[n];
      }
      // Summe auf 1 bringen, sonst schimmert die Grundhaltung (T-Pose) durch
      for (const n of namen) akt[n].setEffectiveWeight(summe > 1e-4 ? gew[n] / summe : 0);
      const s = SATZ[ziel];
      akt[ziel].timeScale = s.v
        ? Math.max(s.min, Math.min(s.max, (st.speed || 0) / s.v))
        : (s.ts ?? 1);
      mixer.update(dt);
      return ziel;
    },
  };
}
