/**
 * Wiesen in Much (Sven, 23.12.2026: „überall wo Wiese ist, soll Wiese hin, wie Golfplatz, Hintergarten, Weide usw.“).
 *
 * Wo Gras wächst, misst tools/wiesen.py im Luftbild. Es malt die Bodenbilder grün (ihre Deckkraft sagt, wie rau das Gras aussieht) und
 * schreibt gras.bin: je halber Meter 0 kein Gras, 1 Rasen, 2 Weide, 3 Rough am Golfplatz. Daraus entsteht hier
 *  - boden(mat): feine Struktur auf dem Gelände, Grashalme auf den Wiesen, Körnung auf Höfen, Wegen und Äckern (das Bodenbild hat nur
 *    25 cm je Bildpunkt und wirkt aus der Nähe verwaschen); in der Ferne bleibt die Farbe des Bodenbilds
 *  - bauen({ H, bild, aus }): Halme rund um die Kamera (nicht, wo aus(x, z) wahr ist), die im Wind schwanken: Rasen 7 cm, Weide 20 cm, Rough 30 cm. Sie nehmen die Farbe
 *    des Bodens an und werden zum Rand hin kürzer, bis sie im Boden verschwinden; so sieht man nicht, wo sie aufhören. Dazu Fahnen
 *    und Löcher auf den Grüns des Golfplatzes. Auf Handys und Tablets keine Halme.
 *
 * wiesen(daten) → { boden, bauen }, daten = ausgepackte gras.bin: ein Byte je Quadratmeter, vier Viertel zu 2 Bit (NW, NO, SW, SO),
 * Zeile für Zeile nach Süden über das Gebiet.
 */
import * as THREE from 'three';
import { pointInPoly } from './poly2d.js';
import { Teil } from './much-tankstelle.js?v=4';

const MUCH = { x0: -1216, z0: -768, nx: 3264, nz: 1984 };       // GEBIET in tools/much_holen.py
const FELD = 0.5;                                        // ein Büschel je halber Meter
const HOCH = [0, 0.075, 0.19, 0.3];                      // Halmhöhe je Sorte (m), jedes Büschel ±25 %
const KAMERA = 22;                                       // höher über dem Boden: keine Halme
// Rund um die Kamera: feine Halme ganz nah, breitere weiter weg. weit = Abstand zur Kamera (m): von … bis wachsen sie heran, von … bis
// schrumpfen sie weg
const NAH = { block: 3, halme: 72, breit: 0.011, weit: [-2, -1, 5.5, 8.5], saat: 7 };
const FERN = { block: 6, halme: 18, breit: 0.03, weit: [5, 8, 11, 22], saat: 11 };
// Garten hinter Schulstraße 20: dort liegt ein eigener Rasen 4 cm über dem Boden (much-schulstrasse.js)
const GARTEN = [-194, 111, -184.5, 113.2, -150, 117.5, -135, 121.5, -139.5, 138.3, -143, 153, -145, 159.7, -193.2, 149.2];
// Löcher auf dem Golfplatz Overbach (OpenStreetMap), [x, z, Farbe der Fahne]
const LOECHER = [[402, -430, '#e23b2e'], [514, -574, '#f2c230'], [751, -699, '#e23b2e'], [650, -177, '#f2c230'], [648, -541, '#e23b2e'],
  [705, -761, '#f2c230'], [1147, -751, '#e23b2e'], [993, -465, '#f2c230'], [707, -245, '#e23b2e']];

