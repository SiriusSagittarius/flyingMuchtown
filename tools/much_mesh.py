#!/usr/bin/env python3
"""
3D-Modell vom Land NRW (texturiertes Luftbild-Mesh, Befliegung 2025) für Much: Zugriff für die Mess-Werkzeuge
kamine_finden.py und fassaden_finden.py. Man sieht darauf Hauswände, Fenster, Farben und Schornsteine.

Die feinsten Kacheln mit Häusern (rund 1000 Stück, 400 MB) liegen in ../flying_aussortiert/mesh_much/ (kacheln.json = Liste). Fehlen sie,
lädt `python tools/much_mesh.py` sie neu: Das Paket hat 156 GB, geholt werden nur das Inhaltsverzeichnis (110 MB) und
die Kacheln, die Häuser berühren und noch nicht da sind (Dauer knapp zwei Minuten).

Daten: Geobasis NRW, 3D-Mesh NW, Datenlizenz Deutschland – Zero – 2.0 (freie Nutzung, auch automatisches Auslesen)
Spielkoordinaten wie in nrw-level.js: x = Ost − E0, y = Höhe − base, z = −(Nord − N0). Braucht numpy und pillow.
"""
import gzip, json, math, os, struct, sys, time
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from much_holen import GEBIET, MUCH, P, Q
ORDNER = os.path.normpath(P + '../flying_aussortiert/mesh_much').replace('\\', '/') + '/'
PAKET = 'Mesh_GM1451T345_nw_2025'
_m = json.load(open(MUCH + 'meta.json', encoding='utf-8')); E0, N0 = _m['utm32']; BASE = _m['base']


