/**
 * Baukasten für Häuser nach Svens Fotos: Wände mit Löchern, Fenster in der Laibung, Dachschrägen, Rinnen, Rohre, Zäune, dazu ein
 * gemeinsamer Bilderbogen für Fenster, Türen und Schilder. Benutzt von much-nachbarn.js und den Häusern, die dort hängen: alle zusammen
 * ergeben je Stoff nur ein Netz.
 *
 * Koordinaten: x = Osten, z = Süden, y = Höhe über Spiel-Null (Meter). Wände laufen von links nach rechts, von außen gesehen.
 */
import * as THREE from 'three';
import { BUCHT, GEHWEG, Kleinteile, bodenFlaeche, farbe, gehTextur, gitter, kleinTextur } from './much-kleinteile.js?v=3';
import { ausDaten, knappeDaten, zerlegen } from './knapp.js?v=1';
import { Teil } from './much-tankstelle.js?v=4';
import { blattwerk, laubBild } from './much-blattwerk.js?v=3';

export { farbe };
export const zufall = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
/** gleicher Zufall für gleiche Platte, damit ein Bild nahtlos aneinanderpasst */
const wurf = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const leinwand = (b, h, grund) => { const c = document.createElement('canvas'); c.width = b; c.height = h; const g = c.getContext('2d'); g.fillStyle = grund; g.fillRect(0, 0, b, h); return [c, g]; };
const textur = (c, wdh = true) => {
  const t = new THREE.CanvasTexture(c);
  if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
const grau = (v) => { const q = Math.max(0, Math.min(255, v)) | 0; return `rgb(${q},${q},${q})`; };

// ---------- Bilder: alle hellgrau, die Farbe kommt aus den Ecken ----------
function putzBild() {                                                    // feiner Reibeputz
  const [c, g] = leinwand(128, 128, '#f4f3ef'), r = zufall(12);
  for (let i = 0; i < 2600; i++) { const h = r(); g.fillStyle = h < 0.5 ? `rgba(120,118,110,${(0.04 + r() * 0.1).toFixed(2)})` : 'rgba(255,255,255,0.35)'; g.fillRect(r() * 128 | 0, r() * 128 | 0, 1 + r() * 2, 1 + r() * 1.5); }
  return textur(c);
}
function pfannenBild() {                                                 // Hohlpfannen, 6 breit, 4 Reihen
  const [c, g] = leinwand(256, 256, '#5a5a5a'), r = zufall(1261), b = 256 / 6, h = 64;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    const x = i * b, y = j * h, d = 0.88 + r() * 0.2, v = g.createLinearGradient(x, 0, x + b, 0);
    [[0, 0.6], [0.2, 1.12], [0.42, 1.04], [0.7, 0.8], [0.88, 0.58], [1, 0.48]].forEach(([p, f]) => v.addColorStop(p, grau(212 * d * f)));
    g.fillStyle = v; g.fillRect(x + 0.5, y, b - 1, h - 6); g.beginPath(); g.ellipse(x + b * 0.36, y + h - 7, b * 0.38, 6, 0, 0, Math.PI); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y, b, 7); g.fillStyle = 'rgba(255,250,244,0.14)'; g.fillRect(x + 4, y + h - 13, b * 0.5, 4);
    for (let k = 0; k < 7; k++) { g.fillStyle = r() < 0.6 ? 'rgba(20,18,16,0.15)' : 'rgba(255,250,235,0.12)'; g.fillRect(x + 3 + r() * (b - 12), y + 8 + r() * (h - 22), 2 + r() * 7, 2 + r() * 6); }
  }
  return textur(c);
}
function biberBild() {                                                   // flache Ziegel, jede Reihe um einen halben versetzt
  const [c, g] = leinwand(512, 512, '#3c3c3c'), b = 64, h = 32;
  for (let j = 16; j >= -1; j--) for (let i = -1; i <= 8; i++) {
    const x = i * b + (((j % 2) + 2) % 2) * b / 2, y = (j + 1) * h, d = 0.78 + wurf(((i % 8) + 8) % 8, ((j % 16) + 16) % 16, 1) * 0.34, a = wurf(((i % 8) + 8) % 8, ((j % 16) + 16) % 16, 2);
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x, y - 50, b, 53); g.fillStyle = grau(196 * d); g.fillRect(x + 1.5, y - 50, b - 3, 50);
    g.fillStyle = 'rgba(255,250,240,0.18)'; g.fillRect(x + 2, y - 3, b - 4, 2); if (a > 0.72) { g.fillStyle = 'rgba(10,10,10,0.16)'; g.fillRect(x + 6 + a * 20, y - 26, 26, 18); }
  }
  return textur(c);
}
function schieferBild() {                                                // Platten 18 × 14 cm, unten rechts rund (deutsche Deckung)
  const [c, g] = leinwand(512, 512, '#2a2a2a');
  for (let j = 8; j >= -1; j--) for (let i = -1; i <= 8; i++) {
    const m = ((i % 8) + 8) % 8, q = ((j % 8) + 8) % 8, x = i * 64 + (((j % 2) + 2) % 2) * 32, y = (j + 1) * 64, d = 0.86 + wurf(m, q, 1) * 0.24, oben = y - 96;
    const form = (dx, dy) => { g.beginPath(); g.moveTo(x + 0.5 + dx, oben); g.lineTo(x + 63 + dx, oben); g.lineTo(x + 63 + dx, y - 27 + dy); g.quadraticCurveTo(x + 61 + dx, y - 4 + dy, x + 36 + dx, y - 2 + dy); g.lineTo(x + 0.5 + dx, y - 9 + dy); g.closePath(); g.fill(); };
    g.fillStyle = 'rgba(0,0,0,0.75)'; form(1, 3); g.fillStyle = grau(206 * d); form(0, 0);
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 2, y - 11, 34, 2.5);
    for (let k = 0; k < 4; k++) { g.fillStyle = wurf(m, q, 10 + k) < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.08)'; g.fillRect(x + 4 + wurf(m, q, 20 + k) * 44, y - 56 + wurf(m, q, 30 + k) * 46, 6 + wurf(m, q, 40 + k) * 12, 2); }
  }
  return textur(c);
}
function klinkerBild() {                                                 // Mauerwerk 8 × 16 Steine auf 1,92 × 1,2 m
  const [c, g] = leinwand(512, 512, '#e9e7e2');
  for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) {
    const x = i * 64 + (j % 2) * 32, y = j * 32, d = wurf((i + 8) % 8, j, 3), e = wurf((i + 8) % 8, j, 4);
    for (const dx of i < 0 ? [0, 512] : [0]) { g.fillStyle = grau(214 + d * 40); g.fillRect(x + dx + 1, y + 1, 61, 28); g.fillStyle = `rgba(0,0,0,${(e * 0.07).toFixed(3)})`; g.fillRect(x + dx + 1, y + 1 + e * 14, 61, 12); g.fillStyle = 'rgba(70,66,60,0.42)'; g.fillRect(x + dx, y + 29, 64, 2.4); g.fillRect(x + dx + 62, y, 2, 31); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x + dx + 1, y + 1, 61, 1.5); }
  }
  return textur(c);
}
function anstrichBild() {                                                // weiß überstrichenes Mauerwerk: Steine nur noch zu ahnen, 8 × 16 auf 1,92 × 1,2 m
  const [c, g] = leinwand(512, 512, '#f4f3f0'), r = zufall(58);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) {
    const x = i * 64 + (j % 2) * 32, y = j * 32, d = wurf((i + 8) % 8, j, 3);
    for (const dx of i < 0 ? [0, 512] : [0]) { g.fillStyle = grau(238 + d * 14); g.fillRect(x + dx + 1, y + 1, 61, 28); g.fillStyle = `rgba(92,90,86,${(0.13 + d * 0.13).toFixed(3)})`; g.fillRect(x + dx + 2, y + 28.5, 60, 2); g.fillStyle = 'rgba(92,90,86,0.10)'; g.fillRect(x + dx + 62, y + 2, 1.6, 27); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x + dx + 1, y + 1, 61, 1.5); }
  }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(120,112,98,${(0.03 + r() * 0.06).toFixed(3)})`; g.fillRect(r() * 480, r() * 480, 8 + r() * 30, 2 + r() * 5); }
  return textur(c);
}
function bruchsteinBild() {                                              // Bruchstein in Lagen, 2 × 2 m
  const [c, g] = leinwand(512, 512, '#8f8b84'), r = zufall(77), hoehen = [58, 44, 70, 50, 62, 46, 68, 54, 60];
  let y = 0;
  for (const h of hoehen) {
    const breiten = []; let s = 0; while (s < 470) { const b = 44 + r() * 90; breiten.push(b); s += b; } const f = 512 / s; let x = 0; const v = r() * 90;
    for (const b0 of breiten) { const b = b0 * f, d = 176 + r() * 62; for (const dx of [0, -512, 512]) { const X = x + v + dx; if (X > 512 || X + b < 0) continue; g.fillStyle = grau(d); g.beginPath(); g.moveTo(X + 4, y + 3); g.lineTo(X + b - 3, y + 2 + (d % 4)); g.lineTo(X + b - 2, y + h - 4); g.lineTo(X + 3, y + h - 3 - (d % 3)); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(X + 5, y + 4, b - 10, 4); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(X + 5, y + h - 10, b - 10, 5); } x += b; }
    y += h;
  }
  return textur(c);
}
function bretterBild() {                                                // waagerechte Bretter oder Platten, 6 auf 1,2 m, 2,4 m lang
  const [c, g] = leinwand(512, 256, '#4a4a4a'), r = zufall(612), h = 256 / 6;
  for (let j = 0; j < 6; j++) for (const [x, b] of [[(j % 2) * 128 - 256, 254], [(j % 2) * 128, 254], [(j % 2) * 128 + 256, 254]]) { const d = 206 + wurf((x + 512) % 512, j, 8) * 44; g.fillStyle = grau(d); g.fillRect(x + 1, j * h + 1.5, b, h - 3); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x + 1, j * h + 1.5, b, 2); }
  for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.6 ? 'rgba(30,24,18,0.10)' : 'rgba(255,250,240,0.09)'; const y = r() * 250, w = 30 + r() * 110, x = r() * 512; g.fillRect(x, y, w, 1.4); g.fillRect(x - 512, y, w, 1.4); }
  return textur(c);
}
function betonBild() {
  const [c, g] = leinwand(256, 256, '#e9e8e4'), r = zufall(4711);
  for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.6 ? `rgba(120,112,98,${(0.04 + r() * 0.1).toFixed(3)})` : `rgba(255,255,255,${(0.05 + r() * 0.14).toFixed(3)})`; const x = r() * 256, y = r() * 256, w = 1 + r() * 3; for (const ox of [0, -256]) for (const oy of [0, -256]) g.fillRect(x + ox, y + oy, w, w); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(96,92,78,${(0.03 + r() * 0.05).toFixed(3)})`; g.fillRect(r() * 250, 0, 1 + r() * 7, 256); }
  return textur(c);
}
function verbundBild() {                                                 // Verbundpflaster: Steine 22 × 11 cm mit schrägen Knicken, Kachel 0,88 m
  const [c, g] = leinwand(256, 256, '#b4b1a8'), b = 64, h = 32;
  for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) {
    const x = i * b + (j % 2) * b / 2, y = j * h, d = 208 + wurf(((i % 4) + 4) % 4, j, 5) * 42; g.fillStyle = `rgb(${d | 0},${d | 0},${d * 0.985 | 0})`;
    g.beginPath(); g.moveTo(x + 5, y + 2); g.lineTo(x + b * 0.5, y + 2); g.lineTo(x + b * 0.62, y + 6); g.lineTo(x + b + 3, y + 6); g.lineTo(x + b - 4, y + h - 2 + 3); g.lineTo(x + b * 0.6, y + h + 1); g.lineTo(x + b * 0.48, y + h - 3); g.lineTo(x - 3, y + h - 3); g.closePath(); g.fill();
  }
  return textur(c);
}
function asphaltBild() {
  const [c, g] = leinwand(256, 256, '#dcdcdc'), r = zufall(909);
  for (let i = 0; i < 5200; i++) { const v = 170 + r() * 85 | 0, x = r() * 256, y = r() * 256, w = 1 + r() * 1.6; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(x, y, w, w); }
  return textur(c);
}
function plattenBild() {                                                 // Gehwegplatten im Halbverband, Kachel 1,2 m
  const [c, g] = leinwand(256, 256, '#6d6d6c'), r = zufall(31), b = 128, h = 256 / 3;
  for (let j = 0; j < 3; j++) for (let i = -1; i < 2; i++) { const d = 196 + wurf((i + 2) % 2, j, 6) * 46; g.fillStyle = grau(d); g.fillRect(i * b + (j % 2) * b / 2 + 2, j * h + 2, b - 4, h - 4); }
  for (let i = 0; i < 700; i++) { g.fillStyle = r() < 0.6 ? 'rgba(60,58,54,0.12)' : 'rgba(255,255,255,0.14)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3); }
  return textur(c);
}

/** Stoffe: Name → [Kachel breit, hoch in Metern, Bild, Aufhellung im Schatten, Sonstiges]; bild und laub kommen in fertig() dazu */
const STOFFE = {
  putz: [1, 1, putzBild, 1], pfanne: [1.32, 1.36, pfannenBild, 1], biber: [1.44, 1.2, biberBild, 1], schiefer: [1.44, 1.12, schieferBild, 1], klinker: [1.92, 1.2, klinkerBild, 1], anstrich: [1.92, 1.2, anstrichBild, 1],
  bruchstein: [2, 2, bruchsteinBild, 1], beton: [2.5, 2.5, betonBild, 1], bretter: [2.4, 1.2, bretterBild, 1], verbund: [0.88, 0.88, verbundBild, 0, 'boden'], platten: [1.2, 1.2, plattenBild, 0, 'boden'], asphalt: [3, 3, asphaltBild, 0, 'boden'], geh: [0.8, 0.8, gehTextur, 0, 'boden'], bucht: [0.8, 0.8, kleinTextur, 0, 'boden'], strich: [1, 1, null, 0, 'strich'], netz: [0.2, 0.2, () => gitter('#ffffff'), 0, 'netz'],
};
const EINS = farbe('#ffffff'), AUF = [0, 1, 0], RUNTER = [0, -1, 0];
const neg = (v) => v.map((q) => -q), minus = (a, b) => a.map((v, i) => v - b[i]), kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const eins = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
/** Wand des amtlichen Modells an ihren beiden Enden erkennen (x, z auf 3 cm) und durch einen Streifen tief im Boden ersetzen: die Nummern der Wände in fassaden.json bleiben */
export const wandWeg = (b, a, e, y = -9) => {
  const nah = (p, i, q) => Math.abs(p[i] - q[0]) < 0.03 && Math.abs(p[i + 2] - q[1]) < 0.03, hat = (p, q) => { for (let i = 0; i < p.length; i += 3) if (nah(p, i, q)) return true; return false; };
  let n = 0; b.w = b.w.map((p) => { if (!hat(p, a) || !hat(p, e)) return p; n++; return [a[0], y, a[1], e[0], y, e[1], e[0], y - 0.05, e[1], a[0], y - 0.05, a[1]]; });
  if (!n) console.warn('Wand nicht gefunden:', b.addr || b.id, a, e); return n;
};
export const dunkler = (c, f) => c.clone().multiplyScalar(f);
export const eck = (s0, s1, y0, y1) => [[s0, y0], [s1, y0], [s1, y1], [s0, y1]];
/** Rechteck, oben mit flachem Bogen (Stich h) */
export const stichbogen = (s0, s1, y0, y1, h, n = 8) => { const m = (s0 + s1) / 2, b = (s1 - s0) / 2, rad = (b * b + h * h) / (2 * h), w = Math.asin(Math.min(1, b / rad)), my = y1 - rad; return [[s0, y0], [s1, y0], ...Array.from({ length: n + 1 }, (_, i) => { const a = w - 2 * w * i / n; return [m + Math.sin(a) * rad, my + Math.cos(a) * rad]; })]; };

// ---------- Bilderbogen ----------
export class Bilderbogen {
  constructor(b = 2048, h = 2048) { this.b = b; this.h = h; this.felder = {}; this.malen = []; this.lage = null; }
  /** felder: Name → [Meter breit, Meter hoch, Bildpunkte je Meter]; malen(feld) ruft feld(Name, (p, b, h) => …) für jedes Feld */
  dazu(felder, malen) { for (const n of Object.keys(felder)) if (this.felder[n]) throw new Error('Bild gibt es schon: ' + n); Object.assign(this.felder, felder); this.malen.push(malen); }
  packen() {
    this.lage = {}; let x = 2, y = 2, reihe = 0;
    for (const [n, [b, h, m]] of Object.entries(this.felder).sort((a, e) => e[1][1] * e[1][2] - a[1][1] * a[1][2])) {
      const w = Math.ceil(b * m), t = Math.ceil(h * m);
      if (x + w + 2 > this.b) { x = 2; y += reihe + 4; reihe = 0; }
      if (y + t + 2 > this.h) throw new Error('Bilderbogen voll bei ' + n);
      this.lage[n] = [x, y, w, t]; x += w + 4; reihe = Math.max(reihe, t);
    }
    this.voll = (y + reihe) / this.h;
  }
  /** Bildpunkt eines Feldes: a, b = Anteile von links und von oben */
  uv(n, a, b) { const L = this.lage[n]; if (!L) throw new Error('Bild fehlt: ' + n); const [x, y, w, h] = L; return [(x + 1 + (w - 2) * a) / this.b, 1 - (y + 1 + (h - 2) * b) / this.h]; }
  textur() {
    const [c, g] = leinwand(this.b, this.h, '#c9cac6');
    const feld = (name, mal) => { const [b, h, m] = this.felder[name], [X, Y, w, t] = this.lage[name]; g.save(); g.beginPath(); g.rect(X, Y, w, t); g.clip(); g.translate(X, Y); mal(pinsel(g, m, zufall(X * 31 + Y * 7 + 5)), b, h); g.restore(); };
    for (const m of this.malen) m(feld);
    return textur(c, false);
  }
}
/** Malen in Metern, y von oben */
function pinsel(g, m, r) {
  const weg = (l) => { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(x * m, y * m) : g.moveTo(x * m, y * m))); };
  const p = {
    r,
    R: (x, y, b, h, f) => { g.fillStyle = f; g.fillRect(x * m, y * m, b * m, h * m); },
    V: (l, f) => { g.fillStyle = f; weg(l); g.closePath(); g.fill(); },
    /** durchsichtig machen (das Bild wird mit alphaTest gezeichnet) */
    leer: (x, y, b, h) => g.clearRect(x * m, y * m, b * m, h * m),
    O: (x, y, rx, ry, f, dreh = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x * m, y * m, rx * m, ry * m, dreh, 0, Math.PI * 2); g.fill(); },
    K: (x, y, rx, ry, dick, f) => { g.strokeStyle = f; g.lineWidth = dick * m; g.beginPath(); g.ellipse(x * m, y * m, rx * m, ry * m, 0, 0, Math.PI * 2); g.stroke(); },
    L: (l, dick, f) => { g.strokeStyle = f; g.lineWidth = dick * m; g.lineCap = 'round'; g.lineJoin = 'round'; weg(l); g.stroke(); },
    G: (x, y, b, h, ...stufen) => { const v = g.createLinearGradient(0, y * m, 0, (y + h) * m); stufen.forEach((f, i) => v.addColorStop(i / (stufen.length - 1), f)); g.fillStyle = v; g.fillRect(x * m, y * m, b * m, h * m); },
    /** Schrift mit der Mitte bei (x, y): hoch = Höhe der Großbuchstaben, breit = genaue Breite */
    T: (text, x, y, hoch, breit, f, art = '700 {}px Arial, Helvetica, sans-serif') => {
      g.fillStyle = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = art.replace('{}', (hoch * m / 0.716).toFixed(1));
      const w0 = g.measureText(text)?.width || breit * m; g.save(); g.translate(x * m, y * m); g.scale(breit * m / w0, 1); g.fillText(text, 0, 0); g.restore();
    },
    /** Glasscheibe mit Spiegelung */
    glas: (x, y, b, h, oben = '#66727a', unten = '#2b3135') => {
      p.R(x - 0.012, y - 0.012, b + 0.024, h + 0.024, 'rgba(50,48,44,0.45)'); p.G(x, y, b, h, oben, unten, unten);
      g.save(); g.beginPath(); g.rect(x * m, y * m, b * m, h * m); g.clip(); p.V([[x, y], [x + b * 0.55, y], [x, y + Math.min(h, b * 1.1)]], 'rgba(214,224,232,0.16)'); g.restore();
    },
    /**
     * Fenster: f Rahmenfarbe, d Rahmenbreite, fl Flügel nebeneinander, ober Höhe des Oberlichts, spr [senkrecht, waagerecht] Sprossen je Scheibe,
     * raute Rauten im Oberlicht, glas [oben, unten], stoff 'store' | 'lamellen' | 'halb' | 'rollo' (Anteil hoch), kaempfer Dicke des Riegels
     */
    fenster: (x, y, b, h, { f = '#eceae4', d = 0.07, fl = 1, ober = 0, spr = null, raute = false, glas = [], stoff = null, hoch = 1, kaempfer = 0.08, mitte = 0.09 } = {}) => {
      p.R(x, y, b, h, f);
      const w = (b - 2 * d - (fl - 1) * mitte) / fl, felder = [];
      for (let i = 0; i < fl; i++) { const a = x + d + i * (w + mitte); if (ober) felder.push([a, y + d, w, ober - d, true]); felder.push([a, y + (ober ? ober + kaempfer : d), w, h - d - (ober ? ober + kaempfer : d), false]); }
      for (const [a, t, bb, hh, o] of felder) {
        p.glas(a, t, bb, hh, ...glas);
        const y1 = t + hh * (1 - hoch);
        if (stoff && !(o && ober)) {
          if (stoff === 'store') for (let k = 0; k < bb / 0.055; k++) p.R(a + k * 0.055, y1, 0.04, t + hh - y1, k % 2 ? 'rgba(232,234,230,0.72)' : 'rgba(206,210,206,0.66)');
          if (stoff === 'lamellen') { p.R(a, y1, bb, t + hh - y1, 'rgba(168,176,172,0.75)'); for (let k = a; k < a + bb; k += 0.085) p.R(k, y1, 0.02, t + hh - y1, 'rgba(110,118,114,0.6)'); }
          if (stoff === 'halb') { p.R(a, t + hh * 0.55, bb, hh * 0.45, 'rgba(226,228,222,0.6)'); for (let k = 0; k < bb / 0.07; k++) p.R(a + k * 0.07, t + hh * 0.55, 0.025, hh * 0.45, 'rgba(190,194,188,0.5)'); }
          if (stoff === 'rollo') for (let k = t; k < t + hh * hoch; k += 0.05) p.R(a, k, bb, 0.04, 'rgba(212,212,206,0.95)');
        }
        if (o && raute) { const n = Math.max(2, Math.round(bb / 0.2)), q = bb / n, z = Math.max(1, Math.round(hh / (q * 1.5))), v = hh / z; for (let i = 0; i < n; i++) for (let k = 0; k < z; k++) p.L([[a + i * q, t + (k + 0.5) * v], [a + (i + 0.5) * q, t + k * v], [a + (i + 1) * q, t + (k + 0.5) * v], [a + (i + 0.5) * q, t + (k + 1) * v], [a + i * q, t + (k + 0.5) * v]], 0.018, f); }
        else if (spr) { for (let k = 1; k <= spr[0]; k++) p.R(a + bb * k / (spr[0] + 1) - 0.013, t, 0.026, hh, f); for (let k = 1; k <= spr[1]; k++) p.R(a, t + hh * k / (spr[1] + 1) - 0.013, bb, 0.026, f); }
      }
      for (let i = 0; i < fl; i++) { const a = x + d + i * (w + mitte), k = 'rgba(70,66,58,0.3)'; p.R(a - d * 0.45, y + d * 0.5, 0.008, h - d, k); p.R(a + w + d * 0.4, y + d * 0.5, 0.008, h - d, k); }
    },
  };
  return p;
}

