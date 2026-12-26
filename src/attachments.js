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
  { id: 'seite', name: 'Lampe', typ: 'light' },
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
/*  Sitze je Waffe                                                                                */
/* ---------------------------------------------------------------------------------------------- */

/**
 * Wo an jeder Waffe die Aufsaetze sitzen, von Hand auf Massblaettern abgelesen (Seitenriss mit Zentimeter-Netz, Schnitte von
 * hinten). Meter im Waffenrahmen: x nach rechts, y nach oben, -z nach vorn. Bei den Waffen aus arsenal2.js liegt der Ursprung am
 * Laufende (y = 0 ist der Lauf), bei denen aus arsenal.js am Griff.
 *
 * Sven, 26.12.2026: "passe auch nochmal die aufsaetze richtig an die waffen an das die visire richtig sitzen und funktionieren".
 * Vorher wurde die Schiene geraten: Am Sturmgewehr stand jedes Visier oben auf der alten Kimme, am M249 auf dem Visierfuss.
 *
 *   schiene  y Oberkante, von/bis wo sie laengs liegt, z Wunschplatz fuer die Mitte des Visierfusses
 *   klapp    Kimme, Korn oder Tragegriff der Waffe: verschwinden, solange ein Visier drauf ist. [z0, z1, y0, y1]
 *   lampe    haengt unter dem Lauf (Sven, 26.12.2026: "die taschenlampe mach die unter der waffe fest"): y Unterkante der Waffe,
 *            z Mitte der Lampe, vor der linken Hand; k = Groesse (nur wo wenig Platz ist); halter = Schienenstueck, das vom Handschutz
 *            nach vorn reicht [y0, y1, z0, z1], weil die Hand bis an sein Ende greift
 *   muendung die Waffe hat schon einen Daempfer: er weicht dem gewaehlten Muendungsteil (klapp), das bei z sitzt; deckel = Radius
 *            der dunklen Scheibe, die das offene Ende dahinter schliesst (nur arsenal2.js)
 *
 * Nur arsenal.js, eigenes Visier der Waffe (visierRichten dort): mitte = so weit liegt die Mittelebene des Modells neben x = 0,
 * lauf = echte Hoehe des Laufs, linie = [x, y] Visierlinie, kerbe = Rille durch die Kimme { x: halbe Breite, y: Grund, z: [von, bis],
 * wand: [[von, bis, Oberkante], ...] }, korn = Stift vorn { y: [Fuss, Spitze], z, b: Dicke }, weg = misslungene Teile des Modells
 * [z0, z1, y0, y1], klotz = dafuer eingesetzte Quader [x0, x1, y0, y1, z0, z1] (x ab der Visierlinie).
 */
export const SITZ = {
  // arsenal2.js, Ursprung am Laufende
  w2_kampfgewehr: { schiene: { y: 0.0325, von: 0.505, bis: 0.725, z: 0.63 }, klapp: [[0.715, 0.78, 0.0345]], lampe: { y: -0.019, z: 0.285 } },
  w2_sniper: { schiene: { y: 0.0222, von: 0.63, bis: 0.815, z: 0.74 }, lampe: { y: -0.0455, z: 0.457, k: 0.85 } },
  w2_granatwerfer: { schiene: { y: 0.076, von: 0.372, bis: 0.47, z: 0.42 } },
  w2_lmg: { schiene: { y: 0.0405, von: 0.56, bis: 0.695, z: 0.635 }, klapp: [[0.69, 0.765, 0.0425]] },
  w2_m16: { schiene: { y: 0.0563, von: 0.232, bis: 0.6574, z: 0.6 }, klapp: [[0.2398, 0.2985, 0.058], [0.5955, 0.6652, 0.058]], lampe: { y: -0.0487, z: 0.0773, halter: [-0.0487, -0.0379, 0.0309, 0.2707] },
    muendung: { z: 0.232, klapp: [[-0.0464, 0.2305, -1]], deckel: 0.0271 } },
  w2_m4: { schiene: { y: 0.032, von: 0.392, bis: 0.6, z: 0.475 }, klapp: [[0.53, 0.595, 0.0335], [0.135, 0.205, 0.021]], lampe: { y: -0.0105, z: 0.115 } },
  w2_gewehr3: { schiene: { y: 0.0355, von: 0.445, bis: 0.63, z: 0.535 }, klapp: [[0.435, 0.635, 0.0372], [0.175, 0.245, 0.024]], lampe: { y: -0.0115, z: 0.125 } },
  w2_pp19: { schiene: { y: 0.0385, von: 0.27, bis: 0.43, z: 0.345 }, lampe: { y: -0.011, z: 0.012, k: 0.78 } },
  // arsenal.js, Ursprung am Griff
  m249_saw: { schiene: { y: 0.133, von: -0.13, bis: 0.06, z: -0.03 }, klapp: [[-0.02, 0.045, 0.1355], [-0.165, -0.065, 0.1405]], lampe: { y: 0.1, z: -0.455 },
    linie: [0, 0.1538], kerbe: { x: 0.0027, y: 0.1497, z: [0.012, 0.032], wand: [[0.019, 0.026, 0.154]] }, korn: { y: [0.147, 0.1538], z: -0.354, b: 0.002 } },
};

