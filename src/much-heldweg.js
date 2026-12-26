/**
 * Heldweg in Much (Sven, 23.12.2026: „der ist aber nicht richtig eingezeichnet … muss noch gepflastert werden bis hoch zur
 * Hauptstraße“): von der Schulstraße neben der Kirche Nr. 7 hinunter zur Talstraße und weiter bis zur Hauptstraße.
 *
 * - Pflaster auf ganzer Länge zwischen den Wegrändern aus dem Luftbild (10 cm). Der Weg liegt unten bis zu 2 m neben der Linie
 *   aus OpenStreetMap, deshalb gelten hier eigene Ränder. Das Stück zwischen Talstraße und Heldweg 1 ist in OpenStreetMap eine
 *   Zufahrt; damit dort kein Asphalt liegt, überspringt nrw-level.js die Wege aus HELDWEG_OHNE_ASPHALT.
 * - weißer Gitterzaun, 2 m: um die Kirche, am Weg entlang und hinter dem Bürgersteig bis zur Einfahrt, mit Tor vor dem Kirchweg.
 * - grüner Maschendrahtzaun, 1 m: Gärten beiderseits des Wegs, vor Schulstraße 9 und hinter der Kirche (Svens Linien).
 *
 * Maße: s = Meter auf der Achse ab Schulstraße, q = Meter quer dazu (+ = Osten). x = Osten, z = Süden, y = Höhe.
 * buildHeldweg(Hb, H) → { group, obstacles }, H = Geländehöhe (Hb = mit Bürgersteigen, hier nicht gebraucht).
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=4';
import { Kleinteile, bodenFlaeche, farbe, gitter } from './much-kleinteile.js?v=3';

export const HELDWEG_OHNE_ASPHALT = [332577699];

const ACHSE = [[-36.5, 138.18], [-18.87, 42.25], [-16.61, 29.99], [-17.53, 14.2], [-18.0, 5.94], [-20.7, -8.6], [-22.31, -17.97], [-24.7, -31.85], [-23.71, -48.92], [-23.27, -53.26]];
/** Wegränder [s, q]: unten von der Schulstraße bis zur Talstraße, oben von der Talstraße bis zur Hauptstraße */
const UNTEN = {
  west: [[5.2, -5.6], [6.5, -4.6], [8.5, -3.6], [10.5, -3.05], [15, -2.95], [20, -2.8], [25, -2.6], [30, -2.4], [35, -2.25], [40, -2.1], [45, -1.95], [50, -1.75], [55, -1.6], [60, -1.4],
    [65, -1.25], [70, -1.15], [75, -1.1], [80, -1.0], [84, -1.0], [90, -1.2], [97, -1.3], [103, -1.5], [105.2, -1.9], [106.6, -2.8], [107.6, -4.4]],
  ost: [[4.8, 0], [6.5, -0.55], [8.3, -1.0], [10, -1.35], [15, -1.5], [20, -1.3], [25, -1.1], [30, -0.95], [35, -0.85], [40, -0.7], [45, -0.5], [50, -0.2], [55, 0.1], [60, 0.35],
    [65, 0.55], [70, 0.7], [75, 0.85], [80, 0.95], [84, 1.05], [86, 1.6], [90, 1.75], [93, 1.4], [104, 1.4], [106, 1.8], [107.6, 2.8]],
};
const OBEN = {
  west: [[112.4, -4.2], [113.4, -2.8], [115, -1.7], [116.8, -1.1], [122, -0.95], [125.5, -1.0], [128, -1.65], [140, -1.75], [154.6, -1.65], [156, -1.0], [159, -0.9], [162, -0.75], [164, -0.6],
    [169, -0.45], [174, -0.45], [179, -0.65], [182, -1.0], [190, -1.15], [192.1, -1.2]],
  ost: [[112.4, 3.8], [113.4, 3.0], [115.5, 2.4], [122.5, 1.5], [130, 1.3], [139.5, 1.1], [168, 1.1], [179, 1.2], [185, 1.35], [190, 1.7], [192.1, 1.8]],
};
/** weißer Gitterzaun: [x, z]; [s, q] über P umgerechnet */
const WEISS_WEG = [[42, 0.7], [35, 0.2], [25, -0.07], [15, -0.4], [8.3, -0.73], [5.02, 0.2]];                      // vom Gartenende hinauf zur Ecke Schulstraße
const WEISS_STRASSE = [[-32.0, 134.12], [-28.9, 134.86], [-25.8, 135.62], [-23.9, 136.05], [-21.3, 135.03], [-19.9, 134.95], [-17.1, 135.72]];   // Grundstücksgrenze bis zur Einfahrt
const TOR = 1;                                                                                                     // Tor vor dem Weg zur Kirchentür: Feld nach diesem Punkt
/** grüner Maschendraht */
const GRUEN_WEST = [[8.8, -4.35], [15, -4.15], [78, -1.62]];                                                       // Gärten am Weg, Westseite [s, q]
const GRUEN_NR9 = [[-60.1, 127.85], [-56.6, 127.85], [-42.3, 131.45]];                                             // vor Schulstraße 9 (Einfahrt bleibt frei) [x, z]
const GRUEN_GARTEN = [[-54.5, 90.8], [-43.3, 93.1], [-37.9, 94.6]];                                                // quer durch die Gärten bis an den Weg [x, z]
const GRUEN_OST = [[42, 0.7], [45, -0.05], [50, 0.2], [55, 0.5], [60, 0.75], [65, 0.95], [70, 1.1], [75, 1.25], [80, 1.35], [84, 1.45], [85.6, 1.95], [90, 2.1], [93, 1.75], [97, 1.7]];   // Ostseite bis zur Hofeinfahrt Talstraße 8 [s, q]
const GRUEN_KIRCHE = [[-10.7, 99.5], [5.1, 101.8]];                                                                // hinter der Kirche [x, z]

