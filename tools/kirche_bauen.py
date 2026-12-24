#!/usr/bin/env python3
"""
Kirche St. Martinus, Kirchplatz 1 → ihr Eintrag in buildings.json, kamine.json und fassaden.json

Das amtliche Modell legt ein einziges Satteldach über Schiff, Querbau und Chöre. In Wirklichkeit ist das Schiff eine Basilika: ein hohes
Mittelschiff mit eigenen Fenstern (Obergaden), links und rechts ein niedriges Seitenschiff mit Pultdach. Im Osten steht ein Querbau, an ihm
drei gleich hohe vieleckige Chöre nebeneinander, dazwischen Kehlen. Vor dem südlichen Seitenschiff ein kleiner Vorbau, im Grundriss vom Land
fehlt er. Alle Dachflächen sind Ebenen, eingepasst in das 3D-Modell vom Land (2025), Rest höchstens 6 cm.
Turm, Fenster, Türen, Strebepfeiler und Dachreiter zeichnet src/much-landmarks.js; hier stehen nur Dächer und Wände.

    python tools/kirche_bauen.py

Das Haus südlich davon und der Zwischenbau sind im selben Rosa gestrichen und bekommen ihre Fenster auch dort.

Nach daecher_richten, kamine und fassaden_finden laufen lassen, beliebig oft. Danach MUCH_V, GAUBEN_V und FASSADEN_V in src/nrw-level.js hochzählen.
Braucht numpy, scipy, shapely.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from shapely.geometry import Polygon
import daecher_richten as D
from kloster_bauen import Lage, ebene
from much_holen import MUCH, ablegen

HAUS = 'DENW46AL1000Tcpe'
SUED = 'DENW46AL1000UqEb', 'DENW46AL1000UqY9'                                                    # Haus südlich der Kirche, Zwischenbau
KAMIN = [391.36, -1.72, -.216, .976, .6, .8, 2.25, 2, 150]                                          # schmaler Schornstein am Westgiebel; gemessen war die ganze Giebelspitze
# Ecken vom Querbau und den Chören, im Uhrzeigersinn von Nordwest bis Südwest. An Pfeilern laufen die Wände bis zu ihrem Treffpunkt weiter
NWQ, NNO, NO, NOS, K1 = (397.017, -29.115), (405.104, -27.78), (407.301, -25.274), (407.035, -21.941), (404.36, -20.3)
ONO, OSO, K2, SNO, SO, SSO, SWQ = (406.199, -18.208), (405.481, -14.405), (403.07, -13.77), (404.516, -11.445), (403.857, -8.55), (401.378, -6.96), (392.486, -8.95)
VN, VS = (395.69, -23.74), (393.68, -14.40)                                                    # hier stößt der Querbau an die Wände vom Mittelschiff
OBEN = [VN, NWQ, NNO, NO, NOS, K1, ONO, OSO, K2, SNO, SO, SSO, SWQ, VS]
# Dachflächen über einer Wand, der Reihe nach wie OBEN: Höhe an der Wand und Gefälle; ihre Traufen liegen damit waagrecht
UEBER = {n: (OBEN[k], OBEN[k+1], y, s) for k, (n, y, s) in enumerate([('west_n', 2.16, 1.571), ('n_n', 2.07, 1.460), ('n_no', 2.47, 1.355), ('n_o', 2.52, 1.356), ('n_so', 2.51, 1.175),
    ('o_no', 2.43, 1.457), ('o_o', 2.50, 1.757), ('o_so', 2.16, 1.384), ('s_no', 2.70, 1.445), ('s_o', 2.80, 1.640), ('s_so', 2.74, 1.315), ('s_s', 2.65, 1.209), ('west_s', 2.585, 1.573)])}
# alle übrigen: y = a·(x − 388) + b·(z + 18) + c
EBENE = {
    'schiff_n': (-.18373, .82164, 9.1858), 'schiff_s': (.18142, -.81734, 5.1239), 'seite_n': (-.11044, .50122, 4.0140), 'seite_s': (.12331, -.53225, 1.7612),
    'ost_n': (-.75550, -.16417, 14.4683), 'ost_s': (-.72575, -.18600, 14.2502), 'n_s': (.09140, -1.02503, -1.0596), 'o_n': (-.37856, 1.15345, 11.5732),
    'o_s': (.09615, -1.26003, 6.4570), 's_n': (-.37162, 1.10353, 3.8723),
}
E = {n: (a, b, c-a*388+b*18) for n, (a, b, c) in EBENE.items()}
for n, (p, q, y, s) in UEBER.items():
    d = np.subtract(q, p)/np.hypot(*np.subtract(q, p)); a, b = -s*d[1], s*d[0]; E[n] = float(a), float(b), float(y-a*p[0]-b*p[1])      # außen liegt links vom Weg p → q
# First vom mittleren Chor: einzeln eingepasst treffen sich seine beiden langen Flächen vorn an der Vierung 40 cm zu hoch
FIRST = (397.663, 7.113, -18.307), (403.431, 6.798, -17.083)
def durch(name, x, z):
    """dieselbe Fläche, aber genau durch den First; an der Stelle x, z bleibt ihre Höhe"""
    a, b, c = E[name]; return ebene(*FIRST, (x, a*x+b*z+c, z))
E.update(o_n=durch('o_n', 401.5, -19.2), o_s=durch('o_s', 401.0, -16.2))
teil = lambda namen, g, e=True: dict(art='e', p=[E[n] for n in namen.split()], e=e, g=g)
# Wände, die der Grundriss nicht kennt: Obergaden (Nord, Süd) und Westwand vom Querbau, jeweils West → Ost und Nord → Süd
NW, SW = (377.51, -27.78), (375.11, -18.60); LAENGS = (.97616, .21704)
QN, QS = [(397.60, -31.47), VN, (395.60, -23.40)], [(393.75, -14.73), VS, (391.60, -4.90)]
VORBAU = [(385.95, -12.81), (386.20, -10.20), (390.60, -9.50), (391.00, -11.69)]        # vor dem südlichen Seitenschiff, Ecken an der Wand zuerst
def dach(b):
    ring = b['g'][0][:118]; q = np.array(ring).reshape(-1, 2); P = Polygon([tuple(q[3]), tuple(q[4]), *OBEN[1:-1], tuple(q[56]), tuple(q[57]), SW, NW]); assert P.is_valid; weit = 60; l = np.array(LAENGS)
    osten = lambda p, w=weit: tuple(np.array(p)+l*w); nord = Polygon([tuple(np.array(NW)-l*weit), osten(NW), (460, -90), (320, -90)]); sued = Polygon([tuple(np.array(SW)-l*weit), osten(SW), (460, 60), (320, 60)])
    mitte = Polygon([tuple(np.array(NW)-l*5), osten(NW), osten(SW), tuple(np.array(SW)-l*5)]); quer = Polygon([*QN, *QS, (440, -4.5), (440, -32.4)])
    teile = [teil('seite_n', nord), teil('seite_s', sued), teil('schiff_n schiff_s', mitte), teil('west_n west_s ost_n ost_s n_n s_s', quer), teil('schiff_n schiff_s ost_n ost_s', mitte, False),
             teil('n_n n_no n_o n_so n_s west_n', quer, False), teil('o_n o_no o_o o_so o_s west_n west_s', quer, False), teil('s_n s_no s_o s_so s_s west_s', quer, False)]
    alt = D.ebenen; D.ebenen = lambda art, p: p if art == 'e' else alt(art, p)
    try:
        r, w = D.bauen(teile, Lage(P), b['y0']); v = Polygon(VORBAU); r2, w2 = D.bauen([teil('seite_s', v.buffer(1))], Lage(v), b['y0'])
    finally: D.ebenen = alt
    a, c = np.array(VORBAU[0]), np.array(VORBAU[3])                                                    # die Wand zum Seitenschiff hin braucht der Vorbau nicht
    innen = lambda q: all(abs(np.cross(np.append(c-a, 0), np.append(np.array(p)-a, 0))[2])/np.hypot(*(c-a)) < .1 for p in zip(q[::3], q[2::3]))
    g = q.tolist(); g[57:57] = [list(VORBAU[k]) for k in (3, 2, 1, 0)]                                   # zwischen Querbau und Westecke
    w += [q for q in w2 if not innen(q)]; streifen, kanten = traufen(w)
    return r+r2+streifen, w, [[round(float(v), 2) for p in g for v in p]], kanten

PFEILER = [(9, 5, -2.1)]+[(i, j, 1.95) for i, j in ((13, 10), (17, 14), (21, 18), (25, 22), (30, 27), (34, 31), (39, 36), (43, 40), (47, 44), (51, 48), (55, 52))]     # Ecken im Umriss, Höhe
def koerper(g, y1):
    """[Höhe, x, z, …]: woran man anstößt. Der Umriss vom Land wäre überall so hoch wie der First"""
    q = np.array(g[0]).reshape(-1, 2); r = lambda p, y: [y]+[round(float(v), 2) for u in p for v in u]
    return [r([NW, *OBEN, SW], y1), r([q[3], q[4], VN, NW], .28), r([SW, VS, q[56], (374.32, -15.40)], .5), r(VORBAU, -1.25)]+[r(q[j:i+1], y) for i, j, y in PFEILER]

def traufen(w):
    """Unten läuft das Dach flacher aus (Aufschiebling), davor Rinne und rotes Gesims: Streifen von einer Höhenlinie der Dachfläche bis 15 cm vor
    die Wand; die Wände darunter reichen bis an die Streifen. → Streifen, Kanten für much-landmarks.js: [0 Traufe | 1 Ortgang, x, z an der Wand,
    x, z, y vorn, …], von außen gesehen von links nach rechts"""
    streifen, kanten = [], []; runden = lambda p: [round(float(v), 2) for v in p]
    def gerade(name, h): a, b, c = E[name]; return a, b, c-h                                              # Höhenlinie der Fläche: a·x + b·z + c = 0
    treff = lambda g, h: np.linalg.solve([g[:2], h[:2]], [-g[2], -h[2]])
    def kante(p, vor, y, art=0):
        """p von außen gesehen von links nach rechts"""
        p = np.array(p, float); d = np.diff(p, axis=0); d /= np.hypot(*d.T)[:, None]; n = np.c_[-d[:, 1], d[:, 0]]; m = len(d); aus = []
        for k in range(m+1): i, j = max(k-1, 0), min(k, m-1); aus.append(p[k]+(n[i]+n[j])*vor/(1+n[i]@n[j]))
        kanten.append([art]+[v for q, o, h in zip(p, aus, np.broadcast_to(y, m+1)) for v in runden((*q, *o, h))]); return aus
    def wandhoehe(a, b, y):
        a, b = np.array(a), np.array(b); l = np.hypot(*(b-a))
        for q in w:
            v = np.array(q).reshape(-1, 3); p = v[:, [0, 2]]-a; ab = np.abs(p@np.array([-(b-a)[1], (b-a)[0]])/l); u = p@(b-a)/l
            if (ab < .06).all() and (u > -.1).all() and (u < l+.1).all():
                for k in np.nonzero(v[:, 1] > min(1.4, y-1.2))[0]: q[3*k+1] = y
    # Querbau und Chöre: Streifen ab Höhe 3,65, Rinne auf 2,71
    namen = list(UEBER); h = 3.65; y = 2.71; l = [gerade(n, h) for n in namen]; schiff = {'n': gerade('schiff_n', 3.64), 's': gerade('schiff_s', 3.86)}          # Enden unter dem Dach vom Mittelschiff
    innen = [treff(schiff['n'], l[0])]+[treff(a, b) for a, b in zip(l, l[1:])]+[treff(l[-1], schiff['s'])]; aussen = kante(OBEN[::-1], .15, y)[::-1]
    for k in range(len(l)): streifen.append([v for q, t in ((innen[k], h), (innen[k+1], h), (aussen[k+1], y), (aussen[k], y)) for v in runden((q[0], t, q[1]))]); wandhoehe(OBEN[k], OBEN[k+1], y+.09)
    # Mittelschiff: ab 1 m hinter der Wand, östlich bis in die Kehle zum Querbau
    for name, west, ost, quer, h, y in (('schiff_n', NW, VN, 'west_n', 3.90, 3.38), ('schiff_s', SW, VS, 'west_s', 4.10, 3.52)):
        g = gerade(name, h); d = np.array(LAENGS); a = np.array(west); i0 = a+np.array(g[:2])*-(g[0]*a[0]+g[1]*a[1]+g[2])/np.hypot(*g[:2])**2; i1 = treff(g, gerade(quer, h))
        o0, o1 = kante([ost, west] if name == 'schiff_n' else [west, ost], .15, y)[::-1 if name == 'schiff_n' else 1]; o1 = o1+d*.55
        streifen.append([v for q, t in ((i0, h), (i1, h), (o1, y), (o0, y)) for v in runden((q[0], t, q[1]))]); wandhoehe(west, ost, y+.02)
    # Seitenschiffe und Vorbau: kein Knick, nur 15 cm Überstand
    for name, a, b in (('seite_n', (396.44, -26.80), (378.18, -30.86)), ('seite_s', (374.32, -15.40), VORBAU[0]), ('seite_s', VORBAU[3], (392.99, -11.25)), ('seite_s', VORBAU[1], VORBAU[2])):
        e = E[name]; hoch = lambda p: e[0]*p[0]+e[1]*p[1]+e[2]; d = np.subtract(b, a)/np.hypot(*np.subtract(b, a)); n = np.array([-d[1], d[0]])*.15; o = [a+n, b+n]; kante([a, b], .15, [hoch(q) for q in o])
        streifen.append([v for q in (a, b, o[1], o[0]) for v in runden((q[0], hoch(q), q[1]))])
    giebel = (376.28, -23.09)
    for p, y in (([(378.18, -30.86), NW], [-1.35, .27]), ([NW, giebel, SW], [3.08, 7.16, 3.28]), ([SW, (374.32, -15.40)], [.49, -1.31]), (VORBAU[:2], [-1.25, -2.61]), (VORBAU[2:], [-2.44, -1.23])): kante(p, .09, y, 1)
    return streifen, kanten


if __name__ == '__main__':
    J = json.load(open(MUCH+'buildings.json', encoding='utf-8')); b = next(q for q in J['b'] if q['id'] == HAUS)
    if len(b['g'][0]) != 118: b['g'] = [b['g'][0][:114]+b['g'][0][122:]]                                  # Umriss vom Land ohne den schon ergänzten Vorbau
    b['r'], b['w'], b['g'], b['t'] = dach(b); b['y1'] = round(max(v for q in b['r'] for v in q[1::3]), 2); b['k'] = koerper(b['g'], b['y1']); print(len(b['r']), 'Dachflächen', len(b['w']), 'Wände, First', b['y1'], 'Umriss', len(b['g'][0])//2, 'Punkte')
    ablegen(MUCH+'buildings.json', json.dumps(J, ensure_ascii=False, separators=(',', ':')).encode())
    K = json.load(open(MUCH+'kamine.json', encoding='utf-8')); alt = json.dumps(K); K['k'].pop(HAUS, None); K['k'][SUED[0]] = [KAMIN]          # der "Kamin" der Kirche ist eine Dachluke
    if json.dumps(K) != alt:
        zeilen = ',\n'.join(f'"{i}":'+json.dumps(v, separators=(',', ':')) for i, v in K['k'].items())
        ablegen(MUCH+'kamine.json', ('{\n"info":'+json.dumps(K['info'], ensure_ascii=False)+',\n"k":{\n'+zeilen+'\n}}\n').encode()); print('kamine.json geändert')
    F = json.load(open(MUCH+'fassaden.json', encoding='utf-8')); weg = [i for i in (HAUS, *SUED) if F['h'].pop(i, None)]                       # glatte rosa Wände aus nrw-level.js
    if weg: ablegen(MUCH+'fassaden.json', json.dumps(F, separators=(',', ':'), ensure_ascii=False).encode()); print('fassaden.json ohne', *weg)
