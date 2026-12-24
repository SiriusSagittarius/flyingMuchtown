import * as THREE from 'three';
import { pointInPoly } from './poly2d.js';

/**
 * Gauben auf den Dächern von Much (Sven, 23.12.2026: „dabei sind alle dächer in much mit gauben gebaut“).
 *
 * Lage, Breite, Form und Höhe jeder Gaube stehen in assets/nrw/much/gauben.json. tools/gauben_finden.py hat sie in den
 * Laserpunkten der Landesbefliegung gemessen. Nicht messbar sind Verkleidung und Fenster: die sieben Häuser, deren
 * Gauben auf Svens Street-View-Bildern zu erkennen sind, stehen in BEKANNT, bei den anderen wird je Haus gewürfelt
 * (auf den Bildern ist fast alles Schiefer, selten weißer Putz, helle Bretter oder Zink). Breite Giebel, die bündig auf
 * der Hauswand stehen, gehören zur Fassade und sehen aus wie das Haus.
 * Schulstraße 16–20 hat Sven von Hand gemacht: dafür steht nichts in der Datei, das Werkzeug lässt die Häuser immer aus.
 * Unten in dieser Datei: die Schornsteine (kamineBauen, Liste kamine.json aus tools/kamine_finden.py) und die Wände unter den
 * verlängerten Dächern der Anbauten (wangenBauen, Liste anbaudaecher.json aus tools/anbaudaecher_finden.py).
 *
 * Gezeichnet wird in den Haus-Puffer der Kachel (kein eigener Draw-Call): Wände und Fenster aus den Ebenen gaube_* des
 * Fassaden-Arrays, die Dächer mit dem Luftbild wie die Hausdächer. nrw-level.js lädt diese Datei erst mit den Kartendaten;
 * fehlt sie oder geht etwas schief, bleiben die Dächer glatt.
 *
 * Maße je Gaube: Ursprung = Mitte der Front auf der Dachfläche des Hauses, a = quer (entlang der Traufe, von vorn gesehen
 * nach links), s = bergauf (waagrecht gemessen, 0 = Front), h = Höhe. Die Dachfläche des Hauses liegt bei h = tan · s.
 */

// ---------------------------------------------------------------------------------------------------------------
// Texturen (Ebenen gaube_* in nrw-level.js, je 256 × 256)
// ---------------------------------------------------------------------------------------------------------------
const PX = 256;
const M_SCHIEFER = 2.25, M_PUTZ = 3, M_BRETT = 2, M_ZINK = 2;          // so viele Meter deckt eine Kachel

function zufall(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function blatt() {
  const c = document.createElement('canvas');
  c.width = c.height = PX;
  return [c, c.getContext('2d')];
}

/** Schiefer wie an den Hauswänden (osm-level.js), aber ohne Fenster und nahtlos: 8 Schuppen × 12 Reihen. */
function schieferBild(rnd) {
  const [c, g] = blatt();
  g.scale(PX / 96, PX / 96);
  g.fillStyle = '#454b54'; g.fillRect(0, 0, 96, 96);
  const hell = Array.from({ length: 12 }, () => Array.from({ length: 8 }, () => 62 + rnd() * 16));
  for (let row = -1; row < 12; row++) {
    const r = (row + 12) % 12, y = row * 8;
    for (let i = 0; i <= 8; i++) {
      const x = i * 12 - (r % 2) * 6, l = hell[r][i % 8];
      g.fillStyle = `rgb(${l | 0},${(l + 4) | 0},${(l + 12) | 0})`;
      g.beginPath();
      g.moveTo(x, y); g.lineTo(x + 11, y); g.lineTo(x + 11, y + 6);
      g.quadraticCurveTo(x + 5.5, y + 10, x, y + 6);
      g.closePath(); g.fill();
    }
  }
  return c;
}

function putzBild(rnd) {
  const [c, g] = blatt();
  g.fillStyle = '#f3f0e9'; g.fillRect(0, 0, PX, PX);
  for (let i = 0; i < 2600; i++) {
    const v = rnd() < 0.5 ? 0 : 255, d = 1 + rnd() * 2;
    g.fillStyle = `rgba(${v},${v},${v},${(0.06 * rnd()).toFixed(3)})`;
    g.fillRect(rnd() * PX, rnd() * PX, d, d);
  }
  return c;
}

/** Waagrechte Bretter, 20 cm hoch. Fast weiß: die Farbe kommt aus dem Ton. */
function bretterBild(rnd) {
  const [c, g] = blatt(), n = 10, b = PX / n;
  for (let i = 0; i < n; i++) {
    const y = i * b, l = 238 + rnd() * 10;
    g.fillStyle = `rgb(${l | 0},${(l - 2) | 0},${(l - 7) | 0})`; g.fillRect(0, y, PX, b + 1);
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(0, y, PX, 1.5);
    g.fillStyle = 'rgba(70,62,50,0.5)'; g.fillRect(0, y + b - 2.5, PX, 2.5);
  }
  return c;
}

/** Zinkblech mit Stehfalz alle 50 cm. */
function zinkBild(rnd) {
  const [c, g] = blatt(), n = 4, b = PX / n;
  for (let i = 0; i < n; i++) {
    const x = i * b, l = 156 + rnd() * 10;
    g.fillStyle = `rgb(${l | 0},${(l + 5) | 0},${(l + 9) | 0})`; g.fillRect(x, 0, b + 1, PX);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 1, 0, 2, PX);
    g.fillStyle = 'rgba(30,35,40,0.45)'; g.fillRect(x + 3, 0, 2.5, PX);
  }
  return c;
}

