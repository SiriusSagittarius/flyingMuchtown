/**
 * Eigenständiges 2-Spieler 8-Ball Billard-Spiel (alle 16 Kugeln: Weiß + Volle 1–7 + Schwarz 8 + Halbe 9–15)
 * Rein als Galerie-/Vorschau-Modul unter assets/models/gallery/arcade/.
 */
const BALL_SPECS = [
  { num: 0, color: '#f7f4eb', stripe: false, name: 'Weiß (Spielball)' },
  { num: 1, color: '#f4c41c', stripe: false, name: 'Gelb' },
  { num: 2, color: '#1d56d4', stripe: false, name: 'Blau' },
  { num: 3, color: '#dc2626', stripe: false, name: 'Rot' },
  { num: 4, color: '#7e22ce', stripe: false, name: 'Violett' },
  { num: 5, color: '#f97316', stripe: false, name: 'Orange' },
  { num: 6, color: '#15803d', stripe: false, name: 'Grün' },
  { num: 7, color: '#881337', stripe: false, name: 'Braunrot' },
  { num: 8, color: '#111827', stripe: false, name: 'Schwarz (8)' },
  { num: 9, color: '#f4c41c', stripe: true, name: 'Gelb-Halb' },
  { num: 10, color: '#1d56d4', stripe: true, name: 'Blau-Halb' },
  { num: 11, color: '#dc2626', stripe: true, name: 'Rot-Halb' },
  { num: 12, color: '#7e22ce', stripe: true, name: 'Violett-Halb' },
  { num: 13, color: '#f97316', stripe: true, name: 'Orange-Halb' },
  { num: 14, color: '#15803d', stripe: true, name: 'Grün-Halb' },
  { num: 15, color: '#881337', stripe: true, name: 'Braunrot-Halb' },
];

