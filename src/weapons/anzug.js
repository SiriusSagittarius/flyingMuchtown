/**
 * Kampfanzug des Soldaten (Soldier.glb von three.js) fuer alle Arme in der Ich-Sicht (Sven, 26.12.2026: "der kampfanzug von
 * threejs ... wenn der bei allen waere, da gibt es keine falten in der jacke", "die waffen mit den original haenden, nur das
 * optische soll angepasst werden"). Haende, Griff und Bewegung jeder Waffe bleiben; nur der alte Aermel weicht diesem.
 *
 * assets/models/weapons/fp_anzug.glb (tools/blender/anzug/bau.py): Stoffaermel und Unterarmschale in seinen Farben. Raum der Datei:
 * Ellbogen im Ursprung, Unterarm nach -z, Beugeseite +y, 1 = Laenge des Unterarms. _UNTER = wie sehr ein Punkt am Unterarm haengt.
 * Zwei Hilfsknochen haengen an Ober- und Unterarm der Waffe, damit macht der Aermel jede Bewegung mit.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const URL_ANZUG = './assets/models/weapons/fp_anzug.glb?v=2';
/** Handschuhe: ueberall dasselbe matte Schwarz. */
export const HANDSCHUH_FARBE = '#1b1d20';

let _laden = null, _da = null;
export function ladeAnzug() {
  _laden ??= new GLTFLoader().loadAsync(URL_ANZUG).then((g) => {
    const aus = {};
    for (const s of ['L', 'R']) {
      const o = g.scene.getObjectByName(`Anzug_${s}`), geo = o.geometry;
      const u = geo.getAttribute('_unter') ?? geo.getAttribute('_UNTER'), n = u.count;
      const si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { const w = u.getX(i); si[i * 4 + 1] = 1; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      aus[s] = geo; aus.mat = o.material;
    }
    return (_da = aus);
  }).catch((e) => { _laden = null; throw e; });
  return _laden;
}
export const anzugDa = () => Boolean(_da);

const v3 = () => new THREE.Vector3();
/** Drehung/Lage aus Laengsrichtung z und Beugeseite y. */
function rahmen(ort, z, beuge, dick, lang) {
  const y = beuge.clone().addScaledVector(z, -beuge.dot(z)).normalize(), x = v3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x.multiplyScalar(dick), y.multiplyScalar(dick), z.clone().multiplyScalar(lang)).setPosition(ort);
}

/**
 * Aermel an einen Arm haengen. wurzel: daran haengt das Netz; ober/unter/hand: Knochen (oder Drehpunkte) des Arms in ihrer
 * jetzigen Lage. ober darf fehlen (Pistolenarm): dann zeigt schulter (Welt) den Oberarm. dick: Dicke im Verhaeltnis zur Laenge.
 */
export function aermelAn(wurzel, { ober = null, unter, hand, schulter = null, bildMass = 1, seite, dick = 0.72, breit = null }) {
  if (!_da) return null;
  wurzel.updateWorldMatrix(true, true);
  const E = unter.getWorldPosition(v3()), H = hand.getWorldPosition(v3()), S = schulter ? schulter.clone() : ober.getWorldPosition(v3());
  const L = H.distanceTo(E), z1 = E.clone().sub(H).divideScalar(L), z2 = S.clone().sub(E), Lo = z2.length(); z2.divideScalar(Lo);
  // breit: Dicke in Metern im Bild. Die Arme der Pakete sind verschieden lang, die Aermel sollen trotzdem gleich dick aussehen.
  const d = breit ? breit * bildMass : L * dick;
  const mU = rahmen(E, z1, z2, d, L), mO = rahmen(E, z2, z1.clone().negate(), d, Math.min(L, Lo));
  // Knochen fast gestreckt: keine Beugeseite ablesbar -> beide gleich ausrichten
  const bO = new THREE.Bone(), bU = new THREE.Bone();
  const haenge = (b, an, m) => { b.matrix.copy(an.matrixWorld).invert().multiply(m); b.matrixAutoUpdate = false; an.add(b); };
  haenge(bO, ober ?? unter, mO); haenge(bU, unter, mU);
  bO.name = `anzug-ober-${seite}`; bU.name = `anzug-unter-${seite}`;
  const netz = new THREE.SkinnedMesh(_da[seite], _da.mat);
  netz.name = `anzug-${seite}`; netz.userData.arm = true;
  netz.frustumCulled = false; netz.castShadow = false; netz.receiveShadow = true;
  wurzel.add(netz);
  netz.updateMatrixWorld(true); bO.updateWorldMatrix(false, false); bU.updateWorldMatrix(false, false);
  netz.bind(new THREE.Skeleton([bO, bU], [new THREE.Matrix4(), new THREE.Matrix4()]), new THREE.Matrix4());
  return netz;
}

