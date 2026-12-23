/**
 * Bäche, Teiche und Brücken in Much (Sven, 23.12.2026: „da fehlen die Brücken, eigentlich läuft da Wasser lang“).
 *
 * Das amtliche Geländemodell kennt keine Brücken, am Kreisel knickten deshalb alle Straßen bis ins Bachbett ab. Wo Bäche, Teiche
 * und Brücken liegen, rechnet tools/much_bach.py aus (assets/nrw/much/wasser.json, der Aufbau steht dort). Hier entstehen daraus
 *  - Wasser: Streifen entlang der Bäche und Flächen für die Teiche, etwas breiter als das Bett; das Ufer schneidet das Gelände.
 *    Es spiegelt einen gemalten Himmel, die Wellen sind eine Bumpkarte, die mit der Strömung wandert (keine eigenen Shader)
 *  - Brücken: Platte mit Kappen, Geländer, Widerlager bis zum Boden; Stege über schmale Wege aus Holz
 *  - Rohre: eine Stirnwand mit dunklem Loch, wo ein Bach unter einem Damm verschwindet oder wieder herauskommt, und Steine im Bett.
 *
 * Eine Stelle auf der Karte hat an Brücken zwei Höhen. Wer nach der Höhe fragt, gibt seine Fußhöhe mit: deutlich unter der Platte
 * zählt der Boden darunter, sonst (auch ohne Angabe) die Brücke.
 */
import * as THREE from 'three';
import { pointInPoly } from './poly2d.js';
import { Kleinteile, bodenFlaeche, koernung, farbe } from './much-kleinteile.js?v=1';

const RB = 0.5;              // Raster der Brückenhöhen (m), wie in much_bach.py
const KAPPE = 0.17;          // Kappen und Gehwege über der Platte (wie much-buergersteig.js: Asphalt 8 cm + Bordstein 9 cm)
const UNTER = 1.6;           // so viel tiefer als die Platte stehen die Füße von jemandem, der darunter ist
const KOPF = 1.75;           // so viel Platz braucht man unter der Platte
const UFER = 0.9;            // so weit reicht das Wasser über den Bettrand hinaus ins Ufer
const FELD = 320;            // Wasser in Feldern: weit entfernte blendet die Karte aus
const HANDLAUF = 1.05;
const KORN = 0.8;            // Körnung im Beton: Kachel in Metern

const mischen = (a, b, t) => a + (b - a) * t;

