"""Luftbild für die Much-Karte: Autos auf Straßen/Parkplätzen und die flachen Baumkronen kommen weg, Wiesen werden grün,
dann in Kacheln schneiden.

Im Spiel liegt das Luftbild (Geobasis NRW) auf dem Boden. Autos und Baumkronen sind darin nur flach gemalt – von oben sieht
das echt aus, aus der Nähe nicht (Sven, 16.12.2026). Seit der großen Karte (23.12.2026) lädt das Spiel nur die scharfen
Kacheln rund um den Spieler, der Rest kommt aus einem groben Bild.

- Autos: in Straßen (OpenStreetMap, Breite wie im Spiel + Parkstreifen) und Parkplätzen wird alles, was deutlich
  vom Asphalt ringsum abweicht, durch den Asphalt ringsum ersetzt (plus feine Körnung).
- Bäume: an jedem Baum aus meta.json (dort steht schon ein 3D-Baum) wird die Krone mit dem Boden ringsum
  übermalt und leicht abgedunkelt (Schatten unter dem Baum); mitten im Wald kommt Waldboden hin.
- Wiesen: überall, wo in echt Gras wächst, frische grüne Wiese (Sven, 23.12.2026), siehe wiesen.py. Der Alphakanal der
  Kacheln sagt dem Spiel, wo der Boden aus der Nähe Halme bekommt: 255 = kein Gras, 128 = dichte Wiese.
- Dächer: ihre Farbe kommt im Spiel aus dem Luftbild. Schatten von Gauben, Kaminen und Bäumen werden gedämpft, und die Sonne aus dem
  Foto kommt heraus, im Spiel steht sie woanders (daecher). Höfe und Einfahrten macht wiesen.py ruhig (hoefe).

    python tools/luftbild_putzen.py             alles neu (rund fünf Minuten, vier Kacheln gleichzeitig)
    python tools/luftbild_putzen.py 0_0 1_-2    nur diese Kacheln (danach stimmen foto_weit.jpg und gras.bin dort nicht mehr ganz)
Umgebungsvariable PUTZ_LAGER = Ordner: geputzte Kacheln vor dem Malen der Wiese dort ablegen und beim nächsten Mal von dort nehmen
(schnell, wenn nur an den Wiesen gearbeitet wird). Ohne die Variable wird immer alles neu gerechnet.
Ergebnis in assets/nrw/much/:
    foto/<ix>_<iz>.webp   256 × 256 m ab x = ix·256, z = iz·256 und ringsum 16 m mehr, 25 cm je Bildpunkt (1152 × 1152), mit Alpha
    foto_weit.jpg         das ganze Gebiet, 1 m je Bildpunkt
    karte.jpg             das ganze Gebiet ungeputzt (mit Bäumen) für die Karte (Taste N), 50 cm je Bildpunkt
    gras.bin              welches Gras je halben Meter wächst (src/much-wiese.js stellt dort Halme auf)
Vorher müssen buergersteige.json und boden_maske.bin.gz stimmen (siehe wiesen.py). Danach LUFTBILD_V und GRAS_V in src/nrw-level.js hochzählen. Quelle: ../flying_aussortiert/much_quellen/luftbild_10cm und infrarot_25cm
(tools/much_holen.py luftbild infrarot).
Braucht numpy, pillow, scipy.
"""
import json
import math
import os
import sys
import time
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wiesen
from much_holen import E0, GEBIET, MUCH, N0, OSM, Q, utm

M = 256                  # Kachelbreite (m)
PPM = 4                  # Bildpunkte je Meter
RAND = 32                # m Überstand beim Putzen, damit an den Kachelgrenzen keine Nähte entstehen
UEBER = 16               # m davon bleiben im Bild: ein Dach an der Kachelgrenze liegt so ganz in einem Bild