const mitTouch = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches));
const wuerfel = (saat) => { let s = saat * 7919 + 13; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
/** fester Zufall zu einer Stelle (ganze Zahlen) */
const streu = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

/**
 * Struktur für den Boden, nahtlos, Kachel 2,4 m: rot Grashalme, grün Körnung von Splitt und Asphalt. 128 = Farbe des Bodens bleibt.
 * Beide auf den Mittelwert 128 gebracht, damit der Boden aus der Ferne genau die Farbe des Bodenbilds behält.
 */
function bodenStruktur() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true }), z = wuerfel(3);
  g.fillStyle = '#767676'; g.fillRect(0, 0, N, N);
  g.lineCap = 'round';
  for (let i = 0; i < 9000; i++) {
    const x = z() * N, y = z() * N, a = z() * Math.PI * 2, l = 5 + z() * 11, h = i < 2600 ? 40 + z() * 45 : 95 + z() * 120;      // erst dunkle Tiefen, darüber helle Halme
    g.strokeStyle = `rgba(${h | 0},${h | 0},${h | 0},${(0.35 + z() * 0.4).toFixed(2)})`; g.lineWidth = 1 + z() * 1.5;
    const bx = Math.cos(a) * l, by = Math.sin(a) * l;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      if (x + ox < -20 || x + ox > N + 20 || y + oy < -20 || y + oy > N + 20) continue;
      g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + bx, y + oy + by); g.stroke();
    }
  }
  const bild = g.getImageData(0, 0, N, N), d = bild.data;
  let summe = 0;
  for (let i = 0; i < d.length; i += 4) summe += d[i];
  const f = 128 / Math.max(1, summe / (N * N));
  // Körnung: feines Rauschen, dazu Körner von 1 bis 2 cm und wenige Zentimeter große Flecken (jedes Rauschen über den Rand hinweg geglättet)
  const rauschen = (r) => {
    let a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = z() - 0.5;
    for (let mal = 0; mal < (r ? 2 : 0); mal++) for (const s of [1, N]) {
      const b = new Float32Array(N * N);
      for (let n = 0; n < N; n++) {                       // gleitende Summe über 2r + 1 Punkte
        const o = s === 1 ? n * N : n; let q = 0;
        for (let k = -r; k <= r; k++) q += a[o + ((k + N) % N) * s];
        for (let k = 0; k < N; k++) { b[o + k * s] = q; q += a[o + ((k + r + 1) % N) * s] - a[o + ((k - r + N) % N) * s]; }
      }
      a = b;
    }
    let q = 0; for (const v of a) q += v * v; q = Math.sqrt(q / a.length);
    return a.map((v) => v / q);
  };
  const r0 = rauschen(0), r1 = rauschen(1), r2 = rauschen(7);
  for (let i = 0, k = 0; i < d.length; i += 4, k++) { d[i] = Math.min(255, d[i] * f); d[i + 1] = Math.max(0, Math.min(255, 128 + r0[k] * 9 + r1[k] * 8 + r2[k] * 2)); d[i + 2] = 128; }
  g.putImageData(bild, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
  return t;
}

/**
 * Büschel aus n einzelnen Halmen (je ein Dreieck) auf einem Feld von FELD × FELD. position: x, z = Breite um den Fuß herum, y = 0 unten,
 * 1 Spitze; halm = Fuß x, z, Zufall, Länge; neig = so weit neigt sich die Spitze (m je Meter Höhe).
 */
