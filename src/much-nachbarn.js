/**
 * Häuser in Much, die nach Svens Fotos einzeln gebaut sind (ab 24.12.2026). Jedes Haus steht in einer eigenen Datei und liefert
 *   { name, felder, malen(feld), umbauen(haeuser, gauben) → Haus oder false, bauen(B, H), gelaende(D), hoehe(x, z) }
 * (die letzten beiden nur, wenn nötig; fern, west, zeith, mitte, nord und hinten: true = eigenes Netz). Alle übrigen zusammen benutzen einen Baukasten und einen Bilderbogen (much-hausbau.js), also je Stoff ein Netz.
 *
 *   nachbarnUmbauen(haeuser, gauben)  nimmt aus dem amtlichen Modell heraus, was hier gezeichnet wird
 *   nachbarnGelaende(D)               kleine Änderungen am Geländeraster
 *   nachbarnHoehe(x, z)               Laufhöhe auf Stufen und Podesten, sonst null
 *   buildNachbarn(Hb, H)              → { group, obstacles, treffer: [{ id, addr, street, nr, p }] }
 */
import * as THREE from 'three';
import { holen, kartenStand, merken } from './kartenspeicher.js?v=3';
import { Bilderbogen, baukasten, zusammensetzen } from './much-hausbau.js?v=5';
import haus32 from './much-haus32.js?v=5';
import baecker from './much-baecker.js?v=5';
import haus24 from './much-haus24.js?v=3';
import haus26 from './much-haus26.js?v=3';
import haus58 from './much-haus58.js?v=4';
import haus59 from './much-haus59.js?v=3';
import haus61 from './much-haus61.js?v=3';
import haus62 from './much-haus62.js?v=3';
import haus63 from './much-haus63.js?v=3';
import haus62a from './much-haus62a.js?v=3';
import { touristinfo, lindenweg3, scheune, gelbes } from './much-hinten.js?v=5';
import { lindenweg1, lindenweg1a, lindenweg3giebel, hofsberg2 } from './much-hinter28.js?v=5';
import { hofsberg4, hofsberg6, hofsberg8 } from './much-hofsberg.js?v=4';
import { dach28 } from './much-dach28.js?v=5';
import { hofsberg3 } from './much-hofsberg3.js?v=4';
import { hofsberg7, garage7, hecke7, talstrasse2 } from './much-hofsberg7.js?v=4';
import friedhof from './much-friedhof.js?v=1';
import haus64 from './much-haus64.js?v=3';
import { bilder } from './much-strasse.js?v=3';
import { lindenhof, hotel, adamsscheune } from './much-linden.js?v=3';
import { haus22, haus24vorn } from './much-haus22.js?v=3';
import { adamsweg3, adamsweg1, gartenhuette } from './much-adamsweg.js?v=4';
import { lindenweg, garagen } from './much-lindenweg.js?v=4';
import penny from './much-penny.js?v=3';
import norma from './much-norma.js?v=3';
import schmidt from './much-schmidt.js?v=3';
import haupt74 from './much-haupt74.js?v=3';
import haupt72 from './much-haupt72.js?v=3';
import haupt76a from './much-haupt76a.js?v=3';
import haupt76 from './much-haupt76.js?v=3';
import gehweg76 from './much-gehweg76.js?v=4';
import zeit2 from './much-zeit2.js?v=3';
import zeithstrasse from './much-zeithstrasse.js?v=4';
import haupt56 from './much-haupt56.js?v=3';
import haupt54 from './much-haupt54.js?v=4';
import haupt50 from './much-haupt50.js?v=4';
import haupt48 from './much-haupt48.js?v=4';
import haupt44 from './much-haupt44.js?v=3';
import haupt44v from './much-haupt44v.js?v=3';
import haupt42 from './much-haupt42.js?v=3';
import haupt40 from './much-haupt40.js?v=3';
import haupt38 from './much-haupt38.js?v=4';
import haupt36 from './much-haupt36.js?v=3';
import haupt34 from './much-haupt34.js?v=4';
import { nordbilder } from './much-nord.js?v=4';
import nord29 from './much-nord29.js?v=4';
import nord31 from './much-nord31.js?v=3';
import nord27 from './much-nord27.js?v=4';
import nord25 from './much-nord25.js?v=3';
import nord23 from './much-nord23.js?v=3';
import nord21 from './much-nord21.js?v=4';
import nord33 from './much-nord33.js?v=3';
import nord19 from './much-nord19.js?v=5';
import nord17, { nord15 } from './much-nord17.js?v=6';
import nord13 from './much-nord13.js?v=3';
import hof18 from './much-hof18.js?v=3';
import linden18 from './much-linden18.js?v=3';
import { lindenbilder } from './much-lindenteile.js?v=4';
import { buecherei, buechereiFachwerk, linden16giebel, linden13, linden10, linden8 } from './much-linden-a.js?v=4';
import { kirchplatz4, linden5, blauscheune, kompsgasse1, rotetore } from './much-linden-b.js?v=4';
import { haupt43, haupt41, haupt39, haupt49, haupt37, haupt51, wokmei } from './much-nord37.js?v=9';
import { weisse51, weisse53 } from './much-nord51.js?v=6';
import { rathaus } from './much-rathaus.js?v=7';
import { haupt12, haetham } from './much-nord12.js?v=8';
import { platzbilder } from './much-platzteile.js?v=3';
import { haupt28 } from './much-haupt28.js?v=3';
import { kp3, kp2, kp4, kp5, kp6, kp7, kpPlatz } from './much-kirchplatz.js?v=4';
import { vrbank, neubau, neubau9, landfuxx } from './much-wirtz.js?v=4';
import { kruettenLinks, kruettenRechts, tattoo } from './much-kruettengasse.js?v=5';
const HAEUSER = [kruettenLinks, kruettenRechts, tattoo, vrbank, neubau, neubau9, landfuxx, platzbilder, haupt28, kp3, kp2, kp4, kp5, kp6, kp7, kpPlatz, baecker, haus32, haus26, haus24, haus58, haus59, haus61, haus62, haus62a, haus63, haus64, touristinfo, lindenweg3, scheune, lindenweg1, lindenweg1a, lindenweg3giebel, gelbes, hofsberg2, hofsberg4, hofsberg6, hofsberg8, dach28, hofsberg3, hofsberg7, garage7, hecke7, talstrasse2, friedhof, bilder, lindenhof, hotel, adamsscheune, haus22, haus24vorn, adamsweg3, adamsweg1, gartenhuette, lindenweg, garagen, penny, norma, schmidt, haupt74, haupt72, haupt76a, haupt76, gehweg76, zeit2, zeithstrasse, haupt56, haupt54, haupt50, haupt48, haupt44, haupt44v, haupt42, haupt40, haupt38, haupt36, haupt34, nordbilder, nord29, nord31, nord27, nord25, nord23, nord21, nord33, nord19, nord17, nord15, nord13, hof18, linden18, lindenbilder, buecherei, buechereiFachwerk, linden16giebel, linden13, linden10, linden8, kirchplatz4, linden5, blauscheune, kompsgasse1, rotetore, haupt43, haupt41, haupt39, haupt49, haupt37, haupt51, wokmei, haupt12, haetham, weisse51, weisse53, rathaus];
/**
 * Läden in diesen Häusern: Eingangsmarke (shops-interior.js) und Link (angebote.js) stehen 2,1 m vor center in Richtung normal. Bei gemalten Fronten
 * kommt die Liste aus much-shops.js, mit der gemalten Front verschwand dort auch der Eingang; hier steht deshalb die Tür des neuen Hauses.
 */
