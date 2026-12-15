// Waffenkammer: Waffe aussuchen, als 3D-Modell drehen, Aufsaetze anstecken, ausruesten.
//
// Sven, 04.12.2026: das alte Menue war zu unuebersichtlich, die Bilder kaum zu erkennen. Er wollte
// Waffen selbst ausstatten (Visier, Erweiterungen, Granat- und Flammenwerfer), jede mit eigener
// Munition und eigenem Klang, sie als 3D-Modell drehen koennen - und der Spieler soll denken:
// "wow, hier hat jemand richtig was Gutes gebaut".
//
// Aufbau: links die Liste mit grossen Bildern, in der Mitte die Buehne (eigener Renderer,
// Studiolicht, Drehteller), rechts Munition, Werte, Probeschuss und die Aufsatz-Plaetze, unten
// die Ausruestung. Das Modell auf der Buehne ist eine Kopie des Blickfeld-Modells aus arsenal.js,
// mit genau den Aufsaetzen, die auch im Spiel dranhaengen.
import * as THREE from 'three';
import { PLAETZE, GEPLANT, WIRKUNG, passendeAufsaetze, wirkungVon } from './attachments.js?v=16';
import { createProjectiles, ARTEN } from './projectiles.js?v=1';

const KATEGORIEN = [
  { id: 'alle', name: 'Alle' },
  { id: 'gewaehlt', name: '✓ Ausgewählt' },
  { id: 'gewehr', name: 'Gewehre' },
  { id: 'mg', name: 'MG' },
  { id: 'energie', name: 'Energie' },
  { id: 'pistole', name: 'Pistolen' },
  { id: 'spezial', name: 'Spezial' },
  { id: 'animiert', name: 'Mit Händen' },
];

/* ------------------------------------------------------------------------------------------------
 * Auswahl: welche Waffen am Ende im Spiel bleiben sollen.
 *
 * Sven, 15.12.2026: "ich werde die waffen testen und auswaehlen welche wir fuer spiel am ende
 * behalten dafuer machst du mir am besten auswahl kaestchen hin". Das Kaestchen auf jeder Karte
 * haekelt eine Waffe an; die Liste steht im Browser unter fm.waffenwahl und laesst sich mit dem
 * Filter "Ausgewaehlt" allein ansehen. Aus dem Spiel nimmt das Haekchen noch nichts heraus -
 * ausgemistet wird erst, wenn die Auswahl steht.
 */
const WAHL_KEY = 'fm.waffenwahl';
function ladeWahl() {
  try {
    const x = JSON.parse(localStorage.getItem(WAHL_KEY) || '[]');
    return new Set(Array.isArray(x) ? x : []);
  } catch { return new Set(); }
}
function merkeWahl(set) {
  try { localStorage.setItem(WAHL_KEY, JSON.stringify([...set])); } catch { /* privater Modus */ }
}

const GESCHOSS_NAME = {
  kugel: 'Projektil mit Leuchtspur', bolzen: 'Bolzen', puls: 'Pulsbolzen',
  plasma: 'Plasmakugel', raygun: 'Strahlenball', laser: 'Laserstrahl',
};
const FEUERART = { auto: 'Vollautomatisch', semi: 'Einzelfeuer', bolt: 'Repetierer', melee: 'Nahkampf' };

function kategorieVon(w) {
  const q = w.quelle;
  if (w.melee) return 'spezial';
  if (q?.category === 'energy') return 'energie';
  if (q?.class === 'lmg') return 'mg';
  if (q?.class === 'crossbow' || q?.class === 'launcher') return 'spezial';
  if (w.class === 'secondary') return 'pistole';
  return 'gewehr';
}

const LIZENZ_URL = {
  'CC-BY-4.0': 'http://creativecommons.org/licenses/by/4.0/',
  'CC-BY-SA-4.0': 'http://creativecommons.org/licenses/by-sa/4.0/',
  'CC-BY-NC-4.0': 'http://creativecommons.org/licenses/by-nc/4.0/',
};
// Ablaeufe, die die fertig animierten Waffen vorfuehren koennen (Knoepfe auf der Buehne)
const ABLAUF = [
  ['draw', 'Ziehen'], ['fire', 'Schießen'], ['reload', 'Nachladen'], ['reloadEmpty', 'Leer nachladen'],
  ['inspect', 'Anschauen'], ['ads', 'Zielen'], ['arme', 'Arme'],
];

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/* ---------------------------------------------------------------------------------------------- */
/*  Aussehen                                                                                      */
/* ---------------------------------------------------------------------------------------------- */

