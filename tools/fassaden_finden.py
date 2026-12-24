#!/usr/bin/env python3
"""
Fassaden für Much → assets/nrw/much/fassaden.json (gezeichnet von src/much-fassaden.js): je Haus Bauart (Putz, Schiefer, Fachwerk,
Ziegel, Klinker, Holz, Stein), Wandfarbe, Fenster, Haustür und Garagentore, dazu die Pfosten offener Dächer (Carports).

Gemessen wird am 3D-Modell vom Land NRW (tools/much_mesh.py, Befliegung 2025):
    python tools/fassaden_finden.py bilder      jede Wand als gerades Bild, 5 cm je Bildpunkt (5 min; nur was noch fehlt)
    python tools/fassaden_finden.py fenster     Rechtecke suchen, die sich von der Wand ringsum abheben (2 min)
    python tools/fassaden_finden.py farben      Wandfarbe je Geschoss, bezogen auf eine weiße Wand gleicher Himmelsrichtung (1 min)
    python tools/fassaden_finden.py fachwerk    dunkle Balken zählen (1 min); entschieden ist von Hand, siehe FACHWERK
    python tools/fassaden_finden.py liste       Regeln darüber (Reihen, Achsen, Lücken nach Muster ergänzen) und fassaden.json (3 min)
    python tools/fassaden_finden.py             alles nacheinander
    python tools/fassaden_finden.py bogen aus.png 12,45,99     Prüfbogen: oben Modell, darunter das Ergebnis (Nummern = Stelle in buildings.json)

Was im Modell gut zu sehen ist, wird übernommen. Was Bäume oder Schatten verdecken, ergänzen die Regeln so, wie es am selben Haus
üblich ist. Vorher müssen buergersteige_finden.py (Straßen) und die Häuser fertig sein. Zwischenergebnisse liegen in
../flying_aussortiert/much_quellen/zwischen/ (oder MUCH_ZWISCHEN) und dürfen gelöscht werden.
Häuser rund um Schulstraße 16 bis 20 sind von Hand gebaut und bekommen keinen Eintrag. Braucht numpy, scipy, shapely, pillow.
"""
import collections, json, math, os, pickle, random, re, sys, time, warnings, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from functools import lru_cache
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely import make_valid
from shapely.geometry import Point, Polygon, box
from shapely.ops import nearest_points, unary_union
from shapely.strtree import STRtree
import buergersteige_finden as BF
import much_mesh as M
from much_bauen import gelaende_lesen
from much_holen import GEBIET, MUCH, Q as QUELLEN, ablegen
warnings.simplefilter('ignore')

ZW = (os.environ.get('MUCH_ZWISCHEN') or QUELLEN+'zwischen').rstrip('/')+'/'
GEB = json.load(open(MUCH+'buildings.json', encoding='utf-8'))['b']
KERNE = 6
PX = 0.05                                             # Wandbilder: Meter je Bildpunkt
R10 = 0.10                                            # Raster zum Suchen und Setzen
PUTZ, SCHIEFER, FWERK, ZIEGEL, KLINKER, HOLZ, STEIN = range(7)      # wie BAUART in src/much-fassaden.js

# Fachwerkhäuser, im Modell nachgesehen (letzte acht Zeichen der Hausnummer im Kataster)
FACHWERK = {
    '1000Uq3x', '1000UqI7', '4Hp00026', '1000Ur2P', '1000Uq8c', '1000UrNF', '1000UrPs', '1000UrIJ', '1000UrN8', '1000Ur0i', '1000UqCp', '6Yq0000p',
    '5MZ0003T', '1000Ur6J', '1000UrUS', '1000UqRa', '1000UrWU', '1000UqcM', '1000UqX1', '1000UqZN', '1000Uq4T', '1000UrJd', '1000UrKV', '1000UqPO',
    '1000UrXj', '1000UqYX',
    # Zeithstraße 21, Bockemsweg 14 und 32, Marienfelder Straße 16, Bernsauelerberg 23, Reichenstein 1, Niederwahn 20 und 48, Hohr 4, Vogelsangen 1, drei Höfe
    '1000UqSh', '7W000010', '7W00006z', '7W0000C8', '9L0000H6', '1000UqpF', '9Gk0006F', '9Km000I7', '1000UqF6', '1000vvIB', '9Km000ID', '9Km000Nq', '1000UrQT',
}
FACHWERK_WAND = {'1000Uqtv', '1000UqWk', '1000UrBT', '1000Ur9w', '1000UqKP', '1000Uq5D', '1000UrA8',
                 '5j0000aE', '1000UqKD', '9Km000IR', '9Km000KT'}       # nur einzelne Wände, nach der Zählung
HOFSEITE = {'1000Uqav': (0, 1), '1000Uq9C': (0, -1), '1000Uq6G': (-1, 0)}     # Garagen: Richtung des Hofs, im Luftbild zu sehen
# standen 2025 eingerüstet oder im Rohbau: Fenster nach Regel statt nach dem 3D-Modell, Wände weiß
GERUEST = {'1EZ0000e', '1GN000Et', '1GN000F7', '1SB0004V', '1Sy0002q'}
GARAGEN = ('31001_2460', '31001_2465', '31001_2463'); OFFEN = ('51009_1610', '51009_1611')
kurz = lambda i: GEB[i]['id'][8:]
def gespeichert(name): return pickle.load(open(ZW+name+'.pkl', 'rb'))
def merken(name, d): ablegen(ZW+name+'.pkl', pickle.dumps(d))
def zufall(b, s=''): return random.Random(zlib.crc32((b['id']+s).encode()))
def umriss(b): return np.array(b['g'][0]).reshape(-1, 2)


# ---------------------------------------------------------------- Gelände und Dächer im Raster
@lru_cache(None)
def _gel(): h, t = gelaende_lesen(); return h.astype('f4'), t
def hoehe(x, z):
    """Geländehöhe (Spielkoordinaten)"""
    H, t = _gel(); fx = np.clip(np.asarray(x, float)-t['x0'], 0, t['nx']-1.001); fz = np.clip(np.asarray(z, float)-t['z0'], 0, t['nz']-1.001); i, j = fx.astype(int), fz.astype(int); a, b = fx-i, fz-j
    return (H[j, i]*(1-a)+H[j, i+1]*a)*(1-b)+(H[j+1, i]*(1-a)+H[j+1, i+1]*a)*b

DQ = 0.25
def daecher():
    """Höchste Dachhöhe über dem ganzen Ort, alle 25 cm, in cm: damit weiß jede Wand, was direkt vor ihr steht"""
    x0, z0, x1, z1 = GEBIET; W, H = int((x1-x0)/DQ), int((z1-z0)/DQ); A = np.full((H, W), -32000, np.int16)
    for b in GEB:
        for p in b['r']:
            q = np.array(p, float).reshape(-1, 3); n = newell(q)
            if abs(n[1]) < 0.05: continue
            i0, i1 = max(0, int((q[:, 0].min()-x0)/DQ)), min(W-1, int((q[:, 0].max()-x0)/DQ)+1); j0, j1 = max(0, int((q[:, 2].min()-z0)/DQ)), min(H-1, int((q[:, 2].max()-z0)/DQ)+1)
            if i1 <= i0 or j1 <= j0: continue
            X, Z = np.meshgrid(x0+(np.arange(i0, i1+1)+.5)*DQ, z0+(np.arange(j0, j1+1)+.5)*DQ); c = np.zeros(X.shape, bool); k = len(q)-1
            for t in range(len(q)):
                xi, zi, xj, zj = q[t, 0], q[t, 2], q[k, 0], q[k, 2]
                if zi != zj: c ^= ((zi > Z) != (zj > Z)) & (X < (xj-xi)*(Z-zi)/(zj-zi)+xi)
                k = t
            y = q[0, 1]-(n[0]*(X-q[0, 0])+n[2]*(Z-q[0, 2]))/n[1]; t = A[j0:j1+1, i0:i1+1]; t[c] = np.maximum(t[c], np.clip(np.round(y[c]*100), -31000, 31000).astype(np.int16))
    os.makedirs(ZW, exist_ok=True); np.save(ZW+'dach.npy', A)
@lru_cache(None)
def _dach(): return np.load(ZW+'dach.npy', mmap_mode='r')
def dach(x, z):
    A = _dach(); v = A[np.clip(((np.asarray(z)-GEBIET[1])/DQ).astype(int), 0, A.shape[0]-1), np.clip(((np.asarray(x)-GEBIET[0])/DQ).astype(int), 0, A.shape[1]-1)]
    return np.where(v < -31500, -999., v/100.)


# ---------------------------------------------------------------- Wände: Gruppen wie im Spiel und gerade Bilder
def newell(q):
    n = np.zeros(3); L = len(q)
    for i in range(L):
        a, c = q[i], q[(i+1) % L]
        n += ((a[1]-c[1])*(a[2]+c[2]), (a[2]-c[2])*(a[0]+c[0]), (a[0]-c[0])*(a[1]+c[1]))
    return n/(np.linalg.norm(n) or 1)
