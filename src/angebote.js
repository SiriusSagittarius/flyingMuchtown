/**
 * Echte Seiten der Geschäfte und Orte in Much: Angebote, Prospekte, Speisekarten, Websites. Sie öffnen sich in einem
 * neuen Tab. Stand der Links: 15.12.2026 (REWE mit der Seite des Markts in Much, Penny, Norma und ALDI mit ihrer
 * Angebotsseite, dort wählt man den Markt).
 *
 * ORTE: Punkt in Spielkoordinaten der Karte „much“ mit Umkreis r (Penny und Norma wie die Erkundungstour in explore.js,
 * REWE und ALDI vor ihren Eingängen am Parkplatz, much-maerkte.js; Tankstelle wie die Lieferfahrt in events-boards.js).
 * LAEDEN: Läden an der Hauptstraße, erkannt am Namen der Ladenfront (much-shops.js). Ihr Punkt liegt vor der Front,
 * wie der Eingangs-Marker in shops-interior.js.
 * Davor bietet der Hinweis unten [F] an (main.js). Begehbare Läden zeigen dort „betreten“, der Link steht dann im
 * Ladenfenster (shops-interior.js).
 */

export const ORTE = [
  { name: 'REWE Dornseifer', was: 'Wochenangebote', icon: '🛒', x: 596, z: 128, r: 20,
    url: 'https://www.rewe.de/angebote/much/1761622/rewe-dornseifer-wahnbachtalstr-3/' },
  { name: 'ALDI SÜD', was: 'Angebote', icon: '🛒', x: 607, z: 140, r: 16, url: 'https://www.aldi-sued.de/angebote' },
  { name: 'PENNY', was: 'Angebote & Prospekt', icon: '🛒', x: -458, z: 65, r: 22, url: 'https://www.penny.de/angebote' },
  { name: 'NORMA', was: 'Wochenangebote', icon: '🛒', x: -526, z: 88, r: 22, url: 'https://www.norma-online.de/de/angebote/' },
  { name: 'Aral-Tankstelle', was: 'Website', icon: '⛽', x: 630, z: -6, r: 20,
    url: 'https://tankstelle.aral.de/much/marienfelder-strasse-2/28325900' },
  { name: 'Rathaus Much', was: 'Bürgerservice', icon: '🏛️', x: 1.7, z: -103, r: 18, url: 'https://www.much.de/rathaus/buergerservice' },
  { name: 'Kreissparkasse', was: 'Filiale Much', icon: '🏦', x: 343.1, z: -70.6, r: 12,
    url: 'https://www.sparkasse.de/standorte/filialen/kreissparkasse-koeln-filiale-much-160560' },
  // Dr.-Wirtz-Straße 6–10: das lange Haus Nr. 6 und Nr. 10 dahinter (ALKIS), Punkt in der Mitte von beiden
  { name: 'Landfuxx Much', was: 'Baumarkt, Garten & Tier', icon: '🛠️', x: 328, z: -150, r: 32, url: 'https://landfuxx-much.de/' },
];

const LAEDEN = [
  { re: /ernsting/i, name: "Ernsting's family", was: 'Angebote', icon: '🛒', url: 'https://www.ernstings-family.de/sale' },
  { re: /heimann/i, name: 'Bäckerei Heimann', was: 'Aktuelles', icon: '🥖', url: 'https://baeckerei-heimann.de/aktuelles/' },
  { re: /hazal/i, name: 'Hazal', was: 'Speisekarte & Bestellen', icon: '🍽️', url: 'https://hazal-much.de/' },
  { re: /schublade/i, name: 'Die Schublade', was: 'Website', icon: '🍺', url: 'http://www.dieschublade.de/' },   // die Seite gibt es nur mit http
  { re: /wok mei/i, name: 'Wok Mei', was: 'Speisekarte & Bestellen', icon: '🍽️', url: 'https://www.wokmei.de/' },
  { re: /medo/i, name: 'MEDO', was: 'Speisekarte', icon: '🍽️', url: 'https://www.medo-much.de/' },
  { re: /fedder/i, name: 'Metzgerei Fedder', was: 'Metzgerei & Catering', icon: '🥩', url: 'https://www.fedder-much.de/metzgerei/' },
  { re: /hirsch-apotheke/i, name: 'Hirsch-Apotheke', was: 'Website', icon: '💊', url: 'https://hirsch-apotheke-much.de/' },
  { re: /klement/i, name: 'Michael Klement', was: 'Website', icon: '📚', url: 'https://www.schreibwaren-klement.de/' },
  { re: /elektronik haas/i, name: 'Elektronik Haas', was: 'Website', icon: '📺', url: 'https://www.elektronik-haas.de/' },
  { re: /tourist-information/i, name: 'Gemeinde Much', was: 'Website', icon: 'ℹ️', url: 'https://www.much.de/' },
  { re: /vr-bank/i, name: 'VR-Bank Bonn Rhein-Sieg', was: 'Website', icon: '🏦', url: 'https://www.vrbank-brs.de/' },
];

const HOEHE = 12;     // m über dem Boden: wer höher fliegt, bekommt an einem Ort keinen Hinweis
let vorFronten = [];  // Punkte vor den Ladenfronten der geladenen Karte

/** Punkte vor den Läden mit eigener Seite setzen (Ladenliste der Karte wie für shops.setShops, sonst leer). */
export function angeboteSetzen(shops, groundAt) {
  vorFronten = [];
  for (const s of shops || []) {
    const l = ladenAngebot(s.name);
    if (!l || !s.center || !s.normal) continue;
    const x = s.center[0] + s.normal[0] * 2.1, z = s.center[1] + s.normal[1] * 2.1;
    vorFronten.push({ ...l, x, z, y: groundAt ? groundAt(x, z) : (s.base || 0) });
  }
}

/** Ort oder Laden, vor dem man gerade steht, sonst null (nur auf der Karte „much“ fragen). */
export function angebotBei(pos, groundAt) {
  let best = null, bd = Infinity;
  for (const o of ORTE) {
    const d = Math.hypot(pos.x - o.x, pos.z - o.z);
    if (d < o.r && d < bd) { bd = d; best = o; }
  }
  if (best && groundAt && pos.y - groundAt(pos.x, pos.z) > HOEHE) best = null;
  for (const f of vorFronten) {                       // Reichweite wie die Eingänge (shops-interior.js)
    const d = Math.hypot(pos.x - f.x, pos.z - f.z);
    if (d < 7.2 && d < bd && Math.abs(pos.y - (f.y + 1.5)) < 7.5) { bd = d; best = f; }
  }
  return best;
}

/** Eigene Seite eines Ladens an der Hauptstraße (Name der Ladenfront), sonst null. */
export const ladenAngebot = (name) => LAEDEN.find((l) => l.re.test(name || '')) || null;

/** Seite im neuen Tab öffnen. false: der Browser hat es blockiert (geht nur direkt nach Taste oder Klick). */
export function angebotOeffnen(url) {
  const w = window.open(url, '_blank');
  if (!w) return false;
  try { w.opener = null; } catch { /* schon fremde Seite */ }
  return true;
}
