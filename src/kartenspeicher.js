/**
 * Fertig gerechnete Teile der Karte im Browser aufheben (IndexedDB), damit sie beim nächsten Start nicht noch einmal gebaut werden.
 * Der Schlüssel ist eine Prüfsumme über den Inhalt aller Karten-Module: Ändert sich irgendwo ein Zeichen, wird neu gebaut und der alte Stand gelöscht.
 * Geht etwas schief (privates Fenster, Speicher voll), baut das Spiel wie bisher.
 */
const oeffnen = () => new Promise((gut, schlecht) => {
  const r = indexedDB.open('flyingmuch-karte', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('teile'); r.onsuccess = () => gut(r.result); r.onerror = () => schlecht(r.error); r.onblocked = () => schlecht(new Error('blockiert'));
});
const warten = (r) => new Promise((gut, schlecht) => { r.onsuccess = () => gut(r.result); r.onerror = () => schlecht(r.error); });

/** Prüfsumme über die geladenen Dateien, die für die Karte zählen (liegen alle noch im Zwischenspeicher des Browsers), oder null */
let gerechnet = null;
export const kartenStand = () => gerechnet ||= standRechnen().then((s) => { if (!s) gerechnet = null; return s; });
async function standRechnen() {
  try {
    if (!globalThis.crypto?.subtle || !globalThis.indexedDB) return null;
    const url = [...new Set(performance.getEntriesByType('resource').map((e) => e.name))].filter((u) => /\/src\/(much-|nrw-|osm-level|poly2d|tree-pack|knapp|leinwand|kartenspeicher)[^/]*\.js/.test(u) || /\/assets\/osm\/much[^/]*\.json/.test(u) || /\/assets\/nrw\/much\/[^/]*\.(json|bin)/.test(u)).sort();
    if (url.length < 60) return null;                                    // Liste unvollständig: lieber neu bauen
    const teile = await Promise.all(url.map(async (u) => { const a = await fetch(u, { cache: 'force-cache' }); if (!a.ok) throw new Error(u); return crypto.subtle.digest('SHA-1', await a.arrayBuffer()); }));
    const alle = new Uint8Array(teile.length * 20); teile.forEach((t, i) => alle.set(new Uint8Array(t), i * 20));
    return [...new Uint8Array(await crypto.subtle.digest('SHA-1', alle))].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}
export async function holen(name, stand) {
  try { const db = await oeffnen(), w = await warten(db.transaction('teile').objectStore('teile').get(name)); db.close(); return w?.stand === stand ? w.wert : null; }
  catch { return null; }
}
export async function merken(name, stand, wert) {
  try { const db = await oeffnen(); await warten(db.transaction('teile', 'readwrite').objectStore('teile').put({ stand, wert }, name)); db.close(); return true; }
  catch (err) { console.info('Karte nicht gespeichert:', String(err)); return false; }
}

// ---------- Gelände, Straßen, Bürgersteige, Häuserkacheln und Baumplätze ----------
const ARTEN = { Float32Array, Uint32Array, Uint16Array, Int8Array, Uint8Array };
/** Zahlenreihen aus einem Baum von Objekten in einen einzigen Block legen: der ist viel schneller gelesen als tausend einzelne */
export function packen(baum) {
  const reihen = []; let n = 0;
  const kopf = JSON.stringify(baum, (_, v) => {
    if (!ArrayBuffer.isView(v)) return v;
    const e = { $: v.constructor.name, o: n, n: v.length }; reihen.push([n, v]); n += (v.byteLength + 7) & ~7; return e;
  });
  const block = new Uint8Array(n);
  for (const [o, v] of reihen) block.set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), o);
  return { kopf, block: block.buffer };
}
export const auspacken = ({ kopf, block }) => JSON.parse(kopf, (_, v) => (v && v.$ ? new ARTEN[v.$](block, v.o, v.n) : v));

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/**
 * Speicher der großen Karte. „nah“ = was vor dem ersten Bild gebraucht wird, „fern“ = der Rest, kommt erst, wenn das Spiel schon läuft.
 *   nah()       → { boden, baeume, teile } oder null
 *   teil(name)  → gespeichertes Stück oder null
 *   dazu(name, wert, vorn), ablegen() = beim ersten Mal für den nächsten Start aufheben
 */
export function kartenTeile(rand) {
  const stand = kartenStand().then((s) => s && s + rand), neu = { nah: { teile: {} }, fern: { teile: {} } };
  let fern = null, frisch = false;
  const lies = async (name) => { try { const s = await stand, w = s && await holen(name, s); return w ? auspacken(w) : null; } catch { return null; } };
  const nah = lies('karte_nah');
  const o = {
    nah: () => nah,
    async teil(name) {
      const a = await nah; if (!a) return null;
      if (a.teile[name]) { const t = a.teile[name]; delete a.teile[name]; return t; }     // nichts doppelt festhalten
      const b = await (fern ||= lies('karte_fern')), t = b?.teile[name] || null;
      if (b) delete b.teile[name];
      return t;
    },
    dazu(name, wert, vorn) { frisch = true; neu[vorn ? 'nah' : 'fern'].teile[name] = wert; },
    kopf(name, wert) { frisch = true; neu.nah[name] = wert; },
    /** Nur wenn alles frisch gebaut ist; sonst bleibt der alte Stand. ruhe: so lange (ms) erst warten, damit es beim Spielen nicht stockt */
    async ablegen(da, ruhe = 3000) {
      const s = await stand; if (!frisch || !s || await nah) return;
      await pause(ruhe);
      for (const k of ['fern', 'nah']) {                                   // „nah“ zuletzt: nur damit gilt der Speicher als vollständig
        if (!da()) return;
        const p = packen(neu[k]); neu[k] = null; await pause(ruhe / 6);
        if (!(await merken('karte_' + k, s, p))) return;
      }
    },
  };
  return o;
}
