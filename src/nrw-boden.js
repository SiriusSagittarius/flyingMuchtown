/**
 * Boden der NRW-Karten: Höhenraster, Luftbild und Geländekacheln.
 *
 * Much ist seit dem 23.12.2026 gut 3 × 1,7 km groß (Sven: „dann wären quasi alle Häuser von Much City direkt zu erreichen“).
 * Damit der Start nicht länger dauert und der Speicher reicht, liegt alles nur dort fein vor, wo der Spieler gerade ist:
 *  - Luftbild: ein grobes Bild der ganzen Karte (1 m je Bildpunkt) und scharfe Bögen von 256 m (25 cm je Bildpunkt). Ein Bogen
 *    wird beim Näherkommen geladen und weit hinter dem Spieler wieder freigegeben; so lange zeigen Boden und Dächer dort das
 *    grobe Bild. Jeder Bogen zeigt 16 m mehr als sein Feld: Dächer, die über die Grenze ragen, kommen aus einem Bild.
 *  - Gelände: Kacheln von 64 m in vier Stufen (1/2/4/8 m). Die gröbste steht von Anfang an überall, die feineren entstehen beim
 *    Näherkommen.
 * Kleine Karten (Wersch) haben ein scharfes Bild in der Mitte und ein grobes darum herum, beide bleiben geladen.
 *
 * Texturkoordinaten: am Gelände (x, z) in Metern, an den Dächern (x, 1 − z), s. WELT. Welches Stück davon im Bild liegt, steht am
 * Bild selbst (matrix) und am Hausmaterial (dach). So kann ein Material das Bild wechseln, ohne dass sich eine Geometrie ändert.
 */
import * as THREE from 'three';

// ---------------------------------------------------------------------------------------------------------------
// Bilder laden
// ---------------------------------------------------------------------------------------------------------------
/**
 * Bilder als ImageBitmap laden: der Browser entpackt sie neben dem Hauptfaden. Ein <img> entpackt er für WebGL
 * beim Hochladen noch einmal, mitten im Bild (bei großen Luftbildern und dem Ladenfronten-Bild spürbar). Wie in
 * three.js' GLTFLoader: Safari vor 17 und Firefox vor 98 nehmen weiter <img>.
 * flipY wirkt bei ImageBitmap nicht: die Bitmap wird schon kopfüber entpackt (kopfueber = true).
 */