/**
 * Rille durch die Kimme schneiden: der Kasten |x - mitte| < k.x, y > k.y, z in k.z kommt sauber heraus, die Waende werden dunkel.
 * Die erzeugten Modelle haben dort einen vollen Klotz, durch den man beim Zielen nicht sieht. teile: [{ geometry, material }]
 */
export function kerbeSchneiden(teile, k, mitte = 0) {
  const x0 = mitte - k.x, x1 = mitte + k.x, [z0, z1] = k.z, y0 = k.y;
  const ebenen = [[[1, 0, 0], x1], [[-1, 0, 0], -x0], [[0, -1, 0], -y0], [[0, 0, 1], z1], [[0, 0, -1], -z0]];
  for (const t of teile) {
    const g = t.geometry, pos = g.attributes.position, ix = g.index, zahl = ix ? ix.count : pos.count;
    const namen = ['position', ...Object.keys(g.attributes).filter((n) => n !== 'position')], liste = [], neu = [];
    const lies = (i) => namen.flatMap((n) => { const a = g.attributes[n], r = []; for (let j = 0; j < a.itemSize; j++) r.push(a.getComponent(i, j)); return r; });
    for (let q = 0; q + 2 < zahl; q += 3) {
      const e = [0, 1, 2].map((j) => (ix ? ix.getX(q + j) : q + j));
      const X = e.map((i) => pos.getX(i)), Y = e.map((i) => pos.getY(i)), Z = e.map((i) => pos.getZ(i));
      if (Math.min(...X) >= x1 || Math.max(...X) <= x0 || Math.max(...Y) <= y0 || Math.min(...Z) >= z1 || Math.max(...Z) <= z0) { liste.push(...e); continue; }
      let drin = [e.map(lies)];
      const raus = [];
      for (const [n, d] of ebenen) { const weiter = []; for (const x of drin) { const [a, i] = teile3(x, n, d); raus.push(...a); weiter.push(...i); } drin = weiter; if (!drin.length) break; }
      if (drin.length) neu.push(...raus); else liste.push(...e);
    }
    if (!neu.length && liste.length === zahl) continue;    // liegt nicht in der Rille
    const anz = pos.count, ng = new THREE.BufferGeometry();
    let ab = 0;
    for (const n of namen) {
      const a = g.attributes[n], w = a.itemSize, d = new Float32Array((anz + neu.length * 3) * w);
      for (let i = 0; i < anz; i++) for (let j = 0; j < w; j++) d[i * w + j] = a.getComponent(i, j);
      let o = anz * w;
      for (const tri of neu) for (const p of tri) for (let j = 0; j < w; j++) d[o++] = p[ab + j];
      ng.setAttribute(n, new THREE.BufferAttribute(d, w)); ab += w;
    }
    for (let i = 0; i < neu.length * 3; i++) liste.push(anz + i);
    ng.setIndex(liste); ng.computeBoundingBox();
    t.geometry = ng;
  }
  const p = [];
  const flaeche = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const [a, b, oben] of k.wand || []) {
    for (const x of [x0, x1]) flaeche([x, y0, a], [x, y0, b], [x, oben, b], [x, oben, a]);
    flaeche([x0, y0, a], [x1, y0, a], [x1, y0, b], [x0, y0, b]);
  }
  const wand = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  wand.computeVertexNormals(); wand.computeBoundingBox();
  teile.push({ geometry: wand, material: new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.85, metalness: 0.1, side: THREE.DoubleSide }) });
}

