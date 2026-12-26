/**
 * Boost wie bei Burnout für Besen und Hoverbike (Sven, 26.12.2026): „wenn sie jemanden rammen lädt sich boost noch mehr auf,
 * bei takedown hintereinander bekommt man mehr boost und punkte“.
 *
 * Shift allein ist der alte Boost ohne Leiste. Zweimal Shift und halten ist der Turbo, er verbraucht die Leiste. Sie füllt sich langsam von selbst, schneller durch Tiefflug, knappes Vorbeifliegen, Kunststücke und Rammen.
 * Ein Takedown (hart gerammt) macht sie voll und eine Stufe länger, bis x4. Takedowns kurz nacheinander zählen als Kette mehr Punkte.
 * Gegen eine Wand geflogen: Kette weg, Leiste eine Stufe kürzer. G ruft im Erkundungsflug Übungsgegner.
 */
import * as THREE from 'three';
import { createDuesen, heckVon } from './duese.js?v=2';

const STUFE_S = 5;                      // Sekunden Boost je Stufe
const VON_SELBST = 0.06, TIEFFLUG = 0.10;   // Stufen je Sekunde
const RAMM_WEIT = 2.1, NAH_WEIT = 5.5;      // Meter zwischen den Mitten
const RAMM_AB = 6, TAKEDOWN_AB = 14, TAKEDOWN_BOOST = 7;   // m/s Aufprall
const KETTE_S = 12;
const GEGNER = 5;
const TRICKS = new Set(['looping', 'roll', 'spiral', 'trick']);
const NAMEN = ['Rowdy', 'Blitz', 'Kralle', 'Hexe Hilde', 'Turbo-Toni'];

