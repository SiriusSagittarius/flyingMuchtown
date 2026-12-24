"""Bürgersteige für Much -> assets/nrw/much/buergersteige.json (gezeichnet von src/much-buergersteig.js).

Wo ein Bürgersteig liegt:
  - Fahrbahn = Straßenlinie aus assets/osm/much.json mit der Breite, die das Spiel als Asphalt zeichnet (ROAD_W in
    osm-level.js; für die Hauptstraße hier nach dem Luftbild gemessen und im Spiel übernommen, "strassen").
  - Grundstück der Straße = Kataster (ALKIS, Nutzung "Straßenverkehr" ohne Begleitflächen). Was zwischen Fahrbahn und
    Grundstücksgrenze liegt, ist Platz für den Bürgersteig.
  - Ob einer da ist, sagt zuerst OpenStreetMap (sidewalk=both/left/right/no). Fehlt die Angabe, entscheidet die Breite
    (mindestens 0,85 m) und das Luftbild (kein Grünstreifen).
  - Hauptstraße: Parkbuchten zwischen Fahrbahn und Bürgersteig von Hand (BUCHTEN). Dahinter ist bis an die Häuser gepflastert
    (Sven, 23.12.2026: „die flächen vor den häusern auf der hauptstraße ist gepflastert keine wiese“), Vorgärten mit Rasen
    ausgenommen: "geh" mit b = 3, n = Kanten des Bürgersteigs, an die das Pflaster anschließt. Im Ortskern (KERN) sind auch
    die Höfe zwischen den Häusern gepflastert, nur steile Böschungen bleiben frei.
  - Breiter als der ebene Streifen neben der Fahrbahn wird kein Bürgersteig, sonst klettert er eine Böschung hoch (eben()). Neben
    Brückenplatten, wo es zum Bach hinuntergeht, liegt kein Pflaster, auf den Treppen aus src/much-treppen.js auch nicht.

Quellen (tools/much_holen.py) liegen in ../flying_aussortiert/much_quellen: Geobasis NRW dl-de/zero-2-0, OpenStreetMap ODbL.
Aufruf (gut eine Minute):  python tools/buergersteige_finden.py [vorschau.png x0 z0 x1 z1 px_je_m]
Nur Bild aus der fertigen Datei:  python tools/buergersteige_finden.py nur vorschau.png x0 z0 x1 z1 px_je_m
Braucht numpy, shapely, pillow.
"""
import json, math, os, re, sys, time
import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from shapely import make_valid
from shapely.geometry import LineString, MultiPolygon, Polygon, Point, box
from shapely.ops import unary_union, split
from shapely.prepared import prep
from shapely.strtree import STRtree
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from much_bauen import gelaende_lesen, gelaende_roh
from much_holen import E0, GEBIET, MUCH, N0, OSM, Q, SPIEL, utm as _utm
ZIEL = MUCH + 'buergersteige.json'
lies = lambda *t: json.load(open(os.path.join(*t), encoding='utf-8'))

GRENZE = (SPIEL[0] - 5, SPIEL[1] - 5, SPIEL[2] + 5, SPIEL[3] + 5)                 # Spielfläche mit etwas Rand
BREITE = {'motorway': 12, 'trunk': 10, 'primary': 7.5, 'secondary': 6.8, 'tertiary': 6.2, 'unclassified': 5.2, 'residential': 5.2,
          'living_street': 4.6, 'service': 3.6, 'track': 3, 'road': 5, 'primary_link': 6, 'secondary_link': 5.5, 'tertiary_link': 5}
KAPPE = 2.2                                      # breiter wird kein Bürgersteig
STUFE, SCHMAL = 0.22, 1.0                        # weicht das Gelände mehr als STUFE von der Fahrbahn ab, endet dort der Bürgersteig; so breit bleibt er mindestens
# Fahrbahnbreiten nach dem Luftbild (OSM-Weg -> Meter); das Spiel zeichnet den Asphalt damit. Liste = (Meter ab Anfang der Linie, Breite):
# dazwischen ändert sich die Breite gleichmäßig, negativ = vom Ende her gemessen. So treffen sich zwei Wege immer gleich breit
ENDE = 1e9
STRASSEN = {359562937: [(0, 7.5), (10, 5.6)], 319956556: 5.6, 1236536412: [(0, 5.6), (8, 6.6), (ENDE, 6.5)], 354054373: [(0, 6.5), (ENDE, 6.3)],
            107046406: [(0, 6.3), (8, 5.7)], 244585010: [(0, 5.7), (6, 5.0), (-10, 5.0), (ENDE, 5.6)], 238569726: [(0, 5.6), (ENDE, 6.5)], 24743587: 6.5,
            30199791: [(0, 6.5), (20, 6.5), (ENDE, 5.7)], 105697353: [(0, 5.7), (-16, 5.7), (ENDE, 7.5)]}