/** Eigene Kimme, Korn oder Tragegriff einer Waffe als eigene Netze abtrennen, damit sie sich ausblenden lassen.
 * netze: Netze der Waffe (mit Skelett: in Ruhehaltung). zumRahmen: Matrix aus dem Raum, in dem matrixWorld der Netze gilt. */
export function klappteile(netze, zumRahmen, kaesten) {
  const neu = [], v = new THREE.Vector3();
  if (!kaesten?.length) return neu;
  for (const o of netze) {
    const geo = o.geometry, pos = geo.attributes.position, ix = geo.index;
    if (Array.isArray(o.material) || !pos) continue;
    const M = zumRahmen.clone().multiply(o.matrixWorld), y = new Float32Array(pos.count), z = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) { o.getVertexPosition(i, v).applyMatrix4(M); y[i] = v.y; z[i] = v.z; }
    const rest = [], weg = [], zahl = ix ? ix.count : pos.count;
    for (let t = 0; t + 2 < zahl; t += 3) {
      const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2;
      const my = (y[a] + y[b] + y[c]) / 3, mz = (z[a] + z[b] + z[c]) / 3;
      (kaesten.some((k) => mz >= k[0] && mz <= k[1] && my >= k[2] && my <= (k[3] ?? Infinity)) ? weg : rest).push(a, b, c);
    }
    if (!weg.length) continue;
    const teil = (liste) => {                              // gleiche Eckpunkte, nur eine andere Dreiecksliste
      const g = new THREE.BufferGeometry();
      for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, a);
      g.setIndex(liste);
      g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere;
      return g;
    };
    const m = o.isSkinnedMesh ? new THREE.SkinnedMesh(teil(weg), o.material) : new THREE.Mesh(teil(weg), o.material);
    m.name = `${o.name}-klapp`;
    m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale);
    m.matrixAutoUpdate = o.matrixAutoUpdate; if (!m.matrixAutoUpdate) m.matrix.copy(o.matrix);
    m.frustumCulled = o.frustumCulled; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder;
    Object.assign(m.userData, o.userData);
    if (o.isSkinnedMesh) m.bind(o.skeleton, o.bindMatrix);
    o.geometry = teil(rest);
    o.parent.add(m);
    neu.push(m);
  }
  return neu;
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
        mat.opacity = e.glas ?? Math.min(src.opacity ?? 1, 0.3);
        mat.depthWrite = false;
        mat.side = THREE.DoubleSide;
        mat.roughness = 0.15;
        mat.metalness = 0;
      }
      meshes.push({ geometry: geo, material: mat });
    });
    if (!meshes.length) throw new Error(`Aufsatz ${e.id}: kein Mesh`);
    if (e.type === 'sight' && e.fenster) fensterBauen(e, meshes, boxen);
    if (e.absehen === 'korn') kornBauen(e, meshes, boxen);
    return { meshes, boxen };
  });
  _teile.set(e.id, p);
  p.catch(() => _teile.delete(e.id));
  return p;
}

/** Ein Dreieck (drei Ecken mit allen Werten) an einer Ebene teilen: [aussen, innen] als Listen von Dreiecken. n*p > d ist aussen. */
function teile3(tri, n, d) {
  const w = tri.map((p) => n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d);
  if (w.every((x) => x >= 0)) return [[tri], []];
  if (w.every((x) => x <= 0)) return [[], [tri]];
  const aussen = [], innen = [];
  for (let i = 0; i < 3; i++) {
    const a = tri[i], b = tri[(i + 1) % 3], wa = w[i], wb = w[(i + 1) % 3];
    (wa >= 0 ? aussen : innen).push(a);
    if ((wa >= 0) !== (wb >= 0)) { const t = wa / (wa - wb), m = a.map((x, k) => x + (b[k] - x) * t); aussen.push(m); innen.push(m); }
  }
  const faecher = (v) => { const r = []; for (let i = 1; i + 1 < v.length; i++) r.push([v[0], v[i], v[i + 1]]); return r; };
  return [faecher(aussen), faecher(innen)];
}

