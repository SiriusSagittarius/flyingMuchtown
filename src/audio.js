// Audio-Manager fr Flying Much
// Ldt echte High-End-Audiodateien (WAV/MP3) als AudioBuffer vor
// und bietet simultanes Abspielen mit Gain, Pitch-Variation & Fallback.

/** Geräusch irgendwo in der Welt: abstand (m) macht es leiser und dumpfer, seite (-1 links … 1 rechts) legt es auf die Lautsprecher. */
function fern({ abstand = 0, seite = 0 } = {}) {
  return { laut: Math.max(0, 1 - abstand / 260) ** 1.6, tiefpass: abstand < 25 ? 0 : Math.max(700, 9000 - abstand * 48), seite: seite * 0.8 };
}

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.ausgang = null;   // Sammel-Ausgang aller Klänge (für die Aufnahme), siehe _sammelAusgang
    this.muted = false;
    this.volume = 0.85;
    this.buffers = new Map();
    this.loading = false;
    this.loaded = false;
  }

  ensure() {
    // Vor dem ersten Klick oder Tastendruck verbietet der Browser Ton und meldet jeden Versuch als Warnung in
    // der Konsole. Bis dahin nur die Klänge laden (dekodieren geht ohne Ton), den Ton-Kontext erst danach anlegen.
    const darf = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
    if (!this.ctx && darf) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) { this.ctx = new AudioCtx(); this._sammelAusgang(); }
    }
    if (this.ctx && this.ctx.state === 'suspended' && darf) {
      this.ctx.resume();
    }
    if (!this.loaded && !this.loading) {
      this.preloadAll();
    }
  }

  // Sammel-Ausgang: Alle Klänge des Spiels laufen über einen Knoten, damit die Aufnahme (src/aufnahme.js) sie
  // mitschneiden kann. Die Module hängen ihre Klänge an ctx.destination; das zeigt ab hier auf diesen Knoten, der
  // selbst an die Lautsprecher geht. So muss keins der Module (Besen, Autos, Musik …) davon wissen.
  _sammelAusgang() {
    const ctx = this.ctx, lautsprecher = ctx.destination, bus = ctx.createGain();
    bus.connect(lautsprecher);
    try {
      Object.defineProperty(ctx, 'destination', { value: bus, configurable: true });
      this.ausgang = bus;
    } catch {
      bus.disconnect();                // geht es nicht, klingt alles wie bisher, nur die Aufnahme bleibt stumm
      this.ausgang = null;
    }
  }

  async loadSound(name, url) {
    // Dekodieren: mit dem Ton-Kontext, vor dem ersten Klick mit einem stummen (Puffer passen in jeden Kontext)
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const dekoder = this.ctx || (OfflineCtx && (this._dekoder ??= new OfflineCtx(1, 1, 48000)));
    if (!dekoder) return null;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const arrayBuffer = await res.arrayBuffer();
      const audioBuffer = await dekoder.decodeAudioData(arrayBuffer);
      this.buffers.set(name, audioBuffer);
      return audioBuffer;
    } catch (err) {
      console.warn(`[audio] Failed to load "${name}" from ${url}:`, err.message);
      return null;
    }
  }

  async preloadAll() {
    this.loading = true;
    const manifest = [
      ['shot_rifle', './audio/sfx/schuss_sturmgewehr_1.mp3'],
      ['shot_pistol', './audio/sfx/schuss_pistole_1.mp3'],
      ['shot_m27', './audio/sfx/schuss_sturmgewehr_1.mp3'],
      ['shot_an94', './audio/sfx/schuss_sturmgewehr_2.mp3'],
      ['shot_scar', './audio/sfx/schuss_sturmgewehr_schwer_2.mp3'],
      ['shot_fiveseven', './audio/sfx/schuss_pistole_1.mp3'],
      ['shot_sa58', './audio/sfx/schuss_sturmgewehr_schwer_1.mp3'],
      ['shot_saritch', './audio/sfx/schuss_sturmgewehr_3.mp3'],
      ['shot_sig556', './audio/sfx/schuss_sturmgewehr_3.mp3'],
      ['shot_type95', './audio/sfx/schuss_sturmgewehr_hell_2.mp3'],
      ['shot_xm8', './audio/sfx/schuss_sturmgewehr_hell_1.mp3'],
      ['shot_tar21', './audio/sfx/schuss_sturmgewehr_hell_1.mp3'],
      ['shot_kard', './audio/sfx/schuss_pistole_3.mp3'],
      // Neu am 03.12.2026 von Sven besorgt - vorher klangen alle Energiewaffen wie ein Sturmgewehr.
      ['shot_plasma', './audio/sfx/schuss_plasma_1.mp3'],
      ['shot_plasma2', './audio/sfx/schuss_plasma_2.mp3'],
      ['shot_laser', './audio/sfx/schuss_laser_1.mp3'],
      ['shot_puls', './audio/sfx/schuss_puls_1.mp3'],
      ['shot_raygun', './audio/sfx/schuss_raygun_1.mp3'],
      ['shot_magnum', './audio/sfx/schuss_pistole_schwer_1.mp3'],
      ['shot_schrot', './audio/sfx/schuss_schrot_1.mp3'],
      ['shot_mg', './audio/sfx/schuss_mg_1.mp3'],
      ['explosion_0', './audio/sfx/explosion_1.mp3'],
      ['explosion_1', './audio/sfx/explosion_2.mp3'],
      ['wand_0', './audio/sfx/einschlag_beton_1.mp3'],      // Kugel trifft Wand oder Boden
      ['wand_1', './audio/sfx/einschlag_beton_2.mp3'],
      ['wand_2', './audio/sfx/einschlag_beton_3.mp3'],
      ['gran_0', './audio/sfx/granate_aufprall_1.mp3'],
      ['gran_1', './audio/sfx/granate_aufprall_2.mp3'],
      ['gran_2', './audio/sfx/granate_aufprall_3.mp3'],
      ['gran_wurf', './audio/sfx/granate_wurf.mp3'],        // Stift, dann Wurf
      ['boost_start', './audio/sfx/boost_start.mp3'],   // Düse am Besen und Hoverbike (boost.js)
      ['boost_loop', './audio/sfx/boost_loop.mp3'],
      ['boost_crash', './audio/sfx/boost_crash.mp3'],
      ['mag_out', './audio/sfx/magazin_raus.mp3'],
      ['mag_in', './audio/reload.mp3'],             // Magazin rein (Pixabay, vom User; vorher sfx/magazin_rein.wav)
      ['bolt', './audio/sfx/verschluss_vor.mp3'],
      ['raygun_zelle', './audio/sfx/raygun_zelle.mp3'],   // Zelle rastet ein, Schaufelrad klickt weiter
      ['dry_fire', './audio/empty1.mp3'],           // leer geschossen (Pixabay, vom User; vorher sfx/leer_klick.wav)
      ['knife', './audio/sfx/messer_ziehen.mp3'],
      ['knife_slash', './audio/sfx/messer_schwung_1.mp3'],
      ['knife_stab', './audio/sfx/messer_stich_1.mp3'],
      ['knife_stab2', './audio/sfx/messer_stich_2.mp3'],
      ['step_c_run_0', './audio/sfx/schritte_stein_1.mp3'],
      ['step_c_run_1', './audio/sfx/schritte_stein_2.mp3'],
      ['step_c_run_2', './audio/sfx/schritte_stein_3.mp3'],
      ['step_c_run_3', './audio/sfx/schritte_stein_4.mp3'],
      ['step_c_run_4', './audio/sfx/schritte_stein_5.mp3'],
      ['step_c_run_5', './audio/sfx/schritte_stein_6.mp3'],
      ['step_c_sprint_0', './audio/sfx/schritte_beton_1.mp3'],
      ['step_c_sprint_1', './audio/sfx/schritte_beton_2.mp3'],
      ['step_c_sprint_2', './audio/sfx/schritte_beton_3.mp3'],
      ['step_c_sprint_3', './audio/sfx/schritte_beton_4.mp3'],
      ['step_c_sprint_4', './audio/sfx/schritte_beton_5.mp3'],
      ['step_s_run_0', './audio/sfx/schritte_kies_1.mp3'],
      ['step_s_run_1', './audio/sfx/schritte_kies_2.mp3'],
      ['step_s_run_2', './audio/sfx/schritte_kies_3.mp3'],
      ['step_s_sprint_0', './audio/sfx/schritte_kies_1.mp3'],
      ['step_s_sprint_1', './audio/sfx/schritte_kies_2.mp3'],
      ['step_s_sprint_2', './audio/sfx/schritte_kies_3.mp3'],
      ['step_s_sprint_3', './audio/sfx/schritte_kies_4.mp3'],
      ['step_s_sprint_4', './audio/sfx/schritte_kies_5.mp3'],
      ['step_s_sprint_5', './audio/sfx/schritte_kies_6.mp3'],
      ['antigrav_hum', './audio/sfx/maschine_loop.mp3'],
      ['jump', './audio/sfx/sprung.mp3'],
      ['vox_0', './audio/sfx/soldat_tod_1.mp3'],
      ['vox_1', './audio/sfx/soldat_tod_2.mp3'],
      ['vox_2', './audio/sfx/soldat_tod_3.mp3'],
      ['vox_3', './audio/sfx/soldat_tod_4.mp3'],
      ['vox_4', './audio/sfx/soldat_tod_5.mp3'],
      ['vox_5', './audio/sfx/soldat_tod_6.mp3'],
      ['hit_flesh_swing', './audio/sfx/messer_schwung_2.mp3'],
      ['flesh_02', './audio/sfx/treffer_koerper_1.mp3'],
      ['flesh_03', './audio/sfx/treffer_koerper_2.mp3'],
      ['scope_zoom', './audio/sfx/zielfernrohr.mp3'],
      // Zombie-Stimmen (aus freien Aufnahmen tiefer gelegt + Knurren, siehe tools/sfx_build.py)
      ['zombie_groan_0', './audio/sfx/zombie_stoehnen_1.mp3'],
      ['zombie_groan_1', './audio/sfx/zombie_stoehnen_2.mp3'],
      ['zombie_groan_2', './audio/sfx/zombie_stoehnen_3.mp3'],
      ['zombie_groan_3', './audio/sfx/zombie_stoehnen_4.mp3'],
      ['zombie_attack_0', './audio/sfx/zombie_angriff_1.mp3'],
      ['zombie_attack_1', './audio/sfx/zombie_angriff_2.mp3'],
      ['zombie_death_0', './audio/sfx/zombie_tod_1.mp3'],
      ['zombie_death_1', './audio/sfx/zombie_tod_2.mp3'],
    ];

    await Promise.allSettled(
      manifest.map(([name, url]) => this.loadSound(name, url))
    );
    this.loading = false;
    this.loaded = true;
  }

  /**
   * Spielt einen Buffer mit leichter Pitch- & Lautstärke-Variation für natürlichen Klang.
   */
  play(name, options = {}) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;

    const buffer = this.buffers.get(name);
    if (!buffer) {
      this._fallback(name, options.fern);
      return;
    }

    const {
      volume = 1.0,
      pitch = 1.0,
      pitchJitter = 0.04,
      volJitter = 0.05,
      tiefpass = 0,      // Hz; > 0 legt einen Tiefpass dazwischen (Schalldaempfer: dumpfer Knall)
      seite = 0,         // -1 links … 1 rechts
    } = options;         // fern (0 … 1): Lautstärke des Ersatztons, wenn die Datei fehlt

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const finalPitch = pitch * (1.0 + (Math.random() * 2 - 1) * pitchJitter);
    source.playbackRate.setValueAtTime(Math.max(0.2, finalPitch), this.ctx.currentTime);

    const gainNode = this.ctx.createGain();
    const finalVol = this.volume * volume * (1.0 + (Math.random() * 2 - 1) * volJitter);
    gainNode.gain.setValueAtTime(Math.max(0, finalVol), this.ctx.currentTime);

    let ziel = this.ctx.destination;
    if (seite && this.ctx.createStereoPanner) {
      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime(Math.max(-1, Math.min(1, seite)), this.ctx.currentTime);
      pan.connect(ziel);
      ziel = pan;
    }

    if (tiefpass > 0) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(tiefpass, this.ctx.currentTime);
      f.Q.setValueAtTime(0.7, this.ctx.currentTime);
      source.connect(f).connect(gainNode).connect(ziel);
    } else {
      source.connect(gainNode).connect(ziel);
    }
    source.start(this.ctx.currentTime);
  }

  /**
   * Schuss der Waffe. opts.laut < 1: gedaempft (Schalldaempfer) - leiser, dumpfer, etwas hoeher.
   * opts.abstand, opts.seite: Schuss eines Mitspielers, leiser und dumpfer mit dem Abstand (fern).
   */
  shot(weaponIdOrType = 'rifle', opts = {}) {
    if (opts.abstand !== undefined) {
      const weg = fern(opts), k = 'shot_' + weaponIdOrType, plopp = weaponIdOrType === 'granatwerfer';
      if (weg.laut < 0.02) return;
      const name = plopp ? 'shot_schrot' : this.buffers.has(k) ? k : weaponIdOrType === 'pistol' ? 'shot_pistol' : 'shot_rifle';
      this.play(name, { volume: 0.85 * weg.laut, fern: weg.laut, pitch: plopp ? 0.55 : 1, pitchJitter: 0.04, seite: weg.seite,
        tiefpass: plopp ? Math.min(700, weg.tiefpass || 700) : weg.tiefpass });
      return;
    }
    const laut = opts.laut ?? 1;
    const daempfer = laut < 1 ? { tiefpass: 1500, pitch: 1.08 } : {};
    // Granatwerfer (Waffen 2): dumpfes "Plopp" statt Knall - der Schrotschuss tiefer und gedaempft
    if (weaponIdOrType === 'granatwerfer') {
      this.play('shot_schrot', { volume: 0.95 * laut, pitch: 0.55, pitchJitter: 0.04, tiefpass: 700 });
      return;
    }
    const key = 'shot_' + weaponIdOrType;
    if (this.buffers.has(key)) {
      this.play(key, { volume: 1.0 * laut, pitch: 1.0, pitchJitter: 0.03, ...daempfer });
      return;
    }
    if (weaponIdOrType === 'pistol' || weaponIdOrType === 'secondary') {
      this.play('shot_pistol', { volume: 0.9 * laut, pitch: 1.0, pitchJitter: 0.05, ...daempfer });
    } else {
      this.play('shot_rifle', { volume: 1.0 * laut, pitch: 1.0, pitchJitter: 0.04, ...daempfer });
    }
  }

  dryFire() {
    this.play('dry_fire', { volume: 0.8 });
  }

  reloadStart() {
    this.play('mag_out', { volume: 0.85 });
  }

  reloadMid() {
    this.play('mag_in', { volume: 0.85 });
  }

  reloadZelle() {
    this.play('raygun_zelle', { volume: 0.9 });
  }

  reloadBolt() {
    this.play('bolt', { volume: 0.9 });
  }

  hit(isFlesh = true) {
    if (isFlesh) this.play(Math.random() < 0.5 ? 'flesh_02' : 'flesh_03', { volume: 0.6, pitch: 1.1, pitchJitter: 0.08 });
    else this.einschlag();
  }

  /** Kugel trifft Wand oder Boden. opts.abstand, opts.seite wie bei shot. */
  einschlag(opts = {}) {
    const weg = fern({ abstand: (opts.abstand ?? 6) * 2, seite: opts.seite });      // leiser Ton: nach gut 60 m nicht mehr zu hören
    if (weg.laut < 0.3) return;
    this.play(`wand_${Math.floor(Math.random() * 3)}`, { volume: 0.55 * weg.laut, pitchJitter: 0.12, tiefpass: weg.tiefpass, seite: weg.seite });
  }

  granateWurf() { this.play('gran_wurf', { volume: 0.9 }); }

  /** Granate springt auf. */
  granateAufprall(opts = {}) {
    const weg = fern({ abstand: (opts.abstand ?? 3) * 2, seite: opts.seite });
    if (weg.laut < 0.3) return;
    this.play(`gran_${Math.floor(Math.random() * 3)}`, { volume: 0.7 * weg.laut, pitchJitter: 0.08, tiefpass: weg.tiefpass, seite: weg.seite });
  }

  kill() {
    this.blip(660, 0.08, 'triangle', 0.06);
    this.blip(880, 0.12, 'sine', 0.05);
  }

  step(isSprint = false, surface = 'concrete') {
    let key;
    if (surface === 'sand') {
      if (isSprint) {
        const idx = Math.floor(Math.random() * 6);
        key = `step_s_sprint_${idx}`;
      } else {
        const idx = Math.floor(Math.random() * 3);
        key = `step_s_run_${idx}`;
      }
    } else {
      // Marble, concrete, stone (Atrium, City, Warehouse, OSM)
      if (isSprint) {
        const idx = Math.floor(Math.random() * 5);
        key = `step_c_sprint_${idx}`;
      } else {
        const idx = Math.floor(Math.random() * 6);
        key = `step_c_run_${idx}`;
      }
    }
    this.play(key, {
      volume: isSprint ? 0.60 : 0.42,
      pitch: isSprint ? 1.05 : 0.98,
      pitchJitter: 0.05,
      volJitter: 0.05,
    });
  }

  land(surface = 'concrete') {
    const key = (surface === 'sand') ? 'step_s_sprint_0' : 'step_c_sprint_2';
    this.play(key, { volume: 0.72, pitch: 0.88, pitchJitter: 0.04 });
  }

  antigrav() {
    this.play('antigrav_hum', { volume: 0.35, pitch: 1.35, pitchJitter: 0.02 });
  }

  knife(isHit = false) {
    if (isHit) {
      const key = Math.random() < 0.5 ? 'knife_stab' : 'knife_stab2';
      this.play(key, { volume: 0.95, pitch: 1.0, pitchJitter: 0.06 });
    } else {
      this.play('knife_slash', { volume: 0.85, pitch: 1.0, pitchJitter: 0.05 });
    }
  }

  /** Explosion, eine von zwei Aufnahmen. opts.abstand, opts.seite wie bei shot: weiter weg leiser und dumpfer. */
  explode(opts = {}) {
    const weg = fern(opts);
    if (weg.laut < 0.02) return;
    this.play(Math.random() < 0.5 ? 'explosion_0' : 'explosion_1', { volume: 1.1 * weg.laut, fern: weg.laut, pitchJitter: 0.07, tiefpass: weg.tiefpass, seite: weg.seite });
  }

  pickup() {
    this.blip(880, 0.1, 'sine', 0.08);
    setTimeout(() => this.blip(1100, 0.12, 'sine', 0.06), 60);
  }

  zombieGroan() {
    const idx = Math.floor(Math.random() * 4);
    this.play(`zombie_groan_${idx}`, { volume: 0.7, pitch: 0.92 + Math.random() * 0.16, pitchJitter: 0.04 });
  }

  zombieAttack() {
    this.play(`zombie_attack_${Math.random() < 0.5 ? 0 : 1}`, { volume: 0.75, pitch: 0.95 + Math.random() * 0.1 });
    this.play('hit_flesh_swing', { volume: 0.85, pitch: 0.88, pitchJitter: 0.06 });
    setTimeout(() => {
      this.play('flesh_02', { volume: 0.95, pitch: 0.82, pitchJitter: 0.05 });
    }, 70);
  }

  zombieDeath() {
    this.play(`zombie_death_${Math.random() < 0.5 ? 0 : 1}`, { volume: 0.9, pitch: 0.95 + Math.random() * 0.1, pitchJitter: 0.04 });
    this.play('flesh_03', { volume: 0.85, pitch: 0.9 });
  }

  scopeZoom(inZoom = true) {
    this.play('scope_zoom', { volume: 0.65, pitch: inZoom ? 1.05 : 0.95 });
  }

  /**
   * Chat: kurzer, leiser Zwei-Ton-Pip bei einer neuen Nachricht (C6, dann G6), ohne Sounddatei.
   * Folgt Ton aus und Lautstaerke wie alle anderen Geraeusche (Sven, 14.12.2026: "pip ton bei nachricht").
   */
  pip() {
    if (this.muted) return;
    this.ensure();
    const ctx = this.ctx;
    if (!ctx) return;
    const laut = Math.max(0.0002, 0.14 * this.volume);   // exponentielle Rampen brauchen einen Wert > 0
    const t0 = ctx.currentTime + 0.01;
    for (const [freq, ab] of [[1046.5, 0], [1568, 0.085]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = t0 + ab;
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(laut, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.12);
    }
  }

  /** Synthese-Fallback für den Fall, dass kein AudioBuffer geladen ist */
  blip(freq, dur, type = 'square', gain = 0.06) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = gain * this.volume;
    o.connect(g).connect(this.ctx.destination);
    const t = this.ctx.currentTime;
    o.start(t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.stop(t + dur);
  }

  _fallback(name, laut = 1) {
    if (name.startsWith('shot')) {
      this.blip(220, 0.09, 'sawtooth', 0.05 * laut);
      this.blip(90, 0.12, 'square', 0.05 * laut);
    } else if (name === 'dry_fire') {
      this.blip(160, 0.05, 'square', 0.04);
    } else if (name.startsWith('hit') || name.startsWith('flesh')) {
      this.blip(400, 0.04, 'triangle', 0.04);
    } else if (name.startsWith('vox')) {
      this.blip(95, 0.35, 'sawtooth', 0.06);
    } else if (name.startsWith('explosion')) {
      this.blip(60, 0.35, 'sawtooth', 0.09 * laut);
    }
  }
}
