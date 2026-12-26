"""Gras für die Deathmatch-Karte Wersch: assets/nrw/wersch/gras.bin für src/much-wiese.js (je halber Meter 0 kein Gras, 2 Wiese, 3 hohes Gras).

Aus dem Luftbild (dop_near/dop_far): grau, blau und rot = Straße, Dach, Wasser → kein Gras. Straßen (assets/osm/wersch.json) und Häuser
kommen dazu. Unter den Bäumen wächst höheres Gras, auf den Wiesen kürzeres. Trägt die Datei in meta.json ein.
    python tools/wiesen_wersch.py [Kontrollbild.png]
"""
import gzip, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

D = Path(__file__).resolve().parent.parent / 'assets'
W = D / 'nrw/wersch'
meta = json.loads((W / 'meta.json').read_text(encoding='utf8'))
half = meta['terrain']['half']; N = half * 4                      # halbe Meter
bild = Image.open(W / meta['dop']['far']['file']).convert('RGB').resize((N, N), Image.LANCZOS)
h = meta['dop']['near']['half']
bild.paste(Image.open(W / meta['dop']['near']['file']).convert('RGB').resize((h * 4, h * 4), Image.LANCZOS), ((half - h) * 2,) * 2)
a = np.asarray(bild).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
hell = a.mean(-1)
gruen = (2 * g - r - b) / np.maximum(hell, 1)
gelb = (np.minimum(r, g) - b) / np.maximum(hell, 1)               # Stoppeln und trockene Wiese
glatt = lambda m: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(3))) > 127   # einzelne Punkte weg
gras = ((gruen > 0.045) | glatt((gelb > 0.14) & (r - g < 14))) & ~glatt((b > r + 18) & (hell > 90))

weg = Image.new('L', (N, N), 0); z = ImageDraw.Draw(weg)
p = lambda x, y: ((x + half) * 2, (y + half) * 2)
o = json.loads((D / 'osm/wersch.json').read_text(encoding='utf8')); la0, lo0 = o['center']
kn = {e['id']: ((e['lon'] - lo0) * 111320 * math.cos(math.radians(la0)), -(e['lat'] - la0) * 110574 * 1.00614) for e in o['elements'] if e['type'] == 'node'}
BREIT = dict(primary=7.5, secondary=7, tertiary=6.5, unclassified=5, residential=6, living_street=5.5, service=4, track=3, path=1.8, footway=1.8)
for e in o['elements']:
    k = e.get('tags', {}); w = BREIT.get(k.get('highway'))
    if e['type'] == 'way' and w:
        l = [p(*kn[i]) for i in e['nodes'] if i in kn]
        if len(l) > 1:
            z.line(l, 1, int(round(w * 2 + 1)), 'curve')
for haus in json.loads((W / 'buildings.json').read_text(encoding='utf8'))['b']:
    for ring in haus.get('g', []):
        l = [p(ring[i], ring[i + 1]) for i in range(0, len(ring) - 1, 2)]
        if len(l) > 2:
            z.polygon(l, 1, 1)
gras &= np.asarray(weg) == 0
im = Image.new('L', (N, N), 0); z = ImageDraw.Draw(im)
for t in meta['trees']:
    x, y = p(t[0], t[1]); q = t[3] * 2 + 2; z.ellipse((x - q, y - q, x + q, y + q), fill=1)
wald = np.asarray(im) > 0
s = np.where(gras, np.where(wald, 3, 2), 0).astype(np.uint8)
roh = s[0::2, 0::2] | s[0::2, 1::2] << 2 | s[1::2, 0::2] << 4 | s[1::2, 1::2] << 6
(W / 'gras.bin').write_bytes(gzip.compress(roh.tobytes(), 9, mtime=0))
meta['gras'] = {'file': 'gras.bin?v=2', 'x0': -half, 'z0': -half, 'nx': half * 2, 'nz': half * 2}
(W / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
print('Gras', round(100 * (s > 0).mean()), '%, davon hoch', round(100 * (s == 3).mean()), '%,', (W / 'gras.bin').stat().st_size, 'Bytes')
if len(sys.argv) > 1:
    v = a.copy(); v[s == 0] = (255, 0, 255); v[s == 1] = v[s == 1] * 0.6 + np.array((255, 255, 0)) * 0.4
    Image.fromarray(v.astype(np.uint8)).resize((1000, 1000)).save(sys.argv[1])
