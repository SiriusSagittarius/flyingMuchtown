/**
 * Düsenflamme für Besen und Hoverbike, dazu Funken und Rauch (Sven, 26.12.2026: Boost wie bei Burnout).
 * Aufbau der Flamme nach zwei freien Vorlagen (CC0): „Engine flame“ (miskatonicstudio) und „Futuristic Jet Thruster“ (a_kimb0).
 * Alles wird beim Start angelegt und steht unsichtbar in der Szene, damit die Shader schon übersetzt sind. Kein Licht (kostet zu viel).
 */
import * as THREE from 'three';

const RAUSCHEN = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rau(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = h21(vec2(mod(i.x, w), i.y)), b = h21(vec2(mod(i.x + 1.0, w), i.y));
  float c = h21(vec2(mod(i.x, w), i.y + 1.0)), d = h21(vec2(mod(i.x + 1.0, w), i.y + 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }`;
const VS = /* glsl */`
uniform float zeit, kern; varying vec2 vUv; varying float vRand;
void main(){
  vUv = uv; vec3 p = position;
  float bauch = 1.0 + (1.0 - kern) * 0.55 * sin(min(1.0, uv.y * 1.5) * 3.1416);           // vorn eng, dann bauchig, hinten spitz
  p.xy *= bauch * (1.0 + 0.10 * uv.y * sin(zeit * 47.0 + uv.y * 9.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 n = normalize(normalMatrix * vec3(normalize(position.xy + 1e-5), 0.15));
  vRand = abs(dot(n, normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
// Vormultipliziert (ONE, 1 - a): leuchtet dazu und deckt ein wenig ab, darum auch vor hellem Himmel zu sehen
const FS = /* glsl */`
uniform float zeit, kern, kraft; uniform vec3 innen, aussen; varying vec2 vUv; varying float vRand;
${RAUSCHEN}
void main(){
  float v = vUv.y;
  float n = rau(vec2(vUv.x * 8.0, v * 5.0 - zeit * 13.0), 8.0) * 0.65 + rau(vec2(vUv.x * 16.0, v * 11.0 - zeit * 22.0), 16.0) * 0.35;
  float a = max(pow(vRand, mix(1.5, 0.8, kern)), 0.32) * smoothstep(1.0, 0.25, v + (1.0 - n) * mix(0.55, 0.15, kern)) * smoothstep(0.0, 0.04, v);
  vec3 f = mix(innen, aussen, smoothstep(0.05, 0.75, v + n * 0.2));
  float rauten = kern * pow(0.5 + 0.5 * cos(v * 38.0 - 1.5), 5.0) * (1.0 - v);             // helle Stoßrauten im Kern
  f = f * (0.85 + 0.6 * n) + vec3(1.0) * rauten;
  a = clamp(a * kraft * mix(1.0, 1.5, kern), 0.0, 1.0);
  gl_FragColor = linearToOutputTexel(vec4(f, 1.0));
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.55);
}`;
const PV = /* glsl */`
attribute vec4 farbe; attribute float gr; uniform float hoehe; varying vec4 vF;
void main(){ vF = farbe; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = min(300.0, gr * hoehe * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z)); }`;
const PF = /* glsl */`
varying vec4 vF;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  float w = (1.0 - d) * (1.0 - d); float rauch = step(0.0, vF.a), k = w * abs(vF.a);
  gl_FragColor = linearToOutputTexel(vec4(vF.rgb, 1.0)); gl_FragColor = vec4(gl_FragColor.rgb * k, rauch * k); }`;

const FARBEN = {
  besen: { innen: '#fff0b0', aussen: '#ff5a10', kern: '#ffffff', kernAussen: '#7fc4ff' },
  hover: { innen: '#d8f6ff', aussen: '#1f7bff', kern: '#ffffff', kernAussen: '#8fe9ff' },
};
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _f = new THREE.Color();

/**
 * Heck eines Modells ausmessen: Mittelpunkt und halbe Breite des hintersten Stücks, im Raum von „bezug“ (Nase nach -z).
 * Gemessen an den Eckpunkten, so stimmt die Stelle bei jeder Figur.
 */
export function heckVon(obj, bezug) {
  const pkt = [];
  obj.updateWorldMatrix(true, true); bezug.updateWorldMatrix(true, false);
  obj.traverse((o) => {
    const p = o.isMesh && o.geometry?.attributes.position; if (!p || !o.visible) return;
    const schritt = Math.max(1, Math.floor(p.count / 1500));
    for (let i = 0; i < p.count; i += schritt) pkt.push(bezug.worldToLocal(o.localToWorld(o.getVertexPosition(i, new THREE.Vector3()))));
  });
  if (!pkt.length) return null;
  let vorn = Infinity, hinten = -Infinity;
  for (const p of pkt) { vorn = Math.min(vorn, p.z); hinten = Math.max(hinten, p.z); }
  const ende = pkt.filter((p) => p.z > hinten - (hinten - vorn) * 0.12), mitte = new THREE.Vector3();
  for (const p of ende) mitte.add(p);
  mitte.divideScalar(ende.length);
  return { ort: new THREE.Vector3(mitte.x, mitte.y, hinten - 0.04), breit: Math.max(...ende.map((p) => Math.abs(p.x - mitte.x))) };
}

export function createDuesen({ scene, anzahl = 8, teile = 280 }) {
  const zeit = { value: 0 };
  const geo = new THREE.CylinderGeometry(0.12, 1, 1, 24, 14, true); geo.translate(0, 0.5, 0); geo.rotateX(Math.PI / 2);
  const mantel = (kern) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    toneMapped: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { zeit, kern: { value: kern }, kraft: { value: 0 }, innen: { value: new THREE.Color() }, aussen: { value: new THREE.Color() } } });
  const flammen = Array.from({ length: anzahl }, () => {
    const g = new THREE.Group(), aussen = new THREE.Mesh(geo, mantel(0)), kern = new THREE.Mesh(geo, mantel(1));
    aussen.renderOrder = 6; kern.renderOrder = 7;
    for (const m of [aussen, kern]) { m.frustumCulled = false; m.raycast = () => {}; m.castShadow = false; g.add(m); }
    g.visible = false; scene.add(g);
    return { g, aussen, kern, frei: true };
  });

  // Teilchen: ein Punktnetz für alle Funken und Rauchwolken
  const pos = new Float32Array(teile * 3).fill(-9999), farbe = new Float32Array(teile * 4), gr = new Float32Array(teile);
  const pg = new THREE.BufferGeometry();
  for (const [n, a, k] of [['position', pos, 3], ['farbe', farbe, 4], ['gr', gr, 1]]) pg.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  const pm = new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, toneMapped: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { hoehe: { value: 800 } } });
  const punkte = new THREE.Points(pg, pm); punkte.frustumCulled = false; punkte.renderOrder = 8; punkte.raycast = () => {}; scene.add(punkte);
  const T = Array.from({ length: teile }, () => ({ t: 1, dauer: 1, v: new THREE.Vector3(), g0: 0, g1: 0, fall: 0, rauch: false, a: 1, r: 1, g: 1, b: 1 }));
  let nr = 0, lebt = false;

  /** Ein Teilchen. rauch deckt ab und wächst, Funken leuchten und fallen. */
  function teil(ort, v, { dauer = 0.5, von = 0.1, bis = 0.05, col = '#ffb050', a = 1, fall = 0, rauch = false } = {}) {
    const i = nr; nr = (nr + 1) % teile;
    const p = T[i]; _f.set(col);
    Object.assign(p, { t: 0, dauer, g0: von, g1: bis, fall, rauch, a, r: _f.r, g: _f.g, b: _f.b }); p.v.copy(v);
    pos[i * 3] = ort.x; pos[i * 3 + 1] = ort.y; pos[i * 3 + 2] = ort.z; lebt = true;
  }
  const zuf = (n) => (Math.random() - 0.5) * 2 * n;

  return {
    /** Eine Flamme holen; art 'besen' (orange) oder 'hover' (blau). null, wenn alle vergeben sind. */
    hol(art) {
      const f = flammen.find((x) => x.frei); if (!f) return null;
      f.frei = false; f.kraft = 0; f.art = art; f.farbe = '';
      return f;
    },
    gib(f) { if (f) { f.frei = true; f.g.visible = false; } },
    /** Flamme stellen: Ort und Lage (die Düse bläst nach +z), dick und lang in Metern, kraft 0 … 1. */
    stelle(f, ort, lage, dick, lang, kraft) {
      f.g.visible = kraft > 0.02; if (!f.g.visible) return;
      if (f.farbe !== f.art) {
        const c = FARBEN[f.art] ?? FARBEN.besen; f.farbe = f.art;
        f.aussen.material.uniforms.innen.value.set(c.innen); f.aussen.material.uniforms.aussen.value.set(c.aussen);
        f.kern.material.uniforms.innen.value.set(c.kern); f.kern.material.uniforms.aussen.value.set(c.kernAussen);
      }
      const flackern = 0.93 + 0.07 * Math.sin(zeit.value * 61 + f.g.id);
      f.g.position.copy(ort); f.g.quaternion.copy(lage);
      f.aussen.scale.set(dick, dick, lang * (0.25 + 0.75 * kraft) * flackern);
      f.kern.scale.set(dick * 0.5, dick * 0.5, lang * 0.55 * (0.3 + 0.7 * kraft) * flackern);
      f.aussen.material.uniforms.kraft.value = Math.min(1, kraft * 1.3); f.kern.material.uniforms.kraft.value = kraft;
    },
    /** Funkenspur hinter der Flamme. */
    spur(ort, lage, art) {
      _v.set(zuf(0.12), zuf(0.12), 1).applyQuaternion(lage).multiplyScalar(5 + Math.random() * 5);
      teil(ort, _v, { dauer: 0.35 + Math.random() * 0.4, von: 0.15, bis: 0.03, col: art === 'hover' ? '#7fd0ff' : '#ffb14a', fall: 3 });
      teil(ort, _v.multiplyScalar(0.25), { dauer: 0.09, von: 1.5, bis: 0.9, col: art === 'hover' ? '#4aa4ff' : '#ff7a24', a: 0.4 });   // Glühen an der Düse
    },
    /** Zünden: kurzer Stoß nach hinten. */
    zuenden(ort, lage, art) {
      for (let i = 0; i < 14; i++) { _v.set(zuf(0.7), zuf(0.7), 1).applyQuaternion(lage).multiplyScalar(3 + Math.random() * 7); teil(ort, _v, { dauer: 0.35, von: 0.8, bis: 0.1, col: art === 'hover' ? '#a8e4ff' : '#ffc070', a: 0.8 }); }
    },
    /** Zusammenstoß: Blitz, Funken, beim Takedown auch Rauch. */
    crash(ort, stark) {
      teil(ort, _v.set(0, 0, 0), { dauer: 0.18, von: stark ? 5 : 2.4, bis: stark ? 7 : 3, col: '#fff2d0' });
      for (let i = 0; i < (stark ? 46 : 18); i++) teil(ort, _v.set(zuf(1), zuf(1) + 0.3, zuf(1)).multiplyScalar(5 + Math.random() * 11), { dauer: 0.5 + Math.random() * 0.6, von: 0.16, bis: 0.03, col: Math.random() < 0.4 ? '#fff0b0' : '#ff8a28', fall: 12 });
      if (stark) for (let i = 0; i < 12; i++) teil(ort, _v.set(zuf(2.5), zuf(2) + 1, zuf(2.5)), { dauer: 1 + Math.random() * 0.7, von: 0.8, bis: 3.2, col: '#3b3936', a: 0.55, rauch: true });
    },
    qualm(ort) { teil(ort, _v.set(zuf(0.6), 1, zuf(0.6)), { dauer: 0.9, von: 0.5, bis: 1.9, col: '#2f2d2b', a: 0.6, rauch: true }); },
    update(dt, bildhoehe) {
      zeit.value = (zeit.value + dt) % 600; pm.uniforms.hoehe.value = bildhoehe;
      if (!lebt) return;
      lebt = false;
      for (let i = 0; i < teile; i++) {
        const p = T[i]; if (p.t >= p.dauer) { gr[i] = 0; continue; }
        p.t += dt; const u = Math.min(1, p.t / p.dauer); lebt = true;
        p.v.y -= p.fall * dt; if (p.rauch) p.v.multiplyScalar(Math.exp(-1.5 * dt));
        pos[i * 3] += p.v.x * dt; pos[i * 3 + 1] += p.v.y * dt; pos[i * 3 + 2] += p.v.z * dt;
        gr[i] = u >= 1 ? 0 : p.g0 + (p.g1 - p.g0) * u;
        farbe[i * 4] = p.r; farbe[i * 4 + 1] = p.g; farbe[i * 4 + 2] = p.b; farbe[i * 4 + 3] = (p.rauch ? 1 : -1) * p.a * (1 - u);   // negativ = Funke, nur leuchten
      }
      for (const n of ['position', 'farbe', 'gr']) pg.attributes[n].needsUpdate = true;
    },
  };
}
