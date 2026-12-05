# Griff-Messung fuer die Zweihandwaffen (Blender).
#
# Rechnet fuer jede Waffe nach, was das Spiel beim Laden tut:
#   1. autoFitGlb  (src/arsenal.js)       - drehen, auf Zielgroesse bringen, verschieben
#   2. messeSitze  (src/attachments.js)   - Laufachse und Pistolengriff aus den Eckpunkten
# und schreibt das Ergebnis nach blender/griff-messung.json.
#
# Zweck: finden, bei welchen Gewehren die automatische Griffsuche danebenliegt. Nur dort
# braucht die Waffe im Manifest ein "fit": { "griffHinten": ... }.
#
# Die Szene des geoeffneten Blend-Files wird NICHT angefasst: jede Waffe kommt in eine
# eigene Szene, die danach wieder geloescht wird.
#
# In Blender: Scripting -> Text -> Open -> diese Datei -> Run Script.

import bpy, json, math, os, time
import numpy as np

ORDNER   = r'C:\Users\adm\Desktop\flying'
WAFFEN   = os.path.join(ORDNER, 'assets', 'models', 'weapons')
MANIFEST = os.path.join(WAFFEN, 'weapons.json')
BERICHT  = os.path.join(ORDNER, 'blender', 'griff-messung.json')

# weapon-manifest.js, TARGET_LEN
TARGET_LEN = {'pistol': 0.22, 'revolver': 0.25, 'crossbow': 0.62, 'blaster': 0.52,
              'rifle': 0.82, 'assault_rifle': 0.86, 'lmg': 0.95, 'launcher': 1.05, 'shotgun': 0.78}

# attachments.js, REFERENZ.gewehr (Taiga-47)
REF_GEWEHR = {'griffHinten': 0.0642, 'bohrung': 0.1077, 'kimmeZ': -0.1578,
              'kimmeUeberLauf': 0.044, 'eyeRelief': 0.34, 'handZ': -0.255}

BIN = 0.005


def leere_szene(name):
    sc = bpy.data.scenes.new(name)
    bpy.context.window.scene = sc
    return sc


def raeume_auf(sc, vorher):
    bpy.context.window.scene = vorher
    bpy.data.scenes.remove(sc, do_unlink=True)
    for blk in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for b in list(blk):
            if b.users == 0:
                blk.remove(b)


def eckpunkte(sc):
    """Alle Eckpunkte der Szene in Three.js-Koordinaten (y oben, -z nach vorn).

    Blender importiert glTF mit z oben. Zurueck: (bx, bz, -by).
    Zweiter Rueckgabewert ist die Vereinigung der einzelnen Mesh-Kaesten, so wie
    arsenal.js sie bildet (o.geometry.boundingBox mit o.matrixWorld).
    """
    teile, kasten = [], None
    tiefe = bpy.context.evaluated_depsgraph_get()
    for ob in list(sc.objects):
        if ob.type != 'MESH':
            continue
        ev = ob.evaluated_get(tiefe)
        me = ev.to_mesh()
        n = len(me.vertices)
        if n:
            v = np.empty(n * 3, dtype=np.float64)
            me.vertices.foreach_get('co', v)
            v = v.reshape(n, 3)
            M = np.array(ob.matrix_world)
            v = v @ M[:3, :3].T + M[:3, 3]
            v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], axis=1)   # -> three.js
            teile.append(v)
            k = np.stack([v.min(axis=0), v.max(axis=0)])
            kasten = k if kasten is None else np.stack([np.minimum(kasten[0], k[0]),
                                                        np.maximum(kasten[1], k[1])])
        ev.to_mesh_clear()
    if not teile:
        return None, None
    return np.concatenate(teile, axis=0), kasten


def dreh(achse, w):
    c, s = math.cos(w), math.sin(w)
    if achse == 'x':
        return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=np.float64)
    if achse == 'y':
        return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float64)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], dtype=np.float64)


def auto_fit(v, kasten, ziel_len, fit, zweihand=True):
    """autoFitGlb aus src/arsenal.js, auf die Eckpunkte angewandt."""
    lo, hi = kasten
    size = hi - lo
    mid = (hi + lo) / 2.0

    if size[0] >= size[1] and size[0] >= size[2]:
        pre = dreh('y', math.pi / 2)
    elif size[1] > size[0] and size[1] >= size[2]:
        pre = dreh('x', math.pi / 2)
    else:
        pre = np.eye(3)

    longest = max(size) or 1.0
    hoch = size[2] if (size[1] > size[0] and size[1] >= size[2]) else size[1]
    max_hoch = fit.get('maxHoch', 0.175 if zweihand else 0.19)
    scale = min(ziel_len / longest, max_hoch / max(1e-4, hoch)) * fit.get('scale', 1.0)

    w = (v - mid) @ pre.T * scale                     # mittig, gedreht, skaliert
    if fit.get('flipZ', True):
        w = w @ dreh('y', math.pi).T
    for achse, schl in (('x', 'rotX'), ('y', 'rotY'), ('z', 'rotZ')):
        if fit.get(schl):
            w = w @ dreh(achse, fit[schl]).T

    L = longest * scale
    off_z = 0.2 * ziel_len - L / 2 if zweihand else -0.30 * L
    off = fit.get('offset', [0.0, -0.035, off_z])
    w = w + np.array(off, dtype=np.float64)
    return w, scale, L