/** Zweiflügeliges Fenster samt Rahmen und Fensterbank, füllt die ganze Kachel. quer: Höhen der waagrechten Sprossen. */
function fensterBild(rahmen, glas, bank, quer, dicke) {
  const [c, g] = blatt();
  const fuge = (x, y, w, h, a) => { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(x, y, w, h); };
  g.fillStyle = rahmen; g.fillRect(0, 0, PX, PX);
  fuge(16, 14, 224, 2, 0.2); fuge(16, 14, 2, 222, 0.2); fuge(238, 14, 2, 222, 0.2);      // zwischen Rahmen und Flügeln
  for (const x of [34, 138]) {
    const v = g.createLinearGradient(x, 30, x + 84, 226);
    v.addColorStop(0, glas[0]); v.addColorStop(0.45, glas[1]); v.addColorStop(1, glas[2]);
    g.fillStyle = v; g.fillRect(x, 30, 84, 196);
    fuge(x, 30, 84, 3, 0.35); fuge(x, 30, 3, 196, 0.25);                                  // Schatten der Laibung
    g.fillStyle = rahmen;
    for (const y of quer) g.fillRect(x, y, 84, dicke);
  }
  fuge(127, 30, 2, 196, 0.2);
  g.fillStyle = bank; g.fillRect(0, 240, PX, 16);
  fuge(0, 238, PX, 3, 0.3);
  return c;
}

/** Mauerwerk im Läuferverband, 2 m je Kachel: 24 Schichten mit je 8 Steinen, nahtlos. steine = [Anteil bis, r, g, b]. */
function mauerBild(rnd, fuge, steine) {
  const [c, g] = blatt(), R = 24, N = 8, h = PX / R, b = PX / N;
  g.fillStyle = fuge; g.fillRect(0, 0, PX, PX);
  for (let r = 0; r < R; r++) {
    for (let i = 0; i < N; i++) {
      const k = rnd(), j = (rnd() - 0.5) * 18, f = steine.find((q) => k <= q[0]) || steine[steine.length - 1];
      g.fillStyle = `rgb(${(f[1] + j) | 0},${(f[2] + j) | 0},${(f[3] + j) | 0})`;
      const x = i * b + (r % 2) * b / 2;
      g.fillRect(x + 1, r * h + 0.8, b - 1.6, h - 1.4);
      if (x + b > PX) g.fillRect(x + 1 - PX, r * h + 0.8, b - 1.6, h - 1.4);      // Stein über den Rand: links weiterführen
    }
  }
  return c;
}

/** Bruchstein (Grauwacke) wie an den Sockeln und Mauern in Much, 2 m je Kachel, nahtlos. */
function bruchsteinBild(rnd) {
  const [c, g] = blatt();
  g.fillStyle = '#8d8579'; g.fillRect(0, 0, PX, PX);
  let y = 0;
  while (y < PX - 1) {
    const h = PX - y < 44 ? PX - y : 22 + rnd() * 20, x0 = rnd() * PX;
    for (let w = 0, breit; w < PX - 1; w += breit) {
      breit = PX - w < 58 ? PX - w : 26 + rnd() * 44;
      const f = rnd(), l = 0.82 + rnd() * 0.34, k = f < 0.5 ? [122, 108, 88] : f < 0.8 ? [104, 98, 90] : [140, 118, 88];
      for (const x of [x0 + w, x0 + w - PX]) {
        if (x > PX || x + breit < 0) continue;
        g.fillStyle = `rgb(${(k[0] * l) | 0},${(k[1] * l) | 0},${(k[2] * l) | 0})`; g.fillRect(x + 1.5, y + 1.5, breit - 3, h - 3);
        g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 2, y + 2, breit - 4, 2);
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 2, y + h - 4, breit - 4, 2);
      }
    }
    y += h;
  }
  return c;
}

/** Bilder für das Fassaden-Array: { gaube_…: { image } } */
export function gaubenTexturen() {
  const rnd = zufall(2312), glas = ['#5f7180', '#28323b', '#1d252c'];
  const bilder = {
    gaube_schiefer: schieferBild(rnd),
    gaube_putz: putzBild(rnd),
    gaube_brett: bretterBild(rnd),
    gaube_zink: zinkBild(rnd),
    gaube_fenster: fensterBild('#f7f7f2', glas, '#bdb7ad', [92], 12),
    gaube_sprossen: fensterBild('#ffffff', glas, '#bdb7ad', [92, 158], 7),
    gaube_fenster_dunkel: fensterBild('#3c4147', ['#8ea2b2', '#46545f', '#28323a'], '#9a9c9d', [], 0),
    wand_ziegel: mauerBild(rnd, '#b0a79b', [[0.5, 138, 82, 64], [0.82, 118, 70, 56], [0.95, 152, 98, 76], [1, 104, 84, 76]]),
    wand_klinker: mauerBild(rnd, '#e6dfd0', [[0.5, 214, 188, 138], [0.85, 201, 172, 121], [1, 186, 160, 116]]),
    wand_bruchstein: bruchsteinBild(rnd),
  };
  return Object.fromEntries(Object.entries(bilder).map(([k, image]) => [k, { image }]));
}

// ---------------------------------------------------------------------------------------------------------------
// Bauart je Haus
// ---------------------------------------------------------------------------------------------------------------
const farbe = (s) => new THREE.Color(s);
const WEISS = farbe('#ffffff'), BALKEN = farbe('#30251e');
const KANTE = { hell: farbe('#fbfbf8'), dunkel: farbe('#474c53'), zink: farbe('#8b9197') };

/** Auf Svens Street-View-Bildern zu erkennen: Adresse → [Verkleidung, Dachrand, Fenster]. */
const BEKANNT = {
  'Hauptstraße 4': ['schiefer', 'dunkel', 'gaube_fenster'],
  'Hauptstraße 7': ['schiefer', 'dunkel', 'gaube_sprossen'],
  'Hauptstraße 21': ['schiefer', 'dunkel', 'gaube_fenster'],
  'Hauptstraße 26': ['schiefer', 'dunkel', 'gaube_fenster'],
  'Klosterstraße 6': ['schiefer', 'dunkel', 'gaube_sprossen'],
  'Kirchstraße 14': ['brett', 'hell', 'gaube_fenster'],                 // cremefarbene Bretter auf dem Klinkerhaus
  'Schmerbachstraße 9': ['schiefer', 'hell', 'gaube_sprossen'],         // vier Giebelgauben je Seite
  'Schmerbachstraße 43': ['putz', 'dunkel', 'gaube_fenster_dunkel'],    // Neubau mit drei Flachdachgauben
};

