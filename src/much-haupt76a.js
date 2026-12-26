/**
 * Hauptstraße 76a: hellgelbes Haus mit dreiteiligem Fenstererker, Balkon aus Milchglas darauf, Zinkgaube und dunklem Dach, davor Schottergarten mit
 * Gitterzaun, Pflasterweg und Sichtschutzzaun, nach Svens Street-View-Bildern vom 24.12.2026. Die Straßenseite ist aus dem Bild gemessen, Dach und
 * Dachfenster aus dem Luftbild, die Fenster der Ostseite aus dem 3D-Fotomodell; die Westseite hat auf den Bildern keine Fenster.
 * Wandrahmen F: Straßenseite, s läuft von Osten nach Westen; E: Vorderseite des Erkers; O und W: Giebel.
 */
import { farbe, dunkler, wand, prismen, finde, xz, linieWeg, ohneGaube, teile } from './much-strasse.js?v=3';
import { garten } from './much-garten.js?v=3';

const F = wand([-210.21, -56.84], [-219.51, -57.5]), E = wand([-213.28, -58.11], [-216.29, -58.34]), O = wand([-211.05, -44.21], [-210.21, -56.84]), W = wand([-219.51, -57.5], [-219.94, -51.14]);
const GELB = farbe('#f3e6b6'), RAHMEN = farbe('#f5f5f3').multiplyScalar(1.1), SOCKEL = farbe('#b3b2bd'), DACH = farbe('#74787d'), HOLZ = farbe('#3f3c3b'), ZINK = farbe('#7f888e'), ANTH = '#3d444b', STAHL = farbe('#c3c8ca');
const FO = -6.33, DY = (o) => 30.12 - 0.724 * Math.abs(o - FO), L = F.l;

