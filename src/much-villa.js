/**
 * Der Hang vor der Villa Hauptstraße 35 gegenüber vom Hazal, nach Svens Bild (23.12.2026): Garage in der Bruchsteinmauer, daneben das
 * Podest mit der Rampe, ihr Geländer auf der vorderen Mauer, die hintere Mauer mit Hecke und Ahorn, oben die Treppe in den Garten, und
 * der gemauerte Kasten in den Parkbuchten. Lagen aus dem Luftbild (10 cm), Höhen aus dem Bild und aus dem Geländemodell.
 *
 * Koordinaten: x = Osten, z = Süden (die Straße liegt bei z = −47), y = Höhe über Spiel-Null.
 *   villaGelaende(D)      Gelände unter Rampe und Treppe senken, hinter den Mauern auffüllen (einmal, vor der Höhenfunktion)
 *   villaUmbauen(haeuser, gauben) Garage im amtlichen Modell: nur die Vorderwand bleibt, der Rest entsteht hier; die Villa selbst
 *                         steht in much-villahaus.js
 *   villaHoehe(x, z)      Laufhöhe auf Podest, Rampe, Treppe, Garage und in den Beeten hinter den Mauern, sonst null
 *   buildVilla(Hb, H)     → { group, obstacles }
 */
import * as THREE from 'three';
import { Kleinteile, farbe, bodenFlaeche } from './much-kleinteile.js?v=1';
import { Teil } from './much-tankstelle.js?v=3';
import { VILLA, villaHaus, villaHausLeer } from './much-villahaus.js?v=1';

const KANTE = (x) => -50.91 + (x - 192) * 0.0407;                    // Hinterkante des Bürgersteigs (buergersteige.json)
const VORN = (x) => KANTE(x) - 0.02;                                 // Vorderseite der Mauer am Bürgersteig
const DICKE = 0.38, HINTEN = -52.4;                                  // ihre Dicke; Vorderseite der hinteren Mauer
const PODEST = -2.08, STUFE = PODEST + 0.18;                         // Platte am unteren Ende, eine Stufe vor der Rampe
const RX0 = 198.55, RX1 = 209.2, RY0 = -1.727, RY1 = -0.445;         // Rampe: von … bis, Höhe unten und oben
const rampe = (x) => RY0 + (RY1 - RY0) * Math.min(1, Math.max(0, (x - RX0) / (RX1 - RX0)));
const TX0 = 209.2, TX1 = 211.0, STUFEN = 7, TRITT = 0.29, STEIGUNG = 0.17;      // Treppe in den Garten
const OBEN = -0.06, ERDOBEN = -0.1, DACHOBEN = 0.66;                  // Oberkante der hinteren Mauer, Erde dahinter, Garagendach
const GARAGE = 'DENW46AL1000UqcI', ANBAU = 'DENW46AL1000Uqda';

export function villaHoehe(x, z) {
  if (x < 191.76 || x > 214.24 || z > -50.1 || z < -55.2) return null;
  if (x < 195.55) return z < -51.05 ? DACHOBEN : null;                                                       // auf der Garage
  if (z < -51 && z > -53.1 && x < Math.min(196.8, 195.44 + (-50.8 - z) * 0.85)) return ERDOBEN;              // Ecke zwischen Garage und Mauer
  const vorn = VORN(x);
  if (x > TX1 + 0.22) return z > -52 && z < vorn - DICKE ? RY1 + 0.08 + 0.38 * (vorn - DICKE - z) / (vorn - DICKE + 52.1) : null;      // Beet rechts von der Treppe
  if (z < HINTEN) {
    if (x >= TX0) return x <= TX1 && z >= HINTEN - STUFEN * TRITT ? RY1 + STEIGUNG * Math.min(STUFEN, (HINTEN - z) / TRITT + 0.5) : null;
    return z > HINTEN - 0.4 ? OBEN + 0.01 : z > -53.1 ? ERDOBEN : null;                                       // auf und hinter der hinteren Mauer
  }
  if (x > TX1 || z > vorn) return null;
  if (x >= RX0) return rampe(x);
  if (x >= 198.2) return STUFE;
  return z <= -51.6 + (x - 196.1) * 0.415 && x >= 196.1 + (-51.6 - z) * 0.875 ? PODEST : null;
}

export function villaGelaende(D) {
  const { x0, z0, nx, scale, hmin } = D.meta.terrain, q = D.q, k = (x, z) => (z - z0) * nx + x - x0;
  const setz = (x, z, h) => { q[k(x, z)] = Math.round((h - hmin) / scale); }, da = (x, z) => hmin + scale * q[k(x, z)];
  const auf = (x, z, h) => { if (da(x, z) < h) setz(x, z, h); };
  // Zwischen den Punkten läuft das Gelände gerade: unter der Rampe liegt es so tief, dass es auch vor der hinteren Mauer nicht herauskommt
  const unter = (y, hinten) => (y - 0.07 - 0.4 * hinten) / 0.6;
  for (let x = 196; x <= 214; x++) setz(x, -51, Math.min(da(x, -51), da(x, -50)) - 0.02);
  for (let x = 196; x <= 208; x++) {
    setz(x, -52, unter(x < 199 ? PODEST : rampe(x), -0.12)); setz(x, -53, -0.12);
    auf(x, -54, 0.38); auf(x, -55, 0.62);
  }
  for (let x = 209; x <= 211; x++) { setz(x, -52, unter(RY1, -0.2)); setz(x, -53, -0.2); setz(x, -54, 0.5); setz(x, -55, 0.84); auf(x, -56, 0.88); }
  for (let x = 212; x <= 214; x++) { setz(x, -52, 0); setz(x, -53, 0.25); auf(x, -54, 0.5); }
  for (const [x, z, h] of [[192, -53, 0.2], [192, -54, 0.35], [192, -55, 0.6], [192, -56, 0.85], [192, -57, 1], [192, -58, 1.1], [193, -54, 0.35], [193, -55, 0.6], [193, -56, 0.85], [193, -57, 1]]) auf(x, z, h);
  for (let z = -76; z <= -70; z++) { const a = da(206, z), b = da(210, z); for (const x of [207, 208, 209]) auf(x, z, a + (b - a) * (x - 206) / 4); }      // Loch an der Nordostecke der Villa
}

export function villaUmbauen(haeuser, gauben) {
  villaHausLeer(haeuser.find((h) => h.id === VILLA), gauben);
  const kamine = gauben?.kamine?.[ANBAU];
  if (kamine) gauben.kamine[ANBAU] = kamine.filter((k) => k[1] < -75);          // der zweite ist in Wirklichkeit eine Gaube der Villa
  const b = haeuser.find((h) => h.id === GARAGE);
  if (!b) return;
  b.w = b.w.filter((p) => p.every((v, i) => i % 3 !== 2 || v > -51.6));
  b.r = []; b.y1 = DACHOBEN - 0.06;
}

