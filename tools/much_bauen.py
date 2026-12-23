#!/usr/bin/env python3
"""
Kartendaten für Much bauen: aus den Rohdaten (tools/much_holen.py) werden die Dateien, die das Spiel lädt.

    python tools/much_bauen.py gelaende    gelaende.bin (Höhen im 1-m-Raster, gepackt) und die Maße in meta.json
    python tools/much_bauen.py haeuser     buildings.json: vorhandene Häuser bleiben, wie sie sind, neue kommen dahinter
    python tools/much_bauen.py osm         assets/osm/much.json: vorhandene Wege bleiben, neue kommen dazu
    python tools/much_bauen.py baeume      Bäume in meta.json: vorhandene bleiben, neue aus Oberfläche minus Gelände
    python tools/much_bauen.py             alles nacheinander (rund eine Minute)
Danach die Bäche und Brücken (tools/much_bach.py: gräbt die Bachbetten ins Gelände), das Luftbild (tools/luftbild_putzen.py) und die Mess-Werkzeuge (anbaudaecher, gauben, kamine, buergersteige, fassaden).
In src/nrw-level.js danach MUCH_V hochzählen, sonst zeigt der Browser die alten Dateien.

Braucht numpy, scipy, pillow. Daten: Geobasis NRW, dl-de/zero-2-0; © OpenStreetMap-Mitwirkende, ODbL
"""
import glob, gzip, json, math, os, sys, time
import xml.etree.ElementTree as ET
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
from much_holen import E0, N0, GEBIET, MUCH, OSM, P, Q, ablegen, utm

BASIS = 215.7443077750405                             # Höhe der Kartenmitte über NHN = 0 im Spiel
ALT = 640                                             # in diesem Umkreis stehen die Bäume der ersten Karte (mit Hand nachgearbeitet)
lies = lambda f: json.load(open(f, encoding='utf-8'))
def schreib(f, d): ablegen(f, json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode())

def meta(**neu):
    m = lies(MUCH+'meta.json'); m.update(neu); schreib(MUCH+'meta.json', m); return m

_ECKE = (386000, 5642000)                             # Nordwestecke der zwölf 1-km-Kacheln
def mosaik(art):
    """1-m-Raster aller Kacheln eines Höhenmodells (dgm1 = Gelände, dom1 = Oberfläche mit Dächern und Kronen)"""
    a = np.full((3000, 4000), np.nan, 'f4')
    for f in sorted(glob.glob(Q+art+'/*.tif')):
        im = Image.open(f); x0, y0 = im.tag_v2[33922][3:5]; d = np.array(im, dtype='f4'); d[d < -1000] = np.nan
        c, r = int(round(x0-_ECKE[0])), int(round(_ECKE[1]-y0)); a[r:r+d.shape[0], c:c+d.shape[1]] = d
    assert not np.isnan(a).any(), 'Kacheln fehlen: python tools/much_holen.py hoehen'
    return a
def abtasten(a, x, z):
    c = E0+x-_ECKE[0]-0.5; r = _ECKE[1]-(N0-z)-0.5; c0 = np.floor(c).astype(int); r0 = np.floor(r).astype(int); fc = c-c0; fr = r-r0
    return (a[r0, c0]*(1-fc)+a[r0, c0+1]*fc)*(1-fr)+(a[r0+1, c0]*(1-fc)+a[r0+1, c0+1]*fc)*fr


def gelaende_roh():
    """Höhen des ganzen Gebiets, wie das Land sie gemessen hat: eine Zeile je z, eine Spalte je x (ganze Meter)"""
    x0, z0, x1, z1 = GEBIET; X, Z = np.meshgrid(np.arange(x0, x1+1), np.arange(z0, z1+1)); return abtasten(mosaik('dgm1'), X, Z)-BASIS
