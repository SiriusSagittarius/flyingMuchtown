#!/usr/bin/env python3
"""
Falsche und fehlende Häuser richten → buildings.json (r = Dachflächen, w = Wände)

Das amtliche 3D-Modell (LoD2) stammt aus Laserdaten von Januar 2022. Neubauten stehen darin als Klotz mit geschätzter Höhe, als
flache Platte am Boden oder gar nicht; ein paar abgerissene Häuser stehen noch da. Hier werden sie am 3D-Modell von 2025
(tools/much_mesh.py) neu gemessen:
    python tools/daecher_richten.py suchen            listet Häuser, deren Dach nicht zum 3D-Modell passt, und Umrisse ohne Haus
    python tools/daecher_richten.py                   richtet RICHTEN, ergänzt FEHLT, entfernt WEG (eine halbe Minute)
    python tools/daecher_richten.py --bild vorsatz    dazu Bögen: Bild von oben | gemessene Höhe | neues Dach | Rest
Ein Dach besteht aus höchstens vier Teilen (flach, Pult, Sattel, Walm), jedes gilt in einem Rechteck längs der Hauswände. Wo sich
Teile treffen, entstehen Kehlen und kleine Wände von selbst. Beliebig oft aufrufbar: gemessen wird immer am 3D-Modell.
Danach laufen anbaudaecher, gauben, kamine und fassaden neu. Braucht numpy, scipy, shapely, pillow.
"""
import json, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from multiprocessing import Pool
import numpy as np
from scipy import ndimage as nd
from scipy.optimize import minimize
import shapely
from shapely import make_valid, contains_xy
from shapely.geometry import LineString, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import polygonize, split, unary_union
from shapely.strtree import STRtree
import much_mesh as M
from much_bauen import gelaende_lesen, schreib
from much_holen import GEBIET, MUCH, Q as QUELLEN

# Häuser mit falschem Dach (id ohne die ersten acht Zeichen), im 3D-Modell nachgesehen. Dahinter höchstens so viele Teile und, wenn
# nötig, die erlaubten Dachformen: FLACH, SATTEL, PULT. 'staffel' = zurückgesetztes Obergeschoss ringsum (mit Zahl: Höhe geschätzt)
FLACH, PULT, SATTEL = 'f', 'f ps pt', 'gs gt'
RICHTEN = {
    '8Y600045': 1,   # Kapellenweg 6
    '7aJ0000C': (4, PULT),   # Werler Straße 3
    '8Y60004F': 1,   # Kapellenweg 2
    '8Y60004P': 1,   # Kapellenweg 4
    '90m0004i': 3,   # Von-Vietinghoff-Straße 22
    '94S0004K': (3, FLACH),   # Von-Vietinghoff-Straße 11
    '1000Uqjx': 1,   # Bernsauelerberg 29
    '1000Uq0K': 2,   # 1000
    '8Ba00008': (3, FLACH),   # Pfaffenhecke 7
    '9KQ000B8': 1,   # Hohr 1d
    '1000Ur0g': 3,   # Eltersbach 18
    '1000UqVC': (2, FLACH),   # 1000
    '95I0007K': (4, PULT),   # Werler Straße 1
    '1000UqNK': (1, PULT),   # 2700
    '87Q0007z': 1,   # Dr.Wirtz-Straße 17
    '8x0000OL': 3,   # Eltersbach 31
    '1000Ur1l': (3, FLACH),   # 2000
    '8gp0000p': 3,   # Danziger Straße 69
    '9KQ000BT': (3, 'gs gt f'),   # Hohr 1f
    '88F0005e': 3,   # Auf dem Kissel 1
    '9KQ000As': 1,   # Hohr 1c
    '9KQ000B5': 1,   # Hohr 1b
    'nz0000Dq': (1, PULT),   # 2000
    '8gp0001S': 3,   # Danziger Straße 71
    '1000Ur7w': 3,   # 2000
    '8HH00061': 1,   # Von-Vietinghoff-Straße 20
    '8T80002k': 1,   # Von-Vietinghoff-Straße 5
    '8HH0005i': 2,   # Von-Vietinghoff-Straße 4
    'IK000036': 1,   # Von-Vietinghoff-Straße 18
    '8HH0005Y': (2, SATTEL),   # Pfaffenhecke 4
    '1000UrSr': 1,   # Kantstraße 8
    'Gi00003Q': (3, FLACH, 'staffel'),   # Werler Straße 5
    '8HH0005S': 1,   # Pfaffenhecke 2
    '1000Ur8v': (2, FLACH),   # 1000
    '8qF000AJ': 2,   # Werler Straße 2
    '1000Uqbe': 1,   # Hauptstraße 31
    '8j80005O': 1,   # Pfaffenhecke 1
    '8Tg0001s': 1,   # Von-Vietinghoff-Straße 16
    '8LK0001i': 1,   # Von-Vietinghoff-Straße 10
    '9GO0004o': (1, SATTEL),   # Pfaffenhecke 17
    '9GO00051': (4, FLACH),   # Von-Vietinghoff-Straße 9
    '1000UrDr': (3, FLACH),   # 1000
    '8V4000C9': (1, SATTEL),   # Pfaffenhecke 9
    '1000Uq6W': (2, FLACH),   # 1000
    '5j0000c3': 2,   # 2700
    '7W00006j': (3, PULT),   # 2000
    '85p0001b': (4, FLACH),   # Pfaffenhecke 11
    '8k00000W': 1,   # Von-Vietinghoff-Straße 12
    '1000UqvH': 2,   # 2000
    '7W00004C': 4,   # Bockemsweg 1a
    '7W00008S': 4,   # Bockemsweg 20
    '95F0007k': 2,   # Auf dem Kissel 4
    '1000UqoL': 2,   # Talweg 11
    '1000Ur7Y': 6,   # Dr.Wirtz-Straße 6 (Landfuxx): flacher Laden, darauf zwei Häuser
    '1000UqdM': (4, 'f gs gt'),   # Hauptstraße 54
    '1000Uqe7': 5,   # 1000, hinter Lindenweg 1
    '1000vvdN': 1, '1000UqBE': 1, '85A0004f': 1, '1000UrWJ': (3, PULT),
}
# Garagen, Anbauten, Wintergärten und Vordächer: ein oder zwei flache oder schräge Teile
RICHTEN.update(dict.fromkeys(('1000UrJb 1000UqsQ 1000UqJ7 7W0000A6 1000Uqgz 1000UqPB 6Y0000Ay 1000UqPz 1000Uv6A 1000UrKR 9KQ000Bc 1Kd0006K 29o0005g 95F0007u 1000Uq2r 1000UvEr '
    '9KQ000Bq 1000UrJS 1000UrG0 1000Ur99 9KQ000An 85p0001t 1000Uq5i 1000UqZk 1000UqyI 9KQ000Ct 1000UrKk 30000mX9 1000UvAJ 9KQ000B1 6Xh0007i 2Z20004z 8HH00068 1000UrEw 9KQ000CY 1000Uq7q '
    'GB0000DI 1000UrRz 1000UqCL 1000UrIV 740000SP 1000UqW9 1000UrF5 1000UrVt 1000UrM4 1000UvBb 1000Uv9O 1000Uqwq 1000Uqux 1000Ur2m 6Xb0005s 8HH0005v 8Sx0009w 1000UrVG 85p0001o 1000UrFQ '
    '6XY0005R 1000Uqrt 1000UrQs 3Wk0000d 1000Ur6e 1000Uque 1000Uq65').split(), (1, PULT)))