const STIL = `
#armoryModal.wk-modal { padding: 0; background: rgba(4,6,10,.82) !important; }
.wk { width: min(1520px, 98vw); height: min(920px, 95vh); display: grid;
  grid-template-columns: 290px minmax(0, 1fr) 350px; grid-template-rows: 58px minmax(0, 1fr) 78px;
  grid-template-areas: "kopf kopf kopf" "liste buehne info" "fuss fuss fuss";
  background: linear-gradient(180deg, #10151d, #0a0d12); border: 1px solid rgba(255,255,255,.1);
  border-radius: 14px; overflow: hidden; box-shadow: 0 30px 90px rgba(0,0,0,.75); color: var(--ink);
  text-align: left; user-select: none; }
.wk-kopf { grid-area: kopf; display: flex; align-items: center; gap: 18px; padding: 0 16px 0 20px;
  border-bottom: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.02); }
.wk-titel { font-weight: 900; letter-spacing: .16em; font-size: 1.02rem; color: var(--accent); white-space: nowrap; }
.wk-titel small { color: var(--muted); font-weight: 600; letter-spacing: .05em; margin-left: 10px; font-size: .76rem; }
.wk-filter { display: flex; gap: 6px; flex: 1; overflow-x: auto; scrollbar-width: none; }
.wk-filter button { padding: 7px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.14);
  background: transparent; color: var(--ink); font-family: inherit; font-weight: 700; font-size: .8rem; line-height: 1; cursor: pointer; white-space: nowrap; }
.wk-filter button:hover { border-color: rgba(255,255,255,.35); }
.wk-filter button.an { background: var(--accent); color: #170d03; border-color: transparent; }
.wk-filter button span { opacity: .6; margin-left: 5px; font-weight: 600; }
.wk-zu { width: 38px; height: 38px; border-radius: 10px; border: 1px solid rgba(255,255,255,.14);
  background: rgba(255,255,255,.04); color: var(--ink); font-size: 1.05rem; cursor: pointer; flex: none; }
.wk-zu:hover { background: rgba(255,90,70,.2); border-color: #ff7a6b; }

.wk-liste { grid-area: liste; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px;
  border-right: 1px solid rgba(255,255,255,.06); scrollbar-width: thin; }
.wk-karte { position: relative; border-radius: 11px; padding: 8px 10px 9px; background: #131a24;
  border: 1px solid rgba(255,255,255,.07); cursor: pointer; transition: border-color .15s, transform .15s, background .15s; }
.wk-karte:hover { border-color: rgba(255,255,255,.26); transform: translateX(2px); }
.wk-karte.an { border-color: var(--accent); background: linear-gradient(90deg, rgba(255,138,61,.17), #131a24 75%);
  box-shadow: inset 3px 0 0 var(--accent); }
.wk-karte .bild { height: 74px; display: grid; place-items: center; }
.wk-karte img { max-width: 100%; max-height: 74px; object-fit: contain; filter: drop-shadow(0 6px 8px rgba(0,0,0,.65)); }
.wk-karte .ph { color: rgba(255,255,255,.25); font-weight: 900; font-size: 1.6rem; letter-spacing: .1em; }
.wk-karte .n { font-weight: 800; font-size: .9rem; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wk-karte .r { color: var(--muted); font-size: .7rem; display: flex; gap: 6px; align-items: center; }
.wk-karte .fleck { width: 8px; height: 8px; border-radius: 50%; display: inline-block; box-shadow: 0 0 8px currentColor; }
.wk-karte .marke { position: absolute; top: 7px; right: 8px; font-size: .62rem; font-weight: 900; letter-spacing: .1em;
  padding: 3px 6px; border-radius: 5px; background: var(--mint); color: #062018; }
.wk-leer { color: var(--muted); padding: 20px; text-align: center; font-size: .85rem; }
/* Auswahlkaestchen: oben links auf der Karte, gross genug zum Treffen */
.wk-karte .haken { position: absolute; top: 6px; left: 6px; width: 22px; height: 22px; border-radius: 6px;
  border: 1px solid rgba(255,255,255,.3); background: rgba(8,11,16,.75); display: grid; place-items: center;
  font-size: .8rem; font-weight: 900; color: transparent; cursor: pointer; z-index: 2; }
.wk-karte .haken:hover { border-color: var(--accent); }
.wk-karte .haken.an { background: var(--mint); border-color: transparent; color: #062018; }
.wk-karte .bild, .wk-karte .n { padding-left: 24px; }
/* Marke fuer die fertig animierten Waffen (Waffenkammer 2) */
.wk-karte .w2 { display: inline-block; margin-left: 6px; padding: 1px 5px; border-radius: 5px; font-size: .58rem;
  font-weight: 900; letter-spacing: .08em; background: rgba(126,214,255,.22); color: #9fe4ff; vertical-align: 2px; }
.wk-karte .nc { display: inline-block; margin-left: 4px; padding: 1px 5px; border-radius: 5px; font-size: .58rem;
  font-weight: 900; letter-spacing: .08em; background: #ffcf5a; color: #241a00; vertical-align: 2px; }
.wk-lizenz { font-size: .74rem; line-height: 1.5; color: #c7d1da; }
.wk-lizenz a { color: var(--accent-2); }
/* Ich-Sicht fuer die animierten Waffen: Himmel und Boden wie im Spiel */
.wk-buehne.ichsicht { background: linear-gradient(180deg, #8fa9c4 0%, #b9c7d3 55%, #6d6a60 56%, #4a463e 100%); }
.wk-buehne.ichsicht canvas { cursor: default; }
.wk-abl { position: absolute; left: 24px; top: 124px; display: flex; flex-direction: column; gap: 7px; align-items: flex-start; }
.wk-abl button { padding: 9px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.18);
  background: rgba(10,14,20,.72); color: var(--ink); font-family: inherit; font-weight: 800; font-size: .8rem;
  line-height: 1; cursor: pointer; backdrop-filter: blur(4px); }
.wk-abl button:hover:not(:disabled) { border-color: var(--accent); background: rgba(255,138,61,.2); }
.wk-abl button.an { background: var(--accent); color: #170d03; border-color: transparent; }
.wk-abl button:disabled { opacity: .35; cursor: default; }

.wk-buehne { grid-area: buehne; position: relative; overflow: hidden;
  background: radial-gradient(ellipse at 50% 46%, #26344d 0%, #121a28 46%, #07090d 100%); }
.wk-buehne canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; }
.wk-buehne canvas.zieht { cursor: grabbing; }
.wk-name { position: absolute; left: 24px; top: 18px; pointer-events: none; max-width: 70%; }
.wk-name span { color: var(--accent-2); font-size: .74rem; letter-spacing: .22em; text-transform: uppercase; font-weight: 800; }
.wk-name b { display: block; font-size: clamp(1.4rem, 2.5vw, 2.3rem); font-weight: 900; letter-spacing: .01em;
  text-shadow: 0 4px 24px rgba(0,0,0,.7); line-height: 1.1; margin-top: 4px; }
.wk-tipp { position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); color: rgba(255,255,255,.42);
  font-size: .72rem; letter-spacing: .04em; pointer-events: none; white-space: nowrap; }
.wk-laedt { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; opacity: 0; transition: opacity .2s; }
.wk-laedt.an { opacity: 1; }
.wk-laedt i { width: 46px; height: 46px; border-radius: 50%; border: 3px solid rgba(255,255,255,.12);
  border-top-color: var(--accent); animation: wk-dreh .8s linear infinite; }
@keyframes wk-dreh { to { transform: rotate(360deg); } }

.wk-info { grid-area: info; overflow-y: auto; padding: 16px 16px 20px; border-left: 1px solid rgba(255,255,255,.06);
  display: flex; flex-direction: column; gap: 16px; scrollbar-width: thin; }
.wk-block h4 { font-size: .68rem; letter-spacing: .22em; color: var(--muted); font-weight: 800; margin-bottom: 8px; text-transform: uppercase; }
.wk-mun { display: grid; grid-template-columns: 34px 1fr; gap: 4px 10px; align-items: center; padding: 10px 12px;
  border-radius: 11px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.07); }
.wk-mun svg { grid-row: span 2; }
.wk-mun b { font-size: .95rem; }
.wk-mun small { color: var(--muted); font-size: .72rem; display: flex; align-items: center; gap: 6px; }
.wk-mun .fleck { width: 9px; height: 9px; border-radius: 50%; display: inline-block; box-shadow: 0 0 9px currentColor; }
.wk-wert { display: grid; grid-template-columns: 82px 1fr 64px; align-items: center; gap: 9px; font-size: .78rem; margin: 6px 0; }
.wk-wert > span { color: #c7d1da; }
.wk-balken { height: 7px; border-radius: 4px; background: rgba(255,255,255,.08); position: relative; overflow: hidden; }
.wk-balken i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 4px;
  background: linear-gradient(90deg, var(--accent), var(--accent-2)); transition: width .35s ease; }
.wk-balken em { position: absolute; top: 0; bottom: 0; transition: left .35s ease, width .35s ease; }
.wk-balken em.plus { background: var(--mint); }
.wk-balken em.minus { background: rgba(255,110,90,.85); }
.wk-wert b { text-align: right; font-variant-numeric: tabular-nums; font-weight: 800; }
.wk-wert b small { font-weight: 700; margin-left: 3px; }
.wk-wert b small.plus { color: var(--mint); }
.wk-wert b small.minus { color: #ff8a7a; }
.wk-probe { width: 100%; padding: 12px; border-radius: 11px; border: 1px solid rgba(255,255,255,.14);
  background: rgba(255,255,255,.05); color: var(--ink); font-family: inherit; font-weight: 800; font-size: .85rem; line-height: 1; letter-spacing: .08em; cursor: pointer; }
.wk-probe:hover { background: rgba(255,138,61,.18); border-color: var(--accent); }
.wk-platz { margin-bottom: 14px; }
.wk-platz .kopf { display: flex; justify-content: space-between; gap: 8px; font-size: .78rem; font-weight: 800; margin-bottom: 6px; }
.wk-platz .kopf span { color: var(--muted); font-weight: 600; text-align: right; }
.wk-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(94px, 1fr)); gap: 6px; }
.wk-chip { border-radius: 9px; border: 1px solid rgba(255,255,255,.09); background: #141b26; padding: 6px 6px 6px;
  cursor: pointer; text-align: center; font-family: inherit; font-weight: 600; font-size: .68rem; line-height: 1.2; color: var(--ink); transition: border-color .15s, background .15s; }
.wk-chip:hover { border-color: rgba(255,255,255,.3); }
.wk-chip .bild { height: 50px; display: grid; place-items: center; margin-bottom: 4px; border-radius: 6px;
  background: radial-gradient(ellipse at 50% 58%, rgba(165,190,225,.2), rgba(165,190,225,0) 70%); }
.wk-chip img { max-width: 100%; max-height: 50px; object-fit: contain; filter: drop-shadow(0 3px 4px rgba(0,0,0,.6)); }
.wk-chip .ohne { font-size: 1.3rem; color: var(--muted); }
.wk-chip.an { border-color: var(--accent); background: rgba(255,138,61,.15); box-shadow: inset 0 0 0 1px var(--accent); }
.wk-chip.zu { opacity: .42; cursor: not-allowed; }
.wk-chip.zu .bild { font-size: 1.2rem; }
.wk-hinweis { color: var(--muted); font-size: .76rem; line-height: 1.45; padding: 10px 12px; border-radius: 10px;
  background: rgba(255,255,255,.03); border: 1px dashed rgba(255,255,255,.1); }

.wk-fuss { grid-area: fuss; display: flex; align-items: center; gap: 12px; padding: 0 16px 0 20px;
  border-top: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.02); }
.wk-lo { display: flex; gap: 10px; flex: 1; min-width: 0; }
.wk-lo .slot { display: flex; align-items: center; gap: 10px; padding: 6px 12px 6px 8px; border-radius: 11px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); min-width: 0; }
.wk-lo .slot img { width: 92px; height: 34px; object-fit: contain; flex: none; }
.wk-lo .slot small { display: block; color: var(--muted); font-size: .62rem; letter-spacing: .16em; font-weight: 800; }
.wk-lo .slot b { font-size: .84rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; max-width: 200px; }
.wk-btn { padding: 13px 18px; border-radius: 11px; border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.06);
  color: var(--ink); font-family: inherit; font-weight: 800; font-size: .88rem; line-height: 1; cursor: pointer; white-space: nowrap; }
.wk-btn:hover:not(:disabled) { border-color: rgba(255,255,255,.4); }
.wk-btn.haupt { background: linear-gradient(180deg, #ffa05a, #f07a2a); color: #1a0d02; border-color: transparent;
  box-shadow: 0 6px 20px rgba(255,138,61,.35); }
.wk-btn:disabled { opacity: .5; cursor: default; }
@media (max-width: 1150px) { .wk { grid-template-columns: 230px minmax(0, 1fr) 310px; } .wk-lo .slot img { display: none; } }
@media (max-width: 880px) {
  .wk { width: 100vw; height: 100vh; border-radius: 0; grid-template-columns: 1fr;
    grid-template-rows: 54px 40vh 112px minmax(0, 1fr) auto; grid-template-areas: "kopf" "buehne" "liste" "info" "fuss"; }
  .wk-liste { flex-direction: row; overflow-x: auto; overflow-y: hidden; border-right: 0; border-bottom: 1px solid rgba(255,255,255,.06); }
  .wk-karte { flex: 0 0 170px; } .wk-karte .bild { height: 52px; } .wk-karte img { max-height: 52px; }
  .wk-info { border-left: 0; } .wk-fuss { flex-wrap: wrap; padding: 10px; } .wk-lo { display: none; }
}
`;