const NAMEN = {
  L: [/^(L_arm|upperarm_LL|LeftArm|UpperarmL|UpArm_L)(_\d+)?$/, /^(L_elbow|lowerarm_LL|LeftForeArm|ForearmL|Forearm_L)(_\d+)?$/, /^(L_wrist|hand_LL|LeftHand|HandL|Hand_L)(_\d+)?$/],
  R: [/^(R_arm|upperarm_LR|RightArm|UpperarmR|UpArm_R)(_\d+)?$/, /^(R_elbow|lowerarm_LR|RightForeArm|ForearmR|Forearm_R)(_\d+)?$/, /^(R_wrist|hand_LR|RightHand|HandR|Hand_R)(_\d+)?$/],
};
/**
 * Waffenpaket mit eigenen Armen (arsenal2.js), steht in Ruhehaltung: Aermel des Pakets herausnehmen, Anzug dran.
 * Behalten wird jedes Dreieck der Hand ab dem Handgelenk; dessen Rand steckt in der Schale.
 */
export function anzugAnPaket(root, istArm, { breit = 0.2, schnitt = 0.98, gerade = false, bildMass = 1 } = {}) {
  if (!_da) return false;
  root.updateWorldMatrix(true, true);
  const arme = {}, netze = [];
  root.traverse((o) => {
    if (o.isMesh && istArm(o)) netze.push(o);
    if (!o.isBone) return;
    for (const s of ['L', 'R']) NAMEN[s].forEach((re, i) => { if (re.test(o.name)) (arme[s] ??= [])[i] ??= o; });
  });
  for (const s of ['L', 'R']) if (!arme[s]?.[0] || !arme[s][1] || !arme[s][2]) { console.warn(`[anzug] Arm ${s} nicht gefunden`); return false; }
  const daten = {};
  for (const s of ['L', 'R']) {
    const E = arme[s][1].getWorldPosition(v3()), H = arme[s][2].getWorldPosition(v3()), d = H.clone().sub(E), L = d.length();
    daten[s] = { E, d: d.divideScalar(L), L };
  }
  const seiteVon = new Map();
  const seite = (b) => { if (!seiteVon.has(b)) { let r = null; for (let k = b; k && !r; k = k.parent) for (const s of ['L', 'R']) if (k === arme[s][1] || k === arme[s][2]) r = s; seiteVon.set(b, r); } return seiteVon.get(b); };
  const p = v3();
  for (const o of netze) {
    if (!o.isSkinnedMesh) continue;
    const g = o.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, da = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let b = 0, gr = -1;
      for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > gr) { gr = w; b = si.getComponent(i, c); } }
      const s = seite(o.skeleton.bones[b]); if (!s) continue;
      o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld);
      if (p.sub(daten[s].E).dot(daten[s].d) / daten[s].L > schnitt) da[i] = 1;
    }
    const ix = g.index, n = ix ? ix.count : pos.count, bleibt = [];
    for (let t = 0; t + 2 < n; t += 3) { const e = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k)); if (e.every((k) => da[k])) bleibt.push(...e); }
    g.setIndex(bleibt); g.clearGroups();
    if (Array.isArray(o.material)) o.material = o.material[0];
    if (!bleibt.length) o.visible = false;
  }
  for (const s of ['L', 'R']) {
    // gerade: Oberarm in Verlaengerung des Unterarms, wenn er sonst unten ins Bild ragt (PP-19)
    const { E, d, L } = daten[s], S = arme[s][0].getWorldPosition(v3());
    const schulter = gerade ? E.clone().addScaledVector(d, -L).addScaledVector(S.sub(E).addScaledVector(d, -S.dot(d)).normalize(), 0.12 * L) : null;
    aermelAn(root, { ober: gerade ? null : arme[s][0], unter: arme[s][1], hand: arme[s][2], schulter, seite: s, breit, bildMass });
  }
  return true;
}

/**
 * Hand der Raygun (Meshy, von Sven) an die Gewehre mit gebauten Haenden (hands.js), 26.12.2026. Die gebaute Hand bleibt als
 * unsichtbares Geruest: Griffe, Fingerhaltungen und Nachladen laufen weiter ueber ihre Gelenke, jeder Knochen der neuen Hand
 * haengt am passenden Gelenk. Beide Seiten nehmen die linke Hand, die rechte ist im Geruest schon gespiegelt.
 */
