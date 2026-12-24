/**
 * Öffentliche Treppen in Much. Welche es gibt, steht in OpenStreetMap (highway=steps), Lage, Breite und Stufen sind auf dem Luftbild
 * (10 cm) und am Geländemodell ausgemessen; ohne dieses Modul ist dort nur ein Hang. Die Treppen am Schulhof stehen in much-schulhof.js,
 * die am Kirchplatz in nrw-level.js.
 *
 * Koordinaten: x = Osten, z = Süden, y = Höhe über Spiel-Null.
 *   treppenGelaende(D, H)   legt die Höhen fest (oben und unten auf dem Gelände, alle Stufen gleich hoch) und drückt das Gelände unter die
 *                           Oberkante der Mauern links und rechts (einmal, vor der Höhenfunktion; H liest D.q)
 *   treppenLoecher          unter den Stufen wird kein Gelände gezeichnet (bodenLoecher in nrw-boden.js)
 *   treppenHoehe(x, z)      Laufhöhe auf einer Treppe, sonst null
 *   aufTreppe(x, z, rand)   liegt die Stelle auf einer Treppe oder höchstens rand Meter daneben? (kein Gras, keine Bäume)
 *   buildTreppen(Hb, H)     → { group, obstacles }
 */
import * as THREE from 'three';
import { Kleinteile, farbe } from './much-kleinteile.js?v=1';

/**
 * laeufe: von oben nach unten [x, z oben, x, z unten, Stufen], jeweils die Mitte an der ersten und an der letzten Setzstufe; dazwischen
 * liegen Absätze. b = Breite; f = Belag; platte = so tief ist die Platte [oben, unten] vor und hinter der Treppe (kurz, wo gleich eine Straße
 * liegt); teer = dort liegt Asphalt davor, 8 cm über dem Gelände [oben, unten]; lauf = Handläufe, wange = Mauern an den Seiten (Höhe über
 * den Stufen, sonst 8 cm): [links, rechts], von oben gesehen
 */
export const TREPPEN = [
  // Jägerweg neben der Hauptstraße 44
  { laeufe: [[106.1, -61.9, 106.12, -55.4, 16]], b: 1.4, f: 'beton', lauf: [1, 0] },
  // Hofsberg, zwei Läufe
  { laeufe: [[148.05, 127.9, 146.35, 123.7, 14], [146.5, 121.0, 146.75, 113.4, 17]], b: 1.6, f: 'beton', platte: [0.85, 0.4], lauf: [1, 0] },
  // Gassen am Kirchplatz
  { laeufe: [[395.0, 16.5, 394.02, 23.2, 20]], b: 1.7, f: 'dunkel', lauf: [0, 1], wange: [0.08, 0.14] },
  { laeufe: [[356.05, -0.85, 354.7, 2.65, 13]], b: 1.4, f: 'beton', lauf: [0, 1], wange: [0.08, 0.14] },
  // Fußweg unter den Bäumen südlich der Kirche
  { laeufe: [[386.0, 88.0, 387.62, 84.13, 15]], b: 1.5, f: 'pflaster', platte: [0.4, 0.15], teer: [0, 1] },
  // schmaler Gang neben dem großen Haus, mit Absätzen
  { laeufe: [[161.8, -10.4, 161.7, -4.9, 16], [161.7, -2.9, 161.62, -1.8, 4], [161.5, 4.0, 161.4, 6.6, 8]], b: 1.35, f: 'beton', lauf: [1, 0] },
  // langer Gartenweg aus Blockstufen
  { laeufe: [[-252.2, -415.0, -245.86, -403.92, 26]], b: 1.0, f: 'beton' },
  { laeufe: [[-14.05, 14.1, -12.5, 14.1, 5]], b: 1.25, f: 'beton', platte: [0.4, 0.1], teer: [0, 1] },
  // von der Straße hinunter auf den Platz: zwei Treppen, dazwischen ein Beet
  { laeufe: [[-26.36, -157.69, -24.66, -160.4, 10]], b: 2.3, f: 'pflaster' },
  { laeufe: [[-29.66, -159.77, -27.96, -162.48, 10]], b: 1.1, f: 'pflaster' },
  { laeufe: [[3.0, -206.8, 4.1, -208.6, 5]], b: 1.7, f: 'pflaster' },
  // vom Kreisel an der Tankstelle hinunter zum Wahnbach
  { laeufe: [[671.68, -47.62, 668.34, -53.78, 19]], b: 1.5, f: 'pflaster' },
  { laeufe: [[791.05, 190.0, 791.95, 193.7, 11]], b: 2.9, f: 'grau' },
  { laeufe: [[1066.0, -431.85, 1067.1, -432.55, 4]], b: 1.2, f: 'hell' },
  { laeufe: [[1421.0, 442.7, 1419.3, 442.7, 7]], b: 1.7, f: 'pflaster' },
  // Fußweg Eltersbach: kurze Stufengruppen, dazwischen schräger Asphalt
  { laeufe: [[-448.68, 276.12, -445.63, 277.36, 6]], b: 2.0, f: 'hell', teer: [1, 0], wange: [0.03, 0.03] },
  { laeufe: [[-433.47, 282.3, -432.45, 282.71, 3]], b: 2.0, f: 'hell', wange: [0.03, 0.03] },
  { laeufe: [[-428.93, 284.14, -427.91, 284.55, 3]], b: 2.0, f: 'hell', wange: [0.03, 0.03] },
  { laeufe: [[-423.93, 286.17, -422.91, 286.58, 3]], b: 2.0, f: 'hell', wange: [0.03, 0.03] },
  { laeufe: [[-419.41, 287.89, -418.4, 288.3, 3]], b: 2.0, f: 'hell', wange: [0.03, 0.03] },
];
const BELAG = { beton: ['#c2beb5', '#98948b'], hell: ['#d5d1c8', '#aca79d'], pflaster: ['#aaa49c', '#827c74'], grau: ['#a9aaab', '#828384'], dunkel: ['#8b8882', '#67645f'] };   // Auftritt, Stirn
const LIPPE = 0.015, WANGE = 0.14;                                           // so hoch liegt die Platte über dem Boden; Dicke der Mauern

