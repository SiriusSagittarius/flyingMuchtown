# Zerlegt Meshy-Dateien, in denen mehrere Gegenstaende stecken (Blender).
#
# Ablauf je Datei:
#   1. importieren (eigene Szene, das offene Blend-File bleibt unberuehrt)
#   2. in lose Teile trennen (zusammenhaengende Netze)
#   3. Teile zu Gegenstaenden zusammenfassen: ueberlappende Kaesten (plus kleiner Rand)
#      gehoeren zusammen - Schrauben, Visier und Magazin haengen am Gehaeuse
#   4. Bericht nach blender/zerschneide-bericht.json (Anteil, Groesse, Punktwolke je Gruppe)
#   5. mit EXPORT = True: jede Gruppe ueber MIN_ANTEIL als eigene .glb nach images/zerschnitten/
#
# In Blender-Konsole: exec(open('C:/Users/adm/Desktop/flying/blender/zerschneide.py').read())
import bpy, bmesh, json, os, math
import numpy as np

ORDNER = r'C:\Users\adm\Desktop\flying'
QUELLE = os.path.join(ORDNER, 'images')
ZIEL = os.path.join(QUELLE, 'zerschnitten')
BERICHT = os.path.join(ORDNER, 'blender', 'zerschneide-bericht.json')
DATEIEN = [
    'Meshy_AI_Firearm_and_Accessories_Display_20260115_texture_remesh_tri.glb',
    'Meshy_AI_Disassembled_Tactical_Shotgun_20261125_texture_remesh_quad.glb',
    'Meshy_AI_Exploded_View_of_a_Wooden_Stock_Rifle_20261126_texture.glb',
    'Meshy_AI_modular_Kolt_20251010_texture.glb',
    'Meshy_AI_DIY_Poké_Launcher_20260511_texture.glb',
]
RAND = globals().get('RAND', 0.004)        # Kaesten, die sich bis auf diesen Abstand (Anteil der Groesse) naehern, gehoeren zusammen
MIN_ANTEIL = globals().get('MIN_ANTEIL', 0.03)
EXPORT = globals().get('EXPORT', False)
NUR = globals().get('NUR', None)           # Liste von Dateinamen, sonst alle


