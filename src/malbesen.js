/**
 * Mal-Besen (Sven, 22.12.2026): ein Besen ohne Waffen, mit dem man an Häusern Fenster und Türen als Rechtecke auf
 * die Wand malt. Je Rechteck merkt sich das Spiel das Haus (LoD2-Kennung, Adresse), die vier Ecken in
 * Spielkoordinaten und die Höhe über dem Gelände. Mit Taste 7 (ein zweites Mal) wird die Liste als Datei
 * heruntergeladen (landet im Download-Ordner, C:\Users\adm\Downloads); daraus baut Claude die echten Fenster und Türen
 * in die Fassaden.
 *
 * Bedienung im Erkundungsflug: 7 = Mal-Besen an, nochmal 7 = Liste als Datei speichern, 8 = Fenster, 9 = Tür,
 * linke Maustaste halten und ziehen = Rechteck, Rücktaste = letztes Rechteck weg, 0–6 = wieder normal fliegen.
 * Die Rechtecke bleiben im Browser gespeichert (localStorage) und sind nur mit dem Mal-Besen zu sehen.
 * Nur für Sven im Lokalmodus (localhost, 127.0.0.1, Datei): auf dem Live-Server gibt es ihn nicht, Taste 7 tut dort nichts.
 */
import * as THREE from 'three';

export const MALBESEN_AN = ['localhost', '127.0.0.1', '::1', ''].includes(location.hostname);

const SPEICHER = 'much.malbesen.v1';
const TYPEN = {
  fenster: { name: 'Fenster', farbe: '#0a6cff' },
  tuer: { name: 'Tür', farbe: '#ff5a00' },
};
// so weit vor der Wand wird gezeichnet: die gemalten Hausfronten liegen 4–7 cm vor der LoD2-Wand, an der der Strahl
// trifft (nrw-level.js) – mit 3 cm lagen die Rechtecke dahinter und waren nicht zu sehen (Sven, 22.12.)
const ABSTAND = 0.12;
const RAND = 0.09;               // Breite des Rands in m, halb innen, halb außen (Sven: „malt nicht kräftig genug“)
const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000;
const arr = (v) => [r2(v.x), r2(v.y), r2(v.z)];

/**
 * scene, camera: aus main.js; colliders: Trefferziele (Häuser haben name 'building' und userData { id, addr }),
 * groundAt(x, z): Geländehöhe; istAufBesen(): sitzt man noch auf dem Besen; toast(text): kurze Meldung.
 */
