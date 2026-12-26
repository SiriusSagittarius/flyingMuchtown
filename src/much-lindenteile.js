/** Gemeinsame Teile für die Häuser an Lindenstraße, Kirchstraße und Kompsgasse, nach Svens 14 Street-View-Bildern vom 26.12.2026: Fensterbilder, Wände austauschen, Fachwerkgitter. */
import { farbe, wand, finde, xz, linieWeg } from './much-strasse.js?v=3';
export { farbe, wand, finde, xz };

/** Hauswand nach außen: amtliche Wand weg, ihre Oberkante (Traufe oder Giebel) bleibt als Umriss für die neue Wand */
export function seite(b, a, e, umriss) {
  const W = wand(a, e);
  if (!umriss) {
    const P = []; for (const p of b.w) { const q = []; for (let i = 0; i < p.length; i += 3) { const [s, o] = W.lage(p[i], p[i + 2]); if (Math.abs(o) > 0.12 || s < -0.12 || s > W.l + 0.12) { q.length = 0; break; } q.push([Math.min(W.l, Math.max(0, s)), p[i + 1]]); } P.push(...q); }
    P.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const H = [];   // obere Hülle
    for (const p of P) { while (H.length && Math.abs(H[H.length - 1][0] - p[0]) < 0.02) { if (H[H.length - 1][1] > p[1]) break; H.pop(); } if (H.length && Math.abs(H[H.length - 1][0] - p[0]) < 0.02) continue;
      while (H.length > 1) { const [q, r] = [H[H.length - 2], H[H.length - 1]]; if ((r[0] - q[0]) * (p[1] - q[1]) - (r[1] - q[1]) * (p[0] - q[0]) >= -0.01) H.pop(); else break; } H.push(p); }
    umriss = H;
  }
  linieWeg(b, a, e); W.oben = umriss.length ? umriss : [[0, -3], [W.l, -3]]; return W;
}
/** Oberkante bei s */
export const kante = (W, s) => { const H = W.oben; for (let i = 1; i < H.length; i++) if (s <= H[i][0] + 1e-6) { const [a, b] = [H[i - 1], H[i]]; return a[1] + (b[1] - a[1]) * Math.max(0, s - a[0]) / (b[0] - a[0] || 1); } return H[H.length - 1][1]; };
/** Wandstück s0…s1 von y0 bis zur Dachkante */
export const bisDach = (W, s0, s1, y0) => [[s0, y0], [s1, y0], [s1, kante(W, s1)], ...W.oben.filter(([s]) => s > s0 + 0.02 && s < s1 - 0.02).reverse(), [s0, kante(W, s0)]];
/** Fachwerkgitter: Pfosten s, Riegel y, Streben [s, y, s, y]; Fenster [s0, s1, y0, y1] bleiben frei */
export function gitter(B, W, { s0 = 0, s1 = W.l, y0, y1, pfosten, riegel, streben = [], frei = [], col, b = 0.16, o = 0.03 }) {
  const oben = (s) => Math.min(y1 ?? 99, kante(W, Math.max(0, Math.min(W.l, s))) - 0.02), T = [];
  for (const s of pfosten) { let y = y0; const a = Math.max(s0, s - b / 2), e = Math.min(s1, s + b / 2); for (const [, , u, h] of frei.filter((f) => f[0] < e && f[1] > a).sort((p, q) => p[2] - q[2])) { if (u > y) T.push([a, e, y, Math.min(u, oben(s))]); y = Math.max(y, h); } if (oben(s) > y + 0.05) T.push([a, e, y, Math.min(oben(a), oben(e))]); }
  for (const y of riegel) { let s = s0; while (s < s1 && oben(s) < y) s += 0.05; let z = s1; while (z > s && oben(z) < y) z -= 0.05; for (const [a, e] of [...frei.filter((f) => f[2] < y + b / 2 && f[3] > y - b / 2).sort((p, q) => p[0] - q[0]), [z, z]]) { if (Math.min(a, z) - s > 0.04) T.push([s, Math.min(a, z), y - b / 2, y + b / 2]); s = Math.max(s, e); } }
  for (const [a, u, c, h] of streben) T.push({ von: [a, u], bis: [c, h], b: b * 0.9 });
  B.fachwerk(W, T, col, o);
}
/** Dachkante mit Brett */
export const ortbrett = (B, W, col, b = 0.2, o = 0.12) => B.fachwerk(W, W.oben.slice(1).map((p, i) => ({ von: [W.oben[i][0], W.oben[i][1] - b / 2], bis: [p[0], p[1] - b / 2], b })), col, o);
/** Treppe entlang einer Wand: n Stufen von s0 nach s1, bei s0 unten */
export function treppe(B, W, s0, s1, y0, y1, o0, o1, unten, col) { const n = Math.max(1, Math.round((y1 - y0) / 0.17)), d = (s1 - s0) / n; for (let i = 0; i < n; i++) { const a = s0 + i * d, e = i === n - 1 ? s1 : a + d, [l, r] = a < e ? [a, e] : [e, a]; B.stufe([[l, o0], [r, o0], [r, o1], [l, o1]].map(([s, o]) => xz(W, s, o)), y0 + (i + 1) * (y1 - y0) / n, unten, col, { stoff: 'beton' }); } }
export const tonne = (B, x, z, h, col, deckel) => { const { K } = B; K.box(x, h, z, 0.55, 0.95, 0.6, 1, 0, farbe(col)); K.box(x, h + 0.95, z, 0.6, 0.08, 0.66, 1, 0, farbe(deckel)); };

