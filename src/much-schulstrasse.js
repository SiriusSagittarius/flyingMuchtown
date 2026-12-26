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
 * - Pflaster (Sven, 22.12.): der Hof zwischen Nr. 16, 16a und den Zäunen grau (rote Linie), auch neben der Ostseite von
 *   16a bis an den Zaun, weiter zwischen den Häusern bis zur Tiefgaragenrampe und die Rampe hinunter bis ans Tor; an der
 *   Westseite von 16a Kleinpflaster von der Rampenmauer bis an den Zaun, 4,5 m breit (schwarze Linie), und hinter dem
 *   ganzen Haus.
 * - Vorgarten von Nr. 16 an der Straße (Sven, 22.12., Bild 37): an der Nordwand ein Erdbeet, vom Hof aus Pflaster
 *   bis 5 m westlich der Hausecke, dahinter Wiese bis an die Ecke des niedrigen Baus; von dort ein grüner Zaun quer
 *   bis an den Straßenzaun.
 * - Grauer Zaun, 60 cm, auf der Torwand der Tiefgarage samt ihren Verlängerungen und auf beiden Stützwänden (Sven,
 *   22.12.); oben bleibt die Einfahrt frei.
 * - Tiefgarage hinter Nr. 16: Blumenbeet an der Südwand, daneben die Rampe zwischen grauen Stützwänden hinunter zum
 *   Sektionaltor direkt an der Westecke von Nr. 16, dahinter Rasen auf der Garage bis zum Turm von Nr. 20. Beet,
 *   Mauerkronen und Garten neben der Rampe eben, die Stützwände Dreiecke (tiefgarageGelaende, gartenHoehe), in der Rampe
 *   kein Gelände (tiefgarageLoch); Laufen und Fahren nehmen Rampenboden und Gartenhöhe (mitTiefgarage). Später die
 *   Zufahrt zu „Much Underground“ (Svens Idee), deshalb hier nichts verbauen.
 * - Garten hinter Nr. 20 bis an Mauer und Zäune: grüne Wiese; am Turm von Nr. 20 ein Balkon mit Glasgeländer und
 *   darunter eine Terrasse (Sven, 22.12.).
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
import { Teil } from './much-tankstelle.js?v=4';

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
// Vorgarten von Nr. 16 (Sven, 22.12., Bild 37): Nordwand (Straßenseite) Nordost- → Nordwestecke, Nordostecke des
// niedrigen Baus westlich daneben (dort endet die Wiese, von da der Zaun quer); Beet breit, Pflaster bis pflaster m
// westlich der Hausecke (Luftbild), beides ab der Nordostecke an der Wand entlang gemessen
const NORD16 = [GIEBEL16[1], [-163.67, 125.15]], BAU16_NO = [-162.85, 121.49];
const VORGARTEN16 = { beet: 1.5, pflaster: 5.0 };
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
// Nr. 20, Gartenseite (Sven, 22.12., ins Bild gemalt: Balkon weiß mit Glasgeländer, darunter die Terrasse, daneben nur
// Wiese): Südwand des Turms (LoD2) West → Ost. Balkonboden auf Höhe des Obergeschosses (Südtraufe 28,1 m − 2,65 m wie
// sued20 in much-houses.js), 1,6 m tief über die ganze Turmbreite; Terrasse von 1,3 m westlich vom Turm bis an seine
// Ostkante, 3,5 m tief.
const TURM20_SUED = [[-175.97, 140.12], [-171.86, 141.04]], TURM20_NO = [-170.37, 134.47];   // NO: Nordostecke des Turms
const BALKON20 = { boden: 25.45, tief: 1.6 };
const TERRASSE20 = { west: 1.3, tief: 3.5 };
// Kleinpflaster an der Westseite von 16a: so weit (m) vor die Giebelwand (Sven, 22.12.: erst bis zur weißen Linie, dann
// „vielleicht nur bis zur schwarzen Linie“)
const PFLASTER16A_D = 4.5;
// Außentreppe an der Westseite von 16a (m ab der Nordecke der Giebelwand nach Süden, von der Wand nach Westen):
// Zwischenpodest uP0 … uP1, je Lauf n Stufen à lauf, oberer Lauf an der Wand bis vO1, weiße Brüstung bis vW, unterer
// Lauf außen daneben (breit); das Kleinpflaster davor fängt bei uS an der Rampenmauer an (1–3 cm darunter, keine Fuge)
const TREPPE16A = { uP0: 0.1, uP1: 1.25, lauf: 0.25, n: 12, vO0: 0.05, vO1: 1.25, vW: 1.45, breit: 1.15, uS: 1.0 };
const treppe16a = () => {
  const T = TREPPE16A, uL = T.uP1 + T.n * T.lauf, vU0 = T.vW + 0.05;   // uL: oben an der Treppe, dort fängt der Anbau an
  return { ...T, uL, vU0, vU1: vU0 + T.breit };
};
// Tiefgarage (Sven, 20.12. und 22.12.): an der Südwand von Nr. 16 ein Blumenbeet (1,2 m), daneben die Rampe zwischen zwei
// grauen Stützwänden. Sie fängt gut 9 m vor dem Westende von Nr. 16 an (Svens weiße Linie) und endet direkt an der
// Hauskante (Westende von Nr. 16, dort fängt auch das Beet an) am Sektionaltor. Beet, Mauerkronen und Garten neben der
// Rampe liegen eben auf oben (Sven, 22.12.: „in echt wäre das braune Beet grade und die Rampe müsste tiefer sein in den
// Boden und links und rechts je eine Dreieckfläche mit grader Oberfläche“): der Boden kommt oben genau auf diese Höhe
// und geht zum Tor tief hinunter, die Stützwände sind Dreiecke. Hinter der Torwand liegt der Rasen auf der Garage höher
// (dach, im DGM gut 22,9 m); die Torwand hält ihn als Stützmauer auch neben der Rampe, nach Norden bis an Nr. 16, nach
// Süden bis mauerS. Maße entlang der Südwand von Nr. 16: u ab ihrer Westecke nach Osten, v von der Wand nach Süden (m).
const RAMPE = {
  A: [-166.11, 136.0], e: [0.9758, 0.2187],      // Westecke der Südwand von Nr. 16, Richtung nach Osten
  u0: 0.25, u1: 9.5, uFlach: 1.5,                // Torwand (Rückseite an der Hauskante) … oberes Ende (weiße Linie); bis uFlach eben
  v0: 1.45, v1: 5.75, wand: 0.25,                // Rampe zwischen den Innenseiten der Stützwände, Wanddicke
  boden: 19.7, tor: [1.75, 5.45], torH: 2.45,   // Boden am Tor, Tor (v, fast so breit wie die Rampe) und Torhöhe
  oben: 21.5,                                    // Beet, Garten neben der Rampe, Mauerkronen (+6 cm), oberes Ende des Bodens
  dach: 22.92,                                   // Rasen auf der Garage hinter der Torwand
  mauerS: 11.5,                                  // so weit (v) geht die Torwand als Stützmauer nach Süden
  beetU: [0, 14.04],                             // Blumenbeet an der ganzen Südwand von Nr. 16 (v 0 … 1,2)
};
const rampeUV = (x, z) => {
  const dx = x - RAMPE.A[0], dz = z - RAMPE.A[1], [ex, ez] = RAMPE.e;
  return [dx * ex + dz * ez, -dx * ez + dz * ex];
};
const rampeP = (u, v) => { const [ex, ez] = RAMPE.e; return [RAMPE.A[0] + ex * u - ez * v, RAMPE.A[1] + ez * u + ex * v]; };
/** Rampenboden bei (u, v): am Tor eben, dann gerade hinauf bis genau auf RAMPE.oben am oberen Ende. */
const rampeBoden = (H, u, v) => {
  const t = Math.max(0, Math.min(1, (u - RAMPE.uFlach) / (RAMPE.u1 - RAMPE.uFlach)));
  return RAMPE.boden + (RAMPE.oben - RAMPE.boden) * t;
};
const glatt = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// Bereich (u, v), in dem tiefgarageGelaende das Gelände umbaut und gartenHoehe gilt
const GARTEN_BEREICH = { u0: -8, u1: 17.1, v0: -3.6, v1: 14 };
/**
 * Soll-Höhe um die Rampe als { w, y }: Gewicht w (1 = ganz y, 0 = Gelände bleibt) und Höhe y. Westlich der Mauerflucht
 * (west, sonst u < 0) der Rasen auf der Garage eben auf RAMPE.dach; östlich Beet, Rampe, ein Streifen südlich daneben
 * bis an 16a und der Durchgang eben auf RAMPE.oben. Nach außen läuft beides über 2 bzw. 3 m ins Gelände aus.
 */