def holen():
    """Kachelliste und Kacheln vom Landesserver laden"""
    import nrw_mesh_fetch as F
    F.UA = {'User-Agent': 'map-data-client/1.0'}; os.makedirs(ORDNER, exist_ok=True); t0 = time.time()
    L = F.Slpk(PAKET, ORDNER + 'verzeichnis'); seiten = {}
    def seite(p):
        if p not in seiten: seiten[p] = json.loads(L.get(f'nodepages/{p}.json.gz'))['nodes']
    def trifft(n):
        c = n['obb']['center']; r = math.sqrt(sum(h*h for h in n['obb']['halfSize'])); x, z = c[0]-E0, N0-c[1]; x0, z0, x1, z1 = GEBIET
        return max(0, x0-x, x-x1)**2+max(0, z0-z, z-z1)**2 <= r*r
    ringe = [np.array(b['g'][0]).reshape(-1, 2) for b in json.load(open(MUCH + 'buildings.json', encoding='utf-8'))['b']]
    if os.path.exists(Q + 'alkis_GebaeudeBauwerk.json'): ringe += [np.array(r) for a in json.load(open(Q + 'alkis_GebaeudeBauwerk.json', encoding='utf-8')) for k, r in a['r'] if k == 'e']      # auch Neubauten, die im LoD2 fehlen
    bb = np.array([[*r.min(0), *r.max(0)] for r in ringe])
    with ThreadPoolExecutor(16) as ex:
        ebene, blatt = [0], []
        while ebene:
            list(ex.map(seite, sorted({i//64 for i in ebene}))); neu = []
            for i in ebene:
                n = seiten[i//64][i % 64]
                if not trifft(n): continue
                if 'mesh' in n and not n.get('children'): blatt.append(n)
                else: neu += n.get('children') or []
            ebene = neu
        K = []
        for n in blatt:
            c = n['obb']['center']; r = math.sqrt(sum(h*h for h in n['obb']['halfSize'])); x, z = c[0]-E0, -(c[1]-N0)
            if ((bb[:, 2] > x-r) & (bb[:, 0] < x+r) & (bb[:, 3] > z-r) & (bb[:, 1] < z+r)).any(): K.append({'r': n['mesh']['geometry']['resource'], 'c': c})
        def eins(k):
            for t in ('geometries/0.bin.gz', 'textures/0.jpg'):
                f = ORDNER + f"nodes__{k['r']}__" + t.replace('/', '__')
                if not os.path.exists(f):
                    off, cs, nl = L.idx[f"nodes/{k['r']}/{t}"]; h = L._range(off, off+30+nl+1024+cs); a, e = struct.unpack('<HH', h[26:30])
                    open(f + '.teil', 'wb').write(h[30+a+e:30+a+e+cs]); os.replace(f + '.teil', f)
        list(ex.map(eins, K))
    if os.path.exists(ORDNER + 'bbox.json'): os.remove(ORDNER + 'bbox.json')          # Umfänge aller Kacheln, wird neu gemessen
    json.dump(K, open(ORDNER + 'kacheln.json', 'w')); print(len(K), 'Kacheln', round(time.time()-t0), 's')


@lru_cache(maxsize=14)
def geo(r):
    b = gzip.decompress(open(ORDNER + f'nodes__{r}__geometries__0.bin.gz', 'rb').read()); vc = struct.unpack('<I', b[:4])[0]
    p = np.frombuffer(b, np.float32, vc*3, 8).reshape(-1, 3).astype(float); uv = np.frombuffer(b, np.float32, vc*2, 8+vc*12).reshape(-1, 3, 2).astype('f4'); c = _C[r]
    return np.stack([p[:, 0]+c[0]-E0, p[:, 2]+c[2]-BASE, -(p[:, 1]+c[1]-N0)], 1).astype('f4').reshape(-1, 3, 3), uv
@lru_cache(maxsize=14)
def tex(r): return np.asarray(Image.open(ORDNER + f'nodes__{r}__textures__0.jpg').convert('RGB'))

def _start():
    global KT, _C, _ids, _bb
    KT = json.load(open(ORDNER + 'kacheln.json')); _C = {k['r']: k['c'] for k in KT}; f = ORDNER + 'bbox.json'
    if os.path.exists(f): B = json.load(open(f))
    else:
        B = {str(k['r']): [float(v) for v in (*geo(k['r'])[0].reshape(-1, 3).min(0), *geo(k['r'])[0].reshape(-1, 3).max(0))] for k in KT}; json.dump(B, open(f, 'w'))
    _ids = [k['r'] for k in KT]; _bb = np.array([B[str(r)] for r in _ids])

def dreiecke(x0, x1, z0, z1):
    """Mesh-Dreiecke im Fenster: Ecken (n,3,3), Bildkoordinaten (n,3,2), Kachelnummer je Dreieck"""
    T, U, K = [], [], []
    for i in np.flatnonzero((_bb[:, 0] < x1) & (_bb[:, 3] > x0) & (_bb[:, 2] < z1) & (_bb[:, 5] > z0)):
        r = _ids[i]; g, u = geo(r); m = (g[:, :, 0].max(1) > x0) & (g[:, :, 0].min(1) < x1) & (g[:, :, 2].max(1) > z0) & (g[:, :, 2].min(1) < z1)
        if m.any(): T.append(g[m]); U.append(u[m]); K.append(np.full(m.sum(), r))
    if not T: return np.zeros((0, 3, 3)), np.zeros((0, 3, 2)), np.zeros(0, int)
    return np.concatenate(T), np.concatenate(U), np.concatenate(K)

def proben(T, U, K, abst, rng):
    """Punkte gleichmäßig auf den Dreiecken (alle abst Meter): Lage, Farbe, Normale"""
    if not len(T): return np.zeros((0, 3)), np.zeros((0, 3), np.uint8), np.zeros((0, 3))
    e1 = T[:, 1]-T[:, 0]; e2 = T[:, 2]-T[:, 0]; n = np.cross(e1, e2); fl = np.linalg.norm(n, axis=1)/2; k = np.maximum(1, np.ceil(fl/abst**2)).astype(int)
    i = np.repeat(np.arange(len(T)), k); a = rng.random((len(i), 2)); u = a.sum(1) > 1; a[u] = 1-a[u]
    p = T[i, 0]+e1[i]*a[:, :1]+e2[i]*a[:, 1:]; t = U[i, 0]*(1-a.sum(1))[:, None]+U[i, 1]*a[:, :1]+U[i, 2]*a[:, 1:]; c = np.zeros((len(i), 3), np.uint8); ki = K[i]
    for r in np.unique(ki):
        X = tex(int(r)); h, w = X.shape[:2]; m = ki == r; c[m] = X[np.clip((t[m, 1]*h).astype(int), 0, h-1), np.clip((t[m, 0]*w).astype(int), 0, w-1)]
    return p, c, (n/np.maximum(1e-9, 2*fl)[:, None])[i]


if __name__ == '__main__': holen()
if os.path.exists(ORDNER + 'kacheln.json'): _start()
