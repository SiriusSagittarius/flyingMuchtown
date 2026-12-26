/**
 * Raygun mit eigenen Armen und eigener Nachladebewegung (Sven, 26.12.2026).
 *
 * assets/models/weapons/raygun_fp.glb enthaelt alles im Raum der ruhenden Waffe: die Raygun in Teilen (Duese klappt,
 * Schaufelrad, Zeiger, Abzug), die Zelle "ATOMO 115", beide Arme mit Fingern und die Bewegung "nachladen" (2,2 s).
 * Das Spiel bewegt nur das Ganze (Schwanken, Rueckstoss, Zielen); beim Nachladen stellt takt() die Bewegung auf die
 * Zeit des Clips. Waffe: "Ray Gun - Call of Duty" von Louis Beveridge (Sketchfab), Arme und Zelle: Meshy, von Sven.
 */
import * as THREE from 'three';
import { HANDSCHUH_FARBE } from './anzug.js?v=4';
import { Clip } from './clips.js?v=9';

export const RAYGUN_ID = 'crimson_pulse_rifle';
export const RAYGUN_URL = './assets/models/weapons/raygun_fp.glb?v=1';
/** Haltung aus der Huefte wie die H-9 (Sven, 26.12.2026: "raygun richte die aus wie die h9"). Vorher 28 Grad nach links: [0.085, -0.065, -0.38], [0.0338, 0.4937, 0.0862]. */
export const RAYGUN_HUEFTE = { hipPos: [0.05, -0.065, -0.38], hipRot: [0.03, 0.065, 0] };
const LADE_LAGE = { hipPos: [0.085, -0.065, -0.38], hipRot: [0.0338, 0.4937, 0.0862] };

const DAUER = 2.2, ZAHN = THREE.MathUtils.degToRad(22.5), ZEIGER = THREE.MathUtils.degToRad(145);
const RASTET = 1.55;                       // Zelle sitzt: Geraeusch, Schaufelrad, Zeiger, Leuchten
const ZELLE_RAUS = 0.57, ARM_AN = 0.2, ARM_AUS = 1.9;
const weich = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * x * (x * (6 * x - 15) + 10); };

