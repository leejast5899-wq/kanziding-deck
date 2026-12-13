"""
Sculpt all 7 cinema-grade 1:35 Architectural Faceless Miniature Maquettes (Plan A)
for 《凌晨兩點的崁仔頂》 using Blender 5.3.1 headless.

All 7 characters share:
- Realistic 1:35 human proportions (grounded flush at Z=0, facing Blender -Y -> Three.js +Z)
- Faceless architectural sculptural head (refined jaw, brow plane, subtle nose ridge, ears — zero uncanny valley)
- Cohesive matte resin skin + matte cloth + high-gloss wet-market accents (rain boots, aprons, lenses, metal)
"""
import math
import os
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck"))
OUT_RAW = ROOT / "art-src" / "glb_maquette_raw"
OUT_RAW.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.80, metallic=0.0, clearcoat=0.0, coat_rough=0.16, emission=None, emit_str=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = coat_rough
    if emission is not None and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return mat


def make_tex_mat(name, w, h, px_fn, roughness=0.82, metallic=0.0, clearcoat=0.0):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
    img = bpy.data.images.new(name=f"{name}_tex", width=w, height=h)
    buf = [0.0] * (w * h * 4)
    for y in range(h):
        v = y / max(1, h - 1)
        for x in range(w):
            u = x / max(1, w - 1)
            r, g, b = px_fn(u, v, x, y)
            idx = (y * w + x) * 4
            buf[idx:idx + 4] = [r, g, b, 1.0]
    img.pixels = buf
    img.pack()
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def make_resin_skin_mat(warmth=0.0):
    def px(u, v, x, y):
        n = (math.sin(x * 1.3 + y * 0.7) * math.cos(y * 1.9 - x * 0.5)) * 0.014
        return (
            min(1.0, 0.78 + warmth * 0.03 + n),
            min(1.0, 0.65 + warmth * 0.02 + n * 0.9),
            min(1.0, 0.54 + warmth * 0.01 + n * 0.8),
        )
    return make_tex_mat("MaquetteResinSkin", 128, 128, px, roughness=0.80, metallic=0.0)


def make_towel_mat():
    def px(u, v, x, y):
        weave = 0.94 + 0.06 * ((x + y) % 2)
        is_red = ((x % 32) < 10) or (14 <= y <= 24) or (29 <= y <= 34) or (222 <= y <= 227) or (232 <= y <= 242)
        if is_red:
            return (0.74 * weave, 0.14 * weave, 0.12 * weave)
        return (0.93 * weave, 0.90 * weave, 0.84 * weave)
    return make_tex_mat("MarketTowel", 256, 256, px, roughness=0.88, metallic=0.0)


def smooth_and_subsurf(obj, levels=1):
    for p in obj.data.polygons:
        p.use_smooth = True
    if levels > 0:
        mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        mod.levels = levels
        mod.render_levels = levels


def add_bevel(obj, width=0.006, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"


def loft_tube(name, stations, mat, n_seg=14, cap_start=True, cap_end=True, subsurf=1, twist_ref=Vector((0, -1, 0))):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    pts = [Vector(s[0]) for s in stations]
    rxs = [s[1] for s in stations]
    rys = [s[2] for s in stations]
    n_st = len(pts)

    tangents = []
    for i in range(n_st):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n_st - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        tangents.append(t)

    t0 = tangents[0]
    ref = twist_ref.copy()
    if abs(t0.dot(ref)) > 0.92:
        ref = Vector((1, 0, 0))
    n_vec = (ref - t0 * ref.dot(t0)).normalized()
    b_vec = t0.cross(n_vec).normalized()

    rings = []
    for i in range(n_st):
        if i > 0:
            t_prev, t_curr = tangents[i - 1], tangents[i]
            axis = t_prev.cross(t_curr)
            if axis.length > 1e-6:
                ang = math.acos(max(-1.0, min(1.0, t_prev.dot(t_curr))))
                rot = Matrix.Rotation(ang, 3, axis.normalized())
                n_vec = (rot @ n_vec).normalized()
            n_vec = (n_vec - t_curr * n_vec.dot(t_curr)).normalized()
            b_vec = t_curr.cross(n_vec).normalized()

        ring = []
        c = pts[i]
        rx, ry = rxs[i], rys[i]
        for k in range(n_seg):
            ang = (k / n_seg) * math.tau
            p = c + n_vec * (math.cos(ang) * rx) + b_vec * (math.sin(ang) * ry)
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for i in range(n_st - 1):
        r0, r1 = rings[i], rings[i + 1]
        v0, v1 = i / (n_st - 1), (i + 1) / (n_st - 1)
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            u0, u1 = k / n_seg, (k + 1) / n_seg
            f = bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            f.smooth = True
            for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                lp[uv_layer].uv = uv

    if cap_start:
        bm.faces.new(rings[0][::-1]).smooth = True
    if cap_end:
        bm.faces.new(rings[-1]).smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    smooth_and_subsurf(obj, subsurf)
    return obj


# ---------------------------------------------------------------------------
# Shared Anatomical Building Blocks (1:35 Architectural Maquette Standard)
# ---------------------------------------------------------------------------
def build_maquette_head(mat_skin, mat_hair, center_base, pitch=0.0, yaw=0.0, hair_style="swept", scale_h=1.0, mat_cap=None):
    """
    Faceless 1:35 sculptural head with optional pitch (nod down > 0) & yaw,
    supporting hair styles: 'swept', 'short', 'ponytail', 'cap'.
    """
    rot_m = Euler((-pitch, 0.0, yaw), 'XYZ').to_matrix().to_4x4()

    def xf(v):
        return center_base + (rot_m @ (Vector(v) * scale_h))

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    levels = [
        (0.000,  0.014, 0.050, 0.052, 0.052, 0.000),
        (0.030,  0.000, 0.058, 0.070, 0.060, 0.000),
        (0.058, -0.010, 0.070, 0.092, 0.070, 0.000),
        (0.100, -0.006, 0.078, 0.096, 0.084, 0.006),
        (0.140, -0.002, 0.082, 0.094, 0.092, 0.012),
        (0.184,  0.004, 0.084, 0.090, 0.096, 0.000),
        (0.226,  0.008, 0.070, 0.074, 0.080, 0.000),
        (0.254,  0.010, 0.040, 0.044, 0.046, 0.000),
        (0.266,  0.010, 0.010, 0.012, 0.012, 0.000),
    ]
    n_seg = 20
    rings = []
    for li, (dz, yoff, rx, ryf, ryb, brow) in enumerate(levels):
        ring = []
        for k in range(n_seg):
            ang = (k / n_seg) * math.tau
            sx, cf = math.sin(ang), math.cos(ang)
            x = sx * rx
            ry = ryf if cf >= 0 else ryb
            y = yoff - cf * ry
            if li == 4 and cf > 0.65:
                y -= brow * ((cf - 0.65) / 0.35) ** 1.3
            if li == 3 and cf > 0.88:
                y -= 0.015 * ((cf - 0.88) / 0.12) ** 1.2
            if li == 2 and cf > 0.3:
                x *= 0.86
            ring.append(bm.verts.new(xf((x, y, dz))))
        rings.append(ring)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            f = bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (k / n_seg, i / (len(rings) - 1))
    bm.faces.new(rings[0][::-1]).smooth = True
    bm.faces.new(rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("MaquetteHead")
    bm.to_mesh(me)
    bm.free()
    head = bpy.data.objects.new("MaquetteHead", me)
    bpy.context.collection.objects.link(head)
    head.data.materials.append(mat_skin)
    smooth_and_subsurf(head, 1)

    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.020 * scale_h, location=xf((side * 0.081, 0.008, 0.118)))
        ear = bpy.context.active_object
        ear.scale = (0.45, 0.78, 1.32)
        ear.rotation_euler = (-pitch + 0.1, side * 0.16, yaw)
        ear.data.materials.append(mat_skin)
        smooth_and_subsurf(ear, 1)

    # Hair cap
    bm_h = bmesh.new()
    extra_back = 0.014 if hair_style == "ponytail" else 0.0
    hair_levels = [
        (0.100,  0.036, 0.080, 0.015, 0.095 + extra_back),
        (0.152,  0.016, 0.088, 0.066, 0.103 + extra_back),
        (0.196,  0.004, 0.090, 0.094, 0.105 + extra_back * 0.5),
        (0.240,  0.006, 0.078, 0.084, 0.092),
        (0.270,  0.010, 0.046, 0.054, 0.058),
        (0.282,  0.012, 0.012, 0.014, 0.014),
    ]
    h_rings = []
    for hi, (dz, yoff, rx, ryf, ryb) in enumerate(hair_levels):
        ring = []
        for k in range(n_seg):
            ang = (k / n_seg) * math.tau
            sx, cf = math.sin(ang), math.cos(ang)
            if hi <= 1 and cf > 0.15:
                y = yoff - 0.014 * cf
                x = sx * rx * 0.92
            else:
                ry = ryf if cf >= 0 else ryb
                wave = 1.0 + (0.024 if hair_style == "swept" else 0.014) * math.sin(ang * 7.0 + hi * 0.8)
                x = sx * rx * wave
                y = yoff - cf * ry * wave
            ring.append(bm_h.verts.new(xf((x, y, dz))))
        h_rings.append(ring)
    for i in range(len(h_rings) - 1):
        r0, r1 = h_rings[i], h_rings[i + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            bm_h.faces.new((r0[k], r0[kn], r1[kn], r1[k])).smooth = True
    bm_h.faces.new(h_rings[0][::-1]).smooth = True
    bm_h.faces.new(h_rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm_h, faces=bm_h.faces)
    me_h = bpy.data.meshes.new("HairCap")
    bm_h.to_mesh(me_h)
    bm_h.free()
    hair = bpy.data.objects.new("HairCap", me_h)
    bpy.context.collection.objects.link(hair)
    hair.data.materials.append(mat_hair)
    smooth_and_subsurf(hair, 1)

    if hair_style == "ponytail":
        # Sculpted low ponytail sweeping gracefully down nape
        pony = [
            (xf((0.0, 0.106, 0.125)), 0.032, 0.028),
            (xf((0.0, 0.132, 0.088)), 0.036, 0.032),
            (xf((0.0, 0.136, 0.025)), 0.032, 0.026),
            (xf((0.0, 0.125, -0.040)), 0.022, 0.018),
            (xf((0.0, 0.118, -0.080)), 0.010, 0.008),
        ]
        loft_tube("Ponytail", pony, mat_hair, n_seg=12, subsurf=1, twist_ref=Vector((1, 0, 0)))

    if hair_style == "cap" and mat_cap is not None:
        # Sculpted baseball cap crown + curved visor casting shadow on brow!
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=0.098 * scale_h, location=xf((0.0, 0.004, 0.192)))
        crown = bpy.context.active_object
        crown.scale = (0.94, 1.06, 0.74)
        crown.rotation_euler = (-pitch + 0.06, 0, yaw)
        crown.data.materials.append(mat_cap)
        smooth_and_subsurf(crown, 1)

        # Curved visor brim extending forward (-Y)
        bm_v = bmesh.new()
        v_rows, v_cols = 5, 11
        v_grid = []
        for r in range(v_rows):
            vr = r / (v_rows - 1)  # 0 at brow, 1 at visor tip
            row = []
            for c in range(v_cols):
                uc = (c / (v_cols - 1)) * 2.0 - 1.0  # -1..+1
                w = (0.086 - vr * 0.020) * math.sqrt(max(0.15, 1.0 - 0.55 * vr * uc * uc))
                x = uc * w
                y = -0.082 - vr * (0.082 * (1.0 - 0.32 * uc * uc))
                z = 0.178 - vr * 0.018 - 0.014 * (uc * uc)
                row.append(bm_v.verts.new(xf((x, y, z))))
            v_grid.append(row)
        for r in range(v_rows - 1):
            for c in range(v_cols - 1):
                bm_v.faces.new((v_grid[r][c], v_grid[r][c + 1], v_grid[r + 1][c + 1], v_grid[r + 1][c])).smooth = True
        bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)
        me_v = bpy.data.meshes.new("CapVisor")
        bm_v.to_mesh(me_v)
        bm_v.free()
        vis = bpy.data.objects.new("CapVisor", me_v)
        bpy.context.collection.objects.link(vis)
        vis.data.materials.append(mat_cap)
        sol = vis.modifiers.new(name="Solidify", type="SOLIDIFY")
        sol.thickness = 0.008
        smooth_and_subsurf(vis, 1)


