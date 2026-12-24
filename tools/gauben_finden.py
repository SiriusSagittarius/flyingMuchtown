#!/usr/bin/env python3
"""
Gauben für alle Häuser in Much finden  →  assets/nrw/much/gauben.json   (gezeichnet von src/much-gauben.js)

Das amtliche 3D-Gebäudemodell (LoD2, assets/nrw/much/buildings.json) kennt nur glatte Dächer. Die Gauben stehen in den
Laserpunkten der Landesbefliegung (rund 14 Punkte je m², Januar 2022): überall, wo die Punkte klar über der amtlichen
Dachfläche liegen, steht etwas auf dem Dach. In jeden solchen Fleck wird eine Gaube eingepasst:
  Art 0 = Schlepp- oder Flachgaube (eine Fläche), 1 = Giebelgaube oder Quergiebel (First + zwei Flächen), 2 = Tonnengaube
Kamine, Bäume, Anbauten, Dachkehlen und Häuser, deren amtliches Dach nicht stimmt, fallen durch die Proben weg.

AUSGENOMMEN sind die Häuser Schulstraße 16–20: die hat Sven von Hand gemacht (Sven, 23.12.2026). Nicht wieder aufnehmen.

Aufruf (aus dem Projektordner, dauert keine halbe Minute):
    python tools/gauben_finden.py                    schreibt assets/nrw/much/gauben.json
    python tools/gauben_finden.py --bild bogen.png   dazu Übersichtsbögen (Luftbild | Abweichung) bogen_0.png, bogen_1.png …
Braucht numpy und scipy, für --bild pillow, für das erste Einlesen der Laserdaten laspy mit lazrs.
Die Dachpunkte liegen fertig in ../flying_aussortiert/laserdaten_much/dachpunkte.npz (rund 45 MB). Fehlt die Datei, lädt das
Werkzeug die zwölf Laserkacheln (1,2 GB) dorthin und baut sie neu; danach können die Kacheln (*.laz) weg.
Nach dem Neuschreiben von gauben.json die Nummer GAUBEN_V in src/nrw-level.js hochzählen.

Daten: Geobasis NRW, 3D-Messdaten, Datenlizenz Deutschland – Zero – 2.0
https://www.opengeodata.nrw.de/produkte/geobasis/hm/3dm_l_las/3dm_l_las/
"""
import json, math, os, sys, time
from collections import Counter, defaultdict
from multiprocessing import Pool
import numpy as np
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from much_holen import GEBIET, LASER, MUCH, P, laser as laser_holen

# Schulstraße 16, 16a, 16b, 20 und der Carport: von Hand gebaut, bleiben außen vor. Nr. 17 und 19 gegenüber liegen auch in
# Svens „schulstrasse 16-20“ und bleiben ebenso, wie sie sind.
VON_HAND_GEBAUT = {'DENW46AL1000Uqd1', 'DENW46AL1000Uqo4', 'DENW46AL1000Ur70', 'DENW46AL6u00003B', 'DENW46AL1000UrHX',
                   'DENW46AL1000Uqw5', 'DENW46AL1000Uqht'}

# Häuser ohne Gauben, an denen trotzdem etwas gefunden wird (amtliches Dach falsch, Bäume, angebaute Dächer)
KEINE = {'DENW46AL1000UqLt', 'DENW46AL1000UrOK', 'DENW46ALrY000028', 'DENW46AL1000Uqhm', 'DENW46ALVZ000075', 'DENW46AL1000UqIG',
         'DENW46AL1000UqIh', 'DENW46AL1000UqGP', 'DENW46AL1000UrMp', 'DENW46AL1000UqbN', 'DENW46AL2MF0001v', 'DENW46AL1000Uqzh',
         'DENW46AL1000Uqc4', 'DENW46AL1000UpyU', 'DENW46AL1000UrPo', 'DENW46AL1000UqXi', 'DENW46AL1000UrDr', 'DENW46AL1000UqcM',
         'DENW46AL1000UrVe', 'DENW46AL1000UqvH', 'DENW46AL1000UvAs', 'DENW46AL1000Uv6r', 'DENW46AL1000Uv9q', 'DENW46ALNN00008j',
         'DENW46AL1000Uq14', 'DENW46AL1000Ur4e', 'DENW46AL1000UqOa', 'DENW46AL1000UqRo', 'DENW46AL1000UqQq', 'DENW46AL1000UrQD',
         'DENW46AL1000UqbT', 'DENW46AL2Z20005P',
         # große Karte: Bäume, erneuerte Dächer, amtliches Dach falsch
         'DENW46AL9Km000K8', 'DENW46AL1000UqdM',
         'DENW46AL9Km000Jd',
         'DENW46AL94S0004K', 'DENW46AL400004ly', 'DENW46AL1000UrSr', 'DENW46AL7W000058', 'DENW46AL7W00002t', 'DENW46AL9L0000Uc', 'DENW46AL1000Uqjg', 'DENW46AL3ng000Dx', 'DENW46AL1000UqHF', 'DENW46AL1000UqHO', 'DENW46AL1000UrTC',
         'DENW46AL1000TlXZ',   # Dr.-Wirtz-Straße 4: die drei Giebel gehören zum Dach (flying_aussortiert/much_quellen/dachumbau_2026-12-24)
         'DENW46AL1000UrVO', 'DENW46AL1000Ur6F', 'DENW46AL1000UrGS'}   # stehen fertig in FERTIG
# einzelne falsche Treffer: (Haus, x, z der Frontmitte)
FALSCH = [('DENW46AL2Yc0004v', 110.4, -26.5), ('DENW46AL2Yc0004v', 98.5, -26.8), ('DENW46AL1000Uq6v', -261.9, -115.2),
          ('DENW46AL1000Uq6v', -261.5, -121.7), ('DENW46AL1000UqRy', -285.7, 22.6), ('DENW46AL1000UqRy', -268.8, 35.8),
          ('DENW46AL1000UqRy', -270.4, 33.1), ('DENW46AL1000Uq93', 83.6, 157.2),
          ('DENW46AL1000UqDw', -977.4, 402.0), ('DENW46AL9L0000Kp', 749.1, 459.6), ('DENW46AL1000Ur7A', 151.4, 673.8)]
# nach der Laserbefliegung (Januar 2022) gebaut: fertige Zeilen, gemessen am 3D-Modell 2025
FERTIG = {'DENW46AL1000Uqzw': [[-288.66, -204.48, -0.251, -0.968, 3.3, 0.69, 5.1, 0, 1.51, 0.303, 0]],      # Schlesierweg 17
          'DENW46AL1000UqOH': [[-326.62, -200.3, 0.003, -1.0, 3.7, 0.701, 5.1, 0, 1.29, 0.379, 0]],         # Schlesierweg 9
          'DENW46AL1000UrXz': [[-365.5, -200.4, -0.284, 0.959, 11.6, 0.716, 5.6, 0, 1.73, 0.298, 0]],       # Schlesierweg 1
          'DENW46ALT500003e': [[-326.11, -346.1, 0.962, 0.274, 3.6, 0.65, 4.3, 0, 1.36, 0.263, 1]],         # Danziger Straße 21
          # von Hand nach dem 3D-Modell: Bäume haben die Messung gestört, oder das Dach ist jetzt ein anderes (flying_aussortiert/much_quellen/dachumbau_2026-12-24)
          'DENW46AL1000UrVO': [[-314.33, -39.72, -0.998, -0.068, 3.1, 0.669, 5.0, 1, 0.4, 1.63, 1], [-304.21, -39.03, 0.998, 0.068, 3.1, 0.573, 5.2, 1, 0.1, 1.26, 1]],   # Am weißen Kreuz 5
          'DENW46AL1000Ur6F': [[-640.43, -219.55, 0.239, -0.971, 2.2, 0.717, 5.3, 1, 1.35, 1.98, 1], [-633.58, -217.86, 0.239, -0.971, 2.2, 0.717, 5.3, 1, 1.35, 1.98, 1]],   # Kantstraße 1a
          'DENW46AL1000UrGS': [[-86.43, -421.23, 0.966, -0.259, 2.3, 0.535, 6.5, 1, 0.75, 1.54, 1], [-85.62, -418.19, 0.966, -0.259, 2.3, 0.535, 6.5, 1, 0.75, 1.54, 1], [-84.8, -415.15, 0.966, -0.259, 2.3, 0.535, 6.5, 1, 0.75, 1.54, 1], [-98.13, -414.84, -0.966, 0.259, 2.3, 0.535, 6.4, 1, 0.65, 1.4, 1], [-85.54, -409.0, 0.966, -0.259, 2.2, 0.521, 6.0, 1, 0.7, 1.47, 1]]}   # Auf dem Kamp 3
