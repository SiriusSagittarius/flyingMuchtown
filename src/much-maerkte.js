/**
 * REWE, ALDI und Rossmann in Much (Sven, 23.12.2026: „auch die fassaden von rewe und rossman und aldi die bilder sind bei von
 * mir zu finden“).
 *
 * Im LoD2 ist Wahnbachtalstraße 3 ein einziger Klotz, und Rossmann (Nr. 5) hat dort ein Satteldach, das es nicht gibt. Hier
 * stehen beide so, wie sie sind: Grundrisse und Dachflächen im 3D-Modell des Landes gemessen (Geobasis NRW, frei nutzbar),
 * Fenster, Türen, Holz und Schilder aus Svens drei Bildern abgelesen. Was auf keinem Bild zu sehen ist (Nord- und Ostseite,
 * Hof, Dachwohnungen von hinten), ist schlicht gehalten. Schriftzüge stehen in einfacher Schrift in den passenden Farben da,
 * keine nachgezeichneten Logos (wie an der Aral-Tankstelle).
 *
 * Ablauf (nrw-level.js): maerkteGelaende senkt den Boden unter Rossmann (das Geländemodell hat dort das begrünte Dach),
 * maerkteUmbauen tauscht die LoD2-Klötze gegen fertige Wände, Dächer und Öffnungen, marktZeichnen legt sie in den Puffer der
 * Kachel (kein eigener Draw-Call), buildMaerkte stellt Schilder, Fahnen, Balken, Rinnen und Hecken dazu (zwei Draw-Calls).
 * Klappt der Umbau nicht, bleibt der alte Klotz mit der gemalten Front aus much-shops.js stehen.
 *
 * Koordinaten: x = Osten, z = Süden, y = Höhe. Eine Wand läuft von a nach b, von außen gesehen von links nach rechts; u = Meter ab a.
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=3';
import { Kleinteile, farbe, plus } from './much-kleinteile.js?v=1';
import { blatt, zufall, oeffnung, GLAS, MILCH } from './much-fassaden.js?v=6';

const h = (m) => -22.2 + m;            // Höhe über dem Parkplatz von REWE und ALDI
const hr = (m) => -21.4 + m;           // Höhe über dem Parkplatz von Rossmann
const HOF = -17.8;                     // Garten auf dem Erdgeschoss zwischen den Hallen

/** Ebene durch drei Punkte [x, z, y] → Höhe über (x, z) */
function ebene([ax, az, ay], [bx, bz, by], [cx, cz, cy]) {
  const ux = bx - ax, uz = bz - az, uy = by - ay, vx = cx - ax, vz = cz - az, vy = cy - ay, d = ux * vz - uz * vx;
  const gx = (uy * vz - uz * vy) / d, gz = (ux * vy - uy * vx) / d;
  return Object.assign((x, z) => ay + gx * (x - ax) + gz * (z - az), { gx, gz });
}
const flach = (y) => Object.assign(() => y, { gx: 0, gz: 0 });

/** Achsenkreuz einer Wand: auf(u, y, d) = u Meter ab a, Höhe y, d Meter vor der Wand; n = nach außen */
function rahmen(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), rx = (b[0] - a[0]) / L, rz = (b[1] - a[1]) / L, n = [-rz, 0, rx];
  return { L, rx, rz, n, auf: (u, y, d = 0) => [a[0] + rx * u + n[0] * d, y, a[1] + rz * u + n[2] * d] };
}

// ---------------------------------------------------------------------------------------------------------------
// Maße
// ---------------------------------------------------------------------------------------------------------------
/** Dachflächen, je drei Punkte [x, z, y]. A = Halle an der Straße, Q = ihr Quergiebel, B = Halle am Parkplatz, V = Windfang,
 *  C = Halle über ALDI, E = Haus im Hof, SP = Streifen zwischen B und C. */
const DACH = {
  AW: ebene([597, 43.2, -15.91], [611.75, 48.5, -11.65], [595, 96.6, -11.49]),
  AO: ebene([611.75, 48.5, -13.82], [622, 52.5, -16.64], [605.5, 100, -16.80]),
  QN: ebene([592.25, 55.25, -15.18], [600.25, 63.6, -13.2], [590.5, 60.1, -13.15]),
  QS: ebene([589, 65.5, -15.55], [590.5, 60.1, -13.2], [600.25, 63.6, -13.2]),
  BS: ebene([577.25, 99.75, -10.83], [607, 110.25, -10.82], [572.25, 114.85, -17.70]),
  BN: ebene([578.5, 96.5, -14.73], [606.75, 106.25, -14.90], [577.75, 99.4, -13.69]),
  VW: ebene([600.5, 119.4, -15.39], [595, 124, -17.12], [598.5, 125.5, -15.49]),
  VO: ebene([600.5, 119.4, -15.3], [601.75, 127, -17.11], [598.5, 125.5, -15.49]),
  CS: ebene([608.4, 112.25, -10.66], [635.85, 113, -10.61], [607.9, 127.5, -17.04]),
  CN: ebene([608.65, 108.5, -12.46], [632.75, 109.25, -12.47], [608.65, 111.5, -12.24]),
  CO: ebene([632.75, 109.5, -14.32], [635.8, 109.7, -14.55], [632.75, 112.8, -13.47]),
  EW: ebene([618.25, 72.5, -14.48], [625, 72.85, -13.96], [617.4, 101.4, -14.49]),
  EO: ebene([626.75, 73, -10.80], [636, 73.15, -12.07], [636.25, 101, -12.28]),
  SP: ebene([606, 112, -12.1], [608, 112, -12.1], [606, 124.4, -17.06]),
};

/** Wände: [links, rechts] von außen gesehen */
const WAND = {
  aStr: [[598.40, 45.01], [581.99, 90.75]], aNord: [[620.75, 53.03], [598.40, 45.01]], aSued: [[581.99, 90.75], [604.80, 98.99]],
  aOst: [[604.80, 98.99], [620.75, 53.03]], aStufe: [[595.12, 95.49], [611.11, 49.57]],
  qNord: [[594.23, 56.64], [592.70, 56.09]], qWest: [[592.70, 56.09], [589.73, 64.35]], qSued: [[589.73, 64.35], [591.26, 64.91]],
  gUnten: [[582.35, 90.88], [579.84, 97.79]], gOben: [[583.95, 91.46], [581.44, 98.37]], gHof: [[606.30, 107.10], [604.80, 98.99]],
  bWest: [[579.51, 97.67], [573.92, 113.27]], bSued: [[573.92, 113.27], [596.90, 121.50]], bVorn: [[602.34, 123.44], [605.68, 124.64]],
  bOst: [[605.70, 124.64], [606.43, 107.17]], bNord: [[606.43, 107.17], [579.51, 97.67]], bStufe: [[606.30, 110.37], [578.48, 100.55]],
  vWest: [[596.90, 121.50], [595.96, 124.11]], vorn: [[595.96, 124.11], [601.41, 126.05]], vOst: [[601.41, 126.05], [602.34, 123.44]],
  spalt: [[605.72, 124.19], [608.50, 124.20]],
  cWest: [[608.62, 109.30], [608.42, 126.17]], cNord: [[634.66, 109.90], [608.62, 109.30]], cOst: [[634.13, 126.95], [634.66, 109.90]],
  cSued: [[608.42, 126.17], [634.13, 126.95]], cStufe: [[634.55, 113.26], [608.58, 112.56]],
  eWest: [[618.50, 73.20], [617.90, 100.90]], eSued: [[617.90, 100.90], [643.51, 101.25]], eNord: [[635.60, 73.80], [618.50, 73.20]],
  eOst: [[635.80, 88.70], [635.60, 73.80]], eNord2: [[640.00, 90.17], [635.80, 88.70]], eOst2: [[643.51, 101.25], [640.00, 90.17]],
  eStufe: [[626.90, 73.49], [625.90, 101.00]],
  rFront: [[554.92, 69.95], [561.50, 50.28]], rLaden: [[557.16, 63.27], [557.07, 48.87]], rSued: [[515.19, 70.21], [554.92, 69.95]],
};

/** Umriss von Wahnbachtalstraße 3 wie im LoD2 (im Uhrzeigersinn, die Straßenseite zuerst nach Norden) */
const MARKT = [[579.51, 97.67], [579.84, 97.79], [582.35, 90.88], [581.99, 90.75], [591.26, 64.91], [589.73, 64.35], [592.70, 56.09],
  [594.23, 56.64], [598.40, 45.01], [628.50, 55.83], [629.06, 55.45], [636.32, 65.63], [634.13, 66.89], [640.00, 77.41], [637.69, 78.39],
  [642.43, 89.46], [640.00, 90.17], [643.51, 101.25], [643.86, 101.26], [643.85, 101.79], [634.92, 101.58], [634.13, 126.84],
  [634.13, 126.95], [608.42, 126.17], [608.42, 126.06], [608.50, 124.20], [605.72, 124.19], [605.68, 124.64], [602.34, 123.44],
  [601.41, 126.05], [595.96, 124.11], [596.90, 121.50], [573.92, 113.27]];
/** Decke des Erdgeschosses: wie MARKT, am Durchgang aber nur bis zur oberen Wand (davor liegt der Balkon) */
const DECKE = [MARKT[0], [581.44, 98.37], [583.95, 91.46], ...MARKT.slice(3)];
/** ALDI-Vorbau mit Flachdach und sein Vordach an der Ecke (gegen den Uhrzeigersinn, ab der Nordwestecke) */
const ALDI = [[608.42, 126.06], [605.34, 134.68], [609.86, 136.29], [609.25, 138.06], [622.58, 138.47], [622.50, 140.97], [633.74, 141.30], [634.16, 126.84]];
const ALDI_VORDACH = [[605.34, 134.68], [609.86, 136.29], [609.25, 138.06], [608.49, 140.69], [603.77, 139.02]];
/** Rossmann: Laden wie im LoD2 (im Uhrzeigersinn); davor bis zur Front WAND.rFront der überdachte Eingang */
const ROSSMANN = [[515.13, 62.09], [516.39, 62.06], [516.36, 59.30], [521.11, 59.30], [521.04, 47.89], [529.54, 47.80], [529.69, 46.16],
  [535.90, 46.10], [535.91, 47.77], [553.15, 47.63], [557.07, 48.87], [557.16, 63.27], [554.92, 69.95], [515.19, 70.21]];
const EINGANG = [[557.16, 63.27], [557.07, 48.87], [561.50, 50.28]];

/** Solarfelder je Dachfläche (aus dem 3D-Modell abgelesen) */
const SOLAR = [
  ['AW', [[597.6, 45], [603.6, 46.2], [601, 54.5], [595.25, 52.5]], [[603.85, 46.4], [610.75, 48.75], [607.75, 59], [601, 56.5]],
    [[602.5, 59.25], [607.4, 60.75], [602.35, 72.5], [595.5, 70.5]], [[589.5, 68.5], [594.9, 70], [591.25, 81], [585.25, 79.25]],
    [[595.35, 70.5], [602.1, 72.75], [598.25, 84.5], [591.6, 81.25]], [[585, 80], [591, 82.25], [587.6, 92.25], [581.25, 90]],
    [[591.35, 82.5], [598, 85], [594.75, 94.75], [588, 92.25]]],
  ['AO', [[611.9, 48.75], [621.65, 52.5], [618.1, 63], [608.4, 59.25]], [[608.25, 60], [618, 63.5], [613.5, 76.25], [603.5, 72.5]],
    [[603.25, 73.5], [613.25, 77], [609, 88], [599, 84.75]], [[598.75, 85.5], [608.75, 88.75], [605.75, 99], [595.25, 95.25]]],
  ['BS', [[578.25, 101.25], [594.25, 106.75], [593, 113.25], [576, 107.5]], [[575.75, 108], [592.75, 113.75], [590.25, 119.75], [573.75, 114]],
    [[595, 107], [605, 110.5], [603, 116.5], [593.5, 113.25]], [[593.25, 114], [602.75, 117], [602.1, 119.25], [595.5, 117], [593.75, 121.5], [591, 120]]],
  // Südhang von C um die beiden Dachfenster und den Einschnitt herum
  ['CS', [[608.75, 112.75], [634.25, 113.25], [634.1, 119.4], [608.7, 119.4]], [[608.7, 119.5], [617.3, 119.5], [617.3, 122.7], [608.65, 122.7]],
    [[624.2, 119.5], [634.1, 119.5], [634, 122.7], [624.2, 122.7]], [[614.8, 122.8], [634, 122.8], [633.75, 128.2], [614.8, 127.5]]],
];
const SOLAR_ALDI = [[[608.75, 132], [620.5, 132.25], [620.25, 137.5], [611.25, 137.25], [611.25, 135.5], [608.75, 135.25]],
  [[621.35, 132.25], [633, 132.6], [632.75, 137.75], [630.5, 139.5], [626, 139.5], [626, 137.5], [623.75, 137.5], [621.35, 135.75]]];

// ---------------------------------------------------------------------------------------------------------------
// Bilder für das Fassaden-Array (Ebenen dach_* und die letzten oeff_* in nrw-level.js, je 256 × 256)
// ---------------------------------------------------------------------------------------------------------------
const BLECH_BEZUG = '#d3d7da';
/** Trapezblech, Rippen alle 30 cm, 1,5 m je Kachel. Fast weiß: die Farbe kommt aus dem Ton. */
function blechBild() {
  const [c, g] = blatt(), P = c.width, b = P / 5;
  g.fillStyle = '#d6dadd'; g.fillRect(0, 0, P, P);
  for (let i = 0; i < 5; i++) {
    const x = i * b;
    g.fillStyle = '#eef1f3'; g.fillRect(x + 14, 0, 17, P);
    g.fillStyle = '#f9fafb'; g.fillRect(x + 11, 0, 3, P);
    g.fillStyle = '#9da5ab'; g.fillRect(x + 31, 0, 4, P);
    g.fillStyle = '#c3c9cd'; g.fillRect(x + 35, 0, 5, P);
  }
  return c;
}

