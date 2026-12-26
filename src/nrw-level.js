import * as THREE from 'three';
import { pointInPoly, closestOnPoly } from './poly2d.js';
import { MUCH_SHOPS, SHOP_TOP, drawShopAtlas, loadShopPhotos, shopPhotoOf, fotoMass, ladenfrontenStand } from './much-shops.js?v=97';
import { buildMuchLandmarks, muchWallTextures } from './much-landmarks.js?v=4';
import { ARAL, aralLadenHoehen, buildMuchTankstelle } from './much-tankstelle.js?v=4';
import { buildSchulstrasse, LOGGIA20, mitTiefgarage, inTiefgarage, tiefgarageLoch, tiefgarageGelaende, dach16aPunkte, einbuchtungDach20 } from './much-schulstrasse.js?v=36';
import { buildSchulhof, schulhofGelaende, schulhofHoehe, TREPPEN_LOECHER, VORDACH_SCHULE } from './much-schulhof.js?v=5';
import { loadCTreePack } from './tree-pack.js?v=3';
import { baumfeld } from './baumfeld.js?v=1';
import { kartenTeile } from './kartenspeicher.js?v=3';
import { halbe, normalen8 } from './knapp.js?v=1';
import { bildTextur, Luftbild, WELT, dachLage, abstandZu, gelaendeLesen, hoehenFunktion, belagRaster, bodenLoecher, gelaendeKacheln, wiesenRand, gelaendeRing, entpacken, CHUNK } from './nrw-boden.js?v=9';

/**
 * NRW-Geobasisdaten → echte Kulisse (Ordner assets/nrw/<ort>/, Daten aus tools/nrw_fetch.py, für Much aus tools/much_bauen.py):
 *  - Gelände aus DGM1 (1-m-Raster), belegt mit dem Luftbild (DOP), beides in nrw-boden.js
 *  - Gebäude aus dem 3D-Gebäudemodell LoD2: echte Grundrisse, Höhen und Dachformen;
 *    Dächer zeigen das echte Luftbild, Fassaden sind stilisiert (Gebäudefunktion → Fassadentyp)
 *  - Gauben (nur Much): das LoD2 kennt keine; gemessen aus den Laserpunkten (tools/gauben_finden.py → gauben.json),
 *    gezeichnet von much-gauben.js. Schulstraße 16–20 ist ausgenommen (von Hand gebaut)
 *  - Anbauten, Erker und Quergiebel (nur Much): ihre Dächer enden im LoD2 an der Hauswand; anbaudaecher.json
 *    (tools/anbaudaecher_finden.py) verlängert sie bis zur Kehle im Hauptdach
 *  - Bürgersteige, Spielplätze, Bushaltestellen (nur Much): ladeAusstattung (much-buergersteig.js, much-spielplatz.js,
 *    much-haltestellen.js), jedes Teil für sich abgesichert
 *  - REWE, ALDI und Rossmann (nur Much): nachgebaut in much-maerkte.js, ersetzen dort die Klötze aus dem LoD2
 *  - Schornsteine (nur Much): genauso gemessen (tools/kamine_finden.py → kamine.json), gezeichnet von much-gauben.js
 *  - Bäume an den echten Standorten (DOM1 − DGM1), Kronenfarbe aus dem Luftbild
 * Daten: Geobasis NRW, Datenlizenz Deutschland – Zero – 2.0.
 *
 * Leistung (große Spielfläche, schwache GPUs – dort kostet jeder Draw-Call spürbar GPU-Zeit):
 *  - Die Karte wird in Stücken gebaut (Häuser und Bäume je 128-m-Kachel, Straßen, Bürgersteige): bis NAHBAU rund um den Start
 *    vor dem ersten Bild, der Rest im Hintergrund, vom Spieler aus nach außen. Hindernisse stehen von Anfang an überall
 *  - Häuser (Wände + Dächer) je Kachel in EINEM Mesh: Fassaden aus einem Textur-Array,
 *    Dächer aus dem Luftbild, beides im selben Shader → 1 Draw-Call pro Kachel
 *  - Bäume (Kronen + Stämme) je Kachel zu einem Mesh gebacken, ferne Kacheln mit groben Kronen ohne Stämme
 *  - Lambert- statt PBR-Material für Boden, Häuser, Bäume (matte Flächen sehen gleich aus, kosten weniger)
 *  - Schuss-Treffer gegen unsichtbare Einzelgebäude-Hüllen statt gegen die großen Kachel-Meshes
 *
 * Hilfsfunktionen kommen per Parameter aus osm-level.js (kein Zirkel-Import).
 */
const _cp = { x: 0, z: 0, d2: 0 };
const LOKAL = ['localhost', '127.0.0.1', '::1', ''].includes(location.hostname);
// ?backen=1 (nur lokal): Ladenfronten frisch malen und das Bild für tools/ladenfronten_backen.mjs bereitlegen
const BACKEN = LOKAL && new URLSearchParams(location.search).get('backen') === '1';
const CACHE = new Map();          // pro Datenordner: Rohdaten, Texturen, Materialien

/** Dicke der Stämme auf der Deathmatch-Karte (m), wie man sie sieht: gleiche Rechnung wie STAMM_R in server/src/dm/karte.ts. */
const stammDicke = (h, r) => (r < 0.24 * h ? 0.022 * h : 0.052 * h * Math.min(1.25, r / (0.24 * h)));
const KACHEL = 128;                       // Haus- und Baumkacheln (m), Teiler der Luftbild-Bögen: wenige Meshes, trotzdem gutes Wegschneiden
const NAHBAU = 320;                       // so weit um den Start steht alles schon vor dem ersten Bild (dahinter ist der Nebel gut 90 % dicht)
const BOGEN_START = 130;                  // so weit um den Start ist das Luftbild vor dem ersten Bild scharf
const SICHT = 480;                        // weiter weg wird nichts gezeichnet (Nebel)
const TREE_HI = 250;                      // (vorher 120: Sven sah zu viele runde Kugelbäume) Bäume mit Stämmen + feinen Kronen bis zu diesem Kachelabstand (m)
const WALL_LAYERS = [
  'house',           // 0
  'house2',          // 1
  'slate',           // 2
  'fachwerk',        // 3
  'plain',           // 4
  'garage',          // 5
  'church',          // 6 (St. Martinus Altrosa)
  'fachwerk_shop',   // 7 (neutrales Fachwerk mit Ladenlokal im EG)
  'slate_shop',      // 8 (neutraler Schiefer mit Ladenlokal im EG)
  'shop_sparkasse',  // 9 (Kreissparkasse, Dr.-Wirtz-Str. 4)
  'brick',           // 10 (Klinker, z. B. Hauptstraße 24)
  'bank_eg',         // 11 (VR-Bank: Glas-Erdgeschoss mit Blende, 3,6-m-Geschosse)
  'bank_og',         // 12 (VR-Bank: Obergeschoss mit mintgrünen Paneelen – nur über bank_eg erreichbar)
  'fachwerk_gable',  // 13 (Bergischer Fachwerk-Giebel mit genau 1 Rundglas)
  'slate_gable',     // 14 (Bergischer Schiefer-Giebel mit genau 1 Rundglas)
  'house_gable',     // 15 (Putz-Giebel mit genau 1 Rundglas)
  // Haustüren (osm-level.js): nie direkt als Ebene vergeben, der Shader nimmt sie im Erdgeschoss-Feld mit der Tür
  'house_door',      // 16 (zu 0)
  'house2_door',     // 17 (zu 1)
  'slate_door',      // 18 (zu 2)
  'fachwerk_door',   // 19 (zu 3)
  'brick_door',      // 20 (zu 10 Klinker)
  'klinker',         // 21 (gelber Klinker, Dr.-Wirtz-/Schmerbachstraße)
  'klinker_door',    // 22 (zu 21)
  // Gauben (src/much-gauben.js, nur Much): Wände in Metern gekachelt, die Fenster füllen ihre Kachel ganz
  'gaube_schiefer', 'gaube_putz', 'gaube_brett', 'gaube_zink',              // 23–26
  'gaube_fenster', 'gaube_sprossen', 'gaube_fenster_dunkel',                // 27–29
  // Mauerwerk ohne Fenster, 2 m je Kachel (src/much-gauben.js)
  'wand_ziegel', 'wand_klinker', 'wand_bruchstein',                         // 30–32
  // Gemessene Fassaden (src/much-fassaden.js, nur Much): Fachwerkwand 3 m × ein Geschoss, danach die Öffnungen. Alles von
  // L_OEFF bis zum Ende der Liste zeichnet der Shader mit Tiefe, Einfassung und Glas (OEFFNUNG): hier nichts anderes anhängen.
  'wand_fachwerk',                                                          // 33
  // REWE, ALDI, Rossmann (src/much-maerkte.js): Blechdach, Dachgrün und Solarmodule; die Module müssen vor L_OEFF die letzten sein
  'dach_blech', 'dach_gras', 'dach_solar',                                  // 34–36
  'oeff_fenster1', 'oeff_fenster1g', 'oeff_fenster2', 'oeff_fenster2g', 'oeff_fenster2h', 'oeff_fenster2r', 'oeff_fenster2s',
  'oeff_fenster3', 'oeff_fenster3g', 'oeff_klein', 'oeff_glastuer1', 'oeff_glastuer2', 'oeff_gitter',
  'oeff_haustuer1', 'oeff_haustuer2', 'oeff_haustuer3', 'oeff_tor1', 'oeff_tor2', 'oeff_tor3',
  'oeff_band', 'oeff_bandmilch', 'oeff_schlitz', 'oeff_hoch', 'oeff_raster', 'oeff_schau', 'oeff_schaumilch', 'oeff_ladentuer',   // much-maerkte.js
];
const L_OEFF = WALL_LAYERS.indexOf('oeff_fenster1');
const L_VOR = WALL_LAYERS.indexOf('dach_solar');       // ab hier liegt etwas auf Wand oder Dach auf (Solarmodule, Öffnungen)
const L_CHURCH = WALL_LAYERS.indexOf('church'), L_BANK = WALL_LAYERS.indexOf('bank_eg'), L_BANK_OG = WALL_LAYERS.indexOf('bank_og');
const L_FW_GABLE = WALL_LAYERS.indexOf('fachwerk_gable'), L_SL_GABLE = WALL_LAYERS.indexOf('slate_gable'), L_HS_GABLE = WALL_LAYERS.indexOf('house_gable');
/** Geschosshöhe (Texturhöhe) und Achsbreite je Fassadenebene in Metern. */
const storeyOf = (layer) => (layer === L_CHURCH ? 8.0 : layer === L_BANK ? 3.6 : 2.9);
const bayOf = (layer) => (layer === 9 ? 5.5 : layer === L_CHURCH ? 4.0 : 3.0);
/**
 * Fassadenebenen, deren Kachel ein Fenster enthaelt. Nur fuer sie gilt Regel 1 aus CLAUDE.md:
 * die Wand muss auf GANZE Kacheln enden, sonst schneidet die Traufkante die oberste Fensterreihe durch.
 * Nicht dabei: 4 plain (fensterlos), 5 garage (Tor), 6 church (Kachel 4 m × 8 m), 13-15 Giebel.
 */
const WINDOWED = new Set([0, 1, 2, 3, 7, 8, 9, 10, 11, 12, 21]);
const hasWindows = (layer) => WINDOWED.has(layer);
/** Zielhoehe einer Fensterreihe beim Aufteilen einer Wand in ganze Geschosse. */
const storeyTargetOf = (layer) => (layer === L_BANK || layer === L_BANK_OG ? 3.6 : 2.85);
// Ebenen 7–9 haben ein Ladenlokal im EG (der Shader teilt EG / Obergeschosse), 9 im breiten 5,5-m-Raster.
// Die echten Läden der Hauptstraße bekommen stattdessen eine eigene Ladenfront (src/much-shops.js).
/** Wohnhaus-Ebenen, die eine Haustür bekommen können, und die Ebene mit ihrer Tür-Kachel. */
const DOOR_OF = { 0: 'house_door', 1: 'house2_door', 2: 'slate_door', 3: 'fachwerk_door', 10: 'brick_door', 21: 'klinker_door' };
const hasDoor = (layer) => DOOR_OF[layer] !== undefined;
const ROOF_LAYER = WALL_LAYERS.length;     // Ebene >= ROOF_LAYER = Dach: Farbe aus dem Luftbild
const ROOF_TINT = new THREE.Color('#d2d2d2');   // Luftbild leicht abdunkeln (wie der Boden)
const STUFE = new THREE.Color('#ffffff');
const UNTERBAU = new THREE.Color('#a29d94');
// Rund um den Kirchplatz in Much sind die Dächer dunkler Schiefer; das Luftbild zeigt sie in der Sonne hellgrau
// (Sven, 18.12.2026: „Ja, dunkler“). Gilt für Häuser bis 85 m um die Kirche.
const ROOF_SCHIEFER = new THREE.Color('#7a7c80');
function kirchplatzNah(b) {
  const g = b?.g?.[0];
  if (!g) return false;
  let x = 0, z = 0;
  for (let i = 0; i < g.length; i += 2) { x += g[i]; z += g[i + 1]; }
  x /= g.length / 2; z /= g.length / 2;
  return Math.hypot(x - 375, z + 15) < 85;
}

export { WALL_LAYERS, styleFor, wallArrayTexture, buildingMaterial, TBuf, addWall, addBuildingWalls, addRoof, facesOut, seedOf, frontHeights };

/** Stand der Luftbilder: bei neuen Bildern hochzählen, sonst zeigt der Browser die alten aus dem Zwischenspeicher. */
export const LUFTBILD_V = '?v=11';
/** Stand von Gelände, Häusern und Anbauten der großen Karte (tools/much_bauen.py, daecher_richten.py, anbaudaecher_finden.py). */
const MUCH_V = '?v=11';

/**
 * Gauben für Much: gemessene Liste (tools/gauben_finden.py) und Zeichner (much-gauben.js). Klappt etwas nicht, bleiben
 * die Dächer glatt und der Rest der Karte lädt normal weiter. GAUBEN_V nach dem Neuschreiben der Liste hochzählen.
 */
const GAUBEN_V = '?v=8';
async function ladeGauben(dir) {
  try {
    const [liste, zeichner, kamine] = await Promise.all([
      fetch(dir + 'gauben.json' + GAUBEN_V).then((r) => { if (!r.ok) throw new Error(`gauben.json: HTTP ${r.status}`); return r.json(); }),
      import('./much-gauben.js?v=6'),
      fetch(dir + 'kamine.json' + GAUBEN_V).then((r) => (r.ok ? r.json() : null)).catch(() => null),    // Schornsteine (tools/kamine_finden.py)
    ]);
    return { haus: liste.g, bauen: zeichner.gaubenBauen, texturen: zeichner.gaubenTexturen(), kamine: kamine?.k || {}, kamineBauen: zeichner.kamineBauen, wangenBauen: zeichner.wangenBauen };
  } catch (err) {
    console.warn('Gauben nicht ladbar – die Dächer bleiben glatt:', err);
    return null;
  }
}

/**
 * Ausstattung für Much: Bürgersteige (much-buergersteig.js mit tools/buergersteige_finden.py → buergersteige.json),
 * Spielplätze, Bushaltestellen, den Heldweg, Bäche und Brücken, Wiesen, Treppen. Jedes Teil für sich: klappt eines nicht, fehlt nur das. GEH_V nach dem
 * Neuschreiben der Bürgersteig-Liste hochzählen.
 */
const GEH_V = '?v=18';
const WASSER_V = '?v=2';       // wasser.json (tools/much_bach.py); ändert sich mit ihr auch das Gelände, MUCH_V hochzählen
const GRAS_V = '?v=6';         // gras.bin (tools/wiesen.py)
async function ladeAusstattung(dir) {
  const versuch = async (name, f) => { try { return await f(); } catch (err) { console.warn(name + ' nicht ladbar:', err); return null; } };
  const [geh, spielplatz, halt, held, wasser, wiese, villa, gruen, treppen, park, dachfenster, haus28, delta, nachbarn] = await Promise.all([
    versuch('Bürgersteige', async () => {
      const [daten, m, p] = await Promise.all([
        fetch(dir + 'buergersteige.json' + GEH_V).then((r) => { if (!r.ok) throw new Error(`buergersteige.json: HTTP ${r.status}`); return r.json(); }),
        import('./much-buergersteig.js?v=9'),
        import('./much-parkplatz.js?v=5').catch(() => null),
      ]);
      return m.buergersteige(p ? p.parkPflaster(daten) : daten);
    }),
    versuch('Spielplätze', async () => (await import('./much-spielplatz.js?v=4')).buildSpielplaetze),
    versuch('Haltestellen', async () => (await import('./much-haltestellen.js?v=8')).buildHaltestellen),
    versuch('Heldweg', () => import('./much-heldweg.js?v=3')),
    versuch('Bäche und Brücken', async () => {
      const [daten, m] = await Promise.all([
        fetch(dir + 'wasser.json' + WASSER_V).then((r) => { if (!r.ok) throw new Error(`wasser.json: HTTP ${r.status}`); return r.json(); }),
        import('./much-wasser.js?v=5'),
      ]);
      return m.gewaesser(daten);
    }),
    versuch('Wiesen', async () => {
      const [roh, m] = await Promise.all([
        fetch(dir + 'gras.bin' + GRAS_V).then((r) => { if (!r.ok) throw new Error(`gras.bin: HTTP ${r.status}`); return r.arrayBuffer(); }),
        import('./much-wiese.js?v=6'),
      ]);
      return m.wiesen(await entpacken(roh));
    }),
    versuch('Hang vor Hauptstraße 35', () => import('./much-villa.js?v=5')),
    versuch('Kreisel und Büsche', () => import('./much-gruen.js?v=5')),
    versuch('Treppen', () => import('./much-treppen.js?v=3')),
    versuch('Parkplatz neben dem Hazal', () => import('./much-parkplatz.js?v=5')),
    versuch('Dachfenster', () => import('./much-dachfenster.js?v=2')),
    versuch('Rückseite Hauptstraße 28', () => import('./much-haus28.js?v=7')),
    versuch('Delta Optik', () => import('./much-delta.js?v=3')),
    versuch('Häuser nach Svens Fotos', () => import('./much-nachbarn.js?v=66')),
  ]);
  // Häuser, die much-spielplatz.js als offene Hütten baut (Fatimakapelle: Schutzhütte und Grillhütte)
  const ohneHaus = new Set(spielplatz ? ['DENW46AL1000UqOU', 'DENW46AL1000Uq8e'] : []);
  return { geh, wasser, wiese, villa, gruen, treppen, park, haus28, delta, nachbarn, ohneHaus, bauten: [spielplatz, halt, held?.buildHeldweg, villa?.buildVilla, gruen?.buildGruen, treppen?.buildTreppen, park?.buildPark, dachfenster?.buildDachfenster, haus28?.buildHaus28, delta?.buildDelta, nachbarn?.buildNachbarn].filter(Boolean), gepflastert: [...(held?.HELDWEG_OHNE_ASPHALT || []), ...(nachbarn?.OHNE_ASPHALT || [])] };
}

/**
 * Gemessene Fassaden für Much: Liste (tools/fassaden_finden.py) und Zeichner (much-fassaden.js). Klappt etwas nicht, sehen
 * die Häuser aus wie vorher (addBuildingWalls). FASSADEN_V nach dem Neuschreiben der Liste hochzählen.
 */
const FASSADEN_V = '?v=50';
async function ladeFassaden(dir) {
  try {
    const [liste, m] = await Promise.all([
      fetch(dir + 'fassaden.json' + FASSADEN_V).then((r) => { if (!r.ok) throw new Error(`fassaden.json: HTTP ${r.status}`); return r.json(); }),
      import('./much-fassaden.js?v=9'),
    ]);
    // Türen und Fenster unter Vordächern stehen beim Vordach und gehören zur Wand des Hauses dahinter
    for (const d of Object.values(liste.d)) for (const [id, ...w] of d.w || []) if (liste.h[id]) (liste.h[id].w ||= []).push(w);
    return { haus: liste.h, groessen: liste.g, offen: liste.d, texturen: m.fassadenTexturen(),
      bauen: m.fassadeBauen, daecherOeffnen: m.daecherOeffnen, offenesDach: m.offenesDachBauen, wandFuss: m.wandFuss, tritte: m.tritteRaster };
  } catch (err) {
    console.warn('Fassaden nicht ladbar – die Häuser bleiben wie vorher:', err);
    return null;
  }
}

/** REWE, ALDI und Rossmann in Much, nachgebaut (much-maerkte.js). Klappt etwas nicht, bleiben die Klötze aus dem LoD2. */
async function ladeMaerkte() {
  try {
    const m = await import('./much-maerkte.js?v=10');
    return { texturen: m.maerkteTexturen(), gelaende: m.maerkteGelaende, loecher: m.maerkteLoecher, umbauen: m.maerkteUmbauen, zeichnen: m.marktZeichnen, bauen: m.buildMaerkte, da: [] };
  } catch (err) {
    console.warn('Märkte nicht ladbar – REWE, ALDI und Rossmann bleiben wie vorher:', err);
    return null;
  }
}

/** Dachstücke von Anbauten bis zur Kehle im Hauptdach (tools/anbaudaecher_finden.py): { Haus-ID: [[Ecken, Kanten mit Wange], …] } */
async function ladeAnbauten(dir) {
  try {
    const r = await fetch(dir + 'anbaudaecher.json' + MUCH_V);
    if (!r.ok) throw new Error(`anbaudaecher.json: HTTP ${r.status}`);
    return (await r.json()).a || {};
  } catch (err) { console.warn('Anbaudächer nicht ladbar – sie enden an der Hauswand:', err); return {}; }
}

/** Alle Rohdaten einer Karte. gelaende: Datei der großen Karte (osm-level.js), sonst terrain.bin; start { x, z }: dort das Luftbild zuerst. */
async function loadData(dir, gelaende, start) {
  const scharf = (lb) => { lb.umgebung(start.x, start.z, BOGEN_START); return lb; };      // schon mal anfangen, gewartet wird vor dem ersten Bild
  if (CACHE.has(dir)) { const D = CACHE.get(dir); scharf(D.lb); return D; }
  const ok = (r) => { if (!r.ok) throw new Error(`${r.url}: HTTP ${r.status}`); return r; };
  const v = gelaende ? MUCH_V : '';
  const metaDa = fetch(dir + 'meta.json' + LUFTBILD_V).then(ok).then(r => r.json());
  const bildDa = metaDa.then(async (meta) => {
    const lb = new Luftbild(dir, meta.dop, LUFTBILD_V);
    if (meta.name === 'much') lb.bodenArt = tiefgarageLoch;
    if (meta.dop.kacheln) scharf(lb);
    await lb.grundbild((meta.trees || []).some((t) => t.length < 5));      // Bäume ohne gespeicherte Farbe: aus dem Luftbild ablesen
    return lb;
  });
  // Karten ohne Much-Ausstattung: nur die Halme (Wersch: tools/wiesen_wersch.py)
  const grasDa = metaDa.then(async ({ gras }) => {
    if (!gras) return null;
    try {
      const [r, m] = await Promise.all([fetch(dir + gras.file).then(ok).then((a) => a.arrayBuffer()), import('./much-wiese.js?v=6')]);
      const w = m.wiesen(await entpacken(r), gras), lb = await bildDa;
      lb.bodenArt = (mat) => w.boden(mat);
      return w;
    } catch (err) { console.warn('Halme nicht ladbar:', err); return null; }
  });
  const extrasDa = metaDa.then((meta) => (meta.name === 'much' ? Promise.all([ladeGauben(dir), ladeAusstattung(dir), ladeFassaden(dir), ladeMaerkte(), ladeAnbauten(dir)]) : []));
  const [meta, roh, bj, lb, [gauben = null, ausstattung = null, fassaden = null, maerkte = null, anbau = null]] = await Promise.all([
    metaDa,
    fetch(dir + (gelaende || 'terrain.bin') + v).then(ok).then(r => r.arrayBuffer()),
    fetch(dir + 'buildings.json' + v).then(ok).then(r => r.json()),
    bildDa, extrasDa,
  ]);
  if (meta.name === 'much') {                                               // vor dem ersten Bodenmaterial (gelaendeKacheln)
    const loecher = [...TREPPEN_LOECHER, ...(maerkte?.loecher || []), ...(ausstattung?.treppen?.treppenLoecher || []), ...(ausstattung?.park?.parkLoecher || [])];
    lb.bodenArt = (m, bogen) => { tiefgarageLoch(m); bodenLoecher(m, loecher, bogen); ausstattung?.wiese?.boden(m); };
  }
  const data = {
    wiese: await grasDa,
    meta, q: await gelaendeLesen(roh, meta.terrain), buildings: bj.b, gauben, ausstattung, fassaden, maerkte, anbau, lb,
    mat: {
      trees: new THREE.MeshLambertMaterial({ vertexColors: true }),
      hull: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),     // Trefferhüllen (nie gezeichnet)
    },
  };
  CACHE.set(dir, data);
  return data;
}

/**
 * Shader-Stück für Fenster, Türen und Tore (Ebenen ab L_OEFF, gezeichnet von much-fassaden.js). Die Öffnung ist ein flaches
 * Rechteck in der Wand; hier bekommt sie Tiefe: der Blick läuft bis zur Scheibe weiter, die um vDoor Meter zurückliegt. Trifft er
 * vorher den Rand, sieht man die Laibung. Bild-Koordinaten 0…1 = Öffnung, außerhalb = Einfassung in der Wandebene.
 * vDoor = Einfassung (0 Fensterbank, 1 weiße Bretter, 2 dunkle Balken) + Tiefe in Metern. Deckkraft der Kachel: 1 = nimmt den Ton
 * des Hauses an (Rahmen, Tür, Tor), ½ = Glas, spiegelt den Himmel.
 */
const OEFFNUNG_VOR = 'vec3 ofX = dFdx( vViewPosition ), ofY = dFdy( vViewPosition );\nvec2 ofU = dFdx( vMapUv ), ofV = dFdy( vMapUv );';
const OEFFNUNG = [
  '  float art = floor( vDoor + 0.001 ), tief = vDoor - art;',
  '  vec3 ohneTon = 1.0 / max( vColor.rgb, vec3( 0.01 ) );                    // hebt den Ton auf, den der Shader danach aufmultipliziert',
  '  vec2 q = vMapUv, fw = max( abs( ofU ) + abs( ofV ), vec2( 1e-6 ) );',
  '  vec3 N = cross( ofX, ofY );',
  '  float nn = max( dot( N, N ), 1e-24 ), weg = tief * sqrt( nn ) / max( abs( dot( vViewPosition, N ) ), 1e-14 );',
  '  // d: so weit wandert der Blick auf dem Weg zur Scheibe über das Bild',
  '  vec2 d = ( weg / nn ) * ( dot( cross( vViewPosition, ofY ), N ) * ofU + dot( cross( ofX, vViewPosition ), N ) * ofV );',
  '  vec2 z = q + d, innen2 = min( q, 1.0 - q ) / fw, drin2 = min( z, 1.0 - z ) / fw;',
  '  float innen = clamp( min( innen2.x, innen2.y ) + 0.5, 0.0, 1.0 ), drin = clamp( min( drin2.x, drin2.y ) + 0.5, 0.0, 1.0 );',
  '  vec4 t = textureGrad( wallArray, vec3( clamp( z, 0.004, 0.996 ), floor( vLayer + 0.5 ) ), ofU, ofV );',
  '  float fest = clamp( t.a * 2.0 - 1.0, 0.0, 1.0 );',
  '  vec3 bild = t.rgb * mix( ohneTon, vec3( 1.0 ), fest ) * mix( 0.72, 1.0, smoothstep( 0.0, 0.1, 1.0 - z.y ) );   // Schatten vom Sturz',
  '  // Laibung: welche Seite trifft der Blick zuerst? Sturz dunkel, Fensterbank hell, nach hinten dunkler',
  '  vec2 bis = vec2( d.x < 0.0 ? q.x : 1.0 - q.x, d.y < 0.0 ? q.y : 1.0 - q.y ) / max( abs( d ), vec2( 1e-6 ) );',
  '  float licht = bis.x < bis.y ? ( d.x < 0.0 ? 0.6 : 0.7 ) : ( d.y < 0.0 ? 0.85 : 0.38 );',
  '  licht *= 1.0 - 0.35 * clamp( min( bis.x, bis.y ), 0.0, 1.0 );',
  '  vec3 laibung = vec3( 0.80, 0.79, 0.76 ) * licht * ohneTon;',
  '  vec3 einfassung = ( art > 1.5 ? vec3( 0.027, 0.018, 0.012 ) : art > 0.5 ? vec3( 0.80, 0.80, 0.77 ) : vec3( 0.50, 0.49, 0.46 ) ) * ohneTon;',
  '  wallTexel = vec4( mix( einfassung, mix( laibung, bild, drin ), innen ), 1.0 );',
  '  // Glas: Spiegelung von Himmel oder Boden, bei flachem Blick stärker',
  '  vec3 zumAuge = normalize( vViewPosition ), nach = N / sqrt( nn );',
  '  if ( dot( nach, zumAuge ) < 0.0 ) nach = - nach;',
  '  float hoch = dot( reflect( - zumAuge, nach ), viewMatrix[ 1 ].xyz );',
  '  float glanz = ( 0.05 + 0.5 * pow( 1.0 - clamp( dot( nach, zumAuge ), 0.0, 1.0 ), 3.0 ) ) * ( 1.0 - fest ) * drin * innen;',
  '  vec3 himmel = mix( vec3( 0.55, 0.64, 0.72 ), vec3( 0.22, 0.38, 0.62 ), clamp( hoch * 1.5, 0.0, 1.0 ) );',
  '  totalEmissiveRadiance += glanz * mix( vec3( 0.10, 0.11, 0.09 ), himmel, smoothstep( -0.05, 0.08, hoch ) );',
].join('\n');
/** Rückfall ohne Tiefe: nur das Bild der Öffnung. */
const OEFFNUNG_FLACH = '  wallTexel = vec4( texture( wallArray, vec3( clamp( vMapUv, 0.004, 0.996 ), floor( vLayer + 0.5 ) ) ).rgb, 1.0 );';

/**
 * Nimmt die Grafikkarte das Stück OEFFNUNG an? Alle Häuser hängen an einem Shader: ein Fehler darin ließe sie ganz
 * verschwinden. Deshalb wird das Stück einmal allein übersetzt; geht es nicht, zeigen die Häuser flache Fenster.
 */
let oeffnungGeht = null;
function oeffnungCode(renderer) {
  if (oeffnungGeht === null) {
    try {
      const gl = renderer.getContext(), sh = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(sh, ['#version 300 es', 'precision highp float;', 'precision highp int;', 'precision highp sampler2DArray;',
        'uniform highp sampler2DArray wallArray;', 'uniform mat4 viewMatrix;', 'in float vLayer;', 'in float vDoor;', 'in vec2 vMapUv;',
        'in vec3 vViewPosition;', 'in vec4 vColor;', 'out vec4 ausgabe;', 'void main() {', 'vec3 totalEmissiveRadiance = vec3( 0.0 );', 'vec4 wallTexel;',
        OEFFNUNG_VOR, '{', OEFFNUNG, '}', 'ausgabe = wallTexel + vec4( totalEmissiveRadiance, 0.0 );', '}'].join('\n'));
      gl.compileShader(sh);
      oeffnungGeht = !!gl.getShaderParameter(sh, gl.COMPILE_STATUS) || gl.isContextLost();
      if (!oeffnungGeht) console.warn('Fenster ohne Tiefe, der Shader wurde nicht angenommen:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
    } catch (err) {
      console.warn('Fenster ohne Tiefe:', err);
      oeffnungGeht = false;
    }
  }
  return oeffnungGeht ? OEFFNUNG : OEFFNUNG_FLACH;
}

/**
 * Häuser-Material: Fassaden (Textur-Array, je 256×256 aus osm-level.js) und Dächer (Luftbild) in EINEM
 * Shader. Bei Ladenlokalen teilt der Shader automatisch: Erdgeschoss = Schaufenster & Tür,
 * Obergeschosse = echter bergischer Schiefer oder Fachwerk.
 * dop = Luftbild der Dächer. dach (nur Karten mit Luftbild, nrw-boden.js): { lage, weit, weitLage } – wie die Dachkoordinaten in
 * Metern auf das Bild fallen (dachLage), dazu das grobe Bild für Dachstücke, die über das scharfe hinausragen. Die Werte stehen
 * danach unter mat.dach und dürfen sich im Spiel ändern. Ohne dach liegen die Dachkoordinaten schon im Bild (track-level.js).
 */
function buildingMaterial(arr, dop, dach = null) {
  const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);   // sorgt nur für UV-Varyings
  dummy.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({ map: dummy, vertexColors: true });   // einseitig: Wände sind nach außen ausgerichtet
  mat.dach = { dopMap: { value: dop }, dopLage: { value: dach ? dach.lage : new THREE.Vector4(1, 1, 0, 0) },
    dopWeit: { value: dach ? dach.weit : dop }, weitLage: { value: dach ? dach.weitLage : new THREE.Vector4(1, 1, 0, 0) } };
  mat.onBeforeCompile = (sh, renderer) => {
    sh.uniforms.wallArray = { value: arr };
    Object.assign(sh.uniforms, mat.dach);
    // door: 0 = keine Haustür an dieser Wand, sonst Nummer des Erdgeschoss-Felds mit der Tür + 1 (TBuf.door).
    // Fehlt das Attribut (andere Geometrie), liest WebGL 0 → keine Tür.
    // vRoofP/vRoofN: Lage und Neigung der Dachfläche für das Ziegelmuster (Mesh steht im Ursprung).
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float layer;\nattribute float door;\nvarying float vLayer;\nvarying float vDoor;\nvarying vec3 vRoofP;\nvarying vec3 vRoofN;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvLayer = layer;\n\tvDoor = door;\n\tvRoofP = position;\n\tvRoofN = normal;')
      // Öffnungen liegen genau in der Wand, Solarmodule dicht auf dem Dach: für den Tiefentest gut ein Promille näher, sonst flimmert es
      .replace('#include <project_vertex>', `#include <project_vertex>\n\tif ( layer > ${L_VOR - 0.5} && layer < ${ROOF_LAYER - 0.5} ) gl_Position.z += 0.0012 * projectionMatrix[ 3 ][ 2 ];`);
    const doorOf = (l) => WALL_LAYERS.indexOf(DOOR_OF[l]);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform highp sampler2DArray wallArray;\nuniform sampler2D dopMap;\nuniform sampler2D dopWeit;\nuniform vec4 dopLage;\nuniform vec4 weitLage;\nvarying float vLayer;\nvarying float vDoor;\nvarying vec3 vRoofP;\nvarying vec3 vRoofN;')
      .replace('#include <map_fragment>', [
        'vec4 wallTexel;',
        OEFFNUNG_VOR,
        `if (vLayer > ${L_OEFF - 0.5} && vLayer < ${ROOF_LAYER - 0.5}) {`,
        oeffnungCode(renderer),
        '} else if (vLayer >= 6.5 && vLayer < 9.5) {',
        '  // Ladenlokale: Erdgeschoss (0 bis 2,9 m) = Schaufenster und Eingang. fract() springt an der Kachelgrenze: ohne die Ableitungen',
        '  // von vMapUv (ofU, ofV) nähme die Karte dort die gröbste Bildstufe, das gab helle gestrichelte Linien',
        '  if (vMapUv.y < 1.0) {',
        '    wallTexel = textureGrad( wallArray, vec3( fract(vMapUv.x), clamp(vMapUv.y, 0.0, 0.999), vLayer ), ofU, ofV );',
        '  } else {',
        '    // Obergeschosse: bergischer Schiefer (2) oder Fachwerk (3) im 3-m-Raster',
        '    float upperLayer = (vLayer >= 7.5 && vLayer < 8.5) ? 2.0 : 3.0;',
        '    vec2 enger = vec2( (vLayer >= 8.5) ? 5.5 / 3.0 : 1.0, 1.0 );',
        '    wallTexel = textureGrad( wallArray, vec3( fract(vMapUv * enger), upperLayer ), ofU * enger, ofV * enger );',
        '  }',
        `} else if (abs(vLayer - ${L_BANK}.0) < 0.5) {`,
        '  // Bank: unterstes Geschoss ab Straßenniveau = Glas-Erdgeschoss, alle anderen = Obergeschoss',
        '  bool eg = vMapUv.y >= 0.0 && vMapUv.y < 1.0;',
        `  wallTexel = textureGrad( wallArray, vec3( vMapUv.x, eg ? clamp(vMapUv.y, 0.0, 0.999) : fract(vMapUv.y), eg ? ${L_BANK}.0 : ${L_BANK_OG}.0 ), ofU, ofV );`,
        '} else {',
        `  float wl = min( vLayer, ${ROOF_LAYER - 1}.0 );`,
        '  // Haustür: im Erdgeschoss (v 0..1) genau in dem Feld, das die Wand mitbekommen hat',
        '  if (vDoor > 0.5 && vMapUv.y >= 0.0 && vMapUv.y < 1.0 && abs(floor(vMapUv.x) + 1.0 - vDoor) < 0.5) {',
        ...Object.keys(DOOR_OF).map((l) => `    if (abs(vLayer - ${l}.0) < 0.5) wl = ${doorOf(l)}.0;`),
        '  }',
        '  wallTexel = texture( wallArray, vec3( vMapUv, wl ) );',
        '}',
        '\tvec2 dopUv = vMapUv * dopLage.xy + dopLage.zw;',
        '\tvec4 roofTexel = texture( dopMap, dopUv );',
        `\tif (vLayer > ${ROOF_LAYER - 1}.5) {`,
        '\t  if ( dopUv.x < 0.0 || dopUv.x > 1.0 || dopUv.y < 0.0 || dopUv.y > 1.0 )',
        '\t    roofTexel = textureGrad( dopWeit, vMapUv * weitLage.xy + weitLage.zw, ofU * weitLage.xy, ofV * weitLage.xy );',
        '\t  // Ziegel aus der Nähe: Reihen quer zum Gefälle, versetzte Ziegel, Schatten unter jeder Reihe.',
        '\t  // Die Farbe bleibt das Luftbild; aus der Ferne (Muster kleiner als ein Bildpunkt) blendet es aus.',
        '\t  vec3 rn = normalize( vRoofN );',
        '\t  float hl = length( rn.xz );',
        '\t  if (hl > 0.08 && abs( rn.y ) > 0.15) {',
        '\t    vec2 dn = rn.xz / hl;                                   // Gefälle (waagrecht, nach unten)',
        '\t    float up = -dot( vRoofP.xz, dn ) / abs( rn.y );         // Meter die Dachfläche hinauf',
        '\t    float along = dot( vRoofP.xz, vec2( -dn.y, dn.x ) );    // Meter entlang der Traufe',
        '\t    float cv = up / 0.33, ci = floor( cv ), cf = cv - ci;',
        '\t    float cu = along / 0.27 + 0.5 * mod( ci, 2.0 ), ti = floor( cu ), tf = cu - ti;',
        '\t    float rnd = fract( sin( dot( vec2( ti, ci ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );',
        '\t    float shade = 1.0 + 0.07 * ( 1.0 - cf ) - 0.34 * smoothstep( 0.72, 1.0, cf );',
        '\t    shade *= mix( 0.8, 1.0, smoothstep( 0.0, 0.07, tf ) * smoothstep( 1.0, 0.93, tf ) );',
        '\t    shade *= 0.9 + 0.18 * rnd;',
        '\t    float fw = max( fwidth( cv ), fwidth( cu ) );',
        '\t    roofTexel.rgb *= mix( 1.0, shade, 1.0 - smoothstep( 0.25, 0.6, fw ) );',
        '\t  }',
        '\t  diffuseColor *= roofTexel;',
        '\t} else {',
        '\t  diffuseColor *= wallTexel;',
        '\t}',
      ].join('\n'));
  };
  mat.customProgramCacheKey = () => 'nrw-building';
  return mat;
}

