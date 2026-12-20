// Spielstand auf dem Spielserver (server/src/profiles.ts): Der Fortschritt hängt am Google-Konto statt nur an diesem
// Browser und dieser Adresse.
//
// Ablauf: Beim Losfliegen mit Konto meldet anmelden() das Google-Token beim Server an und bekommt den gespeicherten
// Stand und einen eigenen Schlüssel (das Google-Token läuft nach etwa einer Stunde ab, der Schlüssel nicht). Danach
// geht jede Änderung am Profil gebündelt hoch: höchstens alle 8 Sekunden, beim Verlassen der Seite sofort.
import { serverHttp } from './spielserver.js?v=1';

const ABSTAND = 8000;        // ms zwischen zwei Uploads
const NOCHMAL = 30000;       // ms bis zum nächsten Versuch nach einem Fehler

let key = null, prof = null, off = null, last = '', timer = 0;

async function post(body) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    // text/plain: einfache Anfrage ohne Vorabprüfung, wie beim sendBeacon am Ende
    const r = await fetch(serverHttp() + '/profile', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) { const err = new Error('HTTP ' + r.status); err.status = r.status; throw err; }
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

function planen(ms = ABSTAND) {
  if (!timer) timer = setTimeout(hochladen, ms);
}

function hochladen(beacon = false) {
  clearTimeout(timer); timer = 0;
  if (!key || !prof || prof.guest) return;
  const s = JSON.stringify(prof.exportData());
  if (s === last) return;
  const body = `{"action":"save","key":${JSON.stringify(key)},"data":${s}}`;
  if (beacon) {
    if (navigator.sendBeacon?.(serverHttp() + '/profile', body)) last = s;
    return;
  }
  post(body).then(() => { last = s; }).catch((err) => {
    if (err.status === 401) { key = null; console.warn('[Spielstand] Schlüssel abgelaufen'); return; }
    if (err.status === 413) { console.warn('[Spielstand] zu groß'); return; }
    planen(NOCHMAL);
  });
}

function weg() { if (document.visibilityState === 'hidden') hochladen(true); }
addEventListener('pagehide', () => hochladen(true));
document.addEventListener('visibilitychange', weg);

export const spielstand = {
  /** Mit dem Google-Token anmelden → { uid, data } (data null: auf dem Server liegt noch nichts). Wirft bei Fehlern
   *  einen Error mit status (401: Google-Anmeldung abgelaufen). */
  async anmelden(idToken) {
    spielstand.stoppen();
    const r = await post(JSON.stringify({ action: 'login', idToken }));
    if (!r?.key) throw new Error('keine Antwort');
    key = r.key;
    return { uid: r.uid, data: r.data ?? null };
  },
  /** Ab jetzt Änderungen am Profil hochladen. hochgeladen: der Stand, der schon auf dem Server liegt
   *  (null: noch keiner, dann geht der jetzige gleich hoch). */
  starten(profile, hochgeladen) {
    prof = profile;
    last = hochgeladen ? JSON.stringify(profile.exportData()) : '';
    off?.();
    off = profile.onChange(() => planen());
    if (!hochgeladen) planen(500);
  },
  /** Letzte Änderungen hochladen und aufhören (z. B. vor dem Spielen als Gast). */
  stoppen() {
    if (key && prof && !prof.guest) hochladen();
    off?.(); off = null;
    key = null; prof = null; last = '';
  },
};
