// Sichtbare Geschosse: Leuchtspur, Armbrustbolzen, Pulsbolzen, Plasmakugel, Raygun-Ball, Laser.
//
// Getroffen wird weiter per Strahl aus der Bildmitte (hitscanShot in main.js). Das hier ist nur
// das, was man sieht: ein Geschoss fliegt von der sichtbaren Muendung zum Einschlagpunkt und
// macht dort seinen eigenen, farbigen Einschlag. Vorher bekam jeder Schuss denselben 2 cm duennen
// gelben Strich fuer 80 ms, und der begann in der Bildmitte statt an der Waffe (Sven, 04.12.2026:
// "die Geschosse sehen bei den Energiewaffen nicht so cool aus wie es sein sollte").
//
// Spuren und Strahlen sind Baender, die zur Kamera zeigen und deren Breite in Bildpunkten gerechnet
// wird: ein Laser ist an der Muendung kein dicker Schlauch und in 30 m kein unsichtbarer Faden.
// Alles additiv geblendet und aus festen Pools; es werden keine Lichter angelegt (jedes Licht
// kostet in jedem Material der Szene, und eine wechselnde Zahl laesst alle Shader neu bauen).
import * as THREE from 'three';

/**
 * Grundwerte je Geschossart. Farbe, Tempo und Groesse kann das Manifest je Waffe ueberschreiben.
 *
 * Groessen in Bildpunkten gelten fuer ein 720 Zeilen hohes Bild und wachsen mit dem Bildschirm mit.
 * Eine Kugel hat eine echte Groesse in Metern, wird aber nie kleiner als min und nie groesser als
 * max Bildpunkte: dicht vor dem Auge kein bildfuellender Ball, in 30 m kein unsichtbarer Punkt.
 *
 * speed m/s (0 = sofort da) - kopf [m, min px, max px] - spur Laenge in m - px Spurbreite
 * [vorn, hinten] - deckung Deckkraft der Spur - schweif Nachleuchtkugeln - halo Ring um die Kugel -
 * ein: Einschlag { m, px [min, max], ring m, funken, dauer s }
 */
export const ARTEN = {
  kugel:  { speed: 260, farbe: '#ffd58a', kopf: [0.06, 6, 14], spur: 4.0, px: [3.4, 0.9], deckung: 0.95,
            ein: { m: 0.35, px: [14, 60],   ring: 0,   funken: 8,  dauer: 0.28 } },
  bolzen: { speed: 85,  farbe: '#efe3c8', kopf: [0.08, 8, 16], spur: 1.5, px: [4, 1.2], deckung: 0.75,
            ein: { m: 0.2,  px: [10, 40],   ring: 0,   funken: 5,  dauer: 0.25 } },
  puls:   { speed: 130, farbe: '#ff3344', kopf: [0.3, 36, 70], spur: 6.0, px: [12, 3], deckung: 1,
            ein: { m: 0.7,  px: [44, 150],  ring: 0.9, funken: 12, dauer: 0.7 } },
  plasma: { speed: 70,  farbe: '#ff6a2a', kopf: [0.6, 56, 110], schweif: 6,
            ein: { m: 1.0,  px: [60, 190],  ring: 1.4, funken: 16, dauer: 0.9 } },
  raygun: { speed: 55,  farbe: '#5dff6a', kopf: [0.6, 56, 120], schweif: 8, halo: true,
            ein: { m: 1.1,  px: [64, 200],  ring: 2.0, funken: 18, dauer: 0.9 } },
  laser:  { speed: 0,   farbe: '#3ad8ff', px: [3.8, 24], dauer: 0.18,
            ein: { m: 0.8,  px: [48, 160],  ring: 1.0, funken: 12, dauer: 0.7 } },
};

/* ---------------------------------------------------------------------------------------------- */
/*  Texturen (einmal gemalt)                                                                      */
/* ---------------------------------------------------------------------------------------------- */

function leinwand(n = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return [c, c.getContext('2d')];
}
function textur(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Weiche Leuchtkugel. */
function kugelTextur() {
  const [c, g] = leinwand();
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.28, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return textur(c);
}

/** Ring fuer Druckwelle und Raygun-Halo. */
function ringTextur() {
  const [c, g] = leinwand();
  const grd = g.createRadialGradient(32, 32, 12, 32, 32, 31);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.95)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return textur(c);
}

/**
 * Querschnitt eines Bands: quer (u) hell in der Mitte, weich am Rand.
 * nachHinten: laengs (v) zum Ende hin ausblenden - fuer Spuren; der Laser bleibt gleich hell.
 */