/** Alle Fassaden-Texturen als Textur-Array (eine Ebene je Fassadentyp). */
function wallArrayTexture(T) {
  const S = 256, n = WALL_LAYERS.length;
  const data = new Uint8Array(S * S * 4 * n);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true });
  WALL_LAYERS.forEach((key, li) => {
    g.clearRect(0, 0, S, S);
    const img = T[key]?.image;
    if (img) g.drawImage(img, 0, 0, S, S);
    const src = g.getImageData(0, 0, S, S).data;
    for (let y = 0; y < S; y++) {     // Zeilen spiegeln wie flipY bei Canvas-Texturen
      data.set(src.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), (li * S + y) * S * 4);
    }
  });
  const arr = new THREE.DataArrayTexture(data, S, S, n);
  arr.format = THREE.RGBAFormat; arr.type = THREE.UnsignedByteType;
  arr.colorSpace = THREE.SRGBColorSpace;
  arr.wrapS = arr.wrapT = THREE.RepeatWrapping;
  arr.magFilter = THREE.LinearFilter; arr.minFilter = THREE.LinearMipmapLinearFilter;
  arr.generateMipmaps = true; arr.anisotropy = 4;
  // Hochladen mit texImage3D statt texStorage3D + texSubImage3D: Der AMD-Treiber für Windows stürzt dabei sonst ab, sobald
  // eine sRGB-Sammlung mehr als rund 12 MB hat (nachgestellt 23.12.: bei 64 Ebenen etwa jedes zehnte Mal → schwarze Häuser,
  // bis 44 Ebenen nie; mit texImage3D nie). three.js wählt texImage3D nur bei isVideoTexture und nimmt dann von sich aus ein
  // Format ohne sRGB, deshalb das Format ausdrücklich.
  arr.isVideoTexture = true;
  arr.internalFormat = 'SRGB8_ALPHA8';
  arr.needsUpdate = true;
  return arr;
}

/** Nicht-indizierte Geometrie (Ikosaeder) → indiziert, mit weichen Normalen (= Richtung vom Mittelpunkt). */
function indexedSphere(geo) {
  const p = geo.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let k = map.get(key);
    if (k === undefined) { k = pos.length / 3; map.set(key, k); pos.push(x, y, z); }
    idx.push(k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = pos.slice();
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

/** Bäume einer Kachel zu einer Geometrie backen: [{geo, m4, col}] → BufferGeometry (Position, Normale, Farbe, Index). */
function bakeParts(parts) {
  let nv = 0, ni = 0;
  for (const pt of parts) { nv += pt.geo.attributes.position.count; ni += pt.geo.index.count; }
  if (!nv) return null;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const pt of parts) {
    const P = pt.geo.attributes.position, N = pt.geo.attributes.normal, I = pt.geo.index;
    nm.getNormalMatrix(pt.m4);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(pt.m4); pos.set([v.x, v.y, v.z], (vo + i) * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3);
      col.set([pt.col.r, pt.col.g, pt.col.b], (vo + i) * 3);
    }
    for (let i = 0; i < I.count; i++) idx[io + i] = I.getX(i) + vo;
    vo += P.count; io += I.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', normalen8(nor, nv));
  g.setAttribute('color', halbe(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Feste Fassadentypen für einzelne Gebäude in Much (amtliche ALKIS-Adresse → Ebene aus WALL_LAYERS).
 * Die Läden der Hauptstraße mit eigener Ladenfront stehen in src/much-shops.js.
 */
export const MUCH_BY_ADDRESS = {
  // St. Martinus Kirche: Altrosa, romanische Rundbogenfenster (der Turm kommt aus src/much-landmarks.js)
  'Kirchplatz 1': { style: 'church', name: 'St. Martinus' },

  // Kreissparkasse: zeichnet much-nord13.js ganz, hier nur Name und Wandfarbe
  'Dr.Wirtz-Straße 4': { style: 'house2', tint: '#9a836f', name: 'Kreissparkasse' },
  'Dr. Wirtz-Straße 4': { style: 'house2', tint: '#9a836f', name: 'Kreissparkasse' },

  // Nach Svens Street-View-Bildern (16.12.2026, vonmir/), nur als Vorlage für Bauart und Farbe.
  // Nur Häuser, die auf den Bildern sicher zu erkennen sind (Hausnummer am Haus, Schild, Lage).
  // Die Post (Dr.-Wirtz-Straße 23) hat eine gezeichnete Front in much-shops.js. REWE/ALDI (Wahnbachtalstraße 3) und Rossmann (Nr. 5)
  // baut much-maerkte.js; die gezeichnete REWE-Front in much-shops.js ist nur noch der Rückfall, falls das nicht lädt.
  'Hauptstraße 2': { style: 'house', tint: '#ffffff' },          // weißer Rauputz, Natursteinrahmen um die Tür
  'Hauptstraße 5': { style: 'house2', tint: '#aebdc8' },         // blaugrau, weiße Lisenen, braune Läden
  'Hauptstraße 55': { style: 'house2', tint: '#ffffff' },        // Rathaus: weiß verputzt
  'Hauptstraße 57': { style: 'house2', tint: '#ffffff' },
  'Hauptstraße 63': { style: 'house2', tint: '#ffffff' },        // Neubau, weiß, Glasbalkone
  'Hauptstraße 76': { style: 'house2', tint: '#ffffff' },        // weißer Wohnblock mit Glas-Treppenhaus
  'Hauptstraße 76a': { style: 'house2', tint: '#f0dfa4' },       // gelber Wohnblock daneben
  'Dr.Wirtz-Straße 5': { style: 'house2', tint: '#e2ddd1' }, 'Dr.Wirtz-Straße 9': { style: 'house2', tint: '#e2ddd1' },   // Neubauten: Straßenseite in much-wirtz.js
  'Dr.Wirtz-Straße 38': { style: 'house2', tint: '#ffffff' },    // Kita Mucher Pänz: weiß, graue Bänder
  'Wahnbachtalstraße 8': { style: 'house2', tint: '#ffffff' },   // gegenüber REWE: weißer Neubau
  'Marienfelder Straße 4': { style: 'house2', tint: '#ffffff' }, // Wohnhaus neben der Tankstelle
  'Marienfelder Straße 2': { style: 'house2', tint: '#ffffff' }, // Aral-Tankstelle: weißes Haus (much-tankstelle.js)
  // Kirchplatz (Svens Fotos 18.12.2026): hinter dem Platz eine Reihe schwarz-weißer Fachwerkhäuser
  // mit Läden/Café im Erdgeschoss (Eingänge und Schaufenster zum Platz); in Kirchplatz 4 die Eisdiele
  // ebene: Punkt auf dem Platz vor dem Haus. Die Häuser stehen am Hang; ihr Erdgeschoss liegt auf Platzhöhe, nicht
  // an der tiefen Lindenstraße (sonst steckten die Schaufenster zum Platz im Boden).
  'Kirchplatz 2': { style: 'fachwerk_shop', ebene: [355, -19] },
  'Kirchplatz 3': { style: 'fachwerk_shop', ebene: [357, -6] },
  // Südseite des Platzes (Sven 18.12., Blick vom Turm): Immobilien Nr. 4, Eiscafé Nr. 5, Wohnhaus Nr. 6, Nr. 7 gelb; Tapasbar in Nr. 3
  'Kirchplatz 5': { style: 'fachwerk_shop', ebene: [369, 3] },
  'Kirchplatz 6': { style: 'fachwerk_shop', ebene: [376, 6] },
  'Kirchplatz 7': { style: 'house', tint: '#e8d49a' },              // gelb (Sven)
  'Kirchplatz 4': { style: 'fachwerk_shop', ebene: [360, -2] },
};

/**
 * Bauarten je Straße nach Svens Street-View-Bildern (16.12.2026): [Fassade, Anteil, Farbtöne].
 * Gilt für Häuser ohne eigenen Eintrag oben; Farbtöne fehlen → wie bisher je Fassade.
 */
const WEISS = ['#ffffff', '#f8f8f5', '#f1f2f0'];
const CREME = ['#f6efdc', '#f3e7c6'];
const GELB = ['#f0dfa4', '#f3e6b5'];
const MIX_DR_WIRTZ = [['house2', 34, WEISS], ['house', 16, WEISS], ['klinker', 18, ['#ffffff']], ['brick', 14, ['#ffffff']],
  ['slate', 10], ['fachwerk', 8]];
const MIX_HAUPT_AUSSEN = [['house2', 22, WEISS], ['house', 16, [...WEISS, ...GELB, '#e8d3cc']], ['fachwerk', 24],
  ['brick', 16, ['#ffffff']], ['slate', 14], ['klinker', 8, ['#ffffff']]];
// Sven, 18.12.2026 (Fotos vom Kirchplatz): rund um die Kirche schwarz-weißes Fachwerk, Schiefer und weißer Putz, kein Backstein
const MIX_ALTSTADT = [['fachwerk', 42], ['slate', 33], ['house', 25, [...WEISS, ...CREME]]];
const MIX_SCHWEIZ = [['house', 30, WEISS], ['house2', 18, [...WEISS, '#aebdc8']], ['fachwerk', 32], ['slate', 20]];
const MIX_KLOSTER = [['house2', 30, WEISS], ['house', 20, CREME], ['brick', 25, ['#ffffff']], ['slate', 15], ['fachwerk', 10]];
const MUCH_STRASSEN = {
  'Dr.Wirtz-Straße': MIX_DR_WIRTZ, 'Schmerbachstraße': MIX_DR_WIRTZ,
  'Hauptstraße': MIX_HAUPT_AUSSEN,                 // nur außerhalb der Ladenstraße (Nr. 10–54), siehe styleFor
  'Lindenstraße': MIX_ALTSTADT, 'Lindenweg': MIX_ALTSTADT, 'Kirchstraße': MIX_ALTSTADT, 'Kirchplatz': MIX_ALTSTADT,
  'In der Schweiz': MIX_SCHWEIZ, 'Wahnbachtalstraße': MIX_SCHWEIZ, 'Marienfelder Straße': MIX_SCHWEIZ,
  'Klosterstraße': MIX_KLOSTER,
};
let MUCH_ORT = false;   // Straßenmischungen und Kirchenregel nur in Much (buildNrwLevel setzt das je Karte)
const adressEintrag = (b) => {
  const addr = typeof b === 'object' ? b?.addr : null;
  return addr ? (MUCH_BY_ADDRESS[addr.replace('Dr. ', 'Dr.')] || MUCH_BY_ADDRESS[addr] || null) : null;
};
const hauptstrMitte = (b) => {
  if (!MUCH_ORT) return true;
  const nr = parseInt(b?.nr, 10);
  return !Number.isFinite(nr) || (nr >= 10 && nr <= 54);
};
const strassenMix = (b) => {
  const street = typeof b === 'object' ? b?.street : null;
  if (!MUCH_ORT || !street || !MUCH_STRASSEN[street]) return null;
  if (street === 'Hauptstraße' && hauptstrMitte(b)) return null;
  return MUCH_STRASSEN[street];
};
/**
 * Altrosa Kirchenfassade nur an St. Martinus (Kirchplatz) und ihren Anbauten. Die evangelische Kirche an der
 * Schulstraße ist laut Svens Bildern weiß verputzt (Satteldach, Turm mit Schallfenstern).
 */
function nahStMartinus(b) {
  if (!MUCH_ORT) return true;
  const g = typeof b === 'object' ? b?.g?.[0] : null;
  if (!g) return true;
  let x = 0, z = 0;
  for (let i = 0; i < g.length; i += 2) { x += g[i]; z += g[i + 1]; }
  x /= g.length / 2; z /= g.length / 2;
  return Math.hypot(x - 400, z + 12) < 45;
}
/** Farbton für ein Haus aus den Bildern (Adresse oder Straßenmischung), sonst null. */
function muchTint(b, style, rng) {
  if (b?.ton) return b.ton;                       // fest gesetzt in applyMuchBuildingFixes (z. B. Carport-Pfosten)
  const cfg = adressEintrag(b);
  if (cfg && typeof cfg === 'object' && cfg.tint) return cfg.tint;
  const kl = parseInt(String(b?.fn || '').split('_')[1], 10);
  if (style === 'plain' && kl >= 3040 && kl <= 3049) return '#ffffff';     // Kirchen außer St. Martinus
  const mix = strassenMix(b);
  const e = mix && mix.find(m => m[0] === style);
  return e && e[2] ? e[2][(rng() * e[2].length) | 0] : null;
}

/** ALKIS-Gebäudefunktion (LoD2 "function") + Adress-Matching → Fassadentyp. */
function styleFor(b, rng) {
  // 1. Zuerst exakte Adresse prüfen (nur dort, wo der echte Laden steht!)
  const addr = typeof b === 'object' ? b?.addr : null;
  if (addr) {
    const normAddr = addr.replace('Dr. ', 'Dr.');
    if (MUCH_BY_ADDRESS[normAddr] || MUCH_BY_ADDRESS[addr]) {
      const cfg = MUCH_BY_ADDRESS[normAddr] || MUCH_BY_ADDRESS[addr];
      return typeof cfg === 'string' ? cfg : cfg.style;
    }
  }

  const fn = typeof b === 'string' ? b : (b?.fn || '');
  const [cls, code] = fn.split('_');
  const c = parseInt(code, 10) || 0;

  if (cls !== '31001') return 'plain';                       // Überdachungen, Carports, Bauwerke
  if (c >= 2460 && c <= 2465) return 'garage';
  if (c >= 3040 && c <= 3049) return nahStMartinus(b) ? 'church' : 'plain';   // andere Kirchen: weiß (muchTint)

  // 2. Ladenstraße (Hauptstraße Nr. 10–54): fast alles Bergisches Fachwerk mit Ladenlokal im EG
  // (Schaufenster & Tür), neutral gestaltet ohne Duplikate von Geschäftsnamen. Weiter oben und unten stehen laut
  // Svens Bildern Wohnblöcke, Klinker-, Putz- und Fachwerkhäuser ohne Läden (Straßenmischung unten).
  const street = typeof b === 'object' ? b?.street : null;
  if ((street === 'Hauptstraße' || street === 'Hauptstrasse') && hauptstrMitte(b)) {
    if (c === 3010 || c === 3012) return 'slate';            // Rathaus / Verwaltung (Schiefer)
    // ~78% Bergisches Fachwerk mit Ladenlokal, ~22% Bergischer Schiefer mit Ladenlokal
    return rng() < 0.78 ? 'fachwerk_shop' : 'slate_shop';
  }

  // 2b. Straßen, die Sven fotografiert hat: Mischung nach den Bildern (Wohn- und Mischgebäude)
  const mix = strassenMix(b);
  if (mix && c >= 1000 && c < 2000) {
    let w = rng() * mix.reduce((s, m) => s + m[1], 0);
    for (const m of mix) { w -= m[1]; if (w <= 0) return m[0]; }
    return mix[mix.length - 1][0];
  }

  // 3. Andere Straßen: Wohnhäuser wie in Much – meist verputzt, dazu Schiefer, wenig Fachwerk, ein paar Klinker
  // (Sven, 16.12.2026: vorher 45 % Fachwerk, „fast jedes Haus Fachwerk“)
  const resi = () => {
    const w = rng();
    return w < 0.15 ? 'fachwerk' : w < 0.40 ? 'slate' : w < 0.67 ? 'house' : w < 0.94 ? 'house2' : 'brick';
  };

  if (c >= 1100 && c < 1200) return 'fachwerk_shop';         // Wohnen + Gewerbe (neutrales Ladenlokal)
  if (c >= 1000 && c < 2000) return resi();
  if (c >= 2700 && c < 2800) return 'plain';                 // Landwirtschaft
  if (c >= 2000) return 'plain';
  return 'house2';
}

function newell(p) {
  let nx = 0, ny = 0, nz = 0;
  const n = p.length / 3;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const xi = p[i * 3], yi = p[i * 3 + 1], zi = p[i * 3 + 2], xj = p[j * 3], yj = p[j * 3 + 1], zj = p[j * 3 + 2];
    nx += (yi - yj) * (zi + zj); ny += (zi - zj) * (xi + xj); nz += (xi - xj) * (yi + yj);
  }
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}
function triangulate3D(p, nrm) {
  const ax = Math.abs(nrm[0]), ay = Math.abs(nrm[1]), az = Math.abs(nrm[2]);
  const pts = [];
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    pts.push(ay >= ax && ay >= az ? new THREE.Vector2(x, z) : ax >= az ? new THREE.Vector2(z, y) : new THREE.Vector2(x, y));
  }
  return THREE.ShapeUtils.triangulateShape(pts, []);
}
const vtx = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];

/** Dreiecke sammeln (Position, UV, Farbe, optional Textur-Ebene) → BufferGeometry. */
class TBuf {
  // door: wird beim Ausgeben einer Wand gesetzt (Feld mit Haustür + 1, 0 = keine), doorReq: diese Wand soll eine
  // Haustür bekommen ({ done } – genau eine je Haus, s. addBuildingWalls und emitWallPart)
  constructor(layered = false) { this.p = []; this.u = []; this.c = []; this.l = layered ? [] : null; this.d = layered ? [] : null; this.door = 0; this.doorReq = null; }
  tri(a, b, c, ua, ub, uc, col, hint, layer = 0) {
    if (hint) {   // Wicklung an der Polygon-Normale ausrichten
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    const r = col ? col.r : 1, g = col ? col.g : 1, bl = col ? col.b : 1;
    this.c.push(r, g, bl, r, g, bl, r, g, bl);
    if (this.l) this.l.push(layer, layer, layer);
    if (this.d) this.d.push(this.door, this.door, this.door);
  }
  mesh(material) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', halbe(this.c, 3));
    if (this.l) g.setAttribute('layer', halbe(this.l, 1));
    if (this.d) g.setAttribute('door', halbe(this.d, 1));
    g.computeVertexNormals(); g.setAttribute('normal', normalen8(g.attributes.normal.array, this.p.length / 3)); g.computeBoundingSphere();
    this.p = []; this.u = []; this.c = []; this.l &&= []; this.d &&= [];         // Rohlisten freigeben
    const m = new THREE.Mesh(g, material);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

/** Netze einer Gruppe zum Aufheben im Browser (kartenspeicher.js) und zurück; mat(name) gibt das Material */
const netzRaus = (m) => ({ name: m.name, cs: m.castShadow, rs: m.receiveShadow, i: m.geometry.index?.array,
  a: Object.entries(m.geometry.attributes).map(([k, a]) => [k, a.array, a.itemSize, a.normalized, !!a.isFloat16BufferAttribute]) });
function netzRein(d, mat) {
  const g = new THREE.BufferGeometry();
  for (const [k, a, n, norm, halb] of d.a) {
    const attr = new THREE.BufferAttribute(a, n, norm);
    if (halb) attr.isFloat16BufferAttribute = true;                      // nicht über die Klasse: die legt eine zweite Kopie an
    g.setAttribute(k, attr);
  }
  if (d.i) g.setIndex(new THREE.BufferAttribute(d.i, 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = d.name; m.castShadow = d.cs; m.receiveShadow = d.rs;
  return m;
}
function gruppeRein(d, mat) {
  const g = new THREE.Group(); g.name = d.name;
  for (const n of d.netze) g.add(netzRein(n, mat(n.name)));
  g.userData.dispose = () => { for (const m of g.children) m.geometry.dispose(); };
  return g;
}

/** Teilt ein 3D-Wandpolygon horizontal bei y = yCut (Sutherland-Hodgman). */
function splitWallY(p, yCut, keepAbove) {
  const out = [];
  const n = p.length / 3;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = p[i * 3], ay = p[i * 3 + 1], az = p[i * 3 + 2];
    const bx = p[j * 3], by = p[j * 3 + 1], bz = p[j * 3 + 2];
    const inA = keepAbove ? ay >= yCut - 1e-4 : ay <= yCut + 1e-4;
    const inB = keepAbove ? by >= yCut - 1e-4 : by <= yCut + 1e-4;
    if (inA) out.push(ax, ay, az);
    if (inA !== inB && Math.abs(by - ay) > 1e-5) {
      const t = (yCut - ay) / (by - ay);
      out.push(ax + t * (bx - ax), yCut, az + t * (bz - az));
    }
  }
  return dedupRing(out);
}

/** Doppelte Nachbarpunkte (< 2 cm) aus einem geschnittenen Polygon entfernen, auch zwischen letztem und erstem. */
function dedupRing(out) {
  const dedup = [];
  for (let i = 0; i < out.length; i += 3) {
    const m = dedup.length;
    if (m === 0 || Math.hypot(out[i] - dedup[m - 3], out[i + 1] - dedup[m - 2], out[i + 2] - dedup[m - 1]) > 0.02) {
      dedup.push(out[i], out[i + 1], out[i + 2]);
    }
  }
  if (dedup.length >= 9 && Math.hypot(dedup[0] - dedup[dedup.length - 3], dedup[1] - dedup[dedup.length - 2], dedup[2] - dedup[dedup.length - 1]) <= 0.02) {
    dedup.length -= 3;
  }
  return dedup;
}

/** Teilt ein 3D-Wandpolygon senkrecht bei u = uCut (u = (x·hx + z·hz) / hl wie in emitWallPart). */
function splitWallU(p, hx, hz, hl, uCut, keepAbove) {
  const out = [];
  const n = p.length / 3;
  const uOf = (i) => (p[i * 3] * hx + p[i * 3 + 2] * hz) / hl;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ua = uOf(i), ub = uOf(j);
    const inA = keepAbove ? ua >= uCut - 1e-4 : ua <= uCut + 1e-4;
    const inB = keepAbove ? ub >= uCut - 1e-4 : ub <= uCut + 1e-4;
    if (inA) out.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    if (inA !== inB && Math.abs(ub - ua) > 1e-5) {
      const t = (uCut - ua) / (ub - ua);
      out.push(p[i * 3] + t * (p[j * 3] - p[i * 3]), p[i * 3 + 1] + t * (p[j * 3 + 1] - p[i * 3 + 1]), p[i * 3 + 2] + t * (p[j * 3 + 2] - p[i * 3 + 2]));
    }
  }
  return dedupRing(out);
}

/**
 * Fensterbereich einer Fassadenkachel (Kachel-Koordinaten 0…1, v von unten) samt den 10 % Wand ringsum aus
 * Regel 1 (CLAUDE.md): [u0, u1, v0, v1]. Gemessen an den gemalten Kacheln:
 *  - windowBay in osm-level.js (128 px): Klappläden x 17–111, Fenster mit Fensterbank y 32–96 (64 px hoch)
 *    → mit Läden (house, slate) u 0,059–0,941; ohne Läden (house2, fachwerk, brick: Bank x 38–90) u 0,256–0,744;
 *    v jeweils 0,20–0,80
 *  - Ladenlokal im EG (fachwerk_shop, slate_shop, shop_sparkasse, 256 px): Schaufenster und Tür reichen bis an den
 *    Boden und fast über die ganze Breite → u 0–1, v 0 bis Oberkante + 10 % (0,727 / 0,739 / mit Schild 1)
 *  - Bank (much-landmarks.js, Kachel 3 m × 3,6 m): EG-Glas x 0,12–2,88 m, y 0,35–2,85 m → u 0–1, v 0,028–0,861;
 *    OG-Fenster mit Bank x 0,3–2,3 m, y 0,85–2,75 m → u 0,033–0,833, v 0,167–0,817
 * k = Geschossreihe der Kachel (0 = Erdgeschoss). null = diese Kachel hat kein Fenster.
 */
const ZONE_KLAPP = [0.059, 0.941, 0.2, 0.8], ZONE_OHNE = [0.256, 0.744, 0.2, 0.8];
function windowZone(layer, k) {
  switch (layer) {
    case 0: case 2: return ZONE_KLAPP;
    case 1: case 3: case 10: return ZONE_OHNE;
    // Läden: unter dem EG (k < 0) klemmt der Shader auf die unterste Pixelzeile = Sockel ohne Fenster
    case 7: return k < 0 ? null : k === 0 ? [0, 1, 0, 0.727] : ZONE_OHNE;
    case 8: return k < 0 ? null : k === 0 ? [0, 1, 0, 0.739] : ZONE_KLAPP;
    case 9: return k < 0 ? null : k === 0 ? [0, 1, 0, 1] : [0, 1, 0.2, 0.8];
    case L_BANK: return k === 0 ? [0, 1, 0.028, 0.861] : [0.033, 0.833, 0.167, 0.817];
    case L_BANK_OG: return [0.033, 0.833, 0.167, 0.817];
    default: return null;
  }
}
/** Ladenfront und Bank-Glas im EG sind für den Gehweg gemacht: das Gelände davor schneidet sie nicht an. */
let fachwerkWand = -1;   // Ebene wand_fachwerk (much-fassaden.js), nur in Much: Fachwerk ohne Fenster, 3 m × ein Geschoss, nahtlos
let hangEbene = false;   // gesetzt, während die Wände eines Hanghauses mit Erdgeschoss auf Platzhöhe gebaut werden
const meetsStreet = (layer, k) => k === 0 && (layer === 7 || layer === 8 || layer === 9 || layer === L_BANK);
/**
 * Ebene für ruhige Wand ohne Fenster (schmaler Streifen links in der Kachel): der Giebel derselben Bauart.
 * Sparkasse (Obergeschosse Fachwerk) → Fachwerk-Giebel, Bank → mintgrünes Obergeschoss (der EG-Streifen
 * enthielte schon den Fensterrahmen), Klinker → eigener Streifen (Fenster erst ab u 0,26).
 */
const plainLayerOf = (layer) => (layer === 3 || layer === 7 || layer === 9) ? L_FW_GABLE
  : (layer === 2 || layer === 8) ? L_SL_GABLE : layer <= 1 ? L_HS_GABLE
  : (layer === L_BANK || layer === L_BANK_OG) ? L_BANK_OG : layer;

/**
 * Regel 1 (CLAUDE.md) für jede einzelne Fensterkachel: Das Fenster samt 10 % Wand ringsum muss ganz in der
 * Wandfläche liegen (nicht über Hauskante, Dachschräge, Naht oder Unterkante hinaus) und darf nicht hinter etwas
 * stecken, das direkt vor der Wand steht (Gelände, niedrigerer Teil desselben Hauses, Nachbarhaus). Sonst wird
 * genau diese Kachel ruhige Wand. Kachel (j, k) liegt bei u = au·(Fassaden-u) + bu ∈ [j, j+1], v = av·y + bv ∈ [k, k+1].
 * → null, wenn alle Fenster ganz sind, sonst { j0, j1, k0, k1, cols: je Spalte die gesperrten Reihen }.
 */
function blockedCells(us, p, umin, umax, ymin, ymax, au, bu, av, bv, layer, occ) {
  const n = us.length;
  const j0 = Math.floor(au * umin + bu + 1e-4), j1 = Math.ceil(au * umax + bu - 1e-4) - 1;
  const k0 = Math.floor(av * ymin + bv + 1e-4), k1 = Math.ceil(av * ymax + bv - 1e-4) - 1;
  if (j1 < j0 || k1 < k0 || (j1 - j0 + 1) * (k1 - k0 + 1) > 4000) return null;
  const inside = (u, y) => {                         // Punkt im Wandpolygon (Ebene u, y)?
    let c = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const yi = p[i * 3 + 1], yj = p[j * 3 + 1];
      if ((yi > y) !== (yj > y) && u < (us[j] - us[i]) * (y - yi) / (yj - yi) + us[i]) c = !c;
    }
    return c;
  };
  const E = 0.01;
  let any = false;
  const cols = [];
  for (let j = j0; j <= j1; j++) {
    const rows = [];
    for (let k = k0; k <= k1; k++) {
      const z = windowZone(layer, k);
      if (!z) continue;
      const ua = (j + z[0] - bu) / au, ub = (j + z[1] - bu) / au;
      const ya = (k + z[2] - bv) / av, yb = (k + z[3] - bv) / av;
      if (ub <= umin || ua >= umax || yb <= ymin || ya >= ymax) continue;   // Fenster ganz neben dem Wandstück
      // Rechteck im Polygon: alle vier Ecken drin und keine Polygonecke im Rechteck (dann schneidet keine Kante hinein)
      let ok = inside(ua + E, ya + E) && inside(ub - E, ya + E) && inside(ua + E, yb - E) && inside(ub - E, yb - E);
      for (let i = 0; ok && i < n; i++) {
        const y = p[i * 3 + 1];
        if (us[i] > ua + E && us[i] < ub - E && y > ya + E && y < yb - E) ok = false;
      }
      if (ok && occ) {
        // Angeschnitten: etwas davor ragt über die Unterkante. Steckt das Fenster samt Rand ganz dahinter
        // (Gelände oder Haus überall über der Oberkante), sieht man es nicht – dann bleibt die Fassade, wie sie ist.
        const o = occ(ua, ub), street = meetsStreet(layer, k);
        const cut = o.b > ya || (!street && o.t > ya);
        if (cut && (street ? o.bMin : o.hMin) < yb + 0.1) ok = false;
      }
      if (!ok) { rows.push(k); any = true; }
    }
    cols.push(rows);
  }
  return any ? { j0, j1, k0, k1, cols } : null;
}

/** Ebenes Polygon triangulieren und mit uv(x, y, z) in den Puffer legen (Wicklung zur Normale). */
function emitPolyUV(buf, hull, q, nrm, uv, tint, layer) {
  if (q.length < 9) return;
  for (const f of triangulate3D(q, nrm)) {
    const a = vtx(q, f[0]), b = vtx(q, f[1]), c = vtx(q, f[2]);
    buf.tri(a, b, c, uv(a[0], a[1], a[2]), uv(b[0], b[1], b[2]), uv(c[0], c[1], c[2]), tint, nrm, layer);
    hull.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }
}

/**
 * Wandstück mit gesperrten Kacheln ausgeben (s. blockedCells): Spalten mit denselben gesperrten Reihen zusammen,
 * darin die gesperrten Reihen als ruhige Wand (uvP auf plainLayer), alles andere mit dem Fassadenraster (uvF).
 * Geschnitten wird genau auf den Kachelgrenzen, so bleiben die übrigen Fenster ganz und in ihrer Reihe.
 */
function emitCells(buf, hull, p, nrm, hx, hz, hl, tint, C, au, bu, av, bv, uvF, layer, uvP, plainLayer) {
  const runs = [];
  for (let j = C.j0; j <= C.j1; j++) {
    const rows = C.cols[j - C.j0], key = rows.join(','), last = runs[runs.length - 1];
    if (last && last.key === key) last.j1 = j;
    else runs.push({ key, j0: j, j1: j, rows });
  }
  runs.forEach((R, ri) => {
    let piece = p;
    if (ri > 0) piece = splitWallU(piece, hx, hz, hl, (R.j0 - bu) / au, true);
    if (ri < runs.length - 1 && piece.length >= 9) piece = splitWallU(piece, hx, hz, hl, (R.j1 + 1 - bu) / au, false);
    if (piece.length < 9) return;
    if (!R.rows.length) { emitPolyUV(buf, hull, piece, nrm, uvF, tint, layer); return; }
    const blocked = new Set(R.rows);
    for (let k = C.k0; k <= C.k1;) {
      const state = blocked.has(k);
      let kEnd = k;
      while (kEnd < C.k1 && blocked.has(kEnd + 1) === state) kEnd++;
      let band = piece;
      if (k > C.k0) band = splitWallY(band, (k - bv) / av, true);
      if (kEnd < C.k1 && band.length >= 9) band = splitWallY(band, (kEnd + 1 - bv) / av, false);
      if (band.length >= 9) emitPolyUV(buf, hull, band, nrm, state ? uvP : uvF, tint, state ? plainLayer : layer);
      k = kEnd + 1;
    }
  });
}

/**
 * Erzeugt ein Dreiecks-Netz aus einem ebenen Wandpolygon innerhalb gemeinsamer Fassadengrenzen [U0, U1]
 * und ganzer Geschosshöhen bis ySpanTop – verhindert halbe Fenster an Dachschrägen/Nähten und
 * begrenzt Giebel- sowie Seitenwände einheitlich auf maximal 2 Fenster nebeneinander.
 * occ (optional, s. occluderAlong): was direkt vor der Wand steht – davon angeschnittene Fenster werden ruhige Wand.
 */
function emitWallPart(buf, hull, p, nrm, hx, hz, hl, y0, tint, layer, isSideOrGable, isGableCap, ySpanTop, U0, U1, noWin, storeyH, occ) {
  const n = p.length / 3;
  if (n < 3) return;
  const us = new Array(n);
  let umin = Infinity, umax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    us[i] = hl > 0.2 ? (p[i * 3] * hx + p[i * 3 + 2] * hz) / hl : 0;
    if (us[i] < umin) umin = us[i]; if (us[i] > umax) umax = us[i];
    const py = p[i * 3 + 1];
    if (py < ymin) ymin = py; if (py > ymax) ymax = py;
  }
  const fU0 = U0 !== undefined ? U0 : umin, fU1 = U1 !== undefined ? U1 : umax;
  const fW = fU1 - fU0;
  if (umax - umin < 0.05 || ymax - ymin < 0.05 || fW < 0.05) return;

  const isHouseOrShop = layer <= 4 || layer === 7 || layer === 8;
  const gableLayer = plainLayerOf(layer);
  // Fachwerk ohne Fenster: eigene Kachel in Metern. Der gestreckte Rand des Giebelbilds ergab leere Wände und einzelne schiefe Balken
  const balken = gableLayer === L_FW_GABLE && fachwerkWand >= 0, stock = storeyH || storeyTargetOf(layer);
  const uvBalken = (i) => [(us[i] - fU0) / 3, (p[i * 3 + 1] - y0) / stock];
  let drawLayer = layer;
  let uvOf;

  if (isGableCap) {
    // Giebeldreieck: 1 zentriertes Rundglas/Giebelfenster auf gesamte Giebelbreite (oder ohne Fenster bei Pultschräge)
    const gh = Math.max(ySpanTop ? (ySpanTop - y0) : (ymax - ymin), 0.5);
    const yFloor = ySpanTop ? y0 : ymin;
    drawLayer = gableLayer;
    // Regel 1 (CLAUDE.md) fuer das Ochsenauge: der Kreis sitzt bei u = 0,5 / v = 1 - 86/128 der Kachel
    // mit Radius 14/128. Er muss ganz in der Giebelflaeche liegen und ringsum 10 % seiner Breite (= 0,2 R)
    // Wand haben, also der Kreis mit Radius 1,2 R ganz in der Flaeche liegen – auch ueber und unter ihm.
    // Bei flachen oder aussermittigen Giebeln schneidet die Dachschraege ihn sonst an, ein Gebaeude davor
    // kann ihn verdecken — dann lieber ein ruhiger Giebel ohne Fenster.
    const KR = 14 / 128, KRR = 1.2 * KR, KCU = 0.5, KCV = 1 - 86 / 128;
    let ohneGlas = noWin;
    if (!ohneGlas) {
      const uW = Math.max(fW, 0.2);
      if (KCV + KRR > 1 || KCV - KRR < 0) ohneGlas = true;
      // Exakt in Kachel-Koordinaten (so wird die Textur aufgezogen): der Mittelpunkt liegt in der Giebelfläche
      // und keine Kante kommt ihm näher als 1,2 R
      const tu = (i) => (us[i] - fU0) / uW, tv = (i) => (p[i * 3 + 1] - yFloor) / gh;
      let drin = false;
      for (let i = 0, j = n - 1; i < n && !ohneGlas; j = i++) {
        const ui = tu(i), vi = tv(i), uj = tu(j), vj = tv(j);
        if ((vi > KCV) !== (vj > KCV) && KCU < (uj - ui) * (KCV - vi) / (vj - vi) + ui) drin = !drin;
        const du = ui - uj, dv = vi - vj, L2 = du * du + dv * dv;
        const t = L2 > 1e-12 ? Math.max(0, Math.min(1, ((KCU - uj) * du + (KCV - vj) * dv) / L2)) : 0;
        if (Math.hypot(uj + t * du - KCU, vj + t * dv - KCV) < KRR) ohneGlas = true;
      }
      if (!drin) ohneGlas = true;
      if (!ohneGlas && occ) {
        const o = occ(fU0 + (KCU - KRR) * uW, fU0 + (KCU + KRR) * uW), yu = yFloor + (KCV - KRR) * gh;
        if (o.b > yu || o.t > yu) ohneGlas = true;
      }
    }
    // Ruhiger Streifen u 0,02–0,08: bleibt links vor jedem Fensterrahmen (Bank-OG: Rahmen ab u 0,10)
    uvOf = (i) => [
      ohneGlas ? 0.02 + ((us[i] - fU0) / Math.max(fW, 0.2)) * 0.06 : (us[i] - fU0) / Math.max(fW, 0.2),
      (p[i * 3 + 1] - yFloor) / gh,
    ];
    if (ohneGlas && balken) { drawLayer = fachwerkWand; uvOf = uvBalken; }
  } else if (hasWindows(layer) && (noWin || (ySpanTop && (ySpanTop - y0) < 1.95 && (ymax - ymin) < 1.95))) {
    // Zu niedrige Wandstreifen (< 1,95 m) bekommen keine abgeschnittenen halben Fenster
    drawLayer = gableLayer;
    uvOf = (i) => [0.02 + ((us[i] - fU0) / Math.max(fW, 0.2)) * 0.06, (p[i * 3 + 1] - ymin) / Math.max(ymax - ymin, 0.5)];
    if (balken) { drawLayer = fachwerkWand; uvOf = uvBalken; }
  } else {
    let bays;
    if (isHouseOrShop) {
      if (isSideOrGable) bays = fW < 4.5 ? 1 : 2;
      else if (fW < 4.5) bays = 1;
      else if (fW <= 8.4) bays = 2;
      else bays = Math.max(2, Math.round(fW / 3.4));
    } else {
      bays = Math.max(1, Math.round(fW / bayOf(layer)));
    }
    const storey = storeyOf(layer);
    const yBase = (layer <= 4 && Math.abs(ymin - y0) > 0.85) ? ymin : (ymin > y0 + 0.85 ? ymin : y0);
    // Regel 1 (CLAUDE.md): Fassaden mit Fenstern werden auf GANZE Kacheln gestreckt. Sonst endet die
    // Wand mitten in einer Kachel und die Traufkante schneidet die oberste Fensterreihe durch.
    // storeyH ist die gemeinsame Reihenhoehe der ganzen Fassadenebene, damit koplanare Wandstuecke
    // unterschiedlicher Hoehe dieselben Fensterreihen bekommen.
    const yTop = ySpanTop !== undefined ? ySpanTop : ymax;
    // ... und ebenso senkrecht: liegen Unter- oder Oberkante DIESES Wandstuecks nicht auf dem
    // Raster der Fassadenebene (Wand beginnt ueber dem Sockel, Durchfahrt, abgesetzte Traufe),
    // bekommt das Stueck ein eigenes ganzes Raster. Reicht es dafuer nicht, bleibt es ruhige Wand.
    // Kachel-v = av · y + bv (ganze Zahl = Grenze zwischen zwei Fensterreihen)
    let av, bv, ruhig = false;
    if (hasWindows(layer) && yTop - yBase >= 1.95) {
      const st = Math.max(1, Math.round((yTop - yBase) / (storeyH || storeyTargetOf(layer))));
      const aE = st / (yTop - yBase), bE = -yBase * aE;              // Raster der Fassadenebene
      const vu = aE * ymin + bE, vo = aE * Math.min(ymax, yTop) + bE;
      // Hanghaus am Kirchplatz (hangEbene): die Wand reicht tiefer als das Erdgeschoss; das Raster bleibt am Platz,
      // die Reihen darunter werden Sockel (k < 0).
      if (Math.abs(vo - Math.round(vo)) < 0.02 && (Math.abs(vu - Math.round(vu)) < 0.02 || (hangEbene && ymin < yBase - 0.3))) {
        av = aE; bv = bE;
      } else if (ymax - ymin >= 1.95) {
        const eigenSt = Math.max(1, Math.round(vo - vu));
        av = eigenSt / (ymax - ymin); bv = -ymin * av;                 // eigenes ganzes Raster
      } else {
        ruhig = true;
      }
    } else {
      av = 1 / storey; bv = -yBase / storey;
    }
    // Schaufenster und Schild nur im Erdgeschoss: ein Wandstück, das erst über einem Anbau anfängt, beginnt mit der Reihe darüber
    if (meetsStreet(layer, 0) && ymin > buf.eg + 2 && av * ymin + bv < 0.5) bv += 1;
    if (ruhig) {
      // Kein ganzes Geschoss moeglich: ruhiger Wandstreifen statt halber Fenster
      drawLayer = balken ? fachwerkWand : gableLayer;
      const uvRuhig = balken ? uvBalken : (i) => [0.02 + ((us[i] - umin) / Math.max(umax - umin, 0.01)) * 0.06,
                              (p[i * 3 + 1] - ymin) / Math.max(ymax - ymin, 0.5)];
      for (const f of triangulate3D(p, nrm)) {
        buf.tri(vtx(p, f[0]), vtx(p, f[1]), vtx(p, f[2]), uvRuhig(f[0]), uvRuhig(f[1]), uvRuhig(f[2]), tint, nrm, drawLayer);
        for (const k of f) hull.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
      }
      return;
    }
    // Regel 1 (CLAUDE.md) in der Querrichtung: das Kachelraster liegt ueber der ganzen Fassadenebene
    // (fU0..fU1), ein einzelnes Wandstueck ist darin oft kuerzer. Enden seine eigenen SENKRECHTEN
    // Kanten mitten in einer Kachel, schneidet die Hauskante die Fenster durch. Dann bekommt das
    // Stueck ein eigenes, ganzzahliges Raster; ist dafuer kein ganzes Feld Platz, bleibt es ruhige Wand.
    const eigenW = umax - umin;
    const t0 = ((umin - fU0) / fW) * bays, t1 = ((umax - fU0) / fW) * bays;
    const passt = Math.abs(t0 - Math.round(t0)) < 0.02 && Math.abs(t1 - Math.round(t1)) < 0.02;
    // Kachel-u = au · (Fassaden-u) + bu
    let au, bu, streifen = false;
    if (fW < 2.2 || eigenW < 2.2) {
      streifen = true;                                                            // ruhiger Wandstreifen
      au = 0.06 / Math.max(eigenW, 0.01); bu = 0.02 - umin * au;
    } else if (passt) {
      au = bays / fW; bu = -fU0 * au;                                             // Raster der Fassadenebene
    } else {
      const eigenBays = Math.max(1, Math.round(t1 - t0));
      au = eigenBays / eigenW; bu = -umin * au;                                   // eigenes ganzes Raster
    }
    uvOf = (i) => [au * us[i] + bu, av * p[i * 3 + 1] + bv];
    // Regel 1 je Kachel: Fenster, die eine Kante, das Gelaende oder etwas davor anschneidet, werden ruhige Wand
    let cells = null;
    if (streifen && balken) {
      drawLayer = fachwerkWand;
      uvOf = (i) => [(us[i] - fU0) / 3, av * p[i * 3 + 1] + bv];
    } else if (hasWindows(layer) && !streifen) {
      cells = blockedCells(us, p, umin, umax, ymin, ymax, au, bu, av, bv, layer, occ);
    } else if (streifen && meetsStreet(layer, 0)) {
      // Schmaler Streifen u 0,02–0,08: Schaufenster und Bankglas reichen im EG bis dorthin → EG-Reihe ruhige Wand
      const k0 = Math.floor(av * ymin + bv + 1e-4), k1 = Math.ceil(av * ymax + bv - 1e-4) - 1;
      if (k0 <= 0 && k1 >= 0) cells = { j0: 0, j1: 0, k0, k1, cols: [[0]] };
    }
    if (!streifen && buf.doorReq && !buf.doorReq.done && hasDoor(layer)) {
      buf.door = pickDoor(us, p, umin, umax, ymin, au, bu, av, bv, cells, occ);
      if (buf.door) buf.doorReq.done = true;
    }
    if (cells) {
      const uOf = (x, z) => (x * hx + z * hz) / hl;
      const uvF = (x, y, z) => [au * uOf(x, z) + bu, av * y + bv];
      const uvP = balken ? (x, y, z) => [(uOf(x, z) - fU0) / 3, av * y + bv]
        : (x, y, z) => [0.02 + ((uOf(x, z) - umin) / Math.max(umax - umin, 0.01)) * 0.06, (y - ymin) / Math.max(ymax - ymin, 0.5)];
      emitCells(buf, hull, p, nrm, hx, hz, hl, tint, cells, au, bu, av, bv, uvF, drawLayer, uvP, balken ? fachwerkWand : gableLayer);
      buf.door = 0;
      return;
    }
  }
  for (const f of triangulate3D(p, nrm)) {
    buf.tri(vtx(p, f[0]), vtx(p, f[1]), vtx(p, f[2]), uvOf(f[0]), uvOf(f[1]), uvOf(f[2]), tint, nrm, drawLayer);
    for (const k of f) hull.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
  }
  buf.door = 0;
}

/** Liegt (u, y) im Wandpolygon (Ebene u, y)? */
function insideUY(us, p, u, y) {
  let c = false;
  for (let i = 0, j = us.length - 1; i < us.length; j = i++) {
    const yi = p[i * 3 + 1], yj = p[j * 3 + 1];
    if ((yi > y) !== (yj > y) && u < (us[j] - us[i]) * (y - yi) / (yj - yi) + us[i]) c = !c;
  }
  return c;
}

/**
 * Feld für die Haustür in diesem Wandstück (Kachel-u = au·u + bu, -v = av·y + bv): im Erdgeschoss, möglichst in der
 * Mitte, nur wo sonst ein ganzes Fenster säße (nicht ruhige Wand), Tür samt Stufe ganz in der Wand, das Gelände davor
 * höchstens 0,3 m über und 0,7 m unter der Schwelle und kein Hausteil davor. → Feld + 1, 0 = hier keine Tür.
 */
function pickDoor(us, p, umin, umax, ymin, au, bu, av, bv, cells, occ) {
  const v0 = av * ymin + bv;                                   // Unterkante des Stücks im Geschossraster
  if (v0 < -0.3 || v0 > 0.12) return 0;                        // Stück beginnt nicht mit dem Erdgeschoss
  const yt = (1 - bv) / av, yb = Math.max(ymin, -bv / av);     // yb: sichtbare Schwelle
  if (yt + bv / av < 2.3) return 0;                            // Geschoss zu niedrig für die Tür
  const j0 = Math.floor(au * umin + bu + 1e-4), j1 = Math.ceil(au * umax + bu - 1e-4) - 1;
  const mid = au * (umin + umax) / 2 + bu - 0.5;
  const order = [];
  for (let j = Math.max(0, j0); j <= j1; j++) order.push(j);
  order.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  for (const j of order) {
    if (cells && j >= cells.j0 && j <= cells.j1 && cells.cols[j - cells.j0].includes(0)) continue;
    const ua = (j + 0.25 - bu) / au, ub = (j + 0.75 - bu) / au, ytop = yb + 0.8 * (yt - yb);
    if (ua < umin + 0.05 || ub > umax - 0.05) continue;
    if (!insideUY(us, p, ua, yb + 0.05) || !insideUY(us, p, ub, yb + 0.05)
      || !insideUY(us, p, ua, ytop) || !insideUY(us, p, ub, ytop)) continue;
    if (occ) {
      const o = occ(ua, ub);
      if (o.t > yb + 0.3 || o.t < yb - 0.7 || o.b > yb + 0.1) continue;
    }
    return j + 1;
  }
  return 0;
}

/**
 * Wände eines Gebäudes nach Fassadenebenen sortieren: Stücke, die in einer Ebene liegen und aneinanderstoßen, gehören zusammen.
 * → { groups: [{ nx, nz, hx, hz, hl, off, nrm, items: [{ p, nrm }] }], misc: fast waagrechte Stücke }. Die Nummern der Gruppen
 * stehen in fassaden.json: tools/fassaden_finden.py sortiert genauso, Änderungen hier gehören auch dorthin.
 * eben: Abstand zusätzlich mit der Richtung der Gruppe messen. off allein täuscht: 400 m vom Nullpunkt reicht ein Viertelgrad für 1,7 m, und
 * eine vorspringende Wand landet in der Gruppe der Wand dahinter. Nur die alten Fassaden (addBuildingWalls, Schulstraße) bleiben ohne.
 */
function wandGruppen(b, eben = true) {
  const groups = [], misc = [];
  for (const p of b.w) {
    const flip = !facesOut(p, b.g);
    const nrm = newell(p);
    if (flip) { nrm[0] = -nrm[0]; nrm[1] = -nrm[1]; nrm[2] = -nrm[2]; }
    const hx = nrm[2], hz = -nrm[0], hl = Math.hypot(hx, hz);
    if (hl <= 0.4) { misc.push({ p, nrm, hx, hz, hl }); continue; }
    const nx = nrm[0] / hl, nz = nrm[2] / hl;
    let mx = 0, mz = 0, k = p.length / 3;
    for (let i = 0; i < p.length; i += 3) { mx += p[i]; mz += p[i + 2]; }
    const off = (mx / k) * nx + (mz / k) * nz;
    let grp = groups.find(g => g.nx * nx + g.nz * nz >= 0.985 && Math.abs(g.off - off) <= 0.35
      && (!eben || Math.abs((mx / k) * g.nx + (mz / k) * g.nz - g.off) <= 0.35)
      && g.items.some(it => {
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
        for (let i = 0; i < it.p.length; i += 3) { const u = (it.p[i] * g.hx + it.p[i + 2] * g.hz) / g.hl; if (u < a0) a0 = u; if (u > a1) a1 = u; }
        for (let i = 0; i < p.length; i += 3) { const u = (p[i] * g.hx + p[i + 2] * g.hz) / g.hl; if (u < b0) b0 = u; if (u > b1) b1 = u; }
        return Math.max(a0, b0) <= Math.min(a1, b1) + 1.2;
      }));
    if (!grp) {
      grp = { nx, nz, hx, hz, hl, off, nrm: [nrm[0], nrm[1], nrm[2]], items: [] };
      groups.push(grp);
    }
    grp.items.push({ p, nrm });
  }
  return { groups, misc };
}

/**
 * Schmale Stufen zwischen zwei Dachflächen (höchstens 60 cm hoch): Im amtlichen Modell sind es Wände, als Fachwerk oder Putz liefen sie wie
 * gestrichelte Linien über das Dach. Der obere Rand einer hohen Wand zählt nicht, es sei denn, das Dach davor (front, s. frontHeights) deckt
 * den ganzen Rest der Wand zu. → Map: Fläche → Richtung nach außen
 */
function dachStufen(b, front) {
  const aus = new Map();
  for (const G of wandGruppen(b).groups) {
    const u = (p, i) => (p[i] * G.hx + p[i + 2] * G.hz) / G.hl;
    const spanne = (p, q) => {                                         // von wo bis wo reicht die Fläche an der Stelle q
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < p.length; i += 3) {
        const j = (i + 3) % p.length, a = u(p, i), c = u(p, j);
        if ((a > q) !== (c > q)) { const y = p[i + 1] + (p[j + 1] - p[i + 1]) * (q - a) / (c - a); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      }
      return hi > lo - 1e-9 ? [lo, hi] : null;
    };
    for (const { p, nrm } of G.items) {
      let u0 = Infinity, u1 = -Infinity, tief = Infinity, hoch = -Infinity, dick = 0;
      for (let i = 0; i < p.length; i += 3) { const q = u(p, i); if (q < u0) u0 = q; if (q > u1) u1 = q; tief = Math.min(tief, p[i + 1]); hoch = Math.max(hoch, p[i + 1]); }
      if (hoch > b.y0 + 2.2) {                                         // vor der Wand ein Dach, über dem nur ein schmaler Streifen herausschaut
        let vor = 0.3;                                                 // Lage dieser Wand, nicht G.off: in einer Gruppe stehen Wände auch mal 1 m versetzt
        for (let i = 0; i < p.length; i += 3) vor += (p[i] * G.nx + p[i + 2] * G.nz) / (p.length / 3);
        const weit = Math.max(4, Math.ceil((u1 - u0) / 0.5));
        let zu = true;
        for (let k = 0; k < weit && zu; k++) {
          const q = u0 + (u1 - u0) * (k + 0.5) / weit, s = spanne(p, q + 1e-4);
          zu = !s || front(G.hx / G.hl * q + G.nx * vor, G.hz / G.hl * q + G.nz * vor).b > s[1] - 0.6;
        }
        if (zu) { aus.set(p, nrm); continue; }
      }
      if (tief < b.y0 + 1.5) continue;
      for (let k = 1; k < 16 && dick <= 0.6; k++) { const s = spanne(p, u0 + (u1 - u0) * k / 16 + 1e-4); if (s) dick = Math.max(dick, s[1] - s[0]); }
      const um = (u0 + u1) / 2 + 1e-4, s = spanne(p, um);
      if (dick > 0.6 || !s || G.items.some((it) => { const t = it.p !== p && spanne(it.p, um); return t && Math.abs(t[1] - s[0]) < 0.15 && t[1] - t[0] > 0.6; })) continue;
      aus.set(p, nrm);
    }
  }
  return aus;
}

/**
 * Baut alle Außenwände eines Gebäudes nach zusammengefassten koplanaren Fassadenebenen:
 * verhindert zu viele Fenster auf mehrteiligen LoD2-Seitenwänden (max. 2) und halbe Fenster an Dachschrägen.
 * front (s. frontHeights): was vor den Wänden steht, über alle Gebäude und das Gelände. Ohne Angabe zählen nur
 * die eigenen Gebäudeteile.
 */
function addBuildingWalls(buf, hull, b, y0, tint, layer, frontNormal = null, front = null, doorDir = null) {
  const isHouseOrShop = layer <= 4 || layer === 7 || layer === 8;
  const frontFn = front || frontHeights([b]);
  const { groups, misc } = wandGruppen(b, false);
  buf.eg = y0;

  for (const m of misc) emitWallPart(buf, hull, m.p, m.nrm, m.hx, m.hz, m.hl, y0, tint, layer, false, false, undefined);

  let maxSpan = 0;
  for (const G of groups) {
    let U0 = Infinity, U1 = -Infinity, yMin = Infinity, yMax = -Infinity, uPeak = 0;
    for (const it of G.items) {
      const p = it.p;
      for (let i = 0; i < p.length; i += 3) {
        const u = (p[i] * G.hx + p[i + 2] * G.hz) / G.hl, py = p[i + 1];
        if (u < U0) U0 = u; if (u > U1) U1 = u;
        if (py < yMin) yMin = py; if (py > yMax) { yMax = py; uPeak = u; }
      }
    }
    const W = U1 - U0;
    let yEndL = -Infinity, yEndR = -Infinity;
    for (const it of G.items) {
      const p = it.p;
      for (let i = 0; i < p.length; i += 3) {
        const u = (p[i] * G.hx + p[i + 2] * G.hz) / G.hl, py = p[i + 1];
        if (u <= U0 + 0.45 && py > yEndL) yEndL = py;
        if (u >= U1 - 0.45 && py > yEndR) yEndR = py;
      }
    }
    G.U0 = U0; G.U1 = U1; G.W = W; G.yMin = yMin; G.yMax = yMax;
    G.yEndL = yEndL; G.yEndR = yEndR;
    G.yLowEave = Math.min(yEndL, yEndR);
    G.yHighEave = Math.max(yEndL, yEndR);
    G.hasGablePeak = isHouseOrShop && W >= 3.0 && Math.abs(yEndL - yEndR) < 1.8 && (yMax - G.yHighEave > 0.65)
      && (uPeak > U0 + 0.12 * W) && (uPeak < U1 - 0.12 * W);
    G.yBase = (layer <= 4 && Math.abs(yMin - y0) > 0.85) ? yMin : (yMin > y0 + 0.85 ? yMin : y0);
    // Eine Fensterreihenhoehe fuer die ganze Fassadenebene: so sitzen die Fenster eines niedrigen
    // Anbaus in denselben Reihen wie die der hohen Hauptwand (sonst halbe Fenster an der Naht).
    const sT = storeyTargetOf(layer), gh = (G.hasGablePeak ? G.yLowEave : G.yMax) - G.yBase;
    G.storeyH = gh >= 1.95 ? gh / Math.max(1, Math.round(gh / sT)) : sT;
    if (W > maxSpan) maxSpan = W;
  }

  // Haustür (doorDir = Richtung zur nächsten Straße): die Wände der Reihe nach von der Straßenseite her ausgeben,
  // die erste, auf der ein passendes Erdgeschoss-Feld frei ist, bekommt sie (pickDoor). Rückseiten nie.
  const doorReq = doorDir && hasDoor(layer) ? { done: false } : null;
  const doorScore = (G) => (doorDir ? G.nx * doorDir[0] + G.nz * doorDir[1] : 0);
  const order = doorReq ? groups.slice().sort((a, c) => doorScore(c) - doorScore(a) || c.W - a.W) : groups;
  for (const G of order) {
    buf.doorReq = doorReq && doorScore(G) > -0.3 ? doorReq : null;
    const orthoToFront = frontNormal && Math.abs(G.nx * frontNormal[0] + G.nz * frontNormal[1]) < 0.5;
    const isSideOrGable = G.hasGablePeak || orthoToFront || (G.W < maxSpan * 0.92 && G.W <= 11.5);
    const ySplit = G.yLowEave;

    for (const it of G.items) {
      if (b._stufen?.has(it.p)) continue;
      const p = it.p, n = p.length / 3;
      const occ = occluderAlong(frontFn, p, G);
      let uMin = Infinity, uMax = -Infinity, pyMin = Infinity, pyMax = -Infinity;
      for (let i = 0; i < p.length; i += 3) {
        const u = (p[i] * G.hx + p[i + 2] * G.hz) / G.hl, py = p[i + 1];
        if (u < uMin) uMin = u; if (u > uMax) uMax = u;
        if (py < pyMin) pyMin = py; if (py > pyMax) pyMax = py;
      }
      let pL = -Infinity, pR = -Infinity;
      for (let i = 0; i < n; i++) {
        const u = (p[i * 3] * G.hx + p[i * 3 + 2] * G.hz) / G.hl, py = p[i * 3 + 1];
        if (u <= uMin + 0.35 && py > pL) pL = py;
        if (u >= uMax - 0.35 && py > pR) pR = py;
      }
      const pLowRoof = Math.max(Math.min(pL, pR), pyMin);

      if (G.hasGablePeak && pyMax > ySplit + 0.05) {
        if (pyMin < ySplit - 0.15) {
          const low = splitWallY(p, ySplit, false);
          const high = splitWallY(p, ySplit, true);
          emitWallPart(buf, hull, low, it.nrm, G.hx, G.hz, G.hl, G.yBase, tint, layer, isSideOrGable, false, ySplit, G.U0, G.U1, false, G.storeyH, occ);
          emitWallPart(buf, hull, high, it.nrm, G.hx, G.hz, G.hl, ySplit, tint, layer, true, true, G.yMax, G.U0, G.U1, false, G.storeyH, occ);
        } else {
          emitWallPart(buf, hull, p, it.nrm, G.hx, G.hz, G.hl, ySplit, tint, layer, true, true, G.yMax, G.U0, G.U1, false, G.storeyH, occ);
        }
      } else if (hasWindows(layer) && (pyMax - pLowRoof > 0.45)) {
        // Schräge Dachkante ohne Giebelspitze: darunter ganze Geschosse, Keil darüber ohne angeschnittene
        // Fenster. Auch wenn die Schräge bis zur Sockelkante durchläuft (pLowRoof === pyMin): dann bleibt
        // unten nichts übrig und das ganze Dreieck wird zur ruhigen Wand — Regel 1 aus CLAUDE.md.
        const low = pLowRoof > pyMin + 0.15 ? splitWallY(p, pLowRoof, false) : null;
        const high = pLowRoof > pyMin + 0.15 ? splitWallY(p, pLowRoof, true) : p;
        if (low) emitWallPart(buf, hull, low, it.nrm, G.hx, G.hz, G.hl, G.yBase, tint, layer, isSideOrGable, false, pLowRoof, G.U0, G.U1, false, G.storeyH, occ);
        emitWallPart(buf, hull, high, it.nrm, G.hx, G.hz, G.hl, pLowRoof, tint, layer, isSideOrGable, true, pyMax, G.U0, G.U1, true, G.storeyH, occ);
      } else {
        const yTopSpan = G.hasGablePeak ? ySplit : pyMax;
        emitWallPart(buf, hull, p, it.nrm, G.hx, G.hz, G.hl, G.yBase, tint, layer, isSideOrGable, false, yTopSpan, G.U0, G.U1, false, G.storeyH, occ);
      }
    }
  }
  buf.doorReq = null;
}

/** Wandpolygon (Einzelwand-Fallback): erkennt Giebeldreiecke, hält kurze Seiten auf max. 2 Fenster ohne halbe Fenster. */
function addWall(buf, hull, p, y0, tint, layer, flip) {
  const nrm = newell(p);
  if (flip) { nrm[0] = -nrm[0]; nrm[1] = -nrm[1]; nrm[2] = -nrm[2]; }
  const hx = nrm[2], hz = -nrm[0], hl = Math.hypot(hx, hz);
  const n = p.length / 3;
  let umin = Infinity, umax = -Infinity, ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    const u = hl > 0.2 ? (p[i * 3] * hx + p[i * 3 + 2] * hz) / hl : 0;
    if (u < umin) umin = u; if (u > umax) umax = u;
    if (p[i * 3 + 1] > ymax) ymax = p[i * 3 + 1];
  }
  const W = umax - umin;
  let yL = -Infinity, yR = -Infinity;
  for (let i = 0; i < n; i++) {
    const u = hl > 0.2 ? (p[i * 3] * hx + p[i * 3 + 2] * hz) / hl : 0;
    if (u <= umin + 0.35) yL = Math.max(yL, p[i * 3 + 1]);
    if (u >= umax - 0.35) yR = Math.max(yR, p[i * 3 + 1]);
  }
  const yEave = Math.min(yL, yR);
  const isHouseOrShop = layer <= 4 || layer === 7 || layer === 8;
  const hasGableCap = isHouseOrShop && hl > 0.5 && W >= 3.2 && Math.abs(yL - yR) < 1.8 && (ymax - Math.max(yL, yR) > 0.65);

  if (hasGableCap) {
    const low = splitWallY(p, yEave, false);
    const high = splitWallY(p, yEave, true);
    emitWallPart(buf, hull, low, nrm, hx, hz, hl, y0, tint, layer, true, false, yEave);
    emitWallPart(buf, hull, high, nrm, hx, hz, hl, yEave, tint, layer, true, true, ymax);
  } else if (hasWindows(layer) && hl > 0.5 && ymax - yEave > 0.45) {
    // Einseitig schräge Oberkante (Pultdach, Anbau): unten ganze Geschosse, der Keil darüber
    // bekommt keine Fenster — sonst schneidet die Dachschräge sie an (Regel 1 aus CLAUDE.md).
    let ymin = Infinity;
    for (let i = 0; i < n; i++) if (p[i * 3 + 1] < ymin) ymin = p[i * 3 + 1];
    const yCut = Math.max(yEave, ymin);
    const low = yCut > ymin + 0.15 ? splitWallY(p, yCut, false) : null;
    const high = yCut > ymin + 0.15 ? splitWallY(p, yCut, true) : p;
    if (low) emitWallPart(buf, hull, low, nrm, hx, hz, hl, y0, tint, layer, false, false, yCut);
    emitWallPart(buf, hull, high, nrm, hx, hz, hl, yCut, tint, layer, false, true, ymax, undefined, undefined, true);
  } else {
    emitWallPart(buf, hull, p, nrm, hx, hz, hl, y0, tint, layer, false, false, ymax);
  }
}
/** Dachpolygon mit Luftbild (Planprojektion von oben). Oberseite nach oben, Unterseite zusätzlich (Carports, Vordächer). */
function addRoof(buf, hull, p, rect, tint = ROOF_TINT) {
  const nrm = newell(p);
  if (nrm[1] < 0) { nrm[0] = -nrm[0]; nrm[1] = -nrm[1]; nrm[2] = -nrm[2]; }
  const down = [-nrm[0], -nrm[1], -nrm[2]];
  const x0 = typeof rect === 'object' ? rect.x0 : -rect;
  const sx = typeof rect === 'object' ? rect.spanX : 2 * rect;
  const z0 = typeof rect === 'object' ? rect.z0 : -rect;
  const sz = typeof rect === 'object' ? rect.spanZ : 2 * rect;
  const uvOf = (i) => [(p[i * 3] - x0) / sx, 1 - (p[i * 3 + 2] - z0) / sz];
  for (const f of triangulate3D(p, nrm)) {
    const a = vtx(p, f[0]), b = vtx(p, f[1]), c = vtx(p, f[2]), ua = uvOf(f[0]), ub = uvOf(f[1]), uc = uvOf(f[2]);
    buf.tri(a, b, c, ua, ub, uc, tint, nrm, ROOF_LAYER);
    buf.tri(a, b, c, ua, ub, uc, tint, down, ROOF_LAYER);
    for (const k of f) hull.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
  }
}
/**
 * Zeigt die Wand in Datenrichtung nach außen? Die LoD2-Wände sind schon nach außen gerichtet; umgedreht wird nur,
 * wenn es eindeutig falsch herum ist: knapp vor der Wand liegt Grundriss, knapp dahinter keiner.
 * Früher reichte „vor der Wand liegt Grundriss“ – das drehte jede Wand eines hohen Hausteils um, die über einem
 * niedrigeren Teil desselben Hauses aufragt. Einseitig gezeichnet war sie dann von außen unsichtbar (fehlende Wand,
 * man sah ins Haus auf die Dach-Unterseite).
 */
