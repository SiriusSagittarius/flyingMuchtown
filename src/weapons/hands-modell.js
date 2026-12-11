import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { Arm, HAND_POSES } from './hands.js?v=16';

/**
 * Hände und Arme aus einem echten Modell, als Ersatz für die gebauten aus hands.js.
 *
 * Gleiche öffentliche Schnittstelle wie `Arm` (root, shoulder, pose, solve,
 * setPose, setTrigger, fitToCylinder, bakeSurfaceMasks, bakeContactAO, dispose),
 * damit viewmodel.js nur entscheiden muss, welche Klasse es baut.
 *
 * Woher das Modell kommt: Meshy-Figur "Open Arms", aus der nur die Arme
 * herausgeschnitten sind (Oberarm, Unterarm, Hand, Finger) — je Seite eine
 * Datei, 25 500 bzw. 25 000 Dreiecke, rund 5 800 Eckpunkte allein in der Hand.
 * Die gebaute Hand hatte 375. Daher der Wechsel.
 *
 * WAS NOCH FEHLT: das Modell hat bis jetzt keine Farbtextur, nur eine
 * Normalenkarte. Es rendert also weiß. Das ist Absicht in diesem Schritt —
 * erst die Form, dann die Oberfläche (siehe MESHY-BESTELLUNG.md, Abschnitt 1).
 *
 * ---------------------------------------------------------------------------
 * Gemessen am Modell (Skript achsen.py / frame.py, Werte in mm):
 *
 *   Oberarm   rechts 215.3   links 223.6
 *   Unterarm  rechts 246.0   links 238.7
 *   Hand (Handgelenk bis Mittelfingerspitze) rechts 163.2   links 166.3
 *   Jeder Knochen zeigt örtlich nach +Y auf sein Kind.
 *   Hand örtlich: +Y entlang der Finger, Handfläche siehe SEITE.flaeche.
 *
 * Die Knochen werden beim Laden auf 330/300 mm gestreckt, also genau auf
 * L_UPPER/L_FORE aus hands.js. Das ist kein Schönheitsfehler, sondern der
 * Grund, warum dieser Austausch überhaupt tragbar ist: Schulterpunkte,
 * Pol-Vektoren, Griffpunkte und die ganze Zwei-Knochen-IK bleiben Zahl für
 * Zahl die alten. Ein echtes 461-mm-Modellarm reicht den Stützgriff bei
 * z = -0.30 nicht (gebraucht werden 634 mm), und die Schulter nach vorn zu
 * setzen ist in viewmodel.js schon gemessen und verworfen worden — der
 * Unterarm läge dann quer durchs Bild.
 *
 * Die Hand wird dabei NICHT mitgestreckt, sondern getrennt auf 191 mm
 * skaliert (die Spanne, für die alle Griffe in weapons.json gelöst sind).
 * ---------------------------------------------------------------------------
 */

const URL_ARM = {
  1: 'assets/models/hands/arm_r.glb?v=1',
  '-1': 'assets/models/hands/arm_l.glb?v=1',
};

const L_UPPER = 0.33;
const L_FORE = 0.3;
/** Handgelenk bis Fingerspitze, wie in hands.js (96 mm Mittelhand + 95 mm Finger). */
const HAND_SPANNE = 0.191;
/** Ein Fingerradius — damit liegt die Haut auf der Fläche, der Gelenkpunkt also 8.2 mm davon weg. */
const R_FINGER = 0.0082;

const FINGER = ['Index', 'Middle', 'Ring', 'Pinky'];

/**
 * Je Seite: Knochen-Vorsilbe, Handflächen-Normale im örtlichen System des
 * Handknochens, und die feste Drehung, die vom Modell-Handsystem in das
 * Zielsystem des Spiels führt (Finger -Z, Handrücken +Y, siehe handBasis in
 * viewmodel.js). Beides gemessen, nicht geraten; die Probe in frame.py zeigt
 * Finger -> (0 0 -1) und Fläche -> (0 -1 0) auf drei Stellen genau.
 */
const SEITE = {
  1: { vor: 'mixamorig:Right', flaeche: [0.671, 0, 0.741], korr: [0.2544, -0.65976, 0.65976, -0.2544] },
  '-1': { vor: 'mixamorig:Left', flaeche: [-0.658, 0, 0.753], korr: [-0.24847, -0.66201, 0.66201, 0.24847] },
};