// ---------- Achse ----------
const stueck = [];
{
  let s = 0;
  for (let i = 0; i + 1 < ACHSE.length; i++) {
    const [ax, az] = ACHSE[i], [bx, bz] = ACHSE[i + 1], l = Math.hypot(bx - ax, bz - az);
    stueck.push({ s, l, ax, az, tx: (bx - ax) / l, tz: (bz - az) / l });
    s += l;
  }
}
/** Ort [x, z] zu (s, q); an den Knicken dreht sich die Querrichtung auf 3 m */
function ort(s, q) {
  let k = stueck.length - 1;
  while (k > 0 && s < stueck[k].s) k--;
  const a = stueck[k], v = s - a.s, nach = stueck[k + 1], vor = stueck[k - 1];
  let { tx, tz } = a;
  if (nach && a.l - v < 1.5) { const m = 0.5 - (a.l - v) / 3; tx += (nach.tx - tx) * m; tz += (nach.tz - tz) * m; }
  else if (vor && v < 1.5) { const m = 0.5 - v / 3; tx += (vor.tx - tx) * m; tz += (vor.tz - tz) * m; }
  const l = Math.hypot(tx, tz);
  return [a.ax + a.tx * v - tz / l * q, a.az + a.tz * v + tx / l * q];
}
const wert = (kurve, s) => {
  let i = 1;
  while (i < kurve.length - 1 && s > kurve[i][0]) i++;
  const [s0, q0] = kurve[i - 1], [s1, q1] = kurve[i];
  return q0 + (q1 - q0) * Math.min(1, Math.max(0, (s - s0) / (s1 - s0)));
};

