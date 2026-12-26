/**
 * Läden an der Hauptstraße in Much (und die VR-Bank am Kirchplatz) – gezeichnete Fassaden oder eigene Fotos.
 * Die Wohnhäuser der Schulstraße stehen in much-houses.js und kommen über MUCH_HOUSES mit in diese Liste.
 *
 * Grundlage: Street-View-Screenshots, nur als Vorlage für Ladenfolge, Haustyp, Farben und Lage der
 * Schilder (nicht als Textur). Schilder sind einfache Schriftzüge in den Ladenfarben, keine nachgezeichneten Logos.
 *
 * Schlüssel: amtliche Adresse aus assets/nrw/much/buildings.json (ALKIS) oder 'id:<LoD2-Gebäude-ID>' für
 * Gebäudeteile ohne Hausnummer.
 *   wall  Fassadentyp der Obergeschosse und Seitenwände (Ebene aus WALL_LAYERS in nrw-level.js)
 *   tint  Farbton dieser Wände
 *   draw  zeichnet die Ladenfront zur Straße (Erdgeschoss + Schildband), Maße in Metern, siehe painter()
 *   face  optional: Himmelsrichtung der Front ('N', 'O', 'S', 'W'), wenn der Laden nicht zur Straße zeigt
 *   near  optional: [x, z] in Spielkoordinaten nahe der Front, wenn das Haus mehrere Wände zur Straße hat
 *   jog   optional: größter Vor- oder Rücksprung (m), bis zu dem Wandstücke zur selben Front gehören (Standard 0,6)
 *   gap   optional: größte Lücke (m) zwischen Wandstücken derselben Front, z. B. schräge Erkerwände (Standard 0,5)
 *   above optional: so weit (m) darf die Front über die Traufe hinausragen, z. B. ein Schildkasten auf einem Vordach
 *   more  optional: weitere Fronten desselben Hauses, je { name, draw, face?, near?, jog? }
 *   full  optional: das Bild bedeckt die ganze Wand bis in den Giebel (P.full, P.eave, P.roofAt(x) beim Zeichnen)
 *   photo optional: eigenes, entzerrtes Foto der ganzen Wand (assets/nrw/much/fronts/<photo>.webp, gebaut mit
 *         tools/rectify_fronts.py). Ist es da, ersetzt es draw() und bedeckt die ganze Wand; fehlt es, bleibt draw().
 *   photos optional: weitere Fotos, die draw() mit P.photo(name, x0, x1, h0, h1) einsetzt (z. B. ein Ladenschild)
 *   street optional: Straße, zu der die Front zeigt (Standard: Straße der Hausadresse, sonst Hauptstraße)
 *   raise optional: Haus um so viele Meter aufstocken (nach dem LoD2-Stand neu gebaut oder erhöht)
 *   px    optional: Auflösung im Atlas (Pixel je Meter, Standard SHOP_PX = 64); schlichte Wohnhäuser mit 40 sparen Speicher
 *
 * nrw-level.js sucht je Laden die Wand, die zur Straße zeigt, setzt die Front auf das Straßenniveau davor,
 * richtet das Geschossraster des Hauses danach aus und packt alle Fronten in einen Texturatlas
 * (ein Mesh, ein Draw-Call). Eigene Fotos: siehe photo/photos oben – sie kommen in denselben Atlas.
 */

import { MUCH_HOUSES } from './much-houses.js?v=33';

export const SHOP_PX = 64;        // Pixel pro Meter im Atlas
export const SHOP_TOP = 3.4;      // Höhe der Front über Straßenniveau: Erdgeschoss 2,9 m + Schildband
export const SHOP_PHOTO_DIR = './assets/nrw/much/fronts/';

const PHOTOS = new Map();         // Name → geladenes Foto

/** Alle Fotos laden, die Ladeneinträge nennen (photo, photos). Fehlt eine Datei, bleibt die gezeichnete Front. */
export async function loadShopPhotos() {
  const names = new Set();
  for (const s of Object.values(MUCH_SHOPS)) {
    for (const spec of [s, ...(s.more || [])]) {
      if (spec.photo) names.add(spec.photo);
      for (const n of spec.photos || []) names.add(n);
    }
  }
  await Promise.all([...names].filter(n => !PHOTOS.has(n)).map(async (n) => {
    const img = new Image();
    img.src = SHOP_PHOTO_DIR + n + '.webp';
    try { await img.decode(); PHOTOS.set(n, img); }
    catch { console.warn('Fassadenfoto fehlt:', n); }
  }));
}

/** Name des Wandfotos dieses Eintrags, wenn es geladen ist, sonst null. */
export const shopPhotoOf = (spec) => (spec.photo && PHOTOS.has(spec.photo) ? spec.photo : null);

/** Bildgröße eines geladenen Fotos ('BxH'), fürs Erkennen, ob ein gespeicherter Atlas noch passt. */
export const fotoMass = (name) => { const i = PHOTOS.get(name); return i ? `${i.naturalWidth}x${i.naturalHeight}` : '-'; };

/**
 * Stand der Zeichen-Quellen für das gespeicherte Ladenfronten-Bild (assets/nrw/much/ladenfronten.webp, gebacken mit
 * tools/ladenfronten_backen.mjs): Prüfsumme über den Quelltext dieser Datei und von much-houses.js. Ändert sich eine
 * Front im Code, passt das gespeicherte Bild nicht mehr, und die Fronten werden wieder beim Start gemalt, bis neu
 * gebacken ist. Die Dateien liegen schon im Browser-Speicher (gerade als Module geladen), das Nachfragen ist billig.
 */