/**
 * Felder einer Treppe von oben nach unten: r = Ecken oben links, oben rechts, unten rechts, unten links; kanten je Seite [nx, nz, d] mit
 * n·p − d = Abstand nach innen; k = Stufen davor. Lauf: n Stufen, a = Auftritt; Platz: vor, nach = Auftritt des Laufs darüber und darunter
 */
const feld = (r, mehr) => {
  const mx = r.reduce((s, p) => s + p[0], 0) / 4, mz = r.reduce((s, p) => s + p[1], 0) / 4;
  const kanten = r.map((a, i) => {
    const b = r[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l], um = Math.sign((mx - a[0]) * n[0] + (mz - a[1]) * n[1]);
    return [n[0] * um, n[1] * um, (a[0] * n[0] + a[1] * n[1]) * um];
  });
  return { r, kanten, ...mehr };
};
for (const T of TREPPEN) {
  const L = T.laeufe.map(([ax, az, ex, ez, n]) => {
    const l = Math.hypot(ex - ax, ez - az), t = [(ex - ax) / l, (ez - az) / l], q = [-t[1], t[0]];     // q zeigt nach rechts, wenn man hinuntergeht
    return { l, n, a: l / (n - 1), t, P: (s, w) => [ax + t[0] * s + q[0] * w, az + t[1] * s + q[1] * w] };
  }), w = T.b / 2, F = [], [po, pu] = T.platte ||= [0.4, 0.4];
  let k = 0;
  F.push(feld([L[0].P(-po, -w), L[0].P(-po, w), L[0].P(0, w), L[0].P(0, -w)], { k, ende: 1, nach: L[0].a }));
  L.forEach((q, i) => {
    F.push(feld([q.P(0, -w), q.P(0, w), q.P(q.l, w), q.P(q.l, -w)], { k, n: q.n, a: q.a, l: q.l }));
    k += q.n;
    const u = L[i + 1];
    F.push(feld([q.P(q.l, -w), q.P(q.l, w), ...(u ? [u.P(0, w), u.P(0, -w)] : [q.P(q.l + pu, w), q.P(q.l + pu, -w)])], { k, vor: q.a, nach: u?.a, ende: u ? 0 : -1 }));
  });
  Object.assign(T, { L, F, stufen: k, wange: T.wange || [0.08, 0.08] });
}

// Das Loch reicht oben und unten bis unter die halbe Platte, an den Seiten bis in die Mauern
export const treppenLoecher = TREPPEN.flatMap((T) => T.F.filter((f) => !f.ende).map((f) => {
  const i = T.F.indexOf(f), rand = (g) => (g.ende ? -T.platte[g.ende > 0 ? 0 : 1] / 2 : -0.01);
  return { r: f.r, luft: [rand(T.F[i - 1]), -WANGE / 2, rand(T.F[i + 1]), -WANGE / 2] };
}));

