# Autos fürs Spiel aufbereiten (Blender, ohne Oberfläche):
#   blender -b --factory-startup -P tools/car_build.py -- <Quelle .glb/.fbx> <Ziel .glb> <bmw|mercedes>
#
# Was passiert:
#  - Modell laden, alle Transformationen in die Punkte rechnen, auf echte Länge skalieren,
#    Mitte zwischen den Achsen = Ursprung, Reifen-Unterkante = Boden (z = 0).
#  - Teile sortieren: Karosserie (statisch), Türen (FL/FR/RL/RR), Motorhaube, Kofferraum,
#    vier Räder (Lenk-Gelenk + Dreh-Gelenk), Lenkrad. Die Türbleche stecken im Karosserie-Mesh als lose
#    Inseln; sie werden über Türkästen (CARS[...]['doors']) herausgelöst.
#  - Jede Gruppe wird je Material zu einem Mesh zusammengefasst (wenige Draw-Calls im Spiel).
#  - Gelenke sind Empties am Scharnier; Achse und Öffnungswinkel stehen als Extras im glTF (glTF-Koordinaten:
#    x = links (Fahrerseite), y = oben, z = vorne).
#  - Texturen auf höchstens 1024 px verkleinert.
import bpy, bmesh, sys, json, math
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, DST, CAR = argv[0], argv[1], argv[2]

# Türkästen in Blender-Koordinaten NACH dem Normieren (x > 0 = links/Fahrer, -y = vorne, z = oben).
# Für die rechte Seite wird x gespiegelt. 'glass' ordnet Scheiben fest zu, 'keep' hält Teile an der Karosserie.
CARS = {
    'bmw': {
        'length': None,                  # schon in Metern
        'doors': {
            'FL': dict(x=(0.55, 1.10), y=(-0.95, 0.245), z=(0.05, 1.22)),
            'RL': dict(x=(0.55, 1.10), y=(0.245, 1.30), z=(0.05, 1.22)),
        },
        'glass': {'cockpit_glassLF': 'FL', 'cockpit_glassRF': 'FR', 'cockpit_glassLM': 'RL', 'cockpit_glassRM': 'RR',
                  'lod0_glassLR_': 'RL', 'lod0_glassRR_': 'RR', 'cockpit_mirrorL': 'FL', 'cockpit_mirrorR': 'FR'},
        'keep': [],
        'hood': ['hooda'], 'trunk': ['lod0_trunk', 'lod0_winga'],
        'steer': ['steering_wheel'], 'seat': 'seatL',
        'wheel': ['wheel_rim', 'rotor', 'caliper'], 'caliper': ['caliper'],
        'paint': ['body'],
    },
    'mercedes': {
        'length': 4.64,
        'doors': {
            'FL': dict(x=(0.62, 1.10), y=(-0.92, 0.53), z=(0.05, 1.20)),
        },
        'glass': {'cockpit_glassLF': 'FL', 'cockpit_glassRF': 'FR', 'cockpit_mirrorL': 'FL', 'cockpit_mirrorR': 'FR'},
        'keep': ['glassLR', 'glassRR', 'glassT', 'glassR_'],
        'hood': ['hooda'], 'trunk': ['lod0_trunk'],
        'steer': ['cockpit_steerin'], 'seat': 'seatL',
        'wheel': ['wheel', 'Tire', 'rotor', 'caliper'], 'caliper': ['caliper'],
        'paint': ['CarPaint'],
    },
}
C = CARS[CAR]
OPEN = {'door': 1.05, 'hood': 0.95, 'trunk': 1.15}   # Öffnungswinkel in rad

bpy.ops.wm.read_factory_settings(use_empty=True)
if SRC.lower().endswith('.fbx'):
    bpy.ops.import_scene.fbx(filepath=SRC)
else:
    bpy.ops.import_scene.gltf(filepath=SRC)

scene = bpy.context.scene
meshes = [o for o in scene.objects if o.type == 'MESH']

