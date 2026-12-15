"""Arm in der Ich-Sicht im Aussehen des Soldaten auf dem Besen (src/arsenal.js, src/weapons/lite.js).

Sven, 14.12.2026: der Arm, mit dem er die Waffe haelt, gefaellt ihm am besten, der Soldat auf dem
Besen sieht aber am coolsten aus - "ich will das optische von soldat auf dem besen". Form, Finger
und Griff des Arms bleiben, er bekommt die Farben des Soldaten: sandfarbene Panzerschiene mit
Kratzern um den ganzen Unterarm, schwarzer Handschuh mit Sandplatten auf Handruecken und Fingern.

Erzeugt aus dem Bild des Soldaten (assets/models/soldier/SoldierBesen.glb, vanguard_diffuse):
  assets/models/weapons/schiene_soldat.jpg    Unterarmschiene. u einmal um den Arm herum wie die
                                              Spalten des Jackenaermels (tools/handschuh_glb.py,
                                              u 0 = erste Spalte), v vom Handgelenk (0) bis
                                              SCHIENE_F_MAX Unterarmlaengen Richtung Ellbogen (1).
  assets/models/weapons/handschuh_soldat.jpg  Handschuh in den UV des Materials Glove der
                                              Handschuh-Hand (handschuh.glb; hand_pistole.glb hat
                                              dieselben UV).

Verfahren: jedes Stueck Arm wird um seinen Knochen herum abgewickelt - Laenge f entlang des
Knochens (0 am Gelenk, 1 am naechsten), Winkel phi um ihn herum (0 = Handruecken). Beim Soldaten
wird so jede Stelle von Unterarm, Hand und Fingern gesucht und ihre Farbe aus seinem Bild genommen;
die Stelle mit derselben Laenge und demselben Winkel am Arm der Ich-Sicht bekommt diese Farbe.
Damit liegen die Platten dort, wo sie beim Soldaten liegen, auch wenn die Hand anders gebogen ist.

Aufruf: python tools/arm_soldat.py [ausgabeordner]
Geschrieben wird erst in eine temporaere Datei, dann os.replace (CLAUDE.md, Regel 2).
"""
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
SOLDAT = os.path.join(WURZEL, 'assets', 'models', 'soldier', 'SoldierBesen.glb')
HAND = os.path.join(WURZEL, 'assets', 'models', 'weapons', 'handschuh.glb')
AUS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(WURZEL, 'assets', 'models', 'weapons')
AUS_SCHIENE = os.path.join(AUS, 'schiene_soldat.jpg')
AUS_HANDSCHUH = os.path.join(AUS, 'handschuh_soldat.jpg')

# Muss zu SCHIENE_F_MAX in src/arsenal.js passen: so viele Unterarmlaengen (Handgelenk bis
# Ellbogen) deckt v = 0 ... 1 ab. Der Aermel reicht bis 1,17 hinter das Handgelenk.
SCHIENE_F_MAX = 1.25
SCHIENE_GROESSE = 512
HANDSCHUH_GROESSE = 1024
SCHWARZ = np.array([30.0, 30.0, 30.0])     # Handschuhschwarz des Soldaten (sRGB), wo nichts gefunden wird

