"""Ergänzt assets/nrw/much/buergersteige.json um Pflaster zwischen Straße und Häusern in den Nebenstraßen im Ortskern (Sven, 26.12.2026:
„burgersteige das das einheitlich ausschaut und gut“). Lindenstraße, Krüttengasse und Kompsgasse haben laut OpenStreetMap keinen erhöhten
Bürgersteig: dort liegt das Pflaster in Höhe der Fahrbahn bis an die Hauswände, ohne Bordstein.

Die Datei ist seit v431 an einigen Stellen von Hand geändert. Dieses Werkzeug lässt deshalb alles stehen und tauscht nur die Stücke mit
"e": 1 aus, die es selbst gemacht hat; man kann es beliebig oft laufen lassen. Braucht shapely und scipy.

    python tools/buergersteige_ergaenzen.py [vorschau.jpg]
"""
import json, math, os, sys, time
import numpy as np
import shapely
from scipy import ndimage as ndi
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import split, unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

sys.path.insert(0, os.environ.get('MUCH_TOOLS') or os.path.dirname(os.path.abspath(__file__)))
import buergersteige_finden as B

GEBIET = (262, -238, 470, 112)                   # x0, z0, x1, z1
STRASSEN = {'Dr.-Wirtz-Straße', 'Kirchstraße', 'Lindenstraße', 'Kompsgasse', 'Krüttengasse'}
B.KERN = (1e9, 1e9)                              # Höfe zwischen den Häusern nur bis VOR_LUECKE
# Von Hand nach dem Luftbild und Svens Fotos, dazu wie ein Vorplatz: Streifen vor der Arkade Dr.-Wirtz-Straße 5; am Landfuxx von der Zufahrt der
# Tiefgarage bis zum Eingang; Ecke nördlich der Kreissparkasse; vor den Garagen in der Kirchstraße. Häuser, Straßen und was schon da ist werden abgezogen
EXTRA = [[(361.6, -142.0), (387.0, -114.2), (384.5, -111.9), (359.1, -139.7)],
         [(345.2, -115.8), (345.3, -107.2), (352.4, -106.2), (357.0, -104.6), (357.0, -126.0), (350.6, -126.0), (350.35, -124.5), (351.2, -118.9), (350.6, -118.4), (350.6, -116.5)],
         [(360.0, -109.0), (376.5, -111.0), (376.5, -101.2), (360.0, -100.0)], [(424.2, 20.2), (430.6, 20.6), (427.3, 33.3), (423.9, 32.8)]]
# Hier bleibt frei: Platz neben dem Wok Mei, den zeichnet src/much-hof18.js
FREI = [[(302.0, -38.2), (317.2, -38.0), (316.4, -27.5), (315.1, -27.6), (313.9, -23.2), (316.2, -21.9), (312.5, -15.3), (306.4, -16.6), (304.5, -18.0), (303.4, -20.3), (302.7, -24.0), (302.2, -28.5)]]
# Parkplatz zwischen den beiden Zufahrten vor Nr. 5: Kleinpflaster wie in den Parkbuchten, in Höhe der Fahrbahn
PARKEN = [[(357.0, -128.5), (361.0, -139.0), (385.0, -112.5), (384.0, -110.4), (359.5, -107.6)]]
# Bäume, die stehen bleiben: Mitte der Baumscheibe, Erde und Einfassung zeichnet src/much-wirtz.js
BAEUME, SCHEIBE = [(361, -135), (371, -119), (379, -120)], 1.6


def flaechen(ST, HF, alt):
    """Neue Pflasterflächen: zwischen Fahrbahn und Hausfront, ohne Gärten und ohne alles, was schon in der Datei steht"""
    k = box(*GEBIET); C = unary_union([B.bahn(r) for r in ST if r['w'] >= 2.9]); roh = B.gelaende_roh(); neigung = np.hypot(*np.gradient(ndi.gaussian_filter(roh, 0.8)))
    rund = B.ecken(ST, C, Polygon(), HF, neigung); erde = unary_union([Point(p).buffer(SCHEIBE, quad_segs=4) for p in BAEUME]); wand = unary_union([m.buffer(1.45) for m in B.mauern()]).difference(B.KIRCHMAUER)
    zug = B.zuege([r for r in ST if r['name'] in STRASSEN and not r['kreis']]); T = B.vorplaetze(zug, HF, Polygon())
    gruen = B.gaerten(unary_union(T).intersection(k)); zu = unary_union([rund, wand, HF.buffer(-0.35), alt.buffer(0.02), B.treppen(), erde] + B.OHNE_VORPLATZ + [Polygon(f) for f in FREI]); V = []
    for g in T:                                                                                         # Vorgarten: kein Pflaster; sonst bleiben nur Beete und Rasen ab 10 m² frei
        frei = g.difference(zu).difference(HF)
        if frei.area > 0.5 and frei.intersection(gruen).area < 0.4 * frei.area: V.append(g)
    V = unary_union([unary_union(V).difference(gruen)] + [Polygon(e) for e in EXTRA]).difference(zu).intersection(k)
    V = V.buffer(-0.2, join_style=2).buffer(0.2, join_style=2).difference(zu).buffer(0)
    V = unary_union([p for p in getattr(V, 'geoms', [V]) if p.area > 1.5]); P = unary_union([Polygon(e) for e in PARKEN]).difference(zu).difference(V.buffer(-0.02)).difference(HF)
    return V, P, rund, gruen


