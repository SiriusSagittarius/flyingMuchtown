#!/usr/bin/env python3
"""
Straßen und Bürgersteige in Much quer eben machen → gelaende.bin

    python tools/strassenbett.py

Das amtliche Gelände hat einen Punkt je Meter. Neben einer Böschung oder einem Graben liegt der letzte Punkt unter dem Asphalt oft schon am
Hang, und im Spiel kippte der Rand der Fahrbahn oder der ganze Bürgersteig nach oben oder unten weg. Hier bekommt jede Fahrstraße ab 2,9 m
Breite ein ebenes Bett:
  - Höhe und Querneigung (höchstens 7 %) kommen aus dem mittleren Streifen der Fahrbahn, 3 m breit, längs ein wenig geglättet.
  - Auf der Fahrbahn und in Parkbuchten darf der Boden davon 5 bis 10 cm abweichen, auf dem Bürgersteig 7 bis 20 cm.
  - Daneben steigt oder fällt die Böschung zuerst höchstens so steil wie eine Treppe (1 : 1), nach 3 m gilt wieder das alte Gelände.
Zwischen zwei Straßen gehen die Höhen ineinander über. Ein Bach, der ohne Brücke in eine Fahrbahn läuft, endet davor in einem Rohr
(wasser.json). Nichts ändert sich in Häusern, unter Brücken, an Bächen und Teichen, an Stützmauern
(die baut das Spiel), am Schulhof und überall, wo auch boden_an_haeusern.py nichts anfasst.
Reihenfolge: strassen_richten.py, buergersteige_finden.py, dann dieses hier, danach boden_an_haeusern.py und alles Weitere wie dort beschrieben.
"""
import json, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import shapely
from scipy import ndimage
from shapely.geometry import LineString, Polygon, box
from much_holen import MUCH, ablegen
from much_bauen import gelaende_roh, gelaende_schreiben, lies
from boden_an_haeusern import HAND, Raster, flaechen, laden, streifen
from buergersteige_finden import bahn, halb, lauf, mauern, strassen
from fassaden_finden import OFFEN, bei_sven

SCHULHOF = box(-222, 162, -168, 214)          # Treppen mit festen Höhen (src/much-schulhof.js)
KIPPEN = 0.07                                 # größte Querneigung einer Fahrbahn
NEBEN = 3.0                                   # so weit neben Fahrbahn und Bürgersteig wird die Böschung angepasst


def baeche_kuerzen(W, bahnen):
    """Bachstücke enden 0,9 m vor Fahrbahn und Bürgersteig und gehen dahinter weiter; an Brücken laufen sie durch. Zurück: Kreise um die Punkte dazwischen"""
    frei = shapely.union_all([ring(b['r']).buffer(4) for b in W['bruecken']]); baum = shapely.STRtree(bahnen); aus, weg = [], []
    for b in W['baeche']:
        p = np.array(b['p']).reshape(-1, 4); P = shapely.points(p[:, :2]); nah, drin = np.zeros(len(p), bool), np.zeros(len(p), bool); i, _ = baum.query(P, predicate='dwithin', distance=0.9); nah[i] = True; i, _ = baum.query(P, predicate='dwithin', distance=0.1); drin[i] = True
        nah &= ~shapely.contains(frei, P); L, n = ndimage.label(nah); gut = [k for k in range(1, n + 1) if (drin & (L == k)).any()]; zu = np.isin(L, gut); weg += [shapely.Point(x, z).buffer(w + 1.8) for x, z, _, w in p[zu]]
        if not gut: aus.append(b); continue
        L, n = ndimage.label(~zu)
        for k in range(1, n + 1):
            j = np.flatnonzero(L == k)
            if len(j) > 2: aus.append(b | dict(a=b['a'] if j[0] == 0 else 1, e=b['e'] if j[-1] == len(p) - 1 else 1, p=[round(float(v), 2) for v in p[j].ravel()]))
    W['baeche'] = aus; return weg


ring = lambda r: Polygon(np.array(r).reshape(-1, 2)).buffer(0)


