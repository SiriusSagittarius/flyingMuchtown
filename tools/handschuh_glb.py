"""Handschuh-Hand fuer die Einhandwaffen ausser der H-9 (src/arsenal.js, handschuhVorlage).

Erzeugt assets/models/weapons/handschuh.glb aus assets/models/weapons/hand_pistole.glb
(Blender, Quelle images/Hand_Pistole.blend). Die Hand der H-9 ist um deren Griff herum gebaut.
An den anderen Waffen fiel zweierlei auf (Sven, 09.12.2026, an der Modular Kolt):

1. Zwischen Daumen und Zeigefinger hat die Haut eine eckige Kerbe (rund 3 cm breit, 1 cm tief,
   flacher Boden, senkrechte Waende): dort steckt bei der H-9 der hintere Fortsatz des Griffs.
   An einer anderen Waffe sieht man sie von hinten als eckiges U. Sie wird hier geglaettet
   (Laplace, Rand fest): aus der Kerbe wird eine runde Mulde.
2. Daumen und Zeigefinger wirkten "wie von einem Alien": zu lang und duenn, knubbelige
   Gelenke. Jedes Glied wird quer zu seiner Achse auf einen gleichmaessigen Durchmesser
   gebracht (DICKE). Kuerzer und staerker gekruemmt werden sie in arsenal.js (Knochen).
3. Vorn am Daumen ragten das mittlere Glied und das Endglied ueber den Ballen hinaus ("mach
   das vordere Glied weg", "den weissen Teil entfernen"): sie werden bis auf die runde Kuppe
   zusammengeschoben (DAUMEN_AB, SPITZE_*).
4. Statt des nackten Unterarms ein Jackenaermel ("mach mir den Arm noch realistischer, vielleicht
   ein Kampfanzug oder Jacke"): ein neues, feineres Rohr um den Arm mit Saum und Falten
   (JACKE_*). Den Stoff dazu malt src/arsenal.js (jackenStoff); die H-9 bekommt denselben Aermel.
Sonst bleibt die Datei, wie sie ist: Knochen, Gewichte, die Pistole der H-9 und die Animationen.
arsenal.js misst an der Pistole, wo die Hand hingehoert, und nimmt sie dann heraus. An der Hand
werden nur Lage und Normalen der Eckpunkte geaendert, der Arm wird ersetzt; geschrieben wird erst
in eine temporaere Datei, dann os.replace.

Aufruf: python tools/handschuh_glb.py [eingabe.glb] [ausgabe.glb]
"""
import json
import math
import os
import struct
import sys

import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
EIN = sys.argv[1] if len(sys.argv) > 1 else os.path.join(WURZEL, 'assets', 'models', 'weapons', 'hand_pistole.glb')
AUS = sys.argv[2] if len(sys.argv) > 2 else os.path.join(WURZEL, 'assets', 'models', 'weapons', 'handschuh.glb')

# Kerbe: Bereich im Waffenraum (Meter; x rechts, y oben, z hinten), so wie arsenal.js die Hand
# an die anderen Waffen setzt. Gemessen: Boden bei y 0, Waende bei x -1,5 / +1,5 cm bis y 1 cm,
# laengs von z -1 bis 2 cm. Sie wird aufgefuellt (Svens Vorlage, 09.12.2026: der Daumen ein
# gleichmaessig dicker Strang, zwischen Daumen und Zeigefinger keine Kerbe). Glaetten allein
# zog die Haut dort duenn ("das Glied ist viel zu duenn") oder liess die Kerbe stehen.
KERBE_X = (-0.015, 0.015)     # Waende der Kerbe; dazwischen wird aufgefuellt
KERBE_RAND = 0.006            # so breit wird links/rechts der Waende nach dem Rand gesucht
KERBE_Y0 = -0.004             # Boden der Kerbe bei y 0; darunter liegt die Handflaeche am Griff
KERBE_Z = (-0.015, 0.022)     # voll aufgefuellt
KERBE_AUSLAUF = 0.010         # davor und dahinter laeuft die Fuellung auf dieser Laenge aus
KERBE_SACK = 0.0015           # die Haut haengt zwischen den Raendern so weit durch
GLAETTEN = 10                 # Durchgaenge danach, nur ueber die aufgefuellten Punkte
GLAETTEN_SCHRITT = 0.5        # Anteil des Weges zum Mittel der Nachbarn je Durchgang

# Daumen und Zeigefinger: Ziel-Durchmesser je Glied (Anfang, Ende), Meter. Gemessen in der
# Datei: am Daumengelenk ein Knubbel von 2,9 cm, gleich dahinter 2,0 cm; der Zeigefinger nur
# 1,5-1,7 cm, duenner als die anderen Finger (1,8-2,0). Sven, 09.12.2026: "Daumen und
# Zeigefinger sehen aus wie von einem Alien" - zu lang und duenn, knubbelige Gelenke.
# arsenal.js kuerzt beide ausserdem um 8 % (Knochen, HANDSCHUH_DAUMEN/ZEIGE); das nimmt auch
# 8 % Dicke von oben nach unten, deshalb sind die Ziele hier etwas reichlicher.
DICKE = {
    'thumb': [(0.026, 0.024), (0.024, 0.022), (0.022, 0.020)],
    'index': [(0.021, 0.020), (0.020, 0.019), (0.019, 0.018)],
}
DICKE_GRENZEN = (0.75, 1.4)   # hoechstens so viel duenner/dicker je Stelle

