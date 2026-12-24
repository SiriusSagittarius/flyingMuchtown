#!/usr/bin/env python3
"""
Überdachte Balkone, Terrassen und Eingänge in Much öffnen → "d" in assets/nrw/much/fassaden.json (gezeichnet von src/much-fassaden.js).

Im amtlichen Modell ist eine Überdachung ein geschlossener Kasten vom Boden bis unter das Dach. Hier wird daraus: Blende unter der Dachkante,
Pfosten an den freien Ecken, Balkone mit Brüstung in den Obergeschossen und an der Hauswand dahinter Fenster und Balkontüren. Die sind nicht
gemessen, sondern nach Regel gesetzt: im 3D-Modell vom Land liegt diese Wand im Schatten. Dachhöhen, Lage und Geschosse sind echt. Auch die
Terrassendächer und Carports aus fassaden_finden.py bekommen Türen und Fenster an der Hauswand dahinter.

    python tools/vordaecher_oeffnen.py

Nach haeuser_ergaenzen.py laufen lassen, beliebig oft; danach FASSADEN_V in src/nrw-level.js hochzählen. Eintrag:
  d: {Haus: [[x, z], …]}                                 Pfosten eines Carports, so schreibt es fassaden_finden.py
     {Haus: {p: [[x, z, oben], …] Pfosten, r: [[x, y, z, x, y, z], …] freie Dachkanten (fehlt bei Carports),
             b: [[Höhe, [x, z, x, z], …], …] Balkone mit ihren freien Seiten, s: 1 = der unterste ist eine gemauerte Terrasse,
             w: [[Haus dahinter, Wand, links, unten, Größe, …], …], x: 1 = weg}}      schmaler Streifen, der über einem niedrigen Anbau schwebt
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from much_holen import MUCH, ablegen
from much_bauen import lies
from haeuser_ergaenzen import Boden, dachhoehe, ecken, innen, kanten
from fassaden_finden import OFFEN, bei_sven, gruppen, liegt, stuecke

# bleiben, wie sie sind: Vordach vom Markt (much-maerkte.js), Ladenzeile in der Hauptstraße
LASSEN = {'DENW46AL20000mF8', 'DENW46AL2Yc0004A'}
BLENDE = 0.25
TERRASSE = 1.1              # ab so viel über dem Boden ist ein Geschoss ein Balkon, darunter führen Stufen zur Tür
FREI = 1.9                  # so viel Luft braucht ein Balkon unter sich, sonst wird daraus eine gemauerte Terrasse


def abschnitte(a, b, test, schritt=0.1):
    """Teile der Strecke a–b, an denen test(Punkt) gilt: [(Anfang, Ende), …], kürzer als 30 cm zählt nicht"""
    L = math.hypot(*(b-a)); n = max(1, round(L/schritt)); ok = [bool(test(a+(b-a)*(i+.5)/n)) for i in range(n)]; aus = []; i = 0
    while i < n:
        if not ok[i]: i += 1; continue
        j = i
        while j < n and ok[j]: j += 1
        if (j-i)*L/n > 0.3 or j-i == n: aus.append((a+(b-a)*i/n, a+(b-a)*j/n))
        i = j
    return aus


class Ort:
    """Die Häuser rund um ein Dach"""
    def __init__(s, B, G):
        s.G = G; s.L = [(b, ecken(g)) for b in B for g in b['g'] if len(g) >= 6]; s.dach = {}
        s.K = np.array([(min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q)) for _, q in s.L])
    def nah(s, b, um=3):
        X, Z = [v for g in b['g'] for v in g[::2]], [v for g in b['g'] for v in g[1::2]]; K = s.K
        s.da = [s.L[i] for i in np.flatnonzero((K[:, 0] <= max(X)+um) & (K[:, 2] >= min(X)-um) & (K[:, 1] <= max(Z)+um) & (K[:, 3] >= min(Z)-um)) if s.L[i][0] is not b]
    def bei(s, x, z):
        """(Haus, Dachhöhe) an dieser Stelle: feste Häuser vor offenen Dächern; None = frei"""
        best = None
        for b, p in s.da:
            if not innen(p, x, z): continue
            if b['id'] not in s.dach: s.dach[b['id']] = dachhoehe(b)
            k = (b['fn'] not in OFFEN, s.dach[b['id']](x, z), b['id'], b)
            if best is None or k[:3] > best[:3]: best = k
        return best and (best[3], best[1])


def oeffnen(b, O, F, haeuser):
    O.nah(b); G = O.G; p = ecken(b['g'][0]); G.nah(p, 8); dach = dachhoehe(b); mitte = np.mean(p, 0)
    K = [(a, e, L, n) if n[0]*(e-a)[1]-n[1]*(e-a)[0] > 0 else (e, a, L, n) for a, e, L, n in kanten(p)]      # Richtung so, wie das Spiel „außen“ rechnet
    q = np.array(p); best = None
    for a, e, L, n in K:                                # Tiefe: schmalste Breite über alle Seiten
        t = q @ n; best = min(best, float(t.max()-t.min())) if best else float(t.max()-t.min())
    tief = best; fest = lambda c, y: (h := O.bei(*c)) is not None and h[0]['fn'] not in OFFEN and h[1] > y
    offenes = lambda c: (h := O.bei(*c)) is not None and h[0]['fn'] in OFFEN
    # Haus dahinter: das mit der längsten gemeinsamen Wand, es gibt die Geschosse vor
    an = {}
    for a, e, L, n in K:
        for i in range(m := max(1, round(L/0.2))):
            h = O.bei(*(a+(e-a)*(i+.5)/m+n*0.2))
            if h and h[0]['fn'] not in OFFEN: an[h[0]['id']] = an.get(h[0]['id'], 0)+L/m
    boden = [G.hoehe(*(a+(e-a)*t+n*0.3)) for a, e, L, n in K for t in (0.1, 0.5, 0.9) if not fest(a+(e-a)*t+n*0.3, -99)] or [G.hoehe(*mitte)]
    haupt = sorted((k for k in an if 'f' in haeuser.get(k, {})), key=lambda k: -an[k]); F0, hs = [v/100 for v in haeuser[haupt[0]]['f']] if haupt else (float(np.median(boden))+0.15, 2.75)
    # Schmaler Dachüberstand, dessen Hälfte über einem viel niedrigeren Anbau in der Luft hinge
    luft = [dach(*(c-n*0.1))-h[1] > 0.7 for a, e, L, n in K for c in [a+(e-a)*t for t in np.arange(0.1/L, 1, 0.2/L)] if (h := O.bei(*(c+n*0.2))) and h[0]['fn'] not in OFFEN]
    if tief < 0.95 and luft and np.mean(luft) > 0.45: return {'x': 1, 'b': [], 'an': {}}
    # Blende: freie Dachkanten
    D = []
    for a, e, L, n in K:
        for s, t in abschnitte(a, e, lambda c: not fest(c+n*0.2, dach(*(c-n*0.1))-0.4) and not (offenes(c+n*0.2) and abs(O.bei(*(c+n*0.2))[1]-dach(*(c-n*0.1))) < 0.3)):
            m = max(1, round(math.hypot(*(t-s))/0.5)); P = [s+(t-s)*i/m for i in range(m+1)]; Y = [dach(*(c-n*0.03+(t-s)*(0.001 if i == 0 else -0.001 if i == m else 0))) for i, c in enumerate(P)]; i = 0
            while i < m:                                # Stücke mit gleicher Neigung zusammenfassen
                j = i+1
                while j < m and all(abs(Y[i]+(Y[j+1]-Y[i])*(k-i)/(j+1-i)-Y[k]) < 0.03 for k in range(i, j+2)): j += 1
                D.append([P[i][0], Y[i], P[i][1], P[j][0], Y[j], P[j][1]]); i = j
    # Balkone
    rand = [dach(*(a+(e-a)*t-n*0.1)) for a, e, L, n in K for t in (0.02, 0.25, 0.5, 0.75, 0.98) if not fest(a+(e-a)*t+n*0.2, dach(*(a+(e-a)*t-n*0.1))-0.4)] or [dach(*mitte)]
    bal = []
    for k in range(-2, 7):
        f = F0+k*hs+0.03
        if tief < 0.85 or f-max(boden) < TERRASSE or min(rand)-BLENDE-f < 1.15 or np.median(rand)-BLENDE-f < 1.95: continue      # am Giebel darf es zur Seite hin niedriger werden
        S = [(s, t) for a, e, L, n in K for s, t in abschnitte(a, e, lambda c: not fest(c+n*0.2, f+0.8) and not offenes(c+n*0.2))]
        if S: bal.append((k, f, S))
    # Pfosten: freie Ecken, lange freie Seiten alle 5,6 m; ein schmaler Dachüberstand braucht keine
    P = []; r = np.array(p); m = len(r); E = []
    for k in range(m):
        v1, v2 = r[k]-r[k-1], r[(k+1) % m]-r[k]
        if np.hypot(*v1) > 0.05 and abs(math.degrees(math.atan2(v1[0]*v2[1]-v1[1]*v2[0], v1 @ v2))) > 25: E.append(r[k])
    for k in range(len(E) if tief >= 1.2 else 0):
        a, e = E[k], E[(k+1) % len(E)]; l = float(np.hypot(*(e-a))); m = int(l//5.6)
        for s in [a]+[a+(e-a)*(i+1)/(m+1) for i in range(m)]:
            c = s+(mitte-s)/max(np.hypot(*(mitte-s)), 1e-6)*0.2; y = dach(*c)
            if any(fest(c+0.33*np.array([math.cos(w), math.sin(w)]), y-1.2) for w in np.arange(0, 6.28, 0.52)) or any(np.hypot(*(c-np.array(o[:2]))) < 1.2 for o in P): continue
            P.append([c[0], c[1], y-0.03])
    return {'p': P, 'r': D, 'b': bal, 's': int(bool(bal) and bal[0][1]-max(boden) < FREI), 'F0': F0, 'hs': hs, 'dach': dach, 'boden': boden, 'tief': tief, 'an': an}


def dahinter(b, O, F, haeuser, geb, W, offen, suchen=False):
    """Türen und Fenster an den Hauswänden unter diesem Dach. suchen: die Tür darf dorthin rücken, wo der Boden zu ihr passt"""
    p = ecken(b['g'][0]); G = O.G; aus = []; G.nah(p, 8)
    def groesse(br, ho, art):
        q = [round(br*100), round(ho*100), art]
        if q not in F['g']: F['g'].append(q)
        return F['g'].index(q)
    for h in sorted(offen['an'], key=lambda k: -offen['an'][k]):
        e = haeuser.get(h)
        if not e or 'f' not in e: continue
        if h not in W: W[h] = gruppen(geb[h])
        if len(W[h]) != e['n']: print('   andere Wände als beim Messen:', h); continue
        F0, hs = e['f'][0]/100, e['f'][1]/100; stellen = []
        for k, g in enumerate(W[h]):
            B = g['u1']-g['u0']; ort = lambda u, ab: ((g['u0']+u)*g['nz']+(g['off']+ab)*g['nx'], -(g['u0']+u)*g['nx']+(g['off']+ab)*g['nz'])
            if B < 1.2: continue
            for s, t in abschnitte(np.array([0., 0.]), np.array([B, 0.]), lambda c: innen(p, *ort(c[0], 0.3))):
                if t[0]-s[0] >= 1.25: stellen.append((t[0]-s[0], k, s[0], t[0], g, ort))
        stellen.sort(key=lambda q: -q[0])
        for nr, (L, k, a, z, g, ort) in enumerate(stellen):
            if nr and L < 2.2: continue                 # kurze Seitenwand
            T = stuecke(g); da = [(w[i]/100, w[i+1]/100, F['g'][w[i+2]][0]/100, F['g'][w[i+2]][1]/100) for w in e.get('w', []) if w[0] == k for i in range(1, len(w)-2, 3)]; zeile = []
            def setzen(um, breiten, y, ho, art):
                """Öffnung um die Mitte um, die breiteste, die passt"""
                for br in breiten:
                    u = um-br/2
                    if u < a+0.12 or u+br > z-0.12 or any(u < x+w+0.2 and u+br > x-0.2 and y < v+c+0.15 and y+ho > v-0.15 for x, v, w, c in da): continue
                    if any(offen['dach'](*ort(u+br*s, 0.3))-BLENDE < y+ho for s in (0.02, 0.5, 0.98)) or not liegt(T, u, y, br, ho, art in (2, 5)): continue
                    if any((q := O.bei(*ort(u+br*s, 0.3))) and q[0]['fn'] not in OFFEN and q[0]['id'] != h and q[1] > y+0.1 for s in (0.05, 0.5, 0.95)): continue
                    da.append((u, y, br, ho)); zeile.extend([round(u*100), round(y*100), groesse(br, ho, art)]); return True
                return False
            zwei = L >= 4.6; mt = a+L*(0.3 if zwei else 0.5)
            for n in range(-2, 7):
                f = F0+n*hs; grund = lambda u: max(G.hoehe(*ort(u+s, 0.4)) for s in (-0.5, 0, 0.5)); t = grund(mt); tuer = None; um = mt
                if f+2.0 > g['y1']: break
                if any(abs(q[1]-f) < 0.4 for q in offen['b']): tuer = 5       # Balkon davor
                elif -0.35 < f-t < TERRASSE: tuer = 2                               # ebenerdig, notfalls mit Stufen
                elif suchen and (da_passt := [u for u in (a+L*v for v in (0.74, 0.5, 0.3, 0.85, 0.15)) if -0.35 < f-grund(u) < TERRASSE]): tuer = 2; um = da_passt[0]; t = grund(um)
                elif f+1.0 < t+0.35: continue                                  # Keller im Boden
                if tuer:
                    setzen(um, (2.0, 1.5, 1.0) if L >= 2.9 else (1.5, 1.0) if L >= 2.1 else (1.0,), max(f, t)+0.05, 2.15, tuer)
                    if zwei: setzen(a+L*(0.74 if um < a+L*0.6 else 0.3), (1.5, 1.3, 1.0), f+1.0, 1.25, 0)
                else:
                    for um in (mt, a+L*0.74) if zwei else (mt,): setzen(um, (1.5, 1.3, 1.0), f+1.0, 1.25, 0)
            if zeile: aus.append([h, k]+zeile)
    return aus


def waende_dahinter(b, O, F, geb, W, e):
    """erst nach der Regel; bleibt das Dach dabei ganz ohne Tür, darf sie an der Wand entlang rücken"""
    tuer = lambda w: any(F['g'][q[i]][2] in (2, 5) for q in w for i in range(4, len(q), 3)); w = dahinter(b, O, F, F['h'], geb, W, e)
    return w if tuer(w) or not tuer(v := dahinter(b, O, F, F['h'], geb, W, e, True)) else v


def main():
    B = lies(MUCH+'buildings.json')['b']; F = lies(MUCH+'fassaden.json'); G = Boden(B); O = Ort(B, G); geb = {b['id']: b for b in B}; W = {}; zahl = {'balkon': 0, 'pfosten': 0, 'tueren': 0, 'türen an Carports': 0}; n = weg = 0
    for b in B:
        if b['fn'] not in OFFEN or b['id'] in LASSEN or not b['g'] or not b['r'] or bei_sven(b): continue
        alt = F['d'].get(b['id']); z = lambda v: round(float(v), 2); e = oeffnen(b, O, F, F['h'])
        if 'x' in e: F['d'][b['id']] = {'p': [], 'x': 1}; weg += 1; continue
        if alt and (isinstance(alt, list) or 'r' not in alt and 'x' not in alt):      # Carport: nur die Wand dahinter
            e['b'] = []; w = waende_dahinter(b, O, F, geb, W, e); alt = alt if isinstance(alt, list) else alt['p']
            F['d'][b['id']] = {'p': alt, 'w': w} if w else alt; zahl['türen an Carports'] += sum((len(q)-2)//3 for q in w); continue
        w = waende_dahinter(b, O, F, geb, W, e)
        F['d'][b['id']] = {k: v for k, v in {'p': [[z(c) for c in q] for q in e['p']], 'r': [[z(c) for c in q] for q in e['r']],
                                             'b': [[z(f)]+[[z(c) for c in (*s, *t)] for s, t in S] for _, f, S in e['b']], 's': e['s'], 'w': w}.items() if v or k in 'pr'}
        n += 1; zahl['balkon'] += len(e['b']); zahl['pfosten'] += len(e['p']); zahl['tueren'] += sum((len(q)-2)//3 for q in w)
    ablegen(MUCH+'fassaden.json', json.dumps(F, ensure_ascii=False, separators=(',', ':')).encode()); print(n, 'Überdachungen offen,', weg, 'schwebende Streifen weg,', zahl)


if __name__ == '__main__': main()