export default {
  name: 'Hauptstraße 76a', west: true,
  felder: { h6_1: [1.93, 1.32, 80], h6_1b: [1.93, 1.32, 80], h6_2: [1.83, 1.32, 80], h6_o: [2.35, 2.2, 80], h6_u: [2.35, 2.24, 80], h6_t: [1.8, 2.2, 100], h6_b: [2.3, 1.95, 60], h6_m: [1.25, 0.85, 40], h6_o1: [0.9, 1.35, 70], h6_o2: [1.5, 1.35, 70], h6_z: [1, 1.4, 60] },
  malen(feld) {
    const WS = '#f4f4f2', N = (n, o) => feld(n, (p, b, h) => p.fenster(0, 0, b, h, { f: WS, d: 0.08, glas: ['#75838a', '#39424a'], ...o })), baum = (p, x, y, b, h) => { for (let i = 0; i < 60; i++) p.O(x + p.r() * b, y + p.r() * h, 0.03 + p.r() * 0.06, 0.03 + p.r() * 0.05, 'rgba(60,78,52,0.35)'); };
    const plissee = (p, x, y, b, h, f = 'rgba(206,218,206,0.92)') => { p.R(x, y, b, h, f); for (let k = y; k < y + h; k += 0.035) p.R(x, k, b, 0.01, 'rgba(120,140,126,0.35)'); };
    feld('h6_1', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.09, fl: 2, glas: ['#5c6a66', '#2c3532'] }); baum(p, 0.12, 0.12, b - 0.24, h * 0.6); p.R(0.09, 0.1, 0.8, 0.1, 'rgba(230,232,228,0.6)'); });
    feld('h6_1b', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.09, fl: 2, glas: ['#56625f', '#2a3230'] }); for (const x of [0.1, 1.01]) plissee(p, x, h * 0.42, 0.82, h * 0.5); });
    feld('h6_2', (p, b, h) => { p.fenster(0, 0, b, h, { f: WS, d: 0.09, fl: 2, glas: ['#a8b6c0', '#8595a0'] }); p.R(0.1, 0.1, 0.77, 0.9, 'rgba(66,78,92,0.75)'); for (let i = 0; i < 40; i++) p.O(1.15 + p.r() * 0.5, 0.65 + p.r() * 0.5, 0.07, 0.06, 'rgba(52,62,56,0.5)'); });
    const drei = (feldname, oben, unten) => feld(feldname, (p, b, h) => { p.R(0, 0, b, h, WS); const w = (b - 0.16 - 0.16) / 3; for (let i = 0; i < 3; i++) { const x = 0.08 + i * (w + 0.08); oben(p, x, 0.1, w, h * 0.52); unten(p, x, h * 0.52 + 0.19, w, h * 0.48 - 0.27); } p.R(0, 0, b, 0.05, '#cfd1d0'); });
    drei('h6_o', (p, x, y, b, h) => { p.glas(x, y, b, h, '#71807a', '#46524c'); for (let k = 0; k < b; k += 0.09) p.R(x + k, y + h * 0.18, 0.05, h * 0.82, 'rgba(190,204,190,0.42)'); baum(p, x, y, b, h * 0.8); }, (p, x, y, b, h) => { p.glas(x, y, b, h, '#77887c', '#5f7065'); p.R(x, y, b, h, 'rgba(120,142,126,0.55)'); });
    drei('h6_u', (p, x, y, b, h) => { p.glas(x, y, b, h, '#8f9b93', '#7c8a82'); plissee(p, x + 0.02, y + 0.03, b - 0.04, h - 0.05, 'rgba(200,212,200,0.95)'); }, (p, x, y, b, h) => { p.glas(x, y, b, h, '#23272b', '#15181b'); p.R(x + b * 0.2, y + 0.1, 0.05, h - 0.2, 'rgba(90,98,104,0.35)'); });
    feld('h6_t', (p, b, h) => {
      p.R(0, 0, b, h, WS); p.R(0.92, 0, 0.012, h, 'rgba(70,72,72,0.5)'); p.R(0.09, 0.05, 0.012, h, 'rgba(70,72,72,0.3)');
      p.glas(0.17, 0.15, 0.68, 0.34, '#3e4a48', '#2c3534'); p.glas(0.17, 0.62, 0.68, 0.76, '#39423f', '#2a3230'); p.glas(0.17, 1.52, 0.68, 0.52, '#39423f', '#272e2c'); p.R(0.38, 0.64, 0.2, 0.3, '#eef0ec'); p.R(0.87, 1.05, 0.03, 0.3, '#8f9496'); p.O(0.885, 1.25, 0.035, 0.045, '#7b8082');
      p.R(1.03, 0.1, 0.66, 0.41, '#4b5257'); p.T('76a', 1.36, 0.305, 0.24, 0.5, '#e6e9ea', '700 {}px Arial, Helvetica, sans-serif'); p.R(1.24, 0.55, 0.22, 0.03, '#2d3134');
      p.R(1.03, 0.62, 0.66, 0.78, '#fbfbfa'); for (const y of [0.86, 1.13]) for (const x of [1.08, 1.4]) { p.R(x, y, 0.24, 0.015, '#8d9294'); p.R(x, y + 0.04, 0.24, 0.09, '#eceeee'); } p.R(1.14, 0.69, 0.07, 0.06, '#c96a52'); p.R(1.25, 0.69, 0.08, 0.06, '#7e8a92'); p.R(1.45, 0.69, 0.09, 0.05, '#a9aeb0');
      p.G(1.03, 1.52, 0.66, 0.54, '#a8bdb0', '#8fa598'); p.R(1.03, 1.52, 0.66, 0.012, 'rgba(80,90,84,0.6)');
    });
    feld('h6_b', (p, b, h) => { p.R(0, 0, b, h, WS); for (const [x, w] of [[0.08, 0.62], [0.78, 0.62]]) p.glas(x, 0.16, w, h - 0.24, '#aab7bd', '#6b777d'); p.glas(1.6, 0.16, 0.6, h - 0.24, '#1f2326', '#3a4246'); p.R(1.58, 0.1, 0.64, 0.05, '#4a4f53'); p.R(1.46, 0, 0.08, h, '#e3e5e4'); });
    feld('h6_m', (p, b, h) => { p.R(0, 0, b, h, '#c4cccd'); p.G(0.02, 0.02, b - 0.04, h - 0.04, '#cdd4d5', '#b9c2c4', '#c6cecf'); p.O(b * 0.35, h * 0.78, 0.2, 0.12, 'rgba(140,150,152,0.35)'); });
    N('h6_o1', { stoff: 'halb' }); N('h6_o2', { fl: 2, stoff: 'halb' }); feld('h6_z', (p, b, h) => { p.R(0, 0, b, h, '#3a4149'); for (let y = 0.06; y < h; y += 0.29) { p.R(0, y + 0.255, b, 0.02, '#7f878d'); for (let x = 0; x < b; x += 0.045) { const v = 58 + ((x * 100 * 7 + y * 100 * 3) % 5) * 5 | 0; p.R(x, y, 0.04, 0.25, `rgb(${v},${v + 6},${v + 13})`); } } });
  },
  umbauen(haeuser, gauben) {
    const b = finde(haeuser, 'Zr00003l'); if (!b) return false;
    for (const [a, e] of [[[-219.51, -57.5], [-216.38, -57.28]], [[-216.38, -57.28], [-216.29, -58.34]], [E.b, E.a], [[-213.28, -58.11], [-213.34, -57.05]], [[-213.34, -57.05], [-210.21, -56.84]], [O.a, O.b], [W.a, W.b]]) linieWeg(b, a, e);
    b.r = []; ohneGaube(gauben, b); b.k = [...prismen(F, 0, L, [0, 25.54], [FO, 30.12], [-12.66, 25.5]), [24.8, ...E.a, ...E.b, ...xz(F, 6.19, 0), ...xz(F, 3.14, 0)]]; return b;
  },
  bauen(B) {
    const { K, r } = B, T = teile(B), V = garten(B), Hb = B.Hb, P = (s, o, y) => F.E(s, y, o), X = (s, o) => xz(F, s, o), art = { tief: 0.14, col: GELB, rand: RAHMEN, b: 0.06, bank: RAHMEN, vor: 0.07 };
    // ---------- Straßenseite ----------
    B.mauer('putz', F, [[0, 17.6], [L, 17.6], [L, 25.48], [0, 25.48]], GELB, [T.f(0.95, 2.88, 23.07, 24.38, 'h6_1', art), T.f(0.95, 2.88, 20.27, 21.58, 'h6_1b', art), T.f(6.55, 8.38, 23.07, 24.38, 'h6_2', art), { q: [6.57, 8.37, 19.42, 21.62], bild: 'h6_t', tief: 0.14, col: GELB, fasche: { b: 0.06, v: 0.02, col: RAHMEN, ohne: [0] } }]);
    B.kasten(F, 0, 3.14, 17.6, 19.08, 0, 0.012, SOCKEL); B.kasten(F, 6.19, 6.5, 17.6, 19.62, 0, 0.012, SOCKEL); B.kasten(F, 8.44, L, 17.6, 19.62, 0, 0.012, SOCKEL); B.kasten(F, 6.24, 6.48, 21.16, 21.45, 0, 0.12, farbe('#b9b5a4')); B.kasten(F, 6.3, 6.42, 21.18, 21.43, 0.12, 0.125, farbe('#8a8778'));
    B.kasten(F, 6.52, 8.42, 19.3, 19.42, 0, 0.16, farbe('#8b8a88'));
    // Erker mit Zinkabdeckung
    const EL = B.wand(xz(F, 3.14, 0), [E.a[0], E.a[1]]), ER = B.wand([E.b[0], E.b[1]], xz(F, 6.19, 0));
    B.mauer('putz', E, [0, E.l, 17.6, 24.72], GELB, [T.f(0.35, 2.7, 22.1, 24.3, 'h6_o', { ...art, tief: 0.1 }), T.f(0.35, 2.7, 19.3, 21.54, 'h6_u', { ...art, tief: 0.1 })]); for (const w of [EL, ER]) { B.mauer('putz', w, [0, w.l, 17.6, 24.72], GELB); B.kasten(w, 0, w.l, 17.6, 19.55, 0, 0.012, SOCKEL); }
    for (const [a, b] of [[-0.01, 0.33], [2.72, E.l + 0.01]]) B.kasten(E, a, b, 17.6, 19.55, 0, 0.012, SOCKEL); B.kasten(E, 0.3, 2.74, 17.6, 19.24, 0, 0.012, SOCKEL);
    { const q = [xz(E, -0.07, 0.08), xz(E, E.l + 0.07, 0.08), xz(F, 6.26, 0), xz(F, 3.07, 0)]; B.stufe(q, 24.82, 24.71, ZINK, { oben: dunkler(ZINK, 1.15) }); }
    // ---------- Ostgiebel (Fenster aus dem 3D-Modell) und Westgiebel ----------
    const o1 = (s, y) => T.f(s - 0.45, s + 0.45, y, y + 1.35, 'h6_o1', art), o2 = (s, y) => T.f(s - 0.75, s + 0.75, y, y + 1.35, 'h6_o2', art);
    B.mauer('putz', O, [[0, 17.4], [O.l, 17.4], [O.l, 25.56], [O.l / 2, 30.06], [0, 25.5]], GELB, [o2(4.0, 20.31), o2(7.1, 20.31), o2(4.0, 23.07), o2(7.1, 23.07), o1(2.0, 20.31), o1(2.0, 23.07), o1(6.32, 26.6)]); B.kasten(O, 0, O.l, 17.4, 18.75, 0, 0.012, SOCKEL);
    B.mauer('putz', W, [[0, 17.4], [W.l, 17.4], [W.l, 30.1], [0, 25.56]], GELB); B.kasten(W, 0, W.l, 17.4, 19.6, 0, 0.012, SOCKEL);
    // ---------- Dach ----------
    const D0 = -0.6, D1 = L + 0.58, vo = 0.76, hi = -13.3; B.satteldach(F, { s0: D0, s1: D1, vorn: [vo, DY(vo)], first: [FO, 30.12], hinten: [hi, DY(hi) - 0.02], col: DACH, unten: HOLZ, ort: [HOLZ, HOLZ], brett: 0.22, rinnen: ZINK });
    B.schraege('pfanne', [[-219.94, 30.05, -51.14], [-220.05, 29.05, -49.63], [-222.72, 28.26, -48.72], [-221.4, 25.55, -44.75], [-219.6, 25.55, -44.7]], DACH, { unten: HOLZ });
    B.kasten(F, D0 + 0.03, D1 - 0.03, DY(vo) - 0.2, DY(vo) - 0.03, vo - 0.06, vo - 0.02, HOLZ); for (let s = -0.35; s < L + 0.5; s += 0.86) if (s < 2.9 || s > 6.4) K.balken(P(s, 0, DY(0) - 0.17), P(s, vo - 0.02, DY(vo) - 0.19), 0.1, 0.16, HOLZ);
    for (const o of [-0.1, -3.2, FO, -9.5, -12.5]) { K.balken(F.E(D0 + 0.05, DY(o) - 0.22, o), F.E(0, DY(o) - 0.22, o), 0.14, 0.18, HOLZ); if (o > -7) K.balken(F.E(L, DY(o) - 0.22, o), F.E(D1 - 0.05, DY(o) - 0.22, o), 0.14, 0.18, HOLZ); }
    // Zinkgaube mit Tür zum Balkon
    T.gaube(F, { s0: 3.4, s1: 6.1, o: 0.03, y0: 24.8, y1: 27.22, hinten: [-2.75, 27.52], stoff: 'K', col: RAHMEN, seite: farbe('#a4adb3'), fenster: [T.f(3.62, 5.92, 25.05, 27.0, 'h6_b', { tief: 0.1, col: RAHMEN })], dach: farbe('#c2c8ca'), dachstoff: 'K', ueber: 0.27, unten: farbe('#e6e7e5'), rinne: ZINK });
    for (const s of [3.3, 6.2]) B.kasten(F, s - 0.1, s + 0.1, 24.8, 27.25, -0.12, 0.08, farbe('#aeb6bb')); B.rohr([P(3.28, 0.36, 27.2), P(3.28, 0.36, 27.08), P(3.36, 0.14, 26.85), P(3.36, 0.14, 25.2)], 0.035, farbe('#b9c0c4'), F.n);
    // Balkon: Platte, Stahlpfosten, vier Milchglasscheiben
    { const y = 25.14, a = 3.33, e = 5.98, v = 1.0; B.stufe([X(a, -0.05), X(a, v), X(e, v), X(e, -0.05)], y, y - 0.1, farbe('#c9cccc'), { oben: farbe('#b5b3ad') }); for (const [s, o] of [[a, v], [(a + e) / 2, v], [e, v], [a, 0.1], [e, 0.1]]) K.stange(P(s, o, y - 0.12), P(s, o, y + 1.02), 0.022, STAHL, { n: 8 });
      K.zug([P(a, 0.08, y + 1.03), P(a, v, y + 1.03), P(e, v, y + 1.03), P(e, 0.08, y + 1.03)], 0.026, STAHL, { n: 8 }); const m = B.wand(X(a, v), X(e, v)); for (const [c, d] of [[0.06, 1.28], [1.37, 2.59]]) { B.tafel(m, 'h6_m', c, d, y + 0.08, y + 0.92, 0.012); B.tafel(B.wand(m.b, m.a), 'h6_m', m.l - d, m.l - c, y + 0.08, y + 0.92, 0.0); }
      for (const [p, q] of [[X(a, 0.12), X(a, v)], [X(e, v), X(e, 0.12)]]) { const w = B.wand(p, q); B.tafel(w, 'h6_m', 0.05, w.l - 0.05, y + 0.08, y + 0.92, 0.01); B.tafel(B.wand(q, p), 'h6_m', 0.05, w.l - 0.05, y + 0.08, y + 0.92, 0.01); }
      K.quad(P(a + 0.1, v - 0.02, y + 0.03), P(e - 0.1, v - 0.02, y + 0.03), P(e - 0.1, v - 0.02, y + 0.075), P(a + 0.1, v - 0.02, y + 0.075), F.n, farbe('#5b6063')); }
    // Dachfenster vorn und hinten, Regenrohr
    const df = (x, z, b, h, glas = '#9db4c0') => { const [s, o] = F.lage(x, z), d = h * 0.81 / 2, vz = o > FO ? 1 : -1, q = (a, c) => P(s + a, o + c * vz, DY(o + c * vz) + 0.03); B.dachfenster(vz > 0 ? [q(-b / 2, d), q(b / 2, d), q(b / 2, -d), q(-b / 2, -d)] : [q(b / 2, d), q(-b / 2, d), q(-b / 2, -d), q(b / 2, -d)], farbe('#d7dada'), farbe(glas)); };
    df(-218.4, -55.9, 1.15, 1.5); df(-212.55, -55.35, 1.15, 1.35, '#8f9aa1'); df(-215.4, -52.25, 1.05, 1.4); for (const [x, z] of [[-218.75, -49.6], [-212.9, -49.2], [-219.0, -46.4], [-213.2, -46.0]]) df(x, z, 1.25, 1.75, '#c4ced2');
    { const y = DY(-10.1), [s] = F.lage(-216, -46); B.kasten(F, s - 1.55, s + 1.55, y - 1.0, y + 0.5, -11.55, -11.45, farbe('#eceeed')); B.kasten(F, s - 1.6, s + 1.6, y + 0.75, y + 0.95, -9.2, -9.05, farbe('#eceeed')); for (const q of [s - 1.55, s + 1.55]) K.balken(P(q, -9.1, y + 0.85), P(q, -11.5, y + 0.4), 0.1, 0.5, farbe('#eceeed')); }
    B.fallrohr(F, 0.22, DY(vo) + 0.02, vo + 0.06, 18.75, { col: farbe('#8d9599') });

    // ======================= Schottergarten, Weg, Zäune =======================
    const Z0 = [-209.65, -60.2], Z1 = [-211.6, -60.4], Z2 = [-214.0, -60.62], Z3 = [-216.35, -60.82], Z4 = [-218.65, -60.98], Z5 = [-221.1, -61.12], Z6 = [-223.7, -61.2], Z7 = [-226.2, -61.27], Z8 = [-228.4, -61.33], MO = ['#77766d', '#83817a', '#6d6e60'];
    V.kies([Z0, Z3, [-216.45, -57.4], X(6.1, 0.05), xz(E, E.l, 0.05), xz(E, 0, 0.05), X(3.1, 0.05), X(0.05, 0.05), [-209.95, -56.6]], '#5b5c60', 0.05);
    for (let i = 0; i < 520; i++) { const x = -209.9 - r() * 6.3, z = -60.0 + r() * 2.9, [s, o] = F.lage(x, z); if (o < 0.1 || (s > 3 && s < 6.3 && o < 1.2)) continue; const a = 0.025 + r() * 0.04, y = Hb(x, z) + 0.06, g = r() * 3; K.quad([x - a, y, z], [x + a * Math.sin(g), y + a * 0.6, z - a], [x + a, y, z], [x - a * Math.sin(g), y + a * 0.3, z + a], [0, 1, 0], farbe(['#3f4145', '#6f7175', '#55575b', '#8b8c8e'][i % 4])); }
    B.boden('verbund', [Z3, Z4, [-219.75, -57.2], [-220.95, -57.6], [-221.35, -52.7], [-221.2, -50.4], [-220.05, -50.4], X(L + 0.06, 0.0), X(6.15, 0.03), [-216.45, -57.4]], { lift: 0.05, col: farbe('#96959a'), dreh: 0.07 });
    V.bord([Z0, Z1, Z2, Z3], { h: 0.13, d: 0.17, l: 1.2, c: MO }); V.bord([Z4, Z5, Z6, Z7, Z8], { h: 0.13, d: 0.17, l: 1.2, c: MO }); V.bord([Z0, [-209.95, -56.8]], { h: 0.07, d: 0.1, l: 1, c: ['#8d8c88', '#99978f'] });
    { const a = B.wand(Z3, Z4), g = 0.03; K.balken([Z3[0], Hb(...Z3) + g, Z3[1] + 0.12], [Z4[0], Hb(...Z4) + g, Z4[1] + 0.12], 0.13, 0.03, farbe('#6b5145')); for (let s = 0.03; s < a.l; s += 0.055) { const p = a.E(s, 0, -0.12); K.box(p[0], Hb(p[0], p[2]) + 0.04, p[2], 0.012, 0.012, 0.11, a.t[0], a.t[2], farbe('#3d302a')); } }
    const auf = (x, z) => Hb(x, z) + 0.12; V.gitter([Z0, Z1, Z2, Z3], 1.23, ANTH, { y: auf, abstand: 2.6 }); V.gitter([Z0, [-209.8, -58.5], [-209.95, -56.9]], 1.23, ANTH, { y: (x, z) => Hb(x, z) + 0.06, abstand: 2 });
    { const q = [-216.0, -59.55]; V.gitter([[-216.42, -60.75], q], 1.2, ANTH, { y: (x, z) => Hb(x, z) + 0.1, abstand: 2 }); K.stange([q[0] + 0.02, Hb(...q) + 1.05, q[1]], [q[0] + 0.14, Hb(...q) + 1.05, q[1]], 0.012, farbe('#9aa0a3'), { n: 6 }); }
    // Sichtschutz: Gitterzaun mit eingeflochtenen grauen Streifen
    { const R = [Z4, Z5, Z6, Z7, Z8]; for (let i = 0; i < R.length; i++) K.stange([R[i][0], Hb(...R[i]) - 0.1, R[i][1]], [R[i][0], auf(...R[i]) + 1.48, R[i][1]], 0.038, farbe('#3f4750'), { n: 6 });
      for (let i = 0; i + 1 < R.length; i++) { const w = B.wand(R[i], R[i + 1]), n = B.wand(R[i + 1], R[i]), ya = auf(...R[i]), yb = auf(...R[i + 1]), m = Math.round(w.l); for (let k = 0; k < m; k++) { const a = 0.04 + (w.l - 0.08) * k / m, e = 0.04 + (w.l - 0.08) * (k + 1) / m, y = (s) => ya + (yb - ya) * s / w.l + 0.02, bahn = (X, s0, s1, o) => { const h0 = y(X === w ? s0 : w.l - s0), h1 = y(X === w ? s1 : w.l - s1); B.S.bild.quad(X.E(s0, h0, o), X.E(s1, h1, o), X.E(s1, h1 + 1.4, o), X.E(s0, h0 + 1.4, o), X.n, B.EINS, B.uv('h6_z', 0, 1), B.uv('h6_z', 1, 1), B.uv('h6_z', 1, 0), B.uv('h6_z', 0, 0)); }; bahn(w, a, e, 0.012); bahn(n, w.l - e, w.l - a, 0.012); } K.hindLinie([R[i][0], 0, R[i][1]], [R[i + 1][0], 0, R[i + 1][1]], 0.07, Math.min(ya, yb) - 0.4, Math.max(ya, yb) + 1.42, 1); } }
    // Hof zwischen 76a und 76: niedrige Mauer mit Geländer, dunkler Asphalt, zwei Müllbehälter
    { const a = [-221.1, -57.85], b = [-221.5, -52.6], c = [-223.7, -52.35], h = 0.3, S = farbe('#b9bdb8'); T.mauer(b, a, 0.18, Hb(...b) - 0.6, Hb(...a) + h, 'beton', farbe('#7d7a68')); T.mauer(c, b, 0.18, Hb(...c) - 0.6, Hb(...a) + h, 'beton', farbe('#7d7a68')); const y = Hb(...a) + h; B.gelaender([[a[0] - 0.09, y, a[1] + 0.1], [b[0] - 0.09, y, b[1]], [c[0], y, c[1] - 0.09]], 0.95, S, { stab: 0, riegel: [0.5], pfosten: 1.9, rad: 0.022 }); }
    B.boden('asphalt', [[-221.25, -58.3], [-219.0, -60.8], [-225.35, -61.05], [-225.25, -58.9], [-226.0, -57.0], [-225.2, -56.5], [-223.75, -52.3], [-221.6, -52.5]], { lift: 0.045, col: farbe('#6f7074') });
    for (const [x, z, w, dk] of [[-224.15, -55.35, 1.24, '#2f5a48'], [-224.6, -56.95, 1.24, '#e2c52f']]) { const t = [0.32, 0.947], y = Hb(x, z) + 0.05, KO = farbe('#33363b'), q = (a, c) => [x + t[0] * a - t[1] * c, z + t[1] * a + t[0] * c]; K.box(x, y + 0.16, z, w * 0.94, 0.88, 0.86, ...t, KO); K.box(x, y + 1.0, z, w * 1.04, 0.07, 1.0, ...t, dunkler(KO, 1.1)); K.box(x, y + 1.07, z, w * 0.98, 0.1, 0.92, ...t, farbe(dk)); K.box(x, y + 1.17, z, w * 0.86, 0.05, 0.6, ...t, farbe(dk)); for (const [a, c] of [[-0.48, -0.34], [0.48, -0.34], [0.48, 0.34], [-0.48, 0.34]]) { const p = q(a, c); K.stange([p[0], y + 0.08, p[1]], [p[0] + 0.05, y + 0.08, p[1]], 0.08, farbe('#1f2123'), { n: 9 }); } K._ring([q(-w / 2, -0.45), q(w / 2, -0.45), q(w / 2, 0.45), q(-w / 2, 0.45)], y - 0.2, y + 1.2, 1); }
    // Gartenschlauch am Erker
    { const [x, z] = X(6.38, 0.35), y = Hb(x, z) + 0.12; for (const h of [0, 0.03, 0.06]) K.zug(Array.from({ length: 15 }, (_, i) => { const w = i / 14 * Math.PI * 2; return [x + Math.cos(w) * 0.19, y + h, z + Math.sin(w) * 0.15]; }), 0.013, farbe('#c9683c'), { n: 5 }); }
  },
};
