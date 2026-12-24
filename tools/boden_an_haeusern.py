#!/usr/bin/env python3
"""
Boden an den Hauswänden in Much glätten → gelaende.bin.

    python tools/boden_an_haeusern.py

Das amtliche Gelände (1-m-Raster) ist unter den Häusern nur geschätzt und dicht davor unruhig, denn dort lagen beim Messen Hecken, Holzstapel
und Dachkanten. Im Spiel wurden daraus Erdbuckel, Keile und Stufen an der Wand und Spitzen an den Hausecken. Zuerst nimmt nadeln() einzelne
Messfehler im freien Gelände weg (eine Erdnadel am Golfplatz, ein Loch hinter der Villa), HAUFEN einen Erdhaufen von Hand, dann vier Schritte:
  0. unterm_dach(): Unter offenen Dächern und Balkonen ist der Boden auch nur geschätzt, oft als Hügel oder Mulde vor der Hauswand. Er geht
     jetzt vom freien Rand glatt bis an die Wand weiter. Er bleibt, wie er war, wenn nur dort eine Tür zum Fußboden passt (tiefer Freisitz).
  1. buckel():  Buckel, die an der Wand entlang höchstens BREIT Meter lang sind, bis auf den Boden daneben abtragen. Böschungen bleiben, denn
     sie fallen nur nach einer Seite. Vor Türen und Toren bleibt der Boden, wenn er dort hinführt: Das ist der Weg zum Haus.
  2. einfahrten(): Vor Garagentoren ist der Boden eben, sonst klafft unter dem Tor ein Keil oder eine Ecke steckt in der Erde.
  3. rand():    Zum Schluss die Rasterpunkte im Haus so hoch setzen, dass der Boden gerade an der Wand entlangläuft. Man sieht sie nicht, aber
     das Raster reicht von ihnen bis vor die Wand.
Nach haeuser_ergaenzen.py, strassen_richten.py, buergersteige_finden.py und strassenbett.py laufen lassen, bis „schon erledigt“ kommt
(beim zweiten Lauf ändern sich noch einzelne Punkte). Danach vordaecher_oeffnen.py, buergersteige_finden.py, maske.mjs und luftbild_putzen.py: Wo der Boden nicht mehr steil ist, wird im Ortskern
gepflastert. Dann MUCH_V, FASSADEN_V, GEH_V, LUFTBILD_V und GRAS_V in src/nrw-level.js hochzählen.
Frei bleiben Schulstraße 16 bis 20, der Kirchplatz und die Villa gegenüber vom Hazal (von Hand gebaut) und der Streifen vor den
Ladenfronten: Das gespeicherte Bild der Fronten (ladenfronten.webp) gilt nur für die Bodenhöhe, bei der es gemalt wurde, sonst malt das
Spiel sie bei jedem Start neu und braucht dafür zwei Sekunden länger. Wo die Fronten sind, steht in LAGE (node
flying_aussortiert/pruef/trockenbau/fronten.mjs schreibt sie aus der gebauten Karte); fehlt die Datei, bleibt der Boden rund um diese
Häuser ganz, wie er ist.
"""
import json, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import shapely
from scipy import ndimage, sparse
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Polygon, box
from much_holen import MUCH, P, Q
from much_bauen import gelaende_lesen, gelaende_schreiben, lies
from fassaden_finden import OFFEN, bei_sven, gruppen
from vordaecher_oeffnen import LASSEN

HAND = [(325, -62, 425, 32), (189, -82, 217, -47), (222, -34, 262, -10)]      # Kirchplatz, Villa, Parkbucht unter Hauptstraße 30
HAUFEN = {(169, -61): -0.36, (169, -60): -0.36, (169, -59): -0.38, (169, -58): -0.42}      # Erdhaufen neben dem Garagentor hinter Hauptstraße 39
LAGE = os.path.join(Q, 'ladenfronten_lage.json')
BREIT = 5.0
VOR = 2.6                   # so weit vor der Wand wird abgetragen, auf dem letzten Meter auslaufend
AB = 0.12                   # kleinere Abweichungen bleiben
HOEHE, ERWARTET = 0.03, 0.15          # rand(): so stark zählen die Höhe 1 m davor und die erwartete Höhe im Haus gegen die Form der Bodenlinie (1)
TUER = 2.6                  # so weit um eine Tür bleibt der Boden, wenn man von ihm zur Tür kommt: höchstens 50 cm darüber, 1,7 m darunter (Treppe)