export const LAEDEN = [
  { name: 'Tres Puntos Tattoo', center: [317.1, -81.7], normal: [0.286, 0.958] },
  { name: 'VR-Bank Rhein-Sieg', center: [373.44, -73.31], normal: [-0.153, 0.988] },
  { name: 'VR-Bank Rhein-Sieg (links)', center: [368.08, -72.6], normal: [-0.147, 0.989] },
  { name: 'Burg-Apotheke', center: [374.8, -127.6], normal: [-0.738, 0.675] },
  { name: 'Bäckerei Müller', center: [384.3, -117.2], normal: [-0.738, 0.675] },
  { name: 'Landfuxx Much', center: [350.8, -121.6], normal: [0.993, 0.12] },
  { name: 'WIRGES Bad & Heizung', center: [241.8, -29.99], normal: [-0.02, -1] },
  { name: 'Musikschule Much', center: [353.1, -7.3], normal: [0.951, -0.309] },
  { name: 'Immobilien', center: [357.7, 0.75], normal: [0.368, -0.93] },
  { name: 'Eiscafé Il Paradiso', center: [371.65, 6.17], normal: [0.352, -0.936] },
  { name: 'creatives Wohnen', center: [383.2, 10.45], normal: [0.345, -0.939] },
  { name: 'Café-Bäckerei Heimann', center: [229.52, -24.39], normal: [-0.156, -0.988] },
  { name: 'Hirsch-Apotheke', center: [264.6, -36.54], normal: [0.036, -0.999] },
  { name: 'Rathaus-Grill', center: [52.64, -42.8], normal: [0.05, -0.999] },
  { name: 'Renani fashion trends', center: [71.45, -42.22], normal: [0.05, -0.999] },
  { name: "Ernsting's family", center: [148.19, -38.19], normal: [0.0605, -0.998] },
  { name: 'Billard-Vereinsheim', center: [171.94, -34.77], normal: [0.0552, -0.9985] },
  { name: 'Hazal Grill & Pizzeria', center: [201.35, -37.16], normal: [0.0324, -0.9995] },
  { name: 'Strick & Chic', center: [237.5, -48.5], normal: [-1, 0] },
  { name: 'Michael Klement GmbH (duo)', center: [261.95, -46.6], normal: [0.698, 0.716] },
  { name: 'Yoga & Pilates', center: [274.5, -46.4], normal: [-0.0141, 0.9999] },
  { name: 'Damen- und Herrenfriseur', center: [284.31, -46.73], normal: [-0.0565, 0.9984] },
  { name: 'Praxis Jan Grothaus', center: [295.17, -45.6], normal: [-0.0809, 0.9967] },
  { name: 'Gemeinde Much · Tourist-Information', center: [227.33, -52.23], normal: [-0.0319, 0.9995] },
  { name: 'Schublade', center: [324.98, -44.39], normal: [0.1587, 0.9873] },
  { name: 'GeschmackSache', center: [339.72, -52.73], normal: [0.9873, -0.1587] },
  { name: 'Kreissparkasse', center: [345.06, -60.31], normal: [0.1593, 0.9872] },
  { name: 'Metzgerei Fedder', center: [311.0, -44.59], normal: [-0.0403, 0.9992] },
  { name: 'Hauptstraße 12', center: [351.85, -36.1], normal: [0.0888, -0.996] },
  { name: 'Haetham Hair Style', center: [338.55, -36.77], normal: [0.0543, -0.9985] },
  { name: 'Wok Mei', center: [320.96, -36.27], normal: [0.107, -0.994] },
  { name: 'MEDO · Post & Kiosk', center: [126.4, -55.5], normal: [-0.045, 0.999] },
  { name: 'Fahrschule Neukirchen', center: [88.25, -55.18], normal: [-0.0535, 0.9986] },
  { name: 'Elektronik Haas', center: [142.4, -54.83], normal: [-0.0315, 0.9995] },
  { name: 'levanta', center: [150.5, -54.46], normal: [-0.0552, 0.9985] },
  { name: 'Friseur Hauptstraße 39', center: [159.9, -53.96], normal: [-0.0517, 0.9987] },
  { name: 'Gothaer · Glücklich', center: [185.59, -52.95], normal: [-0.0447, 0.999] },
  { name: 'Bioresonanzzentrum für Tiere', center: [71.97, -60.67], normal: [-0.0553, 0.9985] },
  { name: 'TintenPro · BIANGA', center: [52.0, -61.78], normal: [-0.0556, 0.9985] },
  { name: 'Goldschmiede Peter Stapf', center: [255.6, -45.79], normal: [-0.0142, 0.9999] },
];
const fertig = new Map();                                                // Haus → Eintrag aus dem amtlichen Modell

