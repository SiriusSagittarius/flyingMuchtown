import * as THREE from 'three';
import { smootherstep, easeOutBack, easeOutCubic, clamp01, lerp } from './mathx.js';

/**
 * Procedural animation clips (reload, inspect, draw, holster).
 *
 * These are *authored keyframes*, not baked animation data: every key is
 * expressed relative to the weapon's own attachment nodes, so the same timeline
 * drives a carbine, an SMG and a pistol with correct hand positions, and the
 * timing scales with the weapon's reload speed.
 *
 * Channels
 *   weapon : additive pose offset for the whole viewmodel  { p:[x,y,z], r:[rx,ry,rz] }
 *   lhand  : support-hand target in WEAPON space           { p, finger, back, pose }
 *   rhand  : shooting-hand additive offset (thumb work)    { p }
 *   parts  : moving-part drive                             { mag, magHand, charge, bolt, slide, trigger }
 *   events : named beats the weapon system reacts to       { t, name }
 *
 * A key may carry `ease`: 'smooth' (default), 'linear', 'out', 'back'.
 */

const EASE = {
  linear: (t) => t,
  smooth: (t) => smootherstep(0, 1, t),
  out: (t) => easeOutCubic(t),
  back: (t) => easeOutBack(t, 1.4),
};

function sampleTrack(keys, t, out, blend) {
  if (!keys || !keys.length) return false;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const a = keys[i];
  const b = keys[Math.min(keys.length - 1, i + 1)];
  let w = 0;
  if (b !== a) {
    const span = b.t - a.t;
    w = span > 1e-6 ? clamp01((t - a.t) / span) : 1;
    w = (EASE[b.ease] ?? EASE.smooth)(w);
  }
  blend(a, b, w, out);
  return true;
}

export class Clip {
  constructor(name, duration, channels) {
    this.name = name;
    this.duration = duration;
    this.weapon = channels.weapon ?? null;
    this.lhand = channels.lhand ?? null;
    this.rhand = channels.rhand ?? null;
    this.parts = channels.parts ?? null;
    this.events = channels.events ?? [];
  }

  /** Sample into a preallocated result object. */
  sample(t, out) {
    out.active = true;
    // ---- weapon additive pose ----
    if (this.weapon) {
      sampleTrack(this.weapon, t, out, (a, b, w, o) => {
        for (let k = 0; k < 3; k++) {
          o.pos[k] = lerp(a.p?.[k] ?? 0, b.p?.[k] ?? 0, w);
          o.rot[k] = lerp(a.r?.[k] ?? 0, b.r?.[k] ?? 0, w);
        }
      });
    } else {
      out.pos[0] = out.pos[1] = out.pos[2] = 0;
      out.rot[0] = out.rot[1] = out.rot[2] = 0;
    }

    // ---- support hand ----
    if (this.lhand) {
      sampleTrack(this.lhand, t, out, (a, b, w, o) => {
        for (let k = 0; k < 3; k++) {
          o.lhand.pos[k] = lerp(a.p[k], b.p[k], w);
          o.lhand.finger[k] = lerp(a.finger?.[k] ?? 0, b.finger?.[k] ?? 0, w);
          o.lhand.back[k] = lerp(a.back?.[k] ?? 0, b.back?.[k] ?? 0, w);
        }
        o.lhand.pose = w < 0.5 ? a.pose ?? 'wrap' : b.pose ?? 'wrap';
        o.lhand.weight = lerp(a.weight ?? 1, b.weight ?? 1, w);
      });
    } else {
      out.lhand.weight = 0;
    }

    // ---- moving parts ----
    if (this.parts) {
      sampleTrack(this.parts, t, out, (a, b, w, o) => {
        o.parts.mag = lerp(a.mag ?? 0, b.mag ?? 0, w);
        // Sichtbarkeit wird nicht ueberblendet, sondern springt in der Mitte um. Vorher stand
        // hier "... || w < 0.5": zwischen zwei Schluesseln mit magVisible 0 kam das Magazin in
        // der ersten Haelfte jedes Abschnitts wieder zum Vorschein, obwohl die Hand es gerade
        // weggeworfen hatte.
        o.parts.magVisible = (w < 0.5 ? (a.magVisible ?? 1) : (b.magVisible ?? 1)) > 0.5;
        o.parts.charge = lerp(a.charge ?? 0, b.charge ?? 0, w);
        o.parts.bolt = lerp(a.bolt ?? 0, b.bolt ?? 0, w);
        o.parts.slide = lerp(a.slide ?? 0, b.slide ?? 0, w);
        // Armbrustbolzen: wie das Magazin 0 = liegt in der Rinne, 1 = in der Hand.
        o.parts.pfeil = lerp(a.pfeil ?? 0, b.pfeil ?? 0, w);
        o.parts.pfeilVisible = (w < 0.5 ? (a.pfeilVisible ?? 1) : (b.pfeilVisible ?? 1)) > 0.5;
        // Klappwaffe: 0 = Vorderteil zu, 1 = ganz heruntergeklappt.
        o.parts.klappe = lerp(a.klappe ?? 0, b.klappe ?? 0, w);
        // Energiezelle: wie das Magazin 0 = im Lager, 1 = in der Hand.
        o.parts.zelle = lerp(a.zelle ?? 0, b.zelle ?? 0, w);
        o.parts.zelleVisible = (w < 0.5 ? (a.zelleVisible ?? 0) : (b.zelleVisible ?? 0)) > 0.5;
      });
    }
    return out;
  }
}

export function makeSampleResult() {
  return {
    active: false,
    pos: [0, 0, 0],
    rot: [0, 0, 0],
    lhand: { pos: [0, 0, 0], finger: [0, 0, 0], back: [0, 0, 0], pose: 'wrap', weight: 0 },
    parts: { mag: 0, magVisible: true, charge: 0, bolt: 0, slide: 0, pfeil: 0, pfeilVisible: true,
      klappe: 0, zelle: 0, zelleVisible: false },
  };
}

/* ========================================================================== */
/*  clip construction                                                         */
/* ========================================================================== */

const v3 = (x, y, z) => [x, y, z];

/**
 * Wie weit unter dem Magazinsitz das Handgelenk liegt, wenn die Stuetzhand das Magazin haelt.
 * Ein langes Magazin fasst man nicht in der Mitte an, sondern im oberen Drittel - sonst haengt
 * es zu tief und die ganze Hand rutscht beim Nachladen unter den Bildrand (Neon Aurora: 27 cm).
 * clips.js (Handweg) und viewmodel.js (Lage des Magazins in der Hand) muessen denselben Wert
 * benutzen, sonst haelt die Hand ins Leere.
 */
export const magGriff = (magLen) => Math.min(magLen * 0.62, 0.14);

/**
 * Die drei Masse, an denen beim Nachladen einer Armbrust alles haengt - gemessen, nicht geraten:
 *   schiene  Oberkante der Laufschiene. Darauf liegt der Bolzen, darueber laeuft die Sehne.
 *            Die "Bohrung" taugt dafuer nicht: bei der Meshy-Armbrust liegt sie 5 cm tiefer,
 *            mitten im Schaft, und die Hand griff damit ins Holz.
 *   nussZ    die Nuss, in der die gespannte Sehne einrastet - kurz vor dem Abzug.
 *   vornZ    die entspannte Sehne, 22 cm davor (Spannweg einer Armbrust).
 * clips.js (Weg der Hand) und arsenal.js (Lage des Bolzens) muessen dieselben Werte benutzen,
 * sonst greift die Hand neben den Bolzen.
 */
