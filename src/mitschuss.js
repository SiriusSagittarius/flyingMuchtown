// Waffen und Schüsse der Mitspieler zu Fuß in Much (Sven, 26.12.2026: „ja klar mach das“ auf die Frage, ob man sich
// gegenseitig schießen sehen und hören soll). Nur Bild und Ton: Verletzt wird in Much niemand.
//
// Jeder Spieler zählt seine Schüsse mit; die Zahl geht mit seiner Lage über den Server (Feld sn, ExploreRoom.ts). Steigt
// sie, schießt hier seine Figur: Mündungsblitz, Geschoss bis zur nächsten Wand und der Knall, leiser und dumpfer mit dem
// Abstand und aus der richtigen Richtung. Granaten kommen einzeln als Ereignis (onFlyFx in main.js).
//
// Die Waffe in der Hand einer Figur (Mitspieler und die eigene in der 3. Person) kommt auch von hier, siehe inDieHand. Im
// Deathmatch genauso (Sven, 26.12.2026); dort holt vorladen alle wählbaren Waffen schon, während man seine eigene aussucht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createMuzzleFlash } from './flyer.js?v=11';

const SICHT = 280, HOEREN = 260;          // m: so weit sieht man Schüsse und hört man sie
const WEIT = 120;                         // m: so weit fliegt ein Geschoss ins Leere (wie beim eigenen Schuss)
const WAFFE_NAH = 90, WAFFE_WARTEN = 0.8; // Waffe eines Mitspielers erst laden, wenn er nah ist (m) und sie so lange (s) hält

/** Einfaches Gewehr oder einfache Pistole aus Kästen: auf Handys, dort werden keine Waffenmodelle geladen. */
function einfacheWaffe(pistole) {
  const k = (w, h, l, x, y, z, kipp = 0) => new THREE.BoxGeometry(w, h, l).rotateX(kipp).translate(x, y, z);
  const geo = mergeGeometries(pistole
    ? [k(0.028, 0.034, 0.18, 0, 0.036, -0.06), k(0.03, 0.11, 0.04, 0, -0.03, 0.012, -0.25)]
    : [k(0.036, 0.095, 0.24, 0, 0.04, 0.17), k(0.046, 0.085, 0.26, 0, 0.066, -0.06), k(0.046, 0.052, 0.22, 0, 0.076, -0.29),
      k(0.018, 0.018, 0.24, 0, 0.078, -0.51), k(0.028, 0.16, 0.06, 0, -0.045, -0.12, 0.22), k(0.032, 0.1, 0.042, 0, -0.03, 0.02, -0.3),
      k(0.018, 0.034, 0.07, 0, 0.126, -0.08)]);
  const gruppe = new THREE.Group();
  gruppe.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: 0.6, metalness: 0.35 })));
  return { gruppe, muendung: pistole ? new THREE.Vector3(0, 0.036, -0.16) : new THREE.Vector3(0, 0.078, -0.63) };
}

/**
 * einfach: true auf Handys (Ersatzwaffe statt Modell).
 * wand(): die Netze, an denen Geschosse enden (worldColliders).
 */
