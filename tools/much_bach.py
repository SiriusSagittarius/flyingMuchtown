#!/usr/bin/env python3
"""
Bäche, Teiche und Brücken in Much (Sven, 23.12.2026: „da fehlen die Brücken, eigentlich läuft da Wasser lang“).

Das Land rechnet Brücken aus seinem Geländemodell heraus. Im Spiel knickte deshalb jede Straße am Wahnbach und am Gibbinghauser
Bach bis ins Bachbett ab, und Wasser gab es keins. Dieses Werkzeug
- sucht zu jedem Bach aus OpenStreetMap die tiefste Rinne im Gelände, dazu die Wasserhöhe (fällt überall bachabwärts) und die Breite.
  Wo ein Damm im Weg liegt, fließt der Bach in ein Rohr und kommt dahinter wieder heraus
- gräbt Bachbetten und Teiche ein wenig ein, damit über dem Boden Platz für das Wasser ist
- spannt über jede Stelle, an der eine Straße oder ein Weg in den offenen Bach abknickt, eine Brücke von Ufer zu Ufer.

    python tools/much_bach.py                       gelaende.bin und wasser.json schreiben (rund eine halbe Minute)
    python tools/much_bach.py bild datei.jpg x,z …  dazu Lagepläne dieser Stellen (50 × 50 m), mit „trocken“ dahinter nur die Lagepläne
Danach MUCH_V in src/nrw-level.js hochzählen. Läuft immer vom amtlichen Gelände aus, also beliebig oft.

wasser.json (liest src/much-wasser.js), Maße in Spielkoordinaten:
    baeche    [{ n: Name, p: [x, z, y, halbe Breite, …], a, e: 1 = am Anfang / Ende ein Rohr }], bachabwärts, y = Wasserhöhe
    teiche    [{ n, y, r: [x, z, …] }], r reicht 0,7 m ins Ufer
    bruecken  [{ n, art: 'strasse' | 'steg', d: Dicke, r: Umriss [x, z, …], x0, z0, nx, h: Höhen in cm im 0,5-m-Raster (null = keine),
                 g: Geländer [[x, z, …], …], k: Kappen neben Fahrbahn und Gehweg [[x, z, …], …], w: Widerlager [[x, z, …], …],
                 frei: 1 = man kommt darunter durch }]
    baum      [x, z, …] Bäume aus meta.json, die im Wasser oder auf einer Brücke stünden
    haus      Kennungen der amtlichen Brückenplatten in buildings.json: die zeichnet das Spiel nicht mehr als Haus

Braucht numpy, scipy, shapely, pillow. Daten: Geobasis NRW, dl-de/zero-2-0; © OpenStreetMap-Mitwirkende, ODbL
"""
import json, math, os, sys, time
from collections import Counter, defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter1d, label, map_coordinates, maximum_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely import contains_xy
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import linemerge, unary_union
from luftbild_putzen import PATH_W, ROAD_W
from much_bauen import gelaende_roh, gelaende_schreiben, lies
from much_holen import E0, GEBIET, MUCH, N0, Q, ablegen, utm

X0, Z0, X1, Z1 = GEBIET
SCHRITT = 2.0                                         # m zwischen den Punkten eines Bachs
DAMM = 0.35                                           # so viel höher als das Wasser: hier ist der Bach im Rohr
HALB = {'Wahnbach': lambda b: 0.55+0.45*b, 'Gibbinghauser Bach': lambda b: 1.0, 'Hohrbach': lambda b: 0.8, 'Werschbach': lambda b: 0.8}   # halbe Breite (m), b = Breite laut OSM
WASSER_WEG = {'basin', 'reservoir', 'wastewater'}     # Becken: meist trocken oder überdacht

hoehe = lambda H, x, z: map_coordinates(H, [np.asarray(z, float)-Z0, np.asarray(x, float)-X0], order=1, mode='nearest')
rund = lambda v, n=2: [round(float(a), n) for a in np.asarray(v).ravel()]


# ---------------------------------------------------------------- Bäche
def osm_lesen():
    el = lies(Q+'osm_gross.json')['elements']; ort = {}
    for e in el:
        if e['type'] == 'node': a, b = utm(e['lat'], e['lon']); ort[e['id']] = (a-E0, N0-b)
    wege = [e for e in el if e['type'] == 'way']
    return wege, lambda w: np.array([ort[n] for n in w['nodes'] if n in ort])