def laden():
    """Anschriften und Kennungen der Häuser mit gemalter Front"""
    return {k for f in ('much-shops.js', 'much-houses.js') for k in re.findall(r"^  '([^']+)': ?(?:H\()?\{", open(os.path.join(P, 'src', f), encoding='utf-8').read(), re.M)}


def streifen(mit):
    """Boden vor den gemalten Fronten: ein Streifen vor der Wand und alles, was bei den neun Messpunkten des Spiels (0,8 m davor) mitzählt"""
    if not os.path.exists(LAGE): print(LAGE, 'fehlt: der Boden rund um die Ladenhäuser bleibt'); return [q.buffer(VOR) for b in mit for q in flaechen(b)]
    aus = []
    for f in json.load(open(LAGE, encoding='utf-8')):
        (x, z), (nx, nz), w = f['center'], f['normal'], f['width']; l = math.hypot(nx, nz); nx, nz = nx/l, nz/l; tx, tz = nz, -nx; p = lambda u, d: (x+tx*u+nx*d, z+tz*u+nz*d); h = w/2
        aus.append(Polygon([p(-h-0.2, -0.3), p(h+0.2, -0.3), p(h+0.2, VOR), p(-h-0.2, VOR)])); aus.append(LineString([p(-max(0.05, h-0.4), 0.8), p(max(0.05, h-0.4), 0.8)]).buffer(1.6))
    return aus


def flaechen(b): return [q for q in (Polygon([(g[i], g[i+1]) for i in range(0, len(g)-1, 2)]).buffer(0) for g in b['g'] if len(g) >= 6) if q.area > 1]


class Raster:
    def __init__(s):
        H, T = gelaende_lesen(); s.H = H.astype('f8').copy(); s.x0, s.z0 = T['x0'], T['z0']; s.nz, s.nx = s.H.shape
        s.X, s.Z = np.meshgrid(np.arange(s.nx)+s.x0, np.arange(s.nz)+s.z0)
    def in_(s, form): shapely.prepare(form); return shapely.contains_xy(form, s.X.ravel(), s.Z.ravel()).reshape(s.H.shape)
    def hoehe(s, x, z, A=None):
        """wie im Spiel: jedes Rasterfeld aus zwei Dreiecken"""
        A = s.H if A is None else A; x = np.clip(x-s.x0, 0, s.nx-1.001); z = np.clip(z-s.z0, 0, s.nz-1.001); a, b = np.floor(x).astype(int), np.floor(z).astype(int); u, v = x-a, z-b
        return np.where(u+v <= 1, A[b, a]+(A[b, a+1]-A[b, a])*u+(A[b+1, a]-A[b, a])*v, A[b+1, a+1]+(A[b+1, a]-A[b+1, a+1])*(1-u)+(A[b, a+1]-A[b+1, a+1])*(1-v))


def seiten(form, genau=0, ab=0.02):
    """Ränder als Strecken [x, z, x, z], kürzere als ab fallen weg"""
    aus = []
    for q in getattr(form, 'geoms', [form]):
        for r in (q.exterior, *q.interiors): c = np.array((r.simplify(genau) if genau else r).coords); aus.append(np.c_[c[:-1], c[1:]])
    s = np.concatenate(aus); return s[np.hypot(s[:, 2]-s[:, 0], s[:, 3]-s[:, 1]) > ab]


def tueren(B, F):
    """Türen und Tore: Unterkante als Strecke, dazu ihre Höhe"""
    L, Y = [], []
    for b in B:
        e = F['h'].get(b['id'])
        if not e or 'w' not in e: continue
        W = gruppen(b)
        for w in e['w']:
            g = W[w[0]]
            for k in range(1, len(w), 3):
                br, _, art = F['g'][w[k+2]]
                if art not in (2, 3, 4): continue
                p = [((g['u0']+u/100)*g['nz']+g['off']*g['nx'], -(g['u0']+u/100)*g['nx']+g['off']*g['nz']) for u in (w[k], w[k]+br)]; L.append(LineString(p)); Y.append(w[k+1]/100)
    return shapely.STRtree(L), np.array(Y)


