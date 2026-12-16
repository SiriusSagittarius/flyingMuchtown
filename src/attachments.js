// Aufsaetze (Visiere, Muendungsteile, Griffe, Lampen, Magazine) an eine Waffe stecken.
//
// Die Modelle kommen aus assets/models/attachments/ und liegen alle unterschiedlich im Raum:
// die Visiere quer, die Magazine aufrecht, das krumme AK-Magazin flach. Diese Datei richtet
// sie nach einer Regel je Bauart aus und setzt sie an den Steckpunkt der Waffe.
//
// Massstab ist echtes Geraet, nicht Augenmass:
//   - Picatinny-Schiene: das Visier sitzt AUF der Schiene, die optische Achse landet dadurch
//     rund 35-40 mm ueber der Laufachse. Genau das ergibt sich hier von selbst, weil die
//     Unterkante des Visiers auf die gemessene Gehaeuseoberkante gesetzt wird.
//   - Schalldaempfer: 15-20 cm lang, sitzt mit der Hinterkante an der Muendung, auf der Laufachse.
//   - Frontgriff: 10-12 cm, haengt unter dem Handschutz nach unten.
//   - Rotpunktvisier: 6-8 cm lang, Holovisier 10-12 cm, Zielfernrohr 25-30 cm.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

/* ---------------------------------------------------------------------------------------------- */
/*  Plaetze, Auswahl und Wirkung (Waffenkammer und Spiel)                                         */
/* ---------------------------------------------------------------------------------------------- */

/** Steckplaetze in der Reihenfolge der Waffenkammer. typ = Bauart im Manifest. */
export const PLAETZE = [
  { id: 'visier', name: 'Visier', typ: 'sight' },
  { id: 'muendung', name: 'Mündung', typ: 'muzzle' },
  { id: 'unterlauf', name: 'Unterlauf', typ: 'grip' },
  { id: 'seite', name: 'Seitenschiene', typ: 'light' },
];

/**
 * Geplant, aber ohne Modell: steht in der Waffenkammer gesperrt da, damit man sieht, was kommt.
 * Sobald es ein Modell gibt, wandert der Eintrag ins Manifest unter "attachments".
 */
export const GEPLANT = [
  { id: 'granatwerfer', label: 'Granatwerfer', platz: 'unterlauf', grund: 'Modell fehlt noch' },
  { id: 'flammenwerfer', label: 'Flammenwerfer', platz: 'unterlauf', grund: 'Modell fehlt noch' },
];

/**
 * Was ein Aufsatz im Spiel aendert - nur, was es wirklich gibt:
 *   rueckstoss  Faktor-Aenderung (-0.2 = 20 % weniger)
 *   ads         Zielzeit-Aenderung (+0.06 = 6 % langsamer im Anschlag)
 *   zoom        Vergroesserung beim Zielen (ab 3 mit Fernrohr-Bild)
 *   laut        Lautstaerke des Schusses (Faktor)
 *   feuer       Groesse des Muendungsfeuers (Faktor)
 */
export const WIRKUNG = {
  red_dot: { ads: -0.03, text: 'Leuchtpunkt, freie Sicht' },
  holo: { ads: 0, text: 'Großes Sichtfenster' },
  holo_lupe: { ads: 0.05, zoom: 2, text: 'Holovisier mit 2-fach Lupe' },
  zf_klein: { ads: 0.08, zoom: 3, text: '3-fach Vergrößerung' },
  zf_taktisch: { ads: 0.1, zoom: 4, text: '4-fach Vergrößerung' },
  zf_scharf: { ads: 0.16, zoom: 6, text: '6-fach, für weite Schüsse' },
  // Sights Free Kit v2.0 von LQC (CC-BY-4.0), 15.12.2026. Fuenf der sieben Visiere sind am selben Tag
  // wieder rausgeflogen (Sven: "sind eh fast alle falsch"), dazu das kompakte Rotpunktvisier.
  holo_gross: { ads: 0.02, text: 'Großes Sichtfenster, beide Augen offen' },
  kimme: { ads: -0.06, text: 'Nur Kimme und Korn, nichts verdeckt die Sicht' },
  schalldaempfer: { laut: 0.35, feuer: 0.2, text: 'Leise, fast kein Mündungsfeuer' },
  muendungsbremse: { rueckstoss: -0.15, feuer: 1.3, text: 'Weniger Rückstoß, mehr Feuer' },
  duese: { rueckstoss: -0.08, feuer: 0.65, text: 'Gebündeltes Mündungsfeuer' },
  post_silencer: { laut: 0.4, feuer: 0.25, text: 'Leise, fast kein Mündungsfeuer' },
  taschenlampe: { text: 'Taktische Lampe (Lichtfunktion folgt)' },
};

const VISIERE_GEWEHR = ['kimme', 'red_dot', 'holo', 'holo_gross', 'holo_lupe', 'zf_klein', 'zf_taktisch', 'zf_scharf'];
// Auf eine Pistole passten nur die kleinen Visiere - die sind alle raus, Pistolen bleiben ohne.
const VISIERE_PISTOLE = [];

/**
 * Welche Aufsaetze an eine Waffe passen, je Platz. Ein leerer Platz fehlt im Ergebnis.
 * Nur fuer Manifest-Waffen: die im Code gebauten Grundwaffen haben eigene, feste Teile.
 *
 * @param {object} e  Manifest-Eintrag der Waffe (category, class, hands, scope)
 * @returns {{ [platz: string]: string[] }}
 */