def build_boot(name, foot_pos, yaw, mat_boot, mat_sole, height=0.35, slim=1.0):
    fx, fy = foot_pos
    c, s = math.cos(yaw), math.sin(yaw)

    def lw(lx, ly, lz):
        return Vector((fx + lx * c - ly * s, fy + lx * s + ly * c, lz))

    shaft_st = [
        (lw(0.0,  0.000, 0.052), 0.050 * slim, 0.055 * slim),
        (lw(0.0,  0.004, height * 0.40), 0.053 * slim, 0.058 * slim),
        (lw(0.0,  0.004, height * 0.72), 0.060 * slim, 0.065 * slim),
        (lw(0.0,  0.004, height), 0.068 * slim, 0.072 * slim),
    ]
    loft_tube(f"{name}_Shaft", shaft_st, mat_boot, n_seg=14, subsurf=1)

    foot_st = [
        (lw(0.0,  0.052, 0.048), 0.045 * slim, 0.040),
        (lw(0.0, -0.020, 0.050), 0.052 * slim, 0.044),
        (lw(0.0, -0.102, 0.044), 0.050 * slim, 0.036),
        (lw(0.0, -0.160, 0.035), 0.036 * slim, 0.025),
        (lw(0.0, -0.180, 0.028), 0.015 * slim, 0.014),
    ]
    loft_tube(f"{name}_Foot", foot_st, mat_boot, n_seg=12, subsurf=1, twist_ref=Vector((1, 0, 0)))

    sole_st = [
        (lw(0.0,  0.058, 0.013), 0.049 * slim, 0.013),
        (lw(0.0, -0.020, 0.013), 0.052 * slim, 0.013),
        (lw(0.0, -0.112, 0.013), 0.054 * slim, 0.013),
        (lw(0.0, -0.170, 0.014), 0.040 * slim, 0.013),
        (lw(0.0, -0.188, 0.016), 0.017 * slim, 0.011),
    ]
    loft_tube(f"{name}_Sole", sole_st, mat_sole, n_seg=12, subsurf=1, twist_ref=Vector((1, 0, 0)))


def build_sculpted_hand(name, wrist_pos, palm_dir, up_dir, mat_skin, mode="open"):
    p_dir = palm_dir.normalized()
    u_dir = (up_dir - p_dir * up_dir.dot(p_dir)).normalized()
    s_dir = p_dir.cross(u_dir).normalized()

    if mode == "grip":
        hand_st = [
            (wrist_pos, 0.025, 0.020),
            (wrist_pos + p_dir * 0.042, 0.038, 0.024),
            (wrist_pos + p_dir * 0.082 - u_dir * 0.012, 0.036, 0.026),
            (wrist_pos + p_dir * 0.105 - u_dir * 0.024, 0.024, 0.020),
        ]
    elif mode == "raise":
        hand_st = [
            (wrist_pos, 0.025, 0.019),
            (wrist_pos + p_dir * 0.044, 0.040, 0.017),
            (wrist_pos + p_dir * 0.092, 0.042, 0.015),
            (wrist_pos + p_dir * 0.142 + u_dir * 0.012, 0.032, 0.012),
            (wrist_pos + p_dir * 0.172 + u_dir * 0.020, 0.015, 0.008),
        ]
    else:
        hand_st = [
            (wrist_pos, 0.025, 0.019),
            (wrist_pos + p_dir * 0.044, 0.038, 0.017),
            (wrist_pos + p_dir * 0.088 - u_dir * 0.008, 0.036, 0.015),
            (wrist_pos + p_dir * 0.136 - u_dir * 0.022, 0.025, 0.011),
            (wrist_pos + p_dir * 0.160 - u_dir * 0.032, 0.012, 0.007),
        ]
    loft_tube(f"{name}_Palm", hand_st, mat_skin, n_seg=10, subsurf=1, twist_ref=s_dir)

    th_base = wrist_pos + p_dir * 0.032 + s_dir * 0.030
    th_st = [
        (th_base, 0.015, 0.013),
        (th_base + p_dir * 0.030 + s_dir * 0.022 + u_dir * 0.006, 0.013, 0.011),
        (th_base + p_dir * 0.058 + s_dir * 0.026 + u_dir * 0.010, 0.009, 0.008),
    ]
    loft_tube(f"{name}_Thumb", th_st, mat_skin, n_seg=8, subsurf=1, twist_ref=u_dir)


