// Fahrzeuge der Mitspieler in Much (Sven, 26.12.2026: „das mitspieler einen sehen“). Vorher saß jeder, der Motorrad, Auto,
// Rad, Schlitten oder Hoverbike fuhr, bei den anderen auf einem Besen, dazu noch da, wo seine Kamera war.
//
// Das Feld fz (ExploreRoom.ts) sagt, womit jemand fährt. Gebaut wird das Fahrzeug aus vehicles.js, einmal je Mitspieler und
// Fahrzeug. Fährt es am Boden, steht es unter a.g (Ursprung = Boden) und die Figur wird auf den Sattel gesetzt. Das Hoverbike
// fliegt mit der Besen-Physik: Dort hängt das Fahrzeug unter der Figur und macht jede Rolle mit (haengeUnter, auch für mich).
import * as THREE from 'three';
import { buildMotoModel, buildCarModel, buildBikeModel, buildSleighModel, buildHoverModel } from './vehicles.js?v=10';

const NAH = 160;                           // m: weiter weg reicht die Lage, Räder und Sitz lohnen nicht
/** Hüfte des Fahrers im Fahrzeug (Meter, Nase nach -z). */
const HUEFTE = { car: [-0.37, 0.58, 0.35], moto: [0, 0.95, 0.3], bike: [0, 1.06, 0.3], sleigh: [0, 1.05, 0.75] };
const RAD = { moto: 0.35, car: 0.36, bike: 0.36 };
const NEIGUNG = { moto: 0.42, car: 0.04, bike: 0.36, sleigh: 0.12 };

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const hueften = new WeakMap();
const huefteVon = (f) => {
  if (!hueften.has(f)) hueften.set(f, ['mixamorigHips', 'mixamorig:Hips', 'Besen_Knochen'].map((n) => f.model.getObjectByName(n)).find(Boolean) ?? null);
  return hueften.get(f);
};

/** Hoverbike m unter die fliegende Figur f: gleiche Lage wie sie, der Sattel (vehicles.js, sattelVon) knapp unter der Hüfte. */
export function haengeUnter(f, m) {
  const huefte = huefteVon(f);
  if (!huefte) return;
  huefte.getWorldPosition(_v);
  f.body.getWorldQuaternion(m.root.quaternion);
  if (m.sitz) _w.copy(m.sitz); else _w.set(0, 0.9, 0.2);
  _w.y += 0.06;                            // Hüfte liegt etwas über der Sitzfläche
  _w.applyQuaternion(m.root.quaternion);
  m.root.position.copy(_v).sub(_w);
  m.root.updateMatrixWorld(true);
}

/** Figur f als Fahrer auf das Fahrzeug m setzen (am Boden: es steht schon richtig). koerperY: Ruhehöhe ihres Körpers in f.g. */
export function setzeAuf(f, fz, m, koerperY) {
  f.body.quaternion.copy(m.root.quaternion);
  f.body.position.set(0, koerperY, 0);
  f.g.updateMatrixWorld(true);
  m.root.updateMatrixWorld(true);
  if (HUEFTE[fz]) _w.fromArray(HUEFTE[fz]); else { if (m.sitz) _w.copy(m.sitz); else _w.set(0, 0.9, 0.2); _w.y += 0.06; }
  m.leanGroup.localToWorld(_w);
  huefteVon(f)?.getWorldPosition(_v);
  f.body.position.add(_w.sub(_v));
  f.g.updateMatrixWorld(true);
}

export function createMitfahrer({ scene, camera, renderer, groundAt, besenZeigen }) {
  const BAUER = {
    moto: () => buildMotoModel('#e64227'),
    car: () => buildCarModel('#d81e18', { renderer }),
    bike: () => buildBikeModel({ renderer }),
    sleigh: () => buildSleighModel({ renderer }),
    hover: () => buildHoverModel({ renderer }),
  };

  /** Je Bild und Mitspieler, nach der Figur: a = sein Eintrag in remoteAvatars, p = sein Zustand vom Server. */
  function zeige(a, p, dt) {
    const fz = !p.fuss && BAUER[p.fz] ? p.fz : '';
    if (fz !== (a.fz || '')) {
      if (a.fahrzeug) a.fahrzeug.root.visible = false;
      a.fz = fz;
      a.fahrzeug = fz ? ((a.fahrzeuge ??= {})[fz] ??= BAUER[fz]()) : null;
      if (a.fahrzeug) { const r = a.fahrzeug.root; r.visible = true; r.position.copy(a.g.position); r.rotation.set(0, p.ry, 0); scene.add(r); }
      a.flyer.body.position.set(0, a.flyer.body.position.y, 0);
      a.koerperY ??= a.flyer.body.position.y;
      a.flyer.body.position.y = a.koerperY;
      besenZeigen(a.flyer, !fz);
    }
    const m = a.fahrzeug;
    if (!m) return;
    const g = a.g, f = a.flyer;
    if (fz === 'hover') {
      m.mixer?.update(dt * 1.5);
      g.updateMatrixWorld(true);
      haengeUnter(f, m);
      return;
    }
    // am Boden: Richtung weich nachziehen, in der Kurve neigen, Steigung aus dem Gelände
    const alt = m.root.rotation.y;
    m.root.rotation.order = 'YXZ';
    let d = (p.ry - alt) % (2 * Math.PI);
    if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
    const dreh = Math.abs(d) > 1.5 ? d : d * Math.min(1, dt * 12);
    m.root.rotation.y = alt + dreh;
    const s = Math.sin(m.root.rotation.y), c = Math.cos(m.root.rotation.y);
    _v.copy(g.position).sub(m.root.position);
    const weg = -(_v.x * s + _v.z * c);
    m.root.position.copy(g.position);
    if (g.position.distanceTo(camera.position) > NAH) { f.body.visible = false; return; }
    const L = fz === 'car' || fz === 'sleigh' ? 1.35 : 0.75;
    m.root.rotation.x = Math.atan2(groundAt(g.position.x - s * L, g.position.z - c * L) - groundAt(g.position.x + s * L, g.position.z + c * L), L * 2);
    const tempo = Math.abs(weg) / Math.max(dt, 1e-3);
    m.neig = (m.neig || 0) + (THREE.MathUtils.clamp(-dreh / Math.max(dt, 1e-3) * 0.25, -1, 1) * NEIGUNG[fz] * Math.min(1, tempo / 7) - (m.neig || 0)) * Math.min(1, dt * 8);
    m.leanGroup.rotation.z = m.neig;
    if (RAD[fz]) { m.roll = ((m.roll || 0) - weg / RAD[fz]) % (2 * Math.PI); for (const r of m.wheels) r.rotation.x = m.roll; }
    if (fz === 'sleigh') m.leanGroup.position.y = Math.min(1, tempo / 9) * (0.06 + Math.abs(Math.sin(performance.now() * 0.011)) * 0.08);
    setzeAuf(f, fz, m, a.koerperY);
  }

  /** Mitspieler ist weg: seine Fahrzeuge auch. Die Modelle teilen sich alle, nur das gebaute Motorrad gehört ihm allein. */
  function weg(a) {
    for (const [k, m] of Object.entries(a.fahrzeuge ?? {})) {
      m.root.removeFromParent();
      if (k === 'moto') m.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    }
    a.fahrzeuge = a.fahrzeug = null; a.fz = '';
  }

  return { zeige, weg };
}
