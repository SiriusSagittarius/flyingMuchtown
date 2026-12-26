import { Room, Client } from 'colyseus';
import { Schema, MapSchema, type } from '@colyseus/schema';
import { verifyGoogleIdToken } from '../google-auth';
import * as mod from '../moderation';

/** Chat-Nachricht im Raum. uid bleibt auf dem Server (für Meldungen), nach außen geht pub(). */
type ChatMsg = { id: number; from: string; name: string; text: string; t: number; uid: string };
const pub = (m: ChatMsg) => ({ id: m.id, from: m.from, name: m.name, text: m.text, t: m.t });

/**
 * Ein Flieger im Erkundungsflug: Name und Position (Augenhöhe y, Blickrichtung ry), dazu für die Figur der anderen:
 * aktuelle Animation, Lenkeinschlag (-1 … 1, positiv = links), Schild an/aus und Schildenergie (0 … 1).
 */
export class Flyer extends Schema {
  @type('string') name = 'Flieger';
  /** Spielfigur: 'soldat' oder 'hexe' (Modell und Maße legt jeder Client selbst fest). */
  @type('string') char = 'soldat';
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 0;
  @type('number') ry = 0;
  @type('string') anim = 'Ride';
  @type('number') lean = 0;
  @type('boolean') sh = false;
  @type('number') she = 1;
  /** Minigun: Abzug gedrückt (die anderen lassen die Läufe drehen und sehen das Mündungsfeuer), Blick auf/ab. */
  @type('boolean') mg = false;
  @type('number') pt = 0;
  /** Zu Fuß statt auf dem Besen: Haltung (walker.js GAENGE), Tempo in m/s und Waffe in der Hand (Kennung). */
  @type('boolean') fuss = false;
  @type('string') gang = '';
  @type('number') gs = 0;
  @type('string') wf = '';
  /** Zählt die Schüsse zu Fuß (0 … 65535, dann von vorn). Steigt die Zahl, sehen und hören die anderen die Schüsse. */
  @type('uint16') sn = 0;
  /** Fahrzeug: '' (Besen oder zu Fuß) oder eines aus FAHRZEUGE. Damit sitzt man bei den anderen nicht mehr immer auf dem Besen. */
  @type('string') fz = '';
}

export const ANIMS = new Set(['Ride', 'Hover', 'LeanLeft', 'LeanRight', 'HoldTight', 'Roll', 'Boost', 'Trick', 'Spit',
  'FidgetStretch', 'FidgetYawn', 'FidgetTap', 'Wave', 'Handstand', 'LieDown', 'Dance']);
export const GAENGE = new Set(['stehen', 'ducken', 'liegen', 'gehen', 'rennen', 'rueck', 'schleich', 'kriechen']);
const FAHRZEUGE = new Set(['moto', 'car', 'bike', 'sleigh', 'hover']);
const MOVES: Record<string, string[]> = { looping: ['fwd', 'back'], roll: ['left', 'right'], spiral: ['left', 'right', 'fwd', 'back'], trick: [''],
  wave: [''], handstand: [''], liedown: [''], dance: [''] };
export const num = (v: unknown, lim = 1e6) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);
export const vec = (v: unknown) => (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n))
  ? (v as number[]).map((n) => Math.round(Math.max(-1e5, Math.min(1e5, n)) * 100) / 100) : null);

export class ExploreState extends Schema {
  @type({ map: Flyer }) players = new MapSchema<Flyer>();
  /** Entdeckte Orte des Teams: Ort-Kennung → Name des Finders. Gilt für alle im Raum. */
  @type({ map: 'string' }) found = new MapSchema<string>();
}

/**
 * Erkundungsflug im Team (ohne Gegner): Bis zu 24 Spieler fliegen zusammen über die Karte, sehen sich gegenseitig
 * und teilen ihre Funde. Die Position meldet jeder Client selbst (~20x/s).
 * Ereignisse ('fx': Manöver, Energieball, Granaten, Treffer) reicht der Server nur geprüft an die anderen weiter. Ein Treffer
 * bremst den Getroffenen kurz aus oder trifft seinen Schild, Lebenspunkte gibt es nicht.
 * Ein Raum gilt für eine Karte; leert er sich, schließt Colyseus ihn und die Funde beginnen von vorn.
 *
 * Chat: Lesen darf jeder im Raum, schreiben nur, wer mit Google angemeldet ist (der Client schickt sein ID-Token mit
 * 'chatHello'). Texte prüft moderation.ts, gesperrte Konten schreiben nicht. Gespeichert wird nichts, nur die letzten
 * 50 Nachrichten bleiben im Speicher, damit Neue den Verlauf sehen und man melden kann. Gemeldete Nachrichten landen
 * bei den Chat-Meldungen der Pinnwand (Verwalter-Ansicht).
 * „schreibt gerade“ ('chatTyping'): nur wer schreiben darf, „an“ höchstens alle 1,5 s, „aus“ nur nach „an“; geht mit
 * dem Spielnamen an die anderen, gespeichert wird nichts.
 */
