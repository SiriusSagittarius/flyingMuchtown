/**
 * Karosseriebau und Lackiererei Schmidt, Zeithstraße 10, nach Svens Street-View-Bild vom 24.12.2026: flacher Klinkerbau mit gelber Blende, links Rolltor
 * und Glaswand, in der Mitte das offene Werkstatttor (man kann hineingehen), rechts Tür und Schaufenster, davor Asphalt, graues Pflaster mit der
 * gebogenen Kante, Gehweg und das gelbe Schild am Mast. Maße aus dem Bild auf die Wand des amtlichen Modells gerechnet, Dach und Rohre aus dem
 * 3D-Fotomodell des Landes. Die Werkstatt innen ist frei nach dem, was man durchs Tor sieht; die anderen drei Seiten sind auf keinem Bild und bleiben.
 * Wandrahmen F: Front zur Zeithstraße, s läuft von Nordosten nach Südwesten, o zur Straße hin.
 */
import { farbe, dunkler, wand, finde, xz, linieWeg, ohneGaube, teile } from './much-strasse.js?v=3';

const F = wand([-386.75, 128.67], [-406.12, 138.96]), L = F.l, BO = 33.86, UT = 36.95, G0 = 37.2, G1 = 37.98, V = 1.15, TIEF = -7.5, T0 = 11.05, T1 = 14.87;
const KLINKER = farbe('#e2b48c').multiplyScalar(1.55), GELB = farbe('#f0c238').multiplyScalar(1.15), GRAU = farbe('#a4afb6'), WEISS = farbe('#d9dcdc'), DACH = farbe('#5a5d61');
// Kante zwischen Pflaster und Asphalt, Rand des Hofs zum Fußweg hin
const BOGEN = [[-402.4, 115.6], [-403.2, 119.2], [-405.2, 123.0], [-410.2, 126.9], [-415, 129.2], [-421, 130.8], [-427, 131.6], [-432.5, 131.7]];
let bereit = false;

