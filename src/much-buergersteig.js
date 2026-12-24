/**
 * Bürgersteige in Much (Sven, 23.12.2026): gepflasterter Gehweg mit Bordstein neben den Fahrbahnen, vor Garagen und
 * Zufahrten abgesenkt, dazu die gepflasterten Parkbuchten an der Hauptstraße und die weißen Blindenstreifen an den
 * Haltestellen. An der Hauptstraße ist auch alles zwischen Bürgersteig und Häusern gepflastert. Dazu kommen der Asphalt in
 * den runden Ecken der Kreuzungen, der kleine Kreisverkehr am Ortseingang und die Zebrastreifen. Die Flächen misst
 * tools/buergersteige_finden.py aus Kataster, OpenStreetMap und Luftbild 10 cm (assets/nrw/much/buergersteige.json).
 *
 * buergersteige(daten) →
 *   strassen        { OSM-Weg: gemessene Fahrbahnbreite }, übernimmt nrw-level.js vor dem Zeichnen des Asphalts
 *   verlauf         { OSM-Weg: [m ab Anfang, Breite, m, Breite, …] }, wo die Fahrbahn unterwegs breiter oder schmaler wird
 *   hoehe(x, z)     Höhe des Gehwegs über dem Gelände (0 = keiner), zum Laufen und für alles, was darauf steht
 *   umrisse         alle Flächen als [[x, z], …]
 *   zebra           Zebrastreifen, nrw-level.js malt sie wie die Straßenlinien auf den Asphalt
 *   ohneLinie(x, z) Kreuzungsecke, Kreisverkehr oder Zebrastreifen: dort malt nrw-level.js keine Straßenlinien
 *   felder(H)       → { liste, dispose }, H = Geländehöhe; liste = [{ x0, z0, x1, z1, bauen(luft) → Group oder null }], damit
 *                   nrw-level.js erst rund um den Spieler bauen kann (luft = Pause für den Browser)
 *
 * Datei: geh = Stücke von höchstens 32 m: r = Umriss [x, z, …], k = je Kante 0 Schnitt / 1 Bordstein / 2 Rückseite,
 * d = Richtung der Straße, c = Farbe aus dem Luftbild, b = 1 Parkbucht (Pflaster in Höhe der Fahrbahn), 2 Asphalt,
 * 3 Vorplatz (n = Kanten des Bürgersteigs daneben [x0, z0, x1, z1], dort schließt er an und fällt zum Haus hin ab);
 * ab = Absenkungen [x, z, halbe Breite]; leit = Blindenstreifen [x0, z0, x1, z1, Breite];
 * zebra = [x, z, Fahrtrichtung x, z, Straßenbreite, Länge]; kreisel = { x, z, r Fahrbahn, ring, mitte, arme [Richtung, halbe Breite] }.
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=3';
import { bodenFlaeche, kreisRand } from './much-kleinteile.js?v=1';

const TEER = 0.08;          // so hoch zeichnet nrw-level.js den Asphalt über das Gelände (A_LIFT)
const BORD = 0.09;          // Bordstein über dem Asphalt
const TIEF = 0.02;          // abgesenkter Bordstein
const UEBERGANG = 0.8;      // Länge der Schräge neben einer Absenkung
const STEIN = 0.13;         // Breite des Bordsteins
const RASTER = 0.5;         // Zellen für die Laufhöhe
const VOR_UNTEN = 0.07;     // Vorplatz an der Hauswand über dem Gelände, damit er Türen und Schaufenster nicht verdeckt
const GEFAELLE = 0.05;      // so fällt er vom Bürgersteig zum Haus hin ab
const BUCKEL = 0.12;        // Mitte des kleinen Kreisverkehrs über der Fahrbahn
const STRICH = 0.11;        // Markierungen über dem Gelände, wie M_LIFT in nrw-level.js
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
    const um = t.b === 3 ? 3 : 1, ab = t.b && t.b !== 3 ? [] : daten.ab.filter(([x, z, w]) => x > x0 - w - um && x < x1 + w + um && z > z0 - w - um && z < z1 + w + um);
    return { r, k: t.k, d: t.d, c: t.c, b: t.b || 0, n: t.n || [], x0, x1, z0, z1, ab, dreh: a2 > 0 ? 1 : -1 };
  });
  /** Oberkante des Gehwegs über dem Gelände, an Absenkungen niedriger */
  const oben = (x, z, ab) => {
    let t = 1;
    for (const [ax, az, w] of ab) { const d = Math.hypot(x - ax, z - az); if (d < w + UEBERGANG) t = Math.min(t, d <= w ? 0 : (d - w) / UEBERGANG); }
    return TEER + TIEF + (BORD - TIEF) * t;
  };

  /** Oberkante eines Vorplatzes: am Bürgersteig so hoch wie dieser, zum Haus hin niedriger */
  const vorplatz = (x, z, s) => {
    let d2 = Infinity, px = x, pz = z;
    for (const [ax, az, bx, bz] of s.n) {
      const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / Math.max(1e-6, ex * ex + ez * ez)));
      const qx = ax + ex * t, qz = az + ez * t, q = (x - qx) ** 2 + (z - qz) ** 2;
      if (q < d2) { d2 = q; px = qx; pz = qz; }
    }
    return d2 < 81 ? Math.max(VOR_UNTEN, oben(px, pz, s.ab) - GEFAELLE * Math.sqrt(d2)) : VOR_UNTEN;
  };
  const hoch = (x, z, s) => (s.b === 3 ? vorplatz(x, z, s) : oben(x, z, s.ab));
  const kreisel = daten.kreisel || [], zebra = daten.zebra || [];
  const buckel = (k, x, z) => { const q = Math.hypot(x - k.x, z - k.z) / k.mitte; return TEER + 0.01 + (q < 1 ? BUCKEL * (1 - q * q) : 0); };

  // ---------- Raster für die Laufhöhe: Zeile für Zeile gefüllt, 1 = 1 mm (0 = kein Gehweg) ----------
  const gx = Math.floor(Math.min(...stuecke.map((s) => s.x0))), gz = Math.floor(Math.min(...stuecke.map((s) => s.z0)));
  const nx = Math.ceil((Math.max(...stuecke.map((s) => s.x1)) - gx) / RASTER) + 1, nz = Math.ceil((Math.max(...stuecke.map((s) => s.z1)) - gz) / RASTER) + 1;
  const BL = 64, nbx = Math.ceil(nx / BL), bloecke = new Array(nbx * Math.ceil(nz / BL)).fill(null);    // Blöcke von 32 m, nur wo es Gehwege gibt
  const ECKE = 255;                                                                                     // 255 = Asphalt in einer Kreuzungsecke
  for (const s of stuecke) {
    if (s.b === 1) continue;
    for (let j = Math.max(0, Math.floor((s.z0 - gz) / RASTER)); j < nz && gz + (j + 0.5) * RASTER <= s.z1; j++) {
      const z = gz + (j + 0.5) * RASTER, xs = [];
      for (let i = 0; i < s.r.length; i++) {
        const [ax, az] = s.r[i], [bx, bz] = s.r[(i + 1) % s.r.length];
        if ((az > z) !== (bz > z)) xs.push(ax + (bx - ax) * (z - az) / (bz - az));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let i = Math.max(0, Math.ceil((xs[k] - gx) / RASTER - 0.5)); i < nx && gx + (i + 0.5) * RASTER <= xs[k + 1]; i++) {
          const b = (bloecke[(j >> 6) * nbx + (i >> 6)] ||= new Uint8Array(BL * BL)), n = (j & 63) * BL + (i & 63);
          if (s.b === 2) b[n] ||= ECKE; else b[n] = Math.round(hoch(gx + (i + 0.5) * RASTER, z, s) * 1000);
        }
      }
    }
  }
  const wert = (x, z) => {
    const i = Math.floor((x - gx) / RASTER), j = Math.floor((z - gz) / RASTER);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return 0;
    const b = bloecke[(j >> 6) * nbx + (i >> 6)];
    return b ? b[(j & 63) * BL + (i & 63)] : 0;
  };
  const hoehe = (x, z) => {
    const w = wert(x, z);
    if (w && w !== ECKE) return w / 1000;
    for (const k of kreisel) if ((x - k.x) ** 2 + (z - k.z) ** 2 < k.mitte * k.mitte) return buckel(k, x, z);
    return 0;
  };
  const ohneLinie = (x, z) => wert(x, z) === ECKE || kreisel.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + 0.6)
    || zebra.some(([a, b, ux, uz, w, l]) => Math.abs((x - a) * ux + (z - b) * uz) < l / 2 + 0.6 && Math.abs((z - b) * ux - (x - a) * uz) < w / 2 + 1);

  function felder(H) {
    const BORDSTEIN = new THREE.Color('#c4c2ba'), ASPHALT = new THREE.Color('#5a5c60'), LEIT = new THREE.Color('#dedcd4'), WEISS = new THREE.Color('#e9e9e2');
    const texG = gehTextur(), texK = kleinTextur();
    const mats = {                                                                   // polygonOffset wie beim Asphalt: bleibt auch fern über dem groben Gelände
      geh: new THREE.MeshLambertMaterial({ map: texG, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
      bord: new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      bucht: new THREE.MeshLambertMaterial({ map: texK, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -3 }),
      wand: new THREE.MeshLambertMaterial({ vertexColors: true }),                    // senkrechte Kanten: ohne Vorzug, sonst scheinen sie als dunkle Linien durchs Pflaster
    };
    /** Senkrechte Kante, beleuchtet wie das Pflaster darüber */
    const kante = (T, a, b, c, d, nrm, col) => { const n = T.n.length; T.quad(a, b, c, d, nrm, col); for (let i = n; i < T.n.length; i += 3) { T.n[i] = nrm[0] * 0.4; T.n[i + 1] = 0.92; T.n[i + 2] = nrm[2] * 0.4; } };
    const nach = new Map();                                                          // Feld → seine Stücke und Blindenstreifen
    const feldVon = (x0, z0, x1, z1) => {
      const key = Math.floor(x0 / FELD) + ',' + Math.floor(z0 / FELD);
      let f = nach.get(key);
      if (!f) nach.set(key, f = { stuecke: [], leit: [], kreisel: [], x0, z0, x1, z1 });
      f.x0 = Math.min(f.x0, x0); f.x1 = Math.max(f.x1, x1); f.z0 = Math.min(f.z0, z0); f.z1 = Math.max(f.z1, z1);
      return f;
    };
    for (const s of stuecke) feldVon(s.x0, s.z0, s.x1, s.z1).stuecke.push(s);
    for (const l of daten.leit || []) feldVon(Math.min(l[0], l[2]), Math.min(l[1], l[3]), Math.max(l[0], l[2]), Math.max(l[1], l[3])).leit.push(l);
    for (const k of kreisel) feldVon(k.x - k.r - 3, k.z - k.r - 3, k.x + k.r + 3, k.z + k.r + 3).kreisel.push(k);
    const liste = [...nach.values()].map((f) => ({ x0: f.x0, z0: f.z0, x1: f.x1, z1: f.z1, bauen: (luft) => bauen(f, luft) }));
    const dispose = () => {
      for (const m of Object.values(mats)) m.dispose();
      texG.dispose(); texK.dispose();
    };
    return { liste, dispose };

  async function bauen(feld, luft) {
    const f = { geh: new Teil(), bord: new Teil(), bucht: new Teil(), wand: new Teil() };
    for (const s of feld.stuecke) {
      if (!(await luft())) return null;
      const col = new THREE.Color('#' + s.c), dreh = s.d;
      if (s.b === 2) { bodenFlaeche(f.bord, s.r, H, { lift: TEER, T: 2, col: ASPHALT }); continue; }
      if (s.b === 1) { bodenFlaeche(f.bucht, s.r, H, { lift: TEER + 0.016, kachel: 0.8, col, dreh }); continue; }
      const top = (x, z) => H(x, z) + hoch(x, z, s), hinten = col.clone().multiplyScalar(0.62);
      bodenFlaeche(f.geh, s.r, top, { lift: 0, kachel: 0.8, col, dreh });
      // Kanten: vorn der Bordstein (senkrecht und als heller Streifen obenauf), hinten eine flache Kante zum Garten.
      // Geteilt wird genau dort, wo auch das Pflaster geteilt ist (ganze Meter), sonst sticht es durch den Bordstein.
      for (let i = 0; i < s.r.length; i++) {
        const art = s.k[i]; if (art === '0') continue;
        const [ax, az] = s.r[i], [bx, bz] = s.r[(i + 1) % s.r.length], L = Math.hypot(bx - ax, bz - az);
        if (L < 0.02) continue;
        const ix = -(bz - az) / L * s.dreh, iz = (bx - ax) / L * s.dreh, ts = [0, 1];      // i = nach innen
        for (const [p, q] of [[ax, bx], [az, bz]]) for (let g = Math.floor(Math.min(p, q)) + 1; g < Math.max(p, q); g++) ts.push((g - p) / (q - p));
        ts.sort((a, b) => a - b);
        if (art === '1') bodenFlaeche(f.bord, [[ax, az], [bx, bz], [bx + ix * STEIN, bz + iz * STEIN], [ax + ix * STEIN, az + iz * STEIN]], top, { lift: 0.006, col: BORDSTEIN });
        for (let k = 0; k + 1 < ts.length; k++) {
          if ((ts[k + 1] - ts[k]) * L < 1e-3) continue;
          const px = ax + (bx - ax) * ts[k], pz = az + (bz - az) * ts[k], qx = ax + (bx - ax) * ts[k + 1], qz = az + (bz - az) * ts[k + 1];
          const auf = art === '1' ? 0.006 : 0, yp = top(px, pz) + auf, yq = top(qx, qz) + auf;
          kante(f.wand, [px, H(px, pz) - 0.03, pz], [qx, H(qx, qz) - 0.03, qz], [qx, yq, qz], [px, yp, pz], [-ix, 0, -iz], art === '1' ? BORDSTEIN : hinten);
        }
      }
    }
    for (const [x0, z0, x1, z1, w] of feld.leit) {                                  // Blindenstreifen
      const L = Math.hypot(x1 - x0, z1 - z0), m = Math.ceil(L), nxr = -(z1 - z0) / L * w / 2, nzr = (x1 - x0) / L * w / 2;
      const P = (t, s) => { const x = x0 + (x1 - x0) * t + nxr * s, z = z0 + (z1 - z0) * t + nzr * s; return [x, H(x, z) + (hoehe(x, z) || TEER + BORD) + 0.008, z]; };
      for (let k = 0; k < m; k++) f.bord.quad(P(k / m, -1), P((k + 1) / m, -1), P((k + 1) / m, 1), P(k / m, 1), [0, 1, 0], LEIT);
    }

    const flach = (P) => f.bord.quad(...P.map(([x, z]) => [x, H(x, z) + STRICH, z]), [0, 1, 0], WEISS);
    // kleiner Kreisverkehr: Buckel mit weißem Ring, Wartelinien an den Einfahrten, Striche an den Ausfahrten
    for (const k of feld.kreisel) {
      if (!(await luft())) return null;
      const oben = (x, z) => H(x, z) + buckel(k, x, z);
      bodenFlaeche(f.bord, kreisRand(k.x, k.z, k.mitte, 48), oben, { lift: 0, T: 0.5, col: new THREE.Color('#696b6e') });
      bodenFlaeche(f.bucht, kreisRand(k.x, k.z, k.mitte * 0.62, 36), oben, { lift: 0.006, kachel: 0.8, T: 0.5, col: new THREE.Color('#b9b7b0') });
      const bogen = (r0, r1, a0, a1) => {                                          // Stück eines Rings zwischen den Richtungen a0 und a1
        const m = Math.max(1, Math.ceil(Math.abs(a1 - a0) * r1 / 0.8)), P = (r, a) => [k.x + Math.cos(a) * r, k.z + Math.sin(a) * r];
        for (let i = 0; i < m; i++) { const a = a0 + (a1 - a0) * i / m, b = a0 + (a1 - a0) * (i + 1) / m; flach([P(r0, a), P(r1, a), P(r1, b), P(r0, b)]); }
      };
      bogen(k.ring - 0.35, k.ring, 0, Math.PI * 2);
      for (const [a, w] of k.arme) {                                               // rechts vor der Mittellinie kommt man an, links fährt man hinaus
        const ein = -1, r = k.r - 0.45, weit = Math.asin(Math.min(0.9, (w + 1.1) / r));
        for (let t = 0.12; t + 0.5 / r < weit; t += 0.75 / r) bogen(r - 0.25, r + 0.25, a + ein * t, a + ein * (t + 0.5 / r));
        for (let t = 0.12; t + 1 / r < weit; t += 2 / r) bogen(r - 0.06, r + 0.06, a - ein * t, a - ein * (t + 1 / r));
      }
    }

    const group = new THREE.Group();
    group.name = 'muchBuergersteige';
    for (const art of ['geh', 'bucht', 'bord', 'wand']) {
      const m = f[art].mesh(mats[art]); if (!m) continue;
      m.name = 'buergersteig_' + art; m.receiveShadow = true;
      group.add(m);
    }
    group.userData.dispose = () => { for (const m of group.children) m.geometry.dispose(); };
    return group;
  }
  }

  return { strassen: daten.strassen || {}, verlauf: daten.verlauf || {}, umrisse: stuecke.map((s) => s.r), zebra, hoehe, ohneLinie, felder };
}