RICHTEN.update(dict.fromkeys('6Y10008j 1000UrTY 1000UrLm 1000UqXF 1000Uv6F 1000UvA3 6RR00013 xW00000G 1000Uqcv 1000UqLM 1000Uqql 5qL000D5 1000UqLS 9L0000Gs 1000UqqS 9Gk0003V 1Ld00016 1000Uqbf'.split(), (2, PULT)))
# unter Bäumen hat das Land die Krone für das Dach gehalten, und auch das 3D-Modell zeigt nur Blätter: Höhe über dem Boden geschätzt
RICHTEN.update({'1000Uqkt': ('fest', 2.5), '1000Uqk2': ('fest', 2.5), '1000Ur1z': ('fest', 2.6), '1000Uq23': ('fest', 2.6), '7W0000AX': ('fest', 2.5), '1000UqyV': ('fest', 2.6), '9L0000P9': ('fest', 2.5), '1000UvA8': ('fest', 2.6)})
# Brücken im Wald: ebenso, die Platte liegt jetzt zwischen den Wegenden
RICHTEN.update({'D0004HJT': 'steg', 'D0004qcm': 'steg', 'D00071j4': 'steg'})
# Umrisse aus dem Kataster, zu denen das Land noch kein 3D-Haus hat: (x, z der Mitte)
FEHLT = [
    (-629, -334, 3, FLACH, 'staffel'), (-657, -427, 2), (-700, -428, 3, FLACH, 'staffel'), (-529, -411, 3), (-532, -404, 1),       # Werler Straße 7, Pfaffenhecke 3, Werler Straße 23, Von-Vietinghoff-Straße 7 mit Anbau
    (-727, -414, 2, FLACH, 3.1),                                                                                                 # Werler Straße 21: beim Flug noch im Bau, wie Nr. 23
    (364, -189, 4, FLACH, 'staffel'), (379, -141, 5, FLACH, 'staffel'), (389, -176, 4, FLACH), (411, -152, 4, FLACH),             # Dr.-Wirtz-Straße 9 und 5–7, Auf dem Beiemich 16 und 14
    (447, -110, 1, FLACH),                                                                                                       # Auf dem Beiemich 6–10: halb fertig, die fertige Hälfte gilt für alles
    (771, 246, 1),
]
# steht nicht mehr: im 3D-Modell und im Luftbild ist dort nur Boden
WEG = set(('1000UrFf 1000UpzM 1000UqTq 1000UqS3 1000Tm8w 1000Ur6O 1000Uv6l 1000UvGQ 1000UqAM 1000UpyO 1000UrDX 1000UrRA 1000UvAG 6V90003f 1000Uqol 9Km000J6 1000Uqc4 1000UrH5 6Z70002a 6Z70002i '
           '13I000FH 1000Uqre 1000UrHS 7W0000Ci 1000UvG3').split())

Z5 = 0.25                                                 # Raster der Höhen
KAPPE = 0.6                                               # größere Abweichungen zählen nicht mehr (Schornstein, Baum, Gaube)
WEIT = 1e4
_G = None
def hoehe(x, z):
    global _G
    if _G is None: h, t = gelaende_lesen(); _G = (h.astype('f4'), t)
    H, t = _G; fx = np.clip(np.asarray(x, float)-t['x0'], 0, t['nx']-1.001); fz = np.clip(np.asarray(z, float)-t['z0'], 0, t['nz']-1.001); i, j = fx.astype(int), fz.astype(int); a, b = fx-i, fz-j
    return (H[j, i]*(1-a)+H[j, i+1]*a)*(1-b)+(H[j+1, i]*(1-a)+H[j+1, i+1]*a)*b


