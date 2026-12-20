/**
 * Aral-Tankstelle in Much, Marienfelder Straße 2 (am Kreisel Ost-Ausfahrt).
 *
 * In den LoD2-Gebäuden von Geobasis NRW fehlt die Tankstelle ganz; beim Einlesen hielt die Baumsuche Tankdach und
 * Ladendach für Bäume (tools/luftbild_putzen.py nimmt diese Stellen jetzt aus). Die Umrisse stammen aus
 * OpenStreetMap: Laden Weg 183365433 (Gewerbe, 1 Geschoss), Tankdach Weg 284039302, Nebendach Weg 255286434.
 *
 * Der Laden kommt als normales Gebäude über nrw-level.js (Wände, Dach aus dem Luftbild, Kollision), hier entstehen
 * Tankdach auf Stützen, Zapfinseln mit Säulen, Nebendach und die Glasfront des Ladens unterm Tankdach.
 * Schriftzug nur als einfache Schrift in Blau und Weiß, kein nachgezeichnetes Logo.
 */
import * as THREE from 'three';

/** Umrisse in Spielkoordinaten [x, z] */
export const ARAL = {
  laden: [[632.8, -20.4], [632.5, -21.3], [626.7, -19.1], [628.6, -12.7], [632.3, -8.5], [634.4, -4.3],
    [638.5, -5.7], [638.1, -6.9], [640.7, -7.9], [639.9, -9.9], [638.2, -14.2], [646.5, -17.4], [655.8, -21.0],
    [652.6, -29.2], [646.9, -27.0], [647.2, -26.0]],
  ladenHoehe: 6.2,           // Traufe: weißes Haus mit zwei Geschossen (Svens Bilder vom Kreisel)
  // Satteldächer über den beiden Flügeln: Mitte, Firstrichtung, Länge, Breite (an den Wänden gemessen)
  dachfluegel: [
    { c: [645.12, -21.59], a: [0.9327, -0.3604], L: 19.5, B: 8.8, solar: true },
    { c: [633.21, -13.08], a: [0.461, 0.886], L: 16.7, B: 6.0 },
  ],
  dach: [[627.4, -13.6], [617.3, -5.7], [625.9, 5.3], [635.1, -2.1], [632.0, -8.4]],
  nebendach: [[638.2, -14.2], [639.9, -9.9], [648.1, -13.2], [646.5, -17.4]],
  glas: [[628.6, -12.7], [632.3, -8.5], [634.4, -4.3]],       // Ladenfront zum Tankdach
};

const BLAU = '#0b4ea2';