function facesOut(p, rings) {
  const n = newell(p), hl = Math.hypot(n[0], n[2]);
  if (hl < 0.3) return true;
  let mx = 0, mz = 0;
  const k = p.length / 3;
  for (let i = 0; i < p.length; i += 3) { mx += p[i]; mz += p[i + 2]; }
  mx /= k; mz /= k;
  const dx = n[0] / hl * 0.3, dz = n[2] / hl * 0.3;
  const inside = (x, z) => rings.some(r => pointInPoly(x, z, r));
  return !(inside(mx + dx, mz + dz) && !inside(mx - dx, mz - dz));
}

/**
 * Dachflächen eines Gebäudes als Ebenen über ihrem Grundriss (für frontHeights), einmal je Gebäude berechnet.
 * Senkrechte oder fast senkrechte Flächen (|ny| < 0,05) tragen nichts bei.
 */
function roofPlanes(b) {
  if (b._roofPlanes) return b._roofPlanes;
  const out = [];
  for (const p of b.r) {
    const ring = [];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
      ring.push(p[i], p[i + 2]);
      if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
      if (p[i + 2] < z0) z0 = p[i + 2]; if (p[i + 2] > z1) z1 = p[i + 2];
    }
    const n = newell(p);
    if (Math.abs(n[1]) < 0.05 || ring.length < 6) continue;
    out.push({ ring, x0, x1, z0, z1, px: p[0], py: p[1], pz: p[2], gx: n[0] / n[1], gz: n[2] / n[1] });
  }
  Object.defineProperty(b, '_roofPlanes', { value: out, enumerable: false, configurable: true });
  return out;
}

/** Höchster Dachpunkt über (x, z) aus den Dachebenen; ohne Treffer fallback. */
function roofTopAt(roofs, x, z, fallback) {
  let best = -Infinity;
  for (const R of roofs) {
    if (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1 || !pointInPoly(x, z, R.ring)) continue;
    const y = R.py - R.gx * (x - R.px) - R.gz * (z - R.pz);
    if (y > best) best = y;
  }
  return best > -Infinity ? best : fallback;
}

/**
 * Was steht an der Stelle (x, z)? → { b: höchstes Dach eines Gebäudes (auch des eigenen), dessen Grundriss die
 * Stelle enthält, sonst -Infinity; t: Geländehöhe H(x, z) oder -Infinity }. Für Regel 1: Fenster hinter einem
 * niedrigeren Hausteil, einem Nachbarhaus oder im Hang werden ruhige Wand (s. occluderAlong, blockedCells).
 */
function frontHeights(buildings, H = null) {
  const CELL = 16, grid = new Map(), key = (gx, gz) => (gx + 32768) * 65536 + (gz + 32768);
  const items = [];
  for (const b of buildings) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const g of b.g) for (let i = 0; i < g.length; i += 2) {
      if (g[i] < x0) x0 = g[i]; if (g[i] > x1) x1 = g[i];
      if (g[i + 1] < z0) z0 = g[i + 1]; if (g[i + 1] > z1) z1 = g[i + 1];
    }
    if (!(x1 >= x0)) continue;
    const it = { b, x0, x1, z0, z1 };
    items.push(it);
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) {
      for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) {
        const k = key(gx, gz);
        let l = grid.get(k);
        if (!l) grid.set(k, l = []);
        l.push(it);
      }
    }
  }
  return (x, z) => {
    let top = -Infinity;
    const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (l) for (const it of l) {
      if (x < it.x0 || x > it.x1 || z < it.z0 || z > it.z1) continue;
      if (!it.b.g.some(r => pointInPoly(x, z, r))) continue;
      const y = roofTopAt(roofPlanes(it.b), x, z, it.b.y1);
      if (y > top) top = y;
    }
    return { b: top, t: H ? H(x, z) : -Infinity };
  };
}

/**
 * Höhen direkt vor einer Wand (0,3 m vor ihrer Ebene, alle 25 cm entlang der Wand) → occ(ua, ub) = { b, t, bMin, hMin }:
 * höchstes Gebäude und höchstes Gelände vor dem Wandabschnitt u ∈ [ua, ub] (u wie in emitWallPart), dazu die
 * niedrigste Stelle des Gebäudes (bMin) und die niedrigste Stelle von Gebäude und Gelände zusammen (hMin).
 */
function occluderAlong(front, p, G) {
  const k = p.length / 3;
  let off = 0;
  for (let i = 0; i < p.length; i += 3) off += p[i] * G.nx + p[i + 2] * G.nz;
  off = off / k + 0.3;
  const rx = G.hx / G.hl, rz = G.hz / G.hl, cache = new Map();
  const at = (q) => {
    let v = cache.get(q);
    if (!v) {
      const u = q / 4;
      v = front(rx * u + G.nx * off, rz * u + G.nz * off);
      cache.set(q, v);
    }
    return v;
  };
  return (ua, ub) => {
    let b = -Infinity, t = -Infinity, bMin = Infinity, hMin = Infinity;
    const q0 = Math.floor(ua * 4), q1 = Math.ceil(ub * 4);
    for (let q = q0; q <= q1; q++) {
      const v = at(q);
      if (v.b > b) b = v.b;
      if (v.t > t) t = v.t;
      if (v.b < bMin) bMin = v.b;
      const h = v.b > v.t ? v.b : v.t;
      if (h < hMin) hMin = h;
    }
    return { b, t, bMin, hMin };
  };
}

/** Startwert je Gebäude-ID (FNV-1a): Zufallsfassaden bleiben gleich, auch wenn sich andere Häuser ändern. */
function seedOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Nächster Punkt auf den Straßenlinien (aus OpenStreetMap). */
function nearestRoad(lines, x, z) {
  let best = null, bd = Infinity;
  for (const l of lines) {
    const p = l.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, ll = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ll));
      const qx = ax + dx * t, qz = az + dz * t, d = (qx - x) ** 2 + (qz - z) ** 2;
      if (d < bd) { bd = d; best = { x: qx, z: qz, d: Math.sqrt(d) }; }
    }
  }
  return best;
}

const FACE_DIR = { N: [0, -1], S: [0, 1], O: [1, 0], E: [1, 0], W: [-1, 0] };   // Spielkoordinaten: x = Osten, z = Süden

/**
 * Straßenfront eines Gebäudes: die nach außen zeigende senkrechte Wand, die am besten zur nächsten Straße
 * schaut (Länge × Ausrichtung, nahe Straßen zählen mehr), plus fluchtende, anschließende Wände derselben Front.
 * Ergebnis in einer Wandbasis: r = nach rechts (von der Straße aus gesehen), n = nach außen,
 * u0..u1 = Ausdehnung entlang r, off = Lage der Wandebene entlang n, eave = Traufhöhe der Front.
 * Optionen (aus dem Ladeneintrag): face = Himmelsrichtung statt Straße (z. B. Laden im Giebel zum Platz),
 * near = [x, z] in Spielkoordinaten, bevorzugt die Wand nahe diesem Punkt (Häuser mit mehreren Straßenwänden).
 * jog = größter Vor- oder Rücksprung (m), bis zu dem anschließende Wandstücke zur Front gehören (Standard 0,6);
 * die Front steht vor dem vordersten Stück, Seitenteile schließen die Lücke.
 * gap = größte Lücke (m) entlang der Front zwischen zwei Stücken (Standard 0,5) – größer, wenn schräge Erkerwände
 * dazwischenliegen; negativ, wenn eine anschließende Wand derselben Ebene eine eigene Front ist und nicht
 * dazugehören soll (dann müssen sich die Stücke überlappen).
 */