def ketten(wege):
    """Wege eines Bachs von der Quelle abwärts aneinandergehängt; die großen Bäche zuerst, Zuflüsse enden an ihnen"""
    W = {w['id']: w for w in wege if (w.get('tags') or {}).get('waterway') in ('stream', 'river', 'ditch', 'drain')}
    name = lambda i: W[i]['tags'].get('name', ''); ab = defaultdict(list); an = Counter(w['nodes'][-1] for w in W.values())
    for w in W.values(): ab[w['nodes'][0]].append(w['id'])
    rang = {'Wahnbach': 0, 'Gibbinghauser Bach': 1, 'Hohrbach': 2}; da = set(); aus = []
    for q in sorted((i for i, w in W.items() if not an[w['nodes'][0]]), key=lambda i: rang.get(name(i), 3 if name(i) else 4)):
        k = []
        while q is not None and q not in da:
            da.add(q); k.append(W[q]); w = sorted((j for j in ab.get(W[q]['nodes'][-1], []) if j not in da), key=lambda j: name(j) != name(q)); q = w[0] if w else None
        if k: aus.append(k)
    return aus

def abtasten(p, st, *mit):
    """Linie in gleichen Schritten, mit = Werte je Punkt, die mitgenommen werden"""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.linspace(0, s[-1], max(2, int(round(s[-1]/st))+1))
    return np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 1), *(np.interp(t, s, m) for m in mit)

def fallend(y, w):
    """beste fallende Folge zu y mit den Gewichten w"""
    s = []
    for a, b in zip(y, w):
        s.append((a, b, 1))
        while len(s) > 1 and s[-2][0] < s[-1][0]:
            a2, b2, c2 = s.pop(); a1, b1, c1 = s.pop(); s.append(((a1*b1+a2*b2)/(b1+b2), b1+b2, c1+c2))
    return np.concatenate([np.full(c, a) for a, _, c in s])
def wasserhoehe(r):
    """fällt überall; Dämme (höher) zählen fast nicht, einzelne Löcher weniger"""
    f = fallend(r, np.ones(len(r)))
    for _ in range(12): e = r-f; f = fallend(r, np.where(e > 0.3, 0.02, np.where(e < -0.3, 0.3, 1.0)))
    return f

def rinne(H, p):
    """Verlauf im Gelände: billigster Weg durch die tiefen Zellen im Umkreis von 14 m um die OSM-Linie p (1 m je Punkt)"""
    x0, z0 = np.floor(p.min(0)).astype(int)-15; x1, z1 = np.ceil(p.max(0)).astype(int)+15
    x0, z0, x1, z1 = max(x0, X0), max(z0, Z0), min(x1, X1), min(z1, Z1); gx, gz = np.meshgrid(np.arange(x0, x1+1), np.arange(z0, z1+1))
    d, s = cKDTree(p).query(np.stack([gx.ravel(), gz.ravel()], 1), distance_upper_bound=14); da = np.flatnonzero(np.isfinite(d)); s, d = s[da], d[da]
    h = H[gz.ravel()[da]-Z0, gx.ravel()[da]-X0]; tief = np.full(len(p), np.inf)
    np.minimum.at(tief, s, np.where(d < 9, h, np.inf)); tief = np.where(np.isfinite(tief), tief, h.max())
    tief = np.array([tief[max(0, i-2):i+3].min() for i in range(len(p))]); w = wasserhoehe(tief)
    preis = 0.25+3*np.clip(h-w[s]-0.08, 0, 2.5)+0.015*d
    nr = np.full(gx.size, -1); nr[da] = np.arange(len(da)); nr = nr.reshape(gx.shape); I, J, C = [], [], []
    for dz, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = nr[:nr.shape[0]-dz, max(0, -dx):nr.shape[1]-max(0, dx)]; b = nr[dz:, max(0, dx):nr.shape[1]+min(0, dx)]; m = (a >= 0) & (b >= 0); a, b = a[m], b[m]
        I.append(a); J.append(b); C.append((preis[a]+preis[b])/2*math.hypot(dx, dz))
    I, J, C = map(np.concatenate, (I, J, C)); G = coo_matrix((np.r_[C, C], (np.r_[I, J], np.r_[J, I])), (len(da),)*2).tocsr()
    nah = lambda q: min(np.flatnonzero(np.hypot(gx.ravel()[da]-q[0], gz.ravel()[da]-q[1]) < 3.5), key=lambda i: h[i]+0.05*math.hypot(gx.ravel()[da[i]]-q[0], gz.ravel()[da[i]]-q[1]))
    a, e = nah(p[0]), nah(p[-1]); _, vor = dijkstra(G, indices=a, return_predecessors=True); k = [e]
    while k[-1] != a: k.append(vor[k[-1]])
    k = np.array(k[::-1]); q = np.stack([gx.ravel()[da[k]], gz.ravel()[da[k]]], 1).astype(float)
    if len(q) > 8: q = np.stack([gaussian_filter1d(q[:, i], 2.2, mode='nearest') for i in (0, 1)], 1)
    return abtasten(q, SCHRITT)[0]

def quer(p):
    """Richtung quer zur Linie (rechts der Fließrichtung), je Punkt"""
    d = np.gradient(p, axis=0); d = d/np.maximum(np.hypot(*d.T)[:, None], 1e-6); return np.stack([-d[:, 1], d[:, 0]], 1)