/**
 * Durchblick und Glas eines Visiers. Vorher suchte eine Regel nach "Linsen" und schnitt ganze Dreiecke heraus: Zacken im Rahmen,
 * und beim Rotpunkt und beim Holovisier traf sie den Sockel statt des Fensters. Jetzt steht im Manifest, wo das Fenster ist.
 *
 *   e.fenster = { x, y, b, h }          offener Rahmen: nur die Scheibe einsetzen (z = Lage laengs, Meter ab Mitte)
 *             = { r, loch: true, ... }  zugebautes Modell: ein sauberes rundes Loch durch alles hindurch, mit Rohrwand
 *               haube: {y, b, h, bis}   dazu ein eckiges Loch durch die Vorderwand (alles vor z = bis)
 * Masse in Metern am fertigen Aufsatz, y ab Auflage (Schienenoberkante).
 */
function fensterBauen(e, meshes, boxen) {
  const f = e.fenster, { m4, nach } = aufsatzGrund(e, boxen), zurueck = m4.clone().invert();
  const y0 = nach.min.y + (e.fuss ?? 0), x0 = (nach.min.x + nach.max.x) / 2 + (e.sicht?.[0] ?? 0), yS = y0 + (e.sicht?.[1] ?? 0);
  const dunkel = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  const glas = new THREE.MeshStandardMaterial({ color: 0x9cc7dd, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide });
  if (f.loch) {
    const N = 20, ebenen = [];                              // rundes Loch als Zwanzigeck laengs der Sehachse
    for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI * 2, n = [Math.cos(a), Math.sin(a), 0]; ebenen.push([n, n[0] * x0 + n[1] * yS + f.r]); }
    const schnitte = [[ebenen, Infinity]];
    if (f.haube) {
      const h = f.haube, yh = y0 + h.y;
      schnitte.push([[[[1, 0, 0], x0 + h.b], [[-1, 0, 0], -x0 + h.b], [[0, 1, 0], yh + h.h], [[0, -1, 0], -yh + h.h]], h.bis]);
    }
    for (const m of meshes) {
      if (m.material.transparent) continue;
      m.geometry.applyMatrix4(m4);
      const g = m.geometry, namen = Object.keys(g.attributes).filter((n) => n === 'position' || n === 'normal' || n === 'uv');
      const lies = (i) => namen.flatMap((n) => { const a = g.attributes[n], r = []; for (let k = 0; k < a.itemSize; k++) r.push(a.getComponent(i, k)); return r; });
      const ix = g.index, zahl = ix ? ix.count : g.attributes.position.count;
      namen.sort((a, b) => (a === 'position' ? -1 : b === 'position' ? 1 : 0));
      let alle = [];
      for (let t = 0; t + 2 < zahl; t += 3) alle.push([0, 1, 2].map((k) => lies(ix ? ix.getX(t + k) : t + k)));
      for (const [eb, bis] of schnitte) {
        const bleibt = [];
        for (const tri of alle) {
          if (Math.min(tri[0][2], tri[1][2], tri[2][2]) > bis) { bleibt.push(tri); continue; }
          let drin = [tri];
          const raus = [];
          for (const [n, d] of eb) { const weiter = []; for (const x of drin) { const [a, i] = teile3(x, n, d); raus.push(...a); weiter.push(...i); } drin = weiter; if (!drin.length) break; }
          if (drin.length) bleibt.push(...raus); else bleibt.push(tri);   // nichts getroffen: Dreieck ganz lassen
        }
        alle = bleibt;
      }
      const neu = new THREE.BufferGeometry();
      let ab = 0;
      for (const n of namen) {
        const k = g.attributes[n].itemSize, d = new Float32Array(alle.length * 3 * k); let q = 0;
        for (const tri of alle) for (const p of tri) for (let j = 0; j < k; j++) d[q++] = p[ab + j];
        neu.setAttribute(n, new THREE.BufferAttribute(d, k)); ab += k;
      }
      neu.applyMatrix4(zurueck); neu.computeBoundingBox();
      m.geometry = neu;
    }
    // Rohrwand, sonst schaut man von innen durch die Huelle ins Freie
    const [za, zb] = f.rohr, rohr = new THREE.CylinderGeometry(f.r, f.r, zb - za, 24, 1, true).rotateX(Math.PI / 2).translate(x0, yS, (za + zb) / 2);
    meshes.push({ geometry: rohr.applyMatrix4(zurueck), material: dunkel });
    const linse = new THREE.CircleGeometry(f.r, 24).translate(x0, yS, zb - 0.002);
    meshes.push({ geometry: linse.applyMatrix4(zurueck), material: glas });
  }
  const b = f.haube?.b ?? f.b, h = f.haube?.h ?? f.h;
  if (b) {
    const pl = (f.form ? new THREE.ShapeGeometry(new THREE.Shape(f.form.map(([x, y]) => new THREE.Vector2(x * b, y * h)))) : new THREE.PlaneGeometry(b * 2, h * 2))
      .translate(x0 + (f.x ?? 0), y0 + (f.haube?.y ?? f.y ?? e.sicht[1]), f.haube?.z ?? f.z ?? 0);
    meshes.push({ geometry: pl.applyMatrix4(zurueck), material: glas });
  }
}
/**
 * Korn zur Klappkimme: derselbe Fuss mit denselben Backen, statt des Lochblatts ein Stift bis auf die Sehachse, Spitze rot.
 * fitAttachment setzt es ans vordere Ende der Schiene. Vorher gab es nur die Kimme, und durch das Loch sah man ins Leere.
 */