export function passendeAufsaetze(e) {
  if (!e) return {};
  const ballistisch = e.category === 'ballistic';
  const energie = e.category === 'energy';
  const zweihand = e.hands !== 1;
  const armbrust = e.class === 'crossbow';
  const r = {};
  // Ein angegossenes Zielfernrohr laesst keinen Platz fuer ein zweites Visier. "visier": false im
  // Manifest: die Waffe hat keine ebene Oberseite - ein Visier versinkt im Gehaeuse, oder Aufbauten
  // davor verdecken sein Sichtfenster (gemessen mit pruef/visierhoehe.html, 04.12.2026).
  // Sven, 15.12.2026: "wenn alle visiere ueberall funktionieren sollen". Jede Waffe ohne
  // angegossenes Zielfernrohr nimmt also ein Visier an - zweihaendig die ganze Auswahl,
  // einhaendig die kleinen. Vorher gingen Blaster und Revolver leer aus.
  if (!e.scope && e.visier !== false) {
    r.visier = zweihand ? VISIERE_GEWEHR.slice() : VISIERE_PISTOLE.slice();
  }
  if (ballistisch && e.class !== 'revolver') {
    r.muendung = zweihand ? ['schalldaempfer', 'muendungsbremse', 'duese'] : ['schalldaempfer'];
  } else if (energie && zweihand) {
    r.muendung = ['duese'];
  }
  // Der Frontgriff ist raus (Sven, 15.12.2026) - der Unterlauf bleibt damit leer.
  if (zweihand && !armbrust && e.unterlauf !== false) {
    r.seite = ['taschenlampe'];
  }
  if (e.muendung === false) delete r.muendung;
  return r;
}

/** Summe der Wirkungen einer Auswahl { platz: id }. */
export function wirkungVon(wahl) {
  const w = { rueckstoss: 1, ads: 1, zoom: 0, laut: 1, feuer: 1 };
  for (const id of Object.values(wahl || {})) {
    const x = id && WIRKUNG[id];
    if (!x) continue;
    if (x.rueckstoss) w.rueckstoss *= 1 + x.rueckstoss;
    if (x.ads) w.ads *= 1 + x.ads;
    if (x.zoom) w.zoom = Math.max(w.zoom, x.zoom);
    if (x.laut) w.laut *= x.laut;
    if (x.feuer) w.feuer *= x.feuer;
  }
  return w;
}

/* ---------------------------------------------------------------------------------------------- */
/*  Laden und Montieren                                                                           */
/* ---------------------------------------------------------------------------------------------- */

let _loader = null;
function loader() {
  if (_loader) return _loader;
  const draco = new DRACOLoader();
  draco.setDecoderPath('./vendor/three/examples/jsm/libs/draco/gltf/');
  _loader = new GLTFLoader().setDRACOLoader(draco);
  return _loader;
}

/** Netze und Materialien, die eine Linse sind: die bleiben durchsichtig. */
const LINSE = /lens|linse|glas|glass|scheibe|optic/i;

const _teile = new Map();

/**
 * Laedt ein Aufsatzmodell einmal und haelt es bereit: Geometrie in Weltlage des GLB, einfache
 * Standard-Materialien (wie bei den Waffen), Bounding Boxes fuer fitAttachment.
 * @returns {Promise<{ meshes: {geometry, material}[], boxen: THREE.Box3[] }>}
 */
export function ladeAufsatz(e, manifest) {
  if (_teile.has(e.id)) return _teile.get(e.id);
  const basis = e.pathVon === 'basePath' ? manifest.basePath
    : (manifest.attachmentPath || './assets/models/attachments/');
  const p = loader().loadAsync(basis + e.file).then((gltf) => {
    gltf.scene.updateMatrixWorld(true);
    const meshes = [];
    const boxen = [];
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      geo.computeBoundingBox();
      boxen.push(geo.boundingBox.clone());
      const src = o.material;
      const mat = new THREE.MeshStandardMaterial({
        color: src.color ?? 0xffffff, map: src.map ?? null, normalMap: src.normalMap ?? null,
        roughnessMap: src.roughnessMap ?? null, metalnessMap: src.metalnessMap ?? null,
        roughness: src.roughness ?? 0.7, metalness: src.metalness ?? 0.2,
        emissive: src.emissive ?? 0x000000, emissiveMap: src.emissiveMap ?? null,
      });
      if (src.normalScale) mat.normalScale.copy(src.normalScale);
      // Glas bleibt Glas: die Linsen der Visiere kommen mit transparent/opacity aus der Datei.
      // Das ging beim Neubau des Materials verloren - der Spieler schaute beim Zielen gegen eine
      // deckende Scheibe statt durch das Visier (Sven, 15.12.2026: "das nennst du zielen?").
      if (src.transparent || (src.opacity ?? 1) < 1 || LINSE.test(src.name || '') || LINSE.test(o.name || '')) {
        mat.transparent = true;
        mat.opacity = Math.min(src.opacity ?? 1, 0.3);
        mat.depthWrite = false;
        mat.side = THREE.DoubleSide;
        mat.roughness = 0.15;
        mat.metalness = 0;
      }
      meshes.push({ geometry: geo, material: mat });
    });
    if (!meshes.length) throw new Error(`Aufsatz ${e.id}: kein Mesh`);
    // Visiere ohne eigenes Glas: Linse aus dem Netz herausloesen und durchsichtig machen.
    // Nicht bei Zielfernrohren (ab 3-fach): beim Zielen kommt dort das Fernrohr-Bild, und das
    // freigestellte Glas liess von aussen durch das ganze Rohr schauen (Sven, 16.12.2026:
    // "das visier ist durchsichtig"). Sie behalten die aufgemalte Linse aus der Datei.
    if (e.type === 'sight' && (e.zoom ?? 1) < 3 && !meshes.some((m) => m.material.transparent)) schneideLinse(meshes, boxen);
    return { meshes, boxen };
  });
  _teile.set(e.id, p);
  p.catch(() => _teile.delete(e.id));
  return p;
}