# Straßenbreiten wie src/osm-level.js (ROAD_W); Fußwege bleiben, dort parken keine Autos
ROAD_W = {'motorway': 12, 'trunk': 10, 'primary': 7.5, 'secondary': 6.8, 'tertiary': 6.2, 'unclassified': 5.2,
          'residential': 5.2, 'living_street': 4.6, 'service': 3.6, 'pedestrian': 4.5, 'track': 3, 'busway': 6,
          'road': 5, 'motorway_link': 6, 'trunk_link': 6, 'primary_link': 6, 'secondary_link': 5.5,
          'tertiary_link': 5}
PATH_W = {'footway': 1.8, 'path': 1.5, 'cycleway': 2, 'bridleway': 1.6, 'steps': 1.8, 'platform': 2.5}      # Fußwege, ebenso
PARKSTREIFEN = 4.0       # m zusätzlich zur Fahrbahn (zwei Parkstreifen à 2 m)
ABWEICHUNG = 26.0        # Farbabstand (0–255) ab dem ein Bildpunkt nicht mehr Asphalt ist

# Flächen ohne echte Bäume: die Baumsuche hielt hier Dächer für Kronen (fehlen in LoD2). Diese „Bäume“ fliegen aus
# meta.json, und das Luftbild bleibt dort, wie es ist. Aral-Tankstelle: Umrisse wie ARAL in src/much-tankstelle.js.
KEINE_BAEUME = [
    [(632.8, -20.4), (632.5, -21.3), (626.7, -19.1), (628.6, -12.7), (632.3, -8.5), (634.4, -4.3), (638.5, -5.7),
     (638.1, -6.9), (640.7, -7.9), (639.9, -9.9), (638.2, -14.2), (646.5, -17.4), (655.8, -21.0), (652.6, -29.2),
     (646.9, -27.0), (647.2, -26.0)],                                        # Laden
    [(627.4, -13.6), (617.3, -5.7), (625.9, 5.3), (635.1, -2.1), (632.0, -8.4)],   # Tankdach
    [(638.2, -14.2), (639.9, -9.9), (648.1, -13.2), (646.5, -17.4)],             # Nebendach
]
KEINE_BAEUME_RAND = 1.5  # m um die Flächen herum


# ---------- Unschärfe (dreimal Kastenfilter ≈ Gauß) ----------

def box(a, r):
    """Kastenfilter (2r+1)², Ränder durch Wiederholen."""
    return a if r < 1 else ndi.uniform_filter(a.astype(np.float32), 2 * r + 1, mode='nearest')


def blur(a, r):
    r3 = max(1, int(round(r / math.sqrt(3))))
    return box(box(box(a, r3), r3), r3)


def nc(img, w, r):
    """Normierte Faltung: Mittel von img nur über Bildpunkte mit Gewicht w. → (Mittel, Gewichtsdichte)."""
    ws = blur(w, r)
    out = np.empty_like(img)
    for c in range(3):
        out[..., c] = blur(img[..., c] * w, r) / np.maximum(ws, 1e-6)
    return out, ws


def fuellen(img, w, radien, sonst=(96, 96, 96)):
    """Für jeden Bildpunkt das Mittel der gültigen Punkte (w=1) ringsum, vom feinsten Radius mit genug Daten."""
    out = np.zeros_like(img)
    fertig = np.zeros(img.shape[:2], bool)
    for r in radien:
        m, ws = nc(img, w, r)
        neu = (~fertig) & (ws > 0.25)
        out[neu] = m[neu]
        fertig |= neu
    if not fertig.all():                                 # weit und breit nichts Gültiges (mitten im Wald): langsam zur Ersatzfarbe
        m, ws = nc(img, w, radien[-1] * 2)
        k = np.clip(ws * 4, 0, 1)[..., None]
        out[~fertig] = (m * k + np.float32(sonst) * (1 - k))[~fertig]
    return out


def koernung(shape, std, rng):
    n = rng.normal(0, 1, shape[:2]).astype(np.float32)
    n = blur(n, 1)
    n /= max(1e-6, float(n.std()))
    return n[..., None] * std