function streetFront(b, roads, opt = {}) {
  const jog = opt.jog ?? 0.6, gap = opt.gap ?? 0.5;
  const walls = [];
  for (const p of b.w) {
    const nrm = newell(p);
    if (!facesOut(p, b.g)) { nrm[0] = -nrm[0]; nrm[2] = -nrm[2]; }
    const hl = Math.hypot(nrm[0], nrm[2]);
    if (hl < 0.95) continue;                                   // nur senkrechte Wände
    const nx = nrm[0] / hl, nz = nrm[2] / hl, rx = nz, rz = -nx;
    let u0 = Infinity, u1 = -Infinity, ia = 0, ib = 0;
    for (let i = 0; i < p.length; i += 3) {
      const u = p[i] * rx + p[i + 2] * rz;
      if (u < u0) { u0 = u; ia = i; }
      if (u > u1) { u1 = u; ib = i; }
    }
    const ax = p[ia], az = p[ia + 2], bx = p[ib], bz = p[ib + 2], cx = (ax + bx) / 2, cz = (az + bz) / 2;
    let yLow = Infinity;
    for (let i = 1; i < p.length; i += 3) yLow = Math.min(yLow, p[i]);
    // Innenwand zwischen Gebäudeteilen – aber nur, wenn die Wand am Boden steht: eine Wand, die erst über dem
    // Flachdach eines Vorbaus anfängt (Schulstraße 20, Dachterrasse), steht zwar über dessen Grundfläche, ist aber Außenwand
    if (yLow < b.y0 + 0.6 && b.g.some(r => pointInPoly(cx + nx * 0.3, cz + nz * 0.3, r))) continue;
    let yl = -Infinity, yr = -Infinity;                       // Traufe = niedrigeres der beiden Wandenden (Giebelspitze zählt nicht)
    for (let i = 0; i < p.length; i += 3) {
      const u = p[i] * rx + p[i + 2] * rz;
      if (u - u0 < 0.2) yl = Math.max(yl, p[i + 1]);
      if (u1 - u < 0.2) yr = Math.max(yr, p[i + 1]);
    }
    walls.push({ nx, nz, rx, rz, u0, u1, off: cx * nx + cz * nz, ax, az, bx, bz, cx, cz, eave: Math.min(yl, yr), p });
  }
  let best = null, bestS = 0;
  const fd = opt.face && FACE_DIR[opt.face];
  for (const w of walls) {
    const L = w.u1 - w.u0;
    if (L < 2) continue;
    let s;
    if (fd) {
      const f = w.nx * fd[0] + w.nz * fd[1];
      if (f < 0.8) continue;
      s = L * f * f;
    } else {
      const q = nearestRoad(roads, w.cx, w.cz);
      if (!q || q.d < 0.01) continue;
      const f = ((q.x - w.cx) * w.nx + (q.z - w.cz) * w.nz) / q.d;
      if (f < 0.5) continue;
      s = L * f * f / (1 + q.d / 15);
    }
    if (opt.near) s /= 1 + (w.cx - opt.near[0]) ** 2 + (w.cz - opt.near[1]) ** 2;
    if (s > bestS) { bestS = s; best = w; }
  }
  if (!best) return null;
  // Anschließende Stücke derselben Front dazunehmen (auch mit kleinem Vor- oder Rücksprung bis jog) –
  // gemessen in der Basis der besten Wand: die eigenen Normalen weichen leicht ab, das verfälscht Abstände.
  const F = { nx: best.nx, nz: best.nz, rx: best.rx, rz: best.rz, u0: best.u0, u1: best.u1, off: best.off, eave: best.eave,
    parts: [{ u0: best.u0, u1: best.u1, off: best.off }] };
  for (let grown = true; grown;) {
    grown = false;
    for (const w of walls) {
      if (w.nx * F.nx + w.nz * F.nz < 0.985) continue;
      const off = w.cx * F.nx + w.cz * F.nz;
      if (Math.abs(off - best.off) > jog) continue;
      const ua = w.ax * F.rx + w.az * F.rz, ub = w.bx * F.rx + w.bz * F.rz;
      const wu0 = Math.min(ua, ub), wu1 = Math.max(ua, ub);
      if (wu1 < F.u0 - gap || wu0 > F.u1 + gap || (wu0 >= F.u0 - 0.01 && wu1 <= F.u1 + 0.01)) continue;
      F.u0 = Math.min(F.u0, wu0); F.u1 = Math.max(F.u1, wu1);
      F.off = Math.max(F.off, off); F.eave = Math.min(F.eave, w.eave);
      F.parts.push({ u0: wu0, u1: wu1, off });
      grown = true;
    }
  }
  F.parts.sort((a, b) => a.u0 - b.u0);
  for (let i = 0; i + 1 < F.parts.length; i++) F.parts[i].u1 = Math.max(F.parts[i].u1, F.parts[i + 1].u0);   // kleine Lücken schließen
  // Alle Wandflächen dieser Ebene samt Giebeldreiecken als Umrisse [u, y, …] – für Fronten über die ganze Wand (full)
  F.polys = [];
  for (const w of walls) {
    if (w.nx * F.nx + w.nz * F.nz < 0.985 || Math.abs(w.cx * F.nx + w.cz * F.nz - best.off) > jog) continue;
    const ua = w.ax * F.rx + w.az * F.rz, ub = w.bx * F.rx + w.bz * F.rz;
    // nur Wände, die wirklich in der Front liegen: eine, die nur mit ihrer Kante an u0 oder u1 stößt
    // (anschließende Wand derselben Ebene, die eine eigene Front ist), bekäme sonst den Randstreifen des Bildes
    if (Math.max(ua, ub) <= F.u0 + 0.05 || Math.min(ua, ub) >= F.u1 - 0.05) continue;
    const q = [];
    for (let i = 0; i < w.p.length; i += 3) q.push(w.p[i] * F.rx + w.p[i + 2] * F.rz, w.p[i + 1]);
    F.polys.push(q);
  }
  return F;
}

/** Teil eines 2D-Umrisses [u, y, …] oberhalb von ymin (Sutherland-Hodgman an einer waagerechten Kante). */
function clipBelow(q, ymin) {
  const out = [], n = q.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = q[2 * i], ay = q[2 * i + 1], bx = q[2 * j], by = q[2 * j + 1];
    if (ay >= ymin) out.push(ax, ay);
    if ((ay >= ymin) !== (by >= ymin)) out.push(ax + (bx - ax) * (ymin - ay) / (by - ay), ymin);
  }
  return out;
}

/** Straßenniveau vor einer Front: Gelände 0,8 m vor der Wand an 9 Stellen. base = 35-%-Wert, bottom = tiefste Stelle. */
/** Gebäude aufstocken: alle Punkte oberhalb des Fußpunkts um dh anheben (Wände länger, Dach höher). Nur einmal je Gebäude. */
function raiseBuilding(b, dh) {
  if (b.raisedBy) return;
  const lim = b.y0 + 0.3;
  for (const list of [b.w, b.r]) for (const p of list) for (let i = 1; i < p.length; i += 3) if (p[i] > lim) p[i] += dh;
  b.y1 += dh; b.raisedBy = dh;
}

/** Senkrechte Außenwand aus 2D-Punkten a → b zwischen yBot und yTop. */
function quadWall(a, b, yBot, yTop) {
  return [a[0], yTop, a[1], b[0], yTop, b[1], b[0], yBot, b[1], a[0], yBot, a[1]];
}

/**
 * Gelände-Feinkorrektur für Much (vor Normalen- & Kachelbau):
 * - Offene Parkbucht / Garage unterm Haus Hauptstraße 30: Boden unter dem Überhang
 *   (zwischen Rückwand z ≈ -20..-18 und Einfahrt z ≈ -15..-14) auf Einfahrtsniveau (-7,35 m) ebnen.
 */
function applyMuchTerrainFixes(D) {
  if (D.terrainFixesApplied) return;
  D.terrainFixesApplied = true;
  const T = D.meta.terrain, { x0, z0, nx } = T, q = D.q;
  const qTarget = Math.max(0, Math.min(65535, Math.round((-7.35 - T.hmin) / T.scale)));
  for (let x = 228; x <= 240; x++) {
    const zBack = -18.37 - 0.149 * (x - 227.28);
    const zFront = -14.00 - 0.144 * (x - 227.45);
    for (let z = Math.floor(zBack); z <= Math.ceil(zFront); z++) {
      const i = (z - z0) * nx + (x - x0);
      if (i >= 0 && i < q.length && q[i] > qTarget) q[i] = qTarget;
    }
  }
  tiefgarageGelaende(D);          // Schulstraße 16: Gelände neben der Tiefgaragen-Rampe eben (much-schulstrasse.js)
  try { D.maerkte?.gelaende(D); }  // Rossmann: das Geländemodell hat dort das begrünte Dach als Boden (much-maerkte.js)
  catch (err) { console.warn('Gelände bei Rossmann bleibt, wie es ist:', err); }
  D.ausstattung?.villa?.villaGelaende(D);       // Mauern und Rampe gegenüber vom Hazal (much-villa.js)
  D.ausstattung?.gruen?.gruenGelaende(D);       // Mittelinsel des großen Kreisels (much-gruen.js)
  schulhofGelaende(D);                          // Platz ober- und unterhalb der Treppen am Schulhof (much-schulhof.js)
  D.ausstattung?.treppen?.treppenGelaende(D, hoehenFunktion(T, q));      // Hang unter den Stufen (much-treppen.js), nach allem anderen
  D.ausstattung?.haus28?.haus28Gelaende(D);     // Ecke neben der Treppe hinter Hauptstraße 28 (much-haus28.js)
  D.ausstattung?.delta?.deltaGelaende(D);       // Boden vor den Schaufenstern von Hauptstraße 60 (much-delta.js)
  D.ausstattung?.nachbarn?.nachbarnGelaende(D); // Stufen und Höfe der einzeln gebauten Häuser (much-nachbarn.js)
  D.ausstattung?.park?.parkGelaende(D, hoehenFunktion(T, q));            // Mauern am Parkplatz neben dem Hazal (much-parkplatz.js)
}

/**
 * LoD2-Feinkorrekturen für Much:
 * - Anbau hinter Hauptstraße 28 (DENW46AL1000UqJI): südliche Hälfte eine Etage tiefer (-0,85 m).
 * - Rückseite Hauptstraße 30 (DENW46AL1000UqIa): Erdgeschoss unter dem Süd-Überhang um ca. 4,4 m
 *   als offene 5er-Garage/Parkbucht ins Haus eingerückt (Obergeschoss bleibt darüber bei -4,20..0,06 m).
 * - Schulstraße 20: Satteldach mit Gauben (fixSchulstrasse20), Carport daneben nur Pfosten (fixCarport20).
 */
function applyMuchBuildingFixes(buildings) {
  fixSchulstrasse20(buildings);
  fixCarport20(buildings);
  fixDach16a(buildings);
  fixSchulVordach(buildings);
  const b = buildings.find(x => x.id === 'DENW46AL1000UqJI');
  if (b && !b._terraceSplit) {
    b._terraceSplit = true;
    const sw = [244.16, -23.19], nw = [244.20, -29.94];
    const ne = [253.58, -29.80], se = [252.50, -23.15], sm = [247.64, -23.16];
    const mw = [(sw[0] + nw[0]) / 2, (sw[1] + nw[1]) / 2];
    const me = [(ne[0] + se[0]) / 2, (ne[1] + se[1]) / 2];
    const y0 = b.y0, yN = b.y1, yS = +(b.y1 - 2.9).toFixed(2);

    b.g = [[mw[0], mw[1], nw[0], nw[1], ne[0], ne[1], me[0], me[1]]];
    b.w = [quadWall(mw, nw, y0, yN), quadWall(nw, ne, y0, yN), quadWall(ne, me, y0, yN), quadWall(me, mw, y0, yN)];
    b.r = [[me[0], yN, me[1], ne[0], yN, ne[1], nw[0], yN, nw[1], mw[0], yN, mw[1]]];

    buildings.push({
      id: 'DENW46AL1000UqJI_terrace',
      fn: b.fn, rt: b.rt, y0, y1: yS,
      g: [[sw[0], sw[1], mw[0], mw[1], me[0], me[1], se[0], se[1], sm[0], sm[1]]],
      w: [quadWall(sw, mw, y0, yS), quadWall(me, se, y0, yS), quadWall(se, sm, y0, yS), quadWall(sm, sw, y0, yS)],
      r: [[sm[0], yS, sm[1], se[0], yS, se[1], me[0], yS, me[1], mw[0], yS, mw[1], sw[0], yS, sw[1]]],
    });
  }

  const u = buildings.find(x => x.id === 'DENW46AL1000UqIa');
  if (u && !u._baySplit) {
    u._baySplit = true;
    const y0 = u.y0, yCeil = -4.20;
    const ow = u.w.slice();
    u.g = [[239.62, -25.98, 239.86, -25.99, 240.21, -20.35, 240.16, -20.30, 227.28, -18.37, 227.39, -24.05]];
    u.w = [
      ow[0], ow[1],
      quadWall([240.21, -20.35], [240.16, -20.30], y0, -0.18),
      quadWall([240.16, -20.30], [227.28, -18.37], y0, -0.18),
      ow[11], ow[4], ow[5],
    ];
    u.r = [[227.39, -0.93, -24.05, 227.28, -0.18, -18.37, 240.16, -0.18, -20.30, 240.21, -0.19, -20.35, 239.86, -0.94, -25.99, 239.62, -0.94, -25.98]];

    buildings.push({
      id: 'DENW46AL1000UqIa_overhang',
      fn: u.fn, rt: u.rt, y0: yCeil, y1: 0.06, exactMinY: true,
      g: [[240.16, -20.30, 240.43, -15.87, 227.45, -14.00, 227.20, -13.95, 227.28, -18.37]],
      w: [
        quadWall([240.43, -15.87], [227.45, -14.00], yCeil, -1.14),
        quadWall([227.45, -14.00], [227.20, -13.95], yCeil, -1.14),
        [227.20, -1.14, -13.95, 227.28, 0.04, -18.37, 227.28, yCeil, -18.37, 227.20, yCeil, -13.95],
        quadWall([240.16, -20.30], [240.43, -15.87], yCeil, -1.14),
        [240.16, -0.18, -20.30, 240.43, -1.14, -15.87, 240.16, 0.06, -20.30],
      ],
      r: [[227.28, 0.04, -18.37, 227.20, -1.14, -13.95, 227.45, -1.14, -14.00, 240.43, -1.14, -15.87, 240.16, 0.06, -20.30]],
    });
  }
}

/** Höhe auf der Ebene durch drei Punkte [x, y, z] als Funktion (x, z) → y. */
function ebeneDurch(p, q, r) {
  const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return (x, z) => p[1] - (nx * (x - p[0]) + nz * (z - p[2])) / ny;
}

/**
 * Schulstraße 20 (DENW46AL6u00003B, bei Google „16B“), nach Svens Luftbildern und Street View vom 20.12.2026:
 * Satteldach mit First Ost–West, Giebel mit roter Einbuchtung zur Eingangsseite (Westen, zum Carport).
 * Im LoD2 ist die Südhälfte fast flach und ihre Traufe 31,4 m hoch: die Laserdaten sehen dort die zwei großen
 * Kastengauben als Dach. Hier wird sie eine Dachfläche wie im Norden (Traufe 28,1 m), mit zwei großen Gauben darauf
 * und einer Gaube im Norden. Der höhere Ostteil (Turm) bleibt wie im LoD2 und bekommt zur neuen Dachfläche eine Westwand.
 * Die Gauben sind eigene Bauteile (id …_gaube_n, _s1, _s2), ihre Fronten zeichnet much-houses.js.
 */
function fixSchulstrasse20(buildings) {
  const b = buildings.find(x => x.id === 'DENW46AL6u00003B');
  if (!b || b._dach) return;
  const alt = b.r.find(p => p.length === 27);                 // Südhälfte (9 Punkte, vom First bis zur Traufe 31,4)
  if (!alt) return;
  b._dach = true;
  const R0 = [-183.42, 128.81], R1 = [-173.98, 131.04], FIRST = 33.14, TRAUFE = 28.1;
  const tl = Math.hypot(R1[0] - R0[0], R1[1] - R0[1]);
  const t = [(R1[0] - R0[0]) / tl, (R1[1] - R0[1]) / tl], n = [-t[1], t[0]];          // t nach Osten, n nach Süden
  const abst = (x, z) => (x - R0[0]) * n[0] + (z - R0[1]) * n[1];                     // vom First nach Süden (m)
  const NEIGUNG = (FIRST - TRAUFE) / abst(-181.31, 138.93);                            // Mitte der Südwand
  const sued = (x, z) => FIRST - NEIGUNG * Math.max(0, abst(x, z));
  const nord = ebeneDurch([-182.88, 28.1, 120.04], [-172.03, 28.1, 122.52], [-184.63, 32.71, 127.94]);
  const nah = (p, i, x, z) => Math.abs(p[i] - x) < 0.03 && Math.abs(p[i + 2] - z) < 0.03;
  const hat = (p, x, z) => { for (let i = 0; i < p.length; i += 3) if (nah(p, i, x, z)) return true; return false; };

  // Wandstücke am alten Übergang zum Turm weg, die Südwand neu (ohne den Knick auf 29,24 m)
  const TA = [-175.97, 140.12], TB = [-174.52, 133.51], SW = [-186.66, 137.73];
  b.w = b.w.filter(p => !hat(p, -174.8, 134.8) && !(hat(p, SW[0], SW[1]) && hat(p, TA[0], TA[1])));
  // alle Punkte der alten Südfläche (Dach und Wandoberkanten) auf die neue Dachfläche
  const altPunkte = [];
  for (let i = 0; i < alt.length; i += 3) altPunkte.push([alt[i], alt[i + 1], alt[i + 2]]);
  const anpassen = (p) => {
    for (let i = 0; i < p.length; i += 3) {
      if (altPunkte.some(([x, y, z]) => Math.abs(p[i] - x) < 0.03 && Math.abs(p[i + 1] - y) < 0.03 && Math.abs(p[i + 2] - z) < 0.03)) {
        p[i + 1] = +sued(p[i], p[i + 2]).toFixed(3);
      }
    }
  };
  for (const p of b.w) anpassen(p);
  anpassen(alt);
  const y0 = b.y0;
  b.w.push([TA[0], sued(...TA), TA[1], SW[0], sued(...SW), SW[1], SW[0], y0, SW[1], TA[0], y0, TA[1]]);          // Südwand
  b.w.push([TA[0], 29.24, TA[1], TB[0], 33.18, TB[1], TB[0], sued(...TB), TB[1], TA[0], sued(...TA), TA[1]]);  // Turm, Westseite
  // Dach über der Einbuchtung (Sven, 22.12.: „das Dach fehlt“): im LoD2 endet die Dachfläche an der roten Rückwand,
  // von oben sah man in den Schlitz. Zwei Flächen nördlich und südlich vom First bis vorn an die Giebelwand.
  const ed = einbuchtungDach20();
  b.r.push(ed.nord.flat(), ed.sued.flat());

  // Einbaubalkone links und rechts neben der Einbuchtung (Sven, 20.12.): über dem DG-Boden ist das Giebeldreieck offen,
  // an der Schräge bleibt nur das Dach (LOGGIA20.decke dick), zur Einbuchtung hin die Wand (LOGGIA20.wand dick). Boden,
  // Decke, Rückwand, Seitenwand und Geländer baut much-schulstrasse.js. A = Ecke an der Einbuchtung, E = Ende der Wand.
  const loggiaSchnitt = (A, E, dach, gehoert) => {
    const alt = b.w.filter(gehoert);
    if (!alt.length) return;
    const ref = newell(alt[0]), F = LOGGIA20.boden, D = LOGGIA20.decke, yU = b.y0;
    b.w = b.w.filter(p => !gehoert(p));
    const L = Math.hypot(E[0] - A[0], E[1] - A[1]), P = (m) => [A[0] + (E[0] - A[0]) * m, A[1] + (E[1] - A[1]) * m];
    const aufWand = (f) => {                                    // Punkt auf A → E, an dem f (fällt nach E) die Höhe F hat
      let lo = 0, hi = 1;
      for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (f(...P(m)) > F) lo = m; else hi = m; }
      return P(lo);
    };
    const X = aufWand(dach), Xd = aufWand((x, z) => dach(x, z) - D), A2 = P(LOGGIA20.wand / L);
    const pt = (q, y) => [q[0], y, q[1]];
    const ausrichten = (pts) => {                                // gleiche Wicklung wie die alte Wand (nach außen)
      const nn = newell(pts.flat());
      return (nn[0] * ref[0] + nn[2] * ref[2] < 0 ? pts.slice().reverse() : pts).flat();
    };
    b.w.push(
      ausrichten([pt(A, F), pt(X, F), pt(E, dach(...E)), pt(E, yU), pt(A, yU)]),                         // unter dem Balkon
      ausrichten([pt(A, dach(...A)), pt(X, F), pt(Xd, F), pt(A2, dach(...A2) - D), pt(A2, F), pt(A, F)])); // Wand und Dachkante
  };
  loggiaSchnitt([-185.49, 131.76], [-186.82, 137.69], sued, p => p.length === 12 && hat(p, -185.49, 131.76) && hat(p, -186.82, 137.69));
  loggiaSchnitt([-184.63, 127.94], [-182.88, 120.04], nord, p => hat(p, -183.32, 122.04) && (hat(p, -184.63, 127.94) || hat(p, -182.88, 120.04)));

  // Kastengauben: Front senkrecht, Flanken als Dreiecke, Dach nach hinten steigend (steig = Anstieg je Meter, sonst
  // fast flach mit 0,1 m), bis es auf die Dachfläche trifft
  const P = (s, d) => [R0[0] + t[0] * s + n[0] * d, R0[1] + t[1] * s + n[1] * d];
  const gaube = (name, s0, s1, dV, yOben, flaeche, nach, steig = 0) => {
    const sm = (s0 + s1) / 2, dach = (d) => yOben + (steig ? steig * Math.abs(dV - d) : 0.1);
    let dH = dV;
    while (Math.abs(dH) > 0.3 && flaeche(...P(sm, dH)) < dach(dH)) dH += nach === 'N' ? 0.05 : -0.05;
    const yH = dach(dH);
    const v0 = P(s0, dV), v1 = P(s1, dV), h0 = P(s0, dH), h1 = P(s1, dH);
    const u0 = flaeche(...v0) - 0.05, u1 = flaeche(...v1) - 0.05;
    const ring = nach === 'N' ? [v0, v1, h1, h0] : [h0, h1, v1, v0];
    const w = nach === 'N'
      ? [[v0[0], yOben, v0[1], v1[0], yOben, v1[1], v1[0], u1, v1[1], v0[0], u0, v0[1]],
        [v1[0], yOben, v1[1], h1[0], yH, h1[1], v1[0], u1, v1[1]],
        [h0[0], yH, h0[1], v0[0], yOben, v0[1], v0[0], u0, v0[1]]]
      : [[v1[0], yOben, v1[1], v0[0], yOben, v0[1], v0[0], u0, v0[1], v1[0], u1, v1[1]],
        [h1[0], yH, h1[1], v1[0], yOben, v1[1], v1[0], u1, v1[1]],
        [v0[0], yOben, v0[1], h0[0], yH, h0[1], v0[0], u0, v0[1]]];
    buildings.push({
      id: b.id + '_gaube_' + name, fn: '51009_1610', rt: 1000, y0: Math.min(u0, u1), y1: yH,
      g: [ring.flat()], w,
      r: [[v0[0], yOben, v0[1], v1[0], yOben, v1[1], h1[0], yH, h1[1], h0[0], yH, h0[1]]],
    });
  };
  gaube('n', 2.75, 5.65, -7.2, 31.15, nord, 'N', 0.22);       // Norden: Dach bis kurz unter den First (Svens Zeichnung)
  // Süden: zwei gleich große Gauben von nahe der Westwand bis an den Turm, Front 0,5 m hinter der Traufwand, Dach bis
  // gut 1 m unter den First (Svens Luftbild und die hellen Stellen im Dachfoto; LoD2 sieht hier fast alles als Gaube)
  gaube('s1', 2.35, 5.6, 8.8, 30.5, sued, 'S', 0.22);          // 0,7 m Abstand dazwischen, Front 2,1 m hoch (Sven)
  gaube('s2', 6.3, 9.55, 8.8, 30.5, sued, 'S', 0.22);
}

/**
 * Schulstraße 16a (DENW46AL1000Uqo4): das Dach steht vor (Svens Foto 22.12.). Die vier Dachdreiecke aus dem LoD2
 * werden in ihrer Ebene nach außen verlängert (Punkte aus dach16aPunkte, much-schulstrasse.js); Ortgangbretter und
 * die Untersicht baut buildSchulstrasse.
 */
function fixDach16a(buildings) {
  const b = buildings.find(x => x.id === 'DENW46AL1000Uqo4');
  if (!b || b._dach16a) return;
  b._dach16a = true;
  const paare = dach16aPunkte();
  for (const p of b.r) {
    for (let i = 0; i < p.length; i += 3) {
      const q = paare.find(([alt]) => Math.abs(alt[0] - p[i]) < 0.03 && Math.abs(alt[1] - p[i + 1]) < 0.03 && Math.abs(alt[2] - p[i + 2]) < 0.03);
      if (q) { p[i] = q[1][0]; p[i + 1] = q[1][1]; p[i + 2] = q[1][2]; }
    }
  }
}

/**
 * Vordach der Pausenhalle an der Gesamtschule (DENW46AL20000mF8, „Überdachung“, Svens Fotos 21./22.12.): im LoD2 ein
 * geschlossener Block bis zum Boden. Hier bleiben das Dach und vier helle Stützen an der Vorderkante (wie beim
 * Carport); die breite dunkle Blende und die Untersicht baut much-schulhof.js (VORDACH_SCHULE).
 */
function fixSchulVordach(buildings) {
  const b = buildings.find(x => x.id === 'DENW46AL20000mF8');
  if (!b || b._offen) return;
  b._offen = true;
  const [W, O] = VORDACH_SCHULE.vorn, l = Math.hypot(O[0] - W[0], O[1] - W[1]);
  const tx = (O[0] - W[0]) / l, tz = (O[1] - W[1]) / l, ix = -tz, iz = tx, h = 0.225;   // nach Osten, nach innen
  const yTop = VORDACH_SCHULE.dach - 0.3;
  b.g = []; b.w = [];
  for (const s of VORDACH_SCHULE.stuetzen) {
    const mx = W[0] + tx * s + ix * 0.3, mz = W[1] + tz * s + iz * 0.3;
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => [mx + tx * a * h + ix * e * h, mz + tz * a * h + iz * e * h]);
    b.g.push(q.flat());
    for (let k = 0; k < 4; k++) b.w.push(quadWall(q[k], q[(k + 1) % 4], b.y0, yTop));
  }
  b.ton = '#d3d3cf';          // helle Betonstützen (muchTint)
}

/** Carport neben Schulstraße 20 (DENW46AL1000UrHX): offen, nur Holzpfosten unter dem Walmdach (Svens Bild von Nr. 22). */
function fixCarport20(buildings) {
  const b = buildings.find(x => x.id === 'DENW46AL1000UrHX');
  if (!b || b._carport) return;
  b._carport = true;
  const g = b.g[0], c = [0, 2, 4, 6].map(i => [g[i], g[i + 1]]);
  const cx = c.reduce((s, p) => s + p[0], 0) / 4, cz = c.reduce((s, p) => s + p[1], 0) / 4;
  const einheit = (a, e) => { const l = Math.hypot(e[0] - a[0], e[1] - a[1]); return [(e[0] - a[0]) / l, (e[1] - a[1]) / l]; };
  const [tx, tz] = einheit(c[0], c[1]), [sx, sz] = einheit(c[1], c[2]);     // entlang der Vorderkante, nach hinten
  const stellen = [];
  for (let i = 0; i < 4; i++) {
    const a = c[i], e = c[(i + 1) % 4];
    stellen.push(a);
    if (Math.hypot(e[0] - a[0], e[1] - a[1]) > 6) stellen.push([(a[0] + e[0]) / 2, (a[1] + e[1]) / 2]);   // Doppelcarport: Mittelpfosten
  }
  const yTop = Math.min(...b.r.flatMap(p => p.filter((_, i) => i % 3 === 1))) - 0.02, h = 0.08;
  b.g = []; b.w = [];
  for (const [px, pz] of stellen) {
    const [ix, iz] = einheit([px, pz], [cx, cz]), mx = px + ix * 0.25, mz = pz + iz * 0.25;
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => [mx + tx * a * h + sx * e * h, mz + tz * a * h + sz * e * h]);
    b.g.push(q.flat());
    for (let k = 0; k < 4; k++) b.w.push(quadWall(q[k], q[(k + 1) % 4], b.y0, yTop));
  }
  b.fn = '51009_1610';        // kein Wohnhaus: glatte Pfosten ohne Fenster (styleFor → plain)
  b.ton = '#4a3528';          // dunkles Holz (muchTint)
}

/**
 * Laden der Aral-Tankstelle (Marienfelder Str. 2): fehlt in LoD2, Umriss aus OpenStreetMap (much-tankstelle.js).
 * Wände bis zur Traufe (zwei Geschosse, weiß); die Satteldächer darauf baut much-tankstelle.js.
 */
function addMuchTankstellenLaden(buildings, H) {
  if (buildings.some(b => b.id === 'osm_aral_laden')) return;
  const g = ARAL.laden;
  const { y0, y1 } = aralLadenHoehen(H);                 // Satteldächer setzt much-tankstelle.js darauf
  buildings.push({
    id: 'osm_aral_laden', fn: '31001_2000', rt: 1000, y0, y1,
    addr: 'Marienfelder Straße 2', street: 'Marienfelder Straße', nr: '2',
    g: [g.flat()],
    w: g.map((a, i) => quadWall(a, g[(i + 1) % g.length], y0, y1)),
    r: [g.flatMap(([x, z]) => [x, y1, z])],
  });
}

/** 3D-Quader entlang Einheitsrichtung (tx, tz) in einen TBuf legen. */
function addOriBox(buf, cx, cy, cz, len, h, thick, tx, tz, col) {
  const nx = -tz, nz = tx, hl = len / 2, hh = h / 2, hw = thick / 2, u0 = [0, 0];
  const pt = (sL, sH, sW) => [cx + tx * sL * hl + nx * sW * hw, cy + sH * hh, cz + tz * sL * hl + nz * sW * hw];
  const p = [pt(-1, -1, -1), pt(1, -1, -1), pt(1, -1, 1), pt(-1, -1, 1)];
  const q = [pt(-1, 1, -1), pt(1, 1, -1), pt(1, 1, 1), pt(-1, 1, 1)];
  const quad = (a, b, c, d, nrm) => {
    buf.tri(a, b, c, u0, u0, u0, col, nrm);
    buf.tri(a, c, d, u0, u0, u0, col, nrm);
  };
  quad(q[0], q[1], q[2], q[3], [0, 1, 0]);
  quad(p[0], p[3], p[2], p[1], [0, -1, 0]);
  quad(p[0], p[1], q[1], q[0], [-nx, 0, -nz]);
  quad(p[2], p[3], q[3], q[2], [nx, 0, nz]);
  quad(p[3], p[0], q[0], q[3], [-tx, 0, -tz]);
  quad(p[1], p[2], q[2], q[1], [tx, 0, tz]);
}

/** Offene Garage unterm Überhang (Hauptstr. 30). Die Dachterrasse von Nr. 28 baut much-haus28.js. */
function buildMuchCustomStructures(H) {
  const buf = new TBuf(false);
  // Offene 5er-Garage / Parkbucht unterm Überhang (Hauptstraße 30): Decke & Seitenwände (ohne Pfeiler)
  const gbA = [227.28, -18.37], gbB = [240.16, -20.30];
  const gdx = gbB[0] - gbA[0], gdz = gbB[1] - gbA[1], gL = Math.hypot(gdx, gdz);
  const gtx = gdx / gL, gtz = gdz / gL, gnx = -gtz, gnz = gtx;
  const gDepth = 4.44, gY = -4.20;
  const bayWall = new THREE.Color('#eae8e2'), bayCeil = new THREE.Color('#dbd8d0');
  const gmx = (gbA[0] + gbB[0]) / 2 - gtx * 0.2, gmz = (gbA[1] + gbB[1]) / 2 - gtz * 0.2;
  addOriBox(buf, gmx + gnx * (gDepth / 2), gY + 0.05, gmz + gnz * (gDepth / 2), gL - 0.1, 0.14, gDepth + 0.05, gtx, gtz, bayCeil);
  // links 0,9 m dick: bis dahin steigt das Gelände vom Stellplatz zum Hang an (1-m-Raster), dünner ragte in der Ecke Erde heraus
  addOriBox(buf, gbA[0] + gnx * (gDepth / 2) + gtx * 0.32, -5.85, gbA[1] + gnz * (gDepth / 2) + gtz * 0.32, 0.9, 3.4, gDepth, gtx, gtz, bayWall);
  addOriBox(buf, gbB[0] + gnx * (gDepth / 2) - gtx * 0.42, -5.85, gbB[1] + gnz * (gDepth / 2) - gtz * 0.42, 0.24, 3.4, gDepth, gtx, gtz, bayWall);

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const m = buf.mesh(mat);
  if (!m) { mat.dispose(); return null; }
  m.name = 'muchCustom';
  m.userData.dispose = () => { m.geometry.dispose(); mat.dispose(); };
  return m;
}

function streetLevel(F, H, y0) {
  const hs = [], a = F.u0 + 0.4, b = Math.max(a, F.u1 - 0.4), d = F.off + 0.8;
  for (let i = 0; i < 9; i++) { const u = a + (b - a) * i / 8; hs.push(H(F.rx * u + F.nx * d, F.rz * u + F.nz * d)); }
  hs.sort((p, q) => p - q);
  const base = Math.max(y0, hs[3]);
  return { base, bottom: Math.min(base, Math.max(y0, hs[0] - 0.25)) };
}

/**
 * Rechtecke der heutigen Fronten im gespeicherten Bild, auch wenn dort noch weitere stehen (REWE/ALDI hat seit dem Umbau keine
 * gemalte Front mehr). teile = Schlüsselstücke der Fronten, fotos = ihre Fotogrößen. null = passt nicht, dann wird frisch gemalt.
 */
function ausVorrat(v, teile, fotos, stand) {
  if (!v?.schluessel || !stand) return null;
  const [k, s, f] = v.schluessel.split('#');
  const alt = k.split('|'), altFoto = (f || '').split(',');
  if (s !== stand || alt.length !== v.rects?.length || altFoto.length !== alt.length) return null;
  let m = 0;                                          // gleiche Reihenfolge, einzelne dürfen fehlen
  const rects = teile.map((t, i) => {
    while (m < alt.length && (alt[m] !== t || altFoto[m] !== fotos[i])) m++;
    return v.rects[m++];
  });
  return rects.every(Boolean) ? rects : null;
}

