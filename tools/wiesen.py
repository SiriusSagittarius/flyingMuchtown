"""Wiesen im Bodenbild der Much-Karte: erkennt, wo in echt Gras wächst, und malt dort frische grüne Wiese.

Sven, 23.12.2026: „wiesen überall wo wiese ist soll wiese hin wie golfplatz hintergarten weide usw“. Im Luftbild ist Gras
verwaschen, dunkel vom Schatten der Häuser oder braun, weil beim Bildflug gerade Heu gemacht wurde.

Woran Gras erkannt wird (25 cm genau):
- Infrarot-Luftbild (much_holen.py infrarot): Pflanzen leuchten im nahen Infrarot. PFLANZE = (nah − rot) / (nah + rot), gemessen:
  Asphalt 0 bis 0,02, Schotter bis 0,03, frisch gemähte Wiese ab 0,04, Rasen im Garten ab 0,12, saftige Weide 0,3 bis 0,4
- Im Schatten der Häuser stimmt das nicht: dort hat auch Pflaster 0,1 bis 0,4, je dunkler, desto mehr. Deshalb gilt im Schatten
  eine eigene Grenze je Helligkeit (SCHATTEN, gemessen an Fahrbahnen und Weiden), und der Blaustich zählt mit: Pflaster im
  Schatten ist bläulich, Gras nicht. (Sven, 23.12.2026: vor den Häusern an der Hauptstraße „ist gepflastert keine wiese“)
- Kataster (alkis_Nutzung.json): Grünland, Golfplatz und Grünanlagen sind überall Wiese, auch wo sie gemäht und braun sind.
  Äcker, Wald und Wasser bleiben, wie sie sind. In Gärten, an Straßen und um öffentliche Gebäude entscheidet das Infrarotbild
- OpenStreetMap: Bahnen, Grüns, Abschläge und Bunker vom Golfplatz Overbach

luftbild_putzen.py ruft wiese() für jede Kachel auf, nach dem Entfernen der Autos und Baumkronen. Heraus kommen das Bild mit der
Wiese, wie stark der Boden dort nach Halmen aussehen soll (kommt in den Alphakanal der Kachel, gelesen von src/much-wiese.js)
und je halben Meter, ob und welches Gras aus Halmen dort wachsen darf (gras.bin).
"""
import gzip
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

from much_holen import E0, GEBIET, MUCH, N0, Q, utm

PPM = 4                              # Bildpunkte je Meter, wie luftbild_putzen.py

# Farben in der Kachel. Im Spiel kommen Bodenfarbe, Sonne und Belichtung dazu: (112, 158, 81) sieht man dort als (98, 142, 60)
RASEN = np.float32([(112, 158, 81), (136, 170, 100)])          # Garten und Grünanlage: saftig, trocken
WEIDE = np.float32([(109, 149, 82), (138, 168, 104)])          # Weide und Böschung: saftig, frisch gemäht
BUSCH = np.float32((86, 114, 62))                              # Hecken und Büsche
WALDBODEN = (92, 95, 66)                                       # Laub und Moos, wie in luftbild_putzen.py
GOLF = {1: (106, 138, 78), 2: (123, 174, 89), 3: (112, 159, 80), 4: (119, 183, 91), 5: (118, 170, 88), 6: (238, 224, 178), 8: (112, 152, 84)}
ROUGH, BAHN_HELL, BAHN_DUNKEL, GRUEN, ABSCHLAG, BUNKER, TEICH, SAUM = range(1, 9)      # Werte im Golfbild
STREIFEN = 2.8                       # m Breite der Mähstreifen auf den Bahnen
HALM = {ROUGH: 1.0, BAHN_HELL: 0.5, BAHN_DUNKEL: 0.5, GRUEN: 0.25, ABSCHLAG: 0.4, BUNKER: 0.0, SAUM: 0.75}      # wie rau der Boden dort aussieht

# gras.bin: welches Gras je halben Meter wächst (0 = keins)
W_RASEN, W_WEIDE, W_ROUGH, W_KURZ = 1, 2, 3, 4                  # kurz = Bahnen, Grüns, Abschläge: keine einzelnen Halme

# Im Schatten: (Helligkeit im Foto, ab so viel PFLANZE − Blaustich ist es Gras). Gemessen je Helligkeit, Asphalt gegen Gras:
# 47: 0,27 gegen 0,53; 62: 0,19 gegen 0,49; 77: 0,12 gegen 0,48; 92: 0,09 gegen 0,50; 110: 0,06 gegen 0,44; 135: 0,03 gegen 0,29
SCHATTEN = np.float32([(20, 0.50), (47, 0.41), (62, 0.34), (77, 0.29), (92, 0.25), (110, 0.21), (135, 0.13), (160, 0.07), (255, 0.05)])
STRASSENLUECKE = 1.5                 # m: schmalere Reste zwischen Fahrbahn, Bürgersteig und gepflasterten Vorplätzen sind keine Wiese

IMMER = {'Grünland', 'Golf', 'Grünanlage', 'Siedlungsgrünfläche'}      # überall Wiese, auch wenn sie gerade gemäht ist
A_IMMER, A_MESSEN, A_ACKER, A_WALD, A_WASSER, A_VERKEHR, A_BECKEN = 1, 2, 3, 4, 5, 6, 7      # Becken: für Regenwasser, meist trocken
WALD_GROSS = 900                     # m²: so groß muss ein Kronendach sein, damit darunter ohne Wald im Kataster Waldboden liegt

