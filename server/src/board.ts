// Pinnwand: Beiträge der Spieler, die stehen bleiben. Lesen darf jeder, schreiben nur mit Google-Anmeldung.
//
//   GET  /board                          → { posts: [{ id, name, text, date }] }   (neueste zuerst, höchstens 100)
//   POST /board { action, idToken, … }   → je nach action, Antwort immer mit der neuen Liste wie bei list:
//     list                    → wie GET, dazu me: { uid, admin, banned } und mine: true an eigenen Beiträgen.
//                               Verwalter bekommen auch ausgeblendete Beiträge, die Chat-Meldungen und die Sperrliste.
//     post   { name, text }   → neuer Beitrag (höchstens 500 Zeichen, 8 Zeilen; Prüfung in moderation.ts)
//     delete { id }           → eigenen Beitrag löschen (Verwalter: jeden)
//     report { id }           → Beitrag melden; ab 3 Meldern ist er ausgeblendet, bis der Verwalter entscheidet
//     hide / show { id }      → Verwalter: aus- oder wieder einblenden (show setzt die Meldungen zurück)
//     ban { id } | { report } → Verwalter: Verfasser eines Beitrags oder einer Chat-Meldung sperren
//     unban { uid }           → Verwalter: Sperre aufheben
//     dismiss { report }      → Verwalter: Chat-Meldung ist erledigt
//
// Hinter nginx: https://<domain>/api/board (wie /api/highscores). Lokal: http://localhost:2567/board.
// Vom Konto bleibt nur die pseudonyme Kennung (uid) beim Beitrag, damit man eigene Beiträge löschen und Störer
// sperren kann. Nach außen geht sie nie, außer an den Nutzer selbst und an Verwalter.
// Datei: data/board.json { next, posts: [{ id, name, text, date, uid, reports: [uid], hidden }] }, höchstens 300.
import * as fs from 'fs';
import * as path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import { verifyGoogleIdToken } from './google-auth';
import * as mod from './moderation';

const FILE = process.env.BOARD_FILE || path.join(__dirname, '..', 'data', 'board.json');
const KEEP = 300;            // gespeicherte Beiträge
const SHOW = 100;            // ausgelieferte Beiträge
const HIDE_AT = 3;           // so viele verschiedene Melder blenden einen Beitrag aus

type Post = { id: number; name: string; text: string; date: string; uid: string; reports: string[]; hidden: boolean };
let board: { next: number; posts: Post[] } = { next: 1, posts: [] };
try {
  const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  board = { next: Number(d.next) || 1, posts: Array.isArray(d.posts) ? d.posts : [] };
} catch { /* noch keine Datei */ }

