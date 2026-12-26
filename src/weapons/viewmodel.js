import * as THREE from 'three';
import { Arm, HAND_POSES } from './hands.js?v=17';
import { ArmModell } from './hands-modell.js?v=18';
import { buildClips, makeSampleResult, magGriff } from './clips.js?v=9';
import { triCount, mergeAll } from './geometry.js';
import {
  Spring,
  Spring3,
  Noise1,
  clamp,
  clamp01,
  lerp,
  damp,
  smootherstep,
  wrapPi,
  TAU,
} from './mathx.js';

/**
 * Welche Arme? Die gebauten aus hands.js (hands.js) oder das Meshy-Modell mit
 * echten Fingern (hands-modell.js). Beide haben dieselbe Schnittstelle.
 *
 * VORGABE SIND DIE GEBAUTEN. Das Modell war drei Runden lang eingeschaltet und
 * im Spiel kein einziges Mal zu sehen — erst ohne Finger, dann gar nicht. Was
 * nicht nachweislich funktioniert, gehört nicht in die Vorgabe. Das Modell wird
 * mit `?arme=modell` in der Adresszeile dazugeschaltet und sagt dann über einen
 * Hinweis im Spiel an, was es geworden ist. Einzeln prüfen: pruef/armtest.html.
 * Dem Modell fehlt ausserdem noch die Farbtextur — MESHY-BESTELLUNG.md, 1.
 */
function armeAusModell() {
  try {
    return new URLSearchParams(location.search).get('arme') === 'modell';
  } catch {
    return false;
  }
}
const ARME_AUS_MODELL = armeAusModell();

/**
 * Ellbogen-Pole im Raum der Kamera (siehe _solveHands). Ermittelt aus den bisherigen Polen
 * im Waffenraum, rechts (0.46, -0.86, 0.22) und links (-0.7, -0.7, 0.15), gedreht mit der
 * Gewehr-Hueftlage hipRot [0.17, 0.07, -0.1]: so stehen die Ellbogen an jedem Gewehr genau
 * wie zuvor, folgen aber nicht mehr jeder Drehung der Waffe.
 */
const POL_R = new THREE.Vector3(0.3864, -0.9215, 0.0381).normalize();
const POL_L = new THREE.Vector3(-0.7531, -0.6512, 0.0942).normalize();
// Flying Much, 06.12.2026: Einhandwaffen (Pistole, Revolver, kleiner Blaster). In Svens Vorlage
// (pruef/vorlage_pistole.png) kommt der Unterarm schräg von unten rechts, etwa 45 Grad. Mit POL_R
// stand der Ellbogen fast senkrecht unter der Hand und der Arm kam gerade von unten.
const POL_R_EINHAND = new THREE.Vector3(0.8, -0.6, 0.05).normalize();
// Flying Much, 06.12.2026: Svens Wunsch - an Einhandwaffen nur Hand und Waffe, kein Arm.
// Oberarm und Unterarm werden ausgeblendet, der Handschuh bleibt mit halb so langer Stulpe
// (Arm.setArmSichtbar in hands.js). false = Arm wieder sichtbar.
const EINHAND_OHNE_ARM = false;   // seit 26.12.2026 mit Aermel (weapons/anzug.js), vorher lose Hand
// Flying Much, 06.12.2026: Svens nächster Versuch - an Einhandwaffen auch keine Hände, nur die
// Waffe (auch beim Nachladen nicht). Gelöst werden die Arme weiter, damit sie beim Umschalten
// richtig stehen. false = Hände wieder sichtbar (dann ohne Arm, siehe EINHAND_OHNE_ARM).
const EINHAND_OHNE_HAENDE = false;
// Flying Much, 06.12.2026: an Einhandwaffen hält die Hand den Griff als Faust (HAND_POSES.faust
// in hands.js). false = bisherige Griffhaltung mit abstehenden Fingerkuppen.
const EINHAND_FAUST = true;
const ArmKlasse = ARME_AUS_MODELL ? ArmModell : Arm;

/**
 * THE VIEWMODEL RIG.
 *
 * Everything the player looks at for the whole game happens in this file. It is
 * a stack of *additive procedural layers* over one base pose — no baked clips
 * for anything continuous:
 *
 *   base      hip / ADS / sprint / low-ready pose blend
 *   sway      layered incommensurate noise, so idle never visibly loops
 *   bob       stride-driven figure-eight, scaled by speed and stance
 *   lag       the gun TRAILS camera rotation on a spring, overshoots, settles.
 *             This is the single detail that makes a viewmodel feel real.
 *   recoil    per-shot rotational + positional impulse, spring-damper return
 *   clip      keyframed reload / inspect / draw additive offset
 *
 * ADS alignment is computed, not authored: the rig solves for the translation
 * that puts the weapon's sight node exactly on the camera axis at the right eye
 * relief, so the optic is pixel-centred at full ADS whatever the weapon.
 *
 * The scene graph:
 *   viewScene
 *     anchor          <- copies the world camera transform every frame, so the
 *                        gun is lit and shadowed as if it were in the world
 *       rig           <- the animation stack writes here
 *         weapon      <- body meshes + moving-part groups
 *         armL/armR   <- two-bone IK, hands welded to the weapon's grips
 *       reticle       <- collimated dot, placed on the optical axis in camera
 *                        space so it behaves like real glass
 */

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _sitzP = new THREE.Vector3();        // Sitz der Batterie, wenn sie im Vorderteil mitklappt
const _sitzQ = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'XYZ');
const _m = new THREE.Matrix4();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

/* ------------------------------------------------------------------------ *
 * WIE GROSS DIE WAFFE IM BILD IST
 *
 * Die Welt wird mit 75 Grad senkrecht gezeichnet (main.js), das Waffenbild mit
 * VM_FOV. Die Waffe erscheint dadurch um tan(75/2)/tan(VM_FOV/2) groesser, als
 * sie in der Welt waere. Das ist in Shootern Absicht - die Waffe soll Gewicht
 * haben - aber es ist genau die Zahl, an der "die Waffe ist zu gross" haengt.
 * Groesser machen heisst: Waffe kleiner.
 *
 *   VM_FOV  60 -> 1,33x   64 -> 1,25x   68 -> 1,14x   72 -> 1,05x   75 -> 1,00x
 *
 * Die Hueftlage in defs.js ist fuer 60 Grad durchgerechnet (Muendung im Bild,
 * Kolben ausserhalb). Wer die Zahl aendert, aendert nur den Abbildungsmasstab:
 * alles rutscht zur Bildmitte und der Bildrand wandert nach aussen. Teile, die
 * knapp ausserhalb des Bildes lagen, koennen dadurch hereinkommen - beim
 * Armbrust-Kolben sind es nur 4 mm Luft, ab etwa 70 Grad steht er im Bild.
 * ------------------------------------------------------------------------ */
const VM_FOV = 60;

/**
 * Hochformat (Handy hochkant). Three.js haelt den senkrechten Winkel fest, zur
 * Seite sah man hochkant nur noch einen Streifen; main.js oeffnet darum fuer die
 * WELT den senkrechten Winkel auf (portraitFov). Fuer das Waffenbild fehlte das:
 * die Welt ging auf 97 Grad auf, die Waffe blieb bei 60 - und wurde damit auf dem
 * Handy 1,95-mal so gross gezeichnet wie der Rest des Bildes statt 1,33-mal.
 * Dieselbe Rechnung hier haelt das Verhaeltnis in jedem Bildformat gleich.
 */
function hochformatFov(fov, aspect) {
  if (!(aspect < 1)) return fov;
  const t = Math.tan(THREE.MathUtils.degToRad(fov / 2)) / Math.sqrt(aspect);
  return Math.min(110, THREE.MathUtils.radToDeg(2 * Math.atan(t)));
}

/**
 * Re-shape the curvature vertex masks baked by `materials.bakeMasks`.
 *
 * bakeMasks writes a LINEAR convexity ramp into vColor.rgb (wear / grime / AO).
 * On architecture that is right — a wall has interior vertices for the ramp to
 * fall off against. On chamfered hard-surface geometry there are none, so the
 * ramp runs from the chamfer to the middle of the panel and the whole face
 * reads as worn metal. Raising the exponent collapses that ramp back onto the
 * chamfer's own vertices, which is the outer 1-2 mm of the edge — the only place
 * a rifle actually polishes through.
 *
 * @param {THREE.BufferGeometry} geo   must already carry a `color` attribute
 */
function shapeMasks(geo, o) {
  const col = geo.getAttribute('color');
  if (!col) return geo;
  const a = col.array;
  const amp = [o.wearAmp ?? 1, o.grimeAmp ?? 1, o.aoAmp ?? 1];
  const exp = [o.wearExp ?? 1, o.grimeExp ?? 1, o.aoExp ?? 1];
  for (let i = 0; i < a.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = a[i + k];
      a[i + k] = v <= 0 ? 0 : amp[k] * Math.pow(v > 1 ? 1 : v, exp[k]);
    }
  }
  col.needsUpdate = true;
  return geo;
}