# Rasen, den src/much-schulstrasse.js hinter Schulstraße 16–20 selbst zeichnet (Spielkoordinaten): Halme und Bodenbild in seinem Grün
EIGENER_RASEN = [
    [(-188.5, 131.1), (-192.7, 148.8), (-162.8, 155.4), (-160.1, 143.5), (-167.4, 141.8), (-166.0, 135.4), (-170.4, 134.5), (-172.6, 144.4), (-178.0, 143.2),
     (-177.2, 139.8), (-186.8, 137.7), (-185.5, 131.7)],
    [(-161.6, 115.7), (-163.4, 123.7), (-154.5, 125.7), (-152.7, 117.8)],
]
EIGENES_GRUEN = (115, 180, 78)
SCHULSTRASSE = [(-194.0, 111.0), (-184.5, 113.2), (-150.0, 117.5), (-135.0, 121.5), (-139.5, 138.3), (-143.0, 153.0), (-145.0, 159.7), (-193.2, 149.2)]      # sonst dort keine Halme
# Was das Spiel alles auf den Boden baut (Straßen, Bürgersteige, Häuser, Höfe, Spielplätze …), je halben Meter ein Byte, > 1 = bebaut.
# Kommt aus dem Kartenbau ohne Browser (flying_aussortiert/pruef/trockenbau, maske.mjs); nach neuen Bauteilen dort neu machen
BODEN_MASKE = Q + 'boden_maske.bin.gz'


def glatt(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def weich(a, r):
    """dreimal Kastenfilter ≈ Gauß, r in Bildpunkten"""
    a = a.astype(np.float32)
    k = 2 * max(1, int(round(r / math.sqrt(3)))) + 1
    for _ in range(3):
        a = ndi.uniform_filter(a, k, mode='nearest')
    return a


def mittel(img, w, r):
    """Mittel von img über Bildpunkte mit Gewicht w → (Bild, Dichte)"""
    d = weich(w, r)
    return np.stack([weich(img[..., c] * w, r) for c in range(img.shape[2])], -1) / np.maximum(d, 1e-5)[..., None], d


# ---------- Daten ----------

def hoehe_ueber_boden():
    """Oberfläche minus Gelände (m), ein Wert je Quadratmeter des Gebiets"""
    f = Q + 'ndom.npy'
    if os.path.exists(f):
        return np.load(f)
    x0, z0, x1, z1 = GEBIET
    ost, nord = E0 + x0 + np.arange(x1 - x0) + 0.5, N0 - (z0 + np.arange(z1 - z0) + 0.5)

    def raster(art):
        out = np.zeros((len(nord), len(ost)), np.float32)
        for n in os.listdir(Q + art):
            if not n.endswith('.tif'):
                continue
            t = n.split('_')
            k, r = np.floor(ost - int(t[2]) * 1000).astype(int), np.floor(int(t[3]) * 1000 + 1000 - nord).astype(int)
            kk, rr = (k >= 0) & (k < 1000), (r >= 0) & (r < 1000)
            if kk.any() and rr.any():
                a = np.asarray(Image.open(Q + art + '/' + n)).astype(np.float32)
                out[np.ix_(rr, kk)] = a[np.ix_(r[rr], k[kk])]
        return out
    h = (raster('dom1') - raster('dgm1')).astype(np.float16)
    np.save(f, h)
    return h


def rauschen(meter):
    """Nahtloses Rauschen, 256 × 256 m groß (wiederholt sich mit den Kacheln), Flecken von rund meter Größe, Streuung 1"""
    n = 256 * PPM
    f = np.fft.rfft2(np.random.default_rng(int(meter * 100)).normal(0, 1, (n, n)))
    k = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]) * PPM * meter
    a = np.fft.irfft2(f * np.exp(-(k * 1.6) ** 2), (n, n)).astype(np.float32)
    return (a - a.mean()) / a.std()


def golfbild(orte, wege):
    """Golfplatz Overbach als Bild (25 cm): Rough, Bahnen mit Mähstreifen, Grüns, Abschläge, Bunker → (x0, z0, Bild) oder None"""
    teile = {}
    for w in wege:
        art = w.get('tags', {}).get('golf')
        p = [orte[n] for n in w['nodes'] if n in orte]
        if art in ('fairway', 'green', 'tee', 'bunker', 'water_hazard', 'lateral_water_hazard') and len(p) > 3:
            teile.setdefault('water' if 'water' in art else art, []).append(p)
    if not teile:
        return None
    alle = [q for t in teile.values() for p in t for q in p]
    x0, z0 = math.floor(min(q[0] for q in alle)) - 8, math.floor(min(q[1] for q in alle)) - 8
    b, h = math.ceil(max(q[0] for q in alle)) + 8 - x0, math.ceil(max(q[1] for q in alle)) + 8 - z0

    def maske(art):
        m = Image.new('L', (b * PPM, h * PPM), 0)
        d = ImageDraw.Draw(m)
        for p in teile.get(art, []):
            d.polygon([((x - x0) * PPM, (z - z0) * PPM) for x, z in p], fill=1)
        return np.asarray(m) > 0
    bahn, gruen, tee, bunker, wasser = (maske(a) for a in ('fairway', 'green', 'tee', 'bunker', 'water'))
    aus = np.zeros(bahn.shape, np.uint8)
    aus[ndi.distance_transform_edt(~(bahn | tee)) < 1.6 * PPM] = SAUM                       # etwas höheres Gras um Bahnen und Abschläge
    innen = ndi.distance_transform_edt(bahn) / PPM                                          # Streifen folgen dem Rand der Bahn
    aus[bahn] = np.where((innen / STREIFEN).astype(int) % 2 == 0, BAHN_HELL, BAHN_DUNKEL)[bahn]
    aus[ndi.distance_transform_edt(~gruen) < 1.2 * PPM] = SAUM
    aus[tee] = ABSCHLAG
    aus[gruen] = GRUEN
    aus[bunker] = BUNKER
    aus[wasser & (aus == 0)] = TEICH
    return x0, z0, aus