# Daumen vorne: Sven, 09.12.2026, zwei Bilder von hinten. Erst "mach mal das vordere Glied weg,
# dann sieht es eher nach einem Daumen aus", dann zeigte er auf den Rest, der ueber den Ballen
# nach vorn ragte: "wenn du den weissen Teil einfach entfernst, dann ist es doch richtig".
# Gemessen ab dem Gelenk thumb_02_R entlang seiner Achse: bis 0,75 cm reicht der Ballen
# (Gewicht thumb_01_R, 1,4-1,5 cm dick), danach das Rohr der zwei Glieder bis 6,4 cm, die
# letzten 0,8 cm davon werden zur Kuppe hin duenner.
DAUMEN_AB = 0.009             # bis hierher bleibt der Daumen, wie er ist (der Ballen)
SPITZE_KUPPE = 0.008          # so lang ist die runde Kuppe vorn; sie bleibt, wie sie ist
SPITZE_REST = 0.05            # so viel vom geraden Teil dazwischen bleibt stehen
SPITZE_GLAETTEN = 6           # Durchgaenge ueber den zusammengeschobenen Streifen

# Jackenaermel statt nackter Haut am Unterarm (Sven, 09.12.2026: "Kampfanzug oder Jacke").
JACKE_SAUM = 0.090            # z des Saums (Meter, Bindungsraum): Stulpe reicht von 7,8 bis 10,2 cm
JACKE_DICKE = 0.007           # so weit liegt der Stoff ausserhalb der Haut
JACKE_DURCHHANG = 0.003       # unten haengt er so viel mehr durch
JACKE_SAUMWULST = 0.0012      # der umgenaehte Saum steht so weit auf, 1 cm breit
JACKE_STAUCH = [(0.017, 0.0027), (0.032, 0.0023), (0.048, 0.0019), (0.066, 0.0014)]  # hinter dem Saum: (Abstand, Hoehe)
JACKE_SCHRAEG = [(0.165, 1.2, 0.9, 0.5, 0.0018), (0.205, 3.6, 1.0, -0.6, 0.0016),
                 (0.245, 5.3, 0.8, 0.45, 0.0014)]          # (z, Richtung, halbe Breite, Steigung, Hoehe)
JACKE_ZUFALL = 7
JACKE_RUND = 48               # Punkte je Ring
JACKE_GLATT = 0.008           # so weit (Meter) wird die Hautform laengs gemittelt
JACKE_KACHEL = 0.02           # eine Stoffkachel ist 2 cm gross
JACKE_FARBE = [0.0908, 0.0908, 0.0423, 1]   # oliv, sRGB #55553a, linear


# ---------------------------------------------------------------------------- GLB lesen
def lies_glb(pfad):
    daten = open(pfad, 'rb').read()
    magic, _ver, laenge = struct.unpack('<4sII', daten[:12])
    assert magic == b'glTF' and laenge == len(daten), 'keine GLB-Datei'
    teile = []
    off = 12
    while off < len(daten):
        cl, ct = struct.unpack('<I4s', daten[off:off + 8])
        teile.append((ct, daten[off + 8:off + 8 + cl]))
        off += 8 + cl
    assert teile[0][0] == b'JSON' and teile[1][0] == b'BIN\x00'
    return json.loads(teile[0][1]), bytearray(teile[1][1])


GLTF, BIN = lies_glb(EIN)
TYP = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
ANZ = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def zugriff(i):
    a = GLTF['accessors'][i]
    bv = GLTF['bufferViews'][a['bufferView']]
    assert not bv.get('byteStride') or bv['byteStride'] == ANZ[a['type']] * np.dtype(TYP[a['componentType']]).itemsize
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    n = ANZ[a['type']]
    feld = np.frombuffer(BIN, dtype=TYP[a['componentType']], count=a['count'] * n, offset=off)
    feld = feld.astype(np.float64)
    if a.get('normalized'):
        feld = feld / {5121: 255.0, 5123: 65535.0}[a['componentType']]
    return feld.reshape(a['count'], n), off


def schreibe(i, werte):
    a = GLTF['accessors'][i]
    assert a['componentType'] == 5126
    _, off = zugriff(i)
    roh = np.ascontiguousarray(werte, dtype=np.float32).tobytes()
    BIN[off:off + len(roh)] = roh


KNOTEN = GLTF['nodes']
ELTERN = {}
for i, k in enumerate(KNOTEN):
    for c in k.get('children', []):
        ELTERN[c] = i
NAME = {k.get('name'): i for i, k in enumerate(KNOTEN)}


