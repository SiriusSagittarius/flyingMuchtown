import * as THREE from 'three';

/**
 * Echte Fassaden für Much (Sven, 23.12.2026: „wie bekommen wir die fenster positonen für die hauser“, „garagen könnte man
 * auch besser machen“, „die farben der hauser kann man doch eigentlich sehr gut erkennen“).
 *
 * assets/nrw/much/fassaden.json sagt je Haus, woraus die Wände sind, welche Farbe sie haben und wo Fenster, Türen und Tore
 * sitzen. tools/fassaden_finden.py hat das im 3D-Modell des Landes gemessen (Geobasis NRW, frei nutzbar). Wo dort eine Wand
 * verdeckt ist, hat das Werkzeug die Reihen mit denselben Achsen und Geschossen weitergeführt. Nicht messbar sind Rahmenfarbe,
 * Gardinen, Sockel und die Bauart von Haustür und Tor: die werden hier je Haus gewürfelt, immer gleich für dasselbe Haus.
 * Schulstraße 16–20 hat Sven von Hand gemacht: das Werkzeug lässt alles im Umkreis von 38 m aus, dort bleibt alles beim Alten.
 *
 * Gezeichnet wird in den Haus-Puffer der Kachel (kein eigener Draw-Call). Eine Öffnung sind nur zwei Dreiecke, die genau in der
 * Wand liegen: buildingMaterial in nrw-level.js rechnet die Tiefe (Laibung), die Einfassung und die Spiegelung im Glas dazu und
 * holt sie im Bild ein Promille näher heran, damit nichts flimmert. Die Wände selbst werden deshalb nicht zerschnitten.
 */

const PX = 256;
/** Bauarten, Nummern wie in fassaden.json. m = so viele Meter deckt eine Kachel, bezug = mittlere Farbe der Kachel. */
const PUTZ = 0, SCHIEFER = 1, FACHWERK = 2, ZIEGEL = 3, KLINKER = 4, HOLZ = 5, BRUCHSTEIN = 6;
const STOFF = [
  { ebene: 'gaube_putz', m: 3, bezug: '#f3f0e9', bis: [0, 1.1] },
  { ebene: 'gaube_schiefer', m: 2.25, bezug: '#464a52', bis: [0.8, 1.7], kraft: 0.6 },   // Schiefer glänzt im Luftbild heller, als er ist
  { ebene: 'wand_fachwerk', m: 3 },
  { ebene: 'wand_ziegel', m: 2, bezug: '#8a5240', bis: [0.65, 1.5] },
  { ebene: 'wand_klinker', m: 2, bezug: '#cdaf7d', bis: [0.65, 1.25] },
  { ebene: 'gaube_brett', m: 2, bezug: '#e4e1da', bis: [0, 1.1] },
  { ebene: 'wand_bruchstein', m: 2 },
];
/** So heißen die Bauarten bei den Gauben (much-gauben.js: ein bündiger Giebel sieht aus wie das Haus). */
const STIL = ['house', 'slate', 'fachwerk', 'brick', 'klinker', 'holz', 'house'];
/** Fassadentypen aus nrw-level.js und much-shops.js, die Sven für ein Haus festgelegt hat → Bauart. Andere bleiben, wie sie sind. */
const BAUART = { house: PUTZ, house2: PUTZ, plain: PUTZ, slate: SCHIEFER, fachwerk: FACHWERK, brick: ZIEGEL, klinker: KLINKER };
/** Ladenhäuser in der engen Hauptstraße: im 3D-Modell fast ganz verdeckt, dort bleibt das neutrale Ladenlokal. */
const LASSEN = new Set(['Hauptstraße 18', 'Hauptstraße 20']);

// ---------------------------------------------------------------------------------------------------------------
// Bilder (Ebenen wand_fachwerk und oeff_* in nrw-level.js, je 256 × 256)
// ---------------------------------------------------------------------------------------------------------------
export const GLAS = ['#4d5d69', '#26313a', '#182026'], MILCH = ['#b9c4c9', '#93a1a8', '#7e8c94'];