/** Verkleidung aller Gauben eines Hauses: { front, wange } je { ebene, m, ton }, dazu kante (Farbe) und fenster (Ebene). */
function bauart({ liste, stil, adresse, altstadt, rng }) {
  const r = rng(), k = rng(), f = rng(), t = rng();
  const giebel = liste.some((g) => g[7] === 1), tonne = liste.some((g) => g[7] === 2);
  const flach = liste.some((g) => g[7] === 0 && g[9] < 0.1 && g[4] > 2.4);          // breite Flachdachgaube: eher Neubau
  let [art, kante, fenster] = BEKANNT[adresse] || [];
  if (!art) {
    const bis = altstadt || /fachwerk|slate/.test(stil) ? [0.92, 0.94, 0.98] : tonne ? [0.5, 0.5, 0.5]
      : flach ? [0.6, 0.85, 0.92] : [0.8, 0.88, 0.94];
    art = r < bis[0] ? 'schiefer' : r < bis[1] ? 'putz' : r < bis[2] ? 'brett' : 'zink';
    kante = art === 'zink' ? 'zink' : art === 'brett' || (art === 'schiefer' && k < (giebel ? 0.45 : 0.2)) ? 'hell' : 'dunkel';
    fenster = (art === 'putz' && f < 0.65) || (art === 'zink' && f < 0.5) ? 'gaube_fenster_dunkel'
      : art === 'schiefer' && giebel && f < 0.5 ? 'gaube_sprossen' : 'gaube_fenster';
  }
  const ton = (l) => farbe(l[Math.min(l.length - 1, (t * l.length) | 0)]);
  const schiefer = { ebene: 'gaube_schiefer', m: M_SCHIEFER, ton: ton(['#ffffff', '#eef0f4', '#e2e6ec']) };
  const front = art === 'putz' ? { ebene: 'gaube_putz', m: M_PUTZ, ton: ton(['#ffffff', '#ffffff', '#f6f1e4']) }
    : art === 'brett' ? { ebene: 'gaube_brett', m: M_BRETT, ton: ton(['#f8efd8', '#ffffff', '#dfe3e2']) }
    : art === 'zink' ? { ebene: 'gaube_zink', m: M_ZINK, ton: ton(['#ffffff', '#e4e9ec', '#c9d0d4']) }
    : schiefer;
  return { front, wange: art === 'putz' ? schiefer : front, schiefer, kante: KANTE[kante], fenster, fachwerk: false };
}

/** Breiter Giebel bündig auf der Hauswand: gehört zur Fassade und sieht aus wie das Haus. */
function wieHaus(st, { stil, ton }) {
  if (/slate/.test(stil)) {
    const p = { ebene: 'gaube_schiefer', m: M_SCHIEFER, ton };
    return { ...st, front: p, wange: p };
  }
  if (stil === 'holz') {                                                 // Bretter wie an der Wand (much-fassaden.js)
    const p = { ebene: 'gaube_brett', m: M_BRETT, ton };
    return { ...st, front: p, wange: p };
  }
  if (/fachwerk/.test(stil) || stil === 'shop_sparkasse') {
    return { ...st, front: { ebene: 'gaube_putz', m: M_PUTZ, ton }, wange: st.schiefer, fachwerk: true };
  }
  if (/brick|klinker|church/.test(stil)) return st;                      // Klinkerhäuser: verkleidet wie die Gauben
  const k = stil === 'house' ? 1 : stil === 'house2' ? 0.965 : 0.937;    // Grundton der Hauskachel gegen den Gaubenputz
  const p = { ebene: 'gaube_putz', m: M_PUTZ, ton: ton.clone().multiplyScalar(k) };
  return { ...st, front: p, wange: p };
}

// ---------------------------------------------------------------------------------------------------------------
// Fenster und Fachwerk in der Front (Rechtecke a0–a1 × h0–h1)
// ---------------------------------------------------------------------------------------------------------------
/**
 * Eine Fensterreihe über der Höhe grund. oben(a) = Oberkante der Wand, wi = halbe Wandbreite, rand = so viel deckt der
 * Dachrand oben ab, breite = größte Fensterbreite. Regel 1: Fenster sind nie angeschnitten, rundum bleibt mindestens
 * 10 % Wand. null = kein Platz.
 */
function reihe(oben, wi, grund, rand, art, nMax, breite = 1.35) {
  for (let n = nMax; n >= 1; n--) {
    let best = null;
    for (const enger of art === 0 ? [1] : [1, 0.82]) {
      const feld = Math.min(2 * wi / n, art === 0 ? 1.78 * breite : 1.9) * enger;
      for (const k of art === 0 ? [0.56] : [0.62, 0.54, 0.46, 0.38]) {
        const b = Math.min(breite, Math.max(0.42, feld * k));
        const aussen = (n - 1) / 2 * feld + b / 2;                        // äußerste Fensterkante
        const frei = oben(aussen) - rand - grund - 0.2, h = Math.min(1.35, frei);
        if (aussen > wi - Math.max(0.1, 0.1 * b) || h < (art !== 0 && n > 1 ? 0.8 : 0.42)) continue;
        const breit = Math.min(b, 1.4 * h);
        if (!best || breit * h > best.b * best.h + 1e-6) {
          best = { n, feld, b: breit, h, h0: grund + 0.2 + Math.min(0.35, 0.3 * (frei - h)) };
        }
      }
    }
    if (best) return best;
  }
  return null;
}

function fensterSetzen(oben, wi, grund, rand, art, w, neubau, zahl) {
  const liste = [];
  const setze = (r) => {
    for (let i = 0; i < r.n; i++) {
      const m = (i - (r.n - 1) / 2) * r.feld;
      liste.push({ a0: m - r.b / 2, a1: m + r.b / 2, h0: r.h0, h1: r.h0 + r.h });
    }
  };
  // Schleppgaube: ein Fenster je knapp 2 m, am Neubau (dunkle Rahmen) weniger und breitere
  const nMax = zahl || (art === 0 ? Math.max(1, Math.round(2 * wi / (neubau ? 2.9 : 1.95))) : w < 3.2 ? 1 : w < 6.4 ? 2 : 3);
  const erste = reihe(oben, wi, grund, rand, art, nMax, art === 0 && neubau ? 1.9 : 1.35);
  if (!erste) return liste;
  if (zahl) erste.feld = Math.min(3.65, 2 * wi / erste.n);                // Fenster gezählt: gleichmäßig über die ganze Breite
  setze(erste);
  if (art !== 1) return liste;
  // hohe Giebel: weitere Geschosse, ganz oben ein kleines Fenster
  let auf = erste.h0 + erste.h;
  for (let k = 1; k <= 2; k++) {
    const r = reihe(oben, wi, grund + 2.75 * k, rand, art, erste.n);
    if (!r || r.h < 0.9) break;
    setze(r);
    auf = r.h0 + r.h;
  }
  const h = Math.min(0.85, oben(0.35) - rand - auf - 0.45);
  if (h >= 0.6 && wi > 0.6) liste.push({ a0: -0.35, a1: 0.35, h0: auf + 0.45, h1: auf + 0.45 + h });
  return liste;
}