export class ExploreRoom extends Room<ExploreState> {
  maxClients = 24;
  /** Ereignisse je Spieler begrenzen (Eimer mit 16 Marken, 12 pro Sekunde nachgefüllt; Minigun meldet gebündelt). */
  private fxBucket = new Map<string, { n: number; t: number }>();
  /** Rammen: wann dieses Paar zuletzt (Rammer>Ziel). */
  private rammT = new Map<string, number>();
  /** Chat: Sitzung → pseudonyme Konto-Kennung (nur angemeldete), Eimer gegen Spam, Verlauf. */
  private uids = new Map<string, string>();
  private chatBucket = new Map<string, { n: number; t: number }>();
  private reportCount = new Map<string, number>();
  private chatLog: ChatMsg[] = [];
  /** Direktnachrichten (nur zwischen zweien). Stehen nie im Verlauf, den Neue bekommen, lassen sich
   *  aber genauso melden. Höchstens 50, danach fällt die älteste heraus. */
  private direktLog: ChatMsg[] = [];
  private chatNext = 1;
  /** „schreibt gerade“: wer gerade tippt, und wann zuletzt „an“ kam (bleibt nach „aus“ stehen, sonst liesse sich die
   *  Bremse mit an/aus/an umgehen). */
  private typing = new Set<string>();
  private typingAt = new Map<string, number>();

  onCreate(options?: { map?: string }): void {
    this.setState(new ExploreState());
    this.setMetadata({ map: String(options?.map || 'much').slice(0, 24) });

    this.onMessage('move', (client, d: Partial<Flyer>) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      for (const k of ['x', 'y', 'z', 'ry'] as const) {
        const v = d?.[k];
        if (typeof v === 'number' && Number.isFinite(v)) p[k] = v;
      }
      if (typeof d?.anim === 'string' && ANIMS.has(d.anim)) p.anim = d.anim;
      if (typeof d?.lean === 'number' && Number.isFinite(d.lean)) p.lean = Math.max(-1, Math.min(1, d.lean));
      if (typeof d?.sh === 'boolean') p.sh = d.sh;
      if (typeof d?.she === 'number' && Number.isFinite(d.she)) p.she = Math.max(0, Math.min(1, d.she));
      if (typeof d?.mg === 'boolean') p.mg = d.mg;
      if (typeof d?.pt === 'number' && Number.isFinite(d.pt)) p.pt = Math.max(-1.6, Math.min(1.6, d.pt));
      if (typeof d?.fuss === 'boolean') p.fuss = d.fuss;
      if (typeof d?.gang === 'string' && (d.gang === '' || GAENGE.has(d.gang))) p.gang = d.gang;
      if (typeof d?.gs === 'number' && Number.isFinite(d.gs)) p.gs = Math.max(0, Math.min(12, d.gs));
      if (typeof d?.wf === 'string' && /^[a-z0-9_]{0,40}$/.test(d.wf)) p.wf = d.wf;
      if (typeof d?.sn === 'number' && Number.isInteger(d.sn) && d.sn >= 0 && d.sn <= 65535) p.sn = d.sn;
      if (typeof d?.fz === 'string' && (d.fz === '' || FAHRZEUGE.has(d.fz))) p.fz = d.fz;
    });