def baeche(H, wege, punkte, strassen, teiche):
    """→ [{ name, q: Punkte, y: Wasserhöhe, w: halbe Breite, zu: im Rohr oder in einem Teich }]"""
    aus = []
    for k in ketten(wege):
        p = np.concatenate([punkte(w)[:-1 if i+1 < len(k) else None] for i, w in enumerate(k)]); br = np.concatenate([np.full(len(punkte(w))-(i+1 < len(k)), float(w['tags'].get('width', 0) or 0)) for i, w in enumerate(k)])
        m = (p[:, 0] > X0+4) & (p[:, 0] < X1-4) & (p[:, 1] > Z0+4) & (p[:, 1] < Z1-4)
        if m.sum() < 2: continue
        a, b = np.flatnonzero(m)[[0, -1]]; p, br = abtasten(p[a:b+1], 1.0, br[a:b+1]); name = next((w['tags']['name'] for w in k if 'name' in w['tags']), '')
        if len(p) < 12: continue
        q = rinne(H, p); br = br[cKDTree(p).query(q)[1]]
        muendung = None                                           # ein Zufluss endet auf dem großen Bach, nicht daneben
        for o in aus:
            d, i = cKDTree(o['q']).query(q[-1])
            if d < 8 and (muendung is None or d < muendung[0]): muendung = (d, o['q'][i], o['y'][i])
        if muendung and muendung[0] > 0.3: q = abtasten(np.vstack([q[:-1], muendung[1]]), SCHRITT)[0]; br = np.resize(br, len(q))
        n = quer(q); t = np.arange(-5, 5.01, 0.25); f0 = wasserhoehe(hoehe(H, q[:, 0], q[:, 1])); h = hoehe(H, q[:, :1]+n[:, :1]*t, q[:, 1:]+n[:, 1:]*t)
        nass = h < f0[:, None]+0.22; mitte = len(t)//2; re = np.array([next((j for j in range(mitte, len(t)) if not z[j]), len(t)-1) for z in nass]); li = np.array([next((j for j in range(mitte, -1, -1) if not z[j]), 0) for z in nass])
        nenn = np.array([(HALB.get(name) or (lambda b: 0.45 if k[0]['tags']['waterway'] == 'ditch' else 0.55))(b) for b in br])
        glatt = lambda v, s: gaussian_filter1d(v, s, mode='nearest') if len(v) > 5 else v
        q = q+n*np.clip(glatt((t[re]+t[li])/2, 2), -0.6, 0.6)[:, None]; w = glatt(np.clip((t[re]-t[li])/2, 0.75*nenn, 1.3*nenn), 3)
        r = hoehe(H, q[:, 0], q[:, 1]); f = wasserhoehe(r); y = np.minimum.accumulate(glatt(f, 2))
        if muendung: y = np.maximum(y, muendung[2])                # nie tiefer als der Bach, in den er fließt
        zu = r-f > DAMM; g, m = label(zu)
        for i in range(1, m+1):                                    # kurze, niedrige Buckel ohne Weg darüber sind keine Dämme: durchgraben
            j = np.flatnonzero(g == i)
            if len(j) <= 4 and (r-f)[j].max() < 0.8 and strassen.distance(LineString(q[max(0, j[0]-1):j[-1]+2])) > 2: zu[j] = False
        im_teich = contains_xy(teiche, q[:, 0], q[:, 1]) if teiche else np.zeros(len(q), bool)
        aus.append(dict(name=name, q=q, y=y+0.05, w=w, zu=zu, teich=im_teich, damm=r-f))
    return aus

def offen(b):
    """zusammenhängende offene Stücke eines Bachs → (von, bis, Rohr am Anfang, Rohr am Ende)"""
    g, m = label(~(b['zu'] | b['teich']))
    for i in range(1, m+1):
        j = np.flatnonzero(g == i)
        if len(j) < 2: continue
        a, e = j[0], j[-1]+1; yield max(0, a-1), min(len(g), e+1), int(a > 0 and b['zu'][a-1]), int(e < len(g) and b['zu'][e])