def build_apron(mat_apron, mat_strap, lean_y=0.0, z_top=1.34, z_bot=0.50):
    bm = bmesh.new()
    rows, cols = 12, 13
    verts = []
    for r in range(rows):
        v = r / (rows - 1)
        z = z_top - v * (z_top - z_bot)
        # Lean shift proportional to height above waist
        l_off = lean_y * max(0.0, (z - 0.90) / 0.50)
        if v < 0.38:
            t = v / 0.38
            half_ang = 0.42 + 0.56 * t
            rad_x = 0.162 + 0.025 * t
            rad_y = 0.132 + 0.015 * t
            y_off = -0.024 + 0.010 * t + l_off
        else:
            t = (v - 0.38) / 0.62
            half_ang = 1.00 + 0.22 * t
            rad_x = 0.188 + 0.026 * t
            rad_y = 0.146 + 0.036 * t
            y_off = -0.014 - 0.022 * t + l_off

        row_v = []
        for c in range(cols):
            u = (c / (cols - 1)) * 2.0 - 1.0
            ang = u * half_ang
            fold = 0.011 * math.sin(u * 7.5 + 0.5) * max(0.0, v - 0.35)
            x = math.sin(ang) * rad_x
            y = y_off - math.cos(ang) * (rad_y + fold)
            row_v.append(bm.verts.new((x, y, z)))
        verts.append(row_v)

    for r in range(rows - 1):
        for c in range(cols - 1):
            bm.faces.new((verts[r][c], verts[r + 1][c], verts[r + 1][c + 1], verts[r][c + 1])).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("WaterproofApron")
    bm.to_mesh(me)
    bm.free()
    apron = bpy.data.objects.new("WaterproofApron", me)
    bpy.context.collection.objects.link(apron)
    apron.data.materials.append(mat_apron)
    sol = apron.modifiers.new(name="Solidify", type="SOLIDIFY")
    sol.thickness = 0.010
    smooth_and_subsurf(apron, 1)

    # Neck strap + waist tie
    l_neck = lean_y * 0.95
    neck_strap = [
        (Vector((-0.070, -0.145 + l_neck, z_top - 0.01)), 0.011, 0.006),
        (Vector((-0.086, -0.090 + l_neck, z_top + 0.10)), 0.011, 0.006),
        (Vector((-0.065,  0.022 + l_neck, z_top + 0.15)), 0.011, 0.006),
        (Vector(( 0.000,  0.068 + l_neck, z_top + 0.14)), 0.011, 0.006),
        (Vector(( 0.065,  0.022 + l_neck, z_top + 0.15)), 0.011, 0.006),
        (Vector(( 0.086, -0.090 + l_neck, z_top + 0.10)), 0.011, 0.006),
        (Vector(( 0.070, -0.145 + l_neck, z_top - 0.01)), 0.011, 0.006),
    ]
    loft_tube("ApronNeckStrap", neck_strap, mat_strap, n_seg=8, subsurf=1, twist_ref=Vector((0, 0, 1)))

    waist_st = []
    for k in range(11):
        a = 1.05 + (k / 10.0) * (math.tau - 2.10)
        waist_st.append((Vector((math.sin(a) * 0.184, -0.01 - math.cos(a) * 0.130, 0.96)), 0.013, 0.007))
    loft_tube("ApronWaistStrap", waist_st, mat_strap, n_seg=8, subsurf=1, twist_ref=Vector((0, 0, 1)))


def build_towel_strip(name, path, mat_towel, half_w_base=0.064):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    cols = 7
    rows = len(path)
    grid = []
    for r, p in enumerate(path):
        v = r / (rows - 1)
        t = (path[min(rows - 1, r + 1)] - path[max(0, r - 1)]).normalized()
        side = Vector((1, 0, 0))
        if abs(t.dot(side)) > 0.85:
            side = Vector((0, 0, 1))
        w_vec = (side - t * side.dot(t)).normalized()
        n_vec = w_vec.cross(t).normalized()
        half_w = half_w_base + 0.010 * math.sin(v * math.pi)
        row_v = []
        for c in range(cols):
            u = c / (cols - 1)
            s_off = (u - 0.5) * 2.0
            ripple = 0.010 * math.cos(s_off * math.pi * 1.5)
            row_v.append(bm.verts.new(p + w_vec * (s_off * half_w) + n_vec * ripple))
        grid.append(row_v)
    for r in range(rows - 1):
        for c in range(cols - 1):
            f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            f.smooth = True
            for lp, uv in zip(f.loops, [
                (c / (cols - 1), r / (rows - 1)),
                ((c + 1) / (cols - 1), r / (rows - 1)),
                ((c + 1) / (cols - 1), (r + 1) / (rows - 1)),
                (c / (cols - 1), (r + 1) / (rows - 1)),
            ]):
                lp[uv_layer].uv = uv
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_towel)
    sol = obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    sol.thickness = 0.011
    smooth_and_subsurf(obj, 1)


def export_maquette(filename):
    # Ensure exact Z=0 grounding before export
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    min_z = 999.0
    max_z = -999.0
    total_f = 0
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            eo = o.evaluated_get(deps)
            me = eo.to_mesh()
            total_f += len(me.polygons)
            for v in me.vertices:
                wz = (eo.matrix_world @ v.co).z
                min_z = min(min_z, wz)
                max_z = max(max_z, wz)
            eo.to_mesh_clear()
    if abs(min_z) > 1e-4:
        for o in bpy.context.scene.objects:
            if o.parent is None:
                o.location.z -= min_z
    path = OUT_RAW / filename
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED {filename:32s} {path.stat().st_size / 1024:6.1f} KB  faces={total_f:5d}  h={max_z - min_z:.3f}m")