/** Dachbegrünung, 4 m je Kachel, nahtlos. */
function grasBild(rnd) {
  const [c, g] = blatt(), P = c.width;
  g.fillStyle = '#6c804c'; g.fillRect(0, 0, P, P);
  for (let i = 0; i < 4200; i++) {
    const l = rnd(), x = rnd() * P, y = rnd() * P, d = i < 90 ? 10 + rnd() * 22 : 1 + rnd() * 2.6, a = i < 90 ? 0.09 : 0.2 + rnd() * 0.25;
    g.fillStyle = l < 0.45 ? `rgba(58,80,36,${a.toFixed(2)})` : l < 0.8 ? `rgba(140,160,92,${a.toFixed(2)})` : `rgba(158,142,98,${a.toFixed(2)})`;
    for (const ox of [0, -P]) for (const oy of [0, -P]) g.fillRect(x + ox, y + oy, d, d);
  }
  return c;
}

/** Solarmodule, 2 × 2 Stück je Kachel (2 m × 3,3 m). */
function solarBild() {
  const [c, g] = blatt(), P = c.width, b = P / 2;
  g.fillStyle = '#a9b1b9'; g.fillRect(0, 0, P, P);
  for (const mx of [0, b]) for (const my of [0, b]) {
    const x = mx + 2.5, y = my + 2, w = b - 5, t = b - 4, v = g.createLinearGradient(x, y, x + w, y + t);
    v.addColorStop(0, '#2b3449'); v.addColorStop(0.5, '#20283a'); v.addColorStop(1, '#1a2130');
    g.fillStyle = v; g.fillRect(x, y, w, t);
    g.fillStyle = 'rgba(150,168,196,0.17)';
    for (let i = 1; i < 6; i++) g.fillRect(x + w * i / 6, y, 1, t);
    for (let i = 1; i < 10; i++) g.fillRect(x, y + t * i / 10, w, 0.8);
  }
  return c;
}

/**
 * Verglasung von b × ho Metern. spalten = Breiten der Scheiben im Verhältnis, quer = Höhen der Querriegel ab Unterkante.
 * o: milch (true oder Nummern der matten Spalten), innen(q, x, y, w, t) malt hinter eine Scheibe, drauf(q) malt zum Schluss
 */
const verglasung = (b, ho, spalten, quer = [], o = {}) => oeffnung(b, ho, (q) => {
  const ra = 0.07, sp = 0.055, summe = spalten.reduce((s, v) => s + v, 0), frei = b - 2 * ra - sp * (spalten.length - 1);
  const reihen = [ra, ...quer.slice().sort((a, c) => c - a).flatMap((y) => [ho - y - sp / 2, ho - y + sp / 2]), ho - ra];
  q.fest(0, 0, b, ho);
  let x = ra;
  spalten.forEach((v, i) => {
    const w = frei * v / summe, matt = o.milch === true || (Array.isArray(o.milch) && o.milch.includes(i));
    for (let k = 0; k < reihen.length; k += 2) {
      const y = reihen[k], t = reihen[k + 1] - y;
      q.glas(x, y, w, t, matt ? MILCH : GLAS);
      if (o.innen) o.innen(q, x, y, w, t);
    }
    x += w + sp;
  });
  if (o.drauf) o.drauf(q);
});

/** Hinter dem Schaufenster: Regale mit Ware, oben Lampen. */
const verkaufsraum = (rnd) => (q, x, y, w, t) => {
  const drin = (yy, tt) => yy > y + 0.02 && yy + tt < y + t - 0.02;
  for (const m of [0.45, 0.85, 1.25, 1.65]) {                                  // Regalbretter, Höhe ab Boden
    const yy = q.h - m;
    if (!drin(yy, 0.03)) continue;
    q.dahinter(x + 0.05, yy, w - 0.1, 0.03, 'rgba(214,206,186,0.35)');
    for (let s = x + 0.08; s < x + w - 0.16; s += 0.11 + rnd() * 0.08) {
      const t0 = 0.12 + rnd() * 0.15, f = ['190,70,55', '225,190,80', '90,140,90', '80,115,165', '220,215,200'][(rnd() * 5) | 0];
      if (drin(yy - t0, t0)) q.dahinter(s, yy - t0, 0.08, t0, `rgba(${f},0.38)`);
    }
  }
  for (let s = x + 0.12; s < x + w - 0.3; s += 0.62) {
    const yy = q.h - 2.32;
    if (drin(yy, 0.05)) q.dahinter(s, yy, 0.34, 0.05, 'rgba(255,246,222,0.75)');
  }
};

/** Bilder für das Fassaden-Array: { dach_…, oeff_… } als { image }. */
export function maerkteTexturen() {
  const rnd = zufall(590126), innen = verkaufsraum(rnd);
  const bilder = {
    dach_blech: blechBild(),
    dach_gras: grasBild(rnd),
    dach_solar: solarBild(),
    oeff_band: verglasung(4.2, 0.8, [1, 2, 1]),
    oeff_bandmilch: verglasung(4.2, 0.8, [1, 2, 1], [], { milch: [0, 1] }),
    oeff_schlitz: verglasung(0.5, 2.8, [1], [], { milch: true }),
    oeff_hoch: verglasung(0.6, 5.3, [1], [1.32, 2.65, 3.98]),
    oeff_raster: verglasung(5.4, 2.0, [1, 1, 1, 1, 1, 1], [1.0]),
    oeff_schau: verglasung(4.0, 2.9, [1, 1, 1], [2.45], { innen }),
    oeff_schaumilch: verglasung(4.58, 2.86, [1, 1.1, 1.1, 1], [0.95, 2.15], { milch: true }),
    oeff_ladentuer: verglasung(2.1, 2.45, [1, 1], [], { innen, drauf: (q) => {
      for (const y of [1.0, 1.42]) for (let x = 0.16; x < 1.95; x += 0.16) if (Math.abs(x - 1.03) > 0.08) q.dahinter(x, q.h - y, 0.07, 0.05, 'rgba(255,255,255,0.7)');
      for (const x of [0.9, 1.15]) q.fest(x, q.h - 1.55, 0.03, 0.95, '#c9ced2');
    } }),
  };
  return Object.fromEntries(Object.entries(bilder).map(([k, image]) => [k, { image }]));
}

// ---------------------------------------------------------------------------------------------------------------
// Wände, Dächer und Öffnungen sammeln
// ---------------------------------------------------------------------------------------------------------------
/** Farbe → Ton, mit dem eine Kachel der mittleren Farbe bezug genau diese Farbe zeigt */
function ton(hex, bezug) {
  const c = farbe(hex), r = farbe(bezug), k = (a, b) => Math.min(1.1, a / b);
  return c.setRGB(k(c.r, r.r), k(c.g, r.g), k(c.b, r.b), THREE.LinearSRGBColorSpace);
}

class Bau {
  /** ebeneNr(name) = Nummer im Fassaden-Array, schnitt(p, y, oben) = Teil eines Wandvielecks über oder unter der Höhe y */
  constructor(ebeneNr, schnitt) {
    this.nr = (name) => { const n = ebeneNr(name); if (n < 0) throw new Error('Fassaden-Ebene fehlt: ' + name); return n; };
    this.schnitt = schnitt;
    this.flaechen = [];
    this.platten = [];
  }

  stoff(name, m, hex, bezug, m2 = m) { return { nr: this.nr(name), m, m2, ton: ton(hex, bezug) }; }
  putz(hex) { return this.stoff('gaube_putz', 3, hex, '#f3f0e9'); }
  holz(hex) { return this.stoff('gaube_brett', 2, hex, '#e4e1da'); }
  blech(hex) { return this.stoff('dach_blech', 1.5, hex, BLECH_BEZUG); }

  /** Ebenes Vieleck [[x, y, z], …], n = Seite, die man sieht, uv(x, y, z) → Bildkoordinaten */
  vieleck(p, n, st, uv) { this.flaechen.push([p.flat(), n, uv, st.ton, st.nr]); }

  /** Waagrechte Fläche in der Höhe y, Ecken [x, z] */
  platz(ecken, y, st, n = 1) { this.vieleck(ecken.map(([x, z]) => [x, y, z]), [0, n, 0], st, (x, _, z) => [x / st.m, z / st.m]); }

  /**
   * Wand von a nach b ab der Höhe unten. oben = Wandkrone: Höhe, Dachebene oder Stücke [[u0, u1, Höhe oder Dachebene], …].
   * zonen von unten nach oben: [[bis zu dieser Höhe, Stoff], …], die letzte bis Infinity. → Achsenkreuz der Wand
   */
  wand(a, b, unten, oben, zonen) {
    const W = rahmen(a, b), krone = [];
    for (const [u0, u1, f] of Array.isArray(oben) ? oben : [[0, W.L, oben]]) for (const u of [u0, u1]) {
      const q = W.auf(u, 0), y = typeof f === 'number' ? f : f(q[0], q[2]), l = krone[krone.length - 1];
      if (!l || Math.hypot(l[0] - u, l[1] - y) > 0.02) krone.push([u, y]);
    }
    let rest = [[krone[0][0], unten], [krone[krone.length - 1][0], unten], ...krone.slice().reverse()].flatMap(([u, y]) => W.auf(u, y));
    for (const [bis, st] of zonen) {
      const teil = bis === Infinity ? rest : this.schnitt(rest, bis, false);
      if (teil.length >= 9) this.flaechen.push([teil, W.n, (x, y, z) => [(x * W.rx + z * W.rz) / st.m, y / st.m2], st.ton, st.nr]);
      if (bis === Infinity) break;
      rest = this.schnitt(rest, bis, true);
      if (rest.length < 9) break;
    }
    return W;
  }

  /** Fenster oder Tür in einer Wand: u0…u1 breit, y0…y1 hoch. bild = Ebene, rahmenTon = Farbe von Rahmen und Tür, tief = Laibung */
  loch(W, u0, y0, u1, y1, bild, rahmenTon, { tief = 0.12, bank = false } = {}) {
    const s = bank ? 0.05 : 0, v = -s / (y1 - y0);
    this.platten.push([[W.auf(u0, y0 - s), W.auf(u1, y0 - s), W.auf(u1, y1), W.auf(u0, y1)], [[0, v], [1, v], [1, 1], [0, 1]], W.n, rahmenTon, this.nr(bild), tief]);
  }

  /** Dasselbe als Vieleck [[u, y], …] (nach außen gewölbt): das Bild füllt sein umschließendes Rechteck. */
  lochForm(W, form, bild, rahmenTon, tief = 0.08) {
    const u = form.map((p) => p[0]), y = form.map((p) => p[1]), u0 = Math.min(...u), y0 = Math.min(...y), b = Math.max(...u) - u0, t = Math.max(...y) - y0;
    this.platten.push([form.map(([a, c]) => W.auf(a, c)), form.map(([a, c]) => [(a - u0) / b, (c - y0) / t]), W.n, rahmenTon, this.nr(bild), tief]);
  }

  /** Brett, Blende oder Kasten vor einer Wand: u0…u1, y0…y1, vor Meter dick */
  leiste(W, u0, u1, y0, y1, vor, st) {
    const q = (u, y) => W.auf(u, y, vor), w = (u, y) => W.auf(u, y), r = [W.rx, 0, W.rz], l = [-W.rx, 0, -W.rz];
    this.vieleck([q(u0, y0), q(u1, y0), q(u1, y1), q(u0, y1)], W.n, st, (x, y, z) => [(x * W.rx + z * W.rz) / st.m, y / st.m2]);
    const uv = (x, y, z) => [(x + z) / st.m, y / st.m2];
    this.vieleck([w(u0, y1), w(u1, y1), q(u1, y1), q(u0, y1)], [0, 1, 0], st, uv);
    this.vieleck([w(u0, y0), w(u1, y0), q(u1, y0), q(u0, y0)], [0, -1, 0], st, uv);
    this.vieleck([w(u0, y0), q(u0, y0), q(u0, y1), w(u0, y1)], l, st, uv);
    this.vieleck([w(u1, y0), q(u1, y0), q(u1, y1), w(u1, y1)], r, st, uv);
  }

  /** Dachplatte: Ecken [x, z] auf der Ebene f, d dick. s = { oben, unten, kante } */
  dach(ecken, f, d, s) {
    const g = Math.hypot(f.gx, f.gz), c = Math.sqrt(1 + g * g), hx = g > 1e-3 ? f.gx / g : 0, hz = g > 1e-3 ? f.gz / g : 1;   // waagrecht bergauf
    const O = ecken.map(([x, z]) => [x, f(x, z), z]), U = O.map(([x, y, z]) => [x, y - d, z]), n = [-f.gx / c, 1 / c, -f.gz / c];
    const uv = (st) => (x, _, z) => [(z * hx - x * hz) / st.m, (x * hx + z * hz) * c / st.m2];
    this.vieleck(O, n, s.oben, uv(s.oben));
    this.vieleck(U, n.map((v) => -v), s.unten, uv(s.unten));
    const um = Math.sign(inhalt(ecken));
    ecken.forEach((p, i) => {
      const j = (i + 1) % ecken.length, dx = ecken[j][0] - p[0], dz = ecken[j][1] - p[1], l = Math.hypot(dx, dz);
      if (l < 0.05) return;
      this.vieleck([O[i], O[j], U[j], U[i]], [um * dz / l, 0, -um * dx / l], s.kante, (x, y, z) => [(x * dx + z * dz) / l / s.kante.m, y / s.kante.m2]);
    });
  }

