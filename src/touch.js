// Handy-Steuerung für den Erkundungsflug (im Querformat halten).
//
// Neigen lenkt (DeviceOrientation): nach vorne kippen = sinken, nach hinten = steigen, rechts/links = Kurve.
// Ausrichten (beim Start, mit ⟲ und nach jedem Drehen des Bildschirms): Man hält das Handy bequem und kurz ruhig, der
// Mittelwert dieser ruhigen Zeit wird die Mitte (nicht der Moment des Antippens, da wackelt das Handy). Liegt das Handy
// still (z. B. auf dem Tisch) oder ist es sehr weit gekippt, zählt die Neigung nicht.
//
// Bedienung im Gamepad-Stil: links ein Joystick (analog), rechts sechs Tasten als 2x3-Feld (Ansicht, HUD,
// Zauber/Gatling, Trick, Bremse, Gas/Boost), oben Pause, Navi, Auf-/Absteigen, Ausrichten und Neigung an/aus.
// Die Belegung wechselt mit dem Modus (setMode: 'fly' Besen, 'foot' zu Fuß, 'drive' Fahrzeug), siehe MAPS.
// Tricks entstehen aus Joystick-Richtung + Trick-Taste (TRICKS). Wischen auf freier Fläche dreht die Sicht.
// Browser geben die Neigungssensoren nur über HTTPS frei; iPhones fragen zusätzlich einmal nach Erlaubnis.

const D = Math.PI / 180;
const DEAD = 5 * D;              // Totzone um die Mitte (Handzittern lenkt nicht)
const SMOOTH = 0.1;              // s, Glättung der Sensorwerte
const CAL_STEADY = 3 * D;        // Ausrichten: so wenig darf das Handy wackeln …
const CAL_T = 0.8;               // … so lange (s), dann ist die Mitte gespeichert
const CAL_MAX = 5;               // spätestens nach so vielen Sekunden wird der Mittelwert genommen
const STILL = 0.5 * D;           // so wenig Bewegung in STILL_T: Das Handy liegt, in der Hand zittert es immer mehr
const STILL_T = 1.2;
const OUT = 65 * D;              // weiter von der Mitte weg: Neigung zählt nicht (weggelegt, falsch herum gehalten)
const HIST = 1.6;                // s Sensorwerte merken
const YAW_GAIN = 2.4;            // rad/s Drehung je rad Seitenneigung …
const YAW_MAX = 1.7;             // … höchstens
const PITCH_GAIN = 1.5;          // Blickneigung je rad Vor-/Rückneigung
const PITCH_MAX = 1.2;
const DRAG = 0.006;              // rad je Pixel beim Wischen

/** Gerät mit Touch als Hauptzeiger (Handy, Tablet). */
export const isTouchDevice = () =>
  matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);

const dz = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - DEAD);
const clamp = (v, a) => Math.max(-a, Math.min(a, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));    // Winkel auf -180° … 180°