/** Balken für einen Fachwerkgiebel: Schwelle, Eckpfosten, Pfosten neben den unteren Fenstern, Riegel unter und über jeder Reihe. */
function balkenSetzen(fenster, wi, hb, grund) {
  const d = 0.13, hoch = 99, unten = fenster.length ? Math.min(...fenster.map((f) => f.h0)) : 0;
  const l = [{ a0: -wi, a1: wi, h0: hb, h1: grund + d }, { a0: -wi, a1: -wi + d, h0: hb, h1: hoch }, { a0: wi - d, a1: wi, h0: hb, h1: hoch }];
  for (const f of fenster) {
    if (f.h0 < unten + 0.01) l.push({ a0: f.a0 - d, a1: f.a0, h0: hb, h1: hoch }, { a0: f.a1, a1: f.a1 + d, h0: hb, h1: hoch });
    l.push({ a0: -wi, a1: wi, h0: f.h0 - d, h1: f.h0 }, { a0: -wi, a1: wi, h0: f.h1, h1: f.h1 + d });
  }
  return l;
}

/** Teilungen zwischen lo und hi: Ränder und alle Kanten dazwischen, aufsteigend, ohne Doppelte. */
function kanten(l, lo, hi) {
  const s = [lo, hi, ...l.filter((v) => v > lo + 0.002 && v < hi - 0.002)].sort((p, q) => p - q);
  return s.filter((v, i) => i === 0 || v - s[i - 1] > 0.002);
}

/** Konvexes Vieleck [[a, h], …] auf ein Rechteck zuschneiden. */
function zuschnitt(p, a0, a1, h0, h1) {
  for (const [i, k, v] of [[0, 1, a0], [0, -1, a1], [1, 1, h0], [1, -1, h1]]) {
    const q = [];
    for (let j = 0; j < p.length; j++) {
      const A = p[j], B = p[(j + 1) % p.length], da = (A[i] - v) * k, db = (B[i] - v) * k;
      if (da >= 0) q.push(A);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        q.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
      }
    }
    if (q.length < 3) return [];
    p = q;
  }
  return p;
}
function inhalt(p) {
  let f = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; f += p[i][0] * q[1] - q[0] * p[i][1]; }
  return Math.abs(f) / 2;
}

// ---------------------------------------------------------------------------------------------------------------
// Eine Gaube
// ---------------------------------------------------------------------------------------------------------------
/** Höhe des Hausdachs unter der Mitte der Front. null: dort liegt keine passende Dachfläche (Haus umgebaut). */
function grundhoehe(flaechen, [x, z, dx, dz, w, tan, , art, hT, v]) {
  const tief = art === 0 ? hT / Math.max(0.05, tan - v) : v / tan;
  for (const [ka, ks] of [[0, 0.4], [0, 0.2], [0, 0.65], [0.3, 0.4], [-0.3, 0.4], [0.3, 0.15], [-0.3, 0.15]]) {
    const px = x - ka * w * dz - ks * tief * dx, pz = z + ka * w * dx - ks * tief * dz;
    let hoechste = -Infinity, y = null;
    for (const F of flaechen) {
      const n = Math.hypot(F.gx, F.gz);
      if (Math.abs(n - tan) > 0.14 || F.gx * dx + F.gz * dz < 0.97 * n) continue;
      if (px < F.x0 || px > F.x1 || pz < F.z0 || pz > F.z1 || !pointInPoly(px, pz, F.ring)) continue;
      const hier = F.py - F.gx * (px - F.px) - F.gz * (pz - F.pz);
      if (hier > hoechste) { hoechste = hier; y = F.py - F.gx * (x - F.px) - F.gz * (z - F.pz); }
    }
    if (y !== null) return y;
  }
  return null;
}