/**
 * Daumen je Haltung: drei Beugewinkel plus Anlegen an den Zeigefinger.
 *
 * HAND_POSES beschreibt den Daumen mit zwei Gelenken und einem Euler-Tripel
 * für die Mittelhand — das passt auf die gebaute Hand, nicht auf ein
 * Mixamo-Skelett mit drei Daumengliedern. Diese Zahlen sind aus derselben
 * Absicht übersetzt (grip: um den Griff herum, clamp: flach über das Rohr,
 * pinch: gegen den Zeigefinger) und ein erster Satz, der nach dem ersten
 * Hinsehen nachgezogen werden muss.
 */
const DAUMEN = {
  grip: [0.62, 0.52, 0.34, 0.62],
  wrap: [0.52, 0.44, 0.3, 0.5],
  clamp: [0.34, 0.3, 0.24, 0.22],
  cup: [0.34, 0.3, 0.2, 0.34],
  open: [0.12, 0.12, 0.1, 0.12],
  pinch: [0.72, 0.64, 0.55, 0.85],
};

/* -------------------------------------------------------------------------- */

const _d = new THREE.Vector3();
const _u = new THREE.Vector3();
const _x = new THREE.Vector3();
const _r = new THREE.Vector3();
const _Y = new THREE.Vector3(0, 1, 0);
const _mT = new THREE.Matrix4();
const _mM = new THREE.Matrix4();
const _qT = new THREE.Quaternion();
const _qM = new THREE.Quaternion();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _t = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _hp = new THREE.Vector3();
const _up = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Vector3();
const _mi = new THREE.Matrix4();
const _qArm = new THREE.Quaternion();
const _qFore = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();

/**
 * Dreht einen Knochen so, dass sein örtliches +Y (dort liegt das Kindgelenk) auf
 * `dir` zeigt und sein örtliches `refLok` so weit wie möglich nach `up` gerollt
 * wird. Das Gegenstück zu aimBone() in hands.js, nur für +Y-Knochen statt -Z.
 */
function legeAuf(out, dir, up, refLok) {
  _d.copy(dir).normalize();
  _u.copy(up);
  _u.addScaledVector(_d, -_u.dot(_d));
  if (_u.lengthSq() < 1e-9) {
    _u.set(0, 1, 0).addScaledVector(_d, -_d.y);
    if (_u.lengthSq() < 1e-9) _u.set(1, 0, 0).addScaledVector(_d, -_d.x);
  }
  _u.normalize();
  _x.crossVectors(_d, _u).normalize();
  _mT.makeBasis(_x, _d, _u);
  _r.copy(refLok);
  _r.addScaledVector(_Y, -_r.y);
  if (_r.lengthSq() < 1e-9) _r.set(0, 0, 1);
  _r.normalize();
  _x.crossVectors(_Y, _r).normalize();
  _mM.makeBasis(_x, _Y, _r);
  _qT.setFromRotationMatrix(_mT);
  _qM.setFromRotationMatrix(_mM).invert();
  return out.copy(_qT).multiply(_qM);
}

/** Steht `b` im Baum unter `a`? */
function istNachkomme(a, b) {
  for (let p = b.parent; p; p = p.parent) if (p === a) return true;
  return false;
}

/** Örtliche Richtung, in die ein Gelenk beugen muss, damit es zur Handfläche geht. */
function beugeAchse(out, knochen, flaecheWelt) {
  knochen.getWorldQuaternion(_qA);
  out.copy(flaecheWelt).applyQuaternion(_qA.invert());
  out.crossVectors(_Y, out);
  if (out.lengthSq() < 1e-9) out.set(0, 0, 1);
  return out.normalize();
}

/* --- Laden, einmal je Seite ------------------------------------------------ */

const _geladen = {};
function ladeArm(side) {
  const k = String(side);
  if (!_geladen[k]) {
    _geladen[k] = new GLTFLoader().loadAsync(URL_ARM[k]).then((gltf) => gltf);
  }
  return _geladen[k];
}

/* -------------------------------------------------------------------------- */