/** Alle Ladenfronten (Much) als ein Mesh, Bilder in einem Atlas → ein Draw-Call. Atlas und Material bleiben im Cache. */
function shopFrontMesh(D, fronts, gebacken = null) {
  const list = fronts.filter(f => f.top >= (f.minTop ?? 2.6) && f.width >= 2);   // minTop: niedrige Fronten (Gauben)
  if (!list.length) return null;
  // Wandumriss je Front in Bildkoordinaten (x ab linkem Rand, h über Straßenniveau) – fürs Zeichnen des Giebels
  for (const f of list) f.outline = f.full ? f.front.polys.map(q => q.map((v, i) => (i % 2 ? v - f.base : v - f.front.u0))) : null;
  const teile = list.map(f => `${f.shop.name}:${f.width.toFixed(2)}:${f.top.toFixed(2)}:${f.plinth.toFixed(2)}${f.full ? ':G' + f.eave.toFixed(2) : ''}${f.photo ? ':P' + f.photo : ''}`);
  const key = teile.join('|');
  if (D.shopAtlas?.key !== key) {
    D.shopAtlas?.tex.dispose();
    // Das Malen aller Fronten dauert beim Start Sekunden. Passt das gespeicherte Bild (gleiche Fronten, gleicher
    // Zeichen-Code, gleiche Fotos), wird es genommen; sonst wie früher frisch gemalt.
    const fotos = list.map(f => (f.photo ? fotoMass(f.photo) : ''));
    const schluessel = gebacken?.stand ? `${key}#${gebacken.stand}#${fotos.join(',')}` : '';
    const v = gebacken?.vorrat;
    let tex, rects = ausVorrat(v, teile, fotos, gebacken?.stand);
    if (rects) tex = v.tex;
    else {
      v?.tex.image?.close?.();                     // passt nicht: entpacktes Bild gleich freigeben
      const atlas = drawShopAtlas(list);
      tex = new THREE.CanvasTexture(atlas.canvas);
      rects = atlas.rects;
      if (BACKEN) gebackenAblegen(atlas, schluessel);
      else if (v && LOKAL) console.info('Ladenfronten: das gespeicherte Bild passt nicht mehr zum Code, sie werden frisch gemalt. Neu backen: tools/ladenfronten_backen.mjs');
    }
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    D.shopAtlas = { key, tex, rects };
    D.mat.shopFront ||= new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    D.mat.shopFront.map = tex; D.mat.shopFront.needsUpdate = true;
  }
  const { rects } = D.shopAtlas;
  const pos = [], nor = [], uv = [], idx = [];
  const quad = (P4, n, T4) => {                      // drei oder vier Ecken der Reihe nach; Wicklung passend zur Normale
    const [a, b, c] = P4;
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = c[0] - b[0], e2y = c[1] - b[1], e2z = c[2] - b[2];
    const front = (e1y * e2z - e1z * e2y) * n[0] + (e1z * e2x - e1x * e2z) * n[1] + (e1x * e2y - e1y * e2x) * n[2] >= 0;
    const k = pos.length / 3;
    for (let j = 0; j < P4.length; j++) { pos.push(...P4[j]); nor.push(...n); uv.push(...T4[j]); }
    if (P4.length === 3) idx.push(...(front ? [k, k + 1, k + 2] : [k, k + 2, k + 1]));
    else idx.push(...(front ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
  };
  list.forEach((f, i) => {
    const F = f.front, R = rects[i], y0 = f.base - f.plinth, y1 = f.base + f.top;
    const at = (u, o, y) => [F.rx * u + F.nx * o, y, F.rz * u + F.nz * o];
    const e = F.off + 0.04;                          // eine Ebene vor dem vordersten Wandstück
    if (f.full) {                                    // ganze Wand: die Wandflächen selbst (auch Giebel) mit dem Bild belegen
      const tu = (u) => R.u0 + Math.min(1, Math.max(0, (u - F.u0) / (F.u1 - F.u0))) * (R.u1 - R.u0);
      const tv = (y) => R.vBot + Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) * (R.vTop - R.vBot);
      for (const q of F.polys) {
        const c = clipBelow(q, y0), pts = [];
        for (let j = 0; j < c.length; j += 2) {
          const last = pts[pts.length - 1];
          if (!last || Math.abs(last.x - c[j]) > 1e-3 || Math.abs(last.y - c[j + 1]) > 1e-3) pts.push(new THREE.Vector2(c[j], c[j + 1]));
        }
        if (pts.length < 3) continue;
        for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) {
          const v = t.map(k => pts[k]);
          quad(v.map(p => at(p.x, e, p.y)), [F.nx, 0, F.nz], v.map(p => [tu(p.x), tv(p.y)]));
        }
      }
      return;
    }
    quad([at(F.u0, e, y0), at(F.u1, e, y0), at(F.u1, e, y1), at(F.u0, e, y1)], [F.nx, 0, F.nz],
      [[R.u0, R.vBot], [R.u1, R.vBot], [R.u1, R.vTop], [R.u0, R.vTop]]);
    // Steht die Front vor einem zurückgesetzten Endstück, schließt ein Seitenteil die Lücke (Randfarbe des Bildes)
    const ends = [[F.u0, F.parts[0].off, -1, R.u0 + 0.0002], [F.u1, F.parts[F.parts.length - 1].off, 1, R.u1 - 0.0002]];
    for (const [u, back, s, tu] of ends) {
      if (e - back < 0.08) continue;
      quad([at(u, back, y0), at(u, e, y0), at(u, e, y1), at(u, back, y1)], [s * F.rx, 0, s * F.rz],
        [[tu, R.vBot], [tu, R.vBot], [tu, R.vTop], [tu, R.vTop]]);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, D.mat.shopFront);
  m.name = 'shopFronts';
  m.receiveShadow = true;
  m.userData.shops = list.map(f => ({ name: f.shop.name, width: +f.width.toFixed(2), top: +f.top.toFixed(2), plinth: +f.plinth.toFixed(2),
    base: +f.base.toFixed(2), eave: +f.eave.toFixed(2), full: f.full, photo: f.photo,
    outline: f.outline && f.outline.map(q => q.map(v => +v.toFixed(2))), center: [+(f.front.rx * (f.front.u0 + f.front.u1) / 2 + f.front.nx * f.front.off).toFixed(1),
      +(f.front.rz * (f.front.u0 + f.front.u1) / 2 + f.front.nz * f.front.off).toFixed(1)], normal: [+f.front.nx.toFixed(2), +f.front.nz.toFixed(2)] }));
  m.userData.skipped = fronts.filter(f => !list.includes(f)).map(f => `${f.shop.name} (Höhe ${f.top.toFixed(2)} m)`);
  return m;
}

/**
 * Gespeichertes Bild aller Ladenfronten (tools/ladenfronten_backen.mjs) samt Stand der Zeichen-Quellen:
 * { vorrat: { schluessel, rects, bild } | null, stand }. Ob es passt, entscheidet shopFrontMesh.
 */
async function ladeGebackeneFronten(dir, name) {
  if (!name) return { vorrat: null, stand: '' };
  const stand = ladenfrontenStand().catch(() => '');
  let vorrat = null;
  if (!BACKEN) try {                                // beim Backen immer frisch malen
    const info = await fetch(dir + name + '.json').then((r) => (r.ok ? r.json() : null));
    if (info) vorrat = { schluessel: info.schluessel, rects: info.rects, tex: (await bildTextur(dir + info.bild)).tex };
  } catch { vorrat = null; }
  return { vorrat, stand: await stand };
}

/** ?backen=1: frisch gemaltes Atlasbild im DOM ablegen (das Werkzeug liest es dort und speichert es). */
function gebackenAblegen({ canvas, rects }, schluessel) {
  const el = document.createElement('script');
  el.type = 'application/json';
  el.id = 'ladenfronten-back';
  el.textContent = JSON.stringify({ schluessel, rects, breite: canvas.width, hoehe: canvas.height, daten: canvas.toDataURL('image/webp', 0.9) });
  document.body.appendChild(el);
}

/**
 * Knicke einer Straßenlinie [x, z, …] werden Bögen, höchstens 0,5 m neben dem Knick. Dieselbe Rechnung steht in
 * tools/buergersteige_finden.py (glaetten), damit Asphalt und Bürgersteige aneinander passen.
 */
export function glaetten(p) {
  if (p.length < 6) return p;
  const aus = [p[0], p[1]];
  for (let i = 2; i + 3 < p.length; i += 2) {
    const bx = p[i], bz = p[i + 1];
    let ux = bx - p[i - 2], uz = bz - p[i - 1], vx = p[i + 2] - bx, vz = p[i + 3] - bz;
    const l1 = Math.hypot(ux, uz), l2 = Math.hypot(vx, vz);
    if (l1 < 0.05 || l2 < 0.05) continue;
    ux /= l1; uz /= l1; vx /= l2; vz /= l2;
    const w = Math.acos(Math.max(-1, Math.min(1, ux * vx + uz * vz)));
    if (w < 0.05 || w > 1.3) { aus.push(bx, bz); continue; }
    const d = Math.min(l1 * 0.45, l2 * 0.45, 12, 1 / Math.sin(w / 2)), n = Math.max(2, Math.ceil(w / 0.12));
    for (let k = 0; k <= n; k++) {
      const s = k / n, a = (1 - s) * (1 - s), b = 2 * s * (1 - s), c = s * s;
      aus.push((bx - ux * d) * a + bx * b + (bx + vx * d) * c, (bz - uz * d) * a + bz * b + (bz + vz * d) * c);
    }
  }
  aus.push(p[p.length - 2], p[p.length - 1]);
  return aus;
}

/** Fahrbahn, die unterwegs breiter oder schmaler wird: v = [m ab Anfang, Breite, m, Breite, …] (buergersteige.json, verlauf). l.linie bekommt
 *  dort Punkte, l.halb = halbe Breite an jedem Punkt. Dieselbe Rechnung steht in tools/buergersteige_finden.py (verlauf). */
function breiten(l, v) {
  const p = l.linie.slice(), s = [0];
  for (let i = 2; i < p.length; i += 2) s.push(s[s.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  for (let k = 0; k < v.length; k += 2) {
    if (s.some((q) => Math.abs(q - v[k]) < 0.05)) continue;
    const i = s.findIndex((q) => q > v[k]); if (i < 1) continue;
    const f = (v[k] - s[i - 1]) / (s[i] - s[i - 1]);
    p.splice(i * 2, 0, p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * f, p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * f); s.splice(i, 0, v[k]);
  }
  const breite = (q) => { let k = 0; while (k + 4 < v.length && v[k + 2] < q) k += 2; return v[k + 1] + (v[k + 3] - v[k + 1]) * Math.max(0, Math.min(1, (q - v[k]) / (v[k + 2] - v[k]))); };
  l.linie = p; l.halb = s.map((q) => breite(q) / 2);
}

/** Kreisverkehre aus den Straßenlinien: Bögen mit kreisel=true, die sich berühren, bilden einen Kreisel.
 *  Ergebnis: Mitte x/z und Radius der Mittelinsel (Fahrbahnmitte minus halbe Breite). */
export function kreiselInseln(roadLines) {
  const arcs = roadLines.filter(l => l.kreisel);
  const grp = arcs.map((_, i) => i), find = (i) => (grp[i] === i ? i : (grp[i] = find(grp[i])));
  const ends = (l) => [[l.pts[0], l.pts[1]], [l.pts[l.pts.length - 2], l.pts[l.pts.length - 1]]];
  for (let i = 0; i < arcs.length; i++) for (let j = i + 1; j < arcs.length; j++) {
    if (ends(arcs[i]).some(a => ends(arcs[j]).some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2))) grp[find(i)] = find(j);
  }
  const by = new Map();
  arcs.forEach((l, i) => { const g = find(i); if (!by.has(g)) by.set(g, []); by.get(g).push(l); });
  const out = [];
  for (const ls of by.values()) {
    const pts = []; let w = 0;
    for (const l of ls) { for (let i = 0; i < l.pts.length; i += 2) pts.push([l.pts[i], l.pts[i + 1]]); w = Math.max(w, l.width); }
    if (pts.length < 6) continue;
    const x = pts.reduce((a, p) => a + p[0], 0) / pts.length, z = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const rm = pts.reduce((a, p) => a + Math.hypot(p[0] - x, p[1] - z), 0) / pts.length;
    const r = rm - w / 2 - 0.3;
    if (r > 1.5 && rm < 60) out.push({ x, z, r });
  }
  return out;
}

// ---------- Stützmauern (Sven, 18.12.2026): OSM barrier=retaining_wall wird eine Steinmauer. Dahinter wird das Gelände
// bis an die Mauer auf die obere Höhe aufgefüllt (statt Hang), davor auf die untere Höhe gesetzt. Kirchplatz Much:
// am Westende ein 2 m breiter Weg von der Hauptstraße hinauf, links und rechts 1,5 m hohe Mauern (Planskizze „6“). ----------
const KIRCHPLATZ_MAUER = 1230585772;          // OSM-Weg der Stützmauer um den Kirchplatz St. Martinus
const MAUER_VORN = -1.3, MAUER_HINTEN = 0.2;  // Mauerkörper quer zur Linie (m, + = obere Seite)
let mauerTex = null;
function mauerTextur() {
  if (mauerTex) return mauerTex;
  // Flache, graubraune Bruchsteine in dünnen Lagen, dunkle Fugen, hier und da Moos (Svens Fotos vom Kirchplatz)
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3d3a36'; g.fillRect(0, 0, 256, 256);          // Fugen
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rows = 10, rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * 50;
    while (x < 256) {
      const w = 30 + rnd() * 60, t = 92 + rnd() * 38, k = rnd() * 12;
      g.fillStyle = `rgb(${t + 6 + k | 0},${t + k * 0.7 | 0},${t - 8 | 0})`;
      const y0 = r * rh + 1.5 + rnd() * 1.5, y1 = (r + 1) * rh - 1.5 - rnd() * 1.5;
      g.beginPath();
      g.moveTo(x + 1.5 + rnd() * 2, y0); g.lineTo(x + w - 1.5 - rnd() * 2, y0 + rnd() * 1.5);
      g.lineTo(x + w - 1.5 - rnd() * 2, y1); g.lineTo(x + 1.5 + rnd() * 2, y1 - rnd() * 1.5); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x + 3, y0 + 1, w - 7, 2);   // helle Oberkante
      x += w;
    }
  }
  for (let i = 0; i < 26; i++) {                                // Moos
    const x = rnd() * 256, y = rnd() * 256, r = 4 + rnd() * 12;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(112,128,52,0.55)'); gr.addColorStop(1, 'rgba(112,128,52,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  mauerTex = new THREE.CanvasTexture(c);
  mauerTex.wrapS = mauerTex.wrapT = THREE.RepeatWrapping;
  mauerTex.colorSpace = THREE.SRGBColorSpace;
  return mauerTex;
}
/** Pflaster (Weg, Vorplatz): kleine graue Steine, 8 × 8 je Meter. */
function pflasterTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#55524d'; g.fillRect(0, 0, 128, 128);
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const t = 118 + rnd() * 30;
    g.fillStyle = `rgb(${t | 0},${t - 3 | 0},${t - 8 | 0})`;
    g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14);
  }
  const tx = new THREE.CanvasTexture(c);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}
// ---------- Kirchplatz St. Martinus nach Svens Fotos (18.12.2026): an der Hauptstraße eine niedrige Mauer, dahinter ein
// gepflasterter Weg (2 m), ein Rasenstreifen und eine zweite, höhere Mauer, darüber Rasenböschung bis zum Platz. An der Ecke
// Kirchstraße nur eine Mauer mit Rasenhügel. Am Westende ein kleiner Vorplatz und eine Treppe mit Geländer zum Kirchplatz,
// daneben drei Fahnen (gelb-weiß). Lage aus OSM (Treppe 1230585767, Wege 211253541 und 1230585768). ----------
const KP_TREPPE = { unten: [359.3, -38.9], oben: [360.6, -36.0], breit: 4.0 };
const KP_VORPLATZ = [358.3, -40.6];
const KP_BANKBAEUME = [[359, -14], [360, -19], [360, -25]];
const KP_BAEUME = [...KP_BANKBAEUME, [368, -8], [379, -6], [383, -3]];   // stehen auf dem gepflasterten Platz und bleiben dort
// Bäume aus den Höhendaten, die in Much nicht dort stehen (Sven): Einfahrt Schulstraße 16 direkt hinter dem Tor
const MUCH_OHNE_BAUM = [[-148.0, 120.0],    // Bäume auf dem Platz (meta.trees) mit runder Bank
  [10.0, -60.0], [13.0, -68.0],             // Bushaltestelle Rathaus: dort stehen nur zwei Platanen (Svens Bild), das waren Kronenspitzen
  [191.0, -14.0]];                          // Parkplatz neben dem Hazal: dort steht ein Holzdach, kein Baum
// Eiscafé Il Paradiso: Kirchplatz 5, Nordseite zum Platz (z ≈ 4,2)
const KP_EISDIELE = { x: 369.0, z: 2.6, schirme: [[-3.2, -2.0], [3.2, -2.4]] };   // vor dem Eiscafé Il Paradiso (Kirchplatz 5), Sven 18.12.
function kirchplatzBauen(D, S, hq, teile) {
  const T = D.meta.terrain, { nx, nz, scale: sc, hmin } = T, WX = -T.x0, WZ = -T.z0, q = D.q;      // Gitterpunkt = Ort + WX, WZ
  const setz = (ix, iz, h, art) => {
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return;
    const i = iz * nx + ix, v = Math.max(0, Math.min(65535, Math.round((h - hmin) / sc)));
    if (art === 'max' ? q[i] < v : art === 'min' ? q[i] > v : true) q[i] = v;
  };
  // Rasenböschung hinter einer Mauer: von der Mauerkrone bis zur Platzhöhe (10 m hinter der Linie)
  const kpHang = (a, o) => (a.hs ? a.U + (a.top - a.U) * Math.min(1, Math.max(0, o - 3.6) / 6.4)
    : a.W + (a.top - a.W) * Math.min(1, Math.max(0, o) / 10));
  // Abschnitt an der Hauptstraße: ab der Ecke, wo die Linie nach Westen läuft
  let i0 = S.findIndex((a) => a.ux < -0.7);
  if (i0 < 0) i0 = S.length;
  const s0 = i0 < S.length ? S[i0].s : 0;
  for (let i = 0; i < S.length; i++) {
    const a = S[i], d = a.top - a.bot;
    a.hs = i >= i0;
    if (a.hs) {
      a.P = a.bot + 0.6 * Math.min(1, (a.s - s0) / 5);       // Weg: 60 cm über dem Gehweg, am Anfang ebenerdig
      a.U = Math.min(a.top, a.P + 1.3);                        // obere Mauer
      a.lowTop = a.P + 0.45;
    } else a.W = a.bot + Math.min(d, 1.1);
  }
  // Rollstuhlrampe (Svens eingezeichnetes Luftbild 18.12.): hinter dem Fußweg an der Straße, von ihm durch ein Geländer
  // getrennt. Unterer Lauf vom Westende (Fußweg-Höhe) nach Osten hoch, Wendepodest, oberer Lauf zurück nach Westen auf
  // Platzhöhe; zwischen den Läufen ein Blumenbeet. Geländer: unten, quer am Ostende, oben im östlichen Teil.
  const sEnde = S[S.length - 1].s - s0, sA = sEnde - 15, LND = 2.6;   // LND: Länge des Wendepodests
  const AUF = 2.5, OBEN = 8;                                   // Einstieg unten (m vor dem Westende), Mauer/Geländer oben bis sA+OBEN
  const RW = { u0: 3.0, u1: 4.6, b0: 4.6, b1: 6.1, o0: 6.1, o1: 7.7, w1: 8.0 };   // Abstände von der Straßenmauer
  const Hziel = hq(KP_TREPPE.oben[0], KP_TREPPE.oben[1]);
  const Pend = S[S.length - 1].P, PA = (S.find((a) => a.hs && a.s - s0 >= sA) || S[S.length - 1]).P;
  const M = Math.max((Pend + Hziel) / 2, PA + 0.15);
  const KANTE = M + 0.08;                                      // Mauer Fußweg|Rampe: oben waagrecht (Svens Foto)
  for (const a of S) {
    if (!a.hs) continue;
    const r = a.s - s0;
    a.rOk = r >= sA;
    if (!a.rOk) continue;
    a.lnd = r < sA + LND;
    const f = Math.max(0, Math.min(1, (r - sA - LND) / (sEnde - sA - LND)));
    a.RL = M + (a.P - M) * f;                                    // unterer Lauf: am Westende auf Fußweg-Höhe
    a.RU = M + (Hziel - M) * f;                                  // oberer Lauf: am Westende auf Platzhöhe
  }
  const kap = (a, b, o0, o1, ha, hb) => teile.push({         // Abdeckplatte, steht etwas über
    c: [[a.x + a.nx * o0, a.z + a.nz * o0], [b.x + b.nx * o0, b.z + b.nz * o0], [b.x + b.nx * o1, b.z + b.nz * o1], [a.x + a.nx * o1, a.z + a.nz * o1]],
    lo: [ha - 0.09, hb - 0.09, hb - 0.09, ha - 0.09], hi: [ha + 0.05, hb + 0.05, hb + 0.05, ha + 0.05], kappe: true,
  });
  const stueck = (a, b, o0, o1, la, lb, ha, hb) => teile.push({
    c: [[a.x + a.nx * o0, a.z + a.nz * o0], [b.x + b.nx * o0, b.z + b.nz * o0], [b.x + b.nx * o1, b.z + b.nz * o1], [a.x + a.nx * o1, a.z + a.nz * o1]],
    lo: [la, lb, lb, la], hi: [ha, hb, hb, ha],
  });
  const rasen = [];                                            // Rasenflächen über den Gitter-Rampen
  const beet = [];                                             // Blumenbeet zwischen unterem und oberem Rampenweg
  const rasenStreifen = (a, b, o0, o1, y0, y1) => rasen.push([
    [a.x + a.nx * o0, y0(a), a.z + a.nz * o0], [b.x + b.nx * o0, y0(b), b.z + b.nz * o0],
    [b.x + b.nx * o1, y1(b), b.z + b.nz * o1], [a.x + a.nx * o1, y1(a), a.z + a.nz * o1]]);
  const quadRasen = (a, b, o0, y0, o1f, y1) => rasen.push([
    [a.x + a.nx * o0, y0(a), a.z + a.nz * o0], [b.x + b.nx * o0, y0(b), b.z + b.nz * o0],
    [b.x + b.nx * o1f(b), y1(b), b.z + b.nz * o1f(b)], [a.x + a.nx * o1f(a), y1(a), a.z + a.nz * o1f(a)]]);
  const ecke4 = (a, b, oa0, ob0, oa1, ob1) => [[a.x + a.nx * oa0, a.z + a.nz * oa0], [b.x + b.nx * ob0, b.z + b.nz * ob0], [b.x + b.nx * ob1, b.z + b.nz * ob1], [a.x + a.nx * oa1, a.z + a.nz * oa1]];
  const stueckO = (a, b, oa0, ob0, oa1, ob1, la, lb, ha, hb) => teile.push({ c: ecke4(a, b, oa0, ob0, oa1, ob1), lo: [la, lb, lb, la], hi: [ha, hb, hb, ha] });
  const kapO = (a, b, oa0, ob0, oa1, ob1, ha, hb) => teile.push({ c: ecke4(a, b, oa0, ob0, oa1, ob1),
    lo: [ha - 0.09, hb - 0.09, hb - 0.09, ha - 0.09], hi: [ha + 0.05, hb + 0.05, hb + 0.05, ha + 0.05], kappe: true });
  // Gelände
  for (const a of S) {
    if (!a.wand && !a.hs) continue;
    for (let o = -3; o <= 10.5; o += 0.5) for (let t = -0.5; t <= 0.5; t += 0.5) {
      const ix = Math.round(a.x + a.nx * o + a.ux * t + WX), iz = Math.round(a.z + a.nz * o + a.uz * t + WZ);
      const on = (ix - WX - a.x) * a.nx + (iz - WZ - a.z) * a.nz;
      if (on < -3 || on > 10.5) continue;
      // Das Gitter hat 1 m Abstand: eine Stufe darin wird eine schräge Rampe. Deshalb liegen die Gitterpunkte bis
      // 0,5 m hinter einer Mauer noch auf der unteren Höhe (die Rampe steckt dann unter Pflaster und Rasenstreifen).
      if (on < 0.5) setz(ix, iz, a.bot, a.hs || a.wand ? 'set' : 'min');
      else if (a.hs && a.rOk) {
        if (on < 2.8) setz(ix, iz, a.P, 'set');
        else if (on <= RW.w1 + 0.3) continue;                    // Rampe: zweiter Durchgang unten
        else setz(ix, iz, kpHang(a, on), 'max');
      } else if (a.hs) {
        if (on < 4.0) setz(ix, iz, a.P, 'set');
        else setz(ix, iz, kpHang(a, on), on < 5 ? 'set' : 'max');
      } else setz(ix, iz, kpHang(a, on), on < 1.5 ? 'set' : 'max');
    }
  }
  // Rampe zuletzt: sonst heben die Nachbarpunkte (Rasen, Hang) Gitterpunkte darin an und das Gelände sticht durchs Pflaster
  for (const a of S) {
    if (!a.rOk) continue;
    for (let o = 2.5; o <= RW.w1 + 0.5; o += 0.5) for (let t = -0.5; t <= 0.5; t += 0.5) {
      const ix = Math.round(a.x + a.nx * o + a.ux * t + WX), iz = Math.round(a.z + a.nz * o + a.uz * t + WZ);
      const on = (ix - WX - a.x) * a.nx + (iz - WZ - a.z) * a.nz;
      if (on < 2.8 || on > RW.w1 + 0.3) continue;
      const h = a.lnd ? M : on < RW.b0 ? a.RL : on < RW.b1 ? a.RL + (a.RU - a.RL) * (on - RW.b0) / (RW.b1 - RW.b0) - 0.03 : a.RU;
      setz(ix, iz, h, 'set');
      if (on > RW.o1 && a.s - s0 >= sA + OBEN) setz(ix, iz, a.RU, 'set');
    }
  }
  // Mauern
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i], b = S[i + 1];
    if (a.hs) {
      if (b.s - s0 > 2) {                                      // die ersten 2 m bleiben offen: Eingang von der Ecke
        stueck(a, b, -0.4, 0, a.bot - 0.4, b.bot - 0.4, a.lowTop, b.lowTop);
        kap(a, b, -0.5, 0.1, a.lowTop, b.lowTop);
      }
      if (a.rOk && b.rOk) {
        const yl = (c) => (c.lnd ? M : c.RL), yu = (c) => (c.lnd ? M : c.RU);
        if (b.s - s0 < sEnde - AUF) {                            // Kante Fußweg | unterer Lauf; am Westende offen (Einstieg)
          stueck(a, b, 2.8, RW.u0, a.P - 0.3, b.P - 0.3, KANTE, KANTE);
          kap(a, b, 2.76, RW.u0 + 0.04, KANTE, KANTE);
        }
        if (!a.lnd && !b.lnd) {                                  // Blumenbeet: schräger Hang aus Erde mit Blumen, ohne Einfassung
          beet.push([[a.x + a.nx * RW.b0, a.RL + 0.05, a.z + a.nz * RW.b0], [b.x + b.nx * RW.b0, b.RL + 0.05, b.z + b.nz * RW.b0],
            [b.x + b.nx * RW.b1, b.RU + 0.05, b.z + b.nz * RW.b1], [a.x + a.nx * RW.b1, a.RU + 0.05, a.z + a.nz * RW.b1]]);
        }
        const ha = Math.max(yu(a) + 0.1, kpHang(a, RW.w1 + 0.1)), hb = Math.max(yu(b) + 0.1, kpHang(b, RW.w1 + 0.1));
        if (a.s - s0 < sA + OBEN) {                              // Mauer hinter dem oberen Lauf; weiter westlich offen zum Platz
          stueck(a, b, RW.o1, RW.w1, yu(a) - 0.3, yu(b) - 0.3, ha, hb);
          kap(a, b, RW.o1 - 0.05, RW.w1 + 0.05, ha, hb);
        }
      } else if (a.U - a.P > 0.4 || b.U - b.P > 0.4) {
        const ua = Math.max(a.U, a.P + 0.4), ub = Math.max(b.U, b.P + 0.4);
        stueck(a, b, 2.8, 3.6, a.P - 0.3, b.P - 0.3, ua, ub);
        kap(a, b, 2.72, 3.68, ua, ub);
        // Rasen über die ganze Böschung bis hoch zum Platz (Svens Luftbild), in Streifen knapp über dem Gelände
        const st = [3.6, 5.2, 6.8, 8.4, 10.0], yR = (o) => (c) => (o === 3.6 ? Math.max(c.U, c.P + 0.4) : kpHang(c, o) + 0.04);
        for (let k = 0; k + 1 < st.length; k++) rasenStreifen(a, b, st[k], st[k + 1], yR(st[k]), yR(st[k + 1]));
      }
    } else if (a.wand || b.wand) {
      const wb = b.W ?? a.W;                                   // an der Ecke zur Hauptstraße hat b keine eigene Mauerhöhe (W)
      stueck(a, b, -0.4, 0, a.bot - 0.4, b.bot - 0.4, a.W, wb);
      kap(a, b, -0.5, 0.1, a.W, wb);
      rasenStreifen(a, b, 0.1, 2.0, (c) => c.W ?? c.bot, (c) => kpHang(c, 2.0));
    }
  }
  const rs = S.filter((a) => a.rOk), a0 = rs[0];
  const yUnten = () => KANTE;                                                            // Oberkante Mauer Fußweg|Rampe
  const yHinten = (a) => Math.max((a.lnd ? M : a.RU) + 0.1, kpHang(a, RW.w1 + 0.1));      // Oberkante Mauer hinten
  if (a0) {                                                    // Querwand am Ostende: oben schräg von Ecke zu Ecke
    const P = (o, t) => [a0.x + a0.nx * o - a0.ux * t, a0.z + a0.nz * o - a0.uz * t];
    const h0 = yUnten(a0), h1 = yHinten(a0), N = 6;
    for (let k = 0; k < N; k++) {
      const oA = 2.8 + (RW.w1 - 2.8) * k / N, oB = 2.8 + (RW.w1 - 2.8) * (k + 1) / N;
      const hA = h0 + (h1 - h0) * k / N, hB = h0 + (h1 - h0) * (k + 1) / N;
      teile.push({ c: [P(oA, 0), P(oB, 0), P(oB, 0.3), P(oA, 0.3)], lo: Array(4).fill(M - 0.3), hi: [hA, hB, hB, hA] });
      teile.push({ c: [P(oA, -0.05), P(oB, -0.05), P(oB, 0.35), P(oA, 0.35)], lo: [hA - 0.09, hB - 0.09, hB - 0.09, hA - 0.09], hi: [hA + 0.05, hB + 0.05, hB + 0.05, hA + 0.05], kappe: true });
    }
  }
  // Vorplatz am Westende und Treppe
  const E = S[S.length - 1], F = E.P ?? E.bot;
  const [vx, vz] = KP_VORPLATZ, ex = E.x + E.nx * 1, ez = E.z + E.nz * 1;
  const zuSeg = (x, z) => {
    const dx = vx - ex, dz = vz - ez, L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ex) * dx + (z - ez) * dz) / L2));
    return Math.hypot(x - ex - dx * t, z - ez - dz * t);
  };
  for (let ix = Math.floor(vx - 6 + WX); ix <= vx + 6 + WX; ix++) for (let iz = Math.floor(vz - 6 + WZ); iz <= vz + 6 + WZ; iz++) {
    const x = ix - WX, z = iz - WZ;
    if (Math.hypot(x - vx, z - vz) < 2.8 || zuSeg(x, z) < 1.6) setz(ix, iz, F, 'set');
  }
  const [bx, bz] = KP_TREPPE.unten, [tx, tz] = KP_TREPPE.oben, len = Math.hypot(tx - bx, tz - bz);
  const dx = (tx - bx) / len, dz = (tz - bz) / len, W = KP_TREPPE.breit;
  const Hp = hq(tx + dx * 1.2, tz + dz * 1.2);
  const stufen = Math.max(3, Math.round((Hp - F) / 0.165));
  for (let ix = Math.floor(bx - 6 + WX); ix <= bx + 6 + WX; ix++) for (let iz = Math.floor(bz - 6 + WZ); iz <= bz + 6 + WZ; iz++) {
    const x = ix - WX, z = iz - WZ, t = (x - bx) * dx + (z - bz) * dz, w = Math.abs(-(x - bx) * dz + (z - bz) * dx);
    if (t < -0.4 || t > len + 0.6 || w > W / 2 + 0.6) continue;
    setz(ix, iz, F + (Hp - F) * Math.max(0, Math.min(1, t / len)), 'set');
  }
  const stufenH = (t) => F + (Hp - F) * Math.max(0, Math.min(1, t / len));
  for (const sgn of [-1, 1]) {                                 // Wangen links und rechts der Treppe
    const o0 = sgn * (W / 2), o1 = sgn * (W / 2 + 0.3), N = 6;
    for (let k = 0; k < N; k++) {
      const t0 = len * k / N, t1 = len * (k + 1) / N;
      const P = (t, o) => [bx + dx * t - dz * o, bz + dz * t + dx * o];
      teile.push({ c: [P(t0, o0), P(t1, o0), P(t1, o1), P(t0, o1)], lo: Array(4).fill(F - 0.4),
        hi: [stufenH(t0) + 0.2, stufenH(t1) + 0.2, stufenH(t1) + 0.2, stufenH(t0) + 0.2] });
    }
  }
  // Terrasse vor Haus Nr. 12 (westlich der Treppe, Svens Foto): geschwungene Steinmauer vom Fuß der Treppe bis an das
  // Haus, oben Platzhöhe mit grauen Platten und Zaun. Ein fester Block (betreten muss sie niemand).
  const bogen = [[357.3, -38.0], [356.5, -38.9], [355.4, -39.7], [354.1, -40.2], [352.8, -40.5], [351.6, -40.6], [350.2, -40.35], [348.8, -39.8], [347.4, -38.9], [346.3, -37.8], [345.55, -36.7]];
  const hinten = -34.6, terr = Hp + 0.1;
  const terrPoly = [...bogen, [345.55, hinten], [358.6, hinten], [358.6, -35.1]];
  for (let ix = Math.floor(345 + WX); ix <= 359 + WX; ix++) for (let iz = Math.floor(-41 + WZ); iz <= -34 + WZ; iz++) {
    const x = ix - WX, z = iz - WZ;
    if (z < hinten - 1 && pointInPoly(x, z, terrPoly.flat())) setz(ix, iz, F, 'min');   // Gelände bleibt unter dem Block
  }
  const terrasse = [];                                          // Oberseite: Pflaster (in kirchplatzMeshes)
  const block = (c) => {
    terrasse.push(c);
    teile.push({ c, lo: Array(4).fill(F - 0.4), hi: Array(4).fill(terr - 0.08) });
    teile.push({ c, lo: Array(4).fill(terr - 0.08), hi: Array(4).fill(terr), kappe: true });
  };
  block([[357.3, -38.0], [358.6, -35.1], [358.6, hinten], [357.3, hinten]]);
  for (let i = 0; i + 1 < bogen.length; i++) {
    const [ax, az] = bogen[i], [bx2, bz2] = bogen[i + 1];
    block([[ax, az], [ax, hinten], [bx2, hinten], [bx2, bz2]]);
  }
  // Geländer: von der Hausecke über die runde Mauer und an der Treppe hoch bis zu ihrem oberen Ende
  const linie = [...[...bogen].reverse()].concat([[358.6, -35.1], [358.6, hinten]]);
  const zaunTer = [];
  for (let i = 0; i + 1 < linie.length; i++) {
    const [ax, az] = linie[i], [cx, cz] = linie[i + 1], L = Math.hypot(cx - ax, cz - az), k = Math.max(1, Math.ceil(L / 1.2));
    for (let j = 0; j < k; j++) zaunTer.push({ x: ax + (cx - ax) * j / k, z: az + (cz - az) * j / k, y: terr });
  }
  const [lx, lz] = linie[linie.length - 1]; zaunTer.push({ x: lx, z: lz, y: terr });
  const zaeune = [zaunTer];
  // Fahnen auf dem Rasen östlich der Treppe, Geländer auf der oberen Mauer (letzte 25 m)
  const fahnen = [[376.85, -43.6], [377.4, -41.5], [377.9, -39.4]].map(([x, z]) => ({ x, z, ux: -0.89, uz: 0.45 }));      // Reihe aus zwei Fotos von Sven gepeilt
  // Geländer (grün in Svens Bild): unten zwischen Fußweg und Rampe, quer am Ostende, oben im östlichen Teil
  const zaun = rs.filter((a) => a.s - s0 <= sEnde - AUF).map((a) => ({ x: a.x + a.nx * 2.9, z: a.z + a.nz * 2.9, y: yUnten(a) + 0.05 }));
  const quer = [];
  const oH = (RW.o1 + RW.w1) / 2;
  if (a0) {                                                    // schräg von der unteren zur oberen Ecke
    const y0 = yUnten(a0) + 0.05, y1 = yHinten(a0) + 0.05, N = 6;
    for (let k = 0; k <= N; k++) {
      const o = 2.9 + (oH - 2.9) * k / N;
      quer.push({ x: a0.x + a0.nx * o - a0.ux * 0.15, z: a0.z + a0.nz * o - a0.uz * 0.15, y: y0 + (y1 - y0) * k / N });
    }
  }
  const weg = S.filter((a) => a.hs).map((a) => ({ x: a.x, z: a.z, nx: a.nx, nz: a.nz, y: a.P }));
  const pt = (a, o0, o1, y) => ({ x: a.x, z: a.z, nx: a.nx, nz: a.nz, o0, o1, y, oc: (o0 + o1) / 2 });
  const rampen = [rs.map((a) => pt(a, RW.u0, RW.u1, a.lnd ? M : a.RL)), rs.map((a) => pt(a, RW.o0, RW.o1, a.lnd ? M : a.RU)),
    rs.filter((a, i) => a.lnd || (i > 0 && rs[i - 1].lnd)).map((a) => pt(a, RW.u1 - 0.05, RW.o0 + 0.05, M))];
  const rampe = rs.map((a) => pt(a, RW.u0, RW.w1, M));
  // Geländer auf der Mauer hinter dem oberen Lauf, nur im östlichen Teil (Svens Bild)
  const platzRand = rs.filter((a) => a.s - s0 <= sA + OBEN).map((a, i) => {
    const d = i === 0 ? -0.15 : 0;                             // erster Pfosten genau an der Ecke des Quergeländers
    return { x: a.x + a.nx * oH + a.ux * d, z: a.z + a.nz * oH + a.uz * d, y: yHinten(a) + 0.05 };
  });
  // Rampengeländer als ein Zug: unten (West → Ost), quer am Ostende, hinten (Ost → West); Ecken genau aufeinander
  const unten = [...zaun].reverse();
  if (unten.length && quer.length) unten.push({ ...quer[0] });
  const rampenGel = [unten, quer, platzRand];
  D._kirchplatz = { rasen, beet, zaeune, platzRand: [], rampenGel, rampe, rampen, terrasse: { teile: terrasse, y: terr }, treppe: { bx, bz, dx, dz, len, W, F, Hp, stufen }, fahnen, weg, vorplatz: { x: vx, z: vz, r: 2.8, ex, ez, F } };
}
/** Gelände an den Stützmauern umbauen (einmal je Datensatz) und die Mauerstücke liefern: {c:[[x,z]×4], lo:[4], hi:[4]}. */
function stuetzmauernBauen(D, mauern) {
  if (D._mauerTeile) return D._mauerTeile;
  const T = D.meta.terrain, { nx, nz, scale: sc, hmin } = T, WX = -T.x0, WZ = -T.z0, q = D.q, hq = hoehenFunktion(T, q);
  const teile = [];
  for (const m of mauern) {
    // alle 1 m ein Messpunkt mit Richtung
    const S = [], p = m.pts; let sAcc = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      for (let t = 0; t < len; t += 1) S.push({ x: ax + dx * t / len, z: az + dz * t / len, ux: dx / len, uz: dz / len, s: sAcc + t });
      sAcc += len;
      if (i + 4 >= p.length - 1) S.push({ x: p[i + 2], z: p[i + 3], ux: dx / len, uz: dz / len, s: sAcc });
    }
    if (S.length < 3) continue;
    let acc = 0;
    for (const a of S) acc += hq(a.x - a.uz * 10, a.z + a.ux * 10) - hq(a.x + a.uz * 10, a.z - a.ux * 10);
    const side = acc >= 0 ? 1 : -1;                            // auf welcher Seite liegt die obere Fläche?
    for (const a of S) {
      a.nx = -a.uz * side; a.nz = a.ux * side;
      a.top0 = hq(a.x + a.nx * 10, a.z + a.nz * 10); a.bot0 = hq(a.x - a.nx * 3, a.z - a.nz * 3);
    }
    for (let i = 0; i < S.length; i++) {                       // glätten (±3 m)
      let t = 0, b = 0, k = 0;
      for (let j = Math.max(0, i - 3); j <= Math.min(S.length - 1, i + 3); j++) { t += S[j].top0; b += S[j].bot0; k++; }
      S[i].top = t / k; S[i].bot = b / k; S[i].wand = S[i].top - S[i].bot > 0.6;
    }
    if (m.id === KIRCHPLATZ_MAUER) { kirchplatzBauen(D, S, hq, teile); continue; }
    // Gelände umbauen
    const setz = (ix, iz, h, art) => {
      if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return;
      const i = iz * nx + ix, v = Math.max(0, Math.min(65535, Math.round((h - hmin) / sc)));
      if (art === 'max' ? q[i] < v : art === 'min' ? q[i] > v : true) q[i] = v;
    };
    for (const a of S) {
      if (!a.wand) continue;
      for (let o = -3; o <= 10.5; o += 0.5) for (let t = -0.5; t <= 0.5; t += 0.5) {
        const ix = Math.round(a.x + a.nx * o + a.ux * t + WX), iz = Math.round(a.z + a.nz * o + a.uz * t + WZ);
        const on = (ix - WX - a.x) * a.nx + (iz - WZ - a.z) * a.nz;     // genauer Abstand dieses Gitterpunkts
        if (on < -3 || on > 10.5) continue;
        if (on < -0.3) setz(ix, iz, a.bot, 'min');
        else setz(ix, iz, a.top, 'max');
      }
    }
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i], b = S[i + 1];
      if (!a.wand && !b.wand) continue;
      teile.push({
        c: [[a.x + a.nx * MAUER_VORN, a.z + a.nz * MAUER_VORN], [b.x + b.nx * MAUER_VORN, b.z + b.nz * MAUER_VORN],
          [b.x + b.nx * MAUER_HINTEN, b.z + b.nz * MAUER_HINTEN], [a.x + a.nx * MAUER_HINTEN, a.z + a.nz * MAUER_HINTEN]],
        lo: [a.bot - 0.4, b.bot - 0.4, b.bot - 0.4, a.bot - 0.4], hi: [a.top + 0.9, b.top + 0.9, b.top + 0.9, a.top + 0.9],
      });
    }
  }
  D._mauerTeile = teile;
  return teile;
}