    // Ereignisse an die anderen weiterreichen (nur bekannte Felder, Zahlen begrenzt)
    this.onMessage('fx', (client, d: any) => {
      if (!this.state.players.has(client.sessionId) || !d || typeof d.type !== 'string') return;
      const now = Date.now(), b = this.fxBucket.get(client.sessionId) || { n: 16, t: now };
      b.n = Math.min(16, b.n + ((now - b.t) / 1000) * 12); b.t = now;
      if (b.n < 1) return;
      b.n -= 1; this.fxBucket.set(client.sessionId, b);
      const from = client.sessionId;
      let out: Record<string, unknown> | null = null;
      if (d.type === 'move') {
        const dirs = MOVES[String(d.move)], dir = String(d.dir ?? '');
        if (dirs && dirs.includes(dir)) out = { type: 'move', move: String(d.move), dir, startTime: num(d.startTime, 1e15), pitch: num(d.pitch, 2) };
      } else if (d.type === 'spit') {
        const pos = vec(d.pos), dir = vec(d.dir);
        if (pos && dir) out = { type: 'spit', id: Math.trunc(num(d.id)), pos, dir };
      } else if (d.type === 'gl' || d.type === 'gw') {                  // Granate: aus dem Granatwerfer oder von Hand geworfen
        const pos = vec(d.pos), dir = vec(d.dir);
        if (pos && dir) out = { type: d.type, pos, dir };
      } else if (d.type === 'ram') {                                    // gerammt mit Besen oder Hoverbike (boost.js): nur, wer wirklich daneben ist
        const dir = vec(d.dir), target = String(d.target ?? '').slice(0, 32), ich = this.state.players.get(from), er = this.state.players.get(target);
        const k = from + '>' + target;
        if (dir && ich && er && target !== from && Math.hypot(ich.x - er.x, ich.y - er.y, ich.z - er.z) < 25 && now - (this.rammT.get(k) || 0) > 1200) {
          this.rammT.set(k, now);
          out = { type: 'ram', target, art: d.art === 'td' ? 'td' : 'sh', dir };
        }
      } else if (d.type === 'hit' || d.type === 'shieldHit') {
        const point = vec(d.point), target = String(d.target ?? '').slice(0, 32);
        if (point && this.state.players.has(target)) {
          out = { type: d.type, target, point, ball: Math.trunc(num(d.ball)) };
          if (typeof d.dmg === 'number' && Number.isFinite(d.dmg)) out.dmg = Math.max(0, Math.min(1, d.dmg));   // Schildtreffer
          if (d.w === 'mg' || d.w === 'ball') out.w = d.w;                                                        // Minigun oder Energieball
        }
      }
      if (out) this.broadcast('fx', { ...out, from }, { except: client });
    });

    // Chat: Der Client meldet sich nach dem Beitritt (mit ID-Token, wenn angemeldet) und bekommt den Verlauf.
    // Meldet er sich später an, schickt er 'chatHello' noch einmal.
    this.onMessage('chatHello', async (client, d: { idToken?: string }) => {
      let uid = this.uids.get(client.sessionId) || '';
      if (!uid && (d?.idToken || mod.NO_AUTH)) {
        try { uid = mod.NO_AUTH ? mod.TEST_UID : (await verifyGoogleIdToken(String(d.idToken))).uid; }
        catch { uid = ''; }
        if (!this.state.players.has(client.sessionId)) return;          // inzwischen gegangen
        if (uid) this.uids.set(client.sessionId, uid);
      }
      const banned = mod.isBanned(uid);
      client.send('chatState', { canWrite: !!uid && !banned, banned, log: this.chatLog.slice(-20).map(pub) });
    });

    this.onMessage('chat', (client, d: { text?: string }) => {
      const p = this.state.players.get(client.sessionId), uid = this.uids.get(client.sessionId);
      if (!p) return;
      if (!uid) { client.send('chatErr', { error: 'Zum Schreiben im Menü unter „Pinnwand“ mit Google anmelden.' }); return; }
      if (mod.isBanned(uid)) { client.send('chatErr', { error: 'Du bist gesperrt und kannst nicht mehr schreiben.' }); return; }
      const t = mod.checkText(d?.text, 160, 1);
      if ('error' in t) { client.send('chatErr', { error: t.error }); return; }
      const now = Date.now(), b = this.chatBucket.get(client.sessionId) || { n: 5, t: now };
      b.n = Math.min(5, b.n + (now - b.t) / 2500); b.t = now;            // 5 auf einmal, dann eine alle 2,5 s
      if (b.n < 1) { client.send('chatErr', { error: 'Nicht so schnell.' }); return; }
      b.n -= 1; this.chatBucket.set(client.sessionId, b);
      const m: ChatMsg = { id: this.chatNext++, from: client.sessionId, name: p.name, text: t.text, t: now, uid };
      this.chatLog.push(m);
      if (this.chatLog.length > 50) this.chatLog.shift();
      this.typing.delete(client.sessionId);                             // die anderen löschen „tippt“ bei der Nachricht selbst
      this.broadcast('chat', pub(m));
    });