  /** Schmaler Rand um ein Flachdach (Ecken [x, z]): außen, oben und innen */
  dachrand(ring, y0, y1, aussen, innen, st) {
    const n = ring.length, um = Math.sign(inhalt(ring));
    const nach = ring.map((p, i) => { const q = ring[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [um * (q[1] - p[1]) / l, -um * (q[0] - p[0]) / l]; });
    const ecke = (i, d) => { const a = nach[(i + n - 1) % n], b = nach[i], k = d / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [ring[i][0] + (a[0] + b[0]) * k, ring[i][1] + (a[1] + b[1]) * k]; };
    const P = (p, y) => [p[0], y, p[1]];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, m = nach[i], A = ecke(i, aussen), B = ecke(j, aussen), C = ecke(j, -innen), D = ecke(i, -innen);
      const uv = (x, y, z) => [(z * m[0] - x * m[1]) / st.m, (y + x * m[0] + z * m[1]) / st.m2];
      this.vieleck([P(A, y0), P(B, y0), P(B, y1), P(A, y1)], [m[0], 0, m[1]], st, uv);
      this.vieleck([P(A, y1), P(B, y1), P(C, y1), P(D, y1)], [0, 1, 0], st, uv);
      this.vieleck([P(D, y0), P(C, y0), P(C, y1), P(D, y1)], [-m[0], 0, -m[1]], st, uv);
    }
  }

  /** Solarmodule auf einer Dachfläche, eine Handbreit darüber (die Ebene dach_solar holt der Shader noch etwas näher). */
  solar(ecken, f, st) {
    const g = Math.hypot(f.gx, f.gz), c = Math.sqrt(1 + g * g), hx = g > 1e-3 ? f.gx / g : 0, hz = g > 1e-3 ? f.gz / g : 1;
    const U = (x, z) => z * hx - x * hz, V = (x, z) => (x * hx + z * hz) * c;
    const u0 = Math.min(...ecken.map(([x, z]) => U(x, z))), v0 = Math.min(...ecken.map(([x, z]) => V(x, z)));
    this.vieleck(ecken.map(([x, z]) => [x, f(x, z) + 0.08, z]), [-f.gx / c, 1 / c, -f.gz / c], st, (x, _, z) => [(U(x, z) - u0) / st.m, (V(x, z) - v0) / st.m2]);
  }

  /** Quader mit vier Wänden → { n, o, s, w } zum Einsetzen der Fenster */
  kasten(x0, x1, z0, z1, y0, y1, st) {
    const z = [[Infinity, st]];
    return { n: this.wand([x1, z0], [x0, z0], y0, y1, z), o: this.wand([x1, z1], [x1, z0], y0, y1, z), s: this.wand([x0, z1], [x1, z1], y0, y1, z), w: this.wand([x0, z0], [x0, z1], y0, y1, z) };
  }

  fertig() {
    for (const [p] of this.flaechen) if (!p.every(Number.isFinite)) throw new Error('Wand oder Dach ohne Maß');
    for (const [p] of this.platten) if (!p.flat().every(Number.isFinite)) throw new Error('Öffnung ohne Maß');
    return { flaechen: this.flaechen, platten: this.platten };
  }
}

/** Fläche eines Umrisses [[x, z], …], das Vorzeichen zeigt die Laufrichtung */
const inhalt = (ring) => ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const rechteck = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

const BLAU = farbe('#1f2a4d'), ANTHRAZIT = farbe('#3a3f45'), WEISS = farbe('#f4f4f1');