def nadeln(R, haus):
    """Einzelne Punkte, die mehr als 40 cm über den höchsten oder unter den tiefsten ihrer acht Nachbarn reichen, bekommen deren mittlere Höhe"""
    um = np.ones((3, 3), bool); um[1, 1] = False; H = R.H; n = 0
    while n < 5:
        m = ((ndimage.minimum_filter(H, footprint=um)-H > 0.4) | (H-ndimage.maximum_filter(H, footprint=um) > 0.4)) & ~ndimage.binary_dilation(haus, iterations=2)
        j, i = np.nonzero(m); ja = (j > 0) & (i > 0) & (j < R.nz-1) & (i < R.nx-1); j, i = j[ja], i[ja]
        if not len(j): break
        neu = [np.median(H[a-1:a+2, b-1:b+2][um]) for a, b in zip(j, i)]
        for a, b, h in zip(j, i, neu): print(f'Messfehler bei ({b+R.x0}, {a+R.z0}): {H[a, b]:.2f} → {h:.2f}'); H[a, b] = h
        n += 1
    return n


def unterm_dach(R, dach, wand):
    """Boden unter offenen Dächern: Jeder Punkt liegt in der Mitte seiner Nachbarn, der freie Rand bleibt, Hauswände zählen nicht. Zurück:
    Funktion für einen Durchgang"""
    ja = dach & ~wand; ja[[0, -1]] = ja[:, [0, -1]] = False; j, i = np.nonzero(ja); nr = np.full(ja.shape, -1); nr[j, i] = np.arange(len(j)); I, J, rand = [], [], []; zahl = np.zeros(len(j))
    for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        y, x = j+a, i+b; k = np.flatnonzero(ja[y, x]); I.append(k); J.append(nr[y[k], x[k]]); k = np.flatnonzero(~ja[y, x] & ~wand[y, x]); rand.append((k, y[k], x[k])); zahl += ~wand[y, x]
    L, n = ndimage.label(ja); offen = np.zeros(n+1, bool); offen[L[j, i][np.concatenate([k for k, _, _ in rand])]] = True; gut = offen[L[j, i]]; zahl[~gut] += 1        # rundum Wand: bleibt
    I, J = np.concatenate(I), np.concatenate(J); m = sparse.csc_matrix((np.r_[zahl, -np.ones(len(I))], (np.r_[np.arange(len(j)), I], np.r_[np.arange(len(j)), J])), (len(j), len(j))); loesen = splu(m).solve
    def durchgang(probe=False):
        r = np.where(gut, 0, R.H[j, i])
        for k, y, x in rand: np.add.at(r, k, R.H[y, x])
        neu = loesen(r); weg = gut & (np.abs(neu-R.H[j, i]) > 0.05)
        if probe: A = R.H.copy(); A[j[weg], i[weg]] = neu[weg]; return A
        R.H[j[weg], i[weg]] = neu[weg]; return bool(weg.any())
    return durchgang


def freisitze(R, daecher, haus, F, neu):
    """Dächer über einer Mulde, zu der auf halber Wandlänge eine Tür des Hauses dahinter passt, zum aufgefüllten Boden aber nicht"""
    G = [(F['h'][b['id']]['f'], q) for b in haus if 'f' in F['h'].get(b['id'], {}) for q in flaechen(b)]; baum = shapely.STRtree([q for _, q in G]); aus = []
    for q in daecher:
        r = q.exterior; s = np.arange(0.25, r.length, 0.5); P = shapely.get_coordinates(shapely.line_interpolate_point(r, s)); v = shapely.get_coordinates(shapely.line_interpolate_point(r, s+0.05))-P; n = np.c_[v[:, 1], -v[:, 0]]/np.hypot(*v.T)[:, None]
        n[~shapely.contains_xy(q, *(P+n*0.1).T)] *= -1; shapely.prepare(q)
        for k in baum.query(q, predicate='dwithin', distance=0.25):
            (f0, hs), h = G[k]; da = shapely.dwithin(shapely.points(P), h, 0.25); x, z = (P+n*0.4)[da].T
            passt = lambda A: np.mean([(np.abs((f0+m*hs)/100-R.hoehe(x, z, A)-0.375) < 0.725) for m in range(-2, 7)], 1).max() >= 0.5      # Tür 35 cm unter bis 1,1 m über dem Boden
            if da.any() and np.median(R.hoehe(x, z, neu)-R.hoehe(x, z)) > 0.05 and passt(R.H) and not passt(neu): aus.append(q); break
    return aus