# Seiten von Hand: Weg -> (links, rechts) in Richtung der Linie; True/False, None = Automatik
SEITEN = {
    24743587: (True, False), 30199791: (True, False),      # Hauptstraße am Kirchplatz: rechts steht die Stützmauer
    46264026: (True, False), 46264027: (True, False),      # Overather Straße: nur links ein Streifen
    24740415: (True, True),                                # Hauptstraße am Kreisel: beide Seiten, links unter Bäumen
    46264032: (False, True),                               # Wahnbachtalstraße: der Weg läuft vor und hinter dem Stück rechts
}
# Parkbuchten und Busbuchten: Weg -> [(Seite -1 links / +1 rechts, von m, bis m, Breite, davon Asphalt)]; der Rest ist gepflastert
BUCHTEN = {
    107046406: [(-1, 3, 112, 2.3, 0), (1, 44, 98, 2.2, 0)],
    359562937: [(1, 60, 196, 2.1, 0), (-1, 197, 999, 2.9, 1.9)],      # hinten: Bushaltestelle Rathaus, Rinne aus Kleinpflaster
    319956556: [(-1, 0, 17, 2.9, 1.9), (-1, 28, 54, 2.2, 0), (1, 8, 50, 2.1, 0)],
    33482551: [(1, 80, 999, 3.6, 0)],                                   # Schulzentrum: Bucht für zwei Busse
}
# Straßen, an denen vom Bürgersteig bis zu den Häusern gepflastert ist
VORPLATZ = {'Hauptstraße'}
VOR_TIEF = 15.0                                  # so weit neben der Fahrbahn zählt ein Haus noch als Haus an der Straße
VOR_LUECKE = 8.7                                 # schmalere Lücken zwischen zwei Häusern gehören zum Vorplatz
KERN_LUECKE, KERN_HOF = 21.0, 8.0                # im Ortskern auch breite Lücken: so tief hinter der Hausfront ist der Hof gepflastert
STEIL = 0.22                                     # steiler ist im Ortskern eine Böschung (neben dem Medo): kein Pflaster, dort darf es grün sein
# zusätzliche Pflasterflächen: Unterstand am Rathaus; Streifen unter der Kirchplatzmauer bis zur Bank an der Einmündung; Ecke mit den Bäumen
# gegenüber der Kreissparkasse; Platz vor der Kreissparkasse. Straßen, Häuser und FREIHALTEN werden abgezogen
EXTRA = [[(12.7, -61.6), (18.3, -61.4), (18.2, -65.4), (12.6, -65.6)],
         [(349.5, -40.9), (349.5, -46.0), (356.0, -48.5), (362.0, -52.0), (374.0, -56.0), (386.0, -57.0), (402.0, -53.5), (423.0, -48.5), (444.0, -43.0), (453.0, -40.0), (453.0, -34.0), (448.0, -28.0),
          (446.4, -23.8), (443.0, -26.0), (438.0, -33.0), (420.0, -39.0), (400.0, -43.0), (376.0, -45.0), (362.0, -40.0), (352.0, -38.0)],
         [(346.5, -66.5), (352.5, -66.5), (357.5, -58.0), (357.5, -50.0), (350.0, -48.5), (346.0, -52.0)],
         [(357.0, -80.0), (361.0, -101.0), (368.0, -101.0), (368.0, -86.0), (378.0, -84.2), (383.5, -84.6), (384.6, -80.0), (387.6, -76.0), (387.2, -71.0), (390.6, -66.0), (391.6, -58.0), (380.0, -56.0), (362.0, -54.0), (354.0, -66.0)]]
# weiße Blindenstreifen (x0, z0, x1, z1, Breite)
LEIT = [(6.0, -61.75, 19.0, -61.35, 0.3), (14.6, -61.5, 14.2, -63.7, 0.6), (385.0, -65.0, 385.2, -60.9, 0.6), (385.5, -60.95, 391.0, -60.1, 0.3), (391.0, -60.1, 396.5, -58.95, 0.3)]
# Kleine Kreisverkehre ohne eigene Fahrbahn in OpenStreetMap (mini_roundabout), nach dem Luftbild: Mitte, Halbmesser der Fahrbahn,
# des weißen Rings und des Buckels in der Mitte (Sven, 23.12.2026: „kreisverkehr fehlt“)
KREISEL = [dict(x=-265.7, z=-69.5, r=11.0, ring=4.28, mitte=4.0)]
# Zebrastreifen nach dem Luftbild: Mitte und Länge in Fahrtrichtung; die Richtung kommt von der Straße
ZEBRA = [(-246.2, -68.7, 3.3), (-16.5, -56.9, 3.4), (354.4, -46.6, 3.6), (452.2, 107.9, 3.6)]
# Halbmesser der Ecken an Kreuzungen: große Straßen unter sich, große mit Wohnstraße, Wohnstraßen unter sich, Zufahrten
ECKE = (7.0, 5.0, 4.0, 2.6)
ECKE_STEIL = 0.3                                 # steiler ist dort eine Böschung, kein Asphalt und kein Bürgersteig
# Hier baut das Spiel selbst (Kirchplatz mit Mauern und Treppen, Tiefgaragenrampe): keine Bürgersteige. Umriss 30 cm hinter der Außenseite
# der Mauern (kirchplatzBauen in src/nrw-level.js), vorn um den runden Vorplatz herum
KIRCHPLATZ = Polygon([(351.9, -40.3), (354.1, -39.9), (355.5, -39.5), (355.5, -40.6), (355.9, -42.0), (356.4, -42.7), (357.6, -43.3), (359.0, -43.3), (360.1, -42.6), (367.3, -45.6), (375.7, -47.3), (381.9, -47.4),
                      (392.0, -46.8), (405.6, -44.7), (422.1, -41.6), (430.9, -40.2), (435.9, -38.8), (439.6, -37.0), (442.0, -35.2), (443.5, -34.1), (444.0, -34.2), (445.5, -31.9), (446.3, -27.8), (446.1, -24.6),
                      (442.2, -15.1), (435.5, 2.5), (434.0, 7.0), (431.7, 11.7), (426.0, 14.5), (422.9, 15.7), (419.6, 20.0), (351.9, 20.0)])
KIRCHMAUER = box(355, -60, 453, -23.5)                                   # an dieser Mauer liegt das Pflaster bis an den Fuß
FREIHALTEN = [KIRCHPLATZ, box(-250, -108, -221, -80)]                    # dazu der Wendeplatz am Ende der Zanderstraße
# Kirchplatz mit der Gasse nach Osten und dem Weg um die Kirche, nach dem Luftbild: ganz gepflastert und ohne Bordstein. Innen Kirche und Wiese
PLATZ = Polygon([(358.6, -34.6), (351.0, -34.6), (350.5, -12.5), (354.0, -1.6), (355.3, -1.2), (356.6, 1.8), (393.0, 15.2), (393.4, 14.2), (395.6, 16.5), (414.9, 19.0), (415.2, 17.6), (430.4, 20.2), (432.0, 17.0),
                 (431.0, 12.9), (424.0, 15.7), (422.9, 16.0), (419.4, 15.9), (409.6, 12.6), (408.8, 10.5), (416.8, 8.4), (423.4, 4.7), (428.5, 0.3), (428.9, -0.2), (431.3, -5.6), (432.8, -12.7), (433.1, -17.1),
                 (432.9, -17.8), (431.5, -21.0), (428.2, -24.6), (422.9, -27.9), (415.7, -31.3), (410.6, -33.3), (403.9, -34.6), (391.1, -36.6), (381.7, -37.2), (376.0, -37.1), (375.9, -38.9), (369.7, -37.7),
                 (369.4, -37.9), (363.9, -35.5), (363.3, -36.5), (362.6, -36.5), (358.9, -34.9)],
                [[(392.8, -33.7), (399.7, -32.8), (407.0, -31.1), (414.3, -28.2), (421.4, -24.9), (426.1, -22.0), (428.6, -19.2), (429.7, -16.8), (429.4, -13.3), (428.0, -6.5), (426.0, -2.0), (421.4, 1.9), (415.4, 5.3),
                  (407.7, 7.3), (403.9, -4.6), (402.5, -7.0), (400.0, -9.0), (377.5, -20.0), (376.9, -29.6), (377.8, -33.2), (379.4, -33.6)]])