export async function ladenfrontenStand() {
  const urls = [import.meta.url, new URL('./much-houses.js', import.meta.url).href];
  const texte = await Promise.all(urls.map((u) => fetch(u).then((r) => (r.ok ? r.text() : Promise.reject(new Error(u))))));
  let h = 0x811c9dc5;                                  // FNV-1a, 32 Bit
  for (const s of texte) for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

const SANS = '"Segoe UI", Arial, Helvetica, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const SCRIPT = '"Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive';
const ROUND = '"Arial Rounded MT Bold", "Segoe UI", Arial, sans-serif';

/** Kirchplatz-Fachwerkhaus nach Sven: weiß, unten zwei Fenster und mittig die Tür, oben drei Fenster (von x0 bis x1).
 * eis: Schild „Eiscafé Il Paradiso“ über dem Erdgeschoss. */
function kirchplatzHaus(P, x0, x1, eis) {
  const { top } = P, beam = '#1f2226', W = x1 - x0, X = (f) => x0 + W * f;
  const eave = Math.min(P.eave, top), gf = Math.min(P.full ? SHOP_TOP : top, eave - 1.6), oH = Math.min(2.4, gf - 0.5);
  const V = (x, h0, h1) => P.rect(Math.max(x0, x - 0.08), Math.min(x1, x + 0.08), h0, h1, beam);
  P.rect(x0, x1, 0, top, '#f6f6f3');
  P.rect(x0, x1, -P.plinth, 0.3, '#6f6a63');
  for (const f of [0, 0.36, 0.64, 1]) V(X(f), 0.3, gf);
  P.rect(x0, x1, gf - 0.16, gf, beam);
  P.window(X(0.08), X(0.32), 0.65, oH, { frame: '#f2f2ee', t: 0.07, interior: eis ? 'counter' : 'empty', mullions: 1 });
  P.door(X(0.42), X(0.58), 0.3, oH, { frame: '#f2f2ee', glass: eis });
  P.window(X(0.68), X(0.92), 0.65, oH, { frame: '#f2f2ee', t: 0.07, interior: eis ? 'counter' : 'empty', mullions: 1 });
  if (eis) {
    const s0 = oH + 0.06, s1 = Math.min(gf - 0.2, s0 + 0.42);
    P.board(X(0.1), X(0.9), s0, s1, { bg: '#f7efe0', border: '#2f8f5b', borderW: 0.05 });
    P.text('Eiscafé Il Paradiso', X(0.5), (s0 + s1) / 2, 0.22, { color: '#c0392b', font: SCRIPT, weight: '700', maxW: W * 0.75 });
  }
  if (!P.full) return;
  for (const f of [0, 0.25, 0.5, 0.75, 1]) V(X(f), gf, eave);                 // Fachwerk oben
  P.rect(x0, x1, eave - 0.16, eave, beam);
  const o0 = gf + 0.6, o1 = Math.min(eave - 0.35, o0 + 1.3);
  if (o1 - o0 > 0.6) for (const f of [0.25, 0.5, 0.75]) {
    P.rect(X(f) - 0.08, X(f) + 0.08, gf, eave, '#f6f6f3');                     // Ständer hinter dem Fenster weg
    P.window(X(f) - 0.42, X(f) + 0.42, o0, o1, { frame: '#f2f2ee', t: 0.07, mullions: 1 });
  }
  for (const f of [0.125, 0.375, 0.625, 0.875]) V(X(f), gf, eave);
}

export const MUCH_SHOPS = {
  ...MUCH_HOUSES,                 // Wohnhäuser an der Schulstraße (src/much-houses.js)
  // ---------- Nordseite (ungerade Hausnummern), von Osten nach Westen ----------
  // Nr. 19 (Metzgerei Fedder) zeichnet much-nord19.js ganz; hier nur die Wandfarbe
  'Hauptstraße 19': { name: 'Metzgerei Fedder', wall: 'house2', tint: '#f7f7f5' },
  // Nr. 21 (Praxis) zeichnet much-nord21.js ganz; hier nur die Wandfarbe
  'Hauptstraße 21': { name: 'Praxis Jan Grothaus', wall: 'house2', tint: '#f7f7f5' },
  'id:DENW46AL1000Ur6i': { name: 'Praxis Jan Grothaus (rechter Teil)', wall: 'house2', tint: '#f7f7f5' },
  // Nr. 23 (Friseur) zeichnet much-nord23.js; hier nur die Wandfarbe für die Rückseite
  'Hauptstraße 23': { name: 'Damen- und Herrenfriseur', wall: 'house2', tint: '#f7f7f5' },
  // Nr. 25 (Yoga & Pilates) zeichnet much-nord25.js; hier nur die Wandfarbe für die Rückseite
  'Hauptstraße 25': { name: 'Yoga & Pilates', wall: 'house2', tint: '#f7f7f5' },
  // Nr. 27 (Klement) mit Anbau zeichnet much-nord27.js; hier nur die Wandfarbe für die Rückseite
  'Hauptstraße 27': { name: 'Michael Klement GmbH (duo)', wall: 'house2', tint: '#f7f7f5' },
  'id:DENW46AL1000UrBd': { name: 'Klement (Anbau)', wall: 'house2', tint: '#f7f7f5' },
  // Nr. 29 (Goldschmiede) zeichnet much-nord29.js; hier nur die Wandfarbe für die Rückseite
  'Hauptstraße 29': { name: 'Goldschmiede Peter Stapf', wall: 'slate', tint: '#ffffff' },
  // Nr. 31 (Strick & Chic) zeichnet much-nord31.js; hier nur die Wandfarbe für die Rückseite
  'Hauptstraße 31': { name: 'Strick & Chic', wall: 'house2', tint: '#f7f7f5' },
  // Nr. 33 (Tourist-Info) zeichnet much-nord33.js ganz; hier nur die Wandfarbe
  'Hauptstraße 33': { name: 'Gemeinde Much · Tourist-Information', wall: 'house2', tint: '#e6dcc8' },

  // ---------- Nordseite westlich der Tourist-Info: Nr. 35–53 (Vorlage: Street-View-Bilder des Users, 24.11.) ----------
  // Die Fronten zeigen nach Süden: links im Bild = Westen = x 0. Von Osten: Villa 35 oben am Hang (nur Wandfarbe) mit
  // Garage in der Bruchsteinmauer, 37 Gothaer/Glücklich, 39 Friseur mit Balkon, 41 levanta, Durchgang zu Elektronik Haas
  // (Hausnummer 41 am Pfeiler), 43 MEDO, Café, Post & Kiosk, Ausstellung; Schotterparkplatz; 49 Fachwerk mit Fahrschule,
  // 51 Bioresonanzzentrum, 53 Systems Software Services, TintenPro, BIANGA.
  'Hauptstraße 35': { name: 'Hauptstraße 35', wall: 'house2', tint: '#f6f6f4' },
  'id:DENW46AL1000UqcI': {
    name: 'Garage an der Hangmauer', wall: 'plain', tint: '#a48b6c',
    draw(P) {
      const { W, top } = P, d0 = 0.22 * W, d1 = 0.8 * W, dH = Math.min(2.15, top - 0.35);
      P.stone(0, W, -P.plinth, top, [150, 126, 98]);
      P.rect(d0 - 0.1, d1 + 0.1, -P.plinth, dH + 0.1, '#7d6c56');
      P.rect(d0, d1, -P.plinth, dH, '#f2f2f0');                                // weißes Sektionaltor
      for (let h = dH - 0.5; h > 0; h -= 0.5) P.rect(d0, d1, h - 0.015, h + 0.015, '#cfd0ce');
      P.rect(d0 - 0.55, d0 - 0.2, 1.5, 1.75, '#f1f1ef');                        // Schild „Ausfahrt freihalten“
      P.rect(d1 + 0.2, d1 + 0.42, 1.3, 1.6, '#e9e9e6');
    },
  },
  'Hauptstraße 37': { name: 'Gothaer · Glücklich', wall: 'house2', tint: '#f7f7f5' },
  // Straßenseite: much-nord37.js
  'Hauptstraße 39': { name: 'Friseur Hauptstraße 39', wall: 'house2', tint: '#f3f2ee' },
  'Hauptstraße 41': { name: 'levanta', wall: 'house2', tint: '#f4f4f1' },
  // Durchgang zu Elektronik Haas zwischen 41 und 43: ein 5 m tiefes Vordach über dem Durchgang, hinten die Türen. Im LoD2
  // ist das Vordach ein geschlossener Block (Uv5m, 2,7 m hoch); die Front kommt auf seine Straßenseite und zeigt den
  // Durchgang. Der Schildkasten steht oben auf der Vorderkante und ragt über den Block hinaus (above).
  'id:DENW46AL1000Uv5m': { name: 'Elektronik Haas', wall: 'plain', tint: '#9c7a5c' },
  'id:DENW46AL1000UrP2': { name: 'Durchgang Haas (hinten)', wall: 'plain', tint: '#efefed' },
  'Hauptstraße 43': { name: 'MEDO · Post & Kiosk', wall: 'house2', tint: '#d6d4cf' },
  'Hauptstraße 49': { name: 'Fahrschule Neukirchen', wall: 'fachwerk', tint: '#ffffff' },
  'Hauptstraße 51': { name: 'Bioresonanzzentrum für Tiere', wall: 'house2', tint: '#f7f7f5' },
  'Hauptstraße 53': { name: 'TintenPro · BIANGA', wall: 'house2', tint: '#f7f7f5' },

  // ---------- Südseite (gerade Hausnummern), von Osten nach Westen ----------
  'Hauptstraße 30': {
    name: 'Café-Bäckerei Heimann', wall: 'house2', tint: '#f3f0ea',       // Straßenseite: much-baecker.js
    // Rückseite in die offene Garagen-Parkbucht unterm Haus (links Abstellraum-Tür, rechts Kellertür + 1 Fenster)
    more: [
      {
        name: 'Hauptstraße 30 (Parkbucht)', face: 'S', near: [233.7, -19.3], jog: 0.8, full: true, px: 44,
        draw(P) {
          const { W, top } = P, ceil = Math.min(3.15, top * 0.52), egTop = Math.min(2.15, ceil - 0.35);
          P.plaster('#eae8e2', -P.plinth, top);
          P.door(0.18 * W, 0.26 * W, 0, egTop, { frame: '#d6d4cd', panel: '#5e4c3d' });
          P.door(0.58 * W, 0.66 * W, 0, egTop, { frame: '#d6d4cd', panel: '#5e4c3d' });
          P.window(0.71 * W, 0.83 * W, 0.95, Math.min(ceil - 0.32, 2.35), { frame: '#f2f2ef', t: 0.06, mullions: 1, transom: 0.42 });
        },
      },
      {
        name: 'Hauptstraße 30 (Westwand)', face: 'W', near: [227.3, -21.2], full: true, px: 40, saat: 30026,
        draw(P) { P.plaster('#e4ddd0'); },                                  // zum Parkplatz hin keine Fenster (Sven, Mal-Besen, 24.12.2026)
      },
    ],
  },
  'id:DENW46AL1000UqIa_overhang': { // Überhängendes Obergeschoss über der offenen 5er-Parkbucht
    name: 'Hauptstraße 30 (Überhang)', wall: 'house2', tint: '#f3f0ea',
    more: [
      {
        name: 'Hauptstraße 30 (Überhang Süd)', face: 'S', full: true, px: 48,
        draw(P) {
          // Drei schmale, hohe Fenster, Lage und Größe von Sven (Mal-Besen, 24.12.2026): alle gleich groß, in einer Reihe, gleicher Abstand
          P.plaster('#e4ddd0');                                              // derselbe Ton wie die Seitenwände
          for (const x of [3.56, 6.86, 10.16]) P.window(x - 0.3, x + 0.3, 0.2, 2.6, { frame: '#f2f2ef', t: 0.05 });
        },
      },
    ],
  },
  'Hauptstraße 34': {
    // Den Hazal selbst zeichnet much-haupt34.js; hier bleiben die beiden Fronten der Villa Nr. 32 im selben amtlichen Haus
    name: 'Hazal Grill & Pizzeria', wall: 'slate', tint: '#ffffff',
    more: [
      {
        // Hauptstraße 32 (Ostteil desselben LoD2-Komplexes, direkt neben Bäckerei Heimann)
        name: 'Hauptstraße 32', face: 'N', near: [218.0, -36.6], jog: 0.5, full: true, px: 44,
        draw(P) {
          const { W, top } = P, pl = 0.88, gf = Math.min(3.85, top * 0.46);
          P.plaster('#efeee9', -P.plinth, top);
          P.plinthBand('#7a7e84', pl);
          // Stromkasten & Reihe schwarzer/gelber Mülltonnen am Sockel links bis Mitte
          P.rect(0.03 * W, 0.105 * W, 0.05, 0.92, '#d3d0c7');
          for (let i = 0; i < 7; i++) {
            const x = (0.13 + i * 0.052) * W;
            P.rect(x, x + 0.044 * W, 0.0, 0.92, '#22252a');
            P.rect(x - 0.002 * W, x + 0.046 * W, 0.88, 1.0, i >= 4 ? '#dfc22c' : '#181a1d');
          }
          // Putzpilaster & Erdgeschoss-Fenster (3er links, 2er Mitte, 2er rechts)
          for (const px of [0.335, 0.695]) P.rect(px * W, px * W + 0.14, pl, gf, '#e2e0d8');
          P.window(0.135 * W, 0.285 * W, 1.45, 2.85, { frame: '#efeee8', t: 0.06, mullions: 2, transom: 0.38 });
          P.window(0.385 * W, 0.48 * W, 1.45, 2.85, { frame: '#efeee8', t: 0.06, mullions: 1, transom: 0.38 });
          P.window(0.575 * W, 0.67 * W, 1.45, 2.85, { frame: '#efeee8', t: 0.06, mullions: 1, transom: 0.38 });
          for (const [a, b] of [[0.135, 0.285], [0.385, 0.48], [0.575, 0.67]]) {
            P.rect(a * W - 0.04, b * W + 0.04, 1.38, 1.45, '#b6b4ac');
          }
          // Eingang rechts mit Podest, Stahlgeländer & gläserner Tür
          P.rect(0.735 * W, 0.915 * W, 0, 0.62, '#2b2e33');
          P.rect(0.735 * W, 0.915 * W, 0.60, 0.66, '#767b82');
          P.door(0.76 * W, 0.875 * W, 0.66, 2.95, { frame: '#f2f2ef', glass: true, transom: 0.42 });
          P.rect(0.735 * W, 0.915 * W, 1.36, 1.41, '#989ea6');
          for (const rx of [0.74, 0.825, 0.91]) P.rect(rx * W, rx * W + 0.035, 0.66, 1.40, '#989ea6');
          P.board(0.705 * W, 0.742 * W, 1.85, 2.15, { bg: '#f2f2ef' });
          P.number('32', 0.723 * W, 2.0, 0.13);
          // 1. OG mit Erker in der Mitte und weißen Sprossenfenstern
          P.rect(0.365 * W, 0.69 * W, gf - 0.3, gf, 'rgba(0,0,0,0.16)');
          P.rect(0.365 * W, 0.69 * W, gf, gf + 0.55, '#dcdad2');
          P.rect(0.365 * W, 0.69 * W, gf + 0.55, top, '#f4f3ee');
          const yw0 = gf + 0.85, yw1 = Math.min(top - 0.7, gf + 2.55);
          P.window(0.13 * W, 0.28 * W, yw0, yw1, { frame: '#f2f2ef', t: 0.06, mullions: 2, transom: 0.42 });
          P.window(0.42 * W, 0.64 * W, yw0, yw1, { frame: '#f2f2ef', t: 0.06, mullions: 3, transom: 0.42 });
          P.window(0.74 * W, 0.88 * W, yw0, yw1, { frame: '#f2f2ef', t: 0.06, mullions: 1, transom: 0.42 });
          P.rect(0, W, top - 0.14, top, '#c8c6be');
        },
      },
      {
        name: 'Hauptstraße 32 (Rückseite)', face: 'S', near: [217.7, -25.2], jog: 0.5, full: true, px: 32,
        draw(P) {
          const { W, top } = P;
          P.plaster('#eae9e4', -P.plinth, top);
          P.plinthBand('#7a7e84', 0.9);
          for (const [a, b] of [[0.18, 0.3], [0.44, 0.56], [0.7, 0.82]]) {
            P.window(a * W, b * W, Math.min(top - 2.6, 4.4), Math.min(top - 0.9, 6.0), { frame: '#f2f2ef', t: 0.06, mullions: 1 });
          }
        },
      },
    ],
  },

  // ---------- Südseite westlich vom Hazal: Parkplatz, dann Nr. 36–48 (Vorlage: Street-View-Bilder des Users, 24.11.) ----------
  // Die Fronten zeigen nach Norden: links im Bild = Osten. Nr. 38 und 44 springen oft kurz vor und zurück (jog).
  // Nr. 36 zeichnet much-haupt36.js
  'Hauptstraße 36': { name: 'Billard-Vereinsheim', wall: 'house2', tint: '#f3e9b7' },
  // Nr. 38 zeichnet much-haupt38.js
  'Hauptstraße 38': { name: "Zahnärzte Much · Ernsting's family", wall: 'house2', tint: '#f2e9c2' },
  // Nr. 40 zeichnet much-haupt40.js
  'Hauptstraße 40': { name: 'Provinzial · Mucher Pflegedienst', wall: 'house2', tint: '#f7f7f5' },
  // Nr. 42 zeichnet much-haupt42.js
  'Hauptstraße 42': { name: 'Lebenshilfe Rhein Sieg', wall: 'house2', tint: '#eef0f2' },
  // Haus 44: die ganze Reihe (Apotheke, Lebenshilfe, ARTHEM, Studienkreis) zeichnet much-haupt44.js, das Vordach ist im LoD2 ein eigener Block
  'Hauptstraße 44': { name: 'Haus 44', wall: 'fachwerk', tint: '#ffffff' },
  'id:DENW46AL2Yc0004A': { name: 'Haus 44 (Vordach)', wall: 'house2', tint: '#f4f4f2' },
  'Hauptstraße 48': {
    // Renani fashion trends: das ganze Haus zeichnet much-haupt48.js
    name: 'Renani fashion trends', wall: 'house2', tint: '#f1f1ef',
  },
  'Hauptstraße 50': {
    // Rathaus-Grill und Metzgerei Steimel: Straßenseite und Giebel zeichnet much-haupt50.js, hier nur der gelbe Putz der hinteren Wände
    name: 'Rathaus-Grill', wall: 'house2', tint: '#efe4c0',
  },

  // ---------- Westlich vom Kirchplatz und gegenüber (Vorlage: Street-View-Bilder des Users vom 24.11.) ----------
  'Hauptstraße 12': { name: 'Hauptstraße 12', wall: 'house2', tint: '#f6f6f4' },            // Straßen- und Platzseite: much-nord12.js
  'Hauptstraße 14': { name: 'Haetham Hair Style', wall: 'slate', tint: '#ffffff' },
  'Hauptstraße 16': { name: 'Wok Mei', wall: 'slate', tint: '#ffffff' },
  // Nr. 17 (Schublade) und Nr. 15 (GeschmackSache) zeichnet much-nord17.js ganz; hier nur die Wandfarbe
  'Hauptstraße 17': { name: 'Schublade', wall: 'house2', tint: '#f7f7f5' },
  'Hauptstraße 15': { name: 'GeschmackSache', wall: 'house2', tint: '#f7f7f5' },

  // ---------- VR-Bank Rhein-Sieg am Platz gegenüber der Kirche (Vorlage: Street-View-Bild des Users, 24.11.) ----------
  // Front zum Platz mit Kugelbrunnen (Brunnen und Kirchturm: src/much-landmarks.js). Die Front besteht im LoD2 aus zwei
  // gegeneinander versetzten Stücken; Wände und Obergeschoss zeigen die Bank-Ebenen (bank_eg/bank_og in nrw-level.js).

  // ---------- Nach Svens Street-View-Bildern vom 16.12.2026 (vonmir/) ----------
  // Post-Zustellstützpunkt: langer weißer Flachbau, Fensterband, oben orange-braune Holzblende
  'Dr.Wirtz-Straße 23': {
    name: 'Post-Zustellstützpunkt', wall: 'plain', tint: '#ffffff', full: true, px: 40, street: 'Dr.Wirtz-Straße',
    draw(P) {
      const { W, top } = P, oben = Math.max(2.9, top - 0.75);
      P.plaster('#f4f4f1');
      P.plinthBand('#8d9196', 0.3);
      P.wood(0, W, oben, top, '#b7743c');                                   // Holzblende unterm Dach
      P.rect(0, W, oben - 0.06, oben, '#8a5429');
      const n = Math.max(3, Math.floor(W / 2.7));
      for (let i = 0; i < n; i++) {
        const x0 = (i + 0.2) * W / n, x1 = (i + 0.8) * W / n;
        if (i === 1 || i === n - 2) P.door(x0 + 0.2, x1 - 0.2, 0.05, 2.25, { frame: '#e6e7e8', glass: true });
        else P.window(x0, x1, 0.95, Math.min(2.4, oben - 0.3), { frame: '#e6e7e8', t: 0.06 });
      }
    },
  },
  // REWE Dornseifer und ALDI SÜD unter einem Dach: Seite zur Wahnbachtalstraße unten cremefarben verputzt mit
  // schmalen hohen Fenstern, darüber dunkle Holzverschalung mit kleinen Fenstern
  'Wahnbachtalstraße 3': {
    name: 'REWE Dornseifer / ALDI SÜD', wall: 'plain', tint: '#eee3c9', full: true, px: 24, street: 'Wahnbachtalstraße',
    draw(P) {
      const { W, top } = P, holz = Math.min(top - 0.5, 3.4);
      P.plaster('#efe5cc');
      P.plinthBand('#6f6a63', 0.25);
      P.wood(0, W, holz, top, '#5a3a24');
      for (let x = 2.5; x < W - 0.8; x += 2.4) P.rect(x, x + 0.08, holz, top, 'rgba(0,0,0,0.25)');   // Bretterfugen
      P.rect(0, W, holz - 0.08, holz, '#3c2818');
      for (let x = 3; x + 0.7 < W - 1; x += 6.5) {
        P.window(x, x + 0.7, 0.3, Math.min(2.6, holz - 0.3), { frame: '#3b4048', t: 0.06 });   // schmale hohe Fenster
        if (top - holz > 1.2) P.window(x + 1.6, x + 2.4, holz + 0.5, Math.min(top - 0.3, holz + 1.2), { frame: '#2c2f33', t: 0.05 });
      }
    },
  },
  // ---------- Kirchplatz (Sven 18.12.2026, Bild mit Buchstaben): A = Nr. 4 Immobilien, B = Nr. 5 Eiscafé Il Paradiso,
  // C = Nr. 6 Wohnhaus (von vorn fast wie das Eiscafé), D = Nr. 7 gelb. Tapasbar Descanso: Kirchplatz 3 (Adresse laut Netz).
  // Eiscafé (Sven): weißes Fachwerk, oben drei Fenster, unten zwei Fenster und in der Mitte die Tür.
};

/** Erdgeschoss der VR-Bank: Glasfelder in dunklen Rahmen, dunkle Blende; sign = mit Schriftzug über dem Eingang. */
function bankFront(P, sign) {
  const { W, top } = P, b0 = 2.85;
  P.rect(0, W, -P.plinth, top, '#9fd0c6');
  P.rect(0, W, -P.plinth, 0.35, '#5f6468');
  P.rect(0.08, W - 0.08, 0.35, b0, '#3d4246');
  const n = Math.max(1, Math.round((W - 0.16) / 1.4)), bw = (W - 0.16) / n;
  for (let i = 0; i < n; i++) {
    const x0 = 0.08 + i * bw, x1 = x0 + bw;
    if (sign && i === n - 1) P.door(x0 + 0.06, x1 - 0.06, 0.35, b0 - 0.08, { frame: '#3d4246', glass: true, double: bw > 1.6 });
    else P.glass(x0 + 0.06, x1 - 0.06, 0.41, b0 - 0.08, { light: true, interior: 'empty' });
  }
  P.rect(0.08, W - 0.08, 2.3, 2.35, '#3d4246');                                // Kämpfer
  P.rect(0, W, b0, top, '#4a4e53');                                            // Blende
  if (sign) {
    P.board(0.2, W - 0.2, b0 + 0.08, top - 0.05, { bg: '#ffffff', border: '#d0d4d8', borderW: 0.015 });
    P.text('VR-Bank Rhein-Sieg', W / 2, (b0 + top) / 2 + 0.015, 0.25, { color: '#0a5aa5', weight: '700', maxW: W - 0.6 });
  }
}

/** Senkrechte Lamellen hinter Glas (Büro, Vereinsheim). */
function blinds(P, x0, x1, h0, h1) {
  P.rect(x0, x1, h0, h1, 'rgba(226,229,231,0.82)');
  for (let x = x0 + 0.045; x < x1; x += 0.09) P.rect(x, Math.min(x1, x + 0.012), h0, h1, 'rgba(0,0,0,0.07)');
}

/** Laubengang hinter dem Blendband: dunkel, hinten hellere Wand; xs = Schaukästen (weiß mit schwarzem Dach). */
function arcade(P, x0, x1, oH, xs) {
  P.rect(x0, x1, -P.plinth, oH, '#2c2d30');
  P.rect(x0 + 0.3, x1 - 0.3, -P.plinth, oH - 0.45, '#6d7075');
  P.rect(x0, x1, -P.plinth, 0.02, '#8a8780');
  for (const x of xs) {
    P.rect(x - 0.32, x + 0.32, 0.45, 1.85, '#e9ebec');
    P.glass(x - 0.26, x + 0.26, 0.55, 1.75, { light: true, interior: 'poster' });
    P.rect(x - 0.4, x + 0.4, 1.85, 2.15, '#1d1e20');
    P.rect(x - 0.05, x + 0.05, -P.plinth, 0.45, '#5b5e62');
  }
}

/** Weiße, glasierte Klinkerriemchen im Verband. */
function tiles(P, x0, x1, h0, h1) {
  P.rect(x0, x1, h0, h1, '#f1f1ee');
  for (let h = h0, row = 0; h < h1; h += 0.075, row++) {
    P.rect(x0, x1, h, Math.min(h1, h + 0.009), 'rgba(140,140,135,0.35)');
    for (let x = x0 + (row % 2) * 0.12; x < x1; x += 0.24) P.rect(x, Math.min(x1, x + 0.009), h, Math.min(h1, h + 0.075), 'rgba(140,140,135,0.3)');
  }
}

/** Kleiderständer vor einem Laden: Stange, darunter bunte Kleidungsstücke. */
function clothes(P, x0, x1, h0, h1) {
  P.rect(x0 - 0.05, x0 - 0.02, h0 - 0.15, h1 + 0.05, '#9aa0a6');
  P.rect(x1 + 0.02, x1 + 0.05, h0 - 0.15, h1 + 0.05, '#9aa0a6');
  for (let x = x0; x < x1 - 0.02;) {
    const w = 0.03 + P.rnd() * 0.035;
    P.rect(x, Math.min(x1, x + w), h0 + P.rnd() * 0.35, h1 - 0.02, `hsl(${P.rnd() * 360 | 0},${45 + P.rnd() * 35 | 0}%,${50 + P.rnd() * 25 | 0}%)`);
    x += w + 0.005;
  }
  P.rect(x0 - 0.05, x1 + 0.05, h1 - 0.02, h1 + 0.02, '#b8bcc0');
}

/** Markise von vorn: helles Tuch, unten ein Volant aus bunten Bögen. */
function awning(P, x0, x1, h0, h1) {
  P.rect(x0, x1, h0 + 0.18, h1, '#ece7dc');
  for (let x = x0 + 0.6; x < x1; x += 1.2) P.rect(x, x + 0.02, h0 + 0.18, h1, 'rgba(0,0,0,0.05)');
  const cols = ['#e5505e', '#f3c445', '#5a8ed8', '#c79ade', '#79c26f', '#ef8bb5', '#ee7f3b'];
  for (let i = 0, x = x0; x < x1 - 0.01; i++, x += 0.3) {
    const c = cols[i % cols.length], xe = Math.min(x1, x + 0.3);
    P.rect(x, xe, h0 + 0.08, h0 + 0.22, c);
    P.board(x, xe, h0, h0 + 0.16, { ellipse: true, bg: c });
  }
  P.rect(x0, x1, h0 + 0.2, h0 + 0.22, 'rgba(0,0,0,0.12)');
}

/** Edelstahlgeländer vor einer Terrasse. */
function railing(P, x0, x1, h0, h1) {
  const c = '#aeb3b8', n = Math.max(1, Math.round((x1 - x0) / 1.6));
  P.rect(x0, x1, h1 - 0.04, h1, c);
  P.rect(x0, x1, (h0 + h1) / 2 - 0.015, (h0 + h1) / 2 + 0.015, c);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; P.rect(x - 0.025, x + 0.025, h0, h1, c); }
}

