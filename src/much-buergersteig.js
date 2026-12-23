/**
 * Bürgersteige in Much (Sven, 23.12.2026): gepflasterter Gehweg mit Bordstein neben den Fahrbahnen, vor Garagen und
 * Zufahrten abgesenkt, dazu die gepflasterten Parkbuchten an der Hauptstraße und die weißen Blindenstreifen an den
 * Haltestellen. Die Flächen misst tools/buergersteige_finden.py aus Kataster, OpenStreetMap und Luftbild 10 cm
 * (assets/nrw/much/buergersteige.json).
 *
 * buergersteige(daten) →
 *   strassen        { OSM-Weg: gemessene Fahrbahnbreite }, übernimmt nrw-level.js vor dem Zeichnen des Asphalts
 *   hoehe(x, z)     Höhe des Gehwegs über dem Gelände (0 = keiner), zum Laufen und für alles, was darauf steht
 *   felder(H)       → { liste, dispose }, H = Geländehöhe; liste = [{ x0, z0, x1, z1, bauen(luft) → Group oder null }], damit
 *                   nrw-level.js erst rund um den Spieler bauen kann (luft = Pause für den Browser)
 *
 * Datei: geh = Stücke von höchstens 32 m: r = Umriss [x, z, …], k = je Kante 0 Schnitt / 1 Bordstein / 2 Rückseite,
 * d = Richtung der Straße, c = Farbe aus dem Luftbild, b = 1 Parkbucht (Pflaster in Höhe der Fahrbahn), 2 Asphalt;
 * ab = Absenkungen [x, z, halbe Breite]; leit = Blindenstreifen [x0, z0, x1, z1, Breite].
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=3';
import { bodenFlaeche } from './much-kleinteile.js?v=1';

const TEER = 0.08;          // so hoch zeichnet nrw-level.js den Asphalt über das Gelände (A_LIFT)
const BORD = 0.09;          // Bordstein über dem Asphalt
const TIEF = 0.02;          // abgesenkter Bordstein
const UEBERGANG = 0.8;      // Länge der Schräge neben einer Absenkung
const STEIN = 0.13;         // Breite des Bordsteins
const RASTER = 0.5;         // Zellen für die Laufhöhe
const FELD = 320;           // ein Mesh je Feld, damit nur gezeichnet wird, was im Bild ist

const textur = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
/** Rechteckpflaster 20 × 10 cm im Halbverband, fast weiß (die Farbe kommt aus dem Luftbild); Kachel 0,8 m. */
function gehTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#b3b2ac'; g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) {
    const l = 216 + ((r * 7 + ((k + 4) % 4) * 3) % 5) * 7;
    g.fillStyle = `rgb(${l},${l},${l - 3})`;
    g.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
  }
  return textur(c);
}
/** Kleinpflaster 10 × 10 cm mit dunklen Fugen für Buchten und Rinnen; Kachel 0,8 m. */
function kleinTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8b8a86'; g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) for (let k = -1; k < 8; k++) {
    const l = 186 + ((r * 5 + ((k + 8) % 8) * 3 + 1) % 6) * 10;
    g.fillStyle = `rgb(${l},${l},${l - 2})`;
    g.fillRect(k * 16 + (r % 2) * 8 + 1, r * 16 + 1, 14, 14);
  }
  return textur(c);
}