/** Right-handed hand basis from a finger direction and a back-of-hand direction. */
function handBasis(out, finger, back) {
  _v.set(-finger[0], -finger[1], -finger[2]).normalize(); // hand +Z
  _v2.set(back[0], back[1], back[2]);
  _v2.addScaledVector(_v, -_v2.dot(_v));
  if (_v2.lengthSq() < 1e-8) _v2.set(0, 1, 0).addScaledVector(_v, -_v.y);
  _v2.normalize(); // hand +Y
  _v3.crossVectors(_v2, _v).normalize(); // hand +X
  _m.makeBasis(_v3, _v2, _v);
  return out.setFromRotationMatrix(_m);
}

export class Viewmodel {
  constructor(ctx, mats) {
    this.ctx = ctx;
    this.mats = mats;
    this.rng = ctx.rng.fork();

    this.anchor = new THREE.Object3D();
    this.anchor.name = 'rod-viewmodel-anchor';
    this.rig = new THREE.Object3D();
    this.rig.name = 'rod-viewmodel-rig';
    this.anchor.add(this.rig);
    ctx.viewScene.add(this.anchor);

    // ---- arms -------------------------------------------------------------
    const handMats = {
      glove: mats.get('glove'),
      pad: mats.get('glove_pad'),
      seam: mats.get('glove_seam'),
      sleeve: mats.get('sleeve'),
      // Sven, 14.12.2026: Aussehen des Soldaten auf dem Besen. Unterarm als Schiene aus seinem
      // Bild, Sandplatten auf Handruecken und Fingern (hands.js, buildSchiene, materials.platte).
      schiene: mats.get('schiene'),
      platte: mats.get('platte'),
      // Fingerlose Handschuhe: nackte Kuppen. Siehe hands.js, buildFinger.
      skin: mats.get('skin'),
      // Nackter Unterarm zwischen Handschuh und Ärmel, wie in Svens Vorlagen (06.12.2026).
      // 09.12.2026 aus: die rechte Handschuh-Hand trägt jetzt eine Jacke bis zum Handgelenk, die
      // gebauten Arme ziehen gleich (Sven: "bekommst du die andere Hand angepasst"). Ohne haut
      // baut hands.js den Unterarm als Ärmel mit Falten und Saum. mats.get('haut') = wieder an.
      haut: null,
    };
    // Shoulder joints in CAMERA space: ~200 mm lateral, ~210 mm below the eye
    // and only just behind it.
    //
    // Two constraints fight here. Too far BACK and a 570 mm arm cannot reach the
    // handguard, so the two-bone solve clamps and the elbow locks dead straight
    // — the "broomstick arm". Too far FORWARD (a properly bladed stance) and the
    // upper arm itself lands inside the near frustum, so a 100 mm-wide sleeve
    // fills half the screen. The support hand is therefore placed on the REAR of
    // the handguard instead, which buys the reach without moving the joint into
    // shot.
    // 05.12.2026, zweite Runde: wieder 1.5. Mit 1.0 lag der Ärmelrand enger als die
    // Handschuhstulpe, und die Bündchen standen als Krallen um das Handgelenk. In Svens
    // Vorlage (pruef/vorlage_gewehr.png) sind beide Unterarme kräftig und kommen breit
    // von unten links und unten rechts ins Bild.
    // Beide Ärmel gleich breit, damit sie nach demselben Kleidungsstück aussehen. Der
    // Faktor war 1.6 und füllte das untere Bilddrittel: in Svens Aufnahme vom 05.12.2026
    // nimmt der Unterarm rund 17 % der Bildbreite ein, in der Vorlage sind es etwa 9 %.
    // Der linke Ellbogen sitzt tiefer und weiter außen, dadurch kommt der Unterarm schräg von unten
    // links ins Bild statt quer hindurch. Die Griffhaltung dazu steht in rifle.js unter gripL.
    this.armR = new ArmKlasse(1, handMats, {
      scale: 1,
      shoulderX: 0.205,
      shoulderY: -0.2,
      shoulderZ: 0.06,
      pose: 'grip',
      sleeveScale: 1.5,
      // 06.12.2026: glattes Leder ohne Knöchelhöcker (hands.js, buildGlove opts.glatt). Von
      // hinten an der Pistole sahen die Knöchel am rechten Rand aus wie eine zweite Hand.
      glatterHandschuh: true,
    });
    // The shoulders stay BEHIND the eye. Blading the support shoulder forward to
    // reach the handguard was tried and measured: at z=-0.075 the 89 mm forearm
    // sleeve crosses the frame diagonally and hides the barrel and the muzzle,
    // which is precisely the failure the note above warns about. The reach is
    // bought by cheating the bones 10% long instead — see hands.js L_UPPER.
    this.armL = new ArmKlasse(-1, handMats, {
      scale: 0.97,
      shoulderX: 0.2,
      shoulderY: -0.22,
      shoulderZ: 0.02,
      pose: 'clamp',
      sleeveScale: 1.5,
      pole: [-0.7, -0.7, 0.15],
    });
    this.rig.add(this.armR.root);
    this.rig.add(this.armL.root);
    // Wer das Modell dazuschaltet, bekommt auch gesagt, was daraus geworden ist.
    // Ohne das muss man raten, und genau daran sind drei Runden draufgegangen.
    if (ARME_AUS_MODELL) {
      setTimeout(() => {
        const d = this.armR.diagnose;
        const text = !d ? 'Modell lädt noch oder hängt'
          : d.ausweichen ? 'gebaut — Modell fiel aus: ' + d.grund
          : 'Modell, Finger ' + d.fingerGlieder + '/12, Spanne ' + d.handSpanneMm + ' mm';
        try { window.__ROD__?.toast?.('Hände: ' + text, 'leave'); } catch { /* kein HUD */ }
        console.info('[arme] ' + text, d);
      }, 4000);
    }
    /**
     * The arms get the SAME curvature-mask treatment the weapon does. Without
     * this every wear/grime/AO number in `sleeve`, `glove`, `glove_pad` and
     * `glove_seam` is dead code — see Arm.bakeSurfaceMasks. It has to happen
     * before `_fitSupportHand` runs, because that adds contact AO into the same
     * attribute with Math.max and would otherwise be overwritten.
     */
    const bakeArms = this.mats.lib?.bakeMasks?.bind(this.mats.lib) ?? null;
    if (bakeArms) {
      this.armR.bakeSurfaceMasks(bakeArms, shapeMasks, this.rng);
      this.armL.bakeSurfaceMasks(bakeArms, shapeMasks, this.rng);
    }
    // Body-fixed shoulders, expressed in camera space and re-based into rig
    // space every frame so the elbows do not swing when the gun moves.
    this.shoulderR = new THREE.Vector3(0.205, -0.2, 0.06);
    this.shoulderL = new THREE.Vector3(-0.2, -0.22, 0.02);

    // ---- reticle ----------------------------------------------------------
    this.reticle = new THREE.Object3D();
    this.reticle.name = 'rod-reticle';
    this.anchor.add(this.reticle);
    /**
     * A 2 MOA dot with a soft halo, a dark keyline and a 12-segment outer ring.
     *
     * All four are authored at UNIT radius and scaled together by the dot's
     * angular size in `_updateReticle`, so the whole reticle is one shape that
     * grows and shrinks as a unit — proportions can never drift.
     *
     *   core     the emitter. 0xff1a08 at intensity 1.35, and the intensity is
     *            measured — twice, because the first analysis was wrong.
     *
     *            The old note here reasoned about how much GREEN the emitter adds
     *            and concluded 3.2 was safe. It is not, and the reason is the tone
     *            curve, not the additive maths: the frame is graded with AgX (see
     *            render/composite.js), and AgX's whole signature is that it
     *            DESATURATES as it approaches display white. A pixel whose red
     *            channel is 3.2 over a mid-grey background comes out of the curve
     *            at rgb(255,248,239) whatever its green and blue were — measured on
     *            ads.png, a white dot, exactly what the previous note said it had
     *            fixed. There is no colour available up there.
     *            0.95 keeps the core on the near-linear part of the curve, where a
     *            saturated red stays a saturated red, and the halo + ring below are
     *            what carry the "it is an emitter" read instead of raw radiance.
     *   halo     1.6x the core radius, ~6% alpha. This is the bloom seed and the
     *            reason the dot looks like it is BEHIND glass. It has to stay
     *            tight; the old 0.0095 rad / 0.34 alpha halo was 23 px across and
     *            was what actually read on screen — a soft salmon blob.
     *   rim      a NORMALLY blended dark keyline. Additive blending cannot draw
     *            anything darker than what is behind it, so without a separate
     *            ring the dot dissolves the moment it crosses a blown-out sky.
     *   ring     12 arc segments at 3.2x the dot radius, 35% of its radiance.
     *            A bare dot at 8 px is indistinguishable from a dead subpixel;
     *            the segmented ring is what makes it read as an EMITTER, and it
     *            is the standard 65 MOA circle-dot every modern sight ships.
     */
    const core = new THREE.CircleGeometry(1, 32);
    const halo = new THREE.CircleGeometry(1.6, 32);
    const rim = new THREE.RingGeometry(1, 1.42, 32, 1);
    const RING_SEGS = 12;
    const ringArcs = [];
    for (let i = 0; i < RING_SEGS; i++) {
      const a0 = (i / RING_SEGS) * TAU;
      ringArcs.push(new THREE.RingGeometry(2.98, 3.42, 4, 1, a0, (TAU / RING_SEGS) * 0.56));
    }
    const ring = mergeAll(ringArcs);
    this._reticleGeo = [core, halo, rim, ring];
    this.dotCore = new THREE.Mesh(core, mats.reticle(0xff1206, 0.95));
    this.dotHalo = new THREE.Mesh(halo, mats.reticle(0xff2a0c, 0.34));
    this.dotRim = new THREE.Mesh(rim, mats.reticleOutline(0.85));
    this.dotRing = new THREE.Mesh(ring, mats.reticle(0xff1206, 0.95 * 0.5));
    this.dotHalo.renderOrder = 19;
    this.dotRim.renderOrder = 20;
    this.dotRing.renderOrder = 20;
    this.dotCore.renderOrder = 21;
    this.reticle.add(this.dotHalo);
    this.reticle.add(this.dotRim);
    this.reticle.add(this.dotRing);
    this.reticle.add(this.dotCore);
    for (const m of [this.dotCore, this.dotHalo, this.dotRim, this.dotRing]) {
      m.frustumCulled = false;
      m.userData.owNoPrepass = true;
      m.userData.owNoShadow = true;
    }

    // ---- animation state --------------------------------------------------
    this.weapons = new Map();
    this.active = null;

    this.adsT = 0;
    this.adsTarget = 0;
    this.sprintT = 0;
    this.lowReadyT = 0;
    this.bobPhase = 0;
    this.stepT = 0;
    this.noiseT = 0;
    this.triggerT = 0;
    this.triggerTarget = 0;

    // Fast kritisch gedämpft: die Waffe folgt der Maus, schwingt beim Anhalten aber nicht hin und her
    this.lag = new Spring3(5.4, 0.9);
    this.lagRot = new Spring3(6.2, 0.88);
    this.recPos = new Spring3(9, 0.42);
    this.recRot = new Spring3(9, 0.42);
    this.jumpSpring = new Spring(5.5, 0.5);
    this.landSpring = new Spring(7.5, 0.55);
    this.settle = new Spring3(2.2, 0.7);
    // Stoesse beim Nachladen (Magazin raus/rein, Verschluss): eigene Federn, damit sie nicht
    // von den Rueckstosswerten der Waffe abhaengen (clips.js, kick an den Ereignissen).
    this.ladeStoss = new Spring3(5.5, 0.42);
    this.ladeDreh = new Spring3(5.5, 0.42);
    // Herausgefallene Magazine, die noch durchs Bild fallen (_magFallenLassen)
    this._fallend = [];
    // Weicher Wechsel der Fingerhaltung der linken Hand (_poseWechsel)
    this._poseMix = null;

    this.noise = [];
    for (let i = 0; i < 6; i++) this.noise.push(new Noise1(this.rng, 512));
    this.noiseRates = [0.13, 0.19, 0.271, 0.083, 0.117, 0.163];

    this._angVel = { yaw: 0, pitch: 0 };
    this._prevYaw = 0;
    this._prevPitch = 0;
    this._hasPrev = false;

    // clip playback
    this.clip = null;
    this.clipT = 0;
    this.clipPrevT = 0;
    this.clipResult = makeSampleResult();
    this.clipAus = 0;        // > 0: der Clip blendet gerade aus (clipAusblenden)
    this.clipAusDauer = 0.25;
    this.onClipEvent = null;

    // moving-part drive
    this.boltCycle = 0; // 0..1, driven by firing
    this.boltHold = 0; // 1 = locked back (empty)
    this.magInHand = 0;
    this.magVisible = true;
    this.pfeilAb = false;   // Armbrust: Bolzen abgeschossen, Rinne leer

    // preallocated working state
    this._basePos = new THREE.Vector3();
    this._baseQuat = new THREE.Quaternion();
    this._adsPos = new THREE.Vector3();
    this._adsQuat = new THREE.Quaternion();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._handPos = new THREE.Vector3();
    this._handQuat = new THREE.Quaternion();
    this._handPosL = new THREE.Vector3();
    this._handQuatL = new THREE.Quaternion();
    this._sightLocal = new THREE.Vector3();
    this._lhandTarget = new THREE.Vector3();
    this._lhandFinger = [0, 0, 0];
    this._lhandBack = [0, 0, 0];
    this._muzzleWorld = new THREE.Vector3();
    this._muzzleDir = new THREE.Vector3();
    this._ejectWorld = new THREE.Vector3();
    this._ejectVel = new THREE.Vector3();

    this.debugFrozen = false;
    /** Set false by the preview harness to leave the cameras alone. */
    this.trackCamera = true;
    this.rigOverride = null;
    this._scriptedFire = -1;
    this._scriptShots = 0;
  }

