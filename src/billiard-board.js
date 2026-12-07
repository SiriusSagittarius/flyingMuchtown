/**
 * Bestenliste der Billardhalle: wird auf diesem Gerät gespeichert (localStorage) und als
 * Kreidetafel mit Holzrahmen an die Wand der Billardhalle gemalt.
 *  - Zu zweit: Siege je Spielername (bei gleich vielen Siegen steht vorne, wer weniger Spiele brauchte)
 *  - Allein:   wenigste Stöße, um alle 15 Kugeln abzuräumen (je Name das beste Ergebnis)
 */
import * as THREE from 'three';

const KEY = 'fm.billiard.scores';
const SHOW = 8;          // Zeilen je Spalte auf der Tafel
const KEEP = 50;         // gespeicherte Einträge je Liste
const FONT = '"Segoe UI", system-ui, sans-serif';

const today = () => new Date().toISOString().slice(0, 10);

/** Spielername säubern: keine Steuer- und Sonderzeichen, höchstens 16 Zeichen. */
export function cleanName(v, fallback = 'Spieler') {
  const s = String(v ?? '').replace(/[\u0000-\u001f\u007f<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s || fallback;
}

function load() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { d = {}; }
  const duo = {};
  if (d.duo && typeof d.duo === 'object') {
    for (const [k, e] of Object.entries(d.duo)) {
      if (!e) continue;
      duo[k] = { name: cleanName(e.name), wins: Math.max(0, Math.floor(+e.wins || 0)), games: Math.max(0, Math.floor(+e.games || 0)) };
    }
  }
  const solo = Array.isArray(d.solo)
    ? d.solo.filter((e) => e && +e.shots > 0).map((e) => ({ name: cleanName(e.name), shots: Math.floor(+e.shots), date: String(e.date || '').slice(0, 10) }))
    : [];
  return { duo, solo };
}

function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* voll oder gesperrt: dann eben nicht */ }
}

const duoTop = (d) => Object.values(d.duo).sort((a, b) => b.wins - a.wins || a.games - b.games || a.name.localeCompare(b.name));

/** Spiel zu zweit eintragen. Gibt den Platz des Siegers zurück. */
export function recordDuo(winner, loser) {
  const d = load();
  for (const [name, won] of [[winner, 1], [loser, 0]]) {
    const k = name.toLowerCase();
    const e = d.duo[k] || (d.duo[k] = { name, wins: 0, games: 0 });
    e.name = name;
    e.games += 1;
    e.wins += won;
  }
  const list = duoTop(d);
  if (list.length > KEEP) {
    for (const e of list.slice(KEEP)) delete d.duo[e.name.toLowerCase()];
  }
  save(d);
  return duoTop(d).findIndex((e) => e.name.toLowerCase() === winner.toLowerCase()) + 1;
}

/** Allein abgeräumt eintragen. Gibt { rank, improved, best } zurück (best = Bestwert dieses Namens). */
export function recordSolo(name, shots) {
  const d = load();
  const k = name.toLowerCase();
  const old = d.solo.find((e) => e.name.toLowerCase() === k);
  let improved = false;
  if (!old) {
    d.solo.push({ name, shots, date: today() });
    improved = true;
  } else if (shots < old.shots) {
    old.shots = shots;
    old.name = name;
    old.date = today();
    improved = true;
  }
  d.solo.sort((a, b) => a.shots - b.shots || a.date.localeCompare(b.date));
  d.solo.length = Math.min(d.solo.length, KEEP);
  save(d);
  const at = d.solo.findIndex((e) => e.name.toLowerCase() === k);
  return { rank: at + 1, improved, best: at >= 0 ? d.solo[at].shots : shots };
}

/**
 * Tafel an die Wand hängen. Position = Mitte der Tafel, ry = Drehung um die Hochachse
 * (0 = Tafel zeigt nach +Z). refresh({ list: 'duo' | 'solo', name }) malt neu und hebt die Zeile hervor.
 */