function eineGaube(o, st, g) {
  const [x, z, dx, dz, w, tan, L, art, hT, v, bund, zahl] = g;             // zahl: Fenster, wenn man sie auf einem Bild zählen kann
  const y0 = grundhoehe(o.flaechen, g);
  if (y0 === null) return false;
  const hw = w / 2, bau = art === 1 && bund && w >= 3.2 ? wieHaus(st, o) : st;
  const P = (a, s, h) => [x - a * dz - s * dx, y0 + h, z + a * dx - s * dz];
  const VORN = [dx, 0, dz], HINTEN = [-dx, 0, -dz], UNTEN = [0, -1, 0], seite = (k) => [-k * dz, 0, k * dx];

  // Gaubendach: Schleppgaube (0) steigt nach hinten mit v, Giebel (1) und Tonne (2) haben einen waagrechten First auf v
  const dachH = art === 0 ? (a, s) => hT + v * s
    : art === 1 ? (a) => v - (v - hT) * Math.abs(a) / hw
    : (a) => v - (v - hT) * (a / hw) * (a / hw);
  const tief = art === 0 ? Math.min(L, hT / Math.max(0.05, tan - v)) : v / tan;
  const ende = (a) => (art === 0 ? tief : dachH(a, 0) / tan);              // hier trifft es auf das Hausdach
  // Bündige Front: Wand auf der Hauswand, Dach steht vor. Sonst ist die gemessene Front die Dachkante, die Wand steht dahinter
  const sF = bund ? -0.28 : 0, sW = bund ? -0.015 : Math.min(0.22, 0.2 * tief);
  const grund = bund ? 0 : tan * sW, hb = grund - 0.05;                    // Unterkante der Front: sichtbar und gezeichnet
  const kH = art === 0 ? (v < 0.1 ? 0.26 : 0.16) : 0.16 * (art === 1 ? Math.hypot(1, (v - hT) / hw) : 1);   // Höhe des Dachrands
  const wand = (a) => dachH(a, sW) - 0.005;
  let wi = hw - Math.min(0.1, 0.08 * w);                                   // halbe Breite der Wand
  if (art !== 0 && wand(wi) < hb + 0.02) {                                 // Dach reicht seitlich bis aufs Hausdach
    const q = Math.max(0, (v - hb - 0.025) / (v - hT));
    wi = hw * (art === 1 ? q : Math.sqrt(q));
  }
  if (!(wi > 0.3)) return false;
  // Hausdach unter a, s (als h). null: dort liegt keins oder nur ein viel tieferes (Anbau daneben)
  const hausdach = (a, s) => {
    const q = P(a, s, 0), y = o.dach(q[0], q[2]);
    return y === null || y - y0 < tan * s - 3 ? null : y - y0;
  };
  let unten = hb;                                                          // am Walm fällt das Dach unter den Ecken der Front weg
  if (!bund) for (const k of [-1, 1]) { const ist = hausdach(k * wi, sW); if (ist !== null) unten = Math.min(unten, ist - 0.05); }

  // Erst sammeln, dann in einem Zug in den Puffer: ein Fehler lässt die Kachel heil
  const dreiecke = [], daecher = [];
  const flaeche = (p, uv, hint, ebene, ton) => {
    const nr = o.ebene(ebene);
    for (let i = 1; i + 1 < p.length; i++) dreiecke.push([p[0], p[i], p[i + 1], uv[0], uv[i], uv[i + 1], ton, hint, nr]);
  };
  /** Glatte Fläche aus [a, s, h]-Punkten in einer Farbe (Dachrand, Untersicht). */
  const glatt = (p, hint, ton) => flaeche(p.map((q) => P(...q)), p.map((q) => [(q[0] + q[1]) / M_PUTZ, q[2] / M_PUTZ]), hint, 'gaube_putz', ton);

  // ---------- Front ----------
  const kontur = [[-wi, unten], [wi, unten]];
  if (art === 0) kontur.push([wi, wand(wi)], [-wi, wand(-wi)]);
  else if (art === 1) kontur.push([wi, wand(wi)], [0, wand(0)], [-wi, wand(-wi)]);
  else for (let i = 0; i <= 8; i++) { const a = wi - wi * i / 4; kontur.push([a, wand(a)]); }
  // So viel Wand verdeckt der Dachrand (bei Schleppgauben liegt seine Unterkante um die Dachsteigung bis zur Wand tiefer)
  const rand = kH + 0.09 + (art === 0 ? Math.max(0, v) * (sW - sF) : 0);
  const fenster = fensterSetzen(wand, wi, grund, rand, art, w, bau.fenster === 'gaube_fenster_dunkel', zahl);
  const balken = bau.fachwerk ? balkenSetzen(fenster, wi, unten, grund) : [];
  const alle = [...fenster, ...balken];
  const spalten = kanten(alle.flatMap((f) => [f.a0, f.a1]), -wi, wi), zeilen = kanten(alle.flatMap((f) => [f.h0, f.h1]), unten, wand(0));
  const F = bau.front, uvWand = (q) => [-q[0] / F.m, q[1] / F.m];
  for (let i = 0; i + 1 < spalten.length; i++) for (let j = 0; j + 1 < zeilen.length; j++) {
    const p = zuschnitt(kontur, spalten[i], spalten[i + 1], zeilen[j], zeilen[j + 1]);
    if (p.length < 3 || inhalt(p) < 1e-4) continue;
    const am = (spalten[i] + spalten[i + 1]) / 2, hm = (zeilen[j] + zeilen[j + 1]) / 2;
    const drin = (f) => am > f.a0 && am < f.a1 && hm > f.h0 && hm < f.h1;
    const fe = fenster.find(drin), punkte = p.map((q) => P(q[0], sW, q[1]));
    if (fe) {
      const uv = p.map((q) => [Math.min(0.996, Math.max(0.004, (fe.a1 - q[0]) / (fe.a1 - fe.a0))), Math.min(0.996, Math.max(0.004, (q[1] - fe.h0) / (fe.h1 - fe.h0)))]);
      flaeche(punkte, uv, VORN, bau.fenster, WEISS);
    } else if (balken.some(drin)) flaeche(punkte, p.map((q) => [-q[0] / M_PUTZ, q[1] / M_PUTZ]), VORN, 'gaube_putz', BALKEN);
    else flaeche(punkte, p.map(uvWand), VORN, F.ebene, F.ton);
  }
  // Boden hinter der bündigen Front: schließt den Spalt, wenn die Hauswand etwas weiter hinten steht
  if (bund) glatt([[-wi, sW, -0.04], [wi, sW, -0.04], [wi, 0.45, -0.04], [-wi, 0.45, -0.04]], UNTEN, F.ton);

  // ---------- Seitenwände: von der Front bis dorthin, wo das Gaubendach aufs Hausdach trifft ----------
  // Geschosshohe Seitenwand am Rand des Hauses: dort geht die Hauswand weiter, sie sieht also aus wie das Haus (Hauptstraße 18)
  const amRand = (k) => hT > 1.9 && [0.1, 0.3, 0.5].every((f) => hausdach(k * (hw - 0.2), f * tief) !== null && hausdach(k * (hw + 0.2), f * tief) === null);
  for (const k of [-1, 1]) {
    const a = k * wi, oben = (s) => dachH(a, s) - 0.005, sE = ende(a);
    if (sE - sW < 0.15 || oben(sW) - tan * sW < 0.08) continue;
    const haus = amRand(k) ? wieHaus(st, o) : null, fach = haus?.fachwerk && o.ebene('wand_fachwerk') >= 0;
    const W = fach ? { ebene: 'wand_fachwerk', m: M_PUTZ, ton: o.ton } : haus ? haus.front : bau.wange;
    // Unterkante auf dem Hausdach; fällt es daneben weg (Walm), reicht die Wand tiefer hinunter
    const stuetzen = [];
    let faellt = false;
    for (let i = 0; i <= 6; i++) {
      const s = sW + (sE - sW) * i / 6, soll = tan * s, ist = s > 0.1 ? hausdach(a, s) : null;
      const tiefer = ist !== null && ist < soll - 0.06;
      if (tiefer) faellt = true;
      const u = (tiefer ? ist : soll) - 0.05;
      stuetzen.push([s, u, Math.max(oben(s), u + 0.01)]);
    }
    const teile = faellt ? stuetzen : [stuetzen[0], stuetzen[6]];
    for (let i = 0; i + 1 < teile.length; i++) {
      const A = teile[i], B = teile[i + 1];
      const stueck = (a0, b0, a1, b1, w) => {
        const q = [[A[0], a0], [B[0], b0], [B[0], b1], [A[0], a1]];
        flaeche(q.map(([s, h]) => P(a, s, h)), q.map(([s, h]) => [k * s / w.m, h / w.m]), seite(k), w.ebene, w.ton);
      };
      if (!fach) { stueck(A[1], B[1], A[2], B[2], W); continue; }
      // Fachwerk: Balken auf der Dachlinie, er trennt das Muster der Wange von dem der Wand darunter
      const ka = Math.min(A[2], A[1] + 0.42), kb = Math.min(B[2], B[1] + 0.42), holz = { ebene: 'gaube_putz', m: M_PUTZ, ton: BALKEN };
      stueck(A[1], B[1], ka, kb, holz);
      stueck(ka, kb, A[2], B[2], W);
    }
  }
  // Rückseite: nur wo das Hausdach hinter der Gaube wegfällt, sonst sähe man unter ihr Dach
  const hinten = (art === 2 ? [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1] : [-1, -0.5, 0, 0.5, 1]).map((f) => {
    const a = f * wi, s = ende(a), h = dachH(a, s), ist = hausdach(a, s);
    return { a, s, h, u: ist === null ? h : Math.min(h, ist) };
  });
  for (let i = 0; i + 1 < hinten.length; i++) {
    const A = hinten[i], B = hinten[i + 1];
    if (A.h - A.u < 0.06 && B.h - B.u < 0.06) continue;
    const p = [P(A.a, A.s, A.h), P(B.a, B.s, B.h), P(B.a, B.s, B.u - 0.05), P(A.a, A.s, A.u - 0.05)];
    const W = bau.wange, uv = [[A.a, A.h], [B.a, B.h], [B.a, B.u - 0.05], [A.a, A.u - 0.05]].map((q) => [q[0] / W.m, q[1] / W.m]);
    flaeche(p, uv, HINTEN, W.ebene, W.ton);
    flaeche(p, uv, VORN, W.ebene, W.ton);
  }

  // ---------- Dach und Dachrand ----------
  const dachflaeche = (...p) => daecher.push(p.flatMap((q) => P(...q)));
  const rest = Math.max(0, L - tief - 0.02);                                // so weit darf es noch unters Hausdach, ohne hinter dem First herauszukommen
  const vorne = sF - 0.01, K = bau.kante;
  if (art === 0) {
    const sB = tief + Math.min(0.1, rest), hF = dachH(0, sF) + 0.01, hE = dachH(0, tief) + 0.01;
    dachflaeche([-hw, sF, hF - 0.01], [hw, sF, hF - 0.01], [hw, sB, dachH(0, sB)], [-hw, sB, dachH(0, sB)]);
    glatt([[-hw, vorne, hF], [hw, vorne, hF], [hw, vorne, hF - kH], [-hw, vorne, hF - kH]], VORN, K);
    for (const k of [-1, 1]) glatt([[k * hw, vorne, hF], [k * hw, tief, hE], [k * hw, tief, hE - kH], [k * hw, vorne, hF - kH]], seite(k), K);
    glatt([[-hw, vorne, hF - kH], [hw, vorne, hF - kH], [hw, sW, hF - kH], [-hw, sW, hF - kH]], UNTEN, K);      // Untersicht
  } else {
    const n = art === 1 ? 2 : 8, stellen = Array.from({ length: n + 1 }, (_, i) => -hw + w * i / n);
    for (let i = 0; i < n; i++) {
      const a = stellen[i], b = stellen[i + 1], ha = dachH(a, 0), hbb = dachH(b, 0);
      const hinterA = ha / tan + (Math.abs(a) < 0.01 ? Math.min(0.08, rest) : 0.08), hinterB = hbb / tan + (Math.abs(b) < 0.01 ? Math.min(0.08, rest) : 0.08);
      dachflaeche([a, sF, ha], [b, sF, hbb], [b, hinterB, hbb], [a, hinterA, ha]);
      glatt([[a, vorne, ha + 0.01], [b, vorne, hbb + 0.01], [b, vorne, hbb + 0.01 - kH], [a, vorne, ha + 0.01 - kH]], VORN, K);
    }
    if (hT > 0.12) for (const k of [-1, 1]) {
      glatt([[k * hw, vorne, hT + 0.01], [k * hw, hT / tan, hT + 0.01], [k * hw, hT / tan, hT - 0.11], [k * hw, vorne, hT - 0.11]], seite(k), K);
    }
  }

  // ---------- in den Puffer ----------
  for (const t of dreiecke) for (let i = 0; i < 6; i++) if (!t[i].every(Number.isFinite)) return false;
  for (const p of daecher) if (!p.every(Number.isFinite)) return false;
  for (const t of dreiecke) {
    o.buf.tri(...t);
    o.hull.push(...t[0], ...t[1], ...t[2]);
  }
  for (const p of daecher) o.addRoof(o.buf, o.hull, p, o.rect, o.dachTon);
  return true;
}