export class ArmModell {
  constructor(side, materials, opts = {}) {
    this.side = side < 0 ? -1 : 1;
    this.scale = opts.scale ?? 1;
    this.l1 = L_UPPER * this.scale;
    this.l2 = L_FORE * this.scale;
    this.shoulder = new THREE.Vector3(
      opts.shoulderX ?? this.side * 0.2,
      opts.shoulderY ?? -0.2,
      opts.shoulderZ ?? 0.04,
    );
    this.pole = opts.pole
      ? new THREE.Vector3().fromArray(opts.pole).normalize()
      : new THREE.Vector3(this.side * 0.46, -0.86, 0.22).normalize();
    this.pose = opts.pose ?? 'wrap';
    this.poses = {};
    this.trigger = 0;
    this.bereit = false;
    /** Griff-Anpassungen, die vor dem Modell angefragt wurden (siehe fitToCylinder). */
    this._offen = [];
    /** Gebaute Hände, falls das Modell ausfällt (siehe _ausweichen). */
    this._ersatz = null;
    this._mats = materials;
    this._opts = opts;
    this._bake = null;

    this.root = new THREE.Object3D();
    this.root.name = this.side < 0 ? 'arm-left' : 'arm-right';
    this.root.visible = true;
    // Die Hand ist für außen dasselbe Objekt wie bei der gebauten Hand: ein
    // Platzhalter, der Ziel-Lage und -Drehung trägt, auch solange das Modell
    // noch lädt. solve() darf nie darauf warten müssen.
    this.hand = new THREE.Object3D();
    this.hand.name = this.side < 0 ? 'hand-left' : 'hand-right';
    this.root.add(this.hand);

    this.knochen = null;
    this.finger = [];
    this.daumen = [];
    /** Selbstprüfung, siehe unten und pruef/hand3d.html. */
    this.diagnose = null;
    this._flaecheWelt = new THREE.Vector3();
    this._korr = new THREE.Quaternion().fromArray(SEITE[String(this.side)].korr);
    this._refFore = new THREE.Vector3(0, 0, 1);
    this._refUpper = new THREE.Vector3(0, 0, 1);

    // Jeder Fehler beim Laden UND jeder Fehler in _baue landet hier — und
    // führt zu gebauten Händen, nicht zu keinen.
    ladeArm(this.side)
      .then((gltf) => this._baue(gltf, materials))
      .catch((e) => this._ausweichen(e));
  }

