/**
 * Bauteile für kleine Dinge auf dem Gelände in Much (Spielgeräte, Haltestellen, Bänke, Eimer): Rohre, Kanthölzer,
 * Schilderflächen und Flächen, die dem Boden folgen. Alles landet als Dreiecke mit Eckenfarben in einem Teil
 * (much-tankstelle.js), also ein Draw-Call je Material.
 *
 * Koordinaten: x = Osten, z = Süden, y = Höhe; Punkte sind [x, y, z].
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=4';

export const farbe = (hex) => new THREE.Color(hex);

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const eins = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const neg = (v) => [-v[0], -v[1], -v[2]];
/** p + a·u + b·v + … (Paare aus Länge und Richtung) */
export const plus = (p, ...paare) => {
  const q = [p[0], p[1], p[2]];
  for (let i = 0; i < paare.length; i += 2) for (let k = 0; k < 3; k++) q[k] += paare[i] * paare[i + 1][k];
  return q;
};

export class Kleinteile extends Teil {
  /** H(x, z) = Geländehöhe */
  constructor(H) { super(); this.H = H; this.obstacles = []; }

  /** Dreieck mit eigener Normale je Ecke (runde Teile); der Drehsinn richtet sich nach den Normalen. */
  rund(a, b, c, na, nb, nc, col) {
    const k = kreuz(minus(b, a), minus(c, a));
    if (k[0] * (na[0] + nb[0] + nc[0]) + k[1] * (na[1] + nb[1] + nc[1]) + k[2] * (na[2] + nb[2] + nc[2]) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; }
    for (const [p, n] of [[a, na], [b, nb], [c, nc]]) {
      this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(0, 0); this.c.push(col.r, col.g, col.b);
    }
  }

  /** Rohr oder Rundholz von a nach b, r = Radius (r1 am Ende), n Seiten. */
  stange(a, b, r, col, { n = 6, r1 = r, enden = true } = {}) {
    const d = eins(minus(b, a)), u = eins(kreuz(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = kreuz(d, u);
    const ring = (m, rr) => Array.from({ length: n }, (_, k) => {
      const w = k / n * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), q = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
      return { p: plus(m, rr, q), q };
    });
    const A = ring(a, r), B = ring(b, r1);
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      this.rund(A[k].p, A[j].p, B[j].p, A[k].q, A[j].q, B[j].q, col);
      this.rund(A[k].p, B[j].p, B[k].p, A[k].q, B[j].q, B[k].q, col);
    }
    if (enden) for (let k = 1; k + 1 < n; k++) {
      this.tri(A[0].p, A[k].p, A[k + 1].p, neg(d), col);
      this.tri(B[0].p, B[k].p, B[k + 1].p, d, col);
    }
  }

  /** Rohr entlang mehrerer Punkte. */
  zug(punkte, r, col, o = {}) {
    for (let i = 0; i + 1 < punkte.length; i++) this.stange(punkte[i], punkte[i + 1], r, col, { enden: false, ...o });
  }

  /** Kantholz oder Brett, Mittellinie von a nach b: w = Breite entlang quer (sonst waagerecht), h = Dicke quer dazu. */
  balken(a, b, w, h, col, quer = null) {
    const d = eins(minus(b, a)), s = quer ? eins(quer) : (Math.abs(d[1]) > 0.95 ? [1, 0, 0] : eins([-d[2], 0, d[0]]));
    const o = eins(kreuz(s, d)), E = (m, i, j) => plus(m, i * w / 2, s, j * h / 2, o);
    this.quad(E(a, -1, 1), E(b, -1, 1), E(b, 1, 1), E(a, 1, 1), o, col);
    this.quad(E(a, -1, -1), E(b, -1, -1), E(b, 1, -1), E(a, 1, -1), neg(o), col);
    this.quad(E(a, 1, -1), E(b, 1, -1), E(b, 1, 1), E(a, 1, 1), s, col);
    this.quad(E(a, -1, -1), E(b, -1, -1), E(b, -1, 1), E(a, -1, 1), neg(s), col);
    this.quad(E(a, -1, -1), E(a, 1, -1), E(a, 1, 1), E(a, -1, 1), neg(d), col);
    this.quad(E(b, -1, -1), E(b, 1, -1), E(b, 1, 1), E(b, -1, 1), d, col);
  }

  /** Ebene Platte (3 oder 4 Ecken) mit Ober- und Unterseite, n = Normale der Oberseite. */
  beidseitig(ecken, n, oben, unten = oben) {
    const [a, b, c, d] = ecken;
    if (d) { this.quad(a, b, c, d, n, oben); this.quad(a, b, c, d, neg(n), unten); }
    else { this.tri(a, b, c, n, oben); this.tri(a, b, c, neg(n), unten); }
  }

