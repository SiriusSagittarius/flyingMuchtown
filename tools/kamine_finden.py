#!/usr/bin/env python3
"""
Schornsteine für alle Häuser in Much finden  →  assets/nrw/much/kamine.json   (gezeichnet von src/much-gauben.js)

Gesucht wird in denselben Laserpunkten wie bei den Gauben (tools/gauben_finden.py, Januar 2022): kleine Häufchen, die
klar über Dach und Gauben stehen und ringsum Dach auf normaler Höhe haben. Gegengeprüft wird am 3D-Modell vom Land
(tools/much_mesh.py, 2025); von dort kommt auch die Farbe. Antennen, Schüsseln, Äste und Dachkanten fallen weg.

AUSGENOMMEN sind die von Hand gebauten Häuser Schulstraße 16–20 (Liste VON_HAND_GEBAUT in gauben_finden.py).

Aufruf (aus dem Projektordner, rund 20 s):  python tools/kamine_finden.py     Braucht numpy, scipy und pillow.
Danach GAUBEN_V in src/nrw-level.js hochzählen. Daten: Geobasis NRW, dl-de/zero-2-0
"""
import json, math, os, sys, time
from collections import Counter, defaultdict
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import gauben_finden as G
import much_mesh as M

GAUBEN = json.load(open(G.MUCH+'gauben.json', encoding='utf-8'))['g']
ZIEGEL, SCHIEFER, PUTZ = 0, 1, 2

def gaubenhoehe(b, x, z, fl):
    """Höhe der Gaubendächer über x/z (-inf, wo keine ist)"""
    y = np.full(x.shape, -np.inf)
    for gx, gz, dx, dz, w, tan, L, art, hT, v, *_ in GAUBEN.get(b['id'], []):
        a = (x-gx)*-dz+(z-gz)*dx; s = -((x-gx)*dx+(z-gz)*dz); m = (np.abs(a) < w/2+0.35) & (s > -0.5) & (s < L+0.3)
        if not m.any(): continue
        y0 = G.dachhoehe(fl, np.array([gx-0.4*dx]), np.array([gz-0.4*dz]))[0][0]-tan*0.4
        if not np.isfinite(y0): continue
        h = hT+v*s if art == 0 else v-(v-hT)*np.abs(a)/(w/2) if art == 1 else v-(v-hT)*(a/(w/2))**2
        y[m] = np.maximum(y[m], y0+h[m])
    return y

def in_gaube(b, x, z):
    for gx, gz, dx, dz, w, tan, L, art, hT, v, *_ in GAUBEN.get(b['id'], []):
        u = (x-gx)*-dz+(z-gz)*dx; s = -((x-gx)*dx+(z-gz)*dz)
        if abs(u) < w/2+0.6 and -0.7 < s < min(L, v/tan if art else hT/max(0.05, tan-v))+0.6: return True
    return False

def rand(b, x, z):
    """Abstand zum Grundriss-Rand und Richtung dieser Kante"""
    d0, e0 = 9.0, (0, 0)
    for g in b['g']:
        p = np.array(g, float).reshape(-1, 2)
        for (ax, az), (bx, bz) in zip(p, np.roll(p, -1, 0)):
            ex, ez = bx-ax, bz-az; l = ex*ex+ez*ez
            if l < 1e-6: continue
            t = min(1, max(0, ((x-ax)*ex+(z-az)*ez)/l)); d = math.hypot(x-ax-ex*t, z-az-ez*t)
            if d < d0: d0, e0 = d, (ex/math.sqrt(l), ez/math.sqrt(l))
    return d0, e0

def farbe(c):
    r, g, b = c; h = 0.3*r+0.59*g+0.11*b
    return (ZIEGEL if r-b > 22 and r-g > 10 else SCHIEFER if h < 105 else PUTZ), h

