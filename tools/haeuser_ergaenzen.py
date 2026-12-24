#!/usr/bin/env python3
"""
Häuser und Garagen in Much, die im Kataster stehen, denen das Land aber kein 3D-Modell gibt → hinten an buildings.json, dazu Tor, Tür und
Fenster in fassaden.json. Die meisten sind Garagen im Hang: Ihr flaches Dach steckt im amtlichen Gelände, im Spiel stand dort ein grauer
Erdhügel. Hier wird er abgetragen und die Garage hingestellt.
Außerdem: Erdhügel vor Garagen und Schuppen, die ein amtliches Modell haben (Liste HUEGEL), ihre Wände bis auf den neuen Boden verlängert,
die Tore daraufgesetzt und fehlende ergänzt.

    python tools/haeuser_ergaenzen.py

Nach much_bach.py, daecher_richten.py und fassaden_finden.py laufen lassen, vor vordaecher_oeffnen.py und luftbild_putzen.py; beliebig oft.
Danach MUCH_V und FASSADEN_V in src/nrw-level.js hochzählen. Nicht dabei sind unterirdische Garagen, der Wasserbehälter bei (412, 285), die Baustelle am Kreisel und die
beiden Neubauten bei (-607, 245), von denen es noch kein Luftbild gibt. Dachhöhen: Gelände auf dem Dach; bei (261, -65), (1415, 88) geschätzt.
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from much_holen import MUCH, Q, ablegen
from much_bauen import gelaende_lesen, gelaende_schreiben, lies

# Kennung im Kataster (ohne BL): Dachhöhe im Spiel, Wandfarbe, Öffnungen [Punkt vor der Wand, Breite, Höhe, Art (4 Tor, 3 Haustür, 0 Fenster), über dem Boden, von der Wandmitte]
NEU = {
    'DENW46AL1000UqS3': (34.73, '#d9d5cb', [((-508.5, 455.0), 240, 206, 4, 0, 0)]),        # (-514, 468)
    'DENW46AL1000UvAG': (32.70, '#d8cdbd', [((-378.0, 507.0), 490, 208, 4, 0, 0)]),        # (-381, 516), mit Gründach
    'DENW46AL1000Uqol': (-5.42, '#e6e3db', [((248.0, -198.0), 250, 211, 4, 0, 0)]),        # (251, -188)
    'DENW46AL1000UqAM': (27.96, '#cfc9bf', [((-407.0, 274.5), 240, 206, 4, 0, 0)]),        # (-413, 268)
    'DENW46AL1000Uqc4': (29.20, '#e9e6de', [((-466.0, 365.0), 240, 206, 4, 0, 0)]),        # (-474, 361)
    'DENW46AL1000UrHS': (34.62, '#efece4', [((-366.0, -17.5), 240, 206, 4, 0, 0)]),        # (-374, -19)
    'DENW46AL1000Uv6l': (-2.93, '#e4e1d9', [((122.2, 9.0), 490, 208, 4, 0, 0)]),           # (123, 0)
    'DENW46AL1000Uqre': (0.12, '#e6e1d4', [((58.6, 37.0), 240, 206, 4, 0, 0)]),            # (57, 45)
    'DENW46AL7W0000Ci': (-22.74, '#dcd8cf', []),                                           # (710, 182), Dach als Terrasse
    'DENW46AL1000UrH5': (0.62, '#69595c', [((268.0, -64.8), 105, 212, 3, 0, -200), ((268.0, -64.8), 150, 100, 0, 100, 60), ((268.0, -64.8), 150, 100, 0, 100, 260),
                                           ((261.0, -73.0), 150, 100, 0, 100, -130), ((261.0, -73.0), 150, 100, 0, 100, 130)]),       # (261, -65), hinter Hauptstraße 27
    'DENW46AL6V90003f': (27.75, '#ffffff', None),                                          # (1415, 88), Carport auf Pfosten
}
SCHIEFER = {'DENW46AL1000UrH5'}
# Häuser mit amtlichem Modell, vor denen ihr eigenes Dach als Erdhügel im Gelände steckt (im Spiel angesehen: hier hilft Abtragen, an
# etwa 120 weiteren Stellen ist es eine echte Böschung). Mit Punkt = Garage, die noch kein Tor hatte: Punkt vor der Torseite
HUEGEL = {'DENW46AL7W00004n': None, 'DENW46AL96w0002n': None, 'DENW46AL1000UrHU': None, 'DENW46AL1000Uqhb': (27.1, 33.5), 'DENW46AL1000Ur7B': None, 'DENW46AL1000UqJ7': None,
          'DENW46AL1000UqaA': (111.1, 264.3), 'DENW46AL25R0001d': None, 'DENW46AL1000UrJw': (-12.7, 609.6), 'DENW46AL1000Upzf': (-402.7, 274.6), 'DENW46AL1000UqEA': (208.9, 288.6),
          'DENW46AL1000UqaB': None, 'DENW46AL1000UrJb': None, 'DENW46AL1000UqgY': None, 'DENW46AL1000UqsQ': None, 'DENW46AL1000UrMy': None, 'DENW46AL1000UqmT': (247.0, 465.6),
          'DENW46AL5aq0000Z': None, 'DENW46AL1000UqI5': (-285.1, -317.9), 'DENW46AL1000UqNE': None, 'DENW46AL1000Uq6x': None, 'DENW46AL1000UrOB': None, 'DENW46AL1000UrVx': None,
          'DENW46AL1000Uq32': None, 'DENW46AL1000UqPD': None, 'DENW46AL5jO000aG': None, 'DENW46AL1000UqRg': None, 'DENW46AL8Sx0009w': None, 'DENW46AL1000Ur99': None,
          'DENW46AL1000Uqga': None, 'DENW46AL1000UqZn': None}
# Reste, an die die Regel nicht herankommt: Rechteck (x0, z0, x1, z1), darin liegt das Gelände höchstens so hoch
EBEN = [((23.6, 40.6, 27.4, 43.4), -2.0),               # enge Einfahrt zwischen Talstraße 6 und der Garage davor
        ((-402.6, 435.4, -399.6, 437.5), 22.75),        # zwischen den Garagen Kremersiefen 6 und 8
        ((103.4, 271.4, 105.6, 273.4), 8.9),            # Garage Hohe Fuhr 4
        ((-517.5, 459.5, -513.5, 464.5), 32.0),         # Eltersbach 23: flaches Vordach
        ((-519.5, 457.5, -515.5, 461.5), 32.0)]         # Eltersbach 23: Ecke neben der Haustür
RAND = 1.9                                              # so weit vor der Wand reicht der Hügel ins Gelände (das Raster hat 1 m)
KENN = 'erg'                                            # Merkmal in buildings.json: von diesem Werkzeug


def huelle(p):
    """Konvexe Hülle ohne Punkte, die fast auf einer Geraden liegen: vier Ecken, gegen den Uhrzeigersinn in (x, z)"""
    p = sorted(set(map(tuple, p))); kreuz = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    def halb(q):
        h = []
        for c in q:
            while len(h) > 1 and kreuz(h[-2], h[-1], c) <= 0: h.pop()
            h.append(c)
        return h[:-1]
    h = halb(p)+halb(p[::-1])
    while len(h) > 4:                                   # die Ecke, die am wenigsten Fläche bringt, fällt weg
        f = [abs(kreuz(h[i-1], h[i], h[(i+1) % len(h)])) for i in range(len(h))]; h.pop(int(np.argmin(f)))
    return h


def innen(p, x, z):
    d = False
    for i in range(len(p)):
        (ax, az), (bx, bz) = p[i], p[i-1]
        if (az > z) != (bz > z) and x < (bx-ax)*(z-az)/(bz-az)+ax: d = not d
    return d


def kanten(p):
    """je Seite: Anfang, Ende, Länge, Richtung nach außen"""
    aus = []
    for i in range(len(p)):
        a, b = np.array(p[i], float), np.array(p[(i+1) % len(p)], float); L = math.hypot(*(b-a))
        if L > 0.05: n = np.array([(b-a)[1], -(b-a)[0]])/L; aus.append((a, b, L, -n if innen(p, *((a+b)/2+n*0.03)) else n))
    return aus


class Boden:
    """Gelände im 1-m-Raster (änderbar) und die Grundrisse aller Häuser"""
    def __init__(s, B):
        H, T = gelaende_lesen(); s.H = H.copy(); s.x0, s.z0 = T['x0'], T['z0']; s.ringe = [ecken(g) for b in B for g in b['g']]; s.da = s.ringe
        s.kasten = np.array([(min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q)) for q in s.ringe])
    def nah(s, p, um=5):
        """ab hier nur noch die Häuser um p ansehen (schneller)"""
        X, Z = [q[0] for q in p], [q[1] for q in p]; K = s.kasten
        s.da = [s.ringe[i] for i in np.flatnonzero((K[:, 0] <= max(X)+um) & (K[:, 2] >= min(X)-um) & (K[:, 1] <= max(Z)+um) & (K[:, 3] >= min(Z)-um))]
    def haus(s, x, z): return any(innen(r, x, z) for r in s.da)
    def hoehe(s, x, z, H=None):
        H = s.H if H is None else H; i, j = x-s.x0, z-s.z0; a, b = int(math.floor(i)), int(math.floor(j)); u, v = i-a, j-b
        return float((H[b, a]*(1-u)+H[b, a+1]*u)*(1-v)+(H[b+1, a]*(1-u)+H[b+1, a+1]*u)*v)


def ecken(g):
    """Ring aus buildings.json als Punkte, ohne doppelte"""
    p = [(g[i], g[i+1]) for i in range(0, len(g)-1, 2)]
    return [q for i, q in enumerate(p) if math.hypot(q[0]-p[i-1][0], q[1]-p[i-1][1]) > 0.02] or p


def dachhoehe(b):
    """Dach über einem Punkt; daneben die niedrigste Traufe"""
    F = []; tief = min(min(q[1::3]) for q in b['r'])
    for r in b['r']:
        q = np.array(r, float).reshape(-1, 3); c = np.roll(q, -1, 0); n = np.array([((q[:, 1]-c[:, 1])*(q[:, 2]+c[:, 2])).sum(), ((q[:, 2]-c[:, 2])*(q[:, 0]+c[:, 0])).sum(), ((q[:, 0]-c[:, 0])*(q[:, 1]+c[:, 1])).sum()])
        if abs(n[1]) > 0.2*np.linalg.norm(n): m = q.mean(0); F.append(([(x, z) for x, _, z in q], m, n[0]/n[1], n[2]/n[1]))
    def h(x, z):
        y = [m[1]-(x-m[0])*u-(z-m[2])*v for p, m, u, v in F if innen(p, x, z)]; return max(y) if y else tief
    return h


def abtragen(B, p, dach):
    """Das amtliche Gelände enthält viele flache Garagendächer, im 1-m-Raster wird daraus ein Erdhügel vor der Wand. Wo eine Seite frei steht,
    kommt das Gelände 2 m vor der Wand bis an das Haus. Zurück: Länge der befreiten Wände; 0, wenn dort nichts (mehr) steckt"""
    B.nah(p); K = [(*map(float, a), *map(float, b), l, *map(float, n)) for a, b, l, n in kanten(p)]; lang = 0; frei = []; weit = RAND+0.1; aus = []
    X0, Z0 = math.floor(min(q[0] for q in p))-7, math.floor(min(q[1] for q in p))-7; X1, Z1 = math.ceil(max(q[0] for q in p))+8, math.ceil(max(q[1] for q in p))+8
    A = B.H[Z0-B.z0:Z1-B.z0, X0-B.x0:X1-B.x0].tolist()
    def ho(x, z):
        i, j = x-X0, z-Z0; a, b = int(i), int(j); u, v = i-a, j-b; o, w = A[b], A[b+1]
        return (o[a]*(1-u)+o[a+1]*u)*(1-v)+(w[a]*(1-u)+w[a+1]*u)*v
    def stelle(ax, az, bx, bz, l, nx, nz, t):
        """(Boden 2 m davor, Dach, Hügel?) an einer Stelle der Wand; None an der Wand zum Nachbarn"""
        x, z = ax+(bx-ax)*t, az+(bz-az)*t
        if B.haus(x+nx*weit, z+nz*weit) or B.haus(x+nx*0.3, z+nz*0.3): return None
        e = ho(x+nx*weit, z+nz*weit); d = dach(x-nx*0.4, z-nz*0.4); stufe = ho(x+nx*0.15, z+nz*0.15)-e
        if d-e <= 0.5 or stufe <= 0.3: return e, d, False
        drin = max([ho(x-nx*s, z-nz*s) for s in (0.3, 0.8, 1.3) if innen(p, x-nx*s, z-nz*s)], default=-1e9)
        # Hügel: gleich hinter der Wand steht das Gelände (fast) so hoch wie das Dach, oder es springt an der Wand und ist davor eben
        return e, d, drin > d-0.9 or drin-e > 0.6*(d-e) or drin-e > 1 and e-ho(x+nx*4, z+nz*4) < stufe/2
    for k in K:
        m = max(1, round(k[4]/0.5)); S = [stelle(*k, (i+0.5)/m) for i in range(m)]; frei.append(S); lang += sum(k[4]/m for q in S if q and q[2])
    if lang < 0.4: return 0
    for z in range(Z0+5, Z1-5):
        for x in range(X0+5, X1-5):
            L = []; j, i = z-B.z0, x-B.x0; drin = innen(p, x, z); alt = A[z-Z0][x-X0]; neu = alt; nachbar = not drin and B.haus(x, z)
            for (ax, az, bx, bz, l, nx, nz), S in zip(K, frei):
                t = min(1, max(0, ((x-ax)*(bx-ax)+(z-az)*(bz-az))/l/l)); fx, fz = ax+(bx-ax)*t, az+(bz-az)*t; m = min(len(S)-1, int(t*len(S)))
                s = min((k for k in range(max(0, m-3), min(len(S), m+4)) if S[k]), key=lambda k: abs(k-m), default=None)      # enge Einfahrt: nächste Stelle, vor der Platz ist
                L.append((math.hypot(x-fx, z-fz), None if s is None else S[s], any(s and s[2] for s in S[max(0, m-3):m+4]), fx, fz, nx, nz))
            L.sort(key=lambda k: k[0])
            vorn = [(k[0], k[1][0]) for k in L if k[1] and k[1][1]-k[1][0] > 0.5 and k[2]]; hinten = [(k[0], k[1][1]) for k in L if k[1] and k[1][1]-k[1][0] <= 0.5]
            if drin or nachbar:                         # unter dem Haus: sieht man nur, weil das Raster von dort bis vor die Wand reicht
                if vorn and vorn[0][0] < (1.6 if drin else 1.45): neu = hinten[0][1]-0.08 if hinten and hinten[0][0] < 1.05 and vorn[0][0] > 1 else vorn[0][1]
            elif vorn and vorn[0][0] < RAND:
                d, s, h, fx, fz, nx, nz = next(k for k in L if k[2] and k[1]); r = weit/max(d, 1e-6); qx, qz = fx+(x-fx)*r, fz+(z-fz)*r
                e = vorn[0][1] if B.haus(qx, qz) else ho(qx, qz)
                if dach(fx-nx*0.4, fz-nz*0.4)-e > 0.5: neu = e
            if neu < alt-0.005: aus.append((j, i, neu, alt-neu))
    if max((k[3] for k in aus), default=0) < 0.06: return 0             # schon abgetragen: nichts mehr ändern, auch keine Zentimeter
    for j, i, neu, _ in aus: B.H[j, i] = neu
    return lang


def waende(G, b):
    """Wände bis unter das neue Gelände verlängern, sonst schwebt das Haus"""
    tief = []
    for g in b['g']:
        for a, e, l, n in kanten(ecken(g)):
            for t in (0.05, 0.25, 0.5, 0.75, 0.95):
                q = a+(e-a)*t+n*0.3
                if not G.haus(*q): tief.append(G.hoehe(*q))
    neu = round(min(tief)-0.3, 2) if tief else b['y0']
    if neu < b['y0']-0.05:
        b['w'] = [[neu if i % 3 == 1 and v < b['y0']+0.05 else v for i, v in enumerate(w)] for w in b['w']]; b['y0'] = neu


def tore(G, b, F):
    """Garagentore auf das neue Gelände setzen; fehlt eins, kommt es auf die Seite, die in HUEGEL steht"""
    from fassaden_finden import gruppen
    e = F['h'].get(b['id']); W = gruppen(b); dach = dachhoehe(b)
    def punkt(g, u, ab):
        """Stelle u auf der Wand, ab Meter davor. Eine Gruppe kann versetzte Wandstücke haben: es zählt das vorderste an dieser Stelle (wie im Spiel)"""
        d = [float((q[:, 0]*g['nx']+q[:, 2]*g['nz']).mean()) for q in g['p'] if (q[:, 0]*g['nz']-q[:, 2]*g['nx']).min()-0.02 <= u <= (q[:, 0]*g['nz']-q[:, 2]*g['nx']).max()+0.02]
        o = (max(d) if d else g['off'])+ab; return u*g['nz']+o*g['nx'], -u*g['nx']+o*g['nz']
    if not e: return
    def masse(g, u, br):
        """(Unterkante, Höhe) eines Tors, br Meter breit ab u"""
        y = float(np.median([G.hoehe(*punkt(g, u+br*s, 0.35)) for s in (0.1, 0.3, 0.5, 0.7, 0.9)]))+0.03; oben = min(dach(*punkt(g, u+br*s, -0.3)) for s in (0.02, 0.5, 0.98))
        return y, min(2.15, oben-y-0.28)
    def groesse(br, ho):
        q = [round(br*100), round(ho*100), 4]
        if q not in F['g']: F['g'].append(q)
        return F['g'].index(q)
    tor = lambda w, k: F['g'][w[k+2]][2] == 4; hat = False
    for w in e.get('w', []):
        for k in reversed(range(1, len(w), 3)):
            if not tor(w, k): continue
            br = F['g'][w[k+2]][0]/100; y, h = masse(W[w[0]], W[w[0]]['u0']+w[k]/100, br)
            if h < 1.8: print('   Tor weg:', b['id'], 'nur %.1f m hoch' % h); del w[k:k+3]
            else: w[k+1:k+3] = [round(y*100), groesse(br, h)]; hat = True
    if not hat and HUEGEL[b['id']]:
        x, z = HUEGEL[b['id']]; best = None
        for k, g in enumerate(W):
            B = g['u1']-g['u0']; br = 2.4 if B < 2.85 else 2.5 if B < 4.7 else 4.9 if B < 6.6 else 2.5
            if B < 2.3 or x*g['nx']+z*g['nz'] < g['off']+0.5: continue
            for u in np.arange(g['u0']+0.1, g['u1']-min(br, B-0.2)-0.05, 0.1) if B > br+0.2 else [g['u0']+0.1]:
                b2 = min(br, B-0.2); q = [punkt(g, u+b2*s, ab) for s in (0.05, 0.5, 0.95) for ab in (0.3, 1.5)]
                if any(G.haus(*c) for c in q): continue
                y, h = masse(g, u, b2); m = punkt(g, u+b2/2, 0); d = math.hypot(x-m[0], z-m[1]); schief = abs(u+b2/2-(g['u0']+g['u1'])/2)
                if h >= 1.8 and (best is None or d+schief < best[0]): best = (d+schief, k, u-g['u0'], y, b2, h)
        if best: _, k, u, y, b2, h = best; e.setdefault('w', []).append([k, round(u*100), round(y*100), groesse(b2, h)]); e.setdefault('t', [0, '#f1efe9'] if hash_(b) % 2 else [1, '#e4e1d9']); hat = True
        else: print('   kein Platz für ein Tor:', b['id'])
    if 'w' in e:
        e['w'] = [w for w in e['w'] if len(w) > 1]
        if not e['w']: del e['w']
    return hat


def hash_(b): return sum(map(ord, b['id']))


def haufen(B, F, G):
    """Die Erdhügel vor den Häusern aus HUEGEL abtragen, Wände und Tore anpassen"""
    da = [(b, dachhoehe(b)) for b in B if b['id'] in HUEGEL and not b.get(KENN)]; weg = {}
    for _ in range(4):                                  # mehrmals: der Hügel vom Nachbarn verfälscht sonst die Höhe vor der Wand
        neu = [b for b, dach in da if sum(abtragen(G, ecken(g), dach) for g in b['g'])]; weg.update((b['id'], b) for b in neu)
        if not neu: break
    for (ax, az, bx, bz), h in EBEN:
        t = G.H[math.ceil(az)-G.z0:math.floor(bz)-G.z0+1, math.ceil(ax)-G.x0:math.floor(bx)-G.x0+1]; np.minimum(t, h, out=t)
    for b in weg.values():
        G.nah(ecken(b['g'][0]), 12); waende(G, b)
        if b['fn'] == '31001_2460' and not tore(G, b, F): print('   ohne Tor:', b['id'], 'Mitte %.0f %.0f' % tuple(np.mean(ecken(b['g'][0]), 0)))
    print(len(weg), 'Erdhügel vor Garagen und Schuppen abgetragen'); return list(weg)


def main():
    B = lies(MUCH+'buildings.json'); F = lies(MUCH+'fassaden.json'); H, T = gelaende_lesen(); H = H.copy(); x0, z0 = T['x0'], T['z0']; neu = []
    B['b'] = [b for b in B['b'] if not b.get(KENN)]; da = {b['id'] for b in B['b']}
    grund = {a['a']['oid'][:-2]: a['r'][0][1] for a in lies(Q+'alkis_GebaeudeBauwerk.json')}
    andere = [[(g[i], g[i+1]) for i in range(0, len(g)-1, 2)] for b in B['b'] for g in b['g']]
    kasten = np.array([(min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q)) for q in andere])
    im_haus = lambda x, z: any(innen(andere[i], x, z) for i in np.flatnonzero((kasten[:, 0] <= x) & (kasten[:, 2] >= x) & (kasten[:, 1] <= z) & (kasten[:, 3] >= z)))
    def hoehe(x, z):
        i, j = x-x0, z-z0; a, b = int(math.floor(i)), int(math.floor(j)); u, v = i-a, j-b
        return (alt[b, a]*(1-u)+alt[b, a+1]*u)*(1-v)+(alt[b+1, a]*(1-u)+alt[b+1, a+1]*u)*v
    for nr, (dach, farbe, offen) in NEU.items():
        if nr in da: print(nr, 'hat jetzt ein amtliches Modell, übersprungen'); F['h'].pop(nr, None); F['d'].pop(nr, None); continue
        p = huelle(grund[nr]); K = kanten(p); alt = H.copy()
        ab = [min(q[k] for q in p) for k in (0, 1)]; bis = [max(q[k] for q in p) for k in (0, 1)]
        punkte = []                                     # Rasterpunkte im Grundriss und bis RAND davor: Abstand zu jeder Seite, dort Gelände 2 m weiter draußen
        for z in range(math.floor(ab[1]-3), math.ceil(bis[1]+3)+1):
            for x in range(math.floor(ab[0]-3), math.ceil(bis[0]+3)+1):
                L = []
                for a, b, l, n in K:
                    t = min(1, max(0, (np.array([x, z])-a) @ (b-a)/l/l)); f = a+(b-a)*t; d = math.hypot(x-f[0], z-f[1]); q = f+n*(RAND+0.1); L.append((d, None if im_haus(*q) else hoehe(*q), f))
                d, _, f = min(L, key=lambda k: k[0]); drin = innen(p, x, z)
                if drin or d < RAND: punkte.append((x, z, drin, d, f, L))
        frei = lambda e: e is not None and dach-e > 0.5
        tief = [e for *_, L in punkte for d, e, _ in L if frei(e)]
        # Schon abgetragen? Dann bleibt das Gelände, sonst würde es bei jedem Lauf ein paar Zentimeter tiefer
        voll = any(drin and d < 1 and frei(min(L, key=lambda k: k[0])[1]) and H[z-z0, x-x0] > dach-0.5 for x, z, drin, d, f, L in punkte)
        for x, z, drin, d, f, L in punkte if offen is not None and voll else ():
            j, i = z-z0, x-x0
            if drin:
                vorn = [(k[0], k[1]) for k in L if frei(k[1])]; hinten = min((k[0] for k in L if k[1] is not None and not frei(k[1])), default=9)
                n = min(vorn, default=(9, min(tief)))
                H[j, i] = dach-0.08 if hinten < 1.05 and n[0] > 1 else min(H[j, i], n[1])
            else:
                q = f+(np.array([x, z])-f)/max(d, 1e-6)*(RAND+0.1); e = None if im_haus(*q) else hoehe(*q)
                if frei(e): H[j, i] = min(H[j, i], e)
        neu.append((nr, p, K))
    G = Boden(B['b']+[{'g': [[v for q in p for v in q]]} for _, p, _ in neu]); G.H = H; haufen(B['b'], F, G)
    gel = lambda x, z: H[int(round(z))-z0, int(round(x))-x0]
    for nr, p, K in neu:                                # erst jetzt: das Gelände ist fertig
        dach, farbe, offen = NEU[nr]
        fuss = min(gel(*(a+(b-a)*t+n*0.7)) for a, b, l, n in K for t in (0.1, 0.5, 0.9)); unten = round(float(min(fuss, gel(*np.mean(p, 0))))-0.3, 2)
        R = [round(float(v), 2) for q in p for v in q]; oben = round(dach+0.02, 2)
        w = [[round(float(v), 2) for v in (a[0], oben, a[1], b[0], oben, b[1], b[0], unten, b[1], a[0], unten, a[1])] for a, b, *_ in K]
        b = {'id': nr, 'fn': '31001_2460' if offen and offen[0][3] == 4 or not offen else '31001_1000', 'rt': 1000, 'g': [R], 'r': [[v for q in p for v in (round(float(q[0]), 2), oben, round(float(q[1]), 2))]], 'w': w, 'y0': unten, 'y1': oben, KENN: 1}
        if offen is None:                               # Carport: Pfosten an den Ecken, 20 cm eingerückt
            m = np.mean(p, 0); F['d'][nr] = [[round(float(v), 2) for v in np.array(q)+(m-q)/math.hypot(*(m-q))*0.28] for q in p]; F['h'].pop(nr, None); b['fn'] = '51009_1611'
        else:
            zeilen = {}
            for (px, pz), br, ho, art, ueber, seit in offen:
                k = max(range(len(K)), key=lambda i: (np.array([px, pz])-(K[i][0]+K[i][1])/2) @ K[i][3]/math.hypot(px-(K[i][0]+K[i][1])[0]/2, pz-(K[i][0]+K[i][1])[1]/2)); a, e, l, n = K[k]
                if [br, ho, art] not in F['g']: F['g'].append([br, ho, art])
                boden = max(gel(*((a+e)/2+(e-a)/l*s+n*0.8)) for s in (-br/250, 0, br/250))
                # Lage auf der Wand zählt nrw-level.js von der Seite, von der die Richtung (nz, -nx) wegzeigt
                zeilen.setdefault(k, [k]).extend([round(l*50+seit-br/2), round(float(boden)*100+3+ueber), F['g'].index([br, ho, art])])
            F['h'][nr] = {'n': len(K), 'm': [1 if nr in SCHIEFER else 0, farbe], 't': [0, '#ccc5b8' if len(R) % 3 else '#f1efe9'], 'w': list(zeilen.values())}
            if not offen: F['h'][nr].pop('t')
        B['b'].append(b); print(nr, 'Dach', dach, 'Fuß', unten, 'Höhe %.1f m' % (dach-fuss), '%.0f m²' % abs(sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p)))/2), 'Mitte %.0f %.0f' % tuple(np.mean(p, 0)))
    pack = lambda d: json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
    ablegen(MUCH+'buildings.json', pack(B)); ablegen(MUCH+'fassaden.json', pack(F)); gelaende_schreiben(H); print(len(B['b']), 'Häuser')


if __name__ == '__main__': main()