function kornBauen(e, meshes, boxen) {
  const { m4, nach } = aufsatzGrund(e, boxen), zurueck = m4.clone().invert();
  const h = nach.max.y - nach.min.y, y0 = nach.min.y + (e.fuss ?? 0), yS = y0 + e.sicht[1], v = new THREE.Vector3();
  for (const m of [...meshes]) {
    const g = m.geometry, ix = g.index, pos = g.attributes.position, zahl = ix ? ix.count : pos.count, liste = [];
    for (let t = 0; t + 2 < zahl; t += 3) {
      const e3 = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k));
      let x = 0, y = 0;
      for (const i of e3) { v.fromBufferAttribute(pos, i).applyMatrix4(m4); x += Math.abs(v.x) / 3; y += v.y / 3; }
      if (x < h * 0.09 && y > nach.min.y + h * 0.56) continue;   // Lochblatt
      liste.push(...e3);
    }
    meshes.push({ geometry: _teilGeometrie(g, liste), material: m.material, vorn: true });
  }
  const stift = (y1, y2, dick, farbe, glueht = 0) => {
    const g = new THREE.BoxGeometry(dick, y2 - y1, dick).translate(0, (y1 + y2) / 2, 0).applyMatrix4(zurueck);
    meshes.push({ geometry: g, material: new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6, metalness: 0.1, emissive: farbe, emissiveIntensity: glueht }), vorn: true });
  };
  stift(nach.min.y + h * 0.5, yS - 0.0012, 0.0014, 0x101113);
  stift(yS - 0.0012, yS + 0.0004, 0.0015, 0xff3b1f, 0.8);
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

/** Schritt 1 und 2 von fitAttachment: ausrichten und auf Groesse bringen, Mitte im Ursprung. nach: Huelle danach. */
function aufsatzGrund(e, boxen) {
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

  // Lage nach dem Drehen ausmessen
  const nach = new THREE.Box3();
  for (const b of boxen) nach.union(b.clone().applyMatrix4(m4));
  return { m4, nach };
}

/**
 * Richtet ein Aufsatzmodell aus und setzt es an den Steckpunkt der Waffe.
 *
 * @param {object} e      Manifest-Eintrag des Aufsatzes (id, type, slot, optional fit/len)
 * @param {THREE.Box3[]} boxen  Bounding Boxes der Meshes des Aufsatzes, in Weltlage des GLB
 * @param {object} nodes  Knotenpunkte der Waffe (muzzle, rail, unterlauf, lampe, magSeat)
 * @returns {{ m4: THREE.Matrix4, nodes: object }} Transformation und die Punkte, die der
 *          Aufsatz der Waffe aufzwingt (z. B. eine neue Visierlinie).
 */