  /** Modell ist da: Skelett einhängen, Knochen strecken, Beugeachsen messen. */
  _baue(gltf, materials) {
    const vor = SEITE[String(this.side)].vor;
    const wurzel = cloneSkinned(gltf.scene);
    let netz = null;
    // Geometrie und Material teilen sich die Klone; disposed wird daher nichts.
    wurzel.traverse((o) => {
      if (!o.isMesh) return;
      if (o.isSkinnedMesh && !netz) netz = o;
      o.castShadow = false;
      o.receiveShadow = true;
      o.frustumCulled = false;
      // Weißer Rohbau: das Modell bringt nur eine Normalenkarte mit.
      const m = o.material;
      if (m && m.isMeshStandardMaterial) {
        m.color.setHex(0xcfd2d6);
        m.roughness = 0.82;
        m.metalness = 0;
      }
    });
    this.root.add(wurzel);

    // ACHTUNG: ab `this.root` suchen, nicht ab `wurzel`. Der Armstrang wird
    // unten aus `wurzel` herausgehängt; `wurzel.getObjectByName` findet danach
    // keinen Unterarm, keine Hand und keinen einzigen Fingerknochen mehr. Dann
    // bleibt die Hand flach und gespreizt stehen, wie sie im Modell steht, und
    // weder eine Haltung noch der Abzug greift noch.
    // three.js streicht beim Laden ':' aus jedem Knotennamen (PropertyBinding.
    // sanitizeNodeName in three.core.js): aus "mixamorig:RightArm" in arm_r.glb wird
    // "mixamorigRightArm" im Baum. Darum beide Formen abfragen - walker.js, outfit.js
    // und main.js machen das genauso. Ohne den zweiten Versuch findet hier KEIN
    // Knochen, und der ganze Arm weicht still auf die gebauten Haende aus.
    const ohneDoppel = vor.replace(':', '');
    const hol = (n) => this.root.getObjectByName(vor + n)
      || this.root.getObjectByName(ohneDoppel + n);
    const arm = hol('Arm');
    const fore = hol('ForeArm');
    const hand = hol('Hand');
    if (!arm || !fore || !hand) {
      throw new Error('Knochen ' + vor + 'Arm/ForeArm/Hand fehlen');
    }

    // Knochen, die Haut tragen, aber nicht von der IK geführt werden.
    //
    // Die Armhaut hängt nicht nur an Arm, Unterarm und Hand: gemessen haben
    // 5890 von 14823 Eckpunkten (40 %) auch Gewicht auf der Schulter, 940 auf
    // Spine1 und 467 auf Spine, in der Spitze 0.69. Diese Knochen stehen im
    // Modell in der Ruhelage des ganzen Körpers — also gut einen Meter neben
    // und über der Kamera — und bleiben beim Umhängen genau dort stehen.
    // Sobald die IK den Arm nach vorn holt, ziehen sie den Deltamuskel
    // anteilig dorthin zurück: aus dem Oberarm wird ein Spieß, der oben links
    // aus dem Bild läuft.
    //
    // Sie werden daher starr an den Oberarm geheftet. In der Ruhelage stehen
    // sie damit genau dort, wo sie standen — die Haut ist unverändert —, und
    // danach wandern sie mit dem Oberarm mit. Für ein Viewmodel ist das die
    // richtige Wahl: die Schulter wird nie gebeugt, der Oberarm dreht sich als
    // Ganzes.
    const mit = [];
    if (netz && netz.skeleton) {
      const si = netz.geometry.getAttribute('skinIndex');
      const sw = netz.geometry.getAttribute('skinWeight');
      const traegt = new Set();
      if (si && sw) {
        for (let i = 0; i < si.count; i++) {
          for (let k = 0; k < 4; k++) {
            if (sw.getComponent(i, k) > 0) traegt.add(si.getComponent(i, k));
          }
        }
      }
      for (const j of traegt) {
        const b = netz.skeleton.bones[j];
        if (!b || b === arm || istNachkomme(arm, b)) continue;
        mit.push({ b, rel: new THREE.Matrix4() });
      }
    }
    // Die Ruhelage festhalten, BEVOR der Arm umgehängt wird: danach ist
    // arm.matrixWorld eine andere.
    this.root.updateMatrixWorld(true);
    _mi.copy(arm.matrixWorld).invert();
    for (const e of mit) e.rel.multiplyMatrices(_mi, e.b.matrixWorld);

    // Der Arm hängt im Modell unter Schulter, Brust, Wirbelsäule und Hüfte: das
    // ganze Körperskelett ist noch in der Datei, nur ohne Eckpunkte. Für die IK
    // muss der Oberarm unmittelbar an der Arm-Wurzel sitzen, sonst läge
    // `shoulder` im System des Schulterknochens statt im Raum der Waffe.
    this.root.add(arm);
    // Reihenfolge: erst der Arm an die Wurzel, dann die Mitläufer an den Arm.
    // Andersherum wäre der Arm gleichzeitig Kind und Elter der Schulter.
    for (const e of mit) {
      arm.add(e.b);
      e.rel.decompose(e.b.position, e.b.quaternion, e.b.scale);
    }
    this.root.updateMatrixWorld(true);

    // Knochen auf die bewährten Längen bringen — gemessen durch die echte Kette,
    // weil die Knochen kleine eigene Maßstäbe tragen — und den Versatz dabei auf
    // reines +Y schnappen; er war schon 0.999 davon. Danach trifft die
    // Vorwärtskinematik den IK-Ellbogen genau, statt ihn um Zehntelmillimeter zu
    // verfehlen.
    const dOber = fore.getWorldPosition(_p).distanceTo(arm.getWorldPosition(_q));
    fore.position.set(0, fore.position.length() * (this.l1 / dOber), 0);
    this.root.updateMatrixWorld(true);
    const dUnter = hand.getWorldPosition(_p).distanceTo(fore.getWorldPosition(_q));
    hand.position.set(0, hand.position.length() * (this.l2 / dUnter), 0);
    this.root.updateMatrixWorld(true);
    // Die Hand wird nicht mitgestreckt, sondern getrennt auf die Spanne gebracht,
    // für die alle Griffe in weapons.json gelöst sind.
    const mitte = hol('HandMiddle4');
    let spanne = 0;
    if (mitte) {
      spanne = mitte.getWorldPosition(_p).distanceTo(hand.getWorldPosition(_q));
      hand.scale.multiplyScalar((HAND_SPANNE / spanne) * this.scale);
    }

    this.knochen = { arm, fore, hand };
    this.root.updateMatrixWorld(true);

    // Handfläche in Weltrichtung, aus der Ruhelage — Bezug für alle Beugeachsen.
    hand.getWorldQuaternion(_qA);
    this._flaecheWelt
      .fromArray(SEITE[String(this.side)].flaeche)
      .applyQuaternion(_qA)
      .normalize();
    // Rollbezug für Unter- und Oberarm: der Handrücken, in deren Ruhesystem.
    // Damit folgt der Unterarm der Hand und der Ärmel verdreht sich nicht.
    _d.copy(this._flaecheWelt).multiplyScalar(-1);
    fore.getWorldQuaternion(_qA);
    this._refFore.copy(_d).applyQuaternion(_qA.invert()).normalize();
    arm.getWorldQuaternion(_qA);
    this._refUpper.copy(_d).applyQuaternion(_qA.invert()).normalize();

    // Finger: je Glied Ruhedrehung und Beugeachse. Die Ruhedrehung bleibt
    // erhalten (sie trägt das Spreizen der Finger), die Beugung kommt als
    // zusätzliche Drehung dahinter.
    this.finger = FINGER.map((nm) => {
      const g = [];
      for (let j = 1; j <= 3; j++) {
        const b = hol('Hand' + nm + j);
        if (!b) continue;
        g.push({ b, ruhe: b.quaternion.clone(), achse: beugeAchse(new THREE.Vector3(), b, this._flaecheWelt) });
      }
      const spitze = hol('Hand' + nm + '4');
      return { glieder: g, spitze: spitze ?? (g.length ? g[g.length - 1].b : null) };
    });

    // Daumen: beugen wie die Finger, dazu ein Anlegen an den Zeigefinger. Die
    // Richtung "zum Zeigefinger" wird gemessen, damit das Vorzeichen nicht von
    // der Seite abhängt.
    const zeig = hol('HandIndex1');
    const dsp = hol('HandThumb4');
    this.daumen = [];
    for (let j = 1; j <= 3; j++) {
      const b = hol('HandThumb' + j);
      if (!b) continue;
      const e = { b, ruhe: b.quaternion.clone(), achse: beugeAchse(new THREE.Vector3(), b, this._flaecheWelt) };
      if (j === 1 && zeig && dsp) {
        _d.copy(zeig.getWorldPosition(_p)).sub(dsp.getWorldPosition(_q)).normalize();
        b.getWorldQuaternion(_qA);
        _r.copy(_d).applyQuaternion(_qA.invert());
        e.anlegen = new THREE.Vector3().crossVectors(_Y, _r).normalize();
      }
      this.daumen.push(e);
    }

    this.bereit = true;

    // Selbstprüfung. Genau diese vier Zahlen waren beim ersten Einbau falsch
    // — kein Fingerknochen gefunden, keine Hand skaliert, kein Mitläufer
    // geheftet — und niemand hat es gemerkt, weil sie nirgends auftauchten.
    // Jetzt stehen sie im Bericht von pruef/hand3d.html und schlagen hier an.
    this.diagnose = {
      mitlaeufer: mit.map((e) => e.b.name),
      fingerGlieder: this.finger.reduce((s, f) => s + f.glieder.length, 0),
      fingerSpitzen: this.finger.filter((f) => f.spitze).length,
      daumenGlieder: this.daumen.length,
      handSpanneMm: Math.round(spanne * 1000),
    };
    if (this.diagnose.fingerGlieder < 12 || this.diagnose.daumenGlieder < 3
        || this.diagnose.fingerSpitzen < 4 || !spanne) {
      // Halb gebeugte Finger sind schlimmer als gebaute Hände: raus hier.
      throw new Error('Skelett unvollständig: ' + JSON.stringify(this.diagnose));
    }

    // Waffen, die vor dem Modell fertig gebaut waren, bekommen ihren Griff
    // jetzt nachträglich gelöst. Nur das Kontakt-AO auf der Waffe fehlt denen
    // — das wird in viewmodel.js einmalig beim Bauen gemalt und lässt sich von
    // hier aus nicht nachholen.
    const offen = this._offen;
    this._offen = [];
    const haltung = this.pose;
    for (const o of offen) {
      this.pose = o.grund;
      this.fitToCylinder(o.pos, o.quat, o.achse, o.richtung, o.radius, o.opts);
    }
    this.pose = haltung;

    this.setPose(this.pose);
    if (this.trigger) this.setTrigger(this.trigger);
  }