const BITMAP = (() => {
  if (typeof createImageBitmap === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const safari = /^((?!chrome|android).)*safari/i.test(ua), sv = +(ua.match(/Version\/(\d+)/)?.[1] ?? -1);
  const ff = ua.indexOf('Firefox') > -1, fv = +(ua.match(/Firefox\/([0-9]+)\./)?.[1] ?? -1);
  return !(safari && sv < 17) && !(ff && fv < 98);
})();
export async function bildTextur(url) {
  if (BITMAP) {
    const blob = await fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.blob(); });
    const bmp = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const tex = new THREE.Texture(bmp);
    tex.flipY = false;
    tex.needsUpdate = true;
    return { tex, blob, kopfueber: true };
  }
  const img = new Image();
  img.src = url;
  await img.decode();
  const tex = new THREE.Texture(img);
  tex.needsUpdate = true;
  return { tex, blob: null, kopfueber: false };
}
async function ladeFoto(url, aniso) {
  const b = await bildTextur(url);
  b.tex.colorSpace = THREE.SRGBColorSpace; b.tex.anisotropy = aniso;
  b.tex.wrapS = b.tex.wrapT = THREE.ClampToEdgeWrapping;
  return b;
}
/** Kleiner Farb-Sampler über ein Luftbild (für Baumkronen). b: Ergebnis von bildTextur. */
async function samplerFrom(b, size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  // aufrecht und schon verkleinert entpacken lassen (neben dem Hauptfaden), sonst das Bild selbst
  const klein = b.blob ? await createImageBitmap(b.blob, { resizeWidth: size, resizeHeight: size, resizeQuality: 'medium' }) : b.tex.image;
  g.drawImage(klein, 0, 0, size, size);
  if (b.blob) klein.close();
  const d = g.getImageData(0, 0, size, size).data;
  return (u, v, out) => {
    const x = Math.min(size - 1, Math.max(0, (u * size) | 0)), y = Math.min(size - 1, Math.max(0, (v * size) | 0));
    const i = (y * size + x) * 4;
    return out.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Höhenraster
// ---------------------------------------------------------------------------------------------------------------
/** gzip auspacken → Uint8Array (nicht gepackt: unverändert) */
export async function entpacken(buf) {
  const b = new Uint8Array(buf);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b;
  if (typeof DecompressionStream === 'undefined') return (await import('three/addons/libs/fflate.module.js')).gunzipSync(b);
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
/**
 * Höhenraster auspacken (1 m je Punkt, T = meta.terrain) → Uint16Array, Höhe = T.hmin + T.scale × Wert, Zeile für Zeile nach Süden.
 * Trägt in T ein, was alle Rechnungen brauchen: Nordwestecke x0, z0 und Punkte je Zeile und Spalte nx, nz.
 * Alte Karten: roh und quadratisch um die Mitte. Große Karten (tools/much_bauen.py): gepackt sind die Abweichungen vom Nachbarn
 * links + oben − links oben, Vorzeichen eingefaltet, erst alle unteren, dann alle oberen Bytes, darüber gzip.
 */
export async function gelaendeLesen(buf, T) {
  if (T.n) {
    T.x0 = T.z0 = -T.half; T.nx = T.nz = T.n;
    return new Uint16Array(buf);
  }
  const b = await entpacken(buf);
  const { nx, nz } = T, N = nx * nz, q = new Uint16Array(N);
  if (b.length !== 2 * N) throw new Error(`Höhenraster passt nicht: ${b.length} statt ${2 * N} Bytes`);
  for (let j = 0, i = 0; j < nz; j++) {
    for (let k = 0, zeile = 0; k < nx; k++, i++) {              // zeile: Summe der Abweichungen dieser Zeile bis hier
      const f = b[i] | (b[N + i] << 8);
      zeile += f & 1 ? -((f + 1) >> 1) : f >> 1;
      q[i] = zeile + (j ? q[i - nx] : 0);
    }
  }
  return q;
}
/** Geländehöhe an einer beliebigen Stelle, zwischen den Punkten gemittelt; außerhalb des Rasters gilt der Rand. */
export function hoehenFunktion(T, q) {
  const { x0, z0, nx, nz, hmin, scale: sc } = T;
  return (x, z) => {
    let gx = x - x0, gz = z - z0;
    gx = gx < 0 ? 0 : gx > nx - 1.001 ? nx - 1.001 : gx;
    gz = gz < 0 ? 0 : gz > nz - 1.001 ? nz - 1.001 : gz;
    const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * nx + ix;
    return hmin + sc * ((q[i] * (1 - fx) + q[i + 1] * fx) * (1 - fz) + (q[i + nx] * (1 - fx) + q[i + nx + 1] * fx) * fz);
  };
}

/**
 * Welche Rasterpunkte des Geländes liegen unter Asphalt oder Pflaster (mit 70 cm Rand)? linien = [{ linie: [x, z, …], width }],
 * umrisse = [[[x, z], …], …]; tris = Dreiecke [x, y, z, …] von Pflaster mit eigener Höhe (Kirchplatz).
 * → { raster (wie das Höhenraster), oben(x, z, k) = so hoch darf das gezeichnete Gelände dort höchstens stehen, deckel }.
 * gelaendeKacheln drückt es dort unter den Belag.
 */
export function belagRaster(T, H, Hd, linien, umrisse = [], tris = [], stufen = 0) {
  const { x0, z0, nx, nz } = T, B = new Uint8Array(nx * nz), RAND = 0.7;
  for (const { linie: p, width } of linien) {
    const r = width / 2 + RAND, r2 = r * r;
    for (let n = 0; n + 3 < p.length; n += 2) {
      const ax = p[n], az = p[n + 1], ex = p[n + 2] - ax, ez = p[n + 3] - az, l2 = ex * ex + ez * ez || 1e-9;
      const i0 = Math.max(0, Math.ceil(Math.min(ax, ax + ex) - r - x0)), i1 = Math.min(nx - 1, Math.floor(Math.max(ax, ax + ex) + r - x0));
      const j0 = Math.max(0, Math.ceil(Math.min(az, az + ez) - r - z0)), j1 = Math.min(nz - 1, Math.floor(Math.max(az, az + ez) + r - z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = x0 + i - ax, z = z0 + j - az, t = Math.max(0, Math.min(1, (x * ex + z * ez) / l2)), dx = x - ex * t, dz = z - ez * t;
        if (dx * dx + dz * dz < r2) B[j * nx + i] = 1;
      }
    }
  }
  for (const r of umrisse) {
    let u = Infinity, o = -Infinity;
    for (const p of r) { u = Math.min(u, p[1]); o = Math.max(o, p[1]); }
    for (let j = Math.max(0, Math.ceil(u - z0)); j <= Math.min(nz - 1, Math.floor(o - z0)); j++) {
      const z = z0 + j + 1e-4, xs = [];
      for (let n = 0; n < r.length; n++) { const [ax, az] = r[n], [bx, bz] = r[(n + 1) % r.length]; if ((az > z) !== (bz > z)) xs.push(ax + (bx - ax) * (z - az) / (bz - az)); }
      xs.sort((a, b) => a - b);
      for (let n = 0; n + 1 < xs.length; n += 2) for (let i = Math.max(0, Math.ceil(xs[n] - RAND - x0)); i <= Math.min(nx - 1, Math.floor(xs[n + 1] + RAND - x0)); i++) B[j * nx + i] = 1;
    }
  }
  // Pflaster mit eigener Höhe: 6 cm darunter, auch im Raster gleich neben seinem Rand; was mehr als einen halben Meter höher liegt, ist
  // schon das Gelände hinter der nächsten Mauer und bleibt. Ausnahme in den ersten stufen Zahlen von tris (Kirchplatz): Steht der Punkt
  // unter dem Pflaster oder in der Mauer daneben (50 cm), geht er mit hinunter, sonst käme der Hang vor der Mauer heraus
  const deckel = new Map(), drunter = new Set();
  for (const runde of [0, 1]) for (let n = 0; n < tris.length; n += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tris.slice(n, n + 9), det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(det) < 1e-4) continue;
    for (let z = Math.ceil(Math.min(az, bz, cz) - RAND); z <= Math.max(az, bz, cz) + RAND; z++) for (let x = Math.ceil(Math.min(ax, bx, cx) - RAND); x <= Math.max(ax, bx, cx) + RAND; x++) {
      let d2 = Infinity, y = 0;
      const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / det, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / det;
      if (u >= 0 && v >= 0 && u + v <= 1) { d2 = 0; y = ay + u * (by - ay) + v * (cy - ay); }
      else for (const [px, py, pz, qx, qy, qz] of [[ax, ay, az, bx, by, bz], [bx, by, bz, cx, cy, cz], [cx, cy, cz, ax, ay, az]]) {
        const ex = qx - px, ez = qz - pz, t = Math.max(0, Math.min(1, ((x - px) * ex + (z - pz) * ez) / (ex * ex + ez * ez || 1))), d = (x - px - ex * t) ** 2 + (z - pz - ez * t) ** 2;
        if (d < d2) { d2 = d; y = py + (qy - py) * t; }
      }
      const k = (z - z0) * nx + x - x0;
      if (!runde) { if (d2 < 0.25 && n < stufen) drunter.add(k); continue; }
      if (d2 > RAND * RAND || (H(x, z) > y + 0.5 && !(n < stufen && drunter.has(k)))) continue;
      B[k] = 1; deckel.set(k, Math.min(deckel.get(k) ?? Infinity, y - 0.06));
    }
  }
  return { raster: B, deckel, oben: (x, z, k) => Math.min(Hd(x, z), deckel.get(k) ?? Infinity) };
}

// ---------------------------------------------------------------------------------------------------------------
// Luftbild
// ---------------------------------------------------------------------------------------------------------------
const BOGEN_AN = 300, BOGEN_AUS = 420;      // Abstand zum Bogenrand (m): ab hier laden, ab hier freigeben
const ZUGLEICH = 4;                         // so viele Bögen höchstens auf einmal holen

/** Für addRoof: Dächer bekommen Koordinaten in Metern (x, 1 − z), das Hausmaterial rechnet sie auf sein Bild um. */
export const WELT = { x0: 0, spanX: 1, z0: 0, spanZ: 1 };
/** Dachkoordinaten → Bild: xy = Faktor, zw = Verschiebung. L = Nordwestecke x0, z0 und Größe b × t des Bildes in Metern. */
export const dachLage = (L, v = new THREE.Vector4()) => v.set(1 / L.b, 1 / L.t, -L.x0 / L.b, 1 + (L.z0 - 1) / L.t);
/** Geländekoordinaten (x, z) → Bild, Norden oben. */
function einordnen(tex, L) {
  tex.matrixAutoUpdate = false;
  tex.matrix.set(1 / L.b, 0, -L.x0 / L.b, 0, -1 / L.t, 1 + L.z0 / L.t, 0, 0, 1);
}
/** Abstand eines Punkts zu einem Rechteck (0 = darin). */
export const abstandZu = (r, x, z) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

export class Luftbild {
  /**
   * dop aus meta.json: weit { file, x0, z0, x1, z1 } und kacheln { ordner, m, rand, da: [[ix, iz], …] } (tools/luftbild_putzen.py),
   * kleine Karten near/far { file, half }. stand = '?v=…' für den Zwischenspeicher des Browsers.
   */
  constructor(dir, dop, stand) {
    this.dir = dir; this.stand = stand;
    this.boegen = new Map();
    this.m = 0;                              // Kantenlänge der Bögen, 0 = nur das feste Bild in der Mitte
    this.mitte = null;                       // kleine Karten: das scharfe Bild, bleibt immer geladen
    this.laufend = 0; this.plan = 0;
    this.weitBoden = this.weitHaus = this.aussenBoden = null;
    this.bodenArt = null;                    // (Material, Bogen oder null) → Änderungen am Bodenmaterial (Loch der Tiefgarage, Treppen)
    this.hausNeu = null;                     // (Textur, Lage) → Hausmaterial, setzt nrw-level.js
    const mittig = (h) => ({ x0: -h, z0: -h, b: 2 * h, t: 2 * h });
    if (dop.kacheln) {
      const { ordner, m, rand, da } = dop.kacheln, W = dop.weit;
      this.m = m;
      this.weit = { datei: W.file, lage: { x0: W.x0, z0: W.z0, b: W.x1 - W.x0, t: W.z1 - W.z0 }, tex: null, kopfueber: false };
      for (const [ix, iz] of da) this.boegen.set(ix + ',' + iz, this.bogen(`${ordner}${ix}_${iz}.webp`, { x0: ix * m, z0: iz * m, b: m, t: m }, rand));
    } else {
      this.weit = { datei: dop.far.file, lage: mittig(dop.far.half), tex: null, kopfueber: false };
      this.mitte = this.bogen(dop.near.file, mittig(dop.near.half), 0);
      this.boegen.set('mitte', this.mitte);
    }
  }
  bogen(datei, { x0, z0, b, t }, rand) {
    return { datei, x0, z0, x1: x0 + b, z1: z0 + t, lage: { x0: x0 - rand, z0: z0 - rand, b: b + 2 * rand, t: t + 2 * rand },
      boden: null, haus: null, bild: null, an: false, laedt: null, d: Infinity, wieder: 0 };
  }
  /** Das grobe Bild (und bei kleinen Karten das feste scharfe). farben = auch zum Ablesen von Farben vorbereiten → sampler(x, z, Farbe). */
  async grundbild(farben) {
    const [w] = await Promise.all([ladeFoto(this.dir + this.weit.datei + this.stand, 4), this.mitte && this.holen(this.mitte, farben)]);
    einordnen(w.tex, this.weit.lage);
    this.weit.tex = w.tex; this.weit.kopfueber = w.kopfueber;
    if (this.mitte) { if (!this.mitte.bild) throw new Error(this.mitte.datei + ' fehlt'); this.scharf(this.mitte); }
    if (!farben) return;
    const fern = await samplerFrom(w), nah = this.mitte?.farbe, um = (f, L) => (x, z, out) => f((x - L.x0) / L.b, (z - L.z0) / L.t, out);
    const F = um(fern, this.weit.lage), N = nah && um(nah, this.mitte.lage), M = this.mitte;
    this.farbe = (x, z, out) => (N && x > M.x0 && x < M.x1 && z > M.z0 && z < M.z1 ? N : F)(x, z, out);
  }
  /** Bogen holen; Fehler sind nicht schlimm, dann bleibt es dort beim groben Bild (nach 10 s neuer Versuch). */
  holen(B, farben = false) {
    if (B.bild) return Promise.resolve();
    B.laedt ||= (async () => {
      this.laufend++;
      try {
        const b = await ladeFoto(this.dir + B.datei + this.stand, 8);
        einordnen(b.tex, B.lage);
        if (farben) B.farbe = await samplerFrom(b);
        if (B !== this.mitte && B.d > BOGEN_AUS) { b.tex.dispose(); b.tex.image?.close?.(); }      // inzwischen weit weg
        else { B.bild = b.tex; B.kopfueber = b.kopfueber; }
      } catch (err) {
        B.wieder = performance.now() + 10000;
        console.warn('Luftbild nicht ladbar, dort bleibt das grobe:', B.datei, err);
      } finally { this.laufend--; B.laedt = null; }
    })();
    return B.laedt;
  }
  scharf(B) {
    B.an = true;
    if (B.boden) B.boden.map = B.bild;
    if (B.haus) { B.haus.dach.dopMap.value = B.bild; dachLage(B.lage, B.haus.dach.dopLage.value); }
  }
  frei(B) {
    if (B.boden) B.boden.map = this.weit.tex;
    if (B.haus) { B.haus.dach.dopMap.value = this.weit.tex; dachLage(this.weit.lage, B.haus.dach.dopLage.value); }
    B.bild.dispose(); B.bild.image?.close?.();
    B.bild = null; B.an = false;
  }
  /** Alle Bögen im Umkreis r holen und scharf stellen (vor dem ersten Bild). */
  async umgebung(x, z, r) {
    const nah = [];
    for (const B of this.boegen.values()) { B.d = abstandZu(B, x, z); if (B.d < r) nah.push(B); }
    await Promise.all(nah.map((B) => this.holen(B)));
    for (const B of nah) if (B.bild && !B.an) this.scharf(B);
  }
  /** Je Bild aufrufen: holt die Bögen rund um den Spieler, stellt höchstens einen je Bild scharf und gibt entfernte frei. */
  tick(x, z) {
    if (!this.m) return;
    const t = performance.now();
    if (t >= this.plan) {
      this.plan = t + 250;
      const los = [];
      for (const B of this.boegen.values()) {
        B.d = abstandZu(B, x, z);
        if (B.d > BOGEN_AUS) { if (B.bild) this.frei(B); }
        else if (B.d < BOGEN_AN && !B.bild && !B.laedt && t > B.wieder) los.push(B);
      }
      los.sort((a, b) => a.d - b.d);
      for (const B of los.slice(0, Math.max(0, ZUGLEICH - this.laufend))) this.holen(B);
    }
    let neu = null;
    for (const B of this.boegen.values()) if (B.bild && !B.an && (!neu || B.d < neu.d)) neu = B;
    if (neu) this.scharf(neu);
  }
  /** Karte verlassen: die Bögen freigeben, das grobe Bild und die Materialien bleiben für den nächsten Besuch. */
  loesen() {
    for (const B of this.boegen.values()) if (B !== this.mitte) { B.d = Infinity; if (B.bild) this.frei(B); }
    this.plan = 0;
  }
  /** Bogen, in dem das Rechteck ganz liegt, sonst null. */
  um(x0, z0, x1, z1) {
    const B = this.m ? this.boegen.get(Math.floor((x0 + x1) / 2 / this.m) + ',' + Math.floor((z0 + z1) / 2 / this.m)) : this.mitte;
    return B && x0 >= B.x0 && x1 <= B.x1 && z0 >= B.z0 && z1 <= B.z1 ? B : null;
  }
  bodenMaterial(tex, mehr = {}, bogen = null) {
    const m = new THREE.MeshLambertMaterial({ map: tex, color: '#d2d2d2', ...mehr });
    this.bodenArt?.(m, bogen);
    return m;
  }
  /** Bodenmaterial für ein Stück Gelände. */
  boden(x0, z0, x1, z1) {
    const B = this.um(x0, z0, x1, z1);
    if (!B) return (this.weitBoden ||= this.bodenMaterial(this.weit.tex));
    return (B.boden ||= this.bodenMaterial(B.an ? B.bild : this.weit.tex, {}, B));
  }
  /** Bodenmaterial für den groben Rand außerhalb der Kacheln (kleine Karten), liegt im Zweifel dahinter. */
  aussen() {
    return (this.aussenBoden ||= this.bodenMaterial(this.weit.tex, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }));
  }
  /** Hausmaterial für ein Feld: Dächer mit dem Luftbild dieser Stelle. */
  haus(x0, z0, x1, z1) {
    const B = this.um(x0, z0, x1, z1);
    if (!B) return (this.weitHaus ||= this.hausNeu(this.weit.tex, this.weit.lage));
    return (B.haus ||= B.an ? this.hausNeu(B.bild, B.lage) : this.hausNeu(this.weit.tex, this.weit.lage));
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Gelände
// ---------------------------------------------------------------------------------------------------------------
const LOCH_MAX = 14;                       // so viele Felder höchstens je Bogen des Luftbilds
/**
 * Felder, in denen das Gelände nicht gezeichnet wird (der Shader verwirft es): Dort liegen Treppen und Bodenplatten, durch die es im 1-m-Raster
 * sonst sticht. felder = [{ r: konvexer Umriss [[x, z], …] mit 3 oder 4 Ecken, luft: je Kante, so weit innerhalb fängt das Loch an (negativ = außerhalb) }].
 * Einmal je Geländematerial von Much, nach tiefgarageLoch (much-schulstrasse.js): Von dort kommt vTgXZ, die Stelle auf der Karte. bogen = Fläche dieses
 * Materials { x0, z0, x1, z1 }: Nur die Felder darin kommen als Werte in den Shader, Material ohne Feld bleibt, wie es ist.
 */
export function bodenLoecher(mat, felder, bogen) {
  if (mat.userData.loecher || !mat.userData.tiefgarage || !bogen) return;
  const werte = new Float32Array(LOCH_MAX * 20);           // je Feld: Mitte und halbe Größe, dann vier Kanten n·p > d
  let zahl = 0;
  for (const { r, luft } of felder) {
    const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]), a0 = Math.min(...xs), a1 = Math.max(...xs), b0 = Math.min(...zs), b1 = Math.max(...zs), mx = (a0 + a1) / 2, mz = (b0 + b1) / 2;
    if (a1 < bogen.x0 - 1 || a0 > bogen.x1 + 1 || b1 < bogen.z0 - 1 || b0 > bogen.z1 + 1) continue;
    if (zahl === LOCH_MAX) { console.warn('Zu viele Löcher im Gelände bei', mx, mz); break; }
    werte.set([mx, mz, (a1 - a0) / 2 + 0.4, (b1 - b0) / 2 + 0.4], zahl * 20);
    for (let k = 0; k < 4; k++) {
      const i = k % r.length, a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l], um = Math.sign((mx - a[0]) * n[0] + (mz - a[1]) * n[1]);
      werte.set([n[0] * um, n[1] * um, (a[0] * n[0] + a[1] * n[1]) * um + luft[i], 0], zahl * 20 + 4 + k * 4);
    }
    zahl++;
  }
  if (!zahl) return;
  mat.userData.loecher = true;
  const vorher = mat.onBeforeCompile, name = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, renderer) => {
    vorher.call(mat, sh, renderer);
    sh.uniforms.loch = { value: werte }; sh.uniforms.lochZahl = { value: zahl };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec4 loch[ ${LOCH_MAX * 5} ];\nuniform int lochZahl;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  for ( int i = 0; i < lochZahl; i ++ ) {
    vec4 k = loch[ i * 5 ];
    if ( abs( vTgXZ.x - k.x ) < k.z && abs( vTgXZ.y - k.y ) < k.w ) {
      vec3 p = vec3( vTgXZ, - 1.0 );
      if ( dot( loch[ i * 5 + 1 ].xyz, p ) > 0.0 && dot( loch[ i * 5 + 2 ].xyz, p ) > 0.0 && dot( loch[ i * 5 + 3 ].xyz, p ) > 0.0 && dot( loch[ i * 5 + 4 ].xyz, p ) > 0.0 ) discard;
    }
  }`);
  };
  mat.customProgramCacheKey = () => name + '+loecher';
  mat.needsUpdate = true;
}

export const CHUNK = 64;                    // Geländekachel (m)
const LOD_STEP = [1, 2, 4, 8];              // Rasterweite je Stufe (m)
const LOD_DIST = [40, 110, 220];            // Abstand zum Kachelrand, ab dem die nächste Stufe gilt
const LOD_NASS = [90, 200, 300];            // dasselbe für Kacheln mit Bach oder Teich: im groben Raster wäre das Bett zugeschüttet
const LOD_WEG = 96;                         // so viel weiter weg wird eine feine Stufe wieder freigegeben
const SKIRT = 3;                            // Schürzentiefe (m) gegen Risse zwischen den Stufen
const SICHT = 510;                          // weiter reicht die Kamera nicht (500 m, dort ist der Nebel längst dicht)

/** Index einer Geländekachel mit s×s Zellen + Schürze (für alle Kacheln derselben Stufe geteilt). */
function chunkIndex(s) {
  const cnt = s + 1, idx = [];
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const a = j * cnt + i, b = a + 1, c = a + cnt, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const ring = [];                  // Rand umlaufend: unten (+x), rechts (+z), oben (−x), links (−z)
  for (let i = 0; i < s; i++) ring.push(i);
  for (let j = 0; j < s; j++) ring.push(j * cnt + s);
  for (let i = s; i > 0; i--) ring.push(s * cnt + i);
  for (let j = s; j > 0; j--) ring.push(j * cnt);
  const base = cnt * cnt, nb = ring.length;
  for (let k = 0; k < nb; k++) {    // Schürzen-Vierecke zeigen nach außen
    const k2 = (k + 1) % nb;
    idx.push(ring[k], ring[k2], base + k, ring[k2], base + k2, base + k);
  }
  const n = base + nb;
  return new THREE.BufferAttribute(n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1);
}

/**
 * Geländekacheln über der Fläche F = { x0, z0, x1, z1 } (Seiten Vielfache von CHUNK, ganze Meter), aus dem Höhenraster T, q.
 * → { group, tick(x, z, alles) }: tick wählt je Bild die Stufen rund um den Spieler und baut fehlende, höchstens gut 3 ms je Bild;
 * alles = ohne Grenze (vor dem ersten Bild). nass(x0, z0, x1, z1) = Wasser in der Kachel? luft = Pause für den Browser (nrw-level.js); null, wenn die Karte gewechselt wurde.
 */
export async function gelaendeKacheln(T, q, lb, F, luft, nass = null, belagRechnen = null, alt = null) {
  // Unter welchem Belag das Gelände liegt, braucht nur, wer neu rechnet: aus dem Speicher (alt) geht es ohne
  let belag = null;
  const belagDa = () => { if (belagRechnen) { belag = belagRechnen(); belagRechnen = null; } };
  const { x0: X0, z0: Z0, nx, nz, hmin, scale } = T;
  const hoehe = (x, z) => {                                       // ganze Meter
    let i = x - X0, j = z - Z0;
    i = i < 0 ? 0 : i >= nx ? nx - 1 : i; j = j < 0 ? 0 : j >= nz ? nz - 1 : j;
    return hmin + scale * q[j * nx + i];
  };
  const index = LOD_STEP.map((st) => chunkIndex(CHUNK / st));
  /**
   * Asphalt und Pflaster liegen ein paar Zentimeter über dem Gelände und sind zwischen ihren Eckpunkten gerade. Wo das Gelände auf
   * einem Meter einen Buckel oder eine Kante hat, käme es trotzdem durch. In der feinsten Stufe werden solche Punkte unter dem Belag
   * deshalb gekappt: so weit, wie der Punkt über die Verbindung seiner Nachbarn ragt.
   */
  const kappen = (x, z) => {
    const i = x - X0, j = z - Z0, k = j * nx + i;
    if (i < 1 || j < 1 || i > nx - 2 || j > nz - 2 || !belag.raster[k]) return 0;
    const h = q[k], o = q[k - nx], u = q[k + nx], l = q[k - 1], r = q[k + 1], or = q[k - nx + 1], ul = q[k + nx - 1];
    const e = scale * Math.max(h - (l + r) / 2, h - (o + u) / 2, h - (q[k - nx - 1] + q[k + nx + 1]) / 2, h - (or + ul) / 2, (or + h - o - r) / 2, (h + ul - l - u) / 2) - 0.035;
    return Math.max(0, Math.min(0.4, e), belag.deckel.has(k) ? hoehe(x, z) - belag.deckel.get(k) : 0);
  };
  /**
   * In den groben Stufen läuft das Gelände gerade von Punkt zu Punkt (alle 2, 4, 8 m) und deckte so Straßen zu, die in einer Mulde
   * liegen. Wie weit müssen seine Eckpunkte herunter, damit es überall unter dem Belag bleibt? So wenig wie nötig, auf die drei Ecken
   * des Dreiecks verteilt. Eine Zelle Rand rundum, damit Nachbarkacheln am gemeinsamen Rand auf dasselbe kommen.
   */
  const druecken = (x0, z0, st) => {
    const s = CHUNK / st, b = s + 3, ab = new Float32Array(b * b), P = [];
    const eck = (i, j) => hoehe(x0 + (i - 1) * st, z0 + (j - 1) * st);
    for (let z = Math.max(Z0, z0 - st); z <= Math.min(Z0 + nz - 1, z0 + CHUNK + st); z++) for (let x = Math.max(X0, x0 - st); x <= Math.min(X0 + nx - 1, x0 + CHUNK + st); x++) {
      const n = (z - Z0) * nx + x - X0;
      if (!belag.raster[n]) continue;
      const i = Math.min(s + 1, Math.floor((x - x0) / st) + 1), j = Math.min(s + 1, Math.floor((z - z0) / st) + 1), u = (x - x0) / st + 1 - i, v = (z - z0) / st + 1 - j;
      const B = eck(i + 1, j), C = eck(i, j + 1), vorn = u + v <= 1, A = vorn ? eck(i, j) : eck(i + 1, j + 1);
      const wA = vorn ? 1 - u - v : u + v - 1, wB = vorn ? u : 1 - v, wC = vorn ? v : 1 - u, zuviel = A * wA + B * wB + C * wC - belag.oben(x, z, n) - 0.02;
      if (zuviel > 0) P.push(vorn ? j * b + i : (j + 1) * b + i + 1, j * b + i + 1, (j + 1) * b + i, wA, wB, wC, zuviel, wA * wA + wB * wB + wC * wC);
    }
    for (let runde = 0; runde < 5; runde++) for (let k = 0; k < P.length; k += 8) {
      const a = P[k], c = P[k + 1], d = P[k + 2], f = (P[k + 6] - ab[a] * P[k + 3] - ab[c] * P[k + 4] - ab[d] * P[k + 5]) / P[k + 7];
      if (f > 0.002) { ab[a] += f * P[k + 3]; ab[c] += f * P[k + 4]; ab[d] += f * P[k + 5]; }
    }
    return (i, j) => ab[(j + 1) * b + i + 1];
  };
  // Die Normalen kommen in allen Stufen aus den Nachbarn im 1-m-Raster: beim Wechsel der Stufe springt das Licht nicht
  const geometrie = (x0, z0, stufe) => {
    const da = alt?.[stufe + '_' + x0 + '_' + z0];
    if (da) return fertig(da.p, da.n, stufe);
    belagDa();
    const st = LOD_STEP[stufe], s = CHUNK / st, cnt = s + 1, nv = cnt * cnt + 4 * s, ab = !belag ? null : st > 1 ? druecken(x0, z0, st) : (i, j) => kappen(x0 + i, z0 + j);
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
    const put = (k, x, z, ab) => {
      const nX = hoehe(x - 1, z) - hoehe(x + 1, z), nZ = hoehe(x, z - 1) - hoehe(x, z + 1), l = Math.hypot(nX, 2, nZ);
      pos[k * 3] = x; pos[k * 3 + 1] = hoehe(x, z) - ab; pos[k * 3 + 2] = z;
      nor[k * 3] = nX / l; nor[k * 3 + 1] = 2 / l; nor[k * 3 + 2] = nZ / l;
    };
    for (let j = 0; j < cnt; j++) for (let i = 0; i < cnt; i++) put(j * cnt + i, x0 + i * st, z0 + j * st, ab ? ab(i, j) : 0);
    let k = cnt * cnt;                // Schürze: Randpunkte in derselben Reihenfolge wie chunkIndex, abgesenkt
    for (let i = 0; i < s; i++) put(k++, x0 + i * st, z0, SKIRT);
    for (let j = 0; j < s; j++) put(k++, x0 + CHUNK, z0 + j * st, SKIRT);
    for (let i = s; i > 0; i--) put(k++, x0 + i * st, z0 + CHUNK, SKIRT);
    for (let j = s; j > 0; j--) put(k++, x0, z0 + j * st, SKIRT);
    if (merkt) merkt[stufe + '_' + x0 + '_' + z0] = { p: pos, n: nor };
    return fertig(pos, nor, stufe);
  };
  let merkt = belagRechnen && !alt ? {} : null;
  function fertig(pos, nor, stufe) {
    const uv = new Float32Array(pos.length / 3 * 2);
    for (let k = 0, i = 0; k < pos.length; k += 3) { uv[i++] = pos[k]; uv[i++] = pos[k + 2]; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index[stufe]);
    g.computeBoundingSphere();
    return g;
  }
  const weg = (g) => { g.setIndex(null); g.dispose(); };          // der Index gehört allen Kacheln der Stufe: nicht mit freigeben

  const group = new THREE.Group(), kacheln = [];
  group.name = 'gelaende';
  for (let z0 = F.z0; z0 < F.z1; z0 += CHUNK) for (let x0 = F.x0; x0 < F.x1; x0 += CHUNK) {
    const grob = geometrie(x0, z0, 3), m = new THREE.Mesh(grob, lb.boden(x0, z0, x0 + CHUNK, z0 + CHUNK));
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;                                    // steht im Ursprung
    group.add(m);
    kacheln.push({ m, geos: [null, null, null, grob], stufe: 3, x0, z0, x1: x0 + CHUNK, z1: z0 + CHUNK, d: 0, soll: 3, ab: nass?.(x0, z0, x0 + CHUNK, z0 + CHUNK) ? LOD_NASS : LOD_DIST });
    if (luft && !(await luft())) return null;
  }
  group.userData.dispose = () => {
    for (const c of kacheln) for (const g of c.geos) if (g) weg(g);
    kacheln.length = 0;
  };
  const zeige = (c, stufe) => { c.stufe = stufe; c.m.geometry = c.geos[stufe]; };
  const fehlt = [];
  const tick = (px, pz, alles = false) => {
    fehlt.length = 0;
    for (const c of kacheln) {
      const d = c.d = abstandZu(c, px, pz);
      c.m.visible = d < SICHT;
      c.soll = d < c.ab[0] ? 0 : d < c.ab[1] ? 1 : d < c.ab[2] ? 2 : 3;
      if (c.geos[c.soll]) { if (c.stufe !== c.soll) zeige(c, c.soll); }
      else fehlt.push(c);
      for (let k = 0; k < 3; k++) if (c.geos[k] && k !== c.stufe && d > c.ab[k] + LOD_WEG) { weg(c.geos[k]); c.geos[k] = null; }
    }
    if (!fehlt.length) return;
    fehlt.sort((a, b) => a.d - b.d);
    const t0 = performance.now();
    for (const c of fehlt) {                                       // bis eine Kachel dran ist, zeigt sie die Stufe, die sie hat
      c.geos[c.soll] = geometrie(c.x0, c.z0, c.soll);
      zeige(c, c.soll);
      if (!alles && performance.now() - t0 > 3) break;
    }
  };
  /** Nach dem ersten Bild: gebaute Kacheln zum Aufheben (null = kamen aus dem Speicher), den Belag für spätere Stufen schon rechnen */
  const mitschrift = () => { const m = merkt; merkt = null; alt = null; return m; };
  return { group, tick, mitschrift, belagDa };
}

/**
 * Wiese rund um die große Karte: führt die Höhen am Rand weit Meter weiter, damit hinter dem Zaun nicht nach gut 100 m die Welt
 * aufhört. Raster 32 m; F = Fläche der Geländekacheln, ihre Schürzen verdecken die Fuge. In Stücken von 256 m:
 * → [{ g, x0, z0, x1, z1 }], weit entfernte blendet die Karte aus wie alles andere (sonst steht die Wiese als Streifen über dem Horizont).
 */
export function wiesenRand(H, F, weite, mat) {
  const ST = 32, TEIL = 256, X1 = F.x1 + weite, Z1 = F.z1 + weite, raus = [];
  for (let z0 = F.z0 - weite; z0 < Z1; z0 += TEIL) for (let x0 = F.x0 - weite; x0 < X1; x0 += TEIL) {
    const x1 = Math.min(x0 + TEIL, X1), z1 = Math.min(z0 + TEIL, Z1), pos = [], nor = [], uv = [], idx = [], nr = new Map();
    const punkt = (x, z) => {
      const key = (z - z0) * 1000 + x - x0;
      let k = nr.get(key);
      if (k === undefined) {
        nr.set(key, k = pos.length / 3);
        const nX = H(x - ST, z) - H(x + ST, z), nZ = H(x, z - ST) - H(x, z + ST), l = Math.hypot(nX, 2 * ST, nZ);
        pos.push(x, H(x, z) - 0.15, z); nor.push(nX / l, 2 * ST / l, nZ / l); uv.push(x / 8, z / 8);
      }
      return k;
    };
    for (let z = z0; z < z1; z += ST) for (let x = x0; x < x1; x += ST) {
      if (x >= F.x0 && x + ST <= F.x1 && z >= F.z0 && z + ST <= F.z1) continue;
      const a = punkt(x, z), b = punkt(x + ST, z), c = punkt(x, z + ST), d = punkt(x + ST, z + ST);
      idx.push(a, c, b, b, c, d);
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.name = 'wiesenrand';
    raus.push({ g: m, x0, z0, x1, z1 });
  }
  return raus;
}

/** Grober Geländering um die Kacheln einer kleinen Karte (Raster step) mit Loch für die Mitte. */
export function gelaendeRing(H, ext, step, hole, mat, yOff) {
  const cnt = Math.round(2 * ext / step) + 1;
  const pos = new Float32Array(cnt * cnt * 3), uv = new Float32Array(cnt * cnt * 2);
  for (let j = 0; j < cnt; j++) for (let i = 0; i < cnt; i++) {
    const x = -ext + i * step, z = -ext + j * step, k = j * cnt + i;
    pos[k * 3] = x; pos[k * 3 + 1] = H(x, z) + yOff; pos[k * 3 + 2] = z;
    uv[k * 2] = x; uv[k * 2 + 1] = z;
  }
  const idx = [];
  for (let j = 0; j < cnt - 1; j++) for (let i = 0; i < cnt - 1; i++) {
    const x0 = -ext + i * step, z0 = -ext + j * step;
    if (hole && x0 >= -hole && x0 + step <= hole && z0 >= -hole && z0 + step <= hole) continue;
    const a = j * cnt + i, b = a + 1, c = a + cnt, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}