/**
 * Alle Gauben eines Hauses in den Puffer seiner Kachel zeichnen → Zahl der gezeichneten Gauben.
 * o: buf, hull (Treffer), liste (Zeilen aus gauben.json), flaechen (roofPlanes), dach(x, z) → Dachhöhe oder null,
 * addRoof, rect und dachTon (wie bei den Hausdächern), ebene(name) → Nummer im Fassaden-Array, stil und ton des Hauses,
 * adresse, altstadt (rund um die Kirche: Schiefer), rng.
 */
export function gaubenBauen(o) {
  const st = bauart(o);
  let n = 0;
  for (const g of o.liste) if (eineGaube(o, st, g)) n++;
  return n;
}

// ---------------------------------------------------------------------------------------------------------------
// Schornsteine
// ---------------------------------------------------------------------------------------------------------------
/**
 * Glockentürmchen auf dem First (Kloster, Klosterstraße 6): vier Seiten mit Brettern und Schalllöchern, geschweifte Haube aus grünem
 * Kupfer, Stange mit Kugel und Wetterfahne. ecke(u, v, y): quer und längs von der Mitte aus. w = Breite, oben = Unterkante der Haube.
 */
function tuermchen(o, ecke, dx, dz, w, unten, oben) {
  const nr = { brett: o.ebene('gaube_brett'), putz: o.ebene('gaube_putz') }, h = w / 2;
  const KUPFER = farbe('#9ec6ba'), KANTE_K = farbe('#7fa89d'), HOLZ = farbe('#dfe3dc'), LADEN = farbe('#4b4f4c'), STANGE = farbe('#8d9390'), GOLD = farbe('#d9b45a');
  const seiten = [[1, 0], [0, 1], [-1, 0], [0, -1]];                                       // nach außen in (u, v)
  const welt = (a, b) => [-a * dz + b * dx, 0, a * dx + b * dz];
  const flaeche = (p, ton, hint, ebene, m = 2) => {
    const q = p.map((e) => ecke(...e)), l = (a, b) => Math.hypot(...a.map((k, i) => k - b[i]));
    const b = l(q[0], q[1]) / m, t = l(q[1], q[2]) / m, uv = [[0, 0], [b, 0], [b, t], [0, t]];
    for (const [i, j, k] of p.length > 3 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) {
      o.buf.tri(q[i], q[j], q[k], uv[i], uv[j], uv[k], ton, hint, ebene);
      o.hull.push(...q[i], ...q[j], ...q[k]);
    }
  };
  /** Ring aus vier Flächen: unten halbe Breite a auf Höhe y0, oben b auf y1 */
  const ring = (a, b, y0, y1, ton, ebene, m) => {
    for (const [su, sv] of seiten) {
      const n = welt(su, sv), l = Math.hypot(y1 - y0, a - b) || 1;
      flaeche([[su * a + sv * a, sv * a - su * a, y0], [su * a - sv * a, sv * a + su * a, y0], [su * b - sv * b, sv * b + su * b, y1], [su * b + sv * b, sv * b - su * b, y1]],
        ton, [n[0] * (y1 - y0) / l, (a - b) / l, n[2] * (y1 - y0) / l], ebene, m);
    }
  };
  ring(h, h, unten, oben, HOLZ, nr.brett, 2);
  for (const [su, sv] of seiten) {                                                         // Schalllöcher: dunkle Öffnung, davor schräge Bretter
    const n = welt(su, sv), y0 = oben - 1.12, y1 = oben - 0.2, b = 0.42;
    const p = (a, y, d) => [su * (h + d) - sv * a, sv * (h + d) + su * a, y];
    flaeche([p(-b, y0, 0.012), p(b, y0, 0.012), p(b, y1, 0.012), p(-b, y1, 0.012)], LADEN, n, nr.putz);
    for (let i = 0; i < 5; i++) {
      const y = y0 + 0.04 + i * 0.18;
      flaeche([p(-b, y, 0.07), p(b, y, 0.07), p(b, y + 0.1, 0.02), p(-b, y + 0.1, 0.02)], HOLZ, [n[0], 0.5, n[2]], nr.putz);
    }
  }
  // Haube: Traufe, dann nach innen geschweift (Halbmesser und Höhe aus dem 3D-Modell), die Spitze läuft in die Stange aus
  const form = [[h + 0.16, -0.06], [h + 0.16, 0.04], [0.92, 0.32], [0.70, 0.62], [0.47, 0.95], [0.29, 1.3], [0.17, 1.75], [0.09, 2.5], [0.045, 3.9]];
  flaeche([[-form[0][0], -form[0][0], oben - 0.06], [form[0][0], -form[0][0], oben - 0.06], [form[0][0], form[0][0], oben - 0.06], [-form[0][0], form[0][0], oben - 0.06]], KANTE_K, [0, -1, 0], nr.putz);
  for (let i = 0; i + 1 < form.length; i++) ring(form[i][0], form[i + 1][0], oben + form[i][1], oben + form[i + 1][1], i ? KUPFER : KANTE_K, nr.putz, 3);
  // Kugel, Kreuz und Fahne
  const y = oben + 3.9;
  ring(0.045, 0.16, y, y + 0.14, GOLD, nr.putz); ring(0.16, 0.16, y + 0.14, y + 0.22, GOLD, nr.putz); ring(0.16, 0.03, y + 0.22, y + 0.36, GOLD, nr.putz);
  ring(0.028, 0.02, y + 0.36, y + 1.75, STANGE, nr.putz);
  for (const s of [1, -1]) {
    const n = welt(0, s);
    flaeche([[0.03, s * 0.012, y + 0.78], [0.55, s * 0.012, y + 0.84], [0.55, s * 0.012, y + 1.2], [0.03, s * 0.012, y + 1.26]], STANGE, n, nr.putz);
    flaeche([[-0.34, s * 0.012, y + 0.98], [-0.03, s * 0.012, y + 0.98], [-0.03, s * 0.012, y + 1.04], [-0.34, s * 0.012, y + 1.04]], STANGE, n, nr.putz);
  }
}

