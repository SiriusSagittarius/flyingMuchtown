"""Putzt das Luftbild von Much: Autos auf Straßen/Parkplätzen und die flachen Baumkronen kommen weg.

Im Spiel liegt das Luftbild (Geobasis NRW, 25 cm bzw. 70 cm je Bildpunkt) auf dem Boden. Autos und Baumkronen
sind darin nur flach gemalt – von oben sieht das echt aus, aus der Nähe nicht (Sven, 16.12.2026).

- Autos: in Straßen (OpenStreetMap, Breite wie im Spiel + Parkstreifen) und Parkplätzen wird alles, was deutlich
  vom Asphalt ringsum abweicht, durch den Asphalt ringsum ersetzt (plus feine Körnung).
- Bäume: an jedem Baum aus meta.json (dort steht schon ein 3D-Baum) wird die Krone mit dem Boden ringsum
  übermalt und leicht abgedunkelt (Schatten unter dem Baum).
- Dächer (Gebäudegrundrisse) bleiben immer, wie sie sind: ihre Farbe kommt im Spiel aus dem Luftbild.
- Die Kronenfarbe jedes Baums wird vorher aus dem Original gelesen und als 5. Wert (0xRRGGBB) in meta.json
  geschrieben; nrw-level.js nimmt sie statt des Luftbilds.

Originale: C:/Users/adm/Desktop/flying_aussortiert/luftbild_original/ (beim ersten Lauf dorthin verschoben).
Aufruf aus dem Projektordner:  python tools/luftbild_putzen.py
"""
import json
import math
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

PROJEKT = Path(__file__).resolve().parent.parent
DIR = PROJEKT / 'assets' / 'nrw' / 'much'
ORIG = PROJEKT.parent / 'flying_aussortiert' / 'luftbild_original'
OSM = PROJEKT / 'assets' / 'osm' / 'much.json'
CENTER = (50.904981, 7.402773)          # loc.center von Much in src/osm-level.js

# Straßenbreiten wie src/osm-level.js (ROAD_W); Fußwege bleiben, dort parken keine Autos
ROAD_W = {'motorway': 12, 'trunk': 10, 'primary': 7.5, 'secondary': 6.8, 'tertiary': 6.2, 'unclassified': 5.2,
          'residential': 5.2, 'living_street': 4.6, 'service': 3.6, 'pedestrian': 4.5, 'track': 3, 'busway': 6,
          'road': 5, 'motorway_link': 6, 'trunk_link': 6, 'primary_link': 6, 'secondary_link': 5.5,
          'tertiary_link': 5}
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


def utm32(lat, lon):
    """Wie src/geo.js utm32."""
    a, f, k0 = 6378137.0, 1 / 298.257222101, 0.9996
    e2 = f * (2 - f)
    lon0, phi, lam = math.radians(9), math.radians(lat), math.radians(lon)
    ep2 = e2 / (1 - e2)
    N = a / math.sqrt(1 - e2 * math.sin(phi) ** 2)
    T, C, A = math.tan(phi) ** 2, ep2 * math.cos(phi) ** 2, math.cos(phi) * (lam - lon0)
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi
             - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * phi)
             + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * phi)
             - (35 * e2 ** 3 / 3072) * math.sin(6 * phi))
    E = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000
    Nn = k0 * (M + N * math.tan(phi) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24
                                       + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))
    return E, Nn


# ---------- Unschärfe über Summenbilder (dreimal Kastenfilter ≈ Gauß) ----------

def box(a, r):
    """Kastenfilter (2r+1)², Ränder durch Wiederholen."""
    if r < 1:
        return a
    p = np.pad(a, ((r + 1, r), (r + 1, r)), mode='edge').astype(np.float64)
    s = p.cumsum(0).cumsum(1)
    k = 2 * r + 1
    out = s[k:, k:] - s[:-k, k:] - s[k:, :-k] + s[:-k, :-k]
    return (out / (k * k)).astype(np.float32)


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


def fuellen(img, w, radien):
    """Für jeden Bildpunkt das Mittel der gültigen Punkte (w=1) ringsum, vom feinsten Radius mit genug Daten."""
    out = np.zeros_like(img)
    fertig = np.zeros(img.shape[:2], bool)
    for r in radien:
        m, ws = nc(img, w, r)
        neu = (~fertig) & (ws > 0.25)
        out[neu] = m[neu]
        fertig |= neu
    if not fertig.all():
        m, ws = nc(img, w, radien[-1] * 4)
        out[~fertig] = m[~fertig]
    return out