export function handAn(arm, raygunSzene) {
  let quelle = null;
  raygunSzene.traverse((o) => { if (o.isSkinnedMesh && /^Arm_L/.test(o.name) && o.material?.name === 'hand') quelle = o; });
  if (!quelle || !arm.glove || !arm.fingers) return false;
  const bones = quelle.skeleton.bones, name = bones.map((b) => b.name.replace(/_L$/, ''));
  const kopf = Object.fromEntries(name.map((n, i) => [n, v3().setFromMatrixPosition(quelle.skeleton.boneInverses[i].clone().invert())]));
  const HOCH = new THREE.Vector3(0, -1, 0), DAUMEN_HOCH = new THREE.Vector3(-0.5635, -0.8197, 0.1025);   // weg von der Beugeseite
  const bild = (ort, ziel, hoch, sz = 1) => rahmen(ort, ort.clone().sub(ziel).normalize(), hoch, 1, sz);
  const oben = new THREE.Vector3(0, 1, 0), ab = new Map();
  /** Knochen n an Gelenk g: am Punkt ort, nach -z, laengs auf lang gestreckt. */
  const setze = (n, nach, g, ort, lang, hoch = HOCH) => {
    const l = nach ? kopf[n].distanceTo(kopf[nach]) : 0, ziel = nach ? kopf[nach] : kopf[n].clone().add(kopf[n]).sub(kopf[n.replace('03', '02')]);
    const b = new THREE.Bone(); b.name = `hand-${n}`; b.matrixAutoUpdate = false;
    b.matrix.copy(bild(ort, ort.clone().add(new THREE.Vector3(0, 0, -1)), oben, lang && l ? lang / l : 1));
    g.add(b); ab.set(n, { b, inv: bild(kopf[n], ziel, hoch).invert() });
  };
  const alt = []; arm.glove.traverse((o) => { if (o.isMesh) alt.push(o); });
  setze('hand', 'middle_01', arm.glove, v3(), 0.0985);
  ['index', 'middle', 'ring', 'pinky'].forEach((f, i) => {
    const J = arm.fingers[i].joints, L = arm._segLength[i];
    setze(`${f}_01`, `${f}_02`, J[0], v3(), L[0]); setze(`${f}_02`, `${f}_03`, J[1], v3(), L[1]); setze(`${f}_03`, null, J[2], v3(), 0);
  });
  const D = arm.thumb.joints, vor = 0.012;
  setze('thumb_02', 'thumb_03', D[0], new THREE.Vector3(0, 0, -vor), -D[1].position.z - vor, DAUMEN_HOCH);
  setze('thumb_03', null, D[1], v3(), 0, DAUMEN_HOCH);
  // Grundglied: vom Ballen zur Daumenwurzel
  { const o = kopf.thumb_01.clone(); o.set(-o.x, -o.y, o.z);
    const b = new THREE.Bone(); b.name = 'hand-thumb_01'; b.matrixAutoUpdate = false;
    b.matrix.copy(bild(o, arm.thumb.root.position.clone(), new THREE.Vector3(0.5635, 0.8197, 0.1025)));
    arm.glove.add(b); ab.set('thumb_01', { b, inv: bild(kopf.thumb_01, kopf.thumb_02, DAUMEN_HOCH).invert() }); }
  const wahl = name.map((n) => ab.get(n) ?? ab.get('hand'));      // Unterarm und Mittelhand gehen mit der Hand
  const m = quelle.material, mat = new THREE.MeshStandardMaterial({ name: 'hand', color: HANDSCHUH_FARBE, normalMap: m.normalMap, roughness: 0.85, metalness: 0 });
  // Bund hinter dem Handgelenk weg: er stand als lose Faeden aus dem Aermel
  const geo = quelle.geometry.clone(), pos = geo.attributes.position, ix = geo.index, bleibt = [];
  for (let t = 0; t + 2 < ix.count; t += 3) { const e = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)]; if (e.every((i) => pos.getZ(i) < 0.012)) bleibt.push(...e); }
  geo.setIndex(bleibt);
  const netz = new THREE.SkinnedMesh(geo, mat);
  netz.name = 'hand-raygun'; netz.frustumCulled = false; netz.castShadow = false; netz.receiveShadow = true;
  arm.glove.add(netz); arm.root.updateWorldMatrix(true, true);
  netz.bind(new THREE.Skeleton(wahl.map((x) => x.b), wahl.map((x) => x.inv)), new THREE.Matrix4());
  for (const o of alt) o.visible = false;
  return true;
}