// ---------------------------------------------------------------------------------------------------------------
// REWE und ALDI
// ---------------------------------------------------------------------------------------------------------------
/** → Körper für Kollision und Baumverbot: [{ ring, y0, y1 }], der erste ist das Erdgeschoss */
function reweBauen(B) {
  const D = 0.28, D2 = 0.22, bis = (f, d = D) => (x, z) => f(x, z) - d;          // Wandkrone = Unterseite des Dachs
  const creme = B.putz('#e9dfc4'), hell = B.putz('#ece8dc'), weiss = B.putz('#f4f2ec'), sockel = B.putz('#5d646b'), brett = B.holz('#4a3020');
  const kies = B.putz('#bdb9ae'), grau = B.putz('#8b9197'), dunkel = B.putz('#3d434a');
  const dach = { oben: B.blech('#7b8a96'), unten: B.holz('#e2d9c0'), kante: B.putz('#6d7a86') };
  const solar = B.stoff('dach_solar', 2, '#ffffff', '#ffffff', 3.3), gras = B.stoff('dach_gras', 4, '#ffffff', '#ffffff');
  const halle = (s = 0.53) => [[h(s), sockel], [h(3.78), creme], [Infinity, brett]], putz = (s = 0.53) => [[h(s), sockel], [Infinity, creme]];
  const nur = (st) => [[Infinity, st]];

  // ---------- Halle A an der Straße ----------
  B.wand(...WAND.aStr, -24, [[0, 12.35, bis(DACH.AW)]], halle());
  B.wand(...WAND.aStr, -24, [[42.8, 48.59, bis(DACH.AW)]], putz());                                // Ecke am Durchgang: Putz bis zum Dach
  const A = B.wand(...WAND.aStr, -24, [[21.14, 42.8, bis(DACH.AW)]], halle());
  const schmal = (u, b, y0, y1, bild) => B.loch(A, u, h(y0), u + b, h(y1), bild, BLAU);
  const paar = (u) => { for (const k of [0, 1.02]) { schmal(u + k, 0.49, 0.15, 2.95, 'oeff_schlitz'); schmal(u + k, 0.49, 4.7, 5.65, 'oeff_klein'); } };
  const band = (u, bild = 'oeff_band') => schmal(u, 4.2, 2.15, 2.95, bild);
  const tuer = (u) => { schmal(u, 0.41, 0.2, 2.97, 'oeff_schlitz'); schmal(u, 0.41, 4.8, 5.7, 'oeff_klein'); };
  paar(25.05); band(26.88, 'oeff_bandmilch'); band(31.46); tuer(36.04); tuer(37.17); band(38.03, 'oeff_bandmilch');
  for (const u of [43.04, 46.44]) schmal(u, 0.6, 0.3, 5.6, 'oeff_hoch');
  paar(1.6); band(3.5, 'oeff_bandmilch'); band(8.0);                                               // Nordende: auf keinem Bild, dasselbe Muster
  B.leiste(A, 47.7, 48.59, h(0.53), -15.75, 0.05, brett);                                          // Eckbrett
  // Quergiebel über dem Vorsprung
  const Q = B.wand(...WAND.qWest, -24, [[0, 4.36, bis(DACH.QN, D2)], [4.36, 8.78, bis(DACH.QS, D2)]], putz());
  B.wand(...WAND.qNord, -24, bis(DACH.QN, D2), putz());
  B.wand(...WAND.qSued, -24, bis(DACH.QS, D2), putz());
  for (const u of [2.75, 5.5]) { B.loch(Q, u, h(0.2), u + 0.5, h(2.95), 'oeff_schlitz', BLAU); B.loch(Q, u, h(4.2), u + 0.5, h(6.9), 'oeff_schlitz', BLAU); }
  // Giebel im Norden und Süden: im First ein Versatz von gut zwei Metern, die Straßenseite ist höher
  B.wand(...WAND.aNord, -25.6, [[0, 10.24, bis(DACH.AO)], [10.24, 23.75, bis(DACH.AW)]], halle());
  B.wand(...WAND.aSued, -24, [[0, 13.96, bis(DACH.AW)], [13.96, 24.25, bis(DACH.AO)]], halle());
  B.wand(...WAND.aOst, HOF - 0.1, bis(DACH.AO), nur(creme));
  const F = B.wand(...WAND.aStufe, -14.3, bis(DACH.AW), nur(brett));
  {   // Module auch auf der senkrechten Stufe
    const y = (u) => { const p = F.auf(u, 0); return DACH.AO(p[0], p[2]) + 0.14; };
    B.vieleck([F.auf(0.8, y(0.8), 0.06), F.auf(47.8, y(47.8), 0.06), F.auf(47.8, y(47.8) + 1.65, 0.06), F.auf(0.8, y(0.8) + 1.65, 0.06)], F.n, solar,
      (x, yy, z) => [(x * F.rx + z * F.rz) / 2, (yy - DACH.AO(x, z) - 0.14) / 3.3]);
  }
  B.dach([[597, 43.2], [611.75, 48.5], [595, 96.6], [580, 91], [589.54, 64.17], [591.29, 64.82], [600.25, 63.6], [594.20, 56.73], [592.42, 56.10]], DACH.AW, D, dach);
  B.dach([[611.45, 48.4], [622, 52.5], [605.5, 100], [594.7, 96.5]], DACH.AO, D, dach);
  B.dach([[592.25, 55.25], [594.88, 56.2], [600.25, 63.6], [590.5, 60.1]], DACH.QN, D2, dach);
  B.dach([[589, 65.5], [590.5, 60.1], [600.25, 63.6], [590.16, 65.92]], DACH.QS, D2, dach);

  // ---------- Durchgang G zwischen A und B: unten Putz, darüber ein Balkon mit Holzbrüstung ----------
  const G1 = B.wand(...WAND.gUnten, -24, -18.45, putz(0.2));
  B.loch(G1, 0.75, h(0.05), 1.65, h(2.75), 'oeff_glastuer1', BLAU);
  B.loch(G1, 5.6, h(0.15), 6.1, h(2.9), 'oeff_schlitz', BLAU);
  B.platz([...WAND.gUnten, WAND.gOben[1], WAND.gOben[0]], -18.45, grau);
  B.wand(...WAND.gUnten, -18.45, -17.3, nur(brett));
  B.wand([579.90, 97.81], [582.41, 90.90], -18.45, -17.3, nur(brett));                             // Brüstung von innen
  B.platz([[579.82, 97.79], [579.93, 97.83], [582.44, 90.92], [582.33, 90.87]], -17.3, brett);
  B.wand([579.84, 97.79], [579.51, 97.67], -24, -18.45, putz(0.2));
  const G2 = B.wand(...WAND.gOben, -18.45, -15.8, nur(weiss));
  for (const u of [0.9, 4.4]) B.loch(G2, u, -18.4, u + 1.9, -16.25, 'oeff_glastuer2', WEISS);
  B.dach([[582.02, 90.76], [584.15, 91.53], [581.65, 98.43], [579.51, 97.67]], flach(-15.65), D2, { ...dach, oben: kies });
  B.dach([[583.95, 91.46], [604.8, 98.99], [606.3, 107.1], [581.44, 98.37]], flach(-15.12), 0.55, { oben: kies, unten: hell, kante: grau });
  const G3 = B.wand(...WAND.gHof, HOF - 0.1, -15.6, nur(creme));
  B.loch(G3, 3.4, HOF + 0.03, 4.4, HOF + 2.05, 'oeff_glastuer1', WEISS);

  // ---------- Halle B am Parkplatz ----------
  const BW = B.wand(...WAND.bWest, -24, [[0, 3.06, bis(DACH.BN)], [3.06, 16.57, bis(DACH.BS)]], halle(0.2));
  B.loch(BW, 0.9, h(4.6), 6.3, h(6.6), 'oeff_raster', BLAU);
  B.loch(BW, 10.5, h(4.7), 11.45, h(6.15), 'oeff_fenster1', BLAU, { tief: 0.3 });
  for (const [u0, u1, bild] of [[0.72, 1.25, 'oeff_schlitz'], [1.9, 4.6, 'oeff_schau'], [4.9, 5.4, 'oeff_schlitz'], [9.9, 10.8, 'oeff_glastuer1'], [12.2, 13.2, 'oeff_glastuer1']]) B.loch(BW, u0, h(0.03), u1, h(2.86), bild, BLAU);
  const BS = B.wand(...WAND.bSued, -24, bis(DACH.BS), putz(0.2));
  for (const [u0, u1, y1, bild] of [[0.38, 0.99, 2.86, 'oeff_schlitz'], [1.37, 5.95, 2.86, 'oeff_schaumilch'], [6.43, 8.8, 2.86, 'oeff_schau'],
    [11.33, 11.88, 2.86, 'oeff_schlitz'], [14.9, 18.9, 2.5, 'oeff_schau'], [19.9, 22.4, 2.5, 'oeff_schau']]) B.loch(BS, u0, h(0.03), u1, h(y1), bild, BLAU);
  const BV = B.wand(...WAND.bVorn, -24, bis(DACH.BS), putz(0.2));
  B.loch(BV, 0.45, h(0.05), 3.05, h(2.6), 'oeff_schau', BLAU);
  B.wand(...WAND.bOst, -24, [[0, 14.29, bis(DACH.BS)], [14.29, 17.48, bis(DACH.BN)]], [[-17.75, creme], [Infinity, brett]]);
  B.wand(...WAND.bNord, -18.5, bis(DACH.BN), nur(brett));
  const BT = B.wand(...WAND.bStufe, -14.1, bis(DACH.BS), nur(brett));
  for (let k = 0; k < 13; k++) { const u = BT.L - 2.3 - k * 2.15; B.loch(BT, u, -12.95, u + 1.3, -11.75, 'oeff_fenster2', WEISS); }
  B.dach([[577.25, 99.75], [607, 110.25], [606, 127.25], [572.25, 114.85]], DACH.BS, D, dach);
  B.dach([[578.5, 96.5], [606.75, 106.25], [606.55, 110.46], [577.4, 100.17]], DACH.BN, D, dach);

  // ---------- Windfang mit Glasgiebel ----------
  const V = B.wand(...WAND.vorn, -24, [[0, 2.9, bis(DACH.VW, D2)], [2.9, 5.78, bis(DACH.VO, D2)]], putz(0.15));
  B.wand(...WAND.vWest, -24, bis(DACH.VW, D2), putz(0.15));
  B.wand(...WAND.vOst, -24, bis(DACH.VO, D2), putz(0.15));
  B.loch(V, 0.72, h(0.03), 1.8, h(2.6), 'oeff_glastuer1', BLAU);
  B.loch(V, 1.85, h(0.03), 3.95, h(2.6), 'oeff_ladentuer', BLAU);
  B.loch(V, 4.0, h(0.03), 5.08, h(2.6), 'oeff_glastuer1', BLAU);
  const gy = (u, f) => { const p = V.auf(u, 0); return f(p[0], p[2]) - 0.6; };
  B.lochForm(V, [[0.72, h(3.72)], [5.08, h(3.72)], [5.08, gy(5.08, DACH.VO)], [2.9, gy(2.9, DACH.VO)], [0.72, gy(0.72, DACH.VW)]], 'oeff_raster', BLAU);
  B.dach([[600.5, 119.4], [595.72, 121.8], [595, 124], [598.5, 125.5]], DACH.VW, D2, dach);
  B.dach([[600.5, 119.4], [598.5, 125.5], [601.75, 127], [603, 124.5]], DACH.VO, D2, dach);

  // ---------- Schmaler Bau zwischen B und C ----------
  const SP = B.wand(...WAND.spalt, -24, -17.2, putz(0.2));
  B.loch(SP, 0.85, h(0.03), 1.9, h(2.2), 'oeff_glastuer1', BLAU);
  B.wand([608.6, 112.1], [606.2, 112.1], HOF - 0.1, -12.3, nur(brett));
  B.dach([[606.25, 112], [608.5, 112], [608.5, 124.35], [606, 124.35]], DACH.SP, 0.12, dach);

  // ---------- Halle C über ALDI ----------
  B.wand(...WAND.cWest, -24, [[0, 3.26, bis(DACH.CN)], [3.26, 16.87, bis(DACH.CS)]], nur(hell));
  B.wand(...WAND.cNord, HOF - 0.1, [[0, 1.91, bis(DACH.CO)], [1.91, 26.05, bis(DACH.CN)]], nur(brett));
  B.wand(...WAND.cOst, -25.6, [[0, 13.69, bis(DACH.CS)], [13.69, 17.06, bis(DACH.CO)]], nur(hell));
  B.wand(...WAND.cSued, -24, bis(DACH.CS), nur(hell));
  B.wand(...WAND.cStufe, -14.8, bis(DACH.CS), nur(brett));
  B.wand([632.75, 113.3], [632.75, 109.45], -14.8, bis(DACH.CN), nur(brett));
  B.dach([[608.4, 112.25], [635.85, 113], [635.5, 129], [607.9, 127.5]], DACH.CS, D, dach);
  B.dach([[608.65, 108.5], [632.75, 109.25], [632.75, 113.35], [608.5, 112.7]], DACH.CN, D, dach);
  B.dach([[632.75, 109.5], [635.8, 109.7], [635.85, 113.4], [632.75, 113.35]], DACH.CO, D, dach);
  B.kasten(611.4, 614.4, 125.6, 127.3, -17.2, -15.7, hell);                                       // Lüftung im Dach mit Einschnitt dahinter
  B.platz(rechteck(611.4, 614.4, 125.6, 127.3), -15.7, hell);
  const aufC = (e, st, d) => B.vieleck(e.map(([x, z]) => [x, DACH.CS(x, z) + d, z]), [0, 1, 0], st, (x, _, z) => [x / st.m, z / st.m]);
  aufC(rechteck(611.3, 614.5, 123.1, 125.6), B.putz('#75624c'), 0.08);
  for (const x of [617.7, 621.1]) aufC(rechteck(x, x + 2.8, 119.9, 122.2), B.putz('#a4bacc'), 0.12);

  // ---------- Haus E im Hof ----------
  const zweiE = [[-15.6, weiss], [Infinity, brett]];
  const EW = B.wand(...WAND.eWest, HOF - 0.1, bis(DACH.EW), nur(weiss));
  for (const u of [3, 7.4, 11.8, 22.4]) B.loch(EW, u, HOF + 0.95, u + 1.5, HOF + 2.3, 'oeff_fenster2', WEISS, { bank: true });
  B.loch(EW, 16.4, HOF + 0.03, 18.1, HOF + 2.2, 'oeff_glastuer2', WEISS);
  const ES = B.wand(...WAND.eSued, HOF - 0.1, [[0, 8, bis(DACH.EW)], [8, 25.61, bis(DACH.EO)]], zweiE);
  for (const u of [1.3, 4.7, 10.2, 14.2]) B.loch(ES, u, HOF + 0.03, u + 1.7, HOF + 2.1, 'oeff_glastuer2', WEISS);
  for (const u of [9.4, 11.6, 13.8, 17.4]) B.loch(ES, u, -14.5, u + 1.35, -13.2, 'oeff_fenster2', WEISS);
  B.wand(...WAND.eNord, HOF - 0.1, [[0, 8.71, bis(DACH.EO)], [8.71, 17.11, bis(DACH.EW)]], zweiE);
  B.wand(...WAND.eOst, HOF - 0.1, bis(DACH.EO), zweiE);
  B.wand(...WAND.eNord2, HOF - 0.1, bis(DACH.EO), zweiE);
  B.wand(...WAND.eOst2, HOF - 0.1, bis(DACH.EO), zweiE);
  B.wand(...WAND.eStufe, -14.3, bis(DACH.EO), nur(brett));
  B.dach([[618.25, 72.5], [627, 72.9], [625.95, 101.35], [617.4, 101.4]], DACH.EW, D, dach);
  B.dach([[626.75, 73], [636, 73.15], [636.2, 88.15], [643, 88.9], [644.3, 101.9], [625.7, 101.5]], DACH.EO, D, dach);

  // ---------- Erdgeschoss: Garten auf der Decke, die Außenwände zum Bach hin ----------
  B.platz(DECKE, HOF, gras);
  B.platz([[623, 54.3], [628.4, 56.2], [629, 55.9], [635.8, 65.6], [633.6, 66.8], [636.3, 72.9], [618.4, 72.3], [618.3, 68]], HOF + 0.08, B.putz('#8c463c'));
  B.platz([[612.2, 94], [614.6, 95.3], [608.9, 104.9], [605.2, 106.6], [604.9, 104.4]], HOF + 0.07, B.putz('#c4bfb4'));
  B.wand([628.50, 55.83], [620.75, 53.03], -25.6, HOF, nur(hell));
  for (let i = 9; i < 20; i++) B.wand(MARKT[i + 1], MARKT[i], -25.8, HOF, nur(hell));
  B.wand([634.66, 109.90], [634.92, 101.58], -25.6, HOF, nur(hell));
  // niedriger weißer Anbau an der Ostseite
  B.wand([634.72, 108.5], [643, 108.5], -25.6, -19.03, nur(weiss));
  B.wand([643, 108.5], [643, 101.7], -25.6, -19.03, nur(weiss));
  B.platz(rechteck(634.72, 643, 101.5, 108.5), -19.03, weiss);

  // ---------- ALDI ----------
  const AL = ALDI.slice(0, -1).map((p, i) => B.wand(p, ALDI[i + 1], i > 4 ? -25 : -24, -18, nur(hell)));
  B.loch(AL[0], 6.76, h(0.03), 8.62, h(2.91), 'oeff_schau', ANTHRAZIT);
  B.leiste(AL[0], 5.18, 9.15, -19, -18.35, 0.06, dunkel);
  B.loch(AL[1], 0.35, h(0.03), 2.3, h(2.6), 'oeff_ladentuer', ANTHRAZIT);
  B.loch(AL[1], 2.5, h(0.03), 4.45, h(2.6), 'oeff_ladentuer', ANTHRAZIT);
  B.loch(AL[2], 0.3, h(0.03), 1.55, h(2.6), 'oeff_glastuer1', ANTHRAZIT);
  B.loch(AL[3], 10.6, h(0.03), 11.65, h(2.15), 'oeff_haustuer1', WEISS);
  B.platz(ALDI, -18, kies);
  B.dachrand(ALDI, -18.14, -17.92, 0.06, 0.3, grau);
  B.dach(ALDI_VORDACH, flach(-18.3), 0.66, { oben: kies, unten: B.putz('#d6d3ca'), kante: dunkel });

  for (const [f, ...felder] of SOLAR) for (const e of felder) B.solar(e, DACH[f], solar);
  for (const e of SOLAR_ALDI) B.solar(e, flach(-18), solar);

  // ---------- Körper ----------
  /** Dachhang als Stufen: e = [Traufe, First, First, Traufe] rundum */
  const hang = (e, f, n) => Array.from({ length: n }, (_, k) => {
    const m = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const ring = [m(e[0], e[1], k / n), m(e[0], e[1], (k + 1) / n), m(e[3], e[2], (k + 1) / n), m(e[3], e[2], k / n)];
    return { ring, y0: HOF - 0.1, y1: Math.max(...ring.map(([x, z]) => f(x, z))) };
  });
  const auf = (y1, ...ring) => ({ ring, y0: HOF - 0.1, y1 });
  return [
    { ring: MARKT, y0: -25.7, y1: HOF },
    ...hang([[598.40, 45.01], [611.11, 49.57], [595.12, 95.49], [581.99, 90.75]], DACH.AW, 4),
    ...hang([[620.75, 53.03], [611.11, 49.57], [595.12, 95.49], [604.80, 98.99]], DACH.AO, 2),
    auf(-14, [592.70, 56.09], [594.23, 56.64], [591.26, 64.91], [589.73, 64.35]),
    ...hang([[573.92, 113.27], [578.48, 100.55], [606.30, 110.37], [605.70, 124.64]], DACH.BS, 5),
    auf(-13.6, [579.51, 97.67], [578.48, 100.55], [606.30, 110.37], [606.43, 107.17]),
    auf(-15.8, [596.90, 121.50], [595.96, 124.11], [601.41, 126.05], [602.34, 123.44]),
    ...hang([[608.42, 126.17], [608.58, 112.56], [634.55, 113.26], [634.13, 126.95]], DACH.CS, 4),
    auf(-12.25, [608.62, 109.30], [608.58, 112.56], [634.55, 113.26], [634.66, 109.90]),
    auf(-14.3, [606.3, 112], [608.5, 112], [608.5, 124.2], [605.72, 124.2]),
    auf(-13.85, [618.50, 73.20], [626.90, 73.49], [625.90, 101.00], [617.90, 100.90]),
    auf(-11.2, [626.90, 73.49], [635.60, 73.80], [635.80, 88.70], [640.00, 90.17], [643.51, 101.25], [625.90, 101.00]),
    auf(-15.12, [583.95, 91.46], [604.80, 98.99], [606.30, 107.10], [581.44, 98.37]),
    { ring: rechteck(634.92, 643, 101.9, 108.5), y0: -25.7, y1: -19.03 },
    { ring: ALDI, y0: -25, y1: -17.95 },
    { ring: ALDI_VORDACH, y0: -18.96, y1: -18.3 },
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Rossmann mit den Wohnungen auf dem Dach
// ---------------------------------------------------------------------------------------------------------------
const R_DACH = -16.2;                   // Dachgrün; der dunkle Rand steht ein paar Zentimeter darüber
function rossmannBauen(B) {
  const weiss = B.putz('#f6f5f1'), sockel = B.putz('#4b5157'), dunkel = B.putz('#3b4147'), rand = B.putz('#41474c'), grau = B.putz('#8b8f94');
  const kies = B.putz('#c9c7c0'), boden = B.putz('#9d9890'), gras = B.stoff('dach_gras', 4, '#ffffff', '#ffffff');
  const nur = (st) => [[Infinity, st]], T = -22.6;
  // ---------- Laden: rundum weiß, zur Straße hinten im überdachten Eingang die Schaufenster ----------
  ROSSMANN.forEach((p, i) => { if (i < 9 || i > 12) B.wand(ROSSMANN[(i + 1) % ROSSMANN.length], p, T, R_DACH, nur(weiss)); });
  const S = B.wand(...WAND.rSued, T, R_DACH, nur(weiss));
  B.loch(S, 36.84, hr(0.03), 38.05, hr(2.12), 'oeff_haustuer1', WEISS);
  B.loch(S, 36.3, hr(3.15), 37, hr(3.65), 'oeff_klein', ANTHRAZIT);
  B.loch(S, 27.6, hr(0.7), 30, hr(2.1), 'oeff_fenster2', ANTHRAZIT, { bank: true });
  const F = B.wand(...WAND.rFront, T, [[0, 7.05, R_DACH]], [[hr(0.25), sockel], [Infinity, weiss]]);
  B.loch(F, 3.68, hr(0.7), 5.84, hr(2.0), 'oeff_fenster2', ANTHRAZIT, { bank: true });
  B.wand(...WAND.rFront, hr(3.6), [[7.05, 20.74, R_DACH]], nur(weiss));                            // Blende über dem Eingang
  B.leiste(F, 7.05, 20.74, hr(3.42), hr(3.62), 0.03, dunkel);
  B.wand([561.50, 50.28], [557.07, 48.87], hr(3.6), R_DACH, nur(weiss));                          // ihre Nordseite
  B.platz(EINGANG, hr(3.6), dunkel, -1);
  B.platz([[557.16, 63.27], [557.07, 48.87], [561.50, 50.28], [561.6, 50.31], [557.26, 63.3]], hr(0.0), boden);
  B.wand([557.26, 63.3], [561.6, 50.31], hr(-0.3), hr(0), nur(boden));                              // Kante der Bodenplatte zum Parkplatz, darunter ist kein Gelände (maerkteLoecher)
  const L = B.wand(...WAND.rLaden, T, hr(3.6), nur(dunkel));
  B.loch(L, 4.95, hr(0.05), 9.05, hr(3.05), 'oeff_schau', ANTHRAZIT);
  B.loch(L, 9.36, hr(0.03), 11.38, hr(2.3), 'oeff_ladentuer', ANTHRAZIT);
  B.loch(L, 11.65, hr(0.05), 13.4, hr(3.05), 'oeff_schau', ANTHRAZIT);
  const N = B.wand([557.07, 48.87], [553.15, 47.63], T, R_DACH, nur(weiss));                       // Anlieferung am Hang
  B.loch(N, 0.7, -19.75, 3.5, -17.45, 'oeff_tor1', ANTHRAZIT);
  B.platz([...ROSSMANN.slice(0, 11), EINGANG[2], ...ROSSMANN.slice(12)], R_DACH, gras);
  B.dachrand([...ROSSMANN.slice(0, 11), EINGANG[2], ...ROSSMANN.slice(12)], R_DACH - 0.1, R_DACH + 0.06, 0.04, 0.22, rand);
  for (const [x, z] of [[522.7, 67.6], [542.3, 67.4]]) {                                          // Lichtkuppeln
    B.kasten(x - 0.8, x + 0.8, z - 0.55, z + 0.55, R_DACH, R_DACH + 0.3, weiss);
    B.platz(rechteck(x - 0.8, x + 0.8, z - 0.55, z + 0.55), R_DACH + 0.3, B.putz('#eef2f3'));
  }

  // ---------- Wohnungen: Mittelbau mit Staffelgeschoss, flacher Ostbau, Treppenturm ----------
  const zwei = [[-15.5, -14.2], [-12.55, -11.2]], fenster = (W, u, b, bild = 'oeff_fenster1') => { for (const [y0, y1] of zwei) B.loch(W, u, y0, u + b, y1, bild, ANTHRAZIT, { bank: true }); };
  const M = B.kasten(526.4, 539.8, 53.8, 62.9, R_DACH - 0.1, -9.7, weiss);
  for (const u of [7.9, 10.5]) fenster(M.n, u, 1.1);
  for (const u of [2.2, 5.6]) fenster(M.w, u, 1.2, 'oeff_fenster2');
  for (const y of [-16.05, -13.15]) B.loch(M.s, 1.4, y, 3.5, y + 2.1, 'oeff_glastuer2', ANTHRAZIT);
  fenster(M.s, 6.2, 1.3, 'oeff_fenster2');
  B.loch(M.s, 9.7, -16.05, 10.85, -13.95, 'oeff_glastuer1', ANTHRAZIT);
  B.loch(M.s, 9.7, -13.1, 10.85, -11.0, 'oeff_gitter', ANTHRAZIT);
  B.platz(rechteck(526.4, 539.8, 53.8, 62.9), -9.7, kies);
  B.dachrand(rechteck(526.4, 539.8, 53.8, 62.9), -9.8, -9.55, 0.03, 0.2, rand);
  const P = B.kasten(527.2, 539, 54.6, 62.1, -9.7, -7.75, grau);                                   // Staffelgeschoss
  for (const u of [0.9, 4.4, 7.9]) B.loch(P.s, u, -9.62, u + 2.3, -7.95, 'oeff_fenster3', ANTHRAZIT);
  for (const u of [1.2, 4.2]) { B.loch(P.o, u, -9.62, u + 2, -7.95, 'oeff_fenster3', ANTHRAZIT); B.loch(P.w, u, -9.3, u + 1.35, -8.1, 'oeff_fenster2', ANTHRAZIT); }
  for (const u of [5, 8.2]) B.loch(P.n, u, -9.3, u + 1.35, -8.1, 'oeff_fenster2', ANTHRAZIT);
  B.dach(rechteck(526.1, 540.1, 53.5, 63.2), flach(-7.46), 0.32, { oben: kies, unten: weiss, kante: rand });

  const O = B.kasten(538.9, 549.7, 50.9, 60, R_DACH - 0.1, -10.45, weiss);
  for (const u of [3.8, 6.75]) fenster(O.o, u, 0.88);
  fenster(O.n, 3.5, 0.9);
  for (const u of [6.4, 8.55]) fenster(O.n, u, 1.2, 'oeff_fenster2');
  B.loch(O.s, 2.4, -16.05, 4.5, -13.95, 'oeff_glastuer2', ANTHRAZIT);
  B.loch(O.s, 2.4, -12.75, 4.5, -11.2, 'oeff_fenster3', ANTHRAZIT, { bank: true });
  for (const y of [-16.05, -13.15]) B.loch(O.s, 7.3, y, 9.4, y + 2.1, 'oeff_glastuer2', ANTHRAZIT);
  B.platz(rechteck(538.9, 549.7, 50.9, 60), -10.45, kies);
  B.dachrand(rechteck(538.9, 549.7, 50.9, 60), -10.6, -10.38, 0.04, 0.25, rand);

  const TT = B.kasten(535.7, 538.9, 51.2, 54, R_DACH - 0.1, -7.75, weiss);
  for (const u of [0.9, 1.8]) B.loch(TT.n, u, -14.9, u + 0.9, -8.7, 'oeff_hoch', ANTHRAZIT);
  B.platz(rechteck(535.7, 538.9, 51.2, 54), -7.75, kies);
  B.dachrand(rechteck(535.7, 538.9, 51.2, 54), -7.9, -7.68, 0.04, 0.2, rand);

  // ---------- Balkone: weiße Platten übereinander, am Ostbau mit Dach ----------
  const platten = { oben: grau, unten: weiss, kante: weiss };
  for (const [x0, x1, z0, z1, oben] of [[545.3, 550.3, 59.9, 62.8, -10.27], [526.2, 531.2, 62.8, 66, -10.2]]) {
    B.dach(rechteck(x0, x1, z0, z1), flach(oben), 0.48, { ...platten, oben: gras });
    B.dach(rechteck(x0, x1, z0, z1), flach(-13.25), 0.6, platten);
  }

  const R = R_DACH - 0.1;
  return [
    { ring: ROSSMANN, y0: -23, y1: R_DACH },
    { ring: EINGANG, y0: hr(3.42), y1: R_DACH },
    { ring: rechteck(526.4, 539.8, 53.8, 62.9), y0: R, y1: -7.46 },
    { ring: rechteck(538.9, 549.7, 50.9, 60), y0: R, y1: -10.4 },
    { ring: rechteck(535.7, 538.9, 51.2, 54), y0: R, y1: -7.7 },
    { ring: rechteck(545.3, 550.3, 60, 62.8), y0: -13.85, y1: -13.25 },
    { ring: rechteck(545.3, 550.3, 60, 62.8), y0: -10.75, y1: -10.27 },
    { ring: rechteck(526.2, 531.2, 62.9, 66), y0: -13.85, y1: -13.25 },
    { ring: rechteck(526.2, 531.2, 62.9, 66), y0: -10.68, y1: -10.2 },
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Einbau in die Karte
// ---------------------------------------------------------------------------------------------------------------
/** Diese LoD2-Gebäude ersetzt der Umbau; das erste gibt Adresse und Nutzung weiter. */
const ERSETZT = {
  rewe: [['DENW46AL1000UrQD', 'DENW46AL1tH000EQ', 'DENW46AL1tH000Eh'], reweBauen],
  rossmann: [['DENW46AL5na0001t', 'DENW46AL5na00024'], rossmannBauen],
};

/**
 * LoD2-Klötze gegen die echten Häuser tauschen (einmal je Datensatz). ebeneNr und schnitt wie bei Bau.
 * Jeder Körper wird ein eigener Eintrag: Kollision und Baumverbot laufen wie bei allen Häusern. Der erste trägt in _markt
 * alles, was marktZeichnen zeichnet; bei den anderen ist _markt null. → Namen der umgebauten Märkte
 */
export function maerkteUmbauen(buildings, ebeneNr, schnitt) {
  const da = [];
  for (const [name, [ids, bauen]] of Object.entries(ERSETZT)) {
    try {
      const alt = buildings.find((b) => b.id === ids[0]);
      if (!alt) continue;
      const B = new Bau(ebeneNr, schnitt), koerper = bauen(B), bild = B.fertig();
      const neu = koerper.map((k, i) => ({
        id: i ? `${ids[0]}_${i}` : ids[0], fn: alt.fn, rt: 1000, addr: alt.addr, street: alt.street, nr: alt.nr,
        y0: k.y0, y1: k.y1, exactMinY: true, g: [k.ring.flat()], w: [], r: [], _markt: i ? null : bild,
      }));
      for (const id of ids) { const i = buildings.findIndex((b) => b.id === id); if (i >= 0) buildings.splice(i, 1); }
      buildings.push(...neu);
      da.push(name);
    } catch (err) { console.warn('Markt bleibt, wie er im LoD2 ist:', name, err); }
  }
  return da;
}

/** Wände, Dächer und Öffnungen in den Puffer der Kachel. flaeche(buf, hull, p, n, uv, ton, ebene) = emitPolyUV in nrw-level.js */
export function marktZeichnen(m, buf, hull, flaeche) {
  for (const f of m.flaechen) flaeche(buf, hull, ...f);
  for (const [p, uv, n, rahmenTon, nr, tief] of m.platten) {
    buf.door = tief;                                                          // für den Shader: Tiefe der Laibung in Metern
    for (let i = 1; i + 1 < p.length; i++) buf.tri(p[0], p[i], p[i + 1], uv[0], uv[i], uv[i + 1], rahmenTon, n, nr);
  }
  buf.door = 0;
}

/**
 * Gelände bei Rossmann: das Geländemodell hat dort das begrünte Dach als Boden. Unter dem Haus und im Eingang kommt es auf
 * Parkplatzhöhe, an den Wänden auf die Höhe zwei Meter davor. Es wird nur gesenkt, nie gehoben. Vor H aufrufen, nur einmal.
 */
export function maerkteGelaende(D) {
  const { x0: rx, z0: rz, nx, hmin, scale } = D.meta.terrain, q = D.q;                 // Raster: Nordwestecke rx, rz, nx Punkte je Zeile
  const ring = [...ROSSMANN.slice(0, 11), EINGANG[2], ...ROSSMANN.slice(12)];
  const x0 = 510, z0 = 41, b = 58, t = 36, alt = new Float64Array(b * t);          // alte Höhen rund ums Haus
  for (let j = 0; j < t; j++) for (let i = 0; i < b; i++) alt[j * b + i] = hmin + scale * q[(z0 + j - rz) * nx + (x0 + i - rx)];
  const hoehe = (x, z) => {
    const u = Math.min(b - 1.001, Math.max(0, x - x0)), v = Math.min(t - 1.001, Math.max(0, z - z0)), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * b + i;
    return (alt[k] * (1 - fx) + alt[k + 1] * fx) * (1 - fz) + (alt[k + b] * (1 - fx) + alt[k + b + 1] * fx) * fz;
  };
  const drin = (x, z, r) => {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
    return c;
  };
  const um = Math.sign(inhalt(ring));
  for (let j = 3; j < t - 3; j++) for (let i = 3; i < b - 3; i++) {
    const x = x0 + i, z = z0 + j;
    let d = Infinity, ziel = null;                                             // nächste Stelle der Hauskante, von dort 2 m nach außen
    ring.forEach((p, k) => {
      const e = ring[(k + 1) % ring.length], dx = e[0] - p[0], dz = e[1] - p[1], l2 = dx * dx + dz * dz, l = Math.sqrt(l2);
      const s = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / l2)), cx = p[0] + dx * s, cz = p[1] + dz * s, w = Math.hypot(x - cx, z - cz);
      if (w < d) { d = w; ziel = [cx + um * dz / l * 2, cz - um * dx / l * 2]; }
    });
    const innen = drin(x, z, ring), y = innen && (d > 1.2 || drin(x, z, EINGANG)) ? -21.46 : d < 1.2 ? hoehe(ziel[0], ziel[1]) : Infinity;
    if (y < alt[j * b + i]) q[(z - rz) * nx + (x - rx)] = Math.max(0, Math.round((y - hmin) / scale));
  }
}

/**
 * Im überdachten Eingang von Rossmann liegt die Bodenplatte, dort zeichnet das Spiel kein Gelände (bodenLoecher in nrw-boden.js). Im 1-m-Raster
 * kann der Boden an der halbhohen Mauer nicht senkrecht abbrechen: Die Zufahrt dahinter ragte als Erdkegel bis vor das Schaufenster.
 * Kanten: Ladenwand, in der Mauer im Norden, unter dem Rand der Platte zum Parkplatz.
 */
export const maerkteLoecher = [{ r: EINGANG, luft: [0, 0.1, 0.12] }];

// ---------------------------------------------------------------------------------------------------------------
// Schilder, Fahnen, Balken, Hecken
// ---------------------------------------------------------------------------------------------------------------
const SERIF = 'Georgia, "Times New Roman", serif', GLATT = '"Segoe UI", Arial, Helvetica, sans-serif';

/** Alle Schilder in einem Bild: name → [Breite m, Höhe m, Pixel je Meter, deckend, mal(g, w, h)] */
function schilderBogen() {
  const text = (g, s, x, y, gross, schrift, f, breite, wo = 'center') => { g.font = `${gross}px ${schrift}`; g.fillStyle = f; g.textAlign = wo; g.textBaseline = 'middle'; g.fillText(s, x, y, breite); };
  const fett = (g, s, x, y, gross, schrift, f, breite, wo = 'center') => { g.font = `bold ${gross}px ${schrift}`; g.fillStyle = f; g.textAlign = wo; g.textBaseline = 'middle'; g.fillText(s, x, y, breite); };
  const feld = (g, w, t, f) => { g.fillStyle = f; g.fillRect(0, 0, w, t); };
  const rund = (g, x, y, w, t, r, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + t, r); g.arcTo(x + w, y + t, x, y + t, r); g.arcTo(x, y + t, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };
  const ROT = '#b32f3e', R_ROT = '#c61a27';
  const rewe = (g, x, y, w, t) => { g.fillStyle = '#ffffff'; g.fillRect(x, y, w, t); g.fillStyle = '#c4151f'; g.fillRect(x + 2, y + 2, w - 4, t - 4); fett(g, 'REWE', x + w / 2, y + t * 0.54, t * 0.72, GLATT, '#ffffff', w - 8); };
  const aldi = (g, w, t) => {
    feld(g, w, t, '#e9e3d6');
    rund(g, w * 0.02, w * 0.02, w * 0.96, t - w * 0.04, w * 0.05, '#f3a22c');
    rund(g, w * 0.055, w * 0.055, w * 0.89, t - w * 0.11, w * 0.035, '#d8432b');
    rund(g, w * 0.085, w * 0.085, w * 0.83, t - w * 0.17, w * 0.025, '#16244f');
    fett(g, 'ALDI', w / 2, t * 0.5, w * 0.31, GLATT, '#ffffff', w * 0.72);
    fett(g, 'SÜD', w / 2, t * 0.71, w * 0.15, GLATT, '#ffffff', w * 0.5);
  };
  const bilder = {
    dornseifer: [4.1, 1.02, 150, true, (g, w, t) => {
      feld(g, w, t, '#c9c7c4'); g.fillStyle = ROT; g.fillRect(5, 5, w - 10, t - 10);
      fett(g, 'DORNSEIFER', w * 0.47, t * 0.37, t * 0.56, SERIF, '#ffffff', w * 0.84); fett(g, 's', w * 0.935, t * 0.24, t * 0.3, SERIF, '#ffffff', w * 0.05);
      text(g, 'Frischemarkt seit 1965', w * 0.06, t * 0.77, t * 0.27, SERIF, '#ffffff', w * 0.6, 'left'); rewe(g, w * 0.8, t * 0.66, w * 0.15, t * 0.22);
    }],
    aldi: [2.19, 2.64, 120, true, aldi],
    wuerfel: [1.26, 1.45, 130, true, aldi],
    backwelt: [1.9, 1.12, 130, true, (g, w, t) => {
      feld(g, w, t, '#8f9489'); g.fillStyle = '#1e2522'; g.fillRect(3, 3, w - 6, t - 6);
      fett(g, 'HEINE BACKWELT', w / 2, t * 0.5, t * 0.17, GLATT, '#e9e2c8', w * 0.86); text(g, 'FRISCH & LECKER', w / 2, t * 0.7, t * 0.1, GLATT, '#cfc8ae', w * 0.7);
    }],
    vordach: [4.6, 0.73, 130, true, (g, w, t) => {
      feld(g, w, t, '#d3383f'); fett(g, 'DORNSEIFERs', w * 0.5, t * 0.36, t * 0.56, SERIF, '#ffffff', w * 0.62);
      text(g, 'Frischemarkt seit 1965', w * 0.4, t * 0.78, t * 0.24, SERIF, '#ffffff', w * 0.4); rewe(g, w * 0.64, t * 0.65, w * 0.13, t * 0.27);
    }],
    fahne: [0.9, 3.5, 90, true, (g, w, t) => { feld(g, w, t, '#a3283a'); g.save(); g.translate(w / 2, t * 0.5); g.rotate(-Math.PI / 2); fett(g, 'DORNSEIFER', 0, 0, w * 0.62, SERIF, '#ffffff', t * 0.86); g.restore(); }],
    plakat: [3.9, 2.8, 85, true, (g, w, t) => {
      const v = g.createLinearGradient(0, 0, w, t); v.addColorStop(0, '#16255c'); v.addColorStop(1, '#23418c'); g.fillStyle = v; g.fillRect(0, 0, w, t);
      g.fillStyle = '#e2622a'; g.beginPath(); g.ellipse(w * 0.7, t * 0.55, w * 0.2, t * 0.36, 0.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c4242c'; g.beginPath(); g.ellipse(w * 0.76, t * 0.62, w * 0.12, t * 0.25, 0.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f5c04a'; g.beginPath(); g.ellipse(w * 0.64, t * 0.36, w * 0.06, t * 0.09, 0, 0, Math.PI * 2); g.fill();
      fett(g, 'Frisch', w * 0.08, t * 0.2, t * 0.15, GLATT, '#ffffff', w * 0.5, 'left'); fett(g, 'aus Much', w * 0.08, t * 0.36, t * 0.13, GLATT, '#ffffff', w * 0.45, 'left');
      g.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 4; i++) g.fillRect(w * 0.08, t * (0.55 + i * 0.07), w * (0.3 - (i % 2) * 0.06), t * 0.022);
    }],
    banner: [3.2, 1.04, 90, true, (g, w, t) => {
      feld(g, w, t, '#f4f1e8');
      [['#c8322b', 0.16, 0.6, 0.27], ['#e8a22e', 0.3, 0.45, 0.24], ['#6f9a3c', 0.43, 0.62, 0.26], ['#7d2f55', 0.08, 0.3, 0.17], ['#d9572e', 0.56, 0.72, 0.17]].forEach(([f, x, y, r]) => { g.fillStyle = f; g.beginPath(); g.arc(w * x, t * y, t * r, 0, Math.PI * 2); g.fill(); });
      fett(g, 'Willkommen', w * 0.79, t * 0.42, t * 0.24, SERIF, '#8f2431', w * 0.36);
    }],
    plakatR: [3.89, 2.9, 85, true, (g, w, t) => {
      feld(g, w, t, '#f3f1ee');
      [['#c9b8a4', 0.72, 0.42, 0.3], ['#8d9aa5', 0.52, 0.55, 0.26], ['#5b4a42', 0.44, 0.44, 0.11], ['#e6c9b0', 0.47, 0.58, 0.13], ['#d8d2c8', 0.86, 0.66, 0.22], ['#7a8b6c', 0.62, 0.8, 0.16], ['#a8543f', 0.8, 0.82, 0.13]].forEach(([f, x, y, r]) => { g.fillStyle = f; g.beginPath(); g.ellipse(w * x, t * y, t * r, t * r * 0.8, 0.3, 0, Math.PI * 2); g.fill(); });
      fett(g, 'ROSSMANN', w * 0.05, t * 0.11, t * 0.095, SERIF, R_ROT, w * 0.4, 'left'); text(g, 'Mein Drogeriemarkt', w * 0.05, t * 0.19, t * 0.045, GLATT, '#5c5c5c', w * 0.4, 'left');
      g.font = `italic bold ${t * 0.15}px ${SERIF}`; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(70,40,30,0.55)'; g.lineWidth = 3; g.strokeText('Gemeinsam', w * 0.66, t * 0.72, w * 0.55); g.fillText('Gemeinsam', w * 0.66, t * 0.72, w * 0.55);
    }],
    rossmann: [4.6, 0.8, 130, true, (g, w, t) => { feld(g, w, t, '#f6f5f1'); fett(g, 'ROSSMANN', w / 2, t * 0.55, t * 0.98, SERIF, R_ROT, w * 0.98); }],
    turm: [1.83, 1.9, 130, false, (g, w, t) => {
      feld(g, w, t, 'rgba(255,255,255,0.02)');                                  // sonst säumt die durchsichtige Ecke dunkel
      rund(g, 1, 1, w - 2, t - 2, w * 0.16, '#f7f6f3');
      g.fillStyle = R_ROT; g.beginPath(); g.arc(w / 2, t * 0.42, w * 0.27, 0, Math.PI * 2); g.fill();
      fett(g, 'R', w / 2, t * 0.435, w * 0.4, SERIF, '#ffffff', w * 0.4); fett(g, 'ROSSMANN', w / 2, t * 0.82, w * 0.16, SERIF, R_ROT, w * 0.8);
    }],
    schildR: [2.23, 0.78, 110, true, (g, w, t) => { feld(g, w, t, '#f6f5f2'); fett(g, 'ROSSMANN', w / 2, t * 0.42, t * 0.36, SERIF, R_ROT, w * 0.84); text(g, 'Herzlich willkommen', w / 2, t * 0.75, t * 0.17, GLATT, '#5c5c5c', w * 0.7); }],
    knopfR: [0.77, 0.78, 110, true, (g, w, t) => { feld(g, w, t, '#f6f5f2'); g.fillStyle = R_ROT; g.beginPath(); g.arc(w / 2, t * 0.4, w * 0.25, 0, Math.PI * 2); g.fill(); fett(g, 'R', w / 2, t * 0.42, w * 0.36, SERIF, '#ffffff', w * 0.4); fett(g, 'ROSSMANN', w / 2, t * 0.83, w * 0.15, SERIF, R_ROT, w * 0.85); }],
    einfahrt: [1.25, 0.32, 150, false, (g, w, t) => {
      const form = (r) => { g.beginPath(); g.moveTo(r, r); g.lineTo(w - t * 0.55, r); g.lineTo(w - r * 1.4, t / 2); g.lineTo(w - t * 0.55, t - r); g.lineTo(r, t - r); g.closePath(); };
      form(0); g.fillStyle = '#2b2b2b'; g.fill(); form(2.5); g.fillStyle = '#f5f5f2'; g.fill(); fett(g, 'Einfahrt', w * 0.44, t * 0.54, t * 0.58, GLATT, '#2b2b2b', w * 0.7);
    }],
  };
  const B = 1024, R = 4, liste = Object.entries(bilder).map(([name, [b, t, p, voll, mal]]) => ({ name, w: Math.round(b * p), t: Math.round(t * p), voll, mal })).sort((a, c) => c.t - a.t);
  let x = R, y = R, reihe = 0;
  for (const e of liste) {
    if (x + e.w + R > B) { x = R; y += reihe + 2 * R; reihe = 0; }
    e.x = x; e.y = y; x += e.w + 2 * R; reihe = Math.max(reihe, e.t);
  }
  const c = document.createElement('canvas'); c.width = B; c.height = Math.ceil((y + reihe + R) / 128) * 128;
  const g = c.getContext('2d'), wo = {};
  for (const e of liste) {
    g.save(); g.translate(e.x, e.y); g.beginPath(); g.rect(0, 0, e.w, e.t); g.clip(); e.mal(g, e.w, e.t); g.restore();
    if (e.voll) {                                                              // Rand verlängern, sonst franst das Bild in der Ferne aus
      g.drawImage(c, e.x, e.y, 1, e.t, e.x - R, e.y, R, e.t); g.drawImage(c, e.x + e.w - 1, e.y, 1, e.t, e.x + e.w, e.y, R, e.t);
      g.drawImage(c, e.x - R, e.y, e.w + 2 * R, 1, e.x - R, e.y - R, e.w + 2 * R, R); g.drawImage(c, e.x - R, e.y + e.t - 1, e.w + 2 * R, 1, e.x - R, e.y + e.t, e.w + 2 * R, R);
    }
    wo[e.name] = [e.x / B, 1 - (e.y + e.t) / c.height, (e.x + e.w) / B, 1 - e.y / c.height];      // u0, v0 (unten), u1, v1 (oben)
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, wo };
}

const HOLZ = farbe('#4a3020'), BALKEN = farbe('#5e3d26'), RINNE = farbe('#8d959b'), STAHL = farbe('#a9afb3'), MAST = farbe('#e6e6e2'), TUCH = farbe('#f1eee4'),
  ROT = farbe('#b32f3e'), R_ROT = farbe('#d22431'), DUNKEL = farbe('#3b4147'), GITTER = farbe('#a7aba9'), LAMPE = farbe('#5a5f63'), HELL = farbe('#f2f1ec');

/** Hecke entlang einer Linie [[x, z], …]: gewölbter Querschnitt mit unruhiger Oberfläche, b breit, t hoch */
function hecke(K, linie, b, t, rnd) {
  const gruen = [farbe('#3f6a2c'), farbe('#5c8a37'), farbe('#4c7a31')], quer = [[-0.5, 0], [-0.52, 0.55], [-0.3, 0.98], [0.3, 1], [0.52, 0.55], [0.5, 0]], ringe = [];
  for (let i = 0; i + 1 < linie.length; i++) {
    const [ax, az] = linie[i], dx = linie[i + 1][0] - ax, dz = linie[i + 1][1] - az, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / 0.7)), nx = -dz / L, nz = dx / L;
    for (let k = i ? 1 : 0; k <= n; k++) {
      const x = ax + dx * k / n, z = az + dz * k / n, g = K.H(x, z), ende = (!i && !k) || (i + 2 === linie.length && k === n) ? 0.86 : 1;
      ringe.push(quer.map(([s, y]) => {
        const w = 1 + (rnd() - 0.5) * 0.2, q = s * b * ende * w;
        return { p: [x + nx * q + (rnd() - 0.5) * 0.14, g - 0.15 + (y * ende * (0.92 + rnd() * 0.16)) * (t + 0.15), z + nz * q + (rnd() - 0.5) * 0.14], n: [nx * s * 1.4, y * 0.9 + 0.12, nz * s * 1.4] };
      }));
    }
    K.hindLinie([ax, 0, az], [linie[i + 1][0], 0, linie[i + 1][1]], b, Math.min(K.H(ax, az), K.H(ax + dx, az + dz)) - 1, Math.max(K.H(ax, az), K.H(ax + dx, az + dz)) + t, t);
  }
  for (let i = 0; i + 1 < ringe.length; i++) for (let k = 0; k + 1 < quer.length; k++) {
    const A = ringe[i][k], B = ringe[i + 1][k], C = ringe[i + 1][k + 1], D = ringe[i][k + 1];
    K.rund(A.p, B.p, C.p, A.n, B.n, C.n, gruen[(rnd() * 3) | 0]);
    K.rund(A.p, C.p, D.p, A.n, C.n, D.n, gruen[(rnd() * 3) | 0]);
  }
  for (const [r, nach] of [[ringe[0], ringe[1]], [ringe[ringe.length - 1], ringe[ringe.length - 2]]]) {
    const n = [r[0].p[0] - nach[0].p[0], 0, r[0].p[2] - nach[0].p[2]];
    for (let k = 1; k + 1 < r.length; k++) K.tri(r[0].p, r[k].p, r[k + 1].p, n, gruen[0]);
  }
}