def einfahrten(R, B, F, frei):
    """1 m vor dem Tor liegt der Boden auf der Höhe der Unterkante, danach darf er je Meter um 40 cm steigen oder fallen. Dicht neben dem Tor
    darf eine Böschung stehen, aber nicht vor dem Tor. Zurück: Funktion für einen Durchgang"""
    J, I, soll, luft = [], [], [], []
    for b in B:
        e = F['h'].get(b['id'])
        if not e or 'w' not in e: continue
        W = gruppen(b)
        for w in e['w']:
            g = W[w[0]]; nx, nz = g['nx'], g['nz']
            for k in range(1, len(w), 3):
                br, _, art = F['g'][w[k+2]]
                if art != 4: continue
                u0 = g['u0']+w[k]/100; u1 = u0+br/100; h = w[k+1]/100-0.03; m = (u0+u1)/2; x, z = m*nz+g['off']*nx, -m*nx+g['off']*nz
                if abs(np.median(R.hoehe(*[np.array([v*nz+(g['off']+0.4)*nx if q == 0 else -v*nx+(g['off']+0.4)*nz for v in np.linspace(u0+0.1, u1-0.1, 5)]) for q in (0, 1)]))-h) > 0.5: continue
                X, Z = np.meshgrid(np.arange(math.floor(x-7), math.ceil(x+7)+1), np.arange(math.floor(z-7), math.ceil(z+7)+1)); X, Z = X.ravel(), Z.ravel(); u = X*nz-Z*nx; d = X*nx+Z*nz-g['off']; seit = np.maximum(u0-u, u-u1)
                ok = (d > 0) & (d < 3) & (seit < 1); ok &= frei[np.clip(Z-R.z0, 0, R.nz-1), np.clip(X-R.x0, 0, R.nx-1)]
                a = 0.4*np.maximum(0, d-1)+np.where(seit > 0.35, 0.25+(seit-0.35)*1.5, 0); J += list(Z[ok]-R.z0); I += list(X[ok]-R.x0); soll += [h]*int(ok.sum()); luft += list(a[ok])
    # Ein Punkt vor zwei Toren gehört zu dem, das es genauer nimmt
    o = np.argsort(np.array(luft), kind='stable')[::-1]; Z = np.full(R.H.shape, np.nan); A = np.zeros(R.H.shape); j, i = np.array(J)[o], np.array(I)[o]; Z[j, i] = np.array(soll)[o]; A[j, i] = np.array(luft)[o]; j, i = np.nonzero(~np.isnan(Z)); s, a = Z[j, i], A[j, i]
    def durchgang():
        neu = np.clip(R.H[j, i], s-a, s+a); ja = np.abs(neu-R.H[j, i]) > 0.03; R.H[j[ja], i[ja]] = neu[ja]; return bool(ja.any())
    return durchgang


def buckel(R, alle, frei, tueren, neutral):
    """Öffnen entlang der Wand: Jeder Punkt kommt so tief, dass er auf einem 5 m langen waagerechten Stück liegt, das nirgends aus dem Boden
    ragt. Zurück: Funktion für einen Durchgang, sie meldet, ob sich etwas geändert hat"""
    s = seiten(alle, 0.15, 1.2); j, i = np.nonzero(frei); (a, k), d = shapely.STRtree(shapely.linestrings(s.reshape(-1, 2, 2))).query_nearest(shapely.points(i+R.x0, j+R.z0), max_distance=VOR, return_distance=True, all_matches=False)
    j, i, s = j[a], i[a], s[k]; l = np.hypot(s[:, 2]-s[:, 0], s[:, 3]-s[:, 1]); tx, tz = (s[:, 2]-s[:, 0])/l, (s[:, 3]-s[:, 1])/l
    baum, Y = tueren; pk, tk = baum.query(shapely.points(i+R.x0, j+R.z0), predicate='dwithin', distance=TUER); weg_zur_tuer = np.zeros(len(j), bool); hoch = Y[tk]-R.H[j[pk], i[pk]]; weg_zur_tuer[pk[(hoch > -0.5) & (hoch < 1.7)]] = True
    da = ~weg_zur_tuer; j, i, d, tx, tz = j[da], i[da], d[da], tx[da], tz[da]
    n = round(BREIT/2/0.5); S = np.arange(-2*n, 2*n+1)*0.5; m = 2*n; X = (i+R.x0)[:, None]+tx[:, None]*S; Z = (j+R.z0)[:, None]+tz[:, None]*S
    offen = ~shapely.contains_xy(alle, X.ravel(), Z.ravel()).reshape(X.shape); offen[:, m] = True      # hinter dem ersten Haus auf der Linie zählt nichts mehr
    offen = np.concatenate([np.cumprod(offen[:, m::-1], 1)[:, :0:-1], np.cumprod(offen[:, m:], 1)], 1).astype(bool); fern = np.clip(VOR-d, 0, 1); X, Z, form = X.ravel(), Z.ravel(), X.shape
    def durchgang():
        h = np.where(offen, R.hoehe(X, Z, neutral(R.H)).reshape(form), np.inf); soll = np.max([h[:, max(0, m+c-n):m+c+n+1].min(1) for c in range(-n, n+1)], 0)
        weg = np.maximum(0, R.H[j, i]-soll)*fern; weg[weg < AB] = 0; R.H[j, i] -= weg; return bool(weg.any())
    return durchgang


