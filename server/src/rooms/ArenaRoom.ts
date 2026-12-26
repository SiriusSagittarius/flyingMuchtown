import { Room, Client } from 'colyseus';
import { Schema, MapSchema, type } from '@colyseus/schema';
import { ANIMS, GAENGE, num, vec } from './ExploreRoom';
import { ladeKarte, DmKarte } from '../dm/karte';

/**
 * Zustand EINES Spielers, den der Server an alle Clients synchronisiert.
 * Position + Blickrichtung kommen ~20x/Sek vom jeweiligen Spieler-Client,
 * Leben/Kills/Tod verwaltet ausschliesslich der Server (Schiedsrichter).
 */
export class Player extends Schema {
  @type('string') name = 'Spieler';
  @type('number') x = 0;
  @type('number') y = 1.6;
  @type('number') z = 20;
  /** Blickrichtung (Yaw, entspricht camera.rotation.y im Client). */
  @type('number') ry = 0;
  /** true, wenn der Spieler sich gerade bewegt (steuert die Lauf-Animation). */
  @type('boolean') moving = false;
  @type('number') hp = 100;
  @type('number') kills = 0;
  @type('boolean') dead = false;
  /** Deathmatch auf Wersch, zu Fuß und auf dem Besen: was die Figur bei den anderen zeigen soll (wie im Erkundungsflug). */
  @type('string') char = 'soldat';
  @type('string') anim = 'Ride';
  @type('number') lean = 0;
  @type('boolean') sh = false;
  @type('number') she = 1;
  @type('boolean') mg = false;
  @type('number') pt = 0;
  @type('boolean') fuss = true;
  @type('string') gang = '';
  @type('number') gs = 0;
  @type('string') wf = '';
  /** Doping (Perk) gerade aktiv: '' | 'unverwundbar' | 'panzer' | 'tarn', und wie lange noch (s). */
  @type('string') perk = '';
  @type('number') perkT = 0;
  /** Eingesteckte Extras, mit Komma getrennt (höchstens VORRAT_MAX), Einsatz mit den Tasten 3, 4, 5. */
  @type('string') vorrat = '';
  /** Zählt die Tode: ein alter Neustart-Wecker gilt nicht mehr, wenn dazwischen eine neue Runde begann. */
  tode = 0;
  /** Zeitpunkt des letzten Todes (ms). */
  totSeit = 0;
  /** Feste Spawn-Seite (nicht synchronisiert) — Spieler starten einander zugewandt. */
  spawnIndex = 0;
  /** Bargeld, das der Spieler dabei hat (nicht synchronisiert: geht die anderen nichts an). */
  kasse = 0;
}

/** Doping zum Aufsammeln (Deathmatch Wersch). */
export class Perk extends Schema {
  @type('string') art = 'panzer';
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 0;
}

/** Geldbeutel eines Getroffenen: liegt am Boden, bis ihn jemand einsammelt. */
export class Beutel extends Schema {
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 0;
  @type('number') wert = 0;
}

export class ArenaState extends Schema {
  @type({ map: Player }) players = new MapSchema<Player>();
  @type({ map: Perk }) perks = new MapSchema<Perk>();
  @type({ map: Beutel }) geld = new MapSchema<Beutel>();
  /** Runde (nur Wersch): '' | 'runde' | 'ende'; zeit = Sekunden bis zum Ende der Phase; ziel = Abschüsse zum Sieg. */
  @type('string') phase = '';
  @type('number') zeit = 0;
  @type('number') ziel = 0;
}

/** Nachricht "ich habe geschossen" (fuer Muendungsfeuer/Sound bei den anderen). */
interface ShootMsg {
  x: number; y: number; z: number;      // Startpunkt (Kameraposition)
  dx: number; dy: number; dz: number;   // Blickrichtung
}

/** Nachricht "ich habe Spieler <target> getroffen" (client-vertrauend, siehe README). */
interface HitMsg {
  target: string;
  damage?: number;
}

// ---------- Mitspieler, die der Server selbst steuert (Sven, 18.12.2026: „paar Bots, aber nicht sagen, dass es Bots
// sind“). Sie sehen aus wie normale Spieler: zufälliger Name, eigene Sitzungs-ID, kommen und gehen. ----------
const BOT_NAMEN = ['Kevin', 'Lena04', 'Tobi_M', 'xXJonasXx', 'Marvin', 'Sarah', 'Dennis97', 'Leon', 'Finn_R', 'Mia',
  'Paul', 'Jannik', 'Nico', 'Luca', 'Elias', 'Ben_K', 'Max', 'Tim', 'Noah', 'Jule', 'Chris', 'Robin', 'Alex_W',
  'Hannes', 'Kai', 'Lukas', 'Moritz', 'Pascal', 'Jan', 'Fabi', 'Steffi', 'Ole', 'Basti', 'Domi', 'Marco'];