// ---------- Bilder ----------
const zufall = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const leinwand = (b, h) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return [c, c.getContext('2d')]; };
const textur = (c, wdh = true) => {
  const t = new THREE.CanvasTexture(c);
  if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
};
const STEINE = [[186, 160, 118], [176, 150, 116], [168, 150, 126], [184, 155, 116], [160, 143, 122], [198, 180, 148], [170, 136, 108], [150, 138, 122], [182, 166, 138], [164, 138, 106], [142, 129, 116], [180, 148, 112]];
const KASTEN = [[156, 142, 122], [146, 134, 119], [136, 126, 114], [162, 147, 122], [142, 129, 117], [150, 136, 117]];
const FUGE = '#85786a';
/** Schichten aus Bruchsteinen in ein Rechteck malen (Bildpunkte), rundherum passend. hoch, lang = von … bis in Bildpunkten. */
function steine(g, x0, y0, b, h, r, hoch, lang, { fuge = 3, farben = STEINE, reihen = null, tiefe = FUGE } = {}) {
  g.save(); g.beginPath(); g.rect(x0, y0, b, h); g.clip();
  g.fillStyle = tiefe; g.fillRect(x0, y0, b, h);
  const n = Math.max(1, Math.round(h / ((hoch[0] + hoch[1]) / 2))), hs = reihen ?? Array.from({ length: n }, () => hoch[0] + r() * (hoch[1] - hoch[0])), s = h / hs.reduce((a, c) => a + c, 0);
  const TON = ['rgba(60,44,26,', 'rgba(232,216,182,', 'rgba(150,96,52,', 'rgba(70,64,58,', 'rgba(196,176,140,'];
  let y = y0;
  for (const roh of hs) {
    const sh = roh * s, start = r() * lang[0]; let x = 0;
    while (x < b - 1) {
      let w = lang[0] + r() ** 1.4 * (lang[1] - lang[0]); if (b - x - w < lang[0] * 0.7) w = b - x;
      const [cr, cg, cb] = farben[Math.floor(r() * farben.length)], d = 0.86 + r() * 0.24, f = fuge / 2, j = () => r() * fuge * 0.9;
      const e = [[f + j(), f + j()], [w * 0.5, f + j() * 0.7], [w - f - j(), f + j()], [w - f - j() * 0.6, sh * 0.5], [w - f - j(), sh - f - j()], [w * 0.45, sh - f - j() * 0.7], [f + j(), sh - f - j()], [f + j() * 0.6, sh * 0.5]];
      const flecken = Array.from({ length: 5 + Math.round(w * sh / 260) }, () => [r() * w, r() * sh, 2 + r() * w * 0.16, 1.5 + r() * sh * 0.2, TON[Math.floor(r() * 5)] + (0.07 + r() * 0.13).toFixed(3) + ')']);
      const lagen = Array.from({ length: 1 + Math.floor(r() * 3) }, () => [sh * (0.2 + r() * 0.6), 0.6 + r() * 1.2]);
      for (const vx of [x0 + x + start, x0 + x + start - b]) {
        if (vx > x0 + b || vx + w < x0) continue;
        g.save(); g.beginPath(); e.forEach(([a, c], i) => (i ? g.lineTo(vx + a, y + c) : g.moveTo(vx + a, y + c))); g.closePath(); g.clip();
        g.fillStyle = `rgb(${cr * d | 0},${cg * d | 0},${cb * d | 0})`; g.fillRect(vx, y, w, sh);
        for (const [a, c, u, v, ton] of flecken) { g.fillStyle = ton; g.beginPath(); g.ellipse(vx + a, y + c, u, v, 0, 0, 6.283); g.fill(); }
        for (const [c, u] of lagen) { g.fillStyle = 'rgba(56,42,26,0.16)'; g.fillRect(vx + 3, y + c, w - 6, u); }
        g.fillStyle = 'rgba(255,244,214,0.16)'; g.fillRect(vx + f + 2, y + f + 1, w - 2 * f - 5, Math.max(1.5, sh * 0.12));
        g.fillStyle = 'rgba(20,14,6,0.20)'; g.fillRect(vx + f + 1, y + sh - f - Math.max(2, sh * 0.16), w - 2 * f - 2, Math.max(2, sh * 0.16));
        g.restore();
      }
      x += w;
    }
    y += sh;
  }
  for (let k = 0; k < b * h / 900; k++) { g.fillStyle = `rgba(${206 + r() * 24 | 0},${194 + r() * 20 | 0},${168 + r() * 20 | 0},${(0.06 + r() * 0.12).toFixed(3)})`; g.beginPath(); g.ellipse(x0 + r() * b, y0 + r() * h, 2 + r() * 7, 1 + r() * 3, r() * 3, 0, 6.283); g.fill(); }      // Mörtelreste
  g.restore();
}
const MAUER = 2.4;                                                   // m je Wiederholung
function mauerBild() {
  const [c, g] = leinwand(512, 512), r = zufall(35);
  steine(g, 0, 0, 512, 512, r, [18, 41], [38, 124]);
  return textur(c);
}
/** Steinkasten: oben 4,4 × 1,1 m lange, sauber gesetzte Steine in abwechselnd flachen und hohen Schichten, unten ebenso groß die rauen Deckplatten */
function kastenBild() {
  const [c, g] = leinwand(1024, 512), r = zufall(8);
  g.fillStyle = '#9a9186'; g.fillRect(0, 256, 1024, 256);
  for (let k = 0; k < 2600; k++) { g.fillStyle = ['rgba(60,50,40,', 'rgba(226,216,200,', 'rgba(120,96,78,', 'rgba(96,104,84,'][Math.floor(r() * 4)] + (0.05 + r() * 0.15).toFixed(3) + ')'; g.beginPath(); g.ellipse(r() * 1024, 262 + r() * 244, 2 + r() * r() * 26, 1.5 + r() * r() * 9, r() * 3, 0, 6.283); g.fill(); }
  steine(g, 0, 0, 1024, 256, r, [20, 38], [66, 148], { farben: KASTEN, reihen: [21, 37, 23, 36, 24, 34, 23, 38, 24], tiefe: '#5b5349' });
  return textur(c);
}
/** Vorderseite der Garage: 4,15 × 2,9 m mit dem Sturz über dem Tor (darunter leer), im Bild unten das Tor 2,8 × 2,06 m. */
const TOR = { b: 4.15, h: 2.9, px: 240, tor: 2.06 };
function garagenBild() {
  const [c, g] = leinwand(1024, 1280), r = zufall(77), m = TOR.px, s0 = 0.72, s1 = 3.52, H = TOR.h * m;
  steine(g, 0, 0, s0 * m, H, r, [20, 30], [34, 92]);                                      // Pfeiler
  steine(g, s1 * m, 0, TOR.b * m - s1 * m, H, r, [20, 30], [34, 92]);
  const st = 0.03 * m, sh = 0.5 * m;                                                     // Sturz aus stehenden Steinen
  g.fillStyle = FUGE; g.fillRect((s0 - 0.22) * m, 0, (s1 - s0 + 0.44) * m, sh + st + 0.04 * m);
  for (let x = (s0 - 0.22) * m; x < (s1 + 0.22) * m - 4;) {
    const w = Math.min(14 + r() * 16, (s1 + 0.22) * m - x), [a, b, d] = STEINE[Math.floor(r() * STEINE.length)], h = 0.92 + r() * 0.4;
    g.fillStyle = `rgb(${Math.min(255, a * h) | 0},${Math.min(255, b * h) | 0},${Math.min(255, d * h) | 0})`; g.fillRect(x + 1.5, st + 2 + r() * 3, w - 3, sh - 5 - r() * 3);
    g.fillStyle = 'rgba(20,14,6,0.16)'; g.fillRect(x + w - 5, st + 4, 3, sh - 9);
    x += w;
  }
  g.fillStyle = '#d8d8d2'; g.font = '700 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('35', (s1 + 0.2) * m, 0.92 * m);     // Hausnummer
  g.fillStyle = '#e9ebe9'; g.fillRect((s1 + 0.26) * m, 1.22 * m, 0.33 * m, 0.33 * m);     // Schild
  g.fillStyle = 'rgba(70,80,90,0.55)'; for (const [y, w] of [[0.07, 0.15], [0.12, 0.2], [0.17, 0.12], [0.25, 0.2]]) g.fillRect((s1 + 0.425 - w / 2) * m, (1.22 + y) * m, w * m, 3);
  g.fillStyle = '#cfd3d2'; g.fillRect((s1 + 0.03) * m, 1.58 * m, 0.08 * m, 0.1 * m);      // Schlüsselschalter
  // Tor: weiße Sektionen mit feinen Sicken, unten zwei Lüftungsgitter und der dunkle Spalt
  const y0 = H + 8, tb = (s1 - s0) * m, th = TOR.tor * m;
  g.fillStyle = '#f0f2f1'; g.fillRect(0, y0, tb, th);
  for (let i = 1; i < 14; i++) {
    const y = y0 + th * i / 14, fuge = i % 3 === 0;
    g.fillStyle = fuge ? 'rgba(60,70,75,0.42)' : 'rgba(80,90,95,0.20)'; g.fillRect(0, y, tb, fuge ? 3 : 2); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(0, y + (fuge ? 3 : 2), tb, 2);
  }
  for (const x of [0.3, s1 - s0 - 0.78]) { g.fillStyle = '#c9cdcb'; g.fillRect(x * m, y0 + th - 0.27 * m, 0.48 * m, 0.09 * m); g.fillStyle = '#7d8483'; for (let i = 0; i < 16; i++) g.fillRect((x + 0.02 + i * 0.029) * m, y0 + th - 0.26 * m, 3, 0.07 * m); }
  g.fillStyle = '#1d1f20'; g.fillRect(0, y0 + th - 0.05 * m, tb, 0.05 * m);
  return textur(c, false);
}
/** Betonplatten 50 × 50 cm, vier je Meter. */
function plattenBild() {
  const [c, g] = leinwand(256, 256), r = zufall(11);
  g.fillStyle = '#8b8880'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * 128, y = (i >> 1) * 128, t = 214 + r() * 26;
    g.fillStyle = `rgb(${t | 0},${t - 3 | 0},${t - 10 | 0})`; g.fillRect(x + 2, y + 2, 124, 124);
    for (let k = 0; k < 90; k++) { g.fillStyle = r() < 0.5 ? 'rgba(60,56,48,0.10)' : 'rgba(255,255,255,0.12)'; g.fillRect(x + 2 + r() * 118, y + 2 + r() * 118, 2 + r() * 7, 2 + r() * 5); }
  }
  return textur(c);
}
/** Zweige mit Blättern in Grau, rundherum frei und unregelmäßig; die Farbe kommt aus den Eckenfarben. */
function laubBild() {
  const [c, g] = leinwand(256, 256), r = zufall(5), F = [[128, 128, 74], [70, 92, 46], [186, 84, 48], [84, 184, 50], [180, 176, 52], [128, 52, 36], [48, 140, 34], [212, 132, 32], [132, 214, 32]];
  const blatt = (x, y, w, l, b, t) => {
    const ex = Math.cos(w), ey = Math.sin(w), f = (a) => { g.beginPath(); g.moveTo(x - ex * l, y - ey * l); g.quadraticCurveTo(x - ey * b, y + ex * b, x + ex * l, y + ey * l); g.quadraticCurveTo(x + ey * b * a, y - ex * b * a, x - ex * l, y - ey * l); g.fill(); };
    g.fillStyle = `rgb(${t | 0},${t | 0},${t | 0})`; f(1); g.fillStyle = 'rgba(255,255,255,0.14)'; f(0);
  };
  for (let i = 0; i < 330; i++) {
    const [fx, fy, fr] = F[i < 70 ? 0 : Math.floor(r() * F.length)], w = r() * 6.283, d = Math.sqrt(r()) * fr;
    blatt(fx + Math.cos(w) * d, fy + Math.sin(w) * d, r() * 6.283, 10 + r() * 9, 7 + r() * 5, 122 + r() * 60 + (i / 330) * 73);
  }
  return textur(c, false);
}