/** Liegt x/z auf dem Pflaster (Rand + pad)? Dort wächst kein Gras (much-wiese.js) und steht kein Baum. */
export function aufHeldweg(x, z, pad = 0) {
  if (x < -45 || x > -10 || z < -55 || z > 136) return false;
  for (const a of stueck) {
    const v = (x - a.ax) * a.tx + (z - a.az) * a.tz;
    if (v < -0.5 || v > a.l + 0.5) continue;
    const s = a.s + v, q = (z - a.az) * a.tx - (x - a.ax) * a.tz;
    for (const t of [UNTEN, OBEN]) {
      if (s < t.west[0][0] || s > t.west[t.west.length - 1][0]) continue;
      if (q > wert(t.west, s) - pad && q < wert(t.ost, s) + pad) return true;
    }
  }
  return false;
}

// ---------- Texturen ----------
const textur = (c, anis = 8) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis;
  return t;
};
/** Rechteckpflaster 20 × 10 cm quer zum Weg im Halbverband, fast weiß (Farbe aus den Ecken); nahtlos, Kachel 1,6 m. */
const KACHEL = 1.6;
function pflasterTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), P = 512 / 16;
  let z = 90210;
  const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#97948c'; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) {
    const v = (r % 2) * P;
    for (let k = 0; k < 8; k++) {
      const l = 212 + Math.round(zufall() * 34), w = Math.round(zufall() * 5);
      for (const ox of [0, -512]) {
        const x = k * 2 * P + v + ox, y = r * P;
        g.fillStyle = `rgb(${l},${l - 1},${l - 3 - w})`; g.fillRect(x + 1.5, y + 1.5, 2 * P - 3, P - 3);
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x + 1.5, y + 1.5, 2 * P - 3, 2);                          // Fase: oben hell, unten dunkel
        g.fillStyle = 'rgba(40,38,34,0.16)'; g.fillRect(x + 1.5, y + P - 3.5, 2 * P - 3, 2);
      }
    }
  }
  for (let i = 0; i < 2600; i++) {                                                                                    // Körnung
    const x = zufall() * 512, y = zufall() * 512, l = zufall();
    g.fillStyle = l < 0.6 ? 'rgba(60,57,50,0.13)' : 'rgba(255,255,255,0.13)'; g.fillRect(x, y, 2, 2);
  }
  return textur(c);
}
/** Maschendraht: Rauten von 5 cm, Kachel 7 × 7 cm (eine Raute), sonst durchsichtig. */
const RAUTE = 0.07;
function maschendraht() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#4d7f5b'; g.lineWidth = 4.2; g.lineCap = 'square';
  for (const o of [-64, 0, 64]) {
    g.beginPath(); g.moveTo(o, 0); g.lineTo(o + 64, 64); g.stroke();
    g.beginPath(); g.moveTo(o + 64, 0); g.lineTo(o, 64); g.stroke();
  }
  return textur(c);
}

