import * as THREE from 'three';
import { pointInPoly, closestOnPoly } from './poly2d.js';

/**
 * Karte & Navi
 *  - Vollbild-Karte (Luftbild, wenn die Karte eines liefert; sonst Grundrisse), Zoom per Mausrad,
 *    Verschieben per Ziehen, Klick = Ziel setzen, Rechtsklick = Ziel löschen
 *  - Route per A* auf einem Raster über die Spielfläche: um Häuser/Hindernisse herum, Straßen bevorzugt
 *  - Führung im Spiel: leuchtende Pfeillinie am Boden, Hinweis oben („In 40 m rechts abbiegen“),
 *    Route auf dem Radar, optional Navi-Stimme (Web Speech, deutsch)
 *  - Erkundungsflug im Team: Liste der Mitflieger rechts in der Karte. Gewählter Mitflieger = Ziel, das mitwandert:
 *    Luftroute geradeaus über die Dächer (Höhe aus ceilingAt), Leuchtband in der Luft knapp unter der Flughöhe,
 *    Hinweis oben mit Abstand und Höhe. Der Autopilot (autopilot.js, main.js) fliegt diese Route.
 * Koordinaten: Welt x = Osten, Welt z = Süden (Norden = −z, also oben auf der Karte).
 */
const _cp = { x: 0, z: 0, d2: 0 };
const PLAYER_R = 0.45;            // Platzbedarf beim Rastern der Hindernisse
const ROAD_COST = 0.5, OFF_COST = 1.4;      // abseits der Wege fast 3× teurer → Route folgt Straßen und Fußwegen
const ARRIVE = 4, OFFROUTE = 7;   // m
// Luftroute zum Mitflieger: Abtastung, Abstand über Dächern und Bäumen, Vorlauf zum rechtzeitigen Steigen, höchste Steigung
const AIR_STEP = 4, AIR_CLEAR = 6, AIR_WIN = 16, AIR_SLOPE = 0.7;
const AIR_RIBBON_DROP = 2.2, AIR_RIBBON_W = 0.8;   // Leuchtband so weit unter der Augenhöhe, halbe Breite
const FRIEND_NEAR = 15;           // m: angekommen
const FRIEND_PICK_PX = 16;        // Klick so nah am Punkt eines Mitfliegers wählt ihn
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class NavMap {
  /**
   * @param {object} o
   * @param {THREE.Scene} o.scene
   * @param {object[]} o.obstacles      Hindernisliste des Spiels (wird bei Bedarf gerastert)
   * @param {() => {x:number, z:number}} o.getBounds   halbe Kantenlängen der (rechteckigen) Spielfläche, Ost-West und Nord-Süd
   * @param {(x:number,z:number)=>number} o.groundAt
   * @param {() => object[]} o.getEnemies
   * @param {(t:string)=>void} o.banner
   * @param {() => (object[]|null)} [o.getFriends]   Mitflieger [{id, name, x, y, z, ry}] (y = Augenhöhe); null = kein Erkundungsflug
   * @param {(x:number,z:number)=>number} [o.ceilingAt]  höchster Punkt (Gelände, Dach, Baum) um x/z
   * @param {() => boolean} [o.isAutopilot]
   * @param {boolean} [o.touch]       Handy: keine Tastenhinweise
   */
  constructor(o) {
    Object.assign(this, o);
    this.isOpen = false;
    this.layers = []; this.roads = [];
    this.grid = null; this.gridDirty = true;
    this.marker = null; this.route = null; this.rerouteT = 0;
    this.friend = null; this.air = null; this.airT = 0;     // Mitflieger als Ziel, Luftroute dorthin
    this._lastPos3 = { x: 0, y: 0, z: 0 }; this._friendDots = []; this._panelSig = ''; this._panelT = 0;
    this.voice = localStorage.getItem('rod.navVoice') !== '0';
    this.view = { x: 0, z: 0, s: 2 };      // Kartenmitte (Welt) und Maßstab (Pixel pro Meter, CSS)
    this._buildDom();
    this._buildRibbon();
  }

  // ------------------------------------------------------------------ Karte wechseln
  reset() {
    this.layers = []; this.roads = [];
    this.gridDirty = true;
    this.clearFriend(true);
    this.clearMarker(true);
  }
  setLevel({ layers = [], roads = [], kreisel = [] } = {}) {
    this.layers = layers.filter(l => l && l.image);
    this.roads = roads || [];
    this.kreisel = kreisel || [];
    this.gridDirty = true;
  }

  // ------------------------------------------------------------------ Raster + A*
  _rect() {
    const B = this.getBounds();
    const minX = B.minX ?? -B.x, maxX = B.maxX ?? B.x;
    const minZ = B.minZ ?? -B.z, maxZ = B.maxZ ?? B.z;
    return { minX, maxX, minZ, maxZ, w: Math.max(1, maxX - minX), h: Math.max(1, maxZ - minZ), x: B.x, z: B.z };
  }
  _ensureGrid() {
    const R = this._rect();
    const old = this.grid;
    if (old && !this.gridDirty && old.minX === R.minX && old.maxX === R.maxX && old.minZ === R.minZ && old.maxZ === R.maxZ && old.nObs === this.obstacles.length) return old;
    const c = Math.max(R.w, R.h) > 240 ? 2 : 1, nx = Math.ceil(R.w / c), nz = Math.ceil(R.h / c);
    const blocked = new Uint8Array(nx * nz), cost = new Float32Array(nx * nz).fill(this.roads.length ? OFF_COST : 1);
    const cxw = (i) => R.minX + (i + 0.5) * c, czw = (j) => R.minZ + (j + 0.5) * c;     // Zellmitte in Weltkoordinaten
    const ix = (v) => Math.max(0, Math.min(nx - 1, Math.floor((v - R.minX) / c)));
    const iz = (v) => Math.max(0, Math.min(nz - 1, Math.floor((v - R.minZ) / c)));
    for (const o of this.obstacles) {
      if ((o.top ?? 9) < 0.5) continue;                          // flache Dinge (Bordsteine) blockieren nicht
      const i0 = ix(o.minX - PLAYER_R), i1 = ix(o.maxX + PLAYER_R), j0 = iz(o.minZ - PLAYER_R), j1 = iz(o.maxZ + PLAYER_R);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * nx + i; if (blocked[k]) continue;
        const x = cxw(i), z = czw(j);
        if (o.poly) { if (pointInPoly(x, z, o.poly) || closestOnPoly(x, z, o.poly, _cp).d2 < PLAYER_R * PLAYER_R) blocked[k] = 1; }
        else if (x > o.minX - PLAYER_R && x < o.maxX + PLAYER_R && z > o.minZ - PLAYER_R && z < o.maxZ + PLAYER_R) blocked[k] = 1;
      }
    }
    for (const r of this.roads) {                                 // Straßen bevorzugen (Navi folgt den Wegen)
      const p = r.pts, w = (r.width || 4) / 2 + (r.main ? 1.2 : 0.6);
      for (let s = 0; s + 3 < p.length; s += 2) {
        const ax = p[s], az = p[s + 1], bx = p[s + 2], bz = p[s + 3], len = Math.hypot(bx - ax, bz - az);
        for (let t = 0; t <= len; t += c * 0.5) {
          const x = ax + (bx - ax) * t / Math.max(len, 1e-6), z = az + (bz - az) * t / Math.max(len, 1e-6);
          const i0 = ix(x - w), i1 = ix(x + w), j0 = iz(z - w), j1 = iz(z + w);
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            if (Math.hypot(cxw(i) - x, czw(j) - z) <= w) cost[j * nx + i] = ROAD_COST;
          }
        }
      }
    }
    this.grid = { minX: R.minX, maxX: R.maxX, minZ: R.minZ, maxZ: R.maxZ, c, nx, nz, blocked, cost, nObs: this.obstacles.length };
    this.gridDirty = false;
    return this.grid;
  }
  _nearestFree(G, k) {
    if (!G.blocked[k]) return k;
    const nx = G.nx, nz = G.nz, i0 = k % nx, j0 = (k / nx) | 0;
    for (let r = 1; r < 40; r++) {
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= nz || (Math.abs(i - i0) !== r && Math.abs(j - j0) !== r)) continue;
        if (!G.blocked[j * nx + i]) return j * nx + i;
      }
    }
    return k;
  }
  /** A* (8 Nachbarn, keine Ecken schneiden) → geglättete Wegpunkte [{x,z}] oder null. */
  findPath(sx, sz, gx, gz) {
    const G = this._ensureGrid(), { nx, nz, c, minX, minZ, blocked, cost } = G;
    const cell = (x, z) => Math.max(0, Math.min(nz - 1, Math.floor((z - minZ) / c))) * nx + Math.max(0, Math.min(nx - 1, Math.floor((x - minX) / c)));
    const s = this._nearestFree(G, cell(sx, sz)), g = this._nearestFree(G, cell(gx, gz));
    const N = nx * nz, gs = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    // Weite Wege zielstrebiger suchen: höchstens ein paar Meter Umweg, dafür ein Bruchteil der Rechenzeit (große Karte)
    const gi = g % nx, gj = (g / nx) | 0, minC = Math.min(ROAD_COST, OFF_COST) * (Math.hypot(gx - sx, gz - sz) > 600 ? 1.3 : 1);
    const h = (k) => { const dx = Math.abs(k % nx - gi), dy = Math.abs(((k / nx) | 0) - gj); return (Math.max(dx, dy) + 0.4142 * Math.min(dx, dy)) * c * minC; };
    const hf = [], hk = [];                      // Binär-Heap in zwei Zahlenlisten: Kosten und Zelle (große Karte: über eine Million Zellen)
    const push = (f, k) => {
      let i = hf.length; hf.push(f); hk.push(k);
      while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hk[i] = hk[p]; i = p; }
      hf[i] = f; hk[i] = k;
    };
    const pop = () => {                          // kleinste Zelle
      const top = hk[0], f = hf.pop(), k = hk.pop(), n = hf.length;
      if (n) {
        let i = 0;
        for (;;) {
          let m = 2 * i + 1; if (m >= n) break;
          if (m + 1 < n && hf[m + 1] < hf[m]) m++;
          if (hf[m] >= f) break;
          hf[i] = hf[m]; hk[i] = hk[m]; i = m;
        }
        hf[i] = f; hk[i] = k;
      }
      return top;
    };
    gs[s] = 0; push(h(s), s);
    const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    let found = false;
    while (hf.length) {
      const k = pop();
      if (closed[k]) continue;
      if (k === g) { found = true; break; }
      closed[k] = 1;
      const i = k % nx, j = (k / nx) | 0;
      for (const [di, dj, dc] of D) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
        const nk = nj * nx + ni;
        if (blocked[nk] || closed[nk]) continue;
        if (di && dj && (blocked[j * nx + ni] || blocked[nj * nx + i])) continue;
        const ng = gs[k] + dc * c * (cost[k] + cost[nk]) * 0.5;
        if (ng < gs[nk]) { gs[nk] = ng; came[nk] = k; push(ng + h(nk), nk); }
      }
    }
    if (!found) return null;
    const cells = []; for (let k = g; k !== -1; k = came[k]) cells.push(k);
    cells.reverse();
    const pt = (k) => ({ x: minX + (k % nx + 0.5) * c, z: minZ + (((k / nx) | 0) + 0.5) * c, k });
    // Glätten: so weit wie möglich geradeaus – aber nur über Zellen, die nicht teurer sind als der
    // ursprüngliche Weg dazwischen (folgt der Weg der Straße, bleibt auch die Abkürzung auf der Straße)
    const los = (a, z2, lim) => {
      const len = Math.hypot(z2.x - a.x, z2.z - a.z), steps = Math.ceil(len / (c * 0.4));
      for (let t = 1; t < steps; t++) {
        const k = cell(a.x + (z2.x - a.x) * t / steps, a.z + (z2.z - a.z) * t / steps);
        if (blocked[k] || cost[k] > lim) return false;
      }
      return true;
    };
    const raw = cells.map(pt), out = [raw[0]];
    let i = 0;
    while (i < raw.length - 1) {
      const maxJ = Math.min(raw.length - 1, i + 60), runMax = [];
      let m = cost[raw[i].k];
      for (let j = i + 1; j <= maxJ; j++) { m = Math.max(m, cost[raw[j].k]); runMax[j] = m + 1e-3; }
      let j = maxJ;
      while (j > i + 1 && !los(raw[i], raw[j], runMax[j])) j--;
      out.push(raw[j]); i = j;
    }
    const path = out.map(p => ({ x: p.x, z: p.z }));
    path[0] = { x: sx, z: sz };
    if (!blocked[cell(gx, gz)]) path[path.length - 1] = { x: gx, z: gz };
    return path;
  }

  // ------------------------------------------------------------------ Ziel & Route
  setMarker(x, z, from) {
    const R = this._rect();
    this.clearFriend(true);                             // ein Ziel zur Zeit
    this.marker = { x: Math.max(R.minX + 1.5, Math.min(R.maxX - 1.5, x)), z: Math.max(R.minZ + 1.5, Math.min(R.maxZ - 1.5, z)) };
    this._route(from);
    if (this.route) this._say(`Route berechnet. ${this._fmt(this.route.len)} bis zum Ziel.`);
    else this.banner('KEIN WEG ZUM ZIEL GEFUNDEN');
  }
  clearMarker(silent) {
    this.marker = null; this.route = null;
    this.ribbon.visible = false; this.hud.style.display = 'none';
    if (!silent) this._say('Navigation beendet.');
  }
  _route(from) {
    if (!this.marker) return;
    const path = this.findPath(from.x, from.z, this.marker.x, this.marker.z);
    if (!path || path.length < 2) { this.route = null; this.ribbon.visible = false; return; }
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
    const turns = [];                                   // Abbiegepunkte (Richtungswechsel > 35°)
    for (let i = 1; i < path.length - 1; i++) {
      const ax = path[i].x - path[i - 1].x, az = path[i].z - path[i - 1].z, bx = path[i + 1].x - path[i].x, bz = path[i + 1].z - path[i].z;
      const ang = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
      if (Math.abs(ang) > 0.61) turns.push({ i, at: cum[i], dir: ang > 0 ? 'rechts' : 'links', sharp: Math.abs(ang) > 1.9, said: 0 });
    }
    this.route = { path, cum, len: cum[cum.length - 1], turns, prog: 0, seg: 0 };
    this._buildRibbonGeometry();
  }
  /** Alles löschen (Knopf „Ziel löschen“, Rechtsklick, Entf): Kartenziel und Mitflieger. */
  clearAll() {
    const had = !!(this.marker || this.friend);
    this.clearFriend(true); this.clearMarker(true);
    if (had) this._say('Navigation beendet.');
  }
  say(text) { this._say(text); }

  // ------------------------------------------------------------------ Mitflieger als Ziel (Erkundungsflug im Team)
  friends() { return this.getFriends ? this.getFriends() : null; }
  friendById(id) { return (this.friends() || []).find((f) => f.id === id) || null; }
  /** Weg zum Mitflieger zeigen. from: eigene Position (mit Höhe). */
  setFriend(id, from) {
    const f = this.friendById(id);
    if (!f) return false;
    this.clearMarker(true);
    this.friend = { id, name: f.name, arrived: false, dist: Infinity };
    this.airT = 0.4; this._airRoute(from, f);
    this._say(`Route zu ${f.name}.`);
    return true;
  }
  /** Mitflieger Nummer i (0 = erster in der Liste) wählen. */
  pickFriend(i, from) { const f = (this.friends() || [])[i]; return f ? this.setFriend(f.id, from) : false; }
  clearFriend(silent) {
    if (!this.friend) return;
    this.friend = null; this.air = null;
    this.ribbon.visible = false; this.hud.style.display = 'none';
    if (!silent) this._say('Navigation beendet.');
  }
  /**
   * Luftroute geradeaus zum Mitflieger: alle AIR_STEP m die Höhe von Gelände, Dächern und Bäumen, rechtzeitig darüber
   * steigen (Vorlauf AIR_WIN) und höchstens mit AIR_SLOPE steigen bzw. sinken. Anfang bei mir, Ende bei ihm.
   */
  _airRoute(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz);
    const n = Math.max(1, Math.ceil(L / AIR_STEP)), step = L / n;
    const top = new Float32Array(n + 1), ys = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const x = from.x + dx * i / n, z = from.z + dz * i / n;
      top[i] = this.ceilingAt ? this.ceilingAt(x, z) : this.groundAt(x, z);
    }
    const w = Math.max(1, Math.round(AIR_WIN / Math.max(step, 0.5)));
    for (let i = 0; i <= n; i++) {
      let m = -Infinity;
      for (let j = Math.max(0, i - w); j <= Math.min(n, i + w); j++) m = Math.max(m, top[j]);
      ys[i] = Math.max(from.y + (to.y - from.y) * i / n, m + AIR_CLEAR);
    }
    for (let i = n - 1; i >= 1; i--) ys[i] = Math.max(ys[i], ys[i + 1] - step * AIR_SLOPE);
    for (let i = 1; i < n; i++) ys[i] = Math.max(ys[i], ys[i - 1] - step * AIR_SLOPE);
    ys[0] = from.y; ys[n] = to.y;
    const path = [], cum = [];
    for (let i = 0; i <= n; i++) { path.push({ x: from.x + dx * i / n, y: ys[i], z: from.z + dz * i / n }); cum.push(step * i); }
    this.air = { path, cum, len: L, prog: 0, seg: 0, step: Math.max(step, 1e-3) };
    this._ribbon3(path.map((p, i) => ({ x: p.x, y: p.y - AIR_RIBBON_DROP, z: p.z, d: cum[i] })), AIR_RIBBON_W, 3.2);
    this.ribbonStep = this.air.step;
  }
  /** Punkt L m voraus auf der Luftroute (ab dem eigenen Fortschritt) in out (THREE.Vector3); null ohne Route. */
  airAhead(L, out) {
    const A = this.air;
    if (!A) return null;
    const P = A.path, d = Math.min(A.len, A.prog + L);
    let i = Math.max(0, Math.min(P.length - 2, A.seg));
    while (i < P.length - 2 && A.cum[i + 1] < d) i++;
    const t = clamp((d - A.cum[i]) / (A.cum[i + 1] - A.cum[i] || 1e-6), 0, 1);
    return out.set(P[i].x + (P[i + 1].x - P[i].x) * t, P[i].y + (P[i + 1].y - P[i].y) * t, P[i].z + (P[i + 1].z - P[i].z) * t);
  }
  _updateFriend(dt, pos, yaw) {
    const F = this.friend, f = this.friendById(F.id);
    if (!f) {
      this.banner(`${F.name.toUpperCase()} IST NICHT MEHR IM TEAM`);
      this._say(`${F.name} ist nicht mehr im Team.`);
      this.clearFriend(true);
      return;
    }
    F.name = f.name;
    const dist = Math.hypot(f.x - pos.x, f.y - pos.y, f.z - pos.z), auto = !!this.isAutopilot?.();
    F.dist = dist;
    if (dist < FRIEND_NEAR) {
      if (!F.arrived) {
        F.arrived = true;
        this.banner(`BEI ${f.name.toUpperCase()}`);
        this._say(auto ? `Du bist bei ${f.name}. Der Autopilot fliegt mit.` : `Du bist bei ${f.name}.`);
      }
      if (!auto) { this.clearFriend(true); return; }       // ohne Autopilot ist die Führung hier fertig
    } else if (dist > FRIEND_NEAR * 2.5) F.arrived = false;
    this.airT -= dt;
    if (this.airT <= 0 || !this.air) { this.airT = 0.4; this._airRoute(pos, f); }
    // Fortschritt (waagerecht): nächster Punkt auf der Route
    const A = this.air, P = A.path;
    let best = Infinity, bestSeg = 0, bestT = 0;
    for (let i = Math.max(0, A.seg - 3); i < Math.min(P.length - 1, A.seg + 12); i++) {
      const ax = P[i].x, az = P[i].z, sx = P[i + 1].x - ax, sz = P[i + 1].z - az, L2 = sx * sx + sz * sz || 1e-6;
      const t = clamp(((pos.x - ax) * sx + (pos.z - az) * sz) / L2, 0, 1);
      const d = Math.hypot(pos.x - (ax + sx * t), pos.z - (az + sz * t));
      if (d < best) { best = d; bestSeg = i; bestT = t; }
    }
    A.seg = bestSeg; A.prog = A.cum[bestSeg] + bestT * (A.cum[bestSeg + 1] - A.cum[bestSeg]);
    const q0 = Math.max(0, Math.floor(A.prog / A.step) - 1);
    this.ribbon.visible = dist > FRIEND_NEAR;
    this.ribbon.geometry.setDrawRange(q0 * 6, Math.max(0, this.ribbonQuads - q0) * 6);
    // Hinweis oben: Richtung zu einem Punkt voraus auf der Route, Abstand und Höhe
    const ap = this.airAhead(12, this._v3 || (this._v3 = new THREE.Vector3()));
    const dx = ap.x - pos.x, dz = ap.z - pos.z;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    this.hudArrow.style.transform = `rotate(${Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) - Math.PI / 2}rad)`;
    const dy = f.y - pos.y;
    this.hudText.textContent = auto ? `🤖 Autopilot · ${f.name}` : `🧭 Zu ${f.name}`;
    let sub = this._fmt(dist);
    if (dy > 6) sub += ` · ▲ ${Math.round(dy)} m höher`; else if (dy < -6) sub += ` · ▼ ${Math.round(-dy)} m tiefer`;
    if (auto && F.arrived) sub += ' · Begleitflug';
    if (!this.touch) sub += auto ? ' · P: aus' : ' · P: Autopilot';
    this.hudDist.textContent = sub;
    this.hud.style.display = 'flex';
  }

  _fmt(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : (m < 20 ? Math.round(m) : Math.round(m / 10) * 10) + ' m'; }
  _say(text) {
    if (!this.voice || !('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE'; u.rate = 1.05; u.volume = 0.9;
      const v = speechSynthesis.getVoices().find(v => /^de/i.test(v.lang));
      if (v) u.voice = v;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { /* Stimme nicht verfügbar */ }
  }

  // ------------------------------------------------------------------ Führung im Spiel (jedes Bild)
  update(dt, pos, yaw) {
    this.ribbonMat.map.offset.x -= dt * 0.9;            // Pfeile laufen in Fahrtrichtung
    if (this.friend) { this._updateFriend(dt, pos, yaw); return; }
    const R = this.route;
    if (!R) return;
    // Fortschritt: nächster Punkt auf der Route (Suche um das letzte Segment)
    const P = R.path;
    let best = Infinity, bestSeg = R.seg, bestT = 0;
    for (let i = Math.max(0, R.seg - 3); i < Math.min(P.length - 1, R.seg + 12); i++) {
      const ax = P[i].x, az = P[i].z, dx = P[i + 1].x - ax, dz = P[i + 1].z - az, L2 = dx * dx + dz * dz || 1e-6;
      const t = Math.max(0, Math.min(1, ((pos.x - ax) * dx + (pos.z - az) * dz) / L2));
      const d = Math.hypot(pos.x - (ax + dx * t), pos.z - (az + dz * t));
      if (d < best) { best = d; bestSeg = i; bestT = t; }
    }
    R.seg = bestSeg; R.prog = R.cum[bestSeg] + bestT * (R.cum[bestSeg + 1] - R.cum[bestSeg]);
    const remain = R.len - R.prog;
    if (Math.hypot(pos.x - this.marker.x, pos.z - this.marker.z) < ARRIVE || remain < ARRIVE * 0.5) {
      this.banner('ZIEL ERREICHT'); this._say('Sie haben Ihr Ziel erreicht.');
      this.clearMarker(true); return;
    }
    this.rerouteT -= dt;
    if (best > OFFROUTE && this.rerouteT <= 0) {        // vom Weg abgekommen → neu berechnen
      const t0 = performance.now(); this._route(pos);
      this.rerouteT = Math.max(1.5, (performance.now() - t0) * 0.04);   // lange Wege seltener neu rechnen, damit es nicht ruckelt
      if (this.route) this._say('Route wird neu berechnet.');
      return;
    }
    // sichtbarer Teil der Leuchtlinie: ab der aktuellen Position
    const q0 = Math.max(0, Math.floor(R.prog / this.ribbonStep) - 1);
    this.ribbon.geometry.setDrawRange(q0 * 6, Math.max(0, this.ribbonQuads - q0) * 6);
    // Richtungspfeil: Punkt 8 m voraus auf der Route
    const ahead = this._pointAt(Math.min(R.len, R.prog + 8));
    const dx = ahead.x - pos.x, dz = ahead.z - pos.z;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const rel = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
    this.hudArrow.style.transform = `rotate(${rel - Math.PI / 2}rad)`;   // Zeichen ➤ zeigt nach rechts
    // nächste Abbiegung
    const next = R.turns.find(t => t.at > R.prog + 1);
    let text;
    if (next) {
      const d = next.at - R.prog;
      const verb = next.sharp ? `scharf ${next.dir}` : `${next.dir} abbiegen`;
      text = d < 12 ? `Jetzt ${verb}` : `In ${this._fmt(d)} ${verb}`;
      if (d < 45 && next.said < 1 && d > 15) { next.said = 1; this._say(`In ${this._fmt(d)} ${verb}.`); }
      if (d < 12 && next.said < 2) { next.said = 2; this._say(`Jetzt ${verb}.`); }
    } else text = 'Geradeaus';
    this.hudText.textContent = text;
    this.hudDist.textContent = `Ziel: ${this._fmt(remain)}`;
    this.hud.style.display = 'flex';
  }
  _pointAt(d) {
    const R = this.route, P = R.path;
    let i = Math.max(0, Math.min(P.length - 2, R.seg));
    while (i < P.length - 2 && R.cum[i + 1] < d) i++;
    const L = R.cum[i + 1] - R.cum[i] || 1e-6, t = Math.max(0, Math.min(1, (d - R.cum[i]) / L));
    return { x: P[i].x + (P[i + 1].x - P[i].x) * t, z: P[i].z + (P[i + 1].z - P[i].z) * t };
  }

  // ------------------------------------------------------------------ Leuchtlinie am Boden
  _buildRibbon() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(0, 22, 128, 20);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(34, 6); g.lineTo(78, 32); g.lineTo(34, 58); g.lineTo(52, 32); g.closePath(); g.fill();   // Pfeil „>“
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    this.ribbonMat = new THREE.MeshBasicMaterial({ map: tex, color: '#3cf2ff', transparent: true, opacity: 0.92, depthWrite: false, fog: false,
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.ribbon = new THREE.Mesh(new THREE.BufferGeometry(), this.ribbonMat);
    this.ribbon.visible = false; this.ribbon.renderOrder = 4; this.ribbon.frustumCulled = false;
    this.ribbon.name = 'navRibbon';
    this.scene.add(this.ribbon);
    this.ribbonStep = 1; this.ribbonQuads = 0;
  }
  _buildRibbonGeometry() {
    const R = this.route;
    this.ribbonStep = 1;
    const pts = [];
    for (let d = 0; d <= R.len; d += this.ribbonStep) pts.push(this._pointAlong(d));
    pts.push(R.path[R.path.length - 1]);
    this._ribbon3(pts.map((p, i) => ({ x: p.x, y: this.groundAt(p.x, p.z) + 0.16, z: p.z, d: Math.min(R.len, i * this.ribbonStep) })), 0.38, 1.6);
  }
  /** Leuchtband aus Punkten [{x, y, z, d}] (d = Strecke ab Start), halbe Breite W, alle rep m ein Pfeil. */
  _ribbon3(pts, W, rep) {
    const n = pts.length;
    if (n < 2) { this.ribbon.visible = false; this.ribbonQuads = 0; return; }
    const pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2), idx = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
      let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      pos.set([p.x - dz * W, p.y, p.z + dx * W, p.x + dz * W, p.y, p.z - dx * W], i * 6);
      uv.set([p.d / rep, 0, p.d / rep, 1], i * 4);
      if (i < n - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.ribbon.geometry.dispose();
    this.ribbon.geometry = g;
    this.ribbonQuads = n - 1;
    this.ribbon.visible = true;
  }
  _pointAlong(d) {                                      // Punkt bei Strecke d (unabhängig vom Fortschritt)
    const R = this.route, P = R.path;
    let i = 0; while (i < P.length - 2 && R.cum[i + 1] < d) i++;
    const L = R.cum[i + 1] - R.cum[i] || 1e-6, t = Math.max(0, Math.min(1, (d - R.cum[i]) / L));
    return { x: P[i].x + (P[i + 1].x - P[i].x) * t, z: P[i].z + (P[i + 1].z - P[i].z) * t };
  }

  // ------------------------------------------------------------------ Radar
  /** Route + Ziel ins Radar zeichnen. project(dx,dz) → {x,y} in Radar-Pixeln (gleiche Drehung wie die Gegnerpunkte). */
  drawRadar(ctx, pos, project, cx, cy, maxR) {
    if (this.friend) {                                  // Mitflieger: gestrichelte Linie zu ihm, roter Ring um seinen Punkt
      const f = this.friendById(this.friend.id);
      if (!f) return;
      let m = project(f.x - pos.x, f.z - pos.z);
      const d = Math.hypot(m.x - cx, m.y - cy);
      if (d > maxR) m = { x: cx + (m.x - cx) / d * maxR, y: cy + (m.y - cy) / d * maxR };
      ctx.save();
      ctx.strokeStyle = 'rgba(60,242,255,0.9)'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(m.x, m.y); ctx.stroke();
      ctx.setLineDash([]); ctx.strokeStyle = '#ff3b6b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(m.x, m.y, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return;
    }
    if (!this.marker) return;
    if (this.route) {
      ctx.save();
      ctx.strokeStyle = 'rgba(60,242,255,0.9)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath();
      const P = this.route.path; let started = false;
      const from = Math.max(0, this.route.seg);
      const p0 = project(0, 0); ctx.moveTo(p0.x, p0.y); started = true;
      for (let i = from + 1; i < P.length; i++) { const p = project(P[i].x - pos.x, P[i].z - pos.z); ctx.lineTo(p.x, p.y); }
      if (started) ctx.stroke();
      ctx.restore();
    }
    let m = project(this.marker.x - pos.x, this.marker.z - pos.z);
    const d = Math.hypot(m.x - cx, m.y - cy);
    if (d > maxR) m = { x: cx + (m.x - cx) / d * maxR, y: cy + (m.y - cy) / d * maxR };
    ctx.save();
    ctx.fillStyle = '#ff3b6b'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(m.x, m.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ------------------------------------------------------------------ Vollbild-Karte
  _buildDom() {
    const root = document.createElement('div');
    root.id = 'navMap';
    root.innerHTML = `
      <canvas id="navMapCanvas"></canvas>
      <div class="nm-top"><b>KARTE</b><span id="nmInfo"></span>
        <button id="nmVoice" type="button"></button><button id="nmClear" type="button">Ziel löschen</button><button id="nmClose" type="button">Schließen (N)</button></div>
      <div id="nmFriends"></div>
      <div class="nm-help">Mausrad: Zoom · Ziehen: Verschieben · Klick: Ziel setzen · Rechtsklick: Ziel löschen · Leertaste: auf mich zentrieren · N / Tab: zurück ins Spiel · Esc: Pause</div>`;
    document.body.appendChild(root);
    const hud = document.createElement('div');
    hud.id = 'navHud';
    hud.innerHTML = `<div class="nh-arrow">➤</div><div class="nh-col"><div class="nh-text"></div><div class="nh-dist"></div></div>`;
    document.body.appendChild(hud);
    this.root = root; this.canvas = root.querySelector('canvas'); this.ctx = this.canvas.getContext('2d');
    this.hud = hud; this.hudArrow = hud.querySelector('.nh-arrow'); this.hudText = hud.querySelector('.nh-text'); this.hudDist = hud.querySelector('.nh-dist');
    this.info = root.querySelector('#nmInfo');
    this.helpEl = root.querySelector('.nm-help'); this.helpText = this.helpEl.textContent;
    // Mitflieger-Liste: Weg zeigen oder Autopilot (Knöpfe in der Zeile)
    this.friendsEl = root.querySelector('#nmFriends');
    for (const ev of ['mousedown', 'mouseup', 'wheel', 'contextmenu']) this.friendsEl.addEventListener(ev, (e) => e.stopPropagation());
    this.friendsEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = e.target.closest('button'), row = e.target.closest('[data-id]');
      if (!btn || !row || this._ghost()) return;
      const id = row.dataset.id;
      if (btn.dataset.act === 'auto') this.onAutopilot?.(id);
      else if (this.friend?.id === id) this.clearAll();
      else this.setFriend(id, this._lastPos3);
      this._panelSig = '';
    });
    const vb = root.querySelector('#nmVoice');
    const syncVoice = () => { vb.textContent = this.voice ? '🔊 Navi-Stimme: AN' : '🔇 Navi-Stimme: AUS'; };
    syncVoice();
    vb.addEventListener('click', (e) => { e.stopPropagation(); if (this._ghost()) return; this.voice = !this.voice; localStorage.setItem('rod.navVoice', this.voice ? '1' : '0'); syncVoice(); });
    root.querySelector('#nmClear').addEventListener('click', (e) => { e.stopPropagation(); if (!this._ghost()) this.clearAll(); });
    root.querySelector('#nmClose').addEventListener('click', (e) => { e.stopPropagation(); if (!this._ghost()) this.onRequestClose?.('resume'); });
    // Maus: Zoom um den Mauszeiger, Ziehen = verschieben, Klick = Ziel
    const cv = this.canvas;
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const w = this._toWorld(mx, my), f = Math.pow(1.0015, -e.deltaY);
      this.view.s = Math.max(this._minScale(), Math.min(14, this.view.s * f));
      this.view.x = w.x - (mx - r.width / 2) / this.view.s; this.view.z = w.z - (my - r.height / 2) / this.view.s;
    }, { passive: false });
    let drag = null;
    cv.addEventListener('mousedown', (e) => { if (e.button === 0) drag = { x: e.clientX, y: e.clientY, vx: this.view.x, vz: this.view.z, moved: false }; });
    addEventListener('mousemove', (e) => {
      if (!drag || !this.isOpen) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) { this.view.x = drag.vx - dx / this.view.s; this.view.z = drag.vz - dy / this.view.s; }
    });
    addEventListener('mouseup', (e) => {
      if (!drag || !this.isOpen) { drag = null; return; }
      const wasClick = !drag.moved; drag = null;
      if (wasClick && e.target === cv && !this._ghost()) {
        const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
        const hit = this._friendDots.find((o) => Math.hypot(o.px - mx, o.py - my) < FRIEND_PICK_PX);
        if (hit) { this.setFriend(hit.id, this._lastPos3); this._panelSig = ''; return; }   // Klick auf einen Mitflieger
        const w = this._toWorld(mx, my);
        this.setMarker(w.x, w.z, this._lastPos || { x: 0, z: 0 });
      }
    });
    cv.addEventListener('contextmenu', (e) => { e.preventDefault(); if (this.marker || this.friend) this.clearAll(); });
  }
  /** Klick kurz nach dem Öffnen: der nachgeschickte Klick des Antippens (Handy-Knopf „Navi“) – nicht auswerten. */
  _ghost() { return performance.now() - (this._openedAt || 0) < 450; }
  _minScale() { const r = this.canvas.getBoundingClientRect(), R = this._rect(); return Math.min(r.width / (R.w + 120), r.height / (R.h + 120)); }
  _toWorld(mx, my) {
    const r = this.canvas.getBoundingClientRect();
    return { x: this.view.x + (mx - r.width / 2) / this.view.s, z: this.view.z + (my - r.height / 2) / this.view.s };
  }
  open(pos) {
    this.isOpen = true; this.root.style.display = 'block'; this._openedAt = performance.now();
    this._lastPos = { x: pos.x, z: pos.z };
    this._lastPos3 = { x: pos.x, y: pos.y, z: pos.z };
    const fr = this.friends();
    this.helpEl.textContent = fr ? (this.touch ? 'Tippe bei einem Mitflieger auf „Weg“ oder „Autopilot“'
      : `${this.helpText.replace(' · Esc: Pause', '')} · 1–9: Mitflieger · P: Autopilot`) : this.helpText;
    this._panelSig = '';
    const r = this.canvas.getBoundingClientRect();
    if (!this._viewInit) {                               // beim ersten Öffnen: ~240 m Ausschnitt um den Spieler
      const B = this.getBounds();
      this.view.s = Math.max(this._minScale(), Math.min(r.width, r.height) / Math.min(240, 2 * Math.min(B.x, B.z) + 20));
      this._viewInit = true;
    }
    this.view.x = pos.x; this.view.z = pos.z;
    this._ensureGrid();
    this._kartenbildLaden();
  }
  /** Karte zeigt das Luftbild MIT Bäumen (Sven, 18.12.2026): Im Spiel sind die flachen Kronen aus dem Bodenbild
   *  gewischt (da stehen 3D-Bäume), auf der Karte sahen sie als graue Kreise aus. Erst beim ersten Öffnen geladen. */
  _kartenbildLaden() {
    for (const l of this.layers) {
      if (!l.karte || l._karteLaedt) continue;
      l._karteLaedt = true;
      const img = new Image();
      img.onload = () => { l.image = img; l.kopfueber = false; };
      img.src = l.karte;
    }
  }
  close() { this.isOpen = false; this.root.style.display = 'none'; }
  center(pos) { this.view.x = pos.x; this.view.z = pos.z; }

  /** Straßen auf dem Luftbild: Asphalt, auf größeren Straßen weiße Randlinien und gestrichelte Mittellinie. */
  _strassenMalen(g, X, Y, s) {
    const pfad = (r) => {
      g.beginPath();
      for (let i = 0; i < r.pts.length; i += 2) { const px = X(r.pts[i]), py = Y(r.pts[i + 1]); i ? g.lineTo(px, py) : g.moveTo(px, py); }
    };
    const sichtbar = (r) => {                                               // Umriss je Straße einmal merken; außerhalb des Fensters nicht zeichnen
      const k = r.kasten ||= r.pts.reduce((a, v, i) => { const n = i & 1 ? 2 : 0; a[n] = Math.min(a[n], v); a[n + 1] = Math.max(a[n + 1], v); return a; }, [Infinity, -Infinity, Infinity, -Infinity]);
      return X(k[1]) > -20 && X(k[0]) < g.canvas.width + 20 && Y(k[3]) > -20 && Y(k[2]) < g.canvas.height + 20;
    };
    const autos = this.roads.filter(r => (r.width || 0) >= 2.9 && !r.fuss && sichtbar(r));   // Fußwege und Fußgängerzonen bleiben weg
    const gross = autos.filter(r => r.width >= 5);                         // wie im Spiel (nrw-level.js): alle Fahrstraßen
    const streifen = s >= 0.8;                                              // weit herausgezoomt: nur Asphalt
    const rand = Math.max(1.5, 0.25 * s);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([]);
    if (streifen) {                                                         // 1. weiß in voller Breite (wird zu Randlinien)
      g.strokeStyle = '#eeeeea';
      for (const r of gross) { g.lineWidth = Math.max(2, r.width * s); pfad(r); g.stroke(); }
    }
    g.strokeStyle = '#55585d';                                              // 2. Asphalt; deckt Randlinien in Kreuzungen ab
    for (const r of autos) {
      const w = Math.max(2, r.width * s);
      g.lineWidth = streifen && r.width >= 5 ? Math.max(1, w - 2 * rand) : w;
      pfad(r); g.stroke();
    }
    if (streifen) {                                                         // 3. Mittellinie: 3 m Strich, 6 m Lücke
      g.strokeStyle = '#eeeeea'; g.lineCap = 'butt'; g.lineWidth = rand;
      g.setLineDash([3 * s, 6 * s]);
      for (const r of gross) if (!r.kreisel) { pfad(r); g.stroke(); }
    }
    g.setLineDash([]);
    for (const k of this.kreisel || []) {                                  // 4. Mittelinsel der Kreisverkehre
      g.beginPath(); g.arc(X(k.x), Y(k.z), Math.max(2, k.r * s), 0, Math.PI * 2);
      g.fillStyle = '#5f8a45'; g.fill();
      g.lineWidth = Math.max(1, 0.35 * s); g.strokeStyle = '#d8d5cc'; g.stroke();
    }
    g.restore();
  }

  draw(pos, yaw) {
    this._lastPos = { x: pos.x, z: pos.z };
    this._lastPos3 = { x: pos.x, y: pos.y, z: pos.z };
    const cv = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = this.ctx, v = this.view, s = v.s;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#10161d'; g.fillRect(0, 0, W, H);
    const X = (x) => (x - v.x) * s + W / 2, Y = (z) => (z - v.z) * s + H / 2;
    // Luftbild-Ebenen (grob → fein)
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (const l of this.layers) {
      const x = X(l.x0), y = Y(l.z0), w = (l.x1 - l.x0) * s, h = (l.z1 - l.z0) * s;
      if (l.kopfueber) {          // für die Grafikkarte kopfüber entpackt (nrw-boden.js): beim Zeichnen zurückdrehen
        g.save(); g.translate(x, y + h); g.scale(1, -1); g.drawImage(l.image, 0, 0, w, h); g.restore();
      } else g.drawImage(l.image, x, y, w, h);
    }
    const B = this.getBounds(), photo = this.layers.length > 0;
    // Hindernisse: ohne Luftbild als Grundriss-Karte, mit Luftbild nur dezente Umrisse (alle in einem Zug, weit herausgezoomt gar nicht)
    g.lineWidth = 1;
    if (photo) g.beginPath();
    if (!photo || s >= 0.9) for (const o of this.obstacles) {
      if (X(o.maxX) < 0 || X(o.minX) > W || Y(o.maxZ) < 0 || Y(o.minZ) > H) continue;
      if (photo && Math.max(o.maxX - o.minX, o.maxZ - o.minZ) * s < 3) continue;
      if (o.poly) {
        if (!photo) g.beginPath();
        for (let i = 0; i < o.poly.length; i += 2) { const px = X(o.poly[i]), py = Y(o.poly[i + 1]); i ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.closePath();
        if (!photo) { g.fillStyle = 'rgba(150,160,175,0.85)'; g.fill(); g.strokeStyle = '#d7dde6'; g.stroke(); }
      } else if (!photo || (o.maxX - o.minX) > 1.2) {
        g.fillStyle = photo ? 'rgba(255,255,255,0.25)' : 'rgba(150,160,175,0.85)';
        g.fillRect(X(o.minX), Y(o.minZ), (o.maxX - o.minX) * s, (o.maxZ - o.minZ) * s);
      }
    }
    if (photo) { g.strokeStyle = 'rgba(255,255,255,0.35)'; g.stroke(); }
    if (photo && this.roads.length) this._strassenMalen(g, X, Y, s);   // Sven, 18.12.2026: Straßen über das Luftbild malen
    if (!photo && this.roads.length) {
      g.strokeStyle = 'rgba(230,220,190,0.55)'; g.lineCap = 'round';
      for (const r of this.roads) { g.lineWidth = Math.max(1, (r.width || 4) * s); g.beginPath();
        for (let i = 0; i < r.pts.length; i += 2) { const px = X(r.pts[i]), py = Y(r.pts[i + 1]); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
    }
    // Spielgrenze
    const R = this._rect();
    g.setLineDash([10, 7]); g.strokeStyle = '#ffd34d'; g.lineWidth = 2;
    g.strokeRect(X(R.minX), Y(R.minZ), R.w * s, R.h * s); g.setLineDash([]);
    // Farbige Rundflug- / Aktivitäts-Routen (z. B. Blau, Grün, Lila)
    const extraRoutes = this.getExtraRoutes?.() || [];
    for (const er of extraRoutes) {
      const pts = er.pts || [];
      if (pts.length < 2) continue;
      g.save();
      g.strokeStyle = 'rgba(0,0,0,0.65)'; g.lineWidth = 7; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z)))); g.stroke();
      g.strokeStyle = er.color || '#ffd24a'; g.lineWidth = 4; g.setLineDash(er.dashed ? [9, 6] : []);
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z)))); g.stroke();
      g.setLineDash([]);
      for (const p of pts) {
        g.fillStyle = er.color || '#ffd24a'; g.strokeStyle = '#071018'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(X(p.x), Y(p.z), 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      g.restore();
    }
    // Optionale Karten-Pins (Event-Tafeln, Wohnung, Läden wenn Shopping-Modus aktiv, Lieferziel)
    for (const pin of (this.getExtraPins?.() || [])) {
      const px = X(pin.x), py = Y(pin.z);
      g.save();
      g.fillStyle = pin.bg || 'rgba(10,16,24,0.88)';
      g.strokeStyle = pin.color || '#ffd24a';
      g.lineWidth = 2;
      g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff'; g.fillText(pin.icon || '📍', px, py + 0.5);
      if (s > 0.55 && pin.label) {
        g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'left';
        g.lineWidth = 3.5; g.strokeStyle = 'rgba(6,10,16,0.92)'; g.strokeText(pin.label, px + 13, py);
        g.fillStyle = pin.color || '#ffd24a'; g.fillText(pin.label, px + 13, py);
      }
      g.restore();
    }
    // Route
    if (this.route) {
      const P = this.route.path;
      for (const [w, col] of [[7, 'rgba(0,20,30,0.75)'], [4, '#3cf2ff']]) {
        g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
        P.forEach((p, i) => { const px = X(p.x), py = Y(p.z); i ? g.lineTo(px, py) : g.moveTo(px, py); });
        g.stroke();
      }
    }
    // Gegner
    for (const e of this.getEnemies()) {
      if (e.dead) continue;
      g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(X(e.g.position.x), Y(e.g.position.z), 3.5, 0, Math.PI * 2); g.fill();
    }
    // Mitflieger (Erkundungsflug im Team): Luftlinie zum gewählten, Punkte mit Nummer und Namen
    const fr = this.friends();
    this._friendDots = [];
    if (fr) {
      const sel = this.friend && fr.find((f) => f.id === this.friend.id);
      if (sel) {
        for (const [w, col] of [[7, 'rgba(0,20,30,0.75)'], [4, '#3cf2ff']]) {
          g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash(w === 4 ? [10, 6] : []);
          g.beginPath(); g.moveTo(X(pos.x), Y(pos.z)); g.lineTo(X(sel.x), Y(sel.z)); g.stroke();
        }
        g.setLineDash([]);
      }
      g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      fr.forEach((f, i) => {
        const px = X(f.x), py = Y(f.z), on = sel && sel.id === f.id;
        this._friendDots.push({ id: f.id, px, py });
        if (on) { g.strokeStyle = '#ff3b6b'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 12, 0, Math.PI * 2); g.stroke(); }
        g.fillStyle = '#5fd0ff'; g.strokeStyle = '#fff'; g.lineWidth = 2;
        g.beginPath(); g.arc(px, py, 6.5, 0, Math.PI * 2); g.fill(); g.stroke();
        const label = `${i < 9 ? i + 1 + ' ' : ''}${f.name}`;
        g.lineWidth = 4; g.strokeStyle = 'rgba(4,10,14,0.9)'; g.strokeText(label, px + 12, py);
        g.fillStyle = '#d6f2ff'; g.fillText(label, px + 12, py);
      });
      g.textBaseline = 'alphabetic';
    }
    this._syncFriendPanel(fr, pos);
    // Ziel-Nadel
    if (this.marker) {
      const mx = X(this.marker.x), my = Y(this.marker.z);
      g.fillStyle = '#ff3b6b'; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(mx, my); g.lineTo(mx - 9, my - 18); g.arc(mx, my - 20, 9, Math.PI * 0.82, Math.PI * 0.18); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(mx, my - 20, 3.5, 0, Math.PI * 2); g.fill();
    }
    // Spieler-Pfeil (Blickrichtung)
    {
      const px = X(pos.x), py = Y(pos.z), a = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
      g.save(); g.translate(px, py); g.rotate(a);
      g.fillStyle = '#7ef0c0'; g.strokeStyle = '#06140d'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(13, 0); g.lineTo(-8, -8); g.lineTo(-4, 0); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
    // Maßstab + Norden
    const nice = [5, 10, 20, 50, 100, 200, 500].find(m => m * s >= 70) || 500;
    g.fillStyle = 'rgba(8,14,20,0.8)'; g.fillRect(14, H - 40, nice * s + 20, 26);
    g.fillStyle = '#e8eef5'; g.fillRect(24, H - 24, nice * s, 4);
    g.font = '600 12px system-ui, sans-serif'; g.fillText(`${nice} m`, 24, H - 28);
    g.save(); g.translate(W - 34, 70); g.fillStyle = 'rgba(8,14,20,0.8)'; g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff6b6b'; g.beginPath(); g.moveTo(0, -13); g.lineTo(6, 2); g.lineTo(-6, 2); g.closePath(); g.fill();
    g.fillStyle = '#e8eef5'; g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('N', 0, 14); g.restore();
    this.info.textContent = this.friend ? `Ziel: ${this.friend.name}${this.friend.dist < Infinity ? ' · ' + this._fmt(this.friend.dist) : ''}`
      : this.route ? `Ziel: ${this._fmt(this.route.len - this.route.prog)} · ${this.route.turns.length} Abbiegungen`
      : (this.marker ? 'Kein Weg gefunden' : 'Klick auf die Karte setzt ein Ziel');
  }

  /** Mitflieger-Liste rechts in der Karte (nur im Erkundungsflug). Neu aufbauen nur, wenn sich etwas geändert hat. */
  _syncFriendPanel(fr, pos) {
    const el = this.friendsEl;
    el.style.display = fr ? 'block' : 'none';
    if (!fr) return;
    const auto = !!this.isAutopilot?.();
    const sig = fr.map((f) => f.id + ':' + f.name).join('|') + '#' + (this.friend?.id || '') + (auto ? 'A' : '');
    if (sig !== this._panelSig) {
      this._panelSig = sig; this._panelT = 0;
      el.replaceChildren();
      const head = document.createElement('div'); head.className = 'nf-head'; head.textContent = 'LEUTE IN DER NÄHE';
      el.append(head);
      if (!fr.length) {
        const e = document.createElement('div'); e.className = 'nf-empty';
        e.textContent = 'Gerade ist niemand sonst in Much City. Sobald Freunde online sind, erscheinen sie automatisch hier.';
        el.append(e);
      }
      fr.forEach((f, i) => {
        const on = this.friend?.id === f.id;
        const row = document.createElement('div'); row.className = 'nf-row' + (on ? ' sel' : ''); row.dataset.id = f.id;
        const num = document.createElement('span'); num.className = 'nf-num'; num.textContent = i < 9 ? String(i + 1) : '·';
        const name = document.createElement('span'); name.className = 'nf-name'; name.textContent = f.name;
        const dist = document.createElement('span'); dist.className = 'nf-dist';
        const b1 = document.createElement('button'); b1.type = 'button'; b1.dataset.act = 'route'; b1.textContent = on ? '✕ Weg' : '🧭 Weg';
        const b2 = document.createElement('button'); b2.type = 'button'; b2.dataset.act = 'auto'; b2.className = 'nf-auto';
        b2.textContent = on && auto ? '⏹ Autopilot aus' : '🤖 Autopilot';
        row.append(num, name, dist, b1, b2);
        el.append(row);
      });
    }
    const now = performance.now();
    if (now - this._panelT < 250) return;               // Abstände 4× pro Sekunde
    this._panelT = now;
    for (const row of el.querySelectorAll('.nf-row')) {
      const f = fr.find((o) => o.id === row.dataset.id);
      if (!f) continue;
      const d = Math.hypot(f.x - pos.x, f.y - pos.y, f.z - pos.z), dy = f.y - pos.y;
      row.querySelector('.nf-dist').textContent = this._fmt(d) + (dy > 8 ? ' ▲' : dy < -8 ? ' ▼' : '');
    }
  }
}
