/**
 * Häuser in Much, die nach Svens Fotos einzeln gebaut sind (ab 24.12.2026). Jedes Haus steht in einer eigenen Datei und liefert
 *   { name, felder, malen(feld), umbauen(haeuser, gauben) → Haus oder false, bauen(B, H), gelaende(D), hoehe(x, z) }
 * (die letzten beiden nur, wenn nötig; fern, west, zeith, mitte und nord: true = eigenes Netz). Alle übrigen zusammen benutzen einen Baukasten und einen Bilderbogen (much-hausbau.js), also je Stoff ein Netz.
 *
 *   nachbarnUmbauen(haeuser, gauben)  nimmt aus dem amtlichen Modell heraus, was hier gezeichnet wird
 *   nachbarnGelaende(D)               kleine Änderungen am Geländeraster
 *   nachbarnHoehe(x, z)               Laufhöhe auf Stufen und Podesten, sonst null
 *   buildNachbarn(Hb, H)              → { group, obstacles, treffer: [{ id, addr, street, nr, p }] }
 */
import * as THREE from 'three';
import { Bilderbogen, baukasten } from './much-hausbau.js?v=3';
import haus32 from './much-haus32.js?v=3';
import baecker from './much-baecker.js?v=3';
import haus24 from './much-haus24.js?v=1';
import haus26 from './much-haus26.js?v=1';
import haus58 from './much-haus58.js?v=2';
import haus59 from './much-haus59.js?v=1';
import haus61 from './much-haus61.js?v=1';
import haus62 from './much-haus62.js?v=1';
import haus63 from './much-haus63.js?v=1';
import haus62a from './much-haus62a.js?v=1';
import { touristinfo, lindenweg3, scheune, lindenweg1, gelbes, hofsberg2 } from './much-hinten.js?v=1';
import friedhof from './much-friedhof.js?v=1';
import haus64 from './much-haus64.js?v=1';
import { bilder } from './much-strasse.js?v=1';
import { lindenhof, hotel, adamsscheune } from './much-linden.js?v=1';
import { haus22, haus24vorn } from './much-haus22.js?v=1';
import { adamsweg3, adamsweg1, gartenhuette } from './much-adamsweg.js?v=2';
import { lindenweg, garagen } from './much-lindenweg.js?v=2';
import penny from './much-penny.js?v=1';
import norma from './much-norma.js?v=1';
import schmidt from './much-schmidt.js?v=1';
import haupt74 from './much-haupt74.js?v=1';
import haupt72 from './much-haupt72.js?v=1';
import haupt76a from './much-haupt76a.js?v=1';
import haupt76 from './much-haupt76.js?v=1';
import gehweg76 from './much-gehweg76.js?v=2';
import zeit2 from './much-zeit2.js?v=1';
import zeithstrasse from './much-zeithstrasse.js?v=1';
import haupt56 from './much-haupt56.js?v=1';
import haupt54 from './much-haupt54.js?v=1';
import haupt50 from './much-haupt50.js?v=1';
import haupt48 from './much-haupt48.js?v=2';
import haupt44 from './much-haupt44.js?v=1';
import haupt44v from './much-haupt44v.js?v=1';
import haupt42 from './much-haupt42.js?v=1';
import haupt40 from './much-haupt40.js?v=1';
import haupt38 from './much-haupt38.js?v=2';
import haupt36 from './much-haupt36.js?v=1';
import haupt34 from './much-haupt34.js?v=1';
import { nordbilder } from './much-nord.js?v=2';
import nord29 from './much-nord29.js?v=2';
import nord31 from './much-nord31.js?v=1';
import nord27 from './much-nord27.js?v=1';
const HAEUSER = [baecker, haus32, haus26, haus24, haus58, haus59, haus61, haus62, haus62a, haus63, haus64, touristinfo, lindenweg3, scheune, lindenweg1, gelbes, hofsberg2, friedhof, bilder, lindenhof, hotel, adamsscheune, haus22, haus24vorn, adamsweg3, adamsweg1, gartenhuette, lindenweg, garagen, penny, norma, schmidt, haupt74, haupt72, haupt76a, haupt76, gehweg76, zeit2, zeithstrasse, haupt56, haupt54, haupt50, haupt48, haupt44, haupt44v, haupt42, haupt40, haupt38, haupt36, haupt34, nordbilder, nord29, nord31, nord27];
/**
 * Läden in diesen Häusern: Eingangsmarke (shops-interior.js) und Link (angebote.js) stehen 2,1 m vor center in Richtung normal. Bei gemalten Fronten
 * kommt die Liste aus much-shops.js, mit der gemalten Front verschwand dort auch der Eingang; hier steht deshalb die Tür des neuen Hauses.
 */
export const LAEDEN = [
  { name: 'Café-Bäckerei Heimann', center: [229.52, -24.39], normal: [-0.156, -0.988] },
  { name: 'Hirsch-Apotheke', center: [264.6, -36.54], normal: [0.036, -0.999] },
  { name: 'Rathaus-Grill', center: [52.64, -42.8], normal: [0.05, -0.999] },
  { name: 'Renani fashion trends', center: [71.45, -42.22], normal: [0.05, -0.999] },
  { name: "Ernsting's family", center: [148.19, -38.19], normal: [0.0605, -0.998] },
  { name: 'Billard-Vereinsheim', center: [171.94, -34.77], normal: [0.0552, -0.9985] },
  { name: 'Hazal Grill & Pizzeria', center: [201.35, -37.16], normal: [0.0324, -0.9995] },
  { name: 'Strick & Chic', center: [237.5, -48.5], normal: [-1, 0] },
  { name: 'Michael Klement GmbH (duo)', center: [261.95, -46.6], normal: [0.698, 0.716] },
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

/** Häuser mit fern: true (Krahmer Weg, 500 m weiter westlich) west: true (Hauptstraße ab Nr. 72 bis zum Kreisel) zeith: true (Allee Zeithstraße) mitte: true (Hauptstraße 34 bis 54) und nord: true (Hauptstraße 19 bis 33, die ungerade Seite) bekommen eigene Netze und einen eigenen Bilderbogen, sie werden nur gezeichnet, wenn man hinsieht */
export function buildNachbarn(Hb, H) {
  const teile = [];
  for (const [name, wahl, hoch] of [['nachbarn', (h) => !h.fern && !h.west && !h.zeith && !h.mitte && !h.nord, 4096], ['nachbarn_mitte', (h) => h.mitte, 4096], ['nachbarn_nord', (h) => h.nord, 2048], ['nachbarn_west', (h) => h.west, 2048], ['nachbarn_zeith', (h) => h.zeith, 512], ['nachbarn_fern', (h) => h.fern, 2048]]) {
    const da = HAEUSER.filter((h) => fertig.has(h) && wahl(h)); if (!da.length) continue;
    const bogen = new Bilderbogen(2048, hoch); for (const h of da) if (h.felder) bogen.dazu(h.felder, h.malen);
    bogen.packen(); const B = baukasten(Hb, bogen);
    for (const h of da) B.haus(fertig.get(h), () => { try { h.bauen(B, H); } catch (err) { console.warn(h.name + ' nur zum Teil gebaut:', err); } });
    teile.push(B.fertig(name));
  }
  if (teile.length < 2) return teile[0];
  const group = new THREE.Group(); group.name = 'nachbarn_alle'; for (const t of teile) group.add(t.group);
  group.userData.dispose = () => { for (const t of teile) t.group.userData.dispose(); };
  return { group, obstacles: teile.flatMap((t) => t.obstacles), treffer: teile.flatMap((t) => t.treffer) };
}