  /* ====================================================================== */
  /*  construction                                                          */
  /* ====================================================================== */

  /**
   * Turn a model description (body + moving assemblies + nodes) into meshes.
   * One mesh per material per assembly: a whole rifle lands in 7-9 draw calls.
   */
  addWeapon(model, def) {
    const group = new THREE.Object3D();
    group.name = `weapon-${model.id}`;
    group.visible = false;
    this.rig.add(group);

    let tris = 0;
    const meshes = [];
    const bake = this.mats.lib?.bakeMasks?.bind(this.mats.lib) ?? null;

    const build = (asm, parent, wearScale = 1) => {
      // Fertige Meshes mit eigenen Materialien (z. B. aus einer GLB-Datei): ohne Masken-Backen übernehmen
      if (asm.meshes) {
        for (const src of asm.meshes) {
          const mesh = new THREE.Mesh(src.geometry, src.material);
          mesh.name = `${asm.name}-glb`;
          mesh.castShadow = false;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          parent.add(mesh);
          meshes.push(mesh);
          tris += triCount(src.geometry);
        }
        return;
      }
      const map = asm.build();
      for (const [matKey, geo] of map) {
        // Curvature masks: convex chamfers wear to bright metal, creases fill
        // with grime. This is what stops the gun reading as clean plastic.
        if (bake) {
          /**
           * Chamfered hard-surface geometry has no interior vertices on a face,
           * so a per-vertex edge mask interpolates linearly from the chamfer all
           * the way to the far side of the panel: a rail tooth, a mount top face
           * or a handguard slat comes out uniformly worn, which is what turned
           * the rail teeth into flat near-white bars and the mount into beige MDF.
           *
           * Bake the mask at full amplitude and then SHAPE it (below): raising the
           * exponent is the only knob that pulls a vertex-interpolated ramp back
           * onto the outer millimetre or two of the edge, because it pushes
           * everything below the chamfer's own vertices toward zero.
           */
          const soft = matKey === 'polymer' || matKey === 'rubber' || matKey === 'polymer_tan';
          bake(geo, { wear: 1, grime: 1, ao: 1, edgeThreshold: 0.16, rng: this.rng });
          shapeMasks(geo, {
            /**
             * wearAmp comes DOWN and grimeAmp goes UP.
             *
             * With the viewmodel recalibrated to be diffuse-dominant (see
             * materials.js `alu`), the wear layer's contrast against the base
             * albedo is what decides whether a chamfer reads as polished alloy or
             * as a white pencil line, and on small parts — where every vertex is
             * convex — it decides whether a takedown pin reads as steel or as a
             * cream plastic cube. 0.9 -> 0.62 on hard surfaces.
             *
             * Grime is the opposite: it is the only mask that paints the CONCAVE
             * side of the geometry, so it is what puts dirt in the magwell corners,
             * the trigger-guard fillet, the rail slots and the seam between the
             * handguard panels. Those creases were reading perfectly clean, which
             * is a large part of "props read as pasted-on decals" applied to a gun.
             */
            wearAmp: (soft ? 0.42 : 0.62) * wearScale,
            wearExp: soft ? 3.4 : 2.8,
            grimeAmp: 1.15,
            grimeExp: 1.25,
            aoAmp: 1.0,
            aoExp: 1.15,
          });
        }
        const mesh = new THREE.Mesh(geo, this.mats.get(matKey));
        mesh.name = `${asm.name}-${matKey}`;
        // The viewmodel does not cast into the cascades (it is not in the world
        // scene), but it absolutely must RECEIVE the sun shadow: without this the
        // gun is lit at full sun while the street around it is in shade, which is
        // the single most obvious "pasted-on sticker" tell.
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        parent.add(mesh);
        meshes.push(mesh);
        tris += triCount(geo);
      }
    };

    build(model.body, group);

    const parts = {};
    for (const [name, asm] of Object.entries(model.moving)) {
      const sub = new THREE.Object3D();
      sub.name = `${model.id}-${name}`;
      group.add(sub);
      build(asm, sub, name === 'magazine' ? 0.8 : 1);
      parts[name] = sub;
    }
    // Fertig zusammengesetztes Modell mit eigener Schusshand (arsenal.js, ladeHandWaffe): so wie
    // es ist in die Waffengruppe. Schlitten, Abzug und Magazin bringt es als eigene Gruppen mit.
    if (model.fertig) {
      group.add(model.fertig.wurzel);
      Object.assign(parts, model.fertig.teile);
      model.fertig.wurzel.traverse((o) => {
        if (!o.isMesh) return;
        meshes.push(o);
        tris += triCount(o.geometry);
      });
    }
    // Handschuh-Hand der H-9 an einer anderen Einhandwaffe (arsenal.js, handschuhDran): nur
    // Unterarm und Hand, fest an der Waffe wie bei der H-9.
    if (model.handschuh) group.add(model.handschuh.wurzel);

    // Seat the moving parts at their rest transforms.
    const n = model.nodes;
    if (parts.magazine && n.magSeat) applyNode(parts.magazine, n.magSeat);
    if (parts.pfeil && n.pfeilSitz) applyNode(parts.pfeil, n.pfeilSitz);
    if (parts.klappe && n.klappeAchse) applyNode(parts.klappe, n.klappeAchse);
    if (parts.zelle && n.zelleSitz) applyNode(parts.zelle, n.zelleSitz);
    if (parts.charging && n.chargeRest) applyNode(parts.charging, n.chargeRest);
    if (parts.bolt && n.boltRest) applyNode(parts.bolt, n.boltRest);
    if (parts.slide && n.slideRest) applyNode(parts.slide, n.slideRest);
    if (parts.trigger && n.triggerPivot) applyNode(parts.trigger, n.triggerPivot);
    if (parts.selector && n.selectorPivot) applyNode(parts.selector, n.selectorPivot);

    const entry = {
      id: model.id,
      def,
      model,
      group,
      parts,
      meshes,
      tris,
      clips: buildClips(model.nodes, def),
      // the sight point and its axis, in weapon space
      sight: new THREE.Vector3().fromArray(model.nodes.sight),
      ironSight: new THREE.Vector3().fromArray(model.nodes.ironSight ?? model.nodes.sight),
      muzzle: new THREE.Vector3().fromArray(model.nodes.muzzle),
      eject: new THREE.Vector3().fromArray(model.nodes.eject),
      ejectDir: new THREE.Vector3().fromArray(model.nodes.ejectDir ?? [1, 0.4, 0.2]).normalize(),
      optic: model.nodes.opticGlass ?? null,
      magSeatPos: new THREE.Vector3().fromArray(model.nodes.magSeat.pos),
      magSeatQuat: new THREE.Quaternion().setFromEuler(
        new THREE.Euler().fromArray(model.nodes.magSeat.rot)
      ),
      gripR: model.nodes.gripR,
      gripL: model.nodes.gripL,
      chargePull: new THREE.Vector3().fromArray(model.nodes.chargePull ?? [0, 0, 0]),
      boltTravel: new THREE.Vector3().fromArray(model.nodes.boltTravel ?? [0, 0, 0]),
      slideTravel: new THREE.Vector3().fromArray(model.nodes.slideTravel ?? [0, 0, 0]),
      triggerPull: model.nodes.triggerPull ?? -0.3,
      magLen: model.nodes.magLen ?? def.magLen ?? 0.2,
      // Greifpunkt wie in clips.js - beide muessen uebereinstimmen, sonst greift die Hand daneben.
      magGriff: magGriff(model.nodes.magLen ?? def.magLen ?? 0.2),
      // Lage des Magazins relativ zur Hand, die es greift (clips.js, magGrab): wird unten gesetzt.
      magHand: null,
      // Einhandwaffe: die linke Hand haelt NICHT mit, sie kommt nur zum Nachladen ins Bild.
      einhand: Boolean(def.einhand),
      // Das Modell bringt die Schusshand selbst mit (H-9) oder hat die Handschuh-Hand der H-9
      // bekommen: die gebaute rechte Hand bleibt aus.
      eigeneHand: Boolean(model.fertig || model.handschuh),
      finger: (model.fertig ?? model.handschuh)?.finger ?? null,
      // Ruhelage des Armbrustbolzens in der Rinne (nur Armbruste haben das Teil).
      pfeilSitzPos: new THREE.Vector3().fromArray(model.nodes.pfeilSitz?.pos ?? [0, 0, 0]),
      pfeilSitzQuat: new THREE.Quaternion().setFromEuler(
        new THREE.Euler().fromArray(model.nodes.pfeilSitz?.rot ?? [0, 0, 0])
      ),
      zelleSitzPos: new THREE.Vector3().fromArray(model.nodes.zelleSitz?.pos ?? [0, 0, 0]),
      zelleSitzQuat: new THREE.Quaternion().setFromEuler(
        new THREE.Euler().fromArray(model.nodes.zelleSitz?.rot ?? [0, 0, 0])
      ),
      // Batterie steckt im Vorderteil (arsenal.js, baueZelle): Sitz im Raum der Klappe
      zelleImKlappe: model.nodes.zelleImKlappe ? new THREE.Vector3().fromArray(model.nodes.zelleImKlappe.pos) : null,
      shell: model.shell,
      lhandPose: model.lhandPose ?? (model.id === 'pistol' ? 'cup' : 'clamp'),
    };
    // Magazin in der Hand = Hand * magHand. Aus der Greiflage gerechnet: dort deckt sich die
    // Lage in der Hand genau mit dem Sitz im Schacht.
    const mg = entry.clips.magGrab;
    if (mg) {
      const hq = handBasis(new THREE.Quaternion(), mg.finger, mg.back);
      const hqi = hq.clone().invert();
      entry.magHand = {
        pos: entry.magSeatPos.clone().sub(new THREE.Vector3().fromArray(mg.p)).applyQuaternion(hqi),
        quat: hqi.multiply(entry.magSeatQuat),
      };
    }
    // Raygun: eigene Nachladebewegung und Spiegelungen (raygun.js)
    if (model.fertig?.clips) Object.assign(entry.clips, model.fertig.clips);
    model.fertig?.anbau?.(this.ctx?.viewScene ?? this.anchor.parent);
    this._fitSupportHand(entry);
    this.weapons.set(model.id, entry);
    return entry;
  }

