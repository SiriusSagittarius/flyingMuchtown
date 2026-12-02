"""Builds a self-contained Santa sleigh with two pulling reindeer as a glTF Binary (.glb).

Blender coordinate convention used here (exported with default export_yup=True):
  +X = right, +Y = forward (-Z in Three.js), +Z = up (+Y in Three.js)
Resting height: z >= 0 (y >= 0 in Three.js).
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "assets", "models", "gallery", "vehicles", "santa_sleigh.glb")
)


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.curves):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def make_mat(name, rgba, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return m


def link_obj(obj, col):
    col.objects.link(obj)
    return obj


def add_box(col, name, center, size, mat, rot_euler=(0.0, 0.0, 0.0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center, rotation=rot_euler)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.materials.append(mat)
    for c in list(obj.users_collection):
        if c != col:
            c.objects.unlink(obj)
    if col not in obj.users_collection:
        col.objects.link(obj)
    return obj


def add_cyl(col, name, p0, p1, r0, r1, mat, segs=14):
    v0, v1 = Vector(p0), Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return None
    mid = (v0 + v1) * 0.5
    rot = diff.normalized().to_track_quat("Z", "Y").to_euler()
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=1.0, depth=length, location=mid, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if abs(r0 - r1) > 1e-5:
        for v in obj.data.vertices:
            f = 1.0 if v.co.z > 0 else 0.0
            r = r0 + (r1 - r0) * f
            v.co.x *= r
            v.co.y *= r
    else:
        for v in obj.data.vertices:
            v.co.x *= r0
            v.co.y *= r0
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    for c in list(obj.users_collection):
        if c != col:
            c.objects.unlink(obj)
    if col not in obj.users_collection:
        col.objects.link(obj)
    return obj


def add_sphere(col, name, center, radii, mat, rot_euler=(0.0, 0.0, 0.0), segs=16, rings=10):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=center, rotation=rot_euler)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = radii
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    for c in list(obj.users_collection):
        if c != col:
            c.objects.unlink(obj)
    if col not in obj.users_collection:
        col.objects.link(obj)
    return obj


def add_tube_curve(col, name, pts, radius, mat, res=8, bevel_res=3):
    curve_data = bpy.data.curves.new(name=name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.resolution_u = res
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = bevel_res
    spline = curve_data.splines.new("POLY")
    spline.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        spline.points[i].co = (p[0], p[1], p[2], 1.0)
    curve_obj = bpy.data.objects.new(name, curve_data)
    col.objects.link(curve_obj)
    bpy.context.view_layer.objects.active = curve_obj
    curve_obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.active_object
    mesh_obj.data.materials.append(mat)
    return mesh_obj


def build_sleigh(col, mats):
    # Schlitten steht hinten bei Y in [-2.35, -0.45] (Three.js +Z)
    y0, y1 = -2.15, -0.55
    hw = 0.56

    # Zwei goldene Kufen mit geschwungener Spitze (z >= 0.04)
    for sx in (-1.0, 1.0):
        rx = sx * (hw * 0.88)
        runner_pts = [
            (rx, y0 - 0.15, 0.12),
            (rx, y0 + 0.05, 0.045),
            (rx, y1 - 0.05, 0.045),
            (rx, y1 + 0.30, 0.14),
            (rx, y1 + 0.50, 0.34),
            (rx, y1 + 0.44, 0.54),
            (rx, y1 + 0.28, 0.52),
        ]
        add_tube_curve(col, f"Runner_{'R' if sx > 0 else 'L'}", runner_pts, 0.036, mats["gold"], bevel_res=4)
        # Vertikale Stützen zwischen Kufe und Schlittenwanne
        for sy in (y0 + 0.25, (y0 + y1) * 0.5, y1 - 0.15):
            add_cyl(col, f"Strut_{'R' if sx > 0 else 'L'}", (rx, sy, 0.05), (rx * 0.92, sy, 0.36), 0.024, 0.024, mats["gold"])

    # Querbalken vorne für Zuggeschirr
    add_cyl(col, "DrawBar", (-hw * 0.92, y1 + 0.34, 0.24), (hw * 0.92, y1 + 0.34, 0.24), 0.025, 0.025, mats["gold"])

    # Schlittenboden & Seitenwangen
    add_box(col, "SleighFloor", (0.0, (y0 + y1) * 0.5, 0.36), (hw * 1.85, y1 - y0, 0.10), mats["red"], bevel=0.02)
    add_box(col, "SeatBase", (0.0, -1.02, 0.55), (hw * 1.66, 0.56, 0.22), mats["red"], bevel=0.03)
    add_box(col, "SeatCushion", (0.0, -1.00, 0.68), (hw * 1.54, 0.48, 0.08), mats["green"], bevel=0.025)
    add_box(col, "Backrest", (0.0, y0 + 0.14, 0.88), (hw * 1.78, 0.14, 0.78), mats["red"], rot_euler=(0.24, 0.0, 0.0), bevel=0.035)
    add_box(col, "BackrestRim", (0.0, y0 + 0.04, 1.25), (hw * 1.82, 0.12, 0.08), mats["gold"], bevel=0.025)

    for sx in (-1.0, 1.0):
        wx = sx * hw * 0.88
        add_box(col, f"SideWall_{sx}", (wx, -1.28, 0.66), (0.08, 1.38, 0.50), mats["red"], rot_euler=(0.0, sx * 0.08, 0.0), bevel=0.025)
        # Geschwungener Goldrand oben
        trim_pts = [
            (wx * 1.02, y0 + 0.08, 1.08),
            (wx * 1.03, y0 + 0.48, 0.88),
            (wx * 1.03, -1.15, 0.86),
            (wx * 1.03, y1 - 0.10, 0.96),
            (wx * 0.98, y1 + 0.16, 0.82),
        ]
        add_tube_curve(col, f"SideTrim_{sx}", trim_pts, 0.032, mats["gold"], bevel_res=3)

    # Geschwungener Front-Bug + goldene Laterne
    add_box(col, "BowApron", (0.0, y1 - 0.06, 0.60), (hw * 1.72, 0.12, 0.52), mats["red"], rot_euler=(-0.38, 0.0, 0.0), bevel=0.025)
    add_box(col, "LanternPost", (0.0, y1 + 0.08, 0.88), (0.05, 0.05, 0.16), mats["gold"])
    add_sphere(col, "LanternGlow", (0.0, y1 + 0.11, 0.99), (0.085, 0.085, 0.10), mats["lamp"])

    # Großer Geschenkesack & bunte Päckchen hinten im Schlitten
    add_sphere(col, "GiftSack", (-0.12, -1.70, 0.72), (0.34, 0.34, 0.42), mats["sack"])
    presents = [
        ((0.26, -1.62, 0.58), (0.30, 0.28, 0.28), mats["green"], (0.0, 0.0, 0.22)),
        ((0.22, -1.85, 0.64), (0.24, 0.24, 0.32), mats["blue"], (0.12, -0.08, -0.30)),
        ((-0.24, -1.92, 0.60), (0.26, 0.24, 0.24), mats["gold"], (-0.08, 0.1, 0.15)),
        ((0.02, -1.48, 0.88), (0.20, 0.20, 0.20), mats["red"], (0.15, 0.12, 0.4)),
    ]
    for idx, (pos, sz, mat, rot) in enumerate(presents):
        add_box(col, f"Present_{idx}", pos, sz, mat, rot_euler=rot, bevel=0.015)


def build_reindeer(col, prefix, ox, oy, rudolph, mats, stride_phase):
    # Rumpf
    add_sphere(col, f"{prefix}_Body", (ox, oy, 0.84), (0.20, 0.46, 0.22), mats["fur"])
    add_sphere(col, f"{prefix}_Chest", (ox, oy + 0.28, 0.88), (0.17, 0.20, 0.22), mats["cream"])
    add_sphere(col, f"{prefix}_Tail", (ox, oy - 0.44, 0.92), (0.06, 0.09, 0.08), mats["cream"], rot_euler=(0.5, 0.0, 0.0))

    # Hals & Kopf
    add_cyl(col, f"{prefix}_Neck", (ox, oy + 0.32, 0.90), (ox, oy + 0.54, 1.32), 0.13, 0.095, mats["fur"])
    add_sphere(col, f"{prefix}_Head", (ox, oy + 0.60, 1.36), (0.11, 0.17, 0.12), mats["fur"])
    add_sphere(col, f"{prefix}_Muzzle", (ox, oy + 0.74, 1.32), (0.075, 0.12, 0.075), mats["cream"])
    nose_mat = mats["rudolph"] if rudolph else mats["hoof"]
    add_sphere(col, f"{prefix}_Nose", (ox, oy + 0.85, 1.33), (0.045 if rudolph else 0.032,) * 3, nose_mat)

    for sx in (-1.0, 1.0):
        # Ohren & Augen
        add_sphere(col, f"{prefix}_Ear_{sx}", (ox + sx * 0.11, oy + 0.50, 1.44), (0.035, 0.07, 0.03), mats["fur"], rot_euler=(0.2, 0.0, sx * -0.5))
        add_sphere(col, f"{prefix}_Eye_{sx}", (ox + sx * 0.08, oy + 0.66, 1.40), (0.022, 0.022, 0.022), mats["hoof"])
        # Geweih (Stamm + 3 Sprossen)
        ax0, ay0, az0 = ox + sx * 0.05, oy + 0.52, 1.46
        ax1, ay1, az1 = ox + sx * 0.22, oy + 0.42, 1.78
        add_cyl(col, f"{prefix}_AntlerMain_{sx}", (ax0, ay0, az0), (ax1, ay1, az1), 0.018, 0.011, mats["antler"], segs=8)
        add_cyl(col, f"{prefix}_AntlerF_{sx}", (ox + sx * 0.11, oy + 0.49, 1.56), (ox + sx * 0.16, oy + 0.64, 1.66), 0.013, 0.008, mats["antler"], segs=8)
        add_cyl(col, f"{prefix}_AntlerM_{sx}", (ox + sx * 0.16, oy + 0.45, 1.66), (ox + sx * 0.28, oy + 0.52, 1.78), 0.011, 0.007, mats["antler"], segs=8)
        add_cyl(col, f"{prefix}_AntlerTop_{sx}", (ax1, ay1, az1), (ox + sx * 0.26, oy + 0.36, 1.90), 0.011, 0.006, mats["antler"], segs=8)

    # Geschirr-Halsband mit Glöckchen
    add_cyl(col, f"{prefix}_Collar", (ox, oy + 0.34, 0.94), (ox, oy + 0.42, 1.08), 0.145, 0.135, mats["red"], segs=16)
    add_sphere(col, f"{prefix}_Bell", (ox, oy + 0.46, 0.94), (0.045, 0.045, 0.045), mats["gold"])

    # 4 Beine in dynamischer Trab-Position (Hufe berühren z >= 0)
    legs = [
        (-0.11, +0.30, +0.16 * stride_phase),
        (+0.11, +0.30, -0.16 * stride_phase),
        (-0.11, -0.28, -0.16 * stride_phase),
        (+0.11, -0.28, +0.16 * stride_phase),
    ]
    for i, (lx, ly, swing) in enumerate(legs):
        hip = (ox + lx, oy + ly, 0.72)
        knee = (ox + lx, oy + ly + swing * 0.65, 0.38)
        ankle = (ox + lx, oy + ly + swing * 1.15, 0.06)
        add_cyl(col, f"{prefix}_LegU_{i}", hip, knee, 0.048, 0.036, mats["fur"], segs=10)
        add_cyl(col, f"{prefix}_LegL_{i}", knee, ankle, 0.034, 0.025, mats["fur"], segs=10)
        add_cyl(col, f"{prefix}_Hoof_{i}", ankle, (ankle[0], ankle[1], 0.0), 0.032, 0.036, mats["hoof"], segs=10)


def main():
    clear_scene()
    col = bpy.data.collections.new("SantaSleigh")
    bpy.context.scene.collection.children.link(col)

    mats = {
        "red": make_mat("SleighRed", (0.72, 0.04, 0.06, 1.0), metallic=0.25, roughness=0.20),
        "gold": make_mat("SleighGold", (0.95, 0.74, 0.22, 1.0), metallic=0.92, roughness=0.20),
        "green": make_mat("VelvetGreen", (0.07, 0.32, 0.14, 1.0), metallic=0.0, roughness=0.72),
        "blue": make_mat("GiftBlue", (0.10, 0.35, 0.78, 1.0), metallic=0.1, roughness=0.35),
        "sack": make_mat("GiftSack", (0.55, 0.38, 0.20, 1.0), metallic=0.0, roughness=0.88),
        "fur": make_mat("ReindeerFur", (0.36, 0.19, 0.09, 1.0), metallic=0.0, roughness=0.78),
        "cream": make_mat("ReindeerCream", (0.82, 0.72, 0.56, 1.0), metallic=0.0, roughness=0.82),
        "hoof": make_mat("DarkHoof", (0.07, 0.06, 0.06, 1.0), metallic=0.05, roughness=0.45),
        "antler": make_mat("Antler", (0.72, 0.58, 0.40, 1.0), metallic=0.0, roughness=0.62),
        "harness": make_mat("HarnessLeather", (0.18, 0.08, 0.04, 1.0), metallic=0.1, roughness=0.55),
        "rudolph": make_mat("RudolphNose", (0.95, 0.05, 0.05, 1.0), metallic=0.0, roughness=0.25, emission=(1.0, 0.12, 0.06, 1.0), emission_strength=2.6),
        "lamp": make_mat("SleighLamp", (1.0, 0.85, 0.45, 1.0), metallic=0.0, roughness=0.18, emission=(1.0, 0.82, 0.38, 1.0), emission_strength=2.2),
    }

    build_sleigh(col, mats)
    # Zwei Rentiere nebeneinander vorne (+Y in Blender = -Z vorwärts im Spiel)
    build_reindeer(col, "Rudolph", -0.52, 0.92, True, mats, +1.0)
    build_reindeer(col, "Dasher", +0.52, 0.92, False, mats, -1.0)

    # Geschirr / Zugleinen zwischen Schlitten-Querbalken und beiden Rentieren
    for rx in (-0.52, +0.52):
        for dx in (-0.13, +0.13):
            add_tube_curve(
                col,
                f"Rein_{rx}_{dx}",
                [
                    (rx * 0.82 + dx, -0.21, 0.24),
                    (rx + dx * 0.9, 0.28, 0.56),
                    (rx + dx, 0.92 + 0.36, 0.96),
                ],
                0.014,
                mats["harness"],
                bevel_res=2,
            )

    # Als einzelnes sauberes Modell zentrieren auf Z>=0 und exportieren
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in col.objects:
        if obj.type == "MESH":
            obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_materials="EXPORT",
        export_apply=True,
    )
    print(f"Exported Santa Sleigh -> {OUT_PATH} ({os.path.getsize(OUT_PATH)} bytes)")


if __name__ == "__main__":
    main()