# Häuser, bei denen die Suche etwas mehr Spielraum braucht. versatz: so weit darf die Dachfläche verschoben sein (m),
# anbau=False: vor den Gauben liegen eigene Vorsprünge im amtlichen Modell, die nicht als Anbau zählen
SONDER = {'DENW46AL1000TlUk': dict(anbau=False)}        # Talstraße 11: Tonnengauben
# Dachseiten, die schlecht zum amtlichen Dach passen und trotzdem echte Gauben haben
TROTZDEM = {'DENW46AL1000UpyE', 'DENW46AL1000UrDu', 'DENW46AL1000Tkao', 'DENW46AL1000UrWy'}
# Von der Suche nicht gefundene Gauben, im Laser-Relief und im 3D-Modell 2025 abgelesen: (Haus, x, z der Frontmitte, Breite,
# Tiefe, Art g/f/r). G = Giebel, der über die Hausgrenze reicht (Doppelhaus mit gemeinsamem Giebel), er steht nur bei einem der
# Häuser. Dahinter wahlweise die Richtung bergab (dx, dz), wenn sich zwei Dachseiten überdecken. Die Höhen kommen auch hier aus
# den Laserpunkten.
HAND = [
    ('DENW46AL8fC0000g', 117.18, -86.35, 2.8, 3.6, 'g'),   # Hauptstraße 43, Nordseite
    ('DENW46AL8fC0000g', 122.70, -86.66, 2.8, 4.1, 'g'),
    ('DENW46AL8fC0000g', 127.92, -86.48, 2.8, 3.9, 'g'),
    ('DENW46AL8fC0000g', 132.77, -86.23, 2.8, 4.1, 'g'),
    ('DENW46AL8fC0000g', 112.63, -56.81, 2.8, 3.5, 'g'),   # Hauptstraße 43, Südseite
    ('DENW46AL8fC0000g', 120.16, -56.69, 2.8, 3.5, 'g'),
    ('DENW46AL8fC0000g', 126.40, -56.57, 2.8, 3.5, 'g'),
    ('DENW46AL8fC0000g', 132.41, -56.33, 2.8, 3.5, 'g'),
    ('DENW46AL1000UpyE', 342.26, -91.22, 3.5, 3.0, 'g'),   # Haus neben Dr.-Wirtz-Straße 4
    ('DENW46AL1000UqnN', -404.83, 448.49, 1.8, 2.4, 'g'),  # Kremersiefen 6
    ('DENW46AL1000UqNf', -245.47, 382.74, 2.7, 1.1, 'f'),  # Eichenweg 14
    ('DENW46AL1000UqNf', -241.66, 381.73, 2.8, 1.2, 'f'),
    ('DENW46AL1000Ur9e', 53.54, -26.39, 9.7, 10.4, 'g'),   # Hauptstraße 50: großer Quergiebel nach Süden
    # zweite Runde für die ganze Karte: eingepasst an Laser 2022 und 3D-Modell 2025, jede Stelle angesehen
    ('DENW46AL9L0000Iz', 651.35, 359.39, 3.6, 1.5, 'g'),  # Bernsauelerberg 35
    ('DENW46ALe100000X', 649.62, 385.37, 6.5, 2.5, 'g', 0.998, 0.063),  # Bernsauelerberg 37
    ('DENW46AL1000UqIY', -292.20, -371.63, 5.9, 4.1, 'f'),  # Danziger Straße 16
    ('DENW46AL1000Ur7v', -469.48, -248.61, 7.9, 3.1, 'g'),  # Doullenser Straße 10
    ('DENW46AL1000UqY8', -377.54, 576.29, 9.5, 3.7, 'g'),  # Dörrenbitze 19
    ('DENW46AL1000UqY8', -374.45, 566.26, 7.8, 3.0, 'g'),
    ('DENW46AL1000UqKc', -369.81, 613.24, 7.1, 3.4, 'g'),  # Dörrenbitze 20
    ('DENW46AL1000UqyT', -308.55, 630.06, 4.4, 1.9, 'f'),  # Dörrenbitze 26
    ('DENW46AL1000UrEF', -506.19, 180.45, 8.1, 3.5, 'G'),  # Eltersbach 1
    ('DENW46AL10015UG0', -473.11, 187.06, 4.0, 2.3, 'f'),  # Eltersbach 2
    ('DENW46AL1000UqGs', -395.16, 480.01, 7.0, 1.9, 'g'),  # Eltersbach 32
    ('DENW46AL1000UqV2', 303.08, -66.77, 2.0, 1.0, 'g'),  # Gartenstraße 1
    ('DENW46AL1000UqV2', 306.60, -67.17, 2.0, 1.0, 'g'),
    ('DENW46AL5MZ0002z', 304.50, -106.49, 5.9, 5.2, 'f'),  # Gartenstraße 7
    ('DENW46AL1000UqKq', 317.14, -34.81, 4.7, 6.3, 'g'),  # Hauptstraße 18
    ('DENW46AL1000Tciv', 223.65, -30.94, 4.9, 3.4, 'g'),  # Hauptstraße 34
    ('DENW46AL1000UqZB', 182.43, -70.46, 15.1, 3.7, 'f'),  # Hauptstraße 37
    ('DENW46AL1000UqH8', 463.55, -55.31, 6.0, 2.1, 'f'),  # Hauptstraße 5
    ('DENW46AL1000Uqtv', -59.34, -45.28, 7.7, 3.0, 'g'),  # Hauptstraße 62
    ('DENW46AL1000UqLg', -7.04, -7.58, 8.8, 2.4, 'f'),  # Heldweg 1
    ('DENW46AL1000UqDf', -31.42, 5.21, 5.5, 3.0, 'g'),  # Heldweg 2
    ('DENW46AL1000UqCN', 191.02, 453.93, 5.4, 1.7, 'g'),  # Hohe Fuhr 21
    ('DENW46AL1000UqF9', 57.98, -339.73, 2.1, 2.8, 'f'),  # In der Schlade 4
    ('DENW46AL1000UqDR', 480.11, 22.69, 8.7, 2.7, 'g'),  # In der Schweiz 9
    ('DENW46AL1000UqfQ', -728.08, -289.19, 7.2, 3.4, 'g'),  # Kantstraße 6
    ('DENW46AL1000UqmK', 446.28, 18.49, 5.2, 1.7, 'g'),  # Kirchstraße 6
    ('DENW46AL1000UrPp', 207.62, 343.51, 4.7, 1.9, 'g'),  # Klosterberg 15
    ('DENW46AL1000UrPp', 209.81, 348.51, 3.9, 2.1, 'g'),
    ('DENW46AL1000UqYh', 212.60, 190.49, 4.6, 1.7, 'g'),  # Klosterberg 2
    ('DENW46AL1000UrJc', 288.05, 376.27, 2.6, 3.2, 'f'),  # Klosterberg 32
    ('DENW46AL1000UrYy', 290.46, 417.22, 8.4, 3.0, 'g'),  # Klosterberg 36
    ('DENW46AL1000Ur7Z', 155.37, 152.02, 6.7, 6.4, 'g'),  # Klosterstraße 18
    ('DENW46AL1000UqwU', 332.66, 121.58, 8.3, 4.2, 'g'),  # Klosterstraße 3
    ('DENW46AL1000UrGm', 315.46, 113.38, 3.7, 3.4, 'g'),  # Klosterstraße 7
    ('DENW46AL1000UrKV', 302.61, 115.68, 6.5, 3.5, 'g'),  # Klosterstraße 9
    ('DENW46AL1000Uquy', -446.71, -398.60, 8.4, 3.6, 'G'),  # Köriser Straße 13
    ('DENW46AL1000Uquy', -434.44, -399.09, 5.4, 2.4, 'G'),
    ('DENW46AL1000Uq0L', 394.66, 45.11, 6.1, 1.6, 'g'),  # Lindenstraße 15
    ('DENW46AL1000Uqra', 251.98, -1.85, 3.6, 2.8, 'g'),  # Lindenweg 1
    ('DENW46AL9Km000JG', 1404.93, -718.19, 5.6, 3.2, 'g'),  # Niederwahn 52
    ('DENW46AL60001ALE', -537.90, 59.39, 4.5, 2.0, 'g'),  # Ober dem Garten 16
    ('DENW46AL1000Uqfr', 181.27, 702.03, 10.0, 4.0, 'G'),  # Reichenstein 13
    ('DENW46AL1000UqOR', -35.79, -444.53, 8.2, 4.6, 'G'),  # Schmerbachstraße 29
    ('DENW46AL1000UrA6', -216.11, -508.35, 2.4, 1.7, 'g'),  # Schmerbachstraße 53
    ('DENW46AL1000UrA6', -213.84, -507.69, 2.4, 1.7, 'g'),
    ('DENW46AL1000UrUS', 208.14, -384.04, 4.5, 1.6, 'g'),  # Schmerbachstraße 5
    ('DENW46AL1000UqoD', -404.97, -492.45, 7.9, 4.8, 'g'),  # Schmerbachstraße 72
    ('DENW46AL1000Uq93', 86.96, 145.35, 4.6, 1.8, 'f'),  # Schulstraße 1
    ('DENW46AL1000UrYQ', -241.54, 73.49, 5.0, 2.3, 'g'),  # Schulstraße 33
    ('DENW46AL1000UqUo', -6.28, 166.09, 3.5, 1.4, 'g'),  # Schulstraße 8
    ('DENW46ALui00000X', 43.59, 94.68, 9.0, 4.7, 'g'),  # Talstraße 5a
    ('DENW46AL1000vvIB', 1617.98, 283.60, 6.0, 2.5, 'g'),  # Vogelsangen 1
    ('DENW46AL1000UrFH', -316.44, 153.64, 9.9, 2.6, 'g'),  # Webersbitze 3
    ('DENW46AL1000vvJF', 1664.10, 1211.92, 8.7, 2.8, 'f'),  # Wersch 69
    ('DENW46AL1000Tl4y', 7.85, -147.79, 3.8, 1.4, 'g'),  # Zanderstraße 21
    ('DENW46AL1000Tl4y', 13.37, -151.70, 2.5, 1.7, 'g'),
    ('DENW46AL1000Tl4y', 16.70, -147.87, 3.1, 1.7, 'g'),
    ('DENW46AL1000Ur9L', -550.42, -162.99, 5.8, 3.1, 'g'),  # ohne Nummer
    ('DENW46AL1000UqSn', 163.81, -304.09, 6.3, 1.9, 'g'),
    ('DENW46AL1000UqFv', 351.35, 777.94, 4.6, 3.1, 'g'),
    ('DENW46AL1000UqqM', 447.13, 50.76, 6.0, 2.8, 'g'),
]
NUR_HAND = {'DENW46AL8fC0000g'}                            # hier gilt nur die Liste oben