/** Schrift: y = Grundlinie, hoch = Schriftgröße, höchstens breit (p.T streckt sonst auf die volle Breite) */
export const schrift = (p, text, x, y, hoch, breit, f, art) => { const v = hoch * 0.74; let w = 0; for (const c of text) w += /[A-ZÄÖÜ]/.test(c) ? (c === 'I' ? 0.3 : 0.72) : /[iljtfr.\/ ]/.test(c) ? 0.3 : 0.56; w *= hoch; p.T(text, x, y - v / 2, v * Math.min(1, breit / w * 1.25), Math.min(breit, w), f, ...(art ? [art] : [])); };
const WS = '#f1f0ec', G = ['#5d676c', '#2b3135'];
export const lindenbilder = {
  name: 'Fensterbilder Lindenstraße', linden: true, umbauen: () => ({}), bauen() {},
  felder: { lf1: [0.9, 1.35, 90], lf2: [1.05, 1.4, 90], lfs: [1.05, 1.4, 90], lfk: [0.7, 0.7, 80], lfb: [1.05, 1.4, 60], lfg: [1.3, 1.4, 70], lro: [1.4, 1.4, 60], lgi: [0.7, 0.7, 80], ldg: [0.9, 2.0, 70], ltg: [1.9, 1.9, 60], lbr: [1.2, 1.9, 60], lgr: [1.0, 2.1, 70], lwt: [1.1, 2.15, 70], ltt: [0.95, 2.1, 70], lrt: [2.2, 2.6, 60], ldu: [1.4, 1.3, 30], lho: [2.2, 2.0, 60], lme: [2.6, 2.0, 60], lbo: [0.9, 1.3, 60], lbk: [0.9, 1.3, 60], lhy: [0.5, 0.36, 160], lee: [1.3, 0.75, 110], lko: [0.9, 0.2, 200], lsk: [0.45, 0.45, 120] },
  malen(feld) {
    const N = (n, o) => feld(n, (p, b, h) => p.fenster(0, 0, b, h, { d: 0.085, f: WS, glas: G, ...o }));
    N('lf1', {}); N('lf2', { fl: 2, stoff: 'halb' }); N('lfs', { fl: 2, spr: [0, 2], glas: ['#69757b', '#343b3f'] }); N('lfk', { fl: 1, spr: [2, 2] }); N('lfg', { d: 0.06 }); N('lfb', { fl: 2, f: '#5a4b3f', d: 0.07 }); N('lbk', { f: '#3a3632', fl: 2, d: 0.06, glas: ['#3c4245', '#202427'] });
    const latten = (p, x, y, b, h, a, c, d, quer) => { p.R(x, y, b, h, a); if (quer) for (let k = y; k < y + h; k += d) p.R(x, k, b, 0.014, c); else for (let k = x; k < x + b; k += d) p.R(k, y, 0.014, h, c); };
    feld('lro', (p, b, h) => { p.R(0, 0, b, h, WS); latten(p, 0.06, 0.05, b - 0.12, h - 0.08, '#e3e2dd', '#b9b8b2', 0.05, true); });
    feld('lgi', (p, b, h) => { p.R(0, 0, b, h, '#22262a'); for (let x = 0.08; x < b; x += 0.12) p.R(x, 0, 0.02, h, '#0f1113'); p.R(0, h / 2, b, 0.02, '#0f1113'); });
    feld('ldg', (p, b, h) => { p.R(0, 0, b, h, '#1f3f35'); latten(p, 0.07, 0.07, b - 0.14, h, '#2e5c4c', '#1f4337', 0.12); p.R(b - 0.2, h * 0.5, 0.04, 0.16, '#c9c5b5'); });
    feld('ltg', (p, b, h) => { p.R(0, 0, b, h, '#1c4038'); latten(p, 0.05, 0.05, b - 0.1, h, '#28604f', '#184437', 0.16); p.R(b / 2 - 0.012, 0, 0.024, h, '#10302a'); });
    feld('lbr', (p, b, h) => { p.R(0, 0, b, h, '#43291c'); latten(p, 0.05, 0.05, b - 0.1, h, '#6b4029', '#4a2b1b', 0.13); p.R(b / 2 - 0.01, 0, 0.02, h, '#331d12'); });
    feld('lgr', (p, b, h) => { p.R(0, 0, b, h, WS); p.R(0.1, 0.1, b - 0.2, h, '#3b4046'); p.glas(0.3, 0.2, 0.22, h * 0.78, '#7d8990', '#474f55'); for (const y of [0.5, 0.9, 1.3]) p.R(0.12, y, b - 0.24, 0.02, '#b9bdbf'); p.R(b - 0.22, 0.95, 0.03, 0.35, '#c8cacb'); });
    feld('lwt', (p, b, h) => { p.R(0, 0, b, h, '#dddcd6'); p.R(0.1, 0.12, b - 0.2, h, '#f4f3ef'); p.glas(0.22, 0.24, b - 0.44, 1.0, '#59636a', '#30373b'); for (const x of [0.43, 0.63]) p.R(x, 0.24, 0.025, 1, WS); for (const y of [0.48, 0.73, 0.98]) p.R(0.22, y, b - 0.44, 0.025, WS); p.R(0.22, 1.4, b - 0.44, 0.55, '#e4e3dd'); p.R(0.13, 1.1, 0.03, 0.15, '#8b8d8c'); });
    feld('ltt', (p, b, h) => { p.R(0, 0, b, h, WS); p.R(0.1, 0.1, b - 0.2, h, '#1f5a5c'); p.glas(0.2, 0.2, b - 0.4, 0.55, '#4c585c', '#2a3236'); p.R(b / 2 - 0.012, 0.2, 0.024, 0.55, '#1f5a5c'); for (let y = 0.85; y < h; y += 0.12) { p.L([[0.14, y + 0.12], [b / 2, y], [b - 0.14, y + 0.12]], 0.012, '#134143'); } p.R(0.14, 1.05, 0.03, 0.16, '#d2cfba'); });
    feld('lrt', (p, b, h) => { p.R(0, 0, b, h, '#5e1a1a'); latten(p, 0.05, 0.05, b / 2 - 0.07, h, '#a02a2a', '#771d1d', 0.11); latten(p, b / 2 + 0.02, 0.05, b / 2 - 0.07, h, '#a02a2a', '#771d1d', 0.11); p.R(b / 2 - 0.12, h * 0.5, 0.05, 0.2, '#222'); });
    feld('ldu', (p, b, h) => { p.G(0, 0, b, h, '#1d1c1b', '#3a3733'); });
    feld('lho', (p, b, h) => { p.R(0, 0, b, h, '#2c211a'); latten(p, 0.05, 0.05, b - 0.1, h, '#4a392d', '#33261d', 0.14); p.R(b / 2 - 0.012, 0, 0.024, h, '#1f1712'); });
    feld('lme', (p, b, h) => { p.R(0, 0, b, h, '#5b2c20'); latten(p, 0.05, 0.05, b - 0.1, h, '#83412f', '#66301f', 0.1); p.R(b / 2 - 0.06, h * 0.55, 0.12, 0.05, '#222'); });
    feld('lbo', (p, b, h) => { p.R(0, 0, b, h, '#6d4a38'); latten(p, 0.05, 0.05, b - 0.1, h - 0.1, '#b9aa98', '#94846f', 0.2); });
    feld('lhy', (p, b, h) => { p.R(0, 0, b, h, '#c22a26'); p.R(0.035, 0.035, b - 0.07, h - 0.07, '#f4f2ee'); schrift(p, 'H 100', b / 2, h * 0.42, 0.11, b * 0.85, '#222'); });
    feld('lee', (p, b, h) => { p.R(0, 0, b, h, '#dfe9ec'); p.R(0, 0, b, 0.05, '#4d8fa5'); schrift(p, 'Ital.', b / 2, h * 0.4, 0.2, b * 0.85, '#2f6f86'); schrift(p, 'Eiscafé', b / 2, h * 0.75, 0.26, b * 0.85, '#2f6f86'); });
    feld('lko', (p, b, h) => { p.R(0, 0, b, h, '#f0eeea'); p.R(0.012, 0.012, b - 0.024, h - 0.024, '#7a2430'); schrift(p, 'Kompsgasse', b / 2, h * 0.68, 0.11, b * 0.85, '#fff'); });
    feld('lsk', (p, b, h) => { p.R(0, 0, b, h, '#f4f4f2'); p.R(0.02, 0.02, b - 0.04, h - 0.04, '#1f5aa8'); p.R(b / 2 - 0.035, 0.15, 0.07, 0.24, '#fff'); p.R(b / 2 - 0.12, 0.08, 0.24, 0.08, '#c93a34'); });
  },
};
