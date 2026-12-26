/**
 * Die Villa Hauptstraße 35 gegenüber vom Hazal nach Svens Bild (23.12.2026): Bruchsteinsockel, runder Erker mit Balkon darauf,
 * weißer Giebel mit Schieferrand und grünen Läden, dunkles Mansarddach mit Rinne am Knick.
 *
 * Grundriss, First und Schornsteine kommen aus dem amtlichen Modell, die Lage der Fenster vorne aus Svens Bild, die Gauben und die
 * Fenster an den Seiten aus dem 3D-Fotomodell des Landes. Die Haustür liegt am Weg an der Ostseite; wie sie aussieht, ist geraten.
 *
 * Eigenes Achsenkreuz: u = entlang der Straßenseite nach Osten, v = ins Haus hinein, y = Höhe über Spiel-Null.
 *   villaHausLeer(b, gauben)     das Haus im amtlichen Modell leeren, übrig bleiben Hindernis und Trefferhülle (einmal)
 *   villaHaus(K, stein, MAUER)   zeichnet; K = Kleinteile, stein = Teil mit dem Mauerbild → { teile: [[Teil, Stoff, Name]], bilder }
 */
import * as THREE from 'three';
import { farbe } from './much-kleinteile.js?v=3';
import { Teil } from './much-tankstelle.js?v=4';

export const VILLA = 'DENW46AL1000UqOM';
const A = [197.99, -62.12], T = [0.99889, 0.04726], D = [0.04726, -0.99889];
const P = (u, v, y) => [A[0] + T[0] * u + D[0] * v, y, A[1] + T[1] * u + D[1] * v];
const N = (nu, nv, ny = 0) => { const l = Math.hypot(nu, nv, ny) || 1; return [(T[0] * nu + D[0] * nv) / l, ny / l, (T[1] * nu + D[1] * nv) / l]; };
const BREIT = 10.79, TIEF = 9.65, VOR_V = 4.33, VOR_U = 11.3;            // Haus; hinten rechts springt es einen halben Meter vor
const UNTEN = 0.5, SOCKEL = 2.88, WAND = 6.5;                            // unter dem Boden, Oberkante Bruchstein, Oberkante Putz
const PROFIL = [[0.2, 6.6], [0, 6.95], [-0.12, 7.4], [-0.22, 8.05], [-0.31, 8.97]];      // Mansarde: Überstand vor der Wand, Höhe
const TRAUF = -0.2, KNICK = 9.05, FIRST = [[3.836, 4.827], [6.86, 4.83]], FIRSTH = 12.95;   // oberes Dach
const M = 5.65;                                                          // Mitte des Giebels
const GY = [6.5, 8.46, 9.8, 10.62, 11.02], GA = [3.34, 2.45, 1.75, 1.35, 1.16], GI = [2.96, 2.13, 1.46, 1.05, 0.7];      // halbe Breite außen und innen (weiß)
const zwischen = (y, ys, ws) => { let i = 0; while (i < ys.length - 2 && y > ys[i + 1]) i++; return ws[i] + (ws[i + 1] - ws[i]) * (y - ys[i]) / (ys[i + 1] - ys[i]); };
const aussen = (y) => zwischen(y, GY, GA);
const ueber = (y) => zwischen(y, PROFIL.map((p) => p[1]), PROFIL.map((p) => p[0]));          // Überstand der Mansarde auf Höhe y

export function villaHausLeer(b, gauben) {
  if (!b) return;
  b._huelle = [...b.w, ...b.r].flatMap((p) => { const o = []; for (let i = 3; i + 5 < p.length; i += 3) o.push(p[0], p[1], p[2], ...p.slice(i, i + 6)); return o; });
  b._markt = null; b.w = []; b.r = [];
  if (gauben?.haus) delete gauben.haus[b.id];
  if (gauben?.kamine) delete gauben.kamine[b.id];
}