# ===========================================================================
# 1. maquette_auctioneer.glb — 老糶手（舉手喊價）
# ===========================================================================
def build_1_auctioneer():
    reset_scene()
    m_skin = make_resin_skin_mat()
    m_hair = make_mat("SilverHair", (0.58, 0.61, 0.65), roughness=0.84)
    m_shirt = make_mat("WorkShirt", (0.20, 0.28, 0.37), roughness=0.86)
    m_apron = make_mat("WetApron", (0.08, 0.12, 0.17), roughness=0.28, metallic=0.05, clearcoat=0.58)
    m_strap = make_mat("Strap", (0.05, 0.07, 0.10), roughness=0.52)
    m_pants = make_mat("Pants", (0.14, 0.17, 0.22), roughness=0.86)
    m_boot = make_mat("RainBoot", (0.06, 0.11, 0.16), roughness=0.18, metallic=0.04, clearcoat=0.78)
    m_sole = make_mat("Sole", (0.36, 0.26, 0.14), roughness=0.72)
    m_towel = make_towel_mat()

    build_boot("Boot_R", (-0.115, 0.035), 0.14, m_boot, m_sole)
    build_boot("Boot_L", ( 0.118, -0.055), -0.18, m_boot, m_sole)

    loft_tube("Leg_R", [(Vector((-0.115, 0.035, 0.31)), 0.063, 0.065), (Vector((-0.112, 0.005, 0.54)), 0.075, 0.079), (Vector((-0.100, 0.012, 0.76)), 0.090, 0.096), (Vector((-0.074, 0.005, 0.90)), 0.098, 0.104)], m_pants)
    loft_tube("Leg_L", [(Vector(( 0.118, -0.055, 0.31)), 0.063, 0.065), (Vector(( 0.114, -0.075, 0.54)), 0.075, 0.079), (Vector(( 0.098, -0.035, 0.76)), 0.090, 0.096), (Vector(( 0.074, -0.005, 0.90)), 0.098, 0.104)], m_pants)
    loft_tube("Pelvis", [(Vector((0, 0, 0.80)), 0.162, 0.106), (Vector((0, -0.005, 0.90)), 0.172, 0.116), (Vector((0, -0.008, 0.98)), 0.166, 0.113)], m_pants, n_seg=16, twist_ref=Vector((1, 0, 0)))

    loft_tube("Torso", [(Vector((0, -0.008, 0.94)), 0.160, 0.112), (Vector((0, -0.018, 1.12)), 0.178, 0.123), (Vector((0, -0.028, 1.30)), 0.212, 0.130), (Vector((0, -0.034, 1.40)), 0.192, 0.110), (Vector((0, -0.042, 1.46)), 0.092, 0.076)], m_shirt, n_seg=18, twist_ref=Vector((1, 0, 0)))
    loft_tube("Neck", [(Vector((0, -0.040, 1.42)), 0.056, 0.054), (Vector((0, -0.048, 1.48)), 0.052, 0.052), (Vector((0, -0.054, 1.53)), 0.050, 0.052)], m_skin, n_seg=14, twist_ref=Vector((1, 0, 0)))
    build_maquette_head(m_skin, m_hair, Vector((0, -0.055, 1.50)), hair_style="swept")

    # Right arm raised calling bids
    loft_tube("R_Sleeve", [(Vector((-0.185, -0.025, 1.35)), 0.074, 0.072), (Vector((-0.275, -0.075, 1.29)), 0.062, 0.060), (Vector((-0.340, -0.145, 1.24)), 0.058, 0.056)], m_shirt, twist_ref=Vector((0, 0, 1)))
    loft_tube("R_Forearm", [(Vector((-0.335, -0.142, 1.24)), 0.046, 0.044), (Vector((-0.365, -0.185, 1.23)), 0.045, 0.043), (Vector((-0.355, -0.255, 1.35)), 0.042, 0.040), (Vector((-0.325, -0.305, 1.49)), 0.031, 0.027)], m_skin, twist_ref=Vector((1, 0, 0)))
    build_sculpted_hand("R_Hand", Vector((-0.325, -0.305, 1.49)), Vector((0.18, -0.32, 0.92)), Vector((0.2, 0.9, 0.2)), m_skin, mode="raise")

    # Left arm forward gesturing
    loft_tube("L_Sleeve", [(Vector((0.185, -0.025, 1.35)), 0.074, 0.072), (Vector((0.255, -0.055, 1.22)), 0.060, 0.058), (Vector((0.285, -0.095, 1.11)), 0.056, 0.054)], m_shirt, twist_ref=Vector((0, 0, 1)))
    loft_tube("L_Forearm", [(Vector((0.282, -0.092, 1.11)), 0.045, 0.043), (Vector((0.292, -0.115, 1.05)), 0.044, 0.042), (Vector((0.248, -0.215, 0.99)), 0.039, 0.037), (Vector((0.198, -0.305, 0.95)), 0.029, 0.025)], m_skin, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("L_Hand", Vector((0.198, -0.305, 0.95)), Vector((-0.30, -0.88, -0.22)), Vector((0, 0, 1)), m_skin, mode="open")

    build_apron(m_apron, m_strap)
    build_towel_strip("ShoulderTowel", [
        Vector((0.125,  0.145, 1.12)), Vector((0.138, 0.125, 1.28)), Vector((0.145, 0.075, 1.42)),
        Vector((0.142,  0.005, 1.475)), Vector((0.132, -0.085, 1.43)), Vector((0.118, -0.155, 1.31)),
        Vector((0.105, -0.178, 1.14)), Vector((0.098, -0.185, 0.96)),
    ], m_towel)
    export_maquette("maquette_auctioneer.glb")


# ===========================================================================
# 2. maquette_auctioneer_inspect.glb — 老糶手（俯身手電筒驗魚）
# ===========================================================================
def build_2_auctioneer_inspect():
    reset_scene()
    m_skin = make_resin_skin_mat()
    m_hair = make_mat("SilverHair", (0.58, 0.61, 0.65), roughness=0.84)
    m_shirt = make_mat("WorkShirt", (0.20, 0.28, 0.37), roughness=0.86)
    m_apron = make_mat("WetApron", (0.08, 0.12, 0.17), roughness=0.28, metallic=0.05, clearcoat=0.58)
    m_strap = make_mat("Strap", (0.05, 0.07, 0.10), roughness=0.52)
    m_pants = make_mat("Pants", (0.14, 0.17, 0.22), roughness=0.86)
    m_boot = make_mat("RainBoot", (0.06, 0.11, 0.16), roughness=0.18, metallic=0.04, clearcoat=0.78)
    m_sole = make_mat("Sole", (0.36, 0.26, 0.14), roughness=0.72)
    m_towel = make_towel_mat()
    m_metal = make_mat("TorchMetal", (0.22, 0.24, 0.28), roughness=0.26, metallic=0.88)
    m_lens = make_mat("TorchLED", (1.0, 0.90, 0.65), roughness=0.10, emission=(1.0, 0.85, 0.45), emit_str=4.5)

    build_boot("Boot_R", (-0.120, 0.025), 0.12, m_boot, m_sole)
    build_boot("Boot_L", ( 0.120, -0.045), -0.14, m_boot, m_sole)

    loft_tube("Leg_R", [(Vector((-0.120, 0.025, 0.31)), 0.063, 0.065), (Vector((-0.115, -0.005, 0.54)), 0.075, 0.079), (Vector((-0.102, 0.015, 0.76)), 0.090, 0.096), (Vector((-0.074, 0.015, 0.90)), 0.098, 0.104)], m_pants)
    loft_tube("Leg_L", [(Vector(( 0.120, -0.045, 0.31)), 0.063, 0.065), (Vector(( 0.115, -0.072, 0.54)), 0.075, 0.079), (Vector(( 0.098, -0.025, 0.76)), 0.090, 0.096), (Vector(( 0.074, 0.005, 0.90)), 0.098, 0.104)], m_pants)
    loft_tube("Pelvis", [(Vector((0, 0.010, 0.80)), 0.162, 0.106), (Vector((0, 0.005, 0.90)), 0.172, 0.116), (Vector((0, -0.005, 0.98)), 0.166, 0.113)], m_pants, n_seg=16, twist_ref=Vector((1, 0, 0)))

    # Torso leaning forward (~14 degrees) inspecting fish
    loft_tube("Torso", [(Vector((0, -0.005, 0.94)), 0.160, 0.112), (Vector((0, -0.048, 1.11)), 0.178, 0.123), (Vector((0, -0.095, 1.28)), 0.210, 0.130), (Vector((0, -0.122, 1.38)), 0.190, 0.110), (Vector((0, -0.145, 1.44)), 0.092, 0.076)], m_shirt, n_seg=18, twist_ref=Vector((1, 0, 0)))
    loft_tube("Neck", [(Vector((0, -0.142, 1.40)), 0.056, 0.054), (Vector((0, -0.162, 1.46)), 0.052, 0.052), (Vector((0, -0.178, 1.51)), 0.050, 0.052)], m_skin, n_seg=14, twist_ref=Vector((1, 0, 0)))
    build_maquette_head(m_skin, m_hair, Vector((0, -0.178, 1.48)), pitch=0.26, yaw=-0.08, hair_style="swept")

    # Right arm reaching forward-down holding glowing market LED flashlight
    loft_tube("R_Sleeve", [(Vector((-0.185, -0.095, 1.33)), 0.074, 0.072), (Vector((-0.240, -0.145, 1.18)), 0.060, 0.058), (Vector((-0.260, -0.195, 1.07)), 0.056, 0.054)], m_shirt, twist_ref=Vector((0, 0, 1)))
    loft_tube("R_Forearm", [(Vector((-0.258, -0.192, 1.07)), 0.045, 0.043), (Vector((-0.252, -0.235, 1.02)), 0.044, 0.042), (Vector((-0.195, -0.345, 0.96)), 0.038, 0.036), (Vector((-0.145, -0.425, 0.91)), 0.029, 0.025)], m_skin, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("R_Hand", Vector((-0.145, -0.425, 0.91)), Vector((0.25, -0.78, -0.56)), Vector((0, 0, 1)), m_skin, mode="grip")

    # Metallic LED flashlight in right hand aimed down-forward at crate!
    torch_dir = Vector((0.18, -0.76, -0.62)).normalized()
    t_center = Vector((-0.11, -0.49, 0.85))
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.024, depth=0.20, location=t_center)
    torch = bpy.context.active_object
    torch.rotation_euler = torch_dir.to_track_quat('Z', 'Y').to_euler()
    torch.data.materials.append(m_metal)
    smooth_and_subsurf(torch, 0)

    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.034, depth=0.05, location=t_center + torch_dir * 0.11)
    thead = bpy.context.active_object
    thead.rotation_euler = torch_dir.to_track_quat('Z', 'Y').to_euler()
    thead.data.materials.append(m_metal)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.028, location=t_center + torch_dir * 0.135)
    tlens = bpy.context.active_object
    tlens.scale = (1.0, 1.0, 0.35)
    tlens.rotation_euler = torch_dir.to_track_quat('Z', 'Y').to_euler()
    tlens.data.materials.append(m_lens)

    # Left arm bent resting thoughtfully near hip/apron
    loft_tube("L_Sleeve", [(Vector((0.185, -0.095, 1.33)), 0.074, 0.072), (Vector((0.245, -0.075, 1.18)), 0.060, 0.058), (Vector((0.268, -0.065, 1.06)), 0.056, 0.054)], m_shirt, twist_ref=Vector((0, 0, 1)))
    loft_tube("L_Forearm", [(Vector((0.266, -0.065, 1.06)), 0.045, 0.043), (Vector((0.270, -0.065, 1.01)), 0.044, 0.042), (Vector((0.235, -0.145, 0.94)), 0.038, 0.036), (Vector((0.185, -0.195, 0.90)), 0.029, 0.025)], m_skin, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("L_Hand", Vector((0.185, -0.195, 0.90)), Vector((-0.55, -0.75, -0.35)), Vector((0, 0, 1)), m_skin, mode="open")

    build_apron(m_apron, m_strap, lean_y=-0.08)
    build_towel_strip("NeckTowel", [
        Vector((0.115, -0.01, 1.12)), Vector((0.125, -0.02, 1.28)), Vector((0.125, -0.06, 1.40)),
        Vector((0.115, -0.12, 1.44)), Vector((0.105, -0.20, 1.37)), Vector((0.095, -0.24, 1.22)),
        Vector((0.088, -0.25, 1.04)),
    ], m_towel, half_w_base=0.058)
    export_maquette("maquette_auctioneer_inspect.glb")


# ===========================================================================
# 3. maquette_buyer.glb — 日料主廚／資深老買家（鴨舌帽＋深靛藍廚師外套＋採購夾板）
# ===========================================================================
def build_3_buyer():
    reset_scene()
    m_skin = make_resin_skin_mat(warmth=-0.1)
    m_hair = make_mat("DarkHair", (0.09, 0.10, 0.12), roughness=0.86)
    m_cap = make_mat("BuyerCap", (0.11, 0.13, 0.17), roughness=0.82)
    m_coat = make_mat("ChefJacket", (0.12, 0.16, 0.23), roughness=0.84)
    m_collar = make_mat("InnerCollar", (0.88, 0.86, 0.80), roughness=0.84)
    m_pants = make_mat("DarkPants", (0.10, 0.11, 0.14), roughness=0.86)
    m_boot = make_mat("MarketBoot", (0.07, 0.08, 0.10), roughness=0.22, clearcoat=0.72)
    m_sole = make_mat("BootSole", (0.28, 0.24, 0.20), roughness=0.74)
    m_board = make_mat("ClipBoard", (0.48, 0.52, 0.58), roughness=0.30, metallic=0.82)
    m_paper = make_mat("OrderSheet", (0.92, 0.90, 0.84), roughness=0.84)
    m_gold = make_mat("BrassBtn", (0.84, 0.66, 0.34), roughness=0.28, metallic=0.88)

    build_boot("Boot_R", (-0.112, -0.025),  0.15, m_boot, m_sole, height=0.33)
    build_boot("Boot_L", ( 0.112,  0.030), -0.12, m_boot, m_sole, height=0.33)

    loft_tube("Leg_R", [(Vector((-0.112, -0.025, 0.30)), 0.062, 0.064), (Vector((-0.108, -0.040, 0.53)), 0.074, 0.078), (Vector((-0.095, -0.015, 0.75)), 0.088, 0.094), (Vector((-0.072, 0.0, 0.89)), 0.096, 0.102)], m_pants)
    loft_tube("Leg_L", [(Vector(( 0.112,  0.030, 0.30)), 0.062, 0.064), (Vector(( 0.108,  0.010, 0.53)), 0.074, 0.078), (Vector(( 0.095,  0.012, 0.75)), 0.088, 0.094), (Vector(( 0.072, 0.0, 0.89)), 0.096, 0.102)], m_pants)
    loft_tube("Pelvis", [(Vector((0, 0, 0.78)), 0.160, 0.106), (Vector((0, 0, 0.89)), 0.170, 0.116), (Vector((0, -0.005, 0.97)), 0.165, 0.112)], m_pants, n_seg=16, twist_ref=Vector((1, 0, 0)))

    # Crisp double-breasted Japanese chef work jacket extending neatly past hips (z=0.76..1.44)
    loft_tube("ChefCoat", [
        (Vector((0, -0.004, 0.76)), 0.190, 0.132),  # jacket lower hem
        (Vector((0, -0.008, 0.94)), 0.172, 0.120),  # waist taper
        (Vector((0, -0.016, 1.12)), 0.184, 0.128),  # chest
        (Vector((0, -0.024, 1.29)), 0.210, 0.132),  # shoulders
        (Vector((0, -0.028, 1.39)), 0.188, 0.110),
        (Vector((0, -0.034, 1.45)), 0.092, 0.078),  # mandarin collar
    ], m_coat, n_seg=18, twist_ref=Vector((1, 0, 0)))

    # Subtle cream inner chef collar trim + 4 brass double-breasted buttons
    loft_tube("InnerCollar", [(Vector((0, -0.036, 1.42)), 0.072, 0.066), (Vector((0, -0.040, 1.465)), 0.066, 0.062)], m_collar, n_seg=14, twist_ref=Vector((1, 0, 0)))
    for bz in (1.06, 1.16, 1.26, 1.34):
        for bx in (-0.045, 0.045):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.010, location=(bx, -0.145, bz))
            btn = bpy.context.active_object
            btn.scale = (1.0, 0.45, 1.0)
            btn.data.materials.append(m_gold)

    loft_tube("Neck", [(Vector((0, -0.036, 1.43)), 0.054, 0.052), (Vector((0, -0.044, 1.51)), 0.050, 0.050)], m_skin, n_seg=14, twist_ref=Vector((1, 0, 0)))
    build_maquette_head(m_skin, m_hair, Vector((0, -0.046, 1.48)), pitch=0.08, hair_style="cap", mat_cap=m_cap)

    # Left arm cradling aluminum auction clipboard + order sheet
    loft_tube("L_Arm", [(Vector((0.182, -0.020, 1.33)), 0.072, 0.070), (Vector((0.235, -0.045, 1.14)), 0.058, 0.056), (Vector((0.242, -0.095, 1.04)), 0.054, 0.052), (Vector((0.185, -0.225, 1.05)), 0.046, 0.044), (Vector((0.115, -0.285, 1.08)), 0.034, 0.030)], m_coat, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("L_Hand", Vector((0.115, -0.285, 1.08)), Vector((-0.45, -0.75, 0.45)), Vector((0, 0, 1)), m_skin, mode="grip")

    # Clipboard tucked smoothly in left forearm
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.14, -0.28, 1.15))
    cb = bpy.context.active_object
    cb.scale = (0.21, 0.012, 0.28)
    cb.rotation_euler = (-0.52, -0.18, 0.25)
    add_bevel(cb, 0.004, 2)
    cb.data.materials.append(m_board)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.135, -0.286, 1.155))
    pg = bpy.context.active_object
    pg.scale = (0.18, 0.006, 0.24)
    pg.rotation_euler = (-0.52, -0.18, 0.25)
    pg.data.materials.append(m_paper)

    # Right arm reaching slightly forward evaluating fish / bidding quietly
    loft_tube("R_Arm", [(Vector((-0.182, -0.020, 1.33)), 0.072, 0.070), (Vector((-0.245, -0.065, 1.16)), 0.058, 0.056), (Vector((-0.255, -0.125, 1.06)), 0.054, 0.052), (Vector((-0.215, -0.245, 1.00)), 0.045, 0.043)], m_coat, twist_ref=Vector((0, 0, 1)))
    loft_tube("R_Wrist", [(Vector((-0.212, -0.245, 1.00)), 0.035, 0.033), (Vector((-0.185, -0.310, 0.98)), 0.028, 0.025)], m_skin, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("R_Hand", Vector((-0.185, -0.310, 0.98)), Vector((0.35, -0.88, -0.15)), Vector((0, 0, 1)), m_skin, mode="open")

    export_maquette("maquette_buyer.glb")


# ===========================================================================
# 4. maquette_apprentice.glb — 魚行中青代學徒（短袖工作服＋寶藍圍裙＋雙手端魚籃）
# ===========================================================================
def build_4_apprentice():
    reset_scene()
    m_skin = make_resin_skin_mat(warmth=0.1)
    m_hair = make_mat("YouthHair", (0.08, 0.09, 0.11), roughness=0.84)
    m_tee = make_mat("WorkTee", (0.22, 0.26, 0.24), roughness=0.86)
    m_apron = make_mat("TealApron", (0.10, 0.28, 0.42), roughness=0.26, metallic=0.04, clearcoat=0.62)
    m_strap = make_mat("ApronStrap", (0.06, 0.12, 0.18), roughness=0.52)
    m_pants = make_mat("WorkPants", (0.14, 0.16, 0.20), roughness=0.86)
    m_boot = make_mat("RainBoot", (0.08, 0.14, 0.20), roughness=0.18, clearcoat=0.76)
    m_sole = make_mat("BootSole", (0.34, 0.25, 0.15), roughness=0.72)
    m_basket = make_mat("FishBasketBlue", (0.12, 0.44, 0.72), roughness=0.38, metallic=0.06, clearcoat=0.35)
    m_ice = make_mat("BasketIce", (0.72, 0.92, 1.0), roughness=0.12, clearcoat=0.95)

    build_boot("Boot_R", (-0.118,  0.025),  0.12, m_boot, m_sole)
    build_boot("Boot_L", ( 0.118, -0.035), -0.14, m_boot, m_sole)

    loft_tube("Leg_R", [(Vector((-0.118,  0.025, 0.31)), 0.060, 0.062), (Vector((-0.112, -0.005, 0.54)), 0.072, 0.076), (Vector((-0.098, 0.010, 0.76)), 0.086, 0.092), (Vector((-0.072, 0.005, 0.90)), 0.094, 0.100)], m_pants)
    loft_tube("Leg_L", [(Vector(( 0.118, -0.035, 0.31)), 0.060, 0.062), (Vector(( 0.112, -0.055, 0.54)), 0.072, 0.076), (Vector(( 0.096, -0.020, 0.76)), 0.086, 0.092), (Vector(( 0.072, 0.000, 0.90)), 0.094, 0.100)], m_pants)
    loft_tube("Pelvis", [(Vector((0, 0, 0.80)), 0.156, 0.102), (Vector((0, 0, 0.90)), 0.165, 0.112), (Vector((0, -0.005, 0.98)), 0.158, 0.108)], m_pants, n_seg=16, twist_ref=Vector((1, 0, 0)))

    loft_tube("Torso", [(Vector((0, -0.005, 0.94)), 0.154, 0.108), (Vector((0, -0.010, 1.12)), 0.170, 0.118), (Vector((0, -0.016, 1.30)), 0.200, 0.124), (Vector((0, -0.020, 1.40)), 0.180, 0.105), (Vector((0, -0.024, 1.46)), 0.086, 0.072)], m_tee, n_seg=18, twist_ref=Vector((1, 0, 0)))
    loft_tube("Neck", [(Vector((0, -0.024, 1.42)), 0.052, 0.050), (Vector((0, -0.028, 1.52)), 0.048, 0.048)], m_skin, n_seg=14, twist_ref=Vector((1, 0, 0)))
    build_maquette_head(m_skin, m_hair, Vector((0, -0.030, 1.49)), pitch=0.06, hair_style="short")

    # Both arms cradling a molded blue fish basket at waist height!
    for side in (-1, 1):
        s_tag = "R" if side < 0 else "L"
        loft_tube(f"{s_tag}_Sleeve", [(Vector((side * 0.178, -0.016, 1.34)), 0.068, 0.066), (Vector((side * 0.238, -0.040, 1.22)), 0.056, 0.054), (Vector((side * 0.258, -0.062, 1.14)), 0.052, 0.050)], m_tee, twist_ref=Vector((0, 0, 1)))
        loft_tube(f"{s_tag}_Forearm", [(Vector((side * 0.256, -0.060, 1.14)), 0.042, 0.040), (Vector((side * 0.266, -0.095, 1.03)), 0.042, 0.040), (Vector((side * 0.245, -0.215, 0.99)), 0.036, 0.034), (Vector((side * 0.218, -0.300, 1.00)), 0.028, 0.024)], m_skin, twist_ref=Vector((0, 0, 1)))
        build_sculpted_hand(f"{s_tag}_Hand", Vector((side * 0.218, -0.300, 1.00)), Vector((-side * 0.30, -0.88, 0.15)), Vector((0, 0, 1)), m_skin, mode="grip")

    # Sculpted Cobalt-Blue Fish Basket held at (0, -0.34, 0.96)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.0, -0.35, 0.94))
    bsk = bpy.context.active_object
    bsk.scale = (0.44, 0.30, 0.20)
    add_bevel(bsk, 0.018, 2)
    bsk.data.materials.append(m_basket)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.0, -0.35, 1.04))
    rim = bpy.context.active_object
    rim.scale = (0.47, 0.33, 0.032)
    add_bevel(rim, 0.008, 2)
    rim.data.materials.append(m_basket)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.0, -0.35, 1.01))
    ice = bpy.context.active_object
    ice.scale = (0.40, 0.26, 0.05)
    ice.data.materials.append(m_ice)

    build_apron(m_apron, m_strap, lean_y=0.0)
    export_maquette("maquette_apprentice.glb")