/** Kein Baum auf dem Weg, dem Vorplatz oder der Treppe am Kirchplatz. */
function aufKirchweg(K, x, z) {
  if (!K) return false;
  const v = K.vorplatz, t = K.treppe;
  if (Math.hypot(x - v.x, z - v.z) < v.r + 0.8) return true;
  const ta = (x - t.bx) * t.dx + (z - t.bz) * t.dz, wa = Math.abs(-(x - t.bx) * t.dz + (z - t.bz) * t.dx);
  if (ta > -1 && ta < t.len + 1 && wa < t.W / 2 + 0.8) return true;
  for (const a of K.weg) {
    const o = (x - a.x) * a.nx + (z - a.z) * a.nz;
    if (Math.hypot(x - a.x, z - a.z) < 3.2 && o > -0.6 && o < 3.0) return true;
  }
  for (const a of K.rampe || []) {
    const o = (x - a.x) * a.nx + (z - a.z) * a.nz;
    if (Math.hypot(x - a.x - a.nx * a.oc, z - a.z - a.nz * a.oc) < 4.5 && o > a.o0 - 0.5 && o < a.o1 + 0.5) return true;
  }
  return false;
}
/** Gepflasterte Flächen am Kirchplatz als Dreiecke: [Ecken x, y, z, …], [Texturkoordinaten …]. */
function kirchplatzPflaster(K) {
  const tri = (P, U, a, b, c, ua, ub, uc) => { P.push(...a, ...b, ...c); U.push(...ua, ...ub, ...uc); };
  // Pflaster: Weg (Band 0–2 m hinter der unteren Mauer) und Vorplatz
  const pp = [], pu = [];
  for (let i = 0; i + 1 < K.weg.length; i++) {
    const a = K.weg[i], b = K.weg[i + 1], o0 = 0.02, o1 = 2.72;
    const A0 = [a.x + a.nx * o0, a.y + 0.03, a.z + a.nz * o0], A1 = [a.x + a.nx * o1, a.y + 0.03, a.z + a.nz * o1];
    const B0 = [b.x + b.nx * o0, b.y + 0.03, b.z + b.nz * o0], B1 = [b.x + b.nx * o1, b.y + 0.03, b.z + b.nz * o1];
    tri(pp, pu, A0, A1, B1, [A0[0], A0[2]], [A1[0], A1[2]], [B1[0], B1[2]]);
    tri(pp, pu, A0, B1, B0, [A0[0], A0[2]], [B1[0], B1[2]], [B0[0], B0[2]]);
  }
  for (const R of K.rampen || []) for (let i = 0; i + 1 < R.length; i++) {   // Rollstuhlrampe: zwei Läufe und Podest
    const a = R[i], b = R[i + 1];
    const P4 = [[a, a.o0], [a, a.o1], [b, b.o1], [b, b.o0]].map(([c, o]) => [c.x + c.nx * o, c.y + 0.06, c.z + c.nz * o]);
    const U4 = P4.map((p) => [p[0], p[2]]);
    tri(pp, pu, P4[0], P4[1], P4[2], U4[0], U4[1], U4[2]);
    tri(pp, pu, P4[0], P4[2], P4[3], U4[0], U4[2], U4[3]);
  }
  const v = K.vorplatz, yv = v.F + 0.03;
  for (let k = 0; k < 24; k++) {
    const a0 = k / 24 * Math.PI * 2, a1 = (k + 1) / 24 * Math.PI * 2;
    const p0 = [v.x, yv, v.z], p1 = [v.x + Math.cos(a0) * v.r, yv, v.z + Math.sin(a0) * v.r], p2 = [v.x + Math.cos(a1) * v.r, yv, v.z + Math.sin(a1) * v.r];
    tri(pp, pu, p0, p2, p1, [p0[0], p0[2]], [p2[0], p2[2]], [p1[0], p1[2]]);
  }
  {
    const dx = v.x - v.ex, dz = v.z - v.ez, L = Math.hypot(dx, dz) || 1, nx = -dz / L * 1.5, nz = dx / L * 1.5;
    const q = [[v.ex - nx, v.ez - nz], [v.x - nx, v.z - nz], [v.x + nx, v.z + nz], [v.ex + nx, v.ez + nz]].map(([x, z]) => [x, yv, z]);
    tri(pp, pu, q[0], q[2], q[1], [q[0][0], q[0][2]], [q[2][0], q[2][2]], [q[1][0], q[1][2]]);
    tri(pp, pu, q[0], q[3], q[2], [q[0][0], q[0][2]], [q[3][0], q[3][2]], [q[2][0], q[2][2]]);
  }
  for (const c of K.terrasse.teile) {                          // Terrasse vor Haus 12: Pflaster obendrauf
    const q = c.map(([x, z]) => [x, K.terrasse.y + 0.015, z]);
    tri(pp, pu, q[0], q[1], q[2], [q[0][0], q[0][2]], [q[1][0], q[1][2]], [q[2][0], q[2][2]]);
    tri(pp, pu, q[0], q[2], q[3], [q[0][0], q[0][2]], [q[2][0], q[2][2]], [q[3][0], q[3][2]]);
  }
  return [pp, pu];
}
/** Kirchplatz: Pflaster auf Weg und Vorplatz, Stufen, Geländer, Fahnen (ein Mesh je Material). */
/** Blumenbeet von oben: dunkle Erde, grüne Blätter, rote und ein paar rosa Blüten (kachelbar). */
function beetTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#4a3726'; g.fillRect(0, 0, 128, 128);
  let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const dot = (col, rad, n) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const x = r() * 128, y = r() * 128;
    for (const [ox, oy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { g.beginPath(); g.arc(x + ox, y + oy, rad * (0.7 + r() * 0.6), 0, 7); g.fill(); } } };
  dot('#2f5a24', 7, 70); dot('#3f7a2e', 5, 60); dot('#c8202a', 3.5, 90); dot('#e0404a', 2.5, 40); dot('#e889b0', 2.5, 15);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function kirchplatzMeshes(K, H, mapGroup, lb) {
  const add = (name, pos, uv, mat) => {
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name; m.receiveShadow = true; m.castShadow = name !== 'kirchPflaster';
    m.userData.dispose = () => { g.dispose(); mat.map?.dispose(); mat.dispose(); };
    mapGroup.add(m);
  };
  const tri = (P, U, a, b, c, ua, ub, uc) => { P.push(...a, ...b, ...c); if (U) U.push(...ua, ...ub, ...uc); };
  // Kasten (Stufe, Pfosten, Stange): Mitte, Achsen u (Länge), w (Breite), Höhe von y0 bis y1
  const kasten = (P, cx, cz, ux, uz, l, w, y0, y1) => {
    const hx = ux * l / 2, hz = uz * l / 2, wx = -uz * w / 2, wz = ux * w / 2;
    const e = [[cx - hx - wx, cz - hz - wz], [cx + hx - wx, cz + hz - wz], [cx + hx + wx, cz + hz + wz], [cx - hx + wx, cz - hz + wz]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, a = [e[i][0], y0, e[i][1]], b = [e[j][0], y0, e[j][1]], c = [e[j][0], y1, e[j][1]], d = [e[i][0], y1, e[i][1]];
      tri(P, null, a, c, b); tri(P, null, a, d, c);
    }
    const t = e.map(([x, z]) => [x, y1, z]);
    tri(P, null, t[0], t[2], t[1]); tri(P, null, t[0], t[3], t[2]);
  };
  const [pp, pu] = kirchplatzPflaster(K);
  // Rasen hinter den Mauern: dasselbe Bodenbild wie das Gelände daneben, je 256-m-Kachel ein Stück
  const felder = new Map();
  for (const r of K.rasen) for (const [a, b, c] of [[r[0], r[1], r[2]], [r[0], r[2], r[3]]]) {
    const X = Math.floor((a[0] + b[0] + c[0]) / 768) * 256, Z = Math.floor((a[2] + b[2] + c[2]) / 768) * 256, key = X + ',' + Z;
    const oben = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
    if (!felder.has(key)) felder.set(key, { X, Z, P: [] });
    felder.get(key).P.push(...a, ...(oben ? b : c), ...(oben ? c : b));
  }
  for (const { X, Z, P } of felder.values()) {
    const g = new THREE.BufferGeometry(), uv = [];
    for (let i = 0; i < P.length; i += 3) uv.push(P[i], P[i + 2]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, lb.boden(X, Z, X + 256, Z + 256));
    m.name = 'kirchRasen'; m.receiveShadow = true;
    m.userData.dispose = () => g.dispose();
    mapGroup.add(m);
  }
  const bp = [], bu = [];                                     // Blumenbeet: Erde mit roten Blumen
  for (const r of K.beet || []) {
    const U = r.map((v) => [v[0] / 2.5, v[2] / 2.5]);
    tri(bp, bu, r[0], r[1], r[2], U[0], U[1], U[2]); tri(bp, bu, r[0], r[2], r[3], U[0], U[2], U[3]);
  }
  add('kirchBeet', bp, bu, new THREE.MeshLambertMaterial({ map: beetTextur(), side: THREE.DoubleSide }));
  add('kirchPflaster', pp, pu, new THREE.MeshLambertMaterial({ map: pflasterTextur(), side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  // Stufen (heller Beton) und Geländer (dunkles Metall)
  const T = K.treppe, sp = [], gp = [];
  const run = T.len / T.stufen, rise = (T.Hp - T.F) / T.stufen;
  for (let i = 0; i < T.stufen; i++) {
    const t0 = i * run, t1 = T.len + 0.3, tm = (t0 + t1) / 2;
    kasten(sp, T.bx + T.dx * tm, T.bz + T.dz * tm, T.dx, T.dz, t1 - t0, T.W, T.F - 0.3, T.F + (i + 1) * rise);
  }
  const stH = (t) => T.F + (T.Hp - T.F) * Math.max(0, Math.min(1, t / T.len));
  // Rohr (vierkantig, r = halbe Stärke) von A nach B in beliebiger Richtung
  const rohr = (P, A, B, r = 0.025) => {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || 1;
    d[0] /= L; d[1] /= L; d[2] /= L;
    let u = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const lv = Math.hypot(...v); v = v.map((c) => c / lv);
    u = [v[1] * d[2] - v[2] * d[1], v[2] * d[0] - v[0] * d[2], v[0] * d[1] - v[1] * d[0]];
    const ecke = (Q, k) => { const a1 = k === 0 || k === 3 ? r : -r, b1 = k < 2 ? r : -r; return [Q[0] + u[0] * a1 + v[0] * b1, Q[1] + u[1] * a1 + v[1] * b1, Q[2] + u[2] * a1 + v[2] * b1]; };
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4, a0 = ecke(A, k), a1 = ecke(A, j), b0 = ecke(B, k), b1 = ecke(B, j);
      tri(P, null, a0, a1, b1); tri(P, null, a0, b1, b0);
    }
  };
  // Handläufe wie auf Svens Foto: durchgehendes Rohr 95 cm über der Treppe, oben und unten ein Stück waagrecht weiter,
  // dann senkrecht zum Boden; Pfosten auf den Stufen. Zwei am Rand, einer in der Mitte.
  const stufeOben = (t) => (t < 0 ? T.F : t > T.len ? T.Hp : T.F + Math.min(T.stufen, Math.floor(t / run) + 1) * rise);
  const yl = (t) => stH(t) + 0.95;
  for (const o of [-(T.W / 2 - 0.25), 0, T.W / 2 - 0.25]) {
    const Q = (t, y) => [T.bx + T.dx * t - T.dz * o, y, T.bz + T.dz * t + T.dx * o];
    const ue = 0.35, zug = [Q(-ue, T.F), Q(-ue, yl(0)), Q(0, yl(0)), Q(T.len, yl(T.len)), Q(T.len + ue, yl(T.len)), Q(T.len + ue, T.Hp)];
    for (let k = 0; k + 1 < zug.length; k++) rohr(gp, zug[k], zug[k + 1], 0.024);
    for (const t of [run * 0.5, T.len / 2, T.len - run * 0.5]) rohr(gp, Q(t, stufeOben(t)), Q(t, yl(t)), 0.022);
  }
  // Geländer oben am Rasenrand zum Platz (Svens Foto: hinten von den Fahnen bis zur Treppe)
  for (const zaun of [K.platzRand || []]) for (let i = 0; i + 1 < zaun.length; i++) {
    const a = zaun[i], c = zaun[i + 1];
    rohr(gp, [a.x, a.y + 1.0, a.z], [c.x, c.y + 1.0, c.z], 0.022);
    rohr(gp, [a.x, a.y + 0.12, a.z], [c.x, c.y + 0.12, c.z], 0.018);
    if (i % 2 === 0) rohr(gp, [a.x, a.y - 0.05, a.z], [a.x, a.y + 1.0, a.z], 0.025);
    for (let k = 1; k < 8; k++) { const f = k / 8, x = a.x + (c.x - a.x) * f, z = a.z + (c.z - a.z) * f, y = a.y + (c.y - a.y) * f; rohr(gp, [x, y + 0.12, z], [x, y + 1.0, z], 0.012); }
  }
  // Rampengeländer: alle Stücke gleich – Handlauf 1 m, Untergurt, Pfosten etwa alle 1,5 m, Stäbe alle 12 cm
  for (const zug of K.rampenGel || []) {
    let seit = 99;
    for (let i = 0; i + 1 < zug.length; i++) {
      const a = zug[i], c = zug[i + 1], L = Math.hypot(c.x - a.x, c.z - a.z);
      if (L < 0.01) continue;
      rohr(gp, [a.x, a.y + 1.0, a.z], [c.x, c.y + 1.0, c.z], 0.024);
      rohr(gp, [a.x, a.y + 0.12, a.z], [c.x, c.y + 0.12, c.z], 0.016);
      if (seit >= 1.4) { rohr(gp, [a.x, a.y - 0.05, a.z], [a.x, a.y + 1.0, a.z], 0.028); seit = 0; }
      seit += L;
      const n = Math.max(1, Math.round(L / 0.12));
      for (let k = 1; k < n; k++) { const f = k / n, x = a.x + (c.x - a.x) * f, z = a.z + (c.z - a.z) * f, y = a.y + (c.y - a.y) * f; rohr(gp, [x, y + 0.12, z], [x, y + 1.0, z], 0.01); }
    }
    for (const a of [zug[0], zug[zug.length - 1]]) if (a) rohr(gp, [a.x, a.y - 0.05, a.z], [a.x, a.y + 1.0, a.z], 0.028);
  }
  // Ecken zwischen den Stücken: Pfosten vom unteren bis zum oberen Handlauf
  {
    const G = K.rampenGel || [];
    for (let i = 0; i + 1 < G.length; i++) {
      const a = G[i][G[i].length - 1], b = G[i + 1][0];
      if (a && b) rohr(gp, [b.x, Math.min(a.y, b.y) - 0.05, b.z], [b.x, Math.max(a.y, b.y) + 1.0, b.z], 0.028);
    }
  }
  // Zäune: auf der oberen Mauer (westliches Stück) und um die Terrasse vor Haus 12
  for (const zaun of K.zaeune) for (let i = 0; i < zaun.length; i++) {
    const a = zaun[i];
    if (i % 2 === 0 || i === zaun.length - 1) kasten(gp, a.x, a.z, 1, 0, 0.05, 0.05, a.y, a.y + 1.0);
    const b = zaun[i + 1];
    if (b) {
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, ym = (a.y + b.y) / 2;
      for (const h of [0.15, 0.95]) kasten(gp, (a.x + b.x) / 2, (a.z + b.z) / 2, dx / L, dz / L, L + 0.02, 0.04, ym + h - 0.02, ym + h + 0.02);
      for (let k = 1; k < 8; k++) {                            // Stäbe
        const f = k / 8; kasten(gp, a.x + dx * f, a.z + dz * f, dx / L, dz / L, 0.02, 0.02, a.y + (b.y - a.y) * f + 0.15, a.y + (b.y - a.y) * f + 0.95);
      }
    }
  }
  add('kirchStufen', sp, null, new THREE.MeshLambertMaterial({ color: '#a8a49b', side: THREE.DoubleSide, shadowSide: THREE.BackSide }));
  add('kirchGelaender', gp, null, new THREE.MeshLambertMaterial({ color: '#2f3236', side: THREE.DoubleSide }));
  // Fahnen: weißer Mast 8 m, Querstange oben, Fahne halb gelb, halb weiß (Kirchenfahne)
  const mp = [], fp = [], fu = [];
  for (const f of K.fahnen) {
    const y = H(f.x, f.z);
    kasten(mp, f.x, f.z, 1, 0, 0.1, 0.1, y - 0.2, y + 8);
    const ax = f.ux, az = f.uz;                                // Fahne hängt längs der Mauer
    kasten(mp, f.x + ax * 0.5, f.z + az * 0.5, ax, az, 1.05, 0.04, y + 7.85, y + 7.9);
    const x0 = f.x + ax * 0.08, z0 = f.z + az * 0.08, x1 = f.x + ax * 1.0, z1 = f.z + az * 1.0, yt = y + 7.85, yb = y + 4.2;
    tri(fp, fu, [x0, yt, z0], [x1, yt, z1], [x1, yb, z1], [0, 1], [1, 1], [1, 0]);
    tri(fp, fu, [x0, yt, z0], [x1, yb, z1], [x0, yb, z0], [0, 1], [1, 0], [0, 0]);
  }
  // Runde Holzbänke um die Platzbäume (Svens Foto): Achteck, Sitz in 45 cm, Lehne zum Baum, schwarze Füße
  const holz = [], fuss = [];
  for (const [bx, bz] of KP_BANKBAEUME) {
    const y = H(bx, bz), N = 8, ri = 0.95, ro = 1.55, rm = (ri + ro) / 2;
    for (let k = 0; k < N; k++) {
      const a = (k + 0.5) / N * Math.PI * 2, tx = -Math.sin(a), tz = Math.cos(a), cx = Math.cos(a), cz = Math.sin(a);
      const sehne = (r) => 2 * r * Math.tan(Math.PI / N);
      kasten(holz, bx + cx * rm, bz + cz * rm, tx, tz, sehne(rm), ro - ri, y + 0.4, y + 0.46);            // Sitz
      kasten(holz, bx + cx * (ri + 0.04), bz + cz * (ri + 0.04), tx, tz, sehne(ri), 0.05, y + 0.5, y + 0.86);   // Lehne
      const af = k / N * Math.PI * 2;                                                                     // Fuß an jeder Ecke
      kasten(fuss, bx + Math.cos(af) * (rm / Math.cos(Math.PI / N)), bz + Math.sin(af) * (rm / Math.cos(Math.PI / N)), 1, 0, 0.26, 0.26, y - 0.1, y + 0.4);
    }
  }
  add('kirchBankHolz', holz, null, new THREE.MeshLambertMaterial({ color: '#7b4a2b', side: THREE.DoubleSide }));
  add('kirchBankFuss', fuss, null, new THREE.MeshLambertMaterial({ color: '#202124', side: THREE.DoubleSide }));
  // Eisdiele in Kirchplatz 4: große Eistüte vor dem Haus, zwei geschlossene Sonnenschirme
  {
    const E2 = KP_EISDIELE, y = H(E2.x, E2.z);
    const tuete = new THREE.ConeGeometry(0.28, 1.15, 16).rotateX(Math.PI).translate(E2.x, y + 0.6, E2.z);
    const kugel = (r, dx, dy, dz) => new THREE.SphereGeometry(r, 14, 10).translate(E2.x + dx, y + dy, E2.z + dz);
    const teile2 = [
      [tuete, '#e8782a'], [kugel(0.25, -0.06, 1.28, 0.02), '#f2c531'], [kugel(0.24, 0.08, 1.33, -0.05), '#d8252e'],
      [new THREE.ConeGeometry(0.2, 0.38, 14).translate(E2.x, y + 1.66, E2.z), '#f5efe2'], [kugel(0.2, 0, 1.5, 0), '#f5efe2'],
      [new THREE.CylinderGeometry(0.06, 0.08, 0.12, 10).translate(E2.x, y + 0.03, E2.z), '#3a3a3a'],
    ];
    for (const [g, farbe] of teile2) {
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: farbe }));
      m.name = 'kirchEisdiele'; m.castShadow = true;
      m.userData.dispose = () => { g.dispose(); m.material.dispose(); };
      mapGroup.add(m);
    }
    const schirm = [], stange = [];
    for (const [ox, oz] of E2.schirme) {
      const sx = E2.x + ox, sz = E2.z + oz, ys = H(sx, sz);
      kasten(stange, sx, sz, 1, 0, 0.05, 0.05, ys, ys + 2.6);
      const g = new THREE.ConeGeometry(0.22, 1.7, 10).translate(sx, ys + 1.75, sz).toNonIndexed();
      schirm.push(...g.attributes.position.array); g.dispose();
    }
    add('kirchSchirmStange', stange, null, new THREE.MeshLambertMaterial({ color: '#8a8378' }));
    add('kirchSchirme', schirm, null, new THREE.MeshLambertMaterial({ color: '#e7dfcf' }));
  }
  add('kirchFahnenMast', mp, null, new THREE.MeshLambertMaterial({ color: '#e8e8e4', side: THREE.DoubleSide }));
  const c = document.createElement('canvas'); c.width = 64; c.height = 16;
  const g = c.getContext('2d'); g.fillStyle = '#f0cf3a'; g.fillRect(0, 0, 32, 16); g.fillStyle = '#f7f6f0'; g.fillRect(32, 0, 32, 16);
  const ft = new THREE.CanvasTexture(c); ft.colorSpace = THREE.SRGBColorSpace;
  add('kirchFahnen', fp, fu, new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide }));
}

/** Trefferhüllen der Häuser und Baumstämme in einem 64-m-Raster: ein Schuss prüft nur, was an seinem Weg steht. */
function trefferRaster() {
  const Z = 64, zellen = new Map(), key = (i, j) => (i + 4096) * 8192 + (j + 4096), o = new THREE.Object3D();
  let lauf = 0;
  o.name = 'haeuser';
  o.dazu = (mesh, b) => {
    for (let i = Math.floor(b.minX / Z); i <= Math.floor(b.maxX / Z); i++) for (let j = Math.floor(b.minZ / Z); j <= Math.floor(b.maxZ / Z); j++) {
      const l = zellen.get(key(i, j));
      if (l) l.push(mesh); else zellen.set(key(i, j), [mesh]);
    }
  };
  o.raycast = (raycaster, treffer) => {
    const { origin: A, direction: d } = raycaster.ray, weit = Math.min(raycaster.far, 500);
    const dx = Math.abs(d.x), dz = Math.abs(d.z), si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1;
    let i = Math.floor(A.x / Z), j = Math.floor(A.z / Z);
    // Wegstrecke bis zur nächsten Zellgrenze in x und z
    let ti = dx > 1e-9 ? (d.x > 0 ? (i + 1) * Z - A.x : A.x - i * Z) / dx : Infinity;
    let tj = dz > 1e-9 ? (d.z > 0 ? (j + 1) * Z - A.z : A.z - j * Z) / dz : Infinity;
    lauf++;
    for (let t = 0; t <= weit;) {
      for (const m of zellen.get(key(i, j)) || []) if (m._lauf !== lauf) { m._lauf = lauf; m.raycast(raycaster, treffer); }
      if (ti < tj) { t = ti; ti += Z / dx; i += si; } else { t = tj; tj += Z / dz; j += sj; }
    }
  };
  return o;
}

/**
 * Baut die Karte in mapGroup. ctx: aus main.js (startPunkt {x, z}: dort zuerst bauen, imSpiel(): wird gerade gespielt?, melde(0…1) und
 * meldeRest(0…1): Fortschritt für den Ladebalken, erst rund um den Start, dann der Rest), loc: Eintrag aus
 * OSM_LOCATIONS, osm: Straßen und Mauern, U: Hilfsfunktionen aus osm-level.js.
 * @returns {Promise<null | {spawn, isFree, terrainAt, tick, rest, allesOben}>}  null = Daten fehlen → Aufrufer baut flach weiter; rest: Promise, erfüllt,
 * wenn die ganze Karte steht; allesOben(): alles liegt schon auf der Grafikkarte, ab jetzt darf es sofort zu sehen sein
 */