/** Laufhöhe im Feld f an der Stelle mit Abstand o zur oberen und u zur unteren Kante: gerade durch die Mitte der Stufen */
const glatt = (T, f, o, u) => {
  const y = T.y - f.k * T.h;
  if (f.n) return y - T.h * (o / f.a + 0.5);
  return y + (f.vor ? T.h * Math.max(0, 0.5 - o / f.vor) : 0) - (f.nach ? T.h * Math.max(0, 0.5 - u / f.nach) : 0);
};
const RASTER = new Map(), ZELLE = 16, zelle = (x, z) => Math.floor(x / ZELLE) * 4096 + Math.floor(z / ZELLE);
for (const T of TREPPEN) for (const f of T.F) {
  const xs = f.r.map((p) => p[0]), zs = f.r.map((p) => p[1]), W = 3;
  for (let i = Math.floor((Math.min(...xs) - W) / ZELLE); i <= Math.floor((Math.max(...xs) + W) / ZELLE); i++)
    for (let j = Math.floor((Math.min(...zs) - W) / ZELLE); j <= Math.floor((Math.max(...zs) + W) / ZELLE); j++) {
      const s = i * 4096 + j;
      if (!RASTER.has(s)) RASTER.set(s, []);
      RASTER.get(s).push([T, f]);
    }
}
const abstand = ([nx, nz, d], x, z) => nx * x + nz * z - d;

export function treppenHoehe(x, z) {
  const hier = RASTER.get(zelle(x, z));
  if (!hier) return null;
  for (const [T, f] of hier) {
    const [o, r, u, l] = f.kanten.map((k) => abstand(k, x, z));
    if (T.y !== undefined && o > -0.01 && u > -0.01 && r > -WANGE && l > -WANGE) return glatt(T, f, Math.max(0, o), Math.max(0, u));
  }
  return null;
}
export const aufTreppe = (x, z, rand = 0) => !!RASTER.get(zelle(x, z))?.some(([, f]) => f.kanten.every((k) => abstand(k, x, z) > -rand));

export function treppenGelaende(D, H) {
  const { x0, z0, nx, scale, hmin } = D.meta.terrain, q = D.q, geh = D.ausstattung?.geh, neu = new Map();
  /** Höhe des Weges an der Stelle s des Laufs f, dazu Pflaster oder Asphalt, die kurz dahinter (um = -1 oben, 1 unten) anfangen */
  const weg = (f, s, um, T) => [-0.15, 0, 0.15].reduce((y, m) => y + (H(...f.P(s, m * T.b)) + Math.max(...[0, 0.35].map((d) => geh?.hoehe(...f.P(s + d * um, m * T.b)) || 0))) / 3, T.teer?.[um < 0 ? 0 : 1] ? 0.07 : 0);
  for (const T of TREPPEN) {                                                               // oben so hoch wie der Weg vor der Platte, unten so tief wie der dahinter
    const A = T.L[0], E = T.L[T.L.length - 1], [po, pu] = T.platte;
    T.y = Math.max(weg(A, -0.8 * po, -1, T), weg(A, -po - 0.12, -1, T));
    T.h = (T.y - Math.min(weg(E, E.l + 0.8 * pu, 1, T), weg(E, E.l + pu + 0.12, 1, T))) / T.stufen;
  }
  // An den Mauern und unter den Platten vor und hinter der Treppe darf das Gelände nicht höher sein: Wo es das wäre, sinken die Rasterpunkte
  // rundherum gerade weit genug
  const punkte = [], hoechstens = (x, z, y) => {
    const gx = x - x0, gz = z - z0, ix = Math.floor(gx), iz = Math.floor(gz), u = gx - ix, v = gz - iz, k = iz * nx + ix;
    const w = u + v <= 1 ? [1 - u - v, u, v] : [1 - v, 1 - u, u + v - 1], ks = u + v <= 1 ? [k, k + 1, k + nx] : [k + 1, k + nx, k + nx + 1];      // Dreiecke wie in gelaendeKacheln
    punkte.push([y, ks, w, w.reduce((t, e) => t + e * e, 0)]);
    for (const e of ks) if (!neu.has(e)) neu.set(e, hmin + scale * q[e]);
  };
  for (const T of TREPPEN) {
    [-1, 1].forEach((seite, i) => {
      for (const weit of [WANGE - 0.02, WANGE + 0.06]) {
        const L = linie(T, seite, T.b / 2 + weit);
        for (let j = 0; j + 1 < L.length; j++) {
          const [a, b] = [L[j], L[j + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12));
          for (let m = 0; m <= n; m++) { const [x, z, y] = a.map((v, d) => v + (b[d] - v) * m / n); hoechstens(x, z, y + T.wange[i] - 0.02); }
        }
      }
    });
    const A = T.L[0], E = T.L[T.L.length - 1];
    for (let m = 0; m <= 16; m++) for (const s of [0.45, 0.7, 0.9, 1.05]) {
      const q = (m / 16 - 0.5) * (T.b + 0.1);
      hoechstens(...A.P(-s * T.platte[0], q), T.y + LIPPE - 0.01); hoechstens(...E.P(E.l + s * T.platte[1], q), T.y - T.h * T.stufen + LIPPE - 0.01);
    }
  }
  for (let n = 0, mehr = true; mehr && n < 60; n++) {
    mehr = false;
    for (const [y, ks, w, w2] of punkte) {
      const zuviel = ks.reduce((t, k, i) => t + neu.get(k) * w[i], 0) - y;
      if (zuviel < 0.001) continue;
      mehr = true;
      ks.forEach((k, i) => neu.set(k, neu.get(k) - zuviel * w[i] / w2));
    }
  }
  for (const [k, y] of neu) { const w = Math.floor((y - hmin) / scale + 0.001); if (w < q[k]) q[k] = Math.max(0, w); }
}

