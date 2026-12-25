/**
 * Gehweg an der Hauptstraße von Nr. 72 bis zum Kreisel, nach Svens Street-View-Bildern vom 24.12.2026: dunkle Platten bis an die Vorgärten, am Bordstein ein Streifen
 * kleines Pflaster, die Linden in ihren Baumscheiben mit Laub, das 30er-Schild vor 76a. Höhen und Bordsteine der Flächen stehen in buergersteige.json.
 * baumWeg: Bäume aus dem Luftbild ('x,z' wie in meta.json), an deren Stelle hier die schlanken Linden stehen.
 */
import { farbe } from './much-strasse.js?v=1';
import { garten } from './much-garten.js?v=1';

/** Linden: x, z, Breite der Baumscheibe, Höhe, Kronenradius (Größe aus dem Luftbild) */
const LINDEN = [[-162.6, -57.95, 1.3, 10.6, 2.9], [-172.3, -58.45, 1.3, 9.9, 2.6], [-232.2, -63.55, 1.7, 8.2, 2.2], [-238.0, -63.55, 2.2, 11.2, 3.3], [-245.8, -62.0, 2.2, 10.8, 3.2], [-255.1, -56.7, 2.0, 9.4, 2.8], [-260.25, -51.2, 2.0, 8.8, 2.6], [-264.6, -46.45, 2.3, 10.0, 2.9]];
export default {
  name: 'Gehweg Hauptstraße 72 bis 76', west: true, felder: { gw_30: [0.62, 0.62, 140], gw_30_r: [0.62, 0.62, 60], gw_l: [0.6, 0.42, 120], gw_l_r: [0.6, 0.42, 60] },
  baumWeg: ['-162,-57', '-172,-58', '-239,-64', '-247,-62', '-255,-57', '-260,-51', '-264,-46'],                 // dafür stehen hier die gezeichneten Linden
  malen(feld) {
    feld('gw_30', (p, b, h) => { p.leer(0, 0, b, h); p.O(b / 2, h / 2, 0.308, 0.308, '#c8262c'); p.O(b / 2, h / 2, 0.232, 0.232, '#f6f6f3'); p.T('30', b / 2, h / 2 + 0.005, 0.21, 0.31, '#17181a', '700 {}px Arial, Helvetica, sans-serif'); }); feld('gw_30_r', (p, b, h) => { p.leer(0, 0, b, h); p.O(b / 2, h / 2, 0.308, 0.308, '#ffffff'); });
    feld('gw_l', (p, b, h) => { p.R(0, 0, b, h, '#f6f6f3'); p.R(0.015, 0.015, b - 0.03, h - 0.03, '#1b1c1e'); p.R(0.03, 0.03, b - 0.06, h - 0.06, '#f6f6f3'); p.R(0.22, 0.09, 0.28, 0.17, '#1b1c1e'); p.V([[0.1, 0.26], [0.1, 0.19], [0.14, 0.13], [0.205, 0.13], [0.205, 0.26]], '#1b1c1e'); p.R(0.1, 0.25, 0.4, 0.03, '#1b1c1e'); for (const x of [0.16, 0.41]) { p.O(x, 0.3, 0.036, 0.036, '#1b1c1e'); p.O(x, 0.3, 0.014, 0.014, '#f6f6f3'); } }); feld('gw_l_r', (p, b, h) => p.R(0, 0, b, h, '#ffffff'));
  },
  umbauen: () => ({}),
  bauen(B, H) {
    const { K, r, Hb } = B, V = garten(B), PL = farbe('#92908a');
    /** Oberkante des Gehwegs; genau am Rand zählt der Nachbarpunkt, sonst fällt die Platte dort auf das Gelände und das helle Pflaster schaut durch */
    const HP = (x, z) => { const h = H(x, z); let m = Hb(x, z) - h; if (m < 0.05) for (const [a, b] of [[0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32], [0.55, 0.55], [-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55]]) m = Math.max(m, Hb(x + a, z + b) - H(x + a, z + b)); return h + m; };
    const platten = (rand, dreh, lift = 0.018) => B.boden('platten', rand, { lift, col: PL, dreh, H: HP });
    platten([[-160.05, -57.4], [-171.9, -57.7], [-172.0, -58.2], [-180.7, -58.2], [-182.3, -57.9], [-186.75, -58.7], [-192, -59.2], [-192, -62.05], [-183.47, -62.4], [-160.05, -61.1]], 0.05); platten([[-151.6, -56.95], [-160.05, -57.4], [-160.05, -61.1], [-153.4, -60.75], [-152.0, -60.3], [-150.9, -59.5], [-150.2, -58.4], [-150.0, -56.75]], 0.05);
    platten([[-192, -59.2], [-196.37, -59.55], [-199.17, -59.72], [-204.5, -60.0], [-209.7, -60.3], [-216.4, -60.92], [-222, -61.27], [-224, -61.32], [-224, -63.2], [-218.51, -63.0], [-211.56, -62.72], [-202.76, -62.37], [-193.61, -62.0], [-192, -62.05]], 0.05);
    platten([[-224, -61.32], [-229.2, -61.47], [-231.6, -61.42], [-235.55, -61.32], [-238.46, -61.17], [-240.9, -60.52], [-243.5, -59.97], [-246.0, -59.07], [-248.44, -57.42], [-249.5, -57.07], [-250.65, -56.0], [-250.65, -64.15], [-245.68, -64.07], [-224, -63.2]], 0.04);
    platten([[-250.65, -55.95], [-251.1, -55.5], [-258.35, -48.17], [-263.75, -42.97], [-267.55, -44.5], [-265.95, -46.92], [-264.2, -50.47], [-263.18, -53.2], [-262.5, -55.6], [-261.98, -56.99], [-261.25, -58.27], [-260.32, -59.42], [-258.4, -61.02], [-256.2, -63.11], [-255.12, -63.83], [-253.6, -64.52], [-252.16, -64.88], [-250.65, -64.97]], -0.785);
    platten([[-263.75, -42.97], [-262.45, -39.2], [-263.6, -37.45], [-268.55, -39.55], [-273.25, -32], [-277.0, -32], [-274.15, -35.55], [-267.55, -44.5]], -0.93, 0.04);                  // Ecke Zeithstraße
    // Baumscheiben: Erde, Laub, Einfassung
    const LAUB = ['#a86f3c', '#8d5a33', '#b98948', '#7a5236', '#c39a55'], blatt = (x, z, h = 0.05) => { const w = r() * 6.28, a = 0.045 + r() * 0.04, c = Math.cos(w) * a, s = Math.sin(w) * a, y = Hb(x, z) + h + r() * 0.012; K.quad([x - c, y, z - s], [x + s * 0.7, y + 0.012, z - c * 0.7], [x + c, y, z + s], [x - s * 0.7, y + 0.004, z + c * 0.7], [0, 1, 0], farbe(LAUB[r() * 5 | 0])); };
    LINDEN.forEach(([x, z, b, h, rad], i) => {
      const w = i < 5 ? 0.05 : -0.785, t = [Math.cos(w), Math.sin(w)], q = (a, c) => [x + t[0] * a - t[1] * c, z + t[1] * a + t[0] * c], e = b / 2, R = [q(-e, -e), q(e, -e), q(e, e), q(-e, e)]; V.erde(R, '#6b5444', 0.035);
      for (let k = 0; k < 90 * b; k++) { const u = (r() - 0.5) * b, v = (r() - 0.5) * b; if (Math.hypot(u, v) > 0.24) blatt(...q(u, v)); } for (let k = 0; k < 34; k++) { const a = r() * 6.28, d = e + r() * 1.3, p = [x + Math.cos(a) * d, z + Math.sin(a) * d]; if (Hb(...p) - Hb(x, z) < 0.12) blatt(...p, 0.03); }
      V.linde(x, z, { h, rad, stamm: 0.135 + 0.01 * (h - 8), frei: i < 2 ? 3.3 : 3.1 });
      if (i !== 2) V.staude(...q(0.32, 0.12), 0.17, 0.3, '#7fa045', null, { dichte: 26 });
    });
    for (let k = 0; k < 160; k++) blatt(-210 - r() * 28, -61.55 - r() * 0.5, 0.03); for (let k = 0; k < 90; k++) blatt(-160.5 - r() * 11, -57.75 - r() * 0.7, 0.03);
    // 30er-Schild mit Lkw-Zusatz vor 76a, beide Fahrtrichtungen lesen es von Osten
    V.zeichen(-213.0, -62.35, 0.25, -1, [['gw_30', 0.62, 0.62, 2.72], ['gw_l', 0.6, 0.42, 2.18]], { h: 3.05 });
  },
};