export function createScoreBoard(scene, { x = 0, y = 2, z = 0, ry = 0, w = 3, h = 1.8 } = {}) {
  const cw = 1024;
  const ch = Math.round((cw * h) / w);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = ry;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.position.z = 0.012;
  group.add(face);
  const wood = new THREE.MeshStandardMaterial({ color: '#5a3520', roughness: 0.55 });
  const f = 0.08;
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * f, h + 2 * f, 0.02), wood);
  group.add(back);
  for (const [bw, bh, bx, by] of [
    [w + 2 * f, f, 0, (h + f) / 2],
    [w + 2 * f, f, 0, -(h + f) / 2],
    [f, h, -(w + f) / 2, 0],
    [f, h, (w + f) / 2, 0],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.06), wood);
    m.position.set(bx, by, 0.02);
    group.add(m);
  }
  // Kreideablage unter der Tafel
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.03, 0.08), wood);
  ledge.position.set(0, -(h / 2 + f + 0.015), 0.04);
  group.add(ledge);
  scene.add(group);

  let mark = null;

  function fit(text, maxW) {
    if (g.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && g.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }

  function column(x0, title, unit, subUnit, rows, markName) {
    const colW = cw / 2 - 64;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#7ef0c0';
    g.font = `800 27px ${FONT}`;
    g.fillText(fit(title, colW), x0, 160);
    g.fillStyle = 'rgba(220,240,230,0.6)';
    g.font = `600 18px ${FONT}`;
    g.fillText('Name', x0 + 52, 198);
    g.textAlign = 'right';
    g.fillText(unit, x0 + colW - 84, 198);
    g.fillText(subUnit, x0 + colW, 198);

    if (!rows.length) {
      g.textAlign = 'left';
      g.fillStyle = 'rgba(220,240,230,0.55)';
      g.font = `italic 500 24px ${FONT}`;
      g.fillText('Noch niemand eingetragen –', x0 + 8, 252);
      g.fillText('spiel eine Runde!', x0 + 8, 288);
      return;
    }
    rows.forEach((r, i) => {
      const y = 238 + i * 44;
      if (markName && r.name.toLowerCase() === markName.toLowerCase()) {
        g.fillStyle = 'rgba(255,210,74,0.22)';
        g.beginPath();
        if (g.roundRect) g.roundRect(x0 - 8, y - 20, colW + 16, 40, 8);
        else g.rect(x0 - 8, y - 20, colW + 16, 40);
        g.fill();
      }
      g.textAlign = 'right';
      g.fillStyle = i === 0 ? '#ffd24a' : i === 1 ? '#d9dee3' : i === 2 ? '#e0a46a' : '#cfe8da';
      g.font = `800 28px ${FONT}`;
      g.fillText(`${i + 1}.`, x0 + 40, y);
      g.textAlign = 'left';
      g.fillStyle = '#f2f7f4';
      g.font = `700 28px ${FONT}`;
      g.fillText(fit(r.name, colW - 52 - 170), x0 + 52, y);
      g.textAlign = 'right';
      g.fillStyle = '#ffe794';
      g.font = `800 30px ${FONT}`;
      g.fillText(r.val, x0 + colW - 84, y);
      g.fillStyle = 'rgba(220,240,230,0.6)';
      g.font = `500 19px ${FONT}`;
      g.fillText(r.sub, x0 + colW, y);
    });
  }

  function draw() {
    const d = load();
    const grd = g.createLinearGradient(0, 0, 0, ch);
    grd.addColorStop(0, '#173d2d');
    grd.addColorStop(1, '#0d241a');
    g.fillStyle = grd;
    g.fillRect(0, 0, cw, ch);
    // Kreidestaub (immer gleich verteilt)
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 220; i++) g.fillRect(rnd() * cw, rnd() * ch, 2 + rnd() * 3, 2);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd24a';
    g.font = `900 56px ${FONT}`;
    g.fillText('🎱 BESTENLISTE', cw / 2, 56);
    g.fillStyle = '#bfe0cf';
    g.font = `600 23px ${FONT}`;
    g.fillText('Billard-Vereinsheim · 8-Ball mit allen 15 Kugeln', cw / 2, 102);
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(40, 126); g.lineTo(cw - 40, 126);
    g.moveTo(cw / 2, 142); g.lineTo(cw / 2, ch - 54);
    g.stroke();

    const duo = duoTop(d).slice(0, SHOW).map((e) => ({ name: e.name, val: String(e.wins), sub: `${e.games}` }));
    const solo = d.solo.slice(0, SHOW).map((e) => ({
      name: e.name,
      val: String(e.shots),
      sub: e.date.length === 10 ? `${e.date.slice(8, 10)}.${e.date.slice(5, 7)}.` : '',
    }));
    column(40, '👥 ZU ZWEIT', 'Siege', 'Spiele', duo, mark?.list === 'duo' ? mark.name : null);
    column(cw / 2 + 24, '🎯 ALLEIN ABGERÄUMT', 'Stöße', 'am', solo, mark?.list === 'solo' ? mark.name : null);

    g.textAlign = 'center';
    g.fillStyle = 'rgba(220,240,230,0.5)';
    g.font = `500 18px ${FONT}`;
    g.fillText('Gespeichert auf diesem Gerät · Namen trägst du vor dem Spiel im Menü ein', cw / 2, ch - 26);
    tex.needsUpdate = true;
  }

  draw();
  return {
    group,
    refresh(m = null) {
      mark = m;
      draw();
    },
  };
}