// ---------- Bilder ----------
const zufall = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const leinwand = (b, h) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return [c, c.getContext('2d')]; };
const textur = (c, wdh) => {
  const t = new THREE.CanvasTexture(c);
  if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
};
const PFANNE = [1.32, 1.36];                                             // Meter je Bild: 6 Pfannen breit, 4 Reihen hoch
function pfannenBild() {
  const [c, g] = leinwand(256, 256), r = zufall(12), b = 256 / 6, h = 64;
  g.fillStyle = '#4a4542'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    const x = i * b, y = j * h, d = 0.94 + r() * 0.12, v = g.createLinearGradient(x, 0, x + b, 0);
    [[0, 0.78], [0.22, 1.08], [0.45, 1.0], [0.72, 0.88], [0.9, 0.74], [1, 0.66]].forEach(([p, f]) => v.addColorStop(p, `rgb(${122 * d * f | 0},${119 * d * f | 0},${117 * d * f | 0})`));
    g.fillStyle = v; g.fillRect(x + 0.6, y, b - 1.2, h - 5);
    g.beginPath(); g.ellipse(x + b * 0.36, y + h - 6, b * 0.36, 5, 0, 0, Math.PI); g.fill();            // Welle der Unterkante
    g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(x, y, b, 7); g.fillStyle = 'rgba(255,240,220,0.10)'; g.fillRect(x + 4, y + h - 12, b * 0.5, 4);
    for (let k = 0; k < 7; k++) { g.fillStyle = r() < 0.5 ? 'rgba(20,16,12,0.16)' : 'rgba(170,160,140,0.12)'; g.fillRect(x + 3 + r() * (b - 12), y + 8 + r() * (h - 20), 2 + r() * 7, 2 + r() * 6); }
  }
  return textur(c, true);
}
const SCHIEFER = 1.1;
function schieferBild() {
  const [c, g] = leinwand(256, 256), r = zufall(29);
  g.fillStyle = '#6b747b'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 7; i++) {
    const x = i * 42.67 + (j % 2) * 21.33, y = j * 32, d = 0.85 + r() * 0.3;
    for (const dx of [0, i < 0 ? 256 : 0]) {
      g.fillStyle = `rgb(${168 * d | 0},${178 * d | 0},${186 * d | 0})`; g.fillRect(x + dx + 1.5, y + 1, 39.7, 29);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + dx + 3, y + 3, 36, 3); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + dx + 1.5, y + 25, 39.7, 5);
    }
  }
  return textur(c, true);
}
/** Alles Weiße in einem Bild, 4 × 2 Felder zu 256 Punkten: Putz, Fenster, Läden, Tür. Maße in Metern. */
const FELD = { putz: [0, 0, 3, 3], fenster: [1, 0, 1, 1.55], laden: [2, 0, 0.95, 1.98], tuer: [3, 0, 1.1, 2.15], giebel: [0, 1, 0.72, 0.8], keller: [1, 1, 0.87, 0.52], doppel: [2, 1, 1.15, 1.4], gaube: [3, 1, 1.0, 1.0] };
function hausBild() {
  const [c, g] = leinwand(1024, 512), r = zufall(3);
  const feld = (name, mal) => { const [i, j, b, h] = FELD[name]; g.save(); g.beginPath(); g.rect(i * 256, j * 256, 256, 256); g.clip(); mal((x, y, w, t, f) => { g.fillStyle = f; g.fillRect(i * 256 + x * 256 / b, j * 256 + y * 256 / h, w * 256 / b, t * 256 / h); }, b, h, i * 256, j * 256); g.restore(); };
  const glas = (x0, y0, b, h, mal, X, Y, W, HH) => {                      // Himmel im oberen Teil, unten spiegeln sich dunkle Büsche
    const v = g.createLinearGradient(0, Y, 0, Y + HH); v.addColorStop(0, '#d9e7f5'); v.addColorStop(0.45, '#c0d2e5'); v.addColorStop(0.68, '#93a8bb'); v.addColorStop(1, '#6a7d8b');
    g.fillStyle = v; g.fillRect(X, Y, W, HH); mal(x0, y0, b, 0.025, 'rgba(0,0,0,0.35)'); mal(x0, y0, 0.018, h, 'rgba(0,0,0,0.22)');
  };
  const scheibe = (mal, x0, y0, b, h, ox, oy, sx, sy) => {
    glas(x0, y0, b, h, mal, ox + x0 * sx, oy + y0 * sy, b * sx, h * sy);
    for (let k = 0; k < 60; k++) { const t = r(); mal(x0 + r() * b * 0.92, y0 + h * (0.98 - t * t * 0.42), b * (0.03 + r() * 0.05), h * 0.02, `rgba(${62 + r() * 34 | 0},${80 + r() * 34 | 0},${64 + r() * 24 | 0},0.34)`); }
    mal(x0 + b * 0.1, y0 + h * 0.06, b * 0.1, h * 0.36, 'rgba(255,255,255,0.10)');
  };
  feld('putz', (mal) => {
    mal(0, 0, 3, 3, '#f5f5f2');
    for (let k = 0; k < 2600; k++) mal(r() * 3 - 0.02, r() * 3 - 0.02, 0.02 + r() * 0.05, 0.02 + r() * 0.05, r() < 0.55 ? 'rgba(150,148,140,0.03)' : 'rgba(255,255,255,0.13)');
  });
  const fensterRahmen = (name, fluegel, sturz) => feld(name, (mal, b, h, ox, oy) => {
    const sx = 256 / b, sy = 256 / h, R = 0.065;
    mal(0, 0, b, h, '#f7f8f7'); if (sturz) { mal(0, 0, b, sturz, '#b7b29b'); mal(0, sturz, b, 0.03, 'rgba(0,0,0,0.30)'); }
    const w = (b - 2 * R) / fluegel;
    for (let i = 0; i < fluegel; i++) scheibe(mal, R + i * w + (i ? 0.045 : 0), sturz + R, w - (fluegel > 1 ? 0.045 : 0), h - sturz - 2 * R, ox, oy, sx, sy);
    mal(0, h - 0.02, b, 0.02, 'rgba(0,0,0,0.12)'); mal(0, 0, 0.012, h, 'rgba(0,0,0,0.18)'); mal(b - 0.012, 0, 0.012, h, 'rgba(0,0,0,0.12)');
  });
  fensterRahmen('fenster', 1, 0.1); fensterRahmen('doppel', 2, 0.09); fensterRahmen('gaube', 2, 0); fensterRahmen('keller', 2, 0);
  feld('laden', (mal, b, h) => {                                         // zwei geschlossene Klappläden mit Lamellen
    mal(0, 0, b, h, '#58625f');
    for (const x of [0.01, b / 2 + 0.005]) {
      const w = b / 2 - 0.015; mal(x, 0.01, w, h - 0.02, '#93a39f');
      for (const [y0, y1] of [[0.07, h * 0.47], [h * 0.53, h - 0.08]]) { mal(x + 0.055, y0, w - 0.11, y1 - y0, '#55615d'); for (let y = y0 + 0.012; y < y1 - 0.03; y += 0.058) { mal(x + 0.055, y, w - 0.11, 0.032, '#9fb0ab'); mal(x + 0.055, y, w - 0.11, 0.008, '#c0ccc8'); } }
      mal(x, 0.01, 0.01, h - 0.02, 'rgba(255,255,255,0.14)');
    }
  });
  feld('tuer', (mal, b, h, ox, oy) => {
    mal(0, 0, b, h, '#f3f3f0'); mal(0.08, 0.08, b - 0.16, h - 0.08, '#41524f'); mal(0.2, 0.22, b - 0.4, 0.86, '#2b3636'); scheibe(mal, 0.24, 0.26, b - 0.48, 0.78, ox, oy, 256 / b, 256 / h);
    for (const x of [0.24 + (b - 0.48) / 3, 0.24 + (b - 0.48) * 2 / 3]) mal(x - 0.012, 0.26, 0.024, 0.78, '#41524f'); mal(0.24, 0.64, b - 0.48, 0.024, '#41524f');
    mal(0.2, 1.24, b - 0.4, 0.72, '#374643'); mal(0.23, 1.27, b - 0.46, 0.66, '#4a5d59'); mal(b - 0.2, 1.1, 0.04, 0.16, '#c9cdca'); mal(0, 0, b, 0.03, 'rgba(0,0,0,0.25)');
  });
  feld('giebel', (mal, b, h) => {                                        // Rollladen ist unten
    mal(0, 0, b, h, '#e4e6e4'); mal(0, 0, b, 0.03, 'rgba(0,0,0,0.35)'); mal(0.06, 0.06, b - 0.14, h - 0.1, '#c3cbd2'); for (let y = 0.1; y < h - 0.06; y += 0.045) mal(0.06, y, b - 0.14, 0.008, 'rgba(70,80,92,0.28)'); mal(0.06, 0.06, 0.02, h - 0.1, 'rgba(0,0,0,0.2)');
  });
  return textur(c, false);
}