_D = None


def daten():
    """Alles einmal je Prozess laden"""
    global _D
    if _D is None:
        lies = lambda f: json.load(open(f, encoding='utf-8'))
        fl = []
        for o in lies(Q + 'alkis_Nutzung.json'):
            a, r = o['a'], o['r']
            n, bez = a.get('nutzart', ''), a.get('bez', '')
            art = (A_IMMER if bez in IMMER else A_ACKER if bez == 'Ackerland' else A_WALD if n in ('Wald', 'Gehölz') else
                   A_BECKEN if bez == 'Speicherbecken' else A_WASSER if n in ('Fließgewässer', 'Stehendes Gewässer') else
                   A_VERKEHR if n in ('Straßenverkehr', 'Weg', 'Platz') and 'Begleit' not in bez else A_MESSEN)
            p = r[0][1]
            gr = abs(sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in range(len(p)))) / 2
            fl.append((gr, art, bez, (min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p)), p))
        fl.sort(key=lambda f: -f[0])                              # große zuerst: was in einem Loch liegt, kommt danach darüber
        osm = lies(Q + 'osm_gross.json')['elements']
        orte = {}
        for e in osm:
            if e['type'] == 'node':
                a, b = utm(e['lat'], e['lon'])
                orte[e['id']] = (a - E0, N0 - b)
        kante = lambda p: (min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p))
        steige = lies(MUCH + 'buergersteige.json') if os.path.exists(MUCH + 'buergersteige.json') else {'geh': []}
        geh, kern = ([[(g[i], g[i + 1]) for i in range(0, len(g) - 1, 2)] for g in L] for L in ([g['r'] for g in steige['geh']], steige.get('kern', [])))
        nr, _ = ndi.label(np.load(Q + 'wald.npy') > 0)
        steht = {b['id'] for b in lies(MUCH + 'buildings.json')['b']}      # was im Spiel nicht steht (Garagen unter der Erde, Terrassen), ist hier Hof oder Garten
        kahl = [[(x, z) for x, z in r[1]] for o in lies(Q + 'alkis_GebaeudeBauwerk.json') if o['a']['oid'][:-2] in steht for r in o['r'][:1]]
        _D = {'nutzung': fl, 'hoehe': hoehe_ueber_boden(), 'wald': (np.bincount(nr.ravel()) >= WALD_GROSS)[nr] & (nr > 0), 'golf': golfbild(orte, [e for e in osm if e['type'] == 'way']),
              'rausch': [rauschen(m) for m in (0.7, 3.0, 14.0)], 'geh': [(p, kante(p)) for p in geh], 'kern': [(p, kante(p)) for p in kern], 'bauten': [(p, kante(p)) for p in kahl]}
    return _D


def infrarot(x0, z0, size):
    """PFLANZE im Fenster ab (x0, z0)"""
    b = Image.new('RGB', (size, size))
    m = size / PPM
    for ix in range(math.floor(x0 / 200), math.floor((x0 + m - 1e-6) / 200) + 1):
        for iz in range(math.floor(z0 / 200), math.floor((z0 + m - 1e-6) / 200) + 1):
            f = Q + f'infrarot_25cm/{ix}_{iz}.jpg'
            if os.path.exists(f):
                b.paste(Image.open(f), (round((ix * 200 - x0) * PPM), round((iz * 200 - z0) * PPM)))
    a = np.asarray(b).astype(np.float32)
    return (a[..., 0] - a[..., 1]) / (a[..., 0] + a[..., 1] + 1)


def im_schatten(roh, nd):
    """roh = ungeputztes Foto → (wie sicher es nach Helligkeit und Farbe Gras ist 0…1, wie sehr das dort zählt 0…1)"""
    f = np.stack([weich(roh[..., c], 1.5) for c in range(3)], -1)
    hell, blau = f.mean(-1), (f[..., 2] - f[..., 1]) / (f.sum(-1) + 1)
    grenze = np.interp(hell, SCHATTEN[:, 0], SCHATTEN[:, 1]).astype(np.float32)
    da = glatt(grenze - 0.09, grenze + 0.05, weich(nd, 1.5) - blau)
    return 0.5 * da + 0.5 * weich(da, 6), glatt(150, 128, hell)                              # im Zweifel entscheidet, was ringsum ist