def suche(b, rng):
    fl = G.flaechen(b); aus = []
    if not fl or not (b.get('fn') or '').startswith('31001') or b['fn'] == '31001_2460': return aus
    ring = np.concatenate([f['ring'] for f in fl]); x0, z0 = ring.min(0); x1, z1 = ring.max(0); q = G.punkte(x0-.3, x1+.3, z0-.3, z1+.3)
    if len(q) < 25: return aus
    d, wer = G.dachhoehe(fl, q[:, 0], q[:, 2]); ok = wer >= 0; q, d, wer = q[ok], d[ok], wer[ok]
    if len(q) < 25: return aus
    r = q[:, 1]-np.maximum(d, gaubenhoehe(b, q[:, 0], q[:, 2], fl))
    for k in np.unique(wer):                                            # amtliche Dachfläche leicht verschoben: herausrechnen
        m = (wer == k) & (np.abs(r) < 0.6)
        if m.sum() > 12: r[wer == k] -= np.median(r[m])
    hoch = np.flatnonzero(r > 0.42)
    if len(hoch) < 2: return aus
    XZ = q[:, [0, 2]]; T = cKDTree(XZ[hoch]); lab = connected_components(T.sparse_distance_matrix(T, 0.5), directed=False)[1]; alle = cKDTree(XZ)
    F = max(fl, key=lambda f: G.flaeche2d(f['ring'])); hl = math.hypot(F['n'][0], F['n'][2])
    if hl > 0.06: dx, dz = F['n'][0]/hl, F['n'][2]/hl
    else: g = np.array(b['g'][0]).reshape(-1, 2); e = np.roll(g, -1, 0)-g; e = e[np.argmax(np.hypot(*e.T))]; dx, dz = e/np.hypot(*e)
    for L in range(lab.max()+1):
        i = hoch[lab == L]; p = q[i]; n = len(i)
        if n < 3: continue
        a = p[:, 0]*-dz+p[:, 2]*dx; s = p[:, 0]*dx+p[:, 2]*dz; ea, es = np.ptp(a), np.ptp(s)
        if max(ea, es) > 2.3 or min(ea, es) > 1.5: continue
        am, sm = (a.max()+a.min())/2, (s.max()+s.min())/2; x, z = am*-dz+sm*dx, am*dx+sm*dz
        nb = np.array(alle.query_ball_point([x, z], max(ea, es)/2+1.1)); nb = nb[~np.isin(nb, i)]
        aussen = (np.abs(XZ[nb, 0]*-dz+XZ[nb, 1]*dx-am) > ea/2+.2) | (np.abs(XZ[nb, 0]*dx+XZ[nb, 1]*dz-sm) > es/2+.2); ri, inn = nb[aussen], nb[~aussen]
        if len(ri) < 5 or (np.abs(r[ri]) < 0.28).mean() < 0.55: continue
        h = np.median(np.sort(r[i])[-max(2, n//2):])-np.median(r[ri]); top = np.sort(p[:, 1])[-max(1, min(3, n//2)):].mean()
        voll = n/(n+(r[inn] < 0.2).sum()) if len(inn) else 1.0; streu = np.std(np.sort(p[:, 1])[-max(3, int(.6*n)):]); f = min(1.5, (n+1)/(n-1))
        w, t = float(np.clip(ea*f, .4, 2.4)), float(np.clip(es*f, .4, 2.4))
        # 3D-Modell: steht dort 2025 etwas, und welche Farbe hat es?
        pm, cm, nm = M.proben(*M.dreiecke(x-1.6, x+1.6, z-1.6, z+1.6), 0.05, rng); m = None; ton = None
        if len(pm):
            dm, wm = G.dachhoehe(fl, pm[:, 0], pm[:, 2]); u = np.abs(-(pm[:, 0]-x)*dz+(pm[:, 2]-z)*dx); v = np.abs((pm[:, 0]-x)*dx+(pm[:, 2]-z)*dz); auf = wm >= 0
            nah = auf & (u < w/2+.25) & (v < t/2+.25); um = auf & (u < w/2+1.2) & (v < t/2+1.2) & ~((u < w/2+.5) & (v < t/2+.5))
            if nah.sum() >= 8 and um.sum() >= 20:
                rm = np.full(len(pm), -np.inf); rm[auf] = pm[auf, 1]-dm[auf]; ba = np.median(rm[um]); m = float(np.percentile(rm[nah], 96)-ba)
                k = nah & (rm > ba+.35) & (np.abs(nm[:, 1]) < .55)
                if k.sum() > 12: ton = np.median(cm[k], 0)
        dr, e = rand(b, x, z); traufe = abs(e[0]*dx+e[1]*dz) < 0.5; ga = in_gaube(b, x, z)
        echt = n >= 6 and streu <= .06 and voll >= .5 and min(w, t) >= .55 and .7 <= h <= 3.6 and (m is None or m >= .12) and not (ga and h < .9 and max(w, t) > 1.5)
        if h < .55 or h > 4.5 or streu > .35 or max(w, t) > 1.5 and h < 1.0: continue
        if max(w, t) > (2.3 if echt and min(w, t) <= 1.25 else 1.9) or min(w, t) <= .42 and max(w, t) > 1.1: continue
        if dr < .45 and traufe and not echt or ga and (h < 1.2 or min(w, t) < .55) and not echt: continue
        if m is not None and m < .1 and n < 7 or n < 4 and (m is None or m < .3) or voll < .42 and (m is None or m < .35): continue
        if dr < .7 and any(o is not b and o['y1'] > top-.3 and o['y1']-o['y0'] > 3 and rand(o, x, z)[0] < .7 for o in NAH.get(b['id'], [])): continue   # Wand vom höheren Nachbarhaus
        aus.append(dict(x=x, z=z, dx=dx, dz=dz, w=w, t=t, top=top, n=n, h=h, ton=ton))
    return sorted(aus, key=lambda a: -a['n']*min(2, a['h']))[:3]

NAH = {}
def _nachbarn():
    bb = np.array([[*np.array(b['g'][0]).reshape(-1, 2).min(0), *np.array(b['g'][0]).reshape(-1, 2).max(0)] for b in G.B])
    for i, b in enumerate(G.B):
        m = (bb[:, 0] < bb[i, 2]+1) & (bb[:, 2] > bb[i, 0]-1) & (bb[:, 1] < bb[i, 3]+1) & (bb[:, 3] > bb[i, 1]-1); m[i] = False; NAH[b['id']] = [G.B[k] for k in np.flatnonzero(m)]

def _arbeit(ids):
    if not NAH: _nachbarn()
    rng = np.random.default_rng(3); aus = {}
    for i in ids:
        b = G.B[i]
        if b['id'] in G.VON_HAND_GEBAUT: continue
        z = []
        for a in suche(b, rng):
            los = np.random.default_rng(int(abs(a['x']*97+a['z']*131)) & 0xffff).random()         # Farbe nicht zu sehen: würfeln wie die gemessenen
            art, hell = farbe(a['ton']) if a['ton'] is not None else ((SCHIEFER, 80) if los < .5 else (PUTZ, 135+60*((los*7) % 1)) if los < .92 else (ZIEGEL, 110))
            z.append([round(float(v), k) for v, k in ((a['x'], 2), (a['z'], 2), (a['dx'], 3), (a['dz'], 3), (a['w'], 2), (a['t'], 2), (a['top'], 2))]+[art, int(hell)])
        if z: aus[b['id']] = z
    return aus

if __name__ == '__main__':
    t0 = time.time(); G._laden(); ids = sorted(range(len(G.B)), key=lambda i: (int(G.B[i]['g'][0][0]//60), G.B[i]['g'][0][1]))
    with Pool(max(1, min(7, (os.cpu_count() or 2)-1))) as p: r = p.map(_arbeit, [ids[len(ids)*k//49:len(ids)*(k+1)//49] for k in range(49)], chunksize=1)
    K = {}
    for a in r: K.update(a)
    K = {b['id']: K[b['id']] for b in G.B if b['id'] in K}; assert not G.VON_HAND_GEBAUT & set(K)
    with open(G.MUCH+'kamine.json', 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n"info":"Schornsteine aus Laserdaten und 3D-Mesh (Geobasis NRW, dl-de/zero-2-0), erzeugt von tools/kamine_finden.py. Je Schornstein: x, z, dx, dz (quer zum First), Breite am First, Tiefe, Oberkante, Art (0 Ziegel, 1 Schiefer, 2 Putz), Helligkeit",\n"k":{\n')
        f.write(',\n'.join(f'"{i}":{json.dumps(v, separators=(",", ":"))}' for i, v in K.items())); f.write('\n}}\n')
    alle = [e for v in K.values() for e in v]; print(len(alle), 'Schornsteine an', len(K), 'Häusern', Counter(e[7] for e in alle), Counter(len(v) for v in K.values()), round(time.time()-t0), 's')