def drin(x, z, ring):
    c = False; n = len(ring)//2; j = n-1
    for i in range(n):
        xi, zi, xj, zj = ring[2*i], ring[2*i+1], ring[2*j], ring[2*j+1]
        if (zi > z) != (zj > z) and x < (xj-xi)*(z-zi)/(zj-zi)+xi: c = not c
        j = i
    return c
def gruppen(b):
    """Wandstücke zu Ebenen zusammenfassen, genau wie wandGruppen in src/nrw-level.js (die Nummern stehen in fassaden.json)"""
    G = []
    for p in b['w']:
        q = np.array(p, float).reshape(-1, 3); n = newell(q); hl = math.hypot(n[0], n[2])
        if hl <= 0.4: continue
        m = q.mean(0); dx, dz = n[0]/hl*0.3, n[2]/hl*0.3
        if any(drin(m[0]+dx, m[2]+dz, r) for r in b['g']) and not any(drin(m[0]-dx, m[2]-dz, r) for r in b['g']): n = -n
        nx, nz = n[0]/hl, n[2]/hl; off = m[0]*nx+m[2]*nz; g = None
        for k in G:
            if k['nx']*nx+k['nz']*nz >= 0.985 and abs(k['off']-off) <= 0.35 and abs(m[0]*k['nx']+m[2]*k['nz']-k['off']) <= 0.35:      # zweimal: fern vom Nullpunkt täuscht off bei leicht verdrehten Wänden
                ub = q[:, 0]*k['nz']-q[:, 2]*k['nx']
                if any(max(ub.min(), (t[:, 0]*k['nz']-t[:, 2]*k['nx']).min()) <= min(ub.max(), (t[:, 0]*k['nz']-t[:, 2]*k['nx']).max())+1.2 for t in k['p']): g = k; break
        if g is None: g = {'nx': nx, 'nz': nz, 'off': off, 'p': []}; G.append(g)
        g['p'].append(q)
    for g in G:
        u = np.concatenate([q[:, 0]*g['nz']-q[:, 2]*g['nx'] for q in g['p']]); y = np.concatenate([q[:, 1] for q in g['p']])
        g.update(u0=float(u.min()), u1=float(u.max()), y0=float(y.min()), y1=float(y.max()))
    return G
def entzerren(b, rng):
    """Jede Wand von vorn: Farbe und Abstand des Modells von der Wandebene (im = Bild, d = Abstand, yo = Höhe der Oberkante)"""
    G = gruppen(b); r = np.concatenate([np.array(g) for g in b['g']]).reshape(-1, 2); a = r.min(0)-1.9; e = r.max(0)+1.9
    T, U, K = M.dreiecke(a[0], e[0], a[1], e[1])
    if len(T):
        n = np.cross(T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]); l = np.linalg.norm(n, axis=1); m = (l > 1e-7) & (np.abs(n[:, 1]) < 0.93*l); T, U, K = T[m], U[m], K[m]
    P, C, N = M.proben(T, U, K, 0.04, rng); raus = []
    for g in G:
        nx, nz = g['nx'], g['nz']; w = g['u1']-g['u0']; h = g['y1']-g['y0']
        if w < 0.8 or h < 1.2: raus.append(None); continue
        W = int(math.ceil(w/PX)); H = int(math.ceil((h+0.5)/PX)); yo = g['y1']+0.25                    # oben und unten 25 cm Luft
        im = np.zeros((H, W, 3), np.uint8); dt = np.full((H, W), -99., 'f4')
        if len(P):
            d = P[:, 0]*nx+P[:, 2]*nz-g['off']; f = N[:, 0]*nx+N[:, 2]*nz; m = (d > -0.9) & (d < 1.7) & (f > 0.45)
            u = P[m, 0]*nz-P[m, 2]*nx; ix = ((u-g['u0'])/PX).astype(int); iy = ((yo-P[m, 1])/PX).astype(int); ok = (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H) & (u >= g['u0'])
            ix, iy, dd, cc = ix[ok], iy[ok], d[m][ok], C[m][ok]; o = np.argsort(dd); im[iy[o], ix[o]] = cc[o]; dt[iy[o], ix[o]] = dd[o]
        for _ in range(3):                                                                               # kleine Löcher zwischen den Messpunkten füllen
            leer = dt < -9
            if not leer.any() or leer.all(): break
            voll = ~leer; s = np.zeros((H, W, 3), 'f4'); k = np.zeros((H, W), 'f4'); sd = np.zeros((H, W), 'f4')
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                v = np.roll(voll, (dy, dx), (0, 1)); s += np.roll(im, (dy, dx), (0, 1))*v[:, :, None]; sd += np.where(v, np.roll(dt, (dy, dx), (0, 1)), 0); k += v
            z = leer & (k >= 2); im[z] = (s[z]/k[z][:, None]).astype(np.uint8); dt[z] = sd[z]/k[z]
        raus.append({'im': im, 'd': dt, 'yo': yo})
    return G, raus
def _bilder(L):
    for i in L:
        G, R = entzerren(GEB[i], np.random.default_rng(zlib.crc32(GEB[i]['id'].encode())))
        for g in G: g['p'] = [q.tolist() for q in g['p']]
        ablegen(ZW+f'waende/{i}.pkl', pickle.dumps((G, [None if r is None else {'im': zlib.compress(r['im'].tobytes(), 1), 'd': zlib.compress((np.clip(r['d'], -1, 1.9)*60).astype(np.int8).tobytes(), 1), 's': r['im'].shape[:2], 'yo': r['yo']} for r in R])))
    return len(L)