# Ortskern: zwischen diesen x-Werten ist an der Hauptstraße alles gepflastert, auch die Durchgänge zwischen den Häusern. Nur die Wiese
# der Villa gegenüber vom Hazal gibt es (Sven, 23.12.2026: „nur die wiese ... gegenüber vom hazal gibt es sonst ist das alles gepflastert“)
KERN = (40, 356)
KERN_WIESE = [box(190, -90, 217.6, -50.2)]
OHNE_VORPLATZ = [box(497, -24, 515, -6)]                                 # Hof mit Zufahrt schräg darüber: Asphalt


def treppen():
    """Grundrisse der Treppen aus src/much-treppen.js mit Mauern und den Platten davor und dahinter: dort liegt kein Belag"""
    try: text = open(os.environ.get('MUCH_TREPPEN') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'much-treppen.js'), encoding='utf-8').read()
    except OSError: return Polygon()
    T = []
    for laeufe, b, platte in re.findall(r'laeufe: (\[\[.*?\]\]), b: ([\d.]+)(?:[^{}]*?platte: (\[[\d., ]+\]))?', text):
        L = json.loads(laeufe); p = [q for a, c, d, e, _ in L for q in ((a, c), (d, e))]; po, pu = json.loads(platte or '[0.4, 0.4]')
        for i, k, weit in ((0, 1, po - 0.02), (-1, -2, pu - 0.02)):
            l = math.hypot(p[i][0] - p[k][0], p[i][1] - p[k][1]); p[i] = tuple(u + (u - v) / l * weit for u, v in zip(p[i], p[k]))
        T.append(LineString(p).buffer(float(b) / 2 + 0.13, cap_style=2, join_style=2))
    return unary_union(T)


def aussparen(g, weg):
    """g ohne weg; Teile, die weg nicht berührt, bleiben genau, wie sie sind"""
    teile = []
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        q = p.difference(weg) if p.intersects(weg) else p
        teile += [u for u in (q.geoms if hasattr(q, 'geoms') else [q]) if u.geom_type == 'Polygon' and u.area > 0]
    return MultiPolygon(teile)


def utm(lat, lon):
    e, n = _utm(lat, lon); return e - E0, N0 - n


def glaetten(p):
    """Knicke der Straßenlinie werden Bögen, höchstens 0,5 m neben dem Knick. Dieselbe Rechnung steht in src/nrw-level.js (glaetten)."""
    aus = [p[0]]
    for i in range(1, len(p) - 1):
        (ax, az), (bx, bz), (cx, cz) = p[i - 1], p[i], p[i + 1]
        l1, l2 = math.hypot(bx - ax, bz - az), math.hypot(cx - bx, cz - bz)
        if l1 < 0.05 or l2 < 0.05: continue
        ux, uz, vx, vz = (bx - ax) / l1, (bz - az) / l1, (cx - bx) / l2, (cz - bz) / l2
        w = math.acos(max(-1.0, min(1.0, ux * vx + uz * vz)))
        if w < 0.05 or w > 1.3: aus.append((bx, bz)); continue
        d = min(l1 * 0.45, l2 * 0.45, 12.0, 1.0 / math.sin(w / 2)); n = max(2, math.ceil(w / 0.12))
        x0, z0, x2, z2 = bx - ux * d, bz - uz * d, bx + vx * d, bz + vz * d
        for k in range(n + 1):
            s = k / n; a, b, c = (1 - s) * (1 - s), 2 * s * (1 - s), s * s
            aus.append((x0 * a + bx * b + x2 * c, z0 * a + bz * b + z2 * c))
    aus.append(p[-1]); return aus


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
        l, w, b = LineString(glaetten(p)), STRASSEN.get(e['id'], BREITE[hw]), None
        if isinstance(w, list): l, b = verlauf(l, w); w = 2 * max(b)
        out.append(dict(id=e['id'], knoten=[i for i in e['nodes'] if i in N], roh=p, l=l, w=w, b=b, hw=hw, name=t.get('name', ''), t=T.get(e['id'], t), kreis=e['id'] in kreis))
    return out


def stellen(l, w):
    """Stützstellen aus STRASSEN: [(Meter ab Anfang, Breite)]"""
    return [(round(min(l.length, l.length + s if s < 0 else s), 2), b) for s, b in w]


def verlauf(l, w):
    """Linie mit Punkten an den Stützstellen und die halbe Breite an jedem Punkt. Dieselbe Rechnung steht in src/nrw-level.js (breiten)."""
    p, st = list(l.coords), stellen(l, w); s = [0.0]
    for a, b in zip(p, p[1:]): s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    for v, _ in st:
        if min(abs(v - q) for q in s) < 0.05: continue
        i = next(i for i, q in enumerate(s) if q > v); f = (v - s[i - 1]) / (s[i] - s[i - 1])
        p.insert(i, (p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f)); s.insert(i, v)
    return LineString(p), [float(v) / 2 for v in np.interp(s, [a for a, _ in st], [b for _, b in st])]


def halb(r, s):
    """Halbe Fahrbahnbreite an den Stellen s (Meter ab Anfang)"""
    if not r['b']: return np.full(len(s), r['w'] / 2)
    c = np.asarray(r['l'].coords); return np.interp(s, np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))], r['b'])


def bahn(r):
    """Umriss der Fahrbahn"""
    if not r['b']: return r['l'].buffer(r['w'] / 2, quad_segs=6)
    k = [Point(p).buffer(b, quad_segs=6) for p, b in zip(r['l'].coords, r['b'])]
    return unary_union([a.union(b).convex_hull for a, b in zip(k, k[1:])])


def zuege(teile):
    """Wege, die aneinander anschließen, als eine Linie; sonst fehlen an Nahtstellen mit Knick Keile"""
    offen, aus = list(teile), []; punkte = lambda r: (list(r['l'].coords), list(r['b'] or [r['w'] / 2] * len(r['l'].coords)))
    while offen:
        p, b = punkte(offen.pop(0)); neu = True
        while neu:
            neu = False
            for o in offen:
                q, c = punkte(o)
                for q, c in ((q, c), (q[::-1], c[::-1])):
                    if q[0] == p[-1]: p, b, neu = p + q[1:], b + c[1:], True
                    elif q[-1] == p[0]: p, b, neu = q[:-1] + p, c[:-1] + b, True
                    if neu: break
                if neu: offen.remove(o); break
        aus.append(dict(l=LineString(p), b=b, w=2 * max(b)))
    return aus


