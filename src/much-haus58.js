/**
 * Hauptstraße 58, das weiße Backsteinhaus neben Delta Optik, nach Svens Street-View-Bildern vom 24.12.2026: Straßenseite mit Risalit, Balkon,
 * Markisen und Giebelchen, dazu der Ostgiebel mit der Bogennische. Maße aus zwei Fotos gerechnet. Rückseite, Westgiebel und Dach bleiben aus
 * dem amtlichen Modell. Die Straße liegt im Norden, links = Osten.
 */
import { farbe, dunkler, wandWeg, eck } from './much-hausbau.js?v=5';

const ID = 'DENW46AL1000UqHI';
// Umriss der Straßenseite und des Ostgiebels im amtlichen Modell: diese Wände werden hier gezeichnet
const WEG = [[-21.58, -48.59], [-20.93, -48.55], [-20.94, -48.49], [-16.56, -48.28], [-16.55, -48.48], [-13.42, -48.32], [-13.43, -48.12], [-8.95, -47.9], [-8.95, -47.96], [-8.42, -47.93], [-8.45, -47.3], [-8.51, -47.3], [-8.76, -42.53], [-9, -37.78], [-8.94, -37.77], [-8.97, -37.13]];
const A = [-8.42, -47.93], E = [-21.58, -48.59], SOCKEL = 8.65, R0 = 5.01, R1 = 8.14, RV = 0.2, RM = 6.575;
const ACHSEN = [1.83, 3.585, 9.635, 11.39];
const nah = (x, z) => { const l = Math.hypot(E[0] - A[0], E[1] - A[1]), tx = (E[0] - A[0]) / l, tz = (E[1] - A[1]) / l; return [(x - A[0]) * tx + (z - A[1]) * tz, -(x - A[0]) * tz * 1 + (z - A[1]) * tx]; };
const STUFEN = [[8.70, 6.0, 7.4, 0.42], [8.50, 5.75, 7.7, 1.15], [8.27, 5.3, 8.05, 1.8]];      // Höhe, von, bis, Tiefe vor der Wand
let bereit = false;