  /**
   * GROUND THE SUPPORT HAND ON THE HANDGUARD — once, at build time.
   *
   * Two halves, and both are needed: geometry alone still reads as two floating
   * objects, and AO alone cannot close a 10 mm gap.
   *
   *  1. `Arm.fitToCylinder` searches each distal joint for the rotation that puts
   *     that fingertip's contact patch on the handguard surface (<=1 mm off, up
   *     to 1.5 mm buried), measured through the real transform chain rather than
   *     derived analytically — see the note there for why the analytic version
   *     was 8-14 mm out in every frame despite the maths being right.
   *  2. The contact points that come back are then used to bake a contact-AO
   *     gradient into BOTH sides of the interface: the handguard here, the glove
   *     in `Arm.bakeContactAO`. 0.55 multiply at the contact, easing to 1.0 over
   *     12 mm.
   *
   * The AO mask lives in vColor.b, which the library's shader turns into
   * `orm.r *= 1 - vColor.b * wear[2]`; wear[2] is 0.5 on every weapon material,
   * so a mask of 0.9 is the 0.55 multiply asked for.
   */
  _fitSupportHand(w) {
    const hg = w.model.nodes.handguard;
    const gL = w.gripL;
    if (!hg || !gL || w.id === 'pistol') return;
    this._handPosL.fromArray(gL.pos);
    handBasis(this._handQuatL, gL.finger ?? [0.82, 0.5, -0.28], gL.back ?? [-0.5, 0.32, -0.8]);
    const poseName = `clamp:${w.id}`;
    // Fertig gerechnete Haltung an der echten Form des Handschutzes (HAND_L in arsenal.js)
    if (gL.pose) {
      this.armL.poses[poseName] = gL.pose;
      w.lhandPose = poseName;
      this.armL.setPose(poseName);
      return;
    }
    this.armL.setPose('clamp');
    const contacts = this.armL.fitToCylinder(
      this._handPosL,
      this._handQuatL,
      hg.axis,
      hg.dir,
      hg.r,
      { clearance: 0.001, poseName }
    );
    w.lhandPose = poseName;
    // Only keep contacts that actually landed on the handguard's own extent —
    // a fingertip that overshot past the end cap must not paint AO on the barrel.
    const z0 = Math.max(hg.z0, hg.z1);
    const z1 = Math.min(hg.z0, hg.z1);
    const kept = contacts.filter((p) => p.z <= z0 + 0.012 && p.z >= z1 - 0.012);
    this.armL.bakeContactAO(kept, 0.012, 0.7);
    this._bakeContactAOOnWeapon(w, kept, 0.012, 0.9);
    this.armL.setPose(poseName);
  }

  /**
   * The weapon side of the same contact gradient. The handguard geometry already
   * carries wear/grime/AO masks from `bakeMasks`, so this only ever RAISES the
   * AO channel — the edge-wear and grime layers are untouched.
   */
  _bakeContactAOOnWeapon(w, contacts, radius, peak) {
    if (!contacts.length) return;
    const r2 = radius * radius;
    for (const mesh of w.meshes) {
      const geo = mesh.geometry;
      const pos = geo.getAttribute('position');
      const col = geo.getAttribute('color');
      if (!pos || !col) continue;
      for (let i = 0; i < pos.count; i++) {
        _v.fromBufferAttribute(pos, i);
        let closest = Infinity;
        for (const c of contacts) {
          const d2 = _v.distanceToSquared(c);
          if (d2 < closest) closest = d2;
        }
        if (closest > r2) continue;
        const t = 1 - Math.sqrt(closest) / radius;
        const s = t * t * t * (t * (t * 6 - 15) + 10);
        const k = i * 3 + 2;
        col.array[k] = Math.max(col.array[k], peak * s);
      }
      col.needsUpdate = true;
    }
  }