export function buergersteige(daten) {
  const stuecke = daten.geh.map((t) => {
    const r = [];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, a2 = 0;
    for (let i = 0; i < t.r.length; i += 2) {
      const x = t.r[i], z = t.r[i + 1], u = t.r[(i + 2) % t.r.length], v = t.r[(i + 3) % t.r.length];
      r.push([x, z]); a2 += x * v - u * z;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    const ab = t.b ? [] : daten.ab.filter(([x, z, w]) => x > x0 - w - 1 && x < x1 + w + 1 && z > z0 - w - 1 && z < z1 + w + 1);
    return { r, k: t.k, d: t.d, c: t.c, b: t.b || 0, x0, x1, z0, z1, ab, dreh: a2 > 0 ? 1 : -1 };
  });
  /** Oberkante des Gehwegs über dem Gelände, an Absenkungen niedriger */
  const oben = (x, z, ab) => {
    let t = 1;
    for (const [ax, az, w] of ab) { const d = Math.hypot(x - ax, z - az); if (d < w + UEBERGANG) t = Math.min(t, d <= w ? 0 : (d - w) / UEBERGANG); }
    return TEER + TIEF + (BORD - TIEF) * t;
  };

  // ---------- Raster für die Laufhöhe: Zeile für Zeile gefüllt, 1 = 1 mm (0 = kein Gehweg) ----------
  const gx = Math.floor(Math.min(...stuecke.map((s) => s.x0))), gz = Math.floor(Math.min(...stuecke.map((s) => s.z0)));
  const nx = Math.ceil((Math.max(...stuecke.map((s) => s.x1)) - gx) / RASTER) + 1, nz = Math.ceil((Math.max(...stuecke.map((s) => s.z1)) - gz) / RASTER) + 1;
  const BL = 64, nbx = Math.ceil(nx / BL), bloecke = new Array(nbx * Math.ceil(nz / BL)).fill(null);    // Blöcke von 32 m, nur wo es Gehwege gibt
  for (const s of stuecke) {
    if (s.b) continue;
    for (let j = Math.max(0, Math.floor((s.z0 - gz) / RASTER)); j < nz && gz + (j + 0.5) * RASTER <= s.z1; j++) {
      const z = gz + (j + 0.5) * RASTER, xs = [];
      for (let i = 0; i < s.r.length; i++) {
        const [ax, az] = s.r[i], [bx, bz] = s.r[(i + 1) % s.r.length];
        if ((az > z) !== (bz > z)) xs.push(ax + (bx - ax) * (z - az) / (bz - az));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let i = Math.max(0, Math.ceil((xs[k] - gx) / RASTER - 0.5)); i < nx && gx + (i + 0.5) * RASTER <= xs[k + 1]; i++) {
          (bloecke[(j >> 6) * nbx + (i >> 6)] ||= new Uint8Array(BL * BL))[(j & 63) * BL + (i & 63)] = Math.round(oben(gx + (i + 0.5) * RASTER, z, s.ab) * 1000);
        }
      }
    }
  }
  const hoehe = (x, z) => {
    const i = Math.floor((x - gx) / RASTER), j = Math.floor((z - gz) / RASTER);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return 0;
    const b = bloecke[(j >> 6) * nbx + (i >> 6)];
    return b ? b[(j & 63) * BL + (i & 63)] / 1000 : 0;
  };

  function felder(H) {
    const BORDSTEIN = new THREE.Color('#c4c2ba'), ASPHALT = new THREE.Color('#5a5c60'), LEIT = new THREE.Color('#dedcd4');
    const texG = gehTextur(), texK = kleinTextur();
    const mats = {                                                                   // polygonOffset wie beim Asphalt: bleibt auch fern über dem groben Gelände
      geh: new THREE.MeshLambertMaterial({ map: texG, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
      bord: new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      bucht: new THREE.MeshLambertMaterial({ map: texK, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -3 }),
    };
    const nach = new Map();                                                          // Feld → seine Stücke und Blindenstreifen
    const feldVon = (x0, z0, x1, z1) => {
      const key = Math.floor(x0 / FELD) + ',' + Math.floor(z0 / FELD);
      let f = nach.get(key);
      if (!f) nach.set(key, f = { stuecke: [], leit: [], x0, z0, x1, z1 });
      f.x0 = Math.min(f.x0, x0); f.x1 = Math.max(f.x1, x1); f.z0 = Math.min(f.z0, z0); f.z1 = Math.max(f.z1, z1);
      return f;
    };
    for (const s of stuecke) feldVon(s.x0, s.z0, s.x1, s.z1).stuecke.push(s);
    for (const l of daten.leit || []) feldVon(Math.min(l[0], l[2]), Math.min(l[1], l[3]), Math.max(l[0], l[2]), Math.max(l[1], l[3])).leit.push(l);
    const liste = [...nach.values()].map((f) => ({ x0: f.x0, z0: f.z0, x1: f.x1, z1: f.z1, bauen: (luft) => bauen(f, luft) }));
    const dispose = () => {
      for (const m of Object.values(mats)) m.dispose();
      texG.dispose(); texK.dispose();
    };
    return { liste, dispose };

  async function bauen(feld, luft) {
    const f = { geh: new Teil(), bord: new Teil(), bucht: new Teil() };
    for (const s of feld.stuecke) {
      if (!(await luft())) return null;
      const col = new THREE.Color('#' + s.c), dreh = s.d;
      if (s.b === 2) { bodenFlaeche(f.bord, s.r, H, { lift: TEER, T: 2, col: ASPHALT }); continue; }
      if (s.b === 1) { bodenFlaeche(f.bucht, s.r, H, { lift: TEER + 0.005, kachel: 0.8, T: 2, col, dreh }); continue; }
      const top = (x, z) => H(x, z) + oben(x, z, s.ab), hinten = col.clone().multiplyScalar(0.6);
      bodenFlaeche(f.geh, s.r, top, { lift: 0, kachel: 0.8, T: s.ab.length ? 1 : 2, col, dreh });
      // Kanten: vorn der Bordstein (senkrecht und als heller Streifen obenauf), hinten eine flache Kante zum Garten
      for (let i = 0; i < s.r.length; i++) {
        const art = s.k[i]; if (art === '0') continue;
        const [ax, az] = s.r[i], [bx, bz] = s.r[(i + 1) % s.r.length], L = Math.hypot(bx - ax, bz - az);
        if (L < 0.02) continue;
        const ix = -(bz - az) / L * s.dreh, iz = (bx - ax) / L * s.dreh, m = Math.max(1, Math.ceil(L / (s.ab.length ? 1 : 2)));   // i = nach innen
        for (let k = 0; k < m; k++) {
          const px = ax + (bx - ax) * k / m, pz = az + (bz - az) * k / m, qx = ax + (bx - ax) * (k + 1) / m, qz = az + (bz - az) * (k + 1) / m;
          const yp = top(px, pz), yq = top(qx, qz);
          f.bord.quad([px, H(px, pz) - 0.03, pz], [qx, H(qx, qz) - 0.03, qz], [qx, yq, qz], [px, yp, pz], [-ix, 0, -iz], art === '1' ? BORDSTEIN : hinten);
          if (art === '1') f.bord.quad([px, yp + 0.005, pz], [qx, yq + 0.005, qz], [qx + ix * STEIN, yq + 0.005, qz + iz * STEIN], [px + ix * STEIN, yp + 0.005, pz + iz * STEIN], [0, 1, 0], BORDSTEIN);
        }
      }
    }
    for (const [x0, z0, x1, z1, w] of feld.leit) {                                  // Blindenstreifen
      const L = Math.hypot(x1 - x0, z1 - z0), m = Math.ceil(L), nxr = -(z1 - z0) / L * w / 2, nzr = (x1 - x0) / L * w / 2;
      const P = (t, s) => { const x = x0 + (x1 - x0) * t + nxr * s, z = z0 + (z1 - z0) * t + nzr * s; return [x, H(x, z) + (hoehe(x, z) || TEER + BORD) + 0.008, z]; };
      for (let k = 0; k < m; k++) f.bord.quad(P(k / m, -1), P((k + 1) / m, -1), P((k + 1) / m, 1), P(k / m, 1), [0, 1, 0], LEIT);
    }

    const group = new THREE.Group();
    group.name = 'muchBuergersteige';
    for (const art of ['geh', 'bucht', 'bord']) {
      const m = f[art].mesh(mats[art]); if (!m) continue;
      m.name = 'buergersteig_' + art; m.receiveShadow = true;
      group.add(m);
    }
    group.userData.dispose = () => { for (const m of group.children) m.geometry.dispose(); };
    return group;
  }
  }

  return { strassen: daten.strassen || {}, hoehe, felder };
}