def oeffnungen(B, F):
    """Alle Fenster, Türen und Tore: [Art, Unterkante, je fünf Punkte davor bei 25 cm]"""
    geb = {b['id']: b for b in B}; W = {}; art, y, X, Z = [], [], [], []
    for id, liste in [(k, e['w']) for k, e in F['h'].items() if 'w' in e]+[(q[0], [q[1:]]) for e in F['d'].values() if isinstance(e, dict) for q in e.get('w', [])]:
        if id not in geb: continue
        if id not in W: W[id] = gruppen(geb[id])
        for w in liste:
            g = W[id][w[0]]; nx, nz, d = g['nx'], g['nz'], g['off']+0.25
            for k in range(1, len(w)-2, 3):
                br, _, a = F['g'][w[k+2]]; u = g['u0']+w[k]/100+np.linspace(0.05, br/100-0.05, 5); art.append(a); y.append(w[k+1]/100); X.append(u*nz+d*nx); Z.append(d*nz-u*nx)
    return np.array(art), np.array(y), np.array(X), np.array(Z)


def rand(R, fest, alle, frei, offen):
    """Bodenlinie an der Wand: Sie soll dieselbe Form haben wie der Boden 1 m davor und höchstens sanft höher oder tiefer liegen. Dafür
    verschieben sich nur Punkte im Haus bis 1,5 m hinter der Wand, alle Wände in einem Ausgleich nach kleinsten Quadraten. Vor Toren liegt der
    Boden auf der Schwelle, vor Fenstern und Türen nie darüber. Zurück: wie viele Punkte sich bewegt haben"""
    s = seiten(fest, 0.02, 0.3); drin = R.in_(fest); j, i = np.nonzero(frei & drin); k = shapely.STRtree(shapely.linestrings(s.reshape(-1, 2, 2))).query_nearest(shapely.points(i+R.x0, j+R.z0), max_distance=1.5, all_matches=False)
    j, i, kante = j[k[0]], i[k[0]], k[1]; nr = np.full(R.H.shape, -1); n = len(j); nr[j, i] = np.arange(n)
    l = np.hypot(s[:, 2]-s[:, 0], s[:, 3]-s[:, 1]); m = np.maximum(2, np.ceil(l/0.25)).astype(int); w = np.repeat(np.arange(len(s)), m); q = np.arange(len(w))-np.repeat(np.cumsum(m)-m, m); u = (q+0.5)/m[w]
    x, z = s[w, 0]+(s[w, 2]-s[w, 0])*u, s[w, 1]+(s[w, 3]-s[w, 1])*u; nx, nz = (s[w, 3]-s[w, 1])/l[w], -(s[w, 2]-s[w, 0])/l[w]; um = np.where(shapely.contains_xy(fest, x+nx*0.03, z+nz*0.03), -1, 1); nx, nz = nx*um, nz*um; shapely.prepare(alle)
    platz = lambda a: ~shapely.contains_xy(alle, x+nx*a, z+nz*a)
    da = platz(0.12) & platz(0.3) & platz(0.5); weit = np.where(platz(1.0) & platz(0.75), 1.0, 0.5); zwei = platz(2.0) & platz(1.5) & (weit == 1)
    def matrix(X, Z):
        """Höhe an den Orten als Summe aus je drei Rasterpunkten, wie in hoehe()"""
        X, Z = np.clip(X-R.x0, 0, R.nx-1.001), np.clip(Z-R.z0, 0, R.nz-1.001); I, J = np.floor(X).astype(int), np.floor(Z).astype(int); f, g = X-I, Z-J; o = f+g <= 1; c = np.arange(len(X))
        spalte = [np.where(o, J, J+1)*R.nx+np.where(o, I, I+1), np.where(o, J, J+1)*R.nx+np.where(o, I+1, I), np.where(o, J+1, J)*R.nx+np.where(o, I, I+1)]
        return sparse.csr_matrix((np.concatenate([np.abs(1-f-g), np.where(o, f, 1-f), np.where(o, g, 1-g)]), (np.r_[c, c, c], np.concatenate(spalte))), (len(X), R.H.size))
    q = s[kante]; vx, vz = q[:, 2]-q[:, 0], q[:, 3]-q[:, 1]; lq = np.hypot(vx, vz); tq = np.clip(((i+R.x0-q[:, 0])*vx+(j+R.z0-q[:, 1])*vz)/lq/lq, 0, 1); fx, fz = q[:, 0]+vx*tq, q[:, 1]+vz*tq; mx, mz = vz/lq, -vx/lq; um = np.where(shapely.contains_xy(fest, fx+mx*0.03, fz+mz*0.03), -1, 1); mx, mz = mx*um, mz*um
    frei_vor = ~shapely.contains_xy(alle, fx+mx, fz+mz) & ~shapely.contains_xy(alle, fx+mx*0.5, fz+mz*0.5); az, ax = np.nonzero(~drin); _, kn = cKDTree(np.c_[ax, az]).query(np.c_[i, j]); aussen = R.H[az[kn], ax[kn]]
    art, y, X, Z = offen; tor = art == 4; O = matrix(X.ravel(), Z.ravel()); grenze = np.repeat(np.where(tor, y-0.02, y-0.04), 5); ist_tor = np.repeat(tor, 5)
    # Unbekannte: Höhen der Punkte im Haus. D: Form der Bodenlinie, G: ihre Höhe, L: Nachbarn ähnlich, E: nah an der erwarteten Höhe, C: Öffnungen
    ort = j*R.nx+i; P = matrix(x+nx*0.12, z+nz*0.12); W, V = P[:, ort], O[:, ort]; fest_ = nr.ravel() < 0; hat = np.asarray(V.sum(1)).ravel() > 0.05
    paar = np.flatnonzero((w[1:] == w[:-1]) & da[1:] & da[:-1]); D = sparse.csr_matrix((np.r_[np.ones(len(paar)), -np.ones(len(paar))], (np.r_[np.arange(len(paar)), np.arange(len(paar))], np.r_[paar+1, paar])), (len(paar), len(x)))
    G = sparse.diags(da.astype(float)*HOEHE**0.5); rechts, unten = nr[j, np.minimum(i+1, R.nx-1)], nr[np.minimum(j+1, R.nz-1), i]; v = np.concatenate([np.c_[np.arange(n), rechts][rechts >= 0], np.c_[np.arange(n), unten][unten >= 0]]); L = sparse.csr_matrix((np.r_[np.ones(len(v)), -np.ones(len(v))]*0.05, (np.r_[np.arange(len(v)), np.arange(len(v))], np.r_[v[:, 0], v[:, 1]])), (len(v), n)); E = sparse.identity(n)*ERWARTET
    H = R.H.copy(); aktiv = ist_tor & hat & (np.abs(O@R.H.ravel()-grenze) < 0.4)
    for _ in range(8):
        C = sparse.diags(aktiv.astype(float)); M = sparse.vstack([D@W, G@W, L, E, C@V]).tocsc()
        f1 = R.hoehe(x+nx*weit, z+nz*weit, H); g = np.where(zwei, np.clip(f1-R.hoehe(x+nx*2, z+nz*2, H), -0.25, 0.25)*0.45, 0); bekannt = np.where(fest_, H.ravel(), 0); r = f1+g-P@bekannt
        e = R.hoehe(fx+mx, fz+mz, H); soll = np.where(frei_vor, e+np.clip(e-R.hoehe(fx+mx*2, fz+mz*2, H), -0.25, 0.25)*0.45, aussen)
        H[j, i] = splu((M.T@M).tocsc()).solve(M.T@np.concatenate([D@r, G@r, np.zeros(len(v)), ERWARTET*soll, C@(grenze-O@bekannt)]))
        aktiv |= hat & ~ist_tor & (O@H.ravel() > grenze+0.02) & (O@H.ravel() > O@R.H.ravel()+0.02)
    ja = np.abs(H[j, i]-R.H[j, i]) > 0.03; R.H[j[ja], i[ja]] = H[j[ja], i[ja]]; return int(ja.sum())