  setActive(id) {
    const w = this.weapons.get(id);
    if (!w || w === this.active) return this.active;
    if (this.active) this.active.group.visible = false;
    this.active = w;
    w.group.visible = true;
    this.recPos.reset();
    this.recRot.reset();
    this.settle.reset();
    this.boltCycle = 0;
    this.boltHold = 0;
    this.magInHand = 0;
    this.magVisible = true;
    this.pfeilAb = false;
    this.armR.setPose(w.einhand && EINHAND_FAUST ? 'faust' : 'grip');
    // The FITTED clamp for this weapon, not the authored one — see _fitSupportHand.
    this.armL.setPose(w.lhandPose ?? (id === 'pistol' ? 'cup' : 'clamp'));
    return w;
  }

  /* ====================================================================== */
  /*  clip playback                                                         */
  /* ====================================================================== */

  play(name) {
    const w = this.active;
    if (!w) return 0;
    const clip = w.clips[name];
    if (!clip) return 0;
    this.clip = clip;
    this.clipT = 0;
    this.clipPrevT = -1;
    this.clipAus = 0;
    return clip.duration;
  }

  /**
   * Clip weich beenden: sein Zusatz laeuft in `dauer` Sekunden auf null, dann ist er aus.
   * Fuer das Anschauen (arsenal.js): wer sich bewegt, zielt oder schiesst, nimmt die Waffe
   * sofort wieder hoch - ohne dass sie aus der Seitenlage in die Hueftlage springt.
   */
  clipAusblenden(dauer = 0.25) {
    if (!this.clip || this.clipAus > 0) return;
    this.clipAus = dauer;
    this.clipAusDauer = dauer;
  }

  stopClip() {
    this.clipAus = 0;
    this.clip = null;
    this.clipResult.active = false;
    this.clipResult.lhand.weight = 0;
  }

  get clipPlaying() {
    return this.clip !== null;
  }

  get clipName() {
    return this.clip?.name ?? null;
  }

  /* ====================================================================== */
  /*  impulses                                                              */
  /* ====================================================================== */

  /**
   * Per-shot viewmodel kick. `pitch`/`yaw` are the aim-space recoil for this
   * shot (from the deterministic pattern) so the visual climb matches where the
   * bullets are actually going.
   */
  addRecoil(pitch, yaw, first = false) {
    const w = this.active;
    if (!w) return;
    // Ein abgeschossener Armbrustbolzen liegt nicht mehr in der Rinne.
    if (w.parts.pfeil) this.pfeilAb = true;
    const r = w.def.recoil;
    const ads = this.adsT;
    // Aiming braces the weapon: less travel, faster return.
    const scale = lerp(1, 0.54, ads) * (first ? 1.18 : 1);
    const jitter = 0.86 + this.rng.float() * 0.3;
    this.recPos.f = r.freq;
    this.recPos.z = r.damping;
    this.recRot.f = r.freq * 0.92;
    this.recRot.z = r.damping;
    // A velocity impulse of v0 on a spring of angular frequency w peaks at
    // roughly v0/w, so the kick amplitudes below are in real metres/radians.
    const wp = TAU * this.recPos.f;
    const wr = TAU * this.recRot.f;
    this.recPos.kick(
      this.rng.signed() * r.kickBack * 0.2 * scale * wp,
      r.kickUp * scale * jitter * wp,
      r.kickBack * scale * jitter * wp
    );
    this.recRot.kick(
      (pitch * 5.5 + r.pitch * 1.4) * scale * jitter * wr,
      (-yaw * 4.5 - this.rng.signed() * r.yaw * 0.8) * scale * wr,
      (this.rng.signed() * 0.4 + 0.6) * r.roll * scale * wr
    );
    // Slow settling drift after a burst — the muzzle keeps wandering a little.
    const ws = TAU * this.settle.f;
    this.settle.kick(
      this.rng.signed() * 0.0012 * scale * ws,
      0.0018 * scale * ws,
      this.rng.signed() * 0.003 * scale * ws
    );
    this.boltCycle = 1;
  }

  jump() {
    this.jumpSpring.kick(-1.2);
  }

  land(speed = 3) {
    this.landSpring.kick(clamp(speed * 0.45, 0.4, 3.4));
  }

  /**
   * Ereignis eines Clips mit Stoss (clips.js: kick {p, r}) oder fallendem Magazin (fall).
   * Ein Geschwindigkeitsstoss v0 auf eine Feder mit der Kreisfrequenz w schwingt etwa v0/w
   * weit aus - so sind die Werte im Clip echte Meter und Radiant.
   */
  _clipStoss(w, ev) {
    if (ev.kick) {
      const wp = TAU * this.ladeStoss.f;
      const wr = TAU * this.ladeDreh.f;
      const p = ev.kick.p ?? [0, 0, 0];
      const r = ev.kick.r ?? [0, 0, 0];
      this.ladeStoss.kick(p[0] * wp, p[1] * wp, p[2] * wp);
      this.ladeDreh.kick(r[0] * wr, r[1] * wr, r[2] * wr);
    }
    if (ev.fall) this._magFallenLassen(w);
  }

  /**
   * Das leere Magazin faellt aus dem Schacht: eine Kopie, die im Kameraraum fallt und sich
   * dabei dreht, bis sie unter dem Bildrand ist. Das Magazin der Waffe selbst ist so lange
   * ausgeblendet (magVisible im Clip), bis die Hand das neue bringt.
   */
  _magFallenLassen(w) {
    const mag = w.parts?.magazine;
    if (!mag) return;
    this.rig.updateMatrixWorld(true);
    mag.updateMatrixWorld(true);
    const kopie = mag.clone(true);
    kopie.visible = true;
    kopie.traverse((o) => { o.visible = true; o.frustumCulled = false; });
    // Lage im Raum des Ankers (= Kamera): anchor^-1 * mag.matrixWorld
    _m.copy(this.anchor.matrixWorld).invert().multiply(mag.matrixWorld);
    _m.decompose(kopie.position, kopie.quaternion, kopie.scale);
    this.anchor.add(kopie);
    // Es gleitet erst entlang seiner Achse aus dem Schacht, dann zieht die Schwerkraft.
    const raus = _v.set(0, -1, 0).applyQuaternion(kopie.quaternion);
    this._fallend.push({
      obj: kopie,
      v: new THREE.Vector3(raus.x * 0.55 - 0.05, raus.y * 0.55 - 0.1, raus.z * 0.55),
      dreh: new THREE.Vector3(-1.5 - this.rng.float() * 1.5, this.rng.signed() * 1.2, 1.2 + this.rng.float()),
      t: 0,
    });
  }

  _fallendeMagazine(dt) {
    if (!this._fallend.length) return;
    for (let i = this._fallend.length - 1; i >= 0; i--) {
      const f = this._fallend[i];
      f.t += dt;
      f.v.y -= 7.5 * dt;
      f.obj.position.addScaledVector(f.v, dt);
      _e.set(f.dreh.x * dt, f.dreh.y * dt, f.dreh.z * dt, 'XYZ');
      f.obj.quaternion.multiply(_q.setFromEuler(_e));
      if (f.t > 0.9 || f.obj.position.y < -0.9) {
        f.obj.removeFromParent();
        this._fallend.splice(i, 1);
      }
    }
  }

  /**
   * Fingerhaltung der linken Hand weich wechseln: setPose springt sonst in einem Bild von
   * offen auf gegriffen. Waehrend eines Clips wird ueber 0,1 s ueberblendet.
   */
  _poseWechsel(arm, name, weich) {
    const finger = arm.fingers;
    const daumen = arm.thumb?.joints;
    if (!weich || !(arm instanceof Arm) || !finger?.[0]?.joints || !daumen) {
      arm.setPose(name);
      this._poseMix = null;
      return;
    }
    const lies = () => {
      const a = [];
      for (const f of finger) for (const j of f.joints) a.push(j.rotation.x);
      a.push(daumen[0].rotation.x, daumen[1].rotation.x);
      return a;
    };
    const vorher = lies();
    arm.setPose(name);
    this._poseMix = { arm, vorher, nachher: lies(), t: 0 };
    this._poseSchreib(this._poseMix, 0);
  }

  _poseSchreib(m, k) {
    let i = 0;
    for (const f of m.arm.fingers) {
      for (const j of f.joints) { j.rotation.x = lerp(m.vorher[i], m.nachher[i], k); i++; }
    }
    const daumen = m.arm.thumb.joints;
    daumen[0].rotation.x = lerp(m.vorher[i], m.nachher[i], k);
    daumen[1].rotation.x = lerp(m.vorher[i + 1], m.nachher[i + 1], k);
  }

  _poseMischen(dt) {
    const m = this._poseMix;
    if (!m) return;
    m.t = Math.min(1, m.t + dt / 0.1);
    this._poseSchreib(m, smootherstep(0, 1, m.t));
    if (m.t >= 1) this._poseMix = null;
  }

  /* ====================================================================== */
  /*  frame update                                                          */
  /* ====================================================================== */

