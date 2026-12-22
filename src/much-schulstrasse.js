/**
 * Schulstraße 16–20 in Much: was in den LoD2-Gebäuden fehlt (Svens Street-View-Bilder und Luftbilder, 20.12.2026).
 *
 * - Einfahrt direkt östlich von Nr. 16 (nicht die Straße „Im Bonnenfeld“ daneben): zwei weiße Pfeiler aus
 *   Kalksandstein (links schmal, rechts ein breiter Mauerblock), an jedem hängt ein grüner Torflügel, beide nach
 *   innen offen; links daneben ein grauer Stromkasten.
 * - Grundstücksgrenze nach Svens Zeichnung (20.12.): grüne Doppelstabmattenzäune (2 m hoch) vom rechten Mauerblock
 *   gerade an der Schulstraße entlang bis auf Höhe der Westwand des Vorbaus von Nr. 20 (davor bis zum Carport bleibt der Weg zur
 *   Haustür frei); vom linken Pfeiler am Stromkasten vorbei um die Ecke an der Westseite von „Im Bonnenfeld“ bis hinter
 *   das hintere Haus; hinten (Svens Zeichnung 21.12., das Grundstück ist ringsum zu) um dessen Südseite herum und
 *   gerade durch bis zur Westgrenze. Hinter dem hinteren Haus kommt die Terrasse vom Erdgeschoss.
 *   Namen nach Sven: das hintere Haus (im LoD2 „16a“) ist Nr. 16b, der niedrige Bau zwischen Nr. 20 und Nr. 16
 *   (im LoD2 „16b“) gehört mit zu Nr. 16.
 * - Alles innerhalb der Zäune gehört zu Schulstraße 16–20 (Sven), auch der Streifen bis „Im Bonnenfeld“.
 * - Von der südlichen Ecke der Einbuchtung von Nr. 20 bis an die Ziegelmauer: grüner Zaun, nur 80 cm hoch.
 * - Neben der Einfahrt: grüner Zaun gleich östlich vom Stromkasten 6 m nach Süden, dann 2,2 m nach Osten; in der Ecke
 *   dahinter die Mülltonnen.
 * - Westgrenze: von der vorderen Carport-Ecke an der Ostkante des Carports entlang bis zur hinteren Grenze eine weiße
 *   Ziegelmauer 60 cm, darauf 5 cm schwarze Abdeckplatte und der grüne Zaun.
 * - Nr. 16, Giebel zur Einfahrt: Treppe mit 3 Stufen und Vordach vor der Doppelglastür (Tür und Fenster zeichnet
 *   much-houses.js). Genauso eine Treppe vor den zwei Türen von 16a zur Einfahrt (Sven, 22.12.).
 * - Pflaster (Sven, 22.12.): der Hof zwischen Nr. 16, 16a und den Zäunen grau (rote Linie), weiter zwischen den Häusern
 *   bis zur Tiefgaragenrampe und die Rampe hinunter bis ans Tor; an der Westseite von 16a Kleinpflaster von der
 *   Rampenmauer bis an den Zaun, 6 m breit (weiße Linie), und hinter dem ganzen Haus.
 * - Grauer Zaun, 60 cm, auf der Torwand der Tiefgarage und auf ihrer Stützwand zum Garten (Sven, 22.12.); oben bleibt
 *   die Einfahrt frei.
 * - Tiefgarage hinter Nr. 16: Blumenbeet an der Südwand, daneben die Rampe zwischen grauen Stützwänden hinunter zum
 *   Sektionaltor direkt an der Westecke von Nr. 16, dahinter Wiese bis zum Turm von Nr. 20. Das Gelände daneben wird
 *   eben (tiefgarageGelaende), in der Rampe nicht gezeichnet (tiefgarageLoch); Laufen und Fahren nehmen den Rampenboden
 *   (mitTiefgarage). Später die Zufahrt zu „Much Underground“
 *   (Svens Idee), deshalb hier nichts verbauen.
 * - Nr. 20: Einbaubalkone links und rechts neben der Einbuchtung (Boden, Decke, Rückwand mit Balkontür, weiße
 *   Seitenwand, Glasgeländer); den Ausschnitt in der Giebelwand macht nrw-level.js.
 * - Nr. 20: Glasbrüstung auf dem Vorbau (Balkon) und die weißen Seitenwände der Einbuchtung an der Eingangsseite
 *   (die Rückwand der Einbuchtung zeichnet much-houses.js).
 * - Carport neben Nr. 20: dunkle Holzblende rundum und Holzdecke unter dem Dach. Die Pfosten macht nrw-level.js aus
 *   dem LoD2-Carport, das Dach bleibt das aus den Gebäudedaten.
 *
 * buildSchulstrasse(H) → { group, obstacles }, H(x, z) = Geländehöhe.
 */
import * as THREE from 'three';
import { Teil } from './much-tankstelle.js?v=3';

// ---------- Lage (Spielkoordinaten: x = Osten, z = Süden) ----------
const STRASSE = [[-167.7, 107.6], [-130.3, 116.4]];    // Schulstraße (OSM-Weg 627638718) vor der Einfahrt
const TOR_MITTE = [-146.39, 119.29];   // Mitte der Durchfahrt: 6,5 m hinter der Straßenmitte, gut 3 m östlich von Nr. 16
const TOR_HALB = 2.75;                 // halbe Durchfahrt zwischen den Pfeilern
// Straßenzaun (Sven, 20.12.): gerade in Flucht der Toreinfahrt, parallel zur Straße, bis auf Höhe der Westwand des
// Vorbaus von Nr. 20 (so viele Meter westlich der Tormitte); bis zum Carport bleibt der Weg zur Haustür frei
const ZAUN_ENDE_S = 35.45;
// Zaun vom linken Torpfeiler (am Stromkasten vorbei) an der Schulstraße bis zur Ecke, dann an der Westseite von
// „Im Bonnenfeld“ (OSM-Weg 49832504), 3,5 m neben der Straßenmitte, bis neben Nr. 16a (Anfang am Pfeiler: unten)
const ZAUN_BONNENFELD = [[-135.44, 121.86], [-139.99, 138.33], [-143.45, 153.0]];
// Mauer mit Zaun: vordere Carport-Ecke (LoD2 DENW46AL1000UrHX), 0,15 m neben der Ostkante des Carports, bis zur
// hinteren Grenze; dazwischen und dem Zaun an der Straße bleibt der Weg zur Haustür frei
const ZAUN_MAUER = [[-184.79, 114.69], [-192.72, 148.83]];
// Zaun neben der Einfahrt (Svens Zeichnung von oben): zweigt gleich östlich vom Stromkasten vom Straßenzaun ab, 6 m nach
// Süden, dann 2,2 m nach Osten; in der Ecke dahinter (Ostseite) stehen die Mülltonnen
const MUELL_LANG = 6.0, MUELL_QUER = 2.2;
// niedriger Zaun (80 cm): von der südlichen Ecke der Einbuchtung von Nr. 20 quer bis an die Ziegelmauer
const ZAUN_NIEDRIG = [[-185.54, 131.75], [-188.47, 131.07]];
// hintere Grenze (Svens Zeichnung im Grundriss, 21.12.): das Grundstück ist ringsum zu – vom Ende des Zauns „Im
// Bonnenfeld“ nach Süden um die Ecke hinter dem hinteren Haus (im LoD2 „16a“, nach Sven Nr. 16b; dahinter kommt die
// Terrasse vom Erdgeschoss) und von dort gerade durch bis zum Ende der Mauer im Westen
const ZAUN_SUED = [[-143.45, 153.0], [-145.4, 159.2], [-192.72, 148.83]];
const MAUER_H = 0.6, MAUER_ZAUN_H = 1.4;                // weiße Ziegelmauer, Zaun darauf (zusammen gut 2 m)
const ZAUN_H = 2.0, FELD = 2.5;                        // Doppelstabmatten 2,5 m × 2,0 m
// Nr. 16, Giebel zur Einfahrt (Osten, LoD2 DENW46AL1000Uqd1): Südecke → Nordecke, Sockelhöhe; Doppelglastür x 4,4–6,0
// ab der Südecke (gezeichnet in much-houses.js), davor eine Treppe mit 3 Stufen und darüber ein Vordach
const GIEBEL16 = [[-152.41, 139.07], [-149.98, 128.23]], GIEBEL16_Y0 = 21.15, TUER16 = [4.4, 6.0];
// Nr. 16a, Wand zur Einfahrt (Norden, LoD2 DENW46AL1000Uqo4): Ostecke → Westecke, Sockelhöhe; die zwei Türen
// (much-houses.js, 0,51 m hoch über der Treppe) liegen zusammen 1,08–3,50 m ab der Ostecke. Davor eine gemeinsame
// Treppe mit 3 Stufen wie bei Nr. 16 (Sven, 22.12.: „die Treppen auch auf die andere Seite bei den Türen“)
const NORD16A = [[-144.71, 145.95], [-155.47, 143.52]], NORD16A_Y0 = 21.04, TUEREN16A = [1.08, 3.5];
// Nr. 16a, Westseite (Sven, 22.12.: die Ostseite ist nur eine weiße Wand): Nordecke → Südecke der Giebelwand;
// davor nördlich die Außentreppe, südlich die Terrasse auf dem niedrigen Anbau. Höhe der Terrasse: Boden des
// Obergeschosses, knapp 2,9 m unter der Traufe (27,96 m nach dem Aufstocken um DACH16A.hoeher; Svens Foto 22.12.).
const WEST16A = [[-155.47, 143.52], [-157.29, 151.33]], TERR16A_Y = 25.1;
// Dach von 16a (LoD2): First Rw → Rb auf 27,38 m, Traufen auf 25,36 m an der Nord- (NW–NO) und Südwand (SW–SO).
// Es steht vor (Svens Foto 22.12.): an den Giebeln um giebel, an den Traufen um traufe (m). fixDach16a in nrw-level.js
// verlängert damit die Dachflächen, buildSchulstrasse baut Ortgangbretter und Untersicht dazu.
const DACH16A = {
  NW: [-155.47, 25.36, 143.52], NO: [-144.71, 25.36, 145.95], SO: [-146.52, 25.36, 153.75], SW: [-157.29, 25.36, 151.33],
  Rw: [-156.38, 27.38, 147.42], Rb: [-145.62, 27.38, 149.85], giebel: 0.4, traufe: 0.5,
  hoeher: 2.6,      // so weit stockt much-houses.js (raise) das Haus auf; die Dachflächen hebt raiseBuilding mit an
};
/** Ecken des Dachs von 16a: [[alt, neu], …] als [x, y, z], neu = in der Dachebene nach außen verlängert. */
export function dach16aPunkte() {
  const { NW, NO, SO, SW, Rw, Rb, giebel: og, traufe: oe } = DACH16A;
  const [rx, rz] = norm(Rb[0] - Rw[0], Rb[2] - Rw[2]);                 // entlang des Firsts nach Osten
  const sN = [rz, -rx], sS = [-rz, rx];                                 // waagrecht zur Nord- und zur Südtraufe
  const k = (Rw[1] - NW[1]) / ((NW[0] - Rw[0]) * sN[0] + (NW[2] - Rw[2]) * sN[1]);   // Dachneigung (m je m)
  const P = (p, r, s, o) => [p[0] + rx * r + s[0] * o, p[1] - k * o, p[2] + rz * r + s[1] * o];
  return [[NW, P(NW, -og, sN, oe)], [NO, P(NO, og, sN, oe)], [SO, P(SO, og, sS, oe)], [SW, P(SW, -og, sS, oe)],
    [Rw, P(Rw, -og, sN, 0)], [Rb, P(Rb, og, sN, 0)]];
}
const VORBAU = [[-182.88, 120.04], [-182.24, 117.16], [-175.51, 118.65], [-176.18, 121.57]];   // Nr. 20, Flachdach
const VORBAU_Y = 25.8;
// Nr. 20, Einbaubalkone links und rechts neben der Einbuchtung (Sven, 20.12.): über dem DG-Boden ist das Giebeldreieck
// offen, vorn nur ein Glasgeländer; zur Einbuchtung hin eine Wand (beidseitig weiß). Den Ausschnitt in der
// Giebelwand macht fixSchulstrasse20 in nrw-level.js mit denselben Werten (boden = Höhe des DG-Bodens, decke = Dicke des
// Dachs über dem Balkon, wand = Dicke der Wand zur Einbuchtung).
export const LOGGIA20 = { boden: 28.3, decke: 0.3, wand: 0.3, aus: 0.45 };   // aus: so weit ragen Platte und Seitenwand vor
// Dachflächen von Nr. 20 wie fixSchulstrasse20: Süd mit First 33,14 m über der Linie R0 → R1 und Traufe 28,1 m an der
// Südwand, Nord als Ebene durch drei Punkte [x, y, z]
const DACH20 = {
  R0: [-183.42, 128.81], R1: [-173.98, 131.04], FIRST: 33.14, TRAUFE: 28.1, MITTE: [-181.31, 138.93],
  NORD: [[-182.88, 28.1, 120.04], [-172.03, 28.1, 122.52], [-184.63, 32.71, 127.94]],
};
// je Balkon: Giebelwand vorn von der Ecke an der Einbuchtung bis zum Ende, hinten die Ecke der Einbuchtungs-Rückwand
const LOGGIEN20 = [
  { vorn: [[-185.49, 131.76], [-186.82, 137.69]], hinten: [-184.15, 132.05], dach: 'sued' },
  { vorn: [[-184.63, 127.94], [-182.88, 120.04]], hinten: [-183.3, 128.27], dach: 'nord' },
];
// Seitenwände der Einbuchtung von Nr. 20 (Eingangsseite zum Carport): Wandstück a → b, Oberkanten, Normale nach außen
const SEITENWAENDE20 = [
  { a: [-183.3, 128.27], b: [-184.63, 127.94], ya: 32.72, yb: 32.71, n: [-0.24, 0.97] },
  { a: [-185.49, 131.76], b: [-184.15, 132.05], ya: 31.34, yb: 31.35, n: [0.21, -0.98] },
];
// Dach über der Einbuchtung von Nr. 20 (Sven, 22.12.: „das Dach fehlt“, vom Balkon bis zum Giebel): im LoD2 endet die
// Dachfläche an der roten Rückwand, von oben sah man in den Schlitz. Ecken der Einbuchtung vorn (V) und hinten (H),
// RV = First vorn in der Flucht der Giebelwand. fixSchulstrasse20 in nrw-level.js legt damit die zwei Dachflächen an
// (nördlich und südlich vom First), buildSchulstrasse baut Untersicht und Ortgangkante dazu.
export function einbuchtungDach20() {
  const { R0, R1, FIRST, TRAUFE, MITTE } = DACH20;
  const [tx, tz] = norm(R1[0] - R0[0], R1[1] - R0[1]), sx = -tz, sz = tx;
  const abst = (x, z) => (x - R0[0]) * sx + (z - R0[1]) * sz;
  const neig = (FIRST - TRAUFE) / abst(...MITTE), sued = (x, z) => FIRST - neig * Math.max(0, abst(x, z));
  const NV = [-184.63, 127.94], NH = [-183.30, 128.26], SV = [-185.49, 131.76], SH = [-184.15, 132.05];
  const w0 = SV[0] - NV[0], w1 = SV[1] - NV[1], d0 = NV[0] - R0[0], d1 = NV[1] - R0[1];
  const k = (w0 * d1 - d0 * w1) / (w0 * tz - tx * w1), RV = [R0[0] + tx * k, R0[1] + tz * k];
  const P = (p, y) => [+p[0].toFixed(3), +y.toFixed(3), +p[1].toFixed(3)];
  return {
    nord: [P(NH, 32.72), P(NV, 32.71), P(RV, FIRST), P(R0, FIRST)],      // Höhen an der Seitenwand wie die LoD2-Nordfläche
    sued: [P(R0, FIRST), P(RV, FIRST), P(SV, sued(...SV)), P(SH, sued(...SH))],
  };
}
const HAUS20_Y0 = 22.55;
// Klofenster in der Ostwand von Nr. 20 zum Hof (Sven, 22.12., mit dem Mal-Besen markiert; 21.12.: pro Etage zwei schmale
// nebeneinander). Wandstück aus dem LoD2: Ecke am Turm (Süden) → weiter nördlich. Je Fenster u = Abstand von der Ecke am
// Turm nach Norden: die Paare liegen genau übereinander in der Mitte seiner Rechtecke (EG und DG treffen sich bei 1,59 m),
// so breit wie sein EG-Rechteck; Höhen (absolut) wie gemalt.
const KLOWAND20 = [[-174.52, 133.51], [-173.98, 131.04]];
const KLOFENSTER20 = { fenster: [[0.975, 1.425], [1.755, 2.205]], etagen: [[23.85, 25.45], [26.88, 27.79], [28.83, 29.78]] };
// Tiefgarage (Sven, 20.12.): an der Südwand von Nr. 16 ein Blumenbeet (1,2 m), daneben die Rampe zwischen zwei grauen
// Stützwänden (zum Tor hin immer höher, also dreieckig). Sie fängt gut 9 m vor dem Westende von Nr. 16 an (Svens weiße
// Linie) und endet direkt an der Hauskante (Westende von Nr. 16, dort fängt auch das Beet an) am Sektionaltor; dahinter
// bis zum Turm von Nr. 20 Wiese über der Garage. Im Gelände (DGM) liegt der Rampenboden bei gut 20,1 m, der Garten daneben bis 23 m.
// Maße entlang der Südwand von Nr. 16: u ab ihrer Westecke nach Osten, v von der Wand nach Süden (m).
const RAMPE = {
  A: [-166.11, 136.0], e: [0.9758, 0.2187],      // Westecke der Südwand von Nr. 16, Richtung nach Osten
  u0: 0.25, u1: 9.5, uFlach: 2.0,                // Torwand (Rückseite an der Hauskante) … oberes Ende (weiße Linie); bis uFlach eben
  v0: 1.45, v1: 5.75, wand: 0.25,                // Rampe zwischen den Innenseiten der Stützwände, Wanddicke
  boden: 20.2, tor: [1.75, 5.45], torH: 2.45,   // Boden am Tor, Tor (v, fast so breit wie die Rampe) und Torhöhe
  rasenU: -2.0, rasenMass: -2.5,                 // Wiese über der Garage bis hierher (u) eben, gemessen bei rasenMass
  beetU: [0, 14.04],                             // Blumenbeet an der ganzen Südwand von Nr. 16 (v 0 … 1,2)
  garten: 10.5,                                  // bis hierher (v) liegt der Garten südlich der Rampe eben auf Mauerhöhe
};
const rampeUV = (x, z) => {
  const dx = x - RAMPE.A[0], dz = z - RAMPE.A[1], [ex, ez] = RAMPE.e;
  return [dx * ex + dz * ez, -dx * ez + dz * ex];
};
const rampeP = (u, v) => { const [ex, ez] = RAMPE.e; return [RAMPE.A[0] + ex * u - ez * v, RAMPE.A[1] + ez * u + ex * v]; };
/** Rampenboden bei (u, v): am Tor eben, dann gerade hinauf, am oberen Ende genau auf dem Gelände. */
const rampeBoden = (H, u, v) => {
  const t = Math.max(0, Math.min(1, (u - RAMPE.uFlach) / (RAMPE.u1 - RAMPE.uFlach)));
  return RAMPE.boden + (H(...rampeP(RAMPE.u1, v)) - RAMPE.boden) * t;
};
/** Geländehöhe fürs Spiel (Laufen, Fahren, Treffer): in der Rampe ihr Boden, sonst das Gelände. */
export function mitTiefgarage(H) {
  return (x, z) => {
    const [u, v] = rampeUV(x, z);
    return u > RAMPE.u0 - 0.05 && u < RAMPE.u1 && v > RAMPE.v0 && v < RAMPE.v1 ? rampeBoden(H, u, v) : H(x, z);
  };
}
/**
 * Gelände an der Rampe (vor dem Bau der Geländekacheln, einmal je Datensatz): Im DGM sind die Stützwände weiche Hänge.
 * Daneben wird es eben angehoben (Beet- und Gartenseite gleich hoch, Gartenseite bis RAMPE.garten, hinter der
 * Torwand auf Rasenhöhe), auch die Punkte in der Rampe selbst (die zeichnet der Shader nicht), damit an den Mauerkronen
 * keine Mulde bleibt. Zum oberen Ende hin läuft das aus.
 */
