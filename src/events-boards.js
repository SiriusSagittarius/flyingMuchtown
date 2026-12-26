/**
 * 3D Event-Tafeln in Much City (Kirchplatz, Spielhalle/Billardhalle, Rathaus) +
 * Lieferaufträge ("Geld verdienen & XP sammeln").
 */
import * as THREE from 'three';

export const EVENT_BOARDS = [
  { id: 'board_kirchplatz', name: 'Event-Tafel Kirchplatz', x: 368, z: -60, ry: -0.18 },
  { id: 'board_spielhalle', name: 'Event-Tafel Spielhalle', x: 168, z: -33, ry: 0.08 },
  { id: 'board_rathaus', name: 'Event-Tafel Rathaus', x: 17.2, z: -85.5, ry: 0.14 },
];

export const DELIVERY_JOBS = [
  {
    id: 'broetchen',
    name: '🥖 Bäcker-Express',
    desc: 'Frische Brötchen bei Café-Bäckerei Heimann abholen und ans Rathaus liefern.',
    pickup: { label: 'Bäckerei Heimann', x: 233, z: -38 },
    dropoff: { label: 'Rathaus Much', x: 10, z: -86 },
    reward: 120,
    xp: 90,
  },
  {
    id: 'einkauf',
    name: '📦 West–Ost Supermarkt-Kurier',
    desc: 'Lieferung bei Penny / Norma abholen und quer durch Much zu REWE / Aldi bringen.',
    pickup: { label: 'Penny / Norma (West)', x: -460, z: 54 },
    dropoff: { label: 'REWE / Aldi (Ost)', x: 590, z: 62 },
    reward: 210,
    xp: 150,
  },
  {
    id: 'kapelle',
    name: '🕯️ Nordhöhen-Paket',
    desc: 'Päckchen auf der Hauptstraße einsammeln und hoch zum Parkplatz Fatimakapelle bringen.',
    pickup: { label: 'Hauptstraße 28', x: 258, z: -42 },
    dropoff: { label: 'Parkplatz Fatimakapelle', x: 368, z: -478 },
    reward: 240,
    xp: 180,
  },
  {
    id: 'fahrschule',
    name: '⛽ Werkstatt-Teile Kurier',
    desc: 'Ersatzteile von der Ost-Ausfahrt (Tankstelle) direkt zur Fahrschule Neukirchen liefern.',
    pickup: { label: 'Aral-Tankstelle / Marienfelder Str.', x: 627.5, z: -4.9 },
    dropoff: { label: 'Fahrschule Neukirchen', x: 86, z: -54 },
    reward: 170,
    xp: 125,
  },
];