  /**
   * @param {number} dt
   * @param {object} s  { ads, sprint, lowReady, speed, crouch, airborne,
   *                      trigger, empty, cycleTime }
   */
  update(dt, s) {
    const w = this.active;
    if (!w) return;
    const def = w.def;
    // Defensive: a non-positive or absurd dt would integrate the whole
    // animation stack backwards (a negative step snaps ADS straight to 1).
    dt = dt > 0 ? (dt < 0.1 ? dt : 0.1) : 0;

    /* -------- camera-relative anchor ---------------------------------- */
    const cam = this.ctx.camera;
    const vcam = this.ctx.viewCamera;
    if (this.trackCamera) {
      cam.updateMatrixWorld();
      this.anchor.position.setFromMatrixPosition(cam.matrixWorld);
      this.anchor.quaternion.setFromRotationMatrix(cam.matrixWorld);
      // Keep the viewmodel camera coincident with the world camera: the renderer
      // uses that to decide the gun can share the world's shadow cascades.
      vcam.position.copy(this.anchor.position);
      vcam.quaternion.copy(this.anchor.quaternion);
    }

    /* -------- angular velocity for the lag layer ---------------------- */
    _e.setFromQuaternion(this.anchor.quaternion, 'YXZ');
    const yaw = _e.y;
    const pitch = _e.x;
    if (this._hasPrev && dt > 1e-5) {
      const dy = wrapPi(yaw - this._prevYaw) / dt;
      const dp = wrapPi(pitch - this._prevPitch) / dt;
      // Low-pass, then clamp: a teleport must not throw the gun off screen.
      this._angVel.yaw = damp(this._angVel.yaw, clamp(dy, -9, 9), 18, dt);
      this._angVel.pitch = damp(this._angVel.pitch, clamp(dp, -9, 9), 18, dt);
    } else {
      this._angVel.yaw = 0;
      this._angVel.pitch = 0;
    }
    this._prevYaw = yaw;
    this._prevPitch = pitch;
    this._hasPrev = true;

    /* -------- blends --------------------------------------------------- */
    const adsRate = 1 / Math.max(0.05, def.adsTime);
    const wantAds = this.clip && this.clip.name !== 'draw' ? 0 : s.ads ? 1 : 0;
    this.adsTarget = wantAds;
    // Linear rate with a smootherstep shaping: a spring here reads as mushy.
    this.adsT = clamp01(this.adsT + (wantAds ? adsRate : -adsRate * 1.25) * dt);
    const ads = smootherstep(0, 1, this.adsT);

    const sprintTarget = s.sprint && !this.clip ? 1 : 0;
    this.sprintT = damp(this.sprintT, sprintTarget, 9, dt);
    this.lowReadyT = damp(this.lowReadyT, s.lowReady ? 1 : 0, 8, dt);

    this.triggerTarget = s.trigger ? 1 : 0;
    this.triggerT = damp(this.triggerT, this.triggerTarget, 26, dt);

    /* -------- base pose ------------------------------------------------ */
    const hipP = def.hipPos;
    const hipR = def.hipRot;
    this._basePos.set(hipP[0], hipP[1], hipP[2]);
    _e.set(hipR[0], hipR[1], hipR[2], 'XYZ');
    this._baseQuat.setFromEuler(_e);

    // Sprint / low-ready poses replace the hip pose.
    if (this.sprintT > 1e-3) {
      const p = def.sprintPos;
      const r = def.sprintRot;
      this._tmpPos.set(p[0], p[1], p[2]);
      _e.set(r[0], r[1], r[2], 'XYZ');
      this._tmpQuat.setFromEuler(_e);
      this._basePos.lerp(this._tmpPos, this.sprintT);
      this._baseQuat.slerp(this._tmpQuat, this.sprintT);
    }
    if (this.lowReadyT > 1e-3) {
      const p = def.lowReadyPos;
      const r = def.lowReadyRot;
      this._tmpPos.set(p[0], p[1], p[2]);
      _e.set(r[0], r[1], r[2], 'XYZ');
      this._tmpQuat.setFromEuler(_e);
      this._basePos.lerp(this._tmpPos, this.lowReadyT);
      this._baseQuat.slerp(this._tmpQuat, this.lowReadyT);
    }

    /* -------- ADS pose: solved, not authored --------------------------- */
    if (ads > 1e-4) {
      const cant = def.adsCant;
      _e.set(cant[0], cant[1], cant[2], 'XYZ');
      this._adsQuat.setFromEuler(_e);
      // sight point in rig space, then the translation that lands it on axis
      this._sightLocal.copy(w.sight).applyQuaternion(this._adsQuat);
      this._adsPos.set(0, 0, -def.eyeRelief).sub(this._sightLocal);
      this._basePos.lerp(this._adsPos, ads);
      this._baseQuat.slerp(this._adsQuat, ads);
    }

    /* -------- additive layers ------------------------------------------ */
    // Schwanken und Atmen nur in Bewegung: im Stand und beim Zielen bleibt die Waffe ruhig
    const moving = clamp01((s.speed ?? 0) / 1.5);
    const swayScale = def.swayScale * (1 - ads) * moving * lerp(1, 1.5, this.sprintT);
    this.noiseT += dt;
    const n = this.noise;
    const nr = this.noiseRates;
    const t = this.noiseT;
    // Layered, incommensurate rates: the pattern does not repeat in a session.
    const swayX = n[0].fbm(t * nr[0], 3) * 0.55 + n[3].fbm(t * nr[3] * 2.3, 2) * 0.45;
    const swayY = n[1].fbm(t * nr[1], 3) * 0.55 + n[4].fbm(t * nr[4] * 2.1, 2) * 0.45;
    const swayZ = n[2].fbm(t * nr[2], 2) * 0.6 + n[5].fbm(t * nr[5] * 1.7, 2) * 0.4;
    // Breathing: a slow 0.22 Hz cycle under the noise.
    const breath = Math.sin(t * 1.38) * 0.5 + Math.sin(t * 0.61 + 1.1) * 0.25;

    let px = swayX * 0.0075 * swayScale;
    let py = (swayY * 0.006 + breath * 0.0022) * swayScale;
    let pz = swayZ * 0.004 * swayScale;
    let rx = (swayY * 0.021 + breath * 0.006) * swayScale;
    let ry = swayX * 0.028 * swayScale;
    let rz = swayZ * 0.017 * swayScale;

    /* -------- movement bob --------------------------------------------- */
    const speed = s.speed ?? 0;
    const bobAmt =
      def.bobScale * clamp01(speed / 4.2) * lerp(1, 0.28, ads) * (s.airborne ? 0.25 : 1);
    if (speed > 0.05) {
      // Stride frequency scales with speed; sprint takes longer strides.
      this.bobPhase += dt * (3.1 + speed * 0.72) * (s.sprint ? 1.05 : 1);
      if (this.bobPhase > TAU * 64) this.bobPhase -= TAU * 64;
    }
    const bp = this.bobPhase;
    px += Math.sin(bp) * 0.0165 * bobAmt;
    py += (Math.abs(Math.cos(bp)) - 0.6) * 0.0125 * bobAmt;
    pz += Math.sin(bp * 2) * 0.0055 * bobAmt;
    rz += Math.sin(bp) * 0.031 * bobAmt;
    rx += Math.cos(bp * 2) * 0.014 * bobAmt;
    ry += Math.sin(bp + 0.6) * 0.019 * bobAmt;

    /* -------- weapon lag ---------------------------------------------- */
    const lagScale = lerp(1, 0.15, ads);
    const av = this._angVel;
    this.lag.step(
      dt,
      clamp(-av.yaw * 0.019, -0.05, 0.05) * lagScale,
      clamp(av.pitch * 0.014, -0.04, 0.04) * lagScale,
      clamp(-Math.abs(av.yaw) * 0.006, -0.03, 0.03) * lagScale
    );
    this.lagRot.step(
      dt,
      clamp(-av.pitch * 0.075, -0.24, 0.24) * lagScale,
      clamp(av.yaw * 0.085, -0.3, 0.3) * lagScale,
      clamp(-av.yaw * 0.055, -0.2, 0.2) * lagScale
    );
    px += this.lag.x;
    py += this.lag.y;
    pz += this.lag.z;
    rx += this.lagRot.x;
    ry += this.lagRot.y;
    rz += this.lagRot.z;

    /* -------- recoil + settle ----------------------------------------- */
    this.recPos.step(dt, 0, 0, 0);
    this.recRot.step(dt, 0, 0, 0);
    this.settle.step(dt, 0, 0, 0);
    px += this.recPos.x;
    py += this.recPos.y;
    pz += this.recPos.z;
    rx += this.recRot.x + this.settle.y;
    ry += this.recRot.y + this.settle.x;
    rz += this.recRot.z + this.settle.z;

    /* -------- jump / land --------------------------------------------- */
    this.jumpSpring.step(dt, 0);
    this.landSpring.step(dt, 0);
    py -= this.landSpring.x * 0.014 + this.jumpSpring.x * 0.006;
    rx -= this.landSpring.x * 0.05;

    /* -------- reload impulses ----------------------------------------- */
    this.ladeStoss.step(dt, 0, 0, 0);
    this.ladeDreh.step(dt, 0, 0, 0);
    px += this.ladeStoss.x;
    py += this.ladeStoss.y;
    pz += this.ladeStoss.z;
    rx += this.ladeDreh.x;
    ry += this.ladeDreh.y;
    rz += this.ladeDreh.z;

    /* -------- clip (reload / inspect / draw) -------------------------- */
    const res = this.clipResult;
    if (this.clip) {
      this.clipT += dt;
      const c = this.clip;
      const tt = clamp(this.clipT, 0, c.duration);
      c.sample(tt, res);
      for (const ev of c.events) {
        if (ev.t > this.clipPrevT && ev.t <= tt) {
          this._clipStoss(w, ev);
          this.onClipEvent?.(ev.name, c.name);
        }
      }
      this.clipPrevT = tt;
      if (this.clipAus > 0) {
        const f = smootherstep(0, 1, this.clipAus / this.clipAusDauer);
        for (let k = 0; k < 3; k++) { res.pos[k] *= f; res.rot[k] *= f; }
        this.clipAus -= dt;
      }
      px += res.pos[0];
      py += res.pos[1];
      pz += res.pos[2];
      rx += res.rot[0];
      ry += res.rot[1];
      rz += res.rot[2];
      if (this.clipT >= c.duration || this.clipAus < 0) {
        this.stopClip();
      }
    }

    /* -------- compose -------------------------------------------------- */
    this.rig.position.set(
      this._basePos.x + px,
      this._basePos.y + py,
      this._basePos.z + pz
    );
    _e.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    this.rig.quaternion.copy(this._baseQuat).multiply(_q);
    // The standalone preview harness pins the rig so the weapon can be framed
    // in its own space; everything downstream reads the composed transform.
    if (this.rigOverride) {
      this.rig.position.copy(this.rigOverride.position);
      this.rig.quaternion.copy(this.rigOverride.quaternion);
    }
    this.rig.updateMatrix();
    this.rig.updateMatrixWorld(true);

    /* -------- hands (first: the magazine can be held by one) ---------- */
    this._solveHands(w, res);

    /* -------- moving parts -------------------------------------------- */
    this._updateParts(w, dt, s, res);
    this._poseMischen(dt);
    this._fallendeMagazine(dt);

    /* -------- reticle -------------------------------------------------- */
    this._updateReticle(w, ads);

    /* -------- viewmodel FOV ------------------------------------------- */
    const targetFov = hochformatFov(VM_FOV * lerp(1, def.viewFov, ads), vcam.aspect);
    if (Math.abs(vcam.fov - targetFov) > 1e-3) {
      vcam.fov = targetFov;
      vcam.updateProjectionMatrix();
    }
  }