const misch = (a, b, s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
/** Linie über die Vorderkanten der Stufen als [x, z, y] auf der Seite q (−1 links, 1 rechts), aus = so weit neben der Mitte */
function linie({ L, y: Y, h, platte }, q, aus) {
  const P = [[...L[0].P(-platte[0], q * aus), Y]];
  let k = 0;
  L.forEach((f, j) => {
    const e = f.P(f.l, q * aus), u = L[j + 1], ziel = u ? u.P(0, q * aus) : f.P(f.l + platte[1], q * aus), platz = Math.hypot(ziel[0] - e[0], ziel[1] - e[1]), m = Math.min(1, f.a / platz);
    P.push([...f.P(0, q * aus), Y - k * h]);
    k += f.n;
    P.push([...e, Y - (k - 1) * h], [...misch(e, ziel, m), Y - (k - 1) * h - h * Math.min(1, platz / f.a)]);
    if (!u && m < 0.95) P.push([...ziel, Y - k * h]);
  });
  return P;
}

/** Eine Treppe: Stufen und Platten in K, Mauern an den Seiten bis in den Boden und Handläufe in M */
function treppeBauen(K, M, T, H, nr) {
  const [AUF, STIRN] = BELAG[T.f].map(farbe), { y: Y, h, F } = T, w = T.b / 2, S = (p, y) => [p[0], y, p[1]], tief = (p, y) => Math.min(y, H(p[0], p[1])) - 0.15;
  const ton = (i) => 0.95 + ((i * 5 + nr * 3) % 7) * 0.014;
  const nach = (kante, um = -1) => [kante[0] * um, 0, kante[1] * um];                    // Kanten zeigen nach innen, Flächen nach außen
  /** Platte zwischen den Kanten a (oben) und e (unten) des Feldes: links, rechts; y = Höhe; vorn: bis so tief reicht ihre Stirn */
  const platte = (f, al, ar, el, er, y, vorn, i) => {
    const c = AUF.clone().multiplyScalar(ton(i)), s = STIRN.clone().multiplyScalar(ton(i + 2));
    K.quad(S(al, y), S(ar, y), S(er, y), S(el, y), [0, 1, 0], c);
    if (vorn !== null) K.quad(S(el, vorn), S(er, vorn), S(er, y), S(el, y), nach(f.kanten[2]), s);
  };
  let i = 0;
  for (const f of F) {
    const [ol, or, ur, ul] = f.r, y = Y - f.k * h;
    if (f.n) {
      for (let j = 1; j < f.n; j++, i++) {
        const s = (j - 1) / (f.n - 1), e = j / (f.n - 1), yj = y - j * h;
        platte(f, misch(ol, ul, s), misch(or, ur, s), misch(ol, ul, e), misch(or, ur, e), yj, yj - h - (j === f.n - 1 ? 0.25 : 0), i);
      }
      continue;
    }
    const oben = y + (f.ende ? LIPPE : 0), l = Math.hypot(ul[0] - ol[0], ul[1] - ol[1]), n = Math.max(1, Math.round(l / 1.1));
    for (let j = 0; j < n; j++, i++) platte(f, misch(ol, ul, j / n), misch(or, ur, j / n), misch(ol, ul, (j + 1) / n), misch(or, ur, (j + 1) / n), oben, j < n - 1 ? null : f.nach ? y - h : y - 0.25, i);
    if (f.ende === 1) K.quad(S(ol, tief(ol, y - 0.1)), S(or, tief(or, y - 0.1)), S(or, oben), S(ol, oben), nach(f.kanten[0]), STIRN);
  }

  const MAUER = farbe('#bdb8ad'), STAHL = farbe('#565b5f');
  [-1, 1].forEach((q, seite) => {
    const hoch = T.wange[seite], I = linie(T, q, w), A = linie(T, q, w + WANGE);
    for (let j = 0; j + 1 < I.length; j++) {
      const [a, b, c, d] = [I[j], I[j + 1], A[j + 1], A[j]], n = [d[0] - a[0], 0, d[1] - a[1]].map((v) => v / WANGE), P = (p, y) => [p[0], y, p[1]];
      M.quad(P(a, a[2] + hoch), P(b, b[2] + hoch), P(c, c[2] + hoch), P(d, d[2] + hoch), [0, 1, 0], MAUER);
      M.quad(P(a, a[2] - h - 0.1), P(b, b[2] - h - 0.1), P(b, b[2] + hoch), P(a, a[2] + hoch), n.map((v) => -v), MAUER);
      M.quad(P(d, tief(d, d[2] - h)), P(c, tief(c, c[2] - h)), P(c, c[2] + hoch), P(d, d[2] + hoch), n, MAUER);
      const t = [b[0] - a[0], 0, b[1] - a[1]], l = Math.hypot(t[0], t[2]), e = t.map((v) => v / l);
      if (!j) M.quad(P(a, tief(a, a[2] - h)), P(d, tief(d, d[2] - h)), P(d, d[2] + hoch), P(a, a[2] + hoch), e.map((v) => -v), MAUER);
      if (j === I.length - 2) M.quad(P(b, tief(b, b[2] - h)), P(c, tief(c, c[2] - h)), P(c, c[2] + hoch), P(b, b[2] + hoch), e, MAUER);
    }
    if (!T.lauf?.[seite]) return;
    const G = linie(T, q, w + WANGE / 2), fuss = hoch - 0.03;
    const rohr = (auf, r) => M.zug(G.map(([x, z, y]) => [x, y + auf, z]), r, STAHL, { n: 8 });
    rohr(0.92, 0.021); rohr(0.5, 0.013);
    const pfosten = ([x, z, y]) => M.stange([x, y + fuss, z], [x, y + 0.92, z], 0.019, STAHL, { n: 6 });
    for (let j = 0; j < G.length; j++) {
      pfosten(G[j]);
      if (!G[j + 1]) break;
      const [a, b] = [G[j], G[j + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6);
      for (let m = 1; m < n; m++) pfosten(a.map((v, d) => v + (b[d] - v) * m / n));
    }
  });
}

export function buildTreppen(Hb, H) {
  const gruppe = new THREE.Group(), stoff = new THREE.MeshLambertMaterial({ vertexColors: true });
  gruppe.name = 'muchTreppen';
  TREPPEN.forEach((T, nr) => {                                                             // je Treppe eigene Netze, gezeichnet wird nur, was im Bild ist
    if (T.y === undefined) return;
    const K = new Kleinteile(H), M = new Kleinteile(H);
    treppeBauen(K, M, T, H, nr);
    for (const [teil, name, wirft] of [[K, 'treppe', false], [M, 'mauer', true]]) {        // auf den schmalen Auftritten würde der Schatten der Stufen zackig
      const m = teil.mesh(stoff);
      m.name = name + nr; m.castShadow = wirft; m.receiveShadow = true;
      gruppe.add(m);
    }
  });
  gruppe.userData.dispose = () => { for (const m of gruppe.children) m.geometry.dispose(); stoff.dispose(); };
  return { group: gruppe, obstacles: [] };
}