function gartenZiel(u, v, west = u < 0) {
  const { u0, u1, v0, v1, beetU, oben, dach } = RAMPE;
  if (west) return { w: 1 - glatt(Math.max(0, -6 - u, -0.6 - v, v - 12) / 2), y: dach };
  const ab = (a0, a1, b0, b1) => Math.hypot(Math.max(0, a0 - u, u - a1), Math.max(0, b0 - v, v - b1));
  const d = Math.min(ab(0, beetU[1], -0.6, v0), ab(u0, u1, v0, v1), ab(u0, 12.5, v1, 8.5));
  return { w: 1 - glatt(d / 3), y: oben };
}
let ORIG = null;      // Geländehöhen im Bereich vor dem Umbau (tiefgarageGelaende): { x0, z0, w, h, werte }
/** Ursprüngliche Geländehöhe (vor tiefgarageGelaende); außerhalb des gemerkten Bereichs H. */
function hOrig(x, z, H) {
  const O = ORIG;
  if (O) {
    const gx = x - O.x0, gz = z - O.z0;
    if (gx >= 0 && gz >= 0 && gx < O.w - 1 && gz < O.h - 1) {
      const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * O.w + ix, a = O.werte;
      return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fz) + (a[i + O.w] * (1 - fx) + a[i + O.w + 1] * fx) * fz;
    }
  }
  return H(x, z);
}
/**
 * Genaue Bodenhöhe um die Rampe (darauf liegen Rasen, Beet und Pflaster, darauf läuft man); außerhalb H. Das
 * gezeichnete Gelände liegt dort etwas tiefer (tiefgarageGelaende). An der Mauerflucht (u = 0) springt die Höhe vom
 * Rasen auf der Garage auf den Garten: west sagt dort, welche Seite gemeint ist.
 */
function gartenHoehe(x, z, H, west) {
  const [u, v] = rampeUV(x, z), B = GARTEN_BEREICH;
  if (u < B.u0 || u > B.u1 || v < B.v0 || v > B.v1) return H(x, z);
  const h0 = hOrig(x, z, H), { w, y } = gartenZiel(u, v, west ?? (u < 0));
  return w > 0 ? y * w + h0 * (1 - w) : h0;
}
/** Geländehöhe fürs Spiel (Laufen, Fahren, Treffer): in der Rampe ihr Boden, daneben die Höhe von gartenHoehe. */
export function mitTiefgarage(H) {
  return (x, z) => {
    const [u, v] = rampeUV(x, z);
    return u > RAMPE.u0 - 0.05 && u < RAMPE.u1 && v > RAMPE.v0 && v < RAMPE.v1 ? rampeBoden(H, u, v) : gartenHoehe(x, z, H);
  };
}
/**
 * Gelände um die Rampe (vor dem Bau der Geländekacheln, einmal je Datensatz) nach gartenZiel umbauen, östlich der
 * Mauerflucht 15 cm unter der Soll-Höhe: Rasen, Beet und Pflaster liegen darüber und decken es, so sticht das grobe
 * 1-m-Gitter nicht durch (Beet und Rampe zeichnet der Shader gar nicht, tiefgarageLoch). Hinter der Torwand neben dem
 * Garten 1,3 m breit auf die niedrige Seite graben, sonst stiege das Gelände vor der Mauer an; der Rasen auf der Garage
 * liegt über dem Graben. In Nr. 16 bleibt es, wie es war, nur am Westgiebel so hoch wie der Rasen daneben (sonst
 * bekäme der Hof zwischen Nr. 16 und Nr. 20 an der Hausecke eine Mulde). Die alten Höhen merkt sich ORIG.
 */