export function tiefgarageGelaende(D) {
  const T = D.meta.terrain, n = T.n, half = T.half, q = D.q, sc = T.scale, hmin = T.hmin;
  const H0 = (x, z) => {
    const gx = x + half, gz = z + half, ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * n + ix;
    return hmin + sc * ((q[i] * (1 - fx) + q[i + 1] * fx) * (1 - fz) + (q[i + n] * (1 - fx) + q[i + n + 1] * fx) * fz);
  };
  const { u0, u1, v0, v1, garten } = RAMPE, mid = (v0 + v1) / 2;
  const LN = (u) => H0(...rampeP(u, 0.6)), LS = (u) => H0(...rampeP(u, garten)), LW = (v) => H0(...rampeP(RAMPE.rasenMass, v));
  const uW = RAMPE.rasenU, ecken = [[uW, -1], [u1, -1], [u1, garten], [uW, garten]].map(([u, v]) => rampeP(u, v));
  const xs = ecken.map(p => p[0]), zs = ecken.map(p => p[1]), neu = [];
  for (let z = Math.floor(Math.min(...zs)); z <= Math.ceil(Math.max(...zs)); z++) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      const [u, v] = rampeUV(x, z);
      if (u < uW || u > u1 || v < -0.8 || v > garten) continue;
      const uu = Math.max(u, u0);                                                 // Beetseite wie die Gartenseite (Sven)
      let ziel = v < mid ? Math.max(LN(uu), LS(uu)) : LS(uu);
      if (u < u0 + 1.5 && v > v0 - 0.1) ziel = Math.max(ziel, LW(v));           // Rasen über der Garage
      const i = (z + half) * n + (x + half), alt = hmin + sc * q[i], k = Math.max(0, Math.min(1, (u1 - u) / 1.5));
      if (ziel > alt) neu.push([i, alt + (ziel - alt) * k]);
    }
  }
  for (const [i, h] of neu) q[i] = Math.max(0, Math.min(65535, Math.round((h - hmin) / sc)));
}
/** Steht (x, z) in Rampe oder Blumenbeet? (dort keine Bäume aus den Daten) */
export function inTiefgarage(x, z) {
  const [u, v] = rampeUV(x, z);
  return u > RAMPE.u0 - 0.5 && u < RAMPE.beetU[1] + 0.5 && v > -0.3 && v < RAMPE.v1 + RAMPE.wand + 0.5;
}
/**
 * Das Gelände in der Rampe nicht zeichnen (Shader verwirft es), dort liegen Boden und Wände aus buildSchulstrasse.
 * Für die Geländematerialien von Much, einmal je Material.
 */
