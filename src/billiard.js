/**
 * Spielbares 3D-Billard (8-Ball) im begehbaren „Billard-Vereinsheim“.
 *
 * Tisch mit 6 Taschen, die Weiße und alle 15 Kugeln: 1–7 Volle, die schwarze 8, 9–15 Halbe
 * (mit Nummern, sie rollen sichtbar). Elastische Kugel-Kugel-Stöße, Banden, Queue mit Zielhilfe
 * (Ring = wo die Weiße auftrifft: grün = erlaubte Kugel, rot = Foul, weiß = Bande).
 *
 * Zwei Spielarten:
 *  - 'solo': allein alle 15 Kugeln abräumen, die Stöße werden gezählt (Weiße versenkt = +1 Strafstoß).
 *            Die 8 kommt zuletzt, sonst wird sie zurück auf den Fußpunkt gelegt.
 *  - 'duo':  zu zweit am selben Gerät, abwechselnd, 8-Ball-Regeln (vereinfacht):
 *            Nach dem Anstoß ist der Tisch offen; wer zuerst eine Kugel versenkt, spielt diese Gruppe
 *            (Volle oder Halbe). Wer eine eigene Kugel versenkt, bleibt dran. Foul (Weiße versenkt,
 *            keine Kugel getroffen, zuerst eine fremde Kugel oder die 8 getroffen): der Gegner hat die
 *            Weiße „in der Hand“ und legt sie frei hin. Gewonnen hat, wer nach seinen Kugeln die 8
 *            sauber versenkt. Die 8 zu früh oder mit Foul versenkt: verloren. Die 8 beim Anstoß: zurück
 *            auf den Fußpunkt.
 */
import * as THREE from 'three';

const TW = 2.6;     // Spielfläche Breite (x)
const TD = 1.36;    // Spielfläche Tiefe (z)
const TABLE_Y = 0.86;
const BALL_R = 0.042;
const POCKET_R = 0.105;
const HEAD_X = -TW / 4;        // Kopfpunkt: hier liegt die Weiße beim Anstoß
const FOOT_X = TW / 4;         // Fußpunkt: Spitze des Dreiecks
const HW = TW / 2 - BALL_R;    // so weit kommt der Kugelmittelpunkt an die Bande
const HD = TD / 2 - BALL_R;

const POCKETS = [
  [-TW / 2 + 0.06, -TD / 2 + 0.06],
  [0, -TD / 2 + 0.03],
  [TW / 2 - 0.06, -TD / 2 + 0.06],
  [-TW / 2 + 0.06, TD / 2 - 0.06],
  [0, TD / 2 - 0.03],
  [TW / 2 - 0.06, TD / 2 - 0.06],
];

// Farben der Kugeln 1–7; 9–15 tragen dieselbe Farbe als Streifen, die 8 ist schwarz
const COLORS = ['#f4c531', '#2864d8', '#d93829', '#7b3fa0', '#f07a24', '#2a8f4d', '#8c2828'];
const IVORY = '#f6f3ea';
export const GROUP_NAME = { solid: 'Vollen', stripe: 'Halben' };

const groupOf = (n) => (n === 0 ? 'cue' : n === 8 ? 'eight' : n < 8 ? 'solid' : 'stripe');
const ballColor = (n) => (n === 8 ? '#15171a' : COLORS[(n < 8 ? n : n - 8) - 1]);

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** „die 3“, „die 3 und 11“, „die 3, 5 und 11“ */
function aufzaehlen(nums) {
  const s = nums.map(String);
  return 'die ' + (s.length < 2 ? s[0] : `${s.slice(0, -1).join(', ')} und ${s[s.length - 1]}`);
}