# ---------------------------------------------------------------- Teiche
def teiche(H, wege, punkte):
    L = []
    for w in wege:
        t = w.get('tags') or {}
        if t.get('natural') == 'water' and t.get('water') not in WASSER_WEG and t.get('intermittent') != 'yes' and w['nodes'][0] == w['nodes'][-1]: L.append((t.get('name', ''), Polygon(punkte(w)).buffer(0)))
    for a in lies(Q+'alkis_Nutzung.json'):
        if a['a'].get('nutzart') == 'Stehendes Gewässer' and a['a'].get('bez') in ('Teich', 'See', 'Weiher'):
            p = Polygon(a['r'][0][1]).buffer(0)
            if not any(p.intersects(o) for _, o in L): L.append((a['a'].get('name') or '', p))
    aus = []
    for n, p in L:
        if p.geom_type != 'Polygon' or p.area < 12 or not (X0+4 < p.centroid.x < X1-4 and Z0+4 < p.centroid.y < Z1-4): continue
        x0, z0, x1, z1 = p.bounds; gx, gz = np.meshgrid(np.arange(math.floor(x0), math.ceil(x1)+1), np.arange(math.floor(z0), math.ceil(z1)+1)); m = contains_xy(p.buffer(-0.7), gx, gz)
        if m.sum() < 4: m = contains_xy(p, gx, gz)
        if not m.any(): continue
        h = H[np.clip(gz[m], Z0, Z1)-Z0, np.clip(gx[m], X0, X1)-X0]; unruhe = float(np.percentile(h, 90)-np.percentile(h, 10)); y = float(np.median(h))+0.03
        if unruhe > 0.6:                                         # der Umriss reicht den Hang hinauf: nur der ebene Teil ist Wasser, ohne einen solchen steht dort keins
            v, z = np.unique(np.round(h, 1), return_counts=True); y = float(v[np.convolve(z, [1, 1, 1], 'same').argmax()]); eben = np.abs(h-y) < 0.18
            if eben.mean() < 0.6: print(f'  kein Teich bei ({p.centroid.x:.0f}, {p.centroid.y:.0f}): Hang, {unruhe:.1f} m, eben {eben.mean():.0%}'); continue
            print(f'  Teich bei ({p.centroid.x:.0f}, {p.centroid.y:.0f}) reicht den Hang hinauf: {unruhe:.1f} m, eben {eben.mean():.0%}')
            p = p.intersection(unary_union([Point(a, b).buffer(0.8, quad_segs=2) for a, b in zip(gx[m][eben], gz[m][eben])]).buffer(1).buffer(-1)); p = max(getattr(p, 'geoms', [p]), key=lambda q: q.area); p = Polygon(p.exterior).simplify(0.3); y += 0.03
        aus.append(dict(name=n, p=p, y=y, unruhe=unruhe))
    return aus


# ---------------------------------------------------------------- Gelände
def graben(H, B, T):
    """Bachbetten und Teiche eintiefen; Ufer, die tiefer als das Wasser lägen, etwas anheben"""
    N = H.copy(); hoch = 0
    for b in B:
        for a, e, _, _ in offen(b):
            q, y, w = abtasten(b['q'][a:e], 0.3, b['y'][a:e], b['w'][a:e]); x0, z0 = np.floor(q.min(0)).astype(int)-5; x1, z1 = np.ceil(q.max(0)).astype(int)+5
            gx, gz = np.meshgrid(np.arange(max(x0, X0), min(x1, X1)+1), np.arange(max(z0, Z0), min(z1, Z1)+1)); d, i = cKDTree(q).query(np.stack([gx.ravel(), gz.ravel()], 1), distance_upper_bound=4.5)
            m = np.isfinite(d); d, i, k, j = d[m], i[m], gz.ravel()[m]-Z0, gx.ravel()[m]-X0; c = np.maximum(w[i], 0.8); tief = 0.24+0.17*w[i]
            bett = y[i]-tief*(1-0.5*np.minimum(d/c, 1)**2); innen = d <= c; ende = (i > 2) & (i < len(q)-3)          # nicht über das Ende hinaus in den Damm graben
            N[k[innen & ende], j[innen & ende]] = np.minimum(N[k, j], bett)[innen & ende]
            ufer = (d > c+0.3) & (d < c+1.7) & (N[k, j] < y[i]+0.07) & ende; hoch += int((ufer & (N[k, j] < y[i]-0.25)).sum()); N[k[ufer], j[ufer]] = (y[i]+0.07)[ufer]
    for t in T:
        p = t['p']; x0, z0, x1, z1 = p.bounds; gx, gz = np.meshgrid(np.arange(max(math.floor(x0)-3, X0), min(math.ceil(x1)+3, X1)+1), np.arange(max(math.floor(z0)-3, Z0), min(math.ceil(z1)+3, Z1)+1))
        rand = np.array([p.exterior.distance(Point(a, b)) for a, b in zip(gx.ravel(), gz.ravel())]).reshape(gx.shape); drin = contains_xy(p, gx, gz); K, J = gz-Z0, gx-X0
        nass = drin & (rand > 0.35); N[K[nass], J[nass]] = np.minimum(N[K, J], t['y']-0.2-0.5*np.minimum(rand/2.5, 1))[nass]
        ufer = ~drin & (rand < 1.6) & (N[K, J] < t['y']+0.06); hoch += int((ufer & (N[K, J] < t['y']-0.25)).sum()); N[K[ufer], J[ufer]] = t['y']+0.06
    return N, hoch