export function createBoost({ scene, audio, groundAt, ceilingAt, toast, neueFigur, bildhoehe }) {
  const duesen = createDuesen({ scene });
  const z = { e: 0.6, stufen: 1, sperre: false, will: false, an: false, kette: 0, ketteT: 0, punkte: 0, langsam: 0, meldT: 0, zeigT: 0 };
  let rekord = 0; try { rekord = +localStorage.getItem('fm.boostRekord') || 0; } catch { /* privat */ }
  const paar = new Map();                // je Gegner: letzte Lage, Sperrzeiten
  const strahl = new Map();              // Figur → Düsen
  const _rel = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Vector3();

  // ---------- Anzeige ----------
  const css = document.createElement('style');
  css.textContent = `#boostHud{position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:17;display:none;pointer-events:none;color:#fff;font:700 13px system-ui,sans-serif;text-align:center;text-shadow:0 1px 3px #000}
#boostHud .bl{display:flex;gap:4px;margin-top:3px}#boostHud .bl i{display:block;width:74px;height:11px;border-radius:3px;background:rgba(8,14,20,.7);border:1px solid rgba(255,255,255,.35);overflow:hidden}
#boostHud .bl b{display:block;height:100%;width:0;background:linear-gradient(90deg,#ff5a10,#ffd23f)}#boostHud.an .bl b{background:linear-gradient(90deg,#ffd23f,#fff);box-shadow:0 0 12px #ff8a28}
#boostHud.leer .bl i{border-color:#e2463b}#boostMeld{position:fixed;left:50%;top:27%;transform:translate(-50%,0) scale(1);z-index:18;pointer-events:none;color:#ffd23f;font:900 italic 44px system-ui,sans-serif;text-align:center;text-shadow:0 3px 0 #7a1d00,0 0 18px #ff5a10;opacity:0;white-space:pre-line}
#boostMeld small{display:block;font-size:20px;color:#fff}body.shop-on #boostHud,body.zimmer-on #boostHud,body.hud-off #boostHud{display:none!important}body.touch #boostHud{bottom:auto;top:64px}body.touch #boostMeld{font-size:30px}`;
  document.head.append(css);
  const hud = document.createElement('div'); hud.id = 'boostHud';
  const kopf = document.createElement('div'), leiste = document.createElement('div'); leiste.className = 'bl';
  const felder = Array.from({ length: 4 }, () => { const i = document.createElement('i'), b = document.createElement('b'); i.append(b); leiste.append(i); return [i, b]; });
  hud.append(kopf, leiste);
  const meld = document.createElement('div'); meld.id = 'boostMeld';
  document.body.append(hud, meld);
  function melde(gross, klein = '', dauer = 1.4) {
    meld.textContent = gross; const s = document.createElement('small'); s.textContent = klein; meld.append(s);
    z.meldT = dauer;
  }
  function zeichne() {
    felder.forEach(([i, b], n) => { i.style.display = n < z.stufen ? 'block' : 'none'; b.style.width = `${Math.round(100 * Math.max(0, Math.min(1, z.e - n)))}%`; });
    const t = `2x SHIFT: TURBO x${z.stufen}` + (z.punkte ? ` · ${z.punkte} Punkte` : '') + (z.kette > 1 ? ` · Kette ${z.kette}` : '');
    if (kopf.textContent !== t) kopf.textContent = t;
    hud.classList.toggle('an', z.an); hud.classList.toggle('leer', z.sperre);
  }

  // ---------- Ton ----------
  let schleife = null;
  function jetTon(an) {
    const c = audio.ctx, buf = audio.buffers?.get('boost_loop');
    if (an && !schleife && c && buf && !audio.muted) {
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; src.loop = true; src.loopStart = 0.3; src.loopEnd = 3.3;      // Datei ist darauf nahtlos gebaut
      g.gain.value = 0; g.gain.setTargetAtTime(0.55 * audio.volume, c.currentTime, 0.12);
      src.connect(g).connect(c.destination); src.start(0, 0.3); schleife = { src, g, c };
    } else if (!an && schleife) {
      const s = schleife; schleife = null;
      s.g.gain.setTargetAtTime(0, s.c.currentTime, 0.12); s.src.stop(s.c.currentTime + 0.8);
    }
  }

  // ---------- Leiste und Punkte ----------
  const fuelle = (n) => { z.e = Math.min(z.stufen, z.e + n); };
  const punkte = (n) => { z.punkte += n; if (z.punkte > rekord) { rekord = z.punkte; try { localStorage.setItem('fm.boostRekord', String(rekord)); } catch { /* privat */ } } };
  function takedown(name) {
    z.kette = z.ketteT > 0 ? z.kette + 1 : 1; z.ketteT = KETTE_S;
    z.stufen = Math.min(4, z.stufen + 1); z.e = z.stufen; z.sperre = false;
    const p = 500 * z.kette; punkte(p);
    melde(z.kette > 1 ? `TAKEDOWN x${z.kette}!` : 'TAKEDOWN!', `${name} · +${p} Punkte · Boost voll`, 1.9);
    z.langsam = 0.45;
  }

  // ---------- Übungsgegner ----------
  const uebung = [];
  const uebungAus = () => { for (const g of uebung) { schluss(g.f); scene.remove(g.f.g); for (const m of g.f.ownMats || []) m.dispose(); paar.delete(g.id); } uebung.length = 0; };
  function setzeHin(g, um) {
    const w = Math.random() * 6.283, r = 45 + Math.random() * 40;
    g.pos.set(um.x + Math.cos(w) * r, 0, um.z + Math.sin(w) * r); g.pos.y = ceilingAt(g.pos.x, g.pos.z, 6) + 8;
    g.v.set(0, 0, 0); g.sturz = 0; g.weg = 0; g.zielT = 0; g.f.g.visible = true; paar.delete(g.id);
  }
  function uebungAn(um) {
    for (let i = 0; i < GEGNER; i++) {
      const f = neueFigur(); if (!f) { toast('Die Figuren laden noch, gleich nochmal G drücken'); return false; }
      scene.add(f.g);
      const g = { id: `uebung${i}`, name: NAMEN[i], f, pos: new THREE.Vector3(), v: new THREE.Vector3(), ziel: new THREE.Vector3(), zielT: 0, yaw: 0, sturz: 0, weg: 0, dreh: 0, tempo: 12 + i * 2 };
      setzeHin(g, um); uebung.push(g);
    }
    return true;
  }
  function uebungBild(dt, um) {
    for (const g of uebung) {
      if (g.weg > 0) { if ((g.weg -= dt) <= 0) setzeHin(g, um); continue; }
      if (g.sturz > 0) {                                     // abgeschossen: trudelt qualmend nach unten
        g.sturz -= dt; g.v.y -= 13 * dt; g.pos.addScaledVector(g.v, dt); g.dreh += dt * 11;
        if ((g.qualmT = (g.qualmT || 0) - dt) <= 0) { g.qualmT = 0.07; duesen.qualm(g.pos); }
        if (g.sturz <= 0 || g.pos.y < groundAt(g.pos.x, g.pos.z) + 1) { duesen.crash(g.pos, true); g.f.g.visible = false; g.weg = 4; continue; }
      } else {
        if ((g.zielT -= dt) <= 0 || Math.hypot(g.ziel.x - g.pos.x, g.ziel.z - g.pos.z) < 8 || Math.hypot(g.ziel.x - um.x, g.ziel.z - um.z) > 130) {
          const w = Math.random() * 6.283, r = 25 + Math.random() * 45; g.zielT = 8;
          g.ziel.set(um.x + Math.cos(w) * r, 0, um.z + Math.sin(w) * r); g.hoch = 3 + Math.random() * 5;
        }
        _d.set(g.ziel.x - g.pos.x, 0, g.ziel.z - g.pos.z).normalize().multiplyScalar(g.tempo);
        const oben = Math.max(ceilingAt(g.pos.x, g.pos.z, 5), ceilingAt(g.pos.x + g.v.x * 1.2, g.pos.z + g.v.z * 1.2, 5)) + g.hoch;
        _d.y = THREE.MathUtils.clamp((oben - g.pos.y) * 1.5, -7, 14);
        g.v.lerp(_d, 1 - Math.exp(-1.6 * dt)); g.pos.addScaledVector(g.v, dt); g.dreh *= Math.exp(-3 * dt);
        let dy = Math.atan2(-g.v.x, -g.v.z) - g.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.yaw += dy * (1 - Math.exp(-4 * dt)); g.neig = dy;
      }
      g.f.g.position.set(g.pos.x, g.pos.y - g.f.head, g.pos.z);
      g.f.body.quaternion.setFromEuler(new THREE.Euler(g.dreh * 0.7, g.yaw, g.dreh, 'YXZ'));
      g.f.animate(dt, '', 'Ride', { lean: THREE.MathUtils.clamp((g.neig || 0) * 0.8, -1, 1) });
    }
  }

  // ---------- Rammen ----------
  /** gegner: [{ id, name, pos (Augenhöhe), schild, los(art, dir) }]. Es zählt, wer mehr Schwung mitbringt. */
  function rammen(dt, ich, gegner) {
    for (const g of gegner) {
      let p = paar.get(g.id);
      if (!p) { paar.set(g.id, { pos: g.pos.clone(), v: new THREE.Vector3(), rel: _rel.subVectors(g.pos, ich.pos).clone(), ruhe: 1, nahT: 2 }); continue; }
      _w.subVectors(g.pos, p.pos).divideScalar(Math.max(dt, 1e-3)); if (_w.length() < 130) p.v.lerp(_w, 1 - Math.exp(-10 * dt));
      p.pos.copy(g.pos); p.ruhe -= dt; p.nahT -= dt;
      _rel.subVectors(g.pos, ich.pos);
      // nächster Punkt auf dem Weg zwischen den zwei Bildern: bei Boost fliegt man sonst durch den Gegner hindurch
      _o.subVectors(_rel, p.rel); const l2 = _o.lengthSq(), u = l2 > 1e-6 ? THREE.MathUtils.clamp(-p.rel.dot(_o) / l2, 0, 1) : 1;
      const weit = l2 < 400 ? _d.copy(p.rel).addScaledVector(_o, u).length() : _rel.length();
      if (weit > 0.3) _d.normalize(); else _d.copy(ich.v).normalize();
      if (p.rel.lengthSq() > 1) _d.copy(p.rel).normalize();              // Stoßrichtung: von mir zu ihm, vor dem Treffer
      p.rel.copy(_rel);
      const mein = ich.v.dot(_d), auf = mein - p.v.dot(_d);
      if (weit < RAMM_WEIT && p.ruhe <= 0 && auf > RAMM_AB && mein > -p.v.dot(_d)) {
        p.ruhe = 1.6; p.nahT = 3;
        const hart = !g.schild && (auf >= TAKEDOWN_AB || (z.an && auf >= TAKEDOWN_BOOST));
        _o.copy(ich.pos).addScaledVector(_d, 1.2); duesen.crash(_o, hart);
        audio.play?.('boost_crash', { volume: hart ? 1 : 0.55, pitch: hart ? 0.95 : 1.25, pitchJitter: 0.06 });
        if (hart) takedown(g.name); else { fuelle(0.25); punkte(150); melde(g.schild ? 'SCHILD!' : 'GERAMMT!', '+150 Punkte', 0.9); }
        g.los(hart ? 'td' : 'sh', _d.clone());
      } else if (weit < NAH_WEIT && weit > RAMM_WEIT && p.nahT <= 0 && ich.v.length() > 15 && l2 / Math.max(dt * dt, 1e-6) > 144) {
        p.nahT = 5; fuelle(0.15); punkte(50); melde('KNAPP VORBEI', '+50 Punkte', 0.8);
      }
    }
  }

  // ---------- Flammen ----------
  function schluss(f) { const s = strahl.get(f); if (s) { for (const d of s.d) duesen.gib(d); strahl.delete(f); } }
  /**
   * Flamme einer Figur. schluessel: das Objekt, dem sie gehört; modell: daran wird das Heck gemessen;
   * bezug: sein Raum (Nase nach -z), knochen: bewegt sich mit der Animation (Besen).
   */
  function flamme(dt, schluessel, { modell, bezug, knochen = null, art, an }) {
    let s = strahl.get(schluessel);
    if (s && s.art !== art) { schluss(schluessel); s = null; }
    if (!s) {
      if (!an || !modell) return;
      const h = heckVon(modell, bezug) ?? { ort: new THREE.Vector3(0, 0.6, 1), breit: 0.2 };
      const zwei = art === 'hover' && h.breit > 0.3, x = zwei ? [-0.5, 0.5] : [0];
      s = { art, k: 0, d: [], an: knochen ?? bezug, orte: [], spurT: 0, war: false };
      for (const m of x) {
        const d = duesen.hol(art); if (!d) break;
        const o = bezug.localToWorld(new THREE.Vector3(h.ort.x + m * h.breit, h.ort.y, h.ort.z));
        s.d.push(d); s.orte.push(s.an.worldToLocal(o));
      }
      strahl.set(schluessel, s);
    }
    s.k += ((an ? 1 : 0) - s.k) * (1 - Math.exp(-(an ? 14 : 7) * dt));
    if (!an && s.k < 0.03) { schluss(schluessel); return; }
    s.an.updateWorldMatrix(true, false); bezug.getWorldQuaternion(_q);
    const [dick, lang] = art === 'hover' ? [0.36, 5.4] : [0.34, 5];
    s.spurT -= dt; const spur = an && s.spurT <= 0; if (spur) s.spurT = 0.025;
    s.d.forEach((d, i) => {
      s.an.localToWorld(_o.copy(s.orte[i]));
      duesen.stelle(d, _o, _q, dick, lang, s.k);
      if (an && !s.war) duesen.zuenden(_o, _q, art);
      if (spur) duesen.spur(_o, _q, art);
    });
    s.war = an;
  }

  return {
    get an() { return z.an; },
    get rekord() { return rekord; },
    /** Darf jetzt geboostet werden? will = Shift gehalten. Leer: erst loslassen oder ein Stück warten. */
    frei(will) {
      if (!will) { if (z.e > 0.05) z.sperre = false; return false; }
      if (z.sperre && z.e > 0.35) z.sperre = false;
      return !z.sperre && z.e > 0;
    },
    /** Zeitlupe kurz nach einem Takedown (Faktor für dt). */
    zeit(echt, erlaubt) { if (z.langsam <= 0) return 1; z.langsam -= echt; return erlaubt ? 0.3 : 1; },
    trick(name) { if (TRICKS.has(name) && z.zeigT <= 0) { z.zeigT = 1.5; fuelle(0.15); punkte(100); melde('KUNSTSTÜCK', '+100 Punkte', 0.8); } },
    /** Gegen eine Wand: Kette weg, eine Stufe weniger. */
    wand() { z.kette = 0; z.ketteT = 0; z.stufen = Math.max(1, z.stufen - 1); z.e = Math.min(z.e * 0.5, z.stufen); duesen.crash(_o.copy(z.pos ?? _o), false); },
    /** Ein anderer hat mich gerammt. */
    getroffen(ort, hart, name) {
      duesen.crash(ort, hart); audio.play?.('boost_crash', { volume: hart ? 1 : 0.6, pitch: hart ? 0.9 : 1.2 });
      z.kette = 0; z.ketteT = 0; z.e *= hart ? 0.2 : 0.7;
      if (hart) melde('ERWISCHT!', `Takedown von ${name}`, 1.6);
    },
    /** G: Übungsgegner rufen oder wegschicken. */
    uebung(um) {
      if (uebung.length) { uebungAus(); toast('Übungsgegner sind weg'); } else if (uebungAn(um)) toast('💥 5 Übungsgegner sind da: ramm sie mit Turbo (2x Shift)! Nochmal G = weg');
    },
    /** Ein Spielbild. ich: { pos, v, flug, boost } oder null (nicht auf Besen oder Hoverbike). */
    update(dt, ich, gegner) {
      z.an = !!ich?.boost; z.pos = ich?.pos;
      z.zeigT -= dt;
      if (z.ketteT > 0 && (z.ketteT -= dt) <= 0) z.kette = 0;
      if (ich) {
        if (z.an) { z.e -= dt / STUFE_S; if (z.e <= 0) { z.e = 0; z.sperre = true; } }
        else fuelle(VON_SELBST * dt);
        if (ich.flug && ich.v.lengthSq() > 324 && ich.pos.y - groundAt(ich.pos.x, ich.pos.z) < 4.5) fuelle(TIEFFLUG * dt);
        if (uebung.length) uebungBild(dt, ich.pos);
        const alle = uebung.filter((g) => !g.weg && g.sturz <= 0).map((g) => ({ id: g.id, name: g.name, pos: g.pos, los: (art, dir) => {
          g.v.addScaledVector(dir, art === 'td' ? 22 : 13); if (art === 'td') { g.v.y += 5; g.sturz = 3.5; } else g.dreh = 5;
        } }));
        rammen(dt, ich, gegner ? alle.concat(gegner) : alle);
        zeichne();
      } else if (z.punkte) {                                     // abgestiegen: Runde zu Ende
        toast(`💥 Boost-Punkte: ${z.punkte} · Rekord: ${rekord}`); z.punkte = 0; z.kette = 0; z.stufen = 1; z.e = Math.min(z.e, 1);
      }
      if (!ich && uebung.length) uebungAus();
      hud.style.display = ich ? 'block' : 'none';
    },
    /** Nach dem Stellen der Figuren: Flammen, Teilchen, Meldung. */
    bild(dt, figuren) {
      for (const f of figuren) flamme(dt, f.von, f);
      const da = new Set(figuren.map((f) => f.von));
      for (const k of [...strahl.keys()]) if (!da.has(k)) schluss(k);
      duesen.update(dt, bildhoehe());
      const eigen = z.an && dt > 0; if (eigen && !z.tonAn) audio.play?.('boost_start', { volume: 0.8, pitchJitter: 0.05 });
      z.tonAn = eigen; jetTon(eigen);
      if (z.meldT > -1) { z.meldT -= dt; meld.style.opacity = String(Math.max(0, Math.min(1, z.meldT * 3))); meld.style.transform = `translate(-50%,0) scale(${1 + Math.max(0, z.meldT - 1) * 0.35})`; }
    },
    reset() { uebungAus(); paar.clear(); Object.assign(z, { e: 0.6, stufen: 1, sperre: false, an: false, kette: 0, ketteT: 0, punkte: 0, langsam: 0, meldT: 0 }); hud.style.display = 'none'; jetTon(false); },
  };
}