# ---------------------------------------------------------------- Messen
class Feld:
    """Höhen des 3D-Modells über dem Umriss, Raster längs der Hauswände (s, t)"""
    def __init__(f, P, rand=0.35):
        f.P = P; w = 0j
        for r in [P.exterior, *P.interiors]:
            q = np.array(r.coords); d = np.diff(q, axis=0); w += (np.hypot(d[:, 0], d[:, 1])*np.exp(4j*np.arctan2(d[:, 1], d[:, 0]))).sum()
        a = np.angle(w)/4; f.c, f.s = math.cos(a), math.sin(a); x0, z0, x1, z1 = P.bounds; T, U, K = M.dreiecke(x0-1, x1+1, z0-1, z1+1)
        s, t = f.st(*np.array(P.exterior.coords).T); f.s0, f.t0 = s.min()-0.5, t.min()-0.5; f.W, f.H = int((s.max()+0.5-f.s0)/Z5)+1, int((t.max()+0.5-f.t0)/Z5)+1; Y = np.full(f.W*f.H, -999.)
        if len(T):
            n = np.cross(T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]); l = np.linalg.norm(n, axis=1); T = T[(l > 1e-7) & (np.abs(n[:, 1]) > 0.25*l)]; rng = np.random.default_rng(3)
            e1 = T[:, 1]-T[:, 0]; e2 = T[:, 2]-T[:, 0]; k = np.maximum(1, np.ceil(np.linalg.norm(np.cross(e1, e2), axis=1)/2/0.08**2)).astype(int); i = np.repeat(np.arange(len(T)), k); r = rng.random((len(i), 2)); v = r.sum(1) > 1; r[v] = 1-r[v]; p = T[i, 0]+e1[i]*r[:, :1]+e2[i]*r[:, 1:]
            s, t = f.st(p[:, 0], p[:, 2]); i = np.floor((s-f.s0)/Z5).astype(int); j = np.floor((t-f.t0)/Z5).astype(int); ok = (i >= 0) & (j >= 0) & (i < f.W) & (j < f.H); np.maximum.at(Y, j[ok]*f.W+i[ok], p[ok, 1])
        f.Y = np.where(Y > -900, Y, np.nan).reshape(f.H, f.W); f.S, f.T = np.meshgrid(f.s0+(np.arange(f.W)+.5)*Z5, f.t0+(np.arange(f.H)+.5)*Z5); X, Z = f.xz(f.S, f.T); f.boden = hoehe(X, Z)
        f.da = contains_xy(P.buffer(-rand) if P.buffer(-rand).area > 0.4*P.area else P, X, Z) & np.isfinite(f.Y)
    def st(f, x, z): x, z = np.asarray(x, float), np.asarray(z, float); return x*f.c+z*f.s, -x*f.s+z*f.c
    def xz(f, s, t): s, t = np.asarray(s, float), np.asarray(t, float); return s*f.c-t*f.s, s*f.s+t*f.c


# ---------------------------------------------------------------- Dachteile: Höhe = h − größte der Neigungen
def ebenen(art, p):
    """Teil → Ebenen (a, b, c): Höhe = a·s + b·t + c, es gilt die niedrigste"""
    if art == 'f': return [(0, 0, p[0])]
    if art == 'ps': return [(p[1], 0, p[0])]
    if art == 'pt': return [(0, p[1], p[0])]
    if art == 'gs': o, h, m1, m2 = p; return [(0, -m1, h+m1*o), (0, m2, h-m2*o)]                          # First längs s bei t = o
    if art == 'gt': o, h, m1, m2 = p; return [(-m1, 0, h+m1*o), (m2, 0, h-m2*o)]
    o, h, m, a, b, n = p; b = max(a+0.05, b)                                                              # Walm: First von a bis b
    if art == 'ws': return [(0, -m, h+m*o), (0, m, h-m*o), (n, 0, h-n*a), (-n, 0, h+n*b)]
    return [(-m, 0, h+m*o), (m, 0, h-m*o), (0, n, h-n*a), (0, -n, h+n*b)]
def wert(art, p, s, t): return np.min([a*s+b*t+c for a, b, c in ebenen(art, p)], 0)
def verlust(r): return float(np.minimum(np.abs(r), KAPPE).mean()) if len(r) else 9.
def _linear(A, y):
    """Ausgleichung, die sich von Ausreißern nicht ziehen lässt"""
    w = np.ones(len(y)); q = None
    for _ in range(9):
        q = np.linalg.lstsq(A*w[:, None], y*w, rcond=None)[0]; r = np.abs(y-A@q); w = 1/np.sqrt(np.maximum(r, 0.04)); w[r > 1.2] *= 0.3
    return q
