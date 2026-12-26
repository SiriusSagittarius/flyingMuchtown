/**
 * Gemeinsame Teile für die Nordseite der Hauptstraße (ungerade Nummern, Goldschmiede Nr. 29 und ihre Nachbarn), nach Svens Fotos vom 25.12.2026
 * aus den Fenstern von Nr. 28. Die Fronten schauen nach Süden, s läuft also von Westen nach Osten.
 *   ADVENT           Kränze und Lichterketten von den Fotos; false nimmt sie überall heraus
 *   nordbilder       Wandbilder, die sich mehrere Häuser teilen (alter Schiefer)
 *   kranz, lichtband Maler für Kränze und Lichter
 *   nord(B)          Bauteile: kachel, fach, fugen, fang, poller, lichter, auslage, wuerfel, platte
 */
import { farbe, dunkler, xz } from './much-strasse.js?v=3';

export const ADVENT = true;
/** Wandbild, das sich aneinandersetzen lässt: Kachel KB × KH Meter, KR Rand ringsum, damit in der Ferne nichts vom Nachbarbild hineinläuft */
export const KB = 2.4, KH = 1.2, KR = 0.05;
export const kachelfeld = (ppm, kb = KB, kh = KH) => [kb + 2 * KR, kh + 2 * KR, ppm];

/** alter Schiefer in Bogenschnitt: Reihen von unten nach oben, in der Reihe von rechts nach links, jeder Stein deckt den rechten Nachbarn mit seinem runden Ende */
export const altdeutsch = (p, b, h, { reihen = 10, je = 20, farben, licht = 0.13, schatten = 0.5 } = {}) => {
  const t = KH / reihen, l = KB / je, mod = (a, m) => ((a % m) + m) % m, S = Array.from({ length: reihen }, () => ({ v: p.r() * l, st: Array.from({ length: je }, () => ({ f: farben[p.r() * farben.length | 0], z: [p.r(), p.r(), p.r(), p.r(), p.r()] })) }));
  p.R(0, 0, b, h, '#3c3e3f');
  for (let J = reihen + 1; J >= -2; J--) for (let I = je + 2; I >= -3; I--) {
    const R = S[mod(J, reihen)], { f, z } = R.st[mod(I, je)], X = KR + I * l + R.v, Y = KR + J * t; if (X > b + l || X + 2 * l < 0 || Y > h || Y + t < 0) continue;
    const c = z[0] * 0.012, stein = (d, e) => [[X - 0.03 + d, Y - 0.03 + e], [X + l + 0.03 + d, Y - 0.03 + e], [X + l + 0.036 + c + d, Y + t * 0.3 + e], [X + l + 0.026 + c + d, Y + t * 0.6 + e], [X + l + 0.002 + c + d, Y + t * 0.85 + e], [X + l * 0.7 + c + d, Y + t * 0.99 + e], [X + l * 0.45 + d, Y + t + e], [X - 0.03 + d, Y + t * (0.97 + z[1] * 0.03) + e]];
    p.V(stein(0.007, 0.009), `rgba(20,21,22,${schatten})`); p.V(stein(0, 0), f);
    p.V([[X + l * 0.1, Y + t * 0.15], [X + l * (0.5 + z[2] * 0.4), Y + t * 0.1], [X + l * 0.8, Y + t * 0.5], [X + l * 0.2, Y + t * (0.5 + z[3] * 0.3)]], z[4] < 0.5 ? 'rgba(255,252,244,0.05)' : 'rgba(14,16,18,0.08)');
    const q = stein(-0.004, -0.004); p.L([q[2], q[3], q[4], q[5], q[6]], 0.005, `rgba(236,236,228,${(licht * (0.5 + z[3])).toFixed(3)})`);
  }
};
/** ein langer Stein je Reihe mit rundem Ende rechts, für die Kanten neben Fenstern und an den Hausecken; links läuft der Rand unregelmäßig aus */
export const ortsteine = (p, b, h, { reihen = 10, farben } = {}) => {
  const t = KH / reihen, mod = (a, m) => ((a % m) + m) % m, S = Array.from({ length: reihen }, () => ({ f: farben[p.r() * farben.length | 0], a: p.r() * 0.06, z: p.r() })), e = b - KR; p.leer(0, 0, b, h);
  for (let J = reihen + 1; J >= -2; J--) {
    const { f, a, z } = S[mod(J, reihen)], Y = KR + J * t; if (Y > h || Y + t < 0) continue; const x0 = KR + a, w = (d, k) => [[x0 + d, Y - 0.02 + k], [e + d, Y - 0.02 + k], [e + d, Y + t * 0.35 + k], [e - 0.012 + d, Y + t * 0.68 + k], [e - 0.045 + d, Y + t * 0.93 + k], [e - 0.08 + d, Y + t + k], [x0 + 0.02 + d, Y + t + k], [x0 + d, Y + t * 0.8 + k]];
    p.V(w(0.0, 0.01), 'rgba(18,19,20,0.6)'); p.V(w(0, 0), f); p.R(x0 + 0.02, Y + t * (0.15 + z * 0.3), (e - x0) * 0.6, t * 0.2, z < 0.5 ? 'rgba(255,252,244,0.06)' : 'rgba(14,16,18,0.09)'); const q = w(-0.004, -0.004); p.L([q[2], q[3], q[4], q[5], q[6]], 0.005, 'rgba(236,236,228,0.16)');
  }
};
const ALT = ['#7a7979', '#807e7d', '#747475', '#86837f', '#6e7073', '#7d7b79', '#76777a', '#8a8683', '#737374', '#7a7a7b'];
export const nordbilder = {
  name: 'Bilder Nordseite', nord: true, umbauen: () => ({}), bauen() {},
  felder: { no_sf: kachelfeld(170), no_so: kachelfeld(170, 0.2) },
  malen(feld) { feld('no_sf', (p, b, h) => altdeutsch(p, b, h, { farben: ALT })); feld('no_so', (p, b, h) => ortsteine(p, b, h, { farben: ALT })); },
};