META = json.load(open(MUCH + 'meta.json', encoding='utf-8'))
E0, N0 = META['utm32']; BASE = META['base']
B = json.load(open(MUCH + 'buildings.json', encoding='utf-8'))['b']
if os.path.exists(MUCH + 'anbaudaecher.json'):              # Dächer der Anbauten bis zur Kehle verlängert (tools/anbaudaecher_finden.py), wie im Spiel
    _A = json.load(open(MUCH + 'anbaudaecher.json', encoding='utf-8'))['a']
    for _b in B: _b['r'] += [[v for e in P_ for v in e[:3]] for P_, _ in _A.get(_b['id'], [])]
C = 0.3            # Rasterweite (m)
HOCH = 0.35        # ab dieser Höhe über der Dachfläche zählt ein Punkt (m)


# ------------------------------------------------------------------ Geometrie
def newell(p):
    q = np.roll(p, -1, axis=0)
    n = np.array([((p[:, 1]-q[:, 1])*(p[:, 2]+q[:, 2])).sum(), ((p[:, 2]-q[:, 2])*(p[:, 0]+q[:, 0])).sum(), ((p[:, 0]-q[:, 0])*(p[:, 1]+q[:, 1])).sum()])
    l = np.linalg.norm(n); return n/l if l else n

def in_poly(px, pz, ring):
    c = np.zeros(px.shape, bool); n = len(ring); j = n-1
    for i in range(n):
        xi, zi = ring[i]; xj, zj = ring[j]
        if zi != zj: c ^= ((zi > pz) != (zj > pz)) & (px < (xj-xi)*(pz-zi)/(zj-zi)+xi)
        j = i
    return c

def flaechen(b):
    """Dachflächen eines Hauses: Eckpunkte, Normale, Gefälle"""
    out = []
    for k, r in enumerate(b['r']):
        p = np.array(r, float).reshape(-1, 3); n = newell(p)
        if abs(n[1]) < 0.05: continue
        if n[1] < 0: n = -n
        out.append(dict(k=k, p=p, n=n, gx=n[0]/n[1], gz=n[2]/n[1], ring=p[:, [0, 2]], neig=math.degrees(math.acos(min(1, n[1])))))
    return out

def dachhoehe(fl, x, z):
    """Höchstes Dach über x/z und die Nummer der Fläche (-1 = kein Dach)"""
    y = np.full(x.shape, -np.inf); wer = np.full(x.shape, -1)
    for i, f in enumerate(fl):
        r = f['ring']; m = (x >= r[:, 0].min())&(x <= r[:, 0].max())&(z >= r[:, 1].min())&(z <= r[:, 1].max())
        if not m.any(): continue
        mm = np.zeros(x.shape, bool); mm[m] = in_poly(x[m], z[m], r)
        h = f['p'][0, 1]-f['gx']*(x-f['p'][0, 0])-f['gz']*(z-f['p'][0, 2])
        t = mm & (h > y); y[t] = h[t]; wer[t] = i
    return y, wer