function makeBoardTexture(title) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#141d28';
  g.fillRect(0, 0, 512, 320);
  g.fillStyle = '#ff9838';
  g.fillRect(0, 0, 512, 60);
  g.fillStyle = '#181002';
  g.font = '900 30px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('📋 EVENT-TAFEL MUCH', 256, 40);
  g.fillStyle = '#7ef0c0';
  g.font = '700 20px system-ui, sans-serif';
  g.fillText(title, 256, 94);

  const flyers = [
    { x: 24, y: 118, w: 145, h: 174, bg: '#20364c', bd: '#4fd2ff', head: '🧹 RUNDFLÜGE', l1: 'Blau / Grün / Lila', l2: 'Tore auf Abruf' },
    { x: 184, y: 118, w: 145, h: 174, bg: '#3b2418', bd: '#ff9d3b', head: '🏁 RENNEN', l1: 'Zeit & Position', l2: 'Gegen Geist fahren' },
    { x: 344, y: 118, w: 145, h: 174, bg: '#193626', bd: '#4eff9e', head: '📦 AUFTRÄGE', l1: 'Liefern & XP', l2: 'Coins für Bank' },
  ];
  for (const f of flyers) {
    g.fillStyle = f.bg;
    g.fillRect(f.x, f.y, f.w, f.h);
    g.strokeStyle = f.bd;
    g.lineWidth = 4;
    g.strokeRect(f.x, f.y, f.w, f.h);
    g.fillStyle = f.bd;
    g.font = '800 16px system-ui, sans-serif';
    g.fillText(f.head, f.x + f.w / 2, f.y + 38);
    g.fillStyle = '#e8eef5';
    g.font = '600 14px system-ui, sans-serif';
    g.fillText(f.l1, f.x + f.w / 2, f.y + 84);
    g.fillText(f.l2, f.x + f.w / 2, f.y + 114);
    g.fillStyle = '#ffd24a';
    g.font = '800 15px system-ui, sans-serif';
    g.fillText('[F] Öffnen', f.x + f.w / 2, f.y + 152);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEventBoardSystem({
  scene,
  groundAt,
  profile,
  explore,
  race,
  RACE_TRACKS,
  onStartRace,
  onShowExploreOnMap,
  onStartRundflug,
  onStopRundflug,
  onRouteNav,
  onToast,
  onBanner,
  onBeforeOpen,
  onCloseModal,
  onOpenStartLock,
  onStartDeathmatch,
}) {
  const boardGroup = new THREE.Group();
  boardGroup.name = 'muchEventBoards';
  scene.add(boardGroup);

  const jobBeaconGroup = new THREE.Group();
  jobBeaconGroup.name = 'deliveryBeacon';
  scene.add(jobBeaconGroup);

  const boards = [];
  let activeJob = null; // { job, stage: 'pickup' | 'dropoff' }
  let activeTab = 'rundflug';
  let raceModeChoice = 'time';

  function buildBoardsForMap(mapId) {
    while (boardGroup.children.length) {
      const c = boardGroup.children[0];
      boardGroup.remove(c);
      c.traverse((m) => {
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
          else m.material.dispose();
        }
      });
    }
    boards.length = 0;
    if (mapId !== 'much') return;

    const woodMat = new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.78 });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#222c38', roughness: 0.45, metalness: 0.5 });

    for (const b of EVENT_BOARDS) {
      const g = new THREE.Group();
      const y = groundAt(b.x, b.z);
      for (const sx of [-1.25, 1.25]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 8), woodMat);
        post.position.set(sx, 1.25, 0);
        g.add(post);
      }
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.85, 0.14), frameMat);
      box.position.set(0, 1.75, 0);
      const faceMat = new THREE.MeshBasicMaterial({ map: makeBoardTexture(b.name.replace('Event-Tafel ', '')) });
      const front = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.65), faceMat);
      front.position.set(0, 1.75, 0.08);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.65), faceMat);
      back.rotation.y = Math.PI;
      back.position.set(0, 1.75, -0.08);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.14, 0.45), woodMat);
      roof.position.set(0, 2.72, 0);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.45, 24),
        new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.08, 0.9);
      g.add(box, front, back, roof, ring);
      g.position.set(b.x, y, b.z);
      g.rotation.y = b.ry;
      g.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.raycast = () => {};
        }
      });
      boardGroup.add(g);
      boards.push({ ...b, y, group: g, ring });
    }
  }

  function rebuildJobBeacon() {
    while (jobBeaconGroup.children.length) {
      const c = jobBeaconGroup.children[0];
      jobBeaconGroup.remove(c);
      c.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
    }
    if (!activeJob) return;
    const pt = activeJob.stage === 'pickup' ? activeJob.job.pickup : activeJob.job.dropoff;
    const gy = groundAt(pt.x, pt.z);
    const col = activeJob.stage === 'pickup' ? '#ffd24a' : '#4eff9e';
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 2.9, 28),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pt.x, gy + 0.14, pt.z);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.35, 34, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, fog: false }),
    );
    beam.position.set(pt.x, gy + 17, pt.z);
    ring.raycast = () => {}; beam.raycast = () => {};
    jobBeaconGroup.add(ring, beam);
  }

  function startDelivery(jobId) {
    const job = DELIVERY_JOBS.find((j) => j.id === jobId);
    if (!job) return;
    activeJob = { job, stage: 'pickup' };
    rebuildJobBeacon();
    onRouteNav?.(job.pickup.x, job.pickup.z);
    onBanner?.(`📦 AUFTRAG: ${job.name} – Abholung markiert!`);
    onToast?.(`Abholen bei ${job.pickup.label} (Ziel auf Karte/Navi gesetzt)`);
    renderModal();
  }

  function cancelDelivery() {
    if (!activeJob) return;
    activeJob = null;
    rebuildJobBeacon();
    renderModal();
  }

  function update(dt, playerPos) {
    const t = performance.now() * 0.003;
    for (const b of boards) b.ring.scale.setScalar(1 + 0.07 * Math.sin(t + b.x));
    if (activeJob && playerPos) {
      const pt = activeJob.stage === 'pickup' ? activeJob.job.pickup : activeJob.job.dropoff;
      if (Math.hypot(playerPos.x - pt.x, playerPos.z - pt.z) < 5.5) {
        if (activeJob.stage === 'pickup') {
          activeJob.stage = 'dropoff';
          rebuildJobBeacon();
          onRouteNav?.(activeJob.job.dropoff.x, activeJob.job.dropoff.z);
          onBanner?.(`📦 ABGEHOLT! Jetzt zu: ${activeJob.job.dropoff.label}`);
          onToast?.(`Geliefert nach ${activeJob.job.dropoff.label} → +${activeJob.job.reward} 🪙`);
        } else {
          const j = activeJob.job;
          profile.addCoins(j.reward);
          const xpRes = profile.addXp?.(j.xp);
          profile.bumpStat?.('deliveries', 1);
          activeJob = null;
          rebuildJobBeacon();
          onBanner?.(`✅ GELIEFERT! +${j.reward} 🪙 · +${j.xp} XP`);
          onToast?.(`Auftrag „${j.name}“ abgeschlossen!${xpRes?.leveledUp ? ` 🎉 LEVEL UP → Level ${xpRes.level}!` : ''}`);
        }
      }
    }
    void dt;
  }

  function nearestBoard(pos) {
    if (!pos) return null;
    let best = null, bd = 6.8;
    for (const b of boards) {
      const d = Math.hypot(pos.x - b.x, pos.z - b.z);
      if (d < bd && Math.abs(pos.y - (b.y + 1.6)) < 6) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  // Modal-Steuerung
  const modal = document.getElementById('eventBoardModal');
  const titleEl = document.getElementById('eventBoardTitle');
  const bodyEl = document.getElementById('eventBoardBody');

  function renderModal() {
    if (!modal || !bodyEl) return;
    modal.querySelectorAll('[data-ebtab]').forEach((btn) => {
      const on = btn.dataset.ebtab === activeTab;
      btn.classList.toggle('primary', on);
    });

    if (activeTab === 'rundflug') {
      const routes = explore.routesForMap('much');
      const curId = explore.active ? explore.activeRoute?.id : null;
      bodyEl.innerHTML = `
        <div style="font-size:13px;color:var(--muted);margin-bottom:10px">
          Wähle einen farbigen Rundflug aus – erst dann erscheinen die passenden Tore &amp; Ringe in Much City und auf deiner Karte.
          ${curId ? '<button type="button" id="ebStopRundflug" class="btn" style="margin-left:10px;padding:5px 10px;min-width:0;border-color:#ff6a6a;color:#ffb4b4">⏹ Rundflug beenden</button>' : ''}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px">
          ${routes.map((r) => `
            <div style="background:#121a24;border:2px solid ${curId === r.id ? r.color : 'rgba(255,255,255,0.14)'};border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;text-align:left">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <span style="font-weight:900;color:#fff;font-size:15px"><span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${r.color};margin-right:6px"></span>${r.name}</span>
              </div>
              <span style="font-size:11.5px;font-weight:800;color:${r.color}">${r.badge} · +${r.xp} XP</span>
              <div style="font-size:12.5px;color:var(--muted);line-height:1.4;flex:1">${r.desc}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn" data-rf-map="${r.id}" style="min-width:0;padding:7px 10px;font-size:12px">🗺️ Auf Karte</button>
                <button type="button" class="btn primary" data-rf-start="${r.id}" style="min-width:0;padding:7px 12px;font-size:12px">${curId === r.id ? '↻ Neu starten' : '▶ Starten'}</button>
              </div>
            </div>`).join('')}
        </div>`;
      bodyEl.querySelector('#ebStopRundflug')?.addEventListener('click', () => { onStopRundflug?.(); renderModal(); });
      bodyEl.querySelectorAll('[data-rf-map]').forEach((b) => b.addEventListener('click', () => {
        close();
        onShowExploreOnMap?.(b.dataset.rfMap);
      }));
      bodyEl.querySelectorAll('[data-rf-start]').forEach((b) => b.addEventListener('click', () => {
        close();
        onStartRundflug?.(b.dataset.rfStart);
      }));
    } else if (activeTab === 'rennen') {
      const tracks = RACE_TRACKS.filter((t) => t.mapId === 'much' || profile.level >= 2);
      bodyEl.innerHTML = `
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
          <span style="font-size:13px;color:var(--muted)">Rennmodus:</span>
          <button type="button" class="btn ${raceModeChoice === 'time' ? 'primary' : ''}" id="ebModeTime" style="min-width:0;padding:6px 12px;font-size:12.5px">⏱️ Zeitrennen (mit eigenem Geist)</button>
          <button type="button" class="btn ${raceModeChoice === 'position' ? 'primary' : ''}" id="ebModePos" style="min-width:0;padding:6px 12px;font-size:12.5px">🏆 Positionsrennen</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px">
          ${tracks.map((tr) => {
            const best = profile.bestRaces[tr.id];
            const hasGhost = !!profile.getGhost?.(tr.id);
            const locked = tr.mapId !== 'much' && profile.level < 2;
            return `
              <div style="background:#121a24;border:2px solid rgba(255,255,255,0.14);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;text-align:left;${locked ? 'opacity:0.55' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <span style="font-weight:900;color:#fff;font-size:15px">${tr.name}</span>
                  <span style="font-size:11px;font-weight:800;color:var(--accent-2)">${tr.badge}</span>
                </div>
                <div style="font-size:12.5px;color:var(--muted);line-height:1.4;flex:1">${tr.desc}</div>
                <div style="font-size:12px;color:var(--mint);font-weight:700">
                  Belohnung: +${tr.reward} 🪙 ${best ? `· Bestzeit: ${best.toFixed(1)} s` : ''} ${hasGhost ? '· 👻 Geist aktiv' : ''}
                </div>
                <button type="button" class="btn primary" data-rc-start="${tr.id}" ${locked ? 'disabled' : ''} style="min-width:0;padding:8px 12px;font-size:12.5px">
                  ${locked ? '🔒 Ab Level 2 (Overath)' : '🏁 Strecke starten'}
                </button>
              </div>`;
          }).join('')}
        </div>`;
      bodyEl.querySelector('#ebModeTime')?.addEventListener('click', () => { raceModeChoice = 'time'; renderModal(); });
      bodyEl.querySelector('#ebModePos')?.addEventListener('click', () => { raceModeChoice = 'position'; renderModal(); });
      bodyEl.querySelectorAll('[data-rc-start]').forEach((b) => b.addEventListener('click', () => {
        close();
        onStartRace?.(b.dataset.rcStart, raceModeChoice);
      }));
    } else if (activeTab === 'dm') {
      // Deathmatch auf eigener Karte (src/kistenfeld-level.js), Start über main.js → startDeathmatch
      bodyEl.innerHTML = `
        <div style="font-size:13px;color:var(--muted);margin-bottom:10px">
          Eigene Karten fürs Kräftemessen mit anderen Spielern. Getroffen wird mit Farbe – es gibt kein Blut.
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px">
          <div style="background:#121a24;border:2px solid #ff8a3d;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;text-align:left">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <span style="font-weight:900;color:#fff;font-size:15px">📦 Kistenfeld</span>
              <span style="font-size:11px;font-weight:800;color:#ff8a3d">bis 24 Spieler</span>
            </div>
            <div style="font-size:12.5px;color:var(--muted);line-height:1.4;flex:1">
              Bunte Kisten zum Draufspringen und Verstecken, in der Mitte eine Pyramide. Wer getroffen wird, ist nach
              3 Sekunden wieder da. Allein? Dann übst du an den Zielscheiben, bis jemand kommt.
            </div>
            <div style="font-size:12px;color:var(--mint);font-weight:700">Nur am PC: WASD laufen · Leertaste springen · Maus zielen und schießen</div>
            <button type="button" class="btn primary" data-dm-start="kistenfeld" style="min-width:0;padding:8px 12px;font-size:12.5px">⚔️ Ins Kistenfeld</button>
          </div>
          <div style="background:#121a24;border:1px dashed rgba(255,255,255,0.18);border-radius:10px;padding:14px;text-align:left;opacity:0.7">
            <div style="font-weight:900;color:#fff;font-size:15px">🔒 Weitere Karten</div>
            <div style="font-size:12.5px;color:var(--muted);line-height:1.4;margin-top:6px">Kommen später dazu.</div>
          </div>
        </div>`;
      bodyEl.querySelector('[data-dm-start]')?.addEventListener('click', () => {
        close();
        onStartDeathmatch?.('kistenfeld');
      });
    } else if (activeTab === 'jobs') {
      bodyEl.innerHTML = `
        <div style="font-size:13px;color:var(--muted);margin-bottom:10px">
          Verdiene Coins (Bargeld) und Erfahrung (XP für höhere Level). Sichere dein Geld anschließend bei der <b>VR-Bank</b> oder <b>Kreissparkasse</b>!
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px">
          ${DELIVERY_JOBS.map((j) => {
            const isAct = activeJob?.job?.id === j.id;
            return `
              <div style="background:#121a24;border:2px solid ${isAct ? '#4eff9e' : 'rgba(255,255,255,0.14)'};border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;text-align:left">
                <div style="font-weight:900;color:#fff;font-size:15px">${j.name}</div>
                <div style="font-size:12.5px;color:var(--muted);line-height:1.4;flex:1">${j.desc}</div>
                <div style="font-size:12px;color:#ffd24a;font-weight:700">🏆 +${j.reward} 🪙 · +${j.xp} XP</div>
                <button type="button" class="btn ${isAct ? '' : 'primary'}" data-job-id="${j.id}" style="min-width:0;padding:8px 12px;font-size:12.5px">
                  ${isAct ? (activeJob.stage === 'pickup' ? '⏹ Abbrechen (zur Abholung)' : '⏹ Abbrechen (zur Abgabe)') : '▶ Auftrag annehmen'}
                </button>
              </div>`;
          }).join('')}
        </div>`;
      bodyEl.querySelectorAll('[data-job-id]').forEach((b) => b.addEventListener('click', () => {
        if (activeJob?.job?.id === b.dataset.jobId) cancelDelivery();
        else { startDelivery(b.dataset.jobId); close(); onOpenStartLock?.(); }
      }));
    } else {
      const unlocks = [
        { lv: 2, name: 'Überland-Rennen: Much → Overath', desc: 'Die 12-km-Rennstrecke ins Bergische Tal.' },
        { lv: 3, name: 'Golfplatz (Burg Overbach)', desc: 'Eigene Map mit Buggy-Rennen & spielbarem Golf.' },
        { lv: 4, name: 'Gewerbegebiet Bövingen', desc: 'Eigene Map für Skateboard, Inline-Skates & Kurier-Rennen.' },
        { lv: 5, name: 'Reichenstein', desc: 'Eigene Ortschaft-Map – erreichbar über Much-Ausfahrt.' },
        { lv: 6, name: 'Sommerhausen', desc: 'Eigene Höhen-Map mit Ausblick & Strecken.' },
      ];
      bodyEl.innerHTML = `
        <div style="font-size:13px;color:var(--mint);margin-bottom:10px;font-weight:700">
          Dein Fortschritt: ⭐ Level ${profile.level} (${profile.xp} XP) · In Much darfst du am PC auch zu Fuß schießen: Kaputt geht nichts, und verletzt wird niemand.
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px">
          ${unlocks.map((u) => {
            const ok = profile.level >= u.lv;
            return `
              <div style="background:#101720;border:1px solid ${ok ? '#4eff9e' : 'rgba(255,255,255,0.12)'};border-radius:10px;padding:12px;text-align:left;opacity:${ok ? 1 : 0.72}">
                <div style="font-weight:800;font-size:14px;color:${ok ? '#7ef0c0' : '#ffd24a'}">${ok ? '✓ FREIGESCHALTET' : `🔒 Ab Level ${u.lv}`} · ${u.name}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:4px;line-height:1.4">${u.desc}</div>
              </div>`;
          }).join('')}
        </div>`;
    }
  }

  function open(boardTitle = 'Event-Tafel Much', defaultTab = 'rundflug') {
    if (!modal) return;
    onBeforeOpen?.();
    activeTab = defaultTab;
    if (titleEl) titleEl.textContent = `📋 ${boardTitle.toUpperCase()}`;
    document.exitPointerLock?.();
    modal.style.display = 'flex';
    renderModal();
  }

  function close() {
    if (modal) modal.style.display = 'none';
  }

  if (modal) {
    modal.querySelectorAll('[data-ebtab]').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      activeTab = btn.dataset.ebtab;
      renderModal();
    }));
    document.getElementById('eventBoardCloseBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      close();
      onCloseModal?.();
    });
  }

  return {
    get isOpen() { return !!(modal && modal.style.display === 'flex'); },
    get activeJob() { return activeJob; },
    get boardPositions() { return boards; },
    buildBoardsForMap,
    nearestBoard,
    open,
    close,
    update,
    cancelDelivery,
    getMapPin() {
      if (!activeJob) return null;
      const pt = activeJob.stage === 'pickup' ? activeJob.job.pickup : activeJob.job.dropoff;
      return {
        x: pt.x,
        z: pt.z,
        icon: activeJob.stage === 'pickup' ? '📦' : '📍',
        label: activeJob.stage === 'pickup' ? `Abholen: ${pt.label}` : `Liefern: ${pt.label}`,
        color: activeJob.stage === 'pickup' ? '#ffd24a' : '#4eff9e',
      };
    },
  };
}