/**
 * Linse eines Visiers freistellen, das keine eigene Glasscheibe mitbringt.
 *
 * Die Visiere aus dem Meshy-Paket sind EIN Netz mit einer aufgemalten Linse: beim Zielen
 * schaute der Spieler gegen eine deckende Flaeche (Sven, 15.12.2026). Gesucht werden die
 * Dreiecke, die nah an der Sichtachse liegen UND quer dazu stehen - das sind Vorder- und
 * Rueckseite der Linse. Das Gehaeuse ringsum hat dort Normalen nach aussen und bleibt stehen.
 */
function schneideLinse(meshes, boxen) {
  const box = new THREE.Box3();
  for (const b of boxen) box.union(b);
  const gr = box.getSize(new THREE.Vector3());
  const mitte = box.getCenter(new THREE.Vector3());
  const achse = gr.x >= gr.y && gr.x >= gr.z ? 'x' : (gr.y >= gr.z ? 'y' : 'z');
  const quer = achse === 'x' ? ['y', 'z'] : achse === 'y' ? ['x', 'z'] : ['x', 'y'];
  const R = 0.34 * Math.min(gr[quer[0]], gr[quer[1]]);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const n = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  const neu = [];
  for (const m of meshes) {
    const geo = m.geometry;
    const pos = geo.attributes.position;
    const idx = geo.index;
    const dreiecke = idx ? idx.count / 3 : pos.count / 3;
    const koerper = [], glas = [];
    for (let t = 0; t < dreiecke; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
      const mx = (a.x + b.x + c.x) / 3, my = (a.y + b.y + c.y) / 3, mz = (a.z + b.z + c.z) / 3;
      const d0 = (quer[0] === 'x' ? mx : quer[0] === 'y' ? my : mz) - mitte[quer[0]];
      const d1 = (quer[1] === 'x' ? mx : quer[1] === 'y' ? my : mz) - mitte[quer[1]];
      n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).normalize();
      const laengs = Math.abs(n[achse]);
      if (Math.hypot(d0, d1) < R && laengs > 0.4) glas.push(i0, i1, i2);
      else koerper.push(i0, i1, i2);
    }
    if (!glas.length || !koerper.length) { neu.push(m); continue; }
    const glasMat = m.material.clone();
    glasMat.transparent = true;
    glasMat.opacity = 0.22;
    glasMat.depthWrite = false;
    glasMat.side = THREE.DoubleSide;
    glasMat.roughness = 0.1;
    glasMat.metalness = 0;
    neu.push({ geometry: _teilGeometrie(geo, koerper), material: m.material });
    neu.push({ geometry: _teilGeometrie(geo, glas), material: glasMat });
  }
  meshes.length = 0;
  meshes.push(...neu);
}

/**
 * Wie weit nodes.muzzle VOR der Geometrie liegt. Dort startet das Muendungsfeuer,
 * sonst steckt es im Lauf (messeSitze und autoFit setzen beide diesen Abstand).
 * Ein Muendungsteil gehoert NICHT an diesen Punkt, sondern an das Laufende.
 */
export const MUEND_LUFT = 0.02;
/**
 * So weit schiebt sich ein Muendungsteil ueber das Laufende. Ein Schalldaempfer wird
 * auf das Laufgewinde geschraubt und steht nicht davor; ohne diese Ueberdeckung
 * klafft an jeder Waffe eine Fuge.
 */
export const MUEND_UEBERLAPP = 0.006;

/** Laengste Kante des fertigen Aufsatzes in Metern, nach echtem Geraet. */
export const ZIEL_LEN = {
  red_dot: 0.075,
  holo: 0.115,
  scope: 0.27,
  suppressor: 0.19,
  brake: 0.075,
  nozzle: 0.15,
  grip: 0.11,
  light: 0.13,
  magazine: 0.19,
  magazine_gross: 0.23,
  magazine_pistole: 0.13,
};

/**
 * Welche Groesse ein Aufsatz bekommt. Steht im Manifest "len", gilt die; sonst wird sie
 * aus id und Bauart erraten - ein Zielfernrohr ist nun einmal dreimal so lang wie ein Rotpunkt.
 */
export function zielLaenge(e) {
  if (typeof e.len === 'number') return e.len;
  const id = e.id || '';
  if (e.type === 'sight') {
    if (id.startsWith('zf')) return ZIEL_LEN.scope;
    if (id.startsWith('holo')) return ZIEL_LEN.holo;
    return ZIEL_LEN.red_dot;
  }
  if (e.type === 'muzzle') {
    if (id.includes('daempfer') || id.includes('silencer')) return ZIEL_LEN.suppressor;
    if (id.includes('duese') || id.includes('nozzle')) return ZIEL_LEN.nozzle;
    return ZIEL_LEN.brake;
  }
  if (e.type === 'magazine') {
    if (id.includes('trommel')) return ZIEL_LEN.magazine_gross;
    if (id.includes('pistole')) return ZIEL_LEN.magazine_pistole;
    return ZIEL_LEN.magazine;
  }
  if (e.type === 'grip') return ZIEL_LEN.grip;
  if (e.type === 'light') return ZIEL_LEN.light;
  return 0.12;
}

/** Wohin die laengste Kante eines Aufsatzes zeigen soll: nach vorn oder nach unten. */
function achseVon(typ) {
  // Visier, Muendungsteil und Lampe zeigen nach vorn (-Z); Griff und Magazin nach unten (-Y).
  return (typ === 'grip' || typ === 'magazine') ? 'unten' : 'vorn';
}

/**
 * Richtet ein Aufsatzmodell aus und setzt es an den Steckpunkt der Waffe.
 *
 * @param {object} e      Manifest-Eintrag des Aufsatzes (id, type, slot, optional fit/len)
 * @param {THREE.Box3[]} boxen  Bounding Boxes der Meshes des Aufsatzes, in Weltlage des GLB
 * @param {object} nodes  Knotenpunkte der Waffe (muzzle, rail, unterlauf, seitenschiene, magSeat)
 * @returns {{ m4: THREE.Matrix4, nodes: object }} Transformation und die Punkte, die der
 *          Aufsatz der Waffe aufzwingt (z. B. eine neue Visierlinie).
 */
