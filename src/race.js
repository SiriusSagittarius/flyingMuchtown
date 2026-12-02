/**
 * Renn-Modus & Gesperrte Rennstrecken:
 * - much_sprint:  Hauptstraße Vollgas-Sprint (~460 m durch die Ladenzeile in Much)
 * - much_gp:      Much Orts-GP (~1,8 km gesperrter Rundkurs über Hauptstraße, Kirchplatz, Talstraße & Zeithstraße)
 * - much_overath: Gesperrte Überland-Rennstrecke Much -> Overath (~12 km echte Straßen & Hügel)
 */
import * as THREE from 'three';

export const RACE_TRACKS = [
  {
    id: 'much_sprint',
    mapId: 'much',
    name: 'Hauptstraße Vollgas-Sprint',
    badge: '460 m · Sprint',
    desc: 'Abgesperrte Hauptstraße vom Rathaus bis zur Kirche St. Martinus – ideal für Auto, Motorrad & Besen.',
    reward: 180,
    bonus: 90,
    parSec: 22,
    waypoints: [
      [12, -55.0],
      [64, -51.3],
      [118, -47.9],
      [185, -44.7],
      [236, -42.6],
      [290, -41.2],
      [345, -42.7],
      [385, -56.3],
      [435, -44.5],
    ],
  },
  {
    id: 'much_gp',
    mapId: 'much',
    name: 'Much Orts-GP (Gesperrt)',
    badge: '1,8 km · Rundkurs',
    desc: 'Großer gesperrter Stadtkurs durch Much: Hauptstraße → Kirchplatz → Talstraße → Zeithstraße → Ziel.',
    reward: 350,
    bonus: 160,
    parSec: 75,
    waypoints: [
      [38, -53.2],
      [109, -48.4],
      [185, -44.7],
      [260, -42.2],
      [344, -42.4],
      [385, -56.3],
      [445, -42.0],
      [433, 13.9],
      [397, 11.0],
      [355, -45.5],
      [236, -42.6],
      [118, -47.9],
      [63.9, -51.3],
      [49.2, 4.5],
      [45.1, 31.4],
      [-45, 28.5],
      [-148.6, 23.2],
      [-250.6, 19.5],
      [-318, 22.0],
      [-265.6, -69.2],
      [-146.2, -64.1],
      [-44.1, -58.5],
      [38, -53.2],
    ],
  },
  {
    id: 'much_nord_ost',
    mapId: 'much',
    name: 'Much City Großer Preis (Norma → Fatima → Aldi)',
    badge: '2,9 km · Panorama-Kurs',
    desc: 'Über die erweiterten Grenzen von Much City: Penny/Norma → Schmerbachstraße → Fatimakapelle → REWE/Aldi → Hauptstraße!',
    reward: 520,
    bonus: 240,
    parSec: 110,
    waypoints: [
      [-455, 68],
      [-520, 92],
      [-340, -160],
      [-205, -460],
      [85, -420],
      [365, -470],
      [460, -210],
      [590, 58],
      [625, 108],
      [365, -42],
      [180, -45],
      [-20, -56],
      [-300, -58],
      [-455, 68],
    ],
  },
  {
    id: 'much_overath',
    mapId: 'much_overath',
    name: 'Rennstrecke Much → Overath',
    badge: '12 km · Überland',
    desc: 'Komplett gesperrte B484/L312-Rennstrecke von Much Hauptstraße bis ins Ziel nach Overath.',
    reward: 800,
    bonus: 350,
    parSec: 320,
    waypoints: null, // kommt direkt aus track-level.js
  },
];

const GATE_W = 11.0;
const GATE_H = 7.5;

const fmtRaceTime = (s) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
};