const M_MAUER = 2, PLATTE = farbe('#a9a7a2'), ROHR = farbe('#8b7f75'), RUSS = farbe('#1d1c1b');

/**
 * Alle Schornsteine eines Hauses (assets/nrw/much/kamine.json, gemessen von tools/kamine_finden.py) → Zahl.
 * Zeile: x, z, dx, dz (quer zum First), Breite am First, Tiefe, Oberkante, Art (0 Ziegel, 1 Schiefer, 2 Putz, 3 Glockentürmchen), Helligkeit 0–255.
 * o: buf, hull, liste, dach(x, z) → Dachhöhe oder null, ebene(name). Körper bis unters Dach, darauf Abdeckplatte und Rohre.
 */
export function kamineBauen(o) {
  let zahl = 0;
  for (const [x, z, dx, dz, w, t, oben, art, hell] of o.liste) {
    const ecke = (u, v, y) => [x - u * dz + v * dx, y, z + u * dx + v * dz];       // u am First entlang, v quer dazu
    let unten = Infinity;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
      const q = ecke(u * w / 2, v * t / 2, 0), y = o.dach(q[0], q[2]);
      if (y !== null && Number.isFinite(y)) unten = Math.min(unten, y);
    }
    if (!Number.isFinite(unten)) unten = oben - 1.2;                                // steht außen am Haus
    unten = Math.max(unten, oben - 6) - 0.2;
    if (![x, z, dx, dz, w, t, oben].every(Number.isFinite) || oben - unten < 0.4) continue;
    if (art === 3) { tuermchen(o, ecke, dx, dz, w, unten, oben); zahl++; continue; }
    /** Quader mit halben Maßen hu × hv um die Stelle (mu, mv), Seiten in Metern gekachelt; dazu Deckel und Boden. */
    const quader = (mu, mv, hu, hv, y0, y1, ebene, m, ton, deckel, boden) => {
      const nr = o.ebene(ebene), E = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]].map(([u, v]) => [mu + u, mv + v]);
      for (let i = 0; i < 4; i++) {
        const A = E[i], B = E[(i + 1) % 4], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const nu = (A[0] + B[0]) / 2 - mu, nv = (A[1] + B[1]) / 2 - mv, hint = [-nu * dz + nv * dx, 0, nu * dx + nv * dz];
        const p = [ecke(A[0], A[1], y0), ecke(B[0], B[1], y0), ecke(B[0], B[1], y1), ecke(A[0], A[1], y1)];
        const uv = [[0, y0 / m], [L / m, y0 / m], [L / m, y1 / m], [0, y1 / m]];
        for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
          o.buf.tri(p[a], p[b], p[c], uv[a], uv[b], uv[c], ton, hint, nr);
          if (m === M_MAUER || m === M_SCHIEFER || m === M_PUTZ) o.hull.push(...p[a], ...p[b], ...p[c]);
        }
      }
      for (const [f, y, hint] of [[deckel, y1, [0, 1, 0]], [boden, y0, [0, -1, 0]]]) {
        if (!f) continue;
        const p = E.map((q) => ecke(q[0], q[1], y)), uv = E.map((q) => [q[0] / M_PUTZ, q[1] / M_PUTZ]), putz = o.ebene('gaube_putz');
        for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) o.buf.tri(p[a], p[b], p[c], uv[a], uv[b], uv[c], f, hint, putz);
      }
    };
    const l = Math.min(1.45, Math.max(0.75, hell / (art === 1 ? 74 : art === 0 ? 112 : 1)));
    const [ebene, m, ton] = art === 0 ? ['wand_ziegel', M_MAUER, WEISS.clone().multiplyScalar(l)]
      : art === 1 ? ['gaube_schiefer', M_SCHIEFER, WEISS.clone().multiplyScalar(l)]
      : ['gaube_putz', M_PUTZ, farbe(`rgb(${[1, 0.99, 0.965].map((f) => Math.round(Math.min(238, Math.max(96, hell)) * f)).join(',')})`)];
    const platte = oben - 0.08;
    quader(0, 0, w / 2, t / 2, unten, platte, ebene, m, ton, null, null);
    quader(0, 0, w / 2 + 0.05, t / 2 + 0.05, platte, oben, 'gaube_putz', 1, PLATTE, PLATTE, PLATTE);
    // Rohre in einer Reihe entlang der langen Seite
    const lang = Math.max(w, t), n = lang > 1.55 ? 3 : lang > 0.82 ? 2 : 1, r = Math.min(0.12, Math.min(w, t) * 0.24);
    for (let i = 0; i < n; i++) {
      const q = (i - (n - 1) / 2) * (lang / n) * 0.86;
      quader(w >= t ? q : 0, w >= t ? 0 : q, r, r, oben, oben + 0.16, 'gaube_putz', 1, ROHR, RUSS, null);
    }
    zahl++;
  }
  return zahl;
}