const jedes = (was, f) => { for (const h of HAEUSER) try { f(h); } catch (err) { console.warn(`${h.name}: ${was} übersprungen:`, err); } };
export function nachbarnUmbauen(haeuser, gauben) { jedes('Umbau', (h) => { const b = h.umbauen(haeuser, gauben); if (b) fertig.set(h, b); }); }
export function nachbarnGelaende(D) { jedes('Gelände', (h) => h.gelaende?.(D)); }
/** Wege aus OpenStreetMap ohne Asphalt: gepflasterte Höfe, die das Haus selbst zeichnet */
export const OHNE_ASPHALT = HAEUSER.flatMap((h) => h.ohneAsphalt || []);
/** Bäume, die dort nicht stehen können */
export const nachbarnOhneBaum = (x, z) => HAEUSER.some((h) => h.ohneBaum?.(x, z));
/** Bäume aus dem Luftbild ('x,z'), an deren Stelle ein Haus-Modul seine eigenen zeichnet (schlanke Linden in den Baumscheiben auf dem Gehweg) */
export const BAUM_WEG = new Set(HAEUSER.flatMap((h) => h.baumWeg || []));
const MIT_HOEHE = HAEUSER.filter((h) => h.hoehe);
export function nachbarnHoehe(x, z) { for (const h of MIT_HOEHE) { const y = h.hoehe(x, z); if (y !== null) return y; } return null; }