def gartenwege(roh, nd, sperre, fest, weide):
    """
    Schmale Wege durch Gärten und Wiesen (der Weg der Villa gegenüber vom Hazal): im Foto grau statt grün, im Infrarotbild fast
    kahl, und auf beiden Seiten wächst es oder steht ein Haus (sonst ist es der Rand von einem Acker). Genommen werden sichere
    Stücke und alles Schwächere, was daran hängt, dazu lange dünne Linien. Einzelne Flecken im Rasen zählen nicht, auf Weiden
    nur lange Wege. fest = Häuser und Straßen, weide = laut Kataster überall Wiese
    """
    summe = roh.sum(-1) + 1
    gruen, hell = (2 * roh[..., 1] - roh[..., 0] - roh[..., 2]) / summe, summe / 3
    n1, g1 = ndi.uniform_filter(nd, 2), ndi.uniform_filter(gruen, 2)
    um, ug, uh = (ndi.uniform_filter(a, 13) for a in (nd, gruen, hell))
    stark = (n1 < 0.075) & (um > 0.10) & (g1 < 0.035) & (hell > 110)
    schwach = (n1 < um - 0.05) & (n1 < 0.14) & (g1 < ug - 0.02) & (g1 < 0.05) & (hell > uh * 0.95) & (hell > 95)
    nr, n = ndi.label((stark | schwach) & ~sperre, np.ones((3, 3)))
    if not n:
        return np.zeros(nd.shape, bool)
    wuchs = ndi.uniform_filter(np.where(fest, 0.3, nd), 7)                                   # 2,5 m neben dem Weg, in vier Richtungen je beide Seiten
    seiten = np.max([np.minimum(np.roll(wuchs, (z, x), (0, 1)), np.roll(wuchs, (-z, -x), (0, 1))) for z, x in ((0, 10), (10, 0), (7, 7), (7, -7))], 0)
    zahl = lambda maske: np.bincount(nr.ravel(), maske.ravel(), n + 1)
    flaeche, keim = zahl(np.ones(nd.shape)), zahl(stark)
    lang = np.array([0] + [math.hypot(a.stop - a.start, b.stop - b.start) for a, b in ndi.find_objects(nr)])
    ok = ((keim > 6) & (flaeche > 24)) | ((lang > 8 * PPM) & (flaeche < lang * 2 * PPM))
    ok &= zahl(seiten > 0.12) > 0.6 * flaeche
    ok &= (lang > 5 * PPM) | (zahl(ndi.maximum_filter(fest, 2 * PPM + 1)) > 0)
    ok &= (zahl(weide) < 0.5 * flaeche) | ((lang > 14 * PPM) & (flaeche < lang * 3.5 * PPM))
    ok[0] = False
    return ndi.maximum_filter(ok[nr], footprint=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))


# ---------- Malen ----------

def schatten_weg(img, roh, v, baum, bau, hoch, nicht):
    """Schatten auf Pflaster und Asphalt aufhellen, sie kommen im Spiel von der Sonne: Farbe vom besonnten Belag ringsum, Muster bleibt"""
    f = np.stack([weich(roh[..., c], 1.5) for c in range(3)], -1)
    hell, blau = f.mean(-1), (f[..., 2] - f[..., 1]) / (f.sum(-1) + 1)
    belag = (v < 0.3) & ~baum & ~bau & ~nicht & (hoch < 1.2)
    s = glatt(0.006, 0.026, blau) * glatt(128, 106, hell) * belag
    if s.max() < 0.5:
        return img
    sonne = (belag & (hell > 132) & (hell < 215)).astype(np.float32)
    c, d = mittel(img, sonne, 12 * PPM)
    n, dn = mittel(img, sonne, 4 * PPM)
    a = np.clip(dn * 5, 0, 1)[..., None]
    c = c * (1 - a) + n * a
    c = np.where(d[..., None] > 0.004, c, np.float32((158, 157, 152)))
    dunkel, _ = mittel(img, (s > 0.5).astype(np.float32), 1.2 * PPM)
    muster = np.clip((img + 6) / (dunkel + 6), 0.8, 1.25)
    a = np.clip(weich(ndi.maximum_filter(s, 3), 1.2), 0, 1)[..., None]
    return img * (1 - a) + c * 0.95 * muster * a

HOF_WEIT = 30                        # m um Häuser herum, in denen Höfe und Einfahrten ruhig gemacht werden
HOF_SPIEL = 7.0                      # so weit (0–255) darf ein Hof dort von der Farbe seines Belags abweichen


SPORT = ('Sportanlage', 'Schwimmen', 'Freizeitanlage', 'Spielplatz, Bolzplatz', 'Reitsport')      # Nutzung laut Kataster


def bunt(img, sport):
    """Was so bunt sein soll: Schwimmbecken überall, rote und orange Plätze (Tennis, Tartan) auf Sportanlagen. Dort beruhigt hoefe() nichts."""
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    hell, aus = img @ np.float32([0.299, 0.587, 0.114]), np.zeros(img.shape[:2], bool)
    if sport.any():
        sport = ndi.distance_transform_edt(~sport) < 14 * PPM                                # die Plätze reichen etwas über die Grundstücke hinaus
    for m, flaeche in (((b - r > 30) & (g - r > 22) & (hell > 95), 8), ((r - b > 34) & (r - g > 14) & (hell > 85) & sport, 25)):
        m = ndi.binary_opening(ndi.binary_closing(m, iterations=2), iterations=3)
        k, _ = ndi.label(m)
        gross = np.bincount(k.ravel()) >= flaeche * PPM * PPM
        gross[0] = False
        if gross.any():
            aus |= ndi.binary_fill_holes(ndi.binary_closing(np.pad(gross[k], 8), iterations=7)[8:-8, 8:-8])
    return ndi.binary_dilation(aus, iterations=3)