export function fitAttachment(e, boxen, nodes) {
  const box = new THREE.Box3();
  for (const b of boxen) box.union(b);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  const f = e.fit || {};

  // 1. laengste Kante auf die gewuenschte Achse drehen
  const pre = new THREE.Matrix4();
  const lang = Math.max(size.x, size.y, size.z) || 1;
  const achse = f.achse || achseVon(e.type);
  // Welche Achse des Modells ist seine Laengsachse? Sonst die laengste Kante der Huelle.
  // Das geht schief, sobald zwei Kanten fast gleich lang sind: beim Titan_Grip steht
  // x = 1.883 gegen y = 1.899, also entscheiden 0,8 % darueber, ob der Griff nach unten
  // haengt oder quer liegt - und quer sieht er um 90 Grad verdreht aus. Darum darf das
  // Manifest die Achse benennen: "fit": { "lang": "x" }. Dann wird nicht geraten.
  const istX = f.lang ? f.lang === 'x' : (size.x >= size.y && size.x >= size.z);
  const istY = f.lang ? f.lang === 'y' : (size.y > size.x && size.y >= size.z);
  if (achse === 'vorn') {
    if (istX) pre.makeRotationY(Math.PI / 2);        // X -> Z
    else if (istY) pre.makeRotationX(Math.PI / 2);   // Y -> Z
  } else {
    if (istX) pre.makeRotationZ(Math.PI / 2);        // X -> Y
    else if (!istY) pre.makeRotationX(Math.PI / 2);  // Z -> Y
  }

  // 2. auf die Zielgroesse bringen
  const s = (zielLaenge(e) / lang) * (f.scale ?? 1);
  const m4 = new THREE.Matrix4()
    .multiply(new THREE.Matrix4().makeScale(s, s, s))
    .multiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z).premultiply(pre));
  if (f.flipZ) m4.premultiply(new THREE.Matrix4().makeRotationY(Math.PI));
  if (f.rotX) m4.premultiply(new THREE.Matrix4().makeRotationX(f.rotX));
  if (f.rotY) m4.premultiply(new THREE.Matrix4().makeRotationY(f.rotY));
  if (f.rotZ) m4.premultiply(new THREE.Matrix4().makeRotationZ(f.rotZ));

  // 3. Lage nach dem Drehen ausmessen und an den Steckpunkt schieben
  const nach = new THREE.Box3();
  for (const b of boxen) nach.union(b.clone().applyMatrix4(m4));
  const bohrung = nodes.muzzle ? nodes.muzzle[1] : 0;
  let ziel = [0, 0, 0];
  let auflage = null;   // Hoehe, auf der ein Visier aufliegt

  if (e.type === 'sight' || e.type === 'light') {
    const r = nodes.rail || [0, bohrung + 0.03, nodes.muzzle[2] + 0.35];
    auflage = r[1];
    // Ein Visier liegt auf dem hoechsten Punkt der Waffe unter seiner ganzen Laenge auf
    // (Profil aus messeSitze): nicht hoeher, sonst schwebt es, nicht tiefer, sonst steckt es drin.
    const p = nodes.railProfil;
    if (e.type === 'sight' && p) {
      const halb = (nach.max.z - nach.min.z) / 2;
      const a = Math.max(0, Math.floor((r[2] - halb - p.z0) / p.bin));
      const b = Math.min(p.oben.length - 1, Math.floor((r[2] + halb - p.z0) / p.bin));
      let top = -Infinity;
      for (let k = a; k <= b; k++) if (p.oben[k] > top) top = p.oben[k];
      if (Number.isFinite(top)) auflage = Math.max(r[1], top);
    }
    // Unterkante auf die Auflage, Mitte ueber den Schienenpunkt
    ziel = [r[0] - (nach.min.x + nach.max.x) / 2,
            auflage - nach.min.y,
            r[2] - (nach.min.z + nach.max.z) / 2];
    if (e.type === 'light') {
      // Lampe sitzt seitlich am Handschutz, nicht oben auf dem Gehaeuse
      const sr = nodes.seitenschiene || [0.03, bohrung, r[2] - 0.12];
      // Innenflanke der Lampe an die Aussenflanke des Handschutzes, sonst steckt sie im Holz
      ziel = [sr[0] - nach.min.x, sr[1] - (nach.min.y + nach.max.y) / 2,
              sr[2] - (nach.min.z + nach.max.z) / 2];
    }
  } else if (e.type === 'muzzle') {
    // Hinterkante an das LAUFENDE, auf der Laufachse, und ein paar Millimeter darueber.
    // nodes.muzzle liegt MUEND_LUFT vor der Geometrie, weil dort das Muendungsfeuer
    // startet. Wer den Daempfer dort ansetzt, laesst genau diese 2 cm offen - das war
    // der Spalt zwischen Waffe und Daempfer, den Sven am 05.12.2026 gemeldet hat.
    const laufEnde = nodes.lauf ? nodes.lauf[2] : nodes.muzzle[2] + MUEND_LUFT;
    ziel = [-(nach.min.x + nach.max.x) / 2,
            bohrung - (nach.min.y + nach.max.y) / 2,
            laufEnde + MUEND_UEBERLAPP - nach.max.z];
  } else if (e.type === 'grip') {
    const u = nodes.unterlauf || [0, bohrung - 0.03, nodes.muzzle[2] + 0.22];
    ziel = [u[0] - (nach.min.x + nach.max.x) / 2,
            u[1] - nach.max.y,
            u[2] - (nach.min.z + nach.max.z) / 2];
  } else if (e.type === 'magazine') {
    const seat = nodes.magWell || nodes.magSeat?.pos || [0, bohrung - 0.04, nodes.muzzle[2] + 0.45];
    ziel = [seat[0] - (nach.min.x + nach.max.x) / 2,
            seat[1] - nach.max.y,
            seat[2] - (nach.min.z + nach.max.z) / 2];
  }
  const off = f.offset || [0, 0, 0];
  m4.premultiply(new THREE.Matrix4().makeTranslation(ziel[0] + off[0], ziel[1] + off[1], ziel[2] + off[2]));

  // 3b. Ein Visier wird an seiner Sichtlinie ausgerichtet, nicht an der Mitte seiner Huelle.
  //
  // Sven, 15.12.2026, zu zwei Bildern aus dem Spiel: "die waffen liegen beim zielen noch falsch".
  // Grund: das Auge zielte auf die Mitte des ganzen Aufsatzes. Bei einem Holovisier sitzt das
  // Fenster aber 16 mm ueber dieser Mitte (der Fuss zieht sie herunter) - der Spieler schaute
  // also unter dem Fenster durch. Wo das Fenster wirklich liegt, steht je Visier im Manifest
  // ("optik": { "dx", "dy" }, gemessen mit pruef/visiermitte.html und am Bild nachgeprueft).
  //
  // Dazu kommt die Hoehe, gemessen ab der Schiene (dort steht das Visier): ein Rotpunkt zeigt
  // sein Fenster 25-40 mm ueber der Schiene. Modelle mit riesigem Montagefuss kaemen auf 60 mm
  // und mehr - die werden heruntergezogen, lieber ein wenig im Gehaeuse als schwebend darueber.
  // Baut das Gehaeuse selbst hoeher (Blaster, Tragebuegel), versinkt das Visier ganz: solche
  // Waffen tragen im Manifest "visier": false.
  let sichtY = 0;
  if (e.type === 'sight') {
    const pruef = new THREE.Box3();
    for (const b of boxen) pruef.union(b.clone().applyMatrix4(m4));
    const optik = e.optik || {};
    const achseX = (pruef.min.x + pruef.max.x) / 2 + (optik.dx ?? 0);
    const achseY = (pruef.min.y + pruef.max.y) / 2 + (optik.dy ?? 0);
    const schiene = auflage ?? (nodes.rail ? nodes.rail[1] : bohrung + 0.03);
    const ueber = achseY - schiene;
    const MAX = 0.038, MIN = 0.022;
    const hoch = ueber > MAX ? MAX - ueber : ueber < MIN ? MIN - ueber : 0;
    // Seitlich: die Sichtlinie gehoert ueber die Seele, sonst zielt der Spieler schief
    m4.premultiply(new THREE.Matrix4().makeTranslation(-achseX, hoch, 0));
    sichtY = achseY + hoch;
  }

  // 4. Was der Aufsatz der Waffe aufzwingt
  const fertig = new THREE.Box3();
  for (const b of boxen) fertig.union(b.clone().applyMatrix4(m4));
  const eigen = {};
  if (e.type === 'sight') {
    // Neue Visierlinie: Mitte des Visierfensters, hinteres Viertel (dort schaut das Auge hinein)
    eigen.sight = [0, sichtY, fertig.max.z - 0.25 * (fertig.max.z - fertig.min.z)];
    eigen.ueberLauf = eigen.sight[1] - bohrung;   // zum Nachrechnen gegen die Laufachse
    if (e.zoom) eigen.zoom = e.zoom;
  }
  if (e.type === 'muzzle') {
    eigen.muzzle = [0, bohrung, fertig.min.z - 0.02];   // Muendungsfeuer wandert nach vorn
  }
  return { m4, nodes: eigen, box: fertig };
}

