import { Room, Client } from 'colyseus';
import { Schema, MapSchema, type } from '@colyseus/schema';
import * as mod from '../moderation';
import { ladeKarte, DmKarte, Vec } from '../dm/karte';

/**
 * Deathmatch auf dem Besen (ab 16, eigene Seite deathmatch/, Client src/dm/): jeder gegen jeden.
 *
 * Der Server ist Schiedsrichter. Die Clients melden nur, wo sie sind, wohin sie schauen, ob der Abzug der Minigun
 * gedrückt ist und wann sie einen Energieball werfen. Schüsse, Flugbahnen der Bälle, Treffer, Schaden, Abschüsse,
 * Punkte und Runden rechnet allein der Server:
 *  - Minigun: Der Server feuert selbst im Takt der Waffe (Anlauf, Streuung) aus der gemeldeten Blickrichtung.
 *    Gegner werden dabei um die Verzögerung des Schützen zurückgespult (Laggausgleich, höchstens 300 ms):
 *    getroffen ist, wer auf dem Bildschirm des Schützen im Fadenkreuz war.
 *  - Energieball: fliegt auf dem Server, platzt an Gegnern, Gelände oder Stämmen mit Flächenschaden.
 *  - Deckung: Gelände und Baumstämme halten Kugeln und Bälle auf (server/src/dm/karte.ts), Laub nicht.
 *  - Bewegung: zu schnelle Sprünge werden abgelehnt (Client wird zurückgesetzt), die Spielgrenze gilt für alle.
 *
 * Runde: 5 Minuten oder 15 Punkte. Mit nur einem Spieler wird frei geübt (Phase 'warten'), ab zwei gibt es
 * 5 Sekunden Countdown, dann zählt es. Nach dem Rundenende 12 Sekunden Rangliste, dann die nächste Runde.
 * Abschuss: +1 für den Schützen, eigener Ball gegen sich selbst −1. Der Getroffene stürzt vom Besen (zeigt der
 * Client), nach 3 Sekunden steigt er an dem Startpunkt wieder auf, der am weitesten von den Gegnern weg ist,
 * und hat 2,5 Sekunden Schutz (endet sofort, wenn er selbst schießt).
 *
 * Für später vorbereitet (noch nicht gebaut): Extras an markanten Orten (state.extras, karte.orte),
 * Kopfgeld und Rache-Bonus (punkteFuer), Goldener Besen (ebenfalls ein Extra), Gewitterfinale (eigene Phase in der
 * letzten Minute), Bots (Kaempfer mit bot = true, im tick gesteuert).
 */
export const REGELN = {
  rundeSek: 300,
  zielPunkte: 15,
  startSek: 5,
  endeSek: 12,
  respawnSek: 3,
  schutzSek: 2.5,
  hp: 100,
  maxTempo: 70,                // m/s, großzügig über Boost (44,8) und Manövern
  rueckspulMaxMs: 300,
  mg: { rate: 14, schaden: 7, streuung: 0.014, reichweite: 220, anlauf: 0.3, abfallAb: 90, abfallMin: 0.5 },
  ball: { tempo: 60, schaden: 85, flaeche: 55, radius: 6, abklingSek: 1.2, lebenSek: 3.2, dicke: 0.45, selbst: 0.5 },
  /** Treff-Ellipsoid um Reiter und Besen: Mitte unter dem Auge, Halbachsen seitlich / hoch / längs. */
  koerper: { unter: 0.62, seite: 0.62, hoch: 0.72, laenge: 1.3 },
  /** Zu Fuß: aufrechter Körper, Mitte so weit unter dem Auge, Halbachsen seitlich / hoch / tief. */
  koerperFuss: { unter: 0.75, seite: 0.42, hoch: 0.95, laenge: 0.38 },
};
const GAENGE = new Set(['stehen', 'gehen', 'rennen', 'rueck', 'ducken', 'schleich', 'liegen', 'kriechen']);

const ANIMS = new Set(['Ride', 'Hover', 'LeanLeft', 'LeanRight', 'HoldTight', 'Roll', 'Boost', 'Trick', 'Spit']);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const r2 = (v: number) => Math.round(v * 100) / 100;