export function armbrustSitz(nodes) {
  const schiene = nodes.rail?.[1] ?? ((nodes.bohrung ?? nodes.muzzle[1]) + 0.05);
  const nussZ = (typeof nodes.griffVorn === 'number' ? nodes.griffVorn : (nodes.sight?.[2] ?? 0) + 0.12) - 0.03;
  return { schiene, nussZ, vornZ: nussZ - 0.3 };
}

/**
 * Build every clip for one weapon from its attachment nodes.
 * `scale` compresses or stretches the whole timeline (weapon reload speed).
 */
export function buildClips(nodes, def) {
  const grip = nodes.gripL;
  // Support-hand orientation while it is holding the weapon.
  const wrapFinger = grip.finger ?? v3(0.82, 0.5, -0.28);
  const wrapBack = grip.back ?? v3(-0.5, 0.32, -0.8);
  const hgP = grip.pos;

  /**
   * Einhandwaffen werden mit EINER Hand gehalten (Sven, 04.12.2026: "einhand waffen sollen
   * auch nur mit einer hand gehalten werden"). Die linke Hand gehoert trotzdem ins Bild,
   * wenn nachgeladen wird - ein Magazin holt niemand mit der Schiesshand. viewmodel.js
   * blendet den Arm aus, solange das Gewicht unter 0,5 liegt.
   */
  const einhand = Boolean(def.einhand);
  const ruheL = einhand ? v3(hgP[0] + 0.05, hgP[1] - 0.3, hgP[2] + 0.14) : hgP;
  const ruhePose = einhand ? 'open' : 'wrap';
  const ruheGew = einhand ? 0 : 1;

  // Magazinwechsel (taktisch und leer): magazinNachladen weiter unten.
  const { reloadTac, reloadEmpty, magGrab } = magazinNachladen(nodes, def, { hgP, wrapFinger, wrapBack, einhand });

  /* ----------------------------------------------------------------- inspect */
  const insp = def.inspectTime ?? 3.0;
  // Einhandwaffen mit Magazin (Pistolen) drehen die Waffe in der Hand und schauen sie von der
  // Seite an (einhandAnschauen); das Messer und die Gewehre behalten die Bewegung hier.
  const inspect = einhand && (def.magSize ?? 1) > 0 ? einhandAnschauen(def) : new Clip('inspect', insp, {
    /* Flying Much, 05.12.2026: ruhiger und mit beiden Haenden an der Waffe.
     * Die alte Bewegung (bis 0.78 rad Gieren und 1.15 rad Rollen) war fuer die Lage weit
     * rechts unten gebaut. In der neuen, mittigen Haltung nach Svens Vorlage schwang sie die
     * Waffe aus dem Bild, die Stuetzhand liess los und stand offen daneben - genau das zeigten
     * Svens Aufnahmen vom 05.12.2026. Jetzt: Waffe zur Seite kippen und herdrehen, damit man
     * erst die linke, dann die rechte Flanke sieht; die linke Hand bleibt am Handschutz
     * (kein eigener lhand-Pfad, also gilt die Griffhaltung aus der Hueftlage weiter). */
    weapon: [
      { t: 0, p: v3(0, 0, 0), r: v3(0, 0, 0) },
      { t: 0.18 * insp, p: v3(-0.018, 0.012, 0.035), r: v3(0.06, -0.28, -0.3) },
      { t: 0.38 * insp, p: v3(-0.02, 0.016, 0.045), r: v3(0.02, -0.34, -0.4) },
      { t: 0.56 * insp, p: v3(0.008, 0.004, 0.035), r: v3(0.1, 0.18, 0.42) },
      { t: 0.74 * insp, p: v3(0.01, 0.0, 0.03), r: v3(0.12, 0.22, 0.5) },
      { t: 0.88 * insp, p: v3(0.0, 0.0, 0.012), r: v3(0.03, -0.05, 0.08) },
      { t: 1 * insp, p: v3(0, 0, 0), r: v3(0, 0, 0), ease: 'out' },
    ],
    lhand: null,
    parts: [
      { t: 0, mag: 0, magVisible: 1 },
      { t: 1 * insp, mag: 0, magVisible: 1 },
    ],
    events: [{ t: 0.995 * insp, name: 'end' }],
  });

  /* -------------------------------------------------------------- draw/holster */
  const drawT = def.drawTime ?? 0.62;
  const draw = new Clip('draw', drawT, {
    weapon: [
      { t: 0, p: v3(0.05, -0.3, 0.14), r: v3(-0.85, 0.5, 0.55) },
      { t: 0.55 * drawT, p: v3(0.01, -0.03, 0.02), r: v3(-0.1, 0.06, 0.06), ease: 'out' },
      { t: 0.78 * drawT, p: v3(-0.004, 0.008, -0.006), r: v3(0.04, -0.02, -0.02) },
      { t: 1 * drawT, p: v3(0, 0, 0), r: v3(0, 0, 0), ease: 'out' },
    ],
    lhand: einhand ? null : [
      { t: 0, p: v3(hgP[0] - 0.02, hgP[1] - 0.09, hgP[2] + 0.06), finger: wrapFinger, back: wrapBack, pose: 'open' },
      { t: 0.6 * drawT, p: hgP, finger: wrapFinger, back: wrapBack, pose: 'wrap', ease: 'out' },
      { t: 1 * drawT, p: hgP, finger: wrapFinger, back: wrapBack, pose: 'wrap' },
    ],
    parts: [{ t: 0, mag: 0, magVisible: 1 }],
    events: [{ t: 0.995 * drawT, name: 'end' }],
  });

  const holT = def.holsterTime ?? 0.4;
  const holster = new Clip('holster', holT, {
    weapon: [
      { t: 0, p: v3(0, 0, 0), r: v3(0, 0, 0) },
      { t: 0.25 * holT, p: v3(0.004, 0.014, -0.01), r: v3(0.08, -0.04, -0.05) },
      { t: 1 * holT, p: v3(0.05, -0.32, 0.15), r: v3(-0.9, 0.55, 0.6), ease: 'out' },
    ],
    lhand: einhand ? null : [
      { t: 0, p: hgP, finger: wrapFinger, back: wrapBack, pose: 'wrap' },
      { t: 1 * holT, p: v3(hgP[0] - 0.02, hgP[1] - 0.1, hgP[2] + 0.07), finger: wrapFinger, back: wrapBack, pose: 'open', ease: 'out' },
    ],
    parts: [{ t: 0, mag: 0, magVisible: 1 }],
    events: [{ t: 0.995 * holT, name: 'end' }],
  });

  // Raygun: kein Magazin, sondern das Vorderteil klappt herunter und eine Zelle kommt hinein.
  if (def.reloadKind === 'klappe') {
    const sp = klappeNachladen(nodes, def, { hgP, wrapFinger, wrapBack, ruheL, ruhePose, ruheGew });
    return { reloadTac: sp, reloadEmpty: sp, inspect, draw, holster };
  }
  // Armbrust: kein Magazin, das man herausziehen koennte - Sehne spannen und Bolzen auflegen.
  if (def.reloadKind === 'armbrust') {
    const sp = armbrustNachladen(nodes, def, hgP, wrapFinger, wrapBack);
    return { reloadTac: sp, reloadEmpty: sp, inspect, draw, holster };
  }
  return { reloadTac, reloadEmpty, inspect, draw, holster, magGrab };
}

/* ========================================================================== */
/*  Magazinwechsel                                                            */
/* ========================================================================== */