def bilder():
    c = np.array([umriss(b).mean(0) for b in GEB]); o = [int(i) for i in np.lexsort((c[:, 0]//60, c[:, 1]//120)) if not os.path.exists(ZW+f'waende/{i}.pkl')]      # Nachbarn zusammen: dieselben Modellkacheln
    with Pool(KERNE) as p: n = sum(p.imap_unordered(_bilder, [o[k:k+40] for k in range(0, len(o), 40)]))
    print(n, 'Häuser neu entzerrt,', len(GEB)-n, 'waren da')
def lade(i):
    G, R = pickle.load(open(ZW+f'waende/{i}.pkl', 'rb'))
    for r in R:
        if r: H, W = r['s']; r['im'] = np.frombuffer(zlib.decompress(r['im']), np.uint8).reshape(H, W, 3); r['d'] = np.frombuffer(zlib.decompress(r['d']), np.int8).reshape(H, W).astype('f4')/60
    return G, R


# ---------------------------------------------------------------- Fenster suchen
_WEISS = [(155, 166, 173), (163, 173, 181), (184, 190, 194), (227, 229, 228), (246, 247, 248), (249, 250, 250), (246, 247, 250), (247, 248, 250), (245, 247, 249), (242, 244, 247), (245, 246, 250), (244, 245, 248),
          (243, 244, 246), (230, 231, 232), (205, 207, 209), (150, 165, 176), (157, 164, 169), (163, 171, 176), (165, 172, 177), (152, 162, 168), (163, 171, 175), (166, 174, 178), (159, 171, 179), (161, 172, 180), (155, 166, 173)]
def weiss(az):
    """So hell ist eine weiße Wand je Himmelsrichtung im Modell (alle 15°, Sonne aus 125°), an weißen Häusern gemessen"""
    return np.array([np.interp(az % 360, np.arange(25)*15, [w[k] for w in _WEISS]) for k in range(3)])
def azimut(g): return math.degrees(math.atan2(g['nx'], -g['nz'])) % 360
def maske(g, r):
    """Bildpunkte innerhalb der Wandstücke"""
    H, W = r['im'].shape[:2]; m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
    for q in g['p']: d.polygon([((a[0]*g['nz']-a[2]*g['nx']-g['u0'])/PX, (r['yo']-a[1])/PX) for a in q], fill=1)
    return np.asarray(m) > 0
def halb(a):
    H, W = a.shape[:2]; a = a[:H//2*2, :W//2*2]; return a.reshape(H//2, 2, W//2, 2, *a.shape[2:])
def klein(g, r):
    """Wand auf 10 cm verkleinert: Farbe bezogen auf Weiß, zu sehen?, gehört zur Wand?, Abstand"""
    P = maske(g, r); s = (r['d'] > -0.95); sh = halb(s).astype(float); n = sh.sum((1, 3))
    C = (halb(r['im']).astype(float)*sh[..., None]).sum((1, 3))/np.maximum(n, 1)[..., None]; D = (halb(r['d'])*sh).sum((1, 3))/np.maximum(n, 1)
    return C/weiss(azimut(g)), n >= 2, halb(P).mean((1, 3)) > 0.5, D
GROESSEN = [(w, h) for w in (0.6, 0.8, 1.0, 1.3, 1.6, 2.0, 2.5, 3.2) for h in (0.6, 0.9, 1.2, 1.5, 2.1)]
def suche(g, r):
    """Kästen (links, unten, Breite, Höhe, Kontrast, schwächste Seite, Abstand, hell − Wand), beste zuerst"""
    C, V0, P, D = klein(g, r); H, W = P.shape; sicht = V0 & P
    if sicht.sum() < 200 or W < 12 or H < 14: return []
    L = np.where(sicht, C@(.3, .59, .11), np.nan); med = np.nanmedian(L); dunkel = med < 0.42
    bg = nd.gaussian_filter(nd.percentile_filter(np.where(sicht, L, med), 50 if dunkel else 66, size=(21, 33), mode='nearest'), 2)
    A = (bg-np.where(sicht, L, bg))/np.maximum(bg, 0.12); A = np.clip(-A, -0.2, 1)*0.6+np.clip(A, 0, 1)*0.6 if dunkel else np.clip(A, -0.3, 0.8)
    A = np.where(sicht, A, 0); s = np.nanstd(A[sicht]); alle = []; rw = 3; feld = {'r': np.pad(A, 20), 'v': np.pad(sicht.astype(float), 20), 'p': np.pad(P.astype(float), 20)}; st = {}
    def m(wer, h, w, dy=0, dx=0):
        if (wer, h, w) not in st: st[wer, h, w] = nd.uniform_filter(feld[wer], (h, w), mode='constant')
        return st[wer, h, w][20-dy:20-dy+H, 20-dx:20-dx+W]
    for w, h in GROESSEN:
        bw, bh = int(round(w/R10)), int(round(h/R10))
        if bw+2 > W or bh+2 > H: continue
        hh, ww = max(3, int(bh*.8)), max(3, int(bw*.8)); vi = m('v', bh, bw); inn = m('r', bh, bw)/np.maximum(vi, 1e-3); dx = (bw+rw+1)//2; dy = (bh+rw+1)//2; kon = []; unb = np.zeros((H, W))
        for oy, ox, a, b in ((0, dx, hh, rw), (0, -dx, hh, rw), (dy, 0, rw, ww), (-dy, 0, rw, ww)):
            v2 = m('v', a, b, oy, ox); weg = v2 < 0.45; kon.append(np.where(weg, np.nan, inn-m('r', a, b, oy, ox)/np.maximum(v2, 1e-3))); unb += weg
        kon = np.stack(kon); mn = np.nanmin(kon, 0); c = np.nanmean(kon, 0)
        ok = (m('p', bh+1, bw+1) > 0.985) & (vi > 0.8) & (unb <= 1) & np.isfinite(c) & (mn > 0.4*c) & (c > max(0.055, 0.5*s)); sc = np.where(ok, (0.5*c+0.5*mn)*(w*h)**0.28, -1)
        for y, x in zip(*np.nonzero((sc == nd.maximum_filter(sc, size=(5, 5))) & ok)): alle.append((sc[y, x], c[y, x], mn[y, x], x-bw/2+.5*(bw % 2 == 1), y-bh/2+.5*(bh % 2 == 1), bw, bh))
    alle.sort(key=lambda t: -t[0]); aus = []
    for a in alle:
        x, y, bw, bh = a[3:7]
        if any(x < b[3]+b[5]+1.5 and x+bw > b[3]-1.5 and y < b[4]+b[6]+1.5 and y+bh > b[4]-1.5 for b in aus): continue
        aus.append(a)
        if len(aus) >= 40: break
    if aus: gut = np.median([a[1] for a in aus[:6]]); aus = [a for a in aus if a[1] > 0.4*gut]
    K = []
    for _, c, mn, x, y, bw, bh in aus:
        y0, x0 = max(0, int(y)), max(0, int(x)); t = sicht[y0:y0+bh, x0:x0+bw]; dd = D[y0:y0+bh, x0:x0+bw][t]
        K.append((x*R10, r['yo']-(y+bh)*R10, bw*R10, bh*R10, float(c), float(mn), float(np.median(dd)) if len(dd) else 0., float(np.nanmean(L[y0:y0+bh, x0:x0+bw])-np.nanmean(bg[y0:y0+bh, x0:x0+bw]))))
    return K
HAUS = lambda i: GEB[i]['fn'].startswith(('31001', '53001'))
def _fenster(k):
    aus = {}
    for i in range(k, len(GEB), 48):
        if HAUS(i): G, R = lade(i); aus[i] = [None if r is None or g['u1']-g['u0'] < 1.6 else suche(g, r) for g, r in zip(G, R)]
    return aus
def fenster():
    aus = {}
    with Pool(KERNE) as p:
        for a in p.imap_unordered(_fenster, range(48)): aus.update(a)
    merken('fenster', aus); print(len(aus), 'Häuser,', sum(len(w) for h in aus.values() for w in h if w), 'Kästen')
@lru_cache(None)
def FUND(): return gespeichert('fenster')


# ---------------------------------------------------------------- Geschosse, Wandfarben, Bauart
def wandlage(g):
    """Gelände 0,6 m vor der Wand, alle 0,5 m"""
    u = np.arange(g['u0']+0.25, g['u1'], 0.5) if g['u1']-g['u0'] > 0.6 else np.array([(g['u0']+g['u1'])/2])
    return u-g['u0'], hoehe(u*g['nz']+(g['off']+0.6)*g['nx'], -u*g['nx']+(g['off']+0.6)*g['nz'])
def traufe(G):
    """Oberkante der längsten waagrecht endenden Wände, bei Giebeln die beiden Traufpunkte"""
    K = []
    for g in G:
        for q in g['p']:
            q = np.array(q); u = q[:, 0]*g['nz']-q[:, 2]*g['nx']; ob = np.sort(q[:, 1])[::-1]; w = u.max()-u.min()
            if len(q) == 4 and w > 2: K.append((w, ob[0]) if abs(ob[0]-ob[1]) < 0.15 else (w*0.3, min(ob[0], ob[1])))
            elif len(q) >= 5 and w > 3: K.append((w*0.6, min(q[u < u.min()+.05][:, 1].max(), q[u > u.max()-.05][:, 1].max())))
    if not K: return None
    K = np.array(K); K = K[np.argsort(K[:, 1])]; c = np.cumsum(K[:, 0]); return float(K[np.searchsorted(c, c[-1]/2), 1])
def geschosse(i, G, wd):
    """Fußboden im Erdgeschoss F0 und Geschosshöhe hs, die am besten zu den gefundenen Fenstern, zum Gelände und zur Traufe passen"""
    b = GEB[i]; T = [wandlage(g)[1] for g in G if g['u1']-g['u0'] > 1.5]
    if not T: return None
    T = np.concatenate(T); tm = float(np.percentile(T, 85)); tr = traufe(G); K = []
    if tr is None: tr = b['y1']-1
    for k in wd:
        for x, y, w, h, c, mn, d, hell in k or []:
            if 0.6 <= w <= 2.6 and 0.7 <= h <= 1.7 and hell < 0.05: K.append((y+h/2-0.35*max(0, d), min(0.3, mn)*min(1.2, w*h)))
    K = np.array(K).reshape(-1, 2); best = None
    for hs in (2.45, 2.6, 2.75, 2.9):
        for F0 in np.arange(tm-0.9, tm+1.0, 0.08):
            r = (K[:, 0]-F0-1.5)/hs if len(K) else np.zeros(0); r = (r-np.round(r))*hs; s = (K[:, 1]*np.exp(-(r/0.28)**2)).sum()/max(0.6, K[:, 1].sum()) if len(K) else 0
            t = (tr-F0) % hs; t = min(abs(t-0.15), abs(t-hs-0.15), abs(t-0.8)*0.7)
            s = s*1.6-0.35*((F0-(tm+0.15))/0.5)**2-0.5*(t/0.5)**2-0.10*abs(hs-2.75)/0.15
            if best is None or s > best[0]: best = (s, float(F0), hs)
    return {'F0': best[1], 'hs': best[2], 'traufe': tr}

def lab(c):
    c = np.clip(np.asarray(c, float), 0, 1.05); l = np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4); X = l@np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]])/np.array([.9505, 1, 1.089])
    f = np.where(X > .008856, np.cbrt(X), 7.787*X+16/116); return np.stack([116*f[..., 1]-16, 500*(f[..., 0]-f[..., 1]), 200*(f[..., 1]-f[..., 2])], -1)