/** Kranz aus Tannengrün mit Lichtern; matt = hinter der Scheibe */
export const kranz = (p, x, y, rad, { dick = 0.045, lichter = 34, matt = 1 } = {}) => {
  if (!ADVENT) return; const gruen = ['#2f3d27', '#3d4d2e', '#26331f', '#4b5936', '#38452c'];
  if (matt === 1) for (let i = 0; i < 260; i++) { const w = p.r() * 6.283, q = rad + (p.r() - 0.5) * dick * 2.1; p.O(x + Math.cos(w) * q, y + Math.sin(w) * q, 0.026, 0.007, gruen[p.r() * 5 | 0], w + (p.r() - 0.5) * 2.4); } else for (let i = 0; i < 120; i++) { const w = p.r() * 6.283, q = rad + (p.r() - 0.5) * dick * 2; p.O(x + Math.cos(w) * q, y + Math.sin(w) * q, 0.024, 0.007, 'rgba(58,72,46,0.55)', w + (p.r() - 0.5) * 2); }
  for (let i = 0; i < lichter; i++) { const w = p.r() * 6.283, q = rad + (p.r() - 0.5) * dick * 1.7, a = x + Math.cos(w) * q, c = y + Math.sin(w) * q; p.O(a, c, 0.017, 0.017, 'rgba(255,170,70,0.45)'); p.O(a, c, 0.0075, 0.0075, matt === 1 ? '#ffe6a6' : '#f5c878'); }
};

