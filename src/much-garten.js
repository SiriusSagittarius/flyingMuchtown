/**
 * Kleine Teile für Vorgärten und Gehwege vor den Häusern, die nach Svens Fotos gebaut sind: Kantensteine, Rasen, Blumen, Kübel, Bogenlaterne,
 * Gitterzaun auf dem Kantenstein, Verkehrszeichen, schlanke Straßenlinden. Benutzt von much-haupt74.js und den Häusern daneben.
 */
import { farbe, dunkler, xz } from './much-strasse.js?v=1';

export const garten = (B) => {
  const { K, r, Hb } = B, G = {};
  /** Kantensteine entlang der Punkte [[x, z], …]: h über dem Boden, d breit, l lang */
  G.bord = (p, { h = 0.09, d = 0.12, l = 0.95, c = ['#8d8a82', '#9a978e'], y = null } = {}) => { for (let i = 0; i + 1 < p.length; i++) { const X = B.wand(p[i], p[i + 1]), n = Math.max(1, Math.round(X.l / l)); for (let k = 0; k < n; k++) { const m = xz(X, (k + 0.5) * X.l / n, 0), g = y ? y(...m) : Hb(...m); K.box(m[0], g - 0.2, m[1], X.l / n - 0.012, 0.2 + h, d, X.t[0], X.t[2], farbe(c[k % c.length])); } } };
  G.rasen = (rand, hex = '#7fae45', lift = 0.035) => B.boden('asphalt', rand, { lift, col: farbe(hex) });
  G.erde = (rand, hex = '#6d5140', lift = 0.04) => B.boden('asphalt', rand, { lift, col: farbe(hex) });
  G.kies = (rand, hex = '#e6e4de', lift = 0.045) => B.boden('asphalt', rand, { lift, col: farbe(hex).multiplyScalar(1.12) });
  /** Staude: Blätter und darüber Blüten; y = Fuß */
  G.staude = (x, z, rad, h, laub, bluete, { y = Hb(x, z), g = 0.14, dichte = 34, viel = 12 } = {}) => { B.strauch(x, y + h * 0.5, z, rad, h * 0.55, rad, laub, { g, dichte, unten: -0.95, ballen: 5 }); if (bluete) B.strauch(x, y + h * 0.62, z, rad * 1.04, h * 0.5, rad * 1.04, bluete, { g: 0.09, dichte: viel, kern: false, unten: -0.35 }); };
  /** Hortensie im halben Fass */
  G.fass = (x, z, bluete, { rad = 0.46, h = 0.42, y = Hb(x, z), hoch = 0.62 } = {}) => { const C = farbe('#6b4a38'); K.stange([x, y - 0.05, z], [x, y + h, z], rad * 0.86, C, { n: 14, r1: rad }); K.stange([x, y + h - 0.1, z], [x, y + h - 0.05, z], rad * 1.02, farbe('#4a4440'), { n: 14 }); K._ring([[x - rad, z - rad], [x + rad, z - rad], [x + rad, z + rad], [x - rad, z + rad]], y - 0.2, y + h + 0.3, 0.8); G.staude(x, z, rad * 1.25, hoch, '#6f9a3f', bluete, { y: y + h - 0.08, viel: 26 }); };
  /** eckiger hoher Kübel */
  G.kuebel = (x, z, b, h, hex, laub, bluete, { y = Hb(x, z), tx = 1, tz = 0 } = {}) => { K.box(x, y, z, b, h, b, tx, tz, farbe(hex)); K.box(x, y + h - 0.02, z, b * 0.84, 0.03, b * 0.84, tx, tz, farbe('#3d3128')); K._ring([[x - b / 2, z - b / 2], [x + b / 2, z - b / 2], [x + b / 2, z + b / 2], [x - b / 2, z + b / 2]], y - 0.2, y + h, 0.8); if (laub) G.staude(x, z, b * 0.62, 0.42, laub, bluete, { y: y + h - 0.04, g: 0.11, dichte: 40, viel: 24 }); };
  /** Bogenlaterne: Mast, Bogen nach (dx, dz), flache Glocke */
  G.laterne = (x, z, dx, dz, { h = 4.35, weit = 0.95, hex = '#5d6467', g = Hb(x, z) } = {}) => {
    const C = farbe(hex), P = (s, y) => [x + dx * s, g + y, z + dz * s], bogen = Array.from({ length: 9 }, (_, i) => { const w = Math.PI * i / 8; return P(weit / 2 * (1 - Math.cos(w)), h + 0.62 * Math.sin(w)); });
    K.stange(P(0, -0.3), P(0, 1.0), 0.085, C, { n: 10 }); K.stange(P(0, 1.0), P(0, 1.05), 0.085, C, { n: 10, r1: 0.055 }); K.stange(P(0, 1.05), P(0, h), 0.055, C, { n: 9 }); K.zug(bogen, 0.034, C, { n: 7 });
    K.stange(P(weit, h - 0.16), P(weit, h + 0.02), 0.07, C, { n: 10 }); K.stange(P(weit, h - 0.34), P(weit, h - 0.16), 0.36, C, { n: 16, r1: 0.1 }); K.stange(P(weit, h - 0.39), P(weit, h - 0.34), 0.38, dunkler(C, 0.85), { n: 16 }); K.stange(P(weit, h - 0.5), P(weit, h - 0.39), 0.12, farbe('#f4f1e2').multiplyScalar(1.3), { n: 12, r1: 0.24 });
    K.hindKreis(x, z, 0.11, g - 0.3, g + h, 0.4);
  };
  /** Doppelstabzaun entlang der Punkte, Pfosten an jedem Ende und alle `abstand` Meter */
  G.gitter = (p, h, hex, { abstand = 2.5, y = (x, z) => Hb(x, z) + 0.06, pfosten = 0.07 } = {}) => { for (let i = 0; i + 1 < p.length; i++) B.zaun(p[i], p[i + 1], y, h, farbe(hex), { abstand, pfosten, ueber: 0.04, deckung: 0.2 }); };
  /** Schild am Rohrpfosten: Mitte, Blickrichtung (dx, dz), tafeln = [[Bild, breit, hoch, y der Mitte], …], rund = Scheibe */
  G.zeichen = (x, z, dx, dz, tafeln, { h = 3, hex = '#a8aeb0', g = Hb(x, z) } = {}) => {
    const l = Math.hypot(dx, dz), n = [dx / l, dz / l], t = [-n[1], n[0]]; K.stange([x, g - 0.3, z], [x, g + h, z], 0.032, farbe(hex), { n: 8 }); K.stange([x, g + h, z], [x, g + h + 0.03, z], 0.036, dunkler(farbe(hex), 0.6), { n: 8 }); K.hindKreis(x, z, 0.06, g - 0.3, g + h, 0.3);
    for (const [bild, b, hh, y, hinten = '#9aa1a4'] of tafeln) { const X = B.wand([x + t[0] * -b / 2 + n[0] * 0.05, z + t[1] * -b / 2 + n[1] * 0.05], [x + t[0] * b / 2 + n[0] * 0.05, z + t[1] * b / 2 + n[1] * 0.05]), aus = (X.n[0] * n[0] + X.n[2] * n[1]) > 0 ? X : B.wand(X.b, X.a), ein = B.wand(aus.b, aus.a); B.tafel(aus, bild, 0, b, g + y - hh / 2, g + y + hh / 2, 0.006); if (hinten) B.tafel(ein, bild + '_r', 0, b, g + y - hh / 2, g + y + hh / 2, 0.006, farbe(hinten)); }
  };
  /** schlanke Straßenlinde wie auf den Fotos (die Laubbäume aus tree-pack.js haben unten 2 m dicke Stämme): gerader Stamm, Äste, Krone aus Blattkarten */
  G.linde = (x, z, { h = 9.5, stamm = 0.17, frei = 2.9, rad = 2.6, hex = '#6f7f45', rinde = '#6f6458', y = Hb(x, z) } = {}) => {
    const C = farbe(rinde), H = h - frei, w0 = r() * 6.28, sx = (r() - 0.5) * 0.3, sz = (r() - 0.5) * 0.3, M = (f) => [x + sx * f, y + frei + H * f, z + sz * f];
    K.stange([x, y - 0.3, z], [x, y + 0.35, z], stamm * 1.5, C, { n: 10, r1: stamm * 1.08, enden: false }); K.stange([x, y + 0.35, z], M(0), stamm * 1.08, C, { n: 10, r1: stamm * 0.88, enden: false }); K.stange(M(0), M(0.85), stamm * 0.88, C, { n: 7, r1: 0.03, enden: false });
    for (let i = 0; i < 9; i++) { const w = w0 + i * 2.4, f = i * 0.075 - 0.05, l = rad * (0.86 - f * 0.55), a = M(f), b = [a[0] + Math.cos(w) * l * 0.5, a[1] + l * 0.42, a[2] + Math.sin(w) * l * 0.5]; K.stange(a, b, stamm * 0.36, C, { n: 5, r1: stamm * 0.24, enden: false }); K.stange(b, [a[0] + Math.cos(w) * l, a[1] + l * 0.68, a[2] + Math.sin(w) * l], stamm * 0.24, C, { n: 5, r1: 0.015, enden: false }); }
    const ballen = (f, d, w, q, hoch, ton) => { const m = M(f); B.strauch(m[0] + Math.cos(w) * d * rad, m[1], m[2] + Math.sin(w) * d * rad, q * rad, hoch * H, q * rad, dunkler(farbe(hex), ton).getHexString().replace(/^/, '#'), { g: 0.46, dichte: 4.6, unten: -1, kern: false }); };
    for (let i = 0; i < 6; i++) ballen(0.21 + r() * 0.1, 0.6 + r() * 0.08, w0 + i * 1.047, 0.3 + r() * 0.1, 0.12 + r() * 0.04, 0.95 + r() * 0.15); for (let i = 0; i < 6; i++) ballen(0.42 + r() * 0.12, 0.5, w0 + 0.5 + i * 1.047, 0.34 + r() * 0.08, 0.14 + r() * 0.04, 1 + r() * 0.16); for (let i = 0; i < 4; i++) ballen(0.68 + r() * 0.1, 0.32, w0 + i * 1.57, 0.33, 0.15, 1.04 + r() * 0.16); ballen(0.91, 0, 0, 0.25, 0.12, 1.12); ballen(0.5, 0, 0, 0.34, 0.26, 0.8);
    K.hindKreis(x, z, stamm + 0.06, y - 0.3, y + h * 0.6, 0.6);
  };
  return G;
};