def lose_teile(ob):
    """Eckpunkt-Inseln eines Netzes: Liste von Index-Arrays."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    gesehen = np.zeros(len(bm.verts), bool); inseln = []
    for v in bm.verts:
        if gesehen[v.index]: continue
        stapel = [v]; gesehen[v.index] = True; idx = []
        while stapel:
            a = stapel.pop(); idx.append(a.index)
            for e in a.link_edges:
                b = e.other_vert(a)
                if not gesehen[b.index]:
                    gesehen[b.index] = True; stapel.append(b)
        inseln.append(np.array(idx))
    bm.free()
    return inseln


def gruppiere(kaesten, rand):
    n = len(kaesten); eltern = list(range(n))
    def f(i):
        while eltern[i] != i:
            eltern[i] = eltern[eltern[i]]; i = eltern[i]
        return i
    lo = np.array([k[0] for k in kaesten]) - rand; hi = np.array([k[1] for k in kaesten]) + rand
    reihen = np.argsort(lo[:, 0])
    for a_i in range(n):
        i = reihen[a_i]
        for b_i in range(a_i + 1, n):
            j = reihen[b_i]
            if lo[j, 0] > hi[i, 0]: break
            if np.all(lo[j] <= hi[i]) and np.all(lo[i] <= hi[j]):
                ri, rj = f(i), f(j)
                if ri != rj: eltern[ri] = rj
    g = {}
    for i in range(n): g.setdefault(f(i), []).append(i)
    return list(g.values())


def bearbeite(datei, bericht):
    vorher = bpy.context.window.scene
    sc = bpy.data.scenes.new('_zerschneiden'); bpy.context.window.scene = sc
    eintrag = {'datei': datei}
    try:
        bpy.ops.import_scene.gltf(filepath=os.path.join(QUELLE, datei))
        netze = [o for o in sc.objects if o.type == 'MESH']
        bpy.ops.object.select_all(action='DESELECT')
        for o in netze: o.select_set(True)
        bpy.context.view_layer.objects.active = netze[0]
        if len(netze) > 1: bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.data.transform(ob.matrix_world); ob.matrix_world.identity()
        n = len(ob.data.vertices)
        co = np.empty(n * 3); ob.data.vertices.foreach_get('co', co); co = co.reshape(n, 3)
        inseln = lose_teile(ob)
        groesse = float(np.max(co.max(0) - co.min(0)))
        kaesten = [(co[i].min(0), co[i].max(0)) for i in inseln]
        gruppen = gruppiere(kaesten, RAND * groesse)
        info = []
        for g in gruppen:
            idx = np.concatenate([inseln[i] for i in g])
            p = co[idx]
            info.append({'idx': idx, 'inseln': len(g), 'anteil': len(idx) / n,
                         'min': p.min(0).tolist(), 'max': p.max(0).tolist()})
        info.sort(key=lambda x: -x['anteil'])
        eintrag.update({'eckpunkte': n, 'inseln': len(inseln), 'gruppen': len(gruppen), 'groesse': groesse,
                        'min': co.min(0).tolist(), 'max': co.max(0).tolist(), 'teile': []})
        rng = np.random.default_rng(1)
        for k, g in enumerate(info):
            if g['anteil'] < MIN_ANTEIL and k >= 1: continue
            probe = g['idx'] if len(g['idx']) <= 2500 else rng.choice(g['idx'], 2500, replace=False)
            teil = {'nr': k + 1, 'anteil': round(g['anteil'], 4), 'inseln': g['inseln'],
                    'min': [round(x, 4) for x in g['min']], 'max': [round(x, 4) for x in g['max']],
                    'punkte': np.round(co[probe], 4).tolist()}
            if EXPORT:
                teil['datei'] = exportiere(ob, g['idx'], datei, k + 1)
            eintrag['teile'].append(teil)
        rest = sum(g['anteil'] for g in info if g['anteil'] < MIN_ANTEIL)
        eintrag['restAnteil'] = round(rest, 4)
    except Exception as ex:
        eintrag['fehler'] = '%s: %s' % (type(ex).__name__, ex)
    finally:
        bpy.context.window.scene = vorher
        bpy.data.scenes.remove(sc, do_unlink=True)
        for blk in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images):
            for b in list(blk):
                if b.users == 0: blk.remove(b)
    bericht['dateien'].append(eintrag)


def exportiere(ob, idx, datei, nr):
    """Kopie des Netzes, nur diese Eckpunkte behalten, als .glb (Draco wie die Spielmodelle)."""
    neu = ob.copy(); neu.data = ob.data.copy(); bpy.context.scene.collection.objects.link(neu)
    behalten = np.zeros(len(neu.data.vertices), bool); behalten[idx] = True
    bm = bmesh.new(); bm.from_mesh(neu.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not behalten[v.index]], context='VERTS')
    bm.to_mesh(neu.data); bm.free()
    bpy.ops.object.select_all(action='DESELECT'); neu.select_set(True); bpy.context.view_layer.objects.active = neu
    name = os.path.splitext(datei)[0] + '_teil%d.glb' % nr
    pfad = os.path.join(ZIEL, name)
    bpy.ops.export_scene.gltf(filepath=pfad, export_format='GLB', use_selection=True,
                              export_draco_mesh_compression_enable=True, export_apply=True)
    bpy.data.objects.remove(neu, do_unlink=True)
    return name


bericht = {'rand': RAND, 'minAnteil': MIN_ANTEIL, 'export': EXPORT, 'dateien': []}
os.makedirs(ZIEL, exist_ok=True)
for d in DATEIEN:
    if NUR and d not in NUR: continue
    bearbeite(d, bericht)
with open(BERICHT + '.tmp', 'w', encoding='utf-8') as f:
    json.dump(bericht, f, ensure_ascii=False)
os.replace(BERICHT + '.tmp', BERICHT)
print('Zerschneiden fertig:', BERICHT)