export function fitAttachment(e, boxen, nodes) {
  const f = e.fit || {}, lampe = e.type === 'light' ? nodes.lampe : null;
  const { m4, nach } = aufsatzGrund(lampe?.k ? { ...e, fit: { ...f, scale: (f.scale ?? 1) * lampe.k } } : e, boxen);

  // 3. an den Steckpunkt schieben
  const bohrung = nodes.muzzle ? nodes.muzzle[1] : 0;
  let ziel = [0, 0, 0];
  let auflage = null, vornVersatz = 0;   // auflage: Hoehe, auf der ein Visier aufliegt

  if (e.type === 'sight') {
    // Der Fuss greift um die Schiene: seine Auflage (e.fuss ueber der Unterkante) kommt genau auf die Oberkante der Schiene.
    const sch = nodes.schiene ?? schieneGeraten(nodes, nach, bohrung);
    auflage = sch.y;
    const [fa, fb] = e.fussZ ?? [nach.min.z, nach.max.z], halb = (fb - fa) / 2;
    const passt = sch.bis - sch.von > 2 * halb;
    let zm = passt ? Math.min(sch.bis - halb, Math.max(sch.von + halb, sch.z)) : (sch.von + sch.bis) / 2;
    // Kimme und Korn: die Kimme ans hintere Ende der Schiene, das Korn ans vordere
    if (e.absehen === 'korn' && passt) { zm = sch.bis - halb - 0.003; vornVersatz = sch.von + halb + 0.003 - zm; }
    ziel = [-(nach.min.x + nach.max.x) / 2 - (e.sicht?.[0] ?? 0), auflage - nach.min.y - (e.fuss ?? 0), zm - (fa + fb) / 2];
  } else if (e.type === 'light') {
    // Lampe haengt unter dem Lauf: ihre Schienenklemme zeigt nach oben und liegt an der Unterkante der Waffe
    const u = lampe ?? { y: bohrung - 0.012, z: nodes.muzzle[2] + 0.15 };
    ziel = [-(nach.min.x + nach.max.x) / 2, u.y - nach.max.y + (e.fuss ?? 0) * (u.k ?? 1), u.z - (nach.min.z + nach.max.z) / 2];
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

  // Sichtlinie: Mitte des Fensters, im Manifest als Hoehe ueber der Schiene ("sicht": [x, y], abgelesen am Massblatt des Visiers).
  // Sven, 15.12.2026: "die waffen liegen beim zielen noch falsch" - damals zielte das Auge auf die Mitte der ganzen Huelle.
  const sichtY = e.type === 'sight' ? auflage + (e.sicht?.[1] ?? (nach.max.y - nach.min.y) / 2) : 0;

  // 4. Was der Aufsatz der Waffe aufzwingt
  const fertig = new THREE.Box3();
  for (const b of boxen) fertig.union(b.clone().applyMatrix4(m4));
  const eigen = {};
  if (e.type === 'sight') {
    // Neue Visierlinie: Mitte des Fensters. auge: so weit dahinter steht das Auge beim Zielen (Meter, ab der Scheibe)
    const mz = (fertig.min.z + fertig.max.z) / 2;
    eigen.sight = [0, sichtY, mz + (e.fenster?.z ?? 0)];
    eigen.augeZ = eigen.sight[2] + (e.auge ?? 0.16);
    if (e.absehen === 'korn') eigen.vorn = new THREE.Matrix4().makeTranslation(0, 0, vornVersatz).multiply(m4);
    eigen.ueberLauf = eigen.sight[1] - bohrung;   // zum Nachrechnen gegen die Laufachse
    if (e.zoom) eigen.zoom = e.zoom;
  }
  if (e.type === 'muzzle') {
    eigen.muzzle = [0, bohrung, fertig.min.z - 0.02];   // Muendungsfeuer wandert nach vorn
  }
  return { m4, nodes: eigen, box: fertig };
}

/** Ersatz fuer Waffen ohne Eintrag in SITZ: Oberkante des Gehaeuses unter dem Visier (Profil aus messeSitze). */
function schieneGeraten(nodes, nach, bohrung) {
  const r = nodes.rail || [0, bohrung + 0.03, nodes.muzzle[2] + 0.35], p = nodes.railProfil;
  let y = r[1];
  if (p) {
    const halb = (nach.max.z - nach.min.z) / 2;
    const a = Math.max(0, Math.floor((r[2] - halb - p.z0) / p.bin)), b = Math.min(p.oben.length - 1, Math.floor((r[2] + halb - p.z0) / p.bin));
    let top = -Infinity;
    for (let k = a; k <= b; k++) if (p.oben[k] > top) top = p.oben[k];
    if (Number.isFinite(top)) y = Math.max(y, top);
  }
  return { y, z: r[2], von: r[2] - 0.08, bis: r[2] + 0.08 };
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
  gewehr: {                      // REFERENZ: Mass der alten Taiga-47, die Sitze anderer Gewehre haengen daran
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