AUFSCHLAG = {'f': 0, 'ps': .012, 'pt': .012, 'gs': .015, 'gt': .015, 'ws': .03, 'wt': .03}
def einpassen(s, t, y, arten='f ps pt gs gt ws wt'):
    """Bestes Dachteil für diese Messpunkte: (Wertung, Art, Zahlen)"""
    if len(y) > 900: k = np.random.default_rng(1).choice(len(y), 900, replace=False); s, t, y = s[k], t[k], y[k]
    aus = []; e = np.ones(len(y))
    for art in arten.split():
        if art == 'f':
            h = np.arange(y.min(), y.max()+.05, .05); c = h[np.argmin([np.minimum(np.abs(y-v), KAPPE).mean() for v in h])]; m = np.abs(y-c) < .4; p = [float(np.median(y[m])) if m.any() else float(c)]
        elif art in ('ps', 'pt'): p = list(_linear(np.stack([e, s if art == 'ps' else t], 1), y))
        elif art in ('gs', 'gt'):
            u = t if art == 'gs' else s; best = None; lo, hi = np.percentile(u, [2, 98])
            for o in np.linspace(lo+.12*(hi-lo), hi-.12*(hi-lo), 13):
                q = _linear(np.stack([e, -np.maximum(0, u-o), -np.maximum(0, o-u)], 1), y); v = verlust(y-wert(art, (o, *q), s, t))
                if best is None or v < best[0]: best = (v, o, *q)
            f = lambda q: verlust(y-wert(art, q, s, t)); r = minimize(f, best[1:], method='Nelder-Mead', options=dict(initial_simplex=np.array([best[1:]]+[[*best[1:1+k], best[1+k]+d, *best[2+k:]] for k, d in enumerate((.4, .2, .1, .1))]), maxiter=220, xatol=.004, fatol=1e-5)); p = list(r.x)
            if min(p[2:]) < .04: continue
            if abs(p[2]-p[3]) < .09: q = [p[0], p[1], (p[2]+p[3])/2, (p[2]+p[3])/2]; r = minimize(lambda q: f([q[0], q[1], q[2], q[2]]), q[:3], method='Nelder-Mead', options=dict(maxiter=120, xatol=.004, fatol=1e-5)); p = [r.x[0], r.x[1], r.x[2], r.x[2]]
        else:
            u, v = (t, s) if art == 'ws' else (s, t); a, b = np.percentile(u, [1, 99]); c, d = np.percentile(v, [1, 99]); hb = (b-a)/2; best = None
            if (d-c) < .8*(b-a): continue
            for m in (.35, .6, .9):
                for l in (.55, 1.):
                    q0 = [(a+b)/2, np.percentile(y, 97), m, min(c+hb*l, (c+d)/2), max(d-hb*l, (c+d)/2), m]; f = lambda q: verlust(y-wert(art, q, s, t))+(9 if min(q[2], q[5]) < .04 or q[4] < q[3]-.01 or q[3] < c-.5 or q[4] > d+.5 else 0)
                    r = minimize(f, q0, method='Nelder-Mead', options=dict(initial_simplex=np.array([q0]+[[*q0[:k], q0[k]+w, *q0[k+1:]] for k, w in enumerate((.5, .4, .12, .8, -.8, .12))]), maxiter=420, xatol=.004, fatol=1e-5))
                    if best is None or r.fun < best[0]: best = (r.fun, r.x)
            if best[0] > 5: continue
            p = list(best[1])
        aus.append((verlust(y-wert(art, p, s, t))+AUFSCHLAG[art], art, [float(v) for v in p]))
    return min(aus, key=lambda e: e[0])

def gesamt(teile, s, t):
    """Höhe des ganzen Dachs: ein Teil ersetzt in seinem Rechteck, was da war (e), oder liegt darüber, wo es höher ist"""
    H = np.full(np.shape(s), -np.inf); wer = np.zeros(np.shape(s), int)
    for k, q in enumerate(teile):
        a, b, c, d = q['r']; d_ = (s >= a) & (s < b) & (t >= c) & (t < d) if 'g' not in q else contains_xy(q['g'], s*q['k'][0]-t*q['k'][1], s*q['k'][1]+t*q['k'][0]); v = wert(q['art'], q['p'], s, t); m = d_ if q['e'] else d_ & (v > H); H = np.where(m, v, H); wer = np.where(m, k, wer)
    return H, wer
