"""Bürgersteige für Much -> assets/nrw/much/buergersteige.json (gezeichnet von src/much-buergersteig.js).

Wo ein Bürgersteig liegt:
  - Fahrbahn = Straßenlinie aus assets/osm/much.json mit der Breite, die das Spiel als Asphalt zeichnet (ROAD_W in
    osm-level.js; für die Hauptstraße hier nach dem Luftbild gemessen und im Spiel übernommen, "strassen").
  - Grundstück der Straße = Kataster (ALKIS, Nutzung "Straßenverkehr" ohne Begleitflächen). Was zwischen Fahrbahn und
    Grundstücksgrenze liegt, ist Platz für den Bürgersteig.
  - Ob einer da ist, sagt zuerst OpenStreetMap (sidewalk=both/left/right/no). Fehlt die Angabe, entscheidet die Breite
    (mindestens 0,85 m) und das Luftbild (kein Grünstreifen).
  - Hauptstraße: Parkbuchten zwischen Fahrbahn und Bürgersteig von Hand (BUCHTEN).

Quellen (tools/much_holen.py) liegen in ../flying_aussortiert/much_quellen: Geobasis NRW dl-de/zero-2-0, OpenStreetMap ODbL.
Aufruf (gut eine Minute):  python tools/buergersteige_finden.py [vorschau.png x0 z0 x1 z1 px_je_m]
Nur Bild aus der fertigen Datei:  python tools/buergersteige_finden.py nur vorschau.png x0 z0 x1 z1 px_je_m
Braucht numpy, shapely, pillow.
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from shapely import make_valid
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union, split
from shapely.prepared import prep
from shapely.strtree import STRtree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from much_holen import E0, MUCH, N0, OSM, Q, SPIEL, utm as _utm
ZIEL = MUCH + 'buergersteige.json'
lies = lambda *t: json.load(open(os.path.join(*t), encoding='utf-8'))

GRENZE = (SPIEL[0] - 5, SPIEL[1] - 5, SPIEL[2] + 5, SPIEL[3] + 5)                 # Spielfläche mit etwas Rand
BREITE = {'motorway': 12, 'trunk': 10, 'primary': 7.5, 'secondary': 6.8, 'tertiary': 6.2, 'unclassified': 5.2, 'residential': 5.2,
          'living_street': 4.6, 'service': 3.6, 'track': 3, 'road': 5, 'primary_link': 6, 'secondary_link': 5.5, 'tertiary_link': 5}
KAPPE = 2.2                                      # breiter wird kein Bürgersteig
# Fahrbahnbreiten nach dem Luftbild (OSM-Weg -> Meter); das Spiel zeichnet den Asphalt damit
STRASSEN = {244585010: 5.0, 107046406: 5.7, 359562937: 5.6, 319956556: 5.6, 1236536412: 6.6, 24743587: 5.6, 30199791: 5.6, 105697353: 5.7}
# Seiten von Hand: Weg -> (links, rechts) in Richtung der Linie; True/False, None = Automatik
SEITEN = {
    24743587: (True, False), 30199791: (True, False),      # Hauptstraße am Kirchplatz: rechts steht die Stützmauer
    46264026: (True, False), 46264027: (True, False),      # Overather Straße: nur links ein Streifen
    46264032: (False, True),                               # Wahnbachtalstraße: der Weg läuft vor und hinter dem Stück rechts
}
# Parkbuchten und Busbuchten: Weg -> [(Seite -1 links / +1 rechts, von m, bis m, Breite, davon Asphalt)]; der Rest ist gepflastert
BUCHTEN = {
    107046406: [(-1, 3, 112, 2.3, 0), (1, 44, 98, 2.2, 0)],
    359562937: [(1, 60, 196, 2.1, 0), (-1, 197, 999, 2.9, 1.9)],      # hinten: Bushaltestelle Rathaus, Rinne aus Kleinpflaster
    319956556: [(-1, 0, 17, 2.9, 1.9), (-1, 28, 54, 2.2, 0), (1, 8, 50, 2.1, 0)],
    33482551: [(1, 80, 999, 3.6, 0)],                                   # Schulzentrum: Bucht für zwei Busse
}
# zusätzliche Pflasterflächen (Unterstand am Rathaus) und weiße Blindenstreifen (x0, z0, x1, z1, Breite)
EXTRA = [[(12.7, -61.6), (18.3, -61.4), (18.2, -65.4), (12.6, -65.6)]]
LEIT = [(6.0, -61.75, 19.0, -61.35, 0.3), (14.6, -61.5, 14.2, -63.7, 0.6), (385.0, -65.0, 385.2, -60.9, 0.6), (385.5, -60.95, 391.0, -60.1, 0.3), (391.0, -60.1, 396.5, -58.95, 0.3)]
# Hier baut das Spiel selbst (Kirchplatz mit Mauern und Treppen, Tiefgaragenrampe): keine Bürgersteige
FREIHALTEN = [box(355, -50.5, 432, 20)]


def utm(lat, lon):
    e, n = _utm(lat, lon); return e - E0, N0 - n


def strassen():
    d = lies(OSM); neu = lies(Q, 'osm_gross.json')
    N = {e['id']: utm(e['lat'], e['lon']) for e in d['elements'] if e['type'] == 'node'}
    T = {e['id']: e.get('tags') or {} for e in neu['elements'] if e['type'] == 'way'}
    kreis = set(lies(OSM.replace('.json', '_kreisel.json'))['ways'])
    out = []
    for e in d['elements']:
        t = e.get('tags') or {}; hw = t.get('highway')
        if e['type'] != 'way' or hw not in BREITE or t.get('tunnel') == 'yes' or t.get('area') == 'yes': continue
        p = [N[i] for i in e['nodes'] if i in N]
        if len(p) < 2: continue
        out.append(dict(id=e['id'], l=LineString(p), w=STRASSEN.get(e['id'], BREITE[hw]), hw=hw, name=t.get('name', ''), t=T.get(e['id'], t), kreis=e['id'] in kreis))
    return out


def mauern():
    d = lies(OSM)
    N = {e['id']: utm(e['lat'], e['lon']) for e in d['elements'] if e['type'] == 'node'}
    return [LineString([N[i] for i in e['nodes'] if i in N]) for e in d['elements'] if e['type'] == 'way' and (e.get('tags') or {}).get('barrier') == 'retaining_wall' and sum(i in N for i in e['nodes']) > 1]


def kataster():
    out = []
    for n in lies(Q, 'alkis_Nutzung.json'):
        if n['a'].get('nutzart') != 'Straßenverkehr' or n['a'].get('bez'): continue
        aus = [make_valid(Polygon(r)) for k, r in n['r'] if k == 'e' and len(r) > 3]; inn = [make_valid(Polygon(r)) for k, r in n['r'] if k != 'e' and len(r) > 3]
        g = unary_union(aus)
        if inn: g = g.difference(unary_union(inn))
        out.append(g.buffer(0.02))
    return unary_union(out)


def haeuser():
    B = lies(MUCH, 'buildings.json')['b']
    H = []
    for b in B:
        r = b['g'][0]; H.append((b, make_valid(Polygon([(r[i], r[i + 1]) for i in range(0, len(r), 2)]))))
    return H


def angabe(t):
    v = lambda x: {'yes': True, 'separate': True, 'no': False, 'none': False}.get(x)
    if t.get('sidewalk:both'): return v(t['sidewalk:both']), v(t['sidewalk:both'])
    if t.get('sidewalk:left') or t.get('sidewalk:right'): return v(t.get('sidewalk:left')), v(t.get('sidewalk:right'))
    return {'both': (True, True), 'separate': (True, True), 'no': (False, False), 'none': (False, False), 'left': (True, False), 'right': (False, True)}.get(t.get('sidewalk'), (None, None))


_kachel = {}
def farbe(x, z):
    """Luftbild-Farben an den Punkten (10 cm je Bildpunkt); fehlende Kacheln schwarz."""
    ix = np.floor(x / 200).astype(int); iz = np.floor(z / 200).astype(int); out = np.zeros(x.shape + (3,), np.float32)
    for a, b in set(zip(ix.ravel().tolist(), iz.ravel().tolist())):
        if (a, b) not in _kachel:
            f = os.path.join(Q, 'luftbild_10cm', f'{a}_{b}.jpg'); _kachel[(a, b)] = np.asarray(Image.open(f).convert('RGB')) if os.path.exists(f) else None
        im = _kachel[(a, b)]
        if im is None: continue
        m = (ix == a) & (iz == b); s = im.shape[0] / 200
        out[m] = im[np.clip(((z[m] - b * 200) * s).astype(int), 0, im.shape[0] - 1), np.clip(((x[m] - a * 200) * s).astype(int), 0, im.shape[1] - 1)]
    return out


def lauf(l, ds=1.0):
    """Punkte alle ds m mit geglätteter Richtung."""
    n = max(2, int(l.length / ds) + 1); s = np.linspace(0, l.length, n)
    q = np.array([l.interpolate(v).coords[0] for v in s]); a = np.array([l.interpolate(max(0, v - 1.2)).coords[0] for v in s]); b = np.array([l.interpolate(min(l.length, v + 1.2)).coords[0] for v in s])
    t = b - a; t /= np.maximum(1e-6, np.hypot(t[:, 0], t[:, 1]))[:, None]
    return s, q, t


def mittel(a, n, f=np.median):
    k = n // 2; p = np.pad(a, k, 'edge'); return np.array([f(p[i:i + n]) for i in range(len(a))])


def laeufe(an):
    i = 0
    while i < len(an):
        j = i
        while j < len(an) and an[j] == an[i]: j += 1
        yield bool(an[i]), i, j; i = j


def streifen(s, q, t, sd, a, b, an):
    """Fläche zwischen den Abständen a und b auf der Seite sd (-1 links, +1 rechts) über alle eingeschalteten Stellen."""
    n = np.stack([-t[:, 1], t[:, 0]], 1) * sd; T = []
    for ja, i, j in laeufe(an):
        if not ja or j - i < 2: continue
        A = q[i:j] + n[i:j] * a[i:j, None]; B = q[i:j] + n[i:j] * b[i:j, None]
        T += [Polygon([A[k], A[k + 1], B[k + 1], B[k]]).buffer(0.01) for k in range(j - i - 1)]
    return make_valid(unary_union([make_valid(p) for p in T])) if T else None


def main():
    S = kataster(); PS = prep(S); ST = strassen(); HS = haeuser()
    x0, z0, x1, z1 = GRENZE; feld = box(*GRENZE)
    asph = {r['id']: r['l'].buffer(r['w'] / 2, quad_segs=6) for r in ST if r['w'] >= 2.9}
    ids = list(asph); baum = STRtree([asph[i] for i in ids])
    C = unary_union(list(asph.values()))
    gehs, buchten, teer, stat = [], [], [], {}
    for r in ST:
        if r['hw'] in ('service', 'track') or r['kreis'] or not r['l'].intersects(feld): continue
        li, re = SEITEN.get(r['id'], angabe(r['t']))
        schnell = str(r['t'].get('maxspeed', '')) in ('70', '80', '100')
        if (schnell or not r['name']) and li is None and re is None: continue                         # Umgehung, Zubringer, Landstraße: nur mit Angabe
        s, q, t = lauf(r['l']); hw = r['w'] / 2
        fremd = np.array([any(ids[k] != r['id'] and asph[ids[k]].buffer(1.2).contains(Point(p)) for k in baum.query(Point(p).buffer(3))) for p in q])
        for sd, soll in ((-1, li), (1, re)):
            if soll is False: continue
            n = np.stack([-t[:, 1], t[:, 0]], 1) * sd
            innen = np.full(len(s), hw)
            for seite, von, bis, br, ta in BUCHTEN.get(r['id'], []):
                if seite == sd:
                    m = (s >= von) & (s <= bis); innen[m] = hw + br
                    buchten.append(streifen(s, q, t, sd, np.full(len(s), hw + ta - 0.05), innen, m))
                    if ta: teer.append(streifen(s, q, t, sd, np.full(len(s), hw - 0.05), np.full(len(s), hw + ta), m))
            rand = np.zeros(len(s))                                                                     # Abstand bis zur Grundstücksgrenze
            for i in range(len(s)):
                w = innen[i] - 0.4
                while w < innen[i] + KAPPE + 0.4 and PS.contains(Point(q[i] + n[i] * w)): w += 0.1
                rand[i] = w
            frei = rand - innen
            if soll is None:
                off = hw + 0.25 + np.arange(8) * 0.15
                F = farbe(q[:, 0][:, None] + n[:, 0][:, None] * off[None], q[:, 1][:, None] + n[:, 1][:, None] * off[None])
                h = F.mean(2) + 1; gruen = ((F[..., 1] - (F[..., 0] + F[..., 2]) / 2) / h > 0.045).mean(1)
                ok = (frei >= 0.85) & (gruen < 0.6); ok[fremd] = False
                gut = ~fremd
                an = np.zeros(len(s), bool)
                for i in range(len(s)):                                                                  # Fenster ±9 m: Mehrheit der Stellen ohne Kreuzung
                    a, b = max(0, i - 9), min(len(s), i + 10); g = gut[a:b]
                    an[i] = g.sum() > 3 and ok[a:b][g].mean() >= 0.55
                for ja, i, j in list(laeufe(an)):
                    if not ja and 0 < i and j < len(an) and j - i < 14 and (frei[i:j][gut[i:j]] >= 0.6).all(): an[i:j] = True
                for ja, i, j in list(laeufe(an)):
                    if ja and j - i < 12: an[i:j] = False
                br = np.clip(frei, 0.95, KAPPE)
            else:
                an = np.ones(len(s), bool); br = np.clip(frei, 1.35, KAPPE)
            if not an.any(): continue
            br = mittel(mittel(br, 9), 7, np.mean)
            g = streifen(s, q, t, sd, innen - 0.05, innen + br, an)
            if g is not None: gehs.append(g); stat[r['name']] = stat.get(r['name'], 0) + int(an.sum())
    bucht = unary_union([b for b in buchten if b is not None]); asphalt = unary_union([b for b in teer if b is not None])
    gehs += [Polygon(e) for e in EXTRA]
    HF = unary_union([g for _, g in HS]); wand = unary_union([m.buffer(1.45) for m in mauern()])
    rund = unary_union([C, bucht, asphalt]).buffer(2.2, quad_segs=5).buffer(-2.2, quad_segs=5)                   # Ecken an Einmündungen ausgerundet
    G = unary_union(gehs).difference(rund).difference(HF.buffer(0.02)).difference(wand).difference(unary_union(FREIHALTEN)).intersection(feld)
    G = G.buffer(-0.4, join_style=2).buffer(0.4, join_style=2).difference(rund).buffer(0)
    asphalt = asphalt.difference(C.buffer(-0.05)).intersection(feld); bucht = bucht.difference(C.buffer(-0.05)).difference(asphalt.buffer(-0.03)).difference(HF).intersection(feld)

    # Absenkungen vor Garagen und an Zufahrten: Punkt auf der Bordsteinkante und halbe Breite
    kante = rund.boundary; ab = []
    for b, g in HS:
        if not b['fn'].endswith('2460') and not b['fn'].endswith('1611'): continue
        c = g.centroid; k = kante.interpolate(kante.project(c))
        if c.distance(k) < 13 and G.distance(k) < 0.5: ab.append((k.x, k.y, min(4.5, math.sqrt(g.area) / 2 + 0.2)))
    for r in ST:
        if r['hw'] != 'service': continue
        for p in (r['l'].intersection(G.buffer(0.6)).geoms if hasattr(r['l'].intersection(G.buffer(0.6)), 'geoms') else [r['l'].intersection(G.buffer(0.6))]):
            if not p.is_empty: c = p.centroid; ab.append((c.x, c.y, r['w'] / 2 + 0.7))

    # in Stücke von 32 m schneiden (kleine Umrisse, schnell zu zeichnen), Kanten kennzeichnen
    linien = [(r['l'], r['l'].length) for r in ST if r['hw'] not in ('service', 'track')]; LT = STRtree([l for l, _ in linien])
    rb = prep(rund.boundary.buffer(0.07)); R = 32; stuecke = []

    def zerlegen(g, art):
        for ix in range(math.floor(x0 / R), math.ceil(x1 / R)):
            for iz in range(math.floor(z0 / R), math.ceil(z1 / R)):
                k = box(ix * R, iz * R, (ix + 1) * R, (iz + 1) * R); t = g.intersection(k)
                teile = [p for p in (t.geoms if hasattr(t, 'geoms') else [t]) if p.geom_type == 'Polygon' and p.area > 0.6]
                while teile:
                    p = teile.pop()
                    if p.interiors:                                                                     # Loch: durch seine Mitte schneiden
                        c = Polygon(p.interiors[0]).centroid
                        teile += [u for u in split(p, LineString([(c.x + 1e-4, -9999), (c.x, 9999)])).geoms if u.area > 0.3]; continue
                    p = p.simplify(0.05)
                    if p.is_empty or p.geom_type != 'Polygon' or p.area < 0.6: continue
                    r = [(round(a, 2), round(b, 2)) for a, b in p.exterior.coords[:-1]]
                    if len(r) < 3: continue
                    fl = ''
                    for i in range(len(r)):
                        a, b = r[i], r[(i + 1) % len(r)]; m = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                        gitter = any(abs(a[c] - b[c]) < 0.02 and abs(a[c] / R - round(a[c] / R)) * R < 0.03 for c in (0, 1))
                        fl += '0' if gitter else '1' if rb.contains(m) else '2'
                    c = p.representative_point(); l = linien[LT.nearest(c)][0]; d = l.project(c); u, v = l.interpolate(max(0, d - 2)), l.interpolate(min(l.length, d + 2))
                    stuecke.append(dict(p=p, r=r, k=fl, d=round(math.atan2(v.y - u.y, v.x - u.x), 3), art=art))
    zerlegen(G, 0); zerlegen(bucht, 1); zerlegen(asphalt, 2)
    # Farbe je Stück: Median der hellen Bildpunkte (Schatten und Grün ausgenommen)
    for t in stuecke:
        a, b, c, e = t['p'].bounds; X, Z = np.meshgrid(np.arange(a, c, 0.25), np.arange(b, e, 0.25)); pp = prep(t['p'].buffer(-0.15))
        m = np.array([pp.contains(Point(u, v)) for u, v in zip(X.ravel(), Z.ravel())], bool)
        F = farbe(X.ravel()[m], Z.ravel()[m]) if m.any() else np.zeros((0, 3))
        if len(F):
            h = F.mean(1); gr = (F[:, 1] - (F[:, 0] + F[:, 2]) / 2) / (h + 1); F = F[(h > 95) & (h < 235) & (gr < 0.035)]
        t['c'] = [int(v) for v in np.median(F, 0)] if len(F) > 12 else None
    alle = [t['c'] for t in stuecke if t['c']]; std = [int(v) for v in np.median(np.array(alle), 0)]
    aus = dict(quelle='tools/buergersteige_finden.py', strassen={str(k): v for k, v in STRASSEN.items()},
               geh=[dict(r=[round(v, 2) for p in t['r'] for v in p], k=t['k'], d=t['d'], c='%02x%02x%02x' % tuple(t['c'] or std)) | ({'b': t['art']} if t['art'] else {}) for t in stuecke],
               ab=[[round(a, 1), round(b, 1), round(c, 1)] for a, b, c in ab], leit=[list(l) for l in LEIT])
    json.dump(aus, open(ZIEL, 'w', encoding='utf-8'), separators=(',', ':'))
    print(f"{len(stuecke)} Stücke, {G.area:.0f} m² Bürgersteig, {bucht.area:.0f} m² Buchten, {len(ab)} Absenkungen, {os.path.getsize(ZIEL) // 1024} KB, übliche Farbe {std}")
    print('Meter je Straße:', ', '.join(f'{k} {v}' for k, v in sorted(stat.items(), key=lambda e: -e[1])))
    if len(sys.argv) > 6:
        vorschau(sys.argv[1], *map(float, sys.argv[2:7]), aus)


def vorschau(datei, x0, z0, x1, z1, s, aus):
    X, Z = np.meshgrid(np.arange(x0, x1, 1 / s), np.arange(z0, z1, 1 / s)); im = Image.fromarray(farbe(X, Z).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA')
    q = lambda x, z: ((x - x0) * s, (z - z0) * s)
    for t in aus['geh']:
        r = t['r']; p = [q(r[i], r[i + 1]) for i in range(0, len(r), 2)]; d.polygon(p, fill=(80, 160, 255, 110) if not t.get('b') else (255, 160, 0, 110))
        for i in range(len(p)):
            if t['k'][i] == '1': d.line([p[i], p[(i + 1) % len(p)]], fill=(255, 255, 255, 255), width=2)
    for x, z, w in aus['ab']: a, b = q(x, z); d.ellipse([a - 4, b - 4, a + 4, b + 4], fill=(255, 0, 0, 255))
    im.save(datei); print(datei, im.size)


if __name__ == '__main__':
    if sys.argv[1:2] == ['nur']: vorschau(sys.argv[2], *map(float, sys.argv[3:8]), lies(ZIEL))
    else: main()