export const nord = (B) => {
  const { K, r } = B, N = {}, k = (Q, s0, s1, y0, y1, o1, c, o0 = 0) => B.kasten(Q, s0, s1, y0, y1, o0, o1, c); N.k = k;
  const kappen = (poly, a, w, s) => { const aus = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], pin = s * p[a] <= s * w + 1e-9, qin = s * q[a] <= s * w + 1e-9; if (pin) aus.push(p); if (pin !== qin) { const m = (w - p[a]) / (q[a] - p[a]); aus.push([p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m]); } } return aus; };
  /** Wand aus einem Bild, das sich wiederholt: umriss [s0, s1, y0, y1] oder ein Vieleck ohne einspringende Ecken; jede Reihe ein Stück versetzt; kb, kh = Größe der Kachel */
  N.kachel = (Q, bild, umriss, { loch = [], o = 0, col = B.EINS, vs = 0, vy = 0, kb = KB, kh = KH, versatz = 0.83, spiegel = false, grund = null, fest = true } = {}) => {
    const rand = typeof umriss[0] === 'number' ? B.eck(...umriss) : umriss, S = rand.map((p) => p[0]), H = rand.map((p) => p[1]), [s0, s1, y0, y1] = [Math.min(...S), Math.max(...S), Math.min(...H), Math.max(...H)];
    const teilen = (a, e, m, v, mehr) => [...new Set([a, e, ...mehr, ...Array.from({ length: Math.ceil((e - a) / m) + 2 }, (_, i) => (Math.floor((a - v) / m) + i) * m + v)].filter((q) => q >= a && q <= e).map((q) => +q.toFixed(4)))].sort((p, q) => p - q), a0 = KR / (kb + 2 * KR), b0 = KR / (kh + 2 * KR), Y = teilen(y0, y1, kh, vy, loch.flatMap((l) => [l[2], l[3]]));
    for (let j = 0; j + 1 < Y.length; j++) {
      const u = Y[j], t = Y[j + 1], my = (u + t) / 2, z = Math.floor((my - vy) / kh), cy = z * kh + vy, v = vs + (((z % 3) + 3) % 3) * versatz, X = teilen(s0, s1, kb, v, loch.flatMap((l) => [l[0], l[1]])); if (t - u < 1e-3) continue;
      for (let i = 0; i + 1 < X.length; i++) {
        const a = X[i], e = X[i + 1], m = (a + e) / 2; if (e - a < 1e-3 || loch.some((l) => m > l[0] && m < l[1] && my > l[2] && my < l[3])) continue;
        const poly = kappen(kappen(kappen(kappen(rand, 0, a, -1), 0, e, 1), 1, u, -1), 1, t, 1); if (poly.length < 3) continue;
        const cs = Math.floor((m - v) / kb) * kb + v, U = ([s, y]) => { const f = (s - cs) / kb; return B.uv(bild, a0 + (1 - 2 * a0) * (spiegel ? 1 - f : f), b0 + (1 - 2 * b0) * (1 - (y - cy) / kh)); };
        for (let n = 1; n + 1 < poly.length; n++) B.S.bild.tri(Q.E(...poly[0], o), Q.E(...poly[n], o), Q.E(...poly[n + 1], o), Q.n, col, U(poly[0]), U(poly[n]), U(poly[n + 1]));
      }
    }
    if (grund) B.flaeche('K', Q, rand, { loch: loch.map((l) => B.eck(...l)), o: o - 0.03, col: grund }); if (fest) for (let i = 1; i + 1 < rand.length; i++) B.hart(Q.E(...rand[0], o), Q.E(...rand[i], o), Q.E(...rand[i + 1], o));
  };
  /** Fachwerk: Holz als Fläche mit Löchern, die weißen Felder (Vielecke) liegen `tief` dahinter; loch = Öffnungen für Fenster */
  N.fach = (Q, umriss, felder, { o = 0, tief = 0.014, holz, putz, loch = [], fest = true } = {}) => {
    const F = felder.map((f) => (f.reduce((s, a, i) => { const b = f[(i + 1) % f.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0 ? [...f].reverse() : f));
    B.flaeche('beton', Q, typeof umriss[0] === 'number' ? B.eck(...umriss) : umriss, { loch: [...F, ...loch.map((l) => (typeof l[0] === 'number' ? B.eck(...l) : l))], o, col: holz, fest });
    for (const f of F) { B.laibung(Q, f, o, o - tief, dunkler(holz, 1.15)); B.flaeche('putz', Q, f, { o: o - tief, col: putz }); }
  };
  /** waagerechte Fugen auf Höhen ys zwischen s0 und s1, Löcher [s0, s1, y0, y1] bleiben frei */
  N.fugen = (Q, s0, s1, ys, loch, col, { o = 0.004, h = 0.012 } = {}) => { for (const y of ys) { let s = s0; for (const [a, e] of [...loch.filter((l) => l[2] < y && l[3] > y - 0.001).sort((p, q) => p[0] - q[0]), [s1, s1]]) { if (a - s > 0.02) K.quad(Q.E(s, y, o), Q.E(a, y, o), Q.E(a, y + h, o), Q.E(s, y + h, o), Q.n, col); s = Math.max(s, e); } } };
  /** Schneefanggitter: h hoch, Stäbe alle d Meter, alle st Meter ein Halter, der nach hinten aufs Dach greift */
  N.fang = (Q, s0, s1, o, y, { h = 0.2, d = 0.1, st = 0.62, steig = 0.64, col = farbe('#4d5052') } = {}) => {
    for (const t of [0.06, 1]) K.balken(Q.E(s0, y + h * t, o), Q.E(s1, y + h * t, o), 0.01, 0.014, col); const n = Math.round((s1 - s0) / d), m = Math.max(1, Math.round((s1 - s0) / st));
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; K.balken(Q.E(s, y, o), Q.E(s, y + h, o), 0.01, 0.01, col); }
    for (let i = 0; i <= m; i++) { const s = s0 + 0.12 + (s1 - s0 - 0.24) * i / m; K.balken(Q.E(s, y - 0.02, o + 0.012), Q.E(s, y + h + 0.03, o + 0.012), 0.03, 0.014, col); K.balken(Q.E(s, y + h * 0.75, o), Q.E(s, y + 0.34 * steig, o - 0.34), 0.03, 0.016, col); }
  };
  /** rot-weißer Poller, g = Boden */
  N.poller = (x, z, g, { h = 0.92, rad = 0.038 } = {}) => { const W = farbe('#eceae6'), R = farbe('#c8372e'), q = [[-0.3, h - 0.5, W], [h - 0.5, h - 0.39, R], [h - 0.39, h - 0.19, W], [h - 0.19, h - 0.08, R], [h - 0.08, h, W]]; for (const [a, e, c] of q) K.stange([x, g + a, z], [x, g + e, z], rad, c, { n: 10 }); K.stange([x, g + h, z], [x, g + h + 0.025, z], rad, farbe('#b9b7b2'), { n: 10, r1: rad * 0.5 }); K.hindKreis(x, z, 0.06, g - 0.3, g + h, 0.3); };
  /** Lichterkette: Punkte entlang der Linie [[s, y], …], n Lichter, streu = Abweichung nach oben und unten */
  N.lichter = (Q, linie, n, { o = 0.05, streu = 0.03, g = 0.019 } = {}) => {
    if (!ADVENT) return; const l = []; let L = 0; for (let i = 0; i + 1 < linie.length; i++) { const w = Math.hypot(linie[i + 1][0] - linie[i][0], linie[i + 1][1] - linie[i][1]); l.push(w); L += w; }
    for (let i = 0; i < n; i++) { let t = (i + r() * 0.8) / n * L, j = 0; while (j + 1 < l.length && t > l[j]) t -= l[j++]; const f = Math.min(1, t / l[j]), a = linie[j], b = linie[j + 1], s = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f + (r() - 0.5) * 2 * streu, d = o + r() * 0.03; K.quad(Q.E(s - g / 2, y - g / 2, d), Q.E(s + g / 2, y - g / 2, d), Q.E(s + g / 2, y + g / 2, d), Q.E(s - g / 2, y + g / 2, d), Q.n, farbe(i % 3 ? '#ffcb74' : '#ffb045').multiplyScalar(2.1)); }
  };
  /** Schaukasten hinter Glas: Öffnung s0…s1, y0…y1, tief Meter; boden, wand = Farben, glas = Tönung der Scheibe (null = keine) */
  N.auslage = (Q, s0, s1, y0, y1, tief, { o = 0, boden = farbe('#dfe3df'), wand: w = farbe('#2b2f33'), decke = farbe('#1c1f22'), seite = dunkler(w, 0.85), glas = '#59666e', scheibe = 0.03 } = {}) => {
    const h = o - tief, neg = Q.t.map((c) => -c); B.flaeche('K', Q, B.eck(s0, s1, y0, y1), { o: h, col: w }); K.quad(Q.E(s0, y0, o), Q.E(s1, y0, o), Q.E(s1, y0, h), Q.E(s0, y0, h), B.AUF, boden); K.quad(Q.E(s0, y1, o), Q.E(s1, y1, o), Q.E(s1, y1, h), Q.E(s0, y1, h), B.RUNTER, decke);
    K.quad(Q.E(s0, y0, o), Q.E(s0, y0, h), Q.E(s0, y1, h), Q.E(s0, y1, o), Q.t, seite); K.quad(Q.E(s1, y0, h), Q.E(s1, y0, o), Q.E(s1, y1, o), Q.E(s1, y1, h), neg, seite); if (glas) B.S.glas.quad(Q.E(s0, y0, o - scheibe), Q.E(s1, y0, o - scheibe), Q.E(s1, y1, o - scheibe), Q.E(s0, y1, o - scheibe), Q.n, farbe(glas)); B.hart(Q.E(s0, y0, o), Q.E(s1, y0, o), Q.E(s1, y1, o), Q.E(s0, y1, o));
  };
  /** weißer Würfel mit Schmuck darauf: Mitte s, Boden y, Mitte o, Kante a, Höhe h */
  N.wuerfel = (Q, s, y, o, a, h, was = 0, col = farbe('#e6ebe4')) => { k(Q, s - a / 2, s + a / 2, y, y + h, o + a / 2, col, o - a / 2); const p = (u, d, v) => Q.E(s + u, y + h + v, o + d), D = farbe('#23262a'), M = farbe('#d9b866'); if (was === 1) { K.stange(p(0, 0, 0), p(0, 0, 0.07), 0.035, D, { n: 8, r1: 0.022 }); K.stange(p(0, 0, 0.07), p(0, 0, 0.095), 0.03, D, { n: 8 }); } if (was === 2) k(Q, s - a * 0.4, s + a * 0.4, y + h, y + h + 0.012, o + a * 0.4, D, o - a * 0.4); if (was === 3) K.stange(p(0, 0, 0.012), p(0, 0, 0.022), 0.045, M, { n: 10, r1: 0.03 }); };
  /** waagerechte oder senkrechte Fläche mit einem Bildausschnitt: vier Punkte, Normale, [a0, a1, b0, b1] = Anteile im Bild */
  N.platte = (bild, p, n, [a0, a1, b0, b1] = [0, 1, 0, 1], col = B.EINS, fest = true) => { B.S.bild.quad(...p, n, col, B.uv(bild, a0, b1), B.uv(bild, a1, b1), B.uv(bild, a1, b0), B.uv(bild, a0, b0)); if (fest) B.hart(...p); };
  return N;
};
export { farbe, dunkler, xz };