export function mountBilliard2P(container) {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:980px;margin:0 auto;color:#eef4fb;">
      <div style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:10px;flex-wrap:wrap;background:rgba(13,20,29,.92);border:1px solid rgba(255,210,74,.45);padding:10px 14px;border-radius:12px;">
        <div id="bpP1" style="font-weight:800;font-size:13.5px;padding:6px 10px;border-radius:8px;">Spieler 1: Offen</div>
        <div id="bpStatus" style="font-weight:700;font-size:13px;color:#ffd24a;text-align:center;flex:1;">Spieler 1 stößt an · Ziehen zum Zielen &amp; Stoßen</div>
        <div id="bpP2" style="font-weight:800;font-size:13.5px;padding:6px 10px;border-radius:8px;">Spieler 2: Offen</div>
        <button id="bpReset" style="padding:6px 12px;border-radius:8px;background:#ff8a3d;color:#1b0f00;font-weight:800;border:none;cursor:pointer;">Neu aufbauen (16 Kugeln)</button>
      </div>
      <canvas id="bpCanvas" width="900" height="480" style="width:100%;max-width:900px;aspect-ratio:15/8;border-radius:14px;box-shadow:0 14px 40px rgba(0,0,0,.6);cursor:crosshair;touch-action:none;"></canvas>
      <div id="bpSunk" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-height:30px;font-size:12px;color:#b8c7d8;">
        <span>Versenkte Kugeln:</span>
        <span id="bpSunkList" style="display:flex;gap:6px;flex-wrap:wrap;"></span>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#bpCanvas');
  const ctx = canvas.getContext('2d');
  const elP1 = container.querySelector('#bpP1');
  const elP2 = container.querySelector('#bpP2');
  const elSt = container.querySelector('#bpStatus');
  const elSunk = container.querySelector('#bpSunkList');

  const W = 900, H = 480, PAD = 40, R = 13.5;
  const LEFT = PAD, RIGHT = W - PAD, TOP = PAD, BOT = H - PAD;
  const POCKET_R = 23;
  const POCKETS = [
    [LEFT + 4, TOP + 4], [(LEFT + RIGHT) / 2, TOP - 2], [RIGHT - 4, TOP + 4],
    [LEFT + 4, BOT - 4], [(LEFT + RIGHT) / 2, BOT + 2], [RIGHT - 4, BOT - 4],
  ];

  let balls = [];
  let curPlayer = 1;
  let groups = { 1: null, 2: null }; // 'solid' | 'stripe'
  let sunkThisTurn = [];
  let foulBallInHand = false;
  let winner = 0;
  let dragging = false;
  let pointer = { x: 0, y: 0 };
  let rafId = 0;

  function rackBalls() {
    balls = [];
    curPlayer = 1;
    groups = { 1: null, 2: null };
    sunkThisTurn = [];
    foulBallInHand = false;
    winner = 0;

    // Weißer Spielball
    balls.push({ ...BALL_SPECS[0], x: LEFT + (RIGHT - LEFT) * 0.25, y: (TOP + BOT) / 2, vx: 0, vy: 0, pocketed: false });

    // Standard-8-Ball-Dreieck-Reihenfolge (Schwarz 8 in Reihe 3 Mitte, beide unteren Ecken gemischt voll/halb)
    const rackOrder = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
    const startX = LEFT + (RIGHT - LEFT) * 0.72;
    const midY = (TOP + BOT) / 2;
    const dx = R * 1.76;
    const dy = R * 2.03;
    let idx = 0;
    for (let col = 0; col < 5; col++) {
      for (let row = 0; row <= col; row++) {
        const spec = BALL_SPECS[rackOrder[idx++]];
        balls.push({
          ...spec,
          x: startX + col * dx,
          y: midY + (row - col / 2) * dy,
          vx: 0,
          vy: 0,
          pocketed: false,
        });
      }
    }
    syncHud('Spieler 1 stößt an · Ziehen zum Zielen & Stoßen');
  }

  function anyMoving() {
    return balls.some((b) => !b.pocketed && (Math.abs(b.vx) > 0.04 || Math.abs(b.vy) > 0.04));
  }

  function labelGroup(g) {
    return g === 'solid' ? 'Volle (1–7)' : g === 'stripe' ? 'Halbe (9–15)' : 'Offen';
  }

  function syncHud(msg) {
    elP1.textContent = `Spieler 1: ${labelGroup(groups[1])}`;
    elP2.textContent = `Spieler 2: ${labelGroup(groups[2])}`;
    elP1.style.background = curPlayer === 1 && !winner ? 'rgba(255,138,61,0.32)' : 'rgba(255,255,255,0.06)';
    elP2.style.background = curPlayer === 2 && !winner ? 'rgba(56,189,248,0.28)' : 'rgba(255,255,255,0.06)';
    elP1.style.border = curPlayer === 1 && !winner ? '1px solid #ffd24a' : '1px solid rgba(255,255,255,0.12)';
    elP2.style.border = curPlayer === 2 && !winner ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.12)';
    if (msg) elSt.textContent = msg;

    const sunk = balls.filter((b) => b.pocketed && b.num !== 0);
    elSunk.innerHTML = sunk.length
      ? sunk.map((b) => `<span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:${b.color};color:${b.num===8?'#fff':'#111'};font-weight:900;font-size:11px;border:${b.stripe?'2px dashed #fff':'1px solid rgba(255,255,255,.5)'};">${b.num}</span>`).join('')
      : '<span style="opacity:.6">noch keine</span>';
  }

  function resolveTurnEnd() {
    if (winner) return;
    const white = balls[0];
    const eightSunk = sunkThisTurn.some((b) => b.num === 8);
    const whiteFoul = white.pocketed;
    const pGroup = groups[curPlayer];

    if (eightSunk) {
      const myRemaining = pGroup
        ? balls.filter((b) => !b.pocketed && b.num !== 0 && b.num !== 8 && (pGroup === 'solid' ? b.num < 8 : b.num > 8)).length
        : 1;
      winner = (!whiteFoul && myRemaining === 0) ? curPlayer : (curPlayer === 1 ? 2 : 1);
      syncHud(`Spieler ${winner} gewinnt die Partie!`);
      sunkThisTurn = [];
      return;
    }

    if (whiteFoul) {
      white.pocketed = false;
      white.vx = 0; white.vy = 0;
      white.x = LEFT + (RIGHT - LEFT) * 0.25;
      white.y = (TOP + BOT) / 2;
      foulBallInHand = true;
      curPlayer = curPlayer === 1 ? 2 : 1;
      syncHud(`Foul! Weiß versenkt → Spieler ${curPlayer} hat Ball in Hand (klicken zum Platzieren)`);
      sunkThisTurn = [];
      return;
    }

    const colorSunk = sunkThisTurn.filter((b) => b.num !== 0 && b.num !== 8);
    if (!groups[curPlayer] && colorSunk.length) {
      const isSolid = colorSunk[0].num < 8;
      groups[curPlayer] = isSolid ? 'solid' : 'stripe';
      groups[curPlayer === 1 ? 2 : 1] = isSolid ? 'stripe' : 'solid';
    }

    const mineSunk = colorSunk.some((b) => !groups[curPlayer] || (groups[curPlayer] === 'solid' ? b.num < 8 : b.num > 8));
    if (mineSunk) {
      syncHud(`Treffer! Spieler ${curPlayer} bleibt dran`);
    } else {
      curPlayer = curPlayer === 1 ? 2 : 1;
      syncHud(`Spieler ${curPlayer} ist am Zug`);
    }
    sunkThisTurn = [];
  }

  function stepPhysics() {
    let wasMoving = anyMoving();
    for (let sub = 0; sub < 2; sub++) {
      for (const b of balls) {
        if (b.pocketed) continue;
        b.x += b.vx * 0.5;
        b.y += b.vy * 0.5;

        // Taschen prüfen
        for (const [px, py] of POCKETS) {
          if (Math.hypot(b.x - px, b.y - py) < POCKET_R - 2) {
            b.pocketed = true; b.vx = 0; b.vy = 0;
            sunkThisTurn.push(b);
            break;
          }
        }
        if (b.pocketed) continue;

        if (b.x - R < LEFT) { b.x = LEFT + R; b.vx *= -0.82; }
        if (b.x + R > RIGHT) { b.x = RIGHT - R; b.vx *= -0.82; }
        if (b.y - R < TOP) { b.y = TOP + R; b.vy *= -0.82; }
        if (b.y + R > BOT) { b.y = BOT - R; b.vy *= -0.82; }
      }

      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (a.pocketed) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (b.pocketed) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0 && dist < R * 2) {
            const nx = dx / dist, ny = dy / dist;
            const overlap = (R * 2 - dist) * 0.5;
            a.x -= nx * overlap; a.y -= ny * overlap;
            b.x += nx * overlap; b.y += ny * overlap;
            const rvx = a.vx - b.vx, rvy = a.vy - b.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn > 0) {
              const imp = vn * 0.96;
              a.vx -= imp * nx; a.vy -= imp * ny;
              b.vx += imp * nx; b.vy += imp * ny;
            }
          }
        }
      }
    }

    for (const b of balls) {
      if (b.pocketed) continue;
      b.vx *= 0.986; b.vy *= 0.986;
      if (Math.hypot(b.vx, b.vy) < 0.05) { b.vx = 0; b.vy = 0; }
    }

    if (wasMoving && !anyMoving()) resolveTurnEnd();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // Mahagoni-Rahmen
    ctx.fillStyle = '#5b2a12';
    ctx.beginPath(); ctx.roundRect(0, 0, W, H, 18); ctx.fill();
    ctx.strokeStyle = '#d4a33b'; ctx.lineWidth = 2; ctx.strokeRect(10, 10, W - 20, H - 20);
    // Filz
    ctx.fillStyle = '#0d6e3a';
    ctx.fillRect(LEFT, TOP, RIGHT - LEFT, BOT - TOP);
    // Kopf-Linie
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(LEFT + (RIGHT - LEFT) * 0.25, TOP); ctx.lineTo(LEFT + (RIGHT - LEFT) * 0.25, BOT); ctx.stroke();

    for (const [px, py] of POCKETS) {
      ctx.fillStyle = '#090d11';
      ctx.beginPath(); ctx.arc(px, py, POCKET_R, 0, Math.PI * 2); ctx.fill();
    }

    for (const b of balls) {
      if (b.pocketed) continue;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.arc(b.x + 2, b.y + 3, R, 0, Math.PI * 2); ctx.fill();

      ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
      ctx.fillStyle = b.stripe ? '#f5f2e9' : b.color;
      ctx.fill();
      if (b.stripe) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - R, b.y - R * 0.52, R * 2, R * 1.04);
        ctx.restore();
      }
      if (b.num > 0) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(b.x, b.y, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111';
        ctx.font = 'bold 8.5px system-ui';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(b.num), b.x, b.y + 0.5);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.beginPath(); ctx.arc(b.x - 4, b.y - 4, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    const white = balls[0];
    if (dragging && white && !white.pocketed && !anyMoving() && !winner) {
      const dx = white.x - pointer.x, dy = white.y - pointer.y;
      const dist = Math.min(180, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      if (dist > 6) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(white.x, white.y);
        ctx.lineTo(white.x + Math.cos(ang) * 420, white.y + Math.sin(ang) * 420); ctx.stroke();
        ctx.setLineDash([]);
        // Queue zeichnen
        ctx.strokeStyle = '#d4a36a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(white.x - Math.cos(ang) * (18 + dist * 0.35), white.y - Math.sin(ang) * (18 + dist * 0.35));
        ctx.lineTo(white.x - Math.cos(ang) * (190 + dist * 0.35), white.y - Math.sin(ang) * (190 + dist * 0.35));
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function toBoard(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (anyMoving() || winner) return;
    const pt = toBoard(e);
    if (foulBallInHand) {
      balls[0].x = Math.max(LEFT + R, Math.min(RIGHT - R, pt.x));
      balls[0].y = Math.max(TOP + R, Math.min(BOT - R, pt.y));
      foulBallInHand = false;
      syncHud(`Spieler ${curPlayer}: Weiß platziert · jetzt ziehen & stoßen`);
      return;
    }
    dragging = true;
    pointer = pt;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    pointer = toBoard(e);
  });

  canvas.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    const white = balls[0];
    const dx = white.x - pointer.x, dy = white.y - pointer.y;
    const dist = Math.min(180, Math.hypot(dx, dy));
    if (dist > 8 && !anyMoving() && !winner) {
      const spd = (dist / 180) * 20;
      const ang = Math.atan2(dy, dx);
      white.vx = Math.cos(ang) * spd;
      white.vy = Math.sin(ang) * spd;
      sunkThisTurn = [];
    }
  });

  container.querySelector('#bpReset').addEventListener('click', rackBalls);
  rackBalls();

  function tick() {
    stepPhysics();
    draw();
    rafId = requestAnimationFrame(tick);
  }
  tick();
  return () => cancelAnimationFrame(rafId);
}