/** Bäumchen auf dem Dach: Stamm und runde Krone */
function baeumchen(K, x, z, y, hoch, r, rnd) {
  const m = [x, y + hoch - r * 0.85, z], laub = [farbe('#6d8a3c'), farbe('#8a9a45'), farbe('#587a34')], N = 7, R = 5;
  K.stange([x, y - 0.1, z], [x, m[1], z], 0.05, BALKEN, { enden: false });
  const punkte = Array.from({ length: R }, (_, j) => Array.from({ length: N }, (_, k) => {
    const a = (k + (j % 2) * 0.5) / N * Math.PI * 2, w = (j + 0.5) / R * Math.PI, d = r * (0.86 + rnd() * 0.28), q = [Math.sin(w) * Math.cos(a), Math.cos(w) * 0.9, Math.sin(w) * Math.sin(a)];
    return { p: plus(m, d, q), q };
  }));
  const oben = { p: [m[0], m[1] + r * 0.9, m[2]], q: [0, 1, 0] }, unten = { p: [m[0], m[1] - r * 0.85, m[2]], q: [0, -1, 0] };
  const dreieck = (A, B, C) => K.rund(A.p, B.p, C.p, A.q, B.q, C.q, laub[(rnd() * 3) | 0]);
  for (let k = 0; k < N; k++) {
    const l = (k + 1) % N;
    dreieck(oben, punkte[0][k], punkte[0][l]);
    dreieck(unten, punkte[R - 1][k], punkte[R - 1][l]);
    for (let j = 0; j + 1 < R; j++) { dreieck(punkte[j][k], punkte[j][l], punkte[j + 1][k]); dreieck(punkte[j][l], punkte[j + 1][l], punkte[j + 1][k]); }
  }
}