export function baueRaygun(w, gltf, klon, { gripR, gripL, kimmeZ }) {
  const szene = klon(gltf.scene);
  const wurzel = new THREE.Group();
  wurzel.name = `${w.id}-raygun`;
  wurzel.add(szene);
  const o = (n) => { const x = szene.getObjectByName(n); if (!x) throw new Error(`Teil "${n}" fehlt in raygun_fp.glb`); return x; };
  const mats = new Map();
  const teile = { rad: o('trommel'), zeiger: o('zeiger'), abzug: o('abzug') };
  const armL = o('Arm_L');
  szene.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false;
    const roehre = m.name === 'roehre', key = m.material.uuid + (roehre ? 'r' : '');
    if (!mats.has(key)) mats.set(key, roehre ? m.material.clone() : m.material);
    m.material = mats.get(key);
    if (roehre) teile.roehre = m.material;
    if (m.material.name === 'hand') {        // schwarzer Handschuh wie an allen Waffen
      m.material.map = null; m.material.metalnessMap = null; m.material.roughnessMap = null;
      m.material.color.set(HANDSCHUH_FARBE); m.material.roughness = 0.85; m.material.metalness = 0;
    }
  });
  const mixer = new THREE.AnimationMixer(szene);
  const lauf = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'nachladen'));
  lauf.setLoop(THREE.LoopOnce, 1); lauf.clampWhenFinished = true; lauf.play(); lauf.paused = true;
  mixer.update(0);
  // Zeigefinger: Ruhelage aus der Datei, Zuglage daneben (extras)
  let zug = null;
  szene.traverse((x) => { zug ??= x.userData?.zug ?? null; });
  const finger = Object.entries(zug ?? {}).map(([n, q]) => {
    const bone = o(n);
    return { bone, ruhe: bone.quaternion.clone(), zug: new THREE.Quaternion().fromArray(q) };
  });

  // Beim Nachladen dreht sich das Ganze weich in die schraege Lage, fuer die die Bewegung gebaut ist (sonst ragt der linke Ellbogen ins Bild)
  const lage = ({ hipPos, hipRot }) => new THREE.Matrix4().compose(new THREE.Vector3(...hipPos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...hipRot)), new THREE.Vector3(1, 1, 1));
  const versatz = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
  lage(RAYGUN_HUEFTE).invert().multiply(lage(LADE_LAGE)).decompose(versatz.p, versatz.q, versatz.s);

  let radStand = 0, imClip = false, schussVorher = 0, radSchuss = 0;
  /** Jedes Bild aus viewmodel._updateParts. ladung = Magazin 0..1 */
  const takt = (vm, dt) => {
    const c = vm.clip?.raygun ? vm.clip : null;
    const t = c ? Math.min(vm.clipT, DAUER) : 0;
    const f = c && vm.clipAus > 0 ? weich(0, 1, vm.clipAus / vm.clipAusDauer) : 1;
    const g = c ? weich(0, 0.36, t) * (1 - weich(1.78, DAUER - 0.02, t)) * f : 0;
    wurzel.position.copy(versatz.p).multiplyScalar(g); wurzel.quaternion.identity().slerp(versatz.q, g);
    lauf.time = t; lauf.weight = f; mixer.update(0);
    armL.visible = Boolean(c) && t > ARM_AN && t < ARM_AUS;
    if (imClip && !c) radStand = (radStand + 3) % 16;
    imClip = Boolean(c);
    // Jeder Schuss dreht das Rad einen Zahn weiter
    if (vm.boltCycle > schussVorher) { radStand = (radStand + 1) % 16; radSchuss = 1; }
    schussVorher = vm.boltCycle;
    radSchuss = Math.max(0, radSchuss - dt / 0.12);
    const klack = c ? weich(RASTET, RASTET + 0.085, t) + weich(RASTET + 0.11, RASTET + 0.195, t) + weich(RASTET + 0.22, RASTET + 0.305, t) : 0;
    teile.rad.rotation.x = (radStand - radSchuss + klack) * ZAHN;
    const leer = 1 - (vm.ladung ?? 1);
    teile.zeiger.rotation.x = leer * ZEIGER * (c ? 1 - weich(RASTET, 1.92, t) : 1);
    teile.abzug.rotation.x = -0.3 * vm.triggerT;
    const blitz = c && t > RASTET ? Math.exp(-(t - RASTET) * 5) * 1.6 : 0;
    if (teile.roehre) teile.roehre.emissiveIntensity = c && t > ZELLE_RAUS && t < RASTET ? 0.06 : 1.15 + blitz;
  };

  const clip = (name) => {
    const k = new Clip(name, DAUER, { events: [
      { t: 0.02, name: 'start' }, { t: 0.36, name: 'magout' }, { t: RASTET - 0.02, name: 'zelle' },
      { t: 1.77, name: 'charge' }, { t: DAUER * 0.995, name: 'end' }] });
    k.raygun = true;
    return k;
  };
  const bohrung = 0.0309, ring = 0.0832;   // Laufachse; Mitte des Visierrings vorn
  return {
    id: w.id, label: w.name, fxClass: w.fxClass ?? 'pistol',
    body: { name: `${w.id}-body`, meshes: [] },
    moving: {},
    fertig: {
      wurzel, teile: {}, finger, takt,
      clips: { reloadEmpty: clip('reloadEmpty'), reloadTac: clip('reloadTac') },
      /** Spiegelungen kraeftiger als bei den anderen Waffen: der Lack soll neu glaenzen. */
      anbau: (viewScene) => {
        for (const m of mats.values()) {
          const matt = m.name === 'hand' || m.name === 'aermel';
          if (!matt) { m.envMap = viewScene.environment; m.envMapIntensity = 1.5; }
        }
      },
    },
    nodes: {
      muzzle: [0, bohrung, -0.258], bohrung, chamber: [0, bohrung, 0], eject: [0.02, bohrung, 0], ejectDir: [0.85, 0.45, 0.25],
      sight: [0, ring, kimmeZ], ironSight: [0, ring, kimmeZ], sightAxis: [0, 0, -1], rail: [0, 0.0696, -0.03],
      triggerPull: -0.3, magSeat: { pos: [0, 0, 0], rot: [0, 0, 0] }, magDrop: [0, -0.3, 0.05], gripR, gripL,
    },
    lhandPose: 'cup',
  };
}