/** Grauer Granit (Pfeiler, Bänder): Grundton mit feinen hellen und dunklen Körnern. */
function granite(P, x0, x1, h0, h1) {
  P.rect(x0, x1, h0, h1, '#a9a59f');
  const n = Math.round((x1 - x0) * (h1 - h0) * 260);
  for (let i = 0; i < n; i++) {
    const x = x0 + P.rnd() * (x1 - x0), h = h0 + P.rnd() * (h1 - h0);
    P.rect(x, Math.min(x1, x + 0.025), h, Math.min(h1, h + 0.025), P.rnd() < 0.5 ? 'rgba(60,58,55,0.35)' : 'rgba(245,243,238,0.4)');
  }
}

/** Postkartenständer: graues Gestell, Reihen bunter Karten. */
function cards(P, x0, x1, h0, h1) {
  P.rect(x0, x1, h0, h1, '#b4b8bc');
  for (let h = h0 + 0.1; h < h1 - 0.12; h += 0.2) {
    for (let x = x0 + 0.03; x < x1 - 0.1; x += 0.13) P.rect(x, x + 0.11, h, h + 0.16, `hsl(${P.rnd() * 360 | 0},${40 + P.rnd() * 40 | 0}%,${50 + P.rnd() * 30 | 0}%)`);
  }
}