def wandton(p):
    """Farbe der Wand selbst: hellste Häufung mit mindestens gut einem Viertel der Bildpunkte (Fenster, Läden und Schatten sind dunkler)"""
    L = p@(.3, .59, .11); h = np.histogram(L, np.arange(0, 1.33, 0.04))[0].astype(float); m = np.convolve(h, np.ones(5), 'same')/len(L); best = None
    for k in range(len(m)-1, -1, -1):
        if m[k] >= 0.27 and m[k] >= m[max(0, k-2):k+3].max()-1e-9: best = k; break
    if best is None: best = int(m.argmax())
    q = np.abs(L-0.04*(best+.5)) < 0.10; return np.median(p[q], 0)
def _farben(i):
    G, R = lade(i); wd = FUND().get(i) or [None]*len(G); S0 = geschosse(i, G, wd); aus = []
    if S0 is None: return i, None
    for k, (g, r) in enumerate(zip(G, R)):
        if r is None or g['u1']-g['u0'] < 1.8: aus.append(None); continue
        C, V, P, D = klein(g, r); H, W = P.shape; y = r['yo']-(np.arange(H)+.5)*R10; ok = V & P; az = azimut(g)
        for x, yy, w, h, *_ in wd[k] or []:                                                           # Fenster ausnehmen
            x0, x1 = int(x/R10)-1, int((x+w)/R10)+2; o, u = int((r['yo']-yy-h)/R10)-1, int((r['yo']-yy)/R10)+2; ok[max(0, o):u, max(0, x0):x1] = False
        ok &= ~((C[..., 1] > C[..., 0]*1.06) & (C[..., 1] > C[..., 2]*1.10))                           # Grünes davor
        tu, th = wandlage(g); boden = np.interp((np.arange(W)+.5)*R10, tu, th); ok &= (y[:, None] > boden[None, :]+0.9)
        oben = np.where(P.any(0), r['yo']-P.argmax(0)*R10, 0); ok &= (y[:, None] < oben[None, :]-0.35); zs = {}       # Traufe, Ortgang
        for n in range(-2, 7):
            a = S0['F0']+n*S0['hs']; m = ok & (y[:, None] > a+0.15) & (y[:, None] < a+S0['hs']-0.15)
            if m.sum() > 90: zs[n] = (int(m.sum()), wandton(C[m]))
        m = ok & (y[:, None] > S0['traufe']+0.25)
        if m.sum() > 90 and g['y1']-S0['traufe'] > 1.2: zs['g'] = (int(m.sum()), wandton(C[m]))
        aus.append({'sonne': 45 <= az <= 200, 'z': zs, 'sicht': float((V & P).sum()/max(1, P.sum()))})
    return i, {'s': S0, 'w': aus}
def farben():
    with Pool(KERNE) as p: A = dict(p.imap_unordered(_farben, [i for i in range(len(GEB)) if HAUS(i)], 20))
    merken('farben', A); print(len(A), 'Häuser')
@lru_cache(None)
def TON(): return gespeichert('farben')
def messwerte(i):
    """Farben je Geschoss mit Gewicht (Fläche, Sonnenseite, Sicht)"""
    t = TON().get(i)
    if not t: return None
    s = t['s']; Z = {}
    for w in t['w']:
        for n, (a, c) in w['z'].items() if w else ():
            if n != 'g' and (n < 0 or s['F0']+(n+0.6)*s['hs'] > s['traufe']+0.3): continue
            Z.setdefault(n, []).append((a*(1.0 if w['sonne'] else 0.4)*min(1, w['sicht']*1.5)*(0.35 if n == 0 else 1), *c))
    return Z, s
def tonwert(L):
    """gewichteter Median der Farben und Summe der Gewichte"""
    L = np.array(L); w = L[:, 0]; aus = []
    for k in (1, 2, 3): o = np.argsort(L[:, k]); c = np.cumsum(w[o]); aus.append(L[o[np.searchsorted(c, c[-1]/2)], k])
    return np.array(aus), w.sum()
def hexe(c): return '#%02x%02x%02x' % tuple(int(round(max(0, min(1, v))*250)) for v in c)
def art_von(c):
    """Bauart nach der Farbe (0..1 bezogen auf Weiß)"""
    L, a, bb = lab(c); C = math.hypot(a, bb)
    if L >= 64: return PUTZ
    if a > 8.5 and bb > 6 and 28 < L < 64: return ZIEGEL
    if bb > 17 and a > 3 and L > 45: return KLINKER
    if L < 50: return HOLZ if (bb > 6.5 and a > 1.5 and C > 8) else SCHIEFER
    return PUTZ
def ton(c, m):
    """Farbe für das Spiel: fast weiße Wände werden sauber weiß, das Blaugrau vom Schattenlicht fällt weg"""
    c = np.clip(np.asarray(c, float), 0, 1); L, a, b = lab(c)
    if b < 0 and math.hypot(a, b) < 11 and m != SCHIEFER: g = float(c@(.3, .59, .11)); c = g+(c-g)*0.15; L, a, b = lab(c)
    if m == PUTZ:
        if L > 84 and math.hypot(a, b) < 4.5: return '#fbfaf6' if b > 1.5 else '#fafafa'
        c = np.clip(c*1.03+0.01, 0, 1)
    return hexe(c)
def bauart(i):
    """m = (Bauart, Farbe) der Wände, o = Verkleidung im Giebel, g = wie viel davon zu sehen war"""
    m = messwerte(i)
    if not m: return None
    Z, _ = m; st = [x for n in Z if n != 'g' for x in Z[n]]; ob = Z.get('g', []); e = {}
    if st:
        c, g = tonwert(st); k = art_von(c)
        if k != PUTZ and g < 14:                                                                       # dunkel, aber wenig gesehen (Hecke, Schatten): lieber den Giebel nehmen oder Putz
            if ob and tonwert(ob)[1] > 4 and art_von(tonwert(ob)[0]) == PUTZ: c = tonwert(ob)[0]; k = PUTZ
            elif g < 5: c = np.array([.95, .95, .93]); k = PUTZ
        e.update(m=(k, ton(c, k)), g=g, c=c)
    if ob:
        c2, g2 = tonwert(ob)
        if g2 > 2.5:
            k2 = art_von(c2)
            if not st: e.update(m=(PUTZ, '#fafafa'), c=np.array([.98]*3), g=0)
            if np.linalg.norm(lab(c2)-lab(e['c'])) > 17 and (k2 != PUTZ or lab(c2)[0] < 72): e['o'] = (k2 if k2 != PUTZ else SCHIEFER if lab(c2)[0] < 66 else PUTZ, ton(c2, k2))
    return e or None


# ---------------------------------------------------------------- Fachwerk: schmale dunkle Striche auf heller Wand
def striche(A, V, achse):
    """Antwort auf dunkle Striche, 0,2 m breit, gemittelt über 1,2 m entlang des Strichs (achse 1 = senkrechte)"""
    if achse == 0: A, V = A.T, V.T
    v = V.astype(float); L = np.where(V, A, 0); m = lambda a: nd.uniform_filter(a, (12, 2), mode='constant'); mL, mv = m(L), m(v)
    def zug(dx):
        o = np.zeros_like(L); z = np.zeros_like(v); W = L.shape[1]; x0, x1 = max(0, dx), min(W, W+dx); o[:, x0:x1] = mL[:, x0-dx:x1-dx]; z[:, x0:x1] = mv[:, x0-dx:x1-dx]; return o/np.maximum(z, 1e-3), z
    c, zc = zug(0); l, zl = zug(-3); r, zr = zug(3); ok = (zc > .8) & (zl > .6) & (zr > .6); s = np.where(ok, np.minimum(l, r)-c, 0)
    return (s, ok) if achse else (s.T, ok.T)
def _fachwerk(i):
    G, R = lade(i); aus = []
    for g, r in zip(G, R):
        if r is None or g['u1']-g['u0'] < 3.5: aus.append(None); continue
        C, V, P, D = klein(g, r); V = V & P & ~((C[..., 1] > C[..., 0]*1.06) & (C[..., 1] > C[..., 2]*1.10)); L = C@(.3, .59, .11)
        tu, th = wandlage(g); H, W = P.shape; y = r['yo']-(np.arange(H)+.5)*R10; V &= (y[:, None] > np.interp((np.arange(W)+.5)*R10, tu, th)[None, :]+1.2)
        if V.sum() < 350: aus.append(None); continue
        s, ok = striche(L, V, 1); med = max(0.2, float(np.median(L[V]))); n = 0; b = 0
        for j in range(6, H-6, 8):                                                                       # Striche je Meter Wand
            z = ok[j]
            if z.sum() < 25: continue
            p = s[j]/med; n += int(((p > 0.07) & (p >= nd.maximum_filter1d(p, 7)) & z).sum()); b += z.sum()*R10
        aus.append((n/max(b, 1.), b, med, float(V.sum()*R10*R10)))
    return i, aus