def feste(R, W, bahnen):
    """Punkte, die bleiben, wie sie sind, und dazu die, zu denen der Übergang sanft sein soll"""
    B = lies(MUCH + 'buildings.json')['b']; L = laden(); mit = [b for b in B if b.get('addr') in L or 'id:' + b['id'] in L]
    hand = R.in_(shapely.union_all([box(*k) for k in HAND] + [SCHULHOF] + [q.buffer(6) for b in B if bei_sven(b) for q in flaechen(b)] + streifen(mit)))
    bach = []
    for b in W['baeche']: p = np.array(b['p']).reshape(-1, 4); bach += [LineString(p[i:i + 2, :2]).buffer(max(p[i:i + 2, 3]) + 0.7) for i in range(len(p) - 1)]
    bach = R.in_(shapely.union_all(bach)) & ~R.in_(shapely.union_all(bahnen).buffer(0.45)); nass = [ring(b['r']).buffer(4) for b in W['bruecken']] + [ring(t['r']).buffer(0.5) for t in W['teiche']]
    haus = R.in_(shapely.union_all([q for b in B if b['fn'] not in OFFEN and not b['fn'].startswith('53001') for q in flaechen(b)]))          # 53001: Brückenplatten auf Dämmen, die zeichnet das Spiel nicht
    return hand | haus | bach | R.in_(shapely.union_all(nass + [m.buffer(2.5) for m in mauern()])), hand


def profil(R, r):
    """Höhe und Querneigung der Fahrbahn alle Meter: Ausgleichsgerade durch die mittleren 3 m, längs geglättet"""
    s, q, t = lauf(r['l'], 1.0); n = np.stack([-t[:, 1], t[:, 0]], 1); b = halb(r, s); u = np.linspace(-1, 1, 13) * np.minimum(b, 1.5)[:, None]; h = R.hoehe(q[:, :1] + n[:, :1] * u, q[:, 1:] + n[:, 1:] * u); y = h.mean(1); k = (h * u).sum(1) / (u * u).sum(1)
    def glatt(v, sigma): m = min(9, len(v) - 1); return ndimage.gaussian_filter1d(np.pad(v, m, 'reflect', reflect_type='odd'), sigma)[m:len(v) + m]          # an den Enden läuft die Steigung weiter
    return s, t, b, glatt(y, 1.5), np.clip(ndimage.gaussian_filter1d(k, 2.5, mode='nearest'), -KIPPEN, KIPPEN)


def betten(R, ST):
    """Für jeden Rasterpunkt bis 6 m neben einer Fahrbahn: Tiefe in der Fahrbahn (negativ = daneben), Abstand zur Mitte und Höhe der Fahrbahnebene.
    Zählen mehrere Straßen, wird gemittelt: Die nächste wiegt am meisten. uneins = so verschieden hoch liegen sie dort"""
    tief = np.full(R.H.shape, -9.0); mitte, soll, uneins, gewicht = (np.zeros(R.H.shape) for _ in range(4)); weit = 6.0
    for r in ST:
        s, t, b, y, k = profil(R, r); l = r['l']; x0, z0, x1, z1 = l.buffer(b.max() + weit).bounds; i0, i1, j0, j1 = max(0, math.floor(x0 - R.x0)), min(R.nx, math.ceil(x1 - R.x0) + 1), max(0, math.floor(z0 - R.z0)), min(R.nz, math.ceil(z1 - R.z0) + 1)
        if i1 <= i0 or j1 <= j0: continue
        f = slice(j0, j1), slice(i0, i1); P = shapely.points(R.X[f].ravel(), R.Z[f].ravel()); shapely.prepare(l); nah = np.flatnonzero(shapely.dwithin(l, P, b.max() + weit)); P = P[nah]
        if not len(P): continue
        a = shapely.line_locate_point(l, P); d = shapely.distance(l, P); v = shapely.get_coordinates(P) - shapely.get_coordinates(shapely.line_interpolate_point(l, a)); tx, tz = np.interp(a, s, t[:, 0]), np.interp(a, s, t[:, 1])
        quer, laengs = v[:, 1] * tx - v[:, 0] * tz, v[:, 0] * tx + v[:, 1] * tz; e = np.interp(a, s, b) - d; h = np.interp(a, s, y) + np.interp(a, s, k) * quer + np.interp(a, s, np.gradient(y, s)) * laengs
        w = ((np.maximum(0, e) + 0.2) / (np.maximum(0, -e) + 0.2)) ** 2 * np.where(np.abs(laengs) > 0.3, 0.2, 1); o = np.unravel_index(nah, R.X[f].shape); j, i = o[0] + j0, o[1] + i0          # hinter dem Ende einer Straße zählt sie weniger
        tief[j, i] = np.maximum(tief[j, i], e); mitte[j, i] += w * np.abs(quer); soll[j, i] += w * h; uneins[j, i] += w * h * h; gewicht[j, i] += w
    da = gewicht > 0; mitte[da] /= gewicht[da]; soll[da] /= gewicht[da]; uneins[da] = np.sqrt(np.maximum(0, uneins[da] / gewicht[da] - soll[da] ** 2)); return tief, mitte, soll, uneins