/** Kleiderpuppe im Schaufenster: Rock, Oberteil, Kopf, Ständer. */
function dress(P, x, h0, col) {
  P.rect(x - 0.015, x + 0.015, h0, h0 + 0.2, '#8a8d90');
  P.rect(x - 0.22, x + 0.22, h0 + 0.2, h0 + 0.85, col);
  P.rect(x - 0.14, x + 0.14, h0 + 0.85, h0 + 1.32, col);
  P.board(x - 0.07, x + 0.07, h0 + 1.33, h0 + 1.52, { ellipse: true, bg: '#e9e4da' });
}

/** Staffelei mit Bild: Holzbeine, darauf eine Farbfläche (oben bei h). */
function easel(P, x, h0, h, col) {
  P.rect(x - 0.02, x + 0.02, h0, h + 0.1, '#a8865a');
  P.rect(x - 0.22, x - 0.18, h0, h - 0.4, '#a8865a');
  P.rect(x + 0.18, x + 0.22, h0, h - 0.4, '#a8865a');
  P.rect(x - 0.3, x + 0.3, h - 0.45, h, col);
}

/** Fachwerkstrebe von (xa, ha) nach (xb, hb), Breite bw: aus schmalen waagerechten Streifen. */
function brace(P, xa, ha, xb, hb, bw, col) {
  const n = Math.max(1, Math.ceil(Math.abs(hb - ha) * SHOP_PX)), lo = Math.min(ha, hb);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, h = ha + (hb - ha) * t, x = xa + (xb - xa) * t;
    P.rect(x - bw * 0.6, x + bw * 0.6, Math.max(lo, h - Math.abs(hb - ha) / n * 0.6), h + Math.abs(hb - ha) / n * 0.6, col);
  }
}

