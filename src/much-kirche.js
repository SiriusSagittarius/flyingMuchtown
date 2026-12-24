/**
 * Kirche St. Martinus in Much: alles, was nicht Dach und Wand ist – Fenster, Türen, Lisenen mit Rundbogenfries, rotes Gesims mit Rinne,
 * Strebepfeiler, Dachreiter. Nach zwei Straßenbildern von Sven und dem 3D-Modell vom Land (Maße auf etwa 10 cm genau, die Tür am südlichen
 * Vorbau ist geraten). Dächer und Wände stehen in buildings.json, die Kanten für Gesims und Rinne dort im Feld t (tools/kirche_bauen.py).
 * Gemalt wird in den Atlas von much-landmarks.js, gebaut in dessen Mesh: kein eigener Draw-Call.
 * Wände immer von außen gesehen von links (a) nach rechts (b), u = Meter ab a, d = Meter vor der Wand.
 */
const ROSA = '#d4856e', ROT = '#a94536', BEIGE = '#bfb9a6', WEISS = '#e6e2d9', GLAS = '#454e54';
export const KIRCHE_B = 512;                       // so breit ist der Streifen im Atlas, 1024 hoch
/** Kacheln im Streifen: [x, y, Breite, Höhe in Metern, Bildpunkte je Meter waagrecht, senkrecht] */
const K = {
  joch: [8, 8, 2.35, 2.79, 120, 120], ecke: [306, 8, 1.75, 2.79, 110, 120],
  gotik: [8, 359, 1.3, 5.2, 100, 100], stich: [154, 359, 1.3, 1.9, 120, 120], glocke: [326, 359, 0.6, 1.1, 110, 110],
  klein: [401, 359, 1.1, 1.3, 90, 90], schlitz: [401, 490, 0.35, 0.6, 90, 90], tuer: [154, 603, 2.1, 3.1, 110, 110],
  stein: [401, 625, 1.4, 9.5, 71, 40], kappe: [8, 895, 1, 0.4, 100, 100], rot: [8, 951, 1, 0.16, 100, 100], dunkel: [8, 983, 1, 0.16, 100, 100],
};

/** Umriss einer Öffnung um die Mitte 0, w breit, von y0 bis zum Scheitel y1: Rundbogen, Stichbogen, Spitzbogen oder eckig. */
function umriss(w, y0, y1, art, n = 8) {
  const p = [[-w / 2, y0], [w / 2, y0]], bogen = (cx, cy, r, a0, a1) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  if (art === 'rund') bogen(0, y1 - w / 2, w / 2, 0, Math.PI);
  else if (art === 'spitz') { bogen(-w / 2, y1 - w * 0.866, w, 0, Math.PI / 3); bogen(w / 2, y1 - w * 0.866, w, Math.PI * 2 / 3, Math.PI); }
  else if (art === 'stich') { const s = w * 0.16, r = (w * w / 4 + s * s) / (2 * s), a = Math.asin(w / 2 / r); bogen(0, y1 - r, r, Math.PI / 2 - a, Math.PI / 2 + a); }
  else p.push([w / 2, y1], [-w / 2, y1]);
  return p;
}