export function createMitschuss({ scene, camera, renderer, arsenal1, arsenal2, projectiles, audio, wand, einfach = false }) {
  const _auge = new THREE.Vector3(), _dir = new THREE.Vector3(), _ziel = new THREE.Vector3(), _von = new THREE.Vector3(), _v = new THREE.Vector3();
  const strahl = new THREE.Raycaster();

  /* ---------------- Waffe in der Hand ---------------------------------------------------------- */

  const modelle = new Map();              // Kennung -> { gruppe, muendung } oder null (geht nicht)
  const laedt = new Map();                // Kennung -> Promise
  const waffe = (id) => arsenal2.findWeapon(id) ?? arsenal1.findWeapon(id);
  const vorrat = new THREE.Group();       // unsichtbar in der Szene: so kommen die Modelle mit jeder Karte auf die Grafikkarte (warmUpGpu)
  vorrat.visible = false; scene.add(vorrat);

  async function laden(id) {
    const w = waffe(id);
    let m = null;
    if (einfach) m = einfacheWaffe(w?.class === 'secondary');
    else if (arsenal2.findWeapon(id)) m = await arsenal2.standModell(id);
    else {
      for (let i = 0; i < 40 && !arsenal1.slots.has(id); i++) {          // lädt sie gerade schon jemand, kommt null zurück: warten
        if (await arsenal1.loadWeapon(id)) break;
        const da = arsenal1.findWeapon(id);
        if ((arsenal1.ready && !da) || da?.unavailable) break;
        await new Promise((r) => setTimeout(r, 250));
      }
      m = arsenal1.standModell(id);
    }
    if (m) {
      m.gruppe.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
      vorrat.add(m.gruppe);
      try { await renderer.compileAsync(m.gruppe, camera, scene); } catch { /* dann eben beim ersten Bild */ }
    }
    modelle.set(id, m);
    return m;
  }
  const holen = (id) => {
    if (!laedt.has(id)) laedt.set(id, laden(id).catch((err) => { console.warn('[mitschuss]', id, err); modelle.set(id, null); return null; }));
    return laedt.get(id);
  };
  /** Diese Waffen holen, bevor jemand sie zeigt, eine nach der anderen. melde(0 … 1) */
  async function vorladen(ids, melde = () => {}) {
    for (let i = 0; i < ids.length; i++) { await holen(ids[i]); melde((i + 1) / ids.length); }
  }

  /**
   * Waffe (Kennung) in die rechte Hand einer Figur zu Fuß hängen (walker.js). Kommt sofort zurück; ist das Modell noch
   * nicht da, erscheint es, sobald es geladen ist. Wegnehmen: aus der Hand entfernen.
   */
  function inDieHand(f, id) {
    if (!id || !f.hand) return null;
    const halter = new THREE.Group(), muendung = new THREE.Object3D();
    halter.position.fromArray(f.waffe.pos);                 // Lage je Figur (walker.js): der Besen-Soldat rechnet in Zentimetern
    halter.rotation.fromArray(f.waffe.rot);
    halter.scale.setScalar(f.waffe.scale ?? 1);
    halter.add(muendung);
    halter.userData = { muendung, da: false };
    f.hand.add(halter);
    const rein = (m) => {
      if (!m || !halter.parent) return;
      halter.add(m.gruppe.clone());
      muendung.position.copy(m.muendung);
      halter.userData.da = true;
    };
    if (modelle.has(id)) rein(modelle.get(id)); else holen(id).then(rein);
    return halter;
  }

  /** Mitspieler a hält die Waffe wf: passende Waffe in die Hand seiner Figur (a.walker), alte weg. */
  function haelt(a, wf, dt) {
    if (wf !== a.walkerWaffe) {
      a.walkerWaffeObj?.removeFromParent();
      a.walkerWaffeObj = null; a.walkerWaffe = wf; a.walkerWaffeT = 0;
    }
    if (!wf || a.walkerWaffeObj) return;
    // Wer am Mausrad dreht, hat jede Waffe nur kurz in der Hand: Nachgeladen wird erst, wenn er eine behält
    a.walkerWaffeT += dt;
    const bereit = modelle.has(wf) || (!arsenal2.findWeapon(wf) && arsenal1.slots.has(wf));
    if (bereit || (a.walkerWaffeT > WAFFE_WARTEN && a.g.position.distanceTo(camera.position) < WAFFE_NAH)) {
      a.walkerWaffeObj = inDieHand(a.walker, wf);
    }
  }

  /* ---------------- Mündungsblitz -------------------------------------------------------------- */

  const blitze = Array.from({ length: 6 }, () => { const s = createMuzzleFlash(); s.userData.t = 0; scene.add(s); return s; });
  let blitzNr = 0;
  function blitz(pos) {
    const s = blitze[blitzNr = (blitzNr + 1) % blitze.length];
    s.position.copy(pos);
    s.scale.setScalar(0.32 + Math.random() * 0.28);
    s.material.rotation = Math.random() * Math.PI;
    s.userData.t = 0.05;
    s.visible = true;
  }

  /* ---------------- Ton nach Abstand und Richtung ----------------------------------------------- */

  /** Abstand (m) und Seite (-1 links … 1 rechts) einer Stelle, für audio.shot und audio.explode. */
  function hoer(pos) {
    const abstand = camera.position.distanceTo(pos);
    _v.copy(pos).applyMatrix4(camera.matrixWorldInverse);
    return { abstand, seite: abstand > 0.5 ? THREE.MathUtils.clamp(_v.x / abstand, -1, 1) * Math.min(1, abstand / 8) : 0 };
  }

  /* ---------------- Schüsse -------------------------------------------------------------------- */

  /**
   * Ein Schuss von Mitspieler a (Zustand p): von seinem Auge in Blickrichtung (oder richtung, im Deathmatch schickt er sie mit)
   * zielen, von der Waffe aus fliegen. Gibt den Treffer an der Wand zurück oder null.
   */
  function schuss(a, p, richtung = null) {
    _auge.set(p.x, p.y, p.z);
    const d = camera.position.distanceTo(_auge), w = waffe(p.wf);
    if (d < HOEREN) audio.shot?.(w?.sound || 'rifle', hoer(_auge));
    if (d > SICHT) return null;
    if (richtung) _dir.copy(richtung).normalize();
    else {
      const pt = p.pt || 0, c = Math.cos(pt);
      _dir.set(-Math.sin(p.ry) * c, Math.sin(pt), -Math.cos(p.ry) * c);
    }
    strahl.set(_auge, _dir); strahl.far = WEIT;
    const h = strahl.intersectObjects(wand(), true)[0];
    _ziel.copy(_auge).addScaledVector(_dir, h ? h.distance : WEIT);
    const halter = a.walkerWaffeObj;
    if (halter?.userData.da) halter.userData.muendung.getWorldPosition(_von);
    else _von.copy(_auge).addScaledVector(_dir, 0.7).add(_v.set(Math.cos(p.ry) * 0.15, -0.22, -Math.sin(p.ry) * 0.15));
    const g = w?.projectile || { type: 'kugel' };
    projectiles.fire(g.type, _von, _ziel, { farbe: g.color, speed: g.speed, groesse: g.size, schrot: g.pellets, streuung: g.spread, treffer: !!h });
    if (g.type === 'kugel') blitz(_von);                    // Bolzen blitzen nicht, Energiewaffen leuchten selbst
    if (h && camera.position.distanceTo(h.point) < 25) audio.einschlag?.(hoer(h.point));   // schlägt nah bei mir ein
    return h ?? null;
  }

  /** Je Bild und Mitspieler: neue Schüsse abspielen. Die Zahl kommt 20-mal je Sekunde, schnelle Waffen schießen dazwischen mehrmals. */
  function folge(a, p, dt) {
    const sn = p.sn | 0;                                    // alter Server: gibt es nicht, bleibt 0
    if (a.sn === undefined) a.sn = sn;                      // eben erst gesehen: was er vorher geschossen hat, zählt nicht
    const neu = (sn - a.sn) & 0xffff;
    a.sn = sn;
    if (!p.fuss) { a.offen = 0; return; }
    if (neu && neu < 100) a.offen = Math.min(6, (a.offen || 0) + neu);
    if (a.schussT > 0) a.schussT -= dt;
    if (!a.offen || a.schussT > 0) return;
    a.schussT = 0.045 / a.offen;
    a.offen--;
    schuss(a, p);
  }

  function update(dt) {
    for (const s of blitze) if (s.visible && (s.userData.t -= dt) <= 0) s.visible = false;
  }

  return { inDieHand, haelt, vorladen, folge, schuss, hoer, update };
}