/** Wellen als Bumpkarte (NormalMap), nahtlos: Summe von Sinuswellen mit ganzen Schwingungen je Kachel. */
function wellenTextur() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), bild = g.createImageData(N, N), W = [];
  let s = 90210;
  const zufall = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 26; k++) {
    const n = 1 + Math.floor(zufall() * 9), m = Math.round((zufall() * 2 - 1) * 9);
    W.push([n * Math.PI * 2 / N, m * Math.PI * 2 / N, zufall() * 6.28, 1 / Math.hypot(n, m) ** 0.8]);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0;
    for (const [a, b, p, h] of W) { const w = Math.cos(a * x + b * y + p) * h; dx += a * w; dy += b * w; }
    const nx = -dx * 2.2, ny = -dy * 2.2, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    bild.data[i] = (nx / l * 0.5 + 0.5) * 255; bild.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; bild.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; bild.data[i + 3] = 255;
  }
  g.putImageData(bild, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** Himmel für die Spiegelung: heller Dunst am Horizont, nach oben blau, unten die dunkle Böschung. */
function himmelWuerfel() {
  const seite = (malen) => { const c = document.createElement('canvas'); c.width = c.height = 32; malen(c.getContext('2d')); return c; };
  const rundum = seite((g) => {
    const v = g.createLinearGradient(0, 0, 0, 32);
    v.addColorStop(0, '#7fa6c6'); v.addColorStop(0.38, '#b9cedb'); v.addColorStop(0.5, '#8b9a86'); v.addColorStop(0.62, '#4d5d42'); v.addColorStop(1, '#2f3a2a');
    g.fillStyle = v; g.fillRect(0, 0, 32, 32);
  });
  const oben = seite((g) => { g.fillStyle = '#7299bd'; g.fillRect(0, 0, 32, 32); }), unten = seite((g) => { g.fillStyle = '#2f3a2a'; g.fillRect(0, 0, 32, 32); });
  const t = new THREE.CubeTexture([rundum, rundum, oben, unten, rundum, rundum]);
  t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}

/** Bohlen eines Holzstegs, quer zur Laufrichtung; Kachel 1 m. */
function bohlenTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  let s = 77;
  const zufall = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#4a4038'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 7; k++) {
    const x = k * 128 / 7, l = 196 + zufall() * 50;
    g.fillStyle = `rgb(${l | 0},${l - 6 | 0},${l - 14 | 0})`; g.fillRect(x + 1, 0, 128 / 7 - 2, 128);
    for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(70,55,40,${(0.06 + zufall() * 0.14).toFixed(2)})`; g.fillRect(x + 1 + zufall() * 15, 0, 1, 128); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Senkrechte Füllstäbe im Geländer alle 12 cm; Kachel 0,48 m. */
function stabTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64); g.fillStyle = '#8d9498';
  for (let x = 6; x < 64; x += 16) g.fillRect(x, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Linie [x, z, …] in Schritte von höchstens st Metern zerlegt: ruft f(ax, az, bx, bz, Weg bis a, Schrittlänge) je Schritt. */
function schritte(l, st, f, zu = false) {
  let weg = 0;
  for (let i = 0, n = l.length; i < (zu ? n : n - 2); i += 2) {
    const ax = l[i], az = l[i + 1], bx = l[(i + 2) % n], bz = l[(i + 3) % n], L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(L / st));
    if (L < 1e-3) continue;
    for (let k = 0; k < m; k++) f(mischen(ax, bx, k / m), mischen(az, bz, k / m), mischen(ax, bx, (k + 1) / m), mischen(az, bz, (k + 1) / m), weg + L * k / m, L / m);
    weg += L;
  }
}
const paare = (r) => { const p = []; for (let i = 0; i < r.length; i += 2) p.push([r[i], r[i + 1]]); return p; };
/** +1 / −1: mit welchem Vorzeichen (dz, −dx) aus dem Umriss hinauszeigt */
const drehsinn = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) a += r[i] * r[(i + 3) % n] - r[(i + 2) % n] * r[i + 1]; return a > 0 ? 1 : -1; };

export function gewaesser(daten) {
  // ---------- Brücken: Höhe der Platte aus dem Raster ----------
  const bruecken = daten.bruecken.map((b) => {
    const h = Float32Array.from(b.h, (v) => (v === null ? NaN : v / 100)), xs = b.r.filter((_, i) => i % 2 === 0), zs = b.r.filter((_, i) => i % 2);
    return { ...b, h, nz: b.h.length / b.nx, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  const rundum = { x0: Math.min(...bruecken.map((b) => b.minX)), x1: Math.max(...bruecken.map((b) => b.maxX)), z0: Math.min(...bruecken.map((b) => b.minZ)), z1: Math.max(...bruecken.map((b) => b.maxZ)) };
  const platte = (b, x, z) => {
    const gx = Math.min(Math.max((x - b.x0) / RB, 0), b.nx - 1.001), gz = Math.min(Math.max((z - b.z0) / RB, 0), b.nz - 1.001), i = gx | 0, j = gz | 0, f = gx - i, g = gz - j, k = j * b.nx + i, h = b.h;
    return (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) + (h[k + b.nx] * (1 - f) + h[k + b.nx + 1] * f) * g;
  };
  /** Brücke an dieser Stelle oder null */
  const bei = (x, z) => {
    if (x < rundum.x0 || x > rundum.x1 || z < rundum.z0 || z > rundum.z1) return null;
    for (const b of bruecken) if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && pointInPoly(x, z, b.r) && !Number.isNaN(platte(b, x, z))) return b;
    return null;
  };
  /** Gelände, an Brücken die Platte: darauf liegen Asphalt und Gehwege. */
  const aufBruecken = (H) => (x, z) => { const b = bei(x, z), h = H(x, z); return b ? Math.max(h, platte(b, x, z)) : h; };
  /**
   * Höhe zum Laufen und Fahren (x, z, fuss) und die Decke für jemanden unter einer Brücke: decke(pos) hält die Augen pos unter
   * der Platte. H = Gelände, geh = Bürgersteige (oder null).
   */
  const laufhoehe = (H, geh) => {
    const unten = (b, y, h, fuss) => b.frei && fuss < y - UNTER && h < y - b.d - KOPF;
    return {
      hoehe: (x, z, fuss) => {
        const b = bei(x, z), h = H(x, z);
        if (!b) return h + (geh ? geh.hoehe(x, z) : 0);
        const y = Math.max(h, platte(b, x, z));
        if (unten(b, y, h, fuss)) return h;
        return y + ((geh && geh.hoehe(x, z)) || (b.k.some((r) => pointInPoly(x, z, r)) ? KAPPE : 0.03));
      },
      decke: (pos) => {
        const b = bei(pos.x, pos.z);
        if (!b) return;
        const y = platte(b, pos.x, pos.z);
        if (pos.y < y + 0.1 && unten(b, y, H(pos.x, pos.z), -Infinity)) pos.y = Math.min(pos.y, y - b.d - 0.2);
      },
    };
  };

  // ---------- Wo ist Wasser? Punkte der Bäche in Zellen von 16 m ----------
  const baeche = daten.baeche.map((b) => ({ ...b, m: b.p.length / 4 })), ZW = 16, zellen = new Map(), zelle = (i, j) => (i + 4096) * 8192 + (j + 4096);
  for (const b of baeche) for (let k = 0; k < b.p.length; k += 4) {
    const s = zelle(Math.floor(b.p[k] / ZW), Math.floor(b.p[k + 1] / ZW)), l = zellen.get(s), q = [b.p[k], b.p[k + 1], b.p[k + 3]];
    if (l) l.push(q); else zellen.set(s, [q]);
  }
  const teiche = daten.teiche.map((t) => {
    const xs = t.r.filter((_, i) => i % 2 === 0), zs = t.r.filter((_, i) => i % 2);
    return { ...t, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  /** Liegt x/z im Wasser (oder näher als rand daran)? */
  const imWasser = (x, z, rand = 0) => {
    const i = Math.floor(x / ZW), j = Math.floor(z / ZW);
    for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) {
      const l = zellen.get(zelle(a, c));
      if (l) for (const [px, pz, w] of l) { const r = w + 0.4 + rand, dx = x - px, dz = z - pz; if (dx * dx + dz * dz < r * r + 0.5) return true; }   // Punkte alle 2 m
    }
    for (const t of teiche) if (x > t.minX && x < t.maxX && z > t.minZ && z < t.maxZ && pointInPoly(x, z, t.r)) return true;
    return false;
  };
  /** Gibt es in diesem Rechteck Wasser? (dort bleibt das Gelände weiter weg fein, sonst wäre der Bach zugeschüttet) */
  const nass = (x0, z0, x1, z1) => {
    for (let i = Math.floor(x0 / ZW); i * ZW < x1; i++) for (let j = Math.floor(z0 / ZW); j * ZW < z1; j++) if (zellen.has(zelle(i, j))) return true;
    return teiche.some((t) => t.maxX > x0 && t.minX < x1 && t.maxZ > z0 && t.minZ < z1);
  };
  const baeume = new Set();
  for (let i = 0; i < daten.baum.length; i += 2) baeume.add(daten.baum[i] + ',' + daten.baum[i + 1]);

  // ---------- Bauen ----------
  /**
   * H = Gelände. → { liste: Felder mit Wasser, Rohren und Steinen als Stücke der Karte { x0, z0, x1, z1, bauen(luft) },
   * und die Brücken (sofort fertig, ihre Stücke geben sie nur heraus), treffer: [{ mesh, box }] als Trefferflächen, obstacles, tick(), dispose() }
   */
  const bauen = (H) => {
    const wellen = wellenTextur(), wellenTeich = wellen.clone(), himmel = himmelWuerfel(), korn = koernung(), bohlen = bohlenTextur(), staebe = stabTextur();
    wellenTeich.needsUpdate = true;
    const wasser = (normalMap, staerke, color, reflectivity = 0.42) => new THREE.MeshPhongMaterial({
      color, specular: '#5f6a70', shininess: 70, normalMap, normalScale: new THREE.Vector2(staerke, staerke),
      envMap: himmel, combine: THREE.MixOperation, reflectivity, vertexColors: true, transparent: true, depthWrite: false });
    const mats = {
      bach: wasser(wellen, 0.55, '#35555a'), teich: wasser(wellenTeich, 0.3, '#31504f'), schatten: wasser(wellen, 0.55, '#1d2f31', 0.1),
      stein: new THREE.MeshLambertMaterial({ map: korn, vertexColors: true }),
      stahl: new THREE.MeshLambertMaterial({ vertexColors: true }),
      staebe: new THREE.MeshLambertMaterial({ map: staebe, transparent: true, alphaTest: 0.02, depthWrite: false }),
      bohlen: new THREE.MeshLambertMaterial({ map: bohlen, vertexColors: true }),
    };
    const texturen = [wellen, wellenTeich, himmel, korn, bohlen, staebe];

    // ----- Felder: jeder Schritt eines Bachs kommt in das Feld seiner Mitte
    const felder = new Map();
    const feldAn = (x, z) => {
      const key = Math.floor(x / FELD) + ',' + Math.floor(z / FELD);
      let f = felder.get(key);
      if (!f) felder.set(key, f = { laeufe: [], teiche: [], rohre: [], x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity });
      return f;
    };
    const weiten = (f, x, z, r) => { f.x0 = Math.min(f.x0, x - r); f.x1 = Math.max(f.x1, x + r); f.z0 = Math.min(f.z0, z - r); f.z1 = Math.max(f.z1, z + r); };
    for (const b of baeche) {
      let lauf = null, vor = null;
      for (let i = 0; i + 1 < b.m; i++) {
        const k = i * 4, f = feldAn((b.p[k] + b.p[k + 4]) / 2, (b.p[k + 1] + b.p[k + 5]) / 2);
        if (f !== vor) f.laeufe.push(lauf = { b, von: i, bis: i + 1 }); else lauf.bis = i + 1;
        vor = f;
        weiten(f, b.p[k], b.p[k + 1], 3); weiten(f, b.p[k + 4], b.p[k + 5], 3);
      }
      if (b.a) feldAn(b.p[0], b.p[1]).rohre.push({ b, ende: 0 });
      if (b.e) feldAn(b.p[(b.m - 1) * 4], b.p[(b.m - 1) * 4 + 1]).rohre.push({ b, ende: 1 });
    }
    for (const t of teiche) {
      const f = feldAn((t.minX + t.maxX) / 2, (t.minZ + t.maxZ) / 2);
      f.teiche.push(t); weiten(f, t.minX, t.minZ, 0); weiten(f, t.maxX, t.maxZ, 0);
    }

    // ----- Bach: fünf Punkte quer, am Rand durchsichtig; unter Brücken dunkel und ohne Himmel darin (eigenes Material)
    const QUER = [-1, -0.62, 0, 0.62, 1], DECKUNG = [0.3, 0.78, 0.93, 0.78, 0.3];
    const streifen = (B, { b, von, bis }) => {
      const p = b.p, letzter = b.m - 1, an = (u) => {                               // Querschnitt an der Stelle u (Punkte haben ganze Zahlen)
        const i = Math.min(letzter - 1, Math.floor(u)), f = u - i, k = i * 4, v = Math.max(0, i - (f ? 0 : 1)) * 4, n = Math.min(letzter, i + 1) * 4, dx = p[n] - p[v], dz = p[n + 1] - p[v + 1], l = Math.hypot(dx, dz) || 1;
        return { x: mischen(p[k], p[k + 4], f), z: mischen(p[k + 1], p[k + 5], f), y: mischen(p[k + 2], p[k + 6], f), w: mischen(p[k + 3], p[k + 7], f) + UFER, tx: dx / l, tz: dz / l };
      };
      // unter einer Brücke beginnt und endet das dunkle Wasser genau an der Plattenkante
      const dunkel = (u) => { const q = an(u); return !!bei(q.x, q.z); }, schnitte = [];
      for (let i = von; i <= bis; i++) {
        schnitte.push(i);
        if (i === bis || dunkel(i) === dunkel(i + 1)) continue;
        let a = i, c = i + 1;
        const vorn = dunkel(i);
        for (let k = 0; k < 7; k++) { const m = (a + c) / 2; if (dunkel(m) === vorn) a = m; else c = m; }
        if ((a + c) / 2 - i > 0.04 && i + 1 - (a + c) / 2 > 0.04) schnitte.push((a + c) / 2);
      }
      let weg = 0;
      for (let i = 1; i <= von; i++) weg += Math.hypot(p[i * 4] - p[i * 4 - 4], p[i * 4 + 1] - p[i * 4 - 3]);
      schnitte.forEach((u, n) => {
        const e = an(u), vor = n && schnitte[n - 1], v = n && an(vor);
        if (n) weg += Math.hypot(e.x - v.x, e.z - v.z);
        const c0 = B.pos.length / 3, I = n && dunkel((u + vor) / 2) ? B.schatten : B.idx;
        for (let q = 0; q < 5; q++) {
          const s = QUER[q] * e.w;
          B.pos.push(e.x - e.tz * s, e.y, e.z + e.tx * s); B.uv.push(s / 2.6, weg / 2.6); B.col.push(1, 1, 1, DECKUNG[q]);
        }
        if (n) for (let q = 0; q < 4; q++) { const a = c0 - 5 + q, d = c0 + q; I.push(a, a + 1, d, d, a + 1, d + 1); }
      });
    };
    const flaeche = (B, t) => {
      const ring = paare(t.r), c0 = B.pos.length / 3;
      for (const [x, z] of ring) { B.pos.push(x, t.y, z); B.uv.push(x / 3.2, z / 3.2); B.col.push(1, 1, 1, 0.92); }
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) B.idx.push(c0 + a, c0 + b, c0 + c);
    };
    const wasserMesh = (B, mat, name) => {
      const P = B.pos, I = [...B.idx, ...B.schatten];
      if (!I.length) return null;
      for (let i = 0; i < I.length; i += 3) {                                     // jede Vorderseite nach oben
        const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
        if ((P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
      }
      const g = new THREE.BufferGeometry(), nor = new Float32Array(P.length);
      for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 4));
      g.setIndex(I); g.computeBoundingSphere();
      if (B.schatten.length) { g.addGroup(0, B.idx.length, 0); g.addGroup(B.idx.length, B.schatten.length, 1); }
      const m = new THREE.Mesh(g, B.schatten.length ? [mat, mats.schatten] : mat);
      m.name = name; m.receiveShadow = true; m.renderOrder = -1;                  // vor allem anderen Durchsichtigen (Geländerstäbe, Zäune)
      return m;
    };

    // ----- Rohr: Stirnwand quer zum Bach, wo das Gelände über das Wasser steigt, davor das dunkle Loch
    const BETON = farbe('#a7a49c'), LOCH = farbe('#121517');
    const rohr = (K, { b, ende }) => {
      const p = b.p, an = (s) => {                                                  // Punkt s Meter vor dem Ende
        const t = Math.min(b.m - 1, s / 2), i = Math.min(b.m - 2, Math.floor(t)), f = t - i, q = (n) => (ende ? b.m - 1 - n : n) * 4, u = q(i), v = q(i + 1);
        return [0, 1, 2, 3].map((k) => mischen(p[u + k], p[v + k], f));
      };
      let s = Math.min(9, (b.m - 1) * 2);
      for (; s > 0; s -= 0.25) { const [x, z, y] = an(s); if (H(x, z) > y + 0.3) break; }
      const [x, z, y, w] = an(Math.max(0, s) + 0.35), A = an(Math.max(0, s) + 2.2), l = Math.hypot(A[0] - x, A[1] - z) || 1, dx = (A[0] - x) / l, dz = (A[1] - z) / l;   // d: aus dem Rohr heraus
      const breit = Math.max(2.4, 2 * w + 1.5), hinten = H(x - dx * 1.4, z - dz * 1.4), oben = Math.min(y + 1.9, Math.max(y + 0.95, hinten + 0.12)), tief = H(x, z) - 0.6;
      K.box(x - dx * 0.13, tief, z - dz * 0.13, breit, oben - tief, 0.26, -dz, dx, BETON);
      const r = Math.min(0.85, Math.max(0.34, w * 0.85), oben - y - 0.12), my = y + Math.min(0.12, r * 0.3), n = 16, P = (k) => {
        const a = k / n * Math.PI * 2; return [x + dx * 0.012 - dz * Math.cos(a) * r, my + Math.sin(a) * r, z + dz * 0.012 + dx * Math.cos(a) * r];
      };
      for (let k = 0; k < n; k++) K.tri([x + dx * 0.012, my, z + dz * 0.012], P(k), P(k + 1), [dx, 0, dz], LOCH);
    };

    // ----- Steine im Bett
    const EIS = new THREE.IcosahedronGeometry(1, 0).attributes.position.array, KIESEL = ['#8c877c', '#76736b', '#9a9384', '#6b675e'].map(farbe);
    const steine = (K, { b, von, bis }) => {
      let s = Math.round(Math.abs(b.p[von * 4] * 131 + b.p[von * 4 + 1] * 17)) + 1;
      const zufall = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = von; i < bis; i++) {
        if (zufall() > 0.42) continue;
        const k = i * 4, dx = b.p[k + 4] - b.p[k], dz = b.p[k + 5] - b.p[k + 1], l = Math.hypot(dx, dz) || 1, q = (zufall() < 0.5 ? -1 : 1) * (0.45 + zufall() * 0.75) * b.p[k + 3], t = zufall();
        const x = mischen(b.p[k], b.p[k + 4], t) - dz / l * q, z = mischen(b.p[k + 1], b.p[k + 5], t) + dx / l * q, r = 0.1 + zufall() * zufall() * 0.34, a = zufall() * 6.28, c = Math.cos(a), e = Math.sin(a);
        const y = H(x, z) + r * 0.25, sx = r * (0.9 + zufall() * 0.6), sy = r * (0.55 + zufall() * 0.3), col = KIESEL[Math.floor(zufall() * 4)];
        for (let v = 0; v < EIS.length; v += 9) {
          const E = [0, 3, 6].map((o) => { const X = EIS[v + o] * sx, Y = EIS[v + o + 1] * sy, Z = EIS[v + o + 2] * r; return [x + X * c - Z * e, y + Y, z + X * e + Z * c]; });
          const nx = EIS[v] + EIS[v + 3] + EIS[v + 6], ny = EIS[v + 1] + EIS[v + 4] + EIS[v + 7], nz = EIS[v + 2] + EIS[v + 5] + EIS[v + 8], nl = Math.hypot(nx, ny, nz);
          if (ny / nl > -0.5) K.tri(E[0], E[1], E[2], [(nx * c - nz * e) / nl, ny / nl, (nx * e + nz * c) / nl], col);
        }
      }
    };

    const liste = [...felder.values()].map((f) => ({ x0: f.x0, z0: f.z0, x1: f.x1, z1: f.z1, bauen: async (luft) => {
      const neu = () => ({ pos: [], uv: [], col: [], idx: [], schatten: [] }), B = neu(), T = neu(), K = new Kleinteile(H), g = new THREE.Group();
      for (const l of f.laeufe) { streifen(B, l); steine(K, l); if (!(await luft())) return null; }
      for (const t of f.teiche) flaeche(T, t);
      for (const r of f.rohre) rohr(K, r);
      if (!(await luft())) return null;
      g.name = 'wasser';
      const s = K.mesh(mats.stein);
      if (s) { s.name = 'bachsteine'; s.receiveShadow = true; }
      for (const m of [s, wasserMesh(B, mats.bach, 'bach'), wasserMesh(T, mats.teich, 'teich')]) if (m) g.add(m);
      g.userData.dispose = () => { for (const m of g.children) m.geometry.dispose(); };
      return g;
    } }));

    // ----- Brücken
    const PLATTE = farbe('#8f8d87'), KAPPEN = farbe('#b9b6ae'), SEITE = farbe('#a9a69e'), UNTERSEITE = farbe('#77756f'), MAUER = farbe('#928d84'), STAHL = farbe('#8d9498');
    const BOHLE = farbe('#a58a6a'), HOLZ = farbe('#7c6149'), treffer = [], obstacles = [];
    for (const b of bruecken) {
      const S = (x, z) => { const y = platte(b, x, z); return Number.isNaN(y) ? H(x, z) : y; }, stein = b.art === 'strasse', ring = paare(b.r);
      const K = new Kleinteile(H), G = new Kleinteile(H), F = new Kleinteile(H), W = new Kleinteile(H), unten = { tri: (p, q, r, _, ...rest) => K.tri(p, q, r, [0, -1, 0], ...rest) };
      /** Kante rund um einen Umriss, von o bis u über der Platte */
      const kante = (T, r, o, u, col) => {
        const d = drehsinn(r);
        schritte(r, 1, (ax, az, bx, bz, s, l) => {
          const n = [(bz - az) / l * d, 0, -(bx - ax) / l * d], ya = S(ax, az), yb = S(bx, bz);
          T.quad([ax, ya + u, az], [bx, yb + u, bz], [bx, yb + o, bz], [ax, ya + o, az], n, col, [s / KORN, 0], [(s + l) / KORN, 0], [(s + l) / KORN, (o - u) / KORN], [s / KORN, (o - u) / KORN]);
        }, true);
      };
      if (stein) {
        bodenFlaeche(K, ring, S, { lift: 0.02, kachel: KORN, col: PLATTE });
        for (const r of b.k) { bodenFlaeche(K, paare(r), S, { lift: KAPPE, kachel: KORN, col: KAPPEN }); kante(K, r, KAPPE, 0, KAPPEN); }
      } else {
        const g = b.g[0] || b.r, dreh = Math.atan2(g[g.length - 1] - g[1], g[g.length - 2] - g[0]);
        bodenFlaeche(W, ring, S, { lift: 0.03, kachel: 1, col: BOHLE, dreh });
      }
      bodenFlaeche(unten, ring, S, { lift: -b.d, col: stein ? UNTERSEITE : HOLZ });
      kante(K, b.r, stein ? 0.02 : 0.03, -b.d, stein ? SEITE : HOLZ);
      for (const w of b.w) schritte(w, 1, (ax, az, bx, bz, s, l) => {
        const oa = S(ax, az) - b.d + 0.03, ob = S(bx, bz) - b.d + 0.03, ua = Math.min(H(ax, az) - 0.5, oa), ub = Math.min(H(bx, bz) - 0.5, ob);
        if (oa - ua < 0.55 && ob - ub < 0.55) return;                              // schon im Ufer
        const n = [(bz - az) / l, 0, -(bx - ax) / l], uv = [[s / KORN, ua / KORN], [(s + l) / KORN, ub / KORN], [(s + l) / KORN, ob / KORN], [s / KORN, oa / KORN]];
        for (const v of [1, -1]) K.quad([ax, ua, az], [bx, ub, bz], [bx, ob, bz], [ax, oa, az], [n[0] * v, 0, n[2] * v], MAUER, ...uv);
        K.hindLinie([ax, 0, az], [bx, 0, bz], 0.3, Math.min(ua, ub) - 0.5, Math.min(oa, ob));
      });
      // Geländer: Pfosten alle 2 m, Handlauf, unten eine Leiste, dazwischen Füllstäbe; am Holzsteg Pfosten mit zwei Balken
      const oben = stein ? KAPPE : 0.03;
      for (const l of b.g) {
        const P = (x, z, h) => [x, S(x, z) + oben + h, z];
        let rest = 0;
        const pfosten = (x, z) => (stein ? G.balken(P(x, z, -0.1), P(x, z, HANDLAUF), 0.05, 0.05, STAHL) : F.balken(P(x, z, -0.3), P(x, z, HANDLAUF + 0.03), 0.09, 0.09, HOLZ));
        pfosten(l[0], l[1]);
        schritte(l, 1, (ax, az, bx, bz, s, L) => {
          if (stein) {
            G.stange(P(ax, az, HANDLAUF), P(bx, bz, HANDLAUF), 0.032, STAHL, { enden: false });
            G.stange(P(ax, az, 0.12), P(bx, bz, 0.12), 0.018, STAHL, { n: 4, enden: false });
            for (const v of [0.1, -0.1]) {                                           // von beiden Seiten gleich hell: Normale fast nach oben
              W.quad(P(ax, az, 0.12), P(bx, bz, 0.12), P(bx, bz, HANDLAUF), P(ax, az, HANDLAUF), [(bz - az) / L * v, 0.995, -(bx - ax) / L * v], null,
                [s / 0.48, 0], [(s + L) / 0.48, 0], [(s + L) / 0.48, 1], [s / 0.48, 1]);
            }
          } else {
            F.balken(P(ax, az, HANDLAUF), P(bx, bz, HANDLAUF), 0.12, 0.05, HOLZ);
            F.balken(P(ax, az, 0.55), P(bx, bz, 0.55), 0.04, 0.12, HOLZ);
          }
          rest += L;
          if (rest >= (stein ? 1.9 : 1.6)) { pfosten(bx, bz); rest = 0; }
          const ya = S(ax, az), yb = S(bx, bz);
          K.hindLinie([ax, 0, az], [bx, 0, bz], 0.12, Math.min(ya, yb) - 0.15, Math.max(ya, yb) + oben + HANDLAUF);
        });
        if (rest > 0.4) pfosten(l[l.length - 2], l[l.length - 1]);
      }
      // Wo der Platz unter der Platte nicht zum Stehen reicht, ist unten zu: sonst stünde man dort plötzlich oben auf der Brücke
      {
        const Z = 0.5, art = (i, j) => {                                             // 0 daneben, 1 Durchgang, 2 zu niedrig, 3 fast auf Höhe der Platte
          const x = b.minX + (i + 0.5) * Z, z = b.minZ + (j + 0.5) * Z;
          if (bei(x, z) !== b) return 0;
          const y = platte(b, x, z), h = H(x, z);
          return b.frei && h < y - b.d - KOPF ? 1 : h < y - 0.5 ? 2 : 3;
        };
        for (let i = 0; i * Z < b.maxX - b.minX; i++) for (let j = 0; j * Z < b.maxZ - b.minZ; j++) {
          if (art(i, j) !== 2 || ![-1, 0, 1].some((a) => [-1, 0, 1].some((c) => art(i + a, j + c) < 2))) continue;
          const x = b.minX + i * Z, z = b.minZ + j * Z;
          K._ring([[x, z], [x + Z, z], [x + Z, z + Z], [x, z + Z]], H(x + Z / 2, z + Z / 2) - 2, platte(b, x + Z / 2, z + Z / 2) - 0.1, 0.2);
        }
      }
      obstacles.push(...K.obstacles);
      const group = new THREE.Group();
      group.name = 'bruecke ' + b.n;
      const box = { minX: b.minX - 0.5, maxX: b.maxX + 0.5, minZ: b.minZ - 0.5, maxZ: b.maxZ + 0.5 };
      for (const [teil, mat, name, schatten] of [[K, mats.stein, 'brueckeBeton', true], [G, mats.stahl, 'brueckeGelaender', true], [F, mats.stahl, 'stegHolz', true], [W, stein ? mats.staebe : mats.bohlen, stein ? 'brueckeStaebe' : 'stegBohlen', false]]) {
        const m = teil.mesh(mat);
        if (!m) continue;
        m.name = name; m.castShadow = schatten; m.receiveShadow = name !== 'brueckeStaebe';
        group.add(m);
        if (teil === K || (teil === W && !stein)) treffer.push({ mesh: m, box });
      }
      group.updateMatrixWorld(true);
      group.userData.dispose = () => { for (const m of group.children) m.geometry.dispose(); };
      liste.push({ x0: box.minX, z0: box.minZ, x1: box.maxX, z1: box.maxZ, bauen: async () => group });
    }

    const dispose = () => { for (const m of Object.values(mats)) m.dispose(); for (const t of texturen) t.dispose(); };
    const tick = () => {
      const t = performance.now() / 1000;
      wellen.offset.set(Math.sin(t * 0.35) * 0.02, -(t * 0.27) % 1);              // rund 0,7 m/s bachabwärts
      wellenTeich.offset.set((t * 0.012) % 1, (t * 0.017) % 1);
    };
    return { liste, treffer, obstacles, tick, dispose };
  };

  return { haus: new Set(daten.haus), ohneBaum: (x, z) => baeume.has(x + ',' + z), bei, platte, aufBruecken, laufhoehe, imWasser, nass, bauen };
}
