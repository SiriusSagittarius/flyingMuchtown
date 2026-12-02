/**
 * Spielbares 3D-Billard im begehbaren „Billard-Vereinsheim“.
 * Enthält 3D-Tisch, 6 Taschen, weiße Spielkugel + 7 bunte Kugeln + 8er-Kugel,
 * elastische Kugel-Kugel-Physik, Bandenabpraller, Queue-Zielen & Coin-Belohnungen.
 */
import * as THREE from 'three';

const TW = 2.6;     // Spielfläche Breite (x)
const TD = 1.36;    // Spielfläche Tiefe (z)
const TABLE_Y = 0.86;
const BALL_R = 0.042;
const POCKET_R = 0.105;

const POCKETS = [
  [-TW / 2 + 0.06, -TD / 2 + 0.06],
  [0, -TD / 2 + 0.03],
  [TW / 2 - 0.06, -TD / 2 + 0.06],
  [-TW / 2 + 0.06, TD / 2 - 0.06],
  [0, TD / 2 - 0.03],
  [TW / 2 - 0.06, TD / 2 - 0.06],
];

const BALL_COLORS = [
  '#f4c531', '#2864d8', '#d93829', '#7b3fa0',
  '#f07a24', '#2a8f4d', '#8c2828', '#15171a', // 8er-Kugel zuletzt
];

