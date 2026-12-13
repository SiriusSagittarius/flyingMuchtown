// Moderation für die Pinnwand (board.ts) und den Chat im Teamflug (rooms/ExploreRoom.ts).
//
// - Textprüfung: Länge, keine Links, Mail-Adressen, Telefonnummern oder Namen anderer Chat-Apps (Kinder sollen nicht
//   auf andere Kanäle gelockt werden), keine Schimpfwörter. Ein Text, der nicht passt, wird abgelehnt, nicht verändert.
// - Sperren: gesperrte Konten (pseudonyme uid aus google-auth.ts) dürfen nirgends mehr schreiben.
// - Meldungen aus dem Chat: Chat-Nachrichten werden nicht gespeichert, gemeldete aber schon, damit der Betreiber sie
//   in der Pinnwand (Verwalter-Ansicht) sieht und den Schreiber sperren kann.
// - Verwalter: Konten-Kennungen in BOARD_ADMINS, durch Komma getrennt. Die eigene Kennung steht in data/board.json
//   beim eigenen Beitrag (Feld uid).
//
// Datei: data/moderation.json { bans: { uid: { name, date, why } }, reports: [{ id, key, name, text, uid, date, by }] }
import * as fs from 'fs';
import * as path from 'path';

const FILE = process.env.MOD_FILE || path.join(__dirname, '..', 'data', 'moderation.json');
const ADMINS = new Set(String(process.env.BOARD_ADMINS || '').split(',').map((s) => s.trim()).filter(Boolean));
/** Nur zum Testen (wie bei der Bestenliste): ohne Google-Anmeldung, der feste Test-Nutzer ist Verwalter. */
export const NO_AUTH = process.env.HS_NO_AUTH === '1';
export const TEST_UID = 'test-nutzer';

type Ban = { name: string; date: string; why: string };
export type ChatReport = { id: number; key: string; name: string; text: string; uid: string; date: string; by: string[] };
type Data = { bans: Record<string, Ban>; reports: ChatReport[]; next: number };

let data: Data = { bans: {}, reports: [], next: 1 };
try {
  const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  data = { bans: d.bans || {}, reports: Array.isArray(d.reports) ? d.reports : [], next: Number(d.next) || 1 };
} catch { /* noch keine Datei */ }

let saving: Promise<void> = Promise.resolve();
function save() {
  saving = saving.then(async () => {
    await fs.promises.mkdir(path.dirname(FILE), { recursive: true });
    const tmp = FILE + '.tmp';
    await fs.promises.writeFile(tmp, JSON.stringify(data));
    await fs.promises.rename(tmp, FILE);                    // erst komplett schreiben, dann tauschen
  }).catch((err) => console.error('[Moderation] Speichern fehlgeschlagen:', err));
}

export const isAdmin = (uid?: string) => !!uid && (ADMINS.has(uid) || (NO_AUTH && uid === TEST_UID));
export const isBanned = (uid?: string) => !!uid && !!data.bans[uid];

export function ban(uid: string, name: string, why: string) {
  if (!uid || isAdmin(uid)) return false;
  data.bans[uid] = { name: String(name).slice(0, 16), date: new Date().toISOString(), why: String(why).slice(0, 200) };
  data.reports = data.reports.filter((r) => r.uid !== uid);   // seine offenen Chat-Meldungen sind damit erledigt
  save();
  return true;
}
export function unban(uid: string) {
  if (!data.bans[uid]) return false;
  delete data.bans[uid];
  save();
  return true;
}
export const bans = () => Object.entries(data.bans).map(([uid, b]) => ({ uid, ...b }));

/** Chat-Nachricht melden. key macht dieselbe Nachricht eindeutig, mehrere Melder zählen zusammen. */
export function reportChat(key: string, msg: { name: string; text: string; uid: string }, by: string) {
  let r = data.reports.find((x) => x.key === key);
  if (!r) {
    r = { id: data.next++, key, name: msg.name, text: msg.text, uid: msg.uid, date: new Date().toISOString(), by: [] };
    data.reports.unshift(r);
    data.reports.length = Math.min(data.reports.length, 200);
  }
  if (!r.by.includes(by)) r.by.push(by);
  save();
}
export const chatReports = () => data.reports.map(({ by, uid, key: _k, ...r }) => ({ ...r, uid, reports: by.length }));
export const findChatReport = (id: number) => data.reports.find((r) => r.id === id);
export function dismissChatReport(id: number) {
  const n = data.reports.length;
  data.reports = data.reports.filter((r) => r.id !== id);
  if (data.reports.length !== n) save();
  return data.reports.length !== n;
}

// ---------- Textprüfung ----------

/** Wortteile, die nirgends in einem Wort stehen dürfen (kleingeschrieben, Doppelbuchstaben zählen einfach). */
const TEILE = ['fick', 'fotze', 'hurens', 'wichser', 'wixer', 'schlampe', 'arschloch', 'missgeburt', 'spast',
  'schwuchtel', 'kanake', 'nigger', 'nigga', 'neger', 'hitler', 'siegheil', 'nazi', 'fuck', 'motherf', 'bitch',
  'cunt', 'pussy', 'porno', 'vergewalt', 'pimmel', 'titten', 'nackt', 'scheiss'];
