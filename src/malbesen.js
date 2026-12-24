/**
 * Mal-Besen (Sven, 22.12.2026; X und Text seit 24.12.2026): ein Besen ohne Waffen, mit dem Sven im Spiel zeigt, was wo
 * geändert werden soll:
 *   rotes X      = das ist hier falsch, das gehört hier nicht hin
 *   grünes X     = das muss hier hin
 *   Text         = gelber Zettel genau an der angeklickten Stelle (auf eine Marke geklickt: direkt darüber)
 *   Fenster, Tür = Rechteck in echter Größe, auf die Wand gezogen
 * Je Eintrag merkt sich das Spiel das Haus (LoD2-Kennung, Adresse), die vier Ecken in Spielkoordinaten, die Höhe über
 * dem Gelände und von wo aus Sven hingeschaut hat. Mit Taste 7 (ein zweites Mal) wird alles als Datei heruntergeladen
 * (landet im Download-Ordner, C:\Users\adm\Downloads).
 *
 * Bedienung im Erkundungsflug: 7 = Mal-Besen an, nochmal 7 = als Datei speichern, R = rotes X, G = grünes X, T = Text,
 * 8 = Fenster, 9 = Tür. Linke Maustaste: X setzen (halten und ziehen = größer), Textfeld öffnen (Enter = fertig) oder
 * Rechteck ziehen. Rücktaste = die Marke im Fadenkreuz weg, sonst die letzte. 0–6 = wieder normal fliegen.
 * X und Text gehen auf Hauswände, Dächer, Stützmauern und auf den Boden (dort als Schild auf einem Pfahl).
 * Alles bleibt im Browser gespeichert (localStorage) und ist nur mit dem Mal-Besen zu sehen.
 * Nur für Sven im Lokalmodus (localhost, 127.0.0.1, Datei): auf dem Live-Server gibt es ihn nicht, Taste 7 tut dort nichts.
 */
import * as THREE from 'three';

export const MALBESEN_AN = ['localhost', '127.0.0.1', '::1', ''].includes(location.hostname);

const SPEICHER = 'much.malbesen.v1';
// taste, name: Anzeige unten im Bild; x: wird als X gezeichnet
const TYPEN = {
  falsch: { taste: 'R', name: 'falsch hier', farbe: '#ee1420', x: true },
  hierhin: { taste: 'G', name: 'muss hier hin', farbe: '#00a53c', x: true },
  text: { taste: 'T', name: 'Text', farbe: '#ffe94a' },
  fenster: { taste: '8', name: 'Fenster', farbe: '#0a6cff' },
  tuer: { taste: '9', name: 'Tür', farbe: '#ff5a00' },
};
// so weit vor der Wand wird gezeichnet: die gemalten Hausfronten liegen 4–7 cm vor der LoD2-Wand, an der der Strahl
// trifft (nrw-level.js) – mit 3 cm lagen die Rechtecke dahinter und waren nicht zu sehen (Sven, 22.12.)
const ABSTAND = 0.12;
const RAND = 0.09;               // Breite des Rands in m, halb innen, halb außen (Sven: „malt nicht kräftig genug“)
const WEIT = 200;                // weiter weg wird kein X und kein Text gesetzt (m)
const SCHRIFT = 64, ZEILE = 80, PAD = 26, ZEILENBREITE = 760, MPX = 0.36 / SCHRIFT;   // Zettel in Pixeln; Schrift 36 cm groß
const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000;
const arr = (v) => [r2(v.x), r2(v.y), r2(v.z)];
const mindestens = ([s, t]) => (t - s < 0.3 ? [(s + t) / 2 - 0.15, (s + t) / 2 + 0.15] : [s, t]);