# ---------- 1. Weltkoordinaten in die Punkte, Empties weg ----------
for o in meshes:
    mw = o.matrix_world.copy()
    o.parent = None
    o.data = o.data.copy()          # geteilte Meshes (instanzierte Felgen) einzeln machen
    o.data.transform(mw)
    o.matrix_world = Matrix.Identity(4)
for o in list(scene.objects):
    if o.type != 'MESH':
        bpy.data.objects.remove(o, do_unlink=True)

def world_bbox(objs):
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for v in o.data.vertices:
            for i in range(3):
                lo[i] = min(lo[i], v.co[i]); hi[i] = max(hi[i], v.co[i])
    return lo, hi

def has(o, keys):
    return any(k in o.name for k in keys)

# ---------- 2. Normieren ----------
lo, hi = world_bbox(meshes)
k = 1.0
if C['length']:
    k = C['length'] / max(hi[i] - lo[i] for i in range(3))
wheels_src = [o for o in meshes if has(o, ['tire', 'Tire'])]
for o in meshes:
    o.data.transform(Matrix.Scale(k, 4))
lo, hi = world_bbox(meshes)
tlo, thi = world_bbox(wheels_src)
# Achsmitte: Reifen vorne (y<0) und hinten (y>0)
yf = [];
def axle_center(objs, sign):
    ys = [v.co.y for o in objs for v in o.data.vertices if (v.co.y < 0) == (sign < 0)]
    return (min(ys) + max(ys)) / 2
cy = (axle_center(wheels_src, -1) + axle_center(wheels_src, 1)) / 2
shift = Vector((-(lo.x + hi.x) / 2, -cy, -tlo.z))
for o in meshes:
    o.data.transform(Matrix.Translation(shift))
lo, hi = world_bbox(meshes)
print('NORM size', [round(hi[i] - lo[i], 3) for i in range(3)], 'k', k)

# ---------- 3. Gesichter auf Gruppen verteilen ----------
def door_of_island(cent, blo, bhi):
    """Gehört eine Insel (Mittelpunkt, Kasten) in einen Türkasten? Rechte Seite gespiegelt."""
    for name, b in C['doors'].items():
        for side, sx in (('L', 1), ('R', -1)):
            x0, x1 = (b['x'][0] * 1, b['x'][1]) if sx > 0 else (-b['x'][1], -b['x'][0])
            cx = cent.x
            inside = x0 <= cx <= x1 and b['y'][0] <= cent.y <= b['y'][1] and b['z'][0] <= cent.z <= b['z'][1]
            tol = 0.1
            fits = (blo.x >= x0 - tol and bhi.x <= x1 + tol and blo.y >= b['y'][0] - tol and bhi.y <= b['y'][1] + tol
                    and blo.z >= b['z'][0] - tol and bhi.z <= b['z'][1] + tol)
            if inside and fits:
                return name[0] + side       # 'FL' -> F + L/R
    return None

def quadrant(c):
    return ('F' if c.y < 0 else 'R') + ('L' if c.x > 0 else 'R')

groups = {}   # gruppenname -> liste (obj, [face indices])
def add(g, o, faces):
    if faces: groups.setdefault(g, []).append((o, faces))

