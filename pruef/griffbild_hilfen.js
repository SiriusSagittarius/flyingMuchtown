// Hilfen fuer pruef/griffbild.html (Vergleich mit Svens Vorlage), nur zum Pruefen.
// Laden in der Seite: await import('./pruef/griffbild_hilfen.js?n=' + Date.now())
// Vorlage pruef/vorlage_pistole.png ist ein Ausschnitt (1005x606) mit dem Fadenkreuz bei (420,209).
// Dazu passt ein Bild 1920x1080 mit ausschnitt=0.28125,0.30648,0.80469,0.86759.
const A = window.__arsenal;
const e = () => A.activeSlot.entry;
export const lade = (src) => new Promise((r, f) => { const i = new Image(); i.onload = () => r(i); i.onerror = f; i.src = src; });
const n0 = e().model.nodes.gripR;
export const GRIP0 = JSON.parse(JSON.stringify({ pos: n0.pos, finger: n0.finger, back: n0.back }));
export const rod = (v, k, phi) => {
  const c = Math.cos(phi), s = Math.sin(phi), kv = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  const kx = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
  return [0, 1, 2].map((i) => v[i] * c + kx[i] * s + k[i] * kv * (1 - c));
};
// Schusshand um die Griffachse der Vintage 9 drehen (Grad, + = Handruecken nach hinten)
export function griffAchse(deg, achse = [0, -0.951, 0.309], pivot = [0, -0.04, -0.022]) {
  const g = e().model.nodes.gripR, phi = deg * Math.PI / 180;
  const r = GRIP0.pos.map((v, i) => v - pivot[i]);
  g.pos = rod(r, achse, phi).map((v, i) => +(v + pivot[i]).toFixed(4));
  g.finger = rod(GRIP0.finger, achse, phi).map((v) => +v.toFixed(3));
  g.back = rod(GRIP0.back, achse, phi).map((v) => +v.toFixed(3));
  return g;
}
// liste: [[hipPos, hipRot, griffGrad, name, updateOpts], ...]
export async function vergleich(liste, opt = {}) {
  const ref = await lade('pruef/vorlage_' + (opt.vorlage || 'pistole') + '.png');
  const TW = opt.tw || 400, TH = Math.round(TW * ref.height / ref.width);
  const tiles = opt.ohneVorlage ? [] : [[ref, 'VORLAGE']];
  for (const [hp, hr, phi, name, o] of liste) {
    if (hp) e().def.hipPos = hp;
    if (hr) e().def.hipRot = hr;
    if (phi != null) griffAchse(phi);
    for (let i = 0; i < (opt.schritte || 90); i++) A.update(1 / 60, o || {});
    tiles.push([await lade(window.__bild(false)), name]);
  }
  const cols = opt.cols || 2, rows = Math.ceil(tiles.length / cols);
  const c = document.createElement('canvas'); c.width = cols * TW; c.height = rows * TH;
  const g = c.getContext('2d');
  tiles.forEach(([img, name], k) => {
    const x = (k % cols) * TW, y = Math.floor(k / cols) * TH; g.drawImage(img, x, y, TW, TH);
    if (opt.kreuz !== false) {
      g.strokeStyle = '#f0f'; const cx = x + 420 / 1005 * TW, cy = y + 209 / 606 * TH;
      g.beginPath(); g.moveTo(cx - 6, cy); g.lineTo(cx + 6, cy); g.moveTo(cx, cy - 6); g.lineTo(cx, cy + 6); g.stroke();
    }
    g.fillStyle = '#ff0'; g.font = '13px sans-serif'; g.fillText(name, x + 4, y + 14);
  });
  let box = document.getElementById('vergleich');
  if (!box) { box = document.createElement('div'); box.id = 'vergleich'; document.body.prepend(box); }
  box.innerHTML = ''; c.style.display = 'block'; box.appendChild(c); window.scrollTo(0, 0);
  return c;
}
// Farbe (sRGB 0-255) im zuletzt gerenderten Bild an Anteilen (x,y) des Ausschnitts
export async function farbe(punkte) {
  const img = await lade(window.__bild(false));
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  return punkte.map(([x, y]) => { const d = g.getImageData(Math.round(x * img.width) - 3, Math.round(y * img.height) - 3, 7, 7).data;
    let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
    const k = d.length / 4; return [Math.round(r / k), Math.round(gg / k), Math.round(b / k)]; });
}