def boeschungen(x0, z0, x1, z1):
    """Steile Stellen im Gelände als Flächen ab 10 m²"""
    H, m = gelaende_lesen(); a, b = round(x0 - m['x0']), round(z0 - m['z0']); H = ndi.uniform_filter(H[b:b + round(z1 - z0) + 1, a:a + round(x1 - x0) + 1].astype(np.float32), 3)
    gz, gx = np.gradient(H); g = np.pad(np.hypot(gx, gz) > STEIL, 4); g = ndi.binary_closing(ndi.binary_opening(g), iterations=3)[4:-4, 4:-4]
    aus = [box(x0 + i - 0.5, z0 + k - 0.5, x0 + i + 0.5, z0 + k + 0.5) for k, i in zip(*np.nonzero(g))]; f = unary_union(aus).buffer(0.8).buffer(-0.8).simplify(0.4)
    return unary_union([p for p in (f.geoms if hasattr(f, 'geoms') else [f]) if p.area > 10])


def eben(q, n, hw, innen, R):
    """So breit ist der ebene Streifen ab der Innenkante des Bürgersteigs. Gemessen im amtlichen Gelände R, denn strassenbett.py macht den Boden
    unter den Bürgersteigen später eben"""
    h = lambda u: ndi.map_coordinates(R, [q[:, 1:] + n[:, 1:] * u - GEBIET[1], q[:, :1] + n[:, :1] * u - GEBIET[0]], order=1, mode='nearest')
    u = np.arange(0, KAPPE + 1.01, 0.1); a, b = h(-hw[:, None] * 0.8), h(hw[:, None] * 0.8); k = np.clip((b - a) / (1.6 * hw[:, None]), -0.05, 0.05)
    ab = np.abs(h(innen[:, None] + u) - b - k * (innen[:, None] + u - 0.8 * hw[:, None])) > STUFE
    w = np.where(ab.any(1), u[ab.argmax(1)], 9.0); return np.maximum(SCHMAL, ndi.minimum_filter1d(w, 3))


def neben_bruecken(R):
    """Streifen um die Straßenbrücken, in denen das Gelände mehr als 30 cm unter der Platte liegt"""
    if not os.path.exists(MUCH + 'wasser.json'): return Polygon()
    aus = []
    for b in lies(MUCH + 'wasser.json')['bruecken']:
        if b['art'] != 'strasse': continue
        p = Polygon(np.array(b['r']).reshape(-1, 2)); x0, z0, x1, z1 = p.buffer(2).bounds; X, Z = (v.ravel() for v in np.meshgrid(np.arange(x0, x1, 0.2) + 0.1, np.arange(z0, z1, 0.2) + 0.1))
        m = shapely.contains_xy(p.buffer(2), X, Z) & ~shapely.contains_xy(p, X, Z); X, Z = X[m], Z[m]; h = np.array([np.nan if v is None else v / 100 for v in b['h']]).reshape(-1, b['nx']); j, i = np.nonzero(~np.isnan(h))
        _, k = cKDTree(np.c_[i * 0.5 + b['x0'], j * 0.5 + b['z0']]).query(shapely.get_coordinates(shapely.line_interpolate_point(p.exterior, shapely.line_locate_point(p.exterior, shapely.points(X, Z)))))
        tief = h[j[k], i[k]] - ndi.map_coordinates(R, [Z - GEBIET[1], X - GEBIET[0]], order=1, mode='nearest') > 0.3
        if tief.any(): aus.append(unary_union([box(x - 0.11, z - 0.11, x + 0.11, z + 0.11) for x, z in zip(X[tief], Z[tief])]).buffer(0.3).buffer(-0.2).simplify(0.1).difference(p.buffer(0.02)))
    return unary_union(aus) if aus else Polygon()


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
        H.append((b, unary_union([make_valid(Polygon([(r[i], r[i + 1]) for i in range(0, len(r), 2)])) for r in b['g'] if len(r) > 5])))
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


def vorplaetze(zug, HF, steil):
    """Alles zwischen Fahrbahn und Hausfronten an den Straßen aus VORPLATZ; im Ortskern auch die Höfe dazwischen, soweit nicht steil"""
    gross = unary_union([g for g in HF.geoms if g.area > 30]); T = []
    for r in zug:
        s, q, t = lauf(r['l'], 0.5); hw = halb(r, s); w = hw[:, None] + np.arange(0, VOR_TIEF, 0.2)
        for sd in (-1, 1):
            n = np.stack([-t[:, 1], t[:, 0]], 1) * sd
            drin = shapely.contains_xy(gross, q[:, :1] + n[:, :1] * w, q[:, 1:] + n[:, 1:] * w)
            an = drin.any(1); front = np.where(an, w[np.arange(len(s)), drin.argmax(1)], 0.0); kern = (q[:, 0] > KERN[0]) & (q[:, 0] < KERN[1]); hof = np.zeros(len(s), bool)
            i = 0                                                                                        # Durchgänge, Höfe und einzelne Ecken: kurze Stücke, hinter denen das Haus weit zurückliegt
            while i < len(an):
                j = i + 1
                while j < len(an) and an[j] == an[i] and abs(front[j] - front[j - 1]) < 1.2: j += 1
                if an[i] and not kern[i] and ((j - i) * 0.5 < 2.0 or ((j - i) * 0.5 < 9.0 and (front - hw)[i:j].min() > 7.5)): front[i:j] = 0; an[i:j] = False
                i = j
            for ja, i, j in list(laeufe(an)):                                                          # Lücke zwischen zwei Häusern
                if ja or i == 0 or j == len(an) or s[j] - s[i - 1] > (KERN_LUECKE if kern[i] else VOR_LUECKE): continue
                front[i:j] = np.minimum(hw[i:j] + VOR_TIEF - 0.4, max(front[i - 1], front[j]) + KERN_HOF) if kern[i] else min(front[i - 1], front[j]); an[i:j] = True; hof[i:j] = s[j] - s[i - 1] > VOR_LUECKE
            i = 0                                                                                        # ein Stück je Hausfront
            while i < len(an):
                j = i + 1
                while j < len(an) and an[j] == an[i] and hof[j] == hof[i] and abs(front[j] - front[j - 1]) < 1.2: j += 1
                m = np.zeros(len(an), bool); m[i:min(len(an), j + 1)] = an[i]; m &= an
                g = streifen(s, q, t, sd, hw - 0.1, np.where(np.arange(len(an)) >= j, front[j - 1], front) + 0.35, m) if an[i] else None
                if g is not None and hof[i]: g = g.difference(steil).buffer(-0.7).buffer(0.7)                # breiter Hof: neben der Böschung keine schmalen Zungen
                if g is not None and not g.is_empty: T.append(g.buffer(0.03))
                i = j
    return T