for o in meshes:
    me = o.data
    nf = len(me.polygons)
    if has(o, C['keep']):
        add('body', o, list(range(nf))); continue
    if has(o, C['wheel']):
        part = 'caliper' if has(o, C['caliper']) else 'spin'
        buckets = {}
        for p in me.polygons:
            buckets.setdefault(quadrant(p.center), []).append(p.index)
        for q, fs in buckets.items():
            add(f'{part}_{q}', o, fs)
        continue
    if has(o, C['steer']):
        add('steer', o, list(range(nf))); continue
    if has(o, C['hood']):
        add('hood', o, list(range(nf))); continue
    if has(o, C['trunk']):
        add('trunk', o, list(range(nf))); continue
    fixed = next((g for key, g in C['glass'].items() if key in o.name), None)
    if fixed:
        add('door_' + fixed, o, list(range(nf))); continue
    # Inseln suchen (zusammenhängende Flächen über gemeinsame Punkte)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
    seen = set(); body = []
    for f in bm.faces:
        if f.index in seen: continue
        stack = [f]; seen.add(f.index); isl = []
        while stack:
            a = stack.pop(); isl.append(a.index)
            for v in a.verts:
                for b in v.link_faces:
                    if b.index not in seen:
                        seen.add(b.index); stack.append(b)
        pts = [v.co for fi in isl for v in bm.faces[fi].verts]
        blo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        bhi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        d = door_of_island((blo + bhi) / 2, blo, bhi)
        if d: add('door_' + d, o, isl)
        else: body.extend(isl)
    bm.free()
    add('body', o, body)

print('GROUPS', {g: sum(len(f) for _, f in v) for g, v in groups.items()})

# ---------- 4. Gruppen bauen: je Material ein Mesh ----------
def extract(o, faces, name):
    me = o.data.copy()
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    keep = set(faces)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context='FACES')
    bm.to_mesh(me); bm.free()
    n = bpy.data.objects.new(name, me); scene.collection.objects.link(n)
    return n

def join(objs, name):
    if not objs: return None
    bpy.ops.object.select_all(action='DESELECT')
    for x in objs: x.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    r = bpy.context.view_layer.objects.active
    r.name = name; r.data.name = name
    return r

def mat_key(o):
    m = o.data.materials[0] if len(o.data.materials) else None
    return m.name if m else 'none'

built = {}
for g, items in groups.items():
    parts = []
    for i, (o, fs) in enumerate(items):
        parts.append(extract(o, fs, f'{g}_{i}'))
    bymat = {}
    for p in parts:
        # Teile mit mehreren Materialien bleiben einzeln (join hält die Slots, aber einfach halten)
        bymat.setdefault(mat_key(p) if len(p.data.materials) <= 1 else p.name, []).append(p)
    built[g] = [join(v, f'{g}__{mk}'[:60]) for mk, v in bymat.items()]
for o in meshes:
    bpy.data.objects.remove(o, do_unlink=True)

# ---------- 5. Gelenke ----------
def bbox_of(objs):
    return world_bbox([o for o in objs if o])

def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None); scene.collection.objects.link(e)
    if parent:
        e.parent = parent
        e.matrix_parent_inverse = Matrix.Identity(4)
        bpy.context.view_layer.update()
        e.location = parent.matrix_world.inverted() @ Vector(loc)   # loc ist Weltposition
    else:
        e.location = loc
    bpy.context.view_layer.update()
    return e

def adopt(e, objs):
    """Meshes unter ein Empty hängen, ohne dass sie sich bewegen (Punkte relativ zum Gelenk)."""
    inv = e.matrix_world.inverted()
    for o in objs:
        o.data.transform(inv)
        o.parent = e
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.matrix_world = e.matrix_world.copy()

root = empty('CAR', (0, 0, 0))
body = empty('body', (0, 0, 0), root)
adopt(body, built.get('body', []))

def b2g(v):   # Blender-Richtung -> glTF-Richtung
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]

info = {'doors': []}
for g in [x for x in built if x.startswith('door_')]:
    d = g[5:]; objs = built[g]
    blo, bhi = bbox_of(objs)
    left = d[1] == 'L'
    hinge = Vector(((bhi.x - 0.06) if left else (blo.x + 0.06), blo.y + 0.03, (blo.z + bhi.z) / 2))
    e = empty('door_' + d, hinge, root); adopt(e, objs)
    e['part'] = 'door'; e['openAxis'] = [0, 1, 0]; e['openAngle'] = (-OPEN['door'] if left else OPEN['door'])
    e['label'] = {'FL': 'Fahrertür', 'FR': 'Beifahrertür', 'RL': 'Tür hinten links', 'RR': 'Tür hinten rechts'}[d]
    info['doors'].append(d)