let saving: Promise<void> = Promise.resolve();
function save() {
  saving = saving.then(async () => {
    await fs.promises.mkdir(path.dirname(FILE), { recursive: true });
    const tmp = FILE + '.tmp';
    await fs.promises.writeFile(tmp, JSON.stringify(board));
    await fs.promises.rename(tmp, FILE);                    // erst komplett schreiben, dann tauschen
  }).catch((err) => console.error('[Pinnwand] Speichern fehlgeschlagen:', err));
}

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};
function send(res: ServerResponse, status: number, body?: unknown) {
  res.writeHead(status, HEADERS);
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

const postLimit = mod.makeLimiter(30_000, 10, 3_600_000);   // 30 s Abstand, höchstens 10 pro Stunde je Konto
const reportLimit = mod.makeLimiter(2_000, 30, 3_600_000);
const ipLimit = mod.makeLimiter(500, 120, 60_000);          // grob gegen Dauerfeuer von einer Adresse

/** Liste für einen Nutzer (uid leer = nicht angemeldet). */
function listFor(uid?: string) {
  const admin = mod.isAdmin(uid);
  const posts = board.posts
    .filter((p) => admin || !p.hidden)
    .slice(0, SHOW)
    .map((p) => {
      const o: Record<string, unknown> = { id: p.id, name: p.name, text: p.text, date: p.date };
      if (uid && p.uid === uid) o.mine = true;
      if (admin) { o.hidden = p.hidden; o.reports = p.reports.length; }
      return o;
    });
  const out: Record<string, unknown> = { posts };
  if (uid) out.me = { uid, admin, banned: mod.isBanned(uid) };
  if (admin) { out.chatReports = mod.chatReports(); out.bans = mod.bans(); }
  return out;
}

async function whoIs(idToken: unknown): Promise<string> {
  if (mod.NO_AUTH) return mod.TEST_UID;
  return (await verifyGoogleIdToken(String(idToken || ''))).uid;
}

/** Beantwortet Anfragen an /board. Gibt false zurück, wenn die Anfrage nicht hierher gehört. */
export function handleBoard(req: IncomingMessage, res: ServerResponse): boolean {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname !== '/board') return false;
  if (req.method === 'OPTIONS') { send(res, 204); return true; }
  if (req.method === 'GET') { send(res, 200, listFor()); return true; }
  if (req.method !== 'POST') { send(res, 405, { error: 'nur GET und POST' }); return true; }

  let raw = '';
  req.on('data', (chunk) => { raw += chunk; if (raw.length > 16384) req.destroy(); });
  req.on('end', async () => {
    let b: Record<string, unknown>;
    try { b = JSON.parse(raw); } catch { send(res, 400, { error: 'kein JSON' }); return; }
    const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '?');
    if (ipLimit(ip)) { send(res, 429, { error: 'Zu schnell, kurz warten.' }); return; }
    let uid: string;
    try { uid = await whoIs(b.idToken); }
    catch (err) { send(res, 401, { error: 'anmeldung', detail: (err as Error).message }); return; }
    const admin = mod.isAdmin(uid);
    const id = Math.floor(Number(b.id));
    const post = Number.isFinite(id) ? board.posts.find((p) => p.id === id) : undefined;
    const fail = (status: number, error: string) => send(res, status, { error, ...listFor(uid) });

    switch (String(b.action || 'list')) {
      case 'list': break;

      case 'post': {
        if (mod.isBanned(uid)) return fail(403, 'Du bist gesperrt und kannst nicht mehr schreiben.');
        const name = mod.cleanName(b.name, '');
        if (!name) return fail(400, 'Bitte einen netten Spielnamen eingeben.');
        const t = mod.checkText(b.text, 500, 8);
        if ('error' in t) return fail(400, t.error);
        const mine = board.posts.find((p) => p.uid === uid);
        if (mine && mine.text === t.text) return fail(400, 'Das hast du gerade schon geschrieben.');
        const wait = postLimit(uid);
        if (wait) return fail(429, `Bitte warte noch ${wait} Sekunden bis zum nächsten Beitrag.`);
        board.posts.unshift({ id: board.next++, name, text: t.text, date: new Date().toISOString(), uid, reports: [], hidden: false });
        board.posts.length = Math.min(board.posts.length, KEEP);
        save();
        console.log(`[Pinnwand +] ${name}: ${t.text.slice(0, 60)}`);
        break;
      }

      case 'delete': {
        if (!post) return fail(404, 'Den Beitrag gibt es nicht mehr.');
        if (post.uid !== uid && !admin) return fail(403, 'Du kannst nur deine eigenen Beiträge löschen.');
        board.posts = board.posts.filter((p) => p !== post);
        save();
        break;
      }

      case 'report': {
        if (!post) return fail(404, 'Den Beitrag gibt es nicht mehr.');
        if (post.uid === uid) return fail(400, 'Deinen eigenen Beitrag kannst du löschen statt melden.');
        if (reportLimit(uid)) return fail(429, 'Zu schnell, kurz warten.');
        if (!post.reports.includes(uid)) post.reports.push(uid);
        if (post.reports.length >= HIDE_AT) post.hidden = true;
        save();
        console.log(`[Pinnwand !] Beitrag ${post.id} gemeldet (${post.reports.length}×)`);
        return send(res, 200, { ok: true, info: 'Danke, der Beitrag ist gemeldet.', ...listFor(uid) });
      }

      case 'hide':
      case 'show': {
        if (!admin) return fail(403, 'Nur für Verwalter.');
        if (!post) return fail(404, 'Den Beitrag gibt es nicht mehr.');
        post.hidden = b.action === 'hide';
        if (!post.hidden) post.reports = [];
        save();
        break;
      }

      case 'ban': {
        if (!admin) return fail(403, 'Nur für Verwalter.');
        const rep = mod.findChatReport(Math.floor(Number(b.report)));
        const who = post ? { uid: post.uid, name: post.name, why: post.text } : rep ? { uid: rep.uid, name: rep.name, why: rep.text } : null;
        if (!who) return fail(404, 'Nichts gefunden.');
        if (!mod.ban(who.uid, who.name, who.why)) return fail(400, 'Verwalter kann man nicht sperren.');
        for (const p of board.posts) if (p.uid === who.uid) p.hidden = true;   // alles von ihm verschwindet
        save();
        console.log(`[Pinnwand] ${who.name} gesperrt`);
        break;
      }

      case 'unban': {
        if (!admin) return fail(403, 'Nur für Verwalter.');
        const u = String(b.uid || '');
        if (!mod.unban(u)) return fail(404, 'Diese Sperre gibt es nicht.');
        break;
      }

      case 'dismiss': {
        if (!admin) return fail(403, 'Nur für Verwalter.');
        mod.dismissChatReport(Math.floor(Number(b.report)));
        break;
      }

      default: return fail(400, 'unbekannte Aktion');
    }
    send(res, 200, { ok: true, ...listFor(uid) });
  });
  return true;
}