/** Unterkante und Traufe des Ladens; nrw-level.js baut damit die Wände, hier sitzen die Dächer darauf. */
export function aralLadenHoehen(H) {
  let lo = Infinity, hi = -Infinity;
  for (const [x, z] of ARAL.laden) { const h = H(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return { y0: +(lo - 0.2).toFixed(2), y1: +(hi + ARAL.ladenHoehe).toFixed(2) };
}
const PX_M = 128;          // Blende: Pixel je Meter
const BLENDE_L = 8;        // Blende: ein Bild = 8 m

function blendeTextur() {
  const c = document.createElement('canvas');
  c.width = BLENDE_L * PX_M; c.height = PX_M;
  const g = c.getContext('2d');
  g.fillStyle = BLAU; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 100, c.width, 7);                             // feine Zierlinie unten
  g.font = 'bold 82px "Segoe UI", Arial, Helvetica, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Aral', c.width / 2, 54);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** Glasfront: ein Bild = 2,4 m breit × 2,75 m hoch (zwei Scheiben, Oberlicht). */
function glasTextur() {
  const W = 256, Hh = 294, s = W / 2.4;
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const g = c.getContext('2d');
  g.fillStyle = '#c9ced4'; g.fillRect(0, 0, W, Hh);             // Aluminiumrahmen
  const f = Math.round(0.06 * s), ober = Hh - Math.round(2.2 * s);
  for (const x0 of [0, W / 2]) {
    for (const [y0, y1] of [[f, ober - f / 2], [ober + f / 2, Hh - f]]) {
      const gr = g.createLinearGradient(x0, y0, x0 + W / 2, y1);
      gr.addColorStop(0, '#2d4152'); gr.addColorStop(0.55, '#1a2733'); gr.addColorStop(1, '#3a5266');
      g.fillStyle = gr; g.fillRect(x0 + f, y0, W / 2 - 2 * f, y1 - y0);
    }
  }
  g.fillStyle = 'rgba(255,255,255,0.10)';                     // Regale dahinter, nur angedeutet
  for (const h of [0.55, 1.05, 1.55]) g.fillRect(f * 2, Hh - Math.round(h * s), W - f * 4, 4);
  g.fillStyle = 'rgba(255,255,255,0.18)';                     // Spiegelung
  g.beginPath(); g.moveTo(W * 0.12, ober + 6); g.lineTo(W * 0.22, ober + 6); g.lineTo(W * 0.08, Hh - 8); g.lineTo(W * 0.02, Hh - 8); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** Sammelt Dreiecke; dreht jedes so, dass die Vorderseite zur angegebenen Normale zeigt. */
export class Teil {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  tri(a, b, c, nrm, col = null, ua = [0, 0], ub = [0, 0], uc = [0, 0]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * nrm[0] + cy * nrm[1] + cz * nrm[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) {
      this.p.push(p[0], p[1], p[2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.uv.push(u[0], u[1]);
      if (col) this.c.push(col.r, col.g, col.b);
    }
  }
  quad(a, b, c, d, nrm, col = null, ua, ub, uc, ud) {
    this.tri(a, b, c, nrm, col, ua, ub, uc);
    this.tri(a, c, d, nrm, col, ua, uc, ud);
  }
  /** Quader entlang der Einheitsrichtung (tx, tz), Unterkante y0. */
  box(cx, y0, cz, len, h, w, tx, tz, col) {
    const nx = -tz, nz = tx, hl = len / 2, hw = w / 2;
    const P = (sl, y, sw) => [cx + tx * sl * hl + nx * sw * hw, y, cz + tz * sl * hl + nz * sw * hw];
    const y1 = y0 + h;
    const lo = [P(-1, y0, -1), P(1, y0, -1), P(1, y0, 1), P(-1, y0, 1)];
    const hi = [P(-1, y1, -1), P(1, y1, -1), P(1, y1, 1), P(-1, y1, 1)];
    this.quad(hi[0], hi[1], hi[2], hi[3], [0, 1, 0], col);
    this.quad(lo[0], lo[1], hi[1], hi[0], [-nx, 0, -nz], col);
    this.quad(lo[2], lo[3], hi[3], hi[2], [nx, 0, nz], col);
    this.quad(lo[3], lo[0], hi[0], hi[3], [-tx, 0, -tz], col);
    this.quad(lo[1], lo[2], hi[2], hi[1], [tx, 0, tz], col);
  }
  mesh(mat) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
}

const mitte = (poly) => [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
const rahmen = (poly) => ({
  minX: Math.min(...poly.map(p => p[0])), maxX: Math.max(...poly.map(p => p[0])),
  minZ: Math.min(...poly.map(p => p[1])), maxZ: Math.max(...poly.map(p => p[1])),
});

/**
 * Tankstelle bauen. H(x, z) = Geländehöhe, hullMat = unsichtbares Material der Trefferhüllen.
 * → { group, hull, obstacles }
 */
export function buildMuchTankstelle(H, hullMat) {
  const farbe = new Teil(), blende = new Teil(), glas = new Teil(), hull = [], obstacles = [];
  const C = (hex) => new THREE.Color(hex);
  const WEISS = C('#eef0f2'), UNTERSICHT = C('#f6f7f8'), OBEN = C('#aeb3b8'), BLAU_C = C(BLAU), BETON = C('#b4b6b8');
  const SAEULE = C('#f3f4f5'), DUNKEL = C('#2a2f35');
  const hullTri = (a, b, c) => hull.push(...a, ...b, ...c);

  // Dach auf Stützen: Deckel, Untersicht, Blende ringsum. schrift: blaue Blende mit Schriftzug, sonst weiß/blau.
  const dach = (poly, unten, dicke, schrift) => {
    const [cx, cz] = mitte(poly);
    let g = H(cx, cz);
    for (const [x, z] of poly) g = Math.max(g, H(x, z));
    const yb = g + unten, yt = yb + dicke;
    const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [i, j, k] of tris) {
      const A = poly[i], B = poly[j], K = poly[k];
      const a1 = [A[0], yt, A[1]], b1 = [B[0], yt, B[1]], k1 = [K[0], yt, K[1]];
      const a0 = [A[0], yb, A[1]], b0 = [B[0], yb, B[1]], k0 = [K[0], yb, K[1]];
      farbe.tri(a1, b1, k1, [0, 1, 0], OBEN);
      farbe.tri(a0, b0, k0, [0, -1, 0], UNTERSICHT);
      hullTri(a1, b1, k1); hullTri(a0, b0, k0);
    }
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
      let nx = ez / L, nz = -ex / L;
      if ((a[0] + b[0]) / 2 * nx + (a[1] + b[1]) / 2 * nz < cx * nx + cz * nz) { nx = -nx; nz = -nz; }
      const A0 = [a[0], yb, a[1]], B0 = [b[0], yb, b[1]], B1 = [b[0], yt, b[1]], A1 = [a[0], yt, a[1]];
      const N = [nx, 0, nz];
      if (schrift) {
        // von außen gesehen läuft u nach rechts, Schriftzug mittig auf jeder Seite
        const rechts = ex * nz - ez * nx > 0;
        const u0 = 0.5 - L / (2 * BLENDE_L), u1 = 0.5 + L / (2 * BLENDE_L);
        const [ua, ub] = rechts ? [u0, u1] : [u1, u0];
        blende.quad(A0, B0, B1, A1, N, null, [ua, 0], [ub, 0], [ub, 1], [ua, 1]);
      } else {
        const ym = yb + 0.14, M0 = [a[0], ym, a[1]], M1 = [b[0], ym, b[1]];
        farbe.quad(A0, B0, M1, M0, N, BLAU_C);
        farbe.quad(M0, M1, B1, A1, N, WEISS);
      }
      hullTri(A0, B0, B1); hullTri(A0, B1, A1);
    }
    // top klein: das Dach hängt über Kopf und gibt keine Deckung (Sichtlinie der Gegner)
    obstacles.push({ ...rahmen(poly), minY: yb, maxY: yt, top: 0.3, poly: poly.map(p => [p[0], p[1]]).flat() });
    return { g, yb, yt, cx, cz };
  };

  // Stütze: weiß, unten blau verkleidet
  const stuetze = (x, z, yb) => {
    const g = H(x, z) - 0.3;
    farbe.box(x, g, z, 0.42, 1.2, 0.42, 1, 0, BLAU_C);
    farbe.box(x, g + 1.2, z, 0.36, yb - g - 1.2, 0.36, 1, 0, WEISS);
    obstacles.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25, minY: g - 1, maxY: yb, top: yb - g });
    const r = 0.21, ec = [[-r, -r], [r, -r], [r, r], [-r, r]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = ec[i], [bx, bz] = ec[(i + 1) % 4];
      const a0 = [x + ax, g, z + az], b0 = [x + bx, g, z + bz], b1 = [x + bx, yb, z + bz], a1 = [x + ax, yb, z + az];
      hullTri(a0, b0, b1); hullTri(a0, b1, a1);
    }
  };

  // ---------- Tankdach mit zwei Zapfinseln ----------
  const D = ARAL.dach;
  const td = dach(D, 4.7, 0.95, true);
  // Inseln parallel zur Straßenseite (Ecke 1 → 2), etwas zur Straße hin versetzt
  let tx = D[2][0] - D[1][0], tz = D[2][1] - D[1][1];
  const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
  let nx = -tz, nz = tx;
  const sx = (D[1][0] + D[2][0]) / 2 - td.cx, sz = (D[1][1] + D[2][1]) / 2 - td.cz;
  if (sx * nx + sz * nz < 0) { nx = -nx; nz = -nz; }          // n zeigt zur Straße
  const mx = td.cx + nx * 0.6, mz = td.cz + nz * 0.6;
  for (const s of [-3.0, 3.0]) {
    const ix = mx + nx * s, iz = mz + nz * s, gi = H(ix, iz);
    farbe.box(ix, gi - 0.25, iz, 5.8, 0.43, 1.2, tx, tz, BETON);   // Insel, 18 cm über Boden
    const top = gi + 0.18;
    // Zapfsäule: weißer Körper, blaues Kopfteil, dunkles Anzeigefeld zu beiden Seiten
    farbe.box(ix, top, iz, 1.05, 1.45, 0.55, tx, tz, SAEULE);
    farbe.box(ix, top + 1.45, iz, 1.1, 0.38, 0.6, tx, tz, BLAU_C);
    farbe.box(ix, top + 0.95, iz, 0.55, 0.32, 0.6, tx, tz, DUNKEL);
    obstacles.push({ minX: ix - 0.7, maxX: ix + 0.7, minZ: iz - 0.7, maxZ: iz + 0.7, minY: gi - 1, maxY: top + 1.85, top: 2 });
    for (const k of [-2.3, 2.3]) stuetze(ix + tx * k, iz + tz * k, td.yb);
  }

  // ---------- Nebendach (Waschplatz/Luft und Wasser) ----------
  const nd = dach(ARAL.nebendach, 3.6, 0.55, false);
  for (const p of ARAL.nebendach) stuetze(p[0] + (nd.cx - p[0]) * 0.08, p[1] + (nd.cz - p[1]) * 0.08, nd.yb);

  // ---------- Satteldächer des Ladens (40°, anthrazit, Überstand 45 cm, weiße Giebeldreiecke) ----------
  const DACH = C('#3a3e44'), DACH_UNTEN = C('#5a4a3c'), SOLAR = C('#1d2838');
  const { y1: traufe } = aralLadenHoehen(H);
  const NEIG = 0.84, SIN = 0.643, COS = 0.766;
  for (const { c, a, L, B, solar } of ARAL.dachfluegel) {
    const [ax, az] = a, qx = -az, qz = ax, ue = 0.45;
    const hl = L / 2 + ue, hb = B / 2 + ue, yR = traufe + B / 2 * NEIG, yO = traufe - ue * NEIG;
    const P = (s, t, y) => [c[0] + ax * s + qx * t, y, c[1] + az * s + qz * t];
    const hoehe = (t) => yR - Math.abs(t) * NEIG;               // Dachfläche über der Querlage t
    for (const sg of [-1, 1]) {
      const e0 = P(-hl, sg * hb, yO), e1 = P(hl, sg * hb, yO), r1 = P(hl, 0, yR), r0 = P(-hl, 0, yR);
      const n = [qx * sg * SIN, COS, qz * sg * SIN];
      farbe.quad(e0, e1, r1, r0, n, DACH);
      farbe.quad(e0, e1, r1, r0, [-n[0], -n[1], -n[2]], DACH_UNTEN);   // Untersicht des Überstands
      hullTri(e0, e1, r1); hullTri(e0, r1, r0);
      if (solar && qz * sg > 0) {                              // Solarfeld auf der Südseite
        const o = 0.06, t0 = sg * B * 0.08, t1 = sg * B * 0.42, s0 = -L / 2 + 1.2, s1 = L / 2 - 1.2;
        const up = (p) => [p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o];
        farbe.quad(up(P(s0, t1, hoehe(t1))), up(P(s1, t1, hoehe(t1))), up(P(s1, t0, hoehe(t0))), up(P(s0, t0, hoehe(t0))), n, SOLAR);
      }
    }
    for (const ss of [-1, 1]) {                                 // Giebeldreiecke in der Wandebene
      const s = ss * L / 2;
      farbe.tri(P(s, -B / 2, traufe), P(s, B / 2, traufe), P(s, 0, yR), [ax * ss, 0, az * ss], WEISS);
      hullTri(P(s, -B / 2, traufe), P(s, B / 2, traufe), P(s, 0, yR));
    }
    const ecken = [P(-hl, -hb, 0), P(hl, -hb, 0), P(hl, hb, 0), P(-hl, hb, 0)].map(p => [p[0], p[2]]);
    obstacles.push({ ...rahmen(ecken), minY: traufe, maxY: yR, top: 0.3, poly: ecken.flat() });
  }

  // ---------- Glasfront des Ladens unterm Tankdach ----------
  const G = ARAL.glas;
  for (let i = 0; i + 1 < G.length; i++) {
    const a = G[i], b = G[i + 1];
    const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
    let gx = ez / L, gz = -ex / L;
    const ox = td.cx - (a[0] + b[0]) / 2, oz = td.cz - (a[1] + b[1]) / 2;
    if (ox * gx + oz * gz < 0) { gx = -gx; gz = -gz; }          // nach außen = zum Tankdach
    const o = 0.06, w0 = 0.15;                                 // vor der Wand, an den Ecken etwas Wand stehen lassen
    const ax = a[0] + ex / L * w0 + gx * o, az = a[1] + ez / L * w0 + gz * o;
    const bx = b[0] - ex / L * w0 + gx * o, bz = b[1] - ez / L * w0 + gz * o;
    const y0 = Math.max(H(a[0] + gx, a[1] + gz), H(b[0] + gx, b[1] + gz)) + 0.03, y1 = y0 + 2.75;
    const rechts = ex * gz - ez * gx > 0, u = (L - 2 * w0) / 2.4;
    const [ua, ub] = rechts ? [0, u] : [u, 0];
    glas.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [gx, 0, gz], null, [ua, 0], [ub, 0], [ub, 1], [ua, 1]);
    // blaues Band über der Front
    const B0 = [ax, y1, az], B1 = [bx, y1, bz], B2 = [bx, y1 + 0.45, bz], B3 = [ax, y1 + 0.45, az];
    farbe.quad(B0, B1, B2, B3, [gx, 0, gz], BLAU_C);
  }

  // ---------- Zusammenbauen ----------
  const group = new THREE.Group();
  group.name = 'muchTankstelle';
  const texB = blendeTextur(), texG = glasTextur();
  const mats = [
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: texB }),
    new THREE.MeshLambertMaterial({ map: texG }),
  ];
  [farbe.mesh(mats[0]), blende.mesh(mats[1]), glas.mesh(mats[2])].forEach((m) => { if (m) group.add(m); });
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3));
  hg.computeBoundingSphere();
  const hullMesh = new THREE.Mesh(hg, hullMat);
  hullMesh.name = 'building';
  hullMesh.userData = { id: 'osm_aral_dach', addr: 'Marienfelder Straße 2', street: 'Marienfelder Straße', nr: '2' };
  group.userData.dispose = () => {
    for (const m of group.children) m.geometry.dispose();
    for (const m of mats) m.dispose();
    texB.dispose(); texG.dispose(); hg.dispose();
  };
  return { group, hull: hullMesh, obstacles };
}