def gaerten(flaeche):
    """Vorgärten mit Rasen in der Fläche: Pflanzen im Infrarotbild, breiter als 1,5 m, größer als 10 m², keine Baumkronen"""
    import wiesen
    from luftbild_putzen import quelle
    D = wiesen.daten(); haus = [b for b, _ in D['bauten']]; belag = [p for w in strassen() if w['w'] >= 2.9 for p in [w['l'].buffer(w['w'] / 2 + 1.8)]]; baeume = lies(MUCH, 'meta.json')['trees']; k, m, aus = 64, 80, []
    x0, z0, x1, z1 = flaeche.bounds
    for ix in range(math.floor(x0 / k), math.ceil(x1 / k)):
        for iz in range(math.floor(z0 / k), math.ceil(z1 / k)):
            a, b = ix * k - 8, iz * k - 8
            if not flaeche.intersects(box(a, b, a + m, b + m)): continue
            nd = wiesen.infrarot(a, b, m * 4); roh = np.asarray(quelle(a, b, a + m, b + m, 4)).astype(np.float32); hoch = wiesen.hoehenfenster(D['hoehe'], a, b, m, m * 4)
            da, dunkel = wiesen.im_schatten(roh, nd); g = (wiesen.weich(nd, 1.5) > 0.13) & (da > 0.5) & (hoch < 2.2)
            kr = Image.new('L', (m * 4, m * 4), 0); d = ImageDraw.Draw(kr)
            for t in baeume:
                R = t[3] * 1.15 + 0.6
                if a - R < t[0] < a + m + R and b - R < t[1] < b + m + R: d.ellipse([(t[0] - R - a) * 4, (t[1] - R - b) * 4, (t[0] + R - a) * 4, (t[1] + R - b) * 4], fill=1)
            kr = np.asarray(kr) > 0; zu = Image.new('L', (m * 4, m * 4), 0); d = ImageDraw.Draw(zu)
            for p in haus: d.polygon([((x - a) * 4, (z - b) * 4) for x, z in p], fill=1)
            for p in belag:
                if p.intersects(box(a, b, a + m, b + m)): d.polygon([((x - a) * 4, (z - b) * 4) for x, z in p.exterior.coords], fill=1)
            offen = (~kr & (np.asarray(zu) == 0)).astype(np.float32); um, dicht = wiesen.mittel(g[..., None].astype(np.float32), offen, 14)
            g = np.where(kr, (um[..., 0] > 0.5) & (dicht > 0.02), g)                                      # unter Bäumen: was ringsum zu sehen ist
            g = ndi.binary_closing(np.pad(g, 4), iterations=3)[4:-4, 4:-4]
            Z, X = np.mgrid[-3:4, -3:4]; g = ndi.binary_opening(g, Z * Z + X * X <= 10)
            for j in range(32, 32 + k * 4):                                                             # Bildzeilen als Streifen
                z = np.diff(np.r_[0, g[j, 32:32 + k * 4].astype(np.int8), 0]); an, ende = np.flatnonzero(z > 0), np.flatnonzero(z < 0)
                aus += [box(ix * k + u / 4, b + j / 4, ix * k + v / 4, b + (j + 1) / 4) for u, v in zip(an, ende)]
    g = unary_union(aus).buffer(0.3).buffer(-0.3)
    return unary_union([p.simplify(0.2) for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.area > 10]).buffer(0.15)


def ecken(ST, C, bucht, HF, neigung):
    """Fahrbahnen mit runden Ecken: überall ein wenig, an Kreuzungen so weit wie dort üblich, soweit kein Haus und keine Böschung im Weg ist"""
    rund = unary_union([C, bucht]).buffer(2.2, quad_segs=5).buffer(-2.2, quad_segs=5)
    arme = {}
    stufe = lambda r: 0 if r['hw'] in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') or '_link' in r['hw'] else 1 if r['hw'] in ('residential', 'unclassified', 'living_street', 'road') else 2
    for r in ST:
        if r['w'] < 2.9: continue
        for i, (k, p) in enumerate(zip(r['knoten'], r['roh'])): arme.setdefault(k, []).extend([(r, p)] * (1 if i in (0, len(r['roh']) - 1) else 2))
    dazu = []; basis = unary_union([C, bucht]); weg = HF.buffer(0.9); shapely.prepare(weg)
    for k in arme.values():
        st = sorted(stufe(r) for r, _ in k)
        if len(k) < 3 or any(r['kreis'] for r, _ in k): continue
        zweit = st[2]; R = ECKE[3] if zweit == 2 else ECKE[2] if st[0] == 1 else ECKE[1] if zweit == 1 else ECKE[0]; m = Point(k[0][1]); w = max(r['w'] for r, _ in k)
        um = unary_union([bahn(r) for r in {r['id']: r for r, _ in k}.values()] + [basis.intersection(m.buffer(w / 2 + 4))]).intersection(m.buffer(30)); kreis = m.buffer(w / 2 + 1.6 * R + 3)
        for f in (1, 0.75, 0.55):
            g = um.buffer(R * f, quad_segs=7).buffer(-R * f, quad_segs=7).intersection(kreis)
            if not weg.intersects(g.difference(rund)): break
        dazu.append(g)
    for k in KREISEL:
        m = Point(k['x'], k['z'])
        um = unary_union([m.buffer(k['r'], quad_segs=16)] + [bahn(r) for r in ST if r['w'] >= 4.6 and r['l'].distance(m) < k['r'] - 1]).intersection(m.buffer(45))
        dazu.append(um.buffer(9, quad_segs=10).buffer(-9, quad_segs=10).intersection(m.buffer(k['r'] + 14)))
    rund = unary_union([rund] + dazu).buffer(0)                                                                  # zwischen zwei verschieden hohen Straßen bleibt die Böschung
    return unary_union([basis] + [flach(p, neigung) for p in getattr(rund.difference(basis), 'geoms', []) if p.area > 0.3]).buffer(0.1).buffer(-0.1)