  /**
   * Das Modell steht nicht zur Verfügung: die gebauten Hände aus hands.js
   * übernehmen.
   *
   * Vorher gab es in diesem Fall GAR KEINE Hände. Der Fehler landete in einem
   * console.warn, das auf dem Handy niemand sieht, und `root` blieb leer —
   * zweimal „immer noch keine Hände“ sind genau daraus entstanden. Lieber die
   * bewährten gebauten Hände als keine, und die Meldung gehört auf den Schirm.
   */
  _ausweichen(grund) {
    if (this._ersatz) return this;
    const text = String(grund && grund.message ? grund.message : grund);
    console.error('[arme] ' + URL_ARM[String(this.side)] + ' fällt aus — gebaute Hände: ' + text, grund);
    // __ROD__ entsteht erst am Ende von main.js; der Arm kann vorher ausfallen.
    // Darum einmal sofort und einmal später versuchen, aber nur einmal zeigen.
    let gezeigt = false;
    const melde = () => {
      if (gezeigt) return;
      try {
        const t = window.__ROD__ && window.__ROD__.toast;
        if (t) { t('Hände: Modell fällt aus, gebaute Hände — ' + text, 'leave'); gezeigt = true; }
      } catch { /* ohne Spiel-HUD eben nur die Konsole */ }
    };
    melde();
    if (!gezeigt) setTimeout(melde, 5000);

    // halbfertigen Modellkram wegräumen, den Platzhalter `hand` behalten
    for (const k of [...this.root.children]) if (k !== this.hand) this.root.remove(k);
    this.bereit = false;
    this.knochen = null;
    this.finger = [];
    this.daumen = [];
    this.diagnose = { ausweichen: true, grund: text, fingerGlieder: 0, daumenGlieder: 0,
                      fingerSpitzen: 0, handSpanneMm: 0, mitlaeufer: [] };

    const e = new Arm(this.side, this._mats, this._opts);
    // Dieselbe Vector3-Instanz: viewmodel.js schreibt jedes Bild in
    // `armR.shoulder`, und das muss beim Ersatz ankommen.
    e.shoulder = this.shoulder;
    e.root.name = this.root.name + '-gebaut';
    this.root.add(e.root);
    this._ersatz = e;

    if (this._bake) e.bakeSurfaceMasks(...this._bake);
    // Griffe, die auf das Modell gewartet haben, jetzt auf der gebauten Hand
    // lösen. Das Kontakt-AO auf dem Handschuh fehlt diesen Waffen — es wird in
    // viewmodel.js einmal beim Bauen gemalt und ist von hier nicht nachholbar.
    const offen = this._offen;
    this._offen = [];
    for (const o of offen) {
      e.setPose(o.grund);
      e.fitToCylinder(o.pos, o.quat, o.achse, o.richtung, o.radius, o.opts);
    }
    e.setPose(this.pose);
    if (this.trigger) e.setTrigger(this.trigger);
    return this;
  }