# ---------------------------------------------------------------- Brücken
R_BR = 0.5                                            # Raster der Brückenhöhen (m)
def strassennetz(wege, punkte):
    """[(Weg, Linie, gezeichnete Breite)] wie im Spiel, und die Flächen der Bürgersteige"""
    d = lies(MUCH+'buergersteige.json'); aus = []
    for w in wege:
        t = w.get('tags') or {}; b = d['strassen'].get(str(w['id'])) or ROAD_W.get(t.get('highway')) or PATH_W.get(t.get('highway'))
        if not b or t.get('tunnel') == 'yes' or t.get('area') == 'yes' or t['highway'] in ('steps', 'platform'): continue
        p = punkte(w)
        if len(p) > 1 and (p[:, 0] > X0).any() and (p[:, 0] < X1).any() and (p[:, 1] > Z0).any() and (p[:, 1] < Z1).any(): aus.append((w, LineString(p), b))
    return aus, [Polygon(np.array(g['r']).reshape(-1, 2)).buffer(0) for g in d['geh']]

def membran(H, x, z, K, frei):
    """Fläche wie ein gespanntes Tuch: in K gleich dem Gelände, in frei von dort aus gespannt und nie darunter"""
    h = hoehe(H, x, z); S = h.copy(); S[frei] = np.maximum(S[frei], np.median(h[K & ~frei]) if (K & ~frei).any() else h.max()); k = K.astype(float); n = sum(np.roll(k, v, a) for a in (0, 1) for v in (-1, 1)); n = np.maximum(n, 1)
    for _ in range(2500): m = sum(np.roll(S*k, v, a) for a in (0, 1) for v in (-1, 1))/n; S = np.where(frei, np.maximum(m, h), S)
    return S, h