/**
 * Nachladen mit Magazin, neu gebaut am 14.12.2026 (Sven: "die waffen nachladefunktion sieht
 * mega scheisse aus"). Im Spiel aufgenommen, was vorher falsch lief: die Waffe rollte nach
 * LINKS (rz +0,5) und gierte nach links. Damit wanderte der Magazinschacht nach rechts unten
 * hinter den rechten Arm, der Arm schob sich riesig ins Bild, und die linke Hand mit dem
 * Magazin war fast die ganze Zeit unsichtbar. An den Pistolen hob "hub" die Waffe 13 cm an,
 * sie flog samt Arm nach rechts oben aus dem Bild.
 *
 * Jetzt:
 *  - Die Ladehaltung wird gerechnet: die Waffe kantet nach RECHTS (Oberseite zur rechten
 *    Schulter, der Schacht zeigt zur linken Hand), und ihr Zusatz p wird so geloest, dass der
 *    Magazinschacht an einer festen Stelle im Bild landet - bei jeder Waffe, egal wo ihr
 *    Schacht im Modell sitzt (loeseLage).
 *  - Das Magazin haengt starr in der Hand (viewmodel.js, magGrab): beim Greifen springt es
 *    nicht, und beim Einsetzen fuehrt die Hand es genau in den Schacht. Kurz vor dem Einsetzen
 *    ist es gekippt und rastet mit einer Drehung um seine Oberkante ein.
 *  - Wege ausserhalb des Bildes (Magazintasche) stehen im Kameraraum und werden umgerechnet,
 *    so liegen sie sicher unter dem Bildrand.
 *  - Stoesse (Magazin raus, rein, Verschluss) sind Federimpulse an den Ereignissen (kick),
 *    damit die Waffe Gewicht hat.
 *  - Leer: das Magazin faellt frei aus dem Schacht (fall, viewmodel.js), die Hand holt sofort
 *    das neue, danach schlaegt sie auf den Verschlussfang. Pistolen lassen das Magazin immer
 *    fallen; leer schnellt danach der Schlitten vor.
 * Geprueft mit pruef/film.html (Spielersicht, 16 Bilder je Clip).
 */
const BILD_W = 1280;
const BILD_H = 720;
const TAN30 = Math.tan(Math.PI / 6);   // viewmodel.js: VM_FOV = 60 Grad senkrecht
const SEITE = BILD_W / BILD_H;

/** Bildpunkt (bezogen auf 1280 x 720) in `tiefe` m vor dem Auge -> Kameraraum. */
function kamPunkt(sx, sy, tiefe) {
  return new THREE.Vector3(
    ((sx / BILD_W) * 2 - 1) * TAN30 * SEITE * tiefe,
    (1 - (sy / BILD_H) * 2) * TAN30 * tiefe,
    -tiefe
  );
}

/** Drehung der Waffe mit dem Clip-Zusatz r - wie viewmodel.js: baseQuat * Euler(r). */
function lageQuat(def, r) {
  const hr = def.hipRot ?? [0, 0, 0];
  return new THREE.Quaternion()
    .setFromEuler(new THREE.Euler(hr[0], hr[1], hr[2], 'XYZ'))
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'XYZ')));
}

/** Zusatz p, der den Waffenpunkt `punkt` bei der Drehung r auf `ziel` (Kameraraum) legt. */
function loeseLage(def, r, punkt, ziel, grenze = 0.16) {
  const hp = def.hipPos ?? [0, 0, 0];
  const v = new THREE.Vector3(punkt[0], punkt[1], punkt[2]).applyQuaternion(lageQuat(def, r));
  const k = (x) => Math.max(-grenze, Math.min(grenze, x));
  return v3(k(ziel.x - v.x - hp[0]), k(ziel.y - v.y - hp[1]), k(ziel.z - v.z - hp[2]));
}

/** Kameraraum -> Waffenraum, waehrend die Waffe in der Lage {p, r} steht. */
function inWaffe(def, lage, kam) {
  const hp = def.hipPos ?? [0, 0, 0];
  const v = kam
    .clone()
    .sub(new THREE.Vector3(hp[0] + lage.p[0], hp[1] + lage.p[1], hp[2] + lage.p[2]))
    .applyQuaternion(lageQuat(def, lage.r).invert());
  return v3(v.x, v.y, v.z);
}

const plus = (a, b) => v3(a[0] + b[0], a[1] + b[1], a[2] + b[2]);
const mal = (a, s) => v3(a[0] * s, a[1] * s, a[2] * s);

