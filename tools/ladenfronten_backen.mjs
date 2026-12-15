/**
 * Ladenfronten von Much einmal malen und als Bild speichern: assets/nrw/much/ladenfronten.webp + ladenfronten.json.
 * Das Spiel nimmt dann das Bild, statt bei jedem Start alle Fronten neu zu malen (das dauerte Sekunden, siehe
 * src/nrw-level.js shopFrontMesh). Neu backen, wenn sich an einer Front etwas ändert: much-shops.js, much-houses.js,
 * Fotos in assets/nrw/much/fronts/, Häuser oder Straßen. Vergisst man es, merkt das Spiel das selbst (Prüfsumme
 * über den Zeichen-Code, Fotogrößen, Lage der Fronten) und malt wieder beim Start: langsamer, aber richtig.
 *
 * Aufruf: lokalen Server im Projektordner starten, dann mit dem Browser-Werkzeug (Skill browser-automation)
 *   node <skill>/browser.mjs "http://127.0.0.1:8124/index.html?backen=1" --script tools/ladenfronten_backen.mjs --timeout 120000
 * ?backen=1 wirkt nur auf localhost/127.0.0.1: das Spiel malt frisch und legt das Bild im DOM ab (#ladenfronten-back).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ZIEL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'nrw', 'much');

export default async function run(page) {
  const el = await page.waitForSelector('#ladenfronten-back', { state: 'attached', timeout: 180000 });
  const d = JSON.parse(await el.textContent());
  if (!d.schluessel || d.schluessel.split('#').length < 3 || !d.schluessel.split('#')[1]) {
    throw new Error('Kein vollständiger Schlüssel: der Stand der Zeichen-Quellen fehlt');
  }
  const kopf = 'data:image/webp;base64,';
  if (!d.daten.startsWith(kopf)) throw new Error('Der Browser hat kein WebP geliefert');
  const bild = Buffer.from(d.daten.slice(kopf.length), 'base64');
  const info = { bild: 'ladenfronten.webp', breite: d.breite, hoehe: d.hoehe, schluessel: d.schluessel, rects: d.rects };
  // erst .neu schreiben, dann umbenennen: nie ein halbes Bild neben einer neuen Beschreibung
  const webp = path.join(ZIEL, 'ladenfronten.webp'), json = path.join(ZIEL, 'ladenfronten.json');
  fs.writeFileSync(webp + '.neu', bild);
  fs.writeFileSync(json + '.neu', JSON.stringify(info));
  fs.renameSync(webp + '.neu', webp);
  fs.renameSync(json + '.neu', json);
  return { gespeichert: [webp, json], breite: d.breite, hoehe: d.hoehe, kB: Math.round(bild.length / 1024), fronten: d.rects.length };
}