/** Regenrinne entlang der Traufe p → q ([x, z]) der Dachebene f */
function rinne(K, p, q, f) { K.stange([p[0], f(...p) - 0.2, p[1]], [q[0], f(...q) - 0.2, q[1]], 0.08, RINNE, { n: 6 }); }

function reweBeiwerk(K, schild) {
  const W = Object.fromEntries(Object.entries(WAND).map(([k, w]) => [k, rahmen(...w)]));
  const unterm = (A, u, d, f, ab) => { const p = A.auf(u, 0, d); return [p[0], f(p[0], p[2]) - ab, p[2]]; };          // ab Meter unter der Dachfläche, d vor der Wand
  const kasten = (A, u0, u1, y0, y1, d0, d1, col) => { const p = A.auf((u0 + u1) / 2, 0, (d0 + d1) / 2); K.box(p[0], y0, p[2], u1 - u0, y1 - y0, d1 - d0, A.rx, A.rz, col); };
  const lampe = (A, u, y) => kasten(A, u - 0.12, u + 0.12, y - 0.1, y + 0.12, 0, 0.16, LAMPE);
  const fallrohr = (A, u, f, d) => { const o = unterm(A, u, d, f, 0.3); K.zug([o, A.auf(u, o[1] - 0.75, 0.1), A.auf(u, h(-0.1), 0.1)], 0.05, RINNE); };
  const gitter = (A, u0, u1, y0, y1) => { for (let k = 0; k < 4; k++) kasten(A, u0, u1, y0 + (y1 - y0) * k / 4, y0 + (y1 - y0) * (k + 0.7) / 4, 0, 0.04, GITTER); };

  // ---------- Straßenseite: Balkenköpfe, Rinnen, Fallrohre, Lüftungsgitter ----------
  for (let u = 2.05; u < 48.4; u += 2.65) if (u < 11.6 || u > 22) K.balken(unterm(W.aStr, u, 0, DACH.AW, 0.46), unterm(W.aStr, u, 1.5, DACH.AW, 0.46), 0.17, 0.34, HOLZ);
  for (const [u0, u1] of [[0.1, 12.3], [21.2, 48.5]]) K.balken(unterm(W.aStr, u0, 0.08, DACH.AW, 0.42), unterm(W.aStr, u1, 0.08, DACH.AW, 0.42), 0.16, 0.22, BALKEN);
  rinne(K, [596.93, 43.18], [592.6, 55.36], DACH.AW);
  rinne(K, [589.1, 65.2], [579.93, 90.98], DACH.AW);
  for (const u of [12.1, 21.45, 37.04, 48.45]) fallrohr(W.aStr, u, DACH.AW, 1.75);
  gitter(W.aStr, 30.5, 31.9, h(3.5), h(3.74)); gitter(W.aStr, 39, 40.5, h(3.5), h(3.74));
  lampe(W.aStr, 45, h(2.95)); lampe(W.gUnten, 2.2, h(2.75));
  // am Gehweg: Stromkasten und Einfassung aus Betonsteinen, Lichtmast
  {
    const P = K.lok(583.75, 82.55, -0.941, -0.338), BETON = farbe('#5b5c5d'), g = P.y0;
    K.box(583.75, g - 0.2, 82.55, 1.45, 1.45, 0.95, -0.338, 0.941, farbe('#33503c')); K.box(583.75, g + 1.25, 82.55, 1.55, 0.07, 1.05, -0.338, 0.941, farbe('#294231'));
    K.box(583.0, g - 0.2, 82.3, 0.4, 1.2, 0.35, -0.338, 0.941, farbe('#9da19f'));
    K.box(582.05, g - 0.2, 84.15, 6.6, 1.3, 0.25, -0.338, 0.941, BETON);
    K.hindKasten(P, -0.5, 0.5, -0.75, 0.75, -0.5, 1.3);
    K.hindLinie([583.18, 0, 81], [580.93, 0, 87.26], 0.3, g - 1, g + 1.1, 1.1);
    const x = 584.31, z = 75.51, y = K.H(x, z);
    K.stange([x, y - 0.3, z], [x, y + 8.2, z], 0.09, LAMPE, { n: 8, r1: 0.055 });
    K.stange([x, y + 8.1, z], [x - 1.7, y + 8.45, z - 0.6], 0.04, LAMPE); K.balken([x - 1.5, y + 8.42, z - 0.53], [x - 2.2, y + 8.5, z - 0.78], 0.26, 0.1, LAMPE);
    K.hindKreis(x, z, 0.14, y - 1, y + 8.2, 0.2, 6);
  }
  // Giebel an der Einfahrt: Pfetten unter dem Dachüberstand, Plakat im Rahmen, Lampe
  for (let k = 0; k < 8; k++) { const u = 3.5 + k * 1.85; K.balken(unterm(W.bWest, u, 0, DACH.BS, 0.4), unterm(W.bWest, u, 1.0, DACH.BS, 0.4), 0.16, 0.24, HOLZ); }
  for (const u of [0.2, 2.2]) K.balken(unterm(W.bWest, u, 0, DACH.BN, 0.4), unterm(W.bWest, u, 0.95, DACH.BN, 0.4), 0.16, 0.24, HOLZ);
  kasten(W.bWest, 0.18, 4.22, h(0.25), h(3.22), 0.52, 0.7, DUNKEL); schild('plakat', W.bWest, 0.25, 4.15, h(0.35), h(3.15), 0.74);
  for (const u of [0.6, 3.8]) kasten(W.bWest, u - 0.05, u + 0.05, h(-0.2), h(0.3), 0.55, 0.65, DUNKEL);
  { const a = W.bWest.auf(0.18, 0, 0.6), b = W.bWest.auf(4.22, 0, 0.6); K.hindLinie(a, b, 0.25, h(-1), h(3.22), 3.2); }
  lampe(W.bWest, 7.9, h(2.65)); gitter(W.bWest, 1.6, 2.7, h(3.35), h(3.52));

  // ---------- Parkplatzseite: Balken und Rinne unter der Traufe, Markisen, Windfang ----------
  K.balken(unterm(W.bSued, -0.9, 1.85, DACH.BS, 0.42), unterm(W.bSued, 24.3, 1.85, DACH.BS, 0.42), 0.14, 0.26, HOLZ);
  K.balken(unterm(W.bSued, 30.4, 1.85, DACH.BS, 0.42), unterm(W.bSued, 34.6, 1.85, DACH.BS, 0.42), 0.14, 0.26, HOLZ);
  rinne(K, [572.2, 114.92], [595.4, 123.43], DACH.BS); rinne(K, [602.7, 126.1], [605.95, 127.32], DACH.BS);
  fallrohr(W.bSued, 0.2, DACH.BS, 1.95); fallrohr(W.bSued, 23.9, DACH.BS, 1.95);
  for (const [u0, u1] of [[14.5, 19.3], [19.5, 24.3]]) {
    const o0 = W.bSued.auf(u0, h(3.8), 0.12), o1 = W.bSued.auf(u1, h(3.8), 0.12), v0 = W.bSued.auf(u0, h(2.62), 3), v1 = W.bSued.auf(u1, h(2.62), 3), n = W.bSued.n;
    K.beidseitig([o0, o1, v1, v0], [n[0] * 0.38, 0.925, n[2] * 0.38], TUCH, farbe('#ddd8ca'));
    K.balken(v0, v1, 0.07, 0.07, STAHL); kasten(W.bSued, u0, u1, h(3.75), h(3.92), 0, 0.2, STAHL);
    const N = 14, s = (u1 - u0) / N;                                            // Bogenkante des Tuchs
    for (let k = 0; k < N; k++) {
      const a = u0 + k * s, q = (u, y) => W.bSued.auf(u, h(y), 3.04);
      K.beidseitig([q(a, 2.6), q(a + s, 2.6), q(a + s, 2.42), q(a, 2.42)], n, TUCH); K.beidseitig([q(a, 2.42), q(a + s, 2.42), q(a + s / 2, 2.34)], n, TUCH);
    }
    for (const u of [u0 + 0.35, u1 - 0.35]) K.stange(W.bSued.auf(u, h(3.7), 0.15), W.bSued.auf(u, h(2.68), 2.95), 0.025, STAHL);
  }
  const V = W.vorn, B = farbe('#1f2a4d'), giebel = (u, f) => { const p = V.auf(u, 0); return f(p[0], p[2]) - 0.52; };
  K.balken(V.auf(0.7, giebel(0.7, DACH.VW), 0.05), V.auf(2.9, giebel(2.9, DACH.VO), 0.05), 0.12, 0.14, B); K.balken(V.auf(2.9, giebel(2.9, DACH.VO), 0.05), V.auf(5.1, giebel(5.1, DACH.VO), 0.05), 0.12, 0.14, B);
  kasten(V, 0.66, 5.14, h(3.62), h(3.74), 0, 0.1, B);
  kasten(V, 0.9, 5.5, h(2.83), h(3.56), 0.02, 0.18, ROT); schild('vordach', V, 0.9, 5.5, h(2.83), h(3.56), 0.21);
  schild('banner', W.bVorn, 0.18, 3.38, h(3.16), h(4.2), 0.06);
  fallrohr(W.bVorn, 3.45, DACH.BS, 1.9);

  // ---------- ALDI: Würfel an der Ecke des Vordachs, Stützen, Dach über den Einkaufswagen ----------
  {
    const m = [604.35, 138.75], s = [-0.34, 0.9404], o = [0.9427, 0.3335], r = 0.63, e = (v, k) => [m[0] + v[0] * k, m[1] + v[1] * k];
    K.box(m[0], h(3.2), m[1], 2 * r + 0.06, 1.5, 2 * r + 0.06, o[0], o[1], DUNKEL);
    for (const [a, b] of [[e(s, -r), e(s, r)], [e(o, -r), e(o, r)], [e(s, r), e(s, -r)], [e(o, r), e(o, -r)]]) schild('wuerfel', rahmen(a, b), 0, 2 * r, h(3.23), h(4.67), r + 0.07);
    for (const [x, z] of [[604.75, 138.85], [605.35, 139.05], [607.95, 140.05]]) { const y = K.H(x, z); K.stange([x, y - 0.2, z], [x, -18.95, z], 0.06, STAHL, { n: 8 }); K.hindKreis(x, z, 0.09, y - 1, -18.9, 0.2, 6); }
    const D = [[609.35, 138.3], [622.4, 138.7], [622.35, 141], [609.25, 140.6]], GLASDACH = farbe('#c3ced4');
    K.beidseitig(D.map(([x, z]) => [x, -18.68, z]), [0, 1, 0], GLASDACH); K.beidseitig([[609.25, 140.6], [622.35, 141]].flatMap(([x, z], i) => (i ? [[x, -18.86, z], [x, -18.66, z]] : [[x, -18.66, z], [x, -18.86, z]])), [0, 0, 1], STAHL);
    for (const t of [0.02, 0.35, 0.67, 0.98]) { const x = 609.25 + 13.1 * t, z = 140.55 + 0.4 * t, y = K.H(x, z); K.stange([x, y - 0.2, z], [x, -18.7, z], 0.04, STAHL); K.hindKreis(x, z, 0.07, y - 1, -18.7, 0.2, 6); }
    for (const y of [0.45, 0.95]) K.balken([609.4, h(y), 140.45], [622.2, h(y), 140.85], 0.04, 0.05, STAHL);
    lampe(rahmen(ALDI[0], ALDI[1]), 4.6, h(2.6));
  }

  // ---------- Werbeträger an der Einfahrt ----------
  {
    const a = [566.4, 125.7], b = [570, 127.8], P = rahmen(a, b), R = rahmen(b, a), g = K.H(568.2, 126.7);
    const tafel = (name, u0, u1, y0, y1, dick, col) => { kasten(P, u0, u1, y0, y1, -dick, dick, col); schild(name, P, u0, u1, y0, y1, dick + 0.03); schild(name, R, P.L - u1, P.L - u0, y0, y1, dick + 0.03); };
    for (const u of [1.68, 4.15]) { K.balken(P.auf(u, g - 0.3), P.auf(u, h(8.2)), 0.32, 0.2, STAHL, [P.rx, 0, P.rz]); const p = P.auf(u, 0); K.hindKreis(p[0], p[2], 0.2, g - 1, h(8.2), 0.3, 6); }
    tafel('dornseifer', 0.05, 4.15, h(6.88), h(7.9), 0.17, STAHL); tafel('aldi', 1.9, 4.09, h(3.85), h(6.49), 0.12, STAHL); tafel('backwelt', 2.0, 3.9, h(1.6), h(2.72), 0.08, DUNKEL);
    for (const y of [2.8, 3.72]) K.balken(P.auf(1.68, h(y)), P.auf(4.15, h(y)), 0.08, 0.08, STAHL);
  }
  // Fahnen: je zwei Hälften, leicht geknickt, damit sie nicht wie Bretter aussehen
  for (const [x, z] of [[573.2, 103.9], [572.7, 105.8], [572.1, 107.2], [591.7, 46.8], [591.7, 49.7], [591.5, 52.6]]) {
    const y = K.H(x, z), w = ((x * 7 + z * 13) % 1) * 0.5 - 0.25, c = [x + 0.45 * Math.cos(-1.22 + w), z + 0.45 * Math.sin(-1.22 + w)], e = [c[0] + 0.45 * Math.cos(-0.85 + w), c[1] + 0.45 * Math.sin(-0.85 + w)];
    K.stange([x, y - 0.3, z], [x, y + 8, z], 0.05, MAST, { n: 8, r1: 0.03 }); K.hindKreis(x, z, 0.08, y - 1, y + 8, 0.2, 6);
    schild('fahne', rahmen([x, z], c), 0.03, 0.45, y + 4.35, y + 7.85, 0.005, [0, 0.5]); schild('fahne', rahmen(c, e), 0, 0.45, y + 4.35, y + 7.85, 0.005, [0.5, 1]);
    schild('fahne', rahmen(e, c), 0, 0.45, y + 4.35, y + 7.85, 0.005, [0, 0.5]); schild('fahne', rahmen(c, [x, z]), 0, 0.42, y + 4.35, y + 7.85, 0.005, [0.5, 1]);
  }
  {   // Wegweiser „Einfahrt“
    const E = rahmen([571.55, 113.5], [572.65, 114.1]), y = K.H(572.1, 113.8);
    for (const u of [0.25, 0.85]) K.stange(E.auf(u, y - 0.2), E.auf(u, y + 1.2), 0.025, STAHL);
    schild('einfahrt', E, 0, 1.25, y + 0.95, y + 1.27, 0.04);
    K.beidseitig([E.auf(0.02, y + 0.97, 0.03), E.auf(1.05, y + 0.97, 0.03), E.auf(1.05, y + 1.25, 0.03), E.auf(0.02, y + 1.25, 0.03)], [-E.n[0], 0, -E.n[2]], HELL);
  }
  {   // Sonnenschirm vor dem Eingang
    const x = 602.6, z = 130.4, y = K.H(x, z), s = [y + 3.4], r = 2.4, e = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [x + a * 0.94 - b * 0.33, y + 2.4, z + a * 0.33 + b * 0.94]);
    K.stange([x, y - 0.1, z], [x, y + 3.3, z], 0.04, STAHL, { n: 8 }); K.hindKreis(x, z, 0.1, y - 1, y + 2.4, 0.2, 6);
    e.forEach((p, i) => { const q = e[(i + 1) % 4], m = [(p[0] + q[0]) / 2 - x, 0, (p[2] + q[2]) / 2 - z], l = Math.hypot(m[0], m[2]); K.beidseitig([p, q, [x, s[0], z]], [m[0] / l * 0.385, 0.923, m[2] / l * 0.385], TUCH, farbe('#dcd7c9')); });
  }
  hecke(K, [[565, 126.4], [562.9, 129.3], [560.4, 133.7]], 2.1, 1.0, zufall(566126));
}