def flach(p, neigung):
    """Die Fläche ohne steile Stellen im amtlichen Gelände, mit glattem Rand"""
    a, b, c, e = p.buffer(1.5).bounds; X, Z = (v.ravel() for v in np.meshgrid(np.arange(a, c, 0.2) + 0.1, np.arange(b, e, 0.2) + 0.1)); m = shapely.contains_xy(p.buffer(1.5), X, Z); X, Z = X[m], Z[m]; m = ndi.map_coordinates(neigung, [Z - GEBIET[1], X - GEBIET[0]], order=1, mode='nearest') > ECKE_STEIL
    if not m.any(): return p
    return p.difference(unary_union([box(x - 0.11, z - 0.11, x + 0.11, z + 0.11) for x, z in zip(X[m], Z[m])]).buffer(1.3).buffer(-1).simplify(0.15)).buffer(-0.4).buffer(0.4).simplify(0.05)


def main():
    t0 = time.time()
    S = kataster(); ST = strassen(); HS = haeuser()
    x0, z0, x1, z1 = GRENZE; feld = box(*GRENZE)
    asph = {r['id']: bahn(r) for r in ST if r['w'] >= 2.9}
    ids = list(asph); idx = np.array(ids); baum = STRtree([asph[i] for i in ids]); shapely.prepare(S)
    C = unary_union(list(asph.values()))
    gehs, buchten, teer, stat, roh, enger = [], [], [], {}, gelaende_roh(), {}
    for r in ST:
        if r['hw'] in ('service', 'track') or r['kreis'] or not r['l'].intersects(feld): continue
        li, re = SEITEN.get(r['id'], angabe(r['t']))
        schnell = str(r['t'].get('maxspeed', '')) in ('70', '80', '100')
        if (schnell or not r['name']) and li is None and re is None: continue                         # Umgehung, Zubringer, Landstraße: nur mit Angabe
        s, q, t = lauf(r['l']); hw = halb(r, s)
        P = shapely.points(q); ip, ik = baum.query(P, predicate='dwithin', distance=1.2); fremd = np.zeros(len(q), bool); fremd[ip[idx[ik] != r['id']]] = True
        for sd, soll in ((-1, li), (1, re)):
            if soll is False: continue
            n = np.stack([-t[:, 1], t[:, 0]], 1) * sd
            innen = hw.copy()
            for seite, von, bis, br, ta in BUCHTEN.get(r['id'], []):
                if seite == sd:
                    m = (s >= von) & (s <= bis); innen[m] = hw[m] + br
                    buchten.append(streifen(s, q, t, sd, hw + ta - 0.05, innen, m))
                    if ta: teer.append(streifen(s, q, t, sd, hw - 0.05, hw + ta, m))
            w = innen[:, None] - 0.4 + np.arange(int(round((KAPPE + 0.8) / 0.1)) + 1) * 0.1                 # Abstand bis zur Grundstücksgrenze
            raus = ~shapely.contains_xy(S, q[:, :1] + n[:, :1] * w, q[:, 1:] + n[:, 1:] * w); raus[:, -1] = True
            rand = w[np.arange(len(s)), raus.argmax(1)]
            frei = rand - innen
            if soll is None:
                off = hw[:, None] + 0.25 + np.arange(8) * 0.15
                F = farbe(q[:, :1] + n[:, :1] * off, q[:, 1:] + n[:, 1:] * off)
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
            br = mittel(mittel(br, 9), 7, np.mean); platz = eben(q, n, hw, innen, roh); eng = an & (platz < br - 0.05)
            if eng.any(): br = mittel(ndi.minimum_filter1d(np.minimum(br, platz), 5), 5, np.mean); enger[r['name']] = enger.get(r['name'], 0) + int(eng.sum())
            g = streifen(s, q, t, sd, innen - 0.05, innen + br, an)
            if g is not None: gehs.append(g); stat[r['name']] = stat.get(r['name'], 0) + int(an.sum())
    bucht = unary_union([b for b in buchten if b is not None]); asphalt = unary_union([b for b in teer if b is not None])
    gehs += [Polygon(e) for e in EXTRA]
    HF = unary_union([g for _, g in HS]); wand = unary_union([m.buffer(1.45) for m in mauern()]).difference(KIRCHMAUER).union(neben_bruecken(gelaende_lesen()[0]))
    print(f'Streifen {time.time() - t0:.0f} s', flush=True)
    neigung = np.hypot(*np.gradient(ndi.gaussian_filter(roh, 0.8))); rund = ecken(ST, C, unary_union([bucht, asphalt]), HF, neigung)
    # um die Ecken und Kreisel herum geht der Bürgersteig mit, wo an einer der Straßen einer liegt
    gehs = [unary_union(gehs)]
    band = rund.buffer(1.7, quad_segs=6).difference(rund).difference(HF.buffer(0.02)); knick = rund.difference(unary_union([C, bucht, asphalt]).buffer(0.3))
    for p in (knick.geoms if hasattr(knick, 'geoms') else [knick]):
        if p.area < 0.3: continue
        b = band.intersection(p.buffer(1.9))
        for u in (b.geoms if hasattr(b, 'geoms') else [b]):
            if u.area > 1 and u.intersection(gehs[0]).area > 1.5: gehs.append(flach(u, neigung))
    for k in KREISEL: gehs.append(band.intersection(Point(k['x'], k['z']).buffer(k['r'] + 7)))
    print(f'Ecken {time.time() - t0:.0f} s', flush=True)
    G = unary_union(gehs).difference(rund).difference(HF.buffer(0.02)).difference(wand).difference(unary_union(FREIHALTEN)).intersection(feld)
    G = G.buffer(-0.4, join_style=2).buffer(0.4, join_style=2).difference(rund).buffer(0)
    # Vorplätze: bis 35 cm unter die Hauswand; wo der Bürgersteig vor einem Haus aussetzt, geht er mit Bordstein durch
    zug = zuege([r for r in ST if r['name'] in VORPLATZ and not r['kreis']]); steil = boeschungen(KERN[0], -80, KERN[1], -15)
    T = vorplaetze(zug, HF, steil); zu = unary_union([rund, wand, HF.buffer(-0.35)] + FREIHALTEN + OHNE_VORPLATZ); gruen = gaerten(unary_union(T)); V = []
    mitte = unary_union([r['l'].buffer(r['w'] / 2 + VOR_TIEF, cap_style=2) for r in zug]).intersection(box(KERN[0], -999, KERN[1], 999)).difference(unary_union(KERN_WIESE + [steil]))
    gruen = gruen.difference(mitte).union(unary_union(KERN_WIESE)); mitte = mitte.difference(unary_union(FREIHALTEN))
    for g in T:                                                                                                     # Vorgarten: gar kein Pflaster; sonst bleiben nur Beete und Rasen ab 10 m² frei
        frei = g.difference(zu).difference(G).difference(HF)
        if frei.area > 0.5 and frei.intersection(gruen).area < 0.4 * frei.area: V.append(g)
    V = unary_union(V).difference(gruen).difference(zu).intersection(feld)
    dazu = V.intersection(rund.buffer(1.5)).difference(G.buffer(0.02)).difference(HF.buffer(0.02)).buffer(-0.35, join_style=2).buffer(0.36, join_style=2)
    dazu = unary_union([p for p in (dazu.geoms if hasattr(dazu, 'geoms') else [dazu]) if p.area > 1.5 and p.distance(rund) < 0.1])
    G = G.union(dazu).buffer(0.17, join_style=2).buffer(-0.17, join_style=2).difference(wand).difference(rund).difference(HF.buffer(0.02)).buffer(0)
    V = V.difference(G.buffer(-0.04)).buffer(-0.25, join_style=2).buffer(0.25, join_style=2).difference(rund).buffer(0)
    V = unary_union([p for p in V.geoms if p.area > 1.0 and p.distance(G) < 0.1])
    V = V.buffer(0.1, join_style=2).buffer(-0.1, join_style=2).difference(unary_union([G.buffer(-0.04), rund, zu, gruen])).buffer(0)          # schmale Fugen zwischen Nachbarn schließen
    kirch = PLATZ.difference(unary_union([rund, HF.buffer(-0.35), G.buffer(-0.04)])); V = unary_union([V, kirch])
    zwickel = rund.difference(unary_union([C, bucht, asphalt]).buffer(0.06)); zwickel = unary_union([p for p in zwickel.geoms if p.area > 0.12]).buffer(0.14, join_style=2).intersection(rund)      # Asphalt in den Ecken und im Kreisel
    if os.path.exists(MUCH + 'wasser.json'):                                                                       # an Brücken (tools/much_bach.py) keine Ecken: daneben fällt das Gelände ins Bachbett
        platten = unary_union([Polygon(b['r'] if isinstance(b['r'][0], list) else list(zip(b['r'][::2], b['r'][1::2]))).buffer(2) for b in lies(MUCH + 'wasser.json')['bruecken']])
        zwickel = unary_union([p for p in (zwickel.geoms if hasattr(zwickel, 'geoms') else [zwickel]) if not p.intersects(platten)])
    asphalt = unary_union([asphalt, zwickel.difference(bucht)]).difference(C.buffer(-0.05)).intersection(feld); bucht = bucht.difference(C.buffer(-0.05)).difference(asphalt.buffer(-0.03)).difference(HF).intersection(feld)

    print(f'Vorplätze {time.time() - t0:.0f} s', flush=True)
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

    stufen = treppen(); G, V, asphalt = aussparen(G, stufen), aussparen(V, stufen), aussparen(asphalt, stufen.buffer(0.8, join_style=2))
    # in Stücke von 32 m schneiden (kleine Umrisse, schnell zu zeichnen), Kanten kennzeichnen
    linien = [(r['l'], r['l'].length) for r in ST if r['hw'] not in ('service', 'track')]; namen = [r['name'] for r in ST if r['hw'] not in ('service', 'track')]; LT = STRtree([l for l, _ in linien])
    rb = prep(rund.boundary.buffer(0.07)); rn = prep(rund.boundary.buffer(0.25)); R = 32; stuecke = []; platz = unary_union([Polygon(e) for e in EXTRA])
    hv = prep(unary_union([HF.buffer(0.05), G.buffer(0.06), rund.buffer(0.06)]))                                 # an Haus, Bürgersteig und Fahrbahn hat ein Vorplatz keine eigene Kante
    gv = prep(V.buffer(0.06)); aussen = G.boundary.difference(rund.boundary.buffer(0.12)).simplify(0.1)           # und der Bürgersteig keine an einem Vorplatz

    def zerlegen(g, art):
        ganz = list(g.geoms) if hasattr(g, 'geoms') else [g]; wo = STRtree(ganz)
        for ix in range(math.floor(x0 / R), math.ceil(x1 / R)):
            for iz in range(math.floor(z0 / R), math.ceil(z1 / R)):
                k = box(ix * R, iz * R, (ix + 1) * R, (iz + 1) * R); da = wo.query(k)
                if not len(da): continue
                t = unary_union([ganz[i].intersection(k) for i in da])
                klein = 0.6 if art != 2 else 0.05                                                       # Zwickel an Ecken sind schmal
                teile = [p for p in (t.geoms if hasattr(t, 'geoms') else [t]) if p.geom_type == 'Polygon' and p.area > klein]
                while teile:
                    p = teile.pop()
                    if p.interiors:                                                                     # Loch: durch seine Mitte schneiden
                        c = Polygon(p.interiors[0]).centroid
                        teile += [u for u in split(p, LineString([(c.x + 1e-4, -9999), (c.x, 9999)])).geoms if u.area > 0.3]; continue
                    p = p.simplify(0.05)
                    if p.is_empty or p.geom_type != 'Polygon' or p.area < klein: continue
                    r = [(round(a, 2), round(b, 2)) for a, b in p.exterior.coords[:-1]]
                    if len(r) < 3: continue
                    fl = ''; rest = hv if art == 3 else gv if art == 0 else None
                    for i in range(len(r)):
                        a, b = r[i], r[(i + 1) % len(r)]; m = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                        gitter = any(abs(a[c] - b[c]) < 0.02 and abs(a[c] / R - round(a[c] / R)) * R < 0.03 for c in (0, 1))
                        fl += '1' if art != 3 and not gitter and (rb.contains(m) or (art == 0 and math.hypot(a[0] - b[0], a[1] - b[1]) < 0.9 and rn.contains(m))) else '0' if gitter or (rest and rest.contains(m)) else '2'
                    c = p.representative_point(); nl = LT.nearest(c); l = linien[nl][0]; d = l.project(c); u, v = l.interpolate(max(0, d - 2)), l.interpolate(min(l.length, d + 2))
                    stuecke.append(dict(p=p, r=r, k=fl, d=round(math.atan2(v.y - u.y, v.x - u.x), 3), art=art, name='Hauptstraße' if p.intersection(platz).area > 0.4 * p.area else 'Kirchplatz' if p.intersection(kirch).area > 0.4 * p.area else namen[nl]))
    zerlegen(G, 0); zerlegen(bucht, 1); zerlegen(asphalt, 2); zerlegen(V, 3)
    for t in stuecke:
        if t['art'] != 3: continue
        k = aussen.intersection(t['p'].buffer(2.5)); t['n'] = []
        for l in (k.geoms if hasattr(k, 'geoms') else [k]):
            if l.geom_type != 'LineString' or l.length < 0.2: continue
            c = [(round(a, 2), round(b, 2)) for a, b in l.coords]; t['n'] += [[*c[i], *c[i + 1]] for i in range(len(c) - 1) if c[i] != c[i + 1]]
    print(f'zerlegt {time.time() - t0:.0f} s', flush=True)
    # Farbe je Stück: Median der hellen Bildpunkte (Schatten und Grün ausgenommen)
    for t in stuecke:
        if t['art'] == 2: t['c'] = None; continue
        a, b, c, e = t['p'].bounds; X, Z = np.meshgrid(np.arange(a, c, 0.3), np.arange(b, e, 0.3)); m = shapely.contains_xy(t['p'].buffer(-0.15), X.ravel(), Z.ravel())
        F = farbe(X.ravel()[m], Z.ravel()[m]) if m.any() else np.zeros((0, 3))
        if len(F):
            h = F.mean(1); gr = (F[:, 1] - (F[:, 0] + F[:, 2]) / 2) / (h + 1); F = F[(h > 95) & (h < 235) & (gr < 0.035)]
        t['c'] = [int(v) for v in np.median(F, 0)] if len(F) > (12 if t['art'] != 3 else 80) else None
    alle = [t['c'] for t in stuecke if t['c']]; std = [int(v) for v in np.median(np.array(alle), 0)]
    # je Straße eine Farbe, sonst wird der Bürgersteig ein Flickenteppich; nah an der üblichen
    je = {}
    for t in stuecke:
        if t['c'] and t['art'] != 2: je.setdefault((t['name'], t['art'] == 1), []).append(t['c'])
    for t in stuecke:
        f = je.get((t['name'], t['art'] == 1)); f = np.median(np.array(f), 0) if f and len(f) > 2 else np.array(std)
        t['c'] = [int(v) for v in np.clip(f, np.array(std) - 10, np.array(std) + 14)]
    zebra = []
    for x, z, lang in ZEBRA:
        r = min((r for r in ST if r['hw'] not in ('service', 'track')), key=lambda r: r['l'].distance(Point(x, z))); d = r['l'].project(Point(x, z)); a, b, c = (r['l'].interpolate(max(0, min(r['l'].length, d + v))) for v in (-1.5, 0, 1.5)); L = math.hypot(c.x - a.x, c.y - a.y)
        zebra.append([round(b.x, 2), round(b.y, 2), round((c.x - a.x) / L, 4), round((c.y - a.y) / L, 4), round(2 * float(halb(r, [d])[0]), 2), lang])
    kreisel = []
    for k in KREISEL:                                                                                               # Arme: Richtung nach außen, halbe Fahrbahnbreite
        m = Point(k['x'], k['z']); arm = []
        for r in ST:
            if r['w'] < 4.6 or r['l'].distance(m) > k['r'] - 1: continue
            s = r['l'].intersection(m.buffer(k['r'] + 1).boundary)
            for q in (s.geoms if hasattr(s, 'geoms') else [s]):
                if not q.is_empty: arm.append([round(math.atan2(q.y - k['z'], q.x - k['x']), 4), r['w'] / 2])
        kreisel.append(k | {'arme': sorted(arm)})
    aus = dict(quelle='tools/buergersteige_finden.py', strassen={str(r['id']): round(r['w'], 2) for r in ST if r['id'] in STRASSEN},
               verlauf={str(r['id']): [v for p in stellen(LineString(glaetten(r['roh'])), STRASSEN[r['id']]) for v in p] for r in ST if r['b']},
               geh=[dict(r=[round(v, 2) for p in t['r'] for v in p], k=t['k'], d=t['d'], c='%02x%02x%02x' % tuple(t['c'] or std)) | ({'b': t['art']} if t['art'] else {}) | ({'n': t['n']} if 'n' in t else {}) for t in stuecke],
               ab=[[round(a, 1), round(b, 1), round(c, 1)] for a, b, c in ab], leit=[list(l) for l in LEIT], zebra=zebra, kreisel=kreisel,
               kern=[[round(v, 1) for c in p.simplify(0.3).exterior.coords[:-1] for v in c] for p in (mitte.geoms if hasattr(mitte, 'geoms') else [mitte])])
    json.dump(aus, open(ZIEL, 'w', encoding='utf-8'), separators=(',', ':'))
    print(f"{len(stuecke)} Stücke, {G.area:.0f} m² Bürgersteig, {bucht.area:.0f} m² Buchten, {V.area:.0f} m² Vorplätze, {dazu.area:.0f} m² Lücken geschlossen, {len(ab)} Absenkungen, {os.path.getsize(ZIEL) // 1024} KB, übliche Farbe {std}")
    print('Zebra', zebra, 'Kreisel', kreisel, f'{time.time() - t0:.0f} s')
    print('Meter je Straße:', ', '.join(f'{k} {v}' for k, v in sorted(stat.items(), key=lambda e: -e[1])))
    print('davon schmaler wegen einer Böschung:', ', '.join(f'{k} {v}' for k, v in sorted(enger.items(), key=lambda e: -e[1])))
    if len(sys.argv) > 6:
        vorschau(sys.argv[1], *map(float, sys.argv[2:7]), aus)


def vorschau(datei, x0, z0, x1, z1, s, aus):
    X, Z = np.meshgrid(np.arange(x0, x1, 1 / s), np.arange(z0, z1, 1 / s)); im = Image.fromarray(farbe(X, Z).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA')
    q = lambda x, z: ((x - x0) * s, (z - z0) * s)
    for t in aus['geh']:
        r = t['r']; p = [q(r[i], r[i + 1]) for i in range(0, len(r), 2)]; d.polygon(p, fill={0: (80, 160, 255, 110), 3: (230, 60, 230, 90), 4: (60, 255, 60, 70)}.get(t.get('b', 0), (255, 160, 0, 110)))
        for i in range(len(p)):
            if t['k'][i] == '1': d.line([p[i], p[(i + 1) % len(p)]], fill=(255, 255, 255, 255), width=2)
    for x, z, w in aus['ab']: a, b = q(x, z); d.ellipse([a - 4, b - 4, a + 4, b + 4], fill=(255, 0, 0, 255))
    im.save(datei); print(datei, im.size)


if __name__ == '__main__':
    if sys.argv[1:2] == ['nur']: vorschau(sys.argv[2], *map(float, sys.argv[3:8]), lies(ZIEL))
    else: main()