export function zufall(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function blatt() {
  const c = document.createElement('canvas');
  c.width = c.height = PX;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

/**
 * Bild einer Öffnung von b × h Metern. mal(q) zeichnet in Metern ab der linken oberen Ecke. Was q.fest malt, nimmt im Spiel den
 * Ton von Rahmen, Tür oder Tor an. Was q.glas malt, bekommt halbe Deckkraft: daran erkennt der Shader Glas.
 */
export function oeffnung(b, h, mal) {
  const [c, g] = blatt(), m = blatt()[1], sx = PX / b, sy = PX / h;
  const feld = (k, x, y, w, t, f) => { k.fillStyle = f; k.fillRect(x * sx, y * sy, w * sx, t * sy); };
  const q = {
    b, h,
    fest: (x, y, w, t, f = '#ffffff') => { feld(g, x, y, w, t, f); feld(m, x, y, w, t, '#ffffff'); },
    dahinter: (x, y, w, t, f) => feld(g, x, y, w, t, f),                       // Gardine hinter der Scheibe: bleibt Glas
    dunkel: (x, y, w, t, a) => feld(g, x, y, w, t, `rgba(0,0,0,${a})`),
    hell: (x, y, w, t, a) => feld(g, x, y, w, t, `rgba(255,255,255,${a})`),
    glas: (x, y, w, t, farben = GLAS) => {
      const v = g.createLinearGradient(x * sx, y * sy, (x + w) * sx, (y + t) * sy);
      farben.forEach((f, i) => v.addColorStop(i / (farben.length - 1), f));
      feld(g, x, y, w, t, v);
      feld(m, x, y, w, t, '#000000');
      q.dunkel(x, y, w, 0.02, 0.35);
      q.dunkel(x, y, 0.014, t, 0.25);
    },
  };
  mal(q);
  const bild = g.getImageData(0, 0, PX, PX), maske = m.getImageData(0, 0, PX, PX).data;
  for (let i = 0; i < maske.length; i += 4) bild.data[i + 3] = 128 + (maske[i] >> 1);
  g.putImageData(bild, 0, 0);
  return c;
}

/** Fenster oder Glastür mit n Flügeln. o: gardine (1 seitlich, 2 halbhoch), rollo (Anteil unten), sprossen, milch, gitter. */
export function fensterBild(b, h, n, o = {}) {
  return oeffnung(b, h, (q) => {
    const ra = 0.05, fl = 0.055, sw = (b - 2 * ra) / n, gy = ra + fl, gh = h - 2 * gy;
    q.fest(0, 0, b, h);
    q.dunkel(ra, ra - 0.005, b - 2 * ra, 0.01, 0.28);                          // Fugen zwischen Rahmen und Flügeln
    q.dunkel(ra, h - ra - 0.005, b - 2 * ra, 0.01, 0.28);
    q.dunkel(ra - 0.004, ra, 0.008, h - 2 * ra, 0.28);
    q.dunkel(b - ra - 0.004, ra, 0.008, h - 2 * ra, 0.28);
    for (let i = 0; i < n; i++) {
      const x = ra + i * sw, gx = x + fl, gw = sw - 2 * fl;
      if (i) q.dunkel(x - 0.004, ra, 0.008, h - 2 * ra, 0.32);
      q.glas(gx, gy, gw, gh, o.milch ? MILCH : GLAS);
      if (o.gardine === 1 && (i === 0 || i === n - 1)) {
        for (const links of n === 1 ? [true, false] : [i === 0]) {
          const breit = Math.min(0.24, gw * 0.42), x0 = links ? gx : gx + gw - breit;
          q.dahinter(x0, gy, breit, gh, 'rgba(222,217,206,0.82)');
          for (let f = 0.01; f < breit; f += 0.045) q.dunkel(x0 + f, gy, 0.016, gh, 0.17);
        }
      } else if (o.gardine === 2) {
        q.dahinter(gx, gy + gh * 0.42, gw, gh * 0.58, 'rgba(226,224,216,0.5)');
        for (let f = 0.02; f < gw; f += 0.06) q.dunkel(gx + f, gy + gh * 0.42, 0.014, gh * 0.58, 0.1);
      }
      if (o.sprossen) for (const k of [1 / 3, 2 / 3]) q.fest(gx, gy + gh * k - 0.013, gw, 0.026);
      if (o.gitter) q.fest(gx, h - 0.98, gw, 0.05);                            // Querholz auf Brüstungshöhe
    }
    if (o.gitter) {                                                           // Geländer vor der Fenstertür
      for (let x = 0.03; x < b; x += 0.105) q.fest(x, h - 0.95, 0.018, 0.86, '#d3d3d0');
      q.fest(0, h - 1.0, b, 0.045, '#dededb');
      q.fest(0, h - 0.12, b, 0.035, '#dededb');
    }
    if (o.rollo) {
      const t = o.rollo * h;
      q.fest(0.02, 0, b - 0.04, t, '#ebeae5');
      for (let y = 0.05; y < t; y += 0.055) q.dunkel(0.02, y, b - 0.04, 0.013, 0.2);
      q.fest(0.02, t - 0.02, b - 0.04, 0.045, '#d6d5cf');
      q.dunkel(0.02, t + 0.025, b - 0.04, 0.05, 0.35);
    }
  });
}

const TUER_B = 1.05, TUER_H = 2.12;
/** Zarge mit Türblatt, gemeinsam für alle Haustüren. */
function tuerblatt(q) {
  q.fest(0, 0, q.b, q.h, '#f4f4f2');
  q.dunkel(0.06, 0.06, q.b - 0.12, q.h - 0.06, 0.45);
  q.fest(0.072, 0.072, q.b - 0.144, q.h - 0.09);
}
/** Glatt mit Nuten, schmalem Glasstreifen und Griffstange. */
const tuerGlatt = () => oeffnung(TUER_B, TUER_H, (q) => {
  tuerblatt(q);
  for (const y of [0.42, 0.82, 1.22, 1.62]) q.dunkel(0.09, y, 0.52, 0.013, 0.25);
  q.fest(0.655, 0.24, 0.21, 1.6, '#e6e6e4');
  q.glas(0.68, 0.265, 0.16, 1.55, MILCH);
  q.fest(0.125, 0.72, 0.034, 0.8, '#aeb2b6');
  q.dunkel(0.159, 0.74, 0.014, 0.8, 0.28);
});
/** Großes geteiltes Glasfeld, unten eine Füllung. */
const tuerGlasfeld = () => oeffnung(TUER_B, TUER_H, (q) => {
  tuerblatt(q);
  q.dunkel(0.21, 0.2, 0.64, 1.14, 0.3);
  q.glas(0.225, 0.215, 0.61, 1.11, MILCH);
  q.fest(0.515, 0.215, 0.03, 1.11);
  for (const y of [0.57, 0.94]) q.fest(0.225, y, 0.61, 0.03);
  q.dunkel(0.225, 1.45, 0.61, 0.48, 0.2);
  q.fest(0.24, 1.468, 0.58, 0.447);
  q.fest(0.11, 1.0, 0.045, 0.16, '#b4b6b8');
  q.dunkel(0.11, 1.16, 0.045, 0.012, 0.35);
});
/** Alte Haustür: Oberlicht, zwei kleine Scheiben, Kassetten. */
const tuerAlt = () => oeffnung(TUER_B, TUER_H, (q) => {
  q.fest(0, 0, q.b, q.h, '#f4f4f2');
  q.glas(0.1, 0.07, 0.85, 0.27);
  q.fest(0.515, 0.07, 0.025, 0.27);
  q.dunkel(0.06, 0.39, q.b - 0.12, q.h - 0.39, 0.45);
  q.fest(0.072, 0.402, q.b - 0.144, q.h - 0.42);
  for (const x of [0.17, 0.57]) {
    q.dunkel(x - 0.012, 0.498, 0.334, 0.474, 0.3);
    q.glas(x, 0.51, 0.31, 0.45);
    for (const [y, t] of [[1.06, 0.4], [1.55, 0.42]]) {
      q.dunkel(x, y, 0.31, t, 0.3);
      q.hell(x + 0.012, y + t - 0.012, 0.31, 0.012, 0.5);
      q.fest(x + 0.02, y + 0.02, 0.27, t - 0.04, '#f6f6f4');
    }
  }
  q.fest(0.095, 1.1, 0.04, 0.14, '#b99a55');
});

const TOR_B = 2.5, TOR_H = 2.15;
/** Sektionaltor: fünf Felder mit Sicke. */
const torSektional = () => oeffnung(TOR_B, TOR_H, (q) => {
  q.fest(0, 0, q.b, q.h, '#fbfbf9');
  const f = q.h / 5;
  for (let i = 0; i < 5; i++) {
    q.dunkel(0, i * f, q.b, 0.014, 0.38);
    q.hell(0, i * f + 0.014, q.b, 0.01, 0.5);
    q.dunkel(0, (i + 0.5) * f, q.b, 0.009, 0.17);
  }
  q.dunkel(0, 0, 0.02, q.h, 0.25);
  q.dunkel(q.b - 0.02, 0, 0.02, q.h, 0.25);
  q.dunkel(0, q.h - 0.03, q.b, 0.03, 0.6);                                     // Gummileiste am Boden
});
/** Schwingtor aus Blech mit senkrechten Sicken. */
const torSchwing = () => oeffnung(TOR_B, TOR_H, (q) => {
  q.fest(0, 0, q.b, q.h, '#f2f2ef');
  q.dunkel(0.05, 0.05, q.b - 0.1, 0.012, 0.35);
  for (let x = 0.09; x < q.b - 0.08; x += 0.098) {
    q.dunkel(x, 0.07, 0.013, q.h - 0.14, 0.22);
    q.hell(x + 0.013, 0.07, 0.011, q.h - 0.14, 0.4);
  }
  q.dunkel(0, 0, 0.02, q.h, 0.3);
  q.dunkel(q.b - 0.02, 0, 0.02, q.h, 0.3);
  q.dunkel(0, q.h - 0.03, q.b, 0.03, 0.55);
  q.fest(q.b / 2 - 0.07, 1.12, 0.14, 0.035, '#77797c');
});
/** Zweiflügeliges Holztor aus Brettern. */
const torHolz = (rnd) => oeffnung(TOR_B, TOR_H, (q) => {
  for (let i = 0; i < 20; i++) {
    const x = i * 0.125, l = 222 + rnd() * 33;
    q.fest(x, 0, 0.126, q.h, `rgb(${l | 0},${(l - 3) | 0},${(l - 8) | 0})`);
    q.dunkel(x + 0.03 + rnd() * 0.05, 0, 0.006, q.h, 0.1);
    q.dunkel(x, 0, 0.012, q.h, 0.4);
  }
  q.dunkel(q.b / 2 - 0.012, 0, 0.026, q.h, 0.7);
  for (const y of [0.32, 1.74]) for (const x of [0.03, q.b - 0.88]) q.fest(x, y, 0.85, 0.05, '#4c4c4c');
  q.dunkel(0, 0, q.b, 0.025, 0.4);
  q.dunkel(0, q.h - 0.03, q.b, 0.03, 0.5);
});

/** Fachwerkwand ohne Fenster: 3 m breit und genau ein Geschoss hoch, nahtlos. Balken an den Fenstern malt der Shader. */
function fachwerkBild(rnd) {
  const [c, g] = blatt(), px = PX / 3;
  g.fillStyle = '#f4f1e8';
  g.fillRect(0, 0, PX, PX);
  for (let i = 0; i < 2200; i++) {
    const v = rnd() < 0.5 ? 0 : 255, d = 1 + rnd() * 2;
    g.fillStyle = `rgba(${v},${v},${v},${(0.06 * rnd()).toFixed(3)})`;
    g.fillRect(rnd() * PX, rnd() * PX, d, d);
  }
  const balken = (p) => {
    const l = rnd() * 8;
    g.fillStyle = `rgb(${(43 + l) | 0},${(34 + l) | 0},${(27 + l) | 0})`;
    g.beginPath();
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  const quer = (y, h) => balken([[0, y], [PX, y], [PX, y + h], [0, y + h]]);
  balken([[6, PX], [px - 20, 0], [px - 6, 0], [20, PX]]);                        // Streben in den beiden äußeren Feldern
  balken([[PX - 6, PX], [2 * px + 20, 0], [2 * px + 6, 0], [PX - 20, PX]]);
  quer(138, 11);                                                              // Riegel
  for (const x of [0, px, 2 * px, PX]) balken([[x - 6.5, 0], [x + 6.5, 0], [x + 6.5, PX], [x - 6.5, PX]]);
  quer(0, 10);                                                                // Rähm oben, Schwelle unten
  quer(PX - 13, 13);
  return c;
}

/** Bilder für das Fassaden-Array: { wand_fachwerk, oeff_… } als { image }. */
export function fassadenTexturen() {
  const rnd = zufall(2412);
  const bilder = {
    wand_fachwerk: fachwerkBild(rnd),
    oeff_fenster1: fensterBild(0.9, 1.35, 1),
    oeff_fenster1g: fensterBild(0.9, 1.35, 1, { gardine: 1 }),
    oeff_fenster2: fensterBild(1.35, 1.35, 2),
    oeff_fenster2g: fensterBild(1.35, 1.35, 2, { gardine: 1 }),
    oeff_fenster2h: fensterBild(1.35, 1.35, 2, { gardine: 2 }),
    oeff_fenster2r: fensterBild(1.35, 1.35, 2, { rollo: 0.55 }),
    oeff_fenster2s: fensterBild(1.25, 1.35, 2, { sprossen: true }),
    oeff_fenster3: fensterBild(2.0, 1.25, 3),
    oeff_fenster3g: fensterBild(2.0, 1.25, 3, { gardine: 1 }),
    oeff_klein: fensterBild(0.75, 0.75, 1, { milch: true }),
    oeff_glastuer1: fensterBild(1.0, 2.15, 1, { gardine: 1 }),
    oeff_glastuer2: fensterBild(1.7, 2.15, 2),
    oeff_gitter: fensterBild(1.4, 2.15, 2, { gitter: true }),
    oeff_haustuer1: tuerGlatt(),
    oeff_haustuer2: tuerGlasfeld(),
    oeff_haustuer3: tuerAlt(),
    oeff_tor1: torSektional(),
    oeff_tor2: torSchwing(),
    oeff_tor3: torHolz(rnd),
  };
  return Object.fromEntries(Object.entries(bilder).map(([k, image]) => [k, { image }]));
}

// ---------------------------------------------------------------------------------------------------------------
// Ein Haus
// ---------------------------------------------------------------------------------------------------------------
const farbe = (s) => new THREE.Color(s);
const WEISS = farbe('#ffffff'), STEIN = farbe('#aca79d');
/** Einfassung einer Öffnung (Nummer liest der Shader): Überstand seitlich, oben, unten. 0 Fensterbank, 1 weiße Bretter, 2 Balken. */
const EINFASSUNG = [[0, 0, 0.05], [0.1, 0.09, 0.07], [0.12, 0.09, 0.1]];

/** Gemessene Farbe → Ton, mit dem die Kachel der Bauart genau diese Farbe zeigt. */
function tonFuer(art, hex) {
  const s = STOFF[art];
  if (!hex || !s.bezug) return WEISS;
  const c = farbe(hex), r = farbe(s.bezug), [lo, hi] = s.bis;
  const k = (a, b) => Math.min(hi, Math.max(lo, (a / b) ** (s.kraft || 1)));
  return c.setRGB(k(c.r, r.r), k(c.g, r.g), k(c.b, r.b), THREE.LinearSRGBColorSpace);
}

/**
 * Im amtlichen Modell enden die Wände unten waagrecht. Am Hang oder neben einer Einfahrt liegt das Gelände oft tiefer, dann stand das
 * Haus sichtbar in der Luft (Dezember 2026: über 800 Häuser). → Höhe, bis zu der die Fläche p nach unten gehen muss, oder null: sitzt
 * schon im Boden oder beginnt erst weiter oben. (nx, nz) = nach außen.
 */
export function wandFuss(p, nx, nz, fuss, H) {
  let y0 = Infinity, tief = Infinity;
  for (let i = 1; i < p.length; i += 3) y0 = Math.min(y0, p[i]);
  if (!(y0 < fuss + 0.3)) return null;
  for (let i = 0; i < p.length; i += 3) {
    const j = (i + 3) % p.length;
    if (p[i + 1] > y0 + 0.05 || p[j + 1] > y0 + 0.05) continue;               // nur die Unterkante
    const n = Math.max(1, Math.ceil(Math.hypot(p[j] - p[i], p[j + 2] - p[i + 2]) / 0.5));
    for (let k = 0; k <= n; k++) {
      const x = p[i] + (p[j] - p[i]) * k / n, z = p[i + 2] + (p[j + 2] - p[i + 2]) * k / n;
      tief = Math.min(tief, H(x, z), H(x + nx * 0.3, z + nz * 0.3));
    }
  }
  return tief < y0 + 0.05 ? { y0, bis: tief - 0.35 } : null;
}

const TRITT = 0.3, HUB = 0.17;             // Stufen vor den Türen: Tiefe und Höhe
/**
 * Podeste und Stufen vor den Türen, auf denen man steht. dazu(her, auf, stufen) merkt sich eine Treppe (treppe in fassadeBauen);
 * hoehe(x, z, fuss) → Laufhöhe, -Infinity wo keine ist oder sie höher liegt, als man von fuss aus steigen kann. Über die Stufen geht es
 * schräg durch ihre Mitte, damit der Blick nicht springt.
 */
export function tritteRaster() {
  const ZELLE = 8, R = new Map(), nr = (v) => Math.floor(v / ZELLE);
  const herAus = ([kx, kz, ku, nx, nz, off]) => (x, z) => [kx * x + kz * z + ku, nx * x + nz * z - off];
  return {
    merkt: null,                                                                       // Liste, in die nrw-level.js die Treppen einer Kachel zum Aufheben mitschreibt
    wieder({ k, h, ...T }) { T.her = herAus(h); for (const n of k) { if (!R.has(n)) R.set(n, []); R.get(n).push(T); } },
    dazu(h, auf, stufen) {
      const her = herAus(h), felder = [];
      const [a, b, , t, , oben] = stufen[0], n = stufen.length - 1, E = stufen[n];
      const quer = !n || E[2] > 0 ? 0 : E[0] > a ? 1 : -1, T = { her, a, b, t, oben, n, quer };
      const P = [a, b, E[0], E[1]].flatMap((u) => [auf(u, 0), auf(u, 0, E[3])]), x = P.map((p) => p[0]), z = P.map((p) => p[2]);
      for (let i = nr(Math.min(...x)); i <= nr(Math.max(...x)); i++) for (let j = nr(Math.min(...z)); j <= nr(Math.max(...z)); j++) {
        const k = i * 4096 + j;
        if (!R.has(k)) R.set(k, []);
        R.get(k).push(T); felder.push(k);
      }
      this.merkt?.push({ k: felder, h, a, b, t, oben, n, quer });
    },
    hoehe(x, z, fuss) {
      let y = -Infinity;
      for (const T of R.get(nr(x) * 4096 + nr(z)) || []) {
        const [u, d] = T.her(x, z), s = T.quer > 0 ? u - T.b : T.quer ? T.a - u : d - T.t;      // s = so weit vor der Kante des Podests
        if (s > T.n * TRITT || d < -0.3 || (T.quer ? d > T.t || s < T.a - T.b : u < T.a || u > T.b)) continue;
        const h = T.oben - (T.n && s > -TRITT / 2 ? HUB * (s / TRITT + 0.5) : 0);
        if (h > y && h <= fuss + 0.45) y = h;
      }
      return y;
    },
  };
}

/**
 * Wände, Fenster, Türen und Tore eines Hauses in den Puffer seiner Kachel → { stil, ton } für die Gauben, oder null: dann
 * passt die Liste nicht zu diesem Haus und nrw-level.js zeichnet es wie früher.
 * o: b (Gebäude), e (Zeile aus fassaden.json), groessen (Tabelle [Breite, Höhe, Art] in cm), buf, hull,
 *    gruppen(b) → Wände je Ebene, flaeche(buf, hull, p, n, uv, ton, ebene), schnitt(p, y, oben), ebene(name), H(x, z),
 *    fest ({ stil, ton }: Bauart und Farbe hat Sven festgelegt) oder null, fronten (gemalte Ladenfronten davor),
 *    nah (in der Spielfläche: mit Stufen), belegt(x, z): dort ist ein Haus oder eine Straße, keine Stufen, rng, stufen (Flächen, die nrw-level.js zeichnet),
 *    tritte (tritteRaster): merkt sich Podeste und Stufen zum Daraufstehen.
 * Von Hand eingetragen (Haus 44, Sven 24.12.2026): e.p = Wandgruppen in glattem Putz, auch wenn das Haus sonst Fachwerk ist;
 * e.r = Farbe der Fensterrahmen;
 * e.z = Flächen vor der Wand oder über dem Dach: [Ebene, Farbe, Kachel in m (0 = ein Bild je Fläche), vier Ecken x, y, z gegen den Uhrzeigersinn].
 */
export function fassadeBauen(o) {
  const { b, e, rng } = o;
  if (LASSEN.has(b.addr) || b.raisedBy || b._terraceSplit || b._baySplit) return null;     // aufgestockt oder umgebaut (nrw-level.js)
  const { groups, misc } = o.gruppen(b);
  if (groups.length !== e.n) return null;                                     // andere Wände als beim Messen
  const aus = (l) => l[Math.min(l.length - 1, (rng() * l.length) | 0)];

  // ---------- Bauart und Farbe ----------
  let [art, hex] = e.m || [PUTZ, null], oben = e.o || null;
  if (o.fest) {
    const a = BAUART[o.fest.stil];
    if (a === undefined) return null;                                         // Kirche, Bank, neutrales Ladenlokal
    if (a !== art) { art = a; hex = null; }
    if (o.fest.ton) hex = o.fest.ton;
    if (art === SCHIEFER || art === FACHWERK) oben = null;
    if (art !== PUTZ && hex && farbe(hex).equals(WEISS)) hex = null;           // weiß heißt dort: die Kachel, wie sie ist
  }
  if (!hex && art === PUTZ) hex = aus(['#fafafa', '#fbfaf6', '#f6f1ea', '#f4ead6', '#f2e3cf', '#efe6dc']);
  const haus = e.f ? 1 : 0, alt = art === FACHWERK || art === SCHIEFER, flach = b.rt === 1000;   // ohne Geschosse = Garage
  const F0 = haus ? e.f[0] / 100 : b.y0, hs = haus ? e.f[1] / 100 : 2.75;
  const stoff = (a, h) => ({ art: a, ton: tonFuer(a, h), nr: o.ebene(STOFF[a].ebene) });
  const wand = stoff(art, hex), ueber = oben && stoff(oben[0], oben[1]), yO = oben ? oben[2] / 100 : Infinity;
  const balken = e.x?.length ? stoff(FACHWERK, null) : null;
  const glatt = e.p?.length ? { wand: stoff(PUTZ, '#f7f6f2'), sockel: stoff(PUTZ, '#b4afa5') } : null;
  const s = rng(), grau = aus(['#8f8b84', '#a49e93', '#7a7874', '#9a8f80', '#74777a']);
  const sockel = !haus ? null : art === FACHWERK || (art === SCHIEFER && s < 0.6) ? stoff(BRUCHSTEIN, null)
    : art === SCHIEFER || art === HOLZ || s < (art === PUTZ ? 0.62 : 0.35) ? stoff(PUTZ, grau) : null;
  const kante = stoff(PUTZ, flach ? aus(['#3f4448', '#8f9498', '#e8e7e2', '#6b5a4a', '#55595d'])
    : aus(['#8e9499', '#8e9499', '#e9e9e6', '#e9e9e6', '#6e5a4c']));            // Blech am Flachdach oder Dachrinne
  const rand = flach ? (haus ? 0.24 : 0.17) : 0.1;

  // Erst alles sammeln, dann in einem Zug in den Puffer: ein Fehler lässt die Kachel heil
  const flaechen = [], platten = [];

  // ---------- Wände, von unten nach oben: Sockel, Wand, Verkleidung oben, Dachkante ----------
  groups.forEach((G, k) => {
    const rx = G.hx / G.hl, rz = G.hz / G.hl;
    let u0 = Infinity, u1 = -Infinity;
    for (const it of G.items) {
      const p = it.p;
      it.u0 = Infinity; it.u1 = -Infinity; it.y0 = Infinity; it.y1 = -Infinity; it.off = 0;
      for (let i = 0; i < p.length; i += 3) {
        const u = p[i] * rx + p[i + 2] * rz;
        it.u0 = Math.min(it.u0, u); it.u1 = Math.max(it.u1, u);
        it.y0 = Math.min(it.y0, p[i + 1]); it.y1 = Math.max(it.y1, p[i + 1]);
        it.off += (p[i] * it.nrm[0] + p[i + 2] * it.nrm[2]) / Math.hypot(it.nrm[0], it.nrm[2]) / (p.length / 3);
      }
      u0 = Math.min(u0, it.u0); u1 = Math.max(u1, it.u1);
    }
    G.U0 = u0; G.U1 = u1; G.rx = rx; G.rz = rz;
    let tief = Infinity;                                                      // tiefste Stelle des Geländes vor der Wand
    for (let i = 0; i <= 6; i++) {
      const u = u0 + (u1 - u0) * i / 6, d = G.off + 0.4;
      tief = Math.min(tief, o.H(rx * u + G.nx * d, rz * u + G.nz * d));
    }
    // Sockel bis unter den Erdgeschossboden; steht am Hang ein ganzer Keller frei, nur ein Streifen über dem Boden
    let yS = sockel ? F0 - 0.06 : -Infinity;
    if (e.s) yS = e.s / 100;                                                  // gemessene Oberkante (Kloster, tools/kloster_bauen.py)
    else if (yS > tief + 1.15) yS = tief + 0.6;
    if (yS < tief + 0.08) yS = -Infinity;
    const holz = balken && e.x.includes(k), hell = glatt && e.p.includes(k);
    const unten = hell ? glatt.wand : holz ? balken : wand, drueber = holz || hell ? null : ueber;
    G.glatt = !!hell;
    G.art = (y) => (drueber && y > yO ? drueber.art : unten.art);
    for (const it of G.items) {
      const { nrm, y1 } = it;
      let p = it.p;
      if (o.stufen?.has(p)) continue;                                         // schmale Stufe im Dach: zeichnet nrw-level.js
      const f = wandFuss(p, G.nx, G.nz, b.y0, o.H);
      if (f) { p = p.map((v, i) => (i % 3 === 1 && v < f.y0 + 0.05 ? f.bis : v)); it.y0 = Math.min(it.y0, f.bis); }    // bis in den Boden
      let gerade = 0;                                                         // Länge der waagrechten Oberkante
      for (let i = 0; i < p.length; i += 3) {
        const j = (i + 3) % p.length;
        if (p[i + 1] > y1 - 0.02 && p[j + 1] > y1 - 0.02) gerade += Math.hypot(p[j] - p[i], p[j + 2] - p[i + 2]);
      }
      const zonen = [[yS, hell && sockel ? glatt.sockel : sockel], [drueber ? yO : -Infinity, unten], [gerade > 1 ? y1 - rand : Infinity, drueber || unten], [Infinity, kante]];
      let rest = p, ab = -Infinity;
      for (const [bis, st] of zonen) {
        if (bis <= ab) continue;
        const teil = bis === Infinity ? rest : o.schnitt(rest, bis, false);
        if (teil.length >= 9) {
          const m = STOFF[st.art].m;
          const uv = st.art === FACHWERK ? (x, y, z) => [(x * rx + z * rz - u0) / m, (y - F0) / hs] : (x, y, z) => [(x * rx + z * rz - u0) / m, y / m];
          flaechen.push([teil, nrm, uv, st.ton, st.nr]);
        }
        if (bis === Infinity) break;
        rest = o.schnitt(rest, bis, true);
        ab = bis;
        if (rest.length < 9) break;
      }
    }
  });
  for (const { p, nrm } of misc) flaechen.push([p, nrm, (x, y, z) => [(x + z) / 3, y / 3], wand.ton, wand.nr]);

  // ---------- Fenster, Türen, Tore ----------
  const r = rng();
  const rahmenArt = r < (alt ? 0.9 : 0.68) ? 0 : r < (alt ? 0.98 : 0.87) ? 1 : 2;      // weiß, Holz, anthrazit
  const rahmen = farbe(e.r ? e.r : rahmenArt === 0 ? '#f6f6f3' : aus(rahmenArt === 1 ? ['#6b4a30', '#7d583a', '#57402c'] : ['#3b4046', '#4b5056']));
  const tuer = farbe(aus(alt ? ['#2f4a3a', '#5a3a24', '#6b4630', '#f3f1ea', '#6e2c28', '#2c3f57']
    : rahmenArt === 1 ? ['#6b4630', '#5a3a24', '#7d583a'] : rahmenArt === 2 ? ['#3b4046', '#4b5056', '#f3f1ea']
    : ['#f3f1ea', '#f3f1ea', '#fafaf8', '#6b4630', '#5a3a24', '#3b4046', '#4b5056', '#2f4a3a', '#7a2f2a', '#2c3f57']));
  const t = rng(), tuerBild = 'oeff_haustuer' + (alt ? (t < 0.75 ? 3 : 2) : t < 0.48 ? 1 : t < 0.84 ? 2 : 3);
  const sprossen = (alt && rng() < 0.55) || !!e.k, wohnt = /^31001_1/.test(b.fn || '');
  const tor = e.t ? ['oeff_tor' + (e.t[0] + 1), farbe(e.t[1])] : ['oeff_tor1', rahmen];
  /** Oberkante der gemalten Ladenfront vor dieser Stelle der Wand: -Infinity ohne Front, Infinity, wenn sie die ganze Wand bedeckt. */
  const frontkante = (P, nx, nz) => o.fronten.reduce((m, { front: F, full, base, top }) => {
    if (nx * F.nx + nz * F.nz < 0.9) return m;
    const u = P[0] * F.rx + P[2] * F.rz, d = P[0] * F.nx + P[2] * F.nz;
    return u > F.u0 - 0.05 && u < F.u1 + 0.05 && d > F.off - 0.75 && d < F.off + 0.2 ? Math.max(m, full ? Infinity : base + top) : m;
  }, -Infinity);

  /** Quader vor der Wand (Stufe): u von a0 bis a1, d Meter vor der Wand von d0 bis d1, ohne Rückseite und Boden. */
  const stufe = (auf, a0, a1, d0, d1, y0, y1) => {
    const E = [auf(a0, y0, d0), auf(a0, y0, d1), auf(a1, y0, d1), auf(a1, y0, d0)], D = E.map((q) => [q[0], y1, q[2]]);
    const seiten = [[0, 1], [1, 2], [2, 3]].map(([i, j]) => [E[i], E[j], D[j], D[i]]), mitte = auf((a0 + a1) / 2, (y0 + y1) / 2, (d0 + d1) / 2);
    for (const q of [...seiten, D]) {
      const m = [0, 1, 2].map((i) => (q[0][i] + q[2][i]) / 2 - mitte[i]);
      const L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]), B = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1], q[2][2] - q[1][2]);
      platten.push([q, [[0, 0], [L / 3, 0], [L / 3, B / 3], [0, B / 3]], q === D ? [0, 1, 0] : [m[0], 0, m[2]], STEIN, o.ebene('gaube_putz'), 0]);
    }
  };
  /**
   * Podest und Stufen vor einer Tür, bis das Gelände erreicht ist: geradeaus (quer 0) oder an der Wand entlang (1, -1)
   * → [[u0, u1, d0, d1, unten, oben], …], null: dort steht ein Haus oder liegt eine Straße, zu(u0, u1, d1, oben) meldet
   * eine andere Tür oder ein Fenster dahinter, oder die Treppe würde zu lang.
   */
  const treppe = (auf, u0, u1, y, tief, seite, quer, zu) => {
    const ort = (u, d) => { const q = auf(u, y, d); return [q[0], q[2]]; }, H = (u, d) => o.H(...ort(u, d));
    const a = u0 - seite, z = u1 + seite, T = quer ? 1.1 : tief, plan = [];
    for (let i = 0; i < 17; i++) {
      const s = TRITT * (i - 1), oben = y - 0.03 - HUB * i;
      const [v0, v1, d0, d1] = !i ? [a, z, 0, T] : !quer ? [a, z, T + s, T + s + TRITT] : quer > 0 ? [z + s, z + s + TRITT, 0, T] : [a - s - TRITT, a - s, 0, T];
      const boden = [H(v0, d1), H(v1, d1), H(v0, d0), H(v1, d0)];
      const vorn = !quer ? [boden[0], boden[1]] : quer > 0 ? [boden[1], boden[3]] : [boden[0], boden[2]];
      if (i && oben < Math.max(...vorn) + 0.04) return plan;
      const m = (v0 + v1) / 2, us = quer && i ? [m] : [u0 + 0.05, m, u1 - 0.05];
      if (o.belegt && us.some((u) => [0.3, (d0 + d1) / 2, d1 + 0.1].some((d) => o.belegt(...ort(u, d))))) return null;
      if (zu?.(v0, v1, d1, oben)) return null;
      plan.push([v0, v1, d0, d1, Math.min(...boden) - 0.15, oben]);
    }
    return null;
  };

  const oeffnungen = [];
  for (const w of e.w || []) {
    const G = groups[w[0]];
    for (let i = 1; i + 2 < w.length; i += 3) {
      const [bc, hc, typ] = o.groessen[w[i + 2]], br = bc / 100;
      const u0 = G.U0 + w[i] / 100, u1 = u0 + br, um = (u0 + u1) / 2;
      let ho = hc / 100, y0 = w[i + 1] / 100, ym = y0 + ho / 2;
      // Wandstück hinter der Öffnung: das vorderste, falls sie über eine Naht geht
      let it = null, vorn = -Infinity;
      for (const q of G.items) {
        if (q.u1 < u0 + 0.05 || q.u0 > u1 - 0.05 || q.y1 < ym || q.y0 > ym) continue;
        const v = q.off * (q.nrm[0] * G.nx + q.nrm[2] * G.nz) / Math.hypot(q.nrm[0], q.nrm[2]) + (um >= q.u0 && um <= q.u1 ? 0.001 : 0);
        if (v > vorn) { vorn = v; it = q; }
      }
      if (!it) continue;
      // Stelle (u entlang der Wandgruppe, Höhe, Abstand davor) auf der Ebene dieses Wandstücks
      const l = Math.hypot(it.nrm[0], it.nrm[2]), nx = it.nrm[0] / l, nz = it.nrm[2] / l, sx = nz, sz = -nx;
      const schraeg = sx * G.rx + sz * G.rz, quer = nx * G.rx + nz * G.rz;
      const auf = (u, y, d = 0) => { const v = (u - it.off * quer) / schraeg, f = it.off + d; return [sx * v + nx * f, y, sz * v + nz * f]; };
      if (o.fronten.length) {
        if (typ === 3) continue;                                                // Ladenhaus: die Tür ist in der Front
        const k = Math.max(...[u0, um, u1].map((u) => frontkante(auf(u, y0), nx, nz)));
        if (y0 <= k + 0.06) {
          // Gehört das Fenster zum Stockwerk über dem Laden, ist es nur ein Stück zu tief gemessen: über die Front schieben
          ho = Math.min(ho, it.y1 - k - 0.35);
          if (ym < k - 0.1 || ho < 0.5) continue;
          y0 = k + 0.2; ym = y0 + ho / 2;
        }
      }

      const her = (x, z) => [(sx * x + sz * z) * schraeg + it.off * quer, nx * x + nz * z - it.off];      // umgekehrt: Ort → u, Abstand
      const vor = Array.from({ length: Math.ceil(br / 0.3) + 1 }, (_, k, n = Math.ceil(br / 0.3)) => auf(u0 + 0.08 + (br - 0.16) * k / n, y0, 0.1));
      const lage = [sx * schraeg, sz * schraeg, it.off * quer, nx, nz, it.off];
      oeffnungen.push({ typ, br, ho, u0, u1, um, y0, ym, it, G, nx, nz, auf, her, lage, vor, wuerfel: rng() });
    }
  }
  // Haustüren zuerst: rutscht eine auf den Boden, richten sich die Stufen der Glastüren danach
  for (const q of [...oeffnungen.filter((p) => p.typ === 3), ...oeffnungen.filter((p) => p.typ !== 3)]) {
    const { typ, br, ho, u0, u1, um, ym, it, G, nx, nz, auf, wuerfel } = q;
    const davor = auf(um, q.y0, 0.6), stein = G.art(ym);
    const oberhalb = q.y0 > F0 + 1.5 || q.y0 - o.H(davor[0], davor[2]) > 1.35;    // Glastür im Obergeschoss oder hoch über dem Hang: Geländer
    let bild, ton = rahmen, tiefe = 0.13, einf = stein === SCHIEFER ? 1 : stein === FACHWERK ? 2 : 0;
    if (typ === 0) {
      if (br <= 0.95) bild = wohnt && wuerfel < 0.4 ? 'oeff_fenster1g' : 'oeff_fenster1';
      else if (br > 1.75) bild = wohnt && wuerfel < 0.4 ? 'oeff_fenster3g' : 'oeff_fenster3';
      else if (sprossen && !G.glatt) bild = 'oeff_fenster2s';
      else bild = !wohnt || wuerfel < 0.45 ? 'oeff_fenster2' : wuerfel < 0.72 ? 'oeff_fenster2g' : wuerfel < 0.9 ? 'oeff_fenster2h' : 'oeff_fenster2r';
    } else if (typ === 1) bild = 'oeff_klein';
    else if (typ === 2) bild = oberhalb ? 'oeff_gitter' : br <= 1.2 ? 'oeff_glastuer1' : 'oeff_glastuer2';
    else if (typ === 5) bild = br <= 1.2 ? 'oeff_glastuer1' : 'oeff_glastuer2';                      // Balkontür: der Balkon ist davor
    else if (typ === 3) { bild = tuerBild; ton = tuer; tiefe = 0.17; }
    else { [bild, ton] = tor; tiefe = 0.2; einf = 0; }
    if (einf) tiefe *= 0.55;                                                  // auf Schiefer und Fachwerk sitzen die Rahmen weiter vorn
    let boden = typ > 2 || (typ === 2 && !oberhalb), stufen = null;
    if (o.nah && boden && typ < 4) {
      const H = (u, d) => { const r = auf(u, q.y0, d); return o.H(r[0], r[2]); }, hoch = q.y0 - H(um, 0.5);
      /** Haustür auf den Boden herunterschieben, wenn darunter kein Fenster sitzt */
      const runter = () => {
        const neu = Math.max(H(u0, 0.35), H(um, 0.35), H(u1, 0.35)) + 0.05;
        if (typ !== 3 || it.y0 > neu + 0.3) return false;
        if (oeffnungen.some((p) => p !== q && p.G === G && p.u1 > u0 - 0.15 && p.u0 < u1 + 0.15 && p.y0 + p.ho > neu - 0.05 && p.y0 < neu + ho + 0.1)) return false;
        q.y0 = neu;
        return true;
      };
      /** Verdecken Podest oder Stufen eine andere Tür oder ein Fenster des Hauses? */
      const zu = (v0, v1, d1, oben) => oeffnungen.some((p) => p !== q && oben > p.y0 + 0.05 && p.vor.some(([x, , z]) => {
        const [u, d] = q.her(x, z);
        return u > v0 && u < v1 && d > -0.3 && d < d1 + 0.5;
      }));
      const weg = (quer, seite, z = zu) => treppe(auf, u0, u1, q.y0, typ === 3 ? 1.0 : 1.6, seite, quer, z), breit = typ === 3 ? 0.25 : 0.5;
      if (hoch >= 0.1 && !(hoch > 1.35 && runter())) {
        stufen = weg(0, breit) || weg(0, 0.05);
        if (!stufen && !runter()) stufen = weg(1, breit) || weg(-1, breit) || weg(1, 0.05) || weg(-1, 0.05) || (typ === 3 ? weg(0, breit, null) : null);
        if (!stufen && typ === 2) { bild = 'oeff_gitter'; boden = false; }        // Glastür ohne Platz für Stufen: Geländer davor
      }
    }
    const y0 = q.y0, y1 = y0 + ho;
    const [seite, hoch, unter] = EINFASSUNG[einf], su = boden ? 0 : unter;
    const p = [auf(u0 - seite, y0 - su), auf(u1 + seite, y0 - su), auf(u1 + seite, y1 + hoch), auf(u0 - seite, y1 + hoch)];
    const ul = -seite / br, ur = 1 + seite / br, vu = -su / ho, vo = 1 + hoch / ho;
    platten.push([p, [[ul, vu], [ur, vu], [ur, vo], [ul, vo]], [nx, 0, nz], ton, o.ebene(bild), einf + tiefe]);
    for (const t of stufen || []) stufe(auf, ...t);
    if (stufen) o.tritte?.dazu(q.lage, auf, stufen);
  }

  // ---------- Flächen von Hand: Ziegelstreifen, Glaswand, Glasdach ----------
  for (const [name, hex, m, ...q] of e.z || []) {
    const E = [0, 3, 6, 9].map((i) => q.slice(i, i + 3)), weg = (a, c) => Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const u = m ? weg(E[0], E[1]) / m : 1, v = m ? weg(E[1], E[2]) / m : 1, a = E[1].map((w, i) => w - E[0][i]), c = E[3].map((w, i) => w - E[0][i]);
    const bezug = STOFF.find((s) => s.ebene === name)?.bezug, f = farbe(hex), r = bezug && farbe(bezug);
    const ton = r ? f.setRGB(Math.min(3, f.r / r.r), Math.min(3, f.g / r.g), Math.min(3, f.b / r.b), THREE.LinearSRGBColorSpace) : f;
    platten.push([E, [[0, 0], [u, 0], [u, v], [0, v]], [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], ton, o.ebene(name), 0]);
  }

  // ---------- in den Puffer ----------
  for (const [q] of flaechen) if (!q.every(Number.isFinite)) return null;
  for (const [q, , , , nr] of platten) if (nr < 0 || !q.flat().every(Number.isFinite)) return null;
  for (const f of flaechen) o.flaeche(o.buf, o.hull, ...f);
  for (const [q, uv, hint, ton, nr, tuerWert] of platten) {
    o.buf.door = tuerWert;                                                    // für den Shader: Einfassung + Tiefe in Metern
    o.buf.tri(q[0], q[1], q[2], uv[0], uv[1], uv[2], ton, hint, nr);
    o.buf.tri(q[0], q[2], q[3], uv[0], uv[2], uv[3], ton, hint, nr);
  }
  o.buf.door = 0;
  const giebel = ueber || wand;
  return { stil: STIL[giebel.art], ton: giebel.ton };
}