let geholt = null;
/** Gespeicherte Häuser schon laden und die Bilder entpacken, während die Karte noch am Gelände rechnet → { stand, alt, bilder } */
export function vorholen() {
  return geholt = (async () => {
    const stand = await kartenStand(), alt = stand && await holen('nachbarn', stand);
    try { return { stand, alt, bilder: alt && await Promise.all(alt.map((a) => a.bild && createImageBitmap(a.bild, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))) }; }
    catch { return { stand, alt: null, bilder: null }; }
  })();
}
/** Häuser mit fern: true (Krahmer Weg, 500 m weiter westlich) west: true (Hauptstraße ab Nr. 72 bis zum Kreisel) zeith: true (Allee Zeithstraße) mitte: true (Hauptstraße 34 bis 54) nord: true (Hauptstraße 13 bis 33, die ungerade Seite) und hinten: true (Lindenweg 1 und Hofsberg, hinter Nr. 28) und linden: true (Lindenstraße, Kirchstraße) bekommen eigene Netze und einen eigenen Bilderbogen, sie werden nur gezeichnet, wenn man hinsieht */
export async function buildNachbarn(Hb, H, _lb, hilfe) {
  const teile = [], { stand, alt, bilder } = await (geholt || vorholen()), neu = []; geholt = null;
  if (alt) {                                                              // schon einmal gerechnet: nur auspacken
    try {
alt.forEach((a, i) => teile.push({ ...zusammensetzen(a.name, a.stuecke, bilder[i] && bogenBild(bilder[i])), obstacles: a.obstacles, treffer: a.treffer }));
      for (const h of HAEUSER) if (fertig.has(h)) h.gespeichert?.(Hb, H);
      return zusammen(teile);
    } catch (err) { console.info('Gespeicherte Häuser passen nicht, sie werden neu gebaut:', String(err)); teile.length = 0; }
  }

  const n = HAEUSER.filter((h) => fertig.has(h)).length; let k = 0;
  for (const [name, wahl, hoch] of [['nachbarn', (h) => !h.fern && !h.west && !h.zeith && !h.mitte && !h.nord && !h.hinten && !h.linden && !h.platz, 4096], ['nachbarn_platz', (h) => h.platz, 4096], ['nachbarn_mitte', (h) => h.mitte, 4096], ['nachbarn_nord', (h) => h.nord, 4096], ['nachbarn_hinten', (h) => h.hinten, 2048], ['nachbarn_linden', (h) => h.linden, 1024], ['nachbarn_west', (h) => h.west, 2048], ['nachbarn_zeith', (h) => h.zeith, 512], ['nachbarn_fern', (h) => h.fern, 2048]]) {
    const da = HAEUSER.filter((h) => fertig.has(h) && wahl(h)); if (!da.length) continue;
    const bogen = new Bilderbogen(2048, hoch); for (const h of da) if (h.felder) bogen.dazu(h.felder, h.malen);
    bogen.packen(); const B = baukasten(Hb, bogen);
    for (const h of da) {
      B.haus(fertig.get(h), () => { try { h.bauen(B, H); } catch (err) { console.warn(h.name + ' nur zum Teil gebaut:', err); } });
      hilfe?.melde(++k / n);                                              // nach jedem Haus kurz Luft: der Ladebalken läuft weiter
      if (hilfe && !(await hilfe.luft())) return { group: new THREE.Group(), obstacles: [], treffer: [] };      // inzwischen andere Karte gewählt
    }
    const t = B.fertig(name); teile.push(t); neu.push({ name, stuecke: t.stuecke, obstacles: t.obstacles, treffer: t.treffer, bild: t.bild }); delete t.stuecke; delete t.bild;
  }
  if (stand) ablegen(stand, neu);
  return zusammen(teile);
}
/** Für den nächsten Start ablegen, während die Karte noch hinter dem Ladebalken weitergebaut wird; die Bilderbögen verlustfrei als PNG */
async function ablegen(stand, neu) {
  try {
    for (const a of neu) if (a.bild) { const c = a.bild.image; a.bild = c.toBlob ? await new Promise((r) => c.toBlob(r, 'image/png')) : await c.convertToBlob({ type: 'image/png' }); if (!a.bild) return; }
    await merken('nachbarn', stand, neu);
  } catch (err) { console.info('Häuser nicht gespeichert:', String(err)); }
}
/** Bilderbogen aus dem gespeicherten Bild: liegt schon kopfüber, wie WebGL es braucht */
function bogenBild(b) { const t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; }
function zusammen(teile) {
  if (teile.length < 2) return teile[0];
  const group = new THREE.Group(); group.name = 'nachbarn_alle'; for (const t of teile) group.add(t.group);
  group.userData.dispose = () => { for (const t of teile) t.group.userData.dispose(); };
  return { group, obstacles: teile.flatMap((t) => t.obstacles), treffer: teile.flatMap((t) => t.treffer) };
}
