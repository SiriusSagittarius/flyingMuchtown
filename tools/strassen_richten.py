#!/usr/bin/env python3
"""
Straßenlinien für Much auf die echte Straße rücken → assets/osm/much.json

    python tools/strassen_richten.py [Stelle …]        Stelle = x,z: davon ein Lageplan in das Bild MUCH_BILD (alt rot, neu cyan)

Die Linien aus OpenStreetMap liegen am Ortsrand und auf dem Land bis zu 6 m neben der Straße. Der Asphalt lag dann auf der Wiese und
kletterte seitlich die Böschung hoch. Hier wird jede Fahrstraße alle Meter quer vermessen:
  - Luftbild in Infrarot: Asphalt und Schotter sind dunkel, Gras und Büsche hell. Liegt die Fahrbahn zwischen zwei grünen Rändern, ist ihre
    Mitte genau bekannt. Baumkronen und tiefe Schatten zählen nicht.
  - Gelände: Eine Fahrbahn ist quer fast eben (höchstens 7 %). Damit findet sich die Straße auch im Wald.
Der günstigste Weg der Mitte durch alle Querschnitte (höchstens 25 cm seitlich je Meter) ist die neue Linie. Wo beides nichts sagt, bleibt
sie, wie sie ist. Kreuzungen werden gemeinsam verschoben, damit nichts abreißt. Fest bleiben alle Straßen mit gemessener Breite
(STRASSEN in buergersteige_finden.py), Kreisel, Brücken, der Heldweg, der Kirchplatz und Schulstraße 16 bis 20.

Danach strassenbett.py, boden_an_haeusern.py, vordaecher_oeffnen.py, buergersteige_finden.py, maske.mjs, luftbild_putzen.py und die Datei in
src/osm-level.js hochzählen. Ein zweiter Lauf ändert fast nichts mehr.
"""
import json, math, os, sys, time
sys.path.insert(0, os.environ.get('MUCH_TOOLS') or os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import shapely
from PIL import Image
from scipy import sparse
from scipy.sparse.linalg import spsolve
from shapely.geometry import LineString, Point, Polygon, box
from much_holen import E0, GEBIET, MUCH, N0, OSM, Q, utm
from much_bauen import gelaende_lesen, lies, schreib
from buergersteige_finden import STRASSEN, bahn, halb, lauf, strassen

KLEIN = {'residential', 'unclassified', 'service', 'track', 'living_street', 'road'}      # nur hier zählen die grünen Ränder: an großen Straßen täuschen Seitenstreifen und Baumreihen
WEIT, DU = 8.0, 0.25                    # so weit wird gesucht, Raster quer
RUHE, MITTE, SCHRITT = 0.02, 0.06, 0.012            # Kosten je m Versatz, je m neben der gemessenen Mitte und je 25 cm seitlich
D = np.arange(-WEIT, WEIT + 1e-6, DU); K0 = len(D) // 2
U = np.arange(-(WEIT + 6.5), WEIT + 6.5 + 1e-6, DU); M0 = len(U) // 2
FEST = [box(320, -70, 430, 40), box(180, -85, 265, -5), box(-210, 60, -90, 170)]          # Kirchplatz, Villa und Parkbucht, Schulstraße 16 bis 20


def bilder():
    """Luftbild auf 25 cm: Pflanzen (Infrarot, −1 … 1 mal 100), Helligkeit, Gelbstich"""
    x0, z0, x1, z1 = GEBIET; W, H = (x1 - x0) * 4, (z1 - z0) * 4; V, L, C = (np.zeros((H, W), t) for t in ('i1', 'u1', 'i1'))
    for ix in range(math.floor(x0 / 200), math.ceil(x1 / 200)):
        for iz in range(math.floor(z0 / 200), math.ceil(z1 / 200)):
            a, b = (ix * 200 - x0) * 4, (iz * 200 - z0) * 4; sx, sz, ex, ez = max(0, -a), max(0, -b), min(800, W - a), min(800, H - b)
            if ex <= sx or ez <= sz: continue
            ziel, aus = (slice(b + sz, b + ez), slice(a + sx, a + ex)), (slice(sz, ez), slice(sx, ex))
            for ordner in ('infrarot_25cm', 'luftbild_10cm'):
                f = f'{Q}{ordner}/{ix}_{iz}.jpg'
                if not os.path.exists(f): continue
                m = Image.open(f).convert('RGB'); m = np.asarray(m if m.size == (800, 800) else m.resize((800, 800), Image.BOX)).astype('f4'); r, g, bl = m[..., 0], m[..., 1], m[..., 2]
                if ordner[0] == 'i': V[ziel] = np.clip(np.round((r - g) / (r + g + 1) * 100), -127, 127).astype('i1')[aus]
                else: L[ziel] = m.mean(2).astype('u1')[aus]; C[ziel] = np.clip((r - bl) / (r + g + bl + 1) * 400, -127, 127).astype('i1')[aus]
    return V, L, C


def bild(A, x, z, s=4): return A[np.clip(((z - GEBIET[1]) * s).astype(int), 0, A.shape[0] - 1), np.clip(((x - GEBIET[0]) * s).astype(int), 0, A.shape[1] - 1)]


def proben(r, G):
    """Querschnitte einer Straße: g = wie grün (0 … 1), zu = nichts zu sehen, P = Höhe, haus = dort steht eins, fremd = schon auf einer anderen Fahrbahn"""
    s, q, t = lauf(r['l'], 1.0); n = np.stack([-t[:, 1], t[:, 0]], 1); X, Z = q[:, :1] + n[:, :1] * U, q[:, 1:] + n[:, 1:] * U; V, L, C, ND = G['bilder']
    g = np.clip((bild(V, X, Z) / 100 - 0.03) / 0.17, 0, 1); g = np.maximum(g, np.clip((bild(C, X, Z) - 22) / 18, 0, 0.6)); zu = (bild(ND, X, Z, 1) > 2) | (bild(L, X, Z) < 72); g[zu] = 0.4      # beige Äcker gelten halb als grün
    i, k = G['baum'].query(shapely.points(q), predicate='within'); fremd = np.zeros(len(s), bool); fremd[i[np.array([G['ids'][a] != r['id'] for a in k], bool)]] = True
    k, _ = G['haus'].query(shapely.points(np.c_[X.ravel(), Z.ravel()]), predicate='within'); haus = np.zeros(X.size, bool); haus[k] = True
    fest = shapely.contains_xy(G['fest'], q[:, 0], q[:, 1]) | (r['id'] in STRASSEN) | r['kreis'] | (r['name'] == 'Heldweg')
    return dict(r=r, s=s, q=q, n=n, g=g, zu=zu, P=G['hoehe'](X, Z), haus=haus.reshape(X.shape), fremd=fremd, fest=fest)


def quer(e, w, bildkosten):
    """Kosten je Stelle und Versatz für eine w breite Fahrbahn: Unebenheit quer (m), Häuser darunter und, wenn gewünscht, Grün darauf und Grau daneben"""
    ii = np.flatnonzero(np.abs(U) <= w / 2 + (0 if bildkosten else 0.15) + 1e-6) - M0; fl = np.flatnonzero((np.abs(U) > w / 2 + 0.1) & (np.abs(U) <= w / 2 + 0.85)) - M0; um = U[M0 + ii]; su = (um * um).sum(); C = np.zeros((len(e['s']), len(D)))
    for a, d in enumerate(D):
        o = M0 + int(round(d / DU)); p = e['P'][:, o + ii]; m = p.mean(1); st = np.clip((p * um).sum(1) / su, -0.07, 0.07)
        C[:, a] = np.minimum(np.maximum(0, np.abs(p - m[:, None] - st[:, None] * um) - 0.04).mean(1), 0.6) + 0.5 * e['haus'][:, o + ii].any(1)
        if bildkosten: C[:, a] += e['g'][:, o + ii].mean(1) * 0.3 + (1 - e['g'][:, o + fl].mean(1)) * 0.1
    return C


def weg(C, fix, ruhe):
    """Günstigster Versatz je Stelle, höchstens ein Rasterschritt je Meter; fix = {Stelle: Versatz}"""
    m, k = C.shape; A = C + ruhe * np.abs(D); I = np.arange(k); V = np.zeros((m, k), 'i1')
    for i, d in fix.items(): A[i] = 1e6; A[i, min(k - 1, max(0, int(round(d / DU)) + K0))] = 0
    F = A[0]
    for i in range(1, m): X = np.stack([np.r_[1e9, F[:-1]] + SCHRITT, F, np.r_[F[1:], 1e9] + SCHRITT]); j = X.argmin(0); F = X[j, I] + A[i]; V[i] = j - 1
    o = np.zeros(m, int); o[-1] = F.argmin()
    for i in range(m - 1, 0, -1): o[i - 1] = o[i] + V[i][o[i]]
    return o


def raender(e, o):
    """Grüne Kanten links und rechts, gesucht von der Mitte o aus: Abstände in m oder nan"""
    aus = np.full((len(o), 2), np.nan); g = np.where(e['zu'], np.nan, e['g'])
    for i in range(len(o)):
        c = M0 + int(round(D[o[i]] / DU))
        for k, sd in enumerate((-1, 1)):
            j = c + sd * np.arange(0, 23); z = g[i, j[(j >= 0) & (j < len(U))]]
            if len(z) < 6 or np.isnan(z[:4]).any() or (z[:3] > 0.5).any(): continue
            for a in range(3, len(z) - 1):
                if np.isnan(z[a]): break
                if z[a] > 0.5 and z[a + 1] > 0.5: aus[i, k] = (a - 0.5) * DU; break
    return aus


def messen(e):
    """Mitte zwischen den grünen Rändern und Kosten für den endgültigen Weg"""
    r = e['r']; N = len(e['s']); fix = {i: 0.0 for i in np.flatnonzero(e['fest'])}; mitte = np.full(N, np.nan)
    if r['hw'] in KLEIN:
        for o in (np.full(N, K0), weg(quer(e, min(r['w'], 4.0), True) * np.where(e['fremd'], 0.15, 1)[:, None], fix, 0.003)):
            k = raender(e, o); b = k.sum(1); ok = np.isnan(mitte) & (b > 2.2) & (b <= max(r['w'] + 0.8, 5.6)) & ~e['fremd'] & ~e['fest']; mitte[ok] = (D[o] + (k[:, 1] - k[:, 0]) / 2)[ok]
        for i in np.flatnonzero(~np.isnan(mitte)):                      # einzelne Ausreißer weg
            u = mitte[max(0, i - 6):i + 7]; u = u[~np.isnan(u)]
            if len(u) < 4 or abs(np.median(u) - mitte[i]) > 0.6: mitte[i] = np.nan
    C = quer(e, r['w'], False); da = ~np.isnan(mitte); C[da] += MITTE * np.minimum(np.abs(D - mitte[da][:, None]), 1.5) - RUHE * np.abs(D); C[e['fremd']] *= 0.15
    e.update(mitte=mitte, C=C, fix=fix); return e


def glatt(o, fest):
    """Versatz geglättet (wie ein gebogener Stab); fest = {Stelle: Versatz} trifft er genau"""
    n = len(o); y = D[o].astype(float)
    if n < 4: return np.array([fest.get(i, y[i]) for i in range(n)])
    A = sparse.diags([np.ones(n - 2), -2 * np.ones(n - 2), np.ones(n - 2)], [0, 1, 2], shape=(n - 2, n)); g = np.ones(n); z = y.copy()
    for i, d in fest.items(): g[i] = 1e7; z[i] = d
    return spsolve((sparse.diags(g) + 150 * A.T @ A).tocsc(), g * z)


def zurueck(x, z, lat, lon):
    """Spielkoordinaten → Breite und Länge, von einem Punkt in der Nähe aus"""
    for _ in range(3):
        e, n = utm(lat, lon); h = 1e-5; (ea, na), (eo, no) = utm(lat + h, lon), utm(lat, lon + h); a, b, c, d = (ea - e) / h, (eo - e) / h, (na - n) / h, (no - n) / h; de, dn = E0 + x - e, N0 - z - n; det = a * d - b * c
        lat += (d * de - b * dn) / det; lon += (a * dn - c * de) / det
    return round(lat, 7), round(lon, 7)


def main():
    t0 = time.time(); H, T = gelaende_lesen(); H = H.astype('f4')
    from scipy.ndimage import map_coordinates
    S = [r for r in strassen() if r['w'] >= 2.9 and r['l'].length > 3]; B = lies(MUCH + 'buildings.json')['b']; asphalt = [bahn(r) for r in S]
    G = dict(bilder=(*bilder(), np.load(Q + 'ndom.npy').astype('f4')), hoehe=lambda x, z: map_coordinates(H, [z - T['z0'], x - T['x0']], order=1, mode='nearest'), ids=[r['id'] for r in S], baum=shapely.STRtree(asphalt),
             haus=shapely.STRtree([Polygon(np.array(g).reshape(-1, 2)).buffer(0) for b in B if b['fn'].startswith('31001') for g in b['g'] if len(g) >= 6]),
             fest=shapely.union_all(FEST + [Polygon(np.array(b['r']).reshape(-1, 2)).buffer(10) for b in lies(MUCH + 'wasser.json')['bruecken']]))
    print(f'{len(S)} Straßen, Bilder {time.time() - t0:.0f} s', flush=True)
    E = [messen(proben(r, G)) for r in S]; d = lies(OSM); ort = {e['id']: e for e in d['elements'] if e['type'] == 'node'}
    # Knoten: wo liegen sie auf ihrer Straße, und welche gehören mehreren?
    mehr = {}
    for e in d['elements']:
        if e['type'] == 'way': [mehr.setdefault(k, set()).add(e['id']) for k in e['nodes']]
    an = {}
    for e in E:
        p = np.array(e['r']['roh']); c = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = e['s'][-1]; e['k'] = []
        for id, (x, z), a in zip(e['r']['knoten'], p, c / c[-1] * L):                       # nahe der Stelle, an der er nach der Länge liegt
            m = np.abs(e['s'] - a) < 6; j = np.flatnonzero(m); i = int(j[np.hypot(*(e['q'][j] - (x, z)).T).argmin()]); e['k'].append((id, i)); an.setdefault(id, []).append((e, i))
        e['k'][0] = (e['k'][0][0], 0); e['k'][-1] = (e['k'][-1][0], len(e['s']) - 1); e['x'] = glatt(weg(e['C'], e['fix'], RUHE), e['fix'])
    # Kreuzungen: ein gemeinsamer Versatz, der jede Straße dort quer auf ihre Mitte bringt
    V = {}
    for id, L in an.items():
        if len({id_ for id_ in (e['r']['id'] for e, _ in L)}) < 2: continue
        A = np.eye(2) * 0.02; b = np.zeros(2)
        for e, i in L:
            n = e['n'][i]; g = 200.0 if e['fest'][i] else e['r']['w'] ** 2 / 30 * (1 if 0 < i < len(e['s']) - 1 else 0.5); A += g * np.outer(n, n); b += g * n * e['x'][i]
        V[id] = np.linalg.solve(A, b)
    for e in E:
        fix = {i: float(V[k] @ e['n'][i]) for k, i in e['k'] if k in V}; e['kreuz'] = fix; f = e['fix'] | fix; e['x'] = glatt(weg(e['C'], f, RUHE), f)
    # Neue Punkte: Knoten, die mehreren Wegen gehören, wandern mit; dazwischen so viele neue, dass die Linie auf 10 cm stimmt
    neu, n_neu, bewegt, naechste = {}, 0, 0, max(9_000_000_000_000, max(ort) + 1); wege = {e['id']: e for e in d['elements'] if e['type'] == 'way'}
    def setze(id, x, z): k = ort[id]; k['lat'], k['lon'] = zurueck(x, z, k['lat'], k['lon'])
    for e in E:
        Z = e['q'] + e['n'] * e['x'][:, None]; w = wege[e['r']['id']]; alt = w['nodes']; stellen = [(id, i) for id, i in e['k'] if len(mehr[id]) > 1 or i in (0, len(e['s']) - 1)]; aus = []
        for id, i in stellen:
            if id in V: p = np.array(e['r']['roh'][e['r']['knoten'].index(id)]) + V[id]
            else: p = Z[i] if abs(e['x'][i]) > 0.05 else None
            if p is not None and id not in neu: neu[id] = p
        for (a, i), (b, j) in zip(stellen, stellen[1:]):
            aus.append(a); innen = [k for k, u in e['k'] if i < u < j and k not in (a, b)]
            if j <= i or np.abs(e['x'][i:j + 1]).max() < 0.12: aus += innen; continue
            c = LineString(np.r_[[neu[a] if a in neu else Z[i]], Z[i + 3:max(i + 3, j - 2)], [neu[b] if b in neu else Z[j]]]).simplify(0.1).coords[1:-1]; bewegt += j - i      # 3 m Abstand, der Knoten kann auch längs gewandert sein
            for x, z in c: k = {'type': 'node', 'id': naechste, 'lat': ort[a]['lat'], 'lon': ort[a]['lon']}; naechste += 1; ort[k['id']] = k; d['elements'].append(k); setze(k['id'], x, z); aus.append(k['id']); n_neu += 1
        aus.append(stellen[-1][0]); vorn, hinten = alt.index(stellen[0][0]), len(alt) - 1 - alt[::-1].index(stellen[-1][0]); w['nodes'] = alt[:vorn] + aus + alt[hinten + 1:]
    for id, (x, z) in neu.items(): setze(id, x, z)
    benutzt = {k for e in d['elements'] if e['type'] == 'way' for k in e['nodes']}; weg_ = [e for e in d['elements'] if e['type'] == 'node' and e['id'] not in benutzt and e['id'] in mehr]; ohne = {e['id'] for e in weg_}
    d['elements'] = [e for e in d['elements'] if e['type'] != 'node' or e['id'] not in ohne]; schreib(OSM, d)
    im = [np.abs(e['x']) for e in E]; x = np.concatenate(im); vor = np.concatenate([e['C'][:, K0] for e in E if e['r']['hw']]); print(f'{len(x)} m Straße, verschoben:', *(f'{int((x > g).sum())} m um mehr als {g} m,' for g in (0.25, 0.5, 1, 2, 4)), f'{n_neu} neue Punkte, {len(weg_)} alte weg, {len(neu)} gemeinsame verschoben, {time.time() - t0:.0f} s')
    if os.environ.get('MUCH_BILD'): plan(os.environ['MUCH_BILD'], [tuple(map(float, a.split(','))) for a in sys.argv[1:]], E)


def plan(aus, orte, E, R=40, s=8):
    """Lageplan je Stelle: Luftbild, Fahrbahn alt rot, neu (aus der geschriebenen Datei) cyan"""
    from PIL import ImageDraw
    n = 2 * R * s; F = []; neu = [bahn(r) for r in strassen() if r['w'] >= 2.9]
    for cx, cz in orte:
        x0, z0 = cx - R, cz - R; l = Image.new('RGB', (2 * R * 10,) * 2)
        for i in range(math.floor(x0 / 200), math.floor((cx + R) / 200) + 1):
            for j in range(math.floor(z0 / 200), math.floor((cz + R) / 200) + 1):
                f = f'{Q}luftbild_10cm/{i}_{j}.jpg'
                if os.path.exists(f): l.paste(Image.open(f).convert('RGB'), (round((i * 200 - x0) * 10), round((j * 200 - z0) * 10)))
        o = l.resize((n, n), Image.LANCZOS); d = ImageDraw.Draw(o); P = lambda c: [((x - x0) * s, (z - z0) * s) for x, z in c]; fenster = box(x0, z0, cx + R, cz + R)
        for L, farbe in (([bahn(e['r']) for e in E], '#ff2020'), (neu, '#00ffff')):
            for g in L:
                if g.intersects(fenster): [d.line(P(p.exterior.coords), fill=farbe, width=2) for p in getattr(g, 'geoms', [g])]
        d.text((5, 5), f'{cx:.0f},{cz:.0f}', fill='yellow'); F.append(o)
    k = min(3, len(F)); g = Image.new('RGB', (k * (n + 6), math.ceil(len(F) / k) * (n + 6))); [g.paste(b, ((i % k) * (n + 6), (i // k) * (n + 6))) for i, b in enumerate(F)]; g.save(aus, quality=88)


if __name__ == '__main__': main()