// ---------------------------------------------------------------------------------------------------------------
// Offene Dächer
// ---------------------------------------------------------------------------------------------------------------
/**
 * Carports und Überdachungen: im LoD2 geschlossene Kästen. Übrig bleiben Dach, eine schmale Blende unter der Dachkante und die
 * Pfosten; man kann darunter durchlaufen. _umriss = alter Grundriss (kein Baum darin). Die Liste kennt zwei Arten von Einträgen:
 * [[x, z], …] = Pfosten eines Carports (tools/fassaden_finden.py), { p, r, b, s, w, x } = überdachter Balkon, Terrasse oder Eingang
 * mit Pfosten, freien Dachkanten, Balkonen und den Türen dahinter (tools/vordaecher_oeffnen.py, dort erklärt).
 * vonHand(b): Bauteile mit eigener gemalter Front bleiben, wie sie sind.
 */
export function daecherOeffnen(buildings, liste, quadWall, schnitt, vonHand) {
  const h = 0.07;
  for (const b of buildings) {
    const e = liste[b.id], vor = e?.r ? e : null, stellen = Array.isArray(e) ? e : e?.p;
    if (!(vor || e?.x || stellen?.length) || b._umriss || b._carport || !b.g[0] || !b.r.length || vonHand(b)) continue;
    if (e.x) { b.g = []; b.w = []; b.r = []; continue; }
    const g = b.g[0], kanten = [];
    for (let i = 0; i < g.length; i += 2) {
      const j = (i + 2) % g.length;
      kanten.push([Math.hypot(g[j] - g[i], g[j + 1] - g[i + 1]), g[j] - g[i], g[j + 1] - g[i + 1]]);
    }
    const [L, dx, dz] = kanten.sort((a, c) => c[0] - a[0])[0];                  // Pfosten stehen parallel zur längsten Seite
    if (!(L > 0.5)) continue;
    const tx = dx / L, tz = dz / L;
    const kante = Math.min(...b.r.flatMap((p) => p.filter((_, i) => i % 3 === 1)));
    const w = vor ? vor.r.map((r) => blende(r, 0)) : b.w.map((p) => schnitt(p, kante - 0.22, true)).filter((p) => p.length >= 9), fuss = [];
    for (const [x, z, oben = kante - 0.02] of stellen) {
      const q = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, c]) => [x + tx * a - tz * c, z + tz * a + tx * c]);
      fuss.push(q.flat());
      for (let k = 0; k < 4; k++) w.push(quadWall(q[k], q[(k + 1) % 4], b.y0, oben));
    }
    if (![...w, ...fuss].every((p) => p.every(Number.isFinite))) continue;
    b._umriss = b.g;
    b.g = fuss;
    b.w = w;
    b._offen = vor || true;
  }
}