/** Kugel-Textur (Kugelabwicklung 2:1): Volle einfarbig, Halbe mit Farbband, Nummer zweimal im weißen Kreis. */
function ballTexture(n) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const stripe = n > 8;
  g.fillStyle = n === 0 || stripe ? IVORY : ballColor(n);
  g.fillRect(0, 0, 256, 128);
  if (stripe) {
    g.fillStyle = ballColor(n);
    g.fillRect(0, 36, 256, 56);
  }
  if (n > 0) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 21px Arial, sans-serif';
    for (const u of [64, 192]) {
      g.fillStyle = IVORY;
      g.beginPath();
      g.arc(u, 64, 18, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111';
      g.fillText(String(n), u, 65);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createBilliardTable(scene, { onShotEnd, onGameOver, onSound, onHudUpdate } = {}) {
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
  // Kopf- und Fußpunkt als kleine helle Punkte auf dem Tuch
  const spotMat = new THREE.MeshBasicMaterial({ color: '#cfe8d8' });
  for (const sx of [HEAD_X, FOOT_X]) {
    const sp = new THREE.Mesh(new THREE.CircleGeometry(0.008, 10), spotMat);
    sp.rotation.x = -Math.PI / 2;
    sp.position.set(sx, TABLE_Y + 0.0062, 0);
    root.add(sp);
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

  // Kugeln: Index = Nummer (0 = Weiße)
  const ballGeo = new THREE.SphereGeometry(BALL_R, 24, 16);
  const balls = [];
  for (let n = 0; n <= 15; n++) {
    const mat = new THREE.MeshStandardMaterial({ map: ballTexture(n), roughness: 0.2, metalness: 0.05 });
    const mesh = new THREE.Mesh(ballGeo, mat);
    mesh.castShadow = true;
    root.add(mesh);
    balls.push({ mesh, num: n, isCue: n === 0, alive: true, x: 0, z: 0, lx: 0, lz: 0, vx: 0, vz: 0 });
  }
  const cueBall = balls[0];

  // Queue (dünne Spitze zur Kugel hin) & Zielhilfe
  const cueGroup = new THREE.Group();
  cueGroup.rotation.order = 'YXZ';
  const cueShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.012, 1.35, 10),
    new THREE.MeshStandardMaterial({ color: '#d7a968', roughness: 0.45 }),
  );
  cueShaft.rotation.x = Math.PI / 2;
  cueShaft.position.z = 0.78;
  cueGroup.add(cueShaft);
  root.add(cueGroup);

  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
  const aimLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#ffe878', transparent: true, opacity: 0.85 }));
  const hitLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }));
  const ghost = new THREE.Mesh(
    new THREE.RingGeometry(BALL_R * 0.82, BALL_R, 28),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }),
  );
  ghost.rotation.x = -Math.PI / 2;
  const handRing = new THREE.Mesh(
    new THREE.RingGeometry(BALL_R * 1.35, BALL_R * 1.75, 28),
    new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
  );
  handRing.rotation.x = -Math.PI / 2;
  root.add(aimLine, hitLine, ghost, handRing);

  // Spielstand
  let mode = 'solo';
  const players = [{ name: 'Spieler 1', group: null }, { name: 'Spieler 2', group: null }];
  let cur = 0;            // wer ist dran (Index in players)
  let breaker = 0;        // wer stößt an
  let isBreak = true;
  let ballInHand = false;
  let over = false;
  let restartTimer = 0;
  let shots = 0;          // solo: Stöße inkl. Strafstöße
  let taken = 0;          // Stöße in diesem Spiel (beide Spielarten)
  let shot = null;        // laufender Stoß: { firstHit, pocketed, scratch, onEight, wasBreak }
  let waitRelease = false; // nach dem Ablegen der Weißen erst Leertaste loslassen, dann stoßen

  let aimAngle = -Math.PI / 2; // zeigt nach +X (auf das Dreieck)
  let power = 0.65;
  let playing = false;
  let moving = false;

  const lastSound = {};
  function sound(evt) {
    const now = performance.now();
    if (now - (lastSound[evt] || 0) < 45) return;
    lastSound[evt] = now;
    onSound?.(evt);
  }

  const countLeft = (g) => balls.reduce((n, b) => n + (b.alive && groupOf(b.num) === g ? 1 : 0), 0);
  const objectLeft = () => balls.reduce((n, b) => n + (b.alive && !b.isCue ? 1 : 0), 0);
  const onEight = (i) => !!players[i].group && countLeft(players[i].group) === 0;

  function freeFor(x, z, except) {
    for (const [px, pz] of POCKETS) if (Math.hypot(x - px, z - pz) < POCKET_R + 0.01) return false;
    for (const b of balls) {
      if (b === except || !b.alive) continue;
      if (Math.hypot(b.x - x, b.z - z) < BALL_R * 2.02) return false;
    }
    return true;
  }

  /** Nächster freier Platz um (x0, z0), spiralförmig gesucht. */
  function findFree(x0, z0, except) {
    for (let r = 0; r < 60; r++) {
      const d = r * BALL_R * 0.6;
      const steps = r === 0 ? 1 : 12 + r;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
        if (Math.abs(x) <= HW && Math.abs(z) <= HD && freeFor(x, z, except)) return [x, z];
      }
    }
    return [x0, z0];
  }

  function place(b, x, z) {
    b.alive = true;
    b.mesh.visible = true;
    b.x = b.lx = x;
    b.z = b.lz = z;
    b.vx = b.vz = 0;
    b.mesh.position.set(x, TABLE_Y + BALL_R, z);
  }

  const _e = new THREE.Euler();
  function orient(b) {
    // Nummer ungefähr nach oben, zufällig gedreht
    b.mesh.quaternion.setFromEuler(_e.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.6, Math.random() * Math.PI * 2, 0, 'YXZ'));
  }

  function spotBall(b) {
    b.alive = false; // beim Suchen nicht sich selbst im Weg
    const [x, z] = findFree(FOOT_X, 0, b);
    place(b, x, z);
    orient(b);
  }

  function respawnCue() {
    cueBall.alive = false;
    const [x, z] = findFree(HEAD_X, 0, cueBall);
    place(cueBall, x, z);
  }

  function rack() {
    over = false;
    restartTimer = 0;
    shot = null;
    moving = false;
    isBreak = true;
    ballInHand = false;
    waitRelease = false;
    shots = 0;
    taken = 0;
    for (const p of players) p.group = null;
    cur = breaker;
    aimAngle = -Math.PI / 2;
    place(cueBall, HEAD_X, 0);

    // Dreieck: 5 Reihen, Spitze auf dem Fußpunkt, die 8 in der Mitte der dritten Reihe,
    // in den hinteren Ecken eine Volle und eine Halbe, der Rest zufällig.
    const solids = shuffle([1, 2, 3, 4, 5, 6, 7]);
    const stripes = shuffle([9, 10, 11, 12, 13, 14, 15]);
    const slots = new Array(15);
    slots[4] = 8;
    const flip = Math.random() < 0.5;
    slots[10] = flip ? solids.pop() : stripes.pop();
    slots[14] = flip ? stripes.pop() : solids.pop();
    const rest = shuffle([...solids, ...stripes]);
    for (let i = 0; i < 15; i++) if (slots[i] === undefined) slots[i] = rest.pop();
    const sp = BALL_R * 2.02;
    const rowDx = (sp * Math.sqrt(3)) / 2;
    let i = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c <= r; c++) {
        const b = balls[slots[i++]];
        place(b, FOOT_X + r * rowDx, (c - r / 2) * sp);
        orient(b);
      }
    }
    syncHud();
  }

  function hudState() {
    return {
      mode,
      cur,
      power,
      moving,
      over,
      ballInHand,
      isBreak,
      shots,
      started: taken > 0,
      sunk: 15 - objectLeft(),
      onEight: mode === 'duo' && onEight(cur),
      players: players.map((p) => ({ name: p.name, group: p.group, left: p.group ? countLeft(p.group) : null })),
    };
  }
  function syncHud() {
    onHudUpdate?.(hudState());
  }

  function newGame({ mode: m, names = [] } = {}) {
    mode = m === 'duo' ? 'duo' : 'solo';
    players[0].name = names[0] || 'Spieler 1';
    players[1].name = names[1] || 'Spieler 2';
    breaker = 0;
    rack();
  }

  function legalTarget(n) {
    if (mode === 'solo') return n !== 8 || objectLeft() === 1;
    if (isBreak) return true;
    const me = players[cur];
    if (!me.group) return n !== 8;
    if (onEight(cur)) return n === 8;
    return groupOf(n) === me.group;
  }

  function moveCue(dx, dz) {
    const nx = THREE.MathUtils.clamp(cueBall.x + dx, -HW, HW);
    if (freeFor(nx, cueBall.z, cueBall)) cueBall.x = nx;
    const nz = THREE.MathUtils.clamp(cueBall.z + dz, -HD, HD);
    if (freeFor(cueBall.x, nz, cueBall)) cueBall.z = nz;
    cueBall.lx = cueBall.x;
    cueBall.lz = cueBall.z;
    cueBall.mesh.position.set(cueBall.x, TABLE_Y + BALL_R, cueBall.z);
  }

  function shoot() {
    if (!playing || moving || over) return;
    if (ballInHand) {        // erster Druck legt die Weiße ab, der nächste stößt
      ballInHand = false;
      waitRelease = true;
      syncHud();
      return;
    }
    if (waitRelease) return;
    const spd = 2.0 + power * 6.8;
    cueBall.vx = -Math.sin(aimAngle) * spd;
    cueBall.vz = -Math.cos(aimAngle) * spd;
    shot = { firstHit: null, pocketed: [], scratch: false, onEight: mode === 'duo' && onEight(cur), wasBreak: isBreak };
    moving = true;
    taken++;
    if (mode === 'solo') shots++;
    sound('shoot');
    syncHud();
  }

  function pocketBall(b) {
    b.vx = b.vz = 0;
    b.alive = false;
    b.mesh.visible = false;
    if (b.isCue) {
      if (shot) shot.scratch = true;
      sound('scratch');
      return;
    }
    if (shot) shot.pocketed.push(b.num);
    sound('pocket');
  }

  function collide() {
    const minD = BALL_R * 2;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (!b.alive) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD || d2 < 1e-12) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, nz = dz / d;
        const overlap = (minD - d) * 0.5;
        a.x -= nx * overlap; a.z -= nz * overlap;
        b.x += nx * overlap; b.z += nz * overlap;
        const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (vn > 0) {
          if (shot && shot.firstHit === null && (a.isCue || b.isCue)) shot.firstHit = a.isCue ? b.num : a.num;
          const imp = vn * 0.94;
          a.vx -= imp * nx; a.vz -= imp * nz;
          b.vx += imp * nx; b.vz += imp * nz;
          if (imp > 0.25) sound('clack');
        }
      }
    }
  }

  /** Ein Zeitschritt Physik. Gibt zurück, ob noch etwas rollt. */
  function physics(dt) {
    let vmax = 0;
    for (const b of balls) if (b.alive) vmax = Math.max(vmax, Math.abs(b.vx), Math.abs(b.vz));
    if (vmax === 0) return false;
    // so viele Teilschritte, dass keine Kugel pro Schritt mehr als einen halben Radius fährt
    const sub = Math.min(48, Math.max(2, Math.ceil((vmax * 1.42 * dt) / (BALL_R * 0.5))));
    const sdt = dt / sub;
    const damp = Math.exp(-1.15 * sdt);
    for (let s = 0; s < sub; s++) {
      for (const b of balls) {
        if (!b.alive) continue;
        if (b.vx !== 0 || b.vz !== 0) {
          b.x += b.vx * sdt;
          b.z += b.vz * sdt;
          b.vx *= damp;
          b.vz *= damp;
          if (b.vx * b.vx + b.vz * b.vz < 0.0009) { b.vx = 0; b.vz = 0; }
        }
        let inPocket = false;
        for (const [px, pz] of POCKETS) {
          if (Math.hypot(b.x - px, b.z - pz) < POCKET_R) { inPocket = true; break; }
        }
        if (inPocket) { pocketBall(b); continue; }
        if (b.x < -HW) { b.x = -HW; b.vx = Math.abs(b.vx) * 0.85; sound('rail'); }
        if (b.x > HW) { b.x = HW; b.vx = -Math.abs(b.vx) * 0.85; sound('rail'); }
        if (b.z < -HD) { b.z = -HD; b.vz = Math.abs(b.vz) * 0.85; sound('rail'); }
        if (b.z > HD) { b.z = HD; b.vz = -Math.abs(b.vz) * 0.85; sound('rail'); }
      }
      collide();
    }
    for (const b of balls) if (b.alive && (b.vx !== 0 || b.vz !== 0)) return true;
    return false;
  }

  const _q = new THREE.Quaternion();
  const _axis = new THREE.Vector3();
  function rollMeshes() {
    for (const b of balls) {
      if (!b.alive) continue;
      const dx = b.x - b.lx, dz = b.z - b.lz;
      const d = Math.hypot(dx, dz);
      if (d > 1e-6) {
        _axis.set(dz / d, 0, -dx / d);
        _q.setFromAxisAngle(_axis, d / BALL_R);
        b.mesh.quaternion.premultiply(_q);
      }
      b.lx = b.x;
      b.lz = b.z;
      b.mesh.position.set(b.x, TABLE_Y + BALL_R, b.z);
    }
  }

  function finishSolo() {
    over = true;
    restartTimer = 4.5;
    onGameOver?.({ mode: 'solo', name: players[0].name, shots });
  }

  function finishDuo(w, text) {
    over = true;
    restartTimer = 4.5;
    onGameOver?.({ mode: 'duo', winner: players[w].name, loser: players[1 - w].name, winnerIndex: w, text });
  }

  function endShotSolo(s) {
    const msgs = [];
    let potted = s.pocketed.slice();
    if (potted.includes(8) && objectLeft() > 0) {
      spotBall(balls[8]);
      potted = potted.filter((n) => n !== 8);
      msgs.push('Die 8 kommt zuletzt – sie liegt wieder auf dem Fußpunkt.');
    }
    if (s.scratch) {
      shots++;
      ballInHand = true;
      msgs.push('Weiße versenkt: +1 Strafstoß. Leg sie neu hin.');
    }
    if (potted.length) msgs.unshift(`Versenkt: ${aufzaehlen(potted)}.`);
    isBreak = false;
    if (msgs.length) onShotEnd?.({ text: msgs.join(' '), potted });
    if (objectLeft() === 0) finishSolo();
  }

  function endShotDuo(s) {
    const me = players[cur];
    const opp = players[1 - cur];
    const objs = s.pocketed.filter((n) => n !== 8);
    const msgs = [];

    let foul = '';
    if (s.scratch) foul = 'Weiße versenkt';
    else if (s.firstHit === null) foul = 'keine Kugel getroffen';
    else if (!s.wasBreak) {
      if (s.onEight) {
        if (s.firstHit !== 8) foul = 'nicht zuerst die 8 getroffen';
      } else if (me.group) {
        if (groupOf(s.firstHit) !== me.group) foul = s.firstHit === 8 ? 'zuerst die 8 getroffen' : 'zuerst eine Kugel des Gegners getroffen';
      } else if (s.firstHit === 8) foul = 'zuerst die 8 getroffen';
    }

    if (s.pocketed.includes(8)) {
      if (s.wasBreak) {
        spotBall(balls[8]);
        msgs.push('Die 8 fiel beim Anstoß und liegt wieder auf dem Fußpunkt.');
      } else {
        const won = s.onEight && !foul;
        finishDuo(won ? cur : 1 - cur, won
          ? `🏆 ${me.name} versenkt die 8 und gewinnt!`
          : `🎱 ${me.name} versenkt die 8 ${foul ? `mit Foul (${foul})` : 'zu früh'} – ${opp.name} gewinnt!`);
        return;
      }
    }

    if (objs.length) msgs.push(`${me.name} versenkt ${aufzaehlen(objs)}.`);
    // Tisch offen: die erste Kugel, die nach dem Anstoß ohne Foul fällt, entscheidet die Gruppen
    if (!me.group && !foul && !s.wasBreak && objs.length) {
      me.group = groupOf(objs[0]);
      opp.group = me.group === 'solid' ? 'stripe' : 'solid';
      msgs.push(`${me.name} spielt die ${GROUP_NAME[me.group]}, ${opp.name} die ${GROUP_NAME[opp.group]}.`);
    }
    const own = s.wasBreak ? objs.length > 0 : !!me.group && objs.some((n) => groupOf(n) === me.group);
    if (foul) {
      cur = 1 - cur;
      ballInHand = true;
      msgs.push(`Foul: ${foul}. ${players[cur].name} hat die Weiße in der Hand.`);
    } else if (own) {
      msgs.push(onEight(cur) ? `${me.name} bleibt dran – jetzt auf die 8!` : `${me.name} bleibt dran.`);
    } else {
      cur = 1 - cur;
      msgs.push(`➡ ${players[cur].name} ist dran.`);
    }
    isBreak = false;
    onShotEnd?.({ text: msgs.join(' '), potted: foul ? [] : objs });
  }

  function endShot() {
    const s = shot;
    shot = null;
    if (!s) return;
    if (s.scratch) respawnCue();
    if (mode === 'solo') endShotSolo(s);
    else endShotDuo(s);
  }

  /** Wo trifft die Weiße beim Stoß in Zielrichtung zuerst auf (Kugel oder Bande)? */
  function predict() {
    const dx = -Math.sin(aimAngle), dz = -Math.cos(aimAngle);
    let best = Infinity, hit = null;
    const r2 = (2 * BALL_R) ** 2;
    for (const b of balls) {
      if (b === cueBall || !b.alive) continue;
      const ox = b.x - cueBall.x, oz = b.z - cueBall.z;
      const t = ox * dx + oz * dz;
      if (t <= 0) continue;
      const perp2 = ox * ox + oz * oz - t * t;
      if (perp2 >= r2) continue;
      const tt = t - Math.sqrt(r2 - perp2);
      if (tt < best) { best = tt; hit = b; }
    }
    let tRail = Infinity;
    if (dx > 1e-6) tRail = Math.min(tRail, (HW - cueBall.x) / dx);
    if (dx < -1e-6) tRail = Math.min(tRail, (-HW - cueBall.x) / dx);
    if (dz > 1e-6) tRail = Math.min(tRail, (HD - cueBall.z) / dz);
    if (dz < -1e-6) tRail = Math.min(tRail, (-HD - cueBall.z) / dz);
    const len = Math.max(0.01, Math.min(best, tRail));
    return { len, hit: best <= tRail ? hit : null, gx: cueBall.x + dx * len, gz: cueBall.z + dz * len };
  }

  const camTarget = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const lookCur = new THREE.Vector3(0, TABLE_Y, root.position.z);
  let pulse = 0;

  function update(dt, camera, inp) {
    dt = Math.min(dt, 0.05);
    pulse += dt;
    if (moving) {
      const still = !physics(dt);
      rollMeshes();
      if (still) {
        moving = false;
        endShot();
        syncHud();
      }
    }
    if (over && restartTimer > 0) {
      restartTimer -= dt;
      if (restartTimer <= 0) {
        if (mode === 'duo') breaker = 1 - breaker; // beim nächsten Spiel stößt der andere an
        rack();
      }
    }
    if (!inp?.shootHeld) waitRelease = false;

    const aiming = playing && !moving && !over && !ballInHand;
    cueGroup.visible = aiming;
    aimLine.visible = aiming;
    ghost.visible = aiming;
    hitLine.visible = false;
    handRing.visible = playing && ballInHand && !moving && !over;
    if (!playing) return;

    if (!moving && !over && inp) {
      const k = inp.fine ? 0.25 : 1;
      if (ballInHand) {
        const sp = 0.9 * k * dt;
        moveCue((inp.right ? sp : 0) - (inp.left ? sp : 0), (inp.down ? sp : 0) - (inp.up ? sp : 0));
      } else {
        if (inp.left) aimAngle += 1.65 * k * dt;
        if (inp.right) aimAngle -= 1.65 * k * dt;
        if (inp.up) { power = Math.min(1, power + 0.55 * dt); syncHud(); }
        if (inp.down) { power = Math.max(0.15, power - 0.55 * dt); syncHud(); }
      }
    }

    if (aiming) {
      const p = predict();
      cueGroup.position.set(cueBall.x, TABLE_Y + BALL_R + 0.03, cueBall.z);
      cueGroup.rotation.set(-0.07, aimAngle, 0);
      cueShaft.position.z = 0.78 + power * 0.25;
      aimLine.position.set(cueBall.x, TABLE_Y + BALL_R, cueBall.z);
      aimLine.rotation.y = aimAngle;
      aimLine.scale.set(1, 1, p.len);
      ghost.position.set(p.gx, TABLE_Y + 0.004, p.gz);
      ghost.material.color.set(p.hit ? (legalTarget(p.hit.num) ? '#8dffb5' : '#ff5a4a') : '#ffffff');
      if (p.hit) {
        const nx = p.hit.x - p.gx, nz = p.hit.z - p.gz;
        const nl = Math.hypot(nx, nz) || 1;
        hitLine.visible = true;
        hitLine.position.set(p.hit.x, TABLE_Y + BALL_R, p.hit.z);
        hitLine.rotation.y = Math.atan2(-nx / nl, -nz / nl);
        hitLine.scale.set(1, 1, 0.32);
      }
    }
    if (handRing.visible) {
      handRing.position.set(cueBall.x, TABLE_Y + 0.004, cueBall.z);
      handRing.scale.setScalar(1 + 0.12 * Math.sin(pulse * 6));
    }

    if (camera) {
      const ox = root.position.x, oz = root.position.z;
      if (ballInHand && !moving && !over) {
        // Weiße hinlegen: schräg von der langen Seite auf den ganzen Tisch, unterhalb der Lampen.
        // Schmale (Hochkant-)Bildschirme gehen weiter zurück, damit der Tisch ganz ins Bild passt.
        const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
        const dist = THREE.MathUtils.clamp(1.55 / Math.max(0.1, half), 2.2, 4.4);
        camTarget.set(ox, TABLE_Y + dist * 0.585, oz - 0.1 + dist * 0.81);
        camLook.set(ox, TABLE_Y, oz - 0.1);
      } else if (!moving) {
        camTarget.set(ox + cueBall.x + Math.sin(aimAngle) * 1.65, TABLE_Y + 1.05, oz + cueBall.z + Math.cos(aimAngle) * 1.65);
        camLook.set(ox + cueBall.x * 0.35, TABLE_Y, oz + cueBall.z * 0.35);
      } // während die Kugeln rollen, bleibt die Kamera stehen
      const f = 1 - Math.exp(-8 * dt);
      camera.position.lerp(camTarget, f);
      lookCur.lerp(camLook, f);
      camera.lookAt(lookCur);
    }
  }

  function setPower(p) {
    power = Math.max(0.15, Math.min(1, p));
    syncHud();
  }

  rack();
  camTarget.set(0, TABLE_Y + 1.05, root.position.z + 1.65);
  camLook.copy(lookCur);

  return {
    root,
    get playing() { return playing; },
    get moving() { return moving; },
    get power() { return power; },
    get mode() { return mode; },
    get started() { return taken > 0 && !over; },
    setPlaying(on) {
      playing = !!on;
      if (playing) lookCur.set(root.position.x, TABLE_Y, root.position.z);
      syncHud();
    },
    /** Neues Spiel: mode 'solo' | 'duo', names [Spieler 1, Spieler 2] */
    newGame,
    rotateAim(delta) { aimAngle += delta; },
    /** Maus ziehen: zielen, oder mit der Weißen in der Hand diese verschieben. */
    drag(dx, dy) {
      if (!playing || moving || over) return;
      if (ballInHand) moveCue(dx * 0.003, dy * 0.003);
      else aimAngle -= dx * 0.005;
    },
    /** Pfeil-Knöpfe im HUD (n = wie oft schon wiederholt, gedrückt halten wird schneller). */
    press(dir, n = 0) {
      if (!playing || moving || over) return;
      if (ballInHand) {
        const s = n < 4 ? 0.012 : 0.03;
        moveCue(dir === 'right' ? s : dir === 'left' ? -s : 0, dir === 'down' ? s : dir === 'up' ? -s : 0);
        return;
      }
      const a = n < 4 ? 0.01 : n < 14 ? 0.025 : 0.06;
      if (dir === 'left') aimAngle += a;
      else if (dir === 'right') aimAngle -= a;
      else if (dir === 'up') setPower(power + 0.05);
      else if (dir === 'down') setPower(power - 0.05);
    },
    setPower,
    shoot,
    rack,
    update,
  };
}
