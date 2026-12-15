// Waffenkammer 2: die fertig animierten Waffen aus arsenal2.js (Sketchfab-Pakete).
//
// Sven, 14.12.2026: "ich will lieber ein 2tes waffen menue und am ende entscheiden welches besser
// ist". Darum ein eigenes Fenster neben der Waffenkammer (armory.js), im selben Aussehen (es nutzt
// deren wk-Stile). Die Buehne zeigt die Waffe so, wie man sie im Spiel sieht: aus der Ich-Sicht,
// mit den Armen aus dem Paket. Knoepfe fuehren Ziehen, Schiessen, Nachladen und Anschauen vor.
// "Ausruesten" nimmt die Waffe ins Spiel und schaltet auf Waffen 2 um; Taste K wechselt im
// Spiel zwischen beiden Arsenalen.
import * as THREE from 'three';

const STIL = `
#armory2Modal.wk-modal { padding: 0; background: rgba(4,6,10,.82) !important; }
/* links unter dem Namen, wo die Waffe nicht ist (sie sitzt wie im Spiel rechts unten) */
.wk2-knoepfe { position: absolute; left: 24px; top: 132px; display: flex; flex-direction: column; gap: 7px;
  align-items: flex-start; }
.wk2-knoepfe button { padding: 9px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.18);
  background: rgba(10,14,20,.72); color: var(--ink); font-family: inherit; font-weight: 800; font-size: .8rem; line-height: 1;
  cursor: pointer; backdrop-filter: blur(4px); }
.wk2-knoepfe button:hover:not(:disabled) { border-color: var(--accent); background: rgba(255,138,61,.2); }
.wk2-knoepfe button.an { background: var(--accent); color: #170d03; border-color: transparent; }
.wk2-knoepfe button:disabled { opacity: .35; cursor: default; }
.wk2-buehne { background: linear-gradient(180deg, #8fa9c4 0%, #b9c7d3 55%, #6d6a60 56%, #4a463e 100%) !important; }
.wk2-buehne canvas { cursor: default !important; }
.wk2-lizenz { font-size: .74rem; line-height: 1.5; color: #c7d1da; }
.wk2-lizenz a { color: var(--accent-2); }
.wk2-karte .r b { color: var(--accent-2); font-weight: 700; }
.wk2-nc { background: #ffcf5a !important; color: #241a00 !important; }
.wk2-nc-k { display: inline-block; margin-left: 6px; padding: 1px 5px; border-radius: 5px; font-size: .6rem; font-weight: 900;
  letter-spacing: .08em; background: #ffcf5a; color: #241a00; vertical-align: 2px; }
`;

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LIZENZ_URL = {
  'CC-BY-4.0': 'http://creativecommons.org/licenses/by/4.0/',
  'CC-BY-SA-4.0': 'http://creativecommons.org/licenses/by-sa/4.0/',
  'CC-BY-NC-4.0': 'http://creativecommons.org/licenses/by-nc/4.0/',
};
const FEUERART = { auto: 'Automatik', semi: 'Einzelfeuer' };
const ABLAUF = [
  ['draw', 'Ziehen'], ['fire', 'Schießen'], ['reload', 'Nachladen'], ['reloadEmpty', 'Leer nachladen'],
  ['inspect', 'Anschauen'], ['ads', 'Zielen'],
];

/**
 * arsenal       die Arsenal2-Instanz
 * audio         AudioManager
 * modal         leeres Element (wird hier gefuellt)
 * imSpiel()     true, wenn Waffen 2 gerade im Spiel in der Hand ist (dann laeuft die Animation schon dort)
 * ausruesten(id, platz)  Waffe ins Spiel nehmen und auf Waffen 2 umschalten
 * beimSpielen   Knopf "Spielen"
 */