function magazinNachladen(nodes, def, o) {
  const { hgP, wrapFinger, wrapBack, einhand } = o;
  const tac = def.reloadTac ?? 2.15;
  const emp = def.reloadEmpty ?? 2.85;
  const seat = nodes.magSeat.pos;
  const sr = nodes.magSeat.rot ?? [0, 0, 0];
  const magLen = nodes.magLen ?? def.magLen ?? 0.2;   // gemessen beim Herausschneiden (arsenal.js)

  // Richtung, in die das Magazin aus dem Schacht gleitet: -Y des Magazins, mit dem Sitz gedreht.
  const ax = new THREE.Vector3(0, -1, 0).applyEuler(new THREE.Euler(sr[0], sr[1], sr[2], 'XYZ'));
  const achse = v3(ax.x, ax.y, ax.z);
  const boden = plus(seat, mal(achse, magLen));

  /**
   * Griff am Magazin. Das Handgelenk liegt unter dem Sitz, die Handflaeche an der linken
   * Flanke, die Finger zeigen nach vorn-oben um die Vorderkante (die Hand ist auf diese Lage
   * eingemessen). Ein Gewehrmagazin wird in der Mitte gefasst (magGriff), ein Pistolenmagazin
   * am Boden - es verschwindet ganz im Griff, und die Handflaeche drueckt es hinein.
   */
  const magFinger = v3(0.1, 0.72, -0.68);
  const magBack = v3(-0.86, 0.34, -0.38);
  const tief = einhand ? magLen + 0.03 : magGriff(magLen);
  const amMag = plus(plus(seat, mal(achse, tief)), v3(0.012, 0, 0.012));
  const griff = { p: amMag, finger: magFinger, back: magBack };

  /** Hand mit Magazin, `d` m aus dem Schacht gezogen und um die Oberkante gekippt/gerollt. */
  const amSchacht = (d, kipp = 0, rollen = 0) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(kipp, 0, rollen, 'XYZ'));
    const rel = new THREE.Vector3(amMag[0] - seat[0], amMag[1] - seat[1], amMag[2] - seat[2]).applyQuaternion(q);
    const f = new THREE.Vector3(magFinger[0], magFinger[1], magFinger[2]).applyQuaternion(q);
    const b = new THREE.Vector3(magBack[0], magBack[1], magBack[2]).applyQuaternion(q);
    return {
      p: plus(plus(seat, v3(rel.x, rel.y, rel.z)), mal(achse, d)),
      finger: v3(f.x, f.y, f.z),
      back: v3(b.x, b.y, b.z),
    };
  };
  const mit = (h, extra) => ({ ...h, ...extra });

  /**
   * Ladehaltung, verglichen mit pruef/lage.html: die Waffe dreht die LINKE Flanke zur Kamera
   * (Muendung nach links, ry +0,5) und hebt die Muendung (rx +0,28), leicht nach rechts
   * gekantet. So liegt sie schraeg von rechts unten nach links oben im Bild, wie in der
   * Seitenansicht: Schacht, Magazin und linke Hand mitten im Bild, der Schaft faellt nach
   * rechts unten weg. Von hinten gesehen (nur kanten und rollen) wirkte das Gewehr dagegen
   * hochkant, und die Hand am Magazin steckte dahinter.
   * Pistole: ebenso die linke Seite zur Kamera, Muendung hoch, der Griffboden zeigt nach
   * links unten zur Hand, die das neue Magazin bringt.
   */
  const rL = einhand ? v3(0.4, 0.12, -0.55) : v3(0.28, 0.5, -0.15);
  const L = einhand
    ? { r: rL, p: loeseLage(def, rL, boden, kamPunkt(660, 540, 0.31)) }
    : { r: rL, p: loeseLage(def, rL, seat, kamPunkt(600, 395, 0.36)) };
  const neben = (l, dp, dr) => ({ p: plus(l.p, dp), r: plus(l.r, dr) });
  // Dem neuen Magazin entgegen: Schacht etwas zur Hand gekippt.
  const L2 = neben(L, v3(0.003, 0.004, -0.003), v3(0.04, -0.02, -0.04));
  // Mehr linke Flanke zur Kamera, fuer den Schlag auf den Verschlussfang.
  const L3 = neben(L, v3(0.004, 0.004, 0), v3(-0.02, 0.08, 0));
  const RUHE = { p: v3(0, 0, 0), r: v3(0, 0, 0) };
  // Ausholen: die Waffe sackt kurz ab und rollt gegen, bevor sie hochkommt.
  const AUSHOLEN = { p: v3(0.004, -0.01, 0.008), r: v3(-0.05, 0.015, 0.04) };
  // Ueberschwingen auf dem Rueckweg in die Ruhelage.
  const NACH = { p: v3(-0.002, 0.004, -0.004), r: v3(0.03, -0.012, -0.035) };

  // Magazintasche links unten am Koerper, sicher unter dem Bildrand (auch die Fingerspitzen).
  const tasche = inWaffe(def, L, kamPunkt(330, 1260, 0.34));
  const tasche2 = inWaffe(def, L, kamPunkt(260, 1230, 0.36));
  // Von dort kommt die Hand mit dem neuen Magazin von links unten herein.
  const herein = inWaffe(def, L2, kamPunkt(470, 930, 0.32));

  /**
   * Verschlussfang (leer): gleich nach dem Einsetzen rutscht die Hand am Magazin 3 cm hoch und
   * drueckt mit dem Daumen von links auf den Fang ueber dem Schacht. Ein Schlag mit der flachen
   * Hand wurde ausprobiert (pruef/film.html): die Hand lag dann gross vor Gehaeuse und Visier.
   */
  const daumenAus = plus(amSchacht(-0.03).p, v3(-0.012, 0, 0));
  const daumen = plus(amSchacht(-0.036).p, v3(0.004, 0, 0));

  // Stoesse (viewmodel.js, kick): p in m, r in rad - so weit schwingt die Waffe aus.
  const STOSS = {
    raus: { p: v3(0, -0.01, 0.002), r: v3(-0.035, 0, 0.02) },
    fall: { p: v3(0, 0.004, 0), r: v3(0.014, 0, -0.012) },
    rein: { p: v3(0, 0.012, 0.004), r: v3(0.05, 0, -0.025) },
    nach: { p: v3(0, 0.004, 0), r: v3(0.015, 0, 0) },
    vor: { p: v3(0, 0.006, 0.016), r: v3(0.07, 0.01, -0.03) },
  };

  const W = (t, l, ease) => ({ t, p: l.p, r: l.r, ...(ease ? { ease } : {}) });
  const H = (t, h, pose, extra = {}) => ({ t, p: h.p, finger: h.finger, back: h.back, pose, ...extra });
  const handguard = { p: hgP, finger: wrapFinger, back: wrapBack };
  const losgelassen = { p: plus(hgP, v3(-0.01, -0.025, 0.03)), finger: wrapFinger, back: wrapBack };
  const nebenMag = (dx, dy, dz) => ({ p: plus(amMag, v3(dx, dy, dz)), finger: magFinger, back: magBack });
  const amMagMit = (p) => ({ p, finger: magFinger, back: magBack });
  const inTasche = amMagMit(tasche);
  const inTasche2 = amMagMit(tasche2);
  const kommt = amMagMit(herein);
  // Leichtes Nachgeben der Waffe, waehrend die Hand unten das Magazin holt
  const DRIFT = neben(L, v3(0.002, 0.002, 0), v3(0.01, -0.01, -0.02));

  let reloadTac;
  let reloadEmpty;

  if (!einhand) {
    /* ------------------------------------------- Gewehr, taktisch (Magazin behalten) */
    const d = tac;
    reloadTac = new Clip('reloadTac', d, {
      weapon: [
        W(0, RUHE),
        W(0.05 * d, AUSHOLEN),
        W(0.17 * d, L, 'back'),
        W(0.24 * d, neben(L, v3(0, -0.006, 0.002), v3(-0.015, 0, 0.01))),
        W(0.34 * d, L),
        W(0.48 * d, DRIFT),
        W(0.58 * d, L2),
        W(0.67 * d, L2),
        W(0.76 * d, L),
        W(0.92 * d, NACH, 'out'),
        W(d, RUHE),
      ],
      lhand: [
        H(0, handguard, 'wrap'),
        H(0.05 * d, losgelassen, 'open'),
        H(0.15 * d, nebenMag(-0.03, -0.02, 0.01), 'open', { ease: 'out' }),
        H(0.19 * d, griff, 'pinch'),
        H(0.215 * d, griff, 'pinch'),
        H(0.28 * d, amSchacht(0.07, 0.05), 'pinch', { ease: 'out' }),
        H(0.34 * d, amSchacht(0.11, 0.25, 0.1), 'pinch'),
        H(0.42 * d, inTasche, 'pinch'),
        H(0.48 * d, inTasche2, 'pinch'),
        H(0.54 * d, kommt, 'pinch', { ease: 'out' }),
        H(0.595 * d, amSchacht(0.06, -0.22, 0.05), 'pinch'),
        H(0.64 * d, amSchacht(0.012, -0.04), 'pinch'),
        H(0.665 * d, amSchacht(0, 0), 'pinch', { ease: 'linear' }),
        H(0.69 * d, amSchacht(-0.006, 0), 'pinch'),
        H(0.72 * d, nebenMag(-0.03, -0.03, 0.01), 'open'),
        H(0.88 * d, handguard, 'wrap', { ease: 'out' }),
        H(d, handguard, 'wrap'),
      ],
      parts: [
        { t: 0, mag: 0, magVisible: 1 },
        { t: 0.19 * d, mag: 0, magVisible: 1 },
        { t: 0.1905 * d, mag: 1, magVisible: 1 },
        { t: 0.665 * d, mag: 1, magVisible: 1 },
        { t: 0.6655 * d, mag: 0, magVisible: 1 },
        { t: d, mag: 0, magVisible: 1 },
      ],
      events: [
        { t: 0.02 * d, name: 'start' },
        { t: 0.215 * d, name: 'magout', kick: STOSS.raus },
        { t: 0.665 * d, name: 'magin', kick: STOSS.rein },
        { t: 0.69 * d, name: 'slap', kick: STOSS.nach },
        { t: 0.995 * d, name: 'end' },
      ],
    });

    /* ------------------- Gewehr, leer: Magazin faellt, neues rein, Daumen auf den Fang */
    const e = emp;
    reloadEmpty = new Clip('reloadEmpty', e, {
      weapon: [
        W(0, RUHE),
        W(0.04 * e, AUSHOLEN),
        W(0.13 * e, L, 'back'),
        W(0.32 * e, DRIFT),
        W(0.46 * e, L2),
        W(0.58 * e, L2),
        W(0.64 * e, L3),
        W(0.72 * e, L3),
        W(0.9 * e, NACH, 'out'),
        W(e, RUHE),
      ],
      lhand: [
        H(0, handguard, 'wrap'),
        H(0.04 * e, losgelassen, 'open'),
        H(0.1 * e, nebenMag(-0.035, -0.03, 0.02), 'open', { ease: 'out' }),
        H(0.2 * e, inTasche, 'open'),
        H(0.27 * e, inTasche2, 'pinch'),
        H(0.38 * e, kommt, 'pinch', { ease: 'out' }),
        H(0.45 * e, amSchacht(0.06, -0.22, 0.05), 'pinch'),
        H(0.52 * e, amSchacht(0.012, -0.04), 'pinch'),
        H(0.56 * e, amSchacht(0, 0), 'pinch', { ease: 'linear' }),
        H(0.58 * e, amSchacht(-0.006, 0), 'pinch'),
        H(0.63 * e, amMagMit(daumenAus), 'pinch'),
        H(0.675 * e, amMagMit(daumenAus), 'pinch'),
        H(0.69 * e, amMagMit(daumen), 'pinch', { ease: 'linear' }),
        H(0.72 * e, amMagMit(daumenAus), 'open'),
        H(0.88 * e, handguard, 'wrap', { ease: 'out' }),
        H(e, handguard, 'wrap'),
      ],
      parts: [
        { t: 0, mag: 0, magVisible: 1, bolt: 1, slide: 1 },
        { t: 0.1 * e, mag: 0, magVisible: 1, bolt: 1, slide: 1 },
        { t: 0.1005 * e, mag: 0, magVisible: 0, bolt: 1, slide: 1 },
        // Das neue Magazin liegt in der Hand, solange sie unter dem Bildrand ist.
        { t: 0.235 * e, mag: 0, magVisible: 0, bolt: 1, slide: 1 },
        { t: 0.2355 * e, mag: 1, magVisible: 1, bolt: 1, slide: 1 },
        { t: 0.56 * e, mag: 1, magVisible: 1, bolt: 1, slide: 1 },
        { t: 0.5605 * e, mag: 0, magVisible: 1, bolt: 1, slide: 1 },
        { t: 0.69 * e, mag: 0, magVisible: 1, bolt: 1, slide: 1 },
        { t: 0.7 * e, mag: 0, magVisible: 1, bolt: 0, slide: 0, ease: 'linear' },
        { t: e, mag: 0, magVisible: 1, bolt: 0, slide: 0 },
      ],
      events: [
        { t: 0.02 * e, name: 'start' },
        { t: 0.1 * e, name: 'magout', kick: STOSS.fall, fall: true },
        { t: 0.56 * e, name: 'magin', kick: STOSS.rein },
        { t: 0.58 * e, name: 'slap', kick: STOSS.nach },
        { t: 0.69 * e, name: 'boltrelease', kick: STOSS.vor },
        { t: 0.995 * e, name: 'end' },
      ],
    });
  } else {
    /* ------------- Pistole: Magazin faellt, die linke Hand bringt das neue von unten */
    const pistole = (name, d, leer) => new Clip(name, d, {
      weapon: [
        W(0, RUHE),
        W(0.05 * d, AUSHOLEN),
        W(0.17 * d, L, 'back'),
        W(0.4 * d, neben(L, v3(0.002, 0.002, 0), v3(0.01, -0.01, -0.02))),
        W(0.48 * d, L2),
        W(0.56 * d, L2),
        W(0.64 * d, leer ? L : neben(L, v3(0, 0, 0), v3(0.02, 0, 0.02))),
        W(0.82 * d, NACH, 'out'),
        W(d, RUHE),
      ],
      lhand: [
        H(0, inTasche, 'pinch', { weight: 0 }),
        H(0.16 * d, inTasche, 'pinch', { weight: 0 }),
        H(0.17 * d, inTasche, 'pinch'),
        H(0.32 * d, kommt, 'pinch', { ease: 'out' }),
        H(0.41 * d, amSchacht(0.05, -0.2, 0.05), 'pinch'),
        H(0.48 * d, amSchacht(0.01, -0.03), 'pinch'),
        H(0.51 * d, amSchacht(0, 0), 'pinch', { ease: 'linear' }),
        H(0.54 * d, amSchacht(-0.006, 0), 'pinch'),
        H(0.6 * d, nebenMag(-0.03, -0.04, 0.02), 'open'),
        H(0.74 * d, inTasche, 'open'),
        H(0.75 * d, inTasche, 'open', { weight: 0 }),
        H(d, inTasche, 'open', { weight: 0 }),
      ],
      parts: [
        { t: 0, mag: 0, magVisible: 1, slide: leer ? 1 : 0, bolt: leer ? 1 : 0 },
        { t: 0.12 * d, mag: 0, magVisible: 1, slide: leer ? 1 : 0, bolt: leer ? 1 : 0 },
        { t: 0.1205 * d, mag: 0, magVisible: 0, slide: leer ? 1 : 0, bolt: leer ? 1 : 0 },
        { t: 0.17 * d, mag: 0, magVisible: 0, slide: leer ? 1 : 0, bolt: leer ? 1 : 0 },
        { t: 0.1705 * d, mag: 1, magVisible: 1, slide: leer ? 1 : 0, bolt: leer ? 1 : 0 },
        { t: 0.51 * d, mag: 1, magVisible: 1, slide: leer ? 1 : 0, bolt: leer ? 1 : 0 },
        { t: 0.5105 * d, mag: 0, magVisible: 1, slide: leer ? 1 : 0, bolt: leer ? 1 : 0 },
        { t: 0.64 * d, mag: 0, magVisible: 1, slide: leer ? 1 : 0, bolt: leer ? 1 : 0 },
        { t: 0.65 * d, mag: 0, magVisible: 1, slide: 0, bolt: 0, ease: 'linear' },
        { t: d, mag: 0, magVisible: 1, slide: 0, bolt: 0 },
      ],
      events: [
        { t: 0.02 * d, name: 'start' },
        { t: 0.12 * d, name: 'magout', kick: STOSS.fall, fall: true },
        { t: 0.51 * d, name: 'magin', kick: STOSS.rein },
        { t: 0.54 * d, name: 'slap', kick: STOSS.nach },
        ...(leer ? [{ t: 0.64 * d, name: 'boltrelease', kick: STOSS.vor }] : []),
        { t: 0.995 * d, name: 'end' },
      ],
    });
    reloadTac = pistole('reloadTac', tac, false);
    reloadEmpty = pistole('reloadEmpty', emp, true);
  }

  return { reloadTac, reloadEmpty, magGrab: griff };
}