# ===========================================================================
# 5. maquette_guide.glb — 食魚教育／雨都漫步導覽員（暖沙色防風雨衣＋低馬尾＋斜背包＋食魚圖鑑）
# ===========================================================================
def build_5_guide():
    reset_scene()
    m_skin = make_resin_skin_mat(warmth=0.25)
    m_hair = make_mat("DarkHair", (0.10, 0.09, 0.08), roughness=0.82)
    m_parka = make_mat("OchreParka", (0.72, 0.56, 0.34), roughness=0.72, clearcoat=0.18)
    m_pants = make_mat("SlimPants", (0.14, 0.17, 0.22), roughness=0.84)
    m_boot = make_mat("AnkleBoot", (0.12, 0.10, 0.09), roughness=0.35, clearcoat=0.45)
    m_sole = make_mat("Sole", (0.28, 0.24, 0.20), roughness=0.74)
    m_bag = make_mat("CanvasBag", (0.16, 0.19, 0.24), roughness=0.86)
    m_cover = make_mat("GuideCover", (0.12, 0.32, 0.48), roughness=0.58)
    m_page = make_mat("GuidePage", (0.94, 0.91, 0.84), roughness=0.84)

    build_boot("Boot_R", (-0.095,  0.020),  0.10, m_boot, m_sole, height=0.21, slim=0.86)
    build_boot("Boot_L", ( 0.095, -0.030), -0.14, m_boot, m_sole, height=0.21, slim=0.86)

    loft_tube("Leg_R", [(Vector((-0.095,  0.020, 0.19)), 0.048, 0.050), (Vector((-0.092, -0.005, 0.50)), 0.062, 0.066), (Vector((-0.082, 0.008, 0.72)), 0.076, 0.082), (Vector((-0.062, 0.002, 0.86)), 0.084, 0.090)], m_pants)
    loft_tube("Leg_L", [(Vector(( 0.095, -0.030, 0.19)), 0.048, 0.050), (Vector(( 0.092, -0.048, 0.50)), 0.062, 0.066), (Vector(( 0.082, -0.015, 0.72)), 0.076, 0.082), (Vector(( 0.062, -0.002, 0.86)), 0.084, 0.090)], m_pants)

    # Tailored warm ochre A-line waterproof rain parka (mid-thigh to raised collar)
    loft_tube("ParkaBody", [
        (Vector((0, -0.004, 0.68)), 0.198, 0.138),  # flared parka hem
        (Vector((0, -0.006, 0.88)), 0.162, 0.114),  # cinched waist
        (Vector((0, -0.010, 1.08)), 0.158, 0.112),  # torso
        (Vector((0, -0.016, 1.24)), 0.178, 0.114),  # shoulders
        (Vector((0, -0.018, 1.34)), 0.156, 0.096),
        (Vector((0, -0.020, 1.40)), 0.084, 0.074),  # collar
    ], m_parka, n_seg=18, twist_ref=Vector((1, 0, 0)))

    # Sculpted folded rain hood draped around back of collar
    hood_st = [
        (Vector((-0.092, -0.030, 1.36)), 0.028, 0.022),
        (Vector((-0.105,  0.045, 1.35)), 0.038, 0.032),
        (Vector(( 0.000,  0.112, 1.33)), 0.052, 0.038),
        (Vector(( 0.105,  0.045, 1.35)), 0.038, 0.032),
        (Vector(( 0.092, -0.030, 1.36)), 0.028, 0.022),
    ]
    loft_tube("ParkaHood", hood_st, m_parka, n_seg=12, twist_ref=Vector((0, 0, 1)))

    loft_tube("Neck", [(Vector((0, -0.020, 1.38)), 0.044, 0.044), (Vector((0, -0.024, 1.46)), 0.042, 0.042)], m_skin, n_seg=14, twist_ref=Vector((1, 0, 0)))
    build_maquette_head(m_skin, m_hair, Vector((0, -0.026, 1.43)), pitch=0.02, hair_style="ponytail", scale_h=0.94)

    # Crossbody canvas messenger bag strap + satchel on right hip (-X)
    strap_pts = [
        (Vector(( 0.098, -0.085, 1.35)), 0.018, 0.006),
        (Vector(( 0.045, -0.125, 1.18)), 0.018, 0.006),
        (Vector((-0.045, -0.128, 1.02)), 0.018, 0.006),
        (Vector((-0.145, -0.085, 0.86)), 0.018, 0.006),
        (Vector((-0.185,  0.010, 0.78)), 0.018, 0.006),
        (Vector((-0.135,  0.110, 0.96)), 0.018, 0.006),
        (Vector(( 0.010,  0.128, 1.18)), 0.018, 0.006),
        (Vector(( 0.098,  0.075, 1.34)), 0.018, 0.006),
    ]
    loft_tube("BagStrap", strap_pts, m_bag, n_seg=8, twist_ref=Vector((0, 0, 1)))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.195, 0.02, 0.72))
    satchel = bpy.context.active_object
    satchel.scale = (0.08, 0.22, 0.20)
    satchel.rotation_euler = (0.05, 0.14, 0.10)
    add_bevel(satchel, 0.014, 2)
    satchel.data.materials.append(m_bag)

    # Left arm cradling open marine fish guidebook
    loft_tube("L_Arm", [(Vector((0.158, -0.015, 1.28)), 0.058, 0.056), (Vector((0.208, -0.045, 1.10)), 0.048, 0.046), (Vector((0.215, -0.095, 1.02)), 0.044, 0.042), (Vector((0.152, -0.210, 1.03)), 0.038, 0.036)], m_parka, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("L_Hand", Vector((0.150, -0.212, 1.03)), Vector((-0.45, -0.78, 0.35)), Vector((0, 0, 1)), m_skin, mode="open")

    # Open illustrated marine guidebook resting on left palm
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0.09 + side * 0.068, -0.275, 1.09))
        bk = bpy.context.active_object
        bk.scale = (0.14, 0.010, 0.21)
        bk.rotation_euler = (-0.58, side * 0.22, 0.15)
        add_bevel(bk, 0.003, 2)
        bk.data.materials.append(m_cover)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0.09 + side * 0.066, -0.279, 1.096))
        pg = bpy.context.active_object
        pg.scale = (0.125, 0.006, 0.19)
        pg.rotation_euler = (-0.58, side * 0.22, 0.15)
        pg.data.materials.append(m_page)

    # Right arm raised gently in open guiding gesture
    loft_tube("R_Arm", [(Vector((-0.158, -0.015, 1.28)), 0.058, 0.056), (Vector((-0.225, -0.055, 1.13)), 0.048, 0.046), (Vector((-0.255, -0.115, 1.06)), 0.044, 0.042), (Vector((-0.235, -0.225, 1.13)), 0.038, 0.036)], m_parka, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("R_Hand", Vector((-0.232, -0.228, 1.13)), Vector((0.20, -0.78, 0.55)), Vector((0, 0, 1)), m_skin, mode="raise")

    export_maquette("maquette_guide.glb")


# ===========================================================================
# 6. maquette_dp.glb — A 機攝影師（李丞凱：機能連帽外套＋雙手操作 Sony ZV-E1 單腳架）
# ===========================================================================
def build_6_dp():
    reset_scene()
    m_skin = make_resin_skin_mat(warmth=0.05)
    m_hair = make_mat("DarkHair", (0.08, 0.09, 0.11), roughness=0.84)
    m_jacket = make_mat("TechJacket", (0.13, 0.16, 0.21), roughness=0.78)
    m_pants = make_mat("CargoPants", (0.10, 0.12, 0.15), roughness=0.86)
    m_boot = make_mat("FieldBoot", (0.06, 0.07, 0.09), roughness=0.28, clearcoat=0.55)
    m_sole = make_mat("Sole", (0.24, 0.24, 0.26), roughness=0.72)
    m_cam = make_mat("CamBody", (0.08, 0.09, 0.11), roughness=0.36, metallic=0.45)
    m_metal = make_mat("CarbonMetal", (0.22, 0.24, 0.28), roughness=0.24, metallic=0.88)
    m_orange = make_mat("SonyOrange", (0.94, 0.42, 0.12), roughness=0.22, metallic=0.82)
    m_glass = make_mat("LensGlass", (0.06, 0.18, 0.38), roughness=0.04, metallic=0.25, clearcoat=1.0, emission=(0.12, 0.34, 0.65), emit_str=0.5)
    m_rec = make_mat("RecLED", (1.0, 0.10, 0.06), roughness=0.12, emission=(1.0, 0.12, 0.08), emit_str=4.5)
    m_fur = make_mat("Deadcat", (0.26, 0.28, 0.32), roughness=0.96)

    # Planted shooting stance (wider base, slight athletic crouch)
    build_boot("Boot_R", (-0.155,  0.040),  0.18, m_boot, m_sole, height=0.24)
    build_boot("Boot_L", ( 0.145, -0.085), -0.22, m_boot, m_sole, height=0.24)

    loft_tube("Leg_R", [(Vector((-0.155,  0.040, 0.22)), 0.062, 0.064), (Vector((-0.142, -0.025, 0.50)), 0.078, 0.082), (Vector((-0.112, 0.015, 0.72)), 0.092, 0.098), (Vector((-0.078, 0.010, 0.86)), 0.098, 0.104)], m_pants)
    loft_tube("Leg_L", [(Vector(( 0.145, -0.085, 0.22)), 0.062, 0.064), (Vector(( 0.132, -0.125, 0.50)), 0.078, 0.082), (Vector(( 0.102, -0.045, 0.72)), 0.092, 0.098), (Vector(( 0.075, -0.005, 0.86)), 0.098, 0.104)], m_pants)
    loft_tube("Pelvis", [(Vector((0, 0.005, 0.76)), 0.162, 0.106), (Vector((0, 0, 0.86)), 0.172, 0.116), (Vector((0, -0.010, 0.94)), 0.164, 0.112)], m_pants, n_seg=16, twist_ref=Vector((1, 0, 0)))

    # Technical dark slate field jacket leaning slightly into camera viewfinder
    loft_tube("Torso", [
        (Vector((0, -0.008, 0.84)), 0.174, 0.122),
        (Vector((0, -0.022, 1.04)), 0.172, 0.120),
        (Vector((0, -0.045, 1.24)), 0.206, 0.128),
        (Vector((0, -0.056, 1.35)), 0.186, 0.110),
        (Vector((0, -0.065, 1.42)), 0.096, 0.082),  # high jacket collar
    ], m_jacket, n_seg=18, twist_ref=Vector((1, 0, 0)))

    # Folded hoodie hood at back
    loft_tube("Hood", [(Vector((-0.095, -0.06, 1.38)), 0.030, 0.024), (Vector((0, 0.075, 1.34)), 0.052, 0.040), (Vector((0.095, -0.06, 1.38)), 0.030, 0.024)], m_jacket, n_seg=12, twist_ref=Vector((0, 0, 1)))

    loft_tube("Neck", [(Vector((0, -0.065, 1.39)), 0.052, 0.050), (Vector((0, -0.078, 1.47)), 0.048, 0.048)], m_skin, n_seg=14, twist_ref=Vector((1, 0, 0)))
    build_maquette_head(m_skin, m_hair, Vector((0, -0.082, 1.44)), pitch=0.14, hair_style="short")

    # Both arms bent forward bracing Sony ZV-E1 camera at chest/eye level (0, -0.34, 1.34)!
    loft_tube("R_Arm", [(Vector((-0.182, -0.045, 1.30)), 0.068, 0.066), (Vector((-0.235, -0.125, 1.15)), 0.056, 0.054), (Vector((-0.215, -0.215, 1.18)), 0.050, 0.048), (Vector((-0.118, -0.305, 1.31)), 0.040, 0.038)], m_jacket, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("R_Hand", Vector((-0.115, -0.308, 1.31)), Vector((0.35, -0.85, 0.25)), Vector((0, 0, 1)), m_skin, mode="grip")

    loft_tube("L_Arm", [(Vector((0.182, -0.045, 1.30)), 0.068, 0.066), (Vector((0.215, -0.145, 1.14)), 0.056, 0.054), (Vector((0.175, -0.245, 1.18)), 0.050, 0.048), (Vector((0.085, -0.365, 1.29)), 0.040, 0.038)], m_jacket, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("L_Hand", Vector((0.082, -0.368, 1.29)), Vector((-0.45, -0.80, 0.28)), Vector((0, 0, 1)), m_skin, mode="grip")

    # Miniature Sony ZV-E1 Cinema Camera + Carbon Monopod planted flush at Z=0!
    cam_pos = Vector((0.0, -0.36, 1.33))
    # Monopod shaft straight down to ground foot
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.015, depth=1.24, location=(0.0, -0.36, 0.62))
    pole = bpy.context.active_object
    pole.data.materials.append(m_metal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.055, depth=0.022, location=(0.0, -0.36, 0.011))
    mfoot = bpy.context.active_object
    mfoot.data.materials.append(m_boot)

    # Camera body
    bpy.ops.mesh.primitive_cube_add(size=1, location=cam_pos)
    cbody = bpy.context.active_object
    cbody.scale = (0.18, 0.095, 0.115)
    add_bevel(cbody, 0.012, 2)
    cbody.data.materials.append(m_cam)

    # 24-70mm lens pointing forward (-Y) + iconic Sony orange ring + glowing front glass
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.048, depth=0.145, location=(0.0, -0.46, 1.33))
    lens = bpy.context.active_object
    lens.rotation_euler = (math.pi / 2, 0, 0)
    lens.data.materials.append(m_cam)
    smooth_and_subsurf(lens, 0)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.050, minor_radius=0.005, location=(0.0, -0.415, 1.33))
    oring = bpy.context.active_object
    oring.rotation_euler = (math.pi / 2, 0, 0)
    oring.data.materials.append(m_orange)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=0.042, location=(0.0, -0.53, 1.33))
    gl = bpy.context.active_object
    gl.scale = (1.0, 0.25, 1.0)
    gl.data.materials.append(m_glass)

    # Glowing REC tally light + fuzzy deadcat shotgun mic on hotshoe
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.009, location=(-0.06, -0.41, 1.37))
    rec = bpy.context.active_object
    rec.data.materials.append(m_rec)

    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.025, depth=0.15, location=(0.0, -0.40, 1.43))
    mic = bpy.context.active_object
    mic.rotation_euler = (math.pi / 2, 0, 0)
    mic.data.materials.append(m_fur)

    export_maquette("maquette_dp.glb")