def fachwerk():
    with Pool(KERNE) as p: A = dict(p.imap_unordered(_fachwerk, [i for i in range(len(GEB)) if GEB[i]['fn'].startswith('31001') and GEB[i]['fn'] not in GARAGEN], 20))
    merken('fachwerk', A); Z = []
    for i, w in A.items():
        w = [x for x in w if x]; b = sum(x[1]*x[3]**.5 for x in w)
        if b >= 6: Z.append((sum(x[0]*x[1]*x[3]**.5 for x in w)/b, i))
    print('meiste Striche (Kandidaten zum Nachsehen):', [(i, round(a, 2), GEB[i].get('addr')) for a, i in sorted(Z, reverse=True) if kurz(i) not in FACHWERK][:60])
@lru_cache(None)
def FW(): return gespeichert('fachwerk')


# ---------------------------------------------------------------- Regeln: Fenster je Wand
def raster(g):
    """Wand im 10-cm-Raster: Fläche, davon frei (nicht von Gelände oder einem angebauten Haus verdeckt), Gelände und Dach davor"""
    W = max(1, int((g['u1']-g['u0'])/R10)); H = max(1, int((g['y1']-g['y0'])/R10)+1); m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
    for q in g['p']: d.polygon([((a[0]*g['nz']-a[2]*g['nx']-g['u0'])/R10-.5, (g['y1']-a[1])/R10-.5) for a in q], fill=1)
    P = np.asarray(m) > 0; u = g['u0']+(np.arange(W)+.5)*R10; x, z = u*g['nz']+(g['off']+0.3)*g['nx'], -u*g['nx']+(g['off']+0.3)*g['nz']; h, t = dach(x, z), hoehe(x, z); y = g['y1']-(np.arange(H)+.5)*R10
    return P, (P & (y[:, None] > np.maximum(h, t)[None, :]+0.05)), t, h
class Wand:
    """F = gesetzte Öffnungen [links, unten, Breite, Höhe, Art (0 Fenster, 1 klein, 2 bodentief, 3 Haustür, 4 Tor), Geschoss, gemessen?]"""
    def __init__(s, g): s.g = g; s.P, s.frei, s.t, s.h = raster(g); s.I = np.pad(s.frei.astype(np.int32).cumsum(0).cumsum(1), ((1, 0), (1, 0))); s.F = []; s.B = g['u1']-g['u0']; s.zeilen = {}; s.k = []; s.hell = 0; s.rau = 1; s.gut = []; s.funde = 0
    def voll(s, u, y, w, h):
        x0, x1 = int(round(u/R10)), int(round((u+w)/R10)); o, n = int(round((s.g['y1']-y-h)/R10)), int(round((s.g['y1']-y)/R10)); H, W = s.frei.shape
        if x0 < 0 or o < 0 or x1 > W or n > H or x1 <= x0 or n <= o: return False
        return s.I[n, x1]-s.I[o, x1]-s.I[n, x0]+s.I[o, x0] >= (x1-x0)*(n-o)*0.985
    def passt(s, u, y, w, h, luft=0.12):
        a = max(0.1*w, luft); b = max(0.1*h, 0.1)
        return s.voll(u-a, y-b, w+2*a, h+2*b) and not any(u < f[0]+f[2]+0.25 and u+w > f[0]-0.25 and y < f[1]+f[3]+0.2 and y+h > f[1]-0.2 for f in s.F)
def runde(w): return min((0.6, 0.75, 0.9, 1.0, 1.15, 1.3, 1.5, 1.75, 2.0, 2.4, 2.8, 3.2), key=lambda v: abs(v-w))
def plan(i):
    b = GEB[i]; G, R = lade(i); wd = FUND().get(i) or [None]*len(G)
    if kurz(i) in GERUEST: wd = R = [None]*len(G)
    s = geschosse(i, G, wd)
    if s is None: return None
    F0, hs = s['F0'], s['hs']; rd = zufall(b, 'fenster'); wohn = b['fn'].startswith(('31001_1', '31001_3')); WW = []; breiten = []
    for g, r, k in zip(G, R, wd):
        if g['u1']-g['u0'] < 1.4: WW.append(None); continue
        w = Wand(g); WW.append(w)
        if r is not None:                                                                                 # Sicht je Geschoss: was gut zu sehen ist, wird übernommen, der Rest nach Regel ergänzt
            C, V, P, D = klein(g, r); L = C@(.3, .59, .11); gr = (C[..., 1] > C[..., 0]*1.05) & (C[..., 1] > C[..., 2]*1.08); yy = r['yo']-(np.arange(P.shape[0])+.5)*R10; da = (V & P).any(); med = float(np.median(L[V & P])) if da else 0; w.hell = med
            lt = nd.gaussian_filter(np.where(V & P, L, med), 1); w.rau = float(np.abs(L-nd.median_filter(lt, 7))[V & P].mean())/max(.2, med) if da else 1
        for n in range(-2, 7):
            f = F0+n*hs
            if f+2.0 < g['y0'] or f+1.2 > g['y1']: continue
            q = np.zeros(w.frei.shape[1])
            if r is not None:
                z = (yy > f+0.9) & (yy < f+2.3)
                if z.any(): q = (V & P & ~gr & (L > 0.45*med))[z].mean(0)[:w.frei.shape[1]]
            w.zeilen[n] = np.pad(q, (0, w.frei.shape[1]-len(q)))
        for x, y, bw, bh, c, mn, d, hell in k or []:
            yc = y+bh/2-0.3*max(0, d); n = round((yc-F0-1.5)/hs)
            if not (0.55 <= bw <= 3.3 and 0.55 <= bh <= 2.2) or n not in w.zeilen: continue
            if y+bh/2 < w.t[min(len(w.t)-1, int((x+bw/2)/R10))]+1.0 and n >= 0: continue
            w.k.append([x+bw/2, n, bw, bh, c, mn, hell, yc-F0-1.5-n*hs])
    # Funde bewerten: starke zählen immer, schwache nur mit Nachbarn in derselben Reihe oder Achse
    for w in WW:
        if not w: continue
        stark = [k for k in w.k if k[5] >= max(0.08, 2*min(w.rau, .08)) and k[4] >= max(0.095, 2.4*min(w.rau, .08)) and not (k[1] <= 0 and k[2] > 2.3 and k[3] < 1)]; gut = list(stark)
        for k in w.k:
            if k in stark or k[5] < 0.045: continue
            if any((q[1] == k[1] and abs(q[7]-k[7]) < 0.3 and abs(q[0]-k[0]) > 1.2) or (q[1] != k[1] and abs(q[0]-k[0]) < 0.3) for q in stark): gut.append(k)
        gut.sort(key=lambda k: -k[5]); w.funde = len(gut)
        if len(gut) >= 6 and w.rau > 0.13 and len(gut) > w.B*0.9: gut = gut[:max(2, int(w.B*0.5))]
        w.gut = [k for k in gut if not (k[2] <= 0.7 and k[3] >= 1.1 and k[5] < 0.11) and not (k[3] >= 2.0 and k[5] < 0.12)]
        breiten += [k[2] for k in w.gut if 0.85 < k[2] < 2.1 and k[3] < 2]
    bs = float(np.median(breiten)) if len(breiten) >= 2 else rd.choice([1.0, 1.15, 1.15, 1.3, 1.3, 1.5]); bs = runde(min(1.6, bs)); hoch = 1.25 if hs < 2.7 else 1.35
    for w in WW:
        if not w: continue
        for k in w.gut:                                                                                   # Fenster übereinander auf eine Achse ziehen
            nb = [q[0] for q in w.gut if q[1] != k[1] and abs(q[0]-k[0]) < 0.4]
            if nb: k.append(float(np.mean(nb+[k[0]])))
        for k in w.gut:
            uc, n, bw, bh = k[:4]; uc = k[8] if len(k) > 8 else uc; f = F0+n*hs; bw2 = bs if abs(bw-bs) <= 0.36 else runde(max(bw, 0.85)); mini = bw <= 0.85 and bh <= 0.7
            h = 0.75 if mini else 2.15 if bh >= 2.0 and 0.9 <= bw <= 2.6 and n >= 0 else hoch
            if mini: bw2 = 0.75
            if bh < 1.0 and not mini: h = 1.0
            st_ = [q for q in w.gut if q[1] == n and q[5] >= 0.11 and q[3] >= 0.8]; reihe = (f+1.5+float(np.average([q[7] for q in st_], weights=[q[5] for q in st_]))) if st_ else None     # gemessene Höhe der Reihe
            teile = [(uc, bw2)] if bw2 <= 2.05 or h > 2 else [(uc-bw2/4-0.1, bw2/2-0.2), (uc+bw2/4+0.1, bw2/2-0.2)] if bw2 >= 2.7 else [(uc, 2.0)]
            for u1, b1 in teile:
                yl = [f+0.05] if h > 2 else ([reihe-h/2+dy for dy in (0, -0.15, -0.3, -0.5, -0.7, 0.15)] if reihe is not None and not mini else [])+[f+2.25-h+dy for dy in (0, -0.15, -0.3, -0.5, 0.15, 0.3)]
                for y in yl:
                    if w.passt(u1-b1/2, y, b1, h): w.F.append([u1-b1/2, y, b1, h, 1 if mini else 2 if h > 2 else 0, n, 1]); break
    for w in WW if wohn else ():
        if not w or w.B < 1.8: continue
        seh = np.mean([z.mean() for n, z in w.zeilen.items() if n >= 0]) if any(n >= 0 for n in w.zeilen) else 0
        glatt = seh > 0.6 and w.rau < 0.05 and w.hell > 0.6 and not w.funde and w.B > 4                    # gut zu sehen und nichts darauf: bleibt leer
        for n in sorted(w.zeilen):
            f = F0+n*hs; z = w.zeilen[n]; un = (z < 0.5) if w.hell > 0.55 or w.funde >= 2 else np.ones(len(z), bool); h = hoch
            if glatt or n < -1: continue
            if n < 0 and rd.random() < 0.35: continue
            pl = [u for u in np.arange(0.2, w.B-bs-0.1, 0.1) if w.passt(u, f+2.25-h, bs, h)]               # freie Stellen dieser Reihe, das ganze Fenster muss hineinpassen
            if not pl:
                h = 0.95; pl = [u for u in np.arange(0.2, w.B-bs-0.1, 0.1) if w.passt(u, f+2.0-h, bs, h)]
                if not pl: continue
            y = f+(2.25 if h > 1 else 2.0)-h; achsen = sorted({round(q[0]+q[2]/2, 1): q[2] for q in w.F if q[5] != n}.items())
            def frei(u): return un[max(0, int((u-0.2)/R10)):int((u+bs+0.2)/R10)].mean() > 0.5
            for uc, bw in achsen:                                                                          # gleiche Achse wie im anderen Geschoss
                if bw <= 0.85 and rd.random() < 0.5: continue
                bw = min(bw, 2.0); u = uc-bw/2
                if frei(u) and w.passt(u, y, bw, h) and not any(abs(q[0]+q[2]/2-uc) < bw/2+1.2 for q in w.F if q[5] == n): w.F.append([u, y, bw, h, 0, n, 0])
            pl = [u for u in pl if frei(u) and w.passt(u, y, bs, h)]                                       # Rest gleichmäßig
            while pl:
                seg = [pl[0]]
                for u in pl[1:]:
                    if u-seg[-1] < 0.15: seg.append(u)
                    else: break
                pl = pl[len(seg):]; a = seg[0]; L_ = seg[-1]+bs-a; m = max(1, int(L_/(2.6 if w.B < 8 else 3.0)))
                if L_ < bs+0.5 and (w.F and rd.random() < 0.6): continue
                if m == 1: us = [a+(L_-bs)/2]
                else: r_ = (L_-m*bs)/m; us = [a+r_/2+k*(bs+r_) for k in range(m)]
                for u in us:
                    if m >= 3 and rd.random() < 0.12: continue
                    if w.passt(u, y, bs, h): w.F.append([u, y, bs, h, 0, n, 0])
    p = {'s': s, 'W': WW, 'G': G, 'R': R}
    if b['fn'].startswith('31001_1'): haustuer(i, p)
    return p