/**
 * Misst die Steckpunkte fuer Aufsaetze aus den Eckpunkten des fertig gestellten Modells.
 *
 * Aus der Bounding Box geht das nicht: deren Oberkante ist bei einer Waffe mit Tragegriff
 * oder aufgesetztem Zielfernrohr zentimeterweit ueber dem Gehaeuse, und ein Rotpunktvisier
 * wuerde dann in der Luft schweben. Gemessen wird deshalb schmal um die Laufachse herum
 * (|x| < 35 mm) und nur im jeweils richtigen Laengsabschnitt.
 *
 *   rail           Oberkante des Gehaeuses, Mitte - dort sitzen Visiere
 *   unterlauf      Unterkante des Handschutzes - dort sitzen Griff und Werfer
 *   seitenschiene  linke Flanke des Handschutzes - dort sitzt die Lampe
 */
export function messeSitze(w, meshes, { kimme = false, einhand = false } = {}) {
  let zMin = Infinity, zMax = -Infinity;
  for (const m of meshes) {
    const b = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox);
    zMin = Math.min(zMin, b.min.z);
    zMax = Math.max(zMax, b.max.z);
  }
  const len = Math.max(0.05, zMax - zMin);
  const fenster = (a, b) => [zMin + a * len, zMin + b * len];
  const [gehA, gehB] = fenster(0.42, 0.70);     // Gehaeuse: hinter der Mitte des Laufs
  const [hsA, hsB] = fenster(0.10, 0.28);       // Handschutz: vorn, VOR dem Magazin
  const [maA, maB] = fenster(0.48, 0.66);       // Magazinschacht: unter dem Gehaeuse
  // Laufachse aus der vordersten Scheibe des Modells: dort ist nur noch Lauf, also ist der
  // Mittelwert dieser Eckpunkte die Hoehe der Bohrung. Aus der Box geht das nicht, und die
  // frueher in Blender gemessenen Werte lagen bei mehreren Waffen zentimeterweit daneben.
  let vs = 0, vn = 0;
  for (const m of meshes) {
    const pos = m.geometry.getAttribute('position');
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (z > zMin + 0.04 * len || Math.abs(pos.getX(i)) > 0.03) continue;
      vs += pos.getY(i); vn++;
    }
  }
  const bohrung = vn > 20 ? vs / vn : w.nodes.muzzle[1];
  // Die Muendung liegt knapp VOR der Geometrie, sonst steckt das Muendungsfeuer im Lauf.
  // Das Laufende selbst wird mitgeschrieben: dort sitzt ein Schalldaempfer.
  if (vn > 20) {
    w.nodes.muzzle = [0, bohrung, zMin - MUEND_LUFT];
    w.nodes.lauf = [0, bohrung, zMin];
  }
  let railY = -Infinity, unterY = Infinity, seiteX = 0, schachtY = Infinity;
  // Unterkanten-Profil in 5-mm-Scheiben, nur der Mittelstreifen: Magazin und Pistolengriff
  // sind die Ausbuchtungen nach unten. Eine Schwelle oder ein festes Fenster findet sie nicht
  // (die erste Fassung lieferte bei jeder Waffe nur ihre eigenen Grenzwerte zurueck).
  const BIN = 0.005;
  const nb = Math.ceil(len / BIN) + 1;
  const unten = new Float32Array(nb).fill(Infinity);
  const oben = new Float32Array(nb).fill(-Infinity);   // Oberkante je Scheibe, Mittelstreifen
  for (const m of meshes) {
    const pos = m.geometry.getAttribute('position');
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (Math.abs(x) > 0.035) {
        if (z >= hsA && z <= hsB) seiteX = Math.max(seiteX, Math.abs(x));
        continue;
      }
      if (z >= gehA && z <= gehB && y > railY) railY = y;
      if (z >= hsA && z <= hsB && y < unterY) unterY = y;
      if (z >= maA && z <= maB && y < schachtY) schachtY = y;
      const sb = Math.min(nb - 1, Math.max(0, Math.floor((z - zMin) / BIN)));
      if (y > oben[sb]) oben[sb] = y;
      if (Math.abs(x) < 0.03) {
        if (y < unten[sb]) unten[sb] = y;
      }
      if (z >= hsA && z <= hsB) seiteX = Math.max(seiteX, Math.abs(x));
    }
  }
  const zRail = (gehA + gehB) / 2;
  const zHs = (hsA + hsB) / 2;
  if (Number.isFinite(railY)) {
    w.nodes.rail = [0, railY, zRail];
    // Schiene fuer Aufsaetze: die EBENE Oberkante des Gehaeuses, nicht seine hoechste Spitze.
    // railY ist der hoechste Punkt im Fenster - bei der AK die Kimme vorn auf dem Deckel, und
    // jedes Visier stand um deren Hoehe ueber dem Deckel in der Luft (Sven, 15.12.2026). Der
    // Median der Scheiben-Oberkanten ist der Deckel; die Scheiben auf dieser Hoehe geben die Mitte.
    const g0 = Math.max(0, Math.floor((gehA - zMin) / BIN)), g1 = Math.min(nb - 1, Math.floor((gehB - zMin) / BIN));
    const tops = [];
    for (let b = g0; b <= g1; b++) if (Number.isFinite(oben[b])) tops.push(oben[b]);
    if (tops.length) {
      tops.sort((a, b) => a - b);
      const eben = tops[Math.floor(tops.length / 2)];
      let zs = 0, zn = 0;
      for (let b = g0; b <= g1; b++) if (Math.abs(oben[b] - eben) < 0.006) { zs += zMin + (b + 0.5) * BIN; zn++; }
      w.nodes.rail = [0, eben, zn ? zs / zn : zRail];
    }
    // Oberkante entlang der ganzen Waffe: fitAttachment setzt ein Visier auf den hoechsten Punkt
    // unter seiner eigenen Laenge - kurz liegt es auf dem Deckel, lang ueber der Kimme.
    w.nodes.railProfil = { z0: zMin, bin: BIN, oben: Array.from(oben) };
    // Die Kimme gehoert auf die Oberkante des Gehaeuses, nicht auf halbe Hoehe der Box:
    // nur dann deckt sich die Visierlinie beim Zielen mit der Schussrichtung.
    if (kimme) {
      // Die Visierlinie liegt bei echtem Geraet 25-45 mm ueber der Laufachse. Mehrere Modelle
      // tragen Hauben, Kuehlrippen oder angegossene Zielfernrohre; deren Oberkante liegt bis zu
      // 20 cm ueber dem Lauf. Wuerde das Auge dorthin gelegt, zielt der Spieler weit ueber den
      // Lauf hinweg - genau der Fehler, den Sven am 04.12.2026 an jeder neuen Waffe gesehen hat.
      const y = Math.min(railY + 0.006, bohrung + 0.045);
      w.nodes.sight = [0, Math.max(y, bohrung + 0.025), zRail];
      w.nodes.ironSight = w.nodes.sight.slice();
    }
  }
  // Ein Handschutz liegt 3-7 cm unter der Laufachse. Misst die Abtastung mehr, hat sie das
  // Magazin oder einen Anbau erwischt - dann lieber den Regelwert als ein Griff in der Luft.
  if (Number.isFinite(unterY)) w.nodes.unterlauf = [0, Math.max(unterY, bohrung - 0.075), zHs];
  if (seiteX > 0) w.nodes.seitenschiene = [seiteX, bohrung, zHs];
  // Ausbuchtungen: Abschnitte, die mindestens 6 cm unter die Laufachse reichen, hinter dem
  // vorderen Drittel. Bei Gewehren faellt ein Abschnitt weg, der bis ans hintere Ende reicht -
  // das ist der Kolben. Bei Pistolen gehoert der Griff selbst ans hintere Ende.
  const tief = bohrung - 0.06;
  const abschnitte = [];
  let start = -1;
  for (let b = Math.floor(nb * 0.33); b < nb; b++) {
    const drin = unten[b] < tief;
    if (drin && start < 0) start = b;
    if ((!drin || b === nb - 1) && start >= 0) {
      const ende = drin ? b : b - 1;
      if (ende - start >= 3) abschnitte.push([start, ende]);   // mindestens 2 cm breit
      start = -1;
    }
  }
  const hinten = nb - 1 - Math.round(0.03 / BIN);
  let kandidaten = einhand ? abschnitte : abschnitte.filter(([, e]) => e < hinten);
  // Ein Pistolengriff reicht 9-15 cm unter den Lauf. Flache Beulen (Schaftunterkante, Abzugsbuegel)
  // fallen weg, sobald es einen tieferen Abschnitt gibt: beim AR hielt die Messung eine 6-cm-Beule
  // am Schaft fuer den Griff, und die Hand sass 8 cm hinter dem echten Griff (04.12.2026).
  const tiefe = ([a, b]) => { let m = Infinity; for (let k = a; k <= b; k++) m = Math.min(m, unten[k]); return bohrung - m; };
  if (kandidaten.some((k) => tiefe(k) >= 0.085)) kandidaten = kandidaten.filter((k) => tiefe(k) >= 0.085);
  if (kandidaten.length) {
    const [g0, g1] = kandidaten[kandidaten.length - 1];
    // Vorderkante des Griffs: dort liegt der Mittelfinger, die Hand schliesst dahinter
    w.nodes.griffVorn = zMin + g0 * BIN;
    w.nodes.griffHinten = zMin + (g1 + 1) * BIN;
    w.nodes.bohrung = bohrung;
    if (kandidaten.length > 1) {
      const [m0, m1] = kandidaten[kandidaten.length - 2];
      w.nodes.magazinZ = zMin + ((m0 + m1 + 1) / 2) * BIN;
    }
  }
  // Magazinschacht: direkt unter dem Gehaeuse, nicht an der Unterkante des alten Magazins
  w.nodes.magWell = [0, Math.max(Number.isFinite(schachtY) ? schachtY : bohrung - 0.03, bohrung - 0.05),
                     (maA + maB) / 2];
}