// ---------- Zeichnen. l = Lage einer Marke: Mitte m, Achsen u (rechts), v (oben), n (zum Betrachter), Breite b, Höhe h ----------
/** Lage aus den gespeicherten Ecken (unten links, unten rechts, oben rechts, oben links). */
function lage(r) {
  const [p0, p1, p2, p3] = r.ecken.map(e => new THREE.Vector3(e[0], e[1], e[2]));
  const u = p1.clone().sub(p0), v = p3.clone().sub(p0), b = u.length(), h = v.length();
  const m = p0.clone().add(p2).multiplyScalar(0.5), n = new THREE.Vector3(r.normale[0], r.normale[1], r.normale[2]);
  return { m, u: u.normalize(), v: v.normalize(), n, b, h };
}
/** Punkt in der Ebene der Marke: s nach rechts, t nach oben, d nach vorn (m ab der Mitte). */
function punktIn(l, s, t, d) {
  return l.m.clone().addScaledVector(l.u, s).addScaledVector(l.v, t).addScaledVector(l.n, d);
}
function viereck(pos, a, b, c, d) { for (const q of [a, b, c, a, c, d]) pos.push(q.x, q.y, q.z); }
function netz(pos, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.Mesh(g, mat);
}

/** Fenster, Tür: kräftige, halb durchsichtige Fläche und ein dicker, voller Rand. */
function rechteckObjekt(l, farbe) {
  const h = RAND / 2, x = l.b / 2, y = l.h / 2, innen = [], rand = [];
  const feld = (pos, s0, s1, t0, t1) => viereck(pos, punktIn(l, s0, t0, ABSTAND), punktIn(l, s1, t0, ABSTAND),
    punktIn(l, s1, t1, ABSTAND), punktIn(l, s0, t1, ABSTAND));
  feld(innen, -x, x, -y, y);
  for (const t of [-y, y]) feld(rand, -x - h, x + h, t - h, t + h);
  for (const s of [-x, x]) feld(rand, s - h, s + h, -y - h, y + h);
  const o = new THREE.Group();
  o.add(netz(innen, new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  o.add(netz(rand, new THREE.MeshBasicMaterial({ color: farbe, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
  return o;
}

/** X so groß wie das Feld: zwei dicke Balken über die Ecken, weiß umrandet, von vorn und hinten farbig. */
function xObjekt(l, farbe) {
  const L = Math.hypot(l.b, l.h) / 2, ex = l.b / 2 / L, ey = l.h / 2 / L;        // halbe Länge und Richtung der Balken
  const dick = THREE.MathUtils.clamp(Math.min(l.b, l.h) * 0.1, 0.07, 0.25);      // halbe Dicke
  const balken = (plus, abstaende, ton, vor) => {
    const pos = [], w = L + plus, q = dick + plus;
    for (const d of abstaende) for (const k of [1, -1]) {
      const E = (a, c) => punktIn(l, ex * a - k * ey * c, k * ey * a + ex * c, d);
      viereck(pos, E(-w, -q), E(w, -q), E(w, q), E(-w, q));
    }
    return netz(pos, new THREE.MeshBasicMaterial({ color: ton, side: THREE.DoubleSide, toneMapped: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -vor, polygonOffsetUnits: -vor }));
  };
  const o = new THREE.Group();
  o.add(balken(0.05, [ABSTAND], '#ffffff', 2), balken(0, [ABSTAND - 0.02, ABSTAND + 0.02], farbe, 4));
  return o;
}

/** Gelber Zettel mit schwarzer Schrift als Bild; lange Texte werden umgebrochen. */
function zettel(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), schrift = `700 ${SCHRIFT}px system-ui, sans-serif`;
  g.font = schrift;
  const breit = (t) => g.measureText(t).width, zeilen = [];
  let z = '';
  for (let wort of text.split(' ')) {
    while (wort.length > 1 && breit(wort) > ZEILENBREITE) {        // überlanges Wort hart trennen
      let k = wort.length - 1;
      while (k > 1 && breit(wort.slice(0, k)) > ZEILENBREITE) k--;
      if (z) { zeilen.push(z); z = ''; }
      zeilen.push(wort.slice(0, k));
      wort = wort.slice(k);
    }
    const probe = z ? `${z} ${wort}` : wort;
    if (z && breit(probe) > ZEILENBREITE) { zeilen.push(z); z = wort; } else z = probe;
  }
  if (z) zeilen.push(z);
  c.width = Math.ceil(Math.max(60, ...zeilen.map(breit))) + 2 * PAD;
  c.height = zeilen.length * ZEILE + 2 * PAD;                      // die Größe zu setzen löscht Bild und Schrift
  g.fillStyle = TYPEN.text.farbe;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#111111'; g.lineWidth = 12;
  g.strokeRect(6, 6, c.width - 12, c.height - 12);
  g.font = schrift; g.textBaseline = 'middle'; g.fillStyle = '#111111';
  zeilen.forEach((t, i) => g.fillText(t, PAD, PAD + ZEILE * (i + 0.5) + 4));
  return c;
}
/** Der Zettel an der Wand, von vorn und von hinten lesbar. */
function textObjekt(l, text) {
  const bild = new THREE.CanvasTexture(zettel(text));
  bild.colorSpace = THREE.SRGBColorSpace;
  bild.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: bild, toneMapped: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const o = new THREE.Group();
  for (const k of [1, -1]) {                                       // -1: Rückseite, rechts und links vertauscht
    const E = (s, t) => punktIn(l, k * s * l.b / 2, t * l.h / 2, ABSTAND + 0.06 + (k < 0 ? -0.01 : 0)), pos = [];
    viereck(pos, E(-1, -1), E(1, -1), E(1, 1), E(-1, 1));
    const m = netz(pos, mat);
    m.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    o.add(m);
  }
  return o;
}
/** Pfahl vom Boden (Höhe fuss) bis zur Mitte des Schilds. */
function pfahl(l, fuss) {
  const hoch = Math.max(0.1, l.m.y - fuss);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, hoch, 8),
    new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false }));
  o.position.set(l.m.x, fuss + hoch / 2, l.m.z);
  return o;
}
function markeObjekt(r) {
  const t = TYPEN[r.typ], l = lage(r);
  const o = r.typ === 'text' ? textObjekt(l, String(r.text || '?')) : t?.x ? xObjekt(l, t.farbe) : rechteckObjekt(l, t?.farbe || '#ffffff');
  if (Number.isFinite(r.fuss)) o.add(pfahl(l, r.fuss));
  return o;
}
function wegraeumen(o) {
  o.traverse(c => { c.geometry?.dispose(); if (c.material) { c.material.map?.dispose(); c.material.dispose(); } });
  o.parent?.remove(o);
}

/**
 * scene, camera: aus main.js; colliders: Trefferziele (Häuser haben name 'building' und userData { id, addr }, das
 * Gelände name 'terrain' und keine Fläche, Stützmauern sind normale Netze), groundAt(x, z): Geländehöhe;
 * istAufBesen(): sitzt man noch auf dem Besen; toast(text): kurze Meldung; beimSchreiben(): das Textfeld geht auf
 * (main.js lässt die Tasten los, damit der Besen stehen bleibt).
 */
export function createMalbesen({ scene, camera, colliders, groundAt = () => 0, istAufBesen = () => true, toast = () => {}, beimSchreiben = () => {} }) {
  if (!MALBESEN_AN) {          // Live-Server: nichts anlegen, alles tut nichts
    const nix = () => {};
    return { aktiv: false, tippt: false, an: nix, aus: nix, typ: nix, start: nix, ende: nix, zurueck: nix, speichern: nix, update: nix };
  }
  const ray = new THREE.Raycaster(), mitte = new THREE.Vector2(0, 0), _p = new THREE.Vector3(), _e = new THREE.Plane();
  const gruppe = new THREE.Group(), vorschau = new THREE.Group();
  gruppe.name = 'malbesen';
  gruppe.visible = false;
  gruppe.add(vorschau);
  let aktiv = false, typ = 'falsch', zug = null, schreibt = null;
  const liste = laden(), objekte = new Map();     // objekte: Eintrag → gezeichnetes Objekt

  const hud = document.createElement('div');
  hud.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:40;display:none;' +
    'background:rgba(15,18,24,0.84);color:#fff;font:600 14px/1.9 system-ui,sans-serif;padding:8px 14px;' +
    'border-radius:10px;pointer-events:none;text-align:center;white-space:nowrap';
  document.body.appendChild(hud);

  const eingabe = document.createElement('input');
  eingabe.type = 'text';
  eingabe.maxLength = 220;
  eingabe.autocomplete = 'off';
  eingabe.spellcheck = false;
  eingabe.placeholder = 'Text schreiben, dann Enter';
  eingabe.style.cssText = 'position:fixed;left:50%;top:57%;transform:translateX(-50%);z-index:41;display:none;box-sizing:border-box;' +
    'width:min(640px,90vw);background:#ffe94a;color:#111;border:3px solid #111;border-radius:8px;padding:10px 14px;' +
    'font:700 20px/1.3 system-ui,sans-serif;outline:none';
  document.body.appendChild(eingabe);
  eingabe.addEventListener('keydown', e => {
    e.stopPropagation();                          // das Spiel bekommt die Buchstaben nicht
    if (e.key === 'Enter') { e.preventDefault(); textZu(true); }
    else if (e.key === 'Escape') { e.preventDefault(); textZu(false); }
  });
  eingabe.addEventListener('keyup', e => e.stopPropagation());
  // Fenster gewechselt oder Esc (Maus frei, Pause): was schon geschrieben ist, geht nicht verloren
  eingabe.addEventListener('blur', () => textZu(true));
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) textZu(true); });

  function laden() {
    try { const d = JSON.parse(localStorage.getItem(SPEICHER) || '[]'); return Array.isArray(d) ? d : []; } catch { return []; }
  }
  function sichern() {
    try { localStorage.setItem(SPEICHER, JSON.stringify(liste)); } catch { /* voll oder gesperrt: dann nur im Spiel */ }
  }
  function zeigen(r) {
    const o = markeObjekt(r);
    objekte.set(r, o);
    gruppe.add(o);
  }

  function hudText() {
    const knopf = ([k, t]) => {
      const an = typ === k, hell = k === 'text';
      const kreuz = t.x ? `<b style="color:${an ? '#fff' : t.farbe}">✖</b> ` : '';
      return `<span style="margin:0 2px;padding:3px 9px;border-radius:7px;${an ? `background:${t.farbe};color:${hell ? '#111' : '#fff'}` : 'color:#c3cad2'}">[${t.taste}] ${kreuz}${t.name}</span>`;
    };
    const wie = typ === 'text' ? 'auf die Stelle klicken, schreiben, Enter'
      : TYPEN[typ].x ? 'linke Maus = X setzen, halten und ziehen = größer' : 'linke Maus halten und ziehen = Rechteck';
    hud.innerHTML = `🖌️ <b>Mal-Besen</b> ${Object.entries(TYPEN).map(knopf).join('')}<br>${wie}` +
      ` &nbsp;·&nbsp; ⌫ weg &nbsp;·&nbsp; [7] speichern (${liste.length}) &nbsp;·&nbsp; 0–6 normal`;
  }

  function an() {
    if (gruppe.parent !== scene) scene.add(gruppe);
    aktiv = true; gruppe.visible = true; hud.style.display = 'block'; hudText();
    toast('🖌️ Mal-Besen: R = rotes X, G = grünes X, T = Text – dann auf die Wand klicken');
  }
  function aus() {
    textZu(true);
    if (zug) abbrechen();
    aktiv = false; gruppe.visible = false; hud.style.display = 'none';
  }
  function setTyp(k) { if (TYPEN[k]) { if (zug) abbrechen(); typ = k; hudText(); } }

  /**
   * Was das Fadenkreuz trifft. nurHaus (Fenster, Tür): das erste Haus auf dem Strahl (Bäume, Schilder usw. davor stören
   * nicht; unter dem Gelände zählt nicht). Sonst das Vorderste aus Haus, Stützmauer und Boden.
   */
  function anpeilen(nurHaus) {
    camera.updateMatrixWorld();          // nach der 3.-Person-Ansicht steht sonst noch die verschobene Kamera drin
    ray.setFromCamera(mitte, camera);
    const alle = ray.intersectObjects(colliders, true);
    if (nurHaus) {
      const h = alle.find(t => t.object.name === 'building' && t.face);
      return h && h.point.y >= groundAt(h.point.x, h.point.z) - 0.05 ? h : null;
    }
    const h = alle.find(t => t.face || t.object.name === 'terrain');
    return h && h.distance <= WEIT ? h : null;
  }

  /** Die Marke im Fadenkreuz (die vorderste, nicht hinter Haus oder Boden) oder null. */
  function imVisier() {
    const davor = anpeilen(false);       // stellt auch den Strahl ein
    let weit = davor ? davor.distance + 0.6 : WEIT, gefunden = null;
    for (const r of liste) {
      if (!objekte.has(r)) continue;
      const l = lage(r);
      if (!ray.ray.intersectPlane(_e.setFromNormalAndCoplanarPoint(l.n, l.m), _p)) continue;
      const w = _p.distanceTo(ray.ray.origin);
      _p.sub(l.m);
      if (w > weit + 0.02 || Math.abs(_p.dot(l.u)) > l.b / 2 + 0.08 || Math.abs(_p.dot(l.v)) > l.h / 2 + 0.08) continue;
      weit = Math.min(weit, w); gefunden = r;
    }
    return gefunden;
  }

  /** Linke Maustaste gedrückt: Stelle im Fadenkreuz festhalten. Die Wandebene bleibt beim Ziehen fest. */
  function start() {
    if (!aktiv) return;
    if (schreibt) {                      // beim Schreiben heißt ein Klick: fertig (Doppelklick auf leeres Feld: weiter schreiben)
      if (eingabe.value.trim()) textZu(true); else eingabe.focus();
      return;
    }
    const nurHaus = typ === 'fenster' || typ === 'tuer';
    const marke = typ === 'text' ? imVisier() : null, hit = marke ? null : anpeilen(nurHaus);
    if (!hit && !marke) {
      toast(nurHaus ? 'Kein Haus getroffen – Fadenkreuz auf die Wand' : 'Nichts getroffen – näher ran, Fadenkreuz auf Wand oder Boden');
      return;
    }
    const auge = camera.getWorldPosition(new THREE.Vector3()), dir = camera.getWorldDirection(new THREE.Vector3());
    const z = { typ, a: [0, 0], b: [0, 0], seit: performance.now(), blick: { von: arr(auge), richtung: [r3(dir.x), r3(dir.y), r3(dir.z)] } };
    if (marke) {                         // Text zu einer vorhandenen Marke
      zug = Object.assign(z, { marke, wo: marke.wo || 'haus', haus: marke.haus || '', adresse: marke.adresse || '' });
      return;
    }
    const istHaus = hit.object.name === 'building', d = hit.object.userData || {}, zurKamera = auge.clone().sub(hit.point);
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize() : new THREE.Vector3(0, 1, 0);
    if (n.dot(zurKamera) < 0) n.negate();
    const steht = !nurHaus && n.y > 0.9;
    if (steht) {                         // Boden, Mauerkrone, Flachdach: aufrechtes Schild, zum Betrachter gedreht
      n.copy(zurKamera).setY(0);
      if (n.lengthSq() < 0.05) n.set(0, -1, 0).applyQuaternion(camera.quaternion).setY(0);   // Blick fast senkrecht nach unten
      n.normalize();
    }
    // u = waagrecht an der Wand nach rechts (von außen gesehen), v = an der Wand nach oben
    const u = new THREE.Vector3(0, 1, 0).cross(n);
    if (u.lengthSq() < 0.01) u.set(1, 0, 0).applyQuaternion(camera.quaternion).projectOnPlane(n);   // Flachdach
    u.normalize();
    const v = n.clone().cross(u).normalize();
    zug = Object.assign(z, { p0: hit.point.clone(), n, u, v, steht, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, hit.point),
      wo: istHaus ? (steht ? 'dach' : 'haus') : hit.face ? 'mauer' : 'boden',
      haus: istHaus ? d.id || '' : '', adresse: istHaus ? d.addr || [d.street, d.nr].filter(Boolean).join(' ') : '' });
  }

  /** Lage der gerade gezogenen Marke. X: beim bloßen Klick 1 × 1 m um den Punkt (am Boden darüber), sonst wie gezogen. */
  function lageVon(z) {
    let { a, b } = z;
    if (TYPEN[z.typ].x) {
      if (performance.now() - z.seit < 250 || (a[1] - a[0] < 0.35 && b[1] - b[0] < 0.35)) {
        const h = z.steht ? 1.1 : 0;
        a = [-0.5, 0.5]; b = [h - 0.5, h + 0.5];
      } else { a = mindestens(a); b = mindestens(b); }
    }
    return { m: z.p0.clone().addScaledVector(z.u, (a[0] + a[1]) / 2).addScaledVector(z.v, (b[0] + b[1]) / 2),
      u: z.u, v: z.v, n: z.n, b: a[1] - a[0], h: b[1] - b[0] };
  }

  function abbrechen() {
    zug = null;
    for (const c of [...vorschau.children]) wegraeumen(c);
  }

  /** Eintrag anlegen: in die Liste, in den Browser-Speicher und an die Wand. */
  function eintragen(z, l, mehr = {}) {
    const E = (s, t) => punktIn(l, s * l.b / 2, t * l.h / 2, 0);
    const ecken = [E(-1, -1), E(1, -1), E(1, 1), E(-1, 1)];          // unten links, unten rechts, oben rechts, oben links
    const boden = groundAt(l.m.x, l.m.z);
    const r = {
      nr: liste.reduce((m, x) => Math.max(m, x.nr || 0), 0) + 1, typ: z.typ, ...mehr, wo: z.wo, haus: z.haus, adresse: z.adresse,
      ecken: ecken.map(arr), normale: [r3(l.n.x), r3(l.n.y), r3(l.n.z)], breite: r2(l.b), hoehe: r2(l.h),
      boden: r2(boden), unterkante: r2(Math.min(ecken[0].y, ecken[1].y) - boden), blick: z.blick, zeit: new Date().toISOString(),
    };
    if (z.p0) r.punkt = arr(z.p0);
    if (z.steht) r.fuss = r2(z.p0.y);
    liste.push(r); sichern(); zeigen(r); hudText();
    return r;
  }

  /** Loslassen: X oder Rechteck übernehmen (Fenster/Tür: ein bloßer Klick zählt nicht), beim Text das Schreibfeld öffnen. */
  function ende() {
    if (!zug) return;
    const z = zug, l = z.typ === 'text' ? null : lageVon(z);
    abbrechen();
    if (!l) { textAuf(z); return; }
    if (l.b < 0.15 || l.h < 0.15) return;
    const r = eintragen(z, l), t = TYPEN[z.typ], ort = r.adresse ? ' · ' + r.adresse : '';
    toast(t.x ? `✖ ${r.nr}: ${t.name}${ort}` : `${t.name} ${r.nr}: ${r.breite} × ${r.hoehe} m${ort}`);
  }

  function textAuf(z) {
    if (!document.pointerLockElement) return;                          // inzwischen Pause
    schreibt = z;
    beimSchreiben();
    eingabe.value = '';
    eingabe.style.display = 'block';
    eingabe.focus();
  }
  function textZu(nehmen) {
    if (!schreibt) return;
    const z = schreibt, text = eingabe.value.replace(/\s+/g, ' ').trim();
    schreibt = null;                                                   // zuerst: blur() ruft noch einmal hier herein
    eingabe.blur();
    eingabe.style.display = 'none';
    if (!nehmen || !text) return;
    const c = zettel(text), b = c.width * MPX, h = c.height * MPX;
    const l = z.marke ? lage(z.marke) : { m: z.p0.clone(), u: z.u, v: z.v, n: z.n };
    if (z.marke) l.m.addScaledVector(l.v, (l.h + h) / 2 + 0.08);       // auf eine Marke geklickt: direkt darüber
    else if (z.steht) l.m.y += 0.8 + h / 2;
    l.b = b; l.h = h;
    const r = eintragen(z, l, z.marke ? { text, zu: z.marke.nr } : { text });
    toast(`Text ${r.nr} steht${r.adresse ? ' · ' + r.adresse : ''}`);
  }

  /** Rücktaste: die Marke im Fadenkreuz weg, sonst die zuletzt gesetzte. */
  function zurueck() {
    const r = imVisier() || liste[liste.length - 1];
    if (!r) { toast('Noch nichts gemalt'); return; }
    liste.splice(liste.indexOf(r), 1);
    const o = objekte.get(r);
    if (o) { wegraeumen(o); objekte.delete(r); }
    sichern(); hudText();
    toast(`${TYPEN[r.typ]?.name || 'Marke'} ${r.nr} entfernt`);
  }

  /** Alles als Datei herunterladen (und, wenn der Browser es erlaubt, in die Zwischenablage). */
  function speichern() {
    if (!liste.length) { toast('Noch nichts gemalt'); return; }
    const jetzt = new Date(), z = (x) => String(x).padStart(2, '0');
    const name = `malbesen-${jetzt.getFullYear()}-${z(jetzt.getMonth() + 1)}-${z(jetzt.getDate())}-${z(jetzt.getHours())}${z(jetzt.getMinutes())}.json`;
    const istMarke = (r) => r.typ === 'text' || Boolean(TYPEN[r.typ]?.x);
    const bedeutung = {
      falsch: 'rotes X: das ist hier falsch, das gehört hier nicht hin',
      hierhin: 'grünes X: das muss hier hin',
      text: 'von Sven an diese Stelle geschrieben; zu = Nummer der Marke, zu der der Text gehört',
      fenster_tuer: 'Rechteck in echter Größe',
      masse: 'Meter, x Osten, y Höhe, z Süden; punkt = angeklickte Stelle, ecken = unten links, unten rechts, oben rechts, oben links, blick = von wo aus und in welche Richtung geschaut wurde',
    };
    const text = JSON.stringify({ spiel: 'Much', stand: jetzt.toISOString(), anzahl: liste.length, bedeutung,
      marken: liste.filter(istMarke), rechtecke: liste.filter(r => !istMarke(r)) }, null, 1);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    navigator.clipboard?.writeText(text).catch(() => {});
    toast(`💾 ${liste.length} Markierungen gespeichert: ${name}`);
  }

  /** Je Bild: beim Ziehen die Vorschau nachführen; vom Besen abgestiegen = Mal-Besen aus. */
  function update() {
    if (aktiv && !istAufBesen()) { aus(); return; }
    if (!zug || zug.typ === 'text') return;
    camera.updateMatrixWorld();
    ray.setFromCamera(mitte, camera);
    if (!ray.ray.intersectPlane(zug.plane, _p)) return;
    _p.sub(zug.p0);
    const s = THREE.MathUtils.clamp(_p.dot(zug.u), -40, 40), t = THREE.MathUtils.clamp(_p.dot(zug.v), -40, 40);
    zug.a = [Math.min(0, s), Math.max(0, s)];
    zug.b = [Math.min(0, t), Math.max(0, t)];
    for (const c of [...vorschau.children]) wegraeumen(c);
    const l = lageVon(zug), f = TYPEN[zug.typ];
    vorschau.add(f.x ? xObjekt(l, f.farbe) : rechteckObjekt(l, f.farbe));
  }

  for (const r of liste) {
    try { zeigen(r); } catch { /* kaputter alter Eintrag: nicht zeigen, das Spiel startet trotzdem */ }
  }
  return {
    get aktiv() { return aktiv; },
    get tippt() { return !!schreibt; },
    an, aus, typ: setTyp, start, ende, zurueck, speichern, update,
  };
}