/** Brett unter einer Dachkante [x, y, z, x, y, z], 25 cm hoch, auch schräg am Giebel; tief = so weit nach innen gerückt. */
const blende = ([x0, y0, z0, x1, y1, z1], tief) => {
  const l = Math.hypot(x1 - x0, z1 - z0) || 1, dx = (z1 - z0) / l * tief, dz = (x0 - x1) / l * tief;
  return [x0 - dx, y0, z0 - dz, x1 - dx, y1, z1 - dz, x1 - dx, y1 - 0.25, z1 - dz, x0 - dx, y0 - 0.25, z0 - dz];
};

/** Blende, Pfosten und Balkone eines offenen Dachs: Holz, weiß oder Stahl, ohne Fenster. */
export function offenesDachBauen(o) {
  const { b } = o, { groups, misc } = o.gruppen(b), r = o.rng();
  const [art, hex] = r < 0.34 ? [HOLZ, '#6d4c34'] : r < 0.62 ? [HOLZ, '#8a6748'] : r < 0.82 ? [HOLZ, '#ecebe6'] : [PUTZ, '#53585d'];
  const holz = { ton: tonFuer(art, hex), nr: o.ebene(STOFF[art].ebene), m: STOFF[art].m };
  const male = (p, nrm, { ton, nr, m }) => {
    const l = Math.hypot(nrm[0], nrm[2]), rx = l > 0.3 ? nrm[2] / l : 1, rz = l > 0.3 ? -nrm[0] / l : 0;
    let a = Infinity, z = -Infinity;
    for (let i = 0; i < p.length; i += 3) { const u = p[i] * rx + p[i + 2] * rz; a = Math.min(a, u); z = Math.max(z, u); }
    const uv = l <= 0.3 ? (x, y, z) => [x / m, z / m] : z - a < 0.2 ? (x, y, z) => [y / m, (x * rx + z * rz - a + 0.02) / m]      // Pfosten: Maserung nach oben
      : (x, y, z) => [(x * rx + z * rz) / m, y / m];
    o.flaeche(o.buf, o.hull, p, nrm, uv, ton, nr);
  };
  for (const { p, nrm } of [...groups.flatMap((G) => G.items), ...misc]) {
    const l = Math.hypot(nrm[0], nrm[2]) || 1, f = wandFuss(p, nrm[0] / l, nrm[2] / l, b.y0, o.H);
    male(f ? p.map((v, i) => (i % 3 === 1 && v < f.y0 + 0.05 ? f.bis : v)) : p, nrm, holz);      // Pfosten bis in den Boden
  }
  const vor = b._offen;
  if (!vor.r) return;
  if (vor.s) for (const [x0, z0, x1, z1] of vor.b[0].slice(1)) {                // Terrasse: Mauer bis in den Boden
    const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l, nz = (x0 - x1) / l, y = vor.b[0][0] - 0.18, p = [x0, y, z0, x1, y, z1, x1, y - 0.5, z1, x0, y - 0.5, z0];
    const bis = (wandFuss(p, nx, nz, y, o.H)?.bis ?? y - 0.5);
    male([x0, y, z0, x1, y, z1, x1, bis, z1, x0, bis, z0], [nx, 0, nz], { ton: STEIN, nr: o.ebene('gaube_putz'), m: 3 });
  }
  for (const k of vor.r) {                                                      // Blende von innen und unten
    const a = blende(k, 0), i = blende(k, 0.05), l = Math.hypot(k[3] - k[0], k[5] - k[2]) || 1, n = [(k[5] - k[2]) / l, 0, (k[0] - k[3]) / l];
    male([...i.slice(3, 6), ...i.slice(0, 3), ...i.slice(9, 12), ...i.slice(6, 9)], n.map((v) => -v), holz);
    male([...a.slice(9, 12), ...a.slice(6, 9), ...i.slice(6, 9), ...i.slice(9, 12)], [0, -1, 0], holz);
  }
  const s = o.rng(), beton = { ton: STEIN, nr: o.ebene('gaube_putz'), m: 3 }, putz = { ...beton, ton: tonFuer(PUTZ, '#f4f2ec') };
  const front = s < 0.3 ? putz : holz, dick = s < 0.3 ? 0.12 : 0.05, D = 0.18, H = 0.95;
  for (const [y, ...kanten] of vor.b || []) {
    for (const g of b._umriss) {
      const p = [], q = [];
      for (let i = 0; i < g.length; i += 2) { p.push(g[i], y, g[i + 1]); q.push(g[i], y - D, g[i + 1]); }
      male(p, [0, 1, 0], beton);
      male(q, [0, -1, 0], putz);
    }
    for (const [x0, z0, x1, z1] of kanten) {                                    // freie Seiten: Stirn der Platte, Brüstung außen, innen, oben
      const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l, nz = (x0 - x1) / l, ix = nx * dick, iz = nz * dick;
      const wand = (a, c, e, f, u, v) => [a, v, c, e, v, f, e, u, f, a, u, c];
      male(wand(x0, z0, x1, z1, y - D, y), [nx, 0, nz], putz);
      male(wand(x0, z0, x1, z1, y, y + H), [nx, 0, nz], front);
      male(wand(x1 - ix, z1 - iz, x0 - ix, z0 - iz, y, y + H), [-nx, 0, -nz], front);
      male([x0, y + H, z0, x1, y + H, z1, x1 - ix, y + H, z1 - iz, x0 - ix, y + H, z0 - iz], [0, 1, 0], front);
    }
  }
}