/**
 * Hoechster Punkt der Waffe in einem schmalen Streifen um die Mittelachse zwischen zA und zB.
 * Damit wird geprueft, ob das Auge beim Zielen frei ueber die Waffe schaut oder in ihr steckt.
 */
export function obenImKorridor(meshes, zA, zB, halbBreite = 0.012) {
  let top = -Infinity;
  for (const m of meshes) {
    const pos = m.geometry.getAttribute('position');
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (z < zA || z > zB || Math.abs(pos.getX(i)) > halbBreite) continue;
      const y = pos.getY(i);
      if (y > top) top = y;
    }
  }
  return top;
}

/** Unterkante der Waffe bei z (Mittelstreifen +-3 cm, Scheibe +-1 cm), oder null. */
export function untenBei(meshes, z0) {
  let bot = Infinity;
  for (const m of meshes) {
    const pos = m.geometry.getAttribute('position');
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getZ(i) - z0) > 0.01 || Math.abs(pos.getX(i)) > 0.03) continue;
      const y = pos.getY(i);
      if (y < bot) bot = y;
    }
  }
  return Number.isFinite(bot) ? bot : null;
}

/**
 * Schneidet das Magazin aus den Koerper-Meshes heraus, damit die Nachlade-Animation es
 * herausziehen kann.
 *
 * Die Modelle aus den Generatoren sind EIN Mesh: Magazin und Gehaeuse haengen zusammen.
 * "Nach losen Teilen trennen" hilft nicht - eine AK zerfaellt dabei in 4.627 winzige
 * Flaechenstuecke, das groesste hat 228 Flaechen (geprueft am 04.12.2026). Getrennt wird
 * deshalb nach Lage: jedes Dreieck, dessen Mittelpunkt zwischen zA und zB und unter yMax
 * liegt, gehoert zum Magazin. Der Schnitt ist gerade und laeuft quer durch den Magazin-
 * schacht - dort sieht man ihn nicht, weil die Kante im Gehaeuse steckt.
 *
 * @returns {{ koerper: {geometry,material}[], magazin: {geometry,material}[] }}
 */
