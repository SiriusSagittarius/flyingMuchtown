"""
Rendert ein 6-Sekunden-3D-Intro-Video (assets/intro.mp4) für Flying Much
direkt aus den echten Much-Daten (terrain.bin, dop_near/far.jpg, buildings.json,
St.-Martinus-Turm, SoldierBesen.glb, ferrari.glb & CommonTree_1).

Aufruf:
  blender --background --python tools/build_intro_video.py -- --preview-frames 55,125
  blender --background --python tools/build_intro_video.py
"""
import json
import math
import os
import subprocess
import sys
import struct
import bpy
import bmesh
from mathutils import Euler, Vector, geometry

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
# Das Intro zeigt die erste, kleine Much-Karte (bis 23.12.2026); ihre Dateien liegen seit der großen Karte bei den Originalen
NRW_DIR = os.path.join(ROOT, '..', 'flying_aussortiert', 'stand_vor_grosser_karte_2026-12-23', 'assets', 'nrw', 'much')
OUT_MP4 = os.path.join(ROOT, 'assets', 'intro.mp4')
FRAMES_DIR = os.path.join(os.path.dirname(__file__), '_intro_frames')

# Three.js (x, y_up, z_south) -> Blender (x, -z_south, y_up)
to_bl = lambda x, y, z: Vector((x, -z, y))

FPS = 24
TOTAL_FRAMES = 144  # 6,0 s Intro


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    opts = {'previews': [], 'out_dir': None}
    i = 0
    while i < len(argv):
        if argv[i] == '--preview-frames' and i + 1 < len(argv):
            opts['previews'] = [int(x) for x in argv[i + 1].split(',') if x.strip()]
            i += 2
        elif argv[i] == '--preview-dir' and i + 1 < len(argv):
            opts['out_dir'] = argv[i + 1]
            i += 2
        else:
            i += 1
    return opts


def load_much_data():
    with open(os.path.join(NRW_DIR, 'meta.json'), 'r', encoding='utf-8') as f:
        meta = json.load(f)
    with open(os.path.join(NRW_DIR, 'buildings.json'), 'r', encoding='utf-8') as f:
        buildings = json.load(f)['b']
    with open(os.path.join(NRW_DIR, 'terrain.bin'), 'rb') as f:
        raw = f.read()
    q = struct.unpack(f'<{len(raw) // 2}H', raw)
    return meta, buildings, q


def make_terrain_sampler(meta, q):
    T = meta['terrain']
    n, half, hmin, sc = T['n'], T['half'], T['hmin'], T['scale']

    def height_at(tx, tz):
        gx = max(0.0, min(n - 1.001, tx + half))
        gz = max(0.0, min(n - 1.001, tz + half))
        ix, iz = int(gx), int(gz)
        fx, fz = gx - ix, gz - iz
        i = iz * n + ix
        return hmin + sc * (
            (q[i] * (1.0 - fx) + q[i + 1] * fx) * (1.0 - fz)
            + (q[i + n] * (1.0 - fx) + q[i + n + 1] * fx) * fz
        )

    return height_at


def make_roof_sampler(buildings):
    boxes = []
    for b in buildings:
        g_list = b.get('g') or []
        if not g_list:
            continue
        xs = g_list[0][0::2]
        zs = g_list[0][1::2]
        boxes.append((min(xs), max(xs), min(zs), max(zs), float(b.get('y1', 0))))

    def max_roof_near(tx, tz, pad=16.0):
        best = -999.0
        for minx, maxx, minz, maxz, y1 in boxes:
            if minx - pad <= tx <= maxx + pad and minz - pad <= tz <= maxz + pad:
                if y1 > best:
                    best = y1
        return best

    return max_roof_near


def make_dop_material(name, img_path):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = 0.82
    img = bpy.data.images.load(img_path, check_existing=True)
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.extension = 'EXTEND'
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat


