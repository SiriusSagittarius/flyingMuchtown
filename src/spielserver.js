// Wo der Spielserver läuft (Mehrspieler, Lobby, Bestenliste, Pinnwand, Chat). Benutzt von net.js, highscore.js
// und pinnwand.js.
//
// Bisher (netcup): gleicher Host wie die Seite, Anfragen über /api, WebSockets auf Port 2567.
// Nach dem Umzug: Seite auf Cloudflare Pages (Ersatzkopie auf Oracle), Spielserver auf Oracle unter einer eigenen
// Adresse, erreichbar über Cloudflare auf Port 443. Zum Umschalten UMGEZOGEN auf true setzen.
// Die Testseite auf *.pages.dev und die Ersatzkopie auf Oracle nehmen schon vorher den neuen Server.
// Lokal (http): gleicher Rechner, Port 2567. ?server=ws://host:port zeigt immer auf einen anderen Server.

export const SERVER_NEU = 'flyingmuch-server.revotronic.de';
const ERSATZ = 'flyingmuchtown.revotronic.de';
const UMGEZOGEN = false;

function neu() {
  const h = location.hostname;
  return UMGEZOGEN || h.endsWith('.pages.dev') || h === ERSATZ;
}

/** Adresse für die WebSockets (Colyseus). */
export function serverWs() {
  const o = new URLSearchParams(location.search).get('server');
  if (o) return o;
  if (location.protocol !== 'https:') return `ws://${location.hostname || 'localhost'}:2567`;
  if (neu()) return `wss://${SERVER_NEU}`;
  return `wss://${location.hostname}:2567`;
}

/** Anfang der Adresse für normale Anfragen (/highscores, /board), ohne Schrägstrich am Ende. */
export function serverHttp() {
  const o = new URLSearchParams(location.search).get('server');
  if (o) return o.replace(/^ws/, 'http').replace(/\/+$/, '');
  if (location.protocol !== 'https:') return `http://${location.hostname || 'localhost'}:2567`;
  if (neu()) return `https://${SERVER_NEU}`;
  return location.origin + '/api';
}