def flaeche2d(r):
    x, z = r[:, 0], r[:, 1]; return abs((x*np.roll(z, -1)-np.roll(x, -1)*z).sum())/2

def gruppen(fl):
    """Flächen in derselben Ebene zusammenfassen (das amtliche Modell zerlegt Dachseiten in Dreiecke)"""
    par = list(range(len(fl)))
    def f(i):
        while par[i] != i: i = par[i]
        return i
    for i in range(len(fl)):
        for j in range(i+1, len(fl)):
            if fl[i]['n']@fl[j]['n'] < math.cos(math.radians(4)): continue
            c = fl[j]['p'].mean(0); h = fl[i]['p'][0, 1]-fl[i]['gx']*(c[0]-fl[i]['p'][0, 0])-fl[i]['gz']*(c[2]-fl[i]['p'][0, 2])
            if abs(h-c[1]) < 0.2: par[f(j)] = f(i)
    g = defaultdict(list)
    for i in range(len(fl)): g[f(i)].append(i)
    return list(g.values())

_FL = [flaechen(b) for b in B]
_BB = [(np.concatenate([f['ring'] for f in fl]).min(0), np.concatenate([f['ring'] for f in fl]).max(0)) if fl else None for fl in _FL]
def dach_ringsum(x, z):
    """Höchstes Dach aller Häuser über x/z"""
    y = np.full(x.shape, -np.inf)
    for fl, bb in zip(_FL, _BB):
        if bb is None or bb[0][0] > x.max() or bb[1][0] < x.min() or bb[0][1] > z.max() or bb[1][1] < z.min(): continue
        y = np.maximum(y, dachhoehe(fl, x, z)[0])
    return y


# ------------------------------------------------------------------ Laserpunkte
def _kachel(f):
    """Eine Laserkachel: alle ersten Echos über den Hausgrundrissen (+1 m)"""
    import laspy
    M = 0.5; X0, Z0, X1, Z1 = GEBIET; NX, NZ = int((X1-X0)/M), int((Z1-Z0)/M); maske = np.zeros((NZ, NX), bool); gx = X0+(np.arange(NX)+0.5)*M; gz = Z0+(np.arange(NZ)+0.5)*M
    l = laspy.read(LASER+f); x = np.asarray(l.x)-E0; y = np.asarray(l.z)-BASE; z = -(np.asarray(l.y)-N0); kasten = (x.min()-5, x.max()+5, z.min()-5, z.max()+5)
    for b in B:
        for g in b['g']:
            r = np.array(g, float).reshape(-1, 2)
            if r[:, 0].max() < kasten[0] or r[:, 0].min() > kasten[1] or r[:, 1].max() < kasten[2] or r[:, 1].min() > kasten[3]: continue
            i0, i1 = [int((v-X0)/M) for v in (r[:, 0].min(), r[:, 0].max())]; k0, k1 = [int((v-Z0)/M) for v in (r[:, 1].min(), r[:, 1].max())]
            s = np.s_[max(0, k0):k1+2, max(0, i0):i1+2]; maske[s] |= in_poly(*np.meshgrid(gx[s[1]], gz[s[0]]), r)
    maske = ndi.binary_dilation(maske, iterations=2)
    ok = (np.asarray(l.return_number) == 1) & ~np.isin(np.asarray(l.classification), (2, 9, 18, 24, 26))
    i = np.floor((x-X0)/M).astype(int); k = np.floor((z-Z0)/M).astype(int); ok &= (i >= 0)&(i < NX)&(k >= 0)&(k < NZ); ok[ok] = maske[k[ok], i[ok]]
    return np.stack([x[ok], y[ok], z[ok]], 1).astype('f4')

def punkte_bauen():
    """Dachpunkte aller Häuser aus den Laserkacheln in eine Datei legen (drei Kacheln gleichzeitig, rund eine Minute)"""
    F = sorted(f for f in os.listdir(LASER) if f.endswith('.laz')) if os.path.isdir(LASER) else []
    if len(F) < 12: laser_holen(); F = sorted(f for f in os.listdir(LASER) if f.endswith('.laz'))
    with Pool(3) as p: alle = p.map(_kachel, F, chunksize=1)
    for f in ('pkt_sort.npy', 'pkt_korb.npy'):
        if os.path.exists(LASER+f): os.remove(LASER+f)
    np.savez_compressed(LASER+'dachpunkte.npz', p=np.concatenate(alle)); print(sum(map(len, alle)), 'Dachpunkte aus', len(F), 'Kacheln', flush=True)

def _laden():
    """Punkte nach 8-m-Körben sortiert, als Speicherabbild (jeder Prozess liest nur, was er braucht)"""
    if not os.path.exists(LASER+'dachpunkte.npz'): punkte_bauen()
    if not os.path.exists(LASER+'pkt_sort.npy'):
        p = np.load(LASER+'dachpunkte.npz')['p'].astype('f4'); kx = np.floor(p[:, 0]/8).astype(int); kz = np.floor(p[:, 2]/8).astype(int)
        o = np.lexsort((kz, kx)); p = p[o]; kx = kx[o]; kz = kz[o]
        br = np.flatnonzero(np.r_[True, (np.diff(kx) != 0)|(np.diff(kz) != 0)]); en = np.r_[br[1:], len(p)]
        np.save(LASER+'pkt_korb.npy', np.stack([kx[br], kz[br], br, en], 1)); np.save(LASER+'pkt_sort.npy', p)
    return np.load(LASER+'pkt_sort.npy', mmap_mode='r'), {(int(a), int(b)): (int(c), int(d)) for a, b, c, d in np.load(LASER+'pkt_korb.npy')}