  /** Örtliches Achsenkreuz: P(v, s, h) = v Meter nach vorn (dx, dz), s nach rechts, h über dem Boden der Mitte. */
  lok(x, z, dx, dz, y0 = this.H(x, z)) {
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const P = (v, s, h) => [x + dx * v - dz * s, y0 + h, z + dz * v + dx * s];
    P.v = [dx, 0, dz]; P.s = [-dz, 0, dx]; P.y0 = y0;
    P.boden = (v, s, tief = 0.15) => { const p = P(v, s, 0); p[1] = this.H(p[0], p[2]) - tief; return p; };
    return P;
  }

  /** Pfosten vom Boden an der Stelle (v, s) bis h über dem Nullpunkt von P. */
  pfosten(P, v, s, h, r, col, n = 6) { this.stange(P.boden(v, s), P(v, s, h), r, col, { n }); }

  // ---------- Hindernisse (Laufen, Besen, Energiebälle) ----------
  _ring(ring, y0, y1, top) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    this.obstacles.push({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), minY: y0, maxY: y1, top, poly: ring.flat() });
  }
  /** entlang einer Linie zwischen zwei Punkten ([x, y, z]); top klein = gibt keine Deckung */
  hindLinie(a, b, dicke, y0, y1, top = 0.2) {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l * dicke / 2, nz = (b[0] - a[0]) / l * dicke / 2;
    this._ring([[a[0] + nx, a[2] + nz], [b[0] + nx, b[2] + nz], [b[0] - nx, b[2] - nz], [a[0] - nx, a[2] - nz]], y0, y1, top);
  }
  /** Kasten im Achsenkreuz P: v0…v1 nach vorn, s0…s1 nach rechts */
  hindKasten(P, v0, v1, s0, s1, h0, h1, top = h1) {
    this._ring([P(v0, s0, 0), P(v1, s0, 0), P(v1, s1, 0), P(v0, s1, 0)].map((p) => [p[0], p[2]]), P.y0 + h0, P.y0 + h1, top);
  }
  hindKreis(x, z, r, y0, y1, top = y1 - y0, n = 8) {
    this._ring(Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * Math.PI * 2) * r, z + Math.sin(k / n * Math.PI * 2) * r]), y0, y1, top);
  }
}

/**
 * Fläche auf dem Gelände: Umriss [[x, z], …], in Zellen von 1 m zerlegt (wie das Gelände), lift über dem Boden,
 * Texturkoordinaten in Metern / kachel, um dreh (Bogenmaß) gedreht.
 */
export function bodenFlaeche(teil, rand, H, { lift = 0.06, kachel = 2, T = 1, col = null, dreh = 0 } = {}) {
  const kappen = (poly, k, w, s) => {                  // behält die Seite mit s·p[k] ≤ s·w
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], pin = s * p[k] <= s * w, qin = s * q[k] <= s * w;
      if (pin) out.push(p);
      if (pin !== qin) { const m = (w - p[k]) / (q[k] - p[k]); out.push([p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m]); }
    }
    return out;
  };
  const xs = rand.map((p) => p[0]), zs = rand.map((p) => p[1]), c = Math.cos(dreh), s = Math.sin(dreh);
  const uv = (p) => [(p[0] * c + p[1] * s) / kachel, (p[1] * c - p[0] * s) / kachel], P = (p) => [p[0], H(p[0], p[1]) + lift, p[1]];
  for (let i = Math.floor(Math.min(...xs) / T); i < Math.max(...xs) / T; i++) {
    const spalte = kappen(kappen(rand, 0, i * T, -1), 0, (i + 1) * T, 1);
    if (spalte.length < 3) continue;
    for (let j = Math.floor(Math.min(...zs) / T); j < Math.max(...zs) / T; j++) {
      let poly = kappen(kappen(spalte, 1, j * T, -1), 1, (j + 1) * T, 1);
      poly = poly.filter((p, k) => { const q = poly[(k + 1) % poly.length]; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-4; });
      if (poly.length < 3) continue;
      for (const [ka, kb, kc] of THREE.ShapeUtils.triangulateShape(poly.map(([a, b]) => new THREE.Vector2(a, b)), [])) {
        const A = poly[ka], B = poly[kb], C = poly[kc];
        teil.tri(P(A), P(B), P(C), [0, 1, 0], col, uv(A), uv(B), uv(C));
      }
    }
  }
}

/** Kreis als Umriss für bodenFlaeche */
export const kreisRand = (x, z, r, n = 20, rz = r) => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * Math.PI * 2) * r, z + Math.sin(k / n * Math.PI * 2) * rz]);

const textur = (c, anis = 4) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis;
  return t;
};