# ===========================================================================
# 7. maquette_sound.glb — B 音收音師（孔祥暐：監聽耳機＋胸前混音包＋高舉碳纖槍麥）
# ===========================================================================
def build_7_sound():
    reset_scene()
    m_skin = make_resin_skin_mat(warmth=0.05)
    m_hair = make_mat("DarkHair", (0.09, 0.10, 0.12), roughness=0.84)
    m_shirt = make_mat("NavySleeve", (0.14, 0.21, 0.30), roughness=0.86)
    m_vest = make_mat("UtilityVest", (0.10, 0.12, 0.15), roughness=0.80)
    m_pants = make_mat("CargoPants", (0.11, 0.13, 0.16), roughness=0.86)
    m_boot = make_mat("FieldBoot", (0.06, 0.08, 0.10), roughness=0.26, clearcoat=0.58)
    m_sole = make_mat("Sole", (0.26, 0.24, 0.22), roughness=0.72)
    m_metal = make_mat("BoomCarbon", (0.20, 0.22, 0.26), roughness=0.25, metallic=0.88)
    m_hp = make_mat("HeadphoneMat", (0.12, 0.14, 0.18), roughness=0.32, metallic=0.45, clearcoat=0.4)
    m_fur = make_mat("BlimpDeadcat", (0.28, 0.30, 0.34), roughness=0.96)
    m_led = make_mat("MeterLED", (0.22, 0.90, 0.50), roughness=0.15, emission=(0.20, 0.88, 0.45), emit_str=3.5)

    build_boot("Boot_R", (-0.120,  0.030),  0.14, m_boot, m_sole, height=0.26)
    build_boot("Boot_L", ( 0.120, -0.045), -0.16, m_boot, m_sole, height=0.26)

    loft_tube("Leg_R", [(Vector((-0.120,  0.030, 0.24)), 0.060, 0.062), (Vector((-0.114, -0.005, 0.53)), 0.072, 0.076), (Vector((-0.098, 0.010, 0.75)), 0.086, 0.092), (Vector((-0.072, 0.005, 0.89)), 0.094, 0.100)], m_pants)
    loft_tube("Leg_L", [(Vector(( 0.120, -0.045, 0.24)), 0.060, 0.062), (Vector(( 0.114, -0.065, 0.53)), 0.072, 0.076), (Vector(( 0.096, -0.025, 0.75)), 0.086, 0.092), (Vector(( 0.072, 0.000, 0.89)), 0.094, 0.100)], m_pants)
    loft_tube("Pelvis", [(Vector((0, 0, 0.79)), 0.156, 0.102), (Vector((0, 0, 0.89)), 0.166, 0.112), (Vector((0, -0.005, 0.97)), 0.160, 0.108)], m_pants, n_seg=16, twist_ref=Vector((1, 0, 0)))

    # Navy shirt + charcoal utility sound vest
    loft_tube("TorsoVest", [(Vector((0, -0.005, 0.91)), 0.164, 0.114), (Vector((0, -0.012, 1.11)), 0.176, 0.122), (Vector((0, -0.018, 1.29)), 0.204, 0.126), (Vector((0, -0.022, 1.39)), 0.184, 0.106), (Vector((0, -0.026, 1.45)), 0.088, 0.074)], m_vest, n_seg=18, twist_ref=Vector((1, 0, 0)))
    loft_tube("Neck", [(Vector((0, -0.026, 1.42)), 0.052, 0.050), (Vector((0, -0.030, 1.52)), 0.048, 0.048)], m_skin, n_seg=14, twist_ref=Vector((1, 0, 0)))
    head_base = Vector((0, -0.032, 1.49))
    build_maquette_head(m_skin, m_hair, head_base, pitch=0.04, hair_style="short")

    # Studio Over-Ear Monitoring Headphones!
    hp_arc = []
    for k in range(11):
        ang = -math.pi * 0.48 + (k / 10.0) * (math.pi * 0.96)
        hx = math.sin(ang) * 0.102
        hz = 1.62 + math.cos(ang) * 0.158
        hp_arc.append((Vector((hx, -0.022, hz)), 0.014, 0.007))
    loft_tube("Headband", hp_arc, m_hp, n_seg=8, twist_ref=Vector((0, -1, 0)))
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.046, depth=0.036, location=(side * 0.098, -0.022, 1.61))
        cup = bpy.context.active_object
        cup.rotation_euler = (0, math.pi / 2, 0)
        cup.data.materials.append(m_hp)
        smooth_and_subsurf(cup, 1)

    # Chest field audio mixer/recorder bag with glowing green -6dB meter LED!
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.0, -0.175, 1.04))
    bag = bpy.context.active_object
    bag.scale = (0.24, 0.11, 0.15)
    add_bevel(bag, 0.014, 2)
    bag.data.materials.append(m_vest)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.0, -0.225, 1.115))
    led = bpy.context.active_object
    led.scale = (0.11, 0.014, 0.014)
    led.data.materials.append(m_led)

    # Both arms gripping carbon boom pole angled forward-upward!
    # Boom pole line from right hand (rear anchor) through left hand (front fulcrum) out to fuzzy shotgun mic
    p_rear = Vector((-0.18, -0.24, 1.18))
    p_front = Vector((0.12, -0.44, 1.38))
    pole_dir = (p_front - p_rear).normalized()

    loft_tube("R_Arm", [(Vector((-0.182, -0.018, 1.34)), 0.068, 0.066), (Vector((-0.245, -0.075, 1.18)), 0.056, 0.054), (Vector((-0.242, -0.145, 1.13)), 0.050, 0.048), (p_rear, 0.036, 0.034)], m_shirt, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("R_Hand", p_rear, pole_dir, Vector((0, 0, 1)), m_skin, mode="grip")

    loft_tube("L_Arm", [(Vector((0.182, -0.018, 1.34)), 0.068, 0.066), (Vector((0.235, -0.105, 1.24)), 0.056, 0.054), (Vector((0.215, -0.245, 1.28)), 0.050, 0.048), (p_front, 0.036, 0.034)], m_shirt, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand("L_Hand", p_front, pole_dir, Vector((0, 0, 1)), m_skin, mode="grip")

    # Carbon boom pole + furry directional shotgun blimp mic at tip
    p_start = p_rear - pole_dir * 0.22
    p_tip = p_front + pole_dir * 0.56
    p_mid = (p_start + p_tip) * 0.5
    pole_len = (p_tip - p_start).length
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.012, depth=pole_len, location=p_mid)
    boom = bpy.context.active_object
    boom.rotation_euler = pole_dir.to_track_quat('Z', 'Y').to_euler()
    boom.data.materials.append(m_metal)

    # Furry shotgun blimp pointing slightly downward toward subject
    mic_dir = Vector((0.12, -0.92, -0.36)).normalized()
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.042, depth=0.28, location=p_tip + mic_dir * 0.08)
    blimp = bpy.context.active_object
    blimp.rotation_euler = mic_dir.to_track_quat('Z', 'Y').to_euler()
    blimp.data.materials.append(m_fur)
    smooth_and_subsurf(blimp, 1)

    export_maquette("maquette_sound.glb")


if __name__ == "__main__":
    build_1_auctioneer()
    build_2_auctioneer_inspect()
    build_3_buyer()
    build_4_apprentice()
    build_5_guide()
    build_6_dp()
    build_7_sound()
    print("ALL_7_PLAN_A_MAQUETTES_DONE")
