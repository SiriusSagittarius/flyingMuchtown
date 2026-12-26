/**
 * Patronenhuelsen, die beim Schiessen aus der Waffe fallen (Sven, 26.12.2026: "patronen huelsen dazu die da aus den waffen beim
 * feuern rausfallen und auch schnell verschwinden"). Sie fliegen im Raum der Waffenkamera nach rechts, drehen sich, fallen und sind
 * nach gut einer halben Sekunde weg. Ein Netz fuer alle (InstancedMesh): ein Zeichenaufruf, nichts wird waehrend des Spiels angelegt.
 */
import * as THREE from 'three';

const ZAHL = 40, LEBEN = 0.65, FALL = 5.5;
/** Halbmesser und Laenge in Metern. */
export const HUELSEN = { pistole: [0.0052, 0.02], gewehr: [0.0052, 0.045], mg: [0.0062, 0.052] };

export class Huelsen {
  constructor(kamera) {
    const p = [[0, -0.5], [1, -0.5], [1, -0.465], [0.82, -0.45], [0.82, -0.42], [1, -0.4], [0.94, 0.24], [0.66, 0.34], [0.66, 0.5], [0.52, 0.5], [0.52, 0.3]];
    const geo = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 12);
    const mat = new THREE.MeshStandardMaterial({ name: 'huelse', color: '#d8a441', metalness: 0.85, roughness: 0.28, emissive: '#3a2406', side: THREE.DoubleSide });
    this.netz = new THREE.InstancedMesh(geo, mat, ZAHL);
    this.netz.name = 'huelsen'; this.netz.frustumCulled = false; this.netz.castShadow = false;
    this.netz.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.leer = new THREE.Matrix4().makeScale(0, 0, 0);
    this.teile = Array.from({ length: ZAHL }, (_, i) => { this.netz.setMatrixAt(i, this.leer);
      return { t: LEBEN, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), achse: new THREE.Vector3(), dreh: 0, r: 0, l: 0 }; });
    this.nr = 0; this.lebt = false;
    kamera.add(this.netz);
  }

  /** ort und laengs im Raum der Waffenkamera. */
  wirf(ort, laengs, art = 'gewehr') {
    const h = this.teile[this.nr]; this.nr = (this.nr + 1) % ZAHL;
    const z = () => Math.random() - 0.5, [r, l] = HUELSEN[art] ?? HUELSEN.gewehr;
    h.t = 0; h.r = r; h.l = l; h.p.copy(ort);
    h.v.set(1.15 + z() * 0.4, 0.95 + z() * 0.45, 0.15 + z() * 0.35);
    h.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), laengs);
    h.achse.set(0.35 + z() * 0.5, 1, z() * 0.8).normalize(); h.dreh = 16 + Math.random() * 14;
    this.lebt = true;
  }

  update(dt) {
    if (!this.lebt) return;
    this.lebt = false;
    this.teile.forEach((h, i) => {
      if (h.t >= LEBEN) return;
      h.t += dt;
      if (h.t >= LEBEN) { this.netz.setMatrixAt(i, this.leer); return; }
      this.lebt = true;
      h.v.y -= FALL * dt; h.p.addScaledVector(h.v, dt);
      h.q.premultiply(_q.setFromAxisAngle(h.achse, h.dreh * dt));
      const g = Math.min(1, (LEBEN - h.t) / 0.12);            // am Ende schnell kleiner statt weggeschaltet
      this.netz.setMatrixAt(i, _m.compose(h.p, h.q, _s.set(h.r * g, h.l * g, h.r * g)));
    });
    this.netz.instanceMatrix.needsUpdate = true;
  }
}
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
