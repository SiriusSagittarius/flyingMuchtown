#!/usr/bin/env python3
"""
Dächer von Anbauten, Erkern und Quergiebeln ins Hauptdach verlängern  →  assets/nrw/much/anbaudaecher.json

Im amtlichen 3D-Modell (LoD2) endet das Dach eines Anbaus oft an einer senkrechten Wand mitten im Hauptdach. In echt läuft es
weiter, bis es auf die Dachfläche trifft (Kehle). Das Werkzeug sucht solche Stufen, verlängert die Dachfläche des Anbaus bis zur
Kehle und behält das Stück nur, wenn die Laserpunkte wirklich darauf liegen und nicht auf dem Hauptdach.
Je Stück: Eckpunkte [x, Höhe, z, Höhe des Hauptdachs darunter], dazu die Kanten, an denen eine Wange (kleine Wand) stehen muss.

AUSGENOMMEN sind die von Hand gebauten Häuser (VON_HAND_GEBAUT in gauben_finden.py) und die Märkte.
Aufruf (aus dem Projektordner, rund 15 s):  python tools/anbaudaecher_finden.py      Braucht numpy und scipy.
Danach gauben_finden.py und kamine_finden.py laufen lassen: sie rechnen mit den verlängerten Dächern.
Daten: Geobasis NRW, dl-de/zero-2-0
"""
import json, math, os, sys, time
from collections import defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gauben_finden as G

MAERKTE = {'DENW46AL1000UrQD', 'DENW46AL1tH000EQ', 'DENW46AL1tH000Eh', 'DENW46AL5na0001t', 'DENW46AL5na00024'}      # much-maerkte.js
RAUS = G.VON_HAND_GEBAUT | MAERKTE | {'DENW46AL1000TlUk'}               # Talstraße 11: dort sitzen Tonnengauben, keine Anbauten
WEIT = 7.0                                            # so weit reicht ein Anbaudach höchstens ins Hauptdach (m)
TROTZDEM = {'DENW46AL1000Uqhs', 'DENW46AL1000UrVO'}       # angesehen und richtig, obwohl die Wangen etwas größer sind
WEG = []                                              # verworfene Stücke (zum Nachsehen)
GRENZE = 0.3                                          # Wangenfläche je Dachfläche: darüber ist es kein Quergiebel
B = json.load(open(G.MUCH+'buildings.json', encoding='utf-8'))['b']      # Dächer, wie sie im amtlichen Modell stehen

FL = []
for n, b in enumerate(B):
    for f in G.flaechen(b):
        f['b'] = n; f['mm'] = (*f['ring'].min(0), *f['ring'].max(0)); f['rl'] = [(float(x), float(z)) for x, z in f['ring']]; f['e'] = (float(f['p'][0, 0]), float(f['p'][0, 1]), float(f['p'][0, 2])); FL.append(f)