const PATRONE = `<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
  <rect x="11" y="13" width="12" height="17" rx="1.5" fill="#c8963e"/><rect x="11" y="27" width="12" height="3" fill="#8a6427"/>
  <path d="M11 13 C11 6 17 3 17 3 C17 3 23 6 23 13 Z" fill="#d9dde2"/></svg>`;
const ZELLE = (farbe) => `<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
  <rect x="9" y="6" width="16" height="24" rx="3" fill="#202833" stroke="${farbe}" stroke-width="1.5"/>
  <rect x="13" y="3" width="8" height="4" rx="1" fill="#5a6573"/><rect x="12" y="10" width="10" height="16" rx="2" fill="${farbe}" opacity=".85"/></svg>`;

/* ---------------------------------------------------------------------------------------------- */
/*  Buehne                                                                                        */
/* ---------------------------------------------------------------------------------------------- */

/** Fotostudio als Spiegelumgebung: dunkler Raum, ein Deckenlicht, zwei Seitenlichter. */
function studioUmgebung(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ color: '#161b23', side: THREE.BackSide })));
  const licht = (w, h, farbe, staerke, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(staerke), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  licht(5, 1.4, '#ffffff', 5, [0, 3.2, 0]);
  licht(1.4, 3.4, '#ffe0c0', 4, [-4.5, 0.8, 1.8]);
  licht(1.4, 3.4, '#b9d6ff', 3.2, [4.5, 0.6, -1.8]);
  licht(3.5, 0.6, '#ffffff', 1.2, [0, -0.6, 4.5]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return tex;
}

function bodenTextur() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,170,110,0.30)');
  grd.addColorStop(0.35, 'rgba(120,150,220,0.12)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  // feiner Ring um den Drehteller
  g.strokeStyle = 'rgba(255,190,130,0.35)';
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(128, 128, 92, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,190,130,0.12)';
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    g.beginPath(); g.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
    g.lineTo(128 + Math.cos(a) * (i % 4 ? 101 : 108), 128 + Math.sin(a) * (i % 4 ? 101 : 108)); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function blitzTextur() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function erstelleBuehne(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = studioUmgebung(renderer);
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(30, 1.5, 0.02, 60);
  const key = new THREE.DirectionalLight('#fff1e2', 2.1);
  key.position.set(-1.6, 3, 1.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.1, far: 8 });
  const rim = new THREE.DirectionalLight('#a9c8ff', 2.4);
  rim.position.set(1.8, 1.4, -2.6);
  scene.add(key, rim, new THREE.HemisphereLight('#b8c8ff', '#22180f', 0.35));

  const boden = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.5 }));
  boden.rotation.x = -Math.PI / 2;
  boden.receiveShadow = true;
  const teller = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({
    map: bodenTextur(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  teller.rotation.x = -Math.PI / 2;
  teller.position.y = 0.001;
  scene.add(boden, teller);

  const drehteller = new THREE.Group();   // dreht sich, traegt das Modell
  scene.add(drehteller);
  const blitz = new THREE.Sprite(new THREE.SpriteMaterial({
    map: blitzTextur(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  blitz.visible = false;
  scene.add(blitz);
  const geschosse = createProjectiles(scene, camera);
  return { renderer, scene, camera, key, boden, teller, drehteller, blitz, geschosse };
}

/* ---------------------------------------------------------------------------------------------- */

/**
 * @param {object} o
 *   arsenal     die Arsenal-Instanz des Spiels (Waffenkammer 1)
 *   arsenal2    die Arsenal2-Instanz: die fertig animierten Waffen mit eigenen Haenden.
 *               Sven, 15.12.2026: "wir werden jetzt alle waffen aus waffenkammer 2 nach
 *               waffenkammer 1 machen" - sie stehen darum in derselben Liste. Ausgewaehlt
 *               zeigt die Buehne sie so, wie man sie im Spiel sieht (Ich-Sicht mit Armen),
 *               statt auf dem Drehteller.
 *   audio       AudioManager (Probeschuss)
 *   modal       das Element #armoryModal
 *   beimSpielen wird beim Knopf "Spielen" aufgerufen (nach dem Schliessen)
 *   beimAendern nach jeder Aenderung an Ausruestung oder Aufsaetzen (HUD auffrischen)
 *   beimAusruesten(id, zweites) nach "Ausruesten"; zweites = true, wenn die Waffe aus
 *               Arsenal 2 kommt (main.js schaltet dann auf dieses Arsenal um)
 */
export function createArmory({ arsenal, arsenal2 = null, audio, modal, beimSpielen, beimAendern, beimAusruesten }) {
  if (!document.getElementById('wk-stil')) {
    const st = document.createElement('style');
    st.id = 'wk-stil';
    st.textContent = STIL;
    document.head.appendChild(st);
  }
  modal.classList.add('wk-modal');
  modal.innerHTML = `
    <div class="wk" role="dialog" aria-label="Waffenkammer">
      <header class="wk-kopf">
        <div class="wk-titel">WAFFENKAMMER<small data-k="zahl"></small></div>
        <nav class="wk-filter" data-k="filter"></nav>
        <button class="wk-zu" data-k="zu" title="Schließen (Esc)">✕</button>
      </header>
      <aside class="wk-liste" data-k="liste"></aside>
      <main class="wk-buehne" data-k="buehne">
        <canvas data-k="canvas"></canvas>
        <div class="wk-name"><span data-k="rolle"></span><b data-k="name"></b></div>
        <div class="wk-laedt" data-k="laedt"><i></i></div>
        <div class="wk-abl" data-k="abl"></div>
        <div class="wk-tipp" data-k="tipp">Ziehen zum Drehen · Mausrad zum Zoomen · Doppelklick setzt zurück</div>
      </main>
      <section class="wk-info" data-k="info"></section>
      <footer class="wk-fuss">
        <div class="wk-lo" data-k="lo"></div>
        <button class="wk-btn" data-k="ruesten"></button>
        <button class="wk-btn haupt" data-k="spielen">Spielen ▸</button>
      </footer>
    </div>`;
  const $k = (k) => modal.querySelector(`[data-k="${k}"]`);
  const el = {
    zahl: $k('zahl'), filter: $k('filter'), zu: $k('zu'), liste: $k('liste'), buehne: $k('buehne'),
    canvas: $k('canvas'), rolle: $k('rolle'), name: $k('name'), laedt: $k('laedt'), info: $k('info'),
    lo: $k('lo'), ruesten: $k('ruesten'), spielen: $k('spielen'), abl: $k('abl'), tipp: $k('tipp'),
  };

  let offen = false;
  let filter = 'alle';
  let gewaehlt = null;        // id der gezeigten Waffe
  let ladeNr = 0;
  let b = null;               // Buehne, beim ersten Oeffnen gebaut
  let ohne3d = false;         // WebGL fuer die Buehne nicht verfuegbar
  let modell = null;          // Kopie des Waffenmodells auf dem Drehteller
  let raf = 0;
  let letzte = 0;
  const blick = { yaw: 0.35, pitch: 0.2, zoom: 1, zielYaw: 0.35, basisYaw: 0.35, ruhe: 0, kick: 0, blitzT: 0, abstand: 1.4 };
  const behalten = ladeWahl();   // angehaekelte Waffen (bleiben am Ende im Spiel)
  // Ich-Sicht fuer die animierten Waffen
  let ichKamera = null;       // eigene Kamera auf die Blickfeld-Szene von Arsenal 2
  let zielt = false;          // Knopf "Zielen" gedrueckt
  let schussBis = 0;          // bis wann der Abzug beim Probeschuss gehalten wird
  let vorher2 = null;         // Waffe aus Arsenal 2, die vor dem Oeffnen in der Hand war
  let schussZiel = null;      // onShotFired von Arsenal 2, waehrend des Menues abgeklemmt
  // Sven, 15.12.2026: "ob wir die arme entfernen koennen aber nur im waffenmenue so das man die
  // waffen sehen kann und drehen kann". Im Menue sind die Arme also aus und die Waffe laesst sich
  // wie auf dem Drehteller herumdrehen - die Animationen laufen dabei weiter.
  let armeAn = false;
  // Waffe 2 steht auf demselben Drehteller wie die anderen: ihr Modell wird aus dem Blickfeld
  // ausgeliehen (entry.root) und beim Schliessen wieder zurueckgehaengt.
  let halterW2 = null;      // Gruppe auf dem Drehteller
  let modellW2 = null;      // ausgeliehenes Modell
  let heimatW2 = null;      // wo es im Blickfeld haengt (entry.halter)
  let w2Takt = 0;

  const istW2 = (w) => Boolean(w?.waffen2);
  /** Das Arsenal, zu dem eine Waffe (oder eine id) gehoert. */
  const arsVon = (w) => (istW2(typeof w === 'string' ? findeWaffe(w) : w) ? arsenal2 : arsenal);
  const findeWaffe = (id) => arsenal.findWeapon(id) ?? arsenal2?.findWeapon(id) ?? null;
  const katalog = () => [
    ...arsenal.weaponsOfClass('primary'), ...arsenal.weaponsOfClass('secondary'),
    ...(arsenal2 ? [...arsenal2.weaponsOfClass('primary'), ...arsenal2.weaponsOfClass('secondary')] : []),
  ];
  const slotVon = (id) => arsenal.slots.get(id) ?? arsenal2?.slots.get(id) ?? null;
  const passtZuFilter = (w, f) => (f === 'alle' ? true
    : f === 'gewaehlt' ? behalten.has(w.id)
      : f === 'animiert' ? istW2(w)
        : kategorieVon(w) === f);

  /* ---------------- Liste ---------------------------------------------------------------- */
  function zeichneFilter() {
    const alle = katalog();
    el.filter.innerHTML = KATEGORIEN.map((k) => {
      const n = k.id === 'alle' ? alle.length : alle.filter((w) => passtZuFilter(w, k.id)).length;
      if (!n && k.id !== 'gewaehlt') return '';
      return `<button data-f="${k.id}" class="${filter === k.id ? 'an' : ''}">${k.name}<span>${n}</span></button>`;
    }).join('');
    const waffen = alle.filter((w) => !w.melee).length;
    el.zahl.textContent = `${waffen} Waffen · ${behalten.size} angehäkelt`;
  }

  function zeichneListe() {
    const liste = katalog().filter((w) => passtZuFilter(w, filter));
    if (!liste.length) {
      el.liste.innerHTML = `<div class="wk-leer">${filter === 'gewaehlt'
        ? 'Noch keine Waffe angehäkelt. Das Kästchen oben links auf einer Karte wählt sie aus.'
        : 'Keine Waffen in dieser Gruppe.'}</div>`;
      return;
    }
    el.liste.innerHTML = liste.map((w) => {
      const lo = arsVon(w).loadout;
      const farbe = w.projectile?.color;
      const marke = lo.primary === w.id ? 'PRIMÄR' : lo.secondary === w.id ? 'ZWEIT' : '';
      const nc = String(w.lizenz || '').includes('NC');
      return `<div class="wk-karte${w.id === gewaehlt ? ' an' : ''}" data-id="${esc(w.id)}">
        <span class="haken${behalten.has(w.id) ? ' an' : ''}" data-haken="${esc(w.id)}" role="checkbox"
          aria-checked="${behalten.has(w.id)}" title="Behalten: diese Waffe bleibt am Ende im Spiel">✓</span>
        ${marke ? `<span class="marke">${marke}</span>` : ''}
        <div class="bild">${w.cardArt ? `<img src="${esc(w.cardArt)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ph',textContent:'${esc(w.name.slice(0, 2).toUpperCase())}'}))">` : `<span class="ph">${esc(w.name.slice(0, 2).toUpperCase())}</span>`}</div>
        <div class="n">${esc(w.name)}${istW2(w) ? '<span class="w2" title="Fertig animiert, mit eigenen Händen">ANIM</span>' : ''}${nc ? '<span class="nc" title="Lizenz CC-BY-NC: nur solange das Spiel kein Geld verdient">NC</span>' : ''}</div>
        <div class="r">${farbe ? `<i class="fleck" style="color:${esc(farbe)};background:${esc(farbe)}"></i>` : ''}${esc(w.role || w.rolle || '')}</div>
      </div>`;
    }).join('');
  }

  function zeichneAusruestung() {
    const teil = (titel, id) => {
      const w = findeWaffe(id);
      if (!w) return '';
      const auf = Object.values(arsVon(w).aufsaetzeVon(id)).length;
      return `<div class="slot">${w.cardArt ? `<img src="${esc(w.cardArt)}" alt="" onerror="this.remove()">` : ''}
        <div><small>${titel}</small><b>${esc(w.name)}${auf ? ` · ${auf} Aufs.` : ''}</b></div></div>`;
    };
    const w = findeWaffe(gewaehlt);
    const lo = (w ? arsVon(w) : arsenal).loadout;
    el.lo.innerHTML = teil('PRIMÄRWAFFE', lo.primary) + teil('ZWEITWAFFE', lo.secondary);
    if (!w) { el.ruesten.disabled = true; el.ruesten.textContent = 'Ausrüsten'; return; }
    const platz = w.class === 'secondary' ? 'secondary' : 'primary';
    const schon = lo[platz] === w.id;
    el.ruesten.disabled = schon;
    el.ruesten.textContent = schon ? '✓ Ausgerüstet' : (platz === 'primary' ? 'Als Primärwaffe ausrüsten' : 'Als Zweitwaffe ausrüsten');
  }

  /* ---------------- Werte ---------------------------------------------------------------- */
  // Grundwerte ohne Aufsaetze: vor dem ersten Anstecken stehen sie noch in der Waffe selbst
  function grundwerte(w) {
    const s = slotVon(w.id);
    return {
      camKick: s?.basis?.camKick ?? w.camKick ?? 1,
      adsTime: s?.basis?.adsTime ?? s?.entry?.def?.adsTime ?? w.def?.adsTime ?? 0.26,
    };
  }

  function werteVon(w, wahl) {
    const g = grundwerte(w);
    const wk = wirkungVon(wahl);
    const kick = g.camKick * wk.rueckstoss;
    const ads = g.adsTime * wk.ads;
    return [
      { name: 'Schaden', zahl: w.damage, anteil: clamp01(w.damage / 80) },
      { name: 'Feuerrate', zahl: w.melee ? 0 : w.roundsPerMinute, einheit: '/min', anteil: clamp01((w.roundsPerMinute || 0) / 900), aus: w.melee },
      { name: 'Magazin', zahl: w.magazineSize, anteil: clamp01((w.magazineSize || 0) / 60), aus: w.melee },
      { name: 'Kontrolle', zahl: Math.round(100 * clamp01(1.3 - kick * 0.38)), anteil: clamp01(1.3 - kick * 0.38),
        grund: clamp01(1.3 - g.camKick * 0.38), aus: w.melee },
      { name: 'Handling', zahl: Math.round(100 * clamp01(1.32 - ads * 2.4)), anteil: clamp01(1.32 - ads * 2.4),
        grund: clamp01(1.32 - g.adsTime * 2.4), aus: w.melee },
    ].filter((x) => !x.aus);
  }

  function zeichneWerte(w, wahl) {
    return werteVon(w, wahl).map((x) => {
      const d = x.grund !== undefined ? Math.round(100 * (x.anteil - x.grund)) : 0;
      const lo = Math.min(x.anteil, x.grund ?? x.anteil), hi = Math.max(x.anteil, x.grund ?? x.anteil);
      return `<div class="wk-wert"><span>${x.name}</span>
        <div class="wk-balken"><i style="width:${(100 * lo).toFixed(1)}%"></i>${d ? `<em class="${d > 0 ? 'plus' : 'minus'}" style="left:${(100 * lo).toFixed(1)}%;width:${(100 * (hi - lo)).toFixed(1)}%"></em>` : ''}</div>
        <b>${x.zahl}${x.einheit ? `<small>${x.einheit}</small>` : ''}${d ? `<small class="${d > 0 ? 'plus' : 'minus'}">${d > 0 ? '+' : ''}${d}</small>` : ''}</b></div>`;
    }).join('');
  }

  /* ---------------- Info und Aufsaetze --------------------------------------------------- */
  function zeichneInfo() {
    const w = findeWaffe(gewaehlt);
    if (!w) { el.info.innerHTML = ''; return; }
    const ars = arsVon(w);
    const wahl = ars.aufsaetzeVon(w.id);
    const p = w.projectile;
    const farbe = p?.color;
    const energie = p && p.type !== 'kugel' && p.type !== 'bolzen';
    const mun = w.melee ? '' : `<div class="wk-block"><h4>Munition</h4><div class="wk-mun">
        ${energie ? ZELLE(esc(farbe || '#7fd8ff')) : PATRONE}
        <b>${esc(w.ammo || 'Standardmunition')}</b>
        <small>${farbe ? `<i class="fleck" style="color:${esc(farbe)};background:${esc(farbe)}"></i>` : ''}${esc(GESCHOSS_NAME[p?.type || 'kugel'])} · ${esc(FEUERART[w.fireMode] || '')}</small>
      </div></div>`;
    const bauart = istW2(w) ? w.bauart : w.quelle;
    const passt = passendeAufsaetze(bauart);
    const plaetze = PLAETZE.filter((pl) => passt[pl.id]?.length);
    let auf = '';
    if (!bauart) {
      auf = `<div class="wk-hinweis">Diese Waffe ist im Spiel selbst gebaut und hat feste Teile. Aufsätze gibt es für alle Waffen aus der Modell-Sammlung.</div>`;
    } else if (!plaetze.length) {
      auf = `<div class="wk-hinweis">${bauart.scope ? 'Das Zielfernrohr ist fest eingebaut. ' : ''}Diese Waffe hat keine freien Aufsatz-Plätze.</div>`;
    } else {
      const manifest = ars.manifest ?? arsenal.manifest;
      auf = plaetze.map((pl) => {
        const ids = passt[pl.id];
        const jetzt = wahl[pl.id] || null;
        const chip = (id, label, bild, an, zu, titel) => `<div class="wk-chip${an ? ' an' : ''}${zu ? ' zu' : ''}" ${zu ? '' : `data-platz="${pl.id}" data-auf="${esc(id ?? '')}"`} title="${esc(titel || label)}">
            <div class="bild">${bild}</div>${esc(label)}</div>`;
        const chips = [chip(null, 'Ohne', '<span class="ohne">∅</span>', !jetzt, false, 'Nichts aufstecken')];
        for (const id of ids) {
          const e = manifest?.attachments.find((a) => a.id === id);
          if (!e) continue;
          chips.push(chip(id, e.label, `<img src="./ui/armory/aufsatz_${esc(id)}.webp" alt="" onerror="this.remove()">`,
            jetzt === id, false, `${e.label} - ${WIRKUNG[id]?.text || ''}`));
        }
        for (const g of GEPLANT.filter((x) => x.platz === pl.id)) chips.push(chip(g.id, g.label, '🔒', false, true, `${g.label} - ${g.grund}`));
        const text = jetzt ? (WIRKUNG[jetzt]?.text || '') : '';
        return `<div class="wk-platz"><div class="kopf">${pl.name}<span>${esc(text)}</span></div><div class="wk-chips">${chips.join('')}</div></div>`;
      }).join('');
    }
    // Fertig animierte Waffen: woher das Modell kommt und unter welcher Lizenz
    let quelle = '';
    if (istW2(w)) {
      const lz = LIZENZ_URL[w.lizenz] || '#';
      quelle = `<div class="wk-block"><h4>Modell</h4>
        <div class="wk-lizenz">„<a href="${esc(w.quelle)}" target="_blank" rel="noopener">${esc(w.titel)}</a>“ von
          <a href="${esc(w.profil)}" target="_blank" rel="noopener">${esc(w.autor)}</a>, Lizenz
          <a href="${esc(lz)}" target="_blank" rel="noopener">${esc(w.lizenz)}</a>.
          Arme, Waffe und alle Bewegungen stammen aus dem Paket; für das Spiel verkleinert und neu ausgerichtet.</div></div>
        ${String(w.lizenz).includes('NC') ? '<div class="wk-hinweis">NC heißt: nur erlaubt, solange mit dem Spiel kein Geld verdient wird.</div>' : ''}
        ${String(w.lizenz).includes('SA') ? '<div class="wk-hinweis">SA heißt: Änderungen am Modell müssen unter derselben Lizenz weitergegeben werden.</div>' : ''}`;
    }
    el.info.innerHTML = `${mun}
      ${w.melee ? '' : `<div class="wk-block"><h4>Werte</h4>${zeichneWerte(w, wahl)}</div>`}
      <button class="wk-probe" data-k="probe">▶  PROBESCHUSS</button>
      <div class="wk-block"><h4>Aufsätze</h4>${auf}</div>
      ${quelle}`;
  }

  /* ---------------- Buehne ---------------------------------------------------------------- */
  function groesse() {
    if (!b) return;
    const r = el.buehne.getBoundingClientRect();
    const w = Math.max(10, r.width), h = Math.max(10, r.height);
    b.renderer.setSize(w, h, false);
    b.camera.aspect = w / h;
    b.camera.updateProjectionMatrix();
    if (ichKamera) { ichKamera.aspect = w / h; ichKamera.updateProjectionMatrix(); }
  }

  /* ---------------- Ich-Sicht (fertig animierte Waffen) ---------------------------------- */

  /** Zeigt die Buehne gerade eine Waffe aus Arsenal 2? */
  const ichSicht = () => istW2(findeWaffe(gewaehlt));

  function zeichneAblaeufe() {
    const w = findeWaffe(gewaehlt);
    if (!istW2(w) || !arsenal2) { el.abl.innerHTML = ''; return; }
    const da = new Set(arsenal2.ablaeufe(w.id));
    el.abl.innerHTML = ABLAUF.map(([id, name]) => {
      const geht = id === 'arme' ? true
        : id === 'ads' || id === 'reloadEmpty' ? da.has('reload') || da.has('reloadEmpty') : da.has(id);
      const an = (id === 'ads' && zielt) || (id === 'arme' && armeAn);
      return `<button data-a="${id}"${geht ? '' : ' disabled'} class="${an ? 'an' : ''}">${name}</button>`;
    }).join('');
  }

  /** Einen Ablauf vorfuehren: Ziehen, Schiessen, Nachladen, Anschauen, Zielen. */
  function vorfuehren(a) {
    if (!arsenal2) return;
    if (a === 'arme') { armeAn = !armeAn; setzeArme(); zeichneAblaeufe(); return; }
    if (a === 'ads') {
      zielt = !zielt;
      el.buehne.classList.toggle('ichsicht', zielt);   // beim Zielen Himmel und Boden statt Teller
      zeigeW2(false);
      zeichneAblaeufe();
      return;
    }
    if (a === 'fire') {
      const w = arsenal2.currentWeapon;
      const st = arsenal2.activeSlot?.state;
      if (st && st.mag <= 0) st.mag = w.magazineSize;
      arsenal2.setTrigger(true);
      schussBis = performance.now() + (w?.fireMode === 'auto' ? 320 : 60);
      return;
    }
    arsenal2.vorfuehren(a);
  }

  /** Arme der gewaehlten Waffe 2 ein- oder ausblenden (nur hier im Menue). */
  function setzeArme() {
    const s = slotVon(gewaehlt);
    const an = armeAn || zielt;   // beim Zielen gehoeren die Arme dazu: so sieht es im Spiel aus
    s?.entry?.root?.traverse((o) => { if (o.isMesh && o.userData.arm) o.visible = an; });
  }

  /**
   * Modell einer Waffe 2 aus dem Blickfeld auf den Drehteller holen.
   *
   * Sven, 15.12.2026: "die waffen aus kammer 2 sollen auch so wie die ersten beiden bilder sein in
   * der mitte frei bewegbar". Vorher stand das Modell so da, wie es aus der Datei kommt - jede
   * Waffe in ihrer eigenen Lage, manche quer oder auf die Kamera zeigend. Jetzt wird derselbe
   * Rahmen aufgespannt, in dem auch die Waffen aus Kammer 1 stehen (x nach rechts, y ueber der
   * Seele, -z nach vorn, Massstab Meter): mass.rahmen rechnet Rahmen -> Modell, die Umkehrung
   * stellt das Modell in den Rahmen. Danach liegt der Lauf waagerecht nach vorn, und der
   * Drehteller dreht die Waffe genau wie die anderen.
   */
  const _w2mat = new THREE.Matrix4();
  function leiheW2() {
    const s = slotVon(gewaehlt);
    if (!b || !s?.entry?.root) return;
    if (modellW2 === s.entry.root) return;
    gibW2Zurueck();
    halterW2 ??= new THREE.Group();
    _w2mat.copy(s.entry.mass.rahmen).invert();
    _w2mat.decompose(halterW2.position, halterW2.quaternion, halterW2.scale);
    halterW2.add(s.entry.root);
    b.drehteller.add(halterW2);
    modellW2 = s.entry.root;
    heimatW2 = s.entry.halter;
  }

  /** Modell wieder ins Blickfeld haengen (Zielen, Waffenwechsel, Menue zu). */
  function gibW2Zurueck() {
    if (modellW2 && heimatW2) heimatW2.add(modellW2);
    halterW2?.removeFromParent();
    modellW2 = null;
    heimatW2 = null;
  }

  /** Waffe 2 auf die Buehne stellen. */
  function zeigeW2(neu) {
    if (!b) return;
    if (modell) { b.drehteller.remove(modell); modell = null; }
    setzeArme();
    if (zielt) { gibW2Zurueck(); return; }
    leiheW2();
    messeW2(true);
    if (neu) grundansicht();
  }

  /**
   * Waffe 2 mittig ueber den Drehteller stellen und die Kamera passend setzen. Die Waffe bewegt
   * sich (Ruhe-Animation, Nachladen), darum wird das alle paar Bilder nachgezogen - sofort beim
   * Waehlen (hart = true), sonst weich.
   */
  const _w2box = new THREE.Box3(), _w2p = new THREE.Vector3(), _w2m = new THREE.Vector3();
  const _w2inv = new THREE.Matrix4(), _w2lok = new THREE.Matrix4();
  function messeW2(hart) {
    if (!modellW2 || !halterW2) return;
    halterW2.updateMatrixWorld(true);
    _w2box.makeEmpty();
    // Im Raum des Drehtellers messen, nicht in Weltkoordinaten: der Teller dreht sich, und eine
    // in der Welt gemessene Verschiebung haette die Waffe beim Drehen aus der Mitte geschoben.
    _w2inv.copy(b.drehteller.matrixWorld).invert();
    modellW2.traverse((o) => {
      if (!o.isMesh || !o.visible || o.userData.arm) return;
      const pos = o.geometry.attributes.position;
      const schritt = Math.max(1, Math.floor(pos.count / 300));
      _w2lok.multiplyMatrices(_w2inv, o.matrixWorld);
      for (let i = 0; i < pos.count; i += schritt) _w2box.expandByPoint(o.getVertexPosition(i, _w2p).applyMatrix4(_w2lok));
    });
    if (_w2box.isEmpty()) return;
    _w2box.getCenter(_w2m);
    const gr = _w2box.getSize(new THREE.Vector3());
    // mittig ueber dem Teller, Unterkante knapp darueber - wie bei den anderen Waffen
    const soll = new THREE.Vector3(halterW2.position.x - _w2m.x, halterW2.position.y + 0.05 - _w2box.min.y,
      halterW2.position.z - _w2m.z);
    if (hart) halterW2.position.copy(soll); else halterW2.position.lerp(soll, 0.25);
    const lang = Math.max(gr.z, gr.x, 0.15);
    b.teller.scale.setScalar(Math.max(0.3, lang * 0.6));
    const sc = b.key.shadow.camera;
    sc.left = sc.bottom = -lang * 0.8;
    sc.right = sc.top = lang * 0.8;
    sc.updateProjectionMatrix();
    blick.hoehe = gr.y / 2 + 0.05;
    const t = Math.tan(THREE.MathUtils.degToRad(b.camera.fov / 2));
    const abstand = Math.max(lang / (0.68 * 2 * t * Math.max(0.8, b.camera.aspect)), (gr.y + 0.1) / (0.6 * 2 * t));
    blick.abstand = hart ? abstand : blick.abstand + (abstand - blick.abstand) * 0.25;
  }

  function zeigeModell(w, neu) {
    const s = slotVon(w.id);
    if (!s?.entry?.group || !b) return false;
    gibW2Zurueck();
    if (modell) b.drehteller.remove(modell);
    const klon = s.entry.group.clone(true);
    // Mitgebrachte Hand (H-9): in der Waffenkammer nur die Waffe zeigen. Ein geklontes
    // SkinnedMesh haengt ausserdem noch an den Knochen des Originals und stuende woanders.
    const haut = [];
    klon.traverse((o) => { if (o.isSkinnedMesh) haut.push(o); });
    for (const o of haut) o.removeFromParent();
    klon.visible = true;
    klon.position.set(0, 0, 0);
    klon.quaternion.identity();
    klon.scale.set(1, 1, 1);
    klon.traverse((o) => {
      if (o.name === 'muendungsfeuer') o.visible = false;
      if (o.isMesh) o.castShadow = true;
    });
    klon.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(klon);
    const mitte = box.getCenter(new THREE.Vector3());
    const gr = box.getSize(new THREE.Vector3());
    // Modell so setzen, dass es mittig ueber dem Drehteller schwebt
    klon.position.set(-mitte.x, -box.min.y + 0.05, -mitte.z);
    b.drehteller.add(klon);
    modell = klon;
    const lang = Math.max(gr.z, gr.x, 0.15);
    b.teller.scale.setScalar(Math.max(0.3, lang * 0.6));
    // Schattenkamera eng um die Waffe: scharfer, weicher Kontaktschatten
    const sc = b.key.shadow.camera;
    sc.left = sc.bottom = -lang * 0.8;
    sc.right = sc.top = lang * 0.8;
    sc.updateProjectionMatrix();
    blick.hoehe = gr.y / 2 + 0.05;
    // Abstand: die Waffe fuellt gut zwei Trittel der Breite
    const t = Math.tan(THREE.MathUtils.degToRad(b.camera.fov / 2));
    blick.abstand = Math.max(lang / (0.68 * 2 * t * Math.max(0.8, b.camera.aspect)), (gr.y + 0.1) / (0.6 * 2 * t));
    if (neu) {
      grundansicht();
      blick.zielYaw = blick.basisYaw;
      blick.yaw = blick.basisYaw - 0.9;   // kommt mit einem Schwung herein
    }
    return true;
  }

  // Schraegansicht: Laauf nach links, leicht zum Betrachter gedreht. Von den gleichwertigen Winkeln
  // (alle 360 Grad) den naechsten nehmen, sonst dreht sich die Waffe erst ein paarmal herum.
  function grundansicht() {
    blick.basisYaw = 0.35 + Math.round((blick.yaw - 0.35) / (Math.PI * 2)) * Math.PI * 2;
    blick.pitch = 0.2;
    blick.zoom = 1;
    blick.ruhe = 0;
  }

  // Anfassen haelt das bendeln an der Stelle an, an der die Waffe gerade steht, ohne Ruck
  function anfassen() {
    blick.basisYaw = blick.zielYaw;
    blick.ruhe = 0;
  }

  function probeschuss() {
    const w = findeWaffe(gewaehlt);
    if (!w || w.melee) { audio?.play?.('knife', { volume: 0.5 }); return; }
    // Fertig animierte Waffe: sie schiesst selbst, mit ihrer eigenen Bewegung
    if (istW2(w)) { audio?.ensure?.(); vorfuehren('fire'); return; }
    const s = slotVon(w.id);
    audio?.ensure?.();
    audio?.shot?.(w.sound, s?.mods?.laut < 1 ? { laut: s.mods.laut } : undefined);
    if (!b || !modell) return;
    blick.kick = 1;
    anfassen();
    modell.updateMatrixWorld(true);
    const p = w.projectile || { type: 'kugel' };
    const von = s.entry.muzzle.clone().applyMatrix4(modell.matrixWorld);
    const richtung = new THREE.Vector3(0, 0, -1).transformDirection(modell.matrixWorld);
    const bis = von.clone().addScaledVector(richtung, 5);
    // Zeitlupe: im Spiel fliegen die Geschosse 55 bis 260 m/s, auf der Buehne waeren sie schon im
    // naechsten Bild aus dem Rahmen. So bleiben sie ein paar Zehntelsekunden zu sehen, und die
    // schnellen bleiben schneller als die langsamen. Der Laser (0 = sofort da) bleibt sofort.
    const grund = p.speed ?? ARTEN[p.type]?.speed ?? 0;
    b.geschosse.fire(p.type, von, bis, {
      farbe: p.color, speed: grund ? 2.5 + grund / 40 : undefined, groesse: p.size, schrot: p.pellets,
      streuung: p.spread, treffer: false,
    });
    if (p.type !== 'bolzen') {
      const energie = p.type !== 'kugel';
      b.blitz.material.color.set(energie ? (p.color || '#9fe8ff') : '#ffb35c');
      b.blitz.position.copy(von);
      b.blitz.scale.setScalar(0.09 * (s?.flash?.scale ?? 1) * (energie ? 1.4 : 1));
      b.blitz.material.opacity = 1;
      b.blitz.visible = true;
      blick.blitzT = 0.1;
    }
  }

  function bild(t) {
    raf = offen ? requestAnimationFrame(bild) : 0;
    if (!b) return;
    const dt = Math.min(0.05, letzte ? (t - letzte) / 1000 : 0.016);
    letzte = t;
    // Waffen 2 laufen weiter (Ruhe-Animation, Nachladen, Probeschuss): main.js laesst sie in Ruhe
    if (ichSicht() && arsenal2?.vmCtx) {
      if (schussBis && t > schussBis) { arsenal2.setTrigger(false); schussBis = 0; }
      arsenal2.update(dt, { aiming: zielt });
      // Zielen: Blick zurueck ans Auge, so sieht man das Visierbild wie im Spiel
      if (zielt) {
        const vc = arsenal2.vmCtx.viewCamera;
        if (ichKamera.fov !== vc.fov) { ichKamera.fov = vc.fov; ichKamera.updateProjectionMatrix(); }
        ichKamera.position.copy(vc.position);
        ichKamera.quaternion.copy(vc.quaternion);
        b.renderer.clear();
        b.renderer.render(arsenal2.vmCtx.viewScene, ichKamera);
        return;
      }
      if ((++w2Takt % 10) === 0) messeW2(false);
    }
    blick.ruhe += dt;
    // Ohne Anfassen pendelt die Waffe nach 2,5 s sanft um ihren Grundwinkel (+-18 Grad), statt sich
    // ganz herumzudrehen: sie bleibt lebendig, zeigt dem Spieler aber nie nur Muendung oder Kolben.
    // Das Pendeln setzt weich ein (Ausschlag waechst ueber 2,5 s), damit nichts springt.
    const pendel = ziehen ? 0 : Math.max(0, blick.ruhe - 2.5);
    blick.zielYaw = blick.basisYaw + Math.sin(pendel * 0.5) * 0.32 * Math.min(1, pendel / 2.5);
    blick.yaw += (blick.zielYaw - blick.yaw) * (1 - Math.exp(-dt * 7));
    blick.kick *= Math.exp(-dt * 14);
    b.drehteller.rotation.y = blick.yaw;
    // RÜckstoss beim Probeschuss: die Waffe ruckt nach hinten und die Muendung steigt
    const k = blick.kick;
    if (modell) modell.rotation.x = k * 0.07;
    b.drehteller.position.set(Math.sin(blick.yaw) * 0.035 * k, 0, Math.cos(blick.yaw) * 0.035 * k);
    const d = blick.abstand * blick.zoom;
    const h = blick.hoehe ?? 0.15;
    b.camera.position.set(-Math.cos(blick.pitch) * d, h + Math.sin(blick.pitch) * d, 0);
    b.camera.lookAt(0, h, 0);
    if (blick.blitzT > 0) {
      blick.blitzT -= dt;
      b.blitz.material.opacity = Math.max(0, blick.blitzT / 0.1);
      if (blick.blitzT <= 0) b.blitz.visible = false;
    }
    b.geschosse.update(dt);
    b.renderer.render(b.scene, b.camera);
  }

  /* ---------------- Waffe waehlen -------------------------------------------------------- */
  async function waehle(id) {
    const w = findeWaffe(id);
    if (!w) return;
    const ars = arsVon(w);
    gewaehlt = id;
    const nr = ++ladeNr;
    zeichneListe();
    el.rolle.textContent = [w.role || w.rolle, w.class === 'secondary' ? 'Zweitwaffe' : 'Primärwaffe'].filter(Boolean).join(' · ');
    el.name.textContent = w.name;
    // Buehne umschalten: Drehteller fuer die eigenen Waffen, Ich-Sicht fuer die animierten
    el.buehne.classList.remove('ichsicht');   // nur beim Zielen (Blick aufs Visier)
    el.tipp.textContent = istW2(w)
      ? 'Ziehen zum Drehen · Mausrad zum Zoomen · Leertaste: Schießen · R: Nachladen'
      : 'Ziehen zum Drehen · Mausrad zum Zoomen · Doppelklick setzt zurück';
    el.abl.innerHTML = '';
    zielt = false;
    zeichneInfo();
    zeichneAusruestung();
    el.laedt.classList.add('an');
    let s = slotVon(id);
    // Manifest-Waffen werden erst jetzt geladen; laedt sie schon (Mausrad), kurz warten
    for (let i = 0; !s && !w.unavailable && i < 100; i++) {
      s = await ars.loadWeapon(id) ?? slotVon(id);
      if (!s) await new Promise((r) => setTimeout(r, 100));
      if (nr !== ladeNr) return;
    }
    if (nr !== ladeNr) return;
    el.laedt.classList.remove('an');
    if (!s) {
      el.name.textContent = `${w.name} (Modell lädt nicht)`;
      if (modell && b) { b.drehteller.remove(modell); modell = null; }
      return;
    }
    if (istW2(w)) {
      arsenal2.equip(id, true);
      zeigeW2(true);
      zeichneAblaeufe();
    } else {
      zeigeModell(w, true);
    }
    zeichneInfo();   // Grundwerte stehen jetzt fest
  }

  async function steckeAuf(platz, aid) {
    const w = findeWaffe(gewaehlt);
    if (!w) return;
    const ars = arsVon(w);
    const wahl = ars.aufsaetzeVon(w.id);
    if (aid) wahl[platz] = aid; else delete wahl[platz];
    el.laedt.classList.add('an');
    const id = w.id;
    try {
      await ars.setAufsaetze(id, wahl);
    } catch (err) {
      console.warn('[waffenkammer] Aufsatz', aid, err);
    }
    if (gewaehlt !== id) return;
    el.laedt.classList.remove('an');
    if (istW2(w)) zeigeW2(false); else zeigeModell(w, false);
    zeichneInfo();
    zeichneAusruestung();
    audio?.play?.('mag_in', { volume: 0.55, pitch: 1.15 });
    beimAendern?.();
  }

  async function ruesteAus() {
    const w = findeWaffe(gewaehlt);
    if (!w) return;
    const ars = arsVon(w);
    const platz = w.class === 'secondary' ? 'secondary' : 'primary';
    const s = slotVon(w.id) ?? await ars.loadWeapon(w.id);
    if (!s) return;
    const warAktiv = ars.activeId === ars.loadout[platz];
    ars.loadout[platz] = w.id;
    const schluessel = istW2(w) ? 'fm.loadout2' : 'fm.loadout';
    try { localStorage.setItem(schluessel, JSON.stringify(ars.loadout)); } catch { /* privat */ }
    if (warAktiv || !ars.activeId) ars.equip(w.id, true);
    if (istW2(w)) vorher2 = w.id;
    beimAusruesten?.(w.id, istW2(w));
    audio?.play?.('bolt', { volume: 0.7 });
    zeichneListe();
    zeichneAusruestung();
    beimAendern?.();
  }

  /* ---------------- Bedienung ------------------------------------------------------------ */
  let ziehen = null;
  el.canvas.addEventListener('pointerdown', (e) => {
    ziehen = { x: e.clientX, y: e.clientY, id: e.pointerId };
    el.canvas.setPointerCapture(e.pointerId);
    el.canvas.classList.add('zieht');
    anfassen();
  });
  el.canvas.addEventListener('pointermove', (e) => {
    if (!ziehen || e.pointerId !== ziehen.id) return;
    const dx = e.clientX - ziehen.x, dy = e.clientY - ziehen.y;
    ziehen.x = e.clientX; ziehen.y = e.clientY;
    blick.basisYaw += dx * 0.011;
    blick.zielYaw = blick.basisYaw;
    blick.pitch = THREE.MathUtils.clamp(blick.pitch + dy * 0.006, -0.25, 0.85);
    blick.ruhe = 0;
  });
  const loslassen = (e) => {
    if (!ziehen || e.pointerId !== ziehen.id) return;
    ziehen = null;
    el.canvas.classList.remove('zieht');
    anfassen();
  };
  el.canvas.addEventListener('pointerup', loslassen);
  el.canvas.addEventListener('pointercancel', loslassen);
  el.canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    blick.zoom = THREE.MathUtils.clamp(blick.zoom * Math.exp(e.deltaY * 0.0012), 0.45, 1.9);
    anfassen();
  }, { passive: false });
  el.canvas.addEventListener('dblclick', () => { if (ichSicht()) zeigeW2(true); else grundansicht(); });

  el.filter.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]')?.dataset.f;
    if (!f) return;
    filter = f;
    zeichneFilter();
    zeichneListe();
  });
  el.liste.addEventListener('click', (e) => {
    // Kaestchen: Waffe anhaekeln, ohne sie auszuwaehlen
    const h = e.target.closest('[data-haken]');
    if (h) {
      e.stopPropagation();
      const id = h.dataset.haken;
      if (behalten.has(id)) behalten.delete(id); else behalten.add(id);
      merkeWahl(behalten);
      h.classList.toggle('an', behalten.has(id));
      h.setAttribute('aria-checked', String(behalten.has(id)));
      zeichneFilter();
      if (filter === 'gewaehlt') zeichneListe();
      return;
    }
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (id && id !== gewaehlt) waehle(id);
  });
  el.abl.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a) vorfuehren(a);
  });
  el.info.addEventListener('click', (e) => {
    if (e.target.closest('[data-k="probe"]')) { probeschuss(); return; }
    const c = e.target.closest('[data-platz]');
    if (c) steckeAuf(c.dataset.platz, c.dataset.auf || null);
  });
  el.zu.addEventListener('click', () => schliessen());
  el.ruesten.addEventListener('click', () => ruesteAus());
  el.spielen.addEventListener('click', () => { schliessen(); beimSpielen?.(); });

  function taste(e) {
    if (!offen) return;
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); schliessen(); return; }
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      e.preventDefault();
      const ids = [...el.liste.querySelectorAll('[data-id]')].map((x) => x.dataset.id);
      if (!ids.length) return;
      const i = ids.indexOf(gewaehlt);
      const n = ids[(i + (e.code === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length];
      waehle(n);
      el.liste.querySelector(`[data-id="${CSS.escape(n)}"]`)?.scrollIntoView({ block: 'nearest' });
    }
    if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); probeschuss(); }
    // Ich-Sicht: R laedt nach, wie in der alten Waffenkammer 2
    if (e.code === 'KeyR' && ichSicht() && arsenal2) {
      e.preventDefault();
      arsenal2.vorfuehren(arsenal2.activeSlot?.state.mag === 0 ? 'reloadEmpty' : 'reload');
    }
  }
  addEventListener('keydown', taste, true);
  const beob = new ResizeObserver(() => groesse());
  beob.observe(el.buehne);

  /* ---------------- Oeffnen und Schliessen ---------------------------------------------- */
  async function oeffnen() {
    if (!arsenal.ready) { try { await arsenal.init(); } catch { /* ohne Waffen bleibt die Liste leer */ } }
    if (arsenal2 && !arsenal2.ready) { try { await arsenal2.init(); } catch { /* dann fehlen die animierten */ } }
    if (!b && !ohne3d) {
      try {
        b = erstelleBuehne(el.canvas);
      } catch (err) {
        ohne3d = true;
        console.warn('[waffenkammer] 3D-Ansicht nicht verfuegbar:', err?.message ?? err);
        el.buehne.insertAdjacentHTML('beforeend', '<div class="wk-tipp" style="bottom:50%">3D-Ansicht auf diesem Gerät nicht verfügbar</div>');
      }
    }
    if (b && arsenal2 && !ichKamera) ichKamera = new THREE.PerspectiveCamera(60, 1.6, 0.01, 20);
    offen = true;
    if (document.pointerLockElement) document.exitPointerLock?.();
    modal.style.display = 'flex';
    groesse();
    zeichneFilter();
    const start = gewaehlt && findeWaffe(gewaehlt) ? gewaehlt : (arsenal.activeId || arsenal.loadout.primary);
    // Probeschuesse der animierten Waffen treffen nichts in der Welt
    if (arsenal2) { vorher2 = arsenal2.activeId; schussZiel = arsenal2.onShotFired; arsenal2.onShotFired = null; }
    if (!raf) { letzte = 0; raf = requestAnimationFrame(bild); }
    gewaehlt = null;
    await waehle(start);
    el.liste.querySelector('.wk-karte.an')?.scrollIntoView({ block: 'center' });
  }

  function schliessen() {
    offen = false;
    modal.style.display = 'none';
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (arsenal2) {
      arsenal2.setTrigger(false);
      zielt = false;
      schussBis = 0;
      arsenal2.onShotFired = schussZiel;
      gibW2Zurueck();
      // Arme wieder anziehen: im Spiel gehoeren sie dazu, aus sind sie nur hier im Menue
      for (const s2 of arsenal2.slots.values()) {
        s2?.entry?.root?.traverse((o) => { if (o.isMesh && o.userData.arm) o.visible = true; });
      }
      // ohne Ausruesten wieder die Waffe in die Hand, die vorher drin war
      if (vorher2 && arsenal2.activeId !== vorher2 && arsenal2.slots.has(vorher2)) arsenal2.equip(vorher2, true);
      arsenal2.refill();
    }
  }

  /** Gespeicherte Ausruestung beim Start wiederherstellen (Waffen laden, Primaerwaffe in die Hand). */
  async function wiederherstellen() {
    let lo = null;
    try { lo = JSON.parse(localStorage.getItem('fm.loadout') || 'null'); } catch { /* kaputt */ }
    if (!lo || typeof lo !== 'object') return;
    for (const platz of ['primary', 'secondary']) {
      const w = lo[platz] && arsenal.findWeapon(lo[platz]);
      if (!w || (w.class === 'secondary') !== (platz === 'secondary')) continue;
      const s = slotVon(w.id) ?? await arsenal.loadWeapon(w.id);
      if (s) arsenal.loadout[platz] = w.id;
    }
    if (arsenal.activeId !== arsenal.loadout.primary && slotVon(arsenal.loadout.primary)) arsenal.equip(arsenal.loadout.primary, true);
    // Aufsaetze der Grundwaffen (schon geladen) anstecken; Manifest-Waffen bekommen sie beim Laden
    for (const id of Object.keys(arsenal.aufsatzWahl || {})) {
      const s = slotVon(id);
      if (s && !s.wahl) arsenal.setAufsaetze(id, arsenal.aufsatzWahl[id]).catch(() => {});
    }
    beimAendern?.();
  }

  return { oeffnen, schliessen, wiederherstellen, get offen() { return offen; } };
}
