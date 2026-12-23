#!/usr/bin/env python3
"""
Rohdaten für die große Much-Karte vom Land NRW und aus OpenStreetMap holen → ../flying_aussortiert/much_quellen/

Das Gebiet (GEBIET) ist der Ausschnitt aus Svens Bild vom 23.12.2026 plus rund 130 m Rand: Gippenstein bis Berghausen,
Schmerbachstraße bis Im Grasgarten. Alle Werkzeuge für Much nehmen die Maße von hier.

    python tools/much_holen.py hoehen      Gelände und Oberfläche, 1-m-Raster (12 Kacheln je Art, 100 MB)
    python tools/much_holen.py luftbild    Luftbild 10 cm in Kacheln 200 × 200 m (rund 200 Stück, 130 MB)
    python tools/much_holen.py infrarot    dasselbe Luftbild in Infrarot, 25 cm (30 MB): daran erkennt luftbild_putzen.py Gras
    python tools/much_holen.py haeuser     amtliche 3D-Häuser LoD2 (12 Kacheln, 70 MB)
    python tools/much_holen.py kataster    ALKIS: Nutzung und Gebäudeumrisse
    python tools/much_holen.py osm         Straßen und Wege
    python tools/much_holen.py laser       Laserpunkte (12 Kacheln, 1,2 GB, danach nicht mehr nötig)
Was schon da ist, wird nicht noch einmal geladen. Die Schritte sind unabhängig und können gleichzeitig laufen.

Daten: Geobasis NRW, Datenlizenz Deutschland – Zero – 2.0; © OpenStreetMap-Mitwirkende, ODbL. Nur Standardbibliothek.
"""
import json, math, os, sys, time, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

P = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')).replace('\\', '/') + '/'
Q = os.path.normpath(P + '../flying_aussortiert/much_quellen').replace('\\', '/') + '/'
LASER = os.path.normpath(P + '../flying_aussortiert/laserdaten_much').replace('\\', '/') + '/'
MUCH = os.environ.get('MUCH_DATEN') or P + 'assets/nrw/much/'      # Kartendaten des Spiels; MUCH_DATEN = Probeordner beim Umbauen
OSM = os.environ.get('MUCH_OSM') or P + 'assets/osm/much.json'
E0, N0 = 387697.425321976, 5640473.493540946          # Mitte der Karte (50.904981, 7.402773) in UTM 32; im Spiel x = 0, z = 0
GEBIET = (-1216, -768, 2048, 1216)                    # x0, z0, x1, z1 in Spielkoordinaten (x = Osten, z = Süden), Vielfache von 64
SPIEL = (-1080, -600, 1900, 1065)                     # Spielfläche: der Bauzaun, wie BIG_BOUND.much in src/main.js
OGD = 'https://www.opengeodata.nrw.de/produkte/geobasis/'
KOPF = {'User-Agent': 'map-data-client/1.0'}


def holen(url, daten=None, zeit=120):
    for v in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=daten, headers=KOPF), timeout=zeit) as a: return a.read()
        except Exception:
            if v == 3: raise
            time.sleep(1+2*v)

def ablegen(pfad, daten):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    with open(pfad+'.teil', 'wb') as f: f.write(daten)
    os.replace(pfad+'.teil', pfad)