def bruecke(H, netz, geh, b, i, w, breite, platte=None):
    """Brücke, wo der Weg w den Bach b bei Punkt i kreuzt. platte = amtlicher Umriss, wenn es ihn gibt"""
    t = (w[0].get('tags') or {}) if w else {}; strasse = breite >= 2.9; q = b['q']; c = Point(q[i]); R = 17 if strasse else 15; umkreis = c.buffer(R)
    # Fahrbahnen mit Gehwegen, am Rand ein schmaler Streifen für das Geländer
    F = []
    for v, l, br in netz:
        if (br >= 2.9) == strasse and l.distance(c) < 12 and (strasse or l.distance(w[1]) < 0.3): F.append(l.intersection(c.buffer(R+4)).buffer(br/2+0.35 if strasse else 1.0, cap_style='flat', join_style='round'))
    if strasse: F += [g.buffer(0.3) for g in geh if g.distance(c) < 12]
    if platte is not None: F.append(platte)
    linie = LineString(q[max(0, i-14):i+15]); f = unary_union(F).buffer(0.25).buffer(-0.25).intersection(umkreis)
    if strasse: f = f.union(f.intersection(linie.buffer(4)).convex_hull)      # die Gehwege hören in den amtlichen Flächen am Ufer auf: über dem Bach so breit wie dort
    f = max(getattr(f, 'geoms', [f]), key=lambda g: g.area if g.distance(c) < 3 else 0)
    if f.is_empty: return None
    x0, z0, x1, z1 = f.bounds; x0, z0 = math.floor(x0/R_BR)*R_BR-R_BR, math.floor(z0/R_BR)*R_BR-R_BR; gx, gz = np.meshgrid(np.arange(x0, x1+2*R_BR, R_BR), np.arange(z0, z1+2*R_BR, R_BR)); K = contains_xy(f.buffer(0.3), gx, gz)
    # je Ufer die Oberkante der Böschung: von der Bachmitte nach außen, bis es nicht mehr steil bergauf geht
    e, nr = cKDTree(np.array([linie.interpolate(s).coords[0] for s in np.arange(0, linie.length, 0.25)])).query(np.stack([gx.ravel(), gz.ravel()], 1)); P = np.array([linie.interpolate(s).coords[0] for s in np.arange(0, linie.length, 0.25)]); D = np.gradient(P, axis=0)[nr]; V = np.stack([gx.ravel(), gz.ravel()], 1)-P[nr]
    seite = np.sign(D[:, 0]*V[:, 1]-D[:, 1]*V[:, 0]); e = (e*seite).reshape(gx.shape); h = hoehe(H, gx, gz); frei = np.zeros(K.shape, bool); ufer = []
    for s in (-1, 1):
        pr = [(np.median(h[m]) if (m := K & (e*s >= a) & (e*s < a+0.5)).sum() > 1 else np.nan) for a in np.arange(0, R-2, 0.5)]; pr = np.array(pr); pr = np.where(np.isnan(pr), np.nanmax(pr) if not np.isnan(pr).all() else 0, pr)
        st = np.convolve(np.gradient(pr, 0.5), np.ones(3)/3, 'same'); oben = next((j for j in range(2, len(pr)-1) if st[j] < 0.13 and pr[j]-pr[0] > 0.5*(pr.max()-pr[0]) and pr[j]-pr[0] > 0.25), len(pr)-2); ufer.append((oben+0.5)*0.5+0.4)
        frei |= K & (e*s >= 0) & (e*s < ufer[-1])
    S, h = membran(H, gx, gz, K, frei); luft = np.where(K, S-h, 0); tiefe = float(luft.max())
    if tiefe < (0.35 if strasse else 0.6): return None
    ueber = K & (luft > 0.06); g, _ = label(ueber); m0 = g[np.unravel_index(np.argmax(np.where(np.hypot(gx-q[i][0], gz-q[i][1]) < 4, luft, -1)), g.shape)]
    if not m0: return None
    z = unary_union([Point(a, c_).buffer(0.75, quad_segs=2) for a, c_ in zip(gx[g == m0], gz[g == m0])]).convex_hull
    u = f.intersection(z.buffer(0.6)); u = max(getattr(u, 'geoms', [u]), key=lambda g_: g_.area); u = Polygon(u.exterior).simplify(0.06)
    if strasse: v = u.buffer(-0.7, join_style='mitre').buffer(0.7, join_style='mitre').intersection(u); u = Polygon(max(getattr(v, 'geoms', [v]), key=lambda g_: g_.area).exterior).simplify(0.06)
    d = 0.55 if strasse else 0.22
    # Geländer an den Längsseiten, wo es daneben hinuntergeht und keine Straße weiterführt
    r = np.array(u.exterior.coords); ring = LineString(r); L = ring.length; n = max(8, int(L/0.4)); pt = np.array([ring.interpolate(L*k/n).coords[0] for k in range(n)]); ri = quer(np.vstack([pt[-1:], pt, pt[:1]]))[1:-1]
    if contains_xy(u, *(pt[0]+ri[0]*0.2)): ri = -ri
    y = hoehe_raster(S, x0, z0, *pt.T); aussen = pt+ri*0.9; faellt = y-hoehe(H, *aussen.T) > (0.45 if strasse else 0.3); weiter = contains_xy(unary_union(F).intersection(umkreis).buffer(-0.15), *(pt+ri*0.5).T) | (np.hypot(*(pt-q[i]).T) > R-0.6)
    an = faellt & ~weiter
    if not an.any(): gel = []
    else:
        a0 = int(np.flatnonzero(~an)[0]) if (~an).any() else 0; an = np.roll(an, -a0); pk = np.roll(pt, -a0, 0); rk = np.roll(ri, -a0, 0); g2, m2 = label(an); gel = []
        for j in range(1, m2+1):
            k = np.flatnonzero(g2 == j); k = np.arange(max(0, k[0]-2), min(n, k[-1]+3))
            if len(k)*0.4 < 1.6: continue
            gel.append(np.array(LineString((pk-rk*0.14)[k]).simplify(0.08).coords))
    # Kappen: was neben Fahrbahn und Gehwegen von der Platte übrig ist, liegt so hoch wie der Gehweg
    kappen = []
    if strasse:
        rest = u.difference(unary_union([l.buffer(br/2) for _, l, br in netz if br >= 2.9 and l.distance(c) < R+8]+[g.buffer(0.02) for g in geh if g.distance(c) < R+8]))
        rest = rest.buffer(-0.08, join_style='mitre').buffer(0.08, join_style='mitre').intersection(u); kappen = [np.array(p.exterior.simplify(0.05).coords)[:-1] for p in getattr(rest, 'geoms', [rest]) if p.geom_type == 'Polygon' and p.area > 0.4]
    # Widerlager: Mauer, wo unter der Platte weniger als Kopfhöhe frei ist
    hoch = 1.7; auf = unary_union([Point(a, c_).buffer(0.4, quad_segs=2) for a, c_, l in zip(gx.ravel(), gz.ravel(), np.where(K, S-h-d, 0).ravel()) if l > hoch]) if (np.where(K, S-h-d, 0) > hoch).any() else Polygon()
    auf = auf.buffer(0.6).buffer(-0.6).intersection(u); auf = max(getattr(auf, 'geoms', [auf]), key=lambda g_: g_.area) if not auf.is_empty else auf; mauer = []
    durch = auf.geom_type == 'Polygon' and auf.area > 0.14*u.area and auf.distance(c) < 1.5
    if durch and strasse:                                        # quer unter der Platte, und an den Seiten von dort bis ans Ufer
        for kante in (auf.exterior.difference(u.exterior.buffer(0.06)), u.exterior.difference(auf.buffer(0.06))):
            kante = linemerge(kante) if kante.geom_type == 'MultiLineString' else kante
            mauer += [np.array(l.simplify(0.3).coords) for l in getattr(kante, 'geoms', [kante]) if l.length > 1.2]
    C = [None if not k else int(round(v*100)) for k, v in zip(maximum_filter(K, 3).ravel(), fortsetzen(S, K).ravel())]
    return dict(n=t.get('name') or (t.get('highway') or 'Brücke'), art='strasse' if strasse else 'steg', d=d, r=u, x0=x0, z0=z0, nx=gx.shape[1], h=C, S=S, K=K, g=gel, k=kappen, w=mauer, frei=int(bool(durch)), tiefe=tiefe, mitte=(float(q[i][0]), float(q[i][1])), ufer=ufer, breite=breite)