export async function buildNrwLevel(ctx, loc, osm, U) {
  const { mapGroup, obstacles, worldColliders, ground, ARENA, isActive = () => true, setTerrain, setTick } = ctx;
  const melde = ctx.melde || (() => {}), meldeRest = ctx.meldeRest || (() => {});
  const cTreePromise = loadCTreePack();
  const frontenPromise = ladeGebackeneFronten(loc.nrw, loc.fronten);
  const start = ctx.startPunkt || { x: osm.spawnHint?.[0] || 0, z: osm.spawnHint?.[1] || 0 };
  let D;
  try { D = await loadData(loc.nrw, loc.gelaende, start); }
  catch (err) { console.warn('NRW-Daten nicht ladbar – flache OSM-Kulisse wird gebaut:', err); return null; }
  const { meta, q, lb } = D, much = meta.name === 'much';
  if (much) await loadShopPhotos();     // eigene Fassadenfotos (fehlende → gezeichnete Front)
  const cTreePack = await cTreePromise;
  const fronten = await frontenPromise;
  D.ausstattung?.nachbarn?.vorholen();
  melde(0.3);
  if (!isActive()) return null;
  // Stückweise bauen: nach ~30 ms Rechnen bekommt der Browser kurz frei (zeichnen, Klicks). Am Stück hing die Seite
  // beim Laden von Much sonst rund zwei Sekunden. Die Karte bleibt bis zum ersten Bild unsichtbar (kein halber Ort im
  // Bild); wurde inzwischen eine andere Karte gewählt, bricht der Bau ab. Was danach noch fehlt, kommt im Hintergrund
  // dazu, während des Spielens mit höchstens rund 5 ms je Bild (14 ms, wenn direkt beim Spieler etwas fehlt).
  let scheibe = performance.now(), hinten = false, eilig = false;
  const luft = async () => {
    const spielt = hinten && !!ctx.imSpiel?.();
    if (performance.now() - scheibe < (spielt ? (eilig ? 14 : 5) : 30)) return true;
    if (spielt) await new Promise((r) => requestAnimationFrame(r));
    else await (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
    scheibe = performance.now();
    return isActive();
  };
  mapGroup.visible = false;
  // Sven, 16.12.2026: "ich will das dieses gruene bild geloescht wird sofort" - die gruene
  // Ersatzwiese stand waehrend des Baus hinter dem Startmenue. Sie ist jetzt von Anfang an aus.
  ground.visible = false;

  const M = U.getMats(), G = U.shared();
  const bMinX = ctx.bounds?.minX ?? -(ctx.bounds?.x ?? ARENA);
  const bMaxX = ctx.bounds?.maxX ?? (ctx.bounds?.x ?? ARENA);
  const bMinZ = ctx.bounds?.minZ ?? -(ctx.bounds?.z ?? ARENA);
  const bMaxZ = ctx.bounds?.maxZ ?? (ctx.bounds?.z ?? ARENA);
  /** Liegt das Rechteck in der Spielfläche (rundum um pad vergrößert)? */
  const within = (b, pad) => b.maxX > bMinX - pad && b.minX < bMaxX + pad && b.maxZ > bMinZ - pad && b.minZ < bMaxZ + pad;
  // Fertige Stücke vom letzten Start (nur Much); beim ersten Mal wird alles gebaut und danach aufgehoben
  const vorrat = much ? kartenTeile([bMinX, bMaxX, bMinZ, bMaxZ].join('_')) : null;
  /** Stück aus dem Vorrat holen oder bauen und merken */
  const ausVorrat = async (name, mat, bauen) => {
    const alt = await vorrat?.teil(name);
    if (alt) return gruppeRein(alt, mat);
    const g = await bauen();
    if (g) vorrat?.dazu(name, { name: g.name, netze: g.children.map(netzRaus) }, !hinten);
    return g;
  };
  if (much) applyMuchTerrainFixes(D);
  const mauerTeile = stuetzmauernBauen(D, osm.mauern || []);   // vor H: das Gelände an den Mauern wird umgebaut
  const T = meta.terrain, H = hoehenFunktion(T, q);
  // Höhe fürs Spiel (Laufen, Fahren, Treffer): in Much in der Tiefgaragen-Rampe hinter Schulstraße 16 ihr Boden; das
  // gezeichnete Gelände bleibt H, ist in der Rampe aber ausgeblendet (tiefgarageLoch)
  // und auf den Bürgersteigen die Oberkante des Pflasters
  const geh = D.ausstattung?.geh || null;
  const Ht = much ? mitTiefgarage(H) : H;
  // Brücken: Hd ist das Gelände mit den Platten, darauf liegen Asphalt und Gehwege. Beim Laufen und Fliegen gibt es dort zwei Höhen:
  // Hs(x, z, fuss) nimmt den Boden unter der Brücke, wenn die Füße deutlich tiefer sind als die Platte, sonst die Brücke
  const wasser = D.ausstattung?.wasser || null, lauf = wasser?.laufhoehe(Ht, geh);
  const Hd = wasser ? wasser.aufBruecken(H) : H;
  const Hi = lauf ? lauf.hoehe : geh ? (x, z) => Ht(x, z) + geh.hoehe(x, z) : Ht, rampe = D.ausstattung?.villa?.villaHoehe, gruen = D.ausstattung?.gruen || null, treppen = D.ausstattung?.treppen || null, park = D.ausstattung?.park || null, haus28 = D.ausstattung?.haus28 || null, delta = D.ausstattung?.delta || null, nachbarn = D.ausstattung?.nachbarn || null;
  const Hg = gruen ? (x, z, fuss) => Hi(x, z, fuss) + gruen.inselHoehe(x, z) : Hi;      // Mittelinseln der Kreisverkehre
  const parkH = (x, z) => { const h = park?.parkHoehe(x, z) ?? null; return h === null ? null : h + (geh ? geh.hoehe(x, z) : 0); };
  const Hw = much ? (x, z, fuss) => rampe?.(x, z) ?? schulhofHoehe(x, z) ?? treppen?.treppenHoehe(x, z) ?? haus28?.haus28Hoehe(x, z) ?? delta?.deltaHoehe(x, z) ?? nachbarn?.nachbarnHoehe(x, z) ?? parkH(x, z) ?? Hg(x, z, fuss) : Hg;       // Rampe und Treppe vor der Villa Hauptstraße 35, Treppen am Schulhof und im Ort
  const tritte = D.fassaden?.tritte() || null;                                          // Podeste und Stufen vor den Haustüren: zählen nur, wenn die Füße hoch genug sind
  const Hs = tritte ? (x, z, fuss) => (fuss === undefined ? Hw(x, z) : Math.max(Hw(x, z, fuss), tritte.hoehe(x, z, fuss))) : Hw;
  if (geh) for (const l of osm.roadLines) { const w = geh.strassen[l.id]; if (w) { l.breitAlt = l.width; l.width = w; } }   // Hauptstraße: gemessene Fahrbahnbreite
  for (const l of osm.roadLines) l.linie = geh ? glaetten(l.pts) : l.pts;       // so wird sie gezeichnet; geh heißt Much
  if (geh) for (const l of osm.roadLines) if (geh.verlauf[l.id]) breiten(l, geh.verlauf[l.id]);
  for (const l of osm.roadLines) l.pflaster = !!D.ausstattung?.gepflastert.includes(l.id);       // Heldweg: Pflaster statt Asphalt (much-heldweg.js)
  U.showOsmCredit(`Gelände, Gebäude, Luftbild: Geobasis NRW (dl-de/zero-2-0) · Wege © OpenStreetMap-Mitwirkende (ODbL) · ${loc.label}`);
  const aufraeumen = [() => lb.loesen()], halter = new THREE.Object3D();      // beim Kartenwechsel: was nicht direkt an einem Mesh in mapGroup hängt
  halter.userData.dispose = () => { for (const f of aufraeumen) f(); };
  mapGroup.add(halter);

  // Stücke der Karte: { x0, z0, x1, z1, bauen: async () → Group | null, muss }. Alle bis NAHBAU um den Start (und die mit muss)
  // entstehen vor dem ersten Bild, die anderen danach im Hintergrund. Fertige stehen in stuecke, tick blendet sie nach Abstand ein.
  const auftraege = [], stuecke = [];
  const ort = { x: start.x, z: start.z };                       // letzter Ort der Kamera
  /** Steht fest: Lage einmal rechnen. Sonst rechnet three.js sie in jedem Bild für Tausende unbewegte Teile neu. */
  const festsetzen = (g) => { g.updateMatrixWorld(true); g.updateMatrixWorld = () => {}; };
  const ausfuehren = async (a) => {
    const g = await a.bauen();
    if (!isActive()) return false;
    if (g) {
      g.visible = false;
      mapGroup.add(g);
      festsetzen(g);
      stuecke.push({ g, x0: a.x0, z0: a.z0, x1: a.x1, z1: a.z1, baum: a.baum || null, gezeigt: !hinten });
      a.baum = null;
    }
    return true;
  };

  // ---------- Gelände in Kacheln, rundherum ein grober Rand ----------
  const gi = worldColliders.indexOf(ground); if (gi >= 0) worldColliders.splice(gi, 1);
  const gross = !!meta.dop.kacheln;                             // große Karte (Much): Kacheln überall, wo es Daten gibt
  let F;
  if (gross) F = { x0: T.x0, z0: T.z0, x1: T.x0 + T.nx - 1, z1: T.z0 + T.nz - 1 };
  else {
    const bound = Math.max(-bMinX, bMaxX, -bMinZ, bMaxZ);
    const fein = Math.min(Math.floor((T.half - 8) / CHUNK) * CHUNK,
      Math.max(Math.ceil((bound + 6) / CHUNK) * CHUNK, Math.floor(meta.dop.near.half / CHUNK) * CHUNK));
    F = { x0: -fein, z0: -fein, x1: fein, z1: fein };
  }
  // Schulstraße 16–20 schon hier zusammenbauen, eingehängt wird sie unten: Das Gelände bleibt unter ihrem Rasen und Pflaster
  const schul = much ? buildSchulstrasse(H) : null;
  const kirchBelag = D._kirchplatz ? kirchplatzPflaster(D._kirchplatz)[0] : [];
  let gemerkt = await vorrat?.nah() || null;
  if (!isActive()) return null;
  const boden = await gelaendeKacheln(T, q, lb, F, luft, wasser?.nass,
    () => belagRaster(T, H, Hd, osm.roadLines.filter((l) => l.width >= 2.9 && !l.fuss), geh?.umrisse, [...kirchBelag, ...(schul?.belag || [])], kirchBelag.length), gemerkt?.boden);
  if (!boden) return null;
  mapGroup.add(boden.group);
  festsetzen(boden.group);
  // Wiesen (much-wiese.js): Halme rund um die Kamera und die Fahnen auf dem Golfplatz
  let gras = null;
  try { gras = (D.ausstattung?.wiese || D.wiese)?.bauen({ H: Ht, bild: lb.weit.tex, aus: (x, z) => schulhofHoehe(x, z) !== null || !!treppen?.aufTreppe(x, z, 0.2) || (park?.parkHoehe(x, z) ?? null) !== null }) || null; if (gras) mapGroup.add(gras.group); }
  catch (err) { console.warn('Halme übersprungen:', err); }
  M.farGround.color.set('#b9bfa8');
  if (gross) for (const w of wiesenRand(H, F, 512, M.farGround)) {
    mapGroup.add(w.g); festsetzen(w.g);
    stuecke.push({ ...w, baum: null, gezeigt: true });
  }
  else {
    mapGroup.add(gelaendeRing(H, T.half, 8, F.x1, lb.aussen(), -0.15));
    const size = 2400, g = new THREE.PlaneGeometry(size, size);   // Boden hinter dem Geländeraster (im Nebel)
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size / 8, uv.getY(i) * size / 8);
    const far = new THREE.Mesh(g, M.farGround);
    far.rotation.x = -Math.PI / 2; far.position.y = T.hmin - 1.5;
    mapGroup.add(far);
  }
  // Schuss-Treffer auf dem Gelände: Strahl gegen das Höhenraster abtasten (statt Hunderttausender Dreiecke)
  const terrainHit = new THREE.Object3D();
  terrainHit.name = 'terrain';
  terrainHit.raycast = function (raycaster, intersects) {
    const o = raycaster.ray.origin, d = raycaster.ray.direction;
    if (o.y < Hs(o.x, o.z, o.y - 1)) return;
    const far = Math.min(raycaster.far, 450);
    for (let t = 0.5; t <= far; t += 0.5) {
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (o.y + d.y * t < Hs(x, z, o.y + d.y * t - 1)) {
        let a = t - 0.5, b = t;
        for (let k = 0; k < 10; k++) { const m = (a + b) / 2; if (o.y + d.y * m < Hs(o.x + d.x * m, o.z + d.z * m, o.y + d.y * m - 1)) b = m; else a = m; }
        const tt = (a + b) / 2;
        if (tt >= raycaster.near) intersects.push({ distance: tt, point: new THREE.Vector3(o.x + d.x * tt, o.y + d.y * tt, o.z + d.z * tt), object: this });
        return;
      }
    }
  };
  const treffer = trefferRaster();
  worldColliders.push(terrainHit, treffer);

  // ---------- Kacheln für Häuser und Bäume ----------
  const kacheln = new Map();
  const kachelAn = (x, z) => {
    const ix = Math.floor(x / KACHEL), iz = Math.floor(z / KACHEL), key = ix + '_' + iz;
    let t = kacheln.get(key);
    if (!t) kacheln.set(key, t = { key, x0: ix * KACHEL, z0: iz * KACHEL, x1: (ix + 1) * KACHEL, z1: (iz + 1) * KACHEL, haeuser: [], laub: [], nadel: [], muss: false });
    return t;
  };

  // ---------- Gebäude (LoD2) ----------
  // Kirchenschiff und Bank: eigene Ebenen aus src/much-landmarks.js (die Kirchen-Ebene gilt für alle NRW-Orte)
  D.mat.wallArray ||= wallArrayTexture({ ...M.T, ...muchWallTextures(), ...(D.gauben?.texturen || {}), ...(D.fassaden?.texturen || {}), ...(D.maerkte?.texturen || {}) });
  lb.hausNeu ||= (tex, L) => buildingMaterial(D.mat.wallArray, tex, { lage: dachLage(L), weit: lb.weit.tex, weitLage: dachLage(lb.weit.lage) });
  const ebeneNr = (name) => WALL_LAYERS.indexOf(name);
  const buildingRings = [];
  const tallBuildings = [];
  // Läden in Much (src/much-shops.js): echter Haustyp + gezeichnete Ladenfront zur Straße
  const shopOf = (b) => (much && b._markt === undefined ? (MUCH_SHOPS[b.addr] || MUCH_SHOPS['id:' + b.id] || null) : null);
  const mainRoads = osm.roadLines.filter(l => l.main);
  const shopRoads = mainRoads.length ? mainRoads : osm.roadLines;
  const roadsNamed = (street) => { const r = osm.roadLines.filter(l => l.name === street); return r.length ? r : shopRoads; };
  const doorRoads = osm.roadLines.filter(l => l.width >= 2.9);   // Haustüren zeigen zu Straßen und Zufahrten, nicht zu Fußwegen
  const shopFronts = [];
  let count = 0;
  MUCH_ORT = much;
  fachwerkWand = much && D.fassaden ? ebeneNr('wand_fachwerk') : -1;
  if (much && !D.buildingFixesApplied) {
    applyMuchBuildingFixes(D.buildings);
    addMuchTankstellenLaden(D.buildings, H);
    D.ausstattung?.villa?.villaUmbauen(D.buildings, D.gauben);
    D.ausstattung?.haus28?.haus28Umbauen(D.buildings, D.gauben);
    D.ausstattung?.delta?.deltaUmbauen(D.buildings, D.gauben);
    D.ausstattung?.nachbarn?.nachbarnUmbauen(D.buildings, D.gauben);
    if (D.maerkte) D.maerkte.da = D.maerkte.umbauen(D.buildings, ebeneNr, splitWallY);   // REWE, ALDI, Rossmann
    try { D.fassaden?.daecherOeffnen(D.buildings, D.fassaden.offen, quadWall, splitWallY, (b) => !!shopOf(b)); }      // Carports: Pfosten statt Kasten
    catch (err) { console.warn('Offene Dächer übersprungen:', err); }
    if (D.anbau) for (const b of D.buildings) if (b.ohneAnbau) delete D.anbau[b.id]; else for (const [ecken] of D.anbau[b.id] || []) b.r.push(ecken.flatMap(([x, y, z]) => [x, y, z]));   // Dächer der Anbauten bis zur Kehle
    D.buildingFixesApplied = true;
  }
  // Erst alle Läden aufstocken, dann wissen die Nachbarn, wie hoch sie wirklich sind (Regel 1: Fenster hinter
  // einem Nachbarhaus oder im Hang werden ruhige Wand)
  for (const b of D.buildings) { const s = shopOf(b); if (s?.raise) raiseBuilding(b, s.raise); }
  const front = frontHeights(D.buildings, H);
  // Zuerst von allen Häusern Lage und Hindernis: die Kollision steht damit überall, auch wo die Häuser erst später zu sehen sind
  for (let nr = 0; nr < D.buildings.length; nr++) {
    const b = D.buildings[nr];
    let bb = null;
    for (const g of b.g.length ? b.g : b._umriss || []) {     // Vordach ohne Pfosten: nichts im Weg, gezeichnet wird es trotzdem
      const r = U.bounds(g);
      bb = bb ? { minX: Math.min(bb.minX, r.minX), maxX: Math.max(bb.maxX, r.maxX), minZ: Math.min(bb.minZ, r.minZ), maxZ: Math.max(bb.maxZ, r.maxZ) } : r;
    }
    if (!bb || wasser?.haus.has(b.id) || D.ausstattung?.ohneHaus.has(b.id)) continue;        // wasser.haus: Brücken, die im amtlichen Modell als Klotz stehen
    const t = kachelAn((bb.minX + bb.maxX) / 2, (bb.minZ + bb.maxZ) / 2);
    t.haeuser.push({ b, nr, bb });
    if (shopOf(b)) t.muss = true;                       // Ladenfronten sind ein gemeinsames Bild: sie müssen beim ersten Bild alle da sein
    for (const g of b.g) {
      const ring = U.signedArea(g) > 0 ? U.reverseRing(g) : g.slice();
      const gb = U.bounds(ring);
      if (!b._umriss) buildingRings.push({ ring, b: gb });
      if (!b.k && within(gb, 2)) obstacles.push({ ...gb, minY: b.exactMinY ? b.y0 : b.y0 - 2, maxY: b.y1, top: b.y1 - b.y0, poly: ring });
    }
    for (const [y1, ...g] of b.k || []) {        // Kirche: Mittelschiff, Seitenschiffe und Pfeiler sind verschieden hoch
      const ring = U.signedArea(g) > 0 ? U.reverseRing(g) : g;
      obstacles.push({ ...U.bounds(ring), minY: b.y0 - 2, maxY: y1, top: y1 - b.y0, poly: ring });
    }
    for (const g of b._umriss || []) {           // offenes Dach: Hindernis sind nur die Pfosten, Bäume bleiben trotzdem draußen
      const ring = U.signedArea(g) > 0 ? U.reverseRing(g) : g.slice(), gb = U.bounds(ring), t = b._offen.s && b._offen.b[0][0];
      buildingRings.push({ ring, b: gb, offen: !t });
      if (t && within(gb, 2)) obstacles.push({ ...gb, minY: b.y0 - 2, maxY: t, top: t - b.y0, poly: ring });       // gemauerte Terrasse
    }
    const h = b.y1 - b.y0;
    if (within(bb, -6) && h > 9) tallBuildings.push({ h, c: [(bb.minX + bb.maxX) / 2, (bb.minZ + bb.maxZ) / 2] });
    count++;
    if (!(await luft())) return null;
  }

  /** Alte Fassaden: grauer Streifen unter jeder Wand, die über dem Gelände endet (s. wandFuss in much-fassaden.js). */
  const unterbau = (b, buf, hull) => {
    for (const { nx, nz, items } of wandGruppen(b).groups) {
      for (const { p, nrm } of items) {
        const f = b._stufen?.has(p) ? null : D.fassaden.wandFuss(p, nx, nz, b.y0, H);
        if (!f || f.bis > f.y0 - 0.33) continue;                               // endet im Boden
        for (let i = 0; i < p.length; i += 3) {
          const j = (i + 3) % p.length;
          if (p[i + 1] > f.y0 + 0.05 || p[j + 1] > f.y0 + 0.05) continue;
          const q = [p[i], p[i + 1], p[i + 2], p[i], f.bis, p[i + 2], p[j], f.bis, p[j + 2], p[j], p[j + 1], p[j + 2]];
          emitPolyUV(buf, hull, q, nrm, (x, y, z) => [(x * nz - z * nx) / 3, y / 3], UNTERBAU, ebeneNr('gaube_putz'));
        }
      }
    }
  };

  /** Unsichtbare Trefferhülle je Gebäude: Schüsse prüfen nur Häuser in Strahlnähe */
  let huellen = null;                                    // Liste, in die eine Kachel ihre Hüllen zum Aufheben mitschreibt
  const huelleDazu = (ecken, daten) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(ecken, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    const hm = new THREE.Mesh(g, D.mat.hull), k = g.boundingBox;
    hm.name = 'building'; hm.userData = daten;
    treffer.dazu(hm, { minX: k.min.x, maxX: k.max.x, minZ: k.min.z, maxZ: k.max.z });
    huellen?.push([ecken, daten]);
  };
  /** Ein Haus mit Wänden, Dach, Gauben und Schornsteinen in den Puffer seiner Kachel legen. */
  const hausBauen = ({ b, nr, bb }, buf) => {
    const rng = U.mulberry32(seedOf(b.id || ''));
    const shop = shopOf(b);
    let floorY = b.y0;                       // Geschossraster ab hier; bei Läden ab dem Straßenniveau vor der Front
    const ebene = MUCH_ORT && adressEintrag(b)?.ebene;
    if (ebene) floorY = Math.max(b.y0, H(ebene[0], ebene[1]) - 0.15);   // Erdgeschoss auf Platzhöhe (Hanghaus)
    let frontNormal = null;
    const ersteFront = shopFronts.length;
    if (shop) {
      const roads = roadsNamed(shop.street || b.street || 'Hauptstraße');   // Front zeigt zur eigenen Straße, nicht zur nächstbesten
      // Hauptfront plus weitere Fronten desselben Hauses (shop.more, z. B. die Straßenseite eines Eckladens)
      [shop, ...(shop.more || [])].forEach((spec, k) => {
        const name = spec.name || shop.name;
        const F = roads.length ? streetFront(b, roads, spec) : null;
        if (!F) { if (spec.draw) console.warn('Ladenfront nicht gefunden:', name); return; }   // ohne draw nur Wandfarbe, keine Front
        const lv = streetLevel(F, H, b.y0);
        if (k === 0) { floorY = lv.base; frontNormal = [F.nx, F.nz]; }
        // full: Bild über die ganze Wand bis in den Giebel (Höhe = höchster Punkt der Wand), sonst nur Erdgeschoss.
        // Ein eigenes Foto der Wand (photo) bedeckt immer die ganze Wand.
        const photo = shopPhotoOf(spec), full = !!spec.full || !!photo;
        if (!photo && !spec.draw) return;                  // Wohnhaus nur mit Foto: ohne Foto keine Front
        let top = Math.min(SHOP_TOP, F.eave - 0.05 - lv.base + (spec.above || 0));   // above: Schild ragt über die Traufe
        if (full) for (const q of F.polys) for (let j = 1; j < q.length; j += 2) top = Math.max(top, q[j] - lv.base);
        shopFronts.push({ nr, shop: { name, draw: spec.draw, tint: spec.tint || shop.tint, saat: spec.saat }, photo, px: spec.px || shop.px, front: F, base: lv.base,
          plinth: lv.base - lv.bottom, width: F.u1 - F.u0, top, full, eave: F.eave - lv.base, minTop: spec.minTop });
      });
    }
    const style = shop ? shop.wall : styleFor(b, rng);
    const isSpecial = style.startsWith('shop') || style === 'church' || style.endsWith('_shop');
    const fest = shop ? null : muchTint(b, style, rng);    // Farbe nach Svens Bildern (Adresse oder Straße)
    const tint = new THREE.Color(
      shop ? (shop.tint || '#ffffff')
      : fest ? fest
      : isSpecial || style === 'brick' || style === 'klinker' ? '#ffffff'
      : style === 'slate' ? U.pick(rng, ['#ffffff', '#eef0f4', '#e4e8ee'])
      : style === 'fachwerk' ? U.pick(rng, ['#ffffff', '#fbf6ec'])
      : U.pick(rng, U.PLASTER)
    );
    const layer = Math.max(0, ebeneNr(style));
    const hull = [];
    // Much: gemessene Wände, Fenster, Türen und Tore. Was die Liste nicht kennt, bekommt die alte Fassade
    let neu = null;
    const zeile = D.fassaden?.haus[b.id];
    b._stufen = MUCH_ORT && b._markt === undefined && !b._offen && !b.t ? dachStufen(b, front) : null;      // b.t: Kirche, der Obergaden ist verputzt
    if (b._markt !== undefined) {                      // REWE, ALDI, Rossmann: fertige Wände und Dächer, null = nur Hindernis
      neu = {};
      if (b._markt) D.maerkte.zeichnen(b._markt, buf, hull, emitPolyUV);
      if (b._huelle) hull.push(...b._huelle);          // Villa Hauptstraße 35: gezeichnet in much-villahaus.js, Treffer hier
    } else if (zeile || b._offen) {
      const cfg = shop ? { style: shop.wall, tint: shop.tint } : adressEintrag(b);        // Bauart und Farbe nach Svens Bildern gehen vor
      const mit = { b, buf, hull, gruppen: wandGruppen, stufen: b._stufen, flaeche: emitPolyUV, schnitt: splitWallY, H,
        ebene: ebeneNr, rng: U.mulberry32(seedOf(b.id + '/fassade')) };
      try {
        if (b._offen) { D.fassaden.offenesDach(mit); neu = {}; }
        else neu = D.fassaden.bauen({ ...mit, e: zeile, groessen: D.fassaden.groessen, nah: within(bb, 0), belegt: keineStufen, tritte,
          fest: cfg && { stil: cfg.style || cfg, ton: cfg.tint }, fronten: shopFronts.slice(ersteFront) });
      } catch (err) { console.warn('Fassade übersprungen:', b.id, err); }
    }
    if (!neu) {
      // Wohnhäuser bekommen eine Haustür auf der Seite zur nächsten Straße (Läden haben ihre eigene Front)
      let doorDir = null;
      if (!shop && hasDoor(layer) && doorRoads.length) {
        const cx = (bb.minX + bb.maxX) / 2, cz = (bb.minZ + bb.maxZ) / 2, q = nearestRoad(doorRoads, cx, cz);
        if (q && q.d > 0.5) doorDir = [(q.x - cx) / q.d, (q.z - cz) / q.d];
      }
      hangEbene = !!ebene;
      addBuildingWalls(buf, hull, b, floorY, tint, layer, frontNormal, front, doorDir);
      hangEbene = false;
      // Schulstraße 16 bis 20 ist von Hand gebaut; exactMinY: darunter ist es offen (Svens Stellplatz hinter Hauptstraße 28/30, keine Garage)
      if (D.fassaden && !b.exactMinY && !/^Schulstraße (1[6-9]|20)(?!\d)/.test(b.addr || '')) unterbau(b, buf, hull);
    }
    for (const [p, n] of b._stufen || []) {              // 2,25 m je Kachel Schiefer (much-gauben.js)
      const l = Math.hypot(n[0], n[2]) || 1, rx = n[2] / l, rz = -n[0] / l;
      emitPolyUV(buf, hull, p, n, (x, y, z) => [(x * rx + z * rz) / 2.25, y / 2.25], STUFE, ebeneNr('gaube_schiefer'));
    }
    const dachTon = MUCH_ORT && kirchplatzNah(b) ? ROOF_SCHIEFER : ROOF_TINT;   // Kirchplatz: dunkler Schiefer (Svens Fotos)
    for (const p of b.r) addRoof(buf, hull, p, WELT, dachTon);
    const stil = neu?.stil || style, ton = neu?.ton || tint;
    const anbau = D.anbau?.[b.id];                     // Wände unter den verlängerten Dächern der Anbauten
    if (anbau && D.gauben) {
      try { D.gauben.wangenBauen({ buf, hull, stuecke: anbau, ebene: ebeneNr, stil, ton }); }
      catch (err) { console.warn('Anbauwände übersprungen:', b.id, err); }
    }
    // Gauben aus der Laser-Liste (nur Much). Schulstraße 16–20 steht nicht darin: die Gauben dort sind von Hand gebaut
    const gauben = D.gauben?.haus[b.id];
    if (gauben) {
      const flaechen = roofPlanes(b);
      try {
        D.gauben.bauen({
          buf, hull, liste: gauben, flaechen, dach: (x, z) => roofTopAt(flaechen, x, z, null),
          addRoof, rect: WELT, dachTon, ebene: ebeneNr,
          stil, ton, adresse: b.addr, altstadt: dachTon === ROOF_SCHIEFER, rng: U.mulberry32(seedOf(b.id + '/gauben')),
        });
      } catch (err) { console.warn('Gauben übersprungen:', b.id, err); }
    }
    const kamine = D.gauben?.kamine?.[b.id];           // Schornsteine aus der Laser-Liste (nur Much)
    if (kamine) {
      const flaechen = roofPlanes(b);
      try { D.gauben.kamineBauen({ buf, hull, liste: kamine, dach: (x, z) => roofTopAt(flaechen, x, z, null), ebene: ebeneNr }); }
      catch (err) { console.warn('Schornsteine übersprungen:', b.id, err); }
    }
    if (hull.length) huelleDazu(new Float32Array(hull), { id: b.id, addr: b.addr, street: b.street, nr: b.nr });
  };

  // ---------- Hilfstests ----------
  // Grundrisse in 16-m-Zellen, jeder mit 4 m Luft eingetragen (so groß darf pad höchstens sein)
  const RZ = 16, ringRaster = new Map(), ringKey = (i, j) => (i + 4096) * 8192 + (j + 4096);
  for (const r of buildingRings) {
    for (let i = Math.floor((r.b.minX - 4) / RZ); i <= Math.floor((r.b.maxX + 4) / RZ); i++) {
      for (let j = Math.floor((r.b.minZ - 4) / RZ); j <= Math.floor((r.b.maxZ + 4) / RZ); j++) {
        const l = ringRaster.get(ringKey(i, j));
        if (l) l.push(r); else ringRaster.set(ringKey(i, j), [r]);
      }
    }
  }
  const insideBuilding = (x, z, pad) => {
    const liste = pad > 4 ? buildingRings : ringRaster.get(ringKey(Math.floor(x / RZ), Math.floor(z / RZ)));
    if (liste) for (const r of liste) {
      const b = r.b;
      if (x < b.minX - pad || x > b.maxX + pad || z < b.minZ - pad || z > b.maxZ + pad) continue;
      if (pointInPoly(x, z, r.ring)) return true;
      if (pad > 0 && closestOnPoly(x, z, r.ring, _cp).d2 < pad * pad) return true;
    }
    return false;
  };

  /** Für Stufen vor Haustüren ist kein Platz: dort steht ein Haus (offene Dächer zählen nicht) oder liegt eine Straße. */
  const keineStufen = (x, z) => aufFahrbahn(x, z, 0.1) || !!ringRaster.get(ringKey(Math.floor(x / RZ), Math.floor(z / RZ)))?.some((r) =>
    !r.offen && x > r.b.minX && x < r.b.maxX && z > r.b.minZ && z < r.b.maxZ && pointInPoly(x, z, r.ring));

  // ---------- Straßen (Sven, 18.12.2026): einheitlicher Asphalt auf allen Fahrstraßen, darauf zwei weiße Randlinien
  // und eine gestrichelte Mittellinie (ab Wohnstraße), aus den OSM-Straßenlinien aufs Gelände gelegt. In Kreuzungen
  // setzen die Linien aus. Das Raster dient auch dazu, Bäume von der Fahrbahn fernzuhalten (unten). ----------
  const CELL = 24, strGrid = new Map();
  osm.roadLines.forEach((l, li) => {
    if (l.width < 2.9 || l.fuss) return;          // Fußwege und Fußgängerzonen (Kirchplatz): kein Asphalt, unterbrechen keine Linie
    const p = l.linie;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const hw = l.halb ? l.halb[i / 2] : l.width / 2, sg = { li, ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], hw, zu: l.halb ? l.halb[i / 2 + 1] - hw : 0, baum: (l.breitAlt || l.width) / 2 };
      const x0 = Math.floor((Math.min(sg.ax, sg.bx) - 8) / CELL), x1 = Math.floor((Math.max(sg.ax, sg.bx) + 8) / CELL);
      const z0 = Math.floor((Math.min(sg.az, sg.bz) - 8) / CELL), z1 = Math.floor((Math.max(sg.az, sg.bz) + 8) / CELL);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx + ',' + gz; let a = strGrid.get(k); if (!a) strGrid.set(k, a = []); a.push(sg);
      }
    }
  });
  /** Liegt x/z auf einer Fahrbahn (Rand + pad)? ohne = Index einer Straße, die nicht zählt; baum = mit Parkbuchten; auch = weitere Straßen, die nicht zählen. */
  const aufFahrbahn = (x, z, pad, ohne = -1, baum = false, auch = null) => {
    const a = strGrid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)); if (!a) return false;
    for (const sg of a) {
      if (sg.li === ohne || auch?.has(sg.li)) continue;
      const ex = sg.bx - sg.ax, ez = sg.bz - sg.az, l2 = ex * ex + ez * ez; if (l2 < 1e-6) continue;
      let t = ((x - sg.ax) * ex + (z - sg.az) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - sg.ax - ex * t, dz = z - sg.az - ez * t, r = (baum ? sg.baum : sg.hw + sg.zu * t) + pad;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  };
  if (!(await luft())) return null;
  {
    const MARK_MIN_W = 5;                         // Linien auf allen Fahrstraßen ab Wohnstraße (Sven: „überall“), Zufahrten ohne
    const STEP = 1.5;
    // Asphalt auf einem Stück (ax,az)->(bx,bz), am Anfang wa und am Ende wb breit. na, nb: wohin „quer“ an seinen
    // Enden zeigt; in Kurven haben zwei Stücke dort dieselbe Richtung, so schließen sie ohne Lücke aneinander an
    const spalten = (t) => Math.max(1, Math.ceil(t.l.width / 1.2)), breit = (t, s) => t.wa + (t.wb - t.wa) * s / t.len;
    const band = (B, lift, t) => {
      const { ax, az, ux, uz, len, na, nb } = t, cols = spalten(t);                 // quer fein unterteilt: folgt Buckeln im Gelände
      let prev = -1;
      for (let s = 0; ; s = Math.min(len, s + STEP)) {
        const e = s <= 0 && t.vor === true ? -0.03 : s >= len && t.nach === true ? 0.03 : 0;          // 3 cm über die Naht zur nächsten Straße, sonst blitzt das Gelände durch
        const m = s / len, w = breit(t, s), nx = na[0] + (nb[0] - na[0]) * m, nz = na[1] + (nb[1] - na[1]) * m, cx = ax + ux * (s + e), cz = az + uz * (s + e);
        const v = B.pos.length / 3;
        for (let k = 0; k <= cols; k++) {
          const q = w / 2 - (k / cols) * w, x = cx + nx * q, z = cz + nz * q;
          B.pos.push(x, Hd(x, z) + lift, z);
        }
        if (prev >= 0) for (let k = 0; k < cols; k++) {
          const a = prev + k, b = v + k;
          B.idx.push(a, b, a + 1, a + 1, b, b + 1);   // Drehsinn: Vorderseite zeigt nach oben
        }
        prev = v;
        if (s >= len) break;
      }
    };
    // Markierung auf der Straße t: liegt auf den Dreiecken, die band aus dem Asphalt macht, sonst verschwände sie stellenweise darunter.
    // off = Abstand der Linie von der Mitte; rand (1 oder -1): Randlinie, off zählt dann vom Fahrbahnrand nach innen
    const linieAuf = (B, t, s0, s1, off, w, rand = 0) => {
      const cols = spalten(t), reihen = Math.ceil(t.len / STEP - 1e-9);
      const eck = (r, k) => {                                                      // Eckpunkt des Asphalts: Reihe r, Spalte k
        const s = Math.min(t.len, r * STEP), m = s / t.len, W = breit(t, s), q = W / 2 - k * W / cols;
        return Hd(t.ax + t.ux * s + (t.na[0] + (t.nb[0] - t.na[0]) * m) * q, t.az + t.uz * s + (t.na[1] + (t.nb[1] - t.na[1]) * m) * q);
      };
      const punkt = (s, q) => {
        const W = breit(t, s), g = W / cols, r = Math.max(0, Math.min(reihen - 1, Math.floor(s / STEP + 1e-6))), k = Math.max(0, Math.min(cols - 1, Math.floor((W / 2 - q) / g)));
        const l = Math.min(t.len, (r + 1) * STEP) - r * STEP, u = Math.max(0, Math.min(1, (s - r * STEP) / l)), v = Math.max(0, Math.min(1, (W / 2 - q) / g - k));
        const b = eck(r + 1, k), c = eck(r, k + 1), m = s / t.len;
        let y;
        if (u + v <= 1) { const a = eck(r, k); y = a + u * (b - a) + v * (c - a); }
        else { const d = eck(r + 1, k + 1); y = d + (1 - u) * (c - d) + (1 - v) * (b - d); }
        B.pos.push(t.ax + t.ux * s + (t.na[0] + (t.nb[0] - t.na[0]) * m) * q, y + M_LIFT, t.az + t.uz * s + (t.na[1] + (t.nb[1] - t.na[1]) * m) * q);
      };
      // quer dort teilen, wo der Asphalt eine Spalte hat; längs an seinen Reihen
      const mitte = (s) => (rand ? rand * (breit(t, s) / 2 - off) : off), Wm = breit(t, (s0 + s1) / 2), om = mitte((s0 + s1) / 2), teil = [];
      for (let k = 1; k < cols; k++) { const q = Wm / 2 - k * Wm / cols; if (q < om + w / 2 - 0.02 && q > om - w / 2 + 0.02) teil.push(0.5 - k / cols); }
      let prev = -1;
      for (let s = s0; ; s = Math.min(s1, (Math.floor(s / STEP + 1e-6) + 1) * STEP)) {
        const v = B.pos.length / 3, o = mitte(s), W = breit(t, s), Q = [o + w / 2, ...teil.map((f) => f * W), o - w / 2];
        for (const q of Q) punkt(s, q);
        if (prev >= 0) for (let k = 0; k + 1 < Q.length; k++) B.idx.push(prev + k, v + k, prev + k + 1, prev + k + 1, v + k, v + k + 1);
        prev = v;
        if (s >= s1) break;
      }
    };
    // runde Scheibe an den Enden und an scharfen Knicken
    const scheibeRund = (B, lift, cx, cz, r) => {
      const n = 12, c0 = B.pos.length / 3;       // Mitte, halber Ring, äußerer Ring
      B.pos.push(cx, Hd(cx, cz) + lift, cz);
      for (const f of [0.5, 1]) for (let k = 0; k < n; k++) {
        const a = k / n * Math.PI * 2, x = cx + Math.cos(a) * r * f, z = cz + Math.sin(a) * r * f;
        B.pos.push(x, Hd(x, z) + lift, z);
      }
      for (let k = 0; k < n; k++) {
        const i0 = c0 + 1 + k, i1 = c0 + 1 + ((k + 1) % n), o0 = i0 + n, o1 = i1 + n;
        B.idx.push(c0, i1, i0, i0, i1, o1, i0, o1, o0);
      }
    };
    const A_LIFT = 0.08, M_LIFT = 0.11;
    const farbig = (color, f, u) => {
      const m = new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: u });
      aufraeumen.push(() => m.dispose());
      return m;
    };
    const machMesh = (B, name, mat) => {
      if (!B.idx.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
      g.setIndex(B.idx);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = name;
      mesh.receiveShadow = true;
      return mesh;
    };
    // Felder von 512 m: jedes Stück Straße kommt in das Feld seiner Mitte, seine Anfangsscheibe mit
    const FELD = 512, felder = new Map(), matA = farbig('#5a5c60', -1, -2), matM = farbig('#e9e9e2', -2, -4);
    const feldAn = (x, z) => {
      const key = Math.floor(x / FELD) + ',' + Math.floor(z / FELD);
      let f = felder.get(key);
      if (!f) felder.set(key, f = { teile: [], x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity });
      return f;
    };
    // Welche Straßen gehen am Ende einer anderen geradeaus weiter? OpenStreetMap teilt eine Straße in viele Stücke; dort sollen die
    // Linien nicht abreißen. enden: Ort → [Straße, Richtung aus dem Stück heraus]
    const enden = new Map(), ortVon = (x, z) => Math.round(x * 4) + ',' + Math.round(z * 4);
    osm.roadLines.forEach((l, li) => {
      if (l.width < 2.9 || l.fuss) return;
      const p = l.linie, n = p.length;
      [[p[0], p[1], p[2], p[3]], [p[n - 2], p[n - 1], p[n - 4], p[n - 3]]].forEach(([x, z, qx, qz], ende) => {
        const w = Math.hypot(x - qx, z - qz) || 1, k = ortVon(x, z);
        if (!enden.has(k)) enden.set(k, []);
        enden.get(k).push([li, (x - qx) / w, (z - qz) / w, ende]);
      });
    });
    const weiter = osm.roadLines.map(() => null), naht = new Map();        // naht: Straße und Ende → Richtung, aus der dort die andere kommt
    for (const L of enden.values()) {
      const paare = [];
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const [a, ux, uz] = L[i], [b, vx, vz] = L[j], c = ux * vx + uz * vz;
        if (a !== b && c < -0.8 && Math.abs(osm.roadLines[a].width - osm.roadLines[b].width) < 2.6) { (weiter[a] ||= new Set()).add(b); (weiter[b] ||= new Set()).add(a); paare.push([c, L[i], L[j]]); }
      }
      for (const [, A, B] of paare.sort((a, b) => a[0] - b[0])) {
        const ka = A[0] * 2 + A[3], kb = B[0] * 2 + B[3];
        if (!naht.has(ka) && !naht.has(kb)) { naht.set(ka, B); naht.set(kb, A); }
      }
    }
    // Strichmuster der Mittellinie (3 m Strich, 6 m Lücke): läuft auch über die Nahtstellen zur nächsten Straße weiter. strich[li] = Stelle
    // im Muster am Anfang der Straße; vom ersten Stück einer Kette aus nach beiden Seiten weitergezählt
    const strich = [], laenge = (li) => { const p = osm.roadLines[li].linie; let s = 0; for (let i = 0; i + 3 < p.length; i += 2) { const d = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (d >= 0.05) s += d; } return s; };
    for (const start of naht.keys()) {
      const li = start >> 1; if (strich[li] !== undefined) continue;
      strich[li] = 0;
      for (const vor of [1, -1]) for (let s = vor > 0 ? laenge(li) : 0, k = li * 2 + (vor > 0 ? 1 : 0), n = naht.get(k); n && strich[n[0]] === undefined; n = naht.get(k)) {
        const [j, , , ende] = n, len = laenge(j), gleich = vor > 0 ? !ende : !!ende;           // gleich: läuft in derselben Richtung wie die Kette
        strich[j] = gleich ? (vor > 0 ? s : s - len) : 3 - (vor > 0 ? s + len : s);
        s += vor * len; k = j * 2 + (ende ? 0 : 1);
      }
    }
    const gehrung = (vx, vz, ux, uz) => { const nx = -vz - uz, nz = vx + ux, f = 1 / (nx * -uz + nz * ux); return [nx * f, nz * f]; };   // „quer“ auf der Winkelhalbierenden zwischen zwei Richtungen
    osm.roadLines.forEach((l, li) => {
      if (l.width < 2.9 || l.fuss || l.pflaster) return;
      const p = l.linie, r = l.width / 2, stuecke = [];
      for (let i = 0; i + 3 < p.length; i += 2) {
        const len = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
        if (len >= 0.05) stuecke.push({ l, li, wa: l.halb ? l.halb[i / 2] * 2 : l.width, wb: l.halb ? l.halb[i / 2 + 1] * 2 : l.width, ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], len, ux: (p[i + 2] - p[i]) / len, uz: (p[i + 3] - p[i + 1]) / len, na: null, nb: null, dash: 0, rundA: false, rundB: false });
      }
      let dash = (((strich[li] || 0) % 9) + 9) % 9;   // Strichmuster läuft über Knickpunkte weiter
      stuecke.forEach((t, i) => {
        const v = stuecke[i - 1], c = v ? v.ux * t.ux + v.uz * t.uz : -1;
        t.na = [-t.uz, t.ux]; t.nb = [-t.uz, t.ux]; t.dash = dash;
        const vor = i ? null : naht.get(li * 2), nach = i === stuecke.length - 1 ? naht.get(li * 2 + 1) : null;
        t.vor = v || !!vor; t.nach = stuecke[i + 1] || !!nach;                    // Nachbarstück, true = eine andere Straße geht nahtlos weiter
        if (c > 0.8) t.na = v.nb = gehrung(v.ux, v.uz, t.ux, t.uz);              // Kurve: beide Stücke treffen sich auf der Winkelhalbierenden
        else if (vor) t.na = gehrung(vor[1], vor[2], t.ux, t.uz);                // hier geht eine andere Straße nahtlos in diese über
        else t.rundA = true;
        if (nach) t.nb = gehrung(t.ux, t.uz, -nach[1], -nach[2]);
        else if (i === stuecke.length - 1) t.rundB = true;
        dash = (dash + t.len) % 9;
        const f = feldAn((t.ax + t.bx) / 2, (t.az + t.bz) / 2);
        f.teile.push(t);
        f.x0 = Math.min(f.x0, t.ax - r, t.bx - r); f.x1 = Math.max(f.x1, t.ax + r, t.bx + r);
        f.z0 = Math.min(f.z0, t.az - r, t.bz - r); f.z1 = Math.max(f.z1, t.az + r, t.bz + r);
      });
    });
    const strasseBauen = (t, asph, mark) => {
      const { l, li, ax, az, bx, bz, len, ux, uz, dash } = t, mit = weiter[li];
      if (t.rundA && !treppen?.aufTreppe(ax, az, 0.5)) scheibeRund(asph, A_LIFT, ax, az, t.wa / 2);       // vor einer Treppe hört der Asphalt gerade auf
      if (t.rundB && !treppen?.aufTreppe(bx, bz, 0.5)) scheibeRund(asph, A_LIFT, bx, bz, t.wb / 2);
      band(asph, A_LIFT, t);
      // Zebrastreifen: Balken von 50 cm in Fahrtrichtung, quer über die Fahrbahn
      for (const [zx, zz, dx, dz, w, lang] of geh?.zebra || []) {
        const s = (zx - ax) * ux + (zz - az) * uz, q = Math.abs((zz - az) * ux - (zx - ax) * uz), von = Math.max(0, s - lang / 2), bis = Math.min(len, s + lang / 2), n = Math.floor(w - 0.3);
        if (q > 0.6 || Math.abs(dx * ux + dz * uz) < 0.9 || bis - von < 0.02) continue;
        for (let i = 0; i < n; i++) linieAuf(mark, t, von, bis, i + 0.5 - n / 2, 0.5);
      }
      if (l.width < MARK_MIN_W || (geh && !l.gross)) return;         // Much (Sven, 26.12.): Streifen nur auf den großen Straßen ab den Kreiseln, im Ort (Hauptstraße, Schulstraße …) nur Zebrastreifen und Parkplätze
      // Randlinien und Mittellinie für sich, jede nur, wo sie nicht in eine Kreuzung, einen Kreisel oder einen Zebrastreifen läuft (in 0,5-m-Schritten geprüft)
      const frei = (t, s, seite, pad) => {                             // seite: 1, -1 = neben dem Rand, 0 = Mitte
        const m = s / t.len, off = seite * (breit(t, s) / 2 + 0.3), x = t.ax + t.ux * s + (t.na[0] + (t.nb[0] - t.na[0]) * m) * off, z = t.az + t.uz * s + (t.na[1] + (t.nb[1] - t.na[1]) * m) * off;
        return !aufFahrbahn(x, z, pad, li, false, mit) && !geh?.ohneLinie(x, z);
      };
      const linie = (seite, pad, malen) => {
        const n = Math.max(1, Math.ceil(len / 0.5)), weiterBei = (q, s) => q === true || (!!q && frei(q, Math.max(0, Math.min(q.len, s < 0 ? q.len + s : s)), seite, pad));
        let von = null;
        for (let i = 0; i <= n; i++) {
          const s = len * i / n, ok = frei(t, s, seite, pad);
          if (ok && von === null) von = s;
          if ((!ok || i === n) && von !== null) {                      // malen: läuft die Linie vorn und hinten im Nachbarstück weiter?
            const bis = ok ? s : len * (i - 1) / n;
            if (bis - von > 0.05) malen(von, bis, von < 0.01 && weiterBei(t.vor, -0.6), bis > len - 0.01 && weiterBei(t.nach, 0.6));
            von = null;
          }
        }
      };
      // Reste zwischen zwei Einmündungen, die nirgends weitergehen, bleiben weg: Randlinie unter 1,5 m, Strich unter 60 cm
      // Im Kreisverkehr hat die Insel einen Bordstein und keine Randlinie; am großen Kreisel stehen dafür Striche vor den Einfahrten
      const kreis = l.kreisel ? (osm.kreiselInseln || []).find((k) => Math.hypot(k.x - ax, k.z - az) < k.r + l.width + 4) : null;
      const innen = kreis ? Math.sign((kreis.z - az) * ux - (kreis.x - ax) * uz) : 0;
      if (kreis && gruen?.mitLinien(kreis.x, kreis.z)) for (let m = 0; m < len - 1e-6;) {
        const ph = (dash + m) % 3, e = Math.min(len, m + (ph < 1.5 ? 1.5 : 3) - ph);
        if (ph < 1.5 && !frei(t, (m + e) / 2, -innen, 0.15)) linieAuf(mark, t, m, e, 0.35, 0.25, -innen);
        m = e + 1e-6;
      }
      for (const seite of [1, -1]) if (seite !== innen) linie(seite, 0.15, (von, bis, vorn, hinten) => { if (vorn || hinten || bis - von > 1.5) linieAuf(mark, t, von, bis, 0.35, 0.12, seite); });
      if (!l.kreisel) linie(0, 0.6, (von, bis, vorn, hinten) => {      // Mittellinie gestrichelt (im Kreisel keine)
        for (let m = von; m < bis - 1e-6;) {
          const ph = (dash + m) % 9;
          if (ph < 3) {
            const e = Math.min(bis, m + (3 - ph));
            if (e - m > 0.6 || (e - m > 0.05 && !(m === von && !vorn) && !(e === bis && !hinten))) linieAuf(mark, t, m, e, 0, 0.12);
            m = e + 1e-6;
          } else m = Math.min(bis, m + (9 - ph));
        }
      });
    };
    for (const [name, f] of felder) {
      auftraege.push({ x0: f.x0, z0: f.z0, x1: f.x1, z1: f.z1, bauen: () => ausVorrat('strasse_' + name, (n) => (n === 'strassenAsphalt' ? matA : matM), async () => {
        const asph = { pos: [], idx: [] }, mark = { pos: [], idx: [] }, g = new THREE.Group();
        for (const teil of f.teile) { strasseBauen(teil, asph, mark); if (!(await luft())) return null; }
        for (const m of [machMesh(asph, 'strassenAsphalt', matA), machMesh(mark, 'strassenStreifen', matM)]) if (m) g.add(m);
        g.userData.dispose = () => { for (const m of g.children) m.geometry.dispose(); };
        return g;
      }) });
    }
    // Mittelinseln der Kreisverkehre: Kreisel-Bögen (OSM junction=roundabout) nahe beieinander gehören zu einem Kreisel
    const insel = { pos: [], idx: [] }, bord = { pos: [], idx: [] }, fuge = { pos: [], idx: [] }, ring = { pos: [], idx: [] };
    osm.kreiselInseln = kreiselInseln(osm.roadLines);
    for (const k of osm.kreiselInseln) {
      if (gruen?.hatInsel(k.x, k.z)) {               // Asphalt bis an den Bordstein und der breite Ring auf der Fahrbahn; alles andere: much-gruen.js
        scheibeRund(fuge, A_LIFT - 0.012, k.x, k.z, k.r + 1.2);
        if (gruen.mitLinien(k.x, k.z)) for (let i = 0, n = 96; i < n; i++) {
          const a = i / n * Math.PI * 2, c = i * 2, d = ((i + 1) % n) * 2;
          for (const rr of [k.r + 2.2, k.r + 1.95]) { const x = k.x + Math.cos(a) * rr, z = k.z + Math.sin(a) * rr; ring.pos.push(x, Hd(x, z) + M_LIFT, z); }
          ring.idx.push(c, c + 1, d, c + 1, d + 1, d);
        }
        continue;
      }
      scheibeRund(insel, 0.22, k.x, k.z, k.r);
      const n = 32, c0 = bord.pos.length / 3;     // Bordstein: heller Ring um die Insel
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        for (const rr of [k.r + 0.35, k.r - 0.05]) { const x = k.x + ca * rr, z = k.z + sa * rr; bord.pos.push(x, Hd(x, z) + 0.2, z); }
      }
      for (let i = 0; i < n; i++) {
        const a = c0 + i * 2, b = c0 + ((i + 1) % n) * 2;
        bord.idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    for (const m of [machMesh(fuge, 'kreiselFuge', matA), machMesh(ring, 'kreiselRing', matM), machMesh(insel, 'kreiselInsel', farbig('#5f8a45', -3, -6)), machMesh(bord, 'kreiselBord', farbig('#bdbab2', -3, -6))]) if (m) mapGroup.add(m);
    if (!(await luft())) return null;
  }

  // ---------- Stützmauern als Steinmauer (Gelände wurde oben in stuetzmauernBauen umgebaut) ----------
  const mauerStuecke = [];                                 // Hindernis je Mauerstück, auch für die Bäume
  if (mauerTeile.length) {
    const pos = [], uv = [], posK = [], uvK = [];        // posK: Abdeckplatten (heller, glatter Stein)
    let P = pos, UV = uv;
    const quad = (p0, p1, p2, p3, u0, u1, v0, v1, v2, v3) => {
      P.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
      UV.push(u0, v0, u1, v1, u1, v2, u0, v0, u1, v2, u0, v3);
    };
    for (const t of mauerTeile) {
      const c = t.c;
      P = t.kappe ? posK : pos; UV = t.kappe ? uvK : uv;
      for (let i = 0; i < 4; i++) {                       // Seiten
        const j = (i + 1) % 4, L = Math.hypot(c[j][0] - c[i][0], c[j][1] - c[i][1]) / 1.6;
        quad([c[i][0], t.lo[i], c[i][1]], [c[j][0], t.lo[j], c[j][1]], [c[j][0], t.hi[j], c[j][1]], [c[i][0], t.hi[i], c[i][1]],
          0, L, t.lo[i] / 1.6, t.lo[j] / 1.6, t.hi[j] / 1.6, t.hi[i] / 1.6);
      }
      quad([c[0][0], t.hi[0], c[0][1]], [c[1][0], t.hi[1], c[1][1]], [c[2][0], t.hi[2], c[2][1]], [c[3][0], t.hi[3], c[3][1]],
        0, 0.6, 0, 0, 0.5, 0.5);                           // Mauerkrone
      const xs = c.map(p => p[0]), zs = c.map(p => p[1]);
      const lo = Math.min(...t.lo), hi = Math.max(...t.hi);
      const o = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs),
        minY: lo, maxY: hi, top: hi - lo, poly: c.flat() };
      obstacles.push(o); mauerStuecke.push(o);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ map: mauerTextur(), color: '#a39e98', side: THREE.DoubleSide, shadowSide: THREE.BackSide });   // graubraun wie auf den Fotos
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'stuetzmauern'; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.dispose = () => { g.dispose(); mat.dispose(); };
    mapGroup.add(mesh); worldColliders.push(mesh);
    if (posK.length) {
      const gk = new THREE.BufferGeometry();
      gk.setAttribute('position', new THREE.Float32BufferAttribute(posK, 3));
      gk.computeVertexNormals();
      const mk = new THREE.MeshLambertMaterial({ color: '#7d786f', side: THREE.DoubleSide, shadowSide: THREE.BackSide });   // BackSide: keine Schattenstreifen auf der Platte
      const kappen = new THREE.Mesh(gk, mk);
      kappen.name = 'mauerkappen'; kappen.castShadow = true; kappen.receiveShadow = true;
      kappen.userData.dispose = () => { gk.dispose(); mk.dispose(); };
      mapGroup.add(kappen); worldColliders.push(kappen);
    }
  }
  if (D._kirchplatz) kirchplatzMeshes(D._kirchplatz, H, mapGroup, D.lb);
  const inMauer = (x, z) => mauerStuecke.some((o) => x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ && pointInPoly(x, z, o.poly));

  // ---------- Bäume (echte Standorte, Kronenfarbe aus dem Luftbild), je Kachel zu einem Mesh gebacken ----------
  D.geo ||= {
    leafHi: indexedSphere(new THREE.IcosahedronGeometry(1, 1)),    // nahe Kronen: 80 Dreiecke
    leafLo: indexedSphere(new THREE.IcosahedronGeometry(1, 0)),    // ferne Kronen: 20 Dreiecke, weich schattiert
    cone: new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0),
    trunk: new THREE.CylinderGeometry(0.14, 0.22, 1, 5, 1, true).translate(0, 0.5, 0),
    trunkHit: new THREE.CylinderGeometry(0.2, 0.25, 1, 5).translate(0, 0.5, 0),
  };
  /**
   * Bäume stehen nicht auf Bürgersteig, gepflastertem Vorplatz oder Straße, auch nicht mit dem Fuß des Stamms (der ist bei den
   * Laubbäumen von tree-pack.js rund ein Zehntel der Höhe dick) und auf keiner Treppe: sie rücken bis zu 3 m zur Seite, sonst fallen sie weg (→ null).
   * (Sven, 23.12.2026: „die bäume sind auch nicht auf den bürgersteigen oder auf der straße“)
   */
  const vomGehweg = (t) => {
    if (!geh) return t;
    const fuss = (t[3] < 0.24 * t[2] ? 0.04 : 0.09) * Math.max(2.8, t[2]) + 0.15;
    const steht = (x, z) => {
      if (geh.hoehe(x, z) || aufFahrbahn(x, z, fuss, -1, true) || treppen?.aufTreppe(x, z, fuss + 0.14)) return false;
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, px = x + Math.cos(a) * fuss, pz = z + Math.sin(a) * fuss; if (geh.hoehe(px, pz) || geh.ohneLinie(px, pz)) return false; }
      return true;
    };
    if (steht(t[0], t[1])) return t;
    for (let r = 0.5; r <= 3; r += 0.5) for (let k = 0; k < 16; k++) {
      const x = t[0] + Math.cos(k / 16 * Math.PI * 2) * r, z = t[1] + Math.sin(k / 16 * Math.PI * 2) * r;
      if (steht(x, z) && !insideBuilding(x, z, 0.4 + fuss * 0.5)) return [x, z, ...t.slice(2)];
    }
    return null;
  };
  /** Wo der Baum am Ende steht (null = gar nicht). Das Suchen braucht Zeit, darum wird die fertige Liste aufgehoben */
  const baumPlatz = (roh) => {
    if (much && nachbarn?.BAUM_WEG?.has(roh[0] + ',' + roh[1])) return null;       // steht als schlanke Linde in much-gehweg76.js
    const t = [...(much && !KP_BAEUME.some(([a, b]) => roh[0] === a && roh[1] === b) ? vomGehweg(roh) : roh) || []];
    if (!t.length) return null;
    const mitte = much ? gruen?.baumAufInsel(roh[0], roh[1]) : undefined;      // auf den kleinen Kreiseln steht der Baum in der Mitte
    if (mitte === null) return null;
    if (mitte) { t[0] = mitte[0]; t[1] = mitte[1]; }
    const [x, z] = t;
    if (much && MUCH_OHNE_BAUM.some(([a, b]) => Math.abs(roh[0] - a) < 0.5 && Math.abs(roh[1] - b) < 0.5)) return null;
    if (much && inTiefgarage(x, z)) return null;          // Rampe und Blumenbeet hinter Schulstraße 16
    if (wasser?.ohneBaum(roh[0], roh[1])) return null;    // Stämme im Bach und auf Brücken
    if (nachbarn?.nachbarnOhneBaum(x, z)) return null;    // steht in einem Vorbau, der im amtlichen Modell fehlt (much-nachbarn.js)
    if (insideBuilding(x, z, 0.3) || aufFahrbahn(x, z, 0.8, -1, true) || inMauer(x, z)) return null;       // kein Baum auf der Fahrbahn
    if (D._kirchplatz && Math.abs(x - 375) < 120 && Math.abs(z + 15) < 120 && aufKirchweg(D._kirchplatz, x, z)) return null;
    return t;
  };
  const baeume = gemerkt?.baeume || [];
  if (!gemerkt?.baeume) {
    for (const roh of meta.trees || []) {
      const t = baumPlatz(roh); if (t) baeume.push(t);
      if (!(await luft())) return null;
    }
    vorrat?.kopf('baeume', baeume);
  }
  gemerkt = null;
  for (const t of baeume) {
    const [x, z, h] = t, tl = kachelAn(x, z);
    (t[3] < 0.24 * h ? tl.nadel : tl.laub).push(t);
    if (within({ minX: x, maxX: x, minZ: z, maxZ: z }, 1)) {
      const gy = H(x, z), r = much ? 0.35 : stammDicke(h, t[3]);
      const poly = much ? undefined : Array.from({ length: 16 }, (_, i) => (i % 2 ? z + Math.sin((i - 1) * Math.PI / 8) * r : x + Math.cos(i * Math.PI / 8) * r));      // Achteck, x und z abwechselnd
      obstacles.push({ poly: poly && U.signedArea(poly) > 0 ? U.reverseRing(poly) : poly, minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: gy - 1, maxY: gy + h, top: Math.max(3, h * 0.4) });
    }
  }
  const qt = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 }, trunkCol = new THREE.Color('#5a4330');
  // Kronenfarbe aus dem Luftbild, auf plausible Laubtöne begrenzt (Blutbuchen dürfen rot bleiben).
  // rgb: vorher gesicherte Farbe (meta.trees[i][4], tools/luftbild_putzen.py), weil im geputzten Luftbild an der
  // Stelle der Krone jetzt Boden ist; ohne sie aus dem Luftbild.
  const aerial = (x, z, rgb) => (rgb !== undefined || !lb.farbe ? col.setHex(rgb ?? 0x4d6138, THREE.SRGBColorSpace) : lb.farbe(x, z, col));
  const kronenTon = (x, z, rgb) => {
    aerial(x, z, rgb);
    col.getHSL(hsl, THREE.SRGBColorSpace);
    const reddish = (hsl.h > 0.85 || hsl.h < 0.04) && hsl.s > 0.18;
    const h = reddish ? hsl.h : (hsl.h > 0.13 && hsl.h < 0.45 ? hsl.h : 0.26);
    return new THREE.Color().setHSL(h, THREE.MathUtils.clamp(hsl.s * 1.25, reddish ? 0.25 : 0.32, 0.62),
      THREE.MathUtils.clamp(hsl.l, 0.2, 0.34), THREE.SRGBColorSpace);
  };
  const leafTintFromAerial = (x, z, rgb) => {
    aerial(x, z, rgb);
    col.getHSL(hsl, THREE.SRGBColorSpace);
    const lMul = THREE.MathUtils.lerp(0.84, 1.06, THREE.MathUtils.clamp((hsl.l - 0.16) / 0.2, 0, 1));
    const warm = hsl.h < 0.24 ? 1.05 : 0.94;
    return new THREE.Color().setRGB(lMul * warm, lMul, lMul * 0.92);
  };
  /** Bäume einer Kachel in g: nah texturierte Modelle (cTreePack), fern grobe Kronen in einem Mesh. → Stufen für tick und Aufräumen */
  const baeumeBauen = async (t, g) => {
    const rr = U.mulberry32(seedOf('baum' + t.key)), lo = [], hi = [], stamm = [], hiItems = [];
    for (const [x, z, h, r, rgb] of t.laub) {
      const ry = Math.max(0.8, Math.min(r * 0.9, (h - 2.6) / 2));   // Krone erst ab ~2,6 m
      qt.setFromAxisAngle(up, rr() * Math.PI * 2);
      const m4 = new THREE.Matrix4().compose(v.set(x, H(x, z) + h - ry, z), qt, s.set(r, ry, r));
      const c = kronenTon(x, z, rgb);
      lo.push({ geo: D.geo.leafLo, m4, col: c });
      if (cTreePack) {
        const variant = cTreePack.leafy[Math.floor(rr() * cTreePack.leafy.length)];
        const sy = Math.max(2.8, h);
        const sxz = sy * THREE.MathUtils.clamp(r / Math.max(0.8, variant.crownRatio * sy), 0.72, 1.05);
        hiItems.push({
          variant,
          matrix: new THREE.Matrix4().compose(v.set(x, H(x, z) - 0.18, z), qt, s.set(sxz, sy, sxz)),
          leafColor: leafTintFromAerial(x, z, rgb),
        });
      } else hi.push({ geo: D.geo.leafHi, m4, col: c });
    }
    for (const [x, z, h, r, rgb] of t.nadel) {
      const part = { geo: D.geo.cone, m4: new THREE.Matrix4().compose(v.set(x, H(x, z) + h * 0.22, z), qt.identity(), s.set(r * 1.15, h * 0.8, r * 1.15)), col: kronenTon(x, z, rgb) };
      lo.push(part);
      if (cTreePack) {
        const variant = cTreePack.conif[Math.floor(rr() * cTreePack.conif.length)];
        const sy = Math.max(3.0, h);
        const sxz = sy * THREE.MathUtils.clamp(r / Math.max(0.7, variant.crownRatio * sy), 0.75, 1.05);
        qt.setFromAxisAngle(up, rr() * Math.PI * 2);
        hiItems.push({
          variant,
          matrix: new THREE.Matrix4().compose(v.set(x, H(x, z) - 0.18, z), qt, s.set(sxz, sy, sxz)),
          leafColor: leafTintFromAerial(x, z, rgb),
        });
      } else hi.push(part);
    }
    if (!(await luft())) return null;
    for (const [x, z, h, r] of [...t.laub, ...t.nadel]) {   // Stämme-Hüllen für Treffer & (falls ohne C-Pack) nahe LOD
      const th = Math.max(2.8, h * (much ? 0.45 : 0.6)), rad = much ? 0.7 + r * 0.12 : stammDicke(h, r) / 0.22;
      const m4 = new THREE.Matrix4().compose(v.set(x, H(x, z) - 0.2, z), qt.identity(), s.set(rad, th, rad));
      if (!cTreePack) hi.push({ geo: D.geo.trunk, m4, col: trunkCol });
      stamm.push(m4);
    }
    const gLo = bakeParts(lo), gHi = cTreePack ? null : bakeParts(hi);
    const mesh = new THREE.Mesh(gLo, D.mat.trees);
    mesh.castShadow = !cTreePack;
    g.add(mesh);
    // Stämme auf der Spielfläche fangen Kugeln: unsichtbare Hüllen (werden nie gezeichnet)
    if (within({ minX: t.x0, maxX: t.x1, minZ: t.z0, maxZ: t.z1 }, 8)) {
      const im = new THREE.InstancedMesh(D.geo.trunkHit, D.mat.hull, stamm.length);
      stamm.forEach((m4, i) => im.setMatrixAt(i, m4));
      im.computeBoundingSphere(); im.name = 'trunks';
      treffer.dazu(im, { minX: t.x0 - 1, maxX: t.x1 + 1, minZ: t.z0 - 1, maxZ: t.z1 + 1 });
    }
    return { mesh, lo: gLo, hi: gHi, nah: hiItems.length ? hiItems : null, dispose: () => { gLo.dispose(); gHi?.dispose(); } };
  };

  // ---------- Häuser- und Baumkacheln als Aufträge: Wände + Dächer in einem Mesh ----------
  for (const t of kacheln.values()) {
    const a = { x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1, muss: t.muss, baum: null, bauen: async () => {
      const g = new THREE.Group(), weg = [];
      g.name = 'kachel';
      g.userData.dispose = () => { for (const f of weg) f(); };
      if (t.haeuser.length) {
        const name = 'haus_' + t.key, mat = lb.haus(t.x0, t.z0, t.x1, t.z1), alt = t.muss ? null : await vorrat?.teil(name);      // Kacheln mit Läden bauen auch die Ladenfronten: immer frisch
        let m;
        if (alt) {
          m = alt.netz && netzRein(alt.netz, mat);
          for (const [ecken, daten] of alt.huellen) huelleDazu(ecken, daten);
          for (const s of alt.tritte) tritte?.wieder(s);
        } else {
          const buf = new TBuf(true), aufheben = vorrat && !t.muss;
          if (aufheben) { huellen = []; if (tritte) tritte.merkt = []; }
          for (const h of t.haeuser) {
            try { hausBauen(h, buf); }
            catch (err) { hangEbene = false; buf.door = 0; buf.doorReq = null; console.warn('Haus übersprungen:', h.b.id, err); }
            if (!(await luft())) return null;
          }
          m = buf.mesh(mat);
          if (aufheben) { vorrat.dazu(name, { netz: m && netzRaus(m), huellen, tritte: tritte?.merkt || [] }, !hinten); huellen = null; if (tritte) tritte.merkt = null; }
        }
        if (m) { g.add(m); weg.push(() => m.geometry.dispose()); }
        if (!(await luft())) return null;
      }
      if (t.laub.length || t.nadel.length) {
        const b = await baeumeBauen(t, g);
        if (!b) return null;
        a.baum = b; weg.push(b.dispose);
      }
      t.haeuser = t.laub = t.nadel = [];                 // Rohdaten freigeben
      return g;
    } };
    auftraege.push(a);
  }
  // ---------- Bürgersteige (Sven, 23.12.): Felder von 320 m ----------
  if (geh) {
    try {
      const gw = geh.felder(park ? (x, z) => park.parkHoehe(x, z) ?? Hd(x, z) : Hd);
      aufraeumen.push(gw.dispose);
      for (const [nr, f] of gw.liste.entries()) {
        auftraege.push({ ...f, bauen: async () => {
          try { return await ausVorrat('gehweg_' + nr, (n) => gw.mats[n.replace('buergersteig_', '')], () => f.bauen(luft)); }
          catch (err) { console.warn('Bürgersteige übersprungen:', err); return null; }
        } });
      }
    } catch (err) { console.warn('Bürgersteige übersprungen:', err); }
  }

  // ---------- Bäche, Teiche und Brücken (Sven, 23.12.: „da fehlen die Brücken, eigentlich läuft da Wasser lang“) ----------
  let wasserTick = null;
  if (wasser) {
    try {
      const w = wasser.bauen(H);
      aufraeumen.push(w.dispose);
      for (const f of w.liste) {
        auftraege.push({ ...f, bauen: async () => {
          try { return await f.bauen(luft); }
          catch (err) { console.warn('Bach übersprungen:', err); return null; }
        } });
      }
      for (const { mesh, box } of w.treffer) treffer.dazu(mesh, box);
      for (const o of w.obstacles) { if (U.signedArea(o.poly) > 0) o.poly = U.reverseRing(o.poly); obstacles.push(o); }
      wasserTick = w.tick;
    } catch (err) { console.warn('Bäche und Brücken übersprungen:', err); }
  }

  // ---------- Erster Teil: alles rund um den Start und alle Läden ----------
  const spaeter = [], erst = [];
  for (const a of auftraege) { a.d = abstandZu(a, start.x, start.z); (!gross || a.muss || a.d < NAHBAU ? erst : spaeter).push(a); }
  erst.sort((a, b) => a.d - b.d);
  melde(0.5);
  for (const [i, a] of erst.entries()) {
    melde(0.5 + 0.12 * i / erst.length);
    try { if (!(await ausfuehren(a))) return null; }
    catch (err) { console.warn('Stück der Karte übersprungen:', err); }      // ein Fehler darin kostet nur dieses Stück
  }

  // ---------- Ladenfronten (Much): ein zusätzlicher Draw-Call, in der Reihenfolge der Häuserliste (wie im gebackenen Bild) ----------
  shopFronts.sort((a, b) => a.nr - b.nr);
  const shopMesh = shopFrontMesh(D, shopFronts, fronten);
  if (shopMesh) mapGroup.add(shopMesh);
  // ---------- Wahrzeichen in Much (Kirchturm, Kugelbrunnen): ein Draw-Call ----------
  if (much) {
    const landmarks = buildMuchLandmarks(H, D.mat.hull, D.buildings.find((b) => b.t));
    mapGroup.add(landmarks.mesh);
    worldColliders.push(landmarks.hull); aufraeumen.push(() => landmarks.hull.geometry.dispose());
    for (const o of landmarks.obstacles) {
      const ring = U.signedArea(o.poly) > 0 ? U.reverseRing(o.poly) : o.poly;
      obstacles.push({ ...o, poly: ring });
    }
    tallBuildings.push(landmarks.tall);
    const muchCustom = buildMuchCustomStructures(H);
    if (muchCustom) mapGroup.add(muchCustom);
    // Aral-Tankstelle: Tankdach, Zapfinseln, Glasfront (der Laden selbst steht oben bei den Häusern)
    const tanke = buildMuchTankstelle(H, D.mat.hull);
    mapGroup.add(tanke.group);
    worldColliders.push(tanke.hull);
    for (const o of tanke.obstacles) {
      if (o.poly && U.signedArea(o.poly) > 0) o.poly = U.reverseRing(o.poly);
      obstacles.push(o);
    }
    // Schulstraße 16–20: Tor mit Mauerpfeilern, grüne Zäune, Balkongeländer und rote Einbuchtung an Nr. 20, Carport-Holz
    mapGroup.add(schul.group);
    for (const o of schul.obstacles) {
      if (o.poly && U.signedArea(o.poly) > 0) o.poly = U.reverseRing(o.poly);
      obstacles.push(o);
    }
    // Schulhof der Gesamtschule gegenüber: Hecken (1 m) und Treppen zur Schule hinunter
    const hof = buildSchulhof(H);
    mapGroup.add(hof.group);
    for (const o of hof.obstacles) obstacles.push(o);
    if (!(await luft())) return null;
    // Spielplätze, Bushaltestellen (Sven, 23.12.): was auf dem Gehweg steht, steht auf dem Pflaster
    const Hb = geh ? (x, z) => Hd(x, z) + geh.hoehe(x, z) : Hd;
    const maerkte = D.maerkte?.da.length ? [(h) => D.maerkte.bauen(h, D.maerkte.da)] : [];     // Schilder, Fahnen, Balken, Hecken an den Märkten
    const bauten = [...(D.ausstattung?.bauten || []), ...maerkte];
    for (const [i, bauen] of bauten.entries()) {
      const nr = bauen === D.ausstattung?.nachbarn?.buildNachbarn;      // die Häuser nach Fotos: beim ersten Besuch das Meiste
      if (!nr) melde(0.62 + 0.06 * i / bauten.length);
      try {
        const teil = await bauen(Hb, H, lb, { luft, melde: (f) => { if (nr) melde(0.68 + 0.3 * f); } });
        mapGroup.add(teil.group);
        for (const t of teil.treffer || []) {              // Trefferhüllen einzeln gebauter Häuser (much-nachbarn.js)
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.computeBoundingBox(); g.computeBoundingSphere();
          const hm = new THREE.Mesh(g, D.mat.hull), k = g.boundingBox; hm.name = 'building'; hm.userData = { id: t.id, addr: t.addr, street: t.street, nr: t.nr };
          treffer.dazu(hm, { minX: k.min.x, maxX: k.max.x, minZ: k.min.z, maxZ: k.max.z });
        }
        for (const o of teil.obstacles) {
          if (o.poly && U.signedArea(o.poly) > 0) o.poly = U.reverseRing(o.poly);
          obstacles.push(o);
        }
      } catch (err) { console.warn('Much-Ausstattung übersprungen:', err); }
      if (!(await luft())) return null;
    }
  }

  // ---------- Bauzaun als Spielgrenze (folgt dem Gelände), in Stücken von 40 Feldern ----------
  {
    const seiten = [bMinZ, bMaxZ, bMinX, bMaxX].map(() => []);
    for (let s = bMinX + 1.75; s < bMaxX; s += 3.5) {
      [bMinZ, bMaxZ].forEach((zEdge, k) => { if (!insideBuilding(s, zEdge, 0.3)) seiten[k].push({ x: s, z: zEdge, rot: 0 }); });
    }
    for (let s = bMinZ + 1.75; s < bMaxZ; s += 3.5) {
      [bMinX, bMaxX].forEach((xEdge, k) => { if (!insideBuilding(xEdge, s, 0.3)) seiten[2 + k].push({ x: xEdge, z: s, rot: Math.PI / 2 }); });
    }
    const m4 = new THREE.Matrix4(), dreh = new THREE.Quaternion(), wo = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (const seite of seiten) for (let von = 0; von < seite.length; von += 40) {
      const posts = seite.slice(von, von + 40);
      const panels = new THREE.InstancedMesh(G.panel, M.fence, posts.length);
      const feet = new THREE.InstancedMesh(G.foot, M.fenceFoot, posts.length * 2);
      posts.forEach((p, i) => {
        dreh.setFromAxisAngle(up, p.rot);
        const dx = Math.cos(p.rot) * 1.75, dz = -Math.sin(p.rot) * 1.75;
        const ya = H(p.x - dx, p.z - dz), yb = H(p.x + dx, p.z + dz);
        panels.setMatrixAt(i, m4.compose(wo.set(p.x, Math.min(ya, yb) - 0.05, p.z), dreh, one));
        feet.setMatrixAt(i * 2, m4.compose(wo.set(p.x - dx, ya, p.z - dz), dreh, one));
        feet.setMatrixAt(i * 2 + 1, m4.compose(wo.set(p.x + dx, yb, p.z + dz), dreh, one));
      });
      panels.castShadow = true; panels.computeBoundingSphere(); feet.computeBoundingSphere();
      const g = new THREE.Group(), xs = posts.map((p) => p.x), zs = posts.map((p) => p.z);
      g.name = 'bauzaun';
      g.add(panels, feet); mapGroup.add(g); festsetzen(g);
      stuecke.push({ g, x0: Math.min(...xs) - 2, z0: Math.min(...zs) - 2, x1: Math.max(...xs) + 2, z1: Math.max(...zs) + 2, baum: null, gezeigt: true });
      aufraeumen.push(() => { panels.dispose(); feet.dispose(); });
    }
    if (!(await luft())) return null;
  }

  // ---------- Spawn: freie Stelle auf einer Straße nahe der Mitte ----------
  const blocked = (x, z, r) => {
    for (const o of obstacles) {
      if (x < o.minX - r || x > o.maxX + r || z < o.minZ - r || z > o.maxZ + r) continue;
      if (!o.poly || pointInPoly(x, z, o.poly) || closestOnPoly(x, z, o.poly, _cp).d2 < r * r) return true;
    }
    return insideBuilding(x, z, r);
  };
  let spawn = null, bestD = Infinity;
  const [shx, shz] = osm.spawnHint || [0, 0];         // gewünschter Startpunkt (z. B. Kirchplatz), sonst die Mitte
  // Mit spawnStreet nur auf Straßen dieses Namens suchen. Gibt es keine, dann wie bisher auf allen.
  const named = osm.spawnStreet ? osm.roadLines.filter((l) => l.name === osm.spawnStreet) : [];
  for (const l of (named.length ? named : osm.roadLines)) {
    const p = l.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, len = Math.hypot(dx, dz) || 1e-6;
      for (let s = 0; s <= len; s += 2) {
        const x = ax + dx * s / len, z = az + dz * s / len;
        if (x < bMinX + 8 || x > bMaxX - 8 || z < bMinZ + 8 || z > bMaxZ - 8) continue;
        const d = Math.hypot(x - shx, z - shz) + (l.main ? 0 : 6);
        if (d < bestD && !blocked(x, z, 1.3)) { bestD = d; spawn = { x, z }; }
      }
    }
  }
  if (!spawn) spawn = { x: 0, z: 0 };
  // Blick zum vorgegebenen Ziel (spawnLook), sonst zum höchsten Gebäude in der Nähe des Starts, sonst zur Mitte
  const nearTall = tallBuildings.filter(b => Math.hypot(b.c[0] - spawn.x, b.c[1] - spawn.z) < 160).sort((a, b) => b.h - a.h)[0];
  const look = osm.spawnLook || (nearTall ? nearTall.c : [0, 0]);
  const ldx = look[0] - spawn.x, ldz = look[1] - spawn.z;
  spawn.yaw = Math.hypot(ldx, ldz) > 1 ? Math.atan2(-ldx, -ldz) : Math.PI;

  // ---------- Je Bild: Luftbild, Gelände, Stücke der Karte und Baumkronen nach dem Abstand zur Kamera ----------
  /** Ein Stück zum ersten Mal zeigen: es wird einmal auch außerhalb des Blickfelds gezeichnet und liegt dann auf der Grafikkarte. */
  const ersteZeichnung = (g) => g.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.onAfterRender = () => { o.frustumCulled = true; delete o.onAfterRender; };
  });
  // Die texturierten Bäume richten sich nach der Kamera, mit der wirklich gezeichnet wird (Drohne, dritte Person): darum erst vor dem Bild
  const baumNah = []; let baumMarke = 0;
  if (cTreePack) {
    const feld = baumfeld(cTreePack), szene = mapGroup.parent, vorBild = (_r, _s, cam) => { if (cam.isPerspectiveCamera && feld.group.parent) feld.tick(cam, baumNah, baumMarke); };
    mapGroup.add(feld.group); szene.onBeforeRender = vorBild; aufraeumen.push(() => { if (szene.onBeforeRender === vorBild) szene.onBeforeRender = () => {}; feld.dispose(); });
  }
  const tick = (cam, erstesBild = false) => {
    const px = ort.x = cam.position.x, pz = ort.z = cam.position.z;
    lb.tick(px, pz);
    boden.tick(px, pz, erstesBild === true);
    wasserTick?.();
    gras?.tick(cam, erstesBild === true);
    baumNah.length = 0; let marke = 0;
    let neu = null, dNeu = SICHT;                    // höchstens ein neues Stück je Bild, das nächste zuerst
    for (const k of stuecke) {
      const d = abstandZu(k, px, pz);
      if (k.gezeigt) k.g.visible = d < SICHT;
      else if (d < dNeu) { neu = k; dNeu = d; }
      if (!k.baum) continue;
      const { mesh, nah, hi, lo } = k.baum, isHi = d < TREE_HI;
      if (nah) { mesh.visible = !isHi; if (isHi && k.gezeigt) { baumNah.push(nah); marke = (marke * 31 + k.x0 * 7 + k.z0) % 1e9; } }
      else { const g = isHi && hi ? hi : lo; if (mesh.geometry !== g) mesh.geometry = g; }
    }
    baumMarke = marke;
    if (neu) { neu.gezeigt = true; ersteZeichnung(neu.g); neu.g.visible = true; }
  };
  await lb.umgebung(start.x, start.z, BOGEN_START);
  if (!isActive()) return null;
  tick({ position: new THREE.Vector3(start.x, 0, start.z) }, true);
  const bodenNeu = boden.mitschrift();
  if (bodenNeu) vorrat?.kopf('boden', bodenNeu);

  // ---------- Der Rest im Hintergrund, vom Spieler aus nach außen ----------
  const weiterbauen = async () => {
    hinten = true;
    const t0 = performance.now(), n = spaeter.length;
    if (await luft()) boden.belagDa(); else return;
    while (spaeter.length) {
      meldeRest(1 - spaeter.length / n);
      if (!(await luft())) return;
      let k = 0, dk = Infinity;
      spaeter.forEach((a, i) => { const d = abstandZu(a, ort.x, ort.z); if (d < dk) { dk = d; k = i; } });
      const [a] = spaeter.splice(k, 1);
      eilig = dk < 160;                                // z. B. nach einem Sprung zu einem weit entfernten Startpunkt
      try { if (!(await ausfuehren(a))) return; }
      catch (err) { console.warn('Stück der Karte übersprungen:', err); }
    }
    console.log(`🏔️ "${loc.label}": die übrigen ${n} Stücke sind nach ${((performance.now() - t0) / 1000).toFixed(1)} s fertig.`);
    if (ctx.imSpiel?.()) vorrat?.ablegen(isActive); else await vorrat?.ablegen(isActive, 0);      // hinter dem Ladebalken gleich, beim Spielen erst nach einer Pause
  };
  /** Liegt alles schon auf der Grafikkarte (uploadMapGeometry in main.js), muss nichts mehr einzeln nachkommen */
  const allesOben = () => { for (const k of stuecke) k.gezeigt = true; };

  mapGroup.visible = true;                            // erst jetzt: bis hierher war die fertige Karte unsichtbar
  if (setTerrain) setTerrain(Hs);
  if (setTick) setTick(tick);
  console.log(`🏔️ NRW-Kulisse "${loc.label}": ${count} LoD2-Gebäude, ${(meta.trees || []).length} Bäume, ${kacheln.size} Kacheln, ${erst.length} von ${auftraege.length} Stücken gebaut, ` +
    `Gelände ${T.nx - 1} × ${T.nz - 1} m, Spielfläche ${bMaxX - bMinX} × ${bMaxZ - bMinZ} m.`);
  melde(1);
  const rest = spaeter.length ? weiterbauen().catch((err) => console.warn('Rest der Karte:', err)).finally(() => meldeRest(1)) : Promise.resolve();
  const W = lb.weit.lage, B = lb.mitte?.lage;
  const kartenbild = (tex, L, kopfueber, datei) => ({ image: tex.image, x0: L.x0, z0: L.z0, x1: L.x0 + L.b, z1: L.z0 + L.t, kopfueber, karte: datei && loc.nrw + datei });
  return { spawn, isFree: (x, z, r = 1) => !blocked(x, z, r) && !wasser?.imWasser(x, z, r), terrainAt: Hs, decke: lauf?.decke, tick, rest, allesOben,
    mapLayers: [kartenbild(lb.weit.tex, W, lb.weit.kopfueber, loc.karte), ...(B ? [kartenbild(lb.mitte.bild, B, lb.mitte.kopfueber, null)] : [])],   // Luftbild für die Karte (N)
    roads: osm.roadLines, kreisel: osm.kreiselInseln || [],
    shops: [...(shopMesh ? shopMesh.userData.shops : []), ...(D.ausstattung?.nachbarn?.LAEDEN || [])] };       // gemalte Fronten und einzeln gebaute Häuser
}