# ---------- Masken ----------

def masken(x0, z0, size, wege, orte, haeuser, baeume, wald):
    """Straße, Haus, Krone, Wald als Bildmasken für das Fenster ab (x0, z0)"""
    def px(x, z):
        return ((x - x0) * PPM, (z - z0) * PPM)

    road = Image.new('L', (size, size), 0)
    dr = ImageDraw.Draw(road)
    for w in wege:
        t = w.get('tags', {})
        hw = t.get('highway')
        pts = [orte[n] for n in w['nodes'] if n in orte]
        if len(pts) < 2:
            continue
        if t.get('amenity') == 'parking' and w['nodes'][0] == w['nodes'][-1] and len(pts) > 3:
            dr.polygon([px(*p) for p in pts], fill=255)
            dr.line([px(*p) for p in pts], fill=255, width=2 * PPM)
            continue
        if not hw or hw not in ROAD_W or t.get('tunnel') == 'yes' or t.get('area') == 'yes':
            continue
        breite = ROAD_W[hw] + (0 if hw == 'pedestrian' else PARKSTREIFEN)
        if hw == 'service' and t.get('service') in ('parking_aisle', 'driveway'):
            breite = 2.9 + PARKSTREIFEN
        dr.line([px(*p) for p in pts], fill=255, width=max(1, int(round(breite * PPM))), joint='curve')

    haus = Image.new('L', (size, size), 0)
    dh = ImageDraw.Draw(haus)
    for b in haeuser:
        for g in b['g']:
            ring = [px(g[i], g[i + 1]) for i in range(0, len(g) - 1, 2)]
            if len(ring) >= 3:
                dh.polygon(ring, fill=255)

    baum = Image.new('L', (size, size), 0)
    db = ImageDraw.Draw(baum)
    for t in baeume:
        x, z, r = t[0], t[1], t[3]
        cx, cy = px(x, z)
        rr = (r * 1.15 + 0.4) * PPM
        db.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=255)

    haus = np.asarray(haus) > 0
    # Kronendach mitten im Wald: 1-m-Raster aus wald.npy
    i = np.clip(np.floor(x0 + (np.arange(size) + 0.5) / PPM - GEBIET[0]).astype(int), 0, wald.shape[1] - 1)
    k = np.clip(np.floor(z0 + (np.arange(size) + 0.5) / PPM - GEBIET[1]).astype(int), 0, wald.shape[0] - 1)
    dach = blur(wald[np.ix_(k, i)].astype(np.float32), PPM) > 0.4
    return np.asarray(road) > 0, haus, ((np.asarray(baum) > 0) | dach) & ~haus, dach & ~haus


def dilate(m, r):
    return box(m.astype(np.float32), r) > 1e-3


def erode(m, r):
    return box(m.astype(np.float32), r) > 1 - 1e-3


# ---------- Putzen ----------

def quelle(x0, z0, x1, z1, ppm):
    """Ausschnitt des 10-cm-Luftbilds in ppm Bildpunkten je Meter"""
    b = Image.new('RGB', (round((x1 - x0) * 10), round((z1 - z0) * 10)))
    for ix in range(math.floor(x0 / 200), math.floor((x1 - 1e-6) / 200) + 1):
        for iz in range(math.floor(z0 / 200), math.floor((z1 - 1e-6) / 200) + 1):
            f = Q + f'luftbild_10cm/{ix}_{iz}.jpg'
            if os.path.exists(f):
                b.paste(Image.open(f), (round((ix * 200 - x0) * 10), round((iz * 200 - z0) * 10)))
    return b.resize((round((x1 - x0) * ppm), round((z1 - z0) * ppm)), Image.LANCZOS)


WALDBODEN = (92, 95, 66)       # Laub und Moos, wo ringsum kein freier Boden zu sehen ist
WIESE = (112, 134, 84)         # Ersatz, wenn ringsum nichts Grünes liegt