// ---------------------------------------------------------------------------------------------------------------
// Anbauten
// ---------------------------------------------------------------------------------------------------------------
/**
 * Die Dächer von Anbauten, Erkern und Quergiebeln enden im amtlichen Modell an der Hauswand; anbaudaecher.json verlängert sie bis zur
 * Kehle im Hauptdach (das Dach selbst zeichnet nrw-level.js). Wo so ein Stück höher liegt als das Hauptdach darunter, schließt hier
 * eine Wand in Bauart und Farbe des Hauses die Lücke.
 * o: buf, hull, stuecke ([[[x, y, z, Höhe des Hauptdachs darunter], …], [Nummern der Kanten mit Wand]], …; von oben gesehen gegen den
 * Uhrzeigersinn um die Hochachse, außen liegt also bei (−dz, dx)), ebene(name), stil und ton des Hauses.
 */
export function wangenBauen({ buf, hull, stuecke, ebene, stil, ton }) {
  const w = /brick|klinker|church/.test(stil) ? { ebene: /klinker/.test(stil) ? 'wand_klinker' : 'wand_ziegel', m: M_MAUER, ton } : wieHaus({}, { stil, ton }).front;
  const nr = ebene(w.ebene);
  for (const [ecken, kanten] of stuecke) for (const k of kanten) {
    const A = ecken[k], B = ecken[(k + 1) % ecken.length], dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz);
    if (L < 0.05) continue;
    const aussen = [-dz / L, 0, dx / L];
    const p = [[A[0], A[3] - 0.05, A[2]], [B[0], B[3] - 0.05, B[2]], [B[0], B[1], B[2]], [A[0], A[1], A[2]]];
    const uv = p.map((q, i) => [(i === 1 || i === 2 ? L : 0) / w.m, q[1] / w.m]);
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
      buf.tri(p[a], p[b], p[c], uv[a], uv[b], uv[c], w.ton, aussen, nr);
      hull.push(...p[a], ...p[b], ...p[c]);
    }
  }
}
