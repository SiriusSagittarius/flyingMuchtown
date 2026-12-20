// Spielstand je Google-Konto (Coins, Bank, Erfahrung, Fahrzeuge, Outfits, Bestzeiten aus src/profile.js), damit der
// Fortschritt am Konto hängt und nicht nur an einem Browser oder einer Adresse.
//
//   POST /profile { action: 'login', idToken }   → { key, uid, data, updated }   (data null: noch nichts gespeichert)
//   POST /profile { action: 'save', key, data }  → { ok, updated }
//
// Das Google-Token gilt nur etwa eine Stunde. Darum gibt login einen eigenen Schlüssel (key) zurück, mit dem das Spiel
// danach speichert: uid.ablauf.signatur (HMAC mit dem Geheimnis aus PROFILE_SECRET oder data/profile-secret, das beim
// ersten Start angelegt wird), gültig 30 Tage. Das Spiel hält ihn nur im Speicher.
// Datei je Konto: data/profiles/<uid>.json { data, updated }. Vom Konto steht nur die pseudonyme uid (google-auth.ts)
// im Dateinamen. Geisterfahrten bleiben im Browser, ein Spielstand darf höchstens 64 kB groß sein.
// Hinter nginx: https://<domain>/api/profile (wie /api/highscores). Lokal: http://localhost:2567/profile.
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import { verifyGoogleIdToken } from './google-auth';
import { makeLimiter } from './moderation';
import { clientIp } from './ip';

const DATA = path.join(__dirname, '..', 'data');
const DIR = process.env.PROFILE_DIR || path.join(DATA, 'profiles');
const MAX = 64 * 1024;                       // Bytes je Spielstand
const KEY_DAYS = 30;
const UID = /^[A-Za-z0-9_-]{22}$/;

function loadSecret(): Buffer {
  if (process.env.PROFILE_SECRET) return Buffer.from(process.env.PROFILE_SECRET);
  const file = path.join(DATA, 'profile-secret');
  try {
    const s = fs.readFileSync(file, 'utf8').trim();
    if (s.length >= 32) return Buffer.from(s);
  } catch { /* noch keins */ }
  const s = crypto.randomBytes(32).toString('base64url');
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(file, s, { mode: 0o600 });
  return Buffer.from(s);
}
const SECRET = loadSecret();

const sign = (s: string) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url').slice(0, 32);
function makeKey(uid: string) {
  const exp = Math.floor(Date.now() / 1000) + KEY_DAYS * 86400;
  return `${uid}.${exp}.${sign(`${uid}.${exp}`)}`;
}
/** Schlüssel prüfen → uid oder null. */
function checkKey(key: unknown): string | null {
  const [uid, exp, sig] = String(key || '').split('.');
  if (!UID.test(uid || '') || !(Number(exp) * 1000 > Date.now()) || !sig) return null;
  const want = Buffer.from(sign(`${uid}.${exp}`)), got = Buffer.from(sig);
  return want.length === got.length && crypto.timingSafeEqual(want, got) ? uid : null;
}

const file = (uid: string) => path.join(DIR, uid + '.json');
async function read(uid: string): Promise<{ data: unknown; updated: string } | null> {
  try { return JSON.parse(await fs.promises.readFile(file(uid), 'utf8')); } catch { return null; }
}
const writing = new Map<string, Promise<void>>();   // je Konto nacheinander schreiben
function write(uid: string, data: object) {
  const updated = new Date().toISOString();
  const next = (writing.get(uid) || Promise.resolve()).then(async () => {
    await fs.promises.mkdir(DIR, { recursive: true });
    const tmp = file(uid) + '.tmp';
    await fs.promises.writeFile(tmp, JSON.stringify({ data, updated }));
    await fs.promises.rename(tmp, file(uid));             // erst komplett schreiben, dann tauschen
  });
  const tail = next.catch(() => {});
  writing.set(uid, tail);
  tail.then(() => { if (writing.get(uid) === tail) writing.delete(uid); });
  return next.then(() => updated);
}

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};
function send(res: ServerResponse, status: number, body?: unknown) {
  res.writeHead(status, HEADERS);
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

const loginLimit = makeLimiter(1_000, 60, 3_600_000);     // je Adresse
const saveLimit = makeLimiter(1_000, 900, 3_600_000);     // je Konto (das Spiel schickt höchstens alle 8 s)

/** Beantwortet Anfragen an /profile. Gibt false zurück, wenn die Anfrage nicht hierher gehört. */
export function handleProfiles(req: IncomingMessage, res: ServerResponse): boolean {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname !== '/profile') return false;
  if (req.method === 'OPTIONS') { send(res, 204); return true; }
  if (req.method !== 'POST') { send(res, 405, { error: 'nur POST' }); return true; }

  let raw = '', tooBig = false;
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > MAX + 8192 && !tooBig) { tooBig = true; send(res, 413, { error: 'zu groß' }); req.destroy(); }
  });
  req.on('end', async () => {
    if (tooBig) return;
    let b: Record<string, unknown>;
    try { b = JSON.parse(raw); } catch { send(res, 400, { error: 'kein JSON' }); return; }

    if (b.action === 'login') {
      if (loginLimit(clientIp(req))) { send(res, 429, { error: 'zu schnell' }); return; }
      let uid: string;
      try { ({ uid } = await verifyGoogleIdToken(String(b.idToken || ''))); }
      catch (err) { send(res, 401, { error: 'anmeldung', detail: (err as Error).message }); return; }
      const saved = await read(uid);
      send(res, 200, { key: makeKey(uid), uid, data: saved?.data ?? null, updated: saved?.updated ?? null });
      return;
    }

    if (b.action === 'save') {
      const uid = checkKey(b.key);
      if (!uid) { send(res, 401, { error: 'schlüssel' }); return; }
      const data = b.data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) { send(res, 400, { error: 'kein Spielstand' }); return; }
      if (JSON.stringify(data).length > MAX) { send(res, 413, { error: 'zu groß' }); return; }
      if (saveLimit(uid)) { send(res, 429, { error: 'zu schnell' }); return; }
      try { send(res, 200, { ok: true, updated: await write(uid, data) }); }
      catch (err) { console.error('[Spielstand] Speichern fehlgeschlagen:', err); send(res, 500, { error: 'speichern' }); }
      return;
    }

    send(res, 400, { error: 'unbekannte Aktion' });
  });
  return true;
}