def groesstes_rechteck(f, W):
    """Rechteck mit der größten Summe von W (Raster 0,5 m)"""
    H, B = f.H//2*2, f.W//2*2; V = W[:H, :B].reshape(H//2, 2, B//2, 2).sum((1, 3)); C = np.vstack([np.zeros(B//2), V.cumsum(0)]); best = (0,)
    for i in range(H//2):
        S = np.cumsum(C[i+1:]-C[i], 1); lo = np.minimum.accumulate(np.hstack([np.zeros((len(S), 1)), S[:, :-1]]), 1); D = S-lo; k = np.unravel_index(D.argmax(), D.shape)
        if D[k] > best[0]: z = np.hstack([[0], S[k[0], :-1]])[:k[1]+1]; best = (D[k], int(z.argmin()), k[1]+1, i, i+k[0]+1)
    if len(best) < 2: return None
    return [f.s0+best[1]*.5, f.s0+best[2]*.5, f.t0+best[3]*.5, f.t0+best[4]*.5]
def feinschliff(f, teile, k, s, t, y):
    """Seiten des Rechtecks in 25-cm-Schritten dorthin schieben, wo es am besten passt"""
    r = teile[k]['r']; best = verlust(y-gesamt(teile, s, t)[0])
    for schritt in (1., .5, .25, .25):
        for n in range(4):
            if abs(r[n]) > WEIT/2: continue
            for d in (-schritt, schritt):
                while True:
                    r[n] += d; v = verlust(y-gesamt(teile, s, t)[0]) if r[1]-r[0] > .9 and r[3]-r[2] > .9 else 9
                    if v < best-1e-5: best = v
                    else: r[n] -= d; break
    return best
def staffel(f, s, t, y, dazu):
    """Flach, das oberste Geschoss ringsum gleich weit zurückgesetzt; dazu = angenommene Höhe des obersten Geschosses, wenn es noch nicht stand"""
    best = None; alle = [-WEIT, WEIT, -WEIT, WEIT]
    for d in np.arange(.8, 3.3, .2) if dazu == 'staffel' else [1.6]:
        g = f.P.buffer(-d, join_style=2)
        if g.area < .25*f.P.area: break
        i = contains_xy(g.buffer(-.4), *f.xz(s, t)); a = ~contains_xy(g.buffer(.3), *f.xz(s, t))
        if dazu != 'staffel': i = a = np.ones(len(y), bool)
        if i.sum() < 40 or a.sum() < 25: continue
        oben, unten = einpassen(s[i], t[i], y[i], 'f')[2][0], einpassen(s[a], t[a], y[a], 'f')[2][0]
        if dazu != 'staffel': oben = unten+dazu
        T = [dict(art='f', p=[unten], r=list(alle), e=True), dict(art='f', p=[oben], r=list(alle), e=True, g=g, k=(f.c, f.s))]; v = verlust(y-gesamt(T, s, t)[0])
        if best is None or v < best[0]: best = (v, T)
    return best[1]
def dach(f, hoechstens=4, arten=None, auf=None):
    """Teile suchen, bis nichts Großes mehr übrig ist → (Teile, Verlust)"""
    m = f.da; s, t, y = f.S[m], f.T[m], f.Y[m]; ALLE = arten or 'f ps pt gs gt ws wt'; WENIG = arten or 'f ps pt gs gt'
    if auf: teile = staffel(f, s, t, y, auf)
    else: _, art, p = einpassen(s, t, y, ALLE); teile = [dict(art=art, p=p, r=[-WEIT, WEIT, -WEIT, WEIT], e=True)]
    L = verlust(y-gesamt(teile, s, t)[0]); sa, ta = (s.min(), s.max()), (t.min(), t.max())
    while len(teile) < hoechstens and not isinstance(auf, float):
        H, _ = gesamt(teile, f.S, f.T); R = np.where(m, f.Y-H, 0); best = None
        for W, e in ((np.where(m, np.minimum(np.abs(R), 1)-.3, -.05), True), (np.where(m, np.clip(R, -.5, 1)-.25, -.05), False), (np.where(m, np.clip(-R, -.5, 1)-.25, -.05), True), (np.where(m, .3-np.minimum(np.abs(R), 1), -.05), None)):
            r = groesstes_rechteck(f, W)
            if not r or (r[1]-r[0])*(r[3]-r[2]) < 4: continue
            neu = [dict(q, r=list(q['r'])) for q in teile]
            if e is None:                                                                                      # der jetzige Teil gilt nur im Rechteck, der Rest bekommt etwas Neues
                if len(neu) > 1: continue
                neu[0]['r'] = list(r); i = ~((s >= r[0]) & (s < r[1]) & (t >= r[2]) & (t < r[3]))
                if i.sum() < 40: continue
                _, art, p = einpassen(s[i], t[i], y[i], WENIG); neu.insert(0, dict(art=art, p=p, r=[-WEIT, WEIT, -WEIT, WEIT], e=True)); k = 1
            else:
                i = (s >= r[0]) & (s < r[1]) & (t >= r[2]) & (t < r[3])
                if not e: i &= y > gesamt(teile, s, t)[0]+.12
                if i.sum() < 40: continue
                _, art, p = einpassen(s[i], t[i], y[i], WENIG if i.sum() < 500 else ALLE); neu.append(dict(art=art, p=p, r=list(r), e=e)); k = len(neu)-1
            for _ in range(2):
                feinschliff(f, neu, k, s, t, y); wer = gesamt(neu, s, t)[1]
                for j in range(len(neu)):
                    i = wer == j
                    if i.sum() < 40: continue
                    alt = neu[j]['art'], neu[j]['p']; v0 = verlust(y-gesamt(neu, s, t)[0]); _, neu[j]['art'], neu[j]['p'] = einpassen(s[i], t[i], y[i], ALLE if j == 0 else WENIG)
                    if verlust(y-gesamt(neu, s, t)[0]) > v0: neu[j]['art'], neu[j]['p'] = alt
            L2 = verlust(y-gesamt(neu, s, t)[0])
            if best is None or L2 < best[0]: best = (L2, neu)
        gewinn = (L-best[0])*len(y)*Z5*Z5 if best else 0                                                         # m² mal m
        if not best or best[0] > L-.01 or gewinn < 1.6: break
        L, teile = best
        if L < .05: break
    for q in (q for q in teile[1:] if 'g' not in q):                                                                                          # Seiten kurz vor der Hauswand laufen bis zur Wand durch
        for n, (g, w) in enumerate(((sa[0], -1), (sa[1], 1), (ta[0], -1), (ta[1], 1))):
            if (q['r'][n]-g)*w > -.65: q['r'][n] = w*WEIT
    return teile, L


# ---------------------------------------------------------------- aus Teilen Flächen und Wände machen
def halbebene(a, b, c, f):
    """Vieleck der Punkte mit a·s + b·t + c ≥ 0 (in x, z), groß genug für das Haus"""
    l = math.hypot(a, b)
    if l < 1e-9: return box(-WEIT, -WEIT, WEIT, WEIT) if c >= 0 else Polygon()
    n = np.array([a, b])/l; o = -c/l*n; q = np.array([-n[1], n[0]]); mi = np.array(f.st(*np.array(f.P.centroid.coords[0]))).ravel(); o = o+q*((mi-o)@q); R = 300
    return Polygon([f.xz(*v) for v in (o-q*R, o+q*R, o+q*R+n*R, o-q*R+n*R)])
def rechteck(r, f): a, b, c, d = [max(-300, min(300, v-m))+m for v, m in zip(r, np.repeat(np.array(f.st(*f.P.centroid.coords[0])).ravel(), 2))]; return Polygon([f.xz(*v) for v in ((a, c), (b, c), (b, d), (a, d))])
def vielecke(g): return [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > .02]
def sicher(op, a, b):
    """GEOS verschluckt sich manchmal an fast deckungsgleichen Kanten; dann noch einmal auf einem Raster von einem Tausendstelmillimeter"""
    try: return op(a, b)
    except shapely.errors.GEOSException: return op(a, b, grid_size=1e-6)
def flaechen(teile, f):
    """[(Vieleck in x, z; Ebene (a, b, c) in s, t)]"""
    und, minus = (lambda a, b: sicher(shapely.intersection, a, b)), (lambda a, b: sicher(shapely.difference, a, b))
    L = []
    for q in teile:
        R = f.P.intersection(q['g'] if 'g' in q else rechteck(q['r'], f)); E = ebenen(q['art'], q['p']); neu = []
        for i, e in enumerate(E):
            g = R
            for j, o in enumerate(E):
                if j != i and g.area > 0: g = und(g, halbebene(o[0]-e[0], o[1]-e[1], o[2]-e[2], f))
            if g.area > .02: neu.append((g, e))
        if q['e']: L = [(minus(g, R), e) for g, e in L]+neu
        else:
            alt = L; L = []
            for g, e in alt:
                for h, o in neu: g = minus(g, und(h, halbebene(o[0]-e[0], o[1]-e[1], o[2]-e[2], f)))
                L.append((g, e))
            for g, e in neu:
                for h, o in alt: g = minus(g, und(h, halbebene(o[0]-e[0], o[1]-e[1], o[2]-e[2]-1e-6, f)))
                L.append((g, e))
    return [(p, e) for g, e in L for p in vielecke(make_valid(g.buffer(0)))]
def ohne_loch(p):
    raus = [p]; fertig = []
    while raus:
        q = raus.pop()
        if not q.interiors: fertig.append(q); continue
        c = Polygon(q.interiors[0]).representative_point(); raus += vielecke(split(q, LineString([(c.x+1e-3, -WEIT), (c.x, WEIT)])))
    return fertig
def zellen(F, P):
    """Alle Kanten auf ein 1-cm-Raster legen und neu in Zellen teilen: jede Kante gehört dann genau zu einer oder zwei Zellen → [(Ecken gegen den Uhrzeigersinn, Nummer der Fläche)]"""
    netz = shapely.unary_union([p.boundary for p, _ in F]+[P.boundary], grid_size=.01); Z = []; baum = STRtree([p for p, _ in F])
    for z in polygonize(netz):
        k = [(F[i][0].intersection(z).area, i) for i in baum.query(z)]
        if z.area > 1e-4 and k and max(k)[0] > .5*z.area: Z.append((orient(z), int(max(k)[1])))
    return Z
def bauen(teile, f, y0):
    """Dachflächen und Wände wie im amtlichen Modell: [x, y, z, …] je Vieleck; Wände von außen gegen den Uhrzeigersinn"""
    F = flaechen(teile, f); Z = zellen(F, f.P); hoch = lambda e, x, z: max(y0, float(e[0]*f.st(x, z)[0]+e[1]*f.st(x, z)[1]+e[2])); r = []; w = []; seite = {}; K = {}
    for e in sorted({F[i][1] for _, i in Z}):
        for p in vielecke(unary_union([z for z, i in Z if F[i][1] == e])):
            for q in ohne_loch(p):
                k = list(q.simplify(.011).exterior.coords)[:-1]
                if len(k) < 3: continue
                if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(k, k[1:]+k[:1])) > 0: k.reverse()                      # von oben gesehen wie im amtlichen Modell
                r.append([round(v, 2) for x, z in k for v in (x, hoch(e, x, z), z)])
    for z, i in Z:
        for g in [z.exterior, *z.interiors]:
            c = [(round(x, 2), round(v, 2)) for x, v in g.coords]
            for a, b in zip(c, c[1:]): seite[a, b] = F[i][1]                                                         # Fläche links der Kante
    for (a, b), A in seite.items():
        B = seite.get((b, a))
        if B is not None and (B == A or (b, a) < (a, b)): continue                                                   # innen: jede Kante nur einmal
        l = math.dist(a, b); nx, nz = (b[1]-a[1])/l, -(b[0]-a[0])/l                                                  # zeigt aus der Fläche A hinaus
        ha = [hoch(A, *q) for q in (a, b)]; hb = [hoch(B, *q) for q in (a, b)] if B is not None else [y0, y0]
        if max(abs(ha[0]-hb[0]), abs(ha[1]-hb[1])) < .04: continue
        for (o, u, v) in ((ha, hb, 1), (hb, ha, -1)):                                                                # o = höhere Seite, die Wand schaut zur niedrigeren
            d0, d1 = o[0]-u[0], o[1]-u[1]
            if d0 <= .02 and d1 <= .02: continue
            p0, p1, o0, o1, u0, u1 = a, b, o[0], o[1], u[0], u[1]
            if d0 < 0 or d1 < 0:                                                                                     # kreuzen sich unterwegs
                k = d0/(d0-d1); q = (a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k); h = o[0]+(o[1]-o[0])*k
                if d0 < 0: p0, o0, u0 = q, h, h
                else: p1, o1, u1 = q, h, h
            K.setdefault((round(v*nx, 1), round(v*nz, 1), B is None), []).append((p1, p0, u1, u0, o1, o0) if v > 0 else (p0, p1, u0, u1, o0, o1))
    for (_, _, aussen), S in K.items():
        """Stücke derselben Wand verbinden: unten entlang, oben zurück"""
        while S:
            kette = [S.pop()]
            while aussen:                                                                                             # vorn und hinten anhängen, was in derselben Flucht mit gleichen Höhen weitergeht
                vorn, hinten = kette[0], kette[-1]; e = np.subtract(kette[-1][1], kette[0][0]); n = None
                for q in S:
                    d = np.subtract(q[1], q[0])
                    if abs(e[0]*d[1]-e[1]*d[0]) > .012*np.hypot(*e): continue
                    if math.dist(hinten[1], q[0]) < .011 and abs(hinten[5]-q[4]) < .04: n = q; kette.append(q); break
                    if math.dist(q[1], vorn[0]) < .011 and abs(vorn[4]-q[5]) < .04: n = q; kette.insert(0, q); break
                if n is None: break
                S.remove(n)
            u = [(kette[0][0], kette[0][2])]+[(k[1], k[3]) for k in kette]; o = [(k[1], k[5]) for k in kette[::-1]]+[(kette[0][0], kette[0][4])]; v = []
            for (x, z), y in u+o:
                if not v or math.dist((x, y, z), v[-1]) > .015: v.append((x, y, z))
            if len(v) > 2 and math.dist(v[0], v[-1]) < .015: v.pop()
            i = 0
            while len(v) > 3 and i < len(v):                                                                         # Punkte auf geraden Kanten weglassen
                a, b, c = np.array(v[i-1]), np.array(v[i]), np.array(v[(i+1) % len(v)]); e = c-a
                if np.linalg.norm(np.cross(b-a, e))/max(1e-6, np.linalg.norm(e)) < .012: v.pop(i)
                else: i += 1
            if len(v) > 2: w.append([round(float(t), 2) for q in v for t in q])
    return r, w