/**
 * Anschauen einer Einhandwaffe, wenn der Spieler eine Weile nichts tut (arsenal.js,
 * IDLE_INSPECT_AFTER). Sven, 09.12.2026: "stell dir vor, du zielst nach vorne, dann drehst du die
 * Hand um 90 Grad und ziehst das untere Ende an die Brust, so dass du die gesamte Waffe siehst,
 * wie sie in der Hand liegt."
 * Also zwei Schritte: erst die Hand nach aussen drehen (Handflaeche nach oben; die Waffe rollt
 * um ihren Lauf, der Griff zeigt nach links), dann das hintere Ende mit Hand und Unterarm zur
 * Brust ziehen - die Muendung kommt hoch, die linke Seite der Waffe steht zum Auge, der Unterarm
 * geht nach unten aus dem Bild. Dort ein Moment Ruhe mit etwas Drehen, dann zurueck.
 *
 * Die Schluessel sind Lagen im Kameraraum: Drehung als kippen (um x, zur Brust), gieren (um y),
 * rollen (um den Lauf), Ort als Abstand zur Hueftlage. Der Clip braucht aber den Zusatz zur
 * Hueftlage (viewmodel.js: Lage = hipPos + p, Drehung = hipRot * r), der wird hier gerechnet.
 * Nachgerechnet mit der Spielkamera (60 Grad, 16:9) an der H-9: in der Mitte steht die Waffe
 * aufrecht rechts unter dem Fadenkreuz und nimmt gut 40 % der Bildhoehe ein, die Hand am Griff
 * ist ganz zu sehen, das Handgelenk liegt knapp unter dem Bildrand.
 */