@lru_cache(None)
def wege(): w = [w for w in BF.strassen() if w['w'] >= 2.9]; return w, STRtree([a['l'] for a in w])
def naechste(x, z, name=None):
    """nächster Straßenpunkt (Wertung, Abstand, x, z, Straße); die Straße aus der Adresse zählt näher"""
    best = None; q = Point(x, z); W, T = wege(); glatt = lambda t: t.replace('.', '').replace(' ', '')
    for k in T.query(q.buffer(90)):
        w = W[k]; d = w['l'].distance(q); v = d*(0.55 if name and glatt(w['name']) == glatt(name) else 1)
        if best is None or v < best[0]: c = nearest_points(w['l'], q)[0]; best = (v, d, c.x, c.y, w)
    return best
def ort(g, u, ab): return u*g['nz']+(g['off']+ab)*g['nx'], -u*g['nx']+(g['off']+ab)*g['nz']
def haustuer(i, p):
    """Beste Stelle zur Straße hin: ebenerdig oder mit ein paar Stufen, möglichst ohne ein gemessenes Fenster zu verdrängen"""
    b = GEB[i]; F0 = p['s']['F0']; c = umriss(b).mean(0); S1 = naechste(c[0], c[1], b.get('street')); best = None; B0, H0 = 1.05, 2.12
    for k, w in enumerate(p['W']):
        if not w or w.B < 2.2: continue
        g = w.g; x, z = ort(g, (g['u0']+g['u1'])/2, 0); rl = 0
        if S1: dx, dz = S1[2]-x, S1[3]-z; rl = (g['nx']*dx+g['nz']*dz)/(math.hypot(dx, dz)+1e-6)
        if rl < -0.35: continue
        for u in np.arange(0.3, w.B-B0-0.25, 0.1):
            j0, j1 = int(u/R10), min(len(w.t), int((u+B0)/R10)+1); t = float(w.t[j0:j1].max()); h = float(w.h[j0:j1].max())
            if h > t+0.4 or t > g['y1']-2.3 or not (F0-1.7 <= t <= F0+0.75): continue
            y = max(t+0.06, min(F0, t+0.95)) if F0 > t else t+0.08
            kon = [f for f in w.F if u < f[0]+f[2]+0.22 and u+B0 > f[0]-0.22 and y < f[1]+f[3]+0.15 and y+H0 > f[1]-0.15]
            if not w.voll(u-0.12, y+0.3, B0+0.24, H0-0.3+0.14): continue
            sc = rl*1.6+0.4*min(1, w.B/8)-0.5*sum(1 for f in kon if f[6])-0.12*len(kon)-0.6*abs(y-F0)-0.25*abs(u+B0/2-w.B*0.5)/w.B-0.15*(y-t)
            if best is None or sc > best[0]: best = (sc, k, u, y, kon)
    if best:
        _, k, u, y, kon = best; w = p['W'][k]
        for f in kon: w.F.remove(f)
        w.F.append([float(u), float(y), B0, H0, 3, 0, 1])


# ---------------------------------------------------------------- Garagen und offene Dächer
def gruen(x, z):
    c = BF.farbe(np.asarray(x, float), np.asarray(z, float)); return (c[..., 1] > c[..., 0]*1.04) & (c[..., 1] > c[..., 2]*1.10) | (c.sum(-1) < 20)