const felder = {
  h58_oa: [0.94, 1.74, 110], h58_ob: [0.94, 1.74, 110], h58_ua: [0.94, 2.1, 110], h58_ub: [0.94, 2.1, 110], h58_bt: [0.9, 2.6, 100], h58_tuer: [1.26, 2.96, 120], h58_qo: [3.13, 4.12, 95], h58_qu: [3.13, 3.85, 95],
  h58_med: [1.1, 0.5, 100], h58_rau: [1.1, 0.6, 100], h58_mark: [1.42, 0.16, 130], h58_git: [2.96, 1.0, 150], h58_seite: [0.86, 1.0, 150], h58_schild: [0.95, 0.34, 130], h58_giebel: [0.55, 1.3, 90], h58_kell: [0.86, 0.4, 90], h58_weg: [0.6, 0.6, 130], h58_held: [0.5, 0.13, 150],
};
const malen = (feld) => {
  const W = '#eceae5', GR = '#8f9195';
  const scheiben = (p, b, h, o0, o1, u0, dunkel, innen) => { p.R(0, 0, b, h, W); p.glas(0.08, o0, b - 0.16, o1 - o0, ...dunkel); p.glas(0.08, u0, b - 0.16, h - 0.09 - u0, ...dunkel); innen?.(0.08, u0, b - 0.16, h - 0.09 - u0); p.R(0, o1 + 0.09, b, 0.012, 'rgba(70,66,58,0.35)'); p.R(0.035, 0, 0.008, h, 'rgba(70,66,58,0.25)'); p.R(b - 0.043, 0, 0.008, h, 'rgba(70,66,58,0.25)'); };
  feld('h58_oa', (p, b, h) => scheiben(p, b, h, 0.13, 0.5, 0.7, ['#3c4348', '#23282b'], (x, y, w, t) => { for (let k = y; k < y + t; k += 0.045) p.R(x, k, w, 0.034, 'rgba(214,218,220,0.92)'); }));
  feld('h58_ob', (p, b, h) => scheiben(p, b, h, 0.13, 0.5, 0.7, ['#5b676c', '#2c3336']));
  feld('h58_ua', (p, b, h) => scheiben(p, b, h, 0.21, 0.68, 0.88, ['#3b423e', '#232826'], (x, y, w, t) => { for (let k = 0; k < 3; k++) { const Y = y + t - 0.12 - k * 0.155; p.R(x, Y, w, 0.03, 'rgba(200,214,210,0.7)'); for (let i = 0; i < 6; i++) p.O(x + 0.07 + i * 0.125 + p.r() * 0.03, Y - 0.025, 0.04, 0.02, '#e9ece8'); } }));
  feld('h58_ub', (p, b, h) => scheiben(p, b, h, 0.21, 0.68, 0.88, ['#46483d', '#2a2b25'], (x, y, w, t) => { p.R(x, y, 0.13, t, 'rgba(176,164,110,0.45)'); p.R(x + 0.42, y + t - 0.36, 0.15, 0.3, '#c0502f'); p.R(x + 0.58, y + t - 0.27, 0.16, 0.2, '#3a6fae'); for (let k = 0; k < 9; k++) p.O(x + 0.3 + p.r() * 0.2, y + t - 0.2 - p.r() * 0.25, 0.05, 0.03, 'rgba(70,104,58,0.8)'); }));
  feld('h58_bt', (p, b, h) => { p.R(0, 0, b, h, W); p.glas(0.1, 0.13, b - 0.2, 0.45, '#6a767c', '#4a545a'); p.glas(0.1, 0.75, b - 0.2, h - 0.95, '#6a767c', '#343c41'); });
  feld('h58_tuer', (p, b, h) => {
    p.R(0, 0, b, h, W); p.glas(0.07, 0.1, b - 0.14, 0.62, '#4b5450', '#363d3a'); p.T('Hauptstraße', b / 2, 0.32, 0.12, 0.86, '#dfe6e2', '400 {}px Arial, sans-serif'); p.T('58', b / 2, 0.54, 0.15, 0.2, '#dfe6e2', '400 {}px Arial, sans-serif');
    p.R(0, 0.76, b, 0.05, '#9a9da0'); p.glas(0.05, 0.95, 0.1, 1.2, '#59615d', '#343a38'); p.glas(0.05, 2.25, 0.1, 0.55, '#59615d', '#343a38'); p.R(0.2, 0.86, 0.015, h, 'rgba(60,58,54,0.35)'); p.R(b - 0.1, 0.86, 0.02, h, '#6d7072');
    for (const x of [0.32, 0.72]) { p.glas(x, 0.97, 0.27, 1.2, '#59615d', '#2f3533'); p.glas(x, 2.32, 0.27, 0.5, '#59615d', '#2f3533'); } p.R(0.2, 2.2, 0.92, 0.05, '#a6a9ac'); p.R(0.23, 1.95, 0.035, 0.2, '#7a5a30'); p.R(0.6, 0.88, 0.2, 0.03, '#4b4d4f');
  });
  feld('h58_qo', (p, b, h) => {                                           // weiße Quader mit grauen Fugen
    p.R(0, 0, b, h, '#edebe7'); for (let i = 0; i < 260; i++) p.R(p.r() * b, p.r() * h, 0.05 + p.r() * 0.16, 0.008, 'rgba(120,120,116,0.10)');
    for (let k = 0, y = 0.27; y < h; y += 0.305, k++) { p.R(0, y, b, 0.034, GR); p.R(0, y + 0.034, b, 0.01, 'rgba(255,255,255,0.6)'); for (const x of k % 2 ? [0.55, 1.45, 2.35] : [0.15, 1.0, 1.95, 2.8]) p.R(x, y + 0.03, 0.03, 0.28, GR); }
  });
  feld('h58_qu', (p, b, h) => {                                           // unten wechseln glatte und raue Quader
    p.R(0, 0, b, h, '#ebe9e5'); for (let k = 0, y = 1.02; y < h; y += 0.3, k++) { const t = Math.min(0.3, h - y); if (k % 2 === 0) { p.R(0, y, b, t, '#c6c4be'); for (let i = 0; i < 1500; i++) p.R(p.r() * b, y + p.r() * t, 0.012 + p.r() * 0.03, 0.012 + p.r() * 0.014, p.r() < 0.45 ? 'rgba(128,126,120,0.42)' : 'rgba(244,242,238,0.6)'); } p.R(0, y, b, 0.035, '#8c8e90'); }
  });
  feld('h58_med', (p, b, h) => { p.R(0, 0, b, h, GR); p.R(0.035, 0.035, b - 0.07, h - 0.07, '#a6a8ab'); p.R(0.05, 0.05, b - 0.1, h - 0.1, '#edebe7'); p.O(b / 2, h / 2, 0.115, 0.115, '#8a8c8f'); p.O(b / 2 - 0.008, h / 2 - 0.008, 0.095, 0.095, '#b4b5b5'); p.O(b / 2, h / 2 - 0.01, 0.045, 0.06, '#77797c'); p.O(b / 2 + 0.01, h / 2 + 0.05, 0.06, 0.03, '#77797c'); });
  feld('h58_rau', (p, b, h) => { p.R(0, 0, b, h, '#a3a5a8'); p.R(0.04, 0.04, b - 0.08, h - 0.08, '#c2c1bd'); for (let i = 0; i < 2600; i++) p.R(0.04 + p.r() * (b - 0.1), 0.04 + p.r() * (h - 0.1), 0.01 + p.r() * 0.026, 0.01 + p.r() * 0.014, p.r() < 0.45 ? 'rgba(128,126,120,0.42)' : 'rgba(244,242,238,0.6)'); });
  feld('h58_mark', (p, b, h) => { p.G(0, 0, b, h, '#b7b4aa', '#c9c6bd'); p.T('DRYGALSKY IMMOBILIEN', b / 2, h * 0.52, 0.075, 1.2, '#7c4a42', '400 {}px Georgia, serif'); });
  const gitter = (p, b, h, n) => {                                        // schmiedeeisernes Gitter mit Herzen und Schnecken
    const F = '#25272a', w = b / n; p.leer(0, 0, b, h); p.R(0, 0, b, 0.035, F); p.R(0, 0.09, b, 0.022, F); p.R(0, h - 0.045, b, 0.03, F); for (let i = 0; i <= n; i++) p.R(Math.min(b - 0.022, Math.max(0, i * w - 0.011)), 0, 0.022, h, F);
    const bogen = (x, y, r, von, bis, d = 0.02) => { const l = []; for (let i = 0; i <= 14; i++) { const a = von + (bis - von) * i / 14; l.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } p.L(l, d, F); };
    for (let i = 0; i < n; i++) { const m = (i + 0.5) * w, q = w / 4; for (const s of [-1, 1]) { bogen(m + s * q * 0.95, 0.27, q * 0.85, 0, 6.28); bogen(m + s * q * 0.95, 0.27, q * 0.4, 0, 6.28, 0.026); p.L([[m + s * q * 1.8, 0.3], [m + s * q * 1.2, 0.52], [m, 0.74]], 0.021, F); bogen(m + s * q * 0.95, 0.76, q * 0.8, 0, 6.28); bogen(m + s * q * 0.95, 0.76, q * 0.36, 0, 6.28, 0.026); } p.L([[m, 0.1], [m, h - 0.03]], 0.016, F); p.O(m, 0.52, 0.035, 0.05, F); p.O(m, 0.05, 0.05, 0.035, F); }
  };
  feld('h58_git', (p, b, h) => gitter(p, b, h, 6)); feld('h58_seite', (p, b, h) => gitter(p, b, h, 2));
  feld('h58_schild', (p, b, h) => { p.R(0, 0, b, h, '#8d1f2b'); p.R(0.03, 0.03, 0.09, 0.09, '#e8dfe0'); p.R(b - 0.12, 0.03, 0.09, 0.09, '#e8dfe0'); p.R(0.16, 0.15, b - 0.32, 0.035, '#efe4e4'); p.R(0.22, 0.215, b - 0.44, 0.018, '#dcc4c6'); p.R(0.26, 0.255, b - 0.52, 0.018, '#dcc4c6'); });
  feld('h58_giebel', (p, b, h) => { p.R(0, 0, b, h, '#dedcd7'); p.R(0.1, 0, b, h, '#4b4d52'); p.glas(0.2, 0.06, b - 0.24, h - 0.1, '#3a4046', '#22262a'); });
  feld('h58_kell', (p, b, h) => { p.R(0, 0, b, h, '#1f2122'); for (let x = 0.06; x < b; x += 0.075) p.R(x, 0, 0.014, h, '#54575a'); });
  feld('h58_weg', (p, b) => { p.leer(0, 0, b, b); p.O(b / 2, b / 2, b / 2 - 0.004, b / 2 - 0.004, '#e9ecee'); p.O(b / 2, b / 2, b / 2 - 0.02, b / 2 - 0.02, '#1f63b0'); const M = '#f2f5f7'; p.O(0.25, 0.14, 0.036, 0.036, M); p.V([[0.2, 0.19], [0.3, 0.19], [0.29, 0.36], [0.31, 0.5], [0.27, 0.5], [0.25, 0.38], [0.22, 0.5], [0.18, 0.5], [0.21, 0.36]], M); p.L([[0.29, 0.21], [0.37, 0.33]], 0.022, M); p.O(0.41, 0.27, 0.026, 0.026, M); p.V([[0.375, 0.31], [0.445, 0.31], [0.46, 0.42], [0.36, 0.42]], M); p.L([[0.39, 0.42], [0.385, 0.5]], 0.02, M); p.L([[0.43, 0.42], [0.435, 0.5]], 0.02, M); });
  feld('h58_held', (p, b, h) => { p.R(0, 0, b, h, '#7a2f28'); p.T('Heldweg', b / 2 + 0.03, h / 2, 0.06, 0.32, '#f1e6e0'); });
};

