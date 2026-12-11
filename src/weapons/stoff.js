import * as THREE from 'three';

/**
 * Stoff der Jacke, die der Spieler traegt (Sven, 09.12.2026: "mach mir den Arm noch
 * realistischer, vielleicht ein Kampfanzug oder Jacke"; dann "bekommst du die andere Hand
 * angepasst" - nur das Aussehen). Benutzt vom Jackenaermel der Handschuh-Hand (arsenal.js,
 * jackenStoff; Form aus tools/handschuh_glb.py) und von den Aermeln der gebauten Arme
 * (lite.js, LOOK.sleeve; UV aus hands.js, stoffUV).
 *
 * Oliv, Rip-Stop wie bei Feldjacken: eine Kachel ist JACKE_KACHEL gross, in diesen Einheiten
 * sind die UV aller Aermel. Darin 4 x 4 Karos aus verstaerkten Faeden (5 mm), dazwischen
 * schraeger Koeper und etwas Unruhe. Farbe und Normalen werden einmal in zwei Leinwaende
 * gemalt, keine Bilddatei.
 */
export const JACKE_KACHEL = 0.02;            // Meter je Kachel, wie JACKE_KACHEL in tools/handschuh_glb.py
export const JACKE_FARBE = [85, 85, 58];     // sRGB, oliv

let _texturen = null;
/** { map, normalMap }, einmal gemalt und danach geteilt. */
export function stoffTexturen() {
  if (_texturen) return _texturen;
  const N = 256;
  const zufall = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  // Wert-Rauschen, kachelbar: Zellen von z Pixeln, N ist ein Vielfaches davon
  const rauschen = (x, y, z) => {
    const n = N / z, gx = x / z, gy = y / z, ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = gx - ix, fy = gy - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const w = (i, j) => zufall((((ix + i) % n) + n) % n, (((iy + j) % n) + n) % n);
    return (w(0, 0) * (1 - sx) + w(1, 0) * sx) * (1 - sy) + (w(0, 1) * (1 - sx) + w(1, 1) * sx) * sy;
  };
  const hoehe = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const gx = Math.min(x % 64, 64 - (x % 64));
      const gy = Math.min(y % 64, 64 - (y % 64));
      const rip = Math.max(Math.exp(-gx * gx / 3), Math.exp(-gy * gy / 3));
      const koeper = 0.5 + 0.5 * Math.sin((x + y) * (2 * Math.PI / 8));
      hoehe[y * N + x] = 0.55 * rip + 0.25 * koeper + 0.2 * rauschen(x, y, 16) + 0.08 * zufall(x, y);
    }
  }
  const h = (x, y) => hoehe[((y + N) % N) * N + ((x + N) % N)];
  const leinwand = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const farbe = leinwand();
  const normal = leinwand();
  const fc = farbe.getContext('2d');
  const nc = normal.getContext('2d');
  const fb = fc.createImageData(N, N);
  const nb = nc.createImageData(N, N);
  const STAERKE = 3;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const dx = (h(x + 1, y) - h(x - 1, y)) * STAERKE;
      const dy = (h(x, y + 1) - h(x, y - 1)) * STAERKE;
      const l = Math.hypot(dx, dy, 1);
      nb.data[i] = (-dx / l * 0.5 + 0.5) * 255;
      nb.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;   // Leinwand-y zeigt nach unten, v nach oben
      nb.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      nb.data[i + 3] = 255;
      const hell = 0.9 + 0.12 * hoehe[y * N + x] + 0.12 * (rauschen(x, y, 64) - 0.5);
      for (let k = 0; k < 3; k++) fb.data[i + k] = Math.min(255, JACKE_FARBE[k] * hell);
      fb.data[i + 3] = 255;
    }
  }
  fc.putImageData(fb, 0, 0);
  nc.putImageData(nb, 0, 0);
  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  _texturen = { map: tex(farbe, true), normalMap: tex(normal, false) };
  return _texturen;
}
