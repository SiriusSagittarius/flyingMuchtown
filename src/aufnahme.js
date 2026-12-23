// Aufnahme: das eigene Spiel als Video mitschneiden (Sven, 23.12.2026)
// - F9 oder im Pause-Menü „Spiel aufnehmen“ startet und beendet die Aufnahme. Oben rechts läuft dabei eine rote Uhr
//   (antippen beendet sie auch, wichtig auf dem Handy).
// - Aufgenommen wird das Spielbild mit allen Klängen des Spiels (Sammel-Ausgang in src/audio.js). Die HTML-Anzeigen
//   darüber (Radar, Münzen, Hinweise) sind nicht im Video. Unten rechts steht klein „FLYING MUCH“.
// - Steht das Spiel (Pause, Karte, Menü) oder liegt die Seite im Hintergrund, hält die Aufnahme an und läuft beim
//   Weiterspielen weiter. Nach 10 Minuten endet sie von selbst.
// - Danach ein Fenster mit Vorschau: „Teilen“ (Handy: YouTube, Facebook, WhatsApp … direkt aus dem Teilen-Menü),
//   „Auf YouTube/Facebook hochladen“ (PC: Video wird gespeichert, die Upload-Seite geht auf), „Nur speichern“.
// Ganz von selbst hochladen geht nicht: Facebook lässt Webseiten nicht aufs eigene Profil posten, und YouTube erlaubt
// es nur nach einer Prüfung durch Google (sonst bleiben die Videos privat).

const TYPEN = [
  'video/mp4;codecs=avc1,mp4a.40.2',          // H.264 + AAC: nehmen YouTube, Facebook und jedes Handy (ohne feste
  'video/mp4;codecs=avc1,opus',               // Stufe, die passt der Browser selbst an Größe und Bildrate an)
  'video/mp4',
  'video/webm;codecs=vp8,opus',               // Firefox und ältere Chrome: WebM (YouTube und Facebook nehmen es auch)
  'video/webm;codecs=vp9,opus',
  'video/webm',
];
const MAX_MS = 10 * 60 * 1000;
const SCHRIFTZUG = 'FLYING MUCH';
const YOUTUBE = 'https://www.youtube.com/upload';
const FACEBOOK = 'https://www.facebook.com/';

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.quelle  Leinwand des Spiels (renderer.domElement)
 * @param {() => ({ctx: AudioContext, ausgang: AudioNode} | null)} o.ton  Ton-Kontext und Sammel-Ausgang, falls schon da
 * @param {boolean} [o.touch]  Handy/Tablet: 720p mit 30 Bildern, „Teilen“ vorn
 * @param {(an: boolean) => void} [o.beimWechsel]  Aufnahme läuft / läuft nicht mehr (Knopf im Pause-Menü beschriften)
 * @param {() => void} [o.beimZeigen]  Fenster mit dem fertigen Video geht auf (Spiel anhalten, Maus freigeben)
 * @param {(text: string) => void} [o.meldung]  kurze Meldung (Toast)
 */