def fortsetzen(S, K):
    """Höhen eine Zelle über den Rand hinaus fortsetzen, damit am Umriss noch gemittelt werden kann"""
    _, (a, b) = distance_transform_edt(~K, return_indices=True); return S[a, b]
def hoehe_raster(S, x0, z0, x, z): return map_coordinates(S, [(np.asarray(z)-z0)/R_BR, (np.asarray(x)-x0)/R_BR], order=1, mode='nearest')

def bruecken(H, B, netz, geh):
    """Alle Stellen, an denen ein Weg den offenen Bach kreuzt und dabei abknickt, und die amtlichen Brückenplatten"""
    amt = [(b['id'], unary_union([Polygon(np.array(g).reshape(-1, 2)).buffer(0.02) for g in b['g'] if len(g) >= 6])) for b in lies(MUCH+'buildings.json')['b'] if str(b['fn']).startswith('53001')]; aus = []
    for b in B:
        for a, e, _, _ in offen(b):
            l = LineString(b['q'][a:e])
            for w in netz:
                if not w[1].intersects(l): continue
                x = w[1].intersection(l)
                for p in getattr(x, 'geoms', [x]):
                    if p.geom_type != 'Point' or any(math.dist(o['mitte'], (p.x, p.y)) < (9 if o['art'] == 'strasse' else 5) or o['r'].distance(p) < 0.5 for o in aus): continue
                    i = a+int(np.hypot(*(b['q'][a:e]-(p.x, p.y)).T).argmin())
                    if b['zu'][max(0, i-4):i+5].any(): continue                      # gleich daneben beginnt das Rohr: der Weg liegt auf dem Damm
                    pl = next(((n, g) for n, g in amt if g.distance(p) < 2), None); o = bruecke(H, netz, geh, b, i, w, w[2], pl and pl[1])
                    if o: aus.append(o)
    return aus, [n for n, _ in amt]                              # die übrigen Platten liegen auf Dämmen, auf denen die Straße ohnehin schon ist


# ---------------------------------------------------------------- Zusammenbauen
def rechnen():
    t0 = time.time(); H = gelaende_roh(); wege, punkte = osm_lesen(); netz, geh = strassennetz(wege, punkte); T = teiche(H, wege, punkte)
    B = baeche(H, wege, punkte, unary_union([l for _, l, _ in netz]), unary_union([t['p'] for t in T])); br, weg = bruecken(H, B, netz, geh); N, hoch = graben(H, B, T)
    print(f'{len(B)} Bäche, {sum(sum(e-a-1 for a, e, _, _ in offen(b)) for b in B)*SCHRITT/1000:.1f} km offen, {len(T)} Teiche, {len(br)} Brücken, Gelände an {int((np.abs(N-H) > 0.005).sum())} Punkten geändert, davon Ufer über 25 cm angehoben {hoch}; {time.time()-t0:.0f} s')
    return H, N, B, T, br, weg, netz

def schreiben(N, B, T, br, weg):
    baum = []; tb = [cKDTree(b['q']) for b in B]
    for x, z, *_ in lies(MUCH+'meta.json')['trees']:
        p = Point(x, z); im = any(t['p'].distance(p) < 0.4 for t in T) or any(o['r'].distance(p) < 0.6 for o in br)
        for b, t in zip(B, tb):
            if im: break
            d, i = t.query((x, z)); im = d < max(b['w'][i], 0.8)+0.5 and not b['zu'][i]
        if im: baum += rund((x, z))
    d = dict(baeche=[dict(n=b['name'], a=ra, e=re, p=rund(np.column_stack([b['q'], b['y'], b['w']])[a:e])) for b in B for a, e, ra, re in offen(b)],
             teiche=[dict(n=t['name'], y=round(t['y'], 2), r=rund(np.array(t['p'].buffer(0.7).simplify(0.2).exterior.coords)[:-1])) for t in T],
             bruecken=[dict(n=o['n'], art=o['art'], d=o['d'], r=rund(np.array(o['r'].exterior.coords)[:-1]), x0=o['x0'], z0=o['z0'], nx=o['nx'], h=o['h'], g=[rund(g) for g in o['g']], k=[rund(g) for g in o['k']], w=[rund(g) for g in o['w']], frei=o['frei']) for o in br], baum=baum, haus=weg)
    ablegen(MUCH+'wasser.json', json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()); gelaende_schreiben(N)
    print(f'wasser.json {os.path.getsize(MUCH+"wasser.json")/1e3:.0f} kB, {len(d["baeche"])} Bachstücke, {len(baum)//2} Bäume weg')