const BOT_WAFFEN = ['w2_m4', 'w2_m16', 'w2_gewehr3', 'w2_kampfgewehr', 'w2_pp19', 'w2_lmg'];
const BOT_ZIEL = 5;                  // so viele sollen insgesamt da sein (Menschen + Bots), solange ein Mensch spielt
const AUGE = 1.7;                    // Augenhöhe über dem Boden (wie STAND_HEIGHT im Client)
const PERK_ARTEN = ['unverwundbar', 'panzer', 'tarn', 'rauch'] as const;
const PERK_DAUER: Record<string, number> = { unverwundbar: 8, panzer: 20, tarn: 15 };
const PERK_ZAHL = 6;
const VORRAT_MAX = 3;
// Runde (Sven, 26.12.2026): alle gegen alle, 10 Minuten oder 20 Abschüsse, dann kurz die Rangliste und von vorn
const RUNDE_S = 600, RUNDE_ZIEL = 20, PAUSE_S = 12;
const RAUCH_DAUER = 12, RAUCH_R = 5;

interface BotHirn {
  ziel: { x: number; z: number } | null;
  feind: string; sichtT: number; gesehen: number;
  cd: number; salve: number;
  genau: number; seite: number; seitT: number;
  festT: number;
}

const zufall = (a: number, b: number) => a + Math.random() * (b - a);
const sitzungsId = () => {
  const z = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
  let s = ''; for (let i = 0; i < 9; i++) s += z[Math.floor(Math.random() * z.length)];
  return s;
};

/**
 * Deathmatch-Raum. Treffer-Modell: der schiessende Client meldet selbst, wen er getroffen hat (client-authoritative).
 * Auf der Karte Wersch kommen dazu: Bots, Beute (halbes Bargeld des Abgeschossenen), Doping zum Aufsammeln.
 */
export class ArenaRoom extends Room<ArenaState> {
  maxClients = 24;

  private readonly respawnDelayMs = 5000;       // Bots, und alle außerhalb von Wersch
  private readonly blickMs = 15000;             // so lange sieht ein Mensch mindestens durch die Augen des Schützen, dann 'weiter'
  private beutelNr = 0;
  /** Ereignisse je Spieler begrenzen (wie im Erkundungsflug: 16 Marken, 12 pro Sekunde). */
  private fxBucket = new Map<string, { n: number; t: number }>();
  /** Rammen: wann dieses Paar zuletzt (Rammer>Ziel). */
  private rammT = new Map<string, number>();
  private readonly defaultDamage = 50;
  private karte: DmKarte | null = null;
  private bots = new Map<string, BotHirn>();
  private botWarte = 0;              // ausstehende, schon geplante Bot-Beitritte
  private rauch: { x: number; y: number; z: number; bis: number }[] = [];
  private perkNr = 0;

  /**
   * Feste Spawn-Punkte rund um die Arena, zur Mitte gerichtet.
   * Ermöglicht Deathmatch mit bis zu 24 Spielern gleichzeitig.
   */
  private readonly spawns = [
    { x: 0, z: 26, ry: 0 },
    { x: 0, z: -26, ry: Math.PI },
    { x: 26, z: 0, ry: -Math.PI / 2 },
    { x: -26, z: 0, ry: Math.PI / 2 },
    { x: 18, z: 18, ry: -Math.PI / 4 },
    { x: -18, z: -18, ry: (3 * Math.PI) / 4 },
    { x: -18, z: 18, ry: Math.PI / 4 },
    { x: 18, z: -18, ry: -(3 * Math.PI) / 4 },
  ];