# ---------------------------------------------------------------- Häuser
lies = lambda f: json.load(open(f, encoding='utf-8'))
def vieleck(ringe): p = make_valid(Polygon(np.array(ringe[0]).reshape(-1, 2), [np.array(q).reshape(-1, 2) for q in ringe[1:]])); return max(vielecke(p), key=lambda q: q.area, default=Polygon())
def umrisse(b): return vielecke(unary_union([vieleck([g]).buffer(.02, join_style=2) for g in b['g'] if len(g) >= 6]).buffer(-.02, join_style=2))
def kataster():
    """Gebäude aus ALKIS als leere Häuser, je mit Mitte"""
    for a in lies(QUELLEN+'alkis_GebaeudeBauwerk.json'):
        A = a['a']; aus = [r for k, r in a['r'] if k == 'e' and len(r) > 2]
        if not aus or A.get('gebnutzbez') == 'Bauteil': continue
        r = aus[0][:-1] if aus[0][0] == aus[0][-1] else aus[0]; b = {'id': A['oid'][:16], 'fn': A.get('gfkzshh', '31001_1000'), 'rt': 0, 'g': [[round(v, 2) for q in r for v in q]], 'r': [], 'w': []}; o = A.get('lagebeztxt', '').split(',')[0].strip()
        if ' ' in o and o.rsplit(' ', 1)[1][:1].isdigit(): b.update(addr=o, street=o.rsplit(' ', 1)[0], nr=o.rsplit(' ', 1)[1])
        yield b, Polygon(r)
