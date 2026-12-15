// Drohne (Quadrokopter), aus einfachen Formen gebaut: steht im Geheimraum auf dem Tisch und fliegt im Drohnenflug
// durch Much (main.js). Vorne leuchten zwei grüne Lampen, hinten zwei rote, unter der Nase hängt die Kamera.
// Maße: 0,52 m über die Rotoren, 0,13 m hoch. Vorne ist −z (wie bei der Kamera).
import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2, ...extra });

/**
 * Baut eine Drohne. farbe: Streifen und Rotorschutz.
 * Rückgabe: { root, update(dt, schub) } – update dreht die Rotoren (schub 0 … 1, 0 = Leerlauf).
 */
export function buildDrohne({ farbe = '#ff7a1a', stehend = false } = {}) {
  const root = new THREE.Group();
  const koerper = new THREE.Group();
  root.add(koerper);
  const dunkel = mat('#22262c', { roughness: 0.35, metalness: 0.4 });
  const grau = mat('#596270', { roughness: 0.5, metalness: 0.5 });
  const akzent = mat(farbe, { roughness: 0.4 });

  // Rumpf: flacher Kasten mit Deckel, Akku hinten, Streifen in der Akzentfarbe
  const rumpf = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.22), dunkel);
  rumpf.position.y = 0.06;
  koerper.add(rumpf);
  const deckel = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), grau);
  deckel.scale.set(0.9, 0.45, 1.4);
  deckel.position.y = 0.085;
  koerper.add(deckel);
  const akku = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.09), mat('#30363e', { roughness: 0.6 }));
  akku.position.set(0, 0.1, 0.06);
  koerper.add(akku);
  for (const x of [-0.067, 0.067]) {
    const streifen = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.2), akzent);
    streifen.position.set(x, 0.07, 0);
    koerper.add(streifen);
  }

  // Arme über Kreuz, Motoren, Rotoren
  const rotoren = [];
  const blattGeo = new THREE.BoxGeometry(0.2, 0.003, 0.022);
  const blattMat = mat('#1a1d21', { roughness: 0.6, transparent: true, opacity: 0.92 });
  const scheibeMat = new THREE.MeshBasicMaterial({ color: '#9aa4b0', transparent: true, opacity: 0, depthWrite: false });
  for (const [sx, sz] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
    const ax = sx * 0.17, az = sz * 0.17;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.24), grau);
    arm.position.set(ax / 2, 0.065, az / 2);
    arm.rotation.y = Math.atan2(ax, az);
    koerper.add(arm);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.04, 14), dunkel);
    motor.position.set(ax, 0.075, az);
    koerper.add(motor);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.006, 6, 32), akzent);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(ax, 0.1, az);
    koerper.add(ring);
    const rotor = new THREE.Group();
    rotor.position.set(ax, 0.1, az);
    const b1 = new THREE.Mesh(blattGeo, blattMat);
    const b2 = new THREE.Mesh(blattGeo, blattMat);
    b2.rotation.y = Math.PI / 2;
    rotor.add(b1, b2);
    const scheibe = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), scheibeMat);   // Wischen bei hoher Drehzahl
    scheibe.rotation.x = -Math.PI / 2;
    scheibe.position.y = 0.002;
    rotor.add(scheibe);
    rotor.userData.richtung = sx * sz;               // gegenüberliegende Rotoren drehen gleich herum
    koerper.add(rotor);
    rotoren.push(rotor);
  }

  // Kamera unter der Nase, Lampen vorne grün und hinten rot, Kufen
  const kamera = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10), dunkel);
  kamera.position.set(0, 0.03, -0.11);
  koerper.add(kamera);
  const linse = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.02, 14), mat('#0b1a2e', { roughness: 0.05, metalness: 0.9 }));
  linse.rotation.x = Math.PI / 2;
  linse.position.set(0, 0.03, -0.135);
  koerper.add(linse);
  const lampe = (col, x, z) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: col }));
    m.position.set(x, 0.06, z);
    koerper.add(m);
  };
  lampe('#3dff7a', -0.04, -0.112); lampe('#3dff7a', 0.04, -0.112);
  lampe('#ff2a2a', -0.04, 0.112); lampe('#ff2a2a', 0.04, 0.112);
  for (const x of [-0.06, 0.06]) {
    const kufe = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.2), grau);
    kufe.position.set(x, 0.004, 0);
    koerper.add(kufe);
    for (const z of [-0.06, 0.06]) {
      const bein = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.04, 0.006), grau);
      bein.position.set(x * 0.8, 0.024, z);
      bein.rotation.z = x > 0 ? 0.35 : -0.35;
      koerper.add(bein);
    }
  }

  let dreh = 0;
  return {
    root,
    koerper,
    /** Rotoren drehen: schub 0 = Leerlauf, 1 = Vollgas. stehend: steht still auf dem Tisch. */
    update(dt, schub = 0) {
      if (stehend) return;
      const tempo = 55 + 45 * schub;                        // rad/s
      dreh += tempo * dt;
      for (const r of rotoren) r.rotation.y = dreh * r.userData.richtung;
      scheibeMat.opacity = 0.12 + 0.1 * schub;
      blattMat.opacity = 0.5;
    },
  };
}