export function createBilliardTable(scene, { onPocket, onWin, onSound, onHudUpdate }) {
  const root = new THREE.Group();
  root.position.set(0, 0, -0.8);
  scene.add(root);

  // Tischkörper, Holzrahmen, Beine, grünes Tuch, Taschen & Lampe
  const woodMat = new THREE.MeshStandardMaterial({ color: '#4d2b18', roughness: 0.55 });
  const clothMat = new THREE.MeshStandardMaterial({ color: '#146b3a', roughness: 0.92 });
  const pocketMat = new THREE.MeshBasicMaterial({ color: '#050806' });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a638', roughness: 0.25, metalness: 0.85 });

  const bed = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.24, 0.14, TD + 0.24), woodMat);
  bed.position.y = TABLE_Y - 0.07;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(TW, 0.02, TD), clothMat);
  cloth.position.y = TABLE_Y - 0.005;
  cloth.receiveShadow = true;
  root.add(bed, cloth);

  // Banden
  const railH = 0.07;
  for (const sz of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.24, railH, 0.12), woodMat);
    r.position.set(0, TABLE_Y + railH / 2 - 0.01, sz * (TD / 2 + 0.06));
    root.add(r);
  }
  for (const sx of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, railH, TD), woodMat);
    r.position.set(sx * (TW / 2 + 0.06), TABLE_Y + railH / 2 - 0.01, 0);
    root.add(r);
  }
  for (const [lx, lz] of [[-1.15, -0.58], [1.15, -0.58], [-1.15, 0.58], [1.15, 0.58]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, TABLE_Y - 0.1, 0.12), woodMat);
    leg.position.set(lx, (TABLE_Y - 0.1) / 2, lz);
    root.add(leg);
  }
  const pocketGeo = new THREE.CylinderGeometry(POCKET_R, POCKET_R, 0.025, 16);
  for (const [px, pz] of POCKETS) {
    const pm = new THREE.Mesh(pocketGeo, pocketMat);
    pm.position.set(px, TABLE_Y + 0.002, pz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(POCKET_R, 0.014, 6, 16), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, TABLE_Y + 0.008, pz);
    root.add(pm, ring);
  }

  // Hängende Billardlampe über dem Tisch
  const shadeMat = new THREE.MeshStandardMaterial({ color: '#1b6637', roughness: 0.4, metalness: 0.3 });
  for (const sx of [-0.65, 0.65]) {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 16, 1, true), shadeMat);
    shade.position.set(sx, 2.35, 0);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.0, 6), woodMat);
    cord.position.set(sx, 2.85, 0);
    root.add(shade, cord);
  }
  const tableLight = new THREE.PointLight('#fff4d0', 2.4, 8, 1.2);
  tableLight.position.set(0, 2.2, 0);
  root.add(tableLight);

  // Kugeln
  const ballGeo = new THREE.SphereGeometry(BALL_R, 18, 14);
  const balls = [];
  function makeBall(isCue, color, num) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.12 });
    const mesh = new THREE.Mesh(ballGeo, mat);
    mesh.castShadow = true;
    root.add(mesh);
    return { mesh, x: 0, z: 0, vx: 0, vz: 0, isCue, isEight: num === 8, alive: true, num };
  }
  const cueBall = makeBall(true, '#f6f5ef', 0);
  balls.push(cueBall);
  BALL_COLORS.forEach((col, i) => balls.push(makeBall(false, col, i + 1)));

  // Queue & Ziellinie
  const cueGroup = new THREE.Group();
  const cueShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.022, 1.35, 10),
    new THREE.MeshStandardMaterial({ color: '#d7a968', roughness: 0.45 }),
  );
  cueShaft.rotation.x = Math.PI / 2;
  cueShaft.position.z = 0.78;
  cueGroup.add(cueShaft);
  root.add(cueGroup);

  const aimGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -1.6),
  ]);
  const aimLine = new THREE.Line(
    aimGeo,
    new THREE.LineBasicMaterial({ color: '#ffe878', transparent: true, opacity: 0.85 }),
  );
  root.add(aimLine);

  let aimAngle = 0; // 0 = nach -Z; aber Tisch liegt entlang X -> Standard nach +X: -Math.PI/2
  let power = 0.65;
  let playing = false;
  let moving = false;
  let sunkCount = 0;

  function rack() {
    sunkCount = 0;
    moving = false;
    aimAngle = -Math.PI / 2; // zeigt auf die Pyramide (+X)
    cueBall.alive = true;
    cueBall.x = -0.68;
    cueBall.z = 0;
    cueBall.vx = cueBall.vz = 0;
    cueBall.mesh.visible = true;
    cueBall.mesh.position.set(cueBall.x, TABLE_Y + BALL_R, cueBall.z);

    // Dreieck (3 Reihen = 6, plus 2 = 8 Kugeln kompakt aufgereiht)
    const rows = [
      [0],
      [1, 2],
      [3, 7, 4], // 8er (Index 7) in der Mitte!
      [5, 6],
    ];
    let idx = 0;
    const spX = BALL_R * 1.85;
    const spZ = BALL_R * 2.12;
    const objBalls = balls.slice(1);
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const b = objBalls[row[c]];
        if (!b) continue;
        b.alive = true;
        b.x = 0.45 + r * spX;
        b.z = (c - (row.length - 1) / 2) * spZ;
        b.vx = b.vz = 0;
        b.mesh.visible = true;
        b.mesh.position.set(b.x, TABLE_Y + BALL_R, b.z);
        idx++;
      }
    }
    syncHud();
  }

  function syncHud() {
    onHudUpdate?.({ sunk: sunkCount, total: balls.length - 1, moving, power });
  }

  rack();

  function shoot() {
    if (!playing || moving) return;
    const spd = 2.0 + power * 6.8;
    cueBall.vx = -Math.sin(aimAngle) * spd;
    cueBall.vz = -Math.cos(aimAngle) * spd;
    moving = true;
    onSound?.('shoot');
    syncHud();
  }

  function update(dt, camera, inp) {
    // Physik immer laufen lassen, wenn Kugeln rollen
    let anyMoving = false;
    const sub = 4;
    const sdt = dt / sub;
    const hw = TW / 2 - BALL_R;
    const hd = TD / 2 - BALL_R;

    for (let s = 0; s < sub; s++) {
      for (const b of balls) {
        if (!b.alive) continue;
        b.x += b.vx * sdt;
        b.z += b.vz * sdt;
        // Reibung
        const damp = Math.exp(-1.15 * sdt);
        b.vx *= damp;
        b.vz *= damp;
        if (Math.hypot(b.vx, b.vz) < 0.03) {
          b.vx = 0;
          b.vz = 0;
        } else {
          anyMoving = true;
        }

        // Taschen prüfen
        let pocketed = false;
        for (const [px, pz] of POCKETS) {
          if (Math.hypot(b.x - px, b.z - pz) < POCKET_R) {
            pocketed = true;
            break;
          }
        }
        if (pocketed) {
          if (b.isCue) {
            // Spielkugel versenkt -> zurück an Kopf-Punkt
            b.x = -0.68;
            b.z = 0;
            b.vx = b.vz = 0;
            onSound?.('scratch');
          } else {
            b.alive = false;
            b.vx = b.vz = 0;
            b.mesh.visible = false;
            sunkCount++;
            onSound?.('pocket');
            onPocket?.(b);
            if (b.isEight || sunkCount >= balls.length - 1) {
              onWin?.(sunkCount);
              setTimeout(() => rack(), 1100);
            }
          }
          continue;
        }

        // Banden
        if (b.x < -hw) { b.x = -hw; b.vx = Math.abs(b.vx) * 0.85; onSound?.('rail'); }
        if (b.x > hw) { b.x = hw; b.vx = -Math.abs(b.vx) * 0.85; onSound?.('rail'); }
        if (b.z < -hd) { b.z = -hd; b.vz = Math.abs(b.vz) * 0.85; onSound?.('rail'); }
        if (b.z > hd) { b.z = hd; b.vz = -Math.abs(b.vz) * 0.85; onSound?.('rail'); }
      }

      // Kugel-Kugel-Stöße
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (!b.alive) continue;
          const dx = b.x - a.x, dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          const minD = BALL_R * 2;
          if (d > 1e-6 && d < minD) {
            const nx = dx / d, nz = dz / d;
            const overlap = (minD - d) * 0.5;
            a.x -= nx * overlap; a.z -= nz * overlap;
            b.x += nx * overlap; b.z += nz * overlap;
            const rvx = a.vx - b.vx, rvz = a.vz - b.vz;
            const vn = rvx * nx + rvz * nz;
            if (vn > 0) {
              const imp = vn * 0.94;
              a.vx -= imp * nx; a.vz -= imp * nz;
              b.vx += imp * nx; b.vz += imp * nz;
              if (imp > 0.25) onSound?.('clack');
            }
          }
        }
      }
    }

    for (const b of balls) {
      if (b.alive) b.mesh.position.set(b.x, TABLE_Y + BALL_R, b.z);
    }

    if (moving !== anyMoving) {
      moving = anyMoving;
      syncHud();
    }

    // Queue & Kamera im Spiel-Modus
    const showCue = playing && !moving;
    cueGroup.visible = showCue;
    aimLine.visible = showCue;
    if (playing) {
      if (!moving && inp) {
        if (inp.left) aimAngle += 1.65 * dt;
        if (inp.right) aimAngle -= 1.65 * dt;
        if (inp.up) { power = Math.min(1, power + 0.55 * dt); syncHud(); }
        if (inp.down) { power = Math.max(0.15, power - 0.55 * dt); syncHud(); }
      }
      cueGroup.position.set(cueBall.x, TABLE_Y + BALL_R + 0.03, cueBall.z);
      cueGroup.rotation.y = aimAngle;
      cueShaft.position.z = 0.78 + power * 0.25;
      cueGroup.rotation.x = -0.07;

      aimLine.position.set(cueBall.x, TABLE_Y + BALL_R, cueBall.z);
      aimLine.rotation.y = aimAngle;

      if (camera) {
        const cx = root.position.x + cueBall.x + Math.sin(aimAngle) * 1.65;
        const cz = root.position.z + cueBall.z + Math.cos(aimAngle) * 1.65;
        camera.position.lerp(new THREE.Vector3(cx, TABLE_Y + 1.05, cz), 1 - Math.exp(-8 * dt));
        camera.lookAt(root.position.x + cueBall.x * 0.35, TABLE_Y, root.position.z + cueBall.z * 0.35);
      }
    }
  }

  return {
    root,
    get playing() { return playing; },
    get moving() { return moving; },
    get power() { return power; },
    setPlaying(on) {
      playing = !!on;
      cueGroup.visible = playing && !moving;
      aimLine.visible = playing && !moving;
      syncHud();
    },
    rotateAim(delta) { aimAngle += delta; },
    setPower(p) { power = Math.max(0.15, Math.min(1, p)); syncHud(); },
    shoot,
    rack,
    update,
  };
}