def build_terrain_mesh(height_at):
    step = 4
    r_max = 680
    near_dh = 512
    far_dh = 720
    xs = list(range(-r_max, r_max + 1, step))
    zs = list(range(-r_max, r_max + 1, step))
    cols, rows = len(xs), len(zs)

    mesh = bpy.data.meshes.new('MuchTerrainMesh')
    bm = bmesh.new()
    verts = [[None] * cols for _ in range(rows)]
    for j, tz in enumerate(zs):
        for i, tx in enumerate(xs):
            ty = height_at(tx, tz)
            verts[j][i] = bm.verts.new(to_bl(tx, ty, tz))

    uv_layer = bm.loops.layers.uv.new('UVMap')
    for j in range(rows - 1):
        for i in range(cols - 1):
            tx0, tz0 = xs[i], zs[j]
            tx1, tz1 = xs[i + 1], zs[j + 1]
            in_near = (
                abs(tx0) <= near_dh and abs(tx1) <= near_dh
                and abs(tz0) <= near_dh and abs(tz1) <= near_dh
            )
            dh = near_dh if in_near else far_dh
            v00 = verts[j][i]
            v10 = verts[j][i + 1]
            v11 = verts[j + 1][i + 1]
            v01 = verts[j + 1][i]
            f = bm.faces.new((v00, v01, v11, v10))
            f.smooth = True
            f.material_index = 0 if in_near else 1
            coords = [(tx0, tz0), (tx0, tz1), (tx1, tz1), (tx1, tz0)]
            for loop, (cx, cz) in zip(f.loops, coords):
                loop[uv_layer].uv = ((cx + dh) / (2 * dh), 1.0 - (cz + dh) / (2 * dh))

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new('MuchTerrain', mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(make_dop_material('DOP_Near', os.path.join(NRW_DIR, 'dop_near.jpg')))
    obj.data.materials.append(make_dop_material('DOP_Far', os.path.join(NRW_DIR, 'dop_far.jpg')))
    return obj


def build_wall_material():
    # Bergischer Putz + prozedurale Fenster-Raster (dunkelblaue Spiegelung & warmes Innenlicht)
    mat = bpy.data.materials.new('MuchWalls')
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = 0.72

    vcol = nt.nodes.new('ShaderNodeVertexColor')
    vcol.layer_name = 'WallCol'

    geom = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geom.outputs['Position'], sep.inputs['Vector'])

    # Horizontalmaß aus X+Y (schräg zu Wänden passt grob für beide Richtungen), vertikal aus Z
    add_xy = nt.nodes.new('ShaderNodeMath')
    add_xy.operation = 'ADD'
    nt.links.new(sep.outputs['X'], add_xy.inputs[0])
    nt.links.new(sep.outputs['Y'], add_xy.inputs[1])

    brick = nt.nodes.new('ShaderNodeTexBrick')
    brick.offset = 0.0
    brick.inputs['Scale'].default_value = 1.0
    brick.inputs['Mortar Size'].default_value = 0.68
    brick.inputs['Mortar Smooth'].default_value = 0.03
    brick.inputs['Brick Width'].default_value = 2.0
    brick.inputs['Row Height'].default_value = 2.9
    brick.inputs['Color1'].default_value = (1.0, 0.72, 0.34, 1.0)   # warmes Fenster
    brick.inputs['Color2'].default_value = (0.05, 0.08, 0.13, 1.0)  # dunkles Fensterglas
    brick.inputs['Mortar'].default_value = (0.0, 0.0, 0.0, 1.0)     # Wandbereich

    comb = nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(add_xy.outputs['Value'], comb.inputs['X'])
    nt.links.new(sep.outputs['Z'], comb.inputs['Y'])
    nt.links.new(comb.outputs['Vector'], brick.inputs['Vector'])

    # Fac == 0 → Brick/Fenster, Fac == 1 → Mörtel/Wandputz
    mix_col = nt.nodes.new('ShaderNodeMix')
    mix_col.data_type = 'RGBA'
    nt.links.new(brick.outputs['Fac'], mix_col.inputs['Factor'])
    nt.links.new(brick.outputs['Color'], mix_col.inputs['A'])
    nt.links.new(vcol.outputs['Color'], mix_col.inputs['B'])
    nt.links.new(mix_col.outputs['Result'], bsdf.inputs['Base Color'])

    # Dezentes warmes Fensterleuchten (nur bei den hellen Fenstern)
    sep_win = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(brick.outputs['Color'], sep_win.inputs['Color'])
    gt = nt.nodes.new('ShaderNodeMath')
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = 0.55
    nt.links.new(sep_win.outputs['Red'], gt.inputs[0])

    inv_fac = nt.nodes.new('ShaderNodeMath')
    inv_fac.operation = 'SUBTRACT'
    inv_fac.inputs[0].default_value = 1.0
    nt.links.new(brick.outputs['Fac'], inv_fac.inputs[1])

    win_glow = nt.nodes.new('ShaderNodeMath')
    win_glow.operation = 'MULTIPLY'
    nt.links.new(gt.outputs['Value'], win_glow.inputs[0])
    nt.links.new(inv_fac.outputs['Value'], win_glow.inputs[1])

    glow_mul = nt.nodes.new('ShaderNodeMath')
    glow_mul.operation = 'MULTIPLY'
    glow_mul.inputs[1].default_value = 0.65
    nt.links.new(win_glow.outputs['Value'], glow_mul.inputs[0])

    if 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (1.0, 0.72, 0.34, 1.0)
        nt.links.new(glow_mul.outputs['Value'], bsdf.inputs['Emission Strength'])

    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat


def build_slate_material():
    mat = bpy.data.materials.new('SlateTower')
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (0.08, 0.09, 0.12, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.82
    return mat


def build_buildings(buildings, height_at):
    wall_bm = bmesh.new()
    roof_bm = bmesh.new()
    vcol_layer = wall_bm.loops.layers.color.new('WallCol')
    uv_layer = roof_bm.loops.layers.uv.new('UVMap')
    near_dh = 512.0

    plaster_cols = [
        (0.92, 0.89, 0.84, 1.0),
        (0.95, 0.93, 0.88, 1.0),
        (0.86, 0.81, 0.72, 1.0),
        (0.84, 0.85, 0.84, 1.0),
        (0.24, 0.25, 0.28, 1.0),
    ]

    for idx, b in enumerate(buildings):
        g_list = b.get('g') or []
        if not g_list:
            continue
        cx = sum(g_list[0][0::2]) / max(1, len(g_list[0]) // 2)
        cz = sum(g_list[0][1::2]) / max(1, len(g_list[0]) // 2)
        if abs(cx) > 650 or abs(cz) > 650:
            continue

        seed = sum(ord(c) for c in str(b.get('id', idx)))
        col = plaster_cols[seed % len(plaster_cols)]
        is_church = (365 < cx < 415 and -40 < cz < 0 and (b.get('y1', 0) - b.get('y0', 0)) > 11)
        if is_church:
            col = (0.83, 0.52, 0.43, 1.0)

        for poly in b.get('w', []):
            n = len(poly) // 3
            if n < 3:
                continue
            bverts = [wall_bm.verts.new(to_bl(poly[k * 3], poly[k * 3 + 1], poly[k * 3 + 2])) for k in range(n)]
            try:
                f = wall_bm.faces.new(bverts)
                for lp in f.loops:
                    lp[vcol_layer] = col
            except ValueError:
                pass

        for poly in b.get('r', []):
            n = len(poly) // 3
            if n < 3:
                continue
            pts3 = [to_bl(poly[k * 3], poly[k * 3 + 1], poly[k * 3 + 2]) for k in range(n)]
            if n <= 4:
                rverts = [roof_bm.verts.new(p) for p in pts3]
                try:
                    f = roof_bm.faces.new(rverts)
                    for lp in f.loops:
                        v = lp.vert.co
                        lp[uv_layer].uv = ((v.x + near_dh) / (2 * near_dh), 1.0 - ((-v.y) + near_dh) / (2 * near_dh))
                except ValueError:
                    pass
            else:
                tris = geometry.tessellate_polygon([pts3])
                rverts = [roof_bm.verts.new(p) for p in pts3]
                for tri in tris:
                    try:
                        f = roof_bm.faces.new((rverts[tri[0]], rverts[tri[1]], rverts[tri[2]]))
                        for lp in f.loops:
                            v = lp.vert.co
                            lp[uv_layer].uv = ((v.x + near_dh) / (2 * near_dh), 1.0 - ((-v.y) + near_dh) / (2 * near_dh))
                    except ValueError:
                        pass

    wall_mesh = bpy.data.meshes.new('MuchWallsMesh')
    wall_bm.normal_update()
    wall_bm.to_mesh(wall_mesh)
    wall_bm.free()
    wall_obj = bpy.data.objects.new('MuchWalls', wall_mesh)
    bpy.context.collection.objects.link(wall_obj)
    wall_obj.data.materials.append(build_wall_material())

    roof_mesh = bpy.data.meshes.new('MuchRoofsMesh')
    roof_bm.normal_update()
    roof_bm.to_mesh(roof_mesh)
    roof_bm.free()
    roof_obj = bpy.data.objects.new('MuchRoofs', roof_mesh)
    bpy.context.collection.objects.link(roof_obj)
    roof_obj.data.materials.append(make_dop_material('DOP_Roofs', os.path.join(NRW_DIR, 'dop_near.jpg')))

    # Kirchturm St. Martinus (MUCH_TOWER)
    corners = [[368.63, -21.44], [370.53, -28.7], [377.28, -26.69], [375.35, -19.59]]
    tcx = sum(c[0] for c in corners) / 4.0
    tcz = sum(c[1] for c in corners) / 4.0
    y_bot = height_at(tcx, tcz) - 1.5
    eave, apex = 16.3, 38.3
    tbm = bmesh.new()
    bot_v = [tbm.verts.new(to_bl(cx_, y_bot, cz_)) for cx_, cz_ in corners]
    eave_v = [tbm.verts.new(to_bl(cx_, eave, cz_)) for cx_, cz_ in corners]

    shaft_mat = bpy.data.materials.new('ChurchTowerShaft')
    s_bsdf = next(n for n in shaft_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    s_bsdf.inputs['Base Color'].default_value = (0.83, 0.52, 0.43, 1.0)
    s_bsdf.inputs['Roughness'].default_value = 0.85
    for k in range(4):
        f = tbm.faces.new((bot_v[k], bot_v[(k + 1) % 4], eave_v[(k + 1) % 4], eave_v[k]))
        f.material_index = 0
    top_v = tbm.verts.new(to_bl(tcx, apex, tcz))
    for k in range(4):
        f = tbm.faces.new((eave_v[k], eave_v[(k + 1) % 4], top_v))
        f.material_index = 1
    tmesh = bpy.data.meshes.new('StMartinusSpireMesh')
    tbm.normal_update()
    tbm.to_mesh(tmesh)
    tbm.free()
    tobj = bpy.data.objects.new('StMartinusSpire', tmesh)
    bpy.context.collection.objects.link(tobj)
    tobj.data.materials.append(shaft_mat)
    tobj.data.materials.append(build_slate_material())


def build_trees_and_streetlamps(meta, height_at, road_pts):
    # Bäume im Kamerakorridor (aber nicht direkt auf der Hauptstraße)
    trees = [t for t in meta.get('trees', []) if -40 < t[0] < 480 and -165 < t[1] < 65]
    if trees:
        bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'trees', 'quaternius-textured', 'CommonTree_1.glb'))
        src_obj = next(o for o in bpy.context.selected_objects if o.type == 'MESH')
        mesh_data = src_obj.data
        bpy.data.objects.remove(src_obj, do_unlink=True)
        for idx, t in enumerate(trees[:240]):
            tx, tz, th = t[0], t[1], max(3.5, t[3] * 1.1)
            bx, by = tx, -tz
            if any(math.hypot(bx - rp.x, by - rp.y) < 7.0 for rp in road_pts):
                continue
            inst = bpy.data.objects.new(f'Tree_{idx}', mesh_data)
            bpy.context.collection.objects.link(inst)
            inst.location = to_bl(tx, height_at(tx, tz) - 0.1, tz)
            s = th / 5.5
            inst.scale = (s, s, s)
            inst.rotation_euler = (0.0, 0.0, (idx * 1.7) % (2 * math.pi))

    # Sanfte Straßenlaternen entlang Hauptstraße für Abendstimmung
    for k in range(10):
        u = 0.05 + k * 0.1
        p = catmull_rom(road_pts, u)
        side = 5.0 if k % 2 == 0 else -5.0
        lx, ly = p.x, p.y + side
        lz = height_at(lx, -ly)
        pl = bpy.data.lights.new(f'LampPt_{k}', 'POINT')
        pl.energy = 240.0
        pl.color = (1.0, 0.74, 0.38)
        po = bpy.data.objects.new(f'LampPtObj_{k}', pl)
        bpy.context.collection.objects.link(po)
        po.location = (lx, ly, lz + 4.4)


def catmull_rom(pts, u):
    n = len(pts) - 1
    t = max(0.0, min(1.0, u)) * n
    i = min(n - 1, int(t))
    f = t - i
    p0 = pts[max(0, i - 1)]
    p1 = pts[i]
    p2 = pts[min(n, i + 1)]
    p3 = pts[min(n, i + 2)]
    f2 = f * f
    f3 = f2 * f
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * f
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * f3
    )


def spawn_ferrari(height_at):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'gallery', 'vehicles', 'ferrari.glb'))
    added = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new('FerrariHeroRoot', None)
    bpy.context.collection.objects.link(root)
    for o in added:
        if o.parent is None:
            o.parent = root

    body_mat = bpy.data.materials.get('Body_Color')
    if body_mat:
        bsdf = next((n for n in body_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf:
            bsdf.inputs['Base Color'].default_value = (0.82, 0.025, 0.02, 1.0)
            if 'Metallic' in bsdf.inputs:
                bsdf.inputs['Metallic'].default_value = 0.7
            bsdf.inputs['Roughness'].default_value = 0.14
            if 'Coat Weight' in bsdf.inputs:
                bsdf.inputs['Coat Weight'].default_value = 1.0

    for mat_name, col, strength in [
        ('Projector_Glass', (1.0, 0.96, 0.85, 1.0), 12.0),
        ('Taillight_Glass', (1.0, 0.06, 0.04, 1.0), 10.0),
    ]:
        m = bpy.data.materials.get(mat_name)
        if m:
            bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf and 'Emission Color' in bsdf.inputs:
                bsdf.inputs['Emission Color'].default_value = col
                bsdf.inputs['Emission Strength'].default_value = strength

    head_l = bpy.data.lights.new('FerrariHeadLight', 'SPOT')
    head_l.energy = 2600.0
    head_l.color = (1.0, 0.92, 0.78)
    head_l.spot_size = math.radians(60)
    head_l.spot_blend = 0.45
    head_obj = bpy.data.objects.new('FerrariHeadLightObj', head_l)
    bpy.context.collection.objects.link(head_obj)
    head_obj.parent = root
    head_obj.location = Vector((0.0, 2.0, 0.65))
    head_obj.rotation_euler = Euler((math.radians(80), 0.0, 0.0), 'XYZ')

    road_three = [
        Vector((65.0, 0.0, -52.2)),
        Vector((115.0, 0.0, -50.2)),
        Vector((170.0, 0.0, -48.6)),
        Vector((225.0, 0.0, -47.6)),
        Vector((280.0, 0.0, -47.1)),
        Vector((330.0, 0.0, -47.2)),
        Vector((355.0, 0.0, -55.2)),
        Vector((376.0, 0.0, -63.5)),
        Vector((405.0, 0.0, -60.0)),
    ]
    road_bl = [to_bl(p.x, height_at(p.x, p.z), p.z) for p in road_three]

    for fr in range(1, TOTAL_FRAMES + 1):
        u = (fr - 1) / (TOTAL_FRAMES - 1)
        pos = catmull_rom(road_bl, u)
        nxt = catmull_rom(road_bl, min(1.0, u + 0.02))
        fwd = (nxt - pos).normalized()
        yaw = math.atan2(-fwd.x, fwd.y)
        pitch = math.asin(max(-0.5, min(0.5, fwd.z)))
        root.location = Vector((pos.x, pos.y, height_at(pos.x, -pos.y) + 0.02))
        root.rotation_euler = Euler((pitch, 0.0, yaw), 'YXZ')
        root.keyframe_insert('location', frame=fr)
        root.keyframe_insert('rotation_euler', frame=fr)

    return root, road_bl


def spawn_broom_rider(height_at, max_roof_near):
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'soldier', 'SoldierBesen.glb'))

    for hide_name in ('Schild', 'Icosphere', 'Kamera_FP', 'Muendung', 'Mund'):
        o = bpy.data.objects.get(hide_name)
        if o:
            o.hide_render = True
            o.hide_viewport = True

    arm = bpy.data.objects['Character']
    arm.animation_data_create()
    ride_act = bpy.data.actions['Ride']
    arm.animation_data.action = ride_act
    track = arm.animation_data.nla_tracks.new()
    strip = track.strips.new('RideLoop', 1, ride_act)
    strip.repeat = 6.0
    arm.animation_data.action = None

    root = bpy.data.objects.new('BroomHeroRoot', None)
    bpy.context.collection.objects.link(root)
    arm.parent = root

    bpy.context.scene.frame_set(1)
    bpy.context.view_layer.update()
    for part_name in ('Besen', 'Halterung', 'Minigun', 'Minigun_Laeufe'):
        o = bpy.data.objects.get(part_name)
        if not o:
            continue
        mw = o.matrix_world.copy()
        mw.translation.z -= 105.0
        o.parent = root
        o.parent_type = 'OBJECT'
        o.matrix_world = mw

    magic_l = bpy.data.lights.new('BroomMagicLight', 'POINT')
    magic_l.energy = 850.0
    magic_l.color = (0.35, 0.88, 1.0)
    magic_obj = bpy.data.objects.new('BroomMagicLightObj', magic_l)
    bpy.context.collection.objects.link(magic_obj)
    magic_obj.parent = root
    magic_obj.location = Vector((0.0, -1.2, 0.95))

    trail_mat = bpy.data.materials.new('MagicTrailGlow')
    t_bsdf = next(n for n in trail_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    t_bsdf.inputs['Base Color'].default_value = (0.35, 0.88, 1.0, 1.0)
    if 'Emission Color' in t_bsdf.inputs:
        t_bsdf.inputs['Emission Color'].default_value = (0.28, 0.84, 1.0, 1.0)
        t_bsdf.inputs['Emission Strength'].default_value = 7.5

    # Besen-Bahn über Dachhöhe & mittig im Bild vor der Kamera
    def safe_y(tx, tz, clearance):
        return max(height_at(tx, tz) + clearance, max_roof_near(tx, tz, 14.0) + 4.0)

    flight_three = [
        (76.0, safe_y(76.0, -52.0, 21.0), -52.0),
        (132.0, safe_y(132.0, -49.5, 19.0), -49.5),
        (195.0, safe_y(195.0, -47.5, 17.5), -47.5),
        (258.0, safe_y(258.0, -45.0, 19.0), -45.0),
        (325.0, safe_y(325.0, -37.0, 26.5), -37.0),
        (395.0, height_at(395.0, -20.0) + 44.0, -20.0),
    ]
    flight_bl = [to_bl(x, y, z) for x, y, z in flight_three]

    for fr in range(1, TOTAL_FRAMES + 1):
        u = (fr - 1) / (TOTAL_FRAMES - 1)
        pos = catmull_rom(flight_bl, u)
        nxt = catmull_rom(flight_bl, min(1.0, u + 0.02))
        fwd = (nxt - pos).normalized()
        yaw = math.atan2(-fwd.x, fwd.y)
        pitch = math.asin(max(-0.7, min(0.7, fwd.z)))
        bank = math.sin(u * math.pi * 2.2) * 0.36
        root.location = pos
        root.rotation_euler = Euler((pitch, bank, yaw), 'YXZ')
        root.keyframe_insert('location', frame=fr)
        root.keyframe_insert('rotation_euler', frame=fr)

    # Feine blaue Magie-Funken hinter dem Besen
    for k in range(44):
        u_spark = 0.02 + (k / 43.0) * 0.94
        sp_pos = catmull_rom(flight_bl, u_spark)
        sp_pos = sp_pos + Vector((0.0, 0.0, math.sin(k * 1.9) * 0.16))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.065, location=sp_pos)
        sp = bpy.context.active_object
        sp.name = f'MagicSpark_{k}'
        sp.data.materials.append(trail_mat)
        f_on = int(u_spark * (TOTAL_FRAMES - 1)) + 1
        sp.scale = (0.001, 0.001, 0.001)
        sp.keyframe_insert('scale', frame=max(1, f_on - 1))
        sp.scale = (1.0, 1.0, 1.0)
        sp.keyframe_insert('scale', frame=f_on)
        sp.scale = (0.01, 0.01, 0.01)
        sp.keyframe_insert('scale', frame=min(TOTAL_FRAMES, f_on + 16))

    return flight_bl