  /* --- Haltungen ---------------------------------------------------------- */

  /** Beugewinkel einer Haltung, in der Form { finger: [[a,b,c] x4], daumen: [a,b,c,anlegen] }. */
  _winkel(name) {
    const eigen = this.poses[name];
    if (eigen) return eigen;
    const P = HAND_POSES[name] ?? HAND_POSES.wrap;
    return { finger: P.fingers, daumen: DAUMEN[name] ?? DAUMEN.wrap };
  }

  _stelle(w) {
    for (let i = 0; i < this.finger.length; i++) {
      const f = this.finger[i];
      const c = w.finger[i] ?? w.finger[w.finger.length - 1];
      for (let j = 0; j < f.glieder.length; j++) {
        const g = f.glieder[j];
        g.b.quaternion.copy(g.ruhe).multiply(_qA.setFromAxisAngle(g.achse, c[j] ?? 0));
      }
    }
    for (let j = 0; j < this.daumen.length; j++) {
      const e = this.daumen[j];
      e.b.quaternion.copy(e.ruhe).multiply(_qA.setFromAxisAngle(e.achse, w.daumen[j] ?? 0));
      if (e.anlegen) e.b.quaternion.multiply(_qB.setFromAxisAngle(e.anlegen, w.daumen[3] ?? 0));
    }
  }

  setPose(name) {
    this.pose = name;
    if (this._ersatz) { this._ersatz.setPose(name); return this; }
    if (!this.bereit) return this;
    this._stelle(this._winkel(name));
    if (this.trigger) this.setTrigger(this.trigger);
    return this;
  }

  /**
   * Zeigefinger am Abzug. Dieselben Zahlen wie in hands.js, nur positiv: dort
   * beugt -rotation.x zur Fläche, hier ein positiver Winkel um die gemessene
   * Beugeachse.
   */
  setTrigger(t) {
    this.trigger = t;
    if (this._ersatz) { this._ersatz.setTrigger(t); return this; }
    if (!this.bereit || !this.finger.length) return this;
    const c = [0.55 + t * 0.3, 0.72 + t * 0.42, 0.34 + t * 0.3];
    const f = this.finger[0];
    for (let j = 0; j < f.glieder.length; j++) {
      const g = f.glieder[j];
      g.b.quaternion.copy(g.ruhe).multiply(_qA.setFromAxisAngle(g.achse, c[j] ?? 0));
    }
    return this;
  }