def steg(f):
    """Brückenplatte, 60 cm dick, von Ufer zu Ufer: Höhe an beiden Enden wie der Boden dort"""
    s, t = f.st(*np.array(f.P.exterior.coords).T); lang = s.max()-s.min() > t.max()-t.min(); u, v = (s, t) if lang else (t, s); m = (v.min()+v.max())/2; e = np.array([u.min()-.5, u.max()+.5]); q = np.linspace(-1, 1, 5)
    h = [float(np.median(hoehe(*(f.xz(k+0*q, m+q) if lang else f.xz(m+q, k+0*q))))) for k in e]; k = (h[1]-h[0])/(e[1]-e[0]); return [dict(art='ps' if lang else 'pt', p=[h[0]-k*e[0]+.05, k], r=[-WEIT, WEIT, -WEIT, WEIT], e=True)], 0, min(h)-.6
def _eins(a):
    b, n = a; r, w, L, ys, T = [], [], [], [], []; P = umrisse(b); g = np.concatenate([np.array(q).reshape(-1, 2) for q in b['g']]); y0 = b.get('y0', float(hoehe(g[:, 0], g[:, 1]).min())) if not b.get('neu') else b['y0']
    for p in P:
        f = Feld(p)
        if f.da.sum() < 30 and n != 'steg' and (not isinstance(n, tuple) or n[0] != 'fest'): return b['id'], None, 9, []
        if n == 'steg': t, l, y0 = steg(f)
        elif isinstance(n, tuple) and n[0] == 'fest': t, l = [dict(art='f', p=[float(np.median(f.boden[f.da]))+n[1]], r=[-WEIT, WEIT, -WEIT, WEIT], e=True)], 0
        else: t, l = dach(f, *(n if isinstance(n, tuple) else (n,)))
        a_, b_ = bauen(t, f, y0); r += a_; w += b_; L.append(l); T.append((f, t))
    ys = [q[k] for q in r for k in range(1, len(q), 3)]
    return b['id'], dict(b, r=r, w=w, y0=round(y0, 2), y1=round(max(ys), 2), neu=1), max(L), T
def richten(bild=None):
    B = lies(MUCH+'buildings.json')['b']; t0 = time.time(); da = {b['id'] for b in B}; A = [(b, RICHTEN[b['id'][8:]]) for b in B if b['id'][8:] in RICHTEN]
    for b, p in kataster():
        c = p.centroid; n = next((q for q in FEHLT if math.dist(q[:2], (c.x, c.y)) < 1.5), None)
        if n and (b['id'] not in da or next(q for q in B if q['id'] == b['id']).get('neu')): A.append((b, n[2:] or 4))
    with Pool(6) as p: E = p.map(_eins, A, chunksize=1)
    neu = {i: b for i, b, _, _ in E if b}; print('ohne Messung:', [i for i, b, _, _ in E if not b])
    aus = [neu.pop(b['id'], b) for b in B if b['id'][8:] not in WEG]+list(neu.values()); schreib(MUCH+'buildings.json', {'b': aus})
    print(f'{len(E)} Häuser gemessen, {len(B)} → {len(aus)}, {time.time()-t0:.0f} s; Rest über 15 cm:', [(i[8:], b.get('addr'), round(l, 2)) for i, b, l, _ in E if b and l > .15])
    if bild: bogen(bild, [(b, T, l) for _, b, l, T in E if b])


