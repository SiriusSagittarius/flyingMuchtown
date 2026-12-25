/**
 * Bushaltestellen in Much (Sven, 23.12.2026): Haltestellenschilder, Unterstände, Bänke und Eimer.
 *
 * Lage nach OpenStreetMap und Luftbild 10 cm (Geobasis NRW). Der Unterstand am Rathaus ist nach Svens Bild gebaut
 * (braunes Gestell, drei kleine Giebeldächer, getöntes Glas, Übersichtsplan, gelbe Fahrplankästen, Schild „BÜRGERBUS“),
 * der an der Wahnbachtalstraße nach Svens Bild von der Ecke Klosterstraße (grünes Gestell, zwei Tonnendächer, Betonmauer am
 * Hang), die am Schwimmbad nach Größe und Dachfarbe im Luftbild. In der Klosterstraße hängen zwei Schilder an Straßenlaternen
 * (Svens Bilder; der Name auf dem westlichen ist dort nicht zu lesen, „Klosterstraße“ ist angenommen). Die Häuschen in
 * Gippenstein (Nordseite) und Loßkittel (Ostseite) sind im Luftbild abgemessen; die anderen in Gippenstein, Loßkittel, Krahm und
 * Niederwahn stehen unter Bäumen, dort ist nur bekannt, dass es einen Unterstand gibt. Die Tafeln zeigen das übliche grüne H,
 * darunter den Namen der Haltestelle; Liniennummern stehen keine drauf.
 *
 * buildHaltestellen(H) → { group, obstacles }, H(x, z) = Geländehöhe. Drei Draw-Calls: Gestelle, Tafeln, Glas.
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=3';
import { Kleinteile, farbe, plus, bank, eimer } from './much-kleinteile.js?v=1';

/**
 * x, z = Mast; nx, nz = Blickrichtung der Tafel (beide Seiten bedruckt); bank/eimer: [x, z, Blick x, Blick z].
 * unterstand: Mitte, Richtung der offenen Seite, Breite b, Tiefe t (Dachmaße); art giebel = Rathaus, flach = Glas, haus = Holzhäuschen,
 * bogen = zwei Tonnendächer, mauer: [x, z, Höhe bis zum nächsten Punkt]. laterne = Schild hängt an einer Laterne, Richtung ihres Arms;
 * gelb = gelber Fahrplankasten, korb = Abfallkorb am Laternenmast.
 */