KORB = defaultdict(list)
for i, f in enumerate(FL):
    for gx in range(int(f['mm'][0]//10), int(f['mm'][2]//10)+1):
        for gz in range(int(f['mm'][1]//10), int(f['mm'][3]//10)+1): KORB[gx, gz].append(i)
MM = np.array([f['mm'] for f in FL]); NEIG = np.array([f['neig'] for f in FL])

def hoehe(f, x, z): return f['e'][1]-f['gx']*(x-f['e'][0])-f['gz']*(z-f['e'][2])
def drin(x, z, r):
    c = False; j = len(r)-1
    for i in range(len(r)):
        (xi, zi), (xj, zj) = r[i], r[j]
        if (zi > z) != (zj > z) and x < (xj-xi)*(z-zi)/(zj-zi)+xi: c = not c
        j = i
    return c
def oben(x, z):
    """Höchstes Dach über einem Punkt → (Höhe, Fläche) oder None"""
    best = None
    for i in KORB.get((int(x//10), int(z//10)), ()):
        f = FL[i]
        if f['mm'][0] <= x <= f['mm'][2] and f['mm'][1] <= z <= f['mm'][3] and drin(x, z, f['rl']):
            y = hoehe(f, x, z)
            if best is None or y > best[0]: best = (y, i)
    return best
def kappen(poly, f):
    """Vieleck auf die Seite f(x, z) ≥ 0 kürzen"""
    out = []; n = len(poly); v = [f(*p) for p in poly]
    for i in range(n):
        p, q = poly[i], poly[(i+1) % n]; a, b = v[i], v[(i+1) % n]
        if a >= 0: out.append(p)
        if (a >= 0) != (b >= 0): t = a/(a-b); out.append((p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t))
    return out
def flaeche(p): return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])))/2 if len(p) > 2 else 0.0
def abstand(p, a, b):
    ex, ez = b[0]-a[0], b[1]-a[1]; l = ex*ex+ez*ez; t = max(0, min(1, ((p[0]-a[0])*ex+(p[1]-a[1])*ez)/l)) if l else 0; return math.hypot(p[0]-a[0]-ex*t, p[1]-a[1]-ez*t)

def stufen():
    """Kanten einer Dachfläche, hinter denen ein tieferes Schrägdach liegt"""
    K = []
    for i, f in enumerate(FL):
        if B[f['b']]['id'] in RAUS or f['neig'] < 3: continue
        r = f['rl']; um = math.copysign(1, sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(r, r[1:]+r[:1])))
        for p, q in zip(r, r[1:]+r[:1]):
            l = math.hypot(q[0]-p[0], q[1]-p[1])
            if l < 0.8: continue
            ox, oz = um*(q[1]-p[1])/l, -um*(q[0]-p[0])/l; n = max(5, int(l/0.5)); treffer = 0
            for k in range(n):
                t = 0.08+0.84*k/(n-1); x, z = p[0]+(q[0]-p[0])*t+ox*0.15, p[1]+(q[1]-p[1])*t+oz*0.15; o = oben(x, z)
                if o and 0.25 < hoehe(f, x, z)-o[0] < 6 and FL[o[1]]['neig'] > 12: treffer += 1
            if treffer >= max(2, 0.3*n): K.append(dict(f=i, p=p, q=q, o=(ox, oz)))
    return K

def stuecke(K):
    """Je Stufenkante: verlängerte Dachfläche über jeder Hauptdachfläche, von der Kante aus zusammenhängend"""
    je = defaultdict(list); aus = []
    for k in K: je[FL[k['f']]['b']].append(k)
    for n, a in enumerate(K):
        W = FL[a['f']]; (ox, oz), p, q = a['o'], a['p'], a['q']; teil = []; a['paar'] = []
        for b in je[W['b']]:                                  # andere Hälfte desselben Anbaudachs: am First schneiden
            if b is not a and b['o'][0]*ox+b['o'][1]*oz > 0.995 and abs((b['p'][0]-p[0])*ox+(b['p'][1]-p[1])*oz) < 0.12 and \
               min(math.dist(u, v) for u in (p, q) for v in (b['p'], b['q'])) < 0.12: teil.append(b['f']); a['paar'].append(next(i for i, x in enumerate(K) if x is b))
        nah = (NEIG > 12) & (MM[:, 0] <= max(p[0], q[0])+WEIT) & (MM[:, 2] >= min(p[0], q[0])-WEIT) & (MM[:, 1] <= max(p[1], q[1])+WEIT) & (MM[:, 3] >= min(p[1], q[1])-WEIT)
        hl = math.hypot(W['gx'], W['gz']); c = (-W['gz']/hl, W['gx']/hl) if hl > 0.03 else (ox, oz)       # seitlich begrenzen: Höhenlinien (Traufe) durch die Enden
        if abs(c[0]*ox+c[1]*oz) < 0.5: c = (ox, oz)
        roh = []
        for j in np.flatnonzero(nah).tolist():
            if j == a['f'] or j in teil or B[FL[j]['b']]['id'] in RAUS: continue
            H = FL[j]; hh = math.hypot(H['gx'], H['gz'])
            if hl > 0.03 and (W['gx']*H['gx']+W['gz']*H['gz'])/(hl*hh) > 0.8: continue      # fällt zur selben Seite: kein Quergiebel, nur ein ungenaues amtliches Dach
            P = kappen(H['rl'], lambda x, z: (x-p[0])*ox+(z-p[1])*oz)
            if len(P) > 2: P = kappen(P, lambda x, z: WEIT-((x-p[0])*ox+(z-p[1])*oz))
            if len(P) > 2: P = kappen(P, lambda x, z: hoehe(W, x, z)-hoehe(H, x, z)-0.01)
            for w in teil:
                if len(P) > 2: P = kappen(P, lambda x, z: hoehe(FL[w], x, z)-hoehe(W, x, z))
            for e, s in ((p, q), (q, p)):
                nx, nz = -c[1], c[0]
                if (s[0]-e[0])*nx+(s[1]-e[1])*nz < 0: nx, nz = -nx, -nz
                if len(P) > 2: P = kappen(P, lambda x, z: (x-e[0])*nx+(z-e[1])*nz+0.02)
            P = [v for i, v in enumerate(P) if math.dist(v, P[i-1]) > 0.02]
            if flaeche(P) > 0.05: roh.append(dict(w=a['f'], m=j, k=n, P=P))
        # nur was über gemeinsame Kanten an der Stufe hängt (jenseits des Hauptfirsts liegt das Anbaudach sonst wieder höher)
        beruehrt = lambda P, u, v: sum(abstand(x, u, v) < 0.06 for x in P) >= 2 or sum(abstand(x, *e) < 0.06 for e in zip(P, P[1:]+P[:1]) for x in (u, v)) >= 2
        dran = [s for s in roh if beruehrt(s['P'], p, q)]; rest = [s for s in roh if s not in dran]; neu = dran
        while neu:
            neu = [s for s in rest if any(beruehrt(s['P'], u, v) and math.dist(u, v) > 0.2 for d in neu for u, v in zip(d['P'], d['P'][1:]+d['P'][:1]))]; dran = dran+neu; rest = [s for s in rest if s not in neu]
        aus += dran
    return aus

def pruefen(S, K):
    """Liegen die Laserpunkte auf der verlängerten Fläche? Je Stufenkante zusammen beurteilt, dazu jedes größere Stück für sich"""
    je = defaultdict(list)
    for s in S:
        W, H = FL[s['w']], FL[s['m']]; r = np.array(s['P']); q = G.punkte(r[:, 0].min(), r[:, 0].max(), r[:, 1].min(), r[:, 1].max())
        if len(q): q = q[G.in_poly(q[:, 0], q[:, 2], r)]
        if len(q): q = q[hoehe(W, q[:, 0], q[:, 2])-hoehe(H, q[:, 0], q[:, 2]) > 0.3]
        s['n'] = len(q); s['A'] = flaeche(s['P']); dw, dh = (np.abs(q[:, 1]-hoehe(f, q[:, 0], q[:, 2])) if len(q) else np.zeros(0) for f in (W, H))
        s['auf'] = int((dw < 0.27).sum()); s['unter'] = int((dh < 0.2).sum()); s['nah'] = int(((dw < dh)&(dw < 0.8)).sum()); je[s['k']].append(s)
    summe = lambda L, k: sum(s[k] for s in L); gut = []
    fest = {k for k, L in je.items() if summe(L, 'n') >= 6 and summe(L, 'auf') >= 0.55*summe(L, 'n') and summe(L, 'unter') <= 0.3*summe(L, 'n') and summe(L, 'A') >= 0.5}
    # ist eine Hälfte des Giebels sicher, reicht bei der anderen, dass die Punkte näher am Anbaudach liegen als am Hauptdach
    halb = {k for k, L in je.items() if k not in fest and any(o in fest for o in K[k]['paar']) and summe(L, 'nah') >= 0.65*summe(L, 'n')}
    for k in fest | halb: gut += [s for s in je[k] if s['n'] < 6 or s['auf'] >= 0.45*s['n'] or k in halb and s['nah'] >= 0.6*s['n']]
    return gut

def wangen(S, K):
    """Kanten, an denen das verlängerte Dach frei über dem Hauptdach steht: dort gehört eine kleine Wand hin"""
    kanten = defaultdict(list); am_haus = defaultdict(set)
    for s in S:
        am_haus[FL[s['w']]['b']].add(s['k'])
        for u, v in zip(s['P'], s['P'][1:]+s['P'][:1]): kanten[s['k']].append((u, v, s))
    for s in S:
        W, H = FL[s['w']], FL[s['m']]; k = K[s['k']]; P = s['P']; s['wange'] = []; s['frei'] = 0.0
        for i, (u, v) in enumerate(zip(P, P[1:]+P[:1])):
            m = ((u[0]+v[0])/2, (u[1]+v[1])/2); d = [hoehe(W, *t)-hoehe(H, *t) for t in (u, v)]
            if max(d) < 0.08 or abstand(m, k['p'], k['q']) < 0.05: continue                                                  # Kehle oder Anschluss an den Anbau
            if any(o is not s and abstand(m, a, b) < 0.04 for a, b, o in kanten[s['k']]): continue                            # weiter auf der Nachbarfläche
            if any(o['w'] != s['w'] and abstand(m, a, b) < 0.06 for n in am_haus[W['b']] if n != s['k'] for a, b, o in kanten[n]): continue      # First: andere Dachhälfte
            s['wange'].append(i); s['frei'] += math.dist(u, v)*max(0, sum(d)/2)
    return S

def nur_giebel(S, K):
    """Behalten, was wie ein Quergiebel ausläuft. Stücke, die mit großen Wänden im Dach stehen, sind keine"""
    zu = {}; aus = []
    for s in S:                                              # beide Hälften eines Giebels gehören zusammen
        z = min([s['k'], *K[s['k']]['paar']]); zu.setdefault((z, FL[s['m']]['b']), []).append(s)
    for L in zu.values():
        A = sum(s['A'] for s in L); frei = sum(s['frei'] for s in L)
        for s in L: s['rate'] = frei/A
        if A >= 0.8 and frei < (GRENZE if B[FL[L[0]['w']]['b']]['id'] not in TROTZDEM else 0.4)*A+0.1: aus += L
        else: WEG.extend(L)
    return aus

def ohne_doppelte(S):
    """Überdecken sich zwei Stücke, bleibt das höhere (sonst flimmern zwei Flächen ineinander)"""
    from shapely.geometry import Polygon
    S = sorted(S, key=lambda s: -s['A']); aus = []
    for s in S:
        p = Polygon(s['P']).buffer(0); c = p.representative_point(); y = hoehe(FL[s['w']], c.x, c.y)
        if any(o['poly'].intersection(p).area > 0.6*p.area and hoehe(FL[o['w']], c.x, c.y) >= y-0.05 for o in aus): continue
        s['poly'] = p; aus.append(s)
    return aus


if __name__ == '__main__':
    t0 = time.time(); K = stufen(); S = nur_giebel(wangen(ohne_doppelte(pruefen(stuecke(K), K)), K), K); aus = defaultdict(list)
    for s in wangen(S, K):
        W, H = FL[s['w']], FL[s['m']]
        aus[B[W['b']]['id']].append([[[round(x, 2), round(hoehe(W, x, z), 2), round(z, 2), round(hoehe(H, x, z), 2)] for x, z in s['P']], s['wange']])
    with open(G.MUCH+'anbaudaecher.json', 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n"info":"Anbaudaecher bis zur Kehle verlaengert (tools/anbaudaecher_finden.py), Geobasis NRW dl-de/zero-2-0. Je Stueck: Ecken [x, Hoehe, z, Hauptdach darunter], Kanten mit Wange",\n"a":{\n')
        f.write(',\n'.join(f'"{i}":{json.dumps(v, separators=(",", ":"))}' for i, v in aus.items())); f.write('\n}}\n')
    if '--weg' in sys.argv:                                  # verworfene Stücke im selben Format, dazu die Wangenrate je Haus
        w = defaultdict(list)
        for s in WEG: w[B[FL[s['w']]['b']]['id']].append([[[round(x, 2), round(hoehe(FL[s['w']], x, z), 2), round(z, 2), round(hoehe(FL[s['m']], x, z), 2)] for x, z in s['P']], s['wange'], round(s['rate'], 2)])
        json.dump({'a': w}, open(sys.argv[sys.argv.index('--weg')+1], 'w'))
    print(f'{len(FL)} Dachflächen, {len(K)} Stufen, {len(S)} Stücke an {len(aus)} Häusern, {sum(s["A"] for s in S):.0f} m², {time.time()-t0:.0f} s')