export function createArmory2({ arsenal, audio, modal, imSpiel, ausruesten, beimSpielen }) {
  if (!document.getElementById('wk2-stil')) {
    const st = document.createElement('style');
    st.id = 'wk2-stil';
    st.textContent = STIL;
    document.head.appendChild(st);
  }
  modal.classList.add('wk-modal');
  modal.innerHTML = `
    <div class="wk" role="dialog" aria-label="Waffenkammer 2">
      <header class="wk-kopf">
        <div class="wk-titel">WAFFENKAMMER 2<small data-k="zahl"></small></div>
        <div style="flex:1;color:var(--muted);font-size:.8rem">Fertig animierte Waffen mit eigenen Händen · im Spiel mit <b style="color:var(--ink)">K</b> zwischen Waffenkammer 1 und 2 wechseln</div>
        <button class="wk-zu" data-k="zu" title="Schließen (Esc)">✕</button>
      </header>
      <aside class="wk-liste" data-k="liste"></aside>
      <main class="wk-buehne wk2-buehne" data-k="buehne">
        <canvas data-k="canvas"></canvas>
        <div class="wk-name"><span data-k="rolle"></span><b data-k="name"></b></div>
        <div class="wk-laedt" data-k="laedt"><i></i></div>
        <div class="wk2-knoepfe" data-k="knoepfe"></div>
        <div class="wk-tipp">So sieht die Waffe im Spiel aus · Leertaste: Schießen · R: Nachladen</div>
      </main>
      <section class="wk-info" data-k="info"></section>
      <footer class="wk-fuss">
        <div class="wk-lo" data-k="lo"></div>
        <button class="wk-btn" data-k="ruesten">Ausrüsten</button>
        <button class="wk-btn haupt" data-k="spielen">Spielen ▸</button>
      </footer>
    </div>`;
  const $k = (k) => modal.querySelector(`[data-k="${k}"]`);
  const el = {
    zahl: $k('zahl'), zu: $k('zu'), liste: $k('liste'), buehne: $k('buehne'), canvas: $k('canvas'),
    rolle: $k('rolle'), name: $k('name'), laedt: $k('laedt'), knoepfe: $k('knoepfe'), info: $k('info'),
    lo: $k('lo'), ruesten: $k('ruesten'), spielen: $k('spielen'),
  };

  let offen = false;
  let gewaehlt = null;
  let ladeNr = 0;
  let renderer = null;
  let kamera = null;
  let raf = 0;
  let letzte = 0;
  let zielt = false;
  let schussBis = 0;
  let vorher = null;          // Waffe von Waffen 2, die vor dem Oeffnen in der Hand war
  let schussZiel = null;      // onShotFired des Spiels, waehrend des Menues abgeklemmt

  const katalog = () => [...arsenal.weaponsOfClass('primary'), ...arsenal.weaponsOfClass('secondary')];

  function zeichneListe() {
    const liste = katalog();
    el.zahl.textContent = `${liste.length} Waffen`;
    el.liste.innerHTML = liste.map((w) => {
      const drin = arsenal.loadout.primary === w.id || arsenal.loadout.secondary === w.id;
      const nc = w.lizenz.includes('NC');
      return `<div class="wk-karte wk2-karte${w.id === gewaehlt ? ' an' : ''}" data-id="${esc(w.id)}">
        ${drin ? `<span class="marke">${arsenal.loadout.primary === w.id ? '1' : '2'}</span>` : ''}
        <div class="n">${esc(w.name)}${nc ? ' <span class="wk2-nc-k" title="Lizenz CC-BY-NC: nur solange das Spiel kein Geld verdient">NC</span>' : ''}</div>
        <div class="r">${esc(w.rolle)} · <b>${esc(w.autor)}</b></div>
      </div>`;
    }).join('');
  }

  function wertZeile(name, wert, max, text) {
    const p = Math.max(4, Math.min(100, (wert / max) * 100));
    return `<div class="wk-wert"><span>${name}</span><div class="wk-balken"><i style="width:${p}%"></i></div><b>${text}</b></div>`;
  }

  function zeichneInfo() {
    const w = arsenal.findWeapon(gewaehlt);
    if (!w) { el.info.innerHTML = ''; return; }
    const lz = LIZENZ_URL[w.lizenz] || '#';
    el.info.innerHTML = `
      <div class="wk-block"><h4>Werte</h4>
        ${wertZeile('Schaden', w.damage, 140, w.damage)}
        ${wertZeile('Kadenz', w.roundsPerMinute, 1500, `${w.roundsPerMinute}/min`)}
        ${wertZeile('Magazin', w.magazineSize, 200, w.magazineSize)}
        <div class="wk-wert"><span>Feuerart</span><div></div><b style="font-size:.72rem">${esc(FEUERART[w.fireMode] || '')}</b></div>
      </div>
      <div class="wk-block"><h4>Modell</h4>
        <div class="wk2-lizenz">„<a href="${esc(w.quelle)}" target="_blank" rel="noopener">${esc(w.titel)}</a>“ von
          <a href="${esc(w.profil)}" target="_blank" rel="noopener">${esc(w.autor)}</a>, Lizenz
          <a href="${esc(lz)}" target="_blank" rel="noopener">${esc(w.lizenz)}</a>.
          Arme, Waffe und alle Bewegungen stammen aus dem Paket; für das Spiel verkleinert und neu ausgerichtet.</div>
      </div>
      ${w.lizenz.includes('NC') ? '<div class="wk-hinweis">NC heißt: nur erlaubt, solange mit dem Spiel kein Geld verdient wird.</div>' : ''}
      ${w.lizenz.includes('SA') ? '<div class="wk-hinweis">SA heißt: Änderungen am Modell müssen unter derselben Lizenz weitergegeben werden.</div>' : ''}
      <div class="wk-hinweis">Im Spiel: Mausrad wechselt Haupt- und Zweitwaffe, K wechselt zwischen Waffenkammer 1 und 2.</div>`;
  }

  function zeichneKnoepfe() {
    const da = new Set(arsenal.ablaeufe(gewaehlt));
    el.knoepfe.innerHTML = ABLAUF.map(([id, name]) => {
      const geht = id === 'ads' || id === 'reloadEmpty' ? da.has('reload') || da.has('reloadEmpty') : da.has(id);
      return `<button data-a="${id}"${geht ? '' : ' disabled'} class="${id === 'ads' && zielt ? 'an' : ''}">${name}</button>`;
    }).join('');
  }

  function zeichneAusruestung() {
    const slot = (platz, titel) => {
      const w = arsenal.findWeapon(arsenal.loadout[platz]);
      return `<div class="slot"><div><small>${titel}</small><b>${esc(w?.name || '–')}</b></div></div>`;
    };
    el.lo.innerHTML = slot('primary', 'HAUPTWAFFE') + slot('secondary', 'ZWEITWAFFE');
    const w = arsenal.findWeapon(gewaehlt);
    const platz = w?.class === 'secondary' ? 'secondary' : 'primary';
    const schon = w && arsenal.loadout[platz] === w.id && imSpiel?.();
    el.ruesten.textContent = schon ? 'Ausgerüstet ✓' : `Ausrüsten als ${platz === 'primary' ? 'Hauptwaffe' : 'Zweitwaffe'}`;
    el.ruesten.disabled = !w || schon;
  }

  async function waehle(id) {
    if (!id || id === gewaehlt) return;
    gewaehlt = id;
    const nr = ++ladeNr;
    const w = arsenal.findWeapon(id);
    el.rolle.textContent = w?.rolle ?? '';
    el.name.textContent = w?.name ?? '';
    zeichneListe();
    zeichneInfo();
    zeichneAusruestung();
    el.knoepfe.innerHTML = '';
    el.laedt.classList.add('an');
    const s = await arsenal.loadWeapon(id);
    if (nr !== ladeNr) return;
    el.laedt.classList.remove('an');
    if (!s) { el.name.textContent = `${w?.name ?? id} (lädt nicht)`; return; }
    arsenal.equip(id, true);
    zeichneKnoepfe();
  }

  function vorfuehren(a) {
    if (a === 'ads') { zielt = !zielt; zeichneKnoepfe(); return; }
    if (a === 'fire') {
      const w = arsenal.currentWeapon;
      const st = arsenal.activeSlot?.state;
      if (st && st.mag <= 0) st.mag = w.magazineSize;
      arsenal.setTrigger(true);
      schussBis = performance.now() + (w?.fireMode === 'auto' ? 320 : 60);
      return;
    }
    arsenal.vorfuehren(a);
  }

  function bild(jetzt) {
    raf = offen ? requestAnimationFrame(bild) : 0;
    const dt = letzte ? Math.min(0.05, (jetzt - letzte) / 1000) : 0;
    letzte = jetzt;
    if (schussBis && jetzt > schussBis) { arsenal.setTrigger(false); schussBis = 0; }
    // Solange das Fenster offen ist, treibt es die Animation (main.js laesst Waffen 2 dann in Ruhe)
    arsenal.update(dt, { aiming: zielt });
    if (!renderer || !arsenal.vmCtx) return;
    const vc = arsenal.vmCtx.viewCamera;
    if (kamera.fov !== vc.fov) { kamera.fov = vc.fov; kamera.updateProjectionMatrix(); }
    renderer.clear();
    renderer.render(arsenal.vmCtx.viewScene, kamera);
  }

  function groesse() {
    if (!renderer) return;
    const r = el.buehne.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    renderer.setSize(w, h, false);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
  }

  el.liste.addEventListener('click', (e) => {
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (id) waehle(id);
  });
  el.knoepfe.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a) vorfuehren(a);
  });
  el.zu.addEventListener('click', () => schliessen());
  el.ruesten.addEventListener('click', async () => {
    const w = arsenal.findWeapon(gewaehlt);
    if (!w) return;
    const platz = w.class === 'secondary' ? 'secondary' : 'primary';
    arsenal.loadout[platz] = w.id;
    try { localStorage.setItem('fm.loadout2', JSON.stringify(arsenal.loadout)); } catch { /* privat */ }
    vorher = w.id;
    await ausruesten?.(w.id);
    audio?.play?.('bolt', { volume: 0.7 });
    zeichneListe();
    zeichneAusruestung();
  });
  el.spielen.addEventListener('click', () => { schliessen(); beimSpielen?.(); });

  function taste(e) {
    if (!offen) return;
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); schliessen(); return; }
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      e.preventDefault();
      const ids = katalog().map((w) => w.id);
      const i = ids.indexOf(gewaehlt);
      const n = ids[(i + (e.code === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length];
      waehle(n);
      el.liste.querySelector(`[data-id="${CSS.escape(n)}"]`)?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.target !== document.body && e.target !== modal && !modal.contains(e.target)) return;
    if (e.code === 'Space') { e.preventDefault(); vorfuehren('fire'); }
    if (e.code === 'KeyR') { e.preventDefault(); arsenal.vorfuehren(arsenal.activeSlot?.state.mag === 0 ? 'reloadEmpty' : 'reload'); }
  }
  addEventListener('keydown', taste, true);
  new ResizeObserver(() => groesse()).observe(el.buehne);

  async function oeffnen() {
    await arsenal.init();
    if (!renderer) {
      try {
        renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.setClearColor(0x000000, 0);
        kamera = new THREE.PerspectiveCamera(60, 1.6, 0.01, 20);
      } catch (err) {
        renderer = null;
        console.warn('[waffenkammer2] 3D-Ansicht nicht verfuegbar:', err?.message ?? err);
      }
    }
    offen = true;
    if (document.pointerLockElement) document.exitPointerLock?.();
    modal.style.display = 'flex';
    groesse();
    vorher = arsenal.activeId;
    schussZiel = arsenal.onShotFired;
    arsenal.onShotFired = null;            // Probeschuesse treffen nichts in der Welt
    if (!raf) { letzte = 0; raf = requestAnimationFrame(bild); }
    const start = gewaehlt ?? arsenal.activeId ?? arsenal.loadout.primary;
    gewaehlt = null;
    await waehle(start);
    el.liste.querySelector('.wk-karte.an')?.scrollIntoView({ block: 'center' });
  }

  function schliessen() {
    if (!offen) return;
    offen = false;
    modal.style.display = 'none';
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    arsenal.setTrigger(false);
    zielt = false;
    arsenal.onShotFired = schussZiel;
    // ohne Ausruesten wieder die Waffe in die Hand, die vorher drin war
    if (vorher && arsenal.activeId !== vorher && arsenal.slots.has(vorher)) arsenal.equip(vorher, true);
    arsenal.refill();
  }

  return { oeffnen, schliessen, get offen() { return offen; } };
}