PKT = KORB = None
def punkte(x0, x1, z0, z1):
    global PKT, KORB
    if PKT is None: PKT, KORB = _laden()
    r = [PKT[a:e] for gx in range(int(x0//8), int(x1//8)+1) for gz in range(int(z0//8), int(z1//8)+1) for a, e in [KORB.get((gx, gz), (0, 0))] if e > a]
    if not r: return np.zeros((0, 3))
    q = np.concatenate(r).astype(float); return q[(q[:, 0] >= x0)&(q[:, 0] <= x1)&(q[:, 2] >= z0)&(q[:, 2] <= z1)]


# ------------------------------------------------------------------ Einpassen
def lsq(A, y, runden=5):
    w = np.ones(len(y), bool); c = None
    for k in range(runden):
        c, *_ = np.linalg.lstsq(A[w], y[w], rcond=None); e = y-A@c; s = max(0.08, 1.4826*np.median(np.abs(e[w]))); w = np.abs(e) < 2.5*s
        if w.sum() < 6: break
    return c, y-A@c
def rms85(e): g = np.sort(np.abs(e))[:max(6, int(0.85*len(e)))]; return math.sqrt((g**2).mean())

def nachmessen(a, s, r, rng, maxv=1.4):
    """Liegt die amtliche Dachfläche daneben? Häufigste Ebene der Abweichung suchen → Versatz (a, s), Anteil der Punkte darauf"""
    am, sm = a.mean(), s.mean(); A = np.stack([np.ones_like(a), a-am, s-sm], 1)
    nah = np.abs(r) < 0.3; v0 = np.median(r[nah]) if nah.sum() > 20 else 0.0; in0 = (np.abs(r-v0) < 0.09).mean()
    beste = (in0, np.array([v0, 0, 0])); n = len(r)
    for _ in range(260):
        i = rng.choice(n, 3, replace=False)
        try: c = np.linalg.solve(A[i], r[i])
        except np.linalg.LinAlgError: continue
        if abs(c[0]) > maxv or abs(c[1]) > 0.13 or abs(c[2]) > 0.24: continue
        q = (np.abs(r-A@c) < 0.09).mean()
        if q > beste[0]+0.08: beste = (q, c)
    q, c = beste
    if q > in0 and in0 < 0.4 and not (c[0] > 0.3 and in0 > 0.2):
        for _ in range(3):
            w = np.abs(r-A@c) < 0.1
            if w.sum() < 20: break
            c, *_ = np.linalg.lstsq(A[w], r[w], rcond=None)
        q = (np.abs(r-A@c) < 0.09).mean()
    else: q, c = in0, np.array([v0, 0, 0])
    return (lambda aa, ss: c[0]+c[1]*(aa-am)+c[2]*(ss-sm)), q

def trennen(pa, ps, ph):
    """Mehrere Gauben nebeneinander: Täler im Querprofil der vorderen Hälfte → Trennstellen"""
    s0 = np.percentile(ps, 2); t = np.percentile(ps, 98)-s0; v = ps < s0+0.6*t
    if v.sum() < 20: return []
    a0, a1 = np.percentile(pa[v], [1, 99]); n = int((a1-a0)/0.25)
    if n < 8: return []
    k = ((pa[v]-a0)/0.25).astype(int); pr = np.array([np.median(ph[v][k == i]) if (k == i).sum() > 1 else np.nan for i in range(n)])
    ok = np.isfinite(pr)
    if ok.sum() < 8: return []
    pr = np.interp(np.arange(n), np.flatnonzero(ok), pr[ok]); pr = np.convolve(np.pad(pr, 1, 'edge'), [.25, .5, .25], 'valid')
    aus = []
    for i in range(2, n-2):
        if pr[i] > pr[max(0, i-2):i+3].min()+1e-6: continue
        if min(pr[:i].max(), pr[i+1:].max())-pr[i] > 0.35 and (not aus or i-aus[-1] > 3): aus.append(i)
    return [a0+(i+0.5)*0.25 for i in aus]

class Seite:
    """Eine Dachseite: a = entlang der Traufe, s = bergauf (waagrecht gemessen), Höhe yE(s)"""
    def __init__(S, fl, G):
        S.fl, S.G = fl, G; F = S.F = fl[max(G, key=lambda i: flaeche2d(fl[i]['ring']))]
        hl = max(1e-9, math.hypot(F['n'][0], F['n'][2])); S.dx, S.dz = F['n'][0]/hl, F['n'][2]/hl; S.tx, S.tz = -S.dz, S.dx; S.tan = hl/F['n'][1]
        e = np.concatenate([fl[i]['ring'] for i in G]); S.eA = e[:, 0]*S.tx+e[:, 1]*S.tz; S.eS = -(e[:, 0]*S.dx+e[:, 1]*S.dz); S.sT, S.sF = S.eS.min(), S.eS.max()
        S.p0 = F['p'][0]
    def as_(S, x, z): return x*S.tx+z*S.tz, -(x*S.dx+z*S.dz)
    def xz(S, a, s): return a*S.tx-s*S.dx, a*S.tz-s*S.dz
    def yE(S, s): return S.p0[1]+S.tan*(s+S.p0[0]*S.dx+S.p0[2]*S.dz)
    def drauf(S, a, s):
        x, z = S.xz(np.asarray(a, float), np.asarray(s, float)); return np.isin(dachhoehe(S.fl, x, z)[1], S.G)

def modell(pa, ps, py, a0, a1, s0, yB, tan, art=None):
    """Beste Gaubenform für Punkte in einem Kasten. art erzwingt 'g', 'f' oder 'r'. → dict oder Grund (Text)"""
    ac = (a0+a1)/2; w = a1-a0; eins = np.ones_like(pa)
    c0, e0 = lsq(np.stack([eins, pa-ac, ps-s0], 1), py); rm0 = rms85(e0)                       # eine Fläche
    best = None
    for v in np.linspace(-0.4, 0.4, 9):                                                         # Giebel: First waagrecht bergauf
        c1, e1 = lsq(np.stack([eins, -np.abs(pa-ac-v)], 1), py); rm = rms85(e1)
        if best is None or rm < best[0]: best = (rm, c1, v, e1)
    rm1, c1, v, e1 = best; gi = 1 if (c1[1] > 0.28 and rm1 < 0.8*rm0 and rm1 < 0.3 and w < 9.5) else 0
    if art: gi = {'g': 1, 'f': 0, 'r': 2}[art]
    c2 = None
    if gi == 2 or (art is None and w < 8 and (gi or c1[1] > 0.12)):                              # Tonne: Bogen
        c2, e2 = lsq(np.stack([eins, -(pa-ac), -(pa-ac)**2], 1), py); rm2 = rms85(e2)
        if art is None and c2[2] > 0 and rm2 < 0.72*min(rm1, rm0) and c2[2]*(w/2)**2 > 0.3: gi = 2
    if gi == 1:
        am = ac+v; hw = max(am-a0, a1-am); return dict(gi=1, am=am, kn=c1[1], yR=c1[0], yT=c1[0]-c1[1]*hw, hf=c1[0]-yB, tief=(c1[0]-yB)/tan, rms=rm1, quer=0, e=e1)
    if gi == 2:
        q = max(1e-3, c2[2]); am = ac-c2[1]/(2*q); hw = max(am-a0, a1-am); yR = c2[0]+c2[1]**2/(4*q)
        return dict(gi=2, am=am, kn=q*hw, yR=yR, yT=yR-q*hw*hw, hf=yR-yB, tief=(yR-yB)/tan, rms=rm2, quer=0, e=e2)
    if c0[2] > tan-0.1: return 'parallel'
    return dict(gi=0, am=ac, ph=c0[2], yT=c0[0], hf=c0[0]-yB, tief=(c0[0]-yB)/(tan-c0[2]), rms=rm0, quer=c0[1], e=e0)


def suche(b):
    """Alle Gauben eines Hauses → (Liste, verworfene Stellen)"""
    fl = flaechen(b); out = []; warum = []
    if not fl: return out, warum
    alle = np.concatenate([f['ring'] for f in fl]); x0, z0 = alle.min(0); x1, z1 = alle.max(0)
    q = punkte(x0, x1, z0, z1)
    if len(q) < 40: return out, warum
    dach, wer = dachhoehe(fl, q[:, 0], q[:, 2]); ok = wer >= 0; q = q[ok]; wer = wer[ok]
    rng = np.random.default_rng(7); so = SONDER.get(b['id'], {})
    for G in gruppen(fl):
        S = Seite(fl, G)
        if not 17 <= S.F['neig'] <= 74 or sum(flaeche2d(fl[i]['ring']) for i in G) < 8: continue
        m = np.isin(wer, G)
        if m.sum() < 30: continue
        qa, qs = S.as_(q[:, 0], q[:, 2]); a = qa[m]; s = qs[m]; y = q[m, 1]; tan = S.tan
        r = y-S.yE(s); vers, anteil = nachmessen(a, s, r, rng, so.get('versatz', 1.4)); r = r-vers(a, s); qr = q[:, 1]-S.yE(qs)-vers(qa, qs)
        if anteil < 0.17 and b['id'] not in TROTZDEM: continue      # amtliches Dach passt hier gar nicht
        a00, s00 = a.min(), s.min(); ia = ((a-a00)/C).astype(int); is_ = ((s-s00)/C).astype(int); nA, nS = ia.max()+1, is_.max()+1
        n = np.zeros((nS, nA)); h = np.zeros((nS, nA)); np.add.at(n, (is_, ia), 1); np.add.at(h, (is_, ia), r > HOCH)
        leer = n == 0; voll = np.where(leer, 0, h/np.maximum(n, 1)) >= 0.5
        di, (iy, ix) = ndi.distance_transform_edt(leer, return_indices=True); voll = np.where(leer&(di <= 1.5), voll[iy, ix], voll)
        def pruefe(pm):
            """Punkte einer Stelle → (Gaube, None) oder (None, (x, z, Grund, Breite, Tiefe))"""
            pa, ps = a[pm], s[pm]; a0, a1 = np.percentile(pa, [2, 98]); s0, s1 = np.percentile(ps, [2, 98]); a0 -= 0.08; a1 += 0.08; s0 -= 0.08; s1 += 0.08
            w = a1-a0; t = s1-s0; ac = (a0+a1)/2; vv = float(vers(ac, s0)); yB = S.yE(s0)
            weg = lambda g: (None, (*[float(v) for v in S.xz(pa.mean(), ps.mean())], g, round(w, 1), round(t, 1)))
            if w < 0.95 or t < 0.6: return weg('klein')
            M = modell(pa, ps, y[pm]-vv, a0, a1, s0, yB, tan)
            if isinstance(M, str): return weg(M)
            hf, tief, gi = M['hf'], M['tief'], M['gi']; gut = (np.abs(M['e']) < 0.25).mean()
            if hf < 0.6: return weg('flach %.2f' % hf)
            if hf > (7.0 if gi and M['yT']-yB < 3.6 else 4.2): return weg('hoch %.1f' % hf)
            if M['rms'] > 0.3 or gut < 0.6: return weg('unruhig %.2f %.2f' % (M['rms'], gut))
            if not gi and abs(M['quer'])*w > 0.8: return weg('schraeg %.2f' % M['quer'])
            if t < 0.45*tief-0.2 or t > 1.7*tief+0.6: return weg('tiefe %.1f statt %.1f' % (t, tief))
            hoehe = (s0-S.sT)/max(0.1, S.sF-S.sT)                                       # 0 = Traufe, 1 = First
            if w < 2.0 and hoehe > 0.42 or w < 1.5 and hoehe > 0.3: return weg('kamin')
            # Stimmt der Kasten? Punkte darin (vordere 65 %) müssen auf dem Gaubendach liegen
            im = (qa > a0+0.1)&(qa < a1-0.1)&(qs > s0+0.1)&(qs < s0+0.65*tief); da = qa[im]-M['am']
            ym = M['yR']-M['kn']*np.abs(da) if gi == 1 else M['yR']-M['kn']*da**2/max(M['am']-a0, a1-M['am']) if gi == 2 else M['yT']+M['quer']*da+M['ph']*(qs[im]-s0)
            passt = (np.abs(q[im, 1]-vv-np.maximum(ym, S.yE(qs[im]))) < 0.3).mean() if im.sum() > 5 else 0
            if passt < 0.7: return weg('kasten %.2f' % passt)
            # Liegt er auf dieser Dachseite? (Teile vor der Hauskante zählen nicht dagegen)
            ga, gs = np.meshgrid(np.linspace(a0+0.15, a1-0.15, 9), np.linspace(s0+0.15, s0+0.75*tief, 7)); gw = dachhoehe(fl, *S.xz(ga.ravel(), gs.ravel()))[1]
            innen = gw >= 0; auf = float(np.isin(gw[innen], G).mean()) if innen.mean() > 0.5 else 0.0
            if auf < 0.75: return weg('daneben %.2f' % auf)
            def rand(aa, ab): mm = (qa > aa)&(qa < ab)&(qs > s0+0.1)&(qs < s0+0.6*tief); return None if mm.sum() < 3 else float((np.abs(qr[mm]) < 0.35).mean())
            # Schließt davor ein anderes Dach in Gaubenhöhe an, ist es ein Anbau und keine Gaube
            la = np.linspace(a0+0.2, a1-0.2, 7); vor = sorted(float(np.mean(dach_ringsum(*S.xz(la, np.full(7, s0-v))) > yB+0.45*hf)) for v in (1.0, 1.5, 2.0))[1]
            if vor >= 0.4 and so.get('anbau', True): return weg('anschluss')
            M.pop('e'); M.update(a0=a0, a1=a1, s0=s0, w=w, t=t, yB=yB, anteil=float(anteil), li=rand(a0-0.75, a0-0.15), re=rand(a1+0.15, a1+0.75), S=S); return M, None
        neu = []; nein = []; lab, k = ndi.label(voll)
        for L in range(1, k+1):
            if (lab == L).sum() < 9: continue
            pm = (lab[is_, ia] == L)&(r > HOCH*0.8)
            if pm.sum() < 8: continue
            g, w = pruefe(pm); grund = w[2].split(' ')[0] if w else ''
            if grund in ('unruhig', 'kasten', 'tiefe', 'schraeg', 'parallel', 'hoch', 'daneben', 'anschluss') or g and g['w'] > 2.6:
                ts = trennen(a[pm], s[pm], r[pm])                                       # nebeneinander stehende Gauben trennen
                if ts:
                    gr = [-1e9]+ts+[1e9]; st = [pruefe(pm&(a > u)&(a <= o)) for u, o in zip(gr, gr[1:]) if (pm&(a > u)&(a <= o)).sum() >= 8]; gu = [x for x, _ in st if x]
                    if not g and gu or g and len(gu) >= 2 and np.mean([x['rms'] for x in gu]) < 0.7*g['rms']: neu += gu; nein += [x for _, x in st if x]; continue
            if grund in ('unruhig', 'kasten', 'tiefe', 'schraeg', 'parallel'):          # dünne Anhängsel (Kamin, Blech, Baum) abschneiden
                l2, k2 = ndi.label(ndi.binary_opening(lab == L, np.ones((3, 3)))); gu = []
                for M_ in range(1, k2+1):
                    p2 = (l2[is_, ia] == M_)&(r > HOCH*0.8)
                    if (l2 == M_).sum() >= 9 and p2.sum() >= 8:
                        x, _ = pruefe(p2)
                        if x: gu.append(x)
                if gu: neu += gu; continue
            if g: neu.append(g)
            else: nein.append(w)
        for g in neu:       # Seitenprobe: neben der Gaube muss Dachfläche oder die Nachbargaube liegen, sonst ist es ein ganzes Dach
            def frei(v, seite):
                if v is not None and v >= 0.5: return 1
                if any(o is not g and o['s0'] < g['s0']+g['tief'] and g['s0'] < o['s0']+o['tief'] and (abs(o['a1']-g['a0']) if seite < 0 else abs(o['a0']-g['a1'])) < 0.9 for o in neu): return 1
                return 0 if v is None else -1
            f = [frei(g['li'], -1), frei(g['re'], 1)]; grund = None
            if max(f) < 1 and not (max(f) == 0 and g['gi'] and g['w'] < 0.75*(S.eA.max()-S.eA.min())): grund = 'ohne rand'
            elif min(f) < 0 and g['anteil'] < 0.35: grund = 'halb rand'
            if grund: nein.append((*[float(v) for v in S.xz((g['a0']+g['a1'])/2, g['s0']+g['tief']/2)], grund, round(g['w'], 1), round(g['t'], 1)))
            else: out.append(g)
        warum += nein
    return out, warum

def von_hand(b):
    """Gauben aus der Liste HAND: Lage von dort, Höhen aus den Laserpunkten im Rechteck"""
    out = []; fl = flaechen(b); gr = [S for S in (Seite(fl, G) for G in gruppen(fl)) if 8 <= S.F['neig'] <= 74]
    for bid, x, z, w, t, art, *ri in HAND:
        if bid != b['id']: continue
        seiten = [S for S in gr if not ri or S.dx*ri[0]+S.dz*ri[1] > 0.97]                 # zuerst genau über der Frontmitte suchen, dann knapp daneben
        def liegt(S, q, st): a, s = S.as_(x, z); return all(S.drauf([a+q], [s+k*t])[0] for k in st)
        S = next((S for q in (0, 0.3, -0.3, 0.7, -0.7, 1.2, -1.2) for st in ((0.45, 0.2), (0.45,), (0.6,)) for S in seiten if liegt(S, q, st)), None)
        if S is None: print('Handliste: keine Dachfläche', bid, x, z); continue
        ac, s0 = S.as_(x, z); q = punkte(x-9, x+9, z-9, z+9); qa, qs = S.as_(q[:, 0], q[:, 2]); a0, a1 = ac-w/2, ac+w/2
        m = (qa > a0)&(qa < a1)&(qs > s0)&(qs < s0+t); m &= q[:, 1]-S.yE(qs) > 0.3
        if m.sum() < 12: print('Handliste: zu wenige Punkte', bid, x, z, int(m.sum())); continue
        yB = S.yE(s0); M = modell(qa[m], qs[m], q[m, 1], a0, a1, s0, yB, S.tan, art.lower())
        if isinstance(M, str) or not 0.5 < M['hf'] < 9: print('Handliste: passt nicht', bid, x, z, M if isinstance(M, str) else round(M['hf'], 1)); continue
        M.pop('e'); M.update(a0=a0, a1=a1, s0=s0, w=w, t=t, yB=yB, anteil=1.0, li=None, re=None, S=S, frei=art.isupper()); out.append(M)
    return out


# ------------------------------------------------------------------ Aufräumen und schreiben
def angleichen(L):
    """Gleiche Gauben in einer Reihe: Front, Breite und Höhen mitteln (echte Reihen sind gleichmäßig)"""
    rest = list(L)
    while rest:
        g = rest.pop(0); R = [g]
        for o in list(rest):
            if o['S'] is g['S'] or (o['S'].dx*g['S'].dx+o['S'].dz*g['S'].dz > 0.996 and abs(o['S'].tan-g['S'].tan) < 0.03 and abs(o['S'].yE(o['s0'])-g['S'].yE(g['s0'])) < 0.35):
                if o['gi'] == g['gi'] and abs(o['w']-g['w']) < 0.17*g['w'] and abs(o['hf']-g['hf']) < 0.16*g['hf']+0.05 and abs(o['s0']-g['s0']) < 0.4: R.append(o); rest.remove(o)
        if len(R) < 2: continue
        w = float(np.median([x['w'] for x in R])); s0 = float(np.median([x['s0'] for x in R])); d = {k: float(np.median([x[k]-x['yB'] for x in R])) for k in ('yT', 'yR') if k in g}
        for x in R:
            x['a0'], x['a1'] = x['am']-w/2, x['am']+w/2; x['w'] = w
            x['s0'] = s0 if x['S'] is g['S'] else x['s0']; x['yB'] = x['S'].yE(x['s0'])
            for k, v in d.items(): x[k] = x['yB']+v
            if not x['gi']: x['ph'] = float(np.median([y['ph'] for y in R]))

def eintrag(g):
    """Gaube → Zahlenzeile fürs Spiel: x, z (Frontmitte), dx, dz (Richtung bergab), Breite, Dachneigung (tan), Tiefe bis zum First, Art,
    Traufhöhe über dem Dach an der Front, Firsthöhe (Art 1, 2) bzw. Steigung des Gaubendachs (Art 0), bündig mit der Hauswand (0/1)"""
    S = g['S']; a0, a1, s0 = g['a0'], g['a1'], g['s0']
    if g['gi']: hw = max(0.5, ((g['am']-a0)+(a1-g['am']))/2); a0, a1 = g['am']-hw, g['am']+hw        # First in die Mitte
    lo, hi = S.eA.min()+0.05, S.eA.max()-0.05; frei = g.get('frei')      # frei: Giebel über zwei Haushälften, darf über die Dachseite hinaus
    if not frei and (a0 < lo or a1 > hi): a0, a1 = max(a0, lo), min(a1, hi)
    if g['gi'] and abs((a0+a1)/2-g['am']) > 0.02: hw = min(g['am']-a0, a1-g['am']); a0, a1 = g['am']-hw, g['am']+hw
    # Traufkante unter der Front: von knapp hinter der Front bergab, bis die Dachseite endet
    la = np.linspace(max(a0, lo)+0.05, min(a1, hi)-0.05, 15); ss = np.arange(s0+0.7, s0-1.6, -0.05); auf = S.drauf(*[v.ravel() for v in np.meshgrid(la, ss)]).reshape(len(ss), 15)
    kante = np.array([ss[np.flatnonzero(auf[:, i])[-1]] if auf[:, i].any() and not auf[-1, i] else -1e9 if auf[:, i].any() else 1e9 for i in range(15)]); mitte = float(np.median(kante[5:10])); bund = 0
    if abs(s0-mitte) < 0.45:                                          # Front steht auf der Hauswand
        gleich = np.abs(kante-mitte) < 0.35; i0 = i1 = 7
        while i0 > 0 and gleich[i0-1]: i0 -= 1
        while i1 < 14 and gleich[i1+1]: i1 += 1
        if la[i1]-la[i0] >= 0.68*(la[14]-la[0]):
            bund = 1; s0 = mitte
            if not frei and (i0 > 0 or i1 < 14):                                     # Vorsprung schmaler als der Kasten: auf ihn kürzen
                if g['gi']: hw = min(g['am']-la[i0], la[i1]-g['am'])+0.1; a0, a1 = g['am']-hw, g['am']+hw
                else: a0, a1 = la[i0]-0.05, la[i1]+0.05
    if not bund: s0 = max(s0, float(np.max(kante[(kante < 1e8)&(kante > -1e8)], initial=-1e9))+0.05)
    ac = (a0+a1)/2; w = a1-a0; yB = S.yE(s0)
    if frei and min(abs(ac-lo), abs(ac-hi)) < 0.25: ac = min(max(ac, lo+0.2), hi-0.2)          # genau auf der Hausgrenze fände das Spiel die Dachfläche nicht
    # Tiefe bis zum First an dieser Stelle: höher als der First darf die Gaube nicht werden
    ss = np.arange(s0+0.3, S.sF+0.3, 0.1); auf = S.drauf(np.full(len(ss), min(max(ac, lo+0.2), hi-0.2)), ss); L = float(ss[np.flatnonzero(auf)[-1]]-s0) if auf.any() else 0
    if w < 0.8 or L < 0.6: return None
    tan = S.tan
    if g['gi']:
        kn = g['kn']; hR = min(g['yR']-yB, tan*L-0.03); hT = max(0.0, hR-kn*w/2)
        if hR < 0.6 or hR-hT < 0.2: return None
        v = hR
    else:
        ph = g['ph']; hT = min(g['yT']+ph*(s0-g['s0'])-yB, tan*L-0.03)
        if hT < 0.55: return None
        ph = min(ph, tan-hT/L)
        if ph < -0.12: ph = -0.12; hT = min(hT, (tan-ph)*L)
        v = ph
    x, z = S.xz(ac, s0)
    return [round(float(t), 3 if i in (2, 3, 5, 9) else 2) for i, t in enumerate((x, z, S.dx, S.dz, w, tan, L, g['gi'], hT, v, bund))]

def _arbeit(ids):
    aus = {}; warum = []
    for i in ids:
        b = B[i]
        if b['id'] in VON_HAND_GEBAUT or b['id'] in KEINE: continue
        L, nein = ([], []) if b['id'] in NUR_HAND else suche(b)
        warum += [[*x, b['id']] for x in nein]
        def falsch(g): x, z = g['S'].xz((g['a0']+g['a1'])/2, g['s0']); return any(f[0] == b['id'] and math.hypot(x-f[1], z-f[2]) < 1.2 for f in FALSCH)
        L = [g for g in L if not falsch(g)]; H = von_hand(b)
        for h in H:         # die Handliste geht vor
            hx = h['S'].xz((h['a0']+h['a1'])/2, h['s0']+h['t']/2); L = [g for g in L if math.hypot(*(np.array(g['S'].xz((g['a0']+g['a1'])/2, g['s0']+g['tief']/2))-hx)) > 0.45*(g['w']+h['w'])/1.6]
        L += H; angleichen(L)
        L.sort(key=lambda g: (round(g['S'].dx, 1), round(g['S'].dz, 1), g['a0']))
        for g, o in zip(L, L[1:]):                                   # Nachbarn dürfen sich nicht überschneiden
            if g['S'] is o['S'] and o['a0'] < g['a1'] and o['a1'] > g['a0'] and abs(o['s0']-g['s0']) < max(g['tief'], o['tief']):
                m = (g['a1']+o['a0'])/2; k = max(0.0, g['a1']-m); g['a1'] -= k; o['a0'] += k
                if g['gi']: g['a0'] += k
                if o['gi']: o['a1'] -= k
        z = [e for e in (eintrag(g) for g in L) if e]
        if z: aus[b['id']] = z
    return aus, warum

def boegen(G, W, datei):
    """Übersichtsbögen zum Ansehen: je Haus Luftbild | Abweichung Laser gegen Dachmodell (rot = höher, blau = tiefer)"""
    from PIL import Image, ImageDraw
    Image.MAX_IMAGE_PIXELS = None; bild = Image.open(MUCH+'karte.jpg').convert('RGB'); k = bild.size[0]/(GEBIET[2]-GEBIET[0]); T = 200; SP, ZE = 5, 8
    haus = [b for b in B if b['id'] in G]; WG = defaultdict(list)
    for w in W: WG[w[5]].append(w)
    for n0 in range(0, len(haus), SP*ZE):
        Bg = Image.new('RGB', (SP*(2*T+6), ZE*(T+16)), (60, 60, 60))
        for n, b in enumerate(haus[n0:n0+SP*ZE]):
            g = np.array(sum(b['g'], [])).reshape(-1, 2); cx, cz = (g.min(0)+g.max(0))/2; h = max(6.5, float((g.max(0)-g.min(0)).max())/2+1); s = T/(2*h); x0, z0 = cx-h, cz-h
            L = bild.crop((int((x0-GEBIET[0])*k), int((z0-GEBIET[1])*k), int((x0+2*h-GEBIET[0])*k), int((z0+2*h-GEBIET[1])*k))).resize((T, T), Image.BICUBIC); R = Image.new('RGB', (T, T), (18, 22, 28)); d = ImageDraw.Draw(R); dl = ImageDraw.Draw(L)
            fl = flaechen(b); q = punkte(g[:, 0].min(), g[:, 0].max(), g[:, 1].min(), g[:, 1].max()); y, wer = dachhoehe(fl, q[:, 0], q[:, 2]); ok = wer >= 0
            for (x, _, z), e in zip(q[ok], (q[:, 1]-y)[ok]):
                t = max(-1, min(1, e/1.6)); d.rectangle(((x-x0)*s-1, (z-z0)*s-1, (x-x0)*s+1, (z-z0)*s+1), fill=(int(70+185*max(0, t)), int(80+(50 if abs(e) < 0.25 else -30*abs(t))), int(80+175*max(0, -t))))
            for f in fl: d.line([((p-x0)*s, (c-z0)*s) for p, c in list(f['ring'])+[f['ring'][0]]], fill=(200, 200, 90))
            for e in G[b['id']]:
                x, z, dx, dz, w, tan, Lf, art, hT, v, bund = e; tf = min(Lf, v/tan if art else hT/(tan-v)); farbe = [(0, 255, 0), (0, 255, 255), (255, 140, 255)][int(art)]
                p = lambda a, u: ((x-a*dz-u*dx-x0)*s, (z+a*dx-u*dz-z0)*s)
                for dd in (d, dl): dd.line([p(-w/2, 0), p(w/2, 0), p(w/2, tf), p(-w/2, tf), p(-w/2, 0)], fill=farbe); dd.line([p(-w/2, 0), p(w/2, 0)], fill=(255, 0, 255) if bund else (255, 160, 0), width=2)
            for w in WG.get(b['id'], []): d.text(((w[0]-x0)*s-10, (w[1]-z0)*s-4), w[2][:9], fill=(255, 170, 0))
            K = Image.new('RGB', (2*T, T+12)); K.paste(L, (0, 0)); K.paste(R, (T, 0)); ImageDraw.Draw(K).text((2, T), f"{n0+n} {b['id'][-4:]} {(b.get('addr') or '')[:34]}  {2*h:.0f} m", fill=(255, 255, 255)); Bg.paste(K, (n % SP*(2*T+6), n//SP*(T+16)))
        Bg.save(datei.replace('.png', f'_{n0//(SP*ZE)}.png'))


if __name__ == '__main__':
    t0 = time.time(); _laden(); ids = list(range(len(B))); teile = [ids[k::56] for k in range(56)]
    with Pool(max(1, min(7, (os.cpu_count() or 2)-1))) as p: r = p.map(_arbeit, teile, chunksize=1)
    G = {}; W = [w for _, x in r for w in x]
    for a, _ in r: G.update(a)
    for i, z in FERTIG.items(): G[i] = G.get(i, [])+[[float(v) for v in e] for e in z]
    G = {b['id']: G[b['id']] for b in B if b['id'] in G}; assert not VON_HAND_GEBAUT & set(G)
    with open(MUCH+'gauben.json', 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n"info":"Gauben aus Laserdaten (Geobasis NRW, dl-de/zero-2-0), erzeugt von tools/gauben_finden.py. Je Gaube: x, z, dx, dz, Breite, tan, Tiefe, Art, Traufe, First/Steigung, buendig",\n"g":{\n')
        f.write(',\n'.join(f'"{i}":{json.dumps(v, separators=(",", ":"))}' for i, v in G.items())); f.write('\n}}\n')
    alle = [e for v in G.values() for e in v]; art = Counter(int(e[7]) for e in alle)
    print(f'{len(alle)} Gauben an {len(G)} Häusern: {art[0]} Schlepp-/Flachgauben, {art[1]} Giebel, {art[2]} Tonnen; {sum(int(e[10]) for e in alle)} bündig mit der Hauswand  ({time.time()-t0:.0f} s)')
    print('verworfen:', dict(Counter(w[2].split(' ')[0] for w in W).most_common()))
    if '--bild' in sys.argv: boegen(G, W, sys.argv[sys.argv.index('--bild')+1])