export function tiefgarageGelaende(D) {
  const T = D.meta.terrain, { nx, scale: sc, hmin } = T, WX = -T.x0, WZ = -T.z0, q = D.q, B = GARTEN_BEREICH;      // Gitterpunkt = Ort + WX, WZ
  const ecken = [[B.u0, B.v0], [B.u1, B.v0], [B.u1, B.v1], [B.u0, B.v1]].map(([u, v]) => rampeP(u, v));
  const xs = ecken.map(p => p[0]), zs = ecken.map(p => p[1]);
  const x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs)), z0 = Math.floor(Math.min(...zs)), z1 = Math.ceil(Math.max(...zs));
  const w = x1 - x0 + 1, h = z1 - z0 + 1, werte = new Float32Array(w * h);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) werte[(z - z0) * w + (x - x0)] = hmin + sc * q[(z + WZ) * nx + (x + WX)];
  ORIG = { x0, z0, w, h, werte };
  const Hq = (x, z) => {                                                         // altes Gelände (q ist hier noch unverändert)
    const gx = x + WX, gz = z + WZ, ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * nx + ix;
    return hmin + sc * ((q[i] * (1 - fx) + q[i + 1] * fx) * (1 - fz) + (q[i + nx] * (1 - fx) + q[i + nx + 1] * fx) * fz);
  };
  const gelaende = (u, v, west = u < 0) => {                                     // Soll-Höhe, östlich der Mauer 15 cm tiefer
    const [x, z] = rampeP(u, v), y = gartenHoehe(x, z, Hq, west);
    return west ? y : y - 0.15 * gartenZiel(u, v, false).w;
  };
  const neu = [];
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const [u, v] = rampeUV(x, z);
    if (u < B.u0 || u > B.u1 || v < B.v0 || v > B.v1) continue;
    const alt = werte[(z - z0) * w + (x - x0)];
    let y;
    if (u >= 0 && u < RAMPE.beetU[1] && v < -0.02) y = u < 1.5 ? gelaende(u, v, true) : alt;              // in Nr. 16
    else y = gelaende(u, v);
    if (u > -1.3 && u < 0 && v > 5 && v < RAMPE.mauerS + 0.3) y = Math.min(y, gelaende(0.35, v, false));  // Graben hinter der Mauer
    if (Math.abs(y - alt) > 0.004) neu.push([(z + WZ) * nx + (x + WX), y]);
  }
  for (const [i, y] of neu) q[i] = Math.max(0, Math.min(65535, Math.round((y - hmin) / sc)));
}
/** Steht (x, z) in Rampe, Blumenbeet oder hinter der Torwand? (dort keine Bäume aus den Daten) */
export function inTiefgarage(x, z) {
  const [u, v] = rampeUV(x, z);
  if (u > -1.5 && u < 0.5 && v > -0.3 && v < RAMPE.mauerS + 0.5) return true;
  return u > RAMPE.u0 - 0.5 && u < RAMPE.beetU[1] + 0.5 && v > -0.3 && v < RAMPE.v1 + RAMPE.wand + 0.5;
}
/**
 * Das Gelände in Rampe und Blumenbeet nicht zeichnen (Shader verwirft es), dort liegen Boden, Erde und Wände aus
 * buildSchulstrasse. Für die Geländematerialien von Much, einmal je Material.
 */