// ---------- Bauen ----------
export function buildVilla(Hb, H) {
  const K = new Kleinteile(H), stein = new Teil(), kasten = new Teil(), tor = new Teil(), platte = new Teil(), laub = new Teil(), r = zufall(1935);
  /** Deckplatte wie K.balken, mit dem rauen Teil des Kastenbilds */
  kasten.rauh = (a, b, w, h, col) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), d = [(b[0] - a[0]) / l, 0, (b[2] - a[2]) / l], q = [-d[2], 0, d[0]], u0 = r() * 3, v0 = 0.02 + r() * 0.2, E = (s, i, j) => [a[0] + d[0] * s + q[0] * i * w / 2, a[1] + j * h / 2, a[2] + d[2] * s + q[2] * i * w / 2], U = (s, t) => [(u0 + s) / 4.4, v0 + t / 2.2];
    kasten.quad(E(0, 1, 1), E(l, 1, 1), E(l, -1, 1), E(0, -1, 1), [0, 1, 0], col, U(0, 0), U(l, 0), U(l, w), U(0, w));
    for (const i of [1, -1]) kasten.quad(E(0, i, -1), E(l, i, -1), E(l, i, 1), E(0, i, 1), q.map((k) => k * i), col, U(0, 0), U(l, 0), U(l, h), U(0, h));
    for (const [s, k] of [[0, -1], [l, 1]]) kasten.quad(E(s, -1, -1), E(s, 1, -1), E(s, 1, 1), E(s, -1, 1), d.map((m) => m * k), col, U(0, 0), U(w, 0), U(w, h), U(0, h));
    kasten.quad(E(0, -1, -1), E(l, -1, -1), E(l, 1, -1), E(0, 1, -1), [0, -1, 0], col, U(0, 0), U(l, 0), U(l, w), U(0, w));
  };
  const WEISS = farbe('#ffffff'), DECKEL = farbe('#7c7368'), ASPHALT = farbe('#77746e'), STAHL = farbe('#aab5bd'), BETON = farbe('#a89f8f'), ERDE = farbe('#5f4e38'), DACH = farbe('#8b8e8c');
  const gruppe = new THREE.Group(); gruppe.name = 'muchVilla';
  const strasse = (x) => Hb(x, KANTE(x) + 0.08);                      // Oberkante des Bürgersteigs an der Mauer

  // ---- Mauern: Fläche zwischen zwei Punkten, Steine liegen waagerecht ----
  const wand = (ax, az, bx, bz, ua, oa, ub, ob, col = WEISS, versatz = 0) => {          // u = unten, o = oben; Vorderseite rechts von a → b
    const l = Math.hypot(bx - ax, bz - az), n = [-(bz - az) / l, 0, (bx - ax) / l], s = versatz / MAUER, e = s + l / MAUER;
    stein.quad([ax, ua, az], [bx, ub, bz], [bx, ob, bz], [ax, oa, az], n, col, [s, ua / MAUER], [e, ub / MAUER], [e, ob / MAUER], [s, oa / MAUER]);
  };
  /** Abdeckplatten von a nach b, oben auf Höhe ya … yb: 7 cm dick, einzelne Platten mit dunklen Fugen */
  const abdeckung = (ax, az, bx, bz, ya, yb, breite, lang = 0.62) => {
    const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / lang)), P = (t) => [ax + (bx - ax) * t, ya + (yb - ya) * t - 0.035, az + (bz - az) * t];
    K.balken(P(0), P(1), breite - 0.03, 0.05, farbe('#4c463c'));
    for (let i = 0; i < n; i++) { const d = 0.86 + r() * 0.26, g = 0.012 / l; K.balken(P(i / n + g), P((i + 1) / n - g), breite + r() * 0.02, 0.066 + r() * 0.012, DECKEL.clone().multiplyScalar(d)); }
  };
  const hind = (ring, y0, y1, top = y1 - y0) => K._ring(ring, y0, y1, top);

  // ---- Garage: Pfeiler, Sturz und Platte vor der alten Vorderwand, Tor 18 cm zurück, Wände und Dach dahinter ----
  {
    const tx = 0.99862, tz = 0.05255, P = (s, y, d) => [191.6 + tx * s - tz * d, y, -51.3 + tz * s + tx * d], N = [-tz, 0, tx], s0 = -0.3, d1 = 0.3, d0 = 0.12;
    const u0 = -2.28, o1 = 0.62, bx = 1024, by = 1280, U = (s, y) => [(s - s0) * TOR.px / bx, 1 - (o1 - y) * TOR.px / by];
    const feld = (a, b, u, o) => tor.quad(P(a, u, d1), P(b, u, d1), P(b, o, d1), P(a, o, d1), N, WEISS, U(a, u), U(b, u), U(b, o), U(a, o));
    const l = s0 + 0.72, rr = s0 + 3.52, ende = s0 + TOR.b, th = 0.06;
    feld(s0, l, u0, o1); feld(rr, ende, u0, o1); feld(l, rr, th, o1);
    const V = (s, y) => [(s - l) * TOR.px / bx, 1 - (TOR.h * TOR.px + 8 + (th - y) * TOR.px) / by];
    tor.quad(P(l, th - TOR.tor, d0), P(rr, th - TOR.tor, d0), P(rr, th, d0), P(l, th, d0), N, WEISS, V(l, th - TOR.tor), V(rr, th - TOR.tor), V(rr, th), V(l, th));
    { const a = P(l, 0, 0.21), b = P(rr, 0, 0.21); K.balken([a[0], th - TOR.tor - 0.12, a[2]], [b[0], th - TOR.tor - 0.12, b[2]], 0.2, 0.24, BETON); }       // Schwelle
    for (const [s, v] of [[l, 1], [rr, -1]]) { const a = P(s, 0, d0), b = P(s, 0, d1); v > 0 ? wand(b[0], b[2], a[0], a[2], u0, th, u0, th) : wand(a[0], a[2], b[0], b[2], u0, th, u0, th); }
    K.quad(P(l, th, d0), P(rr, th, d0), P(rr, th, d1), P(l, th, d1), [0, -1, 0], farbe('#6d6252'));
    const A = P(s0 - 0.04, 0, 0.13), B = P(ende + 0.04, 0, 0.13);
    abdeckung(A[0], A[2], B[0], B[2], 0.74, 0.74, 0.46);
    K.quad([191.33, DACHOBEN, -51.1], [195.42, DACHOBEN, -50.9], [195.74, DACHOBEN, -55.4], [191.54, DACHOBEN, -55.4], [0, 1, 0], DACH);
    wand(195.7, -54.5, 195.42, -50.9, -1.5, DACHOBEN, -1.5, DACHOBEN);
    wand(191.75, -51.05, 191.75, -56.4, 0.4, 0.7, 0.4, 0.95); wand(191.32, -56.4, 191.32, -51.05, -2.2, 0.95, -2.3, 0.7);           // Mauer neben dem Lichtschacht zu Nr. 37
    abdeckung(191.53, -51.3, 191.53, -56.4, 0.74, 0.99, 0.46);
    hind([[191.3, -56.4], [191.76, -56.4], [191.76, -51], [191.3, -51]], -4, 0.95);
    wand(189.25, -51.32, 191.32, -51.2, -2.4, 0.12, -2.4, 0.12, WEISS, 0.7); wand(191.32, -51.55, 189.25, -51.67, -2.4, 0.12, -2.4, 0.12);  // kurze Mauer davor
    wand(189.25, -54.0, 189.25, -51.32, -2.4, 0.12, -2.4, 0.12); abdeckung(189.4, -54.0, 189.4, -51.7, 0.17, 0.17, 0.36);
    abdeckung(189.25, -51.49, 191.32, -51.37, 0.17, 0.17, 0.4);
    hind([[189.25, -51.67], [191.32, -51.55], [191.32, -51.2], [189.25, -51.32]], -4, 0.17);
    // Schild „Ausfahrt freihalten“ auf der kurzen Mauer
    K.stange([190.9, 0.1, -51.4], [190.9, 0.62, -51.4], 0.02, STAHL); K.balken([190.68, 0.52, -51.36], [191.12, 0.52, -51.34], 0.03, 0.3, farbe('#eceeed'));
  }

  // ---- Podest, Stufe, Rampe ----
  const vorneZ = (x) => VORN(x) - DICKE;
  {
    const F = [[196.12, -51.6], [198.15, -50.75], [198.25, -50.75], [198.25, HINTEN], [196.8, HINTEN]], uv = (p) => [p[0] * 0.92 + p[1] * 0.39, p[1] * 0.92 - p[0] * 0.39];
    const HELL = farbe('#b5ab99'), oben = (p, y) => [p[0], y, p[1]];
    for (let i = 1; i + 1 < F.length; i++) platte.tri(oben(F[0], PODEST), oben(F[i], PODEST), oben(F[i + 1], PODEST), [0, 1, 0], HELL, uv(F[0]), uv(F[i]), uv(F[i + 1]));
    K.balken([196.08, PODEST - 0.16, -51.62], [198.15, PODEST - 0.2, -50.77], 0.05, 0.32, BETON);                      // Kante zum Bürgersteig
    K.quad([198.25, STUFE, vorneZ(198.25)], [RX0, STUFE, vorneZ(RX0)], [RX0, STUFE, HINTEN], [198.25, STUFE, HINTEN], [0, 1, 0], BETON);
    K.quad([198.25, PODEST, vorneZ(198.25)], [198.25, STUFE, vorneZ(198.25)], [198.25, STUFE, HINTEN], [198.25, PODEST, HINTEN], [-1, 0, 0], farbe('#8c8372'));
    K.quad([RX0, STUFE, vorneZ(RX0)], [RX0, RY0, vorneZ(RX0)], [RX0, RY0, HINTEN], [RX0, STUFE, HINTEN], [-1, 0, 0], farbe('#8c8372'));
    const n = Math.hypot(RX1 - RX0, RY1 - RY0), N = [-(RY1 - RY0) / n, (RX1 - RX0) / n, 0];
    for (let x = RX0; x < RX1 - 0.01;) { const b = Math.min(RX1, x + 1.2); K.quad([x, rampe(x), vorneZ(x) + 0.05], [b, rampe(b), vorneZ(b) + 0.05], [b, rampe(b), HINTEN], [x, rampe(x), HINTEN], N, ASPHALT.clone().multiplyScalar(0.94 + r() * 0.1)); x = b; }
    K.quad([RX1, RY1, vorneZ(RX1) + 0.05], [TX1, RY1, vorneZ(TX1) + 0.05], [TX1, RY1, HINTEN], [RX1, RY1, HINTEN], [0, 1, 0], ASPHALT);
    // Platten zwischen Bürgersteig, Garage und Podest (im Luftbild nur ein verwaschener Rest)
    const y = (x) => strasse(x) + 0.004, G = farbe('#a7a5a0');
    const streifen = (x0, x1, z0, z1) => { const e = [[x0, KANTE(x0) + 0.03], [x1, KANTE(x1) + 0.03], [x1, z1], [x0, z0]]; const p = e.map((q) => [q[0], y(q[0]), q[1]]); platte.quad(...p, [0, 1, 0], G, ...e.map((q) => [q[0], q[1]])); };
    streifen(191.3, 193.4, -51.2, -51.1); streifen(193.4, 195.5, -51.1, -51.0); streifen(195.44, 196.12, -50.82, -51.64); streifen(196.12, 197.1, -51.64, -51.2); streifen(197.1, 198.15, -51.2, -50.76);
  }

  // ---- Vordere Mauer mit Abdeckplatten, darauf das Geländer ----
  const krone = (x) => (x < 209.2 ? rampe(x) + 0.13 : RY1 + 0.13), X0 = 198.15, X1 = 214.6;
  {
    const xs = [X0]; for (let x = 199.2; x < RX1; x += 1.05) xs.push(x); xs.push(RX1, 210.4, 211.6, 212.8, X1 - 0.6, X1);
    for (let i = 0; i + 1 < xs.length; i++) {
      const a = xs[i], b = xs[i + 1], ka = krone(a), kb = krone(b), u = Math.min(strasse(a), strasse(b)) - 0.25;
      wand(a, VORN(a), b, VORN(b), u, ka - 0.05, u, kb - 0.05, WEISS, a - X0);
      if (a >= 210.39) wand(b, vorneZ(b), a, vorneZ(a), -0.9, kb - 0.05, -0.9, ka - 0.05);
      const zaun = a < 210.3 ? 0.87 : 0;
      hind([[a, VORN(a)], [b, VORN(b)], [b, vorneZ(b)], [a, vorneZ(a)]], u - 1, Math.max(ka, kb) + zaun, Math.max(ka, kb) - u);
    }
    wand(X0, vorneZ(X0), X0, VORN(X0), -2.6, krone(X0) - 0.05, -2.6, krone(X0) - 0.05);
    wand(X1, VORN(X1), X1, -54.2, -3.4, krone(X1) - 0.05, -2.6, 0.3); wand(X1 - 0.36, -54.2, X1 - 0.36, VORN(X1), -0.9, 0.3, -0.9, krone(X1) - 0.05);
    hind([[X1 - 0.36, -54.2], [X1, -54.2], [X1, VORN(X1)], [X1 - 0.36, VORN(X1)]], -4, 0.3);
    const m = (x) => VORN(x) - DICKE / 2 + 0.015;
    abdeckung(X0 - 0.03, m(X0), RX1, m(RX1), krone(X0), krone(RX1), DICKE + 0.07);
    abdeckung(RX1, m(RX1), X1 + 0.03, m(X1), krone(RX1), krone(RX1), DICKE + 0.07);
    abdeckung(X1 - 0.18, VORN(X1) - 0.4, X1 - 0.18, -54.2, krone(X1), 0.36, 0.42);
    // Geländer: Pfosten alle 2,15 m, Hand- und Fußlauf, dazwischen lange Bügel wie auf dem Bild
    const zG = (x) => VORN(x) - 0.13, P = (x, h) => [x, krone(x) + h, zG(x)], G0 = 198.3, G1 = 210.45;
    const teile = [G0, 200.46, 202.6, 204.74, 206.88, 209.02, G1];
    for (const x of teile) K.stange(P(x, -0.03), P(x, 0.86), 0.017, STAHL, { n: 5 });
    for (let i = 0; i + 1 < teile.length; i++) {
      const [a, b] = [teile[i], teile[i + 1]], stuecke = a < RX1 && b > RX1 ? [[a, RX1], [RX1, b]] : [[a, b]];
      for (const [p, q] of stuecke) { K.balken(P(p, 0.87), P(q, 0.87), 0.042, 0.014, STAHL); K.balken(P(p, 0.1), P(q, 0.1), 0.026, 0.012, STAHL); }
      const n = Math.round((b - a) / 0.268), w = (b - a) / n;
      for (let k = 0; k < n; k++) {
        const x = a + w * (k + 0.5), f = [[-0.062, 0.865], [-0.056, 0.42], [-0.046, 0.2], [-0.022, 0.115], [0.022, 0.115], [0.046, 0.2], [0.056, 0.42], [0.062, 0.865]].map(([dx, h]) => P(x + dx, h));
        K.zug(f, 0.0065, STAHL, { n: 3 });
      }
    }
    K.zug([[-0.02, 0.87], [-0.11, 0.8], [-0.12, 0.66], [-0.05, 0.5], [-0.03, 0.34], [-0.03, 0]].map(([dx, h]) => P(G0 + dx, h)), 0.013, STAHL, { n: 4 });      // geschwungener Anfang
    // Drei weiße Schaukästen an der Mauer rechts von der Rampe (3D-Fotomodell)
    for (const x of [211.5, 212.55, 213.63]) {
      const z = VORN(x) + 0.05;
      K.balken([x - 0.46, -1.17, z], [x + 0.46, -1.17, z + 0.037], 0.11, 1.14, farbe('#5b5f63')); K.balken([x - 0.41, -1.17, z + 0.035], [x + 0.41, -1.17, z + 0.068], 0.06, 1.04, farbe('#eef0ef'));
    }
  }

  // ---- Hintere Mauer und die Ecke zur Garage ----
  wand(195.44, -50.8, 196.8, HINTEN, -2.4, OBEN - 0.05, -2.3, OBEN - 0.05, WEISS, 0.4);
  wand(196.8, HINTEN, TX0, HINTEN, -2.3, OBEN - 0.05, -0.8, OBEN - 0.05, WEISS, 2.3);
  wand(TX0, HINTEN, TX0, -52.85, -0.8, OBEN - 0.05, -0.5, OBEN - 0.05); wand(TX0, -52.85, 196.7, -52.85, -0.6, OBEN - 0.05, -0.6, OBEN - 0.05);
  abdeckung(195.34, -50.98, 196.68, -52.55, OBEN, OBEN, 0.42); abdeckung(196.62, HINTEN - 0.17, TX0 + 0.03, HINTEN - 0.17, OBEN, OBEN, 0.42);
  hind([[195.44, -50.8], [196.8, HINTEN], [196.5, HINTEN - 0.3], [195.1, -51.1]], -4, OBEN);
  for (let x = 196.8; x < TX0 - 0.1; x += 2.07) hind([[x, HINTEN], [Math.min(TX0, x + 2.07), HINTEN], [Math.min(TX0, x + 2.07), HINTEN - 0.4], [x, HINTEN - 0.4]], -4, OBEN);
  // Erde hinter den Mauern bis ans Gelände
  K.quad([195.3, -0.1, -51.2], [196.6, -0.1, -52.6], [196.6, -0.09, -53.1], [195.3, -0.05, -53.1], [0, 1, 0], ERDE);
  K.quad([196.6, -0.1, -52.6], [TX0, -0.1, -52.6], [TX0, -0.09, -53.1], [196.6, -0.09, -53.1], [0, 1, 0], ERDE);
  K.quad([TX1 + 0.2, RY1 + 0.08, vorneZ(212)], [X1 - 0.3, RY1 + 0.08, vorneZ(X1)], [X1 - 0.3, 0.05, -52.1], [TX1 + 0.2, 0.0, -52.1], [0, 1, 0], ERDE);

  // ---- Treppe mit Wange und Handlauf ----
  for (let i = 0; i < STUFEN; i++) {
    const y = RY1 + STEIGUNG * (i + 1), z = HINTEN - TRITT * i, h = 0.9 + r() * 0.16;
    K.box((TX0 + TX1) / 2, y - 0.075, z - TRITT / 2 + 0.012, TX1 - TX0, 0.075, TRITT + 0.024, 1, 0, farbe('#aba291').multiplyScalar(h));
    K.quad([TX0, y - STEIGUNG - 0.02, z - 0.012], [TX1, y - STEIGUNG - 0.02, z - 0.012], [TX1, y - 0.07, z - 0.012], [TX0, y - 0.07, z - 0.012], [0, 0, 1], farbe('#7d7260').multiplyScalar(h));
  }
  {
    const zE = HINTEN - STUFEN * TRITT, yE = RY1 + STUFEN * STEIGUNG, a = TX1, b = TX1 + 0.22;
    wand(a, zE, a, HINTEN, 0.2, yE + 0.05, -0.8, RY1 + 0.1); wand(a, HINTEN, a, vorneZ(a) + 0.02, -0.8, RY1 + 0.1, -0.8, RY1 + 0.1);
    abdeckung((a + b) / 2, vorneZ(a), (a + b) / 2, HINTEN, RY1 + 0.15, RY1 + 0.15, 0.26); abdeckung((a + b) / 2, HINTEN, (a + b) / 2, zE, RY1 + 0.15, yE + 0.1, 0.26);
    hind([[a, vorneZ(a)], [b, vorneZ(a)], [b, zE], [a, zE]], -3, 0.6);
    const x = a + 0.1;
    for (const h of [0.95, 0.6]) K.zug([[x, yE + h, zE - 0.25], [x, RY1 + 0.17 + h, HINTEN + 0.1], [x, RY1 + h - 0.02, vorneZ(a) + 0.35]], 0.021, STAHL, { n: 6 });
    for (const [z, y] of [[zE - 0.05, yE], [(zE + HINTEN) / 2, (yE + RY1) / 2 + 0.1], [HINTEN + 0.15, RY1 + 0.1]]) K.stange([x, y - 0.1, z], [x, y + 0.98, z], 0.019, STAHL);
  }

  // ---- Gartenweg und die hellen Kantsteine hinter der Hecke ----
  {
    const M = [[210.1, -54.42], [210.6, -58], [211.1, -62], [211.42, -65], [211.75, -68], [211.68, -71], [211.1, -74], [210.62, -77], [210.68, -80], [210.85, -82.6], [210.1, -84.2]];
    const B = [1.75, 1.66, 1.6, 1.5, 1.35, 1.2, 1.25, 1.25, 1.25, 1.1, 1.1], HELL = farbe('#d6cfc0'), li = [], re = [];
    M.forEach(([x, z], i) => { const a = M[Math.max(0, i - 1)], b = M[Math.min(M.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; li.push([x + nx * B[i] / 2, z + nz * B[i] / 2]); re.push([x - nx * B[i] / 2, z - nz * B[i] / 2]); });
    for (let i = 0; i + 1 < M.length; i++) bodenFlaeche(platte, [li[i], li[i + 1], re[i + 1], re[i]], H, { lift: 0.045, kachel: 1, col: HELL, dreh: -0.12 });
    bodenFlaeche(platte, [[208.9, -68.4], [211.2, -68.2], [211.2, -66.3], [208.9, -66.3]], H, { lift: 0.04, kachel: 1, col: HELL });          // zur Haustür
    for (const [a, b] of [[[196.2, -55.1], [209.3, -54.2]], [[211.25, -53.75], [214.3, -53.45]]]) bodenFlaeche(platte, [[a[0], a[1] + 0.13], [b[0], b[1] + 0.13], [b[0], b[1] - 0.13], [a[0], a[1] - 0.13]], H, { lift: 0.06, kachel: 1, col: HELL });
  }

  // ---- Gemauerter Kasten in den Parkbuchten: vorne und an den Seiten Mauer, zur Mauer hin offen ----
  {
    const tx = 0.9992, tz = 0.0405, P = (s, d) => [195.65 + tx * s - tz * d, -47.17 + tz * s + tx * d], b = 2.95, t = 1.32, w = 0.36, y0 = Math.min(Hb(195.7, -47.5), Hb(198.5, -47.4)), o = Math.max(Hb(195.7, -48), Hb(198.5, -48)) + 0.72;
    const F = (s0, d0, s1, d1) => {
      const A = P(s0, d0), B = P(s1, d1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = [-(B[1] - A[1]) / l, 0, (B[0] - A[0]) / l], u0 = (s0 + d0 * 1.7) / 4.4, u1 = u0 + l / 4.4, v = (y) => 1 - (o - y) / 2.2;
      kasten.quad([A[0], y0 - 0.2, A[1]], [B[0], y0 - 0.2, B[1]], [B[0], o - 0.05, B[1]], [A[0], o - 0.05, A[1]], n, WEISS, [u0, v(y0 - 0.2)], [u1, v(y0 - 0.2)], [u1, v(o - 0.05)], [u0, v(o - 0.05)]);
    };
    F(0, 0, b, 0); F(b, 0, b, -t); F(b, -t, b - w, -t); F(b - w, -t, b - w, -w); F(b - w, -w, w, -w); F(w, -w, w, -t); F(w, -t, 0, -t); F(0, -t, 0, 0);
    const D = (s0, d0, s1, d1, n) => { const A = P(s0, d0), B = P(s1, d1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), Q = (q, y) => [A[0] + (B[0] - A[0]) * q, y, A[1] + (B[1] - A[1]) * q]; K.balken(Q(0, o - 0.03), Q(1, o - 0.03), w + 0.04, 0.06, farbe('#4c463c')); for (let i = 0; i < n; i++) kasten.rauh(Q(i / n + 0.012 / l, o - 0.03), Q((i + 1) / n - 0.012 / l, o - 0.03), w + 0.12 + r() * 0.03, 0.085 + r() * 0.012, farbe('#cdc6bd').multiplyScalar(0.9 + r() * 0.2)); };
    D(-0.05, -w / 2, b + 0.05, -w / 2, 3); D(w / 2, -w - 0.06, w / 2, -t - 0.04, 1); D(b - w / 2, -w - 0.06, b - w / 2, -t - 0.04, 1);
    for (const [s0, s1, d0, d1] of [[0, b, 0, -w], [0, w, -w, -t], [b - w, b, -w, -t]]) hind([P(s0, d0), P(s1, d0), P(s1, d1), P(s0, d1)], y0 - 1, o, o - y0);
    // Einfassung aus Granit und Platten ringsum; das Pflaster der Parkbucht liegt 8,5 cm über dem Gelände
    const h = (p) => Hb(p[0], p[1]) + 0.125, E = [P(-0.4, 0.3), P(b + 0.4, 0.3), P(b + 0.4, -t - 0.55), P(-0.4, -t - 0.55)], GRANIT = farbe('#aaa8a2');
    for (let i = 0; i < 4; i++) {
      const p = E[i], q = E[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(l / 0.95);
      for (let k = 0; k < n; k++) { const S0 = k / n + 0.006 / l, S1 = (k + 1) / n - 0.006 / l, Q = (a) => { const m = [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a]; return [m[0], h(m) - 0.04, m[1]]; }; K.balken(Q(S0), Q(S1), 0.2, 0.1, GRANIT.clone().multiplyScalar(0.92 + r() * 0.14)); }
    }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const e = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, d]) => { const m = P(-0.4 + (b + 0.8) * a / 6, 0.3 - (t + 0.85) * d / 4); return [m[0], h(m), m[1]]; }); platte.quad(...e, [0, 1, 0], farbe('#93918c'), ...e.map((q) => [q[0], q[2]])); }
  }

  // ---- Hecken und Sträucher: Karten voller Blätter auf einer runden Hülle, innen ein dunkler Kern ----
  const karte = (p, n, g, ton) => {                                  // p Mitte, n Richtung nach außen, g Kantenlänge
    const q = [n[0] + (r() - 0.5) * 1.1, n[1] + (r() - 0.5) * 1.1, n[2] + (r() - 0.5) * 1.1], l = Math.hypot(...q) || 1, m = q.map((v) => v / l);
    let u = Math.abs(m[1]) > 0.9 ? [1, 0, 0] : [m[2], 0, -m[0]]; const lu = Math.hypot(...u); u = u.map((v) => v / lu);
    const v = [m[1] * u[2] - m[2] * u[1], m[2] * u[0] - m[0] * u[2], m[0] * u[1] - m[1] * u[0]], w = r() * 6.283, c = Math.cos(w) * g / 2, s = Math.sin(w) * g / 2;
    const E = (a, b) => [0, 1, 2].map((k) => p[k] + u[k] * a + v[k] * b), N = [n[0] * 0.7, n[1] * 0.7 + 0.6, n[2] * 0.7], ln = Math.hypot(...N);
    laub.quad(E(c - s, s + c), E(-c - s, -s + c), E(-c + s, -s - c), E(c + s, s - c), N.map((k) => k / ln), ton, [0, 0], [1, 0], [1, 1], [0, 1]);
  };
  const kugel = (x, y, z, rx, ry, rz, D) => {
    const R = 6, S = 8, Q = (i, j) => { const a = i / R * Math.PI, b = j / S * Math.PI * 2; return [x + Math.sin(a) * Math.cos(b) * rx, y + Math.cos(a) * ry, z + Math.sin(a) * Math.sin(b) * rz]; };
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) {
      const a = Q(i, j), b = Q(i, j + 1), c = Q(i + 1, j + 1), d = Q(i + 1, j), m = [(a[0] + c[0]) / 2 - x, (a[1] + c[1]) / 2 - y, (a[2] + c[2]) / 2 - z], l = Math.hypot(...m) || 1, N = m.map((v) => v / l);
      if (i) K.tri(a, b, d, N, D); if (i < R - 1) K.tri(b, c, d, N, D);
    }
  };
  /** Strauch um (x, y, z) mit den Halbmessern rx, ry, rz aus mehreren Ballen; dichte = Blattkarten je Quadratmeter Hülle */
  const strauch = (x, y, z, rx, ry, rz, hex, { g = 0.36, dichte = 13, unten = -0.6, kern = true, ballen = 6 } = {}) => {
    const C = farbe(hex), B = [[0, 0, 0, kern ? 0.8 : 1]];
    if (kern) for (let i = 0, w = r() * 6; i < ballen; i++, w += 6.283 / ballen + r() * 0.5) { const e = 0.4 + r() * 0.16; B.push([Math.cos(w) * rx * e, (r() * 0.95 - 0.4) * ry * 0.55, Math.sin(w) * rz * e, 0.5 + r() * 0.14]); }
    for (const [bx, by, bz, s] of B) {
      const a = rx * s, b = ry * s, c = rz * s, n = Math.round(dichte * 4 * Math.PI * (((a * b) ** 1.6 + (a * c) ** 1.6 + (b * c) ** 1.6) / 3) ** (1 / 1.6));
      for (let i = 0; i < n; i++) {
        const h = 1 - 2 * (i + 0.5) / n, w = i * 2.39996, q = Math.sqrt(1 - h * h), d = [Math.cos(w) * q, h, Math.sin(w) * q], k = 0.93 + r() * 0.15, p = [bx + d[0] * a * k, by + d[1] * b * k, bz + d[2] * c * k];
        if (p[1] < unten * ry || B.some((o) => o[3] !== s && ((p[0] - o[0]) / rx) ** 2 + ((p[1] - o[1]) / ry) ** 2 + ((p[2] - o[2]) / rz) ** 2 < (o[3] * 0.88) ** 2)) continue;
        const N = [d[0] / a, d[1] / b, d[2] / c], l = Math.hypot(...N), tief = Math.min(1, Math.hypot(p[0] / rx, p[1] / ry, p[2] / rz));      // Mulden zwischen den Ballen sind dunkler
        karte([x + p[0], y + p[1], z + p[2]], N.map((v) => v / l), g * (0.75 + r() * 0.55), C.clone().multiplyScalar((0.35 + 0.5 * tief + 0.3 * (p[1] / ry + 1) / 2) * (0.82 + r() * 0.36)));
      }
    }
    if (kern) kugel(x, y, z, rx * 0.74, ry * 0.74, rz * 0.74, C.clone().multiplyScalar(0.3));
  };
  /** Hecke mit eckigem Schnitt: a → b, Breite, Unterkante und Oberkante als Funktion von (Anteil, quer −1 … 1) */
  const hecke = (a, b, breite, unten, oben, hex, { g = 0.36, dichte = 13 } = {}) => {
    const C = farbe(hex), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], q = [-t[1], t[0]], P = (s, w, y) => [a[0] + t[0] * s + q[0] * w * breite / 2, y, a[1] + t[1] * s + q[1] * w * breite / 2];
    const farb = (f) => C.clone().multiplyScalar(f * (0.8 + r() * 0.4));
    const hmax = Math.max(oben(0, -1), oben(0, 1), oben(1, 0), oben(0.5, 1)) - unten(0.5);
    for (const w of [-1, 1]) for (let i = 0; i < l * hmax * dichte * 1.6; i++) { const s = r() * l, f = r(), u = unten(s / l), o = oben(s / l, w); karte(P(s, w * (0.94 + r() * 0.12), u + (o - u) * f), [q[0] * w, 0.15, q[1] * w], g * (0.75 + r() * 0.5), farb(0.62 + 0.36 * f)); }
    for (let i = 0; i < l * breite * dichte * 1.8; i++) { const s = r() * l, w = r() * 2 - 1; karte(P(s, w, oben(s / l, w) - 0.08 + r() * 0.14), [0, 1, 0], g * (0.8 + r() * 0.5), farb(1.03)); }
    for (const s of [0, l]) for (let i = 0; i < breite * hmax * dichte * 1.8; i++) { const w = r() * 2 - 1, f = r(), u = unten(s / l), o = oben(s / l, w); karte(P(s, w, u + (o - u) * f), [t[0] * (s ? 1 : -1), 0.15, t[1] * (s ? 1 : -1)], g, farb(0.66 + 0.3 * f)); }
    const D = C.clone().multiplyScalar(0.28), n = Math.max(1, Math.round(l / 1.5));
    for (let i = 0; i < n; i++) {
      const s0 = l * i / n + (i ? 0 : 0.1), s1 = l * (i + 1) / n - (i === n - 1 ? 0.1 : 0), E = (s, w, o) => P(s, w * 0.84, o ? oben(s / l, w) - 0.24 : unten(s / l));
      K.quad(E(s0, -1, 1), E(s1, -1, 1), E(s1, 1, 1), E(s0, 1, 1), [0, 1, 0], D.clone().multiplyScalar(0.5));
      for (const w of [-1, 1]) K.quad(E(s0, w, 0), E(s1, w, 0), E(s1, w, 1), E(s0, w, 1), [q[0] * w, 0, q[1] * w], D);
      if (!i) K.quad(E(s0, -1, 0), E(s0, 1, 0), E(s0, 1, 1), E(s0, -1, 1), [-t[0], 0, -t[1]], D);
      if (i === n - 1) K.quad(E(s1, -1, 0), E(s1, 1, 0), E(s1, 1, 1), E(s1, -1, 1), [t[0], 0, t[1]], D);
    }
    hind([P(0, -1, 0), P(l, -1, 0), P(l, 1, 0), P(0, 1, 0)].map((p) => [p[0], p[2]]), unten(0.5) - 1, Math.max(oben(0.5, -1), oben(0.5, 1)), 0.9);
  };
  hecke([200.6, -53.35], [209.05, -53.35], 1.45, () => -0.35, (t, w) => 0.86 - 0.24 * w + 0.12 * Math.sin(t * 9) + (t > 0.35 && t < 0.62 ? 0.14 : 0), '#74875a');       // auf der hinteren Mauer
  hecke([215.35, -53.6], [215.4, -62.6], 1.25, (t) => -2.0 + t * 1.9, (t) => 2.15 + 0.25 * t + 0.1 * Math.sin(t * 11), '#a6bb58', { g: 0.44, dichte: 8 });                // gelbgrün zum Nachbarn Nr. 33
  strauch(197.38, 0.72, -53.0, 1.15, 1.18, 1.0, '#b98c55', { g: 0.32, dichte: 15 });                // orangebrauner Schlitzahorn, hängt über die Mauerecke
  strauch(196.98, -0.95, -52.15, 0.46, 1.15, 0.42, '#a07845', { g: 0.3, dichte: 17, unten: -1, ballen: 3 });
  strauch(199.95, 0.95, -53.25, 1.4, 1.2, 1.0, '#b56a5e', { g: 0.32, dichte: 15, unten: -0.75 });              // roter Fächerahorn
  strauch(195.75, 1.0, -53.8, 1.45, 1.35, 1.1, '#7f9c62'); strauch(194.35, 1.2, -53.4, 0.95, 0.95, 0.85, '#8aa86c', { ballen: 4 });      // Schneeball neben der Garage
  for (const [x, y, z] of [[194.5, 2.05, -53.0], [195.0, 2.3, -53.3], [195.7, 2.25, -53.2], [195.35, 1.95, -52.75], [194.1, 1.75, -52.7]]) strauch(x, y, z, 0.17, 0.14, 0.17, '#fff1ea', { g: 0.17, dichte: 60, kern: false, unten: -1 });
  strauch(191.35, 2.7, -56.3, 1.65, 2.45, 1.5, '#6f9455', { g: 0.44, dichte: 9, ballen: 9, unten: -0.95 }); strauch(194.6, 1.75, -56.6, 1.2, 1.1, 1.05, '#6b9158');
  strauch(191.0, 2.6, -60.7, 0.95, 1.9, 3.3, '#7d9c70', { g: 0.5, dichte: 7, ballen: 8 }); strauch(193.4, 3.2, -62.0, 1.3, 1.75, 2.1, '#76a35e', { g: 0.5, dichte: 7 });       // hohe Büsche zu Nr. 37
  strauch(198.55, 2.95, -60.9, 1.02, 1.45, 0.95, '#668a52'); strauch(196.6, 3.0, -59.2, 1.1, 1.15, 1.05, '#86ad5e'); strauch(195.6, 2.9, -62.7, 0.95, 1.0, 0.9, '#775464');
  strauch(207.65, 1.2, -53.75, 1.2, 0.9, 0.8, '#9b7c5e', { g: 0.34 });                         // brauner Strauch in der Hecke
  strauch(212.0, 0.75, -51.75, 1.0, 1.25, 1.05, '#7a9a5c'); strauch(213.45, 0.95, -51.85, 1.1, 1.5, 1.15, '#6f9054'); strauch(214.95, 1.35, -52.7, 1.15, 1.7, 1.2, '#a1b95c', { g: 0.42, dichte: 9 });
  strauch(215.6, -0.95, -52.0, 0.95, 1.75, 1.25, '#94ab58', { g: 0.44, dichte: 9, unten: -1 }); strauch(215.9, -1.5, -53.9, 0.8, 1.3, 1.3, '#83a055', { g: 0.44, dichte: 9, unten: -1 });       // Bewuchs am Hang
  bodenFlaeche(platte, [[214.62, -49.95], [218.9, -49.78], [218.86, -50.95], [216.3, -51.05], [214.62, -50.6]], H, { lift: 0.05, kachel: 1, col: farbe('#a9a6a0') });
  bodenFlaeche(platte, [[216.3, -51.05], [218.86, -50.95], [219.25, -64.3], [216.7, -64.3]], H, { lift: 0.05, kachel: 1, col: farbe('#a9a6a0') });      // Durchgang neben Nr. 33
  strauch(209.35, 2.85, -60.6, 0.85, 1.5, 0.9, '#86ad68', { g: 0.4, dichte: 9 });                 // junger Baum an der Hausecke
  /** Schlanke Fichte: Zweige auf einem Kegel, nach unten geneigt */
  const fichte = (x, z, oben, r0, hex) => {
    const u = H(x, z), h = oben - u, C = farbe(hex), n = Math.round(Math.PI * r0 * h * 10);
    K.stange([x, u - 0.2, z], [x, u + h * 0.5, z], 0.12, farbe('#4d4038'), { n: 6, r1: 0.07 });
    for (let i = 0; i < n; i++) {
      const t = 1 - Math.sqrt((i + 0.5) / n), w = i * 2.39996, kranz = 0.86 + 0.14 * Math.sin(t * h * 7), rr = (r0 * (1 - t) ** 0.9 + 0.06) * kranz * (0.86 + r() * 0.24);
      karte([x + Math.cos(w) * rr, u + 0.35 + t * (h - 0.3), z + Math.sin(w) * rr], [Math.cos(w), -0.25, Math.sin(w)], 0.5 * (0.7 + r() * 0.5) * (1 - t * 0.45), C.clone().multiplyScalar(0.62 + 0.4 * r() + 0.12 * t));
    }
    for (let j = 0; j < 7; j++) { const a = j / 7 * 6.283, b = (j + 1) / 7 * 6.283, R = r0 * 0.78; K.tri([x + Math.cos(a) * R, u + 0.35, z + Math.sin(a) * R], [x + Math.cos(b) * R, u + 0.35, z + Math.sin(b) * R], [x, oben - 0.5, z], [Math.cos((a + b) / 2), 0.3, Math.sin((a + b) / 2)], C.clone().multiplyScalar(0.3)); }
    K.hindKreis(x, z, 0.3, u - 1, oben, 3);
  };
  fichte(194.7, -65.6, 10.3, 1.25, '#4f6d55'); fichte(193.4, -67.0, 9.8, 1.3, '#4a6650'); fichte(191.8, -64.6, 8.3, 1.6, '#557458');
  // Dunkelroter kleiner Baum auf der Wiese
  {
    const x = 202.9, z = -54.95, y = H(x, z), ST = farbe('#4d4038');
    K.stange([x, y - 0.2, z], [x + 0.03, y + 1.3, z], 0.085, ST, { n: 7, r1: 0.06 });
    for (const [dx, dy, dz] of [[1.2, 2.2, 0.3], [-0.6, 2.1, 0.2], [0.4, 2.8, -0.6], [0.1, 2.6, 0.7], [0.8, 2.5, -0.5]]) K.stange([x + 0.03, y + 1.2, z], [x + dx, y + dy, z + dz], 0.045, ST, { n: 5, r1: 0.02 });
    strauch(x + 0.36, y + 2.02, z, 1.7, 1.36, 1.6, '#66564b', { g: 0.38, dichte: 12, unten: -0.9, ballen: 11 });
    for (let i = 0; i < 46; i++) {                                        // einzelne Zweige ragen oben und an den Seiten heraus
      const w = r() * 6.283, q = 0.3 + r() * 0.7, a = [x + 0.36 + Math.cos(w) * 1.42 * q, y + 2.0 + Math.sqrt(1 - q * q * 0.85) * 1.12, z + Math.sin(w) * 1.32 * q], l = 0.25 + r() * 0.35, e = [a[0] + Math.cos(w) * l * 0.8 * q, a[1] + l * (1.05 - 0.6 * q), a[2] + Math.sin(w) * l * 0.8 * q];
      K.stange(a, e, 0.009, ST, { n: 3, r1: 0.004, enden: false });
      for (const t of [0.2, 0.42, 0.62, 0.82, 1]) karte([0, 1, 2].map((k) => a[k] + (e[k] - a[k]) * t + (r() - 0.5) * 0.09), [Math.cos(w) * q, 0.8, Math.sin(w) * q], 0.1 + r() * 0.07, farbe('#6b5249').multiplyScalar(0.75 + r() * 0.4));
    }
    K.hindKreis(x, z, 0.14, y - 1, y + 1.5, 0.4);
  }

  const haus = villaHaus(K, stein, MAUER);

  // ---- Zusammensetzen ----
  /** Die Sonne steht im Nordosten, die Straßenseite liegt also immer im Schatten: etwas Licht von der hellen Straße dazu */
  const heller = (t, kraft, hoch = 1) => { for (let i = 0; i < t.c.length; i += 3) { const f = 1 + kraft * Math.max(0, (t.n[i + 2] - t.n[i]) * 0.707) ** hoch; t.c[i] *= f; t.c[i + 1] *= f; t.c[i + 2] *= f; } };
  heller(stein, 2); heller(tor, 2); heller(kasten, 2); heller(laub, 1.6); heller(K, 1.5);
  for (const [t, , name] of haus.teile) name === 'dach' ? heller(t, 5, 3) : heller(t, name === 'haus' ? 1.3 : 1.2);
  const bilder = [mauerBild(), garagenBild(), plattenBild(), laubBild(), kastenBild()];
  const stoffe = [
    new THREE.MeshLambertMaterial({ map: bilder[0], vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: bilder[1], vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: bilder[2], vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    new THREE.MeshLambertMaterial({ map: bilder[3], vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: bilder[4], vertexColors: true }),
  ];
  [stein, tor, platte, laub, K, kasten].forEach((t, i) => {
    const m = t.mesh(stoffe[i]);
    if (!m) return;
    m.name = 'villa_' + ['stein', 'garage', 'platten', 'laub', 'teile', 'kasten'][i]; m.receiveShadow = true; m.castShadow = i !== 2;
    gruppe.add(m);
  });
  for (const [t, stoff, name] of haus.teile) { const m = t.mesh(stoff); m.name = 'villa_' + name; m.castShadow = m.receiveShadow = true; gruppe.add(m); stoffe.push(stoff); }
  bilder.push(...haus.bilder);
  gruppe.userData.dispose = () => {
    for (const m of gruppe.children) m.geometry.dispose();
    for (const m of stoffe) m.dispose();
    for (const t of bilder) t.dispose();
  };
  return { group: gruppe, obstacles: K.obstacles };
}