const HALTESTELLEN = [
  { name: 'Rathaus', x: 17.85, z: -62.7, nx: -0.05, nz: 1, buergerbus: true,
    unterstand: { art: 'giebel', x: 15.4, z: -64.5, dx: -0.05, dz: 1, b: 4.5, t: 1.25 }, eimer: [[17.1, -62.75, -0.05, 1]], mast: [19.3, -65.4] },
  { name: 'Rathaus', x: 108.3, z: -40.85, nx: 1, nz: 0.05 },                          // im Beet vor Haus 44 (Svens Bild vom 25.12.2026); Bank, Eimer und das zweite Schild zeichnet much-haupt44v.js
  { name: 'Kirche', x: 388.9, z: -61.3, nx: -0.98, nz: -0.2 },
  { name: 'Kirche', x: 480.6, z: -30.7, nx: 0.98, nz: 0.18 },
  { name: 'Schwimmbad', x: 659.0, z: 94.9, nx: -0.05, nz: -1, unterstand: { art: 'flach', x: 658.05, z: 98.0, dx: 1, dz: -0.05, b: 3.3, t: 1.9, dach: '#e9ebeb' }, eimer: [[657.9, 100.6, 1, 0]] },
  { name: 'Schwimmbad', x: 680.0, z: 109.6, nx: 0.31, nz: 0.95, unterstand: { art: 'flach', x: 682.2, z: 114.2, dx: -0.95, dz: 0.31, b: 3.0, t: 1.7, dach: '#8f969a' } },
  { name: 'Wahnbachtalstraße', x: 554.6, z: 141.0, nx: 0.6, nz: -0.8 },
  { name: 'Wahnbachtalstraße', x: 523.4, z: 151.6, nx: -0.6, nz: 0.8, eimer: [[526.3, 142.1, 1, 0.1]],
    unterstand: { art: 'bogen', x: 526.35, z: 146.44, dx: 1, dz: 0.02, b: 3.04, t: 1.7,
      mauer: [[526.05, 143.72, 0.5], [525.45, 143.62, 0.5], [524.95, 143.88, 0.87], [524.62, 144.45, 1.2], [524.47, 148.35, 0.74], [524.75, 148.95, 0.6], [525.2, 149.35, 0.6], [525.7, 149.5, 0]] } },
  { name: 'Klosterstraße', x: 331.05, z: 142.7, nx: 1, nz: 0, laterne: [0, -1], gelb: true },
  { name: 'Schulbus', x: 419.9, z: 112.1, nx: 0.95, nz: -0.3, laterne: [0, -1], korb: true },
  { name: 'Schulzentrum', x: -167.7, z: 174.4, nx: 0.97, nz: 0.23, eimer: [[-161.4, 176.6, 0.2, -1]] },
  { name: 'Schlesierweg', x: -356.6, z: -246.4, nx: -0.49, nz: 0.87 },
  { name: 'Dr.-Wirtz-Str.', x: 232.3, z: -484.5, nx: -0.32, nz: -0.95 },
  { name: 'In der Schlade', x: 50.4, z: -359.7, nx: -0.97, nz: 0.23 },
  // Westen
  { name: 'Much-Krahm', x: -512.5, z: 154.7, nx: 0.91, nz: -0.4, unterstand: { art: 'flach', x: -515.2, z: 155.2, dx: 0.4, dz: 0.92, b: 3.0, t: 1.7, dach: '#8d9599' } },
  { name: 'Much-Krahm', x: -484.3, z: 155.0, nx: -0.91, nz: 0.42, unterstand: { art: 'flach', x: -473.8, z: 151.6, dx: -0.42, dz: -0.91, b: 3.0, t: 1.7, dach: '#8d9599' } },
  { name: 'Krahmer Weg', x: -487.5, z: 47.0, nx: 0.1, nz: -1 },
  { name: 'Gippenstein', x: -594.1, z: -208.7, nx: -0.7, nz: -0.71, unterstand: { art: 'haus', x: -597.15, z: -210.95, dx: 0.71, dz: -0.71, b: 3.75, t: 2.0, dach: '#7f868d' } },
  { name: 'Gippenstein', x: -587.7, z: -227.4, nx: 0.76, nz: 0.65, unterstand: { art: 'haus', x: -589.4, z: -229.9, dx: -0.65, dz: 0.76, b: 3.2, t: 2.0, dach: '#7f868d' } },
  { name: 'Kutzbach', x: -415.6, z: 286.3, nx: 0.65, nz: -0.76, bank: [[-414.1, 284.6, 0.74, 0.67]] },          // Bank vor der Gartenmauer, der Treppenweg daneben bleibt frei
  // Süden
  { name: 'Birkenweg', x: -36.8, z: 369.7, nx: 0.7, nz: -0.72 },
  { name: 'Loßkittel', x: 278.9, z: 987.4, nx: 0.19, nz: -0.98, unterstand: { art: 'haus', x: 279.2, z: 990.9, dx: -0.98, dz: -0.19, b: 3.1, t: 2.0, dach: '#7d8a97' } },
  { name: 'Loßkittel', x: 265.2, z: 989.0, nx: -0.25, nz: 0.97, unterstand: { art: 'haus', x: 262.9, z: 991.6, dx: 0.97, dz: 0.25, b: 3.1, t: 2.0, dach: '#7d8a97' } },
  // Osten
  { name: 'Niederwahn', x: 1216.6, z: -681.9, nx: -0.89, nz: 0.45, unterstand: { art: 'haus', x: 1213.6, z: -683.8, dx: 0.45, dz: 0.89, b: 3.1, t: 2.0, dach: '#7f868d' } },
  { name: 'Niederwahn', x: 1269.8, z: -697.7, nx: 0.88, nz: -0.48 },
  { name: 'Berghausen Hotel FIT', x: 1461.3, z: 409.7, nx: 0, nz: 1 },
  { name: 'Bernsauelerberg', x: 780.2, z: 318.2, nx: 1, nz: 0.05 },
];
const NAMEN = [...new Set(HALTESTELLEN.map((o) => o.name))];                        // je Name ein Feld im Schilderbild

/** Bänke und Eimer im Ort, die OpenStreetMap kennt: [x, z, Blick x, Blick z] */
const BAENKE = [[141.5, 130.2, 0, -1], [151.4, 105.6, -1, 0], [-42.2, 140.9, 0, -1], [339.8, -56.2, 0, -1], [371.6, -466.2, 0.5, 0.87], [371.1, -461.6, 0.87, -0.5], [-352.8, -523.6, 0, 1],
  [-989.3, -77.4, 0.09, 1], [402.3, 956.0, -0.98, 0.2], [-546.0, 580.3, -1, 0.09], [-436.1, 918.4, 0.79, 0.62], [-552.1, 422.8, 0.6, 0.8], [-1012.5, 359.0, 0.12, -0.99], [-296.1, 375.0, 0.25, -0.97],
  [172.9, 539.0, -0.26, 0.97], [1657.9, 37.1, 0, 1], [1364.2, -403.0, -0.89, 0.46], [1669.4, -113.3, -0.44, -0.9], [816.0, 219.4, -0.99, 0.16], [797.7, 224.0, -0.99, 0.16], [830.3, 214.7, -0.99, 0.16],
  [1046.8, 833.2, 0.68, 0.73], [1308.3, 320.0, -0.99, 0.13], [1500.8, 575.1, 0.81, 0.58], [1395.5, 390.5, -0.87, -0.48], [1392.6, 395.5, -0.48, -0.87], [1384.1, 393.3, 0.48, -0.87], [1386.8, 394.8, 0.48, -0.87]];