function bueschel({ halme, breit, saat }) {
  const z = wuerfel(saat), je = Math.ceil(Math.sqrt(halme)), pos = [], halm = [], neig = [], nor = [];
  for (let i = 0; i < halme; i++) {
    const fx = ((i % je) + 0.15 + z() * 0.7) / je * FELD - FELD / 2, fz = ((Math.floor(i / je) + 0.15 + z() * 0.7) / Math.ceil(halme / je)) * FELD - FELD / 2;
    const a = z() * Math.PI, b = z() * Math.PI * 2, w = breit * (0.75 + z() * 0.5) / 2, n = 0.12 + z() * 0.45, zufall = z(), lang = 0.62 + z() * 0.38;
    for (const [s, y] of [[-1, 0], [1, 0], [0, 1]]) {
      pos.push(Math.cos(a) * w * s, y, Math.sin(a) * w * s); nor.push(0, 1, 0);
      halm.push(fx, fz, zufall, lang); neig.push(Math.cos(b) * n, Math.sin(b) * n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('halm', new THREE.Float32BufferAttribute(halm, 4));
  g.setAttribute('neig', new THREE.Float32BufferAttribute(neig, 2));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  return g;
}

const HALM_KOPF = `
uniform vec3 wsOrt;
uniform vec4 wsWeit;
uniform float wsZeit;
uniform sampler2D wsBild;
uniform mat3 wsLage;
attribute vec4 halm;
attribute vec2 neig;
varying vec3 vWsFarbe;`;
const HALM_NORMALE = `
	{
		vec3 wsN = cross( instanceMatrix[ 2 ].xyz, instanceMatrix[ 0 ].xyz );      // Lot auf dem Boden, etwas in Richtung des Halms gekippt
		wsN = normalize( wsN * ( wsN.y < 0.0 ? - 1.0 : 1.0 ) + vec3( neig.x, 0.0, neig.y ) * 0.6 );
		transformedNormal = normalMatrix * wsN;
	}`;
const HALM_FORM = `
	vec4 wsFuss = modelMatrix * instanceMatrix * vec4( halm.x, 0.0, halm.y, 1.0 );
	float wsWegVon = distance( wsFuss.xyz, wsOrt ) + ( halm.z - 0.5 ) * 1.6;
	float wsDa = smoothstep( wsWeit.x, wsWeit.y, wsWegVon ) * ( 1.0 - smoothstep( wsWeit.z, wsWeit.w, wsWegVon ) );
	float wsHoch = length( instanceMatrix[ 1 ].xyz ), wsAuf = position.y * halm.w * wsDa;
	float wsBoe = sin( wsZeit * 1.6 + wsFuss.x * 0.55 + wsFuss.z * 0.35 ) + 0.45 * sin( wsZeit * 3.7 + wsFuss.x * 1.7 - wsFuss.z * 1.3 + halm.z * 6.0 );
	vec2 wsWind = vec2( 0.8, 0.6 ) * ( 0.12 + 0.11 * wsBoe ) * wsAuf * wsAuf;
	vec3 transformed;
	transformed.xz = halm.xy + position.xz * ( 1.0 + 3.0 * wsHoch ) * wsDa
		+ ( neig * wsAuf + vec2( dot( instanceMatrix[ 0 ].xz, wsWind ), dot( instanceMatrix[ 2 ].xz, wsWind ) ) ) * wsHoch;
	transformed.y = wsAuf - 0.02 / wsHoch;
	vec3 wsBoden = textureLod( wsBild, ( wsLage * vec3( wsFuss.xz, 1.0 ) ).xy, 0.0 ).rgb;
	float wsTrocken = step( 0.87, halm.z );
	vWsFarbe = wsBoden * mix( 0.68, 1.30, position.y ) * ( 0.86 + 0.28 * fract( halm.z * 7.31 ) ) * mix( vec3( 1.0 ), vec3( 1.28, 1.08, 0.74 ), wsTrocken );`;

/** gebiet: { x0, z0, nx, nz } anderer Karten (Deathmatch-Karte Wersch), ohne: Much mit Golfplatz und Garten */
export function wiesen(daten, gebiet = null) {
  const { x0: X0, z0: Z0, nx: NX, nz: NZ } = gebiet || MUCH;
  if (daten.length !== NX * NZ) throw new Error(`gras.bin passt nicht: ${daten.length} statt ${NX * NZ} Bytes`);
  const touch = mitTouch();
  /** Sorte im Feld (i, j), gezählt in halben Metern ab der Nordwestecke */
  const sorte = (i, j) => (i < 0 || j < 0 || i >= NX * 2 || j >= NZ * 2 ? 0 : (daten[(j >> 1) * NX + (i >> 1)] >> (((j & 1) * 2 + (i & 1)) * 2)) & 3);

  // ---------- Struktur auf dem Boden ----------
  let struktur = null;
  /** Bodenmaterial erweitern, nach tiefgarageLoch (much-schulstrasse.js): von dort kommt vTgXZ, die Stelle auf der Karte. */
  const boden = (mat) => {
    if (touch || mat.userData.wiese || !mat.onBeforeCompile) return;
    mat.userData.wiese = true;
    struktur ||= bodenStruktur();
    const vorher = mat.onBeforeCompile, name = gebiet ? 'wiesenboden' : mat.customProgramCacheKey();
    mat.onBeforeCompile = (sh, renderer) => {
      if (gebiet) {                                       // ohne tiefgarageLoch: Stelle auf der Karte selbst mitgeben
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTgXZ;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvTgXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTgXZ;');
      } else vorher.call(mat, sh, renderer);
      if (!sh.fragmentShader.includes('varying vec2 vTgXZ;')) return;
      sh.uniforms.wsStruktur = { value: struktur };
      sh.fragmentShader = sh.fragmentShader
        .replace('varying vec2 vTgXZ;', 'varying vec2 vTgXZ;\nuniform sampler2D wsStruktur;')
        .replace('#include <map_fragment>', `#include <map_fragment>
	#ifdef USE_MAP
	{
		// Deckkraft des Bodenbilds: 1 = kein Gras, 0,5 = raue Wiese. Zwei Größen übereinander, damit sich nichts sichtbar wiederholt
		${gebiet ? `vec3 wsF = sampledDiffuseColor.rgb;                // fertiges Luftbild ohne Deckkraft: Grün zählt als Gras
		float wsGras = smoothstep( 0.03, 0.09, ( 2.0 * wsF.g - wsF.r - wsF.b ) / max( 0.02, wsF.r + wsF.g + wsF.b ) );`
			: 'float wsGras = clamp( ( 1.0 - sampledDiffuseColor.a ) * 2.0, 0.0, 1.0 );'}
		vec2 wsFein = texture2D( wsStruktur, vTgXZ * 0.4167 ).rg * 2.0, wsGrob = texture2D( wsStruktur, vTgXZ.yx * 0.0437 + 0.31 ).rg * 2.0;
		diffuseColor.rgb *= mix( wsFein.g * mix( 1.0, wsGrob.g, 0.3 ), wsFein.r * mix( 1.0, wsGrob.r, 0.45 ), wsGras );
		diffuseColor.a = opacity;
	}
	#endif`);
    };
    mat.customProgramCacheKey = () => name + '+wiese1';
    mat.needsUpdate = true;
  };

  // ---------- Halme und Golffahnen ----------
  /** H(x, z) = Bodenhöhe; bild = Bodenbild der ganzen Karte (Textur mit matrix: Stelle → Bild) → { group, tick(kamera, alles) } */
  const bauen = ({ H, bild, aus }) => {
    const group = new THREE.Group(), alle = new THREE.Group(), weg = [];
    group.name = 'muchWiese'; alle.name = 'wiesenhalme';
    group.add(alle);
    const fahnen = gebiet ? null : golfFahnen(H);
    if (fahnen) { group.add(fahnen); weg.push(() => { fahnen.geometry.dispose(); fahnen.material.dispose(); }); }
    group.userData.dispose = () => { for (const f of weg) f(); };
    if (touch) return { group, tick: () => {} };

    const ort = { value: new THREE.Vector3(0, 1e6, 0) }, zeit = { value: 0 };
    const stoff = (weit) => {
      const m = new THREE.MeshLambertMaterial({ color: '#d2d2d2', side: THREE.DoubleSide });            // Farbton wie das Bodenmaterial (Luftbild.bodenMaterial)
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { wsOrt: ort, wsZeit: zeit, wsWeit: { value: new THREE.Vector4(...weit) }, wsBild: { value: bild }, wsLage: { value: bild.matrix } });
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>' + HALM_KOPF)
          .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>' + HALM_NORMALE)
          .replace('#include <begin_vertex>', HALM_FORM);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWsFarbe;')
          .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb *= vWsFarbe;')
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );        // Halme haben keine Rückseite, beide Seiten im Licht des Bodens');
      };
      m.customProgramCacheKey = () => 'wiesenhalme1';
      weg.push(() => m.dispose());
      return m;
    };

    /** Blöcke von Büscheln in einem Kreis um die Kamera; was hinten herausfällt, wird vorn wieder benutzt. */
    const kreis = (opt) => {
      const { block, weit } = opt, form = bueschel(opt), mat = stoff(weit), je = Math.round(block / FELD), R = weit[3] + 0.8 + block * 0.71, da = new Map(), frei = [];
      weg.push(() => form.dispose());
      const neu = () => {
        const m = new THREE.InstancedMesh(form, mat, je * je);
        m.name = 'wiesenhalme'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.count = 0;
        m.boundingSphere = new THREE.Sphere();
        m.raycast = () => {};
        alle.add(m); weg.push(() => m.dispose());
        return m;
      };
      frei.push(neu());                                   // eins gleich, damit die Grafikkarte den Shader beim Laden übersetzt
      const fuellen = (b) => {
        const i0 = Math.round((b.x0 - X0) / FELD), j0 = Math.round((b.z0 - Z0) / FELD);
        let n = 0, lo = Infinity, hi = -Infinity, m = null, M = null;
        for (let j = 0; j < je; j++) for (let i = 0; i < je; i++) {
          const s = sorte(i0 + i, j0 + j); if (!s) continue;
          const x = b.x0 + (i + 0.5) * FELD, z = b.z0 + (j + 0.5) * FELD, gx = (H(x + 0.25, z) - H(x - 0.25, z)) * 2, gz = (H(x, z + 0.25) - H(x, z - 0.25)) * 2;
          if (Math.abs(gx) + Math.abs(gz) > 1.8 || aus?.(x, z)) continue;            // Kante einer Mauer, Treppe
          if (!m) { m = frei.pop() || neu(); M = m.instanceMatrix.array; }
          const y = H(x, z) + (!gebiet && pointInPoly(x, z, GARTEN) ? 0.04 : 0), r = streu(i0 + i, j0 + j);
          const k = r & 3, ex = k === 0 ? 1 : k === 2 ? -1 : 0, ez = k === 1 ? 1 : k === 3 ? -1 : 0, sp = r & 4 ? -1 : 1, fx = -ez * sp, fz = ex * sp;      // vier Drehungen, gespiegelt oder nicht
          const hoch = HOCH[s] * (0.75 + ((r >> 3) & 255) / 510), o = n * 16;
          M[o] = ex; M[o + 1] = gx * ex + gz * ez; M[o + 2] = ez; M[o + 3] = 0;
          M[o + 4] = 0; M[o + 5] = hoch; M[o + 6] = 0; M[o + 7] = 0;
          M[o + 8] = fx; M[o + 9] = gx * fx + gz * fz; M[o + 10] = fz; M[o + 11] = 0;
          M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
          lo = Math.min(lo, y); hi = Math.max(hi, y); n++;
        }
        b.m = m;
        if (!m) return;
        m.count = n; m.visible = true;
        m.boundingSphere.center.set(b.x0 + block / 2, (lo + hi) / 2, b.z0 + block / 2);
        m.boundingSphere.radius = Math.hypot(block * 0.71, (hi - lo) / 2) + 0.6;
        m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true;
      };
      /** → true, wenn alles da ist */
      return (px, pz, bis) => {
        for (const [k, b] of da) {
          if (Math.hypot(b.x0 + block / 2 - px, b.z0 + block / 2 - pz) < R + 2) continue;
          if (b.m) { b.m.visible = false; b.m.count = 0; frei.push(b.m); }
          da.delete(k);
        }
        const fehlt = [];
        for (let bz = Math.floor((pz - R) / block); bz * block < pz + R; bz++) for (let bx = Math.floor((px - R) / block); bx * block < px + R; bx++) {
          const d = Math.hypot((bx + 0.5) * block - px, (bz + 0.5) * block - pz), k = bx + ',' + bz;
          if (d < R && !da.has(k)) fehlt.push({ k, d, x0: bx * block, z0: bz * block, m: null });
        }
        fehlt.sort((a, b) => a.d - b.d);
        for (const b of fehlt) { da.set(b.k, b); fuellen(b); if (performance.now() > bis) return false; }
        return true;
      };
    };
    const kreise = [kreis(NAH), kreis(FERN)];
    let lx = 1e9, lz = 1e9, fertig = false;
    const tick = (kamera, alles = false) => {
      const { x, y, z } = kamera.position;
      alle.visible = alles || y - H(x, z) < KAMERA;
      if (!alle.visible) return;
      ort.value.set(x, y, z); zeit.value = (performance.now() / 1000) % 3600;
      if (fertig && Math.abs(x - lx) + Math.abs(z - lz) < 0.7) return;
      lx = x; lz = z; fertig = true;
      const bis = alles ? Infinity : performance.now() + 1.5;
      for (const k of kreise) if (!k(x, z, bis)) { fertig = false; break; }
    };
    return { group, tick };
  };
  return { boden, bauen };
}