export function tiefgarageLoch(mat) {
  if (mat.userData.tiefgarage) return;
  mat.userData.tiefgarage = true;
  const f = (n) => n.toFixed(4), { A, e, u0, u1, v0, v1 } = RAMPE;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTgXZ;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTgXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTgXZ;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  {
    vec2 tgD = vTgXZ - vec2(${f(A[0])}, ${f(A[1])});
    float tgU = dot(tgD, vec2(${f(e[0])}, ${f(e[1])})), tgV = dot(tgD, vec2(${f(-e[1])}, ${f(e[0])}));
    if (tgU > ${f(u0 - 0.1)} && tgU < ${f(u1)} && tgV > ${f(v0)} && tgV < ${f(v1)}) discard;
  }`);
  };
  mat.customProgramCacheKey = () => 'tiefgarage16';
  mat.needsUpdate = true;
}
const CARPORT =[[-191.86, 113.12], [-184.94, 114.66], [-186.16, 119.91], [-192.99, 118.28]];
const CARPORT_TRAUFE = 25.49;

const GRUEN_TOR = '#2f6450', GRUEN_ZAUN = '#2b5a43';

const norm = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

/** Kalksandstein: weiße Steine 25 × 12,5 cm mit hellgrauen Fugen, 1 m × 1 m je Kachel. */
function steinTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c9c7c0'; g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) {
    const l = 232 + ((r * 7 + k * 13) % 5) * 3;
    g.fillStyle = `rgb(${l},${l - 1},${l - 5})`;
    g.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Kleinpflaster (Svens Fotos 22.12.): dunkelgraue Steine mit hellen Fugen, versetzt; Kachel 0,5 × 0,5 m mit 4 × 4 Steinen. */
function pflasterTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#9a9b97'; g.fillRect(0, 0, 128, 128);                                     // Fugen
  for (let r = 0; r < 4; r++) for (let k = -1; k < 4; k++) {
    const l = 72 + ((r * 5 + ((k + 4) % 4) * 3 + 1) % 5) * 8;                              // leicht verschieden dunkel
    g.fillStyle = `rgb(${l},${l + 1},${l + 4})`;
    g.fillRect(k * 32 + (r % 2) * 16 + 2, r * 32 + 2, 28, 28);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Graues Rechteckpflaster 20 × 10 cm im Halbverband (Hof), dunkle Fugen; Kachel 0,8 m. */
function hofTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#7f807b'; g.fillRect(0, 0, 128, 128);                                     // Fugen
  for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) {
    const l = 146 + ((r * 7 + ((k + 4) % 4) * 3) % 5) * 7;                                 // leicht verschieden hell
    g.fillStyle = `rgb(${l},${l},${l - 4})`;
    g.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Doppelstabmatte: senkrechte Stäbe alle 5 cm, waagerechte Doppelstäbe alle 20 cm; Kachel 20 × 20 cm, sonst durchsichtig. */
function zaunTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = GRUEN_ZAUN;
  for (let x = 7; x < 64; x += 16) g.fillRect(x, 0, 2, 64);
  g.fillRect(0, 28, 64, 2); g.fillRect(0, 33, 64, 2);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Quader mit Texturkoordinaten in Metern (Seiten: u entlang der Fläche, v = Höhe). */
function steinQuader(T, cx, y0, cz, len, h, w, tx, tz) {
  const nx = -tz, nz = tx, hl = len / 2, hw = w / 2, y1 = y0 + h;
  const P = (sl, y, sw) => [cx + tx * sl * hl + nx * sw * hw, y, cz + tz * sl * hl + nz * sw * hw];
  const seite = (sa, wa, sb, wb, nrm, breite) =>
    T.quad(P(sa, y0, wa), P(sb, y0, wb), P(sb, y1, wb), P(sa, y1, wa), nrm, null, [0, y0], [breite, y0], [breite, y1], [0, y1]);
  seite(-1, -1, 1, -1, [-nx, 0, -nz], len);
  seite(1, 1, -1, 1, [nx, 0, nz], len);
  seite(-1, 1, -1, -1, [-tx, 0, -tz], w);
  seite(1, -1, 1, 1, [tx, 0, tz], w);
  T.quad(P(-1, y1, -1), P(1, y1, -1), P(1, y1, 1), P(-1, y1, 1), [0, 1, 0], null, [0, 0], [len, 0], [len, w], [0, w]);
}

/** Dünnes Hindernis entlang einer Linie (Zaun, Torflügel): gibt keine Deckung (top klein, Sichtlinie bleibt frei). */
/** Höhe auf der Ebene durch drei Punkte [x, y, z] als Funktion (x, z) → y (wie ebeneDurch in nrw-level.js). */
function ebene(p, q, r) {
  const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return (x, z) => p[1] - (nx * (x - p[0]) + nz * (z - p[2])) / ny;
}

function linie(a, b, y0, y1, dicke = 0.1) {
  const [tx, tz] = norm(b[0] - a[0], b[1] - a[1]), nx = -tz * dicke / 2, nz = tx * dicke / 2;
  const p = [a[0] + nx, a[1] + nz, b[0] + nx, b[1] + nz, b[0] - nx, b[1] - nz, a[0] - nx, a[1] - nz];
  const xs = [p[0], p[2], p[4], p[6]], zs = [p[1], p[3], p[5], p[7]];
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), minY: y0, maxY: y1, top: 0.2, poly: p };
}

/** Schnittpunkt der Geraden p + s·r mit der Geraden durch a und b (je [x, z]). */
function schnitt(p, r, a, b) {
  const ex = b[0] - a[0], ez = b[1] - a[1], det = r[0] * ez - r[1] * ex;
  const t = ((a[0] - p[0]) * r[1] - (a[1] - p[1]) * r[0]) / det;
  return [a[0] + ex * t, a[1] + ez * t];
}

/**
 * Pflaster im Umriss rand ([a, b] in einem ebenen Raster, Meter): Zellen von T, je Zelle der Teil des Umrisses darin
 * (Sutherland-Hodgman an den vier Zellkanten) als Dreiecke. welt(a, b) → [x, y, z] legt die Ecken aufs Gelände,
 * Texturkoordinaten [a, b] / kachel.
 */
function pflastern(teil, rand, welt, kachel, T = 0.5) {
  const kappen = (poly, k, w, s) => {                  // behält die Seite mit s·p[k] ≤ s·w
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], pin = s * p[k] <= s * w, qin = s * q[k] <= s * w;
      if (pin) out.push(p);
      if (pin !== qin) { const m = (w - p[k]) / (q[k] - p[k]); out.push([p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m]); }
    }
    return out;
  };
  const as = rand.map(p => p[0]), bs = rand.map(p => p[1]);
  const i0 = Math.floor(Math.min(...as) / T), i1 = Math.ceil(Math.max(...as) / T);
  const j0 = Math.floor(Math.min(...bs) / T), j1 = Math.ceil(Math.max(...bs) / T);
  const uv = (p) => [p[0] / kachel, p[1] / kachel];
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
    let poly = kappen(kappen(rand, 0, i * T, -1), 0, (i + 1) * T, 1);
    poly = kappen(kappen(poly, 1, j * T, -1), 1, (j + 1) * T, 1);
    poly = poly.filter((p, k) => { const q = poly[(k + 1) % poly.length]; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-4; });
    if (poly.length < 3) continue;
    for (const [ka, kb, kc] of THREE.ShapeUtils.triangulateShape(poly.map(([a, b]) => new THREE.Vector2(a, b)), [])) {
      const A = poly[ka], B = poly[kb], Cc = poly[kc];
      teil.tri(welt(...A), welt(...B), welt(...Cc), [0, 1, 0], null, uv(A), uv(B), uv(Cc));
    }
  }
}

export function buildSchulstrasse(H) {
  const farbe = new Teil(), stein = new Teil(), zaun = new Teil(), glas = new Teil(), pflaster = new Teil(), hof = new Teil(), obstacles = [];
  const C = (hex) => new THREE.Color(hex);

  // ---------- Einfahrt: Torlinie parallel zur Schulstraße ----------
  const [ux, uz] = norm(STRASSE[0][0] - STRASSE[1][0], STRASSE[0][1] - STRASSE[1][1]);       // nach Westen
  const dx = uz, dz = -ux;                                                                    // in die Einfahrt (Süden)
  const [gx, gz] = TOR_MITTE;
  const an = (s) => [gx + ux * s, gz + uz * s];                                               // Punkt auf der Torlinie
  const KAPPE = C('#dcdbd5');

  // grauer Stromkasten links neben dem linken Pfeiler
  {
    const [kx, kz] = an(-TOR_HALB - 1.75), kg = H(kx, kz);
    farbe.box(kx, kg - 0.2, kz, 0.95, 1.45, 0.38, ux, uz, C('#c8cac4'));
    farbe.box(kx, kg + 1.25, kz, 1.0, 0.04, 0.42, ux, uz, C('#b3b5b0'));
    obstacles.push({ minX: kx - 0.5, maxX: kx + 0.5, minZ: kz - 0.5, maxZ: kz + 0.5, minY: kg - 1, maxY: kg + 1.3, top: 1.3 });
  }

  // linker Pfeiler (Osten): schmal und etwas höher als das Tor
  const [lx, lz] = an(-TOR_HALB - 0.21), lg = H(lx, lz);
  steinQuader(stein, lx, lg - 0.3, lz, 0.42, 2.25, 0.42, ux, uz);
  farbe.box(lx, lg + 1.95, lz, 0.48, 0.06, 0.48, ux, uz, KAPPE);
  obstacles.push({ minX: lx - 0.25, maxX: lx + 0.25, minZ: lz - 0.25, maxZ: lz + 0.25, minY: lg - 1, maxY: lg + 2.0, top: 2.0 });

  // rechter Mauerblock (Westen): 2 m breit
  const [rx, rz] = an(TOR_HALB + 1.0), rg = H(rx, rz);
  steinQuader(stein, rx, rg - 0.3, rz, 2.0, 2.1, 0.42, ux, uz);
  farbe.box(rx, rg + 1.8, rz, 2.06, 0.05, 0.48, ux, uz, KAPPE);
  {
    const a = an(TOR_HALB), b = an(TOR_HALB + 2.0), ob = linie(a, b, rg - 1, rg + 1.85, 0.42);
    obstacles.push({ ...ob, top: 1.85 });
  }

  // Torflügel: Rahmen aus Vierkantrohr, senkrechte Stäbe; links 78°, rechts 82° nach innen offen
  const GT = C(GRUEN_TOR);
  const fluegel = (hinge, tx, tz) => {
    const L = TOR_HALB - 0.05, hh = 1.75, yb = H(hinge[0], hinge[1]) + 0.05;
    const at = (s) => [hinge[0] + tx * s, hinge[1] + tz * s];
    const [mx, mz] = at(L / 2);
    farbe.box(mx, yb, mz, L, 0.06, 0.05, tx, tz, GT);
    farbe.box(mx, yb + hh - 0.06, mz, L, 0.06, 0.05, tx, tz, GT);
    farbe.box(mx, yb + 0.85, mz, L, 0.05, 0.04, tx, tz, GT);
    for (const s of [0.03, L - 0.03]) { const [x, z] = at(s); farbe.box(x, yb, z, 0.06, hh, 0.05, tx, tz, GT); }
    for (let s = 0.14; s < L - 0.08; s += 0.11) { const [x, z] = at(s); farbe.box(x, yb + 0.06, z, 0.025, hh - 0.12, 0.025, tx, tz, GT); }
    obstacles.push(linie(hinge, at(L), yb - 1, yb + hh));
  };
  const auf = (grad, sx) => { const w = grad * Math.PI / 180; return norm(sx * ux * Math.cos(w) + dx * Math.sin(w), sx * uz * Math.cos(w) + dz * Math.sin(w)); };
  fluegel(an(-TOR_HALB + 0.02), ...auf(78, 1));
  fluegel(an(TOR_HALB - 0.02), ...auf(82, -1));

  // ---------- Zäune: Schulstraße bis zum Vorbau von Nr. 20, „Im Bonnenfeld“, Mauer mit Zaun hinter dem Carport ----------
  const GZ = C(GRUEN_ZAUN), SCHWARZ = C('#1e2023');
  // o.mauer = Höhe einer weißen Ziegelmauer unter dem Zaun (mit schwarzer Abdeckplatte), o.hoehe = Höhe der Matten
  const zaunZiehen = (punkte, ersterPfosten, o = {}) => {
    const M = o.mauer || 0, ZH = o.hoehe || ZAUN_H, P = [];
    let sGes = 0;
    for (let k = 0; k + 1 < punkte.length; k++) {
      const A = punkte[k], B = punkte[k + 1];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.ceil(L / FELD));
      const [tx, tz] = norm(B[0] - A[0], B[1] - A[1]);
      for (let i = k === 0 ? 0 : 1; i <= n; i++) {
        const s = L * i / n, x = A[0] + tx * s, z = A[1] + tz * s;
        P.push({ x, z, y: H(x, z), s: sGes + s, tx, tz });
      }
      sGes += L;
    }
    // Felder zwischen den Pfosten: ohne Mauer dem Gelände nach, auf der Mauer waagerecht (Mauer je Feld abgetreppt)
    const felder = [];
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
      const [tx, tz] = norm(b.x - a.x, b.z - a.z), nrm = [-tz, 0, tx];
      let ua = a.y + 0.04, ub = b.y + 0.04;
      if (M) {
        const lo = Math.min(a.y, b.y) - 0.3, hi = Math.max(a.y, b.y) + M, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        steinQuader(stein, mx, lo, mz, len + 0.03, hi - lo, 0.24, tx, tz);
        farbe.box(mx, hi, mz, len + 0.05, 0.05, 0.3, tx, tz, SCHWARZ);
        ua = ub = hi + 0.05;
      }
      zaun.quad([a.x, ua, a.z], [b.x, ub, b.z], [b.x, ub + ZH, b.z], [a.x, ua + ZH, a.z], nrm, null,
        [a.s / 0.2, 0], [b.s / 0.2, 0], [b.s / 0.2, ZH / 0.2], [a.s / 0.2, ZH / 0.2]);
      obstacles.push({ ...linie([a.x, a.z], [b.x, b.z], Math.min(a.y, b.y) - 1, Math.max(ua, ub) + ZH, M ? 0.3 : 0.1), top: M || 0.2 });
      felder.push({ ua, ub });
    }
    P.forEach((p, i) => {
      if (i === 0 && !ersterPfosten) return;                 // am Mauerblock der Einfahrt kein eigener Pfosten
      const vor = felder[i - 1], nach = felder[i];
      const oben = Math.max(vor ? vor.ub : -Infinity, nach ? nach.ua : -Infinity) + ZH + 0.02;
      const unten = M ? p.y + M - 0.05 : p.y - 0.4;
      farbe.box(p.x, unten, p.z, 0.06, oben - unten, 0.06, p.tx, p.tz, GZ);
    });
  };
  zaunZiehen([an(TOR_HALB + 2.0), an(ZAUN_ENDE_S)], false);
  zaunZiehen([an(-TOR_HALB - 0.42), ...ZAUN_BONNENFELD], false);
  zaunZiehen(ZAUN_MAUER, true, { mauer: MAUER_H, hoehe: MAUER_ZAUN_H });
  zaunZiehen(ZAUN_SUED, true);
  zaunZiehen(ZAUN_NIEDRIG, true, { hoehe: 0.8 });
  const muell0 = an(-TOR_HALB - 2.25);                                               // Ostkante des Stromkastens
  const muell1 = [muell0[0] + dx * MUELL_LANG, muell0[1] + dz * MUELL_LANG];
  zaunZiehen([muell0, muell1, [muell1[0] - ux * MUELL_QUER, muell1[1] - uz * MUELL_QUER]], true);

  // ---------- Mülltonnen in der Ecke hinter dem Zaun (Ostseite): Restmüll, Papier, Bio, Wertstoff ----------
  {
    const fx = dx, fz = dz, wx = -ux, wz = -uz;                                      // am Zaun entlang nach Süden, nach Osten
    const stelle = (l) => [muell0[0] + fx * l + wx * 0.45, muell0[1] + fz * l + wz * 0.45];
    const TONNEN = [['#55595d', '#3d4043'], ['#2f5fa5', '#244c86'], ['#6b4a2f', '#553a24'], ['#d8b31e', '#b8971a']];
    TONNEN.forEach(([korpus, deckel], i) => {
      const [x, z] = stelle(1.3 + i * 0.68), g = H(x, z);
      farbe.box(x, g - 0.1, z, 0.58, 1.05, 0.72, fx, fz, C(korpus));
      farbe.box(x + wx * 0.02, g + 0.95, z + wz * 0.02, 0.62, 0.06, 0.78, fx, fz, C(deckel));
    });
    const a = stelle(1.0), b = stelle(1.6 + 3 * 0.68), ya = Math.min(H(...a), H(...b));
    obstacles.push({ ...linie(a, b, ya - 0.5, ya + 1.05, 0.75), top: 1.0 });
  }

  // ---------- Nr. 20: Glasbrüstung auf dem Vorbau (Westseite, Straßenseite, Ostseite) ----------
  {
    const cx = VORBAU.reduce((s, p) => s + p[0], 0) / 4, cz = VORBAU.reduce((s, p) => s + p[1], 0) / 4;
    const ein = (p) => { const [ix, iz] = norm(cx - p[0], cz - p[1]); return [p[0] + ix * 0.12, p[1] + iz * 0.12]; };
    const E = VORBAU.map(ein), y0 = VORBAU_Y, STAHL = C('#b7bbbe');
    for (let i = 0; i < 3; i++) {
      const a = E[i], b = E[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [tx, tz] = norm(b[0] - a[0], b[1] - a[1]), nrm = [-tz, 0, tx];
      glas.quad([a[0], y0 + 0.1, a[1]], [b[0], y0 + 0.1, b[1]], [b[0], y0 + 0.98, b[1]], [a[0], y0 + 0.98, a[1]], nrm);
      farbe.box((a[0] + b[0]) / 2, y0 + 0.98, (a[1] + b[1]) / 2, L + 0.05, 0.05, 0.06, tx, tz, STAHL);
      const k = Math.max(1, Math.round(L / 1.25));
      for (let j = 0; j <= k; j++) {
        const x = a[0] + (b[0] - a[0]) * j / k, z = a[1] + (b[1] - a[1]) * j / k;
        farbe.box(x, y0, z, 0.04, 1.0, 0.04, tx, tz, STAHL);
      }
    }
  }

  // ---------- Nr. 20: Seitenwände der Einbuchtung (weiß, Sven 20.12.: nur die Rückwand in der Mitte ist rot) ----------
  {
    const SEITE = C('#fbfbf9');
    for (const w of SEITENWAENDE20) {
      const o = 0.02, [nx, nz] = w.n;
      const A = [w.a[0] + nx * o, w.a[1] + nz * o], B = [w.b[0] + nx * o, w.b[1] + nz * o], yb = HAUS20_Y0 - 0.3;
      farbe.quad([A[0], yb, A[1]], [B[0], yb, B[1]], [B[0], w.yb, B[1]], [A[0], w.ya, A[1]], [nx, 0, nz], SEITE);
    }
  }

  // ---------- Nr. 20: Untersicht und Ortgangkante am Dach über der Einbuchtung ----------
  // Die Dachflächen selbst legt fixSchulstrasse20 in nrw-level.js mit denselben Punkten an (einbuchtungDach20).
  {
    const { nord, sued } = einbuchtungDach20(), UNTER = C('#f2f2ef'), KANTE = C('#3a3b3e');
    const unten = (p, d) => [p[0], p[1] - d, p[2]];
    for (const f of [nord, sued]) farbe.quad(unten(f[0], 0.04), unten(f[1], 0.04), unten(f[2], 0.04), unten(f[3], 0.04), [0, -1, 0], UNTER);
    // vorn in der Flucht der Giebelwand ein 18 cm hohes dunkles Brett, wie die gemalte Kante an den Wänden daneben
    const NV = nord[1], RV = nord[2], SV = sued[2], [ax, az] = norm(SV[0] - NV[0], SV[2] - NV[2]), nW = [-az, 0, ax];
    for (const [p, q] of [[NV, RV], [RV, SV]]) {
      farbe.quad(p, q, unten(q, 0.18), unten(p, 0.18), nW, KANTE);
      farbe.quad(p, q, unten(q, 0.18), unten(p, 0.18), [-nW[0], 0, -nW[2]], KANTE);
    }
  }

  // ---------- Nr. 20: Einbaubalkone links und rechts neben der Einbuchtung ----------
  {
    const { R0, R1, FIRST, TRAUFE, MITTE, NORD } = DACH20;
    const [rx, rz] = norm(R1[0] - R0[0], R1[1] - R0[1]), sx = -rz, sz = rx;            // r nach Osten, s nach Süden
    const abst = (x, z) => (x - R0[0]) * sx + (z - R0[1]) * sz;
    const neig = (FIRST - TRAUFE) / abst(...MITTE);
    const DAECHER = { sued: (x, z) => FIRST - neig * abst(x, z), nord: ebene(...NORD) };
    const F = LOGGIA20.boden, V = (p, y) => [p[0], y, p[1]], WEISS = C('#fbfbf9'), STAHL = C('#b7bbbe'), ABDECKUNG = C('#3a3b3e');
    for (const lg of LOGGIEN20) {
      const dach = DAECHER[lg.dach], decke = (x, z) => dach(x, z) - LOGGIA20.decke;
      const [A0, E] = lg.vorn, H0 = lg.hinten, W = LOGGIA20.wand;
      const [wx, wz] = norm(E[0] - A0[0], E[1] - A0[1]);                                // an der Wand entlang, weg von der Einbuchtung
      const [bx, bz] = norm(A0[0] - H0[0], A0[1] - H0[1]);                              // von der Rückwand nach vorn
      const A = [A0[0] + wx * W, A0[1] + wz * W], NB = [H0[0] + wx * W, H0[1] + wz * W];  // Balkonseite der dicken Wand
      // Punkt von P0 in Richtung (wx, wz), an dem die Decke auf den Boden trifft (die Decke ist eben, also linear)
      const bisBoden = (P0) => {
        const P1 = [P0[0] + wx * 10, P0[1] + wz * 10], d0 = decke(...P0) - F, d1 = decke(...P1) - F, m = d0 / (d0 - d1);
        return [P0[0] + (P1[0] - P0[0]) * m, P0[1] + (P1[1] - P0[1]) * m];
      };
      const SF = bisBoden(A), SB = bisBoden(NB);
      const gx = dach(A[0] + 1, A[1]) - dach(...A), gz = dach(A[0], A[1] + 1) - dach(...A), gl = Math.hypot(gx, 1, gz);
      farbe.quad(V(A, F + 0.005), V(NB, F + 0.005), V(SB, F + 0.005), V(SF, F + 0.005), [0, 1, 0], C('#c9cac6'));       // Boden
      farbe.quad(V(A, decke(...A)), V(NB, decke(...NB)), V(SB, F), V(SF, F), [gx / gl, -1 / gl, gz / gl], C('#f2f2ef')); // Decke
      farbe.tri(V(NB, F), V(NB, decke(...NB)), V(SB, F), [bx, 0, bz], WEISS);                                          // Rückwand
      farbe.quad(V(A, F), V(NB, F), V(NB, decke(...NB)), V(A, decke(...A)), [wx, 0, wz], WEISS);                       // Seitenwand
      // Balkontür in der Rückwand (anthrazit, dunkles Glas), knapp davor
      const P = (u, d) => [NB[0] + wx * u + bx * d, NB[1] + wz * u + bz * d];
      const u0 = 0.15, u1 = 1.15, h1 = Math.min(2.05, decke(...P(u1, 0)) - F - 0.06);
      farbe.quad(V(P(u0, 0.015), F), V(P(u1, 0.015), F), V(P(u1, 0.015), F + h1), V(P(u0, 0.015), F + h1), [bx, 0, bz], C('#3d4046'));
      farbe.quad(V(P(u0 + 0.07, 0.025), F + 0.05), V(P(u1 - 0.07, 0.025), F + 0.05), V(P(u1 - 0.07, 0.025), F + h1 - 0.07),
        V(P(u0 + 0.07, 0.025), F + h1 - 0.07), [bx, 0, bz], C('#26303a'));
      // Balkon ragt vor (Svens Foto von der Straße): Bodenplatte und die Seitenwand zur Einbuchtung stehen LOGGIA20.aus vor
      // der Giebelwand, die Seitenwand ist auch außen weiß
      const AUS = LOGGIA20.aus, O = (p, d) => [p[0] + bx * d, p[1] + bz * d], PD = 0.25;
      farbe.quad(V(A0, F + 0.005), V(SF, F + 0.005), V(O(SF, AUS), F + 0.005), V(O(A0, AUS), F + 0.005), [0, 1, 0], C('#c9cac6'));
      farbe.quad(V(O(A0, AUS), F - PD), V(O(SF, AUS), F - PD), V(O(SF, AUS), F + 0.005), V(O(A0, AUS), F + 0.005), [bx, 0, bz], WEISS);
      farbe.quad(V(A0, F - PD), V(SF, F - PD), V(O(SF, AUS), F - PD), V(O(A0, AUS), F - PD), [0, -1, 0], WEISS);
      farbe.quad(V(SF, F - PD), V(O(SF, AUS), F - PD), V(O(SF, AUS), F + 0.005), V(SF, F + 0.005), [wx, 0, wz], WEISS);
      // Seitenwand vorn und Füllstück dahinter enden schräg wie die Dachfläche, 3 cm darunter (Sven, 22.12.: oben gerade
      // abgeschnitten standen sie halb aus dem schrägen Dach, weiße Stücke auf dem Dach); vorn deckt eine dunkle
      // Abdeckung wie die Ortgangkante die Wand ab
      {
        const unter = (p) => dach(...p) - 0.03, AB = 0.1, yB = F - PD, nO = [-gx / gl, 1 / gl, -gz / gl];
        const vor = [A0, A, O(A, AUS), O(A0, AUS)];                                      // Grundriss vor der Giebelwand
        for (const [p, q, nrm] of [[vor[3], vor[2], [bx, 0, bz]], [vor[0], vor[3], [-wx, 0, -wz]], [vor[2], vor[1], [wx, 0, wz]]]) {
          farbe.quad(V(p, yB), V(q, yB), V(q, unter(q) - AB), V(p, unter(p) - AB), nrm, WEISS);
          farbe.quad(V(p, unter(p) - AB), V(q, unter(q) - AB), V(q, unter(q)), V(p, unter(p)), nrm, ABDECKUNG);
        }
        farbe.quad(...vor.map(p => V(p, unter(p))), nO, ABDECKUNG);
        // Sven, 21.12.: über der dicken Wand zwischen Balkon und Einbuchtung klaffte eine Lücke bis zum Dach, weil die
        // Wand dort nur bis zur Decke geht: zum Balkon hin zumachen, 0,9 m tief hinter der Giebelwand
        const D = LOGGIA20.decke, tief = O(A, -0.9);
        farbe.quad(V(A, dach(...A) - D - 0.05), V(tief, dach(...tief) - D - 0.05), V(tief, unter(tief)), V(A, unter(A)), [wx, 0, wz], WEISS);
      }
      // Glasgeländer vorn an der Plattenkante, oben bis 1 m oder bis unter die Dachfläche
      const G = (p) => O(p, AUS - 0.06), a = G(A), e = G(SF);
      const L = Math.hypot(e[0] - a[0], e[1] - a[1]), Q = (d) => [a[0] + wx * d, a[1] + wz * d];
      const k = decke(...a) - decke(...Q(1)), hoch = (d) => Math.min(1.0, decke(...Q(d)) - F - 0.05);
      const voll = Math.max(0, Math.min(L, (decke(...a) - F - 1.05) / k)), nG = [bx, 0, bz];
      glas.quad(V(Q(0), F + 0.1), V(Q(voll), F + 0.1), V(Q(voll), F + hoch(voll)), V(Q(0), F + hoch(0)), nG);
      if (L - voll > 0.2) glas.tri(V(Q(voll), F + 0.1), V(Q(L - 0.1), F + 0.1), V(Q(voll), F + hoch(voll)), nG);
      const [hx, hz] = Q(voll / 2);
      farbe.box(hx, F + 0.98, hz, voll + 0.04, 0.05, 0.06, wx, wz, STAHL);                                              // Handlauf
      for (const d of [0, voll / 2, voll]) { const [px, pz] = Q(d); farbe.box(px, F, pz, 0.04, Math.max(0.3, hoch(d)), 0.04, wx, wz, STAHL); }
    }
  }

  // ---------- Nr. 20: Klofenster in der Ostwand zum Hof (KLOFENSTER20) ----------
  // Die gemalte Hausfront liegt 4–7 cm vor der LoD2-Wand (nrw-level.js: eine Ebene vor dem vordersten Wandstück), also
  // stehen Rahmen (anthrazit wie die anderen Fenster), Milchglas und Fensterbank davor: Glas 10 cm, Rahmen bis 13 cm
  {
    const S = KLOWAND20[0], [rx, rz] = norm(KLOWAND20[1][0] - S[0], KLOWAND20[1][1] - S[1]), nx = -rz, nz = rx;   // r nach Norden, n aus der Wand
    const q = (u, d, y) => [S[0] + rx * u + nx * d, y, S[1] + rz * u + nz * d];
    const RAHMEN = C('#3d4046'), MILCHGLAS = C('#b8c1c7'), BANK = C('#b7bbbe'), RB = 0.06, unten = [0, -1, 0];
    const leiste = (u, y, len, h, tief, d, col) => { const p = q(u, d, 0); farbe.box(p[0], y, p[2], len, h, tief, rx, rz, col); };
    for (const [y0, y1] of KLOFENSTER20.etagen) for (const [u0, u1] of KLOFENSTER20.fenster) {
      const um = (u0 + u1) / 2, b = u1 - u0, h = y1 - y0;
      leiste(um, y1 - RB, b, RB, 0.1, 0.08, RAHMEN);                                          // Rahmen oben
      leiste(um, y0, b, RB, 0.1, 0.08, RAHMEN);                                               // unten
      leiste(u0 + RB / 2, y0 + RB, RB, h - 2 * RB, 0.1, 0.08, RAHMEN);                        // links
      leiste(u1 - RB / 2, y0 + RB, RB, h - 2 * RB, 0.1, 0.08, RAHMEN);                        // rechts
      farbe.quad(q(u0, 0.03, y1 - RB), q(u1, 0.03, y1 - RB), q(u1, 0.13, y1 - RB), q(u0, 0.13, y1 - RB), unten, RAHMEN);
      farbe.quad(q(u0 + RB, 0.1, y0 + RB), q(u1 - RB, 0.1, y0 + RB), q(u1 - RB, 0.1, y1 - RB), q(u0 + RB, 0.1, y1 - RB),
        [nx, 0, nz], MILCHGLAS);
      leiste(um, y0 - 0.03, b + 0.06, 0.03, 0.14, 0.1, BANK);                                 // Fensterbank
      farbe.quad(q(u0 - 0.03, 0.03, y0 - 0.03), q(u1 + 0.03, 0.03, y0 - 0.03), q(u1 + 0.03, 0.17, y0 - 0.03),
        q(u0 - 0.03, 0.17, y0 - 0.03), unten, BANK);
    }
  }

  // ---------- Carport: Holzblende rundum, Holzdecke unter dem Dach ----------
  {
    const BLENDE = C('#4a3528'), DECKE = C('#76563c'), y = CARPORT_TRAUFE;
    for (let i = 0; i < 4; i++) {
      const a = CARPORT[i], b = CARPORT[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [tx, tz] = norm(b[0] - a[0], b[1] - a[1]);
      farbe.box((a[0] + b[0]) / 2 - tz * 0.02, y - 0.3, (a[1] + b[1]) / 2 + tx * 0.02, L + 0.08, 0.32, 0.05, tx, tz, BLENDE);
    }
    const [p0, p1, p2, p3] = CARPORT.map(([x, z]) => [x, y - 0.06, z]);
    farbe.quad(p0, p1, p2, p3, [0, -1, 0], DECKE);
  }

  // ---------- Nr. 16: Treppe (3 Stufen) und Vordach vor der Doppelglastür im Giebel zur Einfahrt ----------
  {
    const [S, N] = GIEBEL16, L = Math.hypot(N[0] - S[0], N[1] - S[1]);
    const [tx, tz] = norm(N[0] - S[0], N[1] - S[1]), nx = -tz, nz = tx;                  // t nach Norden, n nach Osten
    const auf = (u, d) => [S[0] + tx * u + nx * d, S[1] + tz * u + nz * d];
    // Bezugshöhe wie streetLevel in nrw-level.js, darauf steht die gezeichnete Tür: Gelände 0,8 m vor der Wand
    const hs = [];
    for (let i = 0; i < 9; i++) hs.push(H(...auf(0.4 + (L - 0.8) * i / 8, 0.8)));
    hs.sort((a, b) => a - b);
    const base = Math.max(GIEBEL16_Y0, hs[3]), um = (TUER16[0] + TUER16[1]) / 2, BETON = C('#b8b7b1');
    let boden = Infinity;
    for (const u of [um - 1.1, um + 1.1]) for (const d of [0, 1.6]) boden = Math.min(boden, H(...auf(u, d)));
    [1.6, 1.3, 1.0].forEach((tiefe, i) => {                                              // unterste Stufe zuerst
      const oben = base + 0.17 * (i + 1), [cx, cz] = auf(um, tiefe / 2);
      farbe.box(cx, boden - 0.3, cz, 2.2, oben - boden + 0.3, tiefe, tx, tz, BETON);
      obstacles.push(linie(auf(um - 1.1, tiefe / 2), auf(um + 1.1, tiefe / 2), boden - 0.3, oben, tiefe));
    });
    // Vordach (Svens Foto 21.12.): schräge Glasplatte in einem grauen Metallrahmen, an der Wand höher als vorn
    const VB = 1.2, VT = 1.25, yH = base + 3.12, yV = base + 2.78, RAHMEN = C('#9a9ea1');
    const P3 = (u, d, y) => { const [x, z] = auf(u, d); return [x, y, z]; };
    const nL = Math.hypot(yH - yV, VT), gn = [nx * (yH - yV) / nL, VT / nL, nz * (yH - yV) / nL];
    glas.quad(P3(um - VB, 0.03, yH), P3(um + VB, 0.03, yH), P3(um + VB, VT, yV), P3(um - VB, VT, yV), gn);
    for (const s of [-1, 1]) {                                                           // seitliche Rahmenschenkel
      const u = um + s * VB;
      const a = P3(u, 0.03, yH), b = P3(u, VT, yV), c = P3(u, VT, yV - 0.09), d = P3(u, 0.03, yH - 0.09);
      farbe.quad(a, b, c, d, [s * tx, 0, s * tz], RAHMEN);
      farbe.quad(d, c, b, a, [-s * tx, 0, -s * tz], RAHMEN);
    }
    const [vx, vz] = auf(um, 0.07), [kx, kz] = auf(um, VT);
    farbe.box(vx, yH - 0.1, vz, 2 * VB + 0.1, 0.1, 0.14, tx, tz, RAHMEN);                // Schiene an der Wand
    farbe.box(kx, yV - 0.11, kz, 2 * VB + 0.1, 0.11, 0.09, tx, tz, RAHMEN);              // Vorderkante
  }

  // ---------- Nr. 16a: Treppe (3 Stufen) vor den zwei Türen in der Wand zur Einfahrt, gebaut wie die von Nr. 16 ----------
  {
    const [O, Wk] = NORD16A, L = Math.hypot(Wk[0] - O[0], Wk[1] - O[1]);
    const [tx, tz] = norm(Wk[0] - O[0], Wk[1] - O[1]), nx = -tz, nz = tx;                // t nach Westen, n nach Norden
    const auf = (u, d) => [O[0] + tx * u + nx * d, O[1] + tz * u + nz * d];
    const hs = [];                                                                       // Bezugshöhe wie streetLevel
    for (let i = 0; i < 9; i++) hs.push(H(...auf(0.4 + (L - 0.8) * i / 8, 0.8)));
    hs.sort((a, b) => a - b);
    const base = Math.max(NORD16A_Y0, hs[3]), BETON = C('#b8b7b1');
    const um = (TUEREN16A[0] + TUEREN16A[1]) / 2, B = TUEREN16A[1] - TUEREN16A[0] + 0.5;  // beide Türen, je 25 cm Rand
    let boden = Infinity;
    for (const u of [um - B / 2, um + B / 2]) for (const d of [0, 1.6]) boden = Math.min(boden, H(...auf(u, d)));
    [1.6, 1.3, 1.0].forEach((tiefe, i) => {                                              // unterste Stufe zuerst
      const oben = base + 0.17 * (i + 1), [cx, cz] = auf(um, tiefe / 2);
      farbe.box(cx, boden - 0.3, cz, B, oben - boden + 0.3, tiefe, tx, tz, BETON);
      obstacles.push(linie(auf(um - B / 2, tiefe / 2), auf(um + B / 2, tiefe / 2), boden - 0.3, oben, tiefe));
    });
  }

  // ---------- Hof gepflastert (Svens rote Linie, 22.12.) ----------
  // Graues Rechteckpflaster zwischen Nr. 16, 16a und den Zäunen: an der Wand von 16a entlang bis an den Zaun „Im
  // Bonnenfeld“, an dem nach Norden bis auf Höhe der Ecke hinter den Mülltonnen, quer zu deren Zaun, an dem nach
  // Norden bis zur Torlinie, durch das Tor, vom rechten Mauerblock zur Nordecke von Nr. 16 (dahinter der Vorgarten)
  // und am Giebel von Nr. 16 entlang. Zwischen den Hausecken weiter nach Westen bis zur Tiefgaragenrampe (am Beet
  // entlang, bis an die Treppe von 16a) und die Rampe hinunter bis ans Tor (Sven, 22.12.: „den Rest des Platzes bis zum
  // Garagentor“), alles im selben Raster. Unter den Treppen und Pfeilern liegt es mit (verdeckt). Die Ränder ohne Wand
  // oder Zaun bekommen einen hellen Kantenstein.
  {
    const T = 0.5, KACHEL = 0.8, AUF = 0.04, KANTE = C('#c9c8c2');
    const Ex = -ux, Ez = -uz;                                                            // Rasterachsen: Osten entlang der Torlinie, Süden
    const lokal = (p) => [(p[0] - gx) * Ex + (p[1] - gz) * Ez, (p[0] - gx) * dx + (p[1] - gz) * dz];
    const xz = (a, b) => [gx + Ex * a + dx * b, gz + Ez * a + dz * b];
    const welt = (a, b) => { const [x, z] = xz(a, b); return [x, H(x, z) + AUF, z]; };
    const plus = (p, s, q, t = 0, r = [0, 0]) => [p[0] + q[0] * s + r[0] * t, p[1] + q[1] * s + r[1] * t];
    const [NW, NO] = [NORD16A[1], NORD16A[0]], [S16, N16] = GIEBEL16;
    const w16a = norm(NO[0] - NW[0], NO[1] - NW[1]), in16a = [-w16a[1], w16a[0]];         // entlang der Wand nach Osten, ins Haus
    const g16 = norm(N16[0] - S16[0], N16[1] - S16[1]), in16 = [g16[1], -g16[0]];         // Giebel nach Norden, ins Haus (Westen)
    const [ZB0, ZB1, ZB2] = ZAUN_BONNENFELD;
    const F1 = schnitt(NO, w16a, ZB1, ZB2);                                              // Wandflucht von 16a am Zaun
    const M1 = plus(muell1, 0.05, [ux, uz], 0.05, [dx, dz]);                              // Ecke hinter den Mülltonnen, außen
    const F2 = schnitt(M1, [-ux, -uz], ZB0, ZB1);                                        // deren Flucht am Zaun
    const { u0: r0, u1: r1, v0: s0, v1: s1, wand } = RAMPE, beetS = s0 - wand;           // Rampe (u, v), Südkante des Beets
    const rand = [
      plus(NW, 0.1, in16a), plus(NO, 0.1, in16a), F1, ZB1, F2, M1,
      plus(muell0, 0.05, [ux, uz]), an(TOR_HALB + 0.3), plus(N16, 0.1, in16), plus(S16, 0.1, in16),
      rampeP(RAMPE.beetU[1] - 0.04, beetS), rampeP(r1, beetS), rampeP(r1, s1 + wand),    // am Beet entlang, oben an der Rampe
    ].map(lokal);
    pflastern(hof, rand, welt, KACHEL, T);
    // Rampenboden: dasselbe Raster, Höhe vom Rampenboden (oben genau auf dem Gelände, also nahtlos)
    pflastern(hof, [rampeP(r0, s0), rampeP(r1, s0), rampeP(r1, s1), rampeP(r0, s1)].map(lokal), (a, b) => {
      const [x, z] = xz(a, b), [u, v] = rampeUV(x, z);
      return [x, rampeBoden(H, u, v) + AUF, z];
    }, KACHEL, T);
    // Kantenstein 10 cm breit, 2 cm über dem Pflaster, 12 cm tief; Mittellinie von a nach b (Welt [x, z])
    const kante = (a, b) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / T));
      const [lx, lz] = norm(b[0] - a[0], b[1] - a[1]), qx = -lz, qz = lx;
      const at = (m, s) => { const x = a[0] + (b[0] - a[0]) * m + qx * 0.05 * s, z = a[1] + (b[1] - a[1]) * m + qz * 0.05 * s; return [x, H(x, z) + AUF + 0.02, z]; };
      const tief = (p) => [p[0], p[1] - 0.14, p[2]];
      for (let i = 0; i < n; i++) {
        const a0 = at(i / n, -1), a1 = at(i / n, 1), b0 = at((i + 1) / n, -1), b1 = at((i + 1) / n, 1);
        farbe.quad(a0, b0, b1, a1, [0, 1, 0], KANTE);
        farbe.quad(tief(a0), tief(b0), b0, a0, [-qx, 0, -qz], KANTE);
        farbe.quad(tief(a1), tief(b1), b1, a1, [qx, 0, qz], KANTE);
      }
    };
    kante(NO, F1);                                                                       // neben 16a bis an den Zaun
    kante(F2, M1);                                                                       // vor der Ecke der Mülltonnen
    kante(an(TOR_HALB), an(-TOR_HALB));                                                  // im Tor
    kante(plus(an(TOR_HALB + 0.05), 0.21, [dx, dz]), N16);                               // zum Vorgarten von Nr. 16
  }

  // ---------- Tiefgarage: Blumenbeet, Rampe mit Stützwänden, Sektionaltor ----------
  {
    const { u0, u1, v0, v1, wand, tor, torH, beetU } = RAMPE;
    const V = (u, v, y) => { const [x, z] = rampeP(u, v); return [x, y, z]; };
    const Hp = (u, v) => H(...rampeP(u, v)), boden = (u, v) => rampeBoden(H, u, v);
    const [ex, ez] = RAMPE.e, sx = -ez, sz = ex;                                      // e nach Osten, s nach Süden
    const BETON = C('#a7a8a4'), KRONE = C('#bebdb8');
    const us = [u0];
    for (let u = Math.ceil(u0); u < u1; u++) if (u - u0 > 0.3 && u1 - u > 0.3) us.push(u);
    if (!us.includes(RAMPE.uFlach)) us.push(RAMPE.uFlach);
    us.push(u1); us.sort((a, b) => a - b);
    let torKrone = 0;                                                                 // Oberkante der Torwand (unten gesetzt)
    // Den Boden pflastert der Hof-Abschnitt oben (4 cm über dem Rampenboden)
    {   // Entwässerungsrinne quer vor dem Tor, auf dem Pflaster
      const a = u0 + 0.6, b = a + 0.18, y = boden(a, v0) + 0.05;
      farbe.quad(V(a, v0, y), V(b, v0, y), V(b, v1, y), V(a, v1, y), [0, 1, 0], C('#3b3d3f'));
    }
    // Stützwände: Oberkante knapp über dem Gelände daneben, unten bis unter den Rampenboden → zum Tor hin dreieckig
    const wandZug = (vi, vo, ueber) => {
      const krone = (u) => Math.max(Hp(u, vi), Hp(u, vo), Hp(u, vo + Math.sign(vo - vi) * 0.3)) + ueber;
      for (let i = 0; i + 1 < us.length; i++) {
        const a = us[i], b = us[i + 1], ka = krone(a), kb = krone(b);
        const fa = boden(a, vi) - 0.2, fb = boden(b, vi) - 0.2, oa = Hp(a, vo) - 0.4, ob = Hp(b, vo) - 0.4;
        const nI = Math.sign(vi - vo);                                                // Innenseite zeigt zur Rampe
        farbe.quad(V(a, vi, fa), V(b, vi, fb), V(b, vi, kb), V(a, vi, ka), [sx * nI, 0, sz * nI], BETON);
        farbe.quad(V(a, vo, oa), V(b, vo, ob), V(b, vo, kb), V(a, vo, ka), [-sx * nI, 0, -sz * nI], BETON);
        farbe.quad(V(a, vi, ka), V(b, vi, kb), V(b, vo, kb), V(a, vo, ka), [0, 1, 0], KRONE);
        const m = (a + b) / 2, km = krone(m);
        obstacles.push({ ...linie(rampeP(a, (vi + vo) / 2), rampeP(b, (vi + vo) / 2), Math.min(fa, fb) - 1, km - 0.25, wand + 0.1), top: 1.0 });
      }
      const b = u1, kb = krone(b), fb = boden(b, vi) - 0.2;                           // Stirnseite oben
      farbe.quad(V(b, vi, fb), V(b, vo, fb), V(b, vo, kb), V(b, vi, kb), [ex, 0, ez], BETON);
    };
    wandZug(v0, v0 - wand, 0.1);                                                      // Beetseite
    wandZug(v1, v1 + wand, 0.1);                                                      // Gartenseite
    if (u0 - 0.25 > beetU[0] + 0.2) {   // niedrige Mauer westlich vom Tor (falls das Tor weiter östlich steht als das Beet anfängt)
      const vi = v0, vo = v0 - wand, ws = [beetU[0]];
      for (let u = Math.ceil(beetU[0] + 0.3); u < u0 - 0.55; u++) ws.push(u);
      ws.push(u0 - 0.25);
      const krone = (u) => Math.max(Hp(u, vi), Hp(u, vi + 0.3), Hp(u, vo), Hp(u, vo - 0.3)) + 0.1;
      const fuss = (u) => Math.min(Hp(u, vi), Hp(u, vo - 0.3)) - 0.3;
      for (let i = 0; i + 1 < ws.length; i++) {
        const a = ws[i], b = ws[i + 1], ka = krone(a), kb = krone(b), la = fuss(a), lb = fuss(b);
        farbe.quad(V(a, vo, la), V(b, vo, lb), V(b, vo, kb), V(a, vo, ka), [-sx, 0, -sz], BETON);
        farbe.quad(V(a, vi, la), V(b, vi, lb), V(b, vi, kb), V(a, vi, ka), [sx, 0, sz], BETON);
        farbe.quad(V(a, vi, ka), V(b, vi, kb), V(b, vo, kb), V(a, vo, ka), [0, 1, 0], KRONE);
      }
      const a = ws[0], ka = krone(a), la = fuss(a);
      farbe.quad(V(a, vo, la), V(a, vi, la), V(a, vi, ka), V(a, vo, ka), [-ex, 0, -ez], BETON);
    }
    // Blumenbeet an der Südwand von Nr. 16: dunkle Erde, Kante aus Beton am Ostende und neben dem oberen Rampenende
    {
      const b0 = 0.02, b1 = v0 - wand, ERDE = C('#4a3527');
      const ub = [beetU[0]];
      for (let u = Math.ceil(beetU[0] + 0.01); u < beetU[1]; u++) ub.push(u);
      ub.push(beetU[1]);
      // Erde dem Gelände nach (es fällt zur Rampe hin ab), quer in zwei Streifen
      const bv = [b0, (b0 + b1) / 2, b1], E = (u, v) => V(u, v, Hp(u, v) + 0.08);
      for (let i = 0; i + 1 < ub.length; i++) for (let j = 0; j < 2; j++) {
        const a = ub[i], b = ub[i + 1], c = bv[j], d = bv[j + 1];
        farbe.quad(E(a, c), E(b, c), E(b, d), E(a, d), [0, 1, 0], ERDE);
      }
      const kante = (ua, ub2, va, vb) => {
        const [cx, cz] = rampeP((ua + ub2) / 2, (va + vb) / 2), y = Math.min(Hp(ua, va), Hp(ub2, vb)) - 0.2;
        const lu = Math.abs(ub2 - ua), lv = Math.abs(vb - va);
        if (lu >= lv) farbe.box(cx, y, cz, lu, Math.max(Hp(ua, va), Hp(ub2, vb)) + 0.15 - y, Math.max(lv, 0.08), ex, ez, KRONE);
        else farbe.box(cx, y, cz, lv, Math.max(Hp(ua, va), Hp(ub2, vb)) + 0.15 - y, Math.max(lu, 0.08), sx, sz, KRONE);
      };
      kante(beetU[1] - 0.08, beetU[1], b0, b1);                                       // Ostende
      kante(u1, beetU[1], b1 - 0.08, b1);                                             // Süden, wo die Stützwand schon aufhört
    }
    // Torwand an der Westecke von Nr. 16: Beton (0,25 m) über die ganze Breite samt Stützwänden, oben knapp über
    // dem Rasen dahinter; darin das graue Sektionaltor (Paneele mit Fugen), etwas zurückgesetzt
    {
      const D_ = 0.25, uc = u0 - D_ / 2, va = v0 - wand, vb = v1 + wand;
      const rasen = Math.max(Hp(u0 - 0.5, v0), Hp(u0 - 0.5, (v0 + v1) / 2), Hp(u0 - 0.5, v1));
      const kN = Math.max(Hp(u0, v0), Hp(u0, va)) + 0.15, kS = Math.max(Hp(u0, v1), Hp(u0, vb)) + 0.1;
      const top = Math.max(kN, kS, rasen + 0.1), f0 = boden(u0, v0) - 0.2, y0 = boden(u0, tor[0]), y1 = y0 + torH;
      const block = (vA, vB, yA, yB) => {
        const [cx, cz] = rampeP(uc, (vA + vB) / 2);
        farbe.box(cx, yA, cz, vB - vA, yB - yA, D_, sx, sz, BETON);
      };
      block(va, tor[0], f0, top);                                                     // links und rechts vom Tor
      block(tor[1], vb, f0, top);
      block(tor[0], tor[1], y1, top);                                                 // Sturz
      const [kx, kz] = rampeP(uc, (va + vb) / 2);
      farbe.box(kx, top, kz, vb - va + 0.04, 0.04, D_ + 0.04, sx, sz, KRONE);         // Abdeckung
      const ut = u0 - 0.17, nO = [ex, 0, ez];
      farbe.quad(V(ut, tor[0], y0 - 0.2), V(ut, tor[1], y0 - 0.2), V(ut, tor[1], y1), V(ut, tor[0], y1), nO, C('#9a9ea2'));
      for (let y = y0 + 0.5; y < y1 - 0.1; y += 0.5) {                                // Fugen zwischen den Paneelen
        const [cx, cz] = rampeP(ut + 0.01, (tor[0] + tor[1]) / 2);
        farbe.box(cx, y - 0.015, cz, 0.012, 0.03, tor[1] - tor[0], ex, ez, C('#73777b'));
      }
      const [gx2, gz2] = rampeP(ut + 0.02, (tor[0] + tor[1]) / 2);
      farbe.box(gx2, y0 + 0.9, gz2, 0.03, 0.06, 0.25, ex, ez, C('#3d4043'));          // Griff
      obstacles.push({ ...linie(rampeP(uc, va), rampeP(uc, vb), f0 - 1, top, D_), top: 2.0 });
      torKrone = top + 0.04;
    }
    // Grauer Zaun, 60 cm (Sven, 22.12., rote Linie): auf der Torwand und auf der Stützwand zum Garten, bis dorthin, wo das
    // Pflaster vor 16a anfängt; die Einfahrt oben bleibt frei. Pfosten je Meter, Unter- und Obergurt, Stäbe alle 12 cm.
    {
      const GRAU = C('#8e9297'), va0 = v0 - wand / 2, vz = v1 + wand / 2, uEnde = 6.0, uc = u0 - 0.125;   // Kronenmitten
      const kS = (u) => Math.max(Hp(u, v1), Hp(u, v1 + wand), Hp(u, v1 + wand + 0.3)) + 0.1;   // Krone wie wandZug
      const pkt = [];
      for (let k = 0; k <= 4; k++) pkt.push(V(uc, va0 + (vz - va0) * k / 4, torKrone));            // Torwand, von Norden
      for (const u of us) if (u > uc + 0.5 && u < uEnde - 0.3) pkt.push(V(u, vz, kS(u)));
      pkt.push(V(uEnde, vz, kS(uEnde)));
      for (let k = 0; k + 1 < pkt.length; k++) {
        const a = pkt[k], b = pkt[k + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), [lx, lz] = norm(b[0] - a[0], b[2] - a[2]);
        const n = Math.max(1, Math.round(len / 0.12)), ox = -lz * 0.02, oz = lx * 0.02;
        for (let i = 1; i < n; i++) {
          const m = i / n;
          farbe.box(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m + 0.06, a[2] + (b[2] - a[2]) * m, 0.02, 0.5, 0.02, lx, lz, GRAU);
        }
        for (const h of [0.06, 0.56]) {                                                // Gurte 4 × 4 cm
          const A = [a[0], a[1] + h, a[2]], B = [b[0], b[1] + h, b[2]], o = (P, s, dy) => [P[0] + ox * s, P[1] + dy, P[2] + oz * s];
          farbe.quad(o(A, 1, 0.04), o(B, 1, 0.04), o(B, -1, 0.04), o(A, -1, 0.04), [0, 1, 0], GRAU);
          farbe.quad(o(A, 1, 0), o(B, 1, 0), o(B, 1, 0.04), o(A, 1, 0.04), [-lz, 0, lx], GRAU);
          farbe.quad(o(A, -1, 0), o(B, -1, 0), o(B, -1, 0.04), o(A, -1, 0.04), [lz, 0, -lx], GRAU);
        }
        obstacles.push({ ...linie([a[0], a[2]], [b[0], b[2]], Math.min(a[1], b[1]) - 0.3, Math.max(a[1], b[1]) + 0.6, 0.1), top: 0.2 });
      }
      pkt.forEach((p, k) => {                                                           // Pfosten 5 × 5 cm
        const q = pkt[Math.min(k + 1, pkt.length - 1)], r = pkt[Math.max(k - 1, 0)], [lx, lz] = norm(q[0] - r[0], q[2] - r[2]);
        farbe.box(p[0], p[1] - 0.02, p[2], 0.05, 0.64, 0.05, lx, lz, GRAU);
      });
    }
  }

  // ---------- Nr. 16a: Außentreppe, Anbau und Terrasse an der Westseite (Svens Fotos 21./22.12.) ----------
  // Zweiläufige Treppe an der Giebelwand, je Lauf 12 Stufen (Svens Fotos 22.12.): der untere Lauf (außen,
  // Metallgeländer) steigt vom Boden unter der Terrasse nach Norden zum Zwischenpodest an der Hausecke (gut 2 m hoch),
  // der obere Lauf (an der Wand, weiß gemauert mit Brüstung) von dort nach Süden hinauf auf die Terrasse. Die Terrasse
  // liegt auf Höhe des Obergeschosses (TERR16A_Y), fängt oben an der Treppe an und reicht bis zur Südecke des Hauses,
  // gut 3 m tief, mit dunkler Plattenkante und Glasgeländer; die obere Tür im Giebel geht auf sie hinaus. Darunter der
  // Anbau nur unter der inneren Hälfte, außen bündig mit der Brüstung (Sven, 22.12., mit Foto): die äußere Hälfte der
  // Terrasse steht frei, man kann sich darunter stellen; dorthin gehen Tür und Fenster des Anbaus (nach Westen).
  // Runde Lampen an der Wand.
  {
    const [N, S] = WEST16A, L = Math.hypot(S[0] - N[0], S[1] - N[1]);
    const [tx, tz] = norm(S[0] - N[0], S[1] - N[1]);                    // t nach Süden, n nach Westen (vom Haus weg)
    const nx = -tz, nz = tx;
    const auf = (u, d) => [N[0] + tx * u + nx * d, N[1] + tz * u + nz * d];
    const P3 = (u, d, y) => { const [x, z] = auf(u, d); return [x, y, z]; };
    const BETON = C('#c5c2bb'), WEISS = C('#f4f4f2'), SOCKEL = C('#3b3f44'), STAHL = C('#a6aaae');
    const DUNKEL = C('#2e3135'), KANTE = C('#3a3d42'), LAMPE = C('#ecebe4');
    const BLAU = C('#334060'), SCHEIBE = C('#26303a');                   // Rahmen dunkelblau wie BLAU16A in much-houses.js (Sven, 22.12.)
    const Y = TERR16A_Y, lauf = 0.25, n2 = 12;                           // je Lauf 12 Stufen
    const uP0 = 0.1, uP1 = 1.25;                                         // Zwischenpodest an der Nordecke
    const uL = uP1 + n2 * lauf;                                          // oben an der Treppe: hier fängt die Terrasse an
    const vO0 = 0.05, vO1 = 1.25, vW = 1.45;                             // oberer Lauf an der Wand, weiße Brüstung bis vW
    const vU0 = vW + 0.05, vU1 = vU0 + 1.15;                             // unterer Lauf außen daneben
    const aS = L - 0.2, aW = vW;                                         // Anbau von uL bis zur Südwand, Westwand bündig mit der Brüstung
    const tS = L + 0.02, tW = 3.3;                                       // Terrassenplatte: Süd- und Westkante (Nordkante bei uL)
    const tuer = [uL + 0.5, uL + 1.45];                                  // obere Tür im Giebel

    let g = Infinity;                                                    // tiefster Punkt unter allem
    for (let u = uP0; u <= aS; u += 0.5) for (const d of [0.3, (vU0 + vU1) / 2, tW - 0.3]) g = Math.min(g, H(...auf(u, d)));
    const r = (Y - g) / (2 * n2), hP = g + n2 * r;                       // Steigung, Höhe des Zwischenpodests
    // dunkelblauer Rahmen um eine Öffnung b × h ab y0 (Mitte um), 6 cm breit, von d0 bis d0 + 8 cm vor der Fläche
    const rahmen = (um, d0, y0, b, h, mitUnten = true) => {
      const RB = 0.06, leiste = (u, y, len, hh) => { const [x, z] = auf(u, d0 + 0.04); farbe.box(x, y, z, len, hh, 0.08, tx, tz, BLAU); };
      leiste(um, y0 + h, b + 2 * RB, RB);
      if (mitUnten) leiste(um, y0 - RB, b + 2 * RB, RB);
      leiste(um - (b + RB) / 2, y0, RB, h);
      leiste(um + (b + RB) / 2, y0, RB, h);
    };

    // Zwischenpodest: Platte über beide Läufe, weißer Pfeiler an der Außenecke, unter dem oberen Lauf weiß zu
    {
      const [cx, cz] = auf((uP0 + uP1) / 2, (vO0 + vU1) / 2);
      farbe.box(cx, hP - 0.25, cz, uP1 - uP0, 0.25, vU1 - vO0, tx, tz, BETON);
      obstacles.push({ ...linie(auf(uP0, (vO0 + vU1) / 2), auf(uP1, (vO0 + vU1) / 2), hP - 0.25, hP, vU1 - vO0), top: 0.3 });
      const [sx, sz] = auf(uP0 + 0.22, vU1 - 0.22);
      farbe.box(sx, g - 0.3, sz, 0.4, hP - 0.25 - (g - 0.3), 0.4, tx, tz, WEISS);
      const [wx, wz] = auf((uP0 + uP1) / 2, (vO0 + vW) / 2);
      farbe.box(wx, g - 0.3, wz, uP1 - uP0, hP - 0.25 - (g - 0.3), vW - vO0, tx, tz, WEISS);
    }
    // oberer Lauf: massiv und weiß bis zum Boden, oben Betonstufen
    for (let j = 0; j < n2; j++) {
      const ua = uP1 + j * lauf, oben = hP + (j + 1) * r;
      const [cx, cz] = auf(ua + lauf / 2, (vO0 + vO1) / 2);
      farbe.box(cx, g - 0.3, cz, lauf, oben - 0.04 - (g - 0.3), vO1 - vO0, tx, tz, WEISS);
      farbe.box(cx, oben - 0.04, cz, lauf, 0.04, vO1 - vO0, tx, tz, BETON);
      obstacles.push(linie(auf(ua, (vO0 + vO1) / 2), auf(ua + lauf, (vO0 + vO1) / 2), g - 0.3, oben, vO1 - vO0));
    }
    // weiße Brüstung außen am oberen Lauf: vom Boden bis 1 m über die Stufen, oben schräg
    {
      const o0 = hP + r, o1 = Y;
      const a0 = P3(uP1, vW, g - 0.3), a1 = P3(uL, vW, g - 0.3), b1 = P3(uL, vW, o1 + 1.0), b0 = P3(uP1, vW, o0 + 1.0);
      farbe.quad(a0, a1, b1, b0, [nx, 0, nz], WEISS);                                    // Außenseite
      const i0 = P3(uP1, vO1, o0), i1 = P3(uL, vO1, o1), j1 = P3(uL, vO1, o1 + 1.0), j0 = P3(uP1, vO1, o0 + 1.0);
      farbe.quad(i1, i0, j0, j1, [-nx, 0, -nz], WEISS);                                  // zu den Stufen
      farbe.quad(j0, b0, b1, j1, [0, 1, 0], C('#e6e5e0'));                               // Abdeckung
      farbe.quad(P3(uP1, vO1, o0), P3(uP1, vW, g - 0.3), P3(uP1, vW, o0 + 1.0), P3(uP1, vO1, o0 + 1.0), [-tx, 0, -tz], WEISS);
      obstacles.push(linie(auf(uP1, (vO1 + vW) / 2), auf(uL, (vO1 + vW) / 2), g - 0.3, Y + 1.0, vW - vO1));
    }
    // Tür im Giebel auf die Terrasse, mit Stangengriff und dunkelblauem Rahmen. Die weiße Front des Giebels (much-houses.js)
    // liegt 4 cm vor der Wand: Türblatt 4–9 cm, Rahmen 3–11 cm davor
    {
      const um = (tuer[0] + tuer[1]) / 2;
      const [dx, dz] = auf(um, 0.065);
      farbe.box(dx, Y, dz, tuer[1] - tuer[0], 2.15, 0.05, tx, tz, DUNKEL);                // Tür oben im Giebel
      rahmen(um, 0.03, Y, tuer[1] - tuer[0], 2.15, false);
      const [hx, hz] = auf(um + 0.32, 0.105);
      farbe.box(hx, Y + 0.75, hz, 0.03, 0.7, 0.03, tx, tz, STAHL);
    }
    // unterer Lauf: Betonplatten, unten offen; steigt von Süden (Boden) nach Norden zum Zwischenpodest
    for (let i = 0; i < n2; i++) {
      const ua = uP1 + (n2 - 1 - i) * lauf, oben = g + (i + 1) * r;
      const [cx, cz] = auf(ua + lauf / 2, (vU0 + vU1) / 2);
      const dick = Math.min(0.3, oben - g + 0.3);
      farbe.box(cx, oben - dick, cz, lauf, dick, vU1 - vU0, tx, tz, BETON);
      obstacles.push(linie(auf(ua, (vU0 + vU1) / 2), auf(ua + lauf, (vU0 + vU1) / 2), g - 0.3, oben, vU1 - vU0));
    }
    farbe.quad(P3(uL, vU1, g), P3(uP1, vU1, hP - 0.25), P3(uP1, vU1, hP - 0.55), P3(uL - 0.6, vU1, g),
      [nx, 0, nz], C('#b9b6af'));                                                          // Wange außen, schräg
    // Metallgeländer: Stäbe alle 12 cm und Handlauf, außen am unteren Lauf und um das Zwischenpodest
    const gitter = (a, b, ha, hb) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 0.12));
      const [lx, lz] = norm(b[0] - a[0], b[1] - a[1]);
      for (let k = 0; k <= n; k++) {
        const m = k / n;
        farbe.box(a[0] + (b[0] - a[0]) * m, ha + (hb - ha) * m, a[1] + (b[1] - a[1]) * m, 0.025, 0.95, 0.025, lx, lz, STAHL);
      }
      const A = [a[0], ha + 0.95, a[1]], B = [b[0], hb + 0.95, b[1]], ox = -lz * 0.03, oz = lx * 0.03;
      farbe.quad([A[0] + ox, A[1], A[2] + oz], [B[0] + ox, B[1], B[2] + oz], [B[0] - ox, B[1], B[2] - oz], [A[0] - ox, A[1], A[2] - oz], [0, 1, 0], STAHL);
      farbe.quad([A[0] + ox, A[1] - 0.05, A[2] + oz], [B[0] + ox, B[1] - 0.05, B[2] + oz], [B[0] + ox, B[1], B[2] + oz], [A[0] + ox, A[1], A[2] + oz], [-lz, 0, lx], STAHL);
      farbe.quad([B[0] - ox, B[1] - 0.05, B[2] - oz], [A[0] - ox, A[1] - 0.05, A[2] - oz], [A[0] - ox, A[1], A[2] - oz], [B[0] - ox, B[1], B[2] - oz], [lz, 0, -lx], STAHL);
      obstacles.push(linie(a, b, Math.min(ha, hb), Math.max(ha, hb) + 1.0, 0.08));
    };
    gitter(auf(uL - 0.05, vU1 - 0.04), auf(uP1, vU1 - 0.04), g + r, hP);
    gitter(auf(uP1, vU1 - 0.04), auf(uP0 + 0.04, vU1 - 0.04), hP, hP);
    gitter(auf(uP0 + 0.04, vU1 - 0.04), auf(uP0 + 0.04, vO0 + 0.05), hP, hP);

    // Anbau unter der inneren Hälfte der Terrasse: weiß, dunkler Sockel, von oben an der Treppe bis zur Südwand. Nach
    // Westen unter der freien Hälfte (Svens Foto 22.12.) links die Tür (Drücker rechts), rechts nahe der Südecke ein Fenster.
    {
      const [px, pz] = auf((uL + aS) / 2, aW / 2);
      farbe.box(px, g - 0.5, pz, aS - uL, Y - 0.3 - (g - 0.5), aW, tx, tz, WEISS);
      farbe.box(px, g - 0.5, pz, aS - uL + 0.02, 0.8, aW + 0.02, tx, tz, SOCKEL);
      obstacles.push({ ...linie(auf(uL, aW / 2), auf(aS, aW / 2), g - 0.5, Y, aW), top: 2.2 });
      const tm = uL + 1.15;                                                                // Mitte der Tür
      const [dx, dz] = auf(tm, aW + 0.03);
      farbe.box(dx, g, dz, 1.0, 2.1, 0.06, tx, tz, DUNKEL);                                // Tür nach Westen
      rahmen(tm, aW, g, 1.0, 2.1, false);
      const [hx, hz] = auf(tm + 0.38, aW + 0.07);
      farbe.box(hx, g + 0.95, hz, 0.14, 0.03, 0.03, tx, tz, STAHL);                        // Drücker
      const fm = aS - 0.75, [fx, fz] = auf(fm, aW + 0.02);
      farbe.box(fx, g + 1.0, fz, 0.8, 1.1, 0.04, tx, tz, SCHEIBE);                         // Fenster nach Westen
      rahmen(fm, aW, g + 1.0, 0.8, 1.1);
      const [bx, bz] = auf(fm, aW + 0.06);
      farbe.box(bx, g + 0.91, bz, 1.0, 0.03, 0.12, tx, tz, STAHL);                         // Fensterbank
    }
    // Terrasse: Platte mit dunkler Kante von oben an der Treppe bis zur Südecke; außen steht sie 1,85 m frei über den
    // Anbau, dort unten hell verputzt. Glasgeländer mit Pfosten und Handlauf
    {
      const [px, pz] = auf((uL + tS) / 2, tW / 2);
      farbe.box(px, Y - 0.3, pz, tS - uL, 0.3, tW, tx, tz, KANTE);
      farbe.box(px, Y - 0.035, pz, tS - uL - 0.04, 0.04, tW - 0.04, tx, tz, BETON);
      farbe.quad(P3(uL, aW, Y - 0.3), P3(tS, aW, Y - 0.3), P3(tS, tW, Y - 0.3), P3(uL, tW, Y - 0.3), [0, -1, 0], C('#dddcd7'));   // Unterseite
      obstacles.push({ ...linie(auf(uL, tW / 2), auf(tS, tW / 2), Y - 0.3, Y, tW), top: 0.3 });
    }
    const gelaender = (ua, va, ub, vb, dir) => {
      const a = P3(ua, va, Y + 0.06), b = P3(ub, vb, Y + 0.06), a1 = P3(ua, va, Y + 1.0), b1 = P3(ub, vb, Y + 1.0);
      glas.quad(a, b, b1, a1, [dir[0], 0, dir[1]]);
      glas.quad(a1, b1, b, a, [-dir[0], 0, -dir[1]]);
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]), [lx, lz] = norm(b[0] - a[0], b[2] - a[2]);
      farbe.box((a[0] + b[0]) / 2, Y + 1.0, (a[2] + b[2]) / 2, len, 0.05, 0.05, lx, lz, STAHL);
      const n = Math.max(1, Math.round(len / 1.2));
      for (let k = 0; k <= n; k++) {
        const m = k / n;
        farbe.box(a[0] + (b[0] - a[0]) * m, Y, a[2] + (b[2] - a[2]) * m, 0.04, 1.0, 0.04, lx, lz, STAHL);
      }
      obstacles.push(linie([a[0], a[2]], [b[0], b[2]], Y, Y + 1.05, 0.12));
    };
    const ra = tW - 0.06, su = tS - 0.06;
    gelaender(uL + 0.02, vW - 0.04, uL + 0.02, ra, [-tx, -tz]);                            // Nordseite, ab der Brüstung
    gelaender(uL + 0.02, ra, su, ra, [nx, nz]);                                            // Westseite
    gelaender(su, ra, su, 0.1, [tx, tz]);                                                  // Südseite
    // Weg und Platz (Svens Fotos 22.12.: erst der kleine Weg unter seiner roten Linie, dann „bis zur weißen Linie
    // pflastern“, dann „auch hinter dem Haus“): Kleinpflaster auf dem Gelände von der Mauer der Tiefgaragenrampe (dort
    // stand Sven) außen an der Treppe vorbei, vor dem Anbau unter der Terrasse durch und hinter dem ganzen Haus bis an
    // die Zäune; außen bis 6 m vor die Giebelwand (seine weiße Linie). Dort und neben der Ostecke ein heller Betonbord.
    {
      const uS = 1.05, D = 6.0, T = 0.5, AUF = 0.04, BORD = C('#c9c8c2');      // Anfang an der Rampenmauer, Außenkante
      const hoch = (u, d) => H(...auf(u, d));
      const lok = (p) => { const qx = p[0] - N[0], qz = p[1] - N[1]; return [qx * tx + qz * tz, qx * nx + qz * nz]; };
      const [Z0, Z1, Z2] = ZAUN_SUED, SO = [DACH16A.SO[0], DACH16A.SO[2]];
      const uZaun = (d) => {                                                    // Zaun hinter dem Haus: u an der Stelle d
        const [px, pz] = auf(0, d), ex = Z2[0] - Z1[0], ez = Z2[1] - Z1[1];
        return ((Z1[0] - px) * ez - (Z1[1] - pz) * ex) / (tx * ez - tz * ex);
      };
      const ecke = lok(Z1), so = lok(SO);                                       // Zaunecke hinten, Südostecke des Hauses
      const ost = lok(schnitt(S, norm(SO[0] - S[0], SO[1] - S[1]), Z0, Z1));    // Flucht der Südwand am Zaun im Osten
      pflastern(pflaster, [[uS, vU1], [uS, D], [uZaun(D) - 0.05, D], [ecke[0] - 0.05, ecke[1] + 0.05], [ost[0], ost[1] + 0.05],
        so, [L, 0], [aS, 0], [aS, aW], [uL, aW], [uL, vU1]], (u, d) => P3(u, d, hoch(u, d) + AUF), 0.5, T);
      // Bord 8 cm breit, 6 cm über dem Pflaster, 10 cm im Boden; Mittellinie von a nach b, je [u, d]
      const bord = (a, b) => {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / T));
        const eu = (b[0] - a[0]) / len, ed = (b[1] - a[1]) / len;
        const qx = -ed * tx + eu * nx, qz = -ed * tz + eu * nz;                 // quer zum Bord (Welt)
        const at = (m, s) => [a[0] + (b[0] - a[0]) * m - ed * 0.04 * s, a[1] + (b[1] - a[1]) * m + eu * 0.04 * s];
        for (let i = 0; i < n; i++) {
          const [a0, a1, b0, b1] = [at(i / n, -1), at(i / n, 1), at((i + 1) / n, -1), at((i + 1) / n, 1)];
          const y = (p) => hoch(...p) + AUF + 0.06;
          farbe.quad(P3(...a0, y(a0)), P3(...b0, y(b0)), P3(...b1, y(b1)), P3(...a1, y(a1)), [0, 1, 0], BORD);
          farbe.quad(P3(...a0, y(a0) - 0.2), P3(...b0, y(b0) - 0.2), P3(...b0, y(b0)), P3(...a0, y(a0)), [-qx, 0, -qz], BORD);
          farbe.quad(P3(...a1, y(a1) - 0.2), P3(...b1, y(b1) - 0.2), P3(...b1, y(b1)), P3(...a1, y(a1)), [qx, 0, qz], BORD);
        }
      };
      bord([uS, D + 0.04], [uZaun(D + 0.04) - 0.05, D + 0.04]);                  // außen an Svens weißer Linie bis zum Zaun
      bord([so[0] - 0.04, so[1] + 0.04], [ost[0] - 0.04, ost[1] + 0.05]);        // neben der Ostecke bis an den Zaun
    }
    // Lampen: über dem oberen Lauf, neben der oberen Tür, außen an der Brüstung über dem unteren Lauf
    for (const [lu, lv, ly] of [[uP1 + 1.3, 0.05, Y + 0.8], [tuer[1] + 0.35, 0.05, Y + 1.85], [uL - 1.3, vW + 0.05, g + 2.8]]) {
      const [lx, lz] = auf(lu, lv);
      farbe.box(lx, ly, lz, 0.24, 0.24, 0.1, tx, tz, LAMPE);
    }
  }

  // ---------- Nr. 16a: Dachüberstand (Svens Foto 22.12.): weiße Ortgangbretter, graue Traufbretter, Untersicht ----
  // Die Dachflächen selbst verlängert fixDach16a in nrw-level.js mit denselben Punkten (dach16aPunkte).
  {
    const Pn = new Map(dach16aPunkte().map(([alt, neu]) => [alt, neu]));
    const { NW, NO, SO, SW, Rw, Rb } = DACH16A;
    const hoch = (p) => [p[0], p[1] + DACH16A.hoeher, p[2]];
    const [nw, no, so, sw, rw, rb] = [NW, NO, SO, SW, Rw, Rb].map(p => hoch(Pn.get(p)));
    const [rx, rz] = norm(Rb[0] - Rw[0], Rb[2] - Rw[2]);
    const BRETT = C('#f3f3f0'), TRAUF = C('#8f9397'), UNTER = C('#e2e1dc');
    const brett = (p, q, nrm, col, h = 0.2) => {                         // senkrechtes Brett unter der Dachkante
      const p1 = [p[0], p[1] - h, p[2]], q1 = [q[0], q[1] - h, q[2]];
      farbe.quad(p, q, q1, p1, nrm, col);
      farbe.quad(p, q, q1, p1, [-nrm[0], -nrm[1], -nrm[2]], col);
    };
    brett(nw, rw, [-rx, 0, -rz], BRETT); brett(rw, sw, [-rx, 0, -rz], BRETT);              // Westgiebel
    brett(no, rb, [rx, 0, rz], BRETT); brett(rb, so, [rx, 0, rz], BRETT);                  // Ostgiebel
    brett(nw, no, [rz, 0, -rx], TRAUF, 0.15); brett(sw, so, [-rz, 0, rx], TRAUF, 0.15);    // Traufen
    const unten = (p) => [p[0], p[1] - 0.04, p[2]];                                        // Untersicht der ganzen Dachfläche
    for (const [a, b, c] of [[nw, rb, no], [rb, nw, rw], [rw, so, rb], [so, rw, sw]]) farbe.tri(unten(a), unten(b), unten(c), [0, -1, 0], UNTER);
  }

  // ---------- Zusammenbauen ----------
  const group = new THREE.Group();
  group.name = 'muchSchulstrasse';
  const texS = steinTextur(), texZ = zaunTextur(), texP = pflasterTextur(), texH = hofTextur();
  const mats = [
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: texS }),
    new THREE.MeshLambertMaterial({ map: texZ, transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ color: '#cfe0e6', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
    // Pflaster liegt 4 cm über dem Gelände; polygonOffset, damit es auch auf schrägen Geländedreiecken vorn bleibt
    new THREE.MeshLambertMaterial({ map: texP, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    new THREE.MeshLambertMaterial({ map: texH, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  ];
  [farbe.mesh(mats[0]), stein.mesh(mats[1]), zaun.mesh(mats[2]), glas.mesh(mats[3]), pflaster.mesh(mats[4]), hof.mesh(mats[5])].forEach((m, i) => {
    if (!m) return;
    if (i < 2) m.castShadow = true;
    if (i >= 4) m.receiveShadow = true;
    group.add(m);
  });
  group.userData.dispose = () => {
    for (const m of group.children) m.geometry.dispose();
    for (const m of mats) m.dispose();
    texS.dispose(); texZ.dispose(); texP.dispose(); texH.dispose();
  };
  return { group, obstacles };
}