def setup_twilight_world_and_lights():
    world = bpy.data.worlds.new('MuchSunsetWorld')
    bpy.context.scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = 1.05

    geom = nt.nodes.new('ShaderNodeNewGeometry')
    neg = nt.nodes.new('ShaderNodeVectorMath')
    neg.operation = 'SCALE'
    neg.inputs['Scale'].default_value = -1.0
    nt.links.new(geom.outputs['Incoming'], neg.inputs[0])

    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(neg.outputs['Vector'], sep.inputs['Vector'])

    map_z = nt.nodes.new('ShaderNodeMapRange')
    map_z.inputs['From Min'].default_value = -0.02
    map_z.inputs['From Max'].default_value = 0.36
    map_z.inputs['To Min'].default_value = 0.0
    map_z.inputs['To Max'].default_value = 1.0
    nt.links.new(sep.outputs['Z'], map_z.inputs['Value'])

    ramp = nt.nodes.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.interpolation = 'B_SPLINE'
    cr.elements[0].position = 0.0
    cr.elements[0].color = (0.95, 0.36, 0.10, 1.0)    # sattes Abendrot am Horizont
    cr.elements[1].position = 0.36
    cr.elements[1].color = (0.36, 0.13, 0.38, 1.0)    # weiches Dämmerungs-Violett
    e_hi = cr.elements.new(0.82)
    e_hi.color = (0.04, 0.08, 0.22, 1.0)              # tiefes Abendblau

    nt.links.new(map_z.outputs['Result'], ramp.inputs['Fac'])

    # Weicher sanfter Sonnen-Schimmer ohne harte Kreis-Kante
    sun_dot = nt.nodes.new('ShaderNodeVectorMath')
    sun_dot.operation = 'DOT_PRODUCT'
    sun_dot.inputs[1].default_value = (0.94, 0.24, 0.18)
    nt.links.new(neg.outputs['Vector'], sun_dot.inputs[0])

    sun_halo = nt.nodes.new('ShaderNodeMapRange')
    sun_halo.interpolation_type = 'SMOOTHSTEP'
    sun_halo.inputs['From Min'].default_value = 0.45
    sun_halo.inputs['From Max'].default_value = 0.995
    sun_halo.inputs['To Min'].default_value = 0.0
    sun_halo.inputs['To Max'].default_value = 0.48
    nt.links.new(sun_dot.outputs['Value'], sun_halo.inputs['Value'])

    mix_halo = nt.nodes.new('ShaderNodeMix')
    mix_halo.data_type = 'RGBA'
    mix_halo.inputs['B'].default_value = (1.0, 0.62, 0.26, 1.0)
    nt.links.new(sun_halo.outputs['Result'], mix_halo.inputs['Factor'])
    nt.links.new(ramp.outputs['Color'], mix_halo.inputs['A'])

    nt.links.new(mix_halo.outputs['Result'], bg.inputs['Color'])
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])

    # Tief stehende goldene Abendsonne
    sun_data = bpy.data.lights.new('SunsetSun', 'SUN')
    sun_data.energy = 4.6
    sun_data.color = (1.0, 0.62, 0.32)
    sun_data.angle = math.radians(3.0)
    sun = bpy.data.objects.new('SunsetSunObj', sun_data)
    bpy.context.collection.objects.link(sun)
    sun.rotation_euler = Euler((math.radians(78), math.radians(-10), math.radians(-103)), 'XYZ')

    # Kühles blaues Himmelsfülllicht
    fill_data = bpy.data.lights.new('TwilightFill', 'SUN')
    fill_data.energy = 0.95
    fill_data.color = (0.42, 0.56, 1.0)
    fill = bpy.data.objects.new('TwilightFillObj', fill_data)
    bpy.context.collection.objects.link(fill)
    fill.rotation_euler = Euler((math.radians(42), 0.0, math.radians(75)), 'XYZ')