// ---------- Bauen ----------
export function villaHaus(K, stein, MAUER) {
  const dach = new Teil(), schiefer = new Teil(), weiss = new Teil(), r = zufall(351);
  const W = farbe('#ffffff'), PUTZ = farbe('#ffffff').multiplyScalar(1.12), RINNE = farbe('#7f8878'), BANK = farbe('#43474c'), CREME = farbe('#d9d5c4'), DUNKEL = farbe('#3a3e42'), EISEN = farbe('#25282b'), SAND = farbe('#c6b08c'), WEISS = farbe('#eeefed');

  /** Rechteckiges oder vieleckiges Stück Wand (Punkte [s, y] in Metern) in Putzfeldern von 3 m; ort(s, y) → Punkt */
  const kappen = (poly, k, w, s) => {
    const o = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], pin = s * p[k] <= s * w, qin = s * q[k] <= s * w;
      if (pin) o.push(p);
      if (pin !== qin) { const m = (w - p[k]) / (q[k] - p[k]); o.push([p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m]); }
    }
    return o;
  };
  const RAND = 2 / 256;
  const uvFeld = (name, a, b) => { const [i, j] = FELD[name], q = (t) => RAND + Math.min(1, Math.max(0, t)) * (1 - 2 * RAND); return [(i + q(a)) / 4, 1 - (j + 1 - q(b)) / 2]; };      // a nach rechts, b nach oben
  const putz = (poly, ort, n) => {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / 3); i * 3 < Math.max(...xs) - 1e-6; i++) for (let j = Math.floor(Math.min(...ys) / 3); j * 3 < Math.max(...ys) - 1e-6; j++) {
      const q = kappen(kappen(kappen(kappen(poly, 0, i * 3, -1), 0, i * 3 + 3, 1), 1, j * 3, -1), 1, j * 3 + 3, 1).filter((p, k, L) => { const z = L[(k + 1) % L.length]; return Math.abs(p[0] - z[0]) + Math.abs(p[1] - z[1]) > 1e-5; });
      if (q.length < 3) continue;
      for (const t of THREE.ShapeUtils.triangulateShape(q.map(([a, b]) => new THREE.Vector2(a, b)), [])) { const [a, b, c] = t.map((k) => q[k]), u = (p) => uvFeld('putz', p[0] / 3 - i, p[1] / 3 - j); weiss.tri(ort(...a), ort(...b), ort(...c), n, PUTZ, u(a), u(b), u(c)); }
    }
  };
  /** Wand von a nach b (je [u, v]) zwischen den Höhen y0 und y1, außen liegt rechts von a → b (von oben gesehen) */
  const laenge = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const quer = (a, b) => { const l = laenge(a, b); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };       // Richtung nach außen in (u, v)
  const putzWand = (a, b, y0, y1) => { const l = laenge(a, b), q = quer(a, b); putz([[0, y0], [l, y0], [l, y1], [0, y1]], (s, y) => P(a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l, y), N(...q)); };
  const steinWand = (a, b, y0, y1, versatz = 0) => { const l = laenge(a, b), s = versatz / MAUER, e = s + l / MAUER; stein.quad(P(...a, y0), P(...b, y0), P(...b, y1), P(...a, y1), N(...quer(a, b)), farbe('#fff2e2'), [s, y0 / MAUER], [e, y0 / MAUER], [e, y1 / MAUER], [s, y1 / MAUER]); };
  /** Bild aus FELD auf ein Rechteck: Mitte [u, v] an der Wand, a → b gibt die Richtung, vor = Abstand vor der Wand */
  const tafel = (name, mitte, richtung, y0, b = FELD[name][2], h = FELD[name][3], vor = 0.012) => {
    const l = Math.hypot(...richtung), t = [richtung[0] / l, richtung[1] / l], q = [t[1], -t[0]], E = (s, y) => P(mitte[0] + t[0] * s + q[0] * vor, mitte[1] + t[1] * s + q[1] * vor, y);
    weiss.quad(E(-b / 2, y0), E(b / 2, y0), E(b / 2, y0 + h), E(-b / 2, y0 + h), N(...q), W, uvFeld(name, 0, 0), uvFeld(name, 1, 0), uvFeld(name, 1, 1), uvFeld(name, 0, 1));
    return { E: (s, o, y) => P(mitte[0] + t[0] * s + q[0] * o, mitte[1] + t[1] * s + q[1] * o, y), b, h, y0 };
  };
  const bank = (f, dick = 0.09, tief = 0.15, col = BANK) => K.balken(f.E(-f.b / 2 - 0.09, tief / 2 - 0.02, f.y0 - dick / 2 - 0.02), f.E(f.b / 2 + 0.09, tief / 2 - 0.02, f.y0 - dick / 2 - 0.02), tief, dick, col);
  /** Dachfläche: Bild waagerecht entlang der Traufe, senkrecht die Schräge hinauf */
  const flaeche = (teil, ecken, n, mass, col = W) => {
    const l = Math.hypot(n[0], n[2]) || 1, h = [n[2] / l, 0, -n[0] / l], s = [n[1] * h[2] - n[2] * h[1], n[2] * h[0] - n[0] * h[2], n[0] * h[1] - n[1] * h[0]], k = s[1] < 0 ? -1 : 1;
    const uv = (p) => [(p[0] * h[0] + p[1] * h[1] + p[2] * h[2]) / mass[0], k * (p[0] * s[0] + p[1] * s[1] + p[2] * s[2]) / mass[1]];
    for (let i = 1; i + 1 < ecken.length; i++) teil.tri(ecken[0], ecken[i], ecken[i + 1], n, col, uv(ecken[0]), uv(ecken[i]), uv(ecken[i + 1]));
  };
  const nachAussen = (a, b, c, wie) => { const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1, s = n[0] * wie[0] + n[1] * wie[1] + n[2] * wie[2] < 0 ? -1 : 1; return n.map((v) => s * v / l); };
  const ziegel = (ecken, wie) => flaeche(dach, ecken, nachAussen(ecken[0], ecken[1], ecken[2], wie), PFANNE);
  const platte = (ecken, wie, col = W) => flaeche(schiefer, ecken, nachAussen(ecken[0], ecken[1], ecken[2], wie), [SCHIEFER, SCHIEFER], col);

  // ---- Erker: gerade Seiten, vorne ein Bogen; Fenster sitzen auf den drei geraden Stücken des Bogens ----
  const EM = [5.41, 0.729], ER = 3.474, EW = [-43.5, -38, -32.2, -17.8, -11.7, -5.7, 8.7, 15.2, 21.8, 36.2, 40, 43.5], EL = 3.018, EE = 7.803;
  const erker = (aus) => {
    const q = EW.map((w, i) => { const e = i === 0 || i === EW.length - 1, a = w * Math.PI / 180; if (!e) return [EM[0] + Math.sin(a) * (ER + aus), EM[1] - Math.cos(a) * (ER + aus)]; const s = Math.sign(w), k = 66.75 * Math.PI / 180, l = aus / Math.cos(23.25 * Math.PI / 180); return [EM[0] + Math.sin(a) * ER + s * Math.sin(k) * l, EM[1] - Math.cos(a) * ER - Math.cos(k) * l]; });
    return [[EL - aus, 0], ...q, [EE + aus, 0]];
  };
  const entlang = (ring, f) => { let s = 0; for (let i = 0; i + 1 < ring.length; i++) { f(ring[i], ring[i + 1], s, i); s += laenge(ring[i], ring[i + 1]); } return s; };
  const E0 = erker(0), ES = erker(0.05);
  entlang(ES, (a, b, s) => steinWand(a, b, UNTEN, SOCKEL, s));
  entlang(E0, (a, b) => putzWand(a, b, SOCKEL, 5.95));
  ES.forEach((p, i) => { if (i + 1 < ES.length) K.quad(P(...p, SOCKEL), P(...ES[i + 1], SOCKEL), P(...E0[i + 1], SOCKEL + 0.05), P(...E0[i], SOCKEL + 0.05), [0, 1, 0], SAND); });
  { // Gesims mit Schiefer, Kante, Boden und Geländer des Balkons
    const stufen = [[0, 5.9], [0.13, 5.97], [0.3, 6.18]].map(([o, y]) => [erker(o), y]), rand = erker(0.34), oben = 6.29;
    for (let k = 0; k + 1 < stufen.length; k++) { const [R0, y0] = stufen[k], [R1, y1] = stufen[k + 1]; for (let i = 0; i + 1 < R0.length; i++) platte([P(...R0[i], y0), P(...R0[i + 1], y0), P(...R1[i + 1], y1), P(...R1[i], y1)], N(...quer(R0[i], R0[i + 1]), -0.6), farbe('#d6dade')); }
    entlang(rand, (a, b) => { K.quad(P(...a, 6.15), P(...b, 6.15), P(...b, oben + 0.03), P(...a, oben + 0.03), N(...quer(a, b)), RINNE); });
    const innen = erker(0.24); for (let i = 0; i + 1 < rand.length; i++) { K.quad(P(...rand[i], oben + 0.03), P(...rand[i + 1], oben + 0.03), P(...innen[i + 1], oben + 0.03), P(...innen[i], oben + 0.03), [0, 1, 0], RINNE); K.quad(P(...rand[i], 6.15), P(...rand[i + 1], 6.15), P(...stufen[2][0][i + 1], 6.15), P(...stufen[2][0][i], 6.15), [0, -1, 0], DUNKEL); }
    for (let i = 1; i + 1 < rand.length; i++) K.tri(P(...rand[0], oben), P(...rand[i], oben), P(...rand[i + 1], oben), [0, 1, 0], farbe('#7b7770'));
    const G = erker(0.2), H = 7.33;
    for (const [y, w, d] of [[H, 0.045, 0.022], [H - 0.11, 0.02, 0.014], [6.42, 0.022, 0.014]]) entlang(G, (a, b) => K.balken(P(...a, y), P(...b, y), w, d, EISEN));
    entlang(G, (a, b) => { const l = laenge(a, b), n = Math.max(1, Math.round(l / 0.125)); for (let i = 0; i < n; i++) { const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], fest = i === 0; K.stange(P(...p, fest ? 6.29 : 6.42), P(...p, H), fest ? 0.014 : 0.0065, EISEN, { n: fest ? 5 : 3, enden: false }); } });
  }
  for (const w of [-25, 1.5, 29]) {
    const a = w * Math.PI / 180, d = ER * Math.cos(7.2 * Math.PI / 180), m = [EM[0] + Math.sin(a) * d, EM[1] - Math.cos(a) * d], t = [-Math.cos(a), -Math.sin(a)];
    bank(tafel('fenster', m, t.map((v) => -v), 3.8, 0.87));
    if (w === 1.5) bank(tafel('keller', [m[0], m[1] - 0.05], t.map((v) => -v), 1.99), 0.08, 0.12, farbe('#b9ab92'));
  }
  for (const [u, s] of [[EL, -1], [EE, 1]]) bank(tafel('fenster', [u, -0.92], [0, s], 3.8, 0.8));

  // ---- Wände: Bruchsteinsockel, Putz, Giebel ----
  const ECKEN = [[0, 0], [BREIT, 0], [BREIT, VOR_V], [VOR_U, VOR_V], [VOR_U, TIEF], [0, TIEF]];
  const seiten = [[[0, 0], [EL, 0]], [[EE, 0], [BREIT, 0]], ...ECKEN.slice(1).map((p, i) => [p, ECKEN[(i + 2) % 6]])];
  let weg = 0;
  for (const [a, b] of seiten) {
    const q = quer(a, b), v = (p) => [p[0] + q[0] * 0.05, p[1] + q[1] * 0.05], l = laenge(a, b), t = [(b[0] - a[0]) / l * 0.05, (b[1] - a[1]) / l * 0.05];
    const a1 = [v(a)[0] - t[0], v(a)[1] - t[1]], b1 = [v(b)[0] + t[0], v(b)[1] + t[1]];
    steinWand(a1, b1, UNTEN, SOCKEL, weg); weg += l;
    K.quad(P(...a1, SOCKEL), P(...b1, SOCKEL), P(...b, SOCKEL + 0.05), P(...a, SOCKEL + 0.05), [0, 1, 0], SAND);
    putzWand(a, b, SOCKEL, WAND + 0.05);
  }
  putzWand([EL, 0], [EE, 0], 5.9, WAND + 0.001);
  putz([...GY.slice(0, 4).map((y, i) => [M + GI[i], y]), [M + GI[4], 10.93], [M - GI[4], 10.93], ...GY.slice(0, 4).map((y, i) => [M - GI[i], y]).reverse()], (u, y) => P(u, 0, y), N(0, -1));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {                                          // Schieferrand, nach außen etwas zurück
      const yi = (k) => (k === 4 ? 10.93 : GY[k]);
      platte([P(M + s * GI[i], 0, yi(i)), P(M + s * GA[i], 0.14, GY[i]), P(M + s * GA[i + 1], 0.14, GY[i + 1]), P(M + s * GI[i + 1], 0, yi(i + 1))], N(s * 0.32, -1), farbe('#f0f2f4'));
      K.balken(P(M + s * (GA[i] + 0.01), 0.13, GY[i]), P(M + s * (GA[i + 1] + 0.01), 0.13, GY[i + 1]), 0.04, 0.05, farbe('#6c757c'));
    }
    // Wange zwischen der vorstehenden Mansarde und dem Giebel
    const F = [[-0.2, 6.6], [0, 6.95], [0.14, 7.5]].map(([v, y]) => P(M + s * aussen(y), v, y)), fuss = P(M + s * aussen(6.6), 0.14, 6.6);
    platte([fuss, F[0], F[1]], N(-s, -0.4)); platte([fuss, F[1], F[2]], N(-s, -0.4));
  }
  platte([P(M - GI[4], 0, 10.93), P(M + GI[4], 0, 10.93), P(M + GA[4], 0, 11.02), P(M - GA[4], 0, 11.02)], N(0, -1), farbe('#f0f2f4'));

  // ---- Fenster und Läden ----
  bank(tafel('fenster', [1.53, 0], [1, 0], 3.8)); bank(tafel('fenster', [9.4, 0], [1, 0], 3.8)); bank(tafel('keller', [9.4, -0.05], [1, 0], 1.99), 0.08, 0.12, farbe('#b9ab92'));
  for (const u of [4.77, 6.4]) { const f = tafel('laden', [u, 0], [1, 0], 6.31, 0.94, 2.25, 0.045); K.balken(f.E(-0.5, 0.03, 8.59), f.E(0.5, 0.03, 8.59), 0.09, 0.07, farbe('#6f7a66')); }
  { const f = tafel('giebel', [M + 0.02, 0], [1, 0], 9.55, 0.68, 0.75); K.balken(f.E(-0.43, 0.02, 9.47), f.E(0.43, 0.02, 9.47), 0.13, 0.13, farbe('#8b8d86')); K.balken(f.E(-0.38, 0.01, 10.38), f.E(0.36, 0.01, 10.38), 0.06, 0.16, farbe('#a5a698')); K.balken(P(M + 0.06, -0.05, 10.64), P(M + 0.06, -0.05, 10.8), 0.1, 0.1, farbe('#e08a2e')); }
  for (const [v, name] of [[1.26, 'doppel'], [4.54, 'doppel'], [8.2, 'doppel']]) bank(tafel(name, [0, v], [0, -1], 3.8));
  bank(tafel('fenster', [0, 6.75], [0, -1], 3.9, 0.75, 1.2)); bank(tafel('doppel', [BREIT, 2.2], [0, 1], 3.8)); bank(tafel('doppel', [VOR_U, 7.9], [0, 1], 3.8));

  // ---- Haustür an der Ostseite: am Ende des Gartenwegs, eine Stufe, kleines Dach ----
  {
    const y = 1.98, f = tafel('tuer', [VOR_U, 5.4], [0, 1], y, 1.1, 2.15, 0.07), S = farbe('#b3aa98');
    K.balken(f.E(-0.72, 0.03, y + 1.06), f.E(-0.58, 0.03, y + 1.06), 0.1, 2.3, S); K.balken(f.E(0.58, 0.03, y + 1.06), f.E(0.72, 0.03, y + 1.06), 0.1, 2.3, S); K.balken(f.E(-0.72, 0.03, y + 2.24), f.E(0.72, 0.03, y + 2.24), 0.1, 0.18, S);
    K.balken(f.E(-0.85, 0.4, y - 0.2), f.E(0.85, 0.4, y - 0.2), 0.8, 0.38, S); K.balken(f.E(-1.0, 0.95, y - 0.36), f.E(1.0, 0.95, y - 0.36), 0.5, 0.36, S);
    ziegel([f.E(-1.0, 1.0, y + 2.62), f.E(1.0, 1.0, y + 2.62), f.E(1.0, 0, y + 3.02), f.E(-1.0, 0, y + 3.02)], [0, 1, 0]);
    K.quad(f.E(-1.0, 1.0, y + 2.56), f.E(1.0, 1.0, y + 2.56), f.E(1.0, 0, y + 2.96), f.E(-1.0, 0, y + 2.96), [0, -1, 0], WEISS); K.balken(f.E(-1.02, 1.02, y + 2.57), f.E(1.02, 1.02, y + 2.57), 0.08, 0.09, RINNE);
    for (const s of [-0.95, 0.95]) { K.balken(f.E(s, 0.02, y + 2.3), f.E(s, 0.02, y + 2.98), 0.08, 0.08, WEISS); K.balken(f.E(s, 0.04, y + 2.34), f.E(s, 0.86, y + 2.62), 0.07, 0.07, WEISS); }
  }

  // ---- Mansarde: vier Schrägen mit Knick, vorne für den Giebel ausgeschnitten ----
  for (let i = 0; i + 1 < PROFIL.length; i++) {
    const [o0, y0] = PROFIL[i], [o1, y1] = PROFIL[i + 1], h = y1 - y0, o = o0 - o1;
    ziegel([P(-o0, -o0, y0), P(M - aussen(y0), -o0, y0), P(M - aussen(y1), -o1, y1), P(-o1, -o1, y1)], N(0, -h, o));
    ziegel([P(M + aussen(y0), -o0, y0), P(BREIT + o0, -o0, y0), P(BREIT + o1, -o1, y1), P(M + aussen(y1), -o1, y1)], N(0, -h, o));
    ziegel([P(-o0, -o0, y0), P(-o0, TIEF + o0, y0), P(-o1, TIEF + o1, y1), P(-o1, -o1, y1)], N(-h, 0, o));
    ziegel([P(-o0, TIEF + o0, y0), P(BREIT + o0, TIEF + o0, y0), P(BREIT + o1, TIEF + o1, y1), P(-o1, TIEF + o1, y1)], N(0, h, o));
    ziegel([P(BREIT + o0, -o0, y0), P(BREIT + o0, VOR_V + 0.6, y0), P(BREIT + o1, VOR_V + 0.6, y1), P(BREIT + o1, -o1, y1)], N(h, 0, o));
    // Vorsprung hinten rechts: seine Traufe liegt tiefer
    const yo = Math.min(y1, 8.44), oo = ueber(yo); if (yo <= y0) continue;
    ziegel([P(VOR_U + o0, VOR_V - o0, y0), P(VOR_U + o0, TIEF + o0, y0), P(VOR_U + oo, TIEF + oo, yo), P(VOR_U + oo, VOR_V - oo, yo)], N(h, 0, o));
    ziegel([P(BREIT - 0.6, VOR_V - o0, y0), P(VOR_U + o0, VOR_V - o0, y0), P(VOR_U + oo, VOR_V - oo, yo), P(BREIT - 0.6, VOR_V - oo, yo)], N(0, -h, o));
    ziegel([P(BREIT - 0.6, TIEF + o0, y0), P(VOR_U + o0, TIEF + o0, y0), P(VOR_U + oo, TIEF + oo, yo), P(BREIT - 0.6, TIEF + oo, yo)], N(0, h, o));
  }
  // ---- Oberes Dach: Walm auf dem Knick ----
  const k = -TRAUF, SO = (FIRSTH - KNICK) / (BREIT - k - FIRST[1][0]), tiefer = KNICK - (VOR_U - BREIT) * SO, R1 = P(...FIRST[0], FIRSTH), R2 = P(...FIRST[1], FIRSTH);
  ziegel([P(k, k, KNICK), P(BREIT - k, k, KNICK), R2, R1], N(0, -1, 1)); ziegel([P(k, TIEF - k, KNICK), P(k, k, KNICK), R1], N(-1, 0, 1)); ziegel([P(BREIT - k, TIEF - k, KNICK), P(k, TIEF - k, KNICK), R1, R2], N(0, 1, 1));
  ziegel([R2, P(BREIT - k, k, KNICK), P(BREIT - k, VOR_V + k, KNICK), P(BREIT - k, TIEF - k, KNICK)], N(1, 0, 1)); ziegel([P(BREIT - k, VOR_V + k, KNICK), P(VOR_U - k, VOR_V + k, tiefer), P(VOR_U - k, TIEF - k, tiefer), P(BREIT - k, TIEF - k, KNICK)], N(1, 0, 1));
  K.tri(P(BREIT - k, TIEF - k, KNICK), P(VOR_U - k, TIEF - k, tiefer), P(BREIT - k, TIEF - k, tiefer - 0.1), N(0, 1), DUNKEL); K.tri(P(BREIT - k, VOR_V + k, KNICK), P(VOR_U - k, VOR_V + k, tiefer), P(BREIT - k, VOR_V + k, tiefer - 0.1), N(0, -1), DUNKEL);
  const FIRSTZ = farbe('#6e6660'), grat = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / 0.4)); for (let i = 0; i < n; i++) { const q = (t) => a.map((v, j) => v + (b[j] - v) * t); K.stange(q(i / n), q((i + 0.94) / n), 0.095, FIRSTZ.clone().multiplyScalar(0.85 + r() * 0.3), { n: 6, r1: 0.082 }); } };
  grat(R1, R2); grat(P(k, k, KNICK + 0.02), R1); grat(P(k, TIEF - k, KNICK + 0.02), R1); grat(P(BREIT - k, TIEF - k, KNICK + 0.02), R2); grat(P(BREIT - k, k, KNICK + 0.02), R2);

  // ---- Dach des Giebels: steile Seiten bis ins Hauptdach, vorne kleiner Walm mit Gesims ----
  {
    const SV = (FIRSTH - KNICK) / (FIRST[0][1] - k), hinten = (y) => (y >= KNICK ? k + (y - KNICK) / SV : -ueber(y)) + 0.25, YF = 12.5, spitze = P(M, 1.5, YF);
    const pro = [[aussen(7.3), 7.3], [GA[1], GY[1]], [GA[2], GY[2]], [GA[3], GY[3]], [GA[4], GY[4]]];
    for (const s of [-1, 1]) {
      for (let i = 0; i + 1 < pro.length; i++) { const [w0, y0] = pro[i], [w1, y1] = pro[i + 1]; ziegel([P(M + s * w0, 0.12, y0), P(M + s * w1, 0.12, y1), P(M + s * w1, hinten(y1), y1), P(M + s * w0, hinten(y0), y0)], N(s, 0, 0.5)); }
      ziegel([P(M + s * 1.17, -0.28, 11.18), spitze, P(M, hinten(YF), YF), P(M + s * GA[4], hinten(GY[4]), GY[4])], N(s, 0, 0.6));
      K.balken(P(M + s * 1.19, -0.36, 11.13), P(M + s * 1.17, 0.25, 11.09), 0.11, 0.14, RINNE); grat(P(M + s * 1.16, -0.27, 11.22), spitze);
    }
    ziegel([P(M - 1.17, -0.28, 11.18), P(M + 1.17, -0.28, 11.18), spitze], N(0, -1, 1)); grat(spitze, P(M, hinten(YF), YF));
    K.balken(P(M - 1.24, -0.33, 11.14), P(M + 1.24, -0.33, 11.14), 0.13, 0.17, RINNE);
    K.quad(P(M - 1.17, 0.1, 11.02), P(M + 1.17, 0.1, 11.02), P(M + 1.17, -0.3, 11.06), P(M - 1.17, -0.3, 11.06), [0, -1, 0], farbe('#767f86'));
  }

  // ---- Rinnen, Traufkästen, Fallrohre ----
  const rinne = (a, b, y, col = RINNE, w = 0.12, h = 0.11) => K.balken(P(...a, y), P(...b, y), w, h, col);
  {
    const o = 0.24, y = 6.56, u = 0.2, unten = 6.53;
    rinne([-o - 0.06, -o], [M - aussen(6.5) + 0.08, -o], y); rinne([M + aussen(6.5) - 0.08, -o], [BREIT + o + 0.06, -o], y); rinne([-o, -o], [-o, TIEF + o], y); rinne([-o, TIEF + o], [VOR_U + o, TIEF + o], y); rinne([BREIT + o, -o], [BREIT + o, VOR_V - o], y); rinne([VOR_U + o, VOR_V - o], [VOR_U + o, TIEF + o], y); rinne([BREIT + o, VOR_V - o], [VOR_U + o, VOR_V - o], y);
    for (const [a, b, c, d] of [[[-u, -u], [M - aussen(6.5), -u], [M - aussen(6.5), 0], [-u, 0]], [[M + aussen(6.5), -u], [BREIT + u, -u], [BREIT + u, 0], [M + aussen(6.5), 0]], [[-u, 0], [0, 0], [0, TIEF], [-u, TIEF]], [[-u, TIEF], [VOR_U + u, TIEF], [VOR_U + u, TIEF + u], [-u, TIEF + u]], [[BREIT, 0], [BREIT + u, 0], [BREIT + u, VOR_V], [BREIT, VOR_V]], [[VOR_U, VOR_V - u], [VOR_U + u, VOR_V - u], [VOR_U + u, TIEF], [VOR_U, TIEF]]]) K.quad(P(...a, unten), P(...b, unten), P(...c, unten), P(...d, unten), [0, -1, 0], WEISS);
    const g = k - 0.12, z = KNICK - 0.03, s0 = M - aussen(KNICK) - 0.04, s1 = M + aussen(KNICK) + 0.04, e = k + 0.02, tz = tiefer - 0.03;
    for (const [a, b, h] of [[[g - 0.06, g], [s0, g], z], [[s1, g], [BREIT - g + 0.06, g], z], [[g, g], [g, TIEF - g], z], [[g, TIEF - g], [BREIT - g, TIEF - g], z], [[BREIT - g, g], [BREIT - g, VOR_V + k], z], [[VOR_U - g, VOR_V + k], [VOR_U - g, TIEF - g], tz]]) rinne(a, b, h);
    for (const [a, b, h] of [[[e, e], [s0, e], z], [[s1, e], [BREIT - e, e], z], [[e, e], [e, TIEF - e], z], [[e, TIEF - e], [BREIT - e, TIEF - e], z], [[BREIT - e, e], [BREIT - e, VOR_V + k], z], [[VOR_U - e, VOR_V + k], [VOR_U - e, TIEF - e], tz]]) rinne(a, b, h - 0.1, CREME, 0.12, 0.1);
    for (const [u0, s] of [[0, -1], [BREIT, 1]]) K.zug([P(u0 + s * 0.23, -0.21, 6.5), P(u0 + s * 0.18, -0.08, 6.34), P(u0 + s * 0.09, 0.16, 6.15), P(u0 + s * 0.09, 0.16, 1.0)], 0.042, RINNE, { n: 7 });
  }

  // ---- Gauben in der Mansarde (Westen, Norden, Osten) ----
  const gaube = (ort, n, breit = 1.35, oben = 8.52) => {                 // ort(s, o, y): s entlang der Wand, o = Überstand; n = nach außen in (u, v)
    const y0 = 7.12, b = breit / 2, v = 0.06, E = (s, o, y) => P(...ort(s, o), y);
    platte([E(-b, v, y0), E(b, v, y0), E(b, v, oben), E(-b, v, oben)], N(...n));
    for (const s of [-1, 1]) platte([E(s * b, v, y0), E(s * b, v, oben), E(s * b, -0.5, oben + 0.2), E(s * b, ueber(8.0) - 0.05, 8.0), E(s * b, ueber(7.4) - 0.05, 7.4)], N(ort(s, 0)[0] - ort(0, 0)[0], ort(s, 0)[1] - ort(0, 0)[1]));
    const a = [E(-b - 0.1, v + 0.2, oben - 0.03), E(b + 0.1, v + 0.2, oben - 0.03), E(b + 0.1, -0.62, oben + 0.3), E(-b - 0.1, -0.62, oben + 0.3)];
    ziegel(a, [0, 1, 0]); K.quad(...a.map((p) => [p[0], p[1] - 0.05, p[2]]), [0, -1, 0], CREME); K.balken(E(-b - 0.12, v + 0.24, oben - 0.05), E(b + 0.12, v + 0.24, oben - 0.05), 0.1, 0.1, RINNE);
    const m = ort(0, v), t = [ort(1, 0)[0] - ort(0, 0)[0], ort(1, 0)[1] - ort(0, 0)[1]], f = tafel('gaube', m, t[1] * n[0] - t[0] * n[1] > 0 ? t : t.map((q) => -q), y0 + 0.2, breit - 0.3, 1.05); bank(f, 0.06, 0.1);
  };
  for (const v of [1.95, 7.0]) gaube((s, o) => [-o, v + s], [-1, 0]);
  for (const u of [4.6, 6.75]) gaube((s, o) => [u + s, TIEF + o], [0, 1], 1.5);
  gaube((s, o) => [BREIT + o, 2.1 + s], [1, 0]); gaube((s, o) => [VOR_U + o, 7.5 + s], [1, 0], 1.35, 8.38);

  // ---- Schornsteine ----
  for (const [u, v, b, t, o] of [[2.08, 4.39, 0.72, 0.75, 12.72], [9.32, 4.38, 0.76, 0.74, 12.24]]) {
    const c = P(u, v, 0), unten = 9.6; K.box(c[0], unten, c[2], b, o - unten - 0.24, t, ...T, farbe('#8d9296'));
    K.box(c[0], o - 0.24, c[2], b + 0.08, 0.24, t + 0.08, ...T, farbe('#33363a'));
  }

  const bilder = [pfannenBild(), schieferBild(), hausBild()], stoff = (map) => new THREE.MeshLambertMaterial({ map, vertexColors: true });
  return { teile: [[dach, stoff(bilder[0]), 'dach'], [schiefer, stoff(bilder[1]), 'schiefer'], [weiss, stoff(bilder[2]), 'haus']], bilder };
}
