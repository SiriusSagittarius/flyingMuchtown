/**
 * Begehbare Geschäfte in Much:
 * - Eingangs-Marker vor den echten Ladenfronten auf der Hauptstraße (aus nrw-level.js).
 * - Eigene 3D-Innenraum-Szene (interiorScene) je Ladentyp:
 *   - clothes:  Klamottenladen (Ernsting's family, Renani fashion trends, Strick & Chic) mit 3D-Avatar-Vorschau
 *   - food:     Essen, je Laden eigene Karte und Einrichtung (FOOD_MENUS):
 *               Bäckerei Heimann (Brötchen, Vitrine, Brotregal), Hazal und Rathaus-Grill (Döner, Pommes,
 *               Getränke, Dönerspieß, Kühlschrank), Wok Mei (Döner und China-Imbiss, Spieß, Wok, Laternen)
 *   - pharmacy: Apotheke (Hirsch-Apotheke) für HP & Panzerung
 *   - billiard: Billardhalle (Billard-Vereinsheim) mit voll spielbarem 3D-Billardtisch (8-Ball, 15 Kugeln,
 *               allein oder zu zweit am selben Gerät) und Bestenliste als Tafel an der Rückwand
 *   - vehicles: Fahrschule / Autohaus (Fahrschule Neukirchen) mit Motorrad & Auto auf Podesten
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { getSharedGLTFLoader } from './gltf-loader.js?v=1';
import { OUTFIT_CATALOG, VEHICLE_CATALOG } from './profile.js?v=6';
import { createFlyer } from './flyer.js?v=11';
import { applyOutfitToFlyer } from './outfit.js?v=5';
import { buildMotoModel, buildCarModel, buildBikeModel, buildSleighModel } from './vehicles.js?v=10';
import { createBilliardTable, GROUP_NAME } from './billiard.js?v=2';
import { createScoreBoard, recordDuo, recordSolo, cleanName } from './billiard-board.js?v=1';
import { ladenAngebot } from './angebote.js?v=5';

const DANCER_URL = new URL('../assets/models/gallery/characters/Michelle.glb', import.meta.url).href;
let dancerTemplatePromise = null;

function loadDancerTemplate(renderer = null) {
  if (!dancerTemplatePromise) {
    const loader = getSharedGLTFLoader(renderer);
    dancerTemplatePromise = loader.loadAsync(DANCER_URL).then((gltf) => {
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = true;
      });
      return { scene: gltf.scene, animations: gltf.animations || [] };
    });
  }
  return dancerTemplatePromise;
}

const SHOP_RULES = [
  { re: /vr-bank|kreissparkasse|sparkasse|volksbank/i, kind: 'bank', icon: '🏦', label: 'Bank & Konto' },
  { re: /ernsting|renani|strick/i, kind: 'clothes', icon: '👕', label: 'Klamottenladen' },
  // Essen: jeder Laden verkauft, was er wirklich verkauft (Sven, 06.12.2026) - "menu" waehlt Karte und Einrichtung
  { re: /heimann|bäckerei/i, kind: 'food', menu: 'baecker', icon: '🥖', label: 'Bäckerei' },
  { re: /wok mei/i, kind: 'food', menu: 'wok', icon: '🥡', label: 'Döner & China-Imbiss' },
  { re: /schublade/i, kind: 'food', menu: 'kneipe', icon: '🍺', label: 'Kneipe' },
  { re: /hazal|rathaus-grill/i, kind: 'food', menu: 'doener', icon: '🥙', label: 'Döner & Imbiss' },
  { re: /apotheke/i, kind: 'pharmacy', icon: '💊', label: 'Apotheke' },
  { re: /billard/i, kind: 'billiard', icon: '🎱', label: 'Billardhalle' },
  { re: /fahrschule/i, kind: 'vehicles', icon: '🚗', label: 'Fahrzeughandel' },
];

const DOENER = { id: 'doener', name: '🥙 Döner Kebab', desc: 'Frisch vom Spieß · +50 ❤️ Leben', price: 35, hp: 50, armor: 0 };
// Speisekarten je Laden (SHOP_RULES, "menu"). Die ids muessen ueber alle Karten eindeutig sein,
// der Kauf sucht den Artikel ueber alle zusammen.
const FOOD_MENUS = {
  baecker: [
    { id: 'broetchen', name: '🥖 Brötchen', desc: 'Frisch aus dem Ofen · +15 ❤️ Leben', price: 5, hp: 15, armor: 0 },
    { id: 'belegt', name: '🥪 Belegtes Brötchen', desc: 'Käse, Schinken oder Mett · +35 ❤️ Leben', price: 18, hp: 35, armor: 0 },
    { id: 'brezel', name: '🥨 Laugenbrezel', desc: 'Mit grobem Salz · +20 ❤️ Leben', price: 8, hp: 20, armor: 0 },
    { id: 'kaffee', name: '☕ Kaffee', desc: 'Aus dem Café · +20 ❤️ Leben', price: 10, hp: 20, armor: 0 },
  ],
  doener: [
    DOENER,
    { id: 'pommes', name: '🍟 Pommes', desc: 'Mit Ketchup oder Mayo · +30 ❤️ Leben', price: 20, hp: 30, armor: 0 },
    { id: 'cola', name: '🥤 Cola', desc: 'Eiskalt aus dem Kühlschrank · +20 ❤️ Leben', price: 10, hp: 20, armor: 0 },
    { id: 'ayran', name: '🥛 Ayran', desc: 'Erfrischung · +25 ❤️ Leben', price: 10, hp: 25, armor: 0 },
  ],
  kneipe: [
    { id: 'pils', name: '🍺 Pils vom Fass', desc: 'Frisch gezapft · +20 ❤️ Leben', price: 10, hp: 20, armor: 0 },
    { id: 'apfelschorle', name: '🧃 Apfelschorle', desc: 'Kalt und spritzig · +20 ❤️ Leben', price: 8, hp: 20, armor: 0 },
    { id: 'frikadelle', name: '🧆 Frikadelle', desc: 'Mit Senf und Brot · +35 ❤️ Leben', price: 20, hp: 35, armor: 0 },
    { id: 'schnitzel', name: '🍽️ Schnitzel mit Pommes', desc: 'Großer Teller · +70 ❤️ Leben', price: 45, hp: 70, armor: 0 },
  ],
  wok: [
    DOENER,
    { id: 'nudeln', name: '🍜 Gebratene Nudeln', desc: 'Aus dem Wok, mit Gemüse · +60 ❤️ Leben', price: 40, hp: 60, armor: 0 },
    { id: 'reis', name: '🍚 Gebratener Reis', desc: 'Mit Ei und Hähnchen · +55 ❤️ Leben', price: 35, hp: 55, armor: 0 },
    { id: 'suesssauer', name: '🍗 Hähnchen süß-sauer', desc: 'Knusprig, mit Reis · +70 ❤️ Leben', price: 45, hp: 70, armor: 0 },
    { id: 'fruehlingsrolle', name: '🥟 Frühlingsrollen', desc: 'Drei Stück, mit Chilisoße · +30 ❤️ Leben', price: 20, hp: 30, armor: 0 },
  ],
};

const PHARMACY_MENU = [
  { id: 'bandage', name: '🩹 Verbandspäckchen', desc: 'Schnelle Hilfe · +45 ❤️ Leben', price: 30, hp: 45, armor: 0 },
  { id: 'medkit', name: '💊 Erste-Hilfe-Medizin', desc: 'Stellt Leben voll her · +100 ❤️', price: 55, hp: 100, armor: 0 },
  { id: 'vest', name: '🛡️ Schutzweste', desc: 'Fängt Aufprallschaden ab · +100 🛡️ Panzerung', price: 75, hp: 0, armor: 100 },
  { id: 'combo', name: '⚡ Komplett-Kur', desc: 'Volle Energie · +100 ❤️ & +100 🛡️', price: 95, hp: 100, armor: 100 },
];

function classifyShop(name) {
  for (const r of SHOP_RULES) if (r.re.test(name || '')) return r;
  return null;
}

function makeIconSprite(emoji, bg = '#ffd24a') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,16,24,0.88)';
  g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill();
  g.strokeStyle = bg; g.lineWidth = 6; g.stroke();
  g.font = '58px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(emoji, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.25, 1.25, 1);
  sp.raycast = () => {};
  return sp;
}

function buildNpc(shirtCol = '#2a628f') {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#e5b899', roughness: 0.7 });
  const shirt = new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.7 });
  const hair = new THREE.MeshStandardMaterial({ color: '#2b211a', roughness: 0.85 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.28), shirt);
  torso.position.y = 1.18;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), skin);
  head.position.y = 1.72;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  cap.position.y = 1.74;
  g.add(torso, head, cap);
  return g;
}

export function createShopSystem({
  scene,
  profile,
  audio,
  getFlyerTemplate,
  onToast,
  onLeaveToStreet,
  onProfileApplied,
  onVehicleSelected,
  renderer = null,
}) {
  const markerGroup = new THREE.Group();
  markerGroup.name = 'shopEntrances';
  scene.add(markerGroup);

  const entrances = []; // { shop, kind, icon, label, x, y, z, ring }
  let active = null;    // { shop, kind, exitPos, exitYaw }
  let interiorScene = null;
  let intCamera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 60);
  let intPos = new THREE.Vector3(0, 1.65, 2.8);
  let intYaw = 0;
  let intPitch = 0;
  let animObjects = [];
  let animMixers = [];
  let previewFlyer = null;
  let billiard = null;
  let shopTab = 'suit';
  let dragging = false;
  let showShopMarkers = !!profile.showShops;

  const panel = document.getElementById('shopPanel');
  const bHud = document.getElementById('billiardHud');
  const bInfo = document.getElementById('billiardInfo');
  const bStatus = document.getElementById('billiardStatus');
  const bPower = document.getElementById('billiardPower');
  const bPowerVal = document.getElementById('billiardPowerVal');
  const bPowerWrap = document.getElementById('billiardPowerWrap');
  const bShootBtn = document.getElementById('billiardShootBtn');
  let scoreBoard = null;   // Bestenliste an der Wand der Billardhalle

  // Billard-UI verkabeln
  bPower?.addEventListener('input', () => {
    const p = Number(bPower.value) / 100;
    if (bPowerVal) bPowerVal.textContent = `${bPower.value}%`;
    billiard?.setPower(p);
  });
  // Regler loslassen gibt den Fokus ab, sonst kommen Leertaste und A/D nicht beim Spiel an
  bPower?.addEventListener('change', () => bPower.blur());
  // Pfeil-Knöpfe: gedrückt halten wiederholt, erst fein, dann schneller (Zielen am Handy)
  const holdButton = (id, dir) => {
    const el = document.getElementById(id);
    if (!el) return;
    let timer = null, n = 0;
    const stop = () => { clearTimeout(timer); timer = null; };
    const tick = () => { billiard?.press(dir, n++); timer = setTimeout(tick, n < 4 ? 140 : 50); };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); n = 0; tick(); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, stop);
  };
  holdButton('billiardLeftBtn', 'left');
  holdButton('billiardRightBtn', 'right');
  holdButton('billiardUpBtn', 'up');
  holdButton('billiardDownBtn', 'down');
  bShootBtn?.addEventListener('click', (e) => { e.currentTarget.blur(); billiard?.shoot(); });
  document.getElementById('billiardLeaveBtn')?.addEventListener('click', () => stopBilliard());

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const GROUP_ICON = { solid: '●', stripe: '◐' };
  let lastHudHtml = '';

  /** Billard-HUD: wer ist dran, Gruppen, Stöße, Hinweis, Knopf „Stoßen“ / „Weiße ablegen“. */
  function updateBilliardHud(st) {
    const pct = Math.round(st.power * 100);
    if (bPower) bPower.value = String(pct);
    if (bPowerVal) bPowerVal.textContent = `${pct}%`;
    let info;
    if (st.mode === 'solo') {
      info = `🎯 Allein · <b>${esc(st.players[0].name)}</b> · Stöße: <b>${st.shots}</b> · Kugeln: ${st.sunk}/15`;
    } else {
      info = st.players.map((p, i) => {
        const g = p.group ? `${GROUP_NAME[p.group]} ${GROUP_ICON[p.group]} noch ${p.left}` : 'Tisch offen';
        return `<span class="bh-p${i === st.cur ? ' on' : ''}">${i === st.cur ? '▶ ' : ''}${esc(p.name)} <i>${g}</i></span>`;
      }).join('<span class="bh-vs">gegen</span>');
    }
    const me = st.players[st.cur];
    const who = st.mode === 'duo' ? `<b>${esc(me.name)}</b>: ` : '';
    let status;
    if (st.over) status = 'Spiel vorbei – gleich wird neu aufgebaut.';
    else if (st.moving) status = 'Kugeln rollen …';
    else if (st.ballInHand) status = `✋ ${who}Weiße in der Hand – mit WASD/Pfeilen oder Maus ziehen hinlegen, Leertaste legt sie ab.`;
    else if (st.isBreak) status = `${who}Anstoß! Zielen mit A/D oder Maus (Shift = fein), W/S = Stoßkraft, Leertaste = stoßen.`;
    else if (st.mode === 'duo') {
      status = st.onEight ? `${who}jetzt auf die 8!`
        : me.group ? `${who}spielt die ${GROUP_NAME[me.group]}.`
          : `${who}Tisch offen – die erste versenkte Kugel entscheidet über Volle oder Halbe.`;
    } else status = 'Zielen mit A/D oder Maus (Shift = fein), W/S = Stoßkraft, Leertaste = stoßen. Die 8 zuletzt.';
    const html = info + '\u0000' + status + (st.ballInHand ? '1' : '0');
    if (html === lastHudHtml) return;
    lastHudHtml = html;
    if (bInfo) bInfo.innerHTML = info;
    if (bStatus) bStatus.innerHTML = status;
    if (bPowerWrap) bPowerWrap.style.display = st.ballInHand ? 'none' : '';
    if (bShootBtn) bShootBtn.textContent = st.ballInHand ? '✔ Weiße ablegen [Leertaste]' : '🎱 Stoßen [Leertaste]';
  }

  function savedBilliardNames() {
    let n1 = '', n2 = '';
    try {
      n1 = localStorage.getItem('fm.billiard.p1') || localStorage.getItem('rod.name') || '';
      n2 = localStorage.getItem('fm.billiard.p2') || '';
    } catch { /* kein Speicher */ }
    return [cleanName(n1, 'Spieler 1'), cleanName(n2, 'Spieler 2')];
  }

  // Maus-Ziehen zum Umsehen im Laden
  addEventListener('mousedown', (e) => {
    if (active && e.target?.id === 'game') dragging = true;
  });
  addEventListener('mouseup', () => { dragging = false; });
  addEventListener('mousemove', (e) => {
    if (!active || !dragging) return;
    if (billiard?.playing) {
      billiard.drag(e.movementX, e.movementY);
      return;
    }
    intYaw -= e.movementX * 0.0032;
    intPitch = THREE.MathUtils.clamp(intPitch - e.movementY * 0.0032, -0.85, 0.85);
  });

  function clearMarkers() {
    while (markerGroup.children.length) {
      const o = markerGroup.children[0];
      markerGroup.remove(o);
      o.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    }
    entrances.length = 0;
  }

  /** Setzt leuchtende Eingangs-Marker vor den passenden Geschäften in Much. */
  function setShops(shops, groundAt) {
    clearMarkers();
    if (!Array.isArray(shops)) return;
    const ringGeo = new THREE.RingGeometry(0.75, 1.05, 24);
    ringGeo.rotateX(-Math.PI / 2);

    for (const s of shops) {
      const rule = classifyShop(s.name);
      if (!rule || !s.center || !s.normal) continue;
      const x = s.center[0] + s.normal[0] * 2.1;
      const z = s.center[1] + s.normal[1] * 2.1;
      const y = groundAt ? groundAt(x, z) : (s.base || 0);

      const mat = new THREE.MeshBasicMaterial({
        color: rule.kind === 'billiard' ? '#4eff9e' : rule.kind === 'bank' ? '#6ce3ff' : rule.kind === 'pharmacy' ? '#58e0ff' : '#ffd24a',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo.clone(), mat);
      ring.position.set(x, y + 0.08, z);
      ring.raycast = () => {};
      const sprite = makeIconSprite(rule.icon, mat.color.getStyle());
      sprite.position.set(x, y + 2.35, z);

      const isShopItem = rule.kind !== 'billiard' && rule.kind !== 'bank';
      ring.visible = !isShopItem || showShopMarkers;
      sprite.visible = !isShopItem || showShopMarkers;

      markerGroup.add(ring, sprite);
      entrances.push({ shop: s, ...rule, x, y, z, ring, sprite, isShopItem });
    }
  }

  function setMarkersVisible(vis) {
    showShopMarkers = !!vis;
    for (const e of entrances) {
      if (e.isShopItem) {
        e.ring.visible = showShopMarkers;
        e.sprite.visible = showShopMarkers;
      }
    }
  }

  function nearestEntrance(pos) {
    let best = null, bd = 7.2;
    for (const e of entrances) {
      const d = Math.hypot(pos.x - e.x, pos.z - e.z);
      const dy = Math.abs(pos.y - (e.y + 1.5));
      if (d < bd && dy < 7.5) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  function attachDancerNpc(slot, sc, fallbackCol) {
    const fallback = buildNpc(fallbackCol);
    slot.add(fallback);
    loadDancerTemplate(renderer).then((tpl) => {
      if (sc.userData.disposed || !tpl?.scene) return;
      const model = cloneSkinned(tpl.scene);
      model.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = true;
      });
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = 1.68 / Math.max(0.01, size.y);
      model.scale.multiplyScalar(scale);
      model.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(model);
      const ctr = new THREE.Vector3();
      b2.getCenter(ctr);
      model.position.x -= ctr.x;
      model.position.z -= ctr.z;
      model.position.y -= b2.min.y;

      slot.clear();
      slot.add(model);

      if (tpl.animations.length) {
        const mx = new THREE.AnimationMixer(model);
        const clip = tpl.animations.find((a) => /samba|dance/i.test(a.name))
          || tpl.animations.find((a) => !/tpose/i.test(a.name))
          || tpl.animations[0];
        if (clip) {
          mx.clipAction(clip).play();
          mx.update(0.05);
          animMixers.push(mx);
        }
      }
    }).catch((err) => {
      console.warn('[shops] Tänzerin konnte nicht geladen werden:', err);
    });
  }

  // ---------- Einrichtung der Essensläden (buildInteriorRoom, kind "food") ----------
  const _mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

  /** Getränkekühlschrank an der rechten Wand, Glastür zur Raummitte (Döner: "und trinken"). */
  function baueKuehlschrank(sc, x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = -Math.PI / 2;                 // Vorderseite (+z lokal) zeigt nach -x, in den Raum
    const weiss = _mat('#eef2f5', { roughness: 0.35 });
    const teile = [
      [1.0, 2.0, 0.04, 0, 1.0, -0.28],           // Rückwand
      [0.04, 2.0, 0.6, -0.48, 1.0, 0],           // Seiten
      [0.04, 2.0, 0.6, 0.48, 1.0, 0],
      [1.0, 0.14, 0.6, 0, 1.93, 0],              // Deckel
      [1.0, 0.2, 0.6, 0, 0.1, 0],                // Sockel
    ];
    for (const [w, h, d, px, py, pz] of teile) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), weiss);
      m.position.set(px, py, pz);
      g.add(m);
    }
    const licht = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.7), new THREE.MeshBasicMaterial({ color: '#d8efff' }));
    licht.position.set(0, 1.05, -0.255);
    g.add(licht);
    const schild = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.02), new THREE.MeshBasicMaterial({ color: '#d0141c' }));
    schild.position.set(0, 1.93, 0.31);
    g.add(schild);
    const flasche = new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8);
    const farben = ['#b0121a', '#ff8a00', '#f4f4f0', '#2fa84f'];   // Cola, Fanta, Ayran, Sprite
    for (const [i, y] of [0.5, 1.0, 1.5].entries()) {
      const brett = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 0.5), _mat('#c9d3da'));
      brett.position.set(0, y, 0);
      g.add(brett);
      for (let k = 0; k < 6; k++) {
        const f = new THREE.Mesh(flasche, _mat(farben[(k + i) % farben.length], { roughness: 0.3 }));
        f.position.set(-0.35 + k * 0.14, y + 0.13, 0.05);
        g.add(f);
      }
    }
    const glas = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.7),
      new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false }));
    glas.position.set(0, 1.05, 0.3);
    g.add(glas);
    sc.add(g);
  }

  /** Wok Mei: Wok-Herd mit Flamme und Abzugshaube rechts hinter der Theke, rote Laternen unter der Decke. */
  function baueWok(sc, D, H) {
    const stahl = _mat('#9aa3ab', { metalness: 0.6, roughness: 0.35 });
    const herd = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 0.7), stahl);
    herd.position.set(1.5, 0.45, -3.7);
    const flamme = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.05, 16), new THREE.MeshBasicMaterial({ color: '#ff7a1a' }));
    flamme.position.set(1.5, 0.925, -3.7);
    // untere Halbkugel als Pfanne, Rand oben
    const wok = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      _mat('#2a2a2e', { metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }));
    wok.position.set(1.5, 1.25, -3.7);
    const nudeln = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), _mat('#e8c25a', { roughness: 0.8 }));
    nudeln.rotation.x = -Math.PI / 2;
    nudeln.position.set(1.5, 1.08, -3.7);
    const stiel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), _mat('#3b2a1e'));
    stiel.rotation.z = Math.PI / 2;
    stiel.position.set(2.0, 1.24, -3.7);
    const haube = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 0.8), stahl);
    haube.position.set(1.5, H - 0.9, -D / 2 + 0.45);
    sc.add(herd, flamme, wok, nudeln, stiel, haube);
    const rot = _mat('#d8241c', { emissive: '#6a0804', roughness: 0.5 });
    const gold = _mat('#d9a636', { metalness: 0.5, roughness: 0.4 });
    for (const [lx, lz] of [[-2.6, -1.2], [2.6, -1.2], [-2.6, 1.6], [2.6, 1.6]]) {
      const l = new THREE.Group();
      l.position.set(lx, H - 0.85, lz);
      const kugel = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), rot);
      kugel.scale.y = 0.85;
      const oben = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), gold);
      oben.position.y = 0.2;
      const unten = oben.clone();
      unten.position.y = -0.2;
      const schnur = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.62, 4), _mat('#222'));
      schnur.position.y = 0.53;
      l.add(kugel, oben, unten, schnur);
      sc.add(l);
      animObjects.push({ obj: l, spinY: 0.25 });
    }
  }

  /** Bäckerei: Glasvitrine mit Brötchen auf der Theke, Brotregal an der Rückwand. */
  /** Kneipe (Schublade): Flaschenregal hinter dem Tresen, Zapfhahn mit Gläsern, Barhocker, Balken und Holz an der Wand. */
  function baueKneipe(sc, D, H, counterZ) {
    const holz = _mat('#4a2e1c', { roughness: 0.7 }), messing = _mat('#c9a24a', { metalness: 0.7, roughness: 0.3 }), bier = _mat('#e0a52c', { roughness: 0.3 }), schaum = _mat('#fffbee');
    const teil = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); sc.add(m); return m; };
    const box = (w, h, d, x, y, z, mat = holz) => teil(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    for (const s of [-1, 1]) box(0.06, 1.1, D - 0.1, s * 5.45, 0.55, 0);
    for (const z of [-3, -1, 1, 3]) box(10.9, 0.2, 0.2, 0, H - 0.1, z);
    const farben = ['#3f6b35', '#7a4a1e', '#c9d6d2', '#8e2f2a', '#c08a2e'].map((c) => _mat(c, { roughness: 0.25 })), flasche = new THREE.CylinderGeometry(0.045, 0.05, 0.26, 10), hals = new THREE.CylinderGeometry(0.016, 0.03, 0.12, 8);
    for (const y of [1.75, 2.2, 2.65]) {
      box(4.2, 0.05, 0.26, 0, y, -D / 2 + 0.15);
      for (let i = 0; i < 20; i++) { const x = -1.95 + i * 0.205, f = farben[(i * 3 + Math.round(y * 4)) % 5]; teil(flasche, f, x, y + 0.155, -D / 2 + 0.15); teil(hals, f, x, y + 0.345, -D / 2 + 0.15); }
    }
    box(4.4, 0.06, 1.0, 0, 1.08, counterZ);
    teil(new THREE.CylinderGeometry(0.05, 0.07, 0.45, 12), messing, 1.2, 1.33, counterZ);
    box(0.4, 0.09, 0.1, 1.2, 1.55, counterZ, messing);
    for (const x of [1.07, 1.2, 1.33]) box(0.03, 0.16, 0.03, x, 1.66, counterZ + 0.03);
    for (const x of [0.6, 0.78, -1.3]) { teil(new THREE.CylinderGeometry(0.045, 0.038, 0.17, 12), bier, x, 1.195, counterZ + 0.2); teil(new THREE.CylinderGeometry(0.047, 0.045, 0.04, 12), schaum, x, 1.3, counterZ + 0.2); }
    for (const x of [-1.6, -0.8, 0.8, 1.6]) { teil(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 16), holz, x, 0.76, counterZ + 0.85); teil(new THREE.CylinderGeometry(0.03, 0.16, 0.74, 10), messing, x, 0.37, counterZ + 0.85); }
  }

  function baueBaeckerei(sc, D, counterZ) {
    const glas = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.42, 0.7),
      new THREE.MeshStandardMaterial({ color: '#dff3ff', transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
    glas.position.set(0, 1.05 + 0.21, counterZ);
    sc.add(glas);
    const broetchen = new THREE.SphereGeometry(0.065, 12, 8);
    const kruste = _mat('#cf9550', { roughness: 0.75 });
    const dunkel = _mat('#9a5a26', { roughness: 0.8 });
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 9; i++) {
        const b = new THREE.Mesh(broetchen, r === 1 && i % 3 === 0 ? dunkel : kruste);
        b.scale.set(1.35, 0.7, 1.0);
        b.position.set(-1.68 + i * 0.42, 1.1, counterZ - 0.2 + r * 0.2);
        sc.add(b);
      }
    }
    const holz = _mat('#8a5a34', { roughness: 0.7 });
    const rueck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.0, 0.04), holz);
    rueck.position.set(0, 1.1, -D / 2 + 0.03);
    sc.add(rueck);
    const laib = new THREE.SphereGeometry(0.1, 14, 10);
    for (const y of [0.5, 1.1, 1.7]) {
      const brett = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.04, 0.4), holz);
      brett.position.set(0, y, -D / 2 + 0.22);
      sc.add(brett);
      for (let i = 0; i < 8; i++) {
        const l = new THREE.Mesh(laib, i % 2 ? dunkel : kruste);
        l.scale.set(2.0, 0.85, 1.1);
        l.position.set(-1.6 + i * 0.46, y + 0.1, -D / 2 + 0.24);
        sc.add(l);
      }
    }
  }

  function buildInteriorRoom(kind, shopName, menu = null) {
    animObjects = [];
    animMixers = [];
    previewFlyer = null;
    billiard = null;
    scoreBoard = null;

    const sc = new THREE.Scene();
    sc.background = new THREE.Color(kind === 'billiard' ? '#1a2420' : '#1b222c');
    sc.add(new THREE.HemisphereLight('#fff6e8', '#4a4036', 1.45));
    const roomLight = new THREE.PointLight('#fff4df', kind === 'billiard' ? 2.4 : 2.0, 18, 1.1);
    roomLight.position.set(0, 3.05, -0.4);
    sc.add(roomLight);
    const dir = new THREE.DirectionalLight('#fff2da', 0.95);
    dir.position.set(2, 3.6, 3);
    sc.add(dir);

    const W = 11, D = 9, H = 3.8;
    const floorColors = { clothes: '#c9bba5', food: '#a87d56', pharmacy: '#dce6ec', billiard: '#3a2a20', vehicles: '#303640', bank: '#222e3c' };
    const wallColors = { clothes: '#f2ede4', food: '#f5e1c3', pharmacy: '#f4f9fb', billiard: '#2f4538', vehicles: '#28313d', bank: '#e7eef4' };

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ color: floorColors[kind] || '#c8c4bc', roughness: 0.75 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    sc.add(floor);

    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({
        color: kind === 'billiard' ? '#243029' : '#ebe7df',
        emissive: kind === 'billiard' ? '#131d17' : '#3a342c',
        roughness: 0.9,
      }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = H;
    sc.add(ceil);

    const wallMat = new THREE.MeshStandardMaterial({ color: wallColors[kind] || '#ece8e0', roughness: 0.85 });
    const makeWall = (w, h, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      sc.add(m);
    };
    makeWall(W, H, 0, H / 2, -D / 2, 0);
    makeWall(W, H, 0, H / 2, D / 2, Math.PI);
    makeWall(D, H, -W / 2, H / 2, 0, Math.PI / 2);
    makeWall(D, H, W / 2, H / 2, 0, -Math.PI / 2);

    // Ausgangstür hinten (+Z)
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.4, 0.14),
      new THREE.MeshStandardMaterial({ color: '#3b4d5e', roughness: 0.45 }),
    );
    door.position.set(0, 1.2, D / 2 - 0.08);
    const exitPad = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.75, 20),
      new THREE.MeshBasicMaterial({ color: '#4eff9e', side: THREE.DoubleSide }),
    );
    exitPad.rotation.x = -Math.PI / 2;
    exitPad.position.set(0, 0.02, D / 2 - 1.0);
    sc.add(door, exitPad);

    // Tresen (außer in Billardhalle, dort links seitlich)
    const counterX = kind === 'billiard' ? -3.4 : 0;
    const counterZ = kind === 'billiard' ? -2.8 : -2.6;
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(kind === 'billiard' ? 2.4 : 4.2, 1.05, 0.85),
      new THREE.MeshStandardMaterial({ color: kind === 'pharmacy' ? '#eef5f7' : '#5e3c26', roughness: 0.5 }),
    );
    counter.position.set(counterX, 0.52, counterZ);
    sc.add(counter);

    const npcSlot = new THREE.Group();
    npcSlot.position.set(counterX, 0, counterZ - 0.72);
    if (kind === 'billiard') npcSlot.rotation.y = 0.55;
    sc.add(npcSlot);
    attachDancerNpc(npcSlot, sc, kind === 'pharmacy' || menu === 'baecker' ? '#e8f4f8' : kind === 'food' ? '#d93c28' : '#2a628f');

    // Ladenspezifische Einrichtung
    if (kind === 'food') {
      const art = FOOD_MENUS[menu] ? menu : 'doener';
      // Döner gibt es beim Grill und bei Wok Mei: rotierender Dönerspieß hinter der Theke
      if (art !== 'baecker' && art !== 'kneipe') {
        const skewer = new THREE.Group();
        skewer.position.set(-1.3, 1.55, -3.5);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 8), new THREE.MeshStandardMaterial({ color: '#ccc', metalness: 0.8 }));
        const meat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 14), new THREE.MeshStandardMaterial({ color: '#7a4526', roughness: 0.7 }));
        meat.rotation.x = Math.PI;
        const grillGlow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.45), new THREE.MeshBasicMaterial({ color: '#ff6020' }));
        skewer.add(rod, meat);
        sc.add(skewer, grillGlow);
        grillGlow.position.set(-1.72, 1.55, -3.5);
        animObjects.push({ obj: skewer, spinY: 1.6 });
      }
      if (art === 'doener') baueKuehlschrank(sc, 4.85, -3.3);
      if (art === 'wok') baueWok(sc, D, H);
      if (art === 'kneipe') baueKneipe(sc, D, H, counterZ);
      if (art === 'baecker') baueBaeckerei(sc, D, counterZ);

      for (const tx of [-3.4, 3.4]) {
        const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 16), new THREE.MeshStandardMaterial({ color: '#d8b48a' }));
        tbl.position.set(tx, 0.75, 0.8);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.75, 10), new THREE.MeshStandardMaterial({ color: '#222' }));
        leg.position.set(tx, 0.37, 0.8);
        sc.add(tbl, leg);
      }
    } else if (kind === 'pharmacy') {
      const green = new THREE.MeshBasicMaterial({ color: '#2bd97a' });
      const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.26, 0.08), green);
      const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.9, 0.08), green);
      cross1.position.set(0, 2.55, -D / 2 + 0.08);
      cross2.position.set(0, 2.55, -D / 2 + 0.08);
      sc.add(cross1, cross2);
      // Medikamenten-Regal
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.0, 0.35), new THREE.MeshStandardMaterial({ color: '#dfe8ec' }));
      shelf.position.set(0, 1.1, -D / 2 + 0.25);
      sc.add(shelf);
      const boxCols = ['#2bd97a', '#4fd2ff', '#ff7b7b', '#ffd24a'];
      for (let i = 0; i < 12; i++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.28, 0.18),
          new THREE.MeshStandardMaterial({ color: boxCols[i % boxCols.length] }),
        );
        box.position.set(-1.5 + (i % 6) * 0.58, 1.05 + Math.floor(i / 6) * 0.55, -D / 2 + 0.45);
        sc.add(box);
      }
    } else if (kind === 'clothes') {
      // Kleiderständer links & rechts + Live-3D-Avatar auf Podest!
      const rackMat = new THREE.MeshStandardMaterial({ color: '#bfc6ce', metalness: 0.8, roughness: 0.2 });
      const shirtCols = ['#e23b2e', '#2b7fff', '#39a85b', '#f3b72f', '#262b33', '#eef3f8'];
      for (const rx of [-3.4, 3.4]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 8), rackMat);
        bar.rotation.x = Math.PI / 2;
        bar.position.set(rx, 1.45, 0.4);
        sc.add(bar);
        for (let k = 0; k < 4; k++) {
          const shirt = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.65, 0.42),
            new THREE.MeshStandardMaterial({ color: shirtCols[(k + (rx > 0 ? 3 : 0)) % shirtCols.length] }),
          );
          shirt.position.set(rx, 1.08, -0.5 + k * 0.6);
          sc.add(shirt);
        }
      }
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.95, 0.16, 24),
        new THREE.MeshStandardMaterial({ color: '#2b3442', roughness: 0.3, metalness: 0.4 }),
      );
      pod.position.set(-1.4, 0.08, 0.2);
      sc.add(pod);
      const tmpl = getFlyerTemplate?.();
      if (tmpl) {
        const f = createFlyer(tmpl, 'soldat');
        f.g.position.set(-1.4, 0.16, 0.2);
        f.g.rotation.y = 0.45;
        applyOutfitToFlyer(f.model, profile.outfit);
        sc.add(f.g);
        previewFlyer = f;
        animObjects.push({ obj: f.g, spinY: 0.65 });
      }
    } else if (kind === 'vehicles') {
      const podMat = new THREE.MeshStandardMaterial({ color: '#1b222c', roughness: 0.35, metalness: 0.5 });
      const spots = [
        { x: -3.5, z: 0.7, r: 1.0, model: buildBikeModel({ renderer }), s: 0.9 },
        { x: -1.35, z: -0.5, r: 1.15, model: buildMotoModel('#e64227'), s: 0.92 },
        { x: 1.25, z: -0.6, r: 1.75, model: buildCarModel('#d81e18', { renderer }), s: 0.65 },
        { x: 3.6, z: 0.75, r: 1.45, model: buildSleighModel({ renderer }), s: 0.58 },
      ];
      spots.forEach((sp, idx) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(sp.r, sp.r * 1.07, 0.14, 24), podMat);
        p.position.set(sp.x, 0.07, sp.z);
        sp.model.root.position.set(sp.x, 0.14, sp.z);
        sp.model.root.scale.setScalar(sp.s);
        sc.add(p, sp.model.root);
        animObjects.push({ obj: sp.model.root, spinY: idx % 2 === 0 ? 0.5 : -0.45 });
      });
    } else if (kind === 'bank') {
      // Bank-Tresen mit Schutzscheibe & Stahltresor hinten
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(4.0, 1.0, 0.06),
        new THREE.MeshPhysicalMaterial({ color: '#c4e6ff', roughness: 0.1, transparent: true, opacity: 0.45 }),
      );
      glass.position.set(0, 1.55, -2.25);
      const vault = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.15, 0.25, 28),
        new THREE.MeshStandardMaterial({ color: '#7b8794', metalness: 0.85, roughness: 0.28 }),
      );
      vault.rotation.x = Math.PI / 2;
      vault.position.set(3.2, 1.55, -D / 2 + 0.12);
      const wheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.05, 10, 24),
        new THREE.MeshStandardMaterial({ color: '#ffd24a', metalness: 0.9, roughness: 0.2 }),
      );
      wheel.position.set(3.2, 1.55, -D / 2 + 0.26);
      sc.add(glass, vault, wheel);
      animObjects.push({ obj: wheel, spinY: 0 });
    } else if (kind === 'billiard') {
      // Bestenliste als Kreidetafel an der Rückwand, rechts vom Tresen (frei von Tresen und Bedienung)
      scoreBoard = createScoreBoard(sc, { x: 1.9, y: 2.0, z: -D / 2 + 0.035, w: 3.0, h: 1.8 });
      billiard = createBilliardTable(sc, {
        onShotEnd: ({ text, potted }) => {
          const coins = potted.length * 20;
          if (coins) profile.addCoins(coins);
          if (text) onToast?.(`🎱 ${text}${coins ? ` +${coins} 🪙` : ''}`);
        },
        onGameOver: (r) => {
          profile.addCoins(100);
          audio?.pickup?.();
          if (r.mode === 'solo') {
            const res = recordSolo(r.name, r.shots);
            profile.bumpStat('billiardWins', 1);
            scoreBoard?.refresh({ list: 'solo', name: r.name });
            onToast?.(`🏆 ${r.name} räumt den Tisch in ${r.shots} Stößen ab! `
              + `${res.improved ? `Bestenliste: Platz ${res.rank}` : `Dein Bestwert bleibt ${res.best} Stöße`} · +100 🪙`);
          } else {
            const rank = recordDuo(r.winner, r.loser);
            if (r.winnerIndex === 0) profile.bumpStat('billiardWins', 1);
            scoreBoard?.refresh({ list: 'duo', name: r.winner });
            onToast?.(`${r.text} Bestenliste: Platz ${rank} · +100 🪙`);
          }
        },
        onSound: (evt) => {
          if (evt === 'pocket') audio?.pickup?.();
          else if (evt === 'shoot' || evt === 'clack') audio?.play?.('hit_metal', { volume: 0.45, pitch: 1.4 });
          else if (evt === 'rail') audio?.play?.('hit_metal', { volume: 0.2, pitch: 0.9 });
        },
        onHudUpdate: updateBilliardHud,
      });
      billiard.newGame({ mode: 'solo', names: savedBilliardNames() });
    }

    return sc;
  }

  /** Link auf die echte Seite des Ladens im neuen Tab (angebote.js), sonst nichts. */
  function angebotLink(name) {
    const a = ladenAngebot(name);
    return a ? `<a class="sp-angebot" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${a.icon} ${esc(a.name)}: ${esc(a.was)} ↗</a>` : '';
  }

  function renderPanel() {
    if (!panel || !active) return;
    const { shop, kind } = active;
    const header = `
      <div class="sp-head">
        <div>
          <div class="sp-title">${active.icon} ${shop.name}</div>
          <div class="sp-sub">🪙 ${profile.coins} Coins · ❤️ ${Math.round(profile.hp)} · 🛡️ ${Math.round(profile.armor)}</div>
        </div>
        <button type="button" class="sp-buy" id="spExitBtn">🚪 Raus [F]</button>
      </div>${angebotLink(shop.name)}`;

    let body = '';
    if (kind === 'food' || kind === 'pharmacy') {
      const items = kind === 'food' ? (FOOD_MENUS[active.menu] || FOOD_MENUS.doener) : PHARMACY_MENU;
      body = `<div class="sp-list">${items.map((it) => `
        <div class="sp-item">
          <div class="sp-item-info">
            <span class="sp-item-name">${it.name}</span>
            <span class="sp-item-desc">${it.desc}</span>
          </div>
          <button type="button" class="sp-buy" data-consumable="${it.id}">${it.price} 🪙</button>
        </div>`).join('')}</div>`;
    } else if (kind === 'clothes') {
      const cats = [
        ['suit', 'Anzug'],
        ['visor', 'Visier'],
        ['hat', 'Kopf'],
        ['glasses', 'Brille'],
        ['cape', 'Umhang'],
      ];
      const tabs = `<div class="sp-tabs">${cats.map(([k, lbl]) =>
        `<button type="button" class="sp-tab${shopTab === k ? ' on' : ''}" data-tab="${k}">${lbl}</button>`).join('')}</div>`;
      const list = OUTFIT_CATALOG[shopTab] || [];
      const rows = list.map((it) => {
        const owned = profile.ownsItem(it.id);
        const equipped = profile.outfit[shopTab] === it.id;
        const lbl = equipped ? '✓ Angezogen' : owned ? 'Anziehen' : `${it.price} 🪙`;
        return `
          <div class="sp-item">
            <div class="sp-item-info">
              <span class="sp-item-name">${it.color ? `<span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${it.color};border:1px solid #fff;margin-right:6px;vertical-align:middle"></span>` : ''}${it.name}</span>
              <span class="sp-item-desc">${equipped ? 'Aktiv an deinem Avatar' : owned ? 'Bereits in deinem Schrank' : 'Im Laden kaufen'}</span>
            </div>
            <button type="button" class="sp-buy${equipped ? ' eq' : ''}" data-outfit="${shopTab}:${it.id}">${lbl}</button>
          </div>`;
      }).join('');
      body = `${tabs}<div class="sp-list">${rows}</div>`;
    } else if (kind === 'vehicles') {
      const rows = VEHICLE_CATALOG.map((v) => {
        const owned = profile.ownsVehicle(v.id);
        const eq = profile.activeVehicle === v.id;
        const lbl = eq ? '✓ Aktiv' : owned ? 'Auswählen' : `${v.price} 🪙`;
        return `
          <div class="sp-item">
            <div class="sp-item-info">
              <span class="sp-item-name">${v.icon} ${v.name}</span>
              <span class="sp-item-desc">${v.desc}</span>
            </div>
            <button type="button" class="sp-buy${eq ? ' eq' : ''}" data-veh="${v.id}">${lbl}</button>
          </div>`;
      }).join('');
      body = `<div class="sp-list">${rows}</div>`;
    } else if (kind === 'bank') {
      const bankTitle = shop.name.includes('Sparkasse') ? 'Kreissparkasse Much' : 'VR-Bank Rhein-Sieg';
      const curProv = profile.bankProvider;
      body = `
        <div class="sp-item" style="background:rgba(30,52,72,0.55);border-color:rgba(108,227,255,0.45)">
          <div class="sp-item-info">
            <span class="sp-item-name">🏦 Konto bei: ${curProv === 'sparkasse' ? 'Kreissparkasse' : 'VR-Bank Rhein-Sieg'}</span>
            <span class="sp-item-desc">Bargeld: <b>${profile.coins} 🪙</b> · Bankkonto (gesichert): <b style="color:#6ce3ff">${profile.bankBalance} 🪙</b></span>
          </div>
          <button type="button" class="sp-buy" id="spBankSwitch">${bankTitle.includes('Sparkasse') ? 'Zur Sparkasse wechseln' : 'Zur VR-Bank wechseln'}</button>
        </div>
        <div class="sp-list">
          <div class="sp-item">
            <div class="sp-item-info"><span class="sp-item-name">💵 Geld einzahlen &amp; sichern</span><span class="sp-item-desc">Schützt verdiente Coins im Bankkonto</span></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="sp-buy" data-bank="dep:100">+100</button>
              <button type="button" class="sp-buy" data-bank="dep:500">+500</button>
              <button type="button" class="sp-buy" data-bank="dep:all">Alles</button>
            </div>
          </div>
          <div class="sp-item">
            <div class="sp-item-info"><span class="sp-item-name">🏧 Geld abheben</span><span class="sp-item-desc">Als Bargeld mitnehmen zum Einkaufen</span></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="sp-buy" data-bank="wit:100">100 🪙</button>
              <button type="button" class="sp-buy" data-bank="wit:500">500 🪙</button>
              <button type="button" class="sp-buy" data-bank="wit:all">Alles</button>
            </div>
          </div>
        </div>`;
    } else if (kind === 'billiard') {
      const [n1, n2] = savedBilliardNames();
      const laeuft = billiard?.started;
      body = `
        <div class="sp-item">
          <div class="sp-item-info">
            <span class="sp-item-name">🎱 8-Ball mit allen 15 Kugeln</span>
            <span class="sp-item-desc"><b>Allein:</b> alle Kugeln mit möglichst wenig Stößen abräumen, die 8 zuletzt.
              <b>Zu zweit:</b> Volle gegen Halbe – wer seine Kugeln und danach die 8 versenkt, gewinnt.</span>
          </div>
        </div>
        <div class="sp-names">
          <label>Spieler 1<input type="text" id="spBName1" maxlength="16" autocomplete="off" value="${esc(n1)}"></label>
          <label>Spieler 2<input type="text" id="spBName2" maxlength="16" autocomplete="off" value="${esc(n2)}"></label>
        </div>
        <div class="sp-foot">
          <button type="button" class="sp-buy" id="spBSolo">🎯 Allein spielen</button>
          <button type="button" class="sp-buy" id="spBDuo">👥 Zu zweit spielen</button>
        </div>
        ${laeuft ? `<button type="button" class="sp-buy" id="spStartBilliardBtn">▶ Laufendes Spiel weiterspielen [F]</button>` : ''}
        <div style="font-size:12px;color:var(--muted);line-height:1.45">
          Zielen mit <b>A/D</b> oder Maus ziehen (<b>Shift</b> = fein), <b>W/S</b> Stoßkraft, <b>Leertaste</b> stößt.
          Nach einem Foul hat der Gegner die Weiße in der Hand und legt sie frei hin.
          +20 🪙 je versenkter Kugel, +100 🪙 fürs Abräumen oder den Sieg.
          Die Bestenliste hängt an der Wand.
        </div>`;
    }

    panel.innerHTML = `${header}${body}`;
    panel.style.display = 'flex';

    panel.querySelector('#spExitBtn')?.addEventListener('click', () => exit());
    panel.querySelector('#spStartBilliardBtn')?.addEventListener('click', () => startBilliard());
    const startNewBilliard = (mode) => {
      const n1 = cleanName(panel.querySelector('#spBName1')?.value, 'Spieler 1');
      const n2 = cleanName(panel.querySelector('#spBName2')?.value, 'Spieler 2');
      if (mode === 'duo' && n1.toLowerCase() === n2.toLowerCase()) {
        onToast?.('Bitte für Spieler 1 und Spieler 2 verschiedene Namen eintragen.');
        return;
      }
      try {
        localStorage.setItem('fm.billiard.p1', n1);
        localStorage.setItem('fm.billiard.p2', n2);
      } catch { /* kein Speicher */ }
      billiard?.newGame({ mode, names: [n1, n2] });
      startBilliard();
      onToast?.(mode === 'duo' ? `🎱 ${n1} gegen ${n2} – ${n1} stößt an!` : `🎯 ${n1} räumt allein ab – viel Erfolg!`);
    };
    panel.querySelector('#spBSolo')?.addEventListener('click', () => startNewBilliard('solo'));
    panel.querySelector('#spBDuo')?.addEventListener('click', () => startNewBilliard('duo'));
    panel.querySelector('#spBankSwitch')?.addEventListener('click', () => {
      profile.setBankProvider?.(profile.bankProvider === 'sparkasse' ? 'vrbank' : 'sparkasse');
      audio?.pickup?.();
      renderPanel();
    });
    panel.querySelectorAll('[data-bank]').forEach((b) => b.addEventListener('click', () => {
      const [op, raw] = b.dataset.bank.split(':');
      const val = raw === 'all' ? 'all' : Number(raw);
      const res = op === 'dep' ? profile.deposit?.(val) : profile.withdraw?.(val);
      if (!res?.ok) { onToast?.(res?.reason || 'Aktion nicht möglich'); return; }
      audio?.pickup?.();
      onProfileApplied?.();
      onToast?.(op === 'dep' ? `🏦 +${res.amount} 🪙 im Konto gesichert!` : `💵 ${res.amount} 🪙 abgehoben!`);
      renderPanel();
    }));
    panel.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      shopTab = b.dataset.tab;
      renderPanel();
    }));
    panel.querySelectorAll('[data-consumable]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.consumable;
      const item = [...Object.values(FOOD_MENUS).flat(), ...PHARMACY_MENU].find((x) => x.id === id);
      if (!item) return;
      if (!profile.spendCoins(item.price)) {
        onToast?.(`Nicht genug Coins (fehlen ${item.price - profile.coins} 🪙)`);
        return;
      }
      profile.heal(item.hp, item.armor);
      audio?.pickup?.();
      onToast?.(`${item.name} gekauft! ❤️ ${Math.round(profile.hp)} · 🛡️ ${Math.round(profile.armor)}`);
      onProfileApplied?.();
      renderPanel();
    }));
    panel.querySelectorAll('[data-outfit]').forEach((b) => b.addEventListener('click', () => {
      const [cat, id] = b.dataset.outfit.split(':');
      const res = profile.buyOrEquipOutfit(cat, id);
      if (!res.ok) {
        onToast?.(res.reason);
        return;
      }
      if (previewFlyer) applyOutfitToFlyer(previewFlyer.model, profile.outfit);
      onProfileApplied?.();
      audio?.pickup?.();
      onToast?.(`👕 ${res.item.name} ausgerüstet!`);
      renderPanel();
    }));
    panel.querySelectorAll('[data-veh]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.veh;
      const res = profile.buyVehicle(id);
      if (!res.ok) {
        onToast?.(res.reason);
        return;
      }
      audio?.pickup?.();
      onVehicleSelected?.(id);
      onToast?.(`Fahrzeug gewählt!`);
      renderPanel();
    }));
  }

  function startBilliard() {
    if (!billiard || billiard.playing) return;
    document.activeElement?.blur?.();   // sonst löst die Leertaste den zuletzt geklickten Knopf noch einmal aus
    billiard.setPlaying(true);
    if (panel) panel.style.display = 'none';
    if (bHud) bHud.style.display = 'flex';
  }

  function stopBilliard() {
    if (!billiard || !billiard.playing) return;
    billiard.setPlaying(false);
    if (bHud) bHud.style.display = 'none';
    if (active) renderPanel();
  }

  function enter(entrance, playerPos, playerYaw) {
    if (!entrance || active) return;
    const rule = { kind: entrance.kind, icon: entrance.icon, label: entrance.label, menu: entrance.menu };
    active = {
      shop: entrance.shop,
      name: entrance.shop.name,
      ...rule,
      exitPos: playerPos.clone(),
      exitYaw: playerYaw,
    };
    interiorScene = buildInteriorRoom(rule.kind, entrance.shop.name, rule.menu);
    intPos.set(0, 1.65, 2.7);
    intYaw = 0;
    intPitch = 0;
    dragging = false;
    profile.bumpStat('shopsVisited', 1);
    document.exitPointerLock?.();
    renderPanel();
    audio?.play?.('hit_metal', { volume: 0.35, pitch: 1.1 });
    onToast?.(`${rule.icon} Willkommen bei ${entrance.shop.name}!`);
  }

  function exit() {
    if (!active) return;
    stopBilliard();
    if (panel) panel.style.display = 'none';
    if (bHud) bHud.style.display = 'none';
    const back = { pos: active.exitPos, yaw: active.exitYaw };
    if (interiorScene) interiorScene.userData.disposed = true;
    for (const mx of animMixers) mx.stopAllAction();
    animMixers = [];
    active = null;
    interiorScene = null;
    previewFlyer = null;
    billiard = null;
    scoreBoard = null;
    dragging = false;
    onLeaveToStreet?.(back);
  }

  function update(dt, keys, cameraAspect) {
    // Außenwelt-Marker animieren
    const now = performance.now() * 0.003;
    for (const e of entrances) {
      e.ring.scale.setScalar(1 + 0.08 * Math.sin(now + e.x));
    }
    if (!active || !interiorScene) return;

    intCamera.aspect = cameraAspect;
    intCamera.updateProjectionMatrix();

    for (const a of animObjects) a.obj.rotation.y += (a.spinY ?? 0.5) * dt;
    for (const mx of animMixers) mx.update(dt);
    if (previewFlyer) previewFlyer.animate(dt, 'Hover', 'Hover', { lean: 0, sh: false, mg: false });

    if (billiard) {
      billiard.update(dt, billiard.playing ? intCamera : null, billiard.playing ? {
        left: !!(keys['KeyA'] || keys['ArrowLeft']),
        right: !!(keys['KeyD'] || keys['ArrowRight']),
        up: !!(keys['KeyW'] || keys['ArrowUp']),
        down: !!(keys['KeyS'] || keys['ArrowDown']),
        fine: !!(keys['ShiftLeft'] || keys['ShiftRight']),
        shootHeld: !!keys['Space'],
      } : null);
      if (billiard.playing) return;
    }

    // Im Laden laufen
    const spd = 3.8;
    const turn = (keys['ArrowLeft'] ? 1 : 0) - (keys['ArrowRight'] ? 1 : 0);
    intYaw += turn * 2.1 * dt;
    const fwdX = -Math.sin(intYaw), fwdZ = -Math.cos(intYaw);
    const rgtX = Math.cos(intYaw), rgtZ = -Math.sin(intYaw);
    let mx = 0, mz = 0;
    if (keys['KeyW'] || keys['ArrowUp']) { mx += fwdX; mz += fwdZ; }
    if (keys['KeyS'] || keys['ArrowDown']) { mx -= fwdX; mz -= fwdZ; }
    if (keys['KeyD']) { mx += rgtX; mz += rgtZ; }
    if (keys['KeyA']) { mx -= rgtX; mz -= rgtZ; }
    const len = Math.hypot(mx, mz);
    if (len > 0) {
      intPos.x += (mx / len) * spd * dt;
      intPos.z += (mz / len) * spd * dt;
    }
    intPos.x = THREE.MathUtils.clamp(intPos.x, -4.8, 4.8);
    intPos.z = THREE.MathUtils.clamp(intPos.z, -1.7, 3.6);
    intCamera.position.copy(intPos);
    intCamera.rotation.set(intPitch, intYaw, 0, 'YXZ');
  }

  function handleKey(code) {
    if (!active) return false;
    if (billiard?.playing) {
      if (code === 'Space') { billiard.shoot(); return true; }
      if (code === 'Escape' || code === 'KeyF') { stopBilliard(); return true; }
      return false;
    }
    if (code === 'KeyF') {
      // In der Billardhalle nahe am Tisch -> Billard starten, sonst Laden verlassen
      if (active.kind === 'billiard' && Math.hypot(intPos.x, intPos.z + 0.8) < 2.9 && intPos.z < 1.7) {
        startBilliard();
      } else {
        exit();
      }
      return true;
    }
    if (code === 'Escape') { exit(); return true; }
    return false;
  }

  function getInnerPrompt() {
    if (!active) return null;
    if (billiard?.playing) return null;
    if (active.kind === 'billiard' && Math.hypot(intPos.x, intPos.z + 0.8) < 2.9 && intPos.z < 1.7) {
      return { text: '🎱 [F] Billard spielen', action: () => startBilliard() };
    }
    if (intPos.z > 2.3) {
      return { text: '🚪 [F] Laden verlassen', action: () => exit() };
    }
    return null;
  }

  return {
    get active() { return !!active; },
    get activeShop() { return active; },
    get interiorScene() { return interiorScene; },
    get interiorCamera() { return intCamera; },
    get billiardPlaying() { return !!billiard?.playing; },
    get entranceCount() { return entrances.length; },
    get markersVisible() { return showShopMarkers; },
    setMarkersVisible,
    getMapPins() {
      return entrances
        .filter((e) => !e.isShopItem || showShopMarkers)
        .map((e) => ({
          x: e.x,
          z: e.z,
          icon: e.icon,
          label: e.shop.name,
          color: e.kind === 'bank' ? '#6ce3ff' : e.kind === 'billiard' ? '#4eff9e' : '#ffd24a',
        }));
    },
    setShops,
    clearMarkers,
    nearestEntrance,
    enter,
    exit,
    startBilliard,
    stopBilliard,
    handleKey,
    getInnerPrompt,
    update,
  };
}