def hoefe(img, v, nd, bau, zu, saat):
    """
    Höfe, Einfahrten und Parkplätze beruhigen: geparkte Autos, Mülltonnen, Hecken von oben, Schatten und verschmierte Reste davon
    verschwinden. Übrig bleibt die Farbe des Belags, wie sie ringsum frei zu sehen ist, mit schwachem Muster. Freie Parkplatzstriche bleiben.
    zu = hier nicht (Wald und Waldboden, Acker, Wasser, Golfplatz, bunte Sportplätze und Schwimmbecken).
    """
    wo = (ndi.distance_transform_edt(~bau) < HOF_WEIT * PPM) & ~zu & ~bau & (v < 0.98)
    if not wo.any():
        return img
    hell, hoch, tief = img @ np.float32([0.299, 0.587, 0.114]), img.max(-1), img.min(-1)
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    grau = (hoch - tief < 24) | ((r >= g - 1) & (g >= b - 1) & (hoch - tief < 46))           # Pflaster und Asphalt, auch rötliches
    gut = grau & (hell > 112) & (hell < 212) & (v < 0.25) & ~ndi.binary_dilation(bau, iterations=2) & (weich(nd, 1.5) < 0.13)
    w = gut.astype(np.float32)
    for runde in range(3):
        c, d = mittel(img, w, 24 * PPM)
        c = np.where(d[..., None] > 0.002, c, np.float32((158, 157, 152)))
        for rad, voll in ((9, 6.0), (3.5, 4.0), (1.4, 2.5)):
            n, d = mittel(img, w, rad * PPM)
            a = np.clip(d * voll - 0.35, 0, 1)[..., None]
            c = c * (1 - a) + n * a
        if runde < 2:
            w = (gut & (np.abs(img - c).max(-1) < (26, 17)[runde])).astype(np.float32)       # was abweicht, ist kein Belag
    rest = img - c
    stoer = weich(1 - w, 1.1 * PPM)
    strich = (hell - ndi.grey_opening(hell, size=(4, 4)) > 11) & (stoer < 0.3) & (hoch - tief < 26)
    ruhig = HOF_SPIEL * np.tanh(rest / HOF_SPIEL) * np.clip(1.25 - 1.6 * weich(1 - w, 2), 0, 1)[..., None]
    korn = np.random.default_rng(saat).normal(0, 1.6, img.shape[:2]).astype(np.float32)[..., None]
    neu = c + korn + np.where(strich[..., None], np.minimum(rest, 34), ruhig)
    a = np.clip(weich(wo.astype(np.float32), 1.5) * 1.3, 0, 1)[..., None]
    return img * (1 - a) + neu * a