def main():
    t0 = time.time(); R = Raster(); H = R.H.copy(); ST = [r for r in strassen() if r['w'] >= 2.9 and r['l'].length > 1]; GE = [(t.get('b', 0), ring(t['r'])) for t in lies(MUCH + 'buergersteige.json')['geh'] if t.get('b', 0) != 3]
    bahnen = [bahn(r) for r in ST] + [g for _, g in GE]; W = lies(MUCH + 'wasser.json'); rohre = baeche_kuerzen(W, bahnen)
    if rohre:                                                          # dort hatte much_bach.py das Bachbett durch die Straße gegraben: wieder zu
        ablegen(MUCH + 'wasser.json', json.dumps(W, ensure_ascii=False, separators=(',', ':')).encode()); print('wasser.json:', len(rohre), 'Bachpunkte unter Fahrbahnen weg'); m = R.in_(shapely.union_all(rohre)); R.H[m] = np.maximum(R.H, gelaende_roh())[m]
    fest, hand = feste(R, W, bahnen); tief, mitte, soll, uneins = betten(R, ST); print(f'Fahrbahnen {time.time() - t0:.0f} s', flush=True)
    G = {b: shapely.STRtree([g for a, g in GE if (a > 0) == b]) for b in (False, True)}          # Bürgersteige, dann Buchten und Ecken aus Asphalt
    j, i = np.nonzero((tief > -5.9) & ~fest); P = shapely.points(i + R.x0, j + R.z0); neben = np.maximum(0, -tief[j, i]); frei = neben.copy(); glatt = tief[j, i] >= 0
    for b, baum in G.items():
        (p, _), d = baum.query_nearest(P, max_distance=NEBEN + 0.5, return_distance=True, all_matches=False); frei[p] = np.minimum(frei[p], d)
        if b: glatt[p[d == 0]] = True
    luft = np.where(glatt, 0.05 + 0.02 * mitte[j, i], 0.07 + 0.06 * np.minimum(neben, 2.5)); x = np.maximum(0, frei - 0.4); luft += x + 1.5 * np.maximum(0, x - 1) + 1.5 * uneins[j, i] * np.minimum(1, neben)
    ab = R.H[j, i] - soll[j, i]; weg = np.where(frei <= NEBEN, np.clip(ab, -luft, luft) - ab, 0); sanft = ndimage.distance_transform_edt(~hand)[j, i] * 0.3; weg = np.clip(weg, -sanft, sanft)
    m = np.abs(weg) > 0.015; R.H[j[m], i[m]] += weg[m]; c = np.abs(R.H - H)
    print('geändert:', *(f'{int((c > g).sum())} Punkte um mehr als {g} m,' for g in (0.015, 0.1, 0.2, 0.4, 0.8)), f'tiefer {int((R.H < H).sum())}, höher {int((R.H > H).sum())}, größte Änderung {c.max():.2f} m; {time.time() - t0:.0f} s')
    gelaende_schreiben(R.H)


if __name__ == '__main__': main()