  /* --- IK ---------------------------------------------------------------- */

  /**
   * Hand auf Ziel, Ellbogen hinterher. Rechnung Zeile für Zeile aus Arm.solve()
   * in hands.js übernommen — gleiche Längen, gleicher Pol, gleiche Klemmung —
   * nur dass die Lösung hier auf Knochen geschrieben wird, die nach +Y zeigen,
   * statt auf zwei Hülsen, die nach -Z zeigen.
   */
  solve(targetPos, targetQuat) {
    this.hand.position.copy(targetPos);
    this.hand.quaternion.copy(targetQuat);
    if (this._ersatz) { this._ersatz.solve(targetPos, targetQuat); return this; }
    if (!this.bereit) return this;

    _t.copy(targetPos).sub(this.shoulder);
    let d = _t.length();
    const maxD = (this.l1 + this.l2) * 0.995;
    const minD = Math.abs(this.l1 - this.l2) * 1.05 + 1e-4;
    if (d > maxD) {
      _t.multiplyScalar(maxD / d);
      d = maxD;
    } else if (d < minD) {
      if (d < 1e-5) _t.set(0, 0, -minD);
      else _t.multiplyScalar(minD / d);
      d = minD;
    }
    _dir.copy(_t).divideScalar(d);

    const a = (this.l1 * this.l1 - this.l2 * this.l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, this.l1 * this.l1 - a * a));
    _pole.copy(this.pole);
    _perp.copy(_pole).addScaledVector(_dir, -_pole.dot(_dir));
    if (_perp.lengthSq() < 1e-8) {
      _perp.set(this.side, -1, 0);
      _perp.addScaledVector(_dir, -_perp.dot(_dir));
    }
    _perp.normalize();
    _elbow.copy(this.shoulder).addScaledVector(_dir, a).addScaledVector(_perp, h);

    const { arm, fore, hand } = this.knochen;
    // Oberarm: Schulter -> Ellbogen. Gerollt wird zur Pol-Seite, damit der
    // Ellbogen nach außen zeigt.
    arm.position.copy(this.shoulder);
    _qArm.copy(arm.quaternion);
    _hp.copy(_elbow).sub(this.shoulder);
    if (_hp.lengthSq() > 1e-12) legeAuf(_qArm, _hp, _perp, this._refUpper);
    arm.quaternion.copy(_qArm);

    // Unterarm: Ellbogen -> Handgelenk, gerollt mit dem Handrücken, damit sich
    // der Ärmel nicht gegen die Hand verdreht.
    _qFore.copy(_qArm).multiply(fore.quaternion);
    _up.set(0, 1, 0).applyQuaternion(targetQuat);
    _hp.copy(targetPos).sub(_elbow);
    if (_hp.lengthSq() > 1e-12) legeAuf(_qFore, _hp, _up, this._refFore);
    _qInv.copy(_qArm).invert();
    fore.quaternion.copy(_qInv).multiply(_qFore);