function bandTextur(nachHinten) {
  const [c, g] = leinwand();
  const quer = g.createLinearGradient(0, 0, 64, 0);
  quer.addColorStop(0, 'rgba(255,255,255,0)');
  quer.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  quer.addColorStop(0.5, 'rgba(255,255,255,1)');
  quer.addColorStop(0.7, 'rgba(255,255,255,0.45)');
  quer.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = quer;
  g.fillRect(0, 0, 64, 64);
  if (nachHinten) {
    // Leinwand oben = v 1 = Spitze. Nach unten (zum Schwanz) laeuft die Spur aus.
    g.globalCompositeOperation = 'destination-in';
    const laengs = g.createLinearGradient(0, 0, 0, 64);
    laengs.addColorStop(0, 'rgba(0,0,0,1)');
    laengs.addColorStop(1, 'rgba(0,0,0,0.1)');
    g.fillStyle = laengs;
    g.fillRect(0, 0, 64, 64);
  }
  return textur(c);
}

function additiv(opts) {
  return {
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    fog: false, toneMapped: false, ...opts,
  };
}

/* ---------------------------------------------------------------------------------------------- */

/**
 * @param {THREE.Scene} scene
 * @param {THREE.PerspectiveCamera} camera  fuer die Breite der Baender in Bildpunkten
 */