def gelaende_schreiben(H):
    """Gepackt wird die Abweichung vom Nachbarn links + oben − links oben, Vorzeichen eingefaltet, erst alle unteren, dann alle oberen
    Bytes, darüber gzip. Entpacken: gelaendeLesen in src/nrw-boden.js"""
    x0, z0, x1, z1 = GEBIET
    hmin = math.floor(H.min()*100)/100; q = np.round((H-hmin)*100).astype(int)
    d = q.copy(); d[1:, 1:] = q[1:, 1:]-q[1:, :-1]-q[:-1, 1:]+q[:-1, :-1]; d[0, 1:] = np.diff(q[0]); d[1:, 0] = np.diff(q[:, 0]); f = np.where(d >= 0, 2*d, -2*d-1)
    ablegen(MUCH+'gelaende.bin', gzip.compress((f & 255).astype('u1').tobytes()+(f >> 8).astype('u1').tobytes(), 9, mtime=0))
    meta(terrain={'file': 'gelaende.bin', 'x0': x0, 'z0': z0, 'nx': x1-x0+1, 'nz': z1-z0+1, 'step': 1, 'hmin': round(hmin, 2), 'scale': 0.01})
    print(f'Gelände {H.shape[1]} × {H.shape[0]} Punkte, {H.min():.1f} bis {H.max():.1f} m, {os.path.getsize(MUCH+"gelaende.bin")/1e6:.1f} MB')
def gelaende(): gelaende_schreiben(gelaende_roh())