def wiese(img, x0, z0, strassen, haus, baum, tief, roh):
    """
    img = geputztes Bild ab (x0, z0) (float32, 4 Bildpunkte je Meter). strassen = [(Punkte, Breite)] wie im Spiel gezeichnet,
    haus/baum/tief = Masken aus luftbild_putzen.py, roh = das Foto vor dem Putzen.
    → (Bild, Halme 0…1, Gras je Quadratmeter)
    """
    D = daten()
    size = img.shape[0]
    m = size // PPM
    px = lambda p: [((x - x0) * PPM, (z - z0) * PPM) for x, z in p]
    da = lambda k, r=0: k[0] < x0 + m + r and k[2] > x0 - r and k[1] < z0 + m + r and k[3] > z0 - r

    # Nutzung laut Kataster
    art, golf, sport = Image.new('L', (size, size), A_MESSEN), Image.new('L', (size, size), 0), Image.new('L', (size, size), 0)
    da_, dg, ds = ImageDraw.Draw(art), ImageDraw.Draw(golf), ImageDraw.Draw(sport)
    for _, a, bez, k, p in D['nutzung']:
        if da(k):
            da_.polygon(px(p), fill=a)
            dg.polygon(px(p), fill=ROUGH if bez == 'Golf' else 0)
            ds.polygon(px(p), fill=int(bez in SPORT))
    art, golf = np.asarray(art), np.asarray(golf).copy()
    if D['golf']:
        gx, gz, g = D['golf']
        i0, k0 = (x0 - gx) * PPM, (z0 - gz) * PPM
        a0, b0, a1, b1 = max(0, i0), max(0, k0), min(g.shape[1], i0 + size), min(g.shape[0], k0 + size)
        if a1 > a0 and b1 > b0:
            q = g[b0:b1, a0:a1]
            golf[b0 - k0:b1 - k0, a0 - i0:a1 - i0] = np.where(q > 0, q, golf[b0 - k0:b1 - k0, a0 - i0:a1 - i0])

    # Straßen und Gebäude: nie Gras
    fest = Image.new('L', (size, size), 0)
    df = ImageDraw.Draw(fest)
    for p, breite in strassen:
        df.line(px(p), fill=255, width=max(1, int(round(breite * PPM))), joint='curve')
    strasse = np.asarray(fest) > 0
    for p, k in D['geh']:
        if da(k):
            df.polygon(px(p), fill=255)
    bau = Image.new('L', (size, size), 0)
    db = ImageDraw.Draw(bau)
    for p, k in D['bauten']:
        if da(k):
            db.polygon(px(p), fill=255)
    bau = (np.asarray(bau) > 0) | haus

    # Gras nach dem Infrarotbild; laut Kataster Wiese: dort reicht jede Spur von Grün. Große gemähte Felder ohne Eintrag sind
    # im Infrarotbild blass, aber gelblich statt grau. Im Wald ist nur Wiese, wo nichts höher steht und das Foto ruhig ist
    # (gemessen: Wiese 0,04 bis 0,09, Dickicht um 0,19)
    nd = infrarot(x0, z0, size)
    hoch = hoehenfenster(D['hoehe'], x0, z0, m, size)
    fein, grob, breit = weich(nd, 1), weich(nd, 3), weich(nd, 4 * PPM)
    gelb = weich((img[..., 0] - img[..., 2]) / (img[..., 0] + img[..., 2] + 1), 3 * PPM)
    v = np.maximum(glatt(0.085, 0.165, fein), glatt(0.022, 0.045, grob) * glatt(0.034, 0.052, breit) * glatt(0.05, 0.09, gelb) * (hoch < 0.6))
    immer = (art == A_IMMER) | (golf > 0)
    v = np.where(immer, glatt(0.008, 0.028, grob), np.where(art == A_BECKEN, glatt(0.02, 0.05, grob), v))
    gras_da, dunkel = im_schatten(roh, nd)
    v = np.where(immer, v, v * (1 - dunkel) + np.minimum(v, gras_da) * dunkel)               # Weiden und Golfplatz bleiben auch im Schatten Wiese
    v[(art == A_ACKER) | (golf == TEICH)] = 0
    weg = gartenwege(roh, nd, strasse | bau | baum | (golf >= BAHN_HELL) | (art == A_WALD), strasse | bau, immer)
    v[(art == A_WASSER) & (grob < 0.2)] = 0
    hell = img @ np.float32([0.299, 0.587, 0.114])
    h1 = weich(hell, PPM)
    unruhe = weich(np.sqrt(np.maximum(0, weich(hell * hell, PPM) - h1 * h1)) / np.maximum(h1, 1), 2 * PPM)
    v = np.where((art == A_WALD) & ~immer, v * (1 - glatt(0.25, 0.7, weich(hoch, 1.5 * PPM))) * (1 - glatt(0.10, 0.15, unruhe)), v)
    tief = tief & ((art == A_WALD) | (art == A_WASSER) | (hoehenfenster(D['wald'], x0, z0, m, size) > 0.5))
    # Unter Baumkronen ist der Boden nicht zu sehen: er wird, was ringsum ist. Fahrbahn und Bürgersteig zählen dabei nicht mit, die
    # hören an ihrem Rand auf: Bäume an der Straße stehen auf einem Grünstreifen, nur an einem Hof oder Parkplatz auf Pflaster
    frei = (~baum & ~bau).astype(np.float32)
    neben = frei * ~ndi.maximum_filter(np.asarray(fest) > 0, 2 * PPM + 1)
    ring = np.zeros_like(v)
    offen = np.ones_like(v)
    for r in (2, 5, 14):
        w = weich(neben, r * PPM / 2)
        a = np.clip(w * 3, 0, 1) * offen
        ring += a * weich(v * neben, r * PPM / 2) / np.maximum(w, 1e-4)
        offen -= a
    ring += offen * (0.0 if tief.mean() > 0.5 else 0.6)
    v = np.where(baum & ~immer, glatt(0.35, 0.6, ring), v)
    v = np.where(baum & immer, 1, v)
    # Stand der Baum auf Pflaster oder Asphalt, geht der Belag unter ihm weiter
    kahl = baum & ~tief & ~immer & (ring < 0.5) & (art != A_WALD) & (mittel(nd[..., None], frei, 5 * PPM)[0][..., 0] < 0.12)
    if kahl.any():
        rund = ndi.maximum_filter(baum, 2 * PPM + 1)                                         # luftbild_putzen.py malt 1 m über die Krone hinaus
        kahl = ndi.maximum_filter(kahl, 2 * PPM + 1) & (baum | (v < 0.5))
        w = frei * (v < 0.3) * ~rund
        w = w * (hell > 0.8 * weich(hell * w, 6 * PPM) / np.maximum(weich(w, 6 * PPM), 1e-4))
        c, da_ist = mittel(img, w, 14 * PPM)
        for r in (5, 2):
            n, d = mittel(img, w, r * PPM)
            a = np.clip(d * 4, 0, 1)[..., None]
            c = c * (1 - a) + n * a
        a = (weich(kahl.astype(np.float32), 2) * np.clip(da_ist * 30, 0, 1) * ~bau)[..., None]
        korn = np.random.default_rng((x0 & 65535) * 65536 + (z0 & 65535)).normal(0, 4, img.shape[:2]).astype(np.float32)[..., None]
        img = img * (1 - a) + (c + korn) * a
    img = schatten_weg(img, roh, v, baum, bau, hoch, tief | (art == A_WALD) | (art == A_WASSER) | (golf > 0))
    v = v * (1 - np.clip(weich(tief.astype(np.float32), 3 * PPM) * 1.6 - 0.3, 0, 1))         # Waldboden bleibt
    # Bürgersteige, Vorplätze und die schmalen Reste zwischen ihnen und der Fahrbahn: gepflastert
    ort = Image.new('L', (size, size), 0)                                                     # Ortskern an der Hauptstraße: keine Wiese, auch nicht unter Bäumen
    dk = ImageDraw.Draw(ort)
    for p, k in D['kern']:
        if da(k):
            dk.polygon(px(p), fill=255)
    belag = strasse | (np.asarray(fest) > 0)
    rr = int(STRASSENLUECKE * PPM / 2)
    scheibe = np.hypot(*np.mgrid[-rr:rr + 1, -rr:rr + 1]) <= rr + 0.3
    belag = ndi.binary_closing(np.pad(belag, rr, mode='edge'), scheibe)[rr:-rr, rr:-rr] & (golf == 0)
    belag |= np.asarray(ort) > 0
    v[belag] = 0
    v[strasse | bau] = 0
    zu = ndi.minimum_filter(ndi.maximum_filter(v, 5), 5)                                     # schmale Reste (Schatten, alte Trampelpfade) schließen
    v = np.where(belag | strasse | bau | (art == A_WALD), v, np.maximum(v, zu)) * (1 - weg)
    v = glatt(0.3, 0.7, weich(v, 1.6))                                                       # keine einzelnen Punkte, Ränder weich
    v[bau | belag] = 0
    v = np.where(golf >= BAHN_HELL, np.where(golf == TEICH, v, np.maximum(v, 0.999 * (~bau & ~strasse))), v)
    # Im Wald steht zwischen den entfernten Kronen noch das Foto: schwarze Schatten und junge Bäume von oben. Dort liegt Waldboden
    lokal = weich(img @ np.float32([0.299, 0.587, 0.114]), PPM)
    wald = weich((tief | (art == A_WALD)).astype(np.float32), 6 * PPM)
    rest = np.maximum((art == A_WALD) * glatt(0.10, 0.18, grob), glatt(82, 64, lokal) * glatt(0.02, 0.10, wald))
    rest[belag | strasse | bau | (golf > 0)] = 0
    rest = (weich(rest.astype(np.float32), 3) * (1 - v) * ~(strasse | bau))[..., None]
    if rest.max() > 0.01:
        n = [np.take(np.take(r, np.arange(z0 * PPM, z0 * PPM + size) % r.shape[0], 0), np.arange(x0 * PPM, x0 * PPM + size) % r.shape[1], 1) for r in D['rausch']]
        img = img * (1 - rest) + np.float32(WALDBODEN) * (1 + 0.05 * n[0] + 0.05 * n[1] + 0.04 * n[2])[..., None] * rest
    img = hoefe(img, v, nd, bau, tief | (golf > 0) | (rest[..., 0] > 0.2) | np.isin(art, (A_ACKER, A_WALD, A_WASSER, A_BECKEN)) | bunt(img, np.asarray(sport) > 0), (x0 & 65535) * 65536 + (z0 & 65535) + 1)
    if v.max() < 0.01:
        return img, np.zeros_like(v), np.zeros((2 * m, 2 * m), np.uint8)

    # Farbe: was das Foto über diese Wiese sagt (saftig oder gemäht, hell oder dunkel, Mähspuren), aber ohne Schatten und immer grün
    busch = (hoch > 0.6) & ~baum & ~bau
    hell = img @ np.float32([0.299, 0.587, 0.114])
    w = ((v > 0.6) & ~baum & ~busch).astype(np.float32)
    for _ in range(2):                                                                       # Schatten: deutlich dunkler als das Gras ringsum
        d = weich(w, 9 * PPM)
        w = w * (hell > 0.8 * weich(hell * w, 9 * PPM) / np.maximum(d, 1e-4))
    c, _ = mittel(img, w, 14 * PPM)
    for r, k in ((4, 2.5), (1.1, 1.8)):
        n, d = mittel(img, w, r * PPM)
        a = np.clip(d * k, 0, 1)[..., None]
        c = c * (1 - a) + n * a
    leer = weich(w, 14 * PPM) < 1e-3
    c[leer] = (112, 134, 84)
    trocken = glatt(-0.11, 0.03, (c[..., 0] - c[..., 1]) / (c[..., 0] + c[..., 1] + 1))
    lum = c @ np.float32([0.299, 0.587, 0.114])
    soll = 112 + 58 * trocken                                                                # so hell ist saftige und gemähte Wiese im Foto
    ton = np.clip(lum / soll, 0.7, 1.35) ** np.where(immer, 0.42, 0.62)                      # Gärten unterscheiden sich stärker
    spur = np.clip(weich(np.where(w > 0, hell, lum), 1.5) / np.maximum(lum, 1), 0.82, 1.22)   # Mähspuren und Trampelpfade, 1 = keine
    spur = 1 + (spur - 1) * np.where(immer, 0.42, 0.2) * weich(w, 2)
    r1, r2, r3 = (np.take(np.take(r, np.arange(z0 * PPM, z0 * PPM + size) % r.shape[0], 0), np.arange(x0 * PPM, x0 * PPM + size) % r.shape[1], 1) for r in D['rausch'])
    fleck = 1 + 0.030 * r1 + 0.028 * r2 + 0.022 * r3
    weide = weich(((art == A_IMMER) | (art == A_WALD) | (art == A_WASSER) | (art == A_VERKEHR)).astype(np.float32), 2)[..., None]
    t = trocken[..., None]
    farbe = (RASEN[0] * (1 - t) + RASEN[1] * t) * (1 - weide) + (WEIDE[0] * (1 - t) + WEIDE[1] * t) * weide
    farbe = farbe * (ton * spur)[..., None]
    halm = 0.8 + 0.2 * weide[..., 0]
    if golf.max():                                                                           # Golfplatz: feste Farben, das Foto nur schwach
        platz = weich((golf > 0).astype(np.float32), 1)[..., None]
        gf, gh, gw = np.zeros_like(farbe), np.zeros_like(halm), np.zeros_like(halm)
        for k, f in GOLF.items():
            if (golf == k).any():
                a = weich((golf == k).astype(np.float32), 1)
                gf += a[..., None] * np.float32(f)
                gh += a * HALM[k]
                gw += a
        gf /= np.maximum(gw, 1e-4)[..., None]
        rau = weich((golf == ROUGH).astype(np.float32), 2)
        gf = gf * (1 + (ton * spur - 1) * (0.25 + 0.75 * rau))[..., None]
        farbe = np.where(gw[..., None] > 0.02, farbe * (1 - platz) + gf * platz, farbe)
        halm = np.where(gw > 0.02, halm * (1 - platz[..., 0]) + gh / np.maximum(gw, 1e-4) * platz[..., 0], halm)
        fleck = 1 + (fleck - 1) * (1 - 0.55 * platz[..., 0] * (1 - rau))
    b = np.clip(weich(busch.astype(np.float32), 2) * 1.3, 0, 1)[..., None] * 0.85
    farbe = farbe * (1 - b) + BUSCH * b
    farbe = farbe * (fleck * (1 - 0.09 * weich((baum & ~busch).astype(np.float32), 4)))[..., None]      # unter Bäumen etwas dunkler
    a = v[..., None]
    aus = img * (1 - a) + farbe * a
    eigen = Image.new('L', (size, size), 0)
    for p in EIGENER_RASEN:
        ImageDraw.Draw(eigen).polygon(px(p), fill=255)
    a = np.clip(weich((np.asarray(eigen) > 0).astype(np.float32), 2) * 2, 0, 1)[..., None]
    aus = aus * (1 - a) + np.float32(EIGENES_GRUEN) * a

    # Halme: je halben Meter nur, wo das ganze Feld Gras ist und nichts Gebautes liegt
    halme = v * halm
    gut = np.where((np.asarray(fest) > 0) | bau, 0, v)
    sorte = np.where(golf == ROUGH, W_ROUGH, np.where(golf > 0, np.where((golf == SAUM), W_RASEN, W_KURZ), np.where(weide[..., 0] > 0.5, W_WEIDE, W_RASEN)))
    f = PPM // 2
    mitte = np.arange(2 * m) * f + f // 2
    ok = gut.reshape(2 * m, f, 2 * m, f).min((1, 3)) > 0.65
    gras = np.where(ok, sorte[np.ix_(mitte, mitte)], 0).astype(np.uint8)
    gras[gras == W_KURZ] = 0
    return aus, halme, gras