export function createAufnahme({ quelle, ton, touch = false, beimWechsel = () => {}, beimZeigen = () => {}, meldung = () => {} }) {
  const fps = touch ? 30 : 60, takt = 1000 / fps;
  let rec = null, stuecke = [], typ = '', leinwand = null, g = null, W = 0, H = 0, schrift = '', rand = 0;
  let tonZiel = null, tonQuelle = null, uhr = 0, naechstes = 0, laufMs = 0, seit = 0;
  let datei = null, url = '', gesichert = false;

  stilEinbauen();
  const anzeige = baueAnzeige();
  const dialog = baueDialog();
  const video = dialog.querySelector('video'), info = dialog.querySelector('.ab-info'), hinweis = dialog.querySelector('.ab-hinweis');
  const knopf = (a) => dialog.querySelector(`[data-a="${a}"]`);

  // ---------- Aufnehmen ----------

  function starten() {
    if (rec || offen()) return false;
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      meldung('Dieser Browser kann leider keine Videos aufnehmen.');
      return false;
    }
    typ = TYPEN.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    // Größe fest für die ganze Aufnahme (das Spiel regelt seine Auflösung laufend nach): kurze Seite 1080, auf dem
    // Handy 720, Seitenverhältnis wie das Spielbild, gerade Zahlen (H.264 will das so)
    const kurz = touch ? 720 : 1080, seiten = (quelle.width || 16) / (quelle.height || 9);
    if (seiten >= 1) { H = kurz; W = Math.round(kurz * seiten / 2) * 2; } else { W = kurz; H = Math.round(kurz / seiten / 2) * 2; }
    leinwand = document.createElement('canvas');
    leinwand.width = W; leinwand.height = H;
    leinwand.style.cssText = 'position:fixed;left:-10000px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.appendChild(leinwand);
    g = leinwand.getContext('2d', { alpha: false });
    const farbe = getComputedStyle(quelle).filter;     // derselbe Farb-Look wie auf dem Bildschirm (#game in index.html)
    if (farbe && farbe !== 'none' && 'filter' in g) g.filter = farbe;
    schrift = `800 ${Math.round(H * 0.026)}px system-ui, "Segoe UI", sans-serif`;
    rand = Math.round(H * 0.025);

    const strom = leinwand.captureStream(fps);
    const t = ton?.();
    if (t?.ctx && t.ausgang && t.ctx.createMediaStreamDestination) {
      try {
        tonZiel = t.ctx.createMediaStreamDestination();
        t.ausgang.connect(tonZiel);
        tonQuelle = t.ausgang;
        for (const spur of tonZiel.stream.getAudioTracks()) strom.addTrack(spur);
      } catch { tonZiel = tonQuelle = null; }
    }
    try {
      rec = new MediaRecorder(strom, {
        ...(typ ? { mimeType: typ } : {}),
        videoBitsPerSecond: touch ? 4_000_000 : 8_000_000,
        audioBitsPerSecond: 128_000,
      });
    } catch {
      for (const s of strom.getTracks()) s.stop();
      rec = null; aufraeumen();
      meldung('Die Aufnahme ließ sich nicht starten.');
      return false;
    }
    stuecke = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) stuecke.push(e.data); };
    rec.onstop = fertig;
    rec.onerror = () => meldung('Die Aufnahme wurde abgebrochen.');
    rec.start(1000);                                    // jede Sekunde ein Stück abgeben
    laufMs = 0; seit = performance.now(); naechstes = 0;
    uhr = setInterval(ticken, 500);
    anzeige.style.display = 'flex';
    ticken();
    beimWechsel(true);
    return true;
  }

  function stoppen() {
    if (!rec || rec.state === 'inactive') return;
    laufMs = laufzeit(); seit = 0;
    try { rec.stop(); } catch { fertig(); }
  }

  /** Nach jedem gezeichneten Spielbild aufrufen (noch im selben Bild, sonst ist die WebGL-Leinwand schon leer). */
  function bild(spielt) {
    if (!rec || rec.state === 'inactive') return;
    if (!spielt || document.hidden) { anhalten(); return; }
    weiter();
    // Höchstens fps Bilder je Sekunde, gleichmäßig verteilt (auch bei 144-Hz-Bildschirmen)
    const jetzt = performance.now();
    if (jetzt < naechstes - 2) return;
    naechstes = Math.max(naechstes + takt, jetzt);
    const sw = quelle.width, sh = quelle.height;
    if (!sw || !sh) return;
    // Spielbild einpassen: ändert sich das Fenster während der Aufnahme, gibt es schwarze Ränder statt Verzerrung
    const s = Math.min(W / sw, H / sh), dw = Math.round(sw * s), dh = Math.round(sh * s);
    if (dw < W || dh < H) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
    g.drawImage(quelle, (W - dw) >> 1, (H - dh) >> 1, dw, dh);
    g.font = schrift; g.textAlign = 'right'; g.textBaseline = 'bottom';
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillText(SCHRIFTZUG, W - rand + 2, H - rand + 2);
    g.fillStyle = 'rgba(255,255,255,0.82)'; g.fillText(SCHRIFTZUG, W - rand, H - rand);
  }

  function anhalten() {
    if (rec?.state === 'recording') rec.pause();
    if (seit) { laufMs += performance.now() - seit; seit = 0; anzeige.classList.add('halt'); }
  }
  function weiter() {
    if (rec?.state === 'paused') rec.resume();
    if (!seit) { seit = performance.now(); anzeige.classList.remove('halt'); }
  }
  function laufzeit() { return laufMs + (seit ? performance.now() - seit : 0); }

  function ticken() {
    const ms = laufzeit();
    anzeige.querySelector('.ab-zeit').textContent = dauerText(ms);
    if (ms >= MAX_MS && rec && rec.state !== 'inactive') { meldung('Aufnahme nach 10 Minuten beendet.'); stoppen(); }
  }

  function fertig() {
    const mime = ((rec && rec.mimeType) || typ || 'video/webm').split(';')[0];
    const dauer = laufzeit(), blob = new Blob(stuecke, { type: mime });
    aufraeumen();
    if (!blob.size) { meldung('Die Aufnahme ist leer geblieben.'); return; }
    zeigen(blob, dauer);
  }

  function aufraeumen() {
    clearInterval(uhr); uhr = 0;
    if (rec) {
      rec.ondataavailable = rec.onstop = rec.onerror = null;
      for (const s of rec.stream.getTracks()) s.stop();
    }
    if (tonQuelle && tonZiel) { try { tonQuelle.disconnect(tonZiel); } catch { /* schon getrennt */ } }
    tonQuelle = tonZiel = null; rec = null; stuecke = [];
    leinwand?.remove(); leinwand = g = null;
    anzeige.style.display = 'none'; anzeige.classList.remove('halt');
    beimWechsel(false);
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden && rec) anhalten(); });

  // ---------- Fertiges Video: Vorschau, Teilen, Hochladen, Speichern ----------

  function zeigen(blob, dauer) {
    const endung = blob.type.includes('mp4') ? 'mp4' : 'webm';
    const d = new Date(), z = (n) => String(n).padStart(2, '0');
    const name = `flying-much-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.${endung}`;
    datei = new File([blob], name, { type: blob.type });
    url = URL.createObjectURL(datei);
    gesichert = false;
    let teilbar = false;
    try { teilbar = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [datei] })); } catch { teilbar = false; }
    // Handy mit Teilen-Menü: dort stehen YouTube und Facebook schon drin. PC: Upload-Seiten vorn, Teilen nur dazu.
    knopf('teilen').hidden = !teilbar;
    knopf('youtube').hidden = knopf('facebook').hidden = touch && teilbar;
    knopf('teilen').classList.toggle('primary', touch && teilbar);
    knopf('youtube').classList.toggle('primary', !(touch && teilbar));
    video.src = url;
    info.textContent = `${dauerText(dauer)} · ${Math.max(1, Math.round(blob.size / 1e6))} MB`;
    sagen('');
    dialog.style.display = 'flex';
    beimZeigen();
  }

  function offen() { return dialog.style.display === 'flex'; }

  function speichern() {
    const a = document.createElement('a');
    a.href = url; a.download = datei.name; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    gesichert = true;
  }

  function hochladen(seite, wie) {
    speichern();
    const w = window.open(seite, '_blank');
    if (w) w.opener = null;
    sagen(`Das Video liegt jetzt in deinen Downloads (${datei.name}). ${wie}`, w ? null : seite);
  }

  async function teilen() {
    try {
      await navigator.share({ files: [datei], title: 'Flying Much' });
      gesichert = true;
      sagen('Geteilt.');
    } catch (err) {
      if (err?.name !== 'AbortError') sagen('Teilen ging nicht. Nimm „Nur speichern“.');
    }
  }

  function schliessen() {
    if (!gesichert && !confirm('Das Video ist noch nicht gespeichert. Trotzdem schließen?')) return;
    video.pause(); video.removeAttribute('src'); video.load();
    const alt = url;
    setTimeout(() => URL.revokeObjectURL(alt), 60_000);   // ein Download kann noch laufen
    url = ''; datei = null;
    dialog.style.display = 'none';
  }

  /** Hinweis unter den Knöpfen; mit `link`, wenn der Browser das neue Fenster blockiert hat. */
  function sagen(text, link = null) {
    hinweis.textContent = text;
    if (link) {
      const a = document.createElement('a');
      a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = link.replace(/^https:\/\/(www\.)?/, '');
      hinweis.append(' Seite öffnen: ', a);
    }
  }

  dialog.addEventListener('click', (e) => {
    const a = e.target.closest?.('[data-a]')?.dataset.a;
    if (!a || !datei && a !== 'zu') return;
    if (a === 'teilen') teilen();
    else if (a === 'youtube') hochladen(YOUTUBE, 'Auf der YouTube-Seite „Dateien auswählen“ klicken und das Video nehmen (oder hineinziehen).');
    else if (a === 'facebook') hochladen(FACEBOOK, 'Auf Facebook „Foto/Video“ klicken und das Video nehmen.');
    else if (a === 'speichern') { speichern(); sagen(`Gespeichert: ${datei.name} liegt in deinen Downloads.`); }
    else if (a === 'zu') schliessen();
  });
  anzeige.addEventListener('click', stoppen);

  // ---------- Oberfläche ----------

  function baueAnzeige() {
    const el = document.createElement('div');
    el.id = 'aufnahmeRec';
    el.title = 'Aufnahme beenden';
    el.innerHTML = `<span class="ab-punkt"></span><span>REC</span><span class="ab-zeit">0:00</span>`
      + `<span class="ab-tip">${touch ? 'Tippen = Stopp' : 'F9 = Stopp'}</span>`;
    document.body.appendChild(el);
    return el;
  }

  function baueDialog() {
    const el = document.createElement('div');
    el.id = 'aufnahmeDialog';
    el.className = 'overlay';
    el.style.display = 'none';
    el.innerHTML = `
      <div class="ab-box">
        <div class="ab-titel">🎬 Deine Aufnahme <span class="ab-info"></span></div>
        <video controls playsinline preload="metadata"></video>
        <div class="ab-knoepfe">
          <button class="btn" data-a="teilen">📤 Teilen (YouTube, Facebook, WhatsApp …)</button>
          <button class="btn" data-a="youtube">▶️ Auf YouTube hochladen</button>
          <button class="btn" data-a="facebook">📘 Auf Facebook hochladen</button>
          <button class="btn" data-a="speichern">💾 Nur speichern</button>
          <button class="btn" data-a="zu">✖ Schließen</button>
        </div>
        <div class="ab-hinweis"></div>
      </div>`;
    document.body.appendChild(el);
    return el;
  }

  function stilEinbauen() {
    if (document.getElementById('aufnahmeStil')) return;
    const st = document.createElement('style');
    st.id = 'aufnahmeStil';
    st.textContent = `
      #aufnahmeRec { display: none; position: fixed; top: 18px; right: 184px; z-index: 45; align-items: center; gap: 8px;
        padding: 6px 12px; border-radius: 8px; background: rgba(8,14,20,0.85); border: 1px solid rgba(255,80,80,0.65);
        color: #ffd9d9; font: 700 13px/1 system-ui, "Segoe UI", sans-serif; cursor: pointer; user-select: none; }
      #aufnahmeRec .ab-punkt { width: 10px; height: 10px; border-radius: 50%; background: #ff3b3b; animation: abBlink 1s infinite; }
      #aufnahmeRec .ab-zeit { font-variant-numeric: tabular-nums; min-width: 3.2em; }
      #aufnahmeRec .ab-tip { color: #93a0aa; font-weight: 600; }
      #aufnahmeRec.halt { border-color: rgba(147,160,170,0.6); }
      #aufnahmeRec.halt .ab-punkt { animation: none; background: #8a96a3; }
      @keyframes abBlink { 50% { opacity: 0.2; } }
      #aufnahmeDialog { z-index: 70; background: rgba(6,9,14,0.92); backdrop-filter: blur(6px); }
      #aufnahmeDialog .ab-box { width: min(760px, 94vw); max-height: 94vh; overflow: auto; display: flex; flex-direction: column;
        gap: 12px; padding: 18px; background: #111720; border: 1px solid rgba(255,255,255,0.14); border-radius: 12px;
        box-shadow: 0 12px 40px rgba(0,0,0,0.85); text-align: left; }
      #aufnahmeDialog .ab-titel { font-size: 1.2rem; font-weight: 900; letter-spacing: 1px; color: var(--accent, #ff8a3d); }
      #aufnahmeDialog .ab-info { margin-left: 8px; font-size: 0.9rem; font-weight: 600; letter-spacing: 0; color: var(--muted, #93a0aa); }
      #aufnahmeDialog video { width: 100%; max-height: 52vh; background: #000; border-radius: 8px; }
      #aufnahmeDialog .ab-knoepfe { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
      #aufnahmeDialog .ab-knoepfe .btn { min-width: 0; }
      #aufnahmeDialog .ab-knoepfe .btn[hidden] { display: none; }
      #aufnahmeDialog .ab-hinweis { min-height: 1.3em; color: #d9f3ff; font-size: 0.95rem; line-height: 1.45; }
      #aufnahmeDialog .ab-hinweis a { color: var(--accent, #ff8a3d); }`;
    document.head.appendChild(st);
  }

  return {
    get aktiv() { return !!rec; },
    get offen() { return offen(); },
    starten, stoppen, bild,
  };
}

function dauerText(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