def main():
    R = Raster(); B = lies(MUCH+'buildings.json')['b']; F = lies(MUCH+'fassaden.json')
    haus = [b for b in B if b['fn'].startswith('31001') and b['id'] not in F['d']]; fest = shapely.union_all([q for b in haus for q in flaechen(b)])
    andere = shapely.union_all([q for b in B if not b['fn'].startswith('31001') or b['id'] in F['d'] for q in flaechen(b)]); alle = shapely.union_all([fest, andere])
    L = laden(); mit = [b for b in B if b.get('addr') in L or 'id:'+b['id'] in L]; print(len(mit), 'Häuser mit Ladenfront bleiben')
    hand = shapely.union_all([box(*k) for k in HAND]+[q.buffer(6) for b in B if bei_sven(b) for q in flaechen(b)]+streifen(mit)); tabu = R.in_(hand); im_haus = R.in_(alle)
    offen = {b['id'] for b in B if b['fn'] in OFFEN and b['id'] not in LASSEN and not bei_sven(b)}; dach, wand = (R.in_(shapely.union_all([q for b in B if (b['id'] in offen) == w for q in flaechen(b)])) for w in (True, False))
    H = R.H.copy(); fehler = nadeln(R, im_haus)
    for (x, z), h in HAUFEN.items(): R.H[z-R.z0, x-R.x0] = min(h, R.H[z-R.z0, x-R.x0])
    ruhe = tabu | R.in_(shapely.union_all([q.buffer(VOR) for b in mit for q in flaechen(b)])); unten = unterm_dach(R, dach & ~ruhe, wand)
    tief = freisitze(R, [q for b in B if b['id'] in offen for q in flaechen(b)], haus, F, unten(True)); print(len(offen), 'offene Dächer,', len(tief), 'tiefe Freisitze bleiben')
    if tief: unten = unterm_dach(R, dach & ~ruhe & ~R.in_(shapely.union_all(tief)), wand)
    drin = R.in_(fest); jd, id_ = np.nonzero(drin); aj, ai = np.nonzero(~drin); _, k = cKDTree(np.c_[ai, aj]).query(np.c_[id_, jd]); aj, ai = aj[k], ai[k]
    def neutral(A): A = A.copy(); A[jd, id_] = A[aj, ai]; return A          # im Haus gilt die Höhe vom nächsten Punkt draußen
    schritte = unten, buckel(R, alle, ~im_haus & ~tabu, tueren(haus, F), neutral), einfahrten(R, haus, F, ~im_haus & ~tabu); n = 0
    while n < 30 and any([f() for f in schritte]): n += 1          # abwechselnd, bis nichts mehr passiert
    print('Bodenlinie an den Wänden:', rand(R, fest, alle, ~tabu & ~R.in_(andere), oeffnungen(B, F)), 'Punkte im Haus verschoben')
    weg = np.where(im_haus, 0, H-R.H); print(n, 'Durchgänge; abgetragen:', *(f'{(weg > g).sum()} Punkte über {g} m,' for g in (0.12, 0.3, 0.6, 1)), 'aufgefüllt:', int((weg < -0.03).sum()), 'Punkte, unter Dächern angepasst:', int((dach & ~wand & (np.abs(R.H-H) > 0.03)).sum()), 'und im Haus:', int((wand & (R.H != H)).sum()))
    if not fehler and (R.H != H).sum() < 200 and np.abs(R.H-H).max() < 0.25: print('schon erledigt, nichts geändert'); return        # nur das Runden auf Zentimeter
    gelaende_schreiben(R.H)


if __name__ == '__main__': main()