export function teileMagazin(meshes, zA, zB, yMax) {
  const koerper = [], magazin = [];
  for (const m of meshes) {
    const geo = m.geometry;
    // Mehrere Materialien an einem Mesh werden ueber geometry.groups zugeordnet. Die
    // Teilgeometrie unten hat keine Gruppen, mit einem Material-Array wuerde das Magazin
    // unsichtbar. Dann lieber ganz lassen und Bescheid sagen - keines der Modelle, die
    // heute einen "mag"-Kasten haben, ist so gebaut.
    if (Array.isArray(m.material)) {
      console.warn('[waffen] Magazin-Kasten uebersprungen: Mesh mit mehreren Materialien');
      koerper.push(m);
      continue;
    }
    const pos = geo.getAttribute('position');
    const idx = geo.getIndex();
    const anz = Math.floor((idx ? idx.count : pos.count) / 3);
    const ecke = (t, k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
    const drin = [], raus = [];
    for (let t = 0; t < anz; t++) {
      const a = ecke(t, 0), b = ecke(t, 1), c = ecke(t, 2);
      const y = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
      const z = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      (y < yMax && z >= zA && z <= zB ? drin : raus).push(a, b, c);
    }
    if (!drin.length) { koerper.push(m); continue; }
    if (raus.length) koerper.push({ geometry: _teilGeometrie(geo, raus), material: m.material });
    magazin.push({ geometry: _teilGeometrie(geo, drin), material: m.material });
  }
  return { koerper, magazin };
}

/**
 * Dreiecke in einem Kasten vom Koerper trennen. Gebraucht, um ein Teil zu entfernen, das
 * fest ins Modell gebaut ist und dem Spiel im Weg steht — bei der Armbrust der Pfeil, der
 * in der Rinne mitmodelliert ist: er stand neben dem gestellten Bolzen (Sven, 05.12.2026:
 * "da sind 2 pfeile") und blieb beim Schuss liegen, weil er zum Gehaeuse gehoert.
 *
 * @param {Array} meshes
 * @param {{x:number, y0:number, y1:number, z0:number, z1:number}} k  Kasten im Waffenraum,
 *        x als Halbbreite um die Mitte
 * @returns {{ koerper: Array, drin: Array }}
 */
export function teileKasten(meshes, k) {
  const koerper = [], drin = [];
  for (const m of meshes) {
    if (Array.isArray(m.material)) { koerper.push(m); continue; }
    const geo = m.geometry;
    const pos = geo.getAttribute('position');
    const idx = geo.getIndex();
    const anz = Math.floor((idx ? idx.count : pos.count) / 3);
    const ecke = (t, j) => (idx ? idx.getX(t * 3 + j) : t * 3 + j);
    const a = [], b = [];
    for (let t = 0; t < anz; t++) {
      const i0 = ecke(t, 0), i1 = ecke(t, 1), i2 = ecke(t, 2);
      const x = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3;
      const y = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3;
      const z = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;
      (Math.abs(x) <= k.x && y >= k.y0 && y <= k.y1 && z >= k.z0 && z <= k.z1 ? a : b).push(i0, i1, i2);
    }
    if (!a.length) { koerper.push(m); continue; }
    if (b.length) koerper.push({ geometry: _teilGeometrie(geo, b), material: m.material });
    drin.push({ geometry: _teilGeometrie(geo, a), material: m.material });
  }
  return { koerper, drin };
}

/**
 * Vorderteil einer Waffe abtrennen, damit es nach unten aufklappen kann.
 *
 * Gebraucht fuer die Raygun (Sven, 05.12.2026): sie hat kein Magazin, sondern der
 * vordere Teil klappt herunter, eine Energiezelle kommt hinein, dann klappt er zu.
 * Geschnitten wird an einer z-Ebene im Waffenraum — vorne ist -Z, alles VOR der
 * Ebene wird die Klappe. Zugeordnet wird je Dreieck nach seinem Schwerpunkt, genau
 * wie bei teileMagazin: an der Schnittkante bleibt dadurch ein offener Rand, der im
 * geschlossenen Zustand in der Naht verschwindet.
 *
 * @param {Array} meshes  Koerper-Meshes der Waffe
 * @param {number} zGrenze  Schnittebene im Waffenraum
 * @returns {{ koerper: Array, klappe: Array }}
 */
export function teileKlappe(meshes, zGrenze) {
  const koerper = [], klappe = [];
  for (const m of meshes) {
    if (Array.isArray(m.material)) {
      console.warn('[waffen] Klappe uebersprungen: Mesh mit mehreren Materialien');
      koerper.push(m);
      continue;
    }
    const geo = m.geometry;
    const pos = geo.getAttribute('position');
    const idx = geo.getIndex();
    const anz = Math.floor((idx ? idx.count : pos.count) / 3);
    const ecke = (t, k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
    const vorn = [], hinten = [];
    for (let t = 0; t < anz; t++) {
      const a = ecke(t, 0), b = ecke(t, 1), c = ecke(t, 2);
      const z = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      (z < zGrenze ? vorn : hinten).push(a, b, c);
    }
    if (!vorn.length) { koerper.push(m); continue; }
    if (hinten.length) koerper.push({ geometry: _teilGeometrie(geo, hinten), material: m.material });
    klappe.push({ geometry: _teilGeometrie(geo, vorn), material: m.material });
  }
  return { koerper, klappe };
}

/** Eigene Geometrie aus einer Eckpunktliste; nur die benutzten Eckpunkte kommen mit. */
function _teilGeometrie(geo, liste) {
  const karte = new Map();
  const index = new Uint32Array(liste.length);
  for (let i = 0; i < liste.length; i++) {
    const alt = liste[i];
    let neu = karte.get(alt);
    if (neu === undefined) { neu = karte.size; karte.set(alt, neu); }
    index[i] = neu;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const n = attr.itemSize;
    const daten = new Float32Array(karte.size * n);
    for (const [alt, neu] of karte) {
      for (let k = 0; k < n; k++) daten[neu * n + k] = attr.getComponent(alt, k);
    }
    g.setAttribute(name, new THREE.BufferAttribute(daten, n));
  }
  g.setIndex(new THREE.BufferAttribute(karte.size > 65535 ? index : new Uint16Array(index), 1));
  g.computeBoundingBox();
  return g;
}

/*
 * Referenzwaffen, gemessen mit messeSitze (handcheck.html?ref=1, 04.12.2026).
 * Die Haende und Animationen sind auf diese beiden von Hand eingemessenen Waffen abgestimmt.
 * Jede automatisch eingepasste Waffe wird so verschoben, dass Griff-Hinterkante und
 * Laufachse auf denen der Referenz liegen - dann greift die Hand dort, wo sie es gelernt hat.
 */
export const REFERENZ = {
  gewehr: {                      // Taiga-47 (ak_tripo)
    griffHinten: 0.0642,
    bohrung: 0.1077,
    kimmeZ: -0.1578,             // 22 cm vor der Griff-Hinterkante
    kimmeUeberLauf: 0.044,
    eyeRelief: 0.34,             // Wangenanschlag: Auge 34 cm hinter der Kimme
    handZ: -0.255,               // Knoechel der Stuetzhand auf dem Handschutz
  },
  pistole: {                     // Vintage 9 (pistol_meshy)
    griffHinten: 0.0261,
    bohrung: 0.0311,
    kimmeZ: 0.0,                 // Kimme sitzt direkt ueber dem Griff
    kimmeUeberLauf: 0.021,
  },
};