// ---------------------------------------------------------------------------------------------------------------
// Malen: jede Kachel in Metern, y nach oben
// ---------------------------------------------------------------------------------------------------------------
export function kircheMalen(g, x0, rnd) {
  const kachel = (name, fn) => {
    const [x, y, w, h, px, py] = K[name];
    g.save(); g.beginPath(); g.rect(x0 + x - 5, y - 5, w * px + 10, h * py + 10); g.clip();      // 5 Punkte Rand: kleine Bildstufen mischen Nachbarn
    g.translate(x0 + x, y + h * py); g.scale(px, -py); fn(w, h); g.restore();
  };
  const R = (a, b, c, d, f) => { g.fillStyle = f; g.fillRect(a, b, c - a, d - b); };
  const pfad = (p, x = 0) => { g.beginPath(); p.forEach(([u, v], i) => (i ? g.lineTo(x + u, v) : g.moveTo(x + u, v))); g.closePath(); };
  const voll = (p, x, f) => { g.fillStyle = f; pfad(p, x); g.fill(); };
  const linie = (a, b, c, d, f, b2) => { g.strokeStyle = f; g.lineWidth = b2; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  const koernung = (w, h, n, a) => { for (let i = 0; i < n; i++) R(...((x, y, s) => [x, y, x + s, y + s])(rnd() * w, rnd() * h, 0.01 + rnd() * 0.02), rnd() < 0.5 ? `rgba(60,20,10,${a * rnd()})` : `rgba(255,235,220,${a * rnd()})`); };
  /** Glas mit Sprossengitter: dunkel, oben etwas Himmel */
  const glas = (p, x, y0, y1, dx, dy, w, stab = 'rgba(20,24,27,0.75)', dick = 0.016) => {
    const v = g.createLinearGradient(0, y1, 0, y0); v.addColorStop(0, '#5d6a72'); v.addColorStop(0.35, GLAS); v.addColorStop(1, '#2c3338');
    voll(p, x, v); g.save(); pfad(p, x); g.clip();
    for (let i = 0; i < 14; i++) R(...((a, b) => [a, b, a + dx, b + dy])(x - w / 2 + Math.floor(rnd() * w / dx) * dx, y0 + Math.floor(rnd() * (y1 - y0) / dy) * dy), `rgba(150,170,175,${rnd() * 0.16})`);
    for (let u = -w / 2 + dx; u < w / 2 - 0.02; u += dx) linie(x + u, y0, x + u, y1, stab, dick);
    for (let v2 = y0 + dy; v2 < y1; v2 += dy) linie(x - w / 2, v2, x + w / 2, v2, stab, dick);
    g.restore();
  };
  /** tiefe weiße Leibung zwischen Rand und Glas: Seiten hell, oben im Schatten, unten schräge Sohlbank */
  const leibung = (x, w, y0, y1, art, wi, yi) => {
    const p = umriss(w, y0, y1, art, 14); voll(p, x, WEISS); g.save(); pfad(p, x); g.clip();
    const v = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); v.addColorStop(0, 'rgba(110,104,96,0.10)'); v.addColorStop((w - wi) / 2 / w, 'rgba(110,104,96,0.42)'); v.addColorStop(1 - (w - wi) / 2 / w, 'rgba(110,104,96,0.30)'); v.addColorStop(1, 'rgba(110,104,96,0)');
    g.fillStyle = v; g.fillRect(x - w / 2, y0, w, y1 - y0);
    const o = g.createLinearGradient(0, y1, 0, y1 - w * 0.55); o.addColorStop(0, 'rgba(90,84,78,0.5)'); o.addColorStop(1, 'rgba(90,84,78,0)'); g.fillStyle = o; g.fillRect(x - w / 2, y1 - w, w, w);
    voll([[-w / 2, y0], [w / 2, y0], [wi / 2, yi], [-wi / 2, yi]], x, '#d8d3c7'); g.restore();
  };

  // ---------- Obergaden: ein Joch mit halben Lisenen links und rechts, Fries und Fenster ----------
  const fries = (a, b, n) => {                     // von a bis b mit n Bögen; darüber beige bis unters Gesims
    const t = (b - a) / n, r = t * 0.41; R(a, 2.22 + r * 0.4, b, 2.95, BEIGE);
    for (let i = 0; i < n; i++) { const m = a + t * (i + 0.5); voll([[-r, 2.1], [r, 2.1], ...umriss(2 * r, 2.2, 2.24 + r, 'rund', 12).slice(2)], m, ROSA); }
    g.strokeStyle = ROT; g.lineWidth = 0.035;
    for (let i = 0; i < n; i++) { const m = a + t * (i + 0.5); g.beginPath(); umriss(2 * r, 2.2, 2.24 + r, 'rund', 12).slice(2).forEach(([u, v], j) => (j ? g.lineTo(m + u, v) : g.moveTo(m + u, v))); g.stroke(); }
    for (let i = 0; i <= n; i++) { const m = a + t * i, s = i && i < n ? 0.055 : 0.03; R(m - s, 2.2, m + s, 2.3, BEIGE); R(m - s * 0.8, 2.13, m + s * 0.8, 2.2, ROT); }
  };
  const lisene = (a, b) => { R(a, -0.1, b, 2.95, BEIGE); linie(a, 0, a, 2.3, 'rgba(90,60,45,0.45)', 0.02); linie(b, 0, b, 2.3, 'rgba(255,250,235,0.5)', 0.015); };
  kachel('joch', (w) => {
    R(-0.1, -0.1, w + 0.1, 2.95, ROSA); koernung(w, 2.8, 900, 0.1); fries(0.15, w - 0.15, 4); lisene(-0.2, 0.15); lisene(w - 0.15, w + 0.2);
    voll(umriss(0.95, 0, 1.9, 'rund', 16), w / 2, ROT); leibung(w / 2, 0.86, 0.03, 1.86, 'rund', 0.5, 0.3); glas(umriss(0.5, 0.3, 1.62, 'rund', 14), w / 2, 0.3, 1.62, 0.125, 0.16, 0.5, 'rgba(24,28,31,0.6)', 0.012);
    g.strokeStyle = 'rgba(40,38,36,0.8)'; g.lineWidth = 0.02; pfad(umriss(0.5, 0.3, 1.62, 'rund', 14), w / 2); g.stroke();
  });
  kachel('ecke', (w) => { R(-0.1, -0.1, w + 0.1, 2.95, ROSA); koernung(w, 2.8, 700, 0.1); fries(0.45, w, 3); lisene(-0.2, 0.45); });

  // ---------- Seitenschiff: Stichbogenfenster mit Eisengitter ----------
  kachel('stich', (w, h) => {
    R(-0.1, -0.1, w + 0.1, h + 0.1, ROSA); voll(umriss(w, 0, h, 'stich', 12), w / 2, ROT); leibung(w / 2, w - 0.11, 0.06, h - 0.055, 'stich', 0.94, 0.17);
    glas(umriss(0.94, 0.17, h - 0.15, 'stich', 12), w / 2, 0.17, h - 0.15, 0.157, 0.21, 0.94, 'rgba(16,18,20,0.9)', 0.02);
    g.strokeStyle = 'rgba(30,28,27,0.8)'; g.lineWidth = 0.025; pfad(umriss(0.94, 0.17, h - 0.15, 'stich', 12), w / 2); g.stroke();
  });
  // ---------- Querbau und Chöre: hohe zweiteilige Spitzbogenfenster, rote Stege, Dreipass oben ----------
  kachel('gotik', (w, h) => {
    R(-0.1, -0.1, w + 0.1, h + 0.1, ROSA); voll(umriss(w, 0, h, 'spitz', 14), w / 2, ROT); leibung(w / 2, w - 0.1, 0.05, h - 0.06, 'spitz', 0.86, 0.42);
    const y0 = 0.42, y1 = h - 0.3; voll(umriss(0.86, y0, y1, 'spitz', 14), w / 2, ROT); const b = 0.35, m = 0.2;
    for (const s of [-1, 1]) glas(umriss(b - 0.03, y0 + 0.05, y1 - 0.62, 'spitz', 8), w / 2 + s * m, y0 + 0.05, y1 - 0.62, 0.08, 0.2, b, 'rgba(24,28,31,0.5)', 0.01);
    g.save(); pfad(umriss(0.78, y0, y1 - 0.05, 'spitz', 14), w / 2); g.clip();
    for (const [u, v, r] of [[0, y1 - 0.42, 0.13], [-0.09, y1 - 0.56, 0.1], [0.09, y1 - 0.56, 0.1]]) { g.fillStyle = '#4a545a'; g.beginPath(); g.arc(w / 2 + u, v, r, 0, Math.PI * 2); g.fill(); }
    g.restore(); R(w / 2 - 0.035, y0, w / 2 + 0.035, y1 - 0.85, '#c9c3b5');
  });
  // ---------- Haus südlich der Kirche: kleine Fenster mit weißen Sprossen, Schlitze ----------
  kachel('klein', (w, h) => {
    R(-0.1, -0.1, w + 0.1, h + 0.1, ROSA); voll(umriss(w, 0, h, 'eck'), w / 2, ROT); leibung(w / 2, w - 0.12, 0.06, h - 0.06, 'eck', w - 0.34, 0.15);
    glas(umriss(w - 0.34, 0.15, h - 0.16, 'eck'), w / 2, 0.15, h - 0.16, 0.19, 0.33, w - 0.34, 'rgba(225,222,214,0.9)', 0.035);
  });
  kachel('schlitz', (w, h) => { R(-0.1, -0.1, w + 0.1, h + 0.1, ROT); leibung(w / 2, w - 0.08, 0.04, h - 0.04, 'eck', w - 0.18, 0.1); glas(umriss(w - 0.18, 0.1, h - 0.1, 'eck'), w / 2, 0.1, h - 0.1, 0.09, 0.14, w - 0.18); });

  // ---------- Tür: grauer Steinrahmen mit Sturz, rote Doppeltür, darüber ein Halbrund mit Gitter ----------
  kachel('tuer', (w, h) => {
    R(-0.1, -0.1, w + 0.1, h + 0.1, ROSA); const m = w / 2, y = 2.3;
    const bogen = (r) => umriss(2 * r, y - 0.05, y + r, 'rund', 16); voll(bogen(0.8), m, ROT); leibung(m, 1.46, y - 0.05, y + 0.73, 'rund', 1.2, y + 0.02); glas(bogen(0.62), m, y - 0.05, y + 0.62, 0.11, 0.7, 1.24, 'rgba(14,16,18,0.85)', 0.022);
    R(-0.1, -0.1, w + 0.1, y, '#8b867d'); for (let i = 0; i < 260; i++) R(...((a, b) => [a, b, a + 0.03, b + 0.02])(rnd() * w, rnd() * y), `rgba(${rnd() < 0.5 ? '40,36,32' : '220,214,204'},${rnd() * 0.16})`);
    for (const s of [0, 1]) for (const v of [0.55, 1.15, 1.75]) linie(s * (w - 0.28), v, s * (w - 0.28) + 0.28, v, 'rgba(50,46,42,0.55)', 0.015);
    linie(0, 2.02, w, 2.02, 'rgba(50,46,42,0.5)', 0.015); R(0.28, 0, w - 0.28, 2.02, '#3b1512'); R(0.32, 0.02, w - 0.32, 1.98, '#84291f');
    for (let i = 0; i <= 12; i++) { const u = 0.32 + (w - 0.64) * i / 12; linie(u, 0.02, u, 1.98, i === 6 ? 'rgba(20,4,3,0.9)' : 'rgba(50,10,8,0.5)', i === 6 ? 0.025 : 0.012); }
    R(m - 0.14, 1.0, m - 0.06, 1.04, '#2b2825'); R(m + 0.05, 0.92, m + 0.09, 1.12, '#2b2825'); R(m - 0.22, y - 0.17, m + 0.22, y - 0.09, '#d9d6cd');
  });

  // ---------- Strebepfeiler: geschlämmter Bruchstein, unten etwas dunkler ----------
  kachel('stein', (w, h) => {
    R(-0.1, -0.2, w + 0.1, h + 0.2, BEIGE);
    for (let v = 0, k = 0; v < h; v += 0.17, k++) for (let u = -rnd() * 0.2; u < w; u += 0.2 + rnd() * 0.16) { R(u, v, u + 0.3, v + 0.15, `rgba(${rnd() < 0.5 ? '95,86,70' : '235,230,214'},${0.03 + rnd() * 0.1})`); if (rnd() < 0.7) linie(u, v, u + 0.24, v, 'rgba(92,84,68,0.17)', 0.03); }
    const v = g.createLinearGradient(0, 0, 0, 1.6); v.addColorStop(0, 'rgba(74,66,50,0.35)'); v.addColorStop(1, 'rgba(74,66,50,0)'); g.fillStyle = v; g.fillRect(-0.1, -0.2, w + 0.2, 1.8);
  });
  kachel('kappe', (w, h) => { R(-0.1, -0.1, w + 0.1, h + 0.1, '#7d6a5a'); for (let i = 0; i < 90; i++) R(...((a, b) => [a, b, a + 0.12, b + 0.04])(rnd() * w - 0.05, rnd() * h), `rgba(${rnd() < 0.5 ? '60,46,38' : '170,156,136'},${rnd() * 0.3})`); });
  kachel('rot', (w, h) => { R(-0.1, -0.1, w + 0.1, h + 0.1, ROT); R(-0.1, h * 0.75, w + 0.1, h + 0.1, 'rgba(60,16,10,0.35)'); R(-0.1, -0.1, w + 0.1, h * 0.25, 'rgba(255,190,170,0.22)'); });
  kachel('dunkel', (w, h) => { R(-0.1, -0.1, w + 0.1, h + 0.1, '#3a403d'); R(-0.1, h * 0.6, w + 0.1, h * 0.8, 'rgba(190,205,200,0.18)'); });
  // ---------- Dachreiter: rotbraunes Holz mit Schallöffnung ----------
  kachel('glocke', (w, h) => {
    R(-0.1, -0.1, w + 0.1, h + 0.1, '#5a2c24'); R(0.09, 0.32, w - 0.09, h - 0.12, '#151312'); for (let v = 0.36; v < h - 0.14; v += 0.1) R(0.09, v, w - 0.09, v + 0.035, '#3d221c');
    R(-0.1, h - 0.1, w + 0.1, h + 0.1, '#6d382d'); R(-0.1, 0.24, w + 0.1, 0.31, '#6d382d'); linie(0, 0, 0, h, 'rgba(20,8,6,0.8)', 0.05); linie(w, 0, w, h, 'rgba(20,8,6,0.8)', 0.05);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Bauen
// ---------------------------------------------------------------------------------------------------------------
// Hohe Fenster: [Nummer der Wand in der ersten Kante von t, u der Mitte]
const GOTIK = [[1, 3.16], [1, 7.56], [2, 1.40], [3, 1.45], [4, 1.61], [5, 1.35], [6, 2.18], [7, 1.46], [8, 1.45], [9, 1.70], [10, 1.84], [11, 1.57], [11, 5.28]];
// Strebepfeiler: Nummern der Ecken im Umriss (Wand links, vorn links, vorn rechts, Wand rechts), Tiefe des oberen Teils (0 = ohne)
const PFEILER = [[9, 8, 7, 6, 0], [13, 12, 11, 10, 0.5], [17, 16, 15, 14, 0.5], [21, 20, 19, 18, 0.5], [25, 24, 23, 22, 0.5], [30, 29, 28, 27, 0.5], [34, 33, 32, 31, 0.5],
  [39, 38, 37, 36, 0.75], [43, 42, 41, 40, 0.75], [47, 46, 45, 44, 0.75], [51, 50, 49, 48, 0.75], [55, 54, 53, 52, 0.9]];
const REITER = { x: 393.06, z: -19.31, r: 0.68, fuss: 6.4, oben: 8.1, helm: [[8.1, 0.76], [8.25, 0.68], [8.6, 0.565], [9.3, 0.45], [10.1, 0.31], [11, 0.17], [12.1, 0.02]] };

/** h: { quad, tri, UV, norm } aus much-landmarks.js, H(x, z) = Gelände, b = Eintrag der Kirche, x0 = Streifen im Atlas, schiefer = Stück Schiefer im Atlas [x, y, w, h] */
export function kircheBauen({ quad, tri, UV, norm }, H, b, x0, schiefer) {
  const uv = (name, u, v) => { const [x, y, w, h, px, py] = K[name]; return UV(x0 + x + Math.min(w, Math.max(0, u)) * px, y + (h - Math.min(h, Math.max(0, v))) * py); };
  const wand = (ax, az, bx, bz) => {
    const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, n = [-dz, 0, dx];
    return { l, n, p: (u, y, d = 0) => [ax + dx * u + n[0] * d, y, az + dz * u + n[2] * d] };
  };
  const boden = (W, u, d = 0.4) => { const p = W.p(u, 0, d); return H(p[0], p[2]); };
  /** Kachel als Rechteck oder in der Form der Öffnung vor die Wand legen; u = Mitte */
  const tafel = (W, name, u, y, d = 0.035, spiegel = false, b2 = K[name][2], h2 = K[name][3]) => {
    const [, , w, h] = K[name], s = spiegel ? [w, 0] : [0, w];
    quad(W.p(u - b2 / 2, y, d), W.p(u + b2 / 2, y, d), W.p(u + b2 / 2, y + h2, d), W.p(u - b2 / 2, y + h2, d), uv(name, s[0], 0), uv(name, s[1], 0), uv(name, s[1], h), uv(name, s[0], h), W.n, null, false);
  };
  const oeffnung = (W, name, art, u, y, d = 0.03) => {
    const [, , w, h] = K[name], p = umriss(w, 0, h, art, 8);
    for (let i = 1; i < p.length - 1; i++) tri(W.p(u + p[0][0], y + p[0][1], d), W.p(u + p[i][0], y + p[i][1], d), W.p(u + p[i + 1][0], y + p[i + 1][1], d),
      uv(name, w / 2 + p[0][0], p[0][1]), uv(name, w / 2 + p[i][0], p[i][1]), uv(name, w / 2 + p[i + 1][0], p[i + 1][1]), W.n, null, false);
  };
  /** Streifen aus zwei Punktreihen (gleich viele Punkte), eine Kachel über die Breite, je Stück höchstens 1 m neu begonnen */
  const band = (name, unten, oben, hin) => {
    for (let i = 0; i + 1 < unten.length; i++) {
      const [a, b2, c, e] = [unten[i], unten[i + 1], oben[i + 1], oben[i]], h = K[name][3], w = K[name][2];
      quad(a, b2, c, e, uv(name, 0, 0), uv(name, w, 0), uv(name, w, h), uv(name, 0, h), typeof hin === 'function' ? hin(i) : hin, null, false);
    }
  };
  const kanten = b.t.map(([art, ...v]) => ({ art, p: Array.from({ length: v.length / 5 }, (_, i) => v.slice(i * 5, i * 5 + 5)) }));

  // ---------- Rinne und rotes Gesims an jeder Traufe, rotes Band am Ortgang ----------
  for (const { art, p } of kanten) {
    const seite = (i) => { const a = p[i], c = p[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; };
    const r = (t, dy) => p.map(([x, z, xo, zo, y]) => [x + (xo - x) * t, y + dy, z + (zo - z) * t]);      // t = 0 an der Wand, 1 an der Dachkante
    if (art === 0) {
      band('rot', r(0.12, -0.36), r(0.95, -0.12), (i) => { const n = seite(i); return norm([n[0], -0.5, n[1]]); });
      band('dunkel', r(0.95, -0.13), r(1.75, -0.12), [0, -1, 0]);
      band('dunkel', r(1.75, -0.12), r(1.85, 0.03), (i) => { const n = seite(i); return [n[0], 0, n[1]]; });
      band('dunkel', r(1.85, 0.03), r(0.6, 0.05), [0, 1, 0]);
      for (const k of [0, p.length - 1]) {                                                           // Enden zumachen
        const o = p[k], q = (t, dy) => [o[0] + (o[2] - o[0]) * t, o[4] + dy, o[1] + (o[3] - o[1]) * t], n = seite(Math.min(k, p.length - 2)), s = k ? 1 : -1;
        quad(q(0, -0.36), q(1.75, -0.12), q(1.85, 0.03), q(0, 0.1), uv('rot', 0, 0), uv('rot', 0.3, 0), uv('rot', 0.3, 0.16), uv('rot', 0, 0.16), [s * n[1], 0, -s * n[0]], null, false);
      }
    } else {
      band('rot', r(1, -0.2), r(1, 0.02), (i) => { const n = seite(i); return [n[0], 0, n[1]]; });
      band('rot', r(0, -0.2), r(1, -0.2), [0, -1, 0]);
      band('dunkel', r(1.15, 0.0), r(0, 0.05), [0, 1, 0]);
    }
  }

  // ---------- Obergaden: Joche und die Ecke am Turm ----------
  const nord = wand(...kanten[1].p[0].slice(0, 2), ...kanten[1].p[1].slice(0, 2)), sued = wand(...kanten[2].p[0].slice(0, 2), ...kanten[2].p[1].slice(0, 2));
  for (let k = 0; k < 7; k++) { tafel(nord, 'joch', nord.l - 2.75 - 2.33 * k, 0.28, 0.035, false, 2.33); tafel(sued, 'joch', 2.42 + 2.38 * k, 0.5, 0.035, false, 2.38); }
  tafel(nord, 'ecke', nord.l - 0.86, 0.28, 0.045, true, 1.72); tafel(sued, 'ecke', 0.69, 0.5, 0.045, false, 1.38);
  // ---------- Seitenschiffe ----------
  const sn = wand(396.44, -26.80, 378.18, -30.86), ss = wand(374.32, -15.40, 392.99, -11.25);
  for (const s of [2.5, 5.4, 8.6, 11.8, 15.0]) oeffnung(sn, 'stich', 'stich', sn.l - s, -4.0);
  for (const u of [2.15, 5.3, 8.5]) oeffnung(ss, 'stich', 'stich', u, -4.0);
  // ---------- Türen: Westwand vom nördlichen Seitenschiff, südlicher Vorbau ----------
  const west = wand(378.18, -30.86, 377.51, -27.78), vor = wand(386.20, -10.20, 390.60, -9.50);
  tafel(west, 'tuer', 1.75, boden(west, 1.75) - 0.02); tafel(vor, 'tuer', 2.2, boden(vor, 2.2) - 0.02);
  // ---------- Querbau und Chöre: hohe Fenster, darunter ein Steinband ----------
  const ring = kanten[0].p, chor = ring.slice(0, -1).map((q, i) => wand(q[0], q[1], ring[i + 1][0], ring[i + 1][1]));
  for (const [i, u] of GOTIK) oeffnung(chor[i], 'gotik', 'spitz', u, -3.9);
  chor.slice(1, -1).forEach((W) => {
    const z = (y, d) => [W.p(0, y, d), W.p(W.l, y, d)], n = (y) => norm([W.n[0], y, W.n[2]]);
    band('kappe', z(-4.17, 0.02), z(-4.13, 0.12), n(-1)); band('kappe', z(-4.13, 0.12), z(-4.04, 0.12), W.n); band('kappe', z(-4.04, 0.12), z(-3.9, 0.02), n(1.2));
  });
  // ---------- Strebepfeiler ----------
  for (const [il, vl, vr, ir, tief] of PFEILER) {
    const e = (i) => [b.g[0][i * 2], b.g[0][i * 2 + 1]], L = e(il), l = e(vl), r = e(vr), R = e(ir), T = (Math.hypot(l[0] - L[0], l[1] - L[1]) + Math.hypot(r[0] - R[0], r[1] - R[1])) / 2;
    const P = (seite, d, y) => { const [a, v] = seite ? [R, r] : [L, l], t = d / T; return [a[0] + (v[0] - a[0]) * t, y, a[1] + (v[1] - a[1]) * t]; };          // d = Meter vor der Wand
    const W = wand(l[0], l[1], r[0], r[1]), breit = W.l, y0 = Math.min(H(l[0], l[1]), H(r[0], r[1])) - 0.4, fuss = -7.9, tex = (d, y) => uv('stein', d, y - fuss);
    const vorn = (d, ya, yb) => quad(P(0, d, ya), P(1, d, ya), P(1, d, yb), P(0, d, yb), tex(0, ya), tex(breit, ya), tex(breit, yb), tex(0, yb), W.n);
    const kappe = (d0, y0k, d1, y1k) => {                                                            // Abdeckung: vorn d0 (tiefer), hinten d1 (höher), steht 5 cm über
      const n = norm([W.n[0] * (y1k - y0k), d0 - d1, W.n[2] * (y1k - y0k)]), g = 0.05, q = (s, d, y) => { const v = P(s, d, y), k = s ? g : -g; return [v[0] + (r[0] - l[0]) / breit * k, y, v[2] + (r[1] - l[1]) / breit * k]; };
      const a = q(0, d0 + g, y0k), c = q(1, d0 + g, y0k), e1 = q(1, d1, y1k), f = q(0, d1, y1k), dick = (v) => [v[0], v[1] - 0.09, v[2]];
      quad(a, c, e1, f, uv('kappe', 0, 0), uv('kappe', 1, 0), uv('kappe', 1, 0.4), uv('kappe', 0, 0.4), n);
      quad(dick(a), dick(c), c, a, uv('kappe', 0, 0), uv('kappe', 1, 0), uv('kappe', 1, 0.09), uv('kappe', 0, 0.09), W.n, null, false);
      for (const [u, v, s] of [[a, f, -1], [c, e1, 1]]) quad(dick(u), dick(v), v, u, uv('kappe', 0, 0), uv('kappe', 1, 0), uv('kappe', 1, 0.09), uv('kappe', 0, 0.09), [s * (r[0] - l[0]), 0, s * (r[1] - l[1])], null, false);
    };
    const flanke = (d0, d1, unten, h0, h1) => { for (const s of [0, 1]) { const n = [(s ? 1 : -1) * (r[0] - l[0]) / breit, 0, (s ? 1 : -1) * (r[1] - l[1]) / breit];    // Seite von d0 (hinten, Höhe h0) bis d1 (vorn, Höhe h1)
      quad(P(s, d0, unten), P(s, d1, unten), P(s, d1, h1), P(s, d0, h0), tex(d0 + 0.4, unten), tex(d1 + 0.4, unten), tex(d1 + 0.4, h1), tex(d0 + 0.4, h0), n); } };
    if (tief) { vorn(T, y0, -2.6); flanke(-0.4, T, y0, -1.5, -2.6); kappe(T, -2.6, tief, -1.5); vorn(tief, -1.5, 1.0); flanke(-0.4, tief, -1.5, 1.9, 1.0); kappe(tief, 1.0, -0.1, 1.95); }
    else { vorn(T, y0, -3.45); flanke(-0.4, T, y0, -2.15, -3.45); kappe(T, -3.45, -0.1, -2.1); }
  }
  // ---------- Haus südlich der Kirche ----------
  const as = wand(390.23, 1.27, 400.19, 3.48), ao = wand(400.19, 3.48, 401.57, -2.76), aw = wand(391.62, -4.99, 390.23, 1.27);
  tafel(as, 'klein', 4.9, -4.6); tafel(ao, 'klein', 3.0, -2.9, 0.035, false, 1.0, 1.1); tafel(aw, 'klein', 3.1, -1.9, 0.035, false, 0.85, 1.0); tafel(aw, 'klein', 3.1, -4.5, 0.035, false, 0.85, 1.2);
  for (const [W, u, y] of [[as, 4.1, -6.6], [ao, 3.6, 0], [ao, 4.5, -3.8], [ao, 1.0, -5.2]]) tafel(W, 'schlitz', u, y);
  // ---------- Fallrohre ----------
  for (const [W, u, oben] of [[sn, 0.3, -1.5], [sn, sn.l - 0.35, -1.5], [west, west.l + 0.35, 3.0], [chor[11], 3.05, 2.4], [ss, 0.35, -1.45], [ss, ss.l - 0.3, -1.45], [chor[1], 0.75, 2.4]]) {
    const y0 = boden(W, u) - 0.2, q = (s, d, y) => W.p(u + s * 0.055, y, d), t = [uv('dunkel', 0, 0), uv('dunkel', 0.1, 0), uv('dunkel', 0.1, 0.05), uv('dunkel', 0, 0.05)], h = [W.n[2], 0, -W.n[0]];
    quad(q(-1, 0.16, y0), q(1, 0.16, y0), q(1, 0.16, oben), q(-1, 0.16, oben), ...t, W.n, null, false);
    for (const s of [-1, 1]) quad(q(s, 0.03, y0), q(s, 0.16, y0), q(s, 0.16, oben), q(s, 0.03, oben), ...t, [h[0] * s, 0, h[2] * s], null, false);
  }
  // ---------- Dachreiter: achteckig, geschweifter Schieferhelm (Kreuz in much-landmarks.js) ----------
  const { x, z, r, fuss, oben, helm } = REITER, k = 1 / Math.cos(Math.PI / 8), ecke = (i, rad, y) => { const a = (i + 0.5) * Math.PI / 4 + 0.21; return [x + Math.cos(a) * rad * k, y, z + Math.sin(a) * rad * k]; }, [sx, sy, sw, sh] = schiefer;
  for (let i = 0; i < 8; i++) {
    const m = (i + 1) * Math.PI / 4 + 0.21, n = [Math.cos(m), 0, Math.sin(m)], j = i + 1;
    quad(ecke(j, r, fuss), ecke(i, r, fuss), ecke(i, r, 7), ecke(j, r, 7), uv('glocke', 0, 0), uv('glocke', 0.6, 0), uv('glocke', 0.6, 0.22), uv('glocke', 0, 0.22), n);
    quad(ecke(j, r, 7), ecke(i, r, 7), ecke(i, r, oben), ecke(j, r, oben), uv('glocke', 0, 0), uv('glocke', 0.6, 0), uv('glocke', 0.6, 1.1), uv('glocke', 0, 1.1), n);
    quad(ecke(j, r, oben), ecke(i, r, oben), ecke(i, helm[0][1], oben), ecke(j, helm[0][1], oben), uv('dunkel', 0, 0), uv('dunkel', 1, 0), uv('dunkel', 1, 0.05), uv('dunkel', 0, 0.05), [0, -1, 0], null, false);
    for (let q = 0; q + 1 < helm.length; q++) {
      const [ya, ra] = helm[q], [yb, rb] = helm[q + 1], u = (rad, s) => sx + sw / 2 + s * sw / 2 * rad / helm[0][1], v = (y) => sy + sh * (1 - (y - oben) / (helm[helm.length - 1][0] - oben)), ns = norm([n[0] * (yb - ya), ra - rb, n[2] * (yb - ya)]);
      quad(ecke(j, ra, ya), ecke(i, ra, ya), ecke(i, rb, yb), ecke(j, rb, yb), UV(u(ra, -1), v(ya)), UV(u(ra, 1), v(ya)), UV(u(rb, 1), v(yb)), UV(u(rb, -1), v(yb)), ns);
    }
  }
  return { x, z, spitze: helm[helm.length - 1][0] };
}