// ---------- Baukasten ----------
/** Wand von a nach b, von außen gesehen von links nach rechts: E(s, y, o) = Punkt, lage(x, z) = [s, o] */
export const wand = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, 0, (b[1] - a[1]) / l], n = [-t[2], 0, t[0]];
  return { a, b, l, t, n, E: (s, y, o = 0) => [a[0] + t[0] * s + n[0] * o, y, a[1] + t[2] * s + n[2] * o], s: (x, z) => (x - a[0]) * t[0] + (z - a[1]) * t[2], lage: (x, z) => [(x - a[0]) * t[0] + (z - a[1]) * t[2], (x - a[0]) * n[0] + (z - a[1]) * n[2]] };
};
/** Hindernisse für ein Satteldach über der Wand W: Prismen in n Stufen; vorn, first, hinten = [Abstand vor W, Höhe] */
export const prismen = (W, s0, s1, vorn, first, hinten, n = 4) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, m = (a, b) => a + (b - a) * t, v = m(vorn[0], first[0]), h = m(hinten[0], first[0]); return [vorn[1] + (first[1] - vorn[1]) * (i + 1) / n, ...[[s0, v], [s1, v], [s1, h], [s0, h]].flatMap(([s, o]) => { const p = W.E(s, 0, o); return [p[0], p[2]]; })]; });
export function baukasten(Hb, bogen, samen = 388) {
  const K = new Kleinteile(Hb), S = { bild: new Teil(), laub: new Teil(), glas: new Teil() }, r = zufall(samen), treffer = [];
  for (const n of Object.keys(STOFFE)) S[n] = new Teil();
  let huelle = null;                                                     // Trefferhülle des Hauses, das gerade gebaut wird
  const V2 = (p) => new THREE.Vector2(p[0], p[1]);
  const B = { K, S, r, Hb, EINS, AUF, RUNTER, eck, neg, dunkler, farbe, uv: (n, a, b) => bogen.uv(n, a, b) };
  B.haus = (b, f) => { huelle = []; f(); if (huelle.length) treffer.push({ id: b?.id, addr: b?.addr, street: b?.street, nr: b?.nr, p: huelle }); huelle = null; };
  const hart = (...p) => { if (huelle) for (let i = 1; i + 1 < p.length; i++) huelle.push(...p[0], ...p[i], ...p[i + 1]); };
  B.hart = hart;

  /** Wand von a nach b (x, z): E(t, y, o) = t Meter ab a, Höhe y, o Meter davor */
  B.wand = wand;
  const masse = (stoff) => STOFFE[stoff] || [1, 1];
  const uvMeter = (stoff) => { const [mu, mv] = masse(stoff); return (s, y) => [s / mu, y / mv]; };
  B.flaeche = (stoff, W, umriss, { loch = [], o = 0, uv = null, col = EINS, n = W.n, fest = false } = {}) => {
    const teil = stoff === 'K' ? K : S[stoff], alle = [...umriss, ...loch.flat()], u = uv || uvMeter(stoff);
    for (const f of THREE.ShapeUtils.triangulateShape(umriss.map(V2), loch.map((l) => l.map(V2)))) { const [a, b, c] = f.map((i) => alle[i]); teil.tri(W.E(...a, o), W.E(...b, o), W.E(...c, o), n, col, u(...a), u(...b), u(...c)); }
    if (fest) for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(umriss.map(V2), [])) hart(W.E(...umriss[a], o), W.E(...umriss[b], o), W.E(...umriss[c], o));
  };
  /** Waagerechte Fläche: Umriss [[x, z], …], Höhe y oder y(x, z) */
  B.platte = (stoff, p, y, n = AUF, col = EINS, fest = false) => {
    const h = typeof y === 'function' ? y : () => y, q = p.map(([x, z]) => [x, h(x, z), z]), u = uvMeter(stoff), teil = stoff === 'K' ? K : S[stoff];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p.map(V2), [])) { teil.tri(q[a], q[b], q[c], n, col, u(...p[a]), u(...p[b]), u(...p[c])); if (fest) hart(q[a], q[b], q[c]); }
  };
  /** Dachfläche durch die Ecken: Bild waagerecht entlang der Traufe, unten = Farbe der Unterseite, 4 cm tiefer */
  B.schraege = (stoff, ecken, col = EINS, { unten = null, tief = 0.05, fest = true, dreh = false } = {}) => {
    let n = [0, 0, 0]; for (let i = 0; i < ecken.length; i++) { const a = ecken[i], b = ecken[(i + 1) % ecken.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
    n = eins(n); if (n[1] < 0) n = neg(n);
    const q = Math.hypot(n[0], n[2]) || 1, u = q > 1e-4 ? [n[2] / q, 0, -n[0] / q] : [1, 0, 0], v0 = kreuz(n, u), v = v0[1] < 0 ? neg(v0) : v0, [mu, mv] = masse(stoff), teil = stoff === 'K' ? K : S[stoff], P2 = ecken.map((e) => [punkt(e, u), punkt(e, v)]), uv = ([a, b]) => (dreh ? [b / mu, a / mv] : [a / mu, b / mv]);
    for (const f of THREE.ShapeUtils.triangulateShape(P2.map(V2), [])) {
      const [a, b, c] = f.map((i) => ecken[i]), [ua, ub, uc] = f.map((i) => uv(P2[i])); teil.tri(a, b, c, n, col, ua, ub, uc);
      if (unten) { const t = (e) => e.map((w, i) => w - n[i] * tief); K.tri(t(a), t(b), t(c), neg(n), unten); }
      if (fest) hart(a, b, c);
    }
    return n;
  };
  B.tafel = (W, name, s0, s1, y0, y1, o = 0.012, col = EINS) => S.bild.quad(W.E(s0, y0, o), W.E(s1, y0, o), W.E(s1, y1, o), W.E(s0, y1, o), W.n, col, bogen.uv(name, 0, 1), bogen.uv(name, 1, 1), bogen.uv(name, 1, 0), bogen.uv(name, 0, 0));
  B.kasten = (W, s0, s1, y0, y1, o0, o1, col) => K.balken(W.E(s0, (y0 + y1) / 2, (o0 + o1) / 2), W.E(s1, (y0 + y1) / 2, (o0 + o1) / 2), o1 - o0, y1 - y0, col);
  /** Leiste mit Querschnitt von a nach b: Punkte [Abstand nach außen, Höhe], von innen unten über außen nach innen oben */
  B.strang = (a, b, aus, pkt, col, { enden = true } = {}) => {
    const d = eins(minus(b, a)); let hoch = eins(kreuz(aus, d)); if (hoch[1] < 0) hoch = neg(hoch); const P = (m, [o, h]) => m.map((v, i) => v + aus[i] * o + hoch[i] * h);
    for (let i = 0; i + 1 < pkt.length; i++) { const p = pkt[i], q = pkt[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-4) continue; const no = (q[1] - p[1]) / l, nh = -(q[0] - p[0]) / l; K.quad(P(a, p), P(b, p), P(b, q), P(a, q), aus.map((v, j) => v * no + hoch[j] * nh), col); }
    if (enden) for (const f of THREE.ShapeUtils.triangulateShape(pkt.map(V2), [])) { const [p, q, s] = f.map((i) => pkt[i]); K.tri(P(a, p), P(a, q), P(a, s), neg(d), col); K.tri(P(b, p), P(b, q), P(b, s), d, col); }
  };
  /** dieselbe Leiste waagerecht an der Wand W, die Höhen sind Spielhöhen */
  B.profil = (W, s0, s1, pkt, col, o) => { const y = pkt[0][1]; B.strang(W.E(s0, y), W.E(s1, y), W.n, pkt.map(([a, h]) => [a, h - y]), col, o); };
  /** Zahnfries aus vorstehenden Steinen zwischen s0 und s1 */
  B.zahnfries = (W, s0, s1, y0, y1, o0, o1, n, col) => { const p = (s1 - s0) / n, m = (y0 + y1) / 2; for (let i = 0; i < n; i++) { const s = s0 + (i + 0.1) * p; B.kasten(W, s, s + p * 0.62, m, y1, o0, o1, col); B.kasten(W, s + p * 0.16, s + p * 0.5, y0, m, o0, o1, col); } };
  /** Laibung eines Lochs (Umriss gegen den Uhrzeiger, von außen gesehen) von o nach hinten bis h */
  B.laibung = (W, umriss, o, h, col, boden = col) => umriss.forEach((a, i) => {
    const b = umriss[(i + 1) % umriss.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) return;
    const m = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], n = [W.t[0] * m[0], m[1], W.t[2] * m[0]]; K.quad(W.E(...a, o), W.E(...b, o), W.E(...b, h), W.E(...a, h), n, m[1] > 0.7 ? boden : m[1] < -0.7 ? dunkler(col, 0.75) : col);
  });
  /** Streifen rund um ein Loch, b breit, v Meter vor der Wand; ohne: Kanten, die frei bleiben (0 = unten) */
  B.fasche = (W, umriss, b, o, v, col, ohne = []) => {
    const n = umriss.length, k = umriss.map((a, i) => { const e = umriss[(i + 1) % n], l = Math.hypot(e[0] - a[0], e[1] - a[1]); return [(e[1] - a[1]) / l, -(e[0] - a[0]) / l]; });
    const aussen = umriss.map((p, i) => { const f = k[(i + n - 1) % n], g = k[i], ff = ohne.includes((i + n - 1) % n), gg = ohne.includes(i); if (ff && !gg) return [p[0] + g[0] * b, p[1] + g[1] * b]; if (gg && !ff) return [p[0] + f[0] * b, p[1] + f[1] * b]; const m = [f[0] + g[0], f[1] + g[1]], c = 2 / Math.max(0.35, m[0] * m[0] + m[1] * m[1]); return [p[0] + m[0] * b * c, p[1] + m[1] * b * c]; });
    umriss.forEach((a, i) => {
      if (ohne.includes(i)) return; const j = (i + 1) % n, e = umriss[j], A = aussen[i], Z = aussen[j], g = k[i], N = [W.t[0] * g[0], g[1], W.t[2] * g[0]];
      K.quad(W.E(...a, o + v), W.E(...e, o + v), W.E(...Z, o + v), W.E(...A, o + v), W.n, col); K.quad(W.E(...A, o + v), W.E(...Z, o + v), W.E(...Z, o), W.E(...A, o), N, dunkler(col, 0.92)); K.quad(W.E(...a, o + v), W.E(...e, o + v), W.E(...e, o), W.E(...a, o), neg(N), dunkler(col, 0.8));
    });
  };
  /**
   * Öffnung in der Wand W: { q: [s0, s1, y0, y1], bild, tief, bogen (Stich), col (Laibung), bank: { col, vor, dick, ueber }, fasche: { b, v, col, ohne } }
   */
  const form = (x) => (x.bogen ? stichbogen(...x.q, x.bogen) : eck(...x.q));
  B.oeffnung = (W, x, o, col) => {
    const { q: [s0, s1, y0, y1], tief = 0.12 } = x, U = form(x), h = o - tief, c = x.col || col;
    if (tief > 0) B.laibung(W, U, o, h, c, x.boden || c);
    if (x.bild) B.flaeche('bild', W, U, { o: h, uv: (s, y) => bogen.uv(x.bild, Math.min(1, Math.max(0, (s - s0) / (s1 - s0))), Math.min(1, Math.max(0, 1 - (y - y0) / (y1 - y0)))) });
    if (x.bank) { const { col: bc = c, vor = 0.06, dick = 0.05, ueber = 0.05 } = x.bank; B.kasten(W, s0 - ueber, s1 + ueber, y0 - dick, y0, h, o + vor, bc); }
    if (x.fasche) { const { b = 0.12, v = 0.03, col: fc = c, ohne = [] } = x.fasche; B.fasche(W, U, b, o, v, fc, ohne); }
  };
  /** Wand mit Öffnungen; umriss: [s0, s1, y0, y1] oder Vieleck [[s, y], …] */
  B.mauer = (stoff, W, umriss, col, oeffnungen = [], { o = 0, fest = true, uv = null } = {}) => {
    B.flaeche(stoff, W, typeof umriss[0] === 'number' ? eck(...umriss) : umriss, { loch: oeffnungen.filter((x) => (x.tief ?? 0.12) > 0).map(form), o, col, fest, uv });
    for (const x of oeffnungen) B.oeffnung(W, x, o, col);
  };
  /** Balken auf der Wand: [s0, s1, y0, y1] oder schräg { von: [s, y], bis: [s, y], b } */
  B.fachwerk = (W, teile, col, o = 0.022, o0 = 0) => { for (const q of teile) if (Array.isArray(q)) B.kasten(W, q[0], q[1], q[2], q[3], o0, o, col); else { const a = W.E(...q.von, (o + o0) / 2), b = W.E(...q.bis, (o + o0) / 2); K.balken(a, b, q.b, o - o0, col, kreuz(W.n, eins(minus(b, a)))); } };
  /** Satteldach über der Wand W: vorn, first, hinten = [Abstand vor W, Höhe]; ort = Farbe der Bretter am Ortgang links und rechts */
  B.satteldach = (W, { s0, s1, vorn, first, hinten, stoff = 'pfanne', col, unten = null, ort = null, brett = 0.2, rinnen = null }) => {
    const P = (s, [o, y], d = 0) => W.E(s, y + d, o);
    for (const r of [vorn, hinten]) { B.schraege(stoff, [P(s0, r), P(s1, r), P(s1, first), P(s0, first)], col, { unten }); const d = r === vorn ? 0.06 : -0.06; if (rinnen) B.rinne(W.E(s0, r[1] + 0.01, r[0] + d), W.E(s1, r[1] + 0.01, r[0] + d), 0.07, rinnen); }
    K.stange(P(s0, first, 0.015), P(s1, first, 0.015), 0.085, dunkler(col, 0.85), { n: 7 });
    if (ort) for (const [s, n, c] of [[s0, neg(W.t), ort[0]], [s1, W.t, ort[1]]]) if (c) for (const r of [vorn, hinten]) { const l = Math.hypot(first[0] - r[0], first[1] - r[1]), v = [-(first[1] - r[1]) / l * Math.sign(first[0] - r[0]) , Math.abs(first[0] - r[0]) / l], Q = (p, h) => W.E(s, p[1] + v[1] * h, p[0] - Math.abs(v[0]) * h * Math.sign(first[0] - r[0])).map((w, i) => w + n[i] * 0.025); K.quad(Q(r, -brett), Q(first, -brett), Q(first, 0.05), Q(r, 0.05), n, c); K.quad(Q(r, -brett), Q(first, -brett), Q(first, 0.05), Q(r, 0.05), neg(n), dunkler(c, 0.7)); }
  };
  /** Dachflächenfenster: Ecken auf der Dachfläche, unten links, unten rechts, oben rechts, oben links */
  B.dachfenster = (P, col = farbe('#4a4f54'), glas = farbe('#3b454d'), h = 0.1) => {
    let n = eins(kreuz(minus(P[1], P[0]), minus(P[3], P[0]))); if (n[1] < 0) n = neg(n); const Q = (p, d) => p.map((w, i) => w + n[i] * d);
    K.quad(...P.map((p) => Q(p, h * 0.8)), n, glas); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], d = eins(minus(b, a)); K.balken(Q(a, h / 2), Q(b, h / 2), 0.08, h + 0.02, col, kreuz(n, d)); }
  };
  /** Kamin: Mitte, Richtung t = [x, z], b entlang t, d quer dazu */
  B.kamin = (x, z, [tx, tz], b, d, y0, y1, { stoff = 'klinker', col = farbe('#8a4a3c'), kappe = farbe('#9a9a96'), dick = 0.07 } = {}) => {
    const q = (i, j) => [x + tx * i * b / 2 - tz * j * d / 2, z + tz * i * b / 2 + tx * j * d / 2], R = [q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)];
    R.forEach((p, i) => { const W = wand(p, R[(i + 1) % 4]); B.mauer(stoff, W, [0, W.l, y0, y1], col, [], { fest: false }); }); K.box(x, y1, z, b + 0.09, dick, d + 0.09, tx, tz, kappe); K._ring(R, y0, y1 + dick, 1.5);
  };
  /** Mast mit Antennen: arme [{ y, l, n, b, dx, dz, v }] = Höhe, Länge, Zahl und Breite der Querstäbe, Richtung, Versatz */
  B.antenne = (x, y0, z, y1, arme, col = farbe('#8f9598')) => {
    K.stange([x, y0, z], [x, y1, z], 0.022, col, { n: 6 });
    for (const { y, l, n, b, dx, dz, v = 0 } of arme) { const P = (s, q) => [x + dx * s - dz * q, y, z + dz * s + dx * q]; K.stange(P(-l / 2 + v, 0), P(l / 2 + v, 0), 0.011, col, { n: 4 }); for (let i = 0; i < n; i++) { const s = -l / 2 + v + l * i / (n - 1), w = b * (1 - 0.25 * i / n) / 2; K.stange(P(s, -w), P(s, w), 0.006, col, { n: 3, enden: false }); } }
  };
  /** Satellitenschüssel, schaut nach (dx, dz) und etwas nach oben */
  B.schuessel = (x, y, z, rad, dx, dz, col = farbe('#b9bdbf')) => { const l = Math.hypot(dx, dz), d = eins([dx / l, 0.45, dz / l]), P = (s) => [x + d[0] * s, y + d[1] * s, z + d[2] * s]; K.stange(P(0), P(rad * 0.24), rad * 0.3, col, { n: 14, r1: rad }); K.stange([x, y - rad, z], P(rad * 0.95), 0.012, dunkler(col, 0.7), { n: 4 }); K.stange(P(rad * 0.88), P(rad * 1.05), 0.04, dunkler(col, 0.6), { n: 6 }); };
  /** Halbrunde Dachrinne von a nach b (Punkte auf der Mitte der Oberkante) */
  B.rinne = (a, b, rad = 0.075, col = farbe('#8b9496')) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), q = [-(b[2] - a[2]) / l, 0, (b[0] - a[0]) / l], n = 6, Q = (m, w) => [m[0] + q[0] * Math.cos(w) * rad, m[1] - Math.sin(w) * rad, m[2] + q[2] * Math.cos(w) * rad], R = (w) => [q[0] * Math.cos(w), -Math.sin(w), q[2] * Math.cos(w)];
    for (let i = 0; i < n; i++) { const w0 = i / n * Math.PI, w1 = (i + 1) / n * Math.PI; K.rund(Q(a, w0), Q(b, w0), Q(b, w1), R(w0), R(w0), R(w1), col); K.rund(Q(a, w0), Q(b, w1), Q(a, w1), R(w0), R(w1), R(w1), col); }
    const u = (m) => [m[0], m[1] - 0.012, m[2]]; K.quad(u(Q(a, 0)), u(Q(b, 0)), u(Q(b, Math.PI)), u(Q(a, Math.PI)), AUF, dunkler(col, 0.55));
    for (const [m, s] of [[a, -1], [b, 1]]) for (let i = 1; i < n; i++) K.tri(Q(m, 0), Q(m, i / n * Math.PI), Q(m, (i + 1) / n * Math.PI), [s * (b[0] - a[0]) / l, 0, s * (b[2] - a[2]) / l], col);
  };
  /** Rohr durch mehrere Punkte ohne Lücken an den Knicken: quer = Richtung quer zur Ebene, in der es sich biegt */
  B.rohr = (punkte, rad, col, quer, n = 8) => {
    const d = punkte.slice(1).map((p, i) => eins(minus(p, punkte[i])));
    const ringe = punkte.map((p, i) => {
      const a = d[Math.max(0, i - 1)], b = d[Math.min(i, d.length - 1)], t = eins(a.map((v, j) => v + b[j])), k = 1 / Math.max(0.5, punkt(a, t)), h = kreuz(t, quer);
      return Array.from({ length: n }, (_, m) => { const c = Math.cos(m / n * Math.PI * 2), s = Math.sin(m / n * Math.PI * 2); return [p.map((v, j) => v + rad * (quer[j] * c + h[j] * s * k)), quer.map((v, j) => v * c + h[j] * s)]; });
    });
    for (let i = 0; i + 1 < ringe.length; i++) for (let m = 0; m < n; m++) { const [A, a] = ringe[i][m], [Q, b] = ringe[i][(m + 1) % n], [C, c] = ringe[i + 1][(m + 1) % n], [E, e] = ringe[i + 1][m]; K.rund(A, Q, C, a, b, c, col); K.rund(A, C, E, a, c, e, col); }
  };
  /** Fallrohr an der Wand W bei s: Rinne (y0, o0) → Schwanenhals → an der Wand herunter bis y1, mit Schellen */
  B.fallrohr = (W, s, y0, o0, y1, { col = farbe('#d9d8d3'), rad = 0.05, hals = 0.75, ab = 0.09, dann = null } = {}) => {
    const p = [W.E(s, y0, o0), W.E(s, y0 - 0.14, o0), W.E(s, y0 - hals, ab), W.E(s, y0 - hals - 0.12, ab), W.E(s, dann ? dann.y : y1, ab)]; B.rohr(p, rad, col, W.t);
    if (dann) B.rohr([W.E(s, dann.y + 0.02, ab), W.E(s, y1, ab)], rad * 1.18, dann.col, W.t); for (let y = y0 - hals - 0.5; y > y1 + 0.3; y -= 2) B.kasten(W, s - rad * 1.25, s + rad * 1.25, y - 0.02, y + 0.02, 0, ab + rad * 1.2, dunkler(col, 0.9));
  };
  /** Gitterzaun von a nach b (x, z), Unterkante y (oder y(x, z)), h hoch */
  B.zaun = (a, b, y, h, col, { abstand = 2.5, pfosten = 0.06, ueber = 0.05, deckung = 0.2 } = {}) => {
    const W = B.wand(a, b), n = Math.max(1, Math.round(W.l / abstand)), hoch = (s) => (typeof y === 'function' ? y(...W.E(s, 0).filter((_, i) => i !== 1)) : y);
    for (let i = 0; i <= n; i++) {
      const s = W.l * i / n, q = hoch(s); K.balken(W.E(s, q - 0.05), W.E(s, q + h + ueber), pfosten, pfosten * 0.8, col, W.t); if (i === n) break;
      const e = W.l * (i + 1) / n, g = hoch(e); S.netz.quad(W.E(s, q + 0.03), W.E(e, g + 0.03), W.E(e, g + h), W.E(s, q + h), W.n, col, [s / 0.2, 0], [e / 0.2, 0], [e / 0.2, h / 0.2], [s / 0.2, h / 0.2]);
      K.hindLinie(W.E(s, 0), W.E(e, 0), 0.1, Math.min(q, g) - 0.1, Math.max(q, g) + h, deckung);
    }
  };
  /** Geländer aus Rohr entlang der Punkte [x, y, z] (y = Fuß), h hoch, Stäbe alle `stab` Meter (0 = keine) */
  B.gelaender = (punkte, h, col, { rad = 0.021, stab = 0.12, fuss = 0.08, riegel = [], pfosten = 1.6, hart: h2 = true } = {}) => {
    for (let i = 0; i + 1 < punkte.length; i++) {
      const a = punkte[i], b = punkte[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 0.01, P = (t, y) => a.map((v, j) => v + (b[j] - v) * t + (j === 1 ? y : 0)), n = Math.max(1, Math.round(l / pfosten));
      K.stange(P(0, h), P(1, h), rad, col, { n: 7 }); for (const y of [...(stab ? [fuss] : []), ...riegel]) K.stange(P(0, y), P(1, y), rad * 0.75, col, { n: 6 });
      for (let k = 0; k <= n; k++) K.stange(P(k / n, -0.05), P(k / n, h), rad, col, { n: 7 }); if (stab) for (let s = stab; s < l - stab * 0.4; s += stab) K.stange(P(s / l, fuss), P(s / l, h), rad * 0.42, col, { n: 4, enden: false });
      if (h2) K.hindLinie(a, b, 0.08, Math.min(a[1], b[1]) - 0.2, Math.max(a[1], b[1]) + h, 0.3);
    }
  };
  Object.assign(B, blattwerk(K, S.laub, r));
  B.boden = (stoff, rand, { lift = 0.03, col = EINS, dreh = 0, H = Hb } = {}) => bodenFlaeche(S[stoff], rand, H, { lift, kachel: masse(stoff)[0], col, dreh });
  /** Gehweg und Vorplatz vor einem Haus: überall dasselbe Pflaster wie auf den Bürgersteigen, dreh = Richtung der Straße. bucht = Kleinpflaster wie in den Parkbuchten */
  B.gehweg = (rand, { lift = 0.004, dreh = 0.05, H = Hb, bucht = false } = {}) => B.boden(bucht ? 'bucht' : 'geh', rand, { lift, H, dreh, col: farbe(bucht ? BUCHT : GEHWEG) });
  /** Weißer Strich auf dem Boden von a nach b, d breit */
  B.strich = (a, b, d = 0.12, { lift = 0.045, col = farbe('#e9e8e2'), H = Hb } = {}) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [-(b[1] - a[1]) / l * d / 2, (b[0] - a[0]) / l * d / 2]; bodenFlaeche(S.strich, [[a[0] + q[0], a[1] + q[1]], [b[0] + q[0], b[1] + q[1]], [b[0] - q[0], b[1] - q[1]], [a[0] - q[0], a[1] - q[1]]], H, { lift, col }); };
  /** Treppe: Stufen als Vielecke (x, z) mit Oberkante, jede bis `unten` heruntergezogen */
  B.stufe = (p, y, unten, col, { stoff = 'K', oben = col } = {}) => {
    B.platte(stoff, p, y, AUF, oben, true); const f = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0 ? -1 : 1;
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-3) return; const n = [(b[1] - a[1]) / l * f, 0, -(b[0] - a[0]) / l * f]; K.quad([a[0], unten, a[1]], [b[0], unten, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], n, col); });
  };

  /** Alles zusammensetzen → { group, obstacles, treffer } */
  B.fertig = (name) => {
    // Unterseiten wie eine Wand im Schatten beleuchten, das Licht von unten ist sonst dunkelgrün
    for (const t of [K, ...['putz', 'schiefer', 'klinker', 'anstrich', 'bruchstein', 'beton', 'bretter', 'pfanne', 'biber'].map((n) => S[n])]) for (let i = 0; i < t.n.length; i += 3) if (t.n[i + 1] < -0.55) { t.n[i] = 0; t.n[i + 1] = -0.196; t.n[i + 2] = 0.981; }
    // Die Sonne steht im Nordosten: Süd- und Westseiten bekommen etwas Licht vom hellen Boden dazu
    const heller = (t, kraft) => { for (let i = 0; i < t.c.length; i += 3) { const f = 1 + kraft * Math.max(0, (t.n[i + 2] - t.n[i]) * 0.707); t.c[i] *= f; t.c[i + 1] *= f; t.c[i + 2] *= f; } };
    const stuecke = [];
    const dazu = (teil, n, kraft) => {
      if (kraft) heller(teil, kraft); if (!teil.p.length) return;
      for (const q of zerlegen(teil)) stuecke.push([n, knappeDaten(q.p, q.n, q.uv, q.c)]);
      teil.p = []; teil.n = []; teil.uv = []; teil.c = [];
    };
    for (const [n, [, , , kraft]] of Object.entries(STOFFE)) if (S[n].p.length) dazu(S[n], n, kraft);
    dazu(K, 'teile', 1); dazu(S.bild, 'bilder', 1); dazu(S.laub, 'laub', 0); dazu(S.glas, 'glas', 0);
    const bild = stuecke.some(([n]) => n === 'bilder') ? bogen.textur() : null;
    return { ...zusammensetzen(name, stuecke, bild), obstacles: K.obstacles, treffer, stuecke, bild };
  };
  return B;
}