def bogen(vorsatz, L, G=215):
    from PIL import Image, ImageDraw, ImageFont
    S = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 12); K = np.array([(30, 30, 60), (40, 60, 130), (40, 110, 180), (50, 160, 170), (60, 170, 90), (140, 190, 60), (220, 200, 50), (230, 150, 40), (220, 90, 40), (200, 40, 60), (170, 30, 130), (210, 120, 200), (240, 200, 240), (255, 255, 255)]); F = []
    for b, T, l in L:
        g = np.concatenate([np.array(q).reshape(-1, 2) for q in b['g']]); cx, cz = (g.min(0)+g.max(0))/2; h = max(6, (g.max(0)-g.min(0)).max()/2+1.2); s = G/(2*h); x0, z0 = cx-h, cz-h; zz, xx = np.mgrid[0:G, 0:G]; X, Z = (xx+.5)/s+x0, (zz+.5)/s+z0
        C = np.zeros((G, G, 3), 'u1'); Y = np.full((G, G), np.nan); p, c, _ = M.proben(*M.dreiecke(x0, x0+2*h, z0, z0+2*h), max(.05, h/G), np.random.default_rng(1)); o = np.argsort(p[:, 1]); p, c = p[o], c[o]; i, j = ((p[:, 0]-x0)*s).astype(int), ((p[:, 2]-z0)*s).astype(int); ok = (i >= 0) & (j >= 0) & (i < G) & (j < G); C[j[ok], i[ok]] = c[ok]; Y[j[ok], i[ok]] = p[ok, 1]
        N = np.full((G, G), np.nan)
        for f, t in T: v = gesamt(t, *f.st(X, Z))[0]; N = np.where(contains_xy(f.P, X, Z), v, N)
        def farb(H): q = np.clip(np.nan_to_num(H-hoehe(X, Z), nan=-1)+.5, 0, 13); a = np.floor(q).astype(int); w = (q-a)[..., None]; R = K[a]*(1-w)+K[np.minimum(a+1, 13)]*w; R[np.abs((np.nan_to_num(H-hoehe(X, Z)) % 1)-.5) > .46] *= .75; R[np.isnan(H)] = 15; return Image.fromarray(R.astype('u1'))
        d = Y-N; t2 = np.clip(np.nan_to_num(d)/1.5, -1, 1); R = np.zeros((G, G, 3), 'u1'); ok = np.isfinite(d); R[ok] = np.stack([70+185*np.maximum(0, t2), 80-40*abs(t2)+50*(abs(np.nan_to_num(d)) < .2), 80+175*np.maximum(0, -t2)], -1)[ok].astype('u1'); I = [Image.fromarray(C), farb(Y), farb(N), Image.fromarray(R)]; A = Image.new('RGB', (4*G+12, G+14), (40, 40, 40))
        for k, im in enumerate(I):
            q = ImageDraw.Draw(im)
            for v in (b['r'] if k > 1 else []): v = np.array(v).reshape(-1, 3); q.line([((a-x0)*s, (e-z0)*s) for a, _, e in [*v, v[0]]], fill=(255, 255, 255))
            for v in b['g'] if k < 2 else []: v = np.array(v).reshape(-1, 2); q.line([((a-x0)*s, (e-z0)*s) for a, e in [*v, v[0]]], fill=(255, 255, 0))
            A.paste(im, (k*(G+4), 0))
        ImageDraw.Draw(A).text((2, G), f"{b['id'][8:]} {(b.get('addr') or '-')[:28]} {2*h:.0f}m Rest {l:.2f}  "+' | '.join(' '.join(q['art']+('' if q['e'] else '+') for q in t) for _, t in T), fill=(255, 255, 255), font=S); F.append(A)
    for m in range(0, len(F), 16):
        A = Image.new('RGB', (2*(4*G+20), 8*(G+18)), (70, 70, 70))
        for k, a in enumerate(F[m:m+16]): A.paste(a, (k % 2*(4*G+20), k//2*(G+18)))
        A.save(f'{vorsatz}_{m//16:02d}.png')


def amtlich(b, X, Z):
    """Höhe der jetzigen Dachflächen an den Stellen, NaN wo keine ist"""
    Y = np.full(X.shape, np.nan)
    for p in b['r']:
        q = np.array(p, float).reshape(-1, 3); a, c = q, np.roll(q, -1, 0); n = np.array([((a[:, 1]-c[:, 1])*(a[:, 2]+c[:, 2])).sum(), ((a[:, 2]-c[:, 2])*(a[:, 0]+c[:, 0])).sum(), ((a[:, 0]-c[:, 0])*(a[:, 1]+c[:, 1])).sum()])
        if abs(n[1]) < .05*np.linalg.norm(n): continue
        v = Polygon(q[:, [0, 2]]).buffer(0)
        if not v.is_empty: d = contains_xy(v, X, Z); Y = np.where(d, np.fmax(Y, q[0, 1]-(n[0]*(X-q[0, 0])+n[2]*(Z-q[0, 2]))/n[1]), Y)
    return Y
def _suchen(b):
    aus = []
    for p in umrisse(b):
        f = Feld(p); m = f.da; X, Z = f.xz(f.S, f.T); d = (f.Y-amtlich(b, X, Z))[m]; d = d[np.isfinite(d)]
        if len(d) > 60: aus.append((float(np.median(np.abs(d))), float((np.abs(d) < .3).mean()), float(np.median((f.Y-f.boden)[m])), len(d)*Z5*Z5))
    return b['id'], b.get('addr'), b['fn'], max(aus) if aus else None
def suchen():
    B = lies(MUCH+'buildings.json')['b']
    with Pool(6) as p: E = p.map(_suchen, B, chunksize=20)
    print('Haus, Adresse, Art, (mittlere Abweichung m, Anteil passend, Höhe über Boden, m²)')
    for e in sorted((e for e in E if e[3] and e[3][0] > .7), key=lambda e: -e[3][0]): print(*e[:3], [round(v, 2) for v in e[3]])
    L = [q for b in B for q in umrisse(b)]; T = STRtree(L); x0, z0, x1, z1 = GEBIET
    for b, p in kataster():
        c = p.centroid; p = make_valid(p)
        if x0+4 < c.x < x1-4 and z0+4 < c.y < z1-4 and p.area > 25 and sum(L[k].intersection(p).area for k in T.query(p)) < .5*p.area: print('kein Haus:', b.get('addr'), (round(c.x), round(c.y)), round(p.area), 'm²')


if __name__ == '__main__':
    if sys.argv[1:2] == ['suchen']: suchen()
    else: richten(sys.argv[2] if sys.argv[1:2] == ['--bild'] else None)
