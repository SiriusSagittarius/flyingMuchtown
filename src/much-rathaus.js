/**
 * Rathaus Hauptstraße 57: Hof mit Haupteingang (blaues Glasdach), Nebeneingang, Mansarddach, dazu der flache Anbau an der Zanderstraße mit den
 * Leihrädern davor. Nach Svens Bildern vom 26.12.2026 und dem Luftbild; Maße geschätzt, Nord- und Ostseite im gleichen Muster ergänzt.
 * Altbau an der Hauptstraße (Fassade mit „Rathaus“) nach Svens Abendfoto, West- und Ostseite im gleichen Muster ergänzt.
 */
import { farbe, wand, finde, xz, begraben, linieWeg, ohneGaube } from './much-strasse.js?v=3';
import { ADVENT } from './much-nord.js?v=4';
import { seite, schrift } from './much-lindenteile.js?v=4';
import { loch, sprossen, stufen, griff } from './much-nord37.js?v=9';

const WS = farbe('#f4f4f1'), RA = farbe('#f7f7f4'), BL = farbe('#1f7fb0'), DA = farbe('#50535c'), GL = farbe('#c3d6de'), SO = farbe('#8d8a84'), BE = farbe('#c9b8a2'), GR = farbe('#9aa0a5'), TE = farbe('#1d7f78'), SW = farbe('#26282b');
const YM = 15.35, YT = 18.17, FB = 10.1, FE = 9.86;
const Y0 = 9.3, YK = 18.2;                                            // Altbau: Oberkante Sockel, Oberkante Gesims
let S, W, N, O, C, E, AV;
export const rathaus = {
  name: 'Rathaus', nord: true,
  felder: { rh_f: [1.2, 1.4, 80], rh_g: [1.35, 1.75, 90], rh_t: [1.1, 2.2, 70], ra_u: [1.1, 2.2, 90], ra_o: [1.1, 1.9, 90], ra_d: [1.65, 3.3, 80], ra_s: [2.1, 0.5, 110], rh_e: [8.9, 2.3, 60], rh_k: [1.2, 0.75, 70], rh_p: [0.5, 1.0, 120], rh_s: [0.62, 2.25, 130], rh_r: [0.42, 0.24, 120] },
  malen(feld) {
    feld('rh_f', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f7f7f4', d: 0.09, glas: ['#5f7078', '#2f373b'] })); feld('rh_k', (p, b, h) => p.fenster(0, 0, b, h, { f: '#f7f7f4', d: 0.07, glas: ['#8a979c', '#5a666b'] }));
    feld('rh_g', (p, b, h) => { p.R(0, 0, b, h, '#33353b'); p.O(b / 2, 0.42, 0.56, 0.26, '#f7f7f4'); p.R(b / 2 - 0.56, 0.42, 1.12, h - 0.5, '#f7f7f4'); p.O(b / 2, 0.44, 0.45, 0.18, '#61727a'); p.G(b / 2 - 0.45, 0.44, 0.9, h - 0.64, '#61727a', '#343d42'); p.R(b / 2 - 0.45, 0.55, 0.9, 0.05, '#f7f7f4'); });
    feld('rh_t', (p, b, h) => { p.R(0, 0, b, h, '#e8e6e0'); p.G(0.12, 0.12, b - 0.24, 0.92, '#8d9a7c', '#6f7b62'); p.G(0.12, 1.14, b - 0.24, h - 1.24, '#7d8a6c', '#59644f'); p.R(0.18, 0.2, 0.3, 0.2, '#e6e6df'); });
    const alt = (hoch) => (p, b, h) => {                                 // Fenster mit Oberlicht unter dem Bogen, zwei Flügel, unten ein Riegel
      p.fenster(0, 0, b, h, { f: '#f4f3ef', d: 0.09, fl: 2, ober: hoch, glas: ['#59656c', '#2b3237'], stoff: 'halb' }); p.R(0.09, h - 0.42, b - 0.18, 0.05, '#f4f3ef');
      if (ADVENT) { for (let i = 0; i < 7; i++) { const a = Math.PI * i / 6, x = b / 2 - Math.cos(a) * 0.24, y = h - 0.13 - Math.sin(a) * 0.17; p.O(x, y, 0.035, 0.035, 'rgba(255,190,90,0.55)'); p.O(x, y, 0.016, 0.016, '#fff0c4'); } p.R(b / 2 - 0.26, h - 0.12, 0.52, 0.03, '#8a5a32'); }
    }; feld('ra_u', alt(0.5)); feld('ra_o', alt(0.42));
    feld('ra_d', (p, b, h) => { p.R(0, 0, b, h, '#efeeea'); p.glas(0.1, 0.08, b - 0.2, 0.84, '#4a4e58', '#2c2f37'); p.O(b / 2, 0.58, 0.15, 0.15, '#d9dade'); p.O(b / 2, 0.58, 0.1, 0.1, '#8b8f98'); p.R(0, 0.96, b, 0.1, '#dcdad4'); p.R(0.4, 1.1, 0.02, h - 1.1, '#b9b6ae'); p.R(b - 0.16, 1.1, 0.02, h - 1.1, '#b9b6ae');
      for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) p.G(0.5 + i * 0.235, 1.26 + k * 0.38, 0.19, 0.31, '#6a7378', '#3d454a'); p.O(0.31, 2.2, 0.03, 0.03, '#6a6a66'); p.R(0, h - 0.06, b, 0.06, '#cfccc4'); });
    feld('ra_s', (p, b, h) => { p.leer(0, 0, b, h); p.T('Rathaus', b / 2, h / 2, 0.36, b - 0.06, '#33343a', '700 {}px Arial, Helvetica, sans-serif'); });
    feld('rh_e', (p, b, h) => { p.G(0, 0, b, h, '#4f6468', '#7f8c8a'); p.R(0, h * 0.86, b, h * 0.14, '#9a938a'); for (let i = 0; i < 7; i++) p.O(0.7 + i * 1.25, 0.2, 0.2, 0.05, '#fff6da'); p.R(2.4, 1.3, 1.3, 0.75, '#a98a60'); p.R(2.35, 1.25, 1.4, 0.06, '#cdb48c'); p.R(4.3, 0.6, 0.9, 1.35, '#5a6a70'); for (let i = 0; i < 16; i++) p.O(7.0 + (i * 7 % 10) * 0.15, 1.1 + (i * 3 % 7) * 0.12, 0.17, 0.13, i % 2 ? '#3f6f43' : '#558a55'); for (let i = 0; i < 8; i++) p.O(0.35 + (i * 3 % 5) * 0.12, 1.4 + (i % 4) * 0.13, 0.14, 0.11, '#4a7a4a'); for (const x of [1.2, 4.0, 6.6]) p.V([[x, 0], [x + 0.4, 0], [x - 0.3, h], [x - 0.8, h]], 'rgba(215,232,240,0.12)'); });
    feld('rh_p', (p, b, h) => { p.R(0, 0, b, h, '#e9eaea'); p.R(0.02, 0.02, b - 0.04, 0.5, '#1f5fae'); schrift(p, 'P', b / 2, 0.42, 0.46, 0.4, '#fff', '700 {}px Arial, sans-serif'); p.R(0.02, 0.56, b - 0.04, 0.2, '#f8f8f6'); p.R(0.08, 0.61, 0.34, 0.03, '#333'); p.R(0.08, 0.68, 0.26, 0.03, '#333'); p.R(0.02, 0.79, b - 0.04, 0.18, '#1f5fae'); p.O(b / 2, 0.88, 0.05, 0.05, '#fff'); });
    feld('rh_s', (p, b, h) => { p.leer(0, 0, b, h); p.O(b / 2, 0.31, 0.31, 0.31, '#f6f7f6'); p.R(0, 0.31, b, 1.05, '#f6f7f6'); p.R(0, 1.36, b, h - 1.36, '#1d7f78'); p.R(0, 1.34, b, 0.04, '#e0a83a'); schrift(p, 'RSVG', 0.26, 0.36, 0.17, 0.42, '#25282a', '800 {}px Arial, sans-serif'); schrift(p, 'BIKE', 0.4, 0.51, 0.15, 0.36, '#1d7f78', '800 {}px Arial, sans-serif'); p.R(0.08, 0.62, 0.24, 0.05, '#25282a'); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { p.R(0.07 + i * 0.125, 0.76 + j * 0.18, 0.09, 0.07, '#8b9296'); p.R(0.07 + i * 0.125, 0.85 + j * 0.18, 0.1, 0.02, '#b5babc'); } p.R(0.09, 1.46, 0.44, 0.34, '#f6f7f6'); schrift(p, 'Much', b / 2, 1.67, 0.17, 0.36, '#3f8f45', 'italic 700 {}px Georgia, serif'); });
    feld('rh_r', (p, b, h) => { p.R(0, 0, b, h, '#f3f5f4'); p.V([[0, h], [0, 0.17], [b, 0.12], [b, h]], '#1d7f78'); schrift(p, 'RSVG', 0.2, 0.12, 0.11, 0.34, '#25282a', '800 {}px Arial, sans-serif'); });
  },
  umbauen(h, gauben) {
    const b = finde(h, 'TjtH'), c = finde(h, 'Uq2w'); if (!b) return false; const o = (l) => [[0, YT], [l, YT]];
    S = seite(b, [-12.5, -109.42], [7.04, -108.23], o(19.58)); W = seite(b, [-11.98, -118.54], [-12.5, -109.42], o(9.13)); N = seite(b, [15.9, -116.85], [-11.98, -118.54], o(27.93)); O = seite(b, [15.01, -101.12], [15.9, -116.85], o(15.75)); C = seite(b, [7.04, -108.23], [6.55, -99.16], o(9.08));
    E = wand([1.18, -108.54], [0.69, -99.48]); if (c) { begraben(c); c.r = []; }
    // Altbau: Straßenseite mit Mittelteil, West- und Ostwand, vorderes Dach
    AV = [[[0.13, -88.36], [5.97, -88.02]], [[5.96, -87.88], [9.42, -87.68]], [[9.43, -87.81], [15.27, -87.46]], [[5.97, -88.02], [5.96, -87.88]], [[9.42, -87.68], [9.43, -87.81]], [[0.69, -99.48], [0.13, -88.36]], [[15.27, -87.46], [15.86, -98.66]]].map(([p, q]) => { linieWeg(b, p, q); return wand(p, q); });
    b.r = b.r.filter((p) => { for (let i = 2; i < p.length; i += 3) if (p[i] < -99.5) return true; const hat = (x, z) => { for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - x) < 0.02 && Math.abs(p[i + 2] - z) < 0.02) return true; return false; }; return !(hat(0.13, -88.36) || hat(15.27, -87.46) || hat(7.79, -89.65) || hat(7.74, -88.65)); });
    ohneGaube(gauben && { haus: gauben.haus }, b); return b;
  },
  bauen(B) {
    const { K, AUF } = B, f = (m, y0, y1, bild = 'rh_f', b = 1.2) => ({ q: [m - b / 2, m + b / 2, y0, y1], bild, tief: 0.14, col: WS, bank: { col: RA, vor: 0.07, dick: 0.05, ueber: 0.05 } });
    const reihe = (n, l, r = 1.6) => Array.from({ length: n }, (_, i) => r + i * (l - 2 * r) / (n - 1)), eg = (m) => f(m, 10.95, 12.3), og = (m) => f(m, 13.25, 14.65), HOF = [1.7, 5.1, 8.5, 11.9, 15.2];
    // Wände und Mansarde: unten s-Überstand an Außenecken (+), Innenecken (-)
    const mansarde = (X, e0, e1, gauben) => {
      const u = 0.42; B.schraege('schiefer', [X.E(-e0 * u, YM, u), X.E(X.l + e1 * u, YM, u), X.E(X.l, YT + 0.04, 0.03), X.E(0, YT + 0.04, 0.03)], DA, { unten: RA, tief: 0.05 }); B.kasten(X, -Math.max(0, e0) * u, X.l + Math.max(0, e1) * u, YM - 0.14, YM, 0, u + 0.02, RA); B.rinne(X.E(-e0 * u, YM, u + 0.08), X.E(X.l + e1 * u, YM, u + 0.08), 0.07, GR);
      for (const m of gauben) { B.kasten(X, m - 0.675, m + 0.675, YM + 0.3, YM + 2.05, -0.1, 0.52, farbe('#3c3e45')); B.tafel(X, 'rh_g', m - 0.675, m + 0.675, YM + 0.3, YM + 2.05, 0.526); B.kasten(X, m - 0.76, m + 0.76, YM + 2.05, YM + 2.13, -0.1, 0.62, farbe('#33353b')); }
    };
    const T = [4.55, 5.65, FB, FB + 2.2];
    B.mauer('putz', S, [0, S.l, 8.3, YM], WS, [...HOF.filter((m) => m !== 5.1 && m < 13).map(eg), ...HOF.map(og), loch(...T, 'rh_t', 0.3, WS)]); mansarde(S, 1, -1, [1.7, 5.3, 8.6, 11.9, 15.2]);
    B.mauer('putz', W, [0, W.l, 8.3, YM], WS, [2.2, 5.0, 7.7].map((m) => f(m, 13.55, 14.65))); mansarde(W, 1, 1, [2.6, 6.5]);
    B.mauer('putz', N, [0, N.l, 7.3, YM], WS, [...reihe(8, N.l, 2).map(eg), ...reihe(8, N.l, 2).map(og)]); mansarde(N, 1, 1, reihe(8, N.l, 2)); B.mauer('putz', O, [0, O.l, 7.3, YM], WS, [...reihe(5, O.l).map(eg), ...reihe(5, O.l).map(og)]); mansarde(O, 0, 1, reihe(5, O.l)); for (const X of [N, O]) B.kasten(X, 0, X.l, 7.3, 9.75, 0, 0.03, SO);
    B.mauer('putz', C, [0, C.l, 8.3, YM], WS, [1.9, 4.6, 7.2].map((m) => f(m, 13.35, 14.65, 'rh_f', 1.6))); mansarde(C, -1, 0, [2.7, 6.0]);

    // Bogendach aus Glas mit blauem Gestell: s0…s1 breit, o0…o1 tief, Fuß bei y, Stich h
    const bogen = (X, s0, s1, tief, y, h, posten, unten) => {
      const m = (s0 + s1) / 2, r = (s1 - s0) / 2, n = 10, p = (i, dy = 0, k = 1) => { const a = Math.PI * (1 - i / n); return [m + r * Math.cos(a), y + h * k * Math.sin(a) + dy]; };
      for (let i = 0; i < n; i++) { const [a, u] = p(i), [e, v] = p(i + 1); B.schraege('K', [X.E(a, u, 0), X.E(a, u, tief), X.E(e, v, tief), X.E(e, v, 0)], GL, { unten: farbe('#a9c0ca'), tief: 0.03, fest: false }); for (const o of [0.05, tief / 2, tief]) K.balken(X.E(a, u, o), X.E(e, v, o), 0.07, 0.09, BL); const [c, w] = p(i, -0.02, 0.72), [d, z] = p(i + 1, -0.02, 0.72); K.balken(X.E(c, w, tief), X.E(d, z, tief), 0.05, 0.06, BL); }
      for (const i of [2, 4, 5, 6, 8]) { const [a, u] = p(i); K.balken(X.E(a, u + 0.02, 0), X.E(a, u + 0.02, tief), 0.05, 0.06, BL); const [c, w] = p(i, -0.02, 0.72); K.balken(X.E(a, u, tief), X.E(c, w, tief), 0.04, 0.04, BL); }
      for (const s of [s0, s1]) K.balken(X.E(s, y, 0), X.E(s, y, tief + 0.05), 0.12, 0.16, BL); for (const s of [s0 + 0.08, s1 - 0.08]) { const [x, z] = xz(X, s, posten), g = unten ?? B.Hb(x, z) - 0.1; K.box(x, g, z, 0.17, y - g, 0.17, 1, 0, BL); K._ring([[x - 0.1, z - 0.1], [x + 0.1, z - 0.1], [x + 0.1, z + 0.1], [x - 0.1, z + 0.1]], g, y, 1); }
    };
    // Haupteingang: niedriger Glasbau im Hof
    { const q = [0.08, E.l - 0.08, FE, 12.1], st = [1.0, 2.05, 3.15, 4.3, 5.45, 6.55, 7.35, 8.15]; B.mauer('putz', E, [0, E.l, 8.3, 12.7], BL, [loch(...q, 'rh_e', 0.5, BL)]); sprossen(B, E, q, { s: st, y: [11.75], col: BL, b: 0.09, o: -0.05 }); B.kasten(E, 6.55, E.l - 0.1, FE + 0.75, FE + 0.83, -0.12, -0.05, BL); for (const s of [4.15, 4.45]) griff(B, E, s, FE + 0.85, -0.04); B.kasten(E, 0, E.l, 12.1, 12.45, 0, 0.12, BL); B.kasten(E, 0, E.l, 12.45, 12.72, 0, 0.18, farbe('#3c4046'));
      B.platte('beton', [[1.18, -108.54], [7.04, -108.23], [6.55, -99.16], [0.69, -99.48]], 12.72, AUF, farbe('#8c8f90'), true); stufen(B, E, 1.6, 7.0, [[-0.05, 1.3, FE]], 8.6, farbe('#a9a59c')); bogen(E, 1.7, 6.95, 2.3, 12.0, 1.3, 2.2); B.kasten(E, 6.72, 7.02, 10.5, 11.1, 2.3, 2.5, BL); }
    // Altbau
    { const [L, M, R, ml, mr, WE, OS] = AV, BR = farbe('#5b4d46'), KA = farbe('#f3f0ea'), G0 = Math.min(...[1, 7.5, 14].map((x) => B.Hb(x, -86.5)));
      const u = (m) => ({ q: [m - 0.55, m + 0.55, Y0 + 0.87, Y0 + 3.07], bild: 'ra_u', tief: 0.18, bogen: 0.16, col: RA, bank: { col: KA, vor: 0.09, dick: 0.07, ueber: 0.09 }, fasche: { b: 0.13, v: 0.05, col: KA, ohne: [0, 1, 10, 11] } });
      const o = (m) => ({ ...u(m), q: [m - 0.55, m + 0.55, Y0 + 4.85, Y0 + 6.75], bild: 'ra_o' });
      const seiten = [[L, [2.45, 4.1]], [R, [1.75, 3.4]], [WE, [1.6, 4.2, 6.9, 9.5]], [OS, [1.6, 4.2, 6.9, 9.5]]];
      for (const [X, m] of seiten) B.mauer('anstrich', X, [0, X.l, Y0, YK], WS, [...m.map(u), ...m.map(o)]);
      const mi = M.l / 2, tuer = { q: [mi - 0.825, mi + 0.825, Y0, Y0 + 3.3], bild: 'ra_d', tief: 0.35, bogen: 0.2, col: RA, boden: BR, fasche: { b: 0.14, v: 0.05, col: KA, ohne: [0] } };
      B.mauer('anstrich', M, [0, M.l, Y0, YK], WS, [tuer, o(mi)]); for (const X of [ml, mr]) B.mauer('anstrich', X, [0, X.l, 7, YK], WS, []);
      B.tafel(M, 'ra_s', mi - 1.05, mi + 1.05, Y0 + 3.85, Y0 + 4.35, 0.03);
      for (const s of [0.42, M.l - 0.42]) { B.kasten(M, s - 0.07, s + 0.07, Y0 + 1.72, Y0 + 2.0, 0, 0.15, farbe('#d8d6cf')); B.kasten(M, s - 0.05, s + 0.05, Y0 + 2.0, Y0 + 2.02, 0.02, 0.13, farbe('#fff3cf')); }
      for (const X of [L, M, R, WE, OS]) {                                // Sockel, Band, Kragsteine, Gesims
        B.mauer('bruchstein', X, [0, X.l, 7, Y0], BR, [], { o: 0.06 }); B.kasten(X, 0, X.l, Y0 - 0.06, Y0, 0, 0.1, BR);
        B.kasten(X, 0, X.l, 16.92, 17.0, 0, 0.06, KA); const n = Math.round(X.l / 0.62); for (let i = 0; i < n; i++) { const s = (i + 0.5) * X.l / n; B.kasten(X, s - 0.09, s + 0.09, 17.5, 17.8, 0, 0.26, KA); }
        const e = X === M ? 0.02 : 0, l = X === L || X === OS ? 0.32 : e, q = X === R || X === WE ? 0.32 : e; B.kasten(X, -l, X.l + q, 17.8, 17.96, 0, 0.32, KA); B.kasten(X, -l * 1.4, X.l + q * 1.4, 17.96, YK, 0, 0.45, KA);
      }
      const F = wand(L.a, R.b), a = F.E(-0.5, YK, 0.6), z = F.E(F.l + 0.5, YK, 0.6), fw = [4.87, 22.09, -93.67], fo = [12.22, 22.1, -93.25], nw = WE.E(0, YK, 0.5), no = OS.E(OS.l, YK, 0.5), dach = { unten: KA, tief: 0.05 };
      B.schraege('schiefer', [a, z, fo, fw], DA, dach); B.schraege('schiefer', [nw, a, fw], DA, dach); B.schraege('schiefer', [nw, fw, [0.69, 18.17, -99.48]], DA, dach); B.schraege('schiefer', [z, no, fo], DA, dach); B.schraege('schiefer', [no, [15.86, 18.17, -98.66], fo], DA, dach);
      for (const [p, q] of [[a, z], [nw, a], [z, no]]) B.rinne(p, q, 0.07, GR); for (const [p, q] of [[a, fw], [z, fo], [fw, fo]]) K.stange(p, q, 0.06, DA, { n: 6 });
      B.kasten(L, 0.1, 0.2, Y0 - 0.9, 17.8, 0.06, 0.16, GR);
      // Freitreppe über den ganzen Mittelteil, zwei Handläufe
      { const n = Math.max(2, Math.round((Y0 - G0) / 0.165)), st = []; for (let i = 0; i < n; i++) st.push([i ? 1.1 + (i - 1) * 0.31 : -0.05, 1.1 + i * 0.31, Y0 - i * (Y0 - G0) / n]); stufen(B, M, mi - 2.55, mi + 2.55, st, 7, farbe('#6b5f58'));
        const e = 1.1 + (n - 1) * 0.31; for (const s of [mi - 2.35, mi + 2.35]) { const p = M.E(s, Y0 + 0.9, 0.12), q = M.E(s, Y0 + 0.9, 1.0), t = M.E(s, G0 + 0.95, e); K.stange(p, q, 0.022, SW, { n: 6 }); K.stange(q, t, 0.022, SW, { n: 6 }); K.stange(M.E(s, Y0, 1.0), q, 0.02, SW, { n: 6 }); K.stange(M.E(s, G0, e), t, 0.02, SW, { n: 6 }); } }
      // zwei schmale Säulenbüsche links
      for (const [s, h] of [[0.75, 1.9], [2.35, 1.6]]) { const [x, z] = xz(L, s, 0.75), y = B.Hb(x, z); K.box(x, y - 0.05, z, 0.5, 0.4, 0.5, 1, 0, farbe('#6a5a50')); for (let i = 0; i < 4; i++) B.strauch(x, y + 0.5 + i * h / 4, z, 0.27 - i * 0.05, 0.34, 0.27 - i * 0.05, i % 2 ? '#4d6b35' : '#58763c', { g: 0.13, dichte: 30 }); }
      // Funkmast und Antenne hinter dem First
      { const x = 7.3, z = -93.7; K.stange([x, 21.6, z], [x, 29.2, z], 0.075, GR, { n: 8 }); for (let y = 22.7; y < 29; y += 0.75) K.stange([x, y, z], [x + 0.62, y - 0.03, z], 0.022, GR, { n: 5 }); for (const [p, q] of [[-0.32, 0], [0.32, 0], [0, 0.32]]) K.box(x + p, 23.3, z + q, 0.16, 0.75, 0.14, 1, 0, SW); K.stange([x - 0.34, 23.7, z], [x + 0.34, 23.7, z], 0.03, SW, { n: 5 }); K.stange([8.5, 21.8, -93.6], [8.5, 25.8, -93.6], 0.03, GR, { n: 6 }); }
      // Weihnachtsbaum mit Lichtern auf der Wiese
      if (ADVENT) { const x = 12, z = -78.3, y = B.Hb(x, z), H = 6.3, gr = ['#23421f', '#2b4d26', '#1f3a1d']; K.stange([x, y - 0.2, z], [x, y + H - 0.4, z], 0.09, farbe('#4a3526'), { n: 7 }); K._ring([[x - 0.35, z - 0.35], [x + 0.35, z - 0.35], [x + 0.35, z + 0.35], [x - 0.35, z + 0.35]], y, y + 3, 1);
        const ra = (t) => 1.75 * (1 - t) ** 0.85 + 0.08; for (let i = 0; i < 13; i++) { const t = i / 13; B.strauch(x, y + 0.45 + t * (H - 0.6), z, ra(t), 0.42, ra(t), gr[i % 3], { g: 0.2, dichte: 26 }); }
        for (let i = 0; i < 64; i++) { const t = (i + 0.5) / 64, w = i * 2.4, q = ra(t) + 0.06; K.box(x + Math.cos(w) * q, y + 0.4 + t * (H - 0.5), z + Math.sin(w) * q, 0.085, 0.085, 0.085, 1, 0, farbe('#fff2c4')); } }
    }
    // Nebeneingang im linken Flügel
    { const TR = farbe('#8b6f62'), rund = (r, t) => Array.from({ length: 17 }, (_, i) => { const a = Math.PI * i / 16; return xz(S, 5.1 + r * Math.cos(a), -0.05 + t * Math.sin(a)); });
      for (let i = 0; i < 4; i++) B.stufe(rund(1.55 + i * 0.32, 1.9 + i * 0.32), FB - i * 0.16, 8.6, i % 2 ? farbe('#7d6256') : TR, { stoff: 'beton' });
      bogen(S, 4.0, 6.2, 1.65, 12.42, 0.8, 1.45, FB); B.kasten(S, 0, S.l, 12.78, 12.82, 0, 0.025, farbe('#b9b7b0'));
      { const [x, z] = xz(S, 4.2, 0.12); K.box(x, 12.0, z, 0.2, 0.24, 0.2, 1, 0, farbe('#fff1c8')); }
      { const g = B.Hb(...xz(S, 2.2, 1.5)), GN = farbe('#33453f'); for (const s of [2.05, 2.35]) K.stange(S.E(s, g - 0.1, 1.5), S.E(s, g + 1.15, 1.5), 0.03, GN, { n: 6 }); B.kasten(S, 2.08, 2.32, g + 0.62, g + 1.3, 1.48, 1.52, GN); } griff(B, S, T[1] - 0.2, FB + 0.85, -0.27); }
    // Kletterpflanzen und Büsche am linken Flügel
    { const gr = ['#4d7a3a', '#5d8a45', '#456f38', '#6b9650']; let i = 0; for (const [s, h, b] of [[0.55, 2.6, 0.42], [3.0, 2.5, 0.5], [7.2, 2.4, 0.4], [10.2, 2.7, 0.55], [13.2, 2.4, 0.4]]) for (let y = 9.7; y < 9.7 + h; y += 0.45) { const [x, z] = xz(S, s + (i % 3 - 1) * 0.1, 0.12); B.strauch(x, y, z, b * (0.85 + (i % 4) * 0.08), 0.36, 0.2, gr[i++ % 4], { g: 0.16, dichte: 26 }); } for (const [s, o, r] of [[7.6, 0.8, 0.55], [8.7, 0.9, 0.7], [9.9, 0.85, 0.6], [11.0, 0.9, 0.75], [12.2, 0.8, 0.6], [1.2, 0.7, 0.45], [2.4, 0.7, 0.5]]) { const [x, z] = xz(S, s, o); B.strauch(x, B.Hb(x, z) + r * 0.75, z, r, r * 0.8, r * 0.8, gr[i++ % 4], { g: 0.18, dichte: 34 }); } }
    // Parkschild an der Ecke
    { const x = -13.4, z = -108.3, g = B.Hb(x, z), X = wand([x - 0.02, z - 0.25], [x - 0.02, z + 0.25]); K.stange([x, g - 0.1, z], [x, g + 2.75, z], 0.03, GR, { n: 8 }); B.kasten(X, 0, 0.5, g + 1.7, g + 2.7, 0.02, 0.04, GR); B.tafel(X, 'rh_p', 0, 0.5, g + 1.7, g + 2.7, 0.045); }

    // flacher Anbau an der Zanderstraße: oben vorstehend, Fensterband, Kiesstreifen
    const Q = wand(xz(W, -0.3, 2.9), xz(W, 8.0, 2.9)), Y1 = 11.85, Y2 = 13.05; B.mauer('putz', Q, [0, Q.l, 8.6, Y1], WS, [1.4, 3.9, 6.6].map((m) => f(m, 11.0, 11.75, 'rh_k')));
    for (const X of [wand(xz(W, 8.0, 2.9), xz(W, 8.0, 0)), wand(xz(W, -0.3, 0), xz(W, -0.3, 2.9))]) B.mauer('putz', X, [0, X.l, 8.6, Y1], WS, []); { const p = [[-0.4, 3.3], [8.1, 3.3], [8.1, 0], [-0.4, 0]].map(([s, o]) => xz(W, s, o)); p.forEach((a, i) => { if (i !== 2) { const X = wand(...(i === 0 ? [a, p[1]] : i === 1 ? [a, p[2]] : [a, p[0]])); B.mauer('putz', X, [0, X.l, Y1, Y2], WS, [], { fest: false }); } }); K.quad(...p.map(([x, z]) => [x, Y1, z]), [0, -1, 0], RA); B.platte('beton', p, Y2, AUF, farbe('#5b5e62'), true); K._ring(p, 8.6, Y2, 1); B.kasten(W, -0.43, 8.13, Y2 - 0.02, Y2 + 0.07, 3.24, 3.34, DA); }
    B.kasten(Q, 0, Q.l, 9.3, 9.63, 0, 0.45, farbe('#8f8d88'));

    // Leihräder: Säule und acht Räder schräg vor der Wand
    const PF = Math.max(...[0, 2, 4, 6, 8].flatMap((s) => [0.6, 1.4, 2.2].map((o) => B.Hb(...xz(Q, s, o))))) + 0.18; B.stufe([[-0.1, 0.4], [8.6, 0.4], [8.6, 2.35], [-0.1, 2.35]].map(([s, o]) => xz(Q, s, o)), PF, 8.9, farbe('#9b9a96'), { stoff: 'beton' });
    { const [x, z] = xz(Q, 8.0, 1.25), g = PF, V = wand([x - 0.31, z + 0.14], [x + 0.31, z + 0.14]), H = wand([x + 0.31, z - 0.14], [x - 0.31, z - 0.14]); B.kasten(V, -0.15, 0.77, g - 0.1, g + 0.05, -0.75, 0.3, farbe('#cbbfae'));
      for (const [a, e, u, h] of [[0, 0.62, 0.05, 1.98], [0.04, 0.58, 1.98, 2.1], [0.12, 0.5, 2.1, 2.2], [0.22, 0.4, 2.2, 2.25]]) B.kasten(V, a, e, g + u, g + h, -0.28, 0, h < 2 ? GR : farbe('#d9dcdd')); for (const X of [V, H]) B.tafel(X, 'rh_s', 0, 0.62, g + 0.05, g + 2.3, 0.008);
      const rad = (s) => { const [ax, az] = xz(Q, s, 0.62), w = 0.5, d = [Q.n[0] * Math.cos(w) + Q.t[0] * Math.sin(w), Q.n[2] * Math.cos(w) + Q.t[2] * Math.sin(w)], b = PF, R = 0.34, P = (l, y, q = 0) => [ax + d[0] * l - d[1] * q, b + y, az + d[1] * l + d[0] * q], G = farbe('#aab2b6');   // l = 0 Vorderrad an der Wand, l = 1.1 Hinterrad
        for (const l of [0, 1.1]) { for (let i = 0; i < 14; i++) { const u = i * Math.PI / 7, v = u + Math.PI / 7; K.stange(P(l + R * Math.cos(u), R + R * Math.sin(u)), P(l + R * Math.cos(v), R + R * Math.sin(v)), 0.022, SW, { n: 4 }); } for (let i = 0; i < 4; i++) { const u = i * Math.PI / 4; K.stange(P(l + R * Math.cos(u), R + R * Math.sin(u)), P(l - R * Math.cos(u), R - R * Math.sin(u)), 0.004, G, { n: 3 }); } }
        const rohr = (p, q, r = 0.022) => K.stange(p, q, r, G, { n: 6 }); rohr(P(0, R), P(0.2, 0.85)); rohr(P(0.2, 0.85), P(0.25, 1.05)); rohr(P(0.18, 0.72), P(0.65, 0.33), 0.032); rohr(P(0.65, 0.33), P(0.78, 0.92)); rohr(P(0.65, 0.33), P(1.1, R)); rohr(P(0.74, 0.7), P(1.1, R), 0.014); rohr(P(0.25, 1.05, -0.3), P(0.25, 1.05, 0.3), 0.014); for (const k of [-1, 1]) K.stange(P(0.25, 1.05, k * 0.2), P(0.33, 1.05, k * 0.32), 0.02, SW, { n: 6 });
        K.balken(P(0.68, 0.94), P(0.94, 0.95), 0.15, 0.06, SW); K.balken(P(0.58, 0.3), P(0.72, 0.3), 0.1, 0.14, SW); K.stange(P(0.65, 0.3, -0.13), P(0.65, 0.3, 0.13), 0.015, SW, { n: 5 });
        for (const q of [0.05, -0.05]) for (const [l0, y0, l1, y1] of [[0.86, 0.5, 1.5, 0.5]]) { const p = [P(l0, y0, q), P(l1, y1 - 0.12, q), P(l1 - 0.08, 0.68, q), P(l0 + 0.05, 0.74, q)], n = [-d[1] * Math.sign(q), 0, d[0] * Math.sign(q)]; K.quad(...(q > 0 ? p : [...p].reverse()), n, TE); const t = [P(l0 + 0.06, 0.6, q * 1.1), P(l1 - 0.12, 0.56, q * 1.1), P(l1 - 0.12, 0.66, q * 1.1), P(l0 + 0.08, 0.71, q * 1.1)]; K.quad(...(q > 0 ? t : [...t].reverse()), n, RA); }
        for (const [y, r] of [[0.82, 0.1], [0.92, 0.13], [1.02, 0.15]]) { const c = [P(0.02 - r, y, -r), P(0.02 + r, y, -r), P(0.02 + r, y, r), P(0.02 - r, y, r)]; c.forEach((a, i) => K.stange(a, c[(i + 1) % 4], 0.008, SW, { n: 4 })); } for (const [q, l] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.stange(P(0.02 + l * 0.1, 0.82, q * 0.1), P(0.02 + l * 0.15, 1.02, q * 0.15), 0.008, SW, { n: 4 }); };
      for (let i = 0; i < 8; i++) rad(0.9 + i * 0.78); K._ring([[0.6, 0.3], [6.9, 0.3], [6.9, 1.9], [0.6, 1.9]].map(([s, o]) => xz(Q, s, o)), 9.3, 10.6, 1); }
  },
};