  onCreate(options?: { map?: string }): void {
    this.setState(new ArenaState());
    if (options?.map === 'wersch') {
      try { this.karte = ladeKarte('wersch'); } catch (e) { console.warn('[arena] Karte wersch nicht ladbar, ohne Bots:', e); }
    }
    if (this.karte) {
      for (let i = 0; i < PERK_ZAHL; i++) this.perkSetzen();
      this.clock.setInterval(() => this.tick(0.1), 100);
      this.state.phase = 'runde'; this.state.zeit = RUNDE_S; this.state.ziel = RUNDE_ZIEL;
      this.clock.setInterval(() => this.sekunde(), 1000);
      // ab und zu geht ein „Spieler“ und ein anderer kommt (wirkt lebendiger)
      this.clock.setInterval(() => this.botTausch(), 60_000);
    }

    // Position/Blickrichtung eines Spielers uebernehmen.
    this.onMessage('move', (client, data: Partial<Player>) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.dead) return;
      if (typeof data.x === 'number') p.x = data.x;
      if (typeof data.y === 'number') p.y = data.y;
      if (typeof data.z === 'number') p.z = data.z;
      if (typeof data.ry === 'number') p.ry = data.ry;
      p.moving = !!data.moving;
      const d = data as any;
      if (typeof d.anim === 'string' && ANIMS.has(d.anim)) p.anim = d.anim;
      if (typeof d.lean === 'number' && Number.isFinite(d.lean)) p.lean = Math.max(-1, Math.min(1, d.lean));
      if (typeof d.sh === 'boolean') p.sh = d.sh;
      if (typeof d.she === 'number' && Number.isFinite(d.she)) p.she = Math.max(0, Math.min(1, d.she));
      if (typeof d.mg === 'boolean') p.mg = d.mg;
      if (typeof d.pt === 'number' && Number.isFinite(d.pt)) p.pt = Math.max(-1.6, Math.min(1.6, d.pt));
      if (typeof d.fuss === 'boolean') p.fuss = d.fuss;
      if (typeof d.gang === 'string' && (d.gang === '' || GAENGE.has(d.gang))) p.gang = d.gang;
      if (typeof d.gs === 'number' && Number.isFinite(d.gs)) p.gs = Math.max(0, Math.min(12, d.gs));
      if (typeof d.wf === 'string' && /^[a-z0-9_]{0,40}$/.test(d.wf)) p.wf = d.wf;
    });

    // Bargeld melden (beim Beitritt und nach Änderungen): daraus wird die Beute beim Abschuss berechnet.
    this.onMessage('kasse', (client, d: any) => {
      const p = this.state.players.get(client.sessionId);
      if (p) p.kasse = Math.max(0, Math.min(1e7, Math.round(num(d?.kasse))));
    });

    // Doping aufsammeln: nur, wer lebt und wirklich daneben steht.
    this.onMessage('nimm', (client, d: any) => this.perkNehmen(client.sessionId, String(d?.id ?? '')));

    // Getroffener will weiterspielen: frühestens nach blickMs. Wer sich nicht meldet, schaut bis zum Rundenende zu.
    this.onMessage('weiter', (client) => {
      const p = this.state.players.get(client.sessionId);
      if (p && p.dead && this.state.phase === 'runde' && Date.now() - p.totSeit >= this.blickMs) this.respawn(client.sessionId);
    });
    // Geldbeutel einsammeln
    this.onMessage('geld', (client, d: any) => this.geldNehmen(client.sessionId, String(d?.id ?? '')));

    // Eingestecktes Extra einsetzen: Platz 0, 1 oder 2.
    this.onMessage('nutze', (client, d: any) => this.perkNutzen(client.sessionId, Math.trunc(num(d?.platz))));

    // Besen-Ereignisse (Energieball, Treffer, Schild, Manöver) an die anderen weiterreichen, nur bekannte Felder.
    // Schaden zählt weiter nur über 'hit'.
    this.onMessage('fx', (client, d: any) => {
      if (!this.state.players.has(client.sessionId) || !d || typeof d.type !== 'string') return;
      const now = Date.now(), b = this.fxBucket.get(client.sessionId) || { n: 16, t: now };
      b.n = Math.min(16, b.n + ((now - b.t) / 1000) * 12); b.t = now;
      if (b.n < 1) return;
      b.n -= 1; this.fxBucket.set(client.sessionId, b);
      let out: Record<string, unknown> | null = null;
      if (d.type === 'spit') {
        const pos = vec(d.pos), dir = vec(d.dir);
        if (pos && dir) out = { type: 'spit', id: Math.trunc(num(d.id)), pos, dir };
      } else if (d.type === 'gl' || d.type === 'gw') {   // Granate, aus dem Granatwerfer oder von Hand: zum Mitansehen (Schaden kommt über 'hit')
        const pos = vec(d.pos), dir = vec(d.dir);
        if (pos && dir) out = { type: d.type, pos, dir };
      } else if (d.type === 'ram') {                                    // gerammt mit Besen oder Hoverbike (boost.js): nur, wer wirklich daneben ist
        const dir = vec(d.dir), target = String(d.target ?? '').slice(0, 32), ich = this.state.players.get(client.sessionId), er = this.state.players.get(target);
        const k = client.sessionId + '>' + target;
        if (dir && ich && er && target !== client.sessionId && Math.hypot(ich.x - er.x, ich.y - er.y, ich.z - er.z) < 25 && now - (this.rammT.get(k) || 0) > 1200) {
          this.rammT.set(k, now);
          out = { type: 'ram', target, art: d.art === 'td' ? 'td' : 'sh', dir };
        }
      } else if (d.type === 'hit' || d.type === 'shieldHit') {
        const point = vec(d.point), target = String(d.target ?? '').slice(0, 32);
        if (point && this.state.players.has(target)) {
          out = { type: d.type, target, point, ball: Math.trunc(num(d.ball)) };
          if (typeof d.dmg === 'number' && Number.isFinite(d.dmg)) out.dmg = Math.max(0, Math.min(1, d.dmg));
          if (d.w === 'mg' || d.w === 'ball') out.w = d.w;
        }
      }
      if (out) this.broadcast('fx', { ...out, from: client.sessionId }, { except: client });
    });

    // Schuss an alle ANDEREN weiterreichen (fuer Muendungsfeuer/Sound).
    this.onMessage('shoot', (client, data: ShootMsg) => {
      this.broadcast('shot', { id: client.sessionId, ...data }, { except: client });
    });

    // Treffer-Meldung: Ziel Schaden zufuegen, ggf. Kill werten + Respawn planen.
    this.onMessage('hit', (client, data: HitMsg) => {
      if (data.target === client.sessionId) return;
      this.schaden(String(data.target ?? ''), client.sessionId, num(data.damage ?? this.defaultDamage));
    });
  }

  onJoin(client: Client, options?: { name?: string; char?: string; kasse?: number; vorrat?: string }): void {
    const p = new Player();
    p.char = options?.char === 'hexe' ? 'hexe' : 'soldat';
    p.name = options?.name?.slice(0, 16) || `Spieler-${this.clients.length}`;
    p.kasse = Math.max(0, Math.min(1e7, Math.round(num(options?.kasse))));
    // eingesteckte Extras vom letzten Mal mitbringen
    p.vorrat = String(options?.vorrat ?? '').slice(0, 80).split(',').filter((v) => (PERK_ARTEN as readonly string[]).includes(v)).slice(0, VORRAT_MAX).join(',');
    // Freie Spawn-Seite waehlen: erster Spieler Seite 0, zweiter Seite 1.
    p.spawnIndex = this.state.players.size % this.spawns.length;
    this.placeAtSpawn(p);
    this.state.players.set(client.sessionId, p);
    console.log(`[+] ${p.name} (${client.sessionId}) beigetreten. Spieler: ${this.state.players.size}`);
    this.botsAnpassen();
  }

  onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
    this.fxBucket.delete(client.sessionId);
    console.log(`[-] ${client.sessionId} verlassen. Spieler: ${this.state.players.size}`);
    this.botsAnpassen();
  }

  // ---------------------------------------------------------------- Schaden, Abschuss, Beute

  /** Einmal pro Sekunde: Rundenzeit, am Ende Pause, danach neue Runde. */
  private sekunde(): void {
    this.state.zeit = Math.max(0, this.state.zeit - 1);
    if (this.state.zeit > 0) return;
    if (this.state.phase === 'runde') this.rundeEnde(); else this.neueRunde();
  }

  private rundeEnde(): void {
    this.state.phase = 'ende'; this.state.zeit = PAUSE_S;
    this.state.players.forEach((p) => { p.moving = false; });
  }

  /** Punkte auf null, alle leben und stehen an neuen Startplätzen. Bargeld und eingesteckte Extras bleiben. */
  private neueRunde(): void {
    this.state.players.forEach((p, id) => { p.kills = 0; p.perk = ''; p.perkT = 0; p.tode++; this.respawn(id); });
    this.state.phase = 'runde'; this.state.zeit = RUNDE_S;
  }

  /** Schaden an einem Spieler oder Bot. Schild hält alles ab, Doping „unverwundbar“ auch, „panzer“ halbiert. */
  private schaden(zielId: string, von: string, dmg: number): void {
    const ziel = this.state.players.get(zielId), schuetze = this.state.players.get(von);
    if (!ziel || !schuetze || ziel.dead || !(dmg > 0) || this.state.phase === 'ende') return;
    if (ziel.sh || ziel.perk === 'unverwundbar') return;
    if (ziel.perk === 'panzer') dmg *= 0.5;
    ziel.hp = Math.max(0, ziel.hp - Math.min(200, dmg));
    if (ziel.hp > 0) return;
    ziel.dead = true;
    ziel.perk = ''; ziel.perkT = 0;
    ziel.moving = false;
    schuetze.kills += 1;
    const beute = Math.floor(ziel.kasse / 2);           // halbes Bargeld: in Wersch liegt es am Boden, wer es einsammelt, hat es
    ziel.kasse -= beute;
    const liegt = !!this.karte;
    if (!liegt) schuetze.kasse += beute; else if (beute > 0) this.geldLegen(ziel, beute);
    this.broadcast('killed', { victim: zielId, killer: von, beute, liegt, killerName: schuetze.name, victimName: ziel.name });
    const tod = ++ziel.tode;
    ziel.totSeit = Date.now();
    if (!this.karte || this.bots.has(zielId)) this.clock.setTimeout(() => { if (ziel.tode === tod) this.respawn(zielId); }, this.respawnDelayMs);
    if (this.state.phase === 'runde' && schuetze.kills >= RUNDE_ZIEL) this.rundeEnde();
  }

  private geldLegen(p: Player, wert: number): void {
    const g = new Beutel();
    g.x = Math.round(p.x * 100) / 100; g.z = Math.round(p.z * 100) / 100; g.y = Math.round(this.karte!.boden(p.x, p.z) * 100) / 100; g.wert = wert;
    if (this.state.geld.size >= 40) { const alt = [...this.state.geld.keys()][0]; this.state.geld.delete(alt); }
    this.state.geld.set('g' + ++this.beutelNr, g);
  }

  /** Einsammeln: nur, wer lebt und danebensteht. */
  private geldNehmen(id: string, gid: string): void {
    const p = this.state.players.get(id), g = this.state.geld.get(gid);
    if (!p || !g || p.dead || Math.hypot(g.x - p.x, g.z - p.z) > 3.2 || Math.abs(p.y - AUGE - g.y) > 4) return;
    this.state.geld.delete(gid);
    p.kasse += g.wert;
    if (!this.bots.has(id)) this.clients.find((c) => c.sessionId === id)?.send('geld', { wert: g.wert });
  }

  /** Setzt Leben zurueck und platziert den Spieler an einem frischen Spawn. */
  private respawn(id: string): void {
    const p = this.state.players.get(id);
    if (!p) return;
    p.hp = 100;
    p.dead = false;
    this.placeAtSpawn(p);
    const h = this.bots.get(id);
    if (h) { h.ziel = null; h.feind = ''; h.salve = 0; }
  }

  /** Startplatz: auf Wersch der Platz am weitesten weg von allen anderen, sonst der feste Platz am Rand. */
  private placeAtSpawn(p: Player): void {
    if (this.karte && this.karte.spawns.length) {
      let best = this.karte.spawns[0], bestD = -1;
      for (const s of this.karte.spawns) {
        let dMin = 1e9;
        this.state.players.forEach((o) => { if (o !== p && !o.dead) dMin = Math.min(dMin, Math.hypot(o.x - s.x, o.z - s.z)); });
        const d = dMin + Math.random() * 40;
        if (d > bestD) { bestD = d; best = s; }
      }
      p.x = best.x; p.z = best.z; p.y = this.karte.boden(best.x, best.z) + AUGE;
      p.ry = Math.atan2(best.x, best.z);                 // zur Mitte schauen
      return;
    }
    const s = this.spawns[p.spawnIndex] ?? this.spawns[0];
    p.x = s.x;
    p.z = s.z;
    p.y = 1.6;
    p.ry = s.ry;
  }

  // ---------------------------------------------------------------- Bots

  private menschen(): number {
    let n = 0;
    this.state.players.forEach((_p, id) => { if (!this.bots.has(id)) n++; });
    return n;
  }

  /** So viele Bots, dass zusammen BOT_ZIEL da sind. Ohne Menschen gehen alle Bots. Kommen tun sie mit kleiner Pause. */
  private botsAnpassen(): void {
    if (!this.karte) return;
    const soll = this.menschen() > 0 ? Math.max(0, BOT_ZIEL - this.menschen()) : 0;
    let ist = this.bots.size + this.botWarte;
    while (ist < soll) {
      ist++; this.botWarte++;
      this.clock.setTimeout(() => {
        this.botWarte--;
        if (this.menschen() > 0 && this.bots.size < Math.max(0, BOT_ZIEL - this.menschen())) this.botDazu();
      }, zufall(1500, 9000));
    }
    while (this.bots.size > soll) {
      // lieber einen, der gerade tot ist
      const weg = [...this.bots.keys()].find((id) => this.state.players.get(id)?.dead) || [...this.bots.keys()][0];
      this.botWeg(weg);
    }
  }

  private botDazu(): void {
    if (!this.karte) return;
    const belegt = new Set<string>();
    this.state.players.forEach((p) => belegt.add(p.name));
    const frei = BOT_NAMEN.filter((n) => !belegt.has(n));
    const p = new Player();
    p.name = frei[Math.floor(Math.random() * frei.length)] || `Spieler-${Math.floor(zufall(10, 99))}`;
    p.char = 'soldat'; p.fuss = true; p.anim = 'Ride'; p.gang = 'stehen';
    p.wf = BOT_WAFFEN[Math.floor(Math.random() * BOT_WAFFEN.length)];
    p.kasse = Math.round(zufall(80, 650));
    this.placeAtSpawn(p);
    const id = sitzungsId();
    this.bots.set(id, { ziel: null, feind: '', sichtT: 0, gesehen: 0, cd: 0, salve: 0,
      genau: zufall(0.6, 1.05), seite: Math.random() < 0.5 ? -1 : 1, seitT: 0, festT: 0 });
    this.state.players.set(id, p);
  }

  private botWeg(id: string): void {
    this.bots.delete(id);
    this.state.players.delete(id);
  }

  /** Einmal pro Minute: mit etwas Glück verlässt ein Bot das Spiel, ein anderer kommt später nach. */
  private botTausch(): void {
    if (!this.bots.size || Math.random() > 0.35) return;
    const ids = [...this.bots.keys()];
    this.botWeg(ids[Math.floor(Math.random() * ids.length)]);
    this.botsAnpassen();
  }

  /** Sieht a (Augen) den Punkt b? Gelände, Stämme, Häuser und Rauch versperren die Sicht. */
  private sicht(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    if (!this.karte) return false;
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
    if (L < 0.5) return true;
    const now = Date.now();
    for (const r of this.rauch) {
      if (r.bis < now) continue;
      const t = Math.max(0, Math.min(1, ((r.x - ax) * dx + (r.y - ay) * dy + (r.z - az) * dz) / (L * L)));
      if (Math.hypot(ax + dx * t - r.x, ay + dy * t - r.y, az + dz * t - r.z) < RAUCH_R) return false;
    }
    return this.karte.deckung({ x: ax, y: ay, z: az }, { x: dx / L, y: dy / L, z: dz / L }, L - 0.6) >= L - 0.6;
  }

  private tick(dt: number): void {
    const now = Date.now();
    this.rauch = this.rauch.filter((r) => r.bis > now);
    this.state.players.forEach((p) => {                // Doping läuft ab
      if (p.perkT > 0) { p.perkT = Math.max(0, Math.round((p.perkT - dt) * 10) / 10); if (p.perkT <= 0) p.perk = ''; }
    });
    for (const [id, h] of this.bots) {
      if (this.state.phase === 'ende') { const p = this.state.players.get(id); if (p) { p.moving = false; p.gang = 'stehen'; p.gs = 0; } continue; }
      const p = this.state.players.get(id);
      if (p && !p.dead) this.botDenken(id, p, h, dt);
      else if (p) { p.moving = false; p.gs = 0; }
    }
  }

  private botDenken(id: string, p: Player, h: BotHirn, dt: number): void {
    const K = this.karte!;
    // Feind suchen (alle 0,3 s): nächster sichtbarer, Menschen etwas lieber, Getarnte nur von nah
    h.sichtT -= dt;
    if (h.sichtT <= 0) {
      h.sichtT = 0.3;
      let best = '', bestW = Infinity;
      this.state.players.forEach((o, oid) => {
        if (oid === id || o.dead) return;
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d > (o.perk === 'tarn' ? 12 : 85)) return;
        const w = d * (this.bots.has(oid) ? 1.3 : 1);
        if (w < bestW && this.sicht(p.x, p.y, p.z, o.x, o.y - 0.4, o.z)) { bestW = w; best = oid; }
      });
      if (best !== h.feind) { h.feind = best; h.gesehen = 0; }
    }
    const f = h.feind ? this.state.players.get(h.feind) : undefined;

    let mx = 0, mz = 0, tempo = 0;
    if (f && !f.dead) {
      const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || 1;
      h.ziel = { x: f.x, z: f.z };                       // dort zuletzt gesehen
      p.ry = Math.atan2(-dx, -dz);
      p.pt = Math.round(Math.atan2(f.y - 0.4 - p.y, d) * 100) / 100;
      if (h.gesehen > 0.5 && p.vorrat && !p.perk && Math.random() < dt * 0.4) this.perkNutzen(id, 0);   // ab und zu ein Extra einsetzen
      h.gesehen += dt;
      h.seitT -= dt;
      if (h.seitT <= 0) { h.seitT = zufall(0.8, 2.2); h.seite = Math.random() < 0.5 ? -1 : 1; }
      const ux = dx / d, uz = dz / d;
      if (d > 30) { mx = ux; mz = uz; tempo = 4.6; }
      else if (d < 10) { mx = -uz * h.seite - ux * 0.4; mz = ux * h.seite - uz * 0.4; tempo = 2.6; }
      else { mx = -uz * h.seite; mz = ux * h.seite; tempo = 2.2; }
      // schießen: erst nach Reaktionszeit, dann Salven
      h.cd -= dt;
      if (h.gesehen > 0.7 && h.cd <= 0) {
        if (h.salve <= 0) h.salve = Math.floor(zufall(3, 7));
        h.salve--;
        h.cd = h.salve > 0 ? zufall(0.11, 0.2) : zufall(0.7, 1.4);
        // Deckung: steht inzwischen ein Baum, Haus oder Hügel dazwischen, schießt er nicht und muss neu hinsehen
        if (this.sicht(p.x, p.y, p.z, f.x, f.y - 0.4, f.z)) this.botSchuss(id, p, h, f, h.feind, d);
        else { h.gesehen = 0; h.salve = 0; h.sichtT = 0; }
      }
    } else {
      if (f && f.dead) h.feind = '';
      h.gesehen = 0; h.salve = 0; p.pt = 0;
      if (!h.ziel || Math.hypot(h.ziel.x - p.x, h.ziel.z - p.z) < 3 || (h.festT += dt) > 25) {
        h.festT = 0;
        const g = K.grenze * 0.8;
        if (Math.random() < 0.5 && K.spawns.length) {
          const s = K.spawns[Math.floor(Math.random() * K.spawns.length)];
          h.ziel = { x: s.x + zufall(-25, 25), z: s.z + zufall(-25, 25) };
        } else h.ziel = { x: zufall(-g, g), z: zufall(-g, g) };
        if (Math.random() < 0.4) {                         // ab und zu zum nächsten Doping laufen
          let bx = 0, bz = 0, pd = 120;
          this.state.perks.forEach((k) => { const d = Math.hypot(k.x - p.x, k.z - p.z); if (d < pd) { pd = d; bx = k.x; bz = k.z; } });
          if (pd < 120) h.ziel = { x: bx, z: bz };
        }
      }
      const dx = h.ziel.x - p.x, dz = h.ziel.z - p.z, d = Math.hypot(dx, dz) || 1;
      mx = dx / d; mz = dz / d; tempo = 3.4;
      const soll = Math.atan2(-mx, -mz);
      let dw = soll - p.ry;
      while (dw > Math.PI) dw -= 2 * Math.PI;
      while (dw < -Math.PI) dw += 2 * Math.PI;
      p.ry += dw * Math.min(1, dt * 5);
    }

    // laufen: Hindernis in Kniehöhe voraus → ausweichen; zu steil → anderes Ziel
    if (tempo > 0) {
      const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
      const frei = (ax: number, az: number) => {
        const b0 = K.boden(p.x, p.z), nx = p.x + ax * 1.2, nz = p.z + az * 1.2;
        if (Math.abs(nx) > K.grenze - 5 || Math.abs(nz) > K.grenze - 5) return false;
        if (K.boden(nx, nz) - b0 > 0.9) return false;
        return K.deckung({ x: p.x, y: b0 + 0.8, z: p.z }, { x: ax, y: 0, z: az }, 1.2) >= 1.2;
      };
      let ok = frei(mx, mz);
      if (!ok) for (const w of [0.9, -0.9, 1.6, -1.6]) {
        const c = Math.cos(w), s = Math.sin(w), ax = mx * c - mz * s, az = mx * s + mz * c;
        if (frei(ax, az)) { mx = ax; mz = az; ok = true; break; }
      }
      if (ok) {
        p.x += mx * tempo * dt; p.z += mz * tempo * dt;
        p.moving = true; p.gang = tempo > 4 ? 'rennen' : 'gehen'; p.gs = tempo;
      } else { h.ziel = null; p.moving = false; p.gang = 'stehen'; p.gs = 0; }
    } else { p.moving = false; p.gang = 'stehen'; p.gs = 0; }
    p.y = K.boden(p.x, p.z) + AUGE;

    // Geld und Doping im Vorbeigehen
    const beutel: string[] = [];
    this.state.geld.forEach((g, gid) => { if (Math.hypot(g.x - p.x, g.z - p.z) < 3.2) beutel.push(gid); });
    for (const gid of beutel) this.geldNehmen(id, gid);
    const nah: string[] = [];
    this.state.perks.forEach((k, kid) => { if (Math.hypot(k.x - p.x, k.z - p.z) < 2.2) nah.push(kid); });
    for (const kid of nah) this.perkNehmen(id, kid);
  }

  /** Ein Schuss eines Bots: Mündungsfeuer für alle, Treffer nach Abstand, Bewegung und Tarnung. */
  private botSchuss(id: string, p: Player, h: BotHirn, f: Player, fid: string, d: number): void {
    const ex = f.x - p.x, ey = f.y - 0.4 - p.y, ez = f.z - p.z, L = Math.hypot(ex, ey, ez) || 1;
    const streu = 0.04;
    this.broadcast('shot', { id, x: p.x, y: p.y - 0.15, z: p.z,
      dx: ex / L + zufall(-streu, streu), dy: ey / L + zufall(-streu, streu), dz: ez / L + zufall(-streu, streu) });
    let chance = h.genau * Math.max(0.08, Math.min(0.5, 0.55 - d / 160));
    if (f.moving) chance *= 0.75;
    if (f.perk === 'tarn') chance *= 0.5;
    if (Math.random() < chance) this.schaden(fid, id, Math.round(zufall(8, 13)));
  }

  // ---------------------------------------------------------------- Doping

  private perkSetzen(): void {
    if (!this.karte) return;
    const K = this.karte, g = K.grenze * 0.75;
    for (let v = 0; v < 30; v++) {
      const x = zufall(-g, g), z = zufall(-g, g), b = K.boden(x, z);
      if (Math.abs(K.boden(x + 2, z) - b) > 0.8 || Math.abs(K.boden(x, z + 2) - b) > 0.8) continue;   // nicht am Steilhang
      if (K.deckung({ x: x - 0.8, y: b + 0.5, z }, { x: 1, y: 0, z: 0 }, 1.6) < 1.6) continue;          // nicht im Stamm/Haus
      const k = new Perk();
      k.art = PERK_ARTEN[Math.floor(Math.random() * PERK_ARTEN.length)];
      k.x = Math.round(x * 10) / 10; k.z = Math.round(z * 10) / 10; k.y = Math.round((b + 0.9) * 100) / 100;
      this.state.perks.set('k' + ++this.perkNr, k);
      return;
    }
  }

  private perkNehmen(spieler: string, kid: string): void {
    const p = this.state.players.get(spieler), k = this.state.perks.get(kid);
    if (!p || !k || p.dead) return;
    const v = p.vorrat ? p.vorrat.split(',') : [];
    if (v.length >= VORRAT_MAX) return;                    // Taschen voll: liegen lassen
    if (Math.hypot(k.x - p.x, k.z - p.z) > 3.2 || Math.abs((p.y - AUGE) - (k.y - 0.9)) > 4) return;
    this.state.perks.delete(kid);
    v.push(k.art); p.vorrat = v.join(',');
    this.broadcast('perk', { wer: spieler, art: k.art, was: 'eingesteckt' });
    this.clock.setTimeout(() => this.perkSetzen(), zufall(15000, 30000));
  }

  /** Eingestecktes Extra einsetzen: Rauch geht am eigenen Platz auf, der Rest wirkt auf einen selbst. */
  private perkNutzen(spieler: string, platz: number): void {
    const p = this.state.players.get(spieler);
    if (!p || p.dead || this.state.phase === 'ende') return;
    const v = p.vorrat ? p.vorrat.split(',') : [], art = v[platz];
    if (!art) return;
    v.splice(platz, 1); p.vorrat = v.join(',');
    if (art === 'rauch') {
      const r = { x: p.x, y: p.y - AUGE + 1.9, z: p.z, bis: Date.now() + RAUCH_DAUER * 1000 };
      this.rauch.push(r);
      this.broadcast('rauch', { x: r.x, y: r.y, z: r.z, t: RAUCH_DAUER, r: RAUCH_R });
    } else { p.perk = art; p.perkT = PERK_DAUER[art] || 10; }
    this.broadcast('perk', { wer: spieler, art, was: 'eingesetzt' });
  }
}