def messe(v):
    """messeSitze aus src/attachments.js fuer eine Zweihandwaffe."""
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    z_min, z_max = float(z.min()), float(z.max())
    laenge = max(0.05, z_max - z_min)

    # Laufachse aus der vordersten Scheibe
    m = (z <= z_min + 0.04 * laenge) & (np.abs(x) <= 0.03)
    bohrung = float(y[m].mean()) if int(m.sum()) > 20 else None
    if bohrung is None:
        return {'fehler': 'Laufachse nicht gefunden (zu wenig Eckpunkte vorn)'}

    # Unterkanten-Profil in 5-mm-Scheiben, nur der Mittelstreifen
    nb = int(math.ceil(laenge / BIN)) + 1
    unten = np.full(nb, np.inf)
    mm = np.abs(x) < 0.03
    b = np.clip(((z[mm] - z_min) / BIN).astype(int), 0, nb - 1)
    np.minimum.at(unten, b, y[mm])
    # Oberkante im selben Streifen, nur fuer das Silhouetten-Bild
    oben = np.full(nb, -np.inf)
    np.maximum.at(oben, b, y[mm])

    # Ausbuchtungen nach unten, hinter dem vorderen Drittel
    tief = bohrung - 0.06
    abschnitte, start = [], -1
    for i in range(int(nb * 0.33), nb):
        drin = unten[i] < tief
        if drin and start < 0:
            start = i
        if (not drin or i == nb - 1) and start >= 0:
            ende = i if drin else i - 1
            if ende - start >= 3:
                abschnitte.append((start, ende))
            start = -1

    hinten = nb - 1 - round(0.03 / BIN)
    kand = [a for a in abschnitte if a[1] < hinten]        # Kolben faellt weg
    def tiefe(a):
        return bohrung - float(unten[a[0]:a[1] + 1].min())
    if any(tiefe(k) >= 0.085 for k in kand):
        kand = [k for k in kand if tiefe(k) >= 0.085]

    # Unterkanten-Profil mitschreiben: Tiefe unter der Laufachse je 5-mm-Scheibe,
    # dazu der Anteil an der Laenge von der Muendung. Damit laesst sich ein Griff auch
    # dann von Hand finden, wenn die automatische Suche nichts meldet.
    profil = [[round((i + 0.5) * BIN / laenge, 4),
               round(float(bohrung - unten[i]), 4) if np.isfinite(unten[i]) else None]
              for i in range(nb)]
    silhouette = [[round(float(unten[i]), 5) if np.isfinite(unten[i]) else None,
                   round(float(oben[i]), 5) if np.isfinite(oben[i]) else None]
                  for i in range(nb)]

    erg = {'laenge': laenge, 'bohrung': bohrung, 'zMin': z_min, 'zMax': z_max,
           'profil': profil, 'silhouette': silhouette,
           'abschnitte': [{'vorn': z_min + a[0] * BIN, 'hinten': z_min + (a[1] + 1) * BIN,
                           'tiefe': tiefe(a), 'anteil': (z_min + (a[1] + 1) * BIN - z_min) / laenge}
                          for a in abschnitte],
           'kandidaten': len(kand)}
    if kand:
        g0, g1 = kand[-1]
        gh = z_min + (g1 + 1) * BIN
        erg['griffVorn'] = z_min + g0 * BIN
        erg['griffHinten'] = gh
        erg['griffTiefe'] = tiefe(kand[-1])
        erg['griffHintenAnteil'] = (gh - z_min) / laenge
    return erg


def lauf():
    with open(MANIFEST, encoding='utf-8') as f:
        man = json.load(f)
    gewehre = [e for e in man['weapons'] if e.get('hands') != 1]

    vorher = bpy.context.window.scene
    bericht = {'erzeugt': time.strftime('%Y-%m-%d %H:%M'), 'referenz': REF_GEWEHR, 'waffen': []}

    for e in gewehre:
        datei = os.path.join(WAFFEN, e['file'])
        eintrag = {'id': e['id'], 'file': e['file'], 'class': e.get('class'),
                   'versteckt': bool(e.get('versteckt')),
                   'fitVorhanden': e.get('fit', {}).get('griffHinten')}
        sc = leere_szene('_messung_' + e['id'])
        try:
            if not os.path.exists(datei):
                raise RuntimeError('Datei fehlt')
            bpy.ops.import_scene.gltf(filepath=datei)
            v, kasten = eckpunkte(sc)
            if v is None:
                raise RuntimeError('kein Mesh im Modell')
            eintrag['eckpunkte'] = int(len(v))
            ziel = e.get('len') or TARGET_LEN.get(e.get('class')) or 0.85
            fit = dict(e.get('fit') or {})
            fit.pop('griffHinten', None)              # erst ohne Nachhilfe messen
            w, scale, L = auto_fit(v, kasten, ziel, fit, zweihand=True)
            eintrag['zielLaenge'] = ziel
            eintrag['skalierung'] = scale
            eintrag['laengeNachFit'] = L
            eintrag.update(messe(w))
        except Exception as ex:
            eintrag['fehler'] = '%s: %s' % (type(ex).__name__, ex)
        finally:
            raeume_auf(sc, vorher)
        bericht['waffen'].append(eintrag)

    tmp = BERICHT + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(bericht, f, ensure_ascii=False, indent=2)
    os.replace(tmp, BERICHT)
    return BERICHT, len(bericht['waffen'])


pfad, n = lauf()
print('Griff-Messung fertig: %d Waffen -> %s' % (n, pfad))