def gelaende_lesen():
    """gelaende.bin → (Höhen, eine Zeile je z und eine Spalte je x, Maße aus meta.json); auch für die Mess-Werkzeuge"""
    t = lies(MUCH+'meta.json')['terrain']; n = t['nx']*t['nz']; b = np.frombuffer(gzip.decompress(open(MUCH+t['file'], 'rb').read()), 'u1').astype(int); f = b[:n]+256*b[n:]
    return np.where(f % 2, -(f+1)//2, f//2).reshape(t['nz'], t['nx']).cumsum(0).cumsum(1)*t['scale']+t['hmin'], t


BL, GM = '{http://www.opengis.net/citygml/building/1.0}', '{http://www.opengis.net/gml}'
def _lod2(pfad):
    aus = []
    for _, el in ET.iterparse(pfad):
        if el.tag != BL+'Building': continue
        b = {'id': el.get(GM+'id'), 'fn': el.findtext(BL+'function', ''), 'rt': int(el.findtext(BL+'roofType', '0') or 0), 'g': [], 'r': [], 'w': []}; ys = []
        for art, k in (('RoofSurface', 'r'), ('WallSurface', 'w'), ('GroundSurface', 'g')):
            for s in el.iter(BL+art):
                for pl in s.iter(GM+'posList'):
                    v = np.array(pl.text.split(), float).reshape(-1, 3)
                    if len(v) > 1 and np.allclose(v[0], v[-1]): v = v[:-1]
                    if len(v) < 3: continue
                    x, y, z = v[:, 0]-E0, v[:, 2]-BASIS, N0-v[:, 1]; ys += y.tolist()
                    b[k].append([round(float(t), 2) for q in (zip(x, z) if k == 'g' else zip(x, y, z)) for t in q])
        ort = {}
        for c in el.iter(): ort.setdefault(c.tag.rsplit('}', 1)[-1], (c.text or '').strip())
        st, nr = ort.get('ThoroughfareName'), ort.get('ThoroughfareNumber')
        if st and nr: b.update(addr=f'{st} {nr}', street=st, nr=nr)
        el.clear()
        if b['g'] and ys: b['y0'], b['y1'] = round(min(ys), 2), round(max(ys), 2); aus.append(b)
    return aus

def alle_haeuser():
    F = sorted(glob.glob(Q+'lod2/*.gml'), key=lambda f: -os.path.getsize(f)); aus = {}
    with Pool(4) as p:
        for t in p.imap(_lod2, F):
            for b in t: aus.setdefault(b['id'], b)
    return aus

def haeuser():
    da = lies(MUCH+'buildings.json')['b']; ids = {b['id'] for b in da}; x0, z0, x1, z1 = GEBIET; neu = []
    for b in alle_haeuser().values():
        g = np.array(b['g'][0]).reshape(-1, 2); x, z = (g.min(0)+g.max(0))/2
        if b['id'] not in ids and x0+4 < x < x1-4 and z0+4 < z < z1-4: neu.append((round(z/64), x, b))
    neu = [b for _, _, b in sorted(neu, key=lambda e: e[:2])]; schreib(MUCH+'buildings.json', {'b': da+neu})
    print(f'{len(da)} Häuser waren da, {len(neu)} neue, mit Hausnummer {sum(1 for b in da+neu if b.get("addr"))}, {os.path.getsize(MUCH+"buildings.json")/1e6:.1f} MB')


BEHALTEN = {'highway', 'area', 'service', 'tunnel', 'bridge', 'layer', 'surface', 'name', 'barrier', 'amenity', 'leisure', 'sport'}
def osm():
    """Alte Datei unverändert, dazu die Straßen, Wege, Parkplätze und Stützmauern des großen Gebiets. Was über den Rand hinausläuft, wird gekappt"""
    d = lies(OSM); gross = lies(Q+'osm_gross.json')['elements']; ids = {(e['type'], e['id']) for e in d['elements']}; x0, z0, x1, z1 = GEBIET; ort = {}
    for e in gross:
        if e['type'] == 'node': a, b = utm(e['lat'], e['lon']); ort[e['id']] = (a-E0, N0-b)
    im = lambda n: n in ort and x0-20 < ort[n][0] < x1+20 and z0-20 < ort[n][1] < z1+20
    punkte = {e['id']: e for e in gross if e['type'] == 'node'}; neu = []; noetig = set()
    for e in gross:
        t = e.get('tags') or {}
        if e['type'] != 'way' or ('way', e['id']) in ids or not any(im(n) for n in e['nodes']): continue
        if t.get('highway') in (None, 'proposed', 'construction', 'platform') and t.get('barrier') != 'retaining_wall' and t.get('amenity') != 'parking': continue
        neu.append({'type': 'way', 'id': e['id'], 'nodes': e['nodes'], 'tags': {k: v for k, v in t.items() if k in BEHALTEN}}); noetig |= set(e['nodes'])
    knoten = [{'type': 'node', 'id': n, 'lat': punkte[n]['lat'], 'lon': punkte[n]['lon']} for n in sorted(noetig) if ('node', n) not in ids and im(n)]
    d['elements'] = d['elements']+knoten+neu; d['gebiet'] = list(GEBIET); schreib(OSM, d)
    k = [e['id'] for e in gross if e['type'] == 'way' and (e.get('tags') or {}).get('junction') in ('roundabout', 'circular')]; da = {e['id'] for e in d['elements'] if e['type'] == 'way'}
    schreib(OSM.replace('.json', '_kreisel.json'), {'attribution': '© OpenStreetMap-Mitwirkende (ODbL)', 'ways': sorted(i for i in k if i in da)})
    print(f'{len(neu)} neue Wege, {len(knoten)} Punkte, {os.path.getsize(OSM)/1e6:.1f} MB')


def farbe_10cm(x, z, r):
    """Mittlere Farbe des 10-cm-Luftbilds im Umkreis r um jede Stelle"""
    aus = np.zeros((len(x), 3)); k = np.stack([np.floor(x/200), np.floor(z/200)], 1).astype(int); o = np.lexsort((k[:, 1], k[:, 0]))
    ab = np.flatnonzero(np.r_[True, (np.diff(k[o], axis=0) != 0).any(1)]) if len(o) else []
    for i, a in enumerate(ab):
        m = o[a:ab[i+1] if i+1 < len(ab) else len(o)]; ix, iz = k[m[0]]; b = Image.open(Q+f'luftbild_10cm/{ix}_{iz}.jpg').convert('RGB').resize((400, 400), Image.BOX); s = 2.0
        import scipy.ndimage as ndi
        w = max(1, int(round(r*2*s))); g = np.stack([ndi.uniform_filter(c, w, mode='nearest') for c in np.moveaxis(np.asarray(b, 'f4'), 2, 0)], -1)
        aus[m] = g[np.clip(((z[m]-iz*200)*s).astype(int), 0, 399), np.clip(((x[m]-ix*200)*s).astype(int), 0, 399)]
    return aus

def baeume():
    """Kronen = örtliche Gipfel von Oberfläche minus Gelände außerhalb von Gebäuden. Am Waldrand und im Ort steht jeder gefundene Baum,
    mitten im Wald nur so viele, dass sich die Kronen gerade schließen (sonst wären es für die Grafikkarte zu viele)."""
    from scipy import ndimage as ndi
    from scipy.spatial import cKDTree
    x0, z0, x1, z1 = GEBIET; c0 = int(np.floor(E0+x0-_ECKE[0])); r0 = int(np.floor(_ECKE[1]-(N0-z0))); W, HO = x1-x0, z1-z0
    V = (mosaik('dom1')-mosaik('dgm1'))[r0:r0+HO, c0:c0+W].copy(); fx = _ECKE[0]+c0+0.5-E0; fz = N0-(_ECKE[1]-r0-0.5)
    m = Image.new('L', (W, HO)); d = ImageDraw.Draw(m)
    for b in alle_haeuser().values():
        for g in b['g']: d.polygon([(g[i]-fx, g[i+1]-fz) for i in range(0, len(g), 2)], fill=1, outline=1)
    for a in lies(Q+'alkis_GebaeudeBauwerk.json'):
        for k, r in a['r']:
            if k == 'e' and len(r) > 2: d.polygon([(p[0]-fx, p[1]-fz) for p in r], fill=1, outline=1)
    V[ndi.binary_dilation(np.array(m) > 0, iterations=2)] = 0; V[V < 2] = 0
    dicht = ndi.uniform_filter((V > 5).astype('f4'), 31, mode='constant'); tief = ndi.distance_transform_edt(dicht > 0.55)            # tief = m im Wald
    i, k = [np.clip(np.round(o+np.arange(n)+0.5-f).astype(int), 0, m-1) for o, n, f, m in ((x0, x1-x0, fx, W), (z0, z1-z0, fz, HO))]; w = ((V > 2.5) & (tief > 4))[np.ix_(k, i)]
    np.save(Q+'wald.npy', w)                                                                                                     # Kronendach fürs Luftbild (luftbild_putzen.py)
    kand = np.argwhere((V >= ndi.maximum_filter(V, 7)) & (V > 3) & (ndi.uniform_filter((V > 2).astype('f4'), 5) >= 9/25-1e-6)); h = V[kand[:, 0], kand[:, 1]]
    o = np.argsort(-h, kind='stable'); kand, h = kand[o], h[o]; x, z = kand[:, 1]+fx, kand[:, 0]+fz; wald = tief[kand[:, 0], kand[:, 1]] > 10
    alt = [t for t in lies(MUCH+'meta.json')['trees'] if math.hypot(t[0], t[1]) <= ALT]; A = cKDTree(np.array([t[:2] for t in alt]))
    f = farbe_10cm(x, z, 1.0); grau = (f.max(1)-f.min(1) < 14) & (f.mean(1) > 95); hell = f.mean(1) > 165                             # Dächer, Lkw, Kies, Folien
    frei = (np.hypot(x, z) > ALT) & (A.query(np.c_[x, z])[0] > 3.5) & ~grau & ~hell & (np.minimum(h, 45) == h)
    neu = []; netz = {}
    for i in np.flatnonzero(frei):
        ab = max(3.0, 0.18*h[i]) if not wald[i] else max(6.5, 0.36*h[i]); kx, kz = int(x[i]//12), int(z[i]//12)
        if any((u-x[i])**2+(v-z[i])**2 < max(ab, w)**2 for a in (-1, 0, 1) for b in (-1, 0, 1) for u, v, w in netz.get((kx+a, kz+b), ())): continue
        r, c = kand[i]; weit = []
        for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):                                       # Kronenrand: Höhe unter 55 %
            k = 1
            while k < 9 and 0 <= r+dr*k < HO and 0 <= c+dc*k < W and V[r+dr*k, c+dc*k] >= 0.55*h[i]: k += 1
            weit.append(k*math.hypot(dr, dc))
        kr = float(np.clip(np.mean(weit), 1.2, 7.0))
        if wald[i]: kr = min(7.0, max(kr if kr < 6.9 else 0, 0.62*ab))
        netz.setdefault((kx, kz), []).append((x[i], z[i], ab if wald[i] else 0)); rgb = [int(v+0.5) for v in f[i]]
        neu.append([round(float(x[i]), 1), round(float(z[i]), 1), round(min(float(h[i]), 40), 1), round(float(kr), 1), rgb[0] << 16 | rgb[1] << 8 | rgb[2]])
    meta(trees=alt+neu); p = np.array([t[:2] for t in alt+neu]); T = cKDTree(p); n = [len(v) for v in T.query_ball_point(p[::20], 250)]
    print(f'{len(alt)} Bäume waren da, {len(neu)} neue ({len(kand)} Gipfel, {int((grau | hell).sum())} keine Pflanzen); im Umkreis von 250 m im Mittel {np.mean(n):.0f}, höchstens {max(n)}')


if __name__ == '__main__':
    for s in sys.argv[1:] or ['gelaende', 'haeuser', 'osm', 'baeume']:
        t0 = time.time(); globals()[s](); print(f'   {s}: {time.time()-t0:.0f} s', flush=True)