def bild(datei, orte, H, N, B, T, br, netz, R=25, G=560):
    """Lagepläne: neues Gelände mit Höhenlinien (0,5 m), Wasser, Rohre (lila), Brücken (weiß, Geländer rot, Widerlager schwarz)"""
    from PIL import Image, ImageDraw, ImageFont
    P = G/(2*R); F = ImageFont.truetype('arial.ttf', 12); sp = min(3, len(orte)); aus = Image.new('RGB', ((G+6)*sp, (G+6)*math.ceil(len(orte)/sp)), 'white')
    for nr, (cx, cz) in enumerate(orte):
        x0, z0 = cx-R, cz-R; px = lambda p: [((a[0]-x0)*P, (a[1]-z0)*P) for a in p]; g = (np.arange(G)+.5)/P; X, Z = np.meshgrid(x0+g, z0+g); h = hoehe(N, X, Z)
        b, a = np.gradient(h, 1/P); s = np.clip(0.72-0.3*a-0.3*b, 0.15, 1); t = (h-h.min())/(np.ptp(h)+1e-6); rgb = np.stack([120+110*t, 150+60*t, 110+40*t], -1)*s[..., None]
        rgb[(np.floor(h/0.5) != np.floor(np.roll(h, 1, 0)/0.5)) | (np.floor(h/0.5) != np.floor(np.roll(h, 1, 1)/0.5))] *= 0.6; im = Image.fromarray(rgb.clip(0, 255).astype('u1')); d = ImageDraw.Draw(im, 'RGBA'); rahmen = Point(cx, cz).buffer(R*1.6)
        for _, l, w in netz:
            if l.intersects(rahmen): d.line(px(l.coords), fill=(200, 60, 60, 80), width=max(1, round(w*P)))
        for t in T:
            if t['p'].intersects(rahmen): d.polygon(px(t['p'].exterior.coords), fill=(60, 120, 200, 150), outline=(0, 40, 160, 255)); d.text(px([t['p'].centroid.coords[0]])[0], f"{t['name']} {t['y']:.1f}", fill=(255, 255, 255, 255), font=F)
        for o in B:
            q = px(o['q'])
            for i in range(len(q)-1):
                if -60 < q[i][0] < G+60 and -60 < q[i][1] < G+60: d.line([q[i], q[i+1]], fill=(255, 0, 255, 255) if o['zu'][i] or o['zu'][i+1] else (50, 110, 230, 230), width=max(2, round(2*o['w'][i]*P)))
            for i in range(0, len(q), 6):
                if 0 < q[i][0] < G-30 and 0 < q[i][1] < G-10: d.text(q[i], f"{o['y'][i]:.1f}", fill=(255, 255, 255, 255), font=F)
        for o in br:
            if not o['r'].intersects(rahmen): continue
            d.polygon(px(o['r'].exterior.coords), fill=(255, 255, 255, 110), outline=(255, 255, 255, 255))
            for l in o['k']: d.polygon(px(l), fill=(255, 170, 0, 170))
            for l in o['g']: d.line(px(l), fill=(255, 0, 0, 255), width=3)
            for l in o['w']: d.line(px(l), fill=(0, 0, 0, 255), width=4)
            d.text(px([o['mitte']])[0], f"{o['n']} {o['tiefe']:.1f} m", fill=(0, 0, 0, 255), font=F)
        d.text((4, 4), f'({cx:.0f}, {cz:.0f})', fill=(255, 255, 0, 255), font=F); aus.paste(im, ((nr % sp)*(G+6), (nr//sp)*(G+6)))
    aus.save(datei, quality=90)


if __name__ == '__main__':
    H, N, B, T, br, weg, netz = rechnen()
    for t in T: print(f"  Teich {t['name'] or '–'} ({t['p'].centroid.x:.0f}, {t['p'].centroid.y:.0f}) {t['p'].area:.0f} m², Höhe {t['y']:.1f}, Gelände darin schwankt um {t['unruhe']:.2f} m")
    for o in br: print(f"  Brücke {o['n']} ({o['mitte'][0]:.0f}, {o['mitte'][1]:.0f}) {o['art']}, {o['tiefe']:.1f} m tief, {o['r'].area:.0f} m², Ufer {o['ufer'][0]:.1f}/{o['ufer'][1]:.1f} m, {len(o['g'])} Geländer, {len(o['w'])} Widerlager, {'frei darunter' if o['frei'] else 'zu niedrig'}")
    if len(sys.argv) > 3 and sys.argv[1] == 'bild': bild(sys.argv[2], [tuple(float(v) for v in a.split(',')) for a in sys.argv[3:] if ',' in a], H, N, B, T, br, netz)
    if 'trocken' not in sys.argv: schreiben(N, B, T, br, weg)
