#!/usr/bin/env python3
"""
Altes Kloster, Klosterstraße 6 → sein Eintrag in buildings.json, gauben.json, kamine.json, anbaudaecher.json und fassaden.json

Das amtliche Modell setzt ein Walmdach auf den Mittelbau. In Wirklichkeit laufen die beiden Querflügel durch und haben auch nach Osten
hohe Giebel, dazwischen sitzen vier breite Schiefergauben, auf dem First steht ein Türmchen mit Kupferhaube. Die Wände sind Fachwerk auf
einem Bruchsteinsockel. Maße: 3D-Modell vom Land (2025) für Dach, Gauben, Kamine und Türmchen; Svens Street-View-Bild für Sockelhöhe,
die hohen Fenster, die Fensterachsen der Gauben und die Wetterfahne. Im 3D-Modell sind die Fenster zwischen den Balken nicht zu erkennen:
Ihre Lage folgt den Achsen der Gauben, geschätzt sind Haustür (Hof, Mitte) und Kellerfenster.
Dazu der Verbindungsbau zum Pflegeheim dahinter: im amtlichen Modell ein Klotz bis unter die Klostertraufe, wirklich ein flaches Dach.

    python tools/kloster_bauen.py

Nach daecher_richten, anbaudaecher, gauben, kamine und fassaden_finden laufen lassen (die schreiben ihre Listen neu), beliebig oft.
Danach MUCH_V, GAUBEN_V und FASSADEN_V in src/nrw-level.js hochzählen. Braucht numpy, scipy, shapely.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from shapely.geometry import Polygon
import daecher_richten as D
from much_holen import MUCH, ablegen

HAUS, HEIM = 'DENW46AL1000UqPO', 'DENW46ALVZ000075'
FUSS = -5.59                    # Fußboden im Erdgeschoss, zugleich Oberkante vom Sockel
STOCK = 3.0                     # drei Geschosse bis zur Traufe


# ---------------------------------------------------------------- Dach: Ebenen durch First und Traufen, Ecken aus dem Umriss
def ebene(p, q, r):
    """Ebene durch drei Punkte (x, y, z) → (a, b, c): y = a·x + b·z + c"""
    A = np.array([[v[0], v[2], 1] for v in (p, q, r)]); return tuple(np.linalg.solve(A, [v[1] for v in (p, q, r)]))
def sattel(a, b, hoch, links, rechts):
    """First von a nach b, dazu je ein Punktpaar (x, z) und Höhe der beiden Traufen"""
    return [ebene((a[0], hoch, a[1]), (b[0], hoch, b[1]), (p[0], h, p[1])) for p, h in (links, rechts)]
def verlaengert(a, b, m, n):
    """Schnittpunkt der Geraden a–b mit m–n"""
    a, b, m, n = map(np.array, (a, b, m, n)); d, e = b-a, n-m; t = np.cross(np.append(m-a, 0), np.append(e, 0))[2]/np.cross(np.append(d, 0), np.append(e, 0))[2]; return tuple(a+t*d)
class Lage:
    """Umriss des Hauses in Spielkoordinaten, wie D.Feld, nur ohne Messung"""
    def __init__(s, P): s.P = P; s.c, s.s = 1., 0.
    def st(s, x, z): return np.asarray(x, float), np.asarray(z, float)
    def xz(s, a, b): return np.asarray(a, float), np.asarray(b, float)

def dach(b):
    P = D.umrisse(b)[0]; f = Lage(P); alt = D.ebenen; D.ebenen = lambda art, p: p if art == 'e' else alt(art, p)
    # Nordflügel: Nordwand A–B, Hofwand C–E; Südflügel: Hofwand G–H, Südwand I–J (jeweils West–Ost)
    A, B, C, E = (308.01, 154.72), (328.14, 155.45), (307.66, 162.32), (327.80, 163.08); G, H, I, J = (307.12, 173.11), (327.33, 173.90), (306.82, 180.62), (327.00, 181.35)
    mitte = lambda p, q: ((p[0]+q[0])/2, (p[1]+q[1])/2); n0, n1, s0, s1 = mitte(A, C), mitte(B, E), mitte(G, I), mitte(H, J)
    # Mittelbau: Westwand 315.87–315.42, Ostwand 327.68–327.23, First dazwischen einen Hauch unter den Flügeln, damit die Kehlen sauber enden
    W0, W1, O0, O1 = (315.87, 162.70), (315.42, 172.70), (327.68, 163.57), (327.23, 173.89); f0, f1 = mitte(W0, verlaengert(O0, O1, C, E)), mitte(verlaengert(W0, W1, G, H), O1)
    bau = sattel(f0, f1, 8.20, (W0, 3.46), (O0, 3.46)); weit = 60
    nord = Polygon([(A[0]-weit, A[1]-weit), (B[0]+weit, B[1]-weit), (E[0]+weit, E[1]), E, (327.71, 163.07), W0, C, (C[0]-weit, C[1])])
    sued = Polygon([(G[0]-weit, G[1]), G, (315.38, 173.45), O1, H, (H[0]+weit, H[1]), (J[0]+weit, J[1]+weit), (I[0]-weit, I[1]+weit)])
    zwischen = Polygon([verlaengert(W0, W1, n0, n1), verlaengert(O0, O1, n0, n1), verlaengert(O0, O1, s0, s1), verlaengert(W0, W1, s0, s1)])
    ring = max((np.array(g).reshape(-1, 2) for g in b['g']), key=lambda r: r[:, 1].max()); anbau = Polygon(ring)
    teile = [dict(art='e', p=bau, e=True, g=P.buffer(1)),
             dict(art='e', p=sattel(n0, n1, 8.25, (A, 3.41), ((C[0], C[1]+.04), 3.41)), e=True, g=nord),
             dict(art='e', p=sattel(s0, s1, 8.22, (G, 3.46), (I, 3.46)), e=True, g=sued),
             dict(art='e', p=bau, e=False, g=zwischen),
             dict(art='e', p=sattel((324.82, 181.28), (324.34, 191.44), 1.92, ((328.08, 181.40), -0.48), ((321.45, 183.52), -0.47)), e=True, g=anbau)]
    try: r, w = D.bauen(teile, f, b['y0'])
    finally: D.ebenen = alt
    # Westseite vom Anbau: Das Dach läuft über das Flachdach vom Pflegeheim weiter, bis es darauf trifft; am Südende ein Wanddreieck darunter
    r.append([321.45, -0.47, 183.52, 321.10, -0.46, 191.28, 318.88, -2.09, 191.20, 319.23, -2.10, 183.44]); w.append([318.95, -2.10, 191.20, 321.10, -2.10, 191.28, 321.10, -0.47, 191.28])
    return r, w

def verbindung(b, e, FF):
    """Verbindungsbau auf die Höhe vom Flachdach senken; die Öffnungen der anderen Wände behalten ihren Platz"""
    if not any(max(q[1::3]) > 4.6 and max(q[::3]) > 319 for q in b['r']): return False                          # schon erledigt
    im = lambda q: min(q[::3]) > 314.2 and max(q[::3]) < 319.4 and min(q[2::3]) > 180.8 and max(q[2::3]) < 183.5
    alt = FF.gruppen(b); assert len(alt) == e['n']; oben = lambda x: round(-2.63+(x-314.25)*.1024, 2)
    b['r'] = [q for q in b['r'] if not im(q)]+[[314.25, oben(314.25), 183.18, 319.23, oben(319.23), 183.41, 319.33, oben(319.33), 181.12, 314.33, oben(314.33), 180.90]]
    b['w'] = [[v if i % 3 != 1 else min(v, oben(q[i-1])) for i, v in enumerate(q)] if im(q) else q for q in b['w'] if not (im(q) and min(q[1::3]) > -3)]
    neu = FF.gruppen(b); e['n'] = len(neu); W = []
    for k, *f in e['w']:
        g = alt[k]; n = next((i for i, h in enumerate(neu) if h['nx']*g['nx']+h['nz']*g['nz'] > .999 and abs(h['off']-g['off']) < .02 and h['u0'] < g['u1'] and h['u1'] > g['u0']), None)
        if n is None: continue
        P = FF.stuecke(neu[n]); d = round((g['u0']-neu[n]['u0'])*100); f = [(u+d, y, s) for u, y, s in zip(f[::3], f[1::3], f[2::3])]; f = [q for q in f if FF.liegt(P, q[0]/100, q[1]/100, *(v/100 for v in GR[q[2]][:2]), GR[q[2]][2] > 2)]
        if len(f) == 1 and GR[f[0][2]][2] == 3 and neu[n]['u1']-neu[n]['u0'] < 2.6: f = [(round((neu[n]['u1']-neu[n]['u0'])*50-GR[f[0][2]][0]/2), *f[0][1:])]      # Tür in die Mitte der schmalen Wand statt in die Ecke
        if f: W.append([n]+[v for q in f for v in q])
    e['w'] = W; return True

# Gauben: Mitte der Front auf der Hauswand, Richtung nach außen, Breite, Steigung vom Hausdach, Tiefe, Art 0, Höhe der Front, Steigung vom
# Gaubendach, bündig, Fenster. Dazu die beiden kleinen Gauben am Nordflügel zum Hof hin, wie tools/gauben_finden.py sie gemessen hat
def gaube(a, b, u, breite, tan, tief, hoch, v, fenster):
    """a → b = Hauswand, von außen gesehen von links nach rechts; u = Mitte der Gaube von a aus"""
    d = np.subtract(b, a); d = d/np.hypot(*d); x, z = np.add(a, d*u); return [round(float(q), 3) for q in (x, z, -d[1], d[0], breite, tan, tief, 0, hoch, v, 1, fenster)]
GAUBEN = [gaube((328.14, 155.45), (308.01, 154.72), 9.75, 10.0, 1.273, 3.8, 1.84, 0.588, 3),          # Nord, zur Klosterstraße
          gaube((306.82, 180.62), (327.00, 181.35), 10.65, 10.1, 1.268, 3.7, 1.92, 0.640, 3),         # Süd
          gaube((327.23, 173.89), (327.68, 163.57), 4.80, 7.65, 0.802, 5.9, 1.75, 0.412, 2),          # Ost
          gaube((315.87, 162.70), (315.42, 172.70), 5.45, 7.85, 0.802, 5.9, 1.74, 0.415, 2)]          # West, zum Hof
KLEINE = [[313.18, 162.56, -0.047, 0.999, 1.34, 1.273, 3.8, 0.0, 1.44, 0.436, 1.0], [308.76, 162.35, -0.047, 0.999, 1.34, 1.273, 3.7, 0.0, 1.44, 0.445, 1.0]]
# x, z, Richtung quer zum First, Breite am First, Tiefe, Oberkante, Art (1 Schiefer, 2 Putz, 3 Türmchen), Helligkeit
KAMINE = [[312.63, 157.47, 0.036, -0.999, 0.90, 0.80, 9.15, 1, 78], [319.13, 170.05, -0.999, -0.044, 0.95, 1.05, 9.00, 1, 74],
          [323.56, 186.54, -0.999, -0.044, 0.63, 0.48, 2.62, 2, 149], [321.50, 168.36, 0.999, 0.044, 1.95, 1.95, 9.95, 3, 200]]


# ---------------------------------------------------------------- Fenster
HOCH, GIEBEL, KLEIN, KELLER, TUER = (110, 175, 0), (90, 135, 0), (75, 75, 1), (80, 42, 1), (105, 212, 3)       # Breite, Höhe in cm, Art
REIHEN = [FUSS+0.95+STOCK*k for k in range(3)]
# Wand von links nach rechts (von außen gesehen), Fensterachsen in Metern vom linken Ende, Reihen; dazu K = Kellerfenster darunter,
# G = Giebel darüber (Mitte), T = Haustür statt des Fensters im Erdgeschoss
WAENDE = [((328.14, 155.45), (308.01, 154.72), [2.45, 6.10, 9.75, 13.40, 17.05], REIHEN, 'K'),                 # Nord, zur Klosterstraße
          ((306.82, 180.62), (327.00, 181.35), [3.35, 7.00, 10.65, 14.30, 17.95], REIHEN, ''),                 # Süd
          ((327.80, 163.08), (328.14, 155.45), [2.20, 5.40], REIHEN, 'KG'), ((327.23, 173.89), (327.68, 163.57), [1.70, 5.15, 8.60], REIHEN, 'K'), ((327.00, 181.35), (327.33, 173.90), [2.10, 5.30], REIHEN, 'KG'),      # Ost
          ((308.01, 154.72), (307.66, 162.32), [2.10, 5.45], REIHEN, 'G'), ((307.12, 173.11), (306.82, 180.62), [2.05, 5.40], REIHEN, 'G'),      # West
          ((315.87, 162.70), (315.42, 172.70), [1.90, 5.35, 8.80], REIHEN, 'T'), ((307.66, 162.32), (315.87, 162.70), [2.05, 6.15], REIHEN, ''), ((315.38, 173.45), (307.12, 173.11), [2.05, 6.15], REIHEN, ''),      # Hof
          ((327.58, 191.58), (328.08, 181.40), [1.80, 5.10, 8.40], REIHEN[:1], 'K'), ((321.22, 191.31), (327.58, 191.58), [1.70, 4.70], REIHEN[:1], 'K')]      # Anbau

def fassade(b, B, FF):
    """Öffnungen für fassaden.json: {Wand: [(links, unten, Größe), …]}, nur wo die Wand frei ist"""
    G = FF.gruppen(b); P = [FF.stuecke(g) for g in G]; F = {}; weg = []; c = np.array(b['g'][1]).reshape(-1, 2).mean(0)
    NAH = [q for q in B if any(min(abs(np.array(v[::3])-c[0])) < 25 and min(abs(np.array(v[2::3])-c[1])) < 25 for v in q['r'])]
    def davor(x, z): return max([float(FF.hoehe(x, z))]+[float(np.nan_to_num(D.amtlich(q, np.array([[x]]), np.array([[z]])), nan=-99)[0, 0]) for q in NAH])
    def setze(a, e, u, y, art):
        d = np.subtract(e, a); d = d/np.hypot(*d); n = np.array([-d[1], d[0]]); q = np.add(a, d*u); w, h = art[0]/100, art[1]/100
        k = min((abs(g['nx']*q[0]+g['nz']*q[1]-g['off']), k) for k, g in enumerate(G) if g['nx']*n[0]+g['nz']*n[1] > .98 and g['u0']-.3 < q[0]*g['nz']-q[1]*g['nx'] < g['u1']+.3)[1]
        l = q[0]*G[k]['nz']-q[1]*G[k]['nx']-G[k]['u0']-w/2; ok = FF.liegt(P[k], l-.08, y-.05, w+.16, h+.1, art[2] == 3); vorn = max(davor(*(q+d*s+n*.35)) for s in (-w/2, 0, w/2))
        if art[2] == 3: y = max(y, vorn+.05)
        if ok and vorn < y-(.04 if art[2] == 3 else .12): F.setdefault(k, []).append((round(l*100), round(y*100), art))
        else: weg.append((round(u, 1), round(y, 1), 'kein Platz' if not ok else 'davor %.1f' % vorn))
    for a, e, mitten, reihen, dazu in WAENDE:
        for i, m in enumerate(mitten):
            for y in reihen:
                if 'T' in dazu and i == len(mitten)//2 and y == reihen[0]: setze(a, e, m, FUSS, TUER)
                else: setze(a, e, m, y, HOCH)
            if 'K' in dazu: setze(a, e, m, FUSS-1.12, KELLER)
        if 'G' in dazu:
            m = np.hypot(*np.subtract(e, a))/2; setze(a, e, m-1.02, 4.30, GIEBEL); setze(a, e, m+1.02, 4.30, GIEBEL); setze(a, e, m, 6.25, KLEIN)
    print(sum(map(len, F.values())), 'Öffnungen an', len(F), 'Wänden; ohne Platz:', weg); return len(G), F


if __name__ == '__main__':
    import fassaden_finden as FF
    lies = lambda n: json.load(open(MUCH+n, encoding='utf-8')); J = lies('buildings.json'); K = lies('fassaden.json'); b, heim = (next(q for q in J['b'] if q['id'] == i) for i in (HAUS, HEIM)); GR = [tuple(g) for g in K['g']]
    print('Verbindungsbau', 'gesenkt' if verbindung(heim, K['h'][HEIM], FF) else 'schon erledigt'); b['r'], b['w'] = dach(b); b['y1'] = round(max(v for q in b['r'] for v in q[1::3]), 2)
    print(len(b['r']), 'Dachflächen', len(b['w']), 'Wände, First', b['y1']); ablegen(MUCH+'buildings.json', json.dumps(J, ensure_ascii=False, separators=(',', ':')).encode())
    def zeile(datei, liste, wert):
        """Eine Zeile je Haus: nur die von diesem Haus ersetzen (None = weg)"""
        t = open(MUCH+datei, encoding='utf-8').read(); K = json.loads(t); kopf = t[:t.index(f'"{liste}":')]; M = K[liste]
        if wert is None: M.pop(HAUS, None)
        else: M[HAUS] = wert
        ablegen(MUCH+datei, (kopf+f'"{liste}":{{\n'+',\n'.join(f'"{i}":{json.dumps(v, separators=(",", ":"))}' for i, v in M.items())+'\n}}\n').encode())
    zeile('gauben.json', 'g', [*GAUBEN, *KLEINE]); zeile('kamine.json', 'k', KAMINE); zeile('anbaudaecher.json', 'a', None)
    n, F = fassade(b, J['b'], FF); GR += [a for a in (HOCH, GIEBEL, KLEIN, KELLER, TUER) if a not in GR]; K['g'] = [list(g) for g in GR]
    K['h'][HAUS] = {'n': n, 'f': [round(FUSS*100), round(STOCK*100)], 'm': [2, '#ffffff'], 's': round(FUSS*100)-6, 'k': 1, 'w': [[k]+[v for l, y, a in sorted(F[k], key=lambda f: (f[1], f[0])) for v in (l, y, GR.index(a))] for k in sorted(F)]}
    ablegen(MUCH+'fassaden.json', json.dumps(K, separators=(',', ':'), ensure_ascii=False).encode())