export function createMalbesen({ scene, camera, colliders, groundAt = () => 0, istAufBesen = () => true, toast = () => {} }) {
  if (!MALBESEN_AN) {          // Live-Server: nichts anlegen, alles tut nichts
    const nix = () => {};
    return { aktiv: false, an: nix, aus: nix, typ: nix, start: nix, ende: nix, zurueck: nix, speichern: nix, update: nix };
  }
  const ray = new THREE.Raycaster(), mitte = new THREE.Vector2(0, 0);
  const gruppe = new THREE.Group();
  gruppe.name = 'malbesen';
  gruppe.visible = false;
  let aktiv = false, typ = 'fenster', zug = null, liste = laden();
  const objekte = new Map();                      // Rechteck → gezeichnetes Objekt
  for (const r of liste) zeigen(r);
  const vorschau = new THREE.Group();
  gruppe.add(vorschau);

  const hud = document.createElement('div');
  hud.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:40;display:none;' +
    'background:rgba(15,18,24,0.84);color:#fff;font:600 14px/1.5 system-ui,sans-serif;padding:8px 14px;' +
    'border-radius:10px;pointer-events:none;text-align:center;white-space:nowrap';
  document.body.appendChild(hud);

  function laden() {
    try { const d = JSON.parse(localStorage.getItem(SPEICHER) || '[]'); return Array.isArray(d) ? d : []; } catch { return []; }
  }
  function sichern() {
    try { localStorage.setItem(SPEICHER, JSON.stringify(liste)); } catch { /* voll oder gesperrt: dann nur im Spiel */ }
  }

  /**
   * Rechteck aus vier Ecken (unten links, unten rechts, oben rechts, oben links) knapp vor der Wand: kräftige,
   * halb durchsichtige Fläche und ein dicker, voller Rand. uv = [u, v] (rechts, oben) für die Vorschau, wo das
   * Rechteck am Anfang noch keine Breite hat; sonst aus den Ecken.
   */
  function rechteckObjekt(ecken, n, farbe, uv) {
    const off = new THREE.Vector3(n[0], n[1], n[2]).multiplyScalar(ABSTAND);
    const p = ecken.map(e => new THREE.Vector3(e[0], e[1], e[2]).add(off));
    const uu = uv ? new THREE.Vector3(...uv[0]) : p[1].clone().sub(p[0]).normalize();
    const vv = uv ? new THREE.Vector3(...uv[1]) : p[3].clone().sub(p[0]).normalize();
    const viereck = (arr, a, b, c, d) => { for (const q of [a, b, c, a, c, d]) arr.push(q.x, q.y, q.z); };
    const innen = [], rand = [], h = RAND / 2;
    viereck(innen, p[0], p[1], p[2], p[3]);
    const streifen = (a, b, entlang, quer) => {          // Randstreifen von a nach b, an den Enden um h verlängert
      const a0 = a.clone().addScaledVector(entlang, -h), b0 = b.clone().addScaledVector(entlang, h);
      viereck(rand, a0.clone().addScaledVector(quer, -h), b0.clone().addScaledVector(quer, -h),
        b0.clone().addScaledVector(quer, h), a0.clone().addScaledVector(quer, h));
    };
    streifen(p[0], p[1], uu, vv); streifen(p[3], p[2], uu, vv); streifen(p[0], p[3], vv, uu); streifen(p[1], p[2], vv, uu);
    const netz = (pos, mat) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      return new THREE.Mesh(g, mat);
    };
    const o = new THREE.Group();
    o.add(netz(innen, new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    o.add(netz(rand, new THREE.MeshBasicMaterial({ color: farbe, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
    return o;
  }
  function wegraeumen(o) {
    o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
    o.parent?.remove(o);
  }
  function zeigen(r) {
    const o = rechteckObjekt(r.ecken, r.normale, TYPEN[r.typ]?.farbe || '#ffffff');
    objekte.set(r, o);
    gruppe.add(o);
  }

  function hudText() {
    const t = (k, taste) => {
      const an = typ === k, f = TYPEN[k].farbe;
      return `<span style="color:${an ? f : '#9aa3ad'};${an ? 'text-decoration:underline' : ''}">[${taste}] ${TYPEN[k].name}</span>`;
    };
    hud.innerHTML = `🖌️ <b>Mal-Besen</b> &nbsp; ${t('fenster', 8)} &nbsp; ${t('tuer', 9)} &nbsp;·&nbsp; linke Maus ziehen = Rechteck` +
      ` &nbsp;·&nbsp; ⌫ zurück &nbsp;·&nbsp; [7] speichern (${liste.length}) &nbsp;·&nbsp; 0–6 normal`;
  }

  function an() {
    if (gruppe.parent !== scene) scene.add(gruppe);
    aktiv = true; gruppe.visible = true; hud.style.display = 'block'; hudText();
    toast('🖌️ Mal-Besen: Haus anfliegen, mit der linken Maus ein Rechteck ziehen');
  }
  function aus() {
    if (zug) abbrechen();
    aktiv = false; gruppe.visible = false; hud.style.display = 'none';
  }
  function setTyp(k) { if (TYPEN[k]) { typ = k; hudText(); } }

  /** Start: Strahl aus der Bildmitte, muss ein Haus treffen. Die Wandebene bleibt beim Ziehen fest. */
  function start() {
    if (!aktiv) return;
    camera.updateMatrixWorld();          // nach der 3.-Person-Ansicht steht sonst noch die verschobene Kamera drin
    ray.setFromCamera(mitte, camera);
    // erstes Haus auf dem Strahl (Bäume, Schilder usw. davor stören nicht); unter dem Gelände zählt nicht
    const hit = ray.intersectObjects(colliders, true).find(h => h.object.name === 'building' && h.face);
    if (!hit || hit.point.y < groundAt(hit.point.x, hit.point.z) - 0.05) { toast('Kein Haus getroffen – Fadenkreuz auf die Wand'); return; }
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
    const zurKamera = camera.getWorldPosition(new THREE.Vector3()).sub(hit.point);
    if (n.dot(zurKamera) < 0) n.negate();
    // u = waagrecht an der Wand nach rechts (von außen gesehen), v = an der Wand nach oben
    const u = new THREE.Vector3(0, 1, 0).cross(n);
    if (u.lengthSq() < 0.01) u.set(1, 0, 0).applyQuaternion(camera.quaternion).projectOnPlane(n);   // Flachdach
    u.normalize();
    const v = n.clone().cross(u).normalize();
    const d = hit.object.userData || {};
    zug = { p0: hit.point.clone(), n, u, v, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, hit.point),
      haus: d.id || '', adresse: d.addr || [d.street, d.nr].filter(Boolean).join(' '), a: [0, 0], b: [0, 0] };
  }

  function eckenVon(z) {
    const [u0, u1] = z.a, [v0, v1] = z.b, P = (s, t) => z.p0.clone().addScaledVector(z.u, s).addScaledVector(z.v, t);
    return [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];   // unten links, unten rechts, oben rechts, oben links
  }

  function abbrechen() {
    zug = null;
    for (const c of [...vorschau.children]) wegraeumen(c);
  }

  /** Loslassen: Rechteck übernehmen (zu kleine, z. B. ein bloßer Klick, fallen weg). */
  function ende() {
    if (!zug) return;
    const z = zug, breite = z.a[1] - z.a[0], hoehe = z.b[1] - z.b[0];
    abbrechen();
    if (breite < 0.15 || hoehe < 0.15) return;
    const e = eckenVon(z), mx = (e[0].x + e[1].x) / 2, mz = (e[0].z + e[1].z) / 2, boden = groundAt(mx, mz);
    const r = {
      nr: (liste.reduce((m, x) => Math.max(m, x.nr || 0), 0)) + 1, typ, haus: z.haus, adresse: z.adresse,
      ecken: e.map(arr), normale: [r3(z.n.x), r3(z.n.y), r3(z.n.z)], breite: r2(breite), hoehe: r2(hoehe),
      boden: r2(boden), unterkante: r2(Math.min(e[0].y, e[1].y) - boden), zeit: new Date().toISOString(),
    };
    liste.push(r); sichern(); zeigen(r); hudText();
    toast(`${TYPEN[typ].name} ${r.nr}: ${r.breite} × ${r.hoehe} m${r.adresse ? ' · ' + r.adresse : ''}`);
  }

  function zurueck() {
    const r = liste.pop();
    if (!r) { toast('Noch nichts gemalt'); return; }
    const o = objekte.get(r);
    if (o) { wegraeumen(o); objekte.delete(r); }
    sichern(); hudText();
    toast(`${TYPEN[r.typ]?.name || 'Rechteck'} ${r.nr} entfernt`);
  }

  /** Liste als Datei herunterladen (und, wenn der Browser es erlaubt, in die Zwischenablage). */
  function speichern() {
    if (!liste.length) { toast('Noch nichts gemalt'); return; }
    const jetzt = new Date(), z = (x) => String(x).padStart(2, '0');
    const name = `malbesen-${jetzt.getFullYear()}-${z(jetzt.getMonth() + 1)}-${z(jetzt.getDate())}-${z(jetzt.getHours())}${z(jetzt.getMinutes())}.json`;
    const text = JSON.stringify({ spiel: 'Much', stand: jetzt.toISOString(), anzahl: liste.length, rechtecke: liste }, null, 1);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    navigator.clipboard?.writeText(text).catch(() => {});
    toast(`💾 ${liste.length} Rechtecke gespeichert: ${name}`);
  }

  /** Je Bild: beim Ziehen die Vorschau nachführen; vom Besen abgestiegen = Mal-Besen aus. */
  const _p = new THREE.Vector3();
  function update() {
    if (aktiv && !istAufBesen()) { aus(); return; }
    if (!zug) return;
    camera.updateMatrixWorld();
    ray.setFromCamera(mitte, camera);
    if (!ray.ray.intersectPlane(zug.plane, _p)) return;
    const d = _p.sub(zug.p0), s = d.dot(zug.u), t = d.dot(zug.v);
    zug.a = [Math.min(0, s), Math.max(0, s)];
    zug.b = [Math.min(0, t), Math.max(0, t)];
    for (const c of [...vorschau.children]) wegraeumen(c);
    vorschau.add(rechteckObjekt(eckenVon(zug).map(e => [e.x, e.y, e.z]), [zug.n.x, zug.n.y, zug.n.z], TYPEN[typ].farbe,
      [[zug.u.x, zug.u.y, zug.u.z], [zug.v.x, zug.v.y, zug.v.z]]));
  }

  return {
    get aktiv() { return aktiv; },
    an, aus, typ: setTyp, start, ende, zurueck, speichern, update,
  };
}
