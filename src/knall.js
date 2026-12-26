// Explosion mit Blitz, Feuerball, Rauch, Funken und Dreck, dazu die Rauchspur fliegender Granaten (Sven, 26.12.2026: andere
// Spieler sollen die Granaten sehen; vorher waren es 18 Funken). Alles in einem Punktnetz, also ein Zeichenaufruf und nur,
// solange etwas brennt. Kein Licht: Eine Lichtquelle mehr würde alle Shader neu übersetzen.
import * as THREE from 'three';

const TEILE = 360;                         // reicht für sechs Explosionen auf einmal
const VS = /* glsl */`
attribute vec4 farbe; attribute vec3 art; uniform float hoehe; varying vec4 vF; varying vec3 vA;
void main(){ vF = farbe; vA = art; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = min(1000.0, art.x * hoehe * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z)); }`;
// art: Größe in m, 0 = Feuer … 1 = Rauch und Dreck, Zufall. Vormultipliziert: Feuer leuchtet dazu, Rauch deckt ab.
const FS = /* glsl */`
varying vec4 vF; varying vec3 vA;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rau(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float n = rau(p * 2.3 + vA.z * 31.0) * 0.6 + rau(p * 5.1 - vA.z * 17.0) * 0.4;
  float k = smoothstep(1.0, 0.25, r + (0.55 - n) * 0.8) * vF.a;
  vec3 glut = mix(vec3(0.5, 0.05, 0.0), vec3(1.0, 0.82, 0.38), clamp(n * 1.5 - r * 0.7 + 0.2, 0.0, 1.0));
  vec3 c = mix(vF.rgb * glut * 1.5, vF.rgb * (0.65 + 0.7 * n), vA.y);
  gl_FragColor = linearToOutputTexel(vec4(c, 1.0));
  gl_FragColor = vec4(gl_FragColor.rgb * k, k * mix(0.45, 1.0, vA.y));
}`;
const _c = new THREE.Color(), _v = new THREE.Vector3();

export function createKnall({ scene, bildhoehe }) {
  const pos = new Float32Array(TEILE * 3).fill(-9999), farbe = new Float32Array(TEILE * 4), art = new Float32Array(TEILE * 3);
  const geo = new THREE.BufferGeometry();
  for (const [n, a, k] of [['position', pos, 3], ['farbe', farbe, 4], ['art', art, 3]]) geo.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, toneMapped: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { hoehe: { value: 800 } } });
  const netz = new THREE.Points(geo, mat);
  netz.frustumCulled = false; netz.renderOrder = 7; netz.raycast = () => {}; netz.visible = false; scene.add(netz);
  const T = Array.from({ length: TEILE }, () => ({ t: 1, dauer: 0, v: new THREE.Vector3(), g0: 0, g1: 0, a: 0, fall: 0, brems: 0 }));
  let nr = 0, lebt = 0;
  const zuf = (n) => (Math.random() - 0.5) * 2 * n;

  function teil(ort, v, { ab = 0, dauer, von, bis, col, a = 1, fall = 0, brems = 0, rauch = 0 }) {
    const i = nr; nr = (nr + 1) % TEILE;
    Object.assign(T[i], { t: -ab, dauer, g0: von, g1: bis, a, fall, brems }); T[i].v.copy(v);
    _c.set(col);
    pos[i * 3] = ort.x; pos[i * 3 + 1] = ort.y; pos[i * 3 + 2] = ort.z;
    farbe[i * 4] = _c.r; farbe[i * 4 + 1] = _c.g; farbe[i * 4 + 2] = _c.b; farbe[i * 4 + 3] = 0;
    art[i * 3] = 0; art[i * 3 + 1] = rauch; art[i * 3 + 2] = Math.random();
    lebt = Math.max(lebt, dauer + ab);
  }

  return {
    explosion(ort) {
      teil(ort, _v.set(0, 1, 0), { dauer: 0.11, von: 7, bis: 9, col: '#fff3d0', a: 0.95 });
      for (let i = 0; i < 11; i++) teil(ort, _v.set(zuf(5), 1 + Math.random() * 5, zuf(5)), { dauer: 0.35 + Math.random() * 0.35, von: 1.3, bis: 3.4, col: i % 3 ? '#ffb45a' : '#ffffff', brems: 3 });
      for (let i = 0; i < 10; i++) teil(ort, _v.set(zuf(3), 1 + Math.random() * 3, zuf(3)), { ab: 0.1 + Math.random() * 0.15, dauer: 1.4 + Math.random(), von: 1.6, bis: 4.6, col: i % 2 ? '#3a3632' : '#57514b', a: 0.6, fall: -1, brems: 2.2, rauch: 1 });
      for (let i = 0; i < 20; i++) teil(ort, _v.set(zuf(13), 3 + Math.random() * 11, zuf(13)), { dauer: 0.4 + Math.random() * 0.5, von: 0.16, bis: 0.04, col: '#ffe0a0', fall: 16 });
      for (let i = 0; i < 10; i++) teil(ort, _v.set(zuf(7), 4 + Math.random() * 7, zuf(7)), { dauer: 0.7 + Math.random() * 0.4, von: 0.2, bis: 0.12, col: '#4b4037', fall: 18, rauch: 1 });
    },
    /** Rauchfähnchen hinter einer fliegenden Granate, je Bild aufrufen; g merkt sich die Zeit. */
    spur(g, ort, dt) {
      g.spurT = (g.spurT || 0) - dt;
      if (g.spurT > 0) return;
      g.spurT = 0.035;
      teil(ort, _v.set(zuf(0.15), 0.25, zuf(0.15)), { dauer: 0.75, von: 0.12, bis: 0.5, col: '#cfcac2', a: 0.42, rauch: 1 });
    },
    update(dt) {
      if (lebt <= 0) return;
      lebt -= dt; netz.visible = lebt > 0; mat.uniforms.hoehe.value = bildhoehe();
      for (let i = 0; i < TEILE; i++) {
        const p = T[i]; if (p.t >= p.dauer) continue;
        p.t += dt;
        const k = p.t / p.dauer;
        if (k >= 1) { farbe[i * 4 + 3] = 0; art[i * 3] = 0; pos[i * 3 + 1] = -9999; continue; }
        if (p.t < 0) continue;
        p.v.y -= p.fall * dt;
        if (p.brems) p.v.multiplyScalar(Math.exp(-p.brems * dt));
        pos[i * 3] += p.v.x * dt; pos[i * 3 + 1] += p.v.y * dt; pos[i * 3 + 2] += p.v.z * dt;
        art[i * 3] = p.g0 + (p.g1 - p.g0) * (1 - (1 - k) * (1 - k));
        farbe[i * 4 + 3] = p.a * (1 - k) * Math.min(1, p.t / 0.04 + 0.4);
      }
      for (const n of ['position', 'farbe', 'art']) geo.attributes[n].needsUpdate = true;
    },
  };
}