/** Wendungen aus zwei oder drei Wörtern (zusammengeschrieben geprüft). */
const WENDUNGEN = ['bringdichum', 'killyourself', 'heilhitler', 'siegheil'];
/** Ganze Wörter, die nicht erlaubt sind (als Wortteil wären sie zu oft harmlos). */
const WOERTER = ['arsch', 'hure', 'huren', 'nutte', 'kys', 'porn', 'penis', 'vagina', 'sex', 'mongo', 'behindi', 'shit'];
/** Namen anderer Apps: niemand soll Kinder aus dem Spiel in private Chats holen. */
const APPS = /\b(snap(chat)?|insta(gram)?|whats ?app|telegram|discord|tik ?tok|kik)\b/i;
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(de|com|net|org|io|gg|tv|me|ly|app|link|info|eu|at|ch|ru|xyz|to)\b)/i;
const MAIL = /[^\s@]+\s?@\s?[^\s@]+\.[a-z]{2,}/i;
/** Neun Ziffern und mehr, auch mit Leerzeichen oder Strichen dazwischen. Punkte trennen nicht (Datum 12.12.2026). */
const TELEFON = /(\d[\s\-/()+]*){9,}/;

const einfach = (s: string) => s.replace(/(.)\1+/g, '$1');
const TEILE_E = TEILE.map(einfach);
const WENDUNGEN_E = WENDUNGEN.map(einfach);
const WOERTER_E = new Set(WOERTER.map(einfach));

/** Kleinschreibung, Umlaute ausschreiben, Zahlen und Zeichen, die wie Buchstaben aussehen, zurückübersetzen. */
function normal(s: string) {
  return s.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[5$]/g, 's')
    .replace(/7/g, 't').replace(/8/g, 'b').replace(/€/g, 'e');
}
/** Enthält der Text ein nicht erlaubtes Wort? Auch „f i c k“ oder „f.i.c.k“ werden erkannt. */
export function hasBadWord(text: string) {
  const toks = normal(text).split(/[^a-z]+/).filter(Boolean);
  const words: string[] = [];
  let run = '';
  for (const t of toks) {
    if (t.length === 1) { run += t; continue; }
    if (run.length > 1) words.push(run);
    run = '';
    words.push(t);
  }
  if (run.length > 1) words.push(run);
  const bad = words.some((w) => {
    const e = einfach(w);
    return WOERTER_E.has(e) || TEILE_E.some((t) => e.includes(t));
  });
  if (bad) return true;
  // Wendungen: nur gegen die Liste, sonst fänden sich Wortteile über Wortgrenzen hinweg („das pasta“)
  for (let i = 0; i + 1 < toks.length; i++) {
    const zwei = einfach(toks[i] + toks[i + 1]), drei = i + 2 < toks.length ? einfach(zwei + toks[i + 2]) : '';
    if (WENDUNGEN_E.some((p) => zwei === p || drei === p)) return true;
  }
  return false;
}

/**
 * Text für Pinnwand oder Chat prüfen. Gibt den bereinigten Text zurück oder einen Satz, warum es nicht geht.
 * lines: wie viele Zeilen erlaubt sind (Chat: 1).
 */
export function checkText(raw: unknown, max: number, lines = 1): { text: string } | { error: string } {
  let s = String(raw ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  s = lines > 1
    ? s.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
    : s.replace(/\s+/g, ' ').trim();
  if (!s) return { error: 'Der Text ist leer.' };
  if (s.length > max) return { error: `Höchstens ${max} Zeichen.` };
  if (s.split('\n').length > lines) return { error: `Höchstens ${lines} Zeilen.` };
  if (LINK.test(s) || MAIL.test(s) || TELEFON.test(s) || APPS.test(s)) {
    return { error: 'Keine Links, Telefonnummern, Mail-Adressen oder andere Apps. Bleib hier im Spiel.' };
  }
  if (hasBadWord(s)) return { error: 'Bitte nett bleiben, so geht das nicht.' };
  return { text: s };
}

/** Spielname wie in der Bestenliste (16 Zeichen), dazu ohne Schimpfwörter und Kontaktdaten. */
export function cleanName(v: unknown, fallback = 'Flieger') {
  const s = String(v ?? '').replace(/[\u0000-\u001f\u007f<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!s || hasBadWord(s) || LINK.test(s) || MAIL.test(s) || TELEFON.test(s) || APPS.test(s)) return fallback;
  return s;
}

/** Ein kleiner Zähler je Konto: höchstens n Beiträge pro Zeitraum und ein Mindestabstand. */
export function makeLimiter(gapMs: number, n: number, perMs: number) {
  const seen = new Map<string, number[]>();
  return (key: string) => {
    const now = Date.now();
    if (seen.size > 2000) for (const [k, ts] of seen) if (!ts.length || now - ts[ts.length - 1] > perMs) seen.delete(k);
    const ts = (seen.get(key) || []).filter((t) => now - t < perMs);
    if (ts.length && now - ts[ts.length - 1] < gapMs) return Math.ceil((gapMs - (now - ts[ts.length - 1])) / 1000);
    if (ts.length >= n) return Math.ceil((perMs - (now - ts[0])) / 1000);
    ts.push(now);
    seen.set(key, ts);
    return 0;                                               // 0 = darf; sonst Sekunden bis zum nächsten Mal
  };
}