export default {
  name: 'Schmidt', fern: true, ohneAsphalt: [283698901],
  felder: { sm_blende: [21.92, 0.78, 62], sm_tor: [3.1, 3.11, 60], sm_glas: [5.33, 2.58, 60], sm_tuer: [0.93, 2.86, 90], sm_fenster: [3.06, 2.32, 70], sm_blau: [0.45, 0.63, 110], sm_werk: [3.82, 3, 70], sm_schild: [1.6, 1.85, 130] },
  malen(feld) {
    const KURS = 'italic 900 {}px "Arial Black", Arial, Helvetica, sans-serif', DK = '#3b3a34';
    feld('sm_blende', (p, b, h) => {
      p.G(0, 0, b, h, '#efc53c', '#e6b92f', '#dcae28'); for (let x = 1.32; x < b; x += 1.32) p.R(x, 0, 0.012, h, 'rgba(110,80,10,0.45)'); p.R(0, h - 0.03, b, 0.03, 'rgba(120,90,20,0.35)'); p.R(0, 0, b, 0.02, 'rgba(255,240,180,0.5)');
      p.T('KAROSSERIEBAU', 5.29, 0.36, 0.33, 4.18, DK); p.T('schmidt', 9.83, 0.36, 0.42, 2.95, '#45464a', KURS); p.T('LACKIEREREI', 15.2, 0.36, 0.33, 3.29, DK);
    });
    feld('sm_tor', (p, b, h) => {
      p.R(0, 0, b, h, '#b7bbba'); for (let y = 0; y < h; y += 0.095) { p.R(0, y, b, 0.05, '#c6cac8'); p.R(0, y + 0.075, b, 0.02, '#878c8c'); }
      p.R(0.05, 1.2, b - 0.1, 0.42, '#a9aead'); for (let i = 0; i < 15; i++) for (const y of [1.23, 1.43]) p.R(0.1 + i * 0.194, y, 0.15, 0.16, '#4a5457'); p.R(b / 2 - 0.12, h - 0.3, 0.24, 0.05, '#6f7575'); p.R(0, 0, 0.05, h, '#8f9596'); p.R(b - 0.05, 0, 0.05, h, '#8f9596');
    });
    feld('sm_glas', (p, b, h) => {                                        // Profilglas: senkrechte Bahnen, dahinter schemenhaft die Halle
      p.R(0, 0, b, h, '#a9b6bb'); p.G(0.08, 0.06, 4.5, h - 0.12, '#cfe0db', '#adc4c0', '#7d9896', '#94aaa8'); for (const [x, y, w, k, f] of [[0.3, 0.1, 1.5, 0.9, 'rgba(228,240,236,0.45)'], [2.75, 0.72, 0.32, 1.7, 'rgba(38,62,72,0.55)'], [2.7, 0.6, 0.42, 0.2, 'rgba(24,46,54,0.6)'], [1.6, 1.5, 2.0, 0.8, 'rgba(30,58,72,0.4)'], [3.4, 0.2, 0.9, 1.2, 'rgba(210,226,222,0.25)']]) p.R(x, y, w, k, f);
      for (let x = 0.08; x < 4.5; x += 0.262) { p.R(x, 0.06, 0.02, h - 0.12, 'rgba(38,56,58,0.6)'); p.R(x + 0.02, 0.06, 0.05, h - 0.12, 'rgba(230,240,238,0.22)'); }
      p.R(4.52, 0, 0.09, h, '#8d989d'); p.G(4.62, 0.06, 0.64, h - 0.12, '#b9cbc8', '#86a09e', '#97aba8'); for (let x = 4.62; x < 5.2; x += 0.22) p.R(x, 0.06, 0.018, h - 0.12, 'rgba(38,56,58,0.5)'); p.L([[4.8, h - 0.15], [5.05, 1.1]], 0.03, '#b7c1be'); p.L([[4.95, h - 0.15], [5.15, 1.1]], 0.03, '#b7c1be');
    });
    feld('sm_tuer', (p, b, h) => { p.R(0, 0, b, h, '#8b5b4e'); p.glas(0.08, 0.08, b - 0.16, 0.5, '#aab6b9', '#7f8c90'); p.glas(0.14, 0.78, b - 0.28, 1.45, '#4f5d5c', '#2b3534'); p.R(0.24, 1.05, 0.32, 0.3, '#d5d8cf'); p.R(0.22, 1.5, 0.42, 0.14, '#c8cdc6'); p.R(0.3, 1.82, 0.24, 0.3, '#22282a'); p.R(0.16, 2.38, b - 0.32, 0.34, '#7a4d42'); p.R(0.36, 2.48, 0.22, 0.05, '#c9b9b0'); p.R(b - 0.13, 1.4, 0.035, 0.3, '#d6d2c8'); });
    feld('sm_fenster', (p, b, h) => { p.R(0, 0, b, h, '#6b4a42'); for (const [x, w] of [[0.05, 1.45], [1.55, b - 1.6]]) { p.glas(x, 0.05, w, h - 0.1, '#55666a', '#333f41'); for (let i = 0; i < 14; i++) p.O(x + p.r() * w, 0.25 + p.r() * 0.9, 0.1 + p.r() * 0.2, 0.05 + p.r() * 0.09, 'rgba(142,160,150,0.20)'); } p.R(0.1, h - 0.75, 0.2, 0.28, '#dfe04a'); p.R(0.12, h - 0.42, 0.16, 0.24, '#7fc2d8'); p.R(0.8, 0.95, 0.4, 0.2, 'rgba(20,26,28,0.6)'); p.R(1.9, h - 0.8, 0.8, 0.5, 'rgba(18,24,26,0.45)'); });
    feld('sm_blau', (p, b, h) => { p.R(0, 0, b, h, '#8ea6cc'); p.R(0.02, 0.02, b - 0.04, h - 0.04, '#7c97c4'); p.O(b / 2, 0.2, 0.1, 0.1, '#dfe6f2'); for (let k = 0; k < 5; k++) p.R(0.06, 0.36 + k * 0.045, b - 0.12 - (k % 2) * 0.08, 0.018, '#e4eaf4'); });
    feld('sm_werk', (p, b, h) => {                                        // Rückwand der Werkstatt
      p.G(0, 0, b, h, '#a8aba4', '#8f938d'); p.R(0, h * 0.62, b, h * 0.38, '#7c817d'); p.R(0.12, 0.5, 1.05, 1.7, '#5a615f'); p.G(0.18, 0.56, 0.93, 1.58, '#eef4f2', '#cfdcd2', '#8fa57f'); p.R(0.62, 0.56, 0.03, 1.58, '#5a615f');
      p.R(1.35, 0.55, 1.15, 2.45, '#c9cbc4'); p.glas(1.45, 0.75, 0.42, 0.7, '#dfe7e8', '#a8b4b5'); p.glas(1.98, 0.75, 0.42, 0.7, '#cfd9da', '#98a5a6'); p.R(2.65, 0.45, 0.85, 2.55, '#3f4542'); p.R(2.7, 0.5, 0.75, 1.1, '#525954'); p.R(3.36, 1.6, 0.04, 0.16, '#cfd2cc');
      for (let i = 0; i < 26; i++) p.R(0.05 + p.r() * 3.6, 1.95 + p.r() * 0.9, 0.08 + p.r() * 0.22, 0.05 + p.r() * 0.2, ['#7a2f28', '#2f4f7a', '#3a3d3c', '#8a6a3a', '#55605a', '#a8a49a'][i % 6]);
    });
    feld('sm_schild', (p, b, h) => {
      p.R(0, 0, b, h, '#a9b1b5'); p.G(0.04, 0.04, b - 0.08, h - 0.08, '#efb93c', '#e6ab2c'); const Z = (t, y, w, k = 0.09, f = DK) => p.T(t, 0.1 + w / 2, y, k, w, f);
      p.T('schmidt', 0.7, 0.24, 0.2, 1.16, '#3f4044', KURS); [['KFZ-REPARATUR', 0.96], ['KAROSSERIEBAU', 0.98], ['LACKIEREREI', 0.78], ['MIETWAGEN', 0.72], ['GEBRAUCHTWAGEN', 1.14], ['ERSATZTEILE', 0.8]].forEach(([t, w], i) => Z(t, 0.5 + i * 0.13, w)); Z('53804 Much', 1.29, 0.7, 0.07, '#6b5a2c'); p.R(0.1, 1.34, 1.3, 0.008, '#6b5a2c'); Z('Anerk. Opel-Service', 1.46, 1.26); Z('53819 Neunkirchen', 1.6, 1.18); Z('Tel. 02247 / 92020', 1.73, 1.28, 0.095);
    });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, '1000Ur7o'); if (!b) return false;
    linieWeg(b, F.a, F.b); b.r = []; ohneGaube(gauben, b); bereit = true;
    const k = (s0, s1, o0, o1, y) => [y, ...[[s0, o0], [s1, o0], [s1, o1], [s0, o1]].flatMap(([s, o]) => xz(F, s, o))]; b.k = [k(0, T0, 0, -12.34, 37.9), k(T1, L, 0, -12.34, 37.9), k(T0, T1, TIEF, -12.34, 37.9)]; return b;
  },
  gelaende(D) {                                                            // vor dem Rolltor fällt das Geländemodell schon ab, der Asphalt läuft in Wirklichkeit eben bis an die Wand
    const { x0, z0, nx, hmin, scale } = D.meta.terrain, q = D.q, zu = (v) => Math.max(0, Math.min(1, v)), R = wand([-397, 115.4], F.a);
    for (let x = -412; x <= -384; x++) for (let z = 112; z <= 142; z++) { const [s, o] = F.lage(x, z), d = -R.lage(x, z)[1], w = zu(d / 1.2 + 0.4) * zu((12 - o) / 6) * zu((o + 1.6) / 0.6) * zu((L + 2 - s) / 2), i = (z - z0) * nx + x - x0, h = q[i] * scale + hmin; if (w > 0 && h < BO - 0.04) q[i] = Math.round((h + (BO - 0.03 - h) * w - hmin) / scale); }
  },
  hoehe(x, z) { if (!bereit || x < -407 || x > -392 || z < 130 || z > 147) return null; const [s, o] = F.lage(x, z); return s > T0 - 0.2 && s < T1 + 0.2 && o < 0.05 && o > TIEF - 0.2 ? BO + 0.01 : null; },
  bauen(B) {
    const { K, r } = B, T = teile(B), P = (s, o, y) => F.E(s, y, o), AB = [0, -1, 0], AUF = [0, 1, 0], neg = F.n.map((v) => -v);
    // ---------- Klinkerfront ----------
    B.mauer('klinker', F, [0, L, 31.2, UT + 0.02], KLINKER, [T.f(0.72, 3.82, BO, 36.93, 'sm_tor', { tief: 0.14, col: GRAU }), T.f(5.42, 10.75, 34.35, 36.93, 'sm_glas', { tief: 0.1, col: GRAU, bank: farbe('#c4c9ca') }), { q: [T0, T1, BO, 36.88], tief: 0.35, col: GRAU }, T.f(16.87, 17.8, BO, 36.72, 'sm_tuer', { tief: 0.1, col: farbe('#8b5b4e') }), T.f(17.88, 20.94, 34.4, 36.72, 'sm_fenster', { tief: 0.1, col: farbe('#7a5148'), bank: farbe('#a08a7c') })]);
    for (const [a, e] of [[0.62, 0.74], [3.8, 3.92], [5.32, 5.44], [10.74, T0], [T1, 15.06]]) B.kasten(F, a, e, BO - 0.05, 36.94, -0.04, 0.035, GRAU); B.kasten(F, T0 - 0.05, T1 + 0.05, 36.8, 36.95, -0.04, 0.03, GRAU); B.kasten(F, 17.79, 17.89, BO, 36.74, -0.1, 0.02, farbe('#8b5b4e'));
    B.kasten(F, 0, 0.62, BO - 0.6, BO + 0.12, 0, 0.012, dunkler(KLINKER, 0.7)); B.tafel(F, 'sm_blau', 15.72, 16.17, 35.23, 35.86, 0.012); for (const s of [0.16, 21.77]) { B.rohr([P(s, 0.5, UT), P(s, 0.5, UT - 0.06), P(s, 0.09, UT - 0.42), P(s, 0.09, BO - 0.3)], 0.05, farbe('#e8e6de'), F.t); }
    for (const [s, y] of [[4.2, 34.42], [4.42, 34.42], [4.2, 34.16], [4.42, 34.16]]) K.stange(P(s, 0, y), P(s, 0.1, y), 0.065, farbe('#7c3b30'), { n: 9 });
    // ---------- Vordach mit gelber Blende ----------
    B.kasten(F, -0.02, L - 0.01, G0, G1, 0, V, GELB); B.tafel(F, 'sm_blende', -0.02, L - 0.01, G0, G1, V + 0.006, farbe('#ffffff').multiplyScalar(1.35)); B.kasten(F, -0.05, L + 0.02, UT, G0, V - 0.08, V + 0.03, WEISS); for (const s of [-0.01, L - 0.02]) B.kasten(F, s - 0.03, s + 0.03, UT, G0, 0, V, WEISS); B.kasten(F, -0.06, L + 0.03, G1, G1 + 0.045, V - 0.1, V + 0.04, farbe('#6b6f72'));
    K.quad(P(0, 0, UT + 0.01), P(L, 0, UT + 0.01), P(L, V, UT + 0.01), P(0, V, UT + 0.01), AB, farbe('#c5c8c6'));
    // ---------- flaches dunkles Dach mit den Rohren der Lackiererei ----------
    const dach = (o0, y0, o1, y1) => B.schraege('beton', [P(-0.14, o0, y0), P(L + 0.16, o0, y0), P(L + 0.16, o1, y1), P(-0.14, o1, y1)], DACH, { unten: farbe('#8d8f8e'), tief: 0.14 }); dach(V - 0.04, G1 + 0.03, -6.1, 39.16); dach(-12.55, 37.86, -6.1, 39.16);
    for (const s of [-0.15, L + 0.17]) for (const [o0, y0] of [[V, G1 + 0.01], [-12.55, 37.84]]) K.balken(P(s, o0, y0 - 0.04), P(s, -6.1, 39.12), 0.05, 0.2, dunkler(DACH, 0.8)); B.rinne(P(L, -12.62, 37.82), P(0, -12.62, 37.82), 0.08, farbe('#8b9496'));
    const kasten = (s, o, b, t, y0, y1, c) => { const p = xz(F, s, o); K.box(p[0], y0, p[1], b, y1 - y0, t, F.t[0], F.t[2], c); }, R0 = farbe('#8a7a70'), RO = farbe('#8a5f4c'), BL = farbe('#a9b6bd');
    kasten(10.35, -0.55, 0.8, 0.8, 37.9, 39.5, farbe('#4d5155')); kasten(10.35, -0.55, 0.88, 0.88, 39.5, 39.57, farbe('#3f4346')); { const p = xz(F, 10.35, -0.55); K._ring([[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]].map(([a, c]) => [p[0] + a, p[1] + c]), 37.8, 39.6, 1.5); }
    K.stange(P(15.75, -5.9, 38.9), P(15.75, -5.9, 40.25), 0.18, R0, { n: 10 }); K.stange(P(15.75, -5.9, 39.75), P(15.75, -5.9, 39.8), 0.21, R0, { n: 10 }); K.stange(P(15.75, -5.9, 40.25), P(15.75, -5.9, 40.5), 0.2, RO, { n: 8, r1: 0.38 }); K.stange(P(15.75, -5.9, 40.5), P(15.75, -5.9, 40.72), 0.38, RO, { n: 8, r1: 0.36 }); K.stange(P(15.75, -5.9, 40.72), P(15.75, -5.9, 40.95), 0.36, RO, { n: 8, r1: 0.16 });
    kasten(16.95, -6.7, 0.78, 0.78, 38.9, 40.5, BL); kasten(16.95, -6.7, 0.96, 0.92, 40.5, 41.0, farbe('#b6c1c6')); K.stange(P(17.72, -6.7, 38.9), P(17.72, -6.7, 41.55), 0.12, farbe('#8b989f'), { n: 10 }); K.stange(P(17.72, -6.7, 41.55), P(17.72, -6.7, 41.62), 0.3, farbe('#6e777b'), { n: 12 });
    kasten(19.0, -6.9, 1.35, 0.85, 38.95, 39.55, farbe('#7f898d')); for (let i = 0; i < 5; i++) kasten(19.0, -6.9, 1.4, 0.9, 39.02 + i * 0.1, 39.06 + i * 0.1, farbe('#aeb7ba')); K.zug([P(18.6, -6.9, 39.55), P(18.65, -6.9, 39.8), P(19.1, -6.9, 39.7)], 0.03, farbe('#5a6266'), { n: 5 });
    { const p = [[15.4, -5.4], [20, -5.4], [20, -7.4], [15.4, -7.4]].map(([s, o]) => xz(F, s, o)); K._ring(p, 38.8, 41, 1.5); }
    for (const [a, e, y0, y1] of [[V, -12.5, UT, 38.25], [-1.6, -10.4, 38.25, 38.75], [-4.2, -8, 38.75, 39.15]]) K._ring([[0, a], [L, a], [L, e], [0, e]].map(([s, o]) => xz(F, s, o)), y0, y1, 1);
    // ---------- Werkstatt hinter dem offenen Tor ----------
    const ecke = (s, o) => xz(F, s, o), li = B.wand(ecke(T0, -0.2), ecke(T0, TIEF)), re = B.wand(ecke(T1, TIEF), ecke(T1, -0.2)), hi = B.wand(ecke(T0, TIEF), ecke(T1, TIEF)), WAND = farbe('#9a9c96');
    for (const X of [li, re]) { B.mauer('putz', X, [0, X.l, BO - 0.2, 37], WAND); B.kasten(X, 0, X.l, BO, BO + 1.1, 0, 0.012, farbe('#8d948f')); } B.tafel(hi, 'sm_werk', 0, hi.l, BO, 36.9, 0, farbe('#ffffff').multiplyScalar(1.05));
    B.platte('beton', [ecke(T0 - 0.1, 0.02), ecke(T1 + 0.1, 0.02), ecke(T1 + 0.1, TIEF), ecke(T0 - 0.1, TIEF)], BO, AUF, farbe('#a9aaa5'), true); K.quad(P(T0, 0, 36.9), P(T1, 0, 36.9), P(T1, TIEF, 36.9), P(T0, TIEF, 36.9), AB, farbe('#8b8d89'));
    for (const o of [-2, -4.6]) for (const s of [12, 13.9]) kasten(s, o, 0.14, 1.3, 36.78, 36.84, farbe('#ffffff').multiplyScalar(1.7));
    const BLAU = farbe('#2f629c'); for (const s of [11.7, 14.2]) { kasten(s, -4.2, 0.32, 0.3, BO, BO + 2.7, BLAU); kasten(s, -4.2, 0.6, 0.6, BO, BO + 0.05, farbe('#c9a32c')); K.balken(P(s, -4.2, BO + 0.28), P(s + (s < 13 ? 0.75 : -0.75), -3.5, BO + 0.28), 0.12, 0.1, BLAU); K.balken(P(s, -4.2, BO + 0.28), P(s + (s < 13 ? 0.75 : -0.75), -4.9, BO + 0.28), 0.12, 0.1, BLAU); } K.balken(P(11.7, -4.2, BO + 2.72), P(14.2, -4.2, BO + 2.72), 0.14, 0.14, BLAU);
    const ding = (s, o, b, t, h, c, y = BO) => { kasten(s, o, b, t, y, y + h, farbe(c)); if (y === BO && h > 0.35) K._ring([[-b / 2, -t / 2], [b / 2, -t / 2], [b / 2, t / 2], [-b / 2, t / 2]].map(([a, c2]) => xz(F, s + a, o + c2)), BO, BO + h, h); };
    ding(14.45, -0.95, 0.7, 0.5, 0.34, '#b98d5a'); ding(14.5, -1.6, 0.6, 0.55, 0.62, '#3c4244'); ding(14.35, -1.55, 0.3, 0.25, 0.2, '#4f8a4a', BO + 0.62); ding(14.62, -0.5, 0.2, 0.2, 0.22, '#2f56a8'); ding(11.45, -6.6, 0.7, 1.5, 0.95, '#a8352c'); ding(11.45, -6.6, 0.74, 1.54, 0.05, '#3f4446', BO + 0.95); ding(13.4, -7.1, 1.9, 0.6, 0.85, '#6b7470'); ding(13.4, -7.1, 1.95, 0.64, 0.05, '#8a6a45', BO + 0.85); ding(11.5, -1.4, 0.55, 0.7, 0.8, '#30383c');
    for (let i = 0; i < 4; i++) K.stange(P(11.45, -2.5, BO + i * 0.21), P(11.45, -2.5, BO + 0.2 + i * 0.21), 0.32, farbe(i % 2 ? '#24272a' : '#2f3336'), { n: 14 });
    // ======================= Hof: Asphalt, graues Pflaster mit gebogener Kante, Gehweg =======================
    const TEER = farbe('#7b7d81'), PFL = farbe('#86857f');
    B.boden('asphalt', [...BOGEN, [-437, 130.7], [-441.3, 133.6], [-438.5, 136.3], [-432, 139.2], [-425, 140.2], [-417, 140], [-409.5, 139.7], [-406.1, 138.98], [-386.8, 128.7], [-389.4, 124.4], [-393.3, 118.8], [-396.9, 115.4]], { col: TEER }); B.boden('asphalt', [[-405.2, 113.1], [-398.5, 108.1], [-396.6, 110.5], [-396.9, 115.4], [-402.4, 115.6]], { col: TEER });
    B.boden('verbund', [...BOGEN, [-407.3, 118.4]], { col: PFL, dreh: 0.52 }); B.boden('platten', [[-402.4, 115.5], [-407.3, 118.4], [-432.4, 131.7], [-433.5, 129.9], [-408.3, 116.7], [-404, 113.8]], { col: farbe('#a3a19c'), dreh: 0.49 });
    for (let i = 0; i + 1 < BOGEN.length; i++) { const X = B.wand(BOGEN[i], BOGEN[i + 1]), n = Math.round(X.l / 1); for (let k = 0; k < n; k++) { const m = xz(X, (k + 0.5) * X.l / n, 0); K.box(m[0], B.Hb(...m) - 0.1, m[1], X.l / n - 0.015, 0.15, 0.13, X.t[0], X.t[2], farbe(k % 2 ? '#7d7d74' : '#8b8b82')); } }
    B.platte('asphalt', [[4.5, 0], [L - 0.05, 0], [L - 0.05, 1.5], [4.5, 1.5]].map(([s, o]) => xz(F, s, o)), (x, z) => { const o = Math.max(0, Math.min(1, F.lage(x, z)[1] / 1.5)); return BO + (B.Hb(x, z) + 0.035 - BO) * o; }, AUF, TEER);
    // gelbes Schild am Mast
    { const x = -408.5, z = 120.54, g = B.Hb(x, z), M = farbe('#a7adad'), S = [0.4691, 0.8831], a = [x + S[0] * 0.42, z + S[1] * 0.42], e = [x + S[0] * 2.02, z + S[1] * 2.02], h = [36.7, 38.55]; K.stange([x, g - 0.3, z], [x, 38.75, z], 0.085, M, { n: 12 }); K.stange([x, g + 1.55, z], [x, g + 1.63, z], 0.1, farbe('#c3c8c8'), { n: 12 }); K.hindKreis(x, z, 0.14, g - 0.3, 38.75, 0.4);
      for (const [p, q] of [[a, e], [e, a]]) { const X = B.wand(p, q); B.kasten(X, 0, X.l, ...h, 0, 0.07, farbe('#c2c9cc')); B.tafel(X, 'sm_schild', 0, X.l, ...h, 0.076); } for (const y of [36.95, 38.3]) K.balken([x, y, z], [a[0], y, a[1]], 0.09, 0.09, M); K._ring([[x - 0.05, z], [e[0] - 0.05, e[1]], [e[0] + 0.05, e[1]], [x + 0.05, z]], h[0], h[1], 0.5); }
    // großer Müllbehälter, grauer Anhänger, Hecke am Fußweg
    { const [x, z] = xz(F, 15.95, 1.55), g = BO, S = farbe('#2f3437'), [tx, tz] = [F.t[0], F.t[2]]; K.box(x, g + 0.2, z, 1.24, 0.85, 0.95, tx, tz, S); K.box(x, g + 1.02, z, 1.36, 0.08, 1.06, tx, tz, farbe('#3a3f43')); K.box(x, g + 1.1, z, 1.3, 0.09, 1.0, tx, tz, farbe('#403b52')); for (const a of [-0.5, 0.5]) for (const c of [-0.36, 0.36]) { const p = xz(F, 15.95 + a, 1.55 + c); K.stange([p[0] - tx * 0.03, g + 0.1, p[1] - tz * 0.03], [p[0] + tx * 0.03, g + 0.1, p[1] + tz * 0.03], 0.1, farbe('#1f2224'), { n: 10 }); } K._ring([[-0.68, -0.53], [0.68, -0.53], [0.68, 0.53], [-0.68, 0.53]].map(([a, c]) => xz(F, 15.95 + a, 1.55 + c)), g, g + 1.2, 1.2); }
    { const x = -408.4, z = 141.2, g = Math.max(B.Hb(-409.6, 140.4), B.Hb(-407.2, 140.4)), C = farbe('#98a0a3'), k = farbe('#7e8689'); K.box(x, g + 0.32, z, 2.85, 1.6, 1.8, 1, 0, C); for (let i = 0; i <= 6; i++) for (const o of [-0.92, 0.92]) K.box(x - 1.4 + i * 2.8 / 6, g + 0.32, z + o, 0.05, 1.6, 0.05, 1, 0, k); B.schraege('K', [[x - 1.55, g + 1.88, z - 1], [x + 1.55, g + 1.88, z - 1], [x + 1.55, g + 2.14, z + 0.1], [x - 1.55, g + 2.14, z + 0.1]], farbe('#8c9598'), { unten: k, tief: 0.05 }); B.schraege('K', [[x + 1.55, g + 1.88, z + 1], [x - 1.55, g + 1.88, z + 1], [x - 1.55, g + 2.14, z + 0.1], [x + 1.55, g + 2.14, z + 0.1]], farbe('#8c9598'), { unten: k, tief: 0.05 });
      K.box(x - 0.6, g + 1.15, z - 0.98, 0.75, 0.05, 0.12, 1, 0, k); for (const o of [-0.95, 0.95]) K.stange([x - 1.1, g + 0.3, z + o - 0.06], [x - 1.1, g + 0.3, z + o + 0.06], 0.3, farbe('#26292b'), { n: 14 }); K.box(x + 1.2, g, z, 0.12, 0.34, 0.12, 1, 0, k); K._ring([[x - 1.45, z - 1], [x + 1.45, z - 1], [x + 1.45, z + 1], [x - 1.45, z + 1]], g, g + 2.1, 2); }
    B.hecke([-391.5, 111.6], [-381.8, 122.4], 1.1, (t) => B.Hb(-391.5 + 9.7 * t, 111.6 + 10.8 * t) - 0.1, (t) => B.Hb(-391.5 + 9.7 * t, 111.6 + 10.8 * t) + 1.35 + 0.05 * Math.sin(t * 9), '#6f9440', { g: 0.22, dichte: 24 });
    void [r, neg];
  },
};