  /* ---------------------------------------------------------------------- */

  _updateParts(w, dt, s, res) {
    const p = w.parts;
    w.model.fertig?.takt?.(this, dt);

    // Bolt / slide cycle: a fast rearward stroke and a slightly slower return.
    if (this.boltCycle > 0) {
      const cycle = Math.max(0.045, (w.def.cycleTime ?? 60 / w.def.rpm) * 0.62);
      this.boltCycle = Math.max(0, this.boltCycle - dt / cycle);
    }
    const cyc = this.boltCycle;
    // 1 -> 0 over the cycle: out fast, back with a small bounce.
    const stroke = cyc > 0.55 ? (1 - cyc) / 0.45 : cyc / 0.55;
    const clipBolt = res.active ? res.parts.bolt : 0;
    // Waehrend eines Clips bestimmt der Clip, ob der offen gehaltene Verschluss vorschnellt.
    const halt = res.active && this.clip?.name === 'reloadEmpty' ? clipBolt * this.boltHold : this.boltHold;
    const boltOff = Math.max(stroke, halt);

    if (p.bolt) {
      p.bolt.position.set(
        w.model.nodes.boltRest.pos[0] + w.boltTravel.x * boltOff,
        w.model.nodes.boltRest.pos[1] + w.boltTravel.y * boltOff,
        w.model.nodes.boltRest.pos[2] + w.boltTravel.z * boltOff
      );
    }
    if (p.slide) {
      p.slide.position.set(
        w.model.nodes.slideRest.pos[0] + w.slideTravel.x * boltOff,
        w.model.nodes.slideRest.pos[1] + w.slideTravel.y * boltOff,
        w.model.nodes.slideRest.pos[2] + w.slideTravel.z * boltOff
      );
    }
    if (p.charging) {
      const pull = res.active ? res.parts.charge : 0;
      const rest = w.model.nodes.chargeRest.pos;
      p.charging.position.set(
        rest[0] + w.chargePull.x * pull,
        rest[1] + w.chargePull.y * pull,
        rest[2] + w.chargePull.z * pull
      );
    }
    if (p.trigger) {
      p.trigger.rotation.x = w.triggerPull * this.triggerT;
    }
    // Mitgebrachte Schusshand: der Zeigefinger zieht mit dem Abzug mit.
    if (w.finger) {
      for (const f of w.finger) f.bone.quaternion.slerpQuaternions(f.ruhe, f.zug, this.triggerT);
    }
    if (p.selector) {
      p.selector.rotation.x = lerp(-0.95, 0, clamp01(this.selectorLive ?? 1));
    }

    // Magazine: seated, in the support hand, or hidden.
    if (p.magazine) {
      const inHand = res.active ? res.parts.mag : 0;
      this.magVisible = res.active ? res.parts.magVisible : true;
      p.magazine.visible = this.magVisible;
      if (inHand > 1e-4) {
        // Follow the support hand: the magazine is gripped by its spine.
        this._magFromHand(w, p.magazine, inHand);
      } else {
        p.magazine.position.copy(w.magSeatPos);
        p.magazine.quaternion.copy(w.magSeatQuat);
      }
    }

    // Armbrustbolzen: in der Rinne, in der Hand, oder nach dem Schuss gar nicht.
    if (p.pfeil) {
      const inHand = res.active ? res.parts.pfeil : 0;
      if (res.active) {
        if (res.parts.pfeilVisible) this.pfeilAb = false;
        p.pfeil.visible = res.parts.pfeilVisible;
      } else {
        p.pfeil.visible = !this.pfeilAb;
      }
      if (inHand > 1e-4) {
        // Der Bolzen liegt laengs in den Fingern: 8 cm vom Handgelenk aus den Fingern
        // nach (Hand-Raum: -Z) und knapp unter der Handflaeche.
        _q.copy(this._handQuatL);
        _v.copy(this._handPosL);
        _v2.set(0, -0.012, -0.08).applyQuaternion(_q);
        _v.add(_v2);
        p.pfeil.position.lerpVectors(w.pfeilSitzPos, _v, inHand);
        _q2.copy(w.pfeilSitzQuat).slerp(_q, inHand);
        p.pfeil.quaternion.copy(_q2);
      } else {
        p.pfeil.position.copy(w.pfeilSitzPos);
        p.pfeil.quaternion.copy(w.pfeilSitzQuat);
      }
    }

    /**
     * Klappwaffe (Raygun): das Vorderteil dreht um das Scharnier an seiner
     * Unterkante. 0 = zu, 1 = ganz heruntergeklappt. Der Winkel ist negativ, weil
     * eine Drehung um +X die Muendung (die bei -Z liegt) nach OBEN schwenkt.
     */
    if (p.klappe) {
      const auf = res.active ? res.parts.klappe : 0;
      p.klappe.rotation.x = (w.model.nodes.klappeWinkel ?? -0.85) * auf;
    }

    // Energiezelle: im Lager, in der Stuetzhand, oder gar nicht zu sehen. Ausserhalb
    // des Nachladens ist sie unsichtbar — sie steckt dann im geschlossenen Gehaeuse.
    if (p.zelle) {
      const inHand = res.active ? res.parts.zelle : 0;
      p.zelle.visible = res.active ? res.parts.zelleVisible : false;
      // Steckt die Batterie im Vorderteil, klappt ihr Sitz mit: Lage = Klappe * Sitz im Vorderteil
      // (Sven, 13.12.2026: aufklappen, Batterie einstecken, zuklappen).
      if (w.zelleImKlappe && p.klappe) {
        _sitzP.copy(w.zelleImKlappe).applyQuaternion(p.klappe.quaternion).add(p.klappe.position);
        _sitzQ.copy(p.klappe.quaternion).multiply(w.zelleSitzQuat);
      } else {
        _sitzP.copy(w.zelleSitzPos);
        _sitzQ.copy(w.zelleSitzQuat);
      }
      if (inHand > 1e-4) {
        // Die Zelle liegt laengs in den Fingern: ihre Achse ist -Z, und -Z ist im
        // Handsystem genau die Fingerrichtung, also passt die Handdrehung direkt.
        _q.copy(this._handQuatL);
        _v.copy(this._handPosL);
        _v2.set(0, -0.01, -0.055).applyQuaternion(_q);
        _v.add(_v2);
        p.zelle.position.lerpVectors(_sitzP, _v, inHand);
        _q2.copy(_sitzQ).slerp(_q, inHand);
        p.zelle.quaternion.copy(_q2);
      } else {
        p.zelle.position.copy(_sitzP);
        p.zelle.quaternion.copy(_sitzQ);
      }
    }
  }