def putzen(img, x0, z0, wege, orte, haeuser, baeume, wald, grenze, rng):
    size = img.shape[0]
    road, haus, baum, tief = masken(x0, z0, size, wege, orte, haeuser, baeume, wald)
    road &= ~haus

    # Autos: Asphalt ringsum schätzen, Ausreißer zweimal herausnehmen, was übrig bleibt ersetzen
    anteil = 0.0
    if road.any():
        r_bg = int(round(3.0 * PPM))
        w = road.astype(np.float32)
        for _ in range(3):
            bg = fuellen(img, w, [r_bg, r_bg * 3])
            d = np.sqrt(((img - bg) ** 2).sum(-1))
            w = (road & (d < ABWEICHUNG)).astype(np.float32)
        auto = road & (d >= ABWEICHUNG)
        auto = dilate(erode(auto, 1), 1)                       # einzelne Punkte und dünne Linien weg
        auto = dilate(auto, int(round(0.5 * PPM))) & road & ~haus   # Kanten und Schatten mitnehmen
        rest = (img - bg)[w > 0]
        std = rest.std(0) if len(rest) else np.array([5, 5, 5], np.float32)
        neu = bg + koernung(img.shape, std.astype(np.float32), rng)
        a = np.clip(blur(auto.astype(np.float32), 1) * 1.5, 0, 1)[..., None]
        a[haus] = 0
        img = img * (1 - a) + neu * a
        anteil = float(auto.mean())

    # Bäume: Boden ringsum (ohne Kronen, Dächer und Schatten) einsetzen, weich und kaum gekörnt. Auf Straßen und Plätzen ist das
    # Asphalt, sonst Wiese: nur grüne Bildpunkte zählen, sonst mischen sich Wege und Terrassen zu grauen Scheiben
    if baum.any():
        hell = img @ np.array([0.299, 0.587, 0.114], np.float32)
        frei = ~baum & ~haus & (hell > grenze)
        gruen = frei & ~road & (img[..., 1] > img[..., 0] + 5) & (img[..., 1] > img[..., 2] + 9)
        r0 = PPM
        boden = fuellen(img, gruen.astype(np.float32), [r0 * 2, r0 * 6, r0 * 18, r0 * 27], WIESE) * 0.9
        belag = baum & dilate(road, 1)
        if belag.any():
            grau = fuellen(img, (frei & road).astype(np.float32), [r0 * 2, r0 * 6, r0 * 18], (128, 128, 126)) * 0.96
            m = blur(road.astype(np.float32), 2)[..., None]
            boden = boden * (1 - m) + grau * m
        boden = blur_rgb(boden, max(1, int(round(0.8 * PPM))))   # keine Ringe und Flecken
        # im Wald überwiegt nach wenigen Metern der Waldboden, mit weichen helleren und dunkleren Stellen
        t = np.clip(blur(tief.astype(np.float32), 6 * PPM) * 1.6 - 0.5, 0, 0.8)[..., None]
        fleck = ndi.zoom(rng.normal(0, 1, (size // (5 * PPM) + 2,) * 2).astype(np.float32), 5 * PPM, order=1)[:size, :size]
        boden = boden * (1 - t) + np.float32(WALDBODEN) * (1 + 0.09 * fleck[..., None]) * t
        rest = (img - blur_rgb(img, 1))[gruen]
        std = rest.std(0) * 0.6 if len(rest) > 50 else np.array([4, 4, 4], np.float32)
        boden = boden + koernung(img.shape, np.clip(std, 3, 7).astype(np.float32), rng)
        a = np.clip(blur(baum.astype(np.float32), PPM) * 1.4, 0, 1)[..., None]
        a[haus] = 0
        img = img * (1 - a) + boden * a
    return img, anteil, float(baum.mean())


def blur_rgb(img, r):
    out = np.empty_like(img)
    for c in range(3):
        out[..., c] = blur(img[..., c], r)
    return out


def in_flaeche(x, z, poly, rand):
    """Liegt (x, z) in poly oder höchstens rand Meter daneben?"""
    drin = False
    n = len(poly)
    for i in range(n):
        (x1, z1), (x2, z2) = poly[i], poly[(i + 1) % n]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1:
            drin = not drin
        dx, dz = x2 - x1, z2 - z1
        t = max(0.0, min(1.0, ((x - x1) * dx + (z - z1) * dz) / max(1e-9, dx * dx + dz * dz)))
        if math.hypot(x - (x1 + dx * t), z - (z1 + dz * t)) <= rand:
            return True
    return drin


_D = None


def daten():
    """Straßen, Häuser und Bäume einmal je Prozess laden, mit ihren Umfängen zum schnellen Aussuchen"""
    global _D
    if _D is None:
        lies = lambda f: json.load(open(f, encoding='utf-8'))
        orte, wege = {}, []
        for e in lies(OSM)['elements']:
            if e['type'] == 'node':
                a, b = utm(e['lat'], e['lon'])
                orte[e['id']] = (a - E0, N0 - b)
            elif e['type'] == 'way' and ('highway' in e.get('tags', {}) or e.get('tags', {}).get('amenity') == 'parking'):
                wege.append(e)
        um = lambda p: (min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p))
        wege = [(w, um([orte[n] for n in w['nodes'] if n in orte])) for w in wege if any(n in orte for n in w['nodes'])]
        kein = set(lies(MUCH + 'wasser.json')['haus'])                                     # Brücken stehen im amtlichen Modell auch als Haus
        haeuser = [(b, um([(g[i], g[i + 1]) for g in b['g'] for i in range(0, len(g) - 1, 2)])) for b in lies(MUCH + 'buildings.json')['b'] if b['id'] not in kein]
        _D = orte, wege, haeuser, lies(MUCH + 'meta.json')['trees'], np.load(Q + 'wald.npy')
    return _D


def spielstrassen(wege, orte):
    """[(Punkte, Breite)] aller Straßen und Wege, so breit wie im Spiel: dort bleibt das Luftbild, wie es ist"""
    aus = []
    for w in wege:
        t = w.get('tags', {})
        b = ROAD_W.get(t.get('highway')) or PATH_W.get(t.get('highway'))
        if b and t.get('tunnel') != 'yes':
            aus.append(([orte[n] for n in w['nodes'] if n in orte], b))
    return [a for a in aus if len(a[0]) > 1]


# Baustellenlager und Ähnliches, was nur beim Bildflug da lag: Umriss (Spielkoordinaten) und Farbe des Belags daneben
FLICKEN = [
    ([(-251.0, -87.0), (-243.0, -84.5), (-233.0, -85.5), (-232.0, -93.5), (-225.5, -93.5), (-225.0, -86.0), (-228.5, -76.8), (-238.0, -75.6), (-246.5, -79.0)], (164, 163, 160)),      # Rohre am Ende der Zanderstraße
]


def flicken(img, x0, z0):
    size = img.shape[0]
    for p, farbe in FLICKEN:
        if max(q[0] for q in p) < x0 or min(q[0] for q in p) > x0 + size / PPM or max(q[1] for q in p) < z0 or min(q[1] for q in p) > z0 + size / PPM:
            continue
        m = Image.new('L', (size, size), 0)
        ImageDraw.Draw(m).polygon([((x - x0) * PPM, (z - z0) * PPM) for x, z in p], fill=255)
        a = np.clip(blur((np.asarray(m) > 0).astype(np.float32), 2), 0, 1)[..., None]
        korn = np.random.default_rng(7).normal(0, 4, img.shape[:2]).astype(np.float32)[..., None]
        img = img * (1 - a) + (np.float32(farbe) + korn) * a
    return img


# Helligkeit einer Dachfläche im Foto = a + b·nx + c·ny + d·nz je Farbe (gemessen an 795 Flächen: die Sonne stand im Südosten)
DACH_SONNE = np.float32([(0.938, 0.291, 0.073, 0.271), (0.929, 0.287, 0.083, 0.267), (0.938, 0.249, 0.073, 0.234)])
DACH_SPIEL = 13.0                              # so weit (0–255) darf ein Dach von seiner Farbe abweichen: Ziegel ja, Schatten nein


def daecher(img, x0, z0, haeuser):
    """
    Dachflächen beruhigen: je Dachseite die übliche Farbe ohne Schatten und Baumkronen und ohne das Licht vom Bildflug. Kleine und
    fast senkrechte Flächen (Gauben, Mansarden) sind im Foto nur verschmierte Streifen: sie bekommen die Farbe des Hauptdachs.
    """
    size = img.shape[0]
    aus = img.copy()
    grau = np.float32([0.299, 0.587, 0.114])
    for b in haeuser:
        fl = []
        for r in b['r']:
            nx = ny = nz = 0.0
            k = len(r) // 3
            for i in range(k):
                ax, ay, az, (bx, by, bz) = r[3 * i], r[3 * i + 1], r[3 * i + 2], r[3 * ((i + 1) % k):3 * ((i + 1) % k) + 3]
                nx += (ay - by) * (az + bz)
                ny += (az - bz) * (ax + bx)
                nz += (ax - bx) * (ay + by)
            l = math.copysign(math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0, ny)
            q = [((r[i] - x0) * PPM, (r[i + 2] - z0) * PPM) for i in range(0, len(r), 3)]
            u0, v0 = max(0, math.floor(min(a for a, _ in q)) - 1), max(0, math.floor(min(a for _, a in q)) - 1)
            u1, v1 = min(size, math.ceil(max(a for a, _ in q)) + 2), min(size, math.ceil(max(a for _, a in q)) + 2)
            if u1 - u0 < 2 or v1 - v0 < 2:
                continue
            m = Image.new('L', (u1 - u0, v1 - v0), 0)
            ImageDraw.Draw(m).polygon([(a - u0, c - v0) for a, c in q], fill=1, outline=1)
            fl.append(dict(h=max(r[1::3]), w=(slice(v0, v1), slice(u0, u1)), m=np.asarray(m) > 0, n=np.float32([nx / l, ny / l, nz / l])))
        fl.sort(key=lambda f: f['h'])                                                       # hohe Flächen liegen über niedrigen
        seiten = []                                                                         # Flächen mit gleicher Neigung sind eine Dachseite
        for f in sorted(fl, key=lambda f: -f['m'].sum()):
            if f['n'][1] < 0.45:
                continue
            s = next((s for s in seiten if s['n'] @ f['n'] > 0.985), None)
            if s is None:
                seiten.append(s := dict(n=f['n'], fl=[], zahl=0))
            s['fl'].append(f)
            s['zahl'] += int(f['m'].sum())
        for s in seiten:
            v = []
            for f in s['fl']:
                innen = ndi.binary_erosion(f['m'], iterations=2)
                v.append(img[f['w']][innen if innen.sum() > 60 else f['m']])
            v = np.concatenate(v)
            s['f'] = None
            if len(v) < 25:                                                                 # nur ein Zipfel am Rand der Kachel
                continue
            h = v @ grau
            baum = (v[:, 1] > v[:, 0] + 7) & (v[:, 1] > v[:, 2] + 9)                         # Kronen über dem Dach; ein Gründach ist fast ganz grün
            if 0 < baum.sum() < 0.6 * len(v) and (~baum).sum() > 24:
                v, h = v[~baum], h[~baum]
            a, c = np.percentile(h, [30, 80])
            s['licht'] = np.clip(1.011 / (DACH_SONNE @ np.r_[np.float32(1), s['n']]), 0.78, 1.4)
            s['f'] = np.median(v[(h >= a) & (h <= c)], 0) * s['licht']
        gut = [s for s in seiten if s['f'] is not None]
        if not gut:
            continue
        gross = max(gut, key=lambda s: s['zahl'])
        summe = sum(s['zahl'] for s in gut)
        for s in gut:                                                                       # kleine Seiten und ähnlich gedeckte: zum Hauptdach hin
            nah = 1 - min(1.0, float(np.abs(s['f'] - gross['f']).max()) / 70)
            t = max(0.35 * nah, 0.9 * max(0.0, 1 - s['zahl'] / (0.16 * summe)))
            s['f'] = s['f'] * (1 - t) + gross['f'] * t
        zu = {id(f): s for s in gut for f in s['fl']}
        for f in fl:
            w, m, s = f['w'], f['m'], zu.get(id(f))
            if s is None:
                aus[w][m] = gross['f'] * 0.97
                continue
            d = img[w][m] * s['licht'] - s['f']
            aus[w][m] = s['f'] + DACH_SPIEL * np.tanh(d / DACH_SPIEL)
    return aus


def kachel(auf):
    ix, iz, grenze = auf
    orte, wege, haeuser, baeume, wald = daten()
    x0, z0 = ix * M - RAND, iz * M - RAND
    size = (M + 2 * RAND) * PPM
    x1, z1 = x0 + M + 2 * RAND, z0 + M + 2 * RAND
    nah = lambda L, r=0: [o for o, b in L if b[0] < x1 + r and b[2] > x0 - r and b[1] < z1 + r and b[3] > z0 - r]
    bw = [t for t in baeume if x0 - 9 < t[0] < x1 + 9 and z0 - 9 < t[1] < z1 + 9]
    lager = os.environ.get('PUTZ_LAGER')
    lager = lager and f'{lager}/{ix}_{iz}.png'
    roh = np.asarray(quelle(x0, z0, x1, z1, PPM)).astype(np.float32)
    if lager and os.path.exists(lager):
        img, autos, kronen = np.asarray(Image.open(lager)).astype(np.float32), 0.0, 0.0
    else:
        img, autos, kronen = putzen(roh, x0, z0, nah(wege, 8), orte, nah(haeuser), bw, wald, grenze, np.random.default_rng((ix + 50) * 100 + iz + 50))
        if lager:
            Image.fromarray(np.clip(img + 0.5, 0, 255).astype(np.uint8)).save(lager, compress_level=1)
    img, roh = flicken(img, x0, z0), flicken(roh, x0, z0)
    _, haus, baum, tief = masken(x0, z0, size, [], orte, nah(haeuser), bw, wald)
    img, halme, gras = wiesen.wiese(img, x0, z0, spielstrassen(nah(wege, 8), orte), haus, baum, tief, roh)
    img = daecher(img, x0, z0, nah(haeuser))
    bild = Image.fromarray(np.clip(img + 0.5, 0, 255).astype(np.uint8))
    innen = lambda b, d: b.crop((d * PPM, d * PPM, size - d * PPM, size - d * PPM))
    os.makedirs(MUCH + 'foto', exist_ok=True)
    kach = bild.copy()
    kach.putalpha(Image.fromarray((255.5 - 127 * np.clip(halme, 0, 1)).astype(np.uint8)))       # nie unter 128: sonst leiden beim Entpacken die Farben
    innen(kach, RAND - UEBER).save(MUCH + f'foto/{ix}_{iz}.webp', quality=84, method=5, alpha_quality=80, exact=True)
    return ix, iz, np.asarray(innen(bild, RAND).resize((M, M), Image.BOX)), autos, kronen, gras[2 * RAND:2 * (RAND + M), 2 * RAND:2 * (RAND + M)]


def helligkeitsgrenze():
    """35 % des freien Bodens sind dunkler: Schatten und dunkles Grün. Gemessen im Ort, gilt für alle Kacheln"""
    orte, wege, haeuser, baeume, wald = daten()
    h = []
    for x0, z0 in ((-300, -300), (0, 0), (300, -100), (-200, 300)):
        img = np.asarray(quelle(x0, z0, x0 + 128, z0 + 128, PPM)).astype(np.float32)
        _, haus, baum, _ = masken(x0, z0, 128 * PPM, [], orte, [b for b, _ in haeuser], baeume, wald)
        h.append((img @ np.array([0.299, 0.587, 0.114], np.float32))[~haus & ~baum])
    return float(np.percentile(np.concatenate(h), 35))


def karte():
    """Ungeputztes Bild des ganzen Gebiets für die Karte"""
    x0, z0, x1, z1 = GEBIET
    b = Image.new('RGB', ((x1 - x0) * 2, (z1 - z0) * 2))
    for ix in range(math.floor(x0 / 200), math.floor((x1 - 1) / 200) + 1):
        for iz in range(math.floor(z0 / 200), math.floor((z1 - 1) / 200) + 1):
            t = Image.open(Q + f'luftbild_10cm/{ix}_{iz}.jpg')
            t.draft('RGB', (1000, 1000))
            b.paste(t.convert('RGB').resize((400, 400), Image.LANCZOS), ((ix * 200 - x0) * 2, (iz * 200 - z0) * 2))
    b.save(MUCH + 'karte.jpg', quality=80, optimize=True, progressive=True)
    return f'karte.jpg {b.size[0]} × {b.size[1]}, {os.path.getsize(MUCH + "karte.jpg") / 1e6:.1f} MB'


def main():
    t0 = time.time()
    x0, z0, x1, z1 = GEBIET
    alle = [(ix, iz) for ix in range(math.floor(x0 / M), math.floor((x1 - 1) / M) + 1) for iz in range(math.floor(z0 / M), math.floor((z1 - 1) / M) + 1)]
    wahl = [tuple(int(v) for v in a.split('_')) for a in sys.argv[1:]] or alle
    grenze = helligkeitsgrenze()
    weit = Image.new('RGB', (x1 - x0, z1 - z0))
    gras = Image.new('L', (weit.width * 2, weit.height * 2))     # je halben Meter
    wiesen.hoehe_ueber_boden()                                   # einmal rechnen, die Kacheln lesen es dann nur noch
    with Pool(int(os.environ.get('PUTZ_ZUGLEICH', 4))) as pool:
        k = pool.apply_async(karte) if len(wahl) == len(alle) and not os.environ.get('PUTZ_LAGER') else None
        a, kr = [], []
        for ix, iz, klein, autos, kronen, g in pool.imap_unordered(kachel, [(*w, grenze) for w in wahl]):
            weit.paste(Image.fromarray(klein), (ix * M - x0, iz * M - z0))
            gras.paste(Image.fromarray(g), ((ix * M - x0) * 2, (iz * M - z0) * 2))
            a.append(autos)
            kr.append(kronen)
        print(f'{len(wahl)} Kacheln, Autos {np.mean(a) * 100:.2f} % der Fläche, Kronen {np.mean(kr) * 100:.1f} %, '
              f'{sum(os.path.getsize(MUCH + f"foto/{x}_{z}.webp") for x, z in wahl) / 1e6:.1f} MB, {time.time() - t0:.0f} s')
        if len(wahl) == len(alle):
            weit.save(MUCH + 'foto_weit.jpg', quality=84, optimize=True, progressive=True)
            g = np.asarray(gras)
            print(f'foto_weit.jpg {os.path.getsize(MUCH + "foto_weit.jpg") / 1e6:.1f} MB; gras.bin {wiesen.gras_schreiben(g) / 1e3:.0f} kB, '
                  f'Gras mit Halmen auf {(g > 0).mean() * 100:.0f} % der Karte;', k.get() if k else 'karte.jpg bleibt')
            m = json.load(open(MUCH + 'meta.json', encoding='utf-8'))
            m['dop'] = {'weit': {'file': 'foto_weit.jpg', 'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1}, 'kacheln': {'ordner': 'foto/', 'm': M, 'rand': UEBER, 'da': sorted(alle)}}
            json.dump(m, open(MUCH + 'meta.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