def setup_compositor():
    s = bpy.context.scene
    ng = bpy.data.node_groups.new('IntroBloom', 'CompositorNodeTree')
    s.compositing_node_group = ng
    rl = ng.nodes.new('CompositorNodeRLayers')
    gl = ng.nodes.new('CompositorNodeGlare')
    gl.inputs['Type'].default_value = 'Fog Glow'
    gl.inputs['Threshold'].default_value = 1.0
    gl.inputs['Size'].default_value = 0.72
    gl.inputs['Strength'].default_value = 0.55

    ng.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    out_node = ng.nodes.new('NodeGroupOutput')
    ng.links.new(rl.outputs['Image'], gl.inputs['Image'])
    ng.links.new(gl.outputs['Image'], out_node.inputs['Image'])


def setup_camera_and_render(height_at, max_roof_near, flight_bl):
    cam_data = bpy.data.cameras.new('IntroCam')
    cam_data.lens = 28.0
    cam_data.clip_start = 0.3
    cam_data.clip_end = 1500.0
    cam = bpy.data.objects.new('IntroCamObj', cam_data)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam

    target = bpy.data.objects.new('CamTarget', None)
    bpy.context.collection.objects.link(target)
    cns = cam.constraints.new('TRACK_TO')
    cns.target = target
    cns.track_axis = 'TRACK_NEGATIVE_Z'
    cns.up_axis = 'UP_Y'

    # Verfolgerkamera knapp hinter/seitlich vom Besen (~7-9 m) mit freier Sicht auf Ferrari unten & St. Martinus vorn
    for fr in range(1, TOTAL_FRAMES + 1):
        u = (fr - 1) / (TOTAL_FRAMES - 1)
        broom_p = catmull_rom(flight_bl, u)
        broom_ahead = catmull_rom(flight_bl, min(1.0, u + 0.06))

        # Kamera schwebt sauber 7-9 m dahinter und seitlich-höher über allen Dächern
        cx = broom_p.x - (7.5 + 3.0 * u)
        cz_three = -broom_p.y - (3.5 - 8.5 * u)  # leicht seitlich der Straße
        cam_z = max(broom_p.z + 2.2 - 1.2 * u, max_roof_near(cx, cz_three, 15.0) + 5.5)
        cam.location = Vector((cx, -cz_three, cam_z))

        # Blick leicht nach vorne-unten (zeigt Besen + Ferrari + Hauptstraße + Turm + Horizont)
        tgt_p = broom_p.lerp(broom_ahead, 0.72)
        tgt_p.z -= (3.2 - 1.4 * u)
        target.location = tgt_p

        cam.keyframe_insert('location', frame=fr)
        target.keyframe_insert('location', frame=fr)

    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    if hasattr(s, 'eevee') and hasattr(s.eevee, 'taa_render_samples'):
        s.eevee.taa_render_samples = 16
    s.render.resolution_x = 1280
    s.render.resolution_y = 720
    s.render.resolution_percentage = 100
    s.render.fps = FPS
    s.frame_start = 1
    s.frame_end = TOTAL_FRAMES
    s.render.image_settings.file_format = 'PNG'
    if hasattr(s.view_settings, 'view_transform'):
        s.view_settings.view_transform = 'AgX'