    // Hand: Zieldrehung mal der festen Korrektur Modell -> Zielsystem.
    _qB.copy(targetQuat).multiply(this._korr);
    _qInv.copy(_qFore).invert();
    hand.quaternion.copy(_qInv).multiply(_qB);
    return this;
  }

  /* --- Griff auf dem Handschutz ------------------------------------------ */

  /**
   * Fingerspitzen auf einen Zylinder legen und die Berührpunkte zurückgeben.
   *
   * Gleiche Idee wie in hands.js: nicht rechnen, sondern durch die echte
   * Matrizenkette messen. Hier wird je Finger EIN Faktor über alle drei Glieder
   * gesucht (die gelösten clamp-Verhältnisse MCP ~0.6 / PIP ~1.2 / DIP ~0.8
   * bleiben also erhalten), bis der Fingerkuppen-Mittelpunkt einen Fingerradius
   * über der Oberfläche steht.
   *
   * Lädt das Modell noch, ist nichts zu messen: dann bleibt die Haltung die
   * gelöste clamp aus HAND_POSES, und die Waffe bekommt kein Kontakt-AO. Das
   * trifft nur Waffen, die vor dem Modell fertig gebaut sind.
   */
  fitToCylinder(handPos, handQuat, axisPoint, axisDir, radius, opts = {}) {
    if (this._ersatz) {
      return this._ersatz.fitToCylinder(handPos, handQuat, axisPoint, axisDir, radius, opts);
    }
    const clearance = opts.clearance ?? 0.001;
    const poseName = opts.poseName ?? this.pose;
    const basis = this._winkel(this.pose);
    if (!this.bereit) {
      this.poses[poseName] = basis;
      this._offen.push({
        pos: handPos.clone(),
        quat: handQuat.clone(),
        achse: Array.from(axisPoint),
        richtung: Array.from(axisDir),
        radius,
        opts: { ...opts },
        grund: this.pose,
      });
      return [];
    }
    this.solve(handPos, handQuat);
    const achse = new THREE.Vector3().fromArray(axisDir).normalize();
    const punkt = new THREE.Vector3().fromArray(axisPoint);
    const ziel = radius + R_FINGER;
    this.root.updateMatrixWorld(true);
    _mi.copy(this.root.matrixWorld).invert();

    const abstand = (i, f) => {
      const g = this.finger[i].glieder;
      for (let j = 0; j < g.length; j++) {
        g[j].b.quaternion.copy(g[j].ruhe)
          .multiply(_qA.setFromAxisAngle(g[j].achse, (basis.finger[i][j] ?? 0) * f));
      }
      this.root.updateMatrixWorld(true);
      const s = this.finger[i].spitze;
      if (!s) return null;
      _p.copy(s.getWorldPosition(_q)).applyMatrix4(_mi).sub(punkt);
      _p.addScaledVector(achse, -_p.dot(achse));
      return _p.length();
    };

    const fertig = [];
    const kontakte = [];
    for (let i = 0; i < this.finger.length; i++) {
      let lo = 0.5;
      let hi = 2.0;
      const dlo = abstand(i, lo);
      if (dlo === null) {
        fertig.push(basis.finger[i]);
        continue;
      }
      // Mehr Beugung heißt näher an die Achse, der Abstand fällt also mit f.
      if (abstand(i, hi) > ziel) {
        lo = hi;                       // reicht selbst voll gebeugt nicht heran
      } else if (dlo < ziel) {
        hi = lo;                       // steht schon in der Oberfläche
      } else {
        for (let k = 0; k < 22; k++) {
          const m = (lo + hi) / 2;
          if (abstand(i, m) > ziel) lo = m;
          else hi = m;
          if (hi - lo < 1e-4) break;
        }
      }
      const f = (lo + hi) / 2;
      fertig.push(basis.finger[i].map((v) => v * f));
      const dd = abstand(i, f);
      if (dd !== null && Math.abs(dd - ziel) <= clearance + 0.0015) {
        // Berührpunkt auf der Zylinderoberfläche, im Raum der Arm-Wurzel
        _p.copy(this.finger[i].spitze.getWorldPosition(_q)).applyMatrix4(_mi).sub(punkt);
        const laengs = _p.dot(achse);
        _p.addScaledVector(achse, -laengs);
        _p.setLength(radius);
        kontakte.push(new THREE.Vector3().copy(punkt).addScaledVector(achse, laengs).add(_p));
      }
    }
    this.poses[poseName] = { finger: fertig, daumen: basis.daumen };
    this.setPose(poseName);
    return kontakte;
  }

  /* --- Masken: gibt es beim Modell nicht -------------------------------- */

  /**
   * Die gebauten Hände malen Abnutzung, Schmutz und AO in vColor und lesen das
   * im Shader der Materialbibliothek wieder aus. Das Modell bringt sein eigenes
   * Material mit und hat kein solches Attribut, also bleibt beides leer — und
   * zwar als Methode, damit viewmodel.js keine Sonderfälle braucht.
   */
  bakeSurfaceMasks(...a) {
    // Gemerkt, damit die gebauten Hände ihre Masken auch dann bekommen, wenn
    // der Rückfall erst nach dem Bauen des Viewmodels eintritt.
    this._bake = a;
    if (this._ersatz) this._ersatz.bakeSurfaceMasks(...a);
    return this;
  }

  bakeContactAO(...a) {
    if (this._ersatz) this._ersatz.bakeContactAO(...a);
    return this;
  }

  dispose() {
    this._ersatz?.dispose();
    this._ersatz = null;
    this.root.parent?.remove(this.root);
    // Geometrie und Texturen gehören dem geladenen GLTF und werden von beiden
    // Klonen geteilt; sie werden hier bewusst nicht freigegeben.
    return this;
  }
}