/** Körnung für Sand, Hackschnitzel und Gummi (fast weiß, die Farbe kommt aus den Ecken); nahtlos, Kachel 2 m. */
export function koernung() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ececec'; g.fillRect(0, 0, 128, 128);
  let s = 4711;
  const zufall = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1700; i++) {
    const x = zufall() * 128, y = zufall() * 128, l = zufall(), r = 1 + zufall() * 1.6;
    g.fillStyle = l < 0.55 ? `rgba(150,140,125,${(0.15 + l * 0.5).toFixed(2)})` : `rgba(255,255,255,${(0.2 + (l - 0.55)).toFixed(2)})`;
    for (const ox of [0, -128]) for (const oy of [0, -128]) g.fillRect(x + ox, y + oy, r, r);
  }
  return textur(c);
}

// ---------- Pflaster der Gehwege: überall dasselbe, auf den Bürgersteigen (much-buergersteig.js) und vor den Häusern (Böden „geh“ und „bucht“ in much-hausbau.js) ----------
export const GEHWEG = '#a9a7a6', BUCHT = '#b8b5b3';
/** Rechteckpflaster 20 × 10 cm im Halbverband, fast weiß (die Farbe kommt dazu); Kachel 0,8 m. */
export function gehTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#b3b2ac'; g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) {
    const l = 216 + ((r * 7 + ((k + 4) % 4) * 3) % 5) * 7;
    g.fillStyle = `rgb(${l},${l},${l - 3})`;
    g.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
  }
  return textur(c, 8);
}
/** Kleinpflaster 10 × 10 cm mit dunklen Fugen für Buchten und Rinnen; Kachel 0,8 m. */
export function kleinTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8b8a86'; g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) for (let k = -1; k < 8; k++) {
    const l = 186 + ((r * 5 + ((k + 8) % 8) * 3 + 1) % 6) * 10;
    g.fillStyle = `rgb(${l},${l},${l - 2})`;
    g.fillRect(k * 16 + (r % 2) * 8 + 1, r * 16 + 1, 14, 14);
  }
  return textur(c, 8);
}

/** Zaungitter: senkrechte Stäbe alle 5 cm, waagerechte alle 20 cm; Kachel 20 × 20 cm, sonst durchsichtig. */
export function gitter(stab = '#2f6b3a') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = stab;
  for (let x = 7; x < 64; x += 16) g.fillRect(x, 0, 2, 64);
  g.fillRect(0, 28, 64, 3);
  return textur(c, 8);
}

// ---------- Bank und Abfalleimer (OSM kennt ihre Plätze) ----------
const BANKHOLZ = farbe('#8a6440'), STAHLGRAU = farbe('#6d7275'), EIMER = farbe('#3f4b57');

/** Parkbank mit Lehne, Blick nach (dx, dz), l Meter lang. */
export function bank(K, x, z, dx, dz, l = 1.7, holz = BANKHOLZ) {
  const P = K.lok(x, z, dx, dz);
  for (const s of [-l * 0.36, l * 0.36]) {
    K.balken(P(0.16, s, -0.15), P(0.16, s, 0.42), 0.06, 0.06, STAHLGRAU, P.v);
    K.balken(P(-0.2, s, -0.15), P(-0.3, s, 0.86), 0.06, 0.06, STAHLGRAU, P.s);
    K.balken(P(-0.22, s, 0.4), P(0.2, s, 0.4), 0.06, 0.05, STAHLGRAU);
  }
  for (const v of [-0.16, -0.01, 0.14]) K.balken(P(v, -l / 2, 0.45), P(v, l / 2, 0.45), 0.12, 0.035, holz);
  for (const h of [0.62, 0.79]) K.balken(P(-0.24 - (h - 0.6) * 0.1, -l / 2, h), P(-0.24 - (h - 0.6) * 0.1, l / 2, h), 0.03, 0.12, holz);
  K.hindKasten(P, -0.32, 0.24, -l / 2, l / 2, -0.5, 0.86, 0.45);
}

/** Abfalleimer am Pfosten. */
export function eimer(K, x, z, dx = 0, dz = 1, col = EIMER) {
  const P = K.lok(x, z, dx, dz);
  K.stange(P(0, 0, -0.15), P(0, 0, 1.0), 0.03, STAHLGRAU);
  K.stange(P(0.2, 0, 0.42), P(0.2, 0, 0.92), 0.16, col, { n: 10, r1: 0.19 });
  K.stange(P(0.2, 0, 0.92), P(0.2, 0, 0.98), 0.2, STAHLGRAU, { n: 10, r1: 0.13 });
  K.hindKreis(P(0.12, 0, 0)[0], P(0.12, 0, 0)[2], 0.2, P.y0 - 0.5, P.y0 + 1, 0.2);
}