  _magFromHand(w, magGroup, weight) {
    // Neu (clips.js, magazinNachladen): das Magazin haengt starr in der Hand, mit genau der
    // Lage, die es beim Greifen im Schacht hatte. Kein Sprung beim Greifen, und beim
    // Einsetzen steht es genau im Schacht, wenn die Hand wieder an der Greiflage ist.
    if (w.magHand) {
      _v.copy(w.magHand.pos).applyQuaternion(this._handQuatL).add(this._handPosL);
      magGroup.position.lerpVectors(w.magSeatPos, _v, weight);
      _q2.copy(this._handQuatL).multiply(w.magHand.quat);
      magGroup.quaternion.copy(w.magSeatQuat).slerp(_q2, weight);
      return;
    }
    // The hand target is a WRIST in weapon space, so the magazine has to be
    // offset into the palm (about 62 mm along the hand's -Z, the metacarpal
    // axis) before the along-the-magazine offset — otherwise the mag is gripped
    // by thin air behind the hand. w.magGriff ist derselbe Greifpunkt, den
    // clips.js fuer den Weg der Hand benutzt (clips.js, magGriff).
    _q.copy(this._handQuatL);
    _v.copy(this._handPosL);
    _v2.set(0, w.magGriff, -0.062).applyQuaternion(_q);
    _v.add(_v2);
    magGroup.position.lerpVectors(w.magSeatPos, _v, weight);
    _q2.copy(w.magSeatQuat).slerp(_q, weight);
    magGroup.quaternion.copy(_q2);
  }

  _solveHands(w, res) {
    // Shoulders are body-fixed: express the camera-space anchor in rig space.
    _q.copy(this.rig.quaternion).invert();
    _v.copy(this.shoulderR).sub(this.rig.position).applyQuaternion(_q);
    this.armR.shoulder.copy(_v);
    _v.copy(this.shoulderL).sub(this.rig.position).applyQuaternion(_q);
    this.armL.shoulder.copy(_v);
    // Ellbogen ebenso: die Richtung, in die er ausweicht, gehoert zum Koerper, nicht zur
    // Waffe. Flying Much, 06.12.2026: Bis hier stand der Pol im Raum der Waffe; dreht sich
    // die Waffe stark (Pistole von hinten gesehen, Anschauen), drehte sich der Ellbogen mit -
    // mal schaute man ins Handschuhbuendchen, mal lag der Unterarm quer vor der Kamera.
    // POL_R/POL_L sind die bisherigen Pole, einmal mit der Gewehr-Hueftlage gedreht: an den
    // Gewehren aendert sich dadurch nichts.
    this.armR.pole.copy(w.einhand ? POL_R_EINHAND : POL_R).applyQuaternion(_q);
    this.armL.pole.copy(POL_L).applyQuaternion(_q);

    // ---- shooting hand: welded to the grip ----
    const gR = w.gripR;
    this._handPos.fromArray(gR.pos);
    handBasis(this._handQuat, gR.finger ?? [0, -0.35, -0.94], gR.back ?? [0.95, 0.25, 0.18]);
    this.armR.solve(this._handPos, this._handQuat);
    this.armR.setTrigger(this.triggerT);

    // ---- support hand: grip, or wherever the clip puts it ----
    const gL = w.gripL;
    let pos = gL.pos;
    let finger = gL.finger ?? [0.82, 0.5, -0.28];
    let back = gL.back ?? [-0.5, 0.32, -0.8];
    let pose = w.lhandPose ?? (w.id === 'pistol' ? 'cup' : 'clamp');
    if (res.active && res.lhand.weight > 0.5) {
      pos = res.lhand.pos;
      finger = res.lhand.finger;
      back = res.lhand.back;
      pose = res.lhand.pose;
    }
    this._handPosL.set(pos[0], pos[1], pos[2]);
    handBasis(this._handQuatL, finger, back);
    if (pose !== this.armL.pose) this._poseWechsel(this.armL, pose, res.active);
    this.armL.solve(this._handPosL, this._handQuatL);
    // Einhandwaffen (Pistole, Revolver, kleiner Blaster) werden mit einer Hand gehalten:
    // die Stuetzhand ist nur zu sehen, wenn ein Clip sie braucht - beim Nachladen holt sie
    // das Magazin und zieht den Schlitten. Geloest wird sie trotzdem in jedem Bild, sonst
    // steht der Arm beim Einblenden noch an der Stelle von vor dem Waffenwechsel.
    this.armL.root.visible = !w.einhand || (res.active && res.lhand.weight > 0.5);
    const haendeSichtbar = !(w.einhand && EINHAND_OHNE_HAENDE);
    this.armR.root.visible = haendeSichtbar && !w.eigeneHand;
    if (!haendeSichtbar) this.armL.root.visible = false;
    const armSichtbar = !(w.einhand && EINHAND_OHNE_ARM);
    this.armR.setArmSichtbar?.(armSichtbar);
    this.armL.setArmSichtbar?.(armSichtbar);
  }

  /**
   * The collimated dot.
   *
   * A red dot sight is a collimator: the reticle sits at optical infinity along
   * the tube axis, so its apparent direction from the eye is the tube axis —
   * independent of where the eye is. Reproducing that exactly (rather than
   * gluing a sprite to the glass) is why the dot stays on target while the
   * weapon sways, and why it vignettes out when you look through the tube from
   * an angle.
   */
  _updateReticle(w, ads) {
    const optic = w.optic;
    if (!optic) {
      this.reticle.visible = false;
      return;
    }
    // Optic axis and lens centre, both in camera space. The weapon group is a
    // child of the rig which is a child of the anchor, so camera space is just
    // the rig transform applied to the weapon-local values — no inverses, no
    // allocation.
    _v.fromArray(optic.center).applyQuaternion(this.rig.quaternion).add(this.rig.position);
    _v3.set(0, 0, -1).applyQuaternion(this.rig.quaternion).normalize();

    // Where the axis ray from the eye crosses the lens plane.
    const s = _v.dot(_v3);
    if (s <= 0.02) {
      this.reticle.visible = false;
      return;
    }
    _v2.copy(_v3).multiplyScalar(s); // dot position in camera space
    // Vignette: how far off the lens centre the apparent dot lands.
    const offX = _v2.x - _v.x;
    const offY = _v2.y - _v.y;
    const off = Math.hypot(offX, offY);
    const apertureR = optic.apertureR ?? 0.01;
    let alpha = 1 - smootherstep(apertureR * 0.5, apertureR * 1.05, off);
    alpha *= lerp(0.55, 1, ads); // brighter once the eye is behind the glass

    if (alpha <= 0.01) {
      this.reticle.visible = false;
      return;
    }
    this.reticle.visible = true;
    this.reticle.position.copy(_v2);
    this.reticle.lookAt(this.anchor.getWorldPosition(_v));
    /**
     * SIZE. Angular, so it is FOV-independent within a stance — but not constant
     * across stances, because the requirement is a fixed number of PIXELS.
     *
     * A geometrically honest 2 MOA emitter subtends 0.58 mrad, which at the
     * viewmodel camera's 0.97 mrad/px (60 deg over 1080 px) is 0.6 px: a dead
     * subpixel, which is exactly what the old 0.0012 rad dot measured as. Every
     * shipped red dot cheats this, and cheats it in the same direction — the
     * reticle is drawn at a legible size and grows as you come into the glass,
     * because that is the perceptual experience of putting your eye behind a
     * collimator. So:
     *   hipfire  0.00385 rad -> 4.0 px radius,  7.9 px dot
     *   ADS      0.00655 rad -> 7.9 px radius, 15.7 px dot   (0.83 mrad/px)
     * with the halo at 1.6x and the segmented ring at 3.2x, both scaled off the
     * same number so the reticle never changes shape.
     */
    const coreR = s * lerp(0.00385, 0.00655, ads);
    this.dotCore.scale.setScalar(coreR);
    this.dotRim.scale.setScalar(coreR);
    this.dotHalo.scale.setScalar(coreR);
    this.dotRing.scale.setScalar(coreR);
    this.dotCore.material.opacity = alpha;
    this.dotRim.material.opacity = alpha * 0.8;
    this.dotRing.material.opacity = alpha;
    // The halo is a bloom seed, not a glow: 6% at 1.6x the core radius adds ~1 px
    // of soft falloff and nothing else.
    this.dotHalo.material.opacity = alpha * 0.06;
  }

  /* ====================================================================== */
  /*  world-space queries for firing                                        */
  /* ====================================================================== */

  /** Muzzle position in WORLD space (for the flash and the shell). */
  muzzleWorld(out) {
    const w = this.active;
    if (!w) return out.set(0, 0, 0);
    w.group.updateMatrixWorld();
    out.copy(w.muzzle).applyMatrix4(w.group.matrixWorld);
    // viewScene space == world space because the anchor tracks the camera.
    return out;
  }

  ejectWorld(out) {
    const w = this.active;
    if (!w) return out.set(0, 0, 0);
    w.group.updateMatrixWorld();
    out.copy(w.eject).applyMatrix4(w.group.matrixWorld);
    return out;
  }

  ejectVelocity(out, speed = 2.6) {
    const w = this.active;
    if (!w) return out.set(0, 0, 0);
    out.copy(w.ejectDir).transformDirection(w.group.matrixWorld).multiplyScalar(speed);
    return out;
  }

  /** Bore direction in world space. */
  boreDir(out) {
    const w = this.active;
    if (!w) return out.set(0, 0, -1);
    out.set(0, 0, -1).transformDirection(w.group.matrixWorld).normalize();
    return out;
  }

  dispose() {
    for (const w of this.weapons.values()) {
      for (const m of w.meshes) m.geometry.dispose();
    }
    this.weapons.clear();
    this.armL.dispose();
    this.armR.dispose();
    for (const g of this._reticleGeo) g.dispose();
    this.anchor.removeFromParent();
  }
}

function applyNode(obj, node) {
  obj.position.fromArray(node.pos);
  if (node.rot) obj.rotation.fromArray(node.rot);
}
