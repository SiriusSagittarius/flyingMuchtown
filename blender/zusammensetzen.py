# Setzt eine Explosionsansicht wieder zu einer Waffe zusammen (Blender).
# Gruppen wie in zerschneide.py (gleicher RAND), dann jede Gruppe um ihren Versatz schieben
# und alles als EINE .glb nach images/zusammengesetzt/ schreiben.
# Versatz in Blender-Koordinaten (x lang, y quer, z hoch), Meter wie in der Quelldatei,
# ermittelt am Seiten- und Draufsicht-Plot der Teile (05.12.2026).
import bpy, bmesh, os
import numpy as np
exec(open(r'C:\Users\adm\Desktop\flying\blender\zerschneide.py', encoding='utf-8').read().split('bericht = {')[0])

AUFTRAG = {
    'Meshy_AI_Exploded_View_of_a_Wooden_Stock_Rifle_20261126_texture.glb': {
        # Teil 1 Gehaeuse mit Lauf bleibt stehen
        2: (0.062, -0.01, 0.28),     # Schaft: Vorderflaeche an die Gehaeuse-Rueckseite, oben buendig
        3: (0.0, 0.0, -0.079),       # Schiene/Visier: auf das Gehaeuse
        4: (0.165, -0.005, 0.11),    # Magazin: in den Schacht
    },
}
ZIEL2 = os.path.join(QUELLE, 'zusammengesetzt')
os.makedirs(ZIEL2, exist_ok=True)

for datei, versatz in AUFTRAG.items():
    vorher = bpy.context.window.scene
    sc = bpy.data.scenes.new('_zusammen'); bpy.context.window.scene = sc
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
        gruppen = gruppiere([(co[i].min(0), co[i].max(0)) for i in inseln], RAND * groesse)
        gr = sorted([np.concatenate([inseln[i] for i in g]) for g in gruppen], key=lambda x: -len(x))
        for nr, d in versatz.items():
            co[gr[nr - 1]] += np.array(d)
        ob.data.vertices.foreach_set('co', co.ravel()); ob.data.update()
        name = os.path.splitext(datei)[0] + '_ganz.glb'
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(ZIEL2, name), export_format='GLB', use_selection=True,
                                  export_draco_mesh_compression_enable=True, export_apply=True)
        print('zusammengesetzt:', name)
    finally:
        bpy.context.window.scene = vorher
        bpy.data.scenes.remove(sc, do_unlink=True)
        for blk in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images):
            for b in list(blk):
                if b.users == 0: blk.remove(b)
