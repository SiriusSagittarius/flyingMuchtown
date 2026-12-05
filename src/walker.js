// Eigene Figur zu Fuss - die 3.-Person-Ansicht (Taste O). Modell: der US-Soldat,
// assets/models/soldier/USSoldat.glb, 10 219 Dreiecke, 66 Mixamo-Knochen.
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
  g.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const knoten = (n) => model.getObjectByName('mixamorig:' + n) || model.getObjectByName('mixamorig' + n);
  const hand = knoten('RightHand');
  const hueften = knoten('Hips') || model;

  const akt = {};
  for (const [name, s] of Object.entries(SATZ)) {
    // ersten Clipnamen nehmen, den dieses Modell wirklich hat
    let quelle = null;
    for (const n of s.clip) {
      quelle = THREE.AnimationClip.findByName(tmpl.animations, n);
      if (quelle) break;
    }
    if (!quelle) { console.warn('walker: keine der Animationen vorhanden:', s.clip.join(', ')); continue; }
    const clip = s.ab !== undefined
      ? THREE.AnimationUtils.subclip(quelle, name, Math.round(s.ab * FPS), Math.round(s.bis * FPS), FPS)
      : quelle.clone();
    clip.name = name;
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
    /** Fuesse auf (x, fussY, z) stellen und in Blickrichtung drehen. */
    stelle(x, fussY, z, yaw) {
      g.position.set(x, fussY, z);
      g.rotation.set(0, yaw + Math.PI, 0);          // Modell schaut +Z, das Spiel nach -Z
      g.updateMatrixWorld(true);
    },
    /** Ankerpunkt der Schulterkamera: Brusthoehe der Figur, damit die Kamera nicht am Boden klebt. */
    mitte(out) {
      hueften.getWorldPosition(out);
      out.y += 0.30;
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