const EIMER_ORT = [[138.3, 132.0], [148.8, 110.4], [-355.5, -524.1], [357.4, -121.7], [374.6, -467.5], [1498.8, 574.9], [1307.1, 323.0], [1045.0, 833.8]];

const STAHL = farbe('#9ea4a8'), BRAUN = farbe('#5d4133'), HOLZ = farbe('#8a6440'), HELL = farbe('#d9dcdd'), GELB = farbe('#e3b118'), GRAU = farbe('#7b8084'),
  GRUEN = farbe('#1f3f34'), PLATTE = farbe('#a9a596'), PLATTE_UNTEN = farbe('#6b6c61'), BETON = farbe('#b0b0a9'), STREIFEN = farbe('#b5614d'), SITZ = farbe('#40443f'), KORB = farbe('#39434e'), ORANGE = farbe('#d08a55');

// ---------- Tafeln: ein Bild für alles, 1024 breit ----------
const HOCH = 192 + Math.ceil(NAMEN.length / 8) * 160;
const BB = { buergerbus: [0, 0, 256, 88], blau: [0, 92, 256, 56], plan: [260, 0, 128, 180], gelb: [392, 0, 64, 160], karte: [460, 0, 240, 176] };
const TAFEL = (i) => [(i % 8) * 128, 192 + Math.floor(i / 8) * 160, 128, 160];
const uvVon = ([x, y, w, h]) => [(x + 1.5) / 1024, 1 - (y + h - 1.5) / HOCH, (x + w - 1.5) / 1024, 1 - (y + 1.5) / HOCH];   // u0, v0 (unten), u1, v1 (oben)