def encode_mp4():
    os.makedirs(os.path.dirname(OUT_MP4), exist_ok=True)
    cmd = [
        'ffmpeg', '-y',
        '-framerate', str(FPS),
        '-i', os.path.join(FRAMES_DIR, 'frame_%04d.png'),
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-crf', '21',
        '-preset', 'medium',
        '-movflags', '+faststart',
        OUT_MP4,
    ]
    subprocess.run(cmd, check=True)


def main():
    opts = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    meta, buildings, q = load_much_data()
    height_at = make_terrain_sampler(meta, q)
    max_roof_near = make_roof_sampler(buildings)

    setup_twilight_world_and_lights()
    build_terrain_mesh(height_at)
    build_buildings(buildings, height_at)
    _, road_bl = spawn_ferrari(height_at)
    build_trees_and_streetlamps(meta, height_at, road_bl)
    flight_bl = spawn_broom_rider(height_at, max_roof_near)
    setup_compositor()
    setup_camera_and_render(height_at, max_roof_near, flight_bl)

    s = bpy.context.scene
    if opts['previews']:
        out_dir = opts['out_dir'] or FRAMES_DIR
        os.makedirs(out_dir, exist_ok=True)
        for fr in opts['previews']:
            s.frame_set(fr)
            p = os.path.join(out_dir, f'preview_f{fr}.png')
            s.render.filepath = p
            bpy.ops.render.render(write_still=True)
            print('PREVIEW RENDERED:', p)
        return

    os.makedirs(FRAMES_DIR, exist_ok=True)
    s.render.filepath = os.path.join(FRAMES_DIR, 'frame_####')
    bpy.ops.render.render(animation=True)
    encode_mp4()
    print('VIDEO READY:', OUT_MP4)


if __name__ == '__main__':
    main()