// ---------- Bau ----------
export function buildHeldweg(Hb, H = Hb) {
  const group = new THREE.Group(), K = new Kleinteile(H), KW = new Kleinteile(H), weg = new Teil(), weiss = new Teil(), gruen = new Teil();
  group.name = 'muchHeldweg';
  const texP = pflasterTextur(), texW = gitter('#f7f8f7'), texG = maschendraht();
  const matP = new THREE.MeshLambertMaterial({ map: texP, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const matK = new THREE.MeshLambertMaterial({ vertexColors: true });
  const netz = (map) => new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide });
  const matW = netz(texW), matG = netz(texG);
  matW.side = THREE.FrontSide;

  // ---------- Pflaster: auf dem Gelände, an den Bürgersteigen auf deren Höhe angehoben ----------
  const LIFT = 0.06, ENDE = 0.155, L0 = 4.8, L1 = 192.1;
  const lift = (s) => { const t = Math.min(1, Math.max(0, (Math.min(s - L0, L1 - s) - 0.3) / 1.6)); return ENDE + (LIFT - ENDE) * t * t * (3 - 2 * t); };
  const ton = new THREE.Color();
  for (const t of [UNTEN, OBEN]) {
    // bodenFlaeche arbeitet in (q, −s): danach wandern die Ecken an ihren Ort, das Muster läuft so mit dem Weg
    const f = new Teil(), rand = [...t.west.map(([s, q]) => [q, -s]), ...t.ost.map(([s, q]) => [q, -s]).reverse()];
    bodenFlaeche(f, rand, (q, w) => { const [x, z] = ort(-w, q); return H(x, z) + lift(-w); }, { lift: 0, kachel: KACHEL, T: 0.5, col: ton });
    for (let i = 0; i < f.p.length; i += 3) {
      const q = f.p[i], s = -f.p[i + 2], [x, z] = ort(s, q);
      f.p[i] = x; f.p[i + 2] = z;
      // leichte Flecken und dunklere Ränder, sonst sieht die Fläche gestanzt aus
      const m = 1 + 0.045 * Math.sin(s * 0.83 + q * 1.1) * Math.sin(s * 0.31 - q * 0.7 + 1.3) - 0.1 * Math.max(0, 1 - Math.min(q - wert(t.west, s), wert(t.ost, s) - q) / 0.35);
      ton.set('#aaa69f').multiplyScalar(m);
      f.c[i] = ton.r; f.c[i + 1] = ton.g; f.c[i + 2] = ton.b;
    }
    weg.p.push(...f.p); weg.n.push(...f.n); weg.uv.push(...f.uv); weg.c.push(...f.c);
    // Randsteine: 8 cm breit, knapp über dem Pflaster
    const STEIN = farbe('#bdbab2'), SEITE = farbe('#8f8c84');
    for (const [kurve, r] of [[t.west, -1], [t.ost, 1]]) {
      const s0 = kurve[0][0] + (t === UNTEN ? 0.35 : 0.3), s1 = kurve[kurve.length - 1][0] - 0.3, n = Math.ceil((s1 - s0) / 0.6);
      const an = (k, o, h) => { const s = s0 + (s1 - s0) * k / n, [x, z] = ort(s, wert(kurve, s) + r * o); return [x, H(x, z) + lift(s) + h, z]; };
      for (let k = 0; k < n; k++) {
        const a = an(k, 0.08, 0.02), b = an(k + 1, 0.08, 0.02), c = an(k + 1, 0, 0.02), d = an(k, 0, 0.02);
        K.quad(a, b, c, d, [0, 1, 0], STEIN);
        const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l * r, nz = (b[0] - a[0]) / l * r;
        K.quad([a[0], a[1] - 0.24, a[2]], [b[0], b[1] - 0.24, b[2]], b, a, [nx, 0, nz], SEITE);
        K.quad([d[0], d[1] - 0.05, d[2]], [c[0], c[1] - 0.05, c[2]], c, d, [-nx, 0, -nz], SEITE);
      }
    }
  }

  // ---------- Zäune: Felder von rund 2,5 m zwischen den Pfosten, sie folgen dem Hang ----------
  const P = (pts) => pts.map(([s, q]) => ort(s, q));
  const felder = (pts, je = 2.5) => {                                                        // Pfosten: an jedem Knick und gleichmäßig dazwischen
    const aus = [pts[0]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / je));
      for (let k = 1; k <= n; k++) aus.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
    }
    return aus;
  };
  const glatt = (pts, je = 2.5) => {                                                         // Pfosten gleichmäßig auf der ganzen Linie (kaum Knicke)
    const w = [0]; for (let i = 1; i < pts.length; i++) w.push(w[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = w[w.length - 1], n = Math.max(1, Math.round(L / je)), aus = [];
    for (let k = 0; k <= n; k++) {
      const d = L * k / n; let i = 1; while (i < w.length - 1 && d > w[i]) i++;
      const m = (d - w[i - 1]) / (w[i] - w[i - 1]);
      aus.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * m, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * m]);
    }
    return aus;
  };
  /** Weiß soll auch gegen die Sonne weiß aussehen: dort je Seite eine Fläche mit Normale fast nach oben (matW zeigt nur Vorderseiten) */
  const netzFeld = (T, a, b, c, d, n, u, v) => {
    for (const s of T === weiss ? [0.12, -0.12] : [1]) T.quad(a, b, c, d, T === weiss ? [n[0] * s, 0.99, n[2] * s] : n, null, [0, 0], [u, 0], [u, v], [0, v]);
  };
  const feld = (T, a, b, h, y0, kachel) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, ya = H(...a), yb = H(...b);
    netzFeld(T, [a[0], ya + y0, a[1]], [b[0], yb + y0, b[1]], [b[0], yb + h, b[1]], [a[0], ya + h, a[1]], [nx, 0, nz], l / kachel, (h - y0) / kachel);
    K.hindLinie([a[0], 0, a[1]], [b[0], 0, b[1]], 0.1, Math.min(ya, yb) - 1, Math.max(ya, yb) + h, 0.2);
  };
  const WEISS = farbe('#f4f5f4'), GRUEN = farbe('#3f6e4b'), GRIFF = farbe('#33373a');

  /** weiße Stabmatten: 2 m hoch, eckige Pfosten mit Kappe, Matten mit Ober- und Unterholm */
  const pfostenW = (x, z, tx, tz, b = 0.06) => { const y = H(x, z); KW.box(x, y - 0.4, z, b, 2.46, b, tx, tz, WEISS); KW.box(x, y + 2.06, z, b + 0.02, 0.02, b + 0.02, tx, tz, WEISS); };
  const weisserZaun = (pts, { anfang = true, ende = true } = {}) => {
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[k + 1], v = pts[k - 1] || a, w = b || a, l = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1;
      if ((k > 0 || anfang) && (b || ende)) pfostenW(a[0], a[1], (w[0] - v[0]) / l, (w[1] - v[1]) / l);
      if (!b) break;
      feld(weiss, a, b, 2.0, 0.05, 0.2);
      for (const h of [0.06, 1.03, 1.99]) KW.balken([a[0], H(...a) + h, a[1]], [b[0], H(...b) + h, b[1]], 0.012, 0.012, WEISS);
    }
  };
  const wegW = P(WEISS_WEG), ecke = wegW[wegW.length - 1];
  weisserZaun([...glatt(wegW.slice(0, 5)), ...felder(wegW.slice(4)).slice(1)]);
  // an der Schulstraße: bis zum Tor, Tor, weiter bis zur Einfahrt
  {
    const g0 = WEISS_STRASSE[TOR], g1 = WEISS_STRASSE[TOR + 1], l = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]), tx = (g1[0] - g0[0]) / l, tz = (g1[1] - g0[1]) / l;
    weisserZaun(felder([ecke, ...WEISS_STRASSE.slice(0, TOR + 1)]), { anfang: false, ende: false });
    weisserZaun(felder(WEISS_STRASSE.slice(TOR + 1)), { anfang: false });
    pfostenW(g0[0], g0[1], tx, tz, 0.1); pfostenW(g1[0], g1[1], tx, tz, 0.1);
    // Tor: zwei Flügel im selben Gitter mit Rahmen, geschlossen
    const w = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]), y = Math.max(H(...g0), H(...g1)), O = (u, h, n = 0) => [g0[0] + tx * u - tz * n, y + h, g0[1] + tz * u + tx * n];
    for (const [u0, u1] of [[0.07, w / 2 - 0.02], [w / 2 + 0.02, w - 0.07]]) {
      for (const h of [0.08, 1.95]) KW.balken(O(u0, h), O(u1, h), 0.04, 0.04, WEISS);
      for (const u of [u0 + 0.02, u1 - 0.02]) KW.balken(O(u, 0.06), O(u, 1.97), 0.04, 0.04, WEISS, [tx, 0, tz]);
      netzFeld(weiss, O(u0, 0.08), O(u1, 0.08), O(u1, 1.95), O(u0, 1.95), [-tz, 0, tx], (u1 - u0) / 0.2, 9.35);
    }
    K.balken(O(w / 2 + 0.05, 1.0, 0.03), O(w / 2 + 0.05, 1.16, 0.03), 0.05, 0.03, GRIFF, [tx, 0, tz]);
    K.balken(O(w / 2 + 0.05, 1.08, 0.06), O(w / 2 + 0.18, 1.08, 0.06), 0.02, 0.02, GRIFF);
    K.hindLinie(O(0, 0), O(w, 0), 0.1, y - 1, y + 2, 0.2);
  }

  /** grüner Maschendraht: 1 m hoch, runde Pfosten, Spanndraht oben, in der Mitte und unten, Streben an den Enden */
  const gruenerZaun = (pts, { anfang = true, ende = true } = {}) => {
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[k + 1], ya = H(...a);
      if ((k > 0 || anfang) && (b || ende)) { K.stange([a[0], ya - 0.3, a[1]], [a[0], ya + 1.06, a[1]], 0.021, GRUEN, { n: 6 }); }
      if (!b) break;
      feld(gruen, a, b, 1.0, 0.03, RAUTE);
      for (const h of [0.05, 0.52, 0.99]) K.stange([a[0], ya + h, a[1]], [b[0], H(...b) + h, b[1]], 0.0035, GRUEN, { n: 3, enden: false });
    }
    for (const [i, j, da] of [[0, 1, anfang], [pts.length - 1, pts.length - 2, ende]]) {
      if (!da) continue;
      const a = pts[i], b = pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = [a[0] + (b[0] - a[0]) / l * 0.95, a[1] + (b[1] - a[1]) / l * 0.95];
      K.stange([a[0], H(...a) + 0.88, a[1]], [c[0], H(...c) - 0.1, c[1]], 0.016, GRUEN, { n: 5 });
    }
  };
  const west = P(GRUEN_WEST);
  gruenerZaun([...felder([...GRUEN_NR9, west[0], west[1]]), ...glatt(west.slice(1)).slice(1)]);
  // die Gartengrenze stößt an den Zaun am Weg: Ende genau auf dessen Linie
  {
    const [a, b] = [west[1], west[2]], [c, d] = GRUEN_GARTEN.slice(1), rx = b[0] - a[0], rz = b[1] - a[1], ux = d[0] - c[0], uz = d[1] - c[1];
    const m = ((a[0] - c[0]) * rz - (a[1] - c[1]) * rx) / (ux * rz - uz * rx);
    gruenerZaun(felder([...GRUEN_GARTEN, [c[0] + ux * m, c[1] + uz * m]]), { ende: false });
  }
  gruenerZaun(glatt(P(GRUEN_OST)), { anfang: false });
  gruenerZaun(felder([wegW[0], ...GRUEN_KIRCHE]), { anfang: false });

  for (let i = 0; i < KW.n.length; i += 3) {
    const n = KW.n, x = n[i] * 0.4, y = n[i + 1] * 0.4 + 0.8, z = n[i + 2] * 0.4, l = Math.hypot(x, y, z);
    n[i] = x / l; n[i + 1] = y / l; n[i + 2] = z / l;
  }
  for (const [teil, mat, name, schatten] of [[weg, matP, 'heldwegPflaster', false], [K, matK, 'heldwegTeile', true], [KW, matK, 'heldwegPfostenWeiss', true], [weiss, matW, 'heldwegZaunWeiss', false], [gruen, matG, 'heldwegZaunGruen', false]]) {
    const m = teil.mesh(mat); if (!m) continue;
    m.name = name; m.castShadow = schatten; m.receiveShadow = true;
    group.add(m);
  }
  group.userData.dispose = () => {
    for (const m of group.children) m.geometry.dispose();
    for (const m of [matP, matK, matW, matG]) m.dispose();
    for (const t of [texP, texW, texG]) t.dispose();
  };
  return { group, obstacles: K.obstacles };
}