export function createProjectiles(scene, camera) {
  const texKugel = kugelTextur();
  const texRing = ringTextur();
  const texSpur = bandTextur(true);
  const texStrahl = bandTextur(false);
  const WEISS = new THREE.Color('#ffffff');

  const camPos = new THREE.Vector3();
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
  const _s = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Color();

  /**
   * Meter pro Bildpunkt in 1 m Abstand, fuer ein 720 Zeilen hohes Bild. Haengt am Sichtfeld, also
   * auch am Zoom des Zielfernrohrs, aber nicht an der Aufloesung: alles waechst mit dem Bildschirm.
   */
  function meterProPx() {
    return (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / 720;
  }

  /** Durchmesser in m: echte Groesse `m`, aber zwischen minPx und maxPx Bildpunkten. */
  function masse(m, minPx, maxPx, punkt, mpp) {
    const d = punkt.distanceTo(camPos) * mpp;
    return THREE.MathUtils.clamp(m, minPx * d, maxPx * d);
  }

  function hinein(o, order) {
    o.visible = false;
    o.renderOrder = order;
    o.frustumCulled = false;
    o.raycast = () => {};
    scene.add(o);
    return o;
  }
  const sprite = (map, order = 6) => hinein(new THREE.Sprite(new THREE.SpriteMaterial(additiv({ map }))), order);

  /** Band aus vier Punkten, das zur Kamera zeigt. */
  function band(map) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
    geo.setIndex([0, 2, 1, 1, 2, 3]);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial(additiv({ map, side: THREE.DoubleSide })));
    return hinein(m, 6);
  }

  /** Band von a (Schwanz, Breite wa) nach b (Spitze, Breite wb), Breiten in Metern. */
  function bandSetzen(m, a, b, wa, wb) {
    _d.subVectors(b, a);
    if (_d.lengthSq() < 1e-10) _d.set(0, 0, -1e-4);
    _d.normalize();
    const p = m.geometry.attributes.position;
    for (const [punkt, w, i] of [[a, wa, 0], [b, wb, 2]]) {
      _s.subVectors(punkt, camPos).cross(_d);
      if (_s.lengthSq() < 1e-12) _s.set(0, 1, 0).cross(_d);   // Schuss genau in Blickrichtung
      _s.normalize().multiplyScalar(w / 2);
      p.setXYZ(i, punkt.x - _s.x, punkt.y - _s.y, punkt.z - _s.z);
      p.setXYZ(i + 1, punkt.x + _s.x, punkt.y + _s.y, punkt.z + _s.z);
    }
    p.needsUpdate = true;
  }

  /** Breite in Metern fuer `px` Bildpunkte an `punkt`, mit Ober- und Untergrenze. */
  function breite(px, punkt, mpp, max = 0.3) {
    return THREE.MathUtils.clamp(px * mpp * punkt.distanceTo(camPos), 0.0015, max);
  }

  /* ---------------- Geschosse im Flug ---------------------------------------------------------- */
  const FLUG = 32, SCHWEIF = 8;
  const flug = [];
  for (let i = 0; i < FLUG; i++) {
    flug.push({
      kopf: sprite(texKugel), kern: sprite(texKugel, 7), halo: sprite(texRing), spur: band(texSpur),
      schweif: Array.from({ length: SCHWEIF }, () => sprite(texKugel)),
      aktiv: false, a: null, start: new THREE.Vector3(), pos: new THREE.Vector3(), ziel: new THREE.Vector3(),
      dir: new THREE.Vector3(), weg: 0, gesamt: 0, t: 0, k: 1, speed: 0, treffer: false,
      farbe: new THREE.Color(), onHit: null,
    });
  }
  let flugIdx = 0;

  /* ---------------- Laserstrahlen -------------------------------------------------------------- */
  const STRAHL = 10;
  const strahlen = [];
  for (let i = 0; i < STRAHL; i++) {
    strahlen.push({ kern: band(texStrahl), hof: band(texStrahl), t: 0, dauer: 0.16, k: 1, px: [3, 14],
      von: new THREE.Vector3(), bis: new THREE.Vector3(), aktiv: false });
  }
  let strahlIdx = 0;

  /* ---------------- Einschlaege ---------------------------------------------------------------- */
  const EIN = 20, FUNKEN = 18;
  const einschlaege = [];
  for (let i = 0; i < EIN; i++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FUNKEN * 3), 3));
    // Funken in fester Bildgroesse (Punkte ohne Entfernungsabfall), sonst sind sie in 20 m nur Staub
    const funken = hinein(new THREE.Points(geo, new THREE.PointsMaterial(additiv({ size: 4, sizeAttenuation: false }))), 7);
    einschlaege.push({ blitz: sprite(texKugel, 7), welle: sprite(texRing, 7), funken, geo,
      v: Array.from({ length: FUNKEN }, () => new THREE.Vector3()), n: 0, t: 0, dauer: 0.3,
      blitzGr: 1, ringGr: 0, aktiv: false });
  }
  let einIdx = 0;

  /** Farbiger Einschlag. dir: Flugrichtung - der Blitz sitzt ein Stueck davor, nicht halb in der Wand. */
  function einschlag(pos, farbe, a, dir, k = 1) {
    const e = einschlaege[einIdx = (einIdx + 1) % EIN];
    const ein = a.ein;
    const mpp = meterProPx();
    e.aktiv = true;
    e.t = 0;
    e.dauer = ein.dauer;
    _t.copy(pos).addScaledVector(dir, -0.12);
    e.blitzGr = masse(ein.m * k, ein.px[0] * k, ein.px[1] * k, _t, mpp);
    // Die Druckwelle waechst auf das 1,6-fache des Blitzes, mindestens auf ihre Groesse in Metern
    e.ringGr = ein.ring > 0 ? Math.max(ein.ring * k, e.blitzGr * 1.6) : 0;
    e.funken.material.size = 4 * Math.max(0.75, innerHeight / 720);
    e.blitz.material.color.copy(farbe);
    e.welle.material.color.copy(farbe);
    e.funken.material.color.copy(farbe).lerp(WEISS, 0.35);
    e.blitz.position.copy(_t);
    e.welle.position.copy(_t);
    e.welle.material.rotation = Math.random() * Math.PI;
    e.blitz.visible = true;
    e.welle.visible = e.ringGr > 0;
    e.n = Math.min(FUNKEN, ein.funken);
    const p = e.geo.attributes.position.array;
    for (let i = 0; i < FUNKEN; i++) {
      if (i < e.n) {
        p[i * 3] = _t.x; p[i * 3 + 1] = _t.y; p[i * 3 + 2] = _t.z;
        // Funken spritzen zurueck Richtung Schuetze und zur Seite, nicht in die Wand hinein
        e.v[i].set(Math.random() * 2 - 1, Math.random() * 1.6 - 0.2, Math.random() * 2 - 1)
          .addScaledVector(dir, -0.9).normalize().multiplyScalar(2.5 + Math.random() * 5.5);
      } else {
        p[i * 3] = 0; p[i * 3 + 1] = -9999; p[i * 3 + 2] = 0;
      }
    }
    e.geo.attributes.position.needsUpdate = true;
    e.funken.material.opacity = 1;
    e.funken.visible = true;
  }

  /**
   * Ein Schuss.
   * @param {string} art  kugel | bolzen | puls | plasma | raygun | laser
   * @param {THREE.Vector3} from  sichtbare Muendung in Weltkoordinaten
   * @param {THREE.Vector3} to    Einschlagpunkt (aus dem Treffer-Strahl)
   * @param {object} [opts]
   *   farbe   Farbe statt der Grundfarbe der Art
   *   speed   m/s statt des Grundwerts
   *   groesse Faktor fuer Kugel, Spurbreite und Einschlag
   *   treffer false, wenn der Strahl ins Leere ging: dann gibt es keinen Einschlag
   *   onHit   wird bei Ankunft aufgerufen (Schaden, Trefferanzeige) - beim Laser sofort
   *   schrot  Zahl der Kugeln (Energie-Schrotflinte), streut um den Treffpunkt; nur die mittlere trifft
   */
  function fire(art, from, to, opts = {}) {
    const a = ARTEN[art] ?? ARTEN.kugel;
    camera.getWorldPosition(camPos);
    const farbe = opts.farbe ? _c.set(opts.farbe) : _c.set(a.farbe);
    const k = opts.groesse ?? 1;
    const treffer = opts.treffer !== false;

    if (art === 'laser') {
      const s = strahlen[strahlIdx = (strahlIdx + 1) % STRAHL];
      s.aktiv = true;
      s.t = 0;
      s.dauer = a.dauer;
      s.k = k;
      s.px = a.px;
      s.von.copy(from);
      s.bis.copy(to);
      s.kern.material.color.copy(farbe).lerp(WEISS, 0.75);
      s.hof.material.color.copy(farbe);
      s.kern.visible = s.hof.visible = true;
      strahlSetzen(s, 1, meterProPx());
      _d.subVectors(to, from).normalize();
      if (treffer) einschlag(to, farbe, a, _d, k);
      opts.onHit?.();
      return;
    }

    const n = Math.max(1, opts.schrot | 0);
    const dist = from.distanceTo(to);
    for (let i = 0; i < n; i++) {
      const f = flug[flugIdx = (flugIdx + 1) % FLUG];
      // Ein ueberschriebenes Geschoss muss seinen Treffer noch abliefern, sonst geht Schaden verloren
      if (f.aktiv && f.onHit) { const h = f.onHit; f.onHit = null; h(); }
      f.aktiv = true;
      f.a = a;
      f.t = 0;
      f.k = k;
      f.speed = opts.speed || a.speed;
      f.farbe.copy(farbe);
      f.start.copy(from);
      f.pos.copy(from);
      f.ziel.copy(to);
      if (i > 0) {
        // Streuung: Zufallsversatz quer zur Flugrichtung, waechst mit der Entfernung
        _d.subVectors(to, from).normalize();
        _s.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(_d).normalize();
        f.ziel.addScaledVector(_s, dist * Math.tan(opts.streuung ?? 0.05) * Math.sqrt(Math.random()));
      }
      f.treffer = i === 0 && treffer;
      f.onHit = i === 0 ? opts.onHit ?? null : null;
      f.dir.subVectors(f.ziel, from);
      f.gesamt = f.dir.length();
      f.weg = 0;
      f.dir.multiplyScalar(1 / (f.gesamt || 1));

      f.kopf.visible = !!a.kopf;
      f.kern.visible = !!a.kopf;
      f.halo.visible = !!a.halo;
      f.spur.visible = a.spur > 0;
      f.kopf.material.color.copy(farbe);
      f.kern.material.color.copy(farbe).lerp(WEISS, 0.8);
      f.halo.material.color.copy(farbe);
      f.spur.material.color.copy(farbe).lerp(WEISS, art === 'kugel' ? 0.45 : 0.25);
      f.spur.material.opacity = a.deckung ?? 1;
      for (const sp of f.schweif) { sp.visible = false; sp.material.color.copy(farbe); }
      setzeFlug(f, meterProPx());
    }
  }

  function strahlSetzen(s, r, mpp) {
    // Kern schmal und fast weiss, Hof breit in der Waffenfarbe. Beim Ausblenden wird der Strahl
    // duenner, nicht nur blasser - das liest sich wie ein abklingender Strahl.
    const kp = s.px[0] * s.k * (0.4 + 0.6 * r), hp = s.px[1] * s.k * (0.6 + 0.4 * r);
    bandSetzen(s.kern, s.von, s.bis, breite(kp, s.von, mpp, 0.09), breite(kp, s.bis, mpp, 0.09));
    bandSetzen(s.hof, s.von, s.bis, breite(hp, s.von, mpp, 0.55), breite(hp, s.bis, mpp, 0.55));
    s.kern.material.opacity = r;
    s.hof.material.opacity = 0.75 * r;
  }

  function setzeFlug(f, mpp) {
    const a = f.a;
    let d = 0;
    if (a.kopf) {
      const puls = a.schweif ? 1 + 0.16 * Math.sin(f.t * 55) : 1;
      d = masse(a.kopf[0] * f.k, a.kopf[1] * f.k, a.kopf[2] * f.k, f.pos, mpp);
      f.kopf.position.copy(f.pos);
      f.kern.position.copy(f.pos);
      f.kopf.scale.setScalar(d * puls);
      f.kern.scale.setScalar(d * 0.42);
      if (a.halo) {
        f.halo.position.copy(f.pos);
        f.halo.scale.setScalar(d * (1.5 + 0.35 * Math.sin(f.t * 30)));
        f.halo.material.rotation = f.t * 9;
        f.halo.material.opacity = 0.75;
      }
    }
    if (a.spur > 0) {
      const l = Math.min(a.spur, f.weg);
      _a.copy(f.pos).addScaledVector(f.dir, -l);
      bandSetzen(f.spur, _a, f.pos, breite(a.px[1] * f.k, _a, mpp), breite(a.px[0] * f.k, f.pos, mpp));
    }
    if (a.schweif) {
      // Abstand nach echter Groesse, damit der Schweif im Bild nicht zum Strich zusammenlaeuft
      const abstand = a.kopf[0] * f.k * 0.42;
      for (let i = 0; i < f.schweif.length; i++) {
        const sp = f.schweif[i];
        const zurueck = (i + 1) * abstand;
        if (i >= a.schweif || zurueck > f.weg) { sp.visible = false; continue; }
        sp.visible = true;
        sp.position.copy(f.pos).addScaledVector(f.dir, -zurueck);
        const ab = 1 - (i + 1) / (a.schweif + 1);
        sp.scale.setScalar(d * (0.3 + 0.6 * ab));
        sp.material.opacity = 0.6 * ab;
      }
    }
  }

  function aus(f) {
    f.aktiv = false;
    f.kopf.visible = f.kern.visible = f.halo.visible = f.spur.visible = false;
    for (const sp of f.schweif) sp.visible = false;
  }

  function update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    camera.getWorldPosition(camPos);
    const mpp = meterProPx();

    for (const f of flug) {
      if (!f.aktiv) continue;
      f.t += dt;
      f.weg = Math.min(f.gesamt, f.weg + f.speed * dt);
      f.pos.copy(f.start).addScaledVector(f.dir, f.weg);
      if (f.weg >= f.gesamt - 1e-4) {
        aus(f);
        if (f.treffer) einschlag(f.ziel, f.farbe, f.a, f.dir, f.k);
        const h = f.onHit; f.onHit = null; h?.();
        continue;
      }
      setzeFlug(f, mpp);
    }

    for (const s of strahlen) {
      if (!s.aktiv) continue;
      s.t += dt;
      const r = 1 - s.t / s.dauer;
      if (r <= 0) { s.aktiv = false; s.kern.visible = s.hof.visible = false; continue; }
      strahlSetzen(s, r, mpp);
    }

    for (const e of einschlaege) {
      if (!e.aktiv) continue;
      e.t += dt;
      const r = 1 - e.t / e.dauer;
      if (r <= 0) {
        e.aktiv = false;
        e.blitz.visible = e.welle.visible = e.funken.visible = false;
        continue;
      }
      // Blitz in 60 ms voll auf, danach glimmt er kleiner werdend nach; die Welle laeuft in
      // 0,35 s nach aussen und ist dann weg
      const auf = Math.min(1, e.t / 0.06);
      e.blitz.scale.setScalar(e.blitzGr * (0.55 + 0.65 * auf) * (0.35 + 0.65 * r));
      e.blitz.material.opacity = auf * Math.pow(r, 1.4);
      if (e.ringGr > 0) {
        const q = Math.min(1, e.t / 0.35);
        e.welle.scale.setScalar(e.ringGr * (0.15 + 0.85 * Math.sqrt(q)));
        e.welle.material.opacity = (1 - q) * 0.85;
      }
      const p = e.geo.attributes.position.array;
      for (let i = 0; i < e.n; i++) {
        e.v[i].y -= 6 * dt;
        p[i * 3] += e.v[i].x * dt;
        p[i * 3 + 1] += e.v[i].y * dt;
        p[i * 3 + 2] += e.v[i].z * dt;
      }
      e.geo.attributes.position.needsUpdate = true;
      e.funken.material.opacity = Math.max(0, 1 - e.t / 0.5);
    }
  }

  /** Alles sofort weg (Kartenwechsel, Spielende). Ausstehende Treffer verfallen. */
  function clear() {
    for (const f of flug) { f.onHit = null; aus(f); }
    for (const s of strahlen) { s.aktiv = false; s.kern.visible = s.hof.visible = false; }
    for (const e of einschlaege) { e.aktiv = false; e.blitz.visible = e.welle.visible = e.funken.visible = false; }
  }

  return { fire, update, clear };
}