def hoehenfenster(h, x0, z0, m, size):
    """Fenster aus dem Höhenraster, außerhalb gilt der Rand"""
    i = np.clip(np.arange(x0, x0 + m) - GEBIET[0], 0, h.shape[1] - 1)
    k = np.clip(np.arange(z0, z0 + m) - GEBIET[1], 0, h.shape[0] - 1)
    return np.asarray(Image.fromarray(h[np.ix_(k, i)].astype(np.float32)).resize((size, size), Image.BILINEAR))


def gras_schreiben(gras):
    """
    gras = Sorte je halben Meter des Gebiets. Nimmt weg, was unter Gebautem liegt (BODEN_MASKE) oder allein steht, und schreibt
    gras.bin: ein Byte je Quadratmeter, vier Viertel zu 2 Bit (NW, NO, SW, SO), Zeile für Zeile nach Süden, gzip
    """
    x0, z0, x1, z1 = GEBIET
    b, h = x1 - x0, z1 - z0
    g = gras.copy()
    if os.path.exists(BODEN_MASKE):
        g[np.frombuffer(gzip.open(BODEN_MASKE).read(), np.uint8).reshape(h * 2, b * 2) > 1] = 0
    else:
        print('boden_maske.bin.gz fehlt: Halme stechen vielleicht durch Pflaster')
    feld = lambda p: [((x - x0) * 2 - 0.5, (z - z0) * 2 - 0.5) for x, z in p]
    im = Image.fromarray(g)
    ImageDraw.Draw(im).polygon(feld(SCHULSTRASSE), fill=0)
    g = np.asarray(im).copy()
    eigen = Image.new('L', (b * 2, h * 2), 0)
    for p in EIGENER_RASEN:
        ImageDraw.Draw(eigen).polygon(feld(p), fill=255)
    g[ndi.minimum_filter(np.asarray(eigen), 3) > 0] = W_RASEN                                # Halme nicht über seinen Rand hinaus
    n = ndi.convolve((g > 0).astype(np.uint8), np.array([[0, 1, 0], [1, 0, 1], [0, 1, 0]], np.uint8), mode='constant')
    g[n < 2] = 0
    q = g.reshape(h, 2, b, 2)
    byte = q[:, 0, :, 0] | q[:, 0, :, 1] << 2 | q[:, 1, :, 0] << 4 | q[:, 1, :, 1] << 6
    with open(MUCH + 'gras.bin', 'wb') as f:
        f.write(gzip.compress(byte.astype(np.uint8).tobytes(), 9, mtime=0))
    return os.path.getsize(MUCH + 'gras.bin')