/**
 * Zeichenhilfe für eine Ladenfront. Koordinaten in Metern: x von links nach rechts (von der Straße aus
 * gesehen), h = Höhe über Straßenniveau (0 = Gehweg, negativ = Sockel bis zur Unterkante).
 */
function painter(g, W, top, plinth, seed, extra = {}) {
  const px = extra.px || SHOP_PX;
  /** Oberkante der Wand bei x (nur bei Fronten über die ganze Wand, sonst top). */
  const roofAt = (x) => {
    let best = -Infinity;
    for (const q of extra.outline || []) {
      for (let i = 0, n = q.length / 2; i < n; i++) {
        const j = (i + 1) % n, ax = q[2 * i], ay = q[2 * i + 1], bx = q[2 * j], by = q[2 * j + 1];
        if (x < Math.min(ax, bx) - 1e-6 || x > Math.max(ax, bx) + 1e-6) continue;
        best = Math.max(best, Math.abs(bx - ax) < 1e-6 ? Math.max(ay, by) : ay + (by - ay) * (x - ax) / (bx - ax));
      }
    }
    return best === -Infinity ? top : best;
  };
  const X = (m) => m * px;
  const Y = (h) => (top - h) * px;
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rect = (x0, x1, h0, h1, col) => {
    if (x1 <= x0 || h1 <= h0) return;
    g.fillStyle = col; g.fillRect(X(x0), Y(h1), X(x1 - x0), (h1 - h0) * px);
  };
  const clip = (x0, x1, h0, h1, fn) => {
    g.save(); g.beginPath(); g.rect(X(x0), Y(h1), X(x1 - x0), (h1 - h0) * px); g.clip(); fn(); g.restore();
  };
  // Innenraum hinter Glas: nur Andeutungen (Regale, Theke, warmes Licht)
  const interior = (kind, x0, x1, h0, h1) => {
    const w = x1 - x0, hh = h1 - h0;
    if (kind === 'counter' || kind === 'cafe') {
      const gr = g.createLinearGradient(0, Y(h1), 0, Y(h0));
      gr.addColorStop(0, 'rgba(255,214,160,0.28)'); gr.addColorStop(1, 'rgba(120,64,30,0.32)');
      g.fillStyle = gr; g.fillRect(X(x0), Y(h1), X(w), hh * px);
      if (kind === 'counter') {
        rect(x0 + 0.1, x1 - 0.1, h0 + 0.3, h0 + 0.8, 'rgba(228,228,222,0.5)');       // Kühltheke
        rect(x0 + 0.1, x1 - 0.1, h0 + 0.8, h0 + 0.85, 'rgba(200,64,52,0.55)');
      } else {
        for (let x = x0 + 0.5; x < x1 - 0.4; x += 1.3 + rnd() * 0.6) {               // Tische und Stühle
          rect(x, x + 0.6, h0 + 0.45, h0 + 0.5, 'rgba(60,40,28,0.55)');
          rect(x + 0.27, x + 0.33, h0, h0 + 0.45, 'rgba(60,40,28,0.45)');
        }
      }
    } else if (kind === 'shop' || kind === 'shoes' || kind === 'pharmacy') {
      rect(x0, x1, h0, h1, 'rgba(255,250,240,0.06)');
      const shelf = kind === 'pharmacy' ? 'rgba(238,238,234,0.5)' : 'rgba(205,205,198,0.35)';
      for (let k = 1; k <= 3; k++) {
        const hs = h0 + hh * (0.12 + 0.24 * k);
        rect(x0 + 0.06, x1 - 0.06, hs - 0.025, hs, shelf);
        for (let x = x0 + 0.1; x < x1 - 0.18; x += 0.1 + rnd() * 0.14) {
          const c = kind === 'pharmacy' ? (rnd() < 0.6 ? 'rgba(242,242,240,0.62)' : 'rgba(205,60,60,0.5)')
            : kind === 'shoes' ? `rgba(${110 + rnd() * 110 | 0},${95 + rnd() * 90 | 0},${80 + rnd() * 80 | 0},0.6)`
              : `hsla(${rnd() * 360 | 0},55%,58%,0.55)`;
          rect(x, x + 0.05 + rnd() * 0.07, hs, hs + 0.07 + rnd() * 0.13, c);
        }
      }
    } else if (kind === 'gallery') {
      rect(x0, x1, h0, h1, 'rgba(255,255,255,0.08)');
      for (let x = x0 + 0.35; x < x1 - 0.3; x += 0.9 + rnd() * 0.4) {               // Vitrinensockel
        rect(x, x + 0.32, h0, h0 + 0.95, 'rgba(240,240,236,0.55)');
        rect(x + 0.1, x + 0.22, h0 + 0.95, h0 + 1.0, 'rgba(212,175,55,0.7)');
      }
    } else if (kind === 'empty') {
      rect(x0, x1, h0 + hh * 0.15, h1, 'rgba(230,226,218,0.16)');
    } else if (kind === 'display') {
      rect(x0, x1, h0, h0 + 0.3, 'rgba(150,170,160,0.45)');                         // Dekotisch
      for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.7 + rnd() * 0.5) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(214,170,90,0.7)' : 'rgba(236,140,40,0.7)';
        g.beginPath(); g.arc(X(x), Y(h0 + 0.8 + rnd() * 0.8), 0.13 * px, 0, Math.PI * 2); g.fill();
      }
    } else if (kind === 'poster') {
      rect(x0 + w * 0.3, x0 + w * 0.6, h0 + hh * 0.08, h1 - hh * 0.1, 'rgba(232,226,220,0.55)');
    }
  };

  /**
   * Regel 1 aus CLAUDE.md, hart durchgesetzt: ein Fenster muss VOLLSTAENDIG sichtbar sein und ringsum
   * mindestens 10 % seiner eigenen Breite bzw. Hoehe Wand um sich haben. Schneidende Kanten sind der
   * Rand der Leinwand (= Hauskante), die Wandoberkante an dieser Stelle (Traufe/Dachschraege, bei
   * `full`-Fronten aus roofAt) und die Sockelunterkante.
   *
   * Passt es nicht, wird das Fenster erst verkleinert ("notfalls auch kleinere") und, wenn dann kein
   * sinnvolles Fenster mehr uebrig bleibt, ganz weggelassen ("lieber eine ruhige Wand").
   *
   * Ausnahme unten: ein Schaufenster, das auf dem Gehweg steht (h0 <= 0,3 m), ist nicht angeschnitten —
   * dort ist bauartbedingt keine Wand. Seitlich und oben gilt die Regel auch fuer Schaufenster.
   * Rahmen (o.outer) und Fensterbank ragen etwas ueber die Oeffnung hinaus; das ist eingerechnet.
   */
  const SHOPFRONT_H = 0.3;
  const fitWindow = (x0, x1, h0, h1, o) => {
    const sur = o.surround ? 0.1 : 0;                      // Fensterumrandung ragt ueber die Oeffnung hinaus
    const padX = Math.max(o.outer ? 0.06 : 0.04, sur), padB = Math.max(0.07, sur);
    let yT = top;
    if (extra.full) { yT = Infinity; for (let i = 0; i <= 8; i++) yT = Math.min(yT, roofAt(x0 + (x1 - x0) * i / 8)); }
    yT -= sur;
    const xL = padX, xR = W - padX, yB = -plinth + padB;
    const a = Math.max(x0, (xL + 0.1 * x1) / 1.1);
    const b = Math.min(x1, (xR + 0.1 * a) / 1.1);
    const c = h0 <= SHOPFRONT_H ? h0 : Math.max(h0, (yB + 0.1 * h1) / 1.1);
    const d = Math.min(h1, (yT + 0.1 * c) / 1.1);
    if (b - a < 0.3 || d - c < 0.35) {
      console.warn(`Fenster weggelassen (Regel 1): x ${x0.toFixed(2)}..${x1.toFixed(2)}, h ${h0.toFixed(2)}..${h1.toFixed(2)} bei W=${W.toFixed(2)}, Wandoberkante ${yT.toFixed(2)}`);
      return null;
    }
    if (Math.abs(a - x0) > 0.005 || Math.abs(b - x1) > 0.005 || Math.abs(c - h0) > 0.005 || Math.abs(d - h1) > 0.005) {
      console.warn(`Fenster verkleinert (Regel 1): x ${x0.toFixed(2)}..${x1.toFixed(2)} -> ${a.toFixed(2)}..${b.toFixed(2)}, h ${h0.toFixed(2)}..${h1.toFixed(2)} -> ${c.toFixed(2)}..${d.toFixed(2)} bei W=${W.toFixed(2)}`);
    }
    return [a, b, c, d];
  };

  return {
    W, top, plinth, rnd, rect, roofAt, fitWindow,
    full: !!extra.full,            // Front bedeckt die ganze Wand (Giebel inklusive)
    eave: extra.eave ?? top,       // Traufhöhe dieser Wand über Straßenniveau
    /**
     * Eigenes Foto (entzerrt, siehe loadShopPhotos) in den Bereich x0..x1, h0..h1 legen. down = Meter, um die
     * die unterste Bildzeile nach unten verlängert wird (Sockel am Hang). false, wenn das Foto fehlt.
     */
    photo(name, x0 = 0, x1 = W, h0 = 0, h1 = top, down = 0) {
      const img = PHOTOS.get(name);
      if (!img) return false;
      g.drawImage(img, X(x0), Y(h1), X(x1 - x0), (h1 - h0) * px);
      if (down > 0) g.drawImage(img, 0, img.height - 2, img.width, 2, X(x0), Y(h0), X(x1 - x0), down * px);
      return true;
    },
    /** Putz mit leichter Körnung. */
    plaster(col, h0 = -plinth, h1 = top, x0 = 0, x1 = W) {
      rect(x0, x1, h0, h1, col);
      const n = Math.round((x1 - x0) * (h1 - h0) * 140);
      for (let i = 0; i < n; i++) {
        const v = rnd() < 0.5 ? 0 : 255;
        g.fillStyle = `rgba(${v},${v},${v},${0.05 * rnd()})`;
        g.fillRect(X(x0 + rnd() * (x1 - x0)), Y(h0 + rnd() * (h1 - h0)), 1 + rnd() * 2, 1 + rnd() * 2);
      }
    },
    /** Natursteinverblendung (Bruchstein, beige-grau). */
    stone(x0, x1, h0, h1, base = [203, 189, 160]) {
      rect(x0, x1, h0, h1, '#8f877a');
      const rowH = 0.22;
      for (let h = h0, row = 0; h < h1; h += rowH, row++) {
        let x = x0 - (row % 2) * 0.2;
        while (x < x1) {
          const w = 0.32 + rnd() * 0.3, j = (rnd() - 0.5) * 34;
          const c = `rgb(${base[0] + j | 0},${base[1] + j | 0},${base[2] + j * 0.8 | 0})`;
          rect(Math.max(x, x0) + 0.015, Math.min(x + w, x1) - 0.015, h + 0.015, Math.min(h + rowH, h1) - 0.015, c);
          x += w;
        }
      }
    },
    /** Schieferbehang (Reihen kleiner Platten). */
    slate(x0, x1, h0, h1) {
      rect(x0, x1, h0, h1, '#3a3f46');
      clip(x0, x1, h0, h1, () => {
        for (let h = h1 - 0.11, row = 0; h > h0 - 0.11; h -= 0.11, row++) {
          for (let x = x0 - (row % 2) * 0.09; x < x1; x += 0.18) {
            const l = 58 + rnd() * 18;
            rect(x, x + 0.165, h + 0.02, h + 0.11, `rgb(${l | 0},${(l + 4) | 0},${(l + 11) | 0})`);
          }
        }
      });
    },
    /** Dunkle Holzverkleidung mit feiner Maserung. */
    wood(x0, x1, h0, h1, col) {
      rect(x0, x1, h0, h1, col);
      for (let i = 0, n = Math.round((x1 - x0) * 30); i < n; i++) {
        g.fillStyle = `rgba(255,255,255,${0.025 * rnd()})`;
        g.fillRect(X(x0 + rnd() * (x1 - x0)), Y(h1), 1, (h1 - h0) * px);
      }
    },
    /** Sockelstreifen über die ganze Breite (bis zur Unterkante). */
    plinthBand(col, h1 = 0.3) {
      rect(0, W, -plinth, h1, col);
      rect(0, W, h1 - 0.03, h1, 'rgba(0,0,0,0.12)');
    },
    /** Glasfläche mit Verlauf, Spiegelung und optionalem Innenraum / Milchglas. */
    glass(x0, x1, h0, h1, o = {}) {
      const gr = g.createLinearGradient(X(x0), Y(h1), X(x1), Y(h0));
      gr.addColorStop(0, o.light ? '#90a5b5' : '#6d8292'); gr.addColorStop(0.5, '#34414d'); gr.addColorStop(1, '#232c35');
      g.fillStyle = gr; g.fillRect(X(x0), Y(h1), X(x1 - x0), (h1 - h0) * px);
      if (o.interior) interior(o.interior, x0, x1, h0, h1);
      clip(x0, x1, h0, h1, () => {
        g.fillStyle = 'rgba(255,255,255,0.07)';
        const w = x1 - x0, hh = h1 - h0;
        for (const f of [0.15, 0.58]) {
          g.beginPath();
          g.moveTo(X(x0 + w * f), Y(h0)); g.lineTo(X(x0 + w * f + hh * 0.5), Y(h1));
          g.lineTo(X(x0 + w * f + hh * 0.5 + 0.35), Y(h1)); g.lineTo(X(x0 + w * f + 0.35), Y(h0));
          g.closePath(); g.fill();
        }
      });
      if (o.frosted) {
        const hf = h0 + (h1 - h0) * o.frosted;
        rect(x0, x1, h0, hf, 'rgba(236,240,242,0.82)');
        if (o.stripe) rect(x0, x1, hf - 0.06, hf - 0.03, o.stripe);
      }
    },
    /** Fenster/Schaufenster: Rahmen, Glas, Sprossen, Fensterbank. */
    window(x0, x1, h0, h1, o = {}) {
      const fit = fitWindow(x0, x1, h0, h1, o);          // Regel 1: ganz sichtbar, 10 % Wand ringsum
      if (!fit) return;
      [x0, x1, h0, h1] = fit;
      const t = o.t ?? 0.08, fr = o.frame || '#f4f4f2';
      if (o.outer) rect(x0 - 0.06, x1 + 0.06, h0 - 0.06, h1 + 0.06, o.outer);
      rect(x0 - 0.04, x1 + 0.04, h0 - 0.07, h0, 'rgba(0,0,0,0.18)');
      rect(x0, x1, h0, h1, fr);
      this.glass(x0 + t, x1 - t, h0 + t, h1 - t, o);
      for (let k = 1, n = o.mullions || 0; k <= n; k++) {
        const xm = x0 + (x1 - x0) * k / (n + 1);
        rect(xm - t * 0.35, xm + t * 0.35, h0, h1, fr);
      }
      if (o.transom) { const ht = h1 - o.transom; rect(x0, x1, ht - t * 0.35, ht + t * 0.35, fr); }
    },
    /** Tür: Glas, Holz mit Sprossenfenster, Blech oder offen. */
    door(x0, x1, h0, h1, o = {}) {
      const t = o.t ?? 0.07, fr = o.frame || '#f4f4f2';
      rect(x0, x1, h0, h1, fr);
      const a = x0 + t, b = x1 - t, c = h0 + t * 0.5, d = h1 - t;
      if (o.open) {
        rect(a, b, c, d, '#2b2a26');
        interior('shop', a, b, c, d);
      } else if (o.glass) {
        this.glass(a, b, c, d, { light: true });
      } else if (o.wood) {
        this.wood(a, b, c, d, o.wood);
        const gx0 = a + (b - a) * 0.2, gx1 = b - (b - a) * 0.2, gy0 = c + (d - c) * 0.55, gy1 = d - (d - c) * 0.1;
        this.glass(gx0, gx1, gy0, gy1, { light: true });
        for (let k = 1; k < 3; k++) rect(gx0 + (gx1 - gx0) * k / 3 - 0.012, gx0 + (gx1 - gx0) * k / 3 + 0.012, gy0, gy1, o.wood);
        for (let k = 1; k < 4; k++) rect(gx0, gx1, gy0 + (gy1 - gy0) * k / 4 - 0.012, gy0 + (gy1 - gy0) * k / 4 + 0.012, o.wood);
      } else {
        rect(a, b, c, d, o.panel || '#55595e');
      }
      if (o.transom) rect(x0, x1, h1 - o.transom - t * 0.35, h1 - o.transom + t * 0.35, fr);
      if (o.double) rect((x0 + x1) / 2 - t * 0.3, (x0 + x1) / 2 + t * 0.3, h0, h1, fr);
      if (!o.open) { const hx = b - 0.1; rect(hx, hx + 0.03, h0 + 0.85, h0 + 1.25, '#c9cccf'); }
      if (o.label) this.text(o.label, (x0 + x1) / 2, h0 + 1.75, 0.07, { color: '#ffffff', weight: '700', maxW: (b - a) * 0.9 });
    },
    /** Treppenstufen vor einem Eingang (frontal gesehen). */
    steps(x0, x1, h0, h1, n = 2, col = '#9b9892') {
      const dh = (h1 - h0) / n;
      for (let i = 0; i < n; i++) {
        const k = i * 0.06;
        rect(x0 + k, x1 - k, h0 + i * dh, h0 + (i + 1) * dh, col);
        rect(x0 + k, x1 - k, h0 + (i + 1) * dh - 0.02, h0 + (i + 1) * dh, 'rgba(255,255,255,0.28)');
      }
    },
    /** Vordach (Kante + Schatten darunter). */
    canopy(x0, x1, h, thick = 0.1, col = '#43474d', glassy = false) {
      rect(x0, x1, h - thick - 0.22, h - thick, 'rgba(0,0,0,0.12)');
      rect(x0, x1, h - thick, h, col);
      if (glassy) rect(x0, x1, h - 0.02, h, 'rgba(255,255,255,0.55)');
    },
    /** Schildtafel, optional mit Rand, runden Ecken, als Oval (ellipse) oder mit Farbverlauf von oben nach unten (grad). */
    board(x0, x1, h0, h1, o = {}) {
      g.save();
      g.beginPath();
      const r = (o.radius || 0) * px;
      if (o.ellipse) g.ellipse(X((x0 + x1) / 2), Y((h0 + h1) / 2), X(x1 - x0) / 2, (h1 - h0) * px / 2, 0, 0, Math.PI * 2);
      else if (r && g.roundRect) g.roundRect(X(x0), Y(h1), X(x1 - x0), (h1 - h0) * px, r);
      else g.rect(X(x0), Y(h1), X(x1 - x0), (h1 - h0) * px);
      if (o.grad) {
        const gr = g.createLinearGradient(0, Y(h1), 0, Y(h0));
        o.grad.forEach((c, i) => gr.addColorStop(i / (o.grad.length - 1), c));
        g.fillStyle = gr;
      } else g.fillStyle = o.bg || '#ffffff';
      g.fill();
      if (o.border) { g.lineWidth = (o.borderW || 0.025) * px; g.strokeStyle = o.border; g.stroke(); }
      g.restore();
      if (!o.ellipse) rect(x0, x1, h0 - 0.05, h0, 'rgba(0,0,0,0.14)');
    },
    /** Busch im Pflanzkübel: ein paar grüne Kreise um (xc, h0) mit Breite w und Höhe hh. */
    shrub(xc, h0, w, hh) {
      for (let i = 0; i < 7; i++) {
        const x = xc + (rnd() - 0.5) * w * 0.7, h = h0 + hh * (0.3 + rnd() * 0.45), rr = (0.16 + rnd() * 0.1) * Math.min(w, hh * 2);
        g.fillStyle = `rgb(${52 + rnd() * 30 | 0},${96 + rnd() * 40 | 0},${48 + rnd() * 22 | 0})`;
        g.beginPath(); g.arc(X(x), Y(h), rr * px, 0, Math.PI * 2); g.fill();
      }
    },
    /** Schriftzug, mittig um (xc, h); verkleinert sich bei Bedarf auf maxW. */
    text(str, xc, h, size, o = {}) {
      g.save();
      let fs = size * px;
      const setFont = () => { g.font = `${o.style || 'normal'} ${o.weight || '600'} ${fs}px ${o.font || SANS}`; };
      setFont();
      if ('letterSpacing' in g) g.letterSpacing = `${(o.spacing || 0) * px}px`;
      if (o.maxW) { const w = g.measureText(str).width; if (w > o.maxW * px) { fs *= o.maxW * px / w; setFont(); } }
      g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
      if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = fs * 0.08; g.shadowOffsetY = fs * 0.05; }
      if (o.stroke) { g.lineWidth = Math.max(1, fs * 0.09); g.lineJoin = 'round'; g.strokeStyle = o.stroke; g.strokeText(str, X(xc), Y(h)); }
      g.fillStyle = o.color || '#222222';
      g.fillText(str, X(xc), Y(h));
      g.restore();
    },
    /** Mehrfarbiger Schriftzug in einer Zeile: parts = [[Text, Farbe, Stärke, Schrift?], …], h = Grundlinie. */
    run(parts, xc, h, size, o = {}) {
      g.save();
      let fs = size * px;
      const fontOf = (p) => `normal ${p[2] || '600'} ${fs}px ${p[3] || o.font || SANS}`;
      const measure = () => parts.map(p => { g.font = fontOf(p); return g.measureText(p[0]).width; });
      let ws = measure(), tot = ws.reduce((a, b) => a + b, 0);
      if (o.maxW && tot > o.maxW * px) { fs *= o.maxW * px / tot; ws = measure(); tot = ws.reduce((a, b) => a + b, 0); }
      let x = X(xc) - tot / 2;
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      parts.forEach((p, i) => { g.font = fontOf(p); g.fillStyle = p[1]; g.fillText(p[0], x, Y(h)); x += ws[i]; });
      g.restore();
    },
    /** Hausnummer. */
    number(str, xc, h, size = 0.2) {
      this.text(str, xc, h, size, { color: '#33373c', weight: '700' });
    },
  };
}