function tafelBild(namen) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = HOCH;
  const g = c.getContext('2d'), SCHRIFT = '"Segoe UI", Arial, Helvetica, sans-serif';
  const passend = (text, breite, gross, fett = 'bold ') => { let s = gross; do { g.font = `${fett}${s}px ${SCHRIFT}`; s--; } while (g.measureText(text).width > breite && s > 7); };
  const mitte = (text, x, y) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y); };
  const zeilen = (x, y, w, h, n) => { g.fillStyle = '#fbfbf8'; g.fillRect(x, y, w, h); g.fillStyle = '#7d8790'; for (let k = 0; k < n; k++) g.fillRect(x + 4, y + h * 0.2 + k * (h * 0.76 / n), w - 8 - ((k * 7) % 4) * 4, 1.6); g.fillStyle = '#2c5c93'; g.fillRect(x + 4, y + 4, w - 8, h * 0.1); };
  g.fillStyle = '#9aa0a3'; g.fillRect(0, 0, 1024, HOCH);
  { // weißes Schild „BÜRGERBUS“ (Svens Bild vom Rathaus)
    g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, 256, 88); g.strokeStyle = '#b9bcbc'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 84);
    g.fillStyle = '#23272b'; passend('BÜRGERBUS', 226, 44); mitte('BÜRGERBUS', 128, 60);
    g.strokeStyle = '#6b7277'; g.lineWidth = 5; g.beginPath(); g.arc(128, 74, 58, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
  }
  { g.fillStyle = '#2b6cb3'; g.fillRect(0, 92, 256, 56); g.fillStyle = '#ffffff'; passend('Much Rathaus', 236, 34); mitte('Much Rathaus', 128, 121); }
  { g.fillStyle = '#138a5a'; g.fillRect(260, 0, 128, 180); zeilen(270, 12, 108, 156, 15); }
  { g.fillStyle = '#e2b01a'; g.fillRect(392, 0, 64, 160); zeilen(400, 12, 48, 136, 12); }
  { // Übersichtsplan: türkis mit Karte
    g.fillStyle = '#5fb3ad'; g.fillRect(460, 0, 240, 176); g.fillStyle = '#d3ece6'; g.fillRect(474, 34, 212, 128);
    g.strokeStyle = '#8ab8a2'; g.lineWidth = 5; g.beginPath(); g.moveTo(474, 120); g.bezierCurveTo(530, 60, 600, 150, 686, 70); g.moveTo(560, 34); g.bezierCurveTo(570, 90, 540, 120, 580, 162); g.stroke();
    g.strokeStyle = '#d8953a'; g.lineWidth = 3; g.beginPath(); g.moveTo(480, 60); g.lineTo(560, 96); g.lineTo(680, 130); g.stroke();
    g.fillStyle = '#ffffff'; passend('Liniennetz', 150, 22); mitte('Liniennetz', 580, 18);
  }
  namen.forEach((name, i) => { // weiße Haltestellentafel: grünes H im gelben Kreis, darunter der Name
    const [x, y, w, h] = TAFEL(i), mx = x + w / 2, my = y + 58;
    g.fillStyle = '#fafaf7'; g.fillRect(x, y, w, h);
    g.fillStyle = '#0f7a43'; g.beginPath(); g.arc(mx, my, 48, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(mx, my, 41, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0f7a43'; g.fillRect(mx - 21, my - 25, 11, 50); g.fillRect(mx + 10, my - 25, 11, 50); g.fillRect(mx - 12, my - 5, 24, 10);
    g.fillStyle = '#1e2327'; passend(name, w - 12, 22); mitte(name, mx, y + 124);
    g.fillStyle = '#0f7a43'; g.fillRect(x, y + h - 14, w, 14);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Bedruckte Tafel im Achsenkreuz P: Vorderseite bei v, Breite s0…s1, Höhe h0…h1; rueck: auch hinten bedruckt, sonst grau. */
function tafel(K, S, P, v, s0, s1, h0, h1, feld, rueck = false) {
  const [u0, v0, u1, v1] = uvVon(feld), n = P.v, m = [-n[0], 0, -n[2]], d = 0.02;
  S.quad(P(v, s1, h0), P(v, s0, h0), P(v, s0, h1), P(v, s1, h1), n, null, [u0, v0], [u1, v0], [u1, v1], [u0, v1]);          // von vorn gesehen liegt s1 links
  if (rueck) S.quad(P(v - d, s0, h0), P(v - d, s1, h0), P(v - d, s1, h1), P(v - d, s0, h1), m, null, [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
  else K.quad(P(v - d, s0, h0), P(v - d, s1, h0), P(v - d, s1, h1), P(v - d, s0, h1), m, GRAU);
}

/** Straßenlaterne, 8 m hoch, der gebogene Arm zeigt nach (dx, dz). */
function laterne(K, x, z, dx, dz) {
  const P = K.lok(x, z, dx, dz);
  K.stange(P(0, 0, -0.3), P(0, 0, 6.3), 0.08, STAHL, { n: 8, r1: 0.055 });
  K.zug([P(0, 0, 6.3), P(0.06, 0, 6.85), P(0.3, 0, 7.4), P(0.75, 0, 7.8), P(1.2, 0, 8)], 0.045, STAHL);
  K.balken(P(1.1, 0, 7.98), P(1.75, 0, 8.2), 0.3, 0.13, GRAU);
  K.hindKreis(x, z, 0.1, P.y0 - 0.5, P.y0 + 7.8, 0.2, 6);
}

/** Haltestellenmast mit Tafel und Fahrplankasten; am Rathaus Bürgerbus-Schild und blaues Namensschild. */
function mast(K, S, o, nr) {
  const P = K.lok(o.x, o.z, o.nx, o.nz);
  if (o.laterne) {                                                                              // Tafel neben dem Laternenmast, zur Straße hin
    laterne(K, o.x, o.z, ...o.laterne);
    const r = o.laterne[0] * P.s[0] + o.laterne[1] * P.s[2], seite = (a, b) => (r > 0 ? [a, b] : [-b, -a]);
    tafel(K, S, P, 0, ...seite(0.1, 0.58), 2.3, 2.9, TAFEL(nr), true);
    if (o.gelb) tafel(K, S, P, 0, ...seite(0.1, 0.32), 1.2, 1.7, BB.gelb, true);
    if (o.korb) {
      K.balken(P(0.18, 0, 1.0), P(0.18, 0, 1.44), 0.36, 0.2, KORB, P.s);
      K.balken(P(0.285, 0, 1.13), P(0.285, 0, 1.32), 0.2, 0.01, ORANGE, P.s);
    }
    return;
  }
  if (o.buergerbus) {
    K.stange(P(0, 0, -0.2), P(0, 0, 2.55), 0.032, STAHL, { n: 8 });
    tafel(K, S, P, 0.05, -0.3, 0.3, 2.12, 2.33, BB.buergerbus, true);
    tafel(K, S, P, 0.05, -0.27, 0.27, 1.88, 2.1, BB.blau, true);
    tafel(K, S, P, 0.05, -0.34, 0.02, 1.32, 1.85, BB.plan);                                   // Fahrplan im grünen Rahmen, daneben die zweite Seite
    const Q = K.lok(...[P(0, 0.2, 0)].flatMap((p) => [p[0], p[2]]), o.nx * 0.7 + P.s[0] * 0.7, o.nz * 0.7 + P.s[2] * 0.7, P.y0);
    tafel(K, S, Q, 0.05, -0.17, 0.17, 1.32, 1.85, BB.plan);
  } else {
    K.stange(P(0, 0, -0.2), P(0, 0, 2.95), 0.032, STAHL, { n: 8 });
    tafel(K, S, P, 0.045, -0.25, 0.25, 2.28, 2.9, TAFEL(nr), true);
    tafel(K, S, P, 0.045, -0.18, 0.18, 1.25, 1.78, BB.plan, true);
  }
  K.hindKreis(o.x, o.z, 0.08, P.y0 - 0.5, P.y0 + 2.9, 0.2, 6);
}

/** Bank im Unterstand: Sitzbrett auf zwei Böcken. */
function sitzbrett(K, P, v, s0, s1) {
  K.balken(P(v, s0, 0.46), P(v, s1, 0.46), 0.38, 0.05, HOLZ);
  for (const s of [s0 + 0.25, s1 - 0.25]) K.balken(P(v, s, -0.1), P(v, s, 0.44), 0.3, 0.05, GRAU, P.v);
}

/** Unterstand am Rathaus: drei Giebelfelder, braunes Gestell, getöntes Glas (Svens Bild). */
function unterstandGiebel(K, S, G, o) {
  const P = K.lok(o.x, o.z, o.dx, o.dz), n = 3, b = o.b / n, h = 2.2, f = 0.42, v0 = -o.t / 2, v1 = o.t / 2, s = (k) => -o.b / 2 + k * b;
  const auf = (p, q, w = 0.07, d = 0.07) => K.balken(p, q, w, d, BRAUN);
  for (let k = 0; k <= n; k++) {
    K.balken(P(v0, s(k), -0.2), P(v0, s(k), h), 0.07, 0.07, BRAUN, P.s);                        // hinten vier Pfosten, vorn zwei
    if (k === 0 || k === n) K.balken(P(v1, s(k), -0.2), P(v1, s(k), h), 0.08, 0.08, BRAUN, P.s);
    auf(P(v0 - 0.12, s(k), h), P(v1 + 0.15, s(k), h), 0.09, 0.08);                               // Kehlen und Traufen
    if (k === n) break;
    const m = s(k) + b / 2;
    auf(P(v0 - 0.12, m, h + f), P(v1 + 0.15, m, h + f), 0.07, 0.07);                             // First
    for (const v of [v0 - 0.12, v1 + 0.15]) { auf(P(v, s(k), h), P(v, m, h + f), 0.07, 0.12); auf(P(v, m, h + f), P(v, s(k + 1), h), 0.07, 0.12); }
    for (const [sa, ha, sb, hb] of [[s(k), h, m, h + f], [m, h + f, s(k + 1), h]]) {              // Dachscheiben
      G.quad(P(v0 - 0.12, sa, ha + 0.03), P(v1 + 0.15, sa, ha + 0.03), P(v1 + 0.15, sb, hb + 0.03), P(v0 - 0.12, sb, hb + 0.03), [0, 1, 0]);
    }
    G.quad(P(v0, s(k) + 0.04, 0.12), P(v0, s(k + 1) - 0.04, 0.12), P(v0, s(k + 1) - 0.04, 2.0), P(v0, s(k) + 0.04, 2.0), P.v);   // Rückwand
    auf(P(v0, s(k), 0.1), P(v0, s(k + 1), 0.1), 0.05, 0.05); auf(P(v0, s(k), 2.03), P(v0, s(k + 1), 2.03), 0.05, 0.05);
  }
  for (const k of [0, n]) {                                                                     // Seitenwände
    G.quad(P(v0 + 0.04, s(k), 0.12), P(v1 - 0.04, s(k), 0.12), P(v1 - 0.04, s(k), 2.0), P(v0 + 0.04, s(k), 2.0), P.s);
    auf(P(v0, s(k), 0.1), P(v1, s(k), 0.1), 0.05, 0.05); auf(P(v0, s(k), 2.03), P(v1, s(k), 2.03), 0.05, 0.05);
    K.hindLinie(P(v0, s(k), 0), P(v1, s(k), 0), 0.12, P.y0 - 1, P.y0 + h, 0.3);
    const r = k ? 1 : -1;                                                                         // gelbe Fahrplankästen außen an den vorderen Pfosten
    tafel(K, S, P, v1 + 0.08, r > 0 ? s(k) + 0.05 : s(k) - 0.23, r > 0 ? s(k) + 0.23 : s(k) - 0.05, 1.22, 1.68, BB.gelb);
    K.balken(P(v1 + 0.02, s(k) + r * 0.14, 1.2), P(v1 + 0.02, s(k) + r * 0.14, 1.7), 0.18, 0.08, GELB, P.s);
  }
  K.hindLinie(P(v0, s(0), 0), P(v0, s(n), 0), 0.12, P.y0 - 1, P.y0 + h, 0.3);
  tafel(K, S, P, v0 + 0.06, -1.25, -0.4, 1.12, 1.74, BB.karte);                                  // Übersichtsplan an der Rückwand
  sitzbrett(K, P, v0 + 0.42, -0.35, 1.5);
  dachHindernis(K, P, v0 - 0.12, v1 + 0.15, s(0), s(n), h, h + f);
}

const dachHindernis = (K, P, v0, v1, s0, s1, h0, h1) => K.hindKasten(P, v0, v1, s0, s1, h0, h1, 0.3);

/** Einfacher Unterstand mit flach gewölbtem Dach, Glas hinten und an den Seiten. */
function unterstandFlach(K, G, o) {
  const P = K.lok(o.x, o.z, o.dx, o.dz), h = 2.25, v0 = -o.t / 2 + 0.15, v1 = o.t / 2 - 0.25, sR = o.b / 2 - 0.12, DACH = farbe(o.dach);
  const auf = (p, q, w = 0.06, d = 0.06) => K.balken(p, q, w, d, STAHL);
  for (const s of [-sR, 0, sR]) K.balken(P(v0, s, -0.2), P(v0, s, h), 0.07, 0.07, STAHL, P.s);
  for (const s of [-sR, sR]) {
    K.balken(P(v1, s, -0.2), P(v1, s, h), 0.07, 0.07, STAHL, P.s);
    auf(P(v0, s, h), P(v1 + 0.2, s, h)); auf(P(v0, s, 0.2), P(v1, s, 0.2), 0.04, 0.04);
    G.quad(P(v0 + 0.04, s, 0.22), P(v1 - 0.04, s, 0.22), P(v1 - 0.04, s, 2.1), P(v0 + 0.04, s, 2.1), P.s);
    K.hindLinie(P(v0, s, 0), P(v1, s, 0), 0.12, P.y0 - 1, P.y0 + h, 0.3);
  }
  auf(P(v0, -sR, h), P(v0, sR, h)); auf(P(v1, -sR, h), P(v1, sR, h)); auf(P(v0, -sR, 0.2), P(v0, sR, 0.2), 0.04, 0.04);
  G.quad(P(v0, -sR, 0.22), P(v0, sR, 0.22), P(v0, sR, 2.1), P(v0, -sR, 2.1), P.v);
  K.hindLinie(P(v0, -sR, 0), P(v0, sR, 0), 0.12, P.y0 - 1, P.y0 + h, 0.3);
  const n = 6, bogen = (k) => [-o.b / 2 + o.b * k / n, h + 0.08 + 0.22 * (1 - (2 * k / n - 1) ** 2)];           // leicht gewölbt
  for (let k = 0; k < n; k++) {
    const [sa, ha] = bogen(k), [sb, hb] = bogen(k + 1), l = Math.hypot(sb - sa, hb - ha), no = [-P.s[0] * (hb - ha) / l, (sb - sa) / l, -P.s[2] * (hb - ha) / l];
    K.beidseitig([P(-o.t / 2, sa, ha), P(o.t / 2, sa, ha), P(o.t / 2, sb, hb), P(-o.t / 2, sb, hb)], no, k % 2 ? DACH : DACH.clone().multiplyScalar(0.93), HELL);
  }
  for (const v of [-o.t / 2, o.t / 2]) for (let k = 0; k < n; k++) { const [sa, ha] = bogen(k), [sb, hb] = bogen(k + 1); auf(P(v, sa, ha - 0.03), P(v, sb, hb - 0.03), 0.05, 0.09); }
  sitzbrett(K, P, v0 + 0.3, -sR + 0.3, sR - 0.6);
  dachHindernis(K, P, -o.t / 2, o.t / 2, -o.b / 2, o.b / 2, h, h + 0.3);
}

/**
 * Unterstand an der Wahnbachtalstraße, Ecke Klosterstraße: dunkelgrünes Gestell, zwei Tonnendächer nebeneinander, Glas mit rotem
 * Streifen, vorn offen, Sitzbank. Dahinter hält eine Mauer aus Betonsteinen den Hang, an den Enden nach vorn gezogen und niedriger.
 * Feldbreite, Tiefe und Verlauf der Mauer aus dem Luftbild, Höhen aus Svens Bild.
 */
function unterstandBogen(K, G, o) {
  const P = K.lok(o.x, o.z, o.dx, o.dz), n = 2, b = o.b / n, h = 2.1, f = 0.34, t = o.t / 2, v0 = -t + 0.08, v1 = t - 0.12, s = (k) => -o.b / 2 + k * b;
  const auf = (p, q, w = 0.07, d = 0.07, quer = null) => K.balken(p, q, w, d, GRUEN, quer);
  for (let k = 0; k <= n; k++) {                                                                 // hinten drei Pfosten, vorn zwei
    auf(P(v0, s(k), -0.2), P(v0, s(k), h), 0.08, 0.08, P.s);
    if (k !== 1) auf(P(v1, s(k), -0.2), P(v1, s(k), h), 0.07, 0.07, P.s);
    auf(P(-t, s(k), h), P(t, s(k), h), 0.07, 0.09);
  }
  for (const v of [v0, v1]) auf(P(v, s(0), h - 0.02), P(v, s(n), h - 0.02), 0.05, 0.07);
  const R = (b * b / 4 + f * f) / (2 * f), w = Math.asin(b / 2 / R), teile = 8;                    // Kreisbogen über jedem Feld
  const bogen = (k, i) => { const a = w * (2 * i / teile - 1); return [s(k) + b / 2 + R * Math.sin(a), h + 0.05 + f - R * (1 - Math.cos(a)), a]; };
  for (let k = 0; k < n; k++) for (let i = 0; i < teile; i++) {
    const [sa, ha, a] = bogen(k, i), [sb, hb, c] = bogen(k, i + 1), m = (a + c) / 2, no = [P.s[0] * Math.sin(m), Math.cos(m), P.s[2] * Math.sin(m)];
    K.beidseitig([P(-t, sa, ha), P(t, sa, ha), P(t, sb, hb), P(-t, sb, hb)], no, i % 2 ? PLATTE : PLATTE.clone().multiplyScalar(0.94), PLATTE_UNTEN);
    for (const v of [-t, t]) auf(P(v, sa, ha - 0.02), P(v, sb, hb - 0.02), 0.03, 0.04);
  }
  const scheibe = (p, q, n2) => {                                                                // Glas von p nach q ([v, s]), darauf der rote Streifen
    G.quad(P(...p, 0.2), P(...q, 0.2), P(...q, 1.98), P(...p, 1.98), n2);
    const d = n2 === P.v ? [0.01, 0] : [0, 0.01], a = [p[0] + d[0], p[1] + d[1]], e = [q[0] + d[0], q[1] + d[1]];
    K.beidseitig([P(...a, 0.95), P(...e, 0.95), P(...e, 1.08), P(...a, 1.08)], n2, STREIFEN);
    auf(P(...p, 0.18), P(...q, 0.18), 0.04, 0.04);
  };
  for (let k = 0; k < n; k++) scheibe([v0, s(k) + 0.04], [v0, s(k + 1) - 0.04], P.v);
  for (const k of [0, n]) {
    scheibe([v0 + 0.04, s(k)], [v1 - 0.04, s(k)], P.s);
    K.hindLinie(P(v0, s(k), 0), P(v1, s(k), 0), 0.12, P.y0 - 1, P.y0 + h, 0.3);
  }
  K.hindLinie(P(v0, s(0), 0), P(v0, s(n), 0), 0.12, P.y0 - 1, P.y0 + h, 0.3);
  const vB = v0 + 0.45;                                                                         // Bank, von der Straße gesehen rechts
  K.balken(P(vB, -1.4, 0.44), P(vB, 0.4, 0.44), 0.36, 0.05, SITZ);
  for (const q of [-1.1, 0.1]) K.balken(P(vB, q, -0.1), P(vB, q, 0.42), 0.28, 0.06, GRAU, P.v);
  dachHindernis(K, P, -t, t, s(0), s(n), h, h + f);

  o.mauer.forEach(([x, z, hoch], i) => {                                                         // Betonsteine, etwa 50 cm breit
    const e = o.mauer[i + 1];
    if (!e) return;
    const l = Math.hypot(e[0] - x, e[1] - z), steine = Math.max(1, Math.round(l / 0.5)), y = P.y0 + (hoch - 0.6) / 2, fuge = 0.006 / (l / steine);
    const punkt = (k) => [x + (e[0] - x) * k / steine, y, z + (e[1] - z) * k / steine];
    for (let k = 0; k < steine; k++) K.balken(punkt(k + fuge), punkt(k + 1 - fuge), 0.12, hoch + 0.6, k % 2 ? BETON : BETON.clone().multiplyScalar(0.95));
    K.hindLinie(punkt(0), punkt(steine), 0.2, P.y0 - 1, P.y0 + hoch, hoch);
  });
}

/** Holzhäuschen mit Satteldach, Giebel und offene Seite zur Straße; innen Sitzbank und Fahrplan. Am Hang steht es auf einer Betonplatte. */
function unterstandHaus(K, S, o) {
  const h = 2.1, f = 0.8, u = 0.2, v0 = -o.t / 2 + u, v1 = o.t / 2 - u, sR = o.b / 2 - u;
  const P = K.lok(o.x, o.z, o.dx, o.dz, Math.max(K.H(o.x, o.z), K.H(o.x + o.dx * v1, o.z + o.dz * v1)) + 0.04);
  const unten = Math.min(...[[v0, -sR], [v0, sR], [v1, -sR], [v1, sR]].map(([v, s]) => { const p = P(v, s, 0); return K.H(p[0], p[2]); })) - P.y0 - 0.2;
  const HELLHOLZ = farbe('#9a7a58'), DACH = farbe(o.dach), nach = (n, k) => [n[0] * k, 0, n[2] * k];
  const wand = (a, b, n) => {                                                                     // Bretterwand: Streifen in leicht wechselnden Tönen
    const teile = 7, y = (k) => (k === 0 ? unten : h * k / teile);
    for (let k = 0; k < teile; k++) K.beidseitig([P(...a, y(k)), P(...b, y(k)), P(...b, y(k + 1)), P(...a, y(k + 1))], n, k % 2 ? BRAUN : BRAUN.clone().multiplyScalar(1.12), HELLHOLZ);
    const p = P(...a, 0), q = P(...b, 0);
    K.hindLinie(p, q, 0.14, P.y0 - 1, P.y0 + h, 0.3);
  };
  wand([v0, -sR], [v0, sR], nach(P.v, -1));
  wand([v0, -sR], [v1, -sR], nach(P.s, -1));
  wand([v0, sR], [v1, sR], P.s);
  for (const [v, k] of [[v0, -1], [v1, 1]]) K.beidseitig([P(v, -sR, h), P(v, sR, h), P(v, 0, h + f)], nach(P.v, k), BRAUN, HELLHOLZ);   // Giebel
  K.beidseitig([P(v0, -sR, 0), P(v1, -sR, 0), P(v1, sR, 0), P(v0, sR, 0)], [0, 1, 0], GRAU);      // Boden
  K.quad(P(v1, -sR, unten), P(v1, sR, unten), P(v1, sR, 0), P(v1, -sR, 0), P.v, GRAU);
  for (const s of [-sR, sR]) K.balken(P(v1, s, unten), P(v1, s, h), 0.12, 0.12, HOLZ, P.s);
  K.balken(P(v1, -sR, h), P(v1, sR, h), 0.1, 0.14, HOLZ);
  const l = Math.hypot(sR, f), hoch = [f / l, sR / l], tief = f / sR * u;                             // Dach: First quer zur Straße
  for (const s of [-1, 1]) {
    K.beidseitig([P(v0 - u, s * (sR + u), h - tief), P(v1 + u, s * (sR + u), h - tief), P(v1 + u, 0, h + f + 0.03), P(v0 - u, 0, h + f + 0.03)],
      [P.s[0] * s * hoch[0], hoch[1], P.s[2] * s * hoch[0]], s > 0 ? DACH : DACH.clone().multiplyScalar(0.92), HELLHOLZ);
    for (const v of [v0 - u, v1 + u]) K.balken(P(v, s * (sR + u), h - tief - 0.04), P(v, 0, h + f - 0.02), 0.04, 0.14, HOLZ);              // Ortgang
  }
  sitzbrett(K, P, v0 + 0.25, -sR + 0.2, sR - 0.2);
  tafel(K, S, P, v0 + 0.05, -0.18, 0.18, 1.25, 1.78, BB.plan);
  dachHindernis(K, P, v0 - u, v1 + u, -sR - u, sR + u, h, h + f * 0.7);
}

export function buildHaltestellen(H) {
  const K = new Kleinteile(H), S = new Teil(), G = new Teil();
  HALTESTELLEN.forEach((o) => {
    try {
      mast(K, S, o, NAMEN.indexOf(o.name));
      const u = o.unterstand;
      if (u) u.art === 'giebel' ? unterstandGiebel(K, S, G, u) : u.art === 'haus' ? unterstandHaus(K, S, u) : u.art === 'bogen' ? unterstandBogen(K, G, u) : unterstandFlach(K, G, u);
      for (const b of o.bank || []) bank(K, ...b);
      for (const e of o.eimer || []) eimer(K, ...e);
      if (o.mast) {                                                                              // Lichtmast hinter dem Unterstand
        const [x, z] = o.mast, y = H(x, z);
        K.stange([x, y - 0.3, z], [x, y + 7.8, z], 0.09, STAHL, { n: 8, r1: 0.05 });
        K.balken([x, y + 7.8, z - 0.1], [x, y + 7.75, z + 1.1], 0.26, 0.1, STAHL);
        K.hindKreis(x, z, 0.12, y - 1, y + 7.8, 0.2, 6);
      }
    } catch (err) { console.warn('Haltestelle übersprungen:', o.name, err); }
  });
  for (const b of BAENKE) bank(K, ...b);
  for (const [x, z] of EIMER_ORT) eimer(K, x, z);

  const group = new THREE.Group();
  group.name = 'muchHaltestellen';
  const bild = tafelBild(NAMEN);
  const mats = [
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: bild }),
    new THREE.MeshLambertMaterial({ color: '#4c5447', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
  ];
  [K.mesh(mats[0]), S.mesh(mats[1]), G.mesh(mats[2])].forEach((m, i) => { if (!m) return; m.castShadow = i === 0; m.receiveShadow = i < 2; m.name = 'haltestellen'; group.add(m); });
  group.userData.dispose = () => {
    for (const m of group.children) m.geometry.dispose();
    for (const m of mats) m.dispose();
    bild.dispose();
  };
  return { group, obstacles: K.obstacles };
}