def quat_matrix(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def lokal(i):
    k = KNOTEN[i]
    m = np.eye(4)
    m[:3, :3] = quat_matrix(k.get('rotation', [0, 0, 0, 1])) @ np.diag(k.get('scale', [1, 1, 1]))
    m[:3, 3] = k.get('translation', [0, 0, 0])
    return m


def welt(i):
    m = lokal(i)
    while i in ELTERN:
        i = ELTERN[i]
        m = lokal(i) @ m
    return m


def punkte(name):
    """Eckpunkte eines Waffenteils im Szenenraum."""
    i = NAME[name]
    w = welt(i)
    out = []
    for pr in GLTF['meshes'][KNOTEN[i]['mesh']]['primitives']:
        p, _ = zugriff(pr['attributes']['POSITION'])
        out.append((w[:3, :3] @ p.T).T + w[:3, 3])
    return np.vstack(out)


# ------------------------------------------------- Lage im Waffenraum wie in arsenal.js
REF_BOHRUNG, REF_KIMME_Z, REF_GRIFF_HINTEN = 0.0311, 0.0, 0.0261   # REFERENZ.pistole
muendung = welt(NAME['weapon_muzzle'])[:3, 3]
schlitten = punkte('Gun_Slide')
LAGE = np.array([-muendung[0], REF_BOHRUNG - muendung[1], REF_KIMME_Z - schlitten[:, 2].max()])
griff = np.vstack([punkte('Gun_Frame'), punkte('Gun_Magazine')]) + LAGE
tief = (griff[:, 1] < REF_BOHRUNG - 0.06) & (np.abs(griff[:, 0]) < 0.03)
LAGE[2] += REF_GRIFF_HINTEN - griff[tief, 2].max()

# ------------------------------------------------------------------- Haut berechnen
haut_knoten = NAME['Hand']
haut = GLTF['meshes'][KNOTEN[haut_knoten]['mesh']]
skin = GLTF['skins'][KNOTEN[haut_knoten]['skin']]
gelenke = skin['joints']
ibm, _ = zugriff(skin['inverseBindMatrices'])
ibm = ibm.reshape(-1, 4, 4).transpose(0, 2, 1)
GM = np.array([welt(g) @ ibm[k] for k, g in enumerate(gelenke)])
GNAME = [KNOTEN[g]['name'] for g in gelenke]

# Nur die Hand selbst (erstes Teil, Handschuh-Material); Manschette und Arm bleiben.
pr = haut['primitives'][0]
P, _ = zugriff(pr['attributes']['POSITION'])
N, _ = zugriff(pr['attributes']['NORMAL'])
J, _ = zugriff(pr['attributes']['JOINTS_0'])
J = J.astype(int)
W, _ = zugriff(pr['attributes']['WEIGHTS_0'])
I, _ = zugriff(pr['indices'])
I = I.astype(int).reshape(-1, 3)
n = len(P)

B = np.einsum('nc,ncij->nij', W, GM[J])          # Mischmatrix je Eckpunkt
Ph = np.c_[P, np.ones(n)]
Q = np.einsum('nij,nj->ni', B, Ph)[:, :3] + LAGE  # Lage im Waffenraum

# Gleiche Lage = ein Punkt (Naehte der Texturkoordinaten)
schluessel = np.round(P * 1e5).astype(np.int64)
_, gruppe = np.unique(schluessel, axis=0, return_inverse=True)
gruppe = gruppe.reshape(-1)
ng = gruppe.max() + 1
nachbarn = [set() for _ in range(ng)]
for a, b, c in gruppe[I]:
    nachbarn[a].update((b, c))
    nachbarn[b].update((a, c))
    nachbarn[c].update((a, b))
for k in range(ng):
    nachbarn[k].discard(k)
G = np.zeros((ng, 3))
np.add.at(G, gruppe, Q)
G /= np.bincount(gruppe, minlength=ng)[:, None]
G0 = G.copy()


def gewicht(name):
    k = GNAME.index(name)
    w = np.where(J == k, W, 0).sum(1)
    out = np.zeros(ng)
    np.maximum.at(out, gruppe, w)
    return out


def glatt(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------- 2. Daumen und Zeigefinger: gleichmaessig dick
# Je Glied wird gemessen, wie dick die Haut entlang der Achse ist (Median des Abstands zur
# Achse in Zehnteln der Gliedlaenge), und jeder Punkt quer zur Achse so verschoben, dass dort
# der Ziel-Durchmesser herauskommt: Knubbel werden flacher, duenne Stellen voller. Am Endglied
# wird die Kuppe gleichmaessig mitgenommen (sonst bliese das Verhaeltnis sie auf), am
# Daumen-Grundglied laeuft es zum Handballen hin aus.
verschub = np.zeros((ng, 3))
for finger, ziele in DICKE.items():
    # Am Gelenk haengen die Punkte halb am einen, halb am anderen Glied: ihre Verschiebung ist
    # das nach Gewicht gemittelte, damit der Knubbel am Daumengelenk voll mitgenommen wird.
    summe = np.zeros((ng, 3))
    gew = np.zeros(ng)
    kn = [welt(NAME[f'{finger}_0{i}_R'])[:3, 3] + LAGE for i in (1, 2, 3)]
    kn.append(kn[2] + 0.8 * (kn[2] - kn[1]))
    for i in range(3):
        name = f'{finger}_0{i + 1}_R'
        w = gewicht(name)
        a, b = kn[i], kn[i + 1]
        u = b - a
        lang = np.linalg.norm(u)
        u /= lang
        t = np.clip(((G0 - a) @ u) / lang, 0, 1)
        quer = G0 - (a + np.outer(t * lang, u))
        r = np.linalg.norm(quer, axis=1)
        if i == 2:
            t = np.minimum(t, 0.7)
        stellen = np.linspace(0.05, 0.95, 10)
        eigen = w > 0.3
        profil = np.array([np.median(r[eigen & (np.abs(t - s) < 0.06)]) if (eigen & (np.abs(t - s) < 0.06)).sum() > 4
                           else np.nan for s in stellen])
        ok = ~np.isnan(profil)
        profil = np.interp(stellen, stellen[ok], profil[ok])
        profil = np.convolve(np.r_[profil[0], profil, profil[-1]], [0.25, 0.5, 0.25], 'valid')
        jetzt = np.interp(t, stellen, profil)
        ziel = (ziele[i][0] + (ziele[i][1] - ziele[i][0]) * t) / 2
        f = np.clip(ziel / jetzt, *DICKE_GRENZEN)
        if name == 'thumb_01_R':
            f = 1 + (f - 1) * glatt(0.1, 0.4, t)
        summe += (w * (f - 1))[:, None] * quer
        gew += w
        print(f'{name}: Durchmesser vorher {2 * profil.min() * 100:.1f}..{2 * profil.max() * 100:.1f} cm, '
              f'Ziel {ziele[i][0] * 100:.1f}..{ziele[i][1] * 100:.1f} cm')
    # zur Hand hin (wenig Fingergewicht) laeuft es aus
    verschub += (summe / np.maximum(gew, 1e-9)[:, None]) * np.clip(gew / 0.6, 0, 1)[:, None]
G = G0 + verschub

# ------------------------------------------------- 3. Daumen: vorne alles weg bis auf den Ballen
# Entlang der Achse des mittleren Glieds wird alles ab DAUMEN_AB zusammengeschoben: der gerade
# Teil (mittleres Glied und Endglied) faellt bis auf SPITZE_REST weg, die runde Kuppe rueckt an
# den Ballen heran. Quer bleibt alles, wie es nach 2. ist. Bis DAUMEN_AB bewegt sich nichts,
# also kein Absatz am Ballen. Nur Punkte des Daumens (Gewicht) nahe der Achse (Abstand).
gelenk = welt(NAME['thumb_02_R'])[:3, 3] + LAGE
achse = welt(NAME['thumb_02_R'])[:3, 1]
achse /= np.linalg.norm(achse)
t = (G - gelenk) @ achse
abstand = np.linalg.norm(G - gelenk - np.outer(t, achse), axis=1)
daumen = (glatt(0.3, 0.7, gewicht('thumb_01_R') + gewicht('thumb_02_R') + gewicht('thumb_03_R'))
          * (1 - glatt(0.020, 0.026, abstand)))
spitze = t[daumen > 0.5].max()
gerade = spitze - SPITZE_KUPPE
tneu = np.where(t < gerade, DAUMEN_AB + (t - DAUMEN_AB) * SPITZE_REST,
                DAUMEN_AB + (gerade - DAUMEN_AB) * SPITZE_REST + (t - gerade))
weg = np.where(t > DAUMEN_AB, (tneu - t) * daumen, 0)
G += weg[:, None] * achse
# Der zusammengeschobene Streifen (Gelenkwulst des Endglieds auf 2 mm) gibt sonst eine Rille
# rund um die Kuppe: ein paar Durchgaenge glaetten, nur dort; Ballen und Kuppe bleiben fest.
streifen = np.where((weg < -1e-6) & (t < gerade))[0]
nb_streifen = [np.fromiter(nachbarn[k], dtype=np.int64) for k in streifen]
for _ in range(SPITZE_GLAETTEN):
    G[streifen] += 0.5 * (np.array([G[x].mean(0) for x in nb_streifen]) - G[streifen])
print(f'Daumen: {spitze * 100:.1f} cm ab dem Mittelgelenk, jetzt {(spitze + weg.min()) * 100:.1f} cm '
      f'({int((weg < -1e-6).sum())} Punkte)')

# ------------------------------------------------------------- 1. Kerbe auffuellen
# Rand je Laengsschnitt: hoechster Punkt der Haut links (Daumen) und rechts (Zeigefinger) der Kerbe
zs = np.arange(KERBE_Z[0] - KERBE_AUSLAUF, KERBE_Z[1] + KERBE_AUSLAUF + 1e-9, 0.0025)


def rand(x0, x1):
    out = np.full(len(zs), np.nan)
    for k, z in enumerate(zs):
        m = (G0[:, 0] > x0) & (G0[:, 0] < x1) & (np.abs(G0[:, 2] - z) < 0.00125) & (G0[:, 1] > KERBE_Y0)
        if m.any():
            out[k] = G0[m, 1].max()
    ok = ~np.isnan(out)
    return np.interp(zs, zs[ok], out[ok])


# Rechts aussen neben der Wand gemessen, nicht auf ihr: die Wand selbst ist die Spitze, die weg soll.
links = rand(KERBE_X[0] - KERBE_RAND, KERBE_X[0] + 0.002)
rechts = rand(KERBE_X[1] + 0.002, KERBE_X[1] + 0.002 + KERBE_RAND)

# Alles zwischen den Waenden ueber KERBE_Y0 (Boden und Waende der Kerbe) kommt auf die Linie
# zwischen den beiden Raendern: was tiefer liegt, wird angehoben, was hoeher steht, abgesenkt.
# Nur Anheben liess die rechte Wand stehen, wo die Haut an der Ecke des H-9-Griffs anlag; von
# hinten war das mit dem Daumen zusammen wieder ein U (Sven, 09.12.2026: "mach das weg").
# Ausgewaehlt nach der Lage, nicht nach der Normale: am Boden der Kerbe zeigen die Flaechen in
# der Datei nach innen.
drin = ((G0[:, 0] > KERBE_X[0] - 0.002) & (G0[:, 0] < KERBE_X[1] + 0.002) & (G0[:, 1] > KERBE_Y0)
        & (G0[:, 2] > zs[0]) & (G0[:, 2] < zs[-1]))
s = np.clip((G0[:, 0] - KERBE_X[0]) / (KERBE_X[1] - KERBE_X[0]), 0, 1)
hl = np.interp(G0[:, 2], zs, links)
hr = np.interp(G0[:, 2], zs, rechts)
ziel = (1 - s) * hl + s * hr - KERBE_SACK * 4 * s * (1 - s)
auslauf = np.minimum(glatt(KERBE_Z[0] - KERBE_AUSLAUF, KERBE_Z[0], G0[:, 2]),
                     1 - glatt(KERBE_Z[1], KERBE_Z[1] + KERBE_AUSLAUF, G0[:, 2]))
hoch = np.where(drin, (ziel - G0[:, 1]) * auslauf, 0)
G[:, 1] += hoch
print(f'Kerbe: Rand links {links.min() * 100:.1f}..{links.max() * 100:.1f} cm, rechts '
      f'{rechts.min() * 100:.1f}..{rechts.max() * 100:.1f} cm, {int((hoch > 1e-6).sum())} Punkte '
      f'angehoben (hoechstens {hoch.max() * 100:.2f} cm), {int((hoch < -1e-6).sum())} abgesenkt '
      f'(hoechstens {-hoch.min() * 100:.2f} cm)')

# Danach leicht glaetten, nur die bewegten Punkte (die Waende liegen jetzt zusammengeschoben
# in der neuen Oberflaeche); der Rest bleibt fest.
liste = np.where(np.abs(hoch) > 1e-6)[0]
nb = [np.fromiter(nachbarn[k], dtype=np.int64) for k in liste]
for _ in range(GLAETTEN):
    mittel = np.array([G[x].mean(0) for x in nb])
    G[liste] += GLAETTEN_SCHRITT * (mittel - G[liste])

bewegt = np.linalg.norm(G - G0, axis=1) > 1e-6
print(f'Lage im Waffenraum {np.round(LAGE * 100, 2)} cm')
print(f'Kerbe: {drin.sum()} Punkte, Daumen und Kerbe zusammen {bewegt.sum()} von {ng} Punkten bewegt, '
      f'hoechstens {np.linalg.norm(G - G0, axis=1).max() * 100:.2f} cm')

# ------------------------------------------- zurueck in den Bindungsraum, Normalen
Qneu = G[gruppe] - LAGE
Pneu = P.copy()
ecken = np.where(bewegt[gruppe])[0]
for e in ecken:
    Pneu[e] = (np.linalg.inv(B[e]) @ np.r_[Qneu[e], 1.0])[:3]

# Normalen neu, wo sich etwas bewegt hat (und ein Ring darum), sonst wie in Blender
fl = np.cross(Pneu[I[:, 1]] - Pneu[I[:, 0]], Pneu[I[:, 2]] - Pneu[I[:, 0]])
gn = np.zeros((ng, 3))
for s in range(3):
    np.add.at(gn, gruppe[I[:, s]], fl)
ring = bewegt.copy()
for k in np.where(bewegt)[0]:
    for x in nachbarn[k]:
        ring[x] = True
Nneu = N.copy()
for e in np.where(ring[gruppe])[0]:
    v = gn[gruppe[e]]
    lang = np.linalg.norm(v)
    if lang > 0:
        # Nur die Richtung tauschen, die Seite (aussen) behaelt die alte Normale
        v = v / lang
        Nneu[e] = v if v @ N[e] >= 0 else -v

schreibe(pr['attributes']['POSITION'], Pneu)
schreibe(pr['attributes']['NORMAL'], Nneu)
acc = GLTF['accessors'][pr['attributes']['POSITION']]
acc['min'] = [float(v) for v in Pneu.min(0).astype(np.float32)]
acc['max'] = [float(v) for v in Pneu.max(0).astype(np.float32)]
GLTF.setdefault('asset', {})['extras'] = {
    'flyingmuch': 'Handschuh-Hand fuer die Einhandwaffen, aus hand_pistole.glb von tools/handschuh_glb.py'}

# ------------------------------------------------------------------ 4. Jackenaermel
# Sven, 09.12.2026: "mach mir den Arm noch realistischer, vielleicht ein Kampfanzug oder Jacke".
# Der Unterarm der Datei ist nackte Haut, ein grobes Rohr (Ringe alle 2 cm) - zu grob fuer Falten.
# Statt seiner kommt ein neues, feineres Rohr: um den Unterarm herum gemessen (Strahlen von der
# Armachse aus gegen Arm und Stulpe), JACKE_DICKE weiter aussen, unten etwas durchhaengend, am
# Handgelenk ein Saum ueber dem hinteren Teil der Stulpe, dahinter Stauchfalten, am Unterarm ein
# paar schraege Falten. Gewichte wie beim Arm (Hand/Unterarm nach der Laenge). UV in Metern
# durch JACKE_KACHEL: der Stoff (Rip-Stop, src/arsenal.js jackenStoff) liegt ueberall gleich gross.
arm_pr = haut['primitives'][2]
stulpe_pr = haut['primitives'][1]
assert GLTF['materials'][arm_pr['material']]['name'] in ('Skin', 'Jacke'), 'Teil 3 der Hand ist nicht der Arm'


def prim_daten(p):
    pos, _ = zugriff(p['attributes']['POSITION'])
    idx, _ = zugriff(p['indices'])
    jj, _ = zugriff(p['attributes']['JOINTS_0'])
    ww, _ = zugriff(p['attributes']['WEIGHTS_0'])
    return pos, idx.astype(int).reshape(-1, 3), jj.astype(int), ww


AP, AI, AJ, AW = prim_daten(arm_pr)
SP, SI, SJ, SW = prim_daten(stulpe_pr)
TRI = np.concatenate([AP[AI], SP[SI]])

# Armachse: Mitte der Umrisse je Schnitt, Gerade durch z
zz, mx, my = [], [], []
for z in np.arange(0.11, 0.311, 0.01):
    s = np.abs(AP[:, 2] - z) < 0.004
    if s.sum() > 8:
        zz.append(z)
        mx.append((AP[s, 0].min() + AP[s, 0].max()) / 2)
        my.append((AP[s, 1].min() + AP[s, 1].max()) / 2)
ACHSE_X = np.polyfit(zz, mx, 1)
ACHSE_Y = np.polyfit(zz, my, 1)


def mitte(z):
    return np.array([np.polyval(ACHSE_X, z), np.polyval(ACHSE_Y, z)])


NT = JACKE_RUND
TH = np.linspace(0, 2 * np.pi, NT, endpoint=False)
RICHT = np.c_[np.sin(TH), -np.cos(TH)]     # th = 0 zeigt nach unten (-y); dort liegt die UV-Naht


def kreuz(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def umriss(z):
    """Abstand der Haut (Arm oder Stulpe) von der Achse je Richtung im Schnitt z; nan = nichts."""
    d = TRI[:, :, 2] - z
    xs, ps = [], []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        da, db = d[:, a], d[:, b]
        x = da * db < 0
        t = np.where(x, da / np.where(x, da - db, 1), 0)
        ps.append(TRI[:, a, :2] + t[:, None] * (TRI[:, b, :2] - TRI[:, a, :2]))
        xs.append(x)
    X = np.stack(xs, 1)
    Pp = np.stack(ps, 1)
    m = X.sum(1) == 2
    if not m.any():
        return np.full(NT, np.nan)
    o = np.argsort(~X[m], axis=1, kind='stable')[:, :2]
    seg = np.take_along_axis(Pp[m], o[:, :, None], axis=1)
    p, e = seg[:, 0] - mitte(z), seg[:, 1] - seg[:, 0]
    nenner = kreuz(RICHT[:, None, :], e[None])
    ok = np.abs(nenner) > 1e-12
    nenner = np.where(ok, nenner, 1)
    t = kreuz(p[None], e[None]) / nenner
    s = kreuz(p[None], RICHT[:, None, :]) / nenner
    gut = ok & (t > 0) & (s >= 0) & (s <= 1)
    r = np.where(gut, t, -1).max(1)
    return np.where(r > 0, r, np.nan)


def rund_glaetten(r, n=2):
    for _ in range(n):
        r = 0.25 * np.roll(r, 1) + 0.5 * r + 0.25 * np.roll(r, -1)
    return r


# Ringe: dicht am Saum und in den Stauchfalten, danach weiter
z_ende = AP[:, 2].max()
z_kappe = z_ende - 0.026                  # dort beginnt die runde Kappe am Ellbogen-Ende
ringe_z = np.r_[np.arange(JACKE_SAUM, JACKE_SAUM + 0.085, 0.002),
                np.arange(JACKE_SAUM + 0.085, z_kappe, 0.003)]
R = []
for z in ringe_z:
    r = umriss(z)
    if np.isnan(r).all():
        r = R[-1].copy()
    elif np.isnan(r).any():
        ok = ~np.isnan(r)
        r = np.interp(TH, TH[ok], r[ok], period=2 * np.pi)
    R.append(rund_glaetten(r))
R = np.array(R)
# laengs glaetten, nach Abstand (Gauss, JACKE_GLATT): die Haut hat Ecken an ihren groben Ringen
# (alle 2 cm), sonst sieht man jede ihrer Kanten durch den Stoff
gw = np.exp(-((ringe_z[:, None] - ringe_z[None, :]) / JACKE_GLATT) ** 2)
R = (gw @ R) / gw.sum(1)[:, None]
R = np.array([rund_glaetten(r, 3) for r in R])

# Falten (Meter, nach aussen), fest gewuerfelt
zufall = np.random.default_rng(JACKE_ZUFALL)
TT, ZZ = np.meshgrid(TH, ringe_z)
dazu = JACKE_DICKE + JACKE_DURCHHANG * np.maximum(np.cos(TT), 0) ** 2
dazu += JACKE_SAUMWULST * glatt(JACKE_SAUM - 0.001, JACKE_SAUM + 0.002, ZZ) * (1 - glatt(JACKE_SAUM + 0.010, JACKE_SAUM + 0.014, ZZ))
for z0, a in JACKE_STAUCH:
    ph = zufall.uniform(0, 2 * np.pi, 3)
    zk = JACKE_SAUM + z0 + 0.005 * np.sin(TT + ph[0]) + 0.0025 * np.sin(2 * TT + ph[1])
    dazu += a * (0.55 + 0.45 * np.cos(TT - ph[2])) * np.exp(-((ZZ - zk) / 0.0042) ** 2)
for z0, th0, breite, steig, a in JACKE_SCHRAEG:
    dth = np.angle(np.exp(1j * (TT - th0)))
    fenster = np.cos(np.clip(dth / breite, -1, 1) * np.pi / 2) ** 2
    zk = z0 + steig * dth * 0.04
    dazu += a * fenster * np.exp(-((ZZ - zk) / 0.008) ** 2)
RJ = R + dazu

# Kappe am Ellbogen-Ende: Viertelkreis bis eine Jackendicke hinter das Armende
kz = np.linspace(0, 1, 12)[1:]
kappe_z = z_kappe + (z_ende + JACKE_DICKE - z_kappe) * kz
kappe_r = RJ[-1][None, :] * np.sqrt(np.clip(1 - kz ** 2, 0, 1))[:, None]
# Saumkante vorn: die Haut schlaegt um und geht ein Stueck nach innen (sichtbare Stoffdicke)
lippe_z = np.array([JACKE_SAUM + 0.0025, JACKE_SAUM - 0.0007])
lippe_r = np.stack([RJ[0] - 0.0032, RJ[0] - 0.0013])
alle_z = np.r_[lippe_z, ringe_z, kappe_z]
alle_r = np.vstack([lippe_r, RJ, kappe_r])
nr = len(alle_z)

# Eckpunkte: NT + 1 je Ring (die letzte Spalte doppelt die erste fuer die UV-Naht)
spalten = np.r_[np.arange(NT), 0]
th_uv = np.r_[TH, 2 * np.pi]
pos = np.zeros((nr, NT + 1, 3))
for k in range(nr):
    c = mitte(alle_z[k])
    pos[k, :, 0] = c[0] + alle_r[k, spalten] * RICHT[spalten, 0]
    pos[k, :, 1] = c[1] + alle_r[k, spalten] * RICHT[spalten, 1]
    pos[k, :, 2] = alle_z[k]
umfang = alle_r.mean(1)
uv = np.zeros((nr, NT + 1, 2))
uv[:, :, 0] = th_uv[None, :] * np.maximum(umfang, 0.02)[:, None] / JACKE_KACHEL
# v nach der Bogenlaenge entlang des Rohrs (an der Lippe laeuft es zurueck)
schritt = np.r_[0, np.linalg.norm(np.diff(np.c_[alle_z, umfang], axis=0), axis=1)]
uv[:, :, 1] = np.cumsum(schritt)[:, None] / JACKE_KACHEL
idx = []
for k in range(nr - 1):
    for i in range(NT):
        a, b = k * (NT + 1) + i, k * (NT + 1) + i + 1
        c, d = a + NT + 1, b + NT + 1
        idx += [(a, c, b), (b, c, d)]
idx = np.array(idx)
pos = pos.reshape(-1, 3)
uv = uv.reshape(-1, 2)
# Normalen aus den Flaechen; nach aussen (weg von der Achse) drehen, Naht mitteln
fl = np.cross(pos[idx[:, 1]] - pos[idx[:, 0]], pos[idx[:, 2]] - pos[idx[:, 0]])
nor = np.zeros_like(pos)
for s_ in range(3):
    np.add.at(nor, idx[:, s_], fl)
nor = nor.reshape(nr, NT + 1, 3)
nor[:, 0] = nor[:, NT] = nor[:, 0] + nor[:, NT]
nor = nor.reshape(-1, 3)
nor /= np.maximum(np.linalg.norm(nor, axis=1), 1e-12)[:, None]
mitte_k = np.array([np.r_[mitte(z), z] for z in alle_z])
mitte_v = np.repeat(mitte_k, NT + 1, axis=0)
mitte_v[:, 2] = pos[:, 2] - 0.01
k_haupt = np.repeat(np.arange(nr), NT + 1)
haupt = (k_haupt >= 2) & (k_haupt < 2 + len(ringe_z))
if (np.einsum('ij,ij->i', nor[haupt], (pos - mitte_v)[haupt]) < 0).mean() > 0.5:
    idx = idx[:, [0, 2, 1]]
    nor = -nor

# Gewichte: Anteil Hand nach der Laenge, gemessen an Arm und Stulpe
ALLE_P = np.vstack([AP, SP])
ALLE_J = np.vstack([AJ, SJ])
ALLE_W = np.vstack([AW, SW])
k_hand = GNAME.index('hand_R')
k_arm = GNAME.index('forearm_R')
w_hand = np.where(ALLE_J == k_hand, ALLE_W, 0).sum(1)
stufen = np.arange(0.07, 0.36, 0.005)
prof = np.array([w_hand[np.abs(ALLE_P[:, 2] - z) < 0.004].mean() if (np.abs(ALLE_P[:, 2] - z) < 0.004).sum() > 3
                 else np.nan for z in stufen])
ok = ~np.isnan(prof)
wh = np.clip(np.interp(pos[:, 2], stufen[ok], prof[ok]), 0, 1)
gelenke_neu = np.zeros((len(pos), 4))
gelenke_neu[:, 0] = k_hand
gelenke_neu[:, 1] = k_arm
gewichte_neu = np.zeros((len(pos), 4))
gewichte_neu[:, 0] = wh
gewichte_neu[:, 1] = 1 - wh


def anhaengen(feld, ctype, typ, ziel=None, grenzen=False):
    global BIN
    roh = np.ascontiguousarray(feld, dtype=TYP[ctype]).tobytes()
    while len(BIN) % 4:
        BIN.append(0)
    bv = {'buffer': 0, 'byteOffset': len(BIN), 'byteLength': len(roh)}
    if ziel:
        bv['target'] = ziel
    BIN += roh
    GLTF['bufferViews'].append(bv)
    a = {'bufferView': len(GLTF['bufferViews']) - 1, 'componentType': ctype, 'count': len(feld), 'type': typ}
    if grenzen:
        a['min'] = [float(v) for v in np.asarray(feld, dtype=np.float32).min(0)]
        a['max'] = [float(v) for v in np.asarray(feld, dtype=np.float32).max(0)]
    GLTF['accessors'].append(a)
    return len(GLTF['accessors']) - 1


jtyp = GLTF['accessors'][arm_pr['attributes']['JOINTS_0']]['componentType']
arm_pr['attributes'] = {
    'POSITION': anhaengen(pos, 5126, 'VEC3', 34962, True),
    'NORMAL': anhaengen(nor, 5126, 'VEC3', 34962),
    'TEXCOORD_0': anhaengen(uv, 5126, 'VEC2', 34962),
    'JOINTS_0': anhaengen(gelenke_neu, jtyp, 'VEC4', 34962),
    'WEIGHTS_0': anhaengen(gewichte_neu, 5126, 'VEC4', 34962),
}
arm_pr['indices'] = anhaengen(idx.reshape(-1), 5125 if len(pos) > 65535 else 5123, 'SCALAR', 34963)
GLTF['buffers'][0]['byteLength'] = len(BIN)
mat = GLTF['materials'][arm_pr['material']]
mat['name'] = 'Jacke'
mat['pbrMetallicRoughness'] = {'baseColorFactor': JACKE_FARBE, 'metallicFactor': 0, 'roughnessFactor': 0.92}
print(f'Jacke: {len(pos)} Punkte, {len(idx)} Dreiecke, Saum bei z {JACKE_SAUM * 100:.1f} cm, '
      f'Aermel {RJ.min() * 100:.1f}..{RJ.max() * 100:.1f} cm um die Achse (Arm {np.nanmin(R) * 100:.1f}..{np.nanmax(R) * 100:.1f})')

# ------------------------------------------- nicht mehr benutzte Daten aus dem Puffer
# Der alte Arm (Teil 3) haengt an nichts mehr: seine Daten fliegen raus, der Rest rueckt auf.
def aufraeumen():
    global BIN
    benutzt = set()
    for m in GLTF['meshes']:
        for p in m['primitives']:
            benutzt.update(p['attributes'].values())
            if 'indices' in p:
                benutzt.add(p['indices'])
            for t in p.get('targets', []):
                benutzt.update(t.values())
    for s in GLTF.get('skins', []):
        if 'inverseBindMatrices' in s:
            benutzt.add(s['inverseBindMatrices'])
    for a in GLTF.get('animations', []):
        for s in a['samplers']:
            benutzt.update((s['input'], s['output']))
    nr_acc = {}
    accs = []
    for i, a in enumerate(GLTF['accessors']):
        if i in benutzt:
            assert 'sparse' not in a
            nr_acc[i] = len(accs)
            accs.append(a)
    bv_benutzt = {a['bufferView'] for a in accs if 'bufferView' in a}
    bv_benutzt |= {b['bufferView'] for b in GLTF.get('images', []) if 'bufferView' in b}
    nr_bv = {}
    bvs = []
    neu = bytearray()
    for i, bv in enumerate(GLTF['bufferViews']):
        if i not in bv_benutzt:
            continue
        while len(neu) % 4:
            neu.append(0)
        o = bv.get('byteOffset', 0)
        roh = BIN[o:o + bv['byteLength']]
        bv = dict(bv)
        bv['byteOffset'] = len(neu)
        neu += roh
        nr_bv[i] = len(bvs)
        bvs.append(bv)
    for a in accs:
        if 'bufferView' in a:
            a['bufferView'] = nr_bv[a['bufferView']]
    for b in GLTF.get('images', []):
        if 'bufferView' in b:
            b['bufferView'] = nr_bv[b['bufferView']]
    for m in GLTF['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: nr_acc[v] for k, v in p['attributes'].items()}
            if 'indices' in p:
                p['indices'] = nr_acc[p['indices']]
            if 'targets' in p:
                p['targets'] = [{k: nr_acc[v] for k, v in t.items()} for t in p['targets']]
    for s in GLTF.get('skins', []):
        if 'inverseBindMatrices' in s:
            s['inverseBindMatrices'] = nr_acc[s['inverseBindMatrices']]
    for a in GLTF.get('animations', []):
        for s in a['samplers']:
            s['input'] = nr_acc[s['input']]
            s['output'] = nr_acc[s['output']]
    vorher = len(BIN)
    GLTF['accessors'] = accs
    GLTF['bufferViews'] = bvs
    BIN = neu
    GLTF['buffers'][0]['byteLength'] = len(BIN)
    print(f'Puffer: {vorher} -> {len(BIN)} Bytes')


aufraeumen()

# ------------------------------------------------------------------------ schreiben
js = json.dumps(GLTF, separators=(',', ':')).encode('utf-8')
js += b' ' * ((4 - len(js) % 4) % 4)
bn = bytes(BIN) + b'\x00' * ((4 - len(BIN) % 4) % 4)
gesamt = 12 + 8 + len(js) + 8 + len(bn)
tmp = AUS + '.tmp'
with open(tmp, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, gesamt))
    f.write(struct.pack('<I4s', len(js), b'JSON'))
    f.write(js)
    f.write(struct.pack('<I4s', len(bn), b'BIN\x00'))
    f.write(bn)
    f.flush()
    os.fsync(f.fileno())
os.replace(tmp, AUS)
print(f'{AUS}: {os.path.getsize(AUS)} Bytes (Eingabe {os.path.getsize(EIN)})')