const ANSCHAUEN = [
  // Anteil der Dauer, Ort zur Hueftlage (m), kippen, gieren, rollen (rad)
  [0.19, [-0.01, 0.01, 0.05], 0.12, 0, -1.45],    // Hand gedreht, Waffe liegt auf der Seite
  [0.36, [0.005, -0.005, 0.11], 0.95, 0, -1.57],  // unteres Ende an der Brust, Muendung oben
  [0.52, [0.0, -0.001, 0.115], 1.02, 0.12, -1.6],
  [0.68, [0.003, -0.005, 0.108], 0.92, -0.06, -1.53],
  [0.84, [-0.005, 0.005, 0.05], 0.25, 0, -0.6],   // auf dem Rueckweg
];
function einhandAnschauen(def) {
  const d = Math.max(def.inspectTime ?? 2.6, 4.6);
  const hr = def.hipRot ?? [0, 0, 0];
  const basisInv = new THREE.Quaternion().setFromEuler(new THREE.Euler(hr[0], hr[1], hr[2], 'XYZ')).invert();
  const q = new THREE.Quaternion();
  const qy = new THREE.Quaternion();
  const qz = new THREE.Quaternion();
  const e = new THREE.Euler();
  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  const weapon = [{ t: 0, p: v3(0, 0, 0), r: v3(0, 0, 0) }];
  for (const [t, ort, kippen, gieren, rollen] of ANSCHAUEN) {
    q.setFromAxisAngle(X, kippen).multiply(qy.setFromAxisAngle(Y, gieren)).multiply(qz.setFromAxisAngle(Z, rollen));
    q.premultiply(basisInv);
    e.setFromQuaternion(q, 'XYZ');
    weapon.push({ t: t * d, p: v3(ort[0], ort[1], ort[2]), r: v3(e.x, e.y, e.z) });
  }
  weapon.push({ t: d, p: v3(0, 0, 0), r: v3(0, 0, 0), ease: 'out' });
  return new Clip('inspect', d, {
    weapon,
    lhand: null,
    parts: [
      { t: 0, mag: 0, magVisible: 1 },
      { t: d, mag: 0, magVisible: 1 },
    ],
    events: [{ t: 0.995 * d, name: 'end' }],
  });
}

/**
 * Nachladen einer Klappwaffe (Raygun).

 *
 * Sven, 05.12.2026: "der vordere teil der waffe kann runtergeklappt werden so das man
 * eine energiezelle reinmachen und wieder zuklappen kann damit die geladen ist."
 *
 * Ablauf: die Stuetzhand kommt von unten ins Bild, greift das Vorderteil oben vorn
 * und zieht es um sein Scharnier nach unten; dabei folgt sie der Klappe wirklich —
 * der zweite Griffpunkt ist der erste, um das Scharnier gedreht, nicht geschaetzt.
 * Dann holt sie unter dem Bildrand eine Zelle, legt sie ins offene Lager und klappt
 * das Vorderteil wieder zu.
 *
 * Sven, 13.12.2026, mit einem Foto der Strahlenkanone: "mit der linken Hand aufklappen,
 * dann die Batterie einstecken und wieder zuklappen." Seitdem ist die Zelle eine
 * richtige Batterie (arsenal.js, baueZelle), sie kommt aus der Tasche links unten und
 * wird laengs in die Oeffnung des heruntergeklappten Vorderteils geschoben.
 *
 * Alle Punkte kommen aus gemessenen Knoten (Scharnier, Klappenspitze, Bohrung,
 * Zellenlager), damit der Weg zu jeder Klappwaffe passt und nicht nur zu dieser.
 */