/** Gerechnete (oder gespeicherte) Stücke zeichnen: [[Stoff, knappeDaten], …], bild = Textur des Bilderbogens → { group } */
export function zusammensetzen(name, stuecke, bild) {
  const gruppe = new THREE.Group(), stoffe = new Map(), bilder = bild ? [bild] : []; gruppe.name = name;
  const ART = { boden: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, strich: { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, netz: { transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide } };
  const stoff = (n) => {
    const mal = n === 'bilder' ? bild : n === 'laub' ? laubBild() : STOFFE[n]?.[2]?.(); if (mal && mal !== bild) bilder.push(mal);
    const mehr = n === 'bilder' ? { alphaTest: 0.35 } : n === 'laub' ? { alphaTest: 0.5, side: THREE.DoubleSide } : n === 'glas' ? { transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide } : ART[STOFFE[n]?.[4]] || {};
    return new THREE.MeshLambertMaterial({ ...(mal ? { map: mal } : {}), vertexColors: true, ...mehr });
  };
  for (const [n, d] of stuecke) {
    if (!stoffe.has(n)) stoffe.set(n, stoff(n));
    const mesh = new THREE.Mesh(ausDaten(d), stoffe.get(n)); mesh.name = name + '_' + n; mesh.castShadow = n !== 'glas' && !STOFFE[n]?.[4]; mesh.receiveShadow = true; gruppe.add(mesh);
  }
  gruppe.userData.dispose = () => { for (const m of gruppe.children) m.geometry.dispose(); for (const m of stoffe.values()) m.dispose(); for (const t of bilder) t.dispose(); };
  return { group: gruppe };
}

/** Hindernisse für ein Walmdach: Rechteck (Ecken der Traufe) in Stufen bis zum First; f0, f1 = Anteile, die am First noch übrig sind (in x und z) */
export const dachStufen = (x0, x1, z0, z1, traufe, first, [fx0, fx1, fz0, fz1], n = 4) => Array.from({ length: n }, (_, i) => { const t = (i + 0.55) / n, m = (a, b) => a + (b - a) * t; const a = m(x0, fx0), b = m(x1, fx1), c = m(z0, fz0), d = m(z1, fz1); return [traufe + (first - traufe) * (i + 1) / n, a, c, b, c, b, d, a, d]; });