export default {
  name: 'Hauptstraße 58', felder, malen,
  umbauen(haeuser, gauben) {
    const b = haeuser.find((h) => h.id === ID); if (!b) return false;
    for (let i = 0; i + 1 < WEG.length; i++) wandWeg(b, WEG[i], WEG[i + 1], 4.6);
    if (gauben?.haus?.[ID]) delete gauben.haus[ID];
    bereit = true; return b;
  },
  hoehe(x, z) {
    if (!bereit || x < -18 || x > -13 || z > -47.9 || z < -51) return null;
    const [s, o] = nah(x, z); for (const [y, s0, s1, t] of STUFEN) if (s > s0 && s < s1 && o < RV + t && o > -0.6) return y;
    return null;
  },
  bauen(B) {
    const { K, S, AUF, r } = B, WEISS = farbe('#f1efeb'), GRAU = farbe('#95979b'), DUNKEL = farbe('#83868b'), STEIN = farbe('#8b8176'), ROHR = farbe('#e6e4df'), ZINK = farbe('#777c80'), ZIEGEL = farbe('#7d7268'), EISEN = farbe('#26282b');
    const W = B.wand(A, E), L = W.l, G = B.wand([-8.97, -37.13], A), T = 0.05;
    // ======================= Straßenseite: Ecken, vertiefte Felder mit Zahnfries, Gesims =======================
    const oben = 16.62, kopf = 15.84;
    for (const [a, e] of [[0, 0.51], [4.77, R0], [R1, 8.36], [12.66, L]]) B.mauer('anstrich', W, [a, e, SOCKEL, oben], WEISS);
    for (const [a, e, ax] of [[0.51, 4.77, ACHSEN.slice(0, 2)], [8.36, 12.66, ACHSEN.slice(2)]]) {
      B.mauer('anstrich', W, [a, e, kopf, oben], WEISS); B.laibung(W, eck(a, e, SOCKEL, kopf), 0, -T, WEISS); const links = a < 1;
      B.mauer('anstrich', W, [a, e, SOCKEL, kopf], WEISS, ax.flatMap((c, i) => [
        { q: [c - 0.47, c + 0.47, 13.35, 15.09], bogen: 0.1, bild: i ? 'h58_oa' : links ? 'h58_ob' : 'h58_oa', tief: 0.17, col: GRAU, fasche: { b: 0.14, v: 0.035, col: GRAU, ohne: [0] } },
        { q: [c - 0.47, c + 0.47, 9.65, 11.75], bogen: 0.09, bild: links ? 'h58_ub' : 'h58_ua', tief: 0.17, col: GRAU, fasche: { b: 0.14, v: 0.035, col: GRAU, ohne: [0] } }]), { o: -T });
      B.zahnfries(W, a + 0.03, e - 0.03, 15.62, kopf, -T, 0.0, 15, WEISS);
      B.profil(W, a + 0.02, e - 0.02, [[-T, 12.26], [0.0, 12.26], [0.0, 12.33], [0.035, 12.35], [0.035, 12.39], [-T, 12.39]], GRAU, { enden: false });
      for (const c of ax) {
        for (const y of [13.26, 9.62]) { B.profil(W, c - 0.7, c + 0.7, [[-T, y - 0.13], [0.03, y - 0.13], [0.03, y - 0.07], [0.09, y - 0.05], [0.09, y], [-T, y + 0.015]], y > 12 ? farbe('#c9c9c6') : GRAU); }
        B.kasten(W, c - 0.62, c + 0.62, 12.42, 13.13, -T, -T + 0.03, WEISS); B.tafel(W, 'h58_med', c - 0.545, c + 0.545, 12.58, 13.08, -T + 0.038);
        B.kasten(W, c - 0.62, c + 0.62, 8.72, 9.49, -T, -T + 0.03, WEISS); B.tafel(W, 'h58_rau', c - 0.545, c + 0.545, 8.81, 9.41, -T + 0.038);
      }
    }
    // Markisen: oben vier mit Schrift, unten die zwei linken
    const STOFF = farbe('#c3c0b6'), markise = (c, br, y1, y0, vor, y00, bild) => {
      const a = c - br / 2, e = c + br / 2, P = (s, y, o) => W.E(s, y, o); K.beidseitig([P(a, y1, 0), P(e, y1, 0), P(e, y0, vor), P(a, y0, vor)], [W.n[0] * 0.6, 0.75, W.n[2] * 0.6], STOFF, dunkler(STOFF, 0.7));
      if (bild) { B.tafel(W, bild, a, e, y00, y0, vor + 0.002); K.quad(P(a, y00, vor), P(e, y00, vor), P(e, y0, vor), P(a, y0, vor), B.neg(W.n), dunkler(STOFF, 0.7)); } else K.beidseitig([P(a, y00, vor), P(e, y00, vor), P(e, y0, vor), P(a, y0, vor)], W.n, dunkler(STOFF, 0.95), dunkler(STOFF, 0.7));
      for (const [s, n] of [[a, B.neg(W.t)], [e, W.t]]) { K.beidseitig([P(s, y1, 0), P(s, y0, vor), P(s, y00, vor), P(s, y00 + (y1 - y0) * 0.25, 0)], n, dunkler(STOFF, 0.86), dunkler(STOFF, 0.6)); K.stange(P(s, y00 + 0.02, vor), P(s, y00 - 0.12, 0), 0.012, EISEN, { n: 4 }); }
    };
    for (const c of ACHSEN) markise(c, 1.42, 15.6, 15.08, 0.6, 14.92, 'h58_mark'); for (const c of ACHSEN.slice(0, 2)) markise(c, 1.46, 12.08, 11.56, 0.85, 11.44, null);
    { const a = W.E(2.7, 11.78, 0.03); B.kasten(W, 2.61, 2.79, 11.66, 11.92, 0, 0.12, WEISS); K.stange([a[0] + W.n[0] * 0.06, 11.92, a[2] + W.n[2] * 0.06], [a[0] + W.n[0] * 0.06, 12.04, a[2] + W.n[2] * 0.06], 0.055, farbe('#b3262c'), { n: 10 }); }

    // ======================= Risalit: Quader, Balkontür, Haustür =======================
    const quader = (name, umriss, y0, y1, loch) => B.mauer('bild', W, umriss, B.EINS, loch, { o: RV, uv: (s, y) => bogenUv(name, (s - R0) / (R1 - R0), 1 - (y - y0) / (y1 - y0)) }), bogenUv = (n, a, b) => B.uv(n, Math.min(1, Math.max(0, a)), Math.min(1, Math.max(0, b)));
    quader('h58_qo', [R0, R1, 12.5, oben], 12.5, oben, [{ q: [RM - 0.5, RM + 0.5, 12.53, 15.1], bogen: 0.1, bild: 'h58_bt', tief: 0.2, col: GRAU, fasche: { b: 0.09, v: 0.02, col: GRAU, ohne: [0] } }]);
    { const a = RM - 0.55, e = RM + 0.71, f = SOCKEL + 0.05; quader('h58_qu', [[R0, SOCKEL], [a, SOCKEL], [a, 11.6], [e, 11.6], [e, SOCKEL], [R1, SOCKEL], [R1, 12.5], [R0, 12.5]], SOCKEL, 12.5, []); B.oeffnung(W, { q: [a, e, f, 11.601], bild: 'h58_tuer', tief: 0.34, col: WEISS, boden: STEIN }, RV, WEISS); B.kasten(W, a - 0.02, e + 0.02, 11.6, 11.72, RV - 0.05, RV + 0.03, WEISS); B.kasten(W, a, e, 8.3, f, -0.3, RV, farbe('#a88a72')); }
    for (const [s, n] of [[R0, B.neg(W.t)], [R1, W.t]]) { K.quad(W.E(s, SOCKEL, -T), W.E(s, oben, -T), W.E(s, oben, RV), W.E(s, SOCKEL, RV), n, WEISS); for (let y = SOCKEL + 0.05; y < 16.3; y += 0.305) K.quad(W.E(s, y, 0.0), W.E(s, y, RV + 0.001), W.E(s, y + 0.034, RV + 0.001), W.E(s, y + 0.034, 0), n, DUNKEL); }
    // Balkon auf zwei Konsolen
    const BV = RV + 0.92, b0 = 5.03, b1 = 8.08, PLATTE = farbe('#b3b0a6'); B.profil(W, b0, b1, [[RV, 12.2], [BV - 0.14, 12.2], [BV - 0.1, 12.28], [BV, 12.3], [BV, 12.52], [RV, 12.52]], PLATTE); K.quad(W.E(b0, 12.53, RV), W.E(b1, 12.53, RV), W.E(b1, 12.53, BV), W.E(b0, 12.53, BV), AUF, dunkler(PLATTE, 0.85));
    for (const s of [5.33, 7.62]) { const p = [[RV, 11.42], [RV + 0.12, 11.4], [RV + 0.2, 11.48], [RV + 0.16, 11.62], [RV + 0.24, 11.8], [RV + 0.4, 11.92], [RV + 0.56, 11.9], [RV + 0.68, 11.98], [RV + 0.7, 12.1], [RV + 0.64, 12.2], [RV, 12.2]]; B.profil(W, s, s + 0.24, p, WEISS); for (const [o, y, q] of [[RV + 0.52, 12.05, 0.1], [RV + 0.12, 11.52, 0.07]]) for (const [a, d] of [[s, -1], [s + 0.24, 1]]) K.stange(W.E(a, y, o), W.E(a + d * 0.02, y, o), q, GRAU, { n: 12 }); }
    { const y0 = 12.56, y1 = 13.56, v = B.wand([W.E(b0 + 0.04, 0, BV - 0.06)[0], W.E(b0 + 0.04, 0, BV - 0.06)[2]], [W.E(b1 - 0.04, 0, BV - 0.06)[0], W.E(b1 - 0.04, 0, BV - 0.06)[2]]), beid = (X, name) => { B.tafel(X, name, 0, X.l, y0, y1, 0); const Y = B.wand([X.b[0], X.b[1]], [X.a[0], X.a[1]]); B.tafel(Y, name, 0, Y.l, y0, y1, 0); K.stange(X.E(0, y1 + 0.005), X.E(X.l, y1 + 0.005), 0.022, EISEN, { n: 6 }); }; beid(v, 'h58_git');
      for (const s of [b0 + 0.04, b1 - 0.04]) { const p = W.E(s, 0, RV), q = W.E(s, 0, BV - 0.06); beid(B.wand([p[0], p[2]], [q[0], q[2]]), 'h58_seite'); K.stange([q[0], 12.5, q[2]], [q[0], y1 + 0.03, q[2]], 0.02, EISEN, { n: 6 }); }
      K._ring([[b0, RV], [b1, RV], [b1, BV], [b0, BV]].map(([s, o]) => { const p = W.E(s, 0, o); return [p[0], p[2]]; }), 11.9, y1, 1.6); }
    // Lampen, Briefkästen, Handläufe
    for (const s of [5.42, 7.72]) { const p = W.E(s, 0, RV + 0.13); K.stange([p[0], 10.78, p[2]], [p[0], 10.86, p[2]], 0.02, farbe('#d9d4c4'), { n: 6, r1: 0.05 }); K.stange([p[0], 10.86, p[2]], [p[0], 11.06, p[2]], 0.06, farbe('#cdb98a'), { n: 6, r1: 0.085 }); K.stange([p[0], 11.06, p[2]], [p[0], 11.18, p[2]], 0.095, WEISS, { n: 6, r1: 0.015 }); B.kasten(W, s - 0.012, s + 0.012, 10.7, 10.78, RV, RV + 0.14, WEISS); }
    for (const [a, e] of [[5.07, 5.38], [5.41, 5.6], [7.5, 7.71], [7.72, 7.93]]) { B.kasten(W, a, e, 9.68, 9.94, RV, RV + 0.13, farbe('#f1f1ee')); B.kasten(W, a + 0.03, e - 0.03, 9.87, 9.885, RV + 0.13, RV + 0.135, farbe('#6f7274')); }
    for (const [s, d] of [[5.85, -1], [7.45, 1]]) { const p = [W.E(s, 9.75, RV + 0.09), W.E(s, 9.75, RV + 0.16), W.E(s + d * 0.12, 9.3, RV + 1.0)]; K.zug(p, 0.019, farbe('#5a5d61'), { n: 6 }); K.stange(W.E(s + d * 0.1, 9.38, RV + 0.86), W.E(s + d * 0.1, 8.45, RV + 0.86), 0.014, farbe('#5a5d61'), { n: 5 }); }
    // Stufen
    { let vorher = null; for (const [y, s0, s1, t] of STUFEN) { const p = [[s0, vorher ?? -0.2], [s1, vorher ?? -0.2], [s1, RV + t], [s0, RV + t]].map(([s, o]) => { const q = W.E(s, 0, vorher === null ? o : o === vorher ? -0.1 : o); return [q[0], q[2]]; }); B.stufe(p, y, 7.3, dunkler(farbe('#7f7c74'), 0.85), { stoff: 'beton', oben: farbe('#918d82') }); vorher = RV + t; } K.quad(W.E(6.2, 8.712, RV - 0.02), W.E(7.1, 8.712, RV - 0.02), W.E(7.1, 8.712, RV + 0.38), W.E(6.2, 8.712, RV + 0.38), AUF, farbe('#3a3b3d')); }

    // ======================= Traufgesims, Rinne, Giebelchen =======================
    const SIMS = [[0, 16.6], [0.06, 16.6], [0.06, 16.68], [0.14, 16.71], [0.14, 16.78], [0.24, 16.82], [0.24, 16.93], [0, 16.95]], weiter = (d) => SIMS.map(([o, y], i) => [i === 0 || i === SIMS.length - 1 ? o : o + d, y]);
    B.profil(W, -0.24, R0, SIMS, WEISS); B.profil(W, R1, L + 0.24, SIMS, WEISS); B.profil(W, R0 - 0.2, R1 + 0.2, weiter(RV), WEISS);
    B.rinne(W.E(-0.26, 16.99, 0.32), W.E(R0 - 0.1, 16.99, 0.32), 0.075, ZINK); B.rinne(W.E(R1 + 0.1, 16.99, 0.32), W.E(L + 0.26, 16.99, 0.32), 0.075, ZINK); for (const [a, e] of [[-0.24, R0], [R1, L + 0.24]]) K.quad(W.E(a, 16.94, 0), W.E(e, 16.94, 0), W.E(e, 17.0, 0.3), W.E(a, 17.0, 0.3), AUF, ZINK);
    const haupt = (o) => 16.88 - 0.752 * o, H = (s) => 18.98 - Math.abs(s - RM) * 1.185, fuss = 16.94;
    B.mauer('putz', W, [[R0, fuss], [R1, fuss], [R1, H(R1) - 0.06], [RM, 18.9], [R0, H(R0) - 0.06]], WEISS, [{ q: [RM - 0.62, RM + 0.62, 17.08, 17.76], bogen: 0.6, bild: null, tief: 0.32, col: farbe('#c9c8c4') }], { o: RV });
    B.flaeche('K', W, eck(RM - 0.62, RM + 0.62, 17.05, 17.78), { o: RV - 0.32, col: farbe('#b9b8b4') }); { const p = Array.from({ length: 11 }, (_, i) => { const w = Math.PI * i / 10; return [RM + 0.1 + Math.cos(w) * 0.42, 17.09 + Math.sin(w) * 0.42]; }); B.flaeche('K', W, p, { o: RV - 0.315, col: farbe('#3c4348') }); }
    K.quad(W.E(R0 - 0.2, 16.95, 0), W.E(R1 + 0.2, 16.95, 0), W.E(R1 + 0.2, 16.96, RV + 0.26), W.E(R0 - 0.2, 16.96, RV + 0.26), AUF, ZINK);
    for (const d of [-1, 1]) {
      const s = RM + d * 1.86, y = H(s), o1 = (h) => (16.88 - h) / 0.752; B.schraege('pfanne', [W.E(s, y, RV + 0.28), W.E(s, y, o1(y) - 0.05), W.E(RM, 18.98, o1(18.98) - 0.05), W.E(RM, 18.98, RV + 0.28)], ZIEGEL, { unten: farbe('#cfcdc8') });
      B.strang(W.E(RM + d * 1.8, H(RM + d * 1.8) - 0.17, RV), W.E(RM, 18.98 - 0.17, RV), W.n, [[0, -0.12], [0.07, -0.12], [0.07, -0.02], [0.16, 0.0], [0.2, 0.04], [0.2, 0.1], [0, 0.1]], WEISS); B.strang(W.E(s, y - 0.045, RV + 0.2), W.E(RM, 18.935, RV + 0.2), W.n, [[0, -0.02], [0.1, -0.02], [0.1, 0.09], [0, 0.09]], dunkler(ZIEGEL, 0.85));
      K.tri(W.E(s - d * 0.05, y - 0.02, RV + 0.1), W.E(s - d * 0.05, y - 0.02, o1(y)), W.E(s - d * 0.05, 16.9, RV + 0.1), B.neg(W.t).map((v) => v * -d), WEISS);
    }
    K.stange(W.E(RM, 19.0, RV + 0.3), W.E(RM, 19.0, (16.88 - 18.98) / 0.752), 0.075, dunkler(ZIEGEL, 0.8), { n: 7 });
    // Schneefang, Laufrohre
    for (const [a, e] of [[0.1, 4.6], [8.6, 12.9]]) { for (const h of [0.08, 0.28]) K.stange(W.E(a, haupt(-0.3) + h, -0.3), W.E(e, haupt(-0.3) + h, -0.3), 0.009, ZINK, { n: 4, enden: false }); for (let s = a; s <= e; s += 0.16) K.stange(W.E(s, haupt(-0.3), -0.3), W.E(s, haupt(-0.3) + 0.3, -0.3), 0.006, ZINK, { n: 3, enden: false }); }
    B.fallrohr(W, 12.87, 16.95, 0.32, 8.2, { col: ROHR, rad: 0.055, hals: 0.5, ab: 0.08 }); B.fallrohr(W, 0.3, 16.95, 0.32, 7.5, { col: ROHR, rad: 0.055, hals: 0.5, ab: 0.08, dann: { y: 8.6, col: farbe('#3f3a37') } });

    // ======================= Sockel aus Sandstein, Kellerfenster =======================
    B.mauer('bruchstein', W, [-0.05, R0 - 0.02, 6.6, SOCKEL], STEIN, [[1.28, 2.14], [3.1, 3.96]].map(([a, e]) => ({ q: [a, e, 8.12, 8.46], bogen: 0.1, bild: 'h58_kell', tief: 0.18, col: dunkler(STEIN, 0.75), bank: { col: farbe('#8f877b'), vor: 0.09, dick: 0.1, ueber: 0.08 } })), { o: 0.05 });
    B.mauer('bruchstein', W, [R0 - 0.04, R1 + 0.04, 6.8, SOCKEL], STEIN, [], { o: RV + 0.05 }); B.mauer('bruchstein', W, [R1 + 0.02, L + 0.04, 6.8, SOCKEL], STEIN, [], { o: 0.05 });
    for (const [a, e, o] of [[-0.05, R0, 0.05], [R0 - 0.04, R1 + 0.04, RV + 0.05], [R1, L + 0.04, 0.05]]) K.quad(W.E(a, SOCKEL, -T), W.E(e, SOCKEL, -T), W.E(e, SOCKEL, o), W.E(a, SOCKEL, o), AUF, dunkler(STEIN, 1.05));
    for (const [s, n] of [[R0 - 0.04, B.neg(W.t)], [R1 + 0.04, W.t]]) K.quad(W.E(s, 6.8, 0), W.E(s, SOCKEL, 0), W.E(s, SOCKEL, RV + 0.05), W.E(s, 6.8, RV + 0.05), n, STEIN);
    { const p = W.E(11.4, 0, 0.33), y = B.Hb(p[0], p[2]) + 0.02; K.quad(W.E(10.94, y, 0.08), W.E(11.86, y, 0.08), W.E(11.86, y, 0.55), W.E(10.94, y, 0.55), AUF, farbe('#55585a')); for (let s = 10.97; s < 11.86; s += 0.06) K.balken(W.E(s, y + 0.01, 0.08), W.E(s, y + 0.01, 0.55), 0.012, 0.02, farbe('#8d9194')); }

    // ======================= Ostgiebel =======================
    const FELDER = [[0.5, 3.35], [3.93, 6.77], [7.28, 10.2]], dachlinie = [[G.l, 16.87], [10.18, 17.34], [5.41, 20.94], [0.64, 17.35], [0, 16.87]];
    B.mauer('anstrich', G, [[0, kopf], [G.l, kopf], ...dachlinie], WEISS, [{ q: [4.03, 6.57, 16.75, 19.15], bogen: 1.26, bild: null, tief: 0.05, col: WEISS }]); B.mauer('anstrich', G, eck(4.0, 6.6, 16.7, 19.2), WEISS, [[4.47, 5.02], [5.76, 6.31]].map(([a, e]) => ({ q: [a, e, 16.76, 18.05], bogen: 0.27, bild: 'h58_giebel', tief: 0.2, col: WEISS })), { o: -0.05, fest: false });
    B.kasten(G, 3.95, 6.65, 16.68, 16.755, -0.05, 0.06, GRAU);
    for (const [a, e] of [[0, 0.5], [3.35, 3.93], [6.77, 7.28], [10.2, G.l]]) B.mauer('anstrich', G, [a, e, SOCKEL, kopf], WEISS);
    for (const [a, e] of FELDER) { B.laibung(G, eck(a, e, SOCKEL, kopf), 0, -T, WEISS); B.mauer('anstrich', G, [a, e, SOCKEL, kopf], WEISS, [], { o: -T }); B.zahnfries(G, a + 0.02, e - 0.02, 15.62, kopf, -T, 0, 10, WEISS); B.profil(G, a, e, [[-T, 12.22], [0.0, 12.22], [0.0, 12.3], [0.03, 12.33], [-T, 12.35]], WEISS, { enden: false }); }
    // Ortgang mit Leiste, Kästen an den Enden
    for (const [p, q] of [[[-0.3, 16.86], [5.41, 21.12]], [[G.l + 0.3, 16.86], [5.41, 21.12]]]) { const a = G.E(p[0], p[1] - 0.05), e = G.E(q[0], q[1] - 0.05); B.strang(a, e, G.n, [[-0.02, -0.26], [0.05, -0.26], [0.05, -0.16], [0.13, -0.12], [0.13, 0.06], [-0.02, 0.06]], WEISS); B.strang(a, e, G.n, [[-0.05, 0.06], [0.17, 0.06], [0.17, 0.1], [-0.05, 0.1]], farbe('#6a6560')); }
    B.profil(G, -0.3, 0.75, SIMS, WEISS); B.profil(G, 9.8, G.l + 0.24, SIMS, WEISS); for (const [a, e] of [[-0.3, 0.75], [9.8, G.l + 0.24]]) K.quad(G.E(a, 16.94, 0), G.E(e, 16.94, 0), G.E(e, 16.94, 0.26), G.E(a, 16.94, 0.26), AUF, ZINK);
    B.mauer('bruchstein', G, [-0.05, G.l + 0.05, 4.4, SOCKEL], STEIN, [], { o: 0.05 }); K.quad(G.E(-0.05, SOCKEL, -T), G.E(G.l + 0.05, SOCKEL, -T), G.E(G.l + 0.05, SOCKEL, 0.05), G.E(-0.05, SOCKEL, 0.05), AUF, dunkler(STEIN, 1.05)); for (const [a, e] of [[3.35, 3.93], [6.77, 7.28]]) B.kasten(G, a, e, 4.6, SOCKEL, 0.05, 0.09, dunkler(STEIN, 0.95));

    // ======================= Schild am Ausleger, Kübel, Wegschild =======================
    { const p = W.E(0.42, 0, 0), q = W.E(0.42, 0, 1.05), O = B.wand([q[0], q[2]], [p[0], p[2]]), X = B.wand([p[0], p[2]], [q[0], q[2]]); B.kasten(O, 0.02, 0.97, 10.26, 10.6, -0.012, 0.012, farbe('#8d1f2b')); B.tafel(O, 'h58_schild', 0.02, 0.97, 10.26, 10.6, 0.015); B.tafel(X, 'h58_schild', 0.08, 1.03, 10.26, 10.6, 0.015); K.zug([W.E(0.42, 11.45, 0), W.E(0.42, 11.9, 0.5), W.E(0.42, 11.45, 1.0), W.E(0.42, 10.2, 1.0), W.E(0.42, 10.2, 0)], 0.012, WEISS, { n: 5 }); }
    const TROG = farbe('#857c70'), trog = (x, z) => { const y = B.Hb(x, z) - 0.05, w = Math.atan2(W.t[2], W.t[0]), tx = Math.cos(w), tz = Math.sin(w); K.box(x, y, z, 1.2, 0.5, 0.52, tx, tz, TROG); K.box(x, y + 0.47, z, 1.05, 0.05, 0.38, tx, tz, farbe('#3d342b')); K._ring([[-0.6, -0.26], [0.6, -0.26], [0.6, 0.26], [-0.6, 0.26]].map(([a, b]) => [x + tx * a - tz * b, z + tz * a + tx * b]), y, y + 1.1, 0.9); return y + 0.5; };
    { const y = trog(-11.7, -49.35); B.strauch(-11.7, y + 0.42, -49.35, 0.47, 0.47, 0.47, '#4a6a2c', { g: 0.17, dichte: 36, unten: -1.1, ballen: 5 }); }
    { const y = trog(-18.45, -49.75); for (const [d, f, h] of [[-0.35, '#7f9270', 0.2], [0.02, '#8a9a80', 0.24], [0.36, '#7b9455', 0.26]]) B.strauch(-18.45 + d, y + 0.12, -49.75 - d * 0.05, 0.26, h, 0.22, f, { g: 0.16, dichte: 34, unten: -0.7, ballen: 3 }); }
    { const x = -24.7, z = -46.6, y = B.Hb(x, z); K.stange([x, y - 0.1, z], [x, y + 2.62, z], 0.03, farbe('#8d9294'), { n: 8 }); const O = B.wand([x + 0.3, z - 0.034], [x - 0.3, z - 0.034]), X = B.wand([x - 0.3, z + 0.034], [x + 0.3, z + 0.034]); B.tafel(O, 'h58_weg', 0, 0.6, y + 1.85, y + 2.45, 0); K.quad(X.E(0.05, y + 1.93), X.E(0.55, y + 1.93), X.E(0.55, y + 2.37), X.E(0.05, y + 2.37), X.n, farbe('#8d9294')); B.tafel(O, 'h58_held', 0.05, 0.55, y + 2.5, y + 2.63, 0); B.tafel(X, 'h58_held', 0.05, 0.55, y + 2.5, y + 2.63, 0); K.hindKreis(x, z, 0.06, y, y + 2.6, 1.5); }
    { const x = -23.1, z = -47.35, y = B.Hb(x, z); for (let k = 0; k < 6; k++) K.stange([x, y + k * 0.16, z], [x, y + (k + 1) * 0.16, z], 0.038, farbe(k % 2 ? '#c3272d' : '#eceae6'), { n: 8 }); K.hindKreis(x, z, 0.06, y, y + 0.96, 0.9); }
  },
};