/**
 * Alle Ladenfronten zeichnen und in einen Atlas packen.
 * items: [{ shop, width, top, plinth, photo? }] (Meter) → { canvas, rects: [{ u0, u1, vTop, vBot }] } (UV, wie flipY).
 */
export function drawShopAtlas(items) {
  const PAD = 6, AW = 2048;
  // Vor diesen standen früher weitere Fronten (Rückseite von Nr. 28, jetzt much-haus28.js): die übrigen behalten ihre Körnung
  // … der Rathaus-Grill (jetzt much-haupt50.js) vor Schulstraße 33a und Renani (much-haupt48.js) vor Schulstraße 14, die drei am Haus 44 (much-haupt44.js) vor Schulstraße 31, die zwei am Hazal (much-haupt34.js) vor Hauptstraße 32, die Goldschmiede (much-nord29.js) vor Schulstraße 13, Strick & Chic (much-nord31.js) vor der Garage an der Hangmauer, Klement (much-nord27.js) vor Schulstraße 35 und vor der Garage, Yoga & Pilates (much-nord25.js) vor den Garagen der Schulstraße 14, der Friseur in Nr. 23 (much-nord23.js) vor der Schulstraße 24, die beiden Hälften der Praxis in Nr. 21 (much-nord21.js) vor dem Friseur in Nr. 39 und der Schulstraße 35, die Tourist-Info in Nr. 33 (much-nord33.js) vor der Schulstraße 20, Fedder in Nr. 19 (much-nord19.js) vor dem Immobilien-Büro am Kirchplatz, GeschmackSache mit Giebel (much-nord17.js) vor Hauptstraße 12, die Schublade vor Kirchplatz 6
  const FRUEHER = { 'Descanso · Tapasbar': 6, 'Schulstraße 9 (Balkon)': 1, 'Schulstraße 28': 1,  'Kirchplatz 6': 1, 'Immobilien': 1, 'Schulstraße 20': 1, 'Neuapostolische Kirche': 3, 'Garage an der Hangmauer': 3, 'Schulstraße 35': 2, 'Schulstraße 13': 1, 'Hauptstraße 32': 5, 'Schulstraße 33a (rechts)': 1, 'Schulstraße 14': 1, 'Schulstraße 4': 2, 'Coiffeur Schulstraße 21': 2, 'Schulstraße 30': 4, 'VR-Bank Rhein-Sieg': 1, 'Hauptstraße 30 (Überhang Süd)': 2, 'Schulstraße 31': 4, 'Schulstraße 14 (Garagen)': 2, 'Schulstraße 24': 2 };
  let platz = 0;
  const imgs = items.map((it) => {
    platz += FRUEHER[it.shop.name] || 0;
    const c = document.createElement('canvas'), saat = it.shop.saat ?? 977 + platz++ * 7919;      // eigene Zahl (saat): spätere Fronten behalten ihre Körnung
    const ppm = it.px || SHOP_PX;
    c.width = Math.max(8, Math.min(AW - 2 * PAD, Math.round(it.width * ppm)));
    c.height = Math.max(8, Math.round((it.top + it.plinth) * ppm));
    const g = c.getContext('2d');
    g.fillStyle = '#eeeeea'; g.fillRect(0, 0, c.width, c.height);
    try {
      const P = painter(g, it.width, it.top, it.plinth, saat, it);
      if (it.photo) {                // Foto der ganzen Wand; Putz darunter füllt Stellen, die das Foto nicht zeigt
        P.plaster(it.shop.tint || '#f2f1ec');
        P.photo(it.photo, 0, P.W, 0, P.top, P.plinth);
      } else it.shop.draw(P);
    } catch (err) { console.warn('Ladenfront nicht gezeichnet:', it.shop.name, err); }
    return c;
  });
  // Skyline-Packen: höchste Bilder zuerst, jedes an die niedrigste freie Stelle (hohe Giebelbilder lassen
  // daneben Platz für mehrere Reihen normaler Fronten)
  const order = imgs.map((_, i) => i).sort((a, b) => imgs[b].height - imgs[a].height || imgs[b].width - imgs[a].width);
  let sky = [{ x: 0, w: AW, y: 0 }];
  const pos = [];
  for (const i of order) {
    const w = imgs[i].width + 2 * PAD, h = imgs[i].height + 2 * PAD;
    let bx = 0, by = Infinity;
    for (let s = 0; s < sky.length && sky[s].x + w <= AW; s++) {
      let y = 0;
      for (let t = s; t < sky.length && sky[t].x < sky[s].x + w; t++) y = Math.max(y, sky[t].y);
      if (y < by) { by = y; bx = sky[s].x; }
    }
    pos[i] = { x: bx + PAD, y: by + PAD };
    const next = [];
    for (const sg of sky) {
      if (sg.x + sg.w <= bx || sg.x >= bx + w) { next.push(sg); continue; }
      if (sg.x < bx) next.push({ x: sg.x, w: bx - sg.x, y: sg.y });
      if (sg.x + sg.w > bx + w) next.push({ x: bx + w, w: sg.x + sg.w - bx - w, y: sg.y });
    }
    next.push({ x: bx, w, y: by + h });
    next.sort((p, q) => p.x - q.x);
    sky = next.reduce((acc, sg) => {
      const l = acc[acc.length - 1];
      if (l && l.y === sg.y && l.x + l.w === sg.x) l.w += sg.w; else acc.push({ ...sg });
      return acc;
    }, []);
  }
  const AH = Math.max(...sky.map(sg => sg.y));
  const atlas = document.createElement('canvas');
  atlas.width = AW; atlas.height = AH;
  const g = atlas.getContext('2d');
  imgs.forEach((c, i) => {
    const { x: px0, y: py0 } = pos[i], w = c.width, h = c.height;
    g.drawImage(c, px0, py0);
    // Randpixel in den Zwischenraum verlängern: keine Farbsäume aus Nachbarbildern bei Mipmaps
    g.drawImage(c, 0, 0, 1, h, px0 - PAD, py0, PAD, h);
    g.drawImage(c, w - 1, 0, 1, h, px0 + w, py0, PAD, h);
    g.drawImage(c, 0, 0, w, 1, px0, py0 - PAD, w, PAD);
    g.drawImage(c, 0, h - 1, w, 1, px0, py0 + h, w, PAD);
  });
  const rects = imgs.map((c, i) => ({
    u0: pos[i].x / AW, u1: (pos[i].x + c.width) / AW,
    vTop: 1 - pos[i].y / AH, vBot: 1 - (pos[i].y + c.height) / AH,
  }));
  return { canvas: atlas, rects };
}