def garage(i):
    """Auf welcher Seite sitzt das Tor? Straße, Einfahrt (Luftbild: grau statt grün), freier Platz davor, Tiefe der Garage, 3D-Modell"""
    b = GEB[i]; G, R = lade(i); wd = FUND().get(i) or [None]*len(G); WW = []; K = []; c = np.concatenate([np.array(g).reshape(-1, 2) for g in b['g']])
    for k, g in enumerate(G):
        if g['u1']-g['u0'] < 1.2: WW.append(None); continue
        w = Wand(g); WW.append(w)
        if w.B < 2.25 or g['y1']-g['y0'] < 1.9: continue
        t = w.t; gut = []; stellen = np.arange(0.12, w.B-2.2, 0.1)                                      # wo ein Tor (2,2 m breit, 2 m hoch) ganz frei steht
        for u in stellen:
            j0, j1 = int(u/R10), min(len(t), int((u+2.2)/R10)+1); y = float(np.median(t[j0:j1]))
            if t[j0:j1].max()-t[j0:j1].min() > 0.55 or w.h[j0:j1].max() > y+0.3 or g['y1']-y < 2.05 or not w.voll(u, y+0.3, 2.2, 1.65): continue
            gut.append(u)
        if not gut: continue
        um = (gut[0]+gut[-1]+2.2)/2; x0, z0 = ort(g, g['u0']+um, 0); U, A = np.meshgrid(np.arange(gut[0]+.2, gut[-1]+2.0, 0.4), np.arange(0.8, 5.1, 0.35)); X, Z = ort(g, g['u0']+U, A)      # Streifen 0,8–5 m davor
        gn = float(gruen(X, Z).mean()); bau = float((dach(X, Z) > -900).mean()); e = hoehe(X, Z).mean(1); steil = float(abs(e[-1]-e[0])); q = c[:, 0]*g['nx']+c[:, 1]*g['nz']; tiefe = float(q.max()-q.min())
        n = naechste(*ort(g, g['u0']+um, 3.0)); d = n[1] if n else 60; dx, dz = (n[2]-x0, n[3]-z0) if n else (0, 0); ri = (g['nx']*dx+g['nz']*dz)/(math.hypot(dx, dz)+1e-6)
        nah = np.mean([1.0 if (s := naechste(*ort(g, g['u0']+um, a))) and s[1] < s[4]['w']/2+0.8 else 0 for a in (2, 4, 6, 8)]); mess = max([o[5]*min(1, o[2]*o[3]/4) for o in wd[k] or [] if o[2] >= 1.9 and o[3] >= 1.4]+[0])
        sc = 1.3*ri-0.03*d+0.9*nah-2.2*gn-2.6*bau-0.25*steil+(0.9 if 4.9 <= tiefe <= 9.5 else -0.4 if tiefe < 4.3 else 0.2)+0.4*len(gut)/max(1, len(stellen))+min(0.8, 4*mess)+0.12*min(3, (w.B-2)/2.5)+(1.0 if w.B >= 8.5 and tiefe <= 8.5 else 0)
        hof = HOFSEITE.get(kurz(i))
        if hof: sc += 9*(g['nx']*hof[0]+g['nz']*hof[1] > 0.7)
        K.append((sc, k, gut[0], gut[-1]+2.2, gn, bau, tiefe))
    K.sort(reverse=True); tore = []; rd = zufall(b, 'tor')
    def setze(z):
        _, k, a, e = z[:4]; w = WW[k]; B = e-a
        def tor(u, bb):
            j0, j1 = int(u/R10), min(len(w.t), int((u+bb)/R10)+1); y = float(np.median(w.t[j0:j1]))+0.03; tore.append([k, round(u, 2), round(y, 2), round(bb, 2), round(min(2.15, w.g['y1']-y-0.28), 2)])
        if B < 2.75: tor(a+(B-min(2.4, B-0.05))/2, min(2.4, B-0.05)); return
        if B < 4.7: tor(a+(B-2.5)/2 if B < 3.6 else a+0.35+(B-3.2)*rd.random()*0.6, 2.5); return
        if B < 6.6:
            if B < 5.4 or rd.random() < 0.55: tor(a+(B-min(4.9, B-0.4))/2, min(4.9, B-0.4))
            else: r = (B-5.0)/3; tor(a+r, 2.5); tor(a+2*r+2.5, 2.5)
            return
        n = max(1, int(round(B/3.0))); f = B/n; bb = min(2.5, f-0.35)
        for m in range(n): tor(a+f*m+(f-bb)/2, bb)
    if K:
        setze(K[0]); g0 = G[K[0][1]]
        for z in K[1:]:                                                                                     # Garagenhof: tiefe Reihe mit Toren auf beiden Seiten
            g = G[z[1]]
            if z[6] > 10.5 and g['nx']*g0['nx']+g['nz']*g0['nz'] < -0.9 and z[4] < 0.35 and z[5] < 0.2 and z[3]-z[2] > 4: setze(z); break
    return {'W': WW, 'G': G, 'R': R, 'tore': tore}
def torfarbe(p, x):
    """Farbe des Tors im Modell (bezogen auf Weiß), None wenn es verdeckt ist"""
    k, u, y, b, h = x[:5]; r = p['R'][k]
    if r is None: return None
    C, V, P, D = klein(p['G'][k], r); o, n = int((r['yo']-y-h)/R10)+2, int((r['yo']-y)/R10)-2; x0, x1 = int(u/R10)+1, int((u+b)/R10)-1; v = V[max(0, o):n, x0:x1]; c = C[max(0, o):n, x0:x1]
    if v.size < 60 or v.mean() < 0.55: return None
    q = c[v]; gr = (q[:, 1] > q[:, 0]*1.05) & (q[:, 1] > q[:, 2]*1.08)
    return None if gr.mean() > 0.3 else np.median(q[~gr], 0)