def stuecke(V, alt, rund, HF, geh, art=3):
    """In Kacheln von 32 m schneiden, Kanten kennzeichnen (0 = stößt an, 2 = freie Kante) und die Bürgersteigkanten daneben suchen"""
    R = 32; aus = []; ganz = list(getattr(V, 'geoms', [V])); wo = STRtree(ganz); x0, z0, x1, z1 = GEBIET; an = prep(unary_union([HF.buffer(0.05), alt.buffer(0.08), rund.buffer(0.08)]))
    linien = [r for r in B.strassen() if r['hw'] not in ('service', 'track')]; LT = STRtree([r['l'] for r in linien]); rand = geh.boundary.difference(rund.boundary.buffer(0.12)).simplify(0.1)
    for ix in range(math.floor(x0 / R), math.ceil(x1 / R)):
        for iz in range(math.floor(z0 / R), math.ceil(z1 / R)):
            k = box(ix * R, iz * R, (ix + 1) * R, (iz + 1) * R); t = unary_union([ganz[i].intersection(k) for i in wo.query(k)]); teile = [p for p in getattr(t, 'geoms', [t]) if p.geom_type == 'Polygon' and p.area > 0.6]
            while teile:
                p = teile.pop()
                if p.interiors:
                    c = Polygon(p.interiors[0]).centroid; teile += [u for u in split(p, LineString([(c.x + 1e-4, -9999), (c.x, 9999)])).geoms if u.area > 0.3]; continue
                p = p.simplify(0.05)
                if p.is_empty or p.geom_type != 'Polygon' or p.area < 0.6: continue
                r = [(round(a, 2), round(b, 2)) for a, b in p.exterior.coords[:-1]]; fl = ''
                if len(r) < 3: continue
                for i in range(len(r)):
                    a, b = r[i], r[(i + 1) % len(r)]; gitter = any(abs(a[c] - b[c]) < 0.02 and abs(a[c] / R - round(a[c] / R)) * R < 0.03 for c in (0, 1)); fl += '0' if gitter or an.contains(Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) else '2'
                c = p.representative_point(); l = linien[LT.nearest(c)]['l']; d = l.project(c); u, v = l.interpolate(max(0, d - 2)), l.interpolate(min(l.length, d + 2)); n = []
                q = rand.intersection(p.buffer(2.5))
                for m in getattr(q, 'geoms', [q]):
                    if m.geom_type != 'LineString' or m.length < 0.2: continue
                    e = [(round(a, 2), round(b, 2)) for a, b in m.coords]; n += [[*e[i], *e[i + 1]] for i in range(len(e) - 1) if e[i] != e[i + 1]]
                aus.append(dict(r=[w for q in r for w in q], k=fl, d=round(math.atan2(v.y - u.y, v.x - u.x), 3), c='a9a7a6', b=3, n=n, e=1) if art == 3 else dict(r=[w for q in r for w in q], k='0' * len(r), d=round(math.atan2(v.y - u.y, v.x - u.x), 3), c='b8b5b3', b=1, e=1))
    return aus


def main():
    t0 = time.time(); D = json.load(open(B.ZIEL, encoding='utf-8')); D['geh'] = [t for t in D['geh'] if not t.get('e')]; k = box(*GEBIET).buffer(40)
    ST = [r for r in B.strassen() if r['l'].intersects(k)]; HS = [(b, g) for b, g in B.haeuser() if g.intersects(k)]; HF = unary_union([g for _, g in HS])
    um = lambda arten: unary_union([Polygon(list(zip(t['r'][::2], t['r'][1::2]))).buffer(0) for t in D['geh'] if t.get('b', 0) in arten]).intersection(k)
    alt = um((0, 1, 2, 3)); V, P, rund, gruen = flaechen(ST, HF, alt); neu = stuecke(V, alt.union(P), rund, HF, um((0,))) + stuecke(P, alt, rund, HF, um((0,)), 1); D['geh'] += neu
    json.dump(D, open(B.ZIEL, 'w', encoding='utf-8'), separators=(',', ':')); print(f'{len(neu)} Stücke, {V.area:.0f} m² Pflaster und {P.area:.0f} m² Parkplatz dazu, {time.time() - t0:.0f} s')
    if len(sys.argv) > 1:
        from PIL import Image, ImageDraw
        s = 8; x0, z0, x1, z1 = GEBIET; X, Z = np.meshgrid(np.arange(x0, x1, 1 / s) + 0.06, np.arange(z0, z1, 1 / s) + 0.06); im = Image.fromarray(B.farbe(X, Z).astype('uint8')).convert('RGBA'); d = ImageDraw.Draw(im, 'RGBA')
        q = lambda p: [((a - x0) * s, (b - z0) * s) for a, b in p.exterior.coords]
        for t in D['geh']:
            r = [((a - x0) * s, (b - z0) * s) for a, b in zip(t['r'][::2], t['r'][1::2])]
            if max(p[0] for p in r) > 0 and max(p[1] for p in r) > 0: d.polygon(r, fill=(80, 120, 255, 120) if t.get('e') and t['b'] == 1 else (255, 60, 60, 110) if t.get('e') else (255, 230, 0, 80), outline=(255, 0, 0) if t.get('e') else (255, 230, 0))
        for g in HF.geoms: d.polygon(q(g), outline=(0, 160, 255))
        for g in getattr(gruen, 'geoms', [gruen]):
            if g.geom_type == 'Polygon' and not g.is_empty: d.polygon(q(g), outline=(0, 255, 0))
        for a in range(math.ceil(x0 / 10) * 10, x1, 10): d.text(((a - x0) * s, 2), str(a), fill='white')
        for a in range(math.ceil(z0 / 10) * 10, z1, 10): d.text((2, (a - z0) * s), str(a), fill='white')
        im.convert('RGB').save(sys.argv[1], quality=90)


if __name__ == '__main__': main()