function rossmannBeiwerk(K, schild) {
  const F = rahmen(...WAND.rFront), L = rahmen(...WAND.rLaden), S = rahmen(...WAND.rSued), rnd = zufall(557048);
  const kasten = (A, u0, u1, y0, y1, d0, d1, col) => { const p = A.auf((u0 + u1) / 2, 0, (d0 + d1) / 2); K.box(p[0], y0, p[2], u1 - u0, y1 - y0, d1 - d0, A.rx, A.rz, col); };
  const lampe = (A, u, y) => kasten(A, u - 0.12, u + 0.12, y - 0.1, y + 0.12, 0, 0.16, LAMPE);
  // ---------- Front ----------
  schild('rossmann', F, 16, 20.6, hr(4.0), hr(4.8), 0.07);
  lampe(F, 1.4, hr(3.55)); lampe(F, 6.5, hr(3.55));
  kasten(F, 20.12, 20.47, hr(-0.4), hr(3.6), -0.4, -0.05, DUNKEL); { const p = F.auf(20.3, 0, -0.22); K.hindKreis(p[0], p[2], 0.24, hr(-1), hr(3.6), 3.6, 6); }
  // ---------- zurückliegender Eingang: Plakat, Bügel, Schilder, Türrahmen ----------
  kasten(L, 0.55, 4.58, hr(0.28), hr(3.32), 0, 0.05, LAMPE); schild('plakatR', L, 0.62, 4.51, hr(0.35), hr(3.25), 0.08);
  kasten(L, 4.91, 13.42, hr(3.1), hr(3.58), 0, 0.07, HELL); kasten(L, 4.91, 13.42, hr(3.24), hr(3.31), 0.05, 0.085, R_ROT);
  kasten(L, 6.75, 7.56, hr(2.5), hr(3.32), 0.02, 0.1, HELL); schild('knopfR', L, 6.77, 7.54, hr(2.52), hr(3.3), 0.13);
  kasten(L, 9.27, 11.54, hr(2.5), hr(3.32), 0.02, 0.1, HELL); schild('schildR', L, 9.29, 11.52, hr(2.52), hr(3.3), 0.13);
  for (const [u0, u1] of [[9.13, 9.33], [11.4, 11.6]]) kasten(L, u0, u1, hr(0), hr(2.47), 0, 0.16, R_ROT);
  kasten(L, 9.13, 11.6, hr(2.32), hr(2.5), 0, 0.16, R_ROT);
  {   // halbhohe Mauer an der Nordseite des Eingangs, dahinter steigt die Zufahrt an
    const a = [561.3, 50.22], b = [557.12, 48.89], g = rahmen(a, b);
    kasten(g, 0, g.L, hr(-0.6), hr(1.87), -0.28, 0, DUNKEL);
    K.hindLinie([a[0], 0, a[1]], [b[0], 0, b[1]], 0.3, hr(-1), hr(1.87), 1.87);
  }
  // ---------- Südseite: Fallrohre ----------
  for (const u of [25, 31]) K.stange(S.auf(u, -16.3, 0.09), S.auf(u, -21.8, 0.09), 0.05, RINNE, { enden: false });
  // ---------- Balkone: Säulen und dunkle Brüstungen ----------
  for (const [x0, x1, z0, z1, oben] of [[545.3, 550.3, 60, 62.8, -10.75], [526.2, 531.2, 62.9, 66, -10.68]]) {
    for (const [x, z] of [[x0 + 0.25, z1 - 0.25], [x1 - 0.25, z1 - 0.25], [(x0 + x1) / 2, z1 - 0.25]]) { K.box(x, R_DACH, z, 0.24, -13.85 - R_DACH, 0.24, 1, 0, HELL); K.box(x, -13.25, z, 0.24, oben + 13.25, 0.24, 1, 0, HELL); }
    for (const [a, b] of [[[x0 + 0.06, z1 - 0.06], [x1 - 0.06, z1 - 0.06]], [[x1 - 0.06, z1 - 0.06], [x1 - 0.06, z0]], [[x0 + 0.06, z0], [x0 + 0.06, z1 - 0.06]]]) K.balken([a[0], -12.82, a[1]], [b[0], -12.82, b[1]], 0.05, 0.86, DUNKEL);
  }
  // ---------- Bäumchen auf dem Dachgrün ----------
  for (const [x, z, hoch, r] of [[525.9, 68.3, 2.4, 1.15], [536.7, 68.3, 2.05, 0.65], [550.3, 68.3, 2.05, 0.7], [555, 59.7, 1.45, 0.55], [554.3, 53.2, 1.4, 0.5]]) baeumchen(K, x, z, R_DACH, hoch, r, rnd);
  // ---------- Werbeträger an der Zufahrt: schräges rotes Rohr mit weißem Schild ----------
  {
    const x = 575.25, z = 54.1, y = K.H(x, z), P = rahmen([575.25, 54.28], [577, 54.9]), R = rahmen([577, 54.9], [575.25, 54.28]);
    K.stange([x, y - 0.3, z], [x - 0.42, hr(5.7), z - 0.15], 0.14, R_ROT, { n: 10 }); K.hindKreis(x, z, 0.2, y - 1, hr(5.7), 0.3, 6);
    kasten(P, 0.12, 1.72, hr(3.94), hr(5.63), -0.09, 0.09, HELL);
    schild('turm', P, 0, 1.83, hr(3.84), hr(5.73), 0.11); schild('turm', R, P.L - 1.83, P.L, hr(3.84), hr(5.73), 0.11);
    for (const h0 of [4.3, 5.3]) K.balken([x - 0.3, hr(h0), z - 0.05], P.auf(0.2, hr(h0)), 0.06, 0.06, R_ROT);
  }
  hecke(K, [[577.4, 55.8], [574.6, 64.5], [570.4, 77.8]], 0.85, 1.0, rnd);
}