if built.get('hood'):
    blo, bhi = bbox_of(built['hood'])
    e = empty('hood', Vector((0, bhi.y - 0.02, bhi.z - 0.02)), root); adopt(e, built['hood'])
    e['part'] = 'hood'; e['openAxis'] = [1, 0, 0]; e['openAngle'] = -OPEN['hood']; e['label'] = 'Motorhaube'
if built.get('trunk'):
    blo, bhi = bbox_of(built['trunk'])
    e = empty('trunk', Vector((0, blo.y + 0.02, bhi.z - 0.02)), root); adopt(e, built['trunk'])
    e['part'] = 'trunk'; e['openAxis'] = [1, 0, 0]; e['openAngle'] = OPEN['trunk']; e['label'] = 'Kofferraum'

radius = 0
wheel_pos = {}
for q in ('FL', 'FR', 'RL', 'RR'):
    spin = built.get('spin_' + q, []); cal = built.get('caliper_' + q, [])
    if not spin: continue
    tires = [o for o in spin if 'tire' in o.name.lower()] or spin
    blo, bhi = bbox_of(tires)
    c = (blo + bhi) / 2
    radius = max(radius, (bhi.z - blo.z) / 2)
    wheel_pos[q] = c
    st = empty('wheel_' + q, c, root); adopt(st, cal)
    sp = empty('spin_' + q, c, st); adopt(sp, spin)

if built.get('steer'):
    import numpy as np
    pts = np.array([list(v.co) for o in built['steer'] for v in o.data.vertices])
    cen = pts.mean(axis=0)
    w, vecs = np.linalg.eigh(np.cov((pts - cen).T))
    ax = Vector(vecs[:, 0])               # kleinste Streuung = Lenksäule
    if ax.y > 0: ax = -ax                 # zeigt nach vorne (-y)
    blo, bhi = bbox_of(built['steer'])
    e = empty('steering', (blo + bhi) / 2, root); adopt(e, built['steer'])
    e['spinAxis'] = b2g(ax)

# Augenpunkt Fahrer: über dem linken Sitz, etwas vor der Kopfstütze
seat = [o for o in bpy.data.objects if o.type == 'MESH' and C['seat'] in o.name]
eye = None
allb = [o for o in bpy.data.objects if o.type == 'MESH']
lo, hi = world_bbox(allb)
if wheel_pos:
    root['wheelRadius'] = round(radius, 3)
    fl, rl, fr = wheel_pos.get('FL'), wheel_pos.get('RL'), wheel_pos.get('FR')
    root['wheelBase'] = round(abs(rl.y - fl.y), 3)
    root['track'] = round(abs(fl.x - fr.x), 3)
root['size'] = b2g(Vector((hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)))
root['size'] = [abs(x) for x in root['size']]
root['doors'] = info['doors']
st = bpy.data.objects.get('steering')
if st:
    # Auge: 0,42 m hinter dem Lenkrad, 0,36 m darüber
    eye = st.location + Vector((0, 0.45, 0.33))
    root['eye'] = b2g(eye)
print('ROOT', {k: (list(v) if hasattr(v, '__len__') else v) for k, v in root.items()})

# ---------- 6. Texturen verkleinern ----------
for img in bpy.data.images:
    if img.size[0] > 1024 or img.size[1] > 1024:
        f = 1024 / max(img.size)
        img.scale(max(1, int(img.size[0] * f)), max(1, int(img.size[1] * f)))

# leere Materialslots / ungenutzte Daten weg
bpy.ops.outliner.orphans_purge(do_recursive=True) if hasattr(bpy.ops.outliner, 'orphans_purge') else None

bpy.ops.export_scene.gltf(filepath=DST, export_format='GLB', export_extras=True, export_yup=True,
                          export_image_format='AUTO', export_jpeg_quality=85, export_apply=True,
                          export_animations=False, export_cameras=False, export_lights=False)
print('EXPORTED', DST)
