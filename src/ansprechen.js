// Jemanden ansprechen: wer vor mir steht, den kann ich anschreiben.
//
// Sven, 15.12.2026: "ausserdem mache mir mal eine interagier funktion ich mochte wenn ein spieler
// einfach nur rumsteht in anschreiben koennen also wenn man vor jemand steht das man sein name sieht
// und ihn anchatten kann".
//
// Wie es laeuft: jedes Bild wird geschaut, wer im Blickfeld und in Reichweite ist. Wer am besten in
// der Blickmitte liegt, ist das Ziel. Sein Name steht dann unten im Hinweisband ("[F] 🗣 Anna
// ansprechen"), genau wie bei einer Tuer oder einem Laden - F oeffnet das Zwiegespraech im Chat
// (src/chat.js, ansprechen). Was dort geschrieben wird, liest nur er.
//
// Die Namensschilder ueber den Koepfen bleiben, wie sie sind (main.js, drawTag). Hier geht es um den
// einen, den man gerade meint.
import * as THREE from 'three';

const REICHWEITE = 12;          // so weit darf er weg sein (m); der Server laesst bis 40 zu
const WINKEL = Math.cos(0.45);  // etwa 26 Grad um die Blickmitte
const SCHWELLE = 0.2;           // so lange muss dasselbe Ziel stehen, bevor der Hinweis kommt (s)

/**
 * camera          die Spielkamera (Standort und Blickrichtung)
 * net             Verbindung (src/net.js): liefert Name und Lage der anderen
 * remoteAvatars   Map id -> Figur der anderen (main.js)
 * chat            der Chat (src/chat.js)
 * aktiv()         true, solange man im Teamflug mitspielt und das Spiel laeuft
 */
export function createAnsprechen({ camera, net, remoteAvatars, chat, aktiv }) {
  let ziel = null;              // { id, name, d }
  let seit = 0;                 // wie lange schon dasselbe Ziel
  const _v = new THREE.Vector3();
  const _blick = new THREE.Vector3();

  /** Wen schaue ich gerade an? Null, wenn niemand in Reichweite und im Blickfeld ist. */
  function suche() {
    if (!aktiv?.() || !net.connected || !net.players) return null;
    camera.getWorldDirection(_blick);
    let best = null, bestWert = WINKEL;
    for (const id of remoteAvatars.keys()) {
      const p = net.getPlayer(id);
      if (!p) continue;
      // p.y ist die Augenhoehe der anderen Figur: so zaehlt auch, wer liegt oder auf dem Besen sitzt
      _v.set(p.x, p.y, p.z).sub(camera.position);
      const d = _v.length();
      if (d < 0.4 || d > REICHWEITE) continue;
      const wert = _v.divideScalar(d).dot(_blick);
      if (wert > bestWert) { bestWert = wert; best = { id, name: String(p.name || 'Jemand').slice(0, 24), d }; }
    }
    return best;
  }

  /** F gedrueckt (oder auf das Band getippt): Zwiegespraech mit dem, der vor mir steht. */
  function ansprechen() {
    const z = api.ziel;
    if (!z || !chat?.active) return false;
    chat.ansprechen({ id: z.id, name: z.name });
    return true;
  }

  const api = {
    update(dt) {
      const neu = suche();
      if (neu?.id !== ziel?.id) seit = 0; else seit += dt;
      ziel = neu;
    },
    /** Wer gerade vor mir steht, oder null (erst, wenn er kurz stehen geblieben ist). */
    get ziel() { return ziel && seit >= SCHWELLE ? ziel : null; },
    /** Eintrag fuers Hinweisband (main.js, setPrompt), oder null. */
    prompt() {
      const z = api.ziel;
      if (!z || !chat?.active || chat.isOpen) return null;
      return { text: `[F] 🗣 ${z.name} ansprechen`, action: ansprechen };
    },
    ansprechen,
    aus() { ziel = null; seit = 0; },
  };
  return api;
}