# Knochen der Handschuh-Hand -> Knochen des Soldaten. Der Soldat hat am kleinen Finger nur zwei
# Glieder: das Endglied der Handschuh-Hand wird im Rahmen des Mittelglieds gesucht, ebenso die
# Daumenkuppe (h_rahmen).
PAAR = {
    'forearm_R': 'RightForeArm', 'hand_R': 'RightHand',
    'index_01_R': 'RightHandIndex1', 'index_02_R': 'RightHandIndex2', 'index_03_R': 'RightHandIndex3',
    'middle_01_R': 'RightHandMiddle1', 'middle_02_R': 'RightHandMiddle2', 'middle_03_R': 'RightHandMiddle3',
    'ring_01_R': 'RightHandRing1', 'ring_02_R': 'RightHandRing2', 'ring_03_R': 'RightHandRing3',
    'pinky_01_R': 'RightHandPinky1', 'pinky_02_R': 'RightHandPinky2', 'pinky_03_R': 'RightHandPinky2',
    'thumb_01_R': 'RightHandThumb1', 'thumb_02_R': 'RightHandThumb2', 'thumb_03_R': 'RightHandThumb2',
}
# Naechstes Gelenk je Glied (Ende des Abschnitts). Fehlt es, wird verlaengert: Richtung und
# 0,85-fache Laenge des Glieds davor.
KIND_HAND = {
    'forearm_R': 'hand_R', 'hand_R': 'middle_01_R',
    'index_01_R': 'index_02_R', 'index_02_R': 'index_03_R', 'index_03_R': None,
    'middle_01_R': 'middle_02_R', 'middle_02_R': 'middle_03_R', 'middle_03_R': None,
    'ring_01_R': 'ring_02_R', 'ring_02_R': 'ring_03_R', 'ring_03_R': None,
    'pinky_01_R': 'pinky_02_R', 'pinky_02_R': 'pinky_03_R', 'pinky_03_R': None,
    'thumb_01_R': 'thumb_02_R', 'thumb_02_R': 'thumb_03_R', 'thumb_03_R': None,
}
VORHER_HAND = {k: v for v, k in KIND_HAND.items() if k}
KIND_SOLDAT = {
    'RightForeArm': 'RightHand', 'RightHand': 'RightHandMiddle1',
    'RightHandIndex1': 'RightHandIndex2', 'RightHandIndex2': 'RightHandIndex3', 'RightHandIndex3': None,
    'RightHandMiddle1': 'RightHandMiddle2', 'RightHandMiddle2': 'RightHandMiddle3', 'RightHandMiddle3': None,
    'RightHandRing1': 'RightHandRing2', 'RightHandRing2': 'RightHandRing3', 'RightHandRing3': None,
    'RightHandPinky1': 'RightHandPinky2', 'RightHandPinky2': None,
    'RightHandThumb1': 'RightHandThumb2', 'RightHandThumb2': 'RightHandThumb3', 'RightHandThumb3': None,
}
VORHER_SOLDAT = {k: v for v, k in KIND_SOLDAT.items() if k}
DAUMEN_SOLDAT = ('RightHandThumb1', 'RightHandThumb2', 'RightHandThumb3')