function klappeNachladen(nodes, def, o) {
  const d = def.reloadEmpty ?? 2.6;
  const achse = nodes.klappeAchse?.pos ?? v3(0, 0, nodes.muzzle[2] * 0.45);
  const winkel = nodes.klappeWinkel ?? -0.85;
  const bohrung = nodes.bohrung ?? nodes.muzzle[1];
  const spitze = nodes.klappeSpitze ?? nodes.muzzle[2];
  const sitz = nodes.zelleSitz?.pos ?? v3(0, bohrung - 0.004, achse[2] - 0.028);
  // Steckt die Batterie im Vorderteil (arsenal.js, baueZelle), klappt ihr Sitz mit herunter.
  const imVorderteil = Boolean(nodes.zelleImKlappe);

  /** Ein Punkt der Klappe, um das Scharnier gedreht (t = 0 zu, 1 ganz offen). */
  const dreh = (p, t) => {
    const a = winkel * t, c = Math.cos(a), s = Math.sin(a);
    const dy = p[1] - achse[1], dz = p[2] - achse[2];
    return v3(p[0], achse[1] + dy * c - dz * s, achse[2] + dy * s + dz * c);
  };
  /** Eine Richtung der Klappe, ebenso gedreht. */
  const drehR = (r, t) => {
    const a = winkel * t, c = Math.cos(a), s = Math.sin(a);
    return v3(r[0], r[1] * c - r[2] * s, r[1] * s + r[2] * c);
  };
  // Gegriffen wird oben auf der Klappe, auf halber Laenge zwischen Scharnier und Spitze.
  const greifZu = v3(0, bohrung + 0.022, (achse[2] + spitze) / 2);
  const greifAuf = dreh(greifZu, 1);
  // Die Finger zeigen nach vorn-unten auf die Oberseite der Klappe.
  const klapFinger = v3(0.2, -0.78, -0.59);
  const klapBack = v3(-0.06, 0.62, -0.78);
  /**
   * Batterie einstecken (Sven, 13.12.2026, nach einem Foto): laengs, mit der Spitze voran in
   * die Oeffnung des heruntergeklappten Vorderteils. Die Finger zeigen dabei in Richtung der
   * Batterie-Achse (= -Z des Vorderteils, mit ihm gedreht: nach vorn-unten), der Handruecken
   * steht senkrecht dazu nach oben-vorn. Bei der alten Zelle (ohne zelleImKlappe) wie bisher.
   */
  const zelFinger = imVorderteil ? drehR(v3(0.1, 0, -1), 1) : v3(0.12, -0.5, -0.86);
  const zelBack = imVorderteil ? drehR(v3(0, 1, 0), 1) : v3(-0.08, 0.84, -0.53);
  const lang = Math.hypot(zelFinger[0], zelFinger[1], zelFinger[2]);
  const fN = v3(zelFinger[0] / lang, zelFinger[1] / lang, zelFinger[2] / lang);
  const sitzAuf = imVorderteil ? dreh(sitz, 1) : sitz;
  /**
   * Der Clip steuert das HANDGELENK, nicht die Batterie: die liegt 5,5 cm weiter in
   * Fingerrichtung und 1 cm unter der Handflaeche, also gegen den Handruecken
   * (viewmodel.js, _updateParts). Das Gelenk um genau das zurueckversetzen, dann landet
   * die Batterie im Sitz statt 5,5 cm davor.
   */
  const amLager = v3(
    sitzAuf[0] - 0.055 * fN[0] + 0.01 * zelBack[0],
    sitzAuf[1] - 0.055 * fN[1] + 0.01 * zelBack[1],
    sitzAuf[2] - 0.055 * fN[2] + 0.01 * zelBack[2],
  );
  // Vor dem Einschieben: dieselbe Lage, 5 cm entlang der Batterie-Achse aus der Oeffnung heraus.
  const vorLager = imVorderteil
    ? v3(amLager[0] - 0.05 * fN[0], amLager[1] - 0.05 * fN[1], amLager[2] - 0.05 * fN[2])
    : v3(amLager[0], amLager[1] + 0.03, amLager[2]);
  // Die Batterie kommt aus der Tasche links unten, ausserhalb des Bildes.
  const holen = imVorderteil
    ? v3(o.hgP[0] - 0.06, bohrung - 0.34, achse[2] + 0.14)
    : v3(o.hgP[0] + 0.13, bohrung - 0.3, achse[2] + 0.12);

  return new Clip('reloadEmpty', d, {
    // Die Waffe kommt hoch und dreht sich etwas auf die Seite: so schaut der Spieler
    // von oben schraeg in das offene Lager statt von hinten auf den Gehaeuseruecken.
    weapon: [
      { t: 0, p: v3(0, 0, 0), r: v3(0, 0, 0) },
      { t: 0.14 * d, p: v3(0.012, 0.055, -0.06), r: v3(-0.12, 0.26, 0.42) },
      { t: 0.5 * d, p: v3(0.014, 0.06, -0.065), r: v3(-0.1, 0.28, 0.46) },
      { t: 0.84 * d, p: v3(0.01, 0.05, -0.055), r: v3(-0.08, 0.22, 0.38) },
      { t: 0.9 * d, p: v3(0.006, 0.02, -0.02), r: v3(-0.03, 0.12, 0.2), ease: 'back' },
      { t: 1 * d, p: v3(0, 0, 0), r: v3(0, 0, 0), ease: 'out' },
    ],
    lhand: [
      { t: 0, p: o.ruheL, finger: o.wrapFinger, back: o.wrapBack, pose: o.ruhePose, weight: o.ruheGew },
      { t: 0.1 * d, p: v3(greifZu[0], greifZu[1] + 0.025, greifZu[2]), finger: klapFinger, back: klapBack, pose: 'open' },
      { t: 0.16 * d, p: greifZu, finger: klapFinger, back: klapBack, pose: 'pinch' },
      { t: 0.3 * d, p: greifAuf, finger: klapFinger, back: klapBack, pose: 'pinch', ease: 'linear' },
      { t: 0.36 * d, p: greifAuf, finger: klapFinger, back: klapBack, pose: 'open' },
      { t: 0.45 * d, p: holen, finger: zelFinger, back: zelBack, pose: 'open', ease: 'out' },
      { t: 0.52 * d, p: holen, finger: zelFinger, back: zelBack, pose: 'pinch' },
      { t: 0.63 * d, p: vorLager, finger: zelFinger, back: zelBack, pose: 'pinch', ease: 'out' },
      { t: 0.71 * d, p: amLager, finger: zelFinger, back: zelBack, pose: 'pinch', ease: 'linear' },   // einschieben
      { t: 0.76 * d, p: amLager, finger: zelFinger, back: zelBack, pose: 'open' },
      { t: 0.82 * d, p: greifAuf, finger: klapFinger, back: klapBack, pose: 'open' },
      { t: 0.86 * d, p: greifAuf, finger: klapFinger, back: klapBack, pose: 'pinch' },
      { t: 0.94 * d, p: greifZu, finger: klapFinger, back: klapBack, pose: 'pinch', ease: 'linear' },
      { t: 0.97 * d, p: greifZu, finger: klapFinger, back: klapBack, pose: 'open' },
      { t: 1 * d, p: o.ruheL, finger: o.wrapFinger, back: o.wrapBack, pose: o.ruhePose, weight: o.ruheGew, ease: 'out' },
    ],
    parts: imVorderteil ? [
      { t: 0, klappe: 0, zelle: 0, zelleVisible: 0 },
      { t: 0.16 * d, klappe: 0, zelle: 0, zelleVisible: 0 },
      { t: 0.3 * d, klappe: 1, zelle: 0, zelleVisible: 0, ease: 'linear' },
      { t: 0.5 * d, klappe: 1, zelle: 0, zelleVisible: 0 },
      // Der Sprung "steckt im Vorderteil" -> "liegt in der Hand" faellt in die Zeit, in der
      // die Batterie unsichtbar ist: die Hand ist unter dem Bildrand und holt sie.
      { t: 0.53 * d, klappe: 1, zelle: 1, zelleVisible: 0 },
      { t: 0.56 * d, klappe: 1, zelle: 1, zelleVisible: 1 },
      // Bis zum Ende des Einschiebens in der Hand; dort sind Hand- und Sitzlage dieselbe.
      { t: 0.71 * d, klappe: 1, zelle: 1, zelleVisible: 1 },
      { t: 0.73 * d, klappe: 1, zelle: 0, zelleVisible: 1 },
      { t: 0.86 * d, klappe: 1, zelle: 0, zelleVisible: 1 },
      // Die Batterie dreht beim Zuklappen im Vorderteil mit (viewmodel.js); zu ist sie im Gehaeuse.
      { t: 0.94 * d, klappe: 0, zelle: 0, zelleVisible: 1, ease: 'linear' },
      { t: 0.95 * d, klappe: 0, zelle: 0, zelleVisible: 0 },
      { t: 1 * d, klappe: 0, zelle: 0, zelleVisible: 0 },
    ] : [
      { t: 0, klappe: 0, zelle: 0, zelleVisible: 0 },
      { t: 0.16 * d, klappe: 0, zelle: 0, zelleVisible: 0 },
      { t: 0.3 * d, klappe: 1, zelle: 0, zelleVisible: 0, ease: 'linear' },
      { t: 0.5 * d, klappe: 1, zelle: 0, zelleVisible: 0 },
      { t: 0.53 * d, klappe: 1, zelle: 1, zelleVisible: 0 },
      { t: 0.56 * d, klappe: 1, zelle: 1, zelleVisible: 1 },
      { t: 0.71 * d, klappe: 1, zelle: 1, zelleVisible: 1, ease: 'out' },
      { t: 0.74 * d, klappe: 1, zelle: 0, zelleVisible: 1 },
      { t: 0.88 * d, klappe: 0.78, zelle: 0, zelleVisible: 1, ease: 'linear' },
      { t: 0.94 * d, klappe: 0, zelle: 0, zelleVisible: 0 },
      { t: 1 * d, klappe: 0, zelle: 0, zelleVisible: 0 },
    ],
    events: [
      { t: 0.02 * d, name: 'start' },
      { t: 0.3 * d, name: 'magout' },
      { t: 0.72 * d, name: 'magin' },
      { t: 0.94 * d, name: 'charge' },
      { t: 0.995 * d, name: 'end' },
    ],
  });
}

