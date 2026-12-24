// Optionale Rundflüge (Event-Tafeln): farbige Durchflug-Tore & Himmelsringe.
// Startet ERST auf Wunsch über eine Event-Tafel (im freien Modus sind alle Tore/Säulen aus).
import * as THREE from 'three';
import { MUCH_TOWER } from './much-landmarks.js?v=4';

const PTS = 100;
const COINS_GATE = 50;
const BONUS_ALL = 400;
const BONUS_TIME = 750;
const GATE_W = 9.5;
const GATE_H = 7.2;

const towerTip = () => {
  const c = MUCH_TOWER.corners;
  const x = c.reduce((s, p) => s + p[0], 0) / c.length;
  const z = c.reduce((s, p) => s + p[1], 0) / c.length;
  return { x, z, y: MUCH_TOWER.apex + 0.6 };
};

export const RUNDFLUEGE = {
  much: [
    {
      id: 'ortskern',
      name: 'Blauer Ortskern-Rundflug',
      color: '#4fd2ff',
      badge: 'Blau · 8 Stationen',
      desc: 'Vom Rathaus entlang der Hauptstraße bis zur St. Martinus Kirche & Kirchturmspitze.',
      xp: 180,
      places: () => [
        { id: 'rathaus', name: 'Rathaus', x: 1.7, z: -103, r: 15, coins: 60 },
        { id: 'haus44', name: 'Haus 44', x: 98.5, z: -28.8, r: 14, coins: 50 },
        { id: 'fahrschule', name: 'Fahrschule Neukirchen', x: 85.9, z: -58.9, r: 11, coins: 50 },
        { id: 'hazal', name: 'Hazal Grill & Pizzeria', x: 210.1, z: -30.7, r: 12, coins: 50 },
        { id: 'touri', name: 'Tourist-Info', x: 225.9, z: -60.3, r: 12, coins: 50 },
        { id: 'brunnen', name: 'Kugelbrunnen', x: 365.5, z: -65.0, r: 12, coins: 50 },
        { id: 'kirche', name: 'Kirche St. Martinus', x: 388.5, z: -18.3, r: 16, coins: 60 },
        { id: 'turm', name: 'Kirchturmspitze', ...towerTip(), r: 7.5, tip: true, pts: 250, coins: 120 },
      ],
    },
    {
      id: 'einkauf',
      name: 'Grüne Einkaufs- & Schultour',
      color: '#4eff9e',
      badge: 'Grün · 7 Stationen',
      desc: 'Über die Schulstraße, Penny und Norma im Westen quer hinüber zu REWE & Aldi im Osten.',
      xp: 220,
      places: () => [
        { id: 'schule', name: 'Schulstraße / Schule', x: 73.5, z: 149, r: 14, coins: 60 },
        { id: 'nak', name: 'Neuapostolische Kirche', x: -21.5, z: 121.9, r: 12, coins: 50 },
        { id: 'penny', name: 'Penny-Markt', x: -458, z: 65, r: 16, coins: 65 },
        { id: 'norma', name: 'Norma-Markt', x: -526, z: 88, r: 16, coins: 65 },
        { id: 'sparkasse', name: 'Kreissparkasse', x: 343.1, z: -70.6, r: 14, coins: 55 },
        { id: 'rewe', name: 'REWE Dornseifer', x: 590, z: 65, r: 16, coins: 70 },
        { id: 'aldi', name: 'Aldi Süd', x: 632, z: 105, r: 16, coins: 75 },
      ],
    },
    {
      id: 'nordhoehen',
      name: 'Lila Nordhöhen & Kapellenflug',
      color: '#d57cff',
      badge: 'Lila · 6 Stationen',
      desc: 'Hinauf über die Schmerbachstraße zum Parkplatz Fatimakapelle und den höchsten Punkt im Norden.',
      xp: 260,
      places: () => [
        { id: 'vrbank', name: 'VR-Bank Rhein-Sieg', x: 374.4, z: -86.4, r: 14, coins: 55 },
        { id: 'fatima', name: 'Parkplatz Fatimakapelle', x: 366, z: -475, r: 18, coins: 75 },
        { id: 'schmerbach_ost', name: 'Schmerbachstraße Ost', x: 102, z: -429, r: 15, coins: 65 },
        { id: 'schmerbach_west', name: 'Schmerbachstraße West', x: -200, z: -466, r: 15, coins: 65 },
        { id: 'gipfel', name: 'Nord-Gipfel', peak: true, r: 10, pts: 180, coins: 110 },
        { id: 'rathaus_ziel', name: 'Rathaus-Anflug', x: 1.7, z: -103, r: 15, coins: 70 },
      ],
    },
  ],
};

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function snapToRoad(x, z, roads) {
  if (!roads || !roads.length) return { x, z, angle: 0, onRoad: false };
  let bestD2 = Infinity;
  let bx = x, bz = z, angle = 0;
  for (const r of roads) {
    const p = r.pts;
    if (!p || p.length < 4) continue;
    const bonus = r.main ? 0 : 12;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], cx = p[i + 2], cz = p[i + 3];
      const dx = cx - ax, dz = cz - az, ll = dx * dx + dz * dz;
      if (ll < 0.01) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ll));
      const px = ax + dx * t, pz = az + dz * t;
      const dist = Math.hypot(px - x, pz - z);
      if (dist + bonus < bestD2 && dist < 44) {
        bestD2 = dist + bonus;
        bx = px;
        bz = pz;
        angle = Math.atan2(dx, dz);
      }
    }
  }
  if (!Number.isFinite(bestD2)) return { x, z, angle: 0, onRoad: false };
  return { x: bx, z: bz, angle, onRoad: true };
}