export class Kaempfer extends Schema {
  @type('string') name = 'Flieger';
  @type('string') char = 'soldat';
  /** Augenhöhe (Kamera) und Blick: ry Gieren, pt Neigen. */
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 0;
  @type('number') ry = 0;
  @type('number') pt = 0;
  @type('string') anim = 'Ride';
  @type('number') lean = 0;
  /** Abzug der Minigun gedrückt (die anderen sehen die Läufe drehen und das Mündungsfeuer). */
  @type('boolean') mg = false;
  @type('number') hp = REGELN.hp;
  @type('number') punkte = 0;
  @type('number') tode = 0;
  @type('boolean') lebt = false;
  @type('boolean') schutz = false;
  /** Abschüsse ohne eigenen Tod (für Kopfgeld und Ansagen später). */
  @type('number') serie = 0;
  @type('boolean') bot = false;
  /** Zu Fuß statt auf dem Besen; gang = Haltung (stehen, gehen, rennen, ducken …), gs = Tempo (m/s). */
  @type('boolean') fuss = false;
  @type('string') gang = 'stehen';
  @type('number') gs = 0;

  // nur auf dem Server
  hist: { t: number; x: number; y: number; z: number; ry: number }[] = [];
  rtt = 120;
  pingAt = 0;
  lastMove = 0;
  ballBereit = 0;
  spin = 0;
  mgT = 0;
  respawnAt = 0;
  schutzBis = 0;
}

/** Extra auf der Karte (für später: starkes Extra am Picture Point, Goldener Besen …). */
export class Extra extends Schema {
  @type('string') art = '';
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 0;
}

export class DmState extends Schema {
  @type({ map: Kaempfer }) players = new MapSchema<Kaempfer>();
  @type({ map: Extra }) extras = new MapSchema<Extra>();
  /** 'warten' (unter 2 Spielern, freies Üben) · 'start' (Countdown) · 'laeuft' · 'ende' (Rangliste). */
  @type('string') phase = 'warten';
  /** Ganze Sekunden bis zum Ende der Phase (0 in 'warten'). */
  @type('number') rest = 0;
  @type('number') ziel = REGELN.zielPunkte;
  @type('number') runde = 0;
  @type('string') karte = 'wersch';
}

type Ball = { id: number; n: number; von: string; p: Vec; v: Vec; bis: number };

export class DeathmatchRoom extends Room<DmState> {
  maxClients = 24;
  private karte!: DmKarte;
  private baelle: Ball[] = [];
  private ballNext = 1;
  private phaseEnde = 0;
  /** Treffer dieses Ticks, gesammelt: Schütze → Ziel → Schaden. Opfer → Schaden und Herkunft. */
  private treffer = new Map<string, Map<string, { s: number; p: Vec; k: boolean; w: string }>>();
  private autsch = new Map<string, { s: number; von: string; w: string }>();

  onCreate(options?: { karte?: string }): void {
    let id = String(options?.karte || 'wersch');
    try { this.karte = ladeKarte(id); } catch (e) {
      console.error(`[dm] Karte ${id} nicht ladbar, nehme den Platzhalter:`, (e as Error).message);
      id = 'platzhalter';
      this.karte = ladeKarte(id);
    }
    this.setState(new DmState());
    this.state.karte = id;
    this.setMetadata({ karte: id });
    this.setPatchRate(50);

    this.onMessage('move', (client, d: any) => this.onMove(client, d));
    this.onMessage('ball', (client, d: any) => this.onBall(client, d));
    this.onMessage('pong', (client, d: any) => {
      const p = this.state.players.get(client.sessionId);
      const s = num(d?.s);
      if (p && s !== null && s === p.pingAt) p.rtt = p.rtt * 0.6 + clamp(Date.now() - s, 0, 2000) * 0.4;
    });
    this.clock.setInterval(() => {
      const now = Date.now();
      for (const c of this.clients) {
        const p = this.state.players.get(c.sessionId);
        if (p) { p.pingAt = now; c.send('ping', { s: now }); }
      }
    }, 2000);
    this.setSimulationInterval((ms) => this.tick(ms), 1000 / 30);
    console.log(`[dm] Raum ${this.roomId} mit Karte "${this.karte.titel}"`);
  }

  onJoin(client: Client, options?: { name?: string }): void {
    const p = new Kaempfer();
    p.name = mod.cleanName(options?.name, `Flieger-${this.clients.length}`);
    this.state.players.set(client.sessionId, p);
    client.send('hallo', { regeln: REGELN, karte: this.karte.id, titel: this.karte.titel, grenze: this.karte.grenze });
    this.spawne(client.sessionId, p, Date.now());
    if (this.state.phase === 'warten' && this.state.players.size >= 2) this.starteCountdown(Date.now());
    console.log(`[dm +] ${p.name} (${client.sessionId}), ${this.state.players.size} im Raum`);
  }

  onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
    this.treffer.delete(client.sessionId);
    this.autsch.delete(client.sessionId);
    if (this.state.players.size < 2 && (this.state.phase === 'laeuft' || this.state.phase === 'start')) this.zumWarten();
    console.log(`[dm -] ${client.sessionId}, ${this.state.players.size} im Raum`);
  }

  // ---------- Eingaben ----------
  private onMove(client: Client, d: any): void {
    const p = this.state.players.get(client.sessionId);
    if (!p || !p.lebt || !d) return;
    const x = num(d.x), y = num(d.y), z = num(d.z), ry = num(d.ry), pt = num(d.pt);
    if (x === null || y === null || z === null || ry === null) return;
    const t = Date.now();
    if (p.lastMove) {
      const dt = Math.max(0.02, (t - p.lastMove) / 1000);
      if (Math.hypot(x - p.x, y - p.y, z - p.z) > REGELN.maxTempo * dt + 3) {
        client.send('zurueck', { x: p.x, y: p.y, z: p.z });      // zu weit gesprungen: zurück an die letzte gute Stelle
        return;
      }
    }
    const g = this.karte.grenze;
    p.x = r2(clamp(x, -g, g));
    p.z = r2(clamp(z, -g, g));
    const b = this.karte.boden(p.x, p.z);
    p.y = r2(clamp(y, b + 0.3, b + this.karte.maxHoehe + 5));
    p.ry = r2(ry);
    if (pt !== null) p.pt = r2(clamp(pt, -1.6, 1.6));
    if (typeof d.anim === 'string' && ANIMS.has(d.anim)) p.anim = d.anim;
    const lean = num(d.lean);
    if (lean !== null) p.lean = r2(clamp(lean, -1, 1));
    p.mg = !!d.mg;
    p.fuss = !!d.fuss;
    if (typeof d.gang === 'string' && GAENGE.has(d.gang)) p.gang = d.gang;
    const gs = num(d.gs);
    if (gs !== null) p.gs = r2(clamp(gs, 0, 20));
    p.lastMove = t;
    p.hist.push({ t, x: p.x, y: p.y, z: p.z, ry: p.ry });
    while (p.hist.length > 2 && p.hist[0].t < t - 1000) p.hist.shift();
  }

  private onBall(client: Client, d: any): void {
    const p = this.state.players.get(client.sessionId);
    const t = Date.now();
    if (!p || !p.lebt || !this.kampf() || t < p.ballBereit || !Array.isArray(d?.d)) return;
    let [dx, dy, dz] = d.d.map((v: unknown) => num(v) ?? 0);
    const l = Math.hypot(dx, dy, dz);
    if (l < 0.5) return;
    dx /= l; dy /= l; dz /= l;
    p.ballBereit = t + REGELN.ball.abklingSek * 1000;
    this.schutzAus(p);
    const B = REGELN.ball;
    const b: Ball = {
      id: this.ballNext++, n: Math.trunc(num(d.n) ?? 0), von: client.sessionId,
      p: { x: p.x + dx * 1.2, y: p.y - 0.25 + dy * 1.2, z: p.z + dz * 1.2 },
      v: { x: dx * B.tempo, y: dy * B.tempo, z: dz * B.tempo }, bis: t + B.lebenSek * 1000,
    };
    this.baelle.push(b);
    this.broadcast('ball', { id: b.id, n: b.n, von: b.von, p: [r2(b.p.x), r2(b.p.y), r2(b.p.z)], d: [r2(dx * 1000) / 1000, r2(dy * 1000) / 1000, r2(dz * 1000) / 1000] });
  }

  // ---------- Takt (30 je Sekunde) ----------
  private tick(ms: number): void {
    const dt = Math.min(0.1, ms / 1000), t = Date.now();
    this.phasen(t);
    this.state.players.forEach((p, id) => {
      if (!p.lebt && p.respawnAt && t >= p.respawnAt) this.spawne(id, p, t);
      if (p.schutz && t >= p.schutzBis) p.schutz = false;
    });
    const kampf = this.kampf(), M = REGELN.mg;
    this.state.players.forEach((p, id) => {
      if (kampf && p.lebt && p.mg) {
        p.spin = Math.min(M.anlauf, p.spin + dt);
        if (p.spin >= M.anlauf) {
          this.schutzAus(p);
          p.mgT -= dt;
          while (p.mgT <= 0) { p.mgT += 1 / M.rate; this.mgSchuss(id, p, t); }
        }
      } else { p.spin = Math.max(0, p.spin - dt * 0.3); p.mgT = 0; }
    });
    this.baelleTick(dt, t);
    this.trefferSenden();
  }

  private kampf(): boolean { return this.state.phase === 'warten' || this.state.phase === 'laeuft'; }

  // ---------- Minigun ----------
  private mgSchuss(id: string, p: Kaempfer, t: number): void {
    const M = REGELN.mg, cp = Math.cos(p.pt);
    const d = { x: -Math.sin(p.ry) * cp, y: Math.sin(p.pt), z: -Math.cos(p.ry) * cp };
    d.x += (Math.random() - 0.5) * 2 * M.streuung; d.y += (Math.random() - 0.5) * 2 * M.streuung; d.z += (Math.random() - 0.5) * 2 * M.streuung;
    const l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
    const o = { x: p.x, y: p.y, z: p.z };
    let best = this.karte.deckung(o, d, M.reichweite), hit: string | null = null;
    const zurueck = t - Math.min(REGELN.rueckspulMaxMs, p.rtt / 2 + 125);
    this.state.players.forEach((q, qid) => {
      if (qid === id || !q.lebt) return;
      const s = this.lageUm(q, zurueck);
      const tq = this.strahlKoerper(o, d, s, s.ry, 0, q.fuss);
      if (tq >= 0 && tq < best) { best = tq; hit = qid; }
    });
    if (!hit) return;
    const abfall = best <= M.abfallAb ? 1 : Math.max(M.abfallMin, 1 - (1 - M.abfallMin) * (best - M.abfallAb) / (M.reichweite - M.abfallAb));
    this.schaden(hit, M.schaden * abfall, id, 'mg', { x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best });
  }

  /** Lage eines Spielers zur Zeit t (aus den letzten Positionsmeldungen, dazwischen geglättet). */
  private lageUm(q: Kaempfer, t: number): { x: number; y: number; z: number; ry: number } {
    const h = q.hist;
    if (!h.length || t >= h[h.length - 1].t) return { x: q.x, y: q.y, z: q.z, ry: q.ry };
    if (t <= h[0].t) return h[0];
    for (let i = h.length - 1; i > 0; i--) {
      const a = h[i - 1], b = h[i];
      if (t >= a.t) {
        const f = (t - a.t) / Math.max(1, b.t - a.t);
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, ry: b.ry };
      }
    }
    return h[0];
  }

  /** Strahl gegen das Treff-Ellipsoid eines Fliegers (Auge e, Blick ry): Abstand oder -1. dicke vergrößert es. */
  private strahlKoerper(o: Vec, d: Vec, e: Vec, ry: number, dicke = 0, fuss = false): number {
    const K = fuss ? REGELN.koerperFuss : REGELN.koerper;
    const cx = e.x, cy = e.y - K.unter, cz = e.z;
    const c = Math.cos(ry), s = Math.sin(ry);
    // in den Rahmen des Fliegers: x seitlich, y oben, z längs (Blick = -z)
    const lx = o.x - cx, ly = o.y - cy, lz = o.z - cz;
    const ox = (lx * c - lz * s) / (K.seite + dicke), oy = ly / (K.hoch + dicke), oz = (lx * s + lz * c) / (K.laenge + dicke);
    const dx = (d.x * c - d.z * s) / (K.seite + dicke), dy = d.y / (K.hoch + dicke), dz = (d.x * s + d.z * c) / (K.laenge + dicke);
    const a = dx * dx + dy * dy + dz * dz, b = 2 * (ox * dx + oy * dy + oz * dz), cc = ox * ox + oy * oy + oz * oz - 1;
    const disc = b * b - 4 * a * cc;
    if (disc < 0) return -1;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    return t >= 0 ? t : (cc < 0 ? 0 : -1);
  }

  // ---------- Energiebälle ----------
  private baelleTick(dt: number, t: number): void {
    const B = REGELN.ball, g = this.karte.grenze + 40;
    for (let i = this.baelle.length - 1; i >= 0; i--) {
      const b = this.baelle[i];
      const len = Math.hypot(b.v.x, b.v.y, b.v.z) * dt;
      const d = { x: b.v.x / B.tempo, y: b.v.y / B.tempo, z: b.v.z / B.tempo };
      let best = this.karte.deckung(b.p, d, len), ziel: string | null = null;
      this.state.players.forEach((q, qid) => {
        if (!q.lebt || (qid === b.von && t - (b.bis - B.lebenSek * 1000) < 250)) return;   // eigener Ball: erst kurz weg
        const tq = this.strahlKoerper(b.p, d, q, q.ry, B.dicke, q.fuss);
        if (tq >= 0 && tq <= len && tq < best) { best = tq; ziel = qid; }
      });
      const weg = t >= b.bis || Math.abs(b.p.x) > g || Math.abs(b.p.z) > g;
      if (best <= len || weg) {
        const tt = Math.min(best, len);
        const p = { x: b.p.x + d.x * tt, y: b.p.y + d.y * tt, z: b.p.z + d.z * tt };
        this.baelle.splice(i, 1);
        this.knall(b, p, ziel);
      } else { b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt; }
    }
  }

  private knall(b: Ball, p: Vec, ziel: string | null): void {
    const B = REGELN.ball;
    this.broadcast('knall', { id: b.id, p: [r2(p.x), r2(p.y), r2(p.z)] });
    if (ziel) this.schaden(ziel, B.schaden, b.von, 'ball', p);
    this.state.players.forEach((q, qid) => {
      if (!q.lebt || qid === ziel) return;
      const dist = Math.hypot(q.x - p.x, q.y - (q.fuss ? REGELN.koerperFuss : REGELN.koerper).unter - p.y, q.z - p.z);
      if (dist >= B.radius) return;
      const s = B.flaeche * (1 - dist / B.radius) * (qid === b.von ? B.selbst : 1);
      if (s >= 1) this.schaden(qid, s, b.von, 'ball', p);
    });
  }

  // ---------- Schaden, Abschuss, Wiedereinstieg ----------
  private schaden(zielId: string, s: number, vonId: string, w: string, p: Vec): void {
    const q = this.state.players.get(zielId);
    if (!q || !q.lebt || q.schutz || !this.kampf()) return;
    q.hp = Math.max(0, Math.round(q.hp - s));
    if (vonId !== zielId) {
      let m = this.treffer.get(vonId);
      if (!m) this.treffer.set(vonId, (m = new Map()));
      const e = m.get(zielId) || { s: 0, p, k: false, w };
      e.s += s; e.p = p; e.w = w; m.set(zielId, e);
    }
    const a = this.autsch.get(zielId) || { s: 0, von: vonId, w };
    a.s += s; a.von = vonId; a.w = w; this.autsch.set(zielId, a);
    if (q.hp <= 0) this.abschuss(zielId, vonId, w);
  }

  /**
   * Punkte für einen Abschuss. Später: Kopfgeld auf den Führenden, Rache-Bonus gegen den, der einen zuletzt
   * erwischt hat.
   */
  private punkteFuer(_taeter: Kaempfer, _opfer: Kaempfer): number { return 1; }

  private abschuss(opferId: string, taeterId: string, w: string): void {
    const q = this.state.players.get(opferId);
    if (!q) return;
    const t = Date.now();
    q.lebt = false; q.hp = 0; q.mg = false; q.tode += 1; q.serie = 0; q.respawnAt = t + REGELN.respawnSek * 1000;
    const k = taeterId !== opferId ? this.state.players.get(taeterId) : undefined;
    if (k) {
      k.punkte += this.punkteFuer(k, q);
      k.serie += 1;
      const e = this.treffer.get(taeterId)?.get(opferId);
      if (e) e.k = true;
    } else q.punkte = Math.max(0, q.punkte - 1);
    this.broadcast('abschuss', { opfer: opferId, taeter: k ? taeterId : '', waffe: w, serie: k ? k.serie : 0 });
    if (k && this.state.phase === 'laeuft' && k.punkte >= this.state.ziel) this.rundeEnde(t);
  }

  /** Wieder aufsteigen lassen: am Punkt fest, sonst weit weg von den Gegnern. */
  private spawne(id: string, p: Kaempfer, t: number, fest?: Vec): void {
    const s = fest || this.freierStart(id);
    p.x = r2(s.x + (Math.random() - 0.5) * 4); p.y = s.y; p.z = r2(s.z + (Math.random() - 0.5) * 4);
    p.ry = r2(Math.atan2(p.x, p.z));                              // Blick zur Kartenmitte
    p.pt = 0; p.hp = REGELN.hp; p.lebt = true; p.mg = false; p.anim = 'Hover'; p.fuss = false; p.gang = 'stehen'; p.gs = 0;
    p.schutz = true; p.schutzBis = t + REGELN.schutzSek * 1000; p.respawnAt = 0;
    p.hist = []; p.lastMove = t; p.spin = 0; p.mgT = 0;
    this.clients.find((c) => c.sessionId === id)?.send('spawn', { x: p.x, y: p.y, z: p.z, ry: p.ry });
  }

  /** Startpunkt weit weg von den Gegnern: unter den drei mit dem größten Abstand zum nächsten Gegner einer zufällig. */
  private freierStart(id: string): Vec {
    const sp = this.karte.spawns;
    if (!sp.length) return { x: 0, y: this.karte.boden(0, 0) + 10, z: 0 };
    const gegner: Kaempfer[] = [];
    this.state.players.forEach((q, qid) => { if (qid !== id && q.lebt) gegner.push(q); });
    if (!gegner.length) return sp[Math.floor(Math.random() * sp.length)];
    const wert = sp.map((s) => ({ s, d: Math.min(...gegner.map((q) => Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z))) }));
    wert.sort((a, b) => b.d - a.d);
    return wert[Math.floor(Math.random() * Math.min(3, wert.length))].s;
  }

  private schutzAus(p: Kaempfer): void { if (p.schutz) { p.schutz = false; p.schutzBis = 0; } }

  // ---------- Phasen ----------
  private phasen(t: number): void {
    const st = this.state;
    if (st.phase === 'warten') { st.rest = 0; return; }
    const rest = Math.max(0, Math.ceil((this.phaseEnde - t) / 1000));
    if (st.rest !== rest) st.rest = rest;
    if (t < this.phaseEnde) return;
    if (st.phase === 'start') this.starteRunde(t);
    else if (st.phase === 'laeuft') this.rundeEnde(t);
    else if (st.phase === 'ende') { if (st.players.size >= 2) this.starteCountdown(t); else this.zumWarten(); }
  }

  private starteCountdown(t: number): void {
    this.state.phase = 'start';
    this.phaseEnde = t + REGELN.startSek * 1000;
    this.state.rest = REGELN.startSek;
    this.baelle.length = 0;
  }

  private starteRunde(t: number): void {
    const st = this.state;
    st.phase = 'laeuft'; st.runde += 1;
    this.phaseEnde = t + REGELN.rundeSek * 1000;
    st.rest = REGELN.rundeSek;
    this.baelle.length = 0;
    // alle auf verschiedene Startpunkte verteilen
    const frei = [...this.karte.spawns].sort(() => Math.random() - 0.5);
    let i = 0;
    st.players.forEach((p, id) => {
      p.punkte = 0; p.tode = 0; p.serie = 0;
      this.spawne(id, p, t, frei[i++ % Math.max(1, frei.length)]);
    });
    this.broadcast('runde', { runde: st.runde, ziel: st.ziel, sek: REGELN.rundeSek });
  }

  private rundeEnde(t: number): void {
    const st = this.state;
    st.phase = 'ende';
    this.phaseEnde = t + REGELN.endeSek * 1000;
    st.rest = REGELN.endeSek;
    this.baelle.length = 0;
    const liste: { id: string; name: string; punkte: number; tode: number }[] = [];
    st.players.forEach((p, id) => { p.mg = false; liste.push({ id, name: p.name, punkte: p.punkte, tode: p.tode }); });
    liste.sort((a, b) => b.punkte - a.punkte || a.tode - b.tode);
    this.broadcast('rundenende', { liste, sieger: liste[0]?.id || '' });
  }

  private zumWarten(): void {
    this.state.phase = 'warten';
    this.state.rest = 0;
    this.state.players.forEach((p) => { p.punkte = 0; p.tode = 0; p.serie = 0; });
  }

  // ---------- Treffer melden (gesammelt je Tick) ----------
  private trefferSenden(): void {
    if (!this.treffer.size && !this.autsch.size) return;
    for (const c of this.clients) {
      const m = this.treffer.get(c.sessionId);
      if (m && m.size) c.send('treffer', [...m].map(([an, e]) => ({ an, s: Math.round(e.s), k: e.k, w: e.w, p: [r2(e.p.x), r2(e.p.y), r2(e.p.z)] })));
      const a = this.autsch.get(c.sessionId);
      if (a) {
        const v = this.state.players.get(a.von);
        c.send('autsch', { s: Math.round(a.s), von: a.von, w: a.w, p: v ? [v.x, v.y, v.z] : null });
      }
    }
    this.treffer.clear();
    this.autsch.clear();
  }
}