    // Jemanden direkt ansprechen: Sven, 15.12.2026 - "wenn man vor jemand steht das man sein name
    // sieht und ihn anchatten kann". Dieselben Regeln wie im offenen Chat (angemeldet, geprüfter
    // Text, Bremse), dazu: der Angesprochene muss im Raum und in der Nähe sein (höchstens 40 m).
    // Die Nachricht geht nur an ihn und als Spiegel zurück an den Absender.
    this.onMessage('direkt', (client, d: { to?: string; text?: string }) => {
      const p = this.state.players.get(client.sessionId), uid = this.uids.get(client.sessionId);
      if (!p) return;
      if (!uid) { client.send('chatErr', { error: 'Zum Schreiben im Menü unter „Pinnwand“ mit Google anmelden.' }); return; }
      if (mod.isBanned(uid)) { client.send('chatErr', { error: 'Du bist gesperrt und kannst nicht mehr schreiben.' }); return; }
      const to = String(d?.to ?? '').slice(0, 32);
      const ziel = this.state.players.get(to);
      const zielClient = this.clients.find((c) => c.sessionId === to);
      if (!ziel || !zielClient || to === client.sessionId) { client.send('chatErr', { error: 'Der ist nicht mehr da.' }); return; }
      if (Math.hypot(ziel.x - p.x, ziel.y - p.y, ziel.z - p.z) > 40) {
        client.send('chatErr', { error: 'Zu weit weg - geh näher ran.' });
        return;
      }
      const t = mod.checkText(d?.text, 160, 1);
      if ('error' in t) { client.send('chatErr', { error: t.error }); return; }
      const now = Date.now(), b = this.chatBucket.get(client.sessionId) || { n: 5, t: now };
      b.n = Math.min(5, b.n + (now - b.t) / 2500); b.t = now;
      if (b.n < 1) { client.send('chatErr', { error: 'Nicht so schnell.' }); return; }
      b.n -= 1; this.chatBucket.set(client.sessionId, b);
      const m: ChatMsg = { id: this.chatNext++, from: client.sessionId, name: p.name, text: t.text, t: now, uid };
      this.direktLog.push(m);
      if (this.direktLog.length > 50) this.direktLog.shift();
      this.typing.delete(client.sessionId);
      const raus = { ...pub(m), an: to, anName: ziel.name };
      zielClient.send('direkt', raus);
      client.send('direkt', raus);
    });

    this.onMessage('chatTyping', (client, d: { on?: boolean }) => {
      const p = this.state.players.get(client.sessionId), uid = this.uids.get(client.sessionId);
      if (!p || !uid || mod.isBanned(uid)) return;
      const id = client.sessionId, on = d?.on === true, now = Date.now();
      if (on) {
        if (now - (this.typingAt.get(id) ?? 0) < 1500) return;
        this.typingAt.set(id, now);
        this.typing.add(id);
      } else if (!this.typing.delete(id)) return;
      this.broadcast('chatTyping', { from: client.sessionId, name: p.name, on }, { except: client });
    });

    // Melden geht auch ohne Anmeldung (Kinder lesen oft nur mit). Höchstens 10 Meldungen je Sitzung.
    this.onMessage('chatReport', (client, d: { id?: number }) => {
      if (!this.state.players.has(client.sessionId)) return;
      const n = this.reportCount.get(client.sessionId) || 0;
      if (n >= 10) return;
      const nr = Math.floor(Number(d?.id));
      const m = this.chatLog.find((x) => x.id === nr) ?? this.direktLog.find((x) => x.id === nr);
      if (!m) { client.send('chatErr', { error: 'Die Nachricht ist schon zu alt zum Melden.' }); return; }
      const by = this.uids.get(client.sessionId) || `gast-${client.sessionId}`;
      if (m.uid === by) return;
      this.reportCount.set(client.sessionId, n + 1);
      mod.reportChat(`${this.roomId}:${m.id}`, m, by);
      console.log(`[explore !] Chat-Nachricht von ${m.name} gemeldet`);
      client.send('chatInfo', { text: 'Danke, die Nachricht ist gemeldet.' });
    });

    // Ort entdeckt: der erste Finder zählt, alle im Raum bekommen ihn über den Zustand
    this.onMessage('found', (client, d: { id?: string }) => {
      const p = this.state.players.get(client.sessionId);
      const id = typeof d?.id === 'string' ? d.id.slice(0, 32) : '';
      if (!p || !id || this.state.found.has(id) || this.state.found.size >= 200) return;
      this.state.found.set(id, p.name);
    });
  }

  onJoin(client: Client, options?: { name?: string; char?: string }): void {
    const p = new Flyer();
    p.char = options?.char === 'hexe' ? 'hexe' : 'soldat';
    p.name = mod.cleanName(options?.name, `Flieger-${this.clients.length}`);   // ohne Schimpfwörter und Kontaktdaten
    this.state.players.set(client.sessionId, p);
    console.log(`[explore +] ${p.name} (${client.sessionId}) – Spieler: ${this.state.players.size}`);
  }

  onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
    this.fxBucket.delete(client.sessionId);
    this.uids.delete(client.sessionId);
    this.chatBucket.delete(client.sessionId);
    this.reportCount.delete(client.sessionId);
    this.typingAt.delete(client.sessionId);
    if (this.typing.delete(client.sessionId)) this.broadcast('chatTyping', { from: client.sessionId, on: false });
    console.log(`[explore -] ${client.sessionId} – Spieler: ${this.state.players.size}`);
  }
}
