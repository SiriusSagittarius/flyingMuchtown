/**
 * Häuser in Much, die nach Svens Fotos einzeln gebaut sind (ab 24.12.2026). Jedes Haus steht in einer eigenen Datei und liefert
 *   { name, felder, malen(feld), umbauen(haeuser, gauben) → Haus oder false, bauen(B, H), gelaende(D), hoehe(x, z) }
 * (die letzten beiden nur, wenn nötig). Alle zusammen benutzen einen Baukasten und einen Bilderbogen (much-hausbau.js), also je Stoff ein Netz.
 *
 *   nachbarnUmbauen(haeuser, gauben)  nimmt aus dem amtlichen Modell heraus, was hier gezeichnet wird
 *   nachbarnGelaende(D)               kleine Änderungen am Geländeraster
 *   nachbarnHoehe(x, z)               Laufhöhe auf Stufen und Podesten, sonst null
 *   buildNachbarn(Hb, H)              → { group, obstacles, treffer: [{ id, addr, street, nr, p }] }
 */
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
import haus64 from './much-haus64.js?v=1';

const HAEUSER = [baecker, haus32, haus26, haus24, haus58, haus59, haus61, haus62, haus62a, haus63, haus64, touristinfo, lindenweg3, scheune, lindenweg1, gelbes, hofsberg2];
const fertig = new Map();                                                // Haus → Eintrag aus dem amtlichen Modell

const jedes = (was, f) => { for (const h of HAEUSER) try { f(h); } catch (err) { console.warn(`${h.name}: ${was} übersprungen:`, err); } };
export function nachbarnUmbauen(haeuser, gauben) { jedes('Umbau', (h) => { const b = h.umbauen(haeuser, gauben); if (b) fertig.set(h, b); }); }
export function nachbarnGelaende(D) { jedes('Gelände', (h) => h.gelaende?.(D)); }
const MIT_HOEHE = HAEUSER.filter((h) => h.hoehe);
export function nachbarnHoehe(x, z) { for (const h of MIT_HOEHE) { const y = h.hoehe(x, z); if (y !== null) return y; } return null; }

export function buildNachbarn(Hb, H) {
  const da = HAEUSER.filter((h) => fertig.has(h)), bogen = new Bilderbogen();
  for (const h of da) if (h.felder) bogen.dazu(h.felder, h.malen);
  bogen.packen();
  const B = baukasten(Hb, bogen);
  for (const h of da) B.haus(fertig.get(h), () => { try { h.bauen(B, H); } catch (err) { console.warn(h.name + ' nur zum Teil gebaut:', err); } });
  return B.fertig('nachbarn');
}