/** Fahnen auf den Grüns: weißer Stab, Fahne mit leichtem Schwung, Loch mit hellem Rand. */
function golfFahnen(H) {
  const T = new Teil(), WEISS = new THREE.Color('#f2f2ee'), LOCH = new THREE.Color('#15170f');
  LOECHER.forEach(([x, z, farbe], nr) => {
    const y = H(x, z), F = new THREE.Color(farbe), a = 0.6 + nr * 0.7, dx = Math.cos(a), dz = Math.sin(a);
    T.box(x, y - 0.1, z, 0.026, 2.3, 0.026, 1, 0, WEISS);
    const n = 6, P = (k, h) => { const s = k / n * 0.52; return [x + dx * s - dz * Math.sin(k * 1.1) * 0.035, y + 2.17 - h - k * 0.008, z + dz * s + dx * Math.sin(k * 1.1) * 0.035]; };
    for (let k = 0; k < n; k++) for (const s of [1, -1]) T.quad(P(k, 0), P(k + 1, 0), P(k + 1, 0.36), P(k, 0.36), [-dz * s, 0, dx * s], F);
    const ring = (r0, r1, h, col) => { for (let k = 0; k < 14; k++) { const p = (r, i) => { const w = i / 14 * Math.PI * 2, px = x + Math.cos(w) * r, pz = z + Math.sin(w) * r; return [px, H(px, pz) + h, pz]; }; T.quad(p(r0, k), p(r1, k), p(r1, k + 1), p(r0, k + 1), [0, 1, 0], col); } };
    ring(0, 0.055, 0.03, LOCH); ring(0.055, 0.07, 0.03, WEISS);
  });
  const m = T.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  if (m) { m.name = 'golffahnen'; m.castShadow = true; m.matrixAutoUpdate = false; }
  return m;
}
