/**
 * Kleidung, Farben & Accessoires für die 3D-Spielfigur (SoldierBesen).
 * Funktioniert für die eigene Figur (3rd-Person & Laden-Vorschau) und Mitflieger.
 */
import * as THREE from 'three';
import { OUTFIT_CATALOG } from './profile.js?v=3';

function findColor(cat, id) {
  const item = (OUTFIT_CATALOG[cat] || []).find((x) => x.id === id);
  return item?.color || '#ffffff';
}

function buildHat(id, color) {
  const g = new THREE.Group();
  g.name = 'outfitHat';
  if (id === 'hat_cap') {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const brimMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.7 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), mat);
    dome.position.set(0, 0.145, 0.01);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.14), brimMat);
    visor.position.set(0, 0.15, 0.13);
    visor.rotation.x = 0.12;
    g.add(dome, visor);
  } else if (id === 'hat_helmet') {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.55 });
    const stripe = new THREE.MeshStandardMaterial({ color: '#ffd24a', roughness: 0.35 });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), mat);
    shell.position.set(0, 0.11, 0.01);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.06, 0.25), stripe);
    fin.position.set(0, 0.25, -0.01);
    g.add(shell, fin);
  } else if (id === 'hat_wizard') {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    const bandMat = new THREE.MeshStandardMaterial({ color: '#ffd24a', roughness: 0.3, metalness: 0.5 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.02, 18), mat);
    brim.position.set(0, 0.18, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.36, 16), mat);
    cone.position.set(0, 0.36, -0.01);
    cone.rotation.x = -0.1;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.14, 0.035, 16), bandMat);
    band.position.set(0, 0.2, 0);
    g.add(brim, cone, band);
  } else if (id === 'hat_crown') {
    const gold = new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.85, emissive: '#553800', emissiveIntensity: 0.3 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.11, 0.05, 12), gold);
    ring.position.set(0, 0.21, 0.01);
    g.add(ring);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.075, 6), gold);
      sp.position.set(Math.sin(a) * 0.1, 0.26, 0.01 + Math.cos(a) * 0.1);
      g.add(sp);
    }
  }
  return g;
}

function buildGlasses(id, color) {
  const g = new THREE.Group();
  g.name = 'outfitGlasses';
  const frameMat = new THREE.MeshStandardMaterial({ color: '#22262c', roughness: 0.3, metalness: 0.7 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: id === 'gl_goggles' ? '#6ce3ff' : color,
    roughness: 0.15,
    metalness: 0.85,
    emissive: id === 'gl_goggles' ? '#1a5577' : '#000000',
  });
  for (const sx of [-0.045, 0.045]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.068, id === 'gl_goggles' ? 0.048 : 0.034, 0.02), lensMat);
    lens.position.set(sx, 0.11, 0.135);
    g.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.018), frameMat);
  bridge.position.set(0, 0.115, 0.132);
  g.add(bridge);
  return g;
}

function buildCape(id, color) {
  const g = new THREE.Group();
  g.name = 'outfitCape';
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide });
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.92), mat);
  cloth.position.set(0, -0.34, -0.17);
  cloth.rotation.x = 0.24;
  g.add(cloth);
  return g;
}

function removeNamed(parent, name) {
  if (!parent) return;
  for (let i = parent.children.length - 1; i >= 0; i--) {
    const c = parent.children[i];
    if (c.name === name) {
      parent.remove(c);
      c.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
  }
}

/**
 * Wendet Outfit-Objekt { suit, visor, hat, glasses, cape } auf ein SoldierBesen-Modell an.
 */
export function applyOutfitToFlyer(model, outfit) {
  if (!model || !outfit) return;
  const suitCol = findColor('suit', outfit.suit);
  const visorCol = findColor('visor', outfit.visor);

  model.traverse((o) => {
    if (!o.isMesh || o.name === 'Schild') return;
    const isBody = o.name === 'vanguard_Mesh';
    const isVisor = o.name === 'vanguard_visor';
    if (!isBody && !isVisor) return;
    if (!o.userData.outfitCloned) {
      const src = o.material;
      o.material = Array.isArray(src) ? src.map((m) => m.clone()) : src.clone();
      o.userData.outfitCloned = true;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (isBody && m.color) m.color.set(suitCol);
      if (isVisor) {
        if (m.color) m.color.set(visorCol);
        if (m.emissive) {
          m.emissive.set(visorCol);
          m.emissiveIntensity = 0.85;
        }
      }
    }
  });

  // Character hat scale 0.01 -> in Head/Spine2 entsprechen 100 Einheiten = 1 Meter
  const head = model.getObjectByName('mixamorig:Head') || model.getObjectByName('mixamorigHead');
  if (head) {
    removeNamed(head, 'outfitHat');
    removeNamed(head, 'outfitGlasses');
    if (outfit.hat && outfit.hat !== 'none') {
      const h = buildHat(outfit.hat, findColor('hat', outfit.hat));
      h.scale.setScalar(100);
      h.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
      head.add(h);
    }
    if (outfit.glasses && outfit.glasses !== 'none') {
      const gl = buildGlasses(outfit.glasses, findColor('glasses', outfit.glasses));
      gl.scale.setScalar(100);
      gl.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
      head.add(gl);
    }
  }

  const spine = model.getObjectByName('mixamorig:Spine2') || model.getObjectByName('mixamorigSpine2');
  if (spine) {
    removeNamed(spine, 'outfitCape');
    if (outfit.cape && outfit.cape !== 'none') {
      const cp = buildCape(outfit.cape, findColor('cape', outfit.cape));
      cp.scale.setScalar(100);
      cp.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
      spine.add(cp);
    }
  }
}