/**
 * Nachladen einer Armbrust.
 *
 * Bis 04.12.2026 lief hier der Magazinwechsel der Gewehre: die Hand griff unter den Schaft,
 * zog ein Magazin heraus, das es nicht gibt, und steckte ein neues hinein (Sven: "die
 * armbrust laedt komisch"). Richtig ist: die Stuetzhand hakt die Sehne vorn an der Schiene
 * ein, zieht sie bis zur Nuss zurueck - dabei kippt der Bogen nach unten, wie beim Spannen
 * gegen den Koerper -, holt dann einen Bolzen vom Koecher und legt ihn in die Rinne.
 *
 * Alle Punkte kommen aus gemessenen Knoten (Laufschiene, Muendung, Kimme, Stuetzhand),
 * damit der Weg zu jeder Armbrust passt und nicht nur zum einen Modell.
 */
function armbrustNachladen(nodes, def, hgP, wrapFinger, wrapBack) {
  const d = def.reloadEmpty ?? 2.85;
  const { schiene, nussZ, vornZ } = armbrustSitz(nodes);
  // Die Finger zeigen nach vorn-unten zur Sehne. Das Handgelenk - und nur das steuert der
  // Clip - liegt dadurch 14 cm HINTER dem Griffpunkt und 4 cm darueber, sonst steckt die
  // halbe Hand in der Schiene.
  // Die Hand greift von LINKS NEBEN die Schiene nach schraeg rechts-unten auf die Sehne.
  // Vorher lag das Handgelenk auf der Mittellinie: dann kommt der Unterarm von der linken
  // Schulter quer durchs ganze Bild und deckt die Armbrust zu. Jetzt steht es 5,5 cm links
  // und 3,5 cm ueber der Schiene, die Fingerspitzen landen 14 cm weiter genau auf der Mitte
  // in Schienenhoehe (nachgerechnet: Spitze = Gelenk + 0,14 * Fingerrichtung).
  const hakFinger = v3(0.42, -0.26, -0.87);
  const hakBack = v3(0.12, 0.95, -0.22);
  const hak = (z, dy = 0) => v3(-0.055, schiene + 0.035 + dy, z + 0.12);
  // Bis zur Nuss zieht die Hand nicht sichtbar durch: die Nuss sitzt 20 cm vor dem Auge,
  // dort deckt der Unterarm das halbe Bild zu. Sichtbar sind die ersten 18 cm des Spannwegs,
  // die letzten 12 cm passieren hinter dem unteren Bildrand - die Sehne im Modell bewegt
  // sich ohnehin nicht mit, der Spieler sieht den Zug, nicht das Einrasten.
  const greif = nussZ - 0.12;
  const koecher = v3(hgP[0] + 0.16, schiene - 0.34, nussZ + 0.1);

  return new Clip('reloadEmpty', d, {
    weapon: [
      { t: 0, p: v3(0, 0, 0), r: v3(0, 0, 0) },
      // Der Bogen kippt nach unten weg: so schaut der Spieler von oben auf die Schiene,
      // auf der die ganze Arbeit stattfindet, statt von hinten auf die Bogenarme.
      // Die Armbrust kommt hoch und kippt nach vorn-unten weg: so schaut der Spieler von
      // oben auf die Schiene, auf der die ganze Arbeit stattfindet, statt von hinten auf
      // die Bogenarme. Ohne das Anheben liegt die Schiene am unteren Bildrand (geprueft mit
      // pruef/nachladen.html?nur=stylized_crossbow&ich=1).
      // ... und sie geht dabei 12 cm von der Kamera weg (-z). Ohne das zieht die Hand die
      // Sehne bis 28 cm vors Auge, und der Unterarm deckt das halbe Bild zu (geprueft:
      // bei 1200 ms war von der Armbrust nichts mehr zu sehen). Weiter weg heisst zugleich:
      // die Armbrust steht beim Spannen vom Koerper abgestuetzt vor einem, wie in echt.
      // Nachgerechnet statt geraten: der Kolben steht 20 cm hinter dem Griff, also nur 10 cm
      // vor dem Auge. Jedes Kippen der Muendung nach unten schwenkt ihn nach oben mitten ins
      // Bild (bei Neigung -0,36 lag er bei y -0,02, der Bildrand bei -0,135 - er fuellte das
      // halbe Bild). Darum: kaum neigen, 5 cm anheben, 8 cm von der Kamera weg. Damit bleibt
      // der Kolben bei y -0,127 unter dem Bildrand und die Schiene liegt frei.
      { t: 0.12 * d, p: v3(0.012, 0.05, -0.08), r: v3(-0.04, 0.14, 0.18) },
      { t: 0.46 * d, p: v3(0.014, 0.055, -0.085), r: v3(-0.05, 0.16, 0.2) },
      { t: 0.54 * d, p: v3(0.01, 0.05, -0.08), r: v3(-0.03, 0.12, 0.16), ease: 'back' },
      { t: 0.86 * d, p: v3(0.008, 0.045, -0.075), r: v3(-0.02, 0.1, 0.14) },
      { t: 1 * d, p: v3(0, 0, 0), r: v3(0, 0, 0), ease: 'out' },
    ],
    lhand: [
      { t: 0, p: hgP, finger: wrapFinger, back: wrapBack, pose: 'wrap' },
      { t: 0.1 * d, p: hak(vornZ, 0.03), finger: hakFinger, back: hakBack, pose: 'open' },
      { t: 0.17 * d, p: hak(vornZ), finger: hakFinger, back: hakBack, pose: 'pinch' },
      { t: 0.46 * d, p: hak(greif), finger: hakFinger, back: hakBack, pose: 'pinch', ease: 'linear' },
      { t: 0.53 * d, p: hak(greif), finger: hakFinger, back: hakBack, pose: 'open' },
      { t: 0.61 * d, p: koecher, finger: hakFinger, back: hakBack, pose: 'open', ease: 'out' },
      { t: 0.69 * d, p: koecher, finger: hakFinger, back: hakBack, pose: 'pinch' },
      { t: 0.81 * d, p: hak(greif, 0.05), finger: hakFinger, back: hakBack, pose: 'pinch', ease: 'out' },
      { t: 0.87 * d, p: hak(greif), finger: hakFinger, back: hakBack, pose: 'pinch' },
      { t: 0.91 * d, p: hak(greif - 0.05), finger: hakFinger, back: hakBack, pose: 'pinch', ease: 'linear' },
      { t: 0.94 * d, p: hak(greif - 0.05), finger: hakFinger, back: hakBack, pose: 'open' },
      { t: 1 * d, p: hgP, finger: wrapFinger, back: wrapBack, pose: 'wrap', ease: 'out' },
    ],
    parts: [
      // Der Bolzen ist weg, bis die Hand unten am Koecher einen neuen greift. Der Sprung
      // von "Rinne" auf "in der Hand" faellt in die Zeit, in der er unsichtbar ist.
      { t: 0, pfeil: 0, pfeilVisible: 0 },
      { t: 0.6 * d, pfeil: 0, pfeilVisible: 0 },
      { t: 0.66 * d, pfeil: 1, pfeilVisible: 0 },
      { t: 0.7 * d, pfeil: 1, pfeilVisible: 1 },
      { t: 0.87 * d, pfeil: 1, pfeilVisible: 1, ease: 'out' },
      { t: 0.92 * d, pfeil: 0, pfeilVisible: 1 },
      { t: 1 * d, pfeil: 0, pfeilVisible: 1 },
    ],
    events: [
      { t: 0.04 * d, name: 'start' },
      { t: 0.17 * d, name: 'magout' },
      { t: 0.52 * d, name: 'charge' },
      { t: 0.88 * d, name: 'magin' },
      { t: 0.995 * d, name: 'end' },
    ],
  });
}