def kilometer():
    """1-km-Kacheln, die das Gebiet berühren"""
    x0, z0, x1, z1 = GEBIET
    return [(e, n) for e in range(int((E0+x0)//1000), int((E0+x1)//1000)+1) for n in range(int((N0-z1)//1000), int((N0-z0)//1000)+1)]

def kacheln(ordner, ziel, gleichzeitig=4):
    """Neuester Jahrgang jeder 1-km-Kachel eines Produkts"""
    namen = [f['name'] for d in json.loads(holen(OGD+ordner+'index.json')).get('datasets', []) for f in d.get('files', [])]; k = []
    for e, n in kilometer():
        da = sorted(x for x in namen if f'_{e}_{n}_1_' in x)
        if da: k.append(da[-1])
        else: print('keine Kachel', e, n)
    t = time.time()
    def eins(n):
        if not os.path.exists(ziel+n): ablegen(ziel+n, holen(OGD+ordner+n, zeit=600)); print(f'{n}  {os.path.getsize(ziel+n)/1e6:.0f} MB  {time.time()-t:.0f} s', flush=True)
    with ThreadPoolExecutor(gleichzeitig) as x: list(x.map(eins, k))
    return k


def hoehen():
    kacheln('hm/dgm1_tiff/dgm1_tiff/', Q+'dgm1/'); kacheln('hm/dom1_tiff/dom1_tiff/', Q+'dom1/')

def haeuser(): kacheln('3dg/lod2_gml/lod2_gml/', Q+'lod2/')

def laser(): kacheln('hm/3dm_l_las/3dm_l_las/', LASER, 3)

def luftbild(ebene='nw_dop_rgb', ordner='luftbild_10cm', punkte=2000):
    """Kachel ix_iz.jpg = x ab ix·200, z ab iz·200 (m), 2000 × 2000 Bildpunkte"""
    u = f'https://www.wms.nrw.de/geobasis/wms_nw_dop?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS={ebene}&STYLES=&CRS=EPSG:25832&FORMAT=image/jpeg&WIDTH={punkte}&HEIGHT={punkte}&BBOX='
    x0, z0, x1, z1 = GEBIET; t = time.time()
    def eins(k):
        f = Q+f'{ordner}/{k[0]}_{k[1]}.jpg'
        if os.path.exists(f) and os.path.getsize(f) > 5000: return 0
        e, n = E0+k[0]*200, N0-k[1]*200; d = holen(u+f'{e:.3f},{n-200:.3f},{e+200:.3f},{n:.3f}', zeit=60)
        if d[:2] != b'\xff\xd8': print('kein Bild', k, d[:120]); return 0
        ablegen(f, d); return 1
    K = [(ix, iz) for ix in range(math.floor(x0/200), math.ceil(x1/200)) for iz in range(math.floor(z0/200), math.ceil(z1/200))]
    with ThreadPoolExecutor(6) as x: print(sum(x.map(eins, K)), 'von', len(K), 'Bildern geladen', round(time.time()-t), 's')

def infrarot():
    """Farbinfrarot aus demselben Bildflug (rot = nahes Infrarot, grün = Rot, blau = Grün), 800 × 800 Bildpunkte je Kachel"""
    luftbild('nw_dop_cir', 'infrarot_25cm', 800)

def kataster():
    """ALKIS (WFS): je Objekt {a: Angaben, r: [[e = außen / i = innen, [[x, z], …]], …]} in Spielkoordinaten"""
    u = 'https://www.wfs.nrw.de/geobasis/wfs_nw_alkis_vereinfacht?SERVICE=WFS&REQUEST=GetFeature&VERSION=2.0.0&SRSNAME=urn:ogc:def:crs:EPSG::25832&COUNT=9000'
    x0, z0, x1, z1 = GEBIET; name = lambda e: e.tag.rsplit('}', 1)[-1]
    def teil(k):                                       # in zwei Hälften, damit keine Antwort an die Grenze von 9000 Objekten stößt
        art, xa, xb = k
        return art, holen(u+f'&TYPENAMES=ave:{art}&BBOX={E0+xa:.0f},{N0-z1:.0f},{E0+xb:.0f},{N0-z0:.0f},urn:ogc:def:crs:EPSG::25832', zeit=200)
    m = (x0+x1)/2; aus = {'Nutzung': {}, 'GebaeudeBauwerk': {}}
    with ThreadPoolExecutor(4) as x:
        for art, d in x.map(teil, [(a, *h) for a in aus for h in ((x0, m), (m, x1))]):
            zahl = 0
            for o in ET.fromstring(d).iter():
                if name(o) != art: continue
                a, r = {}, []; zahl += 1
                for c in o.iter():
                    if name(c) in ('exterior', 'interior'):
                        pkt = []
                        for q in c.iter():
                            if name(q) != 'posList': continue
                            v = [float(w) for w in q.text.split()]; k = [[round(v[i]-E0, 3), round(N0-v[i+1], 3)] for i in range(0, len(v)-1, 2)]; pkt += k if not pkt else k[1:]
                        r.append([name(c)[0], pkt])
                    elif len(c) == 0 and c.text and c.text.strip() and name(c) not in ('posList', 'identifier'): a[name(c)] = c.text.strip()
                if r: aus[art][a.get('oid') or json.dumps(r[0])] = {'a': a, 'r': r}
            if zahl >= 9000: print('Achtung: Antwort abgeschnitten', art)
    for art, o in aus.items(): ablegen(Q+f'alkis_{art}.json', json.dumps(list(o.values()), ensure_ascii=False, separators=(',', ':')).encode()); print(art, len(o))

def utm(lat, lon):
    """Breite, Länge → UTM 32 (Ost, Nord)"""
    a, f, k0 = 6378137.0, 1/298.257222101, 0.9996; e2 = f*(2-f); ep = e2/(1-e2); ph, la = math.radians(lat), math.radians(lon-9)
    n = a/math.sqrt(1-e2*math.sin(ph)**2); t = math.tan(ph)**2; c = ep*math.cos(ph)**2; l = math.cos(ph)*la
    m = a*((1-e2/4-3*e2**2/64-5*e2**3/256)*ph-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*ph)+(15*e2**2/256+45*e2**3/1024)*math.sin(4*ph)-(35*e2**3/3072)*math.sin(6*ph))
    return (k0*n*(l+(1-t+c)*l**3/6+(5-18*t+t*t+72*c-58*ep)*l**5/120)+500000,
            k0*(m+n*math.tan(ph)*(l*l/2+(5-t+9*c+4*c*c)*l**4/24+(61-58*t+t*t+600*c-330*ep)*l**6/720)))

def nach_grad(x, z):
    """Spielkoordinaten → Breite, Länge"""
    lat, lon = 50.904981, 7.402773
    for _ in range(4):
        e, n = utm(lat, lon); a, b = utm(lat+1e-5, lon), utm(lat, lon+1e-5); de, dn = E0+x-e, N0-z-n
        m = ((a[0]-e)/1e-5, (b[0]-e)/1e-5, (a[1]-n)/1e-5, (b[1]-n)/1e-5); d = m[0]*m[3]-m[1]*m[2]; lat += (de*m[3]-dn*m[1])/d; lon += (dn*m[0]-de*m[2])/d
    return lat, lon

def osm():
    """Alle Wege des Gebiets (OSM-API), in Vierteln, weil die Schnittstelle höchstens 50 000 Punkte je Abfrage liefert"""
    x0, z0, x1, z1 = GEBIET; E = {}
    for a, b in ((x0, (x0+x1)/2), ((x0+x1)/2, x1)):
        for c, d in ((z0, (z0+z1)/2), ((z0+z1)/2, z1)):
            g = [nach_grad(x, z) for x in (a, b) for z in (c, d)]; s, n = min(p[0] for p in g)-0.0003, max(p[0] for p in g)+0.0003; w, o = min(p[1] for p in g)-0.0004, max(p[1] for p in g)+0.0004
            for e in json.loads(holen(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={w:.6f},{s:.6f},{o:.6f},{n:.6f}', zeit=120))['elements']:
                e = {k: v for k, v in e.items() if k not in ('timestamp', 'version', 'changeset', 'user', 'uid')}; E[e['type'], e['id']] = e
    ablegen(Q+'osm_gross.json', json.dumps({'elements': list(E.values())}, ensure_ascii=False, separators=(',', ':')).encode()); print(len(E), 'Objekte')


if __name__ == '__main__':
    for schritt in sys.argv[1:] or ['hoehen', 'haeuser', 'luftbild', 'infrarot', 'kataster', 'osm']:
        t0 = time.time(); globals()[schritt](); print(schritt, 'fertig', round(time.time()-t0), 's', flush=True)