TYP = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
ANZ = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(self, pfad):
        daten = open(pfad, 'rb').read()
        magic, _v, laenge = struct.unpack('<4sII', daten[:12])
        assert magic == b'glTF' and laenge == len(daten), pfad + ': keine GLB-Datei'
        teile, off = [], 12
        while off < len(daten):
            cl, _ct = struct.unpack('<I4s', daten[off:off + 8])
            teile.append(daten[off + 8:off + 8 + cl])
            off += 8 + cl
        self.j = json.loads(teile[0])
        self.bin = teile[1]

    def feld(self, i):
        a = self.j['accessors'][i]
        bv = self.j['bufferViews'][a['bufferView']]
        n = ANZ[a['type']]
        dt = np.dtype(TYP[a['componentType']])
        schritt = bv.get('byteStride') or n * dt.itemsize
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        zeilen = [np.frombuffer(self.bin, dtype=dt, count=n, offset=off + k * schritt) for k in range(a['count'])] \
            if schritt != n * dt.itemsize else None
        f = np.vstack(zeilen) if zeilen is not None else \
            np.frombuffer(self.bin, dtype=dt, count=a['count'] * n, offset=off).reshape(a['count'], n)
        f = f.astype(np.float64)
        if a.get('normalized'):
            f = f / {5121: 255.0, 5123: 65535.0}[a['componentType']]
        return f

    def prim(self, mesh_name, material):
        for m in self.j['meshes']:
            if m.get('name') != mesh_name:
                continue
            for p in m['primitives']:
                if self.j['materials'][p['material']]['name'] == material:
                    a = p['attributes']
                    return {
                        'P': self.feld(a['POSITION']), 'UV': self.feld(a['TEXCOORD_0']),
                        'J': self.feld(a['JOINTS_0']).astype(int), 'W': self.feld(a['WEIGHTS_0']),
                        'I': self.feld(p['indices']).astype(int).reshape(-1, 3),
                    }
        raise KeyError(f'{mesh_name}/{material} fehlt')

    def skelett(self):
        """Namen der Gelenke (ohne 'mixamorig:') und ihre Lage im Bindungsraum (4x4)."""
        sk = self.j['skins'][0]
        ibm = self.feld(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
        namen = [self.j['nodes'][k]['name'].replace('mixamorig:', '') for k in sk['joints']]
        return namen, np.linalg.inv(ibm)

    def bild(self, name):
        for im in self.j['images']:
            if im.get('name') == name:
                bv = self.j['bufferViews'][im['bufferView']]
                off = bv.get('byteOffset', 0)
                return Image.open(io.BytesIO(self.bin[off:off + bv['byteLength']])).convert('RGB')
        raise KeyError(name)


def norm(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


class Abschnitt:
    """Ein Stueck Arm: Gelenk, Achse zum naechsten Gelenk, Laenge, Richtung Handruecken."""

    def __init__(self, kopf, ende, ruecken):
        self.kopf = kopf
        achse = ende - kopf
        self.laenge = float(np.linalg.norm(achse))
        self.achse = achse / self.laenge
        r = ruecken - self.achse * np.dot(ruecken, self.achse)
        self.ruecken = r / np.linalg.norm(r)
        self.seite = np.cross(self.achse, self.ruecken)

    def abwickeln(self, p):
        """Punkte (n, 3) -> f (Laengen ab dem Gelenk), phi (0 = Handruecken), Abstand zur Achse."""
        d = p - self.kopf
        t = d @ self.achse
        q = d - t[:, None] * self.achse
        return t / self.laenge, np.arctan2(q @ self.seite, q @ self.ruecken), np.linalg.norm(q, axis=1)


def rastern(xy, werte, hoehe, breite, tiefe=None, ziel=None, zpuffer=None):
    """Dreiecke (T, 3, 2) in Bildpunkten mit Eckwerten (T, 3, K) in ein Bild (H, W, K) malen.
    Mit tiefe (T, 3): gewinnt an jeder Stelle der groesste Wert (die aeussere Haut)."""
    k = werte.shape[2]
    if ziel is None:
        ziel = np.zeros((hoehe, breite, k))
    if zpuffer is None:
        zpuffer = np.full((hoehe, breite), -np.inf)
    for t in range(len(xy)):
        a, b, c = xy[t]
        x0 = max(int(np.floor(min(a[0], b[0], c[0]))), 0)
        x1 = min(int(np.ceil(max(a[0], b[0], c[0]))), breite - 1)
        y0 = max(int(np.floor(min(a[1], b[1], c[1]))), 0)
        y1 = min(int(np.ceil(max(a[1], b[1], c[1]))), hoehe - 1)
        if x1 < x0 or y1 < y0:
            continue
        flaeche = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(flaeche) < 1e-12:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        w1 = ((gx - a[0]) * (c[1] - a[1]) - (gy - a[1]) * (c[0] - a[0])) / flaeche
        w2 = ((b[0] - a[0]) * (gy - a[1]) - (b[1] - a[1]) * (gx - a[0])) / flaeche
        w0 = 1 - w1 - w2
        rand = -1e-4
        drin = (w0 >= rand) & (w1 >= rand) & (w2 >= rand)
        if not drin.any():
            continue
        yy, xx = gy[drin].astype(int), gx[drin].astype(int)
        bw = np.stack([w0[drin], w1[drin], w2[drin]], 1)
        if tiefe is not None:
            z = bw @ tiefe[t]
            besser = z > zpuffer[yy, xx]
            yy, xx, bw, z = yy[besser], xx[besser], bw[besser], z[besser]
            zpuffer[yy, xx] = z
        else:
            zpuffer[yy, xx] = 0
        ziel[yy, xx] = bw @ werte[t]
    return ziel, zpuffer


def auffuellen(bild, gueltig, schritte, rundum=False):
    """Luecken mit dem Mittel der gueltigen Nachbarn fuellen (schrittweise nach aussen)."""
    bild = bild.copy()
    gueltig = gueltig.copy()
    for _ in range(schritte):
        if gueltig.all():
            break
        summe = np.zeros_like(bild)
        anzahl = np.zeros(gueltig.shape)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            g = np.roll(np.roll(gueltig, dy, 0), dx, 1)
            b = np.roll(np.roll(bild, dy, 0), dx, 1)
            if not rundum:
                if dx == 1:
                    g[:, 0] = False
                if dx == -1:
                    g[:, -1] = False
            if dy == 1:
                g[0, :] = False
            if dy == -1:
                g[-1, :] = False
            summe += b * g[..., None]
            anzahl += g
        neu = (~gueltig) & (anzahl > 0)
        bild[neu] = summe[neu] / anzahl[neu][:, None]
        gueltig = gueltig | neu
    return bild, gueltig


def abtasten(bild, uv):
    """Bild (H, W, 3) an UV (n, 2) bilinear abtasten. glTF-UV: v = 0 ist die obere Zeile."""
    h, w = bild.shape[:2]
    x = np.clip(uv[:, 0] * w - 0.5, 0, w - 1.001)
    y = np.clip(uv[:, 1] * h - 0.5, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    return (bild[y0, x0] * (1 - fx) * (1 - fy) + bild[y0, x0 + 1] * fx * (1 - fy)
            + bild[y0 + 1, x0] * (1 - fx) * fy + bild[y0 + 1, x0 + 1] * fx * fy)


def schreibe_jpg(feld, pfad):
    tmp = pfad + '.tmp'
    Image.fromarray(np.clip(np.round(feld), 0, 255).astype(np.uint8)).save(tmp, 'JPEG', quality=90)
    os.replace(tmp, pfad)
    print(f'{os.path.relpath(pfad, WURZEL)}: {os.path.getsize(pfad)} Byte')


# ---------------------------------------------------------------------------------------------
# Der Soldat
# ---------------------------------------------------------------------------------------------
soldat = Glb(SOLDAT)
s_namen, s_bind = soldat.skelett()
s_kopf = {n: s_bind[i][:3, 3] for i, n in enumerate(s_namen)}
koerper = soldat.prim('vanguard_Mesh', 'VanguardBodyMat')
bild = np.asarray(soldat.bild('vanguard_vanguard_diffuse_tga')).astype(np.float64)
S_P, S_UV, S_I = koerper['P'], koerper['UV'], koerper['I']
s_gew = np.zeros((len(S_P), len(s_namen)))
np.add.at(s_gew, (np.repeat(np.arange(len(S_P)), 4), koerper['J'].ravel()), koerper['W'].ravel())
s_haupt = s_gew.argmax(1)


def s_ende(n):
    k = KIND_SOLDAT.get(n)
    if k:
        return s_kopf[k]
    v = VORHER_SOLDAT[n]
    return s_kopf[n] + (s_kopf[n] - s_kopf[v]) * 0.85


def hell(punkte_idx):
    farbe = abtasten(bild, S_UV[punkte_idx])
    return farbe.mean(1)


# Handruecken des Soldaten: er steht in der T-Haltung, die Handflaeche nach unten. Nachgemessen:
# an der Hand ist die Haut mit Normalen nach oben sandfarben (Platte), nach unten schwarz.
S_OBEN = np.array([0.0, 1.0, 0.0])
s_normalen = None
for m in soldat.j['meshes']:
    if m.get('name') == 'vanguard_Mesh':
        s_normalen = norm(soldat.feld(m['primitives'][0]['attributes']['NORMAL']))
hand_i = s_namen.index('RightHand')
oben = (s_haupt == hand_i) & (s_normalen @ S_OBEN > 0.6)
unten = (s_haupt == hand_i) & (s_normalen @ S_OBEN < -0.6)
print(f'Soldat, Hand: oben Helligkeit {hell(np.where(oben)[0]).mean():.0f}, unten {hell(np.where(unten)[0]).mean():.0f}')
assert hell(np.where(oben)[0]).mean() > hell(np.where(unten)[0]).mean() + 40, 'Handruecken des Soldaten nicht oben?'


def s_ruecken(n):
    """Richtung Handruecken je Glied. Finger: oben. Daumen: dorthin, wo seine Platte liegt."""
    if n not in DAUMEN_SOLDAT:
        return S_OBEN
    i = s_namen.index(n)
    ab = Abschnitt(s_kopf[n], s_ende(n), S_OBEN)
    wahl = np.where(s_haupt == i)[0]
    _f, phi, _r = ab.abwickeln(S_P[wahl])
    h = hell(wahl)
    winkel = np.linspace(-np.pi, np.pi, 72, endpoint=False)
    gut = [h[np.cos(phi - w) > 0.7].mean() if (np.cos(phi - w) > 0.7).sum() > 3 else 0 for w in winkel]
    w = winkel[int(np.argmax(gut))]
    print(f'Soldat, {n}: Platte bei {np.degrees(w):.0f} Grad von oben')
    return np.cos(w) * ab.ruecken + np.sin(w) * ab.seite


def s_atlas(n, f_bereich, breite, hoehe, glieder):
    """Abwicklung eines Glieds des Soldaten: Bild (hoehe x breite) mit seiner UV an jeder Stelle.
    Spalten = phi von -pi bis pi, Zeilen = f in f_bereich. glieder: Gelenke, deren Dreiecke dazu
    gehoeren (Hauptgelenk aller drei Ecken)."""
    ab = Abschnitt(s_kopf[n], s_ende(n), s_ruecken(n))
    idx = [s_namen.index(g) for g in glieder]
    tri = S_I[np.isin(s_haupt[S_I], idx).all(1)]
    f, phi, r = ab.abwickeln(S_P)
    return ab, atlas_aus(tri, f, phi, r, f_bereich, breite, hoehe)


def atlas_aus(tri, f, phi, r, f_bereich, breite, hoehe):
    f0, f1 = f_bereich
    tf, tp, tr = f[tri], phi[tri], r[tri]
    # Dreiecke ueber die Naht bei +-pi: auf eine Seite holen, dann dreimal (verschoben) malen
    spring = tp.max(1) - tp.min(1) > np.pi
    tp = np.where(spring[:, None] & (tp < 0), tp + 2 * np.pi, tp)
    uvw = S_UV[tri]
    atlas = np.zeros((hoehe, breite, 2))
    z = np.full((hoehe, breite), -np.inf)
    for schieb in (-2 * np.pi, 0.0, 2 * np.pi):
        xy = np.stack([(tp + schieb + np.pi) / (2 * np.pi) * breite, (tf - f0) / (f1 - f0) * hoehe], 2)
        atlas, z = rastern(xy, uvw, hoehe, breite, tiefe=tr, ziel=atlas, zpuffer=z)
    return atlas, np.isfinite(z)


# ---------------------------------------------------------------------------------------------
# Die Handschuh-Hand
# ---------------------------------------------------------------------------------------------
hand = Glb(HAND)
h_namen, h_bind = hand.skelett()
h_kopf = {n: h_bind[i][:3, 3] for i, n in enumerate(h_namen)}
# Handruecken der Handschuh-Hand: -z jedes Knochens (x ist die Beugeachse, gekruemmt wird um +x
# zur Handflaeche hin, siehe arsenal.js HANDSCHUH_FINGER). An der Hand zeigt -z nach rechts, weg
# vom Griff.
h_ruecken = {n: norm(h_bind[i][:3, :3] @ np.array([0.0, 0.0, -1.0])) for i, n in enumerate(h_namen)}


def h_ende(n):
    k = KIND_HAND.get(n)
    if k:
        return h_kopf[k]
    v = VORHER_HAND[n]
    return h_kopf[n] + (h_kopf[n] - h_kopf[v]) * 0.85


def h_abschnitt(n):
    return Abschnitt(h_kopf[n], h_ende(n), h_ruecken[n])


# Gegenprobe Haendigkeit: der Daumen liegt bei beiden auf derselben Seite des Handrueckens
sa = Abschnitt(s_kopf['RightHand'], s_ende('RightHand'), S_OBEN)
ha = h_abschnitt('hand_R')
s_daumen = np.dot(s_kopf['RightHandThumb2'] - sa.kopf, sa.seite)
h_daumen = np.dot(h_kopf['thumb_02_R'] - ha.kopf, ha.seite)
print(f'Daumen zur Seite: Soldat {s_daumen:+.3f} m, Handschuh-Hand {h_daumen:+.3f} m')
assert s_daumen * h_daumen > 0, 'Haendigkeit passt nicht'

# ---------------------------------------------------------------------------------------------
# 1. Unterarmschiene
# ---------------------------------------------------------------------------------------------
# Abschnitt vom Handgelenk (f 0) zum Ellbogen (f 1), Handruecken wie an der Hand
s_arm = Abschnitt(s_kopf['RightHand'], s_kopf['RightForeArm'], S_OBEN)
h_arm = Abschnitt(h_kopf['hand_R'], h_kopf['forearm_R'], h_ruecken['hand_R'])

# Spalten des Jackenaermels: u_alt waechst je Ring von 0 bis zur Naht (tools/handschuh_glb.py,
# th_uv * Umfang / Kachel). u = u_alt / groesstes u_alt des Rings ist der Winkel/2pi der Spalte.
# So rechnet es auch arsenal.js (schienenUV). Hier: welcher Winkel um den Arm gehoert zu u?
aermel = hand.prim('Hand', 'Jacke')
ringe = {}
for i, v in enumerate(np.round(aermel['UV'][:, 1], 6)):
    ringe.setdefault(v, []).append(i)
u_spalte = np.zeros(len(aermel['P']))
for idx in ringe.values():
    idx = np.array(idx)
    groesst = aermel['UV'][idx, 0].max()
    u_spalte[idx] = aermel['UV'][idx, 0] / groesst if groesst > 0 else 0
af, aphi, _ar = h_arm.abwickeln(aermel['P'])
mittel = (af > 0.2) & (af < 0.9) & (u_spalte > 0.02) & (u_spalte < 0.98)
best = None
for drehsinn in (1, -1):
    w = np.angle(np.exp(1j * (aphi[mittel] - drehsinn * 2 * np.pi * u_spalte[mittel])))
    phi0 = np.angle(np.exp(1j * w).mean())
    fehler = np.degrees(np.abs(np.angle(np.exp(1j * (w - phi0))))).mean()
    if best is None or fehler < best[2]:
        best = (drehsinn, phi0, fehler)
DREHSINN, PHI0, fehler = best
print(f'Aermel: phi = {DREHSINN:+d} * 2pi * u {np.degrees(PHI0):+.1f} Grad, mittlere Abweichung {fehler:.1f} Grad')
print(f'Aermel: f von {af.min():.2f} bis {af.max():.2f} (v bis {af.max() / SCHIENE_F_MAX:.2f})')
assert fehler < 8, 'Spalten des Aermels laufen nicht gleichmaessig um den Arm'

# Unterarm, Hand und Oberarm des Soldaten in (u, v) der Schiene malen
glieder = [s_namen.index(g) for g in ('RightForeArm', 'RightHand', 'RightArm')]
tri = S_I[np.isin(s_haupt[S_I], glieder).all(1)]
sf, sphi, sr = s_arm.abwickeln(S_P)
su = np.mod((sphi - PHI0) * DREHSINN / (2 * np.pi), 1.0)
tu, tv, tr = su[tri], sf[tri] / SCHIENE_F_MAX, sr[tri]
spring = tu.max(1) - tu.min(1) > 0.5
tu = np.where(spring[:, None] & (tu < 0.5), tu + 1, tu)
G = SCHIENE_GROESSE
schiene_uv = np.zeros((G, G, 2))
z = np.full((G, G), -np.inf)
for schieb in (-1.0, 0.0, 1.0):
    xy = np.stack([(tu + schieb) * G, tv * G], 2)
    schiene_uv, z = rastern(xy, S_UV[tri], G, G, tiefe=tr, ziel=schiene_uv, zpuffer=z)
gueltig = np.isfinite(z)
print(f'Schiene: {gueltig.mean() * 100:.1f} % der Flaeche aus dem Bild des Soldaten')
farbe = abtasten(bild, schiene_uv.reshape(-1, 2)).reshape(G, G, 3)
farbe, gueltig2 = auffuellen(farbe, gueltig, 64, rundum=True)
farbe[~gueltig2] = SCHWARZ
schreibe_jpg(farbe, AUS_SCHIENE)

# ---------------------------------------------------------------------------------------------
# 2. Handschuh
# ---------------------------------------------------------------------------------------------
ATLAS_B, ATLAS_H = 256, 256
ATLAS_F = (-0.6, 2.0)
atlanten = {}
for hn, sn in PAAR.items():
    if sn in atlanten:
        continue
    if sn == 'RightForeArm':
        atlanten[sn] = (s_arm, atlas_aus(S_I[np.isin(s_haupt[S_I], glieder).all(1)], sf, sphi, sr,
                                          ATLAS_F, ATLAS_B, ATLAS_H))
        continue
    # Die Hand nur mit ihren eigenen Dreiecken (sonst liegen Daumen und Finger in der Abwicklung
    # ueber dem Handruecken), die Finger mit den Gliedern davor und danach (Gelenke, f < 0, f > 1)
    mit = [sn]
    if sn != 'RightHand':
        if VORHER_SOLDAT.get(sn) and VORHER_SOLDAT[sn] != 'RightHand':
            mit.append(VORHER_SOLDAT[sn])
        if KIND_SOLDAT.get(sn):
            mit.append(KIND_SOLDAT[sn])
    atlanten[sn] = s_atlas(sn, ATLAS_F, ATLAS_B, ATLAS_H, mit)


def h_rahmen(n):
    """Rahmen eines Glieds der Handschuh-Hand. pinky_03_R hat beim Soldaten kein Gegenstueck:
    es wird im Rahmen von pinky_02_R abgewickelt (f > 1)."""
    if n == 'pinky_03_R':
        return h_abschnitt('pinky_02_R')
    if n == 'thumb_03_R':
        # Die Daumenkuppe hat tools/handschuh_glb.py bis an den Ballen zurueckgeschoben: sie liegt
        # hinter ihrem eigenen Gelenk und wird im Rahmen des Glieds davor gesucht.
        return h_abschnitt('thumb_02_R')
    if n == 'forearm_R':
        return h_arm
    return h_abschnitt(n)


handschuh = hand.prim('Hand', 'Glove')
H_P, H_UV, H_I = handschuh['P'], handschuh['UV'], handschuh['I']
h_gew = np.zeros((len(H_P), len(h_namen)))
np.add.at(h_gew, (np.repeat(np.arange(len(H_P)), 4), handschuh['J'].ravel()), handschuh['W'].ravel())
N = HANDSCHUH_GROESSE
werte = np.concatenate([H_P, h_gew], 1)[H_I]                     # (T, 3, 3 + Gelenke)
xy = H_UV[H_I] * N
roh, zp = rastern(xy, werte, N, N)
drin = np.isfinite(zp)
pos = roh[..., :3][drin]
gelenk = roh[..., 3:][drin].argmax(1)
farbe_h = np.tile(SCHWARZ, (pos.shape[0], 1))
gefunden = np.zeros(pos.shape[0], bool)
# Was im eigenen Glied nicht gefunden wird (Daumenballen, Handflaeche am Handgelenk), wird im
# Glied davor gesucht: Daumen- und Fingergrundglied in der Hand, die Hand im Unterarm.
WEITER = {'thumb_01_R': 'hand_R', 'index_01_R': 'hand_R', 'middle_01_R': 'hand_R', 'ring_01_R': 'hand_R',
          'pinky_01_R': 'hand_R', 'hand_R': 'forearm_R'}


def nachschlagen(gname, punkte):
    """Farben fuer Punkte eines Glieds der Handschuh-Hand; None, wo der Soldat dort nichts hat."""
    _s_ab, (atlas, ok) = atlanten[PAAR[gname]]
    f, phi, _r = h_rahmen(gname).abwickeln(punkte)
    ax = np.clip(((phi + np.pi) / (2 * np.pi) * ATLAS_B).astype(int), 0, ATLAS_B - 1)
    ay = np.clip(((f - ATLAS_F[0]) / (ATLAS_F[1] - ATLAS_F[0]) * ATLAS_H).astype(int), 0, ATLAS_H - 1)
    treffer = ok[ay, ax] & (f >= ATLAS_F[0]) & (f <= ATLAS_F[1])
    farbe = np.zeros((len(punkte), 3))
    farbe[treffer] = abtasten(bild, atlas[ay[treffer], ax[treffer]])
    return farbe, treffer


for gi, gname in enumerate(h_namen):
    wahl = np.where(gelenk == gi)[0]
    if not len(wahl):
        continue
    if gname not in PAAR:
        print(f'  {gname}: {len(wahl)} Bildpunkte ohne Gegenstueck, bleiben schwarz')
        continue
    rest = wahl
    weg = gname
    while weg and len(rest):
        farbe, treffer = nachschlagen(weg, pos[rest])
        farbe_h[rest[treffer]] = farbe[treffer]
        gefunden[rest[treffer]] = True
        rest = rest[~treffer]
        weg = WEITER.get(weg)
    print(f'  {gname:12s} -> {PAAR[gname]:17s} {len(wahl):6d} Bildpunkte, {gefunden[wahl].mean() * 100:5.1f} % gefunden, '
          f'hell {farbe_h[wahl].mean():.0f}')
print(f'Handschuh: {gefunden.mean() * 100:.1f} % der Flaeche aus dem Bild des Soldaten')
handschuh_bild = np.zeros((N, N, 3))
handschuh_bild[drin] = farbe_h
handschuh_bild, g2 = auffuellen(handschuh_bild, drin, 12)
handschuh_bild[~g2] = SCHWARZ
schreibe_jpg(handschuh_bild, AUS_HANDSCHUH)