def koernung(shape, std, rng):
    n = rng.normal(0, 1, shape[:2]).astype(np.float32)
    n = blur(n, 1)
    n /= max(1e-6, float(n.std()))
    return n[..., None] * std


# ---------- Masken ----------

def masken(size, half, osm_ways, nodes, buildings, trees):
    ppm = size / (2 * half)

    def px(x, z):
        return ((x + half) * ppm, (z + half) * ppm)

    road = Image.new('L', (size, size), 0)
    dr = ImageDraw.Draw(road)
    for w in osm_ways:
        t = w.get('tags', {})
        hw = t.get('highway')
        pts = [nodes[n] for n in w['nodes'] if n in nodes]
        if len(pts) < 2:
            continue
        if t.get('amenity') == 'parking' and pts[0] == pts[-1] and len(pts) > 3:
            dr.polygon([px(*p) for p in pts], fill=255)
            dr.line([px(*p) for p in pts], fill=255, width=max(1, int(2 * ppm)))
            continue
        if not hw or hw not in ROAD_W or t.get('tunnel') == 'yes' or t.get('area') == 'yes':
            continue
        breite = ROAD_W[hw] + (0 if hw == 'pedestrian' else PARKSTREIFEN)
        if hw == 'service' and t.get('service') in ('parking_aisle', 'driveway'):
            breite = 2.9 + PARKSTREIFEN
        dr.line([px(*p) for p in pts], fill=255, width=max(1, int(round(breite * ppm))), joint='curve')

    haus = Image.new('L', (size, size), 0)
    dh = ImageDraw.Draw(haus)
    for b in buildings:
        for g in b['g']:
            ring = [px(g[i], g[i + 1]) for i in range(0, len(g) - 1, 2)]
            if len(ring) >= 3:
                dh.polygon(ring, fill=255)

    baum = Image.new('L', (size, size), 0)
    db = ImageDraw.Draw(baum)
    for t in trees:
        x, z, r = t[0], t[1], t[3]
        cx, cy = px(x, z)
        rr = (r * 1.15 + 0.4) * ppm
        db.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=255)

    haus = np.asarray(haus) > 0
    return np.asarray(road) > 0, haus, (np.asarray(baum) > 0) & ~haus, ppm


def dilate(m, r):
    return box(m.astype(np.float32), r) > 1e-3


def erode(m, r):
    return box(m.astype(np.float32), r) > 1 - 1e-3


# ---------- Putzen ----------

def putzen(name, half, osm_ways, nodes, buildings, trees, rng):
    src = ORIG / name
    img = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    size = img.shape[0]
    road, haus, baum, ppm = masken(size, half, osm_ways, nodes, buildings, trees)
    road &= ~haus

    # Autos: Asphalt ringsum schätzen, Ausreißer zweimal herausnehmen, was übrig bleibt ersetzen
    r_bg = max(2, int(round(3.0 * ppm)))
    w = road.astype(np.float32)
    for _ in range(3):
        bg = fuellen(img, w, [r_bg, r_bg * 3])
        d = np.sqrt(((img - bg) ** 2).sum(-1))
        w = (road & (d < ABWEICHUNG)).astype(np.float32)
    auto = road & (d >= ABWEICHUNG)
    auto = dilate(erode(auto, 1), 1)                       # einzelne Punkte und dünne Linien weg
    auto = dilate(auto, max(1, int(round(0.5 * ppm)))) & road & ~haus   # Kanten und Schatten mitnehmen
    rest = (img - bg)[w > 0]
    std = rest.std(0) if len(rest) else np.array([5, 5, 5], np.float32)
    neu = bg + koernung(img.shape, std.astype(np.float32), rng)
    a = np.clip(blur(auto.astype(np.float32), 1) * 1.5, 0, 1)[..., None]
    a[haus] = 0
    img = img * (1 - a) + neu * a

    # Bäume: heller Boden ringsum (ohne Kronen, Dächer und Schatten) einsetzen, weich und kaum gekörnt
    hell = img @ np.array([0.299, 0.587, 0.114], np.float32)
    frei_b = ~baum & ~haus
    grenze = np.percentile(hell[frei_b], 35) if frei_b.any() else 0
    frei = (frei_b & (hell > grenze)).astype(np.float32)   # Schatten und dunkles Grün nicht hineinmischen
    r0 = max(2, int(round(1.0 * ppm)))
    boden = fuellen(img, frei, [r0, r0 * 3, r0 * 9, r0 * 27])
    boden = blur_rgb(boden, max(1, int(round(0.8 * ppm))))   # keine Ringe und Flecken
    fein = max(1, int(round(0.3 * ppm)))
    rest = (img - blur_rgb(img, fein))[frei > 0]
    std = rest.std(0) * 0.45 if len(rest) else np.array([3, 3, 3], np.float32)
    boden = boden * 0.97 + koernung(img.shape, std.astype(np.float32), rng)
    a = np.clip(blur(baum.astype(np.float32), max(1, int(round(0.6 * ppm)))) * 1.4, 0, 1)[..., None]
    a[haus] = 0
    img = img * (1 - a) + boden * a

    out = Image.fromarray(np.clip(img + 0.5, 0, 255).astype(np.uint8))
    out.save(DIR / name, quality=90, optimize=True)
    print(f'{name}: {size} px, {ppm:.2f} px/m, Autos {auto.mean() * 100:.2f} % der Fläche, '
          f'Kronen {baum.mean() * 100:.1f} %')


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