SVEN = [umriss(b).mean(0) for b in GEB if re.match(r'Schulstraße (16|17|18|19|20)', b.get('addr') or '')]                 # von Hand gebaut, bleibt frei
def bei_sven(b): c = umriss(b).mean(0); return min(np.hypot(*(c-s)) for s in SVEN) < 38
@lru_cache(None)
def haus_flaechen(): L = [(i, make_valid(Polygon(np.array(g).reshape(-1, 2)))) for i, b in enumerate(GEB) for g in b['g'] if len(g) >= 6]; return L, STRtree([p for _, p in L])
def pfosten(i):
    """Carports und Überdachungen: Pfosten an den freien Ecken und alle 5,6 m statt geschlossener Wände; None = kein offenes Dach"""
    b = GEB[i]; r = umriss(b); po = make_valid(Polygon(r)); c = r.mean(0); yt = min(p[k] for p in b['r'] for k in range(1, len(p), 3)); hoch = yt-float(np.median(hoehe(r[:, 0], r[:, 1])))
    if bei_sven(b) or not 5 <= po.area <= 260 or not 1.9 <= hoch <= 4.3: return None
    n = len(r); E = []; P = []; HP, HT = haus_flaechen()
    for k in range(n):                                                                                      # Zwischenpunkte auf geraden Kanten zählen nicht als Ecke
        v1, v2 = r[k]-r[k-1], r[(k+1) % n]-r[k]
        if np.hypot(*v1) < 0.05: continue
        if abs(math.degrees(math.atan2(v1[0]*v2[1]-v1[1]*v2[0], v1@v2)) if np.hypot(*v2) > 0.01 else 0) > 25: E.append(r[k])
    for k in range(len(E)):
        a, e = E[k], E[(k+1) % len(E)]; m = int(np.hypot(*(e-a))//5.6)
        for s in [a]+[a+(e-a)*(q+1)/(m+1) for q in range(m)]:
            d = c-s; s2 = s+d/np.hypot(*d)*0.22; q = Point(*s2)
            an = any(HP[k][0] != i and HP[k][1].distance(q) < 0.35 and GEB[HP[k][0]]['y1'] > yt-0.3 for k in HT.query(q.buffer(0.4)))
            if not an and all(np.hypot(*(s2-p)) > 1.2 for p in P): P.append(s2)
    return P


# ---------------------------------------------------------------- Liste
def obenart(i):
    """Verkleidung der Obergeschosse über verputztem Erdgeschoss: (Bauart, Farbe, Höhe, Farbe unten)"""
    m = messwerte(i)
    if not m: return None
    Z, s = m; u = Z.get(0, []); o = [x for n in Z if n != 'g' and n >= 1 for x in Z[n]]
    if not u or not o: return None
    cu, gu = tonwert(u); co, go = tonwert(o); k = art_von(co)
    if gu > 1.2 and go > 3 and k != PUTZ and art_von(cu) == PUTZ and np.linalg.norm(lab(cu)-lab(co)) > 20: return k, ton(co, k), s['F0']+s['hs']-0.15, ton(cu, PUTZ)
    return None
def stuecke(g):
    P = []
    for q in g['p']: q = np.array(q); P.append((Polygon(np.c_[q[:, 0]*g['nz']-q[:, 2]*g['nx']-g['u0'], q[:, 1]]).buffer(0.012, join_style=2), float((q[:, 0]*g['nx']+q[:, 2]*g['nz']).mean())))
    return P
def liegt(P, u, y, b, h, unten):
    """Liegt die Öffnung ganz auf der Wand, und zwar auf einem Stück oder auf mehreren in einer Ebene?"""
    r = box(u, y+(0.4 if unten else 0), u+b, y+h)
    if any(p.covers(r) for p, _ in P): return True
    of = [o for p, o in P if p.intersection(r).area > 0.004]
    return bool(of) and max(of)-min(of) < 0.03 and unary_union([p for p, _ in P]).buffer(0.01).covers(r)
WEG = collections.Counter()
def einpassen(P, f):
    """(links, unten, Breite, Höhe, Art), notfalls etwas verschoben; None = kein Platz"""
    u, y, b, h, a = f[:5]; un = a in (3, 4)
    if liegt(P, u, y, b, h, un): return u, y, b, h, a
    for d in (0.1, -0.1, 0.2, -0.2, 0.35, -0.35, 0.5, -0.5):
        if liegt(P, u+d, y, b, h, un): WEG['verschoben'] += 1; return u+d, y, b, h, a
    for t in (0.1, 0.2, 0.3):
        if a == 4 and h-t >= 1.8 and liegt(P, u, y, b, h-t, un): WEG['niedriger'] += 1; return u, y, b, h-t, a
    WEG['kein Platz, Art %d' % a] += 1
zahl = lambda v: int(round(v*100))
def oeffnungen(G, W):
    """[[Wand, (links, unten, Breite, Höhe in cm, Art), …], …]"""
    aus = []
    for k, F in W:
        P = stuecke(G[k]); F = [f for f in (einpassen(P, f) for f in F) if f]
        if F: aus.append([k]+[(*map(zahl, f[:4]), f[4]) for f in F])
    return aus
def eintrag(i):
    b = GEB[i]; fn = b['fn']; rd = zufall(b, 'eintrag')
    if bei_sven(b): return None
    if fn in OFFEN: P = pfosten(i); return None if P is None else ('d', [[round(float(x), 2), round(float(z), 2)] for x, z in P])
    if not HAUS(i): return None
    a = bauart(i); e = {}
    if fn in GARAGEN:
        p = garage(i); e['n'] = len(p['G']); m = (a or {}).get('m')
        if m and (a.get('g') or 0) < 2.5 and m[0] != PUTZ: m = None
        e['m'] = list(m or (PUTZ, rd.choice(['#f4f2ec', '#efece4', '#e6e2d8', '#f6f6f4', '#dcdad4'])))
        if p['tore']:
            f = next((c for c in (torfarbe(p, x) for x in p['tore']) if c is not None), None); L, A, B = lab(f) if f is not None else (None, 0, 0); braun = ['#7a5236', '#6b4630', '#8a6242']; dunkel = ['#4a4e53', '#3f4347', '#585c60']; hell = ['#f7f7f5', '#f4f4f0', '#eceae4', '#ffffff']
            if L is None: q = rd.random(); t = (0, rd.choice(hell)) if q < 0.45 else (0, rd.choice(dunkel)) if q < 0.6 else (1, rd.choice(hell+['#c9ccc8', '#b9b6ac'])) if q < 0.82 else (2, rd.choice(braun))
            elif L < 47: t = (2, rd.choice(braun)) if B > 1.5 or rd.random() < 0.45 else (0, rd.choice(dunkel))
            elif L < 62: t = (1, hexe(np.clip(f*1.05, 0, 1))) if math.hypot(A, B) < 14 else (2, '#9a7350')
            else: t = (0 if rd.random() < 0.6 else 1), ton(np.clip(f*1.06, 0, 1), PUTZ)
            e['t'] = list(t); W = {}
            for k, *x in p['tore']: W.setdefault(k, []).append((*x, 4))
            e['w'] = oeffnungen(p['G'], W.items())
        return 'h', e
    p = plan(i)
    if p is None: return None
    s = p['s']; e['n'] = len(p['G']); e['f'] = [zahl(s['F0']), zahl(s['hs'])]
    if a and a.get('m'):
        e['m'] = list(a['m'])
        if a.get('o'): e['o'] = [a['o'][0], a['o'][1], zahl(s['traufe']-0.25)]
        o = obenart(i)
        if o: e['m'] = [PUTZ, o[3]]; e['o'] = [o[0], o[1], zahl(o[2])]
    if kurz(i) in GERUEST: e['m'] = [PUTZ, '#fafafa']; e.pop('o', None)
    if kurz(i) in FACHWERK:
        e['m'] = [FWERK, '#ffffff']
        if a and a.get('o') and a['o'][0] != SCHIEFER: e.pop('o', None)
    if kurz(i) in FACHWERK_WAND:
        x = [k for k, q in enumerate(FW().get(i) or []) if q and q[0] > 0.45]
        if x: e['x'] = x
    e['w'] = oeffnungen(p['G'], [(k, sorted(w.F, key=lambda f: (f[1], f[0]))) for k, w in enumerate(p['W']) if w and w.F])
    return 'h', e
def _teil(k): WEG.clear(); return [(i, eintrag(i)) for i in range(k, len(GEB), 48)], dict(WEG)
def liste():
    daecher(); ges = collections.Counter(); A = {}
    with Pool(KERNE) as p:
        for l, w in p.imap_unordered(_teil, range(48)): A.update(l); ges.update(w)
    J = {'v': 1, 'h': {}, 'd': {}}; GR = {}                                                                # g = Größen [Breite, Höhe, Art]; Fenster = links, unten, Nummer der Größe hintereinander
    for i in sorted(A):
        if not A[i]: continue
        art, e = A[i]
        if art == 'h':
            w = e.pop('w', None)
            if w: e['w'] = [[f[0]]+[v for q in f[1:] for v in (q[0], q[1], GR.setdefault(tuple(q[2:5]), len(GR)))] for f in w]
        J[art][GEB[i]['id']] = e
    J['g'] = [list(k) for k in GR]; ablegen(MUCH+'fassaden.json', json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode())
    wo = [sum((len(w)-1)//3 for w in A[i][1].get('w', [])) for i in A if A[i] and GEB[i]['fn'] == '31001_1000']
    print(len(J['h']), 'Häuser,', len(J['d']), 'offene Dächer,', os.path.getsize(MUCH+'fassaden.json')//1024, 'KB, Bauarten', dict(collections.Counter(e['m'][0] if 'm' in e else None for e in J['h'].values())), 'oben', dict(collections.Counter(e['o'][0] for e in J['h'].values() if 'o' in e)))
    print('Öffnungen je Art', dict(collections.Counter(J['g'][n][2] for e in J['h'].values() for w in e.get('w', []) for n in w[3::3])), 'Fenster je Wohnhaus', np.percentile(wo, [2, 10, 25, 50, 75, 90, 98]).tolist(), 'eingepasst', dict(ges))


# ---------------------------------------------------------------- Prüfbogen
def bogen(aus, liste_, breite=1900, hoehe_=1950, max_=4):
    from PIL import ImageFont
    J = json.load(open(MUCH+'fassaden.json', encoding='utf-8')); F = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 13); fc = lambda h: tuple(int(h[j:j+2], 16) for j in (1, 3, 5)); x = y = zh = 0; pl = []
    for i in liste_:
        G, R = lade(i); e = J['h'].get(GEB[i]['id']) or {}; W = {w[0]: w for w in e.get('w', [])}; ims = []
        for k in sorted((k for k in range(len(G)) if R[k] is not None and G[k]['u1']-G[k]['u0'] > 2.2), key=lambda k: G[k]['u0']-G[k]['u1'])[:max_]:
            g, r = G[k], R[k]; im = Image.fromarray(np.where((r['d'] > -0.99)[:, :, None], r['im'], np.uint8([35, 0, 45]))); d = ImageDraw.Draw(im); q2 = lambda u, h: (u/PX, (r['yo']-h)/PX)
            um = [[q2(a[0]*g['nz']-a[2]*g['nx']-g['u0'], a[1]) for a in q] for q in g['p']]
            for q in um: d.polygon(q, outline=(0, 170, 255))
            v = Image.new('RGB', im.size, (35, 0, 45)); d = ImageDraw.Draw(v); m = e.get('m') or [0, '#ff00ff']; fw = m[0] == FWERK or k in e.get('x', [])
            for q in um: d.polygon(q, fill=fc(m[1]))
            if e.get('o'):
                o = Image.new('RGB', im.size, fc(e['o'][1])); mk = Image.new('L', im.size, 0); dm = ImageDraw.Draw(mk)
                for q in um: dm.polygon(q, fill=255)
                dm.rectangle([0, (r['yo']-e['o'][2]/100)/PX, im.width, im.height], fill=0); v.paste(o, (0, 0), mk)
            if fw:
                for t in range(0, im.width, 18): d.line([(t, 0), (t, im.height)], fill=(60, 45, 35), width=3)
            for j in range(1, len(W.get(k, [0])), 3):
                u, h, n = W[k][j:j+3]; bw, bh, a = J['g'][n]; p = q2(u/100, (h+bh)/100); q = q2((u+bw)/100, h/100); d.rectangle([*p, *q], fill={3: (120, 60, 30), 4: fc((e.get('t') or [0, '#c8c8be'])[1])}.get(a, (70, 100, 130)), outline=(255, 255, 255))
            tu, th = wandlage(g)
            if len(tu) > 1: d.line([q2(a, b) for a, b in zip(tu, th)], fill=(60, 200, 60), width=2)
            n = Image.new('RGB', (im.width, im.height*2+3), (15, 15, 15)); n.paste(im, (0, 0)); n.paste(v, (0, im.height+3)); ims.append(n)
        if not ims: continue
        w = sum(q.width+5 for q in ims); h = max(q.height for q in ims)
        if x+w > breite and x > 0: x = 0; y += zh+20; zh = 0
        pl.append((x, y, ims, f"{i} {GEB[i].get('addr') or GEB[i]['fn'][-4:]} {e.get('m')} {e.get('o') or ''}")); x += w+14; zh = max(zh, h)
    ges = Image.new('RGB', (breite, min(hoehe_, y+zh+20)), (15, 15, 15)); d = ImageDraw.Draw(ges)
    for x, y, ims, t in pl:
        d.text((x, y+1), t, fill=(255, 230, 90), font=F)
        for q in ims: ges.paste(q, (x, y+17)); x += q.width+5
    ges.save(aus); print(aus, ges.size, len(pl), 'Häuser')


if __name__ == '__main__':
    if sys.argv[1:2] == ['bogen']: bogen(sys.argv[2], [int(v) for v in sys.argv[3].split(',')], *map(int, sys.argv[4:]))
    else:
        for schritt in sys.argv[1:] or ['bilder', 'fenster', 'farben', 'fachwerk', 'liste']: t0 = time.time(); globals()[schritt](); print(schritt, 'fertig', round(time.time()-t0), 's', flush=True)