/**
 * Alles, was keine Wand und kein Dach ist: Schilder, Fahnen, Balken, Rinnen, Markisen, Hecken. da = umgebaute Märkte
 * (Ergebnis von maerkteUmbauen), H(x, z) = Geländehöhe → { group, obstacles }
 */
export function buildMaerkte(H, da) {
  const K = new Kleinteile(H), S = new Teil(), bogen = schilderBogen();
  /** Schild an der Wand A: u0…u1 breit, y0…y1 hoch, d Meter davor; teil = nur dieser Abschnitt des Bildes (0…1) */
  const schild = (name, A, u0, u1, y0, y1, d, teil = [0, 1]) => {
    const [a, v0, b, v1] = bogen.wo[name], l = a + (b - a) * teil[0], r = a + (b - a) * teil[1];
    S.quad(A.auf(u0, y0, d), A.auf(u1, y0, d), A.auf(u1, y1, d), A.auf(u0, y1, d), A.n, null, [l, v0], [r, v0], [r, v1], [l, v1]);
  };
  for (const [name, bauen] of [['rewe', reweBeiwerk], ['rossmann', rossmannBeiwerk]]) {
    if (!da.includes(name)) continue;
    try { bauen(K, schild); } catch (err) { console.warn('Beiwerk am Markt unvollständig:', name, err); }
  }
  const group = new THREE.Group();
  group.name = 'muchMaerkte';
  const mats = [
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: bogen.tex, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  ];
  [K.mesh(mats[0]), S.mesh(mats[1])].forEach((m, i) => { if (!m) return; m.castShadow = i === 0; m.receiveShadow = true; m.name = 'maerkte'; group.add(m); });
  group.userData.dispose = () => {
    for (const m of group.children) m.geometry.dispose();
    for (const m of mats) m.dispose();
    bogen.tex.dispose();
  };
  return { group, obstacles: K.obstacles };
}