def baumfarben(meta, trees):
    """Kronenfarbe je Baum aus dem Original (Mittel über die Kronenmitte) → 0xRRGGBB."""
    bilder = {}
    for key in ('near', 'far'):
        d = meta['dop'][key]
        bilder[key] = (np.asarray(Image.open(ORIG / d['file']).convert('RGB')).astype(np.float32), d['half'])
    out = []
    for t in trees:
        x, z, r = t[0], t[1], t[3]
        key = 'near' if abs(x) < bilder['near'][1] and abs(z) < bilder['near'][1] else 'far'
        img, half = bilder[key]
        size = img.shape[0]
        ppm = size / (2 * half)
        cx, cy = (x + half) * ppm, (z + half) * ppm
        rr = max(1.0, min(r * 0.5, 1.5) * ppm)
        x0, x1 = int(max(0, cx - rr)), int(min(size, cx + rr + 1))
        y0, y1 = int(max(0, cy - rr)), int(min(size, cy + rr + 1))
        if x1 <= x0 or y1 <= y0:
            out.append(list(t[:4]))
            continue
        c = img[y0:y1, x0:x1].reshape(-1, 3).mean(0)
        rgb = (int(c[0] + 0.5) << 16) | (int(c[1] + 0.5) << 8) | int(c[2] + 0.5)
        out.append(list(t[:4]) + [rgb])
    return out


def main():
    meta_pfad = DIR / 'meta.json'
    meta = json.loads(meta_pfad.read_text(encoding='utf-8'))
    namen = [meta['dop']['near']['file'], meta['dop']['far']['file']]

    ORIG.mkdir(parents=True, exist_ok=True)
    for n in namen:
        if not (ORIG / n).exists():
            shutil.move(str(DIR / n), str(ORIG / n))
            print('Original gesichert:', ORIG / n)

    osm = json.loads(OSM.read_text(encoding='utf-8'))
    E0, N0 = utm32(*CENTER)
    nodes, ways = {}, []
    for e in osm['elements']:
        if e['type'] == 'node':
            E, N = utm32(e['lat'], e['lon'])
            nodes[e['id']] = (E - E0, -(N - N0))
        elif e['type'] == 'way':
            ways.append(e)
    buildings = json.loads((DIR / 'buildings.json').read_text(encoding='utf-8'))['b']
    trees = [t for t in meta['trees'] if not any(in_flaeche(t[0], t[1], p, KEINE_BAEUME_RAND) for p in KEINE_BAEUME)]
    if len(trees) < len(meta['trees']):
        print(f'{len(meta["trees"]) - len(trees)} Bäume auf Dächern entfernt')

    meta['trees'] = baumfarben(meta, trees)
    rng = np.random.default_rng(16122026)
    putzen(meta['dop']['near']['file'], meta['dop']['near']['half'], ways, nodes, buildings, trees, rng)
    putzen(meta['dop']['far']['file'], meta['dop']['far']['half'], ways, nodes, buildings, trees, rng)

    meta_pfad.write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'meta.json: {len(meta["trees"])} Bäume mit Kronenfarbe')
    return 0


if __name__ == '__main__':
    sys.exit(main())