export function createRaceManager({
  scene,
  groundAt,
  profile,
  audio,
  onBanner,
  onToast,
  onCoinsPopup,
  onFinish,
}) {
  const raceGroup = new THREE.Group();
  raceGroup.name = 'raceTrackObjects';
  scene.add(raceGroup);

  const hud = document.getElementById('raceHud');
  const hudName = document.getElementById('raceName');
  const hudCp = document.getElementById('raceCp');
  const hudTime = document.getElementById('raceTime');

  let active = null; // { track, cps, idx, time, countdown, lastBeep, finished, mode, samples, recAt, ghost, ghostMesh }
  const prevPos = new THREE.Vector3();
  let hasPrev = false;

  function makeGhostVisual() {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: '#3cf2ff', transparent: true, opacity: 0.48, wireframe: false, depthWrite: false });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.0, 6, 12), mat);
    body.position.y = 1.1;
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.95, 24),
      new THREE.MeshBasicMaterial({ color: '#80faff', transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.08;
    for (const m of [body, halo]) m.raycast = () => {};
    g.add(body, halo);
    return g;
  }

  function clearVisuals() {
    while (raceGroup.children.length) {
      const o = raceGroup.children[0];
      raceGroup.remove(o);
      o.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
          else c.material.dispose();
        }
      });
    }
  }

  function buildGates(cps, addStreetBarriers) {
    clearVisuals();
    const postGeo = new THREE.CylinderGeometry(0.35, 0.45, GATE_H, 10);
    const barGeo = new THREE.BoxGeometry(GATE_W + 1.0, 0.75, 0.9);
    const portalGeo = new THREE.PlaneGeometry(GATE_W - 0.6, GATE_H - 0.6);

    cps.forEach((cp, i) => {
      const g = new THREE.Group();
      const postMat = new THREE.MeshStandardMaterial({ color: '#ff4b3a', emissive: '#551008', roughness: 0.4 });
      const topMat = new THREE.MeshStandardMaterial({ color: '#ffd24a', emissive: '#553a00', roughness: 0.35 });
      const portalMat = new THREE.MeshBasicMaterial({
        color: i === cps.length - 1 ? '#7ef0c0' : '#4fd2ff',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      });

      const left = new THREE.Mesh(postGeo, postMat);
      left.position.set(-GATE_W / 2, GATE_H / 2, 0);
      const right = new THREE.Mesh(postGeo, postMat);
      right.position.set(GATE_W / 2, GATE_H / 2, 0);
      const top = new THREE.Mesh(barGeo, topMat);
      top.position.set(0, GATE_H + 0.3, 0);
      const portal = new THREE.Mesh(portalGeo, portalMat);
      portal.position.set(0, GATE_H / 2, 0);

      for (const m of [left, right, top, portal]) m.raycast = () => {};
      g.add(left, right, top, portal);
      g.position.set(cp.x, cp.y - 0.1, cp.z);
      g.rotation.y = cp.angle;
      raceGroup.add(g);
      cp.group = g;
      cp.portalMat = portalMat;
      cp.postMat = postMat;
    });

    // Für Orts-Rennstrecken in Much: rot-weiße Absperr-Pylone / Streckenbaken entlang der Straßenränder!
    if (addStreetBarriers && cps.length >= 2) {
      const coneGeo = new THREE.ConeGeometry(0.32, 0.95, 8);
      const coneMat = new THREE.MeshStandardMaterial({ color: '#ff5228', emissive: '#330a00', roughness: 0.5 });
      const stripeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const stripeGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.22, 8);
      const cones = [];
      for (let i = 0; i < cps.length - 1; i++) {
        const a = cps[i], b = cps[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
        if (len < 4) continue;
        const nx = -dz / len, nz = dx / len;
        for (let s = 10; s < len - 10; s += 16) {
          for (const side of [-1, 1]) {
            const x = a.x + (dx * s) / len + nx * 6.2 * side;
            const z = a.z + (dz * s) / len + nz * 6.2 * side;
            cones.push([x, groundAt(x, z), z]);
          }
        }
      }
      if (cones.length) {
        const imCone = new THREE.InstancedMesh(coneGeo, coneMat, cones.length);
        const imStripe = new THREE.InstancedMesh(stripeGeo, stripeMat, cones.length);
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
        cones.forEach(([x, y, z], idx) => {
          imCone.setMatrixAt(idx, m4.compose(v.set(x, y + 0.48, z), q, one));
          imStripe.setMatrixAt(idx, m4.compose(v.set(x, y + 0.55, z), q, one));
        });
        imCone.raycast = () => {}; imStripe.raycast = () => {};
        raceGroup.add(imCone, imStripe);
      }
    }
  }

  function updateGateHighlights() {
    if (!active) return;
    active.cps.forEach((cp, i) => {
      if (!cp.group) return;
      const done = i < active.idx;
      const current = i === active.idx;
      cp.group.visible = !done && (i <= active.idx + 3 || i === active.cps.length - 1);
      if (cp.portalMat) {
        cp.portalMat.color.set(current ? '#52ff99' : i === active.cps.length - 1 ? '#ffd24a' : '#4fd2ff');
        cp.portalMat.opacity = current ? 0.36 : 0.14;
      }
      if (cp.postMat) {
        cp.postMat.color.set(current ? '#38e882' : '#ff4b3a');
        cp.postMat.emissive.set(current ? '#126b36' : '#551008');
      }
    });
  }

  function start(trackId, customCheckpoints = null, customSpawn = null, opts = {}) {
    const track = RACE_TRACKS.find((t) => t.id === trackId);
    if (!track) return null;

    let cps;
    if (customCheckpoints && customCheckpoints.length) {
      cps = customCheckpoints.map((c) => ({ ...c }));
    } else if (track.waypoints) {
      const wps = track.waypoints;
      cps = [];
      for (let i = 1; i < wps.length; i++) {
        const prev = wps[i - 1], cur = wps[i];
        const next = wps[Math.min(wps.length - 1, i + 1)];
        const dx = (i < wps.length - 1 ? next[0] - prev[0] : cur[0] - prev[0]);
        const dz = (i < wps.length - 1 ? next[1] - prev[1] : cur[1] - prev[1]);
        cps.push({
          x: cur[0],
          y: groundAt(cur[0], cur[1]),
          z: cur[1],
          angle: Math.atan2(dx, dz),
          label: i === wps.length - 1 ? 'ZIEL' : `Tor ${i}`,
        });
      }
    } else {
      return null;
    }

    buildGates(cps, track.id !== 'much_overath');
    const raceMode = opts?.mode === 'position' ? 'position' : 'time';
    const ghostData = (opts?.withGhost !== false) ? profile.getGhost?.(track.id) : null;
    let ghostMesh = null;
    if (ghostData?.samples?.length >= 2) {
      ghostMesh = makeGhostVisual();
      raceGroup.add(ghostMesh);
    }
    active = {
      track,
      cps,
      idx: 0,
      time: 0,
      countdown: 2.6,
      lastBeep: 3,
      finished: false,
      mode: raceMode,
      samples: [],
      recAt: 0,
      ghost: ghostData,
      ghostMesh,
    };
    hasPrev = false;
    updateGateHighlights();
    if (hud) hud.style.display = 'flex';
    const modeTag = raceMode === 'position' ? 'Positionsrennen' : ghostMesh ? 'Zeit + Geist' : 'Zeitrennen';
    if (hudName) hudName.textContent = `🏁 ${track.name} (${modeTag})`;
    if (hudCp) hudCp.textContent = `Tor 0/${cps.length}`;
    if (hudTime) hudTime.textContent = 'START IN 3…';

    // Startposition & Blickrichtung zurückgeben (bei eigener Korridor-Strecke exakt den Korridor-Start verwenden)
    if (customSpawn && Number.isFinite(customSpawn.x) && Number.isFinite(customSpawn.z)) {
      return {
        x: customSpawn.x,
        z: customSpawn.z,
        yaw: Number.isFinite(customSpawn.yaw)
          ? customSpawn.yaw
          : Math.atan2(-(cps[0].x - customSpawn.x), -(cps[0].z - customSpawn.z)),
      };
    }
    const startPt = track.waypoints ? track.waypoints[0] : [cps[0].x, cps[0].z];
    const first = cps[0];
    const yaw = Math.atan2(-(first.x - startPt[0]), -(first.z - startPt[1]));
    return { x: startPt[0], z: startPt[1], yaw };
  }

  function stop() {
    active = null;
    hasPrev = false;
    clearVisuals();
    if (hud) hud.style.display = 'none';
  }

  function checkPass(cp, pos) {
    const ca = Math.cos(cp.angle), sa = Math.sin(cp.angle);
    const toLocal = (pt) => {
      const dx = pt.x - cp.x, dz = pt.z - cp.z;
      return { lx: dx * ca - dz * sa, lz: dx * sa + dz * ca, ly: pt.y - cp.y };
    };
    const cur = toLocal(pos);
    const hw = GATE_W * 0.65;
    if (cur.ly < -2 || cur.ly > GATE_H + 5) return false;
    if (Math.abs(cur.lx) <= hw && Math.abs(cur.lz) <= 3.0) return true;
    if (hasPrev) {
      const prv = toLocal(prevPos);
      if ((prv.lz <= 0 && cur.lz >= 0) || (prv.lz >= 0 && cur.lz <= 0)) {
        const denom = Math.abs(cur.lz - prv.lz) || 1;
        const f = Math.abs(prv.lz) / denom;
        const hx = prv.lx + (cur.lx - prv.lx) * f;
        const hy = prv.ly + (cur.ly - prv.ly) * f;
        if (Math.abs(hx) <= hw && hy >= -2 && hy <= GATE_H + 5) return true;
      }
    }
    return false;
  }

  function update(dt, pos) {
    if (!active) return null;
    if (active.countdown > 0) {
      active.countdown -= dt;
      const step = Math.ceil(active.countdown);
      if (step !== active.lastBeep && step >= 1 && step <= 3) {
        active.lastBeep = step;
        onBanner?.(`🏁 ${step}`);
        audio?.play?.('hit_metal', { volume: 0.3, pitch: 0.9 + (3 - step) * 0.2 });
      }
      if (active.countdown <= 0) {
        onBanner?.('🔥 LOS!');
        audio?.pickup?.();
      }
      if (hudTime) hudTime.textContent = active.countdown > 0 ? `START ${Math.ceil(active.countdown)}` : '0:00.0';
      prevPos.copy(pos);
      hasPrev = true;
      return { locked: active.countdown > 0, target: active.cps[active.idx] };
    }

    if (!active.finished) {
      active.time += dt;
      if (active.time >= active.recAt && active.samples.length < 1800) {
        active.recAt = active.time + 0.16;
        active.samples.push([+active.time.toFixed(2), +pos.x.toFixed(1), +pos.y.toFixed(1), +pos.z.toFixed(1)]);
      }
      if (active.ghostMesh && active.ghost?.samples?.length >= 2) {
        const S = active.ghost.samples;
        const gt = active.time;
        let lo = 0, hi = S.length - 1;
        while (lo + 1 < hi) {
          const mid = (lo + hi) >> 1;
          if (S[mid][0] <= gt) lo = mid; else hi = mid;
        }
        const a = S[lo], b = S[Math.min(S.length - 1, lo + 1)];
        const span = Math.max(0.01, b[0] - a[0]);
        const f = Math.max(0, Math.min(1, (gt - a[0]) / span));
        active.ghostMesh.position.set(a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f - 0.6, a[3] + (b[3] - a[3]) * f);
        active.ghostMesh.visible = gt <= S[S.length - 1][0];
      }
    }
    const cp = active.cps[active.idx];
    if (cp && checkPass(cp, pos)) {
      active.idx++;
      audio?.pickup?.();
      if (active.idx >= active.cps.length) {
        active.finished = true;
        const t = active.time;
        const tr = active.track;
        const gotBonus = t <= tr.parSec;
        const coins = tr.reward + (gotBonus ? tr.bonus : 0);
        const xpGain = Math.round(120 + coins * 0.45);
        profile.addCoins(coins);
        const xpRes = profile.addXp?.(xpGain);
        const isRec = profile.recordRaceTime(tr.id, t);
        if (isRec) profile.recordGhost?.(tr.id, t, active.samples);
        onCoinsPopup?.(`+${coins} 🪙 · +${xpGain} XP`);
        onBanner?.(`🏆 ZIEL! ${fmtRaceTime(t)} (+${coins} 🪙)`);
        onToast?.(`${isRec ? '⭐ Neue Bestzeit (Geist gespeichert)! ' : ''}${tr.name}: ${fmtRaceTime(t)} · +${coins} 🪙`);
        if (xpRes?.leveledUp) onToast?.(`🎉 LEVEL UP! Du bist jetzt Level ${xpRes.level}!`);
        const finishedTrack = tr;
        const finishedMode = active.mode;
        stop();
        onFinish?.({ track: finishedTrack, time: t, coins, isRecord: isRec, mode: finishedMode });
        return null;
      }
      updateGateHighlights();
    }

    if (hudCp) hudCp.textContent = `Tor ${active.idx}/${active.cps.length}`;
    if (hudTime) hudTime.textContent = fmtRaceTime(active.time);
    prevPos.copy(pos);
    hasPrev = true;
    return { locked: false, target: active.cps[active.idx] };
  }

  return {
    get active() { return !!active; },
    get track() { return active?.track || null; },
    get nextTarget() { return active ? active.cps[active.idx] : null; },
    get countdownLocked() { return !!(active && active.countdown > 0); },
    start,
    stop,
    update,
  };
}