export function createExplore({ scene, groundAt, banner, chime }) {
  let places = [], active = false, t = 0, done = false, hud = null;
  let curMapId = 'much';
  let curBounds = { x: 465, z: 270 };
  let curRoads = [];
  let activeRouteMeta = null;
  let gateGroup = null;
  const gateVisuals = [];
  const found = new Map();
  const prevPos = new THREE.Vector3();
  let hasPrev = false;

  function makeHud() {
    const el = document.createElement('div');
    el.id = 'exploreHud';
    el.innerHTML = '<div class="ex-compass"><span class="ex-arrow">➤</span><span class="ex-target"></span></div><div class="ex-stats"></div>';
    document.getElementById('hud')?.appendChild(el) || document.body.appendChild(el);
    return { el, arrow: el.querySelector('.ex-arrow'), target: el.querySelector('.ex-target'), stats: el.querySelector('.ex-stats') };
  }

  function clearGates() {
    if (!gateGroup) return;
    scene.remove(gateGroup);
    gateGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
    gateGroup = null;
    gateVisuals.length = 0;
  }

  function buildMarkers() {
    clearGates();
    if (!places.length) return;
    const routeCol = activeRouteMeta?.color || '#ffd24a';
    gateGroup = new THREE.Group();
    gateGroup.name = 'exploreGates';

    const pillarGeo = new THREE.CylinderGeometry(0.32, 0.42, GATE_H, 10);
    const capGeo = new THREE.BoxGeometry(GATE_W + 1.0, 0.7, 0.9);
    const beaconGeo = new THREE.CylinderGeometry(0.18, 0.55, 22, 10, 1, true);
    const portalGeo = new THREE.PlaneGeometry(GATE_W - 0.6, GATE_H - 0.5);
    const hoopGeo = new THREE.TorusGeometry(4.8, 0.35, 10, 28);
    const hoopFillGeo = new THREE.CircleGeometry(4.5, 24);

    places.forEach((p) => {
      const g = new THREE.Group();
      const isAir = !!(p.tip || p.peak);
      let portalMat = null;

      if (isAir) {
        const yPos = p.tip ? p.y + 1.5 : groundAt(p.x, p.z) + 12;
        p.gateY = yPos;
        const ringMat = new THREE.MeshBasicMaterial({ color: routeCol, fog: false });
        const ring = new THREE.Mesh(hoopGeo, ringMat);
        ring.raycast = () => {};
        portalMat = new THREE.MeshBasicMaterial({
          color: routeCol,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
        });
        const fill = new THREE.Mesh(hoopFillGeo, portalMat);
        fill.raycast = () => {};
        g.add(ring, fill);
        g.position.set(p.x, yPos, p.z);
        gateVisuals.push({ p, g, portalMat, isAir: true });
      } else {
        const gy = groundAt(p.x, p.z);
        p.gateY = gy;
        const postMat = new THREE.MeshStandardMaterial({
          color: routeCol,
          emissive: routeCol,
          emissiveIntensity: 0.42,
          roughness: 0.4,
          metalness: 0.3,
        });
        const topMat = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: routeCol,
          emissiveIntensity: 0.55,
          roughness: 0.35,
          metalness: 0.3,
        });
        const left = new THREE.Mesh(pillarGeo, postMat);
        left.position.set(-GATE_W / 2, GATE_H / 2, 0);
        const right = new THREE.Mesh(pillarGeo, postMat);
        right.position.set(GATE_W / 2, GATE_H / 2, 0);
        const top = new THREE.Mesh(capGeo, topMat);
        top.position.set(0, GATE_H + 0.25, 0);

        portalMat = new THREE.MeshBasicMaterial({
          color: routeCol,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
        });
        const portal = new THREE.Mesh(portalGeo, portalMat);
        portal.position.set(0, GATE_H / 2, 0);

        const beaconMat = new THREE.MeshBasicMaterial({
          color: routeCol,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
        });
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.set(0, GATE_H + 11, 0);

        for (const m of [left, right, top, portal, beacon]) m.raycast = () => {};
        g.add(left, right, top, portal, beacon);
        g.position.set(p.x, gy - 0.15, p.z);
        g.rotation.y = p.angle || 0;
        gateVisuals.push({ p, g, portalMat, isAir: false });
      }
      gateGroup.add(g);
    });

    scene.add(gateGroup);
    placeMarkers();
  }

  function placeMarkers() {
    for (const v of gateVisuals) {
      v.g.visible = active && !found.has(v.p.id);
    }
  }

  function peakOf(rand) {
    const bounds = rand.gipfel || rand;                // Much: der Gipfel der Rundflüge bleibt in der Ortsmitte (main.js, BIG_BOUND)
    const minX = bounds.minX ?? -bounds.x;
    const maxX = bounds.maxX ?? bounds.x;
    const minZ = bounds.minZ ?? -bounds.z;
    const maxZ = bounds.maxZ ?? bounds.z;
    let best = { x: 0, z: minZ + 60, y: -Infinity };
    for (let x = minX + 24; x <= maxX - 24; x += 10) {
      for (let z = minZ + 24; z <= maxZ - 24; z += 10) {
        const y = groundAt(x, z);
        if (y > best.y) best = { x, z, y };
      }
    }
    return best;
  }

  function prepareRoute(routeId) {
    const list = RUNDFLUEGE[curMapId] || [];
    const route = list.find((r) => r.id === routeId) || list[0] || null;
    activeRouteMeta = route;
    places = route ? route.places().map((p) => ({ ...p })) : [];
    for (const p of places) {
      if (p.peak) Object.assign(p, peakOf(curBounds));
      else if (!p.tip) {
        const snapped = snapToRoad(p.x, p.z, curRoads);
        p.x = snapped.x;
        p.z = snapped.z;
        p.angle = snapped.angle;
      }
    }
    hud ||= makeHud();
    buildMarkers();
  }

  const score = () => {
    let s = 0;
    for (const p of places) if (found.has(p.id)) s += p.pts || PTS;
    return s;
  };

  function finishBonus() {
    return BONUS_ALL + Math.max(0, Math.round(BONUS_TIME - t));
  }

  function discover(p, by) {
    if (found.has(p.id)) return false;
    found.set(p.id, by || '');
    placeMarkers();
    const pts = p.pts || PTS;
    const coins = by ? 0 : (p.coins || COINS_GATE);
    banner?.(by
      ? `${by}: ${p.name.toUpperCase()} +${pts}`
      : `TOR: ${p.name.toUpperCase()} +${pts} (+${coins} 🪙)`);
    chime?.();
    if (found.size === places.length && !done) {
      done = true;
      setTimeout(() => api.onComplete?.(activeRouteMeta), 1200);
    }
    return true;
  }

  function checkGatePass(p, pos) {
    if (p.tip || p.peak) {
      const targetY = p.gateY ?? p.y ?? groundAt(p.x, p.z) + 12;
      return Math.hypot(pos.x - p.x, pos.y - targetY, pos.z - p.z) <= (p.r || 8);
    }
    const ca = Math.cos(p.angle || 0), sa = Math.sin(p.angle || 0);
    const toLocal = (pt) => {
      const dx = pt.x - p.x, dz = pt.z - p.z;
      return { lx: dx * ca - dz * sa, lz: dx * sa + dz * ca, ly: pt.y - (p.gateY ?? groundAt(p.x, p.z)) };
    };
    const cur = toLocal(pos);
    const halfW = GATE_W * 0.55;
    if (cur.ly < -1.5 || cur.ly > GATE_H + 3.0) return false;
    if (Math.abs(cur.lx) <= halfW && Math.abs(cur.lz) <= 2.4) return true;
    if (hasPrev) {
      const prv = toLocal(prevPos);
      if ((prv.lz <= 0 && cur.lz >= 0) || (prv.lz >= 0 && cur.lz <= 0)) {
        const denom = Math.abs(cur.lz - prv.lz) || 1;
        const f = Math.abs(prv.lz) / denom;
        const hitX = prv.lx + (cur.lx - prv.lx) * f;
        const hitY = prv.ly + (cur.ly - prv.ly) * f;
        if (Math.abs(hitX) <= halfW && hitY >= -1.5 && hitY <= GATE_H + 3.0) return true;
      }
    }
    return false;
  }

  const api = {
    onFound: null,
    onComplete: null,

    get active() { return active; },
    get hasPlaces() { return places.length > 0; },
    get activeRoute() { return activeRouteMeta; },
    get total() { return places.length; },
    get count() { return found.size; },
    get time() { return t; },
    get complete() { return done; },
    get score() { return score() + (done ? finishBonus() : 0); },

    routesForMap(mapId = curMapId) {
      return (RUNDFLUEGE[mapId] || []).map((r) => ({
        ...r,
        pts: r.places().map((p) => (p.peak ? peakOf(curBounds) : { x: p.x, z: p.z, name: p.name })),
      }));
    },
    getPlaces() {
      return places;
    },
    setup(mapId, bounds, roads = [], routeId = null) {
      curMapId = mapId;
      curBounds = bounds || { x: 465, z: 270 };
      curRoads = roads || [];
      active = false;
      found.clear();
      if (routeId) prepareRoute(routeId);
      else {
        places = [];
        activeRouteMeta = null;
        clearGates();
      }
      if (hud) hud.el.style.display = 'none';
    },
    start(routeId = null) {
      if (routeId || !places.length) prepareRoute(routeId || activeRouteMeta?.id);
      if (!places.length) return false;
      active = true; done = false; t = 0; found.clear(); hasPrev = false;
      hud ||= makeHud();
      hud.el.style.display = 'flex';
      placeMarkers();
      return true;
    },
    stop() {
      active = false; hasPrev = false;
      places = [];
      activeRouteMeta = null;
      if (hud) hud.el.style.display = 'none';
      clearGates();
    },
    forEachOpen(fn) { if (active) for (const p of places) if (!found.has(p.id)) fn(p); },
    markFound(id, by) {
      const p = places.find((x) => x.id === id);
      if (p && active) discover(p, by);
    },

    update(dt, pos, yaw) {
      if (!active) return;
      if (!done) t += dt;
      let near = null, nd = Infinity;
      const pulse = 0.2 + 0.12 * Math.sin(t * 4.5);
      for (const v of gateVisuals) {
        if (v.portalMat) v.portalMat.opacity = pulse;
        if (v.isAir && v.g.visible) v.g.rotation.y += dt * 0.7;
      }
      for (const p of places) {
        if (found.has(p.id)) continue;
        const d = Math.hypot(p.x - pos.x, p.z - pos.z);
        if (checkGatePass(p, pos)) {
          if (discover(p, '')) api.onFound?.(p);
          continue;
        }
        if (d < nd) { nd = d; near = p; }
      }
      prevPos.copy(pos);
      hasPrev = true;

      if (near) {
        const ang = Math.atan2(near.x - pos.x, -(near.z - pos.z)) + yaw;
        hud.arrow.style.transform = `rotate(${(ang * 180 / Math.PI - 90).toFixed(1)}deg)`;
        const kind = (near.tip || near.peak) ? 'Himmelsring' : 'Straßen-Tor';
        hud.target.textContent = `🎯 ${near.name} (${kind}) · ${nd < 1000 ? Math.round(nd) + ' m' : (nd / 1000).toFixed(1) + ' km'}`;
        hud.arrow.style.visibility = 'visible';
      } else {
        hud.arrow.style.visibility = 'hidden';
        hud.target.textContent = places.length ? 'Alle Tore durchflogen!' : 'Freie Fahrt';
      }
      const routeTitle = activeRouteMeta ? `${activeRouteMeta.name} · ` : '';
      hud.stats.textContent = places.length
        ? `${routeTitle}⛩️ ${found.size}/${places.length} · ${api.score.toLocaleString('de-DE')} Pkt · ⏱ ${fmtTime(t)}`
        : `⏱ ${fmtTime(t)}`;
    },
  };
  return api;
}