export function createTouch({ onPause, onNav, onMove, onSpit, onAction, onCam, onHud, onBroom, onExit } = {}) {
  // Zustand: Joystick und gedrückte Tasten. Je Modus (Besen, zu Fuß, Fahrzeug) liegt auf denselben Feldern
  // etwas anderes, main.js liest immer dieselben Namen.
  const st = { sx: 0, sy: 0,                 // Joystick, -1 … 1 (sy positiv = nach vorne)
    thrust: false, brake: false, boost: false, turbo: false, fire: false, hand: false, jump: false };
  let mode = 'fly';                      // 'fly' | 'foot' | 'drive'
  // Neigen ist aus, bis man es selbst einschaltet (Knopf 📱): gelenkt wird mit dem Joystick. Die Wahl bleibt
  // gespeichert, und ohne Neigen fragt das Spiel den Sensor gar nicht erst an (kein Erlaubnis-Dialog, kein Ausrichten).
  let tiltOn = localStorage.getItem('rod.tilt') === '1', hasTilt = false, roll = 0, tp = 0, roll0 = 0, tp0 = 0;
  let calibrated = false, cal = null, calProg = 0, resting = false, outSince = 0, doneUntil = 0, lastT = 0, lastTh = null;
  let dragX = 0, dragY = 0, layer = null, tiltBtn = null, hint = null, shown = false, listening = false;
  const hist = [];                                   // { t, r, p }: ungeglättete Werte der letzten HIST Sekunden
  const now = () => performance.now() / 1000;

  // ---------- Sensor ----------
  /** Wie lange (s) das Handy bis jetzt höchstens um lim gewackelt hat (Neigung und Seitenneigung). */
  function steadyFor(t, lim) {
    if (!hist.length) return 0;
    const last = hist[hist.length - 1];
    let r0 = last.r, r1 = last.r, p0 = 0, p1 = 0, since = last.t;
    for (let i = hist.length - 1; i >= 0; i--) {
      const h = hist[i], dp = wrap(h.p - last.p);
      r0 = Math.min(r0, h.r); r1 = Math.max(r1, h.r); p0 = Math.min(p0, dp); p1 = Math.max(p1, dp);
      if (r1 - r0 > lim || p1 - p0 > lim) break;
      since = h.t;
    }
    return t - since;
  }
  /** Mitte = Mittelwert der Werte seit from. */
  function takeCenter(from) {
    const win = hist.filter((h) => h.t >= from);
    if (!win.length) return;
    const ref = win[0].p;
    roll0 = win.reduce((s, h) => s + h.r, 0) / win.length;
    tp0 = wrap(ref + win.reduce((s, h) => s + wrap(h.p - ref), 0) / win.length);
    calibrated = true; cal = null; calProg = 1; doneUntil = now() + 1.6;
  }
  function onOrientation(e) {
    if (e.beta == null || e.gamma == null) return;
    const t = now();
    const b = e.beta * D, g = e.gamma * D;
    // Schwerkraft im Gerätesystem (x rechts, y oben, z aus dem Bildschirm), dann in Bildschirmrichtung gedreht
    const gx = Math.sin(g) * Math.cos(b), gy = -Math.sin(b), gz = -Math.cos(g) * Math.cos(b);
    const th = (screen.orientation?.angle ?? window.orientation ?? 0) * D;
    const sx = gx * Math.cos(th) - gy * Math.sin(th), sy = gx * Math.sin(th) + gy * Math.cos(th);
    const r = Math.atan2(sx, Math.hypot(sy, gz));    // rechte Kante tiefer = positiv
    const p = Math.atan2(-sy, -gz);                  // 0 = flach, 90° = senkrecht vor dem Gesicht
    // Bildschirm gedreht (hochkant ↔ quer): alte Werte passen nicht mehr, neu ausrichten
    if (lastTh !== null && th !== lastTh) { hist.length = 0; hasTilt = false; if (tiltOn) api.calibrate(); }
    lastTh = th;
    if (!hasTilt) { roll = r; tp = p; lastT = t; }
    hasTilt = true;
    const k = 1 - Math.exp(-Math.min(0.2, t - lastT) / SMOOTH);
    roll += (r - roll) * k; tp = wrap(tp + wrap(p - tp) * k); lastT = t;
    hist.push({ t, r, p });
    while (hist.length && hist[0].t < t - HIST) hist.shift();
    resting = steadyFor(t, STILL) >= STILL_T;
    if (cal) {
      // Liegt das Handy (z. B. auf dem Tisch), wäre das keine Spielhaltung: warten, bis es in der Hand ist
      cal.lying = steadyFor(t, STILL) >= CAL_T;
      if (cal.lying) { calProg = 0; cal.t0 = t; }
      else {
        const st = steadyFor(t, CAL_STEADY);
        calProg = Math.min(1, Math.min(st, t - cal.t0) / CAL_T);
        if (calProg >= 1) takeCenter(t - CAL_T);
        else if (t - cal.t0 > CAL_MAX) takeCenter(t - 0.5);
      }
    }
    const out = calibrated && !cal && (Math.abs(wrap(roll - roll0)) > OUT || Math.abs(wrap(tp - tp0)) > OUT);
    outSince = out ? (outSince || t) : 0;
    syncHint();
  }
  function listen() {
    if (listening) return;
    listening = true;
    addEventListener('deviceorientation', onOrientation);
  }
  /** Neigen einschalten: Sensor-Erlaubnis holen (iPhone fragt einmal) und danach ausrichten. */
  async function startTilt() {
    try {
      const D0 = window.DeviceOrientationEvent;
      if (D0 && typeof D0.requestPermission === 'function') {
        if ((await D0.requestPermission()) === 'granted') listen();
      } else listen();
    } catch { /* abgelehnt: dann bleibt es beim Steuerkreuz */ }
    api.calibrate();
  }
  /** Hinweis in der Mitte: Ausrichten mit Fortschritt, „Mitte gespeichert“, „liegt still“, „zu weit gekippt“. */
  function syncHint() {
    if (!hint) return;
    const t = now();
    let html = '';
    if (tiltOn && hasTilt) {
      if (cal) html = `📱 Ausrichten<small>${cal.lying ? 'Nimm das Handy in die Hand und halte es bequem.'
        : 'Halte das Handy so, wie du bequem spielen willst, und kurz ruhig.'}</small>`
        + `<span class="tc-bar"><i style="width:${Math.round(calProg * 100)}%"></i></span>`;
      else if (t < doneUntil) html = `✓ Mitte gespeichert<small>Neu ausrichten: Knopf ⟲ oben links</small>`;
      // „liegt still“ nur, wenn es etwas ausmacht (Haltung weg von der Mitte), nicht bei sehr ruhiger Hand in der Mitte
      else if (resting && calibrated && (Math.abs(wrap(roll - roll0)) > DEAD || Math.abs(wrap(tp - tp0)) > DEAD))
        html = `📱 Handy liegt still<small>Neigen ist pausiert, bis du es wieder in die Hand nimmst.</small>`;
      else if (outSince && t - outSince > 0.8) html = `📱 Zu weit gekippt<small>Zurück in deine Spielhaltung oder ⟲ tippen</small>`;
    }
    hint.classList.toggle('on', !!html);
    if (html && hint.innerHTML !== html) hint.innerHTML = html;
  }

  // ---------- Bedienung: Joystick links, sechs Tasten rechts (2x3) ----------
  // Der Joystick gibt st.sx / st.sy (-1 … 1, sy positiv = nach vorne). Was er steuert, haengt am Modus:
  // Besen = drehen und neigen, zu Fuss = laufen, Fahrzeug = lenken und Gas.
  // Die Trick-Taste schaut nach, wohin der Joystick gerade zeigt, und loest danach das Manoever aus (TRICKS).
  const btns = {};
  const DEADZONE = 0.22;            // so weit muss der Daumen aus der Mitte, sonst zaehlt es als Mitte
  const TRICK_MIN = 0.38;           // ab hier gilt der Joystick bei der Trick-Taste als "gedrueckt in Richtung"
  const BOOST_HOLD = 0.9;           // s: so lange Gas halten, dann kommt zusaetzlich Boost
  const BOOST_TIPP = 0.35;          // s: Gas zweimal kurz nacheinander druecken und halten = Turbo (kostet Boost-Leiste)
  let schubVorher = -9, doppelt = false;
  const TAP_MAX = 0.26;             // s: kuerzer getippt = Zauber statt Dauerfeuer
  let stickId = null, stickEl = null, knobEl = null, stickR = 60, thrustT0 = 0;

  /** Manoever je Joystick-Richtung, wenn die Trick-Taste gedrueckt wird. */
  const TRICKS = [
    // [dx, dy, move, dir, Name]   dy positiv = nach vorne
    [0, 1, 'looping', 'fwd', 'Looping'],
    [0, -1, 'looping', 'back', 'Looping rueckwaerts'],
    [-1, 0, 'roll', 'left', 'Rolle links'],
    [1, 0, 'roll', 'right', 'Rolle rechts'],
    [-1, 1, 'spiral', 'left', 'Spirale links'],
    [1, 1, 'spiral', 'right', 'Spirale rechts'],
    [-1, -1, 'dance', '', 'Tanzen'],
    [1, -1, 'liedown', '', 'Schlafen'],
  ];
  /** Welches Manoever passt zur aktuellen Joystick-Richtung? Mitte = Winken. */
  function trickForStick() {
    const x = st.sx, y = st.sy;
    if (Math.hypot(x, y) < TRICK_MIN) return ['wave', ''];
    let best = null, bestD = -2;
    for (const [dx, dy, move, dir] of TRICKS) {
      const l = Math.hypot(dx, dy);
      const d = (x * dx + y * dy) / (l * Math.hypot(x, y));      // Richtungsaehnlichkeit
      if (d > bestD) { bestD = d; best = [move, dir]; }
    }
    return best;
  }

  /** Belegung der sechs Tasten je Modus. hold = Feld in st, tap = beim Antippen, short = kurzes Antippen. */
  const MAPS = {
    fly: {
      view:  { label: '👁️<small>Ansicht</small>', tap: () => onCam?.() },
      hud:   { label: '🙈<small>HUD</small>', tap: () => onHud?.() },
      fire:  { label: '⚡<small>Zauber</small>', hold: 'fire', short: () => onSpit?.() },
      trick: { label: '✨<small>Trick</small>', tap: () => { const [m, d] = trickForStick(); onMove?.(m, d); } },
      brake: { label: '○<small>Bremse</small>', hold: 'brake' },
      gas:   { label: '✕<small>Gas</small>', hold: 'thrust' },
    },
    foot: {
      view:  { label: '👁️<small>Ansicht</small>', tap: () => onCam?.() },
      hud:   { label: '🙈<small>HUD</small>', tap: () => onHud?.() },
      fire:  { label: '✋<small>Aktion</small>', tap: () => onAction?.('use') },
      trick: { label: '🧹<small>Besen</small>', tap: () => onBroom?.() },
      brake: { label: '○<small>Ducken</small>', tap: () => onAction?.('crouch') },
      gas:   { label: '✕<small>Springen</small>', hold: 'jump' },
    },
    drive: {
      view:  { label: '👁️<small>Ansicht</small>', tap: () => onCam?.() },
      hud:   { label: '🙈<small>HUD</small>', tap: () => onHud?.() },
      fire:  { label: '🅿️<small>Handbremse</small>', hold: 'hand' },
      trick: { label: '🚶<small>Aussteigen</small>', tap: () => onExit?.() },
      brake: { label: '○<small>Bremse</small>', hold: 'brake' },
      gas:   { label: '✕<small>Gas</small>', hold: 'thrust' },
    },
  };

  function button(cls, cfg, name) {
    const b = document.createElement('button');
    b.className = 'tc-btn ' + cls; b.type = 'button';
    b._cfg = cfg || {};
    let downAt = 0, holdTimer = 0;
    const press = (on) => {
      const c = b._cfg;
      clearTimeout(holdTimer);
      if (c.hold) {
        // Tasten mit Kurz-Funktion (Zauber) halten erst nach TAP_MAX, sonst feuert ein Antippen mit
        if (on && c.short) holdTimer = setTimeout(() => { if (b.classList.contains('on')) st[c.hold] = true; }, TAP_MAX * 1000);
        else st[c.hold] = on;
      }
      if (c.hold === 'thrust') { if (on) { doppelt = now() - schubVorher < BOOST_TIPP; schubVorher = now(); } thrustT0 = on ? now() : 0; }
      b.classList.toggle('on', on);
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { b.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
      downAt = now(); press(true); b._cfg.tap?.();
    });
    b.addEventListener('click', (e) => { e.stopPropagation(); b._cfg.click?.(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(ev, (e) => {
        e.stopPropagation();
        const c = b._cfg, wasOn = b.classList.contains('on');
        press(false);
        if (wasOn && c.short && now() - downAt < TAP_MAX) c.short();   // kurz getippt statt gehalten
      });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    applyCfg(b, b._cfg);
    if (name) btns[name] = b;
    return b;
  }
  function applyCfg(b, cfg) {
    b._cfg = cfg || {};
    if (b.innerHTML !== (b._cfg.label || '')) b.innerHTML = b._cfg.label || '';
    b.style.display = b._cfg.hidden ? 'none' : '';
    b.classList.remove('on');
  }

  /** Joystick: Daumen irgendwo auf der Flaeche aufsetzen, der Knopf folgt bis zum Rand. */
  function buildStick() {
    stickEl = document.createElement('div');
    stickEl.className = 'tc-stick';
    knobEl = document.createElement('div');
    knobEl.className = 'tc-knob';
    stickEl.append(knobEl);
    const setFrom = (e) => {
      const r = stickEl.getBoundingClientRect();
      stickR = r.width / 2;
      let dx = (e.clientX - (r.left + stickR)) / stickR;
      let dy = -(e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      const m = Math.hypot(dx, dy);
      if (m < DEADZONE) { st.sx = 0; st.sy = 0; }
      else {
        const k = (m - DEADZONE) / (1 - DEADZONE) / m;      // Totzone herausrechnen, Richtung behalten
        st.sx = dx * k; st.sy = dy * k;
      }
      knobEl.style.transform = `translate(${dx * stickR * 0.62}px, ${-dy * stickR * 0.62}px)`;
    };
    const stop = () => { stickId = null; st.sx = 0; st.sy = 0; knobEl.style.transform = 'translate(0,0)'; stickEl.classList.remove('on'); };
    stickEl.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      stickId = e.pointerId;
      try { stickEl.setPointerCapture(e.pointerId); } catch { /* egal */ }
      stickEl.classList.add('on'); setFrom(e);
    });
    stickEl.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) { e.stopPropagation(); setFrom(e); } });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
      stickEl.addEventListener(ev, (e) => { if (e.pointerId === stickId) { e.stopPropagation(); stop(); } });
    stickEl.addEventListener('contextmenu', (e) => e.preventDefault());
    return stickEl;
  }

  function build() {
    layer = document.createElement('div');
    layer.id = 'touchControls';
    layer.dataset.mode = mode;
    const map = MAPS[mode];
    const pads = document.createElement('div'); pads.className = 'tc-pads';
    pads.append(                                        // 2 Spalten x 3 Zeilen, Gas unten rechts unterm Daumen
      button('tc-p tc-view', map.view, 'view'), button('tc-p tc-hud', map.hud, 'hud'),
      button('tc-p tc-fire', map.fire, 'fire'), button('tc-p tc-trick', map.trick, 'trick'),
      button('tc-p tc-brake', map.brake, 'brake'), button('tc-p tc-gas', map.gas, 'gas'),
    );
    layer.append(buildStick(), pads,
      button('tc-pause', { label: '⏸', tap: () => onPause?.() }),
      button('tc-nav', { label: '🧭 Navi', click: () => onNav?.() }),
      button('tc-mount', { label: '🧹', tap: () => onBroom?.() }, 'mount'),
      button('tc-cal', { label: '⟲<span class="tc-long"> Mitte</span>', tap: () => api.calibrate() }),
    );
    tiltBtn = button('tc-tilt', { label: '', tap: () => {
      tiltOn = !tiltOn;
      localStorage.setItem('rod.tilt', tiltOn ? '1' : '0');
      syncTilt();
      if (tiltOn) startTilt();                     // Antippen ist die Nutzergeste, die iPhones fuer den Sensor brauchen
    } });
    layer.append(tiltBtn);
    hint = document.createElement('div');
    hint.className = 'tc-hint';
    layer.append(hint);
    syncMode();
    syncTilt(); syncHint();
    // Wischen auf der freien Flaeche: Sicht drehen
    let last = null;
    layer.addEventListener('pointerdown', (e) => { if (e.target === layer) { last = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { layer.setPointerCapture(e.pointerId); } catch { /* egal */ } } });
    layer.addEventListener('pointermove', (e) => {
      if (!last || e.pointerId !== last.id) return;
      dragX += e.clientX - last.x; dragY += e.clientY - last.y; last.x = e.clientX; last.y = e.clientY;
    });
    for (const ev of ['pointerup', 'pointercancel']) layer.addEventListener(ev, (e) => { if (last && e.pointerId === last.id) last = null; });
    document.body.appendChild(layer);
  }
  /** Beschriftungen und Sichtbarkeit an den Modus anpassen. */
  function syncMode() {
    if (!layer) return;
    layer.dataset.mode = mode;
    for (const name in MAPS[mode]) if (btns[name]) applyCfg(btns[name], MAPS[mode][name]);
    if (btns.mount) btns.mount.style.display = mode === 'fly' ? '' : 'none';   // absteigen nur auf dem Besen
  }
  function syncTilt() {
    if (tiltBtn) applyCfg(tiltBtn, { ...tiltBtn._cfg, label: '📱<span class="tc-long"> Neigen:</span> ' + (tiltOn ? 'AN' : 'AUS') });
    syncHint();
  }
  /** Alle gehaltenen Knoepfe loslassen (Moduswechsel, Ein- und Ausblenden). */
  function release() {
    for (const k in st) st[k] = typeof st[k] === 'number' ? 0 : false;
    thrustT0 = 0; stickId = null;
    if (knobEl) knobEl.style.transform = 'translate(0,0)';
    for (const b of layer ? layer.querySelectorAll('.tc-btn.on, .tc-stick.on') : []) b.classList.remove('on');
  }

  const api = {
    get state() {
      st.boost = st.thrust && thrustT0 > 0 && now() - thrustT0 > BOOST_HOLD;
      st.turbo = st.thrust && thrustT0 > 0 && doppelt;          // Doppeltipp und halten
      return st;
    },
    get tiltActive() { return tiltOn && hasTilt; },

    /**
     * Im Klick-Handler aufrufen (Nutzergeste): Vollbild, Querformat, Sensor-Erlaubnis (iPhone). Fehler sind egal –
     * dann bleibt es beim Wischen.
     */
    async enable() {
      try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* nicht erlaubt */ }
      try { await screen.orientation?.lock?.('landscape'); } catch { /* nur im Vollbild, nicht überall */ }
      if (tiltOn) await startTilt();
    },
    /** Neu ausrichten: Sobald das Handy kurz ruhig gehalten wird, ist diese Haltung die Mitte. */
    calibrate() { cal = { t0: now() }; calProg = 0; doneUntil = 0; syncHint(); },
    /** Für Tests und Fehlersuche: Zustand der Neigungssteuerung (Winkel in Grad). */
    get tiltInfo() {
      return { hasTilt, calibrated, calibrating: !!cal, progress: +calProg.toFixed(2), resting, out: !!outSince,
        roll: +(wrap(roll - roll0) / D).toFixed(1), tilt: +(wrap(tp - tp0) / D).toFixed(1) };
    },
    show(on) {
      if (on && !layer) build();
      shown = !!on;
      if (layer) layer.style.display = on ? 'block' : 'none';
      release();
    },
    get shown() { return shown; },
    /** Belegung umschalten: 'fly' (Besen), 'foot' (zu Fuß), 'drive' (Fahrzeug). */
    setMode(m) {
      if (!MAPS[m] || m === mode) return;
      mode = m;
      release();
      syncMode();
    },
    get mode() { return mode; },

    /**
     * Eingaben eines Bildes: Drehung (yaw += yawDelta), Ziel-Neigung der Sicht (null = keine Vorgabe) und
     * Wisch-Anteile seit dem letzten Aufruf.
     */
    consume(dt) {
      const out = { yawDelta: -dragX * DRAG, pitchDelta: -dragY * DRAG, pitchTarget: null };
      dragX = dragY = 0;

      // Neigung zählt nur ausgerichtet und nicht zu weit gekippt. Liegt das Handy still: nicht drehen, geradeaus schauen.
      if (tiltOn && hasTilt && calibrated && !cal && !outSince) {
        if (resting) out.pitchTarget = 0;
        else {
          out.yawDelta -= clamp(dz(wrap(roll - roll0)) * YAW_GAIN, YAW_MAX) * dt;
          out.pitchTarget = clamp(dz(wrap(tp - tp0)) * PITCH_GAIN, PITCH_MAX);
        }
      }
      if (hint && doneUntil && now() > doneUntil) { doneUntil = 0; syncHint(); }   // „Mitte gespeichert“ ausblenden
      return out;
    },
  };
  return api;
}