export function tiefgarageLoch(mat) {
  if (mat.userData.tiefgarage) return;
  mat.userData.tiefgarage = true;
  const f = (n) => n.toFixed(4), { A, e, u0, u1, v0, v1, beetU } = RAMPE;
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
    if (tgU > ${f(u0 - 0.3)} && tgU < ${f(u1)} && tgV > ${f(v0)} && tgV < ${f(v1)}) discard;
    if (tgU > -0.05 && tgU < ${f(beetU[1])} && tgV > -0.05 && tgV <= ${f(v0)}) discard;
  }`);
  };
  mat.customProgramCacheKey = () => 'tiefgarage16-2';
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

/** Wiese: frisches Grün mit dunklen und hellen Halmen (nahtlos), Kachel 2 × 2 m. Halme so fein wie auf den übrigen Wiesen (much-wiese.js). */
function rasenTextur() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = '#5c953d'; g.fillRect(0, 0, N, N);
  let s = 12345;
  const zufall = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  for (let i = 0; i < 9000; i++) {
    const x = zufall() * N, y = zufall() * N, a = zufall() * Math.PI * 2, l = 5 + zufall() * 12, tief = i < 3200, k = zufall();      // erst dunkle Tiefen, darüber helle Halme
    g.strokeStyle = tief ? `rgba(46,92,32,${(0.3 + k * 0.4).toFixed(2)})` : `rgba(${(96 + k * 50) | 0},${(150 + k * 42) | 0},${(62 + k * 34) | 0},${(0.25 + zufall() * 0.4).toFixed(2)})`;
    g.lineWidth = 1 + zufall() * 1.6;
    const bx = Math.cos(a) * l, by = Math.sin(a) * l;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      if (x + ox < -20 || x + ox > N + 20 || y + oy < -20 || y + oy > N + 20) continue;
      g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + bx, y + oy + by); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Beeterde: dunkelbraun mit dunklen und hellen Krumen (nahtlos), Kachel 1 × 1 m. */
function erdeTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#4a3527'; g.fillRect(0, 0, 128, 128);
  let s = 54321;
  const zufall = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1200; i++) {
    const x = zufall() * 128, y = zufall() * 128, l = zufall(), r = 1 + zufall() * 2;
    g.fillStyle = l < 0.6 ? `rgba(36,25,17,${(0.35 + l * 0.6).toFixed(2)})` : `rgba(122,94,68,${(0.2 + (l - 0.6) * 0.8).toFixed(2)})`;
    for (const ox of [0, -128]) for (const oy of [0, -128]) g.fillRect(x + ox, y + oy, r, r);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Terrassenplatten: anthrazit, 60 × 60 cm mit schmalen Fugen; Kachel 1,2 m (2 × 2 Platten). */
function plattenTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2b2e'; g.fillRect(0, 0, 128, 128);                                     // Fugen
  for (const [x, y, l] of [[0, 0, 62], [64, 0, 56], [0, 64, 54], [64, 64, 66]]) {
    g.fillStyle = `rgb(${l},${l + 1},${l + 4})`;
    g.fillRect(x + 1, y + 1, 62, 62);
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
 * (Sutherland-Hodgman an den vier Zellkanten) als Dreiecke. welt(a, b, ma, mb) → [x, y, z] legt die Ecken aufs Gelände
 * (ma, mb = Mitte der Zelle), Texturkoordinaten [a, b] / kachel.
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
    const ma = (i + 0.5) * T, mb = (j + 0.5) * T;
    for (const [ka, kb, kc] of THREE.ShapeUtils.triangulateShape(poly.map(([a, b]) => new THREE.Vector2(a, b)), [])) {
      const A = poly[ka], B = poly[kb], Cc = poly[kc];
      teil.tri(welt(A[0], A[1], ma, mb), welt(B[0], B[1], ma, mb), welt(Cc[0], Cc[1], ma, mb), [0, 1, 0], null, uv(A), uv(B), uv(Cc));
    }
  }
}

export function buildSchulstrasse(H0) {
  // H: um die Tiefgarage die genaue Bodenhöhe (gartenHoehe, darauf liegen Rasen und Pflaster), sonst das Gelände H0.
  // Bezugshöhen der gemalten Hausfronten (streetLevel in nrw-level.js) nehmen H0 wie dort.
  const H = (x, z) => gartenHoehe(x, z, H0);
  const farbe = new Teil(), stein = new Teil(), zaun = new Teil(), glas = new Teil(), pflaster = new Teil(), hof = new Teil();
  const rasen = new Teil(), platten = new Teil(), erde = new Teil(), obstacles = [];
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
    for (let i = 0; i < 9; i++) hs.push(H0(...auf(0.4 + (L - 0.8) * i / 8, 0.8)));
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
    for (let i = 0; i < 9; i++) hs.push(H0(...auf(0.4 + (L - 0.8) * i / 8, 0.8)));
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
  // Graues Rechteckpflaster zwischen Nr. 16, 16a und den Zäunen: von der Nordwand von 16a um ihre Ostecke herum zwischen
  // Hauswand und Zaun „Im Bonnenfeld“ bis auf die Flucht der Südwand (dahinter das Kleinpflaster; Sven, 22.12.: „da wo
  // ich hinziele bitte auch pflastern“), am Zaun nach Norden bis auf Höhe der Ecke hinter den Mülltonnen, quer zu deren
  // Zaun, an dem nach Norden bis zur Torlinie, durch das Tor, am Straßenzaun entlang in den Vorgarten bis an die Wiese,
  // am Beet entlang zur Nordecke von Nr. 16 und am Giebel von Nr. 16 entlang. Zwischen den Hausecken weiter nach
  // Westen bis zur Tiefgaragenrampe (am Beet entlang), unter der Außentreppe von 16a bis an ihren unteren Lauf und den
  // Anbau, und die Rampe hinunter bis ans Tor (Sven, 22.12.: „den Rest des Platzes bis zum Garagentor“), alles im selben Raster. Unter den Treppen und
  // Pfeilern liegt es mit (verdeckt). Die Ränder ohne Wand oder Zaun bekommen einen hellen Kantenstein.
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
    const [ZB0, ZB1, ZB2] = ZAUN_BONNENFELD, [Z0, Z1] = ZAUN_SUED, west16a = [-w16a[0], -w16a[1]];
    const SO16a = [DACH16A.SO[0], DACH16A.SO[2]], SW16a = [DACH16A.SW[0], DACH16A.SW[2]];
    const SF = schnitt(SO16a, norm(SO16a[0] - SW16a[0], SO16a[1] - SW16a[1]), Z0, Z1);   // Flucht der Südwand von 16a am Zaun
    const M1 = plus(muell1, 0.05, [ux, uz], 0.05, [dx, dz]);                              // Ecke hinter den Mülltonnen, außen
    const F2 = schnitt(M1, [-ux, -uz], ZB0, ZB1);                                        // deren Flucht am Zaun
    const { u0: r0, u1: r1, v0: s0, v1: s1, wand } = RAMPE, beetS = s0 - wand;           // Rampe (u, v), Südkante des Beets
    // Außentreppe an der Westseite von 16a: Punkt u m südlich der Nordecke der Giebelwand, d m westlich davor
    const [WN, WS] = WEST16A, [wtx, wtz] = norm(WS[0] - WN[0], WS[1] - WN[1]);
    const w16 = (u, d) => [WN[0] + wtx * u - wtz * d, WN[1] + wtz * u + wtx * d];
    const { uS, uL, vU1 } = treppe16a();
    // Vorgarten: Punkt a m westlich der Nordostecke von Nr. 16 an der Nordwand entlang, b m davor (zur Straße)
    const [VO, VW] = NORD16, [vwx, vwz] = norm(VW[0] - VO[0], VW[1] - VO[1]), vnx = -vwz, vnz = vwx;
    const vg = (a, b) => [VO[0] + vwx * a + vnx * b, VO[1] + vwz * a + vnz * b];
    const amZaun = (p) => schnitt(p, [vnx, vnz], an(0), an(10));                          // von p gerade bis an den Straßenzaun
    const { beet: VB, pflaster: VP } = VORGARTEN16, VA = 0.1;                               // das Beet fängt 10 cm hinter der Ecke an
    const rand = [
      plus(NW, 0.1, in16a), plus(NO, 0.1, in16a, 0.1, west16a), plus(SO16a, 0.1, west16a), SF, ZB2, ZB1, F2, M1,
      plus(muell0, 0.05, [ux, uz]), an(TOR_HALB + 0.3), amZaun(vg(VP, 0)), vg(VP, VB), vg(VA, VB),   // in den Vorgarten
      plus(N16, 0.1, in16), plus(S16, 0.1, in16),
      rampeP(RAMPE.beetU[1] - 0.04, beetS), rampeP(r1, beetS), rampeP(r1, s1 + wand),    // am Beet entlang, oben an der Rampe
      w16(uS, vU1), w16(uL, vU1), w16(uL, -0.1),                                         // unter der Außentreppe von 16a
    ].map(lokal);
    pflastern(hof, rand, welt, KACHEL, T);
    // Rampenboden: dasselbe Raster, Höhe vom Rampenboden (oben genau so hoch wie der Durchgang davor, also nahtlos)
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
    kante(F2, M1);                                                                       // vor der Ecke der Mülltonnen
    kante(an(TOR_HALB), an(-TOR_HALB));                                                  // im Tor
    // Vorgarten von Nr. 16 (Sven, 22.12., Bild 37: „schwarz ist ein Beet aus Erde, grau muss noch gepflastert werden,
    // grün muss Wiese hin, blau kommt ein Absperrzaun quer zum anderen Zaun“): Erdbeet an der ganzen Nordwand, 1 cm
    // unter dem Pflaster; das Pflaster oben im Hof-Umriss; dahinter Wiese bis an die Ecke des niedrigen Baus;
    // Kantensteine ums Beet und zwischen Pflaster und Wiese; von der Ecke ein grüner Zaun quer bis an den Straßenzaun.
    {
      const aW = Math.hypot(VW[0] - VO[0], VW[1] - VO[1]), zaunP = amZaun(vg(VP, 0)), zaunW = amZaun(BAU16_NO);
      pflastern(erde, [vg(VA, -0.1), vg(aW + 0.05, -0.1), vg(aW + 0.05, VB), vg(VA, VB)].map(lokal), (a, b) => {
        const [x, z] = xz(a, b);
        return [x, H(x, z) + AUF - 0.01, z];
      }, 1.0, T);
      pflastern(rasen, [vg(VP, VB), vg(aW, VB), BAU16_NO, zaunW, zaunP].map(lokal), welt, 2.0, T);
      kante(vg(VA, 0), vg(VA, VB + 0.1));                                                // Stirnseite des Beets zum Hof
      kante(vg(VA - 0.05, VB + 0.05), vg(aW, VB + 0.05));                                // Beetkante an Pflaster und Wiese
      kante(vg(VP, VB + 0.1), zaunP);                                                    // zwischen Pflaster und Wiese
      zaunZiehen([BAU16_NO, zaunW], true);                                               // Absperrzaun quer
    }
  }

  // ---------- Tiefgarage: Blumenbeet, Rampe mit Stützwänden, Torwand mit Sektionaltor, Zaun ----------
  {
    const { u0, u1, v0, v1, wand, tor, torH, beetU, oben, dach, mauerS } = RAMPE;
    const V = (u, v, y) => { const [x, z] = rampeP(u, v); return [x, y, z]; };
    const Hp = (u, v) => H(...rampeP(u, v)), boden = (u, v) => rampeBoden(H, u, v);
    const [ex, ez] = RAMPE.e, sx = -ez, sz = ex;                                      // e nach Osten, s nach Süden
    const BETON = C('#a7a8a4'), KRONE = C('#bebdb8'), KRONE_Y = oben + 0.06;          // Kronen der Stützwände waagerecht
    const us = [u0];
    for (let u = Math.ceil(u0); u < u1; u++) if (u - u0 > 0.3 && u1 - u > 0.3) us.push(u);
    if (!us.includes(RAMPE.uFlach)) us.push(RAMPE.uFlach);
    us.push(u1); us.sort((a, b) => a - b);
    // Den Boden pflastert der Hof-Abschnitt oben (4 cm über dem Rampenboden)
    {   // Entwässerungsrinne quer vor dem Tor, auf dem Pflaster
      const a = u0 + 0.6, b = a + 0.18, y = boden(a, v0) + 0.05;
      farbe.quad(V(a, v0, y), V(b, v0, y), V(b, v1, y), V(a, v1, y), [0, 1, 0], C('#3b3d3f'));
    }
    // Stützwände: Krone waagerecht 6 cm über Beet und Garten, unten bis unter den Rampenboden → Dreiecke (Sven, 22.12.:
    // „links und rechts je eine Dreieckfläche mit grader Oberfläche“)
    const wandZug = (vi, vo) => {
      const nI = Math.sign(vi - vo), k = KRONE_Y;                                     // Innenseite zeigt zur Rampe
      for (let i = 0; i + 1 < us.length; i++) {
        const a = us[i], b = us[i + 1];
        const fa = boden(a, vi) - 0.2, fb = boden(b, vi) - 0.2, oa = Hp(a, vo) - 0.4, ob = Hp(b, vo) - 0.4;
        farbe.quad(V(a, vi, fa), V(b, vi, fb), V(b, vi, k), V(a, vi, k), [sx * nI, 0, sz * nI], BETON);
        farbe.quad(V(a, vo, oa), V(b, vo, ob), V(b, vo, k), V(a, vo, k), [-sx * nI, 0, -sz * nI], BETON);
        farbe.quad(V(a, vi, k), V(b, vi, k), V(b, vo, k), V(a, vo, k), [0, 1, 0], KRONE);
        obstacles.push({ ...linie(rampeP(a, (vi + vo) / 2), rampeP(b, (vi + vo) / 2), Math.min(fa, fb) - 1, k - 0.25, wand + 0.1), top: 1.0 });
      }
      const b = u1, fb = boden(b, vi) - 0.2;                                          // Stirnseite oben
      farbe.quad(V(b, vi, fb), V(b, vo, fb), V(b, vo, k), V(b, vi, k), [ex, 0, ez], BETON);
    };
    wandZug(v0, v0 - wand);                                                           // Beetseite
    wandZug(v1, v1 + wand);                                                           // Gartenseite
    // Blumenbeet an der Südwand von Nr. 16 (Sven: „in echt wäre das braune Beet grade“): dunkle Erde eben, 3 cm unter der
    // Mauerkrone, von der Torwand bis ans Ostende; Kante aus Beton am Ostende und neben dem oberen Rampenende
    {
      const b1 = v0 - wand, y = oben + 0.03, ERDE = C('#4a3527');
      farbe.quad(V(u0, 0, y), V(beetU[1], 0, y), V(beetU[1], b1, y), V(u0, b1, y), [0, 1, 0], ERDE);
      const kante = (ua, ub, va, vb) => {
        const [cx, cz] = rampeP((ua + ub) / 2, (va + vb) / 2), lu = ub - ua, lv = vb - va, yu = oben - 0.3;
        if (lu >= lv) farbe.box(cx, yu, cz, lu, KRONE_Y - yu, Math.max(lv, 0.08), ex, ez, KRONE);
        else farbe.box(cx, yu, cz, lv, KRONE_Y - yu, Math.max(lu, 0.08), sx, sz, KRONE);
      };
      kante(beetU[1] - 0.08, beetU[1], 0, b1);                                        // Ostende
      kante(u1, beetU[1], b1 - 0.08, b1);                                             // Süden, wo die Stützwand schon aufhört
    }
    // Torwand an der Westecke von Nr. 16: Beton (0,25 m), zugleich Stützmauer für den Rasen auf der Garage von der
    // Hausecke bis mauerS im Süden, oben knapp über dem Rasen (dach); darin das graue Sektionaltor (Paneele mit Fugen),
    // etwas zurückgesetzt. Neben Beet und Garten reicht sie bis unter die Erde, neben dem Tor bis unter den Rampenboden.
    let torKrone = 0;
    {
      const D_ = 0.25, uc = u0 - D_ / 2, va = 0, vb = mauerS, top = dach + 0.1, fuss = oben - 0.5;
      const f0 = boden(u0, v0) - 0.2, y0 = boden(u0, tor[0]), y1 = y0 + torH;
      const block = (vA, vB, yA, yB) => {
        const [cx, cz] = rampeP(uc, (vA + vB) / 2);
        farbe.box(cx, yA, cz, vB - vA, yB - yA, D_, sx, sz, BETON);
      };
      block(va, v0 - wand, fuss, top);                                                // neben dem Beet
      block(v0 - wand, tor[0], f0, top);                                              // links und rechts vom Tor
      block(tor[1], v1 + wand, f0, top);
      block(tor[0], tor[1], y1, top);                                                 // Sturz
      block(v1 + wand, vb, fuss, top);                                                // neben dem Garten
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
    // Grauer Zaun, 60 cm (Sven, 22.12.: rote Linie, „da auch noch Stück Zaun“): auf der ganzen Torwand und auf beiden
    // Stützwänden bis kurz vor das obere Rampenende, die Einfahrt bleibt frei. Pfosten etwa je Meter, Unter- und
    // Obergurt, Stäbe alle 12 cm.
    {
      const GRAU = C('#8e9297'), uEnde = 7.5;
      const zaunGrau = (pkt) => {
        for (let k = 0; k + 1 < pkt.length; k++) {
          const a = pkt[k], b = pkt[k + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), [lx, lz] = norm(b[0] - a[0], b[2] - a[2]);
          const n = Math.max(1, Math.round(len / 0.12)), ox = -lz * 0.02, oz = lx * 0.02;
          for (let i = 1; i < n; i++) {
            const m = i / n;
            farbe.box(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m + 0.06, a[2] + (b[2] - a[2]) * m, 0.02, 0.5, 0.02, lx, lz, GRAU);
          }
          for (const h of [0.06, 0.56]) {                                              // Gurte 4 × 4 cm
            const A = [a[0], a[1] + h, a[2]], B = [b[0], b[1] + h, b[2]], o = (P, s, dy) => [P[0] + ox * s, P[1] + dy, P[2] + oz * s];
            farbe.quad(o(A, 1, 0.04), o(B, 1, 0.04), o(B, -1, 0.04), o(A, -1, 0.04), [0, 1, 0], GRAU);
            farbe.quad(o(A, 1, 0), o(B, 1, 0), o(B, 1, 0.04), o(A, 1, 0.04), [-lz, 0, lx], GRAU);
            farbe.quad(o(A, -1, 0), o(B, -1, 0), o(B, -1, 0.04), o(A, -1, 0.04), [lz, 0, -lx], GRAU);
          }
          obstacles.push({ ...linie([a[0], a[2]], [b[0], b[2]], Math.min(a[1], b[1]) - 0.3, Math.max(a[1], b[1]) + 0.6, 0.1), top: 0.2 });
        }
        pkt.forEach((p, k) => {                                                         // Pfosten 5 × 5 cm
          const q = pkt[Math.min(k + 1, pkt.length - 1)], r = pkt[Math.max(k - 1, 0)], [lx, lz] = norm(q[0] - r[0], q[2] - r[2]);
          farbe.box(p[0], p[1] - 0.02, p[2], 0.05, 0.64, 0.05, lx, lz, GRAU);
        });
      };
      const tw = [];                                                                    // Kronenmitte der Torwand, von Norden
      for (let k = 0; k <= 11; k++) tw.push(V(u0 - 0.125, 0.15 + (mauerS - 0.3) * k / 11, torKrone));
      zaunGrau(tw);
      for (const vm of [v0 - wand / 2, v1 + wand / 2]) {                               // Kronenmitten der Stützwände
        const p = [V(u0 + 0.03, vm, KRONE_Y)];
        for (let u = 1; u < uEnde - 0.3; u++) p.push(V(u, vm, KRONE_Y));
        p.push(V(uEnde, vm, KRONE_Y));
        zaunGrau(p);
      }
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
    // je Lauf 12 Stufen, Zwischenpodest an der Nordecke, oben an der Treppe (uL) fängt die Terrasse an; oberer Lauf an
    // der Wand, weiße Brüstung bis vW, unterer Lauf außen daneben (TREPPE16A)
    const Y = TERR16A_Y, { lauf, n: n2, uP0, uP1, uL, vO0, vO1, vW, vU0, vU1 } = treppe16a();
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
    // pflastern“, dann „auch hinter dem Haus“, dann „vielleicht nur bis zur schwarzen Linie … mit dem Boden gleich“):
    // Kleinpflaster auf dem Boden von der Mauer der Tiefgaragenrampe (dort stand Sven) außen an der Treppe vorbei, vor
    // dem Anbau unter der Terrasse durch und hinter dem ganzen Haus bis an die Zäune; außen bis PFLASTER16A_D vor die
    // Giebelwand, daneben bündig die Wiese. Dort und neben der Ostecke ein heller Betonbord, kaum höher als das Pflaster.
    {
      const { uS } = TREPPE16A, D = PFLASTER16A_D, T = 0.5, AUF = 0.04, BORD = C('#c9c8c2');   // Anfang an der Rampenmauer, Außenkante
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
      // Bord 8 cm breit, 1 cm über dem Pflaster, 20 cm im Boden; Mittellinie von a nach b, je [u, d]
      const bord = (a, b) => {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / T));
        const eu = (b[0] - a[0]) / len, ed = (b[1] - a[1]) / len;
        const qx = -ed * tx + eu * nx, qz = -ed * tz + eu * nz;                 // quer zum Bord (Welt)
        const at = (m, s) => [a[0] + (b[0] - a[0]) * m - ed * 0.04 * s, a[1] + (b[1] - a[1]) * m + eu * 0.04 * s];
        for (let i = 0; i < n; i++) {
          const [a0, a1, b0, b1] = [at(i / n, -1), at(i / n, 1), at((i + 1) / n, -1), at((i + 1) / n, 1)];
          const y = (p) => hoch(...p) + AUF + 0.01;
          farbe.quad(P3(...a0, y(a0)), P3(...b0, y(b0)), P3(...b1, y(b1)), P3(...a1, y(a1)), [0, 1, 0], BORD);
          farbe.quad(P3(...a0, y(a0) - 0.2), P3(...b0, y(b0) - 0.2), P3(...b0, y(b0)), P3(...a0, y(a0)), [-qx, 0, -qz], BORD);
          farbe.quad(P3(...a1, y(a1) - 0.2), P3(...b1, y(b1) - 0.2), P3(...b1, y(b1)), P3(...a1, y(a1)), [qx, 0, qz], BORD);
        }
      };
      bord([uS, D - 0.04], [uZaun(D - 0.04) - 0.05, D - 0.04]);                  // außen an Svens schwarzer Linie bis zum Zaun
      bord([so[0] - 0.04, so[1] + 0.04], [ost[0] - 0.04, ost[1] + 0.05]);        // neben der Ostecke bis an den Zaun
    }
    // Lampen: über dem oberen Lauf, neben der oberen Tür, außen an der Brüstung über dem unteren Lauf
    for (const [lu, lv, ly] of [[uP1 + 1.3, 0.05, Y + 0.8], [tuer[1] + 0.35, 0.05, Y + 1.85], [uL - 1.3, vW + 0.05, g + 2.8]]) {
      const [lx, lz] = auf(lu, lv);
      farbe.box(lx, ly, lz, 0.24, 0.24, 0.1, tx, tz, LAMPE);
    }
  }

  // ---------- Garten: grüne Wiese (Sven, 22.12.: „den ganzen Rest vom Garten, der quasi hinter Schulstr. 20 Rückseite
  // ist, mit einer schönen grünen Wiese“, „neben der Terrasse ist alles nur schöne grüne Wiese“) ----------
  // Vom Turm von Nr. 20 über die Garage bis an die Torwand, südlich der Rampe bis ans Kleinpflaster vor 16a, an Zaun und
  // Mauer entlang, um die Westecke von Nr. 20 bis an den niedrigen Zaun und vor seiner Südseite um die Terrasse herum.
  // Raster im Rahmen der Rampe: die Zellen enden an der Mauerflucht (u = 0), westlich liegt die Wiese auf dem Rasen über
  // der Garage, östlich auf dem Garten (gartenHoehe); 4 cm über dem Boden wie das Pflaster, also bündig damit.
  {
    const [SW, SE] = TURM20_SUED, B = Math.hypot(SE[0] - SW[0], SE[1] - SW[1]);
    const [tx, tz] = norm(SE[0] - SW[0], SE[1] - SW[1]), nx = -tz, nz = tx;           // an der Südwand nach Osten, nach Süden
    const vorTurm = (t, d) => [SW[0] + tx * t + nx * d, SW[1] + tz * t + nz * d];
    const { west: TW, tief: TT } = TERRASSE20, D = PFLASTER16A_D, [, Z1, Z2] = ZAUN_SUED;
    const [WN, WS] = WEST16A, [wtx, wtz] = norm(WS[0] - WN[0], WS[1] - WN[1]);
    const w16 = (u, d) => [WN[0] + wtx * u - wtz * d, WN[1] + wtz * u + wtx * d];   // wie im Abschnitt Nr. 16a
    const rand = [
      ZAUN_NIEDRIG[0], ZAUN_NIEDRIG[1], Z2,                                              // niedriger Zaun, Mauer
      schnitt(w16(0, D), [wtx, wtz], Z1, Z2),                                            // am Zaun bis zum Kleinpflaster vor 16a
      w16(TREPPE16A.uS, D), rampeP(0, RAMPE.v1 + RAMPE.wand),                            // daran und an der Rampenmauer entlang
      rampeP(0, -0.56), TURM20_NO,                                                       // an der Torwand, an Nr. 16, zum Turm
      SE, vorTurm(B, TT), vorTurm(-TW, TT), vorTurm(-TW, 0),                              // am Turm und um die Terrasse
      LOGGIEN20[0].vorn[1],                                                              // Südwestecke von Nr. 20
    ].map(([x, z]) => rampeUV(x, z));
    pflastern(rasen, rand, (u, v, mu) => {
      const [x, z] = rampeP(u, v);
      return [x, gartenHoehe(x, z, H0, mu < 0) + 0.04, z];
    }, 2.0, 0.5);
    // Südlich der Mauer springt die Höhe an ihrer Flucht (u = 0) noch ein paar Zentimeter: diese Kante im selben Grün schließen
    const quer = [];
    rand.forEach(([u, v], i) => { const [p, q] = rand[(i + 1) % rand.length]; if ((u > 0) !== (p > 0)) quer.push(v + (q - v) * u / (u - p)); });
    const v0 = RAMPE.mauerS - 0.1, v1 = Math.max(...quer), n = Math.max(1, Math.ceil((v1 - v0) / 0.5));
    const P = (v, west) => { const [x, z] = rampeP(0, v); return [x, gartenHoehe(x, z, H0, west) + 0.04, z]; };
    if (v1 > v0) for (let i = 0; i < n; i++) {
      const a = v0 + (v1 - v0) * i / n, b = v0 + (v1 - v0) * (i + 1) / n;
      for (const s of [1, -1]) rasen.quad(P(a, true), P(b, true), P(b, false), P(a, false), [RAMPE.e[0] * 0.3 * s, 0.95, RAMPE.e[1] * 0.3 * s], null, [0, a / 2], [0, b / 2], [0.05, b / 2], [0.05, a / 2]);
    }
  }

  // ---------- Nr. 20: Balkon mit Glasgeländer am Turm, darunter die Terrasse (Sven, 22.12., ins Bild gemalt) ----------
  {
    const [SW, SE] = TURM20_SUED, B = Math.hypot(SE[0] - SW[0], SE[1] - SW[1]);
    const [tx, tz] = norm(SE[0] - SW[0], SE[1] - SW[1]), nx = -tz, nz = tx;           // an der Südwand nach Osten, nach Süden
    const auf = (t, d) => [SW[0] + tx * t + nx * d, SW[1] + tz * t + nz * d];
    const P3 = (t, d, y) => { const [x, z] = auf(t, d); return [x, y, z]; };
    const WEISS = C('#f6f6f4'), STAHL = C('#b7bbbe'), { boden: F, tief: BT } = BALKON20;
    // Balkon: weiße Platte, 20 cm dick, über die ganze Turmbreite; Glasgeländer mit Handlauf an den drei freien Seiten
    {
      const [cx, cz] = auf(B / 2, BT / 2);
      farbe.box(cx, F - 0.2, cz, B, 0.2, BT, tx, tz, WEISS);
      obstacles.push({ ...linie(auf(0, BT / 2), auf(B, BT / 2), F - 0.2, F, BT), top: 0.3 });
      const R = 0.06, ecken = [[R, 0.05], [R, BT - R], [B - R, BT - R], [B - R, 0.05]].map(([t, d]) => auf(t, d));
      for (let i = 0; i < 3; i++) {
        const a = ecken[i], b = ecken[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [lx, lz] = norm(b[0] - a[0], b[1] - a[1]), nrm = [-lz, 0, lx];
        glas.quad([a[0], F + 0.1, a[1]], [b[0], F + 0.1, b[1]], [b[0], F + 0.98, b[1]], [a[0], F + 0.98, a[1]], nrm);
        farbe.box((a[0] + b[0]) / 2, F + 0.98, (a[1] + b[1]) / 2, L + 0.05, 0.05, 0.06, lx, lz, STAHL);       // Handlauf
        const k = Math.max(1, Math.round(L / 1.25));
        for (let j = 0; j <= k; j++) {
          const x = a[0] + (b[0] - a[0]) * j / k, z = a[1] + (b[1] - a[1]) * j / k;
          farbe.box(x, F, z, 0.04, 1.0, 0.04, lx, lz, STAHL);                                                 // Pfosten
        }
        obstacles.push(linie(a, b, F, F + 1.05, 0.12));
      }
    }
    // Terrasse: anthrazitfarbene Platten, eben, von TERRASSE20.west westlich vom Turm bis an seine Ostkante; ringsum Wiese
    {
      const { west: TW, tief: TT } = TERRASSE20, t0 = -TW, t1 = B;
      let y = -Infinity;
      for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) y = Math.max(y, H(...auf(t0 + (t1 - t0) * i / 6, TT * j / 4)));
      y += 0.05;
      const uv = (t, d) => [t / 1.2, d / 1.2], yu = y - 0.3, KANTE = C('#2e3033');
      platten.quad(P3(t0, 0, y), P3(t1, 0, y), P3(t1, TT, y), P3(t0, TT, y), [0, 1, 0], null, uv(t0, 0), uv(t1, 0), uv(t1, TT), uv(t0, TT));
      farbe.quad(P3(t0, TT, yu), P3(t1, TT, yu), P3(t1, TT, y), P3(t0, TT, y), [nx, 0, nz], KANTE);           // Kanten
      farbe.quad(P3(t0, 0, yu), P3(t0, TT, yu), P3(t0, TT, y), P3(t0, 0, y), [-tx, 0, -tz], KANTE);
      farbe.quad(P3(t1, TT, yu), P3(t1, 0, yu), P3(t1, 0, y), P3(t1, TT, y), [tx, 0, tz], KANTE);
      obstacles.push(linie(auf(t0, TT / 2), auf(t1, TT / 2), yu, y, TT));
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
  const texS = steinTextur(), texZ = zaunTextur(), texP = pflasterTextur(), texH = hofTextur(), texR = rasenTextur(), texT = plattenTextur();
  const texE = erdeTextur();
  const mats = [
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    new THREE.MeshLambertMaterial({ map: texS }),
    new THREE.MeshLambertMaterial({ map: texZ, transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ color: '#cfe0e6', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
    // Pflaster und Wiese liegen 4 cm über dem Boden; polygonOffset, damit sie auch auf schrägen Geländedreiecken vorn bleiben
    new THREE.MeshLambertMaterial({ map: texP, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    new THREE.MeshLambertMaterial({ map: texH, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    new THREE.MeshLambertMaterial({ map: texR, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    new THREE.MeshLambertMaterial({ map: texT }),
    new THREE.MeshLambertMaterial({ map: texE, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  ];
  [farbe.mesh(mats[0]), stein.mesh(mats[1]), zaun.mesh(mats[2]), glas.mesh(mats[3]), pflaster.mesh(mats[4]), hof.mesh(mats[5]),
    rasen.mesh(mats[6]), platten.mesh(mats[7]), erde.mesh(mats[8])].forEach((m, i) => {
    if (!m) return;
    if (i < 2) m.castShadow = true;
    if (i >= 4) m.receiveShadow = true;
    group.add(m);
  });
  // Dreiecke von Pflaster, Hof und Rasen (Ecken hintereinander): darunter muss das gezeichnete Gelände bleiben (belagRaster, nrw-boden.js)
  const belag = [];
  for (const m of group.children) {
    if (![mats[4], mats[5], mats[6]].includes(m.material)) continue;
    const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i++) { const k = ix ? ix.getX(i) : i; belag.push(p.getX(k), p.getY(k), p.getZ(k)); }
  }
  group.userData.dispose = () => {
    for (const m of group.children) m.geometry.dispose();
    for (const m of mats) m.dispose();
    texS.dispose(); texZ.dispose(); texP.dispose(); texH.dispose(); texR.dispose(); texT.dispose(); texE.dispose();
  };
  return { group, obstacles, belag };
}
